// The command palette's entries and search (SYS-03, DD-24). Pure functions: the component only renders them.
// Entries are the registry's actions that work on the current screen plus the screens that are built. Nothing
// planned or deferred is listed (REQ-04 AC1), so there is no AI Director entry (DD-24). Voice Library is built (DEV-141) and is listed. Go back and Go
// forward are listed when there is somewhere to go (SYS-02 AC3; DEV-056); they have no keys yet.

import { SHORTCUT_ACTIONS, type ActionId } from '../../shared/shortcuts';
import { SCREENS } from '../shell/screens';
import { parseRoute, type Route } from '../nav/routes';
import type { ShortcutDispatcher } from './dispatcher';

export type PaletteEntry =
  | { kind: 'action'; key: string; label: string; hint: string; actionId: ActionId; keys: string; spoken: string }
  | { kind: 'screen'; key: string; label: string; hint: string; route: Route; keys: ''; spoken: '' }
  | { kind: 'history'; key: string; label: string; hint: string; direction: 'back' | 'forward'; keys: ''; spoken: '' };

/**
 * The palette opens itself, and Settings has its own action, so neither is repeated as a screen. AI Studio has two
 * entry points only, the sidebar and workflow step 4 (DD-32), and the palette lists nothing for AI (DD-24).
 */
const SCREEN_SKIP = new Set(['settings', 'ai-studio']);

export function paletteEntries(dispatcher: ShortcutDispatcher<ActionId>, history: { back: boolean; forward: boolean } = { back: false, forward: false }): PaletteEntry[] {
  const out: PaletteEntry[] = [];
  if (history.back) out.push({ kind: 'history', key: 'history:back', label: 'Go back', hint: 'Navigate', direction: 'back', keys: '', spoken: '' });
  if (history.forward) out.push({ kind: 'history', key: 'history:forward', label: 'Go forward', hint: 'Navigate', direction: 'forward', keys: '', spoken: '' });
  for (const id of Object.keys(SHORTCUT_ACTIONS) as ActionId[]) {
    const def = SHORTCUT_ACTIONS[id];
    if (id === 'app.palette' || def.scope === 'dialog' || !dispatcher.has(id)) continue;
    out.push({ kind: 'action', key: id, label: def.label, hint: def.category, actionId: id, keys: dispatcher.keyText(id), spoken: dispatcher.spokenKeys(id) });
  }
  for (const s of SCREENS) {
    const route = parseRoute(s.path);
    if (s.availability.kind !== 'built' || SCREEN_SKIP.has(s.id) || !route) continue;
    out.push({ kind: 'screen', key: `screen:${s.id}`, label: s.label, hint: 'Go to', route, keys: '', spoken: '' });
  }
  return out;
}

/** Every word of the query must start a word of the label or appear in its category; labels that begin with the query come first. */
export function filterEntries(entries: readonly PaletteEntry[], query: string): PaletteEntry[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [...entries];
  const scored: { e: PaletteEntry; score: number; i: number }[] = [];
  entries.forEach((e, i) => {
    const label = e.label.toLowerCase();
    const hint = e.hint.toLowerCase();
    const labelWords = label.split(/[^\p{L}\p{N}]+/u);
    let score = 0;
    for (const w of words) {
      if (label.startsWith(w)) score += 3;
      else if (labelWords.some((lw) => lw.startsWith(w))) score += 2;
      else if (hint.includes(w)) score += 1;
      else return;
    }
    scored.push({ e, score, i });
  });
  return scored.sort((a, b) => b.score - a.score || a.i - b.i).map((x) => x.e);
}
