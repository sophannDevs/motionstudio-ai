// M4 audio end to end in the built app (DEV-071, DEV-091): a WAV is probed with ffprobe and imported (ASSET-02),
// decoded through ms-media: for its waveform, added to the timeline as music (AUDIO-02), played (AUDIO-01) and
// saved. Needs FFmpeg's ffprobe in a development folder (DEC-044); without it the tests are skipped and say so.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { launch, stubDialogs, tempDir, type Launched } from './helpers';
import { wav } from '../test/support/audio';
import { TIMEBASE, parseProjectText, type ProjectDocument } from '../src/shared/schema';

const hasProbe = ['/opt/homebrew/bin/ffprobe', '/usr/local/bin/ffprobe'].some((p) => existsSync(p));
if (!hasProbe) console.warn('audio e2e skipped: ffprobe was not found in /opt/homebrew/bin or /usr/local/bin');

const root = tempDir('ms-e2e-m4a-');
const projectsDir = path.join(root, 'projects');
const mediaDir = path.join(root, 'media');
const projectDir = path.join(projectsDir, 'Sound film.msproj');
const tone = path.join(mediaDir, 'tone.wav');
const requests: string[] = [];
let L: Launched | undefined;

const readProject = (): ProjectDocument => {
  const r = parseProjectText(readFileSync(path.join(projectDir, 'project.json'), 'utf8'));
  if (!r.ok) throw new Error(`project.json is not valid: ${r.reason}`);
  return r.document;
};
async function until(check: () => Promise<boolean>, ms = 10_000) {
  const end = Date.now() + ms;
  while (!(await check())) {
    if (Date.now() > end) throw new Error('condition not met');
    await new Promise((r) => setTimeout(r, 100));
  }
}

beforeAll(async () => {
  if (!hasProbe) return;
  mkdirSync(projectsDir, { recursive: true });
  mkdirSync(mediaDir, { recursive: true });
  writeFileSync(tone, wav({ seconds: 3, channels: 2 }));
  L = await launch();
  L.page.on('request', (r) => requests.push(r.url()));
  await stubDialogs(L.app, { folder: projectsDir, files: [tone] });
});
afterAll(async () => {
  await L?.app.evaluate(({ app }) => app.exit(0)).catch(() => undefined);
  rmSync(root, { recursive: true, force: true });
});

describe.skipIf(!hasProbe)('audio in the desktop app', () => {
  it('imports a WAV with ffprobe and lists it in the Audio panel', async () => {
    const { page } = L!;
    await page.getByRole('button', { name: 'New Project', exact: true }).click();
    await page.getByRole('textbox', { name: /Project name/ }).fill('Sound film');
    await page.getByRole('button', { name: 'Browse', exact: true }).click();
    await page.getByText('projects', { exact: true }).waitFor();
    await page.getByRole('button', { name: 'Create project' }).click();
    await page.getByRole('heading', { level: 1, name: 'Editor' }).waitFor();
    await page.getByRole('button', { name: 'Import', exact: true }).click();
    await page.getByText('Imported tone.wav').or(page.getByText('Imported 1 audio file')).first().waitFor();
    await page.getByRole('button', { name: 'Audio', exact: true }).click();
    const row = page.getByRole('list', { name: 'Audio' }).locator('[data-audio-asset]');
    await expect(row.count()).resolves.toBe(1);
    await expect(row.innerText()).resolves.toContain('0:03');
  });

  it('adds it as music at the playhead, decodes it and draws its waveform (AUDIO-01, AUDIO-02)', async () => {
    const { page } = L!;
    await page.getByRole('button', { name: 'Add tone.wav as music' }).click();
    const clip = page.locator('[data-audio-clip]');
    await clip.waitFor();
    await expect(clip.getAttribute('aria-label')).resolves.toMatch(/^Audio clip “tone.wav” on “Music”, 00:00:00:00 to 00:00:03:00/);
    // The waveform is drawn only after the file is fetched through ms-media: and decoded by Web Audio.
    await until(() =>
      clip.locator('canvas').evaluate((c: HTMLCanvasElement) => {
        const ctx = c.getContext('2d');
        if (!ctx || c.width < 2) return false;
        const d = ctx.getImageData(0, 0, c.width, c.height).data;
        for (let i = 3; i < d.length; i += 4) if (d[i]! > 0) return true;
        return false;
      }),
    );
  });

  it('plays: the playhead advances while the sound plays, and stops with the transport (TIME-03)', async () => {
    const { page } = L!;
    await page.getByRole('button', { name: 'Play (Space)' }).click();
    await until(async () => (await page.getByTestId('timecode').innerText()) >= '00:00:01:00', 5_000);
    await page.getByRole('button', { name: 'Pause (Space)' }).click();
    const at = await page.getByTestId('timecode').innerText();
    await new Promise((r) => setTimeout(r, 300));
    expect(await page.getByTestId('timecode').innerText()).toBe(at);
  });

  it('mutes the track and saves the clip, the track and the asset', async () => {
    const { page } = L!;
    await page.getByRole('button', { name: 'Mute “Music”' }).click();
    await page.getByRole('application', { name: /Canvas/ }).focus();
    await page.keyboard.press('Control+s');
    await page.locator('[data-save-state="saved"]').waitFor();
    const d = readProject();
    expect(Object.values(d.entities.audioTracks)).toMatchObject([{ name: 'Music', kind: 'music', muted: true }]);
    const a = Object.values(d.entities.assets).find((x) => x.kind === 'audio')!;
    expect(a).toMatchObject({ name: 'tone.wav', mime: 'audio/wav', storage: 'copied', audio: { sampleRate: 48000, channels: 2 } });
    expect(a.audio!.duration).toBe(3 * TIMEBASE);
    expect(existsSync(path.join(projectDir, a.path))).toBe(true);
    expect(Object.values(d.entities.audioClips)[0]).toMatchObject({ start: 0, duration: 3 * TIMEBASE, trimIn: 0 });
  });

  it('made no request outside the app', () => {
    expect(requests.filter((u) => !/^(app|ms-media|devtools|data|blob):/.test(u))).toEqual([]);
  });
});
