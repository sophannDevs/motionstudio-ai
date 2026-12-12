// TE-08 experimental main process. Not production code.
import { app, BrowserWindow, ipcMain, dialog, session } from "electron";
import { randomBytes } from "node:crypto";
import { readFile, stat } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";
import { parseArgs, senderAllowed, MAX_READ_BYTES } from "./ipc.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const APP_URL = pathToFileURL(path.join(here, "index.html")).href;
const t0 = performance.now();
const grants = new Map(); // grantId -> absolute path chosen by the user through the dialog
const state = new Map();
let win;
export const metrics = { createdMs: 0, loadedMs: 0 };

const handlers = {
  "app:info": async () => ({ electron: process.versions.electron, chrome: process.versions.chrome, node: process.versions.node }),
  "state:set": async (v) => { state.set(v.key, v.value); return { ok: true }; },
  "file:pick": async () => {
    // POC_TEST_PICK is a test-only seam so automated tests need no native dialog. Production would not have it.
    const stub = process.env.POC_TEST_PICK;
    let chosen = stub;
    if (!chosen) {
      const r = await dialog.showOpenDialog(win, { properties: ["openFile"], filters: [{ name: "Text", extensions: ["txt", "json"] }] });
      if (r.canceled || !r.filePaths[0]) return { ok: false, reason: "cancelled" };
      chosen = r.filePaths[0];
    }
    const grantId = "g_" + randomBytes(8).toString("hex");
    grants.set(grantId, chosen);
    return { ok: true, grantId, name: path.basename(chosen) }; // the path itself is never returned
  },
  "file:readText": async ({ grantId }) => {
    const p = grants.get(grantId);
    if (!p) return { ok: false, reason: "unknown grant" };
    const s = await stat(p);
    if (!s.isFile() || s.size > MAX_READ_BYTES) return { ok: false, reason: "not readable" };
    return { ok: true, text: await readFile(p, "utf8") };
  },
};

for (const channel of Object.keys(handlers)) {
  ipcMain.handle(channel, async (event, ...args) => {
    if (!senderAllowed(event.senderFrame, APP_URL)) throw new Error("sender not allowed");
    const parsed = parseArgs(channel, args);
    if (!parsed.ok) throw new Error(parsed.error);
    return handlers[channel](parsed.value);
  });
}

app.whenReady().then(() => {
  session.defaultSession.setPermissionRequestHandler((_wc, _perm, cb) => cb(false));
  win = new BrowserWindow({
    width: 900, height: 600, show: process.env.POC_SHOW === "1",
    webPreferences: {
      preload: path.join(here, "preload.cjs"),
      contextIsolation: true, sandbox: true, nodeIntegration: false,
      webSecurity: true, allowRunningInsecureContent: false, webviewTag: false,
    },
  });
  metrics.createdMs = performance.now() - t0;
  win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  win.webContents.on("will-navigate", (e, url) => { if (url !== APP_URL) e.preventDefault(); });
  win.webContents.on("did-finish-load", () => { metrics.loadedMs = performance.now() - t0; });
  win.loadURL(APP_URL);
  globalThis.__poc = { win, metrics, grants, APP_URL };
});
app.on("window-all-closed", () => app.quit());
