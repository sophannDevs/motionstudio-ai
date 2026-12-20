// The value graph (ANIM-11, DEV-188; DD-30; P12_DEV188_UI_PROPOSAL): one keyed property of the selected layer as a
// curve over time, with a point per key. The timeline's Curves view. The curve is the evaluator's own value
// (`sampleCurve`), so it is what plays. A pointer drag of a point is one undo step "Move key" (time and value
// together); the arrow keys and the Time and Value fields are the non-drag ways to do the same (WCAG 2.5.7).
import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react';
import { clampFor, isLocked, keyMoveProblem, keyValuesProblem, moveKeys, propsFor, setKeyEase, setKeyValues, type KeyRef } from '../../../shared/commands';
import type { LayerProp } from '../../../shared/evaluator';
import { TIMEBASE, type Layer, type ProjectDocument } from '../../../shared/schema';
import { parseTimecode, snapTick, timecode } from '../../../shared/time';
import { useKeyLabel } from '../../shortcuts';
import { cx } from '../../ui/cx';
import { useProjectStore } from '../../state/projectStore';
import { toast } from '../../state/toastStore';
import { refuseLocked } from './editorActions';
import { useEditorStore } from './editorStore';
import { bezierOf, handleText, moveHandle, readoutOf, type Bezier4 } from './easeGeometry';
import { seek, setEaseFor } from './timelineActions';
import { graphBus } from './valueGraphBus';
import {
  curvePath,
  dimmedView,
  dragHandle,
  fitView,
  fromView,
  handlesOf,
  isFlatSegment,
  keyPoints,
  keysInRect,
  panView,
  sampleCurve,
  segmentAfter,
  stepsFor,
  toView,
  zoomView,
  type GraphView,
  type KeyPoint,
  type Segment,
} from './valueGraphModel';
import { PROP_DISPLAY, formatValue, niceTicks, parseShown, roundShown, shownNumber, stepFor, trim3 } from './valueGraphUnits';

const INSET = 10;
/** The plot's size before the browser has measured it (and always in a test environment with no layout). */
const DEFAULT_SIZE = { width: 600, height: 200 };
const MIN_PLOT_WIDTH = 160;
const DRAG_PX = 3;
const HIT = 24;
const project = () => useProjectStore.getState();
const editor = () => useEditorStore.getState();

type Size = { width: number; height: number };
type PlotDrag = { kind: 'scrub' } | { kind: 'pan'; x: number; y: number } | { kind: 'marquee'; x: number; y: number };
interface HandleDrag {
  ref: KeyRef;
  seg: Segment;
  handle: 0 | 1;
  start: Bezier4;
  last: Bezier4;
  flat: boolean;
  y0: number;
  view: GraphView;
  said: boolean;
}
interface KeyDrag {
  ref: KeyRef;
  /** The keys that move: the pressed key, or the whole selection of the property when it was pressed. */
  refs: KeyRef[];
  /** A press on a selected point with no drag selects that point alone on release. */
  clickAlone: boolean;
  values: Map<string, number>;
  x0: number;
  y0: number;
  t0: number;
  v0: number;
  started: boolean;
  problem: string | null;
  base: ProjectDocument;
  view: GraphView;
  last: { t: number; v: number } | null;
}

const layerOf = (doc: ProjectDocument, id: string | undefined): Layer | undefined => (id !== undefined && Object.hasOwn(doc.entities.layers, id) ? doc.entities.layers[id] : undefined);
const keyOf = (layer: Layer, prop: string, keyId: string) => (Object.hasOwn(layer.anim, prop) ? layer.anim[prop]!.keys.find((k) => k.id === keyId) : undefined);
const FLAT_MESSAGE = 'Both keys have the same value, so the curve’s height has no effect here.';
const HANDLE_ARROWS: Record<string, [number, number]> = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };
const say = (title: string) => void toast({ tone: 'warning', title });

/** The limits a property has on this layer, or null for an unlimited one (x and y, rotation off the camera). */
function limitsOf(layer: Layer, prop: LayerProp): { lo: number; hi: number } | null {
  const lo = clampFor(layer, prop, -1e10);
  const hi = clampFor(layer, prop, 1e10);
  return Math.abs(lo) < 1e9 && Math.abs(hi) < 1e9 ? { lo, hi } : null;
}

export function ValueGraph({ doc }: { doc: ProjectDocument }) {
  const selection = useEditorStore((s) => s.selection);
  const keySel = useEditorStore((s) => s.keys);
  const { keyHint } = useKeyLabel();
  const hidden = useEditorStore((s) => s.graphHidden);
  const fps = doc.settings.fps;
  const layer = selection.length === 1 ? layerOf(doc, selection[0]) : undefined;
  const keyed = layer ? propsFor(layer).filter((p) => keyPoints(layer, p).length > 0) : [];
  const [chosen, setChosen] = useState<LayerProp | null>(null);
  const prop: LayerProp | null = chosen && keyed.includes(chosen) ? chosen : (keyed[0] ?? null);

  const plotRef = useRef<HTMLDivElement | null>(null);
  // The plot is mounted only when there is something to draw; the effects below follow the element, not the layer.
  const [plotEl, setPlotEl] = useState<HTMLDivElement | null>(null);
  const plotRefCallback = (el: HTMLDivElement | null) => {
    plotRef.current = el;
    setPlotEl(el);
  };
  const [size, setSize] = useState<Size>(DEFAULT_SIZE);
  const [view, setView] = useState<GraphView | null>(null);
  const [viewFor, setViewFor] = useState('');
  const box = { width: size.width, height: size.height, inset: INSET };
  // Fit when the layer or the property changes, and not on every edit, so a drag does not make the view jump.
  const viewKey = `${layer?.id ?? ''}|${prop ?? ''}`;
  if (viewFor !== viewKey) {
    setViewFor(viewKey);
    setView(layer && prop ? fitView(layer, prop, box) : null);
  }
  const gv: GraphView | null = view ? { ...view, ...box } : null;

  const drag = useRef<KeyDrag | null>(null);
  const hdrag = useRef<HandleDrag | null>(null);
  const [marquee, setMarqueeState] = useState<{ x0: number; y0: number; x1: number; y1: number } | null>(null);
  // The rectangle is also kept in a ref: a release can arrive before the last move has rendered.
  const marqueeRef = useRef<{ x0: number; y0: number; x1: number; y1: number } | null>(null);
  const setMarquee = (m: { x0: number; y0: number; x1: number; y1: number } | null) => {
    marqueeRef.current = m;
    setMarqueeState(m);
  };
  const plotDrag = useRef<PlotDrag | null>(null);
  const [msg, setMsg] = useState('');
  // The flat-segment rule's message belongs to the handles, not to the Time and Value fields.
  const [hint, setHint] = useState('');
  // Handlers read the latest values: a drag outlives the render that started it.
  const latest = useRef({ doc, layer, prop, gv, fps, size, keySel });
  latest.current = { doc, layer, prop, gv, fps, size, keySel };

  const endDrag = (): void => {
    if (drag.current || hdrag.current) {
      drag.current = null;
      hdrag.current = null;
      project().cancel();
    }
  };
  // A drag ends without a record when the layer or property changes or the graph goes away.
  useEffect(() => endDrag, []);
  useEffect(() => {
    endDrag();
    setMsg('');
    plotDrag.current = null;
    marqueeRef.current = null;
    setMarquee(null);
  }, [layer?.id, prop]);

  // Measure the plot; a test environment has no layout and keeps the default size.
  useEffect(() => {
    const el = plotEl;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) setSize({ width: r.width, height: r.height });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [plotEl]);

  const setViewTo = (next: GraphView | null) => setView(next);
  const zoomAbout = (ft: number, fv: number, anchor?: { t: number; v: number }) => {
    const { gv: cur, size: sz } = latest.current;
    if (!cur) return;
    const a = anchor ?? fromView(cur, sz.width / 2, sz.height / 2);
    setViewTo(zoomView(cur, ft, fv, a));
  };
  useEffect(
    () =>
      graphBus.listen((c) => {
        const { layer: l, prop: p, gv: cur, size: sz, keySel: ks } = latest.current;
        if (!l || !p || !cur) return;
        if (c.type === 'zoom') {
          const a = fromView(cur, sz.width / 2, sz.height / 2);
          setViewTo(zoomView(cur, c.factor, c.factor, a));
        } else if (c.type === 'fit') setViewTo(fitView(l, p, { width: sz.width, height: sz.height, inset: INSET }));
        else {
          const one = ks.filter((k) => k.layerId === l.id && k.prop === p).map((k) => k.keyId);
          setViewTo(fitView(l, p, { width: sz.width, height: sz.height, inset: INSET }, new Set(one)));
        }
      }),
    [],
  );

  // The wheel pans, and with Ctrl or ⌘ (a trackpad pinch too) zooms. It needs a listener that may cancel the scroll.
  useEffect(() => {
    const el = plotEl;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      const { gv: cur, size: sz } = latest.current;
      if (!cur) return;
      e.preventDefault();
      const r = el.getBoundingClientRect();
      const px = r.width > 0 ? ((e.clientX - r.left) / r.width) * sz.width : e.clientX;
      const py = r.height > 0 ? ((e.clientY - r.top) / r.height) * sz.height : e.clientY;
      if (e.ctrlKey || e.metaKey) {
        const f = Math.exp(Math.max(-200, Math.min(200, e.deltaY)) * 0.002);
        zoomAbout(e.altKey ? 1 : f, e.shiftKey ? 1 : f, fromView(cur, px, py));
        return;
      }
      // Shift turns the vertical wheel into a horizontal one, as browsers do for scrolling.
      const dx = e.shiftKey && e.deltaX === 0 ? e.deltaY : e.deltaX;
      const dy = e.shiftKey && e.deltaX === 0 ? 0 : e.deltaY;
      setViewTo(panView(cur, -dx, -dy));
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
    // zoomAbout reads only `latest`, so it is stable enough for this listener.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plotEl]);

  // ---- pointer on the plot: scrub, and pan with the middle button ----
  const local = (clientX: number, clientY: number): { x: number; y: number } => {
    const r = plotRef.current?.getBoundingClientRect();
    const sz = latest.current.size;
    return { x: r && r.width > 0 ? ((clientX - r.left) / r.width) * sz.width : clientX, y: r && r.height > 0 ? ((clientY - r.top) / r.height) * sz.height : clientY };
  };
  const onPlotDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    const cur = latest.current.gv;
    if (!cur) return;
    if (e.button === 1) {
      e.preventDefault();
      e.currentTarget.setPointerCapture?.(e.pointerId);
      plotDrag.current = { kind: 'pan', x: e.clientX, y: e.clientY };
      return;
    }
    if (e.button !== 0) return;
    e.currentTarget.focus();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    if (e.shiftKey) {
      // Shift+drag on the empty plot is the marquee; a plain drag still scrubs the playhead.
      const at = local(e.clientX, e.clientY);
      plotDrag.current = { kind: 'marquee', x: at.x, y: at.y };
      setMarquee({ x0: at.x, y0: at.y, x1: at.x, y1: at.y });
      return;
    }
    plotDrag.current = { kind: 'scrub' };
    seek(fromView(cur, local(e.clientX, e.clientY).x, 0).t);
  };
  const onPlotMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = plotDrag.current;
    const cur = latest.current.gv;
    if (!d || !cur) return;
    if (d.kind === 'scrub') return seek(fromView(cur, local(e.clientX, e.clientY).x, 0).t);
    if (d.kind === 'marquee') {
      const at = local(e.clientX, e.clientY);
      return setMarquee({ x0: d.x, y0: d.y, x1: at.x, y1: at.y });
    }
    const sz = latest.current.size;
    const r = plotRef.current?.getBoundingClientRect();
    const sx = r && r.width > 0 ? sz.width / r.width : 1;
    const sy = r && r.height > 0 ? sz.height / r.height : 1;
    setViewTo(panView(cur, (e.clientX - d.x) * sx, (e.clientY - d.y) * sy));
    plotDrag.current = { kind: 'pan', x: e.clientX, y: e.clientY };
  };
  const endMarquee = (select: boolean) => {
    const d = plotDrag.current;
    const m = marqueeRef.current;
    plotDrag.current = null;
    setMarquee(null);
    const { layer: l, prop: p, gv: cur } = latest.current;
    if (!select || !m || !l || !p || !cur || d?.kind !== 'marquee') return;
    const inside = keysInRect(cur, keyPoints(l, p), { x: m.x0, y: m.y0 }, { x: m.x1, y: m.y1 });
    if (inside.length === 0) return;
    // The keys inside are added; keys already selected, here or elsewhere, stay selected.
    const have = new Set(latest.current.keySel.map((k) => k.keyId));
    const added = inside.filter((id) => !have.has(id)).map((keyId): KeyRef => ({ layerId: l.id, prop: p, keyId }));
    editor().selectKeys([...latest.current.keySel, ...added]);
    const total = added.length + latest.current.keySel.filter((k) => k.layerId === l.id && k.prop === p).length;
    editor().announce(`${total} ${total === 1 ? 'key' : 'keys'} selected`);
  };
  const onPlotUp = () => {
    if (plotDrag.current?.kind === 'marquee') return endMarquee(true);
    plotDrag.current = null;
  };
  const onPlotCancel = () => {
    if (plotDrag.current?.kind === 'marquee') return endMarquee(false);
    plotDrag.current = null;
  };

  // The focused plot pans with the arrow keys; `+` and `−` zoom through the editor's global shortcuts.
  const onPlotKey = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape' && plotDrag.current?.kind === 'marquee') {
      e.preventDefault();
      e.stopPropagation();
      return endMarquee(false);
    }
    const cur = latest.current.gv;
    if (!cur || e.target !== e.currentTarget || e.altKey || e.ctrlKey || e.metaKey) return;
    const dir: Record<string, [number, number]> = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };
    const d = dir[e.key];
    if (!d) return;
    e.preventDefault();
    e.stopPropagation();
    const f = e.shiftKey ? 0.5 : 0.1;
    setViewTo(panView(cur, d[0] * f * (cur.width - 2 * cur.inset), d[1] * f * (cur.height - 2 * cur.inset)));
  };

  // ---- key points ----
  const lockedRefusal = (): boolean => refuseLocked(latest.current.doc, latest.current.layer ? [latest.current.layer.id] : []);

  const selectKey = (ref: KeyRef, t: number) => {
    editor().select([ref.layerId]);
    editor().selectKeys([ref]);
    seek(t);
  };
  /** The selected keys of the layer and property on show. */
  const selectedHere = (): KeyRef[] => {
    const { layer: l, prop: p, keySel: sel } = latest.current;
    const seen = new Set<string>();
    // Only keys that exist, each once: a stale or repeated id would make every move refuse.
    return sel.filter((k) => {
      if (!l || k.layerId !== l.id || k.prop !== p || seen.has(k.keyId) || !keyOf(l, k.prop, k.keyId)) return false;
      seen.add(k.keyId);
      return true;
    });
  };
  const toggleKey = (ref: KeyRef) => {
    const have = latest.current.keySel.some((k) => k.keyId === ref.keyId);
    editor().selectKeys(have ? latest.current.keySel.filter((k) => k.keyId !== ref.keyId) : [...latest.current.keySel, ref]);
  };

  const onPointDown = (k: KeyPoint, grab?: { handle: 0 | 1; seg: Segment; ref: KeyRef; flat: boolean }) => (e: ReactPointerEvent<HTMLButtonElement>) => {
    const { layer: l, prop: p, gv: cur, doc: d } = latest.current;
    if (e.button !== 0 || !l || !p || !cur) return;
    e.stopPropagation();
    if (drag.current || hdrag.current) return;
    // A handle that lies on this key (a linear segment) is grabbed with Alt; without it the press drags the key.
    if (e.altKey && grab) return onHandleDown(grab.handle, grab.seg, grab.ref, grab.flat)(e as unknown as ReactPointerEvent<HTMLDivElement>);
    const ref: KeyRef = { layerId: l.id, prop: p, keyId: k.keyId };
    // A locked layer's key is refused before anything else changes: no selection, no playhead move.
    if (lockedRefusal()) return;
    // Shift at the press toggles the key and starts no drag (Shift held after a drag starts is the axis lock).
    if (e.shiftKey) return toggleKey(ref);
    const here = selectedHere();
    const inSelection = here.some((q) => q.keyId === k.keyId);
    if (!inSelection) selectKey(ref, k.t);
    e.currentTarget.setPointerCapture?.(e.pointerId);
    drag.current = { ref, refs: inSelection ? here : [ref], clickAlone: inSelection && here.length > 1, values: new Map(), x0: e.clientX, y0: e.clientY, t0: k.t, v0: k.v, started: false, problem: null, base: d, view: cur, last: null };
  };

  const onPointMove = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    if (!d) return;
    // Undo or redo closes the store's gesture; the store then ignores later previews and a commit, so nothing more is written.
    const sz = latest.current.size;
    const r = plotRef.current?.getBoundingClientRect();
    const sx = r && r.width > 0 ? sz.width / r.width : 1;
    const sy = r && r.height > 0 ? sz.height / r.height : 1;
    let dx = (e.clientX - d.x0) * sx;
    let dy = (e.clientY - d.y0) * sy;
    if (!d.started) {
      if (Math.hypot(dx, dy) < DRAG_PX) return;
      // The document may have changed since the press (an undo, a field edit): start from what it is now.
      const now = project().doc;
      const layerNow = now ? layerOf(now, d.ref.layerId) : undefined;
      const live = layerNow ? d.refs.filter((q) => keyOf(layerNow, q.prop, q.keyId)) : [];
      if (!now || !layerNow || !live.some((q) => q.keyId === d.ref.keyId)) {
        drag.current = null;
        return;
      }
      d.base = now;
      d.refs = live;
      d.clickAlone = false;
      for (const q of live) {
        const kv = keyOf(layerNow, q.prop, q.keyId)?.value;
        if (typeof kv === 'number') d.values.set(q.keyId, kv);
      }
      project().begin(live.length > 1 ? 'Move keys' : 'Move key');
      d.started = true;
    }
    if (e.shiftKey) {
      if (Math.abs(dx) >= Math.abs(dy)) dy = 0;
      else dx = 0;
    }
    const at = fromView(d.view, toView(d.view, d.t0, d.v0).x + dx, toView(d.view, d.t0, d.v0).y + dy);
    // Not limited to 0 here: a move before the start is refused and said, as in the dope sheet.
    const t = snapTick(at.t, latest.current.fps);
    const prop = latest.current.prop!;
    const dv = roundShown(prop, at.v) - d.v0;
    const changes = d.refs.map((q) => ({ ref: q, value: roundShown(prop, (d.values.get(q.keyId) ?? d.v0) + dv) }));
    const problem = keyMoveProblem(d.base, d.refs, t - d.t0) ?? keyValuesProblem(d.base, changes);
    d.problem = problem;
    if (problem) return;
    d.last = { t, v: clampFor(latest.current.layer!, d.ref.prop as LayerProp, roundShown(prop, at.v)) };
    const refs = d.refs;
    project().preview((draft) => {
      moveKeys(refs, t - d.t0)(draft);
      setKeyValues(changes)(draft);
    });
  };

  const finishDrag = (commit: boolean) => {
    const d = drag.current;
    if (!d) return;
    drag.current = null;
    if (!d.started) {
      // A press on a selected point with no drag selects that point alone.
      if (commit && d.clickAlone) selectKey(d.ref, d.t0);
      return;
    }
    const { fps: f, prop: p } = latest.current;
    if (commit && d.last && project().commit()) {
      editor().announce(d.refs.length > 1 ? `${d.refs.length} keys moved` : `Key moved to ${timecode(d.last.t, f)}, ${formatValue(p!, d.last.v)}`);
      // The last position that was refused is reported, never dropped silently (TIME-02 AC3).
      if (d.problem) toast({ tone: 'warning', title: d.problem });
    } else {
      project().cancel();
      if (commit && d.problem) toast({ tone: 'warning', title: d.problem });
    }
  };

  /** A nudge by keyboard: the focused key, or the whole selection when it is part of one; steps within 1.5 s merge into one undo entry. */
  const nudge = (ref: KeyRef, change: { frames?: number; value?: number }) => {
    const { doc: d, fps: f } = latest.current;
    if (refuseLocked(d, [ref.layerId])) return;
    const here = selectedHere();
    const refs = here.length > 1 && here.some((q) => q.keyId === ref.keyId) ? here : [ref];
    const label = refs.length > 1 ? 'Move keys' : 'Move key';
    const mergeKey = `gkey:${refs.map((q) => q.keyId).join(',')}`;
    if (change.frames !== undefined) {
      const delta = Math.round(change.frames * (TIMEBASE / f));
      const problem = keyMoveProblem(d, refs, delta);
      if (problem) return say(problem);
      if (project().apply(label, moveKeys(refs, delta), { mergeKey }) && refs.length > 1) editor().announce(`${refs.length} keys moved`);
    } else if (change.value !== undefined) {
      const layerNow = layerOf(d, ref.layerId);
      const changes = refs.flatMap((q) => {
        const kv = layerNow ? keyOf(layerNow, q.prop, q.keyId)?.value : undefined;
        return typeof kv === 'number' ? [{ ref: q, value: roundShown(latest.current.prop!, kv + change.value!) }] : [];
      });
      if (changes.length === 0) return;
      const problem = keyValuesProblem(d, changes);
      if (problem) return say(problem);
      if (project().apply(label, setKeyValues(changes), { mergeKey }) && refs.length > 1) editor().announce(`${refs.length} keys moved`);
    }
  };

  const onPointKey = (k: KeyPoint) => (e: ReactKeyboardEvent<HTMLButtonElement>) => {
    const { layer: l, prop: p } = latest.current;
    if (!l || !p) return;
    if (e.key === 'Escape' && drag.current) {
      // Cancels the drag; the key is ours, so Escape does not also clear the selection.
      e.preventDefault();
      e.stopPropagation();
      return finishDrag(false);
    }
    if (drag.current || e.ctrlKey || e.metaKey) return;
    const ref: KeyRef = { layerId: l.id, prop: p, keyId: k.keyId };
    if (e.altKey && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
      e.preventDefault();
      e.stopPropagation();
      return nudge(ref, { frames: (e.key === 'ArrowLeft' ? -1 : 1) * (e.shiftKey ? latest.current.fps : 1) });
    }
    if (!e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
      // Up and Down are ours on a point (the canvas nudge only acts on the canvas, but nothing else should see them).
      e.preventDefault();
      e.stopPropagation();
      return nudge(ref, { value: (e.key === 'ArrowUp' ? 1 : -1) * stepFor(p, e.shiftKey) });
    }
  };

  // ---- the handles of the selected key's segment (DEV-189) ----
  const onHandleDown = (handle: 0 | 1, seg: Segment, ref: KeyRef, flat: boolean) => (e: ReactPointerEvent<HTMLDivElement>) => {
    const { gv: cur } = latest.current;
    const bz = bezierOf(seg.ease);
    if (e.button !== 0 || !bz || !cur || drag.current || hdrag.current) return;
    e.preventDefault();
    e.stopPropagation();
    if (lockedRefusal()) return;
    e.currentTarget.focus();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    project().begin('Change easing');
    hdrag.current = { ref, seg, handle, start: bz, last: bz, flat, y0: e.clientY, view: cur, said: false };
  };
  const onHandleMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = hdrag.current;
    if (!d) return;
    const at = local(e.clientX, e.clientY);
    const p = fromView(d.view, at.x, at.y);
    const next = dragHandle(d.seg, d.start, d.handle, p.t, p.v, d.flat);
    if (d.flat && !d.said && Math.abs(e.clientY - d.y0) >= DRAG_PX) {
      d.said = true;
      setHint(FLAT_MESSAGE);
    }
    d.last = next;
    project().preview(setKeyEase([d.ref], { bezier: next }));
  };
  const finishHandle = (commit: boolean) => {
    const d = hdrag.current;
    if (!d) return;
    hdrag.current = null;
    setHint('');
    // Released where it started: nothing changed, so nothing is recorded (a named ease stays named).
    const moved = d.last.some((v, i) => v !== d.start[i]);
    if (commit && moved && project().commit()) editor().announce(`Easing set to ${readoutOf({ bezier: d.last })}`);
    else project().cancel();
  };
  const onHandleKey = (handle: 0 | 1, seg: Segment, ref: KeyRef, flat: boolean) => (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      if (hdrag.current) return finishHandle(false);
      // Idle: back to the key the handles belong to, and the selection stays.
      plotRef.current?.querySelector<HTMLElement>(`[data-key="${ref.keyId}"]`)?.focus();
      return;
    }
    const dir = HANDLE_ARROWS[e.key];
    const bz = bezierOf(seg.ease);
    if (!dir || !bz || hdrag.current || e.altKey || e.ctrlKey || e.metaKey) return;
    // Left and Right step the playhead elsewhere; on a handle they are ours.
    e.preventDefault();
    e.stopPropagation();
    if (lockedRefusal()) return;
    if (flat && dir[1] !== 0) return setHint(FLAT_MESSAGE);
    const step = e.shiftKey ? 0.1 : 0.01;
    const next = moveHandle(bz, handle, dir[0] * step, dir[1] * step);
    if (next.every((v, i) => v === bz[i])) return;
    setHint('');
    setEaseFor([ref], { bezier: next }, 'Change easing', `ease:${ref.keyId}`);
  };

  // ---- the selected key and its fields ----
  const hereKeys = keySel.filter((k) => layer && prop && k.layerId === layer.id && k.prop === prop);
  const elseCount = keySel.length - hereKeys.length;
  const only = hereKeys.length === 1 ? hereKeys[0]! : null;
  const selKey = layer && prop && only ? keyOf(layer, prop, only.keyId) : undefined;
  const selPoint = selKey && typeof selKey.value === 'number' ? { t: selKey.t, v: selKey.value, id: selKey.id } : null;
  // Handles show for exactly one selected key that has a later key and an ease other than Hold.
  const seg = layer && prop && only ? segmentAfter(layer, prop, only.keyId) : null;
  const handlePair = seg ? handlesOf(seg) : null;
  const handleKey = seg && handlePair ? seg.a.keyId : '';
  // A handle drag ends without a record when its handles go away (the selection or the ease changes under it).
  useEffect(() => {
    setHint('');
    if (hdrag.current && hdrag.current.ref.keyId !== handleKey) {
      hdrag.current = null;
      project().cancel();
    }
  }, [handleKey]);
  const [timeText, setTimeText] = useState('');
  const [valueText, setValueText] = useState('');
  const fieldKey = selPoint && prop ? `${selPoint.id}|${selPoint.t}|${selPoint.v}|${prop}` : '';
  const [fieldFor, setFieldFor] = useState('');
  if (fieldFor !== fieldKey) {
    setFieldFor(fieldKey);
    setTimeText(selPoint ? timecode(selPoint.t, fps) : '');
    setValueText(selPoint && prop ? String(shownNumber(prop, selPoint.v)) : '');
    setMsg('');
  }

  const commitTime = () => {
    if (!selPoint || !layer || !prop) return;
    const t = parseTimecode(timeText, fps);
    if (t === null) return setMsg('Enter a time such as 00:00:01:10 or 1.5.');
    const ref: KeyRef = { layerId: layer.id, prop, keyId: selPoint.id };
    if (refuseLocked(doc, [layer.id])) return;
    const delta = snapTick(t, fps) - selPoint.t;
    if (delta === 0) {
      setTimeText(timecode(selPoint.t, fps));
      return setMsg('');
    }
    const problem = keyMoveProblem(doc, [ref], delta);
    if (problem) return setMsg(problem);
    setMsg('');
    if (project().apply('Move key', moveKeys([ref], delta))) editor().announce(`Key moved to ${timecode(snapTick(t, fps), fps)}`);
  };
  const commitValue = () => {
    if (!selPoint || !layer || !prop) return;
    const v = parseShown(prop, valueText);
    if (v === null) return setMsg('Enter a number.');
    const ref: KeyRef = { layerId: layer.id, prop, keyId: selPoint.id };
    if (refuseLocked(doc, [layer.id])) return;
    const change = { ref, value: roundShown(prop, v) };
    const problem = keyValuesProblem(doc, [change]);
    if (problem) return setMsg(problem);
    setMsg('');
    const stored = clampFor(layer, prop, change.value);
    // A value that clamps to the current one changes nothing; the field then shows the value the key has.
    if (stored === selPoint.v) setValueText(String(shownNumber(prop, selPoint.v)));
    if (project().apply('Change key value', setKeyValues([change]))) {
      editor().announce(`Key value set to ${formatValue(prop, stored)}`);
    }
  };

  // ---- render ----
  const lockedLayer = layer ? isLocked(doc, layer.id) : false;
  const centered = 'flex min-h-0 flex-1 items-center justify-center px-16 text-center text-label text-fg-3';
  let body: React.ReactNode;
  if (!layer) body = <p role="status" className={centered}>Select one layer to see its curves.</p>;
  else if (!prop || !gv) body = <p role="status" className={centered}>{Object.keys(layer.anim).length > 0 ? 'This layer’s keys are on its parts. Use the dope sheet.' : `No keyframes on “${layer.name}”. Add one with the keyframe button${keyHint('keyframe.add') ? ` (${keyHint('keyframe.add')})` : ''}.`}</p>;
  else if (size.width < MIN_PLOT_WIDTH) body = <p role="status" className={centered}>Make the window wider to see the graph.</p>;
  else body = renderPlot();

  function renderPlot(): React.ReactNode {
    const l = layer!;
    const p = prop!;
    const g = gv!;
    const disp = PROP_DISPLAY[p];
    const curve = sampleCurve(l, p, fromView(g, 0, 0).t, fromView(g, g.width, 0).t, stepsFor(g));
    const pts = keyPoints(l, p);
    const lim = limitsOf(l, p);
    const vTicks = niceTicks(g.v0 * disp.factor, g.v1 * disp.factor, 5).map((s) => s / disp.factor);
    const tTicks = niceTicks(g.t0 / TIMEBASE, g.t1 / TIMEBASE, 6).map((s) => s * TIMEBASE);
    const clip = (n: number, hi: number) => Math.min(hi, Math.max(0, n));
    const t0 = fromView(g, 0, 0).t;
    const t1 = fromView(g, g.width, 0).t;
    // A handle within 6 px of a key (a linear segment puts both on its keys) goes under the key: a press drags the key,
    // and Alt+press grabs the handle.
    const lie = (i: 0 | 1): boolean => {
      if (!seg || !handlePair) return false;
      const a = toView(g, handlePair[i].t, handlePair[i].v);
      const b = toView(g, i === 0 ? seg.a.t : seg.b.t, i === 0 ? seg.a.v : seg.b.v);
      return Math.hypot(a.x - b.x, a.y - b.y) < 6;
    };
    const coincident: [boolean, boolean] = [lie(0), lie(1)];
    const grabFor = (k: KeyPoint) => {
      if (!seg || !only || !handlePair) return undefined;
      const handle: 0 | 1 | null = k.keyId === seg.a.keyId && coincident[0] ? 0 : k.keyId === seg.b.keyId && coincident[1] ? 1 : null;
      return handle === null ? undefined : { handle, seg, ref: only, flat: isFlatSegment(seg, g) };
    };
    const dimmed = keyed
      .filter((o) => o !== p && !hidden.includes(o))
      .map((o) => {
        const dv = dimmedView(l, o, g);
        const pts = sampleCurve(l, o, t0, t1, stepsFor(g));
        const end = pts.length ? toView(dv, pts[pts.length - 1]!.t, pts[pts.length - 1]!.v).y : 0;
        return { prop: o, d: curvePath(dv, pts), y: end };
      });
    // Labels sit at the curves' right ends; one that would touch the one above it moves down.
    let lastY = -Infinity;
    const labels = [...dimmed]
      .sort((a, b) => a.y - b.y)
      .map((o) => {
        const y = Math.max(o.y, lastY + 12);
        lastY = y;
        return { prop: o.prop, y };
      });
    return (
      <div
        ref={plotRefCallback}
        role="group"
        tabIndex={0}
        aria-label={`Value graph, ${disp.label} of “${l.name}”. Arrow keys pan, plus and minus zoom. Shift and drag selects keys.`}
        data-testid="value-graph-plot"
        className="relative min-w-0 flex-1 touch-none overflow-hidden bg-app outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent"
        onPointerDown={onPlotDown}
        onPointerMove={onPlotMove}
        onPointerUp={onPlotUp}
        onPointerCancel={onPlotCancel}
        onKeyDown={onPlotKey}
      >
        <svg viewBox={`0 0 ${g.width} ${g.height}`} preserveAspectRatio="none" aria-hidden="true" className="absolute inset-0 h-full w-full">
          {vTicks.map((v) => {
            const y = toView(g, v, v).y;
            return <path key={`v${v}`} d={`M 0 ${y} H ${g.width}`} className="stroke-line-subtle forced-colors:stroke-[GrayText]" fill="none" strokeWidth={1} vectorEffect="non-scaling-stroke" />;
          })}
          {tTicks.map((t) => {
            const x = toView(g, t, g.v0).x;
            return <path key={`t${t}`} d={`M ${x} 0 V ${g.height}`} className="stroke-line-subtle forced-colors:stroke-[GrayText]" fill="none" strokeWidth={1} vectorEffect="non-scaling-stroke" />;
          })}
          {lim
            ? [lim.lo, lim.hi].map((v) => {
                if (v < g.v0 || v > g.v1) return null;
                const y = toView(g, g.t0, v).y;
                return <path key={`l${v}`} data-limit={v} d={`M 0 ${y} H ${g.width}`} className="stroke-fg-3 forced-colors:stroke-[GrayText]" strokeDasharray="4 3" fill="none" strokeWidth={1} vectorEffect="non-scaling-stroke" />;
              })
            : null}
          {dimmed.map((o) => (
            <path key={`d${o.prop}`} data-testid="dim-curve" data-prop={o.prop} d={o.d} className="stroke-fg-3 forced-colors:stroke-[GrayText]" opacity={0.4} fill="none" strokeWidth={1} vectorEffect="non-scaling-stroke" />
          ))}
          {seg && handlePair
            ? ([0, 1] as const).map((i) => {
                const from = toView(g, i === 0 ? seg.a.t : seg.b.t, i === 0 ? seg.a.v : seg.b.v);
                const to = toView(g, handlePair[i].t, handlePair[i].v);
                return <path key={`hl${i}`} data-testid="handle-line" d={`M ${from.x} ${from.y} L ${to.x} ${to.y}`} className="stroke-fg-3 forced-colors:stroke-[GrayText]" opacity={0.5} fill="none" strokeWidth={1} vectorEffect="non-scaling-stroke" />;
              })
            : null}
          <path data-testid="value-curve" d={curvePath(g, curve)} className="stroke-accent-text forced-colors:stroke-[CanvasText]" fill="none" strokeWidth={2} vectorEffect="non-scaling-stroke" />
        </svg>
        {vTicks.map((v) => (
          <span key={`vl${v}`} className="pointer-events-none absolute left-4 -translate-y-1/2 text-[10px] tabular-nums text-fg-3" style={{ top: toView(g, v, v).y }}>
            {trim3(v * disp.factor)}
          </span>
        ))}
        {tTicks.map((t) => (
          <span key={`tl${t}`} className="pointer-events-none absolute top-2 -translate-x-1/2 text-[10px] tabular-nums text-fg-3" style={{ left: toView(g, t, g.v0).x }}>
            {trim3(t / TIMEBASE)} s
          </span>
        ))}
        {lim
          ? [
              ['min', lim.lo],
              ['max', lim.hi],
            ].map(([word, v]) => {
              const n = v as number;
              if (n < g.v0 || n > g.v1) return null;
              return (
                <span key={`ll${word}`} className={cx('pointer-events-none absolute -translate-y-full text-[10px] text-fg-3', dimmed.length > 0 ? 'right-[100px]' : 'right-4')} style={{ top: toView(g, g.t0, n).y }}>
                  {`${word} ${trim3(n * disp.factor)} ${disp.unit}`}
                </span>
              );
            })
          : null}
        {labels.map((o) => (
          <span key={`dl${o.prop}`} data-testid="dim-label" className="pointer-events-none absolute right-4 max-w-[90px] -translate-y-1/2 truncate text-[10px] text-fg-3" style={{ top: Math.min(g.height - 6, Math.max(6, o.y)) }} aria-hidden="true">
            {PROP_DISPLAY[o.prop].label}
          </span>
        ))}
        {marquee ? <div data-testid="marquee" aria-hidden="true" className="pointer-events-none absolute border border-dashed border-accent bg-accent/10 forced-colors:border-[Highlight]" style={{ left: Math.min(marquee.x0, marquee.x1), top: Math.min(marquee.y0, marquee.y1), width: Math.abs(marquee.x1 - marquee.x0), height: Math.abs(marquee.y1 - marquee.y0) }} /> : null}
        <PlayheadLine g={g} fps={fps} />
        {pts.map((k) => {
          const pos = toView(g, k.t, k.v);
          const inView = pos.x >= 0 && pos.x <= g.width && pos.y >= 0 && pos.y <= g.height;
          const selected = hereKeys.some((q) => q.keyId === k.keyId);
          const ease = keyOf(l, p, k.keyId)?.ease;
          const name = `${disp.label} key at ${timecode(k.t, fps)}, ${formatValue(p, clampFor(l, p, k.v))}${ease === 'hold' ? ', hold' : ''}${lockedLayer ? ', locked' : ''}`;
          return (
            <button
              key={k.keyId}
              type="button"
              data-key={k.keyId}
              aria-label={name}
              aria-pressed={selected}
              aria-roledescription="curve key"
              onPointerDown={onPointDown(k, grabFor(k))}
              onPointerMove={(e) => (hdrag.current ? onHandleMove(e as unknown as ReactPointerEvent<HTMLDivElement>) : onPointMove(e))}
              onPointerUp={() => (hdrag.current ? finishHandle(true) : finishDrag(true))}
              onPointerCancel={() => (hdrag.current ? finishHandle(false) : finishDrag(false))}
              onLostPointerCapture={() => (hdrag.current ? finishHandle(false) : finishDrag(false))}
              onKeyDown={onPointKey(k)}
              onClick={(e) => {
                // A mouse press already selected the key in onPointerDown; this is the keyboard's Enter or Space.
                if (e.detail > 0) return;
                if (lockedRefusal()) return;
                const ref: KeyRef = { layerId: l.id, prop: p, keyId: k.keyId };
                // Shift+Space or Shift+Enter toggles the point in the selection; Space or Enter selects it alone.
                if (e.shiftKey) return toggleKey(ref);
                selectKey(ref, k.t);
              }}
              onFocus={() => {
                // A key outside the view cannot be seen: focusing it brings it in.
                const cur = latest.current.gv;
                if (cur && !inView) setViewTo(panView(cur, g.width / 2 - pos.x, g.height / 2 - pos.y));
              }}
              style={{ left: clip(pos.x, g.width) - HIT / 2, top: clip(pos.y, g.height) - HIT / 2, width: HIT, height: HIT, zIndex: selected ? 3 : 2 }}
              className={cx('absolute flex touch-none items-center justify-center rounded-full', lockedLayer ? 'cursor-not-allowed' : 'cursor-grab', !inView && 'pointer-events-none opacity-0 focus:pointer-events-auto focus:opacity-100')}
            >
              <span
                className={cx(
                  'block h-9 w-9 rotate-45 border',
                  selected ? 'border-2 border-fg bg-warning outline outline-2 outline-offset-2 outline-fg forced-colors:bg-[Highlight]' : 'border-[var(--color-warning-text)] bg-[color-mix(in_srgb,var(--color-warning)_60%,var(--color-panel))] forced-colors:bg-[CanvasText]',
                )}
              />
            </button>
          );
        })}
        {seg && handlePair && only
          ? ([0, 1] as const).map((i) => {
              const bz = bezierOf(seg.ease)!;
              const hp = handlePair[i];
              const hpos = toView(g, hp.t, hp.v);
              const hin = hpos.x >= 0 && hpos.x <= g.width && hpos.y >= 0 && hpos.y <= g.height;
              const flat = isFlatSegment(seg, g);
              return (
                <div
                  key={`h${i}`}
                  role="slider"
                  tabIndex={0}
                  data-handle={i}
                  aria-label={`Curve handle ${i + 1}`}
                  aria-roledescription="curve handle"
                  aria-valuemin={0}
                  aria-valuemax={1}
                  aria-valuenow={bz[i * 2]}
                  aria-valuetext={handleText(bz[i * 2]!, bz[i * 2 + 1]!)}
                  aria-disabled={lockedLayer || undefined}
                  onPointerDown={onHandleDown(i, seg, only, flat)}
                  onPointerMove={onHandleMove}
                  onPointerUp={() => finishHandle(true)}
                  onPointerCancel={() => finishHandle(false)}
                  onLostPointerCapture={() => finishHandle(false)}
                  onKeyDown={onHandleKey(i, seg, only, flat)}
                  onFocus={() => {
                    const cur = latest.current.gv;
                    if (cur && !hin) setViewTo(panView(cur, g.width / 2 - hpos.x, g.height / 2 - hpos.y));
                  }}
                  style={{ left: clip(hpos.x, g.width) - HIT / 2, top: clip(hpos.y, g.height) - HIT / 2, width: HIT, height: HIT, zIndex: coincident[i] ? 1 : 4 }}
                  className={cx('absolute flex touch-none items-center justify-center rounded-full', lockedLayer ? 'cursor-not-allowed opacity-[var(--disabled-opacity)]' : 'cursor-grab', !hin && 'pointer-events-none opacity-0 focus:pointer-events-auto focus:opacity-100')}
                >
                  <span className="block h-9 w-9 rounded-full bg-teal forced-colors:bg-[Highlight]" />
                </div>
              );
            })
          : null}
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1" data-testid="value-graph">
      <div className="flex shrink-0 flex-col gap-8 overflow-y-auto border-r border-line-subtle bg-panel p-8" style={{ width: 200 }}>
        <p id="vg-props" className="text-[11px] font-semibold uppercase text-fg-3">
          Properties
        </p>
        <span id="vg-always" className="sr-only">
          The property on show is always drawn.
        </span>
        <div role="group" aria-labelledby="vg-props" className="flex flex-col gap-2">
          {keyed.map((p) => {
            const count = layer ? keyPoints(layer, p).length : 0;
            const picked = layer ? keySel.filter((k) => k.layerId === layer.id && k.prop === p).length : 0;
            return (
              <div key={p} className="flex items-center gap-2">
                <label className="flex h-24 w-24 shrink-0 items-center justify-center">
                  <input
                    type="checkbox"
                    aria-label={`Show ${PROP_DISPLAY[p].label} curve`}
                    aria-describedby={p === prop ? 'vg-always' : undefined}
                    title={p === prop ? 'The property on show is always drawn' : `Show or hide the ${PROP_DISPLAY[p].label} curve`}
                    checked={p === prop || !hidden.includes(p)}
                    disabled={p === prop}
                    onChange={() => editor().toggleGraphProp(p)}
                    className="h-14 w-14 accent-[var(--color-accent)]"
                  />
                </label>
                <button
                  type="button"
                  aria-pressed={p === prop}
                  onClick={() => setChosen(p)}
                  className={cx('flex h-24 min-w-0 flex-1 shrink-0 items-center gap-6 rounded-md px-6 text-left text-label hover:bg-raised', p === prop ? 'font-semibold text-fg' : 'text-fg-2')}
                >
                  <span aria-hidden="true" className="w-8 text-[9px]">
                    {p === prop ? '●' : '○'}
                  </span>
                  <span className="min-w-0 flex-1 truncate" title={PROP_DISPLAY[p].label}>
                    {PROP_DISPLAY[p].label}
                  </span>
                  <span className="text-[11px] tabular-nums text-fg-3">{`${count} ${count === 1 ? 'key' : 'keys'}${picked > 0 ? `, ${picked} selected` : ''}`}</span>
                </button>
              </div>
            );
          })}
        </div>
        {layer && prop ? (
          <button
            type="button"
            className="h-24 shrink-0 whitespace-nowrap rounded-md border border-line px-8 text-label text-fg-2 hover:bg-raised"
            onClick={() => {
              const all = keyPoints(layer, prop).map((k): KeyRef => ({ layerId: layer.id, prop, keyId: k.keyId }));
              editor().selectKeys(all);
              editor().announce(`${all.length} ${all.length === 1 ? 'key' : 'keys'} selected`);
            }}
          >
            Select all keys
          </button>
        ) : null}
        {layer && prop ? (
          <div role="group" aria-labelledby="vg-sel" className="flex flex-col gap-4 border-t border-line-subtle pt-8">
            <p id="vg-sel" className="text-[11px] font-semibold uppercase text-fg-3">
              Selected key
            </p>
            {selPoint ? (
              <p className="text-[11px] text-fg-3">
                {seg ? `Curve ${readoutOf(seg.ease)}. ` : 'No later key, so no curve yet. '}Edit in the Inspector.
              </p>
            ) : (
              <p className="text-[11px] text-fg-3">{hereKeys.length > 1 ? `${hereKeys.length} keys selected on this property.` : 'No key selected.'}</p>
            )}
            {elseCount > 0 ? <p className="text-[11px] text-fg-3">{`${elseCount} selected on other properties; those do not move.`}</p> : null}
            <label className="flex items-center justify-between gap-6 text-[11px] text-fg-3">
              Time
              <input
                aria-label="Key time"
                aria-invalid={msg ? true : undefined}
                aria-describedby={msg ? 'vg-msg' : undefined}
                value={selPoint ? timeText : ''}
                disabled={!selPoint}
                readOnly={!selPoint}
                onChange={(e) => setTimeText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') commitTime();
                }}
                className="h-24 w-[110px] rounded-md border border-line bg-app px-6 text-right text-label tabular-nums text-fg disabled:opacity-[var(--disabled-opacity)]"
              />
            </label>
            <label className="flex items-center justify-between gap-6 text-[11px] text-fg-3">
              Value
              <span className="flex items-center gap-3">
                <input
                  aria-label={selPoint ? `Key value, ${PROP_DISPLAY[prop].unit}` : 'Key value'}
                  aria-invalid={msg ? true : undefined}
                  aria-describedby={msg ? 'vg-msg' : undefined}
                  value={selPoint ? valueText : ''}
                  disabled={!selPoint}
                  readOnly={!selPoint}
                  onChange={(e) => setValueText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') commitValue();
                  }}
                  className="h-24 w-[78px] rounded-md border border-line bg-app px-6 text-right text-label tabular-nums text-fg disabled:opacity-[var(--disabled-opacity)]"
                />
                <span className="w-16 text-left">{PROP_DISPLAY[prop].unit}</span>
              </span>
            </label>
            {hint ? (
              <p id="vg-hint" role="alert" className="text-[11px] text-error-text">
                {hint}
              </p>
            ) : null}
            {msg ? (
              <p id="vg-msg" role="alert" className="text-[11px] text-error-text">
                {msg}
              </p>
            ) : null}
          </div>
        ) : null}
      </div>
      {body}
    </div>
  );
}

/** The playhead line. Its own component, so playback re-renders only it. */
function PlayheadLine({ g, fps }: { g: GraphView; fps: number }) {
  const playhead = useEditorStore((s) => s.playhead);
  const x = toView(g, playhead, g.v0).x;
  if (x < 0 || x > g.width) return null;
  return (
    <div className="pointer-events-none absolute bottom-0 top-0 z-[1] w-px bg-error forced-colors:bg-[Highlight]" style={{ left: x }} data-testid="graph-playhead" aria-hidden="true">
      <span className="absolute left-3 top-14 whitespace-nowrap text-[10px] tabular-nums text-error-text">{timecode(playhead, fps)}</span>
    </div>
  );
}
