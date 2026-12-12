// Stage G preload: forwards the export port from main to the page (same pattern as TE-11).
const { ipcRenderer } = require("electron");
ipcRenderer.on("exportWindow:port", (e) => { window.postMessage("demo:port", "*", e.ports); });
