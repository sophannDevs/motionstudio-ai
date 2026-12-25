// DEV-284 (STORY-09): an English prompt to a plan, by fixed rules. Every part is reported (2), the same input gives the
// same result with no network, clock or chance (3), and words live in one table (4). Criterion 1 needs prompts that were
// never used here, ten of them the owner's; the prompts below only guard against going backwards.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { checkAgainst, checkPlan, promptToPlan, readPrompt, type NamedPicture, type PersonOffer, type PictureOffer, type ProjectOffer, type ReaderNames, type Request } from '../../src/shared/plan';
import { VERBS } from '../../src/shared/plan/words';

const picture = (name: string, role: PictureOffer['role'] = 'thing'): PictureOffer => ({ name, role, unsure: false, assetIds: [name], problem: null });
const named = (list: string[]): NamedPicture[] => list.map((name) => ({ name, assetId: name }));
const person = (name: string, more: { poses?: string[]; faces?: string[]; walk?: string[]; arm?: boolean } = {}): PersonOffer => ({
  id: name, name, blocked: null, voiceOnly: false, poses: named(more.poses ?? []), faces: named(more.faces ?? []), walk: named(more.walk ?? []),
  can: ['say', 'stand', 'slideTo', ...(more.poses ? (['pose'] as const) : []), ...(more.faces ? (['feel'] as const) : []), ...(more.walk ? (['walkTo'] as const) : []), ...(more.arm ? (['wave', 'point'] as const) : [])],
});
const mia = person('Mia', { poses: ['mia-stand', 'mia-look-around', 'mia-sit'], faces: ['mia-happy', 'mia-scared'], walk: ['mia-walk-1', 'mia-walk-2'], arm: true });
const alex = person('Alex');
const offer: ProjectOffer = { people: [mia], pictures: [picture('street', 'place'), picture('kitchen', 'place'), picture('door-closed'), picture('door-open'), picture('crystal')], sounds: [] };
const both: ProjectOffer = { ...offer, people: [mia, alex] };
const beats = (p: string, o = offer) => promptToPlan(p, o).plan?.shots.map((s) => s.beats.map((b) => [b.do, ...Object.entries(b).filter(([k]) => ['who', 'to', 'at', 'name', 'picture', 'line', 'speed'].includes(k)).map(([, v]) => String(v))].join(' ')));

describe('a prompt to a plan', () => {
  it("makes the brief's example, with a reason for what is missing", () => {
    const r = promptToPlan('The character slowly walks toward the door, looks around nervously, opens the door, and walks inside. The camera slowly zooms in while rain falls in the background.', offer);
    expect(r.names).toEqual([{ said: 'character', person: 'Mia', sure: true }]);
    expect(r.plan!.shots).toHaveLength(1);
    expect(r.plan!.shots[0]).toMatchObject({ place: 'street', move: 'gentleZoomIn' });
    expect(beats('The character slowly walks toward the door, looks around nervously, opens the door, and walks inside.')).toEqual([
      ['stand Mia centreLeft', 'show door-closed centre', 'walkTo Mia centreRight slow', 'pose Mia mia-look-around', 'show door-open centre', 'walkTo Mia offRight normal'],
    ]);
    const rain = r.report.find((l) => l.text.startsWith('rain'))!;
    expect(rain).toMatchObject({ result: 'notPossible' });
    expect(rain.why).toContain('DEV-285');
  });
  it('always gives a plan that the check accepts', () => {
    for (const row of rows()) {
      const o: ProjectOffer = { ...both, people: [...row.names.people.map((p) => ({ ...mia, id: p.name, name: p.name }))], pictures: [...row.names.places.map((n) => picture(n, 'place')), ...row.names.things.map((n) => picture(n))] };
      const { plan } = promptToPlan(row.prompt, o);
      if (!plan) continue;
      expect(checkPlan(plan), row.prompt).toMatchObject({ ok: true });
      expect(checkAgainst(plan, o), row.prompt).toEqual([]);
    }
  });
  it('uses scenes, lines in quotation marks and a cut to another place', () => {
    const r = promptToPlan('Scene 1: Mia enters from the left. She says "Hello."\n\nScene 2: Cut to the kitchen. Mia sits.', offer);
    expect(r.plan!.shots.map((s) => s.place)).toEqual(['street', 'kitchen']);
    expect(beats('Mia enters from the left. She says "Hello."')).toEqual([['stand Mia offLeft', 'walkTo Mia centreLeft normal', 'say Mia Hello.']]);
  });
  it('names the picture to add when one is missing', () => {
    expect(promptToPlan('Alex sits down.', both).report).toEqual([{ part: 0, result: 'notPossible', text: 'Alex sits down', does: 'Nothing.', why: 'Alex has no picture for this. Add a pose named “alex-sit”.' }]);
    expect(promptToPlan('Alex walks to Mia.', both).report[0]).toMatchObject({ result: 'changed', why: 'Alex slides, because there are no two pictures with “walk” in the file name.' });
  });
  it('leaves out what the user left out, and keeps the numbers of the other parts', () => {
    const p = 'Mia waves. Alex sits down. Mia sits.';
    const r = promptToPlan(p, both, {}, new Set([1]));
    expect(r.report.map((l) => [l.part, l.result, l.leftOut ?? false])).toEqual([[0, 'understood', false], [1, 'changed', true], [2, 'understood', false]]);
    expect(JSON.stringify(r.plan)).not.toContain('Alex');
  });
  it('makes nothing without a picture of a place', () => {
    const r = promptToPlan('Mia waves.', { ...offer, pictures: [] });
    expect(r.plan).toBeNull();
    expect(r.report.every((l) => l.result === 'notPossible')).toBe(true);
  });
  it('ends a close shot when somebody else acts, and keeps a pose over the cut', () => {
    const r = promptToPlan('Mia sits. Close-up of Mia. She smiles. Alex enters.', both);
    expect(r.plan!.shots.map((s) => s.framing)).toEqual(['wide', 'close', 'wide']);
    expect(r.plan!.shots[2]!.beats[0]).toMatchObject({ do: 'pose', who: 'Mia', name: 'mia-sit' });
  });
});

describe("the user's own pictures and sounds (DEV-286)", () => {
  const king = person('Oro', { poses: ['oro-stand', 'oro-surprised', 'oro-sit'] });
  const near = person('Oro Close', { poses: ['oro-close-calm', 'oro-close-shocked-surprised', 'oro-close-tears'] });
  const court: ProjectOffer = {
    people: [{ ...king, close: 'Oro Close' }, { ...near, closeOf: 'Oro' }, mia],
    pictures: [picture('yard', 'place'), picture('yard-dawn', 'place'), picture('yard-blur', 'place'), picture('lamp'), picture('gem'), picture('glow'), picture('aura')], sounds: named(['bell', 'footsteps']),
  };
  const at = (p: string) => promptToPlan(p, court);

  it('uses the close-up drawing in a close shot, and brings everybody back afterwards', () => {
    const { plan, report } = at('Wide shot of the yard. Oro stands at the right. Mia stands at the left.\n\nClose-up of Oro on the blurred yard. He is surprised. He says "Oh."\n\nMia waves.');
    expect(report.map((l) => l.result)).toEqual(Array(7).fill('understood'));
    expect(plan!.people).toEqual([{ name: 'Oro', size: 'full' }, { name: 'Mia', size: 'full' }, { name: 'Oro Close', size: 'bust', drawingOf: 'Oro' }]);
    expect(plan!.shots.map((s) => s.place)).toEqual(['yard', 'yard-blur', 'yard']);
    expect(plan!.shots[1]!.beats.map((b) => ('who' in b ? `${b.do} ${b.who}` : b.do))).toEqual(['stand Oro Close', 'pose Oro Close', 'say Oro']);
    expect(plan!.shots[2]!.beats.slice(0, 2)).toMatchObject([{ do: 'stand', who: 'Oro', at: 'right' }, { do: 'stand', who: 'Mia', at: 'left' }]);
  });
  it('learns who the king is from the prompt itself, and knows when it cannot know', () => {
    for (const first of ['King Oro stands at the right', 'The king Oro stands at the right']) {
      const { report, names } = at(`${first}. Mia stands at the left. The king is surprised. He says "Oh."`);
      expect(names).toEqual([{ said: 'king', person: 'Oro', sure: true }]);
      expect(report.map((l) => l.result), first).toEqual(['understood', 'understood', 'understood', 'understood']);
      expect(report[3]!.does).toContain('Oro');
    }
    // A comma does not make a title.
    for (const trap of ['Beside the king, Mia bows.', 'Next to Mia, the king smiles.']) {
      const r = at(`Oro and Mia stand in the yard. ${trap} The king says "Oh."`);
      expect(r.names.some((n) => n.person === 'Mia'), trap).toBe(false);
      expect(r.plan!.shots.flatMap((s) => s.beats).some((b) => b.do === 'say'), trap).toBe(false);
      const known = at(`King Oro and Mia stand in the yard. ${trap} The king says "Oh."`);
      expect(known.plan!.shots.flatMap((s) => s.beats).find((b) => b.do === 'say'), trap).toMatchObject({ who: 'Oro' });
    }
    // The user's own choice wins.
    expect(promptToPlan('King Oro stands. The king says "Oh."', court, { Mia: ['king'] }).plan!.shots.flatMap((s) => s.beats).find((b) => b.do === 'say')).toMatchObject({ who: 'Mia' });
    // The name may come later than the word.
    expect(at('Mia waves. The king is surprised. King Oro sits.').names).toEqual([{ said: 'king', person: 'Oro', sure: true }]);
    const lost = at('Oro and Mia stand in the yard. The king is surprised. He says "Oh."');
    expect(lost.names).toEqual([{ said: 'king', person: null, sure: false }]);
    expect(lost.report.at(-1)).toMatchObject({ result: 'notPossible' });
    expect(lost.plan!.shots.flatMap((s) => s.beats).some((b) => b.do === 'say')).toBe(false);
    // Somebody named after it is "he" again.
    expect(at('Oro and Mia stand in the yard. The king waves. Oro sits. He is surprised.').report.at(-1)!.does).toContain('Oro');
  });
  it('does not freeze on a sentence without an end', () => {
    for (const long of [`Camera zooms in. x ${'king '.repeat(3900)}`, `a b ${'looking sad '.repeat(1650)}`]) {
      const start = performance.now();
      const { report } = at(long);
      expect(performance.now() - start).toBeLessThan(500);
      expect(report.at(-1)!.why).toContain('at most 200 words');
    }
  });
  it('leaves everybody else out of a close-up in the same place', () => {
    const { plan } = at('Oro and Mia stand in the yard. Close-up: Oro is surprised. Mia waves.');
    expect(checkPlan(plan)).toMatchObject({ ok: true });
    // The blurred picture of the yard is behind them, so nobody else has to be sent away.
    expect(plan!.shots[1]!.place).toBe('yard-blur');
    expect(plan!.shots[1]!.beats).toMatchObject([{ who: 'Oro Close' }, { do: 'pose' }]);
    expect(plan!.shots[2]!.beats.filter((b) => b.do === 'stand')).toHaveLength(2);
  });
  it('writes names, plays sounds and makes light', () => {
    const { plan, report } = at('Mia walks in from the left. Footsteps. Her name pops up above her. We hear a bell. A gem appears and its light grows. A red aura appears behind Mia.');
    expect(report.filter((l) => l.result === 'notPossible')).toEqual([]);
    const all = plan!.shots[0]!.beats;
    expect(all.filter((b) => b.do === 'sound').map((b) => b.name)).toEqual(['footsteps', 'bell']);
    // Footsteps are heard during the walk.
    expect(all.find((b) => b.do === 'sound')).toMatchObject({ name: 'footsteps', start: 'with' });
    expect(all.find((b) => b.do === 'label')).toMatchObject({ text: 'Mia', on: 'Mia', enter: 'pop' });
    expect(all.filter((b) => b.do === 'show')).toMatchObject([{ picture: 'gem' }, { picture: 'glow', look: 'shine', enter: 'grow', at: 'centre' }, { picture: 'aura', at: 'centreLeft', depth: 'behind' }]);
  });
  it('finds a place by the time of day, and keeps things after a cut', () => {
    expect(at('Mia waves in the yard.\n\nFade to the same yard at sunrise.').plan!.shots.map((s) => [s.place, s.transition])).toEqual([['yard', 'cut'], ['yard-dawn', 'fade']]);
    const { plan } = at('Oro stands at the right. Lamps flicker. Medium shot of Oro.');
    expect(plan!.shots.map((s) => s.beats.flatMap((b) => (b.do === 'show' ? [`${b.picture} ${b.at} ${b.enter}`] : [])))).toEqual([['lamp left fade', 'lamp centreRight fade', 'glow left fade', 'glow centreRight fade'], ['lamp left cut', 'lamp centreRight cut', 'glow left cut', 'glow centreRight cut']]);
  });
  it('keeps people, and what burns, in the next shots of the same place', () => {
    const { plan } = at('Oro stands at the right. A small lamp burns at 95% across and 49% down.\n\nMia walks in from the left.\n\nFade to the same yard at sunrise. Oro waves.');
    expect(plan!.shots.map((s) => [s.place, s.transition, s.move])).toEqual([['yard', 'cut', 'gentleZoomIn'], ['yard', 'cut', 'gentleZoomIn'], ['yard-dawn', 'fade', 'gentleZoomIn']]);
    for (const s of plan!.shots.slice(0, 2)) expect(s.beats.find((b) => b.do === 'show')).toMatchObject({ picture: 'lamp', at: 'right', spot: { x: 0.95, y: 0.49 }, size: 'small' });
    // The night's flame is not lit in the morning, but everybody is still there.
    expect(plan!.shots[2]!.beats.filter((b) => b.do === 'show')).toEqual([]);
    expect(plan!.shots[2]!.beats.flatMap((b) => (b.do === 'stand' ? [b.who] : [])).sort()).toEqual(['Mia', 'Oro']);
    expect(checkPlan(plan)).toMatchObject({ ok: true });
  });
  it('moves the camera a little, unless it must stay still or the picture shakes', () => {
    const moves = (p: string) => at(p).plan!.shots.map((s) => s.move);
    expect(moves('Mia waves.')).toEqual(['gentleZoomIn']);
    expect(moves('Mia waves. The camera stays still.')).toEqual(['none']);
    expect(moves('Mia waves. The camera shakes.')).toEqual(['none']);
  });
  it('knows who is small, and a title that belongs to a name', () => {
    const size = (p: string) => at(p).plan!.people.find((x) => x.name === 'Mia')!.size;
    expect(size('Mia waves.')).toBe('full');
    for (const p of ['Little Mia waves.', 'Mia is small. Mia waves.', 'The girl Mia waves.']) expect(size(p), p).toBe('child');
    const { plan, report } = at('King Oro stands at the right. Mia is small. His name appears.');
    expect(report.filter((l) => l.result === 'notPossible')).toEqual([]);
    expect(plan!.shots[0]!.beats.find((b) => b.do === 'label')).toMatchObject({ text: 'King Oro' });
  });
  it('says so when there is no such sound or light', () => {
    expect(at('We hear the sound of a drum.').report[0]!.why).toBe('The project has no sound with this name. Import one in the Library.');
    expect(promptToPlan('Mia waves. Sun rays grow.', offer).report[1]!.why).toContain('no picture of light');
  });
});

describe('nothing disappears (criterion 2)', () => {
  const names: ReaderNames = { people: [{ name: 'Mia' }, { name: 'Alex' }], things: ['ball'], places: ['street'] };
  const items = (p: string) => readPrompt(p, names).scenes.flatMap((s) => s.items);
  it.each(['Mia is up again.', 'Mia juggles.', 'Mia does not smile.', 'The spaceship lands.', 'Alex forgives Mia.', 'The narrator speaks.', 'Blorp.'])('says that it cannot use “%s”', (p) => {
    expect(items(p).map((i) => i.kind)).toEqual(['unread']);
  });
  it('marks words that it left out, and a doubt about who is meant', () => {
    const [a] = items('Mia waves elegantly.') as { request: Request }[];
    expect(a!.request.unread).toEqual(['elegantly']);
    const last = items('Mia waves. Alex waves. She smiles.').at(-1) as { request: Request };
    expect(last.request.doubt).toBe('“she” can be Mia or Alex.');
  });
  it('keeps every word of a long prompt in its report', () => {
    const p = Array.from({ length: 60 }, (_, i) => (i % 2 ? 'Mia waves.' : 'Mia juggles.')).join(' ');
    expect(promptToPlan(p, offer).report).toHaveLength(60);
  });
});

describe('fixed rules (criteria 3 and 4)', () => {
  it('gives the same result each time, without clock, chance or network', () => {
    const no = () => { throw new Error('not allowed'); };
    vi.spyOn(Math, 'random').mockImplementation(no);
    vi.spyOn(Date, 'now').mockImplementation(no);
    vi.stubGlobal('fetch', no);
    try {
      const p = 'Mia walks to the door while the camera pans left. She is scared. The crystal floats above her.';
      expect(promptToPlan(p, both)).toEqual(promptToPlan(p, both));
    } finally {
      vi.restoreAllMocks();
      vi.unstubAllGlobals();
    }
  });
  it('knows each word of the table once', () => {
    const all = VERBS.flatMap((v) => v.words);
    expect(all.filter((w, i) => all.indexOf(w) !== i)).toEqual([]);
  });
  it('takes the sign for quotations, and names of object properties, as plain words', () => {
    expect(promptToPlan('Narrator §7. Mia says §0.', offer).report.length).toBeGreaterThan(0);
    for (const odd of ['constructor', '__proto__', 'toString']) {
      const p = person(odd, { poses: [`mia-${odd}`] });
      expect(() => promptToPlan(`${odd} sits. ${odd} waves. Mia ${odd}s.`, { ...offer, people: [p, mia], pictures: [...offer.pictures, picture(odd)] })).not.toThrow();
    }
  });
  it('says when a prompt is too long, and makes a long title short', () => {
    const r = promptToPlan(`${'Mia waves. '.repeat(1_900)}`, offer);
    expect(r.report.at(-1)!.why).toBe('A prompt has at most 20,000 characters. The rest is left out.');
    expect(promptToPlan(`Scene: ${'x'.repeat(130)}\nMia waves.`, offer).plan!.shots[0]!.title).toHaveLength(120);
  });
  it('answers a long hostile text quickly', () => {
    const names: ReaderNames = { people: [{ name: 'Mia' }], things: Array.from({ length: 300 }, (_, i) => `thing-${i}`), places: ['street'] };
    for (const t of ['"'.repeat(20_000), 'and '.repeat(5_000), ', '.repeat(10_000), 'scene '.repeat(3_300), ' '.repeat(20_000), 'Mia and '.repeat(2_500), 'a'.repeat(20_000), 'walks '.repeat(3_300), '-'.repeat(20_000), 'constructor __proto__ toString '.repeat(600), `scene${' '.repeat(19_000)}x`, `a${' '.repeat(19_000)}b`, `${'!'.repeat(19_000)}x`, 'a,'.repeat(10_000)]) {
      const from = performance.now();
      readPrompt(t, names);
      expect(performance.now() - from, t.slice(0, 12)).toBeLessThan(2_000);
    }
  });
});

const CAST: Record<string, ReaderNames> = {
  A: { people: [{ name: 'Alex', also: ['boy'] }, { name: 'Mia', also: ['girl'] }, { name: 'dog' }], things: ['door-closed', 'door-open', 'lantern', 'ball', 'tree', 'house'], places: ['street', 'garden', 'kitchen'] },
  P: { people: [{ name: 'Tam' }, { name: 'Gale' }], things: ['letter', 'star-burst', 'question-mark', 'bolt', 'cake', 'crowd'], places: ['town', 'deck'] },
  B: { people: [{ name: 'Lina' }, { name: 'Oren' }], things: ['lantern', 'bench'], places: ['workshop', 'pier'] },
};
function rows() {
  return readFileSync(path.resolve(__dirname, '../fixtures/prompts/prompts.txt'), 'utf8')
    .split(/\r?\n/)
    .filter((l) => l !== '' && !l.startsWith('#'))
    .map((l) => {
      const [cast, prompt, want] = l.split(' | ') as [string, string, string];
      return { names: CAST[cast]!, prompt, want: want.split(' ; ').map((x) => x.trim()) };
    });
}
function signature(q: Request): string {
  const a = q.ask;
  const what = (): string => {
    switch (a.do) {
      case 'person': return `${a.who}:${a.step.kind === 'move' ? a.step.how : a.step.kind === 'act' ? a.step.act : a.step.kind === 'feel' ? a.step.mood : a.step.pose[0]!}${a.target ? `>${a.target}` : ''}`;
      case 'thing': return `${a.thing}:${a.step}`;
      case 'line': return `${a.who}:says`;
      case 'weather': return `air:${a.what}`;
      case 'framing': return `frame:${a.framing}`;
      case 'camera': return `cam:${a.move}`;
      case 'cut': return a.how;
      default: return a.do;
    }
  };
  return `${what()}${q.at ? `@${q.at}` : ''}${q.from ? `<${q.from}` : ''}${q.above ? `^${q.above}` : ''}${q.speed ? `!${q.speed}` : ''}`;
}
describe('the practice prompts', () => {
  it('stay at 90 % right, with at most 4 % wrong and not marked', () => {
    let total = 0, right = 0, silent = 0;
    for (const row of rows()) {
      const got = readPrompt(row.prompt, row.names).scenes.flatMap((s) => s.items).map((i) => (i.kind === 'unread' ? { k: 'x', marked: true } : { k: signature(i.request), marked: i.request.doubt !== undefined || i.request.unread.length > 0 }));
      total += row.want.length;
      for (const w of row.want) {
        const at = got.findIndex((g) => g.k === w);
        if (at < 0) continue;
        right++;
        got.splice(at, 1);
      }
      silent += got.filter((g) => !g.marked).length;
    }
    expect(total).toBeGreaterThan(350);
    expect(right / total).toBeGreaterThanOrEqual(0.9);
    expect(silent / total).toBeLessThanOrEqual(0.04);
  });
});
