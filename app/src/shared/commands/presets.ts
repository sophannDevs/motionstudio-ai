// Motion presets (ANIM-04; DD-21; ANIMATION_ENGINE §8). Applying a preset bakes editable keys over its range,
// as one undo step named after the preset; nothing of the preset stays in the project (the MVP schema keeps
// `entities.presets` empty, PROJECT_SCHEMA §15). The list is PQ-08's: the three presets of the design that apply
// to every layer kind (M8_PLAN, Needs approval 4).
import type { Draft } from 'immer';
import { TIMEBASE, type Layer, type ProjectDocument } from '../schema';
import { clampFor, propAt, type Ease, type LayerProp } from '../evaluator';
import { snapTick } from '../time';
import { isLocked } from './layers';

type Doc = Draft<ProjectDocument>;
type Recipe = (d: Doc) => void;

export type PresetId = 'slide-in' | 'fade-out' | 'bounce';
/** The direction the layer travels in. */
export type PresetDirection = 'left' | 'right' | 'up' | 'down';

export interface PresetSettings {
  /** 0.25 to 2: the preset takes its length divided by the speed. */
  speed: number;
  /** 1 to 10 cycles, end to end (Bounce only; the design's ∞ cannot be baked [A]). */
  loops: number;
  direction: PresetDirection;
}

/** One key of a cycle: `u` is 0 to 1 across it; offsets are fractions of the layer's size along the direction. */
interface PresetKey {
  u: number;
  ease: Ease;
  /** Moved this fraction of the layer's width (left, right) or height (up, down) along the direction. */
  offset?: number;
  /** The layer's opacity at t0, multiplied by this. */
  opacity?: number;
}

export interface MotionPreset {
  id: PresetId;
  name: string;
  category: 'entrance' | 'exit' | 'loop';
  /** One cycle at speed 1, from the design (`design/prototype/project/Library.dc.html`). */
  seconds: number;
  loops: boolean;
  defaultDirection: PresetDirection;
  /** What the preset does and how its settings change the keys (ANIM-04 AC2). */
  summary: string;
  keys: readonly PresetKey[];
}

export const PRESET_SPEED = { min: 0.25, max: 2 } as const;
export const PRESET_LOOPS = { min: 1, max: 10 } as const;
export const PRESET_DIRECTIONS: readonly PresetDirection[] = ['left', 'right', 'up', 'down'];

/**
 * The design's motion (Library.dc.html): Slide in is `fadein` (opacity 0 and −40 % along x, then as placed from
 * 60 %, ease-out); Fade out is `fadeout` (opacity to 0 while moving 40 %, ease-in); My bounce path is `jump`
 * (30 % up at 40 % of the cycle, back at the end, ease-in-out).
 */
export const MOTION_PRESETS: readonly MotionPreset[] = [
  {
    id: 'slide-in',
    name: 'Slide in',
    category: 'entrance',
    seconds: 0.6,
    loops: false,
    defaultDirection: 'right',
    summary: 'Fades in while sliding 40 % of its size into place, in the chosen direction. Speed shortens or lengthens the 0.6 s.',
    keys: [
      { u: 0, ease: 'out', offset: -0.4, opacity: 0 },
      { u: 0.6, ease: 'linear', offset: 0, opacity: 1 },
      { u: 1, ease: 'linear', offset: 0, opacity: 1 },
    ],
  },
  {
    id: 'fade-out',
    name: 'Fade out',
    category: 'exit',
    seconds: 0.5,
    loops: false,
    defaultDirection: 'right',
    summary: 'Fades out while moving 40 % of its size in the chosen direction. Speed shortens or lengthens the 0.5 s.',
    keys: [
      { u: 0, ease: 'in', offset: 0, opacity: 1 },
      { u: 1, ease: 'linear', offset: 0.4, opacity: 0 },
    ],
  },
  {
    id: 'bounce',
    name: 'Bounce',
    category: 'loop',
    seconds: 1.4,
    loops: true,
    defaultDirection: 'up',
    summary: 'Jumps 30 % of its size in the chosen direction and back, once per cycle. Speed shortens or lengthens the 1.4 s cycle; loops repeat it.',
    keys: [
      { u: 0, ease: 'inOut', offset: 0 },
      { u: 0.4, ease: 'inOut', offset: 0.3 },
      { u: 1, ease: 'linear', offset: 0 },
    ],
  },
];

export const presetById = (id: string): MotionPreset | undefined => MOTION_PRESETS.find((p) => p.id === id);

export const defaultSettings = (p: MotionPreset): PresetSettings => ({ speed: 1, loops: 1, direction: p.defaultDirection });

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** The settings a preset uses: speed and loops in range (loops only for looping presets), a known direction. */
export function normalizeSettings(p: MotionPreset, s: Partial<PresetSettings>): PresetSettings {
  const speed = Number.isFinite(s.speed) ? clamp(s.speed!, PRESET_SPEED.min, PRESET_SPEED.max) : 1;
  const loops = p.loops && Number.isFinite(s.loops) ? clamp(Math.round(s.loops!), PRESET_LOOPS.min, PRESET_LOOPS.max) : 1;
  const direction = s.direction && PRESET_DIRECTIONS.includes(s.direction) ? s.direction : p.defaultDirection;
  return { speed, loops, direction };
}

/** The range the keys cover, in ticks: `loops × seconds / speed`, from the start, on the frame grid. */
export function presetRange(p: MotionPreset, s: PresetSettings, start: number, fps: number): { start: number; end: number } {
  const t0 = snapTick(start, fps);
  return { start: t0, end: snapTick(t0 + (s.loops * p.seconds * TIMEBASE) / s.speed, fps) };
}

/** The properties a preset keys: position along its direction, and opacity when it fades. */
export function presetProps(p: MotionPreset, direction: PresetDirection): LayerProp[] {
  const axis: LayerProp = direction === 'left' || direction === 'right' ? 'x' : 'y';
  return p.keys.some((k) => k.opacity !== undefined) ? [axis, 'opacity'] : [axis];
}

/** Why the preset cannot be applied to the layer, or null. */
export function presetProblem(doc: ProjectDocument, layerId: string | null | undefined): string | null {
  const l = layerId ? doc.entities.layers[layerId] : undefined;
  if (!l) return 'Select a layer to apply a preset to.';
  if (l.kind === 'camera') return 'Presets do not apply to the camera.';
  if (isLocked(doc, l.id)) return `“${l.name}” is locked.`;
  return null;
}

/** The size the offsets are fractions of, in the layer's parent space; groups (no content) use a quarter of the canvas [A]. */
export function presetSize(layerWidth: number, layerHeight: number, scaleX: number, scaleY: number, canvas: { width: number; height: number }) {
  const w = Math.abs(layerWidth * scaleX);
  const h = Math.abs(layerHeight * scaleY);
  return w > 0 && h > 0 ? { width: w, height: h } : { width: canvas.width / 4, height: canvas.height / 4 };
}

export interface ApplyPreset {
  layerId: string;
  preset: MotionPreset;
  settings: Partial<PresetSettings>;
  /** The playhead: the first key lands here, on the frame grid. */
  start: number;
  /** The layer's size in its parent's space (presetSize). */
  size: { width: number; height: number };
  newId: () => string;
}

/**
 * Bakes the preset into keys on the layer (ANIMATION_ENGINE §8): values are relative to the layer at the start
 * (positions move from where it is, opacity scales what it has); existing keys of the same properties inside the
 * range are replaced and keys outside it are kept. "Where it is" ignores the keys being replaced, so applying a
 * preset again at the same playhead gives the same keys, not a compounded motion (DEV-082 QA review).
 */
export function applyPreset(input: ApplyPreset): Recipe {
  return (d) => {
    const doc = d as ProjectDocument;
    if (presetProblem(doc, input.layerId) !== null) return;
    const l = d.entities.layers[input.layerId]!;
    const s = normalizeSettings(input.preset, input.settings);
    const { start: t0, end: t1 } = presetRange(input.preset, s, input.start, d.settings.fps);
    if (t1 <= t0) return;
    const horizontal = s.direction === 'left' || s.direction === 'right';
    const sign = s.direction === 'right' || s.direction === 'down' ? 1 : -1;
    const axis: LayerProp = horizontal ? 'x' : 'y';
    const reach = (horizontal ? input.size.width : input.size.height) * sign;
    const props = presetProps(input.preset, s.direction);
    const outside = (k: { t: number }) => k.t < t0 || k.t > t1;
    const kept: Layer = { ...(l as Layer), anim: { ...(l as Layer).anim } };
    for (const p of props) if (kept.anim[p]) kept.anim[p] = { keys: kept.anim[p]!.keys.filter(outside) };
    const here = { position: propAt(kept, axis, t0), opacity: propAt(kept, 'opacity', t0) };
    const cycle = (t1 - t0) / s.loops;

    const out = new Map<LayerProp, Map<number, { value: number; ease: Ease }>>(props.map((p) => [p, new Map()]));
    for (let n = 0; n < s.loops; n++)
      for (const k of input.preset.keys) {
        const t = n === s.loops - 1 && k.u === 1 ? t1 : snapTick(t0 + (n + k.u) * cycle, d.settings.fps);
        if (k.offset !== undefined) out.get(axis)!.set(t, { value: here.position + k.offset * reach, ease: k.ease });
        if (k.opacity !== undefined) out.get('opacity')?.set(t, { value: here.opacity * k.opacity, ease: k.ease });
      }

    for (const [p, keys] of out) {
      const track = (l.anim[p] ??= { keys: [] });
      track.keys = track.keys.filter(outside);
      for (const [t, k] of keys) track.keys.push({ id: input.newId(), t, value: clampFor(l, p, k.value), ease: k.ease });
      track.keys.sort((a, b) => a.t - b.t);
    }
  };
}
