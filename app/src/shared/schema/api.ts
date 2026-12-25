// The shape of window.msApi (IPC_SPEC §3): one function per channel, no generic invoke (SR-09).
import type { AppInfo, LinkId, LogWriteRequest } from './app';
import type { CH } from './channelNames';
import type { InvokeName, RequestOf, ResponseOf } from './channels';
import type { BeforeQuitEvent } from './projectIpc';
import type { VoiceProgressEvent } from './voiceIpc';
import type { Result } from './errors';
import type { TaskSnapshot } from './tasks';
import type { SettingsSnapshot } from './settings';

type Call<K extends InvokeName> = RequestOf<K> extends undefined
  ? () => Promise<Result<ResponseOf<K>>>
  : (req: RequestOf<K>) => Promise<Result<ResponseOf<K>>>;

export interface MsApi {
  readonly app: {
    readonly info: () => Promise<Result<AppInfo>>;
    readonly quit: Call<typeof CH.appQuit>;
    /** Subscribes to the quit guard; returns the unsubscribe function. Only the payload is passed on (E-01). */
    readonly onBeforeQuit: (cb: (e: BeforeQuitEvent) => void) => () => void;
  };
  readonly shell: {
    readonly openExternal: (req: { linkId: LinkId }) => Promise<Result<null>>;
    readonly showInFolder: Call<typeof CH.shellShowInFolder>;
  };
  readonly log: { readonly write: (req: LogWriteRequest) => void };
  readonly dialogs: {
    readonly openProject: Call<typeof CH.dialogsOpenProject>;
    readonly openFiles: Call<typeof CH.dialogsOpenFiles>;
    readonly chooseFolder: Call<typeof CH.dialogsChooseFolder>;
    readonly importFolder: Call<typeof CH.dialogsImportFolder>;
    readonly saveFile: Call<typeof CH.dialogsSaveFile>;
  };
  readonly export: {
    readonly preflight: Call<typeof CH.exportPreflight>;
    readonly start: Call<typeof CH.exportStart>;
    readonly history: Call<typeof CH.exportHistory>;
    /** The export window's channels; main refuses them from any other window (IPC_SPEC §7.5). */
    readonly window: {
      readonly ready: Call<typeof CH.exportWindowReady>;
      readonly failed: Call<typeof CH.exportWindowFailed>;
    };
  };
  readonly project: {
    readonly create: Call<typeof CH.projectCreate>;
    readonly open: Call<typeof CH.projectOpen>;
    readonly save: Call<typeof CH.projectSave>;
    readonly saveAs: Call<typeof CH.projectSaveAs>;
    readonly close: Call<typeof CH.projectClose>;
    readonly rename: Call<typeof CH.projectRename>;
    readonly duplicate: Call<typeof CH.projectDuplicate>;
    readonly delete: Call<typeof CH.projectDelete>;
    readonly undoDelete: Call<typeof CH.projectUndoDelete>;
    readonly recovery: {
      readonly snapshot: Call<typeof CH.recoverySnapshot>;
      readonly restore: Call<typeof CH.recoveryRestore>;
      readonly discard: Call<typeof CH.recoveryDiscard>;
    };
  };
  readonly recent: { readonly list: Call<typeof CH.recentList>; readonly remove: Call<typeof CH.recentRemove> };
  readonly settings: {
    readonly get: Call<typeof CH.settingsGet>;
    readonly set: Call<typeof CH.settingsSet>;
    readonly reset: Call<typeof CH.settingsReset>;
    readonly setFolder: Call<typeof CH.settingsSetFolder>;
    /** Subscribes to settings changes (IPC-82); returns the unsubscribe function. */
    readonly onChanged: (cb: (s: SettingsSnapshot) => void) => () => void;
  };
  readonly storage: {
    readonly usage: Call<typeof CH.storageUsage>;
    readonly clearCache: Call<typeof CH.storageClearCache>;
  };
  readonly assets: {
    readonly import: Call<typeof CH.assetsImport>;
    readonly relink: Call<typeof CH.assetsRelink>;
    readonly relinkFound: Call<typeof CH.assetsRelinkFound>;
    readonly replace: Call<typeof CH.assetsReplace>;
    readonly importSample: Call<typeof CH.assetsImportSample>;
    readonly saveImage: Call<typeof CH.assetsSaveImage>;
  };
  readonly characters: {
    readonly exportPackage: Call<typeof CH.charactersExportPackage>;
    readonly importPackage: Call<typeof CH.charactersImportPackage>;
  };
  readonly templates: {
    readonly list: Call<typeof CH.templatesList>;
    readonly save: Call<typeof CH.templatesSave>;
    readonly delete: Call<typeof CH.templatesDelete>;
    readonly undoDelete: Call<typeof CH.templatesUndoDelete>;
  };
  readonly tasks: {
    readonly list: Call<typeof CH.tasksList>;
    readonly cancel: Call<typeof CH.tasksCancel>;
    readonly retry: Call<typeof CH.tasksRetry>;
    readonly clearHistory: Call<typeof CH.tasksClearHistory>;
    /** Subscribes to task snapshots (IPC-81); returns the unsubscribe function. */
    readonly onSnapshot: (cb: (s: TaskSnapshot) => void) => () => void;
  };
  readonly voice: {
    readonly status: Call<typeof CH.voiceStatus>;
    readonly generate: Call<typeof CH.voiceGenerate>;
    readonly cancel: Call<typeof CH.voiceCancel>;
    /** Subscribes to generation progress; returns the unsubscribe function. */
    readonly onProgress: (cb: (e: VoiceProgressEvent) => void) => () => void;
  };
}
