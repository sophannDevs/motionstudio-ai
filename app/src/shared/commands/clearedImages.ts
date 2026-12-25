// Putting cleared pictures into the project (ASSET-07, DEV-242): each one is a new image, and it can take the place of
// its original in every scene and character. The original stays in the Library.
import type { Draft } from 'immer';
import type { Asset, ProjectDocument } from '../schema';

export interface ClearedImage {
  /** The picture it was made from. */
  originalId: string;
  asset: Asset;
}

/** The label a cleared picture is saved under: "alex-walk.png" becomes "alex-walk (clear)". Main keeps 50 characters of it. */
export function clearedLabel(name: string): string {
  const end = ' (clear)';
  const base = [...name.replace(/\.[a-z0-9]{1,5}$/i, '').trim()].slice(0, 50 - end.length).join('').trim();
  return `${base || 'Image'}${end}`;
}

/**
 * Whether a picture of this size can take the original's place without a change of size or position in the scenes: they
 * are drawn from the recorded size, which for a photo with a rotation tag is not the decoded one (KI-42).
 */
export const fitsOriginal = (original: Pick<Asset, 'image'> | undefined, size: { width: number; height: number }): boolean =>
  original?.image?.width === size.width && original.image.height === size.height;

/** Every place that shows a picture; the same places as `assetUses` names. Sounds are not pictures. */
function useInstead(d: Draft<ProjectDocument>, from: string, to: string): void {
  const e = d.entities;
  for (const l of Object.values(e.layers)) if (l.assetId === from) l.assetId = to;
  for (const c of Object.values(e.clips)) if (c.assetId === from) c.assetId = to;
  for (const c of Object.values(e.characters)) {
    if (c.imageAssetId === from) c.imageAssetId = to;
    for (const p of Object.values(c.rig?.parts ?? {})) if (p.assetId === from) p.assetId = to;
    for (const s of Object.values(c.rig?.swapSets ?? {})) for (const v of s.variants) if (v.assetId === from) v.assetId = to;
  }
}

/** Adds cleared pictures and, with `replace`, uses each one where its original is used, as one undo step. */
export const addClearedImages =
  (items: readonly ClearedImage[], replace: boolean) =>
  (d: Draft<ProjectDocument>): void => {
    for (const { originalId, asset } of items) {
      d.entities.assets[asset.id] = { ...asset } as Draft<Asset>;
      if (replace && asset.image && fitsOriginal(d.entities.assets[originalId] as Asset | undefined, asset.image)) useInstead(d, originalId, asset.id);
    }
  };
