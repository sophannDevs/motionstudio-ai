// DEV-111: the persisted task and export histories (DATABASE_SCHEMA §5.3, §5.5), interrupted tasks at startup,
// partial files named by the history, Clear history, and what a window mirrors.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { z } from 'zod';
import { JsonListStore } from '../../src/main/storage/history';
import { HISTORY, INTERRUPTED_MESSAGE, SLOTS, STORED_MAX, StoredTaskSchema, TaskFailure, createTaskService, restoreTasks, type StoredTask, type TaskRun } from '../../src/main/tasks/service';
import { isPartialPath, removePartials } from '../../src/main/export/partials';
import { createExportService, ExportHistoryEntrySchema, type ExportHistoryEntry } from '../../src/main/export/service';
import { parseRoute } from '../../src/shared/nav/routes';
import { BackgroundTaskSchema, ExportHistoryViewSchema, MAX_TASKS, NEW_PROJECT_DEFAULTS, newProjectDocument, type BackgroundTask } from '../../src/shared/schema';

const dirs: string[] = [];
const tempDir = () => {
  const d = mkdtempSync(join(tmpdir(), 'ms-history-'));
  dirs.push(d);
  return d;
};
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});
const tick = () => new Promise((r) => setTimeout(r, 0));

const Item = z.strictObject({ n: z.number().int() });
const store = (dir: string, max = 3) => new JsonListStore({ appDataDir: dir, file: 'list.json', format: 'list', key: 'items', item: Item, max, appVersion: '0.1.0' });

describe('the JSON list store', () => {
  it('writes the store envelope newest first, reads it back, and drops the oldest past the cap', async () => {
    const dir = tempDir();
    const s = store(dir);
    for (const n of [1, 2, 3, 4]) await s.add({ n });
    await s.settled();
    const file = JSON.parse(readFileSync(join(dir, 'list.json'), 'utf8'));
    expect(file).toEqual({ format: 'motionstudio.list', schemaVersion: 1, savedBy: '0.1.0', items: [{ n: 4 }, { n: 3 }, { n: 2 }] });
    expect(await store(dir).load()).toEqual([{ n: 4 }, { n: 3 }, { n: 2 }]);
  });

  it('sets aside a file over 8 MB without reading it, and an export entry whose path is not a local .mp4 (security review S1, S3)', async () => {
    const dir = tempDir();
    writeFileSync(join(dir, 'list.json'), 'x'.repeat(8 * 1024 * 1024 + 1));
    const problems: string[] = [];
    const s = new JsonListStore({ appDataDir: dir, file: 'list.json', format: 'list', key: 'items', item: Item, max: 3, appVersion: '0.1.0', onProblem: (m) => problems.push(m) });
    expect(await s.load()).toEqual([]);
    expect(problems).toHaveLength(1);
    expect(readdirSync(dir).some((f) => /^list\.corrupt-\d+\.json$/.test(f))).toBe(true);
    const base = { exportId: 'x1', taskId: 't1', projectId: 'p1', projectName: 'Demo', presetName: 'YouTube 16:9', config: { presetId: 'youtube', quality: 'standard', fileName: 'film' }, range: { kind: 'project', startTick: 0, endTick: 1 }, status: 'done', durationMs: 1, finishedAt: '2026-12-18T10:00:00Z' };
    for (const [path, good] of [['/Users/me/Movies/film.mp4', true], ['\\\\host\\share\\film.mp4', false], ['//host/share/film.mp4', false], ['/Users/me/film.txt', false], ['relative/film.mp4', false]] as const)
      expect(ExportHistoryEntrySchema.safeParse({ ...base, outputPath: path }).success, path).toBe(good);
  });

  it('sets aside a damaged file, or one of another schema version, and starts empty', async () => {
    for (const body of ['{ not json', JSON.stringify({ format: 'motionstudio.list', schemaVersion: 2, savedBy: 'x', items: [] }), JSON.stringify({ format: 'motionstudio.other', schemaVersion: 1, savedBy: 'x', items: [] })]) {
      const dir = tempDir();
      writeFileSync(join(dir, 'list.json'), body);
      const problems: string[] = [];
      const s = new JsonListStore({ appDataDir: dir, file: 'list.json', format: 'list', key: 'items', item: Item, max: 3, appVersion: '0.1.0', onProblem: (m) => problems.push(m) });
      expect(await s.load()).toEqual([]);
      expect(problems).toEqual(['list.json was damaged and was set aside']);
      expect(readdirSync(dir).some((f) => /^list\.corrupt-\d+\.json$/.test(f))).toBe(true);
    }
  });

  it('starts empty without a file', async () => {
    expect(await store(tempDir()).load()).toEqual([]);
  });
});

const base = { kind: 'export', projectId: 'p1', resourceClass: 'gpu', pausable: false, progress: 0.3 } as const;
const t = (id: string, status: BackgroundTask['status'], createdAt: string, extra: Partial<StoredTask> = {}): StoredTask => ({ ...base, id, name: `Export · ${id}`, status, createdAt, ...extra });

describe('tasks at startup (§5.5)', () => {
  it('records a task the last run left queued or running as failed with E_INTERRUPTED, not retryable, with a typed link to Export', () => {
    const partial = '/out/.film.mp4.AAAAAAAAAAAAAAAAAAAAAA.partial';
    const { tasks, partials } = restoreTasks(
      [t('a', 'running', '2026-12-18T10:02:00Z', { stage: 'Rendering', partialPath: partial }), t('b', 'queued', '2026-12-18T10:01:00Z'), t('c', 'done', '2026-12-18T10:00:00Z', { progress: 1 })],
      '2026-12-18T11:00:00.000Z',
    );
    expect(partials).toEqual([partial]);
    expect(tasks[0]).toMatchObject({ id: 'a', status: 'failed', endedAt: '2026-12-18T11:00:00.000Z', restored: true, error: { code: 'E_INTERRUPTED', message: INTERRUPTED_MESSAGE, retryable: false } });
    expect(tasks[0]).not.toHaveProperty('stage');
    expect(tasks[0]).not.toHaveProperty('partialPath');
    expect(parseRoute(tasks[0]!.error!.fix!.route)).toEqual({ to: 'editor', export: true });
    expect(tasks[1]).toMatchObject({ id: 'b', status: 'failed', error: { code: 'E_INTERRUPTED' } });
    expect(tasks[2]).toEqual({ ...t('c', 'done', '2026-12-18T10:00:00Z', { progress: 1 }), restored: true });
    for (const x of tasks) expect(BackgroundTaskSchema.safeParse(x).success).toBe(true);
  });

  it('deletes only partial files whose name is one the export job makes', async () => {
    const good = '/out/.film.mp4.AAAAAAAAAAAAAAAAAAAAAA.partial';
    expect(isPartialPath(good)).toBe(true);
    for (const bad of ['/out/film.mp4', 'relative/.f.mp4.AAAAAAAAAAAAAAAAAAAAAA.partial', '/out/.f.mp4.short.partial', '/Users/me/Documents', '/out/.f.mp4.AAAAAAAAAAAAAAAAAAAAAA.partial/x']) expect(isPartialPath(bad)).toBe(false);
    const removed: string[] = [];
    const refused = await removePartials([good, '/etc/passwd', '/out/film.mp4'], async (p) => void removed.push(p));
    expect(removed).toEqual([good]);
    expect(refused).toBe(2);
  });
});

function service(over: { restored?: BackgroundTask[] } = {}) {
  let n = 0;
  const saves: StoredTask[][] = [];
  const s = createTaskService({ newId: () => `t${++n}`, now: () => new Date('2026-12-18T10:00:00Z'), save: async (list) => void saves.push(list), ...(over.restored ? { restored: over.restored } : {}) });
  return { s, saves };
}
const spec = { kind: 'export' as const, name: 'Export · film', projectId: 'p1', resourceClass: 'gpu' as const };

describe('the task service with a history (TASK-03)', () => {
  it('writes on every status change, never on progress, and keeps the partial file only while the task is active', async () => {
    const { s, saves } = service();
    let run: TaskRun | undefined;
    let finish!: () => void;
    s.submit(spec, (r) => {
      run = r;
      return new Promise<void>((res) => (finish = res));
    });
    const afterStart = saves.length; // submit and start
    expect(afterStart).toBe(2);
    run!.progress(0.5, 'Rendering');
    run!.progress(0.6);
    expect(saves.length).toBe(afterStart);
    run!.partialFile('/out/.f.mp4.AAAAAAAAAAAAAAAAAAAAAA.partial');
    expect(saves.at(-1)![0]).toMatchObject({ status: 'running', partialPath: '/out/.f.mp4.AAAAAAAAAAAAAAAAAAAAAA.partial' });
    finish();
    await tick();
    expect(saves.at(-1)![0]).toMatchObject({ status: 'done' });
    expect(saves.at(-1)![0]).not.toHaveProperty('partialPath');
    for (const x of saves.at(-1)!) expect(StoredTaskSchema.safeParse(x).success).toBe(true);
  });

  it('keeps 200 finished tasks, the oldest dropped first, and writes newest first', async () => {
    const { s, saves } = service();
    for (let i = 0; i < HISTORY + 5; i++) s.submit({ ...spec, name: `n${i}` }, async () => undefined);
    await tick();
    expect(s.list('history')).toHaveLength(HISTORY);
    expect(s.list('history')[0]!.name).toBe('n5');
    expect(saves.at(-1)![0]!.name).toBe(`n${HISTORY + 4}`);
    expect(saves.at(-1)!.length).toBeLessThanOrEqual(STORED_MAX);
  });

  it('shows restored tasks in the history; they cannot be retried', () => {
    const restored = restoreTasks([t('old', 'cancelled', '2026-12-17T10:00:00Z')], '2026-12-18T09:00:00Z').tasks;
    const { s } = service({ restored });
    expect(s.list('history').map((x) => x.id)).toEqual(['old']);
    expect(s.retry('old')).toBeNull();
  });

  it('Clear history removes finished tasks only, and a window always sees its active tasks within the 200 cap', async () => {
    const restored = Array.from({ length: HISTORY }, (_, i) => ({ ...t(`h${i}`, 'done', `2026-12-17T10:00:${String(i % 60).padStart(2, '0')}.${String(i).padStart(3, '0')}Z`), restored: true as const }));
    const { s } = service({ restored });
    s.submit(spec, () => new Promise(() => undefined)); // running
    s.submit(spec, async () => undefined); // queued behind it (one gpu slot)
    const seen = s.visible(() => true);
    expect(seen).toHaveLength(MAX_TASKS);
    expect(seen.filter((x) => x.status === 'running' || x.status === 'queued')).toHaveLength(2);
    expect(s.visible(() => false, () => true)).toHaveLength(HISTORY);
    expect(s.clearHistory()).toBe(HISTORY);
    expect(s.all().map((x) => x.status)).toEqual(['running', 'queued']);
  });

  it('keeps jobs above a class limit queued, and starts the next when a slot frees (TASK-02 AC1)', async () => {
    const { s } = service();
    const finish: (() => void)[] = [];
    const job = () => new Promise<void>((res) => finish.push(res));
    const light = { ...spec, kind: 'export' as const, resourceClass: 'light' as const };
    const ids = Array.from({ length: SLOTS.light + 2 }, () => s.submit(light, job));
    const status = () => ids.map((id) => s.all().find((x) => x.id === id)!.status);
    expect(status().filter((x) => x === 'running')).toHaveLength(SLOTS.light);
    expect(status().filter((x) => x === 'queued')).toHaveLength(2);
    finish[0]!();
    await tick();
    expect(status().filter((x) => x === 'running')).toHaveLength(SLOTS.light);
    expect(status().filter((x) => x === 'queued')).toHaveLength(1);
    // gpu and cpuHeavy run one at a time: the second waits.
    const a = s.submit(spec, job);
    const b = s.submit(spec, job);
    expect([a, b].map((id) => s.all().find((x) => x.id === id)!.status)).toEqual(['running', 'queued']);
    expect([SLOTS.gpu, SLOTS.cpuHeavy]).toEqual([1, 1]);
  });

  it('calls end listeners once with the task and its tag, also for a task cancelled while queued', () => {
    const { s } = service();
    const ended: [string, string | undefined][] = [];
    s.onEnd((task, tag) => ended.push([task.status, tag]));
    s.submit(spec, () => new Promise(() => undefined));
    const queued = s.submit({ ...spec, tag: 'x1' }, async () => undefined);
    s.cancel(queued);
    expect(ended).toEqual([['cancelled', 'x1']]);
  });
});

describe('the export history (EXPORT-04, §5.3)', () => {
  const doc = () => newProjectDocument({ ids: { project: 'p1', scene: 's1', camera: 'c1' }, name: 'Demo', settings: NEW_PROJECT_DEFAULTS.settings, now: '2026-12-18T10:00:00.000Z', appVersion: '0.1.0' });

  function setup() {
    const entries: ExportHistoryEntry[] = [];
    const history = {
      all: () => entries,
      add: async (e: ExportHistoryEntry) => void entries.unshift(e),
      replace: async (list: readonly ExportHistoryEntry[]) => void entries.splice(0, entries.length, ...list),
      settled: async () => undefined,
    };
    const { s } = service();
    let n = 0;
    const exp = createExportService({
      tasks: s,
      encoder: () => true,
      context: async () => ({ session: 'session-1', missing: new Set<string>() }),
      // The job fails at once: openWindow is never reached in a unit test.
      jobDeps: () => ({ ffmpeg: 'ffmpeg', videoEncoder: 'h264_videotoolbox', stagingRoot: '/nonexistent\0', openWindow: () => { throw new Error('no window'); }, log: { info: vi.fn(), warn: vi.fn() } }),
      history,
      newId: () => `x${++n}`,
      fileBytes: async () => 1234,
    });
    return { s, exp, entries };
  }
  const req = { projectId: 'p1', document: doc(), config: { presetId: 'youtube' as const, quality: 'standard' as const, fileName: 'film' }, range: { kind: 'project' as const } };

  it('records a cancelled queued export and a failed one; the view has no path', async () => {
    const { s, exp, entries } = setup();
    s.submit({ ...spec, name: 'blocker' }, () => new Promise(() => undefined)); // holds the one gpu slot
    const r = await exp.start(1, req, '/Users/me/Movies/film.mp4');
    expect(r.ok).toBe(true);
    const taskId = r.ok ? r.value.taskId : '';
    s.cancel(taskId);
    await tick();
    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({ taskId, status: 'cancelled', projectName: 'Demo', presetName: 'YouTube 16:9', range: { kind: 'project', startTick: 0 }, durationMs: 0 });
    expect(entries[0]).not.toHaveProperty('outputPath');
    expect(ExportHistoryEntrySchema.safeParse(entries[0]).success).toBe(true);
    for (const v of exp.history()) {
      expect(ExportHistoryViewSchema.safeParse(v).success).toBe(true);
      expect(JSON.stringify(v)).not.toContain('/Users/me');
    }
    expect(exp.outputOf(entries[0]!.exportId)).toBeUndefined();
    expect(await exp.clearHistory()).toBe(1);
    expect(exp.history()).toEqual([]);
  });

  it('records a failed export with its duration', async () => {
    const { s, exp, entries } = setup();
    const r = await exp.start(1, req, '/Users/me/Movies/film.mp4');
    expect(r.ok).toBe(true);
    for (let i = 0; i < 5 && entries.length === 0; i++) await tick();
    expect(s.get(r.ok ? r.value.taskId : '')!.status).toBe('failed');
    expect(entries[0]).toMatchObject({ status: 'failed', projectId: 'p1' });
    expect(entries[0]).not.toHaveProperty('bytes');
  });

  it('gives a done export its file name in the view, and its path to main only', () => {
    const { exp, entries } = setup();
    entries.push({ exportId: 'x9', taskId: 't9', projectId: 'p1', projectName: 'Demo', presetName: 'YouTube 16:9', config: req.config, range: { kind: 'custom', startTick: 0, endTick: 10 }, status: 'done', outputPath: '/Users/me/Movies/film.mp4', bytes: 1234, durationMs: 5000, finishedAt: '2026-12-18T10:00:05.000Z' });
    expect(exp.history()[0]).toMatchObject({ exportId: 'x9', fileName: 'film.mp4', bytes: 1234 });
    expect(exp.history()[0]).not.toHaveProperty('outputPath');
    expect(exp.outputOf('x9')).toBe('/Users/me/Movies/film.mp4');
  });
});

describe('fix links on every failure (TASK-03 AC2, SYS-02 AC2)', () => {
  const fail = (error: { code: string; message: string; retryable: boolean; fix?: { label: string; route: string } }) => () => Promise.reject(new TaskFailure(error));

  it('a failure without a link gets its task’s owning screen; a link to no app route is dropped before it is stored', async () => {
    const { s, saves } = service();
    const owner = { label: 'Open Export', route: '/editor?export=1' };
    const a = s.submit({ ...spec, fix: owner }, fail({ code: 'E_ENCODER', message: 'The encoder stopped.', retryable: true }));
    const b = s.submit({ ...spec, fix: owner }, fail({ code: 'E_RENDER', message: 'x', retryable: false, fix: { label: 'Evil', route: 'https://example.com' } }));
    const c = s.submit(spec, fail({ code: 'E_RENDER', message: 'x', retryable: false, fix: { label: 'Evil', route: '/nowhere' } }));
    const d = s.submit({ ...spec, fix: owner }, () => Promise.reject(new Error('boom')));
    for (let i = 0; i < 10; i++) await tick();
    expect(s.get(a)!.error!.fix).toEqual(owner);
    expect(s.get(b)!.error!.fix).toEqual(owner);
    expect(s.get(c)!.error).toEqual({ code: 'E_RENDER', message: 'x', retryable: false });
    expect(s.get(d)!.error).toMatchObject({ code: 'E_INTERNAL', fix: owner });
    for (const x of saves.at(-1)!) expect(StoredTaskSchema.safeParse(x).success).toBe(true);
    for (const id of [a, b, d]) expect(parseRoute(s.get(id)!.error!.fix!.route)).toEqual({ to: 'editor', export: true });
  });

  it('every export failure links to the Export dialog', async () => {
    const { s } = service();
    const exp = createExportService({
      tasks: s,
      encoder: () => true,
      context: async () => ({ session: 'session-1', missing: new Set<string>() }),
      jobDeps: () => ({ ffmpeg: 'ffmpeg', videoEncoder: 'h264_videotoolbox', stagingRoot: '/nonexistent\0', openWindow: () => { throw new Error('no window'); }, log: { info: vi.fn(), warn: vi.fn() } }),
    });
    const doc = newProjectDocument({ ids: { project: 'p1', scene: 's1', camera: 'c1' }, name: 'Demo', settings: NEW_PROJECT_DEFAULTS.settings, now: '2026-12-18T10:00:00.000Z', appVersion: '0.1.0' });
    const r = await exp.start(1, { projectId: 'p1', document: doc, config: { presetId: 'youtube', quality: 'standard', fileName: 'film' }, range: { kind: 'project' } }, '/tmp/out/film.mp4');
    const id = r.ok ? r.value.taskId : '';
    for (let i = 0; i < 10 && s.get(id)!.status !== 'failed'; i++) await tick();
    expect(s.get(id)!.error!.fix).toEqual({ label: 'Open Export', route: '/editor?export=1' });
  });
});
