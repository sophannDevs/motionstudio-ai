// Sidecar supervisor for the Electron main process (API_SPEC §2.2, §3.3-3.4, §3.7). TE-06 experiment code.
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { EventEmitter } from "node:events";
import { mkdirSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

export const MAX_LINE = 1_048_576;
export const ENV = { PATH: "/usr/bin:/bin", LANG: "en_US.UTF-8" }; // minimal allowlist, nothing inherited

export function alive(pid) {
  try { process.kill(pid, 0); return true; } catch { return false; }
}

/** One sidecar process speaking newline-delimited JSON-RPC 2.0 on stdio. */
export class StdioSidecar extends EventEmitter {
  constructor({ python, script, cwd, pingMs = 5000, readyTimeoutMs = 30_000, graceMs = 5000, ping = true }) {
    super();
    Object.assign(this, { python, script, cwd, pingMs, readyTimeoutMs, graceMs, pingOn: ping });
    this.nextId = 1; this.pending = new Map(); this.jobs = new Map();
    this.corruptLines = 0; this.stderr = []; this.misses = 0; this.state = "new";
  }

  start() {
    mkdirSync(this.cwd, { recursive: true });
    this.t0 = performance.now();
    // fixed executable, argument array, no shell, own process group so the whole tree can be ended
    this.proc = spawn(this.python, ["-E", "-s", this.script], { cwd: this.cwd, env: ENV, detached: true, stdio: ["pipe", "pipe", "pipe"] });
    this.pid = this.proc.pid; this.state = "starting";
    let buf = Buffer.alloc(0);
    this.proc.stdout.on("data", (chunk) => {
      buf = Buffer.concat([buf, chunk]);
      let i;
      while ((i = buf.indexOf(10)) >= 0) { const line = buf.subarray(0, i); buf = buf.subarray(i + 1); this.#line(line); }
      if (buf.length > MAX_LINE) { this.emit("protocolError", "line over 1 MB"); this.kill("protocol"); buf = Buffer.alloc(0); }
    });
    let ebuf = "";
    this.proc.stderr.on("data", (c) => {
      ebuf += c.toString(); const parts = ebuf.split("\n"); ebuf = parts.pop();
      for (const l of parts) { this.emit("stderr", l); this.stderr.push(l); if (this.stderr.length > 400) this.stderr.shift(); }
    });
    this.proc.stdin.on("error", () => {});
    this.exited = new Promise((res) => this.proc.on("exit", (code, signal) => {
      this.state = "exited"; clearInterval(this.pingTimer);
      for (const [, p] of this.pending) p.reject(Object.assign(new Error("sidecar exited"), { code: "E_UNAVAILABLE" }));
      this.pending.clear();
      for (const [, j] of this.jobs) j.settle({ error: { code: "E_UNAVAILABLE", message: `sidecar exited (${code ?? signal})` } });
      this.jobs.clear();
      this.emit("exit", { code, signal, reason: this.killReason ?? null });
      res({ code, signal });
    }));
    this.ready = new Promise((res, rej) => {
      const t = setTimeout(() => { rej(new Error("ready timeout")); this.kill("ready-timeout"); }, this.readyTimeoutMs);
      this.once("ready", (p) => { clearTimeout(t); this.readyMs = performance.now() - this.t0; this.state = "ready"; res(p); });
      this.once("exit", () => { clearTimeout(t); rej(new Error("exited before ready")); });
    });
    if (this.pingOn) this.ready.then(() => { this.pingTimer = setInterval(() => this.#ping(), this.pingMs); }, () => {});
    return this.ready;
  }

  #line(raw) {
    if (raw.length > MAX_LINE) { this.emit("protocolError", "line over 1 MB"); this.kill("protocol"); return; }
    let msg;
    try { msg = JSON.parse(raw.toString("utf8")); } catch { this.corruptLines++; this.emit("corrupt", raw.toString("utf8").slice(0, 200)); return; }
    if (msg?.jsonrpc !== "2.0") { this.corruptLines++; return; }
    if ("id" in msg && !("method" in msg)) {
      const p = this.pending.get(msg.id);
      if (p) { this.pending.delete(msg.id); msg.error ? p.reject(Object.assign(new Error(msg.error.message), { rpc: msg.error })) : p.resolve(msg.result); }
      else this.emit("unmatched", msg);
      return;
    }
    const { method, params } = msg;
    if (method === "ready") return this.emit("ready", params);
    if (method === "job.result" || method === "job.error") {
      const j = this.jobs.get(params.jobId);
      if (j) { this.jobs.delete(params.jobId); j.settle(method === "job.result" ? { result: params } : { error: params }); }
      return;
    }
    this.emit(method, params);
  }

  send(obj) { this.proc.stdin.write(JSON.stringify(obj) + "\n"); }
  writeRaw(s) { this.proc.stdin.write(s); }

  call(method, params = {}, timeoutMs = 30_000) {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      const t = setTimeout(() => { this.pending.delete(id); reject(Object.assign(new Error(`timeout ${method}`), { code: "E_TIMEOUT" })); }, timeoutMs);
      this.pending.set(id, { resolve: (v) => { clearTimeout(t); resolve(v); }, reject: (e) => { clearTimeout(t); reject(e); } });
      this.send({ jsonrpc: "2.0", id, method, params });
    });
  }

  async #ping() {
    try { await this.call("health.ping", {}, this.pingMs); this.misses = 0; }
    catch (e) {
      if (this.state !== "ready") return;
      if (++this.misses >= 3) { this.hungAt = performance.now(); this.emit("hung"); this.kill("hung"); }
    }
  }

  /** Starts a job; resolves with { result } or { error }. outputDir is a fresh staging/<jobId> folder. */
  async job(jobId, kind, params, inputs = []) {
    const outputDir = path.join(this.cwd, jobId);
    mkdirSync(outputDir, { recursive: true });
    let settle; const done = new Promise((r) => (settle = r));
    const t0 = performance.now();
    const entry = { settle: (v) => { clearTimeout(entry.grace); settle({ ...v, ms: performance.now() - t0 }); } };
    this.jobs.set(jobId, entry);
    await this.call("job.start", { jobId, kind, params, inputs, outputDir });
    return { done, outputDir };
  }

  /** Cancel with a grace period; after it the whole process tree is ended (§3.4). */
  async cancel(jobId) {
    const j = this.jobs.get(jobId);
    if (!j) return;
    j.grace = setTimeout(() => { if (this.jobs.has(jobId)) { this.forcedCancel = true; this.kill("cancel-grace"); } }, this.graceMs);
    await this.call("job.cancel", { jobId }, this.graceMs).catch(() => {});
  }

  kill(reason) {
    if (this.state === "exited") return;
    this.killReason ??= reason;
    try { process.kill(-this.pid, "SIGKILL"); } catch { /* already gone */ }
  }

  async shutdown() {
    this.intentional = true;
    const t = performance.now();
    await this.call("shutdown", {}, 5000).catch(() => {});
    const r = await Promise.race([this.exited, new Promise((res) => setTimeout(() => res(null), 5000))]);
    if (!r) this.kill("shutdown-timeout");
    return performance.now() - t;
  }
}

/** Restart policy for one sidecar family: backoff 1 s, 5 s, 30 s; a fourth crash within 10 minutes disables it. */
export class Family extends EventEmitter {
  constructor(make, { backoff = [1000, 5000, 30_000], windowMs = 600_000 } = {}) {
    super(); Object.assign(this, { make, backoff, windowMs }); this.crashes = []; this.disabled = false; this.log = [];
  }
  async ensure() {
    if (this.disabled) throw Object.assign(new Error("family disabled"), { code: "E_UNAVAILABLE" });
    if (this.client && this.client.state === "ready") return this.client;
    if (this.restarting) return this.restarting;
    return this.#spawn();
  }
  async #spawn() {
    const c = this.make(); this.client = c;
    c.on("exit", (e) => {
      if (e.reason === "shutdown" || e.reason === "cancel-grace" || c.intentional) return; // not crashes: next ensure() respawns
      const now = performance.now();
      this.crashes = this.crashes.filter((t) => now - t < this.windowMs); this.crashes.push(now);
      if (this.crashes.length > this.backoff.length) { this.disabled = true; this.log.push({ crash: this.crashes.length, disabled: true }); this.emit("disabled"); return; }
      const delay = this.backoff[this.crashes.length - 1];
      this.log.push({ crash: this.crashes.length, plannedDelayMs: delay, exitAt: now });
      this.restarting = new Promise((res) => setTimeout(() => { this.restarting = null; res(this.#spawn()); }, delay));
    });
    c.once("ready", () => { const last = this.log.at(-1); if (last && !last.respawnAt && last.exitAt) last.respawnAt = c.t0; });
    await c.start(); await c.call("hello", this.helloParams);
    return c;
  }
}

/** Main's checks before a result could enter a project (API_SPEC §3.7). decodePng returns {width,height} or null. */
export function verifyResult(res, outputDir, decodePng, capBytes = 64 * 2 ** 20) {
  const fail = (m) => ({ ok: false, reason: m });
  if (!res || typeof res.jobId !== "string" || !Array.isArray(res.outputs) || typeof res.provenance !== "object") return fail("schema");
  const root = path.resolve(outputDir) + path.sep;
  const listed = new Set();
  for (const o of res.outputs) {
    if (typeof o.role !== "string" || typeof o.file !== "string" || typeof o.sha256 !== "string" || typeof o.bytes !== "number" || typeof o.mime !== "string") return fail("schema");
    if (path.isAbsolute(o.file) || o.file.split(/[\\/]/).includes("..")) return fail(`path ${o.file}`);
    const p = path.resolve(outputDir, o.file);
    if (!p.startsWith(root)) return fail(`outside ${o.file}`);
    const st = statSync(p, { throwIfNoEntry: false });
    if (!st?.isFile()) return fail(`missing ${o.file}`);
    if (st.size !== o.bytes || st.size > capBytes) return fail(`size ${o.file}`);
    if (createHash("sha256").update(readFileSync(p)).digest("hex") !== o.sha256) return fail(`sha256 ${o.file}`);
    if (o.mime === "image/png") {
      const d = decodePng(p);
      if (!d) return fail(`decode ${o.file}`);
      const { width, height } = res.provenance.params ?? {};
      if (width && (d.width !== width || d.height !== height)) return fail(`dimensions ${o.file}`);
    } else return fail(`mime ${o.mime}`);
    listed.add(o.file);
  }
  const extra = readdirSync(outputDir).filter((f) => !listed.has(f));
  if (extra.length) return fail(`unlisted files ${extra.join(",")}`);
  return { ok: true };
}
