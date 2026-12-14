// Cut-out rig evaluation (CHARACTER_ENGINE §3 and §4; DEC-034; DEV-032). A rig is a tree of parts drawn in
// `drawOrder`. Each part sits at its rest pose relative to its parent, plus the layer's part keys
// (`part.<id>.<prop>`, added to the rest pose), and turns about its pivot in image pixels:
//   local(part) = T(x, y) · R(rotation) · S(scaleX, scaleY) · T(−px, −py)
//   rig(part)   = rig(parent) · local(part)
// Swap keys (`swap.<setId>`, hold only) choose which image a part shows at a tick.
import type { Layer, ProjectDocument } from '../schema';
import { PART_PROPS } from '../schema';
import { interpolate } from './ease';
import { apply, IDENTITY, multiply, rotate, scale, translate, type Matrix2x3 } from './matrix';

export type Character = ProjectDocument['entities']['characters'][string];
type Rig = NonNullable<Character['rig']>;
type Part = Rig['parts'][string];
type SwapSet = Rig['swapSets'][string];
export type PartProp = (typeof PART_PROPS)[number];

/** An image a part shows: its asset, or the chosen variant of its swap set with the variant's offset. */
export interface PartImage {
  assetId: string;
  offset: { x: number; y: number };
}

/** The variant a swap set shows at a tick: the last hold key at or before it, else the set's default. */
export function swapVariantAt(layer: Layer | undefined, set: SwapSet, tick: number): SwapSet['variants'][number] {
  const byId = (id: unknown) => set.variants.find((v) => v.id === id);
  const keys = layer?.anim[`swap.${set.id}`]?.keys;
  let chosen = byId(set.defaultVariantId) ?? set.variants[0]!;
  if (keys)
    for (const k of keys) {
      if (k.t > tick) break;
      chosen = byId(k.value) ?? chosen;
    }
  return chosen;
}

/** A part's pose at a tick: the rest pose plus the layer's part keys (offsets). */
export function partPose(part: Part, layer: Layer | undefined, tick: number): Record<PartProp, number> {
  const pose = { ...part.rest };
  for (const p of PART_PROPS) {
    const keys = layer?.anim[`part.${part.id}.${p}`]?.keys;
    const v = keys && keys.length > 0 ? interpolate(keys, tick) : undefined;
    if (v !== undefined && Number.isFinite(v)) pose[p] += v;
  }
  return pose;
}

export function partLocal(part: Part, pose: Record<PartProp, number>): Matrix2x3 {
  return multiply(multiply(multiply(translate(pose.x, pose.y), rotate(pose.rotation)), scale(pose.scaleX, pose.scaleY)), translate(-part.pivot.x, -part.pivot.y));
}

/**
 * Each part's matrix in rig space at a tick, parents first. A parent chain is followed at most once per part,
 * so a crafted rig cannot loop (cycles are also refused by the project rules).
 */
export function rigMatrices(rig: Rig, layer: Layer | undefined, tick: number): Map<string, Matrix2x3> {
  const out = new Map<string, Matrix2x3>();
  const visiting = new Set<string>();
  const of = (id: string): Matrix2x3 => {
    const done = out.get(id);
    if (done) return done;
    const part = rig.parts[id];
    if (!part || visiting.has(id)) return IDENTITY;
    visiting.add(id);
    const parent = part.parentId !== undefined && rig.parts[part.parentId] ? of(part.parentId) : IDENTITY;
    const m = multiply(parent, partLocal(part, partPose(part, layer, tick)));
    visiting.delete(id);
    out.set(id, m);
    return m;
  };
  for (const id of Object.keys(rig.parts)) of(id);
  return out;
}

/** The image a part shows at a tick. A mouth whose chosen image is missing falls back to `rest` (§4). */
export function partImage(rig: Rig, part: Part, layer: Layer | undefined, tick: number, usable: (assetId: string) => boolean): PartImage | null {
  if (part.assetId !== undefined) return { assetId: part.assetId, offset: { x: 0, y: 0 } };
  const set = part.swapSetId !== undefined ? rig.swapSets[part.swapSetId] : undefined;
  if (!set) return null;
  let v = swapVariantAt(layer, set, tick);
  if (set.slot === 'mouth' && !usable(v.assetId)) v = set.variants.find((x) => x.mouthShape === 'rest') ?? v;
  return { assetId: v.assetId, offset: v.offset ?? { x: 0, y: 0 } };
}

/** The union of the parts' boxes at rest, in rig space: the character layer's content box (§3.2). */
export function rigBounds(rig: Rig, sizeOf: (assetId: string) => { width: number; height: number }, usable: (assetId: string) => boolean): { x: number; y: number; width: number; height: number } {
  const rest = rigMatrices(rig, undefined, 0);
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const id of rig.drawOrder) {
    const part = rig.parts[id];
    const m = rest.get(id);
    if (!part || !m) continue;
    const img = partImage(rig, part, undefined, 0, usable);
    if (!img) continue;
    const { width, height } = sizeOf(img.assetId);
    for (const [px, py] of [
      [0, 0],
      [width, 0],
      [width, height],
      [0, height],
    ] as const) {
      const p = apply(m, px + img.offset.x, py + img.offset.y);
      x0 = Math.min(x0, p.x);
      y0 = Math.min(y0, p.y);
      x1 = Math.max(x1, p.x);
      y1 = Math.max(y1, p.y);
    }
  }
  if (!Number.isFinite(x0)) return { x: 0, y: 0, width: 0, height: 0 };
  return { x: x0, y: y0, width: x1 - x0, height: y1 - y0 };
}
