// M2 end to end in the built app: the editor draws real pixels through PixiJS and WebGL (DEV-046), and the
// canvas, layers panel and inspector edit the same stored values, one undo step each (ANIM-01, ANIM-02,
// DEV-060). The tests run in order and share one project.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import type { Page } from 'playwright';
import { launch, removeDir, stubDialogs, tempDir, type Launched } from './helpers';
import { png } from '../test/support/images';
import { parseProjectText, type ProjectDocument } from '../src/shared/schema';

const root = tempDir('ms-e2e-m2-');
const projectsDir = path.join(root, 'projects');
const imagesDir = path.join(root, 'images');
const projectDir = path.join(projectsDir, 'Canvas film.msproj');
const green = path.join(imagesDir, 'green.png');
const blue = path.join(imagesDir, 'blue.png');
const GREEN = [40, 180, 60] as const;
const BLUE = [40, 60, 220] as const;

const requests: string[] = [];
let L: Launched | undefined;

const readProject = (): ProjectDocument => {
  const r = parseProjectText(readFileSync(path.join(projectDir, 'project.json'), 'utf8'));
  if (!r.ok) throw new Error(`project.json is not valid: ${r.reason} ${JSON.stringify(r.problems ?? [])}`);
  return r.document;
};

/**
 * Colour the renderer drew at a fraction of the canvas's width and height, from a screenshot decoded in main.
 * The selection overlay is hidden for the screenshot: since the workflow bar (DEV-056) made the canvas smaller,
 * a small object's handles can cover it entirely.
 */
async function pixel(fx: number, fy: number): Promise<[number, number, number]> {
  const overlay = L!.page.getByTestId('stage-overlay');
  await overlay.evaluate((el) => ((el as HTMLElement).style.visibility = 'hidden'));
  const shot = await L!.page.getByTestId('stage-canvas').screenshot();
  await overlay.evaluate((el) => ((el as HTMLElement).style.visibility = ''));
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
    await new Promise((r) => setTimeout(r, 150));
  }
}
const field = (page: Page, label: string) => page.getByLabel(label, { exact: true });
async function canvasBox(page: Page) {
  const box = await page.getByTestId('stage-overlay').boundingBox();
  if (!box) throw new Error('no canvas');
  return { ...box, fit: box.width / 1920 };
}

beforeAll(async () => {
  mkdirSync(projectsDir, { recursive: true });
  mkdirSync(imagesDir, { recursive: true });
  writeFileSync(green, png(640, 360, [...GREEN, 255])); // scale 3 covers 1920 × 1080
  // 64 px: with the workflow bar (DEV-056) the canvas is smaller, and a 32 px object's handles covered its centre.
  writeFileSync(blue, png(64, 64, [...BLUE, 255]));
  L = await launch();
  L.page.on('request', (r) => requests.push(r.url()));
  await stubDialogs(L.app, { folder: projectsDir, files: [green, blue] });
});
afterAll(async () => {
  // The project may have unsaved changes; exit without the quit prompt so no window is left open.
  await L?.exit();
  removeDir(root);
});

describe('the scene editor in the desktop app', () => {
  it('creates a project and lands in the editor with an empty canvas', async () => {
    const { page } = L!;
    await page.getByRole('button', { name: 'New Project', exact: true }).click();
    await page.getByRole('textbox', { name: /Project name/ }).fill('Canvas film');
    await page.getByRole('button', { name: 'Browse', exact: true }).click();
    await page.getByText('projects', { exact: true }).waitFor();
    await page.getByRole('button', { name: 'Create project' }).click();
    await page.getByRole('heading', { level: 1, name: 'Editor' }).waitFor();
    await page.getByRole('treeitem', { name: /Camera/ }).waitFor();
    await until(async () => (await page.getByText('Starting the canvas').count()) === 0);
    // The project background colour (#111318) fills the canvas.
    expect(near(await pixel(0.5, 0.5), [0x11, 0x13, 0x18])).toBe(true);
  });

  it('imports images and adds a background and an object that the renderer draws', async () => {
    const { page } = L!;
    await page.getByRole('button', { name: 'Import', exact: true }).click();
    await page.getByText('Imported 2 images').waitFor();
    await page.getByRole('button', { name: 'BGs' }).click();
    await page.getByRole('button', { name: 'Add green.png as a background' }).click();
    await until(async () => near(await pixel(0.05, 0.05), GREEN));
    await page.getByRole('button', { name: 'Objects' }).click();
    await page.getByRole('button', { name: 'Add blue.png as an object' }).click();
    await until(async () => near(await pixel(0.5, 0.5), BLUE));
    expect(near(await pixel(0.05, 0.05), GREEN)).toBe(true);
    // ANIM-01 AC2: the layers panel lists them in the canvas's order, front first.
    const rows = await page.getByRole('treeitem').allInnerTexts();
    expect(rows.map((r) => r.trim())).toEqual(['Camera', 'blue', 'green']);
  });

  it('a canvas drag moves the object, the inspector shows the stored value, and Undo reverts it in one step', async () => {
    const { page } = L!;
    const b = await canvasBox(page);
    const cx = b.x + b.width / 2;
    const cy = b.y + b.height / 2;
    await page.mouse.move(cx, cy);
    await page.mouse.down();
    for (let i = 1; i <= 10; i++) await page.mouse.move(cx + i * 15, cy + i * 8);
    await page.mouse.up();
    const x = Number(await field(page, 'X').inputValue());
    const y = Number(await field(page, 'Y').inputValue());
    expect(Math.abs(x - (960 + 150 / b.fit))).toBeLessThan(2 / b.fit);
    expect(Math.abs(y - (540 + 80 / b.fit))).toBeLessThan(2 / b.fit);
    await until(async () => near(await pixel(0.5, 0.5), GREEN));
    await expect.poll(() => page.getByRole('button', { name: 'Undo Move “blue”' }).count()).toBe(1);
    await page.keyboard.press('ControlOrMeta+z');
    await expect.poll(() => field(page, 'X').inputValue()).toBe('960');
    await until(async () => near(await pixel(0.5, 0.5), BLUE));
    await page.keyboard.press('ControlOrMeta+Shift+z');
    await expect.poll(() => field(page, 'X').inputValue()).toBe(String(x));
    await page.keyboard.press('ControlOrMeta+z');
    await expect.poll(() => field(page, 'X').inputValue()).toBe('960');
  });

  it('snaps to the canvas centre with a guide while dragging; Alt turns snapping off', async () => {
    const { page } = L!;
    const b = await canvasBox(page);
    const cx = b.x + b.width / 2;
    const cy = b.y + b.height / 2;
    await page.mouse.move(cx, cy);
    await page.mouse.down();
    await page.mouse.move(cx + 20, cy, { steps: 4 });
    // 1 screen px from the centre: the object's centre, not its 64 px wide edge, is the nearest snap at any canvas size.
    await page.mouse.move(cx + 1, cy, { steps: 2 });
    expect(await page.locator('[data-testid="stage-overlay"] line').count()).toBeGreaterThan(0);
    await page.mouse.up();
    expect(await field(page, 'X').inputValue()).toBe('960');
    expect(await page.locator('[data-testid="stage-overlay"] line').count()).toBe(0);
    await page.keyboard.down('Alt');
    await page.mouse.move(cx, cy);
    await page.mouse.down();
    await page.mouse.move(cx + 20, cy, { steps: 4 });
    await page.mouse.move(cx + 3, cy, { steps: 2 });
    await page.mouse.up();
    await page.keyboard.up('Alt');
    expect(Number(await field(page, 'X').inputValue())).toBeGreaterThan(960);
    await page.getByRole('application', { name: /Canvas/ }).focus();
    await page.keyboard.press('ControlOrMeta+z');
    await expect.poll(() => field(page, 'X').inputValue()).toBe('960');
  });

  it('arrow keys nudge by 1 px and Shift+arrow by 10 px; a run of nudges is one undo step', async () => {
    const { page } = L!;
    await page.getByRole('application', { name: /Canvas/ }).focus();
    for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Shift+ArrowDown');
    await expect.poll(() => field(page, 'X').inputValue()).toBe('963');
    await expect.poll(() => field(page, 'Y').inputValue()).toBe('550');
    await page.keyboard.press('ControlOrMeta+z');
    await expect.poll(() => field(page, 'X').inputValue()).toBe('960');
    await expect.poll(() => field(page, 'Y').inputValue()).toBe('540');
  });

  it('the corner handle scales evenly about the anchor, the top handle rotates; each drag is one undo step', async () => {
    const { page } = L!;
    const centre = async (sel: string) => {
      const b = await page.locator(sel).boundingBox();
      return { x: b!.x + b!.width / 2, y: b!.y + b!.height / 2 };
    };
    const se = await centre('[data-handle="se"]');
    const mid = await centre('[data-outline]');
    // Drag the corner to twice its distance from the centre: scale 100 % → about 200 %.
    await page.mouse.move(se.x, se.y);
    await page.mouse.down();
    await page.mouse.move(mid.x + (se.x - mid.x) * 2, mid.y + (se.y - mid.y) * 2, { steps: 8 });
    await page.mouse.up();
    const w = Number(await field(page, 'Width').inputValue());
    expect(Math.abs(w - 200)).toBeLessThan(8);
    expect(await field(page, 'Height').inputValue()).toBe(await field(page, 'Width').inputValue());
    expect(await field(page, 'X').inputValue()).toBe('960');
    await page.getByRole('application', { name: /Canvas/ }).focus();
    await page.keyboard.press('ControlOrMeta+z');
    await expect.poll(() => field(page, 'Width').inputValue()).toBe('100');

    // Rotate a quarter turn clockwise around the centre, with Shift for 15° steps.
    const rot = await centre('[data-handle="rotate"]');
    const r = Math.hypot(rot.x - mid.x, rot.y - mid.y);
    await page.keyboard.down('Shift');
    await page.mouse.move(rot.x, rot.y);
    await page.mouse.down();
    await page.mouse.move(mid.x + r, mid.y, { steps: 8 });
    await page.mouse.up();
    await page.keyboard.up('Shift');
    await expect.poll(() => field(page, 'Rotation').inputValue()).toBe('90');
    await page.keyboard.press('ControlOrMeta+z');
    await expect.poll(() => field(page, 'Rotation').inputValue()).toBe('0');
  });

  it('inspector fields edit the same value, and out-of-range input is corrected with a message', async () => {
    const { page } = L!;
    await field(page, 'Rotation').fill('45');
    await field(page, 'Rotation').press('Enter');
    await field(page, 'Width').fill('2000');
    await field(page, 'Width').press('Enter');
    await page.getByText('Width is limited to 1–1000 %.').waitFor();
    expect(await field(page, 'Width').inputValue()).toBe('1000');
    // Inside a text field Ctrl+Z belongs to the field; from the canvas it is the project's Undo.
    await page.getByRole('application', { name: /Canvas/ }).focus();
    await page.keyboard.press('ControlOrMeta+z');
    await expect.poll(() => field(page, 'Width').inputValue()).toBe('100');
    expect(await field(page, 'Rotation').inputValue()).toBe('45');
  });

  it('a locked layer refuses canvas drags and nudges with the lock message', async () => {
    const { page } = L!;
    await page.getByRole('button', { name: 'Unlocked', exact: true }).click();
    const b = await canvasBox(page);
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await page.mouse.down();
    await page.mouse.move(b.x + b.width / 2 + 60, b.y + b.height / 2 + 20, { steps: 5 });
    await page.mouse.up();
    await page.getByText('“blue” is locked').first().waitFor();
    expect(await field(page, 'X').inputValue()).toBe('960');
    await page.getByRole('button', { name: 'Locked', exact: true }).click();
  });

  it('groups and ungroups from the keyboard, then saves a valid project with the same layers', async () => {
    const { page } = L!;
    await page.getByRole('treeitem', { name: 'blue' }).click();
    await page.getByRole('treeitem', { name: 'green' }).click({ modifiers: ['Shift'] });
    await page.keyboard.press('ControlOrMeta+g');
    await page.getByRole('treeitem', { name: /Group 1/ }).waitFor();
    expect(near(await pixel(0.5, 0.5), BLUE)).toBe(true);
    await page.keyboard.press('ControlOrMeta+Shift+g');
    await expect.poll(() => page.getByRole('treeitem', { name: /Group 1/ }).count()).toBe(0);
    await page.keyboard.press('ControlOrMeta+s');
    await page.locator('[data-save-state="saved"]').waitFor();
    const doc = readProject();
    const names = doc.order.visualRoot.map((id) => doc.entities.layers[id]!.name);
    expect(names).toEqual(['Camera', 'blue', 'green']);
    const blueLayer = Object.values(doc.entities.layers).find((l) => l.name === 'blue')!;
    expect(blueLayer.base).toMatchObject({ x: 960, y: 540, rotation: 45 });
    expect(Object.values(doc.entities.clips)).toHaveLength(2);
  });

  it('“Add to scene” in the Asset Library adds a layer and returns to the editor', async () => {
    const { page } = L!;
    await page.getByRole('link', { name: 'Asset Library' }).click();
    await page.locator('ul[aria-label="Images"] button').first().click();
    await page.getByRole('button', { name: 'Add to scene' }).click();
    await page.getByRole('heading', { level: 1, name: 'Editor' }).waitFor();
    await expect.poll(() => page.getByRole('treeitem').count()).toBe(4);
  });

  it('made no request outside the app and media schemes (DEV-050)', () => {
    const outside = requests.filter((u) => !/^(app|ms-media|data|blob|devtools):/.test(u));
    expect(outside).toEqual([]);
  });
});
