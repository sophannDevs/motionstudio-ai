// Curve shapes (ANIM-09, DEV-184). Back is a named custom curve; bounce and elastic are baked into ordinary keys.
// Every written project must pass the project rules, undo must give back an equal document, and the bakes are
// measured against the textbook curves at 100 points (the numbers are in the DEV-184 record).
import { describe, expect, it } from 'vitest';
import { applyPatches, enablePatches, produceWithPatches } from 'immer';
import { NEW_PROJECT_DEFAULTS, TIMEBASE, newProjectDocument, validateProject, type ProjectDocument } from '../../src/shared/schema';
import { easeFraction, interpolate } from '../../src/shared/evaluator';
import {
  EASE_SHAPES,
  MAX_BAKE_KEYS,
  MAX_BAKE_TOTAL,
  MIN_BAKE_FRAMES,
  bakeEase,
  bakePlan,
  bounceAt,
  elasticAt,
  shapeById,
  shapeEase,
  shapeOf,
  skipText,
  type BakeKind,
  type KeyRef,
} from '../../src/shared/commands';
import { setKeyEase } from '../../src/shared/commands';
import { PART_IMAGES, addCharacterLayer, cutoutCharacter, type PartImageName } from '../support/rig';

enablePatches();

const FPS = 30;
const FRAME = TIMEBASE / FPS;
type Anim = ProjectDocument['entities']['layers'][string]['anim'];
const k = (id: string, frame: number, value: number | string, ease: 'linear' | 'hold' | { bezier: [number, number, number, number] } = 'linear') => ({ id, t: frame * FRAME, value, ease });

let n = 0;
const newId = () => `n${++n}`;
const valid = (d: ProjectDocument) => {
  const r = validateProject(d);
  expect(r.ok ? [] : r.problems).toEqual([]);
};

function project(layers: Record<string, Anim> = {}): ProjectDocument {
  const doc = newProjectDocument({ ids: { project: 'p', scene: 's1', camera: 'cam' }, name: 'T', settings: NEW_PROJECT_DEFAULTS.settings, now: '2026-12-20T09:00:00.000Z', appVersion: '0.1.0' });
  doc.entities.assets.ob = {
    id: 'ob',
    kind: 'image',
    name: 'ob.png',
    storage: 'copied',
    path: 'assets/images/ob.png',
    sizeBytes: 100,
    sha256: 'a'.repeat(64),
    mime: 'image/png',
    image: { width: 100, height: 100, hasAlpha: false },
    origin: { kind: 'import' },
    importedAt: '2026-12-20T09:00:00.000Z',
  };
  for (const [id, anim] of Object.entries(layers)) {
    doc.entities.layers[id] = { id, name: id, kind: 'object', assetId: 'ob', visible: true, locked: false, base: { x: 100, y: 100 }, anim, blendMode: 'normal' };
    doc.order.visualRoot.push(id);
    doc.entities.clips[`C${id}`] = { id: `C${id}`, layerId: id, start: 0, duration: 10 * TIMEBASE };
  }
  return doc;
}

/** Two keys on x: 0 at frame 0 and 100 at frame `frames`. */
const seg = (frames: number, from = 0, to = 100, prop = 'x', id = ''): Anim => ({ [prop]: { keys: [k(`a${id}`, 0, from), k(`b${id}`, frames, to)] } });
const ref = (layerId = 'L', prop = 'x', keyId = 'a'): KeyRef => ({ layerId, prop, keyId });

/** Applies the bake, returns the document and the patches for undo. */
function bake(doc: ProjectDocument, refs: KeyRef[], kind: BakeKind) {
  return produceWithPatches(doc, bakeEase(refs, kind, newId));
}

/** The largest difference between the baked keys and the textbook curve (scaled to the value change), at 100 points. */
function maxError(frames: number, kind: BakeKind): number {
  const doc = project({ L: seg(frames) });
  const [next] = bake(doc, [ref()], kind);
  const keys = next.entities.layers.L!.anim.x!.keys;
  let worst = 0;
  for (let i = 0; i <= 100; i++) {
    const u = i / 100;
    const got = interpolate(keys, Math.round(u * frames * FRAME))! / 100;
    const want = kind === 'bounce' ? bounceAt(u) : elasticAt(u);
    worst = Math.max(worst, Math.abs(got - want));
  }
  return worst;
}

describe('Back shapes (ANIM-09 AC1)', () => {
  it('are custom curves inside the limits (x 0 to 1, y −0.5 to 1.5) that the project accepts', () => {
    expect(EASE_SHAPES.map((s) => s.id)).toEqual(['backIn', 'backOut', 'backInOut']);
    for (const s of EASE_SHAPES) {
      const [x1, y1, x2, y2] = s.bezier;
      for (const x of [x1, x2]) expect(x >= 0 && x <= 1).toBe(true);
      for (const y of [y1, y2]) expect(y >= -0.5 && y <= 1.5).toBe(true);
    }
    const doc = project({ L: seg(30) });
    for (const s of EASE_SHAPES) {
      const next = produceWithPatches(doc, setKeyEase([ref()], shapeEase(s)))[0];
      valid(next);
      expect(next.entities.layers.L!.anim.x!.keys[0]!.ease).toEqual({ bezier: [...s.bezier] });
    }
  });

  it('overshoot: Back out passes its end by 5 to 10 %, Back in dips below its start, in-out does both', () => {
    let hi = 0;
    let lo = 0;
    for (const s of EASE_SHAPES) {
      let max = -Infinity;
      let min = Infinity;
      for (let i = 0; i <= 1000; i++) {
        const f = easeFraction({ bezier: [...s.bezier] }, i / 1000);
        max = Math.max(max, f);
        min = Math.min(min, f);
      }
      if (s.id === 'backOut') {
        hi = max;
        expect(min).toBeGreaterThanOrEqual(-1e-9);
      }
      if (s.id === 'backIn') {
        lo = min;
        expect(max).toBeLessThanOrEqual(1 + 1e-9);
      }
      if (s.id === 'backInOut') {
        expect(max).toBeGreaterThan(1.01);
        expect(min).toBeLessThan(-0.01);
      }
    }
    expect(hi).toBeGreaterThan(1.05);
    expect(hi).toBeLessThan(1.1);
    expect(lo).toBeLessThan(-0.01);
  });

  it('shapeOf names a curve only on an exact match; a moved handle is an ordinary custom curve', () => {
    for (const s of EASE_SHAPES) expect(shapeOf(shapeEase(s))?.id).toBe(s.id);
    expect(shapeOf({ bezier: [0.34, 1.5, 0.64, 0.99] })).toBeUndefined();
    expect(shapeOf('inOut')).toBeUndefined();
    expect(shapeOf('hold')).toBeUndefined();
    expect(shapeById('nope')).toBeUndefined();
  });
});

describe('the textbook curves', () => {
  it('bounce runs from 0 to 1, touches 1 at each contact, and its lowest rebound is 0.75', () => {
    expect(bounceAt(0)).toBe(0);
    expect(bounceAt(1)).toBe(1);
    for (const c of [1 / 2.75, 2 / 2.75, 2.5 / 2.75]) expect(bounceAt(c)).toBeCloseTo(1, 12);
    expect(bounceAt(1.5 / 2.75)).toBeCloseTo(0.75, 12);
  });

  it('elastic starts at 0, overshoots, and settles on 1', () => {
    expect(elasticAt(0)).toBe(0);
    expect(elasticAt(1)).toBe(1);
    let max = 0;
    for (let i = 0; i <= 1000; i++) max = Math.max(max, elasticAt(i / 1000));
    expect(max).toBeGreaterThan(1.3);
    expect(Math.abs(elasticAt(0.99) - 1)).toBeLessThan(0.01);
  });
});

describe('bake bounce (ANIM-09 AC2, AC4)', () => {
  it('on a 22-frame segment, where every contact lands on a frame, it matches the textbook curve', () => {
    expect(maxError(22, 'bounce')).toBeLessThan(0.000001);
  });

  it('writes the six contact and rebound keys of the full bounce, in time order, strictly between the two keys', () => {
    const doc = project({ L: seg(22) });
    const [next] = bake(doc, [ref()], 'bounce');
    const keys = next.entities.layers.L!.anim.x!.keys;
    expect(keys.map((x) => x.t / FRAME)).toEqual([0, 8, 12, 16, 18, 20, 21, 22]);
    expect(keys.map((x) => Math.round((x.value as number) * 1e6) / 1e6)).toEqual([0, 100, 75, 100, 93.75, 100, 98.4375, 100]);
    valid(next);
  });

  it('keeps as many rebounds as the frames allow, never fewer keys than a contact, for every length from the minimum to 10 s', () => {
    for (let frames = MIN_BAKE_FRAMES; frames <= 300; frames++) {
      const doc = project({ L: seg(frames) });
      const plan = bakePlan(doc, [ref()], 'bounce');
      expect(plan.problem, `${frames} frames`).toBeNull();
      const times = plan.items[0]!.keys.map((x) => x.t);
      expect(times.length).toBeGreaterThanOrEqual(1);
      expect(times.length).toBeLessThanOrEqual(MAX_BAKE_KEYS);
      for (let i = 0; i < times.length; i++) {
        expect(times[i]! % FRAME).toBe(0);
        expect(times[i]!).toBeGreaterThan(i === 0 ? 0 : times[i - 1]!);
        expect(times[i]!).toBeLessThan(frames * FRAME);
      }
    }
  });

  it('measured against the textbook curve on other lengths (the largest difference, as a fraction of the value change)', () => {
    // Measured 2026-12-20 at 30 fps: 12 and 15 frames 0.157, 20 frames 0.074, 30 to 120 frames
    // 0.016, 44 frames 3e-16, 300 frames 0.0016. Keys sit on the frame grid, so a contact that falls between two
    // frames moves by up to half a frame. The bounds below are those numbers plus a small margin.
    const bound: Record<number, number> = { 12: 0.16, 15: 0.16, 20: 0.08, 30: 0.017, 44: 1e-9, 60: 0.017, 90: 0.017, 120: 0.017, 300: 0.002 };
    for (const [frames, max] of Object.entries(bound)) expect(maxError(Number(frames), 'bounce'), `${frames} frames`).toBeLessThan(max);
  });
});

describe('bake elastic (ANIM-09 AC2, AC4)', () => {
  it('writes keys at the damped sine’s extremes and stays within MAX_BAKE_KEYS', () => {
    for (const frames of [12, 30, 60, 300]) {
      const plan = bakePlan(project({ L: seg(frames) }), [ref()], 'elastic');
      expect(plan.problem, `${frames} frames`).toBeNull();
      expect(plan.items[0]!.keys.length).toBeLessThanOrEqual(MAX_BAKE_KEYS);
      expect(plan.items[0]!.keys.length).toBeGreaterThanOrEqual(3);
    }
  });

  it('measured against the textbook curve (the largest difference, as a fraction of the value change)', () => {
    // Measured 2026-12-20 at 30 fps: 12 frames 0.110, 20 frames 0.127, 30 frames 0.105, 60 frames 0.098,
    // 120 frames 0.0055 (the crossings fall on frames), 300 frames 0.021. The error is mostly frame snapping of a
    // steep crossing. The bounds are those numbers plus a small margin.
    const bound: Record<number, number> = { 12: 0.115, 20: 0.13, 30: 0.11, 60: 0.1, 120: 0.006, 300: 0.022 };
    for (const [frames, max] of Object.entries(bound)) expect(maxError(Number(frames), 'elastic'), `${frames} frames`).toBeLessThan(max);
  });

  it('holds values at the property’s limit: opacity 0 to 1 never leaves 0..1, and the plan says a value was held', () => {
    const doc = project({ L: seg(60, 0, 1, 'opacity') });
    const plan = bakePlan(doc, [ref('L', 'opacity')], 'elastic');
    expect(plan.limited).toBe(true);
    for (const x of plan.items[0]!.keys) {
      expect(x.value).toBeGreaterThanOrEqual(0);
      expect(x.value).toBeLessThanOrEqual(1);
    }
    expect(bakePlan(project({ L: seg(60) }), [ref()], 'elastic').limited).toBe(false);
  });
});

describe('what a bake writes and refuses (ANIM-09 AC2, AC3)', () => {
  it('adds keys between the key and its next, keeps every other key, and sets only the first key’s ease', () => {
    const anim: Anim = { x: { keys: [k('p', 0, 5), k('a', 10, 0), k('b', 60, 100), k('z', 80, 20)] } };
    const doc = project({ L: anim });
    const [next] = bake(doc, [ref()], 'bounce');
    const keys = next.entities.layers.L!.anim.x!.keys;
    for (const id of ['p', 'a', 'b', 'z']) expect(keys.find((x) => x.id === id)).toBeDefined();
    expect(keys.find((x) => x.id === 'p')!.ease).toBe('linear');
    expect(keys.find((x) => x.id === 'b')!.value).toBe(100);
    expect(keys.find((x) => x.id === 'z')!.t).toBe(80 * FRAME);
    expect(keys.filter((x) => x.t > 10 * FRAME && x.t < 60 * FRAME).length).toBeGreaterThanOrEqual(3);
    expect(typeof keys.find((x) => x.id === 'a')!.ease).toBe('object');
    expect(keys.every((x, i) => i === 0 || keys[i - 1]!.t < x.t)).toBe(true);
    valid(next);
  });

  it('skips a key with no later key, a Hold, a segment under the minimum, and two equal values, and counts each', () => {
    const doc = project({
      L: {
        x: { keys: [k('a', 0, 0), k('b', MIN_BAKE_FRAMES - 1, 100)] },
        y: { keys: [k('c', 0, 0, 'hold'), k('d', 60, 100)] },
        scaleX: { keys: [k('e', 0, 1), k('f', 60, 1)] },
        scaleY: { keys: [k('g', 0, 1)] },
      },
    });
    const plan = bakePlan(doc, [ref('L', 'x', 'a'), ref('L', 'y', 'c'), ref('L', 'scaleX', 'e'), ref('L', 'scaleY', 'g')], 'bounce');
    expect(plan.items).toEqual([]);
    expect(plan.skipped).toEqual({ noNext: 1, hold: 1, short: 1, flat: 1, other: 0 });
    expect(plan.problem).toBe('Nothing to bake: 1 has no later keyframe, 1 is a Hold, 1 is shorter than 12 frames, 1 has the same value as the next key.');
  });

  it('bakes the keys that can be and counts the rest', () => {
    const doc = project({ L: { x: { keys: [k('a', 0, 0), k('b', 60, 100)] }, y: { keys: [k('c', 0, 0), k('d', 5, 100)] } } });
    const plan = bakePlan(doc, [ref('L', 'x', 'a'), ref('L', 'y', 'c')], 'bounce');
    expect(plan.problem).toBeNull();
    expect(plan.items.length).toBe(1);
    expect(plan.skipped.short).toBe(1);
    expect(skipText(plan.skipped)).toBe('1 is shorter than 12 frames');
  });

  it('works whatever the eases are, and never bakes a swap key', () => {
    const doc = project({ L: { x: { keys: [k('a', 0, 0, { bezier: [0.1, 0.2, 0.3, 0.4] }), k('b', 60, 100)] }, y: { keys: [k('c', 0, 0), k('d', 60, 100)] }, 'swap.mouth': { keys: [k('s', 0, 'open', 'hold'), k('t', 60, 'shut', 'hold')] } } });
    const plan = bakePlan(doc, [ref('L', 'x', 'a'), ref('L', 'y', 'c'), ref('L', 'swap.mouth', 's')], 'elastic');
    expect(plan.items.length).toBe(2);
    expect(plan.skipped).toEqual({ noNext: 0, hold: 0, short: 0, flat: 0, other: 0 });
  });

  it('refuses a locked layer and writes nothing', () => {
    const doc = project({ L: seg(60) });
    doc.entities.layers.L!.locked = true;
    const plan = bakePlan(doc, [ref()], 'bounce');
    expect(plan.problem).toBe('“L” is locked.');
    const [next, patches] = bake(doc, [ref()], 'bounce');
    expect(patches).toEqual([]);
    expect(next).toBe(doc);
  });

  it('counts a key that is already gone as nothing, and a part track the rig lacks as other', () => {
    const doc = project({ L: { ...seg(60), 'part.nope.rotation': { keys: [k('p1', 0, 0), k('p2', 60, 40)] } } });
    expect(bakePlan(doc, [ref('L', 'x', 'missing')], 'bounce').problem).toBe('No keyframe here can be baked.');
    const plan = bakePlan(doc, [ref('L', 'part.nope.rotation', 'p1')], 'bounce');
    expect(plan.skipped.other).toBe(1);
  });

  it('refuses a bake that would write more than MAX_BAKE_TOTAL keys', () => {
    const layers: Record<string, Anim> = {};
    const refs: KeyRef[] = [];
    for (let i = 0; i < 100; i++) {
      layers[`L${i}`] = seg(60, 0, 100, 'x', `${i}`);
      refs.push(ref(`L${i}`, 'x', `a${i}`));
    }
    const doc = project(layers);
    const plan = bakePlan(doc, refs, 'bounce');
    expect(plan.added).toBeGreaterThan(MAX_BAKE_TOTAL);
    expect(plan.problem).toMatch(/at most 500/);
    expect(bake(doc, refs, 'bounce')[1]).toEqual([]);
  });
});

describe('undo, redo and the saved file (ANIM-09 AC2, AC5)', () => {
  it('undo gives back an equal document, redo gives the same result, and only ordinary keys are saved', () => {
    for (const kind of ['bounce', 'elastic'] as BakeKind[]) {
      const doc = project({ L: { x: { keys: [k('a', 0, 0), k('m', 20, 50), k('b', 60, 100)] } } });
      const [next, patches, inverse] = bake(doc, [ref()], kind);
      expect(next).not.toEqual(doc);
      expect(applyPatches(next, inverse)).toEqual(doc);
      expect(applyPatches(doc, patches)).toEqual(next);
      valid(next);
      // Keys hold id, t, value, ease and nothing else.
      for (const x of next.entities.layers.L!.anim.x!.keys) expect(Object.keys(x).sort()).toEqual(['ease', 'id', 't', 'value']);
    }
  });

  it('is deterministic: the same bake twice gives the same keys', () => {
    const doc = project({ L: seg(47) });
    const strip = (d: ProjectDocument) => d.entities.layers.L!.anim.x!.keys.map(({ t, value, ease }) => ({ t, value, ease }));
    expect(strip(bake(doc, [ref()], 'elastic')[0])).toEqual(strip(bake(doc, [ref()], 'elastic')[0]));
  });
});

describe('more cases (QA and security review, DEV-184)', () => {
  it('elastic fits every length from the minimum to 300 frames, with keys on the grid, in order, within the cap, and a valid project', () => {
    for (let frames = MIN_BAKE_FRAMES; frames <= 300; frames++) {
      const doc = project({ L: seg(frames) });
      const plan = bakePlan(doc, [ref()], 'elastic');
      expect(plan.problem, `${frames} frames`).toBeNull();
      const times = plan.items[0]!.keys.map((p) => p.t);
      expect(times.length).toBeLessThanOrEqual(MAX_BAKE_KEYS);
      times.forEach((time, i) => {
        expect(time % FRAME).toBe(0);
        expect(time).toBeGreaterThan(i === 0 ? 0 : times[i - 1]!);
        expect(time).toBeLessThan(frames * FRAME);
      });
      if (frames % 17 === 0) valid(bake(doc, [ref()], 'elastic')[0]);
    }
  });

  it('the bounce prefix: 22 frames get the full six keys, 12 frames get fewer', () => {
    expect(bakePlan(project({ L: seg(22) }), [ref()], 'bounce').items[0]!.keys.length).toBe(6);
    const short = bakePlan(project({ L: seg(12) }), [ref()], 'bounce').items[0]!.keys.length;
    expect(short).toBeGreaterThanOrEqual(1);
    expect(short).toBeLessThan(6);
  });

  it('a falling segment (100 to 0) bounces between its two values and matches the textbook curve on 44 frames', () => {
    const doc = project({ L: seg(44, 100, 0) });
    const [next] = bake(doc, [ref()], 'bounce');
    const keys = next.entities.layers.L!.anim.x!.keys;
    let worst = 0;
    for (let i = 0; i <= 100; i++) {
      const u = i / 100;
      const got = interpolate(keys, Math.round(u * 44 * FRAME))!;
      worst = Math.max(worst, Math.abs(got - (100 - 100 * bounceAt(u))));
      expect(got).toBeGreaterThanOrEqual(-1e-6);
      expect(got).toBeLessThanOrEqual(100 + 1e-6);
    }
    expect(worst).toBeLessThan(1e-6 * 100);
    valid(next);
  });

  it('a project at 24 fps bakes on its own grid', () => {
    const doc = project({ L: seg(30) });
    doc.settings = { ...doc.settings, fps: 24 };
    const f24 = TIMEBASE / 24;
    doc.entities.layers.L!.anim.x!.keys[1]!.t = 30 * f24;
    const plan = bakePlan(doc, [ref()], 'elastic');
    expect(plan.problem).toBeNull();
    for (const p of plan.items[0]!.keys) expect(p.t % f24).toBe(0);
    valid(bake(doc, [ref()], 'elastic')[0]);
  });

  it('keeps an elastic overshoot inside the schema’s number bound, so the project can still be saved', () => {
    const doc = project({ L: seg(60, -1e9, 1e9) });
    const plan = bakePlan(doc, [ref()], 'elastic');
    expect(plan.limited).toBe(true);
    for (const p of plan.items[0]!.keys) expect(Math.abs(p.value)).toBeLessThanOrEqual(1e9);
    valid(bake(doc, [ref()], 'elastic')[0]);
  });

  it('plans each key once per layer and track, even when two layers share a key id, and both neighbours of a key', () => {
    const a = project({ L1: seg(60), L2: seg(60) });
    const plan = bakePlan(a, [ref('L1'), ref('L2')], 'bounce');
    expect(plan.items.map((i) => i.layerId)).toEqual(['L1', 'L2']);
    const three = project({ L: { x: { keys: [k('a', 0, 0), k('b', 40, 100), k('c', 80, 0)] } } });
    const both = bakePlan(three, [ref('L', 'x', 'a'), ref('L', 'x', 'b')], 'bounce');
    expect(both.items.length).toBe(2);
    const [next] = bake(three, [ref('L', 'x', 'a'), ref('L', 'x', 'b')], 'bounce');
    const keys = next.entities.layers.L!.anim.x!.keys;
    expect(keys.every((x, i) => i === 0 || keys[i - 1]!.t < x.t)).toBe(true);
    valid(next);
  });

  it('keeps a camera’s roll inside ±15°, and says a value was held', () => {
    const doc = project();
    const cam = doc.entities.layers.cam!;
    expect(cam.kind).toBe('camera');
    cam.anim.rotation = { keys: [k('c1', 0, 0), k('c2', 60, 12)] };
    const plan = bakePlan(doc, [ref('cam', 'rotation', 'c1')], 'elastic');
    expect(plan.problem).toBeNull();
    expect(plan.limited).toBe(true);
    for (const p of plan.items[0]!.keys) expect(Math.abs(p.value)).toBeLessThanOrEqual(15);
  });

  it('keeps a part’s rotation inside its absolute limits when the rest pose is not zero', () => {
    const doc = project();
    const assets = {} as Record<PartImageName, string>;
    for (const [name, img] of Object.entries(PART_IMAGES)) {
      const id = `img_${name}`;
      assets[name as PartImageName] = id;
      doc.entities.assets[id] = { ...doc.entities.assets.ob!, id, name: `${name}.png`, path: `assets/images/${name}.png`, image: { width: img.w, height: img.h, hasAlpha: false } };
    }
    addCharacterLayer(doc, cutoutCharacter('alex', 'Alex', assets), { x: 600, y: 540 });
    const layer = doc.entities.layers.L_alex!;
    doc.entities.characters.alex!.rig!.parts.alex_arm!.rest.rotation = 30; // limits −90..120, so offsets stop at +90
    layer.anim['part.alex_arm.rotation'] = { keys: [k('r1', 0, 0), k('r2', 60, 80)] };
    const plan = bakePlan(doc, [ref('L_alex', 'part.alex_arm.rotation', 'r1')], 'elastic');
    expect(plan.problem).toBeNull();
    expect(plan.limited).toBe(true);
    for (const p of plan.items[0]!.keys) expect(p.value).toBeLessThanOrEqual(90 + 1e-9);
    valid(bake(doc, [ref('L_alex', 'part.alex_arm.rotation', 'r1')], 'elastic')[0]);
  });
});
