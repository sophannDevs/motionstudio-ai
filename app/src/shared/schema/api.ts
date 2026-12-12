// The shape of window.msApi (IPC_SPEC §3): one function per channel, no generic invoke (SR-09).
import type { AppInfo, LinkId, LogWriteRequest } from './app';
import type { CH } from './channelNames';
import type { InvokeName, RequestOf, ResponseOf } from './channels';
import type { BeforeQuitEvent } from './projectIpc';
import type { VoiceProgressEvent } from './voiceIpc';
import type { Result } from './errors';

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
  readonly shell: { readonly openExternal: (req: { linkId: LinkId }) => Promise<Result<null>> };
  readonly log: { readonly write: (req: LogWriteRequest) => void };
  readonly dialogs: {
    readonly openProject: Call<typeof CH.dialogsOpenProject>;
    readonly openFiles: Call<typeof CH.dialogsOpenFiles>;
    readonly chooseFolder: Call<typeof CH.dialogsChooseFolder>;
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
  readonly assets: {
    readonly import: Call<typeof CH.assetsImport>;
    readonly relink: Call<typeof CH.assetsRelink>;
    readonly replace: Call<typeof CH.assetsReplace>;
  };
  readonly voice: {
    readonly status: Call<typeof CH.voiceStatus>;
    readonly generate: Call<typeof CH.voiceGenerate>;
    readonly cancel: Call<typeof CH.voiceCancel>;
    /** Subscribes to generation progress; returns the unsubscribe function. */
    readonly onProgress: (cb: (e: VoiceProgressEvent) => void) => () => void;
  };
}
