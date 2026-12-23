// Pixel work for the cut-out tool (CHAR-10, DEV-211). One pixel is one 32-bit number as a canvas stores it on a
// little-endian machine: 0xAABBGGRR. No DOM here, so it is unit-tested. Every tool is hard-edged on purpose: a pixel
// belongs to a part whole or not at all, so parts cut from a drawing add up to exactly that drawing.

export interface Pixels {
  width: number;
  height: number;
  data: Uint32Array;
}
export interface Point {
  x: number;
  y: number;
}
/** Whole pixels: x and y are the first column and row, width and height count them. */
export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export const alphaOf = (v: number): number => v >>> 24;
export const isOpaque = (v: number): boolean => v >>> 24 === 255;
export const colourOf = (hex: string): number => {
  const n = Number.parseInt(hex.slice(1), 16);
  return (0xff000000 | ((n & 0xff) << 16) | (n & 0xff00) | (n >>> 16)) >>> 0;
};
export const hexOf = (v: number): string => `#${[v & 0xff, (v >>> 8) & 0xff, (v >>> 16) & 0xff].map((c) => c.toString(16).padStart(2, '0')).join('')}`;

/** Clear pixels become 0, whatever colour they carried, so "nothing here" has one value. */
export function normalise(data: Uint32Array): Uint32Array {
  for (let i = 0; i < data.length; i++) if (data[i]! >>> 24 === 0) data[i] = 0;
  return data;
}

/** The smallest box around the pixels that can be seen, or null when there are none. */
export function visibleRect(p: Pixels): Rect | null {
  let x0 = p.width;
  let y0 = p.height;
  let x1 = -1;
  let y1 = -1;
  for (let y = 0, i = 0; y < p.height; y++)
    for (let x = 0; x < p.width; x++, i++) {
      if (p.data[i]! >>> 24 === 0) continue;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      y1 = y;
    }
  return x1 < 0 ? null : { x: x0, y: y0, width: x1 + 1 - x0, height: y1 + 1 - y0 };
}

/** Calls back for every pixel whose centre is inside the closed outline (even-odd). */
export function eachInOutline(points: readonly Point[], width: number, height: number, visit: (i: number) => void): void {
  if (points.length < 3) return;
  const ys = points.map((p) => p.y);
  const from = Math.max(0, Math.floor(Math.min(...ys)));
  const to = Math.min(height - 1, Math.ceil(Math.max(...ys)));
  for (let y = from; y <= to; y++) {
    const cy = y + 0.5;
    const xs: number[] = [];
    for (let k = 0; k < points.length; k++) {
      const a = points[k]!;
      const b = points[(k + 1) % points.length]!;
      if (a.y <= cy !== b.y <= cy) xs.push(a.x + ((cy - a.y) / (b.y - a.y)) * (b.x - a.x));
    }
    xs.sort((p, q) => p - q);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const x1 = Math.min(width - 1, Math.ceil(xs[k + 1]! - 0.5) - 1);
      for (let x = Math.max(0, Math.ceil(xs[k]! - 0.5)); x <= x1; x++) visit(y * width + x);
    }
  }
}

/** Calls back for every pixel whose centre is within `radius` of the line from a to b. */
export function eachInStroke(a: Point, b: Point, radius: number, width: number, height: number, visit: (i: number) => void): void {
  const r = Math.max(0.5, radius);
  const x0 = Math.max(0, Math.floor(Math.min(a.x, b.x) - r));
  const x1 = Math.min(width - 1, Math.ceil(Math.max(a.x, b.x) + r));
  const y0 = Math.max(0, Math.floor(Math.min(a.y, b.y) - r));
  const y1 = Math.min(height - 1, Math.ceil(Math.max(a.y, b.y) + r));
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = dx * dx + dy * dy;
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++) {
      const px = x + 0.5 - a.x;
      const py = y + 0.5 - a.y;
      const t = len === 0 ? 0 : Math.max(0, Math.min(1, (px * dx + py * dy) / len));
      const ex = px - t * dx;
      const ey = py - t * dy;
      if (ex * ex + ey * ey <= r * r) visit(y * width + x);
    }
}

/**
 * The pixels joined to a start pixel whose colour is within `tolerance` (0 to 255, the largest difference of any
 * channel) of the start pixel's. For clearing a plain background.
 */
export function connected(p: Pixels, start: Point, tolerance: number): number[] {
  const { width, height, data } = p;
  const sx = Math.floor(start.x);
  const sy = Math.floor(start.y);
  if (sx < 0 || sy < 0 || sx >= width || sy >= height) return [];
  const want = data[sy * width + sx]!;
  if (want >>> 24 === 0) return [];
  const like = (v: number) =>
    v >>> 24 !== 0 &&
    Math.abs((v & 0xff) - (want & 0xff)) <= tolerance &&
    Math.abs(((v >>> 8) & 0xff) - ((want >>> 8) & 0xff)) <= tolerance &&
    Math.abs(((v >>> 16) & 0xff) - ((want >>> 16) & 0xff)) <= tolerance;
  const seen = new Uint8Array(data.length);
  const out: number[] = [sy * width + sx];
  seen[out[0]!] = 1;
  for (let k = 0; k < out.length; k++) {
    const i = out[k]!;
    const x = i % width;
    const next = (j: number) => {
      if (seen[j] === 1) return;
      seen[j] = 1;
      if (like(data[j]!)) out.push(j);
    };
    if (x > 0) next(i - 1);
    if (x < width - 1) next(i + 1);
    if (i >= width) next(i - width);
    if (i < data.length - width) next(i + width);
  }
  return out;
}

/** One pixel drawn over another. */
export function over(front: number, back: number): number {
  const fa = front >>> 24;
  if (fa === 255 || back >>> 24 === 0) return front;
  if (fa === 0) return back;
  const f = fa / 255;
  const b = ((back >>> 24) / 255) * (1 - f);
  const a = f + b;
  const mix = (shift: number) => Math.round((((front >>> shift) & 0xff) * f + ((back >>> shift) & 0xff) * b) / a);
  return ((Math.round(a * 255) << 24) | (mix(16) << 16) | (mix(8) << 8) | mix(0)) >>> 0;
}
