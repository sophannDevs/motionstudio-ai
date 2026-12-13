// M3 end to end in the built app: keyframes drive real pixels through the evaluator and PixiJS (ANIM-03),
// playback moves the playhead and the picture (TIME-03), the timeline edits clips and track order (TIME-02,
// REQ-03), the Stage view shows the camera frame (CAM-02), and keys survive a save (DEV-047, DEV-081, DEV-090).
// The tests run in order and share one project.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import type { Page } from 'playwright';
import { launch, stubDialogs, tempDir, type Launched } from './helpers';
import { png } from '../test/support/images';
import { TIMEBASE, parseProjectText, type ProjectDocument } from '../src/shared/schema';

const root = tempDir('ms-e2e-m3-');
const projectsDir = path.join(root, 'projects');
const imagesDir = path.join(root, 'images');
const projectDir = path.join(projectsDir, 'Motion film.msproj');
const green = path.join(imagesDir, 'green.png');
const blue = path.join(imagesDir, 'blue.png');
const GREEN = [40, 180, 60] as const;
const BLUE = [40, 60, 220] as const;
const S = (s: number) => Math.round(s * TIMEBASE);

const requests: string[] = [];
let L: Launched | undefined;

const readProject = (): ProjectDocument => {
  const r = parseProjectText(readFileSync(path.join(projectDir, 'project.json'), 'utf8'));
  if (!r.ok) throw new Error(`project.json is not valid: ${r.reason} ${JSON.stringify(r.problems ?? [])}`);
  return r.document;
};

async function pixel(fx: number, fy: number): Promise<[number, number, number]> {
  const shot = await L!.page.getByTestId('stage-canvas').screenshot();
  return L!.app.evaluate(
    ({ nativeImage }, a) => {
      const img = nativeImage.createFromBuffer(Buffer.from(a.b64, 'base64'));
      const { width, height } = img.getSize();
      const b = img.toBitmap(); // BGRA
      const i = (Math.floor(a.fy * (height - 1)) * width + Math.floor(a.fx * (width - 1))) * 4;
      return [b[i + 2]!, b[i + 1]!, b[i]!] as [number, number, number];
    },
    { b64: shot.toString('base64'), fx, fy },
  );
}
const near = (c: readonly number[], want: readonly number[]) => c.every((v, i) => Math.abs(v - want[i]!) <= 12);
async function until(check: () => Promise<boolean>, ms = 10_000) {
  const end = Date.now() + ms;
  while (!(await check())) {
    if (Date.now() > end) throw new Error('condition not met');
    await new Promise((r) => setTimeout(r, 100));
  }
}
const field = (page: Page, label: string) => page.getByRole('complementary', { name: 'Inspector' }).getByLabel(label, { exact: true });
const timecode = (page: Page) => page.getByTestId('timecode').innerText();
const canvas = (page: Page) => page.getByRole('application', { name: /Canvas/ });

/** Clicks the ruler at a time (seconds), which moves the playhead there. */
async function seekTo(page: Page, seconds: number) {
  const r = (await page.getByTestId('ruler').boundingBox())!;
  const pps = 80; // the initial timeline zoom (editorStore ZOOM.initial)
  await page.mouse.click(r.x + seconds * pps + 0.5, r.y + r.height - 6);
}

beforeAll(async () => {
  mkdirSync(projectsDir, { recursive: true });
  mkdirSync(imagesDir, { recursive: true });
  writeFileSync(green, png(640, 360, [...GREEN, 255]));
  writeFileSync(blue, png(200, 200, [...BLUE, 255]));
  L = await launch();
  L.page.on('request', (r) => requests.push(r.url()));
  await stubDialogs(L.app, { folder: projectsDir, files: [green, blue] });
});
afterAll(async () => {
  await L?.app.evaluate(({ app }) => app.exit(0)).catch(() => undefined);
  rmSync(root, { recursive: true, force: true });
});

describe('timeline and animation in the desktop app', () => {
  it('creates a project with a background and an object', async () => {
    const { page } = L!;
    await page.getByRole('button', { name: 'New Project', exact: true }).click();
    await page.getByRole('textbox', { name: /Project name/ }).fill('Motion film');
    await page.getByRole('button', { name: 'Browse', exact: true }).click();
    await page.getByText('projects', { exact: true }).waitFor();
    await page.getByRole('button', { name: 'Create project' }).click();
    await page.getByRole('heading', { level: 1, name: 'Editor' }).waitFor();
    await until(async () => (await page.getByText('Starting the canvas').count()) === 0);
    await page.getByRole('button', { name: 'Import', exact: true }).click();
    await page.getByText('Imported 2 images').waitFor();
    await page.getByRole('button', { name: 'BGs' }).click();
    await page.getByRole('button', { name: 'Add green.png as a background' }).click();
    await page.getByRole('button', { name: 'Objects' }).click();
    await page.getByRole('button', { name: 'Add blue.png as an object' }).click();
    await until(async () => near(await pixel(0.5, 0.5), BLUE));
    // One track per layer, in the layers panel's order (REQ-03).
    const tracks = await page.locator('[data-testid="timeline"] [data-track]').count();
    expect(tracks).toBe(3);
  });

  it('keys position at 0 s and 2 s; the canvas draws the interpolated value at any frame (ANIM-03)', async () => {
    const { page } = L!;
    await canvas(page).focus();
    await page.keyboard.press('k'); // keys every property of the selected layer at 00:00
    await seekTo(page, 2);
    await expect.poll(() => timecode(page)).toContain('00:00:02:00');
    await field(page, 'X').fill('1560');
    await field(page, 'X').press('Enter');
    await until(async () => near(await pixel(1560 / 1920, 0.5), BLUE));
    expect(near(await pixel(0.5, 0.5), GREEN)).toBe(true);
    // Half-way, linear: x = 1260 (AC3: a seek shows the evaluated value whatever was shown before).
    await seekTo(page, 1);
    await expect.poll(() => field(page, 'X').inputValue()).toBe('1260');
    await until(async () => near(await pixel(1260 / 1920, 0.5), BLUE));
    await canvas(page).focus();
    await page.keyboard.press('Home');
    await until(async () => near(await pixel(0.5, 0.5), BLUE));
    expect(await page.locator('[data-testid="timeline"] [data-key-time]').count()).toBe(2);
  });

  it('Space plays and pauses: the playhead and the picture move (TIME-03 AC1)', async () => {
    const { page } = L!;
    await canvas(page).focus();
    await page.keyboard.press('Space');
    await until(async () => (await timecode(page)).startsWith('00:00:01'));
    await until(async () => near(await pixel(0.5, 0.5), GREEN));
    await page.keyboard.press('Space');
    const paused = await timecode(page);
    await new Promise((r) => setTimeout(r, 300));
    expect(await timecode(page)).toBe(paused);
    expect(await page.getByRole('button', { name: 'Play (Space)' }).count()).toBe(1);
  });

  it('trims a clip by dragging its end, snapped to frames; Undo restores it (TIME-02 AC1)', async () => {
    const { page } = L!;
    const clip = page.locator('[data-testid="timeline"] [data-clip]').last(); // green, the back track
    const b = (await clip.boundingBox())!;
    await page.mouse.move(b.x + b.width - 2, b.y + b.height / 2);
    await page.mouse.down();
    await page.mouse.move(b.x + b.width - 82, b.y + b.height / 2, { steps: 6 });
    await page.mouse.up();
    const label = await clip.getAttribute('aria-label');
    expect(label).toMatch(/to 00:00:09:00/);
    await expect.poll(() => page.getByRole('button', { name: /^Undo Trim clip/ }).count()).toBe(1);
    await canvas(page).focus();
    await page.keyboard.press('Control+z');
    await expect.poll(() => clip.getAttribute('aria-label')).toMatch(/to 00:00:10:00/);
  });

  it('splits at the playhead and refuses a move onto the other half with a message (TIME-02 AC3, AC4)', async () => {
    const { page } = L!;
    await page.getByRole('treeitem', { name: /blue/ }).click();
    await seekTo(page, 5);
    await canvas(page).focus();
    await page.keyboard.press('s');
    const blueClips = page.locator('[data-testid="timeline"] [data-track]').nth(1).locator('[data-clip]');
    await expect.poll(() => blueClips.count()).toBe(2);
    const second = (await blueClips.nth(1).boundingBox())!;
    await page.mouse.move(second.x + second.width / 2, second.y + second.height / 2);
    await page.mouse.down();
    await page.mouse.move(second.x + second.width / 2 - 200, second.y + second.height / 2, { steps: 6 });
    await page.mouse.up();
    await page.getByText('Clips on one track cannot overlap.').first().waitFor();
    expect(await blueClips.nth(1).getAttribute('aria-label')).toMatch(/00:00:05:00 to 00:00:10:00/);
  });

  it('dragging a track reorders the layers panel and the canvas; one Undo restores both (REQ-03 AC2, AC3)', async () => {
    const { page } = L!;
    const tree = async () => (await page.getByRole('treeitem').allInnerTexts()).map((r) => r.trim());
    expect(await tree()).toEqual(['Camera', 'blue', 'green']);
    const grip = page.locator('[data-track] [title^="Drag to reorder"]').last(); // green
    const g = (await grip.boundingBox())!;
    await page.mouse.move(g.x + g.width / 2, g.y + g.height / 2);
    await page.mouse.down();
    await page.mouse.move(g.x + g.width / 2, g.y + g.height / 2 - 30, { steps: 5 });
    await page.mouse.up();
    await expect.poll(tree).toEqual(['Camera', 'green', 'blue']);
    await seekTo(page, 0);
    await until(async () => near(await pixel(0.5, 0.5), GREEN)); // the background now covers the object
    await canvas(page).focus();
    await page.keyboard.press('Control+z');
    await expect.poll(tree).toEqual(['Camera', 'blue', 'green']);
    await until(async () => near(await pixel(0.5, 0.5), BLUE));
  });

  it('the Stage view shows the camera frame, and the camera rolls at most 15° (CAM-01, CAM-02)', async () => {
    const { page } = L!;
    await page.getByRole('group', { name: 'Canvas view' }).getByRole('button', { name: 'Stage' }).click();
    await page.getByTestId('camera-frame').waitFor();
    await page.getByRole('treeitem', { name: /Camera/ }).click();
    await field(page, 'Rotation').fill('40');
    await field(page, 'Rotation').press('Enter');
    await page.getByText('Rotation is limited to -15–15 °.').waitFor();
    expect(await field(page, 'Rotation').inputValue()).toBe('15');
    await page.getByRole('group', { name: 'Canvas view' }).getByRole('button', { name: 'Camera' }).click();
    expect(await page.getByTestId('camera-frame').count()).toBe(0);
    await canvas(page).focus();
    await page.keyboard.press('Control+z');
    await expect.poll(() => field(page, 'Rotation').inputValue()).toBe('0');
  });

  it('saves keys, clips and order in a valid project', async () => {
    const { page } = L!;
    await canvas(page).focus();
    await page.keyboard.press('Control+s');
    await page.locator('[data-save-state="saved"]').waitFor();
    const doc = readProject();
    const blueLayer = Object.values(doc.entities.layers).find((l) => l.name === 'blue')!;
    expect(blueLayer.anim.x!.keys.map((k) => [k.t, k.value])).toEqual([
      [0, 960],
      [S(2), 1560],
    ]);
    expect(Object.values(doc.entities.clips).filter((c) => c.layerId === blueLayer.id)).toHaveLength(2);
    expect(doc.order.visualRoot.map((id) => doc.entities.layers[id]!.name)).toEqual(['Camera', 'blue', 'green']);
  });

  it('made no request outside the app and media schemes (DEV-050)', () => {
    const outside = requests.filter((u) => !/^(app|ms-media|data|blob|devtools):/.test(u));
    expect(outside).toEqual([]);
  });
});
