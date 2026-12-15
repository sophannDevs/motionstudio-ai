// Handlers for every channel. Each receives validated input (IPC_SPEC §4 step 4).
import {
  CH,
  IPC_CONTRACT_VERSION,
  PlatformSchema,
  fail,
  ok,
  type ChannelName,
  type Grant,
  type LogWriteRequest,
  type OpenExternalRequest,
  type RequestOf,
} from '../../shared/schema';
import { resolveLink } from '../links';
import type { GrantStore } from '../grants';
import type { ProjectService } from '../project/service';
import type { Handler, SendHandler, SenderInfo } from './router';
import type { Logger } from '../log';
import type { TaskService } from '../tasks/service';
import type { ExportService } from '../export/service';
import { jobForWindow, windowFailed } from '../export/job';
import type { SettingsStore } from '../storage/settings';

export interface DialogPort {
  /** A folder picked by the user, or null when cancelled. */
  chooseFolder: (windowId: number, title: string) => Promise<string | null>;
  openImages: (windowId: number, multiple: boolean, filters?: 'images' | 'media') => Promise<string[]>;
  /** An MP4 path to write, or null when cancelled. */
  saveVideo: (windowId: number, suggestedName: string) => Promise<string | null>;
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
  /** The renderer answered the quit guard (IPC-86). */
  quit: (windowId: number, proceed: boolean) => void;
}

type In<K extends ChannelName> = RequestOf<K>;

export function createHandlers(d: HandlerDeps) {
  const { grants, service } = d;
  const take = (g: Grant, s: SenderInfo, purposes: Grant['purpose'][]) => grants.take(g, s.windowId, purposes);
  const mine = (projectId: string | undefined, s: SenderInfo) => projectId !== undefined && service.ownedBy(projectId, s.windowId);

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

    // Dialogs: the only producers of grants (IPC_SPEC §6, §7.6).
    [CH.dialogsOpenProject]: async (_input, s) => {
      const dir = await d.dialogs.chooseFolder(s.windowId, 'Open project');
      return ok(dir ? grants.issue(s.windowId, dir, 'folder', 'project') : null);
    },
    [CH.dialogsChooseFolder]: async (_input, s) => {
      const dir = await d.dialogs.chooseFolder(s.windowId, 'Choose where to save the project');
      return ok(dir ? grants.issue(s.windowId, dir, 'folder', 'project') : null);
    },
    [CH.dialogsOpenFiles]: async (input, s) => {
      const req = input as In<typeof CH.dialogsOpenFiles>;
      const files = await d.dialogs.openImages(s.windowId, req.purpose === 'import', req.filters);
      return ok(files.slice(0, 200).map((f) => grants.issue(s.windowId, f, 'openFile', req.purpose)));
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
    [CH.projectClose]: (input, s) => {
      const { projectId } = input as In<typeof CH.projectClose>;
      // A running export reads the project's media through its session, so the project stays open until it ends.
      if (d.tasks.activeCount(projectId) > 0) return fail('E_CONFLICT', { message: 'An export of this project is running. Cancel it in Tasks, or wait for it to finish, then close the project.' });
      return service.close(s.windowId, projectId);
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

    // Assets (§7.3).
    [CH.assetsImport]: async (input, s) => {
      const req = input as In<typeof CH.assetsImport>;
      const paths: string[] = [];
      for (const g of req.files) {
        const p = take(g, s, ['import']);
        if (!p) return fail('E_GRANT');
        paths.push(p);
      }
      return service.importFiles(s.windowId, req.projectId, paths, req.mode);
    },
    [CH.assetsRelink]: async (input, s) => {
      const req = input as In<typeof CH.assetsRelink>;
      const p = take(req.file, s, ['relink']);
      return p ? service.relink(s.windowId, req.projectId, req.assetId, p) : fail('E_GRANT');
    },
    [CH.assetsReplace]: async (input, s) => {
      const req = input as In<typeof CH.assetsReplace>;
      const p = take(req.file, s, ['relink', 'import']);
      return p ? service.replace(s.windowId, req.projectId, req.assetId, p) : fail('E_GRANT');
    },

    // Export (§7.5).
    [CH.dialogsSaveFile]: async (input, s) => {
      const req = input as In<typeof CH.dialogsSaveFile>;
      // The native dialog asks before replacing an existing file, so an overwrite is always the user's choice.
      const file = await d.dialogs.saveVideo(s.windowId, req.suggestedName);
      return ok(file ? grants.issue(s.windowId, file, 'saveFile', 'exportOutput') : null);
    },
    [CH.exportPreflight]: (input, s) => d.exports.preflight(s.windowId, input as In<typeof CH.exportPreflight>),
    [CH.exportStart]: async (input, s) => {
      const req = input as In<typeof CH.exportStart>;
      const out = take(req.output, s, ['exportOutput']);
      return out ? d.exports.start(s.windowId, req, out) : fail('E_GRANT');
    },
    [CH.exportWindowReady]: (input, s) => {
      const job = jobForWindow((input as In<typeof CH.exportWindowReady>).jobId, s.windowId);
      return job ? ok(job) : fail('E_NOT_FOUND');
    },
    [CH.exportWindowFailed]: (input, s) => {
      const req = input as In<typeof CH.exportWindowFailed>;
      return windowFailed(req.jobId, s.windowId, req.message) ? ok(null) : fail('E_NOT_FOUND');
    },

    // Tasks (§7.4). A window sees and acts on the tasks of the projects open in it.
    [CH.tasksList]: (input, s) => {
      const { scope } = input as In<typeof CH.tasksList>;
      return ok(d.tasks.list(scope).filter((t) => mine(t.projectId, s)).slice(-200));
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
      return id ? ok({ taskId: id }) : fail('E_CONFLICT', { message: 'Only a failed or cancelled task can be retried.' });
    },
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
        return own(input, s) && (input as In<typeof CH.assetsImport>).files.every((f) => g(f, s, ['import']));
      case CH.assetsRelink:
        return own(input, s) && g((input as In<typeof CH.assetsRelink>).file, s, ['relink']);
      case CH.assetsReplace:
        return own(input, s) && g((input as In<typeof CH.assetsReplace>).file, s, ['relink', 'import']);
      case CH.exportStart:
        return own(input, s) && g((input as In<typeof CH.exportStart>).output, s, ['exportOutput']);
      case CH.projectRename:
      case CH.projectDuplicate:
      case CH.projectDelete:
      case CH.shellOpenExternal:
        return true; // a recent entry is a path main already trusts (§6); openExternal uses a fixed table
      default:
        return false;
    }
  };
}
