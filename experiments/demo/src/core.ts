// Stage G build side (Node, bundled by vite.core.config.ts): one document through create -> commands -> fixture plan
// -> edit/undo/redo -> save -> reopen. Uses the experiments' modules unchanged.
import { randomUUID } from "node:crypto";
import { cp, readFile, rm } from "node:fs/promises";
import path from "node:path";
import { isDeepStrictEqual } from "node:util";
import { evaluate } from "../../animation-engine/src/evaluate.ts";
import { History } from "../../editor-logic/src/history.ts";
import { validate } from "../../local-llm/src/plan.ts";
import type { Project as PlannerProject, Request } from "../../local-llm/src/fixture.ts";
import { writeFileAtomic } from "../../project-persistence/src/atomic.ts";
import { FileSchema, type ProjectFile } from "../../project-persistence/src/format.ts";
import { createProjectFolder, importAsset, openProject, saveProject } from "../../project-persistence/src/projectio.ts";
import { DURATION, ExtSchema, FPS, MOUTHS, RHUBARB_TO_DESIGN, TPS, mouthAt, sec, toEvalDoc, type DemoDoc, type Ext } from "./doc.ts";

const k = (s: number, value: number, ease: "linear" | "in" | "out" | "inOut" | "hold" = "linear") => ({ t: sec(s), value, ease });
const props = (x: number, y: number, opacity = 1) => ({ x, y, rotation: 0, scaleX: 1, scaleY: 1, opacity });
const EXT_FILE = "demo-extensions.json";

/** Sample count and rate of a PCM WAV (the TE-05 takes), from its RIFF chunks. */
export async function wavInfo(file: string) {
  const b = await readFile(file);
  let pos = 12, rate = 0, block = 0, data = 0;
  while (pos + 8 <= b.length) {
    const id = b.toString("ascii", pos, pos + 4), n = b.readUInt32LE(pos + 4);
    if (id === "fmt ") { rate = b.readUInt32LE(pos + 12); block = b.readUInt16LE(pos + 20); }
    if (id === "data") { data = n; break; }
    pos += 8 + n + (n & 1);
  }
  return { rate, samples: data / block };
}

export type Inputs = { parent: string; appData: string; fixtures: string; mouths: string; voice: [string, string]; cues: [string, string] };

export async function buildDemo(inp: Inputs) {
  const R: Record<string, unknown> = {};
  const t0 = performance.now();
  // ---- create and import (TE-10) ----
  const dir = await createProjectFolder(inp.parent, "MotionStudio AI Technical Demo");
  const images: [string, string][] = [["bg", "bg.png"], ["alex", "alex.png"], ["mia", "mia.png"]].map(([id, f]) => [id, path.join(inp.fixtures, f)]);
  for (const m of MOUTHS) images.push([`mouth-${m}`, path.join(inp.mouths, `mouth-${m}.png`)]);
  const assetFiles: ProjectFile["assetFiles"] = {};
  for (const [id, src] of images) assetFiles[id] = await importAsset(dir, id, src, "images");
  assetFiles["voice-alex"] = await importAsset(dir, "voice-alex", inp.voice[0], "audio");
  assetFiles["voice-mia"] = await importAsset(dir, "voice-mia", inp.voice[1], "audio");
  R.imported = Object.fromEntries(Object.entries(assetFiles).map(([id, f]) => [id, { path: f.path, bytes: f.size, sha256: f.sha256 }]));

  const empty: DemoDoc = {
    file: { format: "motionstudio.project", schemaVersion: 1, revision: 0, animation: {}, assetFiles: {},
      project: { id: randomUUID(), name: "MotionStudio AI Technical Demo", schemaVersion: 1, fps: FPS, durationTicks: DURATION, layers: {}, layerOrder: [], clips: {}, assets: {} } },
    ext: { format: "motionstudio.demo-extensions", version: 1, camera: {}, rig: {}, mouth: {}, audio: {} },
  };
  const h = new History<DemoDoc>(empty);
  const full = (layerId: string, assetId: string | null) => ({ id: `clip-${layerId}`, layerId, assetId, startTick: 0, endTick: DURATION });

  // ---- commands (TE-01 History; each is one named undo step) ----
  h.commit("Import assets", (d) => {
    for (const [id] of images) d.file.project.assets[id] = { id, name: id, kind: "image" };
    for (const id of ["voice-alex", "voice-mia"]) d.file.project.assets[id] = { id, name: id, kind: "audio" };
    d.file.assetFiles = assetFiles;
  });
  const addImage = (d: any, id: string, name: string, assetId: string, pr: ReturnType<typeof props>, rig?: Ext["rig"][string]) => {
    d.file.project.layers[id] = { id, name, kind: "image", assetId, visible: true, locked: false, props: pr };
    d.file.project.layerOrder.push(id); d.file.project.clips[`clip-${id}`] = full(id, assetId);
    if (rig) d.ext.rig[id] = rig;
  };
  h.commit("Add background", (d) => addImage(d, "bg", "Background", "bg", props(0, 0)));
  h.commit("Add character Mia", (d) => { addImage(d, "mia", "Mia", "mia", props(1570, 720, 0), { anchorX: 150, anchorY: 250 }); addImage(d, "miaMouth", "Mia mouth", "mouth-rest", props(150, 135), { parentId: "mia", anchorX: 30, anchorY: 15 }); });
  h.commit("Add character Alex", (d) => { addImage(d, "alex", "Alex", "alex", props(350, 720, 0), { anchorX: 150, anchorY: 250 }); addImage(d, "alexMouth", "Alex mouth", "mouth-rest", props(150, 135), { parentId: "alex", anchorX: 30, anchorY: 15 }); });
  h.commit("Alex appears", (d) => { d.file.animation.alex = { opacity: [k(0, 0), k(0.5, 1, "hold")] }; });
  h.commit("Mia appears", (d) => { d.file.animation.mia = { opacity: [k(1, 0), k(1.5, 1, "hold")] }; });
  h.commit("Camera move", (d) => { d.ext.camera = { zoom: [k(3, 1, "inOut"), k(14, 1.2, "hold")], x: [k(3, 0, "inOut"), k(14, 40, "hold")] }; });
  const takes: { id: string; layer: string; asset: string; start: number; mouthLayer: string; cues: string; pan: number }[] = [
    { id: "alex", layer: "voiceAlex", asset: "voice-alex", start: sec(4.5), mouthLayer: "alexMouth", cues: inp.cues[0], pan: -0.3 },
    { id: "mia", layer: "voiceMia", asset: "voice-mia", start: sec(8.5), mouthLayer: "miaMouth", cues: inp.cues[1], pan: 0.3 },
  ];
  const clipTicks: Record<string, [number, number]> = {};
  for (const [i, tk] of takes.entries()) {
    const w = await wavInfo(inp.voice[i]);
    if (TPS % w.rate !== 0) throw new Error(`sample rate ${w.rate} does not divide the tick rate`);
    const end = tk.start + w.samples * (TPS / w.rate); // exact: 14,700 ticks per sample at 48 kHz
    clipTicks[tk.layer] = [tk.start, end];
    h.commit(`Add dialogue ${tk.id}`, (d) => {
      d.file.project.layers[tk.layer] = { id: tk.layer, name: `Voice ${tk.id}`, kind: "audio", assetId: tk.asset, visible: true, locked: false, props: props(0, 0) };
      d.file.project.layerOrder.push(tk.layer);
      d.file.project.clips[`clip-${tk.layer}`] = { id: `clip-${tk.layer}`, layerId: tk.layer, assetId: tk.asset, startTick: tk.start, endTick: end };
      d.ext.audio[tk.layer] = { gainDb: 0, pan: tk.pan };
    });
  }
  // ---- lip sync (optional part): TE-13 cues, 9 -> 7, as hold keys; soundFile is discarded ----
  const cueLists: Record<string, { start: number; end: number; shape: string }[]> = {};
  for (const tk of takes) {
    const raw = JSON.parse(await readFile(tk.cues, "utf8"));
    const cues = raw.mouthCues.map((c: any) => ({ start: tk.start + Math.round(c.start * TPS), end: tk.start + Math.round(c.end * TPS), shape: RHUBARB_TO_DESIGN[c.value] }));
    cueLists[tk.mouthLayer] = cues;
    h.commit(`Lip sync ${tk.id}`, (d) => { d.ext.mouth[tk.mouthLayer] = [...cues.map((c: any) => ({ t: c.start, shape: c.shape })), { t: cues.at(-1).end, shape: "rest" }]; });
  }
  R.commands = h.undoStack.map((e) => e.label);

  // ---- fixture plan through TE-04's validator (labelled: NOT model output) ----
  const planner = (d: DemoDoc): PlannerProject => ({
    fps: FPS, durationTicks: DURATION, scenes: [{ id: "sc1", name: "Demo", start: 0, end: DURATION }],
    layers: [{ id: "cam", name: "Camera", kind: "camera", visible: true, locked: false },
      ...d.file.project.layerOrder.filter((id) => d.file.project.layers[id].kind === "image")
        .map((id) => ({ id, name: d.file.project.layers[id].name, kind: (id === "bg" ? "background" : id.endsWith("Mouth") ? "object" : "character") as any, visible: true, locked: false }))],
    clips: Object.values(d.file.project.clips).map((c) => ({ id: c.id, layerId: c.layerId, start: c.startTick, duration: c.endTick - c.startTick })),
    assets: [],
  });
  const req: Request = { scope: "scene", selection: ["alex"], playhead: sec(2), range: null };
  const fixturePlan = { planVersion: 1, title: "Alex walks to the centre", summary: "FIXTURE written by the runner, not model output (TE-04 failed its gate).",
    steps: [{ kind: "addKeys", layerId: "alex", prop: "x", keys: [k(2, 350, "inOut"), k(4, 820, "hold")] }] };
  const invalidPlan = { planVersion: 1, title: "Invalid on purpose", summary: "unknown layer and an off-grid time",
    steps: [{ kind: "addKeys", layerId: "dragon", prop: "x", keys: [{ t: 123, value: 5, ease: "linear" }] }, { kind: "addKeys", layerId: "alex", prop: "y", keys: [{ t: sec(2) + 7, value: 700, ease: "linear" }] }] };
  const good = validate(JSON.stringify(fixturePlan), req, "ticks", planner(h.doc));
  const before = h.doc;
  const bad = validate(JSON.stringify(invalidPlan), req, "ticks", planner(h.doc));
  R.plan = { fixtureLabel: "fixture, not AI output", fixtureValid: good.valid, fixtureReasons: good.reasons, invalidRefused: !bad.valid, invalidReasons: bad.reasons, documentUnchangedAfterInvalid: h.doc === before && isDeepStrictEqual(h.doc, before) };
  if (!good.valid) throw new Error("fixture plan invalid: " + good.reasons.join("; "));
  const undoBefore = h.undoStack.length;
  h.commit("AI plan (fixture): Alex walks to the centre", (d) => {
    for (const s of good.plan!.steps) if (s.kind === "addKeys") {
      const tr = ((d.file.animation[s.layerId] ??= {}) as any)[s.prop] ?? [];
      const merged = [...tr.filter((x: any) => !s.keys.some((y) => y.t === x.t)), ...s.keys.map((y) => ({ t: y.t, value: y.value as number, ease: y.ease as any }))].sort((a, b) => a.t - b.t);
      (d.file.animation[s.layerId] as any)[s.prop] = merged;
    }
  });
  (R.plan as any).appliedAsOneUndoStep = h.undoStack.length === undoBefore + 1;

  // ---- edit one key, undo, redo (independence check at 5.0 s) ----
  const at5 = (d: DemoDoc) => evaluate(toEvalDoc(d), sec(5));
  const e0 = at5(h.doc);
  h.commit("Move key: Alex x at 4.0 s", (d) => { (d.file.animation.alex as any).x.find((x: any) => x.t === sec(4)).value = 760; });
  const e1 = at5(h.doc);
  const ax = (f: ReturnType<typeof at5>) => f.items.find((i) => i.id === "alex")!.x;
  const others = (f: ReturnType<typeof at5>) => ({ items: f.items.filter((i) => i.id !== "alex" && i.id !== "alexMouth").map((i) => ({ ...i })), cam: f.camera, mouthLocal: f.items.find((i) => i.id === "alexMouth") && { x: f.items.find((i) => i.id === "alexMouth")!.x, y: f.items.find((i) => i.id === "alexMouth")!.y } });
  const xAfterEdit = ax(e1);
  h.undo(); const xUndo = ax(at5(h.doc)); h.redo(); const xRedo = ax(at5(h.doc));
  R.edit = { alexXBefore: ax(e0), alexXAfter: xAfterEdit, othersIdentical: isDeepStrictEqual(others(e0), others(e1)), afterUndo: xUndo, afterRedo: xRedo };

  // ---- save and reopen (TE-10) ----
  const final: DemoDoc = { file: { ...h.doc.file, revision: h.undoStack.length }, ext: h.doc.ext };
  FileSchema.parse(final.file); ExtSchema.parse(final.ext);
  let t = performance.now();
  await saveProject(dir, final.file, inp.appData);
  await writeFileAtomic(path.join(dir, EXT_FILE), JSON.stringify(final.ext), { backup: true });
  const saveMs = performance.now() - t;
  t = performance.now();
  const opened = await openProject(dir, inp.appData);
  if (!opened.ok) throw new Error("reopen failed: " + opened.error);
  const ext = ExtSchema.parse(JSON.parse(await readFile(path.join(dir, EXT_FILE), "utf8")));
  const openMs = performance.now() - t;
  const reopened: DemoDoc = { file: opened.doc, ext };
  R.saveReopen = { saveMs: Math.round(saveMs * 10) / 10, openMs: Math.round(openMs * 10) / 10, deepEqual: isDeepStrictEqual(reopened, final), missingAssets: opened.missingAssets, usedBackup: opened.usedBackup };

  // missing asset: a copy with one WAV deleted must open and report it
  const copy = dir.replace(/\.msproj$/, "-missing.msproj");
  await rm(copy, { recursive: true, force: true }); await cp(dir, copy, { recursive: true });
  await rm(path.join(copy, final.file.assetFiles["voice-mia"].path));
  const m = await openProject(copy, inp.appData);
  R.missingAsset = { opened: m.ok, reported: m.ok ? m.missingAssets : null };
  await rm(copy, { recursive: true, force: true });

  // mouth follows the cues: 10 sampled ticks, against the cue lists directly
  const samples = [sec(4.6), sec(5.2), sec(6.0), sec(7.1), sec(7.9), sec(8.7), sec(9.5), sec(10.4), sec(11.3), sec(12.5)];
  const direct = (layer: string, tick: number) => cueLists[layer]?.find((c) => c.start <= tick && tick < c.end)?.shape ?? "rest";
  R.mouth = samples.map((tk) => ({ t: tk, alex: [mouthAt(reopened, "alexMouth", tk), direct("alexMouth", tk)], mia: [mouthAt(reopened, "miaMouth", tk), direct("miaMouth", tk)] }));
  (R as any).mouthAllEqual = (R.mouth as any[]).every((r) => r.alex[0] === r.alex[1] && r.mia[0] === r.mia[1]);
  R.buildMs = Math.round(performance.now() - t0);
  return { dir, doc: reopened, report: R, clipTicks };
}
