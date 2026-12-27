// M4 export end to end in the built app (DEV-049, DEV-110; EXPORT-01, EXPORT-03, EXPORT-04 AC1, EXPORT-05).
// A project with a blue background, a red object moved into the top-left quarter and a click in the music at
// 0.5 s is exported for its in/out range. The MP4 is checked with ffprobe (codecs, size, rate, length), a
// decoded frame shows the picture the right way up, and the click lands within one frame of 0.5 s. A second,
// longer export is cancelled and leaves no file. Needs the development FFmpeg (DEC-044); skipped without it.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import type { Page } from 'playwright';
import { DEV_TOOLS_WHERE, devTools, launch, removeDir, stubDialogs, tempDir, type Launched } from './helpers';
import { png } from '../test/support/images';
import { wav } from '../test/support/audio';

const { ffmpeg: FFMPEG, ffprobe: FFPROBE } = await devTools();
if (!FFMPEG || !FFPROBE) console.warn(`export e2e skipped: FFmpeg was not found in ${DEV_TOOLS_WHERE}`);

const root = tempDir('ms-e2e-m4x-');
if (!FFMPEG || !FFPROBE) removeDir(root); // the hooks below do not run when every test is skipped
const projectsDir = path.join(root, 'projects');
const mediaDir = path.join(root, 'media');
const outDir = path.join(root, 'out');
const out = path.join(outDir, 'Range film.mp4');
const outLong = path.join(outDir, 'Long film.mp4');
const RATE = 48000;
const requests: string[] = [];
let L: Launched | undefined;

async function until(check: () => Promise<boolean> | boolean, ms = 20_000) {
  const end = Date.now() + ms;
  while (!(await check())) {
    if (Date.now() > end) throw new Error('condition not met');
    await new Promise((r) => setTimeout(r, 100));
  }
}
const field = (page: Page, label: string) => page.getByRole('complementary', { name: 'Inspector' }).getByLabel(label, { exact: true });
async function seekTo(page: Page, seconds: number) {
  const r = (await page.getByTestId('ruler').boundingBox())!;
  await page.mouse.click(r.x + seconds * 80 + 0.5, r.y + r.height - 6);
}
async function stubSave(path_: string) {
  await L!.app.evaluate(({ dialog }, p) => {
    (dialog as unknown as { showSaveDialog: () => Promise<{ canceled: boolean; filePath: string }> }).showSaveDialog = async () => ({ canceled: false, filePath: p });
  }, path_);
}

beforeAll(async () => {
  if (!FFMPEG || !FFPROBE) return;
  for (const d of [projectsDir, mediaDir, outDir]) mkdirSync(d, { recursive: true });
  writeFileSync(path.join(mediaDir, 'blue.png'), png(640, 360, [30, 40, 210, 255]));
  writeFileSync(path.join(mediaDir, 'red.png'), png(200, 200, [220, 30, 30, 255]));
  // Silence with a 10 ms click at exactly 0.5 s.
  const click = Math.round(0.5 * RATE);
  writeFileSync(path.join(mediaDir, 'click.wav'), wav({ seconds: 2, channels: 2, sample: (i) => (i >= click && i < click + RATE / 100 ? 0.9 : 0) }));
  L = await launch();
  L.page.context().on('request', (r) => requests.push(r.url()));
  await stubDialogs(L.app, { folder: projectsDir, files: ['blue.png', 'red.png', 'click.wav'].map((f) => path.join(mediaDir, f)) });
});
afterAll(async () => {
  await L?.exit();
  removeDir(root);
});

describe.skipIf(!FFMPEG || !FFPROBE)('MP4 export in the desktop app', () => {
  it('builds a project with a background, an object in the top-left quarter and music', async () => {
    const { page } = L!;
    await page.getByRole('button', { name: 'New Project', exact: true }).click();
    await page.getByRole('textbox', { name: /Project name/ }).fill('Range film');
    await page.getByRole('button', { name: 'Browse', exact: true }).click();
    await page.getByText('projects', { exact: true }).waitFor();
    await page.getByRole('button', { name: 'Create project' }).click();
    await page.getByRole('heading', { level: 1, name: 'Editor' }).waitFor();
    await page.getByRole('button', { name: 'Import', exact: true }).click();
    await page.getByText('Imported 3 files').waitFor();
    await page.getByRole('button', { name: 'BGs' }).click();
    await page.getByRole('button', { name: 'Add blue.png as a background' }).click();
    await page.getByRole('button', { name: 'Objects' }).click();
    await page.getByRole('button', { name: 'Add red.png as an object' }).click();
    for (const [label, v] of [['X', '480'], ['Y', '270']] as const) {
      await field(page, label).fill(v);
      await field(page, label).press('Enter');
    }
    await page.getByRole('button', { name: 'Audio', exact: true }).click();
    await page.getByRole('button', { name: 'Add click.wav as music' }).click();
    await page.locator('[data-audio-clip]').waitFor();
    // The in/out range: 0 s to 1 s.
    await page.getByRole('application', { name: /Canvas/ }).focus();
    await page.keyboard.press('Home');
    await page.keyboard.press('i');
    // O includes the playhead's frame, so the out point goes on frame 29 (a quarter into it, whether the ruler rounds or floors).
    await seekTo(page, 29.25 / 30 - 0.5 / 80);
    await page.getByRole('application', { name: /Canvas/ }).focus();
    await page.keyboard.press('o');
    await expect(page.getByTestId('range-label').innerText()).resolves.toContain('00:00:00:00 – 00:00:01:00');
  });

  it('checks before export and writes an H.264 and AAC MP4 of the in/out range (EXPORT-01, EXPORT-03, EXPORT-05)', async () => {
    const { page } = L!;
    await stubSave(out);
    await page.getByRole('button', { name: 'Export', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Export video' });
    await expect(dialog.getByRole('radio', { name: /YouTube 2K/ }).getAttribute('aria-checked')).resolves.toBe('true');
    // These checks read 1080p pixels; Export starts with YouTube 2K (DD-42).
    await dialog.getByRole('radio', { name: /^YouTube 16:9/ }).click();
    await dialog.getByLabel('Range').selectOption('inout');
    // A preset of another aspect is disabled with the reason (DD-19).
    await expect(dialog.getByRole('radio', { name: /YouTube Shorts/ }).getAttribute('aria-disabled')).resolves.toBe('true');
    await dialog.getByText('Ready to export.').waitFor();
    await expect(dialog.getByTestId('export-summary').innerText()).resolves.toBe('1.00 s · 30 frames at 30 fps · 1920×1080');
    await expect(dialog.getByTestId('export-estimate').innerText()).resolves.toMatch(/^Up to about [\d.]+ (MB|GB), [\w ]+ to export/);
    await dialog.getByRole('button', { name: 'Export now' }).click();
    await page.getByText('Export started').waitFor();
    await until(() => existsSync(out), 120_000);
    await page.getByRole('button', { name: /^Tasks/ }).click();
    await page.locator('[data-status="done"]').first().waitFor();
    await page.keyboard.press('Escape');

    const info = JSON.parse(execFileSync(FFPROBE!, ['-v', 'error', '-print_format', 'json', '-show_streams', '-show_format', out]).toString()) as {
      streams: Record<string, string | number>[];
      format: { duration: string };
    };
    const v = info.streams.find((s) => s['codec_type'] === 'video')!;
    const a = info.streams.find((s) => s['codec_type'] === 'audio')!;
    expect([v['codec_name'], v['width'], v['height'], v['r_frame_rate'], v['pix_fmt']]).toEqual(['h264', 1920, 1080, '30/1', 'yuv420p']);
    expect(Number(v['nb_frames'])).toBe(30);
    expect([a['codec_name'], a['sample_rate'], a['channels']]).toEqual(['aac', '48000', 2]);
    expect(Math.abs(Number(info.format.duration) - 1)).toBeLessThanOrEqual(1 / 30 + 0.03);
    // Nothing else was left in the folder.
    expect(readdirSync(outDir)).toEqual(['Range film.mp4']);
  });

  it('exports the picture the right way up and the sound in sync (±1 frame)', () => {
    const frame = path.join(root, 'f.rgb');
    execFileSync(FFMPEG!, ['-v', 'error', '-i', out, '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-y', frame]);
    const px = readFileSync(frame);
    const at = (x: number, y: number) => [...px.subarray((y * 1920 + x) * 3, (y * 1920 + x) * 3 + 3)];
    const near = (c: number[], want: number[]) => c.every((n, i) => Math.abs(n - want[i]!) <= 35);
    expect(near(at(480, 270), [220, 30, 30]), `top-left ${at(480, 270)}`).toBe(true);
    expect(near(at(1440, 810), [30, 40, 210]), `bottom-right ${at(1440, 810)}`).toBe(true);
    // The first loud sample in the decoded audio is the click.
    const pcm = execFileSync(FFMPEG!, ['-v', 'error', '-i', out, '-map', '0:a:0', '-ac', '1', '-f', 'f32le', '-']);
    const samples = new Float32Array(pcm.buffer, pcm.byteOffset, Math.floor(pcm.byteLength / 4));
    const first = samples.findIndex((s) => Math.abs(s) > 0.3);
    expect(first).toBeGreaterThan(0);
    expect(Math.abs(first / RATE - 0.5)).toBeLessThanOrEqual(1 / 30);
  });

  it('previews at Full and ½ quality and loops the in/out range (TIME-06)', async () => {
    const { page } = L!;
    await page.getByRole('banner').getByRole('link', { name: 'Preview' }).click(); // the header's, not the Workflow bar step (DEV-056)
    const canvas = page.getByTestId('preview-canvas');
    await canvas.waitFor();
    const backing = () => canvas.evaluate((c: HTMLCanvasElement) => [c.width, c.height]);
    await until(async () => (await backing())[0] === 1920);
    await page.getByLabel('Quality').selectOption({ label: '½' });
    await until(async () => (await backing())[0] === 960);
    expect(await backing()).toEqual([960, 540]);
    await expect(page.getByRole('complementary', { name: 'Export check' }).getByText('Ready to export.').waitFor()).resolves.toBeUndefined();
    // Loop the range and play past its end: the playhead wraps and keeps playing on the audio clock.
    await page.getByTestId('scrub-bar').focus();
    await page.keyboard.press('l');
    await expect(page.getByTestId('preview-range').innerText()).resolves.toBe('Range 00:00:00:00 – 00:00:01:00, looping');
    await page.keyboard.press(' ');
    await page.getByRole('button', { name: 'Pause (Space)' }).waitFor();
    const frames: number[] = [];
    const end = Date.now() + 2500;
    while (Date.now() < end) {
      const t = await page.getByTestId('preview-timecode').innerText();
      frames.push(Number(t.slice(-2)) + 30 * Number(t.slice(-5, -3)));
      await new Promise((r) => setTimeout(r, 50));
    }
    await page.keyboard.press(' ');
    expect(Math.max(...frames)).toBeLessThanOrEqual(29);
    expect(new Set(frames).size).toBeGreaterThan(10);
    // It wrapped: a later reading is earlier in the range than the one before it.
    expect(frames.some((f, i) => i > 0 && f < frames[i - 1]!)).toBe(true);
    await page.getByLabel('Quality').selectOption({ label: 'Full' });
    await page.getByRole('link', { name: 'Back to editor' }).click();
    await page.getByTestId('range-label').waitFor();
  });

  it('cancel stops a running export and leaves no file (EXPORT-04 AC1)', async () => {
    const { page } = L!;
    await stubSave(outLong);
    await page.getByRole('button', { name: 'Export', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Export video' });
    // These checks read 1080p pixels; Export starts with YouTube 2K (DD-42).
    await dialog.getByRole('radio', { name: /^YouTube 16:9/ }).click();
    await dialog.getByLabel('Range').selectOption('project');
    await dialog.getByLabel('File name').fill('Long film');
    await dialog.getByText('Ready to export.').waitFor();
    await dialog.getByRole('button', { name: 'Export now' }).click();
    await dialog.waitFor({ state: 'hidden' });
    await page.getByRole('button', { name: /^Tasks/ }).click();
    const running = page.locator('[data-status="running"]');
    await running.waitFor();
    await until(async () => Number(await running.getByRole('progressbar').getAttribute('aria-valuenow')) >= 5, 60_000);
    await running.getByRole('button', { name: 'Cancel' }).click();
    await page.locator('[data-status="cancelled"]').waitFor({ timeout: 20_000 });
    await until(() => readdirSync(outDir).length === 1);
    expect(readdirSync(outDir)).toEqual(['Range film.mp4']);
    expect(existsSync(outLong)).toBe(false);
  });

  it('a failed export shows a message without paths, and Retry finishes it (EXPORT-04 AC1)', async () => {
    const { page } = L!;
    // The chosen folder is gone by the time the export writes (for example, a removed drive).
    const goneDir = path.join(root, 'gone');
    const retried = path.join(goneDir, 'Retried film.mp4');
    await stubSave(retried);
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Export', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Export video' });
    // These checks read 1080p pixels; Export starts with YouTube 2K (DD-42).
    await dialog.getByRole('radio', { name: /^YouTube 16:9/ }).click();
    await dialog.getByLabel('Range').selectOption('inout');
    await dialog.getByLabel('File name').fill('Retried film');
    await dialog.getByText('Ready to export.').waitFor();
    await dialog.getByRole('button', { name: 'Export now' }).click();
    await dialog.waitFor({ state: 'hidden' });
    const failed = page.locator('[data-status="failed"]');
    if (!(await failed.isVisible())) await page.getByRole('button', { name: /^Tasks/ }).click();
    await failed.waitFor({ timeout: 60_000 });
    const message = await failed.getByRole('alert').innerText();
    expect(message.length).toBeGreaterThan(10);
    for (const secret of [root, goneDir, '/var/folders', '/private/', '/Users/']) expect(message, message).not.toContain(secret);
    mkdirSync(goneDir);
    await failed.getByRole('button', { name: 'Retry' }).click();
    await until(() => existsSync(retried), 60_000);
    await page.locator('[data-status="done"]').first().waitFor();
    await until(() => readdirSync(goneDir).length === 1);
    // Its toast comes after the status; wait for it, or it replaces the next test's toast (one toast at a time).
    await page.getByRole('region', { name: 'Notifications' }).getByText('Export finished').waitFor();
    expect(readdirSync(goneDir)).toEqual(['Retried film.mp4']);
  });

  it('a graphics restart during an export fails with a message and leaves no file, and Retry finishes it (DEV-270, KI-57)', async () => {
    const { page } = L!;
    const film = path.join(outDir, 'Restarted film.mp4');
    const before = readdirSync(outDir).sort();
    await stubSave(film);
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Export', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Export video' });
    // These checks read 1080p pixels; Export starts with YouTube 2K (DD-42).
    await dialog.getByRole('radio', { name: /^YouTube 16:9/ }).click();
    await dialog.getByLabel('Range').selectOption('project');
    await dialog.getByLabel('File name').fill('Restarted film');
    await dialog.getByText('Ready to export.').waitFor();
    await dialog.getByRole('button', { name: 'Export now' }).click();
    await dialog.waitFor({ state: 'hidden' });
    const running = page.locator('[data-status="running"]');
    if (!(await running.isVisible())) await page.getByRole('button', { name: /^Tasks/ }).click();
    await until(async () => Number(await running.getByRole('progressbar').getAttribute('aria-valuenow')) >= 5, 60_000);
    // The browser's own way to test a restart: the context is lost, as when the graphics driver stops.
    const exporting = page.context().pages().find((p) => p.url().includes('export.html'))!;
    await exporting.evaluate(() => document.querySelector('canvas')!.getContext('webgl2')!.getExtension('WEBGL_lose_context')!.loseContext());
    const failed = page.locator('[data-status="failed"]').filter({ hasText: 'graphics restarted' });
    await failed.waitFor({ timeout: 20_000 });
    await until(() => readdirSync(outDir).length === before.length);
    expect(readdirSync(outDir).sort()).toEqual(before);
    await failed.getByRole('button', { name: 'Retry' }).click();
    await until(() => existsSync(film), 60_000);
    // Its toast, for the same reason as in the test before.
    await page.getByRole('region', { name: 'Notifications' }).getByText('Export finished').waitFor();
    expect(readdirSync(outDir).sort()).toEqual([...before, 'Restarted film.mp4'].sort());
    // It renders the whole project twice, so it may need longer than the default minute on a slow computer.
  }, 180_000);

  it('edits the custom range in Export: out-of-range values are corrected with a message, and Alt+X clears it (REQ-02, TIME-04)', async () => {
    const { page } = L!;
    await page.getByRole('button', { name: 'Export', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Export video' });
    await dialog.getByLabel('Range').selectOption('inout');
    await expect(dialog.getByLabel('Start').inputValue()).resolves.toBe('00:00:00:00');
    await dialog.getByLabel('End').fill('00:00:00:15');
    await dialog.getByLabel('End').press('Enter');
    await expect(dialog.getByTestId('export-summary').innerText()).resolves.toContain('0.50 s · 15 frames');
    // Past the end of the project: cut, and said so.
    await dialog.getByLabel('End').fill('59:00');
    await dialog.getByLabel('End').press('Enter');
    await page.getByText('Range corrected').waitFor();
    await dialog.getByLabel('Start').press('Alt+x');
    await expect(dialog.getByLabel('Range').inputValue()).resolves.toBe('project');
    await expect(dialog.getByLabel('Start').count()).resolves.toBe(0);
    await page.keyboard.press('Escape');
  });

  it('made no request outside the app, from the editor or the export window', () => {
    expect(requests.filter((u) => !/^(app|ms-media|devtools|data|blob):/.test(u))).toEqual([]);
  });
});
