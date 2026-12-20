// The geometry of the ease graph (DEV-183, ANIM-08; INTERACTION_SPEC §3.5, P12_DEV183_UI_PROPOSAL §2). Pure functions
// in view units: the graph is a 268 × 150 box with the plot 10 px inside it, so x 0 to 1 spans 248 units and
// y 1.5 down to −0.5 spans 130 units (65 per y unit). Every allowed handle position is inside the box.
import { NAMED_BEZIERS, type Ease } from '../../../shared/evaluator';

export type Bezier4 = [number, number, number, number];

export const GRAPH = { width: 268, height: 150, inset: 10 } as const;
/** The limits the schema gives a control point (PROJECT_SCHEMA §7.11). */
export const Y_RANGE = { min: -0.5, max: 1.5 } as const;

const plotW = GRAPH.width - 2 * GRAPH.inset;
const plotH = GRAPH.height - 2 * GRAPH.inset;

/** The four numbers of an ease's curve, or null for hold, which is a step. */
export function bezierOf(ease: Ease): Bezier4 | null {
  if (ease === 'hold') return null;
  if (ease === 'linear') return [0, 0, 1, 1];
  if (typeof ease === 'string') return [...NAMED_BEZIERS[ease]];
  return [...ease.bezier];
}

/** A curve point (x 0 to 1, y −0.5 to 1.5) as a position in the box. */
export function plotPoint(x: number, y: number): { x: number; y: number } {
  return { x: GRAPH.inset + x * plotW, y: GRAPH.inset + ((Y_RANGE.max - y) / (Y_RANGE.max - Y_RANGE.min)) * plotH };
}

const round3 = (n: number): number => Math.round(n * 1000) / 1000;
const finite = (n: number): number => (Number.isFinite(n) ? n : 0);
const clamp = (n: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, n));

/** A position in the box as a curve point, limited to the allowed range and rounded to three decimals. */
export function fromPlot(vx: number, vy: number): { x: number; y: number } {
  const x = (finite(vx) - GRAPH.inset) / plotW;
  const y = Y_RANGE.max - ((finite(vy) - GRAPH.inset) / plotH) * (Y_RANGE.max - Y_RANGE.min);
  return { x: round3(clamp(x, 0, 1)), y: round3(clamp(y, Y_RANGE.min, Y_RANGE.max)) };
}

/** `handle` 0 or 1 moved by (dx, dy) in curve units, limited and rounded; the other handle stays. */
export function moveHandle(bz: Readonly<Bezier4>, handle: 0 | 1, dx: number, dy: number): Bezier4 {
  const next: Bezier4 = [...bz];
  const i = handle * 2;
  next[i] = round3(clamp(bz[i]! + dx, 0, 1));
  next[i + 1] = round3(clamp(bz[i + 1]! + dy, Y_RANGE.min, Y_RANGE.max));
  return next;
}

const n6 = (n: number): string => String(Math.round(n * 1e6) / 1e6);

/** The curve as one SVG cubic from (0, 0) to (1, 1) with the control points. Six decimals keep it exact to 1e-6. */
export function curvePath(bz: Readonly<Bezier4>): string {
  const a = plotPoint(0, 0);
  const b = plotPoint(bz[0], bz[1]);
  const c = plotPoint(bz[2], bz[3]);
  const d = plotPoint(1, 1);
  return `M ${n6(a.x)} ${n6(a.y)} C ${n6(b.x)} ${n6(b.y)}, ${n6(c.x)} ${n6(c.y)}, ${n6(d.x)} ${n6(d.y)}`;
}

/** The two lines from the end points to the handles. */
export function handleLines(bz: Readonly<Bezier4>): string {
  const a = plotPoint(0, 0);
  const b = plotPoint(bz[0], bz[1]);
  const c = plotPoint(bz[2], bz[3]);
  const d = plotPoint(1, 1);
  return `M ${n6(a.x)} ${n6(a.y)} L ${n6(b.x)} ${n6(b.y)} M ${n6(d.x)} ${n6(d.y)} L ${n6(c.x)} ${n6(c.y)}`;
}

/** Hold: flat at the start value, then up at the end. */
export const stepPath = ((): string => {
  const a = plotPoint(0, 0);
  const b = plotPoint(1, 0);
  const c = plotPoint(1, 1);
  return `M ${n6(a.x)} ${n6(a.y)} L ${n6(b.x)} ${n6(b.y)} L ${n6(c.x)} ${n6(c.y)}`;
})();

/** The readout under the graph (INTERACTION_SPEC §3.5). */
export function readoutOf(ease: Ease): string {
  const bz = bezierOf(ease);
  return bz ? `cubic-bezier(${bz.map(round3).join(', ')})` : 'hold (step)';
}

/** What a screen reader reads for a handle: both numbers. */
export const handleText = (x: number, y: number): string => `x ${round3(x)}, y ${round3(y)}`;
