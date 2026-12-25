// Clearing a plain background (ASSET-07, DEV-242). A fixed colour rule, not AI: take the colour along the picture's
// edge, clear everything of that colour joined to the edge, then take off what is left of the outline between the two.
// White eyes or a white shirt inside the figure stay, because they are not joined to the edge; a leftover spot goes only
// when the user points at it. No DOM here, so it is unit-tested. Pixels are as in cutPixels.ts: 0xAABBGGRR.
import type { Pixels, Point } from './cutPixels';

export const CLEAR_DEFAULTS = { tolerance: 24, trim: 1 } as const;
export const CLEAR_MAX = { tolerance: 128, trim: 3 } as const;
/** This much of the edge must have the background's colour [A]. */
const PLAIN = 0.9;
/** Clearing less or more of the picture than this deserves a look before it is accepted [A]. */
const USUAL = { least: 0.05, most: 0.95 } as const;
/** A pixel that differs less than this from the one behind it is part of the figure, not a leftover outline [A]. */
const SOLID = 24;
/** Room for the noise of a compressed picture when a colour is tested for lying between two others [A]. */
const NOISE = 12;

export interface ClearSettings {
  /** The largest difference in red, green or blue that still counts as the background's colour. */
  tolerance: number;
  /** How many pixels inwards a leftover outline is looked for. */
  trim: number;
  /** Points on leftover spots, in the picture's pixels. */
  spots: readonly Point[];
}
export type ClearResult =
  /** `share`: how much of the picture was cleared, 0 to 1. `look`: that share is unusual. */
  | { kind: 'cleared'; pixels: Pixels; share: number; look: boolean }
  | { kind: 'alreadyClear' }
  | { kind: 'notPlain'; checkerboard: boolean }
  /** Everything has the background's colour. */
  | { kind: 'nothingLeft' };

const red = (v: number) => v & 0xff;
const green = (v: number) => (v >>> 8) & 0xff;
const blue = (v: number) => (v >>> 16) & 0xff;
const apart = (a: number, b: number) => Math.max(Math.abs(red(a) - red(b)), Math.abs(green(a) - green(b)), Math.abs(blue(a) - blue(b)));

/** The four sides, one after another. A corner is on two of them. */
function sidesOf({ width, height, data }: Pixels): number[][] {
  const row = (y: number) => Array.from({ length: width }, (_, x) => data[y * width + x]!);
  const column = (x: number) => Array.from({ length: height }, (_, y) => data[y * width + x]!);
  return [row(0), row(height - 1), column(0), column(width - 1)];
}

/** The middle value of each channel. While most of the edge is background, it is the background's, whatever else is there. */
function middleColour(values: readonly number[]): number {
  const middle = (channel: (v: number) => number) => {
    const n = new Uint32Array(256);
    for (const v of values) n[channel(v)]!++;
    let left = values.length / 2;
    let c = 0;
    while (c < 255 && (left -= n[c]!) > 0) c++;
    return c;
  };
  return ((0xff << 24) | (middle(blue) << 16) | (middle(green) << 8) | middle(red)) >>> 0;
}

/**
 * Whether the edge shows a painted checkerboard, the pattern some image tools draw in place of real transparency: two
 * greys that take turns in runs of one length, on a horizontal and on a vertical side. An uneven one is not recognised.
 */
function isCheckerboard(sides: readonly number[][]): boolean {
  const greys = sides.flat().filter((v) => apart(v, ((red(v) * 0x010101) | 0xff000000) >>> 0) <= 8);
  const count = new Uint32Array(256);
  for (const v of greys) count[red(v)]!++;
  const near = (c: number) => count.subarray(Math.max(0, c - 6), c + 7).reduce((a, b) => a + b, 0);
  const commonest = (wanted: (c: number) => boolean) => {
    let best = -1;
    for (let c = 0; c < 256; c++) if (wanted(c) && (best < 0 || near(c) > near(best))) best = c;
    return best;
  };
  const a = commonest(() => true);
  const b = commonest((c) => Math.abs(c - a) > 12);
  const all = sides.flat().length;
  if (near(a) < all * 0.25 || near(b) < all * 0.25 || near(a) + near(b) < all * 0.8) return false;
  const runs = sides.map((side) => {
    const lengths: number[] = [];
    let start = 0;
    for (let i = 1; i <= side.length; i++) {
      const is = (at: number) => (Math.abs(red(side[at]!) - a) < Math.abs(red(side[at]!) - b) ? 0 : 1);
      if (i < side.length && is(i) === is(i - 1)) continue;
      // The first and the last run may be cut by the picture's border.
      if (start > 0 && i < side.length) lengths.push(i - start);
      start = i;
    }
    return lengths;
  });
  const lengths = runs.flat().sort((x, y) => x - y);
  const usual = lengths[lengths.length >> 1] ?? 0;
  const even = lengths.filter((n) => Math.abs(n - usual) <= Math.max(1, usual * 0.2)).length;
  return usual >= 3 && even >= lengths.length * 0.8 && Math.max(runs[0]!.length, runs[1]!.length) >= 3 && Math.max(runs[2]!.length, runs[3]!.length) >= 3;
}

/** Marks everything joined to the start pixels that `like` accepts; pixels already clear are passed through. */
function spread(p: Pixels, gone: Uint8Array, starts: readonly number[], like: (v: number) => boolean): void {
  const { width, data } = p;
  const queue = new Uint32Array(data.length);
  let end = 0;
  const visit = (i: number) => {
    if (gone[i] === 1) return;
    const v = data[i]!;
    if (v >>> 24 !== 0 && !like(v)) return;
    gone[i] = 1;
    queue[end++] = i;
  };
  for (const i of starts) visit(i);
  for (let k = 0; k < end; k++) {
    const i = queue[k]!;
    const x = i % width;
    if (x > 0) visit(i - 1);
    if (x < width - 1) visit(i + 1);
    if (i >= width) visit(i - width);
    if (i < data.length - width) visit(i + width);
  }
}

/**
 * Takes off the thin outline where the background is mixed into the figure's edge. A pixel beside the cleared area goes
 * when its colour lies between the background and the pixel behind it, and is not that pixel's colour. A light area of the
 * figure that meets a darker one at the outline looks the same from outside, so a pixel also stays when the figure has
 * its colour further in, or beside it on the outline. What still goes is a light line on a darker figure, as thin as
 * `depth` and of a colour found nowhere next to it: Trim edge 0 keeps it.
 */
function trimOutline(p: Pixels, gone: Uint8Array, background: number, depth: number): void {
  const { width, height, data } = p;
  /** Beside, above and below; the outline is one pixel deep that way, corners included. */
  const besideGone = (i: number) => {
    const x = i % width;
    return (x > 0 && gone[i - 1] === 1) || (x < width - 1 && gone[i + 1] === 1) || (i >= width && gone[i - width] === 1) || (i < data.length - width && gone[i + width] === 1);
  };
  const channels = [red, green, blue];
  const isLeftover = (i: number): boolean => {
    const x = i % width;
    const y = (i - x) / width;
    // Away from the cleared pixels around it.
    let dx = 0;
    let dy = 0;
    for (let oy = -1; oy <= 1; oy++)
      for (let ox = -1; ox <= 1; ox++) {
        if (x + ox < 0 || x + ox >= width || y + oy < 0 || y + oy >= height || gone[i + oy * width + ox] !== 1) continue;
        dx -= ox;
        dy -= oy;
      }
    const most = Math.max(Math.abs(dx), Math.abs(dy));
    const step = (d: number) => (Math.abs(d) * 2 > most ? Math.sign(d) : 0);
    const bx = x + step(dx);
    const by = y + step(dy);
    const behind = by * width + bx;
    if (most === 0 || bx < 0 || bx >= width || by < 0 || by >= height || gone[behind] === 1 || data[behind]! >>> 24 === 0) return false;
    const v = data[i]!;
    const b = data[behind]!;
    return apart(v, b) > SOLID && channels.every((c) => c(v) >= Math.min(c(background), c(b)) - NOISE && c(v) <= Math.max(c(background), c(b)) + NOISE);
  };
  const around = (i: number): number[] => {
    const x = i % width;
    const out: number[] = [];
    for (const j of [i - width, i, i + width])
      for (let ox = -1; ox <= 1; ox++) if (x + ox >= 0 && x + ox < width && j >= 0 && j < data.length && j + ox !== i && gone[j + ox] === 0 && data[j + ox]! >>> 24 !== 0) out.push(j + ox);
    return out;
  };
  /** Of the pixels that look like a leftover, those that are not the figure's own. */
  const leftovers = (from: readonly number[]): number[] => {
    const off = new Set(from.filter(isLeftover));
    // On the outline only the very same colour counts, because the mixed pixels of a slanted edge change little by little.
    const own = [...off].filter((i) => around(i).some((j) => !off.has(j) && (besideGone(j) ? data[j] === data[i] : apart(data[j]!, data[i]!) <= SOLID)));
    for (const i of own) off.delete(i);
    for (let k = 0; k < own.length; k++)
      for (const j of around(own[k]!)) if (off.has(j) && data[j] === data[own[k]!]) {
        off.delete(j);
        own.push(j);
      }
    return [...off];
  };
  let rim: number[] = [];
  for (let i = 0; i < data.length; i++) if (gone[i] === 0 && data[i]! >>> 24 !== 0 && besideGone(i)) rim.push(i);
  for (let n = 0; n < depth && rim.length > 0; n++) {
    const off = leftovers(rim);
    for (const i of off) gone[i] = 1;
    // Next, only what the pixels just taken off have laid bare.
    const next = new Set<number>();
    for (const i of off) {
      const x = i % width;
      for (const j of [x > 0 ? i - 1 : -1, x < width - 1 ? i + 1 : -1, i - width, i + width]) if (j >= 0 && j < data.length && gone[j] === 0 && data[j]! >>> 24 !== 0) next.add(j);
    }
    rim = [...next];
  }
}

/** The picture without its background, or why it cannot be cleared. The picture given is not changed. */
export function clearBackground(p: Pixels, { tolerance, trim, spots }: ClearSettings): ClearResult {
  const { width, height, data } = p;
  const sides = sidesOf(p);
  const edge = sides.flat();
  const solid = edge.filter((v) => v >>> 24 >= 128);
  const background = middleColour(solid);
  const plain = solid.filter((v) => apart(v, background) <= tolerance).length;
  if (solid.length === 0 || plain < edge.length * PLAIN) {
    // Clear pixels at the edge: the background is gone already, and what is left there is the figure.
    if (edge.length - solid.length > edge.length * (1 - PLAIN)) return { kind: 'alreadyClear' };
    return { kind: 'notPlain', checkerboard: isCheckerboard(sides) };
  }
  const gone = new Uint8Array(data.length);
  const starts: number[] = [];
  for (let x = 0; x < width; x++) starts.push(x, (height - 1) * width + x);
  for (let y = 0; y < height; y++) starts.push(y * width, y * width + width - 1);
  spread(p, gone, starts, (v) => apart(v, background) <= tolerance);
  for (const s of spots) {
    const x = Math.floor(s.x);
    const y = Math.floor(s.y);
    if (x < 0 || y < 0 || x >= width || y >= height) continue;
    const at = y * width + x;
    const colour = data[at]!;
    if (gone[at] === 0 && colour >>> 24 !== 0) spread(p, gone, [at], (v) => apart(v, colour) <= tolerance);
  }
  if (trim > 0) trimOutline(p, gone, background, trim);
  const out = data.slice();
  let cleared = 0;
  let left = 0;
  for (let i = 0; i < out.length; i++) {
    if (out[i]! >>> 24 === 0) continue;
    if (gone[i] === 1) {
      out[i] = 0;
      cleared++;
    } else left++;
  }
  if (left === 0) return { kind: 'nothingLeft' };
  const share = cleared / out.length;
  return { kind: 'cleared', pixels: { width, height, data: out }, share, look: share < USUAL.least || share > USUAL.most };
}
