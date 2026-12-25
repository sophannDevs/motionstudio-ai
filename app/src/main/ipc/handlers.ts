// Handlers for every channel. Each receives validated input (IPC_SPEC §4 step 4).
import {
  CH,
  EV,
  IMPORT_MAX_FILES,
  IPC_CONTRACT_VERSION,
  PlatformSchema,
  SAMPLE_FILES,
  fail,
  folderUsable,
  ok,
  type BackgroundTask,
  type ChannelName,
  type FolderCheck,
  type FolderKey,
  type Grant,
  type LogWriteRequest,
  type OpenExternalRequest,
  type RequestOf,
} from '../../shared/schema';
import { resolveLink } from '../links';
import type { GrantStore } from '../grants';
import type { ProjectService } from '../project/service';
import { listImportFolder, type FolderFiles } from '../project/importFolder';
import type { TemplateLibrary } from '../project/templateLibrary';
import type { VoiceService } from '../voice/service';
import type { Handler, SendHandler, SenderInfo } from './router';
import type { Logger } from '../log';
import type { TaskService } from '../tasks/service';
import type { ExportService } from '../export/service';
import { jobForWindow, windowFailed } from '../export/job';
import type { SettingsStore } from '../storage/settings';
import { cacheBytes, checkFolder, clearCache, freeBytes } from '../storage/folders';
import { stat } from 'node:fs/promises';
import { join } from 'node:path';

const exists = (p: string) => stat(p).then((s) => s.isFile(), () => false);

export interface DialogPort {
  /** A folder picked by the user, or null when cancelled. `startIn` is a checked folder setting (DEV-063 Q5). */
  chooseFolder: (windowId: number, title: string, startIn?: string) => Promise<string | null>;
  openImages: (windowId: number, multiple: boolean, filters?: 'images' | 'media') => Promise<string[]>;
  /** An MP4 path to write, or null when cancelled. `startIn` is the checked exports folder (DEV-063 Q5). */
  saveVideo: (windowId: number, suggestedName: string, startIn?: string) => Promise<string | null>;
}

export interface HandlerDeps {
  appVersion: string;
  versions: { electron: string; chrome: string; node: string };
  platform: string;
  autosaveSeconds: number;
  openExternal: (url: string) => Promise<void>;
  log: Logger;
  grants: GrantStore;
  service: ProjectService;
  dialogs: DialogPort;
  tasks: TaskService;
  exports: ExportService;
  settings: SettingsStore;
  templates: Pick<TemplateLibrary, 'list' | 'save' | 'scheduleDelete' | 'undoDelete'>;
  /** IPC-05: shows a file in the system's file manager (Electron's shell.showItemInFolder). */
  showInFolder?: (path: string) => void;
  /** Test hook; a stat of the path by default. */
  fileExists?: (path: string) => Promise<boolean>;
  /** The folder of the app's own sample cast images (IPC-25); without it there is no sample to add. */
  sampleDir?: string;
  /** The app data folder, which holds the app cache folder (IPC-75). */
  appDataDir: string;
  /** Test hook: how a folder is checked (SYS-05 AC2); `checkFolder` by default. */
  checkFolder?: (path: string) => Promise<FolderCheck>;
  /** A folder's check is reused this long by IPC-75 and the dialogs, so a loop cannot churn the folder (5 s) [A]. */
  checkReuseMs?: number;
  now?: () => number;
  voice: VoiceService;
  /** Sends an event to one window (voice progress). */
  sendTo: (windowId: number, channel: string, payload: unknown) => void;
  /** The renderer answered the quit guard (IPC-86). */
  quit: (windowId: number, proceed: boolean) => void;
}

type In<K extends ChannelName> = RequestOf<K>;

export function createHandlers(d: HandlerDeps) {
  const { grants, service } = d;
  const take = (g: Grant, s: SenderInfo, purposes: Grant['purpose'][]) => grants.take(g, s.windowId, purposes);
  const mine = (projectId: string | undefined, s: SenderInfo) => projectId !== undefined && service.ownedBy(projectId, s.windowId);
  const check = d.checkFolder ?? ((p: string) => checkFolder(p));
  const now = d.now ?? Date.now;
  const reuseMs = d.checkReuseMs ?? 5000;
  /** The last check per path, shared by concurrent callers (security review F1: the probe writes a file). */
  const recent = new Map<string, { at: number; result: Promise<FolderCheck> }>();
  const freshCheck = (p: string): Promise<FolderCheck> => {
    const result = check(p);
    recent.set(p, { at: now(), result });
    return result;
  };
  const reusedCheck = (p: string): Promise<FolderCheck> => {
    const r = recent.get(p);
    if (r && now() - r.at < reuseMs) return r.result;
    const result = check(p);
    recent.set(p, { at: now(), result });
    if (recent.size > 8) recent.delete(recent.keys().next().value as string);
    return result;
  };
  /** A folder setting's path if it is set and usable now; otherwise the dialog starts where the system chooses. */
  const startIn = async (key: FolderKey): Promise<string | undefined> => {
    const p = d.settings.folderPath(key);
    return p !== undefined && folderUsable(await reusedCheck(p)) ? p : undefined;
  };
  const checkSet = async (key: FolderKey): Promise<FolderCheck | null> => {
    const p = d.settings.folderPath(key);
    return p === undefined ? null : reusedCheck(p);
  };
  /** ASSET-05 AC3: more files than one import takes are refused with their number, never cut. */
  const tooMany = (n: number) => fail('E_INVALID', { message: `That is ${n} files. Import at most ${IMPORT_MAX_FILES} at a time.` });
  /**
   * The files skipped as copies go to the window as new single-use grants ("Import anyway"), never as paths. Their own
   * purpose, `importCopy`, is always imported and never skipped again, so one choice of the user gives a file at most
   * one more grant.
   */
  const importResult = (s: SenderInfo, r: Awaited<ReturnType<ProjectService['importFiles']>>) =>
    r.ok ? ok({ ...r.value, copies: r.value.copies.map((c) => ({ name: c.name, sha256: c.sha256, file: grants.issue(s.windowId, c.path, 'openFile', 'importCopy') })) }) : r;

  const invoke: Record<string, Handler> = {
    [CH.appInfo]: () => {
      const platform = PlatformSchema.safeParse(d.platform);
      if (!platform.success) return fail('E_INTERNAL');
      return ok({
        appVersion: d.appVersion,
        contractVersion: IPC_CONTRACT_VERSION,
        platform: platform.data,
        electron: d.versions.electron,
        chrome: d.versions.chrome,
        node: d.versions.node,
        autosaveSeconds: d.autosaveSeconds,
      });
    },
    [CH.appQuit]: (input, s) => {
      d.quit(s.windowId, (input as In<typeof CH.appQuit>).proceed);
      return ok(null);
    },
    [CH.shellOpenExternal]: async (input) => {
      const url = resolveLink((input as OpenExternalRequest).linkId);
      if (!url) return fail('E_DENIED');
      await d.openExternal(url);
      return ok(null);
    },
    // IPC-05 (DEV-111): the file of a finished export, found by its ID in main's own history.
    [CH.shellShowInFolder]: async (input) => {
      const path = d.exports.outputOf((input as In<typeof CH.shellShowInFolder>).target.exportId);
      if (!path || !d.showInFolder) return fail('E_NOT_FOUND');
      if (!(await (d.fileExists ?? exists)(path))) return fail('E_NOT_FOUND', { message: 'The exported file is no longer there. It may have been moved or deleted.' });
      d.showInFolder(path);
      return ok(null);
    },

    // Dialogs: the only producers of grants (IPC_SPEC §6, §7.6).
    [CH.dialogsOpenProject]: async (_input, s) => {
      const dir = await d.dialogs.chooseFolder(s.windowId, 'Open project');
      return ok(dir ? grants.issue(s.windowId, dir, 'folder', 'project') : null);
    },
    [CH.dialogsChooseFolder]: async (input, s) => {
      const { purpose } = input as In<typeof CH.dialogsChooseFolder>;
      const dir =
        purpose === 'project'
          ? await d.dialogs.chooseFolder(s.windowId, 'Choose where to save the project', await startIn('projectsFolder'))
          : await d.dialogs.chooseFolder(s.windowId, purpose === 'characterExport' ? 'Choose where to save the character' : purpose === 'characterImport' ? 'Choose a character folder' : 'Choose a folder');
      return ok(dir ? grants.issue(s.windowId, dir, 'folder', purpose) : null);
    },
    [CH.dialogsOpenFiles]: async (input, s) => {
      const req = input as In<typeof CH.dialogsOpenFiles>;
      const files = await d.dialogs.openImages(s.windowId, req.purpose === 'import', req.filters);
      if (files.length > IMPORT_MAX_FILES) return tooMany(files.length);
      return ok(files.map((f) => grants.issue(s.windowId, f, 'openFile', req.purpose)));
    },
    // IPC-54 (DEV-240): main lists the folder; the window gets one single-use grant per file, and only counts of the rest.
    [CH.dialogsImportFolder]: async (_input, s) => {
      const dir = await d.dialogs.chooseFolder(s.windowId, 'Choose a folder to import');
      if (!dir) return ok(null);
      let found: FolderFiles;
      try {
        found = await listImportFolder(dir, IMPORT_MAX_FILES);
      } catch {
        return fail('E_IO', { message: 'That folder could not be read.' });
      }
      const { files, total, ...rest } = found;
      if (total > IMPORT_MAX_FILES) return tooMany(total);
      return ok({ ...rest, files: files.map((f) => grants.issue(s.windowId, f, 'openFile', 'import')) });
    },

    // Projects (§7.2).
    [CH.projectCreate]: async (input, s) => {
      const req = input as In<typeof CH.projectCreate>;
      const parent = take(req.folder, s, ['project']);
      if (!parent) return fail('E_GRANT');
      return service.create(s.windowId, parent, req.name, req.settings, req.description);
    },
    [CH.projectOpen]: async (input, s) => {
      const req = input as In<typeof CH.projectOpen>;
      if ('recentId' in req.source) return service.openRecent(s.windowId, req.source.recentId);
      const dir = take(req.source.grant, s, ['project']);
      return dir ? service.openDir(s.windowId, dir) : fail('E_GRANT');
    },
    [CH.projectSave]: (input, s) => {
      const req = input as In<typeof CH.projectSave>;
      return service.save(s.windowId, req.projectId, req.document, req.revision);
    },
    [CH.projectSaveAs]: async (input, s) => {
      const req = input as In<typeof CH.projectSaveAs>;
      const parent = take(req.folder, s, ['project']);
      if (!parent) return fail('E_GRANT');
      return service.saveAs(s.windowId, req.projectId, parent, req.name, req.document);
    },
    [CH.projectClose]: async (input, s) => {
      const { projectId } = input as In<typeof CH.projectClose>;
      // A running export reads the project's media through its session, so the project stays open until it ends.
      if (d.tasks.activeCount(projectId) > 0) return fail('E_CONFLICT', { message: 'An export of this project is running. Cancel it in Tasks, or wait for it to finish, then close the project.' });
      const r = await service.close(s.windowId, projectId);
      if (r.ok) grants.dropImports(s.windowId);
      return r;
    },
    [CH.recoverySnapshot]: (input, s) => {
      const req = input as In<typeof CH.recoverySnapshot>;
      return service.snapshot(s.windowId, req.projectId, req.document, req.revision);
    },
    [CH.recoveryRestore]: (input, s) => service.restore(s.windowId, (input as In<typeof CH.recoveryRestore>).projectId),
    [CH.recoveryDiscard]: (input, s) => {
      const { projectId } = input as In<typeof CH.recoveryDiscard>;
      return service.ownedBy(projectId, s.windowId) ? service.discardRecovery(projectId) : fail('E_NOT_FOUND');
    },
    [CH.projectRename]: (input) => {
      const req = input as In<typeof CH.projectRename>;
      return service.rename(req.recentId, req.name);
    },
    [CH.projectDuplicate]: (input) => service.duplicate((input as In<typeof CH.projectDuplicate>).recentId),
    [CH.projectDelete]: (input) => service.scheduleDelete((input as In<typeof CH.projectDelete>).recentId),
    [CH.projectUndoDelete]: (input) => service.undoDelete((input as In<typeof CH.projectUndoDelete>).recentId),
    [CH.recentList]: async () => ok(await service.listRecent()),
    [CH.recentRemove]: async (input) => {
      const removed = await service.recent.remove((input as In<typeof CH.recentRemove>).recentId);
      return removed ? ok(null) : fail('E_NOT_FOUND');
    },

    // Settings (§7.8). The store checks the shortcuts against the registry before keeping them.
    [CH.settingsGet]: () => ok(d.settings.snapshot()),
    [CH.settingsSet]: (input) => {
      const { patch } = input as In<typeof CH.settingsSet>;
      return patch.shortcuts === undefined ? ok(d.settings.snapshot()) : d.settings.setShortcuts(patch.shortcuts);
    },
    [CH.settingsReset]: (input) => d.settings.reset((input as In<typeof CH.settingsReset>).section),
    // IPC-77 (DEV-063 Q2): a folder from a settingsFolder grant, saved only if it exists and is writable (SYS-05 AC2).
    [CH.settingsSetFolder]: async (input, s) => {
      const req = input as In<typeof CH.settingsSetFolder>;
      if (req.folder === null) return ok({ snapshot: d.settings.setFolder(req.key, null), saved: true, check: null });
      const path = take(req.folder, s, ['settingsFolder']);
      if (!path) return fail('E_GRANT');
      const c = await freshCheck(path);
      if (!folderUsable(c)) return ok({ snapshot: d.settings.snapshot(), saved: false, check: c });
      return ok({ snapshot: d.settings.setFolder(req.key, path), saved: true, check: c });
    },
    // IPC-75 (D1 as built: rate-limited, since the folder check writes a probe file; security review F1): the app cache folder, no models in the MVP, the app data disk's free space, and each set folder's check.
    [CH.storageUsage]: async () => {
      const [cache, free, projectsFolder, exportsFolder, libraryFolder] = await Promise.all([cacheBytes(d.appDataDir), freeBytes(d.appDataDir), checkSet('projectsFolder'), checkSet('exportsFolder'), checkSet('libraryFolder')]);
      return ok({ cacheBytes: cache, modelsBytes: 0, freeBytes: free, folders: { projectsFolder, exportsFolder, libraryFolder } });
    },
    [CH.storageClearCache]: async () => ok(await clearCache(d.appDataDir)),

    // Assets (§7.3).
    [CH.assetsImport]: async (input, s) => {
      const req = input as In<typeof CH.assetsImport>;
      // Before the grants are used up, so the window can send the same files again.
      if (service.importing(req.projectId)) return fail('E_RATE');
      const paths: string[] = [];
      for (const g of req.files) {
        const p = take(g, s, ['import', 'importCopy']);
        if (!p) return fail('E_GRANT');
        paths.push(p);
      }
      const skip = req.files.some((g) => g.purpose === 'importCopy') ? undefined : req.skipCopiesOf;
      return importResult(s, await service.importFiles(s.windowId, req.projectId, paths, req.mode, skip));
    },
    // IPC-25 (DEV-202): the sample cast. The renderer names only the project; the files are a fixed list in the
    // app's own folder, copied in like any import.
    [CH.assetsImportSample]: async (input, s) => {
      const req = input as In<typeof CH.assetsImportSample>;
      const dir = d.sampleDir;
      if (!dir) return fail('E_NOT_FOUND');
      return importResult(s, await service.importFiles(s.windowId, req.projectId, SAMPLE_FILES.map((f) => join(dir, f)), 'copy'));
    },
    // IPC-26 (DEV-210): a picture the window made. It sends pixels and a label; main checks and names the file.
    [CH.assetsSaveImage]: async (input, s) => {
      const req = input as In<typeof CH.assetsSaveImage>;
      return service.saveMadeImage(s.windowId, req.projectId, req.label, req.png, req.madeBy);
    },
    [CH.assetsRelink]: async (input, s) => {
      const req = input as In<typeof CH.assetsRelink>;
      const p = take(req.file, s, ['relink']);
      return p ? service.relink(s.windowId, req.projectId, req.assetId, p) : fail('E_GRANT');
    },
    [CH.assetsRelinkFound]: async (input, s) => {
      const req = input as In<typeof CH.assetsRelinkFound>;
      return service.relinkFound(s.windowId, req.projectId, req.offerId, req.assetIds);
    },
    [CH.assetsReplace]: async (input, s) => {
      const req = input as In<typeof CH.assetsReplace>;
      const p = take(req.file, s, ['relink', 'import']);
      return p ? service.replace(s.windowId, req.projectId, req.assetId, p) : fail('E_GRANT');
    },

    // Character packages (IPC-27 and IPC-28, DEV-213). The window names a chosen folder by its grant, never a path.
    [CH.charactersExportPackage]: async (input, s) => {
      const req = input as In<typeof CH.charactersExportPackage>;
      const dir = take(req.folder, s, ['characterExport']);
      return dir ? service.exportCharacter(s.windowId, req.projectId, dir, req.character, req.note, req.images) : fail('E_GRANT');
    },
    [CH.charactersImportPackage]: async (input, s) => {
      const req = input as In<typeof CH.charactersImportPackage>;
      const dir = take(req.folder, s, ['characterImport']);
      return dir ? service.importCharacter(s.windowId, req.projectId, dir) : fail('E_GRANT');
    },

    // The template library (IPC-62 to IPC-64, DEV-231). Main knows the folder; the window names a template by its reference.
    [CH.templatesList]: async () => ok(await d.templates.list()),
    [CH.templatesSave]: (input, s) => d.templates.save(s.windowId, input as In<typeof CH.templatesSave>),
    [CH.templatesDelete]: (input) => d.templates.scheduleDelete((input as In<typeof CH.templatesDelete>).ref),
    [CH.templatesUndoDelete]: (input) => d.templates.undoDelete((input as In<typeof CH.templatesUndoDelete>).ref),

    // Export (§7.5).
    [CH.dialogsSaveFile]: async (input, s) => {
      const req = input as In<typeof CH.dialogsSaveFile>;
      // The native dialog asks before replacing an existing file, so an overwrite is always the user's choice.
      const file = await d.dialogs.saveVideo(s.windowId, req.suggestedName, await startIn('exportsFolder'));
      return ok(file ? grants.issue(s.windowId, file, 'saveFile', 'exportOutput') : null);
    },
    [CH.exportPreflight]: (input, s) => d.exports.preflight(s.windowId, input as In<typeof CH.exportPreflight>),
    [CH.exportStart]: async (input, s) => {
      const req = input as In<typeof CH.exportStart>;
      const out = take(req.output, s, ['exportOutput']);
      return out ? d.exports.start(s.windowId, req, out) : fail('E_GRANT');
    },
    [CH.exportHistory]: () => ok(d.exports.history()),
    [CH.exportWindowReady]: (input, s) => {
      const job = jobForWindow((input as In<typeof CH.exportWindowReady>).jobId, s.windowId);
      return job ? ok(job) : fail('E_NOT_FOUND');
    },
    [CH.exportWindowFailed]: (input, s) => {
      const req = input as In<typeof CH.exportWindowFailed>;
      return windowFailed(req.jobId, s.windowId, req.message) ? ok(null) : fail('E_NOT_FOUND');
    },

    // Tasks (§7.4). A window acts on, and sees the active tasks of, the projects open in it; finished tasks are
    // history, shown in the Task center whichever project is open (DEV-111).
    [CH.tasksList]: (input, s) => {
      const { scope } = input as In<typeof CH.tasksList>;
      const active = (t: BackgroundTask) => scope === 'active' && mine(t.projectId, s);
      return ok(d.tasks.visible(active, () => scope === 'history'));
    },
    [CH.tasksCancel]: (input, s) => {
      const t = d.tasks.get((input as In<typeof CH.tasksCancel>).taskId);
      if (!t || !mine(t.projectId, s)) return fail('E_NOT_FOUND');
      d.tasks.cancel(t.id);
      return ok(null);
    },
    [CH.tasksRetry]: (input, s) => {
      const t = d.tasks.get((input as In<typeof CH.tasksRetry>).taskId);
      if (!t || !mine(t.projectId, s)) return fail('E_NOT_FOUND');
      const id = d.tasks.retry(t.id);
      return id ? ok({ taskId: id }) : fail('E_CONFLICT', { message: t.restored ? 'This task is from an earlier session and cannot be retried. Start it again.' : 'Only a failed or cancelled task can be retried.' });
    },
    // IPC-35: the task history and the export history (IPC_SPEC has no channel of its own for the latter).
    [CH.tasksClearHistory]: async () => {
      const tasks = d.tasks.clearHistory();
      const exports = await d.exports.clearHistory();
      return ok({ tasks, exports });
    },
    // Voice (DEV-141).
    [CH.voiceStatus]: () => ok(d.voice.status()),
    [CH.voiceGenerate]: (input, s) => {
      const req = input as In<typeof CH.voiceGenerate>;
      return d.voice.generate(s.windowId, req, (e) => d.sendTo(s.windowId, EV.voiceProgress, e));
    },
    [CH.voiceCancel]: (input, s) => d.voice.cancel(s.windowId, (input as In<typeof CH.voiceCancel>).projectId),
  };

  const send: Record<string, SendHandler> = {
    [CH.logWrite]: (input, sender) => {
      const m = input as LogWriteRequest;
      d.log[m.level](`renderer.${m.scope}`, m.message, { window: sender.role });
    },
  };
  return { invoke, send };
}

/**
 * The D2 check (IPC_SPEC §5, §6): every grant a call names was issued to this window for this purpose,
 * and every open project it names belongs to this window. Channels without either are allowed here;
 * D3 channels still need main's own confirmation afterwards.
 */
export function makeAuthorizeD2(grants: GrantStore, service: Pick<ProjectService, 'ownedBy'>) {
  const g = (grant: Grant, s: SenderInfo, purposes: Grant['purpose'][]) => grants.valid(grant, s.windowId, purposes);
  const own = (input: unknown, s: SenderInfo) => service.ownedBy((input as { projectId: string }).projectId, s.windowId);
  return (channel: ChannelName, input: unknown, s: SenderInfo): boolean => {
    switch (channel) {
      case CH.projectCreate:
        return g((input as In<typeof CH.projectCreate>).folder, s, ['project']);
      case CH.projectOpen: {
        const src = (input as In<typeof CH.projectOpen>).source;
        return 'recentId' in src || g(src.grant, s, ['project']);
      }
      case CH.projectSave:
        return own(input, s);
      case CH.projectSaveAs:
        return own(input, s) && g((input as In<typeof CH.projectSaveAs>).folder, s, ['project']);
      case CH.assetsImport:
        return own(input, s) && (input as In<typeof CH.assetsImport>).files.every((f) => g(f, s, ['import', 'importCopy']));
      case CH.assetsRelink:
        return own(input, s) && g((input as In<typeof CH.assetsRelink>).file, s, ['relink']);
      case CH.assetsRelinkFound:
      case CH.assetsImportSample:
      case CH.assetsSaveImage:
      case CH.templatesSave:
      case CH.voiceGenerate:
        return own(input, s);
      case CH.assetsReplace:
        return own(input, s) && g((input as In<typeof CH.assetsReplace>).file, s, ['relink', 'import']);
      case CH.charactersExportPackage:
        return own(input, s) && g((input as In<typeof CH.charactersExportPackage>).folder, s, ['characterExport']);
      case CH.charactersImportPackage:
        return own(input, s) && g((input as In<typeof CH.charactersImportPackage>).folder, s, ['characterImport']);
      case CH.exportStart:
        return own(input, s) && g((input as In<typeof CH.exportStart>).output, s, ['exportOutput']);
      case CH.settingsSetFolder: {
        const f = (input as In<typeof CH.settingsSetFolder>).folder;
        return f === null || (f.kind === 'folder' && g(f, s, ['settingsFolder']));
      }
      case CH.projectRename:
      case CH.projectDuplicate:
      case CH.projectDelete:
      case CH.shellOpenExternal:
      case CH.shellShowInFolder:
      case CH.templatesDelete:
        return true; // a recent entry is a path main already trusts (§6); openExternal uses a fixed table; showInFolder names an export main looks up; a template is looked up in the library folder
      default:
        return false;
    }
  };
}
