// The preload exposes one frozen object, window.msApi, with one function per channel (SR-09).
// No ipcRenderer, no generic invoke, and event objects never reach the renderer.
import { contextBridge, ipcRenderer } from 'electron';
import { CH } from '../shared/schema/channelNames';
import type { MsApi } from '../shared/schema/api';

const api: MsApi = {
  app: Object.freeze({ info: () => ipcRenderer.invoke(CH.appInfo) }),
  shell: Object.freeze({ openExternal: (req) => ipcRenderer.invoke(CH.shellOpenExternal, req) }),
  log: Object.freeze({ write: (req) => ipcRenderer.send(CH.logWrite, req) }),
};

contextBridge.exposeInMainWorld('msApi', Object.freeze(api));
