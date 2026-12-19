// DEV-141 end to end with the real VoxCPM2 model: import a Khmer script, generate every line, play a take
// through ms-media:, regenerate one line, sync to scenes and save. It needs the local voice environment
// (docs/05-development/VOICE_SETUP.md) and minutes of compute, so it runs only with MS_E2E_VOICE=1.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import path from 'node:path';
import { launch, stubDialogs, tempDir, type Launched } from './helpers';
import { TIMEBASE, parseProjectText } from '../src/shared/schema';
import { probeWav } from '../src/main/assets/wav';

const RUN = process.env['MS_E2E_VOICE'] === '1';
const root = tempDir('ms-e2e-voice-');
const projectsDir = path.join(root, 'projects');
const projectDir = path.join(projectsDir, 'Khmer voice.msproj');
// Narration written for this test.
const SCRIPT = [
  'SCRIPT LINE 1: សួស្តីអ្នកទាំងអស់គ្នា! សូមស្វាគមន៍មកកាន់ឆានែលរបស់យើង។',
  'SCRIPT LINE 2: ថ្ងៃនេះយើងនឹងស្វែងយល់ពីប្រវត្តិសាស្ត្រនៃប្រាសាទអង្គរវត្ត ដែលជានិមិត្តរូបដ៏សំខាន់របស់ប្រទេសកម្ពុជា។',
  'SCRIPT LINE 3: សូមអរគុណសម្រាប់ការទស្សនា។',
].join('\n');

const readProject = () => {
  const r = parseProjectText(readFileSync(path.join(projectDir, 'project.json'), 'utf8'));
  if (!r.ok) throw new Error(`project.json is not valid: ${r.reason}`);
  return r.document;
};

let L: Launched | undefined;
beforeAll(() => mkdirSync(projectsDir, { recursive: true }));
afterAll(async () => {
  // A failed run can leave unsaved work, and the quit guard would then keep the app (and its sidecar) open.
  L?.app.process().kill('SIGKILL');
  await L?.close().catch(() => undefined);
  rmSync(root, { recursive: true, force: true });
});

describe.runIf(RUN)('Khmer voiceover with VoxCPM2 in the desktop app', () => {
  it('imports, generates, plays, regenerates, syncs and saves', { timeout: 30 * 60_000 }, async () => {
    L = await launch();
    const { page, app } = L;
    const consoleErrors: string[] = [];
    page.on('console', (m) => {
      if (m.type() === 'error') consoleErrors.push(m.text());
    });
    await stubDialogs(app, { folder: projectsDir });
    await page.getByRole('button', { name: 'New Project', exact: true }).click();
    await page.getByRole('textbox', { name: /Project name/ }).fill('Khmer voice');
    await page.getByRole('button', { name: 'Browse', exact: true }).click();
    await page.getByText('projects', { exact: true }).waitFor();
    await page.getByRole('button', { name: 'Create project' }).click();
    await page.getByRole('heading', { level: 1, name: 'Editor' }).waitFor();

    // A new project opens in the editor, which has no sidebar: go to Voice Library through the command palette.
    await page.keyboard.press('ControlOrMeta+k');
    const palette = page.getByRole('combobox', { name: 'Type a command or screen' });
    await palette.waitFor();
    await palette.fill('Voice Library');
    await page.keyboard.press('Enter');
    await page.getByRole('heading', { level: 1, name: 'Voiceover' }).waitFor();
    await page.getByRole('textbox', { name: 'Script text' }).fill(SCRIPT);
    await page.getByRole('button', { name: 'Import lines' }).click();
    await page.locator('li[data-line-id]').nth(2).waitFor();
    // The Khmer text arrives unchanged, label removed.
    expect(await page.getByRole('textbox', { name: 'Text of line 2' }).inputValue()).toBe(SCRIPT.split('\n')[1]!.replace('SCRIPT LINE 2: ', ''));

    const t0 = Date.now();
    await page.getByRole('button', { name: /Generate all \(3\)/ }).click();
    await page.getByText('Generating part', { exact: false }).first().waitFor({ timeout: 10 * 60_000 });
    await page.getByText(/Generated 3 lines/).waitFor({ timeout: 25 * 60_000 });
    const wallAll = (Date.now() - t0) / 1000;

    await page.screenshot({ path: path.join(process.env['MS_E2E_VOICE_KEEP'] ?? root, 'after-generate.png') });
    // The Play button starts playback.
    await page.locator('li[data-line-id]').first().getByRole('button', { name: 'Play', exact: true }).click();
    await page.locator('li[data-line-id]').first().getByRole('button', { name: 'Stop', exact: true }).waitFor();

    // Regenerate line 3: a second take is made and chosen.
    await page.locator('li[data-line-id]').nth(2).getByRole('button', { name: 'Regenerate' }).click();
    await page.getByText(/Generated 1 line/).waitFor({ timeout: 10 * 60_000 });
    await page.locator('li[data-line-id]').nth(2).getByRole('button', { name: /Play take 2/ }).waitFor();

    await page.getByRole('button', { name: 'Sync to scenes' }).click();
    await page.getByText(/Placed 3 takes on the Voiceover track/).waitFor();
    await page.keyboard.press('ControlOrMeta+s');
    await page.locator('[data-save-state="saved"]').waitFor();

    const doc = readProject();
    const lines = Object.values(doc.entities.lines).sort((a, b) => a.index - b.index);
    expect(lines).toHaveLength(3);
    expect(doc.order.scenes).toHaveLength(3);
    expect(Object.values(doc.entities.takes)).toHaveLength(4);
    const clips = Object.values(doc.entities.audioClips).sort((a, b) => a.start - b.start);
    expect(clips).toHaveLength(3);
    // Each chosen take loads through ms-media: (CSP media-src) with the duration recorded in the project.
    const loaded = await page.evaluate(async (ids: string[]) => {
      const session = document.querySelector('[data-session]')?.getAttribute('data-session');
      const out: number[] = [];
      for (const id of ids) {
        const a = document.createElement('audio');
        a.preload = 'metadata';
        a.src = `ms-media://${session}/asset/${id}`;
        out.push(await new Promise<number>((res) => {
          a.onloadedmetadata = () => res(a.duration);
          a.onerror = () => res(-1);
        }));
      }
      return out;
    }, lines.map((l) => doc.entities.takes[l.approvedTakeId!]!.audioAssetId));
    lines.forEach((l, i) => expect(Math.abs(loaded[i]! - doc.entities.takes[l.approvedTakeId!]!.duration / TIMEBASE)).toBeLessThan(0.1));
    expect(consoleErrors).toEqual([]);
    const report: unknown[] = [];
    let sceneStart = 0;
    for (const [i, l] of lines.entries()) {
      const take = doc.entities.takes[l.approvedTakeId!]!;
      const asset = doc.entities.assets[take.audioAssetId]!;
      const file = path.join(projectDir, asset.path);
      expect(existsSync(file)).toBe(true);
      const w = probeWav(readFileSync(file));
      expect(w).toMatchObject({ ok: true, sampleRate: 48000, channels: 1 });
      // Each clip sits inside its own scene, in order.
      expect(l.sceneId).toBe(doc.order.scenes[i]);
      const scene = doc.entities.scenes[l.sceneId]!;
      expect(clips[i]!.start).toBeGreaterThanOrEqual(sceneStart);
      expect(clips[i]!.start + clips[i]!.duration).toBeLessThanOrEqual(sceneStart + scene.duration);
      report.push({ line: i + 1, takes: Object.values(doc.entities.takes).filter((t) => t.lineId === l.id).length, chars: l.text.length, seconds: take.duration / TIMEBASE, chunks: take.chunks, device: take.device });
      sceneStart += scene.duration;
    }
    console.log(JSON.stringify({ wallSecondsFirstThreeLines: Math.round(wallAll), lines: report }, null, 1));
    // MS_E2E_VOICE_KEEP=<folder> copies the chosen takes there for a listening review.
    const keep = process.env['MS_E2E_VOICE_KEEP'];
    if (keep) {
      mkdirSync(keep, { recursive: true });
      for (const [i, l] of lines.entries()) copyFileSync(path.join(projectDir, doc.entities.assets[doc.entities.takes[l.approvedTakeId!]!.audioAssetId]!.path), path.join(keep, `line-${i + 1}.wav`));
    }
  });
});
