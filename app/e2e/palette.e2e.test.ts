// DEV-057 end to end in the built app (SYS-03): Ctrl+K opens the command palette over the editor, an action runs
// from it, and Ctrl+, opens Settings. One user-data folder and one project.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { launch, removeDir, stubDialogs, tempDir, type Launched } from './helpers';

const root = tempDir('ms-e2e-palette-');
const userData = path.join(root, 'user-data');
const projectsDir = path.join(root, 'projects');

let L: Launched | undefined;
beforeAll(() => {
  mkdirSync(userData, { recursive: true });
  mkdirSync(projectsDir, { recursive: true });
});
afterAll(async () => {
  await L?.exit().catch(() => undefined);
  removeDir(root);
});

describe('command palette in the desktop app', () => {
  it('opens with Ctrl+K, runs an action, and Ctrl+, opens Settings', async () => {
    L = await launch({ userData });
    await stubDialogs(L.app, { folder: projectsDir });
    const { page } = L;
    await page.getByRole('button', { name: 'New Project', exact: true }).click();
    await page.getByRole('textbox', { name: /Project name/ }).fill('Palette film');
    await page.getByRole('button', { name: 'Browse', exact: true }).click();
    await page.getByText('projects', { exact: true }).waitFor();
    await page.getByRole('button', { name: 'Create project' }).click();
    await page.getByRole('heading', { level: 1, name: 'Editor' }).waitFor();

    await page.keyboard.press('Control+k');
    const box = page.getByRole('combobox', { name: 'Type a command or screen' });
    await box.waitFor();
    expect(await page.getByRole('option', { name: /Split clip at playhead/ }).count()).toBe(1);
    expect(await page.getByRole('option', { name: /AI Director/i }).count()).toBe(0);
    expect(await page.getByRole('option', { name: /Voice Library/ }).count()).toBe(1); // built in DEV-141

    // Running an action from the palette closes it.
    await box.fill('toggle snapping');
    await page.keyboard.press('Enter');
    await box.waitFor({ state: 'hidden' });

    await page.keyboard.press('Control+,');
    await page.getByRole('table', { name: 'Keyboard shortcuts' }).waitFor();
  });
});
