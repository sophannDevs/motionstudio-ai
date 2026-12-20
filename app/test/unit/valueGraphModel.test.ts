// The value graph's model (ANIM-11, DEV-187). POC-12-02: the drawn curve is the evaluator's value at 100 evenly spaced
// ticks, to 1e-6, for every ease, the overshoot clamp and the stretch outside the first and last key. The view maths
// (zoom about an anchor, pan, fit) is checked for round trips, fixed anchors and limits.
import { describe, expect, it } from 'vitest';
import { TIMEBASE, type Layer } from '../../src/shared/schema';
import { evaluate, interpolate, propAt, type EvalContext } from '../../src/shared/evaluator';
import {
  FIT_PAD,
  MAX_STEPS,
  ZOOM_LIMITS,
  curvePath,
  fitView,
  fromView,
  keyPoints,
  panView,
  sampleCurve,
  sampleTicks,
  stepsFor,
  toView,
  zoomView,
  type GraphView,
} from '../../src/renderer/features/editor/valueGraphModel';
import { FRAME, key, keyDoc } from '../support/keyDoc';

const ctx: EvalContext = { purpose: 'editor', textMetrics: () => ({ width: 0, height: 0 }), missing: new Set() };

// One keyed layer using every kind of ease, including steep and overshooting custom curves.
const MIXED = {
  x: {
    keys: [
      key('k0', 10, 0, 'linear'),
      key('k1', 40, 100, 'in'),
      key('k2', 70, 20, 'out'),
      key('k3', 100, 300, 'inOut'),
      key('k4', 130, 50, 'hold'),
      key('k5', 160, 400, { bezier: [0.3, 1.5, 0.6, -0.5] }),
      key('k6', 190, -60, { bezier: [1, 0, 0, 1] }),
      key('k7', 220, 80, 'linear'),
    ],
  },
  opacity: { keys: [key('o0', 0, 0.1, { bezier: [0.3, 1.5, 0.6, 1] }), key('o1', 60, 0.9, { bezier: [0.4, -0.5, 0.7, 1.5] }), key('o2', 120, 0.2, 'linear')] },
};
const doc = keyDoc({ L: MIXED });
const layer = (): Layer => doc.entities.layers.L!;

const VIEW: GraphView = { t0: 0, t1: 10 * TIMEBASE, v0: -100, v1: 500, width: 268, height: 150, inset: 10 };

describe('sampling matches the evaluator (POC-12-02, ANIM-11 AC1)', () => {
  for (const prop of ['x', 'opacity'] as const) {
    it(`${prop}: 100 evenly spaced ticks, each point equals propAt to 1e-6`, () => {
      const t0 = 0;
      const t1 = 240 * FRAME;
      const points = sampleCurve(layer(), prop, t0, t1, 100);
      const byTick = new Map(points.map((p) => [p.t, p.v]));
      for (let i = 0; i <= 100; i++) {
        const t = Math.round(t0 + ((t1 - t0) * i) / 100);
        expect(byTick.has(t), `tick ${t} is sampled`).toBe(true);
        expect(Math.abs(byTick.get(t)! - propAt(layer(), prop, t))).toBeLessThan(1e-6);
      }
      for (const p of points) expect(p.v).toBe(propAt(layer(), prop, p.t));
    });
  }

  it('also agrees with what playback shows: the opacity of the evaluated frame', () => {
    for (const p of sampleCurve(layer(), 'opacity', 0, 150 * FRAME, 100)) {
      const item = evaluate(doc, p.t, ctx).items.find((i) => i.layerId === 'L');
      // A frame at opacity 0 draws nothing; any other opacity is exactly the sampled value.
      if (item) expect(Math.abs(item.opacity - p.v)).toBeLessThan(1e-6);
      else expect(p.v).toBeLessThanOrEqual(0);
    }
  });

  it('shows the clamp: a curve that overshoots 1 is drawn at 1, not past it', () => {
    const keys = [key('c0', 0, 0.5, { bezier: [0.3, 1.5, 0.6, 1] }), key('c1', 60, 1)];
    const l = { ...layer(), anim: { opacity: { keys } } } as Layer;
    const raw = Math.max(...sampleCurve(l, 'opacity', 0, 60 * FRAME, 400).map((p) => interpolate(keys, p.t)!));
    expect(raw).toBeGreaterThan(1); // the unclamped curve does go past the limit, so the clamp is what stops it
    const vs = sampleCurve(l, 'opacity', 0, 60 * FRAME, 400).map((p) => p.v);
    expect(Math.max(...vs)).toBe(1);
    expect(Math.min(...vs)).toBeGreaterThanOrEqual(0);
  });

  it('holds the first value before the first key and the last value after the last key', () => {
    const pts = sampleCurve(layer(), 'x', 0, 300 * FRAME, 50);
    for (const p of pts.filter((q) => q.t <= 10 * FRAME)) expect(p.v).toBe(0);
    for (const p of pts.filter((q) => q.t >= 220 * FRAME)) expect(p.v).toBe(80);
  });

  it('draws a Hold as a step: the value before the key is the previous one, at the key it is the new one', () => {
    // k4 (frame 130, value 50) has the Hold ease, so it keeps 50 until k5 (frame 160, value 400).
    const pts = sampleCurve(layer(), 'x', 130 * FRAME, 190 * FRAME, 8);
    const at = (t: number) => pts.find((p) => p.t === t)!.v;
    expect(at(160 * FRAME - 1)).toBe(50);
    expect(at(160 * FRAME)).toBe(400);
    for (const p of pts.filter((q) => q.t < 160 * FRAME)) expect(p.v).toBe(50);
  });

  it('a layer with no keys on the property is a flat line at its base value', () => {
    const pts = sampleCurve(layer(), 'y', 0, 100 * FRAME, 10);
    expect(new Set(pts.map((p) => p.v))).toEqual(new Set([100]));
  });
});

describe('sampleTicks and keyPoints', () => {
  it('returns whole ticks, sorted, without repeats, with both ends, every key and the tick before it', () => {
    const t = sampleTicks(layer(), 'x', 0, 240 * FRAME, 100);
    expect(t).toEqual([...new Set(t)].sort((a, b) => a - b));
    expect(t.every(Number.isInteger)).toBe(true);
    expect(t[0]).toBe(0);
    expect(t[t.length - 1]).toBe(240 * FRAME);
    for (const k of layer().anim.x!.keys) {
      expect(t).toContain(k.t);
      expect(t).toContain(k.t - 1);
    }
  });

  it('takes only keys inside the range, and accepts the range either way round', () => {
    const t = sampleTicks(layer(), 'x', 100 * FRAME, 40 * FRAME, 4);
    expect(t[0]).toBe(40 * FRAME);
    expect(t[t.length - 1]).toBe(100 * FRAME);
    expect(t).not.toContain(10 * FRAME);
    expect(t).not.toContain(130 * FRAME);
  });

  it('survives a bad step count and an empty range', () => {
    expect(sampleTicks(layer(), 'x', 5, 5, 0)).toContain(5);
    expect(sampleTicks(layer(), 'x', 0, 100, NaN).length).toBeGreaterThanOrEqual(2);
  });

  it('lists the numeric keys in order and leaves out a key that holds something else', () => {
    expect(keyPoints(layer(), 'x').map((k) => [k.keyId, k.t / FRAME, k.v])).toEqual([
      ['k0', 10, 0], ['k1', 40, 100], ['k2', 70, 20], ['k3', 100, 300], ['k4', 130, 50], ['k5', 160, 400], ['k6', 190, -60], ['k7', 220, 80],
    ]);
    const mixed = { ...layer(), anim: { x: { keys: [key('a', 0, 1), key('b', 30, 'picture'), key('c', 60, 3)] } } } as Layer;
    expect(keyPoints(mixed, 'x').map((k) => k.keyId)).toEqual(['a', 'c']);
    expect(keyPoints(layer(), 'zoom')).toEqual([]);
  });

  it('samples about one segment per two pixels, between 16 and 600', () => {
    expect(stepsFor(VIEW)).toBe(124);
    expect(stepsFor({ ...VIEW, width: 20 })).toBe(16);
    expect(stepsFor({ ...VIEW, width: 5000 })).toBe(600);
  });
});

describe('view conversions', () => {
  it('maps the box corners: the plot starts inset px in, the top is v1', () => {
    expect(toView(VIEW, VIEW.t0, VIEW.v1)).toEqual({ x: 10, y: 10 });
    expect(toView(VIEW, VIEW.t1, VIEW.v0)).toEqual({ x: 258, y: 140 });
  });

  it('fromView undoes toView', () => {
    for (const [t, v] of [[0, 0], [3.3 * TIMEBASE, 123.4], [9.9 * TIMEBASE, -99], [5 * TIMEBASE, 499]] as const) {
      const p = toView(VIEW, t, v);
      const q = fromView(VIEW, p.x, p.y);
      expect(Math.abs(q.t - t)).toBeLessThan(1);
      expect(Math.abs(q.v - v)).toBeLessThan(1e-6);
    }
  });

  it('a non-finite pointer position gives a finite answer', () => {
    const q = fromView(VIEW, NaN, Infinity);
    expect(Number.isFinite(q.t) && Number.isFinite(q.v)).toBe(true);
  });

  it('writes the curve as an M then L path with three decimals, and nothing for no points', () => {
    expect(curvePath(VIEW, [])).toBe('');
    const d = curvePath(VIEW, [{ t: 0, v: -100 }, { t: 10 * TIMEBASE, v: 500 }]);
    expect(d).toBe('M 10 140 L 258 10');
  });
});

describe('zoom, pan and fit (ANIM-11 AC3)', () => {
  const anchor = { t: 4 * TIMEBASE, v: 100 };

  it('zooms about the anchor: it stays at the same place in the box', () => {
    const before = toView(VIEW, anchor.t, anchor.v);
    for (const [ft, fv] of [[0.5, 0.5], [2, 1], [1, 0.25], [0.1, 3]] as const) {
      const z = zoomView(VIEW, ft, fv, anchor);
      const after = toView(z, anchor.t, anchor.v);
      expect(Math.abs(after.x - before.x)).toBeLessThan(1e-6);
      expect(Math.abs(after.y - before.y)).toBeLessThan(1e-6);
      expect((z.t1 - z.t0) / (VIEW.t1 - VIEW.t0)).toBeCloseTo(ft, 9);
      expect((z.v1 - z.v0) / (VIEW.v1 - VIEW.v0)).toBeCloseTo(fv, 9);
    }
  });

  it('zooms the two axes on their own', () => {
    const z = zoomView(VIEW, 0.5, 1, anchor);
    expect(z.v0).toBe(VIEW.v0);
    expect(z.v1).toBe(VIEW.v1);
  });

  it('stops at the limits however far it is pushed, and ignores a bad factor', () => {
    let z = VIEW;
    for (let i = 0; i < 60; i++) z = zoomView(z, 0.1, 0.1, anchor);
    expect(z.t1 - z.t0).toBeCloseTo(ZOOM_LIMITS.minT, 3);
    expect(z.v1 - z.v0).toBeCloseTo(ZOOM_LIMITS.minV, 9);
    let out = VIEW;
    for (let i = 0; i < 80; i++) out = zoomView(out, 10, 10, anchor);
    expect(out.t1 - out.t0).toBeLessThanOrEqual(ZOOM_LIMITS.maxT + 1);
    expect(Math.abs(out.v0)).toBeLessThanOrEqual(1e9);
    expect(Math.abs(out.v1)).toBeLessThanOrEqual(1e9);
    for (const f of [NaN, 0, -2, Infinity]) expect(zoomView(VIEW, f, f, anchor)).toEqual(VIEW);
  });

  it('pans so the content follows the pointer, and keeps the spans', () => {
    const p = toView(VIEW, anchor.t, anchor.v);
    const moved = panView(VIEW, 40, -25);
    const q = toView(moved, anchor.t, anchor.v);
    expect(q.x - p.x).toBeCloseTo(40, 6);
    expect(q.y - p.y).toBeCloseTo(-25, 6);
    expect(moved.t1 - moved.t0).toBeCloseTo(VIEW.t1 - VIEW.t0, 3);
    expect(moved.v1 - moved.v0).toBeCloseTo(VIEW.v1 - VIEW.v0, 9);
    expect(panView(VIEW, NaN, NaN)).toEqual(VIEW);
  });

  it('cannot be panned past the schema bound for values', () => {
    let v = VIEW;
    for (let i = 0; i < 40; i++) v = panView(v, 0, -1e9);
    expect(v.v1).toBeLessThanOrEqual(1e9);
    expect(v.v1 - v.v0).toBeCloseTo(VIEW.v1 - VIEW.v0, 3);
  });

  describe('fit', () => {
    const box = { width: 268, height: 150, inset: 10 };

    it('frames all the keys with a margin', () => {
      const v = fitView(layer(), 'x', box);
      const pts = keyPoints(layer(), 'x');
      for (const k of pts) {
        const p = toView(v, k.t, k.v);
        expect(p.x).toBeGreaterThan(box.inset);
        expect(p.x).toBeLessThan(box.width - box.inset);
        expect(p.y).toBeGreaterThan(box.inset);
        expect(p.y).toBeLessThan(box.height - box.inset);
      }
    });

    it('includes an overshoot between keys, not only the key values', () => {
      // Keys 0 and 100 with a curve that goes to 1.5 of the way: the peak is above both keys.
      const l = { ...layer(), anim: { x: { keys: [key('a', 0, 0, { bezier: [0.3, 1.5, 0.6, 1] }), key('b', 60, 100)] } } } as Layer;
      const v = fitView(l, 'x', box);
      const peak = Math.max(...sampleCurve(l, 'x', 0, 60 * FRAME, 200).map((p) => p.v));
      expect(peak).toBeGreaterThan(100);
      expect(v.v1).toBeGreaterThanOrEqual(peak);
    });

    it('frames only the chosen keys', () => {
      const v = fitView(layer(), 'x', box, new Set(['k1', 'k2']));
      expect(v.t0).toBeGreaterThan(10 * FRAME);
      expect(v.t1).toBeLessThan(100 * FRAME);
    });

    it('gives a flat property a span that suits it, and no key a view of the first second', () => {
      const flat = { ...layer(), anim: { x: { keys: [key('a', 0, 5), key('b', 60, 5)] } } } as Layer;
      const v = fitView(flat, 'x', box);
      expect(v.v1 - v.v0).toBeCloseTo(100, 9);
      expect((v.v0 + v.v1) / 2).toBeCloseTo(5, 9);
      const none = fitView(layer(), 'zoom', box);
      expect(none.t0).toBe(0);
      expect(none.t1).toBe(TIMEBASE);
      expect(none.v1 - none.v0).toBeCloseTo(0.2, 9);
      const ratio = { ...layer(), anim: { opacity: { keys: [key('a', 0, 0.5)] } } } as Layer;
      const one = fitView(ratio, 'opacity', box);
      expect(one.t1 - one.t0).toBe(TIMEBASE);
      expect(FIT_PAD).toBe(0.1);
    });

    it('keeps the box and stays finite for a huge value', () => {
      const big = { ...layer(), anim: { x: { keys: [key('a', 0, 1e9), key('b', 60, -1e9)] } } } as Layer;
      const v = fitView(big, 'x', box);
      expect(v.width).toBe(268);
      expect(Math.abs(v.v0)).toBeLessThanOrEqual(1e9);
      expect(Math.abs(v.v1)).toBeLessThanOrEqual(1e9);
      expect(Number.isFinite(v.v1 - v.v0)).toBe(true);
    });
  });
});

describe('bad input (QA review, DEV-187)', () => {
  const box = { width: 268, height: 150, inset: 10 };

  it('a degenerate view gives finite positions, and zoom and pan leave it as it is', () => {
    for (const bad of [{ ...VIEW, t1: VIEW.t0 }, { ...VIEW, v1: VIEW.v0 }, { ...VIEW, t1: VIEW.t0 - 5 }, { ...VIEW, width: 0, height: 0 }]) {
      const p = toView(bad, 5, 5);
      const q = fromView(bad, 5, 5);
      expect(Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(q.t) && Number.isFinite(q.v)).toBe(true);
    }
    for (const bad of [{ ...VIEW, t1: VIEW.t0 }, { ...VIEW, v1: VIEW.v0 }, { ...VIEW, v0: NaN }]) {
      expect(zoomView(bad, 0.5, 0.5, { t: 0, v: 0 })).toBe(bad);
      expect(panView(bad, 10, 10)).toBe(bad);
    }
  });

  it('a zoom anchor that is not a place leaves the view alone', () => {
    for (const a of [{ t: NaN, v: 0 }, { t: 0, v: Infinity }]) expect(zoomView(VIEW, 0.5, 0.5, a)).toBe(VIEW);
  });

  it('sampling a range that is not a number gives nothing, and a huge step count is capped', () => {
    expect(sampleTicks(layer(), 'x', NaN, 100, 10)).toEqual([]);
    expect(sampleTicks(layer(), 'x', 0, Infinity, 10)).toEqual([]);
    expect(sampleCurve(layer(), 'x', 0, NaN, 10)).toEqual([]);
    const many = sampleTicks(layer(), 'x', 0, 240 * FRAME, 1e9);
    expect(many.length).toBeLessThanOrEqual(MAX_STEPS + 1 + 2 * layer().anim.x!.keys.length + 1);
  });

  it('a key at tick 0 has no tick before it (the range starts at 0)', () => {
    const l = { ...layer(), anim: { x: { keys: [{ id: 'z', t: 0, value: 3, ease: 'linear' as const }, key('y', 30, 9)] } } } as Layer;
    const t = sampleTicks(l, 'x', 0, 30 * FRAME, 4);
    expect(t[0]).toBe(0);
    expect(t).not.toContain(-1);
  });

  it('fit with a set that matches no key frames all the keys', () => {
    const all = fitView(layer(), 'x', box);
    expect(fitView(layer(), 'x', box, new Set(['nope']))).toEqual(all);
  });

  it('prototype names as a property give no keys and no crash', () => {
    expect(keyPoints(layer(), '__proto__' as never)).toEqual([]);
    expect(keyPoints(layer(), 'constructor' as never)).toEqual([]);
    expect(sampleTicks(layer(), 'toString' as never, 0, 100, 2)).toEqual([0, 50, 100]);
  });

  it('fit of a very long track stays inside the zoom limit and does not spread the sample', () => {
    const keys = Array.from({ length: 20_000 }, (_, i) => ({ id: `q${i}`, t: i * FRAME, value: i % 7, ease: 'linear' as const }));
    const l = { ...layer(), anim: { x: { keys } } } as Layer;
    const v = fitView(l, 'x', box);
    expect(v.t1 - v.t0).toBeLessThanOrEqual(ZOOM_LIMITS.maxT + 1);
    expect(Number.isFinite(v.v0) && Number.isFinite(v.v1)).toBe(true);
  });

  it('fit of keys more than an hour apart is cut to the largest visible span', () => {
    const l = { ...layer(), anim: { x: { keys: [{ id: 'a', t: 0, value: 0, ease: 'linear' as const }, { id: 'b', t: 7200 * TIMEBASE, value: 9, ease: 'linear' as const }] } } } as Layer;
    const v = fitView(l, 'x', box);
    expect(v.t1 - v.t0).toBeLessThanOrEqual(ZOOM_LIMITS.maxT + 1);
    expect(v.t1 - v.t0).toBeGreaterThan(0);
  });
});
