// When everything in a plan happens (STORY-07, DEV-281): whole frames for each shot and each action, from the action,
// the distance and the real length of each recording. The rules are the tables "How long things last" and "Effects" of
// BUILD_FROM_PLAN_PLAN; every number is a starting value [A]. Pure: the same plan and lengths give the same times.
import { moments } from './check';
import { planKey, type Beat, type Plan, type Position } from './format';
import { PLAN_STYLES, type PlanStyle } from './style';

export const PLAN_TIMES = {
  /** Seconds until an "after" action starts. */
  pose: 0.4,
  effect: 0.5,
  pause: { short: 0.6, long: 1.2 },
  enter: { cut: 0, drop: 0.2, fade: 0.3, pop: 0.5, grow: 0.8, brighten: 0.3 },
  wave: 2.6,
  point: 0.9,
  blink: 0.35,
  /** The shortest shot. The silences around words are in PLAN_STYLES. */
  shot: 1.5,
  /** A shown picture that moves or brightens stays this long, or nobody would see it. */
  effectShot: 3,
  short: 1.5,
  /** Each picture of a numbered series. */
  series: 0.1,
  /** Fractions of the picture's width a second. */
  slide: { slow: 0.09, normal: 0.18, fast: 0.9 },
  walk: { slow: 0.08, normal: 0.15, fast: 0.32 },
} as const;

/** Where people stand, as fractions of the picture's width. Off-screen places depend on how wide the person is. */
export const POSITION_X: Readonly<Record<Exclude<Position, 'offLeft' | 'offRight'>, number>> = { left: 0.2, centreLeft: 0.38, centreRight: 0.62, right: 0.8 };
export const positionX = (p: Position, halfWidth: number): number => (p === 'offLeft' ? -halfWidth - 0.02 : p === 'offRight' ? 1 + halfWidth + 0.02 : POSITION_X[p]);
/** The side somebody who is not there yet comes from: the nearer one, or the far one when they pass through. */
export const entrySide = (to: Position): Position => (to === 'offRight' || to === 'left' || to === 'centreLeft' ? 'offLeft' : 'offRight');

export interface TimedBeat {
  beat: Beat;
  /** The first frame, and the frame at which an "after" action may start. */
  from: number;
  to: number;
  /** For `say`: which line of the plan, from 0. */
  line?: number;
}
export interface TimedShot {
  start: number;
  end: number;
  beats: TimedBeat[];
}
export interface ScheduleInput {
  fps: number;
  /** The length of the n-th line in frames, rounded up. */
  lineFrames: (line: number) => number;
  /** How many pictures the shown thing has: 1, or the length of its series. */
  pictures: (name: string) => number;
  /** Half the width of a person's drawing, as a fraction of the picture's width. */
  halfWidth: (person: string) => number;
  style: PlanStyle;
  /** Whether the words of the n-th line come above the speaker's head, where a name of that person can be. */
  aboveHead: (line: number) => boolean;
}

export function schedule(plan: Plan, input: ScheduleInput): TimedShot[] {
  const { fps } = input;
  const own = PLAN_STYLES[input.style];
  const calm = PLAN_STYLES.soft;
  const f = (seconds: number) => Math.round(seconds * fps);
  const drawings = new Map(plan.people.map((p) => [planKey(p.name), planKey(p.drawingOf ?? p.name)]));
  const owner = (who: string) => drawings.get(planKey(who)) ?? planKey(who);
  let line = 0;
  let start = 0;
  let at = new Map<string, Position>();
  const moving = new Set<string>();

  return plan.shots.map((shot, i) => {
    const before = plan.shots[i - 1];
    if (!before || planKey(before.place) !== planKey(shot.place)) at = new Map();
    const beats: TimedBeat[] = [];
    let now = start;
    let least = own.shortSpeech && shot.beats.some((b) => b.do === 'say') ? 0 : f(PLAN_TIMES.shot);
    // Words must not begin or end in the dark of a fade, nor right at the edge of the film.
    const after = plan.shots[i + 1];
    const lead = f((!before || shot.transition === 'fade' ? calm : own).lead);
    const tail = f((!after || after.transition === 'fade' ? calm : own).tail);
    const afterLine = f((shot.transition === 'fade' || after?.transition === 'fade' ? calm : own).afterLine);
    for (const group of moments(shot.beats)) {
      // "After" waits for everything that started before it. Only a voice waits for the silence at the start of a shot.
      // A name can be read before the words of the same person come to its place. What starts with those words waits too.
      let from = now;
      group.flatMap(({ beat }) => (beat.do === 'say' ? [beat.who] : [])).forEach((who, n) => {
        if (!input.aboveHead(line + n)) return;
        for (const b of beats) if (b.beat.do === 'label' && b.beat.on !== undefined && owner(b.beat.on) === owner(who)) from = Math.max(from, b.from + f(own.name));
      });
      for (const { beat } of group) {
        const first = beat.do === 'say' ? Math.max(from, start + lead) : from;
        const timed: TimedBeat = { beat, from: first, to: first + length(beat) };
        if (beat.do === 'say') timed.line = line - 1;
        beats.push(timed);
        // Also at the end of a shot.
        if (beat.do === 'label') least = Math.max(least, first - start + f(own.name));
        if (beat.do === 'show' && (beat.moves || beat.enter === 'brighten')) {
          // A torch that already burned in an earlier shot is nothing new to look at, so it does not hold a quick cut. A new movement of it is.
          const known = own.shortSpeech && beat.enter === 'cut' && (beat.moves ?? []).every((m) => moving.has(`${planKey(beat.picture)} ${m}`));
          if (!known) least = Math.max(least, first - start + f(PLAN_TIMES.effectShot));
          for (const m of beat.moves ?? []) moving.add(`${planKey(beat.picture)} ${m}`);
        }
        if (beat.do === 'show' && beat.lasts !== 'shot') least = Math.max(least, first - start + shownFrames(beat, input.pictures(beat.picture), fps));
      }
      now = Math.max(now, ...beats.map((b) => b.to));
    }
    const end = start + Math.max(least, now - start + tail);
    const out = { start, end, beats };
    start = end;
    return out;

    function length(beat: Beat): number {
      switch (beat.do) {
        case 'stand':
          at.set(owner(beat.who), beat.at);
          return 0;
        case 'slideTo':
        case 'walkTo': {
          const half = input.halfWidth(beat.who);
          const was = at.get(owner(beat.who)) ?? entrySide(beat.to);
          at.set(owner(beat.who), beat.to);
          const way = Math.abs(positionX(beat.to, half) - positionX(was, half));
          return Math.max(1, f(way / PLAN_TIMES[beat.do === 'slideTo' ? 'slide' : 'walk'][beat.speed]));
        }
        case 'pose':
        case 'feel':
          return f(PLAN_TIMES.pose);
        case 'wave':
          return f(PLAN_TIMES.wave);
        case 'point':
          return f(PLAN_TIMES.point);
        case 'blink':
          return f(PLAN_TIMES.blink * (beat.times ?? 1));
        case 'say':
          return input.lineFrames(line++) + afterLine;
        case 'show':
          return beat.lasts === 'once' ? shownFrames(beat, input.pictures(beat.picture), fps) : f(PLAN_TIMES.enter[beat.enter]);
        case 'label':
          return f(PLAN_TIMES.enter[beat.enter]);
        case 'flash':
        case 'shake':
          return f(PLAN_TIMES.effect);
        case 'pause':
          return f(PLAN_TIMES.pause[beat.length]);
        case 'sound':
          return 0;
      }
    }
  });
}

/** How long a picture that does not stay to the end of the shot is there. */
export function shownFrames(beat: Extract<Beat, { do: 'show' }>, pictures: number, fps: number): number {
  return beat.lasts === 'once' ? pictures * Math.max(1, Math.round(PLAN_TIMES.series * fps)) : Math.round(PLAN_TIMES.short * fps);
}
