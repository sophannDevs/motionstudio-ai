// Keyframe eases and interpolation (ANIMATION_ENGINE §4, ANIM-03). Pure and deterministic: the solver uses
// fixed iteration limits, so the same input gives the same value in every window (§10).
import type { Layer } from '../schema';

export type Ease = Layer['anim'][string]['keys'][number]['ease'];
export type Keyframe = Layer['anim'][string]['keys'][number];
export type Bezier = readonly [number, number, number, number];

/** Named eases as cubic beziers from (0, 0) to (1, 1) (PROJECT_SCHEMA §7.11). */
export const NAMED_BEZIERS: Record<'in' | 'out' | 'inOut', Bezier> = {
  in: [0.42, 0, 1, 1],
  out: [0, 0, 0.58, 1],
  inOut: [0.42, 0, 0.58, 1],
};

const curve = (a: number, b: number, s: number): number => {
  // Cubic bezier with P0 = 0 and P3 = 1: 3(1−s)²s·a + 3(1−s)s²·b + s³.
  const r = 1 - s;
  return 3 * r * r * s * a + 3 * r * s * s * b + s * s * s;
};
const slope = (a: number, b: number, s: number): number => {
  const r = 1 - s;
  return 3 * r * r * a + 6 * r * s * (b - a) + 3 * s * s * (1 - b);
};

/** y for x = u on the curve (x1, y1, x2, y2): Newton from s = u (≤ 8 steps), then bisection (≤ 30 steps). */
export function solveBezier(bz: Bezier, u: number): number {
  const [x1, y1, x2, y2] = bz;
  if (u <= 0) return 0;
  if (u >= 1) return 1;
  let s = u;
  let ok = false;
  for (let i = 0; i < 8; i++) {
    const err = curve(x1, x2, s) - u;
    if (Math.abs(err) < 1e-7) {
      ok = true;
      break;
    }
    const d = slope(x1, x2, s);
    if (Math.abs(d) < 1e-9) break;
    s -= err / d;
    if (s < 0 || s > 1) break;
  }
  if (!ok) {
    let lo = 0;
    let hi = 1;
    s = u;
    for (let i = 0; i < 30; i++) {
      s = (lo + hi) / 2;
      const x = curve(x1, x2, s);
      if (Math.abs(x - u) < 1e-7) break;
      if (x < u) lo = s;
      else hi = s;
    }
  }
  return curve(y1, y2, s);
}

/** The eased fraction for u in [0, 1]. `hold` is handled by the caller (the value stays until the next key). */
export function easeFraction(ease: Ease, u: number): number {
  if (ease === 'linear' || ease === 'hold') return u;
  if (typeof ease === 'string') return solveBezier(NAMED_BEZIERS[ease], u);
  return solveBezier(ease.bezier, u);
}

/**
 * The value of a keyed property at tick t (ANIMATION_ENGINE §4): the first value before the first key, the
 * last after the last; between keys the left key's ease shapes the segment.
 */
export function interpolate(keys: readonly Keyframe[], t: number): number | undefined {
  const first = keys[0];
  if (!first) return undefined;
  const num = (k: Keyframe): number => (typeof k.value === 'number' ? k.value : 0);
  if (t <= first.t) return num(first);
  const last = keys[keys.length - 1]!;
  if (t >= last.t) return num(last);
  // Binary search for the segment [a, b] with a.t <= t < b.t.
  let lo = 0;
  let hi = keys.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (keys[mid]!.t <= t) lo = mid;
    else hi = mid;
  }
  const a = keys[lo]!;
  const b = keys[hi]!;
  if (t === a.t || a.ease === 'hold') return num(a);
  const u = (t - a.t) / (b.t - a.t);
  return num(a) + (num(b) - num(a)) * easeFraction(a.ease, u);
}
