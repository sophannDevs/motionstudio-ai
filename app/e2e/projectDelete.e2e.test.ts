// PROJ-02 AC3 in the built desktop app (DEV-161 stage C, Mac): deleting a project moves it to the OS trash and offers
// Undo for 10 s (DQ-07). Uses a throwaway project in a temp folder only. The test cannot read the Trash (macOS
// protects it), so "it is in the Trash" is NOT VERIFIED here: the test shows the folder leaves its place only after
// the Undo window, that Undo before the end keeps it, and the wording of the toast. The call to `shell.trashItem` is
// covered by the service unit test with a fake trash. The Recycle Bin wording on Windows stays open (B-05).
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { existsSync, mkdirSync, readdirSync } from 'node:fs';
import path from 'node:path';
import type { Page } from 'playwright';
import { launch, removeDir, stubDialogs, tempDir, type Launched } from './helpers';
import { createProject, until } from './support/ui';

const root = tempDir('ms-e2e-delete-');
const projectsDir = path.join(root, 'projects');
let L: Launched | undefined;
let projectDir = '';

const trashWord = process.platform === 'win32' ? 'Recycle Bin' : 'Trash';

beforeAll(async () => {
  mkdirSync(projectsDir, { recursive: true });
  L = await launch();
  await stubDialogs(L.app, { folder: projectsDir });
  // Deleting asks main for a native confirmation (src/main/index.ts, "Move to Trash" / "Cancel"). Playwright cannot
  // press a native button, so the box answers "Move to Trash" and records what it was asked.
  await L.app.evaluate(({ dialog }) => {
    const d = dialog as unknown as { showMessageBox: (...a: unknown[]) => Promise<{ response: number }> };
    (globalThis as unknown as { __asked: string[] }).__asked = [];
    d.showMessageBox = async (...args: unknown[]) => {
      const opts = (args.length > 1 ? args[1] : args[0]) as { message?: string; buttons?: string[] };
      (globalThis as unknown as { __asked: string[] }).__asked.push(`${opts.message ?? ''} | ${(opts.buttons ?? []).join(' / ')}`);
      return { response: 0 };
    };
  });
});
afterAll(async () => {
  await L?.exit();
  removeDir(root);
});

// Other test files run their own app windows at the same time; a window that is not in front can lose the focus that
// keeps a menu open. The window is brought to the front right before the menu is used.
const toFront = () => L!.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.focus());
const moveToTrash = async (page: Page) => {
  await toFront();
  await page.getByRole('button', { name: 'Actions for Trash me' }).click();
  await toFront();
  await page.getByRole('menuitem', { name: new RegExp(`^Move to ${trashWord}`) }).click();
};

describe('delete a project (PROJ-02 AC3)', () => {
  it('creates a throwaway project, closes it and returns to Home', async () => {
    const { page } = L!;
    await createProject(page, 'Trash me');
    await page.getByRole('button', { name: 'Project actions' }).click();
    await page.getByRole('menuitem', { name: 'Close project' }).click();
    await page.getByRole('heading', { name: 'Recent projects' }).waitFor();
    const dirs = readdirSync(projectsDir);
    expect(dirs).toHaveLength(1);
    projectDir = path.join(projectsDir, dirs[0]!);
    expect(existsSync(projectDir)).toBe(true);
  });

  it('says it moved the project to the Trash and offers Undo; Undo keeps the folder', async () => {
    const { page } = L!;
    await moveToTrash(page);
    const notice = page.getByRole('region', { name: 'Notifications' });
    await notice.getByText(/moved to the|Delete failed|could not|Close the project/i).first().waitFor({ timeout: 15_000 });
    const asked = await L!.app.evaluate(() => (globalThis as unknown as { __asked: string[] }).__asked);
    expect(asked.at(-1), 'main asked before moving it').toBe(`Move “Trash me” to the ${trashWord}? | Move to Trash / Cancel`);
    const text = (await notice.innerText()).replace(/\s+/g, ' ');
    expect(text, `the Notifications region says: ${text}`).toMatch(new RegExp(`“Trash me” moved to the ${trashWord}`));
    expect(existsSync(projectDir), 'the folder stays during the Undo window').toBe(true);
    await page.getByRole('button', { name: 'Undo' }).click();
    // Past the 10 s window: the folder is still there, because Undo cancelled the move.
    await new Promise((r) => setTimeout(r, 11_500));
    expect(existsSync(projectDir)).toBe(true);
    await page.getByRole('button', { name: 'Actions for Trash me' }).waitFor();
  }, 70_000);

  it('moves the folder out of its place after the Undo window', async () => {
    const { page } = L!;
    await moveToTrash(page);
    expect(existsSync(projectDir)).toBe(true);
    const t0 = Date.now();
    await until(() => !existsSync(projectDir), 40_000, 'the project folder leaves its place');
    console.info(`project delete e2e: the folder left its place ${((Date.now() - t0) / 1000).toFixed(1)} s after the delete`);
    await until(async () => (await page.getByRole('button', { name: 'Actions for Trash me' }).count()) === 0, 10_000, 'the project leaves the list');
  }, 70_000);
});
