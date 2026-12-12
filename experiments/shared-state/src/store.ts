// TE-02 experimental store: Zustand (vanilla) + Immer patches for undo. One source of truth for the project.
import { createStore } from "zustand/vanilla";
import { produceWithPatches, applyPatches, enablePatches, type Patch } from "immer";
import type { Project, Layer } from "./schema.ts";

enablePatches();
export const HISTORY_LIMIT = 100; // DD-13 default

type Entry = { label: string; patches: Patch[]; inverse: Patch[] };
export type Ui = { selectedLayerIds: string[]; playheadTick: number; inTick: number; outTick: number; screen: string };
export type State = { project: Project; ui: Ui; undoStack: Entry[]; redoStack: Entry[]; jobs: Record<string, number>; revision: number };

export type Command =
  | { op: "move_layer"; layerId: string; x: number; y: number }
  | { op: "set_opacity"; layerId: string; value: number }
  | { op: "rotate_layer"; layerId: string; degrees: number }
  | { op: "scale_layer"; layerId: string; scale: number };

export function createEditor(initial: Project) {
  const store = createStore<State>(() => ({
    project: initial,
    ui: { selectedLayerIds: [], playheadTick: 0, inTick: 0, outTick: initial.durationTicks, screen: "workspace" },
    undoStack: [], redoStack: [], jobs: {}, revision: 0,
  }));
  const get = store.getState;

  function transact(label: string, fn: (draft: Project) => void): boolean {
    const [next, patches, inverse] = produceWithPatches(get().project, fn);
    if (patches.length === 0) return false;
    const undoStack = [...get().undoStack, { label, patches, inverse }];
    if (undoStack.length > HISTORY_LIMIT) undoStack.shift();
    store.setState({ project: next, undoStack, redoStack: [], revision: get().revision + 1 });
    return true;
  }
  const undo = () => {
    const e = get().undoStack.at(-1); if (!e) return false;
    store.setState({ project: applyPatches(get().project, e.inverse), undoStack: get().undoStack.slice(0, -1), redoStack: [...get().redoStack, e], revision: get().revision + 1 });
    return true;
  };
  const redo = () => {
    const e = get().redoStack.at(-1); if (!e) return false;
    store.setState({ project: applyPatches(get().project, e.patches), redoStack: get().redoStack.slice(0, -1), undoStack: [...get().undoStack, e], revision: get().revision + 1 });
    return true;
  };

  const setLayerProp = (id: string, prop: keyof Layer["props"], value: number) => {
    const l = get().project.layers[id];
    if (!l || l.locked) return false; // locked layers refuse edits
    if (!Number.isFinite(value) || (prop === "opacity" && (value < 0 || value > 1))) return false;
    return transact(`set ${prop}`, (d) => { d.layers[id].props[prop] = value; });
  };
  const setVisible = (id: string, v: boolean) => transact("visibility", (d) => { if (d.layers[id]) d.layers[id].visible = v; });
  const setLocked = (id: string, v: boolean) => transact("lock", (d) => { if (d.layers[id]) d.layers[id].locked = v; });
  const selectLayers = (ids: string[]) => store.setState({ ui: { ...get().ui, selectedLayerIds: ids.filter((i) => get().project.layers[i]) } });
  const setPlayhead = (tick: number) => store.setState({ ui: { ...get().ui, playheadTick: Math.min(Math.max(0, Math.round(tick)), get().project.durationTicks) } });
  const setRange = (inT: number, outT: number) => {
    if (!(inT < outT)) return false;
    store.setState({ ui: { ...get().ui, inTick: Math.max(0, inT), outTick: Math.min(get().project.durationTicks, outT) } }); return true;
  };
  const navigate = (screen: string) => store.setState({ ui: { ...get().ui, screen } });
  const reportJob = (kind: string, progress: number) => store.setState({ jobs: { ...get().jobs, [kind]: progress } }); // not undoable

  const deleteAsset = (assetId: string) => transact("delete asset", (d) => {
    delete d.assets[assetId];
    for (const l of Object.values(d.layers)) if (l.assetId === assetId) { delete d.layers[l.id]; d.layerOrder = d.layerOrder.filter((i) => i !== l.id); }
    for (const c of Object.values(d.clips)) if (c.assetId === assetId || !d.layers[c.layerId]) delete d.clips[c.id];
  });

  /** Validate every command first; apply all as ONE undo step, or none. */
  function applyPlan(commands: Command[]): { ok: true } | { ok: false; errors: string[] } {
    const p = get().project, errors: string[] = [];
    commands.forEach((c, i) => {
      const l = p.layers[(c as { layerId: string }).layerId];
      if (!l) errors.push(`#${i} unknown layer`); else if (l.locked) errors.push(`#${i} layer locked`);
      if (c.op === "move_layer" && !(Number.isFinite(c.x) && Number.isFinite(c.y))) errors.push(`#${i} bad position`);
      if (c.op === "set_opacity" && !(c.value >= 0 && c.value <= 1)) errors.push(`#${i} opacity out of range`);
      if (c.op === "rotate_layer" && !Number.isFinite(c.degrees)) errors.push(`#${i} bad rotation`);
      if (c.op === "scale_layer" && !(c.scale > 0 && Number.isFinite(c.scale))) errors.push(`#${i} bad scale`);
      if (!["move_layer", "set_opacity", "rotate_layer", "scale_layer"].includes(c.op)) errors.push(`#${i} unknown command`);
    });
    if (errors.length) return { ok: false, errors };
    transact(`AI plan (${commands.length} commands)`, (d) => {
      for (const c of commands) {
        const pr = d.layers[c.layerId].props;
        if (c.op === "move_layer") { pr.x = c.x; pr.y = c.y; }
        else if (c.op === "set_opacity") pr.opacity = c.value;
        else if (c.op === "rotate_layer") pr.rotation = c.degrees;
        else pr.scaleX = pr.scaleY = c.scale;
      }
    });
    return { ok: true };
  }

  return { store, transact, undo, redo, setLayerProp, setVisible, setLocked, selectLayers, setPlayhead, setRange, navigate, reportJob, deleteAsset, applyPlan };
}
export type Editor = ReturnType<typeof createEditor>;

// Six "screens" as selector-derived views of the same store (no copies of project data).
export const views = {
  workspace: (s: State) => ({ id: s.project.id, name: s.project.name, screen: s.ui.screen }),
  layerPanel: (s: State) => s.project.layerOrder.map((id) => { const l = s.project.layers[id]; return { id, name: l.name, visible: l.visible, locked: l.locked, selected: s.ui.selectedLayerIds.includes(id) }; }),
  sceneEditor: (s: State) => s.project.layerOrder.filter((id) => s.project.layers[id].visible).map((id) => ({ id, ...s.project.layers[id].props, selected: s.ui.selectedLayerIds.includes(id) })),
  timeline: (s: State) => ({ playhead: s.ui.playheadTick, inTick: s.ui.inTick, outTick: s.ui.outTick, clips: Object.keys(s.project.clips).length }),
  preview: (s: State) => ({ playhead: s.ui.playheadTick, visible: s.project.layerOrder.filter((id) => s.project.layers[id].visible), props: s.project.layerOrder.filter((id) => s.project.layers[id].visible).map((id) => s.project.layers[id].props) }),
  exportPanel: (s: State) => ({ id: s.project.id, name: s.project.name, fps: s.project.fps, inTick: s.ui.inTick, outTick: s.ui.outTick }),
} as const;
