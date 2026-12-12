// Stage G runner (Electron main): builds the demo project, reopens it, previews it, exports it and verifies the MP4.
// Writes results/stage-g-<date>.json. Run: node ../node_modules/electron/cli.js src/main.mjs (after both Vite builds).
import { app, BrowserWindow, protocol, net, session, MessageChannelMain, nativeImage } from "electron";
import { fileURLToPath, pathToFileURL } from "node:url";
import { spawn, execFileSync } from "node:child_process";
import { rmSync, renameSync, existsSync, writeFileSync, mkdirSync, readdirSync, readFileSync, statSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { makeFixtures } from "../../scene-rendering/src/fixtures.mjs";
import { buildArgs, presetConfig } from "../../ffmpeg-encoding/src/presets.ts";
import { buildDemo } from "../dist-core/core.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(here, "../.."), REPO = path.resolve(ROOT, "..");
const OUT = path.resolve(here, "../out"), RESULTS = path.resolve(here, "../results");
const FFMPEG = process.env.FFMPEG ?? "ffmpeg", FFPROBE = process.env.FFPROBE ?? "ffprobe";
const W = 1920, H = 1080, FRAME_BYTES = W * H * 4, FRAMES = 450, SR = 48000;
const SAMPLE = [8, 40, 75, 150, 255, 400]; // fade-in, fade-in, planned move, after the edited key, camera move, camera move
protocol.registerSchemesAsPrivileged([{ scheme: "app", privileges: { standard: true, secure: true, supportFetchAPI: true } }]);

const R = { stage: "G", date: "2026-12-12", machine: { platform: process.platform, arch: process.arch, cpu: os.cpus()[0]?.model, memGiB: Math.round(os.totalmem() / 2 ** 30) }, versions: { electron: process.versions.electron, chrome: process.versions.chrome } };
const scrub = (s) => String(s).split(encodeURI(REPO)).join("<repo>").split(OUT).join("<out>").split(REPO).join("<repo>").split(os.homedir()).join("~");

// ---------- mouth art: seven purpose-made shapes, 60 x 30, anchor (30, 15) ----------
function png(w, h, fn) {
  const buf = Buffer.alloc(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const [r, g, b, a] = fn(x, y); const i = (y * w + x) * 4;
    buf[i] = Math.round(b * a / 255); buf[i + 1] = Math.round(g * a / 255); buf[i + 2] = Math.round(r * a / 255); buf[i + 3] = a; // BGRA, premultiplied
  }
  return nativeImage.createFromBitmap(buf, { width: w, height: h }).toPNG();
}
const ell = (x, y, cx, cy, rx, ry) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;
const DARK = [90, 20, 30, 255], LIP = [170, 60, 60, 255], NONE = [0, 0, 0, 0], TEETH = [250, 250, 245, 255];
const MOUTH_ART = {
  rest: (x, y) => (Math.abs(y - 15) <= 1 && x >= 14 && x <= 46 ? LIP : NONE),
  MBP: (x, y) => (ell(x, y, 30, 15, 18, 4) ? LIP : NONE),
  E: (x, y) => (ell(x, y, 30, 15, 24, 6) ? (ell(x, y, 30, 15, 21, 3) ? DARK : LIP) : NONE),
  AI: (x, y) => (ell(x, y, 30, 15, 24, 13) ? (ell(x, y, 30, 15, 20, 10) ? DARK : LIP) : NONE),
  O: (x, y) => (ell(x, y, 30, 15, 13, 13) ? (ell(x, y, 30, 15, 9, 9) ? DARK : LIP) : NONE),
  U: (x, y) => (ell(x, y, 30, 15, 8, 8) ? (ell(x, y, 30, 15, 4, 4) ? DARK : LIP) : NONE),
  FV: (x, y) => (ell(x, y, 30, 15, 20, 7) ? (y < 13 && ell(x, y, 30, 15, 17, 5) ? TEETH : LIP) : NONE),
};

// ---------- export job (TE-11 protocol and checks) ----------
let exportWin, port = null, current = null, jobSeq = 0;
function toBuffer(x) { if (x instanceof ArrayBuffer) return Buffer.from(x); if (ArrayBuffer.isView(x)) return Buffer.from(x.buffer, x.byteOffset, x.byteLength); return null; }
function writeWavF32(file, ch, rate) {
  const n = ch[0].length, data = Buffer.alloc(n * 8);
  for (let i = 0; i < n; i++) { data.writeFloatLE(ch[0][i], i * 8); data.writeFloatLE(ch[1][i], i * 8 + 4); }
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
  return { child, tail, exited: new Promise((r) => child.on("close", (c) => r(c))) };
}
/** One export. cancelAfter: stop once that many frames arrived (the cancel test). */
function runJob({ outFile, mixWav, k = 4, cancelAfter }) {
  return new Promise((resolve) => {
    const tmp = path.join(path.dirname(outFile), `.${path.basename(outFile)}.partial`);
    const id = ++jobSeq, t0 = performance.now();
    let ff = null, expected = 0, done = false, stale = 0;
    const cfg = { ...presetConfig("YouTube", "16:9", "high"), encoder: "hardware" };
    const finish = async (ok, extra = {}) => {
      if (done) return; done = true; current = null;
      let code = null;
      if (ff) { if (ok) ff.child.stdin.end(); else ff.child.kill("SIGKILL"); code = await ff.exited; }
      const success = ok && code === 0;
      if (success && existsSync(tmp)) renameSync(tmp, outFile); else rmSync(tmp, { force: true });
      if (!ok) port.postMessage({ type: "stop" });
      resolve({ ok: success, exitCode: code, framesReceived: expected, staleIgnored: stale, wallMs: Math.round(performance.now() - t0), stderrTail: ff ? ff.tail.map(scrub) : [], ...extra });
    };
    current = (m) => {
      if (m && typeof m === "object" && m.job !== id) { stale++; return; }
      if (m?.type === "audio") {
        writeWavF32(mixWav, m.channels.map((c) => new Float32Array(c instanceof ArrayBuffer ? c : c.buffer)), m.sampleRate);
        ff = startFfmpeg(buildArgs(cfg, { kind: "hardware", audioWav: mixWav, out: tmp }));
        port.postMessage({ type: "audioAck" }); return;
      }
      if (m?.type === "done") return finish(true, { renderer: m.stats });
      if (m?.type === "error") return finish(false, { error: m.message });
      if (m?.type === "frame") {
        const b = m.n === expected && m.width === W && m.height === H ? toBuffer(m.pixels) : null;
        if (!b || b.length !== FRAME_BYTES) return finish(false, { error: `refused frame message at n=${m?.n}` });
        expected++;
        if (cancelAfter !== undefined && expected >= cancelAfter) return finish(false, { cancelled: true });
        const n = m.n; ff.child.stdin.write(b, () => port.postMessage({ type: "ack", n, job: id }));
        return;
      }
      finish(false, { error: `unknown message ${m?.type}` });
    };
    port.postMessage({ type: "start", job: { id, frames: FRAMES, k } });
  });
}

// ---------- verification helpers (TE-14 decode and comparison) ----------
function decodeFrames(file, keep) {
  return new Promise((resolve, reject) => {
    const p = spawn(FFMPEG, ["-v", "error", "-i", file, "-vf", "scale=in_color_matrix=bt709:in_range=tv,format=rgb24", "-f", "rawvideo", "-"], { shell: false });
    const size = W * H * 3, frames = new Map(); let acc = [], have = 0, idx = 0;
    p.stdout.on("data", (d) => {
      acc.push(d); have += d.length;
      while (have >= size) { const all = Buffer.concat(acc); if (keep.has(idx)) frames.set(idx, Buffer.from(all.subarray(0, size))); idx++; acc = [all.subarray(size)]; have = all.length - size; }
    });
    p.on("close", (c) => (c === 0 ? resolve({ frames, count: idx }) : reject(new Error(`decode exit ${c}`))));
  });
}
function cmp(a, b, as, bs) {
  let max = 0, sq = 0, n = 0;
  for (let p = 0, i = 0, j = 0; p < W * H; p++, i += as, j += bs) for (let c = 0; c < 3; c++) { const d = Math.abs(a[i + c] - b[j + c]); if (d > max) max = d; sq += d * d; n++; }
  const mse = sq / n;
  return { maxDiff: max, psnr: mse === 0 ? Infinity : +(10 * Math.log10((255 * 255) / mse)).toFixed(2) };
}
function readWavF32Stereo(file) {
  const b = readFileSync(file), d = b.subarray(44), n = d.length / 8, L = new Float32Array(n), Rr = new Float32Array(n);
  for (let i = 0; i < n; i++) { L[i] = d.readFloatLE(i * 8); Rr[i] = d.readFloatLE(i * 8 + 4); }
  return [L, Rr];
}
function decodeAudio(file) {
  const raw = execFileSync(FFMPEG, ["-v", "error", "-i", file, "-map", "0:a:0", "-f", "f32le", "-ac", "2", "-ar", String(SR), "-"], { maxBuffer: 64 << 20 });
  const n = raw.length / 8, L = new Float32Array(n), Rr = new Float32Array(n);
  for (let i = 0; i < n; i++) { L[i] = raw.readFloatLE(i * 8); Rr[i] = raw.readFloatLE(i * 8 + 4); }
  return [L, Rr];
}
/** Lag (samples) of b against a that maximises the normalised cross-correlation of the L+R sums, within ±maxLag. */
function xcorr(a, b, from, to, maxLag) {
  const A = (i) => a[0][i] + a[1][i], B = (i) => (i >= 0 && i < b[0].length ? b[0][i] + b[1][i] : 0);
  let ea = 0; for (let i = from; i < to; i++) ea += A(i) ** 2;
  let best = { lag: 0, r: -Infinity };
  for (let lag = -maxLag; lag <= maxLag; lag++) {
    let s = 0, eb = 0;
    for (let i = from; i < to; i++) { const y = B(i + lag); s += A(i) * y; eb += y * y; }
    const r = s / Math.sqrt(ea * eb || 1);
    if (r > best.r) best = { lag, r };
  }
  return { lagSamples: best.lag, lagMs: +((best.lag / SR) * 1000).toFixed(3), correlation: +best.r.toFixed(4) };
}

const js = (w, code) => w.webContents.executeJavaScript(code, true);

app.whenReady().then(async () => {
  try {
    rmSync(OUT, { recursive: true, force: true });
    for (const d of ["projects", "appdata", "mouths", "exports", "exports-cancel", "work"]) mkdirSync(path.join(OUT, d), { recursive: true });
    mkdirSync(RESULTS, { recursive: true });
    const fixtures = path.join(ROOT, "scene-rendering/.fixtures");
    makeFixtures(fixtures);
    for (const [m, fn] of Object.entries(MOUTH_ART)) writeFileSync(path.join(OUT, "mouths", `mouth-${m}.png`), png(60, 30, fn));

    // 1-6: create, import, commands, plans, edit, save, reopen (Node side)
    const built = await buildDemo({
      parent: path.join(OUT, "projects"), appData: path.join(OUT, "appdata"), fixtures, mouths: path.join(OUT, "mouths"),
      voice: [path.join(ROOT, "voice/audio/voxcpm-mps-en-01.wav"), path.join(ROOT, "voice/audio/voxcpm-mps-en-02.wav")],
      cues: [path.join(ROOT, "lipsync/out/voxcpm-mps-en-01.json"), path.join(ROOT, "lipsync/out/voxcpm-mps-en-02.json")],
    });
    Object.assign(R, built.report);
    R.projectFolder = scrub(built.dir);
    R.projectFiles = readdirSync(built.dir, { recursive: true }).filter((f) => statSync(path.join(built.dir, f)).isFile()).map(String).sort();

    // 7: preview (shown) and export (hidden) windows, same bundle, reading the reopened project folder
    const dist = path.resolve(here, "../dist");
    protocol.handle("app", (req) => {
      const u = new URL(req.url);
      if (u.host !== "app") return new Response("not found", { status: 404 });
      const isProj = u.pathname.startsWith("/project/");
      const root = isProj ? built.dir : dist;
      const file = path.resolve(root, "." + decodeURIComponent(isProj ? u.pathname.slice("/project".length) : u.pathname));
      if (!file.startsWith(root + path.sep)) return new Response("forbidden", { status: 403 });
      return net.fetch(pathToFileURL(file).href);
    });
    session.defaultSession.setPermissionRequestHandler((_w, _p, cb) => cb(false));
    const mk = (show) => {
      const w = new BrowserWindow({ width: 1000, height: 600, x: 40, y: 40, show,
        webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false, backgroundThrottling: false, preload: path.join(here, "preload.cjs") } });
      w.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
      return w;
    };
    const preview = mk(true); exportWin = mk(false);
    exportWin.webContents.on("did-finish-load", () => {
      const { port1, port2 } = new MessageChannelMain();
      port = port1; port.on("message", (e) => current?.(e.data)); port.start();
      exportWin.webContents.postMessage("exportWindow:port", null, [port2]);
    });
    await Promise.all([preview.loadURL("app://app/index.html?role=preview"), exportWin.loadURL("app://app/index.html?role=export")]);
    const readyP = await js(preview, "window.__demo.ready"), readyE = await js(exportWin, "window.__demo.ready");
    await js(exportWin, "window.__demo.portReady()");
    const shuffled = [...SAMPLE].reverse().sort((a, b) => ((a * 7919) % 13) - ((b * 7919) % 13));
    const hp = await js(preview, `window.__demo.hashes(${JSON.stringify(SAMPLE)})`);
    const he = await js(exportWin, `window.__demo.hashes(${JSON.stringify(SAMPLE)})`);
    const hr = await js(exportWin, `window.__demo.hashes(${JSON.stringify(shuffled)})`);
    R.preview = { ready: readyP && readyE, previewShown: preview.isVisible(), exportHidden: !exportWin.isVisible(), frames: SAMPLE, randomOrder: shuffled,
      previewEqualsExport: SAMPLE.every((n) => hp[n] === he[n]), randomEqualsSequential: SAMPLE.every((n) => hr[n] === he[n]), hashes: he };

    // 8: cancelled export first (must leave no file), then the real export
    const cancel = await runJob({ outFile: path.join(OUT, "exports-cancel", "demo.mp4"), mixWav: path.join(OUT, "work", "mix-cancel.wav"), cancelAfter: 60 });
    await new Promise((r) => setTimeout(r, 300));
    R.cancel = { ...cancel, filesLeft: readdirSync(path.join(OUT, "exports-cancel")) };
    const mp4 = path.join(OUT, "exports", "MotionStudio AI Technical Demo.mp4"), mixWav = path.join(OUT, "work", "mix.wav");
    const exp = await runJob({ outFile: mp4, mixWav });
    R.export = { ...exp, exists: existsSync(mp4), bytes: existsSync(mp4) ? statSync(mp4).size : 0, ffmpeg: scrub(execFileSync(FFMPEG, ["-version"], { encoding: "utf8" }).split("\n")[0]) };
    if (!exp.ok) throw new Error("export failed: " + JSON.stringify(exp));

    // 9: verification
    const probe = JSON.parse(execFileSync(FFPROBE, ["-v", "error", "-count_frames", "-show_streams", "-show_format", "-of", "json", mp4], { encoding: "utf8" }));
    const v = probe.streams.find((s) => s.codec_type === "video"), a = probe.streams.find((s) => s.codec_type === "audio");
    R.probe = { video: { codec: v.codec_name, profile: v.profile, width: v.width, height: v.height, rate: v.r_frame_rate, frames: +v.nb_read_frames, pixFmt: v.pix_fmt, colorSpace: v.color_space },
      audio: a && { codec: a.codec_name, sampleRate: +a.sample_rate, channels: a.channels }, durationS: +probe.format.duration };
    const keep = new Set(SAMPLE.flatMap((n) => [n - 1, n, n + 1]));
    const { frames, count } = await decodeFrames(mp4, keep);
    const ref = new Map();
    for (const n of keep) ref.set(n, Buffer.from(await js(exportWin, `window.__demo.frameB64(${n})`), "base64"));
    R.parity = { framesDecoded: count, perFrame: Object.fromEntries(SAMPLE.map((n) => {
      const d = frames.get(n), self = cmp(ref.get(n), d, 4, 3), prev = cmp(ref.get(n - 1), d, 4, 3), next = cmp(ref.get(n + 1), d, 4, 3);
      const neighboursDiffer = cmp(ref.get(n - 1), ref.get(n), 4, 4).maxDiff > 0 && cmp(ref.get(n + 1), ref.get(n), 4, 4).maxDiff > 0;
      return [n, { ...self, psnrPrev: prev.psnr, psnrNext: next.psnr, neighboursDiffer, bestIsSelf: self.psnr > prev.psnr && self.psnr > next.psnr }];
    })) };
    const mix = readWavF32Stereo(mixWav), dec = decodeAudio(mp4);
    R.audioSync = { mixSamples: mix[0].length, decodedSamples: dec[0].length, window: "4.4 s to 12.2 s", ...xcorr(mix, dec, Math.round(4.4 * SR), Math.round(12.2 * SR), 2400) };
    // Placement: each voice must start in the mix where its clip starts (clip start + the take's own leading silence).
    const TH = 0.02, onset = (sig, from = 0) => { for (let i = from; i < sig.n; i++) if (Math.abs(sig.at(i)) > TH * sig.scale) return i; return -1; };
    const srcMono = (file) => { const raw = execFileSync(FFMPEG, ["-v", "error", "-i", file, "-f", "f32le", "-ac", "1", "-ar", String(SR), "-"], { maxBuffer: 64 << 20 }); const a = new Float32Array(raw.buffer, raw.byteOffset, raw.length / 4); return { at: (i) => a[i], n: a.length, scale: 1 }; };
    // equal-power pan of a mono source: L + R = x (cos + sin) of (pan + 1) / 2 * pi / 2
    const sumOf = (pan) => { const x = ((pan + 1) / 2) * (Math.PI / 2); return { at: (i) => dec[0][i] + dec[1][i], n: dec[0].length, scale: Math.cos(x) + Math.sin(x) }; };
    R.placement = [["voice-alex", "voxcpm-mps-en-01.wav", 4.5, -0.3], ["voice-mia", "voxcpm-mps-en-02.wav", 8.5, 0.3]].map(([id, f, start, pan]) => {
      const s = onset(srcMono(path.join(ROOT, "voice/audio", f))), expected = Math.round(start * SR) + s, got = onset(sumOf(pan), Math.round((start - 0.1) * SR));
      return { id, clipStartS: start, takeOnsetMs: +(s / SR * 1000).toFixed(2), expectedOnsetS: +(expected / SR).toFixed(4), mp4OnsetS: +(got / SR).toFixed(4), errorMs: +(((got - expected) / SR) * 1000).toFixed(2) };
    });
    R.ok = true;
  } catch (e) {
    R.ok = false; R.error = scrub(e?.stack ?? e);
  }
  writeFileSync(path.join(RESULTS, `stage-g-${R.date}.json`), JSON.stringify(R, null, 2) + "\n");
  console.log("STAGE G", scrub(JSON.stringify({ ok: R.ok, error: R.error })));
  app.quit();
});
