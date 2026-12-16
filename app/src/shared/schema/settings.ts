// App settings (DATABASE_SCHEMA §5.1; DEC-023), the M8 subset: only the shortcuts section (IPC_SPEC §7.8, M8 note).
// This layer checks the shape only. Main checks the action IDs, the binding format, reserved bindings and conflicts
// against the shortcut registry (`shared/shortcuts`, a higher layer) before anything is kept or written.
import { z } from 'zod';

export const SETTINGS_FORMAT = 'motionstudio.settings';
export const SETTINGS_SCHEMA_VERSION = 1;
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

export const SETTINGS_SECTIONS = ['shortcuts'] as const;
export type SettingsSection = (typeof SETTINGS_SECTIONS)[number];

export const AppSettingsSchema = z.strictObject({ shortcuts: ShortcutOverridesShape });
export type AppSettings = z.infer<typeof AppSettingsSchema>;
export const DEFAULT_SETTINGS: AppSettings = Object.freeze({ shortcuts: Object.freeze({}) }) as AppSettings;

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

/** IPC-72. */
export const SettingsResetRequestSchema = z.strictObject({ section: z.enum(SETTINGS_SECTIONS) });
export type SettingsResetRequest = z.infer<typeof SettingsResetRequestSchema>;
