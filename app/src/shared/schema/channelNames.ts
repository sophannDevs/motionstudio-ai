// Channel names only, with no zod, so the sandboxed preload stays small (IPC_SPEC §3).
export const CH = {
  appInfo: 'app:info', // IPC-01
  appQuit: 'app:quit', // IPC-86 reply
  shellOpenExternal: 'shell:openExternal', // IPC-04
  shellShowInFolder: 'shell:showInFolder', // IPC-05 (DEV-111: `{ exportId }` targets only)
  logWrite: 'log:write', // IPC-60 (send, one-way)
  dialogsOpenProject: 'dialogs:openProject', // IPC-50
  dialogsOpenFiles: 'dialogs:openFiles', // IPC-51
  dialogsChooseFolder: 'dialogs:chooseFolder', // IPC-52
  dialogsImportFolder: 'dialogs:importFolder', // IPC-54 (DEV-240)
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
  settingsGet: 'settings:get', // IPC-70
  settingsSet: 'settings:set', // IPC-71
  settingsReset: 'settings:reset', // IPC-72
  settingsSetFolder: 'settings:setFolder', // IPC-77 (DEV-063: a folder from a settingsFolder grant; D2)
  storageUsage: 'storage:usage', // IPC-75
  storageClearCache: 'storage:clearCache', // IPC-75
  assetsImport: 'assets:import', // IPC-20
  assetsRelink: 'assets:relink', // IPC-21
  assetsRelinkFound: 'assets:relinkFound', // IPC-21 (the offer after a relink, DEV-066)
  assetsReplace: 'assets:replace', // IPC-22
  assetsImportSample: 'assets:importSample', // IPC-25 (DEV-202)
  assetsSaveImage: 'assets:saveImage', // IPC-26 (DEV-210)
  charactersExportPackage: 'characters:exportPackage', // IPC-27 (DEV-213)
  charactersImportPackage: 'characters:importPackage', // IPC-28 (DEV-213)
  templatesList: 'templates:list', // IPC-62 (DEV-231)
  templatesSave: 'templates:save', // IPC-63 (DEV-231)
  templatesDelete: 'templates:delete', // IPC-64 (D3, DEV-231)
  templatesUndoDelete: 'templates:undoDelete', // IPC-64 (DEV-231)
  tasksList: 'tasks:list', // IPC-30
  tasksCancel: 'tasks:cancel', // IPC-31
  tasksRetry: 'tasks:retry', // IPC-33
  tasksClearHistory: 'tasks:clearHistory', // IPC-35 (DEV-111: also clears the export history)
  exportPreflight: 'export:preflight', // IPC-40
  exportStart: 'export:start', // IPC-41
  exportHistory: 'export:history', // IPC-42
  dialogsSaveFile: 'dialogs:saveFile', // IPC-53
  exportWindowReady: 'export.window:ready', // IPC-44 `exportWindow:ready` (export window only)
  exportWindowFailed: 'export.window:failed', // IPC-45 `exportWindow:failed` (export window only)
  voiceStatus: 'voice:status', // IPC-96 status (DEV-141)
  voiceGenerate: 'voice:generate', // IPC-96 (DEV-141)
  voiceCancel: 'voice:cancel', // IPC-96 cancel (DEV-141)
} as const;
export type ChannelName = (typeof CH)[keyof typeof CH];

/** Main → renderer events (IPC_SPEC §8.1). */
export const EV = {
  beforeQuit: 'app:beforeQuit', // IPC-86
  tasksSnapshot: 'tasks:snapshot', // IPC-81
  settingsChanged: 'settings:changed', // IPC-82
  exportPort: 'export.window:port', // IPC_SPEC §8.2: carries the frame port to the export window
  voiceProgress: 'voice:progress', // IPC-96 progress (DEV-141)
} as const;
export type EventName = (typeof EV)[keyof typeof EV];
