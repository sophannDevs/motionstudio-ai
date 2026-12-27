// DEV-212 in the built app (CHAR-12): a mouth is cut from a drawing and made into a mouth set, Wave and Talk are added
// in the editor as ordinary keys and undone, and after save and reopen the Preview and the exported video show the
// same parts at sampled frames. Screenshots go to MS_CUT_SHOTS when it is set. The export part needs the development
// FFmpeg (DEC-044) and is skipped without it.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { devTools, launch, removeDir, stubDialogs, tempDir, type Launched } from './helpers';
import { pngFrom } from '../test/support/images';
import { apply, evaluate, invert, multiply, type DisplayItem } from '../src/shared/evaluator';
import { TIMEBASE, parseProjectText, type ProjectDocument } from '../src/shared/schema';

const FFMPEG = (await devTools()).ffmpeg;
const root = tempDir('ms-e2e-gestures-');
const userData = path.join(root, 'user');
const projectsDir = path.join(root, 'projects');
const drawingFile = path.join(root, 'kim.png');
const openFile = path.join(root, 'open.png');
/** An open mouth of the user's own: one plain colour, twice as wide as it is tall. */
const OWN = [10, 220, 220] as const;
const projectFile = path.join(projectsDir, 'Talk.msproj', 'project.json');
const out = path.join(root, 'Talk.mp4');
const MOD = process.platform === 'darwin' ? 'Meta' : 'Control';
const shots = process.env.MS_CUT_SHOTS;
const FRAME = TIMEBASE / 30;
const W = 1920;
const H = 1080;
let L: Launched;

/** A figure on a clear ground of 300 × 400, with a mouth on its face. */
const SHAPES = [
  { x: 130, y: 95, w: 40, h: 14, rgb: [230, 60, 160] },
  { x: 110, y: 40, w: 80, h: 80, rgb: [240, 200, 170] },
  { x: 100, y: 120, w: 100, h: 230, rgb: [40, 90, 200] },
  { x: 60, y: 130, w: 40, h: 150, rgb: [200, 60, 60] },
  { x: 200, y: 130, w: 40, h: 150, rgb: [60, 160, 80] },
] as const;
const CROP = { x: 60, y: 40, width: 180, height: 310 };
const figure = pngFrom(300, 400, (x, y) => {
  const s = SHAPES.find((r) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h);
  return s ? [s.rgb[0], s.rgb[1], s.rgb[2], 255] : [0, 0, 0, 0];
});

/** For each part, a point of the framed drawing that it covers and the box it lies in, with its colour. */
const PARTS: Record<string, { at: [number, number]; box: [number, number, number, number]; rgb: readonly number[] }> = {
  Body: { at: [90, 200], box: [40, 80, 100, 230], rgb: [40, 90, 200] },
  Head: { at: [90, 25], box: [50, 0, 80, 80], rgb: [240, 200, 170] },
  Mouth: { at: [90, 62], box: [66, 47, 48, 30], rgb: [230, 60, 160] },
  'Left arm': { at: [160, 180], box: [140, 90, 40, 150], rgb: [60, 160, 80] },
  'Right arm': { at: [20, 180], box: [0, 90, 40, 150], rgb: [200, 60, 60] },
};
/** The middle of the built-in open mouth. */
const OPEN = [91, 28, 34] as const;
const COLOURS = [...Object.values(PARTS).map((p) => p.rgb), OPEN];

const readDoc = (): ProjectDocument => {
  const r = parseProjectText(readFileSync(projectFile, 'utf8'));
  if (!r.ok) throw new Error(`project.json is not valid: ${r.reason}`);
  return r.document as ProjectDocument;
};
const kim = (d = readDoc()) => Object.values(d.entities.characters)[0]!;
const partOf = (name: string, d = readDoc()) => Object.values(kim(d).rig!.parts).find((p) => p.name === name)!;
const anim = (d = readDoc()) => Object.values(d.entities.layers).find((l) => l.kind === 'character')!.anim;

const button = (name: string | RegExp) => L.page.getByRole('button', { name, ...(typeof name === 'string' ? { exact: true } : {}) });
const shot = async (name: string) => {
  if (shots) await L.page.screenshot({ path: path.join(shots, `${name}.png`) });
};
async function saveProject() {
  await L.page.keyboard.press(`${MOD}+s`);
  await L.page.locator('[data-save-state="saved"]').waitFor();
}
async function drag(points: [number, number][]) {
  const b = (await L.page.getByTestId('cut-stage').boundingBox())!;
  const k = b.width / CROP.width;
  const at = points.map(([x, y]) => [b.x + x * k, b.y + y * k] as [number, number]);
  await L.page.mouse.move(...at[0]!);
  await L.page.mouse.down();
  for (const p of at.slice(1)) await L.page.mouse.move(...p, { steps: 6 });
  await L.page.mouse.up();
}
const around = (x: number, y: number, w: number, h: number): [number, number][] => [[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y + 1]];
/** A part in the list: its name can be followed by "No joint". */
const pickPart = (name: string) => L.page.getByRole('list', { name: 'Parts' }).getByRole('button', { name: new RegExp(`^${name}( No joint)?$`) }).click();
async function cut(from: string, name: string, points: [number, number][]) {
  await pickPart(from);
  await button('Lasso').click();
  await drag(points);
  const field = L.page.getByRole('combobox', { name: 'Part name' });
  await expect.poll(() => field.getAttribute('placeholder')).toMatch(/^Part /);
  await field.fill(name);
  await field.press('Enter');
}

beforeAll(async () => {
  for (const d of [userData, projectsDir, ...(shots ? [shots] : [])]) mkdirSync(d, { recursive: true });
  writeFileSync(drawingFile, figure);
  writeFileSync(openFile, pngFrom(20, 10, () => [...OWN, 255]));
  L = await launch({ userData });
  const { page, app } = L;
  page.setDefaultTimeout(8_000);
  await stubDialogs(app, { folder: projectsDir, files: [drawingFile, openFile] });
  await button('New Project').click();
  await page.getByRole('textbox', { name: /Project name/ }).fill('Talk');
  await button('Browse').click();
  await page.getByText('projects', { exact: true }).waitFor();
  await button('Create project').click();
  await page.getByRole('heading', { level: 1, name: 'Editor' }).waitFor();
  await button('Import').click();
  await page.getByText('Imported 2 images').waitFor();
  await page.goto(page.url().replace(/#.*$/, '#/characters'));
  await button('New').click();
  const dialog = page.getByRole('dialog', { name: 'New character' });
  await dialog.getByRole('button', { name: 'kim.png' }).click();
  await dialog.getByRole('button', { name: 'Create character' }).click();
  await page.getByRole('heading', { level: 1, name: 'kim' }).waitFor();
});
afterAll(async () => {
  await L?.exit();
  removeDir(root);
});

describe('a mouth and gestures from one drawing', () => {
  it('cuts the mouth, paints the gap and makes a mouth set from it', async () => {
    const { page } = L;
    await page.getByRole('tab', { name: 'Cut out', exact: true }).click();
    await page.getByRole('heading', { name: 'Frame', exact: true }).waitFor();
    await button('Next: Cut').click();
    await cut('Body', 'Head', around(45, -5, 90, 85));
    await cut('Body', 'Left arm', around(140, 85, 45, 170));
    await cut('Body', 'Right arm', around(-5, 85, 45, 170));
    await cut('Head', 'Mouth', around(66, 51, 48, 22));
    await pickPart('Head');
    await button('Paint').click();
    await page.getByLabel('Paint colour').fill('#f0c8aa');
    for (const y of [58, 66]) await drag([[68, y], [112, y]]);
    await page.getByRole('list', { name: 'Steps' }).getByRole('button', { name: 'Joints' }).click();
    for (const [name, x, y] of [['Head', 90, 78], ['Left arm', 158, 100], ['Right arm', 22, 100]] as const) {
      await pickPart(name);
      const b = (await page.getByTestId('cut-stage').boundingBox())!;
      await page.mouse.click(b.x + (x * b.width) / CROP.width, b.y + (y * b.width) / CROP.width);
    }
    await button('Apply').click();
    await page.getByText('No changes to apply.').waitFor();

    await page.getByRole('tab', { name: 'Expressions', exact: true }).click();
    await button('Make from the drawing…').click();
    const dialog = page.getByRole('dialog', { name: 'Make a mouth set from the drawing' });
    await expect.poll(() => dialog.getByRole('spinbutton', { name: 'Width' }).inputValue()).toBe('48'); // the outline took some skin with the mouth
    expect(await dialog.getByRole('combobox', { name: 'Mouth part' }).locator('option:checked').innerText()).toBe('Mouth');
    await shot('5-mouth');

    // First with an image of the user's own: it keeps its shape, and is saved at the size of the mouth part's image.
    await dialog.getByRole('radio', { name: 'Choose image…' }).click();
    const picker = page.getByRole('dialog', { name: 'Open mouth image' });
    await picker.getByRole('button', { name: 'open.png' }).click();
    await picker.getByRole('button', { name: 'Use image' }).click();
    await expect.poll(() => dialog.getByRole('spinbutton', { name: 'Height' }).inputValue()).toBe('24');
    await shot('5-mouth-own');
    await dialog.getByRole('button', { name: 'Create mouth set' }).click();
    await page.getByRole('list', { name: 'Mouth', exact: true }).getByText('Open', { exact: true }).waitFor();
    await saveProject();
    const made = readDoc();
    const variant = Object.values(kim(made).rig!.swapSets)[0]!.variants.find((v) => v.name === 'Open')!;
    const saved = readFileSync(path.join(path.dirname(projectFile), made.entities.assets[variant.assetId]!.path)).toString('base64');
    const image = await page.evaluate(async (b64) => {
      const bmp = await createImageBitmap(new Blob([Uint8Array.from(atob(b64), (ch) => ch.charCodeAt(0))], { type: 'image/png' }));
      const c = new OffscreenCanvas(bmp.width, bmp.height);
      const g = c.getContext('2d')!;
      g.drawImage(bmp, 0, 0);
      return { size: [bmp.width, bmp.height], middle: [...g.getImageData(90, 62, 1, 1).data], corner: [...g.getImageData(0, 0, 1, 1).data] };
    }, saved);
    expect(image.size).toEqual([CROP.width, CROP.height]);
    expect(image.corner[3]).toBe(0);
    for (const [i, v] of OWN.entries()) expect(Math.abs(image.middle[i]! - v)).toBeLessThanOrEqual(3);
    await page.keyboard.press(`${MOD}+z`);
    await button('Make from the drawing…').click();

    // Then with the built-in shape, which the rest of this file uses.
    await dialog.getByRole('button', { name: 'Create mouth set' }).click();
    await page.getByRole('list', { name: 'Mouth', exact: true }).getByText('Open', { exact: true }).waitFor();
    await shot('6-mouth-set');
  });

  it('adds Wave and Talk at the playhead, one undo step each (AC1)', async () => {
    const { page } = L;
    await page.getByRole('tab', { name: 'Overview', exact: true }).click();
    await button('Add to scene').click();
    await page.getByRole('heading', { level: 1, name: 'Editor' }).waitFor();
    await page.getByRole('treeitem', { name: /kim/ }).first().click();
    const gestures = page.getByRole('region', { name: 'Gestures' });
    expect(await gestures.getByRole('combobox', { name: 'Arm', exact: true }).locator('option:checked').innerText()).toBe('Right arm');
    await gestures.getByRole('button', { name: 'Add at playhead' }).click();
    await page.getByText('Wave added to kim').waitFor();
    await gestures.getByRole('button', { name: 'Talk' }).click();
    await gestures.getByRole('button', { name: 'Add at playhead' }).click();
    await page.getByText('Talk added to kim').waitFor();
    await shot('7-gestures');
    await saveProject();
    const both = JSON.stringify(anim());
    expect(Object.keys(anim()).filter((p) => p.startsWith('part.'))).toEqual([`part.${partOf('Right arm').id}.rotation`]);
    expect(Object.keys(anim()).filter((p) => p.startsWith('swap.'))).toHaveLength(1);
    await page.keyboard.press(`${MOD}+z`);
    await saveProject();
    expect(Object.keys(anim()).map((p) => p.split('.')[0])).toEqual(['part']);
    await page.keyboard.press(`${MOD}+z`);
    await saveProject();
    expect(anim()).toEqual({});
    for (let i = 0; i < 2; i++) await page.keyboard.press(`${MOD}+Shift+z`);
    await saveProject();
    expect(JSON.stringify(anim())).toBe(both);
  });
});

/** The point of each part that is on top there, with the colour it must show (positions from the evaluator). */
function samples(doc: ProjectDocument, tick: number): { name: string; x: number; y: number; rgb: readonly number[] }[] {
  const list = evaluate(doc, tick, { purpose: 'export', textMetrics: () => ({ width: 0, height: 0 }), missing: new Set() });
  const open = Object.values(kim(doc).rig!.swapSets)[0]!.variants.find((v) => v.name === 'Open')!.assetId;
  const items = list.items.filter((i) => i.partId !== undefined);
  const nameOf = (i: DisplayItem) => kim(doc).rig!.parts[i.partId!]!.name;
  const covers = (item: DisplayItem, p: { x: number; y: number }) => {
    const inv = invert(multiply(list.view, item.world));
    if (!inv) return false;
    const q = apply(inv, p.x, p.y);
    const [x, y, w, h] = PARTS[nameOf(item)]!.box;
    return q.x >= x - 2 && q.y >= y - 2 && q.x <= x + w + 2 && q.y <= y + h + 2;
  };
  return items.flatMap((item, i) => {
    const part = PARTS[nameOf(item)]!;
    const p = apply(multiply(list.view, item.world), ...part.at);
    if (items.slice(i + 1).some((other) => covers(other, p))) return [];
    const rgb = item.content.kind === 'image' && item.content.assetId === open ? OPEN : part.rgb;
    return [{ name: nameOf(item), x: p.x, y: p.y, rgb }];
  });
}
const rgbAt = (px: Buffer, x: number, y: number) => {
  const i = (Math.round(y) * W + Math.round(x)) * 3;
  return [px[i]!, px[i + 1]!, px[i + 2]!];
};
/** Which part colour a pixel is nearest to: the screenshot passes through the display's colour management. */
const nearest = (px: readonly number[]) => COLOURS.reduce((best, c) => (c.reduce((s, v, i) => s + (v - px[i]!) ** 2, 0) < best.reduce((s, v, i) => s + (v - px[i]!) ** 2, 0) ? c : best));
const decode = (input: string, frame?: number) => {
  const vf = [...(frame === undefined ? [] : [`select=eq(n\\,${frame})`]), `scale=${W}:${H}`].join(',');
  return execFileSync(FFMPEG!, ['-v', 'error', '-i', input, '-vf', vf, '-fps_mode', 'passthrough', '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: W * H * 3 + 1024 });
};

describe.skipIf(!FFMPEG)('after save and reopen, in Preview and in the video (AC6)', () => {
  /** Mouth open, mouth shut, arm raised, both ends of a swing, and after everything. */
  const FRAMES = [0, 4, 12, 17, 26, 80];
  let doc: ProjectDocument;

  it('shows the same part in both at each sampled frame', async () => {
    await L.exit();
    const d = readDoc();
    d.range = { in: 0, out: 90 * FRAME };
    writeFileSync(projectFile, JSON.stringify(d, null, 2));
    doc = readDoc();
    L = await launch({ userData });
    const { page, app } = L;
    page.setDefaultTimeout(8_000);
    await button('Open Talk').click();
    await page.getByRole('heading', { level: 1, name: 'Editor' }).waitFor();
    await app.evaluate(({ dialog }, p) => {
      (dialog as unknown as { showSaveDialog: () => Promise<{ canceled: boolean; filePath: string }> }).showSaveDialog = async () => ({ canceled: false, filePath: p });
    }, out);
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
    const bar = page.getByTestId('scrub-bar');
    await bar.focus();
    await page.keyboard.press('Home');
    let at = 0;
    const seen = new Set<string>();
    for (const f of FRAMES) {
      for (; at < f; at++) await page.keyboard.press('ArrowRight');
      await expect.poll(() => bar.getAttribute('aria-valuenow')).toBe(String(Math.round(f * FRAME)));
      await page.waitForTimeout(200);
      const file = path.join(root, `preview-${f}.png`);
      await canvas.screenshot({ path: file });
      const preview = decode(file);
      const exported = decode(out, f);
      const points = samples(doc, f * FRAME);
      expect(points.length, `frame ${f}: parts sampled`).toBeGreaterThanOrEqual(4);
      for (const s of points) {
        expect(nearest(rgbAt(preview, s.x, s.y)), `preview frame ${f} ${s.name} at ${Math.round(s.x)},${Math.round(s.y)}: ${rgbAt(preview, s.x, s.y)}`).toEqual(s.rgb);
        expect(nearest(rgbAt(exported, s.x, s.y)), `export frame ${f} ${s.name}: ${rgbAt(exported, s.x, s.y)}`).toEqual(s.rgb);
        seen.add(`${s.name}:${s.rgb.join()}`);
      }
      if (shots) writeFileSync(path.join(shots, `8-preview-${f}.png`), readFileSync(file));
    }
    // Both mouth shapes were sampled, and the waving arm moved.
    expect([...seen].filter((s) => s.startsWith('Mouth')).length).toBe(2);
    const arm = (f: number) => samples(doc, f * FRAME).find((s) => s.name === 'Right arm')!;
    expect(Math.hypot(arm(0).x - arm(12).x, arm(0).y - arm(12).y)).toBeGreaterThan(60);
    expect(arm(12).x).toBeLessThan(arm(0).x);
  });
});
