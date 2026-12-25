// Bringing files into the project (ASSET-01, ASSET-02; ASSET-05, DEV-240): the file dialog and a folder go the same
// way. Files go to main in groups, so there is a count and a Stop. The project changes once, at the end, so the whole
// import is one undo step. Every file that did not come in is named or counted: in a message, or, when files were
// refused, in a list that stays until it is closed (shell/ImportStatus.tsx).
import { create } from 'zustand';
import { IMPORT_MAX_CHECKSUMS, type AppError, type Asset, type Grant, type ImportCopy, type ImportFolder } from '../../shared/schema';
import { commands, useProjectStore } from './projectStore';
import { call, commandToast, stillOpen } from './projectActions';
import { toast } from './toastStore';

type Mode = 'copy' | 'link';

/**
 * Files sent to main in one message [A]. Stop takes effect after the group that is being read, so an import no larger
 * than one group goes file by file.
 */
export const IMPORT_GROUP = 10;
/** Main refuses more than 20 messages a second (IPC_LIMITS); a refused group waits this long and is sent again. */
const RETRY_MS = 250;
const RETRIES = 20;
/** How many copies a message names; the others are counted. */
const NAMED = 5;

export interface ImportReport {
  title: string;
  refused: { name: string; reason: string }[];
  notes: string[];
  again: (() => void) | null;
  /** After Stop: the history step that Undo takes back, as in the message. */
  undo: number | null;
}

interface ImportState {
  progress: { done: number; total: number; stopping: boolean } | null;
  report: ImportReport | null;
  /** The last import's result in words, for a dialog that hides the app's messages. */
  result: string | null;
  stop: () => void;
  closeReport: () => void;
}
export const useImportStore = create<ImportState>()((set) => ({
  progress: null,
  report: null,
  result: null,
  stop: () => set((s) => ({ progress: s.progress ? { ...s.progress, stopping: true } : null })),
  closeReport: () => set({ report: null }),
}));

const project = () => useProjectStore.getState();
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** "2 images", "1 audio file", "3 files". */
function count(assets: readonly Asset[]): string {
  const kinds = new Set(assets.map((a) => a.kind));
  return plural(assets.length, kinds.size === 1 && kinds.has('image') ? 'image' : kinds.size === 1 && kinds.has('audio') ? 'audio file' : 'file');
}

/** The assets a new file can be a copy of: the project shows them and their files are there. */
const usableAssets = () => Object.values(project().doc?.entities.assets ?? {}).filter((a) => !a.placeholder && (project().availability[a.id] ?? 'ok') === 'ok');

function copyNote(copies: readonly ImportCopy[], first: ReadonlyMap<string, Asset>): string {
  const names = copies.slice(0, NAMED).map((c) => {
    const same = first.get(c.sha256)?.name;
    return same && same !== c.name ? `${c.name} (the same as ${same})` : c.name;
  });
  const more = copies.length - names.length;
  return `${copies.length === 1 ? '1 file is' : `${copies.length} files are`} already in this project: ${names.join(', ')}${more > 0 ? ` and ${more} more` : ''}.`;
}

const folderNotes = (f: Omit<ImportFolder, 'files'>): string[] => [
  ...(f.others > 0 ? [`${plural(f.others, 'file')} of other types ${f.others === 1 ? 'was' : 'were'} skipped.`] : []),
  ...(f.links > 0 ? [`${plural(f.links, 'link')} ${f.links === 1 ? 'was' : 'were'} not followed.`] : []),
  ...(f.folders > 0 ? [`${plural(f.folders, 'folder')} inside it ${f.folders === 1 ? 'was' : 'were'} not opened.`] : []),
];

/**
 * Imports the granted files. Returns the project's assets for them: the new ones, then the ones already here that
 * skipped files are copies of, so that a picture picked again in Character Studio can still be chosen.
 */
async function run(files: Grant[], mode: Mode, opts: { copies: 'skip' | 'import'; notes?: string[] }): Promise<Asset[]> {
  const { projectId, session } = project();
  if (!projectId) return [];
  if (useImportStore.getState().progress) {
    toast({ tone: 'info', title: 'An import is already running', detail: 'Wait for it to finish, or stop it.' });
    return [];
  }
  const first = new Map(opts.copies === 'skip' ? usableAssets().map((a) => [a.sha256, a] as const) : []);
  const added: Asset[] = [];
  const refused: { name: string; reason: string }[] = [];
  const copies: ImportCopy[] = [];
  let failed: AppError | null = null;
  let done = 0;
  // By session, not by ID: the same project opened again no longer has the files of this import.
  const here = () => stillOpen(session);
  const stopping = () => useImportStore.getState().progress?.stopping === true;
  useImportStore.setState({ progress: { done, total: files.length, stopping: false }, report: null, result: null });
  const size = files.length > IMPORT_GROUP ? IMPORT_GROUP : 1;
  try {
    while (done < files.length && here() && !stopping()) {
      const group = files.slice(done, done + size);
      const send = () => call((a) => a.assets.import({ projectId, files: group, mode, ...(opts.copies === 'skip' ? { skipCopiesOf: [...first.keys()].slice(-IMPORT_MAX_CHECKSUMS) } : {}) }));
      let r = await send();
      for (let n = 0; n < RETRIES && !r.ok && r.error.code === 'E_RATE'; n++) {
        await wait(RETRY_MS);
        r = await send();
      }
      if (!r.ok) {
        failed = r.error;
        break;
      }
      for (const a of r.value.assets) {
        added.push(a);
        if (!first.has(a.sha256)) first.set(a.sha256, a);
      }
      refused.push(...r.value.failures);
      copies.push(...r.value.copies);
      done += group.length;
      useImportStore.setState((s) => ({ progress: s.progress ? { ...s.progress, done } : null }));
    }
  } finally {
    useImportStore.setState({ progress: null });
  }
  if (!here()) {
    // Main removes the files of the closed project that nothing names.
    toast({ tone: 'warning', title: 'Import stopped', detail: 'The project was closed before the import finished, so nothing from it was added.' });
    return [];
  }

  if (added.length > 0) {
    project().apply(added.length === 1 ? `Import ${added[0]!.name}` : `Import ${count(added)}`, commands.addAssets(added));
    project().setAvailability(Object.fromEntries(added.map((a) => [a.id, 'ok' as const])));
  }

  const left = files.length - done;
  const total = files.length;
  // A failed message leaves its whole group and the rest out; name them rather than lose them.
  if (failed) for (const f of files.slice(done)) refused.push({ name: f.displayName, reason: failed.message });
  const again = copies.length > 0 ? () => void importAgain(copies, mode, session) : null;
  const notes = [...(copies.length > 0 ? [copyNote(copies, first)] : []), ...(opts.notes ?? [])];
  const stopped = left > 0 && !failed;
  const title = stopped
    ? `Stopped. ${added.length} of ${total} imported.`
    : refused.length > 0
      ? added.length > 0
        ? `Imported ${added.length} of ${total}`
        : 'Nothing was imported'
      : added.length > 0
        ? `Imported ${count(added)}`
        : 'Nothing new to import';
  const same = [...new Set(copies.map((c) => first.get(c.sha256)).filter((a): a is Asset => a !== undefined && !added.includes(a)))];
  useImportStore.setState({ result: [title, ...notes].join('\n') });
  if (refused.length > 0) {
    useImportStore.setState({ report: { title, refused, notes, again, undo: stopped && added.length > 0 ? project().lastApplied : null } });
    return [...added, ...same];
  }
  const detail = notes.length > 0 ? { detail: notes.join('\n') } : {};
  const tone = stopped || copies.length > 0 ? 'info' : 'success';
  // One action fits in a message: Undo after Stop, otherwise the copies.
  if (again && !(stopped && added.length > 0)) toast({ tone, title, ...detail, action: { label: 'Import anyway', run: again } });
  else if (added.length > 0) commandToast({ tone, title, ...detail });
  else toast({ tone, title, ...detail });
  return [...added, ...same];
}

/** "Import anyway": the copies come in as new assets, in an undo step of their own. Main drops their grants when the project closes. */
async function importAgain(copies: ImportCopy[], mode: Mode, session: string | null): Promise<void> {
  if (!stillOpen(session)) return;
  await run(copies.map((c) => c.file), mode, { copies: 'import' });
}

/** Imports the pictures and sounds the user picks in the file dialog. */
export async function importImages(mode: Mode): Promise<Asset[]> {
  if (!project().projectId) return [];
  const g = await call((a) => a.dialogs.openFiles({ purpose: 'import', filters: 'media' }));
  if (!g.ok) {
    toast({ tone: 'error', title: 'Nothing was imported', detail: g.error.message });
    return [];
  }
  return g.value.length > 0 ? run(g.value, mode, { copies: 'skip' }) : [];
}

/** Imports the pictures and sounds directly inside a folder the user picks (IPC-54). */
export async function importFolder(mode: Mode): Promise<Asset[]> {
  if (!project().projectId) return [];
  const g = await call((a) => a.dialogs.importFolder());
  if (!g.ok) {
    toast({ tone: 'error', title: 'Nothing was imported', detail: g.error.message });
    return [];
  }
  if (!g.value) return [];
  const { files, ...rest } = g.value;
  const notes = folderNotes(rest);
  if (files.length === 0) {
    toast({ tone: 'warning', title: 'No pictures or sounds were found in that folder', ...(notes.length > 0 ? { detail: notes.join('\n') } : {}) });
    return [];
  }
  return run(files, mode, { copies: 'skip', notes });
}
