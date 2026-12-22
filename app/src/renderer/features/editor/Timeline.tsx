// The timeline (SCR-08, reduced by DD-16): one track per visual layer, in the layer tree's order (REQ-03),
// with clips (TIME-02), key diamonds (ANIM-03), the ruler with scene segments, the in/out range (TIME-04) and
// the playhead. Clip and key drags are one undo step each; times snap to frames, and with snapping on also to
// the playhead, scene edges and other clips.
import { Fragment, useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent, type RefObject } from 'react';
import type { Layer, ProjectDocument } from '../../../shared/schema';
import { TIMEBASE } from '../../../shared/schema';
import {
  clipsOf,
  isLocked,
  keyMoveProblem,
  moveKeys,
  moveLayerTo,
  rippleTrim,
  rippleTrimPlan,
  setAudioSpans,
  setSpans,
  spanProblem,
  type AudioClip,
  type AudioSpan,
  type AudioTrack,
  type AudioTrackKind,
  type KeyRef,
  type Span,
  type TrimPlan,
} from '../../../shared/commands';
import { Waveform } from '../../audio/Waveform';
import { audioSpanCheck, deleteAudio, KIND_LABEL, nudgeAudio, refuseLockedTracks, toggleTrack } from './audioActions';
import { sceneStarts, walkLayers } from '../../../shared/evaluator';
import { projectDuration, snapTick, timecode } from '../../../shared/time';
import { Button, Icon, IconButton, Select, type IconName } from '../../ui';
import { useKeyLabel } from '../../shortcuts';
import { IS_MAC } from '../../shortcuts/platform';
import { cx } from '../../ui/cx';
import { useProjectStore } from '../../state/projectStore';
import { toast } from '../../state/toastStore';
import { useEditorStore, ZOOM } from './editorStore';
import { isFiltering, matchesAudio, matchesLayer, NO_FILTER, selectedAmong, TRACK_TYPES } from './trackFilter';
import { ValueGraph } from './ValueGraph';
import { graphBus } from './valueGraphBus';
import { labelFor, layerName, refuseLocked, setLockedFor, setVisibleFor } from './editorActions';
import {
  addKeyAtPlayhead,
  clearRange,
  closeGapAtPlayhead,
  deleteAny,
  rippleDeleteSelected,
  reportRippleTrim,
  rippleTrimLabel,
  nudgeClips,
  nudgeKeys,
  pause,
  seek,
  setInPoint,
  setOutPoint,
  splitAtPlayhead,
  toggleSnap,
} from './timelineActions';

const HEADER_W = 200;
const ROW_H = 28;

interface SubRow {
  id: string;
  label: string;
  match: (prop: string) => boolean;
  keys: { t: number; refs: KeyRef[]; hold: boolean; text?: string }[];
}

/**
 * A selected character layer's part and swap key tracks, one row per part and per swap set, labelled by name
 * (CHAR-02, CHAR-03). Swap keys are hold keys: drawn as squares with the variant's name.
 */
function characterRows(doc: ProjectDocument, l: Layer): SubRow[] {
  const rig = l.kind === 'character' && l.characterId !== undefined ? doc.entities.characters[l.characterId]?.rig : undefined;
  if (!rig) return [];
  const rows: SubRow[] = [];
  const add = (id: string, label: string, match: (prop: string) => boolean, text?: (value: number | string) => string) => {
    const byT = new Map<number, SubRow['keys'][number]>();
    for (const [prop, track] of Object.entries(l.anim)) {
      if (!match(prop)) continue;
      for (const k of track.keys) {
        const at = byT.get(k.t) ?? { t: k.t, refs: [], hold: !!text, ...(text ? { text: text(k.value) } : {}) };
        at.refs.push({ layerId: l.id, prop, keyId: k.id });
        byT.set(k.t, at);
      }
    }
    if (byT.size > 0) rows.push({ id, label, match, keys: [...byT.values()].sort((a, b) => a.t - b.t) });
  };
  for (const id of [...rig.drawOrder].reverse()) {
    const part = rig.parts[id];
    if (part) add(`part.${id}`, part.name, (p) => p.startsWith(`part.${id}.`));
  }
  for (const set of Object.values(rig.swapSets))
    add(`swap.${set.id}`, set.name, (p) => p === `swap.${set.id}`, (v) => set.variants.find((x) => x.id === v)?.name ?? '?');
  return rows;
}
const SNAP_PX = 6;
const EDGE_PX = 6;
const PAD_PX = 40;
/** Most ruler labels drawn, so a very long project cannot stall the timeline (SECURITY §3). 2000 is an assumption [A]. */
const MAX_LABELS = 2000;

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

/** Audio tracks keep their type colour and icon everywhere (DESIGN_SYSTEM §8); rows are 40 px. */
const AUDIO_ICON: Record<AudioTrackKind, IconName> = { voiceover: 'voice', music: 'music', sfx: 'sfx' };
const AUDIO_COLOR: Record<AudioTrackKind, string> = { voiceover: 'var(--ms-track-voiceover)', music: 'var(--ms-track-music)', sfx: 'var(--ms-track-sound-effect)' };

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
  // `base` is the document when the drag began: previews apply to it, so checks must use it too (DEC-043).
  // `ripple`: a ripple trim of the end edge (TIME-10), fixed at the press; `plan` is the last one applied.
  | { kind: 'clip'; edge: 'move' | 'start' | 'end'; ripple: boolean; plan?: TrimPlan; ids: string[]; x0: number; spans: Span[]; started: boolean; problem: string | null; label: string; base: ProjectDocument }
  | { kind: 'aclip'; edge: 'move' | 'start' | 'end'; ids: string[]; x0: number; spans: AudioSpan[]; started: boolean; problem: string | null; label: string; base: ProjectDocument }
  | { kind: 'keys'; refs: KeyRef[]; x0: number; first: number; started: boolean; problem: string | null; base: ProjectDocument }
  | { kind: 'track'; id: string; y0: number; parentId: string | null; from: number; to: number };

export function Timeline({ doc }: { doc: ProjectDocument }) {
  const { keyLabel, keyHint } = useKeyLabel();
  const pps = useEditorStore((s) => s.zoom);
  const selection = useEditorStore((s) => s.selection);
  const clipSel = useEditorStore((s) => s.clips);
  const keySel = useEditorStore((s) => s.keys);
  const snap = useEditorStore((s) => s.snap);
  const view = useEditorStore((s) => s.timelineView);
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
    for (const c of Object.values(doc.entities.clips)) {
      const list = m.get(c.layerId);
      if (list) list.push(c);
      else m.set(c.layerId, [c]);
    }
    return m;
  }, [doc]);
  const audioTrackSel = useEditorStore((s) => s.audioTrack);
  const audioTracks = useMemo(() => doc.order.audioTracks.map((id) => doc.entities.audioTracks[id]).filter((t): t is AudioTrack => !!t), [doc]);
  const audioByTrack = useMemo(() => {
    const m = new Map<string, AudioClip[]>();
    for (const c of Object.values(doc.entities.audioClips)) {
      const list = m.get(c.audioTrackId);
      if (list) list.push(c);
      else m.set(c.audioTrackId, [c]);
    }
    return m;
  }, [doc]);
  // Keys by time, per layer: one diamond per time.
  const keyGroups = useMemo(() => {
    const m = new Map<string, Map<number, KeyRef[]>>();
    for (const l of Object.values(doc.entities.layers)) {
      const g = new Map<number, KeyRef[]>();
      for (const [prop, track] of Object.entries(l.anim))
        for (const k of track.keys) {
          const list = g.get(k.t);
          const ref = { layerId: l.id, prop, keyId: k.id };
          if (list) list.push(ref);
          else g.set(k.t, [ref]);
        }
      m.set(l.id, g);
    }
    return m;
  }, [doc]);
  // The filter only chooses which tracks are drawn; edits, snapping and solo still see all of them (TIME-11).
  const filter = useEditorStore((s) => s.trackFilter);
  const filterBox = useRef<HTMLInputElement>(null);
  const filtering = isFiltering(filter);
  const shownRows = filtering ? rows.filter((r) => matchesLayer(filter, r.layer)) : rows;
  const shownAudio = filtering ? audioTracks.filter((t) => matchesAudio(filter, t)) : audioTracks;
  const trackCount = rows.length + audioTracks.length;
  const shownCount = shownRows.length + shownAudio.length;
  const selectedOut = filtering
    ? selectedAmong(
        doc,
        {
          layers: rows.filter((r) => !shownRows.includes(r)).map((r) => r.layer.id),
          audioTracks: audioTracks.filter((t) => !shownAudio.includes(t)).map((t) => t.id),
        },
        { selection, audioTrack: audioTrackSel, clips: clipSel, keys: keySel },
      )
    : 0;
  const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
  // The button pressed goes away, so focus moves to the name box.
  const clearFilter = () => {
    useEditorStore.getState().setTrackFilter(NO_FILTER);
    filterBox.current?.focus();
  };
  const x = (tick: number) => (tick / TIMEBASE) * pps;
  const width = x(total) + PAD_PX;
  const project = () => useProjectStore.getState();
  const editor = () => useEditorStore.getState();
  const keySet = new Set(keySel.map((k) => k.keyId));

  /** Tick under the pointer, from the scroll area's content origin. */
  const tickAt = (clientX: number): number => {
    const el = scroller.current!;
    const r = el.getBoundingClientRect();
    return ((clientX - r.left - HEADER_W + el.scrollLeft) / pps) * TIMEBASE;
  };

  /** With snapping on (and Alt up), the nearest edge within SNAP_PX of a tick, or null. */
  const edgeNear = (tick: number, exclude: ReadonlySet<string>, alt: boolean): number | null => {
    if (!snap || alt) return null;
    const targets = [0, total, editor().playhead, ...scenes.map((s) => s.start)];
    if (doc.range) targets.push(doc.range.in, doc.range.out);
    for (const c of Object.values(doc.entities.clips)) if (!exclude.has(c.id)) targets.push(c.start, c.start + c.duration);
    for (const c of Object.values(doc.entities.audioClips)) if (!exclude.has(c.id)) targets.push(c.start, c.start + c.duration);
    let best: number | null = null;
    for (const target of targets) if (Math.abs(x(target) - x(tick)) <= SNAP_PX && (best === null || Math.abs(target - tick) < Math.abs(best - tick))) best = target;
    return best;
  };

  /** Snaps a tick to frames, and with snapping on to nearby edges (within SNAP_PX). */
  const snapTo = (tick: number, exclude: ReadonlySet<string>, alt: boolean): number => edgeNear(tick, exclude, alt) ?? snapTick(tick, fps);

  /**
   * How far a moved span goes: to the nearer edge that either of its ends can snap to (TIME-02 AC2), else with
   * its start on a frame. Comparing an edge snap with the other end's frame rounding would drop every edge
   * snap further than half a frame (DEV-161).
   */
  const moveDelta = (start: number, length: number, raw: number, exclude: ReadonlySet<string>, alt: boolean): number => {
    const head = edgeNear(start + raw, exclude, alt);
    const tail = edgeNear(start + length + raw, exclude, alt);
    const deltas = [head === null ? null : head - start, tail === null ? null : tail - (start + length)].filter((v): v is number => v !== null);
    if (deltas.length === 0) return snapTick(start + raw, fps) - start;
    return deltas.reduce((a, b) => (Math.abs(b - raw) < Math.abs(a - raw) ? b : a));
  };

  // ---- pointer handling ----

  function startScrub(e: ReactPointerEvent<HTMLElement>) {
    if (e.button !== 0) return;
    if (editor().playing) pause();
    // The ruler and the empty track area cannot take focus, so the press would leave it on the page and the edit
    // shortcuts (Mod+C, Mod+V, Mod+D, Delete) would do nothing; the timeline takes it instead (KI-36).
    e.currentTarget.closest<HTMLElement>('[data-testid="timeline"]')?.focus({ preventScroll: true });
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
    // With Mod the end edge wins, so a clip too narrow for two edge zones can still be ripple trimmed (TIME-10).
    const ripple = (IS_MAC ? e.metaKey : e.ctrlKey || e.metaKey) && r.right - e.clientX < EDGE_PX;
    const edge = ripple ? 'end' : e.clientX - r.left < EDGE_PX ? 'start' : r.right - e.clientX < EDGE_PX ? 'end' : 'move';
    let ids = editor().clips;
    if (e.shiftKey) {
      editor().selectClips(ids.includes(clipId) ? ids.filter((x2) => x2 !== clipId) : [...ids, clipId]);
      return;
    }
    if (!ids.includes(clipId) || edge !== 'move') ids = [clipId];
    editor().select([c.layerId]);
    editor().selectClips(ids);
    el.setPointerCapture(e.pointerId);
    const spans = ids.map((id) => doc.entities.clips[id]).filter((cl) => cl).map((cl) => ({ id: cl!.id, start: cl!.start, duration: cl!.duration }));
    const verb = edge === 'move' ? 'Move' : 'Trim';
    const label = ripple ? rippleTrimLabel(doc, c.layerId) : spans.length === 1 ? `${verb} clip of “${layerName(doc, c.layerId)}”` : `${verb} ${spans.length} clips`;
    drag.current = { kind: 'clip', edge, ripple, ids, x0: e.clientX, spans, started: false, problem: null, label, base: doc };
  }

  /** Selects an audio clip (Shift adds or removes it) and its track. */
  function selectAudioClip(clipId: string, toggle: boolean): string[] {
    const c = doc.entities.audioClips[clipId]!;
    const ids = editor().clips;
    if (toggle) {
      editor().selectClips(ids.includes(clipId) ? ids.filter((x2) => x2 !== clipId) : [...ids, clipId]);
      return [];
    }
    const next = ids.includes(clipId) ? ids : [clipId];
    editor().select([]);
    editor().selectAudioTrack(c.audioTrackId);
    editor().selectClips(next);
    return next;
  }

  function startAudioClip(e: ReactPointerEvent<HTMLElement>, clipId: string) {
    if (e.button !== 0) return;
    e.stopPropagation();
    if (!doc.entities.audioClips[clipId]) return;
    const el = e.currentTarget as HTMLElement;
    const r = el.getBoundingClientRect();
    const edge = e.clientX - r.left < EDGE_PX ? 'start' : r.right - e.clientX < EDGE_PX ? 'end' : 'move';
    let ids = selectAudioClip(clipId, e.shiftKey);
    if (e.shiftKey) return;
    // Audio clips move together; visual clips in the selection stay where they are.
    ids = edge === 'move' ? ids.filter((id) => doc.entities.audioClips[id]) : [clipId];
    if (edge !== 'move') editor().selectClips(ids);
    el.setPointerCapture(e.pointerId);
    const spans = ids.map((id) => doc.entities.audioClips[id]!).map((c) => ({ id: c.id, start: c.start, duration: c.duration, trimIn: c.trimIn }));
    const verb = edge === 'move' ? 'Move' : 'Trim';
    drag.current = { kind: 'aclip', edge, ids, x0: e.clientX, spans, started: false, problem: null, label: spans.length === 1 ? `${verb} audio clip` : `${verb} ${spans.length} audio clips`, base: doc };
  }

  const onAudioClipKey = (e: KeyboardEvent<HTMLElement>, clipId: string) => {
    if (e.altKey && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
      e.preventDefault();
      e.stopPropagation();
      if (!editor().clips.includes(clipId)) selectAudioClip(clipId, false);
      nudgeAudio(editor().clips.filter((id) => doc.entities.audioClips[id]), (e.key === 'ArrowLeft' ? -1 : 1) * (e.shiftKey ? fps : 1));
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      e.stopPropagation();
      selectAudioClip(clipId, e.shiftKey);
    } else if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      e.stopPropagation();
      if (!editor().clips.includes(clipId)) selectAudioClip(clipId, false);
      deleteAudio(editor().clips.filter((id) => doc.entities.audioClips[id]));
    }
  };

  /** Selects the keys at a time on a layer (Shift adds or removes them); returns the selection to drag. */
  function selectKeysAt(layerId: string, t: number, toggle: boolean, match?: (prop: string) => boolean): KeyRef[] | null {
    const here = (keyGroups.get(layerId)?.get(t) ?? []).filter((r) => !match || match(r.prop));
    if (here.length === 0) return null;
    let refs = editor().keys;
    const all = here.every((k) => keySet.has(k.keyId));
    if (toggle) {
      editor().selectKeys(all ? refs.filter((r) => !here.some((h) => h.keyId === r.keyId)) : [...refs, ...here.filter((h) => !keySet.has(h.keyId))]);
      return null;
    }
    if (!all) refs = here;
    editor().select([layerId]);
    editor().selectKeys(refs);
    return refs;
  }

  function startKey(e: ReactPointerEvent<HTMLElement>, layerId: string, t: number, match?: (prop: string) => boolean) {
    if (e.button !== 0) return;
    e.stopPropagation();
    const refs = selectKeysAt(layerId, t, e.shiftKey, match);
    if (!refs) return;
    seek(t);
    let first = Infinity;
    for (const r of refs) {
      const k = doc.entities.layers[r.layerId]?.anim[r.prop]?.keys.find((kk) => kk.id === r.keyId);
      if (k && k.t < first) first = k.t;
    }
    if (!Number.isFinite(first)) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    drag.current = { kind: 'keys', refs, x0: e.clientX, first, started: false, problem: null, base: doc };
  }

  /** Keyboard use of a key diamond: Enter or Space selects (Shift adds), Alt+arrows move by a frame (Shift: 1 s). */
  const onKeyKey = (e: KeyboardEvent<HTMLElement>, layerId: string, t: number, match?: (prop: string) => boolean) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      e.stopPropagation();
      if (selectKeysAt(layerId, t, e.shiftKey, match)) seek(t);
    } else if (e.altKey && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
      e.preventDefault();
      e.stopPropagation();
      const here = (keyGroups.get(layerId)?.get(t) ?? []).filter((r) => !match || match(r.prop));
      if (!here.every((k) => keySet.has(k.keyId))) selectKeysAt(layerId, t, false, match);
      nudgeKeys((e.key === 'ArrowLeft' ? -1 : 1) * (e.shiftKey ? fps : 1));
    }
  };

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
    if (d.kind === 'aclip') return moveAudio(d, dx, e.altKey);
    if (!d.started) {
      if (Math.abs(dx) < 3) return;
      const layers: string[] = [];
      if (d.kind === 'clip') {
        for (const sp of d.spans) {
          const c = d.base.entities.clips[sp.id];
          if (c) layers.push(c.layerId);
        }
      } else for (const r of d.refs) layers.push(r.layerId);
      if (refuseLocked(d.base, [...new Set(layers)])) {
        drag.current = null;
        return;
      }
      project().begin(d.kind === 'clip' ? d.label : d.refs.length === 1 ? 'Move key' : `Move ${d.refs.length} keys`);
      d.started = true;
    }
    const deltaRaw = (dx / pps) * TIMEBASE;
    if (d.kind === 'keys') {
      const delta = snapTo(d.first + deltaRaw, new Set(), e.altKey) - d.first;
      const problem = keyMoveProblem(d.base, d.refs, delta);
      d.problem = problem;
      if (!problem) project().preview(moveKeys(d.refs, delta));
      return;
    }
    const exclude = new Set(d.ids);
    if (d.ripple) {
      const s = d.spans[0]!;
      // The later clips move with the edge, so they are not snap targets.
      for (const c of clipsOf(d.base, d.base.entities.clips[s.id]!.layerId)) if (c.start > s.start) exclude.add(c.id);
      const end = Math.max(snapTo(s.start + s.duration + deltaRaw, exclude, e.altKey), s.start + frame);
      const plan = rippleTrimPlan(d.base, s.id, Math.round(end - s.start), Math.round(frame));
      d.problem = plan.problem;
      if (!plan.problem) {
        project().preview(rippleTrim(plan));
        d.plan = plan;
      }
      return;
    }
    let spans: Span[];
    if (d.edge === 'move') {
      const lead = d.spans[0]!;
      const use = moveDelta(lead.start, lead.duration, deltaRaw, exclude, e.altKey);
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
    const problem = spanProblem(d.base, spans, Math.round(frame));
    d.problem = problem;
    if (!problem) project().preview(setSpans(spans));
  }

  /** Audio clip drag: move keeps the source offset; a start trim moves trimIn with the start (AUDIO-02). */
  function moveAudio(d: Extract<Drag, { kind: 'aclip' }>, dx: number, alt: boolean) {
    if (!d.started) {
      if (Math.abs(dx) < 3) return;
      if (refuseLockedTracks(d.base, d.ids.map((id) => d.base.entities.audioClips[id]!.audioTrackId))) {
        drag.current = null;
        return;
      }
      project().begin(d.label);
      d.started = true;
    }
    const deltaRaw = (dx / pps) * TIMEBASE;
    const exclude = new Set(d.ids);
    let spans: AudioSpan[];
    if (d.edge === 'move') {
      const lead = d.spans[0]!;
      const use = moveDelta(lead.start, lead.duration, deltaRaw, exclude, alt);
      spans = d.spans.map((s) => ({ ...s, start: s.start + use }));
    } else {
      const s = d.spans[0]!;
      if (d.edge === 'start') {
        const start = Math.min(snapTo(s.start + deltaRaw, exclude, alt), s.start + s.duration - frame);
        spans = [{ id: s.id, start, duration: s.start + s.duration - start, trimIn: s.trimIn + (start - s.start) }];
      } else {
        const end = Math.max(snapTo(s.start + s.duration + deltaRaw, exclude, alt), s.start + frame);
        spans = [{ ...s, duration: end - s.start }];
      }
    }
    spans = spans.map((s) => ({ ...s, start: Math.round(s.start), duration: Math.round(s.duration), trimIn: Math.round(s.trimIn) }));
    const problem = audioSpanCheck(d.base, spans);
    d.problem = problem;
    if (!problem) project().preview(setAudioSpans(spans));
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
    let reported = false;
    if (project().commit()) {
      if (d.kind === 'clip' && d.ripple && d.plan) {
        reportRippleTrim(d.label, d.plan, d.problem);
        reported = true;
      } else editor().announce(project().past.at(-1)?.label ?? '');
    }
    // The last position that was refused is reported, never dropped silently (TIME-02 AC3).
    if (d.problem && !reported) toast({ tone: 'warning', title: d.problem });
  }

  const onClipKey = (e: KeyboardEvent<HTMLElement>, clipId: string) => {
    if (e.altKey && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
      e.preventDefault();
      e.stopPropagation();
      if (!editor().clips.includes(clipId)) {
        editor().select([doc.entities.clips[clipId]!.layerId]);
        editor().selectClips([clipId]);
      }
      nudgeClips((e.key === 'ArrowLeft' ? -1 : 1) * (e.shiftKey ? fps : 1));
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      e.stopPropagation();
      editor().select([doc.entities.clips[clipId]!.layerId]);
      editor().selectClips([clipId]);
    }
  };

  // ---- render ----
  const rulerTicks = useMemo(() => {
    // A label every 1, 2, 5, 10, 30 or 60 s, whichever keeps labels at least 70 px apart.
    // Never more than MAX_LABELS labels, however long the project.
    const minStep = total / TIMEBASE / MAX_LABELS;
    const step = [1, 2, 5, 10, 30, 60, 300, 600, 1800, 3600].find((s) => s * pps >= 70 && s >= minStep) ?? Math.ceil(minStep / 3600) * 3600;
    const out: number[] = [];
    for (let s = 0; s * TIMEBASE <= total; s += step) out.push(s);
    return out;
  }, [pps, total]);

  return (
    <section aria-label="Timeline" className="flex h-260 shrink-0 flex-col border-t border-line-subtle bg-panel outline-none" data-testid="timeline" tabIndex={-1}>
      <div className="flex h-36 shrink-0 items-center gap-4 border-b border-line-subtle px-8" role="toolbar" aria-label="Timeline tools">
        <IconButton icon="split" label={keyLabel('Split at playhead', 'timeline.split')} onClick={splitAtPlayhead} />
        <IconButton icon="trash" label={keyLabel('Delete', 'edit.delete')} onClick={deleteAny} />
        {view === 'dope' ? (
          <>
            <button
              type="button"
              title="Ripple delete: delete the selected clips and move the later clips on the same track earlier. Keys and audio do not move."
              className="h-28 shrink-0 whitespace-nowrap rounded-md px-8 text-label text-fg-2 hover:bg-raised"
              onClick={() => void rippleDeleteSelected()}
            >
              Ripple delete
            </button>
            <button
              type="button"
              title="Close gap: move the later clips on the selected track earlier to meet the previous clip. Keys and audio do not move."
              className="h-28 shrink-0 whitespace-nowrap rounded-md px-8 text-label text-fg-2 hover:bg-raised"
              onClick={() => void closeGapAtPlayhead()}
            >
              Close gap
            </button>
          </>
        ) : null}
        <IconButton icon="keyframe" label={keyLabel('Add keyframe', 'keyframe.add')} disabled={selection.length === 0} onClick={() => addKeyAtPlayhead()} />
        <button
          type="button"
          aria-pressed={snap}
          onClick={toggleSnap}
          className={cx('flex h-28 items-center gap-6 rounded-md px-8 text-label hover:bg-raised', snap ? 'text-accent-text' : 'text-fg-3')}
          title={keyLabel('Snapping', 'timeline.snap')}
        >
          <Icon name="snap" size={14} />
          Snap
        </button>
        <span className="mx-4 h-20 w-px bg-line-subtle" aria-hidden="true" />
        <IconButton icon="inPoint" label={keyLabel('Set in point', 'timeline.inPoint')} onClick={setInPoint} />
        <IconButton icon="outPoint" label={keyLabel('Set out point', 'timeline.outPoint')} onClick={setOutPoint} />
        <IconButton icon="clearRange" label={keyLabel('Clear range', 'timeline.clearRange')} disabled={!doc.range} onClick={clearRange} />
        <span className="min-w-0 truncate text-label text-fg-3" data-testid="range-label">
          {doc.range ? `Range ${timecode(doc.range.in, fps)} – ${timecode(doc.range.out, fps)}` : 'No range'}
        </span>
        <div className="flex-1" />
        <div role="group" aria-label="Timeline view" className="flex items-center rounded-md border border-line-subtle p-2">
          {(['dope', 'curves'] as const).map((v) => (
            <button
              key={v}
              type="button"
              aria-pressed={view === v}
              title={v === 'dope' ? 'Dope sheet: keys and clips over time' : 'Curves: one property as a value curve'}
              onClick={() => editor().setTimelineView(v)}
              className={cx('h-28 shrink-0 whitespace-nowrap rounded-sm px-8 text-label', view === v ? 'bg-raised text-fg' : 'text-fg-3 hover:bg-raised')}
            >
              {v === 'dope' ? 'Dope sheet' : 'Curves'}
            </button>
          ))}
        </div>
        {view === 'curves' ? (
          <>
            <IconButton icon="zoomOut" label="Zoom graph out (−)" onClick={() => graphBus.send({ type: 'zoom', factor: 1.5 })} />
            <IconButton icon="zoomIn" label="Zoom graph in (+)" onClick={() => graphBus.send({ type: 'zoom', factor: 1 / 1.5 })} />
            <button type="button" title="Fit graph" aria-label="Fit graph" className="h-28 shrink-0 whitespace-nowrap rounded-md px-8 text-label text-fg-2 hover:bg-raised" onClick={() => graphBus.send({ type: 'fit' })}>
              Fit
            </button>
            <button type="button" title="Fit selected key" aria-label="Fit selected" className="h-28 shrink-0 whitespace-nowrap rounded-md px-8 text-label text-fg-2 hover:bg-raised" onClick={() => graphBus.send({ type: 'fitKey' })}>
              Fit selected
            </button>
          </>
        ) : (
          <>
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
          </>
        )}
      </div>
      {view === 'curves' ? (
        <ValueGraph doc={doc} />
      ) : (
      <div ref={scroller} className="relative min-h-0 flex-1 overflow-auto" onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
        <div className="relative" style={{ width: HEADER_W + width, minHeight: '100%' }}>
          {/* Ruler: scene segments and time labels; press or drag to move the playhead. */}
          <div className="sticky top-0 z-20 flex h-40 bg-panel">
            <div className="sticky left-0 z-30 flex shrink-0 flex-col border-b border-r border-line-subtle bg-panel px-4 text-[11px] text-fg-3" style={{ width: HEADER_W }}>
              <span className="h-13 truncate px-4 leading-[13px]" data-testid="track-count">
                {filtering
                  ? `${trackCount - shownCount} filtered out${selectedOut > 0 ? ` · ${selectedOut} selected` : ''}`
                  : `${plural(trackCount, 'track')} · ${plural(scenes.length, 'scene')}`}
              </span>
              <span className="sr-only" aria-live="polite" data-testid="filter-status">
                {!filtering
                  ? // No count here: adding or deleting a track with no filter must not be announced by this region.
                    'All tracks shown'
                  :`${shownCount === 0 ? 'No tracks match' : `${shownCount} of ${plural(trackCount, 'track')} shown`}${selectedOut > 0 ? `, ${selectedOut} filtered out with a selection` : ''}`}
              </span>
              <div className="flex h-26 items-center gap-4">
                <input
                  ref={filterBox}
                  type="search"
                  value={filter.name}
                  onChange={(e) => editor().setTrackFilter({ name: e.target.value })}
                  onKeyDown={(e) => {
                    // Esc while an input method is composing belongs to it (Khmer, Korean).
                    if (e.key !== 'Escape' || e.nativeEvent.isComposing || filter.name === '') return;
                    e.preventDefault();
                    e.stopPropagation();
                    editor().setTrackFilter({ name: '' });
                  }}
                  placeholder="Filter tracks"
                  aria-label="Filter tracks"
                  className="h-26 min-w-0 flex-1 rounded-md border border-line bg-app px-6 text-label text-fg placeholder:text-fg-muted focus:border-accent focus-visible:-outline-offset-2! [&::-webkit-search-cancel-button]:appearance-none"
                />
                {/* The focus ring is drawn inside these controls, so it does not cover the status line above them. */}
                <Select compact aria-label="Track type" className="w-72 shrink-0 focus-visible:-outline-offset-2!" value={filter.type} options={TRACK_TYPES} onChange={(type) => editor().setTrackFilter({ type })} />
                {filtering ? <IconButton icon="close" label="Clear track filter" className="h-26! w-26! focus-visible:-outline-offset-2!" onClick={clearFilter} /> : null}
              </div>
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
            {shownRows.map((row) => {
              const l = row.layer;
              const locked = isLocked(doc, l.id);
              const selected = selection.includes(l.id);
              const groups = keyGroups.get(l.id) ?? new Map<number, KeyRef[]>();
              const dropHere = trackDrop?.id === l.id;
              const subRows = selected && selection.length === 1 ? characterRows(doc, l) : [];
              return (
                <Fragment key={l.id}>
                <li className={cx('flex h-28 border-b border-line-subtle', selected && 'bg-[color-mix(in_srgb,var(--color-accent)_8%,transparent)]')} data-track={l.id}>
                  <div
                    className={cx('sticky left-0 z-10 flex shrink-0 items-center gap-4 border-r border-line-subtle bg-panel pr-4', selected && 'shadow-[inset_2px_0_0_var(--color-accent)]', dropHere && 'outline outline-1 outline-accent')}
                    style={{ width: HEADER_W, paddingLeft: 6 + row.depth * 12 }}
                  >
                    {l.kind !== 'camera' && !filtering ? (
                      <span
                        className="flex h-20 w-12 cursor-grab items-center justify-center text-fg-muted"
                        onPointerDown={(e) => startTrack(e, row)}
                        title={`Drag to reorder (or select the layer and press ${keyHint('layer.backward')} or ${keyHint('layer.forward')})`}
                        aria-hidden="true"
                      >
                        <Icon name="grip" size={12} />
                      </span>
                    ) : (
                      // No drag while filtering: the landing place could be a track that is not drawn.
                      <span className="h-20 w-12" title={l.kind === 'camera' ? undefined : 'Clear the filter to reorder by dragging'} aria-hidden="true" />
                    )}
                    <Icon name={KIND_ICON[l.kind]} size={13} className="shrink-0 text-fg-3" />
                    <button
                      type="button"
                      aria-pressed={selected}
                      className={cx('min-w-0 flex-1 truncate text-left text-label', l.visible ? 'text-fg' : 'text-fg-3', selected && 'font-semibold')}
                      onClick={(e) => editor().select(e.shiftKey ? [...selection, l.id] : [l.id])}
                    >
                      {l.name}
                    </button>
                    {l.kind !== 'camera' ? (
                      <button type="button" aria-label={`${l.visible ? 'Hide' : 'Show'} “${l.name}”`} className="flex h-24 w-24 items-center justify-center rounded-md text-fg-3 hover:bg-raised hover:text-fg" onClick={() => setVisibleFor([l.id], !l.visible)}>
                        <Icon name={l.visible ? 'visible' : 'hidden'} size={13} />
                      </button>
                    ) : null}
                    <button type="button" aria-label={`${l.locked ? 'Unlock' : 'Lock'} “${l.name}”`} className={cx('flex h-24 w-24 items-center justify-center rounded-md hover:bg-raised', l.locked ? 'text-warning-text' : 'text-fg-3 hover:text-fg')} onClick={() => setLockedFor([l.id], !l.locked)}>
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
                          <span
                            className="absolute inset-y-0 right-0 w-[6px] cursor-ew-resize"
                            aria-hidden="true"
                            title={`Drag to trim. ${IS_MAC ? '⌘' : 'Ctrl'}-drag to ripple trim: later clips on this track move; keys and audio do not.`}
                          />
                        </button>
                      );
                    })}
                    {[...groups].map(([t, refs]) => {
                      const sel = refs.every((r) => keySet.has(r.keyId));
                      return (
                        <button
                          key={t}
                          type="button"
                          data-key-time={t}
                          aria-label={`Keyframe of “${l.name}” at ${timecode(t, fps)}`}
                          aria-pressed={sel}
                          className="absolute top-2 z-10 flex h-24 w-24 -translate-x-1/2 items-center justify-center"
                          style={{ left: x(t) }}
                          onPointerDown={(e) => startKey(e, l.id, t)}
                          onKeyDown={(e) => onKeyKey(e, l.id, t)}
                        >
                          <span className={cx('block h-9 w-9 rotate-45 border', sel ? 'border-fg bg-warning' : 'border-[var(--color-warning-text)] bg-[color-mix(in_srgb,var(--color-warning)_60%,var(--color-panel))]')} />
                        </button>
                      );
                    })}
                  </div>
                </li>
                {subRows.map((sub) => (
                  <li key={sub.id} className="flex h-24 border-b border-line-subtle bg-[color-mix(in_srgb,var(--color-teal)_5%,transparent)]" data-subtrack={sub.id}>
                    <div className="sticky left-0 z-10 flex shrink-0 items-center gap-4 border-r border-line-subtle bg-panel pr-4 text-[11px] text-fg-2" style={{ width: HEADER_W, paddingLeft: 30 + row.depth * 12 }}>
                      <span className="truncate">{sub.label}</span>
                    </div>
                    <div className="relative" style={{ width }} onPointerDown={startScrub}>
                      {sub.keys.map((k) => {
                        const sel = k.refs.every((r) => keySet.has(r.keyId));
                        return (
                          <button
                            key={k.t}
                            type="button"
                            data-key-time={k.t}
                            aria-label={`${sub.label} keyframe of “${l.name}” at ${timecode(k.t, fps)}${k.text ? `: ${k.text}` : ''}`}
                            aria-pressed={sel}
                            className="absolute top-1 z-10 flex h-22 -translate-x-[11px] items-center gap-3"
                            style={{ left: x(k.t) }}
                            onPointerDown={(e) => startKey(e, l.id, k.t, sub.match)}
                            onKeyDown={(e) => onKeyKey(e, l.id, k.t, sub.match)}
                          >
                            <span className="flex h-22 w-22 items-center justify-center">
                              <span className={cx('block h-8 w-8 border', k.hold ? '' : 'rotate-45', sel ? 'border-fg bg-teal' : 'border-teal bg-[color-mix(in_srgb,var(--color-teal)_45%,var(--color-panel))]')} />
                            </span>
                            {k.text ? <span className="whitespace-nowrap text-[10px] text-fg-2">{k.text}</span> : null}
                          </button>
                        );
                      })}
                    </div>
                  </li>
                ))}
                </Fragment>
              );
            })}
          </ul>
          {/* Audio tracks, under the visual tracks (AUDIO-02, TIME-01 AC3). */}
          {shownAudio.length > 0 ? (
            <ul role="list" aria-label="Audio tracks" className="border-t border-line">
              {shownAudio.map((t) => {
                const color = AUDIO_COLOR[t.kind];
                const selected = audioTrackSel === t.id;
                const heard = !t.muted && (!audioTracks.some((o) => o.solo) || t.solo);
                return (
                  <li key={t.id} className={cx('flex h-40 border-b border-line-subtle', selected && 'bg-[color-mix(in_srgb,var(--color-accent)_8%,transparent)]')} data-audio-track={t.id}>
                    <div
                      className={cx('sticky left-0 z-10 flex shrink-0 items-center gap-4 border-r border-line-subtle bg-panel pl-6 pr-4', selected && 'shadow-[inset_2px_0_0_var(--color-accent)]')}
                      style={{ width: HEADER_W }}
                    >
                      <span className="h-14 w-4 shrink-0 rounded-sm" style={{ background: color }} aria-hidden="true" />
                      <Icon name={AUDIO_ICON[t.kind]} size={13} className="shrink-0 text-fg-3" />
                      <button
                        type="button"
                        aria-pressed={selected}
                        className={cx('min-w-0 flex-1 truncate text-left text-label', heard ? 'text-fg' : 'text-fg-3', selected && 'font-semibold')}
                        title={`${t.name} (${KIND_LABEL[t.kind]})`}
                        onClick={() => {
                          editor().select([]);
                          editor().selectAudioTrack(t.id);
                        }}
                      >
                        {t.name}
                      </button>
                      <button
                        type="button"
                        aria-label={`Mute “${t.name}”`}
                        aria-pressed={t.muted}
                        title="Mute"
                        className={cx('flex h-24 w-24 items-center justify-center rounded-md hover:bg-raised', t.muted ? 'text-warning-text' : 'text-fg-3 hover:text-fg')}
                        onClick={() => toggleTrack(t.id, 'muted')}
                      >
                        <Icon name={t.muted ? 'mute' : 'sfx'} size={13} />
                      </button>
                      <button
                        type="button"
                        aria-label={`Solo “${t.name}”`}
                        aria-pressed={t.solo}
                        title="Solo"
                        className={cx('flex h-24 w-24 items-center justify-center rounded-md hover:bg-raised', t.solo ? 'text-accent-text' : 'text-fg-3 hover:text-fg')}
                        onClick={() => toggleTrack(t.id, 'solo')}
                      >
                        <Icon name="solo" size={13} />
                      </button>
                      <button
                        type="button"
                        aria-label={`${t.locked ? 'Unlock' : 'Lock'} “${t.name}”`}
                        className={cx('flex h-24 w-24 items-center justify-center rounded-md hover:bg-raised', t.locked ? 'text-warning-text' : 'text-fg-3 hover:text-fg')}
                        onClick={() => toggleTrack(t.id, 'locked')}
                      >
                        <Icon name={t.locked ? 'lock' : 'unlock'} size={13} />
                      </button>
                    </div>
                    <div className="relative" style={{ width }} onPointerDown={startScrub}>
                      {(audioByTrack.get(t.id) ?? []).map((c) => {
                        const sel = clipSel.includes(c.id);
                        const asset = doc.entities.assets[c.source.assetId];
                        const name = asset?.name ?? 'Missing audio';
                        return (
                          <button
                            key={c.id}
                            type="button"
                            data-audio-clip={c.id}
                            aria-label={`Audio clip “${name}” on “${t.name}”, ${timecode(c.start, fps)} to ${timecode(c.start + c.duration, fps)}${c.gainDb !== 0 ? `, ${c.gainDb} dB` : ''}${t.locked ? ', locked' : ''}`}
                            aria-pressed={sel}
                            className={cx('absolute top-3 flex h-34 flex-col overflow-hidden rounded-sm border text-left text-[11px] text-fg', sel && 'ring-1 ring-fg', t.locked && 'opacity-60', !heard && 'opacity-50')}
                            style={{
                              left: x(c.start),
                              width: Math.max(4, x(c.duration)),
                              background: `color-mix(in srgb, ${color} ${sel ? 60 : 25}%, var(--color-panel))`,
                              borderColor: sel ? 'var(--color-fg)' : `color-mix(in srgb, ${color} 60%, transparent)`,
                              color: 'var(--color-fg)',
                            }}
                            onPointerDown={(e) => startAudioClip(e, c.id)}
                            onKeyDown={(e) => onAudioClipKey(e, c.id)}
                          >
                            <span className="truncate px-6 leading-[14px]">
                              {name}
                              {c.gainDb !== 0 ? ` · ${c.gainDb > 0 ? '+' : ''}${c.gainDb} dB` : ''}
                            </span>
                            <span className="relative min-h-0 flex-1" style={{ color }}>
                              <Waveform assetId={c.source.assetId} from={c.trimIn / TIMEBASE} to={(c.trimIn + c.duration) / TIMEBASE} className="absolute inset-0 h-full w-full" />
                            </span>
                            <span className="absolute inset-y-0 left-0 w-[6px] cursor-ew-resize" aria-hidden="true" />
                            <span className="absolute inset-y-0 right-0 w-[6px] cursor-ew-resize" aria-hidden="true" />
                          </button>
                        );
                      })}
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : null}
          {filtering && shownCount === 0 ? (
            <p className="sticky left-0 flex items-center gap-8 px-12 py-8 text-label text-fg-3" style={{ width: HEADER_W + 360 }}>
              No tracks match.
              <Button size="sm" onClick={clearFilter}>
                Clear filter
              </Button>
            </p>
          ) : null}
          {!filtering && rows.length <= 1 && audioTracks.length === 0 ? (
            <p className="sticky left-0 px-12 py-8 text-label text-fg-3" style={{ width: HEADER_W + 360 }}>
              No tracks yet. Add an image from the Assets panel to make its track here.
            </p>
          ) : null}
          <Playhead pps={pps} scroller={scroller} />
        </div>
      </div>
      )}
    </section>
  );
}

/**
 * The playhead line over the ruler and the tracks. It is its own component, so playback re-renders only it,
 * not every track (SECURITY §3). It also keeps itself in view while playing.
 */
function Playhead({ pps, scroller }: { pps: number; scroller: RefObject<HTMLDivElement | null> }) {
  const playhead = useEditorStore((s) => s.playhead);
  const playing = useEditorStore((s) => s.playing);
  const left = (playhead / TIMEBASE) * pps;
  useEffect(() => {
    const el = scroller.current;
    if (!el || !playing) return;
    if (left < el.scrollLeft || left > el.scrollLeft + el.clientWidth - HEADER_W - 20) el.scrollLeft = Math.max(0, left - 40);
  }, [left, playing, scroller]);
  return (
    <div className="pointer-events-none absolute bottom-0 top-0 z-20 w-px bg-error" style={{ left: HEADER_W + left }} data-testid="playhead" aria-hidden="true">
      <span className="absolute -left-5 top-28 block h-10 w-11 rounded-sm bg-error" />
    </div>
  );
}
