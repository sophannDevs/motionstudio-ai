// ASSET-05 (DEV-240), main's part: a folder is listed without following links, the window gets grants and counts but
// never a path, too many files are refused with their number, and a file the project already has is skipped, not lost.
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readFile, readdir, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GrantStore } from '../../src/main/grants';
import { createHandlers, makeAuthorizeD2 } from '../../src/main/ipc/handlers';
import { createRouter, type SenderInfo } from '../../src/main/ipc/router';
import { createExportService } from '../../src/main/export/service';
import { listImportFolder } from '../../src/main/project/importFolder';
import { ProjectService } from '../../src/main/project/service';
import { SettingsStore } from '../../src/main/storage/settings';
import { createTaskService } from '../../src/main/tasks/service';
import { VoiceService } from '../../src/main/voice/service';
import { CH, IMPORT_MAX_FILES, NEW_PROJECT_DEFAULTS, type Asset, type Grant, type ImportFolder, type Result } from '../../src/shared/schema';
import { png } from '../support/images';

const log = { file: '', debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() };
const sha = (b: Uint8Array) => createHash('sha256').update(b).digest('hex');
const red = png(4, 4, [255, 0, 0, 255]);
const blue = png(4, 4, [0, 0, 255, 255]);

let root: string;
let media: string;
beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'ms-import-'));
  media = join(root, 'media');
  await mkdir(media);
});
afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});
const put = (files: Record<string, string | Uint8Array>) => Promise.all(Object.entries(files).map(([n, b]) => writeFile(join(media, n), b)));

function makeService(decodes: () => boolean | null = () => null) {
  return new ProjectService({ appDataDir: join(root, 'appdata'), appVersion: '0.1.0', now: () => new Date(), trash: async () => undefined, decodes, log });
}
async function withProject(service = makeService()) {
  await mkdir(join(root, 'appdata'), { recursive: true });
  await mkdir(join(root, 'projects'), { recursive: true });
  await service.init();
  const r = await service.create(1, join(root, 'projects'), 'Demo', NEW_PROJECT_DEFAULTS.settings);
  if (!r.ok) throw new Error(r.error.message);
  return { service, projectId: r.value.projectId, dir: join(root, 'projects', 'Demo.msproj') };
}
const value = <T>(r: Result<T>): T => {
  if (!r.ok) throw new Error(r.error.message);
  return r.value;
};

describe('listImportFolder', () => {
  it('takes the pictures and sounds directly inside, in name order, and counts the rest', async () => {
    await put({ 'pose 10.png': red, 'pose 2.PNG': red, 'voice.wav': 'x', 'photo.JPeG': 'x', 'notes.txt': 'x', 'logo.svg': 'x', '.hidden': 'x', '._pose 2.png': 'x', '.DS_Store': 'x', 'Thumbs.db': 'x' });
    await mkdir(join(media, 'deeper.png')); // a folder, whatever its name
    await writeFile(join(media, 'deeper.png', 'inside.png'), red);
    const f = await listImportFolder(media, 500);
    expect(f.files).toEqual(['photo.JPeG', 'pose 2.PNG', 'pose 10.png', 'voice.wav'].map((n) => join(media, n)));
    // notes.txt, logo.svg and .hidden; the three files the system makes by itself are not counted.
    expect({ total: f.total, others: f.others, links: f.links, folders: f.folders }).toEqual({ total: 4, others: 3, links: 0, folders: 1 });
  });

  it('above the limit it counts every file and names none', async () => {
    await put({ 'a.png': red, 'b.png': red, 'c.png': red, 'notes.txt': 'x' });
    expect(await listImportFolder(media, 2)).toEqual({ files: [], total: 3, others: 1, links: 0, folders: 0 });
    expect((await listImportFolder(media, 3)).files).toHaveLength(3);
  });

  it('does not follow a link to a folder', async () => {
    const outside = join(root, 'outside');
    await mkdir(outside);
    await writeFile(join(outside, 'secret.png'), red);
    await symlink(outside, join(media, 'linked'), process.platform === 'win32' ? 'junction' : 'dir');
    expect(await listImportFolder(media, 500)).toEqual({ files: [], total: 0, others: 0, links: 1, folders: 0 });
  });

  it('does not follow a link to a file', async (ctx) => {
    await writeFile(join(root, 'secret.png'), red);
    const made = await symlink(join(root, 'secret.png'), join(media, 'linked.png'), 'file').then(() => true, () => false);
    if (!made) return ctx.skip(); // Windows without the right to make links
    expect(await listImportFolder(media, 500)).toEqual({ files: [], total: 0, others: 0, links: 1, folders: 0 });
    // A link put in the place of a chosen file is refused when the file is read.
    const { service, projectId } = await withProject();
    const r = value(await service.importFiles(1, projectId, [join(media, 'linked.png')], 'copy'));
    expect(r).toMatchObject({ assets: [], failures: [{ name: 'linked.png', reason: 'Not a file.' }] });
  });
});

describe('copies (importFiles with skipCopiesOf)', () => {
  it('skips a file the project has and one that came earlier in the call; the source files do not change', async () => {
    const { service, projectId, dir } = await withProject();
    await put({ 'a.png': red, 'a again.png': red, 'b.png': blue, 'b again.png': blue });
    const first = value(await service.importFiles(1, projectId, [join(media, 'a.png')], 'copy')).assets[0]!;
    const r = value(await service.importFiles(1, projectId, ['a again.png', 'b.png', 'b again.png'].map((n) => join(media, n)), 'copy', [first.sha256]));
    expect(r.assets.map((a) => a.name)).toEqual(['b.png']);
    expect(r.failures).toEqual([]);
    expect(r.copies).toEqual([
      { name: 'a again.png', sha256: sha(red), path: join(media, 'a again.png') },
      { name: 'b again.png', sha256: sha(blue), path: join(media, 'b again.png') },
    ]);
    expect(await readdir(join(dir, 'assets', 'images'))).toHaveLength(2);
    for (const [n, b] of [['a.png', red], ['a again.png', red], ['b.png', blue], ['b again.png', blue]] as const) expect((await readFile(join(media, n))).equals(b), n).toBe(true);
  });

  it('imports the file when the first one’s file is gone, or when the window no longer shows it', async () => {
    const { service, projectId, dir } = await withProject();
    await put({ 'a.png': red });
    const once = async (skip?: string[]) => value(await service.importFiles(1, projectId, [join(media, 'a.png')], 'copy', skip));
    const first = (await once()).assets[0]!;
    // An import that was undone: main still knows the asset, but the window does not send its checksum.
    expect((await once([])).assets).toHaveLength(1);
    for (const n of await readdir(join(dir, 'assets', 'images'))) await rm(join(dir, 'assets', 'images', n));
    const again = await once([first.sha256]);
    expect(again.copies).toEqual([]);
    expect(again.assets).toHaveLength(1);
  });

  it('does not trust a checksum: a stored file with other content keeps no picture out', async () => {
    const { service, projectId, dir } = await withProject();
    await put({ 'a.png': red });
    const first = value(await service.importFiles(1, projectId, [join(media, 'a.png')], 'copy')).assets[0]!;
    await writeFile(join(dir, first.path), blue);
    const again = value(await service.importFiles(1, projectId, [join(media, 'a.png')], 'copy', [first.sha256]));
    expect(again.copies).toEqual([]);
    expect(again.assets).toHaveLength(1);
  });

  it('does not decode a file that is a copy', async () => {
    const decodes = vi.fn(() => null);
    const { service, projectId } = await withProject(makeService(decodes));
    await put({ 'a.png': red, 'b.png': red });
    const r = value(await service.importFiles(1, projectId, [join(media, 'a.png'), join(media, 'b.png')], 'copy', []));
    expect(r.copies).toHaveLength(1);
    expect(decodes).toHaveBeenCalledTimes(1);
  });

  it('without the list every file is imported, copies too', async () => {
    const { service, projectId } = await withProject();
    await put({ 'a.png': red, 'b.png': red });
    const r = value(await service.importFiles(1, projectId, [join(media, 'a.png'), join(media, 'b.png')], 'copy'));
    expect(r.assets).toHaveLength(2);
    expect(r.copies).toEqual([]);
  });

  it('writes nothing more into a project that was closed during the import', async () => {
    const service = makeService();
    const { projectId, dir } = await withProject(service);
    await put(Object.fromEntries(Array.from({ length: 30 }, (_, i) => [`${i}.png`, png(4, 4, [i, 0, 0, 255])])));
    const running = service.importFiles(1, projectId, Array.from({ length: 30 }, (_, i) => join(media, `${i}.png`)), 'copy');
    await service.close(1, projectId);
    const r = await running;
    expect(r.ok ? null : r.error.code).toBe('E_NOT_FOUND');
    const left = await readdir(join(dir, 'assets', 'images')).catch(() => []);
    await new Promise((done) => setTimeout(done, 50));
    expect(await readdir(join(dir, 'assets', 'images')).catch(() => [])).toEqual(left);
    expect(left.length).toBeLessThan(30);
  });

  it('gives a project closed while a file was read no link either', async () => {
    const { service, projectId } = await withProject();
    await put({ 'before.png': blue, 'a.png': red });
    value(await service.importFiles(1, projectId, [join(media, 'before.png')], 'link'));
    const running = service.importFiles(1, projectId, [join(media, 'a.png')], 'link');
    await service.close(1, projectId);
    expect(await running).toMatchObject({ ok: false, error: { code: 'E_NOT_FOUND' } });
    const granted = await readFile(join(root, 'appdata', 'linked-grants.json'), 'utf8');
    expect(granted).toContain('before.png');
    expect(granted).not.toContain('a.png');
  });
});

describe('the channels (IPC-20, IPC-51, IPC-54)', () => {
  type Frame = { windowId: number };
  const W1: Frame = { windowId: 1 };
  async function setup(over: { folder?: () => string | null; files?: string[] } = {}) {
    const p = await withProject();
    const { service } = p;
    const grants = new GrantStore();
    const settings = new SettingsStore({ appDataDir: join(root, 'appdata'), appVersion: '0.1.0', log });
    const h = createHandlers({
      appVersion: '0.1.0',
      versions: { electron: '45.7.0', chrome: '1', node: '1' },
      platform: 'darwin',
      openExternal: async () => undefined,
      log,
      autosaveSeconds: 120,
      grants,
      service,
      dialogs: { chooseFolder: async () => (over.folder ? over.folder() : media), openImages: async () => over.files ?? [], saveVideo: async () => null },
      tasks: createTaskService({ newId: () => 't1' }),
      exports: createExportService({ tasks: createTaskService({ newId: () => 't2' }), encoder: () => false, context: async () => null, jobDeps: () => null }),
      settings,
      appDataDir: root,
      voice: new VoiceService(service, null, 'not installed in tests', log),
      sendTo: () => undefined,
      templates: {} as never,
      quit: () => undefined,
    });
    const router = createRouter<Frame>({
      resolveSender: (f): SenderInfo => ({ windowId: f.windowId, role: 'editor' }),
      invokeHandlers: h.invoke,
      sendHandlers: h.send,
      confirmD3: async () => false,
      authorizeD2: makeAuthorizeD2(grants, service),
      log,
      checkResponses: true,
    });
    return { ...p, grants, router };
  }
  const chooseFolder = async (s: Awaited<ReturnType<typeof setup>>) => value((await s.router.invoke(CH.dialogsImportFolder, W1, undefined)) as Result<ImportFolder | null>)!;

  it('a chosen folder gives single-use grants and counts, never a path, and imports like picked files', async () => {
    await put({ 'a.png': red, 'b.png': blue, 'notes.txt': 'x', 'broken.png': 'not a picture' });
    const s = await setup();
    const f = await chooseFolder(s);
    expect(f.files.map((g) => [g.displayName, g.kind, g.purpose])).toEqual([
      ['a.png', 'openFile', 'import'],
      ['b.png', 'openFile', 'import'],
      ['broken.png', 'openFile', 'import'],
    ]);
    expect(f.others).toBe(1);
    const text = JSON.stringify(f);
    expect(text).not.toContain('ms-import-');
    expect(text).not.toMatch(/[\\/]/);
    const req = { projectId: s.projectId, files: f.files, mode: 'copy', skipCopiesOf: [] };
    const r = value((await s.router.invoke(CH.assetsImport, W1, req)) as Result<{ assets: Asset[]; failures: { name: string }[]; copies: unknown[] }>);
    expect(r.assets.map((a) => a.name)).toEqual(['a.png', 'b.png']);
    expect(r.failures.map((x) => x.name)).toEqual(['broken.png']);
    expect((await s.router.invoke(CH.assetsImport, W1, req)).ok, 'a grant works once').toBe(false);
  });

  it('a skipped copy comes back with a new grant that imports it, in this window only', async () => {
    await put({ 'a.png': red, 'same.png': red });
    const s = await setup();
    const f = await chooseFolder(s);
    type Reply = { assets: Asset[]; copies: { name: string; sha256: string; file: Grant }[] };
    const r = value((await s.router.invoke(CH.assetsImport, W1, { projectId: s.projectId, files: f.files, mode: 'copy', skipCopiesOf: [] })) as Result<Reply>);
    expect(r.assets.map((a) => a.name)).toEqual(['a.png']);
    expect(r.copies).toMatchObject([{ name: 'same.png', sha256: sha(red), file: { displayName: 'same.png', kind: 'openFile', purpose: 'importCopy' } }]);
    expect(JSON.stringify(r.copies)).not.toContain('ms-import-');
    const again = { projectId: s.projectId, files: r.copies.map((c) => c.file), mode: 'copy' };
    expect((await s.router.invoke(CH.assetsImport, { windowId: 2 }, again)).ok).toBe(false);
    // Asking to skip copies does not give the file yet another grant: it is imported.
    const last = value((await s.router.invoke(CH.assetsImport, W1, { ...again, skipCopiesOf: [sha(red)] })) as Result<Reply>);
    expect(last.assets.map((a) => a.name)).toEqual(['same.png']);
    expect(last.copies).toEqual([]);
    expect(s.grants.size).toBe(0);
  });

  it('runs one import at a time in a project; a refused one keeps its grants and can be sent again', async () => {
    await put({ 'a.png': red, 'b.png': blue });
    const s = await setup();
    const [a, b] = (await chooseFolder(s)).files;
    const send = (f: Grant) => s.router.invoke(CH.assetsImport, W1, { projectId: s.projectId, files: [f], mode: 'copy' });
    const first = send(a!);
    expect(await send(b!)).toMatchObject({ ok: false, error: { code: 'E_RATE' } });
    expect((await first).ok).toBe(true);
    expect((await send(b!)).ok).toBe(true);
  });

  it('closing the project drops the files that were not imported, and nothing else', async () => {
    await put({ 'a.png': red });
    const s = await setup();
    const { files } = await chooseFolder(s);
    const other = s.grants.issue(1, root, 'folder', 'project');
    const elsewhere = s.grants.issue(2, join(media, 'a.png'), 'openFile', 'import');
    expect((await s.router.invoke(CH.projectClose, W1, { projectId: s.projectId })).ok).toBe(true);
    expect(s.grants.valid(files[0]!, 1, ['import'])).toBe(false);
    expect(s.grants.valid(other, 1, ['project'])).toBe(true);
    expect(s.grants.valid(elsewhere, 2, ['import'])).toBe(true);
  });

  it('cuts a name that is longer than the window may be given', () => {
    expect(new GrantStore().issue(1, join(media, `${'x'.repeat(300)}.png`), 'openFile', 'import').displayName).toHaveLength(255);
  });

  it('takes 500 files, and refuses 501 with their number, from the dialog and from a folder; no grant is left', async () => {
    const names = Array.from({ length: IMPORT_MAX_FILES + 1 }, (_, i) => `${i}.png`);
    const refused = { ok: false, error: { code: 'E_INVALID', message: 'That is 501 files. Import at most 500 at a time.' } };
    const open = { purpose: 'import', filters: 'media' };
    const picked = await setup({ files: names.map((n) => join(media, n)) });
    expect(await picked.router.invoke(CH.dialogsOpenFiles, W1, open)).toMatchObject(refused);
    expect(picked.grants.size).toBe(0);
    await put(Object.fromEntries(names.map((n) => [n, 'x'])));
    expect(await picked.router.invoke(CH.dialogsImportFolder, W1, undefined)).toMatchObject(refused);
    expect(picked.grants.size).toBe(0);
    await rm(join(media, '0.png'));
    expect((await chooseFolder(picked)).files).toHaveLength(500);
  });

  it('a cancelled dialog gives nothing; a folder that cannot be read says so', async () => {
    let folder: string | null = null;
    const s = await setup({ folder: () => folder });
    expect(await s.router.invoke(CH.dialogsImportFolder, W1, undefined)).toEqual({ ok: true, value: null });
    folder = join(root, 'gone');
    expect(await s.router.invoke(CH.dialogsImportFolder, W1, undefined)).toMatchObject({ ok: false, error: { code: 'E_IO', message: 'That folder could not be read.' } });
  });
});
