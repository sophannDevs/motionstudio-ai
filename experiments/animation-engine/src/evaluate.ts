// Pure keyframe + scene evaluator. Output depends only on (document, tick): no hidden state.
import { applyEase, type Ease } from "./ease.ts";

export type Prop = "x" | "y" | "rotation" | "scaleX" | "scaleY" | "opacity";
export type Key = { t: number; value: number; ease: Ease };
export type Layer = {
  id: string;
  parentId?: string;
  anchorX?: number; anchorY?: number; // pivot in layer pixels
  base?: Partial<Record<Prop, number>>;
  keys?: Partial<Record<Prop, Key[]>>;
};
export type CameraProp = "x" | "y" | "zoom";
export type Doc = {
  layers: Layer[]; // draw order: first is back
  camera?: Partial<Record<CameraProp, Key[]>>;
};

const DEFAULTS: Record<Prop | "zoom", number> = {
  x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1, opacity: 1, zoom: 1,
};

export type Issue = { where: string; message: string };

export function validateKeys(keys: Key[], where: string): Issue[] {
  const out: Issue[] = [];
  keys.forEach((k, i) => {
    if (!Number.isInteger(k.t)) out.push({ where, message: `key ${i}: time ${k.t} is not an integer tick` });
    if (!Number.isFinite(k.value)) out.push({ where, message: `key ${i}: value is not finite` });
    if (typeof k.ease === "object") {
      const { x1, x2, y1, y2 } = k.ease;
      if (x1 < 0 || x1 > 1 || x2 < 0 || x2 > 1) out.push({ where, message: `key ${i}: bezier x must be in 0..1` });
      if (y1 < -0.5 || y1 > 1.5 || y2 < -0.5 || y2 > 1.5) out.push({ where, message: `key ${i}: bezier y must be in -0.5..1.5` });
    }
    if (i > 0 && keys[i - 1].t >= k.t) out.push({ where, message: `key ${i}: times must be strictly increasing` });
  });
  return out;
}

export function validateDoc(doc: Doc): Issue[] {
  const out: Issue[] = [];
  const ids = new Set<string>();
  for (const l of doc.layers) {
    if (ids.has(l.id)) out.push({ where: l.id, message: "duplicate layer id" });
    ids.add(l.id);
    for (const [p, ks] of Object.entries(l.keys ?? {})) out.push(...validateKeys(ks as Key[], `${l.id}.${p}`));
  }
  for (const l of doc.layers) {
    let cur: Layer | undefined = l; const seen = new Set<string>();
    while (cur?.parentId) {
      if (seen.has(cur.id)) { out.push({ where: l.id, message: "parent cycle" }); break; }
      seen.add(cur.id);
      cur = doc.layers.find((x) => x.id === cur!.parentId);
      if (!cur) { out.push({ where: l.id, message: "unknown parent" }); break; }
    }
  }
  for (const [p, ks] of Object.entries(doc.camera ?? {})) out.push(...validateKeys(ks as Key[], `camera.${p}`));
  return out;
}

export function evalTrack(keys: Key[] | undefined, t: number, fallback: number): number {
  if (!keys || keys.length === 0) return fallback;
  if (t <= keys[0].t) return keys[0].value;
  const last = keys[keys.length - 1];
  if (t >= last.t) return last.value;
  // binary search for the segment [a, b) containing t
  let lo = 0, hi = keys.length - 1;
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (keys[mid].t <= t) lo = mid; else hi = mid; }
  const a = keys[lo], b = keys[hi];
  if (t === a.t) return a.value;
  if (a.ease === "hold") return a.value;
  const u = (t - a.t) / (b.t - a.t);
  return a.value + (b.value - a.value) * applyEase(a.ease, u);
}

export type Mat = [number, number, number, number, number, number]; // a b c d e f (2D affine)
const mul = (m: Mat, n: Mat): Mat => [
  m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1],
  m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5],
];
const IDENT: Mat = [1, 0, 0, 1, 0, 0];

export type Resolved = { id: string; x: number; y: number; rotation: number; scaleX: number; scaleY: number; opacity: number };
export type DrawItem = Resolved & { matrix: Mat; worldOpacity: number };
export type Frame = { items: DrawItem[]; camera: { x: number; y: number; zoom: number } };

function local(l: Layer, tick: number): Resolved {
  const v = (p: Prop) => evalTrack(l.keys?.[p], tick, l.base?.[p] ?? DEFAULTS[p]);
  return { id: l.id, x: v("x"), y: v("y"), rotation: v("rotation"), scaleX: v("scaleX"), scaleY: v("scaleY"), opacity: v("opacity") };
}
function localMatrix(r: Resolved, l: Layer): Mat {
  const rad = (r.rotation * Math.PI) / 180, c = Math.cos(rad), s = Math.sin(rad);
  const ax = l.anchorX ?? 0, ay = l.anchorY ?? 0;
  // translate(x,y) · rotate · scale · translate(-anchor)
  const T: Mat = [1, 0, 0, 1, r.x, r.y];
  const R: Mat = [c, s, -s, c, 0, 0];
  const S: Mat = [r.scaleX, 0, 0, r.scaleY, 0, 0];
  const A: Mat = [1, 0, 0, 1, -ax, -ay];
  return mul(mul(mul(T, R), S), A);
}

/** Evaluate the whole scene at an integer tick. Pure: no cache, no dependence on earlier calls. */
export function evaluate(doc: Doc, tick: number): Frame {
  const byId = new Map(doc.layers.map((l) => [l.id, l]));
  const memo = new Map<string, { m: Mat; o: number }>();
  const world = (l: Layer): { m: Mat; o: number } => {
    const hit = memo.get(l.id);
    if (hit) return hit;
    const r = local(l, tick);
    const lm = localMatrix(r, l);
    const p = l.parentId ? byId.get(l.parentId) : undefined;
    const pw = p ? world(p) : { m: IDENT, o: 1 };
    const res = { m: mul(pw.m, lm), o: pw.o * r.opacity };
    memo.set(l.id, res);
    return res;
  };
  const items = doc.layers.map((l) => {
    const r = local(l, tick);
    const w = world(l);
    return { ...r, matrix: w.m, worldOpacity: w.o };
  });
  const cam = doc.camera ?? {};
  return {
    items,
    camera: {
      x: evalTrack(cam.x, tick, DEFAULTS.x),
      y: evalTrack(cam.y, tick, DEFAULTS.y),
      zoom: evalTrack(cam.zoom, tick, DEFAULTS.zoom),
    },
  };
}
