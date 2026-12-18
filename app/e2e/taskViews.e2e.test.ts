// DEV-111 in the running app: the task and export histories read at startup (DATABASE_SCHEMA §5.3, §5.5), a task
// the last run left running shown as interrupted, its partial file deleted while a file of any other name is
// kept, and the Task center and Export Manager pages. Screenshots go to test-results/screens (ignored) for
// comparison with design/screenshots/1440x900/models-task-center.png and export-manager.png.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { APP_DIR, launch, removeDir, tempDir, type Launched } from './helpers';

const SHOTS = path.join(APP_DIR, 'test-results/screens');
let L: Launched;
let userData: string;
let outDir: string;
let partial: string;
let other: string;

beforeAll(async () => {
  userData = tempDir('ms-e2e-tasks-');
  outDir = tempDir('ms-e2e-out-');
  partial = path.join(outDir, '.film.mp4.AAAAAAAAAAAAAAAAAAAAAA.partial');
  other = path.join(outDir, 'keep.mp4');
  writeFileSync(partial, 'partial');
  writeFileSync(other, 'not a partial');
  const env = { format: '', schemaVersion: 1, savedBy: '0.1.0' };
  const task = { kind: 'export', projectId: 'p-closed', resourceClass: 'gpu', pausable: false };
  writeFileSync(
    path.join(userData, 'tasks-history.json'),
    JSON.stringify({
      ...env,
      format: 'motionstudio.tasksHistory',
      tasks: [
        { ...task, id: 't-run', name: 'Export · Film', status: 'running', progress: 0.4, stage: 'Rendering', createdAt: '2026-12-18T10:00:00.000Z', startedAt: '2026-12-18T10:00:01.000Z', partialPath: partial },
        // A tampered entry: its path is not a partial file's name, so it is never deleted.
        { ...task, id: 't-bad', name: 'Export · Tampered', status: 'queued', progress: 0, createdAt: '2026-12-18T09:30:00.000Z', partialPath: other },
        { ...task, id: 't-done', name: 'Export · Final', status: 'done', progress: 1, createdAt: '2026-12-18T09:00:00.000Z', startedAt: '2026-12-18T09:00:00.000Z', endedAt: '2026-12-18T09:01:00.000Z' },
      ],
    }),
  );
  writeFileSync(
    path.join(userData, 'export-history.json'),
    JSON.stringify({
      ...env,
      format: 'motionstudio.exportHistory',
      entries: [
        { exportId: 'x-done', taskId: 't-done', projectId: 'p-closed', projectName: 'Demo', presetName: 'YouTube 16:9', config: { presetId: 'youtube', quality: 'standard', fileName: 'final' }, range: { kind: 'project', startTick: 0, endTick: 1000 }, status: 'done', outputPath: other, bytes: 13, durationMs: 60000, finishedAt: '2026-12-18T09:01:00.000Z' },
      ],
    }),
  );
  mkdirSync(SHOTS, { recursive: true });
  L = await launch({ userData });
});
afterAll(async () => {
  await L?.close();
  removeDir(userData);
  removeDir(outDir);
});

describe('task and export histories at startup (DEV-111)', () => {
  it('records the unfinished tasks as interrupted, deletes only the partial file, and writes the history back', async () => {
    expect(existsSync(partial)).toBe(false);
    expect(existsSync(other)).toBe(true);
    const stored = JSON.parse(readFileSync(path.join(userData, 'tasks-history.json'), 'utf8')) as { tasks: { id: string; status: string; error?: { code: string }; partialPath?: string }[] };
    const run = stored.tasks.find((t) => t.id === 't-run')!;
    expect(run).toMatchObject({ status: 'failed', error: { code: 'E_INTERRUPTED' } });
    expect(run.partialPath).toBeUndefined();
    expect(stored.tasks.find((t) => t.id === 't-bad')).toMatchObject({ status: 'failed', error: { code: 'E_INTERRUPTED' } });
  });

  it('the Task center lists them, with no Retry for a task of an earlier session', async () => {
    await L.page.goto('app://bundle/index.html#/models/tasks');
    await L.page.waitForSelector('[data-task-row="t-run"]');
    await L.page.evaluate(() => document.fonts.ready);
    await L.page.screenshot({ path: path.join(SHOTS, 'models-task-center-1440x900.png') });
    const row = L.page.locator('[data-task-row="t-run"]');
    expect(await row.getAttribute('data-status')).toBe('failed');
    expect(await L.page.getByText('The app closed before this task finished. Start it again.').count()).toBeGreaterThan(0);
    expect(await row.getByRole('button', { name: /Retry/ }).count()).toBe(0);
    expect(await L.page.getByTestId('task-summary').textContent()).toBe('0 running · 0 queued · 2 failed');
  });

  it('the Export Manager joins the finished export with its history entry', async () => {
    await L.page.goto('app://bundle/index.html#/export/manager');
    await L.page.waitForSelector('[data-export-row="t-done"]');
    await L.page.evaluate(() => document.fonts.ready);
    await L.page.screenshot({ path: path.join(SHOTS, 'export-manager-1440x900.png') });
    const row = L.page.locator('[data-export-row="t-done"]');
    expect(await row.textContent()).toContain('keep.mp4 · YouTube 16:9 · Standard');
    expect(await row.getByRole('button', { name: 'Show keep.mp4 in folder' }).count()).toBe(1);
  });
});
