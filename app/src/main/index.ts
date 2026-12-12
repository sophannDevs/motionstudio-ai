// Main process: lifecycle, security baseline, IPC and the editor window (ARC-01, DEV-040).
import { app, BrowserWindow, dialog, ipcMain, protocol, session, shell } from 'electron';
import { join } from 'node:path';
import { buildConfig, loopbackDevUrl } from './config';
import { createLogger, type Logger } from './log';
import { createRouter } from './ipc/router';
import { createHandlers } from './ipc/handlers';
import { CHANNELS, CH, type ChannelName, type OpenExternalRequest } from '../shared/schema';
import { resolveLink } from './links';
import { APP_ORIGIN, APP_SCHEME, PRODUCTION_CSP, createAppProtocolHandler, rendererDirFrom, rendererIndexUrl } from './protocol';
import { assertSecurePreferences, createEditorWindow, makeSenderResolver, preloadPathFrom } from './windows';

// Must run before 'ready' (E-05). bypassCSP is not set.
protocol.registerSchemesAsPrivileged([
  { scheme: APP_SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true } },
]);

const devUrl = !app.isPackaged ? loopbackDevUrl(process.env['ELECTRON_RENDERER_URL']) : undefined;
let log: Logger | undefined;
let editor: BrowserWindow | null = null;
let crashReloads = 0;
const pendingConfirm = new Set<string>();

function fatal(title: string, detail: string): never {
  log?.error('app', title, { detail });
  dialog.showErrorBox(`MotionStudio AI: ${title}`, detail);
  app.exit(1);
  throw new Error(title);
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (editor && !editor.isDestroyed()) {
      if (editor.isMinimized()) editor.restore();
      editor.focus();
    }
  });
  void app.whenReady().then(start).catch((e: unknown) => {
    log?.error('app', 'startup failed', { error: e instanceof Error ? e.message : String(e) });
    fatal('startup failed', 'The app could not start. Details are in the log file.');
  });
}

// SR-03, SR-04, SR-05 for every web contents, including any created later.
app.on('web-contents-created', (_e, contents) => {
  contents.setWindowOpenHandler(() => ({ action: 'deny' }));
  contents.on('will-attach-webview', (ev) => ev.preventDefault());
  const allowed = devUrl ? new URL(devUrl).origin : APP_ORIGIN;
  const guard = (ev: { preventDefault: () => void }, url: string) => {
    let origin = '';
    try {
      origin = new URL(url).origin;
    } catch {
      // unparsable: refuse
    }
    if (origin !== allowed) {
      ev.preventDefault();
      log?.warn('security', 'navigation blocked');
    }
  };
  contents.on('will-navigate', guard);
  contents.on('will-redirect', guard);
});

async function start() {
  app.setAppLogsPath(join(app.getPath('userData'), 'logs'));
  const built = buildConfig({
    appVersion: app.getVersion(),
    isPackaged: app.isPackaged,
    rendererUrl: devUrl,
    platform: process.platform,
    env: process.env,
  });
  if (!built.ok) fatal('invalid configuration', built.problems.join('\n'));
  const config = built.config;

  log = createLogger({
    dir: app.getPath('logs'),
    level: config.logLevel,
    maxBytes: config.log.maxBytes,
    keep: config.log.keep,
    echo: config.mode === 'development',
  });
  const logger = log;
  logger.info('app', 'starting', { version: config.appVersion, mode: config.mode, platform: config.platform });

  process.on('uncaughtException', (e) => logger.error('app', 'uncaught exception', { error: e.message, stack: e.stack }));
  process.on('unhandledRejection', (r) => logger.error('app', 'unhandled rejection', { error: r instanceof Error ? r.message : String(r) }));

  // SR-07: deny every permission; the app uses none in M0.
  session.defaultSession.setPermissionRequestHandler((_wc, _p, cb) => cb(false));
  session.defaultSession.setPermissionCheckHandler(() => false);
  session.defaultSession.setDevicePermissionHandler(() => false);

  const mainDir = __dirname;
  protocol.handle(APP_SCHEME, createAppProtocolHandler(rendererDirFrom(mainDir)));

  if (devUrl) {
    // Development only: Vite serves the page, so the CSP is added as a header here. React Fast Refresh
    // injects an inline preamble and HMR uses a WebSocket; both are allowed only in development.
    const devOrigin = new URL(devUrl).origin;
    const wsOrigin = devOrigin.replace(/^http/, 'ws');
    const devCsp = PRODUCTION_CSP.replace("script-src 'self'", "script-src 'self' 'unsafe-inline'")
      .replace("style-src 'self'", "style-src 'self' 'unsafe-inline'")
      .replace("connect-src 'self'", `connect-src 'self' ${wsOrigin}`);
    session.defaultSession.webRequest.onHeadersReceived({ urls: [`${devOrigin}/*`] }, (details, cb) => {
      cb({ responseHeaders: { ...details.responseHeaders, 'Content-Security-Policy': [devCsp] } });
    });
  }

  const allowedOrigin = devUrl ? new URL(devUrl).origin : APP_ORIGIN;
  const handlers = createHandlers({
    appVersion: config.appVersion,
    versions: { electron: process.versions.electron, chrome: process.versions.chrome, node: process.versions.node },
    platform: process.platform,
    openExternal: (url) => shell.openExternal(url),
    log: logger,
  });
  const router = createRouter({
    resolveSender: makeSenderResolver(allowedOrigin),
    invokeHandlers: handlers.invoke,
    sendHandlers: handlers.send,
    checkResponses: config.mode === 'development',
    log: logger,
    confirmD3: async (channel: ChannelName, input, sender) => {
      if (channel !== CH.shellOpenExternal) return false;
      // One native confirmation at a time per window and channel (security review F2).
      const key = `${sender.windowId}:${channel}`;
      if (pendingConfirm.has(key)) return false;
      pendingConfirm.add(key);
      try {
      const url = resolveLink((input as OpenExternalRequest).linkId);
      if (!url) return false;
      const parent = editor && !editor.isDestroyed() ? editor : undefined;
      const opts = {
        type: 'question' as const,
        buttons: ['Open in browser', 'Cancel'],
        defaultId: 1,
        cancelId: 1,
        message: 'Open this page in your web browser?',
        detail: url,
      };
      const r = parent ? await dialog.showMessageBox(parent, opts) : await dialog.showMessageBox(opts);
      return r.response === 0;
      } finally {
        pendingConfirm.delete(key);
      }
    },
  });

  for (const [name, def] of Object.entries(CHANNELS)) {
    if (def.kind === 'invoke') ipcMain.handle(name, (e, payload: unknown) => router.invoke(name, e.senderFrame, payload));
    else ipcMain.on(name, (e, payload: unknown) => router.send(name, e.senderFrame, payload));
  }

  const openEditor = () => {
    editor = createEditorWindow({
      preloadPath: preloadPathFrom(mainDir),
      url: devUrl ?? rendererIndexUrl,
      allowedOrigin,
      onCrash: (reason) => {
        logger.error('app', 'renderer process gone', { reason });
        if (reason !== 'clean-exit' && crashReloads < 1 && editor && !editor.isDestroyed()) {
          crashReloads += 1;
          editor.reload();
        }
      },
    });
    editor.on('closed', () => {
      editor = null;
    });
    assertSecurePreferences(editor, logger);
  };
  openEditor();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) openEditor();
  });
  logger.info('app', 'ready');
}

app.on('window-all-closed', () => {
  // macOS keeps the app in the Dock until Cmd+Q; other platforms quit with the last window.
  if (process.platform !== 'darwin') app.quit();
});

app.on('before-quit', () => log?.info('app', 'shutting down'));
app.on('will-quit', () => {
  for (const name of Object.keys(CHANNELS)) {
    ipcMain.removeHandler(name);
    ipcMain.removeAllListeners(name);
  }
  log?.info('app', 'stopped');
});
