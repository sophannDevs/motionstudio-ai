// The mouth rule (LIP-03, DEV-221): when a mouth is open while a recording sounds, from its loudness alone. It is
// not lip sync: it knows nothing of which sound is spoken. It follows the recording, so clip gain, fades, mute and
// solo change nothing. Pure and deterministic: the same sound and clip give the same frames.
import { TIMEBASE } from '../schema';
import { frameFrom, frameToTick, tickToFrame } from '../time';

/** The values of the rule [A], tuned on local Khmer and English recordings in DEV-221. Loudness is 0 to 1. */
export const MOUTH_RULE = {
  /** Quieter than this is never sound. */
  floor: 0.01,
  /** The loud reference: this share of the sounding frames is no louder. From 20 such frames on, one click cannot set it. */
  percentile: 0.95,
  /** Sound is louder than this share of the reference. */
  sound: 0.08,
  /** The shortest time a mouth stays open or shut; at least 2 frames. */
  shortest: 1 / 15,
  /** The longest time it stays open. */
  longestOpen: 0.2,
  /** A dip is quieter than this share of the loudest frame shortly before it, and of the loudest shortly after. */
  dip: 0.6,
  dipReach: 0.1,
} as const;

/** A decoded recording's waveform: (min, max) pairs evenly spread over its length. */
export interface SoundPeaks {
  peaks: Float32Array;
  seconds: number;
}

/** The part of a recording a clip plays, in ticks. */
export interface SoundClip {
  start: number;
  duration: number;
  trimIn: number;
}

export interface MouthChange {
  frame: number;
  open: boolean;
}

/**
 * The largest sample heard while each frame of [first, last) is shown. A pair that crosses into another frame
 * counts for neither, or sound could show a frame before it starts or after it ends; only a waveform too coarse to
 * have a whole pair in a frame uses the pairs that cross it.
 */
export function frameLoudness(sound: SoundPeaks, clip: SoundClip, first: number, last: number, fps: number): number[] {
  const pairs = sound.peaks.length / 2;
  // Long recordings have fewer pairs a second, so the rate comes from the data.
  const rate = sound.seconds > 0 ? pairs / sound.seconds : 0;
  const pairAt = (tick: number) => ((clip.trimIn + tick - clip.start) / TIMEBASE) * rate;
  const out: number[] = [];
  for (let f = first; f < last; f++) {
    const start = pairAt(Math.max(clip.start, frameToTick(f, fps)));
    const end = pairAt(Math.min(clip.start + clip.duration, frameToTick(f + 1, fps)));
    let from = Math.ceil(start - 1e-6);
    let to = Math.floor(end + 1e-6);
    if (to <= from) [from, to] = [Math.floor(start + 1e-6), Math.ceil(end - 1e-6)];
    let loud = 0;
    for (let i = Math.max(0, from); i < Math.min(pairs, to); i++) loud = Math.max(loud, -sound.peaks[i * 2]!, sound.peaks[i * 2 + 1]!);
    out.push(loud);
  }
  return out;
}

/** The stretches [from, to) where `on` is true. */
function runs(on: readonly boolean[]): [number, number][] {
  const out: [number, number][] = [];
  on.forEach((v, i) => {
    if (!v) return;
    const last = out[out.length - 1];
    if (last && last[1] === i) last[1] = i + 1;
    else out.push([i, i + 1]);
  });
  return out;
}

/** Whether the mouth is open on each frame, from the frames' loudness. */
export function mouthOpen(loudness: readonly number[], fps: number): boolean[] {
  const open = loudness.map(() => false);
  const heard = loudness.filter((v) => v > MOUTH_RULE.floor).sort((a, b) => a - b);
  if (heard.length === 0) return open;
  const reference = heard[Math.ceil(heard.length * MOUTH_RULE.percentile) - 1]!;
  const least = Math.max(MOUTH_RULE.floor, reference * MOUTH_RULE.sound);

  const shortest = Math.max(2, Math.round(fps * MOUTH_RULE.shortest));
  // The small addition keeps 0.2 s × 15 fps at 3 frames, whatever the rounding of the product.
  const longest = Math.max(shortest, Math.floor(fps * MOUTH_RULE.longestOpen + 1e-6));
  const reach = Math.max(1, Math.round(fps * MOUTH_RULE.dipReach));

  // Gaps too short to show are filled first, then sounds too short to show are left out.
  const stretches: [number, number][] = [];
  for (const [from, to] of runs(loudness.map((v) => v > least))) {
    const before = stretches[stretches.length - 1];
    if (before && from - before[1] < shortest) before[1] = to;
    else stretches.push([from, to]);
  }

  const loudest = (from: number, to: number) => Math.max(0, ...loudness.slice(Math.max(0, from), Math.max(0, to)));
  const isDip = (f: number) => loudness[f]! < MOUTH_RULE.dip * Math.min(loudest(f - reach, f), loudest(f + 1, f + 1 + reach));

  for (const [from, to] of stretches) {
    let at = from;
    while (to - at >= shortest) {
      let shut = Math.min(to, at + longest);
      for (let f = at + shortest; f < shut; f++) if (isDip(f)) shut = f;
      open.fill(true, at, shut);
      at = shut + shortest;
    }
  }
  return open;
}

/**
 * The mouth's changes over a clip: its state at the clip's first whole frame, then every change, and shut on its
 * last frame. Empty for a clip shorter than two frames.
 */
export function mouthChanges(sound: SoundPeaks, clip: SoundClip, fps: number): MouthChange[] {
  const first = frameFrom(clip.start, fps);
  const last = tickToFrame(clip.start + clip.duration - 1, fps);
  if (last <= first) return [];
  const open = mouthOpen(frameLoudness(sound, clip, first, last, fps), fps);
  open.push(false);
  return open.flatMap((o, i) => (i === 0 || o !== open[i - 1] ? [{ frame: first + i, open: o }] : []));
}
