// Contracts for the M1 channels: grants and dialogs (IPC_SPEC §6, §7.6), projects (§7.2), assets (§7.3),
// recent projects (§7.8) and the quit guard (§8.1). The renderer never receives an absolute project path.
import { z } from 'zod';
import { AssetSchema, IdSchema, ProjectDocumentSchema, ProjectSettingsSchema } from './project';

// ---- Grants (§6) ----
export const GRANT_PURPOSES = ['project', 'import', 'importCopy', 'relink', 'exportOutput', 'settingsFolder', 'characterExport', 'characterImport'] as const; // the M1, M4, DEV-063 and DEV-213 subset of §6
export const GrantSchema = z.strictObject({
  token: z.string().regex(/^[A-Za-z0-9_-]{22}$/), // 128 bits, base64url
  kind: z.enum(['openFile', 'saveFile', 'folder']),
  displayName: z.string().min(1).max(255),
  purpose: z.enum(GRANT_PURPOSES),
});
export type Grant = z.infer<typeof GrantSchema>;

export const OpenFilesRequestSchema = z.strictObject({
  purpose: z.enum(['import', 'relink']),
  filters: z.enum(['images', 'media']), // media: images and audio (M4); json arrives with its feature
});
/** The most files one import takes (ASSET-05, DEV-240) [A]. Above it nothing is imported, and the message gives the number. */
export const IMPORT_MAX_FILES = 500;
/** IPC-54: the pictures and sounds directly inside a folder the user chose, and how many other entries it holds. */
export const ImportFolderResponseSchema = z.strictObject({
  files: z.array(GrantSchema).max(IMPORT_MAX_FILES),
  /** Files of other types. */
  others: z.number().int().min(0),
  /** Links, which are never followed. */
  links: z.number().int().min(0),
  /** Folders inside the folder, which are never opened. */
  folders: z.number().int().min(0),
});
export type ImportFolder = z.infer<typeof ImportFolderResponseSchema>;
export const ChooseFolderRequestSchema = z.strictObject({ purpose: z.enum(['project', 'settingsFolder', 'characterExport', 'characterImport']) });

// ---- Project names (PROJ-01 AC2) ----
export const PROJECT_FOLDER_SUFFIX = '.msproj';
const ILLEGAL = /[<>:"/\\|?*\u0000-\u001f\u007f]/;
const RESERVED = /^(con|prn|aux|nul|com[0-9]|lpt[0-9])(\..*)?$/i;

/** Plain-language reason a project name cannot be used, or null. The name is used as the folder name. */
export function projectNameProblem(raw: string): string | null {
  const name = raw.normalize('NFC');
  if (name.trim() === '') return 'Enter a project name.';
  if (name !== name.trim()) return 'The name cannot start or end with a space.';
  if (name.length > 120) return 'The name is longer than 120 characters.';
  if (ILLEGAL.test(name)) return 'The name cannot contain < > : " / \\ | ? * or control characters.';
  if (/\.$/.test(name)) return 'The name cannot end with a dot.';
  if (RESERVED.test(name)) return 'That name is reserved by Windows. Choose another name.';
  return null;
}
export const ProjectNameInputSchema = z
  .string()
  .max(240)
  .refine((n) => projectNameProblem(n) === null, 'invalid project name');

// ---- Projects (§7.2) ----
export const AvailabilitySchema = z.enum(['ok', 'missing', 'changed']);
export const OpenedProjectSchema = z.strictObject({
  projectId: IdSchema,
  displayName: z.string().max(255),
  /** Random per open project; names ms-media: URLs, which stop working when the project closes (§11). */
  session: z.string().regex(/^[a-z0-9]{16,32}$/),
  document: ProjectDocumentSchema,
  revision: z.number().int().min(0),
  availability: z.record(z.string(), AvailabilitySchema),
  recovery: z.strictObject({ snapshotAt: z.iso.datetime() }).optional(),
  openedFromBackup: z.boolean().optional(),
});
export type OpenedProject = z.infer<typeof OpenedProjectSchema>;

const Revision = z.number().int().min(0).max(Number.MAX_SAFE_INTEGER);
export const ProjectCreateRequestSchema = z.strictObject({
  folder: GrantSchema,
  name: ProjectNameInputSchema,
  description: z.string().max(2000).optional(),
  settings: ProjectSettingsSchema,
});
export const ProjectOpenRequestSchema = z.strictObject({
  source: z.union([z.strictObject({ grant: GrantSchema }), z.strictObject({ recentId: IdSchema })]),
});
export const ProjectSaveRequestSchema = z.strictObject({ projectId: IdSchema, document: ProjectDocumentSchema, revision: Revision });
export const ProjectSaveResponseSchema = z.strictObject({ savedRevision: Revision, savedAt: z.iso.datetime() });
export const ProjectSaveAsRequestSchema = z.strictObject({
  projectId: IdSchema,
  folder: GrantSchema,
  name: ProjectNameInputSchema,
  document: ProjectDocumentSchema,
  revision: Revision,
});
export const ProjectIdRequestSchema = z.strictObject({ projectId: IdSchema });
export const SnapshotRequestSchema = ProjectSaveRequestSchema;
export const SnapshotResponseSchema = z.strictObject({ snapshotAt: z.iso.datetime() });
export const RestoreResponseSchema = z.strictObject({ document: ProjectDocumentSchema, revision: Revision, snapshotAt: z.iso.datetime() });

// ---- Recent projects (§7.8, DATABASE_SCHEMA §5.2), as the renderer sees them ----
export const RecentViewSchema = z.strictObject({
  recentId: IdSchema,
  projectId: IdSchema,
  name: z.string().max(255),
  folderName: z.string().max(255),
  openedAt: z.iso.datetime(),
  status: z.enum(['ok', 'missing']),
});
export type RecentView = z.infer<typeof RecentViewSchema>;
export const RecentIdRequestSchema = z.strictObject({ recentId: IdSchema });
export const ProjectRenameRequestSchema = z.strictObject({ recentId: IdSchema, name: ProjectNameInputSchema });

// ---- Assets (§7.3) ----
export const ImportFailureSchema = z.strictObject({ name: z.string().max(255), reason: z.string().max(300) });
const ChecksumSchema = z.string().regex(/^[0-9a-f]{64}$/);
/** The checksums one import message may carry; about 670 KB, below the 1 MB limit of a message [A]. */
export const IMPORT_MAX_CHECKSUMS = 10_000;
/** A file that was skipped because the project already has it, with a new grant to import it anyway. */
export const ImportCopySchema = z.strictObject({ name: z.string().max(255), sha256: ChecksumSchema, file: GrantSchema });
export type ImportCopy = z.infer<typeof ImportCopySchema>;
export const AssetsImportRequestSchema = z.strictObject({
  projectId: IdSchema,
  files: z.array(GrantSchema).min(1).max(200),
  mode: z.enum(['copy', 'link']),
  /**
   * ASSET-05: the checksums of the assets the window shows and can use. A file with one of these is skipped and
   * returned in `copies`, if main finds the first one's file. Left out, every file is imported.
   */
  skipCopiesOf: z.array(ChecksumSchema).max(IMPORT_MAX_CHECKSUMS).optional(),
});
export const AssetsImportResponseSchema = z.strictObject({
  assets: z.array(AssetSchema).max(200),
  failures: z.array(ImportFailureSchema).max(200),
  copies: z.array(ImportCopySchema).max(200),
});
export const AssetFileRequestSchema = z.strictObject({ projectId: IdSchema, assetId: IdSchema, file: GrantSchema });
/**
 * DEV-066 (KI-32): after a relink, the other unavailable linked files of the project that sit in the same folder with the
 * same name, size and hash. `offerId` names them in main, which holds their paths; the renderer never sends a path.
 */
export const RelinkFoundItemSchema = z.strictObject({ assetId: IdSchema, name: z.string().max(255), file: z.string().max(255) });
export const AssetRelinkResponseSchema = z.strictObject({
  asset: AssetSchema,
  match: z.enum(['same', 'sizeDiffers', 'hashDiffers']),
  alsoFound: z.array(RelinkFoundItemSchema).max(200),
  folder: z.string().max(4096).nullable(),
  offerId: z.string().max(64).nullable(),
});
export const AssetRelinkFoundRequestSchema = z.strictObject({
  projectId: IdSchema,
  offerId: z.string().max(64),
  assetIds: z.array(IdSchema).min(1).max(200),
});
export const AssetRelinkFoundResponseSchema = z.strictObject({
  assets: z.array(AssetSchema).max(200),
  skipped: z.array(IdSchema).max(200),
});
export const AssetReplaceResponseSchema = z.strictObject({ asset: AssetSchema });

/** The engine name main records on an image made by the cut-out tool (DEV-210). */
export const CUT_OUT_ENGINE = 'cut-out';
/** The same for a picture whose plain background was cleared (DEV-242). The cut-out tool deletes only its own images. */
export const CLEARED_ENGINE = 'clear-background';
/** The same for a plain black or white picture, for fades, flashes and the box behind captions (DEV-281). It is never offered as a picture. */
export const PLAIN_ENGINE = 'plain-picture';
/** Limits for one image the app made (IPC-26) [A]. */
export const MADE_IMAGE_LIMITS = { maxBytes: 16 * 1024 * 1024, maxSide: 2048 } as const;
/** The PNG travels as base64 text, because messages are measured as JSON; the text itself is checked in main. */
export const MADE_IMAGE_MAX_TEXT = Math.ceil(MADE_IMAGE_LIMITS.maxBytes / 3) * 4;
export const SaveImageRequestSchema = z.strictObject({
  projectId: IdSchema,
  /** What the picture is, such as a part's name. Main makes the asset's name from it, never a path. */
  label: z.string().max(120),
  png: z.string().min(1).max(MADE_IMAGE_MAX_TEXT),
  /** Which tool made it. Left out: the cut-out tool. Main writes the engine name; the window cannot choose another. */
  madeBy: z.enum(['cutOut', 'clearBackground', 'plain']).optional(),
});
export type ImageMaker = NonNullable<z.infer<typeof SaveImageRequestSchema>['madeBy']>;
export const SaveImageResponseSchema = AssetReplaceResponseSchema;

// ---- Quit guard (IPC-86) ----
export const QuitRequestSchema = z.strictObject({ proceed: z.boolean() });
/** `tasks`: how many background tasks are still queued or running; closing cancels them. */
export const BeforeQuitEventSchema = z.strictObject({ reason: z.enum(['close']), tasks: z.number().int().min(0).optional() });
export type BeforeQuitEvent = z.infer<typeof BeforeQuitEventSchema>;

/** The supported image formats (ASSET_ENGINE §1). */
export const IMAGE_EXTENSIONS = ['png', 'jpg', 'jpeg', 'webp'] as const;
