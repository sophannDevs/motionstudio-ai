// The mouth rule on real speech (DEV-223, LIP-03 criterion 2). Opt-in, from app/:
//   node node_modules/vitest/vitest.mjs run --project bench mouthSpeech --reporter=default
// Without that reporter, Vitest hides the table of results when an AI session runs it. It opens no window and runs
// no voice model.
//
// The recordings are the Phase 7 takes 06 to 11, Khmer and English, which the tuning in DEV-221 did not use. They are
// local files that Git ignores, so the speech part runs only where they exist and says so otherwise. The control part
// runs everywhere: it reads the fixture pack's tones, whose start times are known, through the same code.
//
// It measures when the mouth is open, not whether it looks right: a person judges that.
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { MOUTH_RULE, frameLoudness, mouthChanges, peaks, type SoundClip, type SoundPeaks } from '../../src/shared/audio';
import { TIMEBASE } from '../../src/shared/schema';
import { loadPack, packFile } from '../../e2e/support/pack';

const TAKES = path.resolve(__dirname, '../../../experiments/voice/audio');
const NUMBERS = ['06', '07', '08', '09', '10', '11'];
const LANGUAGES = ['km', 'en'];
const FPS = [24, 25, 30, 60];
/** The rate the numbers are reported at, as in DEV-221. */
const REPORT_FPS = 30;
/** As the app reads a recording (PEAKS_PER_SECOND in renderer/audio/engine.ts). */
const PEAKS_PER_SECOND = 200;
/** Silence that must show a shut mouth (LIP-03 criterion 2), in seconds. */
const SILENCE = 0.2;

/** The samples of a 16-bit PCM WAV file, one array a channel. */
function readWav(file: string): { channels: Float32Array[]; rate: number } {
  const b = readFileSync(file);
  if (b.toString('latin1', 0, 4) !== 'RIFF' || b.toString('latin1', 8, 12) !== 'WAVE') throw new Error(`${path.basename(file)} is not a WAV file`);
  let format: { tag: number; channels: number; rate: number; bits: number } | undefined;
  for (let at = 12; at + 8 <= b.length; ) {
    const id = b.toString('latin1', at, at + 4);
    const size = b.readUInt32LE(at + 4);
    const from = at + 8;
    if (id === 'fmt ') format = { tag: b.readUInt16LE(from), channels: b.readUInt16LE(from + 2), rate: b.readUInt32LE(from + 4), bits: b.readUInt16LE(from + 14) };
    if (id === 'data') {
      if (!format || format.tag !== 1 || format.bits !== 16) throw new Error(`${path.basename(file)}: only 16-bit PCM is read here, found ${JSON.stringify(format)}`);
      const { channels: n, rate } = format;
      const frames = Math.floor(Math.min(size, b.length - from) / (2 * n));
      const channels = Array.from({ length: n }, (_, c) => Float32Array.from({ length: frames }, (_, i) => b.readInt16LE(from + (i * n + c) * 2) / 32768));
      return { channels, rate };
    }
    at = from + size + (size % 2);
  }
  throw new Error(`${path.basename(file)} has no sound data`);
}

function soundOf(file: string): SoundPeaks {
  const { channels, rate } = readWav(file);
  const seconds = channels[0]!.length / rate;
  return { peaks: peaks(channels, Math.max(1, Math.ceil(seconds * PEAKS_PER_SECOND))), seconds };
}

/** What the rule does with a whole recording placed at the start of the timeline. Lengths are in seconds. */
function measure(sound: SoundPeaks, fps: number) {
  const clip: SoundClip = { start: 0, duration: Math.round(sound.seconds * TIMEBASE), trimIn: 0 };
  const changes = mouthChanges(sound, clip, fps);
  const last = changes.at(-1)!.frame;
  const openings = changes.flatMap((c, i) => (c.open ? [{ from: c.frame, to: changes[i + 1]!.frame }] : []));

  // Sound and silence as the rule defines them, worked out again here from its published values.
  const loudness = frameLoudness(sound, clip, 0, last, fps);
  const heard = loudness.filter((v) => v > MOUTH_RULE.floor).sort((a, b) => a - b);
  const reference = heard[Math.ceil(heard.length * MOUTH_RULE.percentile) - 1] ?? 0;
  const sounding = loudness.map((v) => v > Math.max(MOUTH_RULE.floor, reference * MOUTH_RULE.sound));
  const isOpen = (f: number) => openings.some((o) => f >= o.from && f < o.to);
  let openInSilence = 0;
  for (let f = 0; f < sounding.length; ) {
    let end = f;
    while (end < sounding.length && sounding[end] === sounding[f]) end++;
    if (!sounding[f] && (end - f) / fps >= SILENCE - 1e-6) for (let i = f; i < end; i++) if (isOpen(i)) openInSilence++;
    f = end;
  }
  const soundSeconds = sounding.filter(Boolean).length / fps;
  return {
    openings: openings.map((o) => ({ from: o.from / fps, to: o.to / fps })),
    soundSeconds,
    perSecond: openings.length / soundSeconds,
    longestOpen: Math.max(0, ...openings.map((o) => o.to - o.from)) / fps,
    /** Between two openings: the quiet before the first word and after the last is left out. */
    longestShut: Math.max(0, ...openings.slice(1).map((o, i) => o.from - openings[i]!.to)) / fps,
    openInSilence,
  };
}

describe('control: tones with known start times, read from files', () => {
  it('opens within a frame of each burst, so the reader and the clock are right', () => {
    const tones = loadPack().audio;
    expect(tones.length).toBeGreaterThan(0);
    for (const tone of tones) {
      const sound = soundOf(packFile(tone.file));
      expect(sound.seconds).toBeCloseTo(tone.seconds, 2);
      for (const fps of FPS) {
        const m = measure(sound, fps);
        for (const at of tone.onsets) {
          const nearest = Math.min(...m.openings.map((o) => Math.abs(o.from - at)));
          expect(nearest, `${tone.file}, ${fps} fps, burst at ${at} s`).toBeLessThanOrEqual(1 / fps + 1e-6);
        }
        expect(m.longestOpen).toBeLessThanOrEqual(MOUTH_RULE.longestOpen + 1e-6);
        expect(m.openInSilence).toBe(0);
      }
    }
  });
});

const files = LANGUAGES.flatMap((lang) => NUMBERS.map((n) => ({ lang, n, file: path.join(TAKES, `voxcpm-mps-${lang}-${n}.wav`) })));
const missing = files.filter((f) => !existsSync(f.file));
if (missing.length > 0) console.warn(`real speech skipped: ${missing.length} of ${files.length} recordings are not on this computer (experiments/voice/audio)`);

describe.skipIf(missing.length > 0)('takes 06 to 11, Khmer and English', () => {
  it('never opens longer than the set time, and is shut in every silence of 0.2 s or more', () => {
    const rows = ['| Take | Length | Sound | Openings | Openings a second of sound | Longest open | Longest shut between openings |', '|---|---|---|---|---|---|---|'];
    for (const { lang, n, file } of files) {
      const sound = soundOf(file);
      for (const fps of FPS) {
        const m = measure(sound, fps);
        const why = `${lang} ${n}, ${fps} fps`;
        expect(m.openings.length, `${why}: the mouth never opens`).toBeGreaterThan(0);
        expect(m.longestOpen, why).toBeLessThanOrEqual(MOUTH_RULE.longestOpen + 1e-6);
        expect(m.openInSilence, `${why}: frames open in silence`).toBe(0);
        if (fps === REPORT_FPS)
          rows.push(`| ${lang} ${n} | ${sound.seconds.toFixed(2)} s | ${m.soundSeconds.toFixed(2)} s | ${m.openings.length} | ${m.perSecond.toFixed(1)} | ${m.longestOpen.toFixed(3)} s | ${m.longestShut.toFixed(3)} s |`);
      }
    }
    console.log(`the mouth rule on real speech, ${REPORT_FPS} fps:\n${rows.join('\n')}`);
  });
});
