// Selection scopes (DEV-058; DEC-049; PROJECT_SCHEMA §7.24 selectionBefore and selectionAfter; REQ-06 AC4).
// Selection is view state (ARC-06), kept by each screen, not in the document. A screen registers a scope while it
// is shown; each history entry keeps a snapshot of every registered scope, so undo and redo can restore it.
// A scope that is not registered when a snapshot is restored is skipped: that screen is not shown.

export interface SelectionScope {
  /** The current selection, as plain data. */
  capture: () => unknown;
  /** Selects again what `capture` returned. */
  restore: (snapshot: unknown) => void;
}

export type SelectionSnapshot = Readonly<Record<string, unknown>>;

const scopes = new Map<string, SelectionScope>();

/** Registers a scope under a name, replacing an earlier one; returns the function that removes it. */
export function registerSelectionScope(name: string, scope: SelectionScope): () => void {
  scopes.set(name, scope);
  return () => {
    if (scopes.get(name) === scope) scopes.delete(name);
  };
}

export function captureSelection(): SelectionSnapshot {
  const out: Record<string, unknown> = {};
  for (const [name, s] of scopes) out[name] = s.capture();
  return out;
}

export function restoreSelection(snapshot: SelectionSnapshot | undefined): void {
  if (!snapshot) return;
  for (const [name, value] of Object.entries(snapshot)) scopes.get(name)?.restore(value);
}
