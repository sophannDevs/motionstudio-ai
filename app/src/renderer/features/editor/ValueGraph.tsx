// The value graph (ANIM-11, DEV-188; DD-30; P12_DEV188_UI_PROPOSAL): one keyed property of the selected layer as a
// curve over time, with a point per key. The timeline's Curves view. The curve is the evaluator's own value
// (`sampleCurve`), so it is what plays. A pointer drag of a point is one undo step "Move key" (time and value
// together); the arrow keys and the Time and Value fields are the non-drag ways to do the same (WCAG 2.5.7).
import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react';
import { clampFor, isLocked, keyMoveProblem, keyValuesProblem, moveKeys, propsFor, setKeyValues, type KeyRef } from '../../../shared/commands';
import type { LayerProp } from '../../../shared/evaluator';
import { TIMEBASE, type Layer, type ProjectDocument } from '../../../shared/schema';
import { parseTimecode, snapTick, timecode } from '../../../shared/time';
import { useKeyLabel } from '../../shortcuts';
import { cx } from '../../ui/cx';
import { useProjectStore } from '../../state/projectStore';
import { toast } from '../../state/toastStore';
import { refuseLocked } from './editorActions';
import { useEditorStore } from './editorStore';
import { seek } from './timelineActions';
import { graphBus } from './valueGraphBus';
import {
  curvePath,
  fitView,
  fromView,
  keyPoints,
  panView,
  sampleCurve,
  stepsFor,
  toView,
  zoomView,
  type GraphView,
  type KeyPoint,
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
type PlotDrag = { kind: 'scrub' } | { kind: 'pan'; x: number; y: number };
interface KeyDrag {
  ref: KeyRef;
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
  const plotDrag = useRef<PlotDrag | null>(null);
  const [msg, setMsg] = useState('');
  // Handlers read the latest values: a drag outlives the render that started it.
  const latest = useRef({ doc, layer, prop, gv, fps, size, keySel });
  latest.current = { doc, layer, prop, gv, fps, size, keySel };

  const endDrag = (): void => {
    if (drag.current) {
      drag.current = null;
      project().cancel();
    }
  };
  // A drag ends without a record when the layer or property changes or the graph goes away.
  useEffect(() => endDrag, []);
  useEffect(() => {
    endDrag();
    setMsg('');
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
    plotDrag.current = { kind: 'scrub' };
    seek(fromView(cur, local(e.clientX, e.clientY).x, 0).t);
  };
  const onPlotMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = plotDrag.current;
    const cur = latest.current.gv;
    if (!d || !cur) return;
    if (d.kind === 'scrub') return seek(fromView(cur, local(e.clientX, e.clientY).x, 0).t);
    const sz = latest.current.size;
    const r = plotRef.current?.getBoundingClientRect();
    const sx = r && r.width > 0 ? sz.width / r.width : 1;
    const sy = r && r.height > 0 ? sz.height / r.height : 1;
    setViewTo(panView(cur, (e.clientX - d.x) * sx, (e.clientY - d.y) * sy));
    plotDrag.current = { kind: 'pan', x: e.clientX, y: e.clientY };
  };
  const onPlotUp = () => {
    plotDrag.current = null;
  };

  // The focused plot pans with the arrow keys; `+` and `−` zoom through the editor's global shortcuts.
  const onPlotKey = (e: ReactKeyboardEvent<HTMLDivElement>) => {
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

  const onPointDown = (k: KeyPoint) => (e: ReactPointerEvent<HTMLButtonElement>) => {
    const { layer: l, prop: p, gv: cur, doc: d } = latest.current;
    if (e.button !== 0 || !l || !p || !cur) return;
    e.stopPropagation();
    const ref: KeyRef = { layerId: l.id, prop: p, keyId: k.keyId };
    // A locked layer's key is refused before anything else changes: no selection, no playhead move.
    if (lockedRefusal()) return;
    selectKey(ref, k.t);
    e.currentTarget.setPointerCapture?.(e.pointerId);
    drag.current = { ref, x0: e.clientX, y0: e.clientY, t0: k.t, v0: k.v, started: false, problem: null, base: d, view: cur, last: null };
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
      if (!now || !keyOf(layerOf(now, d.ref.layerId)!, d.ref.prop, d.ref.keyId)) {
        drag.current = null;
        return;
      }
      d.base = now;
      project().begin('Move key');
      d.started = true;
    }
    if (e.shiftKey) {
      if (Math.abs(dx) >= Math.abs(dy)) dy = 0;
      else dx = 0;
    }
    const at = fromView(d.view, toView(d.view, d.t0, d.v0).x + dx, toView(d.view, d.t0, d.v0).y + dy);
    // Not limited to 0 here: a move before the start is refused and said, as in the dope sheet.
    const t = snapTick(at.t, latest.current.fps);
    const v = roundShown(latest.current.prop!, at.v);
    const change = { ref: d.ref, value: v };
    const problem = keyMoveProblem(d.base, [d.ref], t - d.t0) ?? keyValuesProblem(d.base, [change]);
    d.problem = problem;
    if (problem) return;
    d.last = { t, v: clampFor(latest.current.layer!, d.ref.prop as LayerProp, v) };
    project().preview((draft) => {
      moveKeys([d.ref], t - d.t0)(draft);
      setKeyValues([change])(draft);
    });
  };

  const finishDrag = (commit: boolean) => {
    const d = drag.current;
    if (!d) return;
    drag.current = null;
    if (!d.started) return;
    const { fps: f, prop: p } = latest.current;
    if (commit && d.last && project().commit()) {
      editor().announce(`Key moved to ${timecode(d.last.t, f)}, ${formatValue(p!, d.last.v)}`);
      // The last position that was refused is reported, never dropped silently (TIME-02 AC3).
      if (d.problem) toast({ tone: 'warning', title: d.problem });
    } else {
      project().cancel();
      if (commit && d.problem) toast({ tone: 'warning', title: d.problem });
    }
  };

  /** A nudge by keyboard: one key, merged with the next steps within 1.5 s into one undo entry. */
  const nudge = (ref: KeyRef, change: { frames?: number; value?: number }) => {
    const { doc: d, fps: f } = latest.current;
    if (refuseLocked(d, [ref.layerId])) return;
    const k = keyOf(layerOf(d, ref.layerId)!, ref.prop, ref.keyId);
    if (!k || typeof k.value !== 'number') return;
    const mergeKey = `gkey:${ref.keyId}`;
    if (change.frames !== undefined) {
      const delta = Math.round(change.frames * (TIMEBASE / f));
      const problem = keyMoveProblem(d, [ref], delta);
      if (problem) return say(problem);
      project().apply('Move key', moveKeys([ref], delta), { mergeKey });
    } else if (change.value !== undefined) {
      const c = { ref, value: roundShown(latest.current.prop!, k.value + change.value) };
      const problem = keyValuesProblem(d, [c]);
      if (problem) return say(problem);
      project().apply('Move key', setKeyValues([c]), { mergeKey });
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

  // ---- the selected key and its fields ----
  const only = keySel.length === 1 ? keySel[0]! : null;
  const selKey = layer && prop && only && only.layerId === layer.id && only.prop === prop ? keyOf(layer, prop, only.keyId) : undefined;
  const selPoint = selKey && typeof selKey.value === 'number' ? { t: selKey.t, v: selKey.value, id: selKey.id } : null;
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
    return (
      <div
        ref={plotRefCallback}
        role="group"
        tabIndex={0}
        aria-label={`Value graph, ${disp.label} of “${l.name}”. Arrow keys pan, plus and minus zoom.`}
        data-testid="value-graph-plot"
        className="relative min-w-0 flex-1 touch-none overflow-hidden bg-app outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent"
        onPointerDown={onPlotDown}
        onPointerMove={onPlotMove}
        onPointerUp={onPlotUp}
        onPointerCancel={onPlotUp}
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
                <span key={`ll${word}`} className="pointer-events-none absolute right-4 -translate-y-full text-[10px] text-fg-3" style={{ top: toView(g, g.t0, n).y }}>
                  {`${word} ${trim3(n * disp.factor)} ${disp.unit}`}
                </span>
              );
            })
          : null}
        <PlayheadLine g={g} fps={fps} />
        {pts.map((k) => {
          const pos = toView(g, k.t, k.v);
          const inView = pos.x >= 0 && pos.x <= g.width && pos.y >= 0 && pos.y <= g.height;
          const selected = selPoint?.id === k.keyId;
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
              onPointerDown={onPointDown(k)}
              onPointerMove={onPointMove}
              onPointerUp={() => finishDrag(true)}
              onPointerCancel={() => finishDrag(false)}
              onLostPointerCapture={() => finishDrag(false)}
              onKeyDown={onPointKey(k)}
              onClick={(e) => {
                // A mouse press already selected the key in onPointerDown; this is the keyboard's Enter or Space.
                if (e.detail > 0) return;
                if (lockedRefusal()) return;
                selectKey({ layerId: l.id, prop: p, keyId: k.keyId }, k.t);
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
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1" data-testid="value-graph">
      <div className="flex shrink-0 flex-col gap-8 overflow-y-auto border-r border-line-subtle bg-panel p-8" style={{ width: 200 }}>
        <p id="vg-props" className="text-[11px] font-semibold uppercase text-fg-3">
          Properties
        </p>
        <div role="group" aria-labelledby="vg-props" className="flex flex-col gap-2">
          {keyed.map((p) => (
            <button
              key={p}
              type="button"
              aria-pressed={p === prop}
              onClick={() => setChosen(p)}
              className={cx('flex h-24 shrink-0 items-center gap-6 rounded-md px-6 text-left text-label hover:bg-raised', p === prop ? 'font-semibold text-fg' : 'text-fg-2')}
            >
              <span aria-hidden="true" className="w-8 text-[9px]">
                {p === prop ? '●' : '○'}
              </span>
              <span className="min-w-0 flex-1 truncate" title={PROP_DISPLAY[p].label}>
                {PROP_DISPLAY[p].label}
              </span>
              <span className="text-[11px] tabular-nums text-fg-3">{layer ? `${keyPoints(layer, p).length} ${keyPoints(layer, p).length === 1 ? 'key' : 'keys'}` : ''}</span>
            </button>
          ))}
        </div>
        {layer && prop ? (
          <div role="group" aria-labelledby="vg-sel" className="flex flex-col gap-4 border-t border-line-subtle pt-8">
            <p id="vg-sel" className="text-[11px] font-semibold uppercase text-fg-3">
              Selected key
            </p>
            {selPoint ? null : <p className="text-[11px] text-fg-3">{keySel.length > 1 ? `No single key selected (${keySel.length} selected).` : keySel.length === 1 ? 'No single key selected on this property.' : 'No key selected.'}</p>}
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
