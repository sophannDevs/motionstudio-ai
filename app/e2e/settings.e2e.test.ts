// DEV-059 end to end in the built app (SYS-05 AC1, REQ-10): a rebound shortcut is kept in the app data folder's
// settings.json and never in project.json, survives a restart, and Reset restores the default. The tests in this
// file run in order and share one user-data folder and one project.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import type { Page } from 'playwright';
import { launch, removeDir, stubDialogs, tempDir, type Launched } from './helpers';

const root = tempDir('ms-e2e-settings-');
const userData = path.join(root, 'user-data');
const projectsDir = path.join(root, 'projects');
const projectJson = path.join(projectsDir, 'Keys film.msproj', 'project.json');
const settingsJson = path.join(userData, 'settings.json');
const SPLIT = 'Split clip at playhead';

/** Polls a file check; a read that meets the atomic rename (EPERM on Windows) counts as not yet. */
async function until(check: () => boolean, ms: number) {
  const deadline = Date.now() + ms;
  const tryCheck = () => {
    try {
      return check();
    } catch {
      return false;
    }
  };
  while (!tryCheck()) {
    if (Date.now() > deadline) throw new Error(`condition not met within ${ms} ms`);
    await new Promise((r) => setTimeout(r, 100));
  }
}
const readSettings = () => JSON.parse(readFileSync(settingsJson, 'utf8')) as { format: string; schemaVersion: number; shortcuts: Record<string, string[]> };
const splitRow = (page: Page) => page.locator('[data-action="timeline.split"]');

/**
 * Opens Settings from the app sidebar. The editor has no way there of its own yet (the design's gear and Ctrl+,
 * come with DEV-057), so from the editor it goes through the Asset Library.
 */
async function openSettings(page: Page, fromEditor = false) {
  if (fromEditor) {
    await page.getByRole('link', { name: 'Asset Library' }).click();
    await page.getByRole('heading', { level: 1, name: 'Library' }).waitFor();
  }
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Settings' }).click();
  await page.getByRole('table', { name: 'Keyboard shortcuts' }).waitFor();
}

let L: Launched | undefined;
beforeAll(() => {
  mkdirSync(userData, { recursive: true });
  mkdirSync(projectsDir, { recursive: true });
});
afterAll(async () => {
  await L?.exit().catch(() => undefined);
  removeDir(root);
});

describe('settings in the desktop app', () => {
  it('rebinds Split to Ctrl+B in settings.json, and saving the project keeps bindings out of project.json', async () => {
    L = await launch({ userData });
    await stubDialogs(L.app, { folder: projectsDir });
    const { page } = L;
    expect(existsSync(settingsJson)).toBe(false); // nothing is written until something changes

    await page.getByRole('button', { name: 'New Project', exact: true }).click();
    await page.getByRole('textbox', { name: /Project name/ }).fill('Keys film');
    await page.getByRole('button', { name: 'Browse', exact: true }).click();
    await page.getByText('projects', { exact: true }).waitFor();
    await page.getByRole('button', { name: 'Create project' }).click();
    await page.getByRole('heading', { level: 1, name: 'Editor' }).waitFor();

    await openSettings(page, true);
    expect(await page.locator('[data-save]').textContent()).toBe('Changes save automatically');
    await page.getByRole('button', { name: `Change shortcut for ${SPLIT}` }).click();
    await page.getByRole('button', { name: new RegExp(`^Recording new shortcut for ${SPLIT}`) }).waitFor();
    await page.keyboard.press('Control+b');
    await splitRow(page).getByText('Custom').waitFor();
    await splitRow(page).getByText('Control plus B').waitFor();
    await page.locator('[data-save="saved"]').waitFor();
    await until(() => existsSync(settingsJson), 5000);
    expect(readSettings()).toMatchObject({ format: 'motionstudio.settings', schemaVersion: 1, shortcuts: { 'timeline.split': ['Mod+KeyB'] } });

    // Back in the editor, a change and Ctrl+S write project.json, which holds no shortcut.
    await page.getByRole('button', { name: 'Open editor' }).click();
    await page.getByRole('heading', { level: 1, name: 'Editor' }).waitFor();
    await page.getByRole('navigation', { name: 'Editor panels' }).getByRole('button', { name: 'Text', exact: true }).click();
    await page.getByRole('button', { name: 'Add title text' }).click();
    await page.locator('[data-save-state="unsaved"]').waitFor();
    const before = readFileSync(projectJson, 'utf8');
    await page.keyboard.press('Control+s');
    await page.locator('[data-save-state="saved"]').waitFor();
    const text = readFileSync(projectJson, 'utf8');
    expect(text).not.toBe(before);
    expect(text).not.toMatch(/Mod\+KeyB|timeline\.split|"shortcuts"|keyBindings/);
  });

  it('keeps the binding after a restart, and Reset restores S', async () => {
    await L!.close();
    L = await launch({ userData });
    const { page } = L;
    await openSettings(page);
    await splitRow(page).getByText('Custom').waitFor();
    await splitRow(page).getByText('Control plus B').waitFor();

    await page.getByRole('button', { name: `Reset ${SPLIT} to S` }).click();
    await page.getByText(`${SPLIT} reset to S`).waitFor();
    expect(await splitRow(page).getByText('Custom').count()).toBe(0);
    await page.locator('[data-save="saved"]').waitFor();
    await until(() => !('timeline.split' in readSettings().shortcuts), 5000);
    expect(readSettings().shortcuts).toEqual({});
    expect(readFileSync(projectJson, 'utf8')).not.toMatch(/Mod\+KeyB|"shortcuts"/);
  });
});
