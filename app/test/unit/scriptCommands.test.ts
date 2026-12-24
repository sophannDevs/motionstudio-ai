// DEV-200 (STORY-03 criteria 3 to 5): matching speakers to characters, the one script command, a voice per
// speaker, and the refusals. Every changed document must still validate.
import { produce } from 'immer';
import { describe, expect, it } from 'vitest';
import { addCharacterLayer, createCharacter, deleteCharacter } from '../../src/shared/commands';
import { NEW_PROJECT_DEFAULTS, TIMEBASE, newProjectDocument, secondsToTicks, validateProject, type Asset, type ProjectDocument, type Take } from '../../src/shared/schema';
import { parseDialogueScript } from '../../src/shared/text/script';
import { createProjectStore } from '../../src/renderer/state/projectStore';
import { VOICE_PRESETS, castScript, lineStatus, matchSpeakers, orderedLines, referenceFor, scriptProblem, takesOf, voiceCommands, type CastScript } from '../../src/renderer/state/voiceCommands';

const NOW = '2026-12-22T09:00:00.000Z';
const SCRIPT = '[ថ្នាក់រៀន]\nAlex: សួស្តី Mia!\nMia: សួស្តី Alex!\n[ក្រៅ]\nAlex: តោះទៅលេង។';

let n = 0;
const ids = () => `x-${++n}`;

function asset(id: string, kind: 'image' | 'audio', origin: 'import' | 'generated' = 'import'): Asset {
  const base = { id, name: id, storage: 'copied' as const, sizeBytes: 10, sha256: 'a'.repeat(64), importedAt: NOW, origin: origin === 'import' ? ({ kind: 'import' } as const) : ({ kind: 'generated', engine: 'voxcpm2' } as const) };
  return kind === 'image'
    ? { ...base, kind, path: `assets/images/${id}.png`, mime: 'image/png', image: { width: 100, height: 200, hasAlpha: true } }
    : { ...base, kind, path: `assets/audio/${id}.wav`, mime: 'audio/wav', audio: { duration: 2 * TIMEBASE, sampleRate: 48000, channels: 1 } };
}

function project(names: string[] = ['Alex', 'Mia']): ProjectDocument {
  const doc = newProjectDocument({ ids: { project: 'p', scene: 's1', camera: 'cam' }, name: 'T', settings: NEW_PROJECT_DEFAULTS.settings, now: NOW, appVersion: '0.1.0' });
  return produce(doc, (d) => {
    for (const name of names) {
      const a = asset(`img-${name}`, 'image');
      d.entities.assets[a.id] = a as never;
      createCharacter({ id: `c-${name}`, name, kind: 'static', asset: a, speakerColor: '#112233', rootPartId: `root-${name}` })(d);
    }
  });
}

const valid = (doc: ProjectDocument) => {
  expect(validateProject(doc)).toMatchObject({ ok: true });
  return doc;
};

function input(doc: ProjectDocument, raw: string): CastScript {
  const parsed = parseDialogueScript(raw);
  if (!parsed.ok) throw new Error(parsed.problems[0]!.message);
  const cast = castScript(doc, parsed.script, matchSpeakers(doc, parsed.script.speakers));
  if (!cast.ok) throw new Error(cast.reason);
  return cast.input;
}

const applied = (doc: ProjectDocument, raw: string) => valid(produce(doc, voiceCommands.applyScript(input(doc, raw), ids)));

/** A generated take of one line with its voice's settings, as voiceActions records it. */
function addTake(doc: ProjectDocument, lineId: string): ProjectDocument {
  const line = doc.entities.lines[lineId]!;
  const voice = doc.entities.voices[line.voiceId!]!;
  const audio = asset(`a-${++n}`, 'audio', 'generated');
  const reference = referenceFor(doc, line);
  const take: Take = { id: `tk-${n}`, lineId, n: takesOf(doc, lineId).length + 1, audioAssetId: audio.id, duration: 2 * TIMEBASE, voiceId: voice.id, engine: 'voxcpm2', modelVersion: '2.0.3', params: voice.params, textSnapshot: line.text, createdAt: NOW, ...(reference ? { referenceAssetId: reference } : {}) };
  return produce(doc, voiceCommands.addTake(take, audio));
}

const withTakes = (doc: ProjectDocument) => valid(orderedLines(doc).reduce((d, l) => addTake(d, l.id), doc));
const synced = (doc: ProjectDocument) => valid(produce(doc, voiceCommands.syncVoiceover({ fitScenes: true, trackId: 'tr-vo', ids })));
const voiceOf = (doc: ProjectDocument, characterId: string) => doc.entities.voices[orderedLines(doc).find((l) => l.speakerId === characterId)!.voiceId!]!;
const sceneTitles = (doc: ProjectDocument) => doc.order.scenes.map((id) => doc.entities.scenes[id]!.title);
const audioAssets = (doc: ProjectDocument) => Object.values(doc.entities.assets).filter((a) => a.kind === 'audio').length;

describe('the language of a line (VOICE-09, DEV-220)', () => {
  const langs = (doc: ProjectDocument) => orderedLines(doc).map((l) => l.lang);

  it('is saved from the text when a script is applied or imported', () => {
    const doc = applied(project(), 'Alex: Hello Mia!\nMia: សួស្តី Alex!\nAlex: 2026');
    expect(langs(doc)).toEqual(['en', 'km', 'km']);
    const imported = produce(doc, voiceCommands.importScript([{ text: 'Good morning.' }, { text: 'អរគុណ។' }], { voiceId: orderedLines(doc)[0]!.voiceId!, replace: true, createScenes: false, sceneSeconds: 5, ids }));
    expect(langs(valid(imported))).toEqual(['en', 'km']);
  });

  it('follows an edit, and stays when the new text does not tell', () => {
    let doc = applied(project(), 'Alex: សួស្តី');
    const id = orderedLines(doc)[0]!.id;
    const edit = (text: string) => (doc = valid(produce(doc, voiceCommands.setLineText(id, text)))).entities.lines[id]!.lang;
    expect([edit('Hello'), edit('2026'), edit('អរគុណ')]).toEqual(['en', 'en', 'km']);
  });

  it('keeps the takes of an English line saved as Khmer by an older version', () => {
    const script = 'Alex: Hello Mia!';
    const old = produce(withTakes(applied(project(), script)), (d) => {
      for (const l of Object.values(d.entities.lines)) l.lang = 'km';
    });
    expect(orderedLines(old).map((l) => lineStatus(old, l))).toEqual(['ready']);
    const again = applied(old, script);
    expect(langs(again)).toEqual(['en']);
    expect(orderedLines(again).map((l) => lineStatus(again, l))).toEqual(['ready']);
    expect(again.entities.takes).toEqual(old.entities.takes);
  });
});

describe('speakers and characters', () => {
  it('matches a speaker to the character of that name, ignoring case', () => {
    expect(matchSpeakers(project(), ['ALEX', 'mia', 'Sok'])).toEqual({ ALEX: 'c-Alex', mia: 'c-Mia' });
  });

  it('needs a character for every speaker, and a different one for each', () => {
    const parsed = parseDialogueScript(SCRIPT);
    if (!parsed.ok) throw new Error('parse');
    expect(castScript(project(), parsed.script, { Alex: 'c-Alex' })).toEqual({ ok: false, reason: 'Choose a character for “Mia”.' });
    expect(castScript(project(), parsed.script, { Alex: 'c-Alex', Mia: 'c-Alex' })).toEqual({ ok: false, reason: '“Alex” and “Mia” cannot both be Alex.' });
  });
});

describe('applyScript', () => {
  it('makes scenes and lines, each speaker with their own voice, and keeps the text', () => {
    const doc = applied(project(), SCRIPT);
    expect(sceneTitles(doc)).toEqual(['ថ្នាក់រៀន', 'ក្រៅ']);
    expect(orderedLines(doc).map((l) => [l.speakerId, l.text, doc.order.scenes.indexOf(l.sceneId)])).toEqual([
      ['c-Alex', 'សួស្តី Mia!', 0],
      ['c-Mia', 'សួស្តី Alex!', 0],
      ['c-Alex', 'តោះទៅលេង។', 1],
    ]);
    expect(Object.keys(doc.entities.voices)).toHaveLength(2);
    expect(voiceOf(doc, 'c-Alex')).toMatchObject({ name: 'Alex', params: VOICE_PRESETS['man_low']!.params });
    expect(voiceOf(doc, 'c-Mia')).toMatchObject({ name: 'Mia', params: VOICE_PRESETS['woman_bright']!.params });
    expect(new Set(orderedLines(doc).filter((l) => l.speakerId === 'c-Alex').map((l) => l.voiceId)).size).toBe(1);
  });

  it('gives four speakers four different voice descriptions', () => {
    const doc = applied(project(['A', 'B', 'C', 'D']), 'A: ក\nB: ខ\nC: គ\nD: ឃ');
    expect(new Set(Object.values(doc.entities.voices).map((v) => v.params.style)).size).toBe(4);
  });

  it('keeps the takes of unchanged lines on a second import and drops the others with their audio', () => {
    const first = synced(withTakes(applied(project(), SCRIPT)));
    expect(Object.keys(first.entities.audioClips)).toHaveLength(3);
    const [a, b, c] = orderedLines(first);
    const second = applied(first, '[ថ្នាក់រៀន ២]\nAlex: សួស្តី Mia!\nMia: អរុណសួស្តី!\n[ក្រៅ]\nAlex: តោះទៅលេង។');

    const [a2, b2, c2] = orderedLines(second);
    expect([a2!.id, c2!.id]).toEqual([a!.id, c!.id]);
    expect(b2!.id).not.toBe(b!.id);
    expect(second.entities.lines[b!.id]).toBeUndefined();
    expect(Object.values(second.entities.takes).map((t) => t.lineId).sort()).toEqual([a!.id, c!.id].sort());
    expect(audioAssets(second)).toBe(2);
    expect([lineStatus(second, a2!), lineStatus(second, b2!)]).toEqual(['ready', 'none']);
    expect(second.order.scenes).toEqual(first.order.scenes);
    expect(sceneTitles(second)[0]).toBe('ថ្នាក់រៀន ២');
    expect(Object.keys(second.entities.voices)).toEqual(Object.keys(first.entities.voices));
    // Take clips leave the timeline until the next sync.
    expect(Object.keys(second.entities.audioClips)).toHaveLength(0);
    expect(Object.keys(synced(withTakes(second)).entities.audioClips)).toHaveLength(3);
  });

  it('keeps one set of takes for each repeat of a sentence', () => {
    const first = withTakes(applied(project(), 'Alex: បាទ\nMia: ចាស\nAlex: បាទ'));
    const again = applied(first, 'Alex: បាទ\nMia: ចាស\nAlex: បាទ');
    expect(orderedLines(again).map((l) => l.id)).toEqual(orderedLines(first).map((l) => l.id));
    expect(Object.keys(again.entities.takes)).toHaveLength(3);
    const fewer = applied(again, 'Alex: បាទ\nMia: ចាស');
    expect(Object.keys(fewer.entities.takes)).toHaveLength(2);
    expect(audioAssets(fewer)).toBe(2);
  });

  it('removes extra scenes, and a preview range that would pass the new end', () => {
    const two = produce(applied(project(), SCRIPT), (d) => {
      d.range = { in: 0, out: d.order.scenes.reduce((sum, id) => sum + d.entities.scenes[id]!.duration, 0) };
    });
    const one = applied(valid(two), 'Alex: សួស្តី Mia!');
    expect(one.order.scenes).toEqual([two.order.scenes[0]]);
    expect(Object.keys(one.entities.scenes)).toHaveLength(1);
    expect(one.range).toBeUndefined();
  });

  it('is one undo step that restores the document', () => {
    const before = synced(withTakes(applied(project(), SCRIPT)));
    const store = createProjectStore();
    store.getState().load({ projectId: 'p', displayName: 'T', session: 'abcdefghijklmnop', document: before, revision: 0, availability: {} });
    expect(store.getState().apply('Apply script', voiceCommands.applyScript(input(before, 'Mia: ថ្មី'), ids))).toBe(true);
    valid(store.getState().doc!);
    store.getState().undo();
    expect(store.getState().doc).toEqual(before);
  });

  it('clears a reference whose line is dropped, and marks the lines made with it Changed', () => {
    let doc = applied(project(), SCRIPT);
    const [alex1, , alex2] = orderedLines(doc);
    doc = addTake(doc, alex1!.id);
    const anchor = takesOf(doc, alex1!.id)[0]!;
    doc = produce(doc, voiceCommands.setAnchor(alex1!.voiceId!, anchor.id));
    doc = valid(addTake(doc, alex2!.id));
    expect(takesOf(doc, alex2!.id)[0]!.referenceAssetId).toBe(anchor.audioAssetId);

    const next = applied(doc, SCRIPT.replace('សួស្តី Mia!', 'អរុណសួស្តី!'));
    expect(next.entities.voices[alex2!.voiceId!]!.anchorTakeId).toBeUndefined();
    expect(next.entities.assets[anchor.audioAssetId]).toBeUndefined();
    expect(lineStatus(next, next.entities.lines[alex2!.id]!)).toBe('changed');
  });

  it('accepts voice clips left behind by "Import lines" with replace', () => {
    const first = synced(withTakes(applied(project(), SCRIPT)));
    const replaced = valid(produce(first, voiceCommands.importScript([{ text: 'សួស្តី។' }], { voiceId: orderedLines(first)[0]!.voiceId!, replace: true, createScenes: false, sceneSeconds: 5, ids })));
    expect(Object.keys(replaced.entities.audioClips)).toHaveLength(3);
    expect(scriptProblem(replaced, input(replaced, SCRIPT))).toBeNull();
    expect(Object.keys(applied(replaced, SCRIPT).entities.audioClips)).toHaveLength(0);
  });

  it('keeps each speaker’s voice after "Import lines" borrowed one', () => {
    const first = applied(project(), SCRIPT);
    const voices = Object.keys(first.entities.voices);
    const borrowed = valid(produce(first, voiceCommands.importScript([{ text: 'សួស្តី។' }], { voiceId: orderedLines(first)[0]!.voiceId!, replace: true, createScenes: false, sceneSeconds: 5, ids })));
    const again = applied(borrowed, SCRIPT);
    expect(Object.keys(again.entities.voices)).toEqual(voices);
  });

  it('refuses a line or a title that would not save', () => {
    const doc = project();
    const line = { characterId: 'c-Alex', text: 'ក' };
    for (const bad of [{ title: '', lines: [line] }, { title: 'ក', lines: [{ ...line, text: '' }] }, { title: 'ក', lines: [{ ...line, text: 'ក'.repeat(121) }] }]) {
      expect(scriptProblem(doc, { scenes: [bad] })).toMatch(/empty or too long/);
    }
  });

  it('keeps camera keys, even past the new end', () => {
    const doc = valid(
      produce(applied(project(), SCRIPT), (d) => {
        d.entities.layers['cam']!.anim['x'] = { keys: [{ id: 'k-cam', t: secondsToTicks(8), value: 10, ease: 'linear' }] };
      }),
    );
    expect(applied(doc, 'Alex: សួស្តី Mia!').entities.layers['cam']!.anim['x']!.keys).toHaveLength(1);
  });

  it('refuses a project with a layer, and changes nothing', () => {
    const doc = project();
    const script = input(doc, SCRIPT);
    const busy = valid(produce(doc, addCharacterLayer({ id: 'l1', clipId: 'cl1', character: doc.entities.characters['c-Alex']!, size: { width: 100, height: 200 }, span: { start: 0, duration: secondsToTicks(1) } })));
    expect(scriptProblem(busy, script)).toMatch(/already has content on the timeline/);
    expect(produce(busy, voiceCommands.applyScript(script, ids))).toBe(busy);
  });

  it('refuses a project with music on the timeline', () => {
    const doc = project();
    const script = input(doc, SCRIPT);
    const busy = valid(
      produce(doc, (d) => {
        d.entities.assets['a-music'] = asset('a-music', 'audio') as never;
        d.entities.audioTracks['tr-m'] = { id: 'tr-m', name: 'Music', kind: 'music', muted: false, solo: false, locked: false, gainDb: 0, pan: 0 };
        d.order.audioTracks.push('tr-m');
        d.entities.audioClips['ac-m'] = { id: 'ac-m', audioTrackId: 'tr-m', start: 0, duration: 2 * TIMEBASE, source: { kind: 'asset', assetId: 'a-music' }, trimIn: 0, gainDb: 0, fadeIn: 0, fadeOut: 0 };
      }),
    );
    expect(scriptProblem(busy, script)).toMatch(/music or other audio/);
    expect(produce(busy, voiceCommands.applyScript(script, ids))).toBe(busy);
  });
});

describe('voices per speaker', () => {
  it('keeps a voice reference to its own voice', () => {
    const doc = withTakes(applied(project(), SCRIPT));
    const [alex1, mia, alex2] = orderedLines(doc);
    const miaTake = takesOf(doc, mia!.id)[0]!;
    // Another voice's take is not a reference for this one.
    expect(produce(doc, voiceCommands.setAnchor(alex1!.voiceId!, miaTake.id))).toBe(doc);
    const anchored = valid(produce(doc, voiceCommands.setAnchor(mia!.voiceId!, miaTake.id)));
    expect([alex1!, alex2!].map((l) => referenceFor(anchored, l))).toEqual([undefined, undefined]);
    expect([alex1!, alex2!].map((l) => lineStatus(anchored, l))).toEqual(['ready', 'ready']);
  });

  it('marks a line Changed when its take is in another voice', () => {
    const doc = withTakes(applied(project(), SCRIPT));
    const [alex, mia] = orderedLines(doc);
    const moved = produce(doc, (d) => {
      d.entities.lines[alex!.id]!.voiceId = mia!.voiceId;
    });
    expect(lineStatus(moved, moved.entities.lines[alex!.id]!)).toBe('changed');
  });

  it('keeps the lines and voices of a deleted character, without the speaker', () => {
    const doc = withTakes(applied(project(), SCRIPT));
    const gone = valid(produce(doc, deleteCharacter('c-Alex')));
    expect(orderedLines(gone).map((l) => l.speakerId)).toEqual([undefined, 'c-Mia', undefined]);
    expect(Object.keys(gone.entities.voices)).toHaveLength(2);
    expect(Object.keys(gone.entities.takes)).toHaveLength(3);
  });
});
