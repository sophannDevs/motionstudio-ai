import { describe, it, expect } from "vitest";
import { createEditor, views, HISTORY_LIMIT, type State } from "../src/store.ts";
import { makeProject } from "../src/fixture.ts";
import { ProjectSchema } from "../src/schema.ts";

const snap = (x: unknown) => JSON.stringify(x);

describe("schema", () => {
  it("generated fixtures validate at 1x and 10x", () => {
    expect(ProjectSchema.safeParse(makeProject(1)).success).toBe(true);
    expect(ProjectSchema.safeParse(makeProject(10)).success).toBe(true);
  });
  it("counts match the demo shape (13 layers, 59 clips) and 10x", () => {
    const p1 = makeProject(1), p10 = makeProject(10);
    expect([Object.keys(p1.layers).length, Object.keys(p1.clips).length]).toEqual([13, 59]);
    expect([Object.keys(p10.layers).length, Object.keys(p10.clips).length]).toEqual([130, 590]);
  });
  it.each([
    ["bad uuid", (p: any) => { p.id = "nope"; }],
    ["dangling layerOrder", (p: any) => { p.layerOrder.push("ghost"); }],
    ["duplicate layerOrder", (p: any) => { p.layerOrder.push(p.layerOrder[0]); }],
    ["layer missing from order", (p: any) => { p.layerOrder.pop(); }],
    ["clip to missing layer", (p: any) => { p.clips.c0.layerId = "ghost"; }],
    ["layer to missing asset", (p: any) => { p.layers.l0.assetId = "ghost"; }],
    ["NaN prop", (p: any) => { p.layers.l0.props.x = NaN; }],
    ["opacity 2", (p: any) => { p.layers.l0.props.opacity = 2; }],
    ["fractional tick", (p: any) => { p.clips.c0.startTick = 1.5; }],
    ["clip ends before start", (p: any) => { p.clips.c0.endTick = 0; p.clips.c0.startTick = 5; }],
    ["unknown field", (p: any) => { p.extra = 1; }],
    ["key/id mismatch", (p: any) => { p.layers.l0.id = "other"; }],
  ])("rejects %s", (_n, mutate) => {
    const p = structuredClone(makeProject(1)); mutate(p);
    expect(ProjectSchema.safeParse(p).success).toBe(false);
  });
});

describe("editing and history", () => {
  it("edit, undo, redo restore exact documents", () => {
    const e = createEditor(makeProject(1));
    const s0 = snap(e.store.getState().project);
    expect(e.setLayerProp("l0", "x", 321)).toBe(true);
    const s1 = snap(e.store.getState().project);
    expect(s1).not.toBe(s0);
    e.undo(); expect(snap(e.store.getState().project)).toBe(s0);
    e.redo(); expect(snap(e.store.getState().project)).toBe(s1);
    expect(e.undo() && e.undo()).toBe(false); // second undo: nothing left
  });
  it("a new edit clears redo", () => {
    const e = createEditor(makeProject(1));
    e.setLayerProp("l0", "x", 1); e.undo(); e.setLayerProp("l0", "y", 2);
    expect(e.store.getState().redoStack.length).toBe(0);
  });
  it("history is capped at the default depth", () => {
    const e = createEditor(makeProject(1));
    for (let i = 0; i < HISTORY_LIMIT + 25; i++) e.setLayerProp("l0", "x", i + 1000);
    expect(e.store.getState().undoStack.length).toBe(HISTORY_LIMIT);
  });
  it("invalid and locked edits change nothing and add no history", () => {
    const e = createEditor(makeProject(1));
    const s0 = snap(e.store.getState().project);
    expect(e.setLayerProp("l0", "opacity", 3)).toBe(false);
    expect(e.setLayerProp("l0", "x", NaN)).toBe(false);
    expect(e.setLayerProp("ghost", "x", 1)).toBe(false);
    e.setLocked("l1", true);
    expect(e.setLayerProp("l1", "x", 5)).toBe(false);
    expect(e.store.getState().undoStack.length).toBe(1); // only the lock toggle
    e.undo();
    expect(snap(e.store.getState().project)).toBe(s0);
  });
  it("an edit that changes nothing is not recorded", () => {
    const e = createEditor(makeProject(1));
    const x = e.store.getState().project.layers.l0.props.x;
    expect(e.setLayerProp("l0", "x", x)).toBe(false);
  });
  it("previous states are not mutated and untouched layers keep identity", () => {
    const e = createEditor(makeProject(1));
    const before = e.store.getState().project;
    const frozen = snap(before);
    e.setLayerProp("l0", "x", 999);
    const after = e.store.getState().project;
    expect(snap(before)).toBe(frozen);
    expect(after.layers.l1).toBe(before.layers.l1);
    expect(after.layers.l0).not.toBe(before.layers.l0);
    expect(after.clips).toBe(before.clips);
  });
  it("selection ignores unknown layers; playhead and range are clamped", () => {
    const e = createEditor(makeProject(1));
    e.selectLayers(["l2", "ghost"]);
    expect(e.store.getState().ui.selectedLayerIds).toEqual(["l2"]);
    e.setPlayhead(-5); expect(e.store.getState().ui.playheadTick).toBe(0);
    e.setPlayhead(1e18); expect(e.store.getState().ui.playheadTick).toBe(e.store.getState().project.durationTicks);
    expect(e.setRange(10, 5)).toBe(false);
    expect(e.setRange(100, 200)).toBe(true);
  });
});

describe("shared views (one source of truth)", () => {
  function watch(e: ReturnType<typeof createEditor>) {
    const calls: Record<string, number> = {};
    const last: Record<string, string> = {};
    for (const [name, sel] of Object.entries(views)) {
      calls[name] = 0; last[name] = snap(sel(e.store.getState()));
      e.store.subscribe((s: State) => { const v = snap((sel as (s: State) => unknown)(s)); if (v !== last[name]) { last[name] = v; calls[name]++; } });
    }
    return calls;
  }
  it("a property edit reaches Scene editor and Preview only; others are not notified", () => {
    const e = createEditor(makeProject(1)); const c = watch(e);
    e.setLayerProp("l3", "x", 777);
    expect(c).toMatchObject({ sceneEditor: 1, preview: 1, layerPanel: 0, timeline: 0, workspace: 0, exportPanel: 0 });
    expect(views.sceneEditor(e.store.getState()).find((r) => r.id === "l3")!.x).toBe(777);
    expect(views.preview(e.store.getState()).props[3].x).toBe(777);
  });
  it("hiding a layer updates Layer panel, Scene editor and Preview consistently", () => {
    const e = createEditor(makeProject(1)); const c = watch(e);
    e.setVisible("l4", false);
    const s = e.store.getState();
    expect(c).toMatchObject({ layerPanel: 1, sceneEditor: 1, preview: 1, timeline: 0 });
    expect(views.layerPanel(s).find((r) => r.id === "l4")!.visible).toBe(false);
    expect(views.sceneEditor(s).map((r) => r.id)).not.toContain("l4");
    expect(views.preview(s).visible).not.toContain("l4");
  });
  it("playhead moves Timeline and Preview; range moves Timeline and Export panel", () => {
    const e = createEditor(makeProject(1)); const c = watch(e);
    e.setPlayhead(5 * 705_600_000);
    expect(c).toMatchObject({ timeline: 1, preview: 1, exportPanel: 0, layerPanel: 0 });
    e.setRange(100, 900);
    expect(c.exportPanel).toBe(1);
    const s = e.store.getState();
    expect(views.timeline(s).inTick).toBe(views.exportPanel(s).inTick);
  });
  it("navigation keeps the same project identity in every view", () => {
    const e = createEditor(makeProject(1));
    e.navigate("export");
    const s = e.store.getState();
    expect(views.workspace(s).id).toBe(views.exportPanel(s).id);
    expect(views.workspace(s).screen).toBe("export");
  });
  it("job progress does not notify project views", () => {
    const e = createEditor(makeProject(1)); const c = watch(e);
    for (let i = 0; i < 20; i++) e.reportJob("tts", i / 20);
    expect(Object.values(c).every((n) => n === 0)).toBe(true);
    expect(e.store.getState().undoStack.length).toBe(0);
  });
});

describe("transactions", () => {
  it("a valid AI plan is one undo step", () => {
    const e = createEditor(makeProject(1)); const s0 = snap(e.store.getState().project);
    const r = e.applyPlan([{ op: "move_layer", layerId: "l0", x: 10, y: 20 }, { op: "set_opacity", layerId: "l1", value: 0.5 }, { op: "rotate_layer", layerId: "l2", degrees: 45 }, { op: "scale_layer", layerId: "l3", scale: 2 }]);
    expect(r).toEqual({ ok: true });
    expect(e.store.getState().undoStack.length).toBe(1);
    e.undo(); expect(snap(e.store.getState().project)).toBe(s0);
  });
  it("a plan with one invalid command changes nothing (atomic) and records no history", () => {
    const e = createEditor(makeProject(1)); const s0 = snap(e.store.getState().project);
    const r = e.applyPlan([{ op: "move_layer", layerId: "l0", x: 10, y: 20 }, { op: "set_opacity", layerId: "ghost", value: 0.5 }, { op: "set_opacity", layerId: "l1", value: 9 }, { op: "run_shell", layerId: "l1" } as any]);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors.length).toBe(3);
    expect(snap(e.store.getState().project)).toBe(s0);
    expect(e.store.getState().undoStack.length).toBe(0);
  });
  it("a plan touching a locked layer is rejected whole", () => {
    const e = createEditor(makeProject(1)); e.setLocked("l1", true);
    const r = e.applyPlan([{ op: "move_layer", layerId: "l0", x: 1, y: 1 }, { op: "move_layer", layerId: "l1", x: 1, y: 1 }]);
    expect(r.ok).toBe(false);
    expect(e.store.getState().project.layers.l0.props.x).not.toBe(1);
  });
  it("delete asset removes its layers and clips; one undo restores exactly", () => {
    // Deep equality, not JSON text: Immer re-adds deleted map entries at the end, so key ORDER differs after undo.
    // Order that matters is carried by layerOrder, which is restored exactly (checked below).
    const e = createEditor(makeProject(1)); const s0 = structuredClone(e.store.getState().project);
    expect(e.deleteAsset("a0")).toBe(true);
    const p = e.store.getState().project;
    expect(p.assets.a0).toBeUndefined();
    expect(Object.values(p.layers).some((l) => l.assetId === "a0")).toBe(false);
    expect(ProjectSchema.safeParse(p).success).toBe(true); // no dangling references remain
    e.undo();
    expect(e.store.getState().project).toEqual(s0);
    expect(e.store.getState().project.layerOrder).toEqual(s0.layerOrder);
    expect(ProjectSchema.safeParse(e.store.getState().project).success).toBe(true);
  });
});
