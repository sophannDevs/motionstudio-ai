// DEV-211 in the built app (CHAR-10, CHAR-11): a drawing with soft edges is framed, cut, given joints, posed and
// applied; the saved files are compared with the drawing pixel by pixel; then it is saved, reopened, animated and cut
// again. Screenshots go to MS_CUT_SHOTS when it is set.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { launch, removeDir, stubDialogs, tempDir, type Launched } from './helpers';
import { pngFrom } from '../test/support/images';
import type { Draft } from 'immer';
import { addCharacterLayer, writePartProps } from '../src/shared/commands';
import { parseProjectText, secondsToTicks, type ProjectDocument } from '../src/shared/schema';

const root = tempDir('ms-e2e-cutout-');
const userData = path.join(root, 'user');
const projectsDir = path.join(root, 'projects');
const drawingFile = path.join(root, 'kim.png');
const projectFile = path.join(projectsDir, 'Cut out.msproj', 'project.json');
const MOD = process.platform === 'darwin' ? 'Meta' : 'Control';
const shots = process.env.MS_CUT_SHOTS;
let L: Launched;

/** A figure on a clear ground of 300 × 400: head, body and two hanging arms, with a soft edge two pixels wide. */
const SHAPES = [
  { x: 110, y: 40, w: 80, h: 80, rgb: [240, 200, 170] },
  { x: 100, y: 120, w: 100, h: 230, rgb: [40, 90, 200] },
  { x: 60, y: 130, w: 40, h: 150, rgb: [200, 60, 60] },
  { x: 200, y: 130, w: 40, h: 150, rgb: [60, 160, 80] },
] as const;
const FRAME = { x: 60, y: 40, width: 180, height: 310 };
const inFigure = (x: number, y: number) => SHAPES.find((s) => x >= s.x && x < s.x + s.w && y >= s.y && y < s.y + s.h);
const figure = pngFrom(300, 400, (x, y) => {
  const s = inFigure(x, y);
  if (!s) return [0, 0, 0, 0];
  const edge = Math.min(...[1, 2].flatMap((d) => [[d, 0], [-d, 0], [0, d], [0, -d]].map(([dx, dy]) => (inFigure(x + dx!, y + dy!) ? 9 : d))));
  return [s.rgb[0], s.rgb[1], (s.rgb[2] + x + y) % 256, edge === 1 ? 90 : edge === 2 ? 180 : 255];
});
const hash = (file: string) => createHash('sha256').update(readFileSync(file)).digest('hex');
const readDoc = (): ProjectDocument => {
  const r = parseProjectText(readFileSync(projectFile, 'utf8'));
  if (!r.ok) throw new Error(`project.json is not valid: ${r.reason}`);
  return r.document as ProjectDocument;
};
const kim = (d = readDoc()) => Object.values(d.entities.characters)[0]!;
const partOf = (name: string, d = readDoc()) => Object.values(kim(d).rig!.parts).find((p) => p.name === name)!;

async function saveProject() {
  await L.page.keyboard.press(`${MOD}+s`);
  await L.page.locator('[data-save-state="saved"]').waitFor();
}
const shot = async (name: string) => {
  if (shots) await L.page.screenshot({ path: path.join(shots, `${name}.png`) });
};
const button = (name: string | RegExp) => L.page.getByRole('button', { name, ...(typeof name === 'string' ? { exact: true } : {}) });
const step = (name: string) => L.page.getByRole('list', { name: 'Steps' }).getByRole('button', { name }).click();
const parts = () => L.page.getByRole('list', { name: 'Parts' }).locator('li > button:first-child > span:first-child').allInnerTexts();
const pickPart = (name: string) => L.page.getByRole('list', { name: 'Parts' }).getByRole('button', { name, exact: true }).click();
const undo = () => L.page.keyboard.press(`${MOD}+z`);

/** Points of the framed drawing, on the screen. */
async function onScreen(points: [number, number][]): Promise<[number, number][]> {
  const b = (await L.page.getByTestId('cut-stage').boundingBox())!;
  const k = b.width / FRAME.width;
  return points.map(([x, y]) => [b.x + x * k, b.y + y * k]);
}
async function drag(points: [number, number][]) {
  const at = await onScreen(points);
  await L.page.mouse.move(...at[0]!);
  await L.page.mouse.down();
  for (const p of at.slice(1)) await L.page.mouse.move(...p, { steps: 6 });
  await L.page.mouse.up();
}
const around = (x: number, y: number, w: number, h: number): [number, number][] => [[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y + 1]];
async function cut(name: string, points: [number, number][]) {
  await pickPart('Body');
  await button('Lasso').click();
  await drag(points);
  const field = L.page.getByRole('combobox', { name: 'Part name' });
  await expect.poll(() => field.getAttribute('placeholder')).toMatch(/^Part /);
  await field.fill(name);
  await field.press('Enter');
}

interface Compared {
  size: [number, number];
  /** Opaque pixels of the framed drawing: how many, the largest difference, and how many the parts leave uncovered. */
  opaque: { count: number; worst: number; uncovered: number };
  soft: { count: number; changed: number; worst: number };
  /** Clear pixels that a part covers. */
  spilled: number;
}
/** The saved parts on top of each other, against the framed area of the original file, as Chromium decodes both. */
async function compare(files: string[]): Promise<Compared> {
  const b64 = (f: string) => readFileSync(f).toString('base64');
  return L.page.evaluate(
    async ({ original, layers, f }) => {
      const pixels = async (list: string[], x: number, y: number) => {
        const c = document.createElement('canvas');
        c.width = f.width;
        c.height = f.height;
        const g = c.getContext('2d', { willReadFrequently: true })!;
        let size: [number, number] = [0, 0];
        for (const b of list) {
          const bmp = await createImageBitmap(new Blob([Uint8Array.from(atob(b), (ch) => ch.charCodeAt(0))], { type: 'image/png' }));
          size = [bmp.width, bmp.height];
          g.drawImage(bmp, -x, -y);
        }
        return { size, d: g.getImageData(0, 0, f.width, f.height).data };
      };
      const a = await pixels([original], f.x, f.y);
      const b = await pixels(layers, 0, 0);
      const out = { size: b.size, opaque: { count: 0, worst: 0, uncovered: 0 }, soft: { count: 0, changed: 0, worst: 0 }, spilled: 0 };
      for (let i = 0; i < a.d.length; i += 4) {
        const diff = Math.max(...[0, 1, 2, 3].map((k) => Math.abs(a.d[i + k]! - b.d[i + k]!)));
        const alpha = a.d[i + 3]!;
        if (alpha === 255) {
          out.opaque.count++;
          out.opaque.worst = Math.max(out.opaque.worst, diff);
          if (b.d[i + 3]! < 255) out.opaque.uncovered++;
        } else if (alpha > 0) {
          out.soft.count++;
          if (diff > 0) out.soft.changed++;
          out.soft.worst = Math.max(out.soft.worst, diff);
        } else if (b.d[i + 3]! > 0) out.spilled++;
      }
      return out;
    },
    { original: b64(drawingFile), layers: files.map(b64), f: FRAME },
  );
}
const partFiles = (d = readDoc()) => kim(d).rig!.drawOrder.map((id) => path.join(path.dirname(projectFile), d.entities.assets[kim(d).rig!.parts[id]!.assetId!]!.path));
const openTab = async (tab: string) => L.page.getByRole('tab', { name: tab, exact: true }).click();
let originalHash = '';

beforeAll(async () => {
  for (const d of [userData, projectsDir, ...(shots ? [shots] : [])]) mkdirSync(d, { recursive: true });
  writeFileSync(drawingFile, figure);
  originalHash = hash(drawingFile);
  L = await launch({ userData });
  const { page, app } = L;
  page.setDefaultTimeout(8_000);
  await stubDialogs(app, { folder: projectsDir, files: [drawingFile] });
  await button('New Project').click();
  await page.getByRole('textbox', { name: /Project name/ }).fill('Cut out');
  await button('Browse').click();
  await page.getByText('projects', { exact: true }).waitFor();
  await button('Create project').click();
  await page.getByRole('heading', { level: 1, name: 'Editor' }).waitFor();
  await button('Import').click();
  await page.getByText('Imported 1 image').waitFor();
  await page.goto(page.url().replace(/#.*$/, '#/characters'));
  await button('New').click();
  const dialog = page.getByRole('dialog', { name: 'New character' });
  await dialog.getByRole('button', { name: 'kim.png' }).click();
  await dialog.getByRole('button', { name: 'Create character' }).click();
  await page.getByRole('heading', { level: 1, name: 'kim' }).waitFor();
  await saveProject();
});
afterAll(async () => {
  await L?.exit();
  removeDir(root);
});

describe('one drawing becomes a rigged character', () => {
  it('frames the figure, cuts it, and undoes inside the tool (CHAR-10 AC3)', async () => {
    const { page } = L;
    await openTab('Cut out');
    await page.getByRole('heading', { name: 'Frame', exact: true }).waitFor();
    const value = (n: string) => page.getByRole('spinbutton', { name: n, exact: true }).inputValue().then(Number);
    expect([await value('X'), await value('Y'), await value('W'), await value('H')]).toEqual([FRAME.x, FRAME.y, FRAME.width, FRAME.height]);
    await shot('1-frame');
    await button('Next: Cut').click();
    await cut('Head', around(45, -5, 90, 85));
    await cut('Left arm', around(140, 85, 45, 170));
    await cut('Right arm', around(-5, 85, 45, 170));
    expect(await parts()).toEqual(['Right arm', 'Left arm', 'Head', 'Body']);
    // One stroke is one step, however long; erase and restore change only the chosen part.
    await pickPart('Left arm');
    await button('Erase').click();
    await drag([[160, 100], [160, 200]]);
    await button(/^Undo Erase/).waitFor();
    await undo();
    await button(/^Redo Erase/).waitFor();
    await undo(); // the last name
    await undo(); // the last cut
    expect(await parts()).toEqual(['Left arm', 'Head', 'Body']);
    for (let i = 0; i < 2; i++) await page.keyboard.press(`${MOD}+Shift+z`);
    await expect.poll(parts).toEqual(['Right arm', 'Left arm', 'Head', 'Body']);
    await shot('2-cut');
  });

  it('a pose moves the arms and changes nothing in the project (CHAR-11 AC4)', async () => {
    const { page } = L;
    const before = readFileSync(projectFile);
    await step('Joints');
    for (const [name, x, y] of [['Head', 90, 78], ['Left arm', 158, 100], ['Right arm', 22, 100]] as const) {
      await pickPart(name).catch(() => page.getByRole('list', { name: 'Parts' }).getByRole('button', { name: new RegExp(`^${name}`) }).click());
      const [p] = await onScreen([[x, y]]);
      await page.mouse.click(...p!);
      expect(await page.getByRole('list', { name: 'Parts' }).locator('[aria-current]').innerText()).toBe(name);
      const at = (axis: 'X' | 'Y') => page.getByRole('spinbutton', { name: axis, exact: true }).inputValue().then(Number);
      expect(Math.abs((await at('X')) - x)).toBeLessThanOrEqual(1);
      expect(Math.abs((await at('Y')) - y)).toBeLessThanOrEqual(1);
    }
    await shot('3-joints');
    await step('Try a pose');
    const status = await page.getByTestId('cut-status').innerText();
    const arm = page.locator('[data-pose-part]').nth(2);
    const rest = (await arm.evaluate((e) => e.style.transform));
    await button('Arms up').click();
    await expect.poll(() => arm.evaluate((e) => e.style.transform)).not.toBe(rest);
    await shot('4-pose');
    expect(await page.getByTestId('cut-status').innerText()).toBe(status);
    expect(await page.locator('[data-save-state="saved"]').count()).toBe(1);
    expect(readFileSync(projectFile).equals(before)).toBe(true);
  });

  it('asks before leaving with unapplied work (AC6)', async () => {
    await openTab('Overview');
    const dialog = L.page.getByRole('dialog', { name: 'Leave Cut out?' });
    await dialog.waitFor();
    await L.page.keyboard.press('Escape');
    await dialog.waitFor({ state: 'hidden' });
    expect(L.page.url()).toContain('/cutout');
  });

  it('Apply is one project undo step; the parts rebuild the drawing exactly, and the original is untouched (AC1, AC2, AC3)', async () => {
    const { page } = L;
    await button('Apply').click();
    await page.getByText('No changes to apply.').waitFor();
    await undo();
    await page.getByRole('heading', { name: 'Frame', exact: true }).waitFor(); // back to one image, in one step
    await page.keyboard.press(`${MOD}+Shift+z`);
    await page.getByRole('heading', { name: 'Try a pose' }).waitFor(); // the step stays
    await step('Cut');
    await expect.poll(parts).toEqual(['Right arm', 'Left arm', 'Head', 'Body']);
    await saveProject();
    const d = readDoc();
    expect(partOf('Left arm', d)).toMatchObject({ parentId: partOf('Body', d).id });
    const pivots = JSON.stringify(Object.values(kim(d).rig!.parts).map((p) => [p.name, p.pivot]));
    expect(Math.abs(partOf('Left arm', d).pivot.x - 158) + Math.abs(partOf('Left arm', d).pivot.y - 100), pivots).toBeLessThanOrEqual(2);
    const r = await compare(partFiles(d));
    console.log(`assembled parts against the drawing: ${JSON.stringify(r)}`);
    expect(r.size).toEqual([FRAME.width, FRAME.height]);
    expect(r.opaque.count).toBeGreaterThan(30_000);
    expect(r.opaque.worst).toBeLessThanOrEqual(1);
    expect(r.opaque.uncovered).toBe(0);
    expect(r.spilled).toBe(0);
    expect(hash(drawingFile)).toBe(originalHash);
    const copies = readdirSync(path.join(path.dirname(projectFile), 'assets', 'images')).map((f) => hash(path.join(path.dirname(projectFile), 'assets', 'images', f)));
    expect(copies).toContain(originalHash);
  });
});

describe('after save and reopen', () => {
  it('parts are erased and restored again; IDs and animation keys stay (AC4, AC5)', async () => {
    await L.exit();
    // A scene layer with keys on the left arm, written with the editor's own commands.
    const d = readDoc() as Draft<ProjectDocument>;
    const c = kim(d);
    const arm = partOf('Left arm', d);
    let n = 0;
    addCharacterLayer({ id: 'Kim', clipId: 'C_Kim', character: c, size: FRAME, span: { start: 0, duration: secondsToTicks(2) } })(d);
    writePartProps('Kim', arm.id, { rotation: 0 }, 0, () => `k${n++}`)(d);
    writePartProps('Kim', arm.id, { rotation: 40 }, secondsToTicks(1), () => `k${n++}`)(d);
    writeFileSync(projectFile, JSON.stringify(d, null, 2));
    const keys = JSON.stringify(readDoc().entities.layers.Kim!.anim);
    expect(keys).toContain(arm.id);
    expect(n).toBeGreaterThan(1);
    const ids = Object.keys(c.rig!.parts);
    const armFile = d.entities.assets[arm.assetId!]!.path;
    const bodyAsset = partOf('Body', d).assetId;

    L = await launch({ userData });
    const { page } = L;
    page.setDefaultTimeout(8_000);
    await button('Open Cut out').click();
    await page.getByRole('heading', { level: 1, name: 'Editor' }).waitFor();
    await page.goto(page.url().replace(/#.*$/, `#/characters/${c.id}/cutout`));
    await expect.poll(parts).toEqual(['Right arm', 'Left arm', 'Head', 'Body']);
    await pickPart('Left arm');
    await button('Erase').click();
    await drag([[160, 100], [160, 200]]);
    await button('Apply').click();
    await page.getByText('No changes to apply.').waitFor();
    await saveProject();
    const erased = readDoc();
    expect(Object.keys(kim(erased).rig!.parts)).toEqual(ids);
    expect(JSON.stringify(erased.entities.layers.Kim!.anim)).toBe(keys);
    // Only the changed part got a new file.
    expect(erased.entities.assets[partOf('Left arm', erased).assetId!]!.path).not.toBe(armFile);
    expect(partOf('Body', erased).assetId).toBe(bodyAsset);
    expect((await compare(partFiles(erased))).opaque.uncovered).toBeGreaterThan(1000);

    await pickPart('Left arm');
    await button('Restore').click();
    await drag([[160, 95], [160, 205]]);
    await drag([[150, 95], [150, 205]]);
    await button('Apply').click();
    await page.getByText('No changes to apply.').waitFor();
    await saveProject();
    const back = await compare(partFiles());
    expect(back.opaque).toMatchObject({ uncovered: 0 });
    expect(back.opaque.worst).toBeLessThanOrEqual(1);
    expect(hash(drawingFile)).toBe(originalHash);
  });
});
