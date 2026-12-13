// DEV-091: the mix rules (AUDIO_ENGINE §3) and audio track and clip commands (AUDIO-02, TIME-01 AC3). Every
// result must pass the project rules.
import { describe, expect, it } from 'vitest';
import { produce } from 'immer';
import { NEW_PROJECT_DEFAULTS, TIMEBASE, newProjectDocument, validateProject, type Asset, type ProjectDocument } from '../../src/shared/schema';
import {
  addAudioClip,
  audioSpanProblem,
  audioSplitProblem,
  deleteAudioClips,
  deleteAudioTrack,
  placeAudio,
  setAudioClipGain,
  setAudioSpans,
  setAudioTrack,
  splitAudioClip,
} from '../../src/shared/commands';
import { audibleTracks, dbToGain, fadeAt, mixPlan, panGains, peaks } from '../../src/shared/audio';

const S = (s: number) => Math.round(s * TIMEBASE);
const FRAME = TIMEBASE / 30;

function audio(id: string, seconds: number): Asset {
  return {
    id,
    kind: 'audio',
    name: `${id}.wav`,
    storage: 'copied',
    path: `assets/audio/${id}.wav`,
    sizeBytes: 100,
    sha256: 'b'.repeat(64),
    mime: 'audio/wav',
    audio: { duration: S(seconds), sampleRate: 48000, channels: 2 },
    origin: { kind: 'import' },
    importedAt: '2026-12-13T10:00:00.000Z',
  };
}

function base(): ProjectDocument {
  const d = newProjectDocument({ ids: { project: 'p', scene: 's1', camera: 'cam' }, name: 'T', settings: NEW_PROJECT_DEFAULTS.settings, now: '2026-12-13T10:00:00.000Z', appVersion: '0.1.0' });
  d.entities.assets.music = audio('music', 30);
  d.entities.assets.vo = audio('vo', 4);
  return d;
}
const valid = (d: ProjectDocument) => {
  const r = validateProject(d);
  expect(r.ok ? [] : r.problems).toEqual([]);
};
function withClips(): ProjectDocument {
  let d = base();
  // The project is 10 s long (the default first scene).
  d = produce(d, addAudioClip({ clipId: 'm1', asset: d.entities.assets.music!, kind: 'music', trackId: 'tm', newTrack: true, start: 0, duration: S(10) }));
  d = produce(d, addAudioClip({ clipId: 'v1', asset: d.entities.assets.vo!, kind: 'voiceover', trackId: 'tv', newTrack: true, start: S(2), duration: S(4) }));
  return d;
}

describe('mix rules (AUDIO_ENGINE §3)', () => {
  it('converts dB, with −60 dB and below as silence, and pans with equal power', () => {
    expect(dbToGain(0)).toBe(1);
    expect(dbToGain(-6)).toBeCloseTo(0.501, 3);
    expect(dbToGain(-60)).toBe(0);
    const [l, r] = panGains(0);
    expect(l * l + r * r).toBeCloseTo(1, 9);
    expect(panGains(-1)).toEqual([1, expect.closeTo(0, 9)]);
  });

  it('plans the clips of a range from the right source offset, with clip × track gain', () => {
    let d = withClips();
    d = produce(d, setAudioTrack('tv', { gainDb: -6 }));
    d = produce(d, setAudioClipGain(['v1'], -6));
    valid(d);
    const plan = mixPlan(d, S(3), S(8));
    expect(plan.map((p) => p.clipId)).toEqual(['m1', 'v1']);
    const v = plan.find((p) => p.clipId === 'v1')!;
    expect(v.when).toBe(0);
    expect(v.offset).toBeCloseTo(1, 9); // the range starts 1 s into the voice clip
    expect(v.duration).toBeCloseTo(3, 9); // the clip ends at 6 s
    expect(v.gain).toBeCloseTo(dbToGain(-12), 9);
  });

  it('mute always wins; with any solo, only soloed tracks play (TIME-01 AC3)', () => {
    let d = withClips();
    expect([...audibleTracks(d)].sort()).toEqual(['tm', 'tv']);
    d = produce(d, setAudioTrack('tv', { solo: true }));
    expect([...audibleTracks(d)]).toEqual(['tv']);
    d = produce(d, setAudioTrack('tv', { muted: true }));
    expect([...audibleTracks(d)]).toEqual([]);
    expect(mixPlan(d, 0, S(10))).toEqual([]);
  });

  it('fades ramp linearly and peaks give min and max per slice', () => {
    expect(fadeAt({ fadeIn: 1, fadeOut: 1, skipped: 0, duration: 4 }, 4, 0.5)).toBeCloseTo(0.5, 9);
    expect(fadeAt({ fadeIn: 1, fadeOut: 1, skipped: 0, duration: 4 }, 4, 3.75)).toBeCloseTo(0.25, 9);
    const ch = new Float32Array([0, 0.5, -0.25, 1, -1, 0]);
    expect([...peaks([ch], 2)]).toEqual([-0.25, 0.5, -1, 1]);
  });
});

describe('audio clip commands (AUDIO-02)', () => {
  it('places a new clip at the playhead, on a free track of its kind or a new track', () => {
    const d = withClips();
    expect(placeAudio(d, d.entities.assets.vo!, 'voiceover', S(7))).toEqual({ trackId: 'tv', start: S(7), duration: S(3) });
    expect(placeAudio(d, d.entities.assets.vo!, 'voiceover', S(3))).toEqual({ trackId: null, start: S(3), duration: S(4) });
    const locked = produce(d, setAudioTrack('tv', { locked: true }));
    expect(placeAudio(locked, d.entities.assets.vo!, 'voiceover', S(7))?.trackId).toBeNull();
    const two = produce(d, addAudioClip({ clipId: 'v2', asset: d.entities.assets.vo!, kind: 'voiceover', trackId: 'tv2', newTrack: true, start: S(3), duration: S(4) }));
    expect(two.entities.audioTracks.tv2?.name).toBe('Voiceover 2');
    valid(two);
  });

  it('moves and trims inside the project and the source, and refuses overlaps by name', () => {
    const d = withClips();
    expect(audioSpanProblem(d, [{ id: 'v1', start: S(7), duration: S(4), trimIn: 0 }], FRAME)).toBe('A clip cannot run past the end of the project.');
    expect(audioSpanProblem(d, [{ id: 'v1', start: S(2), duration: S(3), trimIn: S(2) }], FRAME)).toBe('A clip cannot run past the end of its audio file.');
    expect(audioSpanProblem(d, [{ id: 'v1', start: -1, duration: S(3), trimIn: 0 }], FRAME)).toBe('A clip cannot start before 0.');
    const both = produce(d, addAudioClip({ clipId: 'v2', asset: d.entities.assets.vo!, kind: 'voiceover', trackId: 'tv', newTrack: false, start: S(7), duration: S(3) }));
    expect(audioSpanProblem(both, [{ id: 'v2', start: S(5), duration: S(3), trimIn: 0 }], FRAME)).toBe('Clips on one track cannot overlap.');
    const trimmed = produce(d, setAudioSpans([{ id: 'v1', start: S(3), duration: S(2), trimIn: S(1) }]));
    valid(trimmed);
    expect(trimmed.entities.audioClips.v1).toMatchObject({ start: S(3), duration: S(2), trimIn: S(1) });
  });

  it('splits so the second half continues the source; delete removes clips or a whole track', () => {
    const d = withClips();
    expect(audioSplitProblem(d, 'v1', S(2), FRAME)).toContain('inside the clip');
    const split = produce(d, splitAudioClip('v1', S(3), 'v1b'));
    valid(split);
    expect(split.entities.audioClips.v1).toMatchObject({ start: S(2), duration: S(1), trimIn: 0 });
    expect(split.entities.audioClips.v1b).toMatchObject({ start: S(3), duration: S(3), trimIn: S(1) });
    const plan = mixPlan(split, 0, S(10)).filter((p) => p.trackId === 'tv');
    expect(plan.map((p) => [p.when, p.offset])).toEqual([
      [2, 0],
      [3, 1],
    ]);
    expect(Object.keys(produce(split, deleteAudioClips(['v1b'])).entities.audioClips).sort()).toEqual(['m1', 'v1']);
    const gone = produce(split, deleteAudioTrack('tv'));
    valid(gone);
    expect([gone.order.audioTracks, Object.keys(gone.entities.audioClips)]).toEqual([['tm'], ['m1']]);
  });

  it('the project rules refuse an audio clip past the end of the project', () => {
    const d = produce(withClips(), (x) => {
      x.entities.audioClips.m1!.start = S(5);
    });
    const r = validateProject(d);
    expect(r.ok ? [] : r.problems.map((p) => p.message)).toContain('the clip runs past the end of the project');
  });
});
