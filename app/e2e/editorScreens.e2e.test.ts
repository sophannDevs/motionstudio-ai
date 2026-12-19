// The two editor details that DEV-161 stage C owes a look at on the Mac: the outline on the row a dragged layer will
// take (Layers, DD-07), and the Edit menu (TIME-05 AC2). Geometry and colour are asserted here; the screenshots go to
// test-results/screens (git-ignored) for a person or the ui-ux-reviewer to compare with design/screenshots/.
// Not a pixel comparison with the design: the design has no screenshot of either detail (NOT VERIFIED).
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { APP_DIR, launch, removeDir, stubDialogs, tempDir, type Launched } from './helpers';
import { png } from '../test/support/images';
import { createProject, until } from './support/ui';

const root = tempDir('ms-e2e-screens-');
const projectsDir = path.join(root, 'projects');
const imagesDir = path.join(root, 'images');
const files = ['one.png', 'two.png', 'three.png'].map((n) => path.join(imagesDir, n));
const SHOTS = path.join(APP_DIR, 'test-results/screens');
let L: Launched | undefined;

beforeAll(async () => {
  mkdirSync(projectsDir, { recursive: true });
  mkdirSync(imagesDir, { recursive: true });
  mkdirSync(SHOTS, { recursive: true });
  files.forEach((f, i) => writeFileSync(f, png(200, 120, [40 + i * 70, 120, 200 - i * 60, 255])));
  L = await launch();
  await stubDialogs(L.app, { folder: projectsDir, files });
});
afterAll(async () => {
  await L?.exit();
  removeDir(root);
});

describe('editor details (DEV-161 stage C)', () => {
  it('creates a project with three image layers', async () => {
    const { page } = L!;
    await createProject(page, 'Screens');
    await until(async () => (await page.getByText('Starting the canvas').count()) === 0);
    await page.getByRole('button', { name: 'Import', exact: true }).click();
    await page.getByText('Imported 3 images').waitFor();
    for (const n of ['one.png', 'two.png', 'three.png']) await page.getByRole('button', { name: new RegExp(`^Add ${n}`) }).click();
    await until(async () => (await page.getByRole('treeitem').count()) >= 4); // the camera and three layers
  });

  it('outlines the row the dragged layer will take, in the accent colour, and only that row', async () => {
    const { page } = L!;
    const rows = page.getByRole('treeitem');
    const n = await rows.count();
    // Row 0 is the camera, which is not reordered; drag the top image layer down by one row.
    const first = (await rows.nth(1).boundingBox())!;
    const x = first.x + first.width / 2;
    await page.mouse.move(x, first.y + first.height / 2);
    await page.mouse.down();
    await page.mouse.move(x, first.y + first.height / 2 + 12, { steps: 4 });
    await page.mouse.move(x, first.y + first.height / 2 + 34, { steps: 6 });
    const dropped = page.locator('[data-layer][data-drop]');
    await dropped.first().waitFor({ timeout: 5000 });
    expect(await dropped.count(), 'exactly one row is outlined').toBe(1);
    const style = await dropped.first().evaluate((el) => {
      const c = getComputedStyle(el);
      return { width: c.outlineWidth, style: c.outlineStyle, colour: c.outlineColor };
    });
    const accent = await page.evaluate(() => {
      const probe = document.createElement('span');
      probe.className = 'text-accent';
      document.body.appendChild(probe);
      const colour = getComputedStyle(probe).color;
      probe.remove();
      return colour;
    });
    console.info('drop outline computed style:', JSON.stringify(style), 'accent:', accent);
    expect(style.style).toBe('solid');
    expect(style.width).toBe('1px');
    expect(style.colour, 'the outline uses the accent token').toBe(accent);
    const box = (await dropped.first().boundingBox())!;
    expect(box.height, 'the outlined row is one layer row tall').toBeGreaterThan(20);
    expect(box.height).toBeLessThan(40);
    expect(n).toBeGreaterThanOrEqual(4);
    await page.screenshot({ path: path.join(SHOTS, 'layers-drop-outline-1440x900.png') });
    await page.mouse.up();
    await until(async () => (await page.locator('[data-layer][data-drop]').count()) === 0);
  });

  it('shows the Edit menu with Undo and Redo, the registry key text, and closes on Escape', async () => {
    const { page } = L!;
    await page.getByRole('button', { name: 'Edit', exact: true }).click();
    const menu = page.getByRole('menu', { name: 'Edit' });
    await menu.waitFor();
    const items = menu.getByRole('menuitem');
    expect(await items.count()).toBe(2);
    const undo = (await items.nth(0).innerText()).replace(/\s+/g, ' ');
    expect(undo, 'names the step Undo will run').toMatch(/^Undo .+/);
    // The key text: Ctrl+Z today, even on the Mac; the DEV-034 shortcut map may change it to Cmd+Z (then this line changes).
    expect(undo).toMatch(/(Ctrl\+|⌘)Z$/);
    // One step was made (the reorder) and nothing was undone, so there is nothing to redo.
    expect((await items.nth(1).innerText()).trim()).toBe('Nothing to redo');
    const b = (await menu.boundingBox())!;
    const vp = await page.evaluate(() => ({ width: window.innerWidth, height: window.innerHeight }));
    expect(b.x).toBeGreaterThanOrEqual(0);
    expect(b.x + b.width, 'inside the window').toBeLessThanOrEqual(vp.width);
    expect(b.y + b.height).toBeLessThanOrEqual(vp.height);
    expect(b.width).toBeGreaterThanOrEqual(240); // min-w-240
    await page.screenshot({ path: path.join(SHOTS, 'edit-menu-1440x900.png') });
    await page.keyboard.press('Escape');
    await menu.waitFor({ state: 'detached' });
  });
});
