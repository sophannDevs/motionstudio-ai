// DEV-254 (KI-47; VOICE-04 criterion 2): "Sync to scenes" keeps the user's own recordings at their times, says so when
// a voice needs that place, and can tell which voices were edited on the timeline. KI-54: a sync never leaves a project
// that cannot be saved.
import { produce } from 'immer';
import { describe, expect, it } from 'vitest';
import { NEW_PROJECT_DEFAULTS, TIMEBASE, newProjectDocument, secondsToTicks, validateProject, type Asset, type ProjectDocument } from '../../src/shared/schema';
import { cutBySync, editedVoices, ownRecordings, syncProblem, voiceCommands } from '../../src/renderer/state/voiceCommands';

const NOW = '2026-12-25T09:00:00.000Z';
const PARAMS = { style: 'A calm voice', cfgValue: 2, inferenceTimesteps: 10, seed: 1, pauseMs: 500 };
type Clip = ProjectDocument['entities']['audioClips'][string];

let n = 0;
const ids = () => `x-${++n}`;
const audio = (id: string, seconds: number, origin: Asset['origin']): Asset => ({ id, name: `${id}.wav`, kind: 'audio', storage: 'copied', path: `assets/audio/${id}.wav`, sizeBytes: 10, sha256: 'a'.repeat(64), mime: 'audio/wav', audio: { duration: secondsToTicks(seconds), sampleRate: 48000, channels: 1 }, origin, importedAt: NOW });
const valid = (doc: ProjectDocument) => {
  expect(validateProject(doc)).toMatchObject({ ok: true });
  return doc;
};

/** Two 5 s scenes. Lines 1 and 2 (2 s each) are in scene 1, line 3 (2 s) in scene 2; each has one generated take. */
function project(): ProjectDocument {
  const doc = newProjectDocument({ ids: { project: 'p', scene: 's1', camera: 'cam' }, name: 'T', settings: NEW_PROJECT_DEFAULTS.settings, now: NOW, appVersion: '0.1.0' });
  return valid(
    produce(doc, (d) => {
      const e = d.entities;
      e.scenes.s1!.duration = secondsToTicks(5);
      e.scenes.s2 = { id: 's2', title: 'Scene 2', duration: secondsToTicks(5) };
      d.order.scenes.push('s2');
      e.voices.v = { id: 'v', name: 'Narrator', engine: 'voxcpm2', modelId: 'openbmb/VoxCPM2', modelVersion: '2.0.3', languages: ['km'], params: PARAMS };
      ['s1', 's1', 's2'].forEach((sceneId, index) => {
        const k = index + 1;
        e.assets[`gen${k}`] = audio(`gen${k}`, 2, { kind: 'generated', engine: 'voxcpm2' }) as never;
        e.lines[`l${k}`] = { id: `l${k}`, sceneId, voiceId: 'v', text: `Line ${k}.`, lang: 'en', plannedStart: 0, index, approvedTakeId: `tk${k}` };
        e.takes[`tk${k}`] = { id: `tk${k}`, lineId: `l${k}`, n: 1, audioAssetId: `gen${k}`, duration: secondsToTicks(2), voiceId: 'v', engine: 'voxcpm2', modelVersion: '2.0.3', params: PARAMS, textSnapshot: `Line ${k}.`, createdAt: NOW };
      });
    }),
  );
}
const sync = (doc: ProjectDocument, fitScenes = false) => produce(doc, voiceCommands.syncVoiceover({ fitScenes, trackId: 'vo', ids }));
/** Puts an imported sound on the Voiceover track (or on a music track). */
const record = (doc: ProjectDocument, id: string, at: number, seconds: number, change: Partial<Clip> = {}, trackId = 'vo') =>
  produce(doc, (d) => {
    d.entities.assets[id] = audio(id, seconds + 1, { kind: 'import' }) as never;
    d.entities.audioTracks[trackId] ??= { id: trackId, name: trackId, kind: trackId === 'vo' ? 'voiceover' : 'music', muted: false, solo: false, locked: false, gainDb: 0, pan: 0 };
    if (!d.order.audioTracks.includes(trackId)) d.order.audioTracks.push(trackId);
    d.entities.audioClips[`c-${id}`] = { id: `c-${id}`, audioTrackId: trackId, start: secondsToTicks(at), duration: secondsToTicks(seconds), source: { kind: 'asset', assetId: id }, trimIn: 0, gainDb: 0, fadeIn: 0, fadeOut: 0, ...change };
  });
const clipOf = (doc: ProjectDocument, assetId: string) => Object.values(doc.entities.audioClips).find((c) => c.source.assetId === assetId);
/** The starts of the generated voices, in seconds. */
const starts = (doc: ProjectDocument) => ['gen1', 'gen2', 'gen3'].map((a) => (clipOf(doc, a)?.start ?? NaN) / TIMEBASE);

describe('Sync to scenes keeps your own recordings (DEV-254, KI-47)', () => {
  it('leaves a recording before, between and after the voices exactly as it was', () => {
    // Voices go to 0.3 to 2.3 s, 2.8 to 4.8 s and 5.3 to 7.3 s.
    for (const [where, at, seconds] of [['before', 0, 0.3], ['between', 2.3, 0.5], ['at the scene cut', 4.8, 0.5], ['after', 7.3, 2.7]] as const) {
      const doc = valid(record(project(), 'mine', at, seconds, { trimIn: secondsToTicks(0.5), gainDb: -3, fadeIn: secondsToTicks(0.1) }));
      expect(syncProblem(doc, false), where).toBeNull();
      const out = valid(sync(doc));
      expect(clipOf(out, 'mine'), where).toEqual(clipOf(doc, 'mine'));
      starts(out).forEach((s, i) => expect(s, where).toBeCloseTo([0.3, 2.8, 5.3][i]!, 5));
      expect(ownRecordings(out)).toBe(1);
    }
  });

  it('keeps several recordings and the music, and replaces only the voices, also when synced again', () => {
    let doc = record(record(record(project(), 'mine1', 0, 0.2), 'mine2', 8, 1), 'song', 0, 9, {}, 'music');
    doc = valid(sync(doc));
    const again = valid(sync(doc));
    for (const id of ['mine1', 'mine2', 'song']) expect(clipOf(again, id)).toEqual(clipOf(doc, id));
    expect(Object.keys(again.entities.audioClips)).toHaveLength(6);
    expect(starts(again)).toEqual(starts(doc));
    expect(ownRecordings(again)).toBe(2);
  });

  it('names the recording and the line when a voice needs that place, and changes nothing', () => {
    const doc = valid(record(project(), 'mine', 3, 1));
    expect(syncProblem(doc, false)).toBe('Your recording “mine.wav” is where the voice of line 2 goes. Move the recording on the timeline, then sync again.');
    expect(sync(doc)).toBe(doc);
    expect(sync(doc, true)).toBe(doc);
  });

  it('does not let fitted scenes end before a recording', () => {
    // Fitted, the project is 5.3 + 2.8 s long.
    const doc = valid(record(project(), 'mine', 8.5, 1));
    expect(syncProblem(doc, true)).toBe('The project would end at 8.1 s, before “mine.wav” does. Turn off “Fit scene lengths to the narration”, or move that sound.');
    expect(sync(doc, true)).toBe(doc);
    expect(syncProblem(doc, false)).toBeNull();
    valid(sync(doc, false));
  });

  it('still removes voice clips whose lines were replaced', () => {
    const doc = valid(sync(project()));
    const replaced = produce(doc, voiceCommands.importScript([{ text: 'New.' }], { voiceId: 'v', replace: true, createScenes: false, sceneSeconds: 5, ids }));
    expect(ownRecordings(replaced)).toBe(0);
    expect(Object.keys(valid(sync(replaced)).entities.audioClips)).toHaveLength(0);
  });
});

describe('Edited voices (DEV-254, VOICE-04 criterion 2)', () => {
  it('counts a voice that was trimmed, or whose volume or fades changed, and none after a sync', () => {
    const doc = valid(sync(project()));
    expect(editedVoices(doc)).toBe(0);
    const edits: Partial<Clip>[] = [{ duration: secondsToTicks(1) }, { trimIn: secondsToTicks(0.5), duration: secondsToTicks(1.5) }, { gainDb: -6 }, { fadeIn: secondsToTicks(0.1) }, { fadeOut: secondsToTicks(0.1) }];
    for (const edit of edits) {
      const edited = valid(produce(doc, (d) => void Object.assign(clipOf(d as ProjectDocument, 'gen2')!, edit)));
      expect(editedVoices(edited), JSON.stringify(edit)).toBe(1);
      expect(editedVoices(sync(edited))).toBe(0);
    }
  });

  it('does not count a voice that was only moved, or an edited recording', () => {
    const doc = valid(sync(project()));
    expect(editedVoices(valid(produce(doc, (d) => void (clipOf(d as ProjectDocument, 'gen3')!.start += secondsToTicks(1)))))).toBe(0);
    expect(editedVoices(valid(record(doc, 'mine', 8, 1, { gainDb: -6, trimIn: secondsToTicks(0.5) })))).toBe(0);
  });
});

describe('A sync never leaves a project that cannot be saved (DEV-254, KI-54)', () => {
  const lock = (doc: ProjectDocument) => produce(doc, (d) => void (d.entities.audioTracks.music!.locked = true));

  it('cuts music at the new end, with its fades, and names it', () => {
    // Fitted, the 10 s project is 8.1 s long.
    const doc = valid(record(project(), 'song', 1, 9, { fadeIn: secondsToTicks(1), fadeOut: secondsToTicks(8), trimIn: secondsToTicks(0.5) }, 'music'));
    expect(syncProblem(doc, true)).toBeNull();
    expect(cutBySync(doc, true)).toEqual({ names: ['song.wav'], end: '8.1 s' });
    const out = valid(sync(doc, true));
    const end = out.order.scenes.reduce((sum, id) => sum + out.entities.scenes[id]!.duration, 0);
    const song = clipOf(out, 'song')!;
    expect(song).toMatchObject({ start: secondsToTicks(1), trimIn: secondsToTicks(0.5), gainDb: 0 });
    expect(song.start + song.duration).toBe(end);
    expect(cutBySync(out, true).names).toEqual([]);
  });

  it('leaves music alone when it fits, and when the scenes keep their lengths', () => {
    const short = valid(record(project(), 'song', 0, 8, {}, 'music'));
    expect(clipOf(valid(sync(short, true)), 'song')).toEqual(clipOf(short, 'song'));
    const long = valid(record(project(), 'song', 0, 10, {}, 'music'));
    expect(cutBySync(long, false).names).toEqual([]);
    expect(clipOf(valid(sync(long, false)), 'song')).toEqual(clipOf(long, 'song'));
  });

  it('refuses when a sound on a locked track, or one that starts after the new end, is in the way', () => {
    const locked = valid(lock(record(project(), 'song', 0, 10, {}, 'music')));
    expect(syncProblem(locked, true)).toBe('The project would end at 8.1 s, before “song.wav” on the locked track “music” does. Unlock the track, or turn off “Fit scene lengths to the narration”.');
    const late = valid(record(project(), 'song', 9, 1, {}, 'music'));
    expect(syncProblem(late, true)).toBe('The project would end at 8.1 s, before “song.wav” does. Turn off “Fit scene lengths to the narration”, or move that sound.');
    for (const doc of [locked, late]) expect(sync(doc, true)).toBe(doc);
  });

  it('refuses voices that need more time than the project has', () => {
    const doc = valid(produce(project(), (d) => void Object.values(d.entities.scenes).forEach((s) => (s.duration = secondsToTicks(2)))));
    expect(syncProblem(doc, false)).toBe('The voices need 6.8 s, but the project is 4.0 s long. Turn on “Fit scene lengths to the narration”.');
    expect(sync(doc)).toBe(doc);
    valid(sync(doc, true));
  });

  it('holds for 400 random projects: refused and unchanged, or valid with the recordings untouched', () => {
    let seed = 254;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    let refused = 0;
    let cut = 0;
    for (let i = 0; i < 400; i++) {
      let doc = produce(project(), (d) => void Object.values(d.entities.scenes).forEach((s) => (s.duration = secondsToTicks(2 + Math.floor(random() * 8)))));
      const total = doc.order.scenes.reduce((sum, id) => sum + doc.entities.scenes[id]!.duration, 0) / TIMEBASE;
      for (const [id, track] of [['mine', 'vo'], ['song', 'music']] as const) {
        // A recording in one project of three, and music in most, often as long as the project.
        if (random() < (track === 'vo' ? 0.67 : 0.2)) continue;
        const seconds = track === 'vo' ? 0.2 + Math.floor(random() * 10) / 10 : Math.max(1, total - Math.floor(random() * 30) / 10);
        if (seconds <= total) doc = record(doc, id, Math.floor(random() * (total - seconds) * 10) / 10, seconds, {}, track);
      }
      if (random() < 0.2 && doc.entities.audioTracks.music) doc = lock(doc);
      valid(doc);
      const fit = random() < 0.6;
      const names = cutBySync(doc, fit).names;
      const out = sync(doc, fit);
      if (syncProblem(doc, fit) !== null) {
        refused++;
        expect(out).toBe(doc);
        continue;
      }
      valid(out);
      expect(clipOf(out, 'mine')).toEqual(clipOf(doc, 'mine'));
      if (names.length > 0) cut++;
      else expect(clipOf(out, 'song')).toEqual(clipOf(doc, 'song'));
    }
    // Both outcomes were really tried.
    expect(refused).toBeGreaterThan(40);
    expect(cut).toBeGreaterThan(40);
  });
});

describe('A sync keeps the voices equally loud (DEV-281)', () => {
  const amps: Record<string, number> = { gen1: 0.3, gen2: 0.03, gen3: 0.1 };
  const sounds = new Map(Object.entries(amps).map(([id, a]) => [id, { peaks: new Float32Array(Array.from({ length: 400 }, (_, i) => (i % 2 ? a : -a))), seconds: 2 }]));
  const level = (doc: ProjectDocument) => valid(produce(doc, voiceCommands.syncVoiceover({ fitScenes: false, trackId: 'vo', ids, sounds })));
  /** How loud each voice is heard, in dB. */
  const heard = (doc: ProjectDocument) => Object.entries(amps).map(([id, a]) => 20 * Math.log10(a) + clipOf(doc, id)!.gainDb + doc.entities.audioTracks.vo!.gainDb);
  const same = (doc: ProjectDocument, at: number) => heard(doc).forEach((x) => expect(Math.abs(x - at)).toBeLessThan(0.3));
  const setTrack = (doc: ProjectDocument, gainDb: number) => produce(doc, (d) => void (d.entities.audioTracks.vo!.gainDb = gainDb));

  it('gives one level, the same when synced again, and does not call it an edit', () => {
    const doc = level(project());
    same(doc, -10);
    expect(doc.entities.audioTracks.vo!.gainDb).toBeGreaterThan(0);
    expect(editedVoices(doc, sounds)).toBe(0);
    same(level(doc), -10);
    // A voice set back to 0 dB by hand is an edit here, not the normal volume.
    expect(editedVoices(produce(doc, (d) => void (clipOf(d as ProjectDocument, 'gen1')!.gainDb = 0)), sounds)).toBe(1);
  });

  it('levels a project from before the rule without a question, and lowers a raised track that nothing needs', () => {
    const old = valid(sync(project()));
    expect(editedVoices(old, sounds)).toBe(0);
    same(level(old), -10);
    // Without the sounds nothing stays raised, so nothing gets too loud.
    const plain = valid(sync(level(old)));
    expect(plain.entities.audioTracks.vo!.gainDb).toBe(0);
    expect(['gen1', 'gen2', 'gen3'].map((a) => clipOf(plain, a)!.gainDb)).toEqual([0, 0, 0]);
  });

  it('asks before it undoes a track you raised, and keeps one you turned down', () => {
    const doc = valid(sync(project()));
    expect(editedVoices(setTrack(doc, 3), sounds)).toBe(3);
    const low = level(setTrack(doc, -6));
    expect(low.entities.audioTracks.vo!.gainDb).toBe(-6);
    expect(heard(low)[0]!).toBeCloseTo(-16, 0);
    expect(editedVoices(low, sounds)).toBe(0);
  });

  it('never changes how loud your own recording is', () => {
    for (const track of [0, 9, -6]) {
      const doc = setTrack(valid(record(project(), 'mine', 8, 1, { gainDb: -3 })), track);
      const out = level(doc);
      expect(out.entities.audioTracks.vo!.gainDb).toBe(track);
      expect(clipOf(out, 'mine')).toEqual(clipOf(doc, 'mine'));
    }
  });
});
