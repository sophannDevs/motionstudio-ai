// TE-06 harness: runs in the Electron main process (electron harness/main.mjs), writes results/te-06-2026-12-12.json.
import { app, nativeImage } from "electron";
import { execFileSync, spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { alive, ENV, Family, StdioSidecar, verifyResult } from "./supervisor.mjs";

const HERE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PY = path.join(HERE, ".venv-vision/bin/python");
const STDIO = path.join(HERE, "py/stdio_main.py"), HTTP = path.join(HERE, "py/http_main.py");
const MODELS = path.join(HERE, "models"), STAGING = path.join(HERE, "staging"), OUT = path.join(HERE, "out");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sha = (p) => createHash("sha256").update(readFileSync(p)).digest("hex");
const stats = (v) => { const s = [...v].sort((a, b) => a - b); const r = (x) => Math.round(x * 10) / 10; return { n: s.length, median: r(s[Math.floor((s.length - 1) / 2)]), p95: r(s[Math.min(s.length - 1, Math.ceil(s.length * 0.95) - 1)]), max: r(s.at(-1)) }; };
const decodePng = (p) => { const im = nativeImage.createFromPath(p); return im.isEmpty() ? null : im.getSize(); };
const hello = { contractVersion: 1, logLevel: "info", modelsDir: MODELS };
const R = { machine: "macOS arm64, Apple M3 Pro, 18 GiB", electron: process.versions.electron, node: process.versions.node };
const log = (...a) => console.log("[TE-06]", ...a);
const mk = (o = {}) => new StdioSidecar({ python: PY, script: STDIO, cwd: STAGING, ...o });
const input = (p) => [{ role: "image", path: p, sha256: sha(p), mime: "image/png" }];
let jobN = 0; const jid = (k) => `${k}-${++jobN}`;

async function coldStarts() {
  const ready = [], helloMs = [], shut = [];
  for (let i = 0; i < 5; i++) {
    const c = mk({ ping: false }); await c.start(); ready.push(c.readyMs);
    const t = performance.now(); await c.call("hello", hello); helloMs.push(performance.now() - t);
    shut.push(await c.shutdown());
  }
  R.coldStart = { readyMs: stats(ready), helloMs: stats(helloMs), shutdownMs: stats(shut), allUnder30s: ready.every((x) => x < 30_000) };
  log("cold start", JSON.stringify(R.coldStart));
}

async function removeBackground() {
  const c = mk(); await c.start(); await c.call("hello", hello);
  const load = {};
  for (const m of ["u2net", "u2netp"]) { const t = performance.now(); await c.call("models.load", { modelId: m }, 60_000); load[m] = Math.round(performance.now() - t); }
  const rows = []; mkdirSync(path.join(OUT, "masks"), { recursive: true });
  for (const m of ["u2net", "u2netp"]) for (let i = 1; i <= 8; i++) {
    const img = path.join(OUT, `images/img-${String(i).padStart(2, "0")}.png`);
    const id = jid(`bg-${m}`);
    const { done, outputDir } = await c.job(id, "vision.removeBackground", { modelId: m, maxSide: 1024 }, input(img));
    const r = await done;
    const v = r.result ? verifyResult(r.result, outputDir, decodePng) : { ok: false, reason: r.error?.message };
    if (r.result) copyFileSync(path.join(outputDir, "mask.png"), path.join(OUT, `masks/${m}-${i}.png`));
    rows.push({ model: m, image: i, ms: Math.round(r.ms), inferS: r.result?.provenance.params.inferS, verified: v.ok, reason: v.reason ?? null, maskSha256: r.result?.outputs[1].sha256 });
  }
  const pairs = rows.map((r) => [path.join(OUT, `masks/${r.model}-${r.image}.png`), path.join(OUT, `images/gt-${String(r.image).padStart(2, "0")}.png`)]);
  const iou = JSON.parse(execFileSync(PY, ["-E", "-s", path.join(HERE, "py/iou.py"), JSON.stringify(pairs)], { env: ENV }).toString());
  rows.forEach((r, k) => (r.iou = iou[k]));
  // §3.7 negative controls: tampered results must be refused
  const good = rows.find((r) => r.verified);
  const { done, outputDir } = await c.job(jid("bg-neg"), "vision.removeBackground", { modelId: "u2netp", maxSide: 1024 }, input(path.join(OUT, "images/img-01.png")));
  const res = (await done).result;
  const neg = {
    traversal: verifyResult({ ...res, outputs: [{ ...res.outputs[0], file: "../x.png" }] }, outputDir, decodePng).ok,
    absolute: verifyResult({ ...res, outputs: [{ ...res.outputs[0], file: "/etc/hosts" }] }, outputDir, decodePng).ok,
    wrongHash: verifyResult({ ...res, outputs: [{ ...res.outputs[0], sha256: "0".repeat(64) }, res.outputs[1]] }, outputDir, decodePng).ok,
    unlisted: verifyResult({ ...res, outputs: [res.outputs[0]] }, outputDir, decodePng).ok,
  };
  writeFileSync(path.join(outputDir, "garbage.png"), "not a png");
  neg.notPng = verifyResult({ ...res, outputs: [...res.outputs, { role: "x", file: "garbage.png", sha256: sha(path.join(outputDir, "garbage.png")), bytes: 9, mime: "image/png" }] }, outputDir, decodePng).ok;
  const per = (m) => rows.filter((r) => r.model === m);
  R.removeBackground = {
    modelLoadMs: load,
    perModel: Object.fromEntries(["u2net", "u2netp"].map((m) => [m, { jobs: per(m).length, verified: per(m).filter((r) => r.verified).length, jobMs: stats(per(m).map((r) => r.ms)), inferMs: stats(per(m).map((r) => r.inferS * 1000)), iou: stats(per(m).map((r) => r.iou * 1000)) }])),
    negativeControlsAccepted: neg, rows, firstVerified: good ? `${good.model}-${good.image}` : null,
  };
  R.removeBackground.note = "iou stats are per mille (x1000)";
  log("bg", JSON.stringify(R.removeBackground.perModel), "neg", JSON.stringify(neg));
  return c;
}

async function cancels(c) {
  const rows = [];
  for (let i = 0; i < 10; i++) {
    const id = jid("cancel"); const { done } = await c.job(id, "test.work", { seconds: 30, cooperative: true });
    await sleep(200 + 80 * i);
    const t = performance.now(); await c.cancel(id); const r = await done;
    const ping = await c.call("health.ping", {}, 3000).then(() => true, () => false);
    rows.push({ ms: Math.round(performance.now() - t), code: r.error?.code ?? null, pingAfter: ping });
  }
  // one job per sidecar (added after THRESHOLDS.md): a second job.start while busy is refused with 1002 BUSY
  const first = jid("busy"); const { done: d1 } = await c.job(first, "test.work", { seconds: 30 });
  const second = await c.call("job.start", { jobId: jid("busy2"), kind: "test.work", params: { seconds: 1 }, inputs: [], outputDir: path.join(STAGING, "busy2") }).then(() => null, (e) => e.rpc?.code);
  await c.cancel(first); await d1;
  R.oneJobAtATime = { secondStartError: second };
  R.cancel = { runs: rows.length, allCode1100: rows.every((r) => r.code === 1100), allWithinGrace: rows.every((r) => r.ms < 5000), allPingAfter: rows.every((r) => r.pingAfter), ms: stats(rows.map((r) => r.ms)) };
  log("cancel", JSON.stringify(R.cancel));
}

async function cancelIgnored() {
  const c = mk(); await c.start(); await c.call("hello", hello);
  let grand = null; c.on("log", (p) => { const m = /grandchild (\d+)/.exec(p.message); if (m) grand = +m[1]; });
  const id = jid("stubborn"); const { done } = await c.job(id, "test.work", { seconds: 60, cooperative: false, spawnChild: true });
  await sleep(800);
  const t = performance.now(); await c.cancel(id); const r = await done; const ms = performance.now() - t;
  await c.exited; await sleep(300);
  R.cancelIgnored = { endedAfterMs: Math.round(ms), error: r.error?.code ?? null, killReason: c.killReason, childAlive: alive(c.pid), grandchildSeen: grand !== null, grandchildAlive: grand ? alive(grand) : null };
  log("cancel ignored", JSON.stringify(R.cancelIgnored));
}

async function crashes() {
  const fam = new Family(() => mk({ ping: false })); fam.helloParams = hello;
  const results = [];
  for (let i = 0; i < 4; i++) {
    const c = await fam.ensure();
    const { done } = await c.job(jid("crash"), "test.crash", { after: 0.1 });
    const r = await done; results.push(r.error?.code ?? null);
    await sleep(50);
    if (i < 3) await fam.ensure();
  }
  await sleep(200);
  const delays = fam.log.filter((l) => l.respawnAt).map((l) => Math.round(l.respawnAt - l.exitAt));
  const refused = await fam.ensure().then(() => false, (e) => e.code === "E_UNAVAILABLE");
  R.crash = { taskErrors: results, restartDelaysMs: delays, disabledAfter4th: fam.disabled, ensureRefusedWhenDisabled: refused };
  log("crash", JSON.stringify(R.crash));
}

async function hang() {
  const c = mk(); await c.start(); await c.call("hello", hello);
  await c.call("health.ping"); // healthy
  const t = performance.now(); c.send({ jsonrpc: "2.0", method: "test.hang", params: {} });
  await new Promise((r) => c.once("hung", r)); await c.exited;
  R.hang = { detectedAfterMs: Math.round(c.hungAt - t), killReason: c.killReason, processGone: !alive(c.pid), pingMs: c.pingMs };
  log("hang", JSON.stringify(R.hang));
}

async function pollution() {
  const c = mk(); await c.start(); await c.call("hello", hello);
  const seen = []; let stderrLines = 0;
  c.on("stderr", (l) => { stderrLines++; if (/NOISE|VERBOSE|\[V:onnxruntime/.test(l)) seen.push(l); });
  const { done } = await c.job(jid("noisy"), "test.work", { seconds: 0.5, noisy: true });
  const r = await done; await sleep(200);
  const err = seen.join("\n");
  R.stdoutPollution = { corruptProtocolLines: c.corruptLines, jobOk: !!r.result, stderrLines,
    noiseSeenOnStderr: { pythonPrint: err.includes("PYTHON PRINT NOISE"), cPrintf: err.includes("C-LEVEL PRINTF NOISE"), rawFd1: err.includes("RAW FD1 NOISE"), onnxRuntimeVerbose: /VERBOSE|\[V:onnxruntime/.test(err) } };
  await c.shutdown();
  log("pollution", JSON.stringify(R.stdoutPollution));
}

async function framing() {
  const out = {};
  let c = mk({ ping: false }); await c.start();
  out.parseError = await new Promise((res) => { c.once("unmatched", (m) => res(m.error?.code)); c.writeRaw("{not json\n"); });
  out.batch = await new Promise((res) => { c.once("unmatched", (m) => res(m.error?.code)); c.writeRaw('[{"jsonrpc":"2.0","id":5,"method":"health.ping"}]\n'); });
  c.writeRaw("x".repeat(MAX + 10) + "\n");
  out.inboundOver1MB = await c.exited;
  c = mk({ ping: false }); await c.start(); await c.call("hello", hello);
  let perr = null; c.once("protocolError", (m) => (perr = m));
  await c.call("job.start", { jobId: jid("big"), kind: "test.bigline", params: {}, inputs: [], outputDir: path.join(STAGING, "big") }).catch(() => {});
  await c.exited;
  out.outboundOver1MB = { mainDetected: perr, killReason: c.killReason };
  R.framing = out; log("framing", JSON.stringify(out));
}
const MAX = 1_048_576;

async function parentDeath(mode) {
  const helper = spawn(process.execPath, [path.join(HERE, "harness/orphan-helper.mjs"), PY, mode === "http" ? HTTP : STDIO, STAGING, mode],
    { env: { ...ENV, ELECTRON_RUN_AS_NODE: "1" }, stdio: ["ignore", "pipe", "ignore"] });
  const pid = await new Promise((res) => helper.stdout.once("data", (d) => res(JSON.parse(d.toString()).sidecarPid)));
  const t = performance.now(); process.kill(helper.pid, "SIGKILL");
  while (alive(pid) && performance.now() - t < 10_000) await sleep(10);
  const gone = !alive(pid); if (!gone) try { process.kill(-pid, "SIGKILL"); } catch {}
  return { exitedOnItsOwn: gone, ms: Math.round(performance.now() - t) };
}

function req(port, { method = "POST", p = "/rpc", body, headers = {}, host } = {}) {
  return new Promise((res, rej) => {
    const data = body ? JSON.stringify(body) : undefined;
    const r = http.request({ host: host ?? "127.0.0.1", port, method, path: p, headers: { "content-type": "application/json", ...(data ? { "content-length": Buffer.byteLength(data) } : {}), ...headers } }, (resp) => {
      let s = ""; resp.on("data", (c) => (s += c)); resp.on("end", () => res({ status: resp.statusCode, body: s ? JSON.parse(s) : null }));
    });
    r.on("error", rej); if (data) r.write(data); r.end();
  });
}

async function httpVariant(stdioClient) {
  const token = createHash("sha256").update(String(Math.random()) + Date.now()).digest("hex");
  const t0 = performance.now();
  const p = spawn(PY, ["-E", "-s", HTTP], { cwd: STAGING, env: ENV, detached: true, stdio: ["pipe", "pipe", "pipe"] });
  p.stdin.write(token + "\n");
  const ready = await new Promise((res) => p.stdout.once("data", (d) => res(JSON.parse(d.toString().split("\n")[0]).params)));
  const readyMs = performance.now() - t0; const port = ready.port;
  const auth = { authorization: `Bearer ${token}` };
  let id = 1; const rpc = (method, params = {}) => req(port, { body: { jsonrpc: "2.0", id: id++, method, params }, headers: auth });
  const sec = {
    noToken: (await req(port, { body: { jsonrpc: "2.0", id: 0, method: "health.ping", params: {} } })).status,
    wrongToken: (await req(port, { body: { jsonrpc: "2.0", id: 0, method: "health.ping", params: {} }, headers: { authorization: "Bearer nope" } })).status,
    withOrigin: (await req(port, { body: { jsonrpc: "2.0", id: 0, method: "health.ping", params: {} }, headers: { ...auth, origin: "http://evil.example" } })).status,
    foreignHost: (await req(port, { body: { jsonrpc: "2.0", id: 0, method: "health.ping", params: {} }, headers: { ...auth, host: `evil.example:${port}` } })).status,
  };
  const lan = Object.values(os.networkInterfaces()).flat().find((a) => a && a.family === "IPv4" && !a.internal)?.address;
  sec.lanAddressReachable = lan ? await req(port, { host: lan, body: {}, headers: auth }).then(() => true, (e) => e.code) : "no LAN address";
  await rpc("hello", hello);
  const hp = []; for (let i = 0; i < 100; i++) { const t = performance.now(); await rpc("health.ping"); hp.push(performance.now() - t); }
  const sp = []; for (let i = 0; i < 100; i++) { const t = performance.now(); await stdioClient.call("health.ping"); sp.push(performance.now() - t); }
  // cancel over HTTP: start, cancel, then wait for job.error through /events
  let after = -1; const waitEvent = async (pred) => { for (;;) { const r = await req(port, { method: "GET", p: `/events?after=${after}&wait=2`, headers: auth }); for (const e of r.body) { after = e.seq; if (pred(e)) return e; } } };
  const cj = "http-cancel"; mkdirSync(path.join(STAGING, cj), { recursive: true });
  await rpc("job.start", { jobId: cj, kind: "test.work", params: { seconds: 30 }, inputs: [], outputDir: path.join(STAGING, cj) });
  await sleep(500); const tc = performance.now(); await rpc("job.cancel", { jobId: cj });
  const ce = await waitEvent((e) => e.method === "job.error" && e.params.jobId === cj);
  const cancelMs = performance.now() - tc;
  // same image and model as stdio: identical mask?
  const img = path.join(OUT, "images/img-01.png"); const bj = "http-bg"; mkdirSync(path.join(STAGING, bj), { recursive: true });
  await rpc("job.start", { jobId: bj, kind: "vision.removeBackground", params: { modelId: "u2netp", maxSide: 1024 }, inputs: input(img), outputDir: path.join(STAGING, bj) });
  const be = await waitEvent((e) => e.params?.jobId === bj && (e.method === "job.result" || e.method === "job.error"));
  const stdioMask = R.removeBackground.rows.find((r) => r.model === "u2netp" && r.image === 1)?.maskSha256;
  await rpc("shutdown"); await sleep(300);
  R.http = { readyMs: Math.round(readyMs), security: sec, pingMs: { http: stats(hp), stdio: stats(sp) },
    cancel: { code: ce.params.code, ms: Math.round(cancelMs) },
    removeBackgroundSameMaskAsStdio: be.method === "job.result" && be.params.outputs[1].sha256 === stdioMask, processGoneAfterShutdown: !alive(p.pid) };
  log("http", JSON.stringify(R.http));
}

function du(p) { return +execFileSync("/usr/bin/du", ["-sk", p]).toString().split("\t")[0] * 1024; }

app.whenReady().then(async () => {
  try {
    rmSync(STAGING, { recursive: true, force: true }); mkdirSync(STAGING, { recursive: true });
    await coldStarts();
    const c = await removeBackground();
    await cancels(c);
    await cancelIgnored();
    await pollution();
    await framing();
    await hang();
    await crashes();
    R.parentDeath = { stdio: await parentDeath("stdio"), http: await parentDeath("http") };
    log("parent death", JSON.stringify(R.parentDeath));
    await httpVariant(c);
    await c.shutdown();
    R.size = { pythonEnvBytes: du(path.join(HERE, ".venv-vision")), modelBytes: { u2net: du(path.join(MODELS, "u2net.onnx")), u2netp: du(path.join(MODELS, "u2netp.onnx")) } };
    mkdirSync(path.join(HERE, "results"), { recursive: true });
    writeFileSync(path.join(HERE, "results/te-06-2026-12-12.json"), JSON.stringify(R, null, 1) + "\n");
    log("done");
  } catch (e) { console.error("[TE-06] FAILED", e); process.exitCode = 1; }
  app.quit();
});
