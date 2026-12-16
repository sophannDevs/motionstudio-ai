// Window creation and the registry of windows the app created (IPC sender check, SR-12).
import { BrowserWindow, type WebFrameMain } from 'electron';
import { join } from 'node:path';
import type { WindowRole } from '../shared/schema';
import type { SenderInfo } from './ipc/router';
import { devToolsEnabled } from './menu';
import { isPackagedBuild } from './packaged';

const registry = new Map<number, WindowRole>(); // webContents.id -> role

export interface WindowOptions {
  preloadPath: string;
  url: string;
  allowedOrigin: string;
  onCrash: (reason: string) => void;
}

/** The secure defaults are set explicitly even where they are Electron's defaults (SR-01, SR-02). */
export const SECURE_WEB_PREFERENCES = {
  contextIsolation: true,
  sandbox: true,
  nodeIntegration: false,
  nodeIntegrationInWorker: false,
  nodeIntegrationInSubFrames: false,
  webSecurity: true,
  allowRunningInsecureContent: false,
  webviewTag: false,
  spellcheck: false,
} as const;

export function createEditorWindow(opts: WindowOptions): BrowserWindow {
  const win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1280,
    minHeight: 720,
    show: false,
    title: 'MotionStudio AI',
    backgroundColor: '#111318', // --ms-bg-app, before the page paints
    webPreferences: { ...SECURE_WEB_PREFERENCES, devTools: devToolsEnabled(isPackagedBuild()), preload: opts.preloadPath },
  });
  const id = win.webContents.id;
  registry.set(id, 'editor');
  win.on('closed', () => registry.delete(id));
  win.once('ready-to-show', () => win.show());
  win.webContents.on('render-process-gone', (_e, details) => opts.onCrash(details.reason));
  void win.loadURL(opts.url);
  return win;
}

/**
 * A hidden window for one export job (EXPORT_ENGINE §3). Same secure preferences; not throttled while hidden,
 * so timers keep running (Electron web-preferences, backgroundThrottling). Its role allows only the export
 * channels (IPC_SPEC §7.5).
 */
export function createExportWindow(opts: { preloadPath: string; url: string; width: number; height: number; onGone: (reason: string) => void }): BrowserWindow {
  const win = new BrowserWindow({
    width: Math.min(opts.width, 1920),
    height: Math.min(opts.height, 1080),
    show: false,
    useContentSize: true,
    title: 'MotionStudio AI export',
    webPreferences: { ...SECURE_WEB_PREFERENCES, devTools: devToolsEnabled(isPackagedBuild()), preload: opts.preloadPath, backgroundThrottling: false },
  });
  const id = win.webContents.id;
  registry.set(id, 'export');
  win.on('closed', () => registry.delete(id));
  win.webContents.on('render-process-gone', (_e, details) => opts.onGone(details.reason));
  win.webContents.setWebRTCIPHandlingPolicy('disable_non_proxied_udp');
  void win.loadURL(opts.url);
  return win;
}

/** Step 1 of the IPC pipeline: main frame of a window the app created, with the app's own origin. */
export function makeSenderResolver(allowedOrigin: string) {
  return (frame: WebFrameMain | null): SenderInfo | null => {
    if (!frame) return null;
    const win = BrowserWindow.getAllWindows().find((w) => !w.isDestroyed() && w.webContents.mainFrame === frame);
    if (!win) return null;
    const role = registry.get(win.webContents.id);
    if (!role) return null;
    if (frame.origin !== allowedOrigin) return null;
    return { windowId: win.webContents.id, role };
  };
}

export const preloadPathFrom = (mainDir: string) => join(mainDir, '../preload/index.js');

/** SR-01 startup assertion: if a window ever lacks the secure settings, log it and close the window. */
export function assertSecurePreferences(win: BrowserWindow, log: { error: (s: string, m: string, e?: Record<string, unknown>) => void }) {
  const p = (win.webContents as unknown as { getLastWebPreferences: () => Record<string, unknown> | null }).getLastWebPreferences();
  const bad = !p || p['contextIsolation'] !== true || p['sandbox'] !== true || p['nodeIntegration'] !== false || p['webSecurity'] !== true;
  if (bad) {
    log.error('security', 'window created without the secure web preferences; closing it');
    win.destroy();
  }
}
