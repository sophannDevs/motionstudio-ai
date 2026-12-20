// Evaluator measurement harness (DEV-180, POC-12-11). Opt-in: `vitest run --project bench`. It is not part of the
// default `--project unit --project dom` run, and it opens no window.
//
// What it measures: the production evaluator (`evaluate`), keyed-property lookup (`interpolate`) and the Bézier
// solver (`solveBezier`) on one fixed fixture, on this machine. What it does NOT measure: the renderer, the canvas,
// scrubbing, export, memory, GPU, or any other machine. The numbers set no budget and name no hardware tier.
//
// Method (fixed before the first run, P12_M0_PLAN §10): WARMUP passes are discarded, then RUNS passes are timed;
// each pass evaluates every frame of the scene. Per run the time per frame is the pass time divided by its frames.
import { describe, expect, it } from 'vitest';
import os from 'node:os';
import { evaluate, interpolate, solveBezier } from '../../src/shared/evaluator';
import { validateProject } from '../../src/shared/schema';
import { FIXTURE, buildFixture, checksum, ctx, sampleTicks } from './fixture';

const WARMUP = 3;
const RUNS = 10;

const now = (): number => performance.now();

// With 10 runs the 95th percentile is the slowest run (ceil(0.95 × 10) = 10): p95 equals max here.
function stats(samples: readonly number[]) {
  const s = [...samples].sort((a, b) => a - b);
  const at = (q: number) => s[Math.min(s.length - 1, Math.ceil(q * s.length) - 1)]!;
  return { median: at(0.5), p95: at(0.95), min: s[0]!, max: s[s.length - 1]!, spread: s[s.length - 1]! - s[0]! };
}
const ms = (n: number): string => n.toFixed(4);

function measure(label: string, unit: string, perPass: number, pass: () => void) {
  for (let i = 0; i < WARMUP; i++) pass();
  const perUnit: number[] = [];
  for (let i = 0; i < RUNS; i++) {
    const t0 = now();
    pass();
    perUnit.push((now() - t0) / perPass);
  }
  const r = stats(perUnit);
  console.log(`${label.padEnd(34)} ${unit.padEnd(11)} median ${ms(r.median)}  p95 ${ms(r.p95)}  min ${ms(r.min)}  max ${ms(r.max)}  spread ${ms(r.spread)}  (ms, ${RUNS} runs after ${WARMUP} warm-up)`);
  return r;
}

describe('evaluator measurement harness (POC-12-11)', () => {
  const doc = buildFixture();
  const ticks = sampleTicks();

  it('builds a valid, deterministic fixture', () => {
    const r = validateProject(doc);
    expect(r.ok ? [] : r.problems).toEqual([]);
    const a = checksum(doc, ticks);
    const b = checksum(buildFixture(), ticks);
    expect(b).toBe(a);
    console.log(`fixture checksum ${a} (${Object.keys(doc.entities.layers).length} layers, ${ticks.length} frames)`);
  });

  it('measures the evaluator and prints the table', () => {
    const keyed = Object.values(doc.entities.layers).reduce((n, l) => n + Object.keys(l.anim).length, 0);
    console.log(`machine: ${os.type()} ${os.release()} ${os.arch()}, ${os.cpus()[0]?.model ?? 'unknown cpu'}, Node ${process.version}`);
    console.log(`fixture: ${FIXTURE.layers} keyed object layers + 2 cut-out characters + camera, ${keyed} keyed tracks, ${FIXTURE.keys} keys per track, ${FIXTURE.seconds} s at ${FIXTURE.fps} fps`);

    let sink = 0;
    const frame = measure('evaluate(), whole scene', 'ms/frame', ticks.length, () => {
      for (const t of ticks) sink += evaluate(doc, t, ctx).items.length;
    });

    // One keyed track, many lookups at spread-out ticks: the binary search plus the ease.
    const track = doc.entities.layers.o0!.anim.x!.keys;
    const total = ticks[ticks.length - 1]!;
    const LOOKUPS = 20_000;
    const lookup = measure('interpolate(), one 12-key track', 'ms/1k calls', LOOKUPS / 1000, () => {
      for (let i = 0; i < LOOKUPS; i++) sink += interpolate(track, (i * 7919) % total) ?? 0;
    });

    // The solver alone, for a custom curve at spread-out inputs.
    const SOLVES = 20_000;
    const solve = measure('solveBezier()', 'ms/1k calls', SOLVES / 1000, () => {
      for (let i = 0; i < SOLVES; i++) sink += solveBezier([0.25, -0.2, 0.75, 1.3], (i % 1000) / 1000);
    });

    // Guards: the harness must have done real work, and a result must be finite.
    // Real work every frame: the same non-zero number of display items (40 image layers + 10 rig parts here).
    const counts = new Set(ticks.map((t) => evaluate(doc, t, ctx).items.length));
    expect([...counts]).toEqual([50]);
    expect(sink).not.toBe(0);
    expect(Number.isFinite(frame.median) && Number.isFinite(lookup.median) && Number.isFinite(solve.median)).toBe(true);
    expect(frame.median).toBeGreaterThan(0);
  });
});
