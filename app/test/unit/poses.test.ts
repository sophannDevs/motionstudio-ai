// Pose copy and paste (CHAR-09, DEV-185). A pose is every part's absolute value at a tick; pasting writes part keys through
// writePartProps. Every result must pass the project rules, undo must give back an equal document, and a pose carries only
// to parts with the same IDs. Values are hand-computed from the test rig (arm rest x 150, y 10, limits −90..120°).
import { describe, expect, it } from 'vitest';
import { applyPatches, enablePatches, produce, produceWithPatches } from 'immer';
import { NEW_PROJECT_DEFAULTS, TIMEBASE, newProjectDocument, validateProject, type ProjectDocument } from '../../src/shared/schema';
import { partPose } from '../../src/shared/evaluator';
import { MAX_POSE_KEYS, copyPose, copyPoseProblem, pastePose, posePlan, setProps, updatePart, writePartProps, writeProps, type PoseClip } from '../../src/shared/commands';
import { PART_IMAGES, addCharacterLayer, cutoutCharacter, type PartImageName } from '../support/rig';

enablePatches();

const SEC = TIMEBASE;
const k = (id: string, t: number, value: number) => ({ id, t, value, ease: 'linear' as const });
let n = 0;
const newId = () => `n${++n}`;
const valid = (d: ProjectDocument) => {
  const r = validateProject(d);
  expect(r.ok ? [] : r.problems).toEqual([]);
};

type Anim = ProjectDocument['entities']['layers'][string]['anim'];

/** Layers: L_alex (the source, with keys if given), L_alex2 (a twin of the same character), L_mia (another character), O (an image). */
function project(alexAnim: Anim = {}, twinAnim: Anim = {}): ProjectDocument {
  const doc = newProjectDocument({ ids: { project: 'p', scene: 's1', camera: 'cam' }, name: 'T', settings: NEW_PROJECT_DEFAULTS.settings, now: '2026-12-20T09:00:00.000Z', appVersion: '0.1.0' });
  const assets = {} as Record<PartImageName, string>;
  for (const [name, img] of Object.entries(PART_IMAGES)) {
    const id = `img_${name}`;
    assets[name as PartImageName] = id;
    doc.entities.assets[id] = {
      id,
      kind: 'image',
      name: `${name}.png`,
      storage: 'copied',
      path: `assets/images/${name}.png`,
      sizeBytes: 100,
      sha256: 'a'.repeat(64),
      mime: 'image/png',
      image: { width: img.w, height: img.h, hasAlpha: false },
      origin: { kind: 'import' },
      importedAt: '2026-12-20T09:00:00.000Z',
    };
  }
  doc.entities.assets.ob = { ...doc.entities.assets.img_torso!, id: 'ob', name: 'ob.png', path: 'assets/images/ob.png' };
  doc.entities.layers.O = { id: 'O', name: 'O', kind: 'object', assetId: 'ob', visible: true, locked: false, base: { x: 100, y: 100 }, anim: {}, blendMode: 'normal' };
  doc.order.visualRoot.push('O');
  doc.entities.clips.CO = { id: 'CO', layerId: 'O', start: 0, duration: 10 * SEC };
  addCharacterLayer(doc, cutoutCharacter('alex', 'Alex', assets), { x: 600, y: 540 }, alexAnim);
  addCharacterLayer(doc, cutoutCharacter('mia', 'Mia', assets), { x: 1300, y: 540 });
  const twin = structuredClone(doc.entities.layers.L_alex!);
  twin.id = 'L_alex2';
  twin.name = 'Alex 2';
  twin.anim = twinAnim;
  doc.entities.layers.L_alex2 = twin;
  doc.order.visualRoot.push('L_alex2');
  doc.entities.clips.C_alex2 = { id: 'C_alex2', layerId: 'L_alex2', start: 0, duration: 10 * SEC };
  return doc;
}

const PARTS = ['alex_arm', 'alex_hand', 'alex_torso', 'alex_head', 'alex_mouth'];
const poseOf = (doc: ProjectDocument, layerId: string, tick: number) => {
  const layer = doc.entities.layers[layerId]!;
  const rig = doc.entities.characters[layer.characterId!]!.rig!;
  return Object.fromEntries(PARTS.map((id) => [id, partPose(rig.parts[id]!, layer, tick)]));
};
const paste = (doc: ProjectDocument, ids: string[], pose: PoseClip, tick = SEC) => produceWithPatches(doc, pastePose(ids, pose, tick, newId));

/** A source layer with a raised arm (45°) and a moved head at 1 s. */
const raised = () =>
  project({
    'part.alex_arm.rotation': { keys: [k('r0', 0, 0), k('r1', SEC, 45)] },
    'part.alex_head.x': { keys: [k('h1', SEC, 12)] },
  });

describe('copy pose (CHAR-09 AC1)', () => {
  it('records every part in draw order with absolute values: the rest pose plus the keys at that tick', () => {
    const doc = raised();
    const pose = copyPose(doc, 'L_alex', SEC)!;
    expect(pose.layerName).toBe('Alex');
    expect(pose.parts.map((p) => p.partId)).toEqual(['alex_arm', 'alex_hand', 'alex_torso', 'alex_head', 'alex_mouth']);
    const arm = pose.parts[0]!.values;
    expect(arm).toEqual({ x: 150, y: 10, rotation: 45, scaleX: 1, scaleY: 1 });
    expect(pose.parts[3]!.values.x).toBe(12);
    expect(pose.parts[4]!.values).toEqual({ x: 60, y: 95, rotation: 0, scaleX: 1, scaleY: 1 });
  });

  it('reads an interpolated value between keys', () => {
    const pose = copyPose(raised(), 'L_alex', SEC / 2)!;
    expect(pose.parts[0]!.values.rotation).toBeCloseTo(22.5, 9);
  });

  it('does not change the document, and is null for a layer with no rig', () => {
    const doc = raised();
    const before = structuredClone(doc);
    copyPose(doc, 'L_alex', SEC);
    expect(doc).toEqual(before);
    expect(copyPose(doc, 'O', 0)).toBeNull();
    expect(copyPoseProblem(doc, 'O')).toBe('“O” has no cut-out parts to copy a pose from.');
    expect(copyPoseProblem(doc, 'missing')).toBe('Select a character layer to copy a pose from.');
    expect(copyPoseProblem(doc, null)).toBe('Select a character layer to copy a pose from.');
  });
});

describe('paste pose (CHAR-09 AC1, AC2, AC4, AC5)', () => {
  it('on another layer of the same character it gives the same pose at that tick, as ordinary keys, in one step', () => {
    const doc = raised();
    const pose = copyPose(doc, 'L_alex', SEC)!;
    const [next, patches, inverse] = paste(doc, ['L_alex2'], pose, 2 * SEC);
    const got = poseOf(next, 'L_alex2', 2 * SEC);
    const want = poseOf(doc, 'L_alex', SEC);
    for (const id of PARTS) expect(got[id]).toEqual(want[id]);
    valid(next);
    // Undo gives back an equal document; redo gives the same result.
    expect(applyPatches(next, inverse)).toEqual(doc);
    expect(applyPatches(doc, patches)).toEqual(next);
    // Only ordinary keys: id, t, value, ease.
    for (const track of Object.values(next.entities.layers.L_alex2!.anim)) for (const key of track.keys) expect(Object.keys(key).sort()).toEqual(['ease', 'id', 't', 'value']);
  });

  it('writes keys only for what is not at rest, so a pose with an arm and a head writes two parts', () => {
    const doc = raised();
    const plan = posePlan(doc, ['L_alex2'], copyPose(doc, 'L_alex', SEC)!);
    expect(plan.problem).toBeNull();
    expect(plan.parts).toBe(2);
    expect(plan.keys).toBe(2);
    expect(plan.items.map((i) => i.partId).sort()).toEqual(['alex_arm', 'alex_head']);
    expect(plan.layers).toBe(1);
  });

  it('a pose at rest pasted over a moved part returns it (a part with a track gets a key)', () => {
    const doc = project({}, { 'part.alex_arm.rotation': { keys: [k('t0', 0, 0), k('t1', SEC, 60)] } });
    const rest = copyPose(doc, 'L_alex', 0)!;
    const [next] = paste(doc, ['L_alex2'], rest, SEC);
    expect(poseOf(next, 'L_alex2', SEC).alex_arm!.rotation).toBe(0);
    valid(next);
  });

  it('a pose at rest on a layer with no part keys has nothing to paste', () => {
    const doc = project();
    const plan = posePlan(doc, ['L_alex2'], copyPose(doc, 'L_alex', 0)!);
    expect(plan.problem).toBe('The pose is the rest pose and the layer has no part keys, so there is nothing to paste.');
    expect(paste(doc, ['L_alex2'], copyPose(doc, 'L_alex', 0)!)[1]).toEqual([]);
  });

  it('a key already at that tick is updated, not duplicated', () => {
    const doc = project({ 'part.alex_arm.rotation': { keys: [k('r1', SEC, 45)] } }, { 'part.alex_arm.rotation': { keys: [k('x1', 2 * SEC, 10)] } });
    const [next] = paste(doc, ['L_alex2'], copyPose(doc, 'L_alex', SEC)!, 2 * SEC);
    const keys = next.entities.layers.L_alex2!.anim['part.alex_arm.rotation']!.keys;
    expect(keys.length).toBe(1);
    expect(keys[0]!.value).toBe(45);
    expect(keys[0]!.id).toBe('x1');
  });

  it('onto several selected layers writes each, and counts them', () => {
    const doc = raised();
    const plan = posePlan(doc, ['L_alex', 'L_alex2'], copyPose(doc, 'L_alex', SEC)!);
    expect(plan.layers).toBe(2);
    expect(plan.keys).toBe(4);
  });
});

describe('limits and mismatches (CHAR-09 AC2, AC3)', () => {
  const armPose = (rotation: number, scaleX = 1): PoseClip => ({
    layerName: 'Alex',
    parts: [{ partId: 'alex_arm', name: 'arm', values: { x: 150, y: 10, rotation, scaleX, scaleY: 1 } }],
  });

  it('holds a rotation at the part’s limit, and a scale at the property’s limit, and counts them', () => {
    const doc = project();
    const plan = posePlan(doc, ['L_alex2'], armPose(150, 99));
    expect(plan.clamped).toBe(2);
    expect(plan.items[0]!.values).toEqual({ rotation: 120, scaleX: 10 });
    const [next] = paste(doc, ['L_alex2'], armPose(-200));
    expect(next.entities.layers.L_alex2!.anim['part.alex_arm.rotation']!.keys[0]!.value).toBe(-90);
    valid(next);
  });

  it('a value inside the limits is not counted', () => {
    expect(posePlan(project(), ['L_alex2'], armPose(60)).clamped).toBe(0);
  });

  it('skips parts the rig lacks and counts them; the rest is pasted', () => {
    const pose: PoseClip = { layerName: 'Alex', parts: [...armPose(30).parts, { partId: 'ghost', name: 'ghost', values: { x: 1, y: 2, rotation: 3, scaleX: 1, scaleY: 1 } }] };
    const plan = posePlan(project(), ['L_alex2'], pose);
    expect(plan.problem).toBeNull();
    expect(plan.skippedParts).toBe(1);
    expect(plan.parts).toBe(1);
  });

  it('a layer of another character has no matching part: refused, nothing written', () => {
    const doc = raised();
    const pose = copyPose(doc, 'L_alex', SEC)!;
    const plan = posePlan(doc, ['L_mia'], pose);
    expect(plan.problem).toMatch(/No part of the pose matches/);
    const [next, patches] = paste(doc, ['L_mia'], pose);
    expect(patches).toEqual([]);
    expect(next).toBe(doc);
  });

  it('a layer with no rig is skipped when another layer matches, and counted', () => {
    const doc = raised();
    const plan = posePlan(doc, ['O', 'L_alex2'], copyPose(doc, 'L_alex', SEC)!);
    expect(plan.problem).toBeNull();
    expect(plan.skippedLayers).toBe(1);
    expect(plan.layers).toBe(1);
  });

  it('a locked layer refuses the whole paste', () => {
    const doc = raised();
    doc.entities.layers.L_alex2!.locked = true;
    const pose = copyPose(doc, 'L_alex', SEC)!;
    expect(posePlan(doc, ['L_alex2'], pose).problem).toBe('“Alex 2” is locked.');
    const [next, patches] = paste(doc, ['L_alex2'], pose);
    expect(patches).toEqual([]);
    expect(next).toBe(doc);
  });

  it('refuses a paste that would write more than the cap, and writes nothing', () => {
    const doc = raised();
    const ids: string[] = [];
    for (let i = 0; i < 300; i++) {
      const twin = structuredClone(doc.entities.layers.L_alex2!);
      twin.id = `T${i}`;
      doc.entities.layers[twin.id] = twin;
      ids.push(twin.id);
    }
    const pose = copyPose(doc, 'L_alex', SEC)!;
    const plan = posePlan(doc, ids, pose);
    expect(plan.keys).toBeGreaterThan(MAX_POSE_KEYS);
    expect(plan.problem).toMatch(/at most 500/);
    expect(paste(doc, ids, pose)[1]).toEqual([]);
  });

  it('ignores a value that is not a number and a part name that is an inherited property', () => {
    const pose: PoseClip = {
      layerName: 'x',
      parts: [
        { partId: 'constructor', name: 'c', values: { x: 1, y: 1, rotation: 1, scaleX: 1, scaleY: 1 } },
        { partId: 'alex_arm', name: 'arm', values: { x: Number.NaN, y: 10, rotation: 30, scaleX: 1, scaleY: 1 } },
      ],
    };
    const plan = posePlan(project(), ['L_alex2'], pose);
    expect(plan.skippedParts).toBe(1);
    expect(plan.items[0]!.values).toEqual({ rotation: 30 });
  });
});

describe('review cases (DEV-185)', () => {
  const armPose = (rotation: number, x = 150): PoseClip => ({
    layerName: 'Alex',
    parts: [{ partId: 'alex_arm', name: 'arm', values: { x, y: 10, rotation, scaleX: 1, scaleY: 1 } }],
  });

  it('stores absolute values: a target with another rest pose gets the same look, so the offset differs', () => {
    const doc = raised();
    doc.entities.characters.alex!.rig!.parts.alex_arm!.rest.rotation = 20;
    const pose = copyPose(doc, 'L_alex', SEC)!;
    expect(pose.parts[0]!.values.rotation).toBe(65);
    const [next] = paste(doc, ['L_alex2'], pose, 2 * SEC);
    expect(next.entities.layers.L_alex2!.anim['part.alex_arm.rotation']!.keys[0]!.value).toBe(45);
    expect(poseOf(next, 'L_alex2', 2 * SEC).alex_arm!.rotation).toBe(65);
  });

  it('a value within rounding of rest on an untracked part writes no key', () => {
    expect(posePlan(project(), ['L_alex2'], armPose(0.00001)).problem).toMatch(/nothing to paste/);
  });

  it('a value held at a limit that equals rest is still counted', () => {
    const doc = project();
    doc.entities.characters.alex!.rig!.parts.alex_arm!.rest.rotation = 120;
    const plan = posePlan(doc, ['L_alex2'], armPose(500));
    expect(plan.clamped).toBe(1);
  });

  it('one layer without a match and one at rest says nothing to paste, not no match', () => {
    const doc = project();
    const plan = posePlan(doc, ['O', 'L_alex2'], copyPose(doc, 'L_alex', 0)!);
    expect(plan.problem).toMatch(/nothing to paste/);
  });

  it('allows exactly 500 keys and refuses 501', () => {
    const doc = project();
    const part = (id: string) => ({ partId: id, name: id, values: { x: 150, y: 10, rotation: 30, scaleX: 1, scaleY: 1 } });
    const ids: string[] = [];
    for (let i = 0; i < 500; i++) {
      const twin = structuredClone(doc.entities.layers.L_alex2!);
      twin.id = `T${i}`;
      doc.entities.layers[twin.id] = twin;
      ids.push(twin.id);
    }
    const pose: PoseClip = { layerName: 'Alex', parts: [part('alex_arm')] };
    expect(posePlan(doc, ids, pose)).toMatchObject({ keys: 500, problem: null });
    const more = structuredClone(doc.entities.layers.L_alex2!);
    more.id = 'T500';
    doc.entities.layers.T500 = more;
    expect(posePlan(doc, [...ids, 'T500'], pose).problem).toMatch(/at most 500/);
  });

  it('skips an infinite value', () => {
    const pose = armPose(30);
    pose.parts[0]!.values.y = Infinity;
    expect(posePlan(project(), ['L_alex2'], pose).items[0]!.values).toEqual({ rotation: 30 });
  });

  it('keeps a stored offset inside the schema bound', () => {
    const doc = project();
    const plan = posePlan(doc, ['L_alex2'], armPose(30, 5e9));
    expect(plan.items[0]!.values.x).toBe(150 + 1e9);
    expect(plan.clamped).toBe(1);
  });

  it('does not take an inherited name as a layer', () => {
    expect(copyPoseProblem(project(), 'constructor')).toBe('Select a character layer to copy a pose from.');
    expect(posePlan(project(), ['constructor'], armPose(30)).items).toEqual([]);
  });

});

describe('the schema bound on stored numbers (±1e9)', () => {
  const doc = () => project({ x: { keys: [k('a', 0, 0)] } });

  it('writePartProps keeps a stored offset inside the bound, whatever the rest pose', () => {
    const d = project();
    d.entities.characters.alex!.rig!.parts.alex_head!.rest.x = -1e9;
    const out = produce(d, writePartProps('L_alex2', 'alex_head', { x: 1e9 }, SEC, newId));
    expect(out.entities.layers.L_alex2!.anim['part.alex_head.x']!.keys[0]!.value).toBe(1e9);
    valid(out);
  });

  it('a layer property typed past the bound is held at it, animated or not', () => {
    const out = produce(doc(), (x) => {
      setProps({ L_alex2: { x: 1e12, rotation: -1e12 } })(x);
      writeProps({ L_alex: { x: 5e9 } }, 0, newId)(x);
    });
    expect(out.entities.layers.L_alex2!.base.x).toBe(1e9);
    expect(out.entities.layers.L_alex2!.base.rotation).toBe(-1e9);
    expect(out.entities.layers.L_alex!.anim.x!.keys[0]!.value).toBe(1e9);
    valid(out);
  });

  it('a rest pose edited past the bound is held at it', () => {
    const out = produce(project(), updatePart('alex', 'alex_head', { rest: { x: 7e9, y: -7e9, rotation: 7e9 } }));
    expect(out.entities.characters.alex!.rig!.parts.alex_head!.rest).toMatchObject({ x: 1e9, y: -1e9, rotation: 1e9 });
    valid(out);
  });
});

