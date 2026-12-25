// The check of a plan from its text alone (STORY-06 criteria 1 and 3; BUILD_FROM_PLAN_PLAN, "What the check refuses",
// step 1). A plan is text from outside: its size is measured before it is read, unknown fields are refused, and every
// message names the shot and the action. What the project has is checked in offer.ts.
import type { z } from 'zod';
import { ACTIONS, isOff, PLAN_LIMITS, planKey, PlanSchema, type Beat, type Plan, type PlanShot, type Position } from './format';

export interface PlanProblem {
  /** 1-based; left out when the problem is the plan as a whole. */
  shot?: number;
  action?: number;
  message: string;
}
export type PlanResult = { ok: true; plan: Plan } | { ok: false; problems: PlanProblem[] };

export const problemText = (p: PlanProblem): string => `${p.shot === undefined ? '' : `Shot ${p.shot}${p.action === undefined ? '' : `, action ${p.action}`}: `}${p.message}`;

const refuse = (message: string): PlanResult => ({ ok: false, problems: [{ message }] });
/** Never calls anything of the value: a plan can hold an object with its own "toString". */
const quoted = (v: unknown) => (v !== null && typeof v === 'object' ? (Array.isArray(v) ? 'a list' : 'an object') : `“${String(v).slice(0, 60)}”`);
const either = (v: readonly unknown[]) => v.map(String).join(', ');

/** Counts UTF-8 bytes and stops at the limit, so a text that is far too long costs nothing. */
function tooLong(text: string): boolean {
  if (text.length > PLAN_LIMITS.bytes) return true;
  let bytes = 0;
  for (const c of text) {
    const n = c.codePointAt(0)!;
    bytes += n < 0x80 ? 1 : n < 0x800 ? 2 : n < 0x10000 ? 3 : 4;
  }
  return bytes > PLAN_LIMITS.bytes;
}

/** One message for one fault of the shape, in words instead of a path. */
function shapeProblem(issue: z.core.$ZodIssue, root: unknown): PlanProblem {
  const path = issue.path;
  const inShot = path[0] === 'shots' && typeof path[1] === 'number';
  const inBeat = inShot && path[2] === 'beats' && typeof path[3] === 'number';
  const where = { ...(inShot ? { shot: (path[1] as number) + 1 } : {}), ...(inBeat ? { action: (path[3] as number) + 1 } : {}) };
  const field = path.slice(inBeat ? 4 : inShot ? 2 : 0).map((p) => (typeof p === 'number' ? String(p + 1) : String(p))).join(' ');
  let value: unknown = root;
  for (const p of path) value = value !== null && typeof value === 'object' && Object.hasOwn(value, p) ? (value as Record<PropertyKey, unknown>)[p] : undefined;
  const name = field === '' ? 'This' : `“${field}”`;
  switch (issue.code) {
    case 'unrecognized_keys':
      return { ...where, message: `Unknown field ${issue.keys.slice(0, 5).map(quoted).join(', ')}${issue.keys.length > 5 ? ` and ${issue.keys.length - 5} more` : ''}.` };
    case 'invalid_union':
      return { ...where, message: value === undefined ? 'The action has no “do”.' : `Unknown action ${quoted(value)}. Actions: ${ACTIONS.join(', ')}.` };
    case 'invalid_value':
      return { ...where, message: value === undefined ? `${name} is missing.` : `${name} cannot be ${quoted(value)}. Use ${either(issue.values)}.` };
    case 'too_big':
      return { ...where, message: `${name} is longer than ${String(issue.maximum)}.` };
    case 'too_small':
      return { ...where, message: `${name} is empty or too small.` };
    default:
      return { ...where, message: value === undefined ? `${name} is missing.` : `${name} has the wrong form.` };
  }
}

/** Reads and checks a plan as text. Nothing else is touched. */
export function readPlan(text: string): PlanResult {
  if (tooLong(text)) return refuse(`The plan is longer than ${PLAN_LIMITS.bytes / 1024} KB.`);
  let value: unknown;
  try {
    value = JSON.parse(text.replace(/^\uFEFF/, ''));
  } catch {
    return refuse('This is not a complete plan. Paste all of it, from the first { to the last }.');
  }
  return checkPlan(value);
}

export function checkPlan(value: unknown): PlanResult {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return refuse('This is not a plan.');
  const version = Object.hasOwn(value, 'planVersion') ? (value as { planVersion: unknown }).planVersion : undefined;
  if (typeof version === 'number' && version !== 1) return refuse(`This plan is version ${version}. This app reads version 1.`);
  const r = PlanSchema.safeParse(value);
  if (!r.success) return { ok: false, problems: r.error.issues.map((i) => shapeProblem(i, value)) };
  const problems = ruleProblems(r.data);
  return problems.length === 0 ? { ok: true, plan: r.data } : { ok: false, problems };
}

/** Actions that start together: one "after" and the "with" actions behind it. "After" waits for all before it. */
export function moments(beats: readonly Beat[]): { beat: Beat; action: number }[][] {
  const out: { beat: Beat; action: number }[][] = [];
  beats.forEach((beat, i) => {
    if (beat.start === 'after' || out.length === 0) out.push([]);
    out[out.length - 1]!.push({ beat, action: i + 1 });
  });
  return out;
}

const movesPerson = (b: Beat): b is Extract<Beat, { do: 'slideTo' | 'walkTo' }> => b.do === 'slideTo' || b.do === 'walkTo';

function ruleProblems(plan: Plan): PlanProblem[] {
  const out: PlanProblem[] = [];
  const people = new Map(plan.people.map((p) => [planKey(p.name), p]));
  if (people.size < plan.people.length) out.push({ message: 'Two people have the same name.' });
  for (const p of plan.people) {
    if (p.drawingOf === undefined) continue;
    const of = people.get(planKey(p.drawingOf));
    if (!of || of === p || of.drawingOf !== undefined) out.push({ message: `“${p.name}” is a drawing of “${p.drawingOf}”, who is not a person of this plan.` });
  }
  /** All drawings of one person share this name: only one of them is visible at a time. */
  const owner = (name: string) => planKey(people.get(planKey(name))?.drawingOf ?? name);

  const lines = plan.shots.flatMap((s) => s.beats.filter((b) => b.do === 'say'));
  if (lines.length > PLAN_LIMITS.lines) out.push({ message: `At most ${PLAN_LIMITS.lines} lines; the plan has ${lines.length}.` });
  const speakers = new Set(lines.map((l) => planKey(l.who)));
  if (speakers.size > PLAN_LIMITS.speakers) out.push({ message: `At most ${PLAN_LIMITS.speakers} people who speak; the plan has ${speakers.size}.` });

  const used = new Set(plan.shots.map((s) => planKey(s.place)));
  const listed = new Set<string>();
  for (const p of plan.places ?? []) {
    if (listed.has(planKey(p.name))) out.push({ message: `The place “${p.name}” is listed twice.` });
    listed.add(planKey(p.name));
    if (!used.has(planKey(p.name))) out.push({ message: `No shot uses the place “${p.name}”.` });
    for (const a of p.always) {
      for (const message of movesProblems(a.moves)) out.push({ message: `Place “${p.name}”, “${a.picture}”: ${message}` });
      if (a.at === undefined) out.push({ message: `Place “${p.name}”, “${a.picture}”: “at” is missing.` });
    }
  }

  /** Where each visible person is: the person's own key → the drawing that shows, and its position. */
  let there = new Map<string, { drawing: string; at: Position }>();
  plan.shots.forEach((shot, i) => {
    const before = plan.shots[i - 1];
    if (!before || planKey(before.place) !== planKey(shot.place)) there = new Map();
    out.push(...shotProblems(shot, i + 1, there, people, owner));
  });
  return out;
}

function movesProblems(moves: readonly string[] | undefined): string[] {
  if (!moves) return [];
  if (new Set(moves).size < moves.length) return ['The same movement is there twice.'];
  return moves.includes('sway') && moves.includes('turn') ? ['“sway” and “turn” do not go together.'] : [];
}

function shotProblems(
  shot: PlanShot,
  n: number,
  there: Map<string, { drawing: string; at: Position }>,
  people: ReadonlyMap<string, Plan['people'][number]>,
  owner: (name: string) => string,
): PlanProblem[] {
  const out: PlanProblem[] = [];
  /** A pose other than the normal one shows: the person's key → the pose. Each shot starts with the normal picture. */
  const posed = new Map<string, string>();
  const everSeen = new Set<string>([...there.values()].filter((t) => !isOff(t.at)).map((t) => t.drawing));
  const moved = new Set<string>();

  for (const group of moments(shot.beats)) {
    const say = (action: number, message: string) => out.push({ shot: n, action, message });
    const moving = new Map<string, number>();
    const arms = new Set<string>();
    const poses = new Set<string>();
    const faces = new Set<string>();
    let speaking = false;
    const once = new Set<string>();
    const walkers = new Set(group.flatMap(({ beat }) => (beat.do === 'walkTo' ? [owner(beat.who)] : [])));
    const touched: number[] = [];

    for (const { beat, action } of group) {
      if (beat.do === 'flash' || beat.do === 'shake') {
        if (once.has(beat.do)) say(action, `Two “${beat.do}” actions at the same time.`);
        once.add(beat.do);
        continue;
      }
      if (beat.do === 'show' || beat.do === 'label') {
        if (beat.do === 'show') for (const m of movesProblems(beat.moves)) say(action, m);
        if ((beat.at === undefined) === (beat.on === undefined)) say(action, beat.do === 'show' ? 'Say where the picture is: either “at” or “on”.' : 'Say where the words are: either “at” or “on”.');
        if (beat.on !== undefined) {
          const p = people.get(planKey(beat.on));
          if (!p) say(action, `“${beat.on}” is not a person of this plan.`);
          else if (there.get(owner(beat.on)) === undefined) say(action, `“${beat.on}” is not placed yet. Add stand, slideTo or walkTo first.`);
        }
        if (beat.do === 'label') continue;
        if (beat.lasts === 'once' && (beat.enter === 'grow' || beat.enter === 'brighten' || beat.moves || beat.leave === 'fade')) say(action, 'A picture that plays once cannot grow, brighten, move or fade away.');
        if (beat.lasts === 'short' && (beat.enter === 'brighten' || beat.moves)) say(action, 'A picture that stays a short time cannot brighten or move. Use “shot”.');
        continue;
      }
      if (beat.do === 'sound' || beat.do === 'pause') continue;

      const person = people.get(planKey(beat.who));
      if (!person) {
        say(action, `“${beat.who}” is not a person of this plan.`);
        continue;
      }
      const key = owner(beat.who);
      if (beat.do === 'say') {
        if (person.drawingOf !== undefined) say(action, `“${person.name}” is a drawing. “${person.drawingOf}” speaks for it.`);
        if (speaking) say(action, 'Two lines at the same time.');
        speaking = true;
        continue;
      }
      if (person.size === 'voice') {
        say(action, `“${person.name}” is only a voice, so it can only say something.`);
        continue;
      }
      if (beat.do === 'stand' || movesPerson(beat)) {
        const at = beat.do === 'stand' ? beat.at : beat.to;
        if (moving.has(key)) say(action, `Two movements of “${person.name}” at the same time.`);
        moving.set(key, action);
        if (movesPerson(beat)) moved.add(planKey(beat.who));
        // Another drawing of the same person starts with its own normal picture.
        if (there.get(key)?.drawing !== planKey(beat.who)) posed.delete(key);
        there.set(key, { drawing: planKey(beat.who), at });
        if (!isOff(at) || movesPerson(beat)) everSeen.add(planKey(beat.who));
        touched.push(action);
        continue;
      }
      const now = there.get(key);
      if (!now) {
        say(action, `“${person.name}” is not placed yet. Add stand, slideTo or walkTo first.`);
        continue;
      }
      if (now.drawing !== planKey(beat.who)) {
        say(action, `“${person.name}” is not in the picture now; another drawing of the same person is.`);
        continue;
      }
      if (beat.do === 'pose') {
        if (walkers.has(key)) say(action, `“${person.name}” cannot change the pose while walking.`);
        if (poses.has(key)) say(action, `Two poses of “${person.name}” at the same time.`);
        poses.add(key);
        posed.set(key, beat.name);
      } else if (beat.do === 'feel' || beat.do === 'blink') {
        if (beat.do === 'feel' && walkers.has(key)) say(action, `“${person.name}” cannot change the face while walking.`);
        if (posed.has(key)) say(action, `“${person.name}” shows the pose “${posed.get(key)}”. A face belongs to the normal picture.`);
        if (faces.has(key)) say(action, `Two changes of the face of “${person.name}” at the same time.`);
        faces.add(key);
      } else {
        // An arm that is not named is the one the builder picks, so it can be either.
        const arm = (hand: string) => `${key}:${hand}`;
        const hands = beat.hand ? [beat.hand] : ['left', 'right'];
        if (hands.some((h) => arms.has(arm(h)))) say(action, `Two movements of the same arm of “${person.name}” at the same time.`);
        for (const h of hands) arms.add(arm(h));
      }
    }

    // Two people in one position, judged when everybody has arrived; the later action is the one to change.
    for (const action of touched.reverse()) {
      const beat = shot.beats[action - 1]!;
      if (!('who' in beat)) continue;
      const me = there.get(owner(beat.who))!;
      if (isOff(me.at)) continue;
      const other = [...there].find(([k, t]) => k !== owner(beat.who) && t.at === me.at);
      if (other && !out.some((p) => p.shot === n && p.action !== undefined && p.action !== action && touched.includes(p.action) && p.message.startsWith('Two people'))) {
        say(action, `Two people are at “${me.at}”: “${people.get(planKey(beat.who))!.name}” and “${people.get(other[1].drawing)?.name ?? other[0]}”.`);
      }
    }
  }

  const focus = shot.focus === 'all' ? undefined : people.get(planKey(shot.focus));
  if (shot.focus !== 'all' && !focus) out.push({ shot: n, message: `The focus “${shot.focus}” is not a person of this plan.` });
  if (shot.framing === 'close') {
    if (!focus) {
      if (shot.focus === 'all') out.push({ shot: n, message: 'A close shot needs one person as its focus.' });
    } else if (focus.size === 'bust') out.push({ shot: n, message: `“${focus.name}” is a large drawing already. Use wide.` });
    else if (!everSeen.has(planKey(focus.name))) out.push({ shot: n, message: `The close shot looks at “${focus.name}”, who is not in the picture.` });
    else if (moved.has(planKey(focus.name))) out.push({ shot: n, message: `The close shot looks at “${focus.name}”, who walks or slides. Use wide or medium.` });
  }
  return out;
}
