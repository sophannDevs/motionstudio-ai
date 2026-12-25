// Project workflows in the renderer: create, open, save, Save As, close, autosave, recovery, assets.
// Every call goes through window.msApi and handles both Result branches (IPC_SPEC §9).
import { appError, type AppError, type Asset, type Grant, type MsApi, type OpenedProject, type ProjectSettings, type Result } from '../../shared/schema';
import { commands, useProjectStore } from './projectStore';
import { toast, type ToastInput } from './toastStore';
import { ask } from './confirmStore';
import { useUiStore } from './uiStore';
import { useUndoTarget } from './undoTarget';

function api(): MsApi | undefined {
  return typeof window !== 'undefined' ? window.msApi : undefined;
}
export async function call<T>(f: (a: MsApi) => Promise<Result<T>>): Promise<Result<T>> {
  const a = api();
  if (!a) return { ok: false, error: appError('E_UNAVAILABLE', { message: 'The desktop bridge is not available.' }) };
  try {
    return await f(a);
  } catch {
    return { ok: false, error: appError('E_INTERNAL') };
  }
}
const store = () => useProjectStore.getState();
export const errorText = (e: AppError) => (e.details?.problems?.length ? `${e.message} ${e.details.problems[0]}` : e.message);

// ---------- open and close ----------

async function adopt(r: Result<OpenedProject>): Promise<Result<OpenedProject>> {
  if (r.ok) {
    store().load(r.value);
    if (r.value.openedFromBackup)
      toast({ tone: 'warning', title: 'Opened from the backup', detail: 'project.json was damaged, so the previous save was opened.' });
    const missing = Object.values(r.value.availability).filter((v) => v === 'missing').length;
    if (missing > 0) toast({ tone: 'warning', title: `${missing} media file${missing === 1 ? ' is' : 's are'} missing`, detail: 'Relink them in the Asset Library.' });
  }
  return r;
}

/** Closes the current project first; returns false when the user keeps it open. */
async function closeCurrent(): Promise<boolean> {
  const { projectId } = store();
  if (!projectId) return true;
  if (store().save.kind === 'unsaved' || store().save.kind === 'failed') {
    const choice = await ask({
      title: 'Save changes first?',
      body: 'The open project has unsaved changes.',
      buttons: [
        { label: 'Cancel', value: 'cancel', variant: 'ghost' },
        { label: "Don't save", value: 'discard' },
        { label: 'Save', value: 'save', variant: 'primary' },
      ],
    });
    if (choice === 'cancel') return false;
    if (choice === 'save' && !(await saveProject())) return false;
    if (choice === 'discard') await call((a) => a.project.recovery.discard({ projectId }));
  }
  await call((a) => a.project.close({ projectId }));
  store().unload();
  return true;
}

export async function createProject(input: { folder: Grant; name: string; description?: string; settings: ProjectSettings }): Promise<Result<OpenedProject>> {
  if (!(await closeCurrent())) return { ok: false, error: appError('E_DENIED', { message: 'The open project was kept.' }) };
  return adopt(await call((a) => a.project.create({ ...input, ...(input.description ? { description: input.description } : {}) })));
}

export async function openProjectFromDialog(): Promise<Result<OpenedProject> | null> {
  const g = await call((a) => a.dialogs.openProject());
  if (!g.ok) return g;
  if (!g.value) return null;
  const grant = g.value;
  if (!(await closeCurrent())) return null;
  return adopt(await call((a) => a.project.open({ source: { grant } })));
}

export async function openRecent(recentId: string): Promise<Result<OpenedProject> | null> {
  if (!(await closeCurrent())) return null;
  return adopt(await call((a) => a.project.open({ source: { recentId } })));
}

export async function closeProject(): Promise<boolean> {
  return closeCurrent();
}

// ---------- save ----------

let saving: Promise<boolean> | null = null;

/** While the recovery offer is open, a save would throw the recovered copy away without asking. */
function recoveryPending(): boolean {
  if (store().recoveryAt === null) return false;
  toast({ tone: 'warning', title: 'Answer the recovery question first', detail: 'Choose Recover or Discard, then save.' });
  return true;
}

/**
 * A toast's Undo (REQ-06; DEV-058, owner's answer Q5): it reverts exactly the history entry it announced,
 * and only while that entry is the newest one. There is no selective undo: when later changes came after
 * it, or it was already undone, the toast says so and changes nothing.
 */
export function undoCommand(id: number): void {
  const { past, future } = store();
  if (past.at(-1)?.id === id && !useUndoTarget.getState().target?.holdsWork) {
    undoProject();
    return;
  }
  if (future.some((e) => e.id === id)) toast({ tone: 'info', title: 'Already undone' });
  else toast({ tone: 'info', title: 'Later changes came after it', detail: 'Use Undo in the header to step back.' });
}

/**
 * Shows a toast whose Undo is bound to the command the last apply or commit made. When that changed nothing,
 * the toast has no Undo, so it can never revert an earlier, unrelated command.
 */
export function commandToast(t: Omit<ToastInput, 'undo' | 'action'>): number {
  const id = store().lastApplied ?? undefined;
  return toast(id === undefined ? t : { ...t, undo: id });
}

/** PROJ-03: Unsaved changes → Saving… → Saved (time) → Save failed (reason, Retry). */
export async function saveProject(): Promise<boolean> {
  if (saving) return saving;
  const run = async () => {
    const { projectId } = store();
    if (!projectId || !store().doc || recoveryPending()) return false;
    // A drag in progress is not a saved state yet.
    store().commit();
    const info = useUiStore.getState().appInfo;
    store().stamp(new Date().toISOString(), info?.appVersion ?? '0.0.0');
    const { doc, revision } = store();
    if (!doc) return false;
    store().setSaving();
    const r = await call((a) => a.project.save({ projectId, document: doc, revision }));
    if (r.ok) {
      store().setSaved(r.value.savedRevision, r.value.savedAt);
      return true;
    }
    store().setSaveFailed(r.error.message);
    toast({ tone: 'error', title: 'Save failed', detail: r.error.message, action: { label: 'Retry', run: () => void saveProject() } });
    return false;
  };
  saving = run().finally(() => {
    saving = null;
  });
  return saving;
}

export async function saveProjectAs(name: string): Promise<Result<OpenedProject> | null> {
  store().commit(); // a drag in progress is part of what is saved
  const { projectId, doc, revision } = store();
  if (!projectId || !doc) return null;
  const g = await call((a) => a.dialogs.chooseFolder({ purpose: 'project' }));
  if (!g.ok) return g;
  if (!g.value) return null;
  const folder = g.value;
  const r = await call((a) => a.project.saveAs({ projectId, folder, name, document: doc, revision }));
  if (r.ok) {
    store().load(r.value);
    toast({ tone: 'success', title: `Saved as “${r.value.displayName}”` });
  }
  return r;
}

// ---------- autosave and recovery (PROJ-04) ----------

let lastSnapshot: { projectId: string; revision: number } | null = null;

/** Writes a recovery snapshot when the document changed since the last save or snapshot. */
export async function autosaveTick(): Promise<void> {
  const { projectId, doc, revision, savedRevision } = store();
  // No snapshot while the recovery offer is open: it would overwrite the copy being offered.
  if (!projectId || !doc || store().recoveryAt !== null || store().gesture !== null || revision === savedRevision) return;
  if (lastSnapshot?.projectId === projectId && lastSnapshot.revision === revision) return;
  const r = await call((a) => a.project.recovery.snapshot({ projectId, document: doc, revision }));
  if (r.ok) lastSnapshot = { projectId, revision };
}

export async function restoreRecovery(): Promise<boolean> {
  const { projectId } = store();
  if (!projectId) return false;
  const r = await call((a) => a.project.recovery.restore({ projectId }));
  store().clearRecovery();
  if (!r.ok) {
    toast({ tone: 'error', title: 'Recovery failed', detail: r.error.message });
    return false;
  }
  store().replaceDocument(r.value.document, r.value.revision);
  toast({ tone: 'success', title: 'Unsaved changes recovered', detail: 'Save to keep them.' });
  return true;
}

export async function discardRecovery(): Promise<void> {
  const { projectId } = store();
  store().clearRecovery();
  if (projectId) await call((a) => a.project.recovery.discard({ projectId }));
}

// ---------- undo and redo ----------

/** Undo for the keys and the header's button: a tool with work of its own takes it over while it is open. */
export function undo(): void {
  const { target } = useUndoTarget.getState();
  if (target) target.undo();
  else undoProject();
}
export function redo(): void {
  const { target } = useUndoTarget.getState();
  if (target) target.redo();
  else redoProject();
}
export function undoProject(): void {
  const label = store().undo();
  if (label) toast({ tone: 'info', title: `Undid “${label}”` });
}
export function redoProject(): void {
  const label = store().redo();
  if (label) toast({ tone: 'info', title: `Redid “${label}”` });
}

// ---------- assets (ASSET-01, ASSET-03, PROJ-05) ----------

/** "2 images", "1 audio file", "3 files". */
function count(assets: readonly Asset[]): string {
  const n = assets.length;
  const kinds = new Set(assets.map((a) => a.kind));
  const noun = kinds.size === 1 && kinds.has('image') ? 'image' : kinds.size === 1 && kinds.has('audio') ? 'audio file' : 'file';
  return `${n} ${noun}${n === 1 ? '' : 's'}`;
}

/**
 * Saves a picture the app made (IPC-26). The asset it returns joins the project only when a command adds it.
 * Main saves one at a time, so callers wait for each.
 */
export async function saveMadeImage(label: string, png: string): Promise<Result<Asset>> {
  const { projectId } = store();
  if (!projectId) return { ok: false, error: appError('E_NOT_FOUND') };
  const r = await call((a) => a.assets.saveImage({ projectId, label: label.slice(0, 120), png }));
  return r.ok ? { ok: true, value: r.value.asset } : r;
}

/** Imports images and, since M4, audio (ASSET-02). */
/** Imports files the user picks; returns the assets added (Character Studio uses the new images). */
export async function importImages(mode: 'copy' | 'link'): Promise<Asset[]> {
  const { projectId } = store();
  if (!projectId) return [];
  const g = await call((a) => a.dialogs.openFiles({ purpose: 'import', filters: 'media' }));
  if (!g.ok || g.value.length === 0) return [];
  const files = g.value;
  const r = await call((a) => a.assets.import({ projectId, files, mode }));
  if (!r.ok) {
    toast({ tone: 'error', title: 'Import failed', detail: r.error.message });
    return [];
  }
  const { assets, failures } = r.value;
  if (assets.length > 0) {
    store().apply(assets.length === 1 ? `Import ${assets[0]!.name}` : `Import ${count(assets)}`, commands.addAssets(assets));
    store().setAvailability(Object.fromEntries(assets.map((a) => [a.id, 'ok' as const])));
  }
  if (failures.length === 0) toast({ tone: 'success', title: `Imported ${count(assets)}` });
  else
    toast({
      tone: assets.length > 0 ? 'warning' : 'error',
      title: `Imported ${assets.length} of ${assets.length + failures.length}`,
      detail: failures.map((f) => `${f.name}: ${f.reason}`).join('\n'),
    });
  return assets;
}

async function pickOne(purpose: 'relink' | 'import'): Promise<Grant | null> {
  const g = await call((a) => a.dialogs.openFiles({ purpose, filters: 'media' }));
  return g.ok ? (g.value[0] ?? null) : null;
}

export async function relinkAsset(assetId: string): Promise<void> {
  const { projectId } = store();
  const file = projectId ? await pickOne('relink') : null;
  if (!projectId || !file) return;
  const r = await call((a) => a.assets.relink({ projectId, assetId, file }));
  if (!r.ok) {
    toast({ tone: 'error', title: 'Relink failed', detail: r.error.message });
    return;
  }
  store().apply(`Relink ${r.value.asset.name}`, commands.updateAsset(r.value.asset));
  store().setAvailability({ [assetId]: 'ok' });
  const note = r.value.match === 'same' ? undefined : 'The new file is not identical to the original.';
  toast({ tone: note ? 'warning' : 'success', title: 'Media relinked', ...(note ? { detail: note } : {}) });
  if (r.value.offerId && r.value.alsoFound.length > 0) await relinkFound(projectId, r.value.offerId, r.value.alsoFound, r.value.folder);
}

/** KI-32: the other missing files found beside the relinked one; the user confirms, then main grants each (SR-49). */
async function relinkFound(projectId: string, offerId: string, found: { assetId: string; name: string; file: string }[], folder: string | null): Promise<void> {
  const n = found.length;
  const short = (name: string) => (name.length > 40 ? `${name.slice(0, 18)}…${name.slice(-18)}` : name);
  const shown = found.slice(0, 8).map((f) => `“${short(f.name)}”${f.file === f.name ? '' : ` (file “${short(f.file)}”)`}`).join(', ') + (n > 8 ? `, and ${n - 8} more` : '');
  const answer = await ask({
    title: n === 1 ? 'Relink 1 more file?' : `Relink ${n} more files?`,
    body: `${n === 1 ? 'Another missing file was' : 'Other missing files were'} found next to the one you just relinked${folder ? ` in ${folder}` : ''}, and ${n === 1 ? 'it matches' : 'they match'} the original${n === 1 ? '' : 's'} exactly: ${shown}. The files stay where they are; the project only points to them again.`,
    buttons: [
      { label: 'Not now', value: 'no', variant: 'secondary' },
      { label: n === 1 ? 'Relink it' : `Relink ${n} files`, value: 'yes', variant: 'primary' },
    ],
  });
  if (answer !== 'yes' || store().projectId !== projectId) return;
  const r = await call((a) => a.assets.relinkFound({ projectId, offerId, assetIds: found.map((f) => f.assetId) }));
  if (!r.ok) {
    toast({ tone: 'error', title: 'Relink failed', detail: r.error.message });
    return;
  }
  const { assets, skipped } = r.value;
  if (assets.length > 0) {
    store().apply(assets.length === 1 ? `Relink ${assets[0]!.name}` : `Relink ${assets.length} files`, (d) => {
      for (const a of assets) commands.updateAsset(a)(d);
    });
    store().setAvailability(Object.fromEntries(assets.map((a) => [a.id, 'ok' as const])));
  }
  toast({
    tone: skipped.length > 0 ? 'warning' : 'success',
    title: assets.length === 1 ? 'Media relinked' : `${assets.length} files relinked`,
    ...(skipped.length > 0 ? { detail: `${skipped.length} could not be relinked because the file changed. Relink ${skipped.length === 1 ? 'it' : 'them'} one at a time.` } : {}),
  });
}

export async function replaceAsset(assetId: string): Promise<void> {
  const { projectId } = store();
  const file = projectId ? await pickOne('relink') : null;
  if (!projectId || !file) return;
  const r = await call((a) => a.assets.replace({ projectId, assetId, file }));
  if (!r.ok) {
    toast({ tone: 'error', title: 'Replace failed', detail: r.error.message });
    return;
  }
  const changed = store().apply(`Replace ${r.value.asset.name}`, commands.updateAsset(r.value.asset));
  store().setAvailability({ [assetId]: 'ok' });
  if (changed) commandToast({ tone: 'success', title: 'Asset replaced' });
  else toast({ tone: 'success', title: 'Asset replaced' });
}
