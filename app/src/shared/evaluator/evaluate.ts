// The evaluator (ANIMATION_ENGINE §5, ARC-12): a pure function from the document and a tick to a display list.
// Output depends only on its inputs, so the editor, preview and export draw the same frame (REQ-07, ANIM-07).
// Keyed properties are interpolated at the tick (§4, ANIM-03); a clip's `assetId` overrides its layer's image.
import type { Layer, ProjectDocument } from '../schema';
import { interpolate } from './ease';
import { IDENTITY, multiply, rotate, scale, translate, type Matrix2x3 } from './matrix';
import { partImage, rigBounds, rigMatrices } from './rig';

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

/** One part of a cut-out character: its matrix in the layer's content box, and what it shows (DEV-032). */
export interface RigPart {
  partId: string;
  matrix: Matrix2x3;
  content: DisplayContent;
}

/** What a layer shows: one image or text, or a cut-out character's parts in draw order. */
export type LayerContent = DisplayContent | { kind: 'rig'; width: number; height: number; parts: RigPart[] };

export interface DisplayItem {
  layerId: string;
  /** Set for a cut-out character's part: one item per part, back to front in `drawOrder`. */
  partId?: string;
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
  content: LayerContent | null;
}

export const PROP_DEFAULTS = { x: 0, y: 0, scaleX: 1, scaleY: 1, rotation: 0, opacity: 1, anchorX: 0.5, anchorY: 0.5, zoom: 1 } as const;
export type LayerProp = keyof typeof PROP_DEFAULTS;

export const propValue = (layer: Layer, prop: LayerProp): number => layer.base[prop] ?? PROP_DEFAULTS[prop];

/** True when the property has keys: edits then write a key at the playhead instead of the base value. */
export const isAnimated = (layer: Layer, prop: string): boolean => (layer.anim[prop]?.keys.length ?? 0) > 0;

/** Ranges from PROJECT_SCHEMA §5; the inspector shows scale and opacity as %. */
export const PROP_LIMITS: Record<Exclude<LayerProp, 'x' | 'y' | 'rotation'>, { min: number; max: number }> = {
  scaleX: { min: 0.01, max: 10 },
  scaleY: { min: 0.01, max: 10 },
  opacity: { min: 0, max: 1 },
  anchorX: { min: 0, max: 1 },
  anchorY: { min: 0, max: 1 },
  zoom: { min: 0.1, max: 10 },
};

/** CAM-01 AC1 and PROJECT_SCHEMA §9: the camera rolls at most ±15°. */
export const CAMERA_MAX_ROLL = 15;

/** The schema's bound on a stored number (±1e9, `Num` in the project schema): a value past it makes the project unsavable. */
export const NUM_BOUND = 1e9;

export function clampProp(prop: LayerProp, value: number): number {
  if (!Number.isFinite(value)) return PROP_DEFAULTS[prop];
  const lim = (PROP_LIMITS as Partial<Record<LayerProp, { min: number; max: number }>>)[prop];
  // Position and rotation have no range of their own, but still stay inside the schema's bound.
  return lim ? Math.min(lim.max, Math.max(lim.min, value)) : Math.min(NUM_BOUND, Math.max(-NUM_BOUND, value));
}

/** Clamps a value for this layer: the property's range, and the camera's roll limit. */
export function clampFor(layer: Pick<Layer, 'kind'>, prop: LayerProp, value: number): number {
  const v = clampProp(prop, value);
  if (layer.kind === 'camera' && prop === 'rotation') return Math.max(-CAMERA_MAX_ROLL, Math.min(CAMERA_MAX_ROLL, v));
  return v;
}

/**
 * The property's value at a tick: interpolated from its keys, or the base value (ANIMATION_ENGINE §4). A custom
 * curve can overshoot its keys, so an interpolated value is clamped to the property's limits (DEC-043).
 */
export function propAt(layer: Layer, prop: LayerProp, tick: number): number {
  const keys = layer.anim[prop]?.keys;
  if (keys && keys.length > 0) {
    const v = interpolate(keys, tick);
    return v === undefined ? propValue(layer, prop) : clampFor(layer, prop, v);
  }
  return propValue(layer, prop);
}

/** Placeholder size when nothing better is known. */
const FALLBACK = { width: 200, height: 200 };
const boundsCache = new WeakMap<object, { assets: object; missing: ReadonlySet<string>; box: { x: number; y: number; width: number; height: number } }>();

/** What a character shows without any key: its image, or its rig's parts at rest. */
export function characterContent(doc: ProjectDocument, characterId: string, ctx: EvalContext): LayerContent | null {
  const layer: Layer = { id: '_', name: '', kind: 'character', visible: true, locked: false, characterId, base: {}, anim: {}, blendMode: 'normal' };
  return contentOf(doc, layer, ctx, 0);
}

/**
 * A character's content size as the evaluator draws it: its image, or its rig's parts box at rest
 * (CHARACTER_ENGINE §3.2). "Add to scene" fits this box to the stage (CHAR-07).
 */
export function characterContentSize(doc: ProjectDocument, characterId: string, ctx: EvalContext): { width: number; height: number } {
  const c = characterContent(doc, characterId, ctx);
  if (!c) return FALLBACK;
  return c.kind === 'text' ? c.box : { width: c.width, height: c.height };
}

function contentOf(doc: ProjectDocument, layer: Layer, ctx: EvalContext, tick: number, clipAsset?: string): LayerContent | null {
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
      return imageOf(clipAsset ?? layer.assetId, layer.name);
    case 'character': {
      const ch = layer.characterId ? doc.entities.characters[layer.characterId] : undefined;
      if (ch?.kind === 'cutout' && ch.rig) {
        const rig = ch.rig;
        const usable = (id: string) => imageOf(id, '').kind === 'image';
        const sizeOfAsset = (id: string) => {
          const c = imageOf(id, '');
          return c.kind === 'text' ? c.box : { width: c.width, height: c.height };
        };
        // The content box is the parts' box at rest; parts are drawn relative to its corner (CHARACTER_ENGINE §3.2).
        // Computed once per rig change (§3.2): Immer keeps the rig, assets and missing set the same objects
        // until they change, so they key the cache.
        const cached = boundsCache.get(rig);
        const box =
          cached && cached.assets === doc.entities.assets && cached.missing === ctx.missing
            ? cached.box
            : rigBounds(rig, sizeOfAsset, usable);
        if (!cached || cached.box !== box) boundsCache.set(rig, { assets: doc.entities.assets, missing: ctx.missing, box });
        const toBox = translate(-box.x, -box.y);
        const mats = rigMatrices(rig, layer, tick);
        const parts: RigPart[] = [];
        for (const id of rig.drawOrder) {
          const part = rig.parts[id];
          const m = mats.get(id);
          if (!part || !m) continue;
          const img = partImage(rig, part, layer, tick, usable);
          if (!img) continue;
          parts.push({ partId: id, matrix: multiply(multiply(toBox, m), translate(img.offset.x, img.offset.y)), content: imageOf(img.assetId, part.name) });
        }
        return { kind: 'rig', width: box.width, height: box.height, parts };
      }
      return imageOf(ch?.imageAssetId, ch?.name ?? layer.name);
    }
    case 'text':
      return layer.text ? { kind: 'text', text: layer.text, box: ctx.textMetrics(layer.text) } : null;
    case 'camera':
    case 'group':
      return null;
  }
}

function sizeOf(c: LayerContent | null): { width: number; height: number } {
  if (!c) return { width: 0, height: 0 };
  return c.kind === 'text' ? c.box : { width: c.width, height: c.height };
}

/** local = T(x, y) · R(r) · S(sx, sy) · T(−ax·w, −ay·h) (ANIMATION_ENGINE §3.2). */
export function localMatrix(layer: Layer, width: number, height: number, tick = 0): Matrix2x3 {
  const v = (p: LayerProp) => propAt(layer, p, tick);
  return multiply(
    multiply(multiply(translate(v('x'), v('y')), rotate(v('rotation'))), scale(v('scaleX'), v('scaleY'))),
    translate(-v('anchorX') * width, -v('anchorY') * height),
  );
}

/** view = T(W/2, H/2) · S(zoom) · R(−rotation) · T(−cx, −cy) (ANIMATION_ENGINE §3.4). */
export function viewMatrix(doc: ProjectDocument, tick = 0): Matrix2x3 {
  const { width: W, height: H } = doc.settings;
  const cam = Object.values(doc.entities.layers).find((l) => l.kind === 'camera');
  if (!cam) return IDENTITY;
  const at = (p: LayerProp, fallback: number) => (cam.anim[p]?.keys.length ? propAt(cam, p, tick) : (cam.base[p] ?? fallback));
  const cx = at('x', W / 2);
  const cy = at('y', H / 2);
  const zoom = at('zoom', 1);
  return multiply(multiply(multiply(translate(W / 2, H / 2), scale(zoom, zoom)), rotate(-at('rotation', 0))), translate(-cx, -cy));
}

/** The clip covering the tick on each layer (clips on one layer never overlap, PROJECT_SCHEMA §9). */
function activeAt(doc: ProjectDocument, tick: number): Map<string, { assetId?: string }> {
  const active = new Map<string, { assetId?: string }>();
  for (const c of Object.values(doc.entities.clips))
    if (c.start <= tick && tick < c.start + c.duration) active.set(c.layerId, c.assetId ? { assetId: c.assetId } : {});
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
    const clip = clipsActive.get(layer.id);
    const content = contentOf(doc, layer, ctx, tick, clip?.assetId);
    const { width, height } = sizeOf(content);
    const parentWorld = parent?.world ?? IDENTITY;
    const always = layer.kind === 'group' || layer.kind === 'camera';
    frames.set(layer.id, {
      layerId: layer.id,
      parentId,
      parentWorld,
      world: layer.kind === 'camera' ? IDENTITY : multiply(parentWorld, localMatrix(layer, width, height, tick)),
      width,
      height,
      opacity: Math.min(1, Math.max(0, propAt(layer, 'opacity', tick))) * (parent?.opacity ?? 1),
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
    if (f.content.kind === 'rig') {
      // Parts are pushed front to back here and reversed with everything else, so drawOrder stays back to front.
      for (const part of [...f.content.parts].reverse())
        front.push({ layerId: layer.id, partId: part.partId, world: multiply(f.world, part.matrix), opacity: f.opacity, blendMode: layer.blendMode, content: part.content });
      return;
    }
    front.push({ layerId: layer.id, world: f.world, opacity: f.opacity, blendMode: layer.blendMode, content: f.content });
  });
  return {
    tick,
    size: { width: doc.settings.width, height: doc.settings.height },
    background: doc.settings.background,
    view: viewMatrix(doc, tick),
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
