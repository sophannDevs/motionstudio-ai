// The mix rules of AUDIO_ENGINE §3 as a pure plan: which audio clips sound over a range, from where in their
// source, at what gain and pan. Live playback and the offline export mix both build their Web Audio graph from
// this plan (one `buildMixGraph`, AUDIO-03 AC2), so the two cannot disagree on the rules.
import { TIMEBASE, type ProjectDocument } from '../schema';

/** dB to a linear factor; −60 dB and below is silence (AUDIO_ENGINE §3). */
export function dbToGain(db: number): number {
  return db <= -60 ? 0 : Math.pow(10, db / 20);
}

export interface PlannedClip {
  clipId: string;
  trackId: string;
  assetId: string;
  /** Seconds from the start of the range when the clip starts sounding. */
  when: number;
  /** Seconds into the source where it starts. */
  offset: number;
  /** Seconds it sounds. */
  duration: number;
  /** Linear gain: clip × track. */
  gain: number;
  /** −1 (left) to 1 (right), equal-power (AUDIO_ENGINE §3) [A]. */
  pan: number;
  /** Seconds of linear fade at the start and end of the clip as placed, not of what is heard [A]. */
  fadeIn: number;
  fadeOut: number;
  /** Seconds from the clip's own start to the range start, when the range starts inside the clip. */
  skipped: number;
  /** The whole clip's length in seconds, for its fades. */
  length: number;
}

/** The tracks that can be heard: mute always wins; if any track is soloed, only soloed tracks play. */
export function audibleTracks(doc: ProjectDocument): Set<string> {
  const tracks = doc.order.audioTracks.map((id) => doc.entities.audioTracks[id]).filter((t) => t !== undefined);
  const solo = tracks.some((t) => t.solo);
  return new Set(tracks.filter((t) => !t.muted && (!solo || t.solo)).map((t) => t.id));
}

/** Every audible clip overlapping [start, end) in ticks, clipped to the range. */
export function mixPlan(doc: ProjectDocument, start: number, end: number): PlannedClip[] {
  const audible = audibleTracks(doc);
  const out: PlannedClip[] = [];
  const s = (t: number) => t / TIMEBASE;
  for (const c of Object.values(doc.entities.audioClips)) {
    const track = doc.entities.audioTracks[c.audioTrackId];
    if (!track || !audible.has(track.id)) continue;
    const a = Math.max(start, c.start);
    const b = Math.min(end, c.start + c.duration);
    if (b <= a) continue;
    const gain = dbToGain(c.gainDb) * dbToGain(track.gainDb);
    if (gain === 0) continue;
    out.push({
      clipId: c.id,
      trackId: track.id,
      assetId: c.source.assetId,
      when: s(a - start),
      offset: s(c.trimIn + (a - c.start)),
      duration: s(b - a),
      gain,
      pan: track.pan,
      fadeIn: s(c.fadeIn),
      fadeOut: s(c.fadeOut),
      skipped: s(a - c.start),
      length: s(c.duration),
    });
  }
  return out.sort((x, y) => x.when - y.when || (x.clipId < y.clipId ? -1 : 1));
}

/** The clip's fade envelope at a time (seconds from the clip's own start), 0–1. */
export function fadeAt(p: Pick<PlannedClip, 'fadeIn' | 'fadeOut' | 'skipped' | 'duration'>, clipLength: number, t: number): number {
  let g = 1;
  if (p.fadeIn > 0 && t < p.fadeIn) g = Math.min(g, t / p.fadeIn);
  if (p.fadeOut > 0 && t > clipLength - p.fadeOut) g = Math.min(g, (clipLength - t) / p.fadeOut);
  return Math.max(0, g);
}

/** Equal-power pan factors for a stereo output [A]. */
export function panGains(pan: number): [number, number] {
  const x = ((Math.max(-1, Math.min(1, pan)) + 1) * Math.PI) / 4;
  return [Math.cos(x), Math.sin(x)];
}

/**
 * Waveform peaks: for each of `buckets` equal slices, the minimum and maximum sample over all channels.
 * Returns [min0, max0, min1, max1, …] in −1..1.
 */
export function peaks(channels: readonly Float32Array[], buckets: number): Float32Array {
  const n = channels[0]?.length ?? 0;
  const out = new Float32Array(Math.max(0, buckets) * 2);
  if (n === 0 || buckets <= 0) return out;
  for (let b = 0; b < buckets; b++) {
    const from = Math.floor((b * n) / buckets);
    const to = Math.max(from + 1, Math.floor(((b + 1) * n) / buckets));
    let lo = 0;
    let hi = 0;
    for (const ch of channels)
      for (let i = from; i < to && i < n; i++) {
        const v = ch[i]!;
        if (v < lo) lo = v;
        if (v > hi) hi = v;
      }
    out[b * 2] = lo;
    out[b * 2 + 1] = hi;
  }
  return out;
}
