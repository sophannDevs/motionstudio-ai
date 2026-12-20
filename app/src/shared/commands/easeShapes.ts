// Curve shapes (ANIM-09, DEV-184). Back in, out and in-out are named custom curves, so a shape is an ordinary
// `ease.bezier`. Bounce and elastic need several keys: the bake adds ordinary keys between a key and the next,
// whose custom eases trace the curve. A key's next key is the very next one on its track, so no key lies between
// them: a bake only adds keys and changes the start key's ease. Only ordinary keys are written, so the saved project has no
// new structure and the evaluator is unchanged (DEC-046; P12_SLICE2_PLAN). A bake is a plan (what would be written,
// or why not) plus a recipe that runs the same plan on the draft, so a refused plan writes nothing.
import type { Draft } from 'immer';
import { LAYER_PROPS, PART_PROPS, TIMEBASE, type Layer, type ProjectDocument } from '../schema';
import { clampFor, interpolate, type Ease, type LayerProp } from '../evaluator';
import { snapTick } from '../time';
import { clampRotation } from './characters';
import { isLocked } from './layers';
import { MAX_PASTE_KEYS } from './keyTools';
import { propsFor, type KeyRef } from './keys';

type Doc = Draft<ProjectDocument>;
type Recipe = (d: Doc) => void;
type Bz = readonly [number, number, number, number];

/** The shortest segment a bake works on, in frames [A] (P12_DEV184_UI_PROPOSAL, approved 2026-12-20). */
export const MIN_BAKE_FRAMES = 12;
/** The most keys one segment gets [A]. */
export const MAX_BAKE_KEYS = 16;
/** The most keys one bake writes over all its segments (the same cap as a paste). */
export const MAX_BAKE_TOTAL = MAX_PASTE_KEYS;

// ---------- Back: a named custom curve ----------

export type ShapeId = 'backIn' | 'backOut' | 'backInOut';

export interface EaseShape {
  id: ShapeId;
  name: string;
  /** x within 0 to 1 and y within −0.5 to 1.5, the custom curve's limits (INTERACTION_SPEC §3.5). */
  bezier: Bz;
}

/** Back out overshoots its end by about 8 % (peak 1.08, sampled once); Back in is its mirror image. In-out values [A]. */
export const EASE_SHAPES: readonly EaseShape[] = [
  { id: 'backIn', name: 'Back in', bezier: [0.36, 0, 0.66, -0.5] },
  { id: 'backOut', name: 'Back out', bezier: [0.34, 1.5, 0.64, 1] },
  { id: 'backInOut', name: 'Back in-out', bezier: [0.68, -0.5, 0.32, 1.5] },
];

export const shapeById = (id: string): EaseShape | undefined => EASE_SHAPES.find((s) => s.id === id);

/** The shape a curve equals exactly, or undefined (a dragged handle makes it an ordinary custom curve). */
export function shapeOf(ease: Ease): EaseShape | undefined {
  if (typeof ease === 'string') return undefined;
  return EASE_SHAPES.find((s) => s.bezier.every((v, i) => v === ease.bezier[i]));
}

export const shapeEase = (s: EaseShape): Ease => ({ bezier: [...s.bezier] as [number, number, number, number] });

// ---------- Bounce and elastic: textbook curves ----------

export type BakeKind = 'bounce' | 'elastic';

/** The textbook ease-out bounce (a chain of parabolas), 0 at u = 0 and 1 at u = 1. */
export function bounceAt(u: number): number {
  const n = 7.5625;
  const d = 2.75;
  if (u <= 0) return 0;
  if (u >= 1) return 1;
  if (u < 1 / d) return n * u * u;
  if (u < 2 / d) return n * (u - 1.5 / d) ** 2 + 0.75;
  if (u < 2.5 / d) return n * (u - 2.25 / d) ** 2 + 0.9375;
  return n * (u - 2.625 / d) ** 2 + 0.984375;
}

const ELASTIC_A = (2 * Math.PI) / 3;

/** The textbook ease-out elastic (a damped sine). It ends 0.05 % above 1; the bake lands on 1. */
export function elasticAt(u: number): number {
  if (u <= 0) return 0;
  if (u >= 1) return 1;
  return 2 ** (-10 * u) * Math.sin((10 * u - 0.75) * ELASTIC_A) + 1;
}

/** A parabola y = x² and its mirror, as cubic Béziers with x(s) = s (degree elevation), so they are exact. */
const IN_QUAD: Bz = [1 / 3, 0, 2 / 3, 1 / 3];
const OUT_QUAD: Bz = [1 / 3, 2 / 3, 2 / 3, 1];
/** Sine ease-in-out and ease-out, for the half-waves of the short elastic bake (an approximation). */
const SINE_IN_OUT: Bz = [0.37, 0, 0.63, 1];
const SINE_OUT: Bz = [0.39, 0.575, 0.565, 1];
/**
 * The long elastic bake keys the damped sine's crossings of 1 and its extremes. These three Béziers were fitted by
 * a numeric search against the textbook curve on its own pieces (0 to the first crossing; crossing to extreme;
 * extreme to crossing); the fit leaves at most 0.0011 of a piece's own range (DEV-184 record).
 */
const ELASTIC_START: Bz = [0.3185, 0.1678, 0.6218, 0.6436];
const ELASTIC_RISE: Bz = [0.2547, 0.5048, 0.5757, 1.0034];
const ELASTIC_FALL: Bz = [0.3193, -0.0045, 0.6694, 0.6578];
/** Elastic extremes and crossings smaller than this are left out (they are below what a frame shows). */
const ELASTIC_MIN_AMPLITUDE = 0.005;

/** One inserted key in the curve's own units: `u` along the segment, `f` the fraction of the value change. */
interface Anchor {
  u: number;
  f: number;
}

/** A curve as anchors between the ends and the Bézier of each piece (anchors.length + 1 pieces). */
interface Shape {
  anchors: Anchor[];
  pieces: Bz[];
}

const D = 2.75;
/** Bounce: contacts (f = 1) and the tops of each rebound, in order; a prefix ending at a contact is a shorter bounce. */
const BOUNCE_ANCHORS: Anchor[] = [
  { u: 1 / D, f: 1 },
  { u: 1.5 / D, f: 0.75 },
  { u: 2 / D, f: 1 },
  { u: 2.25 / D, f: 0.9375 },
  { u: 2.5 / D, f: 1 },
  { u: 2.625 / D, f: 0.984375 },
];
const BOUNCE_PIECES: Bz[] = [IN_QUAD, OUT_QUAD, IN_QUAD, OUT_QUAD, IN_QUAD, OUT_QUAD, IN_QUAD];
/** How many anchors each bounce keeps, longest first; each ends at a contact except the full one. */
const BOUNCE_PREFIXES = [6, 5, 3, 1] as const;

/** The damped sine's extremes (closed form: tan θ = a / ln 2, θ = a(10u − 0.75)) and crossings of 1 (θ = kπ). */
function elasticParts(): { extremes: Anchor[]; crossings: Anchor[] } {
  const base = Math.atan(ELASTIC_A / Math.LN2);
  const at = (theta: number) => (theta / ELASTIC_A + 0.75) / 10;
  const extremes: Anchor[] = [];
  for (let k = 0; ; k++) {
    const u = at(base + k * Math.PI);
    if (u >= 1 || Math.abs(elasticAt(u) - 1) < ELASTIC_MIN_AMPLITUDE) break;
    extremes.push({ u, f: elasticAt(u) });
  }
  const crossings: Anchor[] = [];
  for (let k = 0; ; k++) {
    const u = at(k * Math.PI);
    if (u >= 1 || (k > 0 && 2 ** (-10 * u) < ELASTIC_MIN_AMPLITUDE)) break;
    crossings.push({ u, f: 1 });
  }
  return { extremes, crossings };
}

/** The long elastic: every crossing and extreme, each piece a fitted quarter-wave. */
function elasticLong(): Shape {
  const { extremes, crossings } = elasticParts();
  const all = [...extremes.map((a) => ({ ...a, extreme: true })), ...crossings.map((a) => ({ ...a, extreme: false }))].sort((p, q) => p.u - q.u);
  const pieces: Bz[] = [ELASTIC_START];
  for (const a of all) pieces.push(a.extreme ? ELASTIC_FALL : ELASTIC_RISE);
  return { anchors: all.map(({ u, f }) => ({ u, f })), pieces };
}

/** The short elastic, for segments too short for the long one: the extremes only, each piece a sine half-wave. */
function elasticShort(): Shape {
  const { extremes } = elasticParts();
  return { anchors: extremes, pieces: [SINE_OUT, ...extremes.map(() => SINE_IN_OUT)] };
}

const ELASTIC_LEVELS: readonly Shape[] = [elasticLong(), elasticShort()];

/** The keys of a curve laid on a segment, snapped to the frame grid, or null when two would meet. */
function lay(shape: Shape, tA: number, tB: number, fps: number): Laid | null {
  const out: Laid = [];
  let prev = tA;
  for (let i = 0; i < shape.anchors.length; i++) {
    const a = shape.anchors[i]!;
    const t = snapTick(tA + a.u * (tB - tA), fps);
    if (t <= prev || t >= tB) return null;
    out.push({ t, f: a.f, ease: shape.pieces[i]! });
    prev = t;
  }
  return out;
}

// ---------- the bake plan ----------

export type BakeSkip = 'noNext' | 'hold' | 'short' | 'flat' | 'other';

export interface BakeItem {
  layerId: string;
  prop: string;
  /** The key the bake starts from: its ease becomes the first piece's. */
  keyId: string;
  first: Ease;
  keys: { t: number; value: number; ease: Ease }[];
}

export interface BakePlan {
  items: BakeItem[];
  skipped: Record<BakeSkip, number>;
  added: number;
  /** A value was held at its property's limit (elastic overshoots). */
  limited: boolean;
  /** Why nothing is written, or null. */
  problem: string | null;
}

const bz = (b: Bz | 'linear'): Ease => (b === 'linear' ? 'linear' : { bezier: [...b] as [number, number, number, number] });

/** The schema's bound on a number (`Num`, project.ts): a baked overshoot may not pass it, or the file would not save. */
const NUM_BOUND = 1e9;

/**
 * A value kept inside what its property allows: layer limits, a part's rotation limits (absolute, so the rest
 * pose is added back first; a part key stores an offset from rest), and the schema's number bound. Null when the
 * property is not one a bake can write.
 */
function limit(layer: Layer, doc: ProjectDocument, prop: string, v: number): number | null {
  let out: number;
  if ((LAYER_PROPS as readonly string[]).includes(prop)) {
    if (!propsFor(layer).includes(prop as LayerProp)) return null;
    out = clampFor(layer, prop as LayerProp, v);
  } else {
    const segs = prop.split('.');
    if (segs[0] !== 'part' || segs.length !== 3 || !(PART_PROPS as readonly string[]).includes(segs[2]!)) return null;
    const rig = layer.characterId !== undefined ? doc.entities.characters[layer.characterId]?.rig : undefined;
    const part = rig && Object.hasOwn(rig.parts, segs[1]!) ? rig.parts[segs[1]!] : undefined;
    if (!part) return null;
    out = segs[2] === 'rotation' ? clampRotation(part, part.rest.rotation + v).value - part.rest.rotation : v;
  }
  return Math.max(-NUM_BOUND, Math.min(NUM_BOUND, out));
}

const SKIP_TEXT: Record<BakeSkip, (n: number) => string> = {
  noNext: (n) => `${n} ${n === 1 ? 'has' : 'have'} no later keyframe`,
  hold: (n) => `${n} ${n === 1 ? 'is a Hold' : 'are Holds'}`,
  short: (n) => `${n} ${n === 1 ? 'is' : 'are'} shorter than ${MIN_BAKE_FRAMES} frames`,
  flat: (n) => `${n} ${n === 1 ? 'has' : 'have'} the same value as the next key`,
  other: (n) => `${n} cannot be baked`,
};

/** "2 have no later keyframe, 1 is a Hold" for the skipped keys, or '' when none were skipped. */
export function skipText(skipped: Readonly<Record<BakeSkip, number>>): string {
  return (Object.keys(SKIP_TEXT) as BakeSkip[])
    .filter((k) => skipped[k] > 0)
    .map((k) => SKIP_TEXT[k](skipped[k]))
    .join(', ');
}

const noSkips = (): Record<BakeSkip, number> => ({ noNext: 0, hold: 0, short: 0, flat: 0, other: 0 });

/**
 * What a bake would write for the keys: for each key that has a later key, is not a Hold, spans at least
 * MIN_BAKE_FRAMES and changes the value, keys are added between it and the next. Bounce keeps as many of
 * its three rebounds as the frames allow, so a short segment gets a shorter bounce.
 */
export function bakePlan(doc: ProjectDocument, refs: readonly KeyRef[], kind: BakeKind): BakePlan {
  const fps = doc.settings.fps;
  const plan: BakePlan = { items: [], skipped: noSkips(), added: 0, limited: false, problem: null };
  const seen = new Set<string>();
  const locked: string[] = [];
  for (const r of refs) {
    const id = `${r.layerId}\u0000${r.prop}\u0000${r.keyId}`;
    if (seen.has(id) || r.prop.startsWith('swap.')) continue;
    seen.add(id);
    const layer = doc.entities.layers[r.layerId];
    const keys = layer && Object.hasOwn(layer.anim, r.prop) ? layer.anim[r.prop]?.keys : undefined;
    const i = keys ? keys.findIndex((k) => k.id === r.keyId) : -1;
    if (!layer || !keys || i < 0) continue;
    if (isLocked(doc, layer.id)) {
      if (!locked.includes(layer.name)) locked.push(layer.name);
      continue;
    }
    const a = keys[i]!;
    const b = keys[i + 1];
    if (!b) plan.skipped.noNext++;
    else if (a.ease === 'hold') plan.skipped.hold++;
    else if (typeof a.value !== 'number' || typeof b.value !== 'number') plan.skipped.other++;
    else if (b.t - a.t < (MIN_BAKE_FRAMES * TIMEBASE) / fps - 1) plan.skipped.short++;
    else if (a.value === b.value) plan.skipped.flat++;
    else {
      const laid = kind === 'elastic' ? elasticLaid(a.t, b.t, fps) : bounceLaid(a.t, b.t, fps);
      // A segment of MIN_BAKE_FRAMES or more always fits a layout (tested for every length to 300 frames); this is a guard.
      if (!laid || laid.length === 0 || laid.length > MAX_BAKE_KEYS) {
        plan.skipped.other++;
        continue;
      }
      const made: BakeItem['keys'] = [];
      let ok = true;
      for (let j = 0; j < laid.length; j++) {
        const raw = a.value + (b.value - a.value) * laid[j]!.f;
        const value = limit(layer as Layer, doc, r.prop, raw);
        if (value === null) {
          ok = false;
          break;
        }
        if (value !== raw) plan.limited = true;
        // The piece after anchor j belongs to anchor j; the piece before it is the previous anchor's (or the start key's).
        made.push({ t: laid[j]!.t, value, ease: bz(laid[j + 1] ? laid[j + 1]!.ease : lastEase(kind, laid)) });
      }
      if (!ok) {
        plan.skipped.other++;
        continue;
      }
      plan.items.push({ layerId: r.layerId, prop: r.prop, keyId: a.id, first: bz(laid[0]!.ease), keys: made });
      plan.added += made.length;
      // Past the cap nothing is written, so stop planning (a rig keyed everywhere would cost much for a refusal).
      if (plan.added > MAX_BAKE_TOTAL) break;
    }
  }
  if (locked.length > 0) plan.problem = locked.length === 1 ? `“${locked[0]}” is locked.` : `${locked.length} layers are locked.`;
  else if (plan.items.length === 0) {
    const why = skipText(plan.skipped);
    plan.problem = why === '' ? 'No keyframe here can be baked.' : `Nothing to bake: ${why}.`;
  } else if (plan.added > MAX_BAKE_TOTAL) plan.problem = `This would write ${plan.added} keys; one bake writes at most ${MAX_BAKE_TOTAL}.`;
  return plan;
}

/** The piece that runs from the last inserted key to the segment's end key. */
function lastEase(kind: BakeKind, laid: readonly { f: number }[]): Bz | 'linear' {
  if (kind === 'elastic') return laid.length > ELASTIC_LEVELS[1]!.anchors.length ? (laid[laid.length - 1]!.f === 1 ? ELASTIC_RISE : ELASTIC_FALL) : SINE_IN_OUT;
  // A bounce that stops at a contact rests at the end value; the full bounce ends on its last parabola.
  return laid.length === BOUNCE_ANCHORS.length ? IN_QUAD : 'linear';
}

type Laid = { t: number; f: number; ease: Bz | 'linear' }[];

/** The largest difference from the textbook curve over 101 points of the segment, as a fraction of the value change. */
function distance(kind: BakeKind, laid: Laid, tA: number, tB: number): number {
  const keys = [{ id: 's', t: tA, value: 0, ease: bz(laid[0]!.ease) }];
  laid.forEach((p, j) => keys.push({ id: `k${j}`, t: p.t, value: p.f, ease: bz(laid[j + 1] ? laid[j + 1]!.ease : lastEase(kind, laid)) }));
  keys.push({ id: 'e', t: tB, value: 1, ease: 'linear' });
  let worst = 0;
  for (let i = 0; i <= 100; i++) {
    const t = Math.round(tA + ((tB - tA) * i) / 100);
    const u = (t - tA) / (tB - tA);
    worst = Math.max(worst, Math.abs((interpolate(keys, t) ?? 0) - (kind === 'bounce' ? bounceAt(u) : elasticAt(u))));
  }
  return worst;
}

/** Of the candidate layouts that fit the frames, the one closest to the textbook curve (ties keep the earlier, fuller one). */
function closest(kind: BakeKind, shapes: readonly Shape[], tA: number, tB: number, fps: number): Laid | null {
  let best: Laid | null = null;
  let bestD = Infinity;
  for (const shape of shapes) {
    const laid = lay(shape, tA, tB, fps);
    if (!laid) continue;
    const d = distance(kind, laid, tA, tB);
    if (d < bestD) {
      best = laid;
      bestD = d;
    }
  }
  return best;
}

const BOUNCE_LEVELS: readonly Shape[] = BOUNCE_PREFIXES.map((n) => ({ anchors: BOUNCE_ANCHORS.slice(0, n), pieces: BOUNCE_PIECES.slice(0, n + 1) }));
const elasticLaid = (tA: number, tB: number, fps: number) => closest('elastic', ELASTIC_LEVELS, tA, tB, fps);
const bounceLaid = (tA: number, tB: number, fps: number) => closest('bounce', BOUNCE_LEVELS, tA, tB, fps);

/** Runs the bake plan on the draft: the start key's ease, and the new keys between it and the next, in order. */
export const bakeEase =
  (refs: readonly KeyRef[], kind: BakeKind, newId: () => string): Recipe =>
  (d) => {
    const plan = bakePlan(d as ProjectDocument, refs, kind);
    if (plan.problem !== null) return;
    for (const item of plan.items) {
      const owner = d.entities.layers[item.layerId];
      const track = owner && Object.hasOwn(owner.anim, item.prop) ? owner.anim[item.prop] : undefined;
      if (!track) continue;
      const start = track.keys.find((k) => k.id === item.keyId);
      if (!start) continue;
      start.ease = item.first;
      for (const k of item.keys) track.keys.push({ id: newId(), t: k.t, value: k.value, ease: k.ease });
      track.keys.sort((x, y) => x.t - y.t);
    }
  };
