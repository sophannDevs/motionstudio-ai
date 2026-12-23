// DEV-212 (CHAR-12): Wave, Point and Talk as ordinary keys, and the mouth set they talk with. Where an arm goes is
// checked with the same rig matrices that draw it, not by reading the rotation numbers back.
import { produce } from 'immer';
import { describe, expect, it } from 'vitest';
import { GESTURE_RULES, addMouthSet, addSampleCast, applyGesture, armParts, forearmParts, gesturePlan, gestureProblem, mouthSetProblem, mouthSets, suggestArm, type Gesture } from '../../src/shared/commands';
import { apply, partPose, rigMatrices } from '../../src/shared/evaluator';
import { SAMPLE_FILES, validateProject, type Asset, type ProjectDocument } from '../../src/shared/schema';
import { frameToTick, tickToFrame } from '../../src/shared/time';
import { keyDoc } from '../support/keyDoc';
import { PART_IMAGES, addCharacterLayer, cutoutCharacter, type Character, type PartImageName } from '../support/rig';

const NOW = '2026-12-23T09:00:00.000Z';
const image = (id: string, width: number, height: number): Asset => ({ id, kind: 'image', name: id, storage: 'copied', path: `assets/images/${id}.png`, sizeBytes: 10, sha256: 'a'.repeat(64), mime: 'image/png', image: { width, height, hasAlpha: true }, origin: { kind: 'import' }, importedAt: NOW });
const ids = (prefix = 'k') => {
  let n = 0;
  return () => `${prefix}${++n}`;
};
const ARM = 'ch_arm';
const HAND = 'ch_hand';
const ROT = `part.${ARM}.rotation`;
const LAYER = 'L_ch';
const second = frameToTick(30, 30);

/** The five-part rig of the fixtures: the arm hangs on the screen's right, the hand under it. */
function project(change: (c: Character) => void = () => {}, keys: ProjectDocument['entities']['layers'][string]['anim'] = {}): ProjectDocument {
  return produce(keyDoc({}), (d) => {
    const names = Object.keys(PART_IMAGES) as PartImageName[];
    for (const n of names) d.entities.assets[n] = image(n, PART_IMAGES[n].w, PART_IMAGES[n].h) as never;
    const c = cutoutCharacter('ch', 'Kim', Object.fromEntries(names.map((n) => [n, n])) as Record<PartImageName, string>);
    delete c.rig!.parts[ARM]!.rotationLimits;
    change(c);
    addCharacterLayer(d as ProjectDocument, c, { x: 100, y: 100 }, keys);
  });
}
const wave = (o: Partial<Gesture> = {}): Gesture => ({ layerId: LAYER, kind: 'wave', start: 0, armId: ARM, ...o });
const run = (doc: ProjectDocument, g: Gesture, prefix?: string) => produce(doc, applyGesture(g, ids(prefix)));
const keysOf = (doc: ProjectDocument, path = ROT) => doc.entities.layers[LAYER]!.anim[path]!.keys;
const without = (doc: ProjectDocument) => Object.fromEntries(Object.entries(doc.entities.layers[LAYER]!.anim).map(([p, t]) => [p, t.keys.map(({ id: _id, ...k }) => k)]));

/** The part's end (the middle of its far edge) seen from its joint: how far out from the body and how far down. */
function points(doc: ProjectDocument, partId: string, tick: number): { out: number; down: number; angle: number } {
  const rig = doc.entities.characters.ch!.rig!;
  const layer = doc.entities.layers[LAYER]!;
  const m = rigMatrices(rig, layer, tick).get(partId)!;
  const part = rig.parts[partId]!;
  const size = doc.entities.assets[part.assetId!]!.image!;
  const joint = apply(m, part.pivot.x, part.pivot.y);
  const end = apply(m, size.width / 2, size.height);
  const middle = 0; // the torso's pivot is the rig's origin
  const side = apply(rigMatrices(rig, undefined, 0).get(ARM)!, rig.parts[ARM]!.pivot.x, rig.parts[ARM]!.pivot.y).x > middle ? 1 : -1;
  const out = (end.x - joint.x) * side;
  const down = end.y - joint.y;
  return { out, down, angle: (Math.atan2(out, down) * 180) / Math.PI };
}
const UP = frameToTick(12, 30); // 0.4 s

describe('wave (CHAR-12 AC1, AC3)', () => {
  it('raises a one-piece arm away from the body, swings it and returns, as ordinary keys', () => {
    const doc = run(project(), wave({ repeats: 2 }));
    expect(points(doc, ARM, UP).angle).toBeCloseTo(GESTURE_RULES.waveArm, 4);
    expect(points(doc, ARM, UP).out).toBeGreaterThan(0);
    const keys = keysOf(doc);
    expect(keys.map((k) => tickToFrame(k.t, 30))).toEqual([0, 12, 17, 26, 34, 44, 48, 60]);
    expect([keys[0]!.value, keys.at(-1)!.value]).toEqual([0, 0]);
    // The swing is ±25° about the raised position, further up first.
    expect(points(doc, ARM, keys[2]!.t).angle).toBeCloseTo(GESTURE_RULES.waveArm + GESTURE_RULES.waveSwing, 4);
    expect(points(doc, ARM, keys[3]!.t).angle).toBeCloseTo(GESTURE_RULES.waveArm - GESTURE_RULES.waveSwing, 4);
    expect(validateProject(doc)).toMatchObject({ ok: true });
  });

  it('holds the upper arm level and swings the forearm above it', () => {
    const doc = run(project(), wave({ forearmId: HAND, repeats: 1 }));
    const fore = `part.${HAND}.rotation`;
    expect(points(doc, ARM, UP).angle).toBeCloseTo(GESTURE_RULES.waveUpper, 4);
    expect(points(doc, HAND, UP).angle).toBeCloseTo(GESTURE_RULES.waveFore, 4);
    const swing = keysOf(doc, fore).map((k) => (points(doc, HAND, k.t).angle + 360) % 360);
    expect(Math.max(...swing)).toBeCloseTo(GESTURE_RULES.waveFore + GESTURE_RULES.waveSwing, 4);
    // The upper arm does not move during the swing.
    expect(keysOf(doc).map((k) => k.value)).toEqual([0, -90, -90, 0]);
    expect([keysOf(doc, fore)[0]!.value, keysOf(doc, fore).at(-1)!.value]).toEqual([0, 0]);
  });

  it.each([
    ['on the screen’s left', (c: Character) => void (c.rig!.parts[ARM]!.rest.x = 10)],
    ['under a mirrored body', (c: Character) => void (c.rig!.parts.ch_torso!.rest.scaleX = -1)],
  ])('raises outward %s too', (_name, change) => {
    const doc = run(project(change), wave());
    const p = points(doc, ARM, UP);
    expect(p.out).toBeGreaterThan(0);
    expect(p.angle).toBeCloseTo(GESTURE_RULES.waveArm, 4);
  });

  it('turns an arm drawn already level only as far as it still needs', () => {
    // The part's end is at its own left, which for this arm is straight out from the body.
    const doc = run(project(), wave({ centres: { [ARM]: { x: 160, y: 0 } } }));
    expect(keysOf(doc)[1]!.value).toBeCloseTo(-(GESTURE_RULES.waveArm - 90), 4);
  });

  it('raises across the body when the guess is turned round', () => {
    expect(points(run(project(), wave({ inward: true })), ARM, UP).out).toBeLessThan(0);
  });

  it('reads no direction from a part that turns about its own centre', () => {
    // The joint is where the centre of the part is, give or take the reading.
    const doc = run(project((c) => void (c.rig!.parts[ARM]!.pivot = { x: 20, y: 70 })), wave({ centres: { [ARM]: { x: 21, y: 69 } } }));
    expect(keysOf(doc)[1]!.value).toBeCloseTo(-GESTURE_RULES.waveArm, 4);
  });

  it('starts from where the arm is, and keeps keys outside its range', () => {
    const before = project(() => {}, { [ROT]: { keys: [{ id: 'a', t: 0, value: 10, ease: 'linear' }, { id: 'z', t: 9 * second, value: -5, ease: 'linear' }] } });
    const doc = run(before, wave({ start: second }));
    const keys = keysOf(doc);
    expect(keys.map((k) => k.id).filter((id) => id === 'a' || id === 'z')).toEqual(['a', 'z']);
    const here = partPose(doc.entities.characters.ch!.rig!.parts[ARM]!, before.entities.layers[LAYER]!, second).rotation;
    expect(partPose(doc.entities.characters.ch!.rig!.parts[ARM]!, doc.entities.layers[LAYER]!, second).rotation).toBeCloseTo(here, 3);
  });

  const offsetAt = (doc: ProjectDocument, tick: number) => partPose(doc.entities.characters.ch!.rig!.parts[ARM]!, doc.entities.layers[LAYER]!, tick).rotation;
  const keyed = (...keys: [second: number, value: number][]) => project(() => {}, { [ROT]: { keys: keys.map(([s, value], i) => ({ id: `p${i}`, t: s * second, value, ease: 'linear' as const })) } });

  it.each([
    ['only a later key', keyed([0, 0], [5, 90]), 0],
    ['one pose key, at the playhead', keyed([1, 35]), second],
  ])('starts and ends at the pose shown at the playhead, with %s', (_name, before, start) => {
    const here = offsetAt(before, start);
    const doc = run(before, wave({ start }));
    const keys = keysOf(doc).filter((k) => k.t >= start && k.t <= start + 3 * second);
    expect([keys[0]!.value, keys.at(-1)!.value]).toEqual([here, here]);
  });

  it('keeps the start pose when applied again with fewer swings', () => {
    const doc = run(run(project(), wave({ repeats: 3 })), wave({ repeats: 1 }), 'again-');
    expect([keysOf(doc)[0]!.value, keysOf(doc).find((k) => tickToFrame(k.t, 30) === 42)!.value]).toEqual([0, 0]);
  });

  it('gives the same keys when applied again at the same place (AC4)', () => {
    const start = project(() => {}, { [ROT]: { keys: [{ id: 'a', t: 0, value: 30, ease: 'linear' }, { id: 'z', t: 9 * second, value: -5, ease: 'linear' }] } });
    const once = run(start, wave({ start: second, forearmId: HAND }));
    const twice = run(once, wave({ start: second, forearmId: HAND }), 'again-');
    expect(without(twice)).toEqual(without(once));
    expect(keysOf(twice).length).toBe(keysOf(once).length);
  });
});

describe('rotation limits (CHAR-12 AC2)', () => {
  const limited = (min: number, max: number) => project((c) => void (c.rig!.parts[ARM]!.rotationLimits = { min, max }));

  it('moves the whole swing inside the limits, keeps its size and names the part', () => {
    const doc = limited(-90, 120);
    const g = wave();
    expect(gesturePlan(doc, g).held).toEqual(['arm']);
    const values = keysOf(run(doc, g)).map((k) => k.value as number);
    expect(Math.min(...values)).toBe(-90);
    expect(values.slice(2, 4)).toEqual([-90, -40]);
  });

  it('makes the swing smaller only when the limits are narrower than it', () => {
    const values = keysOf(run(limited(-30, 10), wave())).map((k) => k.value as number);
    expect([Math.min(...values), Math.max(...values)]).toEqual([-30, 10]);
  });

  it('says nothing when nothing is held', () => {
    expect(gesturePlan(project(), wave()).held).toEqual([]);
  });
});

describe('point', () => {
  it('raises the arm level and holds, the forearm in line with it', () => {
    const bent = project(() => {}, { [`part.${HAND}.rotation`]: { keys: [{ id: 'h', t: 0, value: 40, ease: 'linear' }] } });
    const doc = run(bent, { ...wave({ forearmId: HAND }), kind: 'point' });
    expect(keysOf(doc).map((k) => [tickToFrame(k.t, 30), k.value])).toEqual([
      [0, 0],
      [12, -90],
    ]);
    expect(points(doc, ARM, 5 * second).angle).toBeCloseTo(90, 4);
    expect(points(doc, HAND, 5 * second).angle).toBeCloseTo(90, 4);
  });
});

describe('talk', () => {
  const talk: Gesture = { layerId: LAYER, kind: 'talk', start: second, seconds: 1 };

  it('opens and shuts by turns every 4 frames and ends shut', () => {
    const doc = run(project(), talk);
    const keys = keysOf(doc, 'swap.ch_mouths');
    expect(keys.map((k) => tickToFrame(k.t, 30))).toEqual([30, 34, 38, 42, 46, 50, 54, 58, 60]);
    expect(keys.map((k) => k.value).slice(0, 3)).toEqual(['ch_AI', 'ch_rest', 'ch_AI']);
    expect(keys.at(-1)!.value).toBe('ch_rest');
    expect(new Set(keys.map((k) => k.ease))).toEqual(new Set(['hold']));
  });

  it('replaces keys in its range only', () => {
    const before = project(() => {}, { 'swap.ch_mouths': { keys: [{ id: 'early', t: 0, value: 'ch_rest', ease: 'hold' }, { id: 'in', t: second + 3, value: 'ch_AI', ease: 'hold' }, { id: 'late', t: 4 * second, value: 'ch_AI', ease: 'hold' }] } });
    const kept = keysOf(run(before, talk), 'swap.ch_mouths').map((k) => k.id);
    expect(kept).toContain('early');
    expect(kept).toContain('late');
    expect(kept).not.toContain('in');
  });
});

describe('what cannot be done', () => {
  it.each([
    ['a locked layer', produce(project(), (d) => void (d.entities.layers[LAYER]!.locked = true)), wave(), /locked/],
    ['no arm', project(), wave({ armId: 'ch_torso' }), /Choose the arm/],
    ['a forearm from somewhere else', project(), wave({ forearmId: 'ch_head' }), /does not hang/],
    ['talk without a mouth set', project((c) => void (c.rig!.parts.ch_mouth!.swapSetId = undefined)), { layerId: LAYER, kind: 'talk', start: 0 } as Gesture, /mouth set/],
  ])('refuses %s and changes nothing', (_name, doc, g, reason) => {
    expect(gestureProblem(doc, g)).toMatch(reason);
    expect(run(doc, g)).toBe(doc);
    expect(gesturePlan(doc, g).tracks.size).toBe(0);
  });

  it('offers only parts that hang from the arm as its forearm, and suggests by name', () => {
    const rig = project().entities.characters.ch!.rig!;
    expect(armParts(rig)).toEqual([ARM, HAND, 'ch_head']);
    expect(forearmParts(rig, ARM)).toEqual([HAND]);
    const sample = produce(keyDoc({}), addSampleCast(SAMPLE_FILES.map((f) => image(f, 100, 100)).map((a) => ({ ...a, name: a.id })), ids('s')));
    const alex = Object.values(sample.entities.characters)[0]!.rig!;
    expect(alex.parts[suggestArm(alex).armId]!.name).toBe('Right arm');
    expect(suggestArm(alex).forearmId).toBe('');
  });
});

describe('a mouth set from the drawing', () => {
  const plain = () => project((c) => {
    const mouth = c.rig!.parts.ch_mouth!;
    delete mouth.swapSetId;
    mouth.assetId = 'mouthRest';
    c.rig!.swapSets = {};
  });
  const input = (open: Asset) => ({ characterId: 'ch', partId: 'ch_mouth', open, ids: { set: 'set1', rest: 'v-rest', open: 'v-open' } });

  it('makes the mouth part show a rest and an open shape that script staging can use (AC5)', () => {
    const doc = produce(plain(), addMouthSet(input(image('open', 60, 20))));
    const c = doc.entities.characters.ch!;
    expect(mouthSets(c)).toEqual([{ setId: 'set1', restId: 'v-rest', openId: 'v-open' }]);
    expect(c.rig!.parts.ch_mouth).toMatchObject({ swapSetId: 'set1' });
    expect(c.rig!.parts.ch_mouth!.assetId).toBeUndefined();
    expect(c.rig!.swapSets.set1).toMatchObject({ slot: 'mouth', defaultVariantId: 'v-rest' });
    expect(validateProject(doc)).toMatchObject({ ok: true });
  });

  it('refuses a shape of another size, a second mouth set and a part that shows a set', () => {
    expect(mouthSetProblem(plain(), input(image('open', 61, 20)))).toMatch(/same size/);
    const made = produce(plain(), addMouthSet(input(image('open', 60, 20))));
    expect(mouthSetProblem(made, input(image('again', 60, 20)))).toMatch(/set of images/);
    expect(mouthSetProblem(made, { ...input(image('again', 60, 20)), partId: 'ch_head' })).toMatch(/already has a mouth set/);
    expect(produce(made, addMouthSet(input(image('again', 60, 20))))).toBe(made);
  });
});
