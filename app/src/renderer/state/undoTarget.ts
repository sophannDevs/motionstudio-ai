// Where Undo and Redo go (CHAR-10 AC3, DEV-211). Usually the project's history. A tool that keeps work of its own
// before it is applied, the Cut out tab, takes them over while it is open: the keys and the header's buttons both read
// this, so they can never step back in the project underneath unapplied work.
import { create } from 'zustand';

export interface UndoTarget {
  /** What Undo would undo; null when there is nothing to undo. */
  undoLabel: string | null;
  redoLabel: string | null;
  /** The tool has work on top of the project, so a message's Undo may not change the project under it. */
  holdsWork: boolean;
  undo: () => void;
  redo: () => void;
}
export const useUndoTarget = create<{ target: UndoTarget | null }>()(() => ({ target: null }));

/** Takes Undo and Redo over, or updates what they show; returns the function that gives them back. */
export function takeUndo(target: UndoTarget): () => void {
  useUndoTarget.setState({ target });
  return () => {
    if (useUndoTarget.getState().target === target) useUndoTarget.setState({ target: null });
  };
}
