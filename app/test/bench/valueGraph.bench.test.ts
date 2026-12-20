// Value-graph sampling cost (DEV-187, P12_SLICE3_PLAN). Opt-in: `vitest run --project bench`. Same method as the
// evaluator harness (DEV-180): warm-up passes are discarded, then timed passes; this Mac only, no budget is set here.
// It measures the pure model (`sampleCurve`, `fitView`) on tracks of 100 keys, not drawing, the DOM or a pointer drag.
import { describe, expect, it } from 'vitest';
import os from 'node:os';
import { TIMEBASE, type Layer } from '../../src/shared/schema';
import { fitView, sampleCurve, stepsFor, type GraphView } from '../../src/renderer/features/editor/valueGraphModel';

const WARMUP = 3;
const RUNS = 10;
const KEYS = 100;
const PROPS = ['x', 'y', 'scaleX', 'scaleY', 'rotation', 'opacity'] as const;

function rng(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

type Ease = Layer['anim'][string]['keys'][number]['ease'];

/** One layer with six tracks of 100 keys each, from a fixed seed; the eases are a fixed mix, as in the DEV-180 fixture. */
function build(): Layer {
  const rand = rng(20261220);
  const anim: Layer['anim'] = {};
  for (const prop of PROPS) {
    const keys = [];
    for (let i = 0; i < KEYS; i++) {
      const pick = rand();
      const ease: Ease = pick < 0.25 ? 'linear' : pick < 0.4 ? 'inOut' : pick < 0.5 ? 'hold' : { bezier: [0.1 + rand() * 0.8, -0.3 + rand() * 1.6, 0.1 + rand() * 0.8, -0.3 + rand() * 1.6] };
      keys.push({ id: `${prop}${i}`, t: Math.round((i / (KEYS - 1)) * 60 * TIMEBASE), value: prop === 'opacity' ? rand() : rand() * 1000, ease });
    }
    anim[prop] = { keys };
  }
  return { id: 'L', name: 'L', kind: 'object', visible: true, locked: false, base: {}, anim, blendMode: 'normal' };
}

const stats = (samples: readonly number[]) => {
  const s = [...samples].sort((a, b) => a - b);
  const at = (q: number) => s[Math.min(s.length - 1, Math.ceil(q * s.length) - 1)]!;
  return { median: at(0.5), p95: at(0.95), min: s[0]!, max: s[s.length - 1]!, spread: s[s.length - 1]! - s[0]! };
};
const ms = (n: number): string => n.toFixed(4);

function measure(label: string, unit: string, perPass: number, pass: () => void) {
  for (let i = 0; i < WARMUP; i++) pass();
  const perUnit: number[] = [];
  for (let i = 0; i < RUNS; i++) {
    const t0 = performance.now();
    pass();
    perUnit.push((performance.now() - t0) / perPass);
  }
  const r = stats(perUnit);
  console.log(`${label.padEnd(44)} ${unit.padEnd(9)} median ${ms(r.median)}  p95 ${ms(r.p95)}  min ${ms(r.min)}  max ${ms(r.max)}  spread ${ms(r.spread)}  (ms, ${RUNS} runs after ${WARMUP} warm-up)`);
  return r;
}

describe('value-graph sampling measurement (DEV-187)', () => {
  const layer = build();
  const VIEW: GraphView = { t0: 0, t1: 60 * TIMEBASE, v0: 0, v1: 1000, width: 268, height: 150, inset: 10 };

  it('measures sampling and fit on 100-key tracks and prints the table', () => {
    console.log(`machine: ${os.type()} ${os.release()} ${os.arch()}, ${os.cpus()[0]?.model ?? 'unknown cpu'}, Node ${process.version}`);
    console.log(`fixture: one layer, ${PROPS.length} tracks of ${KEYS} keys over 60 s, view ${VIEW.width} px wide (${stepsFor(VIEW)} steps)`);
    console.log(`points in one whole-track curve: ${sampleCurve(layer, 'x', VIEW.t0, VIEW.t1, stepsFor(VIEW)).length}`);
    let sink = 0;
    const CALLS = 200;
    const one = measure('sampleCurve(), one property, whole track', 'ms/call', CALLS, () => {
      for (let i = 0; i < CALLS; i++) sink += sampleCurve(layer, 'x', VIEW.t0, VIEW.t1, stepsFor(VIEW)).length;
    });
    const all = measure('sampleCurve(), six properties, whole track', 'ms/redraw', CALLS, () => {
      for (let i = 0; i < CALLS; i++) for (const p of PROPS) sink += sampleCurve(layer, p, VIEW.t0, VIEW.t1, stepsFor(VIEW)).length;
    });
    const zoomed = measure('sampleCurve(), one property, 1 s window', 'ms/call', CALLS, () => {
      for (let i = 0; i < CALLS; i++) sink += sampleCurve(layer, 'x', 20 * TIMEBASE, 21 * TIMEBASE, stepsFor(VIEW)).length;
    });
    const fit = measure('fitView(), one property, all keys', 'ms/call', CALLS, () => {
      for (let i = 0; i < CALLS; i++) sink += fitView(layer, 'x', VIEW).v1;
    });
    // Guards: real work was done, and the points are what a redraw would draw.
    const pts = sampleCurve(layer, 'x', VIEW.t0, VIEW.t1, stepsFor(VIEW));
    expect(pts.length).toBeGreaterThan(stepsFor(VIEW));
    expect(sink).not.toBe(0);
    for (const r of [one, all, zoomed, fit]) expect(Number.isFinite(r.median) && r.median > 0).toBe(true);
  });
});
