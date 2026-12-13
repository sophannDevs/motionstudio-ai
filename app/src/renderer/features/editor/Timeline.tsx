// The timeline (SCR-08, reduced by DD-16): one track per visual layer, in the layer tree's order (REQ-03),
// with clips (TIME-02), key diamonds (ANIM-03), the ruler with scene segments, the in/out range (TIME-04) and
// the playhead. Clip and key drags are one undo step each; times snap to frames, and with snapping on also to
// the playhead, scene edges and other clips.
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react';
import type { Layer, ProjectDocument } from '../../../shared/schema';
import { TIMEBASE } from '../../../shared/schema';
import { isLocked, keyMoveProblem, moveKeys, moveLayerTo, setSpans, spanProblem, type KeyRef, type Span } from '../../../shared/commands';
import { sceneStarts, walkLayers } from '../../../shared/evaluator';
import { projectDuration, snapTick, timecode } from '../../../shared/time';
import { Icon, IconButton, type IconName } from '../../ui';
import { cx } from '../../ui/cx';
import { useProjectStore } from '../../state/projectStore';
import { toast } from '../../state/toastStore';
import { useEditorStore, ZOOM } from './editorStore';
import { labelFor, layerName, refuseLocked, setLockedFor, setVisibleFor } from './editorActions';
import {
  addKeyAtPlayhead,
  clearRange,
  deleteAny,
  nudgeClips,
  pause,
  seek,
  setInPoint,
  setOutPoint,
  splitAtPlayhead,
  toggleSnap,
} from './timelineActions';

const HEADER_W = 200;
const ROW_H = 28;
const SNAP_PX = 6;
const EDGE_PX = 6;
const PAD_PX = 40;

const KIND_ICON: Record<Layer['kind'], IconName> = {
  camera: 'camera',
  background: 'background',
  object: 'object',
  group: 'group',
  character: 'characters',
  text: 'script',
};

const CLIP_TONE: Record<Layer['kind'], string> = {
  camera: 'bg-[color-mix(in_srgb,var(--color-fg-3)_22%,var(--color-panel))] border-line-strong',
  background: 'bg-[color-mix(in_srgb,var(--color-teal)_22%,var(--color-panel))] border-[var(--color-teal)]',
  object: 'bg-[color-mix(in_srgb,var(--color-accent)_22%,var(--color-panel))] border-accent',
  group: 'bg-raised border-line',
  character: 'bg-[color-mix(in_srgb,var(--color-accent)_22%,var(--color-panel))] border-accent',
  text: 'bg-[color-mix(in_srgb,var(--color-warning)_22%,var(--color-panel))] border-warning',
};

interface Row {
  layer: Layer;
  depth: number;
  parentId: string | null;
  index: number;
}

function rowsOf(doc: ProjectDocument): Row[] {
  const rows: Row[] = [];
  const count = new Map<string | null, number>();
  walkLayers(doc, (layer, parentId, depth) => {
    const i = count.get(parentId) ?? 0;
    count.set(parentId, i + 1);
    rows.push({ layer, depth, parentId, index: i });
  });
  return rows;
}

type Drag =
  | { kind: 'scrub' }
  | { kind: 'clip'; edge: 'move' | 'start' | 'end'; ids: string[]; x0: number; spans: Span[]; started: boolean; problem: string | null; label: string }
  | { kind: 'keys'; refs: KeyRef[]; x0: number; started: boolean; problem: string | null }
  | { kind: 'track'; id: string; y0: number; parentId: string | null; from: number; to: number };

export function Timeline({ doc }: { doc: ProjectDocument }) {
  const pps = useEditorStore((s) => s.zoom);
  const playhead = useEditorStore((s) => s.playhead);
  const playing = useEditorStore((s) => s.playing);
  const selection = useEditorStore((s) => s.selection);
  const clipSel = useEditorStore((s) => s.clips);
  const keySel = useEditorStore((s) => s.keys);
  const snap = useEditorStore((s) => s.snap);
  const scroller = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);
  const [trackDrop, setTrackDrop] = useState<{ id: string; to: number } | null>(null);
  const fps = doc.settings.fps;
  const frame = TIMEBASE / fps;
  const total = projectDuration(doc);
  const scenes = sceneStarts(doc);
  const rows = useMemo(() => rowsOf(doc), [doc]);
  const clipsByLayer = useMemo(() => {
    const m = new Map<string, ProjectDocument['entities']['clips'][string][]>();
    for (const c of Object.values(doc.entities.clips)) m.set(c.layerId, [...(m.get(c.layerId) ?? []), c]);
    return m;
  }, [doc]);
  const x = (tick: number) => (tick / TIMEBASE) * pps;
  const width = x(total) + PAD_PX;
  const project = () => useProjectStore.getState();
  const editor = () => useEditorStore.getState();
  const keySet = new Set(keySel.map((k) => k.keyId));

  // Keep the playhead in view while playing.
  useEffect(() => {
    const el = scroller.current;
    if (!el || !playing) return;
    const px = x(playhead);
    if (px < el.scrollLeft || px > el.scrollLeft + el.clientWidth - HEADER_W - 20) el.scrollLeft = Math.max(0, px - 40);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playhead, playing]);

  /** Tick under the pointer, from the scroll area's content origin. */
  const tickAt = (clientX: number): number => {
    const el = scroller.current!;
    const r = el.getBoundingClientRect();
    return ((clientX - r.left - HEADER_W + el.scrollLeft) / pps) * TIMEBASE;
  };

  /** Snaps a tick to frames, and with snapping on to nearby edges (within SNAP_PX). */
  const snapTo = (tick: number, exclude: ReadonlySet<string>, alt: boolean): number => {
    let t = snapTick(tick, fps);
    if (!snap || alt) return t;
    const targets = [0, total, playhead, ...scenes.map((s) => s.start)];
    if (doc.range) targets.push(doc.range.in, doc.range.out);
    for (const c of Object.values(doc.entities.clips)) if (!exclude.has(c.id)) targets.push(c.start, c.start + c.duration);
    let best: number | null = null;
    for (const target of targets) if (Math.abs(x(target) - x(tick)) <= SNAP_PX && (best === null || Math.abs(target - tick) < Math.abs(best - tick))) best = target;
    if (best !== null) t = best;
    return t;
  };

  // ---- pointer handling ----

  function startScrub(e: ReactPointerEvent<HTMLElement>) {
    if (e.button !== 0) return;
    if (playing) pause();
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { kind: 'scrub' };
    seek(tickAt(e.clientX));
  }

  function startClip(e: ReactPointerEvent<HTMLElement>, clipId: string) {
    if (e.button !== 0) return;
    e.stopPropagation();
    const c = doc.entities.clips[clipId];
    if (!c) return;
    const el = e.currentTarget as HTMLElement;
    const r = el.getBoundingClientRect();
    const edge = e.clientX - r.left < EDGE_PX ? 'start' : r.right - e.clientX < EDGE_PX ? 'end' : 'move';
    let ids = editor().clips;
    if (e.shiftKey) {
      editor().selectClips(ids.includes(clipId) ? ids.filter((x2) => x2 !== clipId) : [...ids, clipId]);
      return;
    }
    if (!ids.includes(clipId) || edge !== 'move') {
      ids = [clipId];
      editor().selectClips(ids);
    }
    editor().selectKeys([]);
    editor().select([c.layerId]);
    el.setPointerCapture(e.pointerId);
    const spans = ids.map((id) => doc.entities.clips[id]).filter((cl) => cl).map((cl) => ({ id: cl!.id, start: cl!.start, duration: cl!.duration }));
    const verb = edge === 'move' ? 'Move' : 'Trim';
    drag.current = { kind: 'clip', edge, ids, x0: e.clientX, spans, started: false, problem: null, label: spans.length === 1 ? `${verb} clip of “${layerName(doc, c.layerId)}”` : `${verb} ${spans.length} clips` };
  }

  function startKey(e: ReactPointerEvent<HTMLElement>, layerId: string, t: number) {
    if (e.button !== 0) return;
    e.stopPropagation();
    const l = doc.entities.layers[layerId];
    if (!l) return;
    const here: KeyRef[] = [];
    for (const [prop, track] of Object.entries(l.anim)) for (const k of track.keys) if (k.t === t) here.push({ layerId, prop, keyId: k.id });
    let refs = editor().keys;
    const all = here.every((k) => keySet.has(k.keyId));
    if (e.shiftKey) {
      editor().selectKeys(all ? refs.filter((r) => !here.some((h) => h.keyId === r.keyId)) : [...refs, ...here.filter((h) => !keySet.has(h.keyId))]);
      return;
    }
    if (!all) {
      refs = here;
      editor().selectKeys(refs);
    }
    editor().selectClips([]);
    editor().select([layerId]);
    seek(t);
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    drag.current = { kind: 'keys', refs, x0: e.clientX, started: false, problem: null };
  }

  function startTrack(e: ReactPointerEvent<HTMLElement>, row: Row) {
    if (e.button !== 0 || row.layer.kind === 'camera') return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    drag.current = { kind: 'track', id: row.layer.id, y0: e.clientY, parentId: row.parentId, from: row.index, to: row.index };
  }

  function onMove(e: ReactPointerEvent<HTMLElement>) {
    const d = drag.current;
    if (!d) return;
    if (d.kind === 'scrub') return seek(tickAt(e.clientX));
    if (d.kind === 'track') {
      const siblings = rows.filter((r) => r.parentId === d.parentId);
      const steps = Math.round((e.clientY - d.y0) / ROW_H);
      const floor = d.parentId === null ? 1 : 0;
      d.to = Math.max(floor, Math.min(siblings.length - 1, d.from + steps));
      setTrackDrop(d.to !== d.from ? { id: d.id, to: d.to } : null);
      return;
    }
    const dx = e.clientX - d.x0;
    if (!d.started) {
      if (Math.abs(dx) < 3) return;
      const layers = d.kind === 'clip' ? d.spans.map((s) => doc.entities.clips[s.id]!.layerId) : d.refs.map((r) => r.layerId);
      if (refuseLocked(doc, [...new Set(layers)])) {
        drag.current = null;
        return;
      }
      project().begin(d.kind === 'clip' ? d.label : d.refs.length === 1 ? 'Move key' : `Move ${d.refs.length} keys`);
      d.started = true;
    }
    const deltaRaw = (dx / pps) * TIMEBASE;
    if (d.kind === 'keys') {
      const first = Math.min(...d.refs.map((r) => doc.entities.layers[r.layerId]!.anim[r.prop]!.keys.find((k) => k.id === r.keyId)!.t));
      const delta = snapTo(first + deltaRaw, new Set(), e.altKey) - first;
      const problem = keyMoveProblem(doc, d.refs, delta);
      d.problem = problem;
      if (!problem) project().preview(moveKeys(d.refs, delta));
      return;
    }
    const exclude = new Set(d.ids);
    let spans: Span[];
    if (d.edge === 'move') {
      const lead = d.spans[0]!;
      const delta = snapTo(lead.start + deltaRaw, exclude, e.altKey) - lead.start;
      // Snap the end too when that is closer.
      const deltaEnd = snapTo(lead.start + lead.duration + deltaRaw, exclude, e.altKey) - (lead.start + lead.duration);
      const use = Math.abs(deltaEnd - deltaRaw) < Math.abs(delta - deltaRaw) ? deltaEnd : delta;
      spans = d.spans.map((s) => ({ ...s, start: s.start + use }));
    } else {
      const s = d.spans[0]!;
      if (d.edge === 'start') {
        const start = Math.min(snapTo(s.start + deltaRaw, exclude, e.altKey), s.start + s.duration - frame);
        spans = [{ id: s.id, start, duration: s.start + s.duration - start }];
      } else {
        const end = Math.max(snapTo(s.start + s.duration + deltaRaw, exclude, e.altKey), s.start + frame);
        spans = [{ id: s.id, start: s.start, duration: end - s.start }];
      }
    }
    spans = spans.map((s) => ({ ...s, start: Math.round(s.start), duration: Math.round(s.duration) }));
    const problem = spanProblem(doc, spans, Math.round(frame));
    d.problem = problem;
    if (!problem) project().preview(setSpans(spans));
  }

  function onUp() {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    if (d.kind === 'track') {
      setTrackDrop(null);
      if (d.to !== d.from && !refuseLocked(doc, [d.id])) {
        project().apply(labelFor('Reorder', doc, [d.id]), moveLayerTo(d.id, d.to));
        editor().announce(`Moved “${layerName(doc, d.id)}”`);
      }
      return;
    }
    if (d.kind === 'scrub' || !d.started) return;
    if (project().commit()) editor().announce(project().past.at(-1)?.label ?? '');
    // The last position that was refused is reported, never dropped silently (TIME-02 AC3).
    if (d.problem) toast({ tone: 'warning', title: d.problem, timeout: 3500 });
  }

  const onClipKey = (e: KeyboardEvent<HTMLElement>, clipId: string) => {
    if (e.altKey && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
      e.preventDefault();
      e.stopPropagation();
      if (!editor().clips.includes(clipId)) editor().selectClips([clipId]);
      nudgeClips((e.key === 'ArrowLeft' ? -1 : 1) * (e.shiftKey ? fps : 1));
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      e.stopPropagation();
      editor().selectClips([clipId]);
      editor().select([doc.entities.clips[clipId]!.layerId]);
    }
  };

  // ---- render ----
  const rulerTicks = useMemo(() => {
    // A label every 1, 2, 5, 10, 30 or 60 s, whichever keeps labels at least 70 px apart.
    const step = [1, 2, 5, 10, 30, 60].find((s) => s * pps >= 70) ?? 60;
    const out: number[] = [];
    for (let s = 0; s * TIMEBASE <= total; s += step) out.push(s);
    return out;
  }, [pps, total]);

  return (
    <section aria-label="Timeline" className="flex h-260 shrink-0 flex-col border-t border-line-subtle bg-panel" data-testid="timeline">
      <div className="flex h-36 shrink-0 items-center gap-4 border-b border-line-subtle px-8" role="toolbar" aria-label="Timeline tools">
        <IconButton icon="split" label="Split at playhead (S)" onClick={splitAtPlayhead} />
        <IconButton icon="trash" label="Delete (Delete)" onClick={deleteAny} />
        <IconButton icon="keyframe" label="Add keyframe (K)" disabled={selection.length === 0} onClick={() => addKeyAtPlayhead()} />
        <button
          type="button"
          aria-pressed={snap}
          onClick={toggleSnap}
          className={cx('flex h-28 items-center gap-6 rounded-md px-8 text-label hover:bg-raised', snap ? 'text-accent-text' : 'text-fg-3')}
          title="Snapping (N)"
        >
          <Icon name="snap" size={14} />
          Snap
        </button>
        <span className="mx-4 h-20 w-px bg-line-subtle" aria-hidden="true" />
        <IconButton icon="inPoint" label="Set in point (I)" onClick={setInPoint} />
        <IconButton icon="outPoint" label="Set out point (O)" onClick={setOutPoint} />
        <IconButton icon="clearRange" label="Clear range (Alt+X)" disabled={!doc.range} onClick={clearRange} />
        <span className="min-w-0 truncate text-label text-fg-3" data-testid="range-label">
          {doc.range ? `Range ${timecode(doc.range.in, fps)} – ${timecode(doc.range.out, fps)}` : 'No range'}
        </span>
        <div className="flex-1" />
        <IconButton icon="zoomOut" label="Zoom out (−)" onClick={() => editor().setZoom(pps / 1.5)} />
        <input
          type="range"
          aria-label="Timeline zoom"
          min={Math.log(ZOOM.min)}
          max={Math.log(ZOOM.max)}
          step={0.01}
          value={Math.log(pps)}
          onChange={(e) => editor().setZoom(Math.exp(Number(e.target.value)))}
          className="w-100 accent-[var(--color-accent)]"
        />
        <IconButton icon="zoomIn" label="Zoom in (+)" onClick={() => editor().setZoom(pps * 1.5)} />
        <button
          type="button"
          className="h-28 rounded-md px-8 text-label text-fg-2 hover:bg-raised"
          onClick={() => {
            const w = (scroller.current?.clientWidth ?? 800) - HEADER_W - PAD_PX;
            editor().setZoom(w / Math.max(1, total / TIMEBASE));
          }}
        >
          Fit
        </button>
      </div>
      <div ref={scroller} className="relative min-h-0 flex-1 overflow-auto" onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
        <div className="relative" style={{ width: HEADER_W + width, minHeight: '100%' }}>
          {/* Ruler: scene segments and time labels; press or drag to move the playhead. */}
          <div className="sticky top-0 z-20 flex h-40 bg-panel">
            <div className="sticky left-0 z-30 flex shrink-0 items-end border-b border-r border-line-subtle bg-panel px-8 pb-4 text-[11px] text-fg-3" style={{ width: HEADER_W }}>
              {rows.length} track{rows.length === 1 ? '' : 's'} · {scenes.length} scene{scenes.length === 1 ? '' : 's'}
            </div>
            <div className="relative border-b border-line-subtle" style={{ width }} onPointerDown={startScrub} data-testid="ruler" aria-hidden="true">
              {scenes.map((s, i) => (
                <div
                  key={s.id}
                  className="absolute top-0 flex h-18 items-center truncate border-l border-line px-4 text-[11px] text-fg-2"
                  style={{ left: x(s.start), width: x(s.duration) }}
                  title={s.title}
                >
                  S{i + 1} · {s.title}
                </div>
              ))}
              {doc.range ? <div className="absolute top-18 h-22 bg-[color-mix(in_srgb,var(--color-accent)_25%,transparent)]" style={{ left: x(doc.range.in), width: x(doc.range.out - doc.range.in) }} /> : null}
              {rulerTicks.map((s) => (
                <span key={s} className="absolute top-18 h-22 border-l border-line-subtle pl-3 text-[11px] tabular-nums text-fg-3" style={{ left: x(s * TIMEBASE) }}>
                  {timecode(s * TIMEBASE, fps).slice(3, 8)}
                </span>
              ))}
            </div>
          </div>
          {/* Tracks: the layer tree, front at the top, camera first (REQ-03). */}
          <ul role="list" aria-label="Tracks">
            {rows.map((row) => {
              const l = row.layer;
              const locked = isLocked(doc, l.id);
              const selected = selection.includes(l.id);
              const keyTimes = [...new Set(Object.values(l.anim).flatMap((t) => t.keys.map((k) => k.t)))];
              const dropHere = trackDrop?.id === l.id;
              return (
                <li key={l.id} className={cx('flex h-28 border-b border-line-subtle', selected && 'bg-[color-mix(in_srgb,var(--color-accent)_8%,transparent)]')} data-track={l.id}>
                  <div
                    className={cx('sticky left-0 z-10 flex shrink-0 items-center gap-4 border-r border-line-subtle bg-panel pr-4', selected && 'shadow-[inset_2px_0_0_var(--color-accent)]', dropHere && 'outline outline-1 outline-accent')}
                    style={{ width: HEADER_W, paddingLeft: 6 + row.depth * 12 }}
                  >
                    {l.kind !== 'camera' ? (
                      <span
                        className="flex h-20 w-12 cursor-grab items-center justify-center text-fg-muted"
                        onPointerDown={(e) => startTrack(e, row)}
                        title="Drag to reorder"
                        aria-hidden="true"
                      >
                        <Icon name="grip" size={12} />
                      </span>
                    ) : (
                      <span className="w-12" />
                    )}
                    <Icon name={KIND_ICON[l.kind]} size={13} className="shrink-0 text-fg-3" />
                    <button
                      type="button"
                      className={cx('min-w-0 flex-1 truncate text-left text-label', l.visible ? 'text-fg' : 'text-fg-3')}
                      onClick={(e) => editor().select(e.shiftKey ? [...selection, l.id] : [l.id])}
                    >
                      {l.name}
                    </button>
                    {l.kind !== 'camera' ? (
                      <button type="button" aria-label={`${l.visible ? 'Hide' : 'Show'} “${l.name}”`} aria-pressed={!l.visible} className="flex h-24 w-24 items-center justify-center rounded-md text-fg-3 hover:bg-raised hover:text-fg" onClick={() => setVisibleFor([l.id], !l.visible)}>
                        <Icon name={l.visible ? 'visible' : 'hidden'} size={13} />
                      </button>
                    ) : null}
                    <button type="button" aria-label={`${l.locked ? 'Unlock' : 'Lock'} “${l.name}”`} aria-pressed={l.locked} className={cx('flex h-24 w-24 items-center justify-center rounded-md hover:bg-raised', l.locked ? 'text-warning-text' : 'text-fg-3 hover:text-fg')} onClick={() => setLockedFor([l.id], !l.locked)}>
                      <Icon name={l.locked ? 'lock' : 'unlock'} size={13} />
                    </button>
                  </div>
                  <div className="relative" style={{ width }} onPointerDown={startScrub}>
                    {(clipsByLayer.get(l.id) ?? []).map((c) => {
                      const sel = clipSel.includes(c.id);
                      return (
                        <button
                          key={c.id}
                          type="button"
                          data-clip={c.id}
                          aria-label={`Clip of “${l.name}”, ${timecode(c.start, fps)} to ${timecode(c.start + c.duration, fps)}${locked ? ', locked' : ''}`}
                          aria-pressed={sel}
                          className={cx(
                            'absolute top-3 flex h-22 items-center overflow-hidden rounded-sm border px-6 text-left text-[11px] text-fg',
                            CLIP_TONE[l.kind],
                            sel && 'ring-2 ring-fg',
                            locked && 'opacity-60',
                            !l.visible && 'opacity-50',
                          )}
                          style={{ left: x(c.start), width: Math.max(4, x(c.duration)) }}
                          onPointerDown={(e) => startClip(e, c.id)}
                          onKeyDown={(e) => onClipKey(e, c.id)}
                        >
                          <span className="truncate">{c.name ?? l.name}</span>
                          <span className="absolute inset-y-0 left-0 w-[6px] cursor-ew-resize" aria-hidden="true" />
                          <span className="absolute inset-y-0 right-0 w-[6px] cursor-ew-resize" aria-hidden="true" />
                        </button>
                      );
                    })}
                    {keyTimes.map((t) => {
                      const ids = Object.values(l.anim).flatMap((tr) => tr.keys.filter((k) => k.t === t).map((k) => k.id));
                      const sel = ids.length > 0 && ids.every((id) => keySet.has(id));
                      return (
                        <button
                          key={t}
                          type="button"
                          data-key-time={t}
                          aria-label={`Keyframe of “${l.name}” at ${timecode(t, fps)}`}
                          aria-pressed={sel}
                          className="absolute top-7 z-10 flex h-14 w-14 -translate-x-1/2 items-center justify-center"
                          style={{ left: x(t) }}
                          onPointerDown={(e) => startKey(e, l.id, t)}
                        >
                          <span className={cx('block h-9 w-9 rotate-45 border', sel ? 'border-fg bg-warning' : 'border-[var(--color-warning-text)] bg-[color-mix(in_srgb,var(--color-warning)_60%,var(--color-panel))]')} />
                        </button>
                      );
                    })}
                  </div>
                </li>
              );
            })}
          </ul>
          {/* Playhead over the ruler and the tracks. */}
          <div className="pointer-events-none absolute bottom-0 top-0 z-20 w-px bg-error" style={{ left: HEADER_W + x(playhead) }} data-testid="playhead" aria-hidden="true">
            <span className="absolute -left-5 top-28 block h-10 w-11 rounded-sm bg-error" />
          </div>
        </div>
      </div>
    </section>
  );
}
