// TE-01 part 2: timeline commands in integer ticks (TIMELINE_ENGINE §2, §6), on top of the History.
import { TICKS_PER_SECOND, type Rate } from "../../animation-engine/src/time.ts";
import { evalTrack, type Key, type Prop } from "../../animation-engine/src/evaluate.ts";
import type { History } from "./history.ts";

export const PROPS: Prop[] = ["x", "y", "rotation", "scaleX", "scaleY", "opacity"];
const DEFAULTS: Record<Prop, number> = { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1, opacity: 1 };

export type Clip = {
  id: string; layerId: string; name: string; start: number; duration: number; // ticks
  transition: string | null; fadeIn: number; fadeOut: number; trimIn: number;
  sourceDuration?: number; // audio: length of the source media, in ticks
};
export type EdLayer = {
  id: string; name: string; locked: boolean; audio: boolean;
  visible?: boolean; parentId?: string; // groups: a layer is drawn only if every group above it is visible
  base: Partial<Record<Prop, number>>; keys: Partial<Record<Prop, Key[]>>;
};
export type EdDoc = { fps: Rate; durationTicks: number; layers: EdLayer[]; clips: Clip[]; range: { in: number; out: number } | null };
export type Result = { ok: true } | { ok: false; reason: string };

const refuse = (reason: string): Result => ({ ok: false, reason });
export const ticksPerFrame = (fps: Rate) => (TICKS_PER_SECOND * fps.den) / fps.num;
export const sec = (s: number) => Math.round(s * TICKS_PER_SECOND);
/** Snap to the nearest frame start and clamp to [0, duration] (TIMELINE_ENGINE §6). */
export function snap(doc: EdDoc, t: number): number {
  const f = ticksPerFrame(doc.fps);
  return Math.min(Math.max(0, Math.round(t / f) * f), doc.durationTicks);
}

export function setIn(h: History<EdDoc>, t: number): Result {
  const i = snap(h.doc, t), o = h.doc.range?.out ?? h.doc.durationTicks;
  if (i >= o) return refuse("in must be before out");
  h.commit("Set in point", (d) => { d.range = { in: i, out: o }; });
  return { ok: true };
}
export function setOut(h: History<EdDoc>, t: number): Result {
  const o = snap(h.doc, t), i = h.doc.range?.in ?? 0;
  if (o <= i) return refuse("out must be after in");
  h.commit("Set out point", (d) => { d.range = { in: i, out: o }; });
  return { ok: true };
}
export function clearRange(h: History<EdDoc>): Result {
  if (!h.doc.range) return refuse("no range");
  h.commit("Clear in/out", (d) => { d.range = null; });
  return { ok: true };
}

/** Split at t: the left part keeps its ID, the right part gets newId; refused within one frame of either edge. */
export function split(h: History<EdDoc>, clipId: string, t: number, newId: string): Result {
  const c = h.doc.clips.find((x) => x.id === clipId);
  if (!c) return refuse("no such clip");
  if (h.doc.layers.find((l) => l.id === c.layerId)?.locked) return refuse("layer locked");
  const at = snap(h.doc, t), f = ticksPerFrame(h.doc.fps), cut = at - c.start;
  if (cut < f || c.start + c.duration - at < f) return refuse("within one frame of an edge");
  h.commit("Split clip", (d) => {
    const i = d.clips.findIndex((x) => x.id === clipId), left = d.clips[i]!;
    const right: Clip = { ...left, id: newId, start: at, duration: left.duration - cut, transition: null, fadeIn: 0, trimIn: left.trimIn + cut };
    left.duration = cut; left.fadeOut = 0;
    d.clips.splice(i + 1, 0, right);
  });
  return { ok: true };
}

/** K: one key per animatable property not already keyed at t, valued at the evaluated value. */
export function addKeys(h: History<EdDoc>, layerId: string, t: number): Result & { added?: Prop[] } {
  const l = h.doc.layers.find((x) => x.id === layerId);
  if (!l) return refuse("no such layer");
  if (l.audio) return refuse("audio layers have no keyframes");
  if (l.locked) return refuse("layer locked");
  const at = snap(h.doc, t);
  const props = PROPS.filter((p) => !(l.keys[p] ?? []).some((k) => k.t === at));
  if (props.length === 0) return refuse("every property already has a key here");
  h.commit("Add keyframes", (d) => {
    const dl = d.layers.find((x) => x.id === layerId)!;
    for (const p of props) {
      const keys = (dl.keys[p] ?? []) as Key[];
      const value = evalTrack(keys, at, dl.base[p] ?? DEFAULTS[p]);
      dl.keys[p] = [...keys, { t: at, value, ease: "inOut" as const }].sort((a, b) => a.t - b.t);
    }
  });
  return { ok: true, added: props };
}
