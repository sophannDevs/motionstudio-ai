// Key copy, paste and scale in time (DEV-182, TIME-08). Every result must pass the project rules, undo must give
// back an equal document, and a paste writes only what the target can have. Values are hand-computed.
import { describe, expect, it } from 'vitest';
import { applyPatches, enablePatches, produce, produceWithPatches } from 'immer';
import { NEW_PROJECT_DEFAULTS, TIMEBASE, newProjectDocument, validateProject, type ProjectDocument } from '../../src/shared/schema';
import { MAX_PASTE_KEYS, SCALE_LIMITS, copyKeys, keysOf, pastePlan, pasteKeys, scaleKeys, scalePlan, type ClipKey, type KeyRef } from '../../src/shared/commands';
import { partPose } from '../../src/shared/evaluator';
import { PART_IMAGES, addCharacterLayer, cutoutCharacter, type PartImageName } from '../support/rig';

enablePatches();

const FPS = 30;
const FRAME = TIMEBASE / FPS;
const SEC = TIMEBASE;
type Anim = ProjectDocument['entities']['layers'][string]['anim'];
const k = (id: string, t: number, value: number | string, ease: 'linear' | 'hold' | 'in' | { bezier: [number, number, number, number] } = 'linear') => ({ id, t, value, ease });

let n = 0;
const newId = () => `n${++n}`;
const valid = (d: ProjectDocument) => {
  const r = validateProject(d);
  expect(r.ok ? [] : r.problems).toEqual([]);
};

/** Layers: A and B (objects, no keys unless given), cam (the camera), and two character layers (alex, mia). */
function project(animA: Anim = {}, animB: Anim = {}): ProjectDocument {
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
  for (const [id, anim] of [['A', animA], ['B', animB]] as const) {
    doc.entities.layers[id] = { id, name: id, kind: 'object', assetId: 'ob', visible: true, locked: false, base: { x: 100, y: 100 }, anim, blendMode: 'normal' };
    doc.order.visualRoot.push(id);
    doc.entities.clips[`C${id}`] = { id: `C${id}`, layerId: id, start: 0, duration: 10 * SEC };
  }
  addCharacterLayer(doc, cutoutCharacter('alex', 'Alex', assets), { x: 600, y: 540 });
  addCharacterLayer(doc, cutoutCharacter('mia', 'Mia', assets), { x: 1300, y: 540 });
  // A second layer of the same character, to receive part keys.
  const twin = structuredClone(doc.entities.layers.L_alex!);
  twin.id = 'L_alex2';
  doc.entities.layers.L_alex2 = twin;
  doc.order.visualRoot.push('L_alex2');
  doc.entities.clips.C_alex2 = { id: 'C_alex2', layerId: 'L_alex2', start: 0, duration: 10 * SEC };
  return doc;
}

const refs = (doc: ProjectDocument, layerId: string, props?: string[]): KeyRef[] =>
  keysOf(doc, [layerId])
    .filter((r) => !props || props.includes(r.prop))
    .map(({ layerId: l, prop, keyId }) => ({ layerId: l, prop, keyId }));

const xKeys = (doc: ProjectDocument, layerId: string) => (doc.entities.layers[layerId]!.anim.x?.keys ?? []).map((x) => [x.t, x.value, x.ease]);

describe('copy (TIME-08)', () => {
  it('records property, time from the earliest key, value and ease, sorted, as copies', () => {
    const bez = { bezier: [0.1, 0.2, 0.3, 0.4] as [number, number, number, number] };
    const doc = project({ x: { keys: [k('a2', 2 * SEC, 50, bez), k('a1', 1 * SEC, 10, 'in')] }, y: { keys: [k('a3', 1 * SEC, 7)] } });
    const clip = copyKeys(doc, refs(doc, 'A'));
    expect(clip.map((c) => [c.prop, c.dt, c.value])).toEqual([
      ['x', 0, 10],
      ['y', 0, 7],
      ['x', SEC, 50],
    ]);
    expect(clip.find((c) => c.dt === SEC)!.ease).toEqual(bez);
    // A change to the copy must not reach the document.
    (clip.find((c) => c.dt === SEC)!.ease as { bezier: number[] }).bezier[0] = 0.9;
    expect(doc.entities.layers.A!.anim.x!.keys[0]!.ease).toEqual(bez);
  });

  it('ignores references to keys that no longer exist', () => {
    const doc = project({ x: { keys: [k('a1', 0, 1)] } });
    expect(copyKeys(doc, [{ layerId: 'A', prop: 'x', keyId: 'gone' }, { layerId: 'nope', prop: 'x', keyId: 'a1' }])).toEqual([]);
  });
});

describe('paste (TIME-08)', () => {
  const anim = (): Anim => ({ x: { keys: [k('a1', 0, 10, 'in'), k('a2', SEC, 30)] }, opacity: { keys: [k('a3', 0, 1, 'hold'), k('a4', SEC, 0)] } });

  it('puts the earliest key at the playhead with the same relative times, values and eases, and the result is valid', () => {
    const doc = project(anim());
    const clip = copyKeys(doc, refs(doc, 'A'));
    const plan = pastePlan(doc, [{ layerId: 'B', keys: clip }], 2 * SEC);
    expect(plan.problem).toBeNull();
    expect(plan.skipped).toBe(0);
    const out = produce(doc, pasteKeys([{ layerId: 'B', keys: clip }], 2 * SEC, newId));
    expect(xKeys(out, 'B')).toEqual([[2 * SEC, 10, 'in'], [3 * SEC, 30, 'linear']]);
    expect(out.entities.layers.B!.anim.opacity!.keys.map((x) => [x.t, x.value, x.ease])).toEqual([[2 * SEC, 1, 'hold'], [3 * SEC, 0, 'linear']]);
    expect(out.entities.layers.A).toEqual(doc.entities.layers.A);
    // Fresh, unique key ids.
    const all = Object.values(out.entities.layers).flatMap((l) => Object.values(l.anim).flatMap((t) => t.keys.map((x) => x.id)));
    expect(new Set(all).size).toBe(all.length);
    valid(out);
  });

  it('is one undo step: the inverse patches give back an equal document, and redo repeats the result', () => {
    const doc = project(anim());
    const clip = copyKeys(doc, refs(doc, 'A'));
    const [out, patches, inverse] = produceWithPatches(doc, pasteKeys([{ layerId: 'B', keys: clip }], 2 * SEC, newId));
    expect(applyPatches(out, inverse)).toEqual(doc);
    expect(applyPatches(doc, patches)).toEqual(out);
  });

  it('replaces a key at the same tick, value and ease, and keeps the others', () => {
    const doc = project(anim(), { x: { keys: [k('b1', 0, 5), k('b2', 2 * SEC, 99, 'hold'), k('b3', 5 * SEC, 8)] } });
    const clip = copyKeys(doc, refs(doc, 'A', ['x']));
    const out = produce(doc, pasteKeys([{ layerId: 'B', keys: clip }], 2 * SEC, newId));
    expect(xKeys(out, 'B')).toEqual([[0, 5, 'linear'], [2 * SEC, 10, 'in'], [3 * SEC, 30, 'linear'], [5 * SEC, 8, 'linear']]);
    valid(out);
  });

  it('keeps keys sorted when pasted between existing ones', () => {
    const doc = project(anim(), { x: { keys: [k('b1', 0, 5), k('b3', 9 * SEC, 8)] } });
    const clip = copyKeys(doc, refs(doc, 'A', ['x']));
    const out = produce(doc, pasteKeys([{ layerId: 'B', keys: clip }], 3 * SEC, newId));
    expect(xKeys(out, 'B').map((x) => x[0])).toEqual([0, 3 * SEC, 4 * SEC, 9 * SEC]);
    valid(out);
  });

  it('skips a property the target lacks and counts it: zoom is a camera property, scale and opacity are not', () => {
    const doc = project({ ...anim(), scaleX: { keys: [k('a5', 0, 1)] } });
    const toCamera = pastePlan(doc, [{ layerId: 'cam', keys: copyKeys(doc, refs(doc, 'A')) }], 0);
    // x stays (2 keys); opacity (2 keys) and scaleX (1 key) are not camera properties.
    expect(toCamera.items.map((i) => i.prop)).toEqual(['x', 'x']);
    expect(toCamera.skipped).toBe(3);
    const zoomDoc = project();
    zoomDoc.entities.layers.cam!.anim.zoom = { keys: [k('z1', 0, 1.2)] };
    const toObject = pastePlan(zoomDoc, [{ layerId: 'A', keys: copyKeys(zoomDoc, refs(zoomDoc, 'cam')) }], 0);
    expect(toObject.items).toEqual([]);
    expect(toObject.skipped).toBe(1);
    expect(toObject.problem).toMatch(/none of the copied keys/i);
  });

  it('writes nothing when the plan has a problem', () => {
    const doc = project(anim());
    const clip: ClipKey[] = [{ layerId: 'A', prop: 'zoom', dt: 0, value: 1, ease: 'linear' }];
    const out = produce(doc, pasteKeys([{ layerId: 'B', keys: clip }], 0, newId));
    expect(out).toEqual(doc);
  });

  it('clamps values to the property limits', () => {
    const doc = project({ opacity: { keys: [k('a1', 0, 1)] } });
    const clip: ClipKey[] = [{ layerId: 'A', prop: 'opacity', dt: 0, value: 7, ease: 'linear' }];
    const out = produce(doc, pasteKeys([{ layerId: 'B', keys: clip }], 0, newId));
    expect(out.entities.layers.B!.anim.opacity!.keys[0]!.value).toBe(1);
    valid(out);
  });

  it('puts part keys on a layer of the same character, clamped to the part limits, and skips them for another character', () => {
    const doc = project();
    doc.entities.layers.L_alex!.anim['part.alex_arm.rotation'] = { keys: [k('r1', 0, 40), k('r2', SEC, 100)] };
    doc.entities.layers.L_alex!.anim['part.alex_head.x'] = { keys: [k('h1', 0, 3)] };
    const clip = copyKeys(doc, refs(doc, 'L_alex'));
    const same = pastePlan(doc, [{ layerId: 'L_alex2', keys: clip }], SEC);
    expect(same.skipped).toBe(0);
    expect(same.items.map((i) => [i.prop, i.t, i.value])).toEqual(expect.arrayContaining([['part.alex_arm.rotation', SEC, 40], ['part.alex_arm.rotation', 2 * SEC, 100], ['part.alex_head.x', SEC, 3]]));
    const out = produce(doc, pasteKeys([{ layerId: 'L_alex2', keys: clip }], SEC, newId));
    valid(out);
    expect(out.entities.layers.L_alex2!.anim['part.alex_arm.rotation']!.keys).toHaveLength(2);
    const other = pastePlan(doc, [{ layerId: 'L_mia', keys: clip }], SEC);
    expect(other.items).toEqual([]);
    expect(other.skipped).toBe(3);
    // Limits: the arm turns only from -90 to 120.
    const wide: ClipKey[] = [{ layerId: 'L_alex', prop: 'part.alex_arm.rotation', dt: 0, value: 200, ease: 'linear' }];
    const clamped = produce(doc, pasteKeys([{ layerId: 'L_alex2', keys: wide }], 0, newId));
    expect(clamped.entities.layers.L_alex2!.anim['part.alex_arm.rotation']!.keys[0]!.value).toBe(120);
    valid(clamped);
  });

  it('clamps a pasted part key by its absolute value, so a part with a rest rotation or scale keeps inside its limits', () => {
    const doc = project();
    const arm = doc.entities.characters.alex!.rig!.parts.alex_arm!;
    arm.rest.rotation = 20;
    arm.rest.scaleX = 1;
    const clip = (prop: string, value: number): ClipKey[] => [{ layerId: 'L_alex', prop, dt: 0, value, ease: 'linear' }];
    const put = (prop: string, value: number) => produce(doc, pasteKeys([{ layerId: 'L_alex2', keys: clip(prop, value) }], 0, newId)).entities.layers.L_alex2!.anim[prop]!.keys[0]!.value;
    // The arm turns -90 to 120 in absolute terms: rest 20 plus the offset.
    expect(put('part.alex_arm.rotation', 200)).toBe(100);
    expect(put('part.alex_arm.rotation', -200)).toBe(-110);
    expect(put('part.alex_arm.rotation', 110)).toBe(100);
    expect(put('part.alex_arm.rotation', -85)).toBe(-85);
    expect(put('part.alex_arm.rotation', -95)).toBe(-95);
    expect(put('part.alex_arm.rotation', -120)).toBe(-110);
    expect(put('part.alex_arm.rotation', 50)).toBe(50);
    // Scale is absolute 0.01 to 10: rest 1 plus the offset.
    expect(put('part.alex_arm.scaleX', -2)).toBe(-0.99);
    expect(put('part.alex_arm.scaleX', 20)).toBe(9);
    expect(put('part.alex_arm.scaleX', 0.5)).toBe(0.5);
    const out = produce(doc, pasteKeys([{ layerId: 'L_alex2', keys: clip('part.alex_arm.rotation', 200) }], 0, newId));
    valid(out);
    expect(partPose(out.entities.characters.alex!.rig!.parts.alex_arm!, out.entities.layers.L_alex2!, 0).rotation).toBe(120);
  });

  it('puts swap keys only where the target has the set and the variant', () => {
    const doc = project();
    doc.entities.layers.L_alex!.anim['swap.alex_mouths'] = { keys: [k('s1', 0, 'alex_rest', 'hold'), k('s2', SEC, 'alex_AI', 'hold')] };
    const clip = copyKeys(doc, refs(doc, 'L_alex'));
    const same = produce(doc, pasteKeys([{ layerId: 'L_alex2', keys: clip }], 0, newId));
    expect(same.entities.layers.L_alex2!.anim['swap.alex_mouths']!.keys.map((x) => [x.t, x.value, x.ease])).toEqual([[0, 'alex_rest', 'hold'], [SEC, 'alex_AI', 'hold']]);
    valid(same);
    expect(pastePlan(doc, [{ layerId: 'L_mia', keys: clip }], 0).items).toEqual([]);
    const badVariant: ClipKey[] = [{ layerId: 'L_alex', prop: 'swap.alex_mouths', dt: 0, value: 'nope', ease: 'hold' }];
    expect(pastePlan(doc, [{ layerId: 'L_alex2', keys: badVariant }], 0).items).toEqual([]);
    expect(pastePlan(doc, [{ layerId: 'A', keys: clip }], 0).items).toEqual([]);
  });

  it('pastes onto several layers in one plan', () => {
    const doc = project(anim());
    const clip = copyKeys(doc, refs(doc, 'A', ['x']));
    const plan = pastePlan(doc, [{ layerId: 'B', keys: clip }, { layerId: 'cam', keys: clip }], 0);
    expect(plan.items).toHaveLength(4);
    const out = produce(doc, pasteKeys([{ layerId: 'B', keys: clip }, { layerId: 'cam', keys: clip }], 0, newId));
    expect(xKeys(out, 'cam')).toHaveLength(2);
    valid(out);
  });

  it('allows exactly 500 keys and refuses 501', () => {
    const doc = project();
    const make = (count: number): ClipKey[] => Array.from({ length: count }, (_, i) => ({ layerId: 'A', prop: 'x', dt: i * FRAME, value: i, ease: 'linear' as const }));
    const ok = pastePlan(doc, [{ layerId: 'B', keys: make(MAX_PASTE_KEYS) }], 0);
    expect(ok.problem).toBeNull();
    expect(ok.items).toHaveLength(MAX_PASTE_KEYS);
    const over = pastePlan(doc, [{ layerId: 'B', keys: make(MAX_PASTE_KEYS + 1) }], 0);
    expect(over.problem).toMatch(/500/);
    expect(over.items).toEqual([]);
    // The cap counts keys over all targets.
    const two = pastePlan(doc, [{ layerId: 'B', keys: make(300) }, { layerId: 'A', keys: make(300) }], 0);
    expect(two.problem).toMatch(/500/);
    const out = produce(doc, pasteKeys([{ layerId: 'B', keys: make(MAX_PASTE_KEYS + 1) }], 0, newId));
    expect(out).toEqual(doc);
  });

  it('refuses a paste past the largest time and a target that is not a layer', () => {
    const doc = project();
    const clip: ClipKey[] = [{ layerId: 'A', prop: 'x', dt: 10, value: 1, ease: 'linear' }];
    expect(pastePlan(doc, [{ layerId: 'B', keys: clip }], Number.MAX_SAFE_INTEGER).problem).toMatch(/too far|too late|past/i);
    const gone = pastePlan(doc, [{ layerId: 'nope', keys: clip }], 0);
    expect(gone.items).toEqual([]);
    expect(gone.problem).not.toBeNull();
  });

  it('refuses two copied keys that would land on one tick of one track', () => {
    const doc = project();
    const clip: ClipKey[] = [
      { layerId: 'A', prop: 'x', dt: 0, value: 1, ease: 'linear' },
      { layerId: 'A', prop: 'x', dt: 0, value: 2, ease: 'linear' },
    ];
    expect(pastePlan(doc, [{ layerId: 'B', keys: clip }], 0).problem).toMatch(/same time/i);
  });
});

describe('paste rules that the project rules enforce (TIME-08)', () => {
  it('limits camera roll to 15 degrees', () => {
    const doc = project();
    const clip: ClipKey[] = [{ layerId: 'A', prop: 'rotation', dt: 0, value: 40, ease: 'linear' }];
    const out = produce(doc, pasteKeys([{ layerId: 'cam', keys: clip }], 0, newId));
    expect(out.entities.layers.cam!.anim.rotation!.keys[0]!.value).toBe(15);
    valid(out);
  });

  it('makes a swap key a hold key, whatever ease it was copied with', () => {
    const doc = project();
    const clip: ClipKey[] = [{ layerId: 'L_alex', prop: 'swap.alex_mouths', dt: 0, value: 'alex_AI', ease: 'linear' }];
    const out = produce(doc, pasteKeys([{ layerId: 'L_alex2', keys: clip }], 0, newId));
    expect(out.entities.layers.L_alex2!.anim['swap.alex_mouths']!.keys[0]!.ease).toBe('hold');
    valid(out);
  });

  it('copies keys of several layers with one shared earliest time', () => {
    const doc = project({ x: { keys: [k('a1', 2 * SEC, 1)] } }, { y: { keys: [k('b1', 1 * SEC, 5)] } });
    const clip = copyKeys(doc, [...refs(doc, 'A'), ...refs(doc, 'B')]);
    expect(clip.map((c) => [c.layerId, c.prop, c.dt])).toEqual([['B', 'y', 0], ['A', 'x', SEC]]);
  });
});

describe('scale in time (TIME-08)', () => {
  const doc3 = () => project({ x: { keys: [k('a1', 1 * SEC, 1), k('a2', 2 * SEC, 2), k('a3', 4 * SEC, 3)] } });

  it('keeps the first key fixed and multiplies the gaps', () => {
    const doc = doc3();
    const r = refs(doc, 'A');
    const plan = scalePlan(doc, r, 2, FPS);
    expect(plan.problem).toBeNull();
    const out = produce(doc, scaleKeys(r, 2, FPS));
    expect(xKeys(out, 'A').map((x) => x[0])).toEqual([1 * SEC, 3 * SEC, 7 * SEC]);
    expect(xKeys(out, 'A').map((x) => x[1])).toEqual([1, 2, 3]);
    valid(out);
    const half = produce(doc, scaleKeys(r, 0.5, FPS));
    expect(xKeys(half, 'A').map((x) => x[0])).toEqual([1 * SEC, 1.5 * SEC, 2.5 * SEC]);
    valid(half);
  });

  it('snaps to frames', () => {
    const doc = project({ x: { keys: [k('a1', 0, 1), k('a2', 3 * FRAME, 2), k('a3', 10 * FRAME, 3)] } });
    // 3 frames × 1.5 = 4.5 → 5 (round half up); 10 × 1.5 = 15.
    const out = produce(doc, scaleKeys(refs(doc, 'A'), 1.5, FPS));
    expect(xKeys(out, 'A').map((x) => (x[0] as number) / FRAME)).toEqual([0, 5, 15]);
    // Every time is a whole number of frames.
    for (const f of [0.37, 1.1, 2.9, 9.99]) {
      const o = produce(doc, scaleKeys(refs(doc, 'A'), f, FPS));
      for (const x of xKeys(o, 'A')) expect(Number.isInteger((x[0] as number) / FRAME)).toBe(true);
    }
  });

  it('scales the selected keys of several layers about the earliest of them', () => {
    const doc = project({ x: { keys: [k('a1', 2 * SEC, 1), k('a2', 3 * SEC, 2)] } }, { y: { keys: [k('b1', 1 * SEC, 5), k('b2', 4 * SEC, 6)] } });
    const r = [...refs(doc, 'A'), ...refs(doc, 'B')];
    const out = produce(doc, scaleKeys(r, 2, FPS));
    // The pivot is 1 s (B's first key): A's keys go to 1 + 2×1 = 3 s and 1 + 2×2 = 5 s; B's second to 7 s.
    expect(xKeys(out, 'A').map((x) => x[0])).toEqual([3 * SEC, 5 * SEC]);
    expect(out.entities.layers.B!.anim.y!.keys.map((x) => x.t)).toEqual([1 * SEC, 7 * SEC]);
    valid(out);
  });

  it('moves only the selected keys and keeps the track sorted when they pass an unselected key', () => {
    const doc = project({ x: { keys: [k('a1', 0, 1), k('a2', 1 * SEC, 2), k('a3', 3 * SEC, 3)] } });
    // Scale a1 and a3 about a1 by 0.5: a3 goes to 1.5 s, which is after a2 (1 s): order is a1, a2, a3.
    const r = refs(doc, 'A').filter((x) => x.keyId !== 'a2');
    const out = produce(doc, scaleKeys(r, 0.5, FPS));
    expect(xKeys(out, 'A').map((x) => x[0])).toEqual([0, 1 * SEC, 1.5 * SEC]);
    // Scale by 0.25: a3 goes to 0.75 s, before a2: the track is re-sorted.
    const passed = produce(doc, scaleKeys(r, 0.25, FPS));
    expect(xKeys(passed, 'A').map((x) => x[1])).toEqual([1, 3, 2]);
    valid(passed);
  });

  it('refuses when two keys would meet, with a message, and changes nothing', () => {
    const doc = project({ x: { keys: [k('a1', 0, 1), k('a2', 1 * FRAME, 2), k('a3', 3 * SEC, 3)] } });
    const r = refs(doc, 'A');
    expect(scalePlan(doc, r, 0.1, FPS).problem).toMatch(/same time|meet/i);
    expect(produce(doc, scaleKeys(r, 0.1, FPS))).toEqual(doc);
    // A selected key that would land on an unselected key of its track.
    const d2 = project({ x: { keys: [k('a1', 0, 1), k('a2', 1 * SEC, 2), k('a3', 2 * SEC, 3)] } });
    const sel = refs(d2, 'A').filter((x) => x.keyId !== 'a3');
    expect(scalePlan(d2, sel, 2, FPS).problem).toMatch(/same time|meet/i);
  });

  it('accepts 0.1 and 10, refuses outside them and non-numbers', () => {
    const doc = project({ x: { keys: [k('a1', 0, 1), k('a2', 100 * SEC, 2)] } });
    const r = refs(doc, 'A');
    expect(SCALE_LIMITS).toEqual({ min: 0.1, max: 10 });
    expect(scalePlan(doc, r, 0.1, FPS).problem).toBeNull();
    expect(scalePlan(doc, r, 10, FPS).problem).toBeNull();
    for (const f of [0.099, 10.01, 0, -1, Number.NaN, Number.POSITIVE_INFINITY]) expect(scalePlan(doc, r, f, FPS).problem, String(f)).not.toBeNull();
  });

  it('needs keys at two or more times, and reports an unchanged result', () => {
    const doc = project({ x: { keys: [k('a1', 0, 1), k('a2', SEC, 2)] } });
    expect(scalePlan(doc, [], 2, FPS).problem).not.toBeNull();
    expect(scalePlan(doc, refs(doc, 'A').slice(0, 1), 2, FPS).problem).toMatch(/two or more/i);
    const same = scalePlan(doc, refs(doc, 'A'), 1, FPS);
    expect(same.problem).toBeNull();
    expect(same.changed).toBe(false);
    expect(scalePlan(doc, refs(doc, 'A'), 2, FPS).changed).toBe(true);
  });

  it('refuses when snapping would put a key before the first one (first key off the frame grid)', () => {
    // After a frame-rate change a key can sit between frames: 1.4 and 1.6 frames. 10 % puts the second at 1.42, which snaps to frame 1.
    const doc = project({ x: { keys: [k('a1', Math.round(1.4 * FRAME), 1)] }, y: { keys: [k('a2', Math.round(1.6 * FRAME), 2)] } });
    const plan = scalePlan(doc, refs(doc, 'A'), 0.1, FPS);
    expect(plan.problem).toMatch(/pass the first/i);
    expect(produce(doc, scaleKeys(refs(doc, 'A'), 0.1, FPS))).toEqual(doc);
  });

  it('is one undo step', () => {
    const doc = doc3();
    const [out, patches, inverse] = produceWithPatches(doc, scaleKeys(refs(doc, 'A'), 3, FPS));
    expect(applyPatches(out, inverse)).toEqual(doc);
    expect(applyPatches(doc, patches)).toEqual(out);
  });
});
