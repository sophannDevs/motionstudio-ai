import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { _electron as electron, type ElectronApplication, type Page } from "playwright";
import { writeFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";

const here = path.dirname(fileURLToPath(import.meta.url));
const RESULTS = path.join(here, "../results");
const out: Record<string, unknown> = { machine: "macOS arm64, Apple M3 Pro (14-core GPU), 18 GiB", electron: "45.7.0", pixi: "8.23.0" };
let app: ElectronApplication, page: Page;

const memMB = () => app.evaluate(({ app }) => {
  const by: Record<string, number> = {};
  for (const m of app.getAppMetrics()) by[m.type] = (by[m.type] ?? 0) + m.memory.workingSetSize / 1024;
  return Object.fromEntries(Object.entries(by).map(([k, v]) => [k, Math.round(v)]));
});

beforeAll(async () => {
  execFileSync(process.execPath, [path.join(here, "../../node_modules/vite/bin/vite.js"), "build", "--config", path.join(here, "../vite.config.ts"), "--logLevel", "error"]);
  app = await electron.launch({ args: [path.join(here, "../src/main.mjs")] });
  page = await app.firstWindow();
  page.on("console", (m) => { if (m.type() === "error") console.log("RENDERER ERROR", m.text()); });
  page.on("pageerror", (e) => console.log("RENDERER EXCEPTION", e.message));
  await page.waitForFunction(() => (window as any).__poc !== undefined, null, { timeout: 30_000 });
  expect(await page.evaluate(() => (window as any).__poc.ready)).toBe(true);
  out.gpu = await page.evaluate(() => (window as any).__poc.info());
  out.memoryAfterLoadMB = await memMB();
}, 120_000);
// TE03_SUFFIX lets a single case run on a fresh launch without overwriting the full-suite results.
const SUFFIX = process.env.TE03_SUFFIX ?? "";

afterAll(async () => {
  await app?.close();
  mkdirSync(RESULTS, { recursive: true });
  writeFileSync(path.join(RESULTS, `te-03-2026-12-12${SUFFIX}.json`), JSON.stringify(out, null, 2));
});

describe("TE-03 scene rendering", () => {
  it("scrub: 200 random frames under 50 ms worst (REQ-07 AC3)", async () => {
    await page.evaluate(() => (window as any).__poc.scrub(20)); // warm-up
    const r = await page.evaluate(() => (window as any).__poc.scrub(200));
    out.scrub1080 = r; console.log("TE-03 SCRUB", JSON.stringify(r));
    expect(r.pixi.worst).toBeLessThan(50);
  }, 60_000);

  it("playback: 450 frames at 30 fps, half-resolution preview, 0 dropped (REQ-07 AC1)", async () => {
    const r = await page.evaluate(() => (window as any).__poc.playback(0.5));
    out.playbackHalf = r; console.log("TE-03 PLAY 0.5", JSON.stringify(r));
    const full = await page.evaluate(() => (window as any).__poc.playback(1));
    out.playbackFull = full; console.log("TE-03 PLAY 1.0", JSON.stringify(full));
    expect(r.backing).toEqual([960, 540]); // measured canvas size, not the requested value
    expect(full.backing).toEqual([1920, 1080]);
    expect(r.dropped).toBe(0);
  }, 60_000);

  it("text: fonts cover every character; Khmer cluster is shaped (automatic signal)", async () => {
    const r = await page.evaluate(() => (window as any).__poc.text());
    out.text = r; console.log("TE-03 TEXT", JSON.stringify(r));
    expect(r.fontsCover).toEqual({ en: true, km: true, ko: true });
    expect(r.khmerClusterWidth).toBeLessThan(r.khmerPartsWidthSum);
    for (const id of ["textEn", "textKm", "textKo"]) {
      const c = await page.evaluate((i) => (window as any).__poc.textCrop(i), id);
      writeFileSync(path.join(RESULTS, `te-03-${id}.png`), Buffer.from(c.png.split(",")[1], "base64"));
    }
  });

  it("selection: hit test returns the layer under the point", async () => {
    // frame 150 (5 s): Alex is at x=820 (camera moves slightly); Mia near x=1550; corners are background
    const centre = await page.evaluate(() => (window as any).__poc.hitTest(960, 540));
    const corner = await page.evaluate(() => (window as any).__poc.hitTest(5, 5));
    const mia = await page.evaluate(() => (window as any).__poc.hitLayerCentre("mia"));
    out.hitTest = { centre, corner, mia };
    expect(corner).toBe("bg");
    expect(typeof centre).toBe("string");
    expect(["mia", "miaArm"]).toContain(mia.hit); // positive control: a character under the point is selected
  });

  it("resize changes the backing store and keeps rendering", async () => {
    const r = await page.evaluate(() => (window as any).__poc.resize(1280, 720));
    expect(r).toEqual([1280, 720]);
  });

  it("deterministic: the same frame renders identical pixels after seeking elsewhere", async () => {
    const a = await page.evaluate(() => (window as any).__poc.frameHash(150));
    await page.evaluate(() => { const p = (window as any).__poc; p.frameHash(400); p.frameHash(3); });
    const b = await page.evaluate(() => (window as any).__poc.frameHash(150));
    expect(b).toBe(a);
  });

  it("textures: 20 x 512x512 load and dispose, 10 cycles (recorded)", async () => {
    const before = await memMB();
    const r = await page.evaluate(() => (window as any).__poc.textures(10));
    const after = await memMB();
    out.textures = { ...r, memoryBeforeMB: before, memoryAfterMB: after };
    console.log("TE-03 TEX", JSON.stringify(out.textures));
    expect(r.load20x512.n).toBe(10);
  }, 60_000);

  it("PixiJS against Canvas 2D with more layers (recorded)", async () => {
    const r = await page.evaluate(() => (window as any).__poc.stress([100, 500, 1000, 2000]));
    out.stress = r; out.memoryAfterStressMB = await memMB();
    console.log("TE-03 STRESS", JSON.stringify(r));
    expect(Object.keys(r).length).toBe(4);
  }, 120_000);

  it("WebGL context loss: rendering resumes and matches the pre-loss frame", async () => {
    const r = await page.evaluate(() => (window as any).__poc.contextLoss());
    for (const k of ["beforePng", "afterPng"]) { if (r[k]) writeFileSync(path.join(RESULTS, `te-03-ctx-${k === "beforePng" ? "before" : "after"}${SUFFIX}.png`), Buffer.from(r[k].split(",")[1], "base64")); delete r[k]; }
    out.contextLoss = r; console.log("TE-03 CTX", JSON.stringify(r));
    expect(r.error).toBeNull();
    expect(r.contextLost).toBe(false);
    expect(r.maxDiff).toBeGreaterThanOrEqual(0);
    expect(r.maxDiff).toBeLessThanOrEqual(2);
  }, 30_000);
});
