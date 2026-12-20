// Setting the value of chosen keys (ANIM-11, DEV-187). The value graph drags a key up or down; this is the command
// that writes the result. A key keeps its time and its ease, the value is clamped like every other write
// (`clampFor`), and one call is one undo step. The saved project holds only ordinary keys (P12_SLICE3_PLAN).
import type { Draft } from 'immer';
import type { ProjectDocument } from '../schema';
import { clampFor } from '../evaluator';
import { propsFor, type KeyRef } from './keys';
import { isLocked } from './layers';

type Doc = Draft<ProjectDocument>;
type Recipe = (d: Doc) => void;

export interface KeyValueChange {
  ref: KeyRef;
  value: number;
}

/**
 * Why these values cannot be written, or null. Refused: a key that no longer exists, a swap key (it holds a picture,
 * not a number), a track that is not a layer property (a rig part's keys have their own command and limits), a
 * locked layer (itself or inside a locked group), a value that is not a finite number, and one key listed twice.
 * The first problem found is returned.
 */
export function keyValuesProblem(doc: ProjectDocument, changes: readonly KeyValueChange[]): string | null {
  const seen = new Set<string>();
  for (const { ref, value } of changes) {
    const layer = Object.hasOwn(doc.entities.layers, ref.layerId) ? doc.entities.layers[ref.layerId] : undefined;
    const key = layer && Object.hasOwn(layer.anim, ref.prop) ? layer.anim[ref.prop]!.keys.find((k) => k.id === ref.keyId) : undefined;
    if (!layer || !key) return 'That key no longer exists.';
    if (ref.prop.startsWith('swap.')) return 'A swap key holds a picture, not a number.';
    if (!(propsFor(layer) as string[]).includes(ref.prop)) return `“${layer.name}” has no ${ref.prop} property to edit here.`;
    if (typeof key.value !== 'number') return `That ${ref.prop} key does not hold a number.`;
    if (isLocked(doc, layer.id)) return `“${layer.name}” is locked.`;
    if (typeof value !== 'number' || !Number.isFinite(value)) return 'The value is not a number.';
    if (seen.has(ref.keyId)) return 'The same key is listed twice.';
    seen.add(ref.keyId);
  }
  return null;
}

/**
 * Sets each key's value, clamped to the property's limits (and the camera's roll limit). Time and ease do not change.
 * The caller checks `keyValuesProblem` first; an entry that does not match a key is skipped.
 */
export const setKeyValues =
  (changes: readonly KeyValueChange[]): Recipe =>
  (d) => {
    for (const { ref, value } of changes) {
      const layer = Object.hasOwn(d.entities.layers, ref.layerId) ? d.entities.layers[ref.layerId] : undefined;
      if (!layer || !Object.hasOwn(layer.anim, ref.prop)) continue;
      const key = layer.anim[ref.prop]!.keys.find((k) => k.id === ref.keyId);
      if (!key || typeof key.value !== 'number') continue;
      key.value = clampFor(layer, ref.prop as Parameters<typeof clampFor>[1], value);
    }
  };
