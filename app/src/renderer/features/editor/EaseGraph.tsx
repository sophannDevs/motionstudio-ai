// The graph of a key's ease (DEV-183, ANIM-08; INTERACTION_SPEC §3.5; P12_DEV183_UI_PROPOSAL). It draws the curve of the
// ease from the keys' four numbers, or a step for hold, with two handles. A pointer drag is one undo step "Change
// easing" (a store gesture); the arrow keys move a handle by 0.01, or 0.1 with Shift, and merge into one step. The
// number fields beside it stay the exact, non-drag way to set the same numbers (WCAG 2.5.7).
import { useEffect, useRef } from 'react';
import { setKeyEase, type KeyRef } from '../../../shared/commands';
import type { Ease } from '../../../shared/evaluator';
import type { Layer } from '../../../shared/schema';
import { cx } from '../../ui/cx';
import { useProjectStore } from '../../state/projectStore';
import { refuseLocked } from './editorActions';
import { useEditorStore } from './editorStore';
import { setEaseFor } from './timelineActions';
import { GRAPH, bezierOf, curvePath, fromPlot, handleLines, handleText, moveHandle, plotPoint, readoutOf, stepPath, type Bezier4 } from './easeGeometry';

interface Props {
  layer: Layer;
  /** The keys whose ease this graph shows and sets: the selected layer's keys at the playhead, all with one ease. */
  keys: readonly KeyRef[];
  ease: Ease;
  readOnly: boolean;
  /** No key follows any of these keys, so their ease has no effect yet. */
  noNext: boolean;
}

const ARROWS: Record<string, [number, number]> = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };
const GRID = [0, 1, 2, 3, 4];

export function EaseGraph({ layer, keys, ease, readOnly, noNext }: Props) {
  const bz = bezierOf(ease);
  const boxRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ handle: 0 | 1; start: Bezier4; last: Bezier4 } | null>(null);
  // The handlers read the latest props: a drag outlives the render that started it.
  const latest = useRef({ keys, layer });
  latest.current = { keys, layer };
  // If the graph goes away in the middle of a drag (the playhead leaves the key, the selection changes), the drag ends
  // without a record: the store's gesture must not stay open to be committed by the next edit.
  useEffect(
    () => () => {
      if (drag.current) {
        drag.current = null;
        useProjectStore.getState().cancel();
      }
    },
    [],
  );

  const plotW = GRAPH.width - 2 * GRAPH.inset;
  const plotH = GRAPH.height - 2 * GRAPH.inset;
  const pct = (v: number, of: number) => `${(v / of) * 100}%`;

  const lockMessage = () => {
    const doc = useProjectStore.getState().doc;
    if (doc) refuseLocked(doc, [latest.current.layer.id]);
  };

  const onDown = (handle: 0 | 1) => (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || !bz) return;
    e.preventDefault();
    if (readOnly) return lockMessage();
    e.currentTarget.focus();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    useProjectStore.getState().begin('Change easing');
    drag.current = { handle, start: bz, last: bz };
  };

  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    const rect = boxRef.current?.getBoundingClientRect();
    if (!d || !rect || rect.width === 0 || rect.height === 0) return;
    const p = fromPlot(((e.clientX - rect.left) / rect.width) * GRAPH.width, ((e.clientY - rect.top) / rect.height) * GRAPH.height);
    const next: Bezier4 = [...d.start];
    next[d.handle * 2] = p.x;
    next[d.handle * 2 + 1] = p.y;
    d.last = next;
    useProjectStore.getState().preview(setKeyEase(latest.current.keys, { bezier: next }));
  };

  const finish = (commit: boolean) => {
    const d = drag.current;
    if (!d) return;
    drag.current = null;
    // Released where it started: nothing changed, so nothing is recorded (a named ease stays named).
    const moved = d.last.some((v, i) => v !== d.start[i]);
    if (commit && moved && useProjectStore.getState().commit()) useEditorStore.getState().announce(`Easing set to ${readoutOf({ bezier: d.last })}`);
    else useProjectStore.getState().cancel();
  };

  const onKey = (handle: 0 | 1) => (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape' && drag.current) {
      // Cancels the drag; the key is ours, so Escape does not also clear the selection.
      e.preventDefault();
      return finish(false);
    }
    const dir = ARROWS[e.key];
    if (!dir || !bz || drag.current || e.altKey || e.ctrlKey || e.metaKey) return;
    // Left and Right step the playhead elsewhere; on a handle they are ours.
    e.preventDefault();
    if (readOnly) return lockMessage();
    const step = e.shiftKey ? 0.1 : 0.01;
    const next = moveHandle(bz, handle, dir[0] * step, dir[1] * step);
    if (next.every((v, i) => v === bz[i])) return;
    setEaseFor(latest.current.keys, { bezier: next }, 'Change easing', `ease:${latest.current.keys.map((k) => k.keyId).join(',')}`);
  };

  const a = plotPoint(0, 0);
  const b = plotPoint(1, 1);
  return (
    <div role="group" aria-label="Easing curve" className="flex flex-col gap-4">
      <div className="relative h-150 w-full rounded-md border border-line bg-app">
        <div ref={boxRef} data-testid="ease-graph" className="absolute inset-0">
          <svg viewBox={`0 0 ${GRAPH.width} ${GRAPH.height}`} preserveAspectRatio="none" aria-hidden="true" className="absolute inset-0 h-full w-full overflow-visible">
            {GRID.map((i) => (
              <path
                key={i}
                d={`M ${GRAPH.inset + (i * plotW) / 4} ${GRAPH.inset} V ${GRAPH.inset + plotH} M ${GRAPH.inset} ${GRAPH.inset + (i * plotH) / 4} H ${GRAPH.inset + plotW}`}
                className="stroke-line-subtle forced-colors:stroke-[GrayText]"
                fill="none"
                strokeWidth={1}
                vectorEffect="non-scaling-stroke"
              />
            ))}
            {bz ? (
              <>
                <path d={handleLines(bz)} className="stroke-fg-3 forced-colors:stroke-[GrayText]" opacity={0.5} fill="none" strokeWidth={1} vectorEffect="non-scaling-stroke" />
                <path d={curvePath(bz)} className="stroke-accent-text forced-colors:stroke-[CanvasText]" fill="none" strokeWidth={2} vectorEffect="non-scaling-stroke" />
              </>
            ) : (
              <path data-step="" d={stepPath} className="stroke-accent-text forced-colors:stroke-[CanvasText]" fill="none" strokeWidth={2} vectorEffect="non-scaling-stroke" />
            )}
            <circle cx={a.x} cy={a.y} r={3} className="fill-fg-3 forced-colors:fill-[CanvasText]" />
            <circle cx={b.x} cy={b.y} r={3} className="fill-fg-3 forced-colors:fill-[CanvasText]" />
          </svg>
          {bz
            ? ([0, 1] as const).map((i) => {
                const x = bz[i * 2]!;
                const y = bz[i * 2 + 1]!;
                const p = plotPoint(x, y);
                return (
                  <div
                    key={i}
                    role="slider"
                    tabIndex={0}
                    aria-label={`Curve handle ${i + 1}`}
                    aria-roledescription="curve handle"
                    aria-valuemin={0}
                    aria-valuemax={1}
                    aria-valuenow={x}
                    aria-valuetext={handleText(x, y)}
                    aria-disabled={readOnly || undefined}
                    onPointerDown={onDown(i)}
                    onPointerMove={onMove}
                    onPointerUp={() => finish(true)}
                    onPointerCancel={() => finish(false)}
                    onLostPointerCapture={() => finish(false)}
                    onKeyDown={onKey(i)}
                    style={{ left: pct(p.x, GRAPH.width), top: pct(p.y, GRAPH.height) }}
                    // The app's own focus outline applies (index.css), so it also shows in forced-colors mode.
                    className={cx(
                      'absolute -ml-12 -mt-12 flex h-24 w-24 touch-none items-center justify-center rounded-full',
                      readOnly ? 'cursor-not-allowed opacity-[var(--disabled-opacity)]' : 'cursor-grab',
                    )}
                  >
                    <span className="h-11 w-11 rounded-full bg-teal forced-colors:bg-[Highlight]" />
                  </div>
                );
              })
            : null}
        </div>
      </div>
      <p className="text-label tabular-nums text-fg-2">{readoutOf(ease)}</p>
      {noNext ? <p className="text-[11px] text-fg-3">No later keyframe, so this ease has no effect yet.</p> : null}
    </div>
  );
}
