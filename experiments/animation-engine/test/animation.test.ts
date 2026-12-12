import { describe, it, expect } from "vitest";
import { TICKS_PER_SECOND as TPS, rate, frameToTick, tickToFrame, isExact } from "../src/time.ts";
import { bezier, applyEase } from "../src/ease.ts";
import { evaluate, evalTrack, validateDoc, validateKeys, type Doc, type Key } from "../src/evaluate.ts";

const fps30 = rate(30);
const T = (sec: number) => sec * TPS;

describe("time base", () => {
  it("is exact for common frame rates and sample rates", () => {
    const rates = [rate(24), rate(25), rate(30), rate(50), rate(60), rate(24000, 1001), rate(30000, 1001), rate(60000, 1001), rate(44100), rate(48000), rate(96000)];
    for (const r of rates) expect(isExact(r), `${r.num}/${r.den}`).toBe(true);
  });
  it("is NOT exact for an unsupported rate (negative control)", () => {
    expect(isExact(rate(11))).toBe(false);
  });
  it("frame <-> tick round trip for 450 frames at 30 fps", () => {
    for (let n = 0; n < 450; n++) {
      expect(Number.isInteger(frameToTick(n, fps30))).toBe(true);
      expect(tickToFrame(frameToTick(n, fps30), fps30)).toBe(n);
    }
    expect(frameToTick(450, fps30)).toBe(T(15));
  });
  it("29.97 fps frame 30000 lands on 1001 seconds exactly", () => {
    expect(frameToTick(30000, rate(30000, 1001))).toBe(T(1001));
  });
  it("stays within the safe integer range for a 24 h project", () => {
    expect(T(24 * 3600)).toBeLessThan(Number.MAX_SAFE_INTEGER);
  });
});

describe("easing", () => {
  it("endpoints and midpoint", () => {
    for (const e of ["linear", "in", "out", "inOut"] as const) {
      expect(applyEase(e, 0)).toBe(0);
      expect(applyEase(e, 1)).toBe(1);
    }
    expect(applyEase("inOut", 0.5)).toBeCloseTo(0.5, 6);
    expect(applyEase("in", 0.5)).toBeLessThan(0.5);
    expect(applyEase("out", 0.5)).toBeGreaterThan(0.5);
  });
  it("a bezier with control points on the diagonal is linear", () => {
    for (const u of [0.1, 0.25, 0.5, 0.9]) expect(bezier(1 / 3, 1 / 3, 2 / 3, 2 / 3, u)).toBeCloseTo(u, 6);
  });
  it("custom y beyond 1 overshoots", () => {
    expect(applyEase({ x1: 0.3, y1: 1.5, x2: 0.7, y2: 1.5 }, 0.6)).toBeGreaterThan(1);
  });
});

const k = (sec: number, value: number, ease: Key["ease"] = "linear"): Key => ({ t: T(sec), value, ease });

describe("keyframe values", () => {
  const keys = [k(0, 100), k(2, 300), k(4, 300), k(6, 0)];
  it("exact at keys", () => {
    expect(evalTrack(keys, T(0), 0)).toBe(100);
    expect(evalTrack(keys, T(2), 0)).toBe(300);
    expect(evalTrack(keys, T(6), 0)).toBe(0);
  });
  it("linear between keys", () => {
    expect(evalTrack(keys, T(1), 0)).toBe(200);
    expect(evalTrack(keys, T(3), 0)).toBe(300);
    expect(evalTrack(keys, T(5), 0)).toBe(150);
  });
  it("clamps before the first and after the last key", () => {
    expect(evalTrack(keys, -5, 0)).toBe(100);
    expect(evalTrack(keys, T(99), 0)).toBe(0);
  });
  it("no keys returns the fallback; one key is constant", () => {
    expect(evalTrack(undefined, 5, 7)).toBe(7);
    expect(evalTrack([], 5, 7)).toBe(7);
    expect(evalTrack([k(1, 42)], T(0), 0)).toBe(42);
    expect(evalTrack([k(1, 42)], T(9), 0)).toBe(42);
  });
  it("left key's ease shapes the segment; hold keeps the left value", () => {
    const e = [k(0, 0, "in"), k(1, 100)];
    expect(evalTrack(e, T(0.5), 0)).toBeLessThan(50);
    const h = [k(0, 0, "hold"), k(1, 100)];
    expect(evalTrack(h, T(0.999), 0)).toBe(0);
    expect(evalTrack(h, T(1), 0)).toBe(100);
  });
  it("rotation 350 -> 10 turns -340, not +20 (plain numbers)", () => {
    expect(evalTrack([k(0, 350), k(1, 10)], T(0.5), 0)).toBe(180);
  });
});

const demo: Doc = {
  layers: [
    { id: "bg" },
    { id: "alex", anchorX: 0, anchorY: 0, keys: { x: [k(0, 100), k(3, 900, "inOut")], opacity: [k(0, 0), k(0.5, 1)] } },
    { id: "alexArm", parentId: "alex", base: { x: 50, y: 0 }, keys: { rotation: [k(1, 0), k(2, 90)] } },
    { id: "mia", base: { x: 1500 }, keys: { y: [k(2, 500), k(2.5, 480, "out")] } },
  ],
  camera: { zoom: [k(0, 1), k(15, 1.2)], x: [k(0, 0), k(15, 40)] },
};

describe("scene evaluation", () => {
  it("is valid", () => expect(validateDoc(demo)).toEqual([]));
  it("evaluates keyed and base values", () => {
    const f = evaluate(demo, T(0));
    expect(f.items.find((i) => i.id === "alex")!.x).toBe(100);
    expect(f.items.find((i) => i.id === "alex")!.opacity).toBe(0);
    expect(f.items.find((i) => i.id === "mia")!.x).toBe(1500);
    expect(f.camera).toEqual({ x: 0, y: 0, zoom: 1 });
  });
  it("camera zoom is 1.1 at 7.5 s", () => {
    expect(evaluate(demo, T(7.5)).camera.zoom).toBeCloseTo(1.1, 12);
  });
  it("child follows parent translation", () => {
    const f = evaluate(demo, T(3));
    const arm = f.items.find((i) => i.id === "alexArm")!;
    expect(arm.matrix[4]).toBeCloseTo(900 + 50, 9);
    expect(arm.matrix[5]).toBeCloseTo(0, 9);
  });
  it("child rotation 90 deg about its own origin; parent opacity multiplies", () => {
    const f = evaluate(demo, T(3));
    const arm = f.items.find((i) => i.id === "alexArm")!;
    expect(arm.matrix[0]).toBeCloseTo(0, 9);
    expect(arm.matrix[1]).toBeCloseTo(1, 9);
    const half = evaluate(demo, T(0.25));
    expect(half.items.find((i) => i.id === "alexArm")!.worldOpacity).toBeCloseTo(0.5, 9);
  });
  it("anchor: rotating 90 deg about anchor (10,0) keeps the anchor point fixed", () => {
    const d: Doc = { layers: [{ id: "p", anchorX: 10, anchorY: 0, base: { x: 100, y: 100, rotation: 90 } }] };
    const m = evaluate(d, 0).items[0].matrix;
    // layer point (10,0) must map to (100,100)
    expect(m[0] * 10 + m[2] * 0 + m[4]).toBeCloseTo(100, 9);
    expect(m[1] * 10 + m[3] * 0 + m[5]).toBeCloseTo(100, 9);
  });
});

describe("determinism", () => {
  const frames = Array.from({ length: 450 }, (_, n) => frameToTick(n, fps30));
  const seq = frames.map((t) => JSON.stringify(evaluate(demo, t)));
  it("repeated evaluation of one frame is identical", () => {
    for (let i = 0; i < 5; i++) expect(JSON.stringify(evaluate(demo, frames[150]))).toBe(seq[150]);
  });
  it("random seeking equals sequential playback (seeded shuffle)", () => {
    let s = 12345;
    const rnd = () => ((s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
    for (let i = 0; i < 1000; i++) {
      const n = Math.floor(rnd() * 450);
      expect(JSON.stringify(evaluate(demo, frames[n]))).toBe(seq[n]);
    }
  });
  it("reverse seeking equals forward", () => {
    for (let n = 449; n >= 0; n--) expect(JSON.stringify(evaluate(demo, frames[n]))).toBe(seq[n]);
  });
  it("playback speed 0.5x and 2x only change which ticks are asked for", () => {
    const at = (speed: number, wall: number) => Math.round(wall * TPS * speed);
    expect(evaluate(demo, at(2, 1.5)).camera.zoom).toBe(evaluate(demo, at(1, 3)).camera.zoom);
    expect(evaluate(demo, at(0.5, 6)).camera.zoom).toBe(evaluate(demo, at(1, 3)).camera.zoom);
  });
  it("evaluation does not mutate the document", () => {
    const before = JSON.stringify(demo);
    evaluate(demo, T(4));
    expect(JSON.stringify(demo)).toBe(before);
  });
});

describe("invalid input", () => {
  it("reports unsorted, duplicate, fractional, NaN and bad bezier keys", () => {
    const issues = validateKeys([k(2, 1), k(1, 2), { t: 5.5, value: NaN, ease: { x1: 2, y1: 0, x2: 0.5, y2: 9 } }, k(1, 3)], "p");
    const msgs = issues.map((i) => i.message).join("|");
    expect(msgs).toMatch(/strictly increasing/);
    expect(msgs).toMatch(/not an integer/);
    expect(msgs).toMatch(/not finite/);
    expect(msgs).toMatch(/bezier x/);
    expect(msgs).toMatch(/bezier y/);
  });
  it("reports duplicate ids, unknown parents and parent cycles", () => {
    const issues = validateDoc({ layers: [{ id: "a", parentId: "b" }, { id: "b", parentId: "a" }, { id: "a" }, { id: "c", parentId: "zzz" }] });
    const msgs = issues.map((i) => i.message);
    expect(msgs).toContain("duplicate layer id");
    expect(msgs).toContain("parent cycle");
    expect(msgs).toContain("unknown parent");
  });
});

describe("performance sanity (informational, not a pass criterion)", () => {
  it("evaluates the demo 450 frames quickly", () => {
    const t0 = performance.now();
    for (let n = 0; n < 450; n++) evaluate(demo, frameToTick(n, fps30));
    const ms = performance.now() - t0;
    console.log(`TE-01 evaluate 450 frames: ${ms.toFixed(2)} ms total, ${(ms / 450).toFixed(4)} ms/frame (4 layers)`);
    expect(ms).toBeLessThan(2000);
  });
});
