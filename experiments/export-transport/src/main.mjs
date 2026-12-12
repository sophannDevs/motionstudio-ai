// TE-11 main: hidden export window, MessageChannelMain frame port with validation and back-pressure, FFmpeg input.
import { app, BrowserWindow, protocol, net, session, MessageChannelMain } from "electron";
import { fileURLToPath, pathToFileURL } from "node:url";
import { spawn } from "node:child_process";
import { rmSync, renameSync, existsSync, writeFileSync } from "node:fs";
import path from "node:path";
import { makeFixtures } from "../../scene-rendering/src/fixtures.mjs";
import { buildArgs, presetConfig } from "../../ffmpeg-encoding/src/presets.ts";

const here = path.dirname(fileURLToPath(import.meta.url));
const ROOTS = { app: path.resolve(here, "../dist"), fixtures: path.resolve(here, "../../scene-rendering/.fixtures") };
const FFMPEG = process.env.FFMPEG ?? "ffmpeg";
const W = 1920, H = 1080, FRAME_BYTES = W * H * 4;
protocol.registerSchemesAsPrivileged([{ scheme: "app", privileges: { standard: true, secure: true, supportFetchAPI: true } }]);

let win, port = null, current = null, jobSeq = 0;

/** A frame message must match exactly; anything else fails the job (IPC_SPEC §8.2). */
function toBuffer(x) {
  if (x instanceof ArrayBuffer) return Buffer.from(x);
  if (ArrayBuffer.isView(x)) return Buffer.from(x.buffer, x.byteOffset, x.byteLength);
  return null;
}
function validFrame(m, expectedN) {
  if (!m || m.type !== "frame" || m.n !== expectedN || m.width !== W || m.height !== H) return null;
  const b = toBuffer(m.pixels); return b && b.length === FRAME_BYTES ? b : null;
}

function writeWavF32(file, channels, rate) {
  const n = channels[0].length, data = Buffer.alloc(n * 8);
  for (let i = 0; i < n; i++) { data.writeFloatLE(channels[0][i], i * 8); data.writeFloatLE(channels[1][i], i * 8 + 4); }
  const h = Buffer.alloc(44);
  h.write("RIFF", 0); h.writeUInt32LE(36 + data.length, 4); h.write("WAVE", 8); h.write("fmt ", 12); h.writeUInt32LE(16, 16);
  h.writeUInt16LE(3, 20); h.writeUInt16LE(2, 22); h.writeUInt32LE(rate, 24); h.writeUInt32LE(rate * 8, 28); h.writeUInt16LE(8, 32); h.writeUInt16LE(32, 34);
  h.write("data", 36); h.writeUInt32LE(data.length, 40);
  writeFileSync(file, Buffer.concat([h, data]));
}

function startFfmpeg(args) {
  const child = spawn(FFMPEG, args, { stdio: ["pipe", "ignore", "pipe"], shell: false });
  const tail = []; child.stderr.setEncoding("utf8"); child.stderr.on("data", (d) => { for (const l of d.split("\n")) if (l) { tail.push(l); if (tail.length > 20) tail.shift(); } });
  child.stdin.on("error", () => {});
  const exited = new Promise((r) => child.on("close", (code) => r(code)));
  return { child, tail, exited };
}

/** Runs one job. sink: "ffmpeg" (TE-07 arguments), "null" (discard), "copy-h264" (WebCodecs chunks). */
function runJob(job) {
  return new Promise((resolve) => {
    const outFile = job.outFile, tmp = outFile ? path.join(path.dirname(outFile), `.${path.basename(outFile)}.partial`) : null;
    let ff = null, expected = 0, received = 0, outOfOrder = 0, chunkCount = 0, peakRss = 0, done = false;
    const memTimer = setInterval(() => { for (const m of app.getAppMetrics()) if (m.type === "Browser") peakRss = Math.max(peakRss, m.memory.workingSetSize); }, 100);
    const id = ++jobSeq; let stale = 0;
    const t0 = performance.now();
    const finish = async (ok, extra = {}) => {
      if (done) return; done = true; clearInterval(memTimer); current = null;
      let code = null;
      if (ff) { if (ok) ff.child.stdin.end(); else ff.child.kill("SIGKILL"); code = await ff.exited; }
      const success = ok && (!ff || code === 0);
      if (tmp) { if (success && existsSync(tmp)) renameSync(tmp, outFile); else rmSync(tmp, { force: true }); }
      if (!ok) port.postMessage({ type: "stop" });
      resolve({ ok: success, exitCode: code, received, outOfOrder, chunkCount, staleIgnored: stale, wallMs: Math.round(performance.now() - t0), peakMainWorkingSetMB: Math.round(peakRss / 1024), stderrTail: ff?.tail.map((l) => l.split(path.dirname(outFile ?? "/")).join("<output folder>")) ?? [], ...extra });
    };
    const cfg = { ...presetConfig("YouTube", "16:9", "high"), encoder: job.encoder ?? "hardware", audio: { include: job.kind === "sync", codec: "aac", bitrateKbps: 192 } };
    if (job.kind === "frames" && job.sink === "ffmpeg") ff = startFfmpeg(buildArgs(cfg, { kind: cfg.encoder, out: tmp }));
    // "-r 30" as an input option: with "-framerate 30" the copied stream got broken timestamps (TE-11 finding).
    if (job.kind === "webcodecs") ff = startFfmpeg(["-hide_banner", "-loglevel", "error", "-f", "h264", "-r", "30", "-i", "pipe:0", "-c:v", "copy", "-movflags", "+faststart", "-f", "mp4", "-y", tmp]);
    current = (m) => {
      if (m && typeof m === "object" && m.job !== id) { stale++; return; } // late message from an earlier job
      if (m?.type === "audio") {
        const wav = path.join(path.dirname(outFile), "mix.wav");
        writeWavF32(wav, m.channels.map((c) => new Float32Array(c instanceof ArrayBuffer ? c : c.buffer)), m.sampleRate);
        ff = startFfmpeg(buildArgs(cfg, { kind: cfg.encoder, audioWav: wav, out: tmp }));
        port.postMessage({ type: "audioAck" }); return;
      }
      if (m?.type === "chunk") { const b = toBuffer(m.data); if (!b) return finish(false, { error: "invalid chunk" }); chunkCount++; ff.child.stdin.write(b); return; }
      if (m?.type === "done") return finish(true, { renderer: m.stats });
      if (m?.type === "error") return finish(false, { error: m.message });
      if (m?.type === "frame") {
        if (m.n !== expected) outOfOrder++;
        const b = validFrame(m, expected);
        if (!b) return finish(false, { error: `refused frame message at n=${m?.n}` });
        expected++; received++;
        const n = m.n;
        if (!ff) { port.postMessage({ type: "ack", n, job: id }); return; }
        ff.child.stdin.write(b, () => port.postMessage({ type: "ack", n, job: id })); // ack once FFmpeg has taken it
        return;
      }
      finish(false, { error: `unknown message type ${m?.type} (data is ${m === null ? "null" : typeof m})` });
    };
    port.postMessage({ type: "start", job: { id, kind: job.kind, frames: job.frames, k: job.k ?? 4, transfer: job.transfer ?? false, corruptAt: job.corruptAt, flashEvery: job.flashEvery, pixelsAs: job.pixelsAs } });
  });
}

app.whenReady().then(() => {
  makeFixtures(ROOTS.fixtures);
  protocol.handle("app", (req) => {
    const u = new URL(req.url);
    if (u.host !== "app") return new Response("not found", { status: 404 });
    const isFix = u.pathname.startsWith("/fixtures/");
    const root = isFix ? ROOTS.fixtures : ROOTS.app;
    const file = path.resolve(root, "." + decodeURIComponent(isFix ? u.pathname.slice("/fixtures".length) : u.pathname));
    if (!file.startsWith(root + path.sep)) return new Response("forbidden", { status: 403 });
    return net.fetch(pathToFileURL(file).href);
  });
  session.defaultSession.setPermissionRequestHandler((_w, _p, cb) => cb(false));
  win = new BrowserWindow({ width: 1100, height: 700, show: false,
    webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false, backgroundThrottling: false, autoplayPolicy: "no-user-gesture-required", preload: path.join(here, "preload.cjs") } });
  win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  win.webContents.on("did-finish-load", () => {
    const { port1, port2 } = new MessageChannelMain();
    port = port1;
    port.on("message", (e) => current?.(e.data));
    port.start();
    win.webContents.postMessage("exportWindow:port", null, [port2]); // only this window gets the job's port
  });
  win.loadURL("app://app/index.html");
  globalThis.__te11main = { runJob, visible: () => win.isVisible() };
});
app.on("window-all-closed", () => app.quit());
