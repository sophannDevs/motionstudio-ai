// DEV-201 (STORY-04): the staging rules and the one-step build. Take lengths are uneven on purpose, so lines
// start and end between frames. Without a canvas, text is measured by the app's stand-in formula, so real Khmer
// widths are not proven here.
import { produce } from 'immer';
import { describe, expect, it } from 'vitest';
import { addMouthSet, addSwapSet, captionRows, createCharacter, deleteCharacter, planSort, removePart, removeSwapSet, speakingCharacters, stageScript, type StageChoices } from '../../src/shared/commands';
import type { SoundPeaks } from '../../src/shared/audio';
import { measureText } from '../../src/renderer/stage/textMetrics';
import { corners, evaluate, multiply, type EvalContext, type TextContent } from '../../src/shared/evaluator';
import { NEW_PROJECT_DEFAULTS, TIMEBASE, newProjectDocument, secondsToTicks, validateProject, type Asset, type ProjectDocument, type Take } from '../../src/shared/schema';
import { parseDialogueScript } from '../../src/shared/text/script';
import { frameToTick, projectDuration, tickToFrame } from '../../src/shared/time';
import { buildAnimation, buildProblem, planAnimation, soundsNeeded, type BuildContext } from '../../src/renderer/state/production';
import { createProjectStore } from '../../src/renderer/state/projectStore';
import { castScript, matchSpeakers, orderedLines, voiceCommands } from '../../src/renderer/state/voiceCommands';

const NOW = '2026-12-22T09:00:00.000Z';
const SCRIPT = '[ថ្នាក់រៀន]\nAlex: សួស្តី Mia!\nMia: សួស្តី Alex!\n[ក្រៅ]\nAlex: តោះទៅលេងនៅសួនច្បារជាមួយគ្នាក្រោយម៉ោងរៀន ព្រោះថ្ងៃនេះអាកាសធាតុល្អណាស់។\n[ផ្ទះ]\nMia: បាទ។';
const CHOICES: StageChoices = { backgroundAssetId: 'bg', captions: true, captionColor: 'white', cameraCuts: true, mouths: true };

/** The recording of every take made here: sound at SOUND, silence elsewhere, at 200 (min, max) pairs a second. */
const recordings = new Map<string, SoundPeaks>();
const SOUND = [[0.2, 0.4], [0.8, 1]] as const;
function record(assetId: string, seconds: number): void {
  const pairs = Math.ceil(seconds * 200);
  const peaks = new Float32Array(pairs * 2);
  for (let i = 0; i < pairs; i++) if (SOUND.some(([from, to]) => (i / pairs) * seconds >= from && (i / pairs) * seconds < to)) peaks.set([-0.5, 0.5], i * 2);
  recordings.set(assetId, { peaks, seconds });
}

const context = (prefix = 'n', sounds: BuildContext['sounds'] = recordings): BuildContext => {
  let n = 0;
  return { missing: new Set(), sounds, newId: () => `${prefix}-${++n}` };
};
const evalContext: EvalContext = { purpose: 'export', textMetrics: measureText, missing: new Set() };

let seq = 0;
function asset(id: string, kind: 'image' | 'audio', extra: { width?: number; height?: number; seconds?: number } = {}): Asset {
  const base = { id, name: id, storage: 'copied' as const, sizeBytes: 10, sha256: 'a'.repeat(64), importedAt: NOW };
  return kind === 'image'
    ? { ...base, kind, path: `assets/images/${id}.png`, mime: 'image/png', origin: { kind: 'import' }, image: { width: extra.width ?? 400, height: extra.height ?? 900, hasAlpha: true } }
    : { ...base, kind, path: `assets/audio/${id}.wav`, mime: 'audio/wav', origin: { kind: 'generated', engine: 'voxcpm2' }, audio: { duration: Math.round((extra.seconds ?? 1.2345) * TIMEBASE), sampleRate: 48000, channels: 1 } };
}

interface Setup {
  width?: number;
  height?: number;
  fps?: number;
  pauseMs?: number;
  script?: string;
}

/** Alex: a cut-out character with a mouth set. Mia: a static one. Then the script, with one take a line. */
function project({ width = 1920, height = 1080, fps = 30, pauseMs = 250, script = SCRIPT }: Setup = {}): ProjectDocument {
  const settings = { ...NEW_PROJECT_DEFAULTS.settings, width, height, fps } as ProjectDocument['settings'];
  const empty = newProjectDocument({ ids: { project: 'p', scene: 's1', camera: 'cam' }, name: 'T', settings, now: NOW, appVersion: '0.1.0' });
  const cast = produce(empty, (d) => {
    for (const a of [asset('bg', 'image', { width: 1600, height: 900 }), asset('body', 'image'), asset('mouth-rest', 'image', { width: 80, height: 40 }), asset('mouth-ai', 'image', { width: 80, height: 40 }), asset('mia', 'image')])
      d.entities.assets[a.id] = a as never;
    createCharacter({ id: 'alex', name: 'Alex', kind: 'cutout', asset: d.entities.assets['body'] as Asset, speakerColor: '#112233', rootPartId: 'torso' })(d);
    addSwapSet(
      'alex',
      {
        set: { id: 'mouths', slot: 'mouth', name: 'Mouth' },
        variants: [
          { id: 'v-rest', name: 'rest', assetId: 'mouth-rest', mouthShape: 'rest' },
          { id: 'v-ai', name: 'AI', assetId: 'mouth-ai', mouthShape: 'AI' },
        ],
        part: { id: 'mouth', name: 'Mouth', parentId: 'torso' },
      },
      d.entities.assets as never,
    )(d);
    createCharacter({ id: 'miaC', name: 'Mia', kind: 'static', asset: d.entities.assets['mia'] as Asset, speakerColor: '#445566', rootPartId: 'r' })(d);
  });
  const parsed = parseDialogueScript(script);
  if (!parsed.ok) throw new Error(parsed.problems[0]!.message);
  const input = castScript(cast, parsed.script, matchSpeakers(cast, parsed.script.speakers));
  if (!input.ok) throw new Error(input.reason);
  let doc = produce(cast, voiceCommands.applyScript(input.input, () => `s-${++seq}`));
  doc = produce(doc, (d) => {
    for (const v of Object.values(d.entities.voices)) v.params.pauseMs = pauseMs;
  });
  orderedLines(doc).forEach((line, i) => {
    const voice = doc.entities.voices[line.voiceId!]!;
    const audio = asset(`a-${++seq}`, 'audio', { seconds: 1.2345 + i * 0.111 });
    record(audio.id, 1.2345 + i * 0.111);
    const take: Take = { id: `tk-${seq}`, lineId: line.id, n: 1, audioAssetId: audio.id, duration: audio.audio!.duration, voiceId: voice.id, engine: 'voxcpm2', modelVersion: '2.0.3', params: voice.params, textSnapshot: line.text, createdAt: NOW };
    doc = produce(doc, voiceCommands.addTake(take, audio));
  });
  expect(validateProject(doc)).toMatchObject({ ok: true });
  return doc;
}

const build = (doc: ProjectDocument, choices: StageChoices = CHOICES, ctx = context()) => {
  const out = produce(doc, buildAnimation(choices, ctx));
  expect(validateProject(out)).toMatchObject({ ok: true });
  return out;
};

const layersOf = (doc: ProjectDocument, kind: string) => Object.values(doc.entities.layers).filter((l) => l.kind === kind);
const character = (doc: ProjectDocument, id: string) => layersOf(doc, 'character').find((l) => l.characterId === id)!;
const clipsOf = (doc: ProjectDocument, layerId: string) => Object.values(doc.entities.clips).filter((c) => c.layerId === layerId).sort((a, b) => a.start - b.start);
const captionLayers = (doc: ProjectDocument) => (layersOf(doc, 'group')[0]?.children ?? []).map((id) => doc.entities.layers[id]!);
/** Each line's voice clip, in script order. */
const spoken = (doc: ProjectDocument) =>
  orderedLines(doc).map((l) => {
    const clip = Object.values(doc.entities.audioClips).find((c) => c.source.assetId === doc.entities.takes[l.approvedTakeId!]!.audioAssetId)!;
    return { line: l, start: clip.start, end: clip.start + clip.duration };
  });

/** Every caption drawn at the tick has its whole box inside the frame. */
function captionsInFrame(doc: ProjectDocument, tick: number): number {
  const list = evaluate(doc, tick, evalContext);
  const texts = list.items.filter((i) => i.content.kind === 'text');
  for (const item of texts) {
    if (item.content.kind !== 'text') continue;
    for (const p of corners(multiply(list.view, item.world), item.content.box.width, item.content.box.height)) {
      expect(p.x).toBeGreaterThanOrEqual(0);
      expect(p.x).toBeLessThanOrEqual(doc.settings.width);
      expect(p.y).toBeGreaterThanOrEqual(0);
      expect(p.y).toBeLessThanOrEqual(doc.settings.height + 0.001);
    }
  }
  return texts.length;
}

describe('captionRows', () => {
  it('keeps words whole, balances the rows and never starts a row with a closing mark', () => {
    expect(captionRows('one two three four five six', 16)).toEqual(['one two three', 'four five six']);
    expect(captionRows('short', 40)).toEqual(['short']);
    expect(captionRows('first\nsecond', 40)).toEqual(['first second']);
    const khmer = 'តោះទៅលេងនៅសួនច្បារជាមួយគ្នាក្រោយម៉ោងរៀន ព្រោះថ្ងៃនេះអាកាសធាតុល្អណាស់។';
    const rows = captionRows(khmer, 20);
    expect(rows.length).toBeGreaterThan(1);
    expect(rows.join('').replace(/ /g, '')).toBe(khmer.replace(/ /g, ''));
    for (const row of rows) {
      expect(row).not.toMatch(/^[។៕៖ៗ]/);
      expect(row).not.toMatch(/\u17D2$/);
    }
  });

  it('keeps a closing mark with its word when a space comes before it', () => {
    expect(captionRows('one two ។', 7)).toEqual(['one', 'two ។']);
  });

  it('cuts a word longer than a row, without losing a character', () => {
    const rows = captionRows('a'.repeat(95), 40);
    expect(rows.map((r) => r.length)).toEqual([32, 32, 31]);
  });
});

describe('building the animation', () => {
  it('orders the layers camera, captions, characters, background, each shown when it should be', () => {
    const doc = build(project());
    expect(doc.order.visualRoot.map((id) => doc.entities.layers[id]!.kind)).toEqual(['camera', 'group', 'character', 'character', 'background']);
    const background = layersOf(doc, 'background')[0]!;
    expect(background.base).toMatchObject({ scaleX: 1.2, scaleY: 1.2 });
    expect(clipsOf(doc, background.id)).toMatchObject([{ start: 0, duration: projectDuration(doc) }]);

    const [s1, s2, s3] = doc.order.scenes.map((_, i) => doc.order.scenes.slice(0, i).reduce((sum, id) => sum + doc.entities.scenes[id]!.duration, 0));
    expect(clipsOf(doc, character(doc, 'alex').id).map((c) => c.start)).toEqual([s1, s2]);
    expect(clipsOf(doc, character(doc, 'miaC').id).map((c) => c.start)).toEqual([s1, s3]);
  });

  it('places the characters evenly, feet near the bottom, sliding in once from the nearer side', () => {
    const doc = build(project(), { ...CHOICES, captions: false });
    const alex = character(doc, 'alex');
    const mia = character(doc, 'miaC');
    expect([alex.base.x, mia.base.x]).toEqual([640, 1280]);
    // Mia is a 400 × 900 image: 70 % of the frame high, standing at 93 % of it.
    expect(mia.base.scaleY).toBe(0.84);
    expect(mia.base.y! + (900 * 0.84) / 2).toBeCloseTo(0.93 * 1080, 6);
    expect(alex.anim['x']!.keys[0]!.value as number).toBeLessThan(640);
    expect(mia.anim['x']!.keys[0]!.value as number).toBeGreaterThan(1280);
    expect(mia.anim['opacity']!.keys[0]).toMatchObject({ t: 0, value: 0 });
    expect(mia.anim['x']!.keys.at(-1)!.t).toBeLessThan(TIMEBASE);
  });

  it('keeps captions clear of the characters at both zooms, with the heads in the frame', () => {
    const long = `[មួយ]\nAlex: ${'សួស្តី '.repeat(17).trim()}\nMia: បាទ។\n[ពីរ]\nMia: ${'សួស្តី '.repeat(17).trim()}\nAlex: បាទ។`;
    for (const setup of [{}, { script: long }, { width: 1080, height: 1920 }, { width: 1080, height: 1080, script: long }]) {
      const doc = build(project(setup));
      const { height } = doc.settings;
      for (const { start, end } of spoken(doc)) {
        const list = evaluate(doc, Math.floor((start + end) / 2), evalContext);
        const ys = (item: (typeof list.items)[number], w: number, h: number) => corners(multiply(list.view, item.world), w, h).map((p) => p.y);
        const captionTop = Math.min(...list.items.flatMap((i) => (i.content.kind === 'text' ? ys(i, i.content.box.width, i.content.box.height) : [])));
        const body = list.items.flatMap((i) => (i.content.kind === 'image' && i.content.assetId !== 'bg' ? ys(i, i.content.width, i.content.height) : []));
        expect(body.length).toBeGreaterThan(0);
        expect(Math.max(...body)).toBeLessThan(captionTop - height * 0.01);
        expect(Math.min(...body)).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it('cuts the camera at each scene, every second one closer', () => {
    const doc = build(project());
    const zoom = doc.entities.layers['cam']!.anim['zoom']!.keys;
    expect(zoom.map((k) => [k.value, k.ease])).toEqual([[1, 'hold'], [1.15, 'hold'], [1, 'hold']]);
    expect(zoom[1]!.t).toBe(doc.entities.scenes[doc.order.scenes[0]!]!.duration);
  });

  it('shows each caption while its line is spoken, inside the frame at both zooms', () => {
    for (const setup of [{}, { fps: 24 }, { width: 1080, height: 1920 }, { pauseMs: 0 }, { width: 1080, height: 1080 }]) {
      const doc = build(project(setup));
      const captions = captionLayers(doc);
      expect(captions).toHaveLength(4);
      const frame = TIMEBASE / doc.settings.fps;
      spoken(doc).forEach((s, i) => {
        const [clip] = clipsOf(doc, captions[i]!.id);
        expect(captions[i]!.text!.value.replace(/[\n ]/g, '')).toBe(s.line.text.replace(/[\n ]/g, ''));
        expect(captions[i]!.text!.fontFamily).toBe('Noto Sans Khmer');
        expect(clip!.start).toBeGreaterThanOrEqual(s.start);
        expect(clip!.start - s.start).toBeLessThan(frame);
        expect(clip!.start + clip!.duration).toBeLessThanOrEqual(s.end);
        expect(s.end - (clip!.start + clip!.duration)).toBeLessThan(frame);
        expect(captionsInFrame(doc, clip!.start)).toBe(1);
        const drawn = (t: number) => evaluate(doc, t, evalContext).items.some((x) => x.layerId === captions[i]!.id);
        expect([drawn(clip!.start - 1), drawn(clip!.start + clip!.duration - 1), drawn(clip!.start + clip!.duration)]).toEqual([false, true, false]);
      });
    }
  });

  it('says in the review that edited voices are reset, and nothing when none was edited (DEV-254, VOICE-04)', () => {
    const synced = produce(project(), voiceCommands.syncVoiceover({ fitScenes: true, trackId: 'vo', ids: context().newId }));
    const warnings = (doc: ProjectDocument) => {
      const plan = planAnimation(doc, CHOICES, context());
      return plan.ok ? plan.warnings.filter((w) => w.includes('on the timeline')) : [plan.reason];
    };
    expect(warnings(synced)).toEqual([]);
    const edited = produce(synced, (d) => void (Object.values(d.entities.audioClips)[0]!.gainDb = -6));
    expect(warnings(edited)).toEqual(['A voice you trimmed or changed on the timeline goes back to full length and normal volume.']);
  });

  it('shrinks a caption that measures wider than the frame', () => {
    const wide = (t: TextContent) => ({ width: measureText(t).width * 3, height: measureText(t).height });
    const ids = context().newId;
    const doc = produce(project(), (d) => {
      voiceCommands.syncVoiceover({ fitScenes: true, trackId: 'vo', ids })(d);
      stageScript({ ...CHOICES, sizes: {}, sounds: recordings, measure: wide, newId: ids })(d);
    });
    expect(captionLayers(doc)).toHaveLength(4);
    for (const l of captionLayers(doc)) expect(wide(l.text!).width).toBeLessThanOrEqual(1920 * 0.9);
  });

  it('moves a mouth only while its character’s voice sounds, ending at rest (LIP-03)', () => {
    for (const setup of [{}, { pauseMs: 0, script: 'Alex: មួយ\nAlex: ពីរ\nMia: បី' }, { fps: 24 }]) {
      const doc = build(project(setup));
      const keys = character(doc, 'alex').anim['swap.mouths']!.keys;
      const frame = TIMEBASE / doc.settings.fps;
      const own = spoken(doc).filter((s) => s.line.speakerId === 'alex');
      for (const k of keys) {
        expect(k.ease).toBe('hold');
        expect(own.some((s) => s.start <= k.t && k.t < s.end)).toBe(true);
      }
      for (const s of own) {
        const during = keys.filter((k) => s.start <= k.t && k.t < s.end);
        expect([during[0]!.value, during.at(-1)!.value]).toEqual(['v-rest', 'v-rest']);
        // One opening for each sound, at its start.
        const opens = during.filter((k) => k.value === 'v-ai').map((k) => k.t);
        expect(opens).toHaveLength(SOUND.length);
        SOUND.forEach(([from], i) => expect(Math.abs(opens[i]! - (s.start + from * TIMEBASE))).toBeLessThanOrEqual(frame));
      }
      expect(character(doc, 'miaC').anim['swap.mouths']).toBeUndefined();
    }
  });

  it('moves a mouth that was made from the drawing, with nothing changed for it (CHAR-12 AC5)', () => {
    // The part is left with its own shut mouth, as a cut leaves it, and the set is made with the app's command.
    const made = produce(project(), (d) => {
      removeSwapSet('alex', 'mouths')(d);
      addMouthSet({ characterId: 'alex', partId: 'mouth', open: asset('mouth-open', 'image', { width: 80, height: 40 }), ids: { set: 'made', rest: 'm-rest', open: 'm-open' } })(d);
    });
    const doc = build(made);
    const keys = character(doc, 'alex').anim['swap.made']!.keys;
    const own = spoken(doc).filter((s) => s.line.speakerId === 'alex');
    expect(own.length).toBeGreaterThan(0);
    for (const s of own) {
      const during = keys.filter((k) => s.start <= k.t && k.t < s.end);
      expect(during.map((k) => k.value)).toEqual(['m-rest', 'm-open', 'm-rest', 'm-open', 'm-rest']);
    }
  });

  it('moves a mouth whose pictures were sorted in the Library, with nothing changed for it (ASSET-06 criterion 6, DEV-241)', () => {
    const bare = produce(project(), (d) => {
      removeSwapSet('alex', 'mouths')(d);
      removePart('alex', 'mouth')(d);
    });
    const row = (id: string, label: string) => ({ id: `r-${label}`, asset: bare.entities.assets[id]!, use: 'mouth' as const, label, inUse: 'replace' as const });
    const plan = planSort(bare, {
      to: { characterId: 'alex' },
      rows: [row('mouth-ai', 'AI'), row('mouth-rest', 'Rest')],
      ids: { character: 'x1', body: 'x2', own: 'x3', sets: { expression: 'x4', mouth: 'sorted', pose: 'x5' }, parts: { expression: 'x6', mouth: 'x7' } },
    });
    expect(plan.problem).toBeNull();
    const shapes = (doc: ProjectDocument, set: string, rest: string) => character(doc, 'alex').anim[`swap.${set}`]!.keys.map((k) => [k.t, k.value === rest ? 'rest' : 'open']);
    expect(shapes(build(produce(bare, plan.recipe)), 'sorted', 'r-Rest')).toEqual(shapes(build(project()), 'mouths', 'v-rest'));
  });

  it('refuses, and names the file and the line, when a recording a mouth follows cannot be read (LIP-03)', () => {
    const doc = project();
    const lines = orderedLines(doc);
    const without = (line: number) => {
      const id = doc.entities.takes[lines[line]!.approvedTakeId!]!.audioAssetId;
      return { id, ctx: context('n', new Map([...recordings].filter(([k]) => k !== id))) };
    };
    const third = without(2);
    expect(planAnimation(doc, CHOICES, third.ctx)).toEqual({
      ok: false,
      reason: `The sound “${third.id}” could not be read. Turn off Mouth movement, or go back and generate line 3 again.`,
    });
    expect(produce(doc, buildAnimation(CHOICES, third.ctx))).toBe(doc);
    // Nothing is refused with mouths off, or for Mia, who has no mouth set; neither recording is asked for.
    expect(planAnimation(doc, { ...CHOICES, mouths: false }, third.ctx)).toMatchObject({ ok: true });
    expect(soundsNeeded(doc, { mouths: false })).toEqual([]);
    const second = without(1);
    expect(soundsNeeded(doc, CHOICES)).not.toContain(second.id);
    expect(planAnimation(doc, CHOICES, second.ctx)).toMatchObject({ ok: true });
  });

  it('keeps every time on a whole frame', () => {
    const doc = build(project({ fps: 24 }));
    const times = [...Object.values(doc.entities.clips).flatMap((c) => [c.start, c.duration]), ...Object.values(doc.entities.layers).flatMap((l) => Object.values(l.anim).flatMap((t) => t.keys.map((k) => k.t)))];
    for (const t of times) expect(t).toBe(frameToTick(tickToFrame(t, 24), 24));
  });

  it('leaves out captions, cuts and mouths that are turned off, and still replaces old camera keys', () => {
    const before = produce(project(), (d) => {
      d.entities.layers['cam']!.anim['x'] = { keys: [{ id: 'old', t: 0, value: 100, ease: 'linear' }] };
    });
    const off = { ...CHOICES, captions: false, cameraCuts: false, mouths: false };
    const plan = planAnimation(before, off, context());
    expect(plan).toMatchObject({ ok: true, warnings: ['The camera’s position and keys are replaced.'] });
    const doc = build(before, off);
    expect(layersOf(doc, 'text')).toHaveLength(0);
    expect(layersOf(doc, 'group')).toHaveLength(0);
    expect(doc.entities.layers['cam']!.anim).toEqual({});
    expect(character(doc, 'alex').anim['swap.mouths']).toBeUndefined();
  });

  it('gives the same result for the same input, apart from IDs', () => {
    const before = project();
    const one = JSON.stringify(build(before, CHOICES, context('aaa')));
    const two = JSON.stringify(build(before, CHOICES, context('bbb')));
    expect(two.replaceAll('bbb-', 'aaa-')).toBe(one);
  });

  it('is one undo step that restores the voice track and the scene lengths', () => {
    const before = project();
    const store = createProjectStore();
    store.getState().load({ projectId: 'p', displayName: 'T', session: 'abcdefghijklmnop', document: before, revision: 0, availability: {} });
    expect(store.getState().apply('Build animation from script', buildAnimation(CHOICES, context()))).toBe(true);
    expect(store.getState().past).toHaveLength(1);
    expect(store.getState().doc!.entities.scenes).not.toEqual(before.entities.scenes);
    store.getState().undo();
    expect(store.getState().doc).toEqual(before);
  });
});

describe('the plan for review', () => {
  it('summarises each scene from a dry run, and warns about a character without a mouth set', () => {
    const before = project();
    const plan = planAnimation(before, CHOICES, context());
    if (!plan.ok) throw new Error(plan.reason);
    expect(plan.scenes.map((s) => [s.title, s.zoom, s.characters, s.captions, s.mouths])).toEqual([
      ['ថ្នាក់រៀន', 1, ['Alex', 'Mia'], 2, true],
      ['ក្រៅ', 1.15, ['Alex'], 1, true],
      ['ផ្ទះ', 1, ['Mia'], 1, false],
    ]);
    expect(plan.warnings).toEqual(['“Mia” has no mouth set with a rest and an open shape, so its mouth will not move.']);
    expect(Object.keys(before.entities.layers)).toEqual(['cam']);
  });

  it('warns when the camera was moved and when a mouth set does not start at rest', () => {
    const before = produce(project(), (d) => {
      d.entities.layers['cam']!.base.zoom = 2;
      d.entities.characters['alex']!.rig!.swapSets['mouths']!.defaultVariantId = 'v-ai';
    });
    const plan = planAnimation(before, CHOICES, context());
    if (!plan.ok) throw new Error(plan.reason);
    expect(plan.warnings[0]).toBe('The camera’s position and keys are replaced.');
    expect(plan.warnings[1]).toMatch(/“Alex”’s mouth set does not start at rest/);
  });

  it('shortens a long background name so the project still validates', () => {
    const before = produce(project(), (d) => {
      d.entities.assets['bg']!.name = `${'x'.repeat(200)}.png`;
    });
    expect(layersOf(build(before), 'background')[0]!.name).toHaveLength(120);
  });

  it('leaves a voice-only speaker off the screen and says so', () => {
    const before = produce(project(), (d) => {
      d.entities.characters['miaC']!.kind = 'voiceOnly';
      delete d.entities.characters['miaC']!.imageAssetId;
    });
    expect(planAnimation(before, CHOICES, context())).toMatchObject({ ok: true, warnings: ['“Mia” is voice-only: it is heard and captioned, not shown.'] });
    const doc = build(before);
    expect(layersOf(doc, 'character').map((l) => l.characterId)).toEqual(['alex']);
    expect(captionLayers(doc)).toHaveLength(4);
    expect(speakingCharacters(doc).map((c) => c.name)).toEqual(['Alex', 'Mia']);
  });
});

describe('refusals change nothing', () => {
  const refused = (doc: ProjectDocument, reason: RegExp, choices = CHOICES) => {
    expect(buildProblem(doc, choices)).toMatch(reason);
    expect(planAnimation(doc, choices, context())).toMatchObject({ ok: false });
    expect(produce(doc, buildAnimation(choices, context()))).toBe(doc);
  };

  it('refuses a second build, and a project with other audio', () => {
    refused(build(project()), /already has content on the timeline/);
    refused(
      produce(project(), (d) => {
        d.entities.assets['music'] = { ...asset('music', 'audio'), origin: { kind: 'import' } } as never;
        d.entities.audioTracks['tm'] = { id: 'tm', name: 'Music', kind: 'music', muted: false, solo: false, locked: false, gainDb: 0, pan: 0 };
        d.order.audioTracks.push('tm');
        d.entities.audioClips['cm'] = { id: 'cm', audioTrackId: 'tm', start: 0, duration: secondsToTicks(1), source: { kind: 'asset', assetId: 'music' }, trimIn: 0, gainDb: 0, fadeIn: 0, fadeOut: 0 };
      }),
      /music or other audio/,
    );
  });

  it('refuses generated audio off the voiceover track, and take audio that was not generated', () => {
    const doc = project();
    const take = Object.values(doc.entities.takes)[0]!;
    refused(
      produce(doc, (d) => {
        d.entities.audioTracks['tm'] = { id: 'tm', name: 'Music', kind: 'music', muted: false, solo: false, locked: false, gainDb: 0, pan: 0 };
        d.order.audioTracks.push('tm');
        d.entities.audioClips['cm'] = { id: 'cm', audioTrackId: 'tm', start: 0, duration: secondsToTicks(1), source: { kind: 'asset', assetId: take.audioAssetId }, trimIn: 0, gainDb: 0, fadeIn: 0, fadeOut: 0 };
      }),
      /music or other audio/,
    );
    refused(produce(doc, (d) => { d.entities.assets[take.audioAssetId]!.origin = { kind: 'import' }; }), /needs generated audio/);
  });

  it('refuses missing speakers, audio and background, out-of-date audio and a locked camera', () => {
    const doc = project();
    const first = orderedLines(doc)[0]!;
    refused(produce(doc, deleteCharacter('miaC')), /needs a speaker/);
    refused(produce(doc, (d) => { delete d.entities.lines[first.id]!.approvedTakeId; }), /needs generated audio/);
    refused(produce(doc, voiceCommands.setLineText(first.id, 'ថ្មី')), /^1 line needs new audio/);
    refused(doc, /Choose a background/, { ...CHOICES, backgroundAssetId: 'nothing' });
    refused(produce(doc, (d) => { d.entities.layers['cam']!.locked = true; }), /camera is locked/);
    refused(produce(doc, (d) => { d.entities.lines = {}; d.entities.takes = {}; }), /no script lines/);
  });
});
