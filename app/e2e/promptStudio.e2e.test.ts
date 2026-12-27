// DEV-286 and DEV-281 in the built app: pictures brought in on the prompt screen, a typed prompt, one press, Preview,
// and an MP4 whose pictures are the ones Preview shows: a group with keys, a group inside it, a picture that shines,
// a zoom and a fade. No words are spoken, so no voice tool runs. The character is written into the project file, as
// Character Studio would (its own tests make one through the UI). The last test does the same in the style Paper puppet
// (DEV-288), with words and without voices. MS_E2E_KEEP=<folder> keeps its pictures, to look at them. Run it where the app may open its window.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { devTools, launch, removeDir, stubDialogs, tempDir, type Launched } from './helpers';
import { decodeFrameN, probe } from './support/media';
import { createProject, screenRgb, stubSave, until } from './support/ui';
import { projectDuration } from '../src/shared/time';
import { png } from '../test/support/images';
import { TIMEBASE, parseProjectText, type ProjectDocument } from '../src/shared/schema';

const { FFMPEG, FFPROBE } = await devTools().then((t) => ({ FFMPEG: t.ffmpeg, FFPROBE: t.ffprobe }) as { FFMPEG: string; FFPROBE: string });
const root = tempDir('ms-e2e-prompt-');
const userData = path.join(root, 'user');
const projectsDir = path.join(root, 'projects');
const media = path.join(root, 'media');
const projectFile = path.join(projectsDir, 'Prompt.msproj', 'project.json');
const mp4 = path.join(root, 'prompt.mp4');
const [W, H, FPS] = [1920, 1080, 30];
let L: Launched | undefined;

/** A place with upright stripes, 80 px wide. */
const stripes = (a: number[], b: number[]) =>
  execFileSync(FFMPEG, ['-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', '960x540', '-i', '-', '-frames:v', '1', '-c:v', 'png', '-f', 'image2pipe', '-'], { input: Buffer.from(Array.from({ length: 960 * 540 }, (_, i) => (Math.floor((i % 960) / 80) % 2 ? b : a)).flat()) });

const FILES: Record<string, Buffer> = {
  'street.png': stripes([40, 70, 110], [40, 90, 170]),
  'street-dawn.png': stripes([150, 110, 60], [150, 120, 120]),
  'mia-stand.png': png(200, 400, [200, 60, 60, 255]),
  'mia-walk-1.png': png(200, 400, [200, 120, 60, 255]),
  'mia-walk-2.png': png(200, 400, [200, 60, 140, 255]),
  'mia-happy.png': png(200, 400, [60, 180, 90, 255]),
  'glow.png': png(200, 200, [90, 80, 20, 254]),
  'lamp.png': png(120, 160, [220, 210, 120, 254]),
};
const PROMPT = `Wide shot of the street. Mia walks in from the left and stops at the centre-left. The camera slowly zooms in.
A lamp appears at the right and floats, and its light grows. Mia is happy.

Fade to the street at dawn. The lamp falls. The camera shakes.`;

const read = (): ProjectDocument => {
  const r = parseProjectText(readFileSync(projectFile, 'utf8'));
  if (!r.ok) throw new Error(`project.json is not valid: ${r.reason}`);
  return r.document as ProjectDocument;
};
const button = (name: string | RegExp) => L!.page.getByRole('button', { name, ...(typeof name === 'string' ? { exact: true } : {}) });
const goTo = (hash: string) => L!.page.goto(L!.page.url().replace(/#.*$/, hash));
async function save() {
  await L!.page.keyboard.press('ControlOrMeta+s');
  await L!.page.locator('[data-save-state="saved"]').waitFor();
}

beforeAll(async () => {
  for (const d of [userData, projectsDir, media]) mkdirSync(d, { recursive: true });
  for (const [n, b] of Object.entries(FILES)) writeFileSync(path.join(media, n), b);
  L = await launch({ userData });
  L.page.setDefaultTimeout(8_000);
  await stubDialogs(L.app, { folder: projectsDir, files: Object.keys(FILES).map((n) => path.join(media, n)) });
}, 60_000);
afterAll(async () => {
  await L?.exit();
  removeDir(root);
});

describe('a typed prompt becomes a video (DEV-286, DEV-281)', () => {
  it('brings pictures in on the prompt screen', async () => {
    await createProject(L!.page, 'Prompt');
    await goTo('#/ai-studio');
    await button('Import').click();
    await L!.page.getByRole('combobox', { name: 'What “street” is' }).waitFor();
    await save();
    await L!.exit();
    const d = structuredClone(read());
    const id = (name: string) => Object.values(d.entities.assets).find((a) => a.name === name)!.id;
    const poses = ['mia-stand', 'mia-walk-1', 'mia-walk-2', 'mia-happy'];
    d.entities.characters['mia'] = {
      id: 'mia', name: 'Mia', kind: 'cutout', speakerColor: '#9DB8FF',
      rig: {
        parts: { body: { id: 'body', name: 'Body', swapSetId: 'set', pivot: { x: 100, y: 200 }, rest: { x: 100, y: 200, rotation: 0, scaleX: 1, scaleY: 1 } } },
        drawOrder: ['body'],
        swapSets: { set: { id: 'set', slot: 'pose', name: 'Poses', defaultVariantId: 'v0', variants: poses.map((p, i) => ({ id: `v${i}`, name: p, assetId: id(`${p}.png`) })) } },
      },
    };
    writeFileSync(projectFile, JSON.stringify(d, null, 2));
    read();
    L = await launch({ userData });
    L.page.setDefaultTimeout(8_000);
    await L.page.getByRole('button', { name: 'Open Prompt' }).click();
    await L.page.getByRole('heading', { level: 1, name: 'Editor' }).waitFor();
  }, 60_000);

  it('makes the animation with one press, undoes it in one step, and saves an ordinary project', async () => {
    await goTo('#/ai-studio');
    await L!.page.getByRole('textbox', { name: 'Animation prompt' }).fill(PROMPT);
    await L!.page.getByText(/ 0 not possible/).waitFor();
    await button('Generate Animation').click();
    const anyway = button('Generate anyway');
    if (await anyway.waitFor({ timeout: 1500 }).then(() => true, () => false)) await anyway.click();
    await L!.page.getByRole('heading', { level: 1, name: 'Preview' }).waitFor();
    await save();
    const d = read();
    const layers = Object.values(d.entities.layers);
    expect(layers.some((l) => l.blendMode === 'screen')).toBe(true);
    const inGroups = new Set(layers.flatMap((l) => l.children ?? []));
    expect(layers.some((l) => l.kind === 'group' && inGroups.has(l.id)), 'a group inside a group').toBe(true);
    expect(layers.some((l) => l.kind === 'group' && Object.keys(l.anim).length > 0), 'a group with keys').toBe(true);
    await button(/^Undo/).first().click();
    await save();
    expect(Object.values(read().entities.layers).filter((l) => l.kind !== 'camera')).toEqual([]);
    await button(/^Redo/).first().click();
    await save();
  }, 60_000);

  it('exports the pictures that Preview shows', async () => {
    const { page, app } = L!;
    await stubSave(app, mp4);
    await goTo('#/editor');
    await button('Export').click();
    const dialog = page.getByRole('dialog', { name: 'Export video' });
    // These checks read 1080p pixels; Export starts with YouTube 2K (DD-42).
    await dialog.getByRole('radio', { name: /^YouTube 16:9/ }).click();
    await dialog.getByLabel('Range').selectOption('project');
    await dialog.getByText('Ready to export.').waitFor();
    await dialog.getByRole('button', { name: 'Export now' }).click();
    await until(() => existsSync(mp4), 120_000, 'the exported MP4');
    await page.keyboard.press('Escape');
    const d = read();
    const total = Math.round((projectDuration(d) / TIMEBASE) * FPS);
    const video = probe(FFPROBE, mp4).streams.find((s) => s['codec_type'] === 'video')!;
    expect(Number(video['nb_frames'])).toBe(total);

    const first = Math.round((d.entities.scenes[d.order.scenes[0]!]!.duration / TIMEBASE) * FPS);
    // The frame in which the shake has moved the picture the most.
    const shake = Object.values(d.entities.layers).find((l) => l.name === 'Shake')!;
    const x = shake.anim['x']!.keys.map((k) => ({ t: k.t, value: Number(k.value) }));
    const far = x.reduce((a, b) => (Math.abs(b.value - x[0]!.value) > Math.abs(a.value - x[0]!.value) ? b : a));
    expect(Math.abs(far.value - x.at(-1)!.value)).toBeGreaterThan(3);
    const shaking = Math.round((far.t / TIMEBASE) * FPS);
    // Walking, mid-zoom with the light, both sides of the fade, the falling lamp, the shake, the last frame.
    const frames = [...new Set([20, Math.round(first * 0.6), first - 12, first - 4, first + 4, first + 25, shaking, total - 1])].sort((a, b) => a - b);
    await goTo('#/preview');
    const canvas = page.getByTestId('preview-canvas');
    await until(async () => (await canvas.evaluate((c: HTMLCanvasElement) => c.width)) === W);
    const bar = page.getByTestId('scrub-bar');
    await bar.focus();
    await page.keyboard.press('Home');
    let at = 0;
    let compared = 0;
    const worst: string[] = [];
    const moved: string[] = [];
    for (const f of frames) {
      for (; at < f; at++) await page.keyboard.press('ArrowRight');
      await until(async () => (await bar.getAttribute('aria-valuenow')) === String(Math.round((f * TIMEBASE) / FPS)));
      await page.waitForTimeout(150);
      const shown = await screenRgb(app, canvas);
      const file = decodeFrameN(FFMPEG, mp4, f, W, H);
      const px = (x: number, y: number) => [0, 1, 2].map((c) => file[(y * W + x) * 3 + c]!);
      const flat = (x: number, y: number) => [[-14, 0], [14, 0], [0, -14], [0, 14]].every(([dx, dy]) => px(x + dx!, y + dy!).every((v, c) => Math.abs(v - px(x, y)[c]!) < 6));
      let max = 0;
      for (let y = 30; y < H - 30; y += 30)
        for (let x = 30; x < W - 30; x += 30) {
          if (!flat(x, y)) continue;
          const i = (Math.round((y / H) * shown.h) * shown.w + Math.round((x / W) * shown.w)) * 3;
          max = Math.max(max, ...px(x, y).map((v, c) => Math.abs(v - shown.rgb[i + c]!)));
          compared++;
        }
      worst.push(`${f}: ${max}`);
      // Where the edges between the stripes of the street are, along one line at the top: a shift would move them.
      const edges = (at: (x: number) => number) => {
        const out: number[] = [];
        for (let i = 8; i < W - 8; i++) if (Math.abs(at(i + 2) - at(i - 2)) > 12 && (out.length === 0 || i - out.at(-1)! > 40)) out.push(i);
        return out;
      };
      const inFile = edges((i) => px(i, 60)[2]!);
      const onScreen = edges((i) => shown.rgb[(Math.round((60 / H) * shown.h) * shown.w + Math.round((i / W) * shown.w)) * 3 + 2]!);
      if (f < first - 12 || f > first + 20) {
        expect(inFile.length, `stripes at frame ${f}`).toBeGreaterThan(5);
        expect(onScreen, `stripes on screen at frame ${f}`).toHaveLength(inFile.length);
      }
      if (inFile.length > 0 && onScreen.length === inFile.length) moved.push(`${f}: ${Math.max(...inFile.map((v, k) => Math.abs(v - onScreen[k]!)))}`);
    }
    process.stdout.write(`prompt: largest channel difference between Preview and MP4 by frame, ${worst.join(', ')}; ${compared} points; edges differ by px, ${moved.join(', ')}; shake at frame ${shaking}\n`);
    // The canvas on the screen is smaller than the video, so an edge is found to within a few video pixels.
    for (const m of moved) expect(Number(m.split(': ')[1]), m).toBeLessThanOrEqual(3);
    expect(compared).toBeGreaterThan(frames.length * 1000);
    // The screenshot passes through the display's colour management, so it is not exact.
    for (const w of worst) expect(Number(w.split(': ')[1]), w).toBeLessThan(40);
  }, 180_000);

  it('makes Paper puppet from the same screen, with words above the speaker, the same in Preview and MP4 (DEV-288)', async () => {
    const { page, app } = L!;
    // Without the voice tool, whatever this computer has: the words are shown, and no voice is made.
    await app.evaluate(({ ipcMain }) => {
      ipcMain.removeHandler('voice:status');
      ipcMain.handle('voice:status', () => ({ ok: true, value: { engine: 'voxcpm2', state: 'unavailable', reason: 'Off for this test.' } }));
    });
    const keep = process.env['MS_E2E_KEEP'];
    await goTo('#/ai-studio');
    const style = page.getByRole('combobox', { name: 'Style' });
    await style.focus();
    await style.selectOption('paper');
    await page.getByText('The animation on the timeline was made with Soft film.').waitFor();
    await page.getByRole('checkbox', { name: 'Narrator’s words' }).focus();
    await page.keyboard.press('Space');
    expect(await page.getByRole('checkbox', { name: 'Narrator’s words' }).isChecked()).toBe(true);
    if (keep) await page.screenshot({ path: path.join(keep, 'screen.png') });
    await page.getByRole('textbox', { name: 'Animation prompt' }).fill('Wide shot of the street. Mia stands at the centre-left. A lamp pops up at the right. Mia says "I have a letter for you, my friend!"\n\nScene 2: Close-up of Mia. Mia says "Is it for me?"\n\nScene 3: Wide shot. Narrator: "And so it began."');
    await button('Generate Animation').click();
    const anyway = button('Generate anyway');
    if (await anyway.waitFor({ timeout: 1500 }).then(() => true, () => false)) await anyway.click();
    await button('Captions only').click();
    await page.getByRole('heading', { level: 1, name: 'Preview' }).waitFor();
    await save();
    const d = read();
    const named = (name: string) => Object.values(d.entities.layers).find((l) => l.name === name)!;
    const words = (start: string) => Object.values(d.entities.layers).find((l) => l.kind === 'text' && l.name.startsWith(start))!;
    expect(words('I have').base.y).toBeLessThan(H * 0.4);
    expect(words('Is it').base.y).toBeLessThan(H * 0.4);
    expect(words('And so').base.y).toBeGreaterThan(H * 0.9);
    expect(named('Words patch')).toBeTruthy();
    expect(Object.keys(named('Mia').anim)).toContain('scaleY');

    const file = path.join(root, 'paper.mp4');
    await stubSave(app, file);
    await goTo('#/editor');
    await button('Export').click();
    const dialog = page.getByRole('dialog', { name: 'Export video' });
    // These checks read 1080p pixels; Export starts with YouTube 2K (DD-42).
    await dialog.getByRole('radio', { name: /^YouTube 16:9/ }).click();
    await dialog.getByLabel('Range').selectOption('project');
    await dialog.getByText('Ready to export.').waitFor();
    await dialog.getByRole('button', { name: 'Export now' }).click();
    await until(() => existsSync(file), 120_000, 'the exported MP4');
    await page.keyboard.press('Escape');
    if (keep) copyFileSync(file, path.join(keep, 'paper.mp4'));

    const starts = (l: { id: string }) => Object.values(d.entities.clips).filter((c) => c.layerId === l.id).map((c) => Math.round((c.start / TIMEBASE) * FPS));
    // In the pop, during each line, and a breath later.
    const frames = [...new Set([starts(named('lamp'))[0]! + 5, ...['I have', 'Is it', 'And so'].flatMap((w) => [starts(words(w))[0]! + 10, starts(words(w))[0]! + 18])])].sort((a, b) => a - b);
    await goTo('#/preview');
    const canvas = page.getByTestId('preview-canvas');
    await until(async () => (await canvas.evaluate((c: HTMLCanvasElement) => c.width)) === W);
    const bar = page.getByTestId('scrub-bar');
    await bar.focus();
    await page.keyboard.press('Home');
    let at = 0;
    const worst: string[] = [];
    for (const f of frames) {
      for (; at < f; at++) await page.keyboard.press('ArrowRight');
      await until(async () => (await bar.getAttribute('aria-valuenow')) === String(Math.round((f * TIMEBASE) / FPS)));
      await page.waitForTimeout(150);
      const shown = await screenRgb(app, canvas);
      if (keep) await canvas.screenshot({ path: path.join(keep, `frame-${f}.png`) });
      const rgb = decodeFrameN(FFMPEG, file, f, W, H);
      const px = (x: number, y: number) => [0, 1, 2].map((c) => rgb[(y * W + x) * 3 + c]!);
      if (f === starts(words('I have'))[0]! + 10) {
        // Behind the ends of the first row, too, the place is much darker than beside the words.
        const l = words('I have');
        const box = named('Words patch');
        const wide = Number(box.anim['scaleX']!.keys[0]!.value) * d.entities.assets[box.assetId!]!.image!.width / 1.35;
        const light = (x: number, y: number) => px(Math.round(x), Math.round(y)).reduce((a, b) => a + b, 0);
        const top = l.base.y! - 2 * l.text!.fontSize;
        for (const side of [-1, 1]) expect(light(l.base.x! + side * (wide / 2 + 4), top) / light(l.base.x! + side * (wide / 2 + 4), H * 0.02), `end ${side}`).toBeLessThan(0.75);
      }
      let max = 0;
      let compared = 0;
      for (let y = 30; y < H - 30; y += 15)
        for (let x = 30; x < W - 30; x += 15) {
          if (![[-14, 0], [14, 0], [0, -14], [0, 14]].every(([dx, dy]) => px(x + dx!, y + dy!).every((v, c) => Math.abs(v - px(x, y)[c]!) < 6))) continue;
          const i = (Math.round((y / H) * shown.h) * shown.w + Math.round((x / W) * shown.w)) * 3;
          max = Math.max(max, ...px(x, y).map((v, c) => Math.abs(v - shown.rgb[i + c]!)));
          compared++;
        }
      expect(compared, `points at frame ${f}`).toBeGreaterThan(1000);
      worst.push(`${f}: ${max}`);
    }
    process.stdout.write(`paper puppet: largest channel difference between Preview and MP4 by frame, ${worst.join(', ')}\n`);
    for (const w of worst) expect(Number(w.split(': ')[1]), w).toBeLessThan(40);
  }, 180_000);
});
