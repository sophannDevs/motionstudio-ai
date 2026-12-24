// DEV-221 (LIP-03 criteria 1 to 3): when a mouth is open, from made tones. What it looks like on speech is judged
// by a person, not here.
import { describe, expect, it } from 'vitest';
import { MOUTH_RULE, frameLoudness, mouthChanges, mouthOpen, peaks, type SoundClip, type SoundPeaks } from '../../src/shared/audio';
import { TIMEBASE } from '../../src/shared/schema';
import { frameToTick } from '../../src/shared/time';

const RATE = 8000;
const FPS = [24, 25, 30, 60];
type Burst = [from: number, to: number, level?: number];

/** A 220 Hz tone during the bursts and silence elsewhere, as the app's waveform data. */
function tone(seconds: number, bursts: Burst[], perSecond = 200): SoundPeaks {
  const x = new Float32Array(Math.round(seconds * RATE));
  for (const [from, to, level = 0.5] of bursts)
    for (let i = Math.round(from * RATE); i < Math.round(to * RATE); i++) x[i] = level * Math.sin((2 * Math.PI * 220 * i) / RATE);
  return { peaks: peaks([x], Math.ceil(seconds * perSecond)), seconds };
}
const clipOf = (start: number, seconds: number, trimIn = 0): SoundClip => ({ start: Math.round(start * TIMEBASE), duration: Math.round(seconds * TIMEBASE), trimIn: Math.round(trimIn * TIMEBASE) });

/** The open stretches in seconds, from the changes. */
function openings(sound: SoundPeaks, clip: SoundClip, fps: number): [number, number][] {
  const changes = mouthChanges(sound, clip, fps);
  expect(changes.at(-1)!.open).toBe(false);
  return changes.flatMap((c, i) => (c.open ? [[c.frame / fps, changes[i + 1]!.frame / fps] as [number, number]] : []));
}
const longestOpen = (fps: number) => Math.floor(fps * MOUTH_RULE.longestOpen + 1e-6) / fps;

describe('the mouth rule on tones', () => {
  it('opens within a frame of the sound’s start and is shut a frame after its end, at every rate (criterion 1)', () => {
    for (const fps of FPS)
      for (const at of [0, 1, 1.013, 2.7291])
        for (const [from, to] of [[0.4, 0.7], [0.413, 0.561], [0.05, 1.9]] as const) {
          const open = openings(tone(2.5, [[from, to]]), clipOf(at, 2.5), fps);
          const why = `${fps} fps, clip at ${at} s, sound ${from} to ${to} s`;
          expect(Math.abs(open[0]![0] - (at + from)), why).toBeLessThanOrEqual(1 / fps + 1e-6);
          expect(open.at(-1)![1], why).toBeLessThanOrEqual(at + to + 1 / fps + 1e-6);
        }
  });

  it('keeps to one frame wherever the sound falls between the waveform’s slices (criterion 1)', () => {
    for (const fps of FPS)
      for (let i = 0; i < 80; i++) {
        const [at, from, to] = [0.777 + i * 0.0013, 0.4 + i * 0.0007, 0.56 + i * 0.0011];
        const open = openings(tone(1.0345, [[from, to]]), clipOf(at, 1.0345), fps);
        const why = `${fps} fps, clip at ${at} s, sound ${from} to ${to} s`;
        expect(Math.abs(open[0]![0] - (at + from)), why).toBeLessThanOrEqual(1 / fps + 1e-6);
        expect(open.at(-1)![1], why).toBeLessThanOrEqual(at + to + 1 / fps + 1e-6);
      }
  });

  it('is shut in every silence of 0.2 s or more, and never open longer than the set time (criterion 2)', () => {
    const bursts: Burst[] = [[0.3, 0.9], [1.1, 1.4], [1.65, 3.2], [3.4, 3.55], [4, 5.5]];
    for (const fps of FPS) {
      const open = openings(tone(6, bursts), clipOf(0.777, 6), fps);
      for (const [from, to] of open) expect(to - from).toBeLessThanOrEqual(longestOpen(fps) + 1e-6);
      const silences = [[0, 0.3], ...bursts.map(([, to], i) => [to, bursts[i + 1]?.[0] ?? 6])];
      for (const [from, to] of silences as [number, number][])
        for (const [a, b] of open) {
          // Open during a silence only in the frame that also holds the end or the start of sound.
          const overlap = Math.min(b, 0.777 + to) - Math.max(a, 0.777 + from);
          expect(overlap, `${fps} fps, silence ${from} to ${to}`).toBeLessThanOrEqual(1 / fps + 1e-6);
        }
      // Each burst moves the mouth, and a long one moves it more than once.
      for (const [from, to] of bursts) expect(open.filter(([a]) => a >= 0.777 + from - 1 / fps && a < 0.777 + to).length).toBeGreaterThanOrEqual(to - from > 0.5 ? 2 : 1);
    }
  });

  it('gives the same changes for the same sound (criterion 3), whatever its volume', () => {
    const bursts: Burst[] = [[0.3, 0.9], [1.2, 1.9]];
    const a = mouthChanges(tone(2.5, bursts), clipOf(0, 2.5), 30);
    expect(mouthChanges(tone(2.5, bursts), clipOf(0, 2.5), 30)).toEqual(a);
    expect(mouthChanges(tone(2.5, bursts.map(([f, t]) => [f, t, 0.1])), clipOf(0, 2.5), 30)).toEqual(a);
  });

  it('reads the sound at the clip’s trim point', () => {
    const sound = tone(4, [[2.5, 2.8]]);
    const [first] = openings(sound, clipOf(1, 2, 2), 30);
    expect(Math.abs(first![0] - 1.5)).toBeLessThanOrEqual(1 / 30 + 1e-6);
    expect(mouthChanges(sound, clipOf(1, 2, 0), 30)).toEqual([{ frame: 30, open: false }]);
  });

  it('works from a coarser waveform, as very long recordings have', () => {
    const [first] = openings(tone(3, [[1, 1.3]], 50), clipOf(0, 3), 30);
    expect(Math.abs(first![0] - 1)).toBeLessThanOrEqual(1 / 30 + 1e-6);
  });

  it('stays shut for silence, for noise under the floor and for an empty recording', () => {
    const shut = [{ frame: 0, open: false }];
    expect(mouthChanges(tone(1, []), clipOf(0, 1), 30)).toEqual(shut);
    expect(mouthChanges(tone(1, [[0, 1, 0.009]]), clipOf(0, 1), 30)).toEqual(shut);
    expect(mouthChanges({ peaks: new Float32Array(0), seconds: 0 }, clipOf(0, 1), 30)).toEqual(shut);
  });

  it('gives nothing for a clip shorter than two frames', () => {
    expect(mouthChanges(tone(1, [[0, 1]]), clipOf(0, 1 / 30), 30)).toEqual([]);
  });

  it('is shut on the clip’s last frame when the sound runs to its end', () => {
    for (const fps of FPS) {
      const changes = mouthChanges(tone(2, [[0, 2]]), clipOf(0.51, 1.5), fps);
      const last = changes.at(-1)!;
      expect(last.open).toBe(false);
      expect(frameToTick(last.frame, fps)).toBeLessThan(clipOf(0.51, 1.5).start + clipOf(0.51, 1.5).duration);
    }
  });
});

describe('the mouth rule on frames, at 30 fps', () => {
  const show = (loudness: number[], fps = 30) => mouthOpen(loudness, fps).map((o) => (o ? 'O' : '.')).join('');
  const L = 0.5;

  it('ignores a one-frame click, and shows a one-frame gap as a dip of the shortest shape', () => {
    expect(show([L, L, L, 0, 0, 0, L, 0, 0, 0])).toBe('OOO.......');
    expect(show([L, L, L, 0, L, L, L, L, 0, 0])).toBe('OOO..OOO..');
    // Only one frame of sound would be left after the dip, too short to open for.
    expect(show([L, L, 0, L, L, 0, 0])).toBe('OO.....');
  });

  it('opens for 6 frames at most, shuts for 2, and reopens only for 2 or more', () => {
    expect(show(Array(20).fill(L))).toBe('OOOOOO..OOOOOO..OOOO');
    expect(show(Array(9).fill(L))).toBe('OOOOOO...');
    expect(show(Array(10).fill(L))).toBe('OOOOOO..OO');
  });

  it('shuts at a dip between two louder parts, and not where the sound only fades', () => {
    expect(show([L, L, L, 0.2, L, L, L])).toBe('OOO..OO');
    expect(show([L, L, L, 0.2, 0.2, 0.2])).toBe('OOOOOO');
  });

  it('takes the loud reference from the speech, not from one click', () => {
    const speech = Array(30).fill(0.06) as number[];
    speech[3] = 1;
    // 8 % of the click would be 0.08, louder than all of the speech.
    expect(show(speech)).toContain('OOOOOO');
  });

  it('leaves out sound far quieter than the rest', () => {
    expect(show([...Array(10).fill(L), ...Array(10).fill(0.03)] as number[]).slice(10)).toBe('.'.repeat(10));
  });

  it('measures the largest sample of either sign in each frame', () => {
    const sound: SoundPeaks = { peaks: new Float32Array([-0.7, 0.1, -0.1, 0.4]), seconds: 2 / 30 };
    expect(frameLoudness(sound, clipOf(0, 2 / 30), 0, 2, 30).map((v) => +v.toFixed(2))).toEqual([0.7, 0.4]);
  });
});
