// The voice level rule (DEV-281): recordings of a voice tool differ in loudness, so each one is given the volume
// that brings its speech to one level. It is an estimate from the waveform, not a LUFS meter. Pure and deterministic.
import type { SoundPeaks } from './mouth';

/** The values of the rule [A], tuned on 16 local English recordings; there the target was near -18 LUFS. */
export const VOICE_LEVEL = {
  /** The level of the speech, in dB. */
  target: -10,
  /** No recording is raised so far that its loudest sample passes this, in dB. */
  peak: -1,
  /** A recording that never gets louder than this (0 to 1) is silence and is left as it is. */
  silence: 0.01,
  /** Speech is louder than this share of the loud reference, so pauses do not count. */
  speech: 0.08,
  percentile: 0.95,
  /** The most a clip, and the most its track, can add, in dB (project schema). */
  most: 12,
} as const;

const toDb = (x: number) => 20 * Math.log10(x);
const tenth = (db: number) => Math.floor(db * 10 + 1e-6) / 10;

/** The volume change in dB that brings a recording to the target. 0 for silence and for no recording. */
export function voiceGain(sound: SoundPeaks | undefined): number {
  if (!sound) return 0;
  const loud: number[] = [];
  for (let i = 0; i + 1 < sound.peaks.length; i += 2) loud.push(Math.max(-sound.peaks[i]!, sound.peaks[i + 1]!));
  const sorted = [...loud].sort((a, b) => a - b);
  const top = sorted[sorted.length - 1] ?? 0;
  if (top < VOICE_LEVEL.silence) return 0;
  const reference = sorted[Math.floor(VOICE_LEVEL.percentile * (sorted.length - 1))]!;
  const speech = loud.filter((x) => x > VOICE_LEVEL.speech * reference);
  const level = toDb(Math.sqrt(speech.reduce((sum, x) => sum + x * x, 0) / speech.length));
  const wanted = VOICE_LEVEL.target - level;
  // The peak stops a rise; it never makes a recording quieter than the target asks.
  const room = Math.max(0, VOICE_LEVEL.peak - toDb(top));
  return tenth(Math.min(wanted, room, 2 * VOICE_LEVEL.most));
}

/** One clip can add only so much, so the track adds what the quietest recording still needs, and the others give it back. */
export function voiceLevels(sounds: readonly (SoundPeaks | undefined)[]): { track: number; clips: number[] } {
  const gains = sounds.map(voiceGain);
  const track = Math.round(Math.max(0, ...gains.map((g) => g - VOICE_LEVEL.most)) * 10) / 10;
  return { track, clips: gains.map((g) => Math.round((g - track) * 10) / 10) };
}
