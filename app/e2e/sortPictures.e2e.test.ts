// DEV-241 in the built app (ASSET-06), through the UI only: pictures brought in by one import are sorted into a new
// character in one step, one undo takes it back, the project on disk is valid and opens again, the Library's filters
// count it, and Replace and Edit… change a picture that the timeline uses without touching its key.
// Screenshots go to MS_SORT_SHOTS when it is set. Note: run this on a computer where the app may open its window.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { launch, removeDir, stubDialogs, tempDir, type Launched } from './helpers';
import { createProject } from './support/ui';
import { png } from '../test/support/images';
import { parseProjectText, type ProjectDocument } from '../src/shared/schema';

const root = tempDir('ms-e2e-sort-');
const userData = path.join(root, 'user');
const projectsDir = path.join(root, 'projects');
const mediaDir = path.join(root, 'media');
const projectFile = path.join(projectsDir, 'Sort.msproj', 'project.json');
const MOD = process.platform === 'darwin' ? 'Meta' : 'Control';
const shots = process.env.MS_SORT_SHOTS;
let L: Launched;

const FILES: Record<string, Buffer> = {
  'alex-stand.png': png(200, 400, [40, 90, 200, 255]),
  'alex-walk.png': png(200, 400, [40, 160, 200, 255]),
  'alex-head.png': png(120, 120, [230, 190, 150, 255]),
  'alex-neutral.png': png(100, 100, [240, 200, 160, 255]),
  'alex-happy.png': png(100, 100, [250, 220, 90, 255]),
  'alex-mouth-rest.png': png(40, 20, [150, 40, 40, 255]),
  'alex-mouth-ai.png': png(40, 20, [90, 10, 10, 255]),
  'IMG_2041.png': png(100, 100, [10, 200, 90, 255]),
};

const button = (name: string | RegExp) => L.page.getByRole('button', { name, ...(typeof name === 'string' ? { exact: true } : {}) });
const goTo = (hash: string) => L.page.goto(L.page.url().replace(/#.*$/, hash));
const shot = async (name: string) => {
  if (shots) await L.page.screenshot({ path: path.join(shots, `${name}.png`) });
};
const dialog = () => L.page.getByRole('dialog', { name: /^Sort \d+ pictures? into a character$/ });
async function save(): Promise<ProjectDocument> {
  await L.page.keyboard.press(`${MOD}+s`);
  await L.page.locator('[data-save-state="saved"]').waitFor();
  const r = parseProjectText(readFileSync(projectFile, 'utf8'));
  if (!r.ok) throw new Error(`project.json is not valid: ${r.reason}`);
  return r.document as ProjectDocument;
}
const cast = (d: ProjectDocument) => Object.values(d.entities.characters);
const imageOf = (d: ProjectDocument, id: string) => d.entities.assets[id]!.name;
/** Set → [name, picture]. */
const sets = (d: ProjectDocument) => Object.fromEntries(Object.values(cast(d)[0]!.rig!.swapSets).map((s) => [s.slot, s.variants.map((v) => [v.name, imageOf(d, v.assetId)])]));

beforeAll(async () => {
  for (const d of [userData, projectsDir, mediaDir, ...(shots ? [shots] : [])]) mkdirSync(d, { recursive: true });
  for (const [n, b] of Object.entries(FILES)) writeFileSync(path.join(mediaDir, n), b);
  L = await launch({ userData });
  L.page.setDefaultTimeout(8_000);
  await stubDialogs(L.app, { folder: projectsDir, files: Object.keys(FILES).map((n) => path.join(mediaDir, n)) });
  await createProject(L.page, 'Sort');
  await goTo('#/library');
  await button('Browse…').click();
  await L.page.getByText(`Imported ${Object.keys(FILES).length} images`).waitFor();
});
afterAll(async () => {
  await L?.exit();
  removeDir(root);
});

describe('sorting pictures into a character', () => {
  it('makes a new character from the pictures just imported, in one step that one undo takes back', async () => {
    const { page } = L;
    // The import has ticked them, so the button is ready.
    await page.getByText(`${Object.keys(FILES).length} selected`).waitFor();
    await button('Sort into a character…').click();
    await expect.poll(() => dialog().getByRole('textbox', { name: 'Name', exact: true }).inputValue()).toBe('Alex');
    expect(await dialog().getByRole('combobox', { name: 'Use of IMG_2041.png' }).inputValue()).toBe('skip');
    await dialog().getByRole('button', { name: 'alex-happy.png' }).click();
    await dialog().getByText('Alex · Happy').waitFor();
    await shot('1-sort');
    await dialog().getByRole('button', { name: 'Add 7 pictures to Alex' }).click();
    await dialog().waitFor({ state: 'hidden' });
    await page.getByText('Added 7 pictures to Alex').waitFor();
    await page.getByText('1 selected').waitFor();

    const doc = await save();
    expect(cast(doc).map((c) => [c.name, c.kind])).toEqual([['Alex', 'cutout']]);
    expect(sets(doc)).toEqual({
      pose: [['Stand', 'alex-stand.png'], ['Walk', 'alex-walk.png']],
      expression: [['Neutral', 'alex-neutral.png'], ['Happy', 'alex-happy.png']],
      mouth: [['Rest', 'alex-mouth-rest.png'], ['AI', 'alex-mouth-ai.png']],
    });
    await page.keyboard.press(`${MOD}+z`);
    expect(cast(await save())).toEqual([]);
    await page.keyboard.press(`${MOD}+Shift+z`);
    expect(await save()).toMatchObject({ entities: { characters: doc.entities.characters } });
  });

  it('the filters count the pictures by use', async () => {
    const nav = L.page.getByRole('navigation', { name: 'Asset categories' });
    expect((await nav.getByRole('button').allInnerTexts()).map((t) => t.replace(/\s+/g, ' '))).toEqual(['All images 8', 'Backgrounds 0', 'Characters 7', 'Objects 0', 'Not used 1', 'All audio 0']);
    await nav.getByRole('button', { name: /^Not used/ }).click();
    expect(await L.page.locator('ul[aria-label="Not used"] img').count()).toBe(1);
    await shot('2-not-used');
    await nav.getByRole('button', { name: /^All images/ }).click();
  });

  it('Replace and Edit… keep the key on the timeline, and the project opens again', async () => {
    const { page } = L;
    const before = await save();
    const alex = cast(before)[0]!;
    await goTo(`#/characters/${alex.id}/overview`);
    await button('Add to scene').click();
    await page.getByRole('heading', { level: 1, name: 'Editor' }).waitFor();
    await page.getByRole('complementary', { name: 'Inspector' }).getByRole('combobox', { name: /· Expressions$/ }).selectOption({ label: 'Happy' });
    const keysOf = (d: ProjectDocument) => Object.values(d.entities.layers).find((l) => l.kind === 'character')!.anim;
    const keyed = keysOf(await save());
    expect(Object.keys(keyed)).toHaveLength(1);

    await goTo('#/library');
    const only = page.getByRole('checkbox', { name: 'Select IMG_2041.png' });
    if (!(await only.isChecked())) await only.click();
    await button('Sort into a character…').click();
    await dialog().getByRole('combobox', { name: 'Character' }).selectOption({ label: 'Alex' });
    await dialog().getByRole('combobox', { name: 'Use of IMG_2041.png' }).selectOption('expression');
    await dialog().getByRole('combobox', { name: 'Label of IMG_2041.png' }).selectOption('Happy');
    await dialog().getByText('Alex has one:').waitFor();
    await dialog().getByRole('button', { name: 'Add 1 picture to Alex' }).click();
    await dialog().waitFor({ state: 'hidden' });
    await page.getByRole('button', { name: 'Open Alex' }).click();
    await button('Edit Happy').waitFor();
    const replaced = await save();
    expect(sets(replaced).expression).toEqual([['Neutral', 'alex-neutral.png'], ['Happy', 'IMG_2041.png']]);
    expect(keysOf(replaced)).toEqual(keyed);

    await button('Edit Happy').click();
    const edit = page.getByRole('dialog', { name: 'Edit Happy' });
    await edit.getByRole('combobox', { name: 'Label' }).selectOption({ label: 'Surprised' });
    await shot('3-edit');
    await edit.getByRole('button', { name: 'Save' }).click();
    await edit.waitFor({ state: 'hidden' });
    const edited = await save();
    expect(sets(edited).expression).toEqual([['Neutral', 'alex-neutral.png'], ['Surprised', 'IMG_2041.png']]);
    expect(keysOf(edited)).toEqual(keyed);

    await L.exit();
    L = await launch({ userData });
    L.page.setDefaultTimeout(8_000);
    await button('Open Sort').click();
    await L.page.getByRole('heading', { level: 1, name: 'Editor' }).waitFor();
    expect(cast(await save())).toEqual(cast(edited));
  });
});
