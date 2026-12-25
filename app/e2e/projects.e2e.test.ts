// M1 end to end in the built app: create, import, save, quit and reopen (PROJ-01, PROJ-02, PROJ-03,
// ASSET-01), the quit guard (IPC-86), recovery after a forced kill (PROJ-04), and no outbound request (DEV-050).
// The tests in this file run in order and share one user-data folder and one project.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import type { Page } from 'playwright';
import { killApp, launch, removeDir, stubDialogs, tempDir, type Launched } from './helpers';
import { png } from '../test/support/images';
import { parseProjectText } from '../src/shared/schema';

const root = tempDir('ms-e2e-m1-');
const userData = path.join(root, 'user-data');
const projectsDir = path.join(root, 'projects');
const imagesDir = path.join(root, 'images');
const projectDir = path.join(projectsDir, 'E2E film.msproj');
const cat = path.join(imagesDir, 'cat.png');
const broken = path.join(imagesDir, 'broken.png');

/** Every request the page makes, by URL scheme and host (DEV-050). */
const requests: string[] = [];
function record(page: Page) {
  page.on('request', (r) => requests.push(r.url()));
}

const readProject = () => {
  const r = parseProjectText(readFileSync(path.join(projectDir, 'project.json'), 'utf8'));
  if (!r.ok) throw new Error(`project.json is not valid: ${r.reason}`);
  return r.document;
};

const lockFile = path.join(projectDir, '.msproj-lock');
const assetName = () => Object.values(readProject().entities.assets)[0]!.name;

async function until(check: () => boolean | Promise<boolean>, ms: number) {
  const deadline = Date.now() + ms;
  while (!(await check())) {
    if (Date.now() > deadline) throw new Error(`condition not met within ${ms} ms`);
    await new Promise((r) => setTimeout(r, 200));
  }
}
/** The app's open windows. Outside macOS the app quits with its last window, so an app that has exited has none. */
const windowCount = (app: Launched['app']) =>
  app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length).catch(() => 0);
/** Opening or creating a project lands in the editor (M2); these M1 flows continue in the Asset Library. */
async function toLibrary(page: Page) {
  await page.getByRole('heading', { level: 1, name: 'Editor' }).waitFor();
  await page.getByRole('link', { name: 'Asset Library' }).click();
  await page.getByRole('heading', { level: 1, name: 'Library' }).waitFor();
}
async function openFilm(page: Page, wait = true) {
  await page.getByRole('button', { name: 'Open E2E film' }).click();
  if (!wait) return page.getByRole('heading', { level: 1, name: 'Editor' }).waitFor();
  await toLibrary(page);
  await page.locator('[data-save-state="saved"]').waitFor();
}
async function renameFirst(page: Page, to: string) {
  await page.locator('ul[aria-label="Images"] button').first().click();
  const name = page.getByRole('textbox', { name: 'Name', exact: true });
  await name.fill(to);
  await name.press('Enter');
  await page.locator('[data-save-state="unsaved"]').waitFor();
}

let L: Launched | undefined;
async function start(env: Record<string, string> = {}) {
  L = await launch({ userData, env });
  record(L.page);
  await stubDialogs(L.app, { folder: projectsDir, files: [cat, broken] });
  return L;
}

beforeAll(() => {
  mkdirSync(userData, { recursive: true });
  mkdirSync(projectsDir, { recursive: true });
  mkdirSync(imagesDir, { recursive: true });
  writeFileSync(cat, png(64, 32, [200, 120, 40, 128]));
  writeFileSync(broken, Buffer.from('not an image'));
});
afterAll(async () => {
  await L?.app.close().catch(() => undefined);
  removeDir(root);
});

describe('projects and assets in the desktop app', () => {
  it('creates a project, imports images with a per-file summary, and saves', async () => {
    const { page } = await start();
    await page.getByRole('button', { name: 'New Project', exact: true }).click();
    await page.getByRole('textbox', { name: /Project name/ }).fill('E2E film');
    await page.getByRole('button', { name: 'Browse', exact: true }).click();
    await page.getByText('projects', { exact: true }).waitFor();
    await page.getByRole('button', { name: 'Create project' }).click();
    await toLibrary(page);
    expect(existsSync(path.join(projectDir, 'project.json'))).toBe(true);
    expect(readProject().project.name).toBe('E2E film');

    await page.getByRole('button', { name: 'Browse…' }).click();
    await page.getByText('cat.png', { exact: true }).first().waitFor();
    await page.getByText('Imported 1 of 2').waitFor();
    await page.getByText(/broken\.png: /).waitFor();
    // The list of refused files stays until it is closed (DEV-240).
    await page.getByRole('dialog', { name: 'Imported 1 of 2' }).getByRole('button', { name: 'Close' }).last().click();
    // The thumbnail is served by ms-media: and decodes.
    const width = await page.locator('ul[aria-label="Images"] img').first().evaluate(async (img: HTMLImageElement) => {
      await img.decode().catch(() => undefined);
      return img.naturalWidth;
    });
    expect(width).toBe(64);
    await page.locator('[data-save-state="unsaved"]').waitFor();

    await page.keyboard.press('ControlOrMeta+s');
    await page.locator('[data-save-state="saved"]').waitFor();
    const assets = Object.values(readProject().entities.assets);
    expect(assets.map((a) => [a.name, a.storage, a.image])).toEqual([['cat.png', 'copied', { width: 64, height: 32, hasAlpha: true }]]);
    expect(existsSync(path.join(projectDir, assets[0]!.path))).toBe(true);
  });

  it('quits cleanly when saved, and lists and reopens the project after a relaunch', async () => {
    await L!.app.close();
    const { page } = await start();
    await page.getByRole('button', { name: 'Open E2E film' }).click();
    await toLibrary(page);
    await page.getByText('cat.png', { exact: true }).first().waitFor();
    await page.locator('[data-save-state="saved"]').waitFor();
  });

  it('asks before closing a window with unsaved changes: Cancel keeps it open, Save saves and closes', async () => {
    const { page, app } = L!;
    await page.locator('ul[aria-label="Images"] button').first().click();
    const name = page.getByRole('textbox', { name: 'Name', exact: true });
    await name.fill('Hero cat');
    await name.press('Enter');
    await page.locator('[data-save-state="unsaved"]').waitFor();

    await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.close());
    await page.getByRole('heading', { name: 'Save changes before closing?' }).waitFor();
    await page.getByRole('button', { name: 'Cancel' }).click();
    await page.waitForTimeout(300);
    expect(await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length)).toBe(1);
    expect(assetName()).toBe('cat.png');

    await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.close());
    await page.getByRole('heading', { name: 'Save changes before closing?' }).waitFor();
    const closed = page.waitForEvent('close');
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await closed;
    expect(assetName()).toBe('Hero cat');
    await app.close();
  });

  it('keeps unsaved changes in a recovery snapshot and offers them after a forced kill', async () => {
    const { page, app } = await start({ MS_AUTOSAVE_SECONDS: '5' });
    await openFilm(page);
    const edited = Date.now();
    await renameFirst(page, 'Recovered cat');
    // The app writes snapshot.json, then meta.json, and offers recovery only when meta.json is there. A kill
    // between the two writes would leave nothing to offer, so the test waits for the second.
    const meta = path.join(userData, 'recovery', readProject().project.id, 'meta.json');
    await until(() => existsSync(meta), 15_000);
    // PROJ-04 AC2: the copy is at most one autosave interval (5 s here) behind the edit, plus timing slack.
    expect(Date.now() - edited).toBeLessThan(5_000 + 3_000);

    await killApp(app);
    expect(existsSync(lockFile)).toBe(true); // left behind by the kill

    const again = await start();
    await openFilm(again.page, false); // a stale lock from a dead process does not block opening
    await again.page.getByRole('heading', { name: 'Recover unsaved changes?' }).waitFor();
    await again.page.getByRole('button', { name: 'Recover' }).click();
    await toLibrary(again.page);
    await again.page.getByText('Recovered cat', { exact: true }).first().waitFor();
    await again.page.locator('[data-save-state="unsaved"]').waitFor();
    expect(assetName()).toBe('Hero cat'); // the project file itself is untouched
  });

  it("Don't save closes the window, writes nothing and drops the recovery snapshot", async () => {
    const { page, app } = L!;
    const before = readFileSync(path.join(projectDir, 'project.json'), 'utf8');
    await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.close());
    await page.getByRole('heading', { name: 'Save changes before closing?' }).waitFor();
    const closed = page.waitForEvent('close');
    await page.getByRole('button', { name: "Don't save" }).click();
    await closed;
    expect(readFileSync(path.join(projectDir, 'project.json'), 'utf8')).toBe(before);
    await until(() => !existsSync(lockFile), 5000);
    expect(existsSync(path.join(userData, 'recovery', readProject().project.id, 'snapshot.json'))).toBe(false);
    await app.close();
  });

  it('a crashed page cannot keep the window open, and the project is released', async () => {
    const { page, app } = await start();
    await openFilm(page);
    await renameFirst(page, 'Crash cat');
    await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.webContents.forcefullyCrashRenderer());
    await until(() => !existsSync(lockFile), 10_000);
    await new Promise((r) => setTimeout(r, 1000)); // let the reload finish
    await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.close());
    await until(async () => (await windowCount(app)) === 0, 20_000);
    expect(assetName()).toBe('Hero cat');
    await app.close();
  });

  it('a hung page cannot keep the window open: main closes it after its check fails', async () => {
    const { page, app } = await start();
    await openFilm(page);
    await renameFirst(page, 'Hung cat');
    await app.evaluate(({ BrowserWindow }) => void BrowserWindow.getAllWindows()[0]!.webContents.executeJavaScript('for (;;) {}'));
    const t0 = Date.now();
    await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.close());
    await until(async () => (await windowCount(app)) === 0, 30_000);
    expect(Date.now() - t0).toBeGreaterThanOrEqual(10_000);
    await until(() => !existsSync(lockFile), 5000);
    expect(assetName()).toBe('Hero cat');
    expect(readFileSync(path.join(userData, 'logs', 'main.log'), 'utf8')).toContain('renderer did not answer the quit prompt');
    await app.close();
    L = undefined;
  });

  it('made no request outside the app’s own schemes (DEV-050)', () => {
    expect(requests.length).toBeGreaterThan(0);
    const outside = requests.filter((u) => !/^(app|ms-media|data|blob|devtools):/.test(u));
    expect(outside).toEqual([]);
    const log = readFileSync(path.join(userData, 'logs', 'main.log'), 'utf8');
    expect(log).not.toContain('blocked outbound request');
  });
});
