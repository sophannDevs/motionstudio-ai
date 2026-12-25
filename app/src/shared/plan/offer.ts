// What a project offers to a plan (STORY-06 criterion 2): its people with what each can do, its places, pictures and
// sounds. Also the picture list of the prompt reader (STORY-09): what each picture is, from its name, its shape, its
// transparent parts and what the user said. Nothing here looks at what is painted in a picture.
import { PLAIN_ENGINE, type Asset, type ProjectDocument } from '../schema';
import { characterReadiness } from '../character';
import { planKey, type Action, type Plan } from './format';
import type { PlanProblem } from './check';

type Character = ProjectDocument['entities']['characters'][string];
type Variant = NonNullable<Character['rig']>['swapSets'][string]['variants'][number];

export type PictureRole = 'place' | 'thing';
export interface PersonOffer {
  id: string;
  name: string;
  /** Null when the character can be shown; else the first reason why not. A voice-only character is never shown. */
  blocked: string | null;
  voiceOnly: boolean;
  can: Action[];
  poses: NamedPicture[];
  /** The pose that shows when nothing else is asked. */
  normal?: string;
  /** A separate close-up drawing of this person, such as “Varro Close” for “Varro”. */
  close?: string;
  /** This is the close-up drawing of that person. */
  closeOf?: string;
  faces: NamedPicture[];
  /** The pictures of the walk, in order; empty when the character cannot walk. */
  walk: NamedPicture[];
}
export interface NamedPicture {
  /** The file name without its ending. */
  name: string;
  assetId: string;
}
export interface PictureOffer {
  name: string;
  role: PictureRole;
  /** True when neither the name, the shape nor the user says what the picture is. */
  unsure: boolean;
  /** One picture, or a series ("puff-1", "puff-2", …) in its order. */
  assetIds: string[];
  /** Why a series cannot be used, or null. */
  problem: string | null;
}
export interface ProjectOffer {
  people: PersonOffer[];
  pictures: PictureOffer[];
  sounds: NamedPicture[];
}

/** "Alex-Walk.PNG (clear)" and "alex-walk" are the same name. */
export const fileStem = (name: string): string => name.replace(/ \(clear\)(?=\.[A-Za-z0-9]+$|$)/, '').replace(/\.[A-Za-z0-9]{1,5}$/, '');

const CLOSED = /\b(closed|shut|blink|asleep|sleep)\b/;
const HALF = /\bhalf\b/;
const plain = (s: string) => fileStem(s).toLowerCase().replace(/[-_.]+/g, ' ');
const isWalk = (v: NamedPicture) => /\bwalk(ing)?\b/.test(plain(v.name));
const byNumber = (a: NamedPicture, b: NamedPicture) => a.name.localeCompare(b.name, 'en', { numeric: true });

function personOffer(doc: ProjectDocument, c: Character): PersonOffer {
  const voiceOnly = c.kind === 'voiceOnly';
  const ready = characterReadiness(doc, c);
  const sets = Object.values(c.rig?.swapSets ?? {});
  const named = (v: Variant): NamedPicture => ({ name: fileStem(doc.entities.assets[v.assetId]?.name ?? v.name), assetId: v.assetId });
  const poses = sets.filter((s) => s.slot === 'pose').flatMap((s) => s.variants.map(named));
  const expressions = sets.filter((s) => s.slot === 'expression');
  const faces = expressions.flatMap((s) => s.variants.map(named));
  const walk = sets.filter((s) => s.slot === 'pose' || s.slot === 'custom').map((s) => s.variants.map(named).filter(isWalk)).find((w) => w.length >= 2) ?? [];
  const blinks = expressions.some((s) => s.variants.some((v) => [v.name, named(v).name].some((n) => CLOSED.test(plain(n)) && !HALF.test(plain(n)))));
  const arm = Object.values(c.rig?.parts ?? {}).some((p) => p.parentId !== undefined && /arm/i.test(p.name));
  const can: Action[] = ['say'];
  if (!voiceOnly && ready.ready) {
    can.push('stand', 'slideTo');
    if (poses.length > 0) can.push('pose');
    if (walk.length > 0) can.push('walkTo');
    if (faces.length > 0) can.push('feel');
    if (blinks) can.push('blink');
    if (arm) can.push('wave', 'point');
  }
  const set = sets.find((s) => s.slot === 'pose');
  const rest = set?.variants.find((v) => v.id === set.defaultVariantId);
  return { ...(rest ? { normal: named(rest).name } : {}), id: c.id, name: c.name, blocked: ready.ready ? null : (ready.blockers[0] ?? 'This character is not ready.'), voiceOnly, can, poses, faces, walk: walk.sort(byNumber) };
}

/** Plain and helper pictures, which nobody means as a place. */
const HELPERS = /^(black|white|grey|gray|blank|shade|mask|overlay|caption shade)$/;
const PLACE_WORDS = /\b(background|bg|backdrop|place|scene|room|hall|street|village|forest|classroom|house|kitchen|garden|field|beach|city|sky|river|mountain|castle|temple|market|school|office|bedroom)\b/;
/** A see-through picture is something in front of a place. One that fills the canvas in every part is a place. */
function roleOf(a: Asset, canvas: { width: number; height: number }): { role: PictureRole; unsure: boolean } {
  const image = a.image!;
  if (HELPERS.test(plain(a.name))) return { role: 'thing', unsure: false };
  const shape = image.width / image.height / (canvas.width / canvas.height);
  const named = PLACE_WORDS.test(plain(a.name));
  // `hasAlpha` only says that the file can be see-through; many programs save every picture so.
  if (image.hasAlpha) return named && shape > 0.9 && shape < 1.1 && image.width >= canvas.width / 3 ? { role: 'place', unsure: true } : { role: 'thing', unsure: false };
  if (named) return { role: 'place', unsure: false };
  return { role: shape > 0.75 && shape < 2 ? 'place' : 'thing', unsure: true };
}

/** Everything a plan may name. `said` holds what the user said about a picture; it wins over every guess. */
export function projectOffer(doc: ProjectDocument, said: Readonly<Record<string, PictureRole>> = {}): ProjectOffer {
  const characters = Object.values(doc.entities.characters);
  const owned = new Set<string>();
  for (const c of characters) {
    if (c.imageAssetId !== undefined) owned.add(c.imageAssetId);
    for (const p of Object.values(c.rig?.parts ?? {})) if (p.assetId !== undefined) owned.add(p.assetId);
    for (const s of Object.values(c.rig?.swapSets ?? {})) for (const v of s.variants) owned.add(v.assetId);
  }
  const assets = Object.values(doc.entities.assets);
  // The app's own black and white pictures are tools, not something to show.
  const free = assets.filter((a) => a.kind === 'image' && a.image && !owned.has(a.id) && !(a.origin.kind === 'generated' && a.origin.engine === PLAIN_ENGINE));

  const pictures: PictureOffer[] = [];
  const series = new Map<string, { n: number; asset: Asset }[]>();
  for (const a of free) {
    const guess = roleOf(a, doc.settings);
    const role = said[a.id] ?? guess.role;
    pictures.push({ name: fileStem(a.name), role, unsure: said[a.id] === undefined && guess.unsure, assetIds: [a.id], problem: null });
    const numbered = /^(.*\D)[-_ ](\d{1,3})$/.exec(fileStem(a.name));
    if (numbered && role === 'thing') series.set(planKey(numbered[1]!), [...(series.get(planKey(numbered[1]!)) ?? []), { n: Number(numbered[2]), asset: a }]);
  }
  for (const [key, list] of series) {
    if (list.length < 2) continue;
    list.sort((a, b) => a.n - b.n);
    const name = fileStem(list[0]!.asset.name).replace(/[-_ ]\d{1,3}$/, '');
    const gap = list.findIndex((x, i) => i > 0 && x.n !== list[i - 1]!.n + 1);
    const first = list[0]!.asset.image!;
    const problem =
      gap > 0
        ? list[gap]!.n === list[gap - 1]!.n
          ? `Two pictures are number ${list[gap]!.n} of “${name}”.`
          : `“${name}-${list[gap - 1]!.n + 1}” is missing between ${name}-${list[gap - 1]!.n} and ${name}-${list[gap]!.n}.`
        : list.some((x) => x.asset.image!.width !== first.width || x.asset.image!.height !== first.height)
          ? `The pictures of “${name}” have different sizes.`
          : null;
    // An exact file name wins over a series.
    if (!pictures.some((p) => planKey(p.name) === key)) pictures.push({ name, role: 'thing', unsure: false, assetIds: list.map((x) => x.asset.id), problem });
  }
  const people = characters.map((c) => personOffer(doc, c));
  for (const p of people) {
    const of = /^(.+?)[\s_-]*\(?(?:close[\s-]?up|close|bust|portrait)\)?$/iu.exec(p.name.trim())?.[1];
    const whole = of === undefined ? undefined : people.find((x) => x !== p && planKey(x.name) === planKey(of));
    if (!whole || p.blocked || p.voiceOnly || whole.close !== undefined) continue;
    whole.close = p.name;
    p.closeOf = whole.name;
  }
  return {
    people,
    pictures,
    // A made voice is a line, not a sound that a plan can name.
    sounds: assets.filter((a) => a.kind === 'audio' && a.origin.kind === 'import').map((a) => ({ name: fileStem(a.name), assetId: a.id })),
  };
}

export type Found<T> = { ok: true; value: T } | { ok: false; why: 'none' | 'several' };
export function findNamed<T extends { name: string }>(list: readonly T[], name: string): Found<T> {
  const hits = list.filter((x) => planKey(fileStem(x.name)) === planKey(fileStem(name)));
  return hits.length === 1 ? { ok: true, value: hits[0]! } : { ok: false, why: hits.length === 0 ? 'none' : 'several' };
}

const names = (list: readonly { name: string }[]) => (list.length === 0 ? 'none' : list.map((x) => x.name).join(', '));
const VERB: Partial<Record<Action, string>> = { walkTo: 'walk', wave: 'wave', point: 'point', blink: 'blink', pose: 'change the pose', feel: 'change the face' };
const NEEDS: Partial<Record<Action, string>> = {
  walkTo: 'Use slideTo, or add two pictures with “walk” in the file name.',
  wave: 'It has no part named like an arm.',
  point: 'It has no part named like an arm.',
  blink: 'It has no picture with closed eyes.',
  pose: 'It has no poses.',
  feel: 'It has no expressions.',
};

/** The second part of the check: a plan that passed checkPlan, against this project. */
export function checkAgainst(plan: Plan, offer: ProjectOffer): PlanProblem[] {
  const out: PlanProblem[] = [];
  const once = new Set<string>();
  const tell = (p: PlanProblem) => {
    // One missing picture that ten shots use is one problem.
    if (!once.has(p.message)) out.push(p);
    once.add(p.message);
  };
  const picture = (name: string, role: PictureRole, where: Omit<PlanProblem, 'message'>): PictureOffer | null => {
    const label = role === 'place' ? 'place' : 'picture';
    const f = findNamed(offer.pictures.filter((p) => p.role === role), name);
    if (!f.ok) tell({ ...where, message: f.why === 'none' ? `The project has no ${label} “${name}”.` : `Two pictures have the file name “${name}”. Rename one in the Library.` });
    else if (f.value.problem) tell({ ...where, message: f.value.problem });
    return f.ok ? f.value : null;
  };

  const people = new Map<string, PersonOffer>();
  for (const p of plan.people) {
    const f = findNamed(offer.people, p.name);
    // A narrator without a character of its own gets a voice-only one from the builder.
    if (!f.ok && f.why === 'none' && p.size === 'voice') continue;
    if (!f.ok) tell({ message: f.why === 'none' ? `The project has no character “${p.name}”.` : `Two characters have the name “${p.name}”.` });
    else {
      people.set(planKey(p.name), f.value);
      if (p.size !== 'voice' && f.value.blocked) tell({ message: `“${p.name}” cannot be shown: ${f.value.blocked}` });
    }
  }
  if (plan.music !== undefined) sound(plan.music, {});
  for (const p of plan.places ?? []) for (const a of p.always) picture(a.picture, 'thing', {});

  function sound(name: string, where: Omit<PlanProblem, 'message'>) {
    const f = findNamed(offer.sounds, name);
    if (!f.ok) tell({ ...where, message: f.why === 'none' ? `The project has no sound “${name}”.` : `Two sounds have the file name “${name}”. Rename one in the Library.` });
  }

  plan.shots.forEach((shot, i) => {
    picture(shot.place, 'place', { shot: i + 1 });
    shot.beats.forEach((beat, j) => {
      const where = { shot: i + 1, action: j + 1 };
      if (beat.do === 'sound') return sound(beat.name, where);
      if (beat.do === 'show') {
        const p = picture(beat.picture, 'thing', where);
        if (p && beat.lasts === 'once' && p.assetIds.length === 1) tell({ ...where, message: `“${beat.picture}” is one picture, so it cannot play once. Use “short”.` });
        return;
      }
      if (!('who' in beat)) return;
      const person = people.get(planKey(beat.who));
      if (!person || person.blocked) return;
      if (!person.can.includes(beat.do)) return tell({ ...where, message: `${person.name} cannot ${VERB[beat.do] ?? beat.do}. ${NEEDS[beat.do] ?? ''}`.trim() });
      if (beat.do !== 'pose' && beat.do !== 'feel') return;
      const list = beat.do === 'pose' ? person.poses : person.faces;
      const f = findNamed(list, beat.name);
      const kind = beat.do === 'pose' ? 'pose' : 'face';
      if (!f.ok)
        tell({ ...where, message: f.why === 'none' ? `${person.name} has no ${kind} “${beat.name}”. The ${kind}s are: ${names(list)}.` : `Two ${kind}s of ${person.name} have the file name “${beat.name}”. Rename one in the Library.` });
    });
  });
  return out;
}
