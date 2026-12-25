// The prompt reader (STORY-09, DEV-284; DEC-062): an English animation prompt to requests, by fixed rules. No model, no
// network, no clock and no chance: the same prompt and pictures give the same requests. What it cannot read, it says; a
// wrong guess that looks right is worse than a gap, so a doubt is always marked. The words are in words.ts.
import { BESIDE, MOODS, PERSON_NOUNS, QUIET, SPEEDS, VERBS, WEATHER, type PersonStep, type ThingStep } from './words';
import { planKey, type CameraMove, type ShowPosition } from './format';

export const PROMPT_LIMIT = 20_000;
/** A plan has at most 40 shots of 24 actions; more clauses than this cannot be shown anyway. */
const CLAUSE_LIMIT = 1_000;
/** The time to read a sentence grows with the square of its length. */
const SENTENCE_WORDS = 200;

export interface ReaderNames {
  /** `also`: other names the user gave, such as "the king". */
  people: readonly { name: string; also?: readonly string[]; poses?: readonly string[] }[];
  things: readonly string[];
  places: readonly string[];
  sounds?: readonly string[];
}

export type Subject = { person: string } | { thing: string } | { weather: string };
export type Ask =
  | { do: 'person'; who: string; step: PersonStep; target?: string }
  | { do: 'thing'; thing: string; step: ThingStep }
  | { do: 'line'; who: string; line: string }
  | { do: 'sound'; sound: string }
  /** The person's name, written in the picture. */
  | { do: 'label'; who: string; pops: boolean }
  /** Light: of a thing, or of the whole picture. */
  | { do: 'light'; said: string; of?: string }
  | { do: 'weather'; what: string }
  | { do: 'framing'; framing: 'wide' | 'medium' | 'close'; on?: string; place?: string }
  | { do: 'camera'; move: CameraMove | 'follow' | 'shake' | 'tilt'; on?: string }
  | { do: 'cut'; how: 'cut' | 'fade'; place?: string }
  | { do: 'place'; place: string }
  | { do: 'black'; how: 'in' | 'out' }
  | { do: 'flash' }
  /** Somebody is small in the whole story. */
  | { do: 'small'; who: string }
  | { do: 'pause' };

export interface Request {
  ask: Ask;
  /** Together with the request before it, or after it. */
  start: 'after' | 'with';
  speed?: 'slow' | 'fast';
  mood?: string;
  at?: ShowPosition;
  /** "At 95% across and 49% down". */
  spot?: { x: number; y?: number };
  from?: 'left' | 'right';
  /** Above this person. */
  above?: string;
  /** Behind or beside this person. */
  near?: string;
  /** Between the people of the picture. */
  between?: true;
  size?: 'small' | 'large';
  /** The words of the prompt this came from. */
  text: string;
  /** Why the reader is not sure; the user is asked. */
  doubt?: string;
  /** Words of the clause that were not used. */
  unread: string[];
}
export interface Unread {
  text: string;
  why: string;
}
export interface ReadScene {
  title?: string;
  place?: string;
  /** Requests, and what was not understood, in the order of the prompt. */
  items: ({ kind: 'request'; request: Request } | { kind: 'unread'; unread: Unread })[];
}
export interface Reading {
  scenes: ReadScene[];
  /** "The king" is Varro: every other name that was tied to a person, for the user to see. */
  /** Words for a person, and whom they mean; `null`: nobody the app knows, so the user is asked. */
  names: { said: string; person: string | null; sure: boolean }[];
  /** People the prompt calls small, little or a child. */
  small: string[];
  /** "King Varro", as the prompt writes it, by the person's name. */
  titled: Record<string, string>;
}

// ---- words and their forms ------------------------------------------------------------------------------------------

const IRREGULAR: Readonly<Record<string, string>> = {
  go: 'went gone', come: 'came', run: 'ran running', stand: 'stood', sit: 'sat', fall: 'fell fallen', fly: 'flew flown flies', say: 'said', speak: 'spoke', tell: 'told', hold: 'held', give: 'gave', take: 'took', leave: 'left leaving', lie: 'lay lies lying',
  rise: 'rose', shake: 'shook', read: '', draw: 'drew', eat: 'ate', drink: 'drank', hit: '', swing: 'swung', strike: 'struck', fight: 'fought', hide: 'hid', weep: 'wept', shine: 'shone', grow: 'grew', spin: 'spun', swell: '', light: 'lit', freeze: 'froze', get: 'got', beat: '', think: 'thought', show: 'shown',
};
/** Forms that are more often another word: "left" is a side. */
const NOT_A_FORM = new Set(['left', 'lay']);
function formsOf(base: string): string[] {
  const out = [base];
  const stem = base.replace(/e$/, '');
  const double = /^[^aeiou]*[aeiou][bdgklmnprt]$/.test(base) ? base + base.slice(-1) : null;
  if (/[^aeiou]y$/.test(base)) out.push(`${base.slice(0, -1)}ies`, `${base.slice(0, -1)}ied`, `${base}ing`);
  else {
    out.push(/(s|x|z|ch|sh|o)$/.test(base) ? `${base}es` : `${base}s`, `${stem}ed`, `${/ee$/.test(base) ? base : stem}ing`);
    if (double) out.push(`${double}ed`, `${double}ing`);
  }
  out.push(...(Object.hasOwn(IRREGULAR, base) ? IRREGULAR[base]! : '').split(' ').filter((w) => w !== '' && !NOT_A_FORM.has(w)));
  return out;
}
interface VerbForm {
  /** The first word's forms, then the other words as they are. */
  first: Set<string>;
  rest: string[];
  person?: PersonStep;
  thing?: ThingStep;
}
const VERB_FORMS: readonly VerbForm[] = VERBS.flatMap((v) =>
  v.words.map((w) => {
    const [first, ...rest] = w.split(' ');
    return { first: new Set(formsOf(first!)), rest, ...(v.person ? { person: v.person } : {}), ...(v.thing ? { thing: v.thing } : {}) };
  }),
).sort((a, b) => b.rest.length - a.rest.length);

const MOOD_OF = new Map(Object.entries(MOODS).flatMap(([m, list]) => list.map((w) => [w, m] as const)));
const WEATHER_OF = new Map(Object.entries(WEATHER).flatMap(([m, list]) => list.map((w) => [w, m] as const)));
const singular = (w: string) => (/(ch|sh|x|ss)es$/.test(w) ? w.slice(0, -2) : /[^s]s$/.test(w) ? w.slice(0, -1) : w);
const wordsOf = (name: string): string[] => name.toLowerCase().replace(/([\p{Ll}])(\p{Lu})/gu, '$1 $2').match(/[\p{L}\p{M}]+|\p{N}+/gu) ?? [];

// ---- one clause -----------------------------------------------------------------------------------------------------

interface Token {
  w: string;
  used: boolean;
}
type Mention = { at: number; end: number } & ({ person: string; doubt?: string } | { thing: string } | { role: string });

const NEGATION = new Set(['not', 'never', 'no', 'without', 'nobody', 'nothing', "doesn't", "don't", "isn't", "won't", "can't", "didn't", 'cannot', 'avoid']);
/** A clause of only these words asks for nothing. */
const EMPTY = new Set(['and', 'then', 'the', 'a', 'an', 'but', 'so', 'now', 'next', 'finally', 'again', 'also', 'first', 'with', 'while', 'as', 'in', 'to', 'of']);
const UNREAL = new Set(['almost', 'nearly', 'wants', 'want', 'wanted', 'tries', 'try', 'trying', 'pretends', 'imagines', 'dreams', 'remembers', 'if', 'would', 'could', 'might', 'maybe']);
const CAMERA_SUBJECT = new Set(['camera', 'shot', 'view', 'lens', 'zoom', 'close-up', 'closeup', 'framing']);

/** The words of a text. "hall-dawn" is two words, as in a file name; "close-up" and "centre-left" stay one. */
const tokensOf = (text: string): Token[] =>
  (text.toLowerCase().replace(/[’‘]/g, "'").match(/§\d+|[\p{L}\p{M}\p{N}]+(?:['-][\p{L}\p{M}\p{N}]+)*/gu) ?? [])
    .flatMap((w) => (/^close-ups?$|^(centre|center|middle)-(left|right)$/.test(w) ? [w] : w.split('-')))
    .map((w) => ({ w, used: false }));

interface Known<T> {
  words: string[];
  is: T;
}
/** The names with their words, longest first, worked out once for a prompt. */
interface Index {
  people: Known<string>[];
  things: Known<string>[];
  places: Known<string>[];
  sounds: Known<string>[];
  /** Forms of the words in pose files: "casts" for "neri-pose-cast". */
  poses: { who: string; name: string; forms: Set<string> }[];
}
function indexOf(n: ReaderNames): Index {
  const sorted = (l: { name: string; is: string }[]) => l.map((x) => ({ words: wordsOf(x.name), is: x.is, name: x.name })).filter((x) => x.words.length > 0).sort((a, b) => b.words.length - a.words.length || b.name.length - a.name.length);
  return {
    people: sorted(n.people.flatMap((p) => [p.name, ...(p.also ?? [])].map((name) => ({ name, is: p.name })))),
    things: sorted(n.things.map((name) => ({ name, is: name }))),
    places: sorted(n.places.map((name) => ({ name, is: name }))),
    sounds: sorted((n.sounds ?? []).map((name) => ({ name, is: name }))),
    poses: n.people.flatMap((p) => {
      const own = new Set(wordsOf(p.name));
      return (p.poses ?? []).map((name) => ({ who: p.name, name, forms: new Set(wordsOf(name).filter((w) => w.length > 2 && w !== 'pose' && !QUIET.has(w) && !own.has(w)).flatMap(formsOf)) }));
    }),
  };
}
/** Other words for the ones that a picture of a place is named with: "at sunrise" for "hall-dawn". */
const SAME_WORD: Readonly<Record<string, string>> = { sunrise: 'dawn', daybreak: 'dawn', morning: 'dawn', sunset: 'dusk', evening: 'dusk', twilight: 'dusk', nighttime: 'night', midnight: 'night', daytime: 'day', daylight: 'day', blurred: 'blur', blurry: 'blur' };
const plainWord = (w: string) => (Object.hasOwn(SAME_WORD, w) ? SAME_WORD[w]! : w);
/** The place that these words name, and which words did. "The hall at sunrise" is "hall-dawn", if there is one. */
function placeIn(words: readonly string[], places: readonly Known<string>[]): { place: string; used: number[] } | null {
  const said = words.map(plainWord);
  for (const p of places) {
    const together = said.findIndex((_, i) => p.words.every((x, j) => said[i + j] === plainWord(x)));
    if (together >= 0) return { place: p.is, used: p.words.map((_, j) => together + j) };
    // Only the first word, "hall", has to be said as it is; the words that tell it from other halls may be anywhere.
    const used = p.words.map((x) => said.indexOf(plainWord(x)));
    if (p.words.length > 1 && used.every((i) => i >= 0)) return { place: p.is, used };
  }
  return null;
}
/** Words that only say how something looks. The app cannot see colours, and the picture has its own. */
const LOOKS = new Set('red blue green yellow golden gold orange purple violet pink white black grey gray silver brown dark bright pale shiny glowing magic magical beautiful old new wooden mysterious warm cold strange lone same'.split(' '));
const SIZES: Readonly<Record<string, 'small' | 'large'>> = { small: 'small', tiny: 'small', little: 'small', big: 'large', large: 'large', huge: 'large', giant: 'large', enormous: 'large' };
const LIGHT = /^(light|lights|glow|rays?|sunlight|sunbeams?|sunrays?|shine|radiance)$/;

interface State {
  index: Index;
  names: ReaderNames;
  /** The last person who acted, and the last thing. */
  lastActor: string | null;
  /** The person of the close shot just asked for: "he" is that one. */
  focus: string | null;
  /** Why it is not sure who acted last; it goes on until somebody is named. */
  actorDoubt: string | undefined;
  lastThing: string | null;
  /** People named so far, the latest last. */
  seen: string[];
  gender: Map<string, 'he' | 'she'>;
  /** "king" → the person it was tied to. */
  roles: Map<string, { person: string; sure: boolean }>;
  /** Words for a person that nobody could be found for. */
  strangers: Set<string>;
  /** The latest of them, while nobody else has been named: "he" may be that one, so it is nobody the app knows. */
  stranger: string | null;
  /** What the clause before was about, for "…, then zooms out". */
  about: 'person' | 'thing' | 'camera' | null;
  quotes: string[];
  clauses: number;
  /** The last action was a look, for "looks down, then up". */
  looked: boolean;
}

/** Whom "the king" means: a name that has the word; else the one person nobody else is; else a doubt. */
function personForRole(s: State, role: string): { person: string; sure: boolean } | null {
  const known = s.roles.get(role);
  if (known) return known;
  const people = s.names.people;
  const hit = people.filter((p) => [p.name, ...(p.also ?? [])].some((n) => wordsOf(n).includes(role)));
  let found: { person: string; sure: boolean } | null = null;
  if (hit.length === 1) found = { person: hit[0]!.name, sure: true };
  else if (people.length === 1) found = { person: people[0]!.name, sure: true };
  else {
    const g = PERSON_NOUNS[role];
    const taken = new Set([...s.roles.values()].map((r) => r.person));
    const fits = people.filter((p) => !taken.has(p.name) && (g === 'any' || g === undefined || (s.gender.get(p.name) ?? g) === g));
    if (fits.length === 1) found = { person: fits[0]!.name, sure: false };
  }
  if (found) {
    s.roles.set(role, found);
    const g = PERSON_NOUNS[role];
    if ((g === 'he' || g === 'she') && !s.gender.has(found.person)) s.gender.set(found.person, g);
  }
  return found;
}

/** Whom "he" or "she" means. The last person who acted, unless that is known to be the other one. */
function personForPronoun(s: State, g: 'he' | 'she'): { person: string; doubt?: string } | null {
  if (s.stranger !== null && (PERSON_NOUNS[s.stranger] === g || PERSON_NOUNS[s.stranger] === 'any')) return null;
  const fits = s.seen.filter((p) => (s.gender.get(p) ?? g) === g);
  if (fits.length === 0) return null;
  if (s.focus !== null && fits.includes(s.focus)) return { person: s.focus };
  const known = fits.filter((p) => s.gender.get(p) === g);
  // One person is known to be "he", so "he" is that person; the others were never called so.
  if (known.length === 1) return { person: known[0]! };
  const pick = s.lastActor !== null && fits.includes(s.lastActor) ? s.lastActor : fits[fits.length - 1]!;
  if (fits.length === 1) s.gender.set(pick, g);
  return { person: pick, ...(fits.length > 1 ? { doubt: `“${g}” can be ${fits.join(' or ')}.` } : {}) };
}

function mentionsIn(t: Token[], s: State): Mention[] {
  const out: Mention[] = [];
  const free = (i: number, n: number) => !out.some((m) => i < m.end && i + n > m.at);
  const match = (w: readonly string[], i: number) =>
    w.every((x, j) => t[i + j] !== undefined && (t[i + j]!.w === x || t[i + j]!.w === `${x}'s` || ((w.length > 1 || x.length > 2) && singular(t[i + j]!.w) === singular(x)))) ? w.length : 0;
  const { people, things } = s.index;
  for (let i = 0; i < t.length; i++) {
    for (const p of people) {
      const n = match(p.words, i);
      if (n && free(i, n)) out.push({ at: i, end: i + n, person: p.is });
    }
    for (const x of things) {
      const n = match(x.words, i);
      if (n && free(i, n)) out.push({ at: i, end: i + n, thing: x.is });
    }
  }
  for (let i = 0; i < t.length; i++) {
    if (!free(i, 1)) continue;
    const w = t[i]!.w.replace(/'s$/, '');
    if (Object.hasOwn(PERSON_NOUNS, w)) {
      const p = personForRole(s, w);
      if (!p) s.strangers.add(w);
      s.stranger = p ? null : w;
      out.push(p ? { at: i, end: i + 1, person: p.person, ...(p.sure ? {} : { doubt: `“${w}” is taken to be ${p.person}.` }) } : { at: i, end: i + 1, role: w });
      continue;
    }
    // "Door" for "door-closed" and "door-open"; only when all such pictures begin with the word.
    if (!QUIET.has(w) && things.some((n) => n.words.length > 1 && singular(n.words[0]!) === singular(w))) out.push({ at: i, end: i + 1, thing: singular(w) });
  }
  for (let i = 0; i < t.length; i++) {
    if (!free(i, 1)) continue;
    const w = t[i]!.w;
    if (w === 'he' || w === 'she') {
      const p = personForPronoun(s, w);
      out.push(p ? { at: i, end: i + 1, ...p } : { at: i, end: i + 1, role: w });
    } else if ((w === 'it' || w === 'its') && s.lastThing !== null) out.push({ at: i, end: i + 1, thing: s.lastThing });
    else if (w === 'him' || (w === 'her' && (t[i + 1] === undefined || QUIET.has(t[i + 1]!.w)))) {
      // Whoever acts is not "him" or "her" in the same sentence.
      const subject = out.find((x): x is Extract<Mention, { person: string }> => 'person' in x && x.at < i)?.person ?? s.lastActor;
      const p = personForPronoun({ ...s, seen: s.seen.filter((x) => x !== subject), lastActor: null }, w === 'him' ? 'he' : 'she');
      if (p) out.push({ at: i, end: i + 1, ...p });
    }
  }
  out.sort((a, b) => a.at - b.at);
  for (const x of out) {
    if (!('person' in x)) continue;
    for (let i = x.at; i < x.end; i++) {
      const g = Object.hasOwn(PERSON_NOUNS, t[i]!.w) ? PERSON_NOUNS[t[i]!.w] : undefined;
      if ((g === 'he' || g === 'she') && !s.gender.has(x.person)) s.gender.set(x.person, g);
    }
  }
  // "King Varro" and "Mia the witch" are one person.
  return out.reduce<Mention[]>((list, x) => {
    const last = list[list.length - 1];
    if (last && 'person' in last && 'person' in x && last.person === x.person && t.slice(last.end, x.at).every((y) => y.w === 'the')) list[list.length - 1] = { ...last, end: x.end };
    else list.push(x);
    return list;
  }, []);
}

function verbAt(t: Token[], i: number): { form: VerbForm; hits: number[] } | null {
  // "Leaves fall", "the leaves rustle": the noun. "Mia leaves": the verb.
  if (t[i]!.w === 'leaves' && t[i + 1] !== undefined && VERB_FORMS.some((f) => f.first.has(t[i + 1]!.w)) && (i === 0 || QUIET.has(t[i - 1]!.w))) return null;
  // "Looks sad" is a mood.
  if (/^look(s|ed|ing)?$/.test(t[i]!.w) && t[i + 1] !== undefined && MOOD_OF.has(t[i + 1]!.w) && !t[i + 1]!.w.endsWith('ly')) return null;
  for (const form of VERB_FORMS) {
    if (!form.first.has(t[i]!.w)) continue;
    const hits = [i];
    let from = i + 1;
    for (const r of form.rest) {
      let j = from;
      // Only an adverb may come between: "walks slowly in", not "walk hand in hand".
      while (j < t.length && j <= from + 1 && t[j]!.w !== r && (Object.hasOwn(SPEEDS, t[j]!.w) || MOOD_OF.has(t[j]!.w) || t[j]!.w.endsWith('ly'))) j++;
      if (t[j]?.w !== r) break;
      hits.push(j);
      from = j + 1;
    }
    if (hits.length === form.rest.length + 1) return { form, hits };
  }
  return null;
}

const SIDE = new Set(['left', 'right']);
/** "at 95% across and 49% down" is one word while the prompt is read. */
const SPOT = /^spot(\d{1,3})(?:x(\d{1,3}))?$/;
const SPOT_SAID = /\b(\d{1,3}) ?% across(?:(?: and|,|, and)? (\d{1,3}) ?% down)?/gi;
const asSaid = (text: string) => text.replace(/\bspot(\d{1,3})(?:x(\d{1,3}))?\b/g, (_, x: string, y?: string) => `${x}% across${y === undefined ? '' : ` and ${y}% down`}`);
/** "at the right", "to the left side", "centre-left", "from the left". */
function positionIn(t: Token[]): { at?: ShowPosition; spot?: { x: number; y?: number }; from?: 'left' | 'right'; used: number[] } {
  const w = (i: number) => t[i]?.w ?? '';
  const exact = t.findIndex((x) => SPOT.test(x.w));
  if (exact >= 0) {
    const [, x, y] = SPOT.exec(w(exact))!;
    const part = Math.min(1, Number(x) / 100);
    const at = part < 0.29 ? 'left' : part < 0.44 ? 'centreLeft' : part <= 0.56 ? 'centre' : part <= 0.71 ? 'centreRight' : 'right';
    return { at, spot: { x: part, ...(y === undefined ? {} : { y: Math.min(1, Number(y) / 100) }) }, used: [exact] };
  }
  const mid = (x: string) => /^(centre|center|middle)$/.test(x);
  // "From the left to the right."
  const sides = t.map((_, i) => i).filter((i) => SIDE.has(w(i)));
  if (sides.length === 2 && w(sides[0]!) !== w(sides[1]!)) {
    const from = [1, 2, 3].find((n) => w(sides[0]! - n) === 'from');
    if (from !== undefined && t.slice(sides[0], sides[1]).some((x) => x.w === 'to')) return { from: w(sides[0]!) as 'left', at: w(sides[1]!) as 'right', used: [sides[0]! - from, sides[0]!, sides[1]!] };
  }
  for (let i = 0; i < t.length; i++) {
    const both = /^(?:centre|center|middle)-?(left|right)$/.exec(w(i)) ?? (mid(w(i)) && SIDE.has(w(i + 1)) ? [w(i), w(i + 1)] : null);
    if (both) return { at: both[1] === 'left' ? 'centreLeft' : 'centreRight', used: mid(w(i)) ? [i, i + 1] : [i] };
    if (SIDE.has(w(i))) {
      const side = w(i) as 'left' | 'right';
      const before = [w(i - 1), w(i - 2), w(i - 3)];
      // "his left hand", "the right arm" is not a place.
      if (/^(hand|arm|leg|foot|eye|ear|shoulder)s?$/.test(w(i + 1))) continue;
      const n = before.indexOf('from');
      if (n >= 0) return { from: side, used: [i, i - 1 - n] };
      return { at: side, used: [i] };
    }
  }
  const c = t.findIndex((x) => mid(x.w) || x.w === 'centered');
  return c >= 0 && !t.slice(0, c).some((x) => x.w === 'through') ? { at: 'centre', used: [c] } : { used: [] };
}

const NUMBER: Readonly<Record<string, true>> = { one: true, two: true, three: true, four: true, five: true, ten: true };

type Made = { ask: Ask } & Partial<Omit<Request, 'ask' | 'text' | 'unread' | 'start'>>;

function cameraIn(t: Token[], m: Mention[], use: (...i: number[]) => void): Made[] {
  const has = (...l: string[]) => {
    const i = t.findIndex((x) => l.includes(x.w));
    if (i >= 0) use(i);
    return i >= 0;
  };
  const on = m.map((x) => ('person' in x ? x.person : 'thing' in x ? x.thing : null)).find((x) => x !== null);
  const onWhom = on === undefined || on === null ? {} : { on };
  const doubt = m.find((x): x is Extract<Mention, { person: string }> => 'person' in x && x.doubt !== undefined)?.doubt;
  const extra = { ...(doubt !== undefined ? { doubt } : {}) };
  const out: Made[] = [];
  const back = has('out', 'back', 'away', 'backward', 'backwards', 'wider');
  const closer = has('close-up', 'closeup', 'close-ups', 'closeups', 'close');
  const zoom = has('zoom', 'zooms', 'zooming', 'zoomed', 'push', 'pushes', 'pushing', 'pull', 'pulls', 'pulling', 'dolly', 'dollies', 'closer');
  const inward = has('in', 'closer', 'forward', 'into', 'toward', 'towards', 'on') || !back;
  if (closer && !zoom) out.push({ ask: { do: 'framing', framing: 'close', ...onWhom }, ...extra });
  if (has('wide', 'establishing', 'full')) out.push({ ask: { do: 'framing', framing: 'wide' } });
  if (has('medium', 'mid')) out.push({ ask: { do: 'framing', framing: 'medium', ...onWhom }, ...extra });
  if (has('shake', 'shakes', 'shaking', 'shook', 'tremble', 'trembles', 'rumbles')) out.push({ ask: { do: 'camera', move: 'shake' } });
  if (has('follow', 'follows', 'following', 'track', 'tracks', 'tracking')) out.push({ ask: { do: 'camera', move: 'follow', ...onWhom }, ...extra });
  if (has('tilt', 'tilts', 'tilting', 'rotate', 'rotates', 'orbit', 'orbits', 'crane')) out.push({ ask: { do: 'camera', move: 'tilt' } });
  if (has('pan', 'pans', 'panning', 'sweeps', 'slides', 'moves', 'moving', 'travels', 'glides', 'drifts') && !zoom) {
    const p = positionIn(t);
    const side = p.at === 'left' || p.from === 'right' ? 'panLeft' : p.at === 'right' || p.from === 'left' ? 'panRight' : null;
    use(...p.used);
    if (side) out.push({ ask: { do: 'camera', move: side } });
    else if (back || t.some((x) => ['in', 'closer', 'forward', 'toward', 'towards'].includes(x.w))) out.push({ ask: { do: 'camera', move: back ? 'zoomOut' : 'zoomIn', ...onWhom } });
    else out.push({ ask: { do: 'camera', move: 'panRight' }, doubt: 'The prompt does not say which way the camera moves.' });
  }
  if (zoom) out.push({ ask: { do: 'camera', move: back || !inward ? 'zoomOut' : 'zoomIn', ...onWhom }, ...extra });
  if (has('still', 'static', 'steady', 'fixed', 'stays', 'holds')) out.push({ ask: { do: 'camera', move: 'none' } });
  if (out.length > 0) for (const x of m) use(...Array.from({ length: x.end - x.at }, (_, k) => x.at + k));
  return out;
}

interface Clause {
  text: string;
  start: 'after' | 'with';
}

/** What one clause asks for, and what is left of it. */
function readClause(clause: Clause, s: State): { requests: Request[]; unread: Unread | null } {
  const t = tokensOf(clause.text);
  if (t.length === 0) return { requests: [], unread: null };
  const use = (...i: number[]) => i.forEach((k) => t[k] && (t[k]!.used = true));
  const useMention = (m: Mention) => use(...Array.from({ length: m.end - m.at }, (_, k) => m.at + k));
  const made: Made[] = [];
  const m = mentionsIn(t, s);
  const word = (l: ReadonlySet<string> | ReadonlyMap<string, unknown>) => t.findIndex((x) => l.has(x.w));

  // "Her name", "she": the only person it can be is a she from now on.
  const said = t.find((x) => ['he', 'his', 'him', 'she', 'her'].includes(x.w))?.w;
  if (said !== undefined) personForPronoun(s, said === 'she' || said === 'her' ? 'she' : 'he');

  const finish = (more?: string): { requests: Request[]; unread: Unread | null } => {
    const rest = t.filter((x) => !x.used && !QUIET.has(x.w) && !x.w.startsWith('§')).map((x) => x.w);
    const text = clause.text.replace(/§(\d+)/g, (_, n: string) => `“${s.quotes[Number(n)]}”`).trim();
    const first = m[0];
    if (made.length === 0 && first && 'thing' in first) {
      s.lastThing = first.thing;
      if (!m.some((x) => 'person' in x)) s.about = 'thing';
    }
    if (made.length === 0) return { requests: [], unread: more === undefined && t.every((x) => EMPTY.has(x.w)) ? null : { text, why: more ?? 'These words are not known to the app.' } };
    const requests = made.map((x, i): Request => ({ ...x, ...(size !== undefined && x.ask.do === 'thing' ? { size } : {}), start: i === 0 ? clause.start : 'with', text, unread: i === made.length - 1 ? rest : [] }));
    for (const r of requests) if (more !== undefined && r.doubt === undefined) r.doubt = more;
    return { requests, unread: null };
  };

  // Speed and mood belong to the whole clause.
  const sp = t.findIndex((x) => Object.hasOwn(SPEEDS, x.w));
  const speed = sp >= 0 ? { speed: SPEEDS[t[sp]!.w]! } : {};
  if (sp >= 0) use(sp);
  const mo = word(MOOD_OF);
  const mood = mo >= 0 ? MOOD_OF.get(t[mo]!.w)! : undefined;

  const no = word(NEGATION);
  const camera = word(CAMERA_SUBJECT);
  const cameraWords = camera >= 0 || t.some((x) => /^(zoom|pan)(s|ning|ing|med)?$/.test(x.w)) || (s.about === 'camera' && m.filter((x) => x.at === 0).length === 0 && !t.some((_, i) => i > 0 && m.some((x) => x.at < i && verbAt(t, i))) && cameraIn(t.map((x) => ({ ...x })), [], () => {}).length > 0);

  if (no >= 0) {
    use(no);
    if (cameraWords && t.some((x) => /^(mov|zoom|pan|shak)/.test(x.w))) {
      t.forEach((x) => (x.used = true));
      made.push({ ask: { do: 'camera', move: 'none' } });
      s.about = 'camera';
      return finish();
    }
    return finish('It says what must not happen. The app only does what is asked, so nothing is added.');
  }

  // Transitions.
  const fade = t.findIndex((x) => /^(fade|fades|dissolve|dissolves)$/.test(x.w));
  const cut = t.findIndex((x) => /^(cut|cuts|switch|switches)$/.test(x.w));
  const place = placeIn(t.map((x) => x.w), s.index.places);
  if (place) use(...place.used);
  const placePart = place ? { place: place.place } : {};
  // "The dark hall", "a small golden crystal": how it looks is said by the picture; the size is used.
  let size: 'small' | 'large' | undefined;
  t.forEach((x, i) => {
    if (!LOOKS.has(x.w) && !Object.hasOwn(SIZES, x.w)) return;
    let j = i + 1;
    while (t[j] && (LOOKS.has(t[j]!.w) || Object.hasOwn(SIZES, t[j]!.w))) j++;
    if (!m.some((y) => y.at === j) && !place?.used.includes(j)) return;
    use(i);
    if (Object.hasOwn(SIZES, x.w)) size = SIZES[x.w]!;
  });
  if (fade === 0 || (fade >= 0 && t.some((x) => ['screen', 'picture', 'scene', 'image'].includes(x.w)))) {
    use(fade);
    const next = t[fade + 1]?.w;
    const black = t.findIndex((x) => x.w === 'black');
    if (black >= 0) use(black);
    if (black >= 0 || next === 'out') made.push({ ask: { do: 'black', how: t.some((x) => x.w === 'from') ? 'in' : 'out' } });
    else if (next === 'in') made.push({ ask: { do: 'black', how: 'in' } });
    else made.push({ ask: { do: 'cut', how: 'fade', ...placePart } });
    return finish();
  }
  if (cut === 0 || (cut > 0 && camera >= 0)) {
    use(cut);
    made.push({ ask: { do: 'cut', how: 'cut', ...placePart } });
    if (camera >= 0) made.push(...cameraIn(t, m, use));
    return finish();
  }

  if (cameraWords) {
    const shots = cameraIn(t, m, use).map((x) => ({ ...speed, ...x }));
    if (camera >= 0) use(camera);
    // "Close-up of the king on the blurred hall": this shot has its own place.
    for (const x of shots) if (x.ask.do === 'framing' && place) x.ask.place = place.place;
    made.push(...shots);
    s.about = 'camera';
    if (shots.length > 0) {
      // "Close-up: the king is surprised", "Close-up of Mia as she cries" have their own clauses; this is "a close-up of a sad Mia".
      const who = m.find((x): x is Extract<Mention, { person: string }> => 'person' in x);
      if (who && mood !== undefined) {
        use(mo);
        made.push({ ask: { do: 'person', who: who.person, step: { kind: 'feel', mood } }, ...(who.doubt ? { doubt: who.doubt } : {}) });
      }
      for (const x of m) if ('person' in x) remember(s, x.person, false);
      if (who && !who.doubt && m.filter((x) => 'person' in x).length === 1 && shots.some((x) => x.ask.do === 'framing' && x.ask.framing === 'close')) s.focus = s.lastActor = who.person;
      return finish();
    }
  }

  // Sounds of the project: "Footsteps.", "we hear a thud", "with the sound of the portal".
  const hears = t.findIndex((x) => /^(hears?|heard|sounds?|noises?|audio|sfx)$/.test(x.w));
  const meant = t.map((x, i) => ({ x, i })).filter(({ x }) => !QUIET.has(x.w) && !LOOKS.has(x.w) && !Object.hasOwn(SIZES, x.w) && !Object.hasOwn(SPEEDS, x.w) && !/^(loud|soft|quiet|deep|faint)(ly)?$/.test(x.w));
  for (const n of s.index.sounds) {
    const at = t.findIndex((_, i) => n.words.every((w, j) => t[i + j] !== undefined && singular(t[i + j]!.w) === singular(w)));
    // One word of the name is enough after "we hear".
    const part = at >= 0 || hears < 0 ? -1 : t.findIndex((x, i) => i !== hears && n.words.some((w) => w.length > 2 && singular(w) === singular(x.w)));
    if (at < 0 && part < 0) continue;
    const own = at >= 0 ? n.words.map((_, j) => at + j) : [part];
    if (hears < 0 && !meant.every(({ i }) => own.includes(i))) continue;
    // "The portal opens": the picture, unless a sound is what is said.
    if (hears < 0 && m.some((x) => 'thing' in x && own.some((i) => i >= x.at && i < x.end))) continue;
    use(...own);
    t.forEach((x) => /^(hears?|heard|sounds?|noises?|audio|sfx|loud|soft|softly|quiet|quietly|deep|faint|plays?)$/.test(x.w) && (x.used = true));
    if (sp >= 0) use(sp);
    made.push({ ask: { do: 'sound', sound: n.is } });
    return finish();
  }
  if (hears >= 0 && !m.some((x) => 'thing' in x)) return finish('The project has no sound with this name. Import one in the Library.');

  // Things in the air. A picture of that name is a picture; the word alone is weather.
  const air = t.map((x, i) => ({ i, what: WEATHER_OF.get(x.w) })).filter((x) => x.what !== undefined && !m.some((y) => 'thing' in y && x.i >= y.at && x.i < y.end));

  // Who or what acts, and what is done. The subject is the last one named before the verb.
  interface Hit {
    i: number;
    form: VerbForm;
    hits: number[];
  }
  let verb: Hit | null = null;
  let ownPose: { i: number; name: string; who: string } | null = null;
  for (let i = 0; i < t.length && !verb && !ownPose; i++) {
    if (m.some((x) => i >= x.at && i < x.end)) continue;
    const v = verbAt(t, i);
    // A noun, not a verb: "the light", "her smile", "a walk".
    const before = t[i - 1]?.w ?? '';
    const noun = /^(a|an|the|his|her|its|their|my)$/.test(before);
    if (v && !noun) verb = { i, ...v };
    else if (!v && !noun) {
      // The user's own pictures bring their own words: "casts" fits "neri-pose-cast".
      for (const p of s.index.poses) {
        if (!p.forms.has(t[i]!.w)) continue;
        const named = m.some((x) => 'person' in x && x.person === p.who);
        if (!ownPose || named) ownPose = { i, name: p.name, who: p.who };
        if (named) break;
      }
    }
  }
  const verbStart = verb?.i ?? ownPose?.i ?? t.length;
  const beforeVerb = m.filter((x) => x.at < verbStart);
  const afterVerb = m.filter((x) => x.at >= verbStart);
  const unknownRole = beforeVerb.find((x): x is Extract<Mention, { role: string }> => 'role' in x);
  const and = (list: Mention[]) => list.length > 1 && list.slice(1).every((x, k) => t.slice(list[k]!.end, x.at).every((y) => ['and', 'the', 'a'].includes(y.w)));
  // "Neri and Varro walk": both. "The crystal in Neri's hands glows": the first one.
  const actors: Mention[] = and(beforeVerb) ? beforeVerb : beforeVerb.slice(0, 1);
  const theyAll = t.slice(0, verbStart).some((x) => ['they', 'both'].includes(x.w)) && beforeVerb.length === 0;
  if (theyAll) for (const p of s.seen.length < 2 && s.names.people.length === 2 ? s.names.people.map((x) => x.name) : s.seen.slice(-2)) actors.push({ at: 0, end: 0, person: p, ...(s.seen.length < 2 && s.names.people.length !== 2 ? { doubt: 'The prompt does not say who “they” are.' } : {}) });

  // "Its light grows", "his name appears": the subject is something that belongs to somebody.
  const owned = t.findIndex((x, i) => i < verbStart && /^(his|her|its|their)$|'s$/.test(x.w));
  const ownedNoun = owned >= 0 ? t.slice(owned + 1, verbStart).find((x) => !QUIET.has(x.w) && !Object.hasOwn(SPEEDS, x.w) && !MOOD_OF.has(x.w)) : undefined;
  const body = ownedNoun !== undefined && /^(hands?|arms?|eyes?|head|face|legs?|mouth|body|cape|hair)$/.test(ownedNoun.w);
  const strangeNoun = actors.length === 0 && air.length === 0 && !theyAll ? t.slice(0, verbStart).find((x) => !x.used && !QUIET.has(x.w) && !MOOD_OF.has(x.w)) : undefined;

  const pos = positionIn(t);
  if (made.length === 0) use(...pos.used);
  const where = { ...(pos.spot !== undefined ? { spot: pos.spot } : {}), ...(pos.at !== undefined ? { at: pos.at } : {}), ...(pos.from !== undefined ? { from: pos.from } : {}) };
  const ab = t.findIndex((x) => x.w === 'above' || x.w === 'over');
  const over = ab >= 0 ? m.find((x): x is Extract<Mention, { person: string }> => 'person' in x && x.at > ab) : undefined;
  const by = t.findIndex((x) => ['behind', 'beside', 'around', 'near'].includes(x.w));
  let beside = by >= 0 ? m.find((x): x is Extract<Mention, { person: string }> => 'person' in x && x.at > by) : undefined;
  // In "a red aura behind him" nobody else is meant, so "him" is whoever the sentence was about.
  if (by >= 0 && !beside && !m.some((x) => 'person' in x)) {
    const i = t.findIndex((x, k) => k > by && ['him', 'her', 'them'].includes(x.w));
    if (i >= 0 && s.seen.length > 0) beside = { at: i, end: i + 1, person: s.seen[s.seen.length - 1]! };
  }
  const nearWhom = { ...(beside ? { near: beside.person } : {}), ...(t.some((x) => x.w === 'between') ? { between: true as const } : {}) };

  const quote = t.find((x) => x.w.startsWith('§'));
  if (quote) {
    const line = s.quotes[Number(quote.w.slice(1))]!;
    const speaker = [...beforeVerb, ...afterVerb].find((x): x is Extract<Mention, { person: string }> => 'person' in x);
    const who = speaker?.person ?? (t.some((x) => x.w === 'narrator') ? 'Narrator' : s.lastActor);
    t.forEach((x) => x.w === 'narrator' && (x.used = true));
    if (who === null) return finish('The prompt does not say who speaks.');
    // Words in the mouth of the wrong person are worse than none.
    if (!speaker && who !== 'Narrator' && s.stranger !== null) return finish(`The app does not know who “${s.stranger}” is.`);
    if (verb) use(...verb.hits);
    if (speaker) useMention(speaker);
    if (mo >= 0) use(mo);
    made.push({ ask: { do: 'line', who, line }, ...(mood !== undefined ? { mood } : {}), ...(speaker?.doubt ? { doubt: speaker.doubt } : speaker || who === 'Narrator' ? {} : { doubt: `${who} is taken to be the speaker.` }) });
    if (who !== 'Narrator') remember(s, who, true);
    s.about = 'person';
    return finish();
  }
  if (t.some((x) => x.w === 'narrator')) {
    t.forEach((x) => x.w === 'narrator' && (x.used = true));
    return finish('Put the words of the narrator in quotation marks.');
  }

  const fl = t.findIndex((x) => /^flash(es)?$/.test(x.w));
  if (fl >= 0 && air.length === 0 && !beforeVerb.some((x) => 'thing' in x)) {
    use(fl);
    t.forEach((x) => ['white', 'bright', 'light'].includes(x.w) && (x.used = true));
    made.push({ ask: { do: 'flash' } });
    return finish();
  }

  const unreal = word(UNREAL);
  const maybe = unreal >= 0 ? `“${t[unreal]!.w}”: the app shows it as if it happens.` : undefined;
  if (unreal >= 0) use(unreal);

  const actorPeople = actors.filter((x): x is Extract<Mention, { person: string }> => 'person' in x);
  const actorThings = actors.filter((x): x is Extract<Mention, { thing: string }> => 'thing' in x);

  // Weather with no other subject: "rain falls", "it is snowing", "smoke rises".
  // "…, and leaves slowly": the word is what somebody does, so it is not in the air.
  for (let i = air.length - 1; i >= 0; i--) if (verb?.hits.includes(air[i]!.i)) air.splice(i, 1);
  if (air.length > 0 && actors.length === 0 && t.some((x) => /^(stops?|ends?|clears?|disappears?|vanish(es)?)$/.test(x.w))) return finish('Weather stays until the shot ends. Start a new shot to be without it.');
  if (air.length > 0 && actors.length === 0 && (!strangeNoun || fl >= 0)) {
    for (const x of air) {
      use(x.i);
      if (!made.some((y) => y.ask.do === 'weather' && y.ask.what === x.what)) made.push({ ask: { do: 'weather', what: x.what! }, ...speed });
    }
    // The verb says how weather moves, which the weather does by itself.
    if (verb) use(...verb.hits);
    t.forEach((x) => /^(flash(?:es)?|bolts?|falls?|falling|rises?|rising|blows?|blowing|pours?|pouring|fills?|heavy|light|heavily)$/.test(x.w) && (x.used = true));
    s.about = 'thing';
    return finish(maybe);
  }

  if (unknownRole && !actorPeople.length) return finish(`The app does not know who “${unknownRole.role}” is.`);
  // "Her name pops up above her": the app writes the name.
  if (ownedNoun !== undefined && /^names?$/.test(ownedNoun.w) && (verb || ownPose)) {
    const whose = beforeVerb.find((x): x is Extract<Mention, { person: string }> => 'person' in x);
    const g = /^(his|her)$/.exec(t[owned]!.w)?.[1];
    const p = whose ? { person: whose.person } : g !== undefined ? personForPronoun(s, g === 'his' ? 'he' : 'she') : null;
    if (p) {
      ownedNoun.used = true;
      if (verb) use(...verb.hits);
      for (const x of m) if ('person' in x && x.person === p.person) useMention(x);
      const pops = t.some((x) => /^pop/.test(x.w));
      t.forEach((x) => /^(pops?|up)$/.test(x.w) && (x.used = true));
      made.push({ ask: { do: 'label', who: p.person, pops }, ...where, ...('doubt' in p && p.doubt !== undefined ? { doubt: p.doubt } : {}) });
      return finish();
    }
  }
  // "Its light grows", "sun rays grow", "light fills the hall".
  const light = t.findIndex((x, i) => i < verbStart && LIGHT.test(x.w));
  if (light >= 0 && verb && !actorPeople.length && !actorThings.some((x) => light >= x.at && light < x.end)) {
    const its = ownedNoun !== undefined && LIGHT.test(ownedNoun.w);
    const of = actorThings[0]?.thing ?? (its && t[owned]!.w === 'its' ? s.lastThing : null);
    for (const x of actorThings) useMention(x);
    use(...verb.hits, light);
    if (t[light - 1]?.w === 'sun') use(light - 1);
    made.push({ ask: { do: 'light', said: t[light]!.w, ...(of ? { of } : {}) }, ...speed, ...where });
    s.about = 'thing';
    return finish();
  }
  if (ownedNoun !== undefined && !body && (verb || ownPose)) return finish(`The project has no picture for “${t[owned]!.w} ${ownedNoun.w}”.`);

  if (verb || ownPose) {
    const samePerson = actors.length === 0 && !strangeNoun;
    let people = actorPeople.map((x) => ({ who: x.person, doubt: x.doubt }));
    let things = actorThings.map((x) => x.thing);
    if (samePerson && s.about === 'thing' && s.lastThing !== null && (verb?.form.thing !== undefined || !verb?.form.person)) things = [s.lastThing];
    else if (samePerson && s.lastActor !== null) people = [{ who: s.lastActor, doubt: s.actorDoubt }];
    else if (samePerson && ownPose) people = [{ who: ownPose.who, doubt: `${ownPose.who} has a picture with this word.` }];
    // An order without anybody: "Open the portal."
    else if (samePerson && afterVerb[0] && 'thing' in afterVerb[0]) things = [afterVerb[0].thing];

    if (people.length === 0 && things.length === 0) {
      const what = strangeNoun?.w ?? t[verbStart]!.w;
      return finish(strangeNoun ? `The project has no picture or person named “${what.slice(0, 60)}”.` : 'The prompt does not say who does this.');
    }
    for (const x of actors) useMention(x);
    use(...(verb?.hits ?? [ownPose!.i]));

    const kind = verb?.form.person;
    const target = afterVerb.find((x) => {
      if ('role' in x || (over && x === over)) return false;
      const before = t.slice(Math.max(0, x.at - 2), x.at).map((y) => y.w).filter((y) => !/^(the|a|an|his|her|their|its)$/.test(y));
      const prep = before[before.length - 1] ?? '';
      return !BESIDE.has(prep) || ('person' in x && !['past', 'around', 'by'].includes(prep)) || (kind?.kind === 'move' && ['behind', 'beside', 'near', 'under', 'on'].includes(prep));
    });
    // "Opens the fridge": without a picture of it there is nothing to open.
    if (kind?.kind === 'act' && (kind.act === 'open' || kind.act === 'close') && things.length === 0 && !target) {
      const what = t.slice(verbStart + 1).find((x) => !QUIET.has(x.w) && !x.used && !x.w.endsWith('ly'));
      return finish(`The project has no picture named “${(what?.w ?? 'door').slice(0, 60)}”.`);
    }
    for (const p of people) {
      const own = s.names.people.find((x) => x.name === p.who);
      let step = verb?.form.person ?? (ownPose ? ({ kind: 'pose', pose: [ownPose.name] } as PersonStep) : undefined);
      if (!step) return finish(`A person cannot do “${t[verbStart]!.w}” here.`);
      if (ownPose && own?.poses?.includes(ownPose.name) !== true) return finish(`${p.who} has no picture for “${t[ownPose.i]!.w}”.`);
      if (step.kind === 'act' && step.act === 'say') step = { kind: 'act', act: 'say' };
      if (target) useMention(target);
      const targetName = target ? ('person' in target ? target.person : 'thing' in target ? target.thing : undefined) : undefined;
      if (mood !== undefined) use(mo);
      made.push({
        ask: { do: 'person', who: p.who, step, ...(targetName !== undefined && targetName !== p.who ? { target: targetName } : {}) },
        ...speed, ...where,
        ...(mood !== undefined ? { mood } : {}),
        ...((p.doubt ?? (target && 'person' in target ? target.doubt : undefined) ?? maybe) !== undefined ? { doubt: (p.doubt ?? (target && 'person' in target ? target.doubt : undefined) ?? maybe)! } : {}),
      });
      remember(s, p.who, true, p.doubt);
    }
    for (const x of things) {
      const step = verb?.form.thing;
      if (step === undefined) return finish(`A picture cannot do “${t[verbStart]!.w}”.`);
      if (over) useMention(over);
      if (beside) useMention(beside);
      t.forEach((y) => /^(them|him)$/.test(y.w) && (y.used = true));
      made.push({ ask: { do: 'thing', thing: x, step }, ...speed, ...where, ...(over ? { above: over.person } : nearWhom), ...(over?.doubt ? { doubt: over.doubt } : maybe !== undefined ? { doubt: maybe } : {}) });
      s.lastThing = x;
    }
    for (const x of afterVerb) if ('thing' in x) s.lastThing = x.thing;
    for (const x of afterVerb) if ('person' in x) remember(s, x.person, false);
    s.about = people.length > 0 ? 'person' : 'thing';
    s.looked = verb?.form.first.has('look') === true;
    // Weather beside an action: "she walks through the rain".
    for (const x of air) {
      use(x.i);
      made.push({ ask: { do: 'weather', what: x.what! } });
    }
    return finish();
  }

  // "Looks down, then up."
  const only = t.filter((x) => !EMPTY.has(x.w));
  if (only.length === 1 && /^(up|down|back|around)$/.test(only[0]!.w) && s.looked && s.lastActor !== null) {
    only[0]!.used = true;
    const look = VERB_FORMS.find((f) => f.first.has('look') && f.rest.length === 1 && f.rest[0] === only[0]!.w)?.person;
    if (look) made.push({ ask: { do: 'person', who: s.lastActor, step: look } });
    return finish();
  }

  // No verb: "he is angry", "a crystal", "with a red aura behind him", "the king has tears in his eyes".
  const person = m.find((x): x is Extract<Mention, { person: string }> => 'person' in x);
  if (mood !== undefined && (person || (m.length === 0 && s.lastActor !== null))) {
    use(mo);
    t.forEach((x) => ['eyes', 'face', 'look', 'expression'].includes(x.w) && (x.used = true));
    if (person) useMention(person);
    const who = person?.person ?? s.lastActor!;
    made.push({ ask: { do: 'person', who, step: { kind: 'feel', mood } }, ...(person?.doubt ? { doubt: person.doubt } : {}) });
    remember(s, who, true, person?.doubt);
    s.about = 'person';
    return finish();
  }
  const things = m.filter((x): x is Extract<Mention, { thing: string }> => 'thing' in x);
  // "Alex knocks on the door", "throws it to Mia": somebody does something that is not in the table. The door is not the point.
  const isFree = (i: number) => !t[i]!.used && !QUIET.has(t[i]!.w) && !m.some((y) => i >= y.at && i < y.end);
  const goesOn = m.length > 0 && s.about === 'person' && m[0]!.at > 0 && isFree(0) && /[^s]s$|ed$/.test(t[0]!.w);
  // "The door is locked": a state that no picture was named for.
  const is = !person && things.length > 0 ? t.findIndex((x, i) => i >= things[0]!.end && /^(is|are|was|were)$/.test(x.w)) : -1;
  const state = is >= 0 ? t.findIndex((_, i) => i > is && isFree(i)) : -1;
  const strange = state >= 0 ? state : goesOn ? 0 : person ? t.findIndex((_, i) => i >= person.end && isFree(i)) : -1;
  if (strange >= 0) {
    // What comes next can still be about them: "Mia opens it".
    if (person) remember(s, person.person, !goesOn);
    if (things[0]) s.lastThing = things[0].thing;
    s.about = 'person';
    return finish(`The app does not know the word “${t[strange]!.w.slice(0, 60)}”.`);
  }
  if (things.length > 0) {
    for (const x of things) {
      useMention(x);
      made.push({ ask: { do: 'thing', thing: x.thing, step: 'show' }, ...where, ...(over ? { above: over.person } : nearWhom) });
      s.lastThing = x.thing;
    }
    if (over) useMention(over);
    if (beside) useMention(beside);
    s.about = 'thing';
    return finish();
  }
  if (person && pos.at !== undefined) {
    useMention(person);
    made.push({ ask: { do: 'person', who: person.person, step: { kind: 'act', act: 'stand' } }, ...where, ...(person.doubt ? { doubt: person.doubt } : {}) });
    remember(s, person.person, true);
    s.about = 'person';
    return finish();
  }
  if (place) {
    made.push({ ask: { do: 'place', place: place.place } });
    return finish();
  }
  if (t.some((x) => Object.hasOwn(NUMBER, x.w) || /^\d+$/.test(x.w)) && t.some((x) => /^(seconds?|moment)$/.test(x.w))) {
    t.forEach((x) => (x.used = true));
    made.push({ ask: { do: 'pause' }, doubt: 'The app works out the times. This becomes a pause.' });
    return finish();
  }
  if (person) {
    remember(s, person.person, false);
    useMention(person);
  }
  return finish();
}

function remember(s: State, person: string, acts: boolean, doubt?: string) {
  if (s.focus !== person) s.focus = null;
  s.stranger = null;
  s.seen = [...s.seen.filter((x) => x !== person), person];
  if (acts || s.lastActor === null) s.lastActor = person;
  if (acts) s.actorDoubt = doubt;
}

// ---- the whole prompt -----------------------------------------------------------------------------------------------

const TOGETHER = new Set(['while', 'as', 'when', 'meanwhile', 'whilst']);
const JOIN = /(,?\s+(?:and then|and|then|but|while|whilst|as|when|before|after|until|meanwhile|at the same time|with)(?=\s)|[,:;–—]|\s-\s)/i;

/** The clauses of one sentence, in the order in which they happen. */
function clausesOf(sentence: string, s: State): Clause[] {
  const parts = sentence.split(JOIN).map((x) => x.trim());
  const out: Clause[] = [];
  let start: Clause['start'] = 'after';
  let glue = '';
  let waiting: 'after' | 'with' | null = null;
  const hasVerb = (text: string) => {
    const t = tokensOf(text);
    return t.some((x, i) => verbAt(t, i) !== null || x.w.startsWith('§') || /^(is|are|zoom|zooms|pan|pans|fade|fades|cut|flash|follow|follows|has)$/.test(x.w)) || s.index.poses.some((p) => t.some((x) => p.forms.has(x.w)));
  };
  /** "The king", "a red and golden": begins like the name of somebody or something. */
  const isNoun = (text: string) => {
    const t = tokensOf(text);
    const known = mentionsIn(t, { ...s, strangers: new Set(), roles: new Map(s.roles), gender: new Map(s.gender) });
    // "A gentle breeze blows" is complete.
    if (t.some((x, i) => i < t.length - 1 && WEATHER_OF.has(x.w))) return false;
    // "The dog barks", "Lina forgives him": somebody, and a word that the app does not know.
    if (known[0] && t.some((x, i) => i >= known[0]!.end && !QUIET.has(x.w) && !known.some((m) => i >= m.at && i < m.end))) return false;
    return t[0] !== undefined && (QUIET.has(t[0].w) || known.some((m) => m.at === 0));
  };
  parts.forEach((part, i) => {
    if (i % 2 === 1) {
      const j = part.replace(/^,\s*/, '').toLowerCase();
      glue = j;
      if (TOGETHER.has(j) || j === 'at the same time' || j === 'with') start = 'with';
      else if (['then', 'and then', 'after', 'before', 'until', 'and', 'but'].includes(j)) start = 'after';
      return;
    }
    if (part === '') {
      // "While she walks, …": the clause after this one goes with it.
      if (glue !== '' && (TOGETHER.has(glue) || glue === 'after')) waiting = glue === 'after' ? 'after' : 'with';
      return;
    }
    const last = out[out.length - 1];
    // "Runs after the dog": after somebody, not after something happens.
    if (last && (glue === 'after' || glue === 'before') && !hasVerb(part)) {
      last.text += ` ${glue} ${part}`;
      glue = '';
      return;
    }
    // "Neri and Varro walk", "a red and golden light", "hall, dark and cold": not a clause of its own.
    if (last && (glue === 'and' || glue === ',') && !hasVerb(last.text) && isNoun(last.text) && !/close|wide|shot/i.test(last.text) && hasVerb(part)) {
      last.text += ` and ${part}`;
      return;
    }
    if (last && glue === 'with' && !hasVerb(part) && hasVerb(last.text)) {
      out.push({ text: part, start: 'with' });
      return;
    }
    const clause: Clause = { text: part, start: waiting ?? start };
    // "He sits before she arrives" is in order. "He smiles after she arrives" is not.
    if (glue === 'after' && last) {
      const first = { ...clause, start: last.start };
      last.start = 'after';
      out.splice(out.length - 1, 0, first);
    } else out.push(clause);
    waiting = null;
    start = 'after';
  });
  // "Mia enters carrying a lantern": two actions at the same time.
  return out.flatMap((c) => {
    const w = c.text.split(/\s+/);
    const i = w.findIndex((x, k) => k > 1 && /ing$/i.test(x) && !/^(a|an|the|his|her|its|their|is|are|was|keeps|starts|begins|of|stops)$/i.test(w[k - 1]!) && verbAt(tokensOf(x), 0) !== null && hasVerb(w.slice(0, k).join(' ')));
    if (i < 0) return [c];
    // "A shot of Alex and Mia talking": both talk.
    const both = /\band (?:the )?\S+$/i.test(w.slice(0, i).join(' ')) ? 'they ' : '';
    return [{ ...c, text: w.slice(0, i).join(' ') }, { text: both + w.slice(i).join(' '), start: 'with' as const }];
  });
}

const OPENING = /^(while|as|when|after|once|then|next|finally|suddenly|meanwhile|now|first|and)\b,?\s*/i;
const SCENE = /^\s*(?:\[?\s*(?:scene|shot)\s*\d*\s*(?:[:.\-–—]\s*(.*?))?\]?)\s*$/i;
const SCENE_INLINE = /^\s*(?:scene|shot)\s*\d+\s*[:.\-–—]\s*/i;

export function readPrompt(prompt: string, names: ReaderNames): Reading {
  const quotes: string[] = [];
  const text = prompt
    .slice(0, PROMPT_LIMIT)
    .normalize('NFC')
    .replace(/\r\n?/g, '\n')
    // The sign that stands for a quotation below is not the user's; runs of spaces would make the patterns slow.
    .replace(/§/g, ' ')
    .replace(SPOT_SAID, (_, x: string, y?: string) => `spot${x}${y === undefined ? '' : `x${y}`}`)
    .replace(/[^\S\n]+/g, ' ')
    .replace(/[“"„]([^”"“]{1,400})[”"]/g, (_, q: string) => {
      quotes.push(q.trim());
      const end = /[.!?]$/.test(q.trim()) ? '§§' : '';
      return `§${quotes.length - 1} ${end}`;
    });
  const s: State = { index: indexOf(names), names, lastActor: null, focus: null, actorDoubt: undefined, lastThing: null, seen: [], gender: new Map(), roles: new Map(), strangers: new Set(), stranger: null, about: null, quotes, clauses: 0, looked: false };
  // "King Varro", or "the girl" as another name for Mia, says he or she.
  for (const p of names.people)
    for (const w of [p.name, ...(p.also ?? [])].flatMap(wordsOf)) {
      const g = Object.hasOwn(PERSON_NOUNS, w) ? PERSON_NOUNS[w] : undefined;
      if (g === 'he' || g === 'she') s.gender.set(p.name, g);
    }
  const titled = titles(text, s);
  const small = smallPeople(text, s);
  const scenes: ReadScene[] = [];
  for (const block of text.split(/\n\s*\n/)) {
    let scene: ReadScene | null = null;
    for (let row of block.split('\n')) {
      if (row.trim() === '') continue;
      const head = SCENE.exec(row);
      const inline = SCENE_INLINE.exec(row);
      if (head || inline || !scene) {
        scene = { items: [] };
        scenes.push(scene);
        if (head && !inline) {
          if (head[1]) scene.title = head[1].slice(0, 120);
          continue;
        }
        if (inline) row = row.slice(inline[0].length);
      }
      readRow(row, scene, s);
    }
  }
  if (prompt.length > PROMPT_LIMIT) {
    const over: ReadScene = scenes[scenes.length - 1] ?? { items: [] };
    if (scenes.length === 0) scenes.push(over);
    over.items.push({ kind: 'unread', unread: { text: `${prompt.slice(PROMPT_LIMIT, PROMPT_LIMIT + 60)}…`, why: `A prompt has at most ${PROMPT_LIMIT.toLocaleString('en')} characters. The rest is left out.` } });
  }
  for (const x of scenes.flatMap((c) => c.items)) {
    if (x.kind === 'request') Object.assign(x.request, { text: asSaid(x.request.text), unread: x.request.unread.map(asSaid) });
    else x.unread.text = asSaid(x.unread.text);
  }
  return {
    small, titled,
    scenes: scenes.filter((x) => x.items.length > 0 || x.title !== undefined || x.place !== undefined),
    names: [...[...s.roles].map(([said, r]) => ({ said, person: r.person, sure: r.sure })), ...[...s.strangers].filter((w) => !s.roles.has(w)).map((said) => ({ said, person: null, sure: false }))],
  };
}

/** "King Varro" and "Varro the king" say who the king is, anywhere in the prompt. Not with a comma: "Beside the king, Neri bows." */
function titles(text: string, s: State): Record<string, string> {
  const written: Record<string, string> = Object.create(null) as Record<string, string>;
  const all = text.toLowerCase();
  const said = new Map<string, Set<string>>();
  for (const p of s.names.people)
    for (const name of [p.name, ...(p.also ?? [])]) {
      const n = wordsOf(name).join('[\\s-]+');
      if (n === '') continue;
      for (const m of all.matchAll(new RegExp(`(?<![\\p{L}\\p{N}])(?:([a-z]+) +${n}|${n} +the +([a-z]+))(?![\\p{L}\\p{N}])`, 'gu'))) {
        const word = m[1] ?? m[2]!;
        if (!Object.hasOwn(PERSON_NOUNS, word)) continue;
        said.set(word, (said.get(word) ?? new Set()).add(p.name));
        // A title with a capital letter is a part of the name: "King Varro", not "the girl Mia".
        const as = text.slice(m.index, m.index + m[0].length);
        if (m[1] !== undefined && all.length === text.length && /^\p{Lu}/u.test(as) && !(p.name in written)) written[p.name] = as;
      }
    }
  // Two kings with a name each: "the king" alone stays a question.
  for (const [word, people] of said) {
    const [person] = people;
    // What the user settled goes first: that word is a name of somebody already.
    if (people.size !== 1 || s.names.people.some((p) => (p.also ?? []).some((x) => wordsOf(x).includes(word)))) continue;
    s.roles.set(word, { person: person!, sure: true });
    const g = PERSON_NOUNS[word];
    if ((g === 'he' || g === 'she') && !s.gender.has(person!)) s.gender.set(person!, g);
  }
  return written;
}

const SMALL = 'small|little|tiny|young';
const CHILD = /^(boy|girl|child|kid|daughter|son)$/;
/** "Little Neri", "Neri is small", "the girl Mia": smaller than the others in the whole story. */
function smallPeople(text: string, s: State): string[] {
  const all = text.toLowerCase();
  return s.names.people.filter((p) => [p.name, ...(p.also ?? [])].some((name) => {
    const n = wordsOf(name).join('[\\s-]+');
    if (n === '') return false;
    if (wordsOf(name).some((w) => CHILD.test(w))) return true;
    return new RegExp(`(?<![\\p{L}\\p{N}])(?:(?:${SMALL}) +(?:[a-z]+ +)?${n}|${n} is (?:a |very )*(?:${SMALL}))(?![\\p{L}\\p{N}])`, 'u').test(all);
  }) || [...s.roles].some(([w, r]) => r.person === p.name && CHILD.test(w))).map((p) => p.name);
}


function readRow(row: string, scene: ReadScene, s: State) {
  if (scene.place === undefined && !/\b(cut|fade|dissolve|switch)\w* to\b/i.test(row)) {
    const p = placeIn(wordsOf(row), s.index.places);
    if (p) scene.place = p.place;
  }
  // "Neri: "Hello"" and a sentence that ends inside its quotation marks.
  const sentences = row.replace(/§§\s*(?=\p{Lu})/gu, '. ').replace(/§§/g, '').split(/(?<=[.!?;])\s+/);
  for (const raw of sentences) {
    let end = raw.length;
    while (end > 0 && /[.!?;\s]/.test(raw[end - 1]!)) end--;
    let sentence = raw.slice(0, end).trim();
    if (sentence === '') continue;
    const speaker = /^([^:§]{1,60}):\s*(§\d+)\s*$/.exec(sentence);
    if (speaker) sentence = `${speaker[1]} says ${speaker[2]}`;
    const open = OPENING.exec(sentence);
    let first: 'after' | 'with' | null = null;
    let second: 'after' | 'with' | null = null;
    if (open) {
      const w = open[1]!.toLowerCase();
      sentence = sentence.slice(open[0].length);
      if (w === 'suddenly') sentence = `suddenly ${sentence}`;
      if (w === 'meanwhile') first = 'with';
      if (['while', 'as', 'when'].includes(w)) second = 'with';
    }
    const small = new RegExp(`^(.{1,120}?) is (?:a |very )*(?:${SMALL})(?: (?:boy|girl|child|kid))?$`, 'i').exec(sentence);
    const who = small && s.names.people.find((p) => [p.name, ...(p.also ?? [])].some((n) => planKey(n) === planKey(small[1]!)));
    if (who) {
      scene.items.push({ kind: 'request', request: { ask: { do: 'small', who: who.name }, start: 'with', text: sentence, unread: [] } });
      continue;
    }
    if (sentence.split(' ').length > SENTENCE_WORDS) {
      scene.items.push({ kind: 'unread', unread: { text: `${sentence.slice(0, 60)}…`, why: `A sentence has at most ${SENTENCE_WORDS} words. Use shorter sentences.` } });
      continue;
    }
    const clauses = clausesOf(sentence, s);
    if (first && clauses[0]) clauses[0].start = first;
    if (second && clauses[1]) clauses[1].start = second;
    for (const c of clauses) {
      if (++s.clauses > CLAUSE_LIMIT) {
        if (s.clauses === CLAUSE_LIMIT + 1) scene.items.push({ kind: 'unread', unread: { text: c.text.slice(0, 200), why: 'The prompt has too many parts. Everything from here on is left out.' } });
        return;
      }
      const r = readClause(c, s);
      for (const request of r.requests) {
        const last = scene.items[scene.items.length - 1];
        if (request.ask.do === 'person' && last?.kind === 'request' && last.request.ask.do === 'framing' && last.request.ask.framing !== 'wide' && last.request.ask.on === undefined) {
          last.request.ask.on = request.ask.who;
        }
        scene.items.push({ kind: 'request', request });
      }
      if (r.unread) scene.items.push({ kind: 'unread', unread: r.unread });
    }
  }
}

/** Whether two names in a reading are the same. */
export const sameName = (a: string, b: string): boolean => planKey(a) === planKey(b);
