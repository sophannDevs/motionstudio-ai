// Character Studio workflows (SCR-04, DD-20): each user action is one named command with undo. Images come only
// from the project's Library (imported through the existing import path), so no new file access (M6 plan).
import type { Asset, ProjectDocument } from '../../../shared/schema';
import {
  EXPRESSIONS,
  MOUTH_SHAPES,
  SPEAKER_COLOURS,
  addCharacterLayer,
  addPart,
  addPartProblem,
  addSwapSet,
  addSwapSetProblem,
  addVariant,
  characterNameProblem,
  characterScenes,
  convertToCutout,
  createCharacter,
  deleteCharacter,
  duplicateCharacter,
  removePart,
  removeSwapSet,
  removeVariant,
  renameCharacter,
  reparentPart,
  reparentProblem,
  uniqueCharacterName,
  type SwapSlot,
  type SwapVariant,
} from '../../../shared/commands';
import { characterReadiness } from '../../../shared/character';
import { characterContentSize } from '../../../shared/evaluator';
import { useProjectStore } from '../../state/projectStore';
import { toast } from '../../state/toastStore';
import { ask } from '../../state/confirmStore';
import { undoAction } from '../../state/projectActions';
import { useEditorStore } from '../editor/editorStore';
import { currentScene, newId } from '../editor/editorActions';
import { editorContext } from '../editor/stageContext';

const project = () => useProjectStore.getState();
const docOf = () => project().doc;

export const EXPRESSION_LABEL: Record<(typeof EXPRESSIONS)[number], string> = {
  neutral: 'Neutral',
  happy: 'Happy',
  sad: 'Sad',
  surprised: 'Surprised',
  angry: 'Angry',
  thinking: 'Thinking',
  serious: 'Serious',
  wink: 'Wink',
};
export const SLOT_LABEL: Record<SwapSlot, string> = { expression: 'Expressions', mouth: 'Mouth shapes', pose: 'Poses', custom: 'Set' };

const baseName = (a: Asset) => a.name.replace(/\.[A-Za-z0-9]+$/, '') || a.name;

function missingSet(): Set<string> {
  return new Set(Object.entries(project().availability).filter(([, v]) => v === 'missing').map(([k]) => k));
}

// ---------- records (CHAR-01) ----------

export function createCharacterFrom(assetId: string, kind: 'static' | 'cutout'): string | null {
  const doc = docOf();
  const asset = doc?.entities.assets[assetId];
  if (!doc || !asset || asset.kind !== 'image') return null;
  const id = newId('char');
  const name = uniqueCharacterName(doc, baseName(asset));
  const colour = SPEAKER_COLOURS[Object.keys(doc.entities.characters).length % SPEAKER_COLOURS.length]!;
  const ok = project().apply(`New character “${name}”`, createCharacter({ id, name, kind, asset, speakerColor: colour, rootPartId: newId('part') }));
  return ok ? id : null;
}

/** Renames; returns the reason when the name is refused (empty or taken). */
export function renameCharacterAction(id: string, name: string): string | null {
  const doc = docOf();
  const c = doc?.entities.characters[id];
  if (!doc || !c) return null;
  const problem = characterNameProblem(doc, id, name);
  if (problem) return problem;
  if (name.trim() !== c.name) project().apply(`Rename “${c.name}”`, renameCharacter(id, name));
  return null;
}

export function duplicateCharacterAction(id: string): string | null {
  const doc = docOf();
  const c = doc?.entities.characters[id];
  if (!doc || !c) return null;
  const copy = newId('char');
  const name = uniqueCharacterName(doc, `${c.name} copy`);
  if (!project().apply(`Duplicate “${c.name}”`, duplicateCharacter(id, copy, name))) return null;
  toast({ tone: 'success', title: `Duplicated as “${name}”`, action: { label: 'Undo', run: undoAction() } });
  return copy;
}

/** Deletes a character. When scenes use it, asks first and names them; its layers go too (decision 5). */
export async function deleteCharacterAction(id: string): Promise<boolean> {
  const doc = docOf();
  const c = doc?.entities.characters[id];
  if (!doc || !c) return false;
  const scenes = characterScenes(doc, id);
  const layers = Object.values(doc.entities.layers).filter((l) => l.kind === 'character' && l.characterId === id).length;
  if (layers > 0) {
    const where = scenes.length > 0 ? scenes.join(', ') : 'the project';
    const answer = await ask({
      title: `Delete “${c.name}”?`,
      body: `“${c.name}” is used in ${where}. Deleting it also removes its ${layers === 1 ? 'layer' : `${layers} layers`} from the timeline. You can undo this.`,
      buttons: [
        { label: 'Cancel', value: 'cancel', variant: 'ghost' },
        { label: 'Delete character and layers', value: 'delete', variant: 'primary' },
      ],
    });
    if (answer !== 'delete') return false;
  }
  if (!project().apply(`Delete “${c.name}”`, deleteCharacter(id))) return false;
  useEditorStore.getState().select(useEditorStore.getState().selection.filter((x) => docOf()?.entities.layers[x]));
  toast({ tone: 'info', title: `Deleted “${c.name}”`, timeout: 10_000, action: { label: 'Undo', run: undoAction() } });
  return true;
}

export function convertToCutoutAction(id: string): boolean {
  const c = docOf()?.entities.characters[id];
  if (!c || c.kind !== 'static') return false;
  return project().apply(`Make “${c.name}” a cut-out`, convertToCutout(id, newId('part')));
}

// ---------- add to scene (CHAR-07, CHAR-06 AC2) ----------

/**
 * Adds the character to the scene at the playhead as one layer and clip, in one undo step. Refused, with the
 * blockers named, when readiness has any (CHAR-06 AC2).
 */
export function addCharacterToScene(id: string): string | null {
  const doc = docOf();
  const c = doc?.entities.characters[id];
  if (!doc || !c) return null;
  const r = characterReadiness(doc, c);
  if (!r.ready) {
    toast({ tone: 'warning', title: `“${c.name}” is not ready for a scene`, detail: r.blockers.join('\n'), timeout: 6000 });
    return null;
  }
  // The editor's playhead and selection belong to one project; start them afresh for another one.
  const projectId = project().projectId;
  if (useEditorStore.getState().projectId !== projectId) useEditorStore.getState().reset(projectId);
  const scene = currentScene(doc);
  if (!scene) return null;
  const editor = useEditorStore.getState();
  const layerId = newId('layer');
  const above = editor.selection.find((x) => doc.entities.layers[x]) ?? null;
  const size = characterContentSize(doc, id, editorContext(missingSet()));
  const ok = project().apply(
    `Add “${c.name}” to ${scene.title}`,
    addCharacterLayer({ id: layerId, clipId: newId('clip'), character: c, size, span: { start: scene.start, duration: scene.duration }, above }),
  );
  if (!ok) return null;
  editor.select([layerId]);
  return layerId;
}

// ---------- parts (CHAR-02) ----------

export function addPartsFrom(characterId: string, assets: readonly Asset[], parentId?: string): string[] {
  const doc = docOf();
  const c = doc?.entities.characters[characterId];
  if (!doc || !c || assets.length === 0) return [];
  const problem = addPartProblem(doc, characterId, assets.length);
  if (problem) {
    toast({ tone: 'warning', title: 'Parts not added', detail: problem });
    return [];
  }
  const ids = assets.map(() => newId('part'));
  const label = assets.length === 1 ? `Add part “${baseName(assets[0]!)}”` : `Add ${assets.length} parts`;
  const ok = project().apply(label, (d) => {
    assets.forEach((a, i) => addPart(characterId, { id: ids[i]!, name: baseName(a), asset: a, ...(parentId ? { parentId } : {}) })(d));
  });
  return ok ? ids : [];
}

export function removePartAction(characterId: string, partId: string): void {
  const part = docOf()?.entities.characters[characterId]?.rig?.parts[partId];
  if (!part) return;
  if (project().apply(`Remove part “${part.name}”`, removePart(characterId, partId)))
    toast({ tone: 'info', title: `Removed “${part.name}”`, detail: 'Its children now hang from its parent.', action: { label: 'Undo', run: undoAction() } });
}

/** Re-parents a part (CHAR-02 AC4); a cycle is refused with its reason. */
export function reparentAction(characterId: string, partId: string, parentId: string | null): boolean {
  const rig = docOf()?.entities.characters[characterId]?.rig;
  const part = rig?.parts[partId];
  if (!rig || !part) return false;
  const problem = reparentProblem(rig, partId, parentId);
  if (problem) {
    toast({ tone: 'warning', title: 'Parent not changed', detail: problem, timeout: 4000 });
    return false;
  }
  return project().apply(`Re-parent “${part.name}”`, reparentPart(characterId, partId, parentId));
}

// ---------- swap sets (CHAR-03, CHAR-04) ----------

/** Variants for new images: expressions and mouths take the next unused tag, in the design's order. */
function variantsFor(slot: SwapSlot, assets: readonly Asset[], existing: readonly SwapVariant[]): SwapVariant[] {
  const usedE = new Set(existing.map((v) => v.expression));
  const usedM = new Set(existing.map((v) => v.mouthShape));
  return assets.map((a) => {
    const v: SwapVariant = { id: newId('var'), name: baseName(a), assetId: a.id };
    if (slot === 'expression') {
      const e = EXPRESSIONS.find((x) => !usedE.has(x));
      if (e) {
        usedE.add(e);
        return { ...v, name: EXPRESSION_LABEL[e], expression: e };
      }
    }
    if (slot === 'mouth') {
      const m = MOUTH_SHAPES.find((x) => !usedM.has(x));
      if (m) {
        usedM.add(m);
        return { ...v, name: m === 'rest' ? 'Rest' : m, mouthShape: m };
      }
    }
    return v;
  });
}

/** A new set from images, shown by a new part (hanging from parentId), or by an existing part it takes over. */
export function addSwapSetFrom(characterId: string, slot: SwapSlot, assets: readonly Asset[], target: { parentId?: string } | { partId: string }): string | null {
  const doc = docOf();
  const c = doc?.entities.characters[characterId];
  if (!doc || !c?.rig) return null;
  const setId = newId('set');
  // A part taken over keeps its image as the set's first (default) variant.
  const own = 'partId' in target ? c.rig.parts[target.partId]?.assetId : undefined;
  const ownAsset = own !== undefined ? doc.entities.assets[own] : undefined;
  const variants = variantsFor(slot, ownAsset ? [ownAsset, ...assets.filter((a) => a.id !== own)] : assets, []);
  const name = SLOT_LABEL[slot];
  const part = 'partId' in target ? { partId: target.partId } : { id: newId('part'), name: slot === 'mouth' ? 'Mouth' : slot === 'expression' ? 'Face' : 'Pose', ...(target.parentId ? { parentId: target.parentId } : {}) };
  const input = { set: { id: setId, slot, name }, variants, part };
  const problem = addSwapSetProblem(doc, characterId, input);
  if (problem) {
    toast({ tone: 'warning', title: 'Set not added', detail: problem });
    return null;
  }
  return project().apply(`Add ${name.toLowerCase()} to “${c.name}”`, addSwapSet(characterId, input, doc.entities.assets)) ? setId : null;
}

export function addVariantsFrom(characterId: string, setId: string, assets: readonly Asset[]): void {
  const set = docOf()?.entities.characters[characterId]?.rig?.swapSets[setId];
  if (!set || assets.length === 0) return;
  const variants = variantsFor(set.slot, assets, set.variants);
  project().apply(assets.length === 1 ? `Add “${variants[0]!.name}” to ${set.name}` : `Add ${assets.length} images to ${set.name}`, (d) => {
    for (const v of variants) addVariant(characterId, setId, v)(d);
  });
}

export function removeVariantAction(characterId: string, setId: string, variantId: string): void {
  const set = docOf()?.entities.characters[characterId]?.rig?.swapSets[setId];
  const v = set?.variants.find((x) => x.id === variantId);
  if (!set || !v) return;
  if (set.variants.length <= 1) {
    toast({ tone: 'info', title: 'A set keeps at least one image', detail: 'Remove the whole set instead.', timeout: 4000 });
    return;
  }
  if (project().apply(`Remove “${v.name}” from ${set.name}`, removeVariant(characterId, setId, variantId)))
    toast({ tone: 'info', title: `Removed “${v.name}”`, action: { label: 'Undo', run: undoAction() } });
}

export function removeSwapSetAction(characterId: string, setId: string): void {
  const set = docOf()?.entities.characters[characterId]?.rig?.swapSets[setId];
  if (!set) return;
  if (project().apply(`Remove ${set.name}`, removeSwapSet(characterId, setId)))
    toast({ tone: 'info', title: `Removed ${set.name}`, detail: 'The part that showed it keeps the default image.', action: { label: 'Undo', run: undoAction() } });
}

/** The project's images, newest first: what parts and variants can show. */
export function projectImages(doc: ProjectDocument): Asset[] {
  return Object.values(doc.entities.assets)
    .filter((a) => a.kind === 'image')
    .sort((a, b) => b.importedAt.localeCompare(a.importedAt) || a.name.localeCompare(b.name));
}
