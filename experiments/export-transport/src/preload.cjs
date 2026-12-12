// TE-11 preload: forwards the export port from main to the page (Electron's documented pattern; ipcRenderer.send cannot carry ports).
const { ipcRenderer } = require("electron");
ipcRenderer.on("exportWindow:port", (e) => { window.postMessage("te11:port", "*", e.ports); });
