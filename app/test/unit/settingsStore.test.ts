// DEV-059 (SYS-05 AC1; DEC-023; SECURITY.md §3, M8 note): the settings service against a real temporary folder,
// and its three channels through the IPC router.
import { VoiceService } from '../../src/main/voice/service';
import { mkdir, mkdtemp, readFile, readdir, rm, stat, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CH, SETTINGS_IPC_MAX_BYTES, type SettingsSnapshot } from '../../src/shared/schema';
import { SettingsStore, checkShortcuts } from '../../src/main/storage/settings';
import { createRouter, type SenderInfo } from '../../src/main/ipc/router';
import { createHandlers, makeAuthorizeD2 } from '../../src/main/ipc/handlers';
import { GrantStore } from '../../src/main/grants';
import { ProjectService } from '../../src/main/project/service';
import { createTaskService } from '../../src/main/tasks/service';
import { createExportService } from '../../src/main/export/service';

let dir: string;
const logs: unknown[] = [];
const log = {
  warn: vi.fn((...a: unknown[]) => void logs.push(a)),
  info: vi.fn((...a: unknown[]) => void logs.push(a)),
  error: vi.fn((...a: unknown[]) => void logs.push(a)),
  debug: vi.fn(),
  file: 'x',
};
const stores: SettingsStore[] = [];
const make = (over: Partial<ConstructorParameters<typeof SettingsStore>[0]> = {}) => {
  const s = new SettingsStore({ appDataDir: dir, appVersion: '0.1.0', log, coalesceMs: 40, ...over });
  stores.push(s);
  return s;
};
const file = () => join(dir, 'settings.json');
const saved = (shortcuts: Record<string, string[]>, extra: Record<string, unknown> = {}) =>
  JSON.stringify({ format: 'motionstudio.settings', schemaVersion: 1, savedBy: '0.1.0', shortcuts, ...extra });
const until = (cond: () => boolean | Promise<boolean>) => vi.waitFor(async () => expect(await cond()).toBe(true), { timeout: 5000, interval: 10 });

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'ms-settings-'));
  logs.length = 0;
});
afterEach(async () => {
  for (const s of stores.splice(0)) s.dispose();
  await rm(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
});

describe('the settings service (DEC-023, DATABASE_SCHEMA §5.1 and §6)', () => {
  it('starts from defaults when there is no file, and writes nothing until a change', async () => {
    const s = make();
    await s.load();
    expect(s.snapshot()).toEqual({ settings: { shortcuts: {}, storage: { projectsFolder: null, exportsFolder: null, libraryFolder: null } }, save: 'saved', notice: null, seq: 0 });
    expect(await readdir(dir)).toEqual([]);
  });

  it('keeps a change in the app data folder, in a fixed key order, and reads it back (SYS-05 AC1)', async () => {
    const s = make();
    await s.load();
    const r = s.setShortcuts({ 'timeline.split': ['Mod+KeyB'], 'keyframe.add': [] });
    expect(r.ok && r.value.save).toBe('saving');
    await until(() => s.snapshot().save === 'saved');
    const text = await readFile(file(), 'utf8');
    expect(JSON.parse(text)).toEqual({ format: 'motionstudio.settings', schemaVersion: 3, savedBy: '0.1.0', storage: {}, shortcuts: { 'keyframe.add': [], 'timeline.split': ['Mod+KeyB'] } });
    expect(text.indexOf('keyframe.add')).toBeLessThan(text.indexOf('timeline.split'));
    const again = make();
    await again.load();
    expect(again.snapshot().settings.shortcuts).toEqual({ 'keyframe.add': [], 'timeline.split': ['Mod+KeyB'] });
    expect(again.snapshot().notice).toBeNull();
  });

  it('resets a section to the defaults', async () => {
    await writeFile(file(), saved({ 'timeline.split': ['Mod+KeyB'] }));
    const s = make();
    await s.load();
    const r = s.reset('shortcuts');
    expect(r.ok && r.value.settings.shortcuts).toEqual({});
    await s.flush();
    expect(JSON.parse(await readFile(file(), 'utf8')).shortcuts).toEqual({});
  });

  it('coalesces writes, and loses no change that arrives together or during a write', async () => {
    let writes = 0;
    let release!: () => void;
    let hold = false;
    const s = make({
      coalesceMs: 60,
      hook: async (step) => {
        if (step !== 'written') return;
        writes += 1;
        if (hold) await new Promise<void>((r) => (release = r));
      },
    });
    await s.load();
    s.setShortcuts({ 'timeline.split': ['Mod+KeyB'] });
    s.setShortcuts({ 'timeline.split': ['Mod+KeyJ'] }); // same tick
    s.setShortcuts({ 'timeline.split': ['Mod+KeyU'] });
    await until(() => s.snapshot().save === 'saved');
    expect(writes).toBe(1);
    expect(JSON.parse(await readFile(file(), 'utf8')).shortcuts).toEqual({ 'timeline.split': ['Mod+KeyU'] });

    // A change while a write is on its way: the write ends, then the change is written too.
    hold = true;
    s.setShortcuts({ 'timeline.split': ['Mod+KeyH'] });
    await until(() => writes === 2);
    s.setShortcuts({ 'timeline.split': ['Mod+KeyM'] });
    hold = false;
    release();
    await until(() => s.snapshot().save === 'saved');
    expect(writes).toBe(3);
    expect(JSON.parse(await readFile(file(), 'utf8')).shortcuts).toEqual({ 'timeline.split': ['Mod+KeyM'] });
  });

  it('writes a waiting change when flushed (quit)', async () => {
    const s = make({ coalesceMs: 60_000 });
    await s.load();
    s.setShortcuts({ 'timeline.split': ['Mod+KeyB'] });
    expect(s.pending).toBe(true);
    await s.flush();
    expect(s.pending).toBe(false);
    expect(JSON.parse(await readFile(file(), 'utf8')).shortcuts).toEqual({ 'timeline.split': ['Mod+KeyB'] });
  });

  it('refuses unknown action IDs, __proto__, fixed actions, reserved bindings, repeats, conflicts and malformed bindings', () => {
    const bad: unknown[] = [
      { 'no.suchAction': ['Mod+KeyB'] },
      JSON.parse('{"__proto__": ["Mod+KeyB"]}'),
      JSON.parse('{"timeline.split": ["Mod+KeyB"], "constructor": []}'),
      { 'edit.undo': ['Mod+KeyU'] },
      { 'timeline.split': ['Mod+KeyR'] },
      { 'timeline.split': ['Mod+Alt+KeyB'] },
      { 'timeline.split': ['Mod+KeyB', 'Mod+KeyB'] },
      { 'timeline.split': ['Mod+KeyB', 'Mod+KeyJ', 'Mod+KeyU'] },
      { 'timeline.split': ['KeyK'] }, // Add keyframe, same scope
      { 'timeline.split': ['Shift+Mod+KeyB'] }, // wrong modifier order
      { 'timeline.split': ['Ctrl+B'] },
      { 'timeline.split': 'Mod+KeyB' },
    ];
    for (const b of bad) expect(checkShortcuts(b).ok, JSON.stringify(b)).toBe(false);
    expect(checkShortcuts({ 'timeline.split': ['Mod+KeyB'], 'timeline.snap': [] }).ok).toBe(true);
    // Sibling scopes may share a binding (DEC-047 item 4): Preview's Mute and the editor's Split.
    expect(checkShortcuts({ 'timeline.split': ['KeyM'] }).ok).toBe(true);
  });

  it('refuses invalid shortcuts from a caller without changing anything', async () => {
    const s = make();
    await s.load();
    const r = s.setShortcuts({ 'timeline.split': ['Mod+KeyR'] });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.error.code).toBe('E_INVALID');
      expect(JSON.stringify(r.error)).not.toContain('Mod+KeyR');
    }
    expect(s.snapshot()).toMatchObject({ settings: { shortcuts: {} }, save: 'saved', seq: 0 });
  });

  it('sets aside a damaged file and starts from defaults', async () => {
    for (const body of ['{not json', saved({ 'no.suchAction': ['Mod+KeyB'] }), saved({}, { general: {} }), '{"format":"motionstudio.settings","schemaVersion":1,"savedBy":"x","shortcuts":{"__proto__":[]}}']) {
      await rm(dir, { recursive: true, force: true });
      await mkdir(dir);
      await writeFile(file(), body);
      const s = make();
      await s.load();
      expect(s.snapshot()).toMatchObject({ settings: { shortcuts: {} }, notice: 'damaged', save: 'saved' });
      const names = await readdir(dir);
      expect(names.some((n) => /^settings\.corrupt-\d+\.json$/.test(n)), body).toBe(true);
      expect(names).not.toContain('settings.json');
    }
  });

  it('refuses an oversized file before reading it', async () => {
    await writeFile(file(), saved({}) + ' '.repeat(300 * 1024));
    const s = make();
    await s.load();
    expect(s.snapshot().notice).toBe('damaged');
    expect((await readdir(dir)).some((n) => n.startsWith('settings.corrupt-'))).toBe(true);
    expect(logs.flat().some((l) => JSON.stringify(l).includes('too large'))).toBe(true);
  });

  it('restores the backup of a damaged file and writes it back', async () => {
    await writeFile(`${file()}.bak`, saved({ 'timeline.split': ['Mod+KeyB'] }));
    await writeFile(file(), '{damaged');
    const s = make();
    await s.load();
    expect(s.snapshot()).toMatchObject({ settings: { shortcuts: { 'timeline.split': ['Mod+KeyB'] } }, notice: 'restored' });
    await s.flush();
    expect(JSON.parse(await readFile(file(), 'utf8')).shortcuts).toEqual({ 'timeline.split': ['Mod+KeyB'] });
  });

  it('writes nothing when a damaged file cannot be set aside', async () => {
    await writeFile(file(), '{damaged');
    const s = make({ setAside: async () => Promise.reject(Object.assign(new Error(`EBUSY: ${file()}`), { code: 'EBUSY' })) });
    await s.load();
    expect(s.snapshot()).toMatchObject({ notice: 'damaged', save: 'readOnly' });
    expect(s.setShortcuts({ 'timeline.split': ['Mod+KeyB'] }).ok).toBe(true); // applies for this session only
    await s.flush();
    expect(await readFile(file(), 'utf8')).toBe('{damaged');
    expect(await readdir(dir)).toEqual(['settings.json']);
  });

  it('opens a newer file read-only and leaves it byte-identical after changes and quit (DATABASE_SCHEMA §6)', async () => {
    const newer = JSON.stringify({ format: 'motionstudio.settings', schemaVersion: 4, savedBy: '9.0.0', shortcuts: { 'timeline.split': ['Mod+KeyB'] }, future: { x: 1 } });
    await writeFile(file(), newer);
    const before = await stat(file());
    const s = make();
    await s.load();
    expect(s.snapshot()).toMatchObject({ settings: { shortcuts: {} }, notice: 'newer', save: 'readOnly' });
    expect(s.setShortcuts({ 'timeline.split': ['Mod+KeyJ'] }).ok).toBe(true);
    expect(s.reset('shortcuts').ok).toBe(true);
    await s.flush();
    expect(await readFile(file(), 'utf8')).toBe(newer);
    expect((await stat(file())).mtimeMs).toBe(before.mtimeMs);
    expect(await readdir(dir)).toEqual(['settings.json']);
  });

  it('reads the version first: a newer file with a key this version refuses is newer, not damaged (security review F3)', async () => {
    const newer = '{"format":"motionstudio.settings","schemaVersion":4,"savedBy":"9.0.0","shortcuts":{},"constructor":{"x":1}}';
    await writeFile(file(), newer);
    const s = make();
    await s.load();
    expect(s.snapshot()).toMatchObject({ notice: 'newer', save: 'readOnly' });
    await s.flush();
    expect(await readFile(file(), 'utf8')).toBe(newer);
    expect(await readdir(dir)).toEqual(['settings.json']);
  });

  it('changes nothing when a damaged file has a backup from a newer version (F3)', async () => {
    const bak = JSON.stringify({ format: 'motionstudio.settings', schemaVersion: 4, savedBy: '9.0.0', shortcuts: {} });
    await writeFile(`${file()}.bak`, bak);
    await writeFile(file(), '{damaged');
    const s = make();
    await s.load();
    expect(s.snapshot()).toMatchObject({ settings: { shortcuts: {} }, notice: 'newer', save: 'readOnly' });
    s.setShortcuts({ 'timeline.split': ['Mod+KeyB'] });
    await s.flush();
    expect(await readFile(file(), 'utf8')).toBe('{damaged');
    expect(await readFile(`${file()}.bak`, 'utf8')).toBe(bak);
    expect((await readdir(dir)).sort()).toEqual(['settings.json', 'settings.json.bak']);
  });

  it('flush also writes a change that arrives while it writes (F1)', async () => {
    let s!: SettingsStore;
    let once = true;
    s = make({
      coalesceMs: 60_000,
      hook: async (step) => {
        if (step !== 'written' || !once) return;
        once = false;
        s.setShortcuts({ 'timeline.split': ['Mod+KeyU'] }); // arrives during the flush's write
      },
    });
    await s.load();
    s.setShortcuts({ 'timeline.split': ['Mod+KeyB'] });
    await s.flush();
    expect(s.pending).toBe(false);
    expect(JSON.parse(await readFile(file(), 'utf8')).shortcuts).toEqual({ 'timeline.split': ['Mod+KeyU'] });
  });

  it('an older write that fails while a newer one succeeds leaves nothing unsaved (F5)', async () => {
    let release!: () => void;
    let first = true;
    const s = make({
      coalesceMs: 60_000,
      hook: async (step) => {
        if (step !== 'written' || !first) return;
        first = false;
        await new Promise<void>((r) => (release = r));
        throw Object.assign(new Error('EIO'), { code: 'EIO' });
      },
    });
    await s.load();
    s.setShortcuts({ 'timeline.split': ['Mod+KeyB'] });
    const older = s.flush();
    await until(() => typeof release === 'function');
    s.setShortcuts({ 'timeline.split': ['Mod+KeyU'] });
    const newer = s.flush();
    release();
    await Promise.all([older, newer]);
    expect(s.snapshot().save).toBe('saved');
    expect(s.pending).toBe(false);
    expect(JSON.parse(await readFile(file(), 'utf8')).shortcuts).toEqual({ 'timeline.split': ['Mod+KeyU'] });
  });

  it('refuses a folder or a link instead of a regular file, and writes nothing', async () => {
    await mkdir(file());
    const s = make();
    await s.load();
    expect(s.snapshot()).toMatchObject({ notice: 'notAFile', save: 'readOnly' });
    s.setShortcuts({ 'timeline.split': ['Mod+KeyB'] });
    await s.flush();
    expect((await stat(file())).isDirectory()).toBe(true);

    await rm(file(), { recursive: true });
    const target = join(dir, 'elsewhere.json');
    await writeFile(target, saved({ 'timeline.split': ['Mod+KeyB'] }));
    try {
      await symlink(target, file(), 'file');
    } catch (e) {
      // Windows allows symbolic links only with Developer Mode or elevation; the folder case above still ran.
      if ((e as NodeJS.ErrnoException).code === 'EPERM') return;
      throw e;
    }
    const l = make();
    await l.load();
    expect(l.snapshot()).toMatchObject({ settings: { shortcuts: {} }, notice: 'notAFile', save: 'readOnly' });
  });

  it('reports a failed write, keeps the file as it was, and saves at the next change (atomic-write hook)', async () => {
    await writeFile(file(), saved({ 'timeline.split': ['Mod+KeyB'] }));
    let failAt: 'written' | 'synced' | 'backupCopied' | 'backedUp' | null = 'synced';
    const s = make({
      hook: async (step) => {
        if (step === failAt) throw Object.assign(new Error(`ENOSPC: no space, write '${file()}'`), { code: 'ENOSPC' });
      },
    });
    await s.load();
    for (const step of ['written', 'synced', 'backupCopied', 'backedUp'] as const) {
      failAt = step;
      s.setShortcuts({ 'timeline.split': ['Mod+KeyJ'] });
      await until(() => s.snapshot().save === 'failed');
      expect(JSON.parse(await readFile(file(), 'utf8')).shortcuts, step).toEqual({ 'timeline.split': ['Mod+KeyB'] });
      expect((await readdir(dir)).filter((n) => n.includes('.tmp-')), step).toEqual([]);
    }
    failAt = null;
    s.setShortcuts({ 'timeline.split': ['Mod+KeyU'] });
    await until(() => s.snapshot().save === 'saved');
    expect(JSON.parse(await readFile(file(), 'utf8')).shortcuts).toEqual({ 'timeline.split': ['Mod+KeyU'] });
  });

  it('puts no path or value in its logs', async () => {
    await writeFile(file(), '{damaged');
    const s = make({
      setAside: async () => Promise.reject(Object.assign(new Error(`EBUSY: ${file()}`), { code: 'EBUSY' })),
    });
    await s.load();
    const w = make({ appDataDir: dir, hook: async () => Promise.reject(Object.assign(new Error(`EACCES: ${file()}`), { code: 'EACCES' })) });
    await w.load();
    w.setShortcuts({ 'timeline.split': ['Mod+KeyB'] });
    await until(() => w.snapshot().save === 'failed' || w.snapshot().save === 'readOnly');
    const text = JSON.stringify(logs);
    expect(logs.length).toBeGreaterThan(0);
    expect(text).not.toContain(dir.replace(/\\/g, '\\\\'));
    expect(text).not.toContain(dir);
    expect(text).not.toContain('Mod+KeyB');
    expect(text).toMatch(/"store":"settings"/);
  });

  it('deletes set-aside files after 7 days', async () => {
    const now = Date.UTC(2026, 11, 15);
    await writeFile(join(dir, `settings.corrupt-${now - 8 * 86_400_000}.json`), 'old');
    await writeFile(join(dir, `settings.corrupt-${now - 86_400_000}.json`), 'recent');
    const s = make({ now: () => now });
    await s.load();
    expect(await readdir(dir)).toEqual([`settings.corrupt-${now - 86_400_000}.json`]);
  });

  it('tells every listener about each change and each finished write', async () => {
    const seen: SettingsSnapshot[] = [];
    const s = make({ onChange: (x) => void seen.push(x) });
    await s.load();
    s.setShortcuts({ 'timeline.split': ['Mod+KeyB'] });
    await until(() => seen.some((x) => x.save === 'saved'));
    expect(seen.map((x) => x.save)).toEqual(['saving', 'saved']);
    expect(seen.map((x) => x.seq)).toEqual([1, 2]);
  });
});

describe('the settings channels (IPC-70 to IPC-72, IPC_SPEC §7.8)', () => {
  type Frame = { id: 'editor' | 'export' };
  const resolve = (f: Frame): SenderInfo => ({ windowId: f.id === 'editor' ? 1 : 2, role: f.id });
  async function setup() {
    const settings = make();
    await settings.load();
    const grants = new GrantStore();
    const service = new ProjectService({ appDataDir: join(dir, 'unused'), appVersion: '0.1.0', now: () => new Date(), trash: async () => undefined, decodes: () => null, log });
    const h = createHandlers({
      appVersion: '0.1.0',
      versions: { electron: '45.7.0', chrome: '1', node: '1' },
      platform: 'win32',
      openExternal: async () => undefined,
      log,
      autosaveSeconds: 120,
      grants,
      service,
      dialogs: { chooseFolder: async () => null, openImages: async () => [], saveVideo: async () => null },
      tasks: createTaskService({ newId: () => 't1' }),
      exports: createExportService({ tasks: createTaskService({ newId: () => 't2' }), encoder: () => false, context: async () => null, jobDeps: () => null }),
      settings,
      appDataDir: dir,
      voice: new VoiceService(service, null, 'not installed in tests', log),
      sendTo: () => undefined,
      templates: {} as never,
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
    return { router, settings };
  }
  const EDITOR: Frame = { id: 'editor' };

  it('reads, changes and resets the shortcuts from the editor window', async () => {
    const { router } = await setup();
    const got = await router.invoke(CH.settingsGet, EDITOR, undefined);
    expect(got).toMatchObject({ ok: true, value: { settings: { shortcuts: {} }, save: 'saved' } });
    const set = await router.invoke(CH.settingsSet, EDITOR, { patch: { shortcuts: { 'timeline.split': ['Mod+KeyB'] } } });
    expect(set).toMatchObject({ ok: true, value: { settings: { shortcuts: { 'timeline.split': ['Mod+KeyB'] } }, save: 'saving' } });
    const reset = await router.invoke(CH.settingsReset, EDITOR, { section: 'shortcuts' });
    expect(reset).toMatchObject({ ok: true, value: { settings: { shortcuts: {} } } });
  });

  it('refuses the export window (E_SENDER)', async () => {
    const { router, settings } = await setup();
    for (const [ch, payload] of [
      [CH.settingsGet, undefined],
      [CH.settingsSet, { patch: { shortcuts: { 'timeline.split': ['Mod+KeyB'] } } }],
      [CH.settingsReset, { section: 'shortcuts' }],
    ] as const) {
      const r = await router.invoke(ch, { id: 'export' }, payload);
      expect(r.ok === false && r.error.code, ch).toBe('E_SENDER');
    }
    expect(settings.snapshot().seq).toBe(0);
  });

  it('refuses unknown keys, __proto__, unknown sections, other sections and bad bindings (SR-14)', async () => {
    const { router, settings } = await setup();
    const bad: unknown[] = [
      { patch: { shortcuts: {} }, extra: 1 },
      { patch: { general: { accent: 'teal' } } },
      { patch: { shortcuts: { 'timeline.split': ['Mod+KeyB'] }, storage: {} } },
      JSON.parse('{"patch":{"shortcuts":{"__proto__":["Mod+KeyB"]}}}'),
      JSON.parse('{"patch":{"__proto__":{"shortcuts":{}}}}'),
      { patch: { shortcuts: { 'no.suchAction': ['Mod+KeyB'] } } },
      { patch: { shortcuts: { 'timeline.split': ['Mod+KeyR'] } } },
      { patch: { shortcuts: { 'timeline.split': ['Mod+KeyB', 'Mod+KeyJ', 'Mod+KeyU'] } } },
      { patch: { shortcuts: { 'timeline.split': ['x'.repeat(33)] } } },
      { patch: { shortcuts: { '../../etc': ['Mod+KeyB'] } } },
    ];
    for (const b of bad) {
      const r = await router.invoke(CH.settingsSet, EDITOR, b);
      expect(r.ok === false && r.error.code, JSON.stringify(b)).toBe('E_INVALID');
    }
    for (const b of [{ section: 'general' }, { section: 'shortcuts', x: 1 }, JSON.parse('{"section":"shortcuts","__proto__":{}}')]) {
      const r = await router.invoke(CH.settingsReset, EDITOR, b);
      expect(r.ok === false && r.error.code, JSON.stringify(b)).toBe('E_INVALID');
    }
    expect(settings.snapshot()).toMatchObject({ settings: { shortcuts: {} }, seq: 0 });
  });

  it('refuses a payload over the 16 KB limit (IPC_SPEC §7.8)', async () => {
    const { router } = await setup();
    const big = { patch: { shortcuts: Object.fromEntries(Array.from({ length: 199 }, (_, i) => [`a${i}.${'b'.repeat(56)}`, ['Mod+KeyB', 'Mod+KeyJ']])) } };
    expect(JSON.stringify(big).length).toBeGreaterThan(SETTINGS_IPC_MAX_BYTES);
    const r = await router.invoke(CH.settingsSet, EDITOR, big);
    expect(r).toMatchObject({ ok: false, error: { code: 'E_INVALID', details: { problems: ['payload refused'] } } });
  });

  it('names no path or binding in its errors', async () => {
    const { router } = await setup();
    const r = await router.invoke(CH.settingsSet, EDITOR, { patch: { shortcuts: { 'timeline.split': ['Mod+KeyR'] } } });
    const text = JSON.stringify(r);
    expect(text).not.toContain('Mod+KeyR');
    expect(text).not.toContain(dir);
    expect(r).toMatchObject({ ok: false, error: { details: { problems: ['timeline.split: reserved'] } } });
  });
});
