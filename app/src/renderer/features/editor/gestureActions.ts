// Adding Wave, Point or Talk at the playhead (CHAR-12; DEV-212). Which way an arm is drawn comes from the centre of
// what can be seen of it, so that is read first; the keys themselves are made by the shared recipe.
import { GESTURE_LABEL, applyGesture, gesturePlan, gestureProblem, type Gesture } from '../../../shared/commands';
import { visiblePixelsOf } from '../../stage/visiblePixels';
import { commandToast } from '../../state/projectActions';
import { useProjectStore } from '../../state/projectStore';
import { toast } from '../../state/toastStore';
import { newId } from './editorActions';

const project = () => useProjectStore.getState();

/** The centre of what can be seen of each part, in its image's pixels; a part that cannot be read is left out. */
async function centres(g: Gesture): Promise<NonNullable<Gesture['centres']>> {
  const { doc, session } = project();
  const rig = doc && doc.entities.characters[doc.entities.layers[g.layerId]?.characterId ?? '']?.rig;
  const out: Record<string, { x: number; y: number }> = {};
  if (!doc || !session || !rig) return out;
  for (const id of [g.armId, g.forearmId]) {
    const assetId = id ? rig.parts[id]?.assetId : undefined;
    const asset = assetId === undefined ? undefined : doc.entities.assets[assetId];
    if (!id || !asset?.image) continue;
    const box = (await visiblePixelsOf(session, asset))?.box;
    if (box) out[id] = { x: (box.x + box.width / 2) * asset.image.width, y: (box.y + box.height / 2) * asset.image.height };
  }
  return out;
}

/** Adds the gesture as one undo step; says what stopped it, or what the limits held back. */
export async function addGesture(input: Gesture): Promise<boolean> {
  const { projectId } = project();
  const g: Gesture = { ...input, ...(input.kind === 'talk' ? {} : { centres: await centres(input) }) };
  const { doc } = project();
  if (!doc || project().projectId !== projectId) {
    toast({ tone: 'warning', title: `${GESTURE_LABEL[input.kind]} not added`, detail: 'The project changed while the arm was read. Try again.' });
    return false;
  }
  const problem = gestureProblem(doc, g);
  if (problem) {
    toast({ tone: 'warning', title: `${GESTURE_LABEL[g.kind]} not added`, detail: problem });
    return false;
  }
  const layer = doc.entities.layers[g.layerId]!;
  const name = doc.entities.characters[layer.characterId!]!.name;
  const { held } = gesturePlan(doc, g);
  if (!project().apply(`${GESTURE_LABEL[g.kind]} on “${layer.name}”`, applyGesture(g, () => newId('key')))) return false;
  commandToast({
    tone: held.length > 0 ? 'warning' : 'success',
    title: `${GESTURE_LABEL[g.kind]} added to ${name}`,
    ...(held.length > 0 ? { detail: `The rotation limits of ${held.map((n) => `“${n}”`).join(' and ')} held it back.` } : {}),
  });
  return true;
}
