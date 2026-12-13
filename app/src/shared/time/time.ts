// Time helpers for the timeline and playback (PROJECT_SCHEMA §4, ANIMATION_ENGINE §4). Ticks are integers;
// frame n starts at tick round(n × TIMEBASE / fps), which is exact for every supported rate.
import { TIMEBASE, type ProjectDocument } from '../schema';

export const ticksPerFrame = (fps: number): number => TIMEBASE / fps;

/** The tick at which frame n starts. */
export const frameToTick = (frame: number, fps: number): number => Math.round((frame * TIMEBASE) / fps);

/** The frame that contains the tick. */
export const tickToFrame = (tick: number, fps: number): number => Math.floor((tick * fps) / TIMEBASE + 1e-9);

/** The nearest frame start. */
export const snapTick = (tick: number, fps: number): number => frameToTick(Math.round((tick * fps) / TIMEBASE), fps);

/** The project's length: its scenes one after another. */
export function projectDuration(doc: ProjectDocument): number {
  return doc.order.scenes.reduce((n, id) => n + (doc.entities.scenes[id]?.duration ?? 0), 0);
}

/** The last frame start inside the project. */
export function lastFrameTick(doc: ProjectDocument): number {
  const total = projectDuration(doc);
  const fps = doc.settings.fps;
  return Math.max(0, frameToTick(Math.ceil((total * fps) / TIMEBASE) - 1, fps));
}

/** mm:ss:ff, as in the design's transport ("00:00:31:06" without hours). */
export function timecode(tick: number, fps: number): string {
  const frame = tickToFrame(Math.max(0, tick), fps);
  const fpsInt = Math.round(fps);
  const totalSeconds = Math.floor(frame / fpsInt);
  const ff = frame - totalSeconds * fpsInt;
  const hh = Math.floor(totalSeconds / 3600);
  const mm = Math.floor((totalSeconds % 3600) / 60);
  const ss = totalSeconds % 60;
  const two = (n: number) => String(n).padStart(2, '0');
  return `${two(hh)}:${two(mm)}:${two(ss)}:${two(ff)}`;
}

/** Parses "hh:mm:ss:ff", "mm:ss:ff", "mm:ss" or plain seconds; null when it is not a time. */
export function parseTimecode(text: string, fps: number): number | null {
  const t = text.trim();
  if (/^\d+(\.\d+)?$/.test(t)) return Math.round(Number(t) * TIMEBASE);
  const parts = t.split(':');
  if (parts.length < 2 || parts.length > 4 || parts.some((p) => !/^\d+$/.test(p))) return null;
  const n = parts.map(Number);
  const fpsInt = Math.round(fps);
  let h = 0, m = 0, s = 0, f = 0;
  if (n.length === 4) [h, m, s, f] = n as [number, number, number, number];
  else if (n.length === 3) [m, s, f] = n as [number, number, number];
  else [m, s] = n as [number, number];
  if (f >= fpsInt || s >= 60 || m >= 60) return null;
  return frameToTick((h * 3600 + m * 60 + s) * fpsInt + f, fps);
}

/** The scene that contains the tick (the last scene from its end on), with its start: CHAR-07 adds to it. */
export function sceneAt(doc: ProjectDocument, tick: number): { id: string; start: number; duration: number } | null {
  let start = 0;
  let last: { id: string; start: number; duration: number } | null = null;
  for (const id of doc.order.scenes) {
    const duration = doc.entities.scenes[id]?.duration ?? 0;
    if (duration <= 0) continue;
    last = { id, start, duration };
    if (tick < start + duration) return last;
    start += duration;
  }
  return last;
}
