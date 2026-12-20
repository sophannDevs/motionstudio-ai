// Character layers in the editor (CHAR-02, CHAR-03, CHAR-04): a part's pose and a swap set's variant at the
// playhead, as keys on the layer (DEC-034). Part edits always key, because a part has no per-scene base value;
// rotation is clamped to the part's limits with a message (CHAR-02 AC3). Swap keys are hold keys.
import type { Layer, ProjectDocument } from '../../../shared/schema';
import { PART_PROPS } from '../../../shared/schema';
import { clampRotation, copyPose, copyPoseProblem, partPath, partValueAt, pastePose, posePlan, removePartKeysAt, removeSwapAt, setSwapAt, swapPath, writePartProps, type RigPartDef } from '../../../shared/commands';
import type { PartProp } from '../../../shared/evaluator';
import { useProjectStore } from '../../state/projectStore';
import { toast } from '../../state/toastStore';
import { useEditorStore } from './editorStore';
import { layerName, newId, refuseLocked } from './editorActions';

const project = () => useProjectStore.getState();
const playhead = () => useEditorStore.getState().playhead;

export const PART_PROP_LABEL: Record<PartProp, string> = { x: 'X', y: 'Y', rotation: 'Rotation', scaleX: 'Width', scaleY: 'Height' };

export function rigPart(doc: ProjectDocument, layer: Layer, partId: string): RigPartDef | undefined {
  return layer.characterId !== undefined ? doc.entities.characters[layer.characterId]?.rig?.parts[partId] : undefined;
}

/** The message for a rotation outside the part's limits, or null. */
export function limitMessage(part: RigPartDef, rotation: number): string | null {
  const lim = part.rotationLimits;
  if (!lim || !clampRotation(part, rotation).clamped) return null;
  return `“${part.name}” turns only from ${lim.min}° to ${lim.max}°.`;
}

/** Sets part pose values at a tick as keys (one undo step). Returns the limit message when rotation was clamped. */
export function setPartValues(layerId: string, partId: string, values: Partial<Record<PartProp, number>>, at = playhead()): string | null {
  const doc = project().doc;
  const layer = doc?.entities.layers[layerId];
  const part = doc && layer ? rigPart(doc, layer, partId) : undefined;
  if (!doc || !layer || !part || refuseLocked(doc, [layerId])) return null;
  const message = values.rotation !== undefined ? limitMessage(part, values.rotation) : null;
  const props = Object.keys(values) as PartProp[];
  const what = props.length === 1 ? PART_PROP_LABEL[props[0]!].toLowerCase() : 'pose';
  project().apply(`Set ${what} of “${part.name}”`, writePartProps(layerId, partId, values, at, () => newId('key')));
  return message;
}

export const partKeyAt = (layer: Layer, partId: string, prop: PartProp, tick: number) => !!layer.anim[partPath(partId, prop)]?.keys.some((k) => k.t === tick);

/** The part's key button: removes the key at the playhead, or keys the current value there. */
export function togglePartKey(layerId: string, partId: string, props: readonly PartProp[]): void {
  const doc = project().doc;
  const layer = doc?.entities.layers[layerId];
  const part = doc && layer ? rigPart(doc, layer, partId) : undefined;
  if (!doc || !layer || !part || refuseLocked(doc, [layerId])) return;
  const t = playhead();
  if (props.every((p) => partKeyAt(layer, partId, p, t))) {
    project().apply(`Remove key of “${part.name}”`, removePartKeysAt(layerId, partId, props, t));
    return;
  }
  const values = Object.fromEntries(props.map((p) => [p, partValueAt(layer, part, p, t)]));
  // A stored value outside the limits is kept as stored; keying it here clamps it, so say so.
  if (values.rotation !== undefined) warnLimit(limitMessage(part, values.rotation));
  project().apply(`Key “${part.name}”`, writePartProps(layerId, partId, values, t, () => newId('key')));
}

/** Every part property of a part: the inspector's "Key all". */
export const ALL_PART_PROPS: readonly PartProp[] = PART_PROPS;

/** Chooses a swap set's variant at the playhead: a hold key, so it changes at exactly that frame (CHAR-03 AC1). */
export function setSwapVariant(layerId: string, setId: string, variantId: string): void {
  const doc = project().doc;
  const layer = doc?.entities.layers[layerId];
  const set = layer?.characterId !== undefined ? doc?.entities.characters[layer.characterId]?.rig?.swapSets[setId] : undefined;
  const v = set?.variants.find((x) => x.id === variantId);
  if (!doc || !layer || !set || !v || refuseLocked(doc, [layerId])) return;
  project().apply(`Set ${set.name.toLowerCase()} of “${layer.name}” to ${v.name}`, setSwapAt(layerId, setId, variantId, playhead(), () => newId('key')));
}

export const swapKeyAt = (layer: Layer, setId: string, tick: number) => !!layer.anim[swapPath(setId)]?.keys.some((k) => k.t === tick);

export function clearSwapKey(layerId: string, setId: string): void {
  const doc = project().doc;
  const layer = doc?.entities.layers[layerId];
  if (!doc || !layer || refuseLocked(doc, [layerId])) return;
  const set = layer.characterId !== undefined ? doc.entities.characters[layer.characterId]?.rig?.swapSets[setId] : undefined;
  project().apply(`Remove ${(set?.name ?? 'swap').toLowerCase()} key of “${layer.name}”`, removeSwapAt(layerId, setId, playhead()));
}

/** Shows the limit message as a short toast (canvas edits). */
export function warnLimit(message: string | null): void {
  if (message) toast({ tone: 'warning', title: 'Rotation limited', detail: message });
}

// ---------- pose copy and paste (CHAR-09) ----------

const partWord = (n: number) => (n === 1 ? 'part' : 'parts');

/** The selected layer a pose can be copied from: exactly one selected layer, with cut-out parts. */
function poseSource(doc: ProjectDocument): string | null {
  const ids = useEditorStore.getState().selection.filter((id) => doc.entities.layers[id]);
  return ids.length === 1 ? ids[0]! : null;
}

/** Copies the pose of the selected rig layer at the playhead into the editor (not the system clipboard). */
export function copyPoseFromSelection(): boolean {
  const doc = project().doc;
  if (!doc) return false;
  const id = poseSource(doc);
  const problem = id === null ? 'Select one character layer to copy a pose from.' : copyPoseProblem(doc, id);
  if (problem !== null || id === null) {
    toast({ tone: 'warning', title: 'Pose not copied', detail: problem ?? '' });
    return false;
  }
  const pose = copyPose(doc, id, playhead());
  if (!pose) return false;
  useEditorStore.getState().setPose(pose);
  toast({ tone: 'info', title: `Pose copied from “${pose.layerName}”`, detail: `${pose.parts.length} ${partWord(pose.parts.length)} at the playhead. Paste it at another time or on another layer of this character.` });
  return true;
}

/** Pastes the copied pose as part keys at the playhead on each selected layer, in one undo step. False when none is copied. */
export function pasteCopiedPose(): boolean {
  const doc = project().doc;
  const pose = useEditorStore.getState().pose;
  if (!doc || !pose) return false;
  const ids = useEditorStore.getState().selection.filter((id) => doc.entities.layers[id]);
  if (ids.length === 0) {
    toast({ tone: 'info', title: 'Select a character layer to paste the pose onto', detail: 'Click a layer in the list or on the canvas.' });
    return false;
  }
  if (refuseLocked(doc, ids)) return false;
  const plan = posePlan(doc, ids, pose);
  if (plan.problem !== null) {
    toast({ tone: 'warning', title: 'Pose not pasted', detail: plan.problem });
    return false;
  }
  const label = plan.layers === 1 ? `Paste pose onto “${layerName(doc, plan.items[0]!.layerId)}”` : `Paste pose onto ${plan.layers} layers`;
  if (!project().apply(label, pastePose(ids, pose, playhead(), () => newId('key')))) return false;
  const notes = [
    `${plan.parts} ${partWord(plan.parts)}, ${plan.keys} keys`,
    ...(plan.clamped > 0 ? [`${plan.clamped} value${plan.clamped === 1 ? '' : 's'} held at a limit`] : []),
    ...(plan.skippedParts > 0 ? [`${plan.skippedParts} ${partWord(plan.skippedParts)} not in this rig, skipped`] : []),
    ...(plan.skippedLayers > 0 ? [`${plan.skippedLayers} layer${plan.skippedLayers === 1 ? '' : 's'} had no matching part`] : []),
  ];
  toast({ tone: 'success', title: label, detail: `${notes.join('; ')}.` });
  return true;
}
