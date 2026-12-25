// DEV-231 in the built app (PROJ-07, PROJ-08), through the UI only: a scene is saved as a template and shown in the
// Library with a picture drawn by the app's own renderer, the project's files stay as they were, and a deleted template
// can be brought back. As in projectDelete.e2e, the test cannot look into the system Trash.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { launch, removeDir, stubDialogs, tempDir, type Launched } from './helpers';
import { createProject, until } from './support/ui';
import { png } from '../test/support/images';
import { parseTemplate } from '../src/shared/schema';

const root = tempDir('ms-e2e-templates-');
const projectsDir = path.join(root, 'projects');
const libraryDir = path.join(root, 'library');
const sky = path.join(root, 'sky.png');
const MOD = process.platform === 'darwin' ? 'Meta' : 'Control';
let L: Launched;

const button = (name: string) => L.page.getByRole('button', { name, exact: true });
const saved = () => (existsSync(path.join(libraryDir, 'templates')) ? readdirSync(path.join(libraryDir, 'templates')) : []);
const goTo = (hash: string) => L.page.goto(L.page.url().replace(/#.*$/, hash));
/** Every file of the project with its content, to see that nothing touched it. */
const filesOf = (dir: string): Record<string, string> =>
  Object.fromEntries(
    readdirSync(dir, { recursive: true })
      .map((f) => String(f))
      .filter((f) => statSync(path.join(dir, f)).isFile())
      .sort()
      .map((f) => [f, readFileSync(path.join(dir, f)).toString('base64')]),
  );

beforeAll(async () => {
  for (const d of [projectsDir, libraryDir]) mkdirSync(d, { recursive: true });
  writeFileSync(sky, png(640, 360, [220, 40, 40, 255]));
  L = await launch();
  L.page.setDefaultTimeout(8_000);
  // Playwright cannot press a button of the system's question, so the answer is always the first one: Move to Trash.
  await L.app.evaluate(({ dialog }) => {
    (dialog as unknown as { showMessageBox: () => Promise<{ response: number }> }).showMessageBox = async () => ({ response: 0 });
  });
});
afterAll(async () => {
  await L?.exit();
  removeDir(root);
});

describe('templates (PROJ-07, PROJ-08)', () => {
  it('opens the Templates tab with no project open, and asks for a folder', async () => {
    const { page, app } = L;
    await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Templates' }).click();
    await page.getByText('Choose a folder for your templates. It can be any folder on this computer.').waitFor();
    await stubDialogs(app, { folder: libraryDir });
    await button('Choose folder…').click();
    await page.getByText('No templates yet').waitFor();
    expect(readdirSync(libraryDir), 'nothing is made before the first save').toEqual([]);
  });

  it('saves the scene from the project menu, with its picture, and leaves the project as it was', async () => {
    const { page, app } = L;
    await goTo('#/home');
    await stubDialogs(app, { folder: projectsDir, files: [sky] });
    await createProject(page, 'Source');
    await button('Import').click();
    await page.getByText('Imported 1 image').waitFor();
    await goTo('#/library');
    await page.getByRole('list', { name: 'Images' }).getByRole('button', { name: /sky\.png/ }).click();
    await button('Add as background').click();
    await page.getByRole('heading', { level: 1, name: 'Editor' }).waitFor();
    await page.keyboard.press(`${MOD}+s`);
    await page.locator('[data-save-state="saved"]').waitFor();
    const project = path.join(projectsDir, 'Source.msproj');
    const before = filesOf(project);

    await button('Project actions').click();
    await page.getByRole('menuitem', { name: 'Save as template…' }).click();
    const dialog = page.getByRole('dialog', { name: 'Save as a template' });
    await dialog.getByText('1 image ·').waitFor();
    await dialog.getByText('sky.png').waitFor();
    await dialog.getByRole('textbox', { name: 'Name', exact: true }).fill('Red sky');
    await dialog.getByRole('button', { name: 'Save template' }).click();
    await page.getByText('Saved to your templates').waitFor({ timeout: 20_000 });

    expect(saved()).toHaveLength(1);
    const dir = path.join(libraryDir, 'templates', saved()[0]!, 'v1');
    expect(Object.keys(filesOf(dir))).toEqual([path.join('media', '001.png'), 'template.json', 'thumb.png']);
    expect(parseTemplate(readFileSync(path.join(dir, 'template.json'), 'utf8'))).toMatchObject({ ok: true, template: { name: 'Red sky', kind: 'scene' } });
    expect(filesOf(project)).toEqual(before);
    await page.locator('[data-save-state="saved"]').waitFor();

    await button('Show').click();
    const img = page.locator('[data-template] img');
    await img.waitFor();
    // The card shows it, but the page may not read its pixels: template pictures are served for display only.
    expect(await img.evaluate(async (el: HTMLImageElement) => (await el.decode(), [el.naturalWidth, el.naturalHeight]))).toEqual([512, 288]);
    // So the colours come from the file: the scene's shape, and the sky's colour in the middle.
    const picture = await page.evaluate(async (b64) => {
      const bmp = await createImageBitmap(new Blob([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))], { type: 'image/png' }));
      const g = new OffscreenCanvas(bmp.width, bmp.height).getContext('2d')!;
      g.drawImage(bmp, 0, 0);
      return { size: [bmp.width, bmp.height], middle: [...g.getImageData(bmp.width / 2, bmp.height / 2, 1, 1).data] };
    }, readFileSync(path.join(dir, 'thumb.png')).toString('base64'));
    expect(picture.size).toEqual([512, 288]);
    for (const [i, v] of [220, 40, 40, 255].entries()) expect(Math.abs(picture.middle[i]! - v), `channel ${i}: ${picture.middle}`).toBeLessThanOrEqual(3);
  });

  it('brings a deleted template back with Undo, and takes the folder away when there is no Undo', async () => {
    const { page } = L;
    const folder = path.join(libraryDir, 'templates', saved()[0]!);
    const card = page.locator('[data-template]');
    await button('Delete').click();
    await until(async () => (await card.count()) === 0, 8_000, 'the card goes');
    expect(existsSync(folder), 'the folder stays while it can be undone').toBe(true);
    await button('Undo').click();
    await card.waitFor();
    await card.click();
    await button('Delete').click();
    await until(() => !existsSync(folder), 40_000, 'the folder leaves the library');
    await until(async () => (await card.count()) === 0, 8_000, 'the card stays away');
  }, 70_000);
});
