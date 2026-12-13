// 2 × 3 affine matrices (ANIMATION_ENGINE §3). [a, b, c, d, e, f] maps (x, y) to (a·x + c·y + e, b·x + d·y + f).
export type Matrix2x3 = readonly [number, number, number, number, number, number];

export const IDENTITY: Matrix2x3 = [1, 0, 0, 1, 0, 0];

export function multiply(m: Matrix2x3, n: Matrix2x3): Matrix2x3 {
  return [
    m[0] * n[0] + m[2] * n[1],
    m[1] * n[0] + m[3] * n[1],
    m[0] * n[2] + m[2] * n[3],
    m[1] * n[2] + m[3] * n[3],
    m[0] * n[4] + m[2] * n[5] + m[4],
    m[1] * n[4] + m[3] * n[5] + m[5],
  ];
}

export const translate = (x: number, y: number): Matrix2x3 => [1, 0, 0, 1, x, y];
export const scale = (sx: number, sy: number): Matrix2x3 => [sx, 0, 0, sy, 0, 0];
/** Degrees, clockwise on screen (y points down). */
export function rotate(deg: number): Matrix2x3 {
  const r = (deg * Math.PI) / 180;
  const c = Math.cos(r);
  const s = Math.sin(r);
  return [c, s, -s, c, 0, 0];
}

export function invert(m: Matrix2x3): Matrix2x3 | null {
  const det = m[0] * m[3] - m[1] * m[2];
  if (!Number.isFinite(det) || Math.abs(det) < 1e-12) return null;
  const a = m[3] / det;
  const b = -m[1] / det;
  const c = -m[2] / det;
  const d = m[0] / det;
  return [a, b, c, d, -(a * m[4] + c * m[5]), -(b * m[4] + d * m[5])];
}

export function apply(m: Matrix2x3, x: number, y: number): { x: number; y: number } {
  return { x: m[0] * x + m[2] * y + m[4], y: m[1] * x + m[3] * y + m[5] };
}

/** Applies only the linear part: for moving by a delta. */
export function applyLinear(m: Matrix2x3, x: number, y: number): { x: number; y: number } {
  return { x: m[0] * x + m[2] * y, y: m[1] * x + m[3] * y };
}

/** The four corners of a w × h box under m, clockwise from the top-left. */
export function corners(m: Matrix2x3, w: number, h: number): { x: number; y: number }[] {
  return [apply(m, 0, 0), apply(m, w, 0), apply(m, w, h), apply(m, 0, h)];
}

/** Splits m into translation, rotation (degrees) and scale, assuming no skew. */
export function decompose(m: Matrix2x3): { x: number; y: number; rotation: number; scaleX: number; scaleY: number } {
  const scaleX = Math.hypot(m[0], m[1]);
  const det = m[0] * m[3] - m[1] * m[2];
  const scaleY = scaleX === 0 ? Math.hypot(m[2], m[3]) : det / scaleX;
  const rotation = (Math.atan2(m[1], m[0]) * 180) / Math.PI;
  return { x: m[4], y: m[5], rotation, scaleX, scaleY };
}
