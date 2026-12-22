// Character commands (CHAR-01 to CHAR-04, CHAR-07; CHARACTER_ENGINE §2 to §4, §8; DEC-034). Each returns an
// Immer recipe, recorded as one undo step. IDs come from the caller, so the recipes stay pure. Checks that can
// refuse an edit (the part limit, cycles, the last variant) are separate functions the caller runs first.
import type { Draft } from 'immer';
import { MAX_RIG_PARTS, PART_PROPS, type Asset, type Layer, type ProjectDocument } from '../schema';
import { NUM_BOUND, applyLinear, clampProp, interpolate, multiply, rotate, scale, type Character, type PartProp } from '../evaluator';
import { deleteLayers, parentOf } from './layers';
import { DEFAULT_EASE } from './keys';

type Doc = Draft<ProjectDocument>;
type Recipe = (d: Doc) => void;
type Rig = NonNullable<Character['rig']>;
export type RigPartDef = Rig['parts'][string];
export type SwapSetDef = Rig['swapSets'][string];
export type SwapVariant = SwapSetDef['variants'][number];
export type SwapSlot = SwapSetDef['slot'];

/** The design's 8 expressions and 7 mouth shapes (CHARACTER_ENGINE §4; PROJECT_SCHEMA §7.6). */
export const EXPRESSIONS = ['neutral', 'happy', 'sad', 'surprised', 'angry', 'thinking', 'serious', 'wink'] as const;
export const MOUTH_SHAPES = ['rest', 'AI', 'E', 'O', 'U', 'MBP', 'FV'] as const;

/**
 * Speaker colours for new characters, in turn. The design has no speaker palette; the first is
 * PROJECT_SCHEMA §7.5's example and the rest are an assumption [A]. Subtitles and Voice use them later.
 */
export const SPEAKER_COLOURS = ['#9DB8FF', '#36CFC0', '#F0B45A', '#F08AA6', '#B59CFF', '#9BD46A'] as const;

const cleanName = (name: string): string => name.trim().slice(0, 120);
const sizeOf = (a: Pick<Asset, 'image'>) => ({ width: a.image?.width ?? 200, height: a.image?.height ?? 200 });

function rigOf(d: Doc, characterId: string): Draft<Rig> | undefined {
  const c = d.entities.characters[characterId];
  return c?.kind === 'cutout' ? c.rig : undefined;
}

/** Layers that show the character. */
export function characterLayers(doc: ProjectDocument, characterId: string): Layer[] {
  return Object.values(doc.entities.layers).filter((l) => l.kind === 'character' && l.characterId === characterId);
}

/** The titles of the scenes in which the character's layers have a clip, in scene order. */
export function characterScenes(doc: ProjectDocument, characterId: string): string[] {
  const layers = new Set(characterLayers(doc, characterId).map((l) => l.id));
  const clips = Object.values(doc.entities.clips).filter((c) => layers.has(c.layerId));
  const out: string[] = [];
  let start = 0;
  for (const id of doc.order.scenes) {
    const s = doc.entities.scenes[id];
    if (!s) continue;
    const end = start + s.duration;
    if (clips.some((c) => c.start < end && c.start + c.duration > start)) out.push(s.title);
    start = end;
  }
  return out;
}

/** A name not used by another character: "Alex", then "Alex 2" and so on (SCR-04 "unique names"). */
export function uniqueCharacterName(doc: ProjectDocument, name: string, except?: string): string {
  const base = cleanName(name) || 'Character';
  const taken = new Set(Object.values(doc.entities.characters).filter((c) => c.id !== except).map((c) => c.name.toLowerCase()));
  if (!taken.has(base.toLowerCase())) return base;
  for (let n = 2; ; n++) {
    const candidate = `${base.slice(0, 114)} ${n}`;
    if (!taken.has(candidate.toLowerCase())) return candidate;
  }
}

// ---------- records (CHAR-01) ----------

export interface CreateCharacter {
  id: string;
  name: string;
  kind: 'static' | 'cutout';
  asset: Asset;
  speakerColor: string;
  /** The root part's ID, for a cut-out character. */
  rootPartId: string;
}

/** A root part that shows the whole image, with its pivot at the image centre. */
function rootPart(id: string, name: string, asset: Asset): RigPartDef {
  const { width, height } = sizeOf(asset);
  return { id, name, assetId: asset.id, pivot: { x: width / 2, y: height / 2 }, rest: { x: width / 2, y: height / 2, rotation: 0, scaleX: 1, scaleY: 1 } };
}

export const createCharacter =
  (input: CreateCharacter): Recipe =>
  (d) => {
    const name = cleanName(input.name) || 'Character';
    const c: Character = {
      id: input.id,
      name,
      kind: input.kind,
      speakerColor: input.speakerColor,
      imageAssetId: input.asset.id,
      ...(input.kind === 'cutout'
        ? { rig: { parts: { [input.rootPartId]: rootPart(input.rootPartId, 'Body', input.asset) }, drawOrder: [input.rootPartId], swapSets: {} } }
        : {}),
    };
    d.entities.characters[input.id] = c as Draft<Character>;
  };

/** Why a character cannot take this name, or null: names are not empty and are unique (SCR-04). */
export function characterNameProblem(doc: ProjectDocument, id: string, name: string): string | null {
  const n = cleanName(name);
  if (!n) return 'A character name cannot be empty.';
  if (Object.values(doc.entities.characters).some((c) => c.id !== id && c.name.toLowerCase() === n.toLowerCase())) return `Another character is already called “${n}”.`;
  return null;
}

/** Renames a character; an empty or taken name is refused (the caller shows characterNameProblem). */
export const renameCharacter =
  (id: string, name: string): Recipe =>
  (d) => {
    const c = d.entities.characters[id];
    if (c && !characterNameProblem(d as ProjectDocument, id, name)) c.name = cleanName(name);
  };

export const setCharacterDescription =
  (id: string, description: string): Recipe =>
  (d) => {
    const c = d.entities.characters[id];
    if (!c) return;
    const text = description.trim().slice(0, 2000);
    if (text) c.description = text;
    else delete c.description;
  };

/** A copy with the same image, parts and swap sets. Part and set IDs are local to a rig, so they are kept. */
export const duplicateCharacter =
  (id: string, newId: string, name: string): Recipe =>
  (d) => {
    const src = d.entities.characters[id];
    if (!src) return;
    // Named fields only, so references added later (voices, consent) are not copied by accident.
    const copy: Character = JSON.parse(
      JSON.stringify({
        id: newId,
        name: cleanName(name) || src.name,
        kind: src.kind,
        speakerColor: src.speakerColor,
        ...(src.description !== undefined ? { description: src.description } : {}),
        ...(src.imageAssetId !== undefined ? { imageAssetId: src.imageAssetId } : {}),
        ...(src.rig ? { rig: src.rig } : {}),
      }),
    ) as Character;
    d.entities.characters[newId] = copy as Draft<Character>;
  };

/** Deletes a character and every layer that shows it, with their clips (owner decision 5, M6 plan). */
export const deleteCharacter =
  (id: string): Recipe =>
  (d) => {
    const layers = characterLayers(d as ProjectDocument, id).map((l) => l.id);
    if (layers.length > 0) deleteLayers(layers)(d);
    // Their script lines stay, with the voice and takes, but no longer name a speaker (STORY-03).
    for (const l of Object.values(d.entities.lines)) if (l.speakerId === id) delete l.speakerId;
    delete d.entities.characters[id];
  };

/** Static to Cut-out: the image becomes the root part (CHARACTER_ENGINE §2). One undo step. */
export const convertToCutout =
  (id: string, rootPartId: string): Recipe =>
  (d) => {
    const c = d.entities.characters[id];
    const asset = c?.imageAssetId !== undefined ? d.entities.assets[c.imageAssetId] : undefined;
    if (!c || c.kind !== 'static' || !asset) return;
    c.kind = 'cutout';
    c.rig = { parts: { [rootPartId]: rootPart(rootPartId, 'Body', asset as Asset) }, drawOrder: [rootPartId], swapSets: {} } as Draft<Rig>;
  };

// ---------- parts (CHAR-02) ----------

/** Why another part cannot be added, or null. */
export function addPartProblem(doc: ProjectDocument, characterId: string, count = 1): string | null {
  const rig = doc.entities.characters[characterId]?.rig;
  if (!rig) return 'Only cut-out characters have parts.';
  if (Object.keys(rig.parts).length + count > MAX_RIG_PARTS) return `A character has at most ${MAX_RIG_PARTS} parts.`;
  return null;
}

export interface AddPart {
  id: string;
  name: string;
  asset: Asset;
  parentId?: string;
}

/**
 * Adds a part in front of the others. Its pivot is the image centre; it starts at its parent's pivot, or at
 * the rig origin's image-sized box when it has no parent.
 */
export const addPart =
  (characterId: string, input: AddPart): Recipe =>
  (d) => {
    const rig = rigOf(d, characterId);
    if (!rig || Object.keys(rig.parts).length >= MAX_RIG_PARTS) return;
    const { width, height } = sizeOf(input.asset);
    const parent = input.parentId !== undefined ? rig.parts[input.parentId] : undefined;
    const at = parent ? { x: parent.pivot.x, y: parent.pivot.y } : { x: width / 2, y: height / 2 };
    rig.parts[input.id] = {
      id: input.id,
      name: cleanName(input.name) || 'Part',
      assetId: input.asset.id,
      ...(parent ? { parentId: parent.id } : {}),
      pivot: { x: width / 2, y: height / 2 },
      rest: { ...at, rotation: 0, scaleX: 1, scaleY: 1 },
    };
    rig.drawOrder.push(input.id);
  };

export interface PartPatch {
  name?: string;
  pivot?: { x: number; y: number };
  rest?: Partial<Record<PartProp, number>>;
  /** null removes the limits. */
  rotationLimits?: { min: number; max: number } | null;
}

const finite = (v: number | undefined, fallback: number) => (v !== undefined && Number.isFinite(v) ? v : fallback);

/** The rest position that keeps a part's picture still when its pivot moves: rest + R·S·(new pivot − old pivot). */
export function movedRest(part: Pick<RigPartDef, 'pivot' | 'rest'>, pivot: { x: number; y: number }): { x: number; y: number } {
  const { x, y, rotation, scaleX, scaleY } = part.rest;
  const by = applyLinear(multiply(rotate(rotation), scale(scaleX, scaleY)), pivot.x - part.pivot.x, pivot.y - part.pivot.y);
  return { x: x + by.x, y: y + by.y };
}

/**
 * Edits a part's name, pivot, rest pose or rotation limits. A rest rotation is clamped to the limits. Moving the
 * pivot does not move the picture at rest (CHAR-11 AC1): only a rest position in the same patch does.
 */
export const updatePart =
  (characterId: string, partId: string, patch: PartPatch): Recipe =>
  (d) => {
    const part = rigOf(d, characterId)?.parts[partId];
    if (!part) return;
    if (patch.name !== undefined && cleanName(patch.name)) part.name = cleanName(patch.name);
    if (patch.pivot) {
      const pivot = { x: finite(patch.pivot.x, part.pivot.x), y: finite(patch.pivot.y, part.pivot.y) };
      const at = movedRest(part, pivot);
      part.pivot = pivot;
      part.rest.x = clampProp('x', at.x);
      part.rest.y = clampProp('y', at.y);
    }
    if (patch.rotationLimits === null) delete part.rotationLimits;
    else if (patch.rotationLimits) {
      const a = finite(patch.rotationLimits.min, -180);
      const b = finite(patch.rotationLimits.max, 180);
      part.rotationLimits = { min: Math.max(-360, Math.min(a, b)), max: Math.min(360, Math.max(a, b)) };
    }
    if (patch.rest)
      for (const p of PART_PROPS) {
        const v = patch.rest[p];
        if (v === undefined || !Number.isFinite(v)) continue;
        part.rest[p] = clampProp(p, v);
      }
    if (part.rotationLimits) part.rest.rotation = clampRotation(part as RigPartDef, part.rest.rotation).value;
  };

/** Why the part cannot take this parent, or null: no unknown parent and no cycle (CHARACTER_ENGINE §3.2). */
export function reparentProblem(rig: Rig, partId: string, parentId: string | null): string | null {
  if (parentId === null) return null;
  if (!rig.parts[parentId]) return 'That part no longer exists.';
  if (parentId === partId) return 'A part cannot be its own parent.';
  const limit = Object.keys(rig.parts).length;
  let cur: string | undefined = parentId;
  for (let hops = 0; cur !== undefined && hops <= limit; hops++) {
    if (cur === partId) return 'A part cannot hang from one of its own children.';
    cur = rig.parts[cur]?.parentId;
  }
  return null;
}

/** Re-parents a part (CHAR-02 AC4). The caller checks reparentProblem; a cycle is ignored here too. */
export const reparentPart =
  (characterId: string, partId: string, parentId: string | null): Recipe =>
  (d) => {
    const rig = rigOf(d, characterId);
    const part = rig?.parts[partId];
    if (!rig || !part || reparentProblem(rig as Rig, partId, parentId)) return;
    if (parentId === null) delete part.parentId;
    else part.parentId = parentId;
  };

/** Moves a part in the draw order: 0 is the back. */
export const moveInDrawOrder =
  (characterId: string, partId: string, index: number): Recipe =>
  (d) => {
    const rig = rigOf(d, characterId);
    if (!rig) return;
    const from = rig.drawOrder.indexOf(partId);
    if (from < 0) return;
    rig.drawOrder.splice(from, 1);
    rig.drawOrder.splice(Math.max(0, Math.min(rig.drawOrder.length, index)), 0, partId);
  };

/** Removes key tracks whose path matches, from every layer that shows the character. */
function dropTracks(d: Doc, characterId: string, match: (path: string) => boolean): void {
  for (const l of Object.values(d.entities.layers)) {
    if (l.kind !== 'character' || l.characterId !== characterId) continue;
    for (const path of Object.keys(l.anim)) if (match(path)) delete l.anim[path];
  }
}

function removePartIn(d: Doc, characterId: string, rig: Draft<Rig>, partId: string): void {
  const part = rig.parts[partId];
  if (!part) return;
  // Its children keep their place in the tree by hanging from its parent.
  for (const p of Object.values(rig.parts))
    if (p.parentId === partId) {
      if (part.parentId !== undefined) p.parentId = part.parentId;
      else delete p.parentId;
    }
  delete rig.parts[partId];
  rig.drawOrder = rig.drawOrder.filter((x) => x !== partId);
  dropTracks(d, characterId, (path) => path.startsWith(`part.${partId}.`));
}

/** Removes a part and its keys; its children move up to its parent. */
export const removePart =
  (characterId: string, partId: string): Recipe =>
  (d) => {
    const rig = rigOf(d, characterId);
    if (rig) removePartIn(d, characterId, rig, partId);
  };

/** The part's rotation clamped to its limits, and whether it was clamped (CHAR-02 AC3). */
export function clampRotation(part: Pick<RigPartDef, 'rotationLimits'>, rotation: number): { value: number; clamped: boolean } {
  const lim = part.rotationLimits;
  if (!lim) return { value: rotation, clamped: false };
  const value = Math.max(lim.min, Math.min(lim.max, rotation));
  return { value, clamped: value !== rotation };
}

// ---------- swap sets (CHAR-03, CHAR-04) ----------

export interface AddSwapSet {
  set: { id: string; slot: SwapSlot; name: string };
  variants: SwapVariant[];
  /** A new part that shows the set, or an existing part that switches to it. */
  part: { id: string; name: string; parentId?: string } | { partId: string };
}

/** Why the set cannot be added, or null. */
export function addSwapSetProblem(doc: ProjectDocument, characterId: string, input: AddSwapSet): string | null {
  if (input.variants.length === 0) return 'A set needs at least one image.';
  if ('partId' in input.part) return doc.entities.characters[characterId]?.rig?.parts[input.part.partId] ? null : 'That part no longer exists.';
  return addPartProblem(doc, characterId);
}

/** Adds a swap set and the part that shows it. The first variant is the default. */
export const addSwapSet =
  (characterId: string, input: AddSwapSet, assets: Readonly<Record<string, Asset>>): Recipe =>
  (d) => {
    const rig = rigOf(d, characterId);
    const first = input.variants[0];
    if (!rig || !first) return;
    rig.swapSets[input.set.id] = {
      id: input.set.id,
      slot: input.set.slot,
      name: cleanName(input.set.name) || 'Set',
      defaultVariantId: first.id,
      variants: input.variants.map((v) => ({ ...v, name: cleanName(v.name) || 'Variant' })),
    };
    if ('partId' in input.part) {
      const part = rig.parts[input.part.partId];
      if (!part) return;
      delete part.assetId;
      part.swapSetId = input.set.id;
      return;
    }
    if (Object.keys(rig.parts).length >= MAX_RIG_PARTS) return;
    const asset = assets[first.assetId];
    const { width, height } = asset ? sizeOf(asset) : { width: 200, height: 200 };
    const parent = input.part.parentId !== undefined ? rig.parts[input.part.parentId] : undefined;
    const at = parent ? { x: parent.pivot.x, y: parent.pivot.y } : { x: width / 2, y: height / 2 };
    rig.parts[input.part.id] = {
      id: input.part.id,
      name: cleanName(input.part.name) || 'Part',
      swapSetId: input.set.id,
      ...(parent ? { parentId: parent.id } : {}),
      pivot: { x: width / 2, y: height / 2 },
      rest: { ...at, rotation: 0, scaleX: 1, scaleY: 1 },
    };
    rig.drawOrder.push(input.part.id);
  };

export const addVariant =
  (characterId: string, setId: string, variant: SwapVariant): Recipe =>
  (d) => {
    const set = rigOf(d, characterId)?.swapSets[setId];
    if (set && !set.variants.some((v) => v.id === variant.id)) set.variants.push({ ...variant, name: cleanName(variant.name) || 'Variant' });
  };

export type VariantPatch = Partial<Pick<SwapVariant, 'name' | 'assetId' | 'offset'>> & {
  expression?: SwapVariant['expression'] | null;
  mouthShape?: SwapVariant['mouthShape'] | null;
};

export const updateVariant =
  (characterId: string, setId: string, variantId: string, patch: VariantPatch): Recipe =>
  (d) => {
    const v = rigOf(d, characterId)?.swapSets[setId]?.variants.find((x) => x.id === variantId);
    if (!v) return;
    if (patch.name !== undefined && cleanName(patch.name)) v.name = cleanName(patch.name);
    if (patch.assetId !== undefined) v.assetId = patch.assetId;
    if (patch.offset) v.offset = { x: finite(patch.offset.x, 0), y: finite(patch.offset.y, 0) };
    if (patch.expression === null) delete v.expression;
    else if (patch.expression !== undefined) v.expression = patch.expression;
    if (patch.mouthShape === null) delete v.mouthShape;
    else if (patch.mouthShape !== undefined) v.mouthShape = patch.mouthShape;
  };

export const setDefaultVariant =
  (characterId: string, setId: string, variantId: string): Recipe =>
  (d) => {
    const set = rigOf(d, characterId)?.swapSets[setId];
    if (set?.variants.some((v) => v.id === variantId)) set.defaultVariantId = variantId;
  };

/** Removes a variant and its swap keys. The last variant of a set cannot go: remove the set instead. */
export const removeVariant =
  (characterId: string, setId: string, variantId: string): Recipe =>
  (d) => {
    const set = rigOf(d, characterId)?.swapSets[setId];
    if (!set || set.variants.length <= 1) return;
    set.variants = set.variants.filter((v) => v.id !== variantId);
    if (set.defaultVariantId === variantId) set.defaultVariantId = set.variants[0]!.id;
    for (const l of Object.values(d.entities.layers)) {
      if (l.kind !== 'character' || l.characterId !== characterId) continue;
      const track = l.anim[`swap.${setId}`];
      if (!track) continue;
      track.keys = track.keys.filter((k) => k.value !== variantId);
      if (track.keys.length === 0) delete l.anim[`swap.${setId}`];
    }
  };

/**
 * Removes a swap set and its keys. A part that showed it keeps its place, keys and children, and shows the
 * set's default image instead, so nothing else is lost; remove the part itself in Body parts.
 */
export const removeSwapSet =
  (characterId: string, setId: string): Recipe =>
  (d) => {
    const rig = rigOf(d, characterId);
    const set = rig?.swapSets[setId];
    if (!rig || !set) return;
    const image = (set.variants.find((v) => v.id === set.defaultVariantId) ?? set.variants[0])!.assetId;
    for (const p of Object.values(rig.parts))
      if (p.swapSetId === setId) {
        delete p.swapSetId;
        p.assetId = image;
      }
    delete rig.swapSets[setId];
    dropTracks(d, characterId, (path) => path === `swap.${setId}`);
  };

// ---------- add to scene (CHAR-07) ----------

export interface AddCharacterLayer {
  id: string;
  clipId: string;
  character: Character;
  /** The character's content size (its image, or its rig's bounds at rest). */
  size: { width: number; height: number };
  /** The scene at the playhead (CHARACTER_ENGINE §8). */
  span: { start: number; duration: number };
  above?: string | null;
}

/** One character layer at the stage centre, fitted to half the stage, with a clip over the scene. */
export const addCharacterLayer =
  (input: AddCharacterLayer): Recipe =>
  (d) => {
    const { width: W, height: H } = d.settings;
    const w = Math.max(1, input.size.width);
    const h = Math.max(1, input.size.height);
    const k = clampProp('scaleX', Math.round(Math.min(1, (W * 0.5) / w, (H * 0.5) / h) * 10000) / 10000);
    const layer: Layer = {
      id: input.id,
      name: input.character.name,
      kind: 'character',
      visible: true,
      locked: false,
      characterId: input.character.id,
      base: { x: W / 2, y: H / 2, ...(k !== 1 ? { scaleX: k, scaleY: k } : {}) },
      anim: {},
      blendMode: 'normal',
    };
    d.entities.layers[input.id] = layer as Draft<Layer>;
    d.entities.clips[input.clipId] = { id: input.clipId, layerId: input.id, start: input.span.start, duration: input.span.duration };
    // In front of the selected layer (DD-17), never in front of the camera, which is first (PROJECT_SCHEMA §7.14).
    const anchor = input.above ? d.entities.layers[input.above] : undefined;
    if (anchor && anchor.kind !== 'camera') {
      const parentId = parentOf(d as ProjectDocument, anchor.id);
      const list = parentId === null ? d.order.visualRoot : (d.entities.layers[parentId]!.children ??= []);
      list.splice(list.indexOf(anchor.id), 0, input.id);
    } else d.order.visualRoot.splice(Math.min(1, d.order.visualRoot.length), 0, input.id);
  };

// ---------- part and swap keys in the editor (CHAR-02, CHAR-03) ----------

export const partPath = (partId: string, prop: PartProp) => `part.${partId}.${prop}`;
export const swapPath = (setId: string) => `swap.${setId}`;

function upsert(l: Draft<Layer>, path: string, t: number, value: number | string, ease: 'hold' | typeof DEFAULT_EASE, newId: () => string): void {
  const track = (l.anim[path] ??= { keys: [] });
  const at = track.keys.findIndex((k) => k.t === t);
  if (at >= 0) {
    track.keys[at]!.value = value;
    return;
  }
  const i = track.keys.findIndex((k) => k.t > t);
  const key = { id: newId(), t, value, ease };
  if (i < 0) track.keys.push(key);
  else track.keys.splice(i, 0, key);
}

/** A part's pose value on a layer at a tick: its rest value plus the layer's key offset. */
export function partValueAt(layer: Layer, part: RigPartDef, prop: PartProp, tick: number): number {
  const keys = layer.anim[partPath(part.id, prop)]?.keys;
  const offset = keys && keys.length > 0 ? (interpolate(keys, tick) ?? 0) : 0;
  return part.rest[prop] + (Number.isFinite(offset) ? offset : 0);
}

/**
 * Sets a part's pose values on a layer at a tick, as keys (offsets from the rest pose). A part has no
 * per-layer base value, so an edit in the editor always keys; the rest pose is edited in Character Studio [A].
 * Rotation is clamped to the part's limits (CHAR-02 AC3); the caller says so when clampRotation reports it.
 */
export const writePartProps =
  (layerId: string, partId: string, values: Partial<Record<PartProp, number>>, tick: number, newId: () => string): Recipe =>
  (d) => {
    const l = d.entities.layers[layerId];
    const part = l?.characterId !== undefined ? rigOf(d, l.characterId)?.parts[partId] : undefined;
    if (!l || !part) return;
    for (const p of PART_PROPS) {
      let v = values[p];
      if (v === undefined || !Number.isFinite(v)) continue;
      if (p === 'rotation') v = clampRotation(part as RigPartDef, v).value;
      if (p === 'scaleX' || p === 'scaleY') v = clampProp(p, v);
      // The stored offset stays inside the schema's ±1e9, whatever the rest pose is.
      const offset = Math.max(-NUM_BOUND, Math.min(NUM_BOUND, Math.round((v - part.rest[p]) * 10000) / 10000));
      upsert(l, partPath(partId, p), tick, offset, DEFAULT_EASE, newId);
    }
  };

/** Removes a part's keys at a tick; an empty track goes, so the part returns to its rest value. */
export const removePartKeysAt =
  (layerId: string, partId: string, props: readonly PartProp[], tick: number): Recipe =>
  (d) => {
    const l = d.entities.layers[layerId];
    if (!l) return;
    for (const p of props) {
      const path = partPath(partId, p);
      const track = l.anim[path];
      if (!track) continue;
      track.keys = track.keys.filter((k) => k.t !== tick);
      if (track.keys.length === 0) delete l.anim[path];
    }
  };

/** Sets a swap set's variant at a tick as a hold key (CHAR-03 AC1, CHAR-04 AC1). */
export const setSwapAt =
  (layerId: string, setId: string, variantId: string, tick: number, newId: () => string): Recipe =>
  (d) => {
    const l = d.entities.layers[layerId];
    const set = l?.characterId !== undefined ? rigOf(d, l.characterId)?.swapSets[setId] : undefined;
    if (!l || !set?.variants.some((v) => v.id === variantId)) return;
    upsert(l, swapPath(setId), tick, variantId, 'hold', newId);
  };

export const removeSwapAt =
  (layerId: string, setId: string, tick: number): Recipe =>
  (d) => {
    const l = d.entities.layers[layerId];
    const track = l?.anim[swapPath(setId)];
    if (!l || !track) return;
    track.keys = track.keys.filter((k) => k.t !== tick);
    if (track.keys.length === 0) delete l.anim[swapPath(setId)];
  };
