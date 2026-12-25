import { describe, expect, it } from 'vitest';
import { VOICE_LEVEL, voiceGain, voiceLevels, type SoundPeaks } from '../../src/shared/audio';

/** Speech at one amplitude with a silent pause in the middle, and an optional short loud peak. */
const speech = (amp: number, peak = amp): SoundPeaks => {
  const pairs = Array.from({ length: 200 }, (_, i) => (i === 10 ? peak : i > 80 && i < 120 ? 0 : amp));
  return { peaks: new Float32Array(pairs.flatMap((x) => [-x, x])), seconds: 1 };
};
const db = (x: number) => 20 * Math.log10(x);

describe('voice level (DEV-281)', () => {
  it('brings quiet and loud recordings to one level, and pauses do not count', () => {
    for (const amp of [0.03, 0.1, 0.3, 0.8]) expect(Math.abs(db(amp) + voiceGain(speech(amp)) - VOICE_LEVEL.target)).toBeLessThan(0.2);
  });

  it('never raises a peak past the limit', () => {
    const s = speech(0.1, 0.7);
    const g = voiceGain(s);
    expect(g).toBeGreaterThan(0);
    expect(db(0.7) + g).toBeLessThanOrEqual(VOICE_LEVEL.peak + 0.001);
    // Already past the limit: not raised, and not cut for the peak alone.
    expect(voiceGain(speech(0.1, 0.99))).toBe(0);
  });

  it('leaves silence and a recording that could not be read alone', () => {
    expect(voiceGain(speech(0.005))).toBe(0);
    expect(voiceGain({ peaks: new Float32Array(0), seconds: 0 })).toBe(0);
    expect(voiceGain(undefined)).toBe(0);
    expect(voiceLevels([])).toEqual({ track: 0, clips: [] });
  });

  it('shares a large rise between the clip and the track, inside the limits of the project', () => {
    const { track, clips } = voiceLevels([speech(0.3), speech(0.03), undefined]);
    expect(track).toBeGreaterThan(0);
    for (const g of [track, ...clips]) expect(g).toBeLessThanOrEqual(12);
    expect(db(0.3) + track + clips[0]!).toBeCloseTo(db(0.03) + track + clips[1]!, 0);
    expect(track + clips[2]!).toBeCloseTo(0, 5);
    expect(voiceLevels([speech(0.3), speech(0.2)]).track).toBe(0);
  });
});
