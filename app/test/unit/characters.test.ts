// DEV-100 (CHAR-01 to CHAR-04, CHAR-06, CHAR-07): character commands, each one undo step that keeps the
// project valid; re-parenting refuses cycles; part edits clamp to rotation limits; swap keys are hold keys;
// readiness follows CHARACTER_ENGINE §7.
import { describe, expect, it } from 'vitest';
import { MAX_RIG_PARTS, NEW_PROJECT_DEFAULTS, TIMEBASE, newProjectDocument, secondsToTicks, serializeProject, validateProject, type Asset, type OpenedProject, type ProjectDocument } from '../../src/shared/schema';
import {
  addCharacterLayer,
  addPart,
  addPartProblem,
  addSwapSet,
  addVariant,
  characterNameProblem,
  characterScenes,
  convertToCutout,
  createCharacter,
  deleteCharacter,
  deleteKeys,
  duplicateCharacter,
  keysOf,
  moveInDrawOrder,
  partValueAt,
  removePart,
  removeSwapSet,
  removeVariant,
  renameCharacter,
  reparentPart,
  reparentProblem,
  setDefaultVariant,
  setKeyEase,
  setSwapAt,
  uniqueCharacterName,
  updatePart,
  updateVariant,
  writePartProps,
  EXPRESSIONS,
  MOUTH_SHAPES,
} from '../../src/shared/commands';
import { characterReadiness, readinessLabel } from '../../src/shared/character';
import { characterContentSize, evaluate, sceneStarts, type EvalContext } from '../../src/shared/evaluator';

const sceneAt = (doc: ProjectDocument, t: number) => {
  const s = sceneStarts(doc).find((x) => x.start <= t && t < x.start + x.duration)!;
  return { id: s.id, start: s.start, duration: s.duration };
};
import { createProjectStore } from '../../src/renderer/state/projectStore';
import { usedAssets } from '../../src/shared/export';

const FRAME = TIMEBASE / 30;
const ctx: EvalContext = { purpose: 'editor', textMetrics: () => ({ width: 0, height: 0 }), missing: new Set() };

function asset(id: string, w = 100, h = 200, hasAlpha = true): Asset {
  return {
    id,
    kind: 'image',
    name: `${id}.png`,
    storage: 'copied',
    path: `assets/images/${id}.png`,
    sizeBytes: 10,
    sha256: 'a'.repeat(64),
    mime: 'image/png',
    image: { width: w, height: h, hasAlpha },
    origin: { kind: 'import' },
    importedAt: '2026-12-13T09:00:00.000Z',
  };
}

function setup() {
  const store = createProjectStore();
  const document = newProjectDocument({ ids: { project: 'p', scene: 's1', camera: 'cam' }, name: 'T', settings: NEW_PROJECT_DEFAULTS.settings, now: '2026-12-13T09:00:00.000Z', appVersion: '0.1.0' });
  document.entities.scenes.s2 = { id: 's2', title: 'Scene 2', duration: secondsToTicks(5) };
  document.order.scenes.push('s2');
  for (const a of [asset('body', 200, 400), asset('arm', 40, 140), asset('head', 120, 120), asset('m1', 60, 20), asset('m2', 60, 40), asset('flat', 50, 50, false)]) document.entities.assets[a.id] = a;
  const opened = { projectId: 'p', session: 's', displayName: 'T', document, revision: 1, availability: {} } as unknown as OpenedProject;
  store.getState().load(opened);
  const s = () => store.getState();
  const doc = () => s().doc!;
  const valid = () => {
    const r = validateProject(doc());
    expect(r.ok ? [] : r.problems).toEqual([]);
  };
  let n = 0;
  const ids = () => `k${++n}`;
  const run = (label: string, recipe: Parameters<ReturnType<typeof s>['apply']>[1]) => {
    expect(s().apply(label, recipe)).toBe(true);
    valid();
  };
  /** A refused edit changes nothing, so the store records no step. */
  const noop = (recipe: Parameters<ReturnType<typeof s>['apply']>[1]) => expect(s().apply('No-op', recipe)).toBe(false);
  return { s, doc, valid, ids, run, noop };
}

/** Alex, a cut-out with a body, an arm hanging from it and a head. */
function withAlex() {
  const t = setup();
  t.run('New', createCharacter({ id: 'alex', name: 'Alex', kind: 'cutout', asset: t.doc().entities.assets.body!, speakerColor: '#9DB8FF', rootPartId: 'body' }));
  t.run('Arm', addPart('alex', { id: 'arm', name: 'Arm', asset: t.doc().entities.assets.arm!, parentId: 'body' }));
  t.run('Head', addPart('alex', { id: 'head', name: 'Head', asset: t.doc().entities.assets.head!, parentId: 'body' }));
  return t;
}

describe('character records (CHAR-01)', () => {
  it('creates Static and Cut-out characters from an image; a cut-out starts with the image as its root part', () => {
    const t = setup();
    t.run('New', createCharacter({ id: 'kim', name: ' Teacher Kim ', kind: 'static', asset: t.doc().entities.assets.body!, speakerColor: '#36CFC0', rootPartId: 'unused' }));
    t.run('New', createCharacter({ id: 'alex', name: 'Alex', kind: 'cutout', asset: t.doc().entities.assets.body!, speakerColor: '#9DB8FF', rootPartId: 'root' }));
    const kim = t.doc().entities.characters.kim!;
    expect(kim).toMatchObject({ name: 'Teacher Kim', kind: 'static', imageAssetId: 'body' });
    expect(kim.rig).toBeUndefined();
    const rig = t.doc().entities.characters.alex!.rig!;
    expect(rig.drawOrder).toEqual(['root']);
    expect(rig.parts.root).toMatchObject({ assetId: 'body', pivot: { x: 100, y: 200 }, rest: { x: 100, y: 200, rotation: 0, scaleX: 1, scaleY: 1 } });
  });

  it('renames, duplicates and deletes, each one undo step; undoing all restores the start exactly', () => {
    const t = withAlex();
    const start = serializeProject(t.doc());
    expect(uniqueCharacterName(t.doc(), 'alex')).toBe('alex 2');
    t.run('Rename', renameCharacter('alex', 'Alexa'));
    t.noop(renameCharacter('alex', '   ')); // refused: the name stays
    t.run('Kim', createCharacter({ id: 'kim', name: uniqueCharacterName(t.doc(), 'Alexa'), kind: 'static', asset: t.doc().entities.assets.head!, speakerColor: '#36CFC0', rootPartId: 'x' }));
    expect(t.doc().entities.characters.kim!.name).toBe('Alexa 2');
    expect(characterNameProblem(t.doc(), 'kim', 'ALEXA')).toMatch(/already called/);
    t.noop(renameCharacter('kim', 'alexa')); // refused: names are unique
    expect(t.doc().entities.characters.alex!.name).toBe('Alexa');
    t.run('Duplicate', duplicateCharacter('alex', 'alex2', 'Alexa copy'));
    expect(t.doc().entities.characters.alex2!.rig).toEqual(t.doc().entities.characters.alex!.rig);
    t.run('Delete', deleteCharacter('alex'));
    expect(t.doc().entities.characters.alex).toBeUndefined();
    for (let i = 0; i < 4; i++) t.s().undo();
    expect(serializeProject(t.doc())).toBe(start);
  });

  it('deleting a character used in scenes removes its layers and clips too, as one undo step (decision 5)', () => {
    const t = withAlex();
    const scene2 = sceneAt(t.doc(), secondsToTicks(12))!;
    expect(scene2).toEqual({ id: 's2', start: secondsToTicks(10), duration: secondsToTicks(5) });
    t.run('Add', addCharacterLayer({ id: 'L1', clipId: 'C1', character: t.doc().entities.characters.alex!, size: { width: 200, height: 400 }, span: scene2 }));
    expect(characterScenes(t.doc(), 'alex')).toEqual(['Scene 2']);
    const before = serializeProject(t.doc());
    t.run('Delete', deleteCharacter('alex'));
    expect(t.doc().entities.layers.L1).toBeUndefined();
    expect(t.doc().entities.clips.C1).toBeUndefined();
    expect(t.doc().order.visualRoot).toEqual(['cam']);
    t.s().undo();
    expect(serializeProject(t.doc())).toBe(before);
  });

  it('converts Static to Cut-out in one step, the image becoming the root part', () => {
    const t = setup();
    t.run('New', createCharacter({ id: 'kim', name: 'Kim', kind: 'static', asset: t.doc().entities.assets.head!, speakerColor: '#36CFC0', rootPartId: 'x' }));
    t.run('Convert', convertToCutout('kim', 'root'));
    const kim = t.doc().entities.characters.kim!;
    expect(kim.kind).toBe('cutout');
    expect(kim.rig!.parts.root).toMatchObject({ assetId: 'head', pivot: { x: 60, y: 60 } });
    t.s().undo();
    expect(t.doc().entities.characters.kim!.kind).toBe('static');
  });
});

describe('parts and hierarchy (CHAR-02)', () => {
  it('a new part has its pivot at its image centre and starts at its parent pivot, in front', () => {
    const { doc } = withAlex();
    const rig = doc().entities.characters.alex!.rig!;
    expect(rig.parts.arm).toMatchObject({ parentId: 'body', pivot: { x: 20, y: 70 }, rest: { x: 100, y: 200 } });
    expect(rig.drawOrder).toEqual(['body', 'arm', 'head']);
  });

  it('re-parenting is undoable and refuses cycles (AC4)', () => {
    const t = withAlex();
    const rig = () => t.doc().entities.characters.alex!.rig!;
    expect(reparentProblem(rig(), 'body', 'arm')).toMatch(/own children/);
    expect(reparentProblem(rig(), 'arm', 'arm')).toMatch(/own parent/);
    expect(reparentProblem(rig(), 'arm', 'head')).toBeNull();
    t.noop(reparentPart('alex', 'body', 'arm')); // refused by the recipe as well
    expect(rig().parts.body!.parentId).toBeUndefined();
    t.run('Re-parent', reparentPart('alex', 'arm', 'head'));
    expect(rig().parts.arm!.parentId).toBe('head');
    t.s().undo();
    expect(rig().parts.arm!.parentId).toBe('body');
    t.run('Unparent', reparentPart('alex', 'arm', null));
    expect(rig().parts.arm!.parentId).toBeUndefined();
  });

  it('edits pivots, limits and the rest pose; a rest rotation is clamped to the limits', () => {
    const t = withAlex();
    t.run('Limits', updatePart('alex', 'arm', { rotationLimits: { min: 120, max: -90 } }));
    expect(t.doc().entities.characters.alex!.rig!.parts.arm!.rotationLimits).toEqual({ min: -90, max: 120 });
    t.run('Rest', updatePart('alex', 'arm', { pivot: { x: 20, y: 10 }, rest: { rotation: 200, scaleX: 0 } }));
    const arm = t.doc().entities.characters.alex!.rig!.parts.arm!;
    expect(arm.pivot).toEqual({ x: 20, y: 10 });
    expect(arm.rest.rotation).toBe(120);
    expect(arm.rest.scaleX).toBeGreaterThan(0);
    t.run('No limits', updatePart('alex', 'arm', { rotationLimits: null }));
    expect(t.doc().entities.characters.alex!.rig!.parts.arm!.rotationLimits).toBeUndefined();
  });

  it('removing a part moves its children up and drops its keys; draw order can change', () => {
    const t = withAlex();
    t.run('Hand', addPart('alex', { id: 'hand', name: 'Hand', asset: t.doc().entities.assets.head!, parentId: 'arm' }));
    t.run('Add', addCharacterLayer({ id: 'L1', clipId: 'C1', character: t.doc().entities.characters.alex!, size: { width: 200, height: 400 }, span: { start: 0, duration: secondsToTicks(10) } }));
    t.run('Key', writePartProps('L1', 'arm', { rotation: 30 }, 0, t.ids));
    expect(Object.keys(t.doc().entities.layers.L1!.anim)).toEqual(['part.arm.rotation']);
    t.run('Back', moveInDrawOrder('alex', 'head', 0));
    expect(t.doc().entities.characters.alex!.rig!.drawOrder).toEqual(['head', 'body', 'arm', 'hand']);
    t.run('Remove', removePart('alex', 'arm'));
    const rig = t.doc().entities.characters.alex!.rig!;
    expect(rig.parts.hand!.parentId).toBe('body');
    expect(rig.drawOrder).toEqual(['head', 'body', 'hand']);
    expect(t.doc().entities.layers.L1!.anim).toEqual({});
  });

  it(`refuses more than ${MAX_RIG_PARTS} parts`, () => {
    const t = withAlex();
    for (let i = 3; i < MAX_RIG_PARTS; i++) t.run('Part', addPart('alex', { id: `p${i}`, name: 'P', asset: t.doc().entities.assets.head! }));
    expect(Object.keys(t.doc().entities.characters.alex!.rig!.parts)).toHaveLength(MAX_RIG_PARTS);
    expect(addPartProblem(t.doc(), 'alex')).toMatch(/at most 64/);
    t.noop(addPart('alex', { id: 'over', name: 'P', asset: t.doc().entities.assets.head! }));
    expect(t.doc().entities.characters.alex!.rig!.parts.over).toBeUndefined();
  });

  it('part edits in a scene are keys added to the rest pose, rotation clamped to the limits (AC3)', () => {
    const t = withAlex();
    t.run('Limits', updatePart('alex', 'arm', { rotationLimits: { min: -90, max: 120 }, rest: { rotation: 10 } }));
    t.run('Add', addCharacterLayer({ id: 'L1', clipId: 'C1', character: t.doc().entities.characters.alex!, size: { width: 200, height: 400 }, span: { start: 0, duration: secondsToTicks(10) } }));
    t.run('Turn', writePartProps('L1', 'arm', { rotation: 500, x: 110 }, 15 * FRAME, t.ids));
    const l = t.doc().entities.layers.L1!;
    expect(l.anim['part.arm.rotation']!.keys).toMatchObject([{ t: 15 * FRAME, value: 110, ease: 'linear' }]);
    expect(l.anim['part.arm.x']!.keys[0]!.value).toBe(10);
    const arm = t.doc().entities.characters.alex!.rig!.parts.arm!;
    expect(partValueAt(l, arm, 'rotation', 15 * FRAME)).toBe(120);
    expect(partValueAt(l, arm, 'x', 0)).toBe(110);
    // Removing the last part key leaves no base value behind (the schema has none for parts).
    t.run('Delete keys', deleteKeys(keysOf(t.doc(), ['L1'])));
    expect(t.doc().entities.layers.L1!.anim).toEqual({});
    expect(t.doc().entities.layers.L1!.base).not.toHaveProperty('part.arm.rotation');
  });
});

describe('swap sets (CHAR-03, CHAR-04)', () => {
  function withMouth() {
    const t = withAlex();
    t.run('Mouths', addSwapSet('alex', { set: { id: 'mouth', slot: 'mouth', name: 'Mouth' }, variants: [{ id: 'rest', name: 'Rest', assetId: 'm1', mouthShape: 'rest' }], part: { id: 'mouthPart', name: 'Mouth', parentId: 'head' } }, t.doc().entities.assets));
    t.run('Open', addVariant('alex', 'mouth', { id: 'ai', name: 'AI', assetId: 'm2', mouthShape: 'AI' }));
    t.run('Add', addCharacterLayer({ id: 'L1', clipId: 'C1', character: t.doc().entities.characters.alex!, size: { width: 200, height: 400 }, span: { start: 0, duration: secondsToTicks(10) } }));
    return t;
  }

  it('a hold key swaps the image at exactly its frame (AC1); swap keys stay hold keys', () => {
    const t = withMouth();
    t.run('Swap', setSwapAt('L1', 'mouth', 'ai', 10 * FRAME, t.ids));
    t.noop(setSwapAt('L1', 'mouth', 'nope', 20 * FRAME, t.ids)); // unknown variant: refused
    const track = t.doc().entities.layers.L1!.anim['swap.mouth']!;
    expect(track.keys).toMatchObject([{ t: 10 * FRAME, value: 'ai', ease: 'hold' }]);
    t.noop(setKeyEase(keysOf(t.doc(), ['L1']), 'linear'));
    expect(t.doc().entities.layers.L1!.anim['swap.mouth']!.keys[0]!.ease).toBe('hold');
    const mouthAt = (f: number) => evaluate(t.doc(), f * FRAME, ctx).items.find((i) => i.partId === 'mouthPart')!.content;
    expect(mouthAt(9)).toMatchObject({ kind: 'image', assetId: 'm1' });
    expect(mouthAt(10)).toMatchObject({ kind: 'image', assetId: 'm2' });
  });

  it('variants change their default, tags and image; removing one drops its keys; a set can go with its part', () => {
    const t = withMouth();
    t.run('Swap', setSwapAt('L1', 'mouth', 'ai', 10 * FRAME, t.ids));
    t.run('Default', setDefaultVariant('alex', 'mouth', 'ai'));
    t.run('Tag', updateVariant('alex', 'mouth', 'ai', { name: 'Open', mouthShape: 'O' }));
    const set = () => t.doc().entities.characters.alex!.rig!.swapSets.mouth!;
    expect(set().defaultVariantId).toBe('ai');
    expect(set().variants[1]).toMatchObject({ name: 'Open', mouthShape: 'O' });
    t.run('Remove', removeVariant('alex', 'mouth', 'ai'));
    expect(set().defaultVariantId).toBe('rest');
    expect(t.doc().entities.layers.L1!.anim['swap.mouth']).toBeUndefined();
    t.noop(removeVariant('alex', 'mouth', 'rest')); // the last variant stays
    expect(set().variants).toHaveLength(1);
    t.run('Remove set', removeSwapSet('alex', 'mouth'));
    // The part stays, showing the set's default image.
    expect(t.doc().entities.characters.alex!.rig!.parts.mouthPart).toMatchObject({ assetId: 'm1' });
    expect(t.doc().entities.characters.alex!.rig!.parts.mouthPart!.swapSetId).toBeUndefined();
    expect(t.doc().entities.characters.alex!.rig!.swapSets).toEqual({});
  });

  it('a pose set can take over an existing part (sprite poses, CHARACTER_ENGINE §2)', () => {
    const t = withAlex();
    t.run('Poses', addSwapSet('alex', { set: { id: 'pose', slot: 'pose', name: 'Pose' }, variants: [{ id: 'stand', name: 'Stand', assetId: 'body' }, { id: 'wave', name: 'Wave', assetId: 'head' }], part: { partId: 'body' } }, t.doc().entities.assets));
    const body = t.doc().entities.characters.alex!.rig!.parts.body!;
    expect(body.assetId).toBeUndefined();
    expect(body.swapSetId).toBe('pose');
  });

  it('knows the design’s 8 expressions and 7 mouth shapes, in order', () => {
    expect(EXPRESSIONS).toEqual(['neutral', 'happy', 'sad', 'surprised', 'angry', 'thinking', 'serious', 'wink']);
    expect(MOUTH_SHAPES).toEqual(['rest', 'AI', 'E', 'O', 'U', 'MBP', 'FV']);
  });

  it('a pose set swaps the whole image at exactly its key frame, and export lists every pose (CHAR-04 AC1)', () => {
    const t = withAlex();
    t.run('Poses', addSwapSet('alex', { set: { id: 'pose', slot: 'pose', name: 'Poses' }, variants: [{ id: 'stand', name: 'Stand', assetId: 'body' }, { id: 'wave', name: 'Wave', assetId: 'flat' }], part: { partId: 'body' } }, t.doc().entities.assets));
    t.run('Add', addCharacterLayer({ id: 'L1', clipId: 'C1', character: t.doc().entities.characters.alex!, size: { width: 200, height: 400 }, span: { start: 0, duration: secondsToTicks(10) } }));
    t.run('Wave', setSwapAt('L1', 'pose', 'wave', 12 * FRAME, t.ids));
    t.run('Stand', setSwapAt('L1', 'pose', 'stand', 20 * FRAME, t.ids));
    const bodyAt = (f: number) => evaluate(t.doc(), f * FRAME, ctx).items.find((i) => i.partId === 'body')!.content;
    expect(bodyAt(11)).toMatchObject({ assetId: 'body' });
    expect(bodyAt(12)).toMatchObject({ assetId: 'flat' });
    expect(bodyAt(19)).toMatchObject({ assetId: 'flat' });
    expect(bodyAt(20)).toMatchObject({ assetId: 'body' });
    expect([...usedAssets(t.doc(), 0, secondsToTicks(10))]).toEqual(expect.arrayContaining(['body', 'flat']));
  });

  it('an expression set swaps at exactly its key frame, the same for editor and export (CHAR-03 AC1, AC2)', () => {
    const t = withAlex();
    t.run('Faces', addSwapSet('alex', { set: { id: 'faces', slot: 'expression', name: 'Expressions' }, variants: [{ id: 'n', name: 'Neutral', assetId: 'm1', expression: 'neutral' }, { id: 'h', name: 'Happy', assetId: 'm2', expression: 'happy' }], part: { id: 'face', name: 'Face', parentId: 'head' } }, t.doc().entities.assets));
    t.run('Add', addCharacterLayer({ id: 'L1', clipId: 'C1', character: t.doc().entities.characters.alex!, size: { width: 200, height: 400 }, span: { start: 0, duration: secondsToTicks(10) } }));
    t.run('Happy', setSwapAt('L1', 'faces', 'h', 7 * FRAME, t.ids));
    for (const purpose of ['editor', 'export'] as const) {
      const faceAt = (f: number) => evaluate(t.doc(), f * FRAME, { ...ctx, purpose }).items.find((i) => i.partId === 'face')!.content;
      expect(faceAt(6)).toMatchObject({ assetId: 'm1' });
      expect(faceAt(7)).toMatchObject({ assetId: 'm2' });
    }
    expect([...usedAssets(t.doc(), 0, secondsToTicks(10))]).toEqual(expect.arrayContaining(['m1', 'm2']));
  });
});

describe('add to scene (CHAR-07)', () => {
  it('adds one character layer at the stage centre, under the camera, with a clip over the scene, as one undo step', () => {
    const t = withAlex();
    const before = serializeProject(t.doc());
    const span = sceneAt(t.doc(), 0)!;
    // The rig's box at rest: body 200×400 at 0,0; arm and head hang from its pivot (100, 200).
    const size = characterContentSize(t.doc(), 'alex', ctx);
    expect(size).toEqual({ width: 200, height: 400 });
    t.run('Add Alex', addCharacterLayer({ id: 'L1', clipId: 'C1', character: t.doc().entities.characters.alex!, size: { width: size.width, height: size.height * 2.7 }, span }));
    const l = t.doc().entities.layers.L1!;
    expect(l).toMatchObject({ kind: 'character', characterId: 'alex', name: 'Alex', base: { x: 960, y: 540, scaleX: 0.5, scaleY: 0.5 } });
    expect(t.doc().entities.clips.C1).toEqual({ id: 'C1', layerId: 'L1', start: 0, duration: secondsToTicks(10) });
    expect(t.doc().order.visualRoot).toEqual(['cam', 'L1']);
    expect(evaluate(t.doc(), 0, ctx).items.filter((i) => i.layerId === 'L1').map((i) => i.partId)).toEqual(['body', 'arm', 'head']);
    t.s().undo();
    expect(serializeProject(t.doc())).toBe(before);
  });
});

describe('readiness (CHAR-06)', () => {
  const ready = (doc: ProjectDocument, id: string) => characterReadiness(doc, doc.entities.characters[id]!);

  it('blocks a cut-out with no parts and explains it; a static character has no rig step', () => {
    const t = withAlex();
    t.run('New', createCharacter({ id: 'kim', name: 'Kim', kind: 'static', asset: t.doc().entities.assets.flat!, speakerColor: '#36CFC0', rootPartId: 'x' }));
    const kim = ready(t.doc(), 'kim');
    expect(kim.ready).toBe(true);
    expect(kim.steps.find((s) => s.id === 'pivots')!.state).toBe('notNeeded');
    expect(kim.warnings).toEqual(['1 image is not transparent.']);
    expect(readinessLabel(kim)).toBe('Ready · 1 warning');
    t.run('Remove', removePart('alex', 'body'));
    t.run('Remove', removePart('alex', 'arm'));
    t.run('Remove', removePart('alex', 'head'));
    const alex = ready(t.doc(), 'alex');
    expect(alex.ready).toBe(false);
    expect(alex.blockers).toEqual(['Add at least one part.']);
    expect(readinessLabel(alex)).toBe('1 step left');
  });

  it('warns about a short expression set and pivots all at 0, 0, and counts mouth shapes', () => {
    const t = withAlex();
    expect(ready(t.doc(), 'alex').warnings).toEqual([]);
    for (const id of ['body', 'arm', 'head']) t.run('Pivot', updatePart('alex', id, { pivot: { x: 0, y: 0 } }));
    t.run('Faces', addSwapSet('alex', { set: { id: 'faces', slot: 'expression', name: 'Expressions' }, variants: [{ id: 'n', name: 'Neutral', assetId: 'head', expression: 'neutral' }], part: { id: 'face', name: 'Face', parentId: 'head' } }, t.doc().entities.assets));
    const r = ready(t.doc(), 'alex');
    expect(r.ready).toBe(true);
    expect(r.warnings).toEqual(['1 of 8 expressions.']);
    t.run('Pivot', updatePart('alex', 'face', { pivot: { x: 0, y: 0 } }));
    expect(ready(t.doc(), 'alex').warnings).toContain('Every pivot is still at 0, 0.');
    t.run('Mouths', addSwapSet('alex', { set: { id: 'mouth', slot: 'mouth', name: 'Mouth' }, variants: MOUTH_SHAPES.map((m) => ({ id: `m_${m}`, name: m, assetId: 'm1', mouthShape: m })), part: { id: 'mouthPart', name: 'Mouth' } }, t.doc().entities.assets));
    expect(ready(t.doc(), 'alex').steps.find((s) => s.id === 'mouths')).toMatchObject({ state: 'done', detail: '7 of 7 mouth shapes' });
  });
});

describe('crafted rigs (M6 security review)', () => {
  it('refuses prototype-named IDs, as values and as keys (M6-S1)', () => {
    const t = withAlex();
    for (const name of ['toString', 'constructor', 'hasOwnProperty', 'valueOf']) {
      const d = structuredClone(t.doc());
      d.entities.characters.alex!.rig!.parts.arm!.parentId = name;
      expect(validateProject(d).ok).toBe(false);
      const k = structuredClone(t.doc());
      k.entities.characters[name] = { ...k.entities.characters.alex!, id: name };
      expect(validateProject(k).ok).toBe(false);
    }
    // Key paths name parts and sets too: an inherited name is not a part.
    t.run('Add', addCharacterLayer({ id: 'L1', clipId: 'C1', character: t.doc().entities.characters.alex!, size: { width: 200, height: 400 }, span: { start: 0, duration: secondsToTicks(10) } }));
    for (const path of ['part.toString.x', 'swap.constructor']) {
      const a = structuredClone(t.doc());
      a.entities.layers.L1!.anim[path] = { keys: [{ id: 'kx', t: 0, value: path.startsWith('swap') ? 'v' : 1, ease: 'hold' }] };
      expect(validateProject(a).ok).toBe(false);
    }
  });

  it('refuses an oversized rig quickly, without the quadratic checks (M6-S2)', () => {
    const t = withAlex();
    const d = structuredClone(t.doc());
    const rig = d.entities.characters.alex!.rig!;
    const base = rig.parts.arm!;
    for (let i = 0; i < 20_000; i++) {
      const id = `c${i}`;
      rig.parts[id] = { ...base, id, parentId: i === 0 ? 'body' : `c${i - 1}` };
      rig.drawOrder.push(id);
    }
    const start = performance.now();
    const r = validateProject(d);
    expect(performance.now() - start).toBeLessThan(2000);
    expect(r.ok ? [] : r.problems.map((p) => p.message)).toContain(`a rig has at most ${MAX_RIG_PARTS} parts and ${MAX_RIG_PARTS} swap sets`);
  });

  it('refuses numbers that would overflow the rig matrices (M6-S3)', () => {
    const t = withAlex();
    const d = structuredClone(t.doc());
    d.entities.characters.alex!.rig!.parts.arm!.pivot.x = 1e308;
    expect(validateProject(d).ok).toBe(false);
  });
});
