// The renderer's mirror of the settings service (DEC-023): main owns settings.json; the renderer reads a snapshot,
// writes through IPC-71 and IPC-72, and follows IPC-82. Each snapshot's shortcut overrides go to the shortcut
// dispatcher (DEC-047 item 10), so every screen that registers with it uses the saved bindings.
import { create } from 'zustand';
import type { SettingsSnapshot } from '../../shared/schema';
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
