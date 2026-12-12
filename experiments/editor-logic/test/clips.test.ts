// TE-01 part 3: clip commands, activity rule, toast-bound undo. Thresholds: THRESHOLDS.md, "Part 3".
import { describe, it, expect, afterAll } from "vitest";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { History } from "../src/history.ts";
import { sec, split, ticksPerFrame, type Clip, type EdDoc, type EdLayer } from "../src/timeline.ts";
import { deleteClips, isDrawn, moveClips, paste, trim } from "../src/clips.ts";
import { rate } from "../../animation-engine/src/time.ts";

const out: Record<string, unknown> = {};
afterAll(() => {
  const dir = path.join(import.meta.dirname, "../results");
  mkdirSync(dir, { recursive: true });
  writeFileSync(path.join(dir, "te-01-part3-2026-12-12.json"), JSON.stringify(out, null, 2));
});

const FPS = rate(30), F = ticksPerFrame(FPS);
const layer = (id: string, extra: Partial<EdLayer> = {}): EdLayer => ({ id, name: id, locked: false, audio: false, base: {}, keys: {}, ...extra });
const clip = (id: string, layerId: string, s: number, d: number, extra: Partial<Clip> = {}): Clip =>
  ({ id, layerId, name: id, start: sec(s), duration: sec(d), transition: null, fadeIn: 0, fadeOut: 0, trimIn: 0, ...extra });
function doc(): EdDoc {
  return {
    fps: FPS, durationTicks: sec(60), range: null,
    layers: [layer("alex", { keys: { x: [{ t: sec(5), value: 1, ease: "linear" }, { t: sec(9), value: 9, ease: "linear" }] } }), layer("mia"), layer("vo", { audio: true }), layer("locked", { locked: true })],
    clips: [clip("a1", "alex", 0, 4), clip("a2", "alex", 6, 4), clip("a3", "alex", 12, 4), clip("m1", "mia", 0, 10),
      clip("v1", "vo", 2, 3, { trimIn: sec(1), sourceDuration: sec(5) }), clip("k1", "locked", 0, 5)],
  };
}
const hist = (clock = { t: 0 }) => new History<EdDoc>(doc(), () => clock.t);
const startOf = (h: History<EdDoc>, id: string) => h.doc.clips.find((c) => c.id === id)!.start;

describe("activity rule against the prototype's span test", () => {
  // Clip start and length in seconds, as seeded in the prototype (Main.dc.html:742-754; values only).
  const SEED: Record<string, [number, number][]> = {
    alex: [[0, 12], [12, 12], [24, 6], [30, 20], [50, 10]], mia: [[0, 12], [12, 12], [24, 19], [43, 7], [50, 10]],
    bg: [[0, 24], [24, 26], [50, 10]], obj: [[12, 12], [24, 26], [50, 10]], title: [[0, 6], [24, 12], [52, 8]],
    bubble: [[0, 4], [24, 6], [30, 6], [55, 5]], sfx: [[12, 1], [24.2, 0.8], [36, 0.8], [50, 1]],
  };
  it("rule 2 equals `s ≤ t < s + d` at every frame 0 to 60 s", () => {
    const d: EdDoc = { fps: FPS, durationTicks: sec(60), range: null, layers: Object.keys(SEED).map((id) => layer(id)),
      clips: Object.entries(SEED).flatMap(([ly, cs]) => cs.map(([s, len], i) => clip(`${ly}${i}`, ly, s, len))) };
    let checked = 0; const mismatches: { layer: string; frame: number; engine: boolean; prototypeSpan: boolean }[] = [];
    for (const l of d.layers) for (let f = 0; f <= 1800; f++) {
      const t = f / 30, proto = SEED[l.id]!.some(([s, len]) => t >= s && t < s + len);
      const eng = isDrawn(d, l, f * F); checked++;
      if (eng !== proto) mismatches.push({ layer: l.id, frame: f, engine: eng, prototypeSpan: proto });
    }
    out.activity = { layers: d.layers.length, clips: d.clips.length, framesChecked: checked, mismatches,
      differencesFromPrototype: ["rule 1 adds group visibility (the prototype has no groups)", "rule 3 adds opacity above 0", "the prototype also requires the clip's track to be visible; here a layer has one row", "the prototype's camera has clips; here the camera has none and is always active"] };
    expect(mismatches).toEqual([]);
  });
  it("rules 1 and 3: a hidden group or zero opacity hides the layer; the camera needs no clip", () => {
    const d = doc();
    d.layers.push(layer("grp", { visible: false }), layer("kid", { parentId: "grp" }), layer("ghost", { base: { opacity: 0 } }), layer("cam"));
    d.clips.push(clip("g1", "kid", 0, 5), clip("h1", "ghost", 0, 5));
    expect(isDrawn(d, d.layers.find((l) => l.id === "kid")!, sec(1))).toBe(false);
    expect(isDrawn(d, d.layers.find((l) => l.id === "ghost")!, sec(1))).toBe(false);
    expect(isDrawn(d, d.layers.find((l) => l.id === "cam")!, sec(1), true)).toBe(true);
    expect(isDrawn(d, d.layers.find((l) => l.id === "alex")!, sec(5))).toBe(false); // gap between a1 and a2
  });
});

describe("clip commands (TIMELINE_ENGINE §3)", () => {
  it("move: changes start; refused on overlap and lock; keys keep absolute times", () => {
    const h = hist();
    expect(moveClips(h, ["a2"], sec(1)).ok).toBe(true);
    expect(startOf(h, "a2")).toBe(sec(7));
    expect(moveClips(h, ["a2"], sec(3)).ok).toBe(false); // would reach a3 at 12 s
    expect(moveClips(h, ["k1"], sec(1)).ok).toBe(false);
    expect(h.doc.layers[0]!.keys.x!.map((k) => k.t)).toEqual([sec(5), sec(9)]);
    expect(h.undoStack.length).toBe(1);
  });
  it("many clips: one step; if one is refused, none moves", () => {
    const h = hist();
    expect(moveClips(h, ["a2", "m1"], sec(30)).ok).toBe(true); // a2 → 36 s, m1 → 30 s: one step
    expect(h.undoStack.length).toBe(1);
    h.undo();
    expect(moveClips(h, ["a1", "a2"], sec(3)).ok).toBe(false); // a2 → 9 s overlaps a3
    expect([startOf(h, "a1"), startOf(h, "a2")]).toEqual([0, sec(6)]);
    expect(moveClips(h, ["a1", "a2"], sec(1)).ok).toBe(true); // moving together, a1 may enter a2's old span
  });
  it("trim: visual and audio; minimum one frame; refused on overlap or past the audio source", () => {
    const h = hist();
    expect(trim(h, "a2", "end", sec(12) + F).ok).toBe(false); // overlaps a3
    expect(trim(h, "a2", "end", sec(12)).ok).toBe(true);
    expect(trim(h, "a2", "start", sec(12) - F / 2).ok).toBe(false); // under one frame
    expect(trim(h, "a2", "start", sec(12) - F).ok).toBe(true);
    const v = () => h.doc.clips.find((c) => c.id === "v1")!;
    expect(trim(h, "v1", "start", sec(1.5)).ok).toBe(true); // 0.5 s earlier: trimIn 1 s → 0.5 s
    expect([v().start, v().duration, v().trimIn]).toEqual([sec(1.5), sec(3.5), sec(0.5)]);
    expect(trim(h, "v1", "start", sec(0.9)).ok).toBe(false); // trimIn would be −0.1 s
    expect(trim(h, "v1", "end", sec(6)).ok).toBe(true); // trimIn 0.5 + 4.5 = 5 s: the whole source
    expect(trim(h, "v1", "end", sec(6) + F).ok).toBe(false); // past the source's end
    out.trim = { audioAfter: { start: v().start, duration: v().duration, trimIn: v().trimIn } };
  });
  it("delete keeps the layer's keys; refused on a locked layer", () => {
    const h = hist();
    expect(deleteClips(h, ["a1", "a2", "a3"]).ok).toBe(true);
    expect(h.doc.clips.some((c) => c.layerId === "alex")).toBe(false);
    expect(h.doc.layers[0]!.keys.x!.length).toBe(2);
    expect(deleteClips(h, ["k1"]).ok).toBe(false);
  });
  it("paste: new IDs at the playhead on the same row, offsets kept; refused when no gap is free", () => {
    const h = hist(), copied = h.doc.clips.filter((c) => c.id === "a1" || c.id === "a2");
    expect(paste(h, copied, sec(20), ["p1", "p2"]).ok).toBe(true);
    const p = h.doc.clips.filter((c) => c.id.startsWith("p")).map((c) => [c.id, c.layerId, c.start]);
    expect(p).toEqual([["p1", "alex", sec(20)], ["p2", "alex", sec(26)]]);
    expect(paste(h, copied, sec(14), ["q1", "q2"]).ok).toBe(false); // lands on a3
    expect(h.undoStack.length).toBe(1);
  });
  it("nudge merge: the same clips within 1.5 s merge; other clips start a new step", () => {
    const clock = { t: 0 }, h = hist(clock);
    moveClips(h, ["m1"], F, { merge: true }); clock.t = 500;
    moveClips(h, ["m1"], F, { merge: true }); clock.t = 900;
    moveClips(h, ["m1"], F, { merge: true });
    expect(h.undoStack.length).toBe(1);
    clock.t = 1000; moveClips(h, ["a1"], F, { merge: true });
    expect(h.undoStack.length).toBe(2);
    h.undo(); h.undo();
    expect(startOf(h, "m1")).toBe(0);
  });
});

describe("toast-bound undo (DECISION_LOG:135, REQ-06, H18)", () => {
  it("reverts the announced command only while it is the latest", () => {
    const h = hist();
    split(h, "a1", sec(2), "a1b"); const splitToast = h.latestId!;
    expect(moveClips(h, ["m1"], sec(1)).ok).toBe(true); // a later command (the prototype's MAIN-08b case)
    const before = structuredClone(h.doc);
    expect(h.undoIf(splitToast)).toBe(false); // not the latest: nothing changes
    expect(h.doc).toEqual(before);
    const moveToast = h.latestId!;
    expect(h.undoIf(moveToast)).toBe(true);
    expect(startOf(h, "m1")).toBe(0);
    expect(h.undoIf(splitToast)).toBe(true); // now the latest again
    expect(h.doc.clips.some((c) => c.id === "a1b")).toBe(false);
    out.toastUndo = { stale: "no change", latest: "reverted" };
  });
});
