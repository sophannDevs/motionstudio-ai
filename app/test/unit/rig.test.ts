// DEV-032 (CHAR-02, CHAR-03; DEC-034): cut-out parts through the shared evaluator. Parts turn about their
// pivots, a parent's rotation turns its children, part keys add to the rest pose, swap keys change the image at
// exactly their frame, a missing mouth falls back to rest, and rigs are limited to 64 parts.
import { describe, expect, it } from 'vitest';
import { apply, evaluate, partPose, rigMatrices, type DisplayItem, type EvalContext } from '../../src/shared/evaluator';
import { usedAssets } from '../../src/shared/export';
import { MAX_RIG_PARTS, NEW_PROJECT_DEFAULTS, TIMEBASE, newProjectDocument, validateProject, type ProjectDocument } from '../../src/shared/schema';
import { PART_IMAGES, addCharacterLayer, cutoutCharacter, type PartImageName } from '../support/rig';

const FRAME = TIMEBASE / 30;
const ctx = (missing: string[] = []): EvalContext => ({ purpose: 'export', textMetrics: () => ({ width: 0, height: 0 }), missing: new Set(missing) });

function project(keysA: ProjectDocument['entities']['layers'][string]['anim'] = {}): ProjectDocument {
  const doc = newProjectDocument({ ids: { project: 'p1', scene: 's1', camera: 'cam' }, name: 'Rig', settings: NEW_PROJECT_DEFAULTS.settings, now: '2026-12-13T10:00:00.000Z', appVersion: '0.1.0' });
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
      importedAt: '2026-12-13T10:00:00.000Z',
    };
  }
  addCharacterLayer(doc, cutoutCharacter('alex', 'Alex', assets), { x: 600, y: 540 }, keysA);
  addCharacterLayer(doc, cutoutCharacter('mia', 'Mia', assets), { x: 1300, y: 540 });
  return doc;
}
const key = (id: string, t: number, value: number | string, ease: 'linear' | 'hold' = 'linear') => ({ id, t, value, ease });
const itemsOf = (doc: ProjectDocument, tick: number, layer = 'L_alex', c = ctx()) => evaluate(doc, tick, c).items.filter((i) => i.layerId === layer);
const part = (items: DisplayItem[], id: string) => items.find((i) => i.partId === id)!;
const near = (a: { x: number; y: number }, b: { x: number; y: number }) => {
  expect(a.x).toBeCloseTo(b.x, 6);
  expect(a.y).toBeCloseTo(b.y, 6);
};

describe('cut-out rig evaluation (DEV-032)', () => {
  it('validates two five-part characters and draws one item per part, back to front in draw order', () => {
    const doc = project();
    const r = validateProject(doc);
    expect(r.ok ? [] : r.problems).toEqual([]);
    for (const c of Object.values(doc.entities.characters)) expect(Object.keys(c.rig!.parts).length).toBeGreaterThanOrEqual(5);
    const all = evaluate(doc, 0, ctx()).items;
    expect(all).toHaveLength(10);
    expect(itemsOf(doc, 0).map((i) => i.partId)).toEqual(['alex_arm', 'alex_hand', 'alex_torso', 'alex_head', 'alex_mouth']);
    expect(itemsOf(doc, 0, 'L_mia').map((i) => i.partId)).toEqual(['mia_arm', 'mia_hand', 'mia_torso', 'mia_head', 'mia_mouth']);
    expect(all.every((i) => i.content.kind === 'image')).toBe(true);
  });

  it('turns a part about its pivot', () => {
    const doc = project({ 'part.alex_arm.rotation': { keys: [key('k1', 0, 0), key('k2', 30 * FRAME, 90)] } });
    const pivot = (tick: number) => apply(part(itemsOf(doc, tick), 'alex_arm').world, 20, 0);
    const tip = (tick: number) => apply(part(itemsOf(doc, tick), 'alex_arm').world, 20, 140);
    // The pivot stays where it is; the far end swings a quarter turn about it.
    near(pivot(30 * FRAME), pivot(0));
    const a = pivot(0);
    const t0 = tip(0);
    const t1 = tip(30 * FRAME);
    near({ x: t1.x - a.x, y: t1.y - a.y }, { x: -(t0.y - a.y), y: t0.x - a.x });
  });

  it("turns a parent's children with it, about the parent's pivot, at any frame", () => {
    const doc = project({ 'part.alex_torso.rotation': { keys: [key('k1', 0, 0), key('k2', 60 * FRAME, 40)] } });
    for (const f of [0, 17, 45, 60]) {
      const items = itemsOf(doc, f * FRAME);
      const neck = apply(part(items, 'alex_torso').world, 80, 0);
      const rest = itemsOf(doc, 0);
      const neck0 = apply(part(rest, 'alex_torso').world, 80, 0);
      const deg = (40 * f) / 60;
      const r = (deg * Math.PI) / 180;
      for (const [id, px, py] of [
        ['alex_hand', 20, 60],
        ['alex_mouth', 30, 10],
        ['alex_head', 60, 0],
      ] as const) {
        const p0 = apply(part(rest, id).world, px, py);
        const p = apply(part(items, id).world, px, py);
        const dx = p0.x - neck0.x;
        const dy = p0.y - neck0.y;
        near(p, { x: neck.x + dx * Math.cos(r) - dy * Math.sin(r), y: neck.y + dx * Math.sin(r) + dy * Math.cos(r) });
      }
    }
  });

  it('adds part keys to the rest pose', () => {
    const doc = project({ 'part.alex_hand.x': { keys: [key('k1', 0, 5)] }, 'part.alex_hand.rotation': { keys: [key('k2', 0, 10), key('k3', 30 * FRAME, 30)] } });
    const layer = doc.entities.layers['L_alex'];
    const hand = doc.entities.characters['alex']!.rig!.parts['alex_hand']!;
    expect(partPose(hand, layer, 15 * FRAME)).toEqual({ x: 25, y: 140, rotation: 20, scaleX: 1, scaleY: 1 });
    expect(rigMatrices(doc.entities.characters['alex']!.rig!, layer, 0).size).toBe(5);
  });

  it('swaps the mouth image at exactly the key frame, and falls back to rest when the image is missing (CHAR-03)', () => {
    const doc = project({ 'swap.alex_mouths': { keys: [key('k1', 10 * FRAME, 'alex_AI', 'hold'), key('k2', 20 * FRAME, 'alex_rest', 'hold')] } });
    const mouth = (f: number, c = ctx()) => part(itemsOf(doc, f * FRAME, 'L_alex', c), 'alex_mouth').content;
    expect(mouth(0)).toMatchObject({ kind: 'image', assetId: 'img_mouthRest' });
    expect(mouth(9)).toMatchObject({ assetId: 'img_mouthRest' });
    expect(mouth(10)).toMatchObject({ assetId: 'img_mouthOpen' });
    expect(mouth(19)).toMatchObject({ assetId: 'img_mouthOpen' });
    expect(mouth(20)).toMatchObject({ assetId: 'img_mouthRest' });
    expect(mouth(10, ctx(['img_mouthOpen']))).toMatchObject({ kind: 'image', assetId: 'img_mouthRest' });
    // Mia has no keys: her default stays.
    expect(part(itemsOf(doc, 10 * FRAME, 'L_mia'), 'mia_mouth').content).toMatchObject({ assetId: 'img_mouthRest' });
  });

  it('draws the same items for the editor, preview and export (one evaluator)', () => {
    const doc = project({ 'part.alex_arm.rotation': { keys: [key('k1', 0, -30), key('k2', 30 * FRAME, 60)] } });
    const at = (purpose: EvalContext['purpose']) => evaluate(doc, 13 * FRAME, { ...ctx(), purpose });
    expect(at('editor')).toEqual(at('export'));
    expect(at('preview')).toEqual(at('export'));
  });

  it('lists every part and variant image as used, so export checks and preloads them', () => {
    const used = usedAssets(project(), 0, TIMEBASE);
    for (const name of Object.keys(PART_IMAGES)) expect(used.has(`img_${name}`)).toBe(true);
  });

  it(`refuses a rig with more than ${MAX_RIG_PARTS} parts`, () => {
    const doc = project();
    const rig = doc.entities.characters['alex']!.rig!;
    for (let i = 0; i < MAX_RIG_PARTS; i++) {
      const id = `extra${i}`;
      rig.parts[id] = { id, name: id, parentId: 'alex_torso', assetId: 'img_hand', pivot: { x: 0, y: 0 }, rest: { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1 } };
      rig.drawOrder.push(id);
    }
    const r = validateProject(doc);
    expect(r.ok).toBe(false);
    expect(r.ok ? [] : r.problems.map((p) => p.message)).toContain(`a rig has at most ${MAX_RIG_PARTS} parts and ${MAX_RIG_PARTS} swap sets`);
  });
});
