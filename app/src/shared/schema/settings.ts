// App settings (DATABASE_SCHEMA §5.1; DEC-023): the shortcuts section (M8), the projects and exports folders from
// schema version 2 (DEV-063, SYS-05 AC2), and the library folder from version 3 (DEV-230). Folder paths stay in main:
// the renderer sees each folder's name only, and its state through IPC-75 and IPC-77 (IPC_SPEC §6).
// This layer checks the shape only. Main checks the action IDs, the binding format, reserved bindings and conflicts
// against the shortcut registry (`shared/shortcuts`, a higher layer) before anything is kept or written.
import { z } from 'zod';
import { GrantSchema } from './projectIpc';

export const SETTINGS_FORMAT = 'motionstudio.settings';
export const SETTINGS_SCHEMA_VERSION = 3;
/** settings.json is size-checked before it is read (SECURITY.md §3, M8 note: "about 256 KB") [A]. */
export const SETTINGS_FILE_MAX_BYTES = 256 * 1024;
/** IPC-71's payload limit (IPC_SPEC §7.8: about 16 KB). */
export const SETTINGS_IPC_MAX_BYTES = 16 * 1024;
/** More action IDs than the registry could ever hold; main refuses any ID the registry does not have. */
const MAX_ACTIONS = 200;

/** Action ID → bindings, overrides only; an empty list unbinds (DATABASE_SCHEMA §5.1, DEC-047 item 10). */
export const ShortcutOverridesShape = z
  .record(
    z.string().max(64).regex(/^[a-z][A-Za-z0-9]*(\.[A-Za-z0-9]+)*$/),
    z.array(z.string().min(1).max(32)).max(2),
  )
  .refine((r) => Object.keys(r).length <= MAX_ACTIONS, { message: 'too many actions' });
export type ShortcutOverridesShape = z.infer<typeof ShortcutOverridesShape>;

export const SETTINGS_SECTIONS = ['shortcuts', 'storage'] as const;
export type SettingsSection = (typeof SETTINGS_SECTIONS)[number];

/**
 * The folders Settings › Storage sets: where the folder and export dialogs start (owner, 2026-12-16, DEV-063 Q5), and
 * where the user's templates are kept (DEV-230).
 */
export const FOLDER_KEYS = ['projectsFolder', 'exportsFolder', 'libraryFolder'] as const;
export const FolderKeySchema = z.enum(FOLDER_KEYS);
export type FolderKey = z.infer<typeof FolderKeySchema>;

/** A set folder as the renderer sees it: its name only, never its path (IPC_SPEC §6; DEV-063 Q1). */
export const FolderViewSchema = z.strictObject({ displayName: z.string().min(1).max(255) });
export type FolderView = z.infer<typeof FolderViewSchema>;

export const AppSettingsSchema = z.strictObject({
  shortcuts: ShortcutOverridesShape,
  storage: z.strictObject({ projectsFolder: FolderViewSchema.nullable(), exportsFolder: FolderViewSchema.nullable(), libraryFolder: FolderViewSchema.nullable() }),
});
export type AppSettings = z.infer<typeof AppSettingsSchema>;
export const DEFAULT_SETTINGS: AppSettings = Object.freeze({
  shortcuts: Object.freeze({}),
  storage: Object.freeze({ projectsFolder: null, exportsFolder: null, libraryFolder: null }),
}) as AppSettings;

/**
 * Schema version 1 → 2 (DATABASE_SCHEMA §7): a pure function run before validation. Version 2 adds the `storage`
 * section, empty, so a migrated file has no folder set. Anything that is not a version 1 settings object is
 * returned unchanged, for validation to judge.
 */
export function migrateSettingsV1toV2(json: unknown): unknown {
  if (typeof json !== 'object' || json === null || Array.isArray(json)) return json;
  const o = json as Record<string, unknown>;
  if (o.format !== SETTINGS_FORMAT || o.schemaVersion !== 1 || Object.hasOwn(o, 'storage')) return json;
  return { ...o, schemaVersion: 2, storage: {} };
}

/**
 * Schema version 2 → 3 (DEV-230), pure as above. Version 3 may hold a library folder, which a version 2 file cannot
 * have, so only the number changes: the folders and shortcuts are kept, and no library folder is set.
 */
export function migrateSettingsV2toV3(json: unknown): unknown {
  if (typeof json !== 'object' || json === null || Array.isArray(json)) return json;
  const o = json as Record<string, unknown>;
  if (o.format !== SETTINGS_FORMAT || o.schemaVersion !== 2) return json;
  if (typeof o.storage === 'object' && o.storage !== null && Object.hasOwn(o.storage, 'libraryFolder')) return json;
  return { ...o, schemaVersion: 3 };
}

/** Every step in order, to the current version. */
export const migrateSettings = (json: unknown): unknown => migrateSettingsV2toV3(migrateSettingsV1toV2(json));

/**
 * A folder's check (SYS-05 AC2): `missing`, `notAFolder` and `notWritable` are refused; `lowSpace` (less than
 * LOW_SPACE_BYTES free) is kept with a warning (owner, 2026-12-16, DEV-063 Q4). `freeBytes` is null when the disk
 * could not report it.
 */
export const FolderStateSchema = z.enum(['ok', 'lowSpace', 'missing', 'notAFolder', 'notWritable']);
export type FolderState = z.infer<typeof FolderStateSchema>;
export const FolderCheckSchema = z.strictObject({ state: FolderStateSchema, freeBytes: z.number().int().min(0).nullable() });
export type FolderCheck = z.infer<typeof FolderCheckSchema>;
/** Below this, a folder is kept with a warning: 1 GiB [A] (DEV-063 Q4). */
export const LOW_SPACE_BYTES = 1024 ** 3;
export const folderUsable = (c: FolderCheck): boolean => c.state === 'ok' || c.state === 'lowSpace';

/**
 * Whether changes reach the disk: `saving` while a coalesced write waits or runs, `failed` after a write failed
 * (the next change or quitting tries again), `readOnly` when the file must not be written this session.
 */
export const SettingsSaveSchema = z.enum(['saved', 'saving', 'failed', 'readOnly']);
export type SettingsSave = z.infer<typeof SettingsSaveSchema>;

/**
 * What happened to settings.json at start (DATABASE_SCHEMA §6; SCR-13 "states to add"): `damaged` (set aside,
 * defaults used; read-only if setting it aside failed), `restored` (set aside, the backup loaded), `newer` (a newer
 * version's file: defaults, never written), `notAFile` (a link or folder: not read, not written), `unreadable`.
 */
export const SettingsNoticeSchema = z.enum(['damaged', 'restored', 'newer', 'notAFile', 'unreadable']);
export type SettingsNotice = z.infer<typeof SettingsNoticeSchema>;

/** What `settings:get`, `settings:set`, `settings:reset` and `settings:changed` carry (IPC_SPEC §7.8, M8 note). */
export const SettingsSnapshotSchema = z.strictObject({
  settings: AppSettingsSchema,
  save: SettingsSaveSchema,
  notice: SettingsNoticeSchema.nullable(),
  /** Increases with every change in this run; the renderer ignores an older snapshot. */
  seq: z.number().int().min(0),
});
export type SettingsSnapshot = z.infer<typeof SettingsSnapshotSchema>;

/** IPC-71: only the sections M8 builds; `shortcuts` replaces the whole section (DEC-023 note of 2026-12-15). */
export const SettingsSetRequestSchema = z.strictObject({
  patch: z.strictObject({ shortcuts: ShortcutOverridesShape.optional() }),
});
export type SettingsSetRequest = z.infer<typeof SettingsSetRequestSchema>;

/** IPC-77 (DEV-063 Q2): sets a folder from a `settingsFolder` grant, or clears it with null. */
export const SettingsSetFolderRequestSchema = z.strictObject({ key: FolderKeySchema, folder: GrantSchema.nullable() });
export type SettingsSetFolderRequest = z.infer<typeof SettingsSetFolderRequestSchema>;
/** `saved` is false when the check refused the folder; the setting is then unchanged. */
export const SettingsSetFolderResponseSchema = z.strictObject({
  snapshot: SettingsSnapshotSchema,
  saved: z.boolean(),
  check: FolderCheckSchema.nullable(),
});
export type SettingsSetFolderResponse = z.infer<typeof SettingsSetFolderResponseSchema>;

/**
 * IPC-75 `storage:usage` (IPC_SPEC §7.8). As built, it also carries each set folder's check, so Settings › Storage
 * shows their state when it opens. `cacheBytes` is the app cache folder; `modelsBytes` is 0 (no models in the MVP);
 * `freeBytes` is for the disk holding the app data folder, null when the disk could not report it.
 */
export const StorageUsageSchema = z.strictObject({
  cacheBytes: z.number().int().min(0),
  modelsBytes: z.number().int().min(0),
  freeBytes: z.number().int().min(0).nullable(),
  folders: z.strictObject({ projectsFolder: FolderCheckSchema.nullable(), exportsFolder: FolderCheckSchema.nullable(), libraryFolder: FolderCheckSchema.nullable() }),
});
export type StorageUsage = z.infer<typeof StorageUsageSchema>;
/** IPC-75 `storage:clearCache`: what was removed. */
export const StorageClearResponseSchema = z.strictObject({ removedBytes: z.number().int().min(0) });

/** IPC-72. */
export const SettingsResetRequestSchema = z.strictObject({ section: z.enum(SETTINGS_SECTIONS) });
export type SettingsResetRequest = z.infer<typeof SettingsResetRequestSchema>;
