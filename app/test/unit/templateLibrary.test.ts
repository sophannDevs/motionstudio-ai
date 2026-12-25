// DEV-231, IPC-62 to IPC-64 (PROJ-07, PROJ-08): templates are saved into, listed from and deleted from real folders. A
// failed save leaves nothing (PROJ-07 criterion 5), and a damaged template never hides the others (PROJ-08 criterion 5).
import { createHash } from 'node:crypto';
import { readdirSync, rmSync } from 'node:fs';
import { appendFile, cp, mkdir, mkdtemp, readFile, readdir, rename, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GrantStore } from '../../src/main/grants';
import { createHandlers, makeAuthorizeD2 } from '../../src/main/ipc/handlers';
import { createRouter } from '../../src/main/ipc/router';
import { createMediaHandler } from '../../src/main/media';
import { ProjectService } from '../../src/main/project/service';
import { TemplateLibrary } from '../../src/main/project/templateLibrary';
import { openTemplate } from '../../src/main/project/templateFolder';
import { cutForTemplate, templateContent, templateTexts, type TemplateDraft } from '../../src/shared/commands';
import {
  CH,
  CHANNELS,
  MAX_LISTED_TEMPLATES,
  NEW_PROJECT_DEFAULTS,
  TemplateListSchema,
  secondsToTicks as s,
  templateThumbUrl,
  type Asset,
  type ProjectDocument,
  type Result,
  type TemplateDetails,
} from '../../src/shared/schema';
import { wav } from '../support/audio';
import { png } from '../support/images';
import { sampleTemplate, writeTemplate } from '../support/template';

const temp: string[] = [];
afterEach(async () => {
  vi.useRealTimers();
  for (const d of temp.splice(0)) await rm(d, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
});
const value = <T>(r: Result<T>): T => {
  if (!r.ok) throw new Error(`${r.error.code}: ${r.error.message} ${JSON.stringify(r.error.details ?? {})}`);
  return r.value;
};
const text = (b: Buffer) => b.toString('base64');

/** Every file under a folder with its checksum, to see that nothing changed. */
async function files(dir: string): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  for (const e of await readdir(dir, { withFileTypes: true, recursive: true }))
    if (e.isFile()) out[relative(dir, join(e.parentPath, e.name)).replaceAll('\\', '/')] = createHash('sha256').update(await readFile(join(e.parentPath, e.name))).digest('hex');
  return out;
}

/** A saved project with two pictures (one linked) and a sound, and an empty library folder. */
async function setup(over: { decodes?: () => boolean | null; deleteDelayMs?: number } = {}) {
  const root = await mkdtemp(join(tmpdir(), 'ms-lib-'));
  temp.push(root);
  for (const d of ['app', 'files', 'library', 'trash']) await mkdir(join(root, d));
  const log = { warn: vi.fn(), error: vi.fn(), info: vi.fn(), debug: vi.fn(), file: 'x' };
  const decodes = over.decodes ?? (() => null);
  const now = () => new Date('2026-12-25T10:00:00.000Z');
  const trash = vi.fn((p: string) => rename(p, join(root, 'trash', p.split(/[\\/]/).at(-1)!)));
  // Every sound in these tests is 2 seconds long; ffprobe says so in the app.
  const probeAudio = async () => ({ ok: true as const, info: { mime: 'audio/wav' as const, ext: 'wav' as const, duration: s(2), sampleRate: 48000, channels: 1 } });
  const service = new ProjectService({ appDataDir: join(root, 'app'), appVersion: '0.1.0', now, trash, decodes, log, probeAudio });
  const project = value(await service.create(1, root, 'My film', NEW_PROJECT_DEFAULTS.settings));
  const { projectId } = project;
  const file = async (name: string, bytes: Uint8Array) => {
    await writeFile(join(root, 'files', name), bytes);
    return join(root, 'files', name);
  };
  const bring = async (path: string, mode: 'copy' | 'link'): Promise<Asset> => value(await service.importFiles(1, projectId, [path], mode)).assets[0]!;
  const sky = await bring(await file('sky.png', png(160, 90)), 'copy');
  const ball = await bring(await file('ball.png', png(20, 20, [0, 255, 0, 255])), 'link');
  const theme = await bring(await file('theme.wav', Buffer.from(wav({ seconds: 2, sampleRate: 48000 }))), 'copy');

  const doc: ProjectDocument = structuredClone(project.document);
  const e = doc.entities;
  for (const a of [sky, ball, theme]) e.assets[a.id] = a;
  const layer = (id: string, more: object) => {
    e.layers[id] = { id, name: id, kind: 'object', visible: true, locked: false, base: { x: 100, y: 100 }, anim: {}, blendMode: 'normal', ...more };
    e.clips[`c-${id}`] = { id: `c-${id}`, layerId: id, start: 0, duration: s(10) };
    doc.order.visualRoot.splice(1, 0, id);
  };
  layer('sky', { kind: 'background', assetId: sky.id });
  layer('ball', { assetId: ball.id });
  layer('title', { kind: 'text', text: { value: 'សួស្តី', fontFamily: 'Noto Sans Khmer', fontSize: 72, color: '#FFFFFF', align: 'center' } });
  e.audioTracks.m = { id: 'm', name: 'Music', kind: 'music', muted: false, solo: false, locked: false, gainDb: 0, pan: 0 };
  e.audioClips.mc = { id: 'mc', audioTrackId: 'm', start: 0, duration: s(2), source: { kind: 'asset', assetId: theme.id }, trimIn: 0, gainDb: 0, fadeIn: 0, fadeOut: 0 };
  doc.order.audioTracks = ['m'];
  value(await service.save(1, projectId, doc, 1));

  let folder: string | undefined = join(root, 'library');
  const setFolder = (f: string | undefined) => (folder = f);
  const library = new TemplateLibrary({ folder: () => folder, appVersion: '0.1.0', now, trash, decodes, projects: service, log, deleteDelayMs: over.deleteDelayMs ?? 60_000 });
  const draftOf = (from: ProjectDocument = doc): TemplateDraft => {
    let n = 0;
    const r = cutForTemplate(from, { kind: 'scene', sceneId: from.order.scenes[0]! }, () => `k${++n}`);
    if (!r.ok) throw new Error(r.reason);
    return { kind: 'scene', name: 'Folk tale', category: 'stories', note: 'Drawn by me', ...templateContent(r.cut, templateTexts(r.cut.doc), new Set([theme.id])) };
  };
  const save = (more: { draft?: TemplateDraft; thumb?: string } = {}, windowId = 1) => library.save(windowId, { projectId, draft: draftOf(), thumb: text(png(64, 36)), ...more });
  const saved = async () => value(await save()).ref;
  const templates = join(root, 'library', 'templates');
  const inLibrary = () => readdir(templates).catch(() => []);
  return { root, service, library, project, projectId, doc, sky, ball, theme, draftOf, save, saved, setFolder, templates, inLibrary, trash, log };
}
const usable = (list: { items: { state: string }[] }) => list.items.filter((i) => i.state === 'ok') as TemplateDetails[];

describe('saving a template (IPC-63)', () => {
  it('writes the template, its picture and its files, and changes nothing in the project (PROJ-07 criterion 1)', async () => {
    const t = await setup();
    const before = await files(join(t.root, 'My film.msproj'));
    const linked = await files(join(t.root, 'files'));
    const ref = await t.saved();
    expect(ref).toMatch(/^tpl-[0-9a-f]{16}$/);
    expect(Object.keys(await files(t.templates)).sort()).toEqual(['media/001.png', 'media/002.png', 'media/003.wav', 'template.json', 'thumb.png'].map((f) => `${ref}/v1/${f}`).sort());
    const opened = await openTemplate(join(t.templates, ref, 'v1'), () => null);
    for (const a of [t.sky, t.ball, t.theme]) expect((await opened.media(a.id)).bytes.length).toBe(a.sizeBytes);
    expect((await opened.thumb())!.equals(png(64, 36))).toBe(true);
    const json = await readFile(join(t.templates, ref, 'v1', 'template.json'), 'utf8');
    expect(json).not.toContain('\n');
    for (const secret of ['My film', t.projectId, 'ms-lib-', JSON.stringify(t.root).slice(1, -1), t.root.replaceAll('\\', '/')]) expect(json).not.toContain(secret);
    expect(await files(join(t.root, 'My film.msproj'))).toEqual(before);
    expect(await files(join(t.root, 'files'))).toEqual(linked);
  });

  it('lists what it saved, from the template itself', async () => {
    const t = await setup();
    const ref = await t.saved();
    expect(await t.library.list()).toEqual({
      folder: 'ok',
      more: false,
      items: [
        expect.objectContaining({ state: 'ok', ref, name: 'Folk tale', category: 'stories', note: 'Drawn by me', kind: 'scene', createdAt: '2026-12-25T10:00:00.000Z', duration: s(10), width: 1920, height: 1080, fps: 30, scenes: 1, texts: 1, characters: [], files: 3, bytes: t.sky.sizeBytes + t.ball.sizeBytes + t.theme.sizeBytes }),
      ],
    });
  });

  it('saves without a picture when none could be drawn, and refuses one that is not a small PNG', async () => {
    const t = await setup();
    const ref = value(await t.library.save(1, { projectId: t.projectId, draft: t.draftOf() })).ref;
    expect(await readdir(join(t.templates, ref, 'v1'))).toEqual(['media', 'template.json']);
    expect(await t.library.picture(ref)).toBeNull();
    for (const thumb of [text(png(1025, 10)), text(Buffer.from('not a picture')), `${text(png(4, 4))}!`]) expect(await t.save({ thumb })).toMatchObject({ ok: false, error: { code: 'E_INVALID' } });
    expect(await t.inLibrary()).toEqual([ref]);
  });

  describe('leaves nothing in the library when it fails (PROJ-07 criterion 5)', () => {
    type Setup = Awaited<ReturnType<typeof setup>>;
    const bad = (t: Setup, change: (d: TemplateDraft) => void): Promise<Result<unknown>> => {
      const draft = structuredClone(t.draftOf());
      change(draft);
      return t.save({ draft });
    };
    it.each<[string, string, string, (t: Setup) => Promise<Result<unknown>>]>([
      ['a file is gone', 'E_NOT_FOUND', '“ball.png” is missing. Relink it first.', async (t) => (await rm(join(t.root, 'files', 'ball.png')), t.save())],
      ['a linked picture now has another size', 'E_CONFLICT', '“ball.png” has changed since it was added to the project. Relink or replace it, then try again.', async (t) => (await writeFile(join(t.root, 'files', 'ball.png'), png(30, 30)), t.save())],
      ['a sound has changed', 'E_CONFLICT', '“theme.wav” has changed since it was added to the project. Relink or replace it, then try again.', async (t) => (await appendFile(join(t.root, 'My film.msproj', ...t.theme.path.split('/')), 'x'), t.save())],
      ['a file is not what its record says', 'E_CORRUPT', '“ball.png” cannot be copied. An image cannot be used. Not a supported image. Use PNG, JPEG or WebP.', async (t) => (await writeFile(join(t.root, 'files', 'ball.png'), 'text'), t.save())],
      ['the window shows another file', 'E_CONFLICT', '“sky.png” differs from the one on screen. Save the project, then try again.', (t) => bad(t, (d) => (d.content.entities.assets[t.sky.id]!.sha256 = 'b'.repeat(64)))],
      ['an asset is unknown', 'E_NOT_FOUND', '“A file” is missing. Relink it first.', (t) => bad(t, (d) => (d.content.entities.layers.sky!.assetId = 'unknown'))],
      ['a line slipped in', 'E_INVALID', 'The template holds a voice, a script line or a voice recording. Templates must not.', (t) => bad(t, (d) => (d.content.entities.audioTracks.m!.kind = 'voiceover'))],
      ['a hidden layer slipped in', 'E_INVALID', 'The template has a hidden layer.', (t) => bad(t, (d) => (d.content.entities.layers.ball!.visible = false))],
      ['a slot names nothing', 'E_INVALID', 'The template asks for a text that is not in it.', (t) => bad(t, (d) => (d.slots[0]!.layerIds = ['ball']))],
      ['the project is not open in this window', 'E_NOT_FOUND', 'The project is not open.', (t) => t.save({}, 2)],
    ])('%s', async (_name, code, message, act) => {
      const t = await setup();
      const r = await act(t);
      expect(r).toMatchObject({ ok: false, error: { code, message } });
      expect(await t.inLibrary()).toEqual([]);
      expect((await t.library.list()).items).toEqual([]);
      // The log has the kind of problem, never a file's name (SR-35).
      expect(t.log.warn.mock.calls).toEqual([['templates', 'not saved', { code }]]);
      // The same project saves once the reason is gone.
      if (code === 'E_INVALID') expect(await t.save()).toMatchObject({ ok: true });
    });

    it('a voice recording, whatever the window says it is', async () => {
      const t = await setup();
      const prep = value(await t.service.prepareGenerated(1, t.projectId));
      await writeFile(prep.tmpPath, Buffer.from(wav({ seconds: 2, sampleRate: 48000 })));
      const take = value(await t.service.adoptGenerated(1, t.projectId, prep, 'line.wav', 'voxcpm2'));
      const draft = structuredClone(t.draftOf());
      draft.content.entities.assets[take.id] = { ...take, origin: { kind: 'import' } };
      draft.content.entities.audioClips.mc!.source.assetId = take.id;
      expect(await t.save({ draft })).toMatchObject({ ok: false, error: { code: 'E_INVALID', message: 'A template cannot hold a voice recording.' } });
      expect(await t.inLibrary()).toEqual([]);
    });

    it('the library goes away, or a picture proves to be damaged, half way', async () => {
      const t = await setup();
      let pictures = 0;
      const act = { onSecond: (): boolean | null => null };
      // Called for each picture just before it is copied, so on the second one the first is already in the library.
      const decodes = () => (++pictures === 2 ? act.onSecond() : null);
      const library = new TemplateLibrary({ folder: () => join(t.root, 'library'), appVersion: '0.1.0', now: () => new Date('2026-12-25T10:00:00.000Z'), trash: t.trash, decodes, projects: t.service, log: t.log });
      const save = () => ((pictures = 0), library.save(1, { projectId: t.projectId, draft: t.draftOf() }));
      let copied: string[] = [];
      act.onSecond = () => ((copied = readdirSync(t.templates, { recursive: true }).map(String)), false);
      expect(await save()).toMatchObject({ ok: false, error: { code: 'E_CORRUPT', message: '“sky.png” cannot be copied. An image is damaged.' } });
      expect(copied.some((f) => f.endsWith('001.png'))).toBe(true);
      expect(await t.inLibrary()).toEqual([]);
      act.onSecond = () => (rmSync(t.templates, { recursive: true }), null);
      expect(await save()).toMatchObject({ ok: false, error: { code: 'E_IO', message: 'Your library folder was not found. If it is on another drive, connect it.' } });
      expect(await readdir(join(t.root, 'library'))).toEqual([]);
    });
  });

  it('a file has the name the user sees, also when a rename is not saved yet (PROJ-07 criterion 4)', async () => {
    const t = await setup();
    const renamed = structuredClone(t.doc);
    renamed.entities.assets[t.sky.id]!.name = 'evening.png';
    const { ref } = value(await t.save({ draft: t.draftOf(renamed) }));
    const { template } = await openTemplate(join(t.templates, ref, 'v1'), () => null);
    expect(Object.values(template.content.entities.assets).map((a) => a.name).sort()).toEqual(['ball.png', 'evening.png', 'theme.wav']);
    renamed.entities.assets[t.ball.id]!.name = 'moon.png';
    await rm(join(t.root, 'files', 'ball.png'));
    expect(await t.save({ draft: t.draftOf(renamed) })).toMatchObject({ ok: false, error: { message: '“moon.png” is missing. Relink it first.' } });
  });

  it('a linked picture of the same size is saved as it is now', async () => {
    const t = await setup();
    const repainted = png(20, 20, [1, 2, 3, 255]);
    await writeFile(join(t.root, 'files', 'ball.png'), repainted);
    const opened = await openTemplate(join(t.templates, await t.saved(), 'v1'), () => null);
    expect((await opened.media(t.ball.id)).bytes.equals(repainted)).toBe(true);
  });

  it('saves one template at a time, and does not list one before it is whole', async () => {
    const t = await setup();
    const first = t.save();
    expect(await t.save()).toMatchObject({ ok: false, error: { code: 'E_RATE' } });
    const during = t.library.list();
    const { ref } = value(await first);
    for (const i of (await during).items) expect(i).toMatchObject({ ref, state: 'ok' });
    expect(usable(await t.library.list()).map((i) => i.ref)).toEqual([ref]);
  });

  it('needs the library folder, and makes only its own folder in it', async () => {
    const t = await setup();
    t.setFolder(undefined);
    expect(await t.save()).toMatchObject({ ok: false, error: { code: 'E_NOT_FOUND', message: 'Choose a folder for your templates first.' } });
    expect(await t.library.list()).toEqual({ folder: 'notSet', items: [], more: false });
    t.setFolder(join(t.root, 'unplugged'));
    expect(await t.save()).toMatchObject({ ok: false, error: { code: 'E_NOT_FOUND', message: 'Your library folder was not found. If it is on another drive, connect it.' } });
    expect(await t.library.list()).toEqual({ folder: 'notFound', items: [], more: false });
    expect(await readdir(t.root)).not.toContain('unplugged');
    t.setFolder(join(t.root, 'library'));
    expect(await t.library.list()).toEqual({ folder: 'ok', items: [], more: false });
    expect(await readdir(join(t.root, 'library'))).toEqual([]);
    await t.saved();
    expect(await readdir(join(t.root, 'library'))).toEqual(['templates']);
  });
});

describe('listing templates (IPC-62)', () => {
  it('shows a damaged one with its reason beside the others (PROJ-08 criterion 5)', async () => {
    const t = await setup();
    const good = await t.saved();
    const at = (name: string) => join(t.templates, name, 'v1');
    const change = async (id: string, edit: (x: ReturnType<typeof sampleTemplate>) => void) => {
      const x = sampleTemplate();
      x.id = id;
      edit(x);
      return writeTemplate(at(id), x);
    };
    await writeTemplate(at('tpl-text'), 'not json');
    await rm(join(await change('tpl-lost', () => undefined), 'media', '001.png'));
    await change('tpl-new', (x) => Object.assign(x, { version: 2 }));
    await cp(join(t.templates, good), join(t.templates, `${good} - Copy`), { recursive: true });
    await cp(join(t.templates, good), join(t.templates, 'TPL-UPPER'), { recursive: true });
    await cp(at(good), join(t.templates, 'tpl-v2', 'v2'), { recursive: true });
    await mkdir(join(t.templates, 'tpl-half', 'v1', 'media'), { recursive: true }); // what a crash leaves
    // Not templates: an ordinary file, an empty folder, and a folder of something else.
    await writeFile(join(t.templates, 'notes.txt'), 'x');
    await mkdir(join(t.templates, 'empty'));
    await mkdir(join(t.templates, 'pictures', 'holiday'), { recursive: true });
    // A link is passed over, so that deleting it can never reach what it leads to.
    await symlink(join(t.templates, good), join(t.templates, 'tpl-link'), 'junction');
    await mkdir(join(t.templates, 'tpl-inner'));
    await symlink(at(good), join(t.templates, 'tpl-inner', 'v1'), 'junction');

    const list = await t.library.list();
    expect(TemplateListSchema.safeParse(list).success).toBe(true);
    expect(usable(list).map((i) => i.ref)).toEqual([good]);
    const renamed = 'This folder was copied or renamed, so its name is not the template’s own.';
    expect(list.items.slice(1).map((i) => [i.name, i.state, i.state === 'ok' ? '' : i.reason])).toEqual([
      ['Fact with Dara', 'damaged', 'A file of the template is missing from the package.'],
      ['Folk tale', 'damaged', renamed],
      ['Folk tale', 'damaged', renamed],
      ['Folk tale', 'damaged', renamed],
      ['tpl-half', 'damaged', 'No MotionStudio template was found in that folder.'],
      ['tpl-inner', 'damaged', 'The template has a link in it. Links are not allowed.'],
      ['tpl-new', 'newer', 'This template was made by a newer version of MotionStudio AI.'],
      ['tpl-text', 'damaged', 'The template’s description file is damaged.'],
    ]);
    // Each has its own reference, and none is a folder name that is not an ID.
    const refs = list.items.map((i) => i.ref);
    expect(new Set(refs).size).toBe(refs.length);
    expect(refs.every((r) => /^(tpl-[a-z0-9]+|x-[0-9a-f]{32})$/.test(r))).toBe(true);
  });

  it('reads the new folder when it was changed while a list was being made', async () => {
    const t = await setup();
    const ref = await t.saved();
    const [first, shared] = [t.library.list(), t.library.list()];
    expect(shared).toBe(first);
    await mkdir(join(t.root, 'second'));
    t.setFolder(join(t.root, 'second'));
    const other = t.library.list();
    expect((await other).items).toEqual([]);
    expect((await first).items.map((i) => i.ref)).toEqual([ref]);
  });

  it('shows nothing for a folder that has gone since the list was started', async () => {
    const t = await setup();
    const gone = await t.saved();
    await rm(join(t.templates, gone), { recursive: true });
    expect(await t.library['item'](gone, { name: gone, path: join(t.templates, gone) })).toBeNull();
  });

  it('refuses a templates folder that is a link', async () => {
    const t = await setup();
    await mkdir(join(t.root, 'elsewhere'));
    await symlink(join(t.root, 'elsewhere'), t.templates, 'junction');
    expect((await t.library.list()).folder).toBe('notFound');
    expect(await t.save()).toMatchObject({ ok: false, error: { code: 'E_NOT_FOUND' } });
    expect(await readdir(join(t.root, 'elsewhere'))).toEqual([]);
  });

  it('shows the newest version, and the newest template first', async () => {
    const t = await setup();
    const add = async (id: string, templateVersion: number, day: string) => {
      const x = sampleTemplate();
      const at = `2026-12-${day}T00:00:00.000Z`;
      const { project, entities } = x.content;
      Object.assign(x, { id, templateVersion, name: `${id} v${templateVersion}`, createdAt: at });
      Object.assign(project, { createdAt: at, modifiedAt: at });
      for (const a of Object.values(entities.assets)) a.importedAt = at;
      await writeTemplate(join(t.templates, id, `v${templateVersion}`), x);
    };
    await add('a', 1, '01');
    await add('a', 2, '02');
    await add('a', 10, '03');
    await add('b', 1, '04');
    expect((await t.library.list()).items.map((i) => i.name)).toEqual(['b v1', 'a v10']);
  });

  it(`lists at most ${MAX_LISTED_TEMPLATES}, and says there are more`, async () => {
    const t = await setup();
    await Promise.all(Array.from({ length: MAX_LISTED_TEMPLATES + 1 }, (_, i) => mkdir(join(t.templates, `t${i}`, 'v1'), { recursive: true })));
    const list = await t.library.list();
    expect([list.items.length, list.more]).toEqual([MAX_LISTED_TEMPLATES, true]);
  });
});

describe('deleting a template (IPC-64, PROJ-08 criterion 6)', () => {
  it('leaves the list at once, and comes back with Undo', async () => {
    const t = await setup();
    const [one, two] = [await t.saved(), await t.saved()];
    expect(value(await t.library.scheduleDelete(one))).toBeNull();
    expect(value(await t.library.scheduleDelete(one))).toBeNull(); // asked twice
    expect((await t.library.list()).items.map((i) => i.ref)).toEqual([two]);
    expect(t.library.undoDelete(one)).toMatchObject({ ok: true });
    expect((await t.library.list()).items).toHaveLength(2);
    await t.library.settle(); // carries out every delete that still waits: none does
    expect(t.trash).not.toHaveBeenCalled();
    expect(await t.inLibrary()).toEqual([one, two].sort());
  });

  it('goes to the trash after the Undo time', async () => {
    const t = await setup({ deleteDelayMs: 20 });
    const [one, two] = [await t.saved(), await t.saved()];
    value(await t.library.scheduleDelete(one));
    await vi.waitFor(async () => expect(await readdir(join(t.root, 'trash'))).toEqual([one]));
    expect(Object.keys(await files(join(t.root, 'trash')))).toHaveLength(5);
    expect(await t.inLibrary()).toEqual([two]);
    expect(t.library.undoDelete(one)).toMatchObject({ ok: false, error: { code: 'E_NOT_FOUND', message: 'It is too late to undo.' } });
    expect(await t.library.scheduleDelete(one)).toMatchObject({ ok: false, error: { code: 'E_NOT_FOUND' } });
  });

  it('of a copy never touches the template it was made from', async () => {
    const t = await setup({ deleteDelayMs: 1 });
    const ref = await t.saved();
    await cp(join(t.templates, ref), join(t.templates, `${ref} - Copy`), { recursive: true });
    const copy = (await t.library.list()).items.find((i) => i.state === 'damaged')!;
    expect(await t.library.about(copy.ref)).toEqual({ name: 'Folk tale', folder: `${ref} - Copy` });
    value(await t.library.scheduleDelete(copy.ref));
    await vi.waitFor(async () => expect(await t.inLibrary()).toEqual([ref]));
    expect(usable(await t.library.list()).map((i) => i.ref)).toEqual([ref]);
  });

  it('can never reach out of the library', async () => {
    const t = await setup({ deleteDelayMs: 1 });
    const ref = await t.saved();
    await symlink(join(t.root, 'files'), join(t.templates, 'tpl-link'), 'junction');
    for (const bad of ['tpl-link', '..', '../files', 'templates', `x-${createHash('sha256').update('tpl-link').digest('hex').slice(0, 32)}`]) expect(await t.library.scheduleDelete(bad)).toMatchObject({ ok: false });
    // A link that takes the folder's place while Undo is still open is not followed either.
    const slow = await setup({ deleteDelayMs: 60_000 });
    const other = await slow.saved();
    value(await slow.library.scheduleDelete(other));
    await rm(join(slow.templates, other), { recursive: true });
    await symlink(join(slow.root, 'files'), join(slow.templates, other), 'junction');
    await slow.library.settle();
    expect(slow.trash).not.toHaveBeenCalled();
    expect(await readdir(join(slow.root, 'files'))).toHaveLength(3);
    expect(await t.inLibrary()).toEqual([ref, 'tpl-link'].sort());
  });

  it('is carried out on quit, and a template that cannot be moved shows again', async () => {
    const t = await setup();
    const ref = await t.saved();
    t.trash.mockRejectedValueOnce(new Error('busy'));
    value(await t.library.scheduleDelete(ref));
    await t.library.settle();
    expect((await t.library.list()).items.map((i) => i.ref)).toEqual([ref]);
    value(await t.library.scheduleDelete(ref));
    await t.library.settle();
    expect(await t.inLibrary()).toEqual([]);
  });
});

describe('the channels and the picture address', () => {
  it('work only for the project’s own window, and delete only after the system’s question', async () => {
    const t = await setup();
    const grants = new GrantStore();
    const { invoke } = createHandlers({ grants, service: t.service, templates: t.library, log: t.log } as unknown as Parameters<typeof createHandlers>[0]);
    const confirmD3 = vi.fn(async () => false);
    let clock = 0;
    const router = createRouter<number>({ resolveSender: (windowId) => ({ windowId, role: 'editor' }), invokeHandlers: invoke, sendHandlers: {}, confirmD3, authorizeD2: makeAuthorizeD2(grants, t.service), log: t.log, now: () => (clock += 1000), checkResponses: true });
    expect([CH.templatesList, CH.templatesSave, CH.templatesDelete, CH.templatesUndoDelete].map((c) => [CHANNELS[c].id, CHANNELS[c].level])).toEqual([['IPC-62', 'D0'], ['IPC-63', 'D2'], ['IPC-64', 'D3'], ['IPC-64', 'D1']]);
    const request = { projectId: t.projectId, draft: t.draftOf(), thumb: text(png(64, 36)) };
    expect(await router.invoke(CH.templatesSave, 2, request)).toMatchObject({ ok: false, error: { code: 'E_GRANT' } });
    expect(await router.invoke(CH.templatesSave, 1, { ...request, folder: '/tmp' })).toMatchObject({ ok: false, error: { code: 'E_INVALID' } });
    const { ref } = value((await router.invoke(CH.templatesSave, 1, request)) as Result<{ ref: string }>);
    expect(await router.invoke(CH.templatesList, 1, undefined)).toMatchObject({ ok: true, value: { folder: 'ok', items: [{ ref }] } });
    expect(await router.invoke(CH.templatesDelete, 1, { ref })).toMatchObject({ ok: false, error: { code: 'E_DENIED' } });
    expect((await t.library.list()).items).toHaveLength(1);
    confirmD3.mockResolvedValueOnce(true);
    expect(await router.invoke(CH.templatesDelete, 1, { ref })).toEqual({ ok: true, value: null });
    expect(await router.invoke(CH.templatesUndoDelete, 1, { ref })).toEqual({ ok: true, value: null });
    expect(await router.invoke(CH.templatesDelete, 1, { ref: '../x' })).toMatchObject({ ok: false, error: { code: 'E_INVALID' } });
    expect(await router.invoke(CH.templatesUndoDelete, 1, { ref })).toMatchObject({ ok: false, error: { code: 'E_NOT_FOUND' } });
  });

  it('serves a card’s picture by reference, checked, with no project open', async () => {
    const t = await setup();
    const ref = await t.saved();
    const get = createMediaHandler({ mediaPath: async () => null, templatePicture: (r) => t.library.picture(r) }, 'app://bundle');
    const ok = await get(new Request(templateThumbUrl(ref), { headers: { Origin: 'app://bundle' } }));
    expect([ok.status, ok.headers.get('Content-Type'), ok.headers.get('Access-Control-Allow-Origin')]).toEqual([200, 'image/png', null]);
    expect(Buffer.from(await ok.arrayBuffer()).equals(png(64, 36))).toBe(true);
    const status = async (url: string) => (await get(new Request(url))).status;
    expect(await status(templateThumbUrl('tpl-unknown'))).toBe(404);
    expect(await status(templateThumbUrl('../../secret'))).toBe(404);
    expect(await status(`ms-media://templates/asset/${ref}`)).toBe(404);
    expect((await createMediaHandler({ mediaPath: async () => null })(new Request(templateThumbUrl(ref)))).status).toBe(404);
    // Swapped for something else afterwards.
    await writeFile(join(t.templates, ref, 'v1', 'thumb.png'), 'not a picture');
    expect(await status(templateThumbUrl(ref))).toBe(404);
    await rm(join(t.templates, ref, 'v1'), { recursive: true });
    await symlink(join(t.root, 'files'), join(t.templates, ref, 'v1'), 'junction');
    await writeFile(join(t.root, 'files', 'thumb.png'), png(8, 8));
    expect(await status(templateThumbUrl(ref))).toBe(404);
  });
});
