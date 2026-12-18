// The renderer's mirror of the settings service (DEC-023): main owns settings.json; the renderer reads a snapshot,
// writes through IPC-71 and IPC-72, and follows IPC-82. Each snapshot's shortcut overrides go to the shortcut
// dispatcher (DEC-047 item 10), so every screen that registers with it uses the saved bindings.
import { create } from 'zustand';
import { fail, type FolderCheck, type FolderKey, type Result, type SettingsSnapshot, type StorageUsage } from '../../shared/schema';
import type { ActionId, ShortcutOverridesOf } from '../../shared/shortcuts';
import { shortcuts } from '../shortcuts';

export type ShortcutOverrides = ShortcutOverridesOf<ActionId>;

interface SettingsState {
  status: 'loading' | 'ready' | 'failed';
  snapshot: SettingsSnapshot | null;
  error: string | null;
  take: (s: SettingsSnapshot) => void;
}

export const useSettingsStore = create<SettingsState>()((set, get) => ({
  status: 'loading',
  snapshot: null,
  error: null,
  take: (s) => {
    const cur = get().snapshot;
    if (cur && s.seq < cur.seq) return; // an older snapshot never replaces a newer one
    set({ status: 'ready', snapshot: s, error: null });
    shortcuts.setOverrides(s.settings.shortcuts as ShortcutOverrides);
  },
}));

/** Loads the settings and follows their changes for the app's lifetime; returns the unsubscribe function. */
export function watchSettings(): () => void {
  const api = typeof window !== 'undefined' ? window.msApi : undefined;
  if (!api) {
    useSettingsStore.setState({ status: 'failed', error: 'The desktop bridge is not available.' });
    return () => undefined;
  }
  const stop = api.settings.onChanged((s) => useSettingsStore.getState().take(s));
  void load();
  return stop;
}

async function load(): Promise<void> {
  const r = await window.msApi?.settings.get().catch(() => null);
  if (r?.ok) useSettingsStore.getState().take(r.value);
  else if (useSettingsStore.getState().snapshot === null) {
    useSettingsStore.setState({ status: 'failed', error: r ? r.error.message : 'Settings could not be loaded.' });
  }
}

/** Asks main for the settings again after a failed load (IPC-70). */
export async function reloadSettings(): Promise<void> {
  if (useSettingsStore.getState().snapshot === null) useSettingsStore.setState({ status: 'loading', error: null });
  await load();
}

/** Replaces the shortcut overrides (IPC-71). Returns the reason it was refused, or null. */
export async function saveShortcuts(next: ShortcutOverrides): Promise<string | null> {
  const r = await window.msApi?.settings.set({ patch: { shortcuts: next as Record<string, string[]> } });
  if (!r) return 'The desktop bridge is not available.';
  if (!r.ok) return r.error.message;
  useSettingsStore.getState().take(r.value);
  return null;
}

/** Every shortcut back to its default (IPC-72). Returns the reason it was refused, or null. */
export async function resetAllShortcuts(): Promise<string | null> {
  const r = await window.msApi?.settings.reset({ section: 'shortcuts' });
  if (!r) return 'The desktop bridge is not available.';
  if (!r.ok) return r.error.message;
  useSettingsStore.getState().take(r.value);
  return null;
}

/** What choosing a folder did (IPC-52 then IPC-77): cancelled, saved with its check, refused with its check, or failed. */
export type FolderChoice =
  | { kind: 'cancelled' }
  | { kind: 'saved'; check: FolderCheck }
  | { kind: 'refused'; check: FolderCheck }
  | { kind: 'error'; message: string };

/** Asks for a folder in the native dialog and sets it if main's check passes (SYS-05 AC2; DEV-063 Q2). */
export async function chooseSettingsFolder(key: FolderKey): Promise<FolderChoice> {
  const api = window.msApi;
  if (!api) return { kind: 'error', message: 'The desktop bridge is not available.' };
  const g = await api.dialogs.chooseFolder({ purpose: 'settingsFolder' });
  if (!g.ok) return { kind: 'error', message: g.error.message };
  if (!g.value) return { kind: 'cancelled' };
  const r = await api.settings.setFolder({ key, folder: g.value });
  if (!r.ok) return { kind: 'error', message: r.error.message };
  useSettingsStore.getState().take(r.value.snapshot);
  const check = r.value.check ?? { state: 'ok', freeBytes: null };
  return r.value.saved ? { kind: 'saved', check } : { kind: 'refused', check };
}

/** Clears a folder setting, so its dialogs start where the system chooses. Returns the reason it failed, or null. */
export async function clearSettingsFolder(key: FolderKey): Promise<string | null> {
  const r = await window.msApi?.settings.setFolder({ key, folder: null });
  if (!r) return 'The desktop bridge is not available.';
  if (!r.ok) return r.error.message;
  useSettingsStore.getState().take(r.value.snapshot);
  return null;
}

/** IPC-75 `storage:usage`. */
export async function loadStorageUsage(): Promise<Result<StorageUsage>> {
  const api = window.msApi;
  if (!api) return fail('E_INTERNAL', { message: 'The desktop bridge is not available.' });
  return api.storage.usage();
}

/** IPC-75 `storage:clearCache`. */
export async function clearAppCache(): Promise<Result<{ removedBytes: number }>> {
  const api = window.msApi;
  if (!api) return fail('E_INTERNAL', { message: 'The desktop bridge is not available.' });
  return api.storage.clearCache();
}
