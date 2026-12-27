// DEV-242 in the built app (ASSET-07), through the UI only: plain backgrounds are cleared from pictures ticked in the
// Library, with real files, a real canvas and the real PNG encoder; the originals keep their bytes, one undo brings
// them back into the scene, and Preview and the exported video show the cleared picture the same at sampled points.
// Screenshots go to MS_CLEAR_SHOTS when it is set. The export part needs the development FFmpeg (DEC-044) and is
// skipped without it. Note: this file has to be run on a computer where the app may open its window.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { devTools, launch, removeDir, stubDialogs, tempDir, type Launched } from './helpers';
import { createProject, stubSave } from './support/ui';
import { pngFrom } from '../test/support/images';
import { apply, evaluate, multiply } from '../src/shared/evaluator';
import { CLEARED_ENGINE, TIMEBASE, parseProjectText, type Asset, type ProjectDocument } from '../src/shared/schema';

const FFMPEG = (await devTools()).ffmpeg;
const root = tempDir('ms-e2e-clear-');
const userData = path.join(root, 'user');
const projectsDir = path.join(root, 'projects');
const mediaDir = path.join(root, 'media');
const projectDir = path.join(projectsDir, 'Clear.msproj');
const projectFile = path.join(projectDir, 'project.json');
const out = path.join(root, 'Clear.mp4');
const MOD = process.platform === 'darwin' ? 'Meta' : 'Control';
const shots = process.env.MS_CLEAR_SHOTS;
const W = 1920;
const H = 1080;
let L: Launched;

const SKY = [40, 90, 200] as const;
const BODY = [200, 50, 50] as const;
const WHITE = [255, 255, 255] as const;
type Rgb = readonly [number, number, number];
/** A red figure of 300 × 400 with a smooth outline, a white eye, and a closed gap that shows the background. */
const figure = (background: Rgb) =>
  pngFrom(300, 400, (x, y) => {
    if (Math.hypot(x - 150, y - 120) < 20) return [...WHITE, 255];
    if (x >= 130 && x < 170 && y >= 250 && y < 290) return [...background, 255];
    const inside = Math.max(0, Math.min(1, 1.5 - (Math.hypot((x - 150) / 110, (y - 200) / 170) - 1) * 110));
    return [...BODY.map((v, i) => Math.round(v * inside + background[i]! * (1 - inside))), 255] as unknown as [number, number, number, number];
  });
const FILES: Record<string, Buffer> = {
  'alex.png': figure(WHITE),
  'mia.png': figure([0, 200, 80]),
  'sky.png': pngFrom(192, 108, () => [...SKY, 255]),
  'village.png': pngFrom(120, 90, (x, y) => [(x * 37) % 256, (y * 53) % 256, (x * y) % 256, 255]),
};
/** Points of the figure and what must be seen there on the sky: its corner, its body, its eye. */
const POINTS: { name: string; at: [number, number]; rgb: Rgb }[] = [
  { name: 'corner', at: [15, 15], rgb: SKY },
  { name: 'body', at: [150, 320], rgb: BODY },
  { name: 'eye', at: [150, 120], rgb: WHITE },
  { name: 'gap', at: [150, 270], rgb: SKY },
];

const button = (name: string | RegExp) => L.page.getByRole('button', { name, ...(typeof name === 'string' ? { exact: true } : {}) });
const goTo = (hash: string) => L.page.goto(L.page.url().replace(/#.*$/, hash));
const shot = async (name: string) => {
  if (shots) await L.page.screenshot({ path: path.join(shots, `${name}.png`) });
};
async function save(): Promise<ProjectDocument> {
  await L.page.keyboard.press(`${MOD}+s`);
  await L.page.locator('[data-save-state="saved"]').waitFor();
  const r = parseProjectText(readFileSync(projectFile, 'utf8'));
  if (!r.ok) throw new Error(`project.json is not valid: ${r.reason}`);
  return r.document as ProjectDocument;
}
const named = (d: ProjectDocument, name: string): Asset => Object.values(d.entities.assets).find((a) => a.name === name)!;
const inScene = (d: ProjectDocument) => Object.values(d.entities.layers).find((l) => l.kind === 'object')!.assetId;
const fileOf = (a: Asset) => readFileSync(path.join(projectDir, a.path));

/** Colours of a PNG at some points, with their alpha. */
const pixels = (file: Buffer, points: [number, number][]) =>
  L.page.evaluate(
    async ({ b64, points }) => {
      const bmp = await createImageBitmap(new Blob([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))], { type: 'image/png' }));
      const c = new OffscreenCanvas(bmp.width, bmp.height);
      const g = c.getContext('2d')!;
      g.drawImage(bmp, 0, 0);
      return { size: [bmp.width, bmp.height], at: points.map(([x, y]) => [...g.getImageData(x, y, 1, 1).data]) };
    },
    { b64: file.toString('base64'), points },
  );

beforeAll(async () => {
  for (const d of [userData, projectsDir, mediaDir, ...(shots ? [shots] : [])]) mkdirSync(d, { recursive: true });
  for (const [n, b] of Object.entries(FILES)) writeFileSync(path.join(mediaDir, n), b);
  L = await launch({ userData });
  const { page, app } = L;
  page.setDefaultTimeout(8_000);
  await stubDialogs(app, { folder: projectsDir, files: Object.keys(FILES).map((n) => path.join(mediaDir, n)) });
  await createProject(page, 'Clear');
  await goTo('#/library');
  await button('Browse…').click();
  await page.getByText('Imported 4 images').waitFor();
  for (const [name, add] of [['sky', 'Add as background'], ['alex', 'Add to scene']] as const) {
    await goTo('#/library');
    await button(new RegExp(`${name}\\.png`)).click();
    await button(add).click();
    await page.getByRole('heading', { level: 1, name: 'Editor' }).waitFor();
  }
});
afterAll(async () => {
  await L?.exit();
  removeDir(root);
});

describe('clearing plain backgrounds', () => {
  it('shows which pictures it can clear, and clears a leftover spot by a click (AC3)', async () => {
    const { page } = L;
    await save();
    await goTo('#/library');
    for (const n of Object.keys(FILES)) {
      const box = page.getByRole('checkbox', { name: `Select ${n}` });
      if (!(await box.isChecked())) await box.click();
    }
    await button('Clear backgrounds…').click();
    const dialog = page.getByRole('dialog', { name: /^Clear plain backgrounds/ });
    const row = (n: string) => dialog.getByRole('button', { name: new RegExp(`^${n}`) });
    await dialog.getByRole('button', { name: 'Clear 2 backgrounds' }).waitFor();
    await expect.poll(() => row('village.png').innerText()).toContain('Not plain');
    await expect.poll(() => row('sky.png').innerText()).toContain('One colour');
    await row('alex.png').click();
    await dialog.getByText('Click a leftover spot on the Cleared side to clear it too.').waitFor();
    await shot('1-before-and-after');
    const handle = dialog.getByRole('slider', { name: 'Before and after' });
    await handle.focus();
    await page.keyboard.press('Home');
    const b = (await page.getByTestId('clear-stage').boundingBox())!;
    const clickSpot = () => page.mouse.click(b.x + (150 / 300) * b.width, b.y + (270 / 400) * b.height);
    const undoOff = () => dialog.getByRole('button', { name: 'Undo spot' }).getAttribute('aria-disabled');
    await clickSpot();
    await expect.poll(undoOff).toBe(null);
    // Right after the click, with the focus where the click put it.
    await page.keyboard.press(`${MOD}+z`);
    await expect.poll(undoOff).toBe('true');
    await clickSpot();
    await expect.poll(undoOff).toBe(null);
    await dialog.getByRole('button', { name: 'Green' }).click();
    await page.waitForTimeout(500);
    await shot('2-spot-cleared');
    await dialog.getByRole('button', { name: 'Clear 2 backgrounds' }).click();
    await page.getByText('Cleared 2 backgrounds').waitFor();
    await dialog.waitFor({ state: 'hidden' });
  });

  it('makes new pictures with the figure whole, keeps the originals byte for byte, and swaps the one in the scene (AC1, AC2, AC5)', async () => {
    const doc = await save();
    const alex = named(doc, 'alex (clear).png');
    expect(alex.origin).toEqual({ kind: 'generated', engine: CLEARED_ENGINE });
    expect(inScene(doc)).toBe(alex.id);
    for (const n of ['alex.png', 'mia.png']) {
      expect(fileOf(named(doc, n)).equals(FILES[n]!), n).toBe(true);
      expect(readFileSync(path.join(mediaDir, n)).equals(FILES[n]!), n).toBe(true);
    }
    const at = POINTS.map((p) => p.at);
    expect(await pixels(fileOf(alex), at)).toEqual({ size: [300, 400], at: [[0, 0, 0, 0], [...BODY, 255], [...WHITE, 255], [0, 0, 0, 0]] });
    // The spot was clicked in alex.png only.
    expect((await pixels(fileOf(named(doc, 'mia (clear).png')), at)).at).toEqual([[0, 0, 0, 0], [...BODY, 255], [...WHITE, 255], [0, 200, 80, 255]]);
  });

  it('one undo brings the originals back into the scene, and redo the cleared ones (AC4)', async () => {
    const { page } = L;
    await page.keyboard.press(`${MOD}+z`);
    const undone = await save();
    expect(inScene(undone)).toBe(named(undone, 'alex.png').id);
    expect(named(undone, 'alex (clear).png')).toBeUndefined();
    await page.keyboard.press(`${MOD}+Shift+z`);
    const redone = await save();
    expect(inScene(redone)).toBe(named(redone, 'alex (clear).png').id);
  });
});

const decode = (input: string, frame?: number) => {
  const vf = [...(frame === undefined ? [] : [`select=eq(n\\,${frame})`]), `scale=${W}:${H}`].join(',');
  return execFileSync(FFMPEG!, ['-v', 'error', '-i', input, '-vf', vf, '-fps_mode', 'passthrough', '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: W * H * 3 + 1024 });
};
/** Which of the expected colours a pixel is nearest to: the screenshot passes through the display's colour management. */
const nearest = (px: Buffer, x: number, y: number): Rgb => {
  const i = (Math.round(y) * W + Math.round(x)) * 3;
  const far = (c: Rgb) => c.reduce((s, v, k) => s + (v - px[i + k]!) ** 2, 0);
  return [SKY, BODY, WHITE].reduce<Rgb>((best, c) => (far(c) < far(best) ? c : best), SKY);
};

describe.skipIf(!FFMPEG)('in Preview and in the video, after save and reopen (AC6)', () => {
  it('shows the same at every sampled point', async () => {
    await L.exit();
    const doc = JSON.parse(readFileSync(projectFile, 'utf8')) as ProjectDocument;
    doc.range = { in: 0, out: TIMEBASE };
    writeFileSync(projectFile, JSON.stringify(doc, null, 2));
    L = await launch({ userData });
    const { page, app } = L;
    page.setDefaultTimeout(8_000);
    await button('Open Clear').click();
    await page.getByRole('heading', { level: 1, name: 'Editor' }).waitFor();
    await stubSave(app, out);
    await button('Export').click();
    const dialog = page.getByRole('dialog', { name: 'Export video' });
    // These checks read 1080p pixels; Export starts with YouTube 2K (DD-42).
    await dialog.getByRole('radio', { name: /^YouTube 16:9/ }).click();
    await dialog.getByText('Ready to export.').waitFor();
    await dialog.getByRole('button', { name: 'Export now' }).click();
    await dialog.waitFor({ state: 'hidden' });
    await expect.poll(() => existsSync(out), { timeout: 120_000 }).toBe(true);

    await page.getByRole('banner').getByRole('link', { name: 'Preview' }).click();
    const canvas = page.getByTestId('preview-canvas');
    await canvas.waitFor();
    await expect.poll(() => canvas.evaluate((c: HTMLCanvasElement) => c.width)).toBe(W);
    await page.waitForTimeout(500);
    const file = path.join(root, 'preview.png');
    await canvas.screenshot({ path: file });
    if (shots) writeFileSync(path.join(shots, '3-preview.png'), readFileSync(file));
    const preview = decode(file);
    const exported = decode(out, 0);

    const list = evaluate(doc, 0, { purpose: 'export', textMetrics: () => ({ width: 0, height: 0 }), missing: new Set() });
    const item = list.items.find((i) => i.content.kind === 'image' && i.content.assetId === named(doc, 'alex (clear).png').id)!;
    for (const p of POINTS) {
      const { x, y } = apply(multiply(list.view, item.world), ...p.at);
      expect([nearest(preview, x, y), nearest(exported, x, y)], `${p.name} at ${Math.round(x)}, ${Math.round(y)}`).toEqual([p.rgb, p.rgb]);
    }
  });
});
