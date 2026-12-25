// DEV-241 (ASSET-06): sorting pictures into a character. The label chosen is the one saved, whatever the order (1);
// replacing a picture keeps the timeline's keys (3); one undo step (4); the filters match the project (5); AI Studio can
// use a mouth set made this way (6). File names only suggest (2: the dialog's own test shows that nothing is applied).
import { describe, expect, it } from 'vitest';
import { MAX_SWAP_VARIANTS, NEW_PROJECT_DEFAULTS, newProjectDocument, serializeProject, validateProject, type Asset, type OpenedProject, type ProjectDocument } from '../../src/shared/schema';
import {
  addCharacterLayer,
  addPart,
  createCharacter,
  labelProblem,
  mouthSets,
  pictureRoles,
  planSort,
  setSwapAt,
  tagName,
  writePartProps,
  type PictureRow,
  type SortInput,
} from '../../src/shared/commands';
import { characterReadiness } from '../../src/shared/character';
import { createProjectStore } from '../../src/renderer/state/projectStore';
import { characterIn, nameFrom, ownWords, suggestUse } from '../../src/shared/text/pictureNames';

const NOW = '2026-12-25T09:00:00.000Z';
const picture = (id: string, width = 200, height = 400): Asset => ({
  id, kind: 'image', name: `${id}.png`, storage: 'copied', path: `assets/images/${id}.png`, sizeBytes: 10, sha256: 'a'.repeat(64), mime: 'image/png',
  image: { width, height, hasAlpha: true }, origin: { kind: 'import' }, importedAt: NOW,
});
const IDS: SortInput['ids'] = { character: 'made', body: 'madeBody', own: 'own', sets: { expression: 'setE', mouth: 'setM', pose: 'setP' }, parts: { expression: 'face', mouth: 'mouthPart' } };

function setup(...pictures: Asset[]) {
  const store = createProjectStore();
  const document = newProjectDocument({ ids: { project: 'p', scene: 's1', camera: 'cam' }, name: 'T', settings: NEW_PROJECT_DEFAULTS.settings, now: NOW, appVersion: '0.1.0' });
  for (const a of [picture('body'), picture('head', 120, 120), ...pictures]) document.entities.assets[a.id] = a;
  store.getState().load({ projectId: 'p', session: 's', displayName: 'T', document, revision: 1, availability: {} } as unknown as OpenedProject);
  const s = () => store.getState();
  const doc = () => s().doc!;
  const valid = () => {
    const r = validateProject(doc());
    expect(r.ok ? [] : r.problems).toEqual([]);
  };
  const row = (id: string, use: PictureRow['use'], label = '', inUse: PictureRow['inUse'] = 'replace'): PictureRow => ({ id: `r-${id}`, asset: doc().entities.assets[id]!, use, label, inUse });
  const plan = (to: SortInput['to'], rows: PictureRow[], more: Partial<SortInput> = {}) => planSort(doc(), { to, rows, ids: IDS, ...more });
  /** Takes the step, checks that the project stays valid and that the plan showed this very result. */
  const sort = (to: SortInput['to'], rows: PictureRow[], more: Partial<SortInput> = {}) => {
    const p = plan(to, rows, more);
    expect(p.problem).toBeNull();
    const before = serializeProject(doc());
    expect(s().apply('Sort', p.recipe)).toBe(true);
    valid();
    expect(doc()).toEqual(p.after);
    const after = serializeProject(doc());
    s().undo();
    expect(serializeProject(doc())).toBe(before);
    s().redo();
    expect(serializeProject(doc())).toBe(after);
    return p;
  };
  const alex = () => {
    s().apply('New', createCharacter({ id: 'alex', name: 'Alex', kind: 'cutout', asset: doc().entities.assets.body!, speakerColor: '#9DB8FF', rootPartId: 'b' }));
    s().apply('Head', addPart('alex', { id: 'h', name: 'Head', asset: doc().entities.assets.head!, parentId: 'b' }));
  };
  const rig = (id = 'alex') => doc().entities.characters[id]!.rig!;
  /** Name → picture. */
  const inSet = (setId: string, id = 'alex') => Object.fromEntries(rig(id).swapSets[setId]!.variants.map((v) => [v.expression ?? v.mouthShape ?? `(${v.name})`, v.assetId]));
  return { s, doc, valid, row, plan, sort, alex, rig, inSet };
}
const ALEX = { characterId: 'alex' };

describe('sorting pictures into a character', () => {
  it('saves the label that was chosen, whatever the order of the pictures; Neutral and Rest show first', () => {
    const names = ['sad', 'happy', 'neutral', 'scared'];
    for (const order of [names, [...names].reverse()]) {
      const t = setup(...names.map((n) => picture(n)), picture('mo', 60, 40), picture('mr', 60, 40));
      t.alex();
      const label: Record<string, string> = { sad: 'Sad', happy: 'Happy', neutral: 'Neutral', scared: ' Scared ' };
      const p = t.sort(ALEX, [...order.map((n) => t.row(n, 'expression', label[n])), t.row('mo', 'mouth', 'O'), t.row('mr', 'mouth', 'Rest')]);
      expect(p.count).toBe(6);
      expect(t.inSet('setE')).toEqual({ neutral: 'neutral', happy: 'happy', sad: 'sad', '(Scared)': 'scared' });
      expect(t.rig().swapSets.setE!.defaultVariantId).toBe('r-neutral');
      expect(t.rig().swapSets.setM!.defaultVariantId).toBe('r-mr');
      // The mouth is in front of the face, and both hang from the head.
      expect(t.rig().drawOrder).toEqual(['b', 'h', 'face', 'mouthPart']);
      expect([t.rig().parts.face!.parentId, t.rig().parts.mouthPart!.parentId]).toEqual(['h', 'h']);
    }
  });

  it('a typed name that is one of the app’s expressions is that expression', () => {
    const t = setup(picture('grin'));
    t.alex();
    t.sort(ALEX, [t.row('grin', 'expression', 'happy ')]);
    expect(t.rig().swapSets.setE!.variants).toEqual([{ id: 'r-grin', name: 'Happy', assetId: 'grin', expression: 'happy' }]);
  });

  it('Replace changes only the picture, so the keys on the timeline keep working; Skip leaves it', () => {
    const t = setup(picture('old'), picture('new'), picture('body2'), picture('walk'), picture('walk2'));
    t.alex();
    t.sort(ALEX, [t.row('old', 'expression', 'Happy'), t.row('walk', 'pose', 'Walk')], { takeOver: 'h' });
    t.s().apply('Layer', addCharacterLayer({ id: 'L', clipId: 'C', character: t.doc().entities.characters.alex!, size: { width: 200, height: 400 }, span: { start: 0, duration: 1000 } }));
    let n = 0;
    const key = () => `k${++n}`;
    t.s().apply('Key', setSwapAt('L', 'setE', 'r-old', 100, key));
    t.s().apply('Key', setSwapAt('L', 'setP', 'r-walk', 100, key));
    t.s().apply('Key', writePartProps('L', 'b', { rotation: 20 }, 100, key));
    const keys = JSON.stringify(t.doc().entities.layers.L!.anim);

    const rows = [t.row('new', 'expression', 'Happy'), t.row('walk2', 'pose', 'walk'), t.row('body2', 'part', 'body')];
    const p = t.sort(ALEX, rows);
    expect(Object.values(p.rows).map((r) => r.taken)).toEqual([true, true, true]);
    expect(t.inSet('setE')).toEqual({ happy: 'new' });
    expect(t.inSet('setP')).toEqual({ '(head)': 'head', '(Walk)': 'walk2' });
    expect(t.rig().parts.b!.assetId).toBe('body2');
    expect(JSON.stringify(t.doc().entities.layers.L!.anim)).toBe(keys);
    expect(t.doc().entities.assets.old).toBeDefined();

    // Nothing is left to do: one is the same picture, one is skipped.
    const idle = t.plan(ALEX, [t.row('new', 'expression', 'Happy'), t.row('old', 'pose', 'Walk', 'skip')]);
    expect(idle.problem).toBe('Choose what at least one picture is.');
    expect(idle.rows['r-new']).toMatchObject({ taken: true, same: true, shown: { setId: 'setE', variantId: 'r-old' } });
    expect(idle.count).toBe(0);
  });

  it('new labels join the sets the character has; a name without a tag is found by its name', () => {
    const t = setup(picture('a'), picture('b2'), picture('c'), picture('d'));
    t.alex();
    t.sort(ALEX, [t.row('a', 'expression', 'Scared')]);
    const p = t.sort(ALEX, [t.row('b2', 'expression', 'scared'), t.row('c', 'expression', 'Sad')]);
    expect([p.hang, p.takeOver]).toEqual([null, null]);
    expect(Object.keys(t.rig().swapSets)).toEqual(['setE']);
    expect(t.inSet('setE')).toEqual({ '(Scared)': 'b2', sad: 'c' });
    // A new face goes behind the mouth that is there.
    const u = setup(picture('m', 60, 40), picture('f'));
    u.alex();
    u.sort(ALEX, [u.row('m', 'mouth', 'Rest')]);
    u.sort(ALEX, [u.row('f', 'expression', 'Happy')]);
    expect(u.rig().drawOrder).toEqual(['b', 'h', 'face', 'mouthPart']);
  });

  it('makes a new character from its first pose or body part, in the same step', () => {
    const t = setup(picture('stand'), picture('walk'), picture('face1', 100, 100), picture('arm', 40, 100));
    const p = t.sort({ name: ' Bo ' }, [t.row('face1', 'expression', 'Happy'), t.row('stand', 'pose', 'Stand'), t.row('walk', 'pose', 'Walk'), t.row('arm', 'part', 'Arm')], { hangFrom: 'madeBody' });
    expect(p.count).toBe(4);
    const bo = t.doc().entities.characters.made!;
    expect(bo).toMatchObject({ name: 'Bo', kind: 'cutout', imageAssetId: 'stand' });
    expect(t.inSet('setP', 'made')).toEqual({ '(Stand)': 'stand', '(Walk)': 'walk' });
    expect(bo.rig!.parts.madeBody).toMatchObject({ name: 'Body', swapSetId: 'setP' });
    expect(bo.rig!.parts['r-arm']).toMatchObject({ name: 'Arm', parentId: 'madeBody' });
    expect(characterReadiness(t.doc(), bo).ready).toBe(true);

    // Everything hangs from the body, or else a pose, also when the head comes first in the list.
    const u = setup(picture('torso'), picture('hd', 100, 100), picture('grin', 100, 100), picture('sit'));
    u.sort({ name: 'Kim' }, [u.row('hd', 'part', 'Head'), u.row('sit', 'pose', 'Sit'), u.row('grin', 'expression', 'Happy'), u.row('torso', 'part', 'Torso')]);
    expect(u.rig('made').drawOrder).toEqual(['r-torso', 'r-hd', 'face']);
    expect(u.rig('made').parts['r-torso']).toMatchObject({ name: 'Torso', swapSetId: 'setP' });
    expect(u.inSet('setP', 'made')).toEqual({ '(torso)': 'torso', '(Sit)': 'sit' });
    expect(u.rig('made').parts.face!.parentId).toBe('r-hd');
    const v = setup(picture('hd', 100, 100), picture('sit'), picture('up'));
    v.sort({ name: 'Kim' }, [v.row('hd', 'part', 'Head'), v.row('sit', 'pose', 'Sit'), v.row('up', 'pose', 'Standing')]);
    expect(v.rig('made').parts.madeBody).toMatchObject({ name: 'Body', swapSetId: 'setP' });
    expect(v.rig('made').swapSets.setP!.defaultVariantId).toBe('r-up');
    expect(v.rig('made').parts['r-hd']!.parentId).toBe('madeBody');
  });

  it('a Static character becomes a cut-out; its picture stays the one that shows', () => {
    const t = setup(picture('walk'));
    t.s().apply('New', createCharacter({ id: 'alex', name: 'Alex', kind: 'static', asset: t.doc().entities.assets.body!, speakerColor: '#9DB8FF', rootPartId: 'x' }));
    const p = t.sort(ALEX, [t.row('walk', 'pose', 'Walk')]);
    expect(p.becomesCutout).toBe(true);
    expect(t.inSet('setP')).toEqual({ '(body)': 'body', '(Walk)': 'walk' });
    expect(t.rig().swapSets.setP!.defaultVariantId).toBe('own');
    // The body's own picture, given a label, keeps that label and is not there twice.
    t.s().undo();
    t.sort(ALEX, [t.row('walk', 'pose', 'Walk'), t.row('body', 'pose', 'Stand')]);
    expect(t.inSet('setP')).toEqual({ '(Stand)': 'body', '(Walk)': 'walk' });
    expect(t.rig().swapSets.setP!.defaultVariantId).toBe('r-body');
  });

  it('says why it cannot go on, and shows what is right already', () => {
    const t = setup(picture('a'), picture('b2'), picture('c', 50, 50), picture('d'));
    t.alex();
    const two = t.plan(ALEX, [t.row('a', 'expression', 'Happy'), t.row('b2', 'expression', ' happy'), t.row('c', 'pose', 'Sit')]);
    expect(two.rows['r-a']!.problem).toBe('Two pictures are Happy. Change one.');
    expect(two.rows['r-b2']!.problem).toBe(two.rows['r-a']!.problem);
    expect(two.problem).toBe(two.rows['r-a']!.problem);
    expect(two.rows['r-c']!.shown).toEqual({ setId: 'setP', variantId: 'r-c' });
    expect(two.rows['r-a']!.shown).toBeNull();
    expect(two.notes).toEqual(['These poses are not the same size, so the character may jump.']);
    expect(t.plan(ALEX, ['a', 'b2', 'c'].map((x) => t.row(x, 'mouth', 'O'))).problem).toBe('3 pictures are O. Keep one and change the others.');
    // The same word for two uses is no clash.
    expect(t.plan(ALEX, [t.row('a', 'expression', 'Sleepy'), t.row('b2', 'pose', 'Sleepy')]).problem).toBeNull();

    expect(t.plan(ALEX, [t.row('a', 'expression', '  ')]).problem).toBe('It needs a label.');
    expect(t.plan(ALEX, [t.row('a', 'skip')]).problem).toBe('Choose what at least one picture is.');
    expect(t.plan(ALEX, [t.row('c', 'part', 'Head')]).problem).toBe('“Head” is 120×120 and this is 50×50. Type another name, or choose Skip.');
    expect(t.plan({ name: 'alex' }, [t.row('a', 'pose', 'Sit')]).problem).toBe('Another character is already called “alex”.');
    const faces = t.plan({ name: 'Bo' }, [t.row('a', 'expression', 'Happy')]);
    expect([faces.problem, faces.after]).toEqual(['A new character needs a picture that is a Pose or a Body part.', null]);

    // No head: the part has to be chosen, unless there is only one.
    t.s().apply('Name', (d) => void (d.entities.characters.alex!.rig!.parts.h!.name = 'Hat'));
    const lost = t.plan(ALEX, [t.row('a', 'expression', 'Happy')]);
    expect(lost.problem).toBe('Choose the part the face hangs from.');
    expect(lost.hang).toEqual({ options: [{ id: 'b', name: 'Body' }, { id: 'h', name: 'Hat' }], value: undefined });
    expect(t.plan(ALEX, [t.row('a', 'expression', 'Happy')], { hangFrom: 'h' }).problem).toBeNull();
  });

  it('a part that shows a set is neither replaced nor taken over', () => {
    const t = setup(picture('sit'), picture('body2'), picture('smile'));
    t.s().apply('New', createCharacter({ id: 'alex', name: 'Alex', kind: 'cutout', asset: t.doc().entities.assets.body!, speakerColor: '#9DB8FF', rootPartId: 'b' }));
    t.sort(ALEX, [t.row('sit', 'pose', 'Sit')]);
    expect(t.plan(ALEX, [t.row('body2', 'part', 'Body')]).problem).toContain('“Body” shows a set of images');
    t.s().apply('Slot', (d) => void (d.entities.characters.alex!.rig!.swapSets.setP!.slot = 'custom'));
    expect(t.plan(ALEX, [t.row('body2', 'pose', 'Run')]).problem).toContain('Every part already shows a set of images');
  });

  it('two rows for one picture stop the step, also under two labels it has, or when one of them is there already', () => {
    const t = setup(picture('grin'), picture('a'), picture('b2'), picture('c'));
    t.alex();
    t.sort(ALEX, [t.row('grin', 'expression', 'Happy')]);
    t.s().apply('Name', (d) => void (d.entities.characters.alex!.rig!.swapSets.setE!.variants[0]!.name = 'Big grin'));
    const p = t.plan(ALEX, [t.row('a', 'expression', 'Happy'), t.row('b2', 'expression', 'big grin'), t.row('c', 'expression', 'Sad')]);
    expect([p.rows['r-a']!.problem, p.rows['r-b2']!.problem, p.rows['r-c']!.problem]).toEqual(['Two pictures are for “Big grin”. Change one.', 'Two pictures are for “Big grin”. Change one.', null]);
    // The one that is there already would be replaced without a word.
    const there = t.plan(ALEX, [t.row('grin', 'expression', 'Happy'), t.row('a', 'expression', 'Happy')]);
    expect(there.problem).toBe('Two pictures are Happy. Change one.');
    expect(t.plan(ALEX, [t.row('grin', 'expression', 'Happy'), t.row('a', 'expression', 'Happy', 'skip'), t.row('c', 'expression', 'Sad')])).toMatchObject({ problem: null, count: 1, replaced: 0 });
    expect(t.sort(ALEX, [t.row('a', 'expression', 'big grin'), t.row('c', 'expression', 'Sad')])).toMatchObject({ count: 2, replaced: 1 });
    expect(t.inSet('setE')).toEqual({ happy: 'a', sad: 'c' });
  });

  it('the picture a part had gets a number when a new pose has its name', () => {
    const t = setup(picture('b2'), picture('c'));
    t.alex();
    t.sort(ALEX, [t.row('b2', 'pose', 'Body'), t.row('c', 'pose', 'body 2')]);
    expect(t.inSet('setP')).toEqual({ '(body 3)': 'body', '(Body)': 'b2', '(body 2)': 'c' });
    expect(t.rig().swapSets.setP!.defaultVariantId).toBe('own');
  });

  it('stops at the most sets a character can hold, and says when it has no parts', () => {
    const t = setup(picture('a'), picture('arm'));
    t.alex();
    t.s().apply('Sets', (d) => {
      for (let i = 0; i < 64; i++) d.entities.characters.alex!.rig!.swapSets[`x${i}`] = { id: `x${i}`, slot: 'custom', name: 'X', defaultVariantId: `v${i}`, variants: [{ id: `v${i}`, name: 'V', assetId: 'body' }] };
    });
    expect(t.plan(ALEX, [t.row('a', 'expression', 'Happy')]).problem).toBe('A character has at most 64 sets of images.');
    t.s().apply('Parts', (d) => void Object.assign(d.entities.characters.alex!.rig!, { parts: {}, drawOrder: [], swapSets: {} }));
    for (const use of ['expression', 'mouth', 'pose'] as const) expect(t.plan(ALEX, [t.row('a', use, 'Rest')]).problem).toBe('This character has no parts. Add a picture that is a Body part.');
    t.sort(ALEX, [t.row('a', 'expression', 'Happy'), t.row('arm', 'part', 'Body')]);
    expect(t.rig().parts.face!.parentId).toBe('r-arm');
  });

  it('stops at the most pictures a set can hold', () => {
    const many = Array.from({ length: MAX_SWAP_VARIANTS + 1 }, (_, i) => picture(`p${i}`));
    const t = setup(...many);
    t.alex();
    const rows = many.map((a, i) => t.row(a.id, 'expression', `Face ${i}`));
    expect(t.plan(ALEX, rows).problem).toBe('Expressions: a set has at most 64 pictures, and this would be 65.');
    t.sort(ALEX, rows.slice(1));
    // The body's own picture counts too.
    expect(t.plan(ALEX, many.slice(1).map((a, i) => t.row(a.id, 'pose', `Pose ${i}`))).problem).toContain('Poses: a set has at most 64');
    expect(t.plan(ALEX, many.slice(0, 63).map((a, i) => t.row(a.id, 'part', `Part ${i}`))).problem).toBe('A character has at most 64 parts.');
  });

  it('makes a mouth set that AI Studio uses as it is', () => {
    const t = setup(picture('m1', 60, 40), picture('m2', 60, 40));
    t.alex();
    // Without Rest it cannot, and nothing else in the app says why.
    expect(t.plan(ALEX, [t.row('m1', 'mouth', 'AI')])).toMatchObject({ problem: null, notes: ['AI Studio can move this mouth only when it has Rest and one of AI, O, E or U.'] });
    expect(t.sort(ALEX, [t.row('m1', 'mouth', 'AI'), t.row('m2', 'mouth', 'Rest')]).notes).toEqual([]);
    expect(mouthSets(t.doc().entities.characters.alex!)).toEqual([{ setId: 'setM', restId: 'r-m2', openId: 'r-m1' }]);
    expect(t.rig().swapSets.setM!.defaultVariantId).toBe('r-m2');
  });

  it('a label another picture has is refused when it is corrected', () => {
    const t = setup(picture('a'), picture('b2'));
    t.alex();
    t.sort(ALEX, [t.row('a', 'expression', 'Happy'), t.row('b2', 'expression', 'Sad')]);
    const set = t.rig().swapSets.setE!;
    expect(labelProblem(set, 'r-b2', { tag: 'happy' })).toBe('Another picture is already Happy.');
    expect(labelProblem(set, 'r-a', { tag: 'happy', name: 'Happy' })).toBeNull();
    expect(labelProblem(set, 'r-a', { tag: 'wink' })).toBeNull();
    // A name counts too: the one another picture has, and its expression.
    const named = { ...set, variants: set.variants.map((v) => (v.id === 'r-a' ? { ...v, name: 'Big grin' } : v)) };
    expect(labelProblem(named, 'r-b2', { name: ' big GRIN ' })).toBe('Another picture is already big GRIN.');
    expect(labelProblem(named, 'r-b2', { name: 'happy' })).toBe('Another picture is already happy.');
    expect(labelProblem(named, 'r-b2', { name: 'Crying' })).toBeNull();
    expect(labelProblem(named, 'r-b2', { name: ' ' })).toBeNull();
    expect([tagName('rest'), tagName('MBP')]).toEqual(['Rest', 'MBP']);
  });
});

describe('how pictures are used', () => {
  it('counts a picture under every use it has', () => {
    const t = setup(picture('sky'), picture('ball'), picture('other'), picture('unused'));
    t.alex();
    const roles = (doc: ProjectDocument) => Object.fromEntries([...pictureRoles(doc)].map(([id, r]) => [id, [...r].sort()]));
    expect(roles(t.doc())).toEqual({ body: ['character'], head: ['character'] });
    t.s().apply('Layers', (d) => {
      const layer = (id: string, kind: 'background' | 'object', assetId: string) => {
        d.entities.layers[id] = { id, name: id, kind, visible: true, locked: false, assetId, base: {}, anim: {}, blendMode: 'normal' };
        d.order.visualRoot.push(id);
        d.entities.clips[`c${id}`] = { id: `c${id}`, layerId: id, start: 0, duration: 1000 };
      };
      layer('bg', 'background', 'sky');
      layer('obj', 'object', 'ball');
      layer('obj2', 'object', 'body');
      d.entities.clips.cbg!.assetId = 'other';
    });
    t.valid();
    expect(roles(t.doc())).toEqual({ body: ['character', 'object'], head: ['character'], sky: ['background'], other: ['background'], ball: ['object'] });
  });
});

describe('what a file name suggests', () => {
  it('reads the use and the label, and leaves the character’s name out', () => {
    const read = (file: string, who = 'Alex') => {
      const s = suggestUse(file, who);
      return s && [s.use, s.label];
    };
    expect(read('alex-happy.png')).toEqual(['expression', 'Happy']);
    expect(read('AlexSmiling_02.png')).toEqual(['expression', 'Happy']);
    expect(read('alex scared.png')).toEqual(['expression', 'Scared']);
    expect(read('alex-walk.png')).toEqual(['pose', 'Walk']);
    expect(read('alex-happy-walk-2.png')).toEqual(['pose', 'Happy walk 2']);
    expect(read('alex-side (clear).png')).toEqual(['pose', 'Side']);
    expect(read('alex-back-arm.webp')).toEqual(['part', 'Back arm']);
    expect(read('alex-mouth-o.png')).toEqual(['mouth', 'O']);
    expect(read('mouthMBP.png')).toEqual(['mouth', 'MBP']);
    expect(read('alex-mouth.png')).toEqual(['mouth', '']);
    expect(read('Teacher Kim sad.png', 'Teacher Kim')).toEqual(['expression', 'Sad']);
    expect(read('IMG_2041.png')).toBeNull();
    expect(read('alex.png')).toBeNull();
    expect(read('')).toBeNull();
    expect(read('constructor.png')).toBeNull();
    expect([ownWords('alex-hero.png', 'Alex'), ownWords('IMG_2041.png', 'Alex'), ownWords('alex.png', 'Alex')]).toEqual(['Hero', '', '']);
  });

  it('finds the character, also in Khmer, and offers a name for a new one', () => {
    expect(characterIn('teacher_kim-happy.png', ['Kim', 'Teacher Kim', 'Alex'])).toBe('Teacher Kim');
    expect(characterIn('kimono.png', ['Kim'])).toBeNull();
    expect(characterIn('សុខា-happy.png', ['សុខា'])).toBe('សុខា');
    expect(characterIn('a.png', ['…'])).toBeNull();
    expect(nameFrom(['alex-happy.png', 'IMG_2041.png', 'alex-walk.png', 'dog-run.png'])).toBe('Alex');
    expect(nameFrom(['teacher-kim-sad.png'])).toBe('Teacher Kim');
    expect(nameFrom(['IMG_1.png', 'happy.png', 'mouth-o.png'])).toBe('');
  });
});
