// TIME-03 AC1 and AC2 in the built desktop app (DEV-161 stage C, Mac): play, pause, step, loop and seek by keyboard
// and by pointer, and the shuttle keys of DQ-17 (Alt+J and Alt+L, DD-08, `shared/shortcuts/actions.ts`).
// The tests run in order and share one project. AC3 (the dropped-frame target) is out of scope (DEV-031).
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import type { Page } from 'playwright';
import { launch, removeDir, stubDialogs, tempDir, type Launched } from './helpers';
import { png } from '../test/support/images';
import { createProject, seekTo, until } from './support/ui';

const root = tempDir('ms-e2e-transport-');
const projectsDir = path.join(root, 'projects');
const imagesDir = path.join(root, 'images');
const green = path.join(imagesDir, 'green.png');

let L: Launched | undefined;

const timecode = (page: Page) => page.getByTestId('timecode').innerText().then((t) => t.split('/')[0]!.trim());
const canvas = (page: Page) => page.getByRole('application', { name: /Canvas/ });
const seconds = async (page: Page) => {
  const [, , s, f] = (await timecode(page)).split(':').map(Number) as [number, number, number, number];
  return s + f / 30;
};
const playing = (page: Page) => page.getByRole('button', { name: /^Pause/ }).count().then((n) => n === 1);
const rateText = (page: Page) => page.getByRole('toolbar', { name: 'Playback' }).locator('span').last().innerText();

beforeAll(async () => {
  mkdirSync(projectsDir, { recursive: true });
  mkdirSync(imagesDir, { recursive: true });
  writeFileSync(green, png(640, 360, [40, 180, 60, 255]));
  L = await launch();
  await stubDialogs(L.app, { folder: projectsDir, files: [green] });
});
afterAll(async () => {
  await L?.exit();
  removeDir(root);
});

describe('playback transport (TIME-03)', () => {
  it('creates a project with a 10 s background', async () => {
    const { page } = L!;
    await createProject(page, 'Transport film');
    await until(async () => (await page.getByText('Starting the canvas').count()) === 0);
    await page.getByRole('button', { name: 'Import', exact: true }).click();
    await page.getByText('Imported 1 image').waitFor();
    await page.getByRole('button', { name: 'BGs' }).click();
    await page.getByRole('button', { name: 'Add green.png as a background' }).click();
    await until(async () => (await page.locator('[data-testid="timeline"] [data-clip]').count()) === 1);
    expect(await timecode(page)).toBe('00:00:00:00');
  });

  it('steps by frame and by second with the keyboard, and goes to the start and the end (AC1)', async () => {
    const { page } = L!;
    // Not the canvas: with a layer selected, an arrow key on the canvas nudges the layer (EditorScreen onKeyDown).
    await page.getByRole('button', { name: /^Go to start/ }).focus();
    await page.keyboard.press('ArrowRight');
    await expect.poll(() => timecode(page)).toBe('00:00:00:01');
    await page.keyboard.press('ArrowRight');
    await expect.poll(() => timecode(page)).toBe('00:00:00:02');
    await page.keyboard.press('ArrowLeft');
    await expect.poll(() => timecode(page)).toBe('00:00:00:01');
    await page.keyboard.press('Shift+ArrowRight');
    await expect.poll(() => timecode(page)).toBe('00:00:01:01');
    await page.keyboard.press('Shift+ArrowLeft');
    await expect.poll(() => timecode(page)).toBe('00:00:00:01');
    await page.keyboard.press('End');
    await expect.poll(() => timecode(page)).toBe('00:00:09:29'); // the last frame of a 10 s clip at 30 fps
    await page.keyboard.press('Home');
    await expect.poll(() => timecode(page)).toBe('00:00:00:00');
  });

  it('steps, seeks and goes to the ends with the pointer (AC1)', async () => {
    const { page } = L!;
    await page.getByRole('button', { name: /^Next frame/ }).click();
    await expect.poll(() => timecode(page)).toBe('00:00:00:01');
    await page.getByRole('button', { name: /^Previous frame/ }).click();
    await expect.poll(() => timecode(page)).toBe('00:00:00:00');
    await seekTo(page, 3);
    await expect.poll(() => timecode(page)).toBe('00:00:03:00');
    await page.getByRole('button', { name: /^Go to end/ }).click();
    await expect.poll(() => timecode(page)).toBe('00:00:09:29');
    await page.getByRole('button', { name: /^Go to start/ }).click();
    await expect.poll(() => timecode(page)).toBe('00:00:00:00');
  });

  it('plays and pauses with the play button (AC1, pointer)', async () => {
    const { page } = L!;
    await page.getByRole('button', { name: /^Play/ }).click();
    await until(async () => (await seconds(page)) > 0.3);
    await page.getByRole('button', { name: /^Pause/ }).click();
    const at = await timecode(page);
    await new Promise((r) => setTimeout(r, 300));
    expect(await timecode(page)).toBe(at);
  });

  it('without Loop, playback stops at the end; with Loop it wraps and keeps playing (AC1)', async () => {
    const { page } = L!;
    const loop = page.getByRole('button', { name: /Loop/ });
    expect(await loop.getAttribute('aria-pressed')).toBe('false');
    await seekTo(page, 9.5);
    await canvas(page).focus();
    await page.keyboard.press('Space');
    await until(async () => !(await playing(page)), 5_000, 'playback stopped at the end');
    expect(await seconds(page)).toBeGreaterThan(9);

    await canvas(page).focus();
    await page.keyboard.press('KeyL'); // the loop key (playback.loop)
    await expect.poll(() => loop.getAttribute('aria-pressed')).toBe('true');
    await seekTo(page, 9.5);
    await canvas(page).focus();
    await page.keyboard.press('Space');
    await until(async () => (await playing(page)) && (await seconds(page)) < 5, 5_000, 'playback wrapped to the start');
    expect(await playing(page)).toBe(true);
    await page.keyboard.press('Space');
    await expect.poll(() => playing(page)).toBe(false);
    await page.keyboard.press('KeyL');
    await expect.poll(() => loop.getAttribute('aria-pressed')).toBe('false');
  });

  it('shuttles: Alt+L doubles the speed up to 4x, Alt+J reverses (AC2, DQ-17)', async () => {
    const { page } = L!;
    await seekTo(page, 4);
    await canvas(page).focus();
    await page.keyboard.press('Alt+KeyL');
    await expect.poll(() => playing(page)).toBe(true);
    expect(await rateText(page)).toBe('30 fps'); // 1x shows no rate
    await page.keyboard.press('Alt+KeyL');
    await expect.poll(() => rateText(page)).toBe('2×');
    await page.keyboard.press('Alt+KeyL');
    await expect.poll(() => rateText(page)).toBe('4×');
    await page.keyboard.press('Alt+KeyL');
    await expect.poll(() => rateText(page)).toBe('4×'); // capped
    await page.keyboard.press('Alt+KeyJ');
    await expect.poll(() => rateText(page)).toBe('Reverse 1×');
    await page.keyboard.press('Alt+KeyJ');
    await expect.poll(() => rateText(page)).toBe('Reverse 2×');
    const before = await seconds(page);
    await new Promise((r) => setTimeout(r, 400));
    expect(await seconds(page)).toBeLessThan(before); // going backwards
    await page.keyboard.press('Space');
    await expect.poll(() => playing(page)).toBe(false);
  });
});
