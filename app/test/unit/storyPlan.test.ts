// DEV-280 (STORY-06): the plan format and its check. A plan that breaks a rule is refused with the shot and action (1);
// the project list names what each person can do (2); size and form are checked before a plan is read (3).
import { describe, expect, it } from 'vitest';
import { ACTIONS, checkAgainst, checkPlan, findNamed, PLAN_LIMITS, problemText, projectOffer, readPlan, type Beat, type Plan } from '../../src/shared/plan';
import { NEW_PROJECT_DEFAULTS, newProjectDocument, serializeProject, type Asset, type ProjectDocument } from '../../src/shared/schema';

const NOW = '2026-12-25T09:00:00.000Z';
type Loose = Record<string, unknown>;
const stand = (who: string, at: string, start = 'with'): Loose => ({ do: 'stand', who, at, start });
const show = (more: Loose = {}): Loose => ({ do: 'show', picture: 'crystal', at: 'centre', level: 'middle', size: 'small', depth: 'front', enter: 'pop', lasts: 'shot', start: 'after', ...more });
const shot = (beats: Loose[], more: Loose = {}): Loose => ({ title: 'A shot', place: 'hall', framing: 'wide', focus: 'all', move: 'none', transition: 'cut', beats, ...more });
const plan = (shots: Loose[], more: Loose = {}): Loose => ({
  planVersion: 1,
  title: 'T',
  people: [{ name: 'Alex', size: 'full' }, { name: 'Mia', size: 'child' }, { name: 'Alex close', size: 'bust', drawingOf: 'Alex' }, { name: 'Teller', size: 'voice' }],
  shots,
  ...more,
});
const problems = (p: unknown): string[] => {
  const r = checkPlan(p);
  return r.ok ? [] : r.problems.map(problemText);
};
const one = (beats: Loose[], more: Loose = {}) => problems(plan([shot(beats, more)]));

describe('the form of a plan (criteria 1 and 3)', () => {
  it('accepts a good plan and leaves it as it was', () => {
    const p = plan([shot([stand('Alex', 'left'), { do: 'say', who: 'Teller', line: 'Once.', start: 'after' }])]);
    const r = readPlan(JSON.stringify(p));
    expect(r).toEqual({ ok: true, plan: p });
  });
  it('measures the size before it reads the text', () => {
    // Not JSON at all, so the only possible message is the one about the size.
    expect(readPlan('x'.repeat(PLAN_LIMITS.bytes + 1))).toEqual({ ok: false, problems: [{ message: 'The plan is longer than 200 KB.' }] });
    // Fewer characters than the limit, but more bytes.
    expect(readPlan('ក'.repeat(PLAN_LIMITS.bytes / 2))).toEqual({ ok: false, problems: [{ message: 'The plan is longer than 200 KB.' }] });
  });
  it.each([
    ['{"planVersion":1', 'This is not a complete plan. Paste all of it, from the first { to the last }.'],
    ['Alex: hello', 'This is not a complete plan. Paste all of it, from the first { to the last }.'],
    ['[]', 'This is not a plan.'],
    ['null', 'This is not a plan.'],
    ['{"planVersion":2}', 'This plan is version 2. This app reads version 1.'],
  ])('refuses %s', (text, message) => {
    expect(readPlan(text)).toEqual({ ok: false, problems: [{ message }] });
  });
  it('names the shot and action of an unknown field, action or value', () => {
    const good = shot([stand('Alex', 'left')]);
    expect(problems(plan([good, shot([stand('Alex', 'left'), { ...stand('Mia', 'right'), x: 40 }])]))).toEqual(['Shot 2, action 2: Unknown field “x”.']);
    expect(problems(plan([shot([{ do: 'delete', start: 'after' }])]))).toEqual([`Shot 1, action 1: Unknown action “delete”. Actions: ${ACTIONS.join(', ')}.`]);
    expect(problems(plan([shot([{ start: 'after' }])]))).toEqual(['Shot 1, action 1: The action has no “do”.']);
    expect(problems(plan([shot([stand('Alex', 'middle')])]))[0]).toMatch(/^Shot 1, action 1: “at” cannot be “middle”\. Use offLeft/);
    expect(problems(plan([{ ...good, place: undefined }]))).toEqual(['Shot 1: “place” is missing.']);
    expect(problems({ ...plan([good]), path: '/etc' })).toEqual(['Unknown field “path”.']);
  });
  it('does not read a name from the prototype of an object', () => {
    expect(problems(JSON.parse('{"planVersion":1,"__proto__":{"title":"T"},"people":[],"shots":[]}')).length).toBeGreaterThan(0);
    expect(problems(plan([shot([{ do: 'constructor', start: 'after' }])]))[0]).toMatch(/Unknown action “constructor”/);
  });
  it('refuses values that would run code or grow a message, and does not fall over', () => {
    for (const odd of [{ toString: 1 }, { toString: null, valueOf: 1 }, [[1]], JSON.parse('['.repeat(5_000) + ']'.repeat(5_000)) as unknown]) {
      expect(problems({ ...plan([shot([])]), planVersion: odd }).length).toBeGreaterThan(0);
      expect(problems(plan([shot([{ do: odd, start: 'after' }])]))[0]).toMatch(/^Shot 1, action 1: Unknown action an? (object|list)\./);
    }
    const many = Object.fromEntries(Array.from({ length: 5_000 }, (_, i) => [`k${i}`, 1]));
    expect(problems({ ...plan([shot([])]), ...many })[0]).toBe('Unknown field “k0”, “k1”, “k2”, “k3”, “k4” and 4995 more.');
  });
  it('has the limits of the plan', () => {
    const s = shot([stand('Alex', 'left')]);
    expect(problems(plan(Array.from({ length: PLAN_LIMITS.shots }, () => s)))).toEqual([]);
    expect(problems(plan(Array.from({ length: PLAN_LIMITS.shots + 1 }, () => s)))).toEqual(['“shots” is longer than 40.']);
    expect(one(Array.from({ length: PLAN_LIMITS.beats + 1 }, () => ({ do: 'pause', length: 'short', start: 'after' })))).toEqual(['Shot 1: “beats” is longer than 24.']);
    const says = (n: number) => Array.from({ length: n }, () => ({ do: 'say', who: 'Teller', line: 'A.', start: 'after' }));
    expect(problems(plan([shot(says(20)), shot(says(20)), shot(says(20))]))).toEqual([]);
    expect(problems(plan([shot(says(20)), shot(says(20)), shot(says(21))]))).toEqual(['At most 60 lines; the plan has 61.']);
  });
});

describe('the rules between actions (criterion 1)', () => {
  const pose = (name: string, start = 'after', who = 'Alex'): Loose => ({ do: 'pose', who, name, start });
  const at = stand('Alex', 'left');
  it.each<[string, Loose[], Loose, string]>([
    ['an action before the person is placed', [{ do: 'wave', who: 'Mia', start: 'after' }], {}, 'Shot 1, action 1: “Mia” is not placed yet. Add stand, slideTo or walkTo first.'],
    ['a person who is not in the plan', [stand('Bo', 'left')], {}, 'Shot 1, action 1: “Bo” is not a person of this plan.'],
    ['two people in one position', [at, stand('Mia', 'left')], {}, 'Shot 1, action 2: Two people are at “left”: “Mia” and “Alex”.'],
    ['two lines at once', [{ do: 'say', who: 'Alex', line: 'A', start: 'after' }, { do: 'say', who: 'Mia', line: 'B', start: 'with' }], {}, 'Shot 1, action 2: Two lines at the same time.'],
    ['two movements of one person', [at, { do: 'slideTo', who: 'Alex', to: 'right', speed: 'normal', start: 'with' }], {}, 'Shot 1, action 2: Two movements of “Alex” at the same time.'],
    ['two movements of one arm', [at, { do: 'wave', who: 'Alex', hand: 'right', start: 'after' }, { do: 'point', who: 'Alex', start: 'with' }], {}, 'Shot 1, action 3: Two movements of the same arm of “Alex” at the same time.'],
    ['a pose while walking', [at, pose('alex-sit'), { do: 'walkTo', who: 'Alex', to: 'right', speed: 'normal', start: 'with' }], {}, 'Shot 1, action 2: “Alex” cannot change the pose while walking.'],
    ['a face while walking', [at, { do: 'feel', who: 'Alex', name: 'happy', start: 'after' }, { do: 'walkTo', who: 'Alex', to: 'right', speed: 'normal', start: 'with' }], {}, 'Shot 1, action 2: “Alex” cannot change the face while walking.'],
    ['two poses on one frame', [at, pose('a'), pose('b', 'with')], {}, 'Shot 1, action 3: Two poses of “Alex” at the same time.'],
    ['a face over a pose', [at, pose('a'), { do: 'feel', who: 'Alex', name: 'happy', start: 'after' }], {}, 'Shot 1, action 3: “Alex” shows the pose “a”. A face belongs to the normal picture.'],
    ['a voice that moves', [stand('Teller', 'left')], {}, 'Shot 1, action 1: “Teller” is only a voice, so it can only say something.'],
    ['a drawing that speaks', [{ do: 'say', who: 'Alex close', line: 'A', start: 'after' }], {}, 'Shot 1, action 1: “Alex close” is a drawing. “Alex” speaks for it.'],
    ['the drawing that is hidden', [at, stand('Alex close', 'right', 'after'), pose('a')], {}, 'Shot 1, action 3: “Alex” is not in the picture now; another drawing of the same person is.'],
    ['two flashes at once', [{ do: 'flash', start: 'after' }, { do: 'flash', start: 'with' }], {}, 'Shot 1, action 2: Two “flash” actions at the same time.'],
    ['the same movement twice', [show({ moves: ['float', 'float'] })], {}, 'Shot 1, action 1: The same movement is there twice.'],
    ['sway with turn', [show({ moves: ['sway', 'turn'] })], {}, 'Shot 1, action 1: “sway” and “turn” do not go together.'],
    ['a moving picture that plays once', [show({ lasts: 'once', moves: ['float'] })], {}, 'Shot 1, action 1: A picture that plays once cannot grow, brighten, move or fade away.'],
    ['a moving picture for a short time', [show({ lasts: 'short', enter: 'brighten' })], {}, 'Shot 1, action 1: A picture that stays a short time cannot brighten or move. Use “shot”.'],
    ['a picture without a position', [show({ at: undefined })], {}, 'Shot 1, action 1: Say where the picture is: either “at” or “on”.'],
    ['a close shot of nobody', [at], { framing: 'close' }, 'Shot 1: A close shot needs one person as its focus.'],
    ['a close shot of a large drawing', [stand('Alex close', 'left')], { framing: 'close', focus: 'Alex close' }, 'Shot 1: “Alex close” is a large drawing already. Use wide.'],
    ['a close shot of somebody who is away', [at], { framing: 'close', focus: 'Mia' }, 'Shot 1: The close shot looks at “Mia”, who is not in the picture.'],
    ['a close shot of somebody who slides', [at, { do: 'slideTo', who: 'Alex', to: 'right', speed: 'normal', start: 'after' }], { framing: 'close', focus: 'Alex' }, 'Shot 1: The close shot looks at “Alex”, who walks or slides. Use wide or medium.'],
  ])('refuses %s', (_, beats, more, message) => {
    expect(one(beats, more)).toEqual([message]);
  });
  it('allows what looks similar and is right', () => {
    expect(one([at, pose('a'), pose('b'), { do: 'say', who: 'Alex', line: 'A', start: 'with' }])).toEqual([]);
    expect(one([at, stand('Mia', 'right'), { do: 'wave', who: 'Alex', hand: 'left', start: 'after' }, { do: 'wave', who: 'Alex', hand: 'right', start: 'with' }, { do: 'wave', who: 'Mia', start: 'with' }])).toEqual([]);
    // They change places: both arrive in the same moment.
    const go = (who: string, to: string, start: string) => ({ do: 'slideTo', who, to, speed: 'normal', start });
    expect(one([at, stand('Mia', 'right'), go('Alex', 'right', 'after'), go('Mia', 'left', 'with')])).toEqual([]);
    expect(one([stand('Alex', 'offLeft'), stand('Mia', 'offLeft')])).toEqual([]);
    expect(one([show(), { do: 'flash', start: 'after' }, { do: 'flash', start: 'after' }])).toEqual([]);
  });
  it('keeps people only while the same place goes on', () => {
    const wave = { do: 'wave', who: 'Alex', start: 'after' };
    expect(problems(plan([shot([at]), shot([wave])]))).toEqual([]);
    expect(problems(plan([shot([at]), shot([wave], { place: 'river' })]))).toEqual(['Shot 2, action 1: “Alex” is not placed yet. Add stand, slideTo or walkTo first.']);
    // A new shot starts with the normal picture again.
    expect(problems(plan([shot([at, pose('a')]), shot([{ do: 'feel', who: 'Alex', name: 'happy', start: 'after' }])]))).toEqual([]);
  });
  it('checks the pictures that a place always has', () => {
    const always = [{ picture: 'dust', at: 'centre', level: 'middle', size: 'full', depth: 'front' }];
    expect(problems(plan([shot([])], { places: [{ name: 'hall', always }] }))).toEqual([]);
    expect(problems(plan([shot([])], { places: [{ name: 'hall', always }, { name: 'Hall', always }] }))).toEqual(['The place “Hall” is listed twice.']);
    expect(problems(plan([shot([])], { places: [{ name: 'river', always }] }))).toEqual(['No shot uses the place “river”.']);
    expect(problems(plan([shot([])], { places: [{ name: 'hall', always: [] }] }))[0]).toMatch(/empty/);
  });
});

const picture = (name: string, hasAlpha = true, width = 200, height = 400): Asset => ({
  id: name.replace(/\W/g, '_'), kind: 'image', name, storage: 'copied', path: `assets/images/${name}`, sizeBytes: 10, sha256: 'a'.repeat(64), mime: 'image/png',
  image: { width, height, hasAlpha }, origin: { kind: 'import' }, importedAt: NOW,
});
const sound = (name: string, kind: 'import' | 'generated' = 'import'): Asset => ({
  id: name.replace(/\W/g, '_'), kind: 'audio', name, storage: 'copied', path: `assets/audio/${name}`, sizeBytes: 10, sha256: 'b'.repeat(64), mime: 'audio/wav',
  audio: { duration: 100, sampleRate: 48_000, channels: 1 }, origin: kind === 'import' ? { kind } : { kind, engine: 'voxcpm2' }, importedAt: NOW,
});
function project(...extra: Asset[]): ProjectDocument {
  const d = newProjectDocument({ ids: { project: 'p', scene: 's1', camera: 'cam' }, name: 'T', settings: NEW_PROJECT_DEFAULTS.settings, now: NOW, appVersion: '0.1.0' });
  const mine = ['alex-stand.png', 'alex-walk-1.png', 'alex-walk-2.png', 'alex-pose-sit.png', 'face.png', 'eyes-closed.png', 'arm.png', 'mia.png'].map((n) => picture(n));
  for (const a of [...mine, picture('hall.png', false, 1920, 1080), picture('crystal.png'), picture('puff-1.png'), picture('puff-2.png'), picture('puff-10.png'), sound('boom.wav'), sound('line.wav', 'generated'), ...extra]) d.entities.assets[a.id] = a;
  const id = (n: string) => n.replace(/\W/g, '_');
  const v = (n: string) => ({ id: `v${id(n)}`, name: n, assetId: id(n) });
  const still = { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1 };
  d.entities.characters['alex'] = {
    id: 'alex', name: 'Alex', kind: 'cutout', speakerColor: '#ffffff',
    rig: {
      parts: {
        body: { id: 'body', name: 'Body', swapSetId: 'poses', pivot: { x: 0, y: 0 }, rest: still },
        head: { id: 'head', name: 'Head', parentId: 'body', swapSetId: 'faces', pivot: { x: 1, y: 1 }, rest: still },
        arm: { id: 'arm', name: 'Right arm', parentId: 'body', assetId: id('arm.png'), pivot: { x: 1, y: 1 }, rest: still },
      },
      drawOrder: ['body', 'head', 'arm'],
      swapSets: {
        poses: { id: 'poses', slot: 'pose', name: 'Poses', defaultVariantId: v('alex-stand.png').id, variants: ['alex-stand.png', 'alex-walk-2.png', 'alex-walk-1.png', 'alex-pose-sit.png'].map(v) },
        // Named by the order of picking: the picture with closed eyes is called "Sad".
        faces: { id: 'faces', slot: 'expression', name: 'Expressions', defaultVariantId: v('face.png').id, variants: [v('face.png'), { ...v('eyes-closed.png'), name: 'Sad' }] },
      },
    },
  };
  d.entities.characters['mia'] = { id: 'mia', name: 'Mia', kind: 'static', speakerColor: '#ffffff', imageAssetId: 'mia_png' };
  d.entities.characters['bo'] = { id: 'bo', name: 'Bo', kind: 'static', speakerColor: '#ffffff' };
  return d;
}

describe('what the project offers (criterion 2)', () => {
  const offer = projectOffer(project());
  const who = (n: string) => offer.people.find((p) => p.name === n)!;
  it('names only what each person can do', () => {
    expect([...who('Alex').can].sort()).toEqual(['blink', 'feel', 'point', 'pose', 'say', 'slideTo', 'stand', 'walkTo', 'wave']);
    expect(who('Mia').can).toEqual(['say', 'stand', 'slideTo']);
    expect(who('Bo').can).toEqual(['say']);
    expect(who('Bo').blocked).toBe('Choose an image for this character.');
  });
  it('names poses by file and puts walk pictures in order', () => {
    expect(who('Alex').walk.map((w) => w.name)).toEqual(['alex-walk-1', 'alex-walk-2']);
    expect(who('Alex').faces.map((w) => w.name)).toEqual(['face', 'eyes-closed']);
  });
  it('tells places from things, leaves out pictures of a character and made voices', () => {
    expect(offer.pictures.filter((p) => p.role === 'place').map((p) => p.name)).toEqual(['hall']);
    expect(offer.pictures.map((p) => p.name)).not.toContain('alex-stand');
    expect(offer.sounds.map((s) => s.name)).toEqual(['boom']);
  });
  it('marks a picture that nothing explains, and believes the user', () => {
    const odd = picture('IMG_2041.jpg', false, 1600, 900);
    const get = (said = {}) => projectOffer(project(odd), said).pictures.find((p) => p.name === 'IMG_2041')!;
    expect(get()).toMatchObject({ role: 'place', unsure: true });
    expect(get({ [odd.id]: 'thing' })).toMatchObject({ role: 'thing', unsure: false });
  });
  it('takes a wide picture with a place name for a place, also when its file could be see-through', () => {
    const role = (name: string, w: number, h: number) => projectOffer(project(picture(name, true, w, h))).pictures.find((p) => p.name === name.replace('.png', ''));
    expect(role('Street.png', 1920, 1080)).toMatchObject({ role: 'place', unsure: true });
    expect(role('house.png', 400, 400)).toMatchObject({ role: 'thing', unsure: false });
    expect(role('ghost.png', 1920, 1080)).toMatchObject({ role: 'thing', unsure: false });
  });
  it('makes a series of numbered pictures and says what is wrong with it', () => {
    const puff = (o: typeof offer) => o.pictures.find((p) => p.name === 'puff')!;
    expect(puff(offer).problem).toBe('“puff-3” is missing between puff-2 and puff-10.');
    const doc = project();
    delete doc.entities.assets['puff_10_png'];
    expect(puff(projectOffer(doc))).toMatchObject({ assetIds: ['puff_1_png', 'puff_2_png'], problem: null });
    doc.entities.assets['puff_2_png']!.image!.width = 9;
    expect(puff(projectOffer(doc)).problem).toBe('The pictures of “puff” have different sizes.');
  });
  it('finds names without case or ending', () => {
    expect(findNamed(offer.pictures, 'Crystal.PNG')).toMatchObject({ ok: true, value: { name: 'crystal' } });
    expect(findNamed(projectOffer(project(picture('crystal.webp'))).pictures, 'crystal')).toEqual({ ok: false, why: 'several' });
  });
});

describe('a plan against the project (criterion 1)', () => {
  const against = (beats: Loose[], doc = project(), more: Loose = {}) => {
    const r = checkPlan(plan([shot(beats)], { people: [{ name: 'Alex', size: 'full' }, { name: 'Mia', size: 'full' }, { name: 'Teller', size: 'voice' }], ...more }));
    expect(r.ok ? [] : r.problems).toEqual([]);
    const before = serializeProject(doc);
    const out = checkAgainst((r as { plan: Plan }).plan, projectOffer(doc)).map(problemText);
    expect(serializeProject(doc)).toBe(before);
    return out;
  };
  const alex = stand('Alex', 'left');
  it('accepts what the project has; a narrator needs no character', () => {
    expect(against([alex, { do: 'walkTo', who: 'alex', to: 'right', speed: 'slow', start: 'after' }, { do: 'pose', who: 'Alex', name: 'Alex-Pose-Sit.png', start: 'after' }, show(), { do: 'sound', name: 'boom', start: 'with' }, { do: 'say', who: 'Teller', line: 'A.', start: 'after' }])).toEqual([]);
  });
  it('names what is missing', () => {
    expect(against([alex, stand('Mia', 'right'), { do: 'walkTo', who: 'Mia', to: 'centreRight', speed: 'normal', start: 'after' }])).toEqual(['Shot 1, action 3: Mia cannot walk. Use slideTo, or add two pictures with “walk” in the file name.']);
    expect(against([alex, { do: 'pose', who: 'Alex', name: 'alex-fly', start: 'after' }])).toEqual(['Shot 1, action 2: Alex has no pose “alex-fly”. The poses are: alex-stand, alex-walk-2, alex-walk-1, alex-pose-sit.']);
    expect(against([show({ picture: 'sword' }), show({ picture: 'sword' })])).toEqual(['Shot 1, action 1: The project has no picture “sword”.']);
    expect(against([show({ lasts: 'once' })])).toEqual(['Shot 1, action 1: “crystal” is one picture, so it cannot play once. Use “short”.']);
    expect(against([{ do: 'sound', name: 'line', start: 'after' }])).toEqual(['Shot 1, action 1: The project has no sound “line”.']);
    expect(against([], project(), { people: [{ name: 'Bo', size: 'full' }, { name: 'Zed', size: 'full' }] })).toEqual(['“Bo” cannot be shown: Choose an image for this character.', 'The project has no character “Zed”.']);
  });
  it('has a check for every action that needs something', () => {
    // A new action must be added to what a person can do, or it is refused for everybody.
    const personal = (ACTIONS as readonly Beat['do'][]).filter((a) => !['show', 'label', 'flash', 'shake', 'sound', 'pause'].includes(a));
    expect(personal.every((a) => projectOffer(project()).people[0]!.can.includes(a))).toBe(true);
  });
});
