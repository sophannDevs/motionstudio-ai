// From requests to a plan (STORY-09 criterion 2, DEV-284): each request becomes steps of the plan format, or a line that
// says why not and what would help. The plan always passes the check of DEV-280: a step that would be refused is taken
// out and reported. Nothing disappears, and a picture is never changed or guessed.
import { checkPlan } from './check';
import { checkAgainst, findNamed, type NamedPicture, type PersonOffer, type ProjectOffer } from './offer';
import { isOff, PLAN_LIMITS, planKey, type Action, type Beat, type PictureMove, type Plan, type PlanShot, type Position, type ShowPosition } from './format';
import { POSITION_X } from './schedule';
import { PLAN_STYLES, type PlanStyle } from './style';
import { readPrompt, type Ask, type ReaderNames, type ReadScene, type Reading, type Request } from './reader';
import type { PersonStep } from './words';

export interface ReportLine {
  /** Shown as you asked; shown in another way; not shown. */
  result: 'understood' | 'changed' | 'notPossible';
  /** The words of the prompt. */
  text: string;
  /** What the app makes of it, in plain words. */
  does: string;
  /** Why it is different or not possible, and what to add. */
  why?: string;
  /** Where it is in the plan; left out when nothing was made. */
  shot?: number;
  /** Which part of the prompt this is, from 0; the user can leave it out by this number. */
  part?: number;
  /** The user left this part out. */
  leftOut?: true;
}
export interface PromptPlan {
  /** Null when no part of the prompt can be shown. */
  plan: Plan | null;
  report: ReportLine[];
  names: Reading['names'];
}

const words = (s: string): string[] => s.toLowerCase().match(/[\p{L}\p{M}]+|\p{N}+/gu) ?? [];
const hasWords = (name: string, wanted: string) => {
  const n = words(name).join(' ');
  return ` ${n} `.includes(` ${words(wanted).join(' ')} `);
};

/** The names that the reader may look for in a prompt. `aliases`: other names the user gave, by character name. */
export function readerNames(offer: ProjectOffer, aliases: Readonly<Record<string, readonly string[]>> = {}): ReaderNames {
  return {
    // A close-up drawing is found through its person.
    people: offer.people.filter((p) => p.closeOf === undefined).map((p) => ({ name: p.name, also: Object.hasOwn(aliases, p.name) ? aliases[p.name]! : [], poses: p.poses.map((x) => x.name) })),
    things: offer.pictures.filter((p) => p.role === 'thing' && !(p.assetIds.length === 1 && offer.pictures.some((q) => q.assetIds.length > 1 && q.assetIds.includes(p.assetIds[0]!)))).map((p) => p.name),
    places: offer.pictures.filter((p) => p.role === 'place').map((p) => p.name),
    sounds: offer.sounds.map((s) => s.name),
  };
}

/** File names that show a mood. The first is suggested. */
const MOOD_FILES: Readonly<Record<string, readonly string[]>> = {
  happy: ['happy', 'smile', 'smiling', 'laugh', 'joy'],
  sad: ['sad', 'cry', 'crying', 'tears', 'teary'],
  angry: ['angry', 'mad', 'furious'],
  surprised: ['surprised', 'shocked', 'surprise', 'shock'],
  scared: ['scared', 'afraid', 'nervous', 'worried', 'fear'],
  thinking: ['thinking', 'think', 'confused', 'curious'],
  serious: ['serious', 'neutral', 'calm'],
  tired: ['tired', 'sleepy'],
};
const pick = (list: readonly NamedPicture[], wanted: readonly string[]) => {
  for (const w of wanted) {
    const hit = list.find((x) => planKey(x.name) === planKey(w)) ?? list.find((x) => hasWords(x.name, w));
    if (hit) return hit;
  }
  return undefined;
};

/** The close-up drawing's picture for a pose: by its own name, or by the word that names the pose of the whole figure. */
function closePose(c: { who: string; drawing: PersonOffer }, wanted: readonly string[]): NamedPicture | undefined {
  const own = new Set([...words(c.who), ...words(c.drawing.name), 'pose', 'close', 'up']);
  return pick(c.drawing.poses, wanted) ?? pick(c.drawing.poses, wanted.flatMap(words).filter((w) => w.length > 2 && !own.has(w)));
}

const LINE_UP: Readonly<Record<number, readonly Position[]>> = { 1: ['centreLeft'], 2: ['left', 'right'], 3: ['left', 'centreRight', 'right'] };
const SPOTS: readonly Position[] = ['left', 'centreLeft', 'centreRight', 'right'];
const NEXT_TO: Readonly<Record<string, readonly Position[]>> = {
  left: ['centreLeft', 'centreRight', 'right'],
  centreLeft: ['left', 'centreRight', 'right'],
  centre: ['centreLeft', 'centreRight', 'left', 'right'],
  centreRight: ['right', 'centreLeft', 'left'],
  right: ['centreRight', 'centreLeft', 'left'],
};
const LATER = 'The app cannot make this yet. It comes with the task for weather and following (DEV-285).';

interface Made {
  beats: Beat[];
  result: ReportLine['result'];
  does: string;
  why?: string;
}
const no = (does: string, why: string): Made => ({ beats: [], result: 'notPossible', does, why });

type Show = Extract<Beat, { do: 'show' }>;
/** Names of pictures that are light: they shine over what is behind them. */
const LIGHT_NAMES = /\b(glows?|rays?|lights?|aura|beams?|sunlight|sunrays?|shine)\b/;
const COLOURS = new Set(['red', 'blue', 'green', 'yellow', 'gold', 'golden', 'orange', 'purple', 'violet', 'pink', 'white', 'silver']);
/** A picture of light, such as a glow or an aura. */
export const isLight = (name: string) => LIGHT_NAMES.test(words(name).join(' '));

/** Things that burn or light a place: they are there in every wide shot of it, and throw light if there is a picture of it. */
const BURNS = /\b(torch|candle|lamp|lantern|campfire|bonfire|fireplace|fire|flame|brazier)e?s?\b/;
const burns = (name: string) => BURNS.test(words(name).join(' ')) && !isLight(name);
/** Words that make another picture of the same place: "hall-dawn" and "hall-blur" are the hall. */
const SAME_PLACE = /^(dawn|dusk|day|night|morning|evening|noon|sunrise|sunset|blur|blurred|blurry|light|dark|bright|rain|rainy|snow|snowy|winter|summer|spring|autumn)$/;
function samePlace(a: string | undefined, b: string | undefined): boolean {
  if (a === undefined || b === undefined) return false;
  const [short, long] = [words(a), words(b)].sort((x, y) => x.length - y.length) as [string[], string[]];
  return short.length > 0 && short.every((w, i) => long[i] === w) && long.slice(short.length).every((w) => SAME_PLACE.test(w));
}

interface Building {
  shot: PlanShot;
  /** "The camera stays still". */
  still?: true;
  /** The place of the story. A close shot can have a place of its own for a moment. */
  home: string | undefined;
  /** This shot shows the separate close-up drawing of one person. The others wait where they were. */
  /** Something was asked for in this shot, also when it needed no action, such as "Mia stands there". */
  asked: boolean;
  close?: { who: string; drawing: PersonOffer; at: Position };
  /** The pictures that are there, to show them again after a cut in the same place. */
  shown: Show[];
  /** The report line of each beat. */
  lines: ReportLine[];
  people: Map<string, Position>;
  things: Map<string, ShowPosition>;
  /** Who shows a pose now, and which. */
  posed: Map<string, string>;
}

/** Reads a prompt and makes the plan for this project. The same prompt, project, corrections and style always give the same plan. */
export function promptToPlan(prompt: string, offer: ProjectOffer, aliases: Readonly<Record<string, readonly string[]>> = {}, leaveOut: ReadonlySet<number> = new Set(), style: PlanStyle = 'soft'): PromptPlan {
  const reading = readPrompt(prompt, readerNames(offer, aliases));
  // The parts are numbered before anything is taken out, so a number always means the same words.
  const partOf = new Map<ReadScene['items'][number], number>();
  for (const s of reading.scenes) for (const x of s.items) partOf.set(x, partOf.size);
  const leftOut = (x: ReadScene['items'][number]) => leaveOut.has(partOf.get(x)!);
  const report: ReportLine[] = [];
  const shots: PlanShot[] = [];
  const beatLines: ReportLine[][] = [];
  const used = new Map<string, 'full' | 'voice'>();
  const places = offer.pictures.filter((p) => p.role === 'place');
  let place = places[0]?.name;
  /** Where the story goes on after a close shot with its own place. */
  let home: string | undefined;
  let before: Building | null = null;
  const small = new Set(reading.small);
  /** What burns in a place, to show it in the next shots there. */
  const burning = new Map<string, Show[]>();
  const blurOf = (name: string | undefined) => places.find((p) => samePlace(p.name, name) && /\bblur/.test(words(p.name).join(' ')))?.name;

  reading.scenes.forEach((whole, sceneIndex) => {
    const scene = { ...whole, items: whole.items.filter((x) => !leftOut(x)) };
    if (home !== undefined) place = home;
    home = undefined;
    const aside = scene.place !== undefined && scene.items.some((x) => x.kind === 'request' && x.request.ask.do === 'framing' && x.request.ask.framing === 'close' && x.request.ask.place === scene.place);
    if (scene.place !== undefined && !aside) place = scene.place;
    // "Scene 2: Cut to the kitchen." says how this scene begins; it is not a second cut.
    const head = scene.items[0]?.kind === 'request' ? scene.items[0].request : undefined;
    const opening = head?.ask.do === 'cut' ? head.ask : undefined;
    if (opening?.place !== undefined) place = opening.place;
    let now: Building = begin(scene.title, opening?.how ?? (sceneIndex === 0 || samePlace(before?.home, place) ? 'cut' : 'fade'), false);

    function begin(title: string | undefined, transition: 'cut' | 'fade', goesOn: boolean): Building {
      // Whoever was there stays there, until the story goes to another place.
      const keep = before !== null && samePlace(before.home, place);
      const exact = keep && before!.home === place;
      const b: Building = {
        shot: { title: title ?? `Shot ${shots.length + 1}`, place: place ?? '', framing: 'wide', focus: 'all', move: 'none', transition, beats: [] },
        home: place, asked: false, lines: [], people: keep ? new Map(before!.people) : new Map(), things: new Map(), posed: new Map(), shown: [],
      };
      const again = (beat: Extract<Beat, { do: 'stand' }> | Show, does: string) => {
        b.shot.beats.push({ ...beat, start: b.shot.beats.length === 0 ? 'after' : 'with' } as Beat);
        b.lines.push({ result: 'understood', text: '', does });
      };
      // After a close-up drawing everybody comes back to where they were.
      if (keep && (before!.close || before!.shot.place !== place)) for (const [who, at] of b.people) if (!isOff(at)) again({ do: 'stand', who, at, start: 'with' }, `${who} is there.`);
      if (exact && goesOn) {
        for (const x of before!.shown) {
          again({ ...x, enter: 'cut' }, `“${x.picture}” is still there.`);
          b.shown.push(b.shot.beats[b.shot.beats.length - 1] as Show);
        }
        b.things = new Map(before!.things);
      }
      for (const x of burning.get(place ?? '') ?? []) {
        if (b.shown.some((y) => y.picture === x.picture && y.at === x.at)) continue;
        again({ ...x, enter: 'cut' }, `“${x.picture}” is still there.`);
        b.shown.push(b.shot.beats[b.shot.beats.length - 1] as Show);
      }
      // A shot starts with the normal pictures, so whoever lies on the floor is laid there again. By the next morning they have stood up.
      if (exact) for (const [who, name] of before!.posed) {
        if (isOff(b.people.get(who) ?? 'offLeft') || !b.people.has(who)) continue;
        b.shot.beats.push({ do: 'pose', who, name, start: b.shot.beats.length === 0 ? 'after' : 'with' });
        b.lines.push({ result: 'understood', text: '', does: `${who} keeps the pose.` });
        b.posed.set(who, name);
      }
      return b;
    }
    const close = () => {
      if (!now.asked && now.shot.beats.length === 0 && now.shot.move === 'none' && now.shot.framing === 'wide' && now.people.size === 0) return;
      // In Soft film a little movement in every shot, unless the prompt says something else or the picture shakes.
      if (PLAN_STYLES[style].zoomByItself && now.shot.move === 'none' && !now.still && !now.shot.beats.some((b) => b.do === 'shake')) now.shot.move = 'gentleZoomIn';
      shots.push(now.shot);
      beatLines.push(now.lines);
      before = now;
    };

    // People who act without coming in are there from the beginning.
    const cast = new Map<string, Position | null>();
    for (const item of scene.items) {
      if (item.kind !== 'request') continue;
      const { ask, at } = item.request;
      const add = (who: string | undefined, first: Position | null) => {
        const p = who === undefined ? undefined : offer.people.find((x) => planKey(x.name) === planKey(who));
        if (p && !p.blocked && !p.voiceOnly && !cast.has(p.name)) cast.set(p.name, first);
      };
      if (ask.do === 'person') {
        const comesIn = ask.step.kind === 'move' && (ask.step.how === 'enter' || item.request.from !== undefined);
        const appears = ask.step.kind === 'act' && ask.step.act === 'appear';
        const stands = ask.step.kind === 'act' && ask.step.act === 'stand' && at !== undefined && at !== 'centre';
        add(ask.who, comesIn || appears ? (item.request.from === 'right' ? 'offRight' : 'offLeft') : stands ? (at as Position) : null);
        add(ask.target, null);
      } else if (ask.do === 'line') add(ask.who, null);
      else if (ask.do === 'framing' || ask.do === 'camera') add(ask.on, null);
      if (item.request.above !== undefined) add(item.request.above, null);
      if (item.request.near !== undefined) add(item.request.near, null);
    }
    const taken = new Set([...cast.values(), ...now.people.values()].filter((p) => p !== null));
    const lineUp = [...(LINE_UP[cast.size] ?? SPOTS), ...SPOTS];
    const pending = new Map<string, Position>();
    for (const [name, first] of cast) {
      if (now.people.has(name)) continue;
      const spot = first ?? lineUp.find((p) => !taken.has(p));
      if (spot === undefined) continue;
      taken.add(spot);
      pending.set(name, spot);
    }
    const setUp = (names: Iterable<string>) => {
      for (const name of names) {
        const at = pending.get(name);
        if (at === undefined || now.people.has(name)) continue;
        now.shot.beats.push({ do: 'stand', who: name, at, start: now.shot.beats.length === 0 ? 'after' : 'with' });
        now.lines.push({ result: 'understood', text: '', does: `${name} is there.` });
        now.people.set(name, at);
        used.set(name, 'full');
      }
    };
    setUp(cast.keys());
    // Somebody goes to it or opens it, so it is there from the beginning: the closed one, if there are two.
    for (const item of scene.items) {
      if (item.kind !== 'request' || item.request.ask.do !== 'person' || item.request.ask.target === undefined) continue;
      const { step, target } = item.request.ask;
      const goes = (step.kind === 'move' && step.how !== 'enter') || (step.kind === 'act' && step.act === 'open');
      if (!goes || now.things.has(target) || offer.people.some((p) => p.name === target)) continue;
      const m = thing(target, step.kind === 'act' ? 'close' : 'show', { ask: { do: 'thing', thing: target, step: 'show' }, start: 'with', text: '', unread: [], at: 'centre' }, now);
      if (now.shot.beats.length >= PLAN_LIMITS.beats / 2) break;
      for (const b of m.beats) {
        if (b.do !== 'show') continue;
        const beat: Show = { ...b, enter: 'cut', start: now.shot.beats.length === 0 ? 'after' : 'with' };
        now.shot.beats.push(beat);
        now.shown.push(beat);
        now.lines.push({ result: 'understood', text: '', does: m.does });
      }
    }

    for (const item of whole.items) {
      const part = partOf.get(item)!;
      if (leftOut(item)) {
        report.push({ result: 'changed', text: item.kind === 'unread' ? item.unread.text : item.request.text, does: 'You left this out.', part, leftOut: true });
        continue;
      }
      if (item.kind === 'unread') {
        report.push({ part, result: 'notPossible', text: item.unread.text, does: 'Nothing.', why: item.unread.why });
        continue;
      }
      const r = item.request;
      // A new framing, a second camera move or a cut starts a new shot.
      const cuts = r.ask.do === 'cut' && r.ask !== opening;
      const framing = r.ask.do === 'framing' ? r.ask : null;
      const camera = r.ask.do === 'camera' && !['follow', 'shake', 'tilt', 'none'].includes(r.ask.move);
      const acted = now.lines.some((l) => l.text !== '') || (now.asked && now.people.size > 0);
      // A close shot shows one person. When another one acts, it is over, or nobody would see it.
      const inClose = now.close;
      const leaves = inClose !== undefined && (
        (r.ask.do === 'person' && (planKey(r.ask.who) !== planKey(inClose.who) || !['feel', 'pose'].includes(r.ask.step.kind) || (r.ask.step.kind === 'pose' && !closePose(inClose, r.ask.step.pose))))
        || (r.ask.do === 'thing' && !isLight(r.ask.thing) && planKey(r.above ?? r.near ?? '') !== planKey(inClose.who)));
      const other = leaves || now.shot.framing === 'close' && now.shot.focus !== 'all' && ((r.ask.do === 'person' && planKey(r.ask.who) !== planKey(now.shot.focus)) || (r.ask.do === 'thing' && !isLight(r.ask.thing) && planKey(r.above ?? r.near ?? '') !== planKey(now.shot.focus)));
      if (cuts || (framing && (acted || now.close || now.shot.framing !== 'wide' || now.shot.move !== 'none')) || (camera && now.shot.move !== 'none') || other) {
        const old = now;
        close();
        if (home !== undefined) place = home;
        home = undefined;
        if (r.ask.do === 'cut' && r.ask.place !== undefined) place = r.ask.place;
        now = begin(undefined, r.ask.do === 'cut' ? r.ask.how : 'cut', true);
        if (now.home !== old.home) {
          for (const [n, p] of old.people) if (!isOff(p)) pending.set(n, p);
          // Only those who still do something are in the new place.
          const later = scene.items.slice(scene.items.indexOf(item) + 1).flatMap((x) => (x.kind === 'request' && 'who' in x.request.ask ? [x.request.ask.who] : []));
          setUp([...new Set(later)]);
        }
      }
      const made = make(r, now);
      const line: ReportLine = { part, result: made.result, text: r.text, does: made.does };
      const notes = [made.why, other && made.result !== 'notPossible' ? 'The close shot ends before this.' : undefined, r.doubt, r.unread.length > 0 && made.result !== 'notPossible' ? `Not used: ${r.unread.join(', ')}.` : undefined].filter((x) => x !== undefined);
      if (notes.length > 0) line.why = notes.join(' ');
      if (made.result === 'understood' && notes.length > 0) line.result = 'changed';
      report.push(line);
      if (made.result !== 'notPossible') {
        line.shot = shots.length + 1;
        if (r.ask.do !== 'framing' && r.ask.do !== 'camera' && r.ask.do !== 'small') now.asked = true;
      }
      made.beats.forEach((b, i) => {
        if (now.shot.beats.length >= PLAN_LIMITS.beats) {
          if (i > 0) return;
          Object.assign(line, { result: 'notPossible', does: 'Nothing.', why: `A shot has at most ${PLAN_LIMITS.beats} actions. Start a new scene before this.` });
          delete line.shot;
          return;
        }
        now.shot.beats.push(b);
        now.lines.push(line);
        if (b.do === 'show' && b.lasts === 'shot') now.shown.push(b);
        if (b.do === 'show' && b.lasts === 'shot' && !now.close && now.home !== undefined && now.shot.place === now.home && made.beats.some((x) => x.do === 'show' && burns(x.picture))) burning.set(now.home, [...(burning.get(now.home) ?? []), b]);
      });
    }
    close();
  });

  function make(r: Request, b: Building): Made {
    const a = r.ask;
    switch (a.do) {
      case 'framing': {
        b.shot.framing = a.framing;
        const visible = [...b.people].filter(([, p]) => !isOff(p));
        const on = offer.people.find((p) => planKey(p.name) === planKey(a.on ?? (a.framing === 'close' && visible.length === 1 ? visible[0]![0] : '')));
        const drawing = a.framing === 'close' && on?.close !== undefined ? offer.people.find((p) => p.name === on.close) : undefined;
        if (on && drawing && b.people.has(on.name)) return closeUp(on, drawing, a.place, b);
        if (a.place !== undefined) {
          b.shot.place = a.place;
          if (a.place !== b.home) {
            home = b.home;
            for (const [who, at] of visible) if (!b.shot.beats.some((x) => x.do === 'stand' && x.who === who)) {
              b.shot.beats.unshift({ do: 'stand', who, at, start: 'after' });
              if (b.shot.beats[1]) b.shot.beats[1].start = 'with';
              b.lines.unshift({ result: 'understood', text: '', does: `${who} is there.` });
            }
          }
        }
        if (on && b.people.has(on.name)) b.shot.focus = on.name;
        if (a.framing !== 'close' || b.shot.focus !== 'all') return { beats: [], result: 'understood', does: `A ${a.framing} shot${b.shot.focus === 'all' ? '' : ` of ${b.shot.focus}`}.` };
        const only = [...b.people].filter(([, p]) => !isOff(p));
        if (only.length === 1) {
          b.shot.focus = only[0]![0];
          return { beats: [], result: 'changed', does: `A close shot of ${only[0]![0]}.`, why: 'Only this person is in the picture.' };
        }
        b.shot.framing = 'medium';
        return { beats: [], result: 'changed', does: 'A medium shot.', why: 'A close shot looks at one person. Name the person.' };
      }
      case 'camera': return camera(a, r, b);
      case 'cut': return { beats: [], result: 'understood', does: a.how === 'fade' ? 'The picture fades to the next shot.' : 'The next shot starts.' };
      case 'place': return { beats: [], result: 'understood', does: `This is in “${b.shot.place}”.` };
      case 'black':
        if (a.how === 'in' && b.shot.beats.every((_, i) => b.lines[i]!.text === '')) {
          b.shot.transition = 'fade';
          return { beats: [], result: 'understood', does: 'The shot begins black and becomes bright.' };
        }
        return no('Nothing.', 'The app can fade from black at the beginning of a shot, not to black at the end. Add that in the Editor.');
      // Footsteps belong to the walk before them, not to the moment after it.
      case 'sound': return { beats: [{ do: 'sound', name: a.sound, start: /\bstep|footstep/i.test(a.sound) ? 'with' : r.start }], result: 'understood', does: `The sound “${a.sound}” plays.` };
      case 'label': {
        const p = offer.people.find((x) => planKey(x.name) === planKey(a.who));
        if (!p) return no('Nothing.', `The project has no character “${a.who}”.`);
        const enter = a.pops ? 'pop' as const : 'fade' as const;
        const text = (reading.titled[p.name] ?? p.name).slice(0, PLAN_LIMITS.labelChars);
        const onScreen = b.close?.who === p.name || !isOff(b.people.get(p.name) ?? 'offLeft');
        const at: ShowPosition | undefined = r.at ?? (b.close ? (b.close.at === 'centreRight' ? 'left' : 'right') : onScreen ? undefined : 'centre');
        return { beats: [{ do: 'label', text, ...(at === undefined ? { on: p.name } : { at }), enter, start: r.start }], result: 'understood', does: `The name “${text}” ${a.pops ? 'pops up' : 'appears'}${at === undefined ? ` above ${p.name}` : ''}.` };
      }
      case 'light': return light(a, r, b);
      case 'small': return { beats: [], result: 'understood', does: `${a.who} is smaller than the others in the whole story.` };
      case 'flash': return { beats: [{ do: 'flash', start: r.start }], result: 'understood', does: 'A white flash.' };
      case 'pause': return { beats: [{ do: 'pause', length: 'long', start: 'after' }], result: 'understood', does: 'A pause.' };
      case 'weather': {
        const own = offer.pictures.find((p) => p.role === 'thing' && !p.problem && hasWords(p.name, a.what));
        if (!own) return no('Nothing.', LATER);
        return thing(own.name, 'show', r, b, 'The app shows your picture; it does not fall or blow yet.');
      }
      case 'thing': return thing(a.thing, a.step, r, b);
      case 'line': return line(a.who, a.line, r, b);
      case 'person': return person(a, r, b);
    }
  }

  /** The large drawing of one person, alone in the picture. Everybody else comes back in the next shot. */
  function closeUp(p: PersonOffer, drawing: PersonOffer, asked: string | undefined, b: Building): Made {
    // A blurred picture of the same place puts the person in front.
    const own = asked ?? blurOf(b.home);
    if (own !== undefined) {
      if (own !== b.home) home = b.home;
      b.shot.place = own;
    }
    b.shot.framing = 'wide';
    b.shot.focus = 'all';
    const side = b.people.get(p.name)!;
    const at: Position = side === 'left' || side === 'centreLeft' || side === 'offLeft' ? 'centreLeft' : 'centreRight';
    b.close = { who: p.name, drawing, at };
    // What was set up for the wide picture is not seen here. It is kept for the shot after this one.
    b.shot.beats = [{ do: 'stand', who: drawing.name, at, start: 'after' }];
    if (before && before.shot.place === b.shot.place) for (const [who] of before.people) if (who !== p.name && !isOff(before.people.get(who)!)) b.shot.beats.push({ do: 'stand', who, at: 'offLeft', start: 'with' });
    b.lines = b.shot.beats.map((_, i): ReportLine => ({ result: 'understood', text: '', does: i === 0 ? `${p.name} is there.` : '' }));
    b.shown = [];
    used.set(p.name, 'full');
    used.set(drawing.name, 'full');
    return { beats: [], result: 'understood', does: `A close shot of ${p.name}, with “${drawing.name}”.` };
  }

  /** "Its light grows", "sun rays grow": a picture of light over the thing, or over everything. */
  function light(a: Extract<Ask, { do: 'light' }>, r: Request, b: Building): Made {
    const all = offer.pictures.filter((p) => p.role === 'thing' && !p.problem && isLight(p.name));
    const said = a.said.replace(/s$/, '');
    const hit = (a.of === undefined ? undefined : all.find((p) => hasWords(p.name, a.of!)))
      ?? all.find((p) => planKey(p.name) === said || planKey(p.name) === `${said}s`)
      ?? pick(all.map((p) => ({ name: p.name, assetId: p.assetIds[0]! })), a.of === undefined ? [said, `${said}s`, 'rays', 'light', 'glow'] : ['glow', 'light']);
    if (!hit) return no('Nothing.', 'The project has no picture of light. Add one named “glow”.');
    const over = a.of === undefined ? undefined : b.shown.concat(b.shot.beats.filter((x): x is Show => x.do === 'show')).find((x) => planKey(x.picture) === planKey(a.of!) || hasWords(x.picture, a.of!));
    if (a.of !== undefined && !over) return no('Nothing.', `“${a.of}” is not in the picture.`);
    const where = over ? { ...(over.on === undefined ? { at: over.at ?? ('centre' as const) } : { on: over.on }), ...(over.spot === undefined ? {} : { spot: over.spot }), level: over.level, size: 'large' as const } : { at: r.at ?? ('centre' as const), level: 'middle' as const, size: 'full' as const };
    return {
      beats: [{ do: 'show', picture: hit.name, ...where, depth: 'behind', enter: over ? 'grow' : 'brighten', lasts: 'shot', look: 'shine', start: r.start }],
      result: 'understood', does: `“${hit.name}” shines ${over ? `behind “${over.picture}”` : 'behind everybody'} and becomes stronger.`,
    };
  }

  function camera(a: Extract<Ask, { do: 'camera' }>, r: Request, b: Building): Made {
    if (a.move === 'shake') return { beats: [{ do: 'shake', start: r.start }], result: 'understood', does: 'The picture shakes for a moment.' };
    if (a.move === 'follow') return no('Nothing.', LATER);
    if (a.move === 'tilt') return no('Nothing.', 'The camera of a plan can zoom and pan, not tilt or turn.');
    if (a.move === 'none') {
      b.still = true;
      return { beats: [], result: 'understood', does: 'The camera does not move.' };
    }
    const slow = r.speed === 'slow' && (a.move === 'zoomIn' || a.move === 'zoomOut');
    b.shot.move = slow ? (a.move === 'zoomIn' ? 'gentleZoomIn' : 'gentleZoomOut') : a.move;
    const on = a.on === undefined ? undefined : [...b.people.keys()].find((p) => planKey(p) === planKey(a.on!));
    if (on !== undefined && !b.close) b.shot.focus = on;
    const does = { zoomIn: 'zooms in', zoomOut: 'zooms out', panLeft: 'moves to the left', panRight: 'moves to the right' }[a.move as 'zoomIn'];
    return { beats: [], result: 'understood', does: `The camera ${does}${slow ? ' slowly' : ''}${on === undefined ? '' : ` at ${on}`}, during the whole shot.` };
  }

  function thing(name: string, step: Extract<Ask, { do: 'thing' }>['step'], r: Request, b: Building, note?: string): Made {
    // A thing with states has one picture for each: "door-closed", "door-open".
    const all = offer.pictures.filter((p) => p.role === 'thing' && (planKey(p.name) === planKey(name) || hasWords(p.name, name)));
    const exact = findNamed(offer.pictures.filter((p) => p.role === 'thing'), name);
    const open = all.find((p) => /\bopen(ed)?\b/.test(words(p.name).join(' ')));
    const shut = all.find((p) => /\b(closed|shut)\b/.test(words(p.name).join(' ')));
    const state = step === 'open' ? open : step === 'close' ? shut : undefined;
    const p = state ?? (exact.ok ? exact.value : (shut ?? all[0]));
    if (!p) return no('Nothing.', `The project has no picture “${name}”.`);
    if (p.problem) return no('Nothing.', p.problem);
    if (step === 'hide') return no('Nothing.', `A picture stays until the shot ends. Start a new shot, for example “Cut to …”, to be without “${p.name}”.`);
    if (step === 'travel') return no('Nothing.', `A picture cannot go from one place to another yet. It can float, sway, turn, pulse or flicker.`);
    if (step === 'close' && !shut) return no('Nothing.', `Add a picture named “${name}-closed”.`);
    if (step === 'open' && !open && (shut || /door|window|gate|box|chest|book/.test(planKey(name)))) return no('Nothing.', `Add a picture named “${name}-open”.`);

    const moves: Partial<Record<typeof step, PictureMove>> = { float: 'float', sway: 'sway', turn: 'turn', pulse: 'pulse', flicker: 'flicker' };
    const move = moves[step];
    const there = b.shot.beats.findIndex((x) => x.do === 'show' && planKey(x.picture) === planKey(p.name));
    if (there >= 0 && (move || step === 'brighten' || step === 'grow')) {
      const was = b.shot.beats[there] as Extract<Beat, { do: 'show' }>;
      if (!move) return no('Nothing.', `“${p.name}” is in the picture already. Say it when the picture comes in: “${p.name} ${step === 'grow' ? 'grows' : 'lights up'}”.`);
      const next = [...(was.moves ?? []), move];
      if (was.moves?.includes(move)) return { beats: [], result: 'understood', does: `“${p.name}” does this already.` };
      if (next.length > PLAN_LIMITS.moves || (next.includes('sway') && next.includes('turn'))) return no('Nothing.', `“${p.name}” has two movements already, or they do not go together.`);
      was.moves = next;
      // What floats does not stand on the floor.
      if (move === 'float' && was.on === undefined) was.level = 'middle';
      return { beats: [], result: 'changed', does: `“${p.name}”: ${next.join(' and ')}.`, why: 'It moves from the moment it appears.' };
    }
    if (there >= 0) return { beats: [], result: 'understood', does: `“${p.name}” is in the picture.` };

    const on = r.above === undefined ? undefined : [...b.people.keys()].find((x) => planKey(x) === planKey(r.above!));
    const lit = isLight(p.name);
    const nearAt = r.near === undefined ? undefined : b.close && planKey(b.close.who) === planKey(r.near) ? b.close.at : b.people.get([...b.people.keys()].find((x) => planKey(x) === planKey(r.near!)) ?? '');
    const beside = nearAt !== undefined && !isOff(nearAt);
    const big = !beside && r.size === undefined && on === undefined && (/\b(dust|fog|rain|snow|smoke|sky)\b/.test(words(p.name).join(' ')) || lit);
    // The open door is where the closed one is.
    const standing = [...b.people.values()].flatMap((x) => (x === 'offLeft' || x === 'offRight' ? [] : [POSITION_X[x]]));
    const middle = standing.length < 2 || !r.between ? undefined : (Math.min(...standing) + Math.max(...standing)) / 2;
    const between = middle === undefined ? undefined : middle < (POSITION_X.centreLeft + 0.5) / 2 ? 'centreLeft' as const : middle > (POSITION_X.centreRight + 0.5) / 2 ? 'centreRight' as const : 'centre' as const;
    const at = r.at ?? (beside ? nearAt : between ?? b.things.get(name) ?? 'centre');
    b.things.set(name, at);
    const beat: Beat = {
      do: 'show', picture: p.name, ...(on === undefined ? { at } : { on }), ...(on !== undefined || beside ? {} : r.spot !== undefined ? { spot: r.spot } : r.at === undefined && middle !== undefined ? { spot: { x: Math.round(middle * 1000) / 1000 } } : {}),
      level: on !== undefined || step === 'float' || big || lit ? 'middle' : 'floor', size: big || (lit && b.close) ? 'full' : r.size ?? (lit ? 'large' : 'medium'), depth: big && !lit ? 'front' : 'behind',
      // An aura is a colour behind somebody; as light it would only make the place pale.
      ...(lit && !/\baura\b/.test(words(p.name).join(' ')) ? { look: 'shine' as const } : {}),
      enter: step === 'grow' || (step === 'open' && state === undefined) ? 'grow' : step === 'brighten' ? 'brighten' : step === 'fall' ? 'drop' : state ? 'cut' : 'fade',
      lasts: 'shot', ...(move ? { moves: [move] } : {}), start: r.start,
    };
    const result = note === undefined ? 'understood' : 'changed';
    // "Torches burn": more than one, so one at each side.
    const last = words(name).at(-1)!;
    const many = step !== 'open' && step !== 'close' && beat.at === 'centre' && r.at === undefined && !big && !beside && words(r.text).some((w) => w !== last && (w === `${last}s` || w === `${last}es`));
    // Not behind somebody, if there is another place.
    const sides = (['left', 'right', 'centreRight', 'centreLeft'] as const).toSorted((x, y) => Number([...b.people.values()].includes(x)) - Number([...b.people.values()].includes(y)));
    const beats: Beat[] = many ? [{ ...beat, at: sides[0] }, { ...beat, at: sides[1], start: 'with' }] : [beat];
    // A flame lights the wall behind it, and "a blue portal" throws blue light, if the project has such pictures.
    const lights = lit || beat.size === 'full' ? [] : offer.pictures.filter((x) => x.role === 'thing' && !x.problem && isLight(x.name) && !/\baura\b/.test(words(x.name).join(' ')));
    const glow = burns(p.name)
      ? lights.find((x) => ['glow', 'light'].includes(planKey(x.name)))
      : lights.find((x) => words(x.name).some((w) => COLOURS.has(w) && words(r.text).includes(w)));
    if (glow) for (const x of [...beats] as Show[]) beats.push({
      do: 'show', picture: glow.name, ...(x.on === undefined ? { at: x.at! } : { on: x.on }), ...(x.spot === undefined ? {} : { spot: x.spot }), level: x.level, size: 'large', depth: 'behind', look: 'shine',
      enter: x.enter === 'grow' ? 'grow' : x.enter === 'cut' ? 'cut' : 'fade', lasts: 'shot', moves: [burns(p.name) ? 'flicker' : 'pulse'], start: 'with',
    });
    return { beats, result, does: `“${p.name}” appears${many ? ' in two places' : on === undefined ? (beside ? ` behind ${r.near}` : '') : ` above ${on}`}${move ? `; movement: ${move}` : ''}.`, ...(note === undefined ? {} : { why: note }) };
  }

  function line(who: string, text: string, r: Request, b: Building): Made {
    const p = offer.people.find((x) => planKey(x.name) === planKey(who));
    const name = p?.name ?? who;
    if (text.length > PLAN_LIMITS.lineChars) return no('Nothing.', `A line has at most ${PLAN_LIMITS.lineChars} characters. Make two lines of it.`);
    if (!used.has(name)) used.set(name, b.people.has(name) ? 'full' : 'voice');
    const face = r.mood !== undefined && p && b.people.has(name) ? feel(b.close?.who === name ? b.close.drawing : p, r.mood, r, b) : null;
    const beats: Beat[] = [...(face?.beats ?? []), { do: 'say', who: name, line: text, start: face && face.beats.length > 0 ? 'with' : r.start }];
    return { beats, result: face && face.result !== 'understood' ? 'changed' : 'understood', does: `${name} says “${text}”.`, ...(face?.why === undefined ? {} : { why: face.why }) };
  }

  function feel(p: PersonOffer, mood: string, r: Request, b: Building): Made {
    const wanted = MOOD_FILES[mood] ?? [mood];
    const face = p.can.includes('feel') && !b.posed.has(p.name) ? pick(p.faces, wanted) : undefined;
    if (face) return { beats: [{ do: 'feel', who: p.name, name: face.name, start: r.start }], result: 'understood', does: `${p.name} looks ${mood} (“${face.name}”).` };
    const pose = p.can.includes('pose') ? pick(p.poses, wanted) : undefined;
    if (pose) {
      b.posed.set(p.name, pose.name);
      return { beats: [{ do: 'pose', who: p.name, name: pose.name, start: r.start }], result: 'understood', does: `${p.name} shows the pose “${pose.name}”.` };
    }
    return no('Nothing.', `${p.closeOf ?? p.name} has no ${p.closeOf === undefined ? '' : 'close-up '}picture for “${mood}”. Add one named “${words(p.name).join('-')}-${wanted[0]}”.`);
  }

  function person(a: Extract<Ask, { do: 'person' }>, r: Request, b: Building): Made {
    const p = offer.people.find((x) => planKey(x.name) === planKey(a.who));
    if (!p) return no('Nothing.', `The project has no character “${a.who}”.`);
    if (p.voiceOnly) return no('Nothing.', `${p.name} is only a voice.`);
    if (p.blocked) return no('Nothing.', `${p.name} cannot be shown: ${p.blocked}`);
    if (!b.people.has(p.name)) return no('Nothing.', 'There are too many people in this scene.');
    if (b.close && planKey(b.close.who) === planKey(p.name)) {
      if (a.step.kind === 'feel') return feel(b.close.drawing, a.step.mood, r, b);
      if (a.step.kind === 'pose') {
        const hit = closePose(b.close, a.step.pose)!;
        return { beats: [{ do: 'pose', who: b.close.drawing.name, name: hit.name, start: r.start }], result: 'understood', does: `${p.name} shows the pose “${hit.name}”.` };
      }
    }
    const main = act(p, a.step, a.target, r, b);
    // "Neri offers a crystal": the pose may have it in its hands or not; the app cannot see that.
    const held = a.step.kind === 'pose' && a.target !== undefined && !offer.people.some((x) => x.name === a.target) && !b.things.has(a.target);
    if (held && main.result !== 'notPossible') Object.assign(main, { result: 'changed', why: `“${a.target}” is only seen if the pose has it. To add it, write “${a.target} appears”.` });
    // "Looks around nervously": a mood beside the action. "Is surprised" with a picture of it is one thing.
    const shown = main.beats.find((x) => x.do === 'pose');
    if (r.mood !== undefined && shown && (MOOD_FILES[r.mood] ?? []).some((w) => hasWords(shown.name, w))) return main;
    if (r.mood === undefined || a.step.kind === 'feel' || main.result === 'notPossible') return main;
    const face = b.posed.has(p.name) || main.beats.some((x) => x.do === 'walkTo') ? null : feel(p, r.mood, r, b);
    if (face && face.beats[0]?.do === 'feel') return { ...main, beats: [...main.beats, { ...face.beats[0], start: 'with' } as Beat] };
    return { ...main, result: 'changed', why: [main.why, `The mood “${r.mood}” is not shown.`].filter((x) => x !== undefined).join(' ') };
  }

  function act(p: PersonOffer, step: PersonStep, target: string | undefined, r: Request, b: Building): Made {
    const at = b.people.get(p.name)!;
    const speed = r.speed ?? 'normal';
    const free = (x: Position) => ![...b.people].some(([n, y]) => n !== p.name && y === x);
    const go = (to: Position, does: string, note?: string): Made => {
      const walks = p.can.includes('walkTo');
      const why = [note, walks ? undefined : `${p.name} slides, because there are no two pictures with “walk” in the file name.`].filter((x) => x !== undefined).join(' ');
      b.people.set(p.name, to);
      b.posed.delete(p.name);
      return { beats: [{ do: walks ? 'walkTo' : 'slideTo', who: p.name, to, speed: step.kind === 'move' && step.how === 'run' ? 'fast' : speed, start: r.start }], result: why === '' ? 'understood' : 'changed', does, ...(why === '' ? {} : { why }) };
    };
    const pose = (wanted: readonly string[]): Made => {
      const hit = p.can.includes('pose') ? pick(p.poses, wanted) : undefined;
      if (hit && b.posed.get(p.name) === hit.name) return { beats: [], result: 'understood', does: `${p.name} shows the pose “${hit.name}” already.` };
      if (hit) {
        b.posed.set(p.name, hit.name);
        return { beats: [{ do: 'pose', who: p.name, name: hit.name, start: r.start }], result: 'understood', does: `${p.name} shows the pose “${hit.name}”.` };
      }
      return no('Nothing.', `${p.name} has no picture for this. Add a pose named “${words(p.name).join('-')}-${wanted[0]}”.`);
    };

    /** Whoever fell and now sits or lies has just hit the floor: a puff, if there is a series of it. */
    const landed = (was: string | undefined, m: Made): Made => {
      const now = m.beats.find((x) => x.do === 'pose');
      const puff = offer.pictures.find((x) => x.role === 'thing' && !x.problem && x.assetIds.length > 1 && /\b(puff|poof|dust|smoke)\b/.test(words(x.name).join(' ')));
      if (!now || !puff || was === undefined || at === 'offLeft' || at === 'offRight' || !/\bfall/.test(words(was).join(' ')) || !/\b(sit|lie|lying|down|ground|floor)\b/.test(words(now.name).join(' '))) return m;
      return { ...m, beats: [...m.beats, { do: 'show', picture: puff.name, at, level: 'floor', size: 'medium', depth: 'front', enter: 'cut', lasts: 'once', start: 'with' }] };
    };
    if (step.kind === 'feel') return feel(p, step.mood, r, b);
    if (step.kind === 'pose') return isOff(at) ? no('Nothing.', `${p.name} is not in the picture yet.`) : landed(b.posed.get(p.name), pose(step.pose));
    if (step.kind === 'move') {
      if (step.how === 'leave') {
        const to: Position = r.at === 'left' || (r.at === undefined && (at === 'left' || at === 'centreLeft')) ? 'offLeft' : 'offRight';
        return go(to, `${p.name} leaves on the ${to === 'offLeft' ? 'left' : 'right'}.`);
      }
      const other = target === undefined ? undefined : b.people.get(target);
      const thingAt = target === undefined || other !== undefined ? undefined : (b.things.get(target) ?? 'centre');
      const goal: ShowPosition | undefined = other ?? thingAt ?? r.at;
      if (step.how === 'enter' && !isOff(at) && goal === undefined) {
        // "Opens the door and walks inside": the person goes out of the picture.
        return go('offRight', `${p.name} goes in and leaves the picture.`, 'There is no picture of the inside. For the next room, write “Cut to …”.');
      }
      const near = goal !== undefined && !isOff(goal) ? (other === undefined && goal !== 'centre' ? [goal as Position] : []).concat(NEXT_TO[goal] ?? []) : [...LINE_UP[2]!, ...SPOTS].sort((x, y) => (isOff(at) ? 0 : Number(SPOTS.indexOf(y) > SPOTS.indexOf(at)) - Number(SPOTS.indexOf(x) > SPOTS.indexOf(at))));
      const first = isOff(at) && goal === undefined ? (at === 'offLeft' ? (['centreLeft', 'left', 'centreRight', 'right'] as const) : (['centreRight', 'right', 'centreLeft', 'left'] as const)) : near;
      const to = first.find((x) => x !== at && free(x));
      if (to === undefined) return no('Nothing.', 'There is no free position.');
      const verb = step.how === 'run' ? 'runs' : step.how === 'enter' || isOff(at) ? 'comes in' : 'goes';
      return go(to, `${p.name} ${verb}${target === undefined ? '' : ` to ${target}`}.`, goal === undefined && !isOff(at) ? 'The prompt does not say where to.' : undefined);
    }

    switch (step.act) {
      case 'wave':
      case 'point':
        if (p.can.includes(step.act) && !b.posed.has(p.name)) return { beats: [{ do: step.act, who: p.name, start: r.start }], result: 'understood', does: `${p.name} ${step.act}s.` };
        return pose([step.act, step.act === 'wave' ? 'waving' : 'pointing']);
      case 'blink':
        return p.can.includes('blink') && !b.posed.has(p.name) ? { beats: [{ do: 'blink', who: p.name, start: r.start }], result: 'understood', does: `${p.name} blinks.` } : no('Nothing.', `${p.name} has no picture with closed eyes.`);
      case 'say': {
        const talk = pose(['talk', 'talking', 'speak']);
        const words = 'Write the words in quotation marks to hear them.';
        return talk.result === 'notPossible' ? no('Nothing.', words) : { ...talk, result: 'changed', why: words };
      }
      case 'stop':
        if (r.at !== undefined && r.at !== 'centre' && r.at !== at) {
          // "Walks in and stops at the left": the same walk, with its end.
          const last = b.shot.beats.findLast((x) => (x.do === 'walkTo' || x.do === 'slideTo') && x.who === p.name) as Extract<Beat, { do: 'walkTo' | 'slideTo' }> | undefined;
          if (last && free(r.at)) {
            last.to = r.at;
            b.people.set(p.name, r.at);
            return { beats: [], result: 'understood', does: `${p.name} stops there.` };
          }
        }
        return { beats: [], result: 'understood', does: `${p.name} stops. A person who has arrived stands still.` };
      case 'stand':
      case 'appear': {
        const to = r.at === undefined || r.at === 'centre' ? (isOff(at) ? SPOTS.find(free) : at) : r.at;
        if (to === at) return { beats: [], result: 'understood', does: `${p.name} stands there.` };
        if (to === undefined || !free(to)) return no('Nothing.', 'Somebody else stands there.');
        b.people.set(p.name, to);
        return { beats: [{ do: 'stand', who: p.name, at: to, start: r.start }], result: 'understood', does: `${p.name} ${step.act === 'appear' ? 'appears' : 'stands there'}.` };
      }
      case 'open':
      case 'close': {
        const what = target ?? 'door';
        const made = thing(what, step.act, r, b);
        return made.result === 'notPossible' ? made : { ...made, does: `“${what}” is ${step.act === 'open' ? 'open' : 'closed'} now.` };
      }
    }
  }

  const people = (list: readonly PlanShot[]): Plan['people'] => {
    const seen = new Set<string>();
    const drawingOf = (n: string) => offer.people.find((p) => p.name === n)?.closeOf;
    for (const s of list) for (const b of s.beats) if ('who' in b) {
      seen.add(b.who);
      const of = drawingOf(b.who);
      if (of !== undefined) seen.add(of);
    }
    return [...used].filter(([n]) => seen.has(n)).map(([name, size]) => drawingOf(name) !== undefined ? { name, size: 'bust' as const, drawingOf: drawingOf(name)! } : ({ name, size: list.some((s) => s.beats.some((b) => 'who' in b && b.who === name && b.do !== 'say')) ? (small.has(name) ? 'child' : 'full') : size }));
  };
  const usable = shots.filter((s) => s.beats.length > 0 || s.place !== '');
  if (usable.length === 0 || place === undefined) {
    if (place === undefined && usable.length > 0) report.push({ result: 'notPossible', text: '', does: 'Nothing.', why: 'The project has no picture of a place. Import a background, or choose “Background” for one of your pictures.' });
    for (const l of report) if (place === undefined && l.result !== 'notPossible') Object.assign(l, { result: 'notPossible', does: 'Nothing.', why: 'There is no place to show it in.' });
    return { plan: null, report, names: reading.names };
  }

  // The last word is the check's: what it refuses is taken out, and said. Each round removes something, so it ends.
  const plan: Plan = { planVersion: 1, title: 'From a prompt', people: [], shots: shots.slice(0, PLAN_LIMITS.shots) };
  if (shots.length > PLAN_LIMITS.shots) for (const l of beatLines.slice(PLAN_LIMITS.shots).flat()) Object.assign(l, { result: 'notPossible', does: 'Nothing.', why: `A plan has at most ${PLAN_LIMITS.shots} shots.` });
  for (;;) {
    plan.people = people(plan.shots);
    const r = checkPlan(plan);
    const problems = r.ok ? checkAgainst(plan, offer) : r.problems;
    if (problems.length === 0) break;
    const p = problems.find((x) => x.shot !== undefined && x.action !== undefined) ?? problems.find((x) => x.shot !== undefined);
    if (!p) return { plan: null, report: [...report, ...problems.map((x): ReportLine => ({ result: 'notPossible', text: '', does: 'Nothing.', why: x.message }))], names: reading.names };
    const shot = plan.shots[p.shot! - 1]!;
    if (p.action === undefined) {
      if (shot.framing !== 'close') return { plan: null, report: [...report, { result: 'notPossible', text: '', does: 'Nothing.', why: p.message }], names: reading.names };
      shot.framing = 'medium';
      report.push({ result: 'changed', text: '', does: `Shot ${p.shot} is a medium shot.`, why: p.message, shot: p.shot! });
      continue;
    }
    const all = new Map(problems.filter((x) => x.shot === p.shot && x.action !== undefined).map((x) => [x.action!, x.message]));
    // One fault can cause the next in the same shot, so only the first goes when the actions depend on each other.
    const alone = r.ok ? [...all].sort((x, y) => y[0] - x[0]) : [[p.action, p.message] as [number, string]];
    for (const [action, message] of alone) {
      shot.beats.splice(action - 1, 1);
      const [gone] = beatLines[p.shot! - 1]!.splice(action - 1, 1);
      if (!gone || gone.text === '') continue;
      Object.assign(gone, { result: 'notPossible', does: 'Nothing.', why: message });
      delete gone.shot;
    }
  }
  return { plan, report, names: reading.names };
}
