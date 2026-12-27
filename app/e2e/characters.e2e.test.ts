// DEV-032 (CHAR-02, CHAR-03; DEC-034) in the built app: two five-part cut-out characters animate about their
// pivots, a parent's rotation turns its children, and a mouth swaps at its key. The project is written to disk
// (no character UI exists yet), opened in the app, exported to MP4 and shown in Preview. At chosen frames the
// centre of every visible part is sampled in the decoded export and in a screenshot of the Preview canvas, and
// both must show that part's colour (H.264 is lossy, so "identical" is checked within a tolerance; M6 plan).
// Needs the development FFmpeg (DEC-044); skipped without it.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { DEV_TOOLS_WHERE, devTools, launch, removeDir, stubDialogs, tempDir, type Launched } from './helpers';
import { png } from '../test/support/images';
import { PART_IMAGES, addCharacterLayer, cutoutCharacter, type PartImageName } from '../test/support/rig';
import { apply, evaluate, invert, multiply, type DisplayItem } from '../src/shared/evaluator';
import { TIMEBASE, parseProjectText, type ProjectDocument } from '../src/shared/schema';

const FFMPEG = (await devTools()).ffmpeg;
if (!FFMPEG) console.warn(`characters e2e skipped: FFmpeg was not found in ${DEV_TOOLS_WHERE}`);

const root = tempDir('ms-e2e-m6-');
if (!FFMPEG) removeDir(root); // the hooks below do not run when every test is skipped
const userData = path.join(root, 'user');
const projectsDir = path.join(root, 'projects');
const mediaDir = path.join(root, 'media');
const outDir = path.join(root, 'out');
const out = path.join(outDir, 'Rig film.mp4');
const projectDir = path.join(projectsDir, 'Rig film.msproj');
const FRAME = TIMEBASE / 30;
const FRAMES = [0, 9, 10, 20, 29];
const W = 1920;
const H = 1080;
let L: Launched | undefined;
let doc: ProjectDocument;

async function until(check: () => Promise<boolean> | boolean, ms = 30_000) {
  const end = Date.now() + ms;
  while (!(await check())) {
    if (Date.now() > end) throw new Error('condition not met');
    await new Promise((r) => setTimeout(r, 100));
  }
}
const rgbAt = (px: Buffer, x: number, y: number) => {
  const i = (Math.round(y) * W + Math.round(x)) * 3;
  return [px[i]!, px[i + 1]!, px[i + 2]!];
};
const close = (a: readonly number[], b: readonly number[], tol = 40) => a.every((n, i) => Math.abs(n - b[i]!) <= tol);
/**
 * Which part image a pixel shows: the nearest of the part colours. The screenshot passes through the display's
 * colour management, so its values shift a little; which part is drawn there is what must match.
 */
const partColour = (px: readonly number[]) => {
  let best: readonly number[] = [];
  let d = Infinity;
  for (const img of Object.values(PART_IMAGES)) {
    const e = img.rgb.reduce((sum, v, i) => sum + (v - px[i]!) ** 2, 0);
    if (e < d) [best, d] = [img.rgb, e];
  }
  return best;
};
/** Decodes one frame (or a PNG) to 1920×1080 RGB. */
const decode = (input: string, frame?: number) => {
  const vf = [...(frame === undefined ? [] : [`select=eq(n\\,${frame})`]), `scale=${W}:${H}`].join(',');
  return execFileSync(FFMPEG!, ['-v', 'error', '-i', input, '-vf', vf, '-fps_mode', 'passthrough', '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: W * H * 3 + 1024 });
};

/** The centre of each part that is on top there, with the colour it must show (from the evaluator). */
function samples(tick: number): { partId: string; x: number; y: number; rgb: readonly number[] }[] {
  const list = evaluate(doc, tick, { purpose: 'export', textMetrics: () => ({ width: 0, height: 0 }), missing: new Set() });
  const items = list.items;
  const colourOf = (item: DisplayItem) => {
    const asset = item.content.kind === 'image' ? doc.entities.assets[item.content.assetId] : undefined;
    return PART_IMAGES[asset!.name.replace('.png', '') as PartImageName].rgb;
  };
  const inside = (item: DisplayItem, p: { x: number; y: number }) => {
    const inv = invert(multiply(list.view, item.world));
    if (!inv || item.content.kind !== 'image') return false;
    const q = apply(inv, p.x, p.y);
    return q.x >= 2 && q.y >= 2 && q.x <= item.content.width - 2 && q.y <= item.content.height - 2;
  };
  const out: { partId: string; x: number; y: number; rgb: readonly number[] }[] = [];
  items.forEach((item, i) => {
    if (item.content.kind !== 'image') return;
    const c = apply(multiply(list.view, item.world), item.content.width / 2, item.content.height / 2);
    if (c.x < 4 || c.y < 4 || c.x > W - 4 || c.y > H - 4) return;
    // Skip a centre that a part drawn later covers.
    if (items.slice(i + 1).some((other) => inside(other, c))) return;
    out.push({ partId: item.partId!, x: c.x, y: c.y, rgb: colourOf(item) });
  });
  return out;
}

beforeAll(async () => {
  if (!FFMPEG) return;
  for (const d of [userData, projectsDir, mediaDir, outDir]) mkdirSync(d, { recursive: true });
  for (const [name, img] of Object.entries(PART_IMAGES)) writeFileSync(path.join(mediaDir, `${name}.png`), png(img.w, img.h, [...img.rgb, 255] as [number, number, number, number]));
  L = await launch({ userData });
  await stubDialogs(L.app, { folder: projectsDir, files: Object.keys(PART_IMAGES).map((n) => path.join(mediaDir, `${n}.png`)) });
});
afterAll(async () => {
  await L?.exit();
  removeDir(root);
});

describe.skipIf(!FFMPEG)('cut-out part animation (DEV-032)', () => {
  it('imports the part images, then opens the project with two five-part characters written to it', async () => {
    let { page } = L!;
    await page.getByRole('button', { name: 'New Project', exact: true }).click();
    await page.getByRole('textbox', { name: /Project name/ }).fill('Rig film');
    await page.getByRole('button', { name: 'Browse', exact: true }).click();
    await page.getByText('projects', { exact: true }).waitFor();
    await page.getByRole('button', { name: 'Create project' }).click();
    await page.getByRole('heading', { level: 1, name: 'Editor' }).waitFor();
    await page.getByRole('button', { name: 'Import', exact: true }).click();
    await page.getByText(`Imported ${Object.keys(PART_IMAGES).length} images`).waitFor();
    await page.keyboard.press(process.platform === 'darwin' ? 'Meta+s' : 'Control+s');
    await page.locator('[data-save-state="saved"]').waitFor();
    await L!.app.close();

    // Add the characters to project.json: Alex's torso leans and his arm swings; his mouth opens at frame 10.
    const file = path.join(projectDir, 'project.json');
    const r = parseProjectText(readFileSync(file, 'utf8'));
    if (!r.ok) throw new Error(`project.json is not valid: ${r.reason}`);
    doc = r.document as ProjectDocument;
    const assets = {} as Record<PartImageName, string>;
    for (const a of Object.values(doc.entities.assets)) assets[a.name.replace('.png', '') as PartImageName] = a.id;
    const k = (id: string, f: number, value: number | string, ease: 'linear' | 'hold' = 'linear') => ({ id, t: f * FRAME, value, ease });
    addCharacterLayer(doc, cutoutCharacter('alex', 'Alex', assets), { x: 640, y: 560 }, {
      'part.alex_torso.rotation': { keys: [k('a1', 0, 0), k('a2', 29, 30)] },
      'part.alex_arm.rotation': { keys: [k('a3', 0, -40), k('a4', 29, 100)] },
      'swap.alex_mouths': { keys: [k('a5', 10, 'alex_AI', 'hold'), k('a6', 20, 'alex_rest', 'hold')] },
    });
    addCharacterLayer(doc, cutoutCharacter('mia', 'Mia', assets), { x: 1300, y: 560 }, {
      'part.mia_head.rotation': { keys: [k('m1', 0, -20), k('m2', 29, 20)] },
      'part.mia_hand.rotation': { keys: [k('m3', 0, 0), k('m4', 29, -80)] },
    });
    doc.range = { in: 0, out: 30 * FRAME };
    writeFileSync(file, JSON.stringify(doc, null, 2));
    expect(parseProjectText(readFileSync(file, 'utf8')).ok).toBe(true);

    L = await launch({ userData });
    page = L.page;
    await page.getByRole('button', { name: 'Open Rig film' }).click();
    await page.getByRole('heading', { level: 1, name: 'Editor' }).waitFor();
    // Both character layers are in the layers panel.
    for (const n of ['Alex', 'Mia']) await page.getByRole('treeitem', { name: new RegExp(n) }).first().waitFor();
  });

  it('exports the in/out range and draws every part where the evaluator puts it, frame by frame', async () => {
    const { page, app } = L!;
    await app.evaluate(({ dialog }, p) => {
      (dialog as unknown as { showSaveDialog: () => Promise<{ canceled: boolean; filePath: string }> }).showSaveDialog = async () => ({ canceled: false, filePath: p });
    }, out);
    await page.getByRole('button', { name: 'Export', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Export video' });
    // These checks read 1080p pixels; Export starts with YouTube 2K (DD-42).
    await dialog.getByRole('radio', { name: /^YouTube 16:9/ }).click();
    await dialog.getByText('Ready to export.').waitFor();
    await dialog.getByRole('button', { name: 'Export now' }).click();
    await dialog.waitFor({ state: 'hidden' });
    await until(() => existsSync(out), 120_000);

    for (const f of FRAMES) {
      const px = decode(out, f);
      const pts = samples(f * FRAME);
      expect(pts.length, `frame ${f}: visible part centres`).toBeGreaterThanOrEqual(6);
      for (const s of pts) expect(close(rgbAt(px, s.x, s.y), s.rgb), `frame ${f} ${s.partId} at ${Math.round(s.x)},${Math.round(s.y)}: ${rgbAt(px, s.x, s.y)}`).toBe(true);
    }
    // The animation moved things: Alex's hand and Mia's hand are elsewhere at the end.
    const hand = (f: number, id: string) => samples(f * FRAME).find((s) => s.partId === id);
    for (const id of ['alex_hand', 'mia_hand']) {
      const a = hand(0, id);
      const b = hand(29, id);
      if (a && b) expect(Math.hypot(a.x - b.x, a.y - b.y), id).toBeGreaterThan(40);
    }
    // The mouth is open from frame 10 to 19.
    expect(samples(10 * FRAME).find((s) => s.partId === 'alex_mouth')?.rgb).toEqual(PART_IMAGES.mouthOpen.rgb);
    expect(samples(9 * FRAME).find((s) => s.partId === 'alex_mouth')?.rgb).toEqual(PART_IMAGES.mouthRest.rgb);
  });

  it('shows the same frames in Preview as in the export', async () => {
    const { page } = L!;
    await page.getByRole('banner').getByRole('link', { name: 'Preview' }).click(); // the header's, not the Workflow bar step (DEV-056)
    const canvas = page.getByTestId('preview-canvas');
    await canvas.waitFor();
    await until(async () => (await canvas.evaluate((c: HTMLCanvasElement) => c.width)) === W);
    const bar = page.getByTestId('scrub-bar');
    await bar.focus();
    await page.keyboard.press('Home');
    let at = 0;
    for (const f of FRAMES) {
      while (at < f) {
        await page.keyboard.press('ArrowRight');
        at++;
      }
      await until(async () => (await bar.getAttribute('aria-valuenow')) === String(Math.round(f * FRAME)));
      await page.waitForTimeout(150);
      const shot = path.join(root, `preview-${f}.png`);
      await canvas.screenshot({ path: shot });
      const preview = decode(shot);
      const exported = decode(out, f);
      for (const s of samples(f * FRAME)) {
        const p = rgbAt(preview, s.x, s.y);
        expect(partColour(p), `preview frame ${f} ${s.partId}: ${p}`).toEqual(s.rgb);
        expect(partColour(p), `preview and export frame ${f} ${s.partId}`).toEqual(partColour(rgbAt(exported, s.x, s.y)));
      }
    }
  });
});
