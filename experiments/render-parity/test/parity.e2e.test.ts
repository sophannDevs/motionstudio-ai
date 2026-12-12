// TE-14: preview window against hidden export window, then through the codec. Writes results/te-14-2026-12-12.json.
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { _electron as electron, type ElectronApplication, type Page } from "playwright";
import { execFileSync, spawn } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { presetConfig, type ExportConfiguration } from "../../ffmpeg-encoding/src/presets.ts";
import { runExport, FFMPEG } from "../../ffmpeg-encoding/src/export.ts";

const here = import.meta.dirname;
const SCENE = path.join(here, "../../scene-rendering");
const OUT = path.join(here, "../.out"), RESULTS = path.join(here, "../results");
const W = 1920, H = 1080, FRAMES = 150;
const SAMPLE = [1, 10, 25, 40, 55, 70, 85, 100, 115, 130, 140, 148];
const out: Record<string, any> = {};
let app: ElectronApplication, preview: Page, exporter: Page;

type Method = "canvas" | "extract";
const grab = async (p: Page, n: number, m: Method): Promise<Buffer> =>
  Buffer.from((await p.evaluate(([n, m]) => (window as any).__poc.frameRGBA(n, m), [n, m] as const)).b64, "base64");

function cmp(a: Buffer, b: Buffer, aStride: 3 | 4, bStride: 3 | 4) {
  let max = 0, sq = 0, over8 = 0, n = 0;
  for (let p = 0, i = 0, j = 0; p < W * H; p++, i += aStride, j += bStride) for (let c = 0; c < 3; c++) {
    const d = Math.abs(a[i + c]! - b[j + c]!); if (d > max) max = d; if (d > 8) over8++; sq += d * d; n++;
  }
  const mse = sq / n;
  return { maxDiff: max, psnr: mse === 0 ? Infinity : +(10 * Math.log10((255 * 255) / mse)).toFixed(2), over8Share: +(over8 / n).toFixed(6) };
}

/** Decode an MP4 to RGB24 (BT.709 limited range in), keeping only the wanted frame indices. */
function decode(file: string, keep: Set<number>): Promise<{ frames: Map<number, Buffer>; count: number }> {
  return new Promise((resolve, reject) => {
    const p = spawn(FFMPEG, ["-v", "error", "-i", file, "-vf", "scale=in_color_matrix=bt709:in_range=tv,format=rgb24", "-f", "rawvideo", "-"], { shell: false });
    const size = W * H * 3, frames = new Map<number, Buffer>(); let acc: Buffer[] = [], have = 0, idx = 0;
    p.stdout.on("data", (d: Buffer) => {
      acc.push(d); have += d.length;
      while (have >= size) {
        const all = Buffer.concat(acc); if (keep.has(idx)) frames.set(idx, Buffer.from(all.subarray(0, size)));
        idx++; acc = [all.subarray(size)]; have = all.length - size;
      }
    });
    p.on("close", (c) => (c === 0 ? resolve({ frames, count: idx }) : reject(new Error(`decode exit ${c}`))));
  });
}

/** RGBA to 4:2:0 BT.709 limited range and back to RGB24, with no codec. */
function convertOnly(rgba: Buffer): Buffer {
  const yuv = execFileSync(FFMPEG, ["-v", "error", "-f", "rawvideo", "-pix_fmt", "rgba", "-s", `${W}x${H}`, "-i", "-",
    "-vf", "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p", "-f", "rawvideo", "-"], { input: rgba, maxBuffer: 64 << 20 });
  return execFileSync(FFMPEG, ["-v", "error", "-f", "rawvideo", "-pix_fmt", "yuv420p", "-s", `${W}x${H}`, "-i", "-",
    "-vf", "scale=in_color_matrix=bt709:in_range=tv,format=rgb24", "-f", "rawvideo", "-"], { input: yuv, maxBuffer: 64 << 20 });
}

beforeAll(async () => {
  rmSync(OUT, { recursive: true, force: true }); mkdirSync(OUT, { recursive: true }); mkdirSync(RESULTS, { recursive: true });
  execFileSync(process.execPath, [path.join(here, "../../node_modules/vite/bin/vite.js"), "build", "--config", path.join(SCENE, "vite.config.ts"), "--logLevel", "error"]);
  app = await electron.launch({ args: [path.join(SCENE, "src/main.mjs")], env: { ...process.env, POC_EXPORT_WINDOW: "1" } });
  const deadline = Date.now() + 30_000;
  while ((!preview || !exporter) && Date.now() < deadline) {
    for (const p of app.windows()) { if (p.url().includes("role=preview")) preview = p; if (p.url().includes("role=export")) exporter = p; }
    if (!preview || !exporter) await new Promise((r) => setTimeout(r, 100));
  }
  for (const p of [preview, exporter]) {
    p.on("pageerror", (e) => console.log("RENDERER EXCEPTION", e.message));
    await p.waitForFunction(() => (window as any).__poc !== undefined, null, { timeout: 30_000 });
    expect(await p.evaluate(() => (window as any).__poc.ready)).toBe(true);
  }
  out.machine = "macOS arm64, Apple M3 Pro, 18 GiB";
  out.exportWindowVisible = await app.evaluate(() => (globalThis as any).__poc.exportWin.isVisible());
}, 120_000);
afterAll(async () => { await app?.close(); writeFileSync(path.join(RESULTS, "te-14-2026-12-12.json"), JSON.stringify(out, null, 2)); });

describe("TE-14 preview and export parity", () => {
  it("window parity: preview canvas equals hidden export window canvas (at most 1 per channel)", async () => {
    out.windowParity = {};
    for (const n of SAMPLE) out.windowParity[n] = cmp(await grab(preview, n, "canvas"), await grab(exporter, n, "canvas"), 4, 4);
    console.log("TE-14 WINDOW", JSON.stringify(out.windowParity));
    for (const n of SAMPLE) expect(out.windowParity[n].maxDiff).toBeLessThanOrEqual(1);
  }, 120_000);

  it("readback path: canvas against extract.pixels in the export window (recorded)", async () => {
    out.readbackPath = {};
    for (const n of [10, 70, 140]) out.readbackPath[n] = cmp(await grab(exporter, n, "canvas"), await grab(exporter, n, "extract"), 4, 4);
    console.log("TE-14 READBACK", JSON.stringify(out.readbackPath));
  }, 60_000);

  it("text-extract side effect (TE-03 finding, recorded)", async () => {
    const a = await grab(exporter, 140, "canvas");
    await exporter.evaluate(() => (window as any).__poc.rawExtract("textKm"));
    const b = await grab(exporter, 140, "canvas");
    const before = await exporter.evaluate(() => (window as any).__poc.nodeInfo("textKm"));
    out.textExtractSideEffect = { ...cmp(a, b, 4, 4), isRenderGroupAfterExtract: before.isRenderGroup, groupTransformAfterExtract: before.group };
    // Mitigation: turn the render group off again and read the same frame.
    out.textExtractSideEffect.disableRenderGroup = await exporter.evaluate(() => (window as any).__poc.disableRenderGroup("textKm"));
    out.textExtractSideEffect.afterMitigation = cmp(a, await grab(exporter, 140, "canvas"), 4, 4);
    console.log("TE-14 TEXTCROP", JSON.stringify(out.textExtractSideEffect));
  }, 60_000);

  // The text-extract run above may change the export window, so the codec runs use a fresh pair of windows.
  it("through the codec: decoded export frames against preview frames (35 dB, no frame shift)", async () => {
    await app.close();
    app = await electron.launch({ args: [path.join(SCENE, "src/main.mjs")], env: { ...process.env, POC_EXPORT_WINDOW: "1" } });
    preview = exporter = undefined as any;
    const deadline = Date.now() + 30_000;
    while ((!preview || !exporter) && Date.now() < deadline) {
      for (const p of app.windows()) { if (p.url().includes("role=preview")) preview = p; if (p.url().includes("role=export")) exporter = p; }
      if (!preview || !exporter) await new Promise((r) => setTimeout(r, 100));
    }
    for (const p of [preview, exporter]) { await p.waitForFunction(() => (window as any).__poc !== undefined, null, { timeout: 30_000 }); await p.evaluate(() => (window as any).__poc.ready); }

    const need = new Set<number>(); for (const n of SAMPLE) [n - 1, n, n + 1].forEach((k) => need.add(k));
    const ref = new Map<number, Buffer>(); for (const k of need) ref.set(k, await grab(preview, k, "canvas"));

    out.conversionOnly = {};
    for (const n of [10, 70, 140]) out.conversionOnly[n] = cmp(ref.get(n)!, convertOnly(ref.get(n)!), 4, 3);

    out.codec = {};
    for (const kind of ["software", "hardware"] as const) {
      const cfg: ExportConfiguration = { ...presetConfig("YouTube", "16:9", "high"), encoder: kind, audio: { include: false, codec: "aac", bitrateKbps: 192 } };
      const file = path.join(OUT, `parity_${kind}.mp4`);
      const t = performance.now();
      const r = await runExport(cfg, { outFile: file, frames: FRAMES, frame: (n) => grab(exporter, n, "canvas") });
      expect(r.ok, JSON.stringify(r.attempts.at(-1)?.stderrTail)).toBe(true);
      const { frames, count } = await decode(file, new Set(SAMPLE));
      const per: Record<number, any> = {};
      for (const n of SAMPLE) {
        const d = frames.get(n)!;
        const self = cmp(ref.get(n)!, d, 4, 3), prev = cmp(ref.get(n - 1)!, d, 4, 3), next = cmp(ref.get(n + 1)!, d, 4, 3);
        const neighboursDiffer = cmp(ref.get(n - 1)!, ref.get(n)!, 4, 4).maxDiff > 0 || cmp(ref.get(n + 1)!, ref.get(n)!, 4, 4).maxDiff > 0;
        per[n] = { ...self, psnrPrev: prev.psnr, psnrNext: next.psnr, neighboursDiffer, closestIsSelf: self.psnr >= prev.psnr && self.psnr >= next.psnr };
      }
      out.codec[kind] = { framesDecoded: count, transportAndEncodeMs: Math.round(performance.now() - t), perFrame: per };
      console.log("TE-14 CODEC", kind, JSON.stringify(out.codec[kind]));
      expect(count).toBe(FRAMES);
      for (const n of SAMPLE) {
        expect(per[n].psnr).toBeGreaterThanOrEqual(35);
        if (per[n].neighboursDiffer) expect(per[n].closestIsSelf).toBe(true);
      }
    }
  }, 900_000);
});
