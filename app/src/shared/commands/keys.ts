// Keyframe commands (ANIM-03, CAM-01). Each returns an Immer recipe, recorded as one undo step. An edit to a
// keyed property writes a key at the playhead; an unkeyed property keeps its base value (DEC-042, M3_PLAN).
import type { Draft } from 'immer';
import type { Layer, ProjectDocument } from '../schema';
import { isAnimated, propAt, type Ease, type LayerProp } from '../evaluator';
import { clampProp } from './layers';

type Doc = Draft<ProjectDocument>;
type Recipe = (d: Doc) => void;

/** CAM-01 AC1 and PROJECT_SCHEMA §9: the camera rolls at most ±15°. */
export const CAMERA_MAX_ROLL = 15;

/** The ease a new key gets. The design does not name one; linear is an assumption [A]. */
export const DEFAULT_EASE: Ease = 'linear';

/** Clamps a value for this layer: the property's range, and the camera's roll limit. */
export function clampFor(layer: Pick<Layer, 'kind'>, prop: LayerProp, value: number): number {
  const v = clampProp(prop, value);
  if (layer.kind === 'camera' && prop === 'rotation') return Math.max(-CAMERA_MAX_ROLL, Math.min(CAMERA_MAX_ROLL, v));
  return v;
}

/** Properties a layer can have: zoom is a camera property, and the camera has no scale, opacity or anchor. */
export function propsFor(layer: Pick<Layer, 'kind'>): LayerProp[] {
  if (layer.kind === 'camera') return ['x', 'y', 'zoom', 'rotation'];
  return ['x', 'y', 'scaleX', 'scaleY', 'rotation', 'opacity', 'anchorX', 'anchorY'];
}

function upsertKey(l: Draft<Layer>, prop: LayerProp, t: number, value: number, newId: () => string): void {
  const track = (l.anim[prop] ??= { keys: [] });
  const at = track.keys.findIndex((k) => k.t === t);
  if (at >= 0) {
    track.keys[at]!.value = value;
    return;
  }
  const i = track.keys.findIndex((k) => k.t > t);
  const key = { id: newId(), t, value, ease: DEFAULT_EASE };
  if (i < 0) track.keys.push(key);
  else track.keys.splice(i, 0, key);
}

/**
 * Sets property values at a tick. Keyed properties get a key at `tick` (a new one, or the existing one updated);
 * other properties change their base value. Values are clamped.
 */
export const writeProps =
  (changes: Readonly<Record<string, Partial<Record<LayerProp, number>>>>, tick: number, newId: () => string): Recipe =>
  (d) => {
    for (const [id, props] of Object.entries(changes)) {
      const l = d.entities.layers[id];
      if (!l) continue;
      for (const [p, v] of Object.entries(props) as [LayerProp, number][]) {
        if (!propsFor(l).includes(p)) continue;
        const value = clampFor(l, p, v);
        if (isAnimated(l as Layer, p)) upsertKey(l, p, tick, value, newId);
        else if (l.base[p] !== value) l.base[p] = value;
      }
    }
  };

/** Adds a key at the tick with the property's current value (the inspector's key button, K). */
export const addKeys =
  (layerId: string, props: readonly LayerProp[], tick: number, newId: () => string): Recipe =>
  (d) => {
    const l = d.entities.layers[layerId];
    if (!l) return;
    for (const p of props) {
      if (!propsFor(l).includes(p)) continue;
      upsertKey(l, p, tick, clampFor(l, p, propAt(l as Layer, p, tick)), newId);
    }
  };

/**
 * Removes the key at the tick. When the last key goes, the property keeps the value it had there as its base
 * value, so the layer does not jump.
 */
export const removeKeysAt =
  (layerId: string, props: readonly LayerProp[], tick: number): Recipe =>
  (d) => {
    const l = d.entities.layers[layerId];
    if (!l) return;
    for (const p of props) {
      const track = l.anim[p];
      if (!track) continue;
      const value = propAt(l as Layer, p, tick);
      track.keys = track.keys.filter((k) => k.t !== tick);
      if (track.keys.length === 0) {
        delete l.anim[p];
        l.base[p] = clampFor(l, p, value);
      }
    }
  };

export interface KeyRef {
  layerId: string;
  prop: string;
  keyId: string;
}

/** Every key of the layers, as references. */
export function keysOf(doc: ProjectDocument, layerIds: readonly string[]): (KeyRef & { t: number })[] {
  const out: (KeyRef & { t: number })[] = [];
  for (const layerId of layerIds) {
    const l = doc.entities.layers[layerId];
    if (!l) continue;
    for (const [prop, track] of Object.entries(l.anim)) for (const k of track.keys) out.push({ layerId, prop, keyId: k.id, t: k.t });
  }
  return out;
}

/** Why the keys cannot move by `delta` ticks, or null: no key before 0, and no two keys at one time. */
export function keyMoveProblem(doc: ProjectDocument, refs: readonly KeyRef[], delta: number): string | null {
  const moving = new Set(refs.map((r) => r.keyId));
  const byTrack = new Map<string, KeyRef[]>();
  for (const r of refs) byTrack.set(`${r.layerId}\u0000${r.prop}`, [...(byTrack.get(`${r.layerId}\u0000${r.prop}`) ?? []), r]);
  for (const [, list] of byTrack) {
    const { layerId, prop } = list[0]!;
    const keys = doc.entities.layers[layerId]?.anim[prop]?.keys ?? [];
    const times = new Set<number>();
    for (const k of keys) {
      const t = moving.has(k.id) ? k.t + delta : k.t;
      if (t < 0) return 'Keys cannot move before the start.';
      if (times.has(t)) return 'Another key is already at that time.';
      times.add(t);
    }
  }
  return null;
}

/** Moves keys in time; the caller checks keyMoveProblem first. Keys stay sorted. */
export const moveKeys =
  (refs: readonly KeyRef[], delta: number): Recipe =>
  (d) => {
    const moving = new Set(refs.map((r) => r.keyId));
    const tracks = new Set(refs.map((r) => `${r.layerId}\u0000${r.prop}`));
    for (const key of tracks) {
      const [layerId, prop] = key.split('\u0000') as [string, string];
      const track = d.entities.layers[layerId]?.anim[prop];
      if (!track) continue;
      for (const k of track.keys) if (moving.has(k.id)) k.t += delta;
      track.keys.sort((a, b) => a.t - b.t);
    }
  };

export const setKeyEase =
  (refs: readonly KeyRef[], ease: Ease): Recipe =>
  (d) => {
    const ids = new Set(refs.map((r) => r.keyId));
    for (const r of refs) {
      const track = d.entities.layers[r.layerId]?.anim[r.prop];
      for (const k of track?.keys ?? []) if (ids.has(k.id)) k.ease = typeof ease === 'string' ? ease : { bezier: [...ease.bezier] };
    }
  };

/** Deletes keys; a property left with none keeps its value at the first deleted key's time as its base value. */
export const deleteKeys =
  (refs: readonly KeyRef[]): Recipe =>
  (d) => {
    const ids = new Set(refs.map((r) => r.keyId));
    const tracks = new Set(refs.map((r) => `${r.layerId}\u0000${r.prop}`));
    for (const key of tracks) {
      const [layerId, prop] = key.split('\u0000') as [string, LayerProp];
      const l = d.entities.layers[layerId];
      const track = l?.anim[prop];
      if (!l || !track) continue;
      const firstGone = track.keys.find((k) => ids.has(k.id));
      const value = firstGone ? propAt(l as Layer, prop, firstGone.t) : undefined;
      track.keys = track.keys.filter((k) => !ids.has(k.id));
      if (track.keys.length === 0) {
        delete l.anim[prop];
        if (value !== undefined) l.base[prop] = clampFor(l, prop, value);
      }
    }
  };
