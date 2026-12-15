// Rules for rebinding (DEC-047 items 4, 6 and 10; DEC-023 note of 2026-12-15). Main checks saved overrides with
// these functions as well as the interface, so a crafted settings file or IPC call cannot break them.

import { z } from 'zod';
import { SCOPE_PARENT, type ShortcutActionDef, type ShortcutScope } from './actions';
import { BINDING_MAX_CHARS, parseBinding, type Binding } from './binding';

/** At most two bindings per action (security review; IPC_SPEC §7.8). */
export const MAX_BINDINGS_PER_ACTION = 2;

// Reload and developer tools are the accelerators of Electron's reload, forceReload and toggleDevTools menu roles
// (Electron v45.7.0 shell/browser/api/electron_api_menu_roles.cc, read 2026-12-15); Alt+Cmd+I falls under Ctrl+Alt.
// No Electron role binds F5 or F12, so they are not reserved.
const RESERVED: ReadonlySet<Binding> = new Set([
  // reload
  'Mod+KeyR', 'Mod+Shift+KeyR',
  // developer tools
  'Mod+Shift+KeyI',
  // quit and close
  'Mod+KeyQ', 'Mod+KeyW', 'Alt+F4',
  // clipboard, select-all and undo, which text fields need
  'Mod+KeyC', 'Mod+KeyV', 'Mod+KeyX', 'Mod+KeyA', 'Mod+KeyZ', 'Mod+Shift+KeyZ', 'Mod+KeyY',
]);

/**
 * Whether a binding can never be assigned (DD-23): Esc and Tab with any modifier, Electron's reload and developer-tools keys,
 * quit, the clipboard, select-all and undo keys, and any Ctrl+Alt binding (AltGr on many layouts).
 * Fixed actions keep their reserved defaults (Undo, Redo, Clear selection); nothing else may take them.
 */
export function isReservedBinding(binding: Binding): boolean {
  const c = parseBinding(binding);
  if (!c) return false;
  return RESERVED.has(binding) || c.code === 'Escape' || c.code === 'Tab' || (c.mod && c.alt);
}

function isWithin(scope: ShortcutScope, ancestor: ShortcutScope): boolean {
  for (let s = SCOPE_PARENT[scope]; s !== null; s = SCOPE_PARENT[s]) if (s === ancestor) return true;
  return false;
}

/** Two scopes overlap when they are the same or one contains the other (owner, D1). Siblings do not. */
export const scopesOverlap = (a: ShortcutScope, b: ShortcutScope): boolean => a === b || isWithin(a, b) || isWithin(b, a);

export type EffectiveBindings<Id extends string> = Readonly<Record<Id, readonly Binding[]>>;
export type ShortcutOverridesOf<Id extends string> = Partial<Record<Id, readonly Binding[]>>;

/** Defaults with the user's overrides applied. An empty list unbinds an action; fixed actions ignore overrides. */
export function effectiveBindings<Id extends string>(
  actions: Readonly<Record<Id, ShortcutActionDef>>,
  overrides: ShortcutOverridesOf<Id>,
): EffectiveBindings<Id> {
  const out = {} as Record<Id, readonly Binding[]>;
  for (const id of Object.keys(actions) as Id[]) {
    const own = Object.hasOwn(overrides, id) ? overrides[id] : undefined;
    out[id] = actions[id].fixed || own === undefined ? actions[id].defaults : own;
  }
  return out;
}

/** The other actions a binding would collide with if `actionId` took it: same binding, overlapping scope. */
export function conflictsWith<Id extends string>(
  actions: Readonly<Record<Id, ShortcutActionDef>>,
  bindings: EffectiveBindings<Id>,
  actionId: Id,
  binding: Binding,
): Id[] {
  const scope = actions[actionId].scope;
  return (Object.keys(actions) as Id[]).filter(
    (other) => other !== actionId && bindings[other].includes(binding) && scopesOverlap(scope, actions[other].scope),
  );
}

export type ShortcutIssue<Id extends string> =
  | { readonly kind: 'fixed'; readonly actionId: Id }
  | { readonly kind: 'reserved'; readonly actionId: Id; readonly binding: Binding }
  | { readonly kind: 'repeated'; readonly actionId: Id; readonly binding: Binding }
  | { readonly kind: 'conflict'; readonly binding: Binding; readonly actionIds: readonly [Id, Id] };

/**
 * What is wrong with a set of overrides that already passed the schema: an override of a fixed action, a
 * reserved binding, a binding repeated within one action, or a conflict between two actions. Empty when valid.
 */
export function checkOverrides<Id extends string>(
  actions: Readonly<Record<Id, ShortcutActionDef>>,
  overrides: ShortcutOverridesOf<Id>,
): ShortcutIssue<Id>[] {
  const issues: ShortcutIssue<Id>[] = [];
  for (const id of Object.keys(overrides) as Id[]) {
    const list = overrides[id];
    if (list === undefined || !Object.hasOwn(actions, id)) continue;
    if (actions[id].fixed) issues.push({ kind: 'fixed', actionId: id });
    list.forEach((b, i) => {
      if (isReservedBinding(b)) issues.push({ kind: 'reserved', actionId: id, binding: b });
      if (list.indexOf(b) !== i) issues.push({ kind: 'repeated', actionId: id, binding: b });
    });
  }
  const bindings = effectiveBindings(actions, overrides);
  const ids = Object.keys(actions) as Id[];
  ids.forEach((a, i) => {
    for (const b of new Set(bindings[a])) {
      for (const other of ids.slice(i + 1)) {
        if (bindings[other].includes(b) && scopesOverlap(actions[a].scope, actions[other].scope)) {
          issues.push({ kind: 'conflict', binding: b, actionIds: [a, other] });
        }
      }
    }
  });
  return issues;
}

export const BindingSchema = z
  .string()
  .max(BINDING_MAX_CHARS)
  .refine((b) => parseBinding(b) !== null, { message: 'not a shortcut binding' });

/**
 * The saved form: overrides only, action ID → bindings (DATABASE_SCHEMA §5.1). Unknown action IDs are refused.
 * zod drops a `__proto__` key instead of refusing it, so callers run SR-14's forbidden-key check on the raw input
 * first (SECURITY.md §3, M8 note). Run checkOverrides on the result as well.
 */
export function shortcutOverridesSchema<Id extends string>(actionIds: readonly [Id, ...Id[]]) {
  return z.partialRecord(z.enum(actionIds), z.array(BindingSchema).max(MAX_BINDINGS_PER_ACTION));
}
