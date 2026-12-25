// DEV-063 (SYS-05 AC2; IPC_SPEC IPC-52, IPC-75, IPC-77; DATABASE_SCHEMA §5.1, §6, §7) and DEV-230: the settings
// versions 2 and 3 with their migrations, the folder check (existence, writability, free space), the app cache, and
// the channels, against real temporary folders.
import { VoiceService } from '../../src/main/voice/service';
import { chmod, mkdir, mkdtemp, readFile, readdir, rm, stat, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CH, LOW_SPACE_BYTES, migrateSettings, migrateSettingsV1toV2, migrateSettingsV2toV3, type FolderCheck, type Grant } from '../../src/shared/schema';
import { SettingsStore } from '../../src/main/storage/settings';
import { APP_CACHE_DIR, cacheBytes, checkFolder, clearCache } from '../../src/main/storage/folders';
import { createRouter, type SenderInfo } from '../../src/main/ipc/router';
import { createHandlers, makeAuthorizeD2, type DialogPort } from '../../src/main/ipc/handlers';
import { GrantStore } from '../../src/main/grants';
import { ProjectService } from '../../src/main/project/service';
import { createTaskService } from '../../src/main/tasks/service';
import { createExportService } from '../../src/main/export/service';

let dir: string;
const log = { warn: vi.fn(), info: vi.fn(), error: vi.fn(), debug: vi.fn(), file: 'x' };
const stores: SettingsStore[] = [];
const make = () => {
  const s = new SettingsStore({ appDataDir: dir, appVersion: '0.2.0', log, coalesceMs: 20 });
  stores.push(s);
  return s;
};
const file = () => join(dir, 'settings.json');
const v1 = (shortcuts: Record<string, string[]> = {}) => JSON.stringify({ format: 'motionstudio.settings', schemaVersion: 1, savedBy: '0.1.0', shortcuts });
const v2 = (storage: Record<string, unknown>, shortcuts: Record<string, string[]> = {}) =>
  JSON.stringify({ format: 'motionstudio.settings', schemaVersion: 2, savedBy: '0.2.0', storage, shortcuts });
const until = (cond: () => boolean | Promise<boolean>) => vi.waitFor(async () => expect(await cond()).toBe(true), { timeout: 5000, interval: 10 });
/** Read-only folders cannot be made on Windows, nor for root, which ignores modes (readiness report §3). */
const canMakeReadOnly = process.platform !== 'win32' && process.getuid?.() !== 0;

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'ms-folders-'));
});
afterEach(async () => {
  for (const s of stores.splice(0)) s.dispose();
  await chmod(join(dir, 'ro'), 0o755).catch(() => undefined);
  await rm(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
});

describe('settings schema versions and their migrations (DATABASE_SCHEMA §6, §7)', () => {
  it('migrates a version 1 object purely: storage added empty, the input unchanged, anything else returned as is', () => {
    const input = JSON.parse(v1({ 'timeline.split': ['Mod+KeyB'] }));
    const copy = structuredClone(input);
    expect(migrateSettingsV1toV2(input)).toEqual({ ...copy, schemaVersion: 2, storage: {} });
    expect(input).toEqual(copy);
    for (const other of [JSON.parse(v2({})), { format: 'other', schemaVersion: 1 }, null, [1], 'x']) expect(migrateSettingsV1toV2(other)).toBe(other);
  });

  it('reads a version 1 file, keeps its shortcuts, and does not write until the next change', async () => {
    const text = v1({ 'timeline.split': ['Mod+KeyB'] });
    await writeFile(file(), text);
    const before = await stat(file());
    const s = make();
    await s.load();
    expect(s.snapshot()).toMatchObject({ settings: { shortcuts: { 'timeline.split': ['Mod+KeyB'] }, storage: { projectsFolder: null, exportsFolder: null } }, notice: null, save: 'saved' });
    await s.flush();
    expect(await readFile(file(), 'utf8')).toBe(text);
    expect((await stat(file())).mtimeMs).toBe(before.mtimeMs);

    s.setFolder('projectsFolder', dir);
    await until(() => s.snapshot().save === 'saved');
    expect(JSON.parse(await readFile(file(), 'utf8'))).toEqual({
      format: 'motionstudio.settings',
      schemaVersion: 3,
      savedBy: '0.2.0',
      storage: { projectsFolder: dir },
      shortcuts: { 'timeline.split': ['Mod+KeyB'] },
    });
    expect(await readFile(`${file()}.bak`, 'utf8')).toBe(text); // the version 1 file is the backup
  });

  it('migrates a version 2 object purely: only the number changes, and anything else is returned as is (DEV-230)', () => {
    const input = JSON.parse(v2({ projectsFolder: '/p', exportsFolder: '/e' }, { 'timeline.split': ['Mod+KeyB'] }));
    const copy = structuredClone(input);
    expect(migrateSettingsV2toV3(input)).toEqual({ ...copy, schemaVersion: 3 });
    expect(input).toEqual(copy);
    // Version 2 had no library folder, so a file that says otherwise is left for validation to refuse.
    for (const other of [JSON.parse(v1()), JSON.parse(v2({ libraryFolder: '/l' })), { ...copy, schemaVersion: 3 }, { format: 'other', schemaVersion: 2 }, null, [2], 'x']) expect(migrateSettingsV2toV3(other)).toBe(other);
    expect(migrateSettings(JSON.parse(v1({ 'timeline.split': ['Mod+KeyB'] })))).toMatchObject({ schemaVersion: 3, storage: {}, shortcuts: { 'timeline.split': ['Mod+KeyB'] } });
  });

  it('reads a version 2 file with its folders and shortcuts, and writes version 3 only at the next change (DEV-230)', async () => {
    const [projects, exportsDir, library] = [join(dir, 'P'), join(dir, 'E'), join(dir, 'My templates')];
    const text = v2({ projectsFolder: projects, exportsFolder: exportsDir }, { 'timeline.split': ['Mod+KeyB'] });
    await writeFile(file(), text);
    const s = make();
    await s.load();
    expect(s.snapshot()).toMatchObject({
      settings: { shortcuts: { 'timeline.split': ['Mod+KeyB'] }, storage: { projectsFolder: { displayName: 'P' }, exportsFolder: { displayName: 'E' }, libraryFolder: null } },
      notice: null,
      save: 'saved',
    });
    await s.flush();
    expect(await readFile(file(), 'utf8')).toBe(text);

    s.setFolder('libraryFolder', library);
    await until(() => s.snapshot().save === 'saved');
    expect(JSON.parse(await readFile(file(), 'utf8'))).toEqual({
      format: 'motionstudio.settings',
      schemaVersion: 3,
      savedBy: '0.2.0',
      storage: { projectsFolder: projects, exportsFolder: exportsDir, libraryFolder: library },
      shortcuts: { 'timeline.split': ['Mod+KeyB'] },
    });
    expect(await readFile(`${file()}.bak`, 'utf8')).toBe(text);
    const again = make();
    await again.load();
    expect(again.folderPath('libraryFolder')).toBe(library);
    expect(again.snapshot().settings.storage.libraryFolder).toEqual({ displayName: 'My templates' });
    expect(JSON.stringify(again.snapshot())).not.toContain(JSON.stringify(dir).slice(1, -1));
  });

  it('restores a version 1 backup when settings.json is damaged, migrated', async () => {
    await writeFile(`${file()}.bak`, v1({ 'timeline.split': ['Mod+KeyB'] }));
    await writeFile(file(), '{damaged');
    const s = make();
    await s.load();
    expect(s.snapshot()).toMatchObject({ settings: { shortcuts: { 'timeline.split': ['Mod+KeyB'] } }, notice: 'restored' });
    await until(() => s.snapshot().save === 'saved');
    expect(JSON.parse(await readFile(file(), 'utf8'))).toMatchObject({ schemaVersion: 3, storage: {} });
  });

  it('keeps folders in main: the snapshot carries each folder name, never its path (IPC_SPEC §6)', async () => {
    const projects = join(dir, 'My Projects');
    await writeFile(file(), v2({ projectsFolder: projects }));
    const s = make();
    await s.load();
    expect(s.snapshot().settings.storage).toEqual({ projectsFolder: { displayName: 'My Projects' }, exportsFolder: null, libraryFolder: null });
    expect(JSON.stringify(s.snapshot())).not.toContain(dir);
    expect(s.folderPath('projectsFolder')).toBe(projects);
    expect(s.folderPath('exportsFolder')).toBeUndefined();
  });

  it('treats a relative or NUL path, an unknown storage key or a missing storage section as damaged', async () => {
    for (const body of [
      v2({ projectsFolder: 'relative/path' }),
      v2({ projectsFolder: `${dir}\u0000x` }),
      v2({ modelsFolder: dir }),
      v2({ libraryFolder: dir }),
      v2({ projectsFolder: 'x'.repeat(5000) }),
      JSON.stringify({ format: 'motionstudio.settings', schemaVersion: 3, savedBy: '0.2.0', storage: { libraryFolder: 'relative/path' }, shortcuts: {} }),
      JSON.stringify({ format: 'motionstudio.settings', schemaVersion: 2, savedBy: '0.2.0', shortcuts: {} }),
    ]) {
      await rm(dir, { recursive: true, force: true });
      await mkdir(dir);
      await writeFile(file(), body);
      const s = make();
      await s.load();
      expect(s.snapshot().notice, body.slice(0, 80)).toBe('damaged');
      expect(s.folderPath('projectsFolder')).toBeUndefined();
    }
  });

  it('resets the storage section and clears one folder', async () => {
    await writeFile(file(), v2({ projectsFolder: dir, exportsFolder: dir }));
    const s = make();
    await s.load();
    s.setFolder('exportsFolder', null);
    expect(s.snapshot().settings.storage).toEqual({ projectsFolder: { displayName: expect.any(String) }, exportsFolder: null, libraryFolder: null });
    expect(s.reset('storage').ok).toBe(true);
    expect(s.snapshot().settings.storage).toEqual({ projectsFolder: null, exportsFolder: null, libraryFolder: null });
    await until(() => s.snapshot().save === 'saved');
    expect(JSON.parse(await readFile(file(), 'utf8')).storage).toEqual({});
  });
});

describe('the folder check (SYS-05 AC2)', () => {
  it('accepts a writable folder, reports its free space, and leaves no probe file behind', async () => {
    const c = await checkFolder(dir);
    expect(c.state === 'ok' || c.state === 'lowSpace').toBe(true);
    expect(typeof c.freeBytes).toBe('number');
    expect(c.freeBytes).toBeGreaterThan(0);
    expect(await readdir(dir)).toEqual([]);
  });

  it('reports a missing folder, a file, and a path through a file as refused states', async () => {
    await writeFile(join(dir, 'f.txt'), 'x');
    expect(await checkFolder(join(dir, 'nope'))).toEqual({ state: 'missing', freeBytes: null });
    expect(await checkFolder(join(dir, 'f.txt'))).toEqual({ state: 'notAFolder', freeBytes: null });
    expect((await checkFolder(join(dir, 'f.txt', 'below'))).state).toBe('missing');
  });

  it('warns below 1 GiB free, and keeps the folder usable', async () => {
    expect(await checkFolder(dir, { free: async () => LOW_SPACE_BYTES - 1 })).toEqual({ state: 'lowSpace', freeBytes: LOW_SPACE_BYTES - 1 });
    expect(await checkFolder(dir, { free: async () => LOW_SPACE_BYTES })).toEqual({ state: 'ok', freeBytes: LOW_SPACE_BYTES });
    expect(await checkFolder(dir, { free: async () => null })).toEqual({ state: 'ok', freeBytes: null });
  });

  it.skipIf(!canMakeReadOnly)('refuses a folder it cannot write to', async () => {
    const ro = join(dir, 'ro');
    await mkdir(ro);
    await chmod(ro, 0o555);
    expect((await checkFolder(ro)).state).toBe('notWritable');
    expect(await readdir(ro)).toEqual([]);
  });
});

/** `junction` needs no rights on Windows, where `dir` links need developer mode; elsewhere both make a link (security review F2). */
describe.each(['dir', 'junction'] as const)('the app cache (IPC-75), %s links', (linkType) => {
  it('measures and clears only what is inside app-cache, removing links without following them', async () => {
    const cache = join(dir, APP_CACHE_DIR);
    const outside = join(dir, 'outside');
    await mkdir(join(cache, 'nested'), { recursive: true });
    await mkdir(outside);
    await writeFile(join(cache, 'a.bin'), Buffer.alloc(1000));
    await writeFile(join(cache, 'nested', 'b.bin'), Buffer.alloc(500));
    await writeFile(join(outside, 'keep.bin'), Buffer.alloc(300));
    let linked = true;
    await symlink(outside, join(cache, 'link'), linkType).catch(() => void (linked = false));
    const before = await cacheBytes(dir);
    expect(before).toBeGreaterThanOrEqual(1500);
    expect(before).toBeLessThan(1500 + 300); // the link's target is not counted
    const r = await clearCache(dir);
    expect(r.removedBytes).toBe(before);
    expect(await readdir(cache)).toEqual([]);
    expect(await readFile(join(outside, 'keep.bin'))).toHaveLength(300);
    expect(linked || (process.platform === 'win32' && linkType === 'dir')).toBe(true);
  });

  it('is 0 and clears nothing when app-cache is missing or is itself a link', async () => {
    expect(await cacheBytes(dir)).toBe(0);
    expect(await clearCache(dir)).toEqual({ removedBytes: 0 });
    const outside = join(dir, 'outside');
    await mkdir(outside);
    await writeFile(join(outside, 'keep.bin'), Buffer.alloc(300));
    const made = await symlink(outside, join(dir, APP_CACHE_DIR), linkType).then(
      () => true,
      () => false,
    );
    if (!made) {
      expect(process.platform === 'win32' && linkType === 'dir').toBe(true); // only dir links need rights
      return;
    }
    expect(await cacheBytes(dir)).toBe(0);
    expect(await clearCache(dir)).toEqual({ removedBytes: 0 });
    expect(await readdir(outside)).toEqual(['keep.bin']);
  });
});

describe('the folder and storage channels (IPC-52, IPC-75, IPC-77)', () => {
  type Frame = { id: 'editor' | 'editor2' | 'export' };
  const ids = { editor: 1, editor2: 3, export: 2 } as const;
  const resolve = (f: Frame): SenderInfo => ({ windowId: ids[f.id], role: f.id === 'export' ? 'export' : 'editor' });
  const EDITOR: Frame = { id: 'editor' };

  async function setup(pick: () => string | null, extra: { checkReuseMs?: number; now?: () => number; checkFolder?: (p: string) => Promise<FolderCheck> } = { checkReuseMs: 0 }) {
    const settings = make();
    await settings.load();
    const grants = new GrantStore();
    const service = new ProjectService({ appDataDir: join(dir, 'unused'), appVersion: '0.1.0', now: () => new Date(), trash: async () => undefined, decodes: () => null, log });
    const started: { title: string; startIn: string | undefined }[] = [];
    const saved: (string | undefined)[] = [];
    const dialogs: DialogPort = {
      chooseFolder: async (_w, title, startIn) => {
        started.push({ title, startIn });
        return pick();
      },
      openImages: async () => [],
      saveVideo: async (_w, _n, startIn) => {
        saved.push(startIn);
        return null;
      },
    };
    const h = createHandlers({
      appVersion: '0.1.0',
      versions: { electron: '45.7.0', chrome: '1', node: '1' },
      platform: 'darwin',
      openExternal: async () => undefined,
      log,
      autosaveSeconds: 120,
      grants,
      service,
      dialogs,
      tasks: createTaskService({ newId: () => 't1' }),
      exports: createExportService({ tasks: createTaskService({ newId: () => 't2' }), encoder: () => false, context: async () => null, jobDeps: () => null }),
      settings,
      appDataDir: dir,
      voice: new VoiceService(service, null, 'not installed in tests', log),
      sendTo: () => undefined,
      templates: {} as never,
      ...extra,
      quit: () => undefined,
    });
    const router = createRouter<Frame>({
      resolveSender: resolve,
      invokeHandlers: h.invoke,
      sendHandlers: h.send,
      confirmD3: async () => false,
      authorizeD2: makeAuthorizeD2(grants, service),
      log,
      checkResponses: true,
    });
    const grant = async (purpose: 'settingsFolder' | 'project', frame: Frame = EDITOR) => {
      const r = await router.invoke(CH.dialogsChooseFolder, frame, { purpose });
      if (!r.ok || !r.value) throw new Error('no grant');
      return r.value as Grant;
    };
    return { router, settings, grants, started, saved, grant };
  }

  it('issues a settingsFolder grant, sets the folder, and returns its name and check, never its path', async () => {
    const target = join(dir, 'Exports');
    await mkdir(target);
    const { router, settings, grant } = await setup(() => target);
    const g = await grant('settingsFolder');
    expect(g).toMatchObject({ kind: 'folder', purpose: 'settingsFolder', displayName: 'Exports' });
    const r = await router.invoke(CH.settingsSetFolder, EDITOR, { key: 'exportsFolder', folder: g });
    expect(r).toMatchObject({ ok: true, value: { saved: true, check: { state: expect.stringMatching(/^(ok|lowSpace)$/) }, snapshot: { settings: { storage: { exportsFolder: { displayName: 'Exports' } } } } } });
    expect(JSON.stringify(r)).not.toContain(dir);
    expect(settings.folderPath('exportsFolder')).toBe(target);
    await until(() => settings.snapshot().save === 'saved');
    expect(JSON.parse(await readFile(file(), 'utf8')).storage).toEqual({ exportsFolder: target });
  });

  it('does not save a folder that is gone by the time it is set (SYS-05 AC2)', async () => {
    const target = join(dir, 'gone');
    await mkdir(target);
    const { router, settings, grant } = await setup(() => target);
    const g = await grant('settingsFolder');
    await rm(target, { recursive: true });
    const r = await router.invoke(CH.settingsSetFolder, EDITOR, { key: 'projectsFolder', folder: g });
    expect(r).toMatchObject({ ok: true, value: { saved: false, check: { state: 'missing' }, snapshot: { settings: { storage: { projectsFolder: null } } } } });
    expect(settings.folderPath('projectsFolder')).toBeUndefined();
    expect(settings.snapshot().seq).toBe(0);
  });

  it('refuses a project grant, another window’s grant, a forged token and the export window (D2)', async () => {
    const { router, settings, grant } = await setup(() => dir);
    const project = await grant('project');
    const other = await grant('settingsFolder', { id: 'editor2' });
    const forged: Grant = { token: 'A'.repeat(22), kind: 'folder', purpose: 'settingsFolder', displayName: 'x' };
    for (const folder of [project, other, forged, { ...other, kind: 'openFile' as const }]) {
      const r = await router.invoke(CH.settingsSetFolder, EDITOR, { key: 'projectsFolder', folder });
      expect(r.ok === false && r.error.code).toBe('E_GRANT');
    }
    for (const [ch, payload] of [
      [CH.settingsSetFolder, { key: 'projectsFolder', folder: null }],
      [CH.storageUsage, undefined],
      [CH.storageClearCache, undefined],
    ] as const) {
      const r = await router.invoke(ch, { id: 'export' }, payload);
      expect(r.ok === false && r.error.code, ch).toBe('E_SENDER');
    }
    for (const bad of [{ key: 'modelsFolder', folder: null }, { key: 'projectsFolder' }, { key: 'projectsFolder', folder: null, path: dir }]) {
      const r = await router.invoke(CH.settingsSetFolder, EDITOR, bad);
      expect(r.ok === false && r.error.code, JSON.stringify(bad)).toBe('E_INVALID');
    }
    expect(settings.snapshot().seq).toBe(0);
  });

  it('clears a folder with null', async () => {
    const { router, settings, grant } = await setup(() => dir);
    await router.invoke(CH.settingsSetFolder, EDITOR, { key: 'projectsFolder', folder: await grant('settingsFolder') });
    const r = await router.invoke(CH.settingsSetFolder, EDITOR, { key: 'projectsFolder', folder: null });
    expect(r).toMatchObject({ ok: true, value: { saved: true, check: null, snapshot: { settings: { storage: { projectsFolder: null } } } } });
    expect(settings.folderPath('projectsFolder')).toBeUndefined();
  });

  it('starts the project and export dialogs in their folders only while the folders pass the check (DEV-063 Q5)', async () => {
    const projects = join(dir, 'P');
    const exportsDir = join(dir, 'E');
    await mkdir(projects);
    await mkdir(exportsDir);
    await writeFile(file(), v2({ projectsFolder: projects, exportsFolder: exportsDir }));
    const { router, started, saved } = await setup(() => null);
    await router.invoke(CH.dialogsChooseFolder, EDITOR, { purpose: 'project' });
    await router.invoke(CH.dialogsSaveFile, EDITOR, { purpose: 'exportOutput', suggestedName: 'a.mp4' });
    await router.invoke(CH.dialogsChooseFolder, EDITOR, { purpose: 'settingsFolder' });
    await rm(projects, { recursive: true });
    await rm(exportsDir, { recursive: true });
    await router.invoke(CH.dialogsChooseFolder, EDITOR, { purpose: 'project' });
    await router.invoke(CH.dialogsSaveFile, EDITOR, { purpose: 'exportOutput', suggestedName: 'a.mp4' });
    expect(started.map((s) => s.startIn)).toEqual([projects, undefined, undefined]);
    expect(saved).toEqual([exportsDir, undefined]);
  });

  it('reuses a folder check for 5 s in IPC-75 and the dialogs, but checks afresh when a folder is set (security review F1)', async () => {
    await writeFile(file(), v2({ projectsFolder: dir }));
    let t = 1000;
    let calls = 0;
    const counted = async (p: string) => {
      calls += 1;
      return checkFolder(p);
    };
    const { router, grant } = await setup(() => dir, { checkFolder: counted, now: () => t });
    for (let i = 0; i < 3; i++) await router.invoke(CH.storageUsage, EDITOR, undefined);
    await router.invoke(CH.dialogsChooseFolder, EDITOR, { purpose: 'project' });
    expect(calls).toBe(1);
    t += 4999;
    await router.invoke(CH.storageUsage, EDITOR, undefined);
    expect(calls).toBe(1);
    t += 1;
    await router.invoke(CH.storageUsage, EDITOR, undefined);
    expect(calls).toBe(2);
    await router.invoke(CH.settingsSetFolder, EDITOR, { key: 'projectsFolder', folder: await grant('settingsFolder') });
    expect(calls).toBe(3);
    await router.invoke(CH.storageUsage, EDITOR, undefined);
    expect(calls).toBe(3); // the fresh check is the one reused
  });

  it('reports usage with each folder’s check, and clears the app cache (IPC-75)', async () => {
    await mkdir(join(dir, APP_CACHE_DIR));
    await writeFile(join(dir, APP_CACHE_DIR, 'x.bin'), Buffer.alloc(2048));
    await writeFile(file(), v2({ projectsFolder: dir, exportsFolder: join(dir, 'missing') }));
    const { router } = await setup(() => null);
    const u = await router.invoke(CH.storageUsage, EDITOR, undefined);
    expect(u).toMatchObject({
      ok: true,
      value: { cacheBytes: 2048, modelsBytes: 0, folders: { projectsFolder: { state: expect.stringMatching(/^(ok|lowSpace)$/) }, exportsFolder: { state: 'missing', freeBytes: null }, libraryFolder: null } },
    });
    expect(u.ok && typeof (u.value as { freeBytes: unknown }).freeBytes).toBe('number');
    expect(JSON.stringify(u)).not.toContain(dir);
    expect(await router.invoke(CH.storageClearCache, EDITOR, undefined)).toEqual({ ok: true, value: { removedBytes: 2048 } });
    expect(await readdir(join(dir, APP_CACHE_DIR))).toEqual([]);
    expect(await router.invoke(CH.storageClearCache, EDITOR, 'x')).toMatchObject({ ok: false, error: { code: 'E_INVALID' } });
  });
});
