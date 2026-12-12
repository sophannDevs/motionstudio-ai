// The project store (ARC-04, DEV-043): one document, edited only through named commands. Each command
// is an Immer recipe; its patches and inverse patches make undo and redo (PROJECT_SCHEMA §7.24, TIME-05 part).
// The revision counter increases with every change, so Save knows what it wrote.
import { applyPatches, enablePatches, produce, produceWithPatches, type Draft, type Patch } from 'immer';
import { create } from 'zustand';
import type { Asset, OpenedProject, ProjectDocument } from '../../shared/schema';

enablePatches();

/** History depth kept in memory [A]; TIME-05 does not fix a number. */
export const HISTORY_LIMIT = 200;

export interface HistoryEntry {
  label: string;
  patches: Patch[];
  inverse: Patch[];
}

export type SaveState =
  | { kind: 'saved'; at: string | null }
  | { kind: 'unsaved' }
  | { kind: 'saving' }
  | { kind: 'failed'; reason: string };

export type Availability = Record<string, 'ok' | 'missing' | 'changed'>;

export interface ProjectState {
  projectId: string | null;
  session: string | null;
  doc: ProjectDocument | null;
  revision: number;
  savedRevision: number;
  save: SaveState;
  availability: Availability;
  past: HistoryEntry[];
  future: HistoryEntry[];
  /** A recovery snapshot newer than the file was found at open (PROJ-04). */
  recoveryAt: string | null;
  openedFromBackup: boolean;

  load: (p: OpenedProject) => void;
  unload: () => void;
  /** Applies a named command. Returns false when nothing changed. */
  apply: (label: string, recipe: (d: Draft<ProjectDocument>) => void) => boolean;
  undo: () => string | null;
  redo: () => string | null;
  /** Replaces the whole document (recovery restore, Save As): history starts again; the result is unsaved. */
  replaceDocument: (doc: ProjectDocument, revision: number) => void;
  /** Sets modifiedAt and appVersion before a save; not a user edit, so no history and no new revision. */
  stamp: (at: string, appVersion: string) => void;
  setSaving: () => void;
  setSaved: (revision: number, at: string) => void;
  setSaveFailed: (reason: string) => void;
  setAvailability: (changes: Availability) => void;
  clearRecovery: () => void;
}

const EMPTY = {
  projectId: null,
  session: null,
  doc: null,
  revision: 0,
  savedRevision: 0,
  save: { kind: 'saved', at: null } as SaveState,
  availability: {},
  past: [],
  future: [],
  recoveryAt: null,
  openedFromBackup: false,
};

function saveStateAfterEdit(revision: number, savedRevision: number, prev: SaveState): SaveState {
  if (revision === savedRevision) return prev.kind === 'saved' ? prev : { kind: 'saved', at: null };
  return prev.kind === 'saving' ? prev : { kind: 'unsaved' };
}

export const createProjectStore = () =>
  create<ProjectState>()((set, get) => ({
    ...EMPTY,

    load: (p) =>
      set({
        ...EMPTY,
        projectId: p.projectId,
        session: p.session,
        doc: p.document,
        revision: p.revision,
        savedRevision: p.revision,
        save: { kind: 'saved', at: null },
        availability: p.availability,
        recoveryAt: p.recovery?.snapshotAt ?? null,
        openedFromBackup: p.openedFromBackup ?? false,
      }),

    unload: () => set({ ...EMPTY }),

    apply: (label, recipe) => {
      const { doc, revision, past, savedRevision, save } = get();
      if (!doc) return false;
      const [next, patches, inverse] = produceWithPatches(doc, recipe);
      if (patches.length === 0) return false;
      const rev = revision + 1;
      set({
        doc: next,
        revision: rev,
        past: [...past, { label, patches, inverse }].slice(-HISTORY_LIMIT),
        future: [],
        save: saveStateAfterEdit(rev, savedRevision, save),
      });
      return true;
    },

    undo: () => {
      const { doc, past, future, revision, savedRevision, save } = get();
      const entry = past[past.length - 1];
      if (!doc || !entry) return null;
      const rev = revision + 1;
      set({
        doc: applyPatches(doc, entry.inverse),
        past: past.slice(0, -1),
        future: [entry, ...future],
        revision: rev,
        save: saveStateAfterEdit(rev, savedRevision, save),
      });
      return entry.label;
    },

    redo: () => {
      const { doc, past, future, revision, savedRevision, save } = get();
      const entry = future[0];
      if (!doc || !entry) return null;
      const rev = revision + 1;
      set({
        doc: applyPatches(doc, entry.patches),
        past: [...past, entry],
        future: future.slice(1),
        revision: rev,
        save: saveStateAfterEdit(rev, savedRevision, save),
      });
      return entry.label;
    },

    replaceDocument: (doc, revision) =>
      set((s) => ({ doc, revision: Math.max(revision, s.revision) + 1, past: [], future: [], save: { kind: 'unsaved' } })),

    stamp: (at, appVersion) =>
      set((s) =>
        s.doc
          ? {
              doc: produce(s.doc, (d) => {
                d.project.modifiedAt = at;
                d.appVersion = appVersion;
              }),
            }
          : {},
      ),
    setSaving: () => set({ save: { kind: 'saving' } }),
    setSaved: (revision, at) =>
      set((s) => ({ savedRevision: revision, save: s.revision === revision ? { kind: 'saved', at } : { kind: 'unsaved' } })),
    setSaveFailed: (reason) => set({ save: { kind: 'failed', reason } }),
    setAvailability: (changes) => set((s) => ({ availability: { ...s.availability, ...changes } })),
    clearRecovery: () => set({ recoveryAt: null }),
  }));

export const useProjectStore = createProjectStore();

// ---- Document commands (pure recipes) ----

export const commands = {
  addAssets: (assets: Asset[]) => (d: Draft<ProjectDocument>) => {
    for (const a of assets) d.entities.assets[a.id] = a as Draft<Asset>;
  },
  updateAsset: (asset: Asset) => (d: Draft<ProjectDocument>) => {
    d.entities.assets[asset.id] = asset as Draft<Asset>;
  },
  renameAsset: (id: string, name: string) => (d: Draft<ProjectDocument>) => {
    const a = d.entities.assets[id];
    if (a) a.name = name;
  },
  /**
   * Deletes an asset and the uses that cannot exist without it (ASSET-03 AC3). Undo restores both exactly,
   * because the inverse patches hold the removed values.
   */
  deleteAsset: (id: string) => (d: Draft<ProjectDocument>) => {
    delete d.entities.assets[id];
    for (const c of Object.values(d.entities.clips)) if (c.assetId === id) delete c.assetId;
    for (const [cid, c] of Object.entries(d.entities.audioClips)) if (c.source.assetId === id) delete d.entities.audioClips[cid];
  },
};

/** Layers and characters that show an asset: deleting it is refused while they exist (ASSET-03). */
export function assetUses(doc: ProjectDocument, id: string): string[] {
  const uses: string[] = [];
  for (const l of Object.values(doc.entities.layers)) if (l.assetId === id) uses.push(l.name);
  for (const c of Object.values(doc.entities.characters)) {
    if (c.imageAssetId === id) uses.push(c.name);
    for (const p of Object.values(c.rig?.parts ?? {})) if (p.assetId === id) uses.push(`${c.name} · ${p.name}`);
    for (const s of Object.values(c.rig?.swapSets ?? {})) if (s.variants.some((v) => v.assetId === id)) uses.push(`${c.name} · ${s.name}`);
  }
  for (const t of Object.values(doc.entities.takes)) if (t.audioAssetId === id) uses.push(`Voice take ${t.n}`);
  return uses;
}
