// The editor canvas (SCR-08, ANIM-02): the stage drawn by the renderer from the evaluator's display list,
// with an SVG overlay for selection, handles and guides, which never reaches an exported frame
// (ANIMATION_ENGINE §5). Geometry is edited in document units; the view only scales it to fit.
import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import type { ProjectDocument } from '../../../shared/schema';
import { apply, applyLinear, multiply, scale, translate, corners, evaluate, invert, layerFrames, propAt, type DisplayList, type EvalContext, type LayerFrame, type LayerProp, type Matrix2x3 } from '../../../shared/evaluator';
import { clampRotation, partValueAt, subtree, topLevel, writeProps, writePartProps } from '../../../shared/commands';
import { partImage, type DisplayItem } from '../../../shared/evaluator';
import { limitMessage, rigPart, warnLimit } from './characterKeys';
import { useProjectStore } from '../../state/projectStore';
import { Button, ErrorState, Spinner } from '../../ui';
import { qualityFor, type StageRenderer } from '../../stage/StageRenderer';
import { SAFE_AREAS, safeAreaCorners } from '../../stage/safeAreas';
import { FULL_BOX, isVisibleAt, useVisiblePixels } from '../../stage/visiblePixels';
import { useEditorStore } from './editorStore';
import { labelFor, newId, refuseLocked, round } from './editorActions';
import { stageFactory } from './stageContext';
import { pause } from './timelineActions';

type Pt = { x: number; y: number };
type Handle = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w' | 'rotate' | 'part-rotate';

interface Drag {
  kind: 'move' | 'resize' | 'rotate' | 'camera' | 'part';
  /** For a part drag: the part, its pivot on the stage and its rotation when the drag began. */
  part?: { id: string; pivot: Pt; rotation: number; message: string | null };
  startView: Pt;
  ids: string[];
  handle?: Handle;
  started: boolean;
  refused: boolean;
  frames: Map<string, LayerFrame>;
  doc: ProjectDocument;
  /** The playhead when the drag began: keyed edits land on this frame (DEC-043). */
  tick: number;
}

const SNAP_PX = 6;
const STAGE_ZOOM = 0.75;
const HANDLE_PX = 9;
const ROTATE_OFFSET_PX = 26;

/** Corners of a layer's content in view space (camera framing applied). */
function viewCorners(view: Matrix2x3, f: LayerFrame): Pt[] {
  return corners(f.world, f.width, f.height).map((p) => apply(view, p.x, p.y));
}

/** Axis-aligned bounds in view space of the layers (and everything inside groups) with content. */
function viewBounds(doc: ProjectDocument, view: Matrix2x3, frames: Map<string, LayerFrame>, ids: readonly string[]): { x0: number; y0: number; x1: number; y1: number } | null {
  let b: { x0: number; y0: number; x1: number; y1: number } | null = null;
  for (const id of ids)
    for (const x of subtree(doc, id)) {
      const f = frames.get(x);
      if (!f || !f.content || f.width === 0) continue;
      for (const p of viewCorners(view, f))
        b = b ? { x0: Math.min(b.x0, p.x), y0: Math.min(b.y0, p.y), x1: Math.max(b.x1, p.x), y1: Math.max(b.y1, p.y) } : { x0: p.x, y0: p.y, x1: p.x, y1: p.y };
    }
  return b;
}

export function useSize(ref: React.RefObject<HTMLElement | null>): { w: number; h: number } {
  const [size, setSize] = useState({ w: 800, h: 450 });
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(([e]) => {
      if (e) setSize({ w: e.contentRect.width, h: e.contentRect.height });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);
  return size;
}

export function CanvasView({ doc, session, tick, ctx }: { doc: ProjectDocument; session: string; tick: number; ctx: EvalContext }) {
  const wrap = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const stage = useRef<StageRenderer | null>(null);
  const lastList = useRef<DisplayList | null>(null);
  const drag = useRef<Drag | null>(null);
  const [status, setStatus] = useState<'starting' | 'ready' | 'lost' | 'failed'>('starting');
  const [attempt, setAttempt] = useState(0);
  const selection = useEditorStore((s) => s.selection);
  const mode = useEditorStore((s) => s.mode);
  const safeAreas = useEditorStore((s) => s.safeAreas);
  const guides = useEditorStore((s) => s.guides);
  const { w: availW, h: availH } = useSize(wrap);
  const W = doc.settings.width;
  const H = doc.settings.height;
  const fit = Math.max(0.05, Math.min((availW - 32) / W, (availH - 32) / H));
  const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
  const quality = qualityFor(fit * dpr);

  const evaluated = useMemo(() => evaluate(doc, tick, ctx), [doc, tick, ctx]);
  // Stage view draws the whole stage, unframed; the camera's frame is drawn over it (CAM-02).
  // It is zoomed out about the centre, so the camera frame and what lies outside it can be seen [A: 75 %].
  const list = useMemo(
    () => (mode === 'stage' ? { ...evaluated, view: multiply(multiply(translate(W / 2, H / 2), scale(STAGE_ZOOM, STAGE_ZOOM)), translate(-W / 2, -H / 2)) } : evaluated),
    [evaluated, mode, W, H],
  );
  const cameraId = useMemo(() => Object.values(doc.entities.layers).find((l) => l.kind === 'camera')?.id ?? null, [doc]);
  const frames = useMemo(() => layerFrames(doc, tick, ctx), [doc, tick, ctx]);
  lastList.current = list;

  // Renderer lifecycle: one per project session and canvas size.
  useEffect(() => {
    let live = true;
    const canvas = canvasRef.current;
    if (!canvas) return;
    setStatus('starting');
    let r: StageRenderer | null = null;
    let offTexture: (() => void) | undefined;
    let offLost: (() => void) | undefined;
    let offRestored: (() => void) | undefined;
    void stageFactory()((assetId) => `ms-media://${session}/asset/${encodeURIComponent(assetId)}`)
      .then(async (renderer) => {
        r = renderer;
        await renderer.init(canvas, { width: W, height: H, quality });
        if (!live) return renderer.dispose();
        stage.current = renderer;
        offTexture = renderer.onTexture(() => lastList.current && renderer.render(lastList.current));
        offLost = renderer.onContextLost(() => live && setStatus('lost'));
        offRestored = renderer.onContextRestored(() => live && setStatus('ready'));
        setStatus('ready');
        if (lastList.current) renderer.render(lastList.current);
      })
      .catch(() => live && setStatus('failed'));
    return () => {
      live = false;
      offTexture?.();
      offLost?.();
      offRestored?.();
      stage.current = null;
      r?.dispose();
    };
    // Quality changes resize the renderer below instead of recreating it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session, W, H, attempt]);

  useEffect(() => {
    stage.current?.resize({ width: W, height: H, quality });
    if (lastList.current) stage.current?.render(lastList.current);
  }, [quality, W, H]);

  useEffect(() => {
    if (status === 'ready') stage.current?.render(list);
  }, [list, status]);

  const view = list.view;
  const inverseView = useMemo(() => invert(view), [view]);

  const toView = (e: { clientX: number; clientY: number }): Pt => {
    const r = svgRef.current!.getBoundingClientRect();
    return { x: (e.clientX - r.left) / fit, y: (e.clientY - r.top) / fit };
  };
  const toStage = (p: Pt): Pt => (inverseView ? apply(inverseView, p.x, p.y) : p);

  function hitTest(p: Pt): string | null {
    const s = toStage(p);
    for (let i = list.items.length - 1; i >= 0; i--) {
      const item = list.items[i]!;
      const f = frames.get(item.layerId);
      const inv = f ? invert(f.world) : null;
      if (!f || !inv) continue;
      const q = apply(inv, s.x, s.y);
      if (q.x >= 0 && q.y >= 0 && q.x <= f.width && q.y <= f.height) return item.layerId;
    }
    return null;
  }

  const project = () => useProjectStore.getState();
  const select = (ids: string[]) => useEditorStore.getState().select(ids);

  /** A drag stops playback, so the edit and the picture stay on one frame. */
  function holdPlayhead(): number {
    if (useEditorStore.getState().playing) pause();
    return useEditorStore.getState().playhead;
  }

  function onPointerDown(e: ReactPointerEvent<SVGSVGElement>) {
    if (e.button !== 0) return;
    wrap.current?.focus();
    const p = toView(e);
    const handle = (e.target as Element).getAttribute('data-handle') as Handle | null;
    let ids = useEditorStore.getState().selection;
    if (!handle && (e.target as Element).getAttribute('data-camera-frame') && cameraId) {
      select([cameraId]);
      e.currentTarget.setPointerCapture(e.pointerId);
      drag.current = { kind: 'camera', startView: p, ids: [cameraId], started: false, refused: false, frames, doc, tick: holdPlayhead() };
      return;
    }
    if (!handle) {
      const hit = hitTest(p);
      if (!hit) {
        if (!e.shiftKey) select([]);
        return;
      }
      if (e.shiftKey) {
        select(ids.includes(hit) ? ids.filter((x) => x !== hit) : [...ids, hit]);
        return;
      }
      if (!ids.includes(hit)) {
        ids = [hit];
        select(ids);
      } else if (ids.length === 1 && doc.entities.layers[hit]?.kind === 'character') {
        // A click on the selected character picks the part under the pointer (CHAR-02).
        useEditorStore.getState().selectPart(partHit(p, hit));
      }
    }
    if (handle === 'part-rotate' && partOverlay) {
      e.currentTarget.setPointerCapture(e.pointerId);
      const l = doc.entities.layers[partOverlay.layerId]!;
      const part = rigPart(doc, l, partOverlay.partId)!;
      drag.current = {
        kind: 'part',
        startView: p,
        ids: [partOverlay.layerId],
        part: { id: part.id, pivot: partOverlay.pivotStage, rotation: partValueAt(l, part, 'rotation', tick), message: null },
        started: false,
        refused: false,
        frames,
        doc,
        tick: holdPlayhead(),
      };
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = {
      kind: handle === 'rotate' ? 'rotate' : handle ? 'resize' : 'move',
      startView: p,
      ids: topLevel(doc, ids).filter((id) => doc.entities.layers[id]?.kind !== 'camera'),
      ...(handle ? { handle } : {}),
      started: false,
      refused: false,
      frames,
      doc,
      tick: holdPlayhead(),
    };
  }

  function onPointerMove(e: ReactPointerEvent<SVGSVGElement>) {
    const d = drag.current;
    if (!d || d.refused) return;
    const p = toView(e);
    if (!d.started) {
      if (Math.hypot(p.x - d.startView.x, p.y - d.startView.y) * fit < 3) return;
      if (d.ids.length === 0 || refuseLocked(d.doc, d.ids)) {
        d.refused = true;
        return;
      }
      const verb = d.kind === 'move' || d.kind === 'camera' ? 'Move' : d.kind === 'resize' ? 'Resize' : 'Rotate';
      const l = d.doc.entities.layers[d.ids[0]!];
      const part = d.part && l ? rigPart(d.doc, l, d.part.id) : undefined;
      project().begin(part ? `Rotate “${part.name}”` : labelFor(verb, d.doc, d.ids));
      d.started = true;
    }
    if (d.kind === 'part' && d.part) {
      // Turn about the pivot, in one undo step, clamped to the limits with a message (CHAR-02 AC3).
      const id = d.ids[0]!;
      const l = d.doc.entities.layers[id]!;
      const part = rigPart(d.doc, l, d.part.id);
      if (!part) return;
      const s0 = toStage(d.startView);
      const s1 = toStage(p);
      const c = d.part.pivot;
      let r = d.part.rotation + ((Math.atan2(s1.y - c.y, s1.x - c.x) - Math.atan2(s0.y - c.y, s0.x - c.x)) * 180) / Math.PI;
      if (e.shiftKey) r = Math.round(r / 15) * 15;
      r = round(r);
      d.part.message = limitMessage(part, r);
      project().preview(writePartProps(id, part.id, { rotation: clampRotation(part, r).value }, d.tick, () => newId('key')));
      return;
    }
    const changes: Record<string, Partial<Record<LayerProp, number>>> = {};
    const at = (id: string, p: LayerProp) => propAt(d.doc.entities.layers[id]!, p, d.tick);
    if (d.kind === 'camera') {
      // Stage view is unframed: pointer movement is stage movement.
      const id = d.ids[0]!;
      const ds = inverseView ? applyLinear(inverseView, p.x - d.startView.x, p.y - d.startView.y) : { x: p.x - d.startView.x, y: p.y - d.startView.y };
      changes[id] = { x: round(at(id, 'x') + ds.x), y: round(at(id, 'y') + ds.y) };
    } else if (d.kind === 'move') {
      let dx = p.x - d.startView.x;
      let dy = p.y - d.startView.y;
      const gx: number[] = [];
      const gy: number[] = [];
      const b = viewBounds(d.doc, view, d.frames, d.ids);
      if (b && !e.altKey) {
        const snap = (edges: number[], targets: number[], delta: number, out: number[]): number => {
          let best: { diff: number; t: number } | null = null;
          for (const edge of edges)
            for (const t of targets) {
              const diff = t - (edge + delta);
              if (Math.abs(diff) * fit <= SNAP_PX && (!best || Math.abs(diff) < Math.abs(best.diff))) best = { diff, t };
            }
          if (!best) return delta;
          out.push(best.t);
          return delta + best.diff;
        };
        dx = snap([b.x0, (b.x0 + b.x1) / 2, b.x1], [0, W / 2, W], dx, gx);
        dy = snap([b.y0, (b.y0 + b.y1) / 2, b.y1], [0, H / 2, H], dy, gy);
      }
      useEditorStore.getState().setGuides({ x: gx, y: gy });
      const ds = inverseView ? applyLinear(inverseView, dx, dy) : { x: dx, y: dy };
      for (const id of d.ids) {
        const f = d.frames.get(id);
        const l = d.doc.entities.layers[id]!;
        const inv = f ? invert(f.parentWorld) : null;
        const local = inv ? applyLinear(inv, ds.x, ds.y) : ds;
        changes[id] = { x: round(at(l.id, 'x') + local.x), y: round(at(l.id, 'y') + local.y) };
      }
    } else {
      const id = d.ids[0];
      const f = id ? d.frames.get(id) : undefined;
      const l = id ? d.doc.entities.layers[id] : undefined;
      const inv = f ? invert(f.world) : null;
      if (!id || !f || !l || !inv) return;
      const ax = at(id, 'anchorX') * f.width;
      const ay = at(id, 'anchorY') * f.height;
      const s0 = toStage(d.startView);
      const s1 = toStage(p);
      if (d.kind === 'rotate') {
        const c = apply(f.world, ax, ay);
        const a0 = Math.atan2(s0.y - c.y, s0.x - c.x);
        const a1 = Math.atan2(s1.y - c.y, s1.x - c.x);
        let r = at(id, 'rotation') + ((a1 - a0) * 180) / Math.PI;
        if (e.shiftKey) r = Math.round(r / 15) * 15;
        changes[id] = { rotation: round(r) };
      } else {
        const q0 = apply(inv, s0.x, s0.y);
        const q1 = apply(inv, s1.x, s1.y);
        const u0 = { x: q0.x - ax, y: q0.y - ay };
        const u1 = { x: q1.x - ax, y: q1.y - ay };
        const sx0 = at(id, 'scaleX');
        const sy0 = at(id, 'scaleY');
        const h = d.handle!;
        const ratio = (a: number, b: number) => (Math.abs(a) < 1e-6 ? 1 : b / a);
        if (h === 'e' || h === 'w') changes[id] = { scaleX: round(sx0 * ratio(u0.x, u1.x), 4) };
        else if (h === 'n' || h === 's') changes[id] = { scaleY: round(sy0 * ratio(u0.y, u1.y), 4) };
        else if (e.shiftKey) changes[id] = { scaleX: round(sx0 * ratio(u0.x, u1.x), 4), scaleY: round(sy0 * ratio(u0.y, u1.y), 4) };
        else {
          const k = (u0.x * u0.x + u0.y * u0.y) < 1e-9 ? 1 : (u1.x * u0.x + u1.y * u0.y) / (u0.x * u0.x + u0.y * u0.y);
          changes[id] = { scaleX: round(sx0 * k, 4), scaleY: round(sy0 * k, 4) };
        }
      }
    }
    // A keyed property gets a key at the drag's frame (DEC-042). Each preview starts again from the gesture's
    // base document, so only the last preview's key, with its new ID, is kept.
    project().preview(writeProps(changes, d.tick, () => newId('key')));
  }

  function onPointerUp() {
    const d = drag.current;
    drag.current = null;
    useEditorStore.getState().setGuides({ x: [], y: [] });
    if (d?.started && project().commit()) useEditorStore.getState().announce(project().past.at(-1)?.label ?? '');
    if (d?.started && d.part) warnLimit(d.part.message);
  }

  // Esc during a drag puts everything back.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && drag.current?.started) {
        drag.current = null;
        useEditorStore.getState().setGuides({ x: [], y: [] });
        project().cancel();
        e.stopPropagation();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, []);

  // ---- parts (CHAR-02) ----
  const selectedPart = useEditorStore((s) => s.part);
  const rigImages = useMemo(() => {
    const only = selection.length === 1 && doc.entities.layers[selection[0]!]?.kind === 'character' ? selection[0] : undefined;
    return only === undefined ? [] : list.items.flatMap((i) => (i.layerId === only && i.partId && i.content.kind === 'image' ? [doc.entities.assets[i.content.assetId]] : []));
  }, [doc, list, selection]);
  const visible = useVisiblePixels(session, rigImages);
  const partItem = (layerId: string, partId: string): DisplayItem | undefined => list.items.find((i) => i.layerId === layerId && i.partId === partId);
  /** The part of a character layer with a visible pixel under a point, front-most first (CHAR-11 AC5). */
  function partHit(p: Pt, layerId: string): string | null {
    const s = toStage(p);
    for (let i = list.items.length - 1; i >= 0; i--) {
      const item = list.items[i]!;
      if (item.layerId !== layerId || !item.partId || item.content.kind === 'text') continue;
      const inv = invert(item.world);
      const q = inv ? apply(inv, s.x, s.y) : null;
      if (q && isVisibleAt(item.content.kind === 'image' ? visible(item.content.assetId) : undefined, q.x / item.content.width, q.y / item.content.height)) return item.partId;
    }
    return null;
  }
  const partOverlay = (() => {
    const sel = useEditorStore.getState().selection.filter((id) => doc.entities.layers[id]);
    const layerId = sel.length === 1 ? sel[0]! : null;
    const l = layerId ? doc.entities.layers[layerId] : undefined;
    const c = l?.characterId !== undefined ? doc.entities.characters[l.characterId] : undefined;
    const part = l && selectedPart ? rigPart(doc, l, selectedPart) : undefined;
    const item = layerId && part ? partItem(layerId, part.id) : undefined;
    if (!l || !c?.rig || !part || !item || item.content.kind === 'text') return null;
    const img = partImage(c.rig, part, l, tick, () => true);
    const off = img?.offset ?? { x: 0, y: 0 };
    const pivotStage = apply(item.world, part.pivot.x - off.x, part.pivot.y - off.y);
    // The outline and the turn handle follow what can be seen of the part, not its image's box.
    const { width: w, height: h } = item.content;
    const seen = (item.content.kind === 'image' ? visible(item.content.assetId)?.box : null) ?? FULL_BOX;
    const outline = corners(multiply(item.world, translate(seen.x * w, seen.y * h)), seen.width * w, seen.height * h);
    const centre = apply(item.world, (seen.x + seen.width / 2) * w, (seen.y + seen.height / 2) * h);
    return { layerId: l.id, partId: part.id, name: part.name, item, pivotStage, centreStage: centre, outline };
  })();

  // ---- overlay ----
  const px = (n: number) => n / fit;
  const selected = selection.filter((id) => doc.entities.layers[id]);
  const single = selected.length === 1 ? selected[0]! : null;
  const singleFrame = single ? frames.get(single) : undefined;
  const showHandles = !!single && !!singleFrame?.content && singleFrame.width > 0 && doc.entities.layers[single]?.kind !== 'camera' && !drag.current?.refused;

  const handles: { id: Handle; at: Pt }[] = [];
  if (showHandles && singleFrame && !partOverlay) {
    const [tl, tr, br, bl] = viewCorners(view, singleFrame) as [Pt, Pt, Pt, Pt];
    const mid = (a: Pt, b: Pt) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
    const top = mid(tl, tr);
    const bottom = mid(bl, br);
    const len = Math.hypot(top.x - bottom.x, top.y - bottom.y) || 1;
    handles.push(
      { id: 'nw', at: tl },
      { id: 'n', at: top },
      { id: 'ne', at: tr },
      { id: 'e', at: mid(tr, br) },
      { id: 'se', at: br },
      { id: 's', at: bottom },
      { id: 'sw', at: bl },
      { id: 'w', at: mid(tl, bl) },
      { id: 'rotate', at: { x: top.x + ((top.x - bottom.x) / len) * px(ROTATE_OFFSET_PX), y: top.y + ((top.y - bottom.y) / len) * px(ROTATE_OFFSET_PX) } },
    );
  }

  const outlines = selected.flatMap((id) => {
    const f = frames.get(id);
    if (!f) return [];
    if (f.content && f.width > 0) return [{ id, points: viewCorners(view, f), locked: !!doc.entities.layers[id]?.locked }];
    const b = viewBounds(doc, view, frames, [id]);
    return b ? [{ id, points: [{ x: b.x0, y: b.y0 }, { x: b.x1, y: b.y0 }, { x: b.x1, y: b.y1 }, { x: b.x0, y: b.y1 }], locked: !!doc.entities.layers[id]?.locked }] : [];
  });

  // The camera's frame in overlay space: the whole canvas in Camera view, the framed area in Stage view.
  const camInv = invert(evaluated.view);
  const frameAt = (k: number): Pt[] => {
    const pts = safeAreaCorners(k, W, H);
    if (mode !== 'stage' || !camInv) return pts;
    return pts.map((q) => {
      const st = apply(camInv, q.x, q.y);
      return apply(view, st.x, st.y);
    });
  };
  const poly = (pts: Pt[]) => pts.map((q) => `${q.x},${q.y}`).join(' ');

  const dispW = Math.round(W * fit);
  const dispH = Math.round(H * fit);
  return (
    <div ref={wrap} className="relative flex min-h-0 min-w-0 flex-1 items-center justify-center overflow-hidden bg-app">
      <div className="relative" style={{ width: dispW, height: dispH }}>
        <canvas ref={canvasRef} data-testid="stage-canvas" className="absolute inset-0 h-full w-full" style={{ width: dispW, height: dispH }} aria-hidden="true" />
        <svg
          ref={svgRef}
          data-testid="stage-overlay"
          className="absolute inset-0 h-full w-full touch-none"
          viewBox={`0 0 ${W} ${H}`}
          preserveAspectRatio="none"
          aria-hidden="true"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        >
          <polygon points={poly(mode === 'stage' ? [apply(view, 0, 0), apply(view, W, 0), apply(view, W, H), apply(view, 0, H)] : frameAt(1))} fill="none" stroke="var(--color-line)" strokeWidth={px(1)} pointerEvents="none" />
          {guides.x.map((x) => (
            <line key={`gx${x}`} x1={x} x2={x} y1={0} y2={H} stroke="var(--color-accent)" strokeWidth={px(1)} strokeDasharray={`${px(4)} ${px(3)}`} pointerEvents="none" />
          ))}
          {guides.y.map((y) => (
            <line key={`gy${y}`} y1={y} y2={y} x1={0} x2={W} stroke="var(--color-accent)" strokeWidth={px(1)} strokeDasharray={`${px(4)} ${px(3)}`} pointerEvents="none" />
          ))}
          {mode === 'stage' ? (
            <g data-testid="camera-frame">
              <polygon points={poly(frameAt(1))} fill="none" stroke="var(--color-fg)" strokeWidth={px(1.5)} pointerEvents="none" />
              <polygon data-camera-frame="true" points={poly(frameAt(1))} fill="none" stroke="transparent" strokeWidth={px(12)} className="cursor-move" pointerEvents="stroke" />
              <text x={frameAt(1)[0]!.x + px(6)} y={frameAt(1)[0]!.y + px(16)} fill="var(--color-fg)" fontSize={px(12)} pointerEvents="none">
                Camera
              </text>
            </g>
          ) : null}
          {safeAreas
            ? SAFE_AREAS.map((k) => <polygon key={k} data-safe-area={k} points={poly(frameAt(k))} fill="none" stroke="var(--color-fg-3)" strokeWidth={px(1)} strokeDasharray={`${px(3)} ${px(3)}`} pointerEvents="none" />)
            : null}
          {outlines.map((o) => (
            <polygon
              key={o.id}
              data-outline={o.id}
              points={o.points.map((p) => `${p.x},${p.y}`).join(' ')}
              fill="none"
              stroke={o.locked ? 'var(--color-warning-text)' : 'var(--color-accent)'}
              strokeWidth={px(1.5)}
              strokeDasharray={o.locked ? `${px(5)} ${px(4)}` : undefined}
              pointerEvents="none"
            />
          ))}
          {handles.map((h) =>
            h.id === 'rotate' ? (
              <circle key={h.id} data-handle={h.id} cx={h.at.x} cy={h.at.y} r={px(HANDLE_PX / 2 + 1)} fill="var(--color-panel)" stroke="var(--color-accent)" strokeWidth={px(1.5)} className="cursor-grab" />
            ) : (
              <rect
                key={h.id}
                data-handle={h.id}
                x={h.at.x - px(HANDLE_PX / 2)}
                y={h.at.y - px(HANDLE_PX / 2)}
                width={px(HANDLE_PX)}
                height={px(HANDLE_PX)}
                fill="var(--color-panel)"
                stroke="var(--color-accent)"
                strokeWidth={px(1.5)}
                className={h.id === 'n' || h.id === 's' ? 'cursor-ns-resize' : h.id === 'e' || h.id === 'w' ? 'cursor-ew-resize' : h.id === 'nw' || h.id === 'se' ? 'cursor-nwse-resize' : 'cursor-nesw-resize'}
              />
            ),
          )}
          {partOverlay
            ? (() => {
                const pts = partOverlay.outline.map((q) => apply(view, q.x, q.y));
                const pv = apply(view, partOverlay.pivotStage.x, partOverlay.pivotStage.y);
                const ce = apply(view, partOverlay.centreStage.x, partOverlay.centreStage.y);
                let dx = ce.x - pv.x;
                let dy = ce.y - pv.y;
                const len = Math.hypot(dx, dy);
                if (len < px(4)) {
                  // Pivot at the centre: point along the part's own "up", so the handle turns with it.
                  const up = applyLinear(multiply(view, partOverlay.item.world), 0, -1);
                  const n = Math.hypot(up.x, up.y) || 1;
                  [dx, dy] = [up.x / n, up.y / n];
                } else [dx, dy] = [dx / len, dy / len];
                const reach = Math.max(len, px(24)) + px(ROTATE_OFFSET_PX);
                const h = { x: pv.x + dx * reach, y: pv.y + dy * reach };
                return (
                  <g data-part-overlay={partOverlay.partId}>
                    <polygon points={poly(pts)} fill="none" stroke="var(--color-teal)" strokeWidth={px(1.5)} pointerEvents="none" />
                    <line x1={pv.x} y1={pv.y} x2={h.x} y2={h.y} stroke="var(--color-teal)" strokeWidth={px(1)} pointerEvents="none" />
                    <circle cx={pv.x} cy={pv.y} r={px(4)} fill="var(--color-teal)" pointerEvents="none" />
                    <circle data-handle="part-rotate" aria-label={`Turn ${partOverlay.name}`} cx={h.x} cy={h.y} r={px(HANDLE_PX / 2 + 2)} fill="var(--color-panel)" stroke="var(--color-teal)" strokeWidth={px(2)} className="cursor-grab" />
                  </g>
                );
              })()
            : null}
        </svg>
        {status !== 'ready' ? (
          <div className="absolute inset-0 flex items-center justify-center bg-app/80">
            {status === 'starting' ? (
              <Spinner label="Starting the canvas" />
            ) : status === 'lost' ? (
              <Spinner label="The graphics were reset. Redrawing the canvas…" />
            ) : (
              <div className="flex w-360 flex-col items-center gap-12">
                <ErrorState title="The canvas could not start">This computer’s graphics (WebGL) are not available, so layers cannot be drawn. Layers and the inspector still work.</ErrorState>
                <Button onClick={() => setAttempt((n) => n + 1)}>Try again</Button>
              </div>
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
}
