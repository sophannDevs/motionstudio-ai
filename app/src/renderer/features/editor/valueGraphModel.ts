// The model of the value graph (ANIM-11, DEV-187; P12_SLICE3_PLAN). Pure functions, no React: a property's curve as
// sampled points, its key points, and the view maths for zoom, pan and fit. The curve is never re-derived: every
// point is the evaluator's own `propAt`, so what the graph draws is what playback shows (POC-12-02). A view is a
// box in pixels over a range of ticks (left to right) and of values (bottom to top).
import { TIMEBASE, type Layer } from '../../../shared/schema';
import { NUM_BOUND, propAt, type Ease, type LayerProp } from '../../../shared/evaluator';
import { Y_RANGE, bezierOf, type Bezier4 } from './easeGeometry';

export interface GraphView {
  /** The visible range: ticks on the horizontal axis, values on the vertical one (v1 is the top). */
  t0: number;
  t1: number;
  v0: number;
  v1: number;
  /** The box in pixels, and the margin inside it that the plot leaves free (as the ease graph does). */
  width: number;
  height: number;
  inset: number;
}

export interface CurvePoint {
  t: number;
  v: number;
}

export interface KeyPoint extends CurvePoint {
  keyId: string;
}

/** Limits that keep a view finite and usable [A] (P12_SLICE3_PLAN, to be confirmed in the DEV-188 proposal). */
export interface ZoomLimits {
  /** Smallest and largest visible time span, in ticks. */
  minT: number;
  maxT: number;
  /** Smallest and largest visible value span. */
  minV: number;
  maxV: number;
}

export const ZOOM_LIMITS: ZoomLimits = { minT: TIMEBASE / 10, maxT: TIMEBASE * 3600, minV: 1e-3, maxV: 2 * NUM_BOUND };

/** Time stays within a day either side of zero; value within the schema's bound. */
const T_BOUND = TIMEBASE * 86_400;

/** The smallest value span a fitted view shows, per property: pixels and degrees, then ratios [A]. */
const FLAT_SPAN: Partial<Record<LayerProp, number>> = { x: 100, y: 100, rotation: 10 };
const flatSpan = (prop: LayerProp): number => FLAT_SPAN[prop] ?? 0.2;

const clamp = (n: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, n));
const finite = (n: number, fallback = 0): number => (Number.isFinite(n) ? n : fallback);
const plotW = (v: GraphView): number => Math.max(1, v.width - 2 * v.inset);
const plotH = (v: GraphView): number => Math.max(1, v.height - 2 * v.inset);
/** A span that is never zero or not a number, so a degenerate view cannot divide by zero. */
const spanOf = (lo: number, hi: number): number => (Number.isFinite(hi - lo) && hi - lo > 0 ? hi - lo : 1);
/** False for a view that cannot be drawn or zoomed: a non-finite or empty range. */
const usable = (v: GraphView): boolean => [v.t0, v.t1, v.v0, v.v1].every(Number.isFinite) && v.t1 > v.t0 && v.v1 > v.v0;

/** The most segments one sample takes, however many are asked for. */
export const MAX_STEPS = 5000;

/** The keys of one property; an inherited name such as `constructor` is no track. */
const keysOfProp = (layer: Layer, prop: string): Layer['anim'][string]['keys'] => (Object.hasOwn(layer.anim, prop) ? layer.anim[prop]!.keys : []);

/** The numeric keys of one property, in time order. Keys that hold something else (a picture id) are left out. */
export function keyPoints(layer: Layer, prop: LayerProp): KeyPoint[] {
  const out: KeyPoint[] = [];
  for (const k of keysOfProp(layer, prop)) if (typeof k.value === 'number') out.push({ keyId: k.id, t: k.t, v: k.value });
  return out;
}

/**
 * The ticks to sample over [t0, t1]: both ends, `steps` evenly spaced ticks, every key, and the tick just before each
 * key. That last one makes a step (Hold, or any quick change) a near-vertical line instead of a slope that was never
 * played. Whole ticks only, sorted, without repeats.
 */
export function sampleTicks(layer: Layer, prop: LayerProp, t0: number, t1: number, steps: number): number[] {
  if (!Number.isFinite(t0) || !Number.isFinite(t1)) return [];
  const lo = Math.round(Math.min(t0, t1));
  const hi = Math.round(Math.max(t0, t1));
  const set = new Set<number>([lo, hi]);
  const n = clamp(Math.floor(finite(steps, 1)), 1, MAX_STEPS);
  for (let i = 1; i < n; i++) set.add(Math.round(lo + ((hi - lo) * i) / n));
  for (const k of keysOfProp(layer, prop)) {
    if (k.t >= lo && k.t <= hi) set.add(k.t);
    if (k.t - 1 >= lo && k.t - 1 <= hi) set.add(k.t - 1);
  }
  return [...set].sort((a, b) => a - b);
}

/** The curve over [t0, t1] as points. Each value is the evaluator's `propAt` at that tick, clamped as playback is. */
export function sampleCurve(layer: Layer, prop: LayerProp, t0: number, t1: number, steps: number): CurvePoint[] {
  return sampleTicks(layer, prop, t0, t1, steps).map((t) => ({ t, v: propAt(layer, prop, t) }));
}

/** How many segments to sample for a plot this wide: about one per two pixels, between 16 and 600. */
export const stepsFor = (v: GraphView): number => clamp(Math.round(plotW(v) / 2), 16, 600);

/** A time and value as a position in the box (y grows downward). */
export function toView(view: GraphView, t: number, v: number): { x: number; y: number } {
  return {
    x: view.inset + ((t - view.t0) / spanOf(view.t0, view.t1)) * plotW(view),
    y: view.inset + ((view.v1 - v) / spanOf(view.v0, view.v1)) * plotH(view),
  };
}

/** A position in the box as a time and value. The inverse of `toView`, not clamped to any property limit. */
export function fromView(view: GraphView, x: number, y: number): { t: number; v: number } {
  return {
    t: view.t0 + ((finite(x) - view.inset) / plotW(view)) * spanOf(view.t0, view.t1),
    v: view.v1 - ((finite(y) - view.inset) / plotH(view)) * spanOf(view.v0, view.v1),
  };
}

const n3 = (n: number): string => String(Math.round(n * 1000) / 1000);

/** The curve as an SVG polyline path in box coordinates; empty for no points. */
export function curvePath(view: GraphView, points: readonly CurvePoint[]): string {
  return points
    .map((p, i) => {
      const { x, y } = toView(view, p.t, p.v);
      return `${i === 0 ? 'M' : 'L'} ${n3(x)} ${n3(y)}`;
    })
    .join(' ');
}

/** Moves a range so it lies inside [-bound, bound] without changing its span; a span wider than the bound allows is cut to it. */
function shiftInto(lo: number, hi: number, bound: number): [number, number] {
  if (hi - lo >= 2 * bound) return [-bound, bound];
  if (hi > bound) return [lo - (hi - bound), bound];
  if (lo < -bound) return [-bound, hi + (-bound - lo)];
  return [lo, hi];
}

/**
 * Zooms about an anchor: the time span and the value span are multiplied by `ft` and `fv` (below 1 zooms in), limited
 * by `limits`, and the anchor stays at the same place in the box. A factor that is not a positive number is ignored.
 */
export function zoomView(view: GraphView, ft: number, fv: number, anchor: { t: number; v: number }, limits: ZoomLimits = ZOOM_LIMITS): GraphView {
  // A view that cannot be drawn, or an anchor that is not a place, is left as it is.
  if (!usable(view) || !Number.isFinite(anchor.t) || !Number.isFinite(anchor.v)) return view;
  const spanT = view.t1 - view.t0;
  const spanV = view.v1 - view.v0;
  const nT = clamp(spanT * (ft > 0 && Number.isFinite(ft) ? ft : 1), limits.minT, limits.maxT);
  const nV = clamp(spanV * (fv > 0 && Number.isFinite(fv) ? fv : 1), limits.minV, limits.maxV);
  const rT = (anchor.t - view.t0) / spanT;
  const rV = (view.v1 - anchor.v) / spanV;
  const [t0, t1] = shiftInto(anchor.t - rT * nT, anchor.t - rT * nT + nT, T_BOUND);
  const top = anchor.v + rV * nV;
  const [v0, v1] = shiftInto(top - nV, top, NUM_BOUND);
  return { ...view, t0, t1, v0, v1 };
}

/** Pans by a drag of (dx, dy) pixels: the content follows the pointer. The spans do not change. */
export function panView(view: GraphView, dx: number, dy: number): GraphView {
  if (!usable(view)) return view;
  const dt = (finite(dx) / plotW(view)) * (view.t1 - view.t0);
  const dv = (finite(dy) / plotH(view)) * (view.v1 - view.v0);
  const [t0, t1] = shiftInto(view.t0 - dt, view.t1 - dt, T_BOUND);
  const [v0, v1] = shiftInto(view.v0 + dv, view.v1 + dv, NUM_BOUND);
  return { ...view, t0, t1, v0, v1 };
}

export const FIT_PAD = 0.1;

/**
 * A view that frames the keys (all of them, or only those in `only`) and the curve between them, so an overshoot is
 * visible. The value range is padded by 10 %; a property that stays flat shows a span that suits it. With no key
 * the view shows the first second around the base value.
 */
export function fitView(layer: Layer, prop: LayerProp, box: Pick<GraphView, 'width' | 'height' | 'inset'>, only?: ReadonlySet<string>): GraphView {
  const all = keyPoints(layer, prop);
  // An `only` set that matches no key frames all the keys, not the empty view.
  const chosen = only && only.size > 0 ? all.filter((k) => only.has(k.keyId)) : all;
  const pts = chosen.length > 0 ? chosen : all;
  let t0 = pts.length > 0 ? pts[0]!.t : 0;
  let t1 = pts.length > 0 ? pts[pts.length - 1]!.t : TIMEBASE;
  if (pts.length === 0) {
    // No key: the first second, unpadded.
  } else if (t1 - t0 < ZOOM_LIMITS.minT) {
    const mid = (t0 + t1) / 2;
    t0 = mid - TIMEBASE / 2;
    t1 = mid + TIMEBASE / 2;
  } else {
    const pad = (t1 - t0) * 0.05;
    t0 -= pad;
    t1 += pad;
  }
  [t0, t1] = shiftInto(t0, t1, T_BOUND);
  if (t1 - t0 > ZOOM_LIMITS.maxT) t1 = t0 + ZOOM_LIMITS.maxT;
  const curve = sampleCurve(layer, prop, t0, t1, 120);
  // The sample includes every key of the range, so the keys' own values are inside it.
  let lo = Infinity;
  let hi = -Infinity;
  for (const p of curve) {
    lo = Math.min(lo, p.v);
    hi = Math.max(hi, p.v);
  }
  const min = flatSpan(prop);
  if (hi - lo < min) {
    const mid = (hi + lo) / 2;
    lo = mid - min / 2;
    hi = mid + min / 2;
  } else {
    const pad = (hi - lo) * FIT_PAD;
    lo -= pad;
    hi += pad;
  }
  const [v0, v1] = shiftInto(lo, hi, NUM_BOUND);
  return { t0, t1, v0, v1, width: box.width, height: box.height, inset: box.inset };
}

// ---- several properties, handles and the marquee (DEV-189; P12_DEV189_UI_PROPOSAL) ----

/** The segment from a key to the next one: the keys, and the first key's ease, which shapes it. */
export interface Segment {
  a: KeyPoint;
  b: KeyPoint;
  ease: Ease;
}

/** The segment after a key, or null for the last key, a missing key, or a key that holds something other than a number. */
export function segmentAfter(layer: Layer, prop: LayerProp, keyId: string): Segment | null {
  const keys = keysOfProp(layer, prop)
    .filter((k) => typeof k.value === 'number')
    .sort((p, q) => p.t - q.t);
  const i = keys.findIndex((k) => k.id === keyId);
  const a = keys[i];
  const b = keys[i + 1];
  if (i < 0 || !a || !b) return null;
  return { a: { keyId: a.id, t: a.t, v: a.value as number }, b: { keyId: b.id, t: b.t, v: b.value as number }, ease: a.ease };
}

/** A segment under this many plot pixels high is flat for the handles: the pointer cannot place y on it [A]. */
export const FLAT_PX = 4;

/** True when the two values are the same or too close for a pointer to tell y apart at this view. */
export function isFlatSegment(seg: Segment, view: GraphView): boolean {
  const dv = seg.b.v - seg.a.v;
  if (dv === 0) return true;
  return (Math.abs(dv) / spanOf(view.v0, view.v1)) * plotH(view) < FLAT_PX;
}

/** The two handles of a segment's ease in time and value, or null for Hold, which has none. */
export function handlesOf(seg: Segment): [CurvePoint, CurvePoint] | null {
  const bz = bezierOf(seg.ease);
  if (!bz) return null;
  const dt = seg.b.t - seg.a.t;
  const dv = seg.b.v - seg.a.v;
  return [
    { t: seg.a.t + bz[0] * dt, v: seg.a.v + bz[1] * dv },
    { t: seg.a.t + bz[2] * dt, v: seg.a.v + bz[3] * dv },
  ];
}

const round3 = (n: number): number => Math.round(n * 1000) / 1000;

/**
 * The ease a handle dragged to (t, v) gives: x and y of that handle from the pointer, limited to the schema's range and
 * rounded to three decimals; the other handle stays. On a flat segment y cannot be read from the pointer and stays.
 */
export function dragHandle(seg: Segment, bz: Readonly<Bezier4>, handle: 0 | 1, t: number, v: number, flat: boolean): Bezier4 {
  const dt = seg.b.t - seg.a.t;
  const dv = seg.b.v - seg.a.v;
  const next: Bezier4 = [...bz];
  const i = handle * 2;
  if (dt > 0) next[i] = round3(clamp((finite(t) - seg.a.t) / dt, 0, 1));
  if (!flat && dv !== 0) next[i + 1] = round3(clamp((finite(v) - seg.a.v) / dv, Y_RANGE.min, Y_RANGE.max));
  return next;
}

/** The range of a property's key values and the view that maps it onto a plot's height, for a dimmed curve. */
export function dimmedView(layer: Layer, prop: LayerProp, view: GraphView): GraphView {
  const vs = keyPoints(layer, prop).map((k) => k.v);
  const lo = vs.length ? Math.min(...vs) : 0;
  const hi = vs.length ? Math.max(...vs) : 1;
  const span = hi - lo;
  if (!(span > 0)) return { ...view, v0: lo - 0.5, v1: lo + 0.5 };
  return { ...view, v0: lo - span * FIT_PAD, v1: hi + span * FIT_PAD };
}

/** The ids of the points inside a rectangle given in box pixels (any two corners). */
export function keysInRect(view: GraphView, points: readonly KeyPoint[], a: { x: number; y: number }, b: { x: number; y: number }): string[] {
  const x0 = Math.min(a.x, b.x);
  const x1 = Math.max(a.x, b.x);
  const y0 = Math.min(a.y, b.y);
  const y1 = Math.max(a.y, b.y);
  return points
    .filter((k) => {
      const p = toView(view, k.t, k.v);
      return p.x >= x0 && p.x <= x1 && p.y >= y0 && p.y <= y1;
    })
    .map((k) => k.keyId);
}
