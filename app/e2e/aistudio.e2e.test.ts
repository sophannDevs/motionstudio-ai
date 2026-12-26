// DEV-202 (STORY-05) in the built app: the sample cast comes through main and the real preload (IPC-25), and a
// script is saved with its speakers. No audio is generated here; the run to MP4 is DEV-203.
import { mkdirSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { parseProjectText, SAMPLE_FILES } from '../src/shared/schema';
import { launch, removeDir, stubDialogs, tempDir, type Launched } from './helpers';
import { auditPage, problems, tokenColours } from './support/audit';

const root = tempDir('ms-aistudio-');
const projects = path.join(root, 'projects');
let L: Launched | undefined;

beforeAll(async () => {
  mkdirSync(projects);
  L = await launch();
  await stubDialogs(L.app, { folder: projects });
});
afterAll(async () => {
  await L?.exit();
  removeDir(root);
});

describe('AI Studio (DEV-202)', () => {
  it('adds the sample cast and saves a script’s scenes and lines', async () => {
    const { page } = L!;
    await page.getByRole('button', { name: 'New Project', exact: true }).click();
    await page.getByRole('textbox', { name: /Project name/ }).fill('Story');
    await page.getByRole('button', { name: 'Browse', exact: true }).click();
    await page.getByText('projects', { exact: true }).waitFor();
    await page.getByRole('button', { name: 'Create project' }).click();
    await page.getByRole('heading', { level: 1, name: 'Editor' }).waitFor();

    await page.goto('app://bundle/index.html#/ai-studio');
    await page.getByRole('heading', { level: 1, name: 'AI Studio' }).waitFor();
    const allowed = tokenColours();
    const failures: string[] = [];
    const audit = async (where: string) => failures.push(...problems(where, await auditPage(page), allowed));
    await audit('ai-studio prompt');
    await page.getByRole('textbox', { name: 'Animation prompt' }).fill('The king waves. A drum appears.');
    await page.getByRole('region', { name: 'What the app understood' }).waitFor();
    await audit('ai-studio prompt with a list');
    await page.getByRole('combobox', { name: 'Style' }).selectOption('paper');
    await audit('ai-studio prompt in Paper puppet');
    await page.getByRole('checkbox', { name: 'Captions' }).uncheck();
    await audit('ai-studio prompt in Paper puppet without captions');
    await page.getByRole('checkbox', { name: 'Captions' }).check();
    await page.getByRole('radio', { name: 'Script' }).check();
    await page.getByRole('button', { name: 'Add sample cast' }).click();
    await page.getByText('Added the sample cast').waitFor();
    await page.getByRole('textbox', { name: 'Script text' }).fill('[Scene: ថ្នាក់រៀន]\nAlex: សួស្តី Mia!\nMia: សួស្តី Alex!');
    await audit('ai-studio content');
    await page.getByRole('button', { name: 'Match characters' }).click();
    await audit('ai-studio mapping');
    await page.getByRole('button', { name: 'Continue to voices' }).click();
    await page.getByRole('heading', { level: 2, name: 'Voices' }).waitFor();
    await audit('ai-studio voices');
    expect(failures).toEqual([]);
    await page.keyboard.press(process.platform === 'darwin' ? 'Meta+s' : 'Control+s');
    await page.locator('[data-save-state="saved"]').waitFor();

    const [folder] = readdirSync(projects);
    const r = parseProjectText(readFileSync(path.join(projects, folder!, 'project.json'), 'utf8'));
    if (!r.ok) throw new Error(r.reason);
    const e = r.document.entities;
    expect(Object.values(e.assets).map((a) => a.name).sort()).toEqual([...SAMPLE_FILES].sort());
    // The saved file orders entities by ID.
    expect(Object.values(e.characters).map((c) => c.name).sort()).toEqual(['Alex', 'Mia']);
    expect(Object.values(e.lines).sort((a, b) => a.index - b.index).map((l) => l.text)).toEqual(['សួស្តី Mia!', 'សួស្តី Alex!']);
  });
});
