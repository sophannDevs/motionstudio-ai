// Ripple delete, close gap and ripple trim for layer clips (TIME-09, TIME-10; DEV-192, DEV-194). They only change
// clip `start` and `duration` values and delete clips, through the writers of `clips.ts`, so nothing new is saved
// and the schema is unchanged. Only clips on the same track move: keys, audio clips, other tracks and the in/out
// range stay where they are. Each plan is a pure function that names its problem first; the recipes then apply it
// as one undo step.
import type { Draft } from 'immer';
import type { ProjectDocument } from '../schema';
import { projectDuration } from '../time';
import { clipAt, clipsOf, deleteClips, setSpans, spanProblem, type Span } from './clips';

type Doc = Draft<ProjectDocument>;
type Recipe = (d: Doc) => void;

export interface RipplePlan {
  /** The clips to delete (the selected ones that still exist). */
  deleted: string[];
  /** The later clips and where they go. */
  spans: Span[];
  /** The layers the deleted clips belong to, in the order they were found. */
  layers: string[];
  problem: string | null;
}

/** The document as it will be once the clips are gone, so a moved clip is not checked against a deleted one. */
function without(doc: ProjectDocument, ids: ReadonlySet<string>): ProjectDocument {
  const clips = Object.fromEntries(Object.entries(doc.entities.clips).filter(([id]) => !ids.has(id)));
  return { ...doc, entities: { ...doc.entities, clips } };
}

/**
 * Deleting these clips and moving each later clip on the same track earlier by the length of the deleted clips
 * before it. Gaps that were already there stay. A track with nothing after the deleted clips just loses them.
 */
export function ripplePlan(doc: ProjectDocument, clipIds: readonly string[], minDuration: number): RipplePlan {
  const deleted = [...new Set(clipIds)].filter((id) => doc.entities.clips[id]);
  if (deleted.length === 0) return { deleted: [], spans: [], layers: [], problem: 'Select a clip to ripple delete.' };
  const gone = new Set(deleted);
  const layers = [...new Set(deleted.map((id) => doc.entities.clips[id]!.layerId))];
  const spans: Span[] = [];
  for (const layerId of layers) {
    let removed = 0;
    for (const c of clipsOf(doc, layerId)) {
      if (gone.has(c.id)) removed += c.duration;
      else if (removed > 0) spans.push({ id: c.id, start: c.start - removed, duration: c.duration });
    }
  }
  const problem = spanProblem(without(doc, gone), spans, minDuration);
  return { deleted, spans, layers, problem };
}

/** Deletes the clips and moves the later ones. The caller checks `ripplePlan` and the locks first. */
export const rippleDelete =
  (plan: RipplePlan): Recipe =>
  (d) => {
    deleteClips(plan.deleted)(d);
    setSpans(plan.spans)(d);
  };

export interface GapPlan {
  /** The later clips and where they go. */
  spans: Span[];
  /** One entry per closed gap: its track and its length in ticks. */
  gaps: { layerId: string; length: number }[];
  /** Layers with no gap at the playhead, or nothing after it. */
  skipped: number;
  problem: string | null;
}

/**
 * For each layer with the playhead inside a gap (not over a clip, with a later clip on the track): the next clip
 * and every clip after it move earlier by the gap's length. The gap runs from the end of the previous clip, or from
 * 0 when there is none, up to the start of the next clip; a clip covers its start but not its end (`clipAt`), so a
 * playhead exactly at a clip's end is inside the gap.
 */
export function closeGapPlan(doc: ProjectDocument, layerIds: readonly string[], tick: number, minDuration: number): GapPlan {
  const layers = [...new Set(layerIds)].filter((id) => doc.entities.layers[id]);
  if (layers.length === 0) return { spans: [], gaps: [], skipped: 0, problem: 'Select a track to close a gap on.' };
  const spans: Span[] = [];
  const gaps: GapPlan['gaps'] = [];
  let skipped = 0;
  for (const layerId of layers) {
    const list = clipsOf(doc, layerId);
    const next = list.find((c) => c.start > tick);
    if (clipAt(doc, layerId, tick) || !next) {
      skipped++;
      continue;
    }
    const before = list.filter((c) => c.start + c.duration <= tick).at(-1);
    const from = before ? before.start + before.duration : 0;
    const length = next.start - from;
    if (length <= 0) {
      skipped++;
      continue;
    }
    gaps.push({ layerId, length });
    for (const c of list) if (c.start >= next.start) spans.push({ id: c.id, start: c.start - length, duration: c.duration });
  }
  if (gaps.length === 0) return { spans, gaps, skipped, problem: 'Put the playhead in a gap on a selected track.' };
  return { spans, gaps, skipped, problem: spanProblem(doc, spans, minDuration) };
}

/** Moves the later clips. The caller checks `closeGapPlan` and the locks first. */
export const closeGap = (plan: GapPlan): Recipe => setSpans(plan.spans);

export interface TrimPlan {
  /** The trimmed clip first, then every later clip of its track, all with their new values. */
  spans: Span[];
  /** How many later clips move. */
  moved: number;
  /** The change in the trimmed clip's length, in ticks: positive is longer. */
  delta: number;
  problem: string | null;
}

/**
 * Ripple trim (TIME-10; P12_DEV194_UI_PROPOSAL §1, §3): the clip keeps its start and gets the new length, and each
 * later clip on its track moves by the change. There is no start-edge form: a layer clip has no source offset, so
 * it would save the same document.
 */
export function rippleTrimPlan(doc: ProjectDocument, clipId: string, duration: number, minDuration: number): TrimPlan {
  const c = doc.entities.clips[clipId];
  if (!c) return { spans: [], moved: 0, delta: 0, problem: 'That clip no longer exists.' };
  const delta = duration - c.duration;
  const later = clipsOf(doc, c.layerId)
    .filter((o) => o.start > c.start)
    .map((o) => ({ id: o.id, start: o.start + delta, duration: o.duration }));
  const spans = [{ id: c.id, start: c.start, duration }, ...later];
  const moved = delta === 0 ? 0 : later.length;
  let problem: string | null;
  if (duration < minDuration) problem = 'A clip must be at least one frame long.';
  // Said first, because it is a clip the user did not touch that stops the trim.
  else if (later.some((s) => s.start + s.duration > projectDuration(doc))) problem = 'A later clip cannot run past the end of the project.';
  else problem = spanProblem(doc, spans, minDuration);
  return { spans, moved, delta, problem };
}

/** Sets the new length and moves the later clips. The caller checks `rippleTrimPlan` and the lock first. */
export const rippleTrim = (plan: TrimPlan): Recipe => setSpans(plan.spans);
