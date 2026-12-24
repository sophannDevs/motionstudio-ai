// DEV-222 (LIP-03 criteria 3 to 5): a mouth that follows one audio clip, as a recipe on the project.
import { produce } from 'immer';
import { describe, expect, it } from 'vitest';
import type { SoundPeaks } from '../../src/shared/audio';
import { applyClipMouth, clipHasSound, clipMouthKeys, clipMouthProblem, mouthLayers, suggestMouthLayer } from '../../src/shared/commands';
import { TIMEBASE, validateProject, type Asset, type ProjectDocument } from '../../src/shared/schema';
import { FRAME, keyDoc } from '../support/keyDoc';
import { PART_IMAGES, addCharacterLayer, cutoutCharacter, type PartImageName } from '../support/rig';

const NOW = '2026-12-24T09:00:00.000Z';
const base = { storage: 'copied' as const, sizeBytes: 10, sha256: 'a'.repeat(64), importedAt: NOW };
const image = (id: string, width: number, height: number): Asset => ({ ...base, id, kind: 'image', name: id, path: `assets/images/${id}.png`, mime: 'image/png', image: { width, height, hasAlpha: true }, origin: { kind: 'import' } });
/** 3 s with sound from 0.5 to 0.7 s and from 1.5 to 1.7 s, at 200 (min, max) pairs a second. */
const SOUND: SoundPeaks = { peaks: Float32Array.from({ length: 1200 }, (_, i) => ((i >= 200 && i < 280) || (i >= 600 && i < 680) ? (i % 2 ? 0.5 : -0.5) : 0)), seconds: 3 };
const SILENCE: SoundPeaks = { peaks: new Float32Array(1200), seconds: 3 };

/** Kim and Lee, both with a mouth set, and a 3 s clip of Lee's line that starts at 2 s. */
function project(change: (d: ProjectDocument) => void = () => {}): ProjectDocument {
  return produce(keyDoc({}), (d) => {
    const doc = d as ProjectDocument;
    const names = Object.keys(PART_IMAGES) as PartImageName[];
    for (const n of names) doc.entities.assets[n] = image(n, PART_IMAGES[n].w, PART_IMAGES[n].h);
    const images = Object.fromEntries(names.map((n) => [n, n])) as Record<PartImageName, string>;
    addCharacterLayer(doc, cutoutCharacter('kim', 'Kim', images), { x: 500, y: 500 });
    addCharacterLayer(doc, cutoutCharacter('lee', 'Lee', images), { x: 900, y: 500 });
    doc.entities.assets.talk = { ...base, id: 'talk', kind: 'audio', name: 'talk.wav', path: 'assets/audio/talk.wav', mime: 'audio/wav', audio: { duration: 3 * TIMEBASE, sampleRate: 48000, channels: 1 }, origin: { kind: 'import' } };
    doc.entities.audioTracks.vo = { id: 'vo', name: 'Voiceover', kind: 'voiceover', muted: false, solo: false, locked: false, gainDb: 0, pan: 0 };
    doc.order.audioTracks.push('vo');
    doc.entities.audioClips.clip = { id: 'clip', audioTrackId: 'vo', start: 2 * TIMEBASE, duration: 3 * TIMEBASE, source: { kind: 'asset', assetId: 'talk' }, trimIn: 0, gainDb: 0, fadeIn: 0, fadeOut: 0 };
    change(doc);
  });
}
const PATH = 'swap.kim_mouths';
const M = { clipId: 'clip', layerId: 'L_kim' };
const run = (doc: ProjectDocument, sound = SOUND, prefix = 'k') => {
  let n = 0;
  return produce(doc, applyClipMouth(M, sound, () => `${prefix}${++n}`));
};
const frames = (doc: ProjectDocument) => doc.entities.layers.L_kim!.anim[PATH]!.keys.map((k) => [k.t / FRAME, k.value]);
const REST = 'kim_rest';
const OPEN = 'kim_AI';
/** Shut at the clip's first frame, open at each sound for 6 frames. */
const MADE = [[60, REST], [75, OPEN], [81, REST], [105, OPEN], [111, REST]];

describe('a mouth that follows a clip', () => {
  it('writes ordinary hold keys on that layer only, in the clip’s time', () => {
    const before = project();
    const doc = run(before);
    expect(validateProject(doc)).toMatchObject({ ok: true });
    expect(frames(doc)).toEqual(MADE);
    expect(doc.entities.layers.L_kim!.anim[PATH]!.keys.every((k) => k.ease === 'hold')).toBe(true);
    expect({ ...doc.entities.layers, L_kim: null }).toEqual({ ...before.entities.layers, L_kim: null });
    expect(doc.entities.audioClips).toBe(before.entities.audioClips);
  });

  it('gives the same keys again apart from IDs (criterion 3)', () => {
    const once = run(project());
    expect(frames(run(project(), SOUND, 'x'))).toEqual(frames(once));
    expect(frames(run(once, SOUND, 'x'))).toEqual(frames(once));
  });

  it('replaces only mouth keys inside the clip’s time (criterion 5)', () => {
    const key = (id: string, frame: number, value: string | number) => ({ id, t: frame * FRAME, value, ease: 'hold' as const });
    const other = { keys: [key('arm', 70, 5)] };
    const before = project((d) => {
      // The clip is shown from frame 60 to frame 149; frame 150 is the first one after it.
      d.entities.layers.L_kim!.anim = { [PATH]: { keys: [key('a', 59, OPEN), key('b', 60, OPEN), key('c', 90, OPEN), key('d', 149, OPEN), key('e', 150, OPEN)] }, 'part.kim_arm.rotation': other };
    });
    expect(clipMouthKeys(before, M)).toBe(3);
    const doc = run(before);
    expect(frames(doc)).toEqual([[59, OPEN], ...MADE, [150, OPEN]]);
    const ids = doc.entities.layers.L_kim!.anim[PATH]!.keys.map((k) => k.id);
    expect([ids[0], ids.at(-1)]).toEqual(['a', 'e']);
    expect(doc.entities.layers.L_kim!.anim['part.kim_arm.rotation']).toEqual(other);
    expect(clipMouthKeys(doc, M)).toBe(MADE.length);
  });

  it('keeps the keys of a clip that touches it, also when they meet between two frames', () => {
    const meet = 5 * TIMEBASE + Math.round(FRAME / 3);
    const before = project((d) => {
      const clip = d.entities.audioClips.clip!;
      clip.start = meet - clip.duration;
      d.entities.audioClips.next = { ...clip, id: 'next', start: meet };
    });
    let n = 0;
    const add = (doc: ProjectDocument, clipId: string) => produce(doc, applyClipMouth({ ...M, clipId }, SOUND, () => `t${++n}`));
    const keys = (doc: ProjectDocument) => doc.entities.layers.L_kim!.anim[PATH]!.keys;
    const first = keys(add(before, 'clip'));
    const both = add(add(before, 'clip'), 'next');
    expect(validateProject(both)).toMatchObject({ ok: true });
    expect(first.every((k) => k.t < meet && k.t % FRAME === 0)).toBe(true);
    expect(keys(both).filter((k) => k.t < meet).map((k) => [k.t, k.value])).toEqual(first.map((k) => [k.t, k.value]));
    expect(keys(both).filter((k) => k.t >= meet)).toHaveLength(MADE.length);
    // Running the first again leaves the second alone.
    expect(keys(add(both, 'clip')).filter((k) => k.t >= meet)).toEqual(keys(both).filter((k) => k.t >= meet));
  });

  it('follows the part of the recording a trimmed clip plays', () => {
    const doc = run(project((d) => Object.assign(d.entities.audioClips.clip!, { trimIn: TIMEBASE, duration: TIMEBASE })));
    expect(frames(doc)).toEqual([[60, REST], [75, OPEN], [81, REST]]);
  });

  it('changes nothing for a silent clip, a locked layer or group, or a character without a mouth set', () => {
    const doc = project();
    expect([clipHasSound(doc, 'clip', SOUND), clipHasSound(doc, 'clip', SILENCE), clipHasSound(doc, 'gone', SOUND)]).toEqual([true, false, false]);
    expect(run(doc, SILENCE)).toBe(doc);
    const locked = project((d) => void (d.entities.layers.L_kim!.locked = true));
    expect(clipMouthProblem(locked, M)).toBe('Locked. Unlock the layer to edit its keys.');
    expect(run(locked)).toBe(locked);
    const bare = project((d) => void delete d.entities.characters.kim!.rig!.parts.kim_mouth!.swapSetId);
    expect(clipMouthProblem(bare, M)).toMatch(/^Needs a character on the timeline/);
    expect(run(bare)).toBe(bare);
    expect(clipMouthProblem(doc, { ...M, clipId: 'gone' })).toBe('The clip no longer exists.');
  });

  it('offers the speaker of a script line first, and otherwise the first character with a mouth', () => {
    const doc = project();
    expect(mouthLayers(doc).map((l) => l.id)).toEqual(['L_kim', 'L_lee']);
    expect(suggestMouthLayer(doc, 'clip')).toBe('L_kim');
    const spoken = project((d) => {
      d.entities.lines.li = { id: 'li', speakerId: 'lee' } as never;
      d.entities.takes.tk = { id: 'tk', lineId: 'li', audioAssetId: 'talk' } as never;
    });
    expect(suggestMouthLayer(spoken, 'clip')).toBe('L_lee');
    // A speaker without a usable mouth cannot be offered, so the first character that has one is.
    const mute = produce(spoken, (d) => void delete d.entities.characters.lee!.rig!.parts.lee_mouth!.swapSetId);
    expect(suggestMouthLayer(mute, 'clip')).toBe('L_kim');
    const none = project((d) => {
      for (const c of ['kim', 'lee']) delete d.entities.characters[c]!.rig!.parts[`${c}_mouth`]!.swapSetId;
    });
    expect(suggestMouthLayer(none, 'clip')).toBeUndefined();
  });
});
