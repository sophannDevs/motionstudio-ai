// From a story plan to an ordinary animation (STORY-07, DEV-281; BUILD_FROM_PLAN_PLAN, "How the builder works"). Fixed
// rules, no model: the same plan, project and recordings give the same layers, clips and keys, apart from IDs. The
// result has nothing special in it, so every part can be changed by hand in the Editor afterwards.
//
// Two steps: `schedule` (plan/schedule.ts) says when everything happens, in whole frames; `layOutPlan` here says where,
// as layers and keys. `buildPlan` writes that into the project as one recipe, so it is one undo step.
import type { Draft } from 'immer';
import { mouthChanges, voiceLevels, type SoundPeaks } from '../audio';
import { apply, characterContent, clampProp, easeFraction, type Ease, type EvalContext, type TextContent } from '../evaluator';
import {
  checkAgainst, entrySide, findNamed, isLight, isOff, planKey, positionX, problemText, PLAN_STYLES, PLAN_TIMES, projectOffer, schedule, shownFrames,
  type Beat, type PersonOffer, type PictureMove, type PictureRole, type Plan, type PlanPerson, type PlanStyle, type Position, type ShowPosition, type TimedShot,
} from '../plan';
import type { Asset, DialogueLine, Layer, ProjectDocument } from '../schema';
import { frameToTick, tickToFrame } from '../time';
import { AUDIO_TRACK_NAMES, type AudioClip, type AudioTrack, type AudioTrackKind } from './audio';
import { swapPath } from './characters';
import { applyGesture, armParts, suggestArm, suggestForearm, type Gesture } from './gestures';
import { CAPTION_COLORS, CAPTIONS_GROUP, STAGE_RULES, captionText, mouthSets } from './production';

type Recipe = (d: Draft<ProjectDocument>) => void;
type Character = ProjectDocument['entities']['characters'][string];
type Clip = ProjectDocument['entities']['clips'][string];
type Show = Extract<Beat, { do: 'show' }>;
/** A box as fractions of a picture's size. */
export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** What the first scene's description says when the scenes came from a plan, so its lines are not taken for a script. */
export const PLAN_MARK = 'Made from a story plan';
export const SCENE_GROUP = 'Scene';
export const SHAKE_GROUP = 'Shake';

/** Sizes and strengths [A]. Fractions are of the canvas unless it says otherwise. */
export const PLAN_LOOK = {
  /** The line people and things stand on. Captions raise it (floorOf), but never above the second one. */
  floor: 0.88,
  highestFloor: 0.76,
  person: { full: 0.66, child: 0.47, bust: 0.98 },
  /** A large drawing from head to waist: its lower edge is this far down, outside the picture. */
  bustFloor: 1.08,
  /** At most this wide, so that a lying or spread drawing does not fill the picture. */
  personWidth: 0.5,
  show: { small: 0.18, medium: 0.36, large: 0.62 },
  showWidth: 0.9,
  middle: 0.5,
  top: 0.22,
  edge: 0.02,
  /** A thing on the floor goes at most this far to the side, to stand beside somebody and not half behind them. */
  aside: 0.1,
  /** How much closer each framing is. */
  framing: { wide: 1, medium: 1.35, close: 2.1 },
  zoom: 1.12,
  gentleZoom: 1.07,
  pan: 1.15,
  /** Of a person's height, from the feet: the face, unless the character has a part for it, and the middle. */
  face: 0.8,
  body: 0.6,
  /** What a framing looks at comes here on the canvas. */
  lookAt: { x: 0.5, y: 0.45 },
  float: 0.05,
  sway: 12,
  pulse: 0.1,
  flicker: 0.25,
  grow: 0.15,
  flash: 0.85,
  flashSeconds: 0.3,
  shake: 0.0075,
  shakeScale: 1.02,
  fadeSeconds: 0.4,
  leaveSeconds: 0.3,
  /** Of the person's own height: a step. */
  step: 0.02,
  stepSeconds: 0.27,
  /** A light on the floor shines from this far above it, about the middle of a flame. */
  lightAbove: 0.12,
  /** A thing above a head stays `gap` above it. Where there is no room it goes at most `over` into it. It is at least this high and at most this wide, also compared with the height of the person: a small person has a small portal. */
  aboveHead: { gap: 0.02, over: 0.03, least: 0.12, width: 0.45, person: 1.13 },
  /** Characters a caption row; the words stand in the lower part of the soft shade, which begins this many text sizes above them. */
  rowChars: { wide: 60, tall: 24 },
  shadeAbove: 1.6,
  captionFade: 0.13,
  /** Words above a speaker: characters a row, this far above the head, and the smallest letters, of the size of a caption [A]. */
  wordsRow: 24,
  wordsGap: 0.015,
  wordsLeast: 0.6,
  /** The soft patch behind them, compared with the box of the words. */
  patch: { width: 1.35, height: 1.6 },
  /** A name in the picture: the height of its letters. */
  label: 0.08,
  musicDb: -16,
  /** Quieter than speech, louder than music. */
  effectDb: -10,
  /** All loops together, and the finished project file: the app refuses to save more than 10 MB. */
  loopSeconds: 20 * 60,
  projectBytes: 8 * 1024 * 1024,
} as const;

/** The time of one whole swing, in seconds. */
const SWING: Readonly<Record<Exclude<PictureMove, 'turn'>, number>> = { float: 2, sway: 2.4, pulse: 1.6, flicker: 0.4 };

export interface PlanChoices {
  /** What moves and cuts how (PLAN_STYLES). */
  style: PlanStyle;
  captions: boolean;
  /** The narrator's words, in a style whose words stand above people. */
  narratorWords: boolean;
  captionColor: keyof typeof CAPTION_COLORS;
  mouths: boolean;
  breathe: boolean;
}
export const PLAN_CHOICES: PlanChoices = { style: 'soft', captions: true, narratorWords: false, captionColor: 'white', mouths: true, breathe: true };

export interface PlanInput extends PlanChoices {
  plan: Plan;
  said: Readonly<Record<string, PictureRole>>;
  /** Where each picture has something to see. Left out: the whole picture. */
  visible: ReadonlyMap<string, Box>;
  sounds: ReadonlyMap<string, SoundPeaks>;
  /** Plain pictures the app made, for fades and flashes. */
  made: { black?: Asset; white?: Asset; shade?: Asset; patch?: Asset };
  measure: (text: TextContent) => { width: number; height: number };
  context: EvalContext;
}

/**
 * The plain pictures a plan needs: for fades, for flashes, and for the soft shade behind the captions. Words above
 * people have a soft patch, and the shade too: which words must go to the bottom is known only when the voices are.
 */
export function plainPictures(plan: Plan, choices: Pick<PlanChoices, 'captions' | 'style'>): { black: boolean; white: boolean; shade: boolean; patch: boolean } {
  const does = (what: Beat['do']) => plan.shots.some((s) => s.beats.some((b) => b.do === what));
  return { black: plan.shots.some((s) => s.transition === 'fade'), white: does('flash'), shade: choices.captions && does('say'), patch: choices.captions && does('say') && PLAN_STYLES[choices.style].words === 'above' };
}

// ---------- keys ----------

interface Key {
  frame: number;
  value: number | string;
  ease: Ease;
}
/** The keys of one property. One key a frame; a later one takes its place. Values stay until the next key. */
class Track {
  private readonly keys = new Map<number, Key>();
  set(frame: number, value: number | string, ease: Ease = 'hold'): this {
    this.keys.set(frame, { frame, value, ease });
    return this;
  }
  /** From the key at `from`, or `start`, to `value` at `to`. */
  go(from: number, start: number, to: number, value: number, ease: Ease = 'inOut'): this {
    if (to <= from) return this.set(from, value);
    return this.set(from, start, ease).set(to, value);
  }
  has(frame: number): boolean {
    return this.keys.has(frame);
  }
  /** The value at a frame, as the film shows it. */
  number(frame: number): number | undefined {
    const all = this.list();
    const next = all.findIndex((k) => k.frame > frame);
    const a = all[next < 0 ? all.length - 1 : Math.max(0, next - 1)];
    if (!a || typeof a.value !== 'number') return undefined;
    const b = next > 0 ? all[next]! : undefined;
    if (!b || typeof b.value !== 'number' || a.ease === 'hold') return a.value;
    return a.value + (b.value - a.value) * easeFraction(a.ease, (frame - a.frame) / (b.frame - a.frame));
  }
  /** The held name at a frame, such as a drawing. */
  name(frame: number): string | undefined {
    const v = this.list().findLast((k) => k.frame <= frame)?.value;
    return typeof v === 'string' ? v : undefined;
  }
  list(): Key[] {
    const all = [...this.keys.values()].sort((a, b) => a.frame - b.frame);
    // A held key that repeats the value before it says nothing.
    return all.filter((k, i) => i === 0 || !(all[i - 1]!.ease === 'hold' && all[i - 1]!.value === k.value && k.ease === 'hold'));
  }
}
type Tracks = Map<string, Track>;
const track = (t: Tracks, path: string): Track => {
  const has = t.get(path);
  if (has) return has;
  const made = new Track();
  t.set(path, made);
  return made;
};

interface Made {
  name: string;
  kind: Layer['kind'];
  base: Layer['base'];
  tracks: Tracks;
  clips: { from: number; to: number; assetId?: string }[];
  children?: Made[];
  extra?: Partial<Pick<Layer, 'assetId' | 'characterId' | 'text' | 'blendMode'>>;
  /** For the gestures, which are written by their own command afterwards. */
  tag?: string;
}

// ---------- shapes ----------

export interface PersonShape {
  width: number;
  height: number;
  /** Where the normal picture has something to see. */
  box: Box;
  /** The middle of the face, when the character has a part for it. */
  face?: { x: number; y: number };
}

/** The size of a character and what can be seen of it at rest. */
export function personShape(doc: ProjectDocument, c: Character, visible: PlanInput['visible'], context: EvalContext): PersonShape {
  const content = characterContent(doc, c.id, context);
  if (!content || content.kind === 'text') return { width: 200, height: 200, box: { x: 0, y: 0, width: 1, height: 1 } };
  const seen = (assetId: string | null): Box => (assetId === null ? undefined : visible.get(assetId)) ?? { x: 0, y: 0, width: 1, height: 1 };
  if (content.kind !== 'rig') return { width: content.width, height: content.height, box: seen(content.assetId) };
  const spots: { x: number; y: number }[] = [];
  let face: PersonShape['face'];
  for (const part of content.parts) {
    if (part.content.kind === 'text') continue;
    const { width: w, height: h } = part.content;
    const b = seen(part.content.assetId);
    for (const [fx, fy] of [[b.x, b.y], [b.x + b.width, b.y], [b.x, b.y + b.height], [b.x + b.width, b.y + b.height]] as const) spots.push(apply(part.matrix, fx * w, fy * h));
    const slot = c.rig?.swapSets[c.rig.parts[part.partId]?.swapSetId ?? '']?.slot;
    if (slot === 'expression' || (slot === 'mouth' && !face)) {
      const p = apply(part.matrix, (b.x + b.width / 2) * w, (b.y + b.height / 2) * h);
      face = { x: p.x / content.width, y: p.y / content.height };
    }
  }
  if (spots.length === 0) return { width: content.width, height: content.height, box: { x: 0, y: 0, width: 1, height: 1 } };
  const x0 = Math.min(...spots.map((p) => p.x)) / content.width;
  const y0 = Math.min(...spots.map((p) => p.y)) / content.height;
  const x1 = Math.max(...spots.map((p) => p.x)) / content.width;
  const y1 = Math.max(...spots.map((p) => p.y)) / content.height;
  return { width: content.width, height: content.height, box: { x: x0, y: y0, width: x1 - x0, height: y1 - y0 }, ...(face ? { face } : {}) };
}

// ---------- the layout ----------

export interface PlanLayout {
  root: Made[];
  audio: { kind: AudioTrackKind; name: string; gainDb?: number; clips: Omit<AudioClip, 'id' | 'audioTrackId'>[] }[];
  shots: TimedShot[];
  /** Start tick of each line, in the order of the plan. */
  lineStarts: number[];
  gestures: { tag: string; gesture: Omit<Gesture, 'layerId' | 'start'>; frame: number }[];
  warnings: string[];
  /** Every picture and sound the result uses. */
  assets: Set<string>;
  made: Asset[];
}
export type PlanBuild = { ok: false; reason: string } | { ok: true; layout: PlanLayout };

/** The project's lines in the order of the script. */
const linesInOrder = (doc: ProjectDocument): DialogueLine[] => Object.values(doc.entities.lines).sort((a, b) => a.index - b.index);

/** Where the caption's words begin, from the top. */
const captionTop = (text: TextContent, H: number, measure: PlanInput['measure']) => H * STAGE_RULES.captionBottom - measure(text).height;

/**
 * The line people and things stand on, in pixels: above the captions of the wide shots, also at the end of a zoom.
 * It is the same in every shot, so that nobody jumps. Nearer shots do not show the feet.
 */
function floorOf(plan: Plan, input: PlanInput, settings: ProjectDocument['settings'], atBottom: (line: number) => boolean): number {
  const H = settings.height;
  let floor = PLAN_LOOK.floor * H;
  if (!input.captions) return floor;
  const middle = PLAN_LOOK.lookAt.y * H;
  let line = -1;
  for (const shot of plan.shots) {
    const zoom = shot.move === 'zoomIn' || shot.move === 'zoomOut' ? PLAN_LOOK.zoom : shot.move === 'gentleZoomIn' || shot.move === 'gentleZoomOut' ? PLAN_LOOK.gentleZoom : shot.move === 'none' ? 1 : PLAN_LOOK.pan;
    for (const b of shot.beats) {
      if (b.do !== 'say') continue;
      line++;
      if (shot.framing !== 'wide' || !atBottom(line)) continue;
      const top = captionTop(captionText(b.line, CAPTION_COLORS[input.captionColor], settings, input.measure, PLAN_LOOK.rowChars), H, input.measure) - STAGE_RULES.clearance * H;
      floor = Math.min(floor, middle + (top - middle) / zoom);
    }
  }
  return Math.max(PLAN_LOOK.highestFloor * H, floor);
}

/** For each line of the plan, whether its speaker is in the picture then. */
function speakersSeen(plan: Plan): boolean[] {
  const owner = (who: string) => planKey(plan.people.find((p) => planKey(p.name) === planKey(who))?.drawingOf ?? who);
  const there = new Set<string>();
  return plan.shots.flatMap((shot, i) => {
    if (i > 0 && planKey(plan.shots[i - 1]!.place) !== planKey(shot.place)) there.clear();
    return shot.beats.flatMap((b) => {
      const to = b.do === 'stand' ? b.at : b.do === 'slideTo' || b.do === 'walkTo' ? b.to : undefined;
      if (to !== undefined && 'who' in b) {
        if (isOff(to)) there.delete(owner(b.who));
        else there.add(owner(b.who));
      }
      return b.do === 'say' ? [there.has(owner(b.who))] : [];
    });
  });
}

/** For each line of the plan, whether a thing is above the speaker's head in that shot. Light is no thing: words can stand on it. */
function headsTaken(plan: Plan): boolean[] {
  const owner = (who: string) => planKey(plan.people.find((p) => planKey(p.name) === planKey(who))?.drawingOf ?? who);
  return plan.shots.flatMap((shot) => {
    const taken = new Set(shot.beats.flatMap((b) => (b.do === 'show' && b.on !== undefined && b.look !== 'shine' && !isLight(b.picture) ? [owner(b.on)] : [])));
    return shot.beats.flatMap((b) => (b.do === 'say' ? [taken.has(owner(b.who))] : []));
  });
}

/** A line without a recording is shown about this long. */
const readingSeconds = (text: string) => Math.max(1.2, 0.6 + [...text].length / 14);

/**
 * Where everything goes and when, or why it cannot be built. The project must have the plan's scenes and lines
 * already; nothing is changed here. A line without a recording gets only its caption.
 */
export function layOutPlan(doc: ProjectDocument, input: PlanInput): PlanBuild {
  // Words that find no room above a head go to the bottom, and then the floor must make room for them. People stand
  // higher after that, so another line can lose its room; a few rounds settle it, because the floor has a highest place.
  const low = new Set<number>();
  for (let round = 1; ; round++) {
    const { build, fallen } = layOut(doc, input, low);
    if (fallen.length === 0 || round === 4) return build;
    for (const n of fallen) low.add(n);
  }
}

function layOut(doc: ProjectDocument, input: PlanInput, low: ReadonlySet<number>): { build: PlanBuild; fallen: readonly number[] } {
  const fallen: number[] = [];
  const no = (reason: string) => ({ build: { ok: false, reason } as PlanBuild, fallen });
  const { plan } = input;
  const look = PLAN_STYLES[input.style];
  const { width: W, height: H, fps } = doc.settings;
  const offer = projectOffer(doc, input.said);
  const problem = checkAgainst(plan, offer)[0];
  if (problem) return no(problemText(problem));

  const f = (seconds: number) => Math.max(1, Math.round(seconds * fps));
  const warnings: string[] = [];
  const warn = (text: string) => {
    if (!warnings.includes(text)) warnings.push(text);
  };
  const assets = new Set<string>();
  const pictureOf = (name: string, role: PictureRole) => {
    const hit = findNamed(offer.pictures.filter((p) => p.role === role), name);
    return hit.ok ? hit.value : null;
  };
  const sizeOf = (assetId: string) => doc.entities.assets[assetId]!.image!;

  // ---- lines ----
  const spoken = plan.shots.flatMap((s, shot) => s.beats.flatMap((b) => (b.do === 'say' ? [{ shot, text: b.line, who: b.who }] : [])));
  const lines = linesInOrder(doc);
  if (doc.order.scenes.length !== plan.shots.length || lines.length !== spoken.length || lines.some((l, i) => l.text !== spoken[i]!.text || l.sceneId !== doc.order.scenes[spoken[i]!.shot]))
    return no('The lines of the project are not the lines of this plan. Generate the animation again.');
  const voices = lines.map((l) => {
    const take = l.approvedTakeId !== undefined ? doc.entities.takes[l.approvedTakeId] : undefined;
    const asset = take && take.textSnapshot === l.text ? doc.entities.assets[take.audioAssetId] : undefined;
    return asset?.audio ? { assetId: asset.id, duration: asset.audio.duration } : null;
  });
  /** Which words are shown. Without a voice they are all there is, so they are shown in every style. */
  const narrated = spoken.map((l) => plan.people.find((p) => planKey(p.name) === planKey(l.who))?.size === 'voice');
  const above = look.words === 'above';
  const hasWords = spoken.map((_, n) => input.captions && (!above || !narrated[n] || input.narratorWords || voices[n] === null));
  // The words of a speaker stand above the head, unless nobody is there or a thing, such as a portal, has that place.
  const seen = speakersSeen(plan);
  const freeHead = headsTaken(plan).map((taken, n) => seen[n]! && !taken && !low.has(n));
  const aboveHead = (n: number) => above && hasWords[n]! && freeHead[n]!;

  const floor = floorOf(plan, input, doc.settings, (n) => hasWords[n]! && (!above || !freeHead[n]));

  // ---- people ----
  interface Actor {
    person: PlanPerson;
    offer: PersonOffer;
    character: Character;
    shape: PersonShape;
    /** The layer's scale. */
    k: number;
    /** The seen size on the canvas. */
    width: number;
    height: number;
    floor: number;
    tracks: Tracks;
    clips: { from: number; to: number }[];
    pops: number[];
  }
  const actors = new Map<string, Actor>();
  for (const person of plan.people) {
    if (person.size === 'voice') continue;
    const hit = findNamed(offer.people, person.name);
    if (!hit.ok) continue;
    const character = doc.entities.characters[hit.value.id]!;
    const shape = personShape(doc, character, input.visible, input.context);
    const seenW = Math.max(1, shape.box.width * shape.width);
    const seenH = Math.max(1, shape.box.height * shape.height);
    const widest = person.size === 'bust' ? 0.8 : PLAN_LOOK.personWidth;
    const k = clampProp('scaleX', Math.round(Math.min((PLAN_LOOK.person[person.size] * H) / seenH, (widest * W) / seenW) * 10000) / 10000);
    actors.set(planKey(person.name), {
      person, offer: hit.value, character, shape, k, width: seenW * k, height: seenH * k,
      floor: person.size === 'bust' ? PLAN_LOOK.bustFloor * H : floor,
      tracks: new Map(), clips: [], pops: [],
    });
  }
  const ownerOf = (who: string) => {
    const p = plan.people.find((x) => planKey(x.name) === planKey(who));
    return planKey(p?.drawingOf ?? who);
  };
  const halfOf = (who: string) => (actors.get(planKey(who))?.width ?? 0) / W / 2;

  // ---- how long and when ----
  const lineFrames = (n: number) => {
    const v = voices[n];
    if (!v) return f(readingSeconds(lines[n]!.text));
    const whole = tickToFrame(v.duration, fps);
    return Math.max(1, frameToTick(whole, fps) < v.duration ? whole + 1 : whole);
  };
  const silent = voices.filter((v) => v === null).length;
  if (silent > 0) warn(`${silent === 1 ? 'One line has' : `${silent} lines have`} no voice: only the words are shown.`);

  const shots = schedule(plan, { fps, style: input.style, aboveHead, lineFrames, halfWidth: halfOf, pictures: (name) => pictureOf(name, 'thing')?.assetIds.length ?? 1 });
  const total = shots[shots.length - 1]!.end;
  const lineStarts: number[] = [];
  for (const s of shots) for (const b of s.beats) if (b.line !== undefined) lineStarts[b.line] = frameToTick(b.from, fps);

  // ---- pictures that are shown ----
  interface Appearance {
    lane: string;
    name: string;
    assetIds: string[];
    from: number;
    to: number;
    depth: 'front' | 'behind';
    own: boolean;
    base: Layer['base'];
    shine: boolean;
    write: (t: Tracks) => void;
    /** Frames that each picture of a series stays. */
    step: number;
  }
  const appearances: Appearance[] = [];
  interface Standing { at: Position; from: number; to: number }
  /** Beside the people who would hide a part of it, if that is near; behind them if the plan says so. */
  const besidePeople = (x: number, half: number, at: ShowPosition, people: readonly Standing[]): number => {
    if (people.some((p) => p.at === at)) return x;
    const gap = PLAN_LOOK.edge * W;
    const free = (c: number) => people.every((p) => c + half <= p.from || c - half >= p.to);
    if (free(x)) return x;
    const places = people.flatMap((p) => [p.from - half - gap / 2, p.to + half + gap / 2]);
    return places.filter((c) => free(c) && Math.abs(c - x) <= PLAN_LOOK.aside * W && c - half >= gap && c + half <= W - gap).toSorted((a, b) => Math.abs(a - x) - Math.abs(b - x))[0] ?? x;
  };
  /** Wholly in the picture from side to side, if it is not wider than the picture. */
  const inPicture = (x: number, half: number): number => {
    const least = half + PLAN_LOOK.edge * W;
    return least > W / 2 ? W / 2 : Math.min(W - least, Math.max(least, x));
  };
  const appear = (b: Pick<Show, 'picture' | 'level' | 'size' | 'depth' | 'look' | 'moves' | 'spot'> & Partial<Pick<Show, 'enter' | 'leave'>>, from: number, to: number, at: ShowPosition | { x: number; head: number; tall: number }, own: boolean, people: readonly Standing[] = [], spots = new Map<ShowPosition, number>()) => {
    const p = pictureOf(b.picture, 'thing')!;
    const image = sizeOf(p.assetIds[0]!);
    // One shared box for a series, or it would jump from picture to picture.
    const boxes = p.assetIds.map((id) => input.visible.get(id) ?? { x: 0, y: 0, width: 1, height: 1 });
    const x0 = Math.min(...boxes.map((v) => v.x));
    const y0 = Math.min(...boxes.map((v) => v.y));
    const full = b.size === 'full';
    const box: Box = full ? { x: 0, y: 0, width: 1, height: 1 } : { x: x0, y: y0, width: Math.max(...boxes.map((v) => v.x + v.width)) - x0, height: Math.max(...boxes.map((v) => v.y + v.height)) - y0 };
    const seenW = Math.max(1, box.width * image.width);
    const seenH = Math.max(1, box.height * image.height);
    const above = typeof at === 'object';
    /** A light has its middle where the thing is that shines. */
    const lit = isLight(b.picture);
    const light = !full && lit;
    const room = above && !light ? Math.max(PLAN_LOOK.aboveHead.least * H, at.head + PLAN_LOOK.aboveHead.over * H - PLAN_LOOK.edge * H) : Infinity;
    const k = clampProp('scaleX', b.size === 'full' ? Math.max(W / image.width, H / image.height) : Math.min((PLAN_LOOK.show[b.size] * H) / seenH, room / seenH, (above && !light ? Math.min(PLAN_LOOK.aboveHead.width * W, PLAN_LOOK.aboveHead.person * at.tall) : PLAN_LOOK.showWidth * W) / seenW));
    const height = seenH * k;
    const spot = above || full ? undefined : b.spot;
    const stands = !full && !light && (above || b.level === 'floor' || spot?.y !== undefined);
    const half = (seenW * k) / 2;
    const wanted = above ? at.x : spot ? spot.x * W : (full && !lit) || at === 'centre' ? W / 2 : positionX(at, half / W) * W;
    let aside = wanted;
    if (!above && !full && !spot && !light && b.level === 'floor' && b.depth === 'behind') {
      // The open door stays where the closed one was, also when it is wider.
      aside = spots.get(at) ?? besidePeople(wanted, half, at, people);
      spots.set(at, aside);
    }
    // Light may go over the edge, and an exact place is the user's.
    const x = full || spot || light ? aside : inPicture(aside, half);
    const y = full
      ? H / 2
      : above
        ? light ? Math.max(0, at.head - PLAN_LOOK.lightAbove * H) : Math.max(at.head - PLAN_LOOK.aboveHead.gap * H, height + PLAN_LOOK.edge * H)
        : spot?.y !== undefined
          ? spot.y * H - (light ? PLAN_LOOK.lightAbove * H : 0)
        : b.level === 'floor'
          ? floor - (light ? PLAN_LOOK.lightAbove * H : 0)
          : b.level === 'middle'
            ? PLAN_LOOK.middle * H
            : Math.max(PLAN_LOOK.top * H, height / 2 + PLAN_LOOK.edge * H);
    const shine = b.look === 'shine';
    if (shine && !isLight(b.picture)) warn(`“${b.picture}” shines over what is behind it, so its dark parts cannot be seen.`);
    for (const id of p.assetIds) assets.add(id);
    appearances.push({
      lane: [p.assetIds.join(), b.depth, shine, stands, own].join('|'),
      name: p.name, assetIds: p.assetIds, from, to, depth: b.depth, own, shine,
      step: Math.max(1, Math.round(PLAN_TIMES.series * fps)),
      base: { x, y, scaleX: k, scaleY: k, anchorX: box.x + box.width / 2, anchorY: stands ? box.y + box.height : box.y + box.height / 2 },
      write: (t) => moveShown(t, b, { from, to, x, y, k, height }),
    });
  };

  function moveShown(t: Tracks, b: Partial<Pick<Show, 'enter' | 'leave' | 'moves'>>, a: { from: number; to: number; x: number; y: number; k: number; height: number }): void {
    const { from, to, k } = a;
    const tx = track(t, 'x').set(from, a.x);
    const ty = track(t, 'y').set(from, a.y);
    const sx = track(t, 'scaleX').set(from, k);
    const sy = track(t, 'scaleY').set(from, k);
    const turn = track(t, 'rotation').set(from, 0);
    const seen = track(t, 'opacity').set(from, 1);
    void tx;
    const both = (g: (s: Track) => void) => [sx, sy].forEach(g);
    /** From when nothing else changes the size, the height or the strength. */
    let sizeFree = from;
    let heightFree = from;
    let seenFree = from;
    const last = to - 1;
    const by = (seconds: number) => Math.min(last, from + f(seconds));
    switch (b.enter) {
      case 'pop': {
        let size = look.pop.from;
        look.pop.sizes.forEach((next, n) => {
          const [was, end] = [size, by(next.at)];
          both((s) => s.go(sizeFree, k * was, end, k * next.size, n === 0 ? 'out' : 'inOut'));
          [size, sizeFree] = [next.size, end];
        });
        if (look.pop.fade > 0) {
          seenFree = by(look.pop.fade);
          seen.go(from, 0, seenFree, 1);
        }
        break;
      }
      case 'fade':
        seenFree = by(PLAN_TIMES.enter.fade);
        seen.go(from, 0, seenFree, 1);
        break;
      case 'drop':
        heightFree = by(PLAN_TIMES.enter.drop);
        ty.go(from, a.y - 0.3 * H, heightFree, a.y, 'in');
        break;
      case 'grow':
        sizeFree = by(PLAN_TIMES.enter.grow);
        both((s) => s.go(from, k * PLAN_LOOK.grow, sizeFree, k, 'out'));
        seenFree = by(PLAN_TIMES.enter.grow / 2);
        seen.go(from, 0, seenFree, 1);
        break;
      case 'brighten':
        seenFree = by(2);
        seen.go(from, 0.15, seenFree, 1);
        break;
    }
    const leaves = b.leave === 'fade' ? Math.max(seenFree, last - f(PLAN_LOOK.leaveSeconds)) : last;
    /** Whole swings only, so the picture is at rest at the end. */
    const swing = (first: number, end: number, seconds: number, key: (frame: number, part: 0 | 1 | 2 | 3) => void) => {
      const n = Math.round((end - first) / f(seconds)) || (end - first >= 4 ? 1 : 0);
      for (let i = 0; i < n * 4; i++) key(first + Math.round(((end - first) * i) / (n * 4)), (i % 4) as 0 | 1 | 2 | 3);
    };
    for (const m of b.moves ?? []) {
      if (m === 'float') {
        swing(heightFree, last, SWING.float, (at, part) => part % 2 === 0 && ty.set(at, part === 0 ? a.y : a.y - PLAN_LOOK.float * a.height, 'inOut'));
        ty.set(last, a.y);
      } else if (m === 'sway') {
        swing(from, last, SWING.sway, (at, part) => part !== 0 && part !== 2 ? turn.set(at, part === 1 ? PLAN_LOOK.sway : -PLAN_LOOK.sway, 'inOut') : at === from && turn.set(at, 0, 'inOut'));
        turn.set(last, 0);
      } else if (m === 'turn') turn.go(from, 0, last, ((last - from) / fps) * 90, 'linear');
      else if (m === 'pulse') {
        swing(sizeFree, last, SWING.pulse, (at, part) => part % 2 === 0 && both((s) => s.set(at, part === 0 ? k : k * (1 + PLAN_LOOK.pulse), 'inOut')));
        both((s) => s.set(last, k));
      } else {
        swing(seenFree, leaves, SWING.flicker, (at, part) => part % 2 === 0 && seen.set(at, part === 0 ? 1 : 1 - PLAN_LOOK.flicker, 'linear'));
        seen.set(leaves, 1);
      }
    }
    if (b.leave === 'fade' && leaves < last) seen.go(leaves, 1, last, 0);
  }

  // ---- shot by shot ----
  const there = new Map<string, { drawing: string; at: Position; x: number }>();
  const open = new Map<string, number>();
  const places: { assetId: string; name: string; from: number; to: number }[] = [];
  const views: { from: number; to: number; a: [number, number, number]; b: [number, number, number] }[] = [];
  const flashes: number[] = [];
  const shakes: { shot: TimedShot; from: number }[] = [];
  const gestures: PlanLayout['gestures'] = [];
  const effects: { name: string; from: number }[] = [];
  const labels: Made[] = [];
  /** Who says each line, when they are in the picture. */
  const speakers: (Actor | undefined)[] = [];
  const mouthKeys: { actor: Actor; voice: { assetId: string; duration: number }; from: number }[] = [];

  const shut = (key: string, to: number) => {
    const from = open.get(key);
    open.delete(key);
    if (from !== undefined && to > from) actors.get(key)!.clips.push({ from, to });
  };
  const poseSet = (a: Actor) => Object.values(a.character.rig?.swapSets ?? {}).find((s) => s.slot === 'pose');
  const setOf = (a: Actor, assetId: string, slots: readonly string[]) =>
    Object.values(a.character.rig?.swapSets ?? {}).flatMap((s) => (slots.includes(s.slot) ? s.variants.filter((v) => v.assetId === assetId).map((v) => ({ set: s, variant: v.id })) : []))[0];
  const normal = (a: Actor, frame: number) => {
    const set = poseSet(a);
    if (set) track(a.tracks, swapPath(set.id)).set(frame, set.defaultVariantId);
  };
  const show = (key: string, frame: number) => {
    if (!open.has(key)) open.set(key, frame);
  };

  plan.shots.forEach((shot, i) => {
    const time = shots[i]!;
    const before = plan.shots[i - 1];
    if (!before || planKey(before.place) !== planKey(shot.place)) there.clear();
    const placePicture = pictureOf(shot.place, 'place')!;
    assets.add(placePicture.assetIds[0]!);
    places.push({ assetId: placePicture.assetIds[0]!, name: placePicture.name, from: time.start, to: time.end });

    for (const now of there.values()) {
      if (isOff(now.at)) continue;
      const a = actors.get(now.drawing)!;
      show(now.drawing, time.start);
      track(a.tracks, 'x').set(time.start, now.x);
      track(a.tracks, 'y').set(time.start, a.floor);
      normal(a, time.start);
    }

    // Who stands where when the shot begins. A close-up hides what is behind it anyway.
    const first = new Map([...there].map(([owner, now]) => [owner, { drawing: now.drawing, at: now.at }]));
    for (const { beat, from } of time.beats) if (beat.do === 'stand' && from === time.start) first.set(ownerOf(beat.who), { drawing: planKey(beat.who), at: beat.at });
    const standing = [...first.values()].flatMap(({ drawing, at }): Standing[] => {
      const a = actors.get(drawing)!;
      if (isOff(at) || a.person.size === 'bust') return [];
      const x = positionX(at, a.width / W / 2) * W;
      return [{ at, from: x - a.width / 2, to: x + a.width / 2 }];
    });

    const spots = new Map<ShowPosition, number>();
    for (const { beat, from, to, line } of time.beats) {
      if (beat.do === 'flash') flashes.push(from);
      else if (beat.do === 'shake') shakes.push({ shot: time, from });
      else if (beat.do === 'sound') effects.push({ name: beat.name, from });
      else if (beat.do === 'label') {
        const now = beat.on === undefined ? undefined : there.get(ownerOf(beat.on));
        const a = now && actors.get(now.drawing);
        const text = { ...captionText(beat.text, CAPTION_COLORS.white, doc.settings, input.measure), fontSize: Math.round(PLAN_LOOK.label * H) };
        const size = input.measure(text);
        const half = size.width / W / 2;
        const x = now ? now.x : beat.at === 'centre' || beat.at === undefined ? W / 2 : positionX(beat.at, half) * W;
        const y = a ? Math.max(a.floor - a.height - PLAN_LOOK.edge * H, size.height + PLAN_LOOK.edge * H) : PLAN_LOOK.middle * H;
        // Words come to the same place above the head, so the name makes room for them.
        const speech = beat.on !== undefined ? time.beats.find((b) => b.beat.do === 'say' && aboveHead(b.line!) && ownerOf(b.beat.who) === ownerOf(beat.on!) && b.to > from)?.from : undefined;
        const until = Math.min(time.end, speech ?? time.end);
        if (speech !== undefined && until - from < f(PLAN_TIMES.enter.pop)) {
          warn(`The name “${beat.text}” is not shown, because the words of ${beat.on} come at the same moment. Write the name before the words.`);
          continue;
        }
        const tracks: Tracks = new Map();
        moveShown(tracks, { enter: beat.enter }, { from, to: until, x, y, k: 1, height: size.height });
        labels.push({ name: beat.text, kind: 'text', tracks, clips: [{ from, to: until }], base: { x, y, anchorX: 0.5, anchorY: 1 }, extra: { text } });
      } else if (beat.do === 'show') {
        const count = pictureOf(beat.picture, 'thing')!.assetIds.length;
        const end = beat.lasts === 'shot' ? time.end : Math.min(time.end, from + shownFrames(beat, count, fps));
        if (beat.on === undefined) appear(beat, from, end, beat.at ?? 'centre', false, standing, spots);
        else {
          const now = there.get(ownerOf(beat.on))!;
          const a = actors.get(now.drawing)!;
          appear(beat, from, end, { x: now.x, head: a.floor - a.height, tall: a.height }, false);
        }
      }
      if (!('who' in beat)) continue;
      const owner = ownerOf(beat.who);
      if (beat.do === 'say') {
        const now = there.get(owner);
        const voice = voices[line!];
        const speaker = now && !isOff(now.at) ? actors.get(now.drawing) : undefined;
        speakers[line!] = speaker;
        if (speaker && voice && input.mouths) mouthKeys.push({ actor: speaker, voice, from });
        continue;
      }
      const key = planKey(beat.who);
      const a = actors.get(key)!;
      if (beat.do === 'stand' || beat.do === 'slideTo' || beat.do === 'walkTo') {
        const was = there.get(owner);
        if (was && was.drawing !== key) shut(was.drawing, from);
        const at = beat.do === 'stand' ? beat.at : beat.to;
        const x = positionX(at, halfOf(beat.who)) * W;
        there.set(owner, { drawing: key, at, x });
        const fresh = !open.has(key);
        if (beat.do === 'stand') {
          if (isOff(at)) shut(key, from);
          else show(key, from);
          track(a.tracks, 'x').set(from, x);
          track(a.tracks, 'y').set(from, a.floor);
          if (fresh) normal(a, from);
          continue;
        }
        const start = was && was.drawing === key ? was.x : (was && !isOff(was.at) ? was.x : positionX(entrySide(at), halfOf(beat.who)) * W);
        show(key, from);
        track(a.tracks, 'y').set(from, a.floor);
        track(a.tracks, 'x').go(from, start, to, x, beat.do === 'walkTo' ? 'linear' : beat.speed === 'fast' ? 'out' : 'inOut');
        if (fresh) normal(a, from);
        if (beat.do === 'walkTo') {
          if (x < start - 1) warn(`${a.person.name} walks to the left. The app cannot mirror pictures, so check that this does not look backwards.`);
          walk(a, from, to, beat.speed);
        }
        if (isOff(at)) shut(key, to);
        continue;
      }
      if (beat.do === 'pose' || beat.do === 'feel') {
        const named = findNamed(beat.do === 'pose' ? a.offer.poses : a.offer.faces, beat.name);
        const hit = named.ok ? setOf(a, named.value.assetId, [beat.do === 'pose' ? 'pose' : 'expression']) : undefined;
        if (!hit) continue;
        track(a.tracks, swapPath(hit.set.id)).set(from, hit.variant);
        if (beat.do === 'pose') {
          if (from > time.start) a.pops.push(from);
          posed(a, hit.set, hit.variant);
        }
      } else if (beat.do === 'blink') {
        const set = Object.values(a.character.rig?.swapSets ?? {}).find((s) => s.slot === 'expression');
        const closed = set?.variants.find((v) => /\b(closed|shut|blink|asleep|sleep)\b/i.test(`${v.name} ${doc.entities.assets[v.assetId]?.name ?? ''}`.replace(/[-_.]+/g, ' ')) && !/\bhalf\b/i.test(v.name));
        if (!set || !closed) continue;
        const t = track(a.tracks, swapPath(set.id));
        const each = f(PLAN_TIMES.blink);
        const back = [...t.list()].reverse().find((k) => k.frame <= from)?.value ?? set.defaultVariantId;
        for (let n = 0; n < (beat.times ?? 1); n++) t.set(from + n * each, closed.id).set(from + n * each + Math.max(1, f(0.12)), back);
      } else {
        const rig = a.character.rig!;
        const arms = armParts(rig).filter((id) => /arm/i.test(rig.parts[id]!.name) && !/fore|lower/i.test(rig.parts[id]!.name));
        const armId = arms.find((id) => beat.hand !== undefined && rig.parts[id]!.name.toLowerCase().includes(beat.hand)) ?? suggestArm(rig).armId;
        gestures.push({ tag: key, frame: from, gesture: { kind: beat.do, armId, forearmId: suggestForearm(rig, armId) } });
      }
    }
    // A place's own pictures go on without a jump while the story stays there.
    const always = plan.places?.find((p) => planKey(p.name) === planKey(shot.place));
    if (always && (!before || planKey(before.place) !== planKey(shot.place))) {
      let last = i;
      while (plan.shots[last + 1] && planKey(plan.shots[last + 1]!.place) === planKey(shot.place)) last++;
      for (const p of always.always) appear(p, time.start, shots[last]!.end, p.at ?? 'centre', true);
    }
    for (const key of [...open.keys()]) shut(key, time.end);
    views.push(view(i));
  });

  function walk(a: Actor, from: number, to: number, speed: 'slow' | 'normal' | 'fast'): void {
    const step = Math.max(2, Math.round(f(PLAN_LOOK.stepSeconds) * (speed === 'fast' ? 0.6 : speed === 'slow' ? 1.3 : 1)));
    const pictures = a.offer.walk.map((v) => setOf(a, v.assetId, ['pose', 'custom'])).filter((x) => x !== undefined);
    const y = track(a.tracks, 'y');
    for (let at = from, n = 0; at < to; at += step, n++) {
      const p = pictures[n % pictures.length];
      if (p) track(a.tracks, swapPath(p.set.id)).set(at, p.variant);
      const half = Math.min(to, at + Math.floor(step / 2));
      y.set(at, a.floor, 'out');
      if (half > at && half < to) y.set(half, a.floor - PLAN_LOOK.step * a.height, 'in');
    }
    y.set(to, a.floor);
    const set = pictures[0]?.set;
    if (set) track(a.tracks, swapPath(set.id)).set(to, set.defaultVariantId);
    a.pops.push(to);
  }

  function posed(a: Actor, set: { defaultVariantId: string; variants: { id: string; assetId: string }[] }, variant: string): void {
    const size = (id: string) => doc.entities.assets[set.variants.find((v) => v.id === id)?.assetId ?? '']?.image;
    const [one, two] = [size(set.defaultVariantId), size(variant)];
    if (one && two && (one.width !== two.width || one.height !== two.height)) warn(`${a.person.name}: a pose has another picture size than the normal one, so the feet may leave the floor.`);
    if (Object.values(a.character.rig?.swapSets ?? {}).some((s) => (s.slot === 'mouth' || s.slot === 'expression') && Object.values(a.character.rig!.parts).some((p) => p.swapSetId === s.id)))
      warn(`${a.person.name} has a separate face or mouth, which stays in its place when the pose changes.`);
  }

  /** What the shot looks at, as [scale, x, y] of the group "Scene" at its first and last frame. */
  function view(i: number): (typeof views)[number] {
    const shot = plan.shots[i]!;
    const time = shots[i]!;
    const people = [...there.values()].filter((p) => !isOff(p.at)).map((p) => ({ ...p, actor: actors.get(p.drawing)! }));
    const seen = shot.focus === 'all' ? undefined : people.find((p) => p.drawing === planKey(shot.focus)) ?? people.find((p) => ownerOf(p.actor.person.name) === ownerOf(shot.focus));
    let look = { x: W / 2, y: H * PLAN_LOOK.lookAt.y };
    const heightOf = (a: Actor, part: number) => a.floor - part * a.height;
    if (seen) {
      const { shape } = seen.actor;
      const face = shape.face ? (shape.box.y + shape.box.height - shape.face.y) / shape.box.height : PLAN_LOOK.face;
      look = { x: seen.x, y: heightOf(seen.actor, shot.framing === 'medium' ? PLAN_LOOK.body : face) };
    } else if (people.length > 0 && shot.framing !== 'wide') look = { x: people.reduce((n, p) => n + p.x, 0) / people.length, y: Math.min(...people.map((p) => heightOf(p.actor, PLAN_LOOK.body))) };
    const s: number = PLAN_LOOK.framing[shot.framing];
    /** The place never shows its edge: the group's corner stays between 0 and the far side. */
    const at = (scale: number, x: number): [number, number, number] => {
      const held = (v: number, side: number) => Math.min(0, Math.max(side * (1 - scale), v));
      return [scale, held(W * PLAN_LOOK.lookAt.x - scale * x, W), held(H * PLAN_LOOK.lookAt.y - scale * look.y, H)];
    };
    const near = at(s, look.x);
    const closer = (by: number) => at(s * by, look.x);
    const span = { from: time.start, to: time.end - 1 };
    switch (shot.move) {
      case 'none': return { ...span, a: near, b: near };
      case 'zoomIn': return { ...span, a: near, b: closer(PLAN_LOOK.zoom) };
      case 'zoomOut': return { ...span, a: closer(PLAN_LOOK.zoom), b: near };
      case 'gentleZoomIn': return { ...span, a: near, b: closer(PLAN_LOOK.gentleZoom) };
      case 'gentleZoomOut': return { ...span, a: closer(PLAN_LOOK.gentleZoom), b: near };
      default: {
        const scale = Math.max(s, PLAN_LOOK.pan);
        const way = Math.min(0.12 * W, W * (1 - 1 / scale));
        // Around what the shot looks at, as far as the place reaches.
        const middle = Math.min(W - W / scale / 2 - way / 2, Math.max(W / scale / 2 + way / 2, look.x));
        const [left, right] = [at(scale, middle - way / 2), at(scale, middle + way / 2)];
        return shot.move === 'panRight' ? { ...span, a: left, b: right } : { ...span, a: right, b: left };
      }
    }
  }

  // ---- mouths, breathing and the small squash of a new drawing ----
  for (const m of mouthKeys) {
    const sound = input.sounds.get(m.voice.assetId);
    if (!sound) {
      if (mouthSets(m.actor.character).length > 0) warn('A recording could not be read, so a mouth does not move with it.');
      continue;
    }
    const changes = mouthChanges(sound, { start: frameToTick(m.from, fps), duration: m.voice.duration, trimIn: 0 }, fps);
    for (const set of mouthSets(m.actor.character)) for (const c of changes) track(m.actor.tracks, swapPath(set.setId)).set(c.frame, c.open ? set.openId : set.restId);
  }
  const owners = [...new Set([...actors.values()].map((a) => ownerOf(a.person.name)))];
  for (const a of actors.values()) {
    const sx = track(a.tracks, 'scaleX');
    const sy = track(a.tracks, 'scaleY');
    const { steps } = look.breath;
    if (steps) {
      // Everybody has their own moment, and keeps it for the whole film; a close-up drawing shares it.
      const own = owners.indexOf(ownerOf(a.person.name)) * (1 + 1 / owners.length);
      const size = (q: number) => a.k * (1 + look.breath.height * (input.breathe ? steps[Math.floor((q / fps / look.breath.seconds) * steps.length + own) % steps.length]! : 0));
      for (const c of a.clips) {
        sx.set(c.from, a.k);
        for (let q = c.from; q < c.to; q++) if (q === c.from || size(q) !== size(q - 1)) sy.set(q, size(q));
      }
      continue;
    }
    const half = f(look.breath.seconds / 2);
    const near = (q: number) => a.pops.some((p) => q >= p - 2 && q <= p + f(0.4));
    // One rhythm for the whole film, so a cut to the same people does not jump.
    const breath = (q: number) => {
      const u = (q % half) / half;
      const up = Math.floor(q / half) % 2 === 0 ? u : 1 - u;
      return a.k * (1 + look.breath.height * (0.5 - Math.cos(Math.PI * up) / 2));
    };
    for (const c of a.clips) {
      sx.set(c.from, a.k);
      if (!input.breathe) {
        sy.set(c.from, a.k);
        continue;
      }
      for (let q = Math.floor(c.from / half) * half; q <= c.to + half && q <= total; q += half) if (!near(q)) sy.set(q, breath(q), 'inOut');
    }
    for (const p of [...new Set(a.pops)].sort((x, y) => x - y)) {
      if (!a.clips.some((c) => p >= c.from && p < c.to)) continue;
      const [one, two] = [p + f(0.1), p + f(0.24)];
      sx.set(p, a.k * (1 + look.squash), 'out').set(one, a.k * (1 - look.squash / 2), 'inOut').set(two, a.k);
      if (p > 0) sy.set(p - 1, input.breathe ? breath(p - 1) : a.k);
      sy.set(p, a.k * (1 - look.squash), 'out').set(one, a.k * (1 + look.squash / 2), 'inOut').set(two, a.k, input.breathe ? 'inOut' : 'hold');
    }
  }

  // ---- where the words stand above somebody ----
  /** How far the top of a drawing is above the feet of the normal one, and how wide it can be seen, before the layer's scale. */
  const poseBoxes = new Map<string, { top: number; left: number; right: number }>();
  const poseBox = (a: Actor, variant: string | undefined) => {
    const key = `${a.character.id} ${variant ?? ''}`;
    const has = poseBoxes.get(key);
    if (has) return has;
    const set = poseSet(a);
    let { shape } = a;
    if (set && variant !== undefined && variant !== set.defaultVariantId) {
      // The same character with this drawing as the normal one.
      const rig = a.character.rig!;
      const posing = { ...a.character, rig: { ...rig, swapSets: { ...rig.swapSets, [set.id]: { ...set, defaultVariantId: variant } } } };
      shape = personShape({ ...doc, entities: { ...doc.entities, characters: { ...doc.entities.characters, [a.character.id]: posing } } }, posing, input.visible, input.context);
    }
    // The app centres a picture of another size on the normal one.
    const rest = a.shape;
    const middle = rest.box.x + rest.box.width / 2 - 0.5;
    const out = {
      top: (rest.box.y + rest.box.height - 0.5) * rest.height - (shape.box.y - 0.5) * shape.height,
      left: (shape.box.x - 0.5) * shape.width - middle * rest.width,
      right: (shape.box.x + shape.box.width - 0.5) * shape.width - middle * rest.width,
    };
    poseBoxes.set(key, out);
    return out;
  };
  interface Words { text: TextContent; x: number; y: number; width: number; height: number }
  /** Above the head while the line is spoken: as it is, with wider rows, then with smaller letters. Null: at the bottom. */
  const wordsAbove = (n: number, from: number, to: number): Words | null => {
    const a = speakers[n];
    const i = shots.findIndex((s) => from >= s.start && from < s.end);
    if (!above || !a || i < 0 || !freeHead[n]) return null;
    const v = views[i]!;
    const shaken = shakes.some((s) => s.shot === shots[i]);
    const set = poseSet(a);
    let [head, left, right] = [Infinity, Infinity, -Infinity];
    const last = Math.max(from, to - 1);
    for (let q = from; ; q = Math.min(last, q + 2)) {
      const u = v.to <= v.from ? 0 : easeFraction('inOut', Math.min(1, Math.max(0, (q - v.from) / (v.to - v.from))));
      const [s, vx, vy] = [0, 1, 2].map((m) => v.a[m]! + (v.b[m]! - v.a[m]!) * u) as [number, number, number];
      const box = poseBox(a, set && (a.tracks.get(swapPath(set.id))?.name(q) ?? set.defaultVariantId));
      const x = a.tracks.get('x')?.number(q) ?? W / 2;
      // Breathing is part of the height.
      const y = (a.tracks.get('y')?.number(q) ?? a.floor) - box.top * a.k * (1 + look.breath.height);
      head = Math.min(head, vy + s * y);
      left = Math.min(left, vx + s * (x + box.left * a.k));
      right = Math.max(right, vx + s * (x + box.right * a.k));
      if (q >= last) break;
    }
    // A shake moves the whole picture a little, and makes it a little larger.
    if (shaken) head = H / 2 + (head - H / 2) * PLAN_LOOK.shakeScale;
    const middle = (left + right) / 2;
    if (middle < 0 || middle > W || head > H) return null;
    const edge = PLAN_LOOK.edge * H;
    const room = head - PLAN_LOOK.wordsGap * H - edge;
    const color = CAPTION_COLORS[input.captionColor];
    const widest = W >= H ? PLAN_LOOK.rowChars.wide : PLAN_LOOK.rowChars.tall;
    const tries = [PLAN_LOOK.wordsRow, Math.round((PLAN_LOOK.wordsRow + widest) / 2), widest].filter((c, k, all) => all.indexOf(c) === k).map((c) => captionText(lines[n]!.text, color, doc.settings, input.measure, { wide: c, tall: c }));
    for (const size of [1, 0.8, PLAN_LOOK.wordsLeast])
      for (const t of tries) {
        const text = { ...t, fontSize: Math.floor(t.fontSize * size) };
        const box = input.measure(text);
        if (box.height > room || box.width > W - 2 * edge) continue;
        const half = box.width / 2;
        return { text, x: Math.min(W - edge - half, Math.max(edge + half, middle)), y: head - PLAN_LOOK.wordsGap * H, ...box };
      }
    return null;
  };

  // ---- layers, front to back ----
  const lanes = new Map<string, { list: Appearance[]; first: number }[]>();
  appearances.forEach((a, n) => {
    const same = lanes.get(a.lane) ?? [];
    lanes.set(a.lane, same);
    const free = same.find((l) => l.list.every((x) => x.to <= a.from || x.from >= a.to));
    if (free) free.list.push(a);
    else same.push({ list: [a], first: n });
  });
  let loop = 0;
  const shown = [...lanes.values()].flat().sort((a, b) => b.first - a.first).map(({ list }): { depth: string; own: boolean; layer: Made } => {
    const one = list[0]!;
    const tracks: Tracks = new Map();
    const clips: Made['clips'] = [];
    for (const a of [...list].sort((x, y) => x.from - y.from)) {
      a.write(tracks);
      if (a.assetIds.length === 1) {
        clips.push({ from: a.from, to: a.to });
        continue;
      }
      loop += (a.to - a.from) / fps;
      for (let at = a.from, n = 0; at < a.to; at += a.step, n++) clips.push({ from: at, to: Math.min(a.to, at + a.step), assetId: a.assetIds[n % a.assetIds.length]! });
    }
    return { depth: one.depth, own: one.own, layer: { name: one.name, kind: 'object', base: one.base, tracks, clips, extra: { assetId: one.assetIds[0]!, ...(one.shine ? { blendMode: 'screen' as const } : {}) } } };
  });
  if (loop > PLAN_LOOK.loopSeconds) return no(`The picture loops run for ${Math.ceil(loop / 60)} minutes in all. The limit is ${PLAN_LOOK.loopSeconds / 60}. Show fewer loops, or for a shorter time.`);
  // Light behind people is also behind the things there, or a flame and a crystal would lose their colours in it.
  const pick = (depth: string, own: boolean) => shown.filter((s) => s.depth === depth && s.own === own).toSorted((a, b) => (depth === 'behind' ? Number(isLight(a.layer.name)) - Number(isLight(b.layer.name)) : 0)).map((s) => s.layer);

  const cast = [...actors.entries()].filter(([, a]) => a.clips.length > 0).map(([tag, a]): Made & { bust: boolean } => {
    for (const s of Object.values(a.character.rig?.swapSets ?? {})) for (const v of s.variants) assets.add(v.assetId);
    for (const p of Object.values(a.character.rig?.parts ?? {})) if (p.assetId !== undefined) assets.add(p.assetId);
    if (a.character.imageAssetId !== undefined) assets.add(a.character.imageAssetId);
    const { box } = a.shape;
    return {
      name: a.person.name, kind: 'character', tag, bust: a.person.size === 'bust', tracks: a.tracks, clips: join(a.clips),
      base: { x: W / 2, y: a.floor, scaleX: a.k, scaleY: a.k, anchorX: clampProp('anchorX', box.x + box.width / 2), anchorY: clampProp('anchorY', box.y + box.height) },
      extra: { characterId: a.character.id },
    };
  });
  const grounds = new Map<string, Made>();
  for (const p of places) {
    const image = sizeOf(p.assetId);
    // A little larger than needed, or rounding could leave a line of the background colour at an edge.
    const k = Math.max(W / image.width, H / image.height) * 1.0005;
    const layer = grounds.get(p.assetId) ?? { name: p.name, kind: 'background' as const, base: { x: W / 2, y: H / 2, scaleX: k, scaleY: k }, tracks: new Map(), clips: [], extra: { assetId: p.assetId } };
    layer.clips = join([...layer.clips, { from: p.from, to: p.to }]);
    grounds.set(p.assetId, layer);
  }

  const scene: Made = {
    name: SCENE_GROUP, kind: 'group', base: { x: 0, y: 0, scaleX: 1, scaleY: 1 }, tracks: new Map(), clips: [],
    children: [...labels, ...pick('front', true), ...pick('front', false), ...cast.filter((c) => c.bust), ...cast.filter((c) => !c.bust), ...pick('behind', false), ...pick('behind', true), ...grounds.values()],
  };
  for (const v of views) (['scaleX', 'scaleY', 'x', 'y'] as const).forEach((prop, n) => {
    const at = [0, 0, 1, 2][n]!;
    if (v.a[at] === v.b[at] && v.a[0] === v.b[0]) track(scene.tracks, prop).set(v.from, v.a[at]!);
    // All four have their keys on the same frames with the same ease, so an edge that is covered at both ends is covered between.
    else track(scene.tracks, prop).go(v.from, v.a[at]!, v.to, v.b[at]!);
  });

  const root: Made[] = [];
  const made: Asset[] = [];
  const plain = (asset: Asset, name: string): Made => {
    if (!made.includes(asset)) made.push(asset);
    assets.add(asset.id);
    return { name, kind: 'object', base: { x: W / 2, y: H / 2, scaleX: clampProp('scaleX', (W / asset.image!.width) * 1.01), scaleY: clampProp('scaleY', (H / asset.image!.height) * 1.01) }, tracks: new Map(), clips: [], extra: { assetId: asset.id } };
  };
  const need = plainPictures(plan, input);
  const { black, white, shade, patch } = input.made;
  if ((need.black && !black?.image) || (need.white && !white?.image) || (need.shade && !shade?.image) || (need.patch && !patch?.image)) return no('The plain picture for fades, flashes and captions could not be saved.');

  // Kept in the project also when no words need them now, or every press would save new files.
  if (need.patch) for (const asset of [shade!, patch!]) if (!made.includes(asset)) made.push(asset);
  if (hasWords.some(Boolean)) {
    // White outlines and bright places would swallow the words, so a soft shade of the other colour lies behind them.
    const soft = plain(shade!, 'Caption shade');
    soft.base = { ...soft.base, y: H, anchorY: 1 };
    const gone = f(PLAN_LOOK.captionFade);
    const patches = above ? plain(patch!, 'Words patch') : undefined;
    const texts = lines.flatMap((l, n): Made[] => {
      if (!hasWords[n]) return [];
      const from = tickToFrame(lineStarts[n]!, fps);
      const to = from + lineFrames(n);
      const name = l.text.length > 40 ? `${[...l.text].slice(0, 39).join('')}…` : l.text;
      const fade = (list: readonly Made[], rest: Made) => {
        if (to - from > 2 * gone + 1) for (const x of list) track(x.tracks, 'opacity').go(from, 0, from + gone, 1).go(to - 1 - gone, 1, to - 1, 0);
        else track(rest.tracks, 'opacity').set(from, 1);
      };
      const up = wordsAbove(n, from, to);
      if (up && patches) {
        const { image } = patch!;
        track(patches.tracks, 'x').set(from, up.x);
        track(patches.tracks, 'y').set(from, up.y - up.height / 2);
        track(patches.tracks, 'scaleX').set(from, clampProp('scaleX', (up.width * PLAN_LOOK.patch.width) / image!.width));
        track(patches.tracks, 'scaleY').set(from, clampProp('scaleY', (up.height * PLAN_LOOK.patch.height) / image!.height));
        patches.clips.push({ from, to });
        const own: Made = { name, kind: 'text', tracks: new Map(), clips: [{ from, to }], base: { x: up.x, y: up.y, anchorY: 1 }, extra: { text: up.text } };
        fade([patches, own], patches);
        return [own];
      }
      if (aboveHead(n) && plan.shots[spoken[n]!.shot]!.framing === 'wide') fallen.push(n);
      const text = captionText(l.text, CAPTION_COLORS[input.captionColor], doc.settings, input.measure, PLAN_LOOK.rowChars);
      track(soft.tracks, 'scaleY').set(from, clampProp('scaleY', (H - captionTop(text, H, input.measure) + PLAN_LOOK.shadeAbove * text.fontSize) / shade!.image!.height));
      soft.clips.push({ from, to });
      const own: Made = {
        name, kind: 'text', tracks: new Map(), clips: [{ from, to }],
        base: { x: W / 2, y: H * STAGE_RULES.captionBottom, anchorY: 1 }, extra: { text },
      };
      fade([soft, own], soft);
      return [own];
    });
    root.push({ name: CAPTIONS_GROUP, kind: 'group', base: { x: 0, y: 0 }, tracks: new Map(), clips: [], children: [...texts, ...[soft, ...(patches ? [patches] : [])].filter((x) => x.clips.length > 0)] });
  }
  if (plan.shots.some((s) => s.transition === 'fade')) {
    const fade = plain(black!, 'Fade');
    plan.shots.forEach((s, i) => {
      if (s.transition !== 'fade') return;
      const here = shots[i]!;
      const back = shots[i - 1];
      const long = (t: TimedShot) => Math.min(f(PLAN_LOOK.fadeSeconds), Math.floor((t.end - t.start) / 2));
      const from = back ? here.start - long(back) : here.start;
      const to = here.start + long(here);
      if (back) track(fade.tracks, 'opacity').go(from, 0, here.start - 1, 1, 'linear');
      track(fade.tracks, 'opacity').go(here.start, 1, to, 0, 'linear');
      fade.clips.push({ from, to: Math.min(total, to + 1) });
    });
    fade.clips = join(fade.clips);
    root.push(fade);
  }
  if (flashes.length > 0) {
    const flash = plain(white!, 'Flash');
    for (const from of flashes) {
      const to = from + f(PLAN_LOOK.flashSeconds);
      track(flash.tracks, 'opacity').go(from, PLAN_LOOK.flash, to, 0, 'out');
      flash.clips.push({ from, to });
    }
    root.push(flash);
  }
  if (shakes.length === 0) root.push(scene);
  else {
    const group: Made = { name: SHAKE_GROUP, kind: 'group', base: { x: 0, y: 0, scaleX: 1, scaleY: 1 }, tracks: new Map(), clips: [], children: [scene] };
    for (const shot of shots) {
      const own = shakes.filter((s) => s.shot === shot);
      const s = own.length > 0 ? PLAN_LOOK.shakeScale : 1;
      const x = (W * (1 - s)) / 2;
      track(group.tracks, 'scaleX').set(shot.start, s);
      track(group.tracks, 'scaleY').set(shot.start, s);
      track(group.tracks, 'y').set(shot.start, (H * (1 - s)) / 2);
      const t = track(group.tracks, 'x').set(shot.start, x);
      for (const { from } of own) {
        const steps = [0, 1, -0.95, 0.8, -0.65, 0.45, -0.25, 0];
        const each = Math.max(1, Math.round(f(PLAN_TIMES.effect) / (steps.length - 1)));
        steps.forEach((v, n) => t.set(from + n * each, x + v * PLAN_LOOK.shake * W, n === steps.length - 1 ? 'hold' : 'linear'));
      }
    }
    root.push(group);
  }

  // ---- sound ----
  const end = frameToTick(total, fps);
  const audio: PlanLayout['audio'] = [];
  const levels = voiceLevels(voices.map((v) => (v ? input.sounds.get(v.assetId) : undefined)));
  const voiceClips = voices.flatMap((v, n) => (v ? [{ start: lineStarts[n]!, duration: v.duration, source: { kind: 'asset' as const, assetId: v.assetId }, trimIn: 0, gainDb: levels.clips[n]!, fadeIn: 0, fadeOut: 0 }] : []));
  for (const c of voiceClips) assets.add(c.source.assetId);
  if (voiceClips.length > 0) audio.push({ kind: 'voiceover', name: AUDIO_TRACK_NAMES.voiceover, gainDb: levels.track, clips: voiceClips });
  const rows: PlanLayout['audio'] = [];
  for (const s of effects) {
    const hit = findNamed(offer.sounds, s.name);
    const asset = hit.ok ? doc.entities.assets[hit.value.assetId]! : undefined;
    if (!asset?.audio) continue;
    const start = frameToTick(s.from, fps);
    const duration = Math.min(asset.audio.duration, end - start);
    if (duration < asset.audio.duration) warn(`The sound “${s.name}” is cut at the end of the film.`);
    assets.add(asset.id);
    const clip = { start, duration, source: { kind: 'asset' as const, assetId: asset.id }, trimIn: 0, gainDb: PLAN_LOOK.effectDb, fadeIn: 0, fadeOut: duration < asset.audio.duration ? Math.min(duration, frameToTick(f(0.3), fps)) : 0 };
    const row = rows.find((r) => r.clips.every((c) => c.start + c.duration <= start || c.start >= start + duration));
    if (row) row.clips.push(clip);
    else rows.push({ kind: 'sfx', name: rows.length === 0 ? AUDIO_TRACK_NAMES.sfx : `${AUDIO_TRACK_NAMES.sfx} ${rows.length + 1}`, clips: [clip] });
  }
  audio.push(...rows);
  const music = plan.music === undefined ? undefined : findNamed(offer.sounds, plan.music);
  const song = music?.ok ? doc.entities.assets[music.value.assetId] : undefined;
  if (song?.audio && song.audio.duration > 0) {
    assets.add(song.id);
    const clips: PlanLayout['audio'][number]['clips'] = [];
    for (let start = 0; start < end; start += song.audio.duration) {
      const duration = Math.min(song.audio.duration, end - start);
      clips.push({ start, duration, source: { kind: 'asset', assetId: song.id }, trimIn: 0, gainDb: PLAN_LOOK.musicDb, fadeIn: start === 0 ? Math.min(duration, frameToTick(f(1), fps)) : 0, fadeOut: 0 });
    }
    const tail = clips[clips.length - 1]!;
    tail.fadeOut = Math.min(tail.duration - tail.fadeIn, frameToTick(f(1.5), fps));
    audio.push({ kind: 'music', name: AUDIO_TRACK_NAMES.music, clips });
  }

  return { build: { ok: true, layout: { root, audio, shots, lineStarts, gestures, warnings, assets, made } }, fallen };
}

/** Spans that touch become one, so a person who stays has one clip. */
function join(list: readonly { from: number; to: number }[]): { from: number; to: number }[] {
  const out: { from: number; to: number }[] = [];
  for (const c of [...list].sort((a, b) => a.from - b.from)) {
    const last = out[out.length - 1];
    if (last && c.from <= last.to) last.to = Math.max(last.to, c.to);
    else out.push({ ...c });
  }
  return out;
}

// ---------- the recipes ----------

/** Takes everything off the timeline: layers, sounds and camera moves. Characters, files, scenes and lines stay. */
export const clearTimeline = (): Recipe => (d) => {
  const e = d.entities;
  const camera = Object.values(e.layers).find((l) => l.kind === 'camera');
  e.layers = camera ? { [camera.id]: camera } : {};
  e.clips = {};
  e.audioClips = {};
  e.audioTracks = {};
  d.order.visualRoot = camera ? [camera.id] : [];
  d.order.audioTracks = [];
  delete d.range;
};

/** Writes a layout over the timeline, as one recipe. */
export const buildPlan = (layout: PlanLayout, newId: () => string): Recipe => (d) => {
  clearTimeline()(d);
  const e = d.entities;
  const { width: W, height: H, fps } = d.settings;
  const camera = Object.values(e.layers).find((l) => l.kind === 'camera');
  if (camera) {
    camera.anim = {};
    camera.base = { x: W / 2, y: H / 2, zoom: 1, rotation: 0 };
  }
  for (const asset of layout.made) e.assets[asset.id] = asset;
  d.order.scenes.forEach((id, i) => {
    const s = layout.shots[i];
    if (s) e.scenes[id]!.duration = frameToTick(s.end, fps) - frameToTick(s.start, fps);
  });
  linesInOrder(d as ProjectDocument).forEach((l, i) => (e.lines[l.id]!.plannedStart = layout.lineStarts[i] ?? 0));

  const tagged = new Map<string, string>();
  const write = (m: Made): string => {
    const id = newId();
    if (m.tag !== undefined) tagged.set(m.tag, id);
    const anim: Layer['anim'] = {};
    const base = { ...m.base };
    for (const [path, t] of m.tracks) {
      const keys = t.list();
      const only = keys[0];
      if (!only) continue;
      // One held value for the whole film is a setting, not a movement.
      if (keys.length === 1 && typeof only.value === 'number') {
        base[path as keyof typeof base] = only.value;
        continue;
      }
      anim[path] = { keys: keys.map((k) => ({ id: newId(), t: frameToTick(k.frame, fps), value: k.value, ease: k.ease })) };
    }
    const children = m.children?.map(write);
    e.layers[id] = { id, name: m.name, kind: m.kind, visible: true, locked: false, blendMode: 'normal', ...m.extra, base, anim, ...(children ? { children } : {}) } as Draft<Layer>;
    for (const c of m.clips) {
      const clip: Clip = { id: newId(), layerId: id, start: frameToTick(c.from, fps), duration: frameToTick(c.to, fps) - frameToTick(c.from, fps), ...(c.assetId === undefined ? {} : { assetId: c.assetId }) };
      e.clips[clip.id] = clip;
    }
    return id;
  };
  d.order.visualRoot.push(...layout.root.map(write));

  for (const t of layout.audio) {
    const id = newId();
    e.audioTracks[id] = { id, name: t.name, kind: t.kind, muted: false, solo: false, locked: false, gainDb: t.gainDb ?? 0, pan: 0 } satisfies AudioTrack;
    d.order.audioTracks.push(id);
    for (const c of t.clips) {
      const clipId = newId();
      e.audioClips[clipId] = { id: clipId, audioTrackId: id, ...c };
    }
  }
  for (const g of layout.gestures) {
    const layerId = tagged.get(g.tag);
    if (layerId === undefined) continue;
    applyGesture({ ...g.gesture, layerId, start: frameToTick(g.frame, fps) }, newId)(d);
  }
};
