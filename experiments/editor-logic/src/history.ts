// TE-01 part 2: command history per ARC-05 (named commands, Immer patches, 1.5 s merge, depth 100).
import { applyPatches, enablePatches, produceWithPatches, type Draft, type Patch } from "immer";

enablePatches();
export const HISTORY_LIMIT = 100;
export const MERGE_MS = 1500;

type Entry = { id: number; label: string; patches: Patch[]; inverse: Patch[]; at: number };

export class History<T extends object> {
  undoStack: Entry[] = [];
  redoStack: Entry[] = [];
  private nextId = 1;
  constructor(public doc: T, private now: () => number = () => Date.now()) {}

  /**
   * Applies fn as one named command. Returns false, and records nothing, when fn changes nothing.
   * With merge, a command with the same label as the newest entry, within MERGE_MS of it, joins that entry.
   */
  commit(label: string, fn: (d: Draft<T>) => void, opts: { merge?: boolean } = {}): boolean {
    const [next, patches, inverse] = produceWithPatches(this.doc, fn);
    if (patches.length === 0) return false;
    const t = this.now(), last = this.undoStack.at(-1);
    if (opts.merge && last && last.label === label && t - last.at < MERGE_MS) {
      last.patches = [...last.patches, ...patches];
      last.inverse = [...inverse, ...last.inverse];
      last.at = t;
    } else {
      this.undoStack.push({ id: this.nextId++, label, patches, inverse, at: t });
      if (this.undoStack.length > HISTORY_LIMIT) this.undoStack.shift();
    }
    this.doc = next;
    this.redoStack = [];
    return true;
  }

  /** ID of the newest entry: what a toast shown now would announce (a merged edit keeps its entry's ID). */
  get latestId(): number | null { return this.undoStack.at(-1)?.id ?? null; }

  /** A toast's Undo (DECISION_LOG:135): reverts entry id only while it is the newest; otherwise changes nothing. */
  undoIf(id: number): boolean {
    if (this.latestId !== id) return false;
    this.undo();
    return true;
  }

  undo(): string | null {
    const e = this.undoStack.pop();
    if (!e) return null;
    this.doc = applyPatches(this.doc, e.inverse) as T;
    this.redoStack.push(e);
    return e.label;
  }

  redo(): string | null {
    const e = this.redoStack.pop();
    if (!e) return null;
    this.doc = applyPatches(this.doc, e.patches) as T;
    this.undoStack.push(e);
    return e.label;
  }
}
