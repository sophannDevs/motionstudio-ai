// TE-11 export transport, audio and sync. Writes results/te-11-2026-12-12.json.
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { _electron as electron, type ElectronApplication, type Page } from "playwright";
import { execFileSync, spawn } from "node:child_process";
import { mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";

const here = import.meta.dirname;
const OUT = path.join(here, "../.out"), RESULTS = path.join(here, "../results");
const FFMPEG = process.env.FFMPEG ?? "ffmpeg", FFPROBE = process.env.FFPROBE ?? "ffprobe";
const W = 1920, H = 1080;
const out: Record<string, any> = {};
let app: ElectronApplication, page: Page;

const job = (j: Record<string, unknown>) => app.evaluate((_e, j) => (globalThis as any).__te11main.runJob(j), j) as Promise<any>;
const files = () => readdirSync(OUT).filter((f) => f.endsWith(".mp4") || f.endsWith(".partial"));

function probe(file: string) {
  return JSON.parse(execFileSync(FFPROBE, ["-v", "error", "-count_frames", "-show_streams", "-show_format", "-of", "json", file]).toString());
}
function decodeRaw(args: string[]): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const p = spawn(FFMPEG, ["-v", "error", ...args, "-"], { shell: false }); const parts: Buffer[] = [];
    p.stdout.on("data", (d) => parts.push(d)); p.on("close", (c) => (c === 0 ? resolve(Buffer.concat(parts)) : reject(new Error(`ffmpeg ${c}`))));
  });
}
async function psnrAgainstWindow(file: string, frames: number[]) {
  const all = await decodeRaw(["-i", file, "-vf", "scale=in_color_matrix=bt709:in_range=tv,format=rgb24", "-f", "rawvideo"]);
  const res: Record<number, number> = {};
  for (const n of frames) {
    const ref = Buffer.from((await page.evaluate((n) => (window as any).__poc.frameRGBA(n, "canvas"), n)).b64, "base64");
    const dec = all.subarray(n * W * H * 3, (n + 1) * W * H * 3);
    let sq = 0; for (let p = 0; p < W * H; p++) for (let c = 0; c < 3; c++) { const d = ref[p * 4 + c]! - dec[p * 3 + c]!; sq += d * d; }
    res[n] = +(10 * Math.log10((255 * 255) / (sq / (W * H * 3)))).toFixed(2);
  }
  return res;
}

beforeAll(async () => {
  rmSync(OUT, { recursive: true, force: true }); mkdirSync(OUT, { recursive: true }); mkdirSync(RESULTS, { recursive: true });
  execFileSync(process.execPath, [path.join(here, "../../node_modules/vite/bin/vite.js"), "build", "--config", path.join(here, "../vite.config.ts"), "--logLevel", "error"]);
  app = await electron.launch({ args: [path.join(here, "../src/main.mjs")] });
  page = await app.firstWindow();
  page.on("pageerror", (e) => console.log("RENDERER EXCEPTION", e.message));
  page.on("console", (m) => { if (m.type() === "error") console.log("RENDERER ERROR", m.text()); });
  await page.waitForFunction(() => (window as any).__te11 !== undefined && (window as any).__poc !== undefined, null, { timeout: 30_000 });
  expect(await page.evaluate(() => (window as any).__poc.ready)).toBe(true);
  expect(await page.evaluate(() => (window as any).__te11.portReady())).toBe(true);
  out.machine = "macOS arm64, Apple M3 Pro, 18 GiB";
  out.exportWindowVisible = await app.evaluate(() => (globalThis as any).__te11main.visible());
}, 120_000);
afterAll(async () => { await app?.close(); writeFileSync(path.join(RESULTS, "te-11-2026-12-12.json"), JSON.stringify(out, null, 2)); });

describe("TE-11 export transport, audio and sync", () => {
  it("MessagePort to FFmpeg: in order, all frames, k respected, 35 dB", async () => {
    const r = await job({ kind: "frames", sink: "ffmpeg", encoder: "hardware", frames: 300, k: 4, outFile: path.join(OUT, "port_vt.mp4") });
    const p = probe(path.join(OUT, "port_vt.mp4")); const v = p.streams.find((s: any) => s.codec_type === "video");
    out.portCorrectness = { ...r, mp4Frames: +v.nb_read_frames, mp4DurationS: +p.format.duration, psnr: await psnrAgainstWindow(path.join(OUT, "port_vt.mp4"), [0, 77, 150, 299]) };
    console.log("TE-11 PORT", JSON.stringify(out.portCorrectness));
    expect(r.ok).toBe(true); expect(r.received).toBe(300); expect(r.outOfOrder).toBe(0);
    expect(r.renderer.maxInFlight).toBeLessThanOrEqual(4); expect(+v.nb_read_frames).toBe(300);
    for (const v of Object.values(out.portCorrectness.psnr)) expect(v as number).toBeGreaterThanOrEqual(35);
  }, 300_000);

  it("port validation: a short frame is refused and leaves 0 files", async () => {
    const before = files();
    const r = await job({ kind: "frames", sink: "ffmpeg", encoder: "hardware", frames: 60, k: 2, corruptAt: 5, outFile: path.join(OUT, "corrupt.mp4") });
    out.portValidation = { ok: r.ok, error: r.error, received: r.received, filesLeft: files().filter((f) => !before.includes(f)) };
    console.log("TE-11 VALIDATION", JSON.stringify(out.portValidation));
    expect(r.ok).toBe(false); expect(r.error).toMatch(/refused frame/); expect(out.portValidation.filesLeft).toEqual([]);
    await new Promise((res) => setTimeout(res, 1000)); // let the renderer see "stop"
  }, 120_000);

  it("throughput: k, transfer, FFmpeg against a discarding sink (recorded)", async () => {
    out.throughput = [];
    const runs: Record<string, unknown>[] = [];
    // Transferred buffers: a message whose transfer list holds an ArrayBuffer reaches MessagePortMain as null
    // (Electron 45.7.0, found in this run), so this variant is recorded as a failure, not measured.
    const tr = await job({ kind: "frames", sink: "null", frames: 30, k: 4, transfer: true });
    out.transferVariant = { ok: tr.ok, error: tr.error, received: tr.received };
    console.log("TE-11 TRANSFER", JSON.stringify(out.transferVariant));
    expect(tr.ok).toBe(false);
    await new Promise((res) => setTimeout(res, 1000));
    for (const k of [1, 2, 4, 8]) runs.push({ sink: "null", k }, { sink: "ffmpeg", encoder: "hardware", k });
    runs.push({ sink: "ffmpeg", encoder: "software", k: 4 });
    for (const [i, x] of runs.entries()) {
      const r = await job({ kind: "frames", frames: 300, outFile: path.join(OUT, `tp_${i}.mp4`), ...x });
      expect(r.ok, JSON.stringify(r.error ?? r.stderrTail)).toBe(true);
      out.throughput.push({ ...x, wallMs: r.wallMs, fps: +(300 / (r.wallMs / 1000)).toFixed(1), renderAndReadbackMs: r.renderer.renderAndReadbackMs, waitingForAcksMs: r.renderer.waitingForAcksMs, maxInFlight: r.renderer.maxInFlight, peakMainWorkingSetMB: r.peakMainWorkingSetMB });
    }
    console.log("TE-11 THROUGHPUT", JSON.stringify(out.throughput));
  }, 900_000);

  it("60 s at 1920x1080 over the port (recorded)", async () => {
    out.export60 = {};
    for (const encoder of ["hardware", "software"]) {
      const r = await job({ kind: "frames", sink: "ffmpeg", encoder, frames: 1800, k: 4, outFile: path.join(OUT, `e60_${encoder}.mp4`) });
      expect(r.ok, JSON.stringify(r.error ?? r.stderrTail)).toBe(true);
      out.export60[encoder] = { wallMs: r.wallMs, realtimeFactor: +(60000 / r.wallMs).toFixed(2), renderAndReadbackMs: r.renderer.renderAndReadbackMs, waitingForAcksMs: r.renderer.waitingForAcksMs, peakMainWorkingSetMB: r.peakMainWorkingSetMB };
    }
    console.log("TE-11 E60", JSON.stringify(out.export60));
  }, 900_000);

  it("WebCodecs H.264 in the export window, copied into MP4 (recorded)", async () => {
    const r = await job({ kind: "webcodecs", frames: 300, k: 4, outFile: path.join(OUT, "webcodecs.mp4") });
    out.webcodecs = { ok: r.ok, error: r.error, chunks: r.chunkCount, wallMs: r.wallMs, renderer: r.renderer };
    if (r.ok) {
      const p = probe(path.join(OUT, "webcodecs.mp4")); const v = p.streams.find((s: any) => s.codec_type === "video");
      out.webcodecs.mp4 = { durationS: +p.format.duration, frames: +v.nb_read_frames, codec: v.codec_name, profile: v.profile, w: v.width, h: v.height, fps: v.avg_frame_rate, pix: v.pix_fmt, matrix: v.color_space ?? null, range: v.color_range ?? null, bytes: +p.format.size };
      out.webcodecs.psnr = await psnrAgainstWindow(path.join(OUT, "webcodecs.mp4"), [0, 77, 150, 299]);
    }
    console.log("TE-11 WEBCODECS", JSON.stringify(out.webcodecs));
  }, 300_000);

  it("mix rules: expected samples within 0.0001", async () => {
    out.mixRules = await page.evaluate(() => (window as any).__te11.mixRules());
    console.log("TE-11 MIX", JSON.stringify(out.mixRules));
    for (const c of out.mixRules) expect(c.maxErr, c.name).toBeLessThanOrEqual(1e-4);
  }, 60_000);

  it("offline mix equals live mix within 0.001 (AA-06)", async () => {
    // Repeated 5 times. The first harness captured with ScriptProcessor and failed 3 of 5 runs at 0.814, always at a
    // quantum boundary inside a capture block; capture now uses an AudioWorklet that tags each quantum with its frame.
    out.offlineVsLive = [];
    for (let i = 0; i < 5; i++) out.offlineVsLive.push(await page.evaluate(() => (window as any).__te11.offlineVsLive()));
    console.log("TE-11 LIVE", JSON.stringify(out.offlineVsLive));
    for (const r of out.offlineVsLive) {
      expect(r.error).toBeUndefined();
      expect(r.missingInCompared, "capture lost a render quantum in the compared range: harness invalid").toBe(0);
      expect(r.comparedSeconds).toBeGreaterThanOrEqual(2.5);
      expect(r.maxDiff).toBeLessThanOrEqual(1e-3);
    }
  }, 120_000);

  it("sync in the MP4: every click within ±1 frame of its flash", async () => {
    const file = path.join(OUT, "sync.mp4");
    const r = await job({ kind: "sync", frames: 300, k: 4, encoder: "hardware", flashEvery: 30, outFile: file });
    expect(r.ok, JSON.stringify(r.error ?? r.stderrTail)).toBe(true);
    const p = probe(file);
    const vs = p.streams.find((s: any) => s.codec_type === "video"), as = p.streams.find((s: any) => s.codec_type === "audio");
    const luma = await decodeRaw(["-i", file, "-vf", "scale=64:36,format=gray", "-f", "rawvideo"]);
    const flashes: number[] = [];
    for (let n = 0; n * 64 * 36 < luma.length; n++) { let s = 0; for (let i = 0; i < 64 * 36; i++) s += luma[n * 64 * 36 + i]!; if (s / (64 * 36) > 200) flashes.push(n); }
    const pcm = await decodeRaw(["-i", file, "-map", "0:a:0", "-ac", "1", "-ar", "48000", "-f", "f32le"]);
    const a = new Float32Array(pcm.buffer, pcm.byteOffset, pcm.length / 4);
    const onsets: number[] = [];
    for (let i = 0; i < a.length; i++) if (Math.abs(a[i]!) > 0.3 && (onsets.length === 0 || i - onsets.at(-1)! > 24000)) onsets.push(i);
    const vStart = +(vs.start_time ?? 0), aStart = +(as.start_time ?? 0);
    const pairs = flashes.map((n, i) => { const vt = vStart + n / 30, at = onsets[i] !== undefined ? aStart + onsets[i]! / 48000 : NaN; return { flashFrame: n, videoS: +vt.toFixed(4), audioS: +at.toFixed(4), offsetMs: +((at - vt) * 1000).toFixed(2) }; });
    out.sync = { videoStart: vStart, audioStart: aStart, flashes: flashes.length, clicks: onsets.length, pairs, renderer: r.renderer };
    console.log("TE-11 SYNC", JSON.stringify(out.sync));
    expect(flashes.length).toBe(9); expect(onsets.length).toBe(9);
    for (const pr of pairs) expect(Math.abs(pr.offsetMs)).toBeLessThanOrEqual(1000 / 30);
  }, 300_000);

  it("playback clock readings (recorded)", async () => {
    out.clock = await page.evaluate(() => (window as any).__te11.clock());
    console.log("TE-11 CLOCK", JSON.stringify(out.clock));
  }, 60_000);
});
