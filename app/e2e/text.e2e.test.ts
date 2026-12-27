// DEV-082 (ANIM-05 AC1, SYS-06 AC2): the fixture pack's Khmer and Korean lines, drawn by the stage on the editor
// canvas and in an exported frame, must look like the browser's own rendering of the same text in the bundled
// fonts: same ink size (no fallback font, no clipped stacks) and, in the 1:1 exported frame, the same glyph
// shapes. The crops are written to test-results/text/ for the native-reader review (ANIM-05 AC2). Last, a text
// layer made in the UI, with the Bounce preset applied there, moves in the export as its keys say (ANIM-04 AC1).
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { DEV_TOOLS_WHERE, devTools, launch, removeDir, stubDialogs, tempDir, type Launched } from './helpers';
import { encodePng } from '../scripts/make-fixture-pack.mjs';
import { parseProjectText, secondsToTicks, serializeProject, type Layer } from '../src/shared/schema';

const { ffmpeg: FFMPEG } = await devTools();
if (!FFMPEG) console.warn(`text e2e: the exported-frame check is skipped: FFmpeg was not found in ${DEV_TOOLS_WHERE}`);

const PACK = path.join(__dirname, 'fixtures/pack');
const pack = JSON.parse(readFileSync(path.join(PACK, 'pack.json'), 'utf8')) as { text: { km: string; ko: string } };
const SHOTS = path.join(__dirname, '../test-results/text');

const root = tempDir('ms-e2e-text-');
const projectsDir = path.join(root, 'projects');
const projectDir = path.join(projectsDir, 'Text film.msproj');
const outDir = path.join(root, 'out');
const out = path.join(outDir, 'Text film.mp4');
const out2 = path.join(outDir, 'Text film bounce.mp4');
const userData = path.join(root, 'user-data');
let L: Launched | undefined;

const BG = [0x11, 0x13, 0x18] as const;
const SIZE = 56;
/** Each line: its layer, font and the centre the layer is placed at. */
const LINES = [
  { id: 'Tkm', name: 'Khmer line', value: pack.text.km, fontFamily: 'Noto Sans Khmer' as const, y: 360 },
  { id: 'Tko', name: 'Korean line', value: pack.text.ko, fontFamily: 'Noto Sans KR' as const, y: 720 },
];
type Line = (typeof LINES)[number];
const font = (l: Line) => `${SIZE}px "${l.fontFamily}"`;

/** A grey raster and its ink: pixels brighter than the midpoint between the background and white. */
interface Gray { w: number; h: number; v: Uint8Array }
const INK = (BG[0] + 255) / 2;
function inkBox(g: Gray, y0 = 0, y1 = g.h): { x: number; y: number; w: number; h: number } | null {
  let minX = Infinity, minY = Infinity, maxX = -1, maxY = -1;
  for (let y = Math.max(0, y0); y < Math.min(g.h, y1); y++)
    for (let x = 0; x < g.w; x++)
      if (g.v[y * g.w + x]! > INK) {
        minX = Math.min(minX, x);
        maxX = Math.max(maxX, x);
        minY = Math.min(minY, y);
        maxY = Math.max(maxY, y);
      }
  return maxX < 0 ? null : { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 };
}
function crop(g: Gray, b: { x: number; y: number; w: number; h: number }, pad = 4): Gray {
  const w = b.w + 2 * pad, h = b.h + 2 * pad;
  const v = new Uint8Array(w * h).fill(BG[0]);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const sx = b.x - pad + x, sy = b.y - pad + y;
      if (sx >= 0 && sy >= 0 && sx < g.w && sy < g.h) v[y * w + x] = g.v[sy * g.w + sx]!;
    }
  return { w, h, v };
}
/**
 * Ink overlap of two crops: intersection over union of the ink masks, at the best alignment within 2 px (the video
 * encoder blurs edges, so an edge row can fall either side of the ink threshold).
 */
function inkIoU(a: Gray, b: Gray): number {
  const ink = (g: Gray, x: number, y: number) => x >= 0 && y >= 0 && x < g.w && y < g.h && g.v[y * g.w + x]! > INK;
  let best = 0;
  for (let dy = -2; dy <= 2; dy++)
    for (let dx = -2; dx <= 2; dx++) {
      let inter = 0, union = 0;
      for (let y = -2; y < Math.max(a.h, b.h) + 2; y++)
        for (let x = -2; x < Math.max(a.w, b.w) + 2; x++) {
          const ia = ink(a, x, y);
          const ib = ink(b, x + dx, y + dy);
          if (ia && ib) inter++;
          if (ia || ib) union++;
        }
      if (union > 0) best = Math.max(best, inter / union);
    }
  return best;
}
function savePng(name: string, g: Gray) {
  mkdirSync(SHOTS, { recursive: true });
  const px = new Uint8Array(g.w * g.h * 4);
  for (let i = 0; i < g.w * g.h; i++) px.set([g.v[i]!, g.v[i]!, g.v[i]!, 255], i * 4);
  writeFileSync(path.join(SHOTS, `${name}.png`), encodePng({ w: g.w, h: g.h, px }));
}

/** A screenshot of an element as grey values, in device pixels. */
async function screenGray(locator: import('playwright').Locator): Promise<Gray> {
  const shot = await locator.screenshot();
  const g = await L!.app.evaluate(
    ({ nativeImage }, b64) => {
      const img = nativeImage.createFromBuffer(Buffer.from(b64, 'base64'));
      const { width, height } = img.getSize();
      const b = img.toBitmap(); // BGRA
      const v: number[] = [];
      for (let i = 0; i < b.length; i += 4) v.push(Math.round((b[i]! + b[i + 1]! + b[i + 2]!) / 3));
      return { w: width, h: height, v };
    },
    shot.toString('base64'),
  );
  return { w: g.w, h: g.h, v: Uint8Array.from(g.v) };
}

/** Checks each line's ink on a scaled canvas against the reference: 4 px and 4 % for the down-scaled texture. */
async function checkScaled(where: string, gray: Gray, scale: number) {
  for (const l of LINES) {
    const ref = await reference(l);
    expect(ref.loaded, `${l.name}: the bundled faces load`).toBe(true);
    const band = inkBox(gray, Math.round((l.y - 120) * scale), Math.round((l.y + 120) * scale));
    expect(band, `${where} ${l.name}: ink on the canvas`).not.toBeNull();
    savePng(`${where}-${l.id}`, crop(gray, band!));
    savePng(`reference-${l.id}`, ref.gray);
    const want = { w: (ref.gray.w - 8) * scale, h: (ref.gray.h - 8) * scale };
    console.info(`text e2e: ${where} ${l.name}: ink ${band!.w}×${band!.h}, reference scaled ${want.w.toFixed(1)}×${want.h.toFixed(1)}`);
    expect(Math.abs(band!.w - want.w), `${where} ${l.name}: width`).toBeLessThanOrEqual(4 + 0.04 * want.w);
    expect(Math.abs(band!.h - want.h), `${where} ${l.name}: height`).toBeLessThanOrEqual(4 + 0.04 * want.h);
  }
}

/** The fonts Chromium used for an element's text (DevTools CSS.getPlatformFontsForNode). */
async function usedFonts(locator: import('playwright').Locator): Promise<{ familyName: string; isCustomFont: boolean; glyphCount: number }[]> {
  const cdp = await L!.page.context().newCDPSession(L!.page);
  try {
    await cdp.send('DOM.enable');
    await cdp.send('CSS.enable');
    await locator.evaluate((el) => el.setAttribute('data-font-check', ''));
    const { root } = await cdp.send('DOM.getDocument', { depth: -1 });
    const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector: '[data-font-check]' });
    const { fonts } = await cdp.send('CSS.getPlatformFontsForNode', { nodeId });
    return fonts;
  } finally {
    await locator.evaluate((el) => el.removeAttribute('data-font-check'));
    await cdp.detach();
  }
}

/** The browser's own rendering of a line: Canvas 2D in the app's page, once the bundled face is loaded. */
async function reference(l: Line): Promise<{ gray: Gray; loaded: boolean }> {
  const r = await L!.page.evaluate(
    async ({ font, value, bg }) => {
      // Not document.fonts.check(): it answers true when a system font has the name (see src/renderer/stage/fonts.ts).
      const faces = await document.fonts.load(font, value);
      const loaded = faces.length > 0 && faces.every((f) => f.status === 'loaded');
      const probe = document.createElement('canvas').getContext('2d')!;
      probe.font = font;
      const sample = probe.measureText('|ÉqÅM');
      const own = probe.measureText(value);
      const extents = {
        sample: [sample.actualBoundingBoxAscent, sample.actualBoundingBoxDescent],
        text: [own.actualBoundingBoxAscent, own.actualBoundingBoxDescent],
        font: [own.fontBoundingBoxAscent, own.fontBoundingBoxDescent],
      };
      const c = document.createElement('canvas');
      const ctx = c.getContext('2d')!;
      ctx.font = font;
      const m = ctx.measureText(value);
      const pad = 8;
      c.width = Math.ceil(m.actualBoundingBoxLeft + m.actualBoundingBoxRight) + 2 * pad;
      c.height = Math.ceil(m.actualBoundingBoxAscent + m.actualBoundingBoxDescent) + 2 * pad;
      ctx.fillStyle = `rgb(${bg.join(',')})`;
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.font = font;
      ctx.fillStyle = '#ffffff';
      ctx.fillText(value, pad + m.actualBoundingBoxLeft, pad + m.actualBoundingBoxAscent);
      const d = ctx.getImageData(0, 0, c.width, c.height).data;
      const v: number[] = [];
      for (let i = 0; i < d.length; i += 4) v.push(Math.round((d[i]! + d[i + 1]! + d[i + 2]!) / 3));
      return { w: c.width, h: c.height, v, loaded, extents };
    },
    { font: font(l), value: l.value, bg: [...BG] },
  );
  console.info(`text e2e: ${l.name}: ascent and descent of the height sample ${r.extents.sample.map((n) => n.toFixed(1)).join('/')}, of the text ${r.extents.text.map((n) => n.toFixed(1)).join('/')}, of the font ${r.extents.font.map((n) => n.toFixed(1)).join('/')}`);
  const full: Gray = { w: r.w, h: r.h, v: Uint8Array.from(r.v) };
  return { gray: crop(full, inkBox(full)!), loaded: r.loaded };
}

beforeAll(async () => {
  for (const d of [projectsDir, outDir]) mkdirSync(d, { recursive: true });
  // A new project, then two text layers and a 1 s scene written into its file (no text UI exists yet).
  L = await launch({ userData });
  await stubDialogs(L.app, { folder: projectsDir });
  const { page } = L;
  await page.getByRole('button', { name: 'New Project', exact: true }).click();
  await page.getByRole('textbox', { name: /Project name/ }).fill('Text film');
  await page.getByRole('button', { name: 'Browse', exact: true }).click();
  await page.getByText('projects', { exact: true }).waitFor();
  await page.getByRole('button', { name: 'Create project' }).click();
  await page.getByRole('heading', { level: 1, name: 'Editor' }).waitFor();
  await L.exit(); // the user data was passed in, so it stays

  const file = path.join(projectDir, 'project.json');
  const parsed = parseProjectText(readFileSync(file, 'utf8'));
  if (!parsed.ok) throw new Error(`project.json is not valid: ${parsed.reason}`);
  const doc = parsed.document;
  const sceneId = doc.order.scenes[0]!;
  doc.entities.scenes[sceneId]!.duration = secondsToTicks(1);
  for (const l of LINES) {
    const layer: Layer = {
      id: l.id,
      name: l.name,
      kind: 'text',
      visible: true,
      locked: false,
      text: { value: l.value, fontFamily: l.fontFamily, fontSize: SIZE, color: '#FFFFFF', align: 'left' },
      base: { x: 960, y: l.y },
      anim: {},
      blendMode: 'normal',
    };
    doc.entities.layers[l.id] = layer;
    doc.order.visualRoot.push(l.id);
    doc.entities.clips[`C${l.id}`] = { id: `C${l.id}`, layerId: l.id, start: 0, duration: secondsToTicks(1) };
  }
  writeFileSync(file, serializeProject(doc));

  L = await launch({ userData });
  await stubDialogs(L.app, { folder: projectsDir });
  await L.page.getByRole('button', { name: 'Open Text film' }).click();
  await L.page.getByRole('heading', { level: 1, name: 'Editor' }).waitFor();
});
afterAll(async () => {
  await L?.exit();
  removeDir(root);
});

describe('Khmer and Korean text on the stage (DEV-082: ANIM-05 AC1, SYS-06 AC2)', () => {
  it('the editor canvas draws each line at the size of the browser’s own rendering', async () => {
    const { page } = L!;
    await page.getByTestId('stage-canvas').waitFor();
    await page.waitForTimeout(1500); // let the first frames and any font loads settle
    const box = (await page.getByTestId('stage-overlay').boundingBox())!;
    const dpr = await page.evaluate(() => window.devicePixelRatio);
    await checkScaled('editor', await screenGray(page.getByTestId('stage-canvas')), (box.width / 1920) * dpr);
  });

  it.skipIf(!FFMPEG)('an exported frame draws each line with the browser’s own glyphs, 1:1', async () => {
    const { page } = L!;
    await L!.app.evaluate(({ dialog }, p) => {
      (dialog as unknown as { showSaveDialog: () => Promise<{ canceled: boolean; filePath: string }> }).showSaveDialog = async () => ({ canceled: false, filePath: p });
    }, out);
    await page.getByRole('button', { name: 'Export', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Export video' });
    // These checks read 1080p pixels; Export starts with YouTube 2K (DD-42).
    await dialog.getByRole('radio', { name: /^YouTube 16:9/ }).click();
    await dialog.getByText('Ready to export.').waitFor();
    await dialog.getByRole('button', { name: 'Export now' }).click();
    const end = Date.now() + 120_000;
    while (!existsSync(out) && Date.now() < end) await new Promise((r) => setTimeout(r, 200));
    await page.getByRole('button', { name: /^Tasks/ }).click();
    await page.locator('[data-status="done"]').first().waitFor({ timeout: 60_000 });
    await page.keyboard.press('Escape');
    const raw = execFileSync(FFMPEG!, ['-v', 'error', '-i', out, '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'gray', '-'], { maxBuffer: 16 * 1024 * 1024 });
    const gray: Gray = { w: 1920, h: 1080, v: new Uint8Array(raw.buffer, raw.byteOffset, raw.length) };
    for (const l of LINES) {
      const ref = await reference(l);
      const band = inkBox(gray, l.y - 120, l.y + 120);
      expect(band, `${l.name}: ink in the frame`).not.toBeNull();
      const got = crop(gray, band!);
      savePng(`export-${l.id}`, got);
      const iou = inkIoU(got, ref.gray);
      console.info(`text e2e: ${l.name}: export ink ${band!.w}×${band!.h}, reference ${ref.gray.w - 8}×${ref.gray.h - 8}, ink IoU ${iou.toFixed(3)}`);
      // Same font: the same width. Nothing clipped: the same height, top and bottom of every stack. Clipped
      // Khmer stacks measured 67 px against 69 before the fix, so 1 px is the most allowed.
      expect(Math.abs(band!.w - (ref.gray.w - 8)), `${l.name}: width`).toBeLessThanOrEqual(1);
      expect(Math.abs(band!.h - (ref.gray.h - 8)), `${l.name}: height`).toBeLessThanOrEqual(1);
      // Windows 11, 2026-12-15: 0.90 (Khmer) and 0.82 (Korean, dense strokes blurred by H.264) with the bundled
      // fonts; 0.16 and 0.36 when the frame fell back to other fonts.
      expect(iou, `${l.name}: same glyphs`).toBeGreaterThan(0.75);
    }
  });

  it('Preview draws each line at the size of the browser’s own rendering (SYS-06 AC2)', async () => {
    const { page } = L!;
    await page.getByRole('banner').getByRole('link', { name: 'Preview' }).click(); // the header's, not the Workflow bar step (DEV-056)
    const canvas = page.getByTestId('preview-canvas');
    await canvas.waitFor();
    await page.waitForTimeout(1500); // let the first frames and any font loads settle
    const box = (await canvas.boundingBox())!;
    const dpr = await page.evaluate(() => window.devicePixelRatio);
    await checkScaled('preview', await screenGray(canvas), (box.width / 1920) * dpr);
    await page.getByRole('link', { name: 'Back to editor' }).click();
    await page.getByRole('heading', { level: 1, name: 'Editor' }).waitFor();
  });

  it.skipIf(!FFMPEG)('a text layer added and styled in the UI, with Bounce applied there, moves as its keys say in the export', async () => {
    const { page } = L!;
    await page.getByRole('navigation', { name: 'Editor panels' }).getByRole('button', { name: 'Text', exact: true }).click();
    // The interface draws Khmer and Korean with the bundled faces (SYS-06 AC2): the panel's samples.
    for (const [name, family] of [
      ['Add khmer title text', 'Noto Sans Khmer'],
      ['Add korean title text', 'Noto Sans KR'],
    ] as const) {
      // Every glyph comes from a bundled face of the family (the sample is semibold: "Noto Sans Khmer SemiBold").
      const sample = page.getByRole('button', { name }).locator('span').first();
      await expect
        .poll(async () => {
          const used = await usedFonts(sample);
          return used.length > 0 && used.every((f) => f.isCustomFont && f.familyName.startsWith(family)) ? 'bundled' : JSON.stringify(used);
        })
        .toBe('bundled');
    }
    await page.getByRole('button', { name: 'Add title text' }).click();
    const words = page.getByRole('textbox', { name: 'Text', exact: true });
    await words.fill(pack.text.km);
    await words.press('Tab');
    // Khmer in Inter: the inspector offers the bundled Khmer font.
    await page.getByRole('button', { name: 'Use Noto Sans Khmer' }).click();
    await expect.poll(() => page.getByRole('combobox', { name: 'Font' }).inputValue()).toBe('Noto Sans Khmer');
    const hex = page.getByRole('textbox', { name: 'Colour hex value' });
    await hex.fill('FFCC00');
    await hex.press('Enter');
    // The layer list draws the layer's Khmer name with the bundled face too.
    const row = page.getByRole('treeitem', { name: new RegExp(pack.text.km.slice(0, 4)) });
    await expect.poll(async () => (await usedFonts(row)).some((f) => f.familyName.startsWith('Noto Sans Khmer') && f.isCustomFont)).toBe(true);
    // The selection box, in frame pixels. In the Camera view the overlay's view box is the frame; the Stage view
    // draws a camera frame polygon that places it (src/renderer/features/editor/CanvasView.tsx).
    const outline = await page.evaluate(() => {
      const pts = (sel: string) => {
        const raw = document.querySelector(sel)?.getAttribute('points')?.trim();
        return raw ? raw.split(/\s+/).map((p) => p.split(',').map(Number) as [number, number]) : null;
      };
      return { box: pts('[data-outline]'), frame: pts('[data-camera-frame]') };
    });
    expect(outline.box, 'the selected layer has a selection box').not.toBeNull();
    const frameCorners = outline.frame ?? [[0, 0], [1920, 0], [1920, 1080], [0, 1080]];
    await page.getByRole('button', { name: 'Apply Bounce at the playhead' }).click();

    await L!.app.evaluate(({ dialog }, p) => {
      (dialog as unknown as { showSaveDialog: () => Promise<{ canceled: boolean; filePath: string }> }).showSaveDialog = async () => ({ canceled: false, filePath: p });
    }, out2);
    await page.getByRole('button', { name: 'Export', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Export video' });
    // These checks read 1080p pixels; Export starts with YouTube 2K (DD-42).
    await dialog.getByRole('radio', { name: /^YouTube 16:9/ }).click();
    await dialog.getByText('Ready to export.').waitFor();
    await dialog.getByRole('button', { name: 'Export now' }).click();
    await page.getByRole('button', { name: /^Tasks/ }).click();
    await expect.poll(() => page.locator('[data-status="done"]').count(), { timeout: 120_000 }).toBe(2);
    await page.keyboard.press('Escape');

    const frame = (n: number): Gray => {
      const raw = execFileSync(FFMPEG!, ['-v', 'error', '-i', out2, '-vf', `select=eq(n\\,${n})`, '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'gray', '-'], { maxBuffer: 16 * 1024 * 1024 });
      return { w: 1920, h: 1080, v: new Uint8Array(raw.buffer, raw.byteOffset, raw.length) };
    };
    // The text box height the stage uses for one line (src/renderer/stage/fonts.ts fontHeight).
    const lineHeight = await page.evaluate(() => {
      const c = document.createElement('canvas').getContext('2d')!;
      c.font = '72px "Noto Sans Khmer"';
      const m = c.measureText('|ÉqÅM');
      return Math.max(m.actualBoundingBoxAscent, m.fontBoundingBoxAscent) + Math.max(m.actualBoundingBoxDescent, m.fontBoundingBoxDescent);
    });
    // The Khmer line sits at the centre, between the two lines above and below it.
    const at0 = inkBox(frame(0), 420, 660);
    const at17 = inkBox(frame(17), 420, 660);
    // The text box the editor uses holds all the drawn ink (ARC-32: the box follows PixiJS's measuring rules).
    const fx = frameCorners.map((p) => p[0]), fy = frameCorners.map((p) => p[1]);
    const k = (Math.max(...fx) - Math.min(...fx)) / 1920;
    const bx = outline.box!.map((p) => (p[0] - Math.min(...fx)) / k), by = outline.box!.map((p) => (p[1] - Math.min(...fy)) / k);
    const sel = { x0: Math.min(...bx), x1: Math.max(...bx), y0: Math.min(...by), y1: Math.max(...by) };
    console.info(`text e2e: Bounce: selection box ${sel.x0.toFixed(1)}–${sel.x1.toFixed(1)} × ${sel.y0.toFixed(1)}–${sel.y1.toFixed(1)}, ink ${at0!.x}–${at0!.x + at0!.w} × ${at0!.y}–${at0!.y + at0!.h}`);
    expect(at0!.x, 'ink starts inside the box').toBeGreaterThanOrEqual(sel.x0 - 1.5);
    expect(at0!.x + at0!.w, 'ink ends inside the box').toBeLessThanOrEqual(sel.x1 + 1.5);
    expect(at0!.y).toBeGreaterThanOrEqual(sel.y0 - 1.5);
    expect(at0!.y + at0!.h).toBeLessThanOrEqual(sel.y1 + 1.5);
    // The colour set in the inspector: the ink's brightest pixels are #FFCC00 (codec tolerance).
    const rgb = execFileSync(FFMPEG!, ['-v', 'error', '-i', out2, '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: 16 * 1024 * 1024 });
    const g0 = frame(0);
    const ink: number[][] = [];
    for (let y = at0!.y; y < at0!.y + at0!.h; y++)
      for (let x = at0!.x; x < at0!.x + at0!.w; x++) if (g0.v[y * 1920 + x]! > 140) ink.push([rgb[(y * 1920 + x) * 3]!, rgb[(y * 1920 + x) * 3 + 1]!, rgb[(y * 1920 + x) * 3 + 2]!]);
    const mean = [0, 1, 2].map((c) => ink.reduce((sum, p) => sum + p[c]!, 0) / ink.length);
    console.info(`text e2e: Bounce: ${ink.length} ink pixels, mean colour ${mean.map((v) => v.toFixed(0)).join(', ')}`);
    expect(Math.abs(mean[0]! - 255)).toBeLessThanOrEqual(30);
    expect(Math.abs(mean[1]! - 204)).toBeLessThanOrEqual(30);
    expect(mean[2]!).toBeLessThanOrEqual(60);
    expect(at0, 'ink at frame 0').not.toBeNull();
    expect(at17, 'ink at frame 17').not.toBeNull();
    savePng('export-ui-bounce-0', crop(frame(0), at0!));
    const lift = at0!.y - at17!.y;
    console.info(`text e2e: Bounce: line height ${lineHeight.toFixed(1)} px, ink top ${at0!.y} at frame 0 and ${at17!.y} at frame 17 (lift ${lift})`);
    // Frame 17 (0.567 s) is the key at 40 % of the 1.4 s cycle: 30 % of the box height up, exactly.
    expect(Math.abs(lift - 0.3 * lineHeight)).toBeLessThanOrEqual(2);
    expect(Math.abs(at17!.h - at0!.h)).toBeLessThanOrEqual(1);
    expect(Math.abs(at17!.x - at0!.x)).toBeLessThanOrEqual(1);
  });
});
