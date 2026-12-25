// A fake msApi for component tests: every function exists and returns a plausible Result.
import { vi } from 'vitest';
import { ok, type MsApi } from '../../src/shared/schema';

export const INFO = {
  appVersion: '0.1.0',
  contractVersion: 1,
  platform: 'darwin' as const,
  electron: '45.7.0',
  chrome: '1',
  node: '1',
  autosaveSeconds: 120,
};

export function fakeApi(over: { info?: unknown; write?: (m: unknown) => void } = {}): MsApi {
  const none = () => vi.fn(async () => ok(null) as never);
  return {
    app: { info: vi.fn(async () => (over.info ?? ok(INFO)) as never), quit: none(), onBeforeQuit: vi.fn(() => () => undefined) },
    shell: { openExternal: vi.fn(async () => ok(null)), showInFolder: none() },
    log: { write: vi.fn((m) => over.write?.(m)) },
    dialogs: { openProject: none(), openFiles: vi.fn(async () => ok([]) as never), chooseFolder: none(), importFolder: none(), saveFile: none() },
    export: {
      preflight: vi.fn(async () => ok({ problems: [], frames: 300, estimate: { bytes: 12_000_000, durationMs: 4000 } }) as never),
      start: vi.fn(async () => ok({ taskId: 'task1' }) as never),
      history: vi.fn(async () => ok([]) as never),
      window: { ready: none(), failed: none() },
    },
    project: {
      create: none(),
      open: none(),
      save: none(),
      saveAs: none(),
      close: none(),
      rename: none(),
      duplicate: none(),
      delete: none(),
      undoDelete: none(),
      recovery: { snapshot: none(), restore: none(), discard: none() },
    },
    recent: { list: vi.fn(async () => ok([]) as never), remove: none() },
    settings: {
      get: vi.fn(async () => ok({ settings: { shortcuts: {}, storage: { projectsFolder: null, exportsFolder: null, libraryFolder: null } }, save: 'saved', notice: null, seq: 0 }) as never),
      set: vi.fn(async (req: { patch: { shortcuts?: Record<string, string[]> | undefined } }) => ok({ settings: { shortcuts: req.patch.shortcuts ?? {}, storage: { projectsFolder: null, exportsFolder: null, libraryFolder: null } }, save: 'saving', notice: null, seq: 1 }) as never),
      reset: vi.fn(async () => ok({ settings: { shortcuts: {}, storage: { projectsFolder: null, exportsFolder: null, libraryFolder: null } }, save: 'saving', notice: null, seq: 1 }) as never),
      setFolder: none(),
      onChanged: vi.fn(() => () => undefined),
    },
    storage: { usage: none(), clearCache: none() },
    assets: { import: none(), relink: none(), relinkFound: none(), replace: none(), importSample: none(), saveImage: none() },
    characters: { exportPackage: none(), importPackage: none() },
    templates: { list: vi.fn(async () => ok({ folder: 'ok', items: [], more: false }) as never), save: none(), delete: none(), undoDelete: none() },
    tasks: { list: vi.fn(async () => ok([]) as never), cancel: none(), retry: vi.fn(async () => ok({ taskId: 'retried' }) as never), clearHistory: vi.fn(async () => ok({ tasks: 0, exports: 0 }) as never), onSnapshot: vi.fn(() => () => undefined) },
    voice: {
      status: vi.fn(async () => ok({ engine: 'voxcpm2', state: 'unavailable', reason: 'Not installed in tests.' }) as never),
      generate: none(),
      cancel: none(),
      onProgress: vi.fn(() => () => undefined),
    },
  };
}
