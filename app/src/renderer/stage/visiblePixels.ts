// Where an image has something to see (CHAR-11 AC5, DEV-210). Parts cut from one drawing share the drawing's size,
// so their image boxes all overlap: selection, the outline, the turn handle and the rotation wedge use the visible
// pixels instead. While an image is loading, or cannot be read, its box is used, as before.
import { useEffect, useMemo, useState } from 'react';
import type { Asset } from '../../shared/schema';

/** A box as fractions of the image's size. */
export interface VisibleBox {
  x: number;
  y: number;
  width: number;
  height: number;
}
export interface VisiblePixels {
  width: number;
  height: number;
  /** One byte per pixel: 1 where the image can be seen. */
  bits: Uint8Array;
  /** The smallest box around the visible pixels, or null when there are none. */
  box: VisibleBox | null;
}
export const FULL_BOX: VisibleBox = { x: 0, y: 0, width: 1, height: 1 };

/** Fainter than this out of 255 counts as empty [A]. */
const MIN_ALPHA = 8;
/** Larger images are read at this size, so one image costs at most 1 MB here [A]. */
const MAX_SIDE = 1024;
const MAX_KEPT = 200;

/** Reads the visible pixels from RGBA data. */
export function visibleIn(rgba: ArrayLike<number>, width: number, height: number): VisiblePixels {
  const bits = new Uint8Array(width * height);
  let x0 = width;
  let y0 = height;
  let x1 = -1;
  let y1 = -1;
  for (let y = 0, i = 0; y < height; y++)
    for (let x = 0; x < width; x++, i++) {
      if (rgba[i * 4 + 3]! < MIN_ALPHA) continue;
      bits[i] = 1;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      y1 = y;
    }
  return { width, height, bits, box: x1 < 0 ? null : { x: x0 / width, y: y0 / height, width: (x1 + 1 - x0) / width, height: (y1 + 1 - y0) / height } };
}

/** Whether a point, as fractions of the image's size, is on the image and visible. Without pixels, the box counts. */
export function isVisibleAt(v: VisiblePixels | undefined, fx: number, fy: number): boolean {
  if (!(fx >= 0 && fy >= 0 && fx <= 1 && fy <= 1)) return false;
  if (!v) return true;
  const x = Math.min(v.width - 1, Math.floor(fx * v.width));
  const y = Math.min(v.height - 1, Math.floor(fy * v.height));
  return v.bits[y * v.width + x] === 1;
}

const kept = new Map<string, VisiblePixels>();
const loading = new Map<string, Promise<void>>();
// Replace keeps an asset's ID, so the content hash is part of the key.
const keyOf = (session: string, a: Asset) => `${session}/${a.id}/${a.sha256}`;

function load(session: string, a: Asset): Promise<void> {
  const key = keyOf(session, a);
  const busy = loading.get(key);
  if (busy) return busy;
  const run = (async () => {
    const img = new Image();
    img.crossOrigin = 'anonymous'; // without it the canvas could not be read
    img.src = `ms-media://${encodeURIComponent(session)}/asset/${encodeURIComponent(a.id)}`;
    await img.decode();
    const k = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(img.naturalWidth * k));
    c.height = Math.max(1, Math.round(img.naturalHeight * k));
    const g = c.getContext('2d', { willReadFrequently: true });
    if (!g) return;
    g.drawImage(img, 0, 0, c.width, c.height);
    kept.set(key, visibleIn(g.getImageData(0, 0, c.width, c.height).data, c.width, c.height));
    if (kept.size > MAX_KEPT) kept.delete(kept.keys().next().value!);
  })()
    .catch(() => undefined) // the box is used instead
    .finally(() => loading.delete(key));
  loading.set(key, run);
  return run;
}

/** The visible pixels of these images, by asset ID; undefined while loading, when unreadable, and for images with no transparency. */
export function useVisiblePixels(session: string | null, assets: readonly (Asset | undefined)[]): (assetId: string) => VisiblePixels | undefined {
  const wanted = session ? assets.filter((a): a is Asset => !!a?.image?.hasAlpha) : [];
  const keys = [...new Set(wanted.map((a) => keyOf(session!, a)))].sort().join('\n');
  const [loaded, setLoaded] = useState(0);
  useEffect(() => {
    let live = true;
    for (const a of wanted) if (!kept.has(keyOf(session!, a))) void load(session!, a).then(() => live && setLoaded((n) => n + 1));
    return () => {
      live = false;
    };
    // `keys` names the session and every image and its content.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [keys]);
  return useMemo(() => {
    const by = new Map(wanted.map((a) => [a.id, keyOf(session!, a)]));
    return (assetId: string) => kept.get(by.get(assetId) ?? '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [keys, loaded]);
}

/** One image's visible pixels, waiting for them to be read; undefined when they cannot be. */
export async function visiblePixelsOf(session: string, a: Asset): Promise<VisiblePixels | undefined> {
  if (a.image?.hasAlpha && !kept.has(keyOf(session, a))) await load(session, a);
  return kept.get(keyOf(session, a));
}
