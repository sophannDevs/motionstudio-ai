// Channel names only, with no zod, so the sandboxed preload stays small (IPC_SPEC §3).
export const CH = {
  appInfo: 'app:info', // IPC-01
  appQuit: 'app:quit', // IPC-86 reply
  shellOpenExternal: 'shell:openExternal', // IPC-04
  logWrite: 'log:write', // IPC-60 (send, one-way)
  dialogsOpenProject: 'dialogs:openProject', // IPC-50
  dialogsOpenFiles: 'dialogs:openFiles', // IPC-51
  dialogsChooseFolder: 'dialogs:chooseFolder', // IPC-52
  projectCreate: 'project:create', // IPC-10
  projectOpen: 'project:open', // IPC-11
  projectSave: 'project:save', // IPC-12
  projectSaveAs: 'project:saveAs', // IPC-13
  projectClose: 'project:close', // IPC-14
  recoverySnapshot: 'project.recovery:snapshot', // IPC-15
  recoveryRestore: 'project.recovery:restore', // IPC-16
  recoveryDiscard: 'project.recovery:discard', // IPC-17
  projectRename: 'project:rename', // IPC-18
  projectDuplicate: 'project:duplicate', // IPC-18
  projectDelete: 'project:delete', // IPC-18 (D3)
  projectUndoDelete: 'project:undoDelete', // IPC-19 (M1 addition: Undo for DQ-07)
  recentList: 'recent:list', // IPC-74
  recentRemove: 'recent:remove', // IPC-74
  assetsImport: 'assets:import', // IPC-20
  assetsRelink: 'assets:relink', // IPC-21
  assetsReplace: 'assets:replace', // IPC-22
  voiceStatus: 'voice:status', // IPC-96 status (DEV-141)
  voiceGenerate: 'voice:generate', // IPC-96 (DEV-141)
  voiceCancel: 'voice:cancel', // IPC-96 cancel (DEV-141)
} as const;
export type ChannelName = (typeof CH)[keyof typeof CH];

/** Main → renderer events (IPC_SPEC §8.1). */
export const EV = {
  beforeQuit: 'app:beforeQuit', // IPC-86
  voiceProgress: 'voice:progress', // IPC-96 progress (DEV-141)
} as const;
export type EventName = (typeof EV)[keyof typeof EV];
