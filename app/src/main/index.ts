// Main process: lifecycle, security baseline, IPC and the editor window (ARC-01, DEV-040).
// First: a packaged build started with a refused switch quits before anything else runs (DEV-150).
import { refusedAtStartup } from './startupGuard';
import { app, BrowserWindow, dialog, ipcMain, Menu, nativeImage, protocol, session, shell } from 'electron';
import { findTools, runTool } from './supervisor/tools';
import { audioHeader, parseProbe, probeArgs } from './assets/audioProbe';
import { existsSync } from 'node:fs';
import { rm, stat } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { buildConfig, loopbackDevUrl } from './config';
import { createLogger, type Logger } from './log';
import { appMenuTemplate } from './menu';
import { createRouter } from './ipc/router';
import { createHandlers, makeAuthorizeD2 } from './ipc/handlers';
import { GrantStore } from './grants';
import { coalesce, createTaskService, restoreTasks, STORED_MAX, StoredTaskSchema, type StoredTask, type TaskService } from './tasks/service';
import { createExportService, ExportHistoryEntrySchema, type ExportHistoryEntry } from './export/service';
import { removePartials } from './export/partials';
import { JsonListStore } from './storage/history';
import { hasExportEncoders, videoEncoderFor } from './export/ffmpegArgs';
import { randomUUID } from 'node:crypto';
import { ProjectService } from './project/service';
import { AUDIO_ENDINGS, IMAGE_ENDINGS } from './project/importFolder';
import { TemplateLibrary } from './project/templateLibrary';
import { SettingsStore } from './storage/settings';
import { VoiceService } from './voice/service';
import { VoxcpmSidecar, resolveVoxcpmConfig } from './supervisor/voxcpm';
import { createRequestFilter } from './network';
import { MEDIA_SCHEME, createMediaHandler } from './media';
import { CHANNELS, CH, EV, EXPORT_HISTORY_MAX, type ChannelName, type OpenExternalRequest } from '../shared/schema';
import { resolveLink } from './links';
import { APP_ORIGIN, APP_SCHEME, PRODUCTION_CSP, createAppProtocolHandler, rendererDirFrom, rendererIndexUrl } from './protocol';
import { assertSecurePreferences, createEditorWindow, createExportWindow, makeSenderResolver, preloadPathFrom } from './windows';
import { isPackagedBuild } from './packaged';

/** A packaged build, including a renamed copy of one (security review F1, DEV-150). */
const packaged = isPackagedBuild();

// Must run before 'ready' (E-05). bypassCSP is not set.
protocol.registerSchemesAsPrivileged([
  { scheme: APP_SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true } },
  { scheme: MEDIA_SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, corsEnabled: true } },
]);

const devUrl = !packaged ? loopbackDevUrl(process.env['ELECTRON_RENDERER_URL']) : undefined;
let log: Logger | undefined;
let editor: BrowserWindow | null = null;
let crashReloads = 0;
const pendingConfirm = new Set<string>();
let service: ProjectService | undefined;
let templates: TemplateLibrary | undefined;
let settings: SettingsStore | undefined;
/** The settings flush on quit: idle, running, or done for the quit now going on (security review F1). */
let settingsQuit: 'idle' | 'flushing' | 'flushed' = 'idle';
let tasks: TaskService;
let voice: VoiceService | undefined;
let quitRequested = false;
let deletesFlushed = false;
let tasksStopped = false;
let historySettled: () => Promise<void> = () => Promise.resolve();
/** Quit guard state per window (IPC-86): closing is allowed once the renderer answers. */
const closeGuard = new Map<number, { allow: boolean; askedAt: number }>();
const QUIT_ANSWER_MS = 10_000;
/** Projects whose window has closed but whose close (lock, recovery snapshot) has not finished. */
const closingProjects = new Set<Promise<unknown>>();
/** The longest the quit waits for those closes [A]. */
const CLOSE_WAIT_MS = 5_000;

/** True when the window's page still runs script within 3 s (a hung or crashed renderer does not). */
function rendererAlive(win: BrowserWindow): Promise<boolean> {
  if (win.webContents.isCrashed()) return Promise.resolve(false);
  return Promise.race([
    win.webContents.executeJavaScript('0').then(
      () => true,
      () => false,
    ),
    new Promise<boolean>((r) => setTimeout(() => r(false), 3000)),
  ]);
}

function fatal(title: string, detail: string): never {
  log?.error('app', title, { detail });
  dialog.showErrorBox(`MotionStudio AI: ${title}`, detail);
  app.exit(1);
  throw new Error(title);
}

// DEC-047 item 8: set before Electron can install its default menu, which has Reload and Toggle Developer Tools.
{
  const template = appMenuTemplate({ platform: process.platform, dev: !packaged });
  Menu.setApplicationMenu(template ? Menu.buildFromTemplate(template) : null);
}

if (refusedAtStartup) {
  // startupGuard has already asked the app to exit; start nothing (security review F3).
} else if (!app.requestSingleInstanceLock()) {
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
    isPackaged: packaged,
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
  // DEV-050: no request leaves the machine; anything outside the app's schemes is cancelled and logged.
  session.defaultSession.webRequest.onBeforeRequest(createRequestFilter(logger, devUrl ? new URL(devUrl).origin : undefined));

  const mainDir = __dirname;
  protocol.handle(APP_SCHEME, createAppProtocolHandler(rendererDirFrom(mainDir)));

  // DEC-044: FFmpeg and ffprobe from a fixed table only; none in a packaged build until DEV-033.
  const tools = await findTools({ packaged, resourcesPath: process.resourcesPath, platform: process.platform, appPath: app.getAppPath() });
  logger.info('tools', 'tool lookup', { ffmpeg: Boolean(tools.ffmpeg), ffprobe: Boolean(tools.ffprobe) });
  const ffprobe = tools.ffprobe;
  // The export encoders are checked once (EXPORT-05 "no encoder"); the result is logged without paths.
  const videoEncoder = videoEncoderFor(process.platform);
  let encoderOk = false;
  if (tools.ffmpeg) {
    if (videoEncoder) {
      const r = await runTool(tools.ffmpeg, ['-hide_banner', '-encoders'], { timeoutMs: 15_000, maxStdout: 1024 * 1024 });
      encoderOk = r.outcome === 'ok' && hasExportEncoders(r.stdout.toString('utf8'), videoEncoder);
    }
    // The tool's version, from its first line only (DEC-044 item 5; API_SPEC §5).
    const v = await runTool(tools.ffmpeg, ['-version'], { timeoutMs: 15_000, maxStdout: 64 * 1024 });
    const version = /^ffmpeg version (\S{1,40})/.exec(v.stdout.toString('utf8'))?.[1] ?? 'unknown';
    logger.info('tools', 'ffmpeg version', { version });
  }
  logger.info('tools', 'export encoders', { available: encoderOk, video: videoEncoder ?? 'none' });
  const trash = (p: string) => shell.trashItem(p);
  // nativeImage decodes PNG and JPEG on every platform; WebP is checked by its header only.
  const decodes = (bytes: Uint8Array, mime: string) => (mime === 'image/webp' ? null : !nativeImage.createFromBuffer(Buffer.from(bytes)).isEmpty());
  const projects = new ProjectService({
    appDataDir: app.getPath('userData'),
    appVersion: config.appVersion,
    now: () => new Date(),
    trash,
    decodes,
    log: logger,
    ...(ffprobe
      ? {
          probeAudio: async (path: string, header: NonNullable<ReturnType<typeof audioHeader>>) => {
            const r = await runTool(ffprobe, probeArgs(path), { timeoutMs: 20_000, maxStdout: 1024 * 1024 });
            if (r.outcome !== 'ok') return { ok: false as const, reason: 'The audio file could not be read.' };
            return parseProbe(r.stdout.toString('utf8'), header);
          },
        }
      : {}),
  });
  service = projects;
  await projects.init();
  // App settings (DEC-023): read once before the window opens; every change goes to the editor window (IPC-82).
  const store = new SettingsStore({
    appDataDir: app.getPath('userData'),
    appVersion: config.appVersion,
    log: logger,
    onChange: (s) => {
      if (editor && !editor.isDestroyed()) editor.webContents.send(EV.settingsChanged, s);
    },
  });
  await store.load();
  settings = store;
  const library = new TemplateLibrary({ folder: () => store.folderPath('libraryFolder'), appVersion: config.appVersion, now: () => new Date(), trash, decodes, projects, log: logger });
  templates = library;
  const media = { mediaPath: projects.mediaPath.bind(projects), templatePicture: library.picture.bind(library) };
  protocol.handle(MEDIA_SCHEME, createMediaHandler(media, devUrl ? new URL(devUrl).origin : APP_ORIGIN));
  const voxcpm = resolveVoxcpmConfig({ appPath: app.getAppPath(), isPackaged: app.isPackaged, platform: process.platform, env: process.env });
  if (!voxcpm.ok) logger.info('voice', 'voice engine unavailable', { reason: voxcpm.reason });
  voice = new VoiceService(projects, voxcpm.ok ? new VoxcpmSidecar(voxcpm.config, logger) : null, voxcpm.ok ? '' : voxcpm.reason, logger);
  const voiceService = voice;
  const grants = new GrantStore();
  const winOf = (windowId: number) => BrowserWindow.getAllWindows().find((w) => !w.isDestroyed() && w.webContents.id === windowId);
  // Tests may shorten the autosave interval in unpackaged builds only.
  const autosaveEnv = Number(process.env['MS_AUTOSAVE_SECONDS']);
  const autosaveSeconds = !packaged && Number.isInteger(autosaveEnv) && autosaveEnv >= 5 ? autosaveEnv : 120;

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
  // The task service (TASK-01): snapshots go to the editor window, at most 4 a second (IPC-81).
  let snapshotSeq = 0;
  const sendSnapshot = coalesce(() => {
    const win = editor;
    if (!win || win.isDestroyed()) return;
    // Active tasks of the projects open in the window, and the finished history whatever is open (DEV-111).
    const visible = tasks.visible(
      (t) => t.projectId !== undefined && projects.ownedBy(t.projectId, win.webContents.id),
      () => true,
    );
    win.webContents.send(EV.tasksSnapshot, { tasks: visible, seq: ++snapshotSeq });
  }, 250);
  // The task and export histories (DATABASE_SCHEMA §5.3, §5.5; DEV-111). A task the last run left unfinished is
  // recorded as interrupted, and its partial export file, if any, is deleted.
  const appData = app.getPath('userData');
  const onProblem = (msg: string) => logger.warn('storage', msg);
  const taskStore = new JsonListStore<StoredTask>({ appDataDir: appData, file: 'tasks-history.json', format: 'tasksHistory', key: 'tasks', item: StoredTaskSchema, max: STORED_MAX, appVersion: config.appVersion, onProblem });
  const exportStore = new JsonListStore<ExportHistoryEntry>({ appDataDir: appData, file: 'export-history.json', format: 'exportHistory', key: 'entries', item: ExportHistoryEntrySchema, max: EXPORT_HISTORY_MAX, appVersion: config.appVersion, onProblem });
  await exportStore.load();
  const restored = restoreTasks(await taskStore.load(), new Date().toISOString());
  const refused = await removePartials(restored.partials);
  if (refused > 0) logger.warn('tasks', 'partial paths refused', { count: refused });
  tasks = createTaskService({ newId: () => randomUUID(), changed: sendSnapshot, log: logger, save: (list) => taskStore.replace(list), restored: restored.tasks });
  // The interrupted tasks are written back at once, so the next start does not see them as active again.
  if (restored.tasks.length > 0) await taskStore.replace(restored.tasks).catch(() => undefined);
  const pageBase = devUrl ? devUrl.replace(/\/?$/, '/') : `${APP_ORIGIN}/`;
  // Staging left by an export that did not finish (a crash or a forced quit) is removed at start (security review F2).
  void rm(join(app.getPath('userData'), 'staging'), { recursive: true, force: true }).catch(() => undefined);
  const exports = createExportService({
    tasks,
    encoder: () => encoderOk,
    context: (projectId, windowId, ids) => projects.exportContext(projectId, windowId, ids),
    history: exportStore,
    // Memory a job can use (DEV-111; tech-research 2026-12-18): Node's os.freemem counts cached memory as used on
    // macOS, so there it is free + file cache + purgeable from Electron; elsewhere Electron's free figure.
    freeMemory: () => {
      const m = process.getSystemMemoryInfo();
      const kb = process.platform === 'darwin' ? m.free + (m.fileBacked ?? 0) + (m.purgeable ?? 0) : m.free;
      return Number.isFinite(kb) && kb > 0 ? kb * 1024 : undefined;
    },
    newId: () => randomUUID(),
    fileBytes: (p) => stat(p).then((s) => s.size, () => undefined),
    log: logger,
    jobDeps: () =>
      tools.ffmpeg && videoEncoder && encoderOk
        ? {
            ffmpeg: tools.ffmpeg,
            videoEncoder,
            stagingRoot: join(app.getPath('userData'), 'staging'),
            log: logger,
            openWindow: (jobId, onGone) => {
              const { width, height } = { width: 1920, height: 1080 };
              const win = createExportWindow({ preloadPath: preloadPathFrom(mainDir), url: `${pageBase}export.html?job=${encodeURIComponent(jobId)}`, width, height, onGone });
              assertSecurePreferences(win, logger);
              return win;
            },
          }
        : null,
  });
  historySettled = () => Promise.all([tasks.settled(), taskStore.settled(), exports.settled()]).then(() => undefined);
  const handlers = createHandlers({
    tasks,
    exports,
    showInFolder: (p) => shell.showItemInFolder(p),
    settings: store,
    templates: library,
    appDataDir: app.getPath('userData'),
    sampleDir: join(app.getAppPath(), 'samples', 'cast'),
    appVersion: config.appVersion,
    versions: { electron: process.versions.electron, chrome: process.versions.chrome, node: process.versions.node },
    platform: process.platform,
    openExternal: (url) => shell.openExternal(url),
    log: logger,
    autosaveSeconds,
    grants,
    service: projects,
    voice: voiceService,
    sendTo: (windowId, channel, payload) => {
      const w = winOf(windowId);
      if (w && !w.webContents.isDestroyed()) w.webContents.send(channel, payload);
    },
    dialogs: {
      chooseFolder: async (windowId, title, startIn) => {
        const w = winOf(windowId);
        const opts = { title, ...(startIn ? { defaultPath: startIn } : {}), properties: ['openDirectory' as const, 'createDirectory' as const] };
        const r = w ? await dialog.showOpenDialog(w, opts) : await dialog.showOpenDialog(opts);
        return r.canceled ? null : (r.filePaths[0] ?? null);
      },
      openImages: async (windowId, multiple, filters = 'images') => {
        const w = winOf(windowId);
        const images = { name: 'Images', extensions: IMAGE_ENDINGS };
        const audio = { name: 'Audio', extensions: AUDIO_ENDINGS };
        const opts = {
          title: multiple ? (filters === 'media' ? 'Import images and audio' : 'Import images') : 'Choose a file',
          filters: filters === 'media' ? [{ name: 'Images and audio', extensions: [...images.extensions, ...audio.extensions] }, images, audio] : [images],
          properties: multiple ? ['openFile' as const, 'multiSelections' as const] : ['openFile' as const],
        };
        const r = w ? await dialog.showOpenDialog(w, opts) : await dialog.showOpenDialog(opts);
        return r.canceled ? [] : r.filePaths;
      },
      saveVideo: async (windowId, suggestedName, startIn) => {
        const w = winOf(windowId);
        const opts = {
          title: 'Export video',
          defaultPath: join(startIn ?? app.getPath('videos'), basename(suggestedName) || 'Export.mp4'),
          filters: [{ name: 'MP4 video', extensions: ['mp4'] }],
          properties: ['createDirectory' as const, 'showOverwriteConfirmation' as const],
        };
        const r = w ? await dialog.showSaveDialog(w, opts) : await dialog.showSaveDialog(opts);
        if (r.canceled || !r.filePath) return null;
        if (r.filePath.toLowerCase().endsWith('.mp4')) return r.filePath;
        // The dialog confirmed the name without .mp4; a file with the extension is replaced only if confirmed (security review F4).
        const withExt = `${r.filePath}.mp4`;
        if (existsSync(withExt)) {
          const box = { type: 'question' as const, buttons: ['Replace', 'Cancel'], defaultId: 1, cancelId: 1, message: `“${basename(withExt)}” already exists. Do you want to replace it?` };
          const c = w ? await dialog.showMessageBox(w, box) : await dialog.showMessageBox(box);
          if (c.response !== 0) return null;
        }
        return withExt;
      },
    },
    quit: (windowId, proceed) => {
      const g = closeGuard.get(windowId);
      if (!g) return;
      if (!proceed) {
        g.askedAt = 0;
        quitRequested = false;
        // The app goes on, so the next quit again finishes a template being saved and the deletes that wait for Undo.
        deletesFlushed = false;
        return;
      }
      g.allow = true;
      // The user chose to close: running work stops with the window (TASK-01; cancel removes partial files).
      tasks.cancelAll();
      winOf(windowId)?.close();
    },
  });
  const router = createRouter({
    resolveSender: makeSenderResolver(allowedOrigin),
    invokeHandlers: handlers.invoke,
    sendHandlers: handlers.send,
    checkResponses: config.mode === 'development',
    log: logger,
    authorizeD2: makeAuthorizeD2(grants, projects),
    confirmD3: async (channel: ChannelName, input, sender) => {
      if (channel === CH.projectDelete || channel === CH.templatesDelete) {
        const key = `${sender.windowId}:${channel}`;
        if (pendingConfirm.has(key)) return false;
        pendingConfirm.add(key);
        try {
          const recent = channel === CH.projectDelete ? projects.recent.get((input as { recentId: string }).recentId) : undefined;
          const entry = recent ? { name: recent.name, folder: basename(recent.path) } : channel === CH.templatesDelete ? await library.about((input as { ref: string }).ref) : null;
          if (!entry) return false;
          const parent = winOf(sender.windowId);
          const opts = {
            type: 'warning' as const,
            buttons: ['Move to Trash', 'Cancel'],
            defaultId: 1,
            cancelId: 1,
            // The folder name comes from disk; the project name inside it can be set by the renderer.
            message: `Move “${entry.name}” to the ${process.platform === 'win32' ? 'Recycle Bin' : 'Trash'}?`,
            detail: `Folder: ${entry.folder}\nYou can undo this for 10 seconds.`,
          };
          const r = parent ? await dialog.showMessageBox(parent, opts) : await dialog.showMessageBox(opts);
          return r.response === 0;
        } finally {
          pendingConfirm.delete(key);
        }
      }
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
          // The reloaded page starts with no project, so main lets go of it; its recovery snapshot stays.
          const crashed = editor;
          void projects.closeWindow(crashed.webContents.id).finally(() => {
            if (!crashed.isDestroyed()) crashed.reload();
          });
        }
      },
    });
    const windowId = editor.webContents.id;
    closeGuard.set(windowId, { allow: false, askedAt: 0 });
    editor.on('close', (ev) => {
      const g = closeGuard.get(windowId);
      if (!g || g.allow || (!projects.hasOpenProject(windowId) && tasks.activeCount() === 0)) return;
      ev.preventDefault();
      if (g.askedAt !== 0) return; // already asked; the renderer's prompt is open
      const asked = (g.askedAt = Date.now());
      const win = editor;
      const waiting = () => win !== null && !win.isDestroyed() && !g.allow && g.askedAt === asked;
      win?.webContents.send(EV.beforeQuit, { reason: 'close', tasks: tasks.activeCount() });
      // The user may take as long as they like to answer. Only a renderer that has stopped responding
      // (hung or crashed) loses its say: then the window closes without saving [A].
      const watch = () =>
        setTimeout(() => {
          if (!win || !waiting()) return;
          void rendererAlive(win).then((alive) => {
            if (!waiting()) return;
            if (alive) return void watch();
            logger.warn('app', 'renderer did not answer the quit prompt; closing');
            g.allow = true;
            tasks.cancelAll();
            win.close();
          });
        }, QUIT_ANSWER_MS);
      watch();
    });
    editor.on('closed', () => {
      editor = null;
      closeGuard.delete(windowId);
      grants.dropWindow(windowId);
      const closing = projects.closeWindow(windowId).then(() => {
        if (quitRequested && process.platform === 'darwin') app.quit();
      });
      closingProjects.add(closing);
      void closing.finally(() => closingProjects.delete(closing));
    });
    // DEV-050: WebRTC traffic does not pass the request filter. This stops UDP and local-address exposure;
    // TCP to a peer is still possible (Electron web-contents.md, accessed 2026-12-12).
    editor.webContents.setWebRTCIPHandlingPolicy('disable_non_proxied_udp');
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

app.on('before-quit', (ev) => {
  quitRequested = true;
  // Running tasks are cancelled and given a moment to clean up, so no partial export is left behind (security review F2).
  if (tasks && !tasksStopped && tasks.activeCount() > 0) {
    ev.preventDefault();
    tasksStopped = true;
    tasks.cancelAll();
    const until = Date.now() + 10_000;
    const wait = (): void => {
      // The cancelled tasks' history entries are written before the app exits (DEV-111), within the same limit.
      if (tasks.activeCount() === 0 || Date.now() > until) {
        const left = Math.max(500, until - Date.now());
        void Promise.race([historySettled(), new Promise((r) => setTimeout(r, left))]).finally(() => app.quit());
        return;
      }
      setTimeout(wait, 100);
    };
    wait();
    return;
  }
  // A settings change still waiting for its coalesced write is written before the app exits (DEC-023 note).
  if (settingsQuit === 'flushing') {
    ev.preventDefault(); // this quit goes on once the flush ends
    return;
  }
  if (settings?.pending && settingsQuit === 'idle') {
    ev.preventDefault();
    settingsQuit = 'flushing';
    void settings.flush().finally(() => {
      settingsQuit = 'flushed';
      app.quit();
    });
    return;
  }
  // This quit goes on; if a later step cancels it, the next quit flushes again.
  settingsQuit = 'idle';
  // Deletions still inside their Undo window are carried out before the app exits.
  if (service && !deletesFlushed) {
    ev.preventDefault();
    deletesFlushed = true;
    void Promise.allSettled([service.flushDeletes(), templates?.settle()]).finally(() => app.quit());
    return;
  }
  // A project whose window just closed is still being closed (lock released, recovery snapshot dropped or
  // kept). Outside macOS the last window's close quits the app at once, so the exit waits for it, at most
  // CLOSE_WAIT_MS [A] so that quitting can never hang (Windows check, M6 report §6.1).
  if (closingProjects.size > 0) {
    ev.preventDefault();
    const pending = [...closingProjects];
    void Promise.race([Promise.allSettled(pending), new Promise((r) => setTimeout(r, CLOSE_WAIT_MS))]).finally(() => {
      for (const p of pending) closingProjects.delete(p); // a close that ran past the cap is not waited for again
      app.quit();
    });
    return;
  }
  log?.info('app', 'shutting down');
});
app.on('will-quit', () => {
  voice?.stop();
  for (const name of Object.keys(CHANNELS)) {
    ipcMain.removeHandler(name);
    ipcMain.removeAllListeners(name);
  }
  log?.info('app', 'stopped');
});
