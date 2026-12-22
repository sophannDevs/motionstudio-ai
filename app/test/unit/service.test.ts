// DEV-044, DEV-045, DEV-070 subset: the project service against a real temporary folder.
import { mkdtemp, readFile, readdir, realpath, rename, rm, stat, symlink, writeFile, chmod, utimes, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ProjectService } from '../../src/main/project/service';
import { GrantStore } from '../../src/main/grants';
import { isNetworkOrDevicePath } from '../../src/main/project/linkGrants';
import { makeAuthorizeD2 } from '../../src/main/ipc/handlers';
import { CH, NEW_PROJECT_DEFAULTS, TIMEBASE, parseProjectText, validateProject, type ProjectDocument } from '../../src/shared/schema';
import { loadKafkaSeed } from '../seed/kafkaSeed';
import { jpegHeader, png, webpLossless } from '../support/images';

let root: string;
let appData: string;
let projects: string;
let trashed: string[];
let clock: number;
const W = 1;

function makeService(over: Partial<ConstructorParameters<typeof ProjectService>[0]> = {}) {
  return new ProjectService({
    appDataDir: appData,
    appVersion: '0.1.0',
    now: () => new Date((clock += 1000)),
    trash: async (p) => {
      trashed.push(p);
      await rm(p, { recursive: true, force: true });
    },
    decodes: () => null,
    log: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
    deleteDelayMs: 50,
    ...over,
  });
}

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'ms-service-'));
  appData = join(root, 'appdata');
  projects = join(root, 'Projects');
  await import('node:fs/promises').then((f) => Promise.all([f.mkdir(appData), f.mkdir(projects)]));
  trashed = [];
  clock = Date.parse('2026-12-12T09:00:00Z');
});
afterEach(async () => {
  vi.useRealTimers();
  await chmod(projects, 0o755).catch(() => undefined);
  await rm(root, { recursive: true, force: true });
});

async function created(s: ProjectService, name = 'Demo') {
  const r = await s.create(W, projects, name, NEW_PROJECT_DEFAULTS.settings);
  if (!r.ok) throw new Error(r.error.message);
  return r.value;
}

describe('create (PROJ-01)', () => {
  it('writes a .msproj folder with a schema-valid project.json, a lock and a recent entry', async () => {
    const s = makeService();
    await s.init();
    const p = await created(s, 'សួស្តី 한국어');
    const dir = join(projects, 'សួស្តី 한국어.msproj');
    const parsed = parseProjectText(await readFile(join(dir, 'project.json'), 'utf8'));
    expect(parsed.ok).toBe(true);
    expect((await readdir(dir)).sort()).toEqual(['.msproj-lock', 'assets', 'cache', 'project.json']);
    expect(p.document.order.scenes).toHaveLength(1);
    expect(JSON.stringify(p)).not.toContain(root); // no absolute path reaches the renderer
    expect((await s.listRecent()).map((r) => r.name)).toEqual(['សួស្តី 한국어']);
  });
  it.each([
    ['', 'Enter a project name.'],
    ['a/b', 'cannot contain'],
    ['CON', 'reserved by Windows'],
    ['name.', 'cannot end with a dot'],
    [' lead', 'cannot start or end with a space'],
  ])('refuses the name %j with a reason (AC2)', async (name, reason) => {
    const s = makeService();
    const r = await s.create(W, projects, name, NEW_PROJECT_DEFAULTS.settings);
    expect(r.ok === false && r.error.message).toContain(reason);
  });
  it('refuses an existing project folder', async () => {
    const s = makeService();
    await s.init();
    await created(s);
    const r = await s.create(2, projects, 'Demo', NEW_PROJECT_DEFAULTS.settings);
    expect(r.ok === false && r.error.code).toBe('E_CONFLICT');
  });
  it.skipIf(process.platform === 'win32' || process.getuid?.() === 0)('refuses an unwritable folder with the reason (AC2)', async () => {
    const s = makeService();
    await chmod(projects, 0o555);
    const r = await s.create(W, projects, 'Demo', NEW_PROJECT_DEFAULTS.settings);
    expect(r.ok === false && r.error).toMatchObject({ code: 'E_IO', message: 'You do not have permission to write to this folder.' });
  });
});

describe('save and reopen (PROJ-03)', () => {
  it('round-trips the converted demo project: every scene, layer, keyframe and clip is restored (AC1)', async () => {
    const s = makeService();
    await s.init();
    const p = await created(s);
    const seed = structuredClone(loadKafkaSeed().document);
    seed.project.id = p.projectId;
    const saved = await s.save(W, p.projectId, seed, 7);
    expect(saved).toMatchObject({ ok: true, value: { savedRevision: 7 } });
    await s.close(W, p.projectId);
    const again = await s.openRecent(W, (await s.listRecent())[0]!.recentId);
    expect(again.ok && again.value.document).toEqual(seed);
  });

  it('restores every MVP entity by content, not by name: scenes, layers, keys, clips, characters, assets, camera, range (AC1, DEV-161)', async () => {
    const s = makeService();
    await s.init();
    const p = await created(s);
    const doc = structuredClone(loadKafkaSeed().document);
    doc.project.id = p.projectId;
    const S = (sec: number) => Math.round(sec * TIMEBASE);
    // What the demo lacks, added so each AC1 entity is present with values a name comparison would not see.
    doc.range = { in: S(1), out: S(4) };
    const cam = Object.values(doc.entities.layers).find((l) => l.kind === 'camera')!;
    cam.anim.x = { keys: [{ id: 'kc1', t: 0, value: 900, ease: { bezier: [0.3, 0.1, 0.2, 1] } }, { id: 'kc2', t: S(2), value: 1100, ease: 'linear' }] };
    cam.anim.zoom = { keys: [{ id: 'kc3', t: S(1), value: 1.4, ease: 'hold' }] };
    doc.entities.layers.T1 = { id: 'T1', name: 'Line', kind: 'text', visible: true, locked: false, text: { value: 'សួស្តី 안녕', fontFamily: 'Noto Sans Khmer', fontSize: 48, color: '#FFEEAA', align: 'left' }, base: { x: 300, y: 820, opacity: 0.85 }, anim: {}, blendMode: 'normal' };
    doc.order.visualRoot.splice(1, 0, 'T1');
    doc.entities.clips.CT1 = { id: 'CT1', layerId: 'T1', start: S(0.5), duration: S(3) };
    doc.entities.assets.tone = { id: 'tone', kind: 'audio', name: 'tone.wav', storage: 'copied', path: 'assets/audio/tone.wav', sizeBytes: 100, sha256: 'c'.repeat(64), mime: 'audio/wav', audio: { duration: S(3), sampleRate: 48000, channels: 2 }, origin: { kind: 'import' }, importedAt: '2026-12-12T09:00:00.000Z' };
    doc.entities.audioTracks.at1 = { id: 'at1', name: 'Music', kind: 'music', muted: false, solo: false, locked: false, gainDb: -3, pan: 0.25 };
    doc.order.audioTracks.push('at1');
    doc.entities.audioClips.ac1 = { id: 'ac1', audioTrackId: 'at1', source: { kind: 'asset', assetId: 'tone' }, start: S(1), duration: S(2), trimIn: S(0.5), gainDb: -6, fadeIn: S(0.25), fadeOut: S(0.5) };
    const checked = validateProject(doc);
    expect(checked.ok ? [] : checked.problems).toEqual([]);
    // Each AC1 entity is in the document (so the comparison below cannot pass on an empty map).
    const e = doc.entities;
    expect([doc.order.scenes.length, Object.keys(e.layers).length, Object.keys(e.clips).length, Object.keys(e.characters).length, Object.keys(e.assets).length].every((n) => n > 0)).toBe(true);
    expect(Object.values(e.layers).some((l) => Object.values(l.anim).some((t) => t.keys.length > 0) && l.kind !== 'camera')).toBe(true);
    expect(Object.keys(cam.anim).length).toBeGreaterThan(0);

    const saved = await s.save(W, p.projectId, doc, 3);
    expect(saved.ok).toBe(true);
    await s.close(W, p.projectId);
    const again = await s.openRecent(W, (await s.listRecent())[0]!.recentId);
    if (!again.ok) throw new Error(again.error.message);
    const back = again.value.document;
    // By content: every entity's every field, the orders, the camera's keys and the range.
    for (const kind of ['scenes', 'layers', 'clips', 'characters', 'assets', 'audioTracks', 'audioClips'] as const) expect(back.entities[kind], kind).toEqual(doc.entities[kind]);
    expect(back.order).toEqual(doc.order);
    expect(back.range).toEqual({ in: S(1), out: S(4) });
    expect(Object.values(back.entities.layers).find((l) => l.kind === 'camera')!.anim).toEqual(cam.anim);
    expect(back).toEqual(doc);
  });
  it('refuses an invalid document and keeps the file as it was', async () => {
    const s = makeService();
    await s.init();
    const p = await created(s);
    const before = await readFile(join(projects, 'Demo.msproj', 'project.json'), 'utf8');
    const bad = structuredClone(p.document) as ProjectDocument;
    bad.settings.width = 99999;
    const r = await s.save(W, p.projectId, bad, 1);
    expect(r.ok === false && r.error.code).toBe('E_INVALID');
    expect(await readFile(join(projects, 'Demo.msproj', 'project.json'), 'utf8')).toBe(before);
  });
  it.skipIf(process.platform === 'win32' || process.getuid?.() === 0)('a read-only project folder: Save failed with the OS reason, no data lost (REQ-10 AC4)', async () => {
    const s = makeService();
    await s.init();
    const p = await created(s);
    const dir = join(projects, 'Demo.msproj');
    const before = await readFile(join(dir, 'project.json'), 'utf8');
    await chmod(dir, 0o555);
    const r = await s.save(W, p.projectId, p.document, 1);
    await chmod(dir, 0o755);
    expect(r.ok === false && r.error).toMatchObject({ code: 'E_IO', message: 'You do not have permission to write to this folder.', retryable: true });
    expect(await readFile(join(dir, 'project.json'), 'utf8')).toBe(before);
  });
  it('another window cannot save a project it does not own', async () => {
    const s = makeService();
    await s.init();
    const p = await created(s);
    expect((await s.save(2, p.projectId, p.document, 1)).ok).toBe(false);
  });
  it('opens from project.json.bak when project.json is damaged, and says so', async () => {
    const s = makeService();
    await s.init();
    const p = await created(s);
    await s.save(W, p.projectId, p.document, 1); // creates .bak
    await s.close(W, p.projectId);
    await writeFile(join(projects, 'Demo.msproj', 'project.json'), '{ broken');
    const r = await s.openDir(W, join(projects, 'Demo.msproj'));
    expect(r.ok && r.value.openedFromBackup).toBe(true);
  });
  it('refuses a damaged project without a backup, and a newer version', async () => {
    const s = makeService();
    await s.init();
    const p = await created(s);
    await s.close(W, p.projectId);
    const dir = join(projects, 'Demo.msproj');
    await writeFile(join(dir, 'project.json'), '{ broken');
    expect((await s.openDir(W, dir)).ok === false).toBe(true);
    const newer = JSON.stringify({ ...p.document, schemaVersion: 2 });
    await writeFile(join(dir, 'project.json'), newer);
    await rm(join(dir, 'project.json.bak'), { force: true });
    const r = await s.openDir(W, dir);
    expect(r.ok === false && r.error.code).toBe('E_NEWER_VERSION');
    expect(await readFile(join(dir, 'project.json'), 'utf8')).toBe(newer); // never saved over
  });
  it('a project held by a live process is refused; a stale lock is taken over', async () => {
    const s = makeService();
    await s.init();
    const p = await created(s);
    await s.close(W, p.projectId);
    const dir = join(projects, 'Demo.msproj');
    await writeFile(join(dir, '.msproj-lock'), JSON.stringify({ pid: process.ppid, session: 'x' }));
    expect((await s.openDir(W, dir)).ok === false).toBe(true);
    await writeFile(join(dir, '.msproj-lock'), JSON.stringify({ pid: 2 ** 22 + 12345, session: 'x' }));
    expect((await s.openDir(W, dir)).ok).toBe(true);
  });
});

describe('Save As (PROJ-03)', () => {
  it('writes a new project with its media and a new ID, and opens it', async () => {
    const s = makeService();
    await s.init();
    const p = await created(s);
    await writeFile(join(root, 'pic.png'), png(4, 4));
    const imp = await s.importFiles(W, p.projectId, [join(root, 'pic.png')], 'copy');
    const doc = structuredClone(p.document);
    for (const a of imp.ok ? imp.value.assets : []) doc.entities.assets[a.id] = a;
    const r = await s.saveAs(W, p.projectId, projects, 'Copy', doc);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value.projectId).not.toBe(p.projectId);
    expect(r.value.document.project.name).toBe('Copy');
    expect(Object.values(r.value.availability)).toEqual(['ok']);
  });
});

describe('autosave and recovery (PROJ-04)', () => {
  it('a snapshot newer than the save is offered at open, restores the edit, and is removed by a save', async () => {
    const s = makeService();
    await s.init();
    const p = await created(s);
    const edited = structuredClone(p.document);
    edited.project.description = 'unsaved edit';
    await s.snapshot(W, p.projectId, edited, 3);
    await s.close(W, p.projectId);
    // project.json is older than the snapshot
    const dir = join(projects, 'Demo.msproj');
    const old = new Date(clock - 3_600_000);
    await utimes(join(dir, 'project.json'), old, old);
    const s2 = makeService(); // a relaunch
    await s2.init();
    const again = await s2.openDir(W, dir);
    expect(again.ok && again.value.recovery).toBeDefined();
    const restored = await s2.restore(W, p.projectId);
    expect(restored.ok && restored.value.document.project.description).toBe('unsaved edit');
    expect(restored.ok && restored.value.revision).toBe(3);
    await s2.save(W, p.projectId, edited, 3);
    await expect(stat(join(appData, 'recovery', p.projectId))).rejects.toMatchObject({ code: 'ENOENT' });
  });
  it('a damaged snapshot is set aside, not offered', async () => {
    const s = makeService();
    await s.init();
    const p = await created(s);
    await s.snapshot(W, p.projectId, p.document, 1);
    await writeFile(join(appData, 'recovery', p.projectId, 'snapshot.json'), '{ broken');
    const r = await s.restore(W, p.projectId);
    expect(r.ok === false && r.error.code).toBe('E_CORRUPT');
    expect((await readdir(join(appData, 'recovery'))).some((n) => n.includes('.corrupt-'))).toBe(true);
  });
});

describe('recent projects (PROJ-02)', () => {
  it('lists projects newest first after a relaunch, and marks a missing folder', async () => {
    const s = makeService();
    await s.init();
    for (const n of ['One', 'Two', 'Three']) {
      const p = await created(s, n);
      await s.close(W, p.projectId);
    }
    await rm(join(projects, 'Two.msproj'), { recursive: true });
    const s2 = makeService();
    await s2.init();
    const list = await s2.listRecent();
    expect(list.map((r) => [r.name, r.status])).toEqual([
      ['Three', 'ok'],
      ['Two', 'missing'],
      ['One', 'ok'],
    ]);
  });
  it('rename renames the folder and the project; an open project cannot be renamed', async () => {
    const s = makeService();
    await s.init();
    const p = await created(s, 'Old');
    const id = (await s.listRecent())[0]!.recentId;
    expect((await s.rename(id, 'New')).ok).toBe(false);
    await s.close(W, p.projectId);
    const r = await s.rename(id, 'New');
    expect(r.ok && r.value).toMatchObject({ name: 'New', folderName: 'New.msproj' });
    const doc = parseProjectText(await readFile(join(projects, 'New.msproj', 'project.json'), 'utf8'));
    expect(doc.ok && doc.document.project.name).toBe('New');
  });
  it('duplicate copies the folder under a free name with a new project ID, without the lock', async () => {
    const s = makeService();
    await s.init();
    const p = await created(s, 'Demo');
    const id = (await s.listRecent())[0]!.recentId;
    const r1 = await s.duplicate(id);
    const r2 = await s.duplicate(id);
    expect([r1.ok && r1.value.name, r2.ok && r2.value.name]).toEqual(['Demo copy', 'Demo copy 2']);
    expect(r1.ok && r1.value.projectId).not.toBe(p.projectId);
    expect(await readdir(join(projects, 'Demo copy.msproj'))).not.toContain('.msproj-lock');
  });
  it('delete waits for the Undo window, then moves the folder to the trash; Undo keeps it (DQ-07)', async () => {
    const log = { info: vi.fn(), warn: vi.fn(), error: vi.fn() };
    const s = makeService({ log });
    await s.init();
    const a = await created(s, 'Keep');
    await s.close(W, a.projectId);
    const b = await created(s, 'Gone');
    await s.close(W, b.projectId);
    const [gone, keep] = await s.listRecent();
    // The Undo window runs on a fake clock, so a busy run cannot let it expire between these steps (KI-37).
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    await s.scheduleDelete(keep!.recentId);
    expect((await s.listRecent()).map((r) => r.name)).toEqual(['Gone']); // hidden while pending
    expect(s.undoDelete(keep!.recentId).ok).toBe(true);
    await s.scheduleDelete(gone!.recentId);
    await vi.advanceTimersByTimeAsync(49);
    expect(vi.getTimerCount(), 'still inside the Undo window').toBe(1);
    expect(trashed).toEqual([]);
    await vi.advanceTimersByTimeAsync(1);
    vi.useRealTimers();
    // The move runs in the background. listRecent hides an entry as soon as its move starts, so wait for the last
    // step of the delete; otherwise the teardown removes the folder while the recent list is being written (KI-37).
    await vi.waitFor(() => expect(log.info).toHaveBeenCalledWith('project', 'moved to the trash', { projectId: b.projectId }), { timeout: 5000 });
    expect(trashed).toEqual([join(projects, 'Gone.msproj')]);
    expect((await s.listRecent()).map((r) => r.name)).toEqual(['Keep']);
    expect(s.undoDelete(gone!.recentId).ok).toBe(false); // too late
  });
  it('a project stays hidden while it is moved to the trash, and cannot be opened, renamed or deleted again', async () => {
    // The move is held open until the test releases it (a slow disk or a large folder).
    let moves = 0;
    let release!: () => void;
    let begun!: () => void;
    const moving = new Promise<void>((r) => (begun = r));
    const log = { info: vi.fn(), warn: vi.fn(), error: vi.fn() };
    const s = makeService({
      log,
      trash: async (p) => {
        moves++;
        const held = new Promise<void>((r) => (release = r));
        begun();
        await held;
        trashed.push(p);
        await rm(p, { recursive: true, force: true });
      },
    });
    await s.init();
    const p = await created(s, 'Slow');
    await s.close(W, p.projectId);
    const [entry] = await s.listRecent();
    await s.scheduleDelete(entry!.recentId);
    await moving; // the Undo window is over and the move has begun
    expect(await s.listRecent(), 'hidden during the move').toEqual([]);
    expect((await s.openRecent(W, entry!.recentId)).ok).toBe(false);
    expect((await s.rename(entry!.recentId, 'Other')).ok).toBe(false);
    expect(s.undoDelete(entry!.recentId).ok, 'too late to undo').toBe(false);
    expect((await s.scheduleDelete(entry!.recentId)).ok, 'already being deleted').toBe(true);
    release();
    await vi.waitFor(() => expect(log.info).toHaveBeenCalledWith('project', 'moved to the trash', { projectId: p.projectId }), { timeout: 5000 });
    expect(trashed).toEqual([join(projects, 'Slow.msproj')]);
    expect(await s.listRecent(), 'gone after the move').toEqual([]);
    await new Promise((r) => setTimeout(r, 150)); // three Undo windows: a second delete would have started by now
    expect(moves, 'one move only').toBe(1);
  });
  it('a project whose move to the trash fails shows again in the list', async () => {
    let begun!: () => void;
    const moving = new Promise<void>((r) => (begun = r));
    const log = { info: vi.fn(), warn: vi.fn(), error: vi.fn() };
    const s = makeService({
      log,
      trash: async () => {
        begun();
        throw Object.assign(new Error('denied'), { code: 'EACCES' });
      },
    });
    await s.init();
    const p = await created(s, 'Stays');
    await s.close(W, p.projectId);
    const [entry] = await s.listRecent();
    await s.scheduleDelete(entry!.recentId);
    await moving;
    await vi.waitFor(() => expect(log.warn).toHaveBeenCalledWith('project', 'move to the trash failed', expect.anything()), { timeout: 5000 });
    expect((await s.listRecent()).map((r) => [r.name, r.status])).toEqual([['Stays', 'ok']]);
    expect((await s.openRecent(W, entry!.recentId)).ok, 'it can be opened again').toBe(true);
  });
  it('opening a project in its delete window cancels the delete; rename waits too', async () => {
    const s = makeService({ deleteDelayMs: 80 });
    await s.init();
    const p = await created(s, 'Busy');
    await s.close(W, p.projectId);
    const [entry] = await s.listRecent();
    await s.scheduleDelete(entry!.recentId);
    expect((await s.rename(entry!.recentId, 'Other')).ok).toBe(false);
    expect((await s.openDir(W, join(projects, 'Busy.msproj'))).ok).toBe(true);
    await new Promise((r) => setTimeout(r, 150));
    expect(trashed).toEqual([]);
  });
  it('a renamed project keeps its recovery snapshot', async () => {
    const s = makeService();
    await s.init();
    const p = await created(s, 'Before');
    const doc = structuredClone(p.document);
    doc.project.description = 'unsaved';
    await s.snapshot(W, p.projectId, doc, 1);
    await s.close(W, p.projectId);
    const old = new Date('2026-12-12T08:00:00Z'); // the service runs on a fake clock that starts at 09:00
    await utimes(join(projects, 'Before.msproj', 'project.json'), old, old);
    const [entry] = await s.listRecent();
    expect((await s.rename(entry!.recentId, 'After')).ok).toBe(true);
    const again = await s.openRecent(W, entry!.recentId);
    expect(again.ok && again.value.recovery).toBeDefined();
  });
  it('refuses to save or snapshot a document over the size limit', async () => {
    const s = makeService();
    await s.init();
    const p = await created(s);
    const doc = structuredClone(p.document);
    const scene = Object.values(doc.entities.scenes)[0]!;
    for (let i = 0; i < 6000; i++) doc.entities.scenes[`s${i}`] = { ...scene, id: `s${i}`, name: 'x'.repeat(200), description: 'y'.repeat(1500) } as typeof scene;
    const r = await s.save(W, p.projectId, doc, 1);
    expect(!r.ok && r.error.message).toMatch(/10 MB/);
  });
});

describe('assets (ASSET-01, ASSET-03, PROJ-05)', () => {
  async function withProject() {
    const s = makeService();
    await s.init();
    const p = await created(s);
    return { s, p };
  }
  it('imports PNG, JPEG and WebP with size and metadata; copies land in assets/; a bad file is named (AC1-AC4)', async () => {
    const { s, p } = await withProject();
    await writeFile(join(root, 'a.png'), png(8, 6));
    await writeFile(join(root, 'b.jpg'), jpegHeader(640, 480));
    await writeFile(join(root, 'c.webp'), webpLossless(30, 20, true));
    await writeFile(join(root, 'notes.png'), 'this is text');
    const r = await s.importFiles(W, p.projectId, ['a.png', 'b.jpg', 'c.webp', 'notes.png', 'missing.png'].map((n) => join(root, n)), 'copy');
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value.assets.map((a) => [a.name, a.mime, a.image])).toEqual([
      ['a.png', 'image/png', { width: 8, height: 6, hasAlpha: true }],
      ['b.jpg', 'image/jpeg', { width: 640, height: 480, hasAlpha: false }],
      ['c.webp', 'image/webp', { width: 30, height: 20, hasAlpha: true }],
    ]);
    expect(r.value.failures.map((f) => f.name)).toEqual(['notes.png', 'missing.png']);
    for (const a of r.value.assets) {
      expect(a.path).toMatch(/^assets\/images\/a-[0-9a-f]{16}\.(png|jpg|webp)$/);
      expect((await stat(join(projects, 'Demo.msproj', a.path))).size).toBe(a.sizeBytes);
    }
    const doc = structuredClone(p.document);
    for (const a of r.value.assets) doc.entities.assets[a.id] = a;
    expect((await s.save(W, p.projectId, doc, 1)).ok).toBe(true);
  });
  it('refuses an image the decoder cannot read', async () => {
    const s = makeService({ decodes: () => false });
    await s.init();
    const p = await created(s);
    await writeFile(join(root, 'a.png'), png(2, 2));
    const r = await s.importFiles(W, p.projectId, [join(root, 'a.png')], 'copy');
    expect(r.ok && r.value.failures).toEqual([{ name: 'a.png', reason: 'The image data is damaged.' }]);
  });
  it('linked media: the path stays outside; a moved file shows as missing and relinks (PROJ-05 AC2)', async () => {
    const { s, p } = await withProject();
    await writeFile(join(root, 'linked.png'), png(2, 2));
    const r = await s.importFiles(W, p.projectId, [join(root, 'linked.png')], 'link');
    const asset = r.ok ? r.value.assets[0]! : undefined;
    expect(asset?.storage).toBe('linked');
    const doc = structuredClone(p.document);
    doc.entities.assets[asset!.id] = asset!;
    await s.save(W, p.projectId, doc, 1);
    await s.close(W, p.projectId);
    await import('node:fs/promises').then((f) => f.rename(join(root, 'linked.png'), join(root, 'moved.png')));
    const again = await s.openDir(W, join(projects, 'Demo.msproj'));
    expect(again.ok && again.value.availability[asset!.id]).toBe('missing');
    const re = await s.relink(W, p.projectId, asset!.id, join(root, 'moved.png'));
    expect(re.ok && re.value.match).toBe('same');
    expect(re.ok && re.value.asset.path).toBe(join(root, 'moved.png'));
  });
  it('a moved project folder opens with its copied media available (REQ-10 AC3, PROJ-05 AC1)', async () => {
    const { s, p } = await withProject();
    await writeFile(join(root, 'a.png'), png(2, 2));
    const r = await s.importFiles(W, p.projectId, [join(root, 'a.png')], 'copy');
    const doc = structuredClone(p.document);
    for (const a of r.ok ? r.value.assets : []) doc.entities.assets[a.id] = a;
    await s.save(W, p.projectId, doc, 1);
    await s.close(W, p.projectId);
    const moved = join(root, 'Elsewhere', 'Demo.msproj');
    await import('node:fs/promises').then(async (f) => {
      await f.mkdir(join(root, 'Elsewhere'));
      await f.rename(join(projects, 'Demo.msproj'), moved);
    });
    const again = await s.openDir(W, moved);
    expect(again.ok && Object.values(again.value.availability)).toEqual(['ok']);
  });
  it('replace accepts an image only; old files stay while undo can reach them and go when the project closes (Q-02)', async () => {
    const { s, p } = await withProject();
    await writeFile(join(root, 'a.png'), png(2, 2));
    await writeFile(join(root, 'b.webp'), webpLossless(5, 5, false));
    const imp = await s.importFiles(W, p.projectId, [join(root, 'a.png')], 'copy');
    const first = imp.ok ? imp.value.assets[0]! : undefined;
    const doc = structuredClone(p.document);
    doc.entities.assets[first!.id] = first!;
    await s.save(W, p.projectId, doc, 1);
    await writeFile(join(root, 'song.mp3'), 'ID3');
    expect((await s.replace(W, p.projectId, first!.id, join(root, 'song.mp3'))).ok).toBe(false);
    const rep = await s.replace(W, p.projectId, first!.id, join(root, 'b.webp'));
    expect(rep.ok && rep.value.asset.id).toBe(first!.id);
    const files = () => readdir(join(projects, 'Demo.msproj', 'assets', 'images'));
    doc.entities.assets[first!.id] = rep.ok ? rep.value.asset : first!;
    await s.save(W, p.projectId, doc, 2);
    expect(await files()).toHaveLength(2); // undo of the replace still finds the old file after the save
    doc.entities.assets[first!.id] = first!; // undo, then save
    expect((await s.save(W, p.projectId, doc, 3)).ok).toBe(true);
    expect(await s.mediaPath(p.session, first!.id)).not.toBeNull();
    await s.close(W, p.projectId);
    expect(await files()).toEqual([first!.path.split('/').pop()]); // the replacement nobody uses is gone
  });
  it('an import that was never saved is removed at close, unless a recovery snapshot names it', async () => {
    const { s, p } = await withProject();
    await writeFile(join(root, 'a.png'), png(2, 2));
    await writeFile(join(root, 'b.png'), png(3, 3));
    const a = await s.importFiles(W, p.projectId, [join(root, 'a.png')], 'copy');
    const b = await s.importFiles(W, p.projectId, [join(root, 'b.png')], 'copy');
    const keep = a.ok ? a.value.assets[0]! : undefined;
    const doc = structuredClone(p.document);
    doc.entities.assets[keep!.id] = keep!;
    await s.snapshot(W, p.projectId, doc, 1);
    await s.close(W, p.projectId);
    expect(await readdir(join(projects, 'Demo.msproj', 'assets', 'images'))).toEqual([keep!.path.split('/').pop()]);
    expect(b.ok).toBe(true);
  });
  it('the media scheme resolves only assets of an open project, inside its folder', async () => {
    const { s, p } = await withProject();
    await writeFile(join(root, 'a.png'), png(2, 2));
    const imp = await s.importFiles(W, p.projectId, [join(root, 'a.png')], 'copy');
    const a = imp.ok ? imp.value.assets[0]! : undefined;
    expect(await s.mediaPath(p.session, a!.id)).toMatchObject({ mime: 'image/png' });
    expect(await s.mediaPath(p.session, 'a-unknown')).toBeNull();
    await s.close(W, p.projectId);
    expect(await s.mediaPath(p.session, a!.id)).toBeNull(); // URLs stop working when the project closes
  });
  it('a document may name only linked files main chose; a forged path is refused and never served', async () => {
    const { s, p } = await withProject();
    await writeFile(join(root, 'real.png'), png(2, 2));
    await writeFile(join(root, 'secret.png'), png(2, 2));
    const imp = await s.importFiles(W, p.projectId, [join(root, 'real.png')], 'link');
    const real = imp.ok ? imp.value.assets[0]! : undefined;
    const forged = { ...real!, id: 'a-forged', path: join(root, 'secret.png') };
    const doc = structuredClone(p.document);
    doc.entities.assets[forged.id] = forged;
    for (const r of [await s.save(W, p.projectId, doc, 1), await s.snapshot(W, p.projectId, doc, 1)]) expect(!r.ok && r.error.code).toBe('E_INVALID');
    expect(await s.mediaPath(p.session, forged.id)).toBeNull();
    const moved = structuredClone(p.document);
    moved.entities.assets[real!.id] = { ...real!, path: join(root, 'secret.png') }; // a known asset pointed elsewhere
    expect((await s.save(W, p.projectId, moved, 2)).ok).toBe(false);

    // Delete, save, then undo and save again: the path main issued stays acceptable.
    const withReal = structuredClone(p.document);
    withReal.entities.assets[real!.id] = real!;
    expect((await s.save(W, p.projectId, withReal, 3)).ok).toBe(true);
    expect((await s.save(W, p.projectId, p.document, 4)).ok).toBe(true);
    expect((await s.save(W, p.projectId, withReal, 5)).ok).toBe(true);
    expect(await s.mediaPath(p.session, real!.id)).toMatchObject({ path: await realpath(join(root, 'real.png')) });
  });
  it.skipIf(process.platform === 'win32')('a symlinked assets folder is never written to, served from or purged (SR-41)', async () => {
    const { s, p } = await withProject();
    const outside = join(root, 'Documents');
    await mkdir(outside);
    await writeFile(join(outside, 'report.pdf'), 'keep me');
    await writeFile(join(outside, 'a-1.png'), png(2, 2));
    const dir = join(projects, 'Demo.msproj');
    await rm(join(dir, 'assets', 'images'), { recursive: true, force: true });
    await symlink(outside, join(dir, 'assets', 'images'));
    expect((await s.save(W, p.projectId, p.document, 1)).ok).toBe(true);
    expect((await readdir(outside)).sort()).toEqual(['a-1.png', 'report.pdf']);
    await writeFile(join(root, 'new.png'), png(2, 2));
    const imp = await s.importFiles(W, p.projectId, [join(root, 'new.png')], 'copy');
    expect(imp.ok && imp.value.assets).toEqual([]);
    expect((await readdir(outside)).length).toBe(2);
    const doc = structuredClone(p.document);
    const forged = { id: 'a-1', kind: 'image' as const, name: 'x', storage: 'copied' as const, path: 'assets/images/a-1.png', sizeBytes: 1, sha256: 'a'.repeat(64), mime: 'image/png', origin: { kind: 'import' as const }, importedAt: '2026-12-12T09:00:00.000Z' };
    doc.entities.assets[forged.id] = forged;
    await s.save(W, p.projectId, doc, 2);
    expect(await s.mediaPath(p.session, 'a-1')).toBeNull();
  });
  it('a snapshot of another folder with the same project ID is neither restored nor discarded', async () => {
    const { s, p } = await withProject();
    const doc = structuredClone(p.document);
    doc.project.description = 'edit';
    expect((await s.snapshot(W, p.projectId, doc, 1)).ok).toBe(true);
    await s.close(W, p.projectId);
    const { cp } = await import('node:fs/promises');
    await cp(join(projects, 'Demo.msproj'), join(projects, 'Copy.msproj'), { recursive: true });
    await rm(join(projects, 'Copy.msproj', '.msproj-lock'), { force: true });
    const copy = await s.openDir(W, join(projects, 'Copy.msproj'));
    expect(copy.ok && copy.value.recovery).toBeUndefined();
    expect((await s.restore(W, p.projectId)).ok).toBe(false);
    await s.discardRecovery(p.projectId);
    expect((await stat(join(appData, 'recovery', p.projectId, 'snapshot.json'))).isFile()).toBe(true);
  });
});

describe('linked-file grants (SR-49, DEV-065)', () => {
  /** A project with one linked image the user chose here, saved and closed; returns the folder and the asset. */
  async function savedWithLink(s: ProjectService, file: string) {
    const p = await created(s);
    await writeFile(file, png(2, 2));
    const imp = await s.importFiles(W, p.projectId, [file], 'link');
    const asset = imp.ok ? imp.value.assets[0]! : undefined;
    const doc = structuredClone(p.document);
    doc.entities.assets[asset!.id] = asset!;
    expect((await s.save(W, p.projectId, doc, 1)).ok).toBe(true);
    await s.close(W, p.projectId);
    return { dir: join(projects, 'Demo.msproj'), asset: asset!, projectId: p.projectId };
  }

  it('a file the user chose here stays granted after a close and a reopen, and after a restart', async () => {
    const s = makeService();
    await s.init();
    const { dir, asset } = await savedWithLink(s, join(root, 'mine.png'));
    const again = await s.openDir(W, dir);
    expect(again.ok && again.value.availability[asset.id]).toBe('ok');
    if (again.ok) await s.close(W, again.value.projectId);
    const restarted = makeService(); // a new process: the grant is read from app data
    await restarted.init();
    const third = await restarted.openDir(W, dir);
    expect(third.ok && third.value.availability[asset.id]).toBe('ok');
    expect(third.ok && (await restarted.mediaPath(third.value.session, asset.id))).toMatchObject({ mime: 'image/png' });
  });

  it('a hostile project naming a file nobody chose: it opens, the asset reads as missing, nothing is served (KI-25)', async () => {
    const s = makeService();
    await s.init();
    const { dir, asset } = await savedWithLink(s, join(root, 'mine.png'));
    await writeFile(join(root, 'secret.png'), png(3, 3)); // an image the user never chose
    const text = await readFile(join(dir, 'project.json'), 'utf8');
    await writeFile(join(dir, 'project.json'), text.split(JSON.stringify(join(root, 'mine.png')).slice(1, -1)).join(JSON.stringify(join(root, 'secret.png')).slice(1, -1)));
    const opened = await s.openDir(W, dir);
    expect(opened.ok).toBe(true);
    if (!opened.ok) return;
    expect(opened.value.availability[asset.id]).toBe('missing');
    expect(await s.mediaPath(opened.value.session, asset.id)).toBeNull();
    expect((await s.referenceFilePath(W, opened.value.projectId, asset.id)).ok).toBe(false);
  });

  it('the same hostile project is not rescued by a grant for another path of the same asset', async () => {
    const s = makeService();
    await s.init();
    const { dir, asset } = await savedWithLink(s, join(root, 'mine.png'));
    await writeFile(join(root, 'other.png'), png(2, 2));
    const text = await readFile(join(dir, 'project.json'), 'utf8');
    await writeFile(join(dir, 'project.json'), text.split(JSON.stringify(join(root, 'mine.png')).slice(1, -1)).join(JSON.stringify(join(root, 'other.png')).slice(1, -1)));
    const opened = await s.openDir(W, dir);
    expect(opened.ok && opened.value.availability[asset.id]).toBe('missing');
  });

  it('UNC and device paths are never opened, and are refused by import and relink', async () => {
    const s = makeService();
    await s.init();
    const { dir, asset } = await savedWithLink(s, join(root, 'mine.png'));
    const text = await readFile(join(dir, 'project.json'), 'utf8');
    const mine = JSON.stringify(join(root, 'mine.png')).slice(1, -1);
    for (const evil of ['\\\\server\\share\\a.png', '//server/share/a.png', '\\\\?\\C:\\a.png', '\\\\.\\PhysicalDrive0', '/\\server/share/a.png', '\\/server/share/a.png']) {
      await writeFile(join(dir, 'project.json'), text.split(mine).join(JSON.stringify(evil).slice(1, -1)));
      const opened = await s.openDir(W, dir);
      // KI-31: the schema accepts the path, so the project opens as saved (not from project.json.bak) and only this asset reads as missing.
      expect(opened.ok).toBe(true);
      if (!opened.ok) return;
      expect(opened.value.document.entities.assets[asset.id]?.path).toBe(evil);
      expect(opened.value.availability[asset.id]).toBe('missing');
      expect(await s.mediaPath(opened.value.session, asset.id)).toBeNull();
      expect((await s.save(W, opened.value.projectId, opened.value.document, 1)).ok).toBe(true); // the path came from the file, so saving still works
      await s.close(W, opened.value.projectId);
    }
    await writeFile(join(dir, 'project.json'), text);
    const back = await s.openDir(W, dir);
    if (!back.ok) throw new Error('reopen');
    const imp = await s.importFiles(W, back.value.projectId, ['//server/share/a.png'], 'link');
    expect(imp.ok && imp.value.failures[0]?.reason).toMatch(/Network and device paths/);
    const re = await s.relink(W, back.value.projectId, asset.id, '\\\\server\\share\\a.png');
    expect(!re.ok && re.error.code).toBe('E_INVALID');
  });

  it('a project from another machine shows its linked files as missing until they are relinked there; relinking grants', async () => {
    const s = makeService();
    await s.init();
    const { dir, asset } = await savedWithLink(s, join(root, 'mine.png'));
    await rm(join(appData, 'linked-grants.json')); // another machine: no grants
    const other = makeService();
    await other.init();
    const opened = await other.openDir(W, dir);
    if (!opened.ok) throw new Error('open');
    expect(opened.value.availability[asset.id]).toBe('missing');
    // Saving still works: the path came from the file, not from the renderer.
    expect((await other.save(W, opened.value.projectId, opened.value.document, 1)).ok).toBe(true);
    const re = await other.relink(W, opened.value.projectId, asset.id, join(root, 'mine.png'));
    expect(re.ok && re.value.match).toBe('same');
    expect(await other.mediaPath(opened.value.session, asset.id)).toMatchObject({ mime: 'image/png' });
    await other.close(W, opened.value.projectId);
    const later = makeService();
    await later.init();
    const again = await later.openDir(W, dir);
    expect(again.ok && again.value.availability[asset.id]).toBe('ok'); // the relink was kept
  });

  it('mixed-slash network forms are network paths too (the check is two leading slashes of either kind)', () => {
    for (const p of ['\\\\server\\s', '//server/s', '\\\\?\\C:\\a', '\\\\.\\X', '/\\server/s', '\\/server/s']) expect(isNetworkOrDevicePath(p)).toBe(true);
    for (const p of ['/Users/me/a.png', 'C:\\a.png', '/a//b.png']) expect(isNetworkOrDevicePath(p)).toBe(false);
  });

  it('a project that forges another project\'s id gains no grant it did not already hold for that exact asset and path', async () => {
    const s = makeService();
    await s.init();
    const { dir, asset, projectId } = await savedWithLink(s, join(root, 'mine.png'));
    // A second project, made by someone else, claims the first one's id and names a file nobody chose.
    await writeFile(join(root, 'secret.png'), png(3, 3));
    const other = await created(s, 'Other');
    await s.close(W, other.projectId);
    const otherDir = join(projects, 'Other.msproj');
    const text = await readFile(join(otherDir, 'project.json'), 'utf8');
    const doc = JSON.parse(text) as ProjectDocument;
    doc.project.id = projectId;
    doc.entities.assets[asset.id] = { ...asset, path: join(root, 'secret.png') };
    await writeFile(join(otherDir, 'project.json'), JSON.stringify(doc));
    await s.close(W, projectId).catch(() => undefined);
    const opened = await s.openDir(W, otherDir);
    expect(opened.ok).toBe(true); // vacuous otherwise: the forged project must open for the check below to mean anything
    if (!opened.ok) return;
    expect(opened.value.availability[asset.id]).toBe('missing');
    expect(await s.mediaPath(opened.value.session, asset.id)).toBeNull();
  });

  it.skipIf(process.platform === 'win32')('a grant holds only while the path still resolves to the file the user picked (KI-33)', async () => {
    const s = makeService();
    await s.init();
    await mkdir(join(root, 'real'));
    await mkdir(join(root, 'elsewhere'));
    await writeFile(join(root, 'real', 'a.png'), png(2, 2));
    await writeFile(join(root, 'elsewhere', 'a.png'), png(3, 3)); // another image with the same name
    await symlink(join(root, 'real'), join(root, 'pics'));
    const { dir, asset } = await savedWithLink(s, join(root, 'pics', 'a.png'));
    const ok1 = await s.openDir(W, dir);
    expect(ok1.ok && ok1.value.availability[asset.id]).toBe('ok');
    if (ok1.ok) await s.close(W, ok1.value.projectId);
    await rm(join(root, 'pics')); // the folder is swapped for a link to somewhere else
    await symlink(join(root, 'elsewhere'), join(root, 'pics'));
    const swapped = await s.openDir(W, dir);
    expect(swapped.ok && swapped.value.availability[asset.id]).toBe('missing');
    expect(swapped.ok && (await s.mediaPath(swapped.value.session, asset.id))).toBeNull();
  });

  it('deleting a project drops its grants and keeps those of other projects (KI-33)', async () => {
    const s = makeService();
    await s.init();
    const a = await savedWithLink(s, join(root, 'one.png'));
    const recent = (await s.listRecent()).find((r) => r.name === 'Demo');
    expect(recent).toBeTruthy();
    const other = await created(s, 'Other');
    await writeFile(join(root, 'two.png'), png(2, 2));
    const imp = await s.importFiles(W, other.projectId, [join(root, 'two.png')], 'link');
    expect(imp.ok && imp.value.assets.length).toBe(1);
    await s.close(W, other.projectId);
    const before = JSON.parse(await readFile(join(appData, 'linked-grants.json'), 'utf8')) as { grants: { projectId: string }[] };
    expect(new Set(before.grants.map((g) => g.projectId))).toEqual(new Set([a.projectId, other.projectId]));
    await s.scheduleDelete(recent!.recentId);
    await s.flushDeletes(); // carries the delete out now instead of waiting for the Undo window
    const after = JSON.parse(await readFile(join(appData, 'linked-grants.json'), 'utf8')) as { grants: { projectId: string }[] };
    expect(after.grants.map((g) => g.projectId)).toEqual([other.projectId]);
  });

  it('Save As keeps the linked files granted for the copy', async () => {
    const s = makeService();
    await s.init();
    const p = await created(s);
    await writeFile(join(root, 'mine.png'), png(2, 2));
    const imp = await s.importFiles(W, p.projectId, [join(root, 'mine.png')], 'link');
    const asset = imp.ok ? imp.value.assets[0]! : undefined;
    const doc = structuredClone(p.document);
    doc.entities.assets[asset!.id] = asset!;
    const copy = await s.saveAs(W, p.projectId, projects, 'Copy', doc);
    if (!copy.ok) throw new Error(copy.error.message);
    expect(copy.value.availability[asset!.id]).toBe('ok');
    await s.close(W, copy.value.projectId);
    const reopened = await makeService();
    await reopened.init();
    const again = await reopened.openDir(W, join(projects, 'Copy.msproj'));
    expect(again.ok && again.value.availability[asset!.id]).toBe('ok');
  });

  it('a damaged grant store is set aside and means no grants', async () => {
    const s = makeService();
    await s.init();
    const { dir, asset } = await savedWithLink(s, join(root, 'mine.png'));
    await writeFile(join(appData, 'linked-grants.json'), '{ broken');
    const again = makeService();
    await again.init();
    const opened = await again.openDir(W, dir);
    expect(opened.ok && opened.value.availability[asset.id]).toBe('missing');
    expect((await readdir(appData)).some((n) => n.startsWith('linked-grants.corrupt-'))).toBe(true);
  });
});

describe('relink the others in the same folder (KI-32, DEV-066)', () => {
  /** Three linked files in old/, a project that links them, then the files move to moved/ and the project reopens. */
  async function moved() {
    const s = makeService();
    await s.init();
    const p = await created(s);
    await mkdir(join(root, 'old'));
    const sizes = { 'a.png': 2, 'b.png': 3, 'c.png': 4 } as const;
    for (const [n, k] of Object.entries(sizes)) await writeFile(join(root, 'old', n), png(k, k));
    const imp = await s.importFiles(W, p.projectId, Object.keys(sizes).map((n) => join(root, 'old', n)), 'link');
    const assets = imp.ok ? imp.value.assets : [];
    const doc = structuredClone(p.document);
    for (const a of assets) doc.entities.assets[a.id] = a;
    expect((await s.save(W, p.projectId, doc, 1)).ok).toBe(true);
    await s.close(W, p.projectId);
    await rename(join(root, 'old'), join(root, 'moved'));
    const opened = await s.openDir(W, join(projects, 'Demo.msproj'));
    if (!opened.ok) throw new Error('open');
    const byName = Object.fromEntries(assets.map((a) => [a.name, a.id])) as Record<string, string>;
    return { s, o: opened.value, byName, dir: join(projects, 'Demo.msproj') };
  }

  it('offers the other missing files by name, size and hash, and grants nothing until confirmed', async () => {
    const { s, o, byName } = await moved();
    for (const id of Object.values(byName)) expect(o.availability[id]).toBe('missing');
    const re = await s.relink(W, o.projectId, byName['a.png']!, join(root, 'moved', 'a.png'));
    if (!re.ok) throw new Error(re.error.message);
    expect(re.value.alsoFound.map((f) => f.assetId).sort()).toEqual([byName['b.png']!, byName['c.png']!].sort());
    expect(re.value.offerId).toBeTruthy();
    expect(await s.mediaPath(o.session, byName['b.png']!)).toBeNull(); // offered, not granted
    const done = await s.relinkFound(W, o.projectId, re.value.offerId!, [byName['b.png']!, byName['c.png']!]);
    if (!done.ok) throw new Error(done.error.message);
    expect(done.value.assets.map((a) => a.path).sort()).toEqual([join(root, 'moved', 'b.png'), join(root, 'moved', 'c.png')]);
    expect(done.value.skipped).toEqual([]);
    expect(await s.mediaPath(o.session, byName['b.png']!)).toMatchObject({ mime: 'image/png' });
  });

  it('keeps the grants after the project is saved, closed and reopened in a new process', async () => {
    const { s, o, byName, dir } = await moved();
    const re = await s.relink(W, o.projectId, byName['a.png']!, join(root, 'moved', 'a.png'));
    const done = await s.relinkFound(W, o.projectId, re.ok ? re.value.offerId! : '', [byName['b.png']!, byName['c.png']!]);
    const doc = structuredClone(o.document);
    for (const a of [...(re.ok ? [re.value.asset] : []), ...(done.ok ? done.value.assets : [])]) doc.entities.assets[a.id] = a;
    expect((await s.save(W, o.projectId, doc, 2)).ok).toBe(true);
    await s.close(W, o.projectId);
    const later = makeService();
    await later.init();
    const again = await later.openDir(W, dir);
    for (const id of Object.values(byName)) expect(again.ok && again.value.availability[id]).toBe('ok');
  });

  it('does not offer a same-name file with other content, a symlink, a file in a subfolder, or an available or copied asset', async () => {
    const { s, o, byName } = await moved();
    await writeFile(join(root, 'moved', 'b.png'), png(9, 9)); // same name, other content
    await rm(join(root, 'moved', 'c.png'));
    await writeFile(join(root, 'elsewhere.png'), png(4, 4));
    await symlink(join(root, 'elsewhere.png'), join(root, 'moved', 'c.png')); // a link to the right content
    const re = await s.relink(W, o.projectId, byName['a.png']!, join(root, 'moved', 'a.png'));
    expect(re.ok && re.value.alsoFound).toEqual([]);
    expect(re.ok && re.value.offerId).toBeNull();
    await rm(join(root, 'moved', 'c.png'));
    await mkdir(join(root, 'moved', 'sub'));
    await writeFile(join(root, 'moved', 'sub', 'c.png'), png(4, 4));
    const again = await s.relink(W, o.projectId, byName['a.png']!, join(root, 'moved', 'a.png'));
    expect(again.ok && again.value.alsoFound).toEqual([]); // one folder level only
  });

  it('skips a file that was swapped between the offer and the confirmation', async () => {
    const { s, o, byName } = await moved();
    const re = await s.relink(W, o.projectId, byName['a.png']!, join(root, 'moved', 'a.png'));
    await writeFile(join(root, 'moved', 'b.png'), png(9, 9));
    const done = await s.relinkFound(W, o.projectId, re.ok ? re.value.offerId! : '', [byName['b.png']!, byName['c.png']!]);
    expect(done.ok && done.value.skipped).toEqual([byName['b.png']!]);
    expect(done.ok && done.value.assets.map((a) => a.id)).toEqual([byName['c.png']!]);
    expect(await s.mediaPath(o.session, byName['b.png']!)).toBeNull();
  });

  it('refuses a forged, reused, foreign-window or closed offer, and an asset that was not offered', async () => {
    const { s, o, byName, dir } = await moved();
    const re = await s.relink(W, o.projectId, byName['a.png']!, join(root, 'moved', 'a.png'));
    const offerId = re.ok ? re.value.offerId! : '';
    expect((await s.relinkFound(W, o.projectId, 'forged', [byName['b.png']!])).ok).toBe(false);
    expect((await s.relinkFound(2, o.projectId, offerId, [byName['b.png']!])).ok).toBe(false);
    const asked = await s.relinkFound(W, o.projectId, offerId, [byName['a.png']!, 'not-an-asset']); // a is not in the offer
    expect(asked.ok && asked.value.assets).toEqual([]);
    expect((await s.relinkFound(W, o.projectId, offerId, [byName['b.png']!])).ok).toBe(false); // single use
    // Closing the project drops its offers: reopen it and the old offer is gone.
    const re2 = await s.relink(W, o.projectId, byName['a.png']!, join(root, 'moved', 'a.png'));
    await s.close(W, o.projectId);
    const reopened = await s.openDir(W, dir);
    if (!reopened.ok) throw new Error('reopen');
    expect((await s.relinkFound(W, reopened.value.projectId, re2.ok ? re2.value.offerId! : '', [byName['b.png']!])).ok).toBe(false);
  });

  it('refuses an offer after its time limit', async () => {
    const { s, o, byName } = await moved();
    const re = await s.relink(W, o.projectId, byName['a.png']!, join(root, 'moved', 'a.png'));
    clock += 11 * 60_000;
    expect((await s.relinkFound(W, o.projectId, re.ok ? re.value.offerId! : '', [byName['b.png']!])).ok).toBe(false);
    expect(await s.mediaPath(o.session, byName['b.png']!)).toBeNull();
  });

  it('skips a file swapped for a symlink to the same content between the offer and the confirmation', async () => {
    const { s, o, byName } = await moved();
    const re = await s.relink(W, o.projectId, byName['a.png']!, join(root, 'moved', 'a.png'));
    await rename(join(root, 'moved', 'b.png'), join(root, 'elsewhere-b.png'));
    await symlink(join(root, 'elsewhere-b.png'), join(root, 'moved', 'b.png'));
    const done = await s.relinkFound(W, o.projectId, re.ok ? re.value.offerId! : '', [byName['b.png']!]);
    expect(done.ok && done.value.skipped).toEqual([byName['b.png']!]);
    expect(await s.mediaPath(o.session, byName['b.png']!)).toBeNull();
  });

  it('does not offer a file that is already available, and names the folder and the file on disk', async () => {
    const { s, o, byName } = await moved();
    const first = await s.relink(W, o.projectId, byName['b.png']!, join(root, 'moved', 'b.png')); // b is available now
    expect(first.ok && first.value.alsoFound.map((f) => f.assetId).sort()).toEqual([byName['a.png']!, byName['c.png']!].sort());
    expect(first.ok && first.value.folder).toBe(join(root, 'moved'));
    expect(first.ok && first.value.alsoFound.every((f) => f.file === f.name)).toBe(true);
    const second = await s.relink(W, o.projectId, byName['a.png']!, join(root, 'moved', 'a.png'));
    expect(second.ok && second.value.alsoFound.map((f) => f.assetId)).toEqual([byName['c.png']!]); // b is not offered again
  });

  it('a relink of a copied asset offers nothing', async () => {
    const s = makeService();
    await s.init();
    const p = await created(s);
    await writeFile(join(root, 'x.png'), png(2, 2));
    const imp = await s.importFiles(W, p.projectId, [join(root, 'x.png')], 'copy');
    const a = imp.ok ? imp.value.assets[0]! : undefined;
    const re = await s.relink(W, p.projectId, a!.id, join(root, 'x.png'));
    expect(re.ok && re.value.alsoFound).toEqual([]);
  });
});

describe('D2 authorization (IPC_SPEC §5, §6)', () => {
  it('requires the sender to own the project and every grant', async () => {
    const s = makeService();
    await s.init();
    const p = await created(s);
    const grants = new GrantStore();
    const auth = makeAuthorizeD2(grants, s);
    const mine = { windowId: W, role: 'editor' as const };
    const other = { windowId: 2, role: 'editor' as const };
    const file = grants.issue(W, join(root, 'a.png'), 'openFile', 'import');
    const req = { projectId: p.projectId, files: [file], mode: 'copy' };
    expect(auth(CH.assetsImport, req, mine)).toBe(true);
    expect(auth(CH.assetsImport, req, other)).toBe(false);
    expect(auth(CH.assetsImport, { ...req, files: [{ ...file, purpose: 'relink' }] }, mine)).toBe(false);
    expect(auth(CH.projectSave, { projectId: p.projectId }, other)).toBe(false);
    const folder = grants.issue(W, projects, 'folder', 'project');
    expect(auth(CH.projectCreate, { folder }, mine)).toBe(true);
    expect(auth(CH.projectCreate, { folder: grants.issue(W, root, 'openFile', 'import') }, mine)).toBe(false);
    expect(auth(CH.appInfo, undefined, mine)).toBe(false); // not a D2 channel: never authorized here
  });
});

it('ticks in the seed are whole numbers of the timebase per second', () => {
  expect(TIMEBASE % 30).toBe(0);
});
