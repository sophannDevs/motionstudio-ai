// The template library (PROJ-07, PROJ-08; DEV-231; DEC-058): the `templates` folder in the library folder the user chose,
// with `<id>/v1/` for each template. Anyone, or a sync program, may change these folders, so nothing is remembered:
// each template is checked every time it is listed. No Electron import, so all of it can be tested on a normal folder.
import { createHash, randomBytes } from 'node:crypto';
import { lstat, mkdir, readFile, readdir, rm, stat } from 'node:fs/promises';
import { join } from 'node:path';
import {
  MAX_LISTED_TEMPLATES,
  TEMPLATE_FILE,
  TEMPLATE_LIMITS,
  TEMPLATE_THUMB,
  TemplateSchema,
  fail,
  ok,
  parseTemplate,
  templateDetails,
  usedAssetIds,
  type Asset,
  type RequestOf,
  type CH,
  type Result,
  type TemplateItem,
  type TemplateList,
} from '../../shared/schema';
import { makeTemplate } from '../../shared/commands';
import { audioHeader } from '../assets/audioProbe';
import { madePng } from '../assets/probe';
import { writeFileAtomic } from '../storage/atomic';
import { PackageRefusal, corrupt, imagesChecker, type Decodes } from './packageFolder';
import { ioMessage, type ProjectService, type ServiceDeps } from './service';
import { cardPicture, openTemplate } from './templateFolder';

export interface LibraryDeps extends Pick<ServiceDeps, 'appVersion' | 'now' | 'trash' | 'deleteDelayMs' | 'log'> {
  /** The library folder from the settings, if one is chosen. */
  folder: () => string | undefined;
  decodes: Decodes;
  /** Main's own records and files of an open project's assets. */
  projects: Pick<ProjectService, 'assetFiles'>;
}
type SaveRequest = RequestOf<typeof CH.templatesSave>;

const sha256 = (b: Uint8Array | string) => createHash('sha256').update(b).digest('hex');
const CODE = /^x-[0-9a-f]{32}$/;
/** A template is known by its folder's name, which is its ID. A folder of any other name gets a code, never its name. */
const refOf = (name: string): string => (TemplateSchema.shape.id.safeParse(name).success && !CODE.test(name) ? name : `x-${sha256(name).slice(0, 32)}`);

const NOT_SET = 'Choose a folder for your templates first.';
const NOT_FOUND = 'Your library folder was not found. If it is on another drive, connect it.';
const RENAMED = 'This folder was copied or renamed, so its name is not the template’s own.';

export class TemplateLibrary {
  /** Not listed: a template being written, or on its way to the trash. */
  private readonly hidden = new Set<string>();
  private readonly pendingDelete = new Map<string, { timer: NodeJS.Timeout; path: string }>();
  private saving: Promise<unknown> | null = null;
  private listing: { folder: string | undefined; run: Promise<TemplateList> } | null = null;

  constructor(private readonly d: LibraryDeps) {}

  // ---------- reading ----------

  /** The `templates` folder, which need not exist yet. It must be a real folder: a link could lead anywhere. */
  private async root(): Promise<{ state: 'ok'; dir: string } | { state: 'notSet' | 'notFound' }> {
    const folder = this.d.folder();
    if (folder === undefined) return { state: 'notSet' };
    const dir = join(folder, 'templates');
    const found = await stat(folder).then((s) => s.isDirectory(), () => false);
    const real = await lstat(dir).then((s) => s.isDirectory(), (e: NodeJS.ErrnoException) => e.code === 'ENOENT');
    return found && real ? { state: 'ok', dir } : { state: 'notFound' };
  }

  /** Every folder in the library, by reference. Links are passed over: they are not folders the app made. */
  private async folders(dir: string): Promise<Map<string, { name: string; path: string }>> {
    const all = await readdir(dir, { withFileTypes: true }).catch((e: NodeJS.ErrnoException) => {
      if (e.code === 'ENOENT') return [];
      throw e;
    });
    return new Map(all.filter((e) => e.isDirectory()).map(({ name }) => [refOf(name), { name, path: join(dir, name) }]));
  }

  private async find(ref: string): Promise<{ name: string; path: string } | null> {
    if (this.hidden.has(ref)) return null;
    const root = await this.root();
    return root.state === 'ok' ? ((await this.folders(root.dir).catch(() => null))?.get(ref) ?? null) : null;
  }

  /** The newest version's folder; null in a folder that holds none, which is not a template. */
  private async version(path: string): Promise<{ n: number; dir: string } | null> {
    const n = (await readdir(path)).reduce((max, name) => Math.max(max, Number(/^v([1-9][0-9]{0,3})$/.exec(name)?.[1] ?? 0)), 0);
    return n > 0 ? { n, dir: join(path, `v${n}`) } : null;
  }

  /** What the gallery shows of one folder; null when it is no template. A problem with one never stops the others. */
  private async item(ref: string, { name, path }: { name: string; path: string }): Promise<TemplateItem | null> {
    let about = name;
    try {
      const v = await this.version(path);
      if (!v) return null;
      if (!(await lstat(v.dir)).isDirectory()) throw corrupt('The template has a link in it. Links are not allowed.');
      const { template } = await openTemplate(v.dir, this.d.decodes);
      about = template.name;
      // Delete works on the folder, so a copy must never pass for the template it was made from.
      if (template.id !== name || template.templateVersion !== v.n) throw corrupt(RENAMED);
      return templateDetails(ref, template);
    } catch (e) {
      // It may have gone to the trash since the folders were read; then there is nothing to show.
      if (!(await lstat(path).then(() => true, () => false))) return null;
      const known = e instanceof PackageRefusal ? e : null;
      return { state: known?.code === 'E_NEWER_VERSION' ? 'newer' : 'damaged', ref, name: known?.about ?? about, reason: known?.message ?? 'The template could not be read.' };
    }
  }

  /** Callers that ask while a list of the same folder is being made share it. */
  list(): Promise<TemplateList> {
    const folder = this.d.folder();
    if (this.listing && this.listing.folder === folder) return this.listing.run;
    const run = this.read().finally(() => {
      if (this.listing?.run === run) this.listing = null;
    });
    this.listing = { folder, run };
    return run;
  }

  private async read(): Promise<TemplateList> {
    const root = await this.root();
    if (root.state !== 'ok') return { folder: root.state, items: [], more: false };
    let folders;
    try {
      folders = await this.folders(root.dir);
    } catch {
      return { folder: 'notFound', items: [], more: false };
    }
    const items: TemplateItem[] = [];
    let more = false;
    for (const [ref, f] of [...folders].sort((a, b) => (a[1].name < b[1].name ? -1 : 1))) {
      if (this.hidden.has(ref)) continue;
      if (items.length === MAX_LISTED_TEMPLATES) {
        more = true;
        break;
      }
      const item = await this.item(ref, f);
      if (item) items.push(item);
    }
    // Newest first, and those that cannot be used at the end.
    const age = (i: TemplateItem) => (i.state === 'ok' ? i.createdAt : '');
    items.sort((a, b) => (age(a) < age(b) ? 1 : age(a) > age(b) ? -1 : a.name.localeCompare(b.name)));
    // One may have been hidden while the others were read.
    return { folder: 'ok', items: items.filter((i) => !this.hidden.has(i.ref)), more };
  }

  /** The card's picture for the media address; null when there is none to show. */
  async picture(ref: string): Promise<Buffer | null> {
    const found = await this.find(ref);
    const v = found && (await this.version(found.path).catch(() => null));
    if (!v || !(await lstat(v.dir).then((s) => s.isDirectory(), () => false))) return null;
    return cardPicture(v.dir, this.d.decodes);
  }

  /** What the system's question before a delete names; both names are read from the disk. */
  async about(ref: string): Promise<{ name: string; folder: string } | null> {
    const found = await this.find(ref);
    const item = found && (await this.item(ref, found));
    return item ? { name: item.name, folder: found.name } : null;
  }

  // ---------- saving (IPC-63) ----------

  async save(windowId: number, req: SaveRequest): Promise<Result<{ ref: string }>> {
    // One at a time, so that waiting templates cannot fill the memory.
    if (this.saving) return fail('E_RATE', { message: 'Another template is being saved. Try again in a moment.' });
    const run = this.write(windowId, req);
    this.saving = run;
    try {
      return ok({ ref: await run });
    } catch (e) {
      // Only the code goes into the log: a reason can name the user's files (SR-35).
      this.d.log.warn('templates', 'not saved', { code: e instanceof PackageRefusal ? e.code : ((e as NodeJS.ErrnoException).code ?? 'unknown') });
      if (e instanceof PackageRefusal) return fail(e.code, { message: e.message, ...(e.problems.length > 0 ? { details: { problems: e.problems } } : {}) });
      return fail('E_IO', { message: (e as NodeJS.ErrnoException).code === 'ENOENT' ? NOT_FOUND : ioMessage(e) });
    } finally {
      this.saving = null;
      this.listing = null; // a list made meanwhile does not have it
    }
  }

  /**
   * Main's own record of each asset the content uses, checked before anything is written. Only the name is the one on
   * screen: a rename reaches main with the next save, and the user was shown the new name (PROJ-07 criterion 4).
   */
  private async sources(windowId: number, { projectId, draft }: SaveRequest): Promise<Map<string, { asset: Asset; file: string }>> {
    const used = usedAssetIds(draft.content);
    if (used.size > TEMPLATE_LIMITS.maxFiles) throw new PackageRefusal('E_INVALID', `The template has more than ${TEMPLATE_LIMITS.maxFiles} files.`);
    const known = await this.d.projects.assetFiles(windowId, projectId, used);
    if (!known) throw new PackageRefusal('E_NOT_FOUND', 'The project is not open.');
    const out = new Map<string, { asset: Asset; file: string }>();
    let total = 0;
    for (const id of used) {
      const { asset, file } = known.get(id) ?? {};
      const shown = draft.content.entities.assets[id];
      const name = shown?.name ?? 'A file';
      if (!asset || !file || !shown) throw new PackageRefusal('E_NOT_FOUND', `“${name}” is missing. Relink it first.`);
      // Replace and Relink change main's record at once; an Undo of them reaches main only with the next save.
      if (asset.sha256 !== shown.sha256) throw new PackageRefusal('E_CONFLICT', `“${name}” differs from the one on screen. Save the project, then try again.`);
      // The window leaves these out; main makes sure, because a template says of every file that it was imported.
      if (asset.kind === 'audio' && asset.origin.kind !== 'import') throw new PackageRefusal('E_INVALID', 'A template cannot hold a voice recording.');
      const { size } = await stat(file);
      total += size;
      if (size > TEMPLATE_LIMITS.maxFileBytes) throw new PackageRefusal('E_INVALID', `“${name}” is larger than ${TEMPLATE_LIMITS.maxFileBytes / 1024 / 1024} MB.`);
      if (total > TEMPLATE_LIMITS.maxMediaBytes) throw new PackageRefusal('E_INVALID', `The template’s files are larger than ${TEMPLATE_LIMITS.maxMediaBytes / 1024 / 1024} MB in all.`);
      out.set(id, { asset: { ...asset, name }, file });
    }
    return out;
  }

  /**
   * Copies the files and writes the template as a new folder; the description comes last, so a folder left by a crash
   * is not taken for a template. Any failure removes the folder (PROJ-07 criterion 5).
   */
  private async write(windowId: number, req: SaveRequest): Promise<string> {
    const root = await this.root();
    if (root.state !== 'ok') throw new PackageRefusal('E_NOT_FOUND', root.state === 'notSet' ? NOT_SET : NOT_FOUND);
    const picture = req.thumb === undefined ? null : madePng(req.thumb, { maxBytes: TEMPLATE_LIMITS.maxThumbBytes, maxSide: TEMPLATE_LIMITS.maxThumbSide }, this.d.decodes);
    if (picture && !picture.ok) throw new PackageRefusal('E_INVALID', picture.reason);
    const sources = await this.sources(windowId, req);
    const { content } = req.draft;
    const entities = { ...content.entities, assets: Object.fromEntries([...sources].map(([id, s]) => [id, s.asset])) };
    const id = `tpl-${randomBytes(8).toString('hex')}`;
    const template = makeTemplate({ ...req.draft, content: { ...content, entities } }, { id, now: this.d.now().toISOString(), appVersion: this.d.appVersion });

    const folder = join(root.dir, id);
    const dir = join(folder, 'v1');
    await mkdir(root.dir, { recursive: true });
    this.hidden.add(id);
    let made = false;
    try {
      await mkdir(folder); // fails if anything has that name
      made = true;
      await mkdir(join(dir, 'media'), { recursive: true });
      const imageOf = imagesChecker(this.d.decodes, 'template', TEMPLATE_LIMITS.maxPixels);
      for (const a of Object.values(template.content.entities.assets)) {
        const bytes = await readFile(sources.get(a.id)!.file).catch(() => {
          throw new PackageRefusal('E_IO', `“${a.name}” could not be read.`);
        });
        const hash = sha256(bytes);
        // The layout and the timing come from the size and the length, so a file that has others would not fit.
        const changed = new PackageRefusal('E_CONFLICT', `“${a.name}” has changed since it was added to the project. Relink or replace it, then try again.`);
        if (a.kind === 'image') {
          let info;
          try {
            info = imageOf(bytes);
          } catch (e) {
            throw e instanceof PackageRefusal ? new PackageRefusal(e.code, `“${a.name}” cannot be copied. ${e.message}`) : e;
          }
          const { mime, width, height, hasAlpha } = info;
          if (mime !== a.mime || width !== a.image?.width || height !== a.image.height) throw changed;
          a.image = { width, height, hasAlpha };
        } else if (audioHeader(bytes)?.mime !== a.mime || hash !== a.sha256) throw changed;
        a.sizeBytes = bytes.byteLength;
        a.sha256 = hash;
        await writeFileAtomic(join(dir, template.media[a.id]!), bytes);
      }
      if (picture) await writeFileAtomic(join(dir, TEMPLATE_THUMB), picture.bytes);
      // Without indentation, so that every project that can be saved also fits.
      const text = JSON.stringify(template);
      // The same check as every later use, so the app never writes a template that it would refuse.
      const parsed = parseTemplate(text);
      if (!parsed.ok) throw new PackageRefusal('E_INVALID', parsed.message, parsed.problems);
      await writeFileAtomic(join(dir, TEMPLATE_FILE), text);
      this.d.log.info('templates', 'saved', { files: sources.size, bytes: text.length });
      return id;
    } catch (e) {
      if (made) await rm(folder, { recursive: true, force: true, maxRetries: 3 }).catch(() => undefined); // the folder made above, nothing else
      throw e;
    } finally {
      this.hidden.delete(id);
    }
  }

  // ---------- deleting (IPC-64) ----------

  /** Asked and confirmed in main (D3). It leaves the list at once and goes to the trash after the Undo time, as a project does. */
  async scheduleDelete(ref: string): Promise<Result<null>> {
    if (this.pendingDelete.has(ref)) return ok(null);
    const found = await this.find(ref);
    if (!found) return fail('E_NOT_FOUND', { message: 'This template is no longer in your library.' });
    this.hidden.add(ref);
    this.listing = null;
    this.pendingDelete.set(ref, { path: found.path, timer: setTimeout(() => void this.finishDelete(ref), this.d.deleteDelayMs ?? 10_000) });
    return ok(null);
  }

  undoDelete(ref: string): Result<null> {
    const waiting = this.pendingDelete.get(ref);
    if (!waiting) return fail('E_NOT_FOUND', { message: 'It is too late to undo.' });
    clearTimeout(waiting.timer);
    this.pendingDelete.delete(ref);
    this.hidden.delete(ref);
    this.listing = null;
    return ok(null);
  }

  private async finishDelete(ref: string): Promise<void> {
    const waiting = this.pendingDelete.get(ref);
    if (!waiting) return;
    clearTimeout(waiting.timer);
    this.pendingDelete.delete(ref);
    try {
      // Looked at again: it may be gone, or a link may have taken its place.
      if ((await lstat(waiting.path)).isDirectory()) await this.d.trash(waiting.path);
      this.d.log.info('templates', 'moved to the trash');
    } catch (e) {
      // It shows again, because it is still there.
      if ((e as NodeJS.ErrnoException).code !== 'ENOENT') this.d.log.warn('templates', 'move to the trash failed', { reason: ioMessage(e) });
    } finally {
      this.hidden.delete(ref);
      this.listing = null;
    }
  }

  /** On quit: a template being written is finished, and deletions waiting for their Undo time are carried out. */
  async settle(): Promise<void> {
    await this.saving?.catch(() => undefined);
    for (const ref of [...this.pendingDelete.keys()]) await this.finishDelete(ref);
  }
}
