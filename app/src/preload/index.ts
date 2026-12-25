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
  shell: Object.freeze({ openExternal: (req) => ipcRenderer.invoke(CH.shellOpenExternal, req), showInFolder: call(CH.shellShowInFolder) }),
  log: Object.freeze({ write: (req) => ipcRenderer.send(CH.logWrite, req) }),
  dialogs: Object.freeze({
    openProject: none(CH.dialogsOpenProject),
    openFiles: call(CH.dialogsOpenFiles),
    chooseFolder: call(CH.dialogsChooseFolder),
    importFolder: none(CH.dialogsImportFolder),
    saveFile: call(CH.dialogsSaveFile),
  }),
  export: Object.freeze({
    preflight: call(CH.exportPreflight),
    start: call(CH.exportStart),
    history: none(CH.exportHistory),
    window: Object.freeze({ ready: call(CH.exportWindowReady), failed: call(CH.exportWindowFailed) }),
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
  settings: Object.freeze({
    get: none(CH.settingsGet),
    set: call(CH.settingsSet),
    reset: call(CH.settingsReset),
    setFolder: call(CH.settingsSetFolder),
    onChanged: (cb) => {
      const listener = (_e: unknown, payload: unknown) => cb(payload as never);
      ipcRenderer.on(EV.settingsChanged, listener);
      return () => {
        ipcRenderer.removeListener(EV.settingsChanged, listener);
      };
    },
  }),
  storage: Object.freeze({ usage: none(CH.storageUsage), clearCache: none(CH.storageClearCache) }),
  assets: Object.freeze({
    import: call(CH.assetsImport),
    relink: call(CH.assetsRelink),
    relinkFound: call(CH.assetsRelinkFound),
    replace: call(CH.assetsReplace),
    importSample: call(CH.assetsImportSample),
    saveImage: call(CH.assetsSaveImage),
  }),
  characters: Object.freeze({ exportPackage: call(CH.charactersExportPackage), importPackage: call(CH.charactersImportPackage) }),
  templates: Object.freeze({ list: none(CH.templatesList), save: call(CH.templatesSave), delete: call(CH.templatesDelete), undoDelete: call(CH.templatesUndoDelete) }),
  tasks: Object.freeze({
    list: call(CH.tasksList),
    cancel: call(CH.tasksCancel),
    retry: call(CH.tasksRetry),
    clearHistory: none(CH.tasksClearHistory),
    onSnapshot: (cb) => {
      const listener = (_e: unknown, payload: unknown) => cb(payload as never);
      ipcRenderer.on(EV.tasksSnapshot, listener);
      return () => {
        ipcRenderer.removeListener(EV.tasksSnapshot, listener);
      };
    },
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

// The export window's frame port (IPC_SPEC §8.2). contextBridge cannot carry a MessagePort, so the preload
// hands it to the page with window.postMessage, to this page's own origin only (Electron message-ports
// tutorial, "context-isolated page"). Main sends it only to an export window it created.
// The preload is compiled without the DOM library, so the few window members it needs are typed here.
const page = globalThis as unknown as {
  addEventListener: (type: 'load', fn: () => void, opts: { once: boolean }) => void;
  postMessage: (data: unknown, targetOrigin: string, transfer: unknown[]) => void;
  location: { origin: string };
};
if (typeof page.addEventListener === 'function') {
  const loaded = new Promise<void>((resolve) => page.addEventListener('load', () => resolve(), { once: true }));
  ipcRenderer.on(EV.exportPort, (e) => {
    void loaded.then(() => page.postMessage({ type: 'ms-export-port' }, page.location.origin, [...e.ports]));
  });
}
