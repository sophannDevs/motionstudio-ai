// TE-03 experimental main: serves the renderer bundle and fixtures over a privileged app:// scheme.
import { app, BrowserWindow, protocol, net, session } from "electron";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";
import { makeFixtures } from "./fixtures.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const ROOTS = { app: path.resolve(here, "../dist"), fixtures: path.resolve(here, "../.fixtures") };
protocol.registerSchemesAsPrivileged([{ scheme: "app", privileges: { standard: true, secure: true, supportFetchAPI: true } }]);

app.whenReady().then(() => {
  makeFixtures(ROOTS.fixtures);
  protocol.handle("app", (req) => {
    const u = new URL(req.url);
    if (u.host !== "app") return new Response("not found", { status: 404 });
    // Same origin for bundle and fixtures: /fixtures/* maps to the fixture folder, the rest to dist.
    const isFix = u.pathname.startsWith("/fixtures/");
    const root = isFix ? ROOTS.fixtures : ROOTS.app;
    const rel = isFix ? u.pathname.slice("/fixtures".length) : u.pathname;
    const file = path.resolve(root, "." + decodeURIComponent(rel));
    if (!file.startsWith(root + path.sep)) return new Response("forbidden", { status: 403 }); // no traversal
    return net.fetch(pathToFileURL(file).href);
  });
  session.defaultSession.setPermissionRequestHandler((_w, _p, cb) => cb(false));
  const win = new BrowserWindow({
    width: 1100, height: 700, x: 40, y: 40, show: true,
    webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false, backgroundThrottling: false },
  });
  win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  win.loadURL("app://app/index.html?role=preview");
  // TE-14: a hidden export window running the same bundle (EXPORT_ENGINE §3), only when asked for.
  let exportWin = null;
  if (process.env.POC_EXPORT_WINDOW === "1") {
    exportWin = new BrowserWindow({ width: 1100, height: 700, show: false,
      webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false, backgroundThrottling: false } });
    exportWin.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
    exportWin.loadURL("app://app/index.html?role=export");
  }
  globalThis.__poc = { win, exportWin };
});
app.on("window-all-closed", () => app.quit());
