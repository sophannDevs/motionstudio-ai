// Cut-out parts made from one drawing (CHAR-10, CHAR-11; DEV-210; P14_SLICE1_PLAN). Every part cut from a drawing is
// an image of the same size as the drawing, transparent outside the part, so a joint clicked on the drawing is the
// part's pivot as it stands. Adding, re-cutting or re-parenting parts here keeps every part where it was at rest.
import type { Draft } from 'immer';
import { CUT_OUT_ENGINE, MAX_RIG_PARTS, type Asset, type ProjectDocument } from '../schema';
import { IDENTITY, NUM_BOUND, apply, clampProp, decompose, invert, multiply, partLocal, rigMatrices, type Character, type Matrix2x3 } from '../evaluator';
import { assetUses } from './assetUses';
import { clampRotation, movedRest, reparentProblem, type RigPartDef } from './characters';

type Recipe = (d: Draft<ProjectDocument>) => void;
type Rig = NonNullable<Character['rig']>;

export interface CutPart {
  /** An existing part's ID re-cuts it (its keys, limits and children stay); a new ID adds a part. */
  id: string;
  /** The part's new image. A new part needs one; an existing part without one keeps its image. */
  asset?: Asset;
  name?: string;
  /** For a new part: the part its pixels came from, already in the rig or earlier in the list. */
  from?: string;
  /** null: no parent. Left out: an existing part keeps its parent, a new one hangs from `from`. */
  parentId?: string | null;
  /** Where the part turns, in its image's pixels. Left out: an existing part keeps it, a new one uses the centre. */
  joint?: { x: number; y: number };
}

const near = (a: Matrix2x3, b: Matrix2x3) => a.every((v, i) => Math.abs(v - b[i]!) <= 1e-6 * Math.max(1, Math.abs(b[i]!)));
const finite = (p: { x: number; y: number }) => [p.x, p.y].every((v) => Number.isFinite(v) && Math.abs(v) <= NUM_BOUND);

/** The rig after the cut, or why it cannot be made. Nothing is changed. */
export function planCutParts(doc: ProjectDocument, characterId: string, input: readonly CutPart[]): { rig: Rig } | { problem: string } {
  const c = doc.entities.characters[characterId];
  if (c?.kind !== 'cutout' || !c.rig) return { problem: 'Only cut-out characters have parts.' };
  const parts = new Map<string, RigPartDef>(c.rig.drawOrder.map((id) => [id, c.rig!.parts[id]!]));
  const drawOrder = [...c.rig.drawOrder];
  /** Where each part's image lies at rest, in rig space. The cut must not change it. */
  const at = new Map<string, Matrix2x3>(rigMatrices(c.rig, undefined, 0));
  const assets = new Map(input.flatMap((p) => (p.asset ? [[p.asset.id, p.asset] as const] : [])));
  const imageOf = (p: RigPartDef) => (p.assetId === undefined ? undefined : (assets.get(p.assetId) ?? doc.entities.assets[p.assetId])?.image);
  const place = new Set<string>();
  /** New part → the part it was cut from. A source is always listed earlier, so this cannot loop. */
  const cutFrom = new Map<string, string>();

  if (new Set(input.map((p) => p.id)).size !== input.length) return { problem: 'A part is listed twice.' };
  for (const p of input) {
    if (p.asset && (p.asset.kind !== 'image' || !p.asset.image)) return { problem: 'A part needs an image.' };
    if (p.joint && !finite(p.joint)) return { problem: 'A joint is outside the drawing.' };
    const name = p.name?.trim().slice(0, 120);
    const old = parts.get(p.id);
    if (old) {
      if (p.asset && old.swapSetId !== undefined) return { problem: `“${old.name}” shows a set of images, so it cannot be re-cut.` };
      // Another size would move the pixels away from the joint and from the other parts. Only the first framing may
      // change it: one part, nothing to line up with, and a joint given on the new image.
      const was = old.assetId !== undefined ? doc.entities.assets[old.assetId]?.image : undefined;
      const now = p.asset?.image;
      const framing = c.rig.drawOrder.length === 1 && p.joint !== undefined;
      if (was && now && !framing && (was.width !== now.width || was.height !== now.height)) return { problem: `The new image of “${old.name}” is not the same size as the old one.` };
      const next: RigPartDef = { ...old, ...(name ? { name } : {}), ...(p.asset ? { assetId: p.asset.id } : {}) };
      if (p.joint) {
        next.rest = { ...old.rest, ...movedRest(old, p.joint) };
        next.pivot = { ...p.joint };
      }
      if (p.parentId !== undefined && (p.parentId ?? undefined) !== old.parentId) {
        if (p.parentId === null) delete next.parentId;
        else next.parentId = p.parentId;
        place.add(p.id);
      }
      parts.set(p.id, next);
      continue;
    }
    if (!p.asset?.image) return { problem: 'A new part needs an image.' };
    const from = p.from !== undefined ? parts.get(p.from) : undefined;
    if (p.from !== undefined && !from) return { problem: 'The part this was cut from no longer exists.' };
    if (from && !imageOf(from)) return { problem: `“${from.name}” shows a set of images, so nothing can be cut from it.` };
    const parentId = p.parentId === undefined ? p.from : (p.parentId ?? undefined);
    const { width, height } = p.asset.image;
    parts.set(p.id, {
      id: p.id,
      name: name || 'Part',
      assetId: p.asset.id,
      ...(parentId !== undefined ? { parentId } : {}),
      pivot: p.joint ? { ...p.joint } : { x: width / 2, y: height / 2 },
      rest: { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1 }, // placed below
    });
    at.set(p.id, (from && at.get(from.id)) ?? IDENTITY);
    place.add(p.id);
    // In front of the part it was cut from, and of everything already cut from that part in this list.
    if (p.from !== undefined) cutFrom.set(p.id, p.from);
    const isFrom = (id: string | undefined): boolean => id !== undefined && (id === p.from || isFrom(cutFrom.get(id)));
    drawOrder.splice(p.from === undefined ? drawOrder.length : drawOrder.findLastIndex(isFrom) + 1, 0, p.id);
  }
  if (parts.size > MAX_RIG_PARTS) return { problem: `A character has at most ${MAX_RIG_PARTS} parts.` };

  const rig: Rig = { ...c.rig, parts: Object.fromEntries(parts), drawOrder };
  for (const p of input) {
    const part = parts.get(p.id)!;
    // Checked on the finished tree, so a loop made of new parts is found too.
    const loop = reparentProblem(rig, part.id, part.parentId ?? null);
    if (loop) return { problem: loop };
    const from = p.from !== undefined ? parts.get(p.from) : undefined;
    const a = imageOf(part);
    const b = from && imageOf(from);
    if (a && b && (a.width !== b.width || a.height !== b.height)) return { problem: `“${part.name}” and “${from!.name}” are not the same size, so they do not come from one drawing.` };
  }
  for (const id of place) {
    const part = parts.get(id)!;
    const own = at.get(id)!;
    const parent = part.parentId !== undefined ? at.get(part.parentId)! : IDENTITY;
    const inverse = invert(parent);
    // The same place as its parent is exactly no change, with no rounding.
    const local = own === parent ? IDENTITY : inverse ? multiply(inverse, own) : null;
    if (!local) return { problem: `“${part.name}” cannot hang from a part scaled to nothing.` };
    const { rotation: turned, scaleX, scaleY } = decompose(local);
    // The same turn counted from the part's own rest pose (350° stays near 350°, not -10°).
    const rotation = turned + 360 * Math.round((part.rest.rotation - turned) / 360);
    const rest = { ...apply(local, part.pivot.x, part.pivot.y), rotation, scaleX, scaleY };
    const placed: RigPartDef = { ...part, rest };
    const inRange = (Object.keys(rest) as (keyof typeof rest)[]).every((k) => Number.isFinite(rest[k]) && clampProp(k, rest[k]) === rest[k]);
    // A turned part under an unevenly scaled parent would need a slant, which a part cannot have.
    if (!inRange || !near(partLocal(placed, rest), local)) return { problem: `“${part.name}” would change shape under that parent. Choose another parent.` };
    if (clampRotation(part, rotation).clamped) return { problem: `“${part.name}” would rest outside its rotation limits under that parent.` };
    rig.parts[id] = placed;
  }
  return { rig };
}

/** Why the parts cannot be cut, or null. */
export function cutPartsProblem(doc: ProjectDocument, characterId: string, input: readonly CutPart[]): string | null {
  const r = planCutParts(doc, characterId, input);
  return 'problem' in r ? r.problem : null;
}

/**
 * Adds, re-cuts, joins and re-parents parts together, as one undo step. A replaced image that the cut-out tool made
 * and that nothing uses any more leaves the Library too; an imported image never does. Does nothing if the plan has
 * a problem: the caller shows cutPartsProblem first.
 */
export const cutParts =
  (characterId: string, input: readonly CutPart[]): Recipe =>
  (d) => {
    const doc = d as ProjectDocument;
    const plan = planCutParts(doc, characterId, input);
    if ('problem' in plan) return;
    const replaced = input.flatMap((p) => (p.asset ? (doc.entities.characters[characterId]!.rig!.parts[p.id]?.assetId ?? []) : []));
    for (const p of input) if (p.asset) d.entities.assets[p.asset.id] = { ...p.asset } as Draft<Asset>;
    d.entities.characters[characterId]!.rig = plan.rig as Draft<Rig>;
    for (const id of new Set(replaced)) {
      const origin = d.entities.assets[id]?.origin;
      if (origin?.kind === 'generated' && origin.engine === CUT_OUT_ENGINE && assetUses(doc, id).length === 0) delete d.entities.assets[id];
    }
  };
