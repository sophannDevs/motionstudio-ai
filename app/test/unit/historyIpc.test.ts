// DEV-111: IPC-30 history scope, IPC-35 tasks:clearHistory, IPC-42 export:history and IPC-05 shell:showInFolder
// at the handler, and the typed fix link checked by the channel schemas.
import { VoiceService } from '../../src/main/voice/service';
import { describe, expect, it, vi } from 'vitest';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { CH, CHANNELS, type BackgroundTask } from '../../src/shared/schema';
import { createHandlers, makeAuthorizeD2 } from '../../src/main/ipc/handlers';
import { GrantStore } from '../../src/main/grants';
import { ProjectService } from '../../src/main/project/service';
import { createTaskService, restoreTasks } from '../../src/main/tasks/service';
import { createExportService, type ExportHistoryEntry } from '../../src/main/export/service';
import { SettingsStore } from '../../src/main/storage/settings';

const unused = join(tmpdir(), 'ms-history-ipc-unused');
const S = { windowId: 1, role: 'editor' as const };

function setup() {
  const log = { warn: vi.fn(), error: vi.fn(), info: vi.fn(), debug: vi.fn(), file: 'x' };
  const service = new ProjectService({ appDataDir: unused, appVersion: '0.1.0', now: () => new Date(), trash: async () => undefined, decodes: () => null, log });
  const old: BackgroundTask = { id: 'old', kind: 'export', name: 'Export · old', projectId: 'closed', resourceClass: 'gpu', status: 'done', progress: 1, pausable: false, createdAt: '2026-12-17T10:00:00Z' };
  const tasks = createTaskService({ newId: () => 't1', restored: restoreTasks([old], '2026-12-18T10:00:00Z').tasks });
  const entries: ExportHistoryEntry[] = [
    { exportId: 'x1', taskId: 'old', projectId: 'closed', projectName: 'Demo', presetName: 'YouTube 16:9', config: { presetId: 'youtube', quality: 'standard', fileName: 'film' }, range: { kind: 'project', startTick: 0, endTick: 10 }, status: 'done', outputPath: '/Users/me/Movies/film.mp4', durationMs: 5, finishedAt: '2026-12-17T10:00:05Z' },
  ];
  const history = { all: () => entries, add: async (e: ExportHistoryEntry) => void entries.unshift(e), replace: async (l: readonly ExportHistoryEntry[]) => void entries.splice(0, entries.length, ...l), settled: async () => undefined };
  const shown: string[] = [];
  const grants = new GrantStore();
  const h = createHandlers({
    appVersion: '0.1.0',
    versions: { electron: '1', chrome: '1', node: '1' },
    platform: 'darwin',
    openExternal: async () => undefined,
    log,
    autosaveSeconds: 120,
    grants,
    service,
    dialogs: { chooseFolder: async () => null, openImages: async () => [], saveVideo: async () => null },
    tasks,
    exports: createExportService({ tasks, encoder: () => false, context: async () => null, jobDeps: () => null, history }),
    settings: new SettingsStore({ appDataDir: unused, appVersion: '0.1.0', log }),
    appDataDir: unused,
    voice: new VoiceService(service, null, 'not installed in tests', log),
    sendTo: () => undefined,
    templates: {} as never,
    quit: () => undefined,
    showInFolder: (p) => void shown.push(p),
    fileExists: async (p) => p === '/Users/me/Movies/film.mp4',
  });
  return { h, entries, shown, authorize: makeAuthorizeD2(grants, service) };
}

describe('history channels (DEV-111)', () => {
  it('IPC-30 history lists finished tasks of projects not open here; active scope stays project-checked', async () => {
    const { h } = setup();
    expect(await h.invoke[CH.tasksList]!({ scope: 'history' }, S)).toMatchObject({ ok: true, value: [{ id: 'old', restored: true }] });
    expect(await h.invoke[CH.tasksList]!({ scope: 'active' }, S)).toEqual({ ok: true, value: [] });
    // Retry stays checked against the projects open in the window.
    expect(await h.invoke[CH.tasksRetry]!({ taskId: 'old' }, S)).toMatchObject({ ok: false, error: { code: 'E_NOT_FOUND' } });
  });

  it('IPC-42 returns the history without paths, valid against its channel schema', async () => {
    const { h } = setup();
    const r = await h.invoke[CH.exportHistory]!(undefined, S);
    expect(r).toMatchObject({ ok: true, value: [{ exportId: 'x1', fileName: 'film.mp4' }] });
    expect(JSON.stringify(r)).not.toContain('/Users/me');
    expect(CHANNELS[CH.exportHistory].response.safeParse((r as { value: unknown }).value).success).toBe(true);
  });

  it('IPC-05 shows a finished export by its ID only; an unknown ID or a moved file is refused', async () => {
    const { h, shown, entries, authorize } = setup();
    expect(authorize(CH.shellShowInFolder, { target: { exportId: 'x1' } }, S)).toBe(true);
    expect(CHANNELS[CH.shellShowInFolder].request.safeParse({ target: { path: '/etc' } }).success).toBe(false);
    expect(await h.invoke[CH.shellShowInFolder]!({ target: { exportId: 'x1' } }, S)).toEqual({ ok: true, value: null });
    expect(shown).toEqual(['/Users/me/Movies/film.mp4']);
    expect(await h.invoke[CH.shellShowInFolder]!({ target: { exportId: 'nope' } }, S)).toMatchObject({ ok: false, error: { code: 'E_NOT_FOUND' } });
    entries[0]!.outputPath = '/Users/me/Movies/moved.mp4';
    expect(await h.invoke[CH.shellShowInFolder]!({ target: { exportId: 'x1' } }, S)).toMatchObject({ ok: false, error: { code: 'E_NOT_FOUND', message: expect.stringContaining('no longer there') } });
  });

  it('IPC-35 clears both histories; the exported files are not touched', async () => {
    const { h, entries } = setup();
    expect(await h.invoke[CH.tasksClearHistory]!(undefined, S)).toEqual({ ok: true, value: { tasks: 1, exports: 1 } });
    expect(entries).toEqual([]);
    expect(await h.invoke[CH.tasksList]!({ scope: 'history' }, S)).toEqual({ ok: true, value: [] });
  });

  it('a fix link must name one of the app routes, in task snapshots and preflight problems (SYS-02 AC2)', () => {
    const task = (route: string) => ({ tasks: [{ id: 't', kind: 'export', name: 'x', resourceClass: 'gpu', status: 'failed', progress: 0, pausable: false, createdAt: 'x', error: { code: 'E', message: 'm', retryable: false, fix: { label: 'Fix', route } } }] });
    const list = CHANNELS[CH.tasksList].response;
    expect(list.safeParse(task('/library?asset=a1').tasks).success).toBe(true);
    for (const bad of ['https://example.com', '/nowhere', '//evil', 'javascript:alert(1)', '/characters/a b']) expect(list.safeParse(task(bad).tasks).success).toBe(false);
  });
});
