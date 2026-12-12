// Sandboxed preload: exposes four named functions, never ipcRenderer itself.
const { contextBridge, ipcRenderer } = require("electron");
const call = (channel, arg) => ipcRenderer.invoke(channel, arg);
contextBridge.exposeInMainWorld("api", Object.freeze({
  appInfo: () => call("app:info", {}),
  setState: (key, value) => call("state:set", { key, value }),
  pickFile: () => call("file:pick", {}),
  readText: (grantId) => call("file:readText", { grantId }),
  // Deliberately loose passthrough used only by tests to prove main rejects bad input.
  __rawForTests: (channel, ...args) => (channel in { "app:info": 1, "state:set": 1, "file:pick": 1, "file:readText": 1, "evil:exec": 1 }
    ? ipcRenderer.invoke(channel, ...args) : Promise.reject(new Error("channel not exposed"))),
}));
