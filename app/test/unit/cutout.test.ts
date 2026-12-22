// DEV-210 (CHAR-10, CHAR-11): joints on a drawing become pivots; moving a joint, cutting, re-cutting and re-parenting
// leave the picture where it was at rest; loops are refused; one undo step; only the tool's own unused images go.
import { describe, expect, it } from 'vitest';
import { CUT_OUT_ENGINE, MAX_RIG_PARTS, NEW_PROJECT_DEFAULTS, newProjectDocument, secondsToTicks, serializeProject, validateProject, type Asset, type OpenedProject } from '../../src/shared/schema';
import { addCharacterLayer, addPart, addSwapSet, createCharacter, cutParts, cutPartsProblem, updatePart, writePartProps, type CutPart } from '../../src/shared/commands';
import { apply, rigMatrices, type Character, type Matrix2x3 } from '../../src/shared/evaluator';
import { createProjectStore } from '../../src/renderer/state/projectStore';

type Rig = NonNullable<Character['rig']>;

function image(id: string, made = true, w = 200, h = 400): Asset {
  return {
    id,
    kind: 'image',
    name: `${id}.png`,
    storage: 'copied',
    path: `assets/images/${id}.png`,
    sizeBytes: 10,
    sha256: 'a'.repeat(64),
    mime: 'image/png',
    image: { width: w, height: h, hasAlpha: true },
    origin: made ? { kind: 'generated', engine: CUT_OUT_ENGINE } : { kind: 'import' },
    importedAt: '2026-12-23T09:00:00.000Z',
  };
}

/** A character whose one part, "Body", is the whole drawing (200 × 400). */
function setup() {
  const store = createProjectStore();
  const document = newProjectDocument({ ids: { project: 'p', scene: 's1', camera: 'cam' }, name: 'T', settings: NEW_PROJECT_DEFAULTS.settings, now: '2026-12-23T09:00:00.000Z', appVersion: '0.1.0' });
  document.entities.assets.drawing = image('drawing', false);
  document.entities.assets.small = image('small', false, 40, 40);
  store.getState().load({ projectId: 'p', session: 's', displayName: 'T', document, revision: 1, availability: {} } as unknown as OpenedProject);
  const s = () => store.getState();
  const doc = () => s().doc!;
  const rig = () => doc().entities.characters.kim!.rig!;
  const run = (recipe: Parameters<ReturnType<typeof s>['apply']>[1]) => {
    expect(s().apply('Edit', recipe)).toBe(true);
    const r = validateProject(doc());
    expect(r.ok ? [] : r.problems).toEqual([]);
  };
  run(createCharacter({ id: 'kim', name: 'Kim', kind: 'cutout', asset: document.entities.assets.drawing, speakerColor: '#9DB8FF', rootPartId: 'body' }));
  const cut = (parts: CutPart[]) => {
    expect(cutPartsProblem(doc(), 'kim', parts)).toBeNull();
    run(cutParts('kim', parts));
  };
  const refused = (parts: CutPart[]) => {
    const before = doc();
    const why = cutPartsProblem(before, 'kim', parts);
    expect(s().apply('Edit', cutParts('kim', parts))).toBe(false);
    expect(doc()).toBe(before);
    return why;
  };
  return { s, doc, rig, run, cut, refused };
}

const rest = (rig: Rig) => rigMatrices(rig, undefined, 0);
function same(a: Matrix2x3 | undefined, b: Matrix2x3 | undefined, what = '') {
  // Compared as positions of the image's far corners, in pixels.
  for (const [x, y] of [[0, 0], [200, 400], [200, 0]] as const) {
    const p = apply(a!, x, y);
    const q = apply(b!, x, y);
    expect(Math.hypot(p.x - q.x, p.y - q.y), what).toBeLessThan(1e-3);
  }
}

/** A repeatable random number generator (mulberry32). */
function random(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('moving a pivot (CHAR-11 AC1)', () => {
  it('leaves the part and its children where they are, for any rest pose', () => {
    const next = random(210);
    const between = (a: number, b: number) => a + (b - a) * next();
    for (let i = 0; i < 300; i++) {
      const t = setup();
      t.run(addPart('kim', { id: 'arm', name: 'Arm', asset: t.doc().entities.assets.small!, parentId: 'body' }));
      t.run(addPart('kim', { id: 'hand', name: 'Hand', asset: t.doc().entities.assets.small!, parentId: 'arm' }));
      t.run(updatePart('kim', 'body', { rest: { rotation: between(-180, 180), scaleX: between(0.3, 2) } }));
      t.run(updatePart('kim', 'arm', { rest: { rotation: between(-180, 180), scaleX: between(0.3, 3), scaleY: between(0.3, 3) } }));
      const before = rest(t.rig());
      t.run(updatePart('kim', 'arm', { pivot: { x: between(-50, 90), y: between(-50, 90) } }));
      const after = rest(t.rig());
      for (const id of ['body', 'arm', 'hand']) same(after.get(id), before.get(id), `case ${i}, ${id}`);
    }
  });

  it('a position given in the same edit wins, and a turn in the same edit is about the new pivot', () => {
    const t = setup();
    t.run(updatePart('kim', 'body', { pivot: { x: 10, y: 20 }, rest: { x: 5 } }));
    expect(t.rig().parts.body!.rest).toMatchObject({ x: 5, y: 20 });
    const u = setup();
    u.run(updatePart('kim', 'body', { pivot: { x: 10, y: 20 }, rest: { rotation: 90 } }));
    const p = apply(rest(u.rig()).get('body')!, 10, 20);
    expect(p.x).toBeCloseTo(10);
    expect(p.y).toBeCloseTo(20);
  });
});

describe('cutting parts from a drawing (CHAR-10, CHAR-11)', () => {
  const ARM: CutPart = { id: 'arm', name: 'Left arm', asset: image('armPx'), from: 'body', joint: { x: 40, y: 120 } };
  const HAND: CutPart = { id: 'hand', name: 'Hand', asset: image('handPx'), from: 'arm', joint: { x: 30, y: 200 } };

  it('a joint is the pivot and the rest position; nothing moves; each part is in front of what it was cut from', () => {
    const t = setup();
    const before = rest(t.rig()).get('body');
    t.cut([{ id: 'body', asset: image('bodyPx') }, ARM, HAND, { id: 'leg', asset: image('legPx'), from: 'body', joint: { x: 90, y: 300 } }]);
    expect(t.rig().drawOrder).toEqual(['body', 'arm', 'hand', 'leg']);
    expect(t.rig().parts.arm).toEqual({ id: 'arm', name: 'Left arm', assetId: 'armPx', parentId: 'body', pivot: { x: 40, y: 120 }, rest: { x: 40, y: 120, rotation: 0, scaleX: 1, scaleY: 1 } });
    expect(t.rig().parts.hand).toMatchObject({ parentId: 'arm', pivot: { x: 30, y: 200 }, rest: { x: 30, y: 200 } });
    for (const id of ['body', 'arm', 'hand', 'leg']) same(rest(t.rig()).get(id), before, id);
  });

  it('is one undo step, images included', () => {
    const t = setup();
    const before = serializeProject(t.doc());
    t.cut([{ id: 'body', asset: image('bodyPx') }, ARM, HAND]);
    expect(Object.keys(t.doc().entities.assets).sort()).toEqual(['armPx', 'bodyPx', 'drawing', 'handPx', 'small']);
    t.s().undo();
    expect(serializeProject(t.doc())).toBe(before);
  });

  it('a part turns about its joint and its children follow (CHAR-11 AC2)', () => {
    const t = setup();
    t.cut([ARM, HAND]);
    const c = t.doc().entities.characters.kim!;
    t.run(addCharacterLayer({ id: 'L', clipId: 'C', character: c, size: { width: 200, height: 400 }, span: { start: 0, duration: secondsToTicks(1) } }));
    let n = 0;
    t.run(writePartProps('L', 'arm', { rotation: 90 }, 0, () => `k${++n}`));
    const m = rigMatrices(t.rig(), t.doc().entities.layers.L!, 0);
    const joint = apply(m.get('arm')!, 40, 120);
    expect([joint.x, joint.y]).toEqual([expect.closeTo(40), expect.closeTo(120)]);
    // The hand's joint was 10 left of and 80 below the shoulder: a quarter turn clockwise puts it 80 left, 10 up.
    const wrist = apply(m.get('hand')!, 30, 200);
    expect([wrist.x, wrist.y]).toEqual([expect.closeTo(-40), expect.closeTo(110)]);
    same(m.get('body'), rest(t.rig()).get('body'));
  });

  it('keeps the picture still on a rig that was posed at rest, whatever the new parent', () => {
    const next = random(11);
    const between = (a: number, b: number) => a + (b - a) * next();
    for (let i = 0; i < 300; i++) {
      const t = setup();
      t.cut([ARM, { id: 'leg', asset: image('legPx'), from: 'body', joint: { x: 90, y: 300 } }]);
      // Even scales: a turned part under an uneven one cannot be matched, and is refused (next test).
      for (const id of ['body', 'arm', 'leg']) {
        const k = between(0.4, 2);
        t.run(updatePart('kim', id, { rest: { rotation: between(-170, 170), scaleX: k, scaleY: k } }));
      }
      const before = rest(t.rig());
      t.cut([{ ...HAND, parentId: 'leg' }, { id: 'arm', parentId: next() < 0.5 ? 'leg' : null, joint: { x: between(0, 200), y: between(0, 400) } }]);
      const after = rest(t.rig());
      for (const id of ['body', 'arm', 'leg']) same(after.get(id), before.get(id), `case ${i}, ${id}`);
      same(after.get('hand'), before.get('arm'), `case ${i}, hand`);
    }
  });

  it('refuses a parent that would change the part’s shape', () => {
    const t = setup();
    t.cut([ARM, { id: 'leg', asset: image('legPx'), from: 'body' }]);
    t.run(updatePart('kim', 'leg', { rest: { scaleX: 3, scaleY: 0.5 } }));
    t.run(updatePart('kim', 'arm', { rest: { rotation: 40 } }));
    expect(t.refused([{ id: 'arm', parentId: 'leg' }])).toMatch(/would change shape/);
  });

  it('refuses loops with the reason, also among new parts (CHAR-11 AC3)', () => {
    const t = setup();
    expect(t.refused([{ ...ARM, parentId: 'hand' }, { ...HAND, parentId: 'arm' }])).toBe('A part cannot hang from one of its own children.');
    expect(t.refused([{ ...ARM, parentId: 'arm' }])).toBe('A part cannot be its own parent.');
    expect(t.refused([{ ...ARM, parentId: 'nobody' }])).toBe('That part no longer exists.');
    t.cut([ARM, HAND]);
    expect(t.refused([{ id: 'body', parentId: 'hand' }])).toBe('A part cannot hang from one of its own children.');
  });

  it('refuses parts that are not of this drawing, unknown sources, duplicates and too many parts', () => {
    const t = setup();
    expect(t.refused([{ ...ARM, asset: image('x', true, 100, 400) }])).toMatch(/not the same size/);
    expect(t.refused([{ ...ARM, from: 'gone' }])).toMatch(/no longer exists/);
    expect(t.refused([ARM, ARM])).toMatch(/listed twice/);
    expect(t.refused([{ id: 'new', from: 'body' }])).toMatch(/needs an image/);
    expect(t.refused([{ ...ARM, joint: { x: Number.NaN, y: 0 } }])).toMatch(/outside the drawing/);
    expect(t.refused(Array.from({ length: MAX_RIG_PARTS }, (_, i) => ({ ...ARM, id: `p${i}` })))).toMatch(/at most/);
    t.run(addSwapSet('kim', { set: { id: 'set', slot: 'mouth', name: 'Mouth' }, variants: [{ id: 'v', name: 'Rest', assetId: 'small', mouthShape: 'rest' }], part: { id: 'mouth', name: 'Mouth', parentId: 'body' } }, t.doc().entities.assets));
    expect(t.refused([{ id: 'mouth', asset: image('m') }])).toMatch(/set of images/);
    expect(t.refused([{ ...ARM, from: 'mouth' }])).toMatch(/set of images/);
  });

  it('a re-cut keeps the part’s ID, joint, limits, parent, children and keys (CHAR-10 AC5)', () => {
    const t = setup();
    t.cut([ARM, HAND]);
    t.run(updatePart('kim', 'arm', { rotationLimits: { min: -30, max: 160 } }));
    t.run(addCharacterLayer({ id: 'L', clipId: 'C', character: t.doc().entities.characters.kim!, size: { width: 200, height: 400 }, span: { start: 0, duration: secondsToTicks(1) } }));
    t.run(writePartProps('L', 'arm', { rotation: 90 }, 0, () => 'k1'));
    const { arm, hand } = t.rig().parts;
    const { anim } = t.doc().entities.layers.L!;
    t.cut([{ id: 'arm', asset: image('armPx2') }]);
    expect(t.rig().parts.arm).toEqual({ ...arm, assetId: 'armPx2' });
    expect(t.rig().parts.hand).toEqual(hand);
    expect(t.doc().entities.layers.L!.anim).toEqual(anim);
  });

  it('a re-cut keeps the image size; only the first framing, with its joint, may change it', () => {
    const t = setup();
    const small = image('framed', true, 100, 200);
    expect(t.refused([{ id: 'body', asset: small }])).toMatch(/not the same size/); // the old joint is on the old image
    t.cut([{ id: 'body', asset: small, joint: { x: 50, y: 100 } }, { ...ARM, asset: image('framedArm', true, 100, 200) }]);
    expect(t.rig().parts.body).toMatchObject({ assetId: 'framed', pivot: { x: 50, y: 100 } });
    expect(t.refused([{ id: 'arm', asset: image('x'), joint: { x: 1, y: 1 } }])).toMatch(/not the same size/);
    expect(t.refused([{ id: 'body', asset: image('y'), joint: { x: 1, y: 1 } }])).toMatch(/not the same size/);
  });

  it('a replaced image leaves only when the tool made it and nothing uses it', () => {
    const t = setup();
    t.cut([ARM, { id: 'leg', asset: image('armPx'), from: 'body' }]);
    t.cut([{ id: 'body', asset: image('bodyPx') }, { id: 'arm', asset: image('armPx2') }]);
    expect(t.doc().entities.assets.drawing).toBeDefined(); // imported
    expect(t.doc().entities.assets.armPx).toBeDefined(); // the leg still shows it
    t.cut([{ id: 'leg', asset: image('legPx') }]);
    expect(t.doc().entities.assets.armPx).toBeUndefined();
    t.s().undo();
    expect(t.doc().entities.assets.armPx).toBeDefined();
  });
});
