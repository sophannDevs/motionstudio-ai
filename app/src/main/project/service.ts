// Persistence (ARC-07) and the asset service (ARC-08) for M1. No Electron import: trash and image
// decoding are injected, so the whole service is unit-testable against a temporary folder.
import { createHash, randomBytes } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { cp, lstat, mkdir, open as openFile, readFile, readdir, realpath, rename, rm, stat, utimes } from 'node:fs/promises';
import { basename, dirname, extname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import {
  CHARACTER_PACKAGE_FILE,
  CHARACTER_PACKAGE_FORMAT,
  CHARACTER_PACKAGE_LIMITS,
  CHARACTER_PACKAGE_VERSION,
  CLEARED_ENGINE,
  CUT_OUT_ENGINE,
  PLAIN_ENGINE,
  MADE_IMAGE_LIMITS,
  PROJECT_FOLDER_SUFFIX,
  PROJECT_MAX_BYTES,
  appError,
  characterImageIds,
  characterPackageFolderName,
  fail,
  newProjectDocument,
  ok,
  parseCharacterPackage,
  parseProjectText,
  projectNameProblem,
  serializeProject,
  validateProject,
  withNewIds,
  type AppError,
  type Asset,
  type CharacterPackage,
  type CharacterRecord,
  type ImageMaker,
  type ImportedCharacter,
  type OpenedProject,
  type ProjectDocument,
  type ProjectSettings,
  type RecentView,
  type Result,
  secondsToTicks,
} from '../../shared/schema';
import { WriteQueue, removeStaleTemps, writeFileAtomic } from '../storage/atomic';
import { RecentStore, viewOf } from '../storage/recent';
import { LinkGrants, isNetworkOrDevicePath } from './linkGrants';
import { PackageRefusal, imageChecker, openCharacterPackage } from './characterPackage';
import { readPlain } from './packageFolder';
import { madePng, probeImage, IMAGE_LIMITS } from '../assets/probe';
import { AUDIO_LIMITS, audioHeader, type AudioProbe } from '../assets/audioProbe';
import { probeWav } from '../assets/wav';

export interface ServiceDeps {
  appDataDir: string;
  appVersion: string;
  now: () => Date;
  /** Moves a folder to the OS trash (shell.trashItem in production). */
  trash: (path: string) => Promise<void>;
  /** Full decode check for PNG and JPEG (nativeImage in production); null means "not checked". */
  decodes: (bytes: Uint8Array, mime: string) => boolean | null;
  log: { info: (s: string, m: string, x?: Record<string, unknown>) => void; warn: (s: string, m: string, x?: Record<string, unknown>) => void; error: (s: string, m: string, x?: Record<string, unknown>) => void };
  /** Probes an audio file with ffprobe (ASSET-02); absent when no ffprobe was found (DEC-044). */
  probeAudio?: (path: string, header: NonNullable<ReturnType<typeof audioHeader>>) => Promise<AudioProbe>;
  /** Delay before a deleted project goes to the trash; Undo works until then (SI:48: 10 s). */
  deleteDelayMs?: number;
}

interface OpenEntry {
  projectId: string;
  dir: string;
  windowId: number;
  session: string;
  /** The asset records main knows of: from the last open, save or snapshot, plus imports since. */
  assets: Map<string, Asset>;
  /**
   * Linked files main itself chose or read from disk, as "assetId\npath". A document from the renderer may
   * name no other linked path, so a compromised page cannot point ms-media: at an arbitrary file.
   */
  linked: Set<string>;
  /**
   * The part of `linked` the user has granted on this machine (SR-49), as key -> the file's real path when it was
   * chosen: picked here, or found in the grant store for this project. Only these are ever opened, and only while
   * the path still resolves to that real file; the rest read as missing until relinked.
   */
  granted: Map<string, string>;
  lockToken: string;
}

/** The other linked files found beside a relinked one (KI-32): single use, one per project, gone when the project closes. */
interface RelinkOffer {
  projectId: string;
  windowId: number;
  expires: number;
  items: Map<string, { asset: Asset; path: string; real: string }>;
}
const OFFER_TTL_MS = 10 * 60_000;
const OFFER_MAX = 200;
/** The most files hashed, and bytes read, in one scan; the rest are left for a one-by-one relink. */
const SCAN_MAX_FILES = 400;
const SCAN_MAX_BYTES = 2 * 1024 * 1024 * 1024;

/** A checked media file, ready to copy or link. */
type Media =
  | { kind: 'image'; bytes: Uint8Array; mime: string; ext: string; sub: 'images'; image: NonNullable<Asset['image']> }
  | { kind: 'audio'; bytes: Uint8Array; mime: string; ext: string; sub: 'audio'; audio: NonNullable<Asset['audio']> };
const describe = (m: Media): Pick<Asset, 'image' | 'audio'> => (m.kind === 'image' ? { image: m.image } : { audio: m.audio });

const linkKey = (a: Asset) => `${a.id}\n${a.path}`;
/** Records an asset record that main produced or read from disk. */
function trustAsset(entry: OpenEntry, a: Asset): void {
  entry.assets.set(a.id, a);
  if (a.storage === 'linked') entry.linked.add(linkKey(a));
}

const LOCK = '.msproj-lock';
/** The window names the tool; the engine name in the project is main's. */
const ENGINE_OF: Record<ImageMaker, string> = { cutOut: CUT_OUT_ENGINE, clearBackground: CLEARED_ENGINE, plain: PLAIN_ENGINE };
const id = (prefix: string) => `${prefix}-${randomBytes(8).toString('hex')}`;
const sha256 = (b: Uint8Array) => createHash('sha256').update(b).digest('hex');
/**
 * An image the app made that now holds another file is the user's own: the cut-out tool may drop only images it made
 * (DEV-210 review F1). Audio keeps its origin, which staging and voice references read.
 */
const originAfter = (cur: Asset, m: Media, hash: string): Partial<Asset> => (m.kind === 'image' && hash !== cur.sha256 ? { origin: { kind: 'import' } } : {});

/** Plain-language reason for a file-system error; never a path (IPC_SPEC §9). */
export function ioMessage(e: unknown): string {
  const code = (e as NodeJS.ErrnoException | undefined)?.code;
  switch (code) {
    case 'ENOSPC':
      return 'The disk is full.';
    case 'EROFS':
      return 'The disk is read-only.';
    case 'EACCES':
    case 'EPERM':
      return 'You do not have permission to write to this folder.';
    case 'ENOENT':
      return 'The project folder could not be found.';
    case 'EEXIST':
      return 'A file or folder with that name already exists.';
    case 'ENAMETOOLONG':
      return 'The file path is too long.';
    default:
      return code ? `The file could not be written (${code}).` : 'The file could not be written.';
  }
}
const ioFail = <T>(e: unknown): Result<T> => fail('E_IO', { message: ioMessage(e) });

function inside(root: string, p: string): boolean {
  const d = relative(root, p);
  return d !== '' && !d.startsWith('..') && !isAbsolute(d) && !d.split(sep).includes('..');
}

export class ProjectService {
  private readonly open = new Map<string, OpenEntry>();
  private readonly writes = new WriteQueue();
  readonly recent: RecentStore;
  private readonly grants: LinkGrants;
  private readonly pendingDelete = new Map<string, NodeJS.Timeout>();
  /** Recent entries whose folder is being moved to the trash: hidden, and closed to other actions, until the move ends. */
  private readonly deleting = new Set<string>();
  /** DEV-066: the files offered after a relink, by offer ID. Held in main only; the renderer names an offer, never a path. */
  private readonly offers = new Map<string, RelinkOffer>();
  /** Projects with a made image being written (IPC-26). */
  private readonly savingImage = new Set<string>();
  /** Projects with files being imported (IPC-20, IPC-25). */
  private readonly importsRunning = new Set<string>();
  /** Projects with a character package being read or written (IPC-27, IPC-28). */
  private readonly packaging = new Set<string>();

  constructor(private readonly d: ServiceDeps) {
    this.recent = new RecentStore(d.appDataDir, d.appVersion, (m) => d.log.warn('recent', m));
    this.grants = new LinkGrants(d.appDataDir, (m) => d.log.warn('grants', m));
  }

  async init(): Promise<void> {
    await mkdir(join(this.d.appDataDir, 'recovery'), { recursive: true });
    await removeStaleTemps(this.d.appDataDir);
    await this.recent.load();
    await this.loadGeneratedLedger();
    await this.grants.load();
  }

  /**
   * SHA-256 of every voice take this app generated on this computer. It lives in the app-data folder, never in a
   * project file, so a hand-edited or shared project cannot mark an imported recording as "generated" (DEV-141, V-1, V-2).
   */
  private readonly generatedLedger = new Set<string>();
  private ledgerFile(): string {
    return join(this.d.appDataDir, 'generated-voice.json');
  }
  private async loadGeneratedLedger(): Promise<void> {
    try {
      const raw: unknown = JSON.parse(await readFile(this.ledgerFile(), 'utf8'));
      if (Array.isArray(raw)) for (const h of raw) if (typeof h === 'string' && /^[0-9a-f]{64}$/.test(h)) this.generatedLedger.add(h);
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== 'ENOENT') this.d.log.warn('voice', 'the generated-voice ledger could not be read; no earlier take can be a reference');
    }
  }
  private async recordGenerated(hash: string): Promise<void> {
    if (this.generatedLedger.has(hash)) return;
    this.generatedLedger.add(hash);
    await writeFileAtomic(this.ledgerFile(), JSON.stringify([...this.generatedLedger].sort()));
  }

  private iso(): string {
    return this.d.now().toISOString();
  }

  // ---------- lookups used by IPC authorization and the media scheme ----------

  ownedBy(projectId: string, windowId: number): boolean {
    return this.open.get(projectId)?.windowId === windowId;
  }

  hasOpenProject(windowId: number): boolean {
    return [...this.open.values()].some((o) => o.windowId === windowId);
  }

  isOpenDir(dir: string): boolean {
    return [...this.open.values()].some((o) => o.dir === dir);
  }

  /** ms-media: resolve an asset ID of an open project to a file path, inside the project for copies (SR-41). */
  async mediaPath(session: string, assetId: string): Promise<{ path: string; mime: string } | null> {
    const entry = [...this.open.values()].find((o) => o.session === session);
    const asset = entry?.assets.get(assetId);
    if (!entry || !asset) return null;
    const file = await this.assetFile(entry, asset);
    return file ? { path: file, mime: asset.mime } : null;
  }

  /**
   * For export (EXPORT-05): the project's media session, and which of these assets main cannot serve (not
   * imported through main, or their file is missing). Null when the project is not open in this window.
   */
  async exportContext(projectId: string, windowId: number, assetIds: Iterable<string>): Promise<{ session: string; missing: Set<string> } | null> {
    const entry = this.open.get(projectId);
    if (!entry || entry.windowId !== windowId) return null;
    const missing = new Set<string>();
    for (const id of assetIds) {
      const a = entry.assets.get(id);
      if (!a || !(await this.assetFile(entry, a))) missing.add(id);
    }
    return { session: entry.session, missing };
  }

  /** SR-49: the user picked this linked file here (an import in link mode or a relink); keep that on this machine. */
  private async grant(entry: OpenEntry, a: Asset, expectedReal?: string): Promise<void> {
    let real: string;
    try {
      real = await realpath(a.path);
    } catch {
      return; // the file cannot be resolved, so nothing is granted
    }
    if (expectedReal !== undefined && real !== expectedReal) return; // not the file that was just checked (DEV-066)
    if (isNetworkOrDevicePath(real)) return; // a mapped drive that resolves to a network path is not granted (SR-49)
    entry.granted.set(linkKey(a), real); // good for this session even if the store cannot be written
    try {
      await this.grants.add(entry.projectId, a.id, a.path, real);
    } catch (e) {
      this.d.log.warn('grants', 'a linked-file grant could not be saved; it lasts until the project closes', { code: (e as NodeJS.ErrnoException).code });
    }
  }

  private async assetFile(entry: OpenEntry, a: Asset): Promise<string | null> {
    // SR-49: a linked path is opened only after the user granted it on this machine; UNC and device paths never.
    const grantedReal = a.storage === 'linked' ? entry.granted.get(linkKey(a)) : undefined;
    if (a.storage === 'linked' && (isNetworkOrDevicePath(a.path) || grantedReal === undefined)) return null;
    const candidate = a.storage === 'copied' ? resolve(entry.dir, ...a.path.split('/')) : a.path;
    if (a.storage === 'copied' && !inside(entry.dir, candidate)) return null;
    try {
      const st = await lstat(candidate);
      if (!st.isFile() || st.isSymbolicLink()) return null;
      // A copied file must really be inside the project: a symlinked folder on the way would lead out (SR-41).
      const real = await realpath(candidate);
      if (a.storage === 'copied' && !inside(await realpath(entry.dir), real)) return null;
      // A linked file is read only while the path still resolves to the file the user picked (a folder swapped for a link since then is refused).
      if (a.storage === 'linked' && real !== grantedReal) return null;
      return real;
    } catch {
      return null;
    }
  }

  /**
   * The project's assets/<sub> folder, created if needed, only when it and assets/ are real folders inside
   * the project. A crafted project could make them symlinks to elsewhere; writes and purges there are refused.
   */
  private async mediaFolder(entry: OpenEntry, sub: 'images' | 'audio', create: boolean): Promise<string | null> {
    const folder = join(entry.dir, 'assets', sub);
    try {
      if (create) await mkdir(folder, { recursive: true });
      for (const f of [join(entry.dir, 'assets'), folder]) {
        const st = await lstat(f);
        if (!st.isDirectory() || st.isSymbolicLink()) return null;
      }
      return inside(await realpath(entry.dir), await realpath(folder)) ? folder : null;
    } catch {
      return null;
    }
  }

  // ---------- locks (PROJECT_SCHEMA §10) ----------

  private async takeLock(dir: string): Promise<Result<string>> {
    const lockPath = join(dir, LOCK);
    try {
      const held = JSON.parse(await readFile(lockPath, 'utf8')) as { pid?: unknown; session?: unknown };
      const pid = typeof held.pid === 'number' ? held.pid : -1;
      const ours = pid === process.pid && [...this.open.values()].some((o) => o.lockToken === held.session);
      let alive = false;
      if (pid > 0 && pid !== process.pid) {
        try {
          process.kill(pid, 0);
          alive = true;
        } catch {
          alive = false;
        }
      }
      if (ours || alive) return fail('E_CONFLICT', { message: 'This project is already open in another window or app.' });
    } catch {
      // no lock, or an unreadable one: treat as stale
    }
    const token = randomBytes(8).toString('hex');
    const body = JSON.stringify({ pid: process.pid, session: token, at: this.iso() });
    // Create the lock exclusively, so two apps that both found it stale cannot both take it.
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const h = await openFile(lockPath, 'wx', 0o600);
        try {
          await h.writeFile(body);
        } finally {
          await h.close();
        }
        return ok(token);
      } catch (e) {
        const code = (e as NodeJS.ErrnoException).code;
        if (code === 'EEXIST' && attempt === 0) {
          await rm(lockPath, { force: true }).catch(() => undefined); // the stale lock checked above
          continue;
        }
        if (code === 'EEXIST') return fail('E_CONFLICT', { message: 'This project is already open in another window or app.' });
        // A read-only project still opens; it just cannot be locked.
        this.d.log.warn('project', 'lock not written', { reason: ioMessage(e) });
        return ok(token);
      }
    }
    return ok(token);
  }

  private async releaseLock(entry: OpenEntry): Promise<void> {
    const lockPath = join(entry.dir, LOCK);
    try {
      const held = JSON.parse(await readFile(lockPath, 'utf8')) as { session?: unknown };
      if (held.session === entry.lockToken) await rm(lockPath, { force: true });
    } catch {
      // already gone
    }
  }

  // ---------- open, create, close ----------

  private async availability(entry: OpenEntry): Promise<Record<string, 'ok' | 'missing' | 'changed'>> {
    const out: Record<string, 'ok' | 'missing' | 'changed'> = {};
    for (const a of entry.assets.values()) {
      const file = await this.assetFile(entry, a);
      if (!file) out[a.id] = 'missing';
      else out[a.id] = (await stat(file)).size === a.sizeBytes ? 'ok' : 'changed';
    }
    return out;
  }

  private async register(windowId: number, dir: string, doc: ProjectDocument, lockToken: string, carried?: Set<string>, carriedGranted?: Map<string, string>): Promise<OpenedProject> {
    for (const [pid, o] of this.open) if (o.windowId === windowId) await this.close(windowId, pid);
    const entry: OpenEntry = {
      projectId: doc.project.id,
      dir,
      windowId,
      session: randomBytes(12).toString('hex'),
      assets: new Map(Object.values(doc.entities.assets).map((a) => [a.id, a])),
      linked: new Set([...(carried ?? []), ...Object.values(doc.entities.assets).filter((a) => a.storage === 'linked').map(linkKey)]),
      // A path in the file is only a request: it is opened when this machine's grant store holds the exact tuple (SR-49).
      granted: new Map([
        ...(carriedGranted ?? []),
        ...Object.values(doc.entities.assets).flatMap((a): [string, string][] => {
          const real = a.storage === 'linked' ? this.grants.realOf(doc.project.id, a.id, a.path) : null;
          return real ? [[linkKey(a), real]] : [];
        }),
      ]),
      lockToken,
    };
    this.open.set(doc.project.id, entry);
    await this.recent.touch(doc.project.id, dir, doc.project.name, this.iso());
    const recovery = await this.recoveryNewerThan(doc.project.id, dir);
    return {
      projectId: doc.project.id,
      displayName: doc.project.name,
      session: entry.session,
      document: doc,
      revision: 0,
      availability: await this.availability(entry),
      ...(recovery ? { recovery: { snapshotAt: recovery } } : {}),
    };
  }

  async create(windowId: number, parent: string, name: string, settings: ProjectSettings, description?: string): Promise<Result<OpenedProject>> {
    const problem = projectNameProblem(name);
    if (problem) return fail('E_INVALID', { message: problem, details: { field: 'name' } });
    const nfc = name.normalize('NFC');
    const dir = join(parent, `${nfc}${PROJECT_FOLDER_SUFFIX}`);
    try {
      await mkdir(dir); // fails with EEXIST if the folder exists
    } catch (e) {
      return (e as NodeJS.ErrnoException).code === 'EEXIST'
        ? fail('E_CONFLICT', { message: 'A project with that name already exists in this folder.', details: { field: 'name' } })
        : ioFail(e);
    }
    const doc = newProjectDocument({
      ids: { project: id('p'), scene: id('s'), camera: 'cam' },
      name: nfc,
      ...(description ? { description } : {}),
      settings,
      now: this.iso(),
      appVersion: this.d.appVersion,
    });
    try {
      await mkdir(join(dir, 'assets', 'images'), { recursive: true });
      await mkdir(join(dir, 'cache'), { recursive: true });
      await writeFileAtomic(join(dir, 'project.json'), serializeProject(doc), { backup: true });
    } catch (e) {
      await rm(dir, { recursive: true, force: true }).catch(() => undefined);
      return ioFail(e);
    }
    const lock = await this.takeLock(dir);
    if (!lock.ok) return lock;
    this.d.log.info('project', 'created', { projectId: doc.project.id });
    return ok(await this.register(windowId, dir, doc, lock.value));
  }

  /** Opens a project folder: project.json, or project.json.bak when the main file fails (§9, §10). */
  async openDir(windowId: number, dir: string): Promise<Result<OpenedProject>> {
    let text: string;
    try {
      text = await readFile(join(dir, 'project.json'), 'utf8');
    } catch (e) {
      return (e as NodeJS.ErrnoException).code === 'ENOENT'
        ? fail('E_NOT_FOUND', { message: 'No project was found in that folder.' })
        : ioFail(e);
    }
    let parsed = parseProjectText(text);
    let fromBackup = false;
    if (!parsed.ok && parsed.reason === 'newerVersion') return fail('E_NEWER_VERSION');
    if (!parsed.ok) {
      const first = parsed.problems.slice(0, 5).map((p) => `${p.path || '(file)'}: ${p.message}`);
      try {
        const bak = parseProjectText(await readFile(join(dir, 'project.json.bak'), 'utf8'));
        if (bak.ok) {
          parsed = bak;
          fromBackup = true;
          this.d.log.warn('project', 'opened from the backup', { problems: first.length });
        }
      } catch {
        // no backup
      }
      if (!parsed.ok) return fail('E_CORRUPT', { details: { problems: first } });
    }
    const lock = await this.takeLock(dir);
    if (!lock.ok) return lock;
    // Opening a project that waits in its delete-Undo window cancels the delete.
    for (const [rid, t] of [...this.pendingDelete]) {
      if (this.recent.get(rid)?.path !== dir) continue;
      clearTimeout(t);
      this.pendingDelete.delete(rid);
    }
    await removeStaleTemps(dir).catch(() => 0);
    const opened = await this.register(windowId, dir, parsed.document, lock.value);
    return ok(fromBackup ? { ...opened, openedFromBackup: true } : opened);
  }

  async openRecent(windowId: number, recentId: string): Promise<Result<OpenedProject>> {
    const e = this.recent.get(recentId);
    if (!e || this.isDeleting(recentId)) return fail('E_NOT_FOUND');
    return this.openDir(windowId, e.path);
  }

  async close(windowId: number, projectId: string): Promise<Result<null>> {
    const entry = this.open.get(projectId);
    if (!entry || entry.windowId !== windowId) return ok(null);
    this.open.delete(projectId);
    for (const [oid, o] of this.offers) if (o.projectId === projectId) this.offers.delete(oid);
    await this.writes.settled(join(entry.dir, 'project.json'));
    await this.purgeOnClose(entry).catch((e: unknown) => this.d.log.warn('assets', 'unused files not removed', { reason: ioMessage(e) }));
    await this.releaseLock(entry);
    return ok(null);
  }

  async closeWindow(windowId: number): Promise<void> {
    for (const [pid, o] of [...this.open]) if (o.windowId === windowId) await this.close(windowId, pid);
  }

  // ---------- save (DATABASE_SCHEMA §4.2) ----------

  private checkDocument(entry: OpenEntry, doc: ProjectDocument): AppError | null {
    if (doc.project.id !== entry.projectId) return appError('E_INVALID', { message: 'The document belongs to another project.' });
    if (Buffer.byteLength(serializeProject(doc)) > PROJECT_MAX_BYTES)
      return appError('E_INVALID', { message: 'The project is larger than the 10 MB limit and was not saved.' });
    const foreign = Object.values(doc.entities.assets).filter((a) => a.storage === 'linked' && !entry.linked.has(linkKey(a)));
    if (foreign.length > 0) {
      this.d.log.warn('project', 'refused a linked path main did not issue', { assets: foreign.slice(0, 5).map((a) => a.id) });
      return appError('E_INVALID', { message: 'The project names a linked file that was not chosen in this app. It was not saved.' });
    }
    const v = validateProject(doc);
    if (!v.ok) {
      this.d.log.error('project', 'refused to write an invalid document', { problems: v.problems.slice(0, 5).map((p) => `${p.path}: ${p.message}`) });
      return appError('E_INVALID', { message: 'The project has a problem and was not saved. Try Save As.', details: { problems: v.problems.slice(0, 5).map((p) => `${p.path}: ${p.message}`) } });
    }
    return null;
  }

  async save(windowId: number, projectId: string, doc: ProjectDocument, revision: number): Promise<Result<{ savedRevision: number; savedAt: string }>> {
    const entry = this.open.get(projectId);
    if (!entry || entry.windowId !== windowId) return fail('E_NOT_FOUND');
    const bad = this.checkDocument(entry, doc);
    if (bad) return { ok: false, error: bad };
    const file = join(entry.dir, 'project.json');
    try {
      await this.writes.enqueue(file, () => writeFileAtomic(file, serializeProject(doc), { backup: true }));
    } catch (e) {
      this.d.log.warn('project', 'save failed', { reason: ioMessage(e) });
      return ioFail(e);
    }
    // Main keeps every record it knew this session: an import still on its way to the document stays served.
    for (const a of Object.values(doc.entities.assets)) entry.assets.set(a.id, a);
    await this.discardRecovery(projectId);
    await this.recent.touch(projectId, entry.dir, doc.project.name, this.iso());
    return ok({ savedRevision: revision, savedAt: this.iso() });
  }

  /**
   * IPC_SPEC Q-02: a removed asset's copied file is deleted once nothing can bring it back. That is when the
   * project closes, not at each save, because undo history outlives a save (PROJECT_SCHEMA §7.24) [A, owner to
   * confirm]. Files named by the saved project or by this folder's recovery snapshot are kept.
   */
  private async purgeOnClose(entry: OpenEntry): Promise<void> {
    const keep = new Set<string>();
    const sources = [join(entry.dir, 'project.json')];
    if (await this.recoveryFor(entry.projectId, entry.dir)) sources.push(join(this.recoveryDir(entry.projectId), 'snapshot.json'));
    for (const f of sources) {
      let text: string;
      try {
        text = await readFile(f, 'utf8');
      } catch {
        continue;
      }
      const parsed = parseProjectText(text);
      if (!parsed.ok) {
        if (f.endsWith('project.json')) return; // cannot tell what is in use: delete nothing
        continue;
      }
      for (const a of Object.values(parsed.document.entities.assets)) if (a.storage === 'copied') keep.add(a.path);
    }
    for (const sub of ['images', 'audio'] as const) {
      const folder = await this.mediaFolder(entry, sub, false);
      if (!folder) continue; // absent, or not a real folder inside the project: never delete there
      let names: string[] = [];
      try {
        names = await readdir(folder);
      } catch {
        continue;
      }
      for (const n of names) {
        if (!/^[A-Za-z0-9_-]{1,64}\.[a-z0-9]{1,5}$/.test(n)) continue; // only files the app named
        if (keep.has(`assets/${sub}/${n}`)) continue;
        if (!(await lstat(join(folder, n)).then((st) => st.isFile() && !st.isSymbolicLink(), () => false))) continue;
        await rm(join(folder, n), { force: true }).catch((e: unknown) => this.d.log.warn('assets', 'unused file not removed', { reason: ioMessage(e) }));
      }
    }
  }

  async saveAs(windowId: number, projectId: string, parent: string, name: string, doc: ProjectDocument): Promise<Result<OpenedProject>> {
    const entry = this.open.get(projectId);
    if (!entry || entry.windowId !== windowId) return fail('E_NOT_FOUND');
    const bad = this.checkDocument(entry, doc);
    if (bad) return { ok: false, error: bad };
    const problem = projectNameProblem(name);
    if (problem) return fail('E_INVALID', { message: problem, details: { field: 'name' } });
    const nfc = name.normalize('NFC');
    const dir = join(parent, `${nfc}${PROJECT_FOLDER_SUFFIX}`);
    try {
      await mkdir(dir);
    } catch (e) {
      return (e as NodeJS.ErrnoException).code === 'EEXIST'
        ? fail('E_CONFLICT', { message: 'A project with that name already exists in this folder.', details: { field: 'name' } })
        : ioFail(e);
    }
    const next: ProjectDocument = structuredClone(doc);
    next.project.id = id('p');
    next.project.name = nfc;
    next.project.createdAt = this.iso();
    next.project.modifiedAt = this.iso();
    try {
      await mkdir(join(dir, 'cache'), { recursive: true });
      // Media first, then the document (DATABASE_SCHEMA §4.2).
      for (const a of Object.values(next.entities.assets)) {
        if (a.storage !== 'copied') continue;
        const from = await this.assetFile(entry, a);
        if (!from) continue; // stays missing in the copy too
        const to = join(dir, ...a.path.split('/'));
        await mkdir(dirname(to), { recursive: true });
        await cp(from, to, { errorOnExist: false });
      }
      await mkdir(join(dir, 'assets', 'images'), { recursive: true });
      await writeFileAtomic(join(dir, 'project.json'), serializeProject(next), { backup: true });
    } catch (e) {
      await rm(dir, { recursive: true, force: true }).catch(() => undefined);
      return ioFail(e);
    }
    const lock = await this.takeLock(dir);
    if (!lock.ok) return lock;
    await this.discardRecovery(projectId);
    // The copy is a new project: the linked files the user granted here stay granted for it.
    const grantedHere = Object.values(next.entities.assets).flatMap((a): [Asset, string][] => {
      const real = a.storage === 'linked' ? entry.granted.get(linkKey(a)) : undefined;
      return real ? [[a, real]] : [];
    });
    for (const [a, real] of grantedHere) {
      try {
        await this.grants.add(next.project.id, a.id, a.path, real);
      } catch (e) {
        this.d.log.warn('grants', 'a linked-file grant could not be saved for the copy; it lasts until the project closes', { code: (e as NodeJS.ErrnoException).code });
      }
    }
    return ok(await this.register(windowId, dir, next, lock.value, entry.linked, new Map(grantedHere.map(([a, real]) => [linkKey(a), real]))));
  }

  // ---------- recovery (DATABASE_SCHEMA §5.6) ----------

  private recoveryDir(projectId: string): string {
    return join(this.d.appDataDir, 'recovery', projectId);
  }

  async snapshot(windowId: number, projectId: string, doc: ProjectDocument, revision: number): Promise<Result<{ snapshotAt: string }>> {
    const entry = this.open.get(projectId);
    if (!entry || entry.windowId !== windowId) return fail('E_NOT_FOUND');
    const bad = this.checkDocument(entry, doc);
    if (bad) return { ok: false, error: bad };
    const dir = this.recoveryDir(projectId);
    const snapshotAt = this.iso();
    try {
      await mkdir(dir, { recursive: true });
      await writeFileAtomic(join(dir, 'snapshot.json'), serializeProject(doc));
      const meta = { format: 'motionstudio.recoveryMeta', schemaVersion: 1, savedBy: this.d.appVersion, projectId, projectPath: entry.dir, revision, snapshotAt };
      await writeFileAtomic(join(dir, 'meta.json'), JSON.stringify(meta, null, 2));
    } catch (e) {
      return ioFail(e);
    }
    for (const a of Object.values(doc.entities.assets)) entry.assets.set(a.id, a);
    return ok({ snapshotAt });
  }

  /** A snapshot newer than project.json, for the same folder, is offered at open. */
  private async recoveryNewerThan(projectId: string, dir: string): Promise<string | null> {
    try {
      const meta = JSON.parse(await readFile(join(this.recoveryDir(projectId), 'meta.json'), 'utf8')) as { projectPath?: unknown; snapshotAt?: unknown };
      if (meta.projectPath !== dir || typeof meta.snapshotAt !== 'string') return null;
      const saved = (await stat(join(dir, 'project.json'))).mtime.toISOString();
      return meta.snapshotAt > saved ? meta.snapshotAt : null;
    } catch {
      return null;
    }
  }

  async restore(windowId: number, projectId: string): Promise<Result<{ document: ProjectDocument; revision: number; snapshotAt: string }>> {
    const entry = this.open.get(projectId);
    if (!entry || entry.windowId !== windowId) return fail('E_NOT_FOUND');
    try {
      const meta = JSON.parse(await readFile(join(this.recoveryDir(projectId), 'meta.json'), 'utf8')) as { snapshotAt?: unknown; revision?: unknown; projectPath?: unknown };
      if (meta.projectPath !== entry.dir) return fail('E_NOT_FOUND', { message: 'The recovered copy belongs to another copy of this project.' });
      const parsed = parseProjectText(await readFile(join(this.recoveryDir(projectId), 'snapshot.json'), 'utf8'));
      if (!parsed.ok || parsed.document.project.id !== projectId || typeof meta.snapshotAt !== 'string') {
        await this.setAsideRecovery(projectId);
        return fail('E_CORRUPT', { message: 'The recovered copy is damaged and was set aside.' });
      }
      // The snapshot was checked when it was written; a damaged one is set aside above.
      for (const a of Object.values(parsed.document.entities.assets)) trustAsset(entry, a);
      return ok({ document: parsed.document, revision: typeof meta.revision === 'number' ? meta.revision : 0, snapshotAt: meta.snapshotAt });
    } catch (e) {
      return (e as NodeJS.ErrnoException).code === 'ENOENT' ? fail('E_NOT_FOUND') : ioFail(e);
    }
  }

  private async setAsideRecovery(projectId: string): Promise<void> {
    const dir = this.recoveryDir(projectId);
    await rename(dir, `${dir}.corrupt-${Date.now()}`).catch(() => undefined);
  }

  /** Removes the snapshot only when it belongs to this folder: a copied project folder has the same ID. */
  async discardRecovery(projectId: string): Promise<Result<null>> {
    const entry = this.open.get(projectId);
    if (entry && !(await this.recoveryFor(projectId, entry.dir))) return ok(null);
    await rm(this.recoveryDir(projectId), { recursive: true, force: true }).catch(() => undefined);
    return ok(null);
  }

  /** Keeps a recovery snapshot with its project when the folder is renamed. */
  private async moveRecovery(projectId: string, from: string, to: string, name: string): Promise<void> {
    const file = join(this.recoveryDir(projectId), 'meta.json');
    try {
      const meta = JSON.parse(await readFile(file, 'utf8')) as Record<string, unknown>;
      if (meta['projectPath'] !== from) return;
      const snap = join(this.recoveryDir(projectId), 'snapshot.json');
      const parsed = parseProjectText(await readFile(snap, 'utf8'));
      if (parsed.ok) {
        parsed.document.project.name = name;
        await writeFileAtomic(snap, serializeProject(parsed.document));
      }
      await writeFileAtomic(file, JSON.stringify({ ...meta, projectPath: to }, null, 2));
    } catch {
      // no snapshot
    }
  }

  /** True when the snapshot's meta names this folder, or there is no readable meta to say otherwise. */
  private async recoveryFor(projectId: string, dir: string): Promise<boolean> {
    try {
      const meta = JSON.parse(await readFile(join(this.recoveryDir(projectId), 'meta.json'), 'utf8')) as { projectPath?: unknown };
      return meta.projectPath === dir;
    } catch {
      return true;
    }
  }

  // ---------- recent projects: rename, duplicate, delete (PROJ-02) ----------

  async listRecent(): Promise<RecentView[]> {
    return this.recent.views(new Set([...this.pendingDelete.keys(), ...this.deleting]));
  }

  /** In its Undo window, or being moved to the trash. */
  private isDeleting(recentId: string): boolean {
    return this.pendingDelete.has(recentId) || this.deleting.has(recentId);
  }

  async rename(recentId: string, name: string): Promise<Result<RecentView>> {
    const e = this.recent.get(recentId);
    if (!e) return fail('E_NOT_FOUND');
    if (this.isOpenDir(e.path)) return fail('E_CONFLICT', { message: 'Close the project before renaming it.' });
    if (this.isDeleting(recentId)) return fail('E_NOT_FOUND');
    const problem = projectNameProblem(name);
    if (problem) return fail('E_INVALID', { message: problem, details: { field: 'name' } });
    const nfc = name.normalize('NFC');
    const target = join(dirname(e.path), `${nfc}${PROJECT_FOLDER_SUFFIX}`);
    try {
      const parsed = parseProjectText(await readFile(join(e.path, 'project.json'), 'utf8'));
      if (!parsed.ok) return fail('E_CORRUPT');
      if (target !== e.path) {
        try {
          await stat(target);
          return fail('E_CONFLICT', { message: 'A project with that name already exists in this folder.', details: { field: 'name' } });
        } catch {
          // free
        }
        await rename(e.path, target);
      }
      const doc = parsed.document;
      doc.project.name = nfc;
      doc.project.modifiedAt = this.iso();
      const file = join(target, 'project.json');
      const before = await stat(file);
      await writeFileAtomic(file, serializeProject(doc), { backup: true });
      // A rename is not an edit: keep the file time, so a recovery snapshot stays newer than the file.
      await utimes(file, before.atime, before.mtime).catch(() => undefined);
    } catch (err) {
      return ioFail(err);
    }
    await this.moveRecovery(e.projectId, e.path, target, nfc);
    const updated = await this.recent.update(recentId, { path: target, name: nfc });
    return updated ? ok(viewOf(updated)) : fail('E_NOT_FOUND');
  }

  async duplicate(recentId: string): Promise<Result<RecentView>> {
    const e = this.recent.get(recentId);
    if (!e) return fail('E_NOT_FOUND');
    const base = basename(e.path, PROJECT_FOLDER_SUFFIX);
    let name = `${base} copy`;
    for (let n = 2; ; n++) {
      try {
        await stat(join(dirname(e.path), `${name}${PROJECT_FOLDER_SUFFIX}`));
        name = `${base} copy ${n}`;
        if (n > 99) return fail('E_CONFLICT');
      } catch {
        break;
      }
    }
    const target = join(dirname(e.path), `${name}${PROJECT_FOLDER_SUFFIX}`);
    try {
      const parsed = parseProjectText(await readFile(join(e.path, 'project.json'), 'utf8'));
      if (!parsed.ok) return fail('E_CORRUPT');
      await cp(e.path, target, { recursive: true, errorOnExist: true, filter: (src) => basename(src) !== LOCK });
      const doc = parsed.document;
      doc.project.id = id('p');
      doc.project.name = name;
      doc.project.createdAt = this.iso();
      doc.project.modifiedAt = this.iso();
      await writeFileAtomic(join(target, 'project.json'), serializeProject(doc), { backup: true });
      await rm(join(target, 'project.json.bak'), { force: true });
      const entry = await this.recent.touch(doc.project.id, target, name, this.iso());
      return ok(viewOf(entry));
    } catch (err) {
      await rm(target, { recursive: true, force: true }).catch(() => undefined);
      return ioFail(err);
    }
  }

  /** DQ-07 (owner, 2026-12-12): confirmed in main (D3), then moved to the trash after the Undo window. */
  async scheduleDelete(recentId: string): Promise<Result<null>> {
    const e = this.recent.get(recentId);
    if (!e) return fail('E_NOT_FOUND');
    if (this.isOpenDir(e.path)) return fail('E_CONFLICT', { message: 'Close the project before deleting it.' });
    if (this.isDeleting(recentId)) return ok(null);
    const timer = setTimeout(() => void this.finishDelete(recentId), this.d.deleteDelayMs ?? 10_000);
    this.pendingDelete.set(recentId, timer);
    return ok(null);
  }

  undoDelete(recentId: string): Result<null> {
    const t = this.pendingDelete.get(recentId);
    if (!t) return fail('E_NOT_FOUND', { message: 'It is too late to undo.' });
    clearTimeout(t);
    this.pendingDelete.delete(recentId);
    return ok(null);
  }

  private async finishDelete(recentId: string): Promise<void> {
    const t = this.pendingDelete.get(recentId);
    if (t) clearTimeout(t);
    this.pendingDelete.delete(recentId);
    const e = this.recent.get(recentId);
    if (!e) return;
    if (this.isOpenDir(e.path)) {
      this.d.log.warn('project', 'delete skipped: the project was opened during the Undo window');
      return;
    }
    // Hidden until its entry is removed, so a list taken during the move does not show the project again. No await
    // separates this from leaving pendingDelete above, so there is no moment in which it is visible.
    this.deleting.add(recentId);
    try {
      try {
        await stat(e.path);
        await this.d.trash(e.path);
      } catch (err) {
        if ((err as NodeJS.ErrnoException).code !== 'ENOENT') throw err;
      }
      await this.recent.remove(recentId);
      await rm(this.recoveryDir(e.projectId), { recursive: true, force: true }).catch(() => undefined);
      await this.grants.removeProject(e.projectId).catch(() => undefined); // KI-33: a deleted project keeps no grants
      this.d.log.info('project', 'moved to the trash', { projectId: e.projectId });
    } catch (err) {
      // Its entry is kept, so the project shows again (as missing if the folder had already moved).
      this.d.log.warn('project', 'move to the trash failed', { reason: ioMessage(err) });
    } finally {
      this.deleting.delete(recentId);
    }
  }

  /** On quit, deletions waiting for their Undo window are carried out. */
  async flushDeletes(): Promise<void> {
    for (const recentId of [...this.pendingDelete.keys()]) await this.finishDelete(recentId);
  }

  // ---------- assets (ASSET-01, ASSET-03, PROJ-05) ----------

  /** Reads an image or audio file and checks it. */
  private async readMedia(path: string): Promise<{ ok: true; media: Media } | { ok: false; reason: string }> {
    const read = await this.readChosen(path);
    return read.ok ? this.checkMedia(path, read.bytes) : read;
  }

  /** The bytes of a file the user chose. A link is refused, also one put there after the file was chosen. */
  private async readChosen(path: string): Promise<{ ok: true; bytes: Uint8Array } | { ok: false; reason: string }> {
    try {
      const st = await lstat(path);
      if (!st.isFile()) return { ok: false, reason: 'Not a file.' };
      if (st.size > AUDIO_LIMITS.maxBytes) return { ok: false, reason: 'The file is larger than 1 GB.' };
    } catch {
      return { ok: false, reason: 'The file could not be found.' };
    }
    try {
      return { ok: true, bytes: await readPlain(path, AUDIO_LIMITS.maxBytes, '') };
    } catch {
      return { ok: false, reason: 'The file could not be read.' };
    }
  }

  /** Checks a file's bytes; the header decides whether it is an image or audio (ASSET_ENGINE §2). */
  private async checkMedia(path: string, bytes: Uint8Array): Promise<{ ok: true; media: Media } | { ok: false; reason: string }> {
    const audio = audioHeader(bytes);
    if (audio) {
      if (!this.d.probeAudio) return { ok: false, reason: 'Audio import needs FFmpeg, which was not found on this computer.' };
      const probe = await this.d.probeAudio(path, audio);
      if (!probe.ok) return { ok: false, reason: probe.reason };
      const { info } = probe;
      return { ok: true, media: { kind: 'audio', bytes, mime: info.mime, ext: info.ext, sub: 'audio', audio: { duration: info.duration, sampleRate: info.sampleRate, channels: info.channels } } };
    }
    if (bytes.byteLength > IMAGE_LIMITS.maxBytes) return { ok: false, reason: 'The file is larger than 256 MB.' };
    const info = probeImage(bytes);
    if (!info.ok) return { ok: false, reason: `${info.reason} Supported files: PNG, JPEG, WebP, WAV, MP3, Ogg Vorbis and FLAC.` };
    if (this.d.decodes(bytes, info.info.mime) === false) return { ok: false, reason: 'The image data is damaged.' };
    const im = info.info;
    return { ok: true, media: { kind: 'image', bytes, mime: im.mime, ext: im.ext, sub: 'images', image: { width: im.width, height: im.height, hasAlpha: im.hasAlpha } } };
  }

  /**
   * Which of these checksums (the ones the window shows) belong to an asset whose file is there with that content. A
   * file with one of them is a copy; one whose first file is gone is imported instead (ASSET-05 AC4, DEV-240). The
   * asset's file is read, because a project from someone else could give a wrong checksum and so keep a picture out.
   */
  private usable(entry: OpenEntry, checksums: readonly string[]): (hash: string) => Promise<boolean> {
    const shown = new Set(checksums);
    const byHash = new Map<string, Asset[]>();
    for (const a of entry.assets.values()) if (shown.has(a.sha256)) byHash.set(a.sha256, [...(byHash.get(a.sha256) ?? []), a]);
    return async (hash) => {
      for (const a of byHash.get(hash) ?? []) {
        const file = await this.assetFile(entry, a);
        if (file && (await this.sameFile(file, file, a))) return true;
      }
      return false;
    };
  }

  /** Whether files are being imported into this project; a second import waits, so that files do not pile up in memory. */
  importing(projectId: string): boolean {
    return this.importsRunning.has(projectId);
  }

  /**
   * Imports files; with `skipCopiesOf`, a file the project already has, or that came earlier in this call, is returned
   * in `copies` instead. The paths stay in main: the handler turns those of the copies into new grants.
   */
  async importFiles(
    windowId: number,
    projectId: string,
    paths: string[],
    mode: 'copy' | 'link',
    skipCopiesOf?: readonly string[],
  ): Promise<Result<{ assets: Asset[]; failures: { name: string; reason: string }[]; copies: { name: string; sha256: string; path: string }[] }>> {
    const entry = this.open.get(projectId);
    if (!entry || entry.windowId !== windowId) return fail('E_NOT_FOUND');
    if (this.importsRunning.has(projectId)) return fail('E_RATE');
    this.importsRunning.add(projectId);
    try {
      return await this.importInto(entry, paths, mode, skipCopiesOf);
    } finally {
      this.importsRunning.delete(projectId);
    }
  }

  private async importInto(entry: OpenEntry, paths: string[], mode: 'copy' | 'link', skipCopiesOf?: readonly string[]): ReturnType<ProjectService['importFiles']> {
    // Once the project is closed its unused files have been removed: nothing more is written into it or granted to it.
    const closed = () => this.open.get(entry.projectId) !== entry;
    const assets: Asset[] = [];
    const failures: { name: string; reason: string }[] = [];
    const copies: { name: string; sha256: string; path: string }[] = [];
    const known = skipCopiesOf ? this.usable(entry, skipCopiesOf) : null;
    for (const p of paths) {
      if (closed()) return fail('E_NOT_FOUND');
      const name = basename(p).slice(0, 255) || 'image';
      if (mode === 'link' && isNetworkOrDevicePath(p)) {
        failures.push({ name, reason: 'Network and device paths cannot be linked. Copy the file instead.' });
        continue;
      }
      const file = await this.readChosen(p);
      if (!file.ok) {
        failures.push({ name, reason: file.reason });
        continue;
      }
      const hash = sha256(file.bytes);
      // Before the content is checked, because decoding a picture is what takes the memory.
      if (known && (assets.some((a) => a.sha256 === hash) || (await known(hash)))) {
        copies.push({ name, sha256: hash, path: p });
        continue;
      }
      const read = await this.checkMedia(p, file.bytes);
      if (!read.ok) {
        failures.push({ name, reason: read.reason });
        continue;
      }
      if (closed()) return fail('E_NOT_FOUND');
      const m = read.media;
      const assetId = id('a');
      const rel = `assets/${m.sub}/${assetId}.${m.ext}`;
      if (mode === 'copy') {
        try {
          const folder = await this.mediaFolder(entry, m.sub, true);
          if (!folder) throw Object.assign(new Error('assets folder is not a real folder'), { code: 'EACCES' });
          const to = join(folder, `${assetId}.${m.ext}`);
          await writeFileAtomic(to, m.bytes);
          if (closed()) {
            await rm(to, { force: true }).catch(() => undefined);
            return fail('E_NOT_FOUND');
          }
        } catch (e) {
          failures.push({ name, reason: ioMessage(e) });
          continue;
        }
      }
      const asset: Asset = {
        id: assetId,
        kind: m.kind,
        name,
        storage: mode === 'copy' ? 'copied' : 'linked',
        path: mode === 'copy' ? rel : resolve(p),
        sizeBytes: m.bytes.byteLength,
        sha256: hash,
        mime: m.mime,
        ...describe(m),
        origin: { kind: 'import' },
        importedAt: this.iso(),
      };
      trustAsset(entry, asset);
      if (asset.storage === 'linked') await this.grant(entry, asset);
      assets.push(asset);
    }
    this.d.log.info('assets', 'import finished', { imported: assets.length, failed: failures.length, copies: copies.length });
    return ok({ assets, failures, copies });
  }

  async relink(windowId: number, projectId: string, assetId: string, path: string): Promise<Result<{ asset: Asset; match: 'same' | 'sizeDiffers' | 'hashDiffers'; alsoFound: { assetId: string; name: string; file: string }[]; folder: string | null; offerId: string | null }>> {
    const entry = this.open.get(projectId);
    const cur = entry?.assets.get(assetId);
    if (!entry || entry.windowId !== windowId || !cur) return fail('E_NOT_FOUND');
    if (cur.storage === 'linked' && isNetworkOrDevicePath(path)) return fail('E_INVALID', { message: 'Network and device paths cannot be linked. Copy the file instead.' });
    const read = await this.readMedia(path);
    if (!read.ok) return fail('E_INVALID', { message: read.reason });
    const m = read.media;
    if (m.kind !== cur.kind) return fail('E_INVALID', { message: cur.kind === 'audio' ? 'Choose an audio file.' : 'Choose an image.' });
    const hash = sha256(m.bytes);
    const match = hash === cur.sha256 ? 'same' : m.bytes.byteLength === cur.sizeBytes ? 'hashDiffers' : 'sizeDiffers';
    let next: Asset;
    if (cur.storage === 'copied') {
      // A new file name, so Undo can still return to the old record and its file (purged only at close).
      const folder = await this.mediaFolder(entry, m.sub, true);
      if (!folder) return fail('E_DENIED', { message: 'The project’s media folder is not a normal folder.' });
      const fileName = `${assetId.slice(0, 50)}-${randomBytes(4).toString('hex')}.${m.ext}`;
      try {
        await writeFileAtomic(join(folder, fileName), m.bytes);
      } catch (e) {
        return ioFail(e);
      }
      next = { ...cur, path: `assets/${m.sub}/${fileName}`, sizeBytes: m.bytes.byteLength, sha256: hash };
    } else {
      next = { ...cur, path: resolve(path), sizeBytes: m.bytes.byteLength, sha256: hash };
    }
    next = { ...next, mime: m.mime, ...originAfter(cur, m, hash) };
    delete next.image;
    delete next.audio;
    next = { ...next, ...describe(m) };
    delete next.placeholder;
    trustAsset(entry, next);
    if (next.storage === 'linked') await this.grant(entry, next);
    const found = next.storage === 'linked' ? await this.findBeside(entry, windowId, next) : { alsoFound: [], folder: null, offerId: null };
    return ok({ asset: next, match, ...found });
  }

  /**
   * KI-32, PROJECT_SCHEMA §12: after a linked file was relinked, finds the project's other unavailable linked files in
   * the same folder (one level) with the same file name, size and SHA-256. Nothing is granted here: the user confirms
   * first (relinkFound). Symlinks, other names and other content are never offered.
   */
  private async findBeside(entry: OpenEntry, windowId: number, picked: Asset): Promise<{ alsoFound: { assetId: string; name: string; file: string }[]; folder: string | null; offerId: string | null }> {
    const none = { alsoFound: [], folder: null, offerId: null };
    for (const [oid, o] of this.offers) if (o.projectId === entry.projectId) this.offers.delete(oid); // a new relink replaces the old offer
    const folder = dirname(picked.path);
    let realFolder: string;
    let names: Set<string>;
    try {
      realFolder = await realpath(folder);
      names = new Set(await readdir(folder));
    } catch {
      return none;
    }
    if (isNetworkOrDevicePath(realFolder)) return none;
    const items = new Map<string, { asset: Asset; path: string; real: string }>();
    const budget = { files: 0, bytes: 0 }; // a hash reads the whole file, so the work is capped (DEV-066 review F1)
    for (const a of entry.assets.values()) {
      if (items.size >= OFFER_MAX || budget.files >= SCAN_MAX_FILES || budget.bytes >= SCAN_MAX_BYTES) break;
      if (a.id === picked.id || a.storage !== 'linked' || isNetworkOrDevicePath(a.path)) continue;
      const name = a.path.split(/[\\/]/).pop() ?? '';
      if (!name || !names.has(name)) continue;
      if (await this.assetFile(entry, a)) continue; // already available
      budget.files += 1;
      budget.bytes += a.sizeBytes;
      const found = await this.sameFile(join(folder, name), join(realFolder, name), a);
      if (found) items.set(a.id, { asset: a, path: resolve(folder, name), real: found });
    }
    if (items.size === 0) return none;
    const offerId = randomBytes(12).toString('hex');
    this.offers.set(offerId, { projectId: entry.projectId, windowId, expires: this.d.now().getTime() + OFFER_TTL_MS, items });
    return { alsoFound: [...items.values()].map((i) => ({ assetId: i.asset.id, name: i.asset.name, file: basename(i.path) })), folder, offerId };
  }

  /** The file's real path when it is a regular file (not a link) in the expected place and has the record's size and hash. */
  private async sameFile(path: string, expectedReal: string, a: Asset): Promise<string | null> {
    try {
      const st = await lstat(path);
      if (!st.isFile() || st.isSymbolicLink() || st.size !== a.sizeBytes) return null;
      if (st.size > (a.kind === 'audio' ? AUDIO_LIMITS.maxBytes : IMAGE_LIMITS.maxBytes)) return null;
      const real = await realpath(path);
      if (real !== expectedReal || isNetworkOrDevicePath(real)) return null;
      const hash = createHash('sha256');
      for await (const chunk of createReadStream(real)) hash.update(chunk as Buffer);
      return hash.digest('hex') === a.sha256 ? real : null;
    } catch {
      return null;
    }
  }

  /**
   * The user confirmed the offer from `relink`. Each confirmed file is checked again (a file changed or swapped since the
   * offer is skipped) and then granted through the same path as a relink (SR-49).
   */
  async relinkFound(windowId: number, projectId: string, offerId: string, assetIds: string[]): Promise<Result<{ assets: Asset[]; skipped: string[] }>> {
    const entry = this.open.get(projectId);
    const offer = this.offers.get(offerId);
    if (!entry || entry.windowId !== windowId || !offer || offer.projectId !== projectId || offer.windowId !== windowId || offer.expires < this.d.now().getTime()) {
      if (offer && offer.expires < this.d.now().getTime()) this.offers.delete(offerId);
      return fail('E_NOT_FOUND', { message: 'The offer to relink the other files has expired. Relink them one at a time.' });
    }
    this.offers.delete(offerId); // single use
    const assets: Asset[] = [];
    const skipped: string[] = [];
    for (const aid of new Set(assetIds)) {
      const item = offer.items.get(aid);
      const cur = entry.assets.get(aid);
      if (!item || !cur || cur.storage !== 'linked' || cur.path !== item.asset.path || (await this.assetFile(entry, cur))) {
        skipped.push(aid);
        continue;
      }
      const real = await this.sameFile(item.path, item.real, item.asset);
      if (!real) {
        skipped.push(aid);
        continue;
      }
      const next: Asset = { ...cur, path: item.path };
      trustAsset(entry, next);
      await this.grant(entry, next, real);
      if (entry.granted.has(linkKey(next))) assets.push(next);
      else skipped.push(aid);
    }
    return ok({ assets, skipped });
  }

  /** ASSET-03 AC2: only the same media family. The old file stays until a save no longer needs it (Q-02). */
  async replace(windowId: number, projectId: string, assetId: string, path: string): Promise<Result<{ asset: Asset }>> {
    const entry = this.open.get(projectId);
    const cur = entry?.assets.get(assetId);
    if (!entry || entry.windowId !== windowId || !cur) return fail('E_NOT_FOUND');
    const ext = extname(path).slice(1).toLowerCase();
    const kindOk = cur.kind === 'image' ? ['png', 'jpg', 'jpeg', 'webp'].includes(ext) : ['wav', 'mp3', 'ogg', 'flac'].includes(ext);
    const sameKind = cur.kind === 'image' ? 'choose an image' : 'choose an audio file';
    if (!kindOk) return fail('E_INVALID', { message: `Replace accepts only the same kind of media: ${sameKind}.` });
    const read = await this.readMedia(path);
    if (!read.ok) return fail('E_INVALID', { message: read.reason });
    const m = read.media;
    if (m.kind !== cur.kind) return fail('E_INVALID', { message: `Replace accepts only the same kind of media: ${sameKind}.` });
    const fileId = `${assetId.slice(0, 50)}-${randomBytes(4).toString('hex')}`;
    const rel = `assets/${m.sub}/${fileId}.${m.ext}`;
    try {
      const folder = await this.mediaFolder(entry, m.sub, true);
      if (!folder) throw Object.assign(new Error('assets folder is not a real folder'), { code: 'EACCES' });
      await writeFileAtomic(join(folder, `${fileId}.${m.ext}`), m.bytes);
    } catch (e) {
      return ioFail(e);
    }
    const next: Asset = {
      ...cur,
      storage: 'copied',
      path: rel,
      sizeBytes: m.bytes.byteLength,
      sha256: sha256(m.bytes),
      mime: m.mime,
      importedAt: this.iso(),
      ...originAfter(cur, m, sha256(m.bytes)),
    };
    delete next.image;
    delete next.audio;
    Object.assign(next, describe(m));
    delete next.placeholder;
    trustAsset(entry, next);
    return ok({ asset: next });
  }

  // ---------- images the app made (IPC-26, DEV-210) ----------

  /**
   * Checks a PNG the window made and writes it into the open project as a new asset. The window gives a label;
   * main sets the ID, the file, the path and the origin. Every check runs before anything is written, cheapest
   * first, so a refused image leaves no file. It is not added to the voice ledger, so it can never be a voice
   * reference.
   */
  async saveMadeImage(windowId: number, projectId: string, label: string, png: string, madeBy: ImageMaker = 'cutOut'): Promise<Result<{ asset: Asset }>> {
    const entry = this.open.get(projectId);
    if (!entry || entry.windowId !== windowId) return fail('E_NOT_FOUND');
    // One at a time per project, so waiting images cannot pile up in memory. Checked before the costly decode;
    // nothing below waits until the lock is taken.
    if (this.savingImage.has(projectId)) return fail('E_RATE');
    const checked = madePng(png, MADE_IMAGE_LIMITS, this.d.decodes);
    if (!checked.ok) return fail('E_INVALID', { message: checked.reason });
    const { bytes, info: { mime, width, height, hasAlpha } } = checked;
    const assetId = id('a');
    this.savingImage.add(projectId);
    try {
      const folder = await this.mediaFolder(entry, 'images', true);
      if (!folder) throw Object.assign(new Error('assets folder is not a real folder'), { code: 'EACCES' });
      const file = join(folder, `${assetId}.png`);
      await writeFileAtomic(file, bytes);
      if (this.open.get(projectId) !== entry) {
        // The project closed meanwhile, after its unused files were removed: do not leave a new one.
        await rm(file, { force: true }).catch(() => undefined);
        return fail('E_NOT_FOUND');
      }
    } catch (e) {
      return ioFail(e);
    } finally {
      this.savingImage.delete(projectId);
    }
    // No control characters, half characters or text-direction overrides; Khmer's zero-width spaces stay.
    const clean = label.replace(/[\p{Cc}\p{Cs}\u202a-\u202e\u2066-\u2069]/gu, ' ').replace(/\s+/g, ' ').trim();
    const name = [...clean].slice(0, 50).join('').trim() || 'Image';
    const asset: Asset = {
      id: assetId,
      kind: 'image',
      name: `${name}.png`,
      storage: 'copied',
      path: `assets/images/${assetId}.png`,
      sizeBytes: bytes.byteLength,
      sha256: sha256(bytes),
      mime,
      image: { width, height, hasAlpha },
      origin: { kind: 'generated', engine: ENGINE_OF[madeBy] },
      importedAt: this.iso(),
    };
    trustAsset(entry, asset);
    return ok({ asset });
  }

  // ---------- templates (IPC-63, DEV-231) ----------

  /**
   * Main's own records of these assets, each with its file, or null where the file cannot be read; an unknown asset is
   * not in the answer. Null when the project is not open in this window. The library copies the files itself.
   */
  async assetFiles(windowId: number, projectId: string, assetIds: Iterable<string>): Promise<Map<string, { asset: Asset; file: string | null }> | null> {
    const entry = this.open.get(projectId);
    if (!entry || entry.windowId !== windowId) return null;
    const out = new Map<string, { asset: Asset; file: string | null }>();
    for (const assetId of assetIds) {
      const asset = entry.assets.get(assetId);
      if (asset) out.set(assetId, { asset, file: await this.assetFile(entry, asset) });
    }
    return out;
  }

  // ---------- character packages (IPC-27, IPC-28; DEV-213) ----------

  /** One package at a time per project, with a refusal turned into its message. */
  private async withPackage<T>(windowId: number, projectId: string, work: (entry: OpenEntry) => Promise<T>): Promise<Result<T>> {
    const entry = this.open.get(projectId);
    if (!entry || entry.windowId !== windowId) return fail('E_NOT_FOUND');
    if (this.packaging.has(projectId)) return fail('E_RATE');
    this.packaging.add(projectId);
    try {
      return ok(await work(entry));
    } catch (e) {
      if (!(e instanceof PackageRefusal)) return ioFail(e);
      this.d.log.warn('characters', 'package refused', { code: e.code, reason: e.message });
      return fail(e.code, { message: e.message, ...(e.problems.length > 0 ? { details: { problems: e.problems } } : {}) });
    } finally {
      this.packaging.delete(projectId);
    }
  }

  /**
   * Writes a character and its images as a new folder in `parent`. The folder must not exist: nothing is ever
   * overwritten. The description is written last, so a folder left by a crash is not taken for a character.
   */
  exportCharacter(windowId: number, projectId: string, parent: string, character: CharacterRecord, note?: string, seen?: Record<string, string>): Promise<Result<{ folderName: string; images: number }>> {
    return this.withPackage(windowId, projectId, async (entry) => {
      const { id: _own, ...content } = character;
      const ids = characterImageIds(content);
      if (ids.length > CHARACTER_PACKAGE_LIMITS.maxImages) throw new PackageRefusal('E_INVALID', `The character has more than ${CHARACTER_PACKAGE_LIMITS.maxImages} images.`);
      const found: { id: string; name: string; file: string }[] = [];
      for (const assetId of ids) {
        const a = entry.assets.get(assetId);
        // Replace and Relink change main's record at once; an Undo of them reaches main only with the next save.
        if (a && seen && seen[assetId] !== a.sha256) throw new PackageRefusal('E_CONFLICT', 'An image of this character differs from the one on screen. Save the project, then export again.');
        const file = a?.kind === 'image' ? await this.assetFile(entry, a) : null;
        if (a && file) found.push({ id: assetId, name: a.name, file });
      }
      if (found.length < ids.length) throw new PackageRefusal('E_NOT_FOUND', 'Some images of this character are missing. Relink them, then export again.');
      const folderName = characterPackageFolderName(character.name);
      const dir = join(parent, folderName);
      try {
        await mkdir(dir); // fails with EEXIST if anything has that name
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code === 'EEXIST') throw new PackageRefusal('E_CONFLICT', 'A character with that name is already saved in this folder.');
        throw e;
      }
      try {
        await mkdir(join(dir, 'images'));
        const check = imageChecker(this.d.decodes);
        const images: CharacterPackage['images'] = {};
        let total = 0;
        for (const [i, f] of found.entries()) {
          total += (await stat(f.file)).size;
          if (total > CHARACTER_PACKAGE_LIMITS.maxImageBytes) throw new PackageRefusal('E_INVALID', 'The character’s images are larger than 512 MB in all.');
          const bytes = await readFile(f.file);
          const { ext } = check(bytes);
          const file = `images/${String(i + 1).padStart(3, '0')}.${ext}`;
          await writeFileAtomic(join(dir, file), bytes);
          images[f.id] = { file, name: f.name, sizeBytes: bytes.byteLength, sha256: sha256(bytes) };
        }
        const pkg: CharacterPackage = { format: CHARACTER_PACKAGE_FORMAT, version: CHARACTER_PACKAGE_VERSION, appVersion: this.d.appVersion, character: content, images, ...(note ? { note } : {}) };
        const text = `${JSON.stringify(pkg, null, 2)}\n`;
        // The same check as import, so the app never writes a package it would refuse.
        const parsed = parseCharacterPackage(text);
        if (!parsed.ok) throw new PackageRefusal('E_INVALID', parsed.message, parsed.problems);
        await writeFileAtomic(join(dir, CHARACTER_PACKAGE_FILE), text);
      } catch (e) {
        await rm(dir, { recursive: true, force: true }).catch(() => undefined); // the folder made above, nothing else
        throw e;
      }
      this.d.log.info('characters', 'exported', { images: found.length });
      return { folderName, images: found.length };
    });
  }

  /**
   * Reads a package folder the user chose, copies its checked images into the project and returns the character with
   * new IDs. A refusal, or the project closing meanwhile, removes every file written here. The window adds the
   * character to the document, as one undo step.
   */
  importCharacter(windowId: number, projectId: string, dir: string): Promise<Result<ImportedCharacter>> {
    return this.withPackage(windowId, projectId, async (entry) => {
      const pkg = await openCharacterPackage(dir, this.d.decodes);
      const written: string[] = [];
      const assets: Asset[] = [];
      const newIds = new Map<string, string>();
      const stillOpen = () => {
        if (this.open.get(projectId) !== entry) throw new PackageRefusal('E_NOT_FOUND', 'The project was closed.');
      };
      try {
        const folder = await this.mediaFolder(entry, 'images', true);
        if (!folder) throw Object.assign(new Error('assets folder is not a real folder'), { code: 'EACCES' });
        for (const old of Object.keys(pkg.content.images)) {
          const { bytes, info, name, sha256: hash } = await pkg.image(old);
          stillOpen();
          const assetId = id('a');
          const file = `${assetId}.${info.ext}`;
          written.push(join(folder, file));
          await writeFileAtomic(join(folder, file), bytes);
          newIds.set(old, assetId);
          assets.push({
            id: assetId,
            kind: 'image',
            name,
            storage: 'copied',
            path: `assets/images/${file}`,
            sizeBytes: bytes.byteLength,
            sha256: hash,
            mime: info.mime,
            image: { width: info.width, height: info.height, hasAlpha: info.hasAlpha },
            origin: { kind: 'import' }, // never what a package says: the cut-out tool may drop images it made
            importedAt: this.iso(),
          });
        }
        stillOpen();
      } catch (e) {
        for (const f of written) await rm(f, { force: true }).catch(() => undefined);
        throw e;
      }
      for (const a of assets) trustAsset(entry, a);
      this.d.log.info('characters', 'imported', { images: assets.length });
      const { note } = pkg.content;
      return { character: withNewIds(pkg.content.character, newIds, id), assets, ...(note ? { note } : {}) };
    });
  }

  // ---------- generated voice audio (DEV-141) ----------

  /** A new asset ID and the temporary and final paths for a generated WAV inside the project. */
  async prepareGenerated(windowId: number, projectId: string): Promise<Result<{ assetId: string; tmpPath: string; finalPath: string; rel: string }>> {
    const entry = this.open.get(projectId);
    if (!entry || entry.windowId !== windowId) return fail('E_NOT_FOUND');
    const assetId = id('a');
    const folder = join(entry.dir, 'assets', 'audio');
    try {
      await mkdir(folder, { recursive: true });
    } catch (e) {
      return ioFail(e);
    }
    // ".gen.wav" never matches the purge pattern, so a save during generation cannot remove it.
    return ok({ assetId, tmpPath: join(folder, `${assetId}.gen.wav`), finalPath: join(folder, `${assetId}.wav`), rel: `assets/audio/${assetId}.wav` });
  }

  /** Checks the generated WAV, moves it into place and registers it as an audio asset of the open project. */
  async adoptGenerated(windowId: number, projectId: string, prep: { assetId: string; tmpPath: string; finalPath: string; rel: string }, name: string, engine: string): Promise<Result<Asset>> {
    const entry = this.open.get(projectId);
    if (!entry || entry.windowId !== windowId) {
      await rm(prep.tmpPath, { force: true }).catch(() => undefined);
      return fail('E_NOT_FOUND');
    }
    let bytes: Uint8Array;
    try {
      bytes = await readFile(prep.tmpPath);
    } catch (e) {
      return ioFail(e);
    }
    const info = probeWav(bytes);
    if (!info.ok) {
      await rm(prep.tmpPath, { force: true }).catch(() => undefined);
      return fail('E_INTERNAL', { message: `The generated audio is not valid: ${info.reason}` });
    }
    try {
      await rename(prep.tmpPath, prep.finalPath);
    } catch (e) {
      return ioFail(e);
    }
    const asset: Asset = {
      id: prep.assetId,
      kind: 'audio',
      name: name.slice(0, 255),
      storage: 'copied',
      path: prep.rel,
      sizeBytes: bytes.byteLength,
      sha256: sha256(bytes),
      mime: 'audio/wav',
      audio: { duration: Math.max(1, secondsToTicks(info.durationSec)), sampleRate: info.sampleRate, channels: info.channels },
      origin: { kind: 'generated', engine },
      importedAt: this.iso(),
    };
    try {
      await this.recordGenerated(asset.sha256);
    } catch (e) {
      await rm(prep.finalPath, { force: true }).catch(() => undefined);
      return ioFail(e);
    }
    entry.assets.set(asset.id, asset);
    return ok(asset);
  }

  /**
   * The file of an asset of an open project, for use as a voice reference; never sent to the renderer.
   * Only audio this app generated on this computer qualifies (VOICE-08: cloning a person is Deferred): the asset
   * must be audio, its origin generated by the voxcpm2 engine, and the file's current bytes must match a hash in
   * the app-data ledger. The `origin` field of project.json alone is not trusted (V-1, V-2).
   */
  async referenceFilePath(windowId: number, projectId: string, assetId: string): Promise<Result<string>> {
    const entry = this.open.get(projectId);
    const asset = entry?.assets.get(assetId);
    if (!entry || entry.windowId !== windowId || !asset) return fail('E_NOT_FOUND', { message: 'The voice reference take is missing. Choose another reference or clear it.' });
    const refused = fail<string>('E_INVALID', {
      message: 'Only a take this app generated on this computer can be a voice reference. Choose another take or clear the reference.',
    });
    if (asset.kind !== 'audio' || asset.origin.kind !== 'generated' || asset.origin.engine !== 'voxcpm2') return refused;
    const file = await this.assetFile(entry, asset);
    if (!file) return fail('E_NOT_FOUND', { message: 'The voice reference take is missing. Choose another reference or clear it.' });
    let hash: string;
    try {
      hash = sha256(await readFile(file));
    } catch (e) {
      return ioFail(e);
    }
    return hash === asset.sha256 && this.generatedLedger.has(hash) ? ok(file) : refused;
  }
}
