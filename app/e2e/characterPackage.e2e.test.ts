// DEV-213 in the built app (CHAR-13), through the UI only: a rigged cut-out is exported as a folder and imported into
// another project, where the canvas shows the same pixels. Set MS_PKG_SHOTS to a folder to keep screenshots.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { launch, removeDir, stubDialogs, tempDir, type Launched } from './helpers';
import { png } from '../test/support/images';
import { PART_IMAGES } from '../test/support/rig';
import { parseProjectText, type ProjectDocument } from '../src/shared/schema';
import { rigMatrices } from '../src/shared/evaluator';

const root = tempDir('ms-e2e-package-');
const userData = path.join(root, 'user');
const projectsDir = path.join(root, 'projects');
const mediaDir = path.join(root, 'media');
const outDir = path.join(root, 'out');
const packageDir = path.join(outDir, 'Alex.mscharacter');
const SHOTS = process.env.MS_PKG_SHOTS;
const MOD = process.platform === 'darwin' ? 'Meta' : 'Control';
let L: Launched;

const button = (name: string) => L.page.getByRole('button', { name, exact: true });
const shot = async (name: string) => {
  if (SHOTS) await L.page.screenshot({ path: path.join(SHOTS, `${name}.png`) });
};
const read = (project: string): ProjectDocument => {
  const r = parseProjectText(readFileSync(path.join(projectsDir, `${project}.msproj`, 'project.json'), 'utf8'));
  if (!r.ok) throw new Error(`project.json is not valid: ${r.reason}`);
  return r.document;
};
async function save() {
  await L.page.keyboard.press(`${MOD}+s`);
  await L.page.locator('[data-save-state="saved"]').waitFor();
}
const goTo = (hash: string) => L.page.goto(L.page.url().replace(/#.*$/, hash));
async function newProject(name: string) {
  const { page, app } = L;
  await stubDialogs(app, { folder: projectsDir, files: Object.keys(PART_IMAGES).map((n) => path.join(mediaDir, `${n}.png`)) });
  await button('New Project').click();
  await page.getByRole('textbox', { name: /Project name/ }).fill(name);
  await button('Browse').click();
  await page.getByText('projects', { exact: true }).waitFor();
  await button('Create project').click();
  await page.getByRole('heading', { level: 1, name: 'Editor' }).waitFor();
}
/** Adds the shown character to the scene and returns a picture of the canvas, once the messages have gone. */
async function onCanvas(): Promise<string> {
  const { page } = L;
  await button('Add to scene').click();
  await page.getByRole('heading', { level: 1, name: 'Editor' }).waitFor();
  await page.getByRole('region', { name: 'Timeline' }).getByText('Alex').first().waitFor();
  await page.waitForTimeout(6_000);
  return (await page.getByTestId('stage-canvas').screenshot()).toString('base64');
}
/** How two canvas pictures differ, and how much of the first is not its corner's colour. */
const compare = (a: string, b: string) =>
  L.page.evaluate(
    async ([x, y]) => {
      const pixels = async (b64: string) => {
        const bmp = await createImageBitmap(new Blob([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))], { type: 'image/png' }));
        const c = new OffscreenCanvas(bmp.width, bmp.height);
        const g = c.getContext('2d')!;
        g.drawImage(bmp, 0, 0);
        return { size: [bmp.width, bmp.height], d: g.getImageData(0, 0, bmp.width, bmp.height).data };
      };
      const p = await pixels(x!);
      const q = await pixels(y!);
      let different = 0;
      let drawn = 0;
      for (let i = 0; i < p.d.length; i += 4) {
        if ([0, 1, 2].some((k) => p.d[i + k] !== q.d[i + k])) different++;
        if ([0, 1, 2].some((k) => Math.abs(p.d[i + k]! - p.d[k]!) > 30)) drawn++;
      }
      return { sizes: [p.size, q.size], different, drawn };
    },
    [a, b],
  );
/** A character as it looks at rest: its parts back to front, with the image each one shows. */
function look(doc: ProjectDocument, name: string) {
  const c = Object.values(doc.entities.characters).find((x) => x.name === name)!;
  const sha = (id: string | undefined) => (id === undefined ? undefined : doc.entities.assets[id]!.sha256);
  const at = rigMatrices(c.rig!, undefined, 0);
  return c.rig!.drawOrder.map((id) => {
    const p = c.rig!.parts[id]!;
    const set = p.swapSetId ? c.rig!.swapSets[p.swapSetId]! : undefined;
    return { name: p.name, matrix: at.get(id), limits: p.rotationLimits, image: sha(p.assetId), set: set?.variants.map((v) => [v.name, v.mouthShape, sha(v.assetId)]) };
  });
}

let original = '';

beforeAll(async () => {
  for (const d of [userData, projectsDir, mediaDir, outDir, ...(SHOTS ? [SHOTS] : [])]) mkdirSync(d, { recursive: true });
  for (const [name, img] of Object.entries(PART_IMAGES)) writeFileSync(path.join(mediaDir, `${name}.png`), png(img.w, img.h, [...img.rgb, 255] as [number, number, number, number]));
  L = await launch({ userData });
  L.page.setDefaultTimeout(8_000);
});
afterAll(async () => {
  await L?.exit();
  removeDir(root);
});

describe('a character goes to another project as a folder (CHAR-13)', () => {
  it('exports a rigged cut-out from the Overview', async () => {
    const { page, app } = L;
    await newProject('Source');
    await button('Import').click();
    await page.getByText(`Imported ${Object.keys(PART_IMAGES).length} images`).waitFor();
    await goTo('#/characters');
    await button('New').click();
    const dialog = page.getByRole('dialog', { name: 'New character' });
    await dialog.getByRole('button', { name: 'torso.png' }).click();
    await dialog.getByRole('button', { name: 'Create character' }).click();
    await page.getByRole('heading', { level: 1, name: 'torso' }).waitFor();
    await page.getByRole('textbox', { name: 'Name' }).fill('Alex');
    await page.getByRole('textbox', { name: 'Name' }).press('Enter');
    await page.getByRole('tab', { name: 'Body parts' }).click();
    await button('Add parts…').click();
    const add = page.getByRole('dialog', { name: 'Add parts to Alex' });
    for (const n of ['head', 'arm']) await add.getByRole('button', { name: `${n}.png` }).click();
    await add.getByRole('button', { name: 'Add parts (2)' }).click();
    await page.getByRole('tab', { name: 'Rigging' }).click();
    await page.getByRole('list', { name: 'Parts' }).getByRole('button', { name: 'arm' }).click();
    await page.getByRole('checkbox', { name: 'Limit how far it turns' }).check();
    await page.getByRole('tab', { name: 'Expressions' }).click();
    await page.getByRole('region', { name: 'Mouth shapes' }).getByRole('button', { name: 'New mouth set…' }).click();
    const sets = page.getByRole('dialog', { name: 'New mouth shapes set' });
    await sets.getByRole('button', { name: 'mouthRest.png' }).click();
    await sets.getByRole('button', { name: 'mouthOpen.png' }).click();
    await sets.getByRole('button', { name: 'Create set (2)' }).click();
    await page.getByRole('list', { name: 'Mouth shapes' }).getByText('Rest', { exact: true }).waitFor();
    await save();

    await page.getByRole('tab', { name: 'Overview' }).click();
    await stubDialogs(app, { folder: outDir });
    await button('Export character…').click();
    const out = page.getByRole('dialog', { name: 'Export character' });
    await out.getByText('hidden photo details').waitFor();
    await out.getByRole('textbox', { name: 'Source and rights (optional)' }).fill('Drawn for this test');
    await shot('pkg-export');
    await out.getByRole('button', { name: 'Choose location…' }).click();
    await page.getByText('Saved Alex.mscharacter').waitFor();
    expect(readdirSync(packageDir).sort()).toEqual(['character.json', 'images']);
    original = await onCanvas();
    await save();
  });

  it('imports it into another project, where the canvas shows the same pixels', async () => {
    const { page, app } = L;
    await goTo('#/');
    await newProject('Target');
    await goTo('#/characters');
    await page.getByText('No characters yet').waitFor();
    // The title stays on one line and both header buttons fit inside the cast column.
    expect((await page.getByRole('heading', { level: 2, name: /^Characters/ }).boundingBox())!.height).toBeLessThanOrEqual(28);
    const column = (await page.getByRole('navigation', { name: 'Characters' }).boundingBox())!;
    for (const name of ['Import character…', 'New']) {
      const b = (await button(name).boundingBox())!;
      expect(b.x, name).toBeGreaterThanOrEqual(column.x);
      expect(b.x + b.width, name).toBeLessThanOrEqual(column.x + column.width);
      expect(b.height, `${name} on one line`).toBeLessThanOrEqual(28);
    }
    await stubDialogs(app, { folder: packageDir });
    await button('Import character…').click();
    await page.getByRole('heading', { level: 1, name: 'Alex' }).waitFor();
    const note = page.getByRole('dialog', { name: 'About “Alex”' });
    await note.getByText('Drawn for this test').waitFor();
    await note.getByRole('button', { name: 'OK' }).click();
    await shot('pkg-imported');
    const copy = await onCanvas();
    const r = await compare(original, copy);
    expect(r.sizes[0]).toEqual(r.sizes[1]);
    expect(r.drawn, 'the character is on the canvas').toBeGreaterThan(1_000);
    expect(r.different).toBe(0);
    await save();
    expect(look(read('Target'), 'Alex')).toEqual(look(read('Source'), 'Alex'));
  });

  it('gives a second, separate character the next time, removed by one Undo', async () => {
    const { page, app } = L;
    await goTo('#/characters');
    await stubDialogs(app, { folder: packageDir });
    await button('Import character…').click();
    await page.getByRole('heading', { level: 1, name: 'Alex 2' }).waitFor();
    await page.getByRole('dialog', { name: 'About “Alex 2”' }).getByRole('button', { name: 'OK' }).click();
    const cast = page.getByRole('list', { name: 'Cast' }).getByRole('button');
    expect(await cast.count()).toBe(2);
    await page.keyboard.press(`${MOD}+z`);
    await expect.poll(() => cast.count()).toBe(1);
  });
});
