// DEV-100 in the built app, through the UI only: Character Studio creates a cut-out from an imported image
// (CHAR-01 AC1), adds parts and rigs them (CHAR-02), makes a mouth set (CHAR-03), shows readiness (CHAR-06), and
// adds the character to the scene at the playhead, where it shows on the canvas and the timeline (CHAR-07 AC1).
// Set MS_SHOTS to a folder to keep screenshots for the design comparison.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { launch, stubDialogs, tempDir, type Launched } from './helpers';
import { png } from '../test/support/images';
import { PART_IMAGES } from '../test/support/rig';

const root = tempDir('ms-e2e-m6s-');
const userData = path.join(root, 'user');
const projectsDir = path.join(root, 'projects');
const mediaDir = path.join(root, 'media');
const SHOTS = process.env.MS_SHOTS;
/** The development FFmpeg (DEC-044) decodes a canvas screenshot for the pixel check; without it that check is skipped. */
const FFMPEG = ['/opt/homebrew/bin/ffmpeg', '/usr/local/bin/ffmpeg'].find((p) => existsSync(p));
let L: Launched | undefined;

const shot = async (name: string) => {
  if (SHOTS) await L!.page.screenshot({ path: path.join(SHOTS, `${name}.png`) });
};

beforeAll(async () => {
  for (const d of [userData, projectsDir, mediaDir]) mkdirSync(d, { recursive: true });
  if (SHOTS) mkdirSync(SHOTS, { recursive: true });
  for (const [name, img] of Object.entries(PART_IMAGES)) writeFileSync(path.join(mediaDir, `${name}.png`), png(img.w, img.h, [...img.rgb, 255] as [number, number, number, number]));
  L = await launch({ userData });
  await stubDialogs(L.app, { folder: projectsDir, files: Object.keys(PART_IMAGES).map((n) => path.join(mediaDir, `${n}.png`)) });
});
afterAll(async () => {
  await L?.app.evaluate(({ app }) => app.exit(0)).catch(() => undefined);
  rmSync(root, { recursive: true, force: true });
});

describe('Character Studio (DEV-100)', () => {
  it('creates a cut-out character from an imported image and lists it in the cast', async () => {
    const { page } = L!;
    await page.getByRole('button', { name: 'New Project', exact: true }).click();
    await page.getByRole('textbox', { name: /Project name/ }).fill('Cast film');
    await page.getByRole('button', { name: 'Browse', exact: true }).click();
    await page.getByText('projects', { exact: true }).waitFor();
    await page.getByRole('button', { name: 'Create project' }).click();
    await page.getByRole('heading', { level: 1, name: 'Editor' }).waitFor();
    await page.getByRole('button', { name: 'Import', exact: true }).click();
    await page.getByText(`Imported ${Object.keys(PART_IMAGES).length} images`).waitFor();
    await page.goto(page.url().replace(/#.*$/, '#/characters'));
    await page.getByText('No characters yet').waitFor();
    await shot('m6-characters-empty');
    await page.getByRole('button', { name: 'New', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'New character' });
    await dialog.getByRole('radio', { name: /^Cut-out/ }).check();
    await dialog.getByRole('button', { name: 'torso.png' }).click();
    await dialog.getByRole('button', { name: 'Create character' }).click();
    await page.getByRole('heading', { level: 1, name: 'torso' }).waitFor();
    await page.getByRole('textbox', { name: 'Name' }).fill('Alex');
    await page.getByRole('textbox', { name: 'Name' }).press('Enter');
    await page.getByRole('heading', { level: 1, name: 'Alex' }).waitFor();
    expect(await page.getByRole('list', { name: 'Cast' }).getByRole('button').allInnerTexts()).toEqual([expect.stringContaining('Alex')]);
    await shot('m6-characters-overview');
  });

  it('adds parts, hangs the arm from the torso with limits, and makes a mouth set', async () => {
    const { page } = L!;
    await page.getByRole('tab', { name: 'Body parts' }).click();
    await page.getByRole('button', { name: 'Add parts…' }).click();
    const dialog = page.getByRole('dialog', { name: 'Add parts to Alex' });
    for (const n of ['head', 'arm', 'hand']) await dialog.getByRole('button', { name: `${n}.png` }).click();
    await dialog.getByRole('button', { name: 'Add parts (3)' }).click();
    await expect.poll(() => page.getByRole('list', { name: 'Body parts' }).getByRole('listitem').count()).toBe(4);
    await page.getByRole('tab', { name: 'Rigging' }).click();
    const tree = page.getByRole('list', { name: 'Parts' });
    await tree.getByRole('button', { name: 'hand' }).click();
    await page.getByRole('combobox', { name: 'Parent' }).selectOption({ label: 'arm' });
    await tree.getByRole('button', { name: 'arm' }).click();
    await page.getByRole('checkbox', { name: 'Limit how far it turns' }).check();
    await page.getByRole('spinbutton', { name: 'Max' }).fill('120');
    await page.getByRole('spinbutton', { name: 'Max' }).press('Enter');
    // A cycle is refused with its reason.
    await tree.getByRole('button', { name: 'Body' }).click();
    await page.getByRole('combobox', { name: 'Parent' }).selectOption({ label: 'hand' });
    await page.getByText('A part cannot hang from one of its own children.').waitFor();
    await tree.getByRole('button', { name: 'arm' }).click();
    await shot('m6-characters-rigging');
    await page.getByRole('tab', { name: 'Expressions' }).click();
    await page.getByRole('region', { name: 'Mouth shapes' }).getByRole('button', { name: 'New mouth set…' }).click();
    const sets = page.getByRole('dialog', { name: 'New mouth shapes set' });
    await sets.getByRole('button', { name: 'mouthRest.png' }).click();
    await sets.getByRole('button', { name: 'mouthOpen.png' }).click();
    await sets.getByRole('button', { name: 'Create set (2)' }).click();
    await page.getByRole('list', { name: 'Mouth shapes' }).getByText('Rest', { exact: true }).waitFor();
    await page.getByRole('list', { name: 'Mouth shapes' }).getByRole('button', { name: /AI/ }).first().click();
    await shot('m6-characters-expressions');
    await page.getByRole('tab', { name: 'Overview' }).click();
    await expect.poll(() => page.getByRole('status', { name: 'Readiness' }).innerText()).toMatch(/^\s*Ready/);
  });

  it('adds the character to the scene at the playhead: one layer on the canvas and the timeline', async () => {
    const { page } = L!;
    await page.getByRole('button', { name: 'Add to scene' }).click();
    await page.getByRole('heading', { level: 1, name: 'Editor' }).waitFor();
    await page.getByRole('treeitem', { name: /Alex/ }).first().waitFor();
    await page.getByRole('region', { name: 'Timeline' }).getByText('Alex').first().waitFor();
    // Drawn on the canvas: the stage centre (the character's anchor) shows a part's colour, not the background.
    if (FFMPEG) {
      await page.waitForTimeout(500);
      const file = path.join(root, 'canvas.png');
      await page.getByTestId('stage-canvas').screenshot({ path: file });
      const px = execFileSync(FFMPEG, ['-v', 'error', '-i', file, '-vf', 'scale=64:36', '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-']);
      // The character covers the centre of the 64×36 thumbnail: count part-coloured pixels around it.
      let parts = 0;
      for (let y = 14; y <= 22; y++)
        for (let x = 28; x <= 36; x++) {
          const c = [...px.subarray((y * 64 + x) * 3, (y * 64 + x) * 3 + 3)];
          if (Object.values(PART_IMAGES).some((img) => img.rgb.every((v, i) => Math.abs(v - c[i]!) <= 45))) parts++;
        }
      expect(parts, 'part-coloured pixels at the stage centre').toBeGreaterThanOrEqual(8);
    }
    await shot('m6-editor-character');
  });

  it('turns a part on the canvas about its pivot, clamped to its limits with a message, as one undo step (CHAR-02 AC3)', async () => {
    const { page } = L!;
    const inspector = page.getByRole('complementary', { name: 'Inspector' });
    // A click on the selected character picks the part under the pointer.
    const overlay = page.getByTestId('stage-overlay');
    const box = (await overlay.boundingBox())!;
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await expect.poll(() => inspector.getByRole('combobox', { name: 'Part' }).inputValue()).not.toBe('');
    await inspector.getByRole('combobox', { name: 'Part' }).selectOption({ label: 'arm' });
    const handle = page.locator('[data-handle="part-rotate"]');
    const pivotEl = page.locator('[data-part-overlay] circle').nth(0);
    const h = (await handle.boundingBox())!;
    const pv = (await pivotEl.boundingBox())!;
    const c = { x: pv.x + pv.width / 2, y: pv.y + pv.height / 2 };
    const r = Math.hypot(h.x + h.width / 2 - c.x, h.y + h.height / 2 - c.y);
    const a0 = Math.atan2(h.y + h.height / 2 - c.y, h.x + h.width / 2 - c.x);
    const before = await page.evaluate(() => document.querySelectorAll('[data-subtrack]').length);
    await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2);
    await page.mouse.down();
    // Clockwise on screen is a positive rotation; go to +170° in steps, past the 120° limit.
    for (const deg of [30, 60, 90, 120, 150, 170]) {
      const a = a0 + (deg * Math.PI) / 180;
      await page.mouse.move(c.x + r * Math.cos(a), c.y + r * Math.sin(a));
    }
    await page.mouse.up();
    await page.getByText('Rotation limited').waitFor();
    await page.getByText('“arm” turns only from -90° to 120°.').first().waitFor();
    expect(await inspector.getByLabel('Part rotation', { exact: true }).inputValue()).toBe('120');
    await page.locator('[data-subtrack^="part."]').first().waitFor();
    expect(await page.evaluate(() => document.querySelectorAll('[data-subtrack]').length)).toBe(before + 1);
    await shot('m6-editor-part');
    await page.keyboard.press(process.platform === 'darwin' ? 'Meta+z' : 'Control+z');
    await expect.poll(() => inspector.getByLabel('Part rotation', { exact: true }).inputValue()).toBe('0');
    expect(await page.evaluate(() => document.querySelectorAll('[data-subtrack]').length)).toBe(before);
  });
});
