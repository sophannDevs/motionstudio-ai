// Cubic-bezier easing per ANIMATION_ENGINE §4. Fixed iteration limits keep results identical everywhere.
export type Ease =
  | "linear" | "in" | "out" | "inOut" | "hold"
  | { x1: number; y1: number; x2: number; y2: number };

const NAMED: Record<string, [number, number, number, number]> = {
  in: [0.42, 0, 1, 1],
  out: [0, 0, 0.58, 1],
  inOut: [0.42, 0, 0.58, 1],
};

export function bezier(x1: number, y1: number, x2: number, y2: number, u: number): number {
  if (u <= 0) return 0;
  if (u >= 1) return 1;
  const bx = (s: number) => 3 * (1 - s) ** 2 * s * x1 + 3 * (1 - s) * s * s * x2 + s ** 3;
  const by = (s: number) => 3 * (1 - s) ** 2 * s * y1 + 3 * (1 - s) * s * s * y2 + s ** 3;
  const dx = (s: number) => 3 * (1 - s) ** 2 * x1 + 6 * (1 - s) * s * (x2 - x1) + 3 * s * s * (1 - x2);
  let s = u;
  for (let i = 0; i < 8; i++) {
    const err = bx(s) - u;
    if (Math.abs(err) < 1e-7) return by(s);
    const d = dx(s);
    if (Math.abs(d) < 1e-9) break;
    s -= err / d;
  }
  let lo = 0, hi = 1;
  s = u;
  for (let i = 0; i < 30; i++) {
    const err = bx(s) - u;
    if (Math.abs(err) < 1e-7) break;
    if (err > 0) hi = s; else lo = s;
    s = (lo + hi) / 2;
  }
  return by(s);
}

export function applyEase(ease: Ease, u: number): number {
  if (ease === "linear") return u;
  if (ease === "hold") return 0;
  if (typeof ease === "string") return bezier(...NAMED[ease], u);
  return bezier(ease.x1, ease.y1, ease.x2, ease.y2, u);
}
