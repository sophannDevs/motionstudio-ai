// Pose copy and paste (CHAR-09, DEV-185). A pose is every part's value at one tick on a rig layer, held in the editor
// and lost on quit; pasting writes ordinary part keys at the playhead through `writePartProps`, so rotation and scale
// limits apply and the saved project has no new structure (DEC-046; P12_SLICE2_PLAN). Parts are matched by part ID, so a
// pose carries to any layer whose rig has the same parts: another layer of the character, or of a duplicate of it.
// Values are absolute (the rest pose included), so a pose looks the same on a rig whose rest pose was edited.
import type { Draft } from 'immer';
import { PART_PROPS, type ProjectDocument } from '../schema';
import { clampProp, partPose, type PartProp } from '../evaluator';
import { clampRotation, partPath, writePartProps } from './characters';
import { isLocked } from './layers';
import { MAX_PASTE_KEYS } from './keyTools';

type Doc = Draft<ProjectDocument>;
type Recipe = (d: Doc) => void;

/** The most keys one paste writes (the same cap as a key paste) [A] (P12_SLICE2_PLAN, approved 2026-12-20). */
export const MAX_POSE_KEYS = MAX_PASTE_KEYS;

export interface PosePart {
  partId: string;
  name: string;
  /** Absolute values: rest pose plus the layer's part keys at the copied tick. */
  values: Record<PartProp, number>;
}

export interface PoseClip {
  /** The layer it was copied from, for messages. */
  layerName: string;
  parts: PosePart[];
}

/** Why a pose cannot be copied from the layer, or null. */
export function copyPoseProblem(doc: ProjectDocument, layerId: string | null | undefined): string | null {
  const l = layerId && Object.hasOwn(doc.entities.layers, layerId) ? doc.entities.layers[layerId] : undefined;
  if (!l) return 'Select a character layer to copy a pose from.';
  const c = l.characterId !== undefined ? doc.entities.characters[l.characterId] : undefined;
  if (!c?.rig || Object.keys(c.rig.parts).length === 0) return `“${l.name}” has no cut-out parts to copy a pose from.`;
  return null;
}

/** The pose of a rig layer at a tick, or null when the layer has no rig. Parts come in draw order. */
export function copyPose(doc: ProjectDocument, layerId: string, tick: number): PoseClip | null {
  if (copyPoseProblem(doc, layerId) !== null) return null;
  const layer = doc.entities.layers[layerId]!;
  const rig = doc.entities.characters[layer.characterId!]!.rig!;
  const ids = rig.drawOrder.filter((id) => Object.hasOwn(rig.parts, id));
  return {
    layerName: layer.name,
    parts: ids.map((id) => {
      const part = rig.parts[id]!;
      return { partId: id, name: part.name, values: { ...partPose(part, layer, tick) } };
    }),
  };
}

export interface PoseItem {
  layerId: string;
  partId: string;
  /** The values to write, already inside the part's limits. */
  values: Partial<Record<PartProp, number>>;
}

export interface PosePlan {
  items: PoseItem[];
  /** Layers that get keys. */
  layers: number;
  /** Parts written, over all layers. */
  parts: number;
  keys: number;
  /** Values held at a limit. */
  clamped: number;
  /** Pose parts the target rig lacks, over all layers. */
  skippedParts: number;
  /** Selected layers that took nothing (no rig, or no part in common). */
  skippedLayers: number;
  problem: string | null;
}

/**
 * What pasting the pose onto the layers would write: for each part both have, each property that is not at the part's
 * rest value or already has a track (so a neutral pose over a moved part returns it). Refused whole when a layer is
 * locked, nothing matches, or more than MAX_POSE_KEYS keys would be written.
 */
export function posePlan(doc: ProjectDocument, layerIds: readonly string[], pose: PoseClip): PosePlan {
  const plan: PosePlan = { items: [], layers: 0, parts: 0, keys: 0, clamped: 0, skippedParts: 0, skippedLayers: 0, problem: null };
  const locked: string[] = [];
  let tried = 0;
  for (const id of new Set(layerIds)) {
    const layer = Object.hasOwn(doc.entities.layers, id) ? doc.entities.layers[id] : undefined;
    if (!layer) continue;
    if (isLocked(doc, id)) {
      locked.push(layer.name);
      continue;
    }
    const rig = layer.characterId !== undefined ? doc.entities.characters[layer.characterId]?.rig : undefined;
    tried++;
    let matched = 0;
    for (const p of pose.parts) {
      const part = rig && Object.hasOwn(rig.parts, p.partId) ? rig.parts[p.partId] : undefined;
      if (!part) {
        plan.skippedParts++;
        continue;
      }
      matched++;
      const values: Partial<Record<PartProp, number>> = {};
      for (const prop of PART_PROPS) {
        let v = p.values[prop];
        if (!Number.isFinite(v)) continue;
        const want = v;
        if (prop === 'rotation') v = clampRotation(part, v).value;
        else if (prop === 'scaleX' || prop === 'scaleY') v = clampProp(prop, v);
        // A stored offset stays inside the schema's ±1e9 bound.
        v = Math.min(part.rest[prop] + 1e9, Math.max(part.rest[prop] - 1e9, v));
        if (v !== want) plan.clamped++;
        const keyed = (layer.anim[partPath(p.partId, prop)]?.keys.length ?? 0) > 0;
        // Neutral means the stored offset would round to zero (writePartProps keeps 4 decimals).
        if (!keyed && Math.abs(Math.round((v - part.rest[prop]) * 10000)) === 0) continue;
        values[prop] = v;
        plan.keys++;
      }
      if (Object.keys(values).length > 0) {
        plan.items.push({ layerId: id, partId: p.partId, values });
        plan.parts++;
      }
    }
    if (matched === 0) plan.skippedLayers++;
  }
  const targets = new Set(plan.items.map((i) => i.layerId));
  plan.layers = targets.size;
  if (locked.length > 0) plan.problem = locked.length === 1 ? `“${locked[0]}” is locked.` : `${locked.length} layers are locked.`;
  else if (plan.skippedLayers === tried && plan.items.length === 0) plan.problem = 'No part of the pose matches a part of the selected layer, so nothing was pasted. Copy it from a layer of the same character.';
  else if (plan.items.length === 0) plan.problem = 'The pose is the rest pose and the layer has no part keys, so there is nothing to paste.';
  else if (plan.keys > MAX_POSE_KEYS) plan.problem = `This would write ${plan.keys} keys; one paste writes at most ${MAX_POSE_KEYS}.`;
  return plan;
}

/** Runs the plan on the draft: part keys at the tick, through writePartProps. A refused plan writes nothing. */
export const pastePose =
  (layerIds: readonly string[], pose: PoseClip, tick: number, newId: () => string): Recipe =>
  (d) => {
    const plan = posePlan(d as ProjectDocument, layerIds, pose);
    if (plan.problem !== null) return;
    for (const item of plan.items) writePartProps(item.layerId, item.partId, item.values, tick, newId)(d);
  };
