// DEV-160, the M8 scenario (MVP_SCOPE §4), driven through the real UI with the fixture pack (DEV-002). One ordered file:
// each step needs the project the step before it left. Steps 1 and 2 are here; the rest are added step by step.
// Needs the development FFmpeg's ffprobe (DEC-044) for the audio import; without it the scenario is skipped and says so.
// Values with no threshold are recorded to a results file in a temporary folder, not judged (MVP_SCOPE §4).
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { DEV_TOOLS_WHERE, devTools, launch, removeDir, stubDialogs, tempDir, type Launched } from './helpers';
import { NEW_PROJECT_DEFAULTS, parseProjectText, type ProjectDocument } from '../src/shared/schema';
import { importableFiles, loadPack, packFile } from './support/pack';
import { Recorder } from './support/recorder';
import { createProject } from './support/ui';

const hasProbe = !!(await devTools()).ffprobe;
if (!hasProbe) console.warn(`scenario e2e skipped: ffprobe was not found in ${DEV_TOOLS_WHERE}`);

const pack = loadPack();
const NAME = 'Kafka lesson';
const root = tempDir('ms-e2e-scenario-');
if (!hasProbe) removeDir(root); // the hooks below do not run when every test is skipped
const projectsDir = path.join(root, 'projects');
const projectDir = path.join(projectsDir, `${NAME}.msproj`);
const userData = path.join(root, 'user-data');
const results = new Recorder(path.join(root, 'results', 'scenario.json'));
const requests: string[] = [];
let L: Launched | undefined;

const readProject = (): ProjectDocument => {
  const r = parseProjectText(readFileSync(path.join(projectDir, 'project.json'), 'utf8'));
  if (!r.ok) throw new Error(`project.json is not valid: ${r.reason}`);
  return r.document;
};

/** Starts the app on the scenario's user-data folder, with the file dialogs answering the pack's files. */
async function start() {
  L = await launch({ userData });
  L.page.context().on('request', (r) => requests.push(r.url()));
  await stubDialogs(L.app, { folder: projectsDir, files: [...importableFiles(pack), packFile(pack.unsupported.file)] });
  return L;
}

beforeAll(async () => {
  if (!hasProbe) return;
  mkdirSync(projectsDir, { recursive: true });
  mkdirSync(userData, { recursive: true });
  await start();
});
afterAll(async () => {
  results.write();
  await L?.exit();
  removeDir(root);
});

describe.skipIf(!hasProbe)('the MVP scenario (MVP_SCOPE §4)', () => {
  it('step 1: creates a 1920×1080, 30 fps, 48 kHz project, saved, and lists it after a relaunch (PROJ-01 to PROJ-03)', async () => {
    const { page } = L!;
    await results.time('1', 'create project, wall clock', () => createProject(page, NAME));
    const d = readProject();
    expect(d.project.name).toBe(NAME);
    expect(d.settings).toMatchObject({ width: 1920, height: 1080, fps: 30, sampleRate: 48000 });
    expect(d.settings).toMatchObject({ width: NEW_PROJECT_DEFAULTS.settings.width, fps: NEW_PROJECT_DEFAULTS.settings.fps });
    expect(existsSync(path.join(projectDir, 'project.json'))).toBe(true);
    await page.locator('[data-save-state="saved"]').waitFor();

    // Quit the way a person does, relaunch, and find the project in Recent projects.
    await L!.app.close();
    await start();
    await L!.page.getByRole('button', { name: `Open ${NAME}` }).waitFor();
    await L!.page.getByRole('button', { name: `Open ${NAME}` }).click();
    await L!.page.getByRole('heading', { level: 1, name: 'Editor' }).waitFor();
  });

  it('step 2: imports the pack, copies it under assets/, and refuses the unsupported file by name (ASSET-01, ASSET-02)', async () => {
    const { page } = L!;
    const importable = importableFiles(pack);
    await page.getByRole('button', { name: 'Import', exact: true }).click();
    await page.getByText(`Imported ${importable.length} of ${importable.length + 1}`).waitFor();
    await page.getByText(new RegExp(`${pack.unsupported.file}: `)).waitFor();

    // Thumbnails or durations: images draw, audio rows show a length.
    await page.getByRole('button', { name: 'BGs' }).click();
    const thumb = page.getByRole('button', { name: `Add ${pack.background.file} as a background` }).locator('img');
    await thumb.waitFor();
    // The thumbnail is served by ms-media: and decodes at the picture's own width.
    const width = await thumb.evaluate(async (img: HTMLImageElement) => {
      await img.decode().catch(() => undefined);
      return img.naturalWidth;
    });
    expect(width).toBe(pack.background.width);
    await page.getByRole('button', { name: 'Audio', exact: true }).click();
    const rows = page.getByRole('list', { name: 'Audio' }).locator('[data-audio-asset]');
    await expect(rows.count()).resolves.toBe(pack.audio.length);
    for (const a of pack.audio) await expect(rows.filter({ hasText: a.file }).innerText()).resolves.toContain(`0:0${a.seconds}`);

    await page.keyboard.press('Control+s');
    await page.locator('[data-save-state="saved"]').waitFor();
    const d = readProject();
    const assets = Object.values(d.entities.assets);
    expect(assets).toHaveLength(importable.length);
    // The copies are stored under their own ids; the asset names are the pack's file names.
    expect(assets.map((a) => a.name).sort()).toEqual(importable.map((f) => path.basename(f)).sort());
    expect(assets.some((a) => a.name === pack.unsupported.file)).toBe(false);
    for (const a of assets) {
      expect(a.storage).toBe('copied');
      expect(a.path.startsWith('assets/'), a.path).toBe(true);
      expect(existsSync(path.join(projectDir, a.path)), a.path).toBe(true);
    }
    for (const a of pack.audio) {
      const got = assets.find((x) => x.name === a.file)!;
      expect(got.audio).toMatchObject({ sampleRate: a.sampleRate, channels: a.channels });
    }
    results.measure('2', 'files imported', assets.length);
  });

  it('made no request outside the app', () => {
    const outside = requests.filter((u) => !/^(app|ms-media|devtools|data|blob):/.test(u));
    expect(outside).toEqual([]);
  });
});
