// Layer commands (ANIM-01, ANIM-02; DEC-033's one command layer). Each returns an Immer recipe, so the
// project store records it as one undo step. IDs come from the caller, so the recipes stay pure.
import type { Draft } from 'immer';
import type { Asset, Layer, ProjectDocument } from '../schema';
import { PROP_DEFAULTS, type LayerProp } from '../evaluator';

type Doc = Draft<ProjectDocument>;
type Recipe = (d: Doc) => void;

/** Ranges from PROJECT_SCHEMA §5; the inspector shows scale and opacity as %. */
export const PROP_LIMITS: Record<Exclude<LayerProp, 'x' | 'y' | 'rotation'>, { min: number; max: number }> = {
  scaleX: { min: 0.01, max: 10 },
  scaleY: { min: 0.01, max: 10 },
  opacity: { min: 0, max: 1 },
  anchorX: { min: 0, max: 1 },
  anchorY: { min: 0, max: 1 },
  zoom: { min: 0.1, max: 10 },
};

export function clampProp(prop: LayerProp, value: number): number {
  if (!Number.isFinite(value)) return PROP_DEFAULTS[prop];
  const lim = (PROP_LIMITS as Partial<Record<LayerProp, { min: number; max: number }>>)[prop];
  return lim ? Math.min(lim.max, Math.max(lim.min, value)) : value;
}

// ---------- tree helpers ----------

export function parentOf(doc: ProjectDocument, id: string): string | null {
  for (const l of Object.values(doc.entities.layers)) if (l.children?.includes(id)) return l.id;
  return null;
}

function siblings(d: Doc, parentId: string | null): string[] {
  if (parentId === null) return d.order.visualRoot;
  const g = d.entities.layers[parentId];
  if (!g) return [];
  g.children ??= [];
  return g.children;
}

function detach(d: Doc, id: string): { parentId: string | null; index: number } {
  const parentId = parentOf(d as ProjectDocument, id);
  const list = siblings(d, parentId);
  const index = list.indexOf(id);
  if (index >= 0) list.splice(index, 1);
  return { parentId, index };
}

/** The layer and every layer inside it. */
export function subtree(doc: ProjectDocument, id: string): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  // Guarded like walkLayers: opened documents are checked for cycles and depth, but commands must not rely on it.
  const walk = (x: string, depth: number) => {
    if (seen.has(x) || depth > 64) return;
    seen.add(x);
    out.push(x);
    for (const c of doc.entities.layers[x]?.children ?? []) walk(c, depth + 1);
  };
  walk(id, 0);
  return out;
}

/** Locked itself or inside a locked group: every edit path refuses it (INTERACTION_SPEC §2, §3). */
export function isLocked(doc: ProjectDocument, id: string): boolean {
  for (let cur: string | null = id; cur; cur = parentOf(doc, cur)) if (doc.entities.layers[cur]?.locked) return true;
  return false;
}

/** Keeps only the top-most of the given layers: a layer inside another selected group moves with it. */
export function topLevel(doc: ProjectDocument, ids: readonly string[]): string[] {
  const set = new Set(ids);
  return ids.filter((id) => {
    for (let p = parentOf(doc, id); p; p = parentOf(doc, p)) if (set.has(p)) return false;
    return true;
  });
}

// ---------- commands ----------

export interface AddImageLayer {
  id: string;
  clipId: string;
  kind: 'background' | 'object';
  asset: Asset;
  /** The span the layer is shown for: clips decide when a layer is drawn (owner decision, 2026-12-12). */
  span: { start: number; duration: number };
  /** The selected layer: the new layer goes directly in front of it, never in front of the camera (DD-17). */
  above?: string | null;
}

/** Backgrounds cover the canvas and go to the back; objects fit half the canvas and go to the front. */
export function addImageLayer(input: AddImageLayer): Recipe {
  return (d) => {
    const { width: W, height: H } = d.settings;
    const w = input.asset.image?.width ?? 200;
    const h = input.asset.image?.height ?? 200;
    const s = input.kind === 'background' ? Math.max(W / w, H / h) : Math.min(1, (W * 0.5) / w, (H * 0.5) / h);
    const k = clampProp('scaleX', Math.round(s * 10000) / 10000);
    const layer: Layer = {
      id: input.id,
      name: input.asset.name.replace(/\.[A-Za-z0-9]+$/, '') || input.asset.name,
      kind: input.kind,
      visible: true,
      locked: false,
      assetId: input.asset.id,
      base: { x: W / 2, y: H / 2, ...(k !== 1 ? { scaleX: k, scaleY: k } : {}) },
      anim: {},
      blendMode: 'normal',
    };
    d.entities.layers[input.id] = layer as Draft<Layer>;
    d.entities.clips[input.clipId] = { id: input.clipId, layerId: input.id, start: input.span.start, duration: input.span.duration };
    // Index 0 of the root is the camera (PROJECT_SCHEMA §7.14).
    const anchor = input.above ? d.entities.layers[input.above] : undefined;
    if (anchor && anchor.kind !== 'camera') {
      const list = siblings(d, parentOf(d as ProjectDocument, anchor.id));
      list.splice(list.indexOf(anchor.id), 0, input.id);
    } else if (input.kind === 'background' && !anchor) d.order.visualRoot.push(input.id);
    else d.order.visualRoot.splice(Math.min(1, d.order.visualRoot.length), 0, input.id);
  };
}

export const renameLayer = (id: string, name: string): Recipe => (d) => {
  const l = d.entities.layers[id];
  const n = name.trim().slice(0, 120);
  if (l && n) l.name = n;
};

export const setVisible = (ids: readonly string[], visible: boolean): Recipe => (d) => {
  for (const id of ids) {
    const l = d.entities.layers[id];
    if (l && l.kind !== 'camera') l.visible = visible;
  }
};

export const setLocked = (ids: readonly string[], locked: boolean): Recipe => (d) => {
  for (const id of ids) {
    const l = d.entities.layers[id];
    if (l) l.locked = locked;
  }
};

/** Sets base values, clamped to their ranges. Camera zoom stays camera-only (schema rule). */
export const setProps = (changes: Readonly<Record<string, Partial<Record<LayerProp, number>>>>): Recipe => (d) => {
  for (const [id, props] of Object.entries(changes)) {
    const l = d.entities.layers[id];
    if (!l) continue;
    for (const [p, v] of Object.entries(props) as [LayerProp, number][]) {
      if (p === 'zoom' && l.kind !== 'camera') continue;
      const value = clampProp(p, v);
      if (l.base[p] !== value) l.base[p] = value;
    }
  }
};

/** Removes layers, everything inside them and their clips. The camera cannot be deleted. */
export const deleteLayers = (ids: readonly string[]): Recipe => (d) => {
  for (const id of topLevel(d as ProjectDocument, ids)) {
    if (d.entities.layers[id]?.kind === 'camera') continue;
    const all = subtree(d as ProjectDocument, id);
    detach(d, id);
    for (const x of all) delete d.entities.layers[x];
    const gone = new Set(all);
    for (const [cid, c] of Object.entries(d.entities.clips)) if (gone.has(c.layerId)) delete d.entities.clips[cid];
  }
};

/**
 * Duplicates layers (groups with their content) and their clips, in front of each original, offset by 20 px.
 * `newId` gives a fresh ID for every layer and clip copied.
 */
export const duplicateLayers = (ids: readonly string[], newId: () => string): Recipe => (d) => {
  const doc = d as ProjectDocument;
  for (const id of topLevel(doc, ids)) {
    const src = d.entities.layers[id];
    if (!src || src.kind === 'camera') continue;
    const copyTree = (from: string, top: boolean): string => {
      const l = d.entities.layers[from]!;
      const nid = newId();
      const copy = JSON.parse(JSON.stringify(l)) as Layer;
      copy.id = nid;
      if (top) {
        copy.name = `${l.name} copy`.slice(0, 120);
        copy.base = { ...copy.base, x: (copy.base.x ?? 0) + 20, y: (copy.base.y ?? 0) + 20 };
      }
      if (copy.children) copy.children = copy.children.map((c) => copyTree(c, false));
      // Key IDs are unique per project (PROJECT_SCHEMA §9).
      for (const track of Object.values(copy.anim)) for (const k of track.keys) k.id = newId();
      d.entities.layers[nid] = copy as Draft<Layer>;
      for (const c of Object.values(doc.entities.clips).filter((c) => c.layerId === from)) {
        const cid = newId();
        d.entities.clips[cid] = { ...c, id: cid, layerId: nid };
      }
      return nid;
    };
    const nid = copyTree(id, true);
    const parentId = parentOf(doc, id);
    const list = siblings(d, parentId);
    list.splice(list.indexOf(id), 0, nid);
  }
};

export type Reorder = 'forward' | 'backward' | 'front' | 'back';

/** Moves layers within their parent. The camera stays first in the root. */
export const reorderLayers = (ids: readonly string[], to: Reorder): Recipe => (d) => {
  const doc = d as ProjectDocument;
  const tops = topLevel(doc, ids).filter((id) => d.entities.layers[id]?.kind !== 'camera');
  const byParent = new Map<string | null, string[]>();
  for (const id of tops) {
    const p = parentOf(doc, id);
    byParent.set(p, [...(byParent.get(p) ?? []), id]);
  }
  for (const [parentId, moving] of byParent) {
    const list = siblings(d, parentId);
    const floor = parentId === null && d.entities.layers[list[0] ?? '']?.kind === 'camera' ? 1 : 0;
    const set = new Set(moving);
    if (to === 'front' || to === 'back') {
      const rest = list.filter((x) => !set.has(x));
      const keep = list.filter((x) => set.has(x));
      const head = rest.slice(0, floor);
      const tail = rest.slice(floor);
      list.splice(0, list.length, ...head, ...(to === 'front' ? [...keep, ...tail] : [...tail, ...keep]));
      continue;
    }
    // One step: front is index 0.
    const order = to === 'forward' ? [...list.keys()] : [...list.keys()].reverse();
    for (const i of order) {
      const id = list[i]!;
      if (!set.has(id)) continue;
      const j = to === 'forward' ? i - 1 : i + 1;
      if (j < floor || j >= list.length || set.has(list[j]!)) continue;
      [list[i], list[j]] = [list[j]!, list[i]!];
    }
  }
};

/** Groups sibling layers. Returns nothing when they do not share a parent (the caller says why). */
export function canGroup(doc: ProjectDocument, ids: readonly string[]): boolean {
  if (ids.length === 0) return false;
  const parents = new Set(ids.map((id) => parentOf(doc, id)));
  return parents.size === 1 && ids.every((id) => doc.entities.layers[id] && doc.entities.layers[id]!.kind !== 'camera');
}

export const groupLayers = (ids: readonly string[], groupId: string, name: string): Recipe => (d) => {
  const doc = d as ProjectDocument;
  if (!canGroup(doc, ids)) return;
  const parentId = parentOf(doc, ids[0]!);
  const list = siblings(d, parentId);
  const set = new Set(ids);
  const members = list.filter((x) => set.has(x));
  const at = list.findIndex((x) => set.has(x));
  const rest = list.filter((x) => !set.has(x));
  rest.splice(at, 0, groupId);
  list.splice(0, list.length, ...rest);
  d.entities.layers[groupId] = { id: groupId, name, kind: 'group', children: members, visible: true, locked: false, base: {}, anim: {}, blendMode: 'normal' };
};

/**
 * Removes a group and puts its layers in its place. The group's position, rotation, scale and opacity are
 * folded into each child, so nothing moves on the canvas (exact unless the group's scale is non-uniform
 * and a child is rotated).
 */
export const ungroup = (groupId: string): Recipe => (d) => {
  const g = d.entities.layers[groupId];
  if (!g || g.kind !== 'group') return;
  const children = g.children ?? [];
  const gx = g.base.x ?? 0;
  const gy = g.base.y ?? 0;
  const gr = g.base.rotation ?? 0;
  const gsx = g.base.scaleX ?? 1;
  const gsy = g.base.scaleY ?? 1;
  const go = g.base.opacity ?? 1;
  const rad = (gr * Math.PI) / 180;
  for (const cid of children) {
    const c = d.entities.layers[cid];
    if (!c) continue;
    const x = (c.base.x ?? 0) * gsx;
    const y = (c.base.y ?? 0) * gsy;
    const set = (p: LayerProp, v: number) => {
      if (v === PROP_DEFAULTS[p] && c.base[p] === undefined) return;
      c.base[p] = Math.round(v * 1e6) / 1e6;
    };
    set('x', gx + x * Math.cos(rad) - y * Math.sin(rad));
    set('y', gy + x * Math.sin(rad) + y * Math.cos(rad));
    set('rotation', gr + (c.base.rotation ?? 0));
    set('scaleX', clampProp('scaleX', gsx * (c.base.scaleX ?? 1)));
    set('scaleY', clampProp('scaleY', gsy * (c.base.scaleY ?? 1)));
    set('opacity', go * (c.base.opacity ?? 1));
    if (!g.visible) c.visible = false;
    if (g.locked) c.locked = true;
  }
  const { parentId, index } = detach(d, groupId);
  siblings(d, parentId).splice(index, 0, ...children);
  delete d.entities.layers[groupId];
  for (const [cid, c] of Object.entries(d.entities.clips)) if (c.layerId === groupId) delete d.entities.clips[cid];
};

/**
 * Moves one layer to an index among its siblings (a track dragged in the timeline, REQ-03 AC2). The camera
 * stays first in the root, and nothing moves in front of it (REQ-03 AC4).
 */
export const moveLayerTo = (id: string, index: number): Recipe => (d) => {
  const l = d.entities.layers[id];
  if (!l || l.kind === 'camera') return;
  const parentId = parentOf(d as ProjectDocument, id);
  const list = siblings(d, parentId);
  const from = list.indexOf(id);
  if (from < 0) return;
  list.splice(from, 1);
  const floor = parentId === null && d.entities.layers[list[0] ?? '']?.kind === 'camera' ? 1 : 0;
  list.splice(Math.max(floor, Math.min(list.length, index)), 0, id);
};
