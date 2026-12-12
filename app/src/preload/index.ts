// The preload exposes one frozen object, window.msApi, with one function per channel (SR-09).
// No ipcRenderer, no generic invoke, and event objects never reach the renderer (E-01).
import { contextBridge, ipcRenderer } from 'electron';
import { CH, EV } from '../shared/schema/channelNames';
import type { MsApi } from '../shared/schema/api';

const call =
  (channel: string) =>
  (req?: unknown): Promise<never> =>
    ipcRenderer.invoke(channel, req) as Promise<never>;
const none =
  (channel: string) =>
  (): Promise<never> =>
    ipcRenderer.invoke(channel) as Promise<never>;

const api: MsApi = {
  app: Object.freeze({
    info: () => ipcRenderer.invoke(CH.appInfo),
    quit: call(CH.appQuit),
    onBeforeQuit: (cb) => {
      const listener = (_e: unknown, payload: unknown) => cb(payload as never);
      ipcRenderer.on(EV.beforeQuit, listener);
      return () => {
        ipcRenderer.removeListener(EV.beforeQuit, listener);
      };
    },
  }),
  shell: Object.freeze({ openExternal: (req) => ipcRenderer.invoke(CH.shellOpenExternal, req) }),
  log: Object.freeze({ write: (req) => ipcRenderer.send(CH.logWrite, req) }),
  dialogs: Object.freeze({
    openProject: none(CH.dialogsOpenProject),
    openFiles: call(CH.dialogsOpenFiles),
    chooseFolder: call(CH.dialogsChooseFolder),
  }),
  project: Object.freeze({
    create: call(CH.projectCreate),
    open: call(CH.projectOpen),
    save: call(CH.projectSave),
    saveAs: call(CH.projectSaveAs),
    close: call(CH.projectClose),
    rename: call(CH.projectRename),
    duplicate: call(CH.projectDuplicate),
    delete: call(CH.projectDelete),
    undoDelete: call(CH.projectUndoDelete),
    recovery: Object.freeze({
      snapshot: call(CH.recoverySnapshot),
      restore: call(CH.recoveryRestore),
      discard: call(CH.recoveryDiscard),
    }),
  }),
  recent: Object.freeze({ list: none(CH.recentList), remove: call(CH.recentRemove) }),
  assets: Object.freeze({
    import: call(CH.assetsImport),
    relink: call(CH.assetsRelink),
    replace: call(CH.assetsReplace),
  }),
  voice: Object.freeze({
    status: none(CH.voiceStatus),
    generate: call(CH.voiceGenerate),
    cancel: call(CH.voiceCancel),
    onProgress: (cb) => {
      const listener = (_e: unknown, payload: unknown) => cb(payload as never);
      ipcRenderer.on(EV.voiceProgress, listener);
      return () => {
        ipcRenderer.removeListener(EV.voiceProgress, listener);
      };
    },
  }),
};

contextBridge.exposeInMainWorld('msApi', Object.freeze(api));
