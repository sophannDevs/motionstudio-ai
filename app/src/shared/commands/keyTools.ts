// Key copy, paste and scale in time (TIME-08, DEV-182). Copy reads keys into plain data; paste and scale are plan
// functions (what would be written, or why not) plus Immer recipes that run the same plan on the draft, so a
// refused plan writes nothing. Only ordinary keys are written, so the saved project has no new structure (DEC-046).
import type { Draft } from 'immer';
import { LAYER_PROPS, PART_PROPS, type Layer, type ProjectDocument } from '../schema';
import { clampFor, clampProp, type Ease, type LayerProp } from '../evaluator';
import { snapTick } from '../time';
import { clampRotation } from './characters';
import { propsFor, type KeyRef } from './keys';

type Doc = Draft<ProjectDocument>;
type Recipe = (d: Doc) => void;

/** The most keys one paste writes, over all target layers [A] (P12_SLICE1_PLAN, approved 2026-12-20). */
export const MAX_PASTE_KEYS = 500;
/** The scale factor's limits [A] (P12_SLICE1_PLAN, approved 2026-12-20). */
export const SCALE_LIMITS = { min: 0.1, max: 10 } as const;

/** One copied key: where it came from, its time after the earliest copied key, and what it holds. */
export interface ClipKey {
  layerId: string;
  prop: string;
  dt: number;
  value: number | string;
  ease: Ease;
}

const copyEase = (e: Ease): Ease => (typeof e === 'string' ? e : { bezier: [...e.bezier] });

/** The keys behind the references, earliest first, with times counted from the earliest. A missing key is left out. */
export function copyKeys(doc: ProjectDocument, refs: readonly KeyRef[]): ClipKey[] {
  const found: { layerId: string; prop: string; t: number; value: number | string; ease: Ease }[] = [];
  const seen = new Set<string>();
  for (const r of refs) {
    if (seen.has(r.keyId)) continue;
    const key = doc.entities.layers[r.layerId]?.anim[r.prop]?.keys.find((k) => k.id === r.keyId);
    if (!key) continue;
    seen.add(r.keyId);
    found.push({ layerId: r.layerId, prop: r.prop, t: key.t, value: key.value, ease: copyEase(key.ease) });
  }
  if (found.length === 0) return [];
  let t0 = found[0]!.t;
  for (const f of found) if (f.t < t0) t0 = f.t;
  found.sort((a, b) => a.t - b.t || a.prop.localeCompare(b.prop) || a.layerId.localeCompare(b.layerId));
  return found.map((f) => ({ layerId: f.layerId, prop: f.prop, dt: f.t - t0, value: f.value, ease: f.ease }));
}

/** What a copied key becomes on a layer, or null when the layer cannot have it. Values are clamped. */
function landing(doc: ProjectDocument, layer: Layer, c: ClipKey): { value: number | string; ease: Ease } | null {
  const rig = layer.characterId !== undefined ? doc.entities.characters[layer.characterId]?.rig : undefined;
  if ((LAYER_PROPS as readonly string[]).includes(c.prop)) {
    if (typeof c.value !== 'number' || !propsFor(layer).includes(c.prop as LayerProp)) return null;
    return { value: clampFor(layer, c.prop as LayerProp, c.value), ease: copyEase(c.ease) };
  }
  const segs = c.prop.split('.');
  if (segs[0] === 'part' && segs.length === 3) {
    const part = rig && Object.hasOwn(rig.parts, segs[1]!) ? rig.parts[segs[1]!] : undefined;
    if (!part || typeof c.value !== 'number' || !(PART_PROPS as readonly string[]).includes(segs[2]!)) return null;
    // A part key stores an offset from the part's rest pose, but the limits are absolute: clamp rest + offset, then store the offset.
    const prop = segs[2] as (typeof PART_PROPS)[number];
    const rest = part.rest[prop];
    const absolute = c.value + rest;
    const held = prop === 'rotation' ? clampRotation(part, absolute).value : prop === 'scaleX' || prop === 'scaleY' ? clampProp(prop, absolute) : absolute;
    const value = held === absolute ? c.value : Math.round((held - rest) * 10000) / 10000;
    return { value, ease: copyEase(c.ease) };
  }
  if (segs[0] === 'swap' && segs.length === 2) {
    const set = rig && Object.hasOwn(rig.swapSets, segs[1]!) ? rig.swapSets[segs[1]!] : undefined;
    if (!set || typeof c.value !== 'string' || !set.variants.some((v) => v.id === c.value)) return null;
    return { value: c.value, ease: 'hold' };
  }
  return null;
}

export interface PasteTarget {
  layerId: string;
  keys: readonly ClipKey[];
}

export interface PasteItem {
  layerId: string;
  prop: string;
  t: number;
  value: number | string;
  ease: Ease;
}

export interface PastePlan {
  /** The keys that would be written. Empty when there is a problem. */
  items: PasteItem[];
  /** Copied keys the target layer cannot have: a property it lacks, a part or swap set it does not have. */
  skipped: number;
  problem: string | null;
}

/** Puts the earliest copied key at `at` on each target layer and works out what lands and what is skipped. */
export function pastePlan(doc: ProjectDocument, targets: readonly PasteTarget[], at: number): PastePlan {
  const items: PasteItem[] = [];
  const places = new Set<string>();
  let skipped = 0;
  for (const target of targets) {
    const layer = doc.entities.layers[target.layerId];
    for (const c of target.keys) {
      const land = layer ? landing(doc, layer, c) : null;
      if (!land) {
        skipped++;
        continue;
      }
      const t = at + c.dt;
      if (!Number.isSafeInteger(t)) return { items: [], skipped, problem: 'The keys would land past the largest time.' };
      const place = `${target.layerId}\u0000${c.prop}\u0000${t}`;
      if (places.has(place)) return { items: [], skipped, problem: 'Two copied keys would land at the same time.' };
      places.add(place);
      items.push({ layerId: target.layerId, prop: c.prop, t, value: land.value, ease: land.ease });
    }
  }
  if (items.length > MAX_PASTE_KEYS) return { items: [], skipped, problem: `A paste writes at most ${MAX_PASTE_KEYS} keys; this one would write ${items.length}.` };
  if (items.length === 0) return { items: [], skipped, problem: 'None of the copied keys fit the selected layer.' };
  return { items, skipped, problem: null };
}

/**
 * Pastes the copied keys (see pastePlan). A key at the same tick on the same track is replaced, the rule
 * presets use (DEC-046). The caller checks pastePlan first; a plan with a problem writes nothing.
 */
export const pasteKeys =
  (targets: readonly PasteTarget[], at: number, newId: () => string): Recipe =>
  (d) => {
    const plan = pastePlan(d as ProjectDocument, targets, at);
    if (plan.problem !== null) return;
    for (const item of plan.items) {
      const l = d.entities.layers[item.layerId];
      if (!l) continue;
      const track = (l.anim[item.prop] ??= { keys: [] });
      track.keys = track.keys.filter((k) => k.t !== item.t);
      track.keys.push({ id: newId(), t: item.t, value: item.value, ease: copyEase(item.ease) });
      track.keys.sort((a, b) => a.t - b.t);
    }
  };

export interface ScalePlan {
  /** The new time of each key that moves, by key ID. */
  times: Map<string, number>;
  /** False when every key would stay where it is. */
  changed: boolean;
  problem: string | null;
}

const none = (problem: string): ScalePlan => ({ times: new Map(), changed: false, problem });

/**
 * Multiplies the gaps between the selected keys about the earliest of them, which stays where it is. New times
 * are whole frames. Refused when the factor is outside SCALE_LIMITS or two keys of a track would meet.
 */
export function scalePlan(doc: ProjectDocument, refs: readonly KeyRef[], factor: number, fps: number): ScalePlan {
  if (!Number.isFinite(factor) || factor < SCALE_LIMITS.min || factor > SCALE_LIMITS.max)
    return none(`Scale must be from ${Math.round(SCALE_LIMITS.min * 100)} % to ${Math.round(SCALE_LIMITS.max * 100)} %.`);
  const chosen: { layerId: string; prop: string; id: string; t: number }[] = [];
  const seen = new Set<string>();
  for (const r of refs) {
    if (seen.has(r.keyId)) continue;
    const key = doc.entities.layers[r.layerId]?.anim[r.prop]?.keys.find((k) => k.id === r.keyId);
    if (!key) continue;
    seen.add(r.keyId);
    chosen.push({ layerId: r.layerId, prop: r.prop, id: key.id, t: key.t });
  }
  if (chosen.length === 0) return none('Select keys to scale.');
  let pivot = chosen[0]!.t;
  for (const c of chosen) if (c.t < pivot) pivot = c.t;
  if (chosen.every((c) => c.t === pivot)) return none('Select keys at two or more times to scale them.');
  const times = new Map<string, number>();
  let changed = false;
  for (const c of chosen) {
    const t = c.t === pivot ? pivot : snapTick(pivot + (c.t - pivot) * factor, fps);
    if (!Number.isSafeInteger(t)) return none('The keys would land past the largest time.');
    // Only reachable when the first key is off the frame grid (after a frame-rate change): snapping could put a key before it.
    if (t < pivot) return none('A key would pass the first selected key. Scale less, or select fewer keys.');
    times.set(c.id, t);
    if (t !== c.t) changed = true;
  }
  const tracks = new Set(chosen.map((c) => `${c.layerId}\u0000${c.prop}`));
  for (const track of tracks) {
    const [layerId, prop] = track.split('\u0000') as [string, string];
    const landed = new Set<number>();
    for (const k of doc.entities.layers[layerId]?.anim[prop]?.keys ?? []) {
      const t = times.get(k.id) ?? k.t;
      if (landed.has(t)) return none('Two keys would land at the same time. Scale less, or select fewer keys.');
      landed.add(t);
    }
  }
  return { times, changed, problem: null };
}

/** Scales the keys in time (see scalePlan). The caller checks scalePlan first; a plan with a problem writes nothing. */
export const scaleKeys =
  (refs: readonly KeyRef[], factor: number, fps: number): Recipe =>
  (d) => {
    const plan = scalePlan(d as ProjectDocument, refs, factor, fps);
    if (plan.problem !== null || !plan.changed) return;
    const tracks = new Set(refs.map((r) => `${r.layerId}\u0000${r.prop}`));
    for (const track of tracks) {
      const [layerId, prop] = track.split('\u0000') as [string, string];
      const keys = d.entities.layers[layerId]?.anim[prop]?.keys;
      if (!keys) continue;
      for (const k of keys) {
        const t = plan.times.get(k.id);
        if (t !== undefined) k.t = t;
      }
      keys.sort((a, b) => a.t - b.t);
    }
  };
