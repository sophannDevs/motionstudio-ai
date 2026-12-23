// DEV-211 (CHAR-10, CHAR-11): the cut-out tool's pixels, its own undo, and its Apply command. The browser's part of
// the work (decoding, saving, the screen) is checked in e2e/cutOut.e2e.test.ts.
import { describe, expect, it } from 'vitest';
import { CutWork, alphaOf, colourOf, connected, eachInOutline, eachInStroke, hexOf, over, visibleRect, type CutResult, type Pixels, type Point } from '../../src/shared/character';
import { CUT_OUT_ENGINE, NEW_PROJECT_DEFAULTS, newProjectDocument, secondsToTicks, validateProject, type Asset, type OpenedProject } from '../../src/shared/schema';
import { addCharacterLayer, createCharacter, cutOut, cutOutProblem, updatePart, writePartProps, type CutOut } from '../../src/shared/commands';
import { apply, rigMatrices } from '../../src/shared/evaluator';
import { createProjectStore } from '../../src/renderer/state/projectStore';

const W = 60;
const H = 80;
const rgba = (r: number, g: number, b: number, a = 255) => ((a << 24) | (b << 16) | (g << 8) | r) >>> 0;
const box = (x: number, y: number, w: number, h: number): Point[] => [{ x, y }, { x: x + w, y }, { x: x + w, y: y + h }, { x, y: y + h }];
/** A figure with a changing colour everywhere, a soft edge one pixel wide, and nothing outside it. */
function drawing(): Pixels {
  const data = new Uint32Array(W * H);
  for (let y = 5; y < 75; y++) for (let x = 5; x < 55; x++) data[y * W + x] = rgba(x * 4, y * 3, 90, x === 5 || x === 54 || y === 5 || y === 74 ? 100 : 255);
  return { width: W, height: H, data };
}
function start(isNew = true) {
  const source = drawing();
  const work = new CutWork(source, [{ part: { id: 'body', name: 'Body', joint: null, overlap: 0 }, data: source.data.slice() }], isNew);
  return { source, work };
}
/** The parts on top of each other, as at rest. */
function assembled(images: (id: string) => Uint32Array | undefined, order: readonly string[]): Uint32Array {
  const out = new Uint32Array(W * H);
  for (const id of order) {
    const d = images(id);
    if (d) for (let i = 0; i < out.length; i++) out[i] = over(d[i]!, out[i]!);
  }
  return out;
}
const snapshot = (w: CutWork) => JSON.stringify([w.parts, w.order, w.order.map((id) => [...(w.data(id) ?? [])])]);

describe('pixels', () => {
  it('an outline takes the pixels whose centre is inside, and two that share an edge share no pixel', () => {
    const count = new Uint8Array(W * H);
    eachInOutline(box(10, 10, 20, 7), W, H, (i) => count[i]!++);
    expect(count.reduce((a, b) => a + b)).toBe(140);
    const split = new Uint8Array(W * H);
    const a = { x: 0, y: 3.3 };
    const b = { x: 60, y: 71.7 };
    eachInOutline([{ x: 0, y: 0 }, { x: 60, y: 0 }, b, a], W, H, (i) => split[i]!++);
    eachInOutline([a, b, { x: 60, y: 80 }, { x: 0, y: 80 }], W, H, (i) => split[i]!++);
    expect(split.every((n) => n === 1)).toBe(true);
    eachInOutline([{ x: -50, y: -50 }, { x: 500, y: -50 }, { x: 500, y: 500 }], W, H, (i) => expect(i).toBeLessThan(W * H)); // cut at the edges
    eachInOutline([{ x: 0, y: 0 }, { x: 5, y: 5 }], W, H, () => expect.unreachable());
  });
  it('a stroke is round, joined, and stays on the image', () => {
    const hit = new Set<number>();
    eachInStroke({ x: -5, y: 40 }, { x: 30, y: 40 }, 3, W, H, (i) => hit.add(i));
    expect(hit.has(40 * W) && hit.has(40 * W + 29) && !hit.has(44 * W + 10) && !hit.has(40 * W + 40)).toBe(true);
    let dot = 0;
    eachInStroke({ x: 10.5, y: 10.5 }, { x: 10.5, y: 10.5 }, 0.5, W, H, () => dot++);
    expect(dot).toBe(1);
  });
  it('finds joined pixels of a similar colour only', () => {
    const p: Pixels = { width: 5, height: 1, data: Uint32Array.from([rgba(255, 255, 255), rgba(250, 250, 250), rgba(0, 0, 0), rgba(255, 255, 255), 0]) };
    expect(connected(p, { x: 0.5, y: 0.5 }, 5)).toEqual([0, 1]);
    expect(connected(p, { x: 0.5, y: 0.5 }, 2)).toEqual([0]);
    expect(connected(p, { x: 4.5, y: 0.5 }, 255)).toEqual([]);
    expect(connected(p, { x: 9, y: 0 }, 255)).toEqual([]);
  });
  it('colours survive as text, and blending keeps opaque and clear exact', () => {
    expect(hexOf(colourOf('#12abef'))).toBe('#12abef');
    expect(colourOf('#ff0000')).toBe(rgba(255, 0, 0));
    expect(over(rgba(1, 2, 3), rgba(9, 9, 9))).toBe(rgba(1, 2, 3));
    expect(over(0, rgba(9, 9, 9))).toBe(rgba(9, 9, 9));
    expect(over(rgba(255, 0, 0, 128), rgba(0, 0, 0))).toBe(rgba(128, 0, 0));
    expect(visibleRect({ width: 3, height: 2, data: Uint32Array.from([0, 0, 0, 0, 5 << 24, 0]) })).toEqual({ x: 1, y: 1, width: 1, height: 1 });
  });
});

describe('cutting (CHAR-10)', () => {
  it('moves whole pixels: the parts add up to exactly the drawing, soft edges included (AC2)', () => {
    const { source, work } = start();
    expect(work.cut('body', [{ x: 3, y: 12.2 }, { x: 22.7, y: 9 }, { x: 18, y: 51.4 }, { x: 2, y: 44 }], { id: 'arm', name: 'Arm', overlap: 0 })).toBe(true);
    expect(work.cut('arm', box(0, 35, 30, 30), { id: 'hand', name: 'Hand', overlap: 0 })).toBe(true);
    expect(work.cut('body', box(30, 0, 30, 25), { id: 'head', name: 'Head', overlap: 0 })).toBe(true);
    expect(work.order).toEqual(['body', 'arm', 'hand', 'head']); // each in front of what it was cut from
    expect(assembled((id) => work.data(id), work.order)).toEqual(source.data);
    for (let i = 0; i < source.data.length; i++) expect(work.order.filter((id) => alphaOf(work.data(id)![i]!) !== 0).length).toBe(alphaOf(source.data[i]!) === 0 ? 0 : 1);
    expect(work.cut('body', box(0, 0, 4, 4), { id: 'none', name: 'None', overlap: 0 })).toBe(false); // nothing there
    expect(work.parts.none).toBeUndefined();
  });

  it('every stroke, cut and change can be undone and redone (AC3)', () => {
    const { work } = start();
    const states = [snapshot(work)];
    const step = (run: () => unknown) => {
      run();
      states.push(snapshot(work));
      expect(work.changes).toBe(states.length - 1);
    };
    const stroke = (part: string, tool: 'erase' | 'restore' | 'paint') => () => {
      work.beginStroke(part, tool, { x: 10, y: 20 }, 4, rgba(200, 0, 0));
      work.strokeTo({ x: 25, y: 30 });
      work.strokeTo({ x: 12, y: 22 }); // over itself: still one step
      expect(work.endStroke()).toBe(true);
    };
    step(() => work.cut('body', box(5, 10, 15, 40), { id: 'arm', name: 'Arm', overlap: 3 }));
    step(stroke('body', 'paint'));
    step(stroke('arm', 'erase'));
    step(stroke('arm', 'restore'));
    step(() => work.clearArea('body', { x: 40, y: 40 }, 30));
    step(() => work.rename('arm', 'Left arm'));
    step(() => work.setJoint('arm', { x: 12, y: 14 }));
    step(() => work.setOverlap('arm', 6));
    step(() => work.move('arm', -1));
    step(() => work.setParent('arm', null));
    step(() => work.setParent('arm', 'body'));
    step(() => work.merge('arm'));
    for (let k = states.length - 2; k >= 0; k--) {
      expect(work.undo()).not.toBeNull();
      expect(snapshot(work)).toBe(states[k]);
    }
    expect(work.undo()).toBeNull();
    for (let k = 1; k < states.length; k++) {
      expect(work.redo()).not.toBeNull();
      expect(snapshot(work)).toBe(states[k]);
    }
    expect(work.redo()).toBeNull();
    work.undo();
    work.undo();
    work.rename('arm', 'Other'); // a new step ends what could be redone
    expect(work.redoLabel).toBeNull();
    expect(work.undoLabel).toBe('Rename “Left arm”');
  });

  it('a stroke that changes nothing is no step; repeated nudges are one', () => {
    const { work } = start();
    work.beginStroke('body', 'erase', { x: 1, y: 1 }, 1);
    expect(work.endStroke()).toBe(false);
    work.beginStroke('body', 'restore', { x: 30, y: 30 }, 5);
    expect(work.endStroke()).toBe(false);
    for (const x of [1, 2, 3]) work.setJoint('body', { x, y: 5 }, true);
    expect(work.changes).toBe(1);
    work.undo();
    expect(work.parts.body!.joint).toBeNull();
  });

  it('refuses a loop with the reason; merging gives pixels and children to the parent (CHAR-11 AC3)', () => {
    const { source, work } = start();
    work.cut('body', box(5, 10, 15, 40), { id: 'arm', name: 'Arm', overlap: 0 });
    work.cut('arm', box(5, 35, 15, 15), { id: 'hand', name: 'Hand', overlap: 0 });
    expect(work.setParent('arm', 'hand')).toMatch(/own children/);
    expect(work.setParent('arm', 'arm')).toMatch(/own parent/);
    expect(work.mergeProblem('body')).toMatch(/hangs from nothing/);
    expect(work.merge('arm')).toBe(true);
    expect(work.parts.hand!.parentId).toBe('body');
    expect(assembled((id) => work.data(id), work.order)).toEqual(source.data);
  });

  it('an empty part is found, and can be removed', () => {
    const { work } = start();
    expect(work.mergeProblem('body')).toMatch(/hangs from nothing/);
    work.cut('body', box(0, 0, W, H), { id: 'all', name: 'All', overlap: 0 });
    expect(work.emptyParts().map((p) => p.id)).toEqual(['body']);
    expect(work.merge('body')).toBe(true);
    expect(work.parts.all!.parentId).toBeUndefined();
    work.beginStroke('all', 'erase', { x: 30, y: 40 }, 200);
    work.endStroke();
    expect(work.mergeProblem('all')).toMatch(/at least one part/);
  });
});

describe('the overlap at a joint (CHAR-11)', () => {
  it('fills both sides without changing the picture at rest', () => {
    const { source, work } = start();
    work.cut('body', box(0, 0, 20, H), { id: 'arm', name: 'Arm', overlap: 8 });
    work.cut('body', box(15, 0, 45, 20), { id: 'head', name: 'Head', overlap: 0 });
    work.beginStroke('body', 'paint', { x: 25, y: 10 }, 6, rgba(9, 9, 9)); // hidden behind the head
    work.endStroke();
    work.setJoint('arm', { x: 20, y: 22 });
    const baked = work.withOverlaps();
    const at = (x: number, y: number) => y * W + x;
    expect(baked.get('body')![at(17, 24)]).toBe(source.data[at(17, 24)]);
    expect(baked.get('arm')![at(23, 24)]).toBe(source.data[at(23, 24)]);
    expect(baked.get('arm')![at(23, 18)]).toBe(0); // the head shows there: its pixels and the paint behind it stay out
    expect(baked.get('head')).toBe(work.data('head'));
    expect(assembled((id) => baked.get(id), work.order)).toEqual(assembled((id) => work.data(id), work.order));
    expect(work.data('body')![at(17, 24)]).toBe(0); // the work itself is not changed
  });

  it('copies nothing over a part it cannot see, such as a mouth set between the two', () => {
    const { source, work } = start();
    work.cut('body', box(0, 0, 20, H), { id: 'arm', name: 'Arm', overlap: 0 });
    const part = (id: string, more: object = {}) => ({ id, name: id, joint: { x: 20, y: 22 }, overlap: 0, ...more });
    const again = new CutWork(source, [
      { part: part('body'), data: work.data('body')!.slice() },
      { part: part('mouth', { parentId: 'body', locked: 'It shows a set of images.' }) },
      { part: part('arm', { parentId: 'body' }), data: work.data('arm')!.slice() },
    ], false);
    again.setOverlap('arm', 8);
    const baked = again.withOverlaps();
    const at = (x: number, y: number) => y * W + x;
    expect(baked.get('body')![at(17, 24)]).toBe(source.data[at(17, 24)]); // behind the mouth: safe
    expect(baked.get('arm')![at(23, 24)]).toBe(0); // in front of it: it could cover the mouth
  });
});

it('a part turned in Rigging is not merged, because its pixels would jump back', () => {
  const { source, work } = start();
  work.cut('body', box(0, 0, 20, H), { id: 'arm', name: 'Arm', overlap: 0 });
  const again = new CutWork(source, ['body', 'arm'].map((id) => ({ part: { id, name: id, joint: null, overlap: 0, pose: id, ...(id === 'arm' ? { parentId: 'body' } : {}) }, data: work.data(id)!.slice() })), false);
  expect(again.mergeProblem('arm')).toMatch(/turned or moved/);
  expect(again.merge('arm')).toBe(false);
  again.cut('arm', box(0, 40, 20, 40), { id: 'hand', name: 'Hand', overlap: 0 }); // the same pose as the arm
  expect(again.merge('hand')).toBe(true);
  // A part cut from a part that is merged away takes its pose from where the pixels first were, not from the first part.
  again.cut('arm', box(0, 40, 20, 40), { id: 'forearm', name: 'Forearm', overlap: 0 });
  again.cut('forearm', box(0, 60, 20, 20), { id: 'palm', name: 'Palm', overlap: 0 });
  expect(again.merge('forearm')).toBe(true);
  expect(again.result().parts.find((p) => p.id === 'palm')).toMatchObject({ from: 'arm', parentId: 'arm' });
  // All of the turned arm becomes a new part, and the empty arm is removed: the new part keeps the turn.
  again.cut('arm', box(0, 0, W, H), { id: 'sleeve', name: 'Sleeve', overlap: 0 });
  expect(again.isEmpty('arm')).toBe(true);
  expect(again.merge('arm')).toBe(true);
  expect(again.result().parts.find((p) => p.id === 'sleeve')).toMatchObject({ from: 'arm', parentId: 'body' });
});

function asset(id: string, made = true, w = W, h = H): Asset {
  return {
    id, kind: 'image', name: `${id}.png`, storage: 'copied', path: `assets/images/${id}.png`, sizeBytes: 10, sha256: 'a'.repeat(64), mime: 'image/png',
    image: { width: w, height: h, hasAlpha: true },
    origin: made ? { kind: 'generated', engine: CUT_OUT_ENGINE } : { kind: 'import' },
    importedAt: '2026-12-23T09:00:00.000Z',
  };
}
/** What the screen does after it has saved the images. */
const saved = (r: CutResult, tag: string, source?: Asset): CutOut => ({
  rootPartId: 'body',
  parts: r.parts.map(({ needsImage, ...p }) => ({ ...p, ...(needsImage ? { asset: asset(`${p.id}_${tag}`) } : {}) })),
  removed: r.removed,
  order: r.order,
  ...(source ? { source } : {}),
});
function project(kind: 'static' | 'cutout') {
  const store = createProjectStore();
  const document = newProjectDocument({ ids: { project: 'p', scene: 's1', camera: 'cam' }, name: 'T', settings: NEW_PROJECT_DEFAULTS.settings, now: '2026-12-23T09:00:00.000Z', appVersion: '0.1.0' });
  document.entities.assets.photo = asset('photo', false, 300, 200);
  store.getState().load({ projectId: 'p', session: 's', displayName: 'T', document, revision: 1, availability: {} } as unknown as OpenedProject);
  const s = () => store.getState();
  s().apply('New', createCharacter({ id: 'kim', name: 'Kim', kind, asset: document.entities.assets.photo, speakerColor: '#9DB8FF', rootPartId: 'body' }));
  const kim = () => s().doc!.entities.characters.kim!;
  const run = (input: CutOut) => {
    expect(cutOutProblem(s().doc!, 'kim', input)).toBeNull();
    expect(s().apply('Cut out “Kim”', cutOut('kim', input))).toBe(true);
    const r = validateProject(s().doc!);
    expect(r.ok ? [] : r.problems).toEqual([]);
  };
  return { s, kim, run };
}

describe('Apply (CHAR-10 AC3, AC5)', () => {
  it.each(['static', 'cutout'] as const)('makes a %s character a rig from one framed drawing, in one undo step', (kind) => {
    const p = project(kind);
    const before = p.s().doc!;
    const { work } = start();
    work.cut('body', box(5, 10, 15, 40), { id: 'arm', name: 'Arm', overlap: 0 });
    work.cut('arm', box(5, 35, 15, 15), { id: 'hand', name: 'Hand', overlap: 0 });
    work.setJoint('arm', { x: 12, y: 14 });
    work.setJoint('hand', { x: 12, y: 36 });
    const r = work.result();
    expect([...r.images.keys()].sort()).toEqual(['arm', 'body', 'hand']);
    p.run(saved(r, '1', asset('framed')));
    const { rig, imageAssetId } = p.kim();
    expect(p.kim().kind).toBe('cutout');
    expect(imageAssetId).toBe('framed');
    expect(p.s().doc!.entities.assets.photo).toBeDefined(); // the original stays in the Library
    expect(rig!.drawOrder).toEqual(['body', 'arm', 'hand']);
    expect(rig!.parts.hand).toMatchObject({ parentId: 'arm', assetId: 'hand_1', pivot: { x: 12, y: 36 } });
    for (const m of rigMatrices(rig!, undefined, 0).values()) expect(apply(m, 7, 9)).toEqual({ x: expect.closeTo(7, 6), y: expect.closeTo(9, 6) });
    p.s().undo();
    expect(p.s().doc).toEqual(before);
    p.s().redo();
    expect(p.kim().imageAssetId).toBe('framed');
  });

  it('a later cut saves only what changed, keeps IDs and keys, and drops images nothing uses (AC5)', () => {
    const p = project('cutout');
    const first = start().work;
    first.cut('body', box(5, 10, 15, 40), { id: 'arm', name: 'Arm', overlap: 0 });
    first.cut('body', box(30, 6, 20, 20), { id: 'head', name: 'Head', overlap: 0 });
    p.run(saved(first.result(), '1', asset('framed')));
    p.s().apply('Limit', updatePart('kim', 'arm', { rotationLimits: { min: -30, max: 160 }, rest: { rotation: 20 } })); // posed in Rigging
    p.s().apply('Layer', addCharacterLayer({ id: 'L', clipId: 'C', character: p.kim(), size: { width: W, height: H }, span: { start: 0, duration: secondsToTicks(1) } }));
    p.s().apply('Key', writePartProps('L', 'arm', { rotation: 90 }, 0, () => 'k1'));
    const { anim } = p.s().doc!.entities.layers.L!;
    const { arm } = p.kim().rig!.parts;
    const rest = rigMatrices(p.kim().rig!, undefined, 0);

    const again = new CutWork(drawing(), first.order.map((id) => ({ part: { ...first.parts[id]!, joint: { ...p.kim().rig!.parts[id]!.pivot } }, data: first.data(id)!.slice() })), false);
    again.cut('arm', box(5, 35, 15, 15), { id: 'hand', name: 'Hand', overlap: 0 });
    again.setParent('head', 'arm');
    const r = again.result();
    expect([...r.images.keys()].sort()).toEqual(['arm', 'hand']);
    p.run(saved(r, '2'));
    const { rig } = p.kim();
    expect(rig!.parts.arm).toEqual({ ...arm, assetId: 'arm_2' });
    expect(p.s().doc!.entities.layers.L!.anim).toEqual(anim);
    expect(p.s().doc!.entities.assets.arm_1).toBeUndefined();
    expect(p.s().doc!.entities.assets.head_1).toBeDefined();
    const now = rigMatrices(rig!, undefined, 0);
    for (const [id, like] of [['body', 'body'], ['arm', 'arm'], ['hand', 'arm'], ['head', 'head']] as const) {
      const a = apply(now.get(id)!, 50, 70);
      const b = apply(rest.get(like)!, 50, 70);
      expect(Math.hypot(a.x - b.x, a.y - b.y), id).toBeLessThan(1e-6); // nothing jumped
    }
  });

  it('merging a saved part removes it, its keys and its image, and its children stay where they were', () => {
    const p = project('cutout');
    const first = start().work;
    first.cut('body', box(5, 10, 15, 40), { id: 'arm', name: 'Arm', overlap: 0 });
    first.cut('arm', box(5, 35, 15, 15), { id: 'hand', name: 'Hand', overlap: 0 });
    p.run(saved(first.result(), '1', asset('framed')));
    const rest = rigMatrices(p.kim().rig!, undefined, 0).get('hand')!;
    const again = new CutWork(drawing(), first.order.map((id) => ({ part: { ...first.parts[id]!, joint: { ...p.kim().rig!.parts[id]!.pivot } }, data: first.data(id)!.slice() })), false);
    again.cut('arm', box(5, 10, 15, 5), { id: 'cuff', name: 'Cuff', overlap: 0 });
    again.merge('arm');
    p.run(saved(again.result(), '2'));
    expect(p.kim().rig!.drawOrder).toEqual(['body', 'hand', 'cuff']); // in front of what was cut from the arm before
    expect(p.kim().rig!.parts.hand!.parentId).toBe('body');
    expect(p.kim().rig!.parts.cuff!.parentId).toBe('body');
    expect(p.s().doc!.entities.assets.arm_1).toBeUndefined();
    const now = rigMatrices(p.kim().rig!, undefined, 0).get('hand')!;
    now.forEach((v, i) => expect(v).toBeCloseTo(rest[i]!, 6));
  });

  it('works when Body itself is cut away on the first Apply, and when merges leave no simple order', () => {
    const p = project('static');
    const { work } = start();
    work.cut('body', box(0, 0, W, H), { id: 'a', name: 'A', overlap: 0 });
    work.cut('a', box(5, 5, 20, 70), { id: 'b', name: 'B', overlap: 0 });
    work.cut('b', box(5, 5, 20, 20), { id: 'c', name: 'C', overlap: 0 });
    work.merge('body'); // empty
    work.setParent('c', 'a');
    work.setParent('b', 'c');
    expect(work.merge('b')).toBe(true); // c was cut from b
    p.run(saved(work.result(), '1', asset('framed')));
    expect(p.kim().rig!.drawOrder).toEqual(['a', 'c']);
    expect(p.kim().rig!.parts.a!.parentId).toBeUndefined();
    expect(Object.keys(p.s().doc!.entities.assets).sort()).toEqual(['a_1', 'c_1', 'framed', 'photo']);
  });

  it('refuses when the character changed meanwhile, and then changes nothing', () => {
    const p = project('cutout');
    const { work } = start();
    work.cut('body', box(5, 10, 15, 40), { id: 'arm', name: 'Arm', overlap: 0 });
    const input = { ...saved(work.result(), '1', asset('framed')), order: ['body'] };
    const before = p.s().doc!;
    expect(cutOutProblem(before, 'kim', input)).toMatch(/have changed/);
    expect(p.s().apply('Cut', cutOut('kim', input))).toBe(false);
    expect(p.s().doc).toBe(before);
  });
});
