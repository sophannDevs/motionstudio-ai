// "Sort into a character" (ASSET-06, DEV-241; P16A_IMPORT_UI_PROPOSAL §2): each picture gets a use and a label, and
// one undo step makes or changes the character. It is made of the existing character commands, so nothing that reads a
// character has to change. The plan says what each picture will do, and why the step cannot be taken, before it is.
import { produce, type Draft } from 'immer';
import { MAX_RIG_PARTS, MAX_SWAP_VARIANTS, type Asset, type ProjectDocument } from '../schema';
import type { Character } from '../evaluator';
import type { PictureUse } from '../text/pictureNames';
import { speakerKey } from '../text/script';
import {
  EXPRESSIONS,
  MOUTH_SHAPES,
  SPEAKER_COLOURS,
  addPart,
  addSwapSet,
  addVariant,
  characterNameProblem,
  convertToCutout,
  createCharacter,
  moveInDrawOrder,
  updatePart,
  updateVariant,
  type SwapSetDef,
  type SwapVariant,
} from './characters';
import { mouthSets } from './production';

type Recipe = (d: Draft<ProjectDocument>) => void;
type Rig = NonNullable<Character['rig']>;
type SetUse = Exclude<PictureUse, 'part'>;

export interface PictureRow {
  /** New for every picture: the ID of the part or set image made from it. */
  id: string;
  asset: Asset;
  use: PictureUse | 'skip';
  /** Happy, Rest, Walk, Left arm: the app's own expressions and mouth shapes are known by their names. */
  label: string;
  /** When the character already has the label: change that picture, or leave this one out. */
  inUse: 'replace' | 'skip';
}

/** IDs for what the step may add. */
export interface SortIds {
  character: string;
  body: string;
  /** The picture a new pose set keeps from the part it takes over. */
  own: string;
  sets: Record<SetUse, string>;
  parts: Record<'expression' | 'mouth', string>;
}

export interface SortInput {
  to: { characterId: string } | { name: string };
  rows: readonly PictureRow[];
  /** The part new faces and mouths hang from. Left out: the head, or the only part. */
  hangFrom?: string;
  /** The part a new pose set takes over. Left out: the body. */
  takeOver?: string;
  ids: SortIds;
}

/** A part to choose; `value` is undefined until there is an answer. */
export interface PartChoice {
  options: { id: string; name: string }[];
  value: string | undefined;
}
export type Shown = { partId: string } | { setId: string; variantId: string };

export interface RowPlan {
  /** The character has this label already. */
  taken: boolean;
  /** It has this very picture under it, so there is nothing to do. */
  same: boolean;
  problem: string | null;
  /** Where to see it on the character in `after`. */
  shown: Shown | null;
}

export interface SortPlan {
  characterId: string;
  rows: Record<string, RowPlan>;
  /** How many pictures the step adds or replaces. */
  count: number;
  /** How many of them take the place of a picture the character has. */
  replaced: number;
  /** A one-picture (Static) character becomes a cut-out. */
  becomesCutout: boolean;
  /** Asked only when a new face or mouth set, or a new pose set, needs one. */
  hang: PartChoice | null;
  takeOver: PartChoice | null;
  /** Worth knowing, but nothing to stop for. */
  notes: string[];
  /** Why the step cannot be taken yet, or null. */
  problem: string | null;
  /** The project with every row that has no problem; null when there is no character to show. */
  after: ProjectDocument | null;
  recipe: Recipe;
}

const TAGS = { expression: EXPRESSIONS, mouth: MOUTH_SHAPES } as const;
const SET_NAME: Record<SetUse, string> = { expression: 'Expressions', mouth: 'Mouth shapes', pose: 'Poses' };
const PART_NAME = { expression: 'Face', mouth: 'Mouth' } as const;
const SIZES_DIFFER: Record<SetUse, string> = {
  expression: 'These faces are not the same size, so the face may jump.',
  mouth: 'These mouth shapes are not the same size, so the mouth may jump.',
  pose: 'These poses are not the same size, so the character may jump.',
};

type Tag = (typeof EXPRESSIONS)[number] | (typeof MOUTH_SHAPES)[number];
/** The name of an expression or a mouth shape: neutral → Neutral. */
export const tagName = (tag: Tag): string => tag.slice(0, 1).toUpperCase() + tag.slice(1);
const same = (a: string, b: string) => speakerKey(a) === speakerKey(b);
const clean = (label: string) => label.trim().slice(0, 120);

/** The app's own expression or mouth shape with this name, if it is one. */
function tagOf(use: PictureUse, label: string): Pick<SwapVariant, 'expression' | 'mouthShape'> {
  const expression = use === 'expression' ? EXPRESSIONS.find((t) => same(t, label)) : undefined;
  const mouthShape = use === 'mouth' ? MOUTH_SHAPES.find((t) => same(t, label)) : undefined;
  return { ...(expression ? { expression } : {}), ...(mouthShape ? { mouthShape } : {}) };
}
const tagIn = (v: Pick<SwapVariant, 'expression' | 'mouthShape'>): Tag | undefined => v.expression ?? v.mouthShape;

/** Why a set's picture cannot take this expression, mouth shape or name, or null: each is used once (proposal §3). */
export function labelProblem(set: SwapSetDef, variantId: string, { tag, name }: { tag?: Tag; name?: string }): string | null {
  const others = set.variants.filter((v) => v.id !== variantId);
  if (tag && others.some((v) => tagIn(v) === tag)) return `Another picture is already ${tagName(tag)}.`;
  // A picture answers to its name, and to Happy when that is its expression, as in holder().
  const own = clean(name ?? '');
  return own && others.some((v) => same(v.name, own) || same(tagIn(v) ?? '', own)) ? `Another picture is already ${own}.` : null;
}

/** The set of this kind that the character shows. */
function setOf(rig: Rig, use: SetUse): SwapSetDef | undefined {
  return rig.drawOrder.flatMap((id) => rig.swapSets[rig.parts[id]?.swapSetId ?? ''] ?? []).find((s) => s.slot === use);
}
/** The picture that has the label: by its expression or shape, and by its name when it has none. */
function holder(set: SwapSetDef | undefined, use: SetUse, label: string): SwapVariant | undefined {
  const tag = tagIn(tagOf(use, label));
  if (!tag) return set?.variants.find((v) => same(v.name, label));
  return set?.variants.find((v) => tagIn(v) === tag) ?? set?.variants.find((v) => tagIn(v) === undefined && same(v.name, label));
}

const rootOf = (rig: Rig) => rig.drawOrder.find((id) => rig.parts[id]?.parentId === undefined);

export function planSort(doc: ProjectDocument, input: SortInput): SortPlan {
  const { to, ids } = input;
  const old = 'characterId' in to ? doc.entities.characters[to.characterId] : undefined;
  const characterId = old?.id ?? ids.character;
  const wanted = input.rows.filter((r): r is PictureRow & { use: PictureUse } => r.use !== 'skip');
  // A new character is made from the picture everything else hangs from, wherever it is in the list: its body, else a
  // pose (standing, if there is one), else its first part.
  const called = (use: PictureUse, name: RegExp) => wanted.find((r) => r.use === use && name.test(r.label.trim()));
  const first = old ? undefined : (called('part', /^(body|torso)$/i) ?? called('pose', /^(stand|front|idle)/i) ?? called('pose', /^/) ?? called('part', /^/));

  const start: Recipe = (d) => {
    if (old?.kind === 'static') convertToCutout(characterId, ids.body)(d);
    if (old || !first || !('name' in to)) return;
    const speakerColor = SPEAKER_COLOURS[Object.keys(d.entities.characters).length % SPEAKER_COLOURS.length]!;
    const rootPartId = first.use === 'part' ? first.id : ids.body;
    createCharacter({ id: characterId, name: to.name, kind: 'cutout', asset: first.asset, speakerColor, rootPartId })(d);
    if (first.use === 'part') updatePart(characterId, first.id, { name: first.label })(d);
  };
  const base = produce(doc, start);
  const rig: Rig = base.entities.characters[characterId]?.rig ?? { parts: {}, drawOrder: [], swapSets: {} };
  const root = rootOf(rig);
  const sets = { expression: setOf(rig, 'expression'), mouth: setOf(rig, 'mouth'), pose: setOf(rig, 'pose') };

  // ---------- each picture ----------
  const part = (r: PictureRow) => (old ? Object.values(rig.parts).find((p) => same(p.name, r.label)) : undefined);
  const facts = wanted.map((r) => {
    const label = clean(r.label);
    const has = !label ? undefined : r.use === 'part' ? part(r) : holder(sets[r.use], r.use, label);
    const isSame = has?.assetId === r.asset.id;
    return { r, use: r.use, label, has, isSame, active: !(has && (isSame || r.inUse === 'skip')) };
  });
  type Fact = (typeof facts)[number];
  const active = facts.filter((f) => f.active);
  const nameOf = (f: Fact) => {
    const tag = tagIn(tagOf(f.use, f.label));
    return tag ? tagName(tag) : f.label;
  };
  // Two rows for one place: the same label, or two labels of one picture, its expression and its own name.
  const twins = (f: Fact) => facts.filter((x) => (x.active || x.isSame) && x.use === f.use && (same(x.label, f.label) || (f.has !== undefined && x.has?.id === f.has.id)));
  const problemOf = (f: Fact): string | null => {
    if (!f.label) return 'It needs a label.';
    if (!f.active && !f.isSame) return null;
    const all = twins(f);
    if (all.length > 1) {
      const are = all.every((x) => same(x.label, f.label)) ? `are ${nameOf(f)}` : `are for “${f.has!.name}”`;
      return all.length === 2 ? `Two pictures ${are}. Change one.` : `${all.length} pictures ${are}. Keep one and change the others.`;
    }
    if (f.use !== 'part' || !f.has || f.isSame) return null;
    // As when a part is cut again: another size would move the part away from its joint.
    const now = f.has.assetId !== undefined ? doc.entities.assets[f.has.assetId]?.image : undefined;
    const next = f.r.asset.image;
    if (f.has.assetId === undefined) return `“${f.has.name}” shows a set of images, so it cannot be replaced. Type another name, or choose Skip.`;
    return now && next && (now.width !== next.width || now.height !== next.height) ? `“${f.has.name}” is ${now.width}×${now.height} and this is ${next.width}×${next.height}. Type another name, or choose Skip.` : null;
  };
  const problems = new Map(facts.map((f) => [f.r.id, problemOf(f)]));
  const good = active.filter((f) => !problems.get(f.r.id));
  const of = <U extends PictureUse>(use: U) => good.filter((f): f is Fact & { use: U } => f.use === use);

  // ---------- the parts that new sets need ----------
  const newParts = of('part').filter((f) => !f.has && f.r !== first);
  const partOptions = (ok: (p: Rig['parts'][string]) => boolean) => [
    ...rig.drawOrder.flatMap((id) => (rig.parts[id] && ok(rig.parts[id]) ? [{ id, name: rig.parts[id].name }] : [])),
    ...newParts.map((f) => ({ id: f.r.id, name: f.label })),
  ];
  const needs = (use: SetUse) => !sets[use] && active.some((f) => f.use === use);
  const chosen = (options: PartChoice['options'], wish: string | undefined, likely: string | undefined): PartChoice => ({
    options,
    value: options.find((o) => o.id === wish)?.id ?? options.find((o) => o.id === likely)?.id ?? (options.length === 1 ? options[0]!.id : undefined),
  });
  let hang: PartChoice | null = null;
  if (needs('expression') || needs('mouth')) {
    const options = partOptions(() => true);
    hang = chosen(options, input.hangFrom, options.find((o) => /head/i.test(o.name))?.id);
  }
  // A part that shows a set already would lose it. A character made from a pose shows its poses on that first part.
  const bodies = first?.use === 'pose' ? rig.drawOrder.map((id) => ({ id, name: rig.parts[id]!.name })) : partOptions((p) => p.assetId !== undefined);
  const takeOver = needs('pose') ? chosen(bodies, input.takeOver, root) : null;

  // ---------- the step ----------
  const variant = (f: Fact): SwapVariant => ({ id: f.r.id, name: nameOf(f), assetId: f.r.asset.id, ...tagOf(f.use, f.label) });
  const fill = (use: SetUse, rows: readonly Fact[], add: (variants: SwapVariant[]) => Recipe): Recipe => (d) => {
    const set = sets[use];
    if (!set) return rows.length > 0 ? add(rows.map(variant))(d) : undefined;
    for (const f of rows)
      if (f.has) updateVariant(characterId, set.id, f.has.id, { assetId: f.r.asset.id, ...tagOf(use, f.label) })(d);
      else addVariant(characterId, set.id, variant(f))(d);
  };
  const face = (use: 'expression' | 'mouth') =>
    fill(use, of(use), (variants) => (d) => {
      const parentId = hang?.value;
      if (parentId === undefined) return;
      // Neutral and Rest come first, as the picture that shows until a key says otherwise.
      const order = (v: SwapVariant) => ((TAGS[use] as readonly Tag[]).indexOf(tagIn(v)!) + 1 || TAGS[use].length + 1);
      const list = [...variants].sort((a, b) => order(a) - order(b));
      const mouth = use === 'expression' && sets.mouth ? rig.drawOrder.findIndex((id) => rig.parts[id]?.swapSetId === sets.mouth!.id) : -1;
      addSwapSet(characterId, { set: { id: ids.sets[use], slot: use, name: SET_NAME[use] }, variants: list, part: { id: ids.parts[use], name: PART_NAME[use], parentId } }, d.entities.assets as ProjectDocument['entities']['assets'])(d);
      // A new face goes behind the mouth the character has.
      if (mouth >= 0) moveInDrawOrder(characterId, ids.parts[use], mouth)(d);
    });
  const recipe: Recipe = (d) => {
    start(d);
    for (const f of of('part')) {
      if (f.has) d.entities.characters[characterId]!.rig!.parts[f.has.id]!.assetId = f.r.asset.id;
      else if (f.r !== first) addPart(characterId, { id: f.r.id, name: f.label, asset: f.r.asset, ...(root !== undefined ? { parentId: root } : {}) })(d);
    }
    fill('pose', of('pose'), (variants) => (d2) => {
      const partId = takeOver?.value;
      const own = partId !== undefined ? d2.entities.characters[characterId]?.rig?.parts[partId]?.assetId : undefined;
      if (partId === undefined || own === undefined) return;
      // The part's own picture stays the one that shows, under its label when it is one of the poses.
      const file = clean((d2.entities.assets[own]?.name ?? '').replace(/\.[A-Za-z0-9]+$/, '')) || 'Pose';
      // A label that was chosen wins: the part's own picture then gets a number.
      const free = (n: number): string => (variants.some((v) => same(v.name, n === 1 ? file : `${file} ${n}`)) ? free(n + 1) : n === 1 ? file : `${file} ${n}`);
      const mine = variants.find((v) => v.assetId === own) ?? { id: ids.own, name: free(1), assetId: own };
      const all = [mine, ...variants.filter((v) => v !== mine)];
      addSwapSet(characterId, { set: { id: ids.sets.pose, slot: 'pose', name: SET_NAME.pose }, variants: all, part: { partId } }, {})(d2);
    })(d);
    face('expression')(d);
    face('mouth')(d);
  };
  const after = old || first ? produce(doc, recipe) : null;
  const made = after?.entities.characters[characterId]?.rig;

  // ---------- what to say ----------
  const notes: string[] = [];
  let full: string | null = null;
  if (made && Object.keys(rig.parts).length + newParts.length + Number(needs('expression')) + Number(needs('mouth')) > MAX_RIG_PARTS) full = `A character has at most ${MAX_RIG_PARTS} parts.`;
  // The project format's own limit; sets stay when their part is removed.
  if (made && Object.keys(made.swapSets).length > MAX_RIG_PARTS) full ??= `A character has at most ${MAX_RIG_PARTS} sets of images.`;
  for (const use of ['pose', 'expression', 'mouth'] as const) {
    const set = made?.swapSets[sets[use]?.id ?? ids.sets[use]];
    if (!set || of(use).length === 0) continue;
    if (set.variants.length > MAX_SWAP_VARIANTS) full ??= `${set.name}: a set has at most ${MAX_SWAP_VARIANTS} pictures, and this would be ${set.variants.length}.`;
    const sizes = new Set(set.variants.map((v) => `${after!.entities.assets[v.assetId]?.image?.width}×${after!.entities.assets[v.assetId]?.image?.height}`));
    if (sizes.size > 1) notes.push(SIZES_DIFFER[use]);
    if (use === 'mouth' && mouthSets(after!.entities.characters[characterId]!).length === 0) notes.push('AI Studio can move this mouth only when it has Rest and one of AI, O, E or U.');
  }
  const shown = (f: Fact): Shown | null => {
    const id = f.has?.id ?? f.r.id;
    if (f.use === 'part') return made?.parts[id] ? { partId: id } : null;
    const set = made?.swapSets[sets[f.use]?.id ?? ids.sets[f.use]];
    return set?.variants.some((v) => v.id === id) ? { setId: set.id, variantId: id } : null;
  };
  const problem =
    ('name' in to ? characterNameProblem(doc, characterId, to.name) : old ? null : 'Choose a character.') ??
    facts.flatMap((f) => problems.get(f.r.id) ?? [])[0] ??
    (active.length === 0 ? 'Choose what at least one picture is.' : null) ??
    (!old && !first ? 'A new character needs a picture that is a Pose or a Body part.' : null) ??
    ((hang ?? takeOver) && Object.keys(rig.parts).length + newParts.length === 0 ? 'This character has no parts. Add a picture that is a Body part.' : null) ??
    (hang && hang.value === undefined ? `Choose the part the ${needs('expression') ? 'face' : 'mouth'} hangs from.` : null) ??
    (takeOver && takeOver.value === undefined ? (takeOver.options.length > 0 ? 'Choose the part the poses take over.' : 'Every part already shows a set of images, so there is no part for new poses.') : null) ??
    full;
  return {
    characterId,
    rows: Object.fromEntries(facts.map((f) => [f.r.id, { taken: f.has !== undefined, same: f.isSame, problem: problems.get(f.r.id) ?? null, shown: shown(f) }])),
    count: active.length,
    replaced: active.filter((f) => f.has).length,
    becomesCutout: old?.kind === 'static' && active.length > 0,
    hang,
    takeOver,
    notes,
    problem,
    after,
    recipe,
  };
}
