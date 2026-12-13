// The evaluator (ANIMATION_ENGINE §5, ARC-12): a pure function from the document and a tick to a display list.
// Output depends only on its inputs, so the editor, preview and export draw the same frame (REQ-07, ANIM-07).
// M2 scope: layers use their `base` values; keyframe interpolation arrives with ANIM-03 (M3).
import type { Layer, ProjectDocument } from '../schema';
import { IDENTITY, multiply, rotate, scale, translate, type Matrix2x3 } from './matrix';

export type TextContent = NonNullable<Layer['text']>;
export type BlendMode = Layer['blendMode'];

export interface EvalContext {
  purpose: 'editor' | 'preview' | 'export' | 'thumbnail';
  /** Measures a text layer's box (ARC-32); injected so the evaluator stays pure. */
  textMetrics: (text: TextContent) => { width: number; height: number };
  /** Assets whose file is missing (PROJECT_SCHEMA §12): drawn as placeholders. */
  missing: ReadonlySet<string>;
}

export type DisplayContent =
  | { kind: 'image'; assetId: string; width: number; height: number }
  | { kind: 'text'; text: TextContent; box: { width: number; height: number } }
  | { kind: 'placeholder'; assetId: string | null; width: number; height: number; label: string };

export interface DisplayItem {
  layerId: string;
  world: Matrix2x3;
  opacity: number;
  blendMode: BlendMode;
  content: DisplayContent;
}

export interface DisplayList {
  tick: number;
  size: { width: number; height: number };
  background: string;
  view: Matrix2x3;
  /** Back to front. */
  items: DisplayItem[];
}

/** Everything the editor needs about one layer at a tick, drawn or not. */
export interface LayerFrame {
  layerId: string;
  parentId: string | null;
  /** The parent's world matrix: positions in the inspector are in this space. */
  parentWorld: Matrix2x3;
  world: Matrix2x3;
  /** Content size in layer pixels; 0 × 0 for groups and the camera. */
  width: number;
  height: number;
  opacity: number;
  /** Visible itself and under visible groups. */
  visible: boolean;
  /** A clip covers the tick (groups and the camera are always active). */
  active: boolean;
  content: DisplayContent | null;
}

export const PROP_DEFAULTS = { x: 0, y: 0, scaleX: 1, scaleY: 1, rotation: 0, opacity: 1, anchorX: 0.5, anchorY: 0.5, zoom: 1 } as const;
export type LayerProp = keyof typeof PROP_DEFAULTS;

export const propValue = (layer: Layer, prop: LayerProp): number => layer.base[prop] ?? PROP_DEFAULTS[prop];

/** Placeholder size when nothing better is known. */
const FALLBACK = { width: 200, height: 200 };

function contentOf(doc: ProjectDocument, layer: Layer, ctx: EvalContext): DisplayContent | null {
  const imageOf = (assetId: string | undefined, label: string): DisplayContent => {
    const asset = assetId ? doc.entities.assets[assetId] : undefined;
    const size = asset?.image ? { width: asset.image.width, height: asset.image.height } : FALLBACK;
    if (!asset || !assetId || asset.placeholder || ctx.missing.has(assetId) || asset.kind !== 'image')
      return { kind: 'placeholder', assetId: assetId ?? null, ...size, label: asset?.name ?? label };
    return { kind: 'image', assetId, ...size };
  };
  switch (layer.kind) {
    case 'background':
    case 'object':
      return imageOf(layer.assetId, layer.name);
    case 'character': {
      const ch = layer.characterId ? doc.entities.characters[layer.characterId] : undefined;
      return imageOf(ch?.imageAssetId, ch?.name ?? layer.name);
    }
    case 'text':
      return layer.text ? { kind: 'text', text: layer.text, box: ctx.textMetrics(layer.text) } : null;
    case 'camera':
    case 'group':
      return null;
  }
}

function sizeOf(c: DisplayContent | null): { width: number; height: number } {
  if (!c) return { width: 0, height: 0 };
  return c.kind === 'text' ? c.box : { width: c.width, height: c.height };
}

/** local = T(x, y) · R(r) · S(sx, sy) · T(−ax·w, −ay·h) (ANIMATION_ENGINE §3.2). */
export function localMatrix(layer: Layer, width: number, height: number): Matrix2x3 {
  const v = (p: LayerProp) => propValue(layer, p);
  return multiply(
    multiply(multiply(translate(v('x'), v('y')), rotate(v('rotation'))), scale(v('scaleX'), v('scaleY'))),
    translate(-v('anchorX') * width, -v('anchorY') * height),
  );
}

/** view = T(W/2, H/2) · S(zoom) · R(−rotation) · T(−cx, −cy) (ANIMATION_ENGINE §3.4). */
export function viewMatrix(doc: ProjectDocument): Matrix2x3 {
  const { width: W, height: H } = doc.settings;
  const cam = Object.values(doc.entities.layers).find((l) => l.kind === 'camera');
  if (!cam) return IDENTITY;
  const cx = cam.base.x ?? W / 2;
  const cy = cam.base.y ?? H / 2;
  const zoom = cam.base.zoom ?? 1;
  return multiply(multiply(multiply(translate(W / 2, H / 2), scale(zoom, zoom)), rotate(-(cam.base.rotation ?? 0))), translate(-cx, -cy));
}

function activeAt(doc: ProjectDocument, tick: number): Set<string> {
  const active = new Set<string>();
  for (const c of Object.values(doc.entities.clips)) if (c.start <= tick && tick < c.start + c.duration) active.add(c.layerId);
  return active;
}

/** Walks the layer tree front to back (`order.visualRoot` first is front). */
export function walkLayers(doc: ProjectDocument, visit: (layer: Layer, parentId: string | null, depth: number) => void): void {
  const seen = new Set<string>();
  const walk = (ids: readonly string[], parentId: string | null, depth: number) => {
    for (const id of ids) {
      const layer = doc.entities.layers[id];
      if (!layer || seen.has(id) || depth > 32) continue;
      seen.add(id);
      visit(layer, parentId, depth);
      if (layer.kind === 'group' && layer.children) walk(layer.children, id, depth + 1);
    }
  };
  walk(doc.order.visualRoot, null, 0);
}

export function layerFrames(doc: ProjectDocument, tick: number, ctx: EvalContext): Map<string, LayerFrame> {
  const clipsActive = activeAt(doc, tick);
  const frames = new Map<string, LayerFrame>();
  walkLayers(doc, (layer, parentId) => {
    const parent = parentId ? frames.get(parentId) : undefined;
    const content = contentOf(doc, layer, ctx);
    const { width, height } = sizeOf(content);
    const parentWorld = parent?.world ?? IDENTITY;
    const always = layer.kind === 'group' || layer.kind === 'camera';
    frames.set(layer.id, {
      layerId: layer.id,
      parentId,
      parentWorld,
      world: layer.kind === 'camera' ? IDENTITY : multiply(parentWorld, localMatrix(layer, width, height)),
      width,
      height,
      opacity: Math.min(1, Math.max(0, propValue(layer, 'opacity'))) * (parent?.opacity ?? 1),
      visible: layer.visible && (parent?.visible ?? true),
      active: always || clipsActive.has(layer.id),
      content,
    });
  });
  return frames;
}

export function evaluate(doc: ProjectDocument, tick: number, ctx: EvalContext): DisplayList {
  const frames = layerFrames(doc, tick, ctx);
  const front: DisplayItem[] = [];
  walkLayers(doc, (layer) => {
    const f = frames.get(layer.id);
    if (!f || !f.content || !f.visible || !f.active || f.opacity <= 0) return;
    front.push({ layerId: layer.id, world: f.world, opacity: f.opacity, blendMode: layer.blendMode, content: f.content });
  });
  return {
    tick,
    size: { width: doc.settings.width, height: doc.settings.height },
    background: doc.settings.background,
    view: viewMatrix(doc),
    items: front.reverse(),
  };
}

/** Start tick of each scene, in `order.scenes` order (scenes follow each other). */
export function sceneStarts(doc: ProjectDocument): { id: string; start: number; duration: number; title: string }[] {
  let t = 0;
  const out: { id: string; start: number; duration: number; title: string }[] = [];
  for (const id of doc.order.scenes) {
    const s = doc.entities.scenes[id];
    if (!s) continue;
    out.push({ id, start: t, duration: s.duration, title: s.title });
    t += s.duration;
  }
  return out;
}
