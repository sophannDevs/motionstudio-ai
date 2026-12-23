// The drawing surfaces of the Cut out tab (DEV-211). Every part is a canvas of the drawing's size on top of the others;
// a stroke redraws only the area it changed. Positions are the drawing's own pixels.
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import { cx } from '../../../ui/cx';
import type { CutWork, Pixels, Point, Rect } from '../../../../shared/character';
import { imageData } from './cutImages';

export const BACKGROUNDS = [
  { id: 'checker', label: 'Checkerboard', className: 'checker' },
  { id: 'light', label: 'White', className: 'bg-[#fff]' },
  { id: 'dark', label: 'Black', className: 'bg-[#000]' },
] as const;
export type Background = (typeof BACKGROUNDS)[number]['id'];

/** Scrolls, and shows its content at `zoom` times the size that fits. `open`: the content may reach into the margin. */
export function Viewport({ width, height, zoom, background, open, children }: { width: number; height: number; zoom: number; background: Background; open: boolean; children: (scale: number, scroller: HTMLDivElement | null) => ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [room, setRoom] = useState({ width: 0, height: 0 });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setRoom({ width: el.clientWidth, height: el.clientHeight });
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const o = new ResizeObserver(measure);
    o.observe(el);
    return () => o.disconnect();
  }, []);
  const pad = 24;
  const fit = room.width > 0 && room.height > 0 ? Math.min((room.width - pad * 2) / width, (room.height - pad * 2) / height) : 1;
  const scale = Math.max(0.01, fit * zoom);
  return (
    <div ref={ref} className="grid min-h-0 flex-1 overflow-auto bg-app">
      <div className="m-auto p-24">
        <div className={cx('relative rounded-sm', !open && 'overflow-hidden',BACKGROUNDS.find((b) => b.id === background)!.className)} style={{ width: width * scale, height: height * scale }}>
          {children(scale, ref.current)}
        </div>
      </div>
    </div>
  );
}

const draw = (c: HTMLCanvasElement | null | undefined, p: Pixels, area?: Rect) => {
  const g = c?.getContext('2d');
  if (!g) return;
  const image = imageData(p);
  if (area) g.putImageData(image, 0, 0, area.x, area.y, area.width, area.height);
  else g.putImageData(image, 0, 0);
};

/** One set of pixels as a canvas, redrawn when `version` changes. */
export function PixelCanvas({ pixels, version, className, style, onCanvas, ...rest }: { pixels: Pixels; version: unknown; className?: string; style?: React.CSSProperties; onCanvas?: (el: HTMLCanvasElement | null) => void; [data: `data-${string}`]: string }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useLayoutEffect(() => draw(ref.current, pixels), [pixels.data, pixels.width, pixels.height, version]);
  return (
    <canvas
      ref={(el) => {
        ref.current = el;
        onCanvas?.(el);
      }}
      width={pixels.width}
      height={pixels.height}
      className={cx('pointer-events-none absolute left-0 top-0', className)}
      style={style}
      {...rest}
    />
  );
}

/** A tint over the painted areas: what can be seen of the part and is not what the drawing has there. */
function PaintedTint({ work, partId, version }: { work: CutWork; partId: string; version: number }) {
  const pixels = useMemo(() => {
    const d = work.data(partId)!;
    const out = new Uint32Array(d.length);
    for (let i = 0; i < d.length; i++) if (d[i] !== 0 && d[i] !== work.source.data[i]) out[i] = 0x99e0a030; // blue, 60 %
    return { width: work.width, height: work.height, data: out };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [work, partId, version]);
  return <PixelCanvas pixels={pixels} version={version} className="h-full w-full" data-painted={partId} />;
}

export type Tool = 'lasso' | 'polygon' | 'erase' | 'restore' | 'paint' | 'pick' | 'clear' | 'pan';
export const isBrush = (t: Tool): t is 'erase' | 'restore' | 'paint' => t === 'erase' || t === 'restore' || t === 'paint';

export interface Outline {
  points: Point[];
  /** Where the arrow keys have moved the next point. */
  cursor: Point | null;
}
export const NO_OUTLINE: Outline = { points: [], cursor: null };

const ARROWS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
/** An arrow key's step in pixels, 10 with Shift; null for other keys and for keys with Ctrl, Cmd or Alt. */
export function arrowStep(e: KeyboardEvent): Point | null {
  const a = ARROWS[e.key];
  if (!a || e.ctrlKey || e.metaKey || e.altKey) return null;
  const k = e.shiftKey ? 10 : 1;
  return { x: a[0] * k, y: a[1] * k };
}

export interface CutCanvasProps {
  work: CutWork;
  version: number;
  mode: 'cut' | 'joints';
  scale: number;
  scroller: HTMLDivElement | null;
  selected: string;
  hidden: ReadonlySet<string>;
  tool: Tool;
  size: number;
  colour: number;
  showPainted: boolean;
  busy: boolean;
  outline: Outline;
  setOutline: (o: Outline) => void;
  /** The outline is finished: cut it out. */
  onCut: (points: Point[]) => void;
  onChanged: () => void;
  onPick: (at: Point) => void;
  onClear: (at: Point) => void;
  onJoint: (at: Point, merge: boolean) => void;
  /** Another part's joint was clicked. */
  onSelect: (partId: string) => void;
  /** The chosen part is hidden, so an edit would not be seen. */
  onHidden: () => void;
  /** For a screen reader. */
  say: (message: string) => void;
}

/** How close, on the screen, a click counts as on a point. */
const NEAR = 8;

export function CutCanvas({ work, version, mode, scale, scroller, selected, hidden, tool, size, colour, showPainted, busy, outline, setOutline, onCut, onChanged, onPick, onClear, onJoint, onSelect, onHidden, say }: CutCanvasProps) {
  const help = useId();
  const canvases = useRef(new Map<string, HTMLCanvasElement>());
  const stage = useRef<HTMLDivElement>(null);
  const drag = useRef<{ kind: 'lasso' | 'brush' | 'pan' | 'joint'; from: Point; points: Point[] } | null>(null);
  const [lasso, setLasso] = useState<Point[] | null>(null);
  const [pointer, setPointer] = useState<Point | null>(null);

  useEffect(() => {
    work.onPixels = (id, area) => {
      const p = work.image(id);
      if (p) draw(canvases.current.get(id), p, area);
    };
    return () => {
      work.onPixels = () => undefined;
    };
  }, [work]);

  const at = (e: { clientX: number; clientY: number }): Point => {
    const r = stage.current!.getBoundingClientRect();
    return { x: (e.clientX - r.left) / scale, y: (e.clientY - r.top) / scale };
  };
  const inside = (p: Point): Point => ({ x: Math.max(0, Math.min(work.width, p.x)), y: Math.max(0, Math.min(work.height, p.y)) });
  const close = (points: Point[]) => {
    setOutline(NO_OUTLINE);
    if (points.length >= 3) onCut(points);
  };
  const near = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y) * scale <= NEAR;
  /** Scrolls a point moved by keyboard into view. */
  const reveal = (p: Point) => {
    if (!scroller || !stage.current) return;
    const s = stage.current.getBoundingClientRect();
    const v = scroller.getBoundingClientRect();
    const off = (at: number, from: number, to: number) => (at < from + 24 ? at - from - 24 : at > to - 24 ? at - to + 24 : 0);
    const dx = off(s.left + p.x * scale, v.left, v.right);
    const dy = off(s.top + p.y * scale, v.top, v.bottom);
    if (dx !== 0 || dy !== 0) scroller.scrollBy?.(dx, dy);
  };
  const place = (p: Point) => `${Math.round(p.x)}, ${Math.round(p.y)}`;

  const down = (e: ReactPointerEvent) => {
    if (busy || (e.button !== 0 && e.button !== 1)) return;
    const p = at(e);
    const begin = (kind: NonNullable<typeof drag.current>['kind']) => {
      drag.current = { kind, from: kind === 'pan' ? { x: e.clientX, y: e.clientY } : p, points: [p] };
      stage.current!.setPointerCapture?.(e.pointerId);
    };
    if (tool === 'pan' || e.button === 1) return begin('pan');
    if (mode === 'cut' && tool !== 'pick' && hidden.has(selected)) return onHidden();
    if (mode === 'joints') {
      const own = work.parts[selected]?.joint;
      const other = own && !near(p, own) ? work.order.find((id) => id !== selected && work.parts[id]!.joint && !work.parts[id]!.locked && near(p, work.parts[id]!.joint!)) : undefined;
      if (other) return onSelect(other);
      begin('joint');
      return onJoint(inside(p), false);
    }
    if (tool === 'lasso') {
      begin('lasso');
      return setLasso([p]);
    }
    if (isBrush(tool)) {
      if (work.beginStroke(selected, tool, p, size / 2, colour)) begin('brush');
      return;
    }
    if (tool === 'pick') return onPick(p);
    if (tool === 'clear') return onClear(p);
    // Polygon: a click adds a point; a click on the first point closes the outline.
    const first = outline.points[0];
    if (first && outline.points.length >= 3 && near(p, first)) return close(outline.points);
    setOutline({ points: [...outline.points, inside(p)], cursor: null });
  };
  const move = (e: ReactPointerEvent) => {
    const p = at(e);
    setPointer(p);
    const d = drag.current;
    if (!d) return;
    if (d.kind === 'pan') {
      scroller?.scrollBy(d.from.x - e.clientX, d.from.y - e.clientY);
      d.from = { x: e.clientX, y: e.clientY };
      return;
    }
    if (d.kind === 'joint') return onJoint(inside(p), true);
    // Every position the pointer passed, not only the last one of this frame.
    const passed = (e.nativeEvent.getCoalescedEvents?.() ?? []).map(at);
    for (const q of passed.length > 0 ? passed : [p]) {
      if (d.kind === 'brush') work.strokeTo(q);
      else d.points.push(q);
    }
    if (d.kind === 'lasso') setLasso([...d.points]);
  };
  const end = (cancelled: boolean) => {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    if (d.kind === 'brush') {
      work.endStroke();
      onChanged();
    }
    if (d.kind === 'lasso') {
      setLasso(null);
      if (!cancelled && d.points.length >= 3) onCut(d.points);
    }
  };
  const key = (e: KeyboardEvent) => {
    if (busy) return;
    const step = arrowStep(e);
    if (step && mode === 'joints') {
      e.preventDefault();
      const j = work.jointOf(selected);
      const to = inside({ x: j.x + step.x, y: j.y + step.y });
      onJoint(to, true);
      say(`Joint at ${place(to)}.`);
      return reveal(to);
    }
    if (mode !== 'cut' || tool !== 'polygon') return;
    const from = outline.cursor ?? outline.points.at(-1) ?? { x: Math.round(work.width / 2), y: Math.round(work.height / 2) };
    const { points } = outline;
    if (step) {
      const to = inside({ x: from.x + step.x, y: from.y + step.y });
      setOutline({ ...outline, cursor: to });
      say(`${place(to)}${points.length >= 3 && near(to, points[0]!) ? ', at the first point: Enter cuts' : ''}`);
      reveal(to);
    } else if (e.key === 'Enter' || e.key === ' ') {
      if (hidden.has(selected)) onHidden();
      else if (points.length >= 3 && near(from, points[0]!)) close(points);
      else if (points.length === 0 || place(points.at(-1)!) !== place(from)) {
        setOutline({ points: [...points, from], cursor: from });
        say(`Point ${points.length + 1} at ${place(from)}.`);
      }
    } else if (e.key === 'Backspace') {
      setOutline({ ...outline, points: points.slice(0, -1) });
      say(points.length > 0 ? `Point ${points.length} removed.` : 'No points.');
    } else if (e.key === 'Escape' && (points.length > 0 || outline.cursor)) {
      setOutline(NO_OUTLINE);
      say('Outline cancelled.');
    } else return;
    e.preventDefault();
  };

  const line = lasso ?? (outline.points.length > 0 ? [...outline.points, ...(outline.cursor ? [outline.cursor] : pointer && tool === 'polygon' ? [pointer] : [])] : null);
  const text = (points: readonly Point[]) => points.map((p) => `${p.x * scale},${p.y * scale}`).join(' ');
  const cursor = tool === 'pan' ? 'cursor-grab' : mode === 'cut' && isBrush(tool) ? 'cursor-none' : 'cursor-crosshair';
  return (
    <div
      ref={stage}
      role="application"
      tabIndex={0}
      aria-label={mode === 'joints' ? `Drawing: joint of ${work.parts[selected]?.name ?? 'the part'}` : 'Drawing'}
      aria-describedby={help}
      data-testid="cut-stage"
      className={cx('absolute inset-0 touch-none select-none outline-offset-[-2px]', cursor)}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={() => end(false)}
      onPointerCancel={() => end(true)}
      onPointerLeave={() => setPointer(null)}
      onDoubleClick={() => mode === 'cut' && tool === 'polygon' && close(outline.points)}
      onKeyDown={key}
    >
      {/* The frame is tight, so an outline or a stroke can start in the margin around the drawing. */}
      <div className="absolute -inset-24" />
      <span id={help} className="sr-only">
        {mode === 'joints' ? 'Click where the part turns, or move the joint with the arrow keys; Shift moves 10 pixels.' : 'With Polygon, the arrow keys move the next point (Shift moves 10 pixels) and Enter adds it. Enter on the first point, or Finish outline, cuts. Backspace removes the last point and Escape cancels. The other tools need a pointer.'}
      </span>
      {tool === 'restore' && mode === 'cut' ? <PixelCanvas pixels={work.source} version={0} className="h-full w-full opacity-25" /> : null}
      {work.order.map((id) => {
        const p = work.image(id);
        if (!p || hidden.has(id)) return null;
        return (
          <PixelCanvas
            key={id}
            pixels={p}
            version={version}
            className={cx('h-full w-full', id !== selected && (mode === 'cut' ? 'opacity-35' : 'opacity-65'))}
            data-cut-part={id}
            onCanvas={(el) => (el ? canvases.current.set(id, el) : canvases.current.delete(id))}
          />
        );
      })}
      {showPainted && mode === 'cut' && work.data(selected) && !hidden.has(selected) ? <PaintedTint work={work} partId={selected} version={version} /> : null}
      <svg className="pointer-events-none absolute inset-0 h-full w-full overflow-visible" aria-hidden="true">
        {line ? (
          <>
            <polyline points={text(line)} fill="color-mix(in srgb, var(--color-accent) 20%, transparent)" stroke="var(--color-white)" strokeWidth="3" />
            <polyline points={text(line)} fill="none" stroke="var(--color-accent)" strokeWidth="1.5" />
          </>
        ) : null}
        {outline.points.map((p, i) => (
          <circle key={i} cx={p.x * scale} cy={p.y * scale} r={i === 0 ? 5 : 3.5} fill="var(--color-accent)" stroke="var(--color-white)" strokeWidth="1.5" />
        ))}
        {outline.cursor ? <path d={`M${outline.cursor.x * scale - 8},${outline.cursor.y * scale} h16 m-8,-8 v16`} stroke="var(--color-warning)" strokeWidth="2" /> : null}
        {mode === 'cut' && pointer && isBrush(tool) ? (
          <>
            <circle cx={pointer.x * scale} cy={pointer.y * scale} r={(size / 2) * scale} fill="none" stroke="#000" strokeWidth="3" />
            <circle cx={pointer.x * scale} cy={pointer.y * scale} r={(size / 2) * scale} fill="none" stroke="#fff" strokeWidth="1" />
          </>
        ) : null}
        {mode === 'joints'
          ? work.order.map((id) => {
              const p = work.parts[id]!;
              if (p.locked || (!p.joint && id !== selected)) return null;
              const j = work.jointOf(id);
              const on = id === selected;
              return (
                <g key={id} data-joint={id}>
                  {on && p.overlap > 0 && p.parentId ? <circle cx={j.x * scale} cy={j.y * scale} r={p.overlap * scale} fill="color-mix(in srgb, var(--color-warning) 20%, transparent)" stroke="var(--color-warning)" strokeWidth="1.5" /> : null}
                  <circle cx={j.x * scale} cy={j.y * scale} r={on ? 7 : 4.5} fill={p.joint ? 'var(--color-accent)' : 'none'} stroke="var(--color-white)" strokeWidth="2" strokeDasharray={p.joint ? undefined : '3 3'} />
                </g>
              );
            })
          : null}
      </svg>
    </div>
  );
}

const EDGES = [
  { id: 'left', label: 'Left edge', x: 0, y: 0.5, dx: 1, dy: 0, cursor: 'cursor-ew-resize' },
  { id: 'right', label: 'Right edge', x: 1, y: 0.5, dx: 1, dy: 0, cursor: 'cursor-ew-resize' },
  { id: 'top', label: 'Top edge', x: 0.5, y: 0, dx: 0, dy: 1, cursor: 'cursor-ns-resize' },
  { id: 'bottom', label: 'Bottom edge', x: 0.5, y: 1, dx: 0, dy: 1, cursor: 'cursor-ns-resize' },
] as const;
type Edge = (typeof EDGES)[number]['id'];

/** A frame with one edge moved, in whole pixels, inside the picture and at least 16 px on a side (or the whole picture). */
export function moveEdge(box: Rect, edge: Edge, by: number, picture: { width: number; height: number }): Rect {
  const minW = Math.min(16, picture.width);
  const minH = Math.min(16, picture.height);
  const n = Math.round(by);
  const lim = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
  if (edge === 'left') {
    const x = lim(box.x + n, 0, box.x + box.width - minW);
    return { ...box, x, width: box.x + box.width - x };
  }
  if (edge === 'top') {
    const y = lim(box.y + n, 0, box.y + box.height - minH);
    return { ...box, y, height: box.y + box.height - y };
  }
  return edge === 'right' ? { ...box, width: lim(box.width + n, minW, picture.width - box.x) } : { ...box, height: lim(box.height + n, minH, picture.height - box.y) };
}

/** The picture with a frame over it; each edge can be dragged, or moved with the arrow keys. */
export function FrameView({ src, picture, box, scale, onBox, locked }: { src: string; picture: { width: number; height: number }; box: Rect; scale: number; onBox: (b: Rect) => void; locked: boolean }) {
  const drag = useRef<{ edge: Edge; x: number; y: number; box: Rect } | null>(null);
  const css = { left: box.x * scale, top: box.y * scale, width: box.width * scale, height: box.height * scale };
  return (
    <>
      <img src={src} alt="The whole picture" draggable={false} className="absolute inset-0 h-full w-full max-w-none select-none" />
      <div className="pointer-events-none absolute border-2 border-accent shadow-[0_0_0_9999px_rgba(0,0,0,0.55)]" data-testid="cut-frame" style={css} />
      {locked
        ? null
        : EDGES.map((e) => (
            <button
              key={e.id}
              type="button"
              aria-label={`${e.label} of the frame. Drag it, or use the arrow keys.`}
              className={cx('absolute size-16 -translate-x-1/2 -translate-y-1/2 touch-none rounded-sm border-2 border-white bg-accent', e.cursor)}
              style={{ left: css.left + css.width * e.x, top: css.top + css.height * e.y }}
              onPointerDown={(ev) => {
                ev.currentTarget.setPointerCapture?.(ev.pointerId);
                drag.current = { edge: e.id, x: ev.clientX, y: ev.clientY, box };
              }}
              onPointerMove={(ev) => {
                const d = drag.current;
                if (d) onBox(moveEdge(d.box, d.edge, ((ev.clientX - d.x) * e.dx + (ev.clientY - d.y) * e.dy) / scale, picture));
              }}
              onPointerUp={() => (drag.current = null)}
              onPointerCancel={() => (drag.current = null)}
              onKeyDown={(ev) => {
                const s = arrowStep(ev);
                if (!s) return;
                ev.preventDefault();
                onBox(moveEdge(box, e.id, s.x * e.dx + s.y * e.dy, picture));
              }}
            />
          ))}
    </>
  );
}
