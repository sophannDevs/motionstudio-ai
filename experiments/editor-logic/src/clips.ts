// TE-01 part 3: clip commands (TIMELINE_ENGINE §3) and the activity rule (ANIMATION_ENGINE §5).
import { evalTrack } from "../../animation-engine/src/evaluate.ts";
import type { History } from "./history.ts";
import { ticksPerFrame, type Clip, type EdDoc, type EdLayer, type Result } from "./timeline.ts";

const refuse = (reason: string): Result => ({ ok: false, reason });
const layerOf = (doc: EdDoc, id: string) => doc.layers.find((l) => l.id === id);
const end = (c: { start: number; duration: number }) => c.start + c.duration;

/** True when [start, start + duration) on the layer's row would overlap a clip not in `ignore`. */
function overlaps(doc: EdDoc, layerId: string, start: number, duration: number, ignore: Set<string>): boolean {
  return doc.clips.some((c) => c.layerId === layerId && !ignore.has(c.id) && start < end(c) && c.start < start + duration);
}

/** Move one or more clips by delta ticks on their own rows: one command; if any is refused, none moves. */
export function moveClips(h: History<EdDoc>, ids: string[], delta: number, opts: { merge?: boolean } = {}): Result {
  const doc = h.doc, set = new Set(ids), moving = doc.clips.filter((c) => set.has(c.id));
  if (moving.length !== set.size) return refuse("unknown clip");
  for (const c of moving) {
    if (layerOf(doc, c.layerId)?.locked) return refuse(`layer of ${c.id} locked`);
    if (c.start + delta < 0) return refuse(`${c.id} would start before 0`);
    if (overlaps(doc, c.layerId, c.start + delta, c.duration, set)) return refuse(`${c.id} would overlap`);
  }
  // The label names the clips, so only repeated nudges of the same clips merge (TIMELINE_ENGINE §3).
  h.commit(`Move ${[...set].sort().join(",")}`, (d) => { for (const c of d.clips) if (set.has(c.id)) c.start += delta; }, opts);
  return { ok: true };
}

/** Trim the start or end edge to tick t. Audio also moves trimIn and may not pass the source's start or end. */
export function trim(h: History<EdDoc>, id: string, edge: "start" | "end", t: number): Result {
  const doc = h.doc, c = doc.clips.find((x) => x.id === id), f = ticksPerFrame(doc.fps);
  if (!c) return refuse("unknown clip");
  const l = layerOf(doc, c.layerId)!;
  if (l.locked) return refuse("layer locked");
  const start = edge === "start" ? t : c.start, stop = edge === "end" ? t : end(c);
  if (stop - start < f) return refuse("shorter than one frame");
  if (start < 0) return refuse("before 0");
  if (overlaps(doc, c.layerId, start, stop - start, new Set([id]))) return refuse("would overlap");
  const trimIn = l.audio ? c.trimIn + (start - c.start) : c.trimIn;
  if (l.audio && (trimIn < 0 || trimIn + (stop - start) > (c.sourceDuration ?? Infinity))) return refuse("past the audio source");
  h.commit("Trim clip", (d) => { const x = d.clips.find((y) => y.id === id)!; x.start = start; x.duration = stop - start; x.trimIn = trimIn; });
  return { ok: true };
}

/** Delete clips; the layer's keys stay (they belong to the layer). */
export function deleteClips(h: History<EdDoc>, ids: string[]): Result {
  const set = new Set(ids);
  for (const c of h.doc.clips) if (set.has(c.id) && layerOf(h.doc, c.layerId)?.locked) return refuse("layer locked");
  if (!h.commit("Delete clips", (d) => { d.clips = d.clips.filter((c) => !set.has(c.id)); })) return refuse("nothing to delete");
  return { ok: true };
}

/** Paste copies at the playhead on the source clips' own rows, keeping their relative offsets; new IDs. */
export function paste(h: History<EdDoc>, copied: Clip[], at: number, newIds: string[]): Result {
  if (copied.length === 0) return refuse("clipboard empty");
  const first = Math.min(...copied.map((c) => c.start));
  const placed = copied.map((c, i) => ({ ...c, id: newIds[i]!, start: at + (c.start - first) }));
  for (const p of placed) {
    if (layerOf(h.doc, p.layerId)?.locked) return refuse("layer locked");
    if (overlaps(h.doc, p.layerId, p.start, p.duration, new Set()) || placed.some((q) => q !== p && q.layerId === p.layerId && p.start < end(q) && q.start < end(p))) return refuse("no free gap at the playhead");
  }
  h.commit("Paste clips", (d) => { d.clips.push(...placed); });
  return { ok: true };
}

/** ANIMATION_ENGINE §5: visible with every group above; a clip covers t (the camera needs none); opacity above 0. */
export function isDrawn(doc: EdDoc, layer: EdLayer, t: number, isCamera = false): boolean {
  for (let l: EdLayer | undefined = layer; l; l = l.parentId ? layerOf(doc, l.parentId) : undefined) if (l.visible === false) return false;
  if (!isCamera && !doc.clips.some((c) => c.layerId === layer.id && c.start <= t && t < end(c))) return false;
  return evalTrack(layer.keys.opacity, t, layer.base.opacity ?? 1) > 0;
}
