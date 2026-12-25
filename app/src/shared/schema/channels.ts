// The single channel table (IPC_SPEC §4): every channel has a schema, a danger level and a window list.
import { z } from 'zod';
import { AppInfoSchema, LogWriteRequestSchema, OpenExternalRequestSchema } from './app';
import { PROJECT_MAX_BYTES } from './project';
import {
  AssetFileRequestSchema,
  AssetRelinkFoundRequestSchema,
  AssetRelinkFoundResponseSchema,
  AssetRelinkResponseSchema,
  AssetReplaceResponseSchema,
  AssetsImportRequestSchema,
  AssetsImportResponseSchema,
  ChooseFolderRequestSchema,
  GrantSchema,
  IMPORT_MAX_FILES,
  ImportFolderResponseSchema,
  MADE_IMAGE_MAX_TEXT,
  OpenFilesRequestSchema,
  OpenedProjectSchema,
  ProjectCreateRequestSchema,
  ProjectIdRequestSchema,
  ProjectOpenRequestSchema,
  ProjectRenameRequestSchema,
  ProjectSaveAsRequestSchema,
  ProjectSaveRequestSchema,
  ProjectSaveResponseSchema,
  QuitRequestSchema,
  RecentIdRequestSchema,
  RecentViewSchema,
  RestoreResponseSchema,
  SaveImageRequestSchema,
  SaveImageResponseSchema,
  SnapshotRequestSchema,
  SnapshotResponseSchema,
} from './projectIpc';
import { CHARACTER_EXPORT_MAX_BYTES, CharacterExportRequestSchema, CharacterExportResponseSchema, CharacterImportRequestSchema, CharacterImportResponseSchema } from './characterPackage';
import { TEMPLATE_SAVE_MAX_BYTES, TemplateListSchema, TemplateRefRequestSchema, TemplateSaveRequestSchema, TemplateSaveResponseSchema } from './templateIpc';
import { VoiceCancelRequestSchema, VoiceGenerateRequestSchema, VoiceGenerateResponseSchema, VoiceStatusSchema } from './voiceIpc';
import { CH, type ChannelName } from './channelNames';
import { TaskClearHistoryResponseSchema, TaskIdRequestSchema, TaskListRequestSchema, TaskListSchema } from './tasks';
import {
  ExportHistoryListSchema,
  ExportJobSchema,
  ExportPreflightRequestSchema,
  ExportPreflightResponseSchema,
  ExportStartRequestSchema,
  ExportStartResponseSchema,
  ExportWindowFailedRequestSchema,
  ExportWindowReadyRequestSchema,
  SaveFileRequestSchema,
  ShowInFolderRequestSchema,
} from './exportIpc';
import {
  SETTINGS_IPC_MAX_BYTES,
  SettingsResetRequestSchema,
  SettingsSetFolderRequestSchema,
  SettingsSetFolderResponseSchema,
  SettingsSetRequestSchema,
  SettingsSnapshotSchema,
  StorageClearResponseSchema,
  StorageUsageSchema,
} from './settings';

export type DangerLevel = 'D0' | 'D1' | 'D2' | 'D3';
export type WindowRole = 'editor' | 'export';

interface ChannelBase<Req extends z.ZodType> {
  id: `IPC-${string}`;
  level: DangerLevel;
  windows: readonly WindowRole[];
  request: Req;
  /** Serialized size cap in bytes (IPC_SPEC §10). */
  maxBytes: number;
}
export interface InvokeChannel<Req extends z.ZodType = z.ZodType, Res extends z.ZodType = z.ZodType> extends ChannelBase<Req> {
  kind: 'invoke';
  response: Res;
}
export interface SendChannel<Req extends z.ZodType = z.ZodType> extends ChannelBase<Req> {
  kind: 'send';
}
export type ChannelDef = InvokeChannel | SendChannel;

const ONE_MB = 1024 * 1024;
/** A whole document plus its envelope (IPC_SPEC §10: the project file size cap). */
const DOC_BYTES = PROJECT_MAX_BYTES + 64 * 1024;
const inv = <Req extends z.ZodType, Res extends z.ZodType>(
  id: `IPC-${string}`,
  level: DangerLevel,
  request: Req,
  response: Res,
  maxBytes = ONE_MB,
) => ({ id, kind: 'invoke' as const, level, windows: ['editor'] as const, request, response, maxBytes });

export const CHANNELS = {
  [CH.appInfo]: {
    id: 'IPC-01',
    kind: 'invoke',
    level: 'D0',
    windows: ['editor', 'export'],
    request: z.undefined(),
    response: AppInfoSchema,
    maxBytes: ONE_MB,
  },
  [CH.shellOpenExternal]: {
    id: 'IPC-04',
    kind: 'invoke',
    level: 'D3',
    windows: ['editor'],
    request: OpenExternalRequestSchema,
    response: z.null(),
    maxBytes: ONE_MB,
  },
  // IPC-05: only an export's ID for now; main looks the file up in its own history, the renderer names no path.
  [CH.shellShowInFolder]: inv('IPC-05', 'D2', ShowInFolderRequestSchema, z.null()),
  [CH.logWrite]: {
    id: 'IPC-60',
    kind: 'send',
    level: 'D1',
    windows: ['editor', 'export'],
    request: LogWriteRequestSchema,
    maxBytes: 4096,
  },
  [CH.appQuit]: inv('IPC-86', 'D1', QuitRequestSchema, z.null()),
  [CH.dialogsOpenProject]: inv('IPC-50', 'D0', z.undefined(), GrantSchema.nullable()),
  [CH.dialogsOpenFiles]: inv('IPC-51', 'D0', OpenFilesRequestSchema, z.array(GrantSchema).max(IMPORT_MAX_FILES)),
  [CH.dialogsChooseFolder]: inv('IPC-52', 'D0', ChooseFolderRequestSchema, GrantSchema.nullable()),
  [CH.dialogsImportFolder]: inv('IPC-54', 'D0', z.undefined(), ImportFolderResponseSchema.nullable()),
  [CH.projectCreate]: inv('IPC-10', 'D2', ProjectCreateRequestSchema, OpenedProjectSchema),
  [CH.projectOpen]: inv('IPC-11', 'D2', ProjectOpenRequestSchema, OpenedProjectSchema),
  [CH.projectSave]: inv('IPC-12', 'D2', ProjectSaveRequestSchema, ProjectSaveResponseSchema, DOC_BYTES),
  [CH.projectSaveAs]: inv('IPC-13', 'D2', ProjectSaveAsRequestSchema, OpenedProjectSchema, DOC_BYTES),
  [CH.projectClose]: inv('IPC-14', 'D1', ProjectIdRequestSchema, z.null()),
  [CH.recoverySnapshot]: inv('IPC-15', 'D1', SnapshotRequestSchema, SnapshotResponseSchema, DOC_BYTES),
  [CH.recoveryRestore]: inv('IPC-16', 'D1', ProjectIdRequestSchema, RestoreResponseSchema),
  [CH.recoveryDiscard]: inv('IPC-17', 'D1', ProjectIdRequestSchema, z.null()),
  [CH.projectRename]: inv('IPC-18', 'D2', ProjectRenameRequestSchema, RecentViewSchema),
  [CH.projectDuplicate]: inv('IPC-18', 'D2', RecentIdRequestSchema, RecentViewSchema),
  [CH.projectDelete]: inv('IPC-18', 'D3', RecentIdRequestSchema, z.null()),
  [CH.projectUndoDelete]: inv('IPC-19', 'D1', RecentIdRequestSchema, z.null()),
  [CH.recentList]: inv('IPC-74', 'D0', z.undefined(), z.array(RecentViewSchema).max(50)),
  [CH.recentRemove]: inv('IPC-74', 'D1', RecentIdRequestSchema, z.null()),
  // Settings (IPC_SPEC §7.8, M8 note): the shape here; main checks the bindings against the shortcut registry.
  [CH.settingsGet]: inv('IPC-70', 'D0', z.undefined(), SettingsSnapshotSchema),
  [CH.settingsSet]: inv('IPC-71', 'D1', SettingsSetRequestSchema, SettingsSnapshotSchema, SETTINGS_IPC_MAX_BYTES),
  [CH.settingsReset]: inv('IPC-72', 'D1', SettingsResetRequestSchema, SettingsSnapshotSchema, SETTINGS_IPC_MAX_BYTES),
  // DEV-063: a folder is set only from a settingsFolder grant (D2); IPC-75 reads usage and clears the app cache (D1).
  [CH.settingsSetFolder]: inv('IPC-77', 'D2', SettingsSetFolderRequestSchema, SettingsSetFolderResponseSchema, SETTINGS_IPC_MAX_BYTES),
  [CH.storageUsage]: inv('IPC-75', 'D1', z.undefined(), StorageUsageSchema), // D1, not D0: the folder check writes a probe
  [CH.storageClearCache]: inv('IPC-75', 'D1', z.undefined(), StorageClearResponseSchema),
  [CH.assetsImport]: inv('IPC-20', 'D2', AssetsImportRequestSchema, AssetsImportResponseSchema),
  [CH.assetsRelink]: inv('IPC-21', 'D2', AssetFileRequestSchema, AssetRelinkResponseSchema),
  [CH.assetsRelinkFound]: inv('IPC-21', 'D2', AssetRelinkFoundRequestSchema, AssetRelinkFoundResponseSchema),
  [CH.assetsReplace]: inv('IPC-22', 'D2', AssetFileRequestSchema, AssetReplaceResponseSchema),
  [CH.assetsImportSample]: inv('IPC-25', 'D2', ProjectIdRequestSchema, AssetsImportResponseSchema),
  [CH.assetsSaveImage]: inv('IPC-26', 'D2', SaveImageRequestSchema, SaveImageResponseSchema, MADE_IMAGE_MAX_TEXT + 4096),
  [CH.charactersExportPackage]: inv('IPC-27', 'D2', CharacterExportRequestSchema, CharacterExportResponseSchema, CHARACTER_EXPORT_MAX_BYTES),
  [CH.charactersImportPackage]: inv('IPC-28', 'D2', CharacterImportRequestSchema, CharacterImportResponseSchema),
  [CH.templatesList]: inv('IPC-62', 'D0', z.undefined(), TemplateListSchema),
  [CH.templatesSave]: inv('IPC-63', 'D2', TemplateSaveRequestSchema, TemplateSaveResponseSchema, TEMPLATE_SAVE_MAX_BYTES),
  [CH.templatesDelete]: inv('IPC-64', 'D3', TemplateRefRequestSchema, z.null()),
  [CH.templatesUndoDelete]: inv('IPC-64', 'D1', TemplateRefRequestSchema, z.null()),
  [CH.tasksList]: inv('IPC-30', 'D0', TaskListRequestSchema, TaskListSchema),
  [CH.tasksCancel]: inv('IPC-31', 'D1', TaskIdRequestSchema, z.null()),
  // D1, not D2 (IPC_SPEC): Retry reuses the job and the grants it was started with; the handler checks that the
  // task's project is open in the sender's window.
  [CH.tasksRetry]: inv('IPC-33', 'D1', TaskIdRequestSchema, TaskIdRequestSchema),
  [CH.tasksClearHistory]: inv('IPC-35', 'D1', z.undefined(), TaskClearHistoryResponseSchema),
  [CH.exportPreflight]: inv('IPC-40', 'D0', ExportPreflightRequestSchema, ExportPreflightResponseSchema, DOC_BYTES),
  [CH.exportStart]: inv('IPC-41', 'D2', ExportStartRequestSchema, ExportStartResponseSchema, DOC_BYTES),
  [CH.exportHistory]: inv('IPC-42', 'D0', z.undefined(), ExportHistoryListSchema, 4 * ONE_MB),
  [CH.dialogsSaveFile]: inv('IPC-53', 'D0', SaveFileRequestSchema, GrantSchema.nullable()),
  // The export window's only channels besides IPC-01 and IPC-60 (IPC_SPEC §7.5).
  [CH.exportWindowReady]: { ...inv('IPC-44', 'D0', ExportWindowReadyRequestSchema, ExportJobSchema, DOC_BYTES), windows: ['export'] },
  [CH.exportWindowFailed]: { ...inv('IPC-45', 'D1', ExportWindowFailedRequestSchema, z.null()), windows: ['export'] },
  [CH.voiceStatus]: inv('IPC-96', 'D0', z.undefined(), VoiceStatusSchema),
  [CH.voiceGenerate]: inv('IPC-96', 'D2', VoiceGenerateRequestSchema, VoiceGenerateResponseSchema),
  [CH.voiceCancel]: inv('IPC-96', 'D1', VoiceCancelRequestSchema, z.null()),
} as const satisfies Record<ChannelName, ChannelDef>;

export type Channels = typeof CHANNELS;
export type InvokeName = { [K in ChannelName]: Channels[K]['kind'] extends 'invoke' ? K : never }[ChannelName];
export type RequestOf<K extends ChannelName> = z.infer<Channels[K]['request']>;
export type ResponseOf<K extends InvokeName> = Channels[K] extends InvokeChannel<z.ZodType, infer R> ? z.infer<R> : never;

/** Limits proposed in IPC_SPEC §10 (to be confirmed by measurement). */
export const IPC_LIMITS = {
  d1PerSecondPerChannel: 20,
  logPerSecondPerWindow: 50,
  inFlightPerWindow: 64,
} as const;
