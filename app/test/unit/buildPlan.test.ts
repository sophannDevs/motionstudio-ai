// DEV-281 (STORY-07): a plan becomes an ordinary animation. Same input, same result (1); valid and one step (2);
// one full place in every frame while captions stay still (3); captions with their voice (4); refusals (5); a long
// plan in time (7); poses on their frame and feet on one line (9); series without a gap (10); effects (11, 13);
// a place's own pictures (12).
import { createHash } from 'node:crypto';
import { produce } from 'immer';
import { describe, expect, it } from 'vitest';
import { buildPlan, layOutPlan, PLAN_CHOICES, PLAN_LOOK, STAGE_RULES, type Box, type PlanInput } from '../../src/shared/commands';
import { evaluate, type DisplayItem, type EvalContext } from '../../src/shared/evaluator';
import { checkPlan, problemText, projectOffer, promptToPlan, type Beat, type Plan } from '../../src/shared/plan';
import { NEW_PROJECT_DEFAULTS, newProjectDocument, TIMEBASE, validateProject, type Asset, type ProjectDocument } from '../../src/shared/schema';

const NOW = '2026-12-25T09:00:00.000Z';
const FRAME = TIMEBASE / 30;
const context: EvalContext = { purpose: 'export', missing: new Set(), textMetrics: (t) => ({ width: t.value.length * t.fontSize * 0.5, height: t.fontSize * 1.2 }) };
const image = (id: string, width = 1000, height = 1000, hasAlpha = true, origin: Asset['origin'] = { kind: 'import' }): Asset => ({
  id, kind: 'image', name: `${id}.png`, storage: 'copied', path: `assets/images/${id}.png`, sizeBytes: 1, sha256: '0'.repeat(64), mime: 'image/png', image: { width, height, hasAlpha }, origin, importedAt: NOW,
});
const sound = (id: string, seconds: number, origin: Asset['origin'] = { kind: 'import' }): Asset => ({
  id, kind: 'audio', name: `${id}.wav`, storage: 'copied', path: `assets/audio/${id}.wav`, sizeBytes: 1, sha256: '0'.repeat(64), mime: 'audio/wav', audio: { duration: Math.round(seconds * TIMEBASE), sampleRate: 48000, channels: 1 }, origin, importedAt: NOW,
});
const black = image('black-1', 240, 135, false, { kind: 'generated', engine: 'plain-picture' });
const white = image('white-1', 240, 135, false, { kind: 'generated', engine: 'plain-picture' });
const shade = image('shade-black-1', 240, 135, true, { kind: 'generated', engine: 'plain-picture' });
const patch = image('patch-black-1', 240, 135, true, { kind: 'generated', engine: 'plain-picture' });

/** Alex and Mia, each one picture with poses; two places; things. */
function project(plan: Plan, take = 1.23, fps: 24 | 25 | 30 | 60 = 30): ProjectDocument {
  const doc = structuredClone(newProjectDocument({ ids: { project: 'p-1', scene: 's-0', camera: 'cam' }, name: 'T', settings: { ...NEW_PROJECT_DEFAULTS.settings, fps }, now: NOW, appVersion: '0.1.0' }));
  const e = doc.entities;
  for (const a of [image('hall', 1344, 756, false), image('street', 900, 900, false), image('crystal'), image('glow'), image('lamp'), ...[1, 2, 3].map((n) => image(`puff-${n}`)), sound('thud', 0.8), sound('song', 7)]) e.assets[a.id] = a;
  for (const who of ['alex', 'mia']) {
    const variants = ['stand', 'walk-1', 'walk-2', 'jump'].map((v) => {
      const a = image(`${who}-${v}`);
      e.assets[a.id] = a;
      return { id: `v-${who}-${v}`, name: v, assetId: a.id };
    });
    e.characters[who] = {
      id: who, name: who === 'alex' ? 'Alex' : 'Mia', kind: 'cutout', speakerColor: '#9DB8FF',
      rig: {
        parts: { [`body-${who}`]: { id: `body-${who}`, name: 'Body', swapSetId: `set-${who}`, pivot: { x: 500, y: 500 }, rest: { x: 500, y: 500, rotation: 0, scaleX: 1, scaleY: 1 } } },
        drawOrder: [`body-${who}`], swapSets: { [`set-${who}`]: { id: `set-${who}`, slot: 'pose', name: 'Poses', defaultVariantId: `v-${who}-stand`, variants } },
      },
    };
  }
  e.characters['teller'] = { id: 'teller', name: 'Teller', kind: 'voiceOnly', speakerColor: '#A8A8AC' };
  e.voices['voice'] = { id: 'voice', name: 'V', engine: 'voxcpm2', modelId: 'm', modelVersion: '1', languages: ['en'], params: { style: '', cfgValue: 2, inferenceTimesteps: 10, seed: 1, pauseMs: 250 } };
  delete e.scenes['s-0'];
  let index = 0;
  doc.order.scenes = plan.shots.map((s, i) => {
    e.scenes[`s-${i}`] = { id: `s-${i}`, title: s.title, duration: TIMEBASE };
    for (const b of s.beats) {
      if (b.do !== 'say') continue;
      const [id, a] = [`line-${index}`, sound(`take-${index}`, take, { kind: 'generated', engine: 'voxcpm2' })];
      e.assets[a.id] = a;
      e.takes[`t-${index}`] = { id: `t-${index}`, lineId: id, n: 1, audioAssetId: a.id, duration: a.audio!.duration, voiceId: 'voice', engine: 'voxcpm2', modelVersion: '1', params: e.voices['voice']!.params, textSnapshot: b.line, createdAt: NOW };
      e.lines[id] = { id, sceneId: `s-${i}`, speakerId: b.who.toLowerCase(), voiceId: 'voice', text: b.line, lang: 'en', plannedStart: 0, index: index++, approvedTakeId: `t-${index - 1}` };
    }
    return `s-${i}`;
  });
  return doc;
}
/** The drawings are 400 × 800 pixels in the middle of a 1000 × 1000 picture. */
const visible = new Map<string, Box>(['alex', 'mia'].flatMap((w) => ['stand', 'walk-1', 'walk-2', 'jump'].map((v) => [`${w}-${v}`, { x: 0.3, y: 0.1, width: 0.4, height: 0.8 }] as const)));

type Loose = Partial<Beat> & { do: Beat['do'] };
const shot = (beats: Loose[], more: Partial<Plan['shots'][number]> = {}) => ({ title: 'A', place: 'hall', framing: 'wide', focus: 'all', move: 'none', transition: 'cut', ...more, beats: beats.map((b, i) => ({ start: i === 0 ? 'after' : 'with', ...b })) });
const planOf = (shots: ReturnType<typeof shot>[], more: Partial<Plan> = {}): Plan => {
  const r = checkPlan({ planVersion: 1, title: 'T', people: [{ name: 'Alex', size: 'full' }, { name: 'Mia', size: 'child' }, { name: 'Teller', size: 'voice' }], shots, ...more });
  if (!r.ok) throw new Error(r.problems.map(problemText).join('\n'));
  return r.plan;
};
const stand = (who: string, at: string, start: 'after' | 'with' = 'with') => ({ do: 'stand', who, at, start }) as Loose;
const show = (picture: string, more: object = {}) => ({ do: 'show', picture, at: 'centre', level: 'middle', size: 'small', depth: 'front', enter: 'cut', lasts: 'shot', ...more }) as Loose;

const inputOf = (plan: Plan, more: Partial<PlanInput> = {}): PlanInput => ({ ...PLAN_CHOICES, plan, said: {}, visible, sounds: new Map(), made: { black, white, shade, patch }, measure: context.textMetrics, context, ...more });
function build(plan: Plan, more: Partial<PlanInput> = {}) {
  const doc = project(plan);
  const r = layOutPlan(doc, inputOf(plan, more));
  if (!r.ok) throw new Error(r.reason);
  let n = 0;
  const built = produce(doc, buildPlan(r.layout, () => `x${++n}`));
  const v = validateProject(built);
  if (!v.ok) throw new Error(JSON.stringify(v.problems.slice(0, 3)));
  const name = (i: DisplayItem) => built.entities.layers[i.layerId]!.name;
  const at = (frame: number) => evaluate(built, frame * FRAME, more.context ?? context).items;
  return { doc: built, layout: r.layout, at, named: (frame: number, what: string) => at(frame).filter((i) => name(i) === what), total: r.layout.shots.at(-1)!.end };
}
const edges = (i: DisplayItem) => {
  const c = i.content;
  const [w, h] = c.kind === 'text' ? [0, 0] : [c.width, c.height];
  return { left: i.world[4], top: i.world[5], right: i.world[4] + i.world[0] * w, bottom: i.world[5] + i.world[3] * h };
};

const EVERYTHING = planOf(
  [
    shot([stand('Alex', 'right'), { do: 'walkTo', who: 'Mia', to: 'centreLeft', speed: 'normal' }, { do: 'say', who: 'Teller', line: 'Once upon a time.', start: 'after' }], { move: 'zoomIn', transition: 'fade' }),
    shot([{ do: 'pose', who: 'Mia', name: 'mia-jump' }, { do: 'say', who: 'Mia', line: 'Look at this!' }, show('crystal', { enter: 'pop', moves: ['float', 'sway'], start: 'after' }), show('glow', { size: 'full', look: 'shine', enter: 'brighten' })], { framing: 'medium', focus: 'Mia', move: 'panLeft' }),
    shot([{ do: 'shake' }, { do: 'flash' }, { do: 'sound', name: 'thud' }, show('puff', { at: 'right', level: 'floor', lasts: 'once' }), { do: 'pause', length: 'long', start: 'after' }], { framing: 'close', focus: 'Alex', move: 'zoomOut' }),
    shot([stand('Alex', 'left'), { do: 'slideTo', who: 'Alex', to: 'offRight', speed: 'fast', start: 'after' }], { place: 'street', transition: 'fade', move: 'panRight' }),
  ],
  { music: 'song', places: [{ name: 'hall', always: [{ picture: 'lamp', at: 'left', level: 'floor', size: 'medium', depth: 'behind', moves: ['flicker'] }] }] },
);

describe('building from a plan', () => {
  it('gives the same project for the same plan, and a valid one (criteria 1 and 2)', () => {
    expect(build(EVERYTHING).doc).toEqual(build(EVERYTHING).doc);
  });

  it('shows exactly one place that fills the canvas in every frame, and captions that do not move (3)', () => {
    const b = build(EVERYTHING);
    const captions = new Map<string, string>();
    for (let f = 0; f < b.total; f++) {
      const grounds = b.at(f).filter((i) => b.doc.entities.layers[i.layerId]!.kind === 'background');
      expect(grounds).toHaveLength(1);
      const e = edges(grounds[0]!);
      expect(e.left <= 0 && e.top <= 0 && e.right >= 1920 && e.bottom >= 1080, `frame ${f}`).toBe(true);
      for (const i of b.at(f)) {
        expect(i.content.kind).not.toBe('placeholder');
        if (i.content.kind !== 'text') continue;
        const where = JSON.stringify(i.world);
        expect(captions.get(i.layerId) ?? where).toBe(where);
        captions.set(i.layerId, where);
      }
    }
    expect(captions.size).toBe(2);
  });

  it('starts each caption with its voice (4)', () => {
    const { doc } = build(EVERYTHING);
    const voices = Object.values(doc.entities.audioClips).filter((c) => c.source.assetId.startsWith('take-')).map((c) => c.start).sort((a, b) => a - b);
    const words = Object.values(doc.entities.clips).filter((c) => doc.entities.layers[c.layerId]!.kind === 'text').map((c) => c.start).sort((a, b) => a - b);
    expect(words).toEqual(voices);
    expect(Object.values(doc.entities.lines).map((l) => l.plannedStart).sort((a, b) => a - b)).toEqual(voices);
  });

  it('shows only the words of a line that has no voice, and says so', () => {
    const plan = planOf([shot([{ do: 'say', who: 'Teller', line: 'No voice here.' }])]);
    const doc = project(plan);
    delete doc.entities.lines['line-0']!.approvedTakeId;
    const r = layOutPlan(doc, inputOf(plan));
    expect(r.ok && r.layout.warnings).toEqual(['One line has no voice: only the words are shown.']);
    expect(r.ok && r.layout.audio).toEqual([]);
  });

  it('refuses with the shot, or the reason (5)', () => {
    const plan = planOf([shot([stand('Alex', 'left')]), shot([show('dragon')])]);
    expect(layOutPlan(project(plan), inputOf(plan))).toEqual({ ok: false, reason: 'Shot 2, action 1: The project has no picture “dragon”.' });
    expect(layOutPlan(project(EVERYTHING), inputOf(EVERYTHING, { made: {} }))).toEqual({ ok: false, reason: 'The plain picture for fades, flashes and captions could not be saved.' });
    expect(layOutPlan(project(planOf([shot([])])), inputOf(EVERYTHING))).toMatchObject({ ok: false, reason: expect.stringContaining('not the lines of this plan') });
  });

  it('puts every pose on its exact frame and keeps the feet on one line (9)', () => {
    const plan = planOf([shot([stand('Alex', 'left'), { do: 'pose', who: 'Alex', name: 'alex-jump', start: 'after' }, { do: 'pause', length: 'short', start: 'after' }, { do: 'pose', who: 'Alex', name: 'alex-walk-1', start: 'after' }]), shot([{ do: 'pause', length: 'short' }])]);
    const b = build(plan);
    const shown = (f: number) => { const c = b.named(f, 'Alex')[0]!.content; return c.kind === 'image' ? c.assetId : ''; };
    // The first pose takes the place of the normal picture; a pose lasts 0.4 s and the pause 0.6 s; a new shot starts normal again.
    expect([shown(0), shown(29), shown(30), shown(b.layout.shots[1]!.start - 1), shown(b.layout.shots[1]!.start)]).toEqual(['alex-jump', 'alex-jump', 'alex-walk-1', 'alex-walk-1', 'alex-stand']);
    for (let f = 0; f < b.total; f++) {
      const e = edges(b.named(f, 'Alex')[0]!);
      // The feet are at 90 % of the picture.
      expect(e.top + (e.bottom - e.top) * 0.9).toBeCloseTo(PLAN_LOOK.floor * 1080, 3);
    }
  });

  it('sizes people by what can be seen of them, not by the picture', () => {
    const b = build(planOf([shot([stand('Alex', 'left'), stand('Mia', 'right')])]), { breathe: false });
    const tall = (who: string) => { const e = edges(b.named(3, who)[0]!); return (e.bottom - e.top) * 0.8; };
    expect(tall('Alex')).toBeCloseTo(PLAN_LOOK.person.full * 1080, 0);
    expect(tall('Mia')).toBeCloseTo(PLAN_LOOK.person.child * 1080, 0);
  });

  it('walks with the walk pictures from outside to the place, and then stands', () => {
    const b = build(planOf([shot([{ do: 'walkTo', who: 'Alex', to: 'centreLeft', speed: 'normal' }, { do: 'pause', length: 'long', start: 'after' }])]));
    const arrive = b.layout.shots[0]!.beats[0]!.to;
    expect(edges(b.named(0, 'Alex')[0]!).right).toBeLessThan(1000 * 0.3 * 0.98 + 1);
    const pictures = new Set(Array.from({ length: arrive }, (_, f) => { const c = b.named(f, 'Alex')[0]!.content; return c.kind === 'image' ? c.assetId : ''; }));
    expect(pictures).toEqual(new Set(['alex-walk-1', 'alex-walk-2']));
    expect(b.named(arrive, 'Alex')[0]!.content).toMatchObject({ assetId: 'alex-stand' });
    const e = edges(b.named(b.total - 1, 'Alex')[0]!);
    expect((e.left + e.right) / 2).toBeCloseTo(0.38 * 1920, 3);
  });

  it('plays a series without a gap and to the end of the shot at the latest (10)', () => {
    const b = build(planOf([shot([show('puff')]), shot([show('puff', { lasts: 'once' })])]));
    const series = Array.from({ length: b.total }, (_, f) => b.named(f, 'puff').map((i) => (i.content.kind === 'image' ? i.content.assetId : '')).join('+'));
    const first = b.layout.shots[0]!.end;
    series.slice(0, first).forEach((s, f) => expect(s).toBe(`puff-${(Math.floor(f / 3) % 3) + 1}`));
    expect(series.slice(first, first + 10)).toEqual([...Array(3).fill('puff-1'), ...Array(3).fill('puff-2'), ...Array(3).fill('puff-3'), '']);
  });

  it('puts everything back after a shake, and keeps two showings of one picture apart (11)', () => {
    const plan = planOf([shot([{ do: 'shake' }, { do: 'pause', length: 'long' }]), shot([show('crystal', { enter: 'grow', moves: ['turn', 'pulse'], leave: 'fade' })]), shot([show('crystal')])]);
    const b = build(plan);
    const ground = (f: number) => b.named(f, 'hall')[0]!.world[4];
    const [one, , three] = b.layout.shots;
    expect(new Set(Array.from({ length: 15 }, (_, f) => ground(f))).size).toBeGreaterThan(5);
    expect(ground(20)).toBeCloseTo(ground(0), 6);
    expect(ground(one!.end)).toBeCloseTo(960 - (1344 * 1.0005 * (1920 / 1344)) / 2, 3);
    const crystal = b.named(three!.start, 'crystal')[0]!;
    expect(crystal.opacity).toBe(1);
    expect(crystal.world[1]).toBeCloseTo(0, 9);
    expect(crystal.world[0]).toBeCloseTo((0.18 * 1080) / 1000, 6);
    // A picture that moves stays long enough to be seen.
    expect(three!.start - one!.end).toBeGreaterThanOrEqual(90);
  });

  it('shows a place’s own pictures in all of its shots and in no other (12)', () => {
    const b = build(EVERYTHING);
    const last = b.layout.shots[3]!.start;
    for (let f = 0; f < b.total; f += 7) expect(b.named(f, 'lamp')).toHaveLength(f < last ? 1 : 0);
  });

  it('refuses more loops than the limit (13), and builds 40 shots in time (7)', () => {
    const long = planOf(Array.from({ length: 40 }, () => shot([stand('Alex', 'left'), stand('Mia', 'right'), show('puff'), { do: 'say', who: 'Alex', line: 'A line.', start: 'after' }, { do: 'pose', who: 'Mia', name: 'mia-jump', start: 'after' }], { move: 'zoomIn' })));
    const at = performance.now();
    build(long);
    expect(performance.now() - at).toBeLessThan(2000);
    const doc = project(long, 31);
    expect(layOutPlan(doc, inputOf(long))).toMatchObject({ ok: false, reason: expect.stringContaining('The limit is 20') });
  });

  it('repeats the music to the end, quieter than speech, and cuts a late sound', () => {
    const b = build(EVERYTHING);
    const end = b.total * FRAME;
    const songs = Object.values(b.doc.entities.audioClips).filter((c) => c.source.assetId === 'song').sort((x, y) => x.start - y.start);
    expect(songs.length).toBeGreaterThan(1);
    expect(songs.at(-1)!.start + songs.at(-1)!.duration).toBe(end);
    expect(songs.every((c) => c.gainDb < -10)).toBe(true);
  });

  it('brings the voices to one level, also when one is far too quiet, with still mouths too', () => {
    const plan = planOf([shot([stand('Alex', 'left'), { do: 'say', who: 'Alex', line: 'Loud.', start: 'after' }, { do: 'say', who: 'Alex', line: 'Quiet.', start: 'after' }])]);
    const amps = [0.3, 0.03];
    const sounds = new Map(amps.map((a, i) => [`take-${i}`, { peaks: new Float32Array(Array.from({ length: 400 }, (_, k) => (k % 2 ? a : -a))), seconds: 1 }]));
    const { doc } = build(plan, { sounds, mouths: false });
    const track = Object.values(doc.entities.audioTracks).find((t) => t.kind === 'voiceover')!;
    const level = (i: number) => 20 * Math.log10(amps[i]!) + track.gainDb + Object.values(doc.entities.audioClips).find((c) => c.source.assetId === `take-${i}`)!.gainDb;
    expect(track.gainDb).toBeGreaterThan(0);
    expect(Math.abs(level(0) - level(1))).toBeLessThan(0.3);
    expect(validateProject(doc).ok).toBe(true);
  });

  it('never cuts a picture off at the side, unless it is wider than the canvas', () => {
    const wide = new Map([...visible, ['crystal', { x: 0, y: 0.25, width: 1, height: 0.5 }]]);
    for (const at of ['left', 'centreLeft', 'centre', 'centreRight', 'right'])
      for (const size of ['small', 'medium', 'large']) {
        const e = edges(build(planOf([shot([show('crystal', { at, size, level: 'top' })])]), { visible: wide }).named(0, 'crystal')[0]!);
        expect(e.left, `${at} ${size}`).toBeGreaterThanOrEqual(0);
        expect(e.right, `${at} ${size}`).toBeLessThanOrEqual(1920);
      }
  });

  it('puts a thing on the floor beside somebody, not half behind them, and behind them when the plan says so', () => {
    const behind = (at: string) => {
      const b = build(planOf([shot([stand('Alex', 'right'), show('crystal', { at, size: 'medium', level: 'floor', depth: 'behind' })])]));
      return { thing: edges(b.named(0, 'crystal')[0]!), person: edges(b.named(0, 'Alex')[0]!) };
    };
    const near = behind('centreRight');
    // The person's picture has empty sides: 0.3 to 0.7 of its width can be seen.
    const seen = near.person.left + (near.person.right - near.person.left) * 0.3;
    expect(near.thing.right).toBeLessThanOrEqual(seen);
    expect(near.thing.right).toBeGreaterThan(seen - 0.1 * 1920);
    const same = behind('right');
    expect((same.thing.left + same.thing.right) / 2).toBeCloseTo((same.person.left + same.person.right) / 2, 0);
    const far = behind('left');
    expect((far.thing.left + far.thing.right) / 2).toBeCloseTo(0.2 * 1920, 0);
    // A wider picture in the same place, such as the open door after the closed one, does not jump.
    const b = build(planOf([shot([stand('Alex', 'right'), ...['crystal', 'lamp'].map((p, i) => show(p, { at: 'centreRight', size: 'medium', level: 'floor', depth: 'behind', start: i === 0 ? 'with' : 'after' }))])]), { visible: new Map([...visible, ['lamp', { x: 0, y: 0.05, width: 1, height: 0.95 }]]) });
    const middle = (name: string) => { const e = edges(b.named(b.total - 1, name)[0]!); return (e.left + e.right) / 2; };
    expect(middle('lamp')).toBeCloseTo(middle('crystal'), 3);
  });

  it('keeps people and things on the floor above the captions, also when the camera moves nearer, and never jumps', () => {
    const long = 'For a hundred years no morning came to the old stone hall, and nobody there remembered the light of the sun.';
    // The measure of the other tests knows one row only.
    const measure: PlanInput['measure'] = (t) => ({ width: 900, height: t.value.split('\n').length * t.fontSize * 1.2 });
    const say = (line: string) => ({ do: 'say', who: 'Alex', line, start: 'after' }) as Loose;
    const lamp = show('lamp', { at: 'left', size: 'medium', level: 'floor', depth: 'behind' });
    const story = (move: string) => planOf([shot([stand('Alex', 'right'), lamp, say(long)], { move } as never), shot([lamp, { do: 'pause', length: 'short' }])]);
    for (const move of ['none', 'gentleZoomIn', 'zoomIn', 'zoomOut']) {
      const b = build(story(move), { measure });
      const rows = Array.from({ length: b.total }, (_, f) => b.at(f)).flat().flatMap((i) => (i.content.kind === 'text' ? [i.content.text] : []));
      expect(rows[0]!.value.split('\n')).toHaveLength(2);
      const top = STAGE_RULES.captionBottom * 1080 - measure(rows[0]!).height;
      expect(top).toBeLessThan(0.88 * 1080);
      expect(Math.min(...Array.from({ length: b.total }, (_, f) => b.named(f, 'Caption shade')).flat().map((i) => edges(i).top))).toBeLessThan(top);
      for (let f = 0; f < b.layout.shots[0]!.end; f += 5) {
        const person = edges(b.named(f, 'Alex')[0]!);
        expect(person.top + (person.bottom - person.top) * 0.9, `${move} ${f}`).toBeLessThanOrEqual(top);
        expect(edges(b.named(f, 'lamp')[0]!).bottom, `${move} ${f}`).toBeLessThanOrEqual(top);
      }
    }
    const b = build(story('none'), { measure });
    const feet = (f: number) => edges(b.named(f, 'lamp')[0]!).bottom;
    expect(feet(b.layout.shots[1]!.start)).toBeCloseTo(feet(0), 3);
    // Without captions they stand where they always do.
    expect(edges(build(story('none'), { captions: false }).named(0, 'lamp')[0]!).bottom).toBeCloseTo(PLAN_LOOK.floor * 1080, 3);
  });

  it('puts a thing at the exact place of the plan, and one above a head wholly over it', () => {
    const b = build(planOf([shot([stand('Alex', 'right'), show('lamp', { at: 'right', spot: { x: 0.95, y: 0.49 }, size: 'small', level: 'floor', depth: 'behind' }), ({ do: 'show', picture: 'crystal', on: 'Alex', size: 'large', level: 'middle', depth: 'behind', enter: 'cut', lasts: 'shot' } as Loose)])]));
    const flame = edges(b.named(0, 'lamp')[0]!);
    expect((flame.left + flame.right) / 2).toBeCloseTo(0.95 * 1920, 0);
    expect(flame.bottom).toBeCloseTo(0.49 * 1080, 0);
    const over = edges(b.named(0, 'crystal')[0]!);
    const head = edges(b.named(0, 'Alex')[0]!);
    expect(over.top).toBeGreaterThanOrEqual(0);
    expect(over.bottom).toBeLessThan(head.top + (head.bottom - head.top) * 0.2);
  });

  it('makes a thing above a small person smaller, and keeps it off the head', () => {
    const over = (size: string) => {
      const p = planOf([shot([stand('Alex', 'left'), ({ do: 'show', picture: 'crystal', on: 'Alex', size: 'large', level: 'middle', depth: 'behind', enter: 'cut', lasts: 'shot' } as Loose)])]);
      const b = build({ ...p, people: p.people.map((x) => (x.name === 'Alex' ? { ...x, size } : x)) } as Plan, { visible: new Map([...visible, ['crystal', { x: 0, y: 0.3, width: 1, height: 0.2 }]]) });
      return { thing: edges(b.named(0, 'crystal')[0]!), person: edges(b.named(0, 'Alex')[0]!) };
    };
    const [tall, small] = [over('full'), over('child')];
    const wide = (e: { left: number; right: number }) => e.right - e.left;
    expect(wide(small.thing)).toBeLessThan(wide(tall.thing));
    expect(wide(small.thing) / wide(tall.thing)).toBeCloseTo(PLAN_LOOK.person.child / PLAN_LOOK.person.full, 1);
    // The picture can be seen from 0.3 to 0.5 of its height.
    expect(small.thing.top + (small.thing.bottom - small.thing.top) * 0.5).toBeLessThan(small.person.top + (small.person.bottom - small.person.top) * 0.1);
  });

  it('writes a name above a person, for the rest of the shot', () => {
    const b = build(planOf([shot([stand('Alex', 'left'), { do: 'label', text: 'Alex', on: 'Alex', enter: 'pop', start: 'after' }, { do: 'pause', length: 'long', start: 'after' }]), shot([stand('Alex', 'left')])]));
    const words = (f: number) => b.at(f).filter((i) => i.content.kind === 'text');
    expect(words(b.layout.shots[0]!.end - 1)).toHaveLength(1);
    expect(words(b.layout.shots[1]!.start)).toHaveLength(0);
    const label = words(20)[0]!;
    const head = edges(b.named(20, 'Alex')[0]!);
    expect(label.world[5] + (label.content.kind === 'text' ? label.content.box.height : 0)).toBeLessThan(head.top + (head.bottom - head.top) * 0.1);
  });

  it('replaces what was on the timeline and leaves the files and characters', () => {
    const b = build(EVERYTHING);
    let n = 0;
    const again = produce(b.doc, buildPlan(b.layout, () => `y${++n}`));
    expect(Object.keys(again.entities.layers)).toHaveLength(Object.keys(b.doc.entities.layers).length);
    expect(again.entities.characters).toEqual(b.doc.entities.characters);
    expect(Object.keys(again.entities.assets)).toEqual(Object.keys(b.doc.entities.assets));
    expect(validateProject(again).ok).toBe(true);
  });
});

// ---------- Soft film stays as it is (DEV-288, STORY-12 criterion 1) ----------

/** What each layer, sound and shot is, in few characters, so that any change names the part that changed. */
function fingerprint(b: ReturnType<typeof build>): string[] {
  const { doc } = b;
  const e = doc.entities;
  const hash = (v: unknown) => createHash('sha256').update(JSON.stringify(v)).digest('hex').slice(0, 12);
  const clean = (l: ProjectDocument['entities']['layers'][string]) => {
    const { id, children, anim, ...rest } = l;
    const keys = Object.entries(anim).map(([p, a]) => [p, a.keys.map(({ t, value, ease }) => [t, value, ease])]);
    const clips = Object.values(e.clips).filter((c) => c.layerId === id).map((c) => [c.start, c.duration, c.assetId]);
    return [rest, keys, clips, children?.length];
  };
  const walk = (ids: readonly string[], depth: number): string[] =>
    ids.flatMap((id) => { const l = e.layers[id]!; return [`${'  '.repeat(depth)}${l.name} ${hash(clean(l))}`, ...walk(l.children ?? [], depth + 1)]; });
  const sounds = doc.order.audioTracks.map((id) => { const { id: _, ...t } = e.audioTracks[id]!; return `${t.name} ${hash([t, Object.values(e.audioClips).filter((c) => c.audioTrackId === id).map(({ start, duration, source, trimIn, gainDb, fadeIn, fadeOut }) => [start, duration, source, trimIn, gainDb, fadeIn, fadeOut])])}`; });
  return [`shots ${b.layout.shots.map((s) => s.end).join(' ')}`, `warnings ${hash(b.layout.warnings)}`, ...walk(doc.order.visualRoot, 0), ...sounds];
}
const TALK = planOf([
  shot([stand('Alex', 'left'), stand('Mia', 'right'), { do: 'label', text: 'Alex', on: 'Alex', enter: 'pop', start: 'after' }, { do: 'say', who: 'Alex', line: 'No!', start: 'after' }, { do: 'say', who: 'Mia', line: 'Why not?', start: 'after' }], { move: 'gentleZoomIn' }),
  shot([{ do: 'pose', who: 'Alex', name: 'alex-jump', start: 'after' }, { do: 'say', who: 'Alex', line: 'For a hundred years no morning came to the old stone hall, and nobody there remembered the light of the sun at all.', start: 'after' }, { do: 'pose', who: 'Alex', name: 'alex-walk-1', start: 'after' }], { framing: 'close', focus: 'Alex', move: 'gentleZoomIn' }),
  shot([{ do: 'say', who: 'Teller', line: 'And so it began.' }], { move: 'gentleZoomIn' }),
]);
const PROMPT = 'Wide shot. Mia walks in from the left and stops at the centre-left.\nMia says "Hello!"\n\nScene 2: Close-up of Mia.\nMia says "Is it for me?"\n\nScene 3: Alex stands on the right. The camera slowly zooms in.';

describe('Soft film (DEV-288, step 1)', () => {
  it('keeps the exact result of three plans', () => {
    const empty = project(planOf([shot([stand('Alex', 'left')])]));
    const read = promptToPlan(PROMPT, projectOffer(empty, {})).plan!;
    expect({ everything: fingerprint(build(EVERYTHING)), talk: fingerprint(build(TALK)), prompt: fingerprint(build(read)) }).toMatchInlineSnapshot(`
      {
        "everything": [
          "shots 153 297 363 408",
          "warnings 4f53cda18c2b",
          "Camera e5e749fa9006",
          "Captions 2f77311c523f",
          "  Once upon a time. 12ec3a00bf5a",
          "  Look at this! 85030fbe46df",
          "  Caption shade fb341427b835",
          "Fade 230a069a5930",
          "Flash 62ee927f147f",
          "Shake dd7cfba68f76",
          "  Scene 8303d4c7d1d2",
          "    puff 4ac97f4d46f5",
          "    glow 4532d5c12b25",
          "    crystal 081b4c84f144",
          "    Alex 02af7502d190",
          "    Mia 38c2dbe0fc73",
          "    lamp c99504d7b2b1",
          "    hall 6c29fd0eec51",
          "    street 1e5ef21996ad",
          "Voiceover ec3fb98aebc4",
          "Sound effects b3a974af7a7c",
          "Music 8f01ed82043e",
        ],
        "prompt": [
          "shots 159 228 273",
          "warnings 4f53cda18c2b",
          "Camera e5e749fa9006",
          "Captions 2f77311c523f",
          "  Hello! eff68fc24c45",
          "  Is it for me? 620ba12377f4",
          "  Caption shade c0d4a83d8539",
          "Scene ce667ab7e001",
          "  Mia 753d4c7aef94",
          "  Alex 98312e5febd1",
          "  hall caa550b9f4d0",
          "Voiceover 94cd22cd4daa",
        ],
        "talk": [
          "shots 120 204 273",
          "warnings 4f53cda18c2b",
          "Camera e5e749fa9006",
          "Captions 80aa67f179b5",
          "  No! baea1d45c5ff",
          "  Why not? 75e9b871e09c",
          "  For a hundred years no morning came to … 52668ad1ebe8",
          "  And so it began. 3c8f29588d56",
          "  Caption shade a29debe0fcbd",
          "Scene 03c9a1f3cc62",
          "  Alex e44dfcb7d08d",
          "  Alex c074d143b3f6",
          "  Mia 0c3e6fa93e78",
          "  hall caa550b9f4d0",
          "Voiceover 018095ce07cd",
        ],
      }
    `);
  });
});

// ---------- Paper puppet (DEV-288, STORY-12) ----------

describe('Paper puppet (DEV-288)', () => {
  const paper = { style: 'paper' as const };
  const say = (who: string, line: string, start: 'after' | 'with' = 'after') => ({ do: 'say', who, line, start }) as Loose;
  const LONG = 'For a hundred years no morning came to the old stone hall, and nobody there remembered the light of the sun, not one.';
  /** Width by the longest row: the measure of the other tests knows one row only. */
  const measure: PlanInput['measure'] = (t) => { const rows = t.value.split('\n'); return { width: Math.max(...rows.map((r) => r.length)) * t.fontSize * 0.5, height: rows.length * t.fontSize * 1.2 }; };
  const real: Partial<PlanInput> = { ...paper, measure, context: { ...context, textMetrics: measure } };
  const words = (b: ReturnType<typeof build>, frame: number) => b.at(frame).filter((i) => i.content.kind === 'text' && b.doc.entities.layers[i.layerId]!.name !== 'Alex');
  const lineFrame = (b: ReturnType<typeof build>, n: number) => Math.round(b.layout.lineStarts[n]! / FRAME);

  it.each([24, 25, 30, 60] as const)('leaves at most 0.35 s between two lines across a cut, also after a short one, at %i frames a second (2)', (fps) => {
    for (const take of [0.31, 1.234, 2.999]) {
      const plan = planOf([shot([stand('Alex', 'left'), say('Alex', 'No!')]), shot([say('Mia', 'Yes.')]), shot([say('Teller', 'So.')])], {});
      const doc = project(plan, take, fps);
      const r = layOutPlan(doc, inputOf(plan, paper));
      if (!r.ok) throw new Error(r.reason);
      const clips = r.layout.audio.find((t) => t.kind === 'voiceover')!.clips;
      for (const n of [1, 2]) {
        const gap = (clips[n]!.start - clips[n - 1]!.start - clips[n - 1]!.duration) / TIMEBASE;
        expect(gap).toBeGreaterThan(0);
        expect(gap, `${take} s`).toBeLessThanOrEqual(0.35);
      }
    }
  });

  it('keeps the pauses of Soft film around a fade, and the 3 s of an effect', () => {
    const two = (transition: 'cut' | 'fade', style: 'soft' | 'paper') => build(planOf([shot([say('Teller', 'One.')]), shot([say('Teller', 'Two.')], { transition })]), { style }).layout.lineStarts;
    expect(two('fade', 'paper')).toEqual(two('fade', 'soft'));
    expect(two('cut', 'paper')[1]).toBeLessThan(two('cut', 'soft')[1]!);
    const b = build(planOf([shot([say('Teller', 'One.'), show('crystal', { moves: ['float'] })]), shot([say('Teller', 'Two.')])]), paper);
    expect(b.layout.shots[0]!.end).toBeGreaterThanOrEqual(90);
  });

  it('is not held for 3 s by a torch that burned in an earlier shot; Soft film still is (found in the trial)', () => {
    const torch = show('lamp', { moves: ['flicker'] });
    const film = (style: 'soft' | 'paper') => build(planOf([shot([say('Teller', 'One.'), torch]), shot([say('Mia', 'Two.'), torch]), shot([say('Teller', 'Three.')])]), { style });
    const long = (b: ReturnType<typeof build>, n: number) => b.layout.shots[n]!.end - b.layout.shots[n]!.start;
    expect(long(film('paper'), 0)).toBeGreaterThanOrEqual(90);
    const clips = film('paper').layout.audio.find((t) => t.kind === 'voiceover')!.clips;
    expect((clips[2]!.start - clips[1]!.start - clips[1]!.duration) / TIMEBASE).toBeLessThanOrEqual(0.35);
    expect(long(film('soft'), 1)).toBeGreaterThanOrEqual(90);
  });

  it('does not cut off a walk that is longer than the words', () => {
    const b = build(planOf([shot([{ do: 'walkTo', who: 'Alex', to: 'right', speed: 'slow' } as Loose, say('Teller', 'Go.', 'with')]), shot([say('Teller', 'Two.')])]), paper);
    const end = b.layout.shots[0]!.end;
    expect(b.layout.shots[0]!.beats[0]!.to).toBeLessThanOrEqual(end);
    const [last, before] = [edges(b.named(end - 1, 'Alex')[0]!).left, edges(b.named(end - 2, 'Alex')[0]!).left];
    expect(last).toBeCloseTo(before, 3);
  });

  it('keeps the camera still when the prompt asks for nothing, and moves it when it does (3)', () => {
    const offer = projectOffer(project(planOf([shot([stand('Alex', 'left')])])), {});
    const moves = (style: 'soft' | 'paper') => promptToPlan(PROMPT, offer, {}, new Set(), style).plan!.shots.map((s) => s.move);
    expect(moves('paper')).toEqual(['none', 'none', expect.stringMatching(/oomIn$/)]);
    expect(moves('soft').slice(0, 2)).toEqual(['gentleZoomIn', 'gentleZoomIn']);
    const b = build(promptToPlan(PROMPT, offer, {}, new Set(), 'paper').plan!, paper);
    const hall = (f: number) => JSON.stringify(b.named(f, 'hall')[0]!.world);
    for (const s of b.layout.shots.slice(0, 2)) for (let f = s.start; f < s.end; f++) expect(hall(f)).toBe(hall(s.start));
  });

  it('breathes in small steps, each person at another moment, with the feet still and no jump at a cut (4)', () => {
    const calm = planOf([shot([stand('Alex', 'left'), stand('Mia', 'right'), { do: 'pause', length: 'long', start: 'after' }, { do: 'pause', length: 'long', start: 'after' }]), shot([{ do: 'pause', length: 'long' }])]);
    const b = build(calm, paper);
    const changes = (who: string) => {
      const out: number[] = [];
      for (let f = 1; f < b.total; f++) if (b.named(f, who)[0]!.world[3] !== b.named(f - 1, who)[0]!.world[3]) out.push(f);
      return out;
    };
    const [alex, mia] = [changes('Alex'), changes('Mia')];
    // Four steps in 0.95 s.
    expect(alex.length / (b.total / 30)).toBeCloseTo(4 / 0.95, 0);
    expect(alex.filter((f) => mia.includes(f))).toEqual([]);
    const foot = (f: number, who: string) => { const e = edges(b.named(f, who)[0]!); return e.top + (e.bottom - e.top) * 0.9; };
    const tops = new Set<number>();
    for (let f = 0; f < b.total; f++) {
      for (const who of ['Alex', 'Mia']) expect(foot(f, who)).toBeCloseTo(PLAN_LOOK.floor * 1080, 3);
      const e = edges(b.named(f, 'Alex')[0]!);
      tops.add(Math.round((e.top + (e.bottom - e.top) * 0.1) * 100) / 100);
    }
    expect(tops.size).toBe(3);
    expect(Math.max(...tops) - Math.min(...tops)).toBeGreaterThan(2.5);
    expect(Math.max(...tops) - Math.min(...tops)).toBeLessThan(4);
    const still = build(calm, { ...paper, breathe: false });
    expect(new Set(Array.from({ length: still.total }, (_, f) => still.named(f, 'Alex')[0]!.world[3])).size).toBe(1);
  });

  it('changes a pose at once, without a squash (4)', () => {
    const b = build(planOf([shot([stand('Alex', 'left'), { do: 'pause', length: 'short', start: 'after' }, { do: 'pose', who: 'Alex', name: 'alex-jump', start: 'after' }, { do: 'pause', length: 'short', start: 'after' }])]), { ...paper, breathe: false });
    const from = b.layout.shots[0]!.beats[2]!.from;
    const seen = (f: number) => JSON.stringify(b.named(f, 'Alex')[0]);
    expect(seen(from - 1)).not.toBe(seen(from));
    for (let f = from; f < b.total; f++) expect(seen(f)).toBe(seen(from));
  });

  it('pops a thing up over its size, under it, and then exactly to it, while it fades in', () => {
    const b = build(planOf([shot([show('crystal', { enter: 'pop' }), { do: 'pause', length: 'long', start: 'after' }])]), paper);
    const at = (f: number) => b.named(f, 'crystal')[0]!;
    const full = at(b.total - 1).world[0];
    const sizes = Array.from({ length: 20 }, (_, f) => (f === 0 ? 0.7 : at(f).world[0] / full));
    expect(sizes[1]).toBeGreaterThan(0.7);
    expect(sizes[1]).toBeLessThan(1);
    expect(Math.max(...sizes)).toBeCloseTo(1.3, 2);
    expect(Math.min(...sizes.slice(6))).toBeCloseTo(0.94, 2);
    expect(sizes[15]).toBeCloseTo(1, 4);
    // Clear on its first frame, as every fade.
    expect(b.named(0, 'crystal')).toHaveLength(0);
    expect(at(2).opacity).toBeLessThan(1);
    expect(at(5).opacity).toBe(1);
  });

  it('puts the words above the head of the speaker, inside the picture and off the face, in every framing (5)', () => {
    for (const framing of ['wide', 'medium', 'close'] as const)
      for (const at of ['left', 'centreLeft', 'right'])
        for (const line of ['No!', 'I have a letter for you, my friend!', LONG])
          for (const move of ['none', 'zoomIn', 'zoomOut'] as const) {
            const b = build(planOf([shot([stand('Alex', at), say('Alex', line)], { framing, focus: framing === 'wide' ? 'all' : 'Alex', move })]), real);
            const what = `${framing} ${at} ${move} ${line.length}`;
            const start = lineFrame(b, 0) + 1;
            expect(words(b, start), what).toHaveLength(1);
            for (let f = start; f < start + 34; f += 3) {
              const [w] = words(b, f);
              if (w!.content.kind !== 'text') throw new Error('no text');
              const [left, top, width, height] = [w!.world[4], w!.world[5], w!.content.box.width, w!.content.box.height];
              expect(left, what).toBeGreaterThanOrEqual(0);
              expect(top, what).toBeGreaterThanOrEqual(0);
              expect(left + width, what).toBeLessThanOrEqual(1920);
              expect(top + height, what).toBeLessThanOrEqual(1080);
              const person = edges(b.named(f, 'Alex')[0]!);
              const seen = (part: number) => person.top + (person.bottom - person.top) * (0.1 + 0.8 * part);
              // A zoom in a medium shot leaves less than a row above the head, and a long line needs more: both may go to the bottom.
              if (framing === 'wide' || (move === 'none' && line !== LONG)) expect(top + height, `${what}: above the head`).toBeLessThanOrEqual(seen(0) + 0.5);
              // The face is in the upper two fifths of the drawing; words are above the head, or below the face.
              expect(top + height <= seen(0) + 0.5 || top >= seen(1 - PLAN_LOOK.face), `${what} at ${f}: ${top} ${height} ${seen(0)}`).toBe(true);
            }
          }
  });

  it('puts them near the speaker, with the soft patch behind them, and starts with the voice (5)', () => {
    const b = build(planOf([shot([stand('Alex', 'left'), stand('Mia', 'right'), say('Alex', 'Hello, Mia!'), say('Mia', 'Oh!')])]), real);
    const middle = (n: number) => { const [w] = words(b, lineFrame(b, n) + 8); return w!.world[4] + (w!.content.kind === 'text' ? w!.content.box.width / 2 : 0); };
    expect(middle(0)).toBeCloseTo(0.2 * 1920, 0);
    expect(middle(1)).toBeCloseTo(0.8 * 1920, 0);
    expect(b.named(lineFrame(b, 0) + 8, 'Words patch')).toHaveLength(1);
    expect(words(b, lineFrame(b, 0) - 1)).toHaveLength(0);
    for (let f = 0; f < b.total; f++) expect(b.named(f, 'Caption shade')).toHaveLength(0);
  });

  it('finds the head of the pose that is shown', () => {
    const lying = new Map([...visible, ['alex-jump', { x: 0.1, y: 0.7, width: 0.8, height: 0.2 }]]);
    const top = (pose: string) => {
      const b = build(planOf([shot([stand('Alex', 'centreLeft'), { do: 'pose', who: 'Alex', name: pose, start: 'after' }, say('Alex', 'Oh!')])]), { ...real, visible: lying });
      return words(b, lineFrame(b, 0) + 5)[0]!.world[5];
    };
    // The lying drawing is 0.6 of the picture lower, and the picture is 0.66 / 0.8 of the canvas high.
    expect(top('alex-jump') - top('alex-walk-1')).toBeCloseTo(((0.6 * 0.66 * 1080) / 0.8) * 1.0045, 0);
  });

  it('shows the narrator only when asked, or when the voice is missing, and then at the bottom (5)', () => {
    const plan = planOf([shot([stand('Alex', 'left'), say('Teller', 'Once upon a time.'), say('Alex', 'Hi.')])]);
    expect(words(build(plan, real), 20)).toHaveLength(0);
    const b = build(plan, { ...real, narratorWords: true });
    expect(words(b, 20)[0]!.world[5]).toBeGreaterThan(0.8 * 1080);
    expect(b.named(20, 'Caption shade')).toHaveLength(1);
    const silent = (more: Partial<PlanInput>) => {
      const doc = project(plan);
      delete doc.entities.lines['line-0']!.approvedTakeId;
      const r = layOutPlan(doc, inputOf(plan, { ...real, ...more }));
      if (!r.ok) throw new Error(r.reason);
      return r.layout.root.find((l) => l.name === 'Captions')?.children?.map((c) => c.name);
    };
    expect(silent({})).toContain('Once upon a time.');
    expect(silent({ captions: false })).toBeUndefined();
  });

  it('puts the words of somebody who is not there at the bottom, and raises the floor only then', () => {
    const feet = (plan: Plan, more: Partial<PlanInput> = {}) => { const e = edges(build(plan, { ...real, ...more }).named(0, 'Alex')[0]!); return e.top + (e.bottom - e.top) * 0.9; };
    const own = planOf([shot([stand('Alex', 'left'), say('Alex', LONG)])]);
    const other = planOf([shot([stand('Alex', 'left'), say('Mia', LONG)])]);
    expect(feet(own)).toBeCloseTo(PLAN_LOOK.floor * 1080, 3);
    expect(feet(other)).toBeLessThan(PLAN_LOOK.floor * 1080 - 1);
    const b = build(other, real);
    expect(words(b, lineFrame(b, 0) + 5)[0]!.world[5]).toBeGreaterThan(0.7 * 1080);
  });

  it('keeps the words off a thing above the head: they stand at the bottom, with the feet above them', () => {
    const film = (picture: string, more: object = {}) => {
      const b = build(planOf([shot([stand('Alex', 'left'), stand('Mia', 'right'), { do: 'show', picture, on: 'Alex', size: 'large', level: 'middle', depth: 'behind', enter: 'cut', lasts: 'shot', ...more } as Loose, say('Alex', 'Look! The morning is here!'), say('Mia', 'Oh!')])]), real);
      const y = (n: number) => words(b, lineFrame(b, n) + 5)[0]!.world[5];
      const e = edges(b.named(0, 'Alex')[0]!);
      return { alex: y(0), mia: y(1), feet: e.top + (e.bottom - e.top) * 0.9 };
    };
    const portal = film('crystal');
    expect(portal.alex).toBeGreaterThan(0.85 * 1080);
    expect(portal.feet).toBeLessThan(portal.alex);
    expect(portal.mia).toBeLessThan(0.5 * 1080);
    // Light is no thing: words can stand on it.
    expect(film('glow', { look: 'shine' }).alex).toBeLessThan(0.5 * 1080);
  });

  describe('found by the architecture review', () => {
    const label = { do: 'label', text: 'Alex', on: 'Alex', enter: 'pop', start: 'after' } as Loose;
    const portal = { do: 'show', picture: 'crystal', on: 'Alex', size: 'large', level: 'middle', depth: 'behind', enter: 'cut', lasts: 'shot' } as Loose;
    const seconds = (b: ReturnType<typeof build>, n: number) => (b.layout.shots[n]!.end - b.layout.shots[n]!.start) / 30;

    it('lets what starts with a line wait for the name together with it', () => {
      const b = build(planOf([shot([stand('Alex', 'left'), label, { do: 'pose', who: 'Alex', name: 'alex-jump', start: 'after' }, say('Alex', 'Kneel!', 'with'), { do: 'shake', start: 'with' }])]), real);
      const at = (what: string) => b.layout.shots[0]!.beats.find((x) => x.beat.do === what)!.from;
      expect([at('pose'), at('say'), at('shake')]).toEqual([45, 45, 45]);
    });
    it('keeps a name for 1.5 s at the end of a shot too', () => {
      const film = (style: 'soft' | 'paper') => build(planOf([shot([stand('Alex', 'left'), stand('Mia', 'right'), say('Mia', 'Hi.'), label]), shot([say('Alex', 'Hello.')])]), { ...real, style });
      const b = film('paper');
      const name = b.layout.shots[0]!.beats.find((x) => x.beat.do === 'label')!;
      expect(b.layout.shots[0]!.end - name.from).toBeGreaterThanOrEqual(45);
    });
    it('does not end a name, nor wait for it, when the words go to the bottom', () => {
      const b = build(planOf([shot([stand('Alex', 'left'), portal, label, say('Alex', 'Look!')])]), real);
      expect(lineFrame(b, 0)).toBeLessThan(45);
      expect(b.at(b.total - 1).some((i) => i.content.kind === 'text' && i.content.text.value === 'Alex')).toBe(true);
    });
    it('raises the floor for words that find no room above a tall pose', () => {
      const plan = planOf([shot([stand('Alex', 'left'), { do: 'pose', who: 'Alex', name: 'alex-jump', start: 'after' }, say('Alex', LONG)])]);
      // The drawing fills much more of its picture than the normal one: the arms are up.
      const tall = new Map([...visible, ['alex-stand', { x: 0.3, y: 0.4, width: 0.4, height: 0.5 }], ['alex-jump', { x: 0.3, y: 0, width: 0.4, height: 0.9 }]] as const);
      const b = build(plan, { ...real, visible: tall });
      const text = words(b, lineFrame(b, 0) + 5)[0]!;
      expect(text.world[5]).toBeGreaterThan(0.7 * 1080);
      const e = edges(b.named(0, 'Alex')[0]!);
      expect(e.top + (e.bottom - e.top) * 0.9).toBeLessThan(text.world[5]);
    });
    it('holds a shot for a new movement of a picture that is already known', () => {
      const crystal = (moves: string[]) => show('crystal', { moves });
      const second = (moves: string[]) => seconds(build(planOf([shot([say('Teller', 'One.'), crystal(['float'])]), shot([say('Teller', 'Two.'), crystal(moves)]), shot([say('Teller', 'Three.')])]), paper), 1);
      expect(second(['float'])).toBeLessThan(2);
      expect(second(['float', 'pulse'])).toBeGreaterThanOrEqual(3);
    });
  });

  it('ends a name when that person begins to speak, and says when there is no time for it', () => {
    const name = (start: 'after' | 'with') => build(planOf([shot([stand('Alex', 'left'), { do: 'label', text: 'Alex', on: 'Alex', enter: 'pop', start: 'after' }, say('Alex', 'Hello.', start)])]), real);
    const b = name('after');
    const shown = (f: number) => b.at(f).some((i) => i.content.kind === 'text' && i.content.text.value === 'Alex');
    expect(shown(lineFrame(b, 0) - 1)).toBe(true);
    expect(shown(lineFrame(b, 0))).toBe(false);
    // Long enough to read: 1.5 s, and only when its place is needed.
    expect(lineFrame(b, 0)).toBe(45);
    const early = (more: Partial<PlanInput>) => lineFrame(build(planOf([shot([stand('Alex', 'left'), { do: 'label', text: 'Alex', on: 'Alex', enter: 'pop', start: 'after' }, say(more.style === undefined ? 'Mia' : 'Alex', 'Hello.')])]), { ...real, ...more }), 0);
    expect(early({})).toBe(15);
    expect(early({ style: 'paper', captions: false })).toBe(15);
    expect(early({ style: 'soft' })).toBe(15);
    expect(name('with').layout.warnings.join()).toContain('The name “Alex” is not shown');
  });

  it('gives one full place in every frame, the same result twice, and 40 shots in time (7)', () => {
    const b = build(EVERYTHING, real);
    expect(b.doc).toEqual(build(EVERYTHING, real).doc);
    for (let f = 0; f < b.total; f++) expect(b.at(f).filter((i) => b.doc.entities.layers[i.layerId]!.kind === 'background')).toHaveLength(1);
    const many = planOf(Array.from({ length: 40 }, (_, i) => shot([stand('Alex', 'left'), stand('Mia', 'right'), say(i % 2 ? 'Alex' : 'Mia', LONG), { do: 'pose', who: 'Alex', name: 'alex-jump', start: 'after' }])));
    const doc = project(many, 6);
    const t0 = performance.now();
    const r = layOutPlan(doc, inputOf(many, real));
    if (!r.ok) throw new Error(r.reason);
    let n = 0;
    const built = produce(doc, buildPlan(r.layout, () => `x${++n}`));
    const ms = performance.now() - t0;
    expect(validateProject(built).ok).toBe(true);
    expect(ms).toBeLessThan(2000);
    const size = JSON.stringify(built).length;
    expect(size).toBeLessThan(PLAN_LOOK.projectBytes);
    console.info(`40 shots in Paper puppet: ${Math.round(ms)} ms, ${Math.round(size / 1024)} KB`);
  });
});
