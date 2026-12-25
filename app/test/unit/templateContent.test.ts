// DEV-231 (PROJ-07): what goes into a template. A scene is cut out of a project and must show the same picture on every
// frame (criterion 2); voices, lines, recordings and hidden layers never come along (criterion 3).
import { describe, expect, it } from 'vitest';
import {
  CAPTIONS_GROUP,
  cutForTemplate,
  draftProblem,
  makeTemplate,
  projectFromTemplate,
  templateContent,
  templateSounds,
  templateTexts,
  type TemplateCut,
  type TemplateDraft,
  type TemplateScope,
  type TemplateText,
} from '../../src/shared/commands';
import { evaluate, sceneStarts, type DisplayList, type EvalContext } from '../../src/shared/evaluator';
import {
  FPS_VALUES,
  NEW_PROJECT_DEFAULTS,
  TEMPLATE_PROJECT,
  newProjectDocument,
  parseTemplate,
  secondsToTicks,
  usedAssetIds,
  validateProject,
  type Asset,
  type Layer,
  type ProjectDocument,
} from '../../src/shared/schema';
import { frameFrom, frameToTick } from '../../src/shared/time';
import { cutoutCharacter } from '../support/rig';

const NOW = '2026-12-25T10:00:00.000Z';
const ctx: EvalContext = { purpose: 'export', textMetrics: (t) => ({ width: t.value.length * 20, height: 80 }), missing: new Set() };
const s = secondsToTicks;
let made = 0;
const newId = () => `new-${++made}`;

type Ease = Layer['anim'][string]['keys'][number]['ease'];
const track = (...keys: [at: number, value: number | string, ease?: Ease][]) => ({ keys: keys.map(([at, value, ease = 'linear']) => ({ id: newId(), t: s(at), value, ease })) });

/** Three scenes: 0 to 4 s, 4 to 7.0137 s (its end is not the start of a frame), and 7.0137 to 9.5 s. */
function story(fps: ProjectDocument['settings']['fps'] = 30): ProjectDocument {
  const doc = newProjectDocument({ ids: { project: 'secret-project', scene: 'one', camera: 'cam' }, name: 'My private film', description: 'About my family', settings: { ...structuredClone(NEW_PROJECT_DEFAULTS.settings), fps } as never, now: '2026-01-02T03:04:05.000Z', appVersion: '0.1.0' });
  const e = doc.entities;
  e.scenes = {
    one: { id: 'one', title: 'Opening', duration: s(4), description: 'What I think of my boss' },
    two: { id: 'two', title: 'Classroom', duration: s(3.0137) },
    three: { id: 'three', title: 'End', duration: s(9.5) - s(4) - s(3.0137) },
  };
  doc.order.scenes = ['one', 'two', 'three'];
  return doc;
}

function addAsset(doc: ProjectDocument, id: string, extra: Partial<Asset> = {}): void {
  const kind = extra.kind ?? 'image';
  doc.entities.assets[id] = {
    id,
    kind,
    name: `${id}.${kind === 'image' ? 'png' : 'wav'}`,
    storage: 'copied',
    path: `assets/${kind === 'image' ? 'images' : 'audio'}/${id}.${kind === 'image' ? 'png' : 'wav'}`,
    sizeBytes: 100,
    sha256: 'a'.repeat(64),
    mime: kind === 'image' ? 'image/png' : 'audio/wav',
    ...(kind === 'image' ? { image: { width: 100, height: 50, hasAlpha: true } } : { audio: { duration: s(60), sampleRate: 48000, channels: 1 } }),
    origin: { kind: 'import' },
    importedAt: '2026-01-02T03:04:05.000Z',
    ...extra,
  };
}

interface LayerInput extends Partial<Layer> {
  shows?: [from: number, to: number][];
  /** The group it goes into; the front of the root otherwise. */
  into?: string;
}
function addLayer(doc: ProjectDocument, id: string, kind: Layer['kind'], { shows = [[0, 9.5]], into, ...extra }: LayerInput = {}): void {
  if (kind === 'object' || kind === 'background') addAsset(doc, extra.assetId ?? `img-${id}`);
  doc.entities.layers[id] = {
    id,
    name: id,
    kind,
    visible: true,
    locked: false,
    base: { x: 200, y: 100 },
    anim: {},
    blendMode: 'normal',
    ...(kind === 'object' || kind === 'background' ? { assetId: `img-${id}` } : {}),
    ...(kind === 'group' ? { children: [] } : {}),
    ...(kind === 'text' ? { text: { value: id, fontFamily: 'Inter' as const, fontSize: 72, color: '#FFFFFF', align: 'center' as const } } : {}),
    ...extra,
  };
  if (into) doc.entities.layers[into]!.children!.push(id);
  else doc.order.visualRoot.splice(1, 0, id);
  if (kind !== 'group')
    for (const [i, [from, to]] of shows.entries()) {
      const clipId = `clip-${id}-${i}`;
      doc.entities.clips[clipId] = { id: clipId, layerId: id, start: s(from), duration: s(to) - s(from) };
    }
}
function addCharacter(doc: ProjectDocument, anim: Layer['anim'] = {}): void {
  const parts = { torso: 'p-torso', head: 'p-head', arm: 'p-arm', hand: 'p-hand', mouthRest: 'p-rest', mouthOpen: 'p-open' };
  for (const id of Object.values(parts)) addAsset(doc, id);
  doc.entities.characters.alex = cutoutCharacter('alex', 'Alex', parts);
  addLayer(doc, 'alex-layer', 'character', { characterId: 'alex', anim });
}

const cutOf = (doc: ProjectDocument, scope: TemplateScope): TemplateCut => {
  const r = cutForTemplate(doc, scope, newId);
  if (!r.ok) throw new Error(r.reason);
  return r.cut;
};
const scene = (sceneId: string): TemplateScope => ({ kind: 'scene', sceneId });
const draftOf = (cut: TemplateCut, texts: TemplateText[] = templateTexts(cut.doc), sounds: string[] = []): TemplateDraft => ({
  kind: cut.kind,
  name: 'Opening',
  category: 'stories',
  ...templateContent(cut, texts, new Set(sounds)),
});
const keepAll = (cut: TemplateCut) => templateTexts(cut.doc).map((t) => ({ ...t, use: 'keep' as const }));
const templateOf = (draft: TemplateDraft) => makeTemplate(draft, { id: 'tpl-1', now: NOW, appVersion: '0.2.0' });

/** What two frames differ in, beyond rounding; empty when they show the same picture. */
function difference(a: DisplayList, b: DisplayList): string {
  const far = (x: number, y: number) => Math.abs(x - y) > 1e-6 * Math.max(1, Math.abs(x));
  const matrix = (m: DisplayList['view']) => Object.values(m) as number[];
  const farMatrix = (x: DisplayList['view'], y: DisplayList['view']) => matrix(x).some((v, i) => far(v, matrix(y)[i]!));
  if (farMatrix(a.view, b.view)) return 'camera';
  if (a.background !== b.background || JSON.stringify(a.size) !== JSON.stringify(b.size)) return 'canvas';
  if (a.items.length !== b.items.length) return `${a.items.length} and ${b.items.length} pictures`;
  for (const [i, x] of a.items.entries()) {
    const y = b.items[i]!;
    if (x.layerId !== y.layerId || x.partId !== y.partId || x.blendMode !== y.blendMode || JSON.stringify(x.content) !== JSON.stringify(y.content)) return `content of ${x.layerId}`;
    if (far(x.opacity, y.opacity) || farMatrix(x.world, y.world)) return `place of ${x.layerId} ${x.partId ?? ''}`;
  }
  return '';
}

/** Compares every video frame of a scene with the same frame of what was cut out; returns how many were compared. */
function expectSameFrames(doc: ProjectDocument, sceneId: string, cut: ProjectDocument): number {
  const { fps } = doc.settings;
  const at = sceneStarts(doc).find((x) => x.id === sceneId)!;
  const first = frameFrom(at.start, fps);
  const end = frameFrom(at.start + at.duration, fps);
  const wrong: string[] = [];
  for (let f = first; f < end; f++) {
    const d = difference(evaluate(doc, frameToTick(f, fps), ctx), evaluate(cut, frameToTick(f - first, fps), ctx));
    if (d) wrong.push(`frame ${f - first}: ${d}`);
  }
  expect(wrong).toEqual([]);
  expect(cut.entities.scenes[sceneId]!.duration).toBe(frameToTick(end - first, fps));
  return end - first;
}

describe('cutting out a scene', () => {
  /** Movement of every kind across both edges of the middle scene. */
  function moving(fps?: ProjectDocument['settings']['fps']): ProjectDocument {
    const doc = story(fps);
    doc.entities.layers.cam!.anim = { zoom: track([2, 1, 'inOut'], [5, 2, 'linear'], [9, 1.1]), rotation: track([3, -15, { bezier: [0.5, -0.5, 0.5, 1.5] }], [6, 15]), x: track([1, 900], [8, 1100]) };
    addLayer(doc, 'ball', 'object', {
      anim: {
        x: track([0, 0, 'linear'], [9.5, 1900]),
        y: track([3.5, 100, 'out'], [4.5, 500, 'in'], [8, 0]),
        rotation: track([1, 0, 'hold'], [5.5, 90, 'hold'], [8, 180]),
        opacity: track([3, 0, { bezier: [0.2, 1.5, 0.4, 1.5] }], [6, 1]), // goes past 1 before the scene, and is held at 1 there
        scaleX: track([0, 1], [1, 3]), // over before the scene: a value of 3 stays
        scaleY: track([8, 0.5, 'inOut'], [9, 2]), // starts after it: a value of 0.5 is there all along
      },
    });
    addLayer(doc, 'row', 'group', { anim: { x: track([3.9, 0, 'inOut'], [7.5, 300]) } });
    addLayer(doc, 'inside', 'object', { into: 'row', shows: [[0, 4.6], [5, 8]] });
    addLayer(doc, 'late', 'object', { shows: [[8, 9]] });
    addCharacter(doc, {
      'part.alex_arm.rotation': track([3.8, 0, 'inOut'], [6.9, 45, 'linear'], [9, 0]),
      'part.alex_hand.x': track([0, 0], [2, 12]),
      'part.alex_head.y': track([0, 0], [2, 0]),
      'swap.alex_mouths': track([1, 'alex_AI', 'hold'], [5, 'alex_rest', 'hold'], [6, 'alex_AI', 'hold'], [8, 'alex_rest', 'hold']),
    });
    expect(validateProject(doc)).toMatchObject({ ok: true });
    return doc;
  }

  it.each(FPS_VALUES)('shows the same picture on every frame of each scene at %i fps', (fps) => {
    const doc = moving(fps);
    const before = JSON.stringify(doc);
    let frames = 0;
    for (const id of doc.order.scenes) {
      const cut = cutOf(doc, scene(id));
      frames += expectSameFrames(doc, id, cut.doc);
      // The template and the project made from it show it too.
      const t = templateOf(draftOf(cut, keepAll(cut)));
      expect(parseTemplate(JSON.stringify(t))).toMatchObject({ ok: true });
      expectSameFrames(doc, id, t.content);
      const p = projectFromTemplate(t, { projectId: 'p2', name: 'New', now: NOW, appVersion: '0.2.0', words: {} });
      expect(p.ok && validateProject(p.document).ok).toBe(true);
      if (p.ok) expectSameFrames(doc, id, p.document);
    }
    expect(frames).toBe(Math.ceil(9.5 * fps - 1e-9));
    expect(JSON.stringify(doc)).toBe(before);
  });

  it('keeps a straight movement with one key at each edge, and a still value with none', () => {
    const { doc, edgeMoves } = cutOf(moving(), scene('two'));
    const { ball, 'alex-layer': alex, late } = doc.entities.layers;
    expect(ball!.anim.x!.keys.map((k) => [k.t, k.ease])).toEqual([
      [0, 'linear'],
      [doc.entities.scenes.two!.duration, 'linear'],
    ]);
    expect(ball!.base).toMatchObject({ scaleX: 3, scaleY: 0.5, opacity: 1 });
    expect(Object.keys(ball!.anim).sort()).toEqual(['rotation', 'x', 'y']);
    expect(ball!.anim.rotation!.keys.map((k) => [k.t, k.value])).toEqual([
      [0, 0],
      [s(1.5), 90],
    ]);
    // Parts have no value of their own to keep it in, so one key holds it; nothing is left of a part that is at rest.
    expect(alex!.anim['part.alex_hand.x']!.keys.map((k) => [k.t, k.value])).toEqual([[0, 12]]);
    expect(alex!.anim['part.alex_head.y']).toBeUndefined();
    expect(alex!.anim['swap.alex_mouths']!.keys.map((k) => [k.t, k.value])).toEqual([
      [0, 'alex_AI'],
      [s(1), 'alex_rest'],
      [s(2), 'alex_AI'],
    ]);
    expect(late).toBeUndefined();
    // The camera's zoom and rotation, the ball's y (twice), the group, and the arm.
    expect(edgeMoves).toBe(6);
  });

  it('counts a movement with several properties once', () => {
    const doc = story();
    addLayer(doc, 'ball', 'object', { anim: { x: track([3, 0, 'inOut'], [5, 100]), y: track([3, 0, 'inOut'], [5, 100]), rotation: track([3, 7, 'inOut'], [5, 7]) } });
    expect(cutOf(doc, scene('one')).edgeMoves).toBe(1);
    expect(cutOf(doc, scene('three')).edgeMoves).toBe(0);
  });

  it('leaves the keys of a curve alone when it lies inside the scene, up to its last tick', () => {
    const doc = story();
    addLayer(doc, 'ball', 'object', { anim: { x: track([0, 0, 'inOut'], [4, 100, 'in'], [9, 50]) } });
    const { doc: cut, edgeMoves } = cutOf(doc, scene('one'));
    expect(cut.entities.layers.ball!.anim.x!.keys.map((k) => [k.t, k.value, k.ease])).toEqual([
      [0, 0, 'inOut'],
      [s(4), 100, 'in'],
    ]);
    expect(edgeMoves).toBe(0);
    expectSameFrames(doc, 'one', cut);
  });

  // 200 projects in ten parts, so that no part comes near the time limit on a busy computer.
  it.each([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])('shows the same picture for 20 random projects (part %i)', (part) => {
    // A fixed list of numbers, so a failure can be repeated.
    let seed = 20261225 + part;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    const pick = <T>(list: readonly T[]): T => list[Math.floor(rnd() * list.length)]!;
    const time = () => (rnd() < 0.4 ? pick([0, 4, 7, 9.5]) + pick([-1, 0, 1]) / 30 : rnd() * 9.5);
    const times = (n: number) => [...new Set(Array.from({ length: n }, () => Math.max(0, time())))].sort((a, b) => a - b);
    const ease = (): Ease => pick<Ease>(['linear', 'hold', 'in', 'out', 'inOut', { bezier: [rnd(), rnd() * 2 - 0.5, rnd(), rnd() * 2 - 0.5] }]);
    const keys = (lo: number, hi: number) => track(...times(1 + Math.floor(rnd() * 5)).map((t): [number, number, Ease] => [t, lo + rnd() * (hi - lo), ease()]));
    let frames = 0;
    for (let n = 0; n < 20; n++) {
      const doc = story(pick(FPS_VALUES));
      const cuts = [Math.floor(rnd() * 5e9) + 1, Math.floor(rnd() * 5e9) + 1];
      doc.entities.scenes.one!.duration = cuts[0]!;
      doc.entities.scenes.two!.duration = cuts[1]!;
      doc.entities.layers.cam!.anim = { ...(rnd() < 0.5 ? { zoom: keys(0.1, 10) } : {}), ...(rnd() < 0.5 ? { rotation: keys(-15, 15) } : {}) };
      const spans = (): [number, number][] => {
        const t = times(4);
        return t.length < 2 ? [[0, 9]] : t.length < 4 ? [[t[0]!, t[1]!]] : [[t[0]!, t[1]!], [t[2]!, t[3]!]];
      };
      addLayer(doc, 'g', 'group', { anim: { opacity: keys(0, 1), y: keys(-500, 500) } });
      addLayer(doc, 'a', 'object', { into: 'g', shows: spans(), anim: { x: keys(-500, 500), scaleX: keys(0.01, 10) } });
      addLayer(doc, 'b', 'text', { shows: spans(), visible: rnd() < 0.8, anim: { opacity: keys(0, 1) } });
      addCharacter(doc, { 'part.alex_arm.rotation': keys(-90, 90), 'part.alex_head.scaleX': keys(-1, 1), 'swap.alex_mouths': track(...times(4).map((t): [number, string, Ease] => [t, pick(['alex_AI', 'alex_rest']), 'hold'])) });
      expect(validateProject(doc)).toMatchObject({ ok: true });
      for (const id of doc.order.scenes) {
        const r = cutForTemplate(doc, scene(id), newId);
        if (!r.ok) continue;
        frames += expectSameFrames(doc, id, r.cut.doc);
        expect(draftProblem(draftOf(r.cut, keepAll(r.cut)))).toBeNull();
      }
    }
    expect(frames).toBeGreaterThan(1_500);
  });

  it('has nothing to save when no layer is seen in the scene, or it has no whole frame', () => {
    const doc = story();
    addLayer(doc, 'ball', 'object', { shows: [[0, 2]] });
    addLayer(doc, 'ghost', 'object', { shows: [[4, 6]], visible: false });
    expect(cutForTemplate(doc, scene('two'), newId)).toEqual({ ok: false, reason: 'empty' });
    expect(cutForTemplate(doc, scene('nowhere'), newId)).toEqual({ ok: false, reason: 'empty' });
    expect(cutForTemplate(story(), { kind: 'project' }, newId)).toEqual({ ok: false, reason: 'empty' });
    // A clip that ends before the first frame starts is never seen.
    doc.entities.scenes.one!.duration = 10;
    doc.entities.clips['clip-ball-0']!.start = 10;
    doc.entities.clips['clip-ball-0']!.duration = 5;
    expect(cutForTemplate(doc, scene('two'), newId)).toEqual({ ok: false, reason: 'empty' });
    doc.entities.scenes.two!.duration = 10;
    expect(cutForTemplate(doc, scene('two'), newId)).toEqual({ ok: false, reason: 'empty' });
  });

  it('refuses a curve that needs more keys than a template can hold', () => {
    const doc = story(60);
    doc.entities.scenes.two!.duration = s(3600);
    addLayer(doc, 'ball', 'object', { shows: [[0, 3000]], anim: { x: track([0, 0, 'inOut'], [4000, 100]) } });
    expect(cutForTemplate(doc, scene('two'), newId)).toEqual({ ok: false, reason: 'tooLarge' });
  });
});

describe('what is left out', () => {
  function full(): ProjectDocument {
    const doc = story();
    const e = doc.entities;
    addLayer(doc, 'sky', 'background');
    addLayer(doc, 'ghost', 'object', { visible: false });
    addLayer(doc, 'old', 'group', { visible: false });
    addLayer(doc, 'ghost-2', 'object', { into: 'old' });
    addLayer(doc, 'empty', 'group');
    addAsset(doc, 'unused');
    e.layers.cam!.visible = false;
    e.characters.unseen = { id: 'unseen', name: 'My sister', kind: 'voiceOnly', speakerColor: '#36CFC0' };
    // One line in each of two scenes, a take of each, music, an effect, and a recording the user made elsewhere.
    addAsset(doc, 'take-1', { kind: 'audio', origin: { kind: 'generated', engine: 'voxcpm2' } });
    addAsset(doc, 'take-2', { kind: 'audio', origin: { kind: 'generated', engine: 'voxcpm2' } });
    addAsset(doc, 'my-voice', { kind: 'audio' });
    addAsset(doc, 'theme', { kind: 'audio' });
    addAsset(doc, 'pop', { kind: 'audio', storage: 'linked', path: 'C:\\Users\\someone\\pop.wav' });
    const params = { style: '', cfgValue: 2, inferenceTimesteps: 10, seed: 1, pauseMs: 0 };
    e.voices = { v1: { id: 'v1', name: 'Narrator', engine: 'voxcpm2', modelId: 'm', modelVersion: '1', languages: ['km'], params } };
    for (const [n, sceneId] of [[1, 'one'], [2, 'two']] as const) {
      e.lines[`line-${n}`] = { id: `line-${n}`, sceneId, text: 'My private words', lang: 'km', plannedStart: 0, index: n, approvedTakeId: `t-${n}` };
      e.takes[`t-${n}`] = { id: `t-${n}`, lineId: `line-${n}`, n: 1, audioAssetId: `take-${n}`, duration: s(1), voiceId: 'v1', engine: 'voxcpm2', modelVersion: '1', params, textSnapshot: 'My private words', createdAt: '2026-01-02T03:04:05.000Z' };
    }
    const audioTrack = (id: string, kind: 'voiceover' | 'music' | 'sfx') => {
      e.audioTracks[id] = { id, name: id, kind, muted: false, solo: false, locked: false, gainDb: 0, pan: 0 };
      doc.order.audioTracks.push(id);
    };
    audioTrack('voice', 'voiceover');
    audioTrack('music', 'music');
    audioTrack('fx', 'sfx');
    const clip = (id: string, audioTrackId: string, assetId: string, from: number, to: number, more = {}) => {
      e.audioClips[id] = { id, audioTrackId, start: s(from), duration: s(to) - s(from), source: { kind: 'asset', assetId }, trimIn: 0, gainDb: 0, fadeIn: 0, fadeOut: 0, ...more };
    };
    clip('c1', 'voice', 'take-1', 0, 1);
    clip('c2', 'voice', 'take-2', 4, 5);
    clip('c3', 'voice', 'my-voice', 8, 9);
    clip('c4', 'fx', 'take-2', 6, 6.5); // a voice stays a voice on any track
    clip('c7', 'fx', 'my-voice', 7, 7.5); // also one the user recorded, though it says it was imported
    clip('c5', 'music', 'theme', 3, 9, { trimIn: s(2), fadeIn: s(2), fadeOut: s(2) });
    clip('c6', 'fx', 'pop', 4.5, 5, { fadeIn: s(0.1) });
    e.exportPresets.x = { id: 'x', name: 'X', container: 'mp4', videoCodec: 'h264', width: 1280, height: 720, fps: 30, quality: 'high', rateControl: 'quality', encoder: 'auto', audio: { include: true, codec: 'aac', bitrateKbps: 192 } };
    doc.range = { in: 0, out: s(1) };
    expect(validateProject(doc)).toMatchObject({ ok: true });
    return doc;
  }

  it('holds no voice, line, take, recording, path or detail of the project (criterion 3)', () => {
    const doc = full();
    const before = JSON.stringify(doc);
    for (const scope of [{ kind: 'project' } as const, scene('two')]) {
      const cut = cutOf(doc, scope);
      const t = templateOf(draftOf(cut, undefined, ['theme', 'pop', 'my-voice', 'take-1', 'take-2']));
      const text = JSON.stringify(t);
      expect(parseTemplate(text)).toMatchObject({ ok: true });
      for (const secret of ['private', 'boss', 'family', 'secret-project', 'Users', 'sister', 'Narrator', 'voxcpm2', 'my-voice', 'take-', '2026-01-02', 'ghost', 'unused', 'empty']) expect(text, secret).not.toContain(secret);
      expect(t.content.project).toMatchObject(TEMPLATE_PROJECT);
      expect(Object.keys(t.content.entities.assets).sort()).toEqual(['img-sky', 'pop', 'theme']);
      expect(t.media).toEqual({ 'img-sky': 'media/001.png', theme: 'media/002.wav', pop: 'media/003.wav' });
    }
    expect(JSON.stringify(doc)).toBe(before);
  });

  it('counts what is left out of what is saved', () => {
    expect(cutOf(full(), { kind: 'project' }).left).toEqual({ recordings: 3, lines: 2, hiddenLayers: 2 });
    expect(cutOf(full(), scene('two')).left).toEqual({ recordings: 2, lines: 1, hiddenLayers: 2 });
    expect(cutOf(full(), scene('three')).left).toEqual({ recordings: 1, lines: 0, hiddenLayers: 2 });
  });

  it('says when a mouth will move in silence, and only then', () => {
    const mouth = 'swap.alex_mouths';
    const talk = track([0.5, 'alex_AI', 'hold'], [0.8, 'alex_rest', 'hold'], [4.5, 'alex_AI', 'hold'], [4.8, 'alex_rest', 'hold']);
    const doc = full(); // a voice is heard in every scene
    addCharacter(doc, { [mouth]: talk });
    expect(validateProject(doc)).toMatchObject({ ok: true });
    const { doc: cut, silentMouths } = cutOf(doc, scene('one'));
    expect(silentMouths).toBe(true);
    expect(cut.entities.layers['alex-layer']!.anim[mouth]!.keys).toHaveLength(2);
    expect(cutOf(doc, { kind: 'project' }).silentMouths).toBe(true);
    // In the last scene the mouth stays shut.
    expect(cutOf(doc, scene('three')).silentMouths).toBe(false);
    // Another set that changes, such as a face, is no mouth; and nothing is lost where no voice is heard.
    doc.entities.characters.alex!.rig!.swapSets['alex_mouths']!.slot = 'expression';
    expect(cutOf(doc, scene('one')).silentMouths).toBe(false);
    const quiet = story();
    addCharacter(quiet, { [mouth]: talk });
    expect(cutOf(quiet, scene('one')).silentMouths).toBe(false);
  });

  it('copies a sound only when it is chosen, and lists what can be chosen', () => {
    const cut = cutOf(full(), scene('two'));
    expect(templateSounds(cut.doc).map((a) => a.id)).toEqual(['theme', 'pop']);
    expect(templateSounds(cutOf(full(), scene('one')).doc).map((a) => a.id)).toEqual(['theme']);
    const silent = draftOf(cut).content;
    expect([silent.entities.audioClips, silent.entities.audioTracks, silent.order.audioTracks]).toEqual([{}, {}, []]);
    const some = draftOf(cut, undefined, ['pop']).content;
    expect(Object.keys(some.entities.audioClips)).toEqual(['c6']);
    expect(some.order.audioTracks).toEqual(['fx']);
  });

  it('cuts a sound with the scene: it goes on where it was, and fades only at an end that was not cut', () => {
    const { audioClips } = cutOf(full(), scene('two')).doc.entities;
    const length = cutOf(full(), scene('two')).doc.entities.scenes.two!.duration;
    expect(audioClips.c5).toMatchObject({ start: 0, duration: length, trimIn: s(3), fadeIn: 0, fadeOut: 0 });
    expect(audioClips.c6).toMatchObject({ start: s(0.5), duration: s(0.5), trimIn: 0, fadeIn: s(0.1) });
    expect(cutOf(full(), scene('one')).doc.entities.audioClips.c5).toMatchObject({ start: s(3), duration: s(1), trimIn: s(2), fadeIn: s(1), fadeOut: 0 });
  });

  it('drops the picture of a cut-out character that is no longer there', () => {
    const doc = story();
    addCharacter(doc);
    doc.entities.characters.alex!.imageAssetId = 'gone';
    const t = templateOf(draftOf(cutOf(doc, scene('one'))));
    expect(t.content.entities.characters.alex).not.toHaveProperty('imageAssetId');
    expect(parseTemplate(JSON.stringify(t))).toMatchObject({ ok: true });
    expect(doc.entities.characters.alex!.imageAssetId).toBe('gone');
    addAsset(doc, 'gone');
    expect(templateOf(draftOf(cutOf(doc, scene('one')))).media).toHaveProperty('gone');
  });

  it('a whole project keeps its scenes, times, keys and pictures', () => {
    const doc = full();
    addLayer(doc, 'ball', 'object', { anim: { x: track([3, 0, 'inOut'], [5, 100]) } });
    const cut = cutOf(doc, { kind: 'project' });
    expect(cut).toMatchObject({ kind: 'project', edgeMoves: 0 });
    expect(cut.doc.order.scenes).toEqual(['one', 'two', 'three']);
    expect(cut.doc.entities.layers.ball).toEqual(doc.entities.layers.ball);
    for (let f = 0; f < 9.5 * 30; f++) expect(difference(evaluate(doc, frameToTick(f, 30), ctx), evaluate(cut.doc, frameToTick(f, 30), ctx))).toBe('');
  });
});

describe('texts', () => {
  const said = (value: string) => ({ text: { value, fontFamily: 'Inter' as const, fontSize: 72, color: '#FFFFFF', align: 'center' as const } });
  function talking(): ProjectDocument {
    const doc = story();
    addLayer(doc, 'end', 'text', { shows: [[7, 9]], name: 'Credits', ...said('Alex') });
    addLayer(doc, 'title', 'text', { name: 'និទានខ្មែរ', ...said('និទានខ្មែរ') });
    addLayer(doc, 'caps', 'group', { name: CAPTIONS_GROUP });
    addLayer(doc, 'cap-1', 'text', { into: 'caps', shows: [[1, 2]], ...said('Alex') });
    addLayer(doc, 'cap-2', 'text', { into: 'caps', shows: [[0, 1]], ...said('Hello') });
    addLayer(doc, 'name', 'text', { shows: [[2, 4]], name: 'Alex', ...said('Alex') });
    return doc;
  }

  it('puts texts with the same words in one row, but never a caption with another text', () => {
    const rows = templateTexts(cutOf(talking(), { kind: 'project' }).doc);
    expect(rows.map(({ layerIds, value, caption, use, label }) => ({ layerIds, value, caption, use, label }))).toEqual([
      { layerIds: ['title'], value: 'និទានខ្មែរ', caption: false, use: 'fillIn', label: 'Text 1' },
      { layerIds: ['name', 'end'], value: 'Alex', caption: false, use: 'fillIn', label: 'Credits' },
      { layerIds: ['cap-2'], value: 'Hello', caption: true, use: 'leaveOut', label: 'cap-2' },
      { layerIds: ['cap-1'], value: 'Alex', caption: true, use: 'leaveOut', label: 'cap-1' },
    ]);
    // Only the scene's own texts are listed.
    expect(templateTexts(cutOf(talking(), scene('three')).doc).map((t) => t.layerIds)).toEqual([['title'], ['end']]);
  });

  it('shortens a long name between letters', () => {
    const doc = story();
    addLayer(doc, 't', 'text', { name: '👨‍👩‍👧‍👦'.repeat(9), ...said('x') });
    const [row] = templateTexts(cutOf(doc, scene('one')).doc);
    expect(row!.label).toBe('👨‍👩‍👧‍👦'.repeat(5));
  });

  it('asks for a text, keeps it, or leaves it out with what then stays empty', () => {
    const cut = cutOf(talking(), { kind: 'project' });
    const rows = templateTexts(cut.doc);
    const draft = draftOf(cut, rows.map((r) => (r.value === 'និទានខ្មែរ' ? { ...r, use: 'keep' } : { ...r, label: `  ${r.label} ` })));
    expect(draft.slots).toEqual([{ id: 'text-1', layerIds: ['name', 'end'], label: 'Credits' }]);
    expect(Object.keys(draft.content.entities.layers).sort()).toEqual(['cam', 'end', 'name', 'title']);
    expect(Object.keys(draft.content.entities.clips).sort()).toEqual(['clip-end-0', 'clip-name-0', 'clip-title-0']);
    expect(draft.content.order.visualRoot).not.toContain('caps');
    expect(draftProblem(draft)).toBeNull();
    const p = projectFromTemplate(templateOf(draft), { projectId: 'p2', name: 'New', now: NOW, appVersion: '0.2.0', words: { 'text-1': 'ដារ៉ា' } });
    expect(p.ok && [p.document.entities.layers.name!.text!.value, p.document.entities.layers.end!.text!.value]).toEqual(['ដារ៉ា', 'ដារ៉ា']);
  });

  it('asks for at most as many texts as a template can hold', () => {
    const doc = story();
    for (let i = 0; i < 102; i++) addLayer(doc, `t${i}`, 'text', { shows: [[i / 100, 3]] });
    const cut = cutOf(doc, scene('one'));
    const rows = templateTexts(cut.doc);
    expect(rows.filter((r) => r.use === 'fillIn')).toHaveLength(100);
    expect(rows.filter((r) => r.use === 'keep')).toHaveLength(2);
    expect(draftProblem(draftOf(cut, rows))).toBeNull();
    expect(draftProblem(draftOf(cut, rows.map((r) => ({ ...r, use: 'fillIn' }))))).toBe('The template asks for more than 100 texts.');
  });
});

it('says why a draft is too large to be a template', () => {
  const doc = story();
  addLayer(doc, 'ball', 'object');
  doc.entities.assets['img-ball']!.sizeBytes = 300 * 1024 * 1024;
  const cut = cutOf(doc, scene('one'));
  expect(usedAssetIds(draftOf(cut).content)).toEqual(new Set(['img-ball']));
  expect(draftProblem(draftOf(cut))).toBe('A file of the template is larger than 256 MB.');
});
