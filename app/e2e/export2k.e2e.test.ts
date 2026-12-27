// The 2K preset end to end in the built app (DD-41): a 2560×1440 project exports with the default YouTube 2K, and the MP4 is
// 2560×1440 with the picture out to its bottom-right corner. Needs the development FFmpeg; skipped without it.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { DEV_TOOLS_WHERE, devTools, launch, removeDir, stubDialogs, tempDir, type Launched } from './helpers';
import { png } from '../test/support/images';

const { ffmpeg: FFMPEG, ffprobe: FFPROBE } = await devTools();
if (!FFMPEG || !FFPROBE) console.warn(`2K export e2e skipped: FFmpeg was not found in ${DEV_TOOLS_WHERE}`);

const root = tempDir('ms-e2e-2k-');
if (!FFMPEG || !FFPROBE) removeDir(root); // the hooks below do not run when every test is skipped
const projectsDir = path.join(root, 'projects');
const mediaDir = path.join(root, 'media');
const outDir = path.join(root, 'out');
const out = path.join(outDir, 'Two K film.mp4');
let L: Launched | undefined;

async function until(check: () => boolean, ms: number) {
  const end = Date.now() + ms;
  while (!check()) {
    if (Date.now() > end) throw new Error('condition not met');
    await new Promise((r) => setTimeout(r, 100));
  }
}

beforeAll(async () => {
  if (!FFMPEG || !FFPROBE) return;
  for (const d of [projectsDir, mediaDir, outDir]) mkdirSync(d, { recursive: true });
  writeFileSync(path.join(mediaDir, 'blue.png'), png(640, 360, [30, 40, 210, 255]));
  L = await launch();
  await stubDialogs(L.app, { folder: projectsDir, files: [path.join(mediaDir, 'blue.png')] });
});
afterAll(async () => {
  await L?.exit();
  removeDir(root);
});

describe.skipIf(!FFMPEG || !FFPROBE)('2K export in the desktop app', () => {
  it('writes a 2560×1440 MP4 from a 2560×1440 project', async () => {
    const { page, app } = L!;
    await page.getByRole('button', { name: 'New Project', exact: true }).click();
    await page.getByRole('textbox', { name: /Project name/ }).fill('Two K film');
    await page.getByRole('radiogroup', { name: 'Resolution' }).getByRole('radio', { name: /2560/ }).click();
    await page.getByRole('button', { name: 'Browse', exact: true }).click();
    await page.getByText('projects', { exact: true }).waitFor();
    await page.getByRole('button', { name: 'Create project' }).click();
    await page.getByRole('heading', { level: 1, name: 'Editor' }).waitFor();
    await page.getByRole('button', { name: 'Import', exact: true }).click();
    await page.getByText(/^Imported 1 /).waitFor();
    await page.getByRole('button', { name: 'BGs' }).click();
    await page.getByRole('button', { name: 'Add blue.png as a background' }).click();
    await app.evaluate(({ dialog }, p) => {
      (dialog as unknown as { showSaveDialog: () => Promise<{ canceled: boolean; filePath: string }> }).showSaveDialog = async () => ({ canceled: false, filePath: p });
    }, out);
    await page.getByRole('button', { name: 'Export', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Export video' });
    await expect(dialog.getByRole('radio', { name: /YouTube 2K/ }).getAttribute('aria-checked')).resolves.toBe('true');
    await dialog.getByText('Ready to export.').waitFor();
    await expect(dialog.getByTestId('export-summary').innerText()).resolves.toContain('2560×1440');
    await dialog.getByRole('button', { name: 'Export now' }).click();
    await until(() => existsSync(out), 150_000);

    const info = JSON.parse(execFileSync(FFPROBE!, ['-v', 'error', '-print_format', 'json', '-show_streams', out]).toString()) as { streams: Record<string, string | number>[] };
    const v = info.streams.find((s) => s['codec_type'] === 'video')!;
    expect([v['codec_name'], v['width'], v['height']]).toEqual(['h264', 2560, 1440]);
    const frame = path.join(root, 'f.rgb');
    execFileSync(FFMPEG!, ['-v', 'error', '-i', out, '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-y', frame]);
    const px = readFileSync(frame);
    const corner = [...px.subarray((1430 * 2560 + 2550) * 3, (1430 * 2560 + 2550) * 3 + 3)];
    expect(corner.every((n, i) => Math.abs(n - [30, 40, 210][i]!) <= 35), `bottom-right ${corner}`).toBe(true);
  }, 200_000);
});
