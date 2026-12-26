// The two styles of a prompt animation (STORY-12, DEV-288; PAPER_PUPPET_PLAN §2). Everything in which they differ is
// in this one table; what they share stays in PLAN_TIMES and PLAN_LOOK. Paper puppet's values were measured in the
// reference video, except those marked [A].

export type PlanStyle = 'soft' | 'paper';

export interface StyleValues {
  /** Seconds before the first word of a shot, after a line, and after the last thing in a shot. A fade, and the beginning and end of the film, keep Soft film's. */
  lead: number;
  afterLine: number;
  tail: number;
  /** A shot with speech may be shorter than PLAN_TIMES.shot, and a movement seen in an earlier shot does not hold it. */
  shortSpeech: boolean;
  /** A gentle zoom in every shot for which the prompt asks nothing. */
  zoomByItself: boolean;
  /** `height` is of the person's own height, `seconds` one whole breath. With `steps` it jumps from size to size, each person at another moment. */
  breath: { height: number; seconds: number; steps?: readonly number[] };
  /** The small squash when the drawing changes, of the person's height; 0: none. Never with a breath in steps. */
  squash: number;
  /** How a thing or a name pops up: the size at the start, and then each size with its second. */
  pop: { from: number; sizes: readonly { at: number; size: number }[]; fade: number };
  /** The least seconds of a name, also before that person's own words take its place [A]. 0: no such rule. */
  name: number;
  /** Where the words of a person in the picture stand. */
  words: 'bottom' | 'above';
}

export const PLAN_STYLES: Readonly<Record<PlanStyle, StyleValues>> = {
  soft: {
    lead: 0.3, afterLine: 0.25, tail: 0.5, shortSpeech: false,
    zoomByItself: true,
    breath: { height: 0.012, seconds: 1.6 },
    squash: 0.06,
    pop: { from: 0.2, sizes: [{ at: 0.17, size: 1.15 }, { at: 0.3, size: 1 }], fade: 0 },
    name: 0,
    words: 'bottom',
  },
  paper: {
    lead: 0.05, afterLine: 0.15, tail: 0.08, shortSpeech: true,
    zoomByItself: false,
    breath: { height: 0.0045, seconds: 0.95, steps: [0, 0.5, 1, 0.5] },
    squash: 0,
    pop: { from: 0.7, sizes: [{ at: 0.17, size: 1.3 }, { at: 0.33, size: 0.94 }, { at: 0.5, size: 1 }], fade: 0.17 },
    name: 1.5,
    words: 'above',
  },
};
