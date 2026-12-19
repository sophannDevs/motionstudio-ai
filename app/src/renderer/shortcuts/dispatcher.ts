// One shortcut dispatcher for the renderer (DEC-047 items 1, 4 and 5; ARC-26). Screens register handlers for
// action IDs; one window `keydown` listener, in the bubble phase, finds the action bound to the pressed keys in
// the active scopes and runs its handler. Local widget keys (tree navigation, Enter and Esc in fields, dialog,
// menu and tab keys, canvas nudging) stay in their components and run first: a key they default-prevent is
// ignored here.

import { IS_MAC } from './platform';
import {
  SCOPE_PARENT,
  SHORTCUT_ACTIONS,
  bindingSpoken,
  bindingText,
  chordFromKey,
  effectiveBindings,
  formatBinding,
  type Binding,
  type EffectiveBindings,
  type ShortcutActionDef,
  type ShortcutOverridesOf,
  type ShortcutScope,
} from '../../shared/shortcuts';

/** Runs an action. Returning false passes the key on: it is not default-prevented, and an older handler may run. */
export type ShortcutHandler = (e: KeyboardEvent) => boolean | void;

export interface ShortcutDispatcher<Id extends string> {
  /** Adds a handler; the newest handler of an action runs first. Returns the function that removes it. */
  register(actionId: Id, handler: ShortcutHandler): () => void;
  /** Applies the user's overrides (DEC-023: overrides only; an empty list unbinds). */
  setOverrides(overrides: ShortcutOverridesOf<Id>): void;
  bindings(): EffectiveBindings<Id>;
  /** The key text of an action's first binding, for example "Ctrl+B"; '' when it has none. */
  keyText(actionId: Id): string;
  /** The accessible name of that binding (DD-26); '' when it has none. */
  spokenKeys(actionId: Id): string;
  /** Calls the listener after every change of the bindings (for tooltips); returns the function that stops it. */
  subscribe(listener: () => void): () => void;
  /** Changes each time the bindings change, for `useSyncExternalStore`. */
  version(): number;
  /** True while a screen has a handler for the action, that is, the action works here (REQ-04 AC1). */
  has(actionId: Id): boolean;
  /** Runs an action without a key press, for the command palette. `target` stands in for the event's target. */
  run(actionId: Id, target: Element | null): boolean;
  /** Handles one key event; true when an action ran (the event is then default-prevented). */
  handle(e: KeyboardEvent): boolean;
  /** Listens on a window in the bubble phase; returns the function that stops listening. */
  attach(target: Window): () => void;
}

/** An open modal dialog suspends every other scope (DEC-047 item 4). `Dialog` marks its element aria-modal. */
const MODAL = 'dialog[open][aria-modal="true"], [role="dialog"][aria-modal="true"]';

function depth(scope: ShortcutScope): number {
  let n = 0;
  for (let s = SCOPE_PARENT[scope]; s !== null; s = SCOPE_PARENT[s]) n++;
  return n;
}

/** Canvas, timeline and layers apply only while focus is inside an element marked `data-shortcut-scope`. */
const needsFocus = (scope: ShortcutScope): boolean => {
  const parent = SCOPE_PARENT[scope];
  return parent !== null && parent !== 'global';
};

/** The same test the editor has used since M2 (INTERACTION_SPEC §9): fields, selects and editable content. */
export function isTypingTarget(t: Element | null): boolean {
  if (!(t instanceof HTMLElement)) return false;
  if (['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName)) return true;
  return t.isContentEditable || t.closest('[contenteditable]:not([contenteditable="false"])') !== null;
}

function focusScopes(t: Element | null): Set<string> {
  const out = new Set<string>();
  for (let el = t?.closest('[data-shortcut-scope]') ?? null; el; el = el.parentElement?.closest('[data-shortcut-scope]') ?? null) {
    const s = el.getAttribute('data-shortcut-scope');
    if (s) out.add(s);
  }
  return out;
}

export function createShortcutDispatcher<Id extends string>(actions: Readonly<Record<Id, ShortcutActionDef>>): ShortcutDispatcher<Id> {
  const handlers = new Map<Id, ShortcutHandler[]>();
  const listeners = new Set<() => void>();
  let version = 0;
  const attached = new Map<Window, { count: number; listener: (e: KeyboardEvent) => void }>();
  let bindings = effectiveBindings(actions, {});
  let index = new Map<Binding, Id[]>();

  const reindex = () => {
    index = new Map();
    for (const id of Object.keys(actions) as Id[]) {
      for (const b of bindings[id]) index.set(b, [...(index.get(b) ?? []), id]);
    }
  };
  reindex();

  const api: ShortcutDispatcher<Id> = {
    register(actionId, handler) {
      handlers.set(actionId, [...(handlers.get(actionId) ?? []), handler]);
      return () => {
        const left = (handlers.get(actionId) ?? []).filter((h) => h !== handler);
        if (left.length > 0) handlers.set(actionId, left);
        else handlers.delete(actionId);
      };
    },
    setOverrides(overrides) {
      bindings = effectiveBindings(actions, overrides);
      reindex();
      version++;
      listeners.forEach((l) => l());
    },
    bindings: () => bindings,
    keyText: (actionId) => bindingText(bindings[actionId][0] ?? ''),
    spokenKeys: (actionId) => bindingSpoken(bindings[actionId][0] ?? ''),
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    version: () => version,
    has: (actionId) => (handlers.get(actionId)?.length ?? 0) > 0,
    run(actionId, target) {
      // The same limits as a key press (DEC-047 items 4 and 5): a dialog action is for its own dialog, an open
      // modal suspends every other scope, and a scope that needs focus needs it in `target`.
      const def = actions[actionId];
      const doc = target?.ownerDocument ?? (typeof document === 'undefined' ? null : document);
      if (def.scope === 'dialog' || doc?.querySelector(MODAL) != null) return false;
      if (needsFocus(def.scope) && !focusScopes(target).has(def.scope)) return false;
      const e = new KeyboardEvent('keydown');
      Object.defineProperty(e, 'target', { value: target });
      const stack = handlers.get(actionId) ?? [];
      for (let i = stack.length - 1; i >= 0; i--) if (stack[i]!(e) !== false) return true;
      return false;
    },
    handle(e) {
      if (e.defaultPrevented || e.isComposing || e.key === 'Process') return false;
      const chord = chordFromKey(e, IS_MAC);
      if (!chord) return false;
      const candidates = index.get(formatBinding(chord));
      if (!candidates) return false;
      const target = e.target instanceof Element ? e.target : null;
      const typing = isTypingTarget(target);
      // Typing never triggers a binding without Ctrl or Cmd (REQ-04 AC4).
      if (typing && !chord.mod) return false;
      const doc = target?.ownerDocument ?? (typeof document === 'undefined' ? null : document);
      const modal = doc?.querySelector(MODAL) != null;
      const focus = focusScopes(target);
      const runnable = candidates
        .filter((id) => {
          const def = actions[id];
          if (typing && !def.inInputs) return false;
          if (modal) return def.scope === 'dialog';
          if (def.scope === 'dialog') return false;
          return !needsFocus(def.scope) || focus.has(def.scope);
        })
        .sort((a, b) => depth(actions[b].scope) - depth(actions[a].scope));
      for (const id of runnable) {
        const stack = handlers.get(id) ?? [];
        for (let i = stack.length - 1; i >= 0; i--) {
          if (stack[i]!(e) !== false) {
            e.preventDefault();
            return true;
          }
        }
      }
      return false;
    },
    // Reference-counted per window, so that a screen and the shell can both attach without a key running twice.
    attach(target) {
      let entry = attached.get(target);
      if (!entry) {
        const listener = (e: KeyboardEvent) => void api.handle(e);
        entry = { count: 0, listener };
        attached.set(target, entry);
        target.addEventListener('keydown', listener);
      }
      entry.count++;
      const own = entry;
      let done = false;
      return () => {
        if (done) return;
        done = true;
        if (--own.count > 0) return;
        target.removeEventListener('keydown', own.listener);
        attached.delete(target);
      };
    },
  };
  return api;
}

/** The app's dispatcher, over the registry's action table. Attached to the window when the screens move to it. */
export const shortcuts = createShortcutDispatcher(SHORTCUT_ACTIONS);
