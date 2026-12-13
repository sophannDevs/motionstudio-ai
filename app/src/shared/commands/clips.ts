// Clip and range commands (TIME-02, TIME-04). Edits are checked first by a pure function that names the
// problem (TIME-02 AC3: overlaps are refused with a message); the recipe then applies them as one undo step.
// Clips stay on their own track (DD-17).
import type { Draft } from 'immer';
import type { ProjectDocument } from '../schema';
import { projectDuration } from '../time';

type Doc = Draft<ProjectDocument>;
type Recipe = (d: Doc) => void;
type Clip = ProjectDocument['entities']['clips'][string];

export interface Span {
  id: string;
  start: number;
  duration: number;
}

/** The layer's clips, by start time. */
export function clipsOf(doc: ProjectDocument, layerId: string): Clip[] {
  return Object.values(doc.entities.clips)
    .filter((c) => c.layerId === layerId)
    .sort((a, b) => a.start - b.start);
}

/**
 * Why these new spans cannot be applied, or null. A span must start at 0 or later, last at least `minDuration`
 * and end by the project's end, and must not overlap another clip on its layer.
 */
export function spanProblem(doc: ProjectDocument, spans: readonly Span[], minDuration: number): string | null {
  const end = projectDuration(doc);
  const next = new Map(spans.map((s) => [s.id, s]));
  const layers = new Set<string>();
  for (const s of spans) {
    const c = doc.entities.clips[s.id];
    if (!c) return 'That clip no longer exists.';
    if (s.start < 0) return 'A clip cannot start before 0.';
    if (s.duration < minDuration) return 'A clip must be at least one frame long.';
    if (s.start + s.duration > end) return 'A clip cannot run past the end of the project.';
    layers.add(c.layerId);
  }
  for (const layerId of layers) {
    const list = clipsOf(doc, layerId)
      .map((c) => next.get(c.id) ?? c)
      .sort((a, b) => a.start - b.start);
    for (let i = 1; i < list.length; i++) {
      const a = list[i - 1]!;
      const b = list[i]!;
      if (b.start < a.start + a.duration) return 'Clips on one track cannot overlap.';
    }
  }
  return null;
}

/** Applies new start and duration values. The caller checks spanProblem first. */
export const setSpans =
  (spans: readonly Span[]): Recipe =>
  (d) => {
    for (const s of spans) {
      const c = d.entities.clips[s.id];
      if (!c) continue;
      c.start = s.start;
      c.duration = s.duration;
    }
  };

/** Why the clip cannot be split at the tick, or null. Both halves must be at least `minDuration` long. */
export function splitProblem(doc: ProjectDocument, clipId: string, tick: number, minDuration: number): string | null {
  const c = doc.entities.clips[clipId];
  if (!c) return 'That clip no longer exists.';
  if (tick - c.start < minDuration || c.start + c.duration - tick < minDuration) return 'Move the playhead inside the clip to split it.';
  return null;
}

/** Splits a clip in two at the tick: exactly one new clip (TIME-02 AC4). */
export const splitClip =
  (clipId: string, tick: number, newClipId: string): Recipe =>
  (d) => {
    const c = d.entities.clips[clipId];
    if (!c) return;
    const end = c.start + c.duration;
    c.duration = tick - c.start;
    d.entities.clips[newClipId] = { ...JSON.parse(JSON.stringify(c)), id: newClipId, start: tick, duration: end - tick };
  };

export const deleteClips =
  (ids: readonly string[]): Recipe =>
  (d) => {
    for (const id of ids) delete d.entities.clips[id];
  };

/** The clip on the layer under the tick, if any. */
export function clipAt(doc: ProjectDocument, layerId: string, tick: number): Clip | undefined {
  return clipsOf(doc, layerId).find((c) => c.start <= tick && tick < c.start + c.duration);
}

/** Sets or clears the in/out range (TIME-04). The caller corrects values first (correctRange). */
export const setRange =
  (range: { in: number; out: number } | null): Recipe =>
  (d) => {
    if (range) d.range = { in: range.in, out: range.out };
    else delete d.range;
  };

/**
 * Corrects a proposed range into the project (REQ-02 AC4: never silently). Returns the range to apply and a
 * message when a value was changed, or null when no range is possible.
 */
export function correctRange(
  doc: ProjectDocument,
  proposed: { in: number; out: number },
  minDuration: number,
): { range: { in: number; out: number }; message: string | null } | null {
  const end = projectDuration(doc);
  if (end < minDuration) return null;
  let { in: a, out: b } = proposed;
  const notes: string[] = [];
  if (a > b) {
    [a, b] = [b, a];
    notes.push('In and out were swapped');
  }
  if (a < 0) {
    a = 0;
    notes.push('In was moved to the start');
  }
  if (b > end) {
    b = end;
    notes.push('Out was moved to the end of the project');
  }
  if (b - a < minDuration) {
    if (a + minDuration <= end) b = a + minDuration;
    else a = b - minDuration;
    notes.push('The range was widened to one frame');
  }
  return { range: { in: a, out: b }, message: notes.length ? `${notes.join('; ')}.` : null };
}
