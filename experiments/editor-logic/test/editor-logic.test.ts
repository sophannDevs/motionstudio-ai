// TE-01 part 2. Expected values: docs/02-design/PROTOTYPE_VERIFICATION_REPORT.md §7 (line numbers in THRESHOLDS.md).
import { describe, it, expect, afterAll } from "vitest";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { History, HISTORY_LIMIT } from "../src/history.ts";
import { addKeys, clearRange, sec, setIn, setOut, snap, split, ticksPerFrame, type Clip, type EdDoc, type EdLayer } from "../src/timeline.ts";
import { TICKS_PER_SECOND, rate, isExact, type Rate } from "../../animation-engine/src/time.ts";
import { evalTrack, evaluate, type Doc, type Key } from "../../animation-engine/src/evaluate.ts";

const out: Record<string, unknown> = {};
afterAll(() => {
  const dir = path.join(import.meta.dirname, "../results");
  mkdirSync(dir, { recursive: true });
  writeFileSync(path.join(dir, "te-01-part2-2026-12-12.json"), JSON.stringify(out, null, 2));
});

const FPS30 = rate(30);
const layer = (id: string, extra: Partial<EdLayer> = {}): EdLayer => ({ id, name: id, locked: false, audio: false, base: {}, keys: {}, ...extra });
const clip = (id: string, layerId: string, s: number, d: number, name = id): Clip =>
  ({ id, layerId, name, start: sec(s), duration: sec(d), transition: "Dissolve", fadeIn: sec(0.5), fadeOut: sec(0.5), trimIn: 0 });
const alexKeys = (ease: Key["ease"]): Key[] => [{ t: sec(24), value: 11, ease }, { t: sec(27), value: 22, ease }];
function seedDoc(): EdDoc {
  return {
    fps: FPS30, durationTicks: sec(60), range: null,
    layers: [layer("cam"), layer("alex", { base: { x: 11, y: 31 }, keys: { x: alexKeys("inOut") } }), layer("vo", { audio: true })],
    clips: [clip("c1", "cam", 0, 12, "Wide shot"), clip("c2", "cam", 12, 12, "Slow push-in"), clip("c3", "alex", 0, 12), clip("c4", "vo", 0.15, 3.5)],
  };
}
const newHistory = (doc = seedDoc(), clock = { t: 0 }) => new History<EdDoc>(doc, () => clock.t);

describe("ported scenarios", () => {
  it("MAIN-02: I / O set an undoable range", () => {
    const h = newHistory();
    expect(setIn(h, sec(12)).ok).toBe(true);
    expect(setOut(h, sec(36)).ok).toBe(true);
    expect(h.doc.range).toEqual({ in: sec(12), out: sec(36) });
    h.undo();
    expect(h.doc.range).toEqual({ in: sec(12), out: sec(60) });
    h.redo();
    expect(clearRange(h).ok).toBe(true);
    expect(h.doc.range).toBeNull();
  });

  it("MAIN-04: left key's ease-in-out, clamped outside", () => {
    const k = alexKeys("inOut");
    const got = { at24: evalTrack(k, sec(24), 0), at27: evalTrack(k, sec(27), 0), at25_5: evalTrack(k, sec(25.5), 0), before: evalTrack(k, sec(10), 0) };
    out.main04 = got;
    expect(got.at24).toBe(11); expect(got.at27).toBe(22); expect(got.before).toBe(11);
    expect(Math.abs(got.at25_5 - 16.5)).toBeLessThanOrEqual(1e-9);
  });

  it("MAIN-04b: a Hold key keeps its value", () => {
    expect(evalTrack(alexKeys("hold"), sec(25.5), 0)).toBe(11);
  });

  it("MAIN-05: split adds one clip, left keeps its ID; undo restores", () => {
    const h = newHistory(), before = structuredClone(h.doc.clips), n = before.length;
    expect(split(h, "c1", sec(6), "c1b").ok).toBe(true);
    expect(h.doc.clips.length).toBe(n + 1);
    const l = h.doc.clips.find((c) => c.id === "c1")!, r = h.doc.clips.find((c) => c.id === "c1b")!;
    expect([l.start, l.duration, r.start, r.duration]).toEqual([0, sec(6), sec(6), sec(6)]);
    expect([l.fadeOut, r.fadeIn, r.transition]).toEqual([0, 0, null]);
    h.undo();
    expect(h.doc.clips).toEqual(before);
    out.main05 = { before: n, afterSplit: n + 1, afterUndo: h.doc.clips.length };
  });

  it("MAIN-06 (K part): one key per unkeyed property, at its evaluated value", () => {
    const h = newHistory(), t = sec(31.2);
    const before = Object.values(h.doc.layers[1]!.keys).reduce((a, k) => a + (k?.length ?? 0), 0);
    const r = addKeys(h, "alex", t);
    const alex = h.doc.layers.find((l) => l.id === "alex")!;
    const after = Object.values(alex.keys).reduce((a, k) => a + (k?.length ?? 0), 0);
    out.main06 = { before, after, added: r.added, prototype: "2 → 7 with 5 properties (x, y, sc, r, o)" };
    expect(after).toBe(before + 6);
    expect(alex.keys.x!.at(-1)).toEqual({ t, value: 22, ease: "inOut" });
    expect(alex.keys.y![0]!.value).toBe(31);
    expect(addKeys(h, "alex", t).ok).toBe(false); // already keyed: no change
    expect(addKeys(h, "vo", t).ok).toBe(false); // audio
    expect(h.undoStack.length).toBe(1);
  });

  it("MAIN-07: history capped at 100", () => {
    const clock = { t: 0 }, h = newHistory(seedDoc(), clock);
    for (let i = 1; i <= 120; i++) { clock.t += 2000; h.commit("Move", (d) => { d.layers[1]!.base.x = i; }); }
    out.main07 = { history: h.undoStack.length, redo: h.redoStack.length };
    expect(h.undoStack.length).toBe(HISTORY_LIMIT);
    expect(h.redoStack.length).toBe(0);
    while (h.undo()) { /* undo everything kept */ }
    expect(h.doc.layers[1]!.base.x).toBe(20); // edits 1..20 were dropped, oldest first
  });
});

describe("history rules (ARC-05)", () => {
  it("an edit that changes nothing records nothing", () => {
    const h = newHistory();
    expect(h.commit("Move", (d) => { d.layers[1]!.base.x = 11; })).toBe(false);
    expect(h.undoStack.length).toBe(0);
  });
  it("same label within 1.5 s merges (opt-in); 1.6 s later does not; no flag never merges", () => {
    const clock = { t: 0 }, h = newHistory(seedDoc(), clock);
    const nudge = (x: number, merge = true) => h.commit("Nudge", (d) => { d.layers[1]!.base.x = x; }, { merge });
    nudge(12); clock.t = 1000; nudge(13);
    expect(h.undoStack.length).toBe(1);
    clock.t = 2600; nudge(14);
    expect(h.undoStack.length).toBe(2);
    clock.t = 2700; nudge(15, false);
    expect(h.undoStack.length).toBe(3);
    h.undo(); h.undo();
    expect(h.doc.layers[1]!.base.x).toBe(13);
    h.undo();
    expect(h.doc.layers[1]!.base.x).toBe(11); // the merged step reverts both nudges
  });
  it("a new edit clears redo", () => {
    const h = newHistory();
    h.commit("A", (d) => { d.layers[1]!.base.x = 1; }); h.undo();
    expect(h.redoStack.length).toBe(1);
    h.commit("B", (d) => { d.layers[1]!.base.x = 2; });
    expect(h.redoStack.length).toBe(0);
  });
});

describe("refusals (TIMELINE_ENGINE §2, §6)", () => {
  it("split within one frame of an edge, outside, or on a locked layer is refused and records nothing", () => {
    const h = newHistory(), f = ticksPerFrame(FPS30);
    for (const t of [0, f / 3, sec(12) - f / 2, sec(12), sec(30)]) expect(split(h, "c1", t, "x").ok, String(t)).toBe(false);
    expect(split(h, "c1", f, "x").ok).toBe(true); // exactly one frame in: allowed
    const locked = newHistory({ ...seedDoc(), layers: seedDoc().layers.map((l) => (l.id === "cam" ? { ...l, locked: true } : l)) });
    expect(split(locked, "c1", sec(6), "x").ok).toBe(false);
    expect(locked.undoStack.length).toBe(0);
  });
  it("range: out ≤ in refused; snapped to frames; clamped to the duration", () => {
    const h = newHistory();
    setIn(h, sec(12));
    expect(setOut(h, sec(12)).ok).toBe(false);
    expect(setOut(h, sec(5)).ok).toBe(false);
    expect(snap(h.doc, sec(12.01))).toBe(sec(12));
    expect(setOut(h, sec(90)).ok).toBe(true);
    expect(h.doc.range).toEqual({ in: sec(12), out: sec(60) });
    expect(setIn(h, sec(60)).ok).toBe(false);
  });
});

describe("frames against ticks (AA-01, DEC-013)", () => {
  const rates: [string, Rate][] = [["23.976", rate(24000, 1001)], ["24", rate(24)], ["25", rate(25)], ["29.97", rate(30000, 1001)], ["30", rate(30)], ["50", rate(50)], ["59.94", rate(60000, 1001)], ["60", rate(60)]];
  const audio = [44100, 48000, 96000];
  it("ticks are exact for every rate; a frame-count base is not exact for audio", () => {
    const rows = rates.map(([name, r]) => ({
      fps: name, ticksPerFrameExact: isExact(r),
      samplesPerFrame: Object.fromEntries(audio.map((sr) => [sr, +(sr * r.den / r.num).toFixed(4)])),
      samplesPerFrameWhole: Object.fromEntries(audio.map((sr) => [sr, Number.isInteger(sr * r.den / r.num)])),
    }));
    const audioExact = audio.map((sr) => ({ sr, ticksPerSampleExact: Number.isInteger(TICKS_PER_SECOND / sr) }));
    const pairs = rows.length * audio.length;
    const fractional = rows.reduce((a, r) => a + Object.values(r.samplesPerFrameWhole).filter((w) => !w).length, 0);
    // Float seconds, as the prototype keeps time: step one frame at a time for 1 h of 29.97 fps.
    const n = 107_892, step = 1001 / 30000; let t = 0, wrongFrame = 0;
    for (let i = 0; i < n; i++) { if (Math.floor(t * 30000 / 1001) !== i) wrongFrame++; t += step; }
    const drift = Math.abs(t - n * step);
    out.timebase = { rows, audioExact, pairs, fractionalSamplePairs: fractional, floatSeconds: { frames: n, driftSeconds: drift, framesLookedUpWrong: wrongFrame } };
    for (const r of rows) expect(r.ticksPerFrameExact, r.fps).toBe(true);
    for (const a of audioExact) expect(a.ticksPerSampleExact).toBe(true);
  });
});

describe("scale benchmark (recorded only)", () => {
  const median = (a: number[]) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)]!;
  it("evaluate every frame of a large document; commit and split on a large timeline", () => {
    const L = 500, K = 20, F = 1800, props = ["x", "y", "rotation", "scaleX", "scaleY", "opacity"] as const;
    const doc: Doc = { layers: Array.from({ length: L }, (_, i) => ({
      id: `l${i}`, parentId: i % 10 ? `l${i - (i % 10)}` : undefined,
      keys: Object.fromEntries(props.map((p) => [p, Array.from({ length: K }, (_, k) => ({ t: sec((k * 60) / K), value: p === "opacity" ? (k % 2) : k * 3, ease: "inOut" as const }))])),
    })) };
    const f30 = ticksPerFrame(FPS30), run = () => { const t0 = performance.now(); for (let f = 0; f < F; f++) evaluate(doc, f * f30); return performance.now() - t0; };
    run(); // warm-up
    const reps = Array.from({ length: 5 }, run);
    const big: EdDoc = { ...seedDoc(), layers: Array.from({ length: L }, (_, i) => layer(`l${i}`, { base: { x: i } })),
      clips: Array.from({ length: 5000 }, (_, i) => clip(`c${i}`, `l${i % L}`, (i % 50) * 1.2, 1.2)) };
    const h = new History<EdDoc>(big, () => 0);
    for (let i = 0; i < 50; i++) h.commit("warm", (d) => { d.layers[i]!.base.x = -i; });
    const commitMs: number[] = [], splitMs: number[] = [];
    for (let i = 0; i < 200; i++) { const t0 = performance.now(); h.commit("Move", (d) => { d.layers[i % L]!.base.x = 1000 + i; }); commitMs.push(performance.now() - t0); }
    for (let i = 0; i < 200; i++) { const c = h.doc.clips[i * 7]!; const t0 = performance.now(); split(h, c.id, c.start + sec(0.6), `s${i}`); splitMs.push(performance.now() - t0); }
    const t0 = performance.now(); let u = 0; while (h.undo()) u++; const undoAllMs = performance.now() - t0;
    out.bench = {
      evaluate: { layers: L, keysPerProperty: K, properties: props.length, frames: F, repsMs: reps.map((x) => +x.toFixed(1)), medianMsPerFrame: +(median(reps) / F).toFixed(4) },
      history: { layers: L, clips: 5000, commitMedianMs: +median(commitMs).toFixed(3), commitMaxMs: +Math.max(...commitMs).toFixed(3), splitMedianMs: +median(splitMs).toFixed(3), splitMaxMs: +Math.max(...splitMs).toFixed(3), undoAll: { steps: u, ms: +undoAllMs.toFixed(1) } },
      node: process.versions.node,
    };
    expect(reps.every(Number.isFinite)).toBe(true);
    expect(u).toBe(HISTORY_LIMIT);
  }, 300_000);
});
