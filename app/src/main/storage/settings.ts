// The settings service (ARC-25; DEC-023 and its note of 2026-12-15; DATABASE_SCHEMA §5.1, §6). Main owns
// settings.json in the app data folder; the renderer keeps a mirror and writes through IPC-71 and IPC-72.
// Security conditions (SECURITY.md §3, M8 note): the size is checked before reading; a link or folder is refused;
// a damaged file is set aside, and nothing is written if that fails; a newer file is never written; the shortcuts
// are checked against the registry, as from IPC; errors and logs carry the store's name and a code, never a path
// or a value. Unlike recent.ts, which treats a newer file as damaged (`recent.ts:20`, `:57`).
// Schema version 2 (DEV-063) adds the projects and exports folders, version 3 (DEV-230) the library folder. An older
// file is migrated in memory before it is validated and written in the current version only at the next change
// (DATABASE_SCHEMA §6, §7). Folder paths stay in main: the snapshot carries each folder's name (IPC_SPEC §6; DEV-063 Q1).
import { constants } from 'node:fs';
import { lstat, open, readdir, rename, rm } from 'node:fs/promises';
import { basename, isAbsolute, join } from 'node:path';
import { z } from 'zod';
import {
  ACTION_IDS,
  SHORTCUT_ACTIONS,
  checkOverrides,
  shortcutOverridesSchema,
  type ActionId,
  type ShortcutOverridesOf,
} from '../../shared/shortcuts';
import {
  DEFAULT_SETTINGS,
  FOLDER_KEYS,
  SETTINGS_FILE_MAX_BYTES,
  SETTINGS_FORMAT,
  SETTINGS_SCHEMA_VERSION,
  fail,
  migrateSettings,
  ok,
  type AppSettings,
  type FolderKey,
  type Result,
  type SettingsNotice,
  type SettingsSave,
  type SettingsSection,
  type SettingsSnapshot,
} from '../../shared/schema';
import { hasForbiddenKey } from '../ipc/router';
import { WriteQueue, writeFileAtomic, type AtomicOptions } from './atomic';

/** At most one write every 500 ms (DEC-023) [A]. */
export const SETTINGS_COALESCE_MS = 500;
/** Set-aside files are deleted after 7 days (DATABASE_SCHEMA §6) [A]. */
const SET_ASIDE_DAYS = 7;
const STORE = 'settings';

export type ShortcutOverrides = ShortcutOverridesOf<ActionId>;

const OverridesSchema = shortcutOverridesSchema(ACTION_IDS);

/**
 * Checks shortcut overrides against the registry, whether they came from IPC or from the file: no forbidden key
 * (SR-14; zod drops `__proto__` rather than refusing it), registry action IDs only, at most two bindings in the
 * binding format, no fixed action, no reserved binding, no repeat and no conflict. Problems name action IDs and
 * issue kinds, never a binding.
 */
export function checkShortcuts(raw: unknown): { ok: true; value: ShortcutOverrides } | { ok: false; problems: string[] } {
  if (hasForbiddenKey(raw)) return { ok: false, problems: ['forbidden key'] };
  const parsed = OverridesSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, problems: parsed.error.issues.slice(0, 5).map((i) => `${i.path.map(String).join('.') || '(root)'}: ${i.code}`) };
  }
  const issues = checkOverrides(SHORTCUT_ACTIONS, parsed.data);
  if (issues.length > 0) {
    return { ok: false, problems: issues.slice(0, 5).map((i) => ('actionId' in i ? `${i.actionId}: ${i.kind}` : `${i.actionIds.join(' and ')}: ${i.kind}`)) };
  }
  return { ok: true, value: parsed.data };
}

/** An absolute folder path as stored: no NUL, a sane length [A], and absolute on this platform. */
const FolderPathSchema = z
  .string()
  .min(1)
  .max(4096)
  .refine((p) => !p.includes('\0') && isAbsolute(p));

const FileSchema = z.strictObject({
  format: z.literal(SETTINGS_FORMAT),
  schemaVersion: z.literal(SETTINGS_SCHEMA_VERSION),
  savedBy: z.string().max(40),
  storage: z.strictObject({ projectsFolder: FolderPathSchema.optional(), exportsFolder: FolderPathSchema.optional(), libraryFolder: FolderPathSchema.optional() }),
  shortcuts: z.unknown(),
});

/** What main keeps: the shortcuts, and the folder paths, which never leave main. */
interface StoredSettings {
  shortcuts: AppSettings['shortcuts'];
  folders: Partial<Record<FolderKey, string>>;
}
const DEFAULT_STORED: StoredSettings = Object.freeze({ shortcuts: DEFAULT_SETTINGS.shortcuts, folders: Object.freeze({}) });
/**
 * The schema version of a newer file (DATABASE_SCHEMA §6), read before any other check so a newer file is never
 * judged damaged and set aside for a key or field this version does not know (security review F3).
 */
function newerVersion(json: unknown): boolean {
  if (typeof json !== 'object' || json === null || Array.isArray(json)) return false;
  const o = json as Record<string, unknown>;
  if (!Object.hasOwn(o, 'format') || o.format !== SETTINGS_FORMAT || !Object.hasOwn(o, 'schemaVersion')) return false;
  const v = o.schemaVersion;
  return typeof v === 'number' && Number.isInteger(v) && v > SETTINGS_SCHEMA_VERSION;
}

/** Opens without following a link where the platform allows it, and without blocking on a special file (F2). */
const READ_FLAGS = constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0) | (constants.O_NONBLOCK ?? 0);

type ReadResult =
  | { kind: 'missing' }
  | { kind: 'ok'; settings: StoredSettings }
  | { kind: 'newer' }
  | { kind: 'notAFile' }
  | { kind: 'unreadable'; code: string }
  | { kind: 'damaged'; why: string };

const codeOf = (e: unknown): string => {
  const c = (e as NodeJS.ErrnoException | undefined)?.code;
  return typeof c === 'string' && /^E[A-Z]{1,15}$/.test(c) ? c : 'E_IO';
};

/** Keys in a fixed order, so the same settings always give the same bytes. */
const sorted = (o: Readonly<Record<string, readonly string[]>>) =>
  Object.fromEntries(Object.keys(o).sort().map((k) => [k, [...o[k]!]]));

export interface SettingsLog {
  warn(scope: string, msg: string, extra?: Record<string, unknown>): void;
  info(scope: string, msg: string, extra?: Record<string, unknown>): void;
}

export interface SettingsStoreOptions {
  appDataDir: string;
  appVersion: string;
  log: SettingsLog;
  /** Called with every new snapshot: a change, or a write that finished or failed (IPC-82). */
  onChange?: (s: SettingsSnapshot) => void;
  coalesceMs?: number;
  maxBytes?: number;
  /** Fault injection for tests (atomic.ts). */
  hook?: AtomicOptions['hook'];
  /** Fault injection for tests: how a damaged file is set aside. */
  setAside?: (from: string, to: string) => Promise<void>;
  now?: () => number;
}

export class SettingsStore {
  readonly file: string;
  private settings: StoredSettings = DEFAULT_STORED;
  private notice: SettingsNotice | null = null;
  private readOnly = false;
  private failed = false;
  private dirty = false;
  private writing = 0;
  /** Numbers each write; only the latest decides whether a change is still unsaved (F5). */
  private writeNo = 0;
  private seq = 0;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private readonly queue = new WriteQueue();
  private readonly coalesceMs: number;
  private readonly maxBytes: number;
  private readonly now: () => number;

  constructor(private readonly opts: SettingsStoreOptions) {
    this.file = join(opts.appDataDir, 'settings.json');
    this.coalesceMs = opts.coalesceMs ?? SETTINGS_COALESCE_MS;
    this.maxBytes = opts.maxBytes ?? SETTINGS_FILE_MAX_BYTES;
    this.now = opts.now ?? Date.now;
  }

  /** Reads settings.json once at start (DATABASE_SCHEMA §6). Never throws. */
  async load(): Promise<void> {
    await this.removeOldSetAside();
    const r = await this.read(this.file);
    switch (r.kind) {
      case 'missing':
        return;
      case 'ok':
        this.settings = r.settings;
        return;
      case 'newer':
      case 'notAFile':
        this.readOnly = true;
        this.notice = r.kind;
        this.opts.log.warn(STORE, 'settings file not used this session', { store: STORE, code: r.kind === 'newer' ? 'E_NEWER_VERSION' : 'E_NOT_A_FILE' });
        return;
      case 'unreadable':
        this.readOnly = true;
        this.notice = 'unreadable';
        this.opts.log.warn(STORE, 'settings file could not be read', { store: STORE, code: r.code });
        return;
      case 'damaged': {
        this.notice = 'damaged';
        this.opts.log.warn(STORE, 'settings file damaged', { store: STORE, code: 'E_CORRUPT', why: r.why });
        const bak = await this.read(`${this.file}.bak`);
        if (bak.kind === 'newer') {
          // The backup belongs to a newer version: change nothing, so neither file is lost (F3).
          this.readOnly = true;
          this.notice = 'newer';
          this.opts.log.warn(STORE, 'settings file not used this session', { store: STORE, code: 'E_NEWER_VERSION' });
          return;
        }
        try {
          await (this.opts.setAside ?? rename)(this.file, join(this.opts.appDataDir, `settings.corrupt-${this.now()}.json`));
        } catch (e) {
          // Write nothing that could replace the damaged file (security review): read-only for this session.
          this.readOnly = true;
          this.opts.log.warn(STORE, 'damaged settings file could not be set aside', { store: STORE, code: codeOf(e) });
          return;
        }
        if (bak.kind === 'ok') {
          this.settings = bak.settings;
          this.notice = 'restored';
          this.markDirty(); // settings.json is gone now: write the restored copy back
        }
        return;
      }
    }
  }

  snapshot(): SettingsSnapshot {
    const save: SettingsSave = this.readOnly ? 'readOnly' : this.failed ? 'failed' : this.dirty || this.writing > 0 ? 'saving' : 'saved';
    return { settings: this.view(), save, notice: this.notice, seq: this.seq };
  }

  /** The renderer's view: each folder's name only (IPC_SPEC §6). */
  private view(): AppSettings {
    const name = (p: string | undefined) => (p === undefined ? null : { displayName: (basename(p) || p).slice(0, 255) });
    const { projectsFolder, exportsFolder, libraryFolder } = this.settings.folders;
    return {
      shortcuts: this.settings.shortcuts,
      storage: { projectsFolder: name(projectsFolder), exportsFolder: name(exportsFolder), libraryFolder: name(libraryFolder) },
    };
  }

  /** A folder's path, for main only (dialogs, checks); undefined when not set. */
  folderPath(key: FolderKey): string | undefined {
    return this.settings.folders[key];
  }

  /** IPC-77: sets a folder the caller has checked, or clears it with null. */
  setFolder(key: FolderKey, path: string | null): SettingsSnapshot {
    const folders = { ...this.settings.folders };
    if (path === null) delete folders[key];
    else folders[key] = path;
    this.settings = { ...this.settings, folders };
    this.markDirty();
    return this.snapshot();
  }

  /** True while a change has not reached the disk (a write is waiting or running). */
  get pending(): boolean {
    return !this.readOnly && (this.dirty || this.writing > 0);
  }

  /** IPC-71: replaces the shortcuts section after checking it against the registry. */
  setShortcuts(raw: unknown): Result<SettingsSnapshot> {
    const r = checkShortcuts(raw);
    if (!r.ok) return fail('E_INVALID', { message: 'These shortcuts cannot be saved.', details: { problems: r.problems } });
    this.settings = { ...this.settings, shortcuts: sorted(r.value as Record<string, readonly string[]>) };
    this.markDirty();
    return ok(this.snapshot());
  }

  /** IPC-72. */
  reset(section: SettingsSection): Result<SettingsSnapshot> {
    if (section === 'shortcuts') this.settings = { ...this.settings, shortcuts: {} };
    if (section === 'storage') this.settings = { ...this.settings, folders: {} };
    this.markDirty();
    return ok(this.snapshot());
  }

  /** Writes a waiting change now and waits for every write; called when the app quits. */
  async flush(): Promise<void> {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    // A change that arrives while a write runs is written too; a failed write ends the loop (F1).
    for (let i = 0; i < 3 && this.dirty && !this.readOnly; i++) {
      await this.write();
      if (this.failed) break;
    }
    await this.queue.settled(this.file);
  }

  /** Stops a waiting write without writing (tests). */
  dispose(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }

  private emit(): void {
    this.seq += 1;
    this.opts.onChange?.(this.snapshot());
  }

  private markDirty(): void {
    if (!this.readOnly) {
      this.dirty = true;
      this.failed = false; // shown as saving again until this write ends
      // At most one write per interval: a change while a write waits joins it (DEC-023).
      this.timer ??= setTimeout(() => {
        this.timer = null;
        void this.write();
      }, this.coalesceMs);
    }
    this.emit();
  }

  private async write(): Promise<void> {
    if (!this.dirty || this.readOnly) return;
    this.dirty = false;
    this.writing += 1;
    const no = ++this.writeNo;
    const body = `${JSON.stringify(
      {
        format: SETTINGS_FORMAT,
        schemaVersion: SETTINGS_SCHEMA_VERSION,
        savedBy: this.opts.appVersion,
        storage: Object.fromEntries(FOLDER_KEYS.filter((k) => this.settings.folders[k] !== undefined).map((k) => [k, this.settings.folders[k]])),
        shortcuts: sorted(this.settings.shortcuts),
      },
      null,
      2,
    )}\n`;
    try {
      await this.queue.enqueue(this.file, () => writeFileAtomic(this.file, body, { backup: true, ...(this.opts.hook ? { hook: this.opts.hook } : {}) }));
      if (no === this.writeNo) this.failed = false;
    } catch (e) {
      // A later write holds every change, so only the latest write's failure leaves a change unsaved (F5).
      if (no === this.writeNo) {
        this.failed = true;
        this.dirty = true; // kept for the next change or the flush at quit
      }
      this.opts.log.warn(STORE, 'settings could not be saved', { store: STORE, code: codeOf(e) });
    } finally {
      this.writing -= 1;
    }
    this.emit();
  }

  /** Reads and checks one file: size before reading, a regular file only, envelope, version, then the registry. */
  private async read(path: string): Promise<ReadResult> {
    let st;
    try {
      st = await lstat(path, { bigint: true });
    } catch (e) {
      return codeOf(e) === 'ENOENT' ? { kind: 'missing' } : { kind: 'unreadable', code: codeOf(e) };
    }
    if (!st.isFile()) return { kind: 'notAFile' };
    if (st.size > BigInt(this.maxBytes)) return { kind: 'damaged', why: 'too large' };
    let text: string;
    try {
      const h = await open(path, READ_FLAGS);
      try {
        const now = await h.stat({ bigint: true });
        // The file opened must be the one checked: a link swapped in after lstat is refused (F2).
        if (!now.isFile() || now.ino !== st.ino || now.dev !== st.dev) return { kind: 'notAFile' };
        if (now.size > BigInt(this.maxBytes)) return { kind: 'damaged', why: 'too large' };
        const buf = Buffer.alloc(this.maxBytes + 1);
        let n = 0;
        for (;;) {
          const { bytesRead } = await h.read(buf, n, buf.length - n, n);
          if (bytesRead === 0) break;
          n += bytesRead;
          if (n >= buf.length) break;
        }
        if (n > this.maxBytes) return { kind: 'damaged', why: 'too large' };
        text = buf.subarray(0, n).toString('utf8');
      } finally {
        await h.close();
      }
    } catch (e) {
      // O_NOFOLLOW refuses a link swapped in after lstat with ELOOP (macOS).
      return codeOf(e) === 'ELOOP' ? { kind: 'notAFile' } : { kind: 'unreadable', code: codeOf(e) };
    }
    let json: unknown;
    try {
      json = JSON.parse(text);
    } catch {
      return { kind: 'damaged', why: 'not JSON' };
    }
    if (newerVersion(json)) return { kind: 'newer' };
    if (hasForbiddenKey(json)) return { kind: 'damaged', why: 'forbidden key' };
    const file = FileSchema.safeParse(migrateSettings(json));
    if (!file.success) return { kind: 'damaged', why: 'schema' };
    const shortcuts = checkShortcuts(file.data.shortcuts);
    if (!shortcuts.ok) return { kind: 'damaged', why: 'shortcuts' };
    const folders: Partial<Record<FolderKey, string>> = {};
    for (const k of FOLDER_KEYS) if (file.data.storage[k] !== undefined) folders[k] = file.data.storage[k];
    return { kind: 'ok', settings: { shortcuts: sorted(shortcuts.value as Record<string, readonly string[]>), folders } };
  }

  private async removeOldSetAside(): Promise<void> {
    let names: string[];
    try {
      names = await readdir(this.opts.appDataDir);
    } catch {
      return;
    }
    const limit = this.now() - SET_ASIDE_DAYS * 24 * 60 * 60 * 1000;
    for (const n of names) {
      const m = /^settings\.corrupt-(\d{1,16})\.json$/.exec(n);
      if (m && Number(m[1]) < limit) await rm(join(this.opts.appDataDir, n), { force: true }).catch(() => undefined);
    }
  }
}
