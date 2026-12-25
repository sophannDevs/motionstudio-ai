// The story plan (STORY-06, DEV-280; DEC-061): a closed list of shots and actions. It holds no time, no size in pixels
// and no key; the builder (DEV-281) works those out. The app's own prompt reader (DEV-284) writes plans, and every plan
// is checked the same way, whoever wrote it. The rules between the fields are in check.ts.
import { z } from 'zod';
import { SCRIPT_LIMITS } from '../text/script';

/** [A] BUILD_FROM_PLAN_PLAN, "Limits". Lines, their length and the speakers are those of a script. */
export const PLAN_LIMITS = {
  bytes: 200 * 1024,
  shots: 40,
  beats: 24,
  people: 12,
  speakers: SCRIPT_LIMITS.speakers,
  lines: SCRIPT_LIMITS.lines,
  lineChars: SCRIPT_LIMITS.lineChars,
  placePictures: 6,
  labelChars: 40,
  moves: 2,
  blinks: 5,
} as const;

export const POSITIONS = ['offLeft', 'left', 'centreLeft', 'centreRight', 'right', 'offRight'] as const;
export const SHOW_POSITIONS = [...POSITIONS, 'centre'] as const;
export const LEVELS = ['floor', 'middle', 'top'] as const;
export const SHOW_SIZES = ['small', 'medium', 'large', 'full'] as const;
export const PERSON_SIZES = ['full', 'child', 'bust', 'voice'] as const;
export const FRAMINGS = ['wide', 'medium', 'close'] as const;
export const CAMERA_MOVES = ['none', 'zoomIn', 'zoomOut', 'gentleZoomIn', 'gentleZoomOut', 'panLeft', 'panRight'] as const;
export const ENTERS = ['cut', 'pop', 'fade', 'drop', 'grow', 'brighten'] as const;
export const PICTURE_MOVES = ['float', 'sway', 'turn', 'pulse', 'flicker'] as const;

export type Position = (typeof POSITIONS)[number];
export type ShowPosition = (typeof SHOW_POSITIONS)[number];
export type CameraMove = (typeof CAMERA_MOVES)[number];
export type PictureMove = (typeof PICTURE_MOVES)[number];

const Name = z.string().trim().min(1).max(120);
const Start = z.enum(['after', 'with']);
const Moves = z.array(z.enum(PICTURE_MOVES)).min(1).max(PLAN_LIMITS.moves);
const Look = z.enum(['normal', 'shine']);
const Depth = z.enum(['front', 'behind']);

/** What a picture that is always in a place, and a picture that is shown, have in common. */
const picture = {
  picture: Name,
  at: z.enum(SHOW_POSITIONS).optional(),
  /** The exact place, as parts of the picture's width and height: the foot of a thing, the middle of a light. It goes before `at` and `level`. */
  spot: z.strictObject({ x: z.number().min(0).max(1), y: z.number().min(0).max(1).optional() }).optional(),
  level: z.enum(LEVELS),
  size: z.enum(SHOW_SIZES),
  depth: Depth,
  look: Look.optional(),
  moves: Moves.optional(),
};

export const BeatSchema = z.discriminatedUnion('do', [
  z.strictObject({ do: z.literal('stand'), who: Name, at: z.enum(POSITIONS), start: Start }),
  z.strictObject({ do: z.literal('slideTo'), who: Name, to: z.enum(POSITIONS), speed: z.enum(['slow', 'normal', 'fast']), start: Start }),
  z.strictObject({ do: z.literal('walkTo'), who: Name, to: z.enum(POSITIONS), speed: z.enum(['slow', 'normal', 'fast']), start: Start }),
  z.strictObject({ do: z.literal('pose'), who: Name, name: Name, start: Start }),
  z.strictObject({ do: z.literal('feel'), who: Name, name: Name, start: Start }),
  z.strictObject({ do: z.literal('wave'), who: Name, hand: z.enum(['left', 'right']).optional(), start: Start }),
  z.strictObject({ do: z.literal('point'), who: Name, hand: z.enum(['left', 'right']).optional(), start: Start }),
  z.strictObject({ do: z.literal('blink'), who: Name, times: z.number().int().min(1).max(PLAN_LIMITS.blinks).optional(), start: Start }),
  z.strictObject({ do: z.literal('say'), who: Name, line: z.string().trim().min(1).max(PLAN_LIMITS.lineChars), start: Start }),
  z.strictObject({
    do: z.literal('show'),
    ...picture,
    /** Above this person, in the place of `at`. */
    on: Name.optional(),
    enter: z.enum(ENTERS),
    lasts: z.enum(['once', 'short', 'shot']),
    leave: z.enum(['cut', 'fade']).optional(),
    start: Start,
  }),
  /** A few words in the picture, such as a name. The app writes them; no picture is needed. */
  z.strictObject({ do: z.literal('label'), text: z.string().trim().min(1).max(PLAN_LIMITS.labelChars), at: z.enum(SHOW_POSITIONS).optional(), on: Name.optional(), enter: z.enum(['pop', 'fade']), start: Start }),
  z.strictObject({ do: z.literal('flash'), start: Start }),
  z.strictObject({ do: z.literal('shake'), start: Start }),
  z.strictObject({ do: z.literal('sound'), name: Name, start: Start }),
  z.strictObject({ do: z.literal('pause'), length: z.enum(['short', 'long']), start: Start }),
]);
export type Beat = z.infer<typeof BeatSchema>;
export type Action = Beat['do'];
export const ACTIONS: readonly Action[] = BeatSchema.options.map((o) => o.shape.do.value);

export const PersonSchema = z.strictObject({ name: Name, size: z.enum(PERSON_SIZES), drawingOf: Name.optional() });
export const PlaceSchema = z.strictObject({ name: Name, always: z.array(z.strictObject(picture)).min(1).max(PLAN_LIMITS.placePictures) });
export const ShotSchema = z.strictObject({
  title: Name,
  place: Name,
  framing: z.enum(FRAMINGS),
  /** A person's name, or "all". */
  focus: Name,
  move: z.enum(CAMERA_MOVES),
  transition: z.enum(['cut', 'fade']),
  beats: z.array(BeatSchema).max(PLAN_LIMITS.beats),
});
export const PlanSchema = z.strictObject({
  planVersion: z.literal(1),
  title: Name,
  people: z.array(PersonSchema).max(PLAN_LIMITS.people),
  places: z.array(PlaceSchema).max(PLAN_LIMITS.shots).optional(),
  music: Name.optional(),
  shots: z.array(ShotSchema).min(1).max(PLAN_LIMITS.shots),
  /** What the story asked for and the project cannot do. Shown to the user, never hidden. */
  missing: z.array(z.strictObject({ what: z.string().max(400), why: z.string().max(400) })).max(200).optional(),
});
export type Plan = z.infer<typeof PlanSchema>;
export type PlanPerson = z.infer<typeof PersonSchema>;
export type PlanShot = z.infer<typeof ShotSchema>;

/** Names in a plan match ignoring case and surrounding space, as speakers do in a script. */
export const planKey = (name: string): string => name.normalize('NFC').trim().toLocaleLowerCase('en');
export const isOff = (p: ShowPosition): boolean => p === 'offLeft' || p === 'offRight';
