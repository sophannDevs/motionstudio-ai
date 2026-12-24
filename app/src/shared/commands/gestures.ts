// Wave, Point and Talk, and the mouth set they talk with (CHAR-12; DEV-212; P14_SLICE1_PLAN, DD-33). A gesture is
// written as ordinary part and swap keys from the playhead, so the saved project has no new structure. Like a motion
// preset it replaces keys of the same properties inside its time range and keeps those outside. The arm starts from,
// and returns to, the pose it shows at the playhead; the first key stores that pose, so applying a gesture again at the
// same place gives the same keys.
//
// Arm angles here are "outward" angles on the character: 0 is hanging straight down, 90 is level and away from the
// body, 180 is straight up. Which way the arm is drawn comes from the joint and a point on the arm (the centre of what
// can be seen of it), so an arm drawn already raised or bent is turned only as far as it still needs.
import type { Draft } from 'immer';
import { mouthChanges, type SoundPeaks } from '../audio';
import { TIMEBASE, type Asset, type Layer, type ProjectDocument } from '../schema';
import { apply, interpolate, rigMatrices, type Character, type Ease, type Keyframe, type Matrix2x3 } from '../evaluator';
import { frameToTick, snapTick, tickToFrame } from '../time';
import { addSwapSet, clampRotation, partPath, swapPath, type RigPartDef } from './characters';
import { isLocked } from './layers';
import { mouthSets, talkKeys } from './production';

type Recipe = (d: Draft<ProjectDocument>) => void;
type Rig = NonNullable<Character['rig']>;
type Point = { x: number; y: number };

export type GestureKind = 'wave' | 'point' | 'talk';
export const GESTURE_LABEL: Record<GestureKind, string> = { wave: 'Wave', point: 'Point', talk: 'Talk' };

/** Angles in degrees and times in seconds at speed 1 [A] (DEV-212). */
export const GESTURE_RULES = {
  raiseSeconds: 0.4,
  cycleSeconds: 0.6,
  /** A one-piece arm. */
  waveArm: 130,
  waveSwing: 25,
  /** With a forearm: the upper arm goes level and the forearm swings above it. */
  waveUpper: 90,
  waveFore: 160,
  point: 90,
  talkSeconds: { min: 0.5, max: 30, default: 2 },
} as const;

export interface Gesture {
  layerId: string;
  kind: GestureKind;
  /** The playhead: the first key lands here, on the frame grid. */
  start: number;
  armId?: string;
  forearmId?: string;
  /** Raise towards the body instead of away from it: the switch for a wrong guess. */
  inward?: boolean;
  speed?: number;
  /** Swings of a wave. */
  repeats?: number;
  /** Length of talking. */
  seconds?: number;
  /** A point on each arm part, in its image's pixels: the centre of what can be seen. Left out: the image's centre. */
  centres?: Readonly<Record<string, Point>>;
}

export interface GesturePlan {
  /** New keys per track path, in time order, without IDs. */
  tracks: Map<string, { t: number; value: number | string; ease: Ease }[]>;
  /** Keys of those tracks inside this range are replaced. */
  range: { start: number; end: number };
  /** Names of parts whose rotation limits held the gesture back. */
  held: string[];
}

/** Parts that can be an arm: they hang from another part and show one image. */
export const armParts = (rig: Rig): string[] => rig.drawOrder.filter((id) => rig.parts[id]?.parentId !== undefined && rig.parts[id]!.swapSetId === undefined);

/** The parts that hang from this one, at any depth: what can be its forearm. */
export function forearmParts(rig: Rig, armId: string): string[] {
  const below = (id: string, seen = new Set<string>()): boolean => {
    const parent = rig.parts[id]?.parentId;
    if (parent === undefined || seen.has(id)) return false;
    seen.add(id);
    return parent === armId || below(parent, seen);
  };
  return armParts(rig).filter((id) => below(id));
}

/** The arm and forearm the part names suggest. A guess: the screen lets the user choose. */
export function suggestArm(rig: Rig): { armId: string; forearmId: string } {
  const name = (id: string) => rig.parts[id]!.name;
  const arms = armParts(rig);
  const whole = arms.filter((id) => /arm/i.test(name(id)) && !/fore|lower/i.test(name(id)));
  const armId = whole.find((id) => /right/i.test(name(id))) ?? whole[0] ?? arms[0] ?? '';
  return { armId, forearmId: suggestForearm(rig, armId) };
}

/** The part below this arm that is named like a forearm, or none. */
export const suggestForearm = (rig: Rig, armId: string): string => forearmParts(rig, armId).find((id) => /fore|lower|elbow/i.test(rig.parts[id]!.name)) ?? '';

/** Why the gesture cannot be added to the layer, or null. */
export function gestureProblem(doc: ProjectDocument, g: Gesture): string | null {
  const l = Object.hasOwn(doc.entities.layers, g.layerId) ? doc.entities.layers[g.layerId] : undefined;
  const c = l?.characterId !== undefined ? doc.entities.characters[l.characterId] : undefined;
  if (!l || !c?.rig) return 'Gestures need a cut-out character.';
  if (isLocked(doc, l.id)) return `“${l.name}” is locked.`;
  if (g.kind === 'talk') return mouthSets(c).length === 0 ? `“${c.name}” has no mouth set with a rest and an open shape.` : null;
  if (!g.armId || !armParts(c.rig).includes(g.armId)) return `Choose the arm. “${c.name}” needs a part that hangs from another.`;
  if (g.forearmId && !forearmParts(c.rig, g.armId).includes(g.forearmId)) return 'The forearm does not hang from that arm.';
  return null;
}

/** Closer than this to its joint, a point on the arm says nothing about which way it is drawn, in pixels [A]. */
const MIN_REACH = 4;

/** The turn from straight down to the drawn arm, towards `side` (+1: the screen's right). */
function drawnAngle(rig: Rig, rest: Map<string, Matrix2x3>, id: string, side: number, centre: Point): number {
  const part = rig.parts[id]!;
  const m = rest.get(id)!;
  const joint = apply(m, part.pivot.x, part.pivot.y);
  const at = apply(m, centre.x, centre.y);
  const dx = at.x - joint.x;
  const dy = at.y - joint.y;
  // A part with no joint turns about its centre: there is no direction to read, only rounding.
  if (Math.hypot(dx, dy) < MIN_REACH) return 0;
  const a = (Math.atan2(side * dx, dy) * 180) / Math.PI;
  // Far past straight up on the inner side counts as past straight up on the outer side, so it lowers that way.
  return a < -90 ? a + 360 : a;
}

/** +1, or -1 for a part under a mirrored parent, where a positive turn looks anticlockwise. */
function sense(rest: Map<string, Matrix2x3>, part: RigPartDef): number {
  const m = part.parentId !== undefined ? rest.get(part.parentId) : undefined;
  return m && m[0] * m[3] - m[1] * m[2] < 0 ? -1 : 1;
}

/** The side of the body the arm's joint is on: +1 is the screen's right. */
function sideOf(rig: Rig, rest: Map<string, Matrix2x3>, armId: string): number {
  let root = rig.parts[armId]!;
  for (let i = 0; root.parentId !== undefined && rig.parts[root.parentId] && i < 64; i++) root = rig.parts[root.parentId]!;
  const arm = rig.parts[armId]!;
  const middle = apply(rest.get(root.id)!, root.pivot.x, root.pivot.y).x;
  return apply(rest.get(armId)!, arm.pivot.x, arm.pivot.y).x > middle ? 1 : -1;
}

/** Moves a swing of ±`swing` around `centre` inside the limits; makes it smaller only if it cannot fit. */
function fit(part: RigPartDef, centre: number, swing: number): { centre: number; swing: number; held: boolean } {
  const lim = part.rotationLimits;
  if (!lim) return { centre, swing, held: false };
  const s = Math.min(swing, Math.max(0, (lim.max - lim.min) / 2));
  const c = Math.max(lim.min + s, Math.min(lim.max - s, centre));
  return { centre: c, swing: s, held: c !== centre || s !== swing };
}

const inRange = (v: number | undefined, lo: number, hi: number, or: number) => (v !== undefined && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : or);

/** What the gesture would write. Call gestureProblem first: with a problem the plan is empty. */
export function gesturePlan(doc: ProjectDocument, g: Gesture): GesturePlan {
  const fps = doc.settings.fps;
  const t0 = snapTick(g.start, fps);
  const plan: GesturePlan = { tracks: new Map(), range: { start: t0, end: t0 }, held: [] };
  if (gestureProblem(doc, g) !== null) return plan;
  const layer = doc.entities.layers[g.layerId]!;
  const c = doc.entities.characters[layer.characterId!]!;
  const rig = c.rig!;

  if (g.kind === 'talk') {
    const seconds = inRange(g.seconds, GESTURE_RULES.talkSeconds.min, GESTURE_RULES.talkSeconds.max, GESTURE_RULES.talkSeconds.default);
    const first = tickToFrame(t0, fps);
    const last = first + Math.max(1, Math.round(seconds * fps));
    plan.range.end = frameToTick(last, fps);
    for (const set of mouthSets(c)) plan.tracks.set(swapPath(set.setId), [...talkKeys(first, last, set.openId, set.restId)].map(([f, value]) => ({ t: frameToTick(f, fps), value, ease: 'hold' as const })));
    return plan;
  }

  const speed = inRange(g.speed, 0.25, 4, 1);
  const repeats = g.kind === 'wave' ? Math.round(inRange(g.repeats, 1, 20, 3)) : 0;
  const up = GESTURE_RULES.raiseSeconds;
  const cycle = GESTURE_RULES.cycleSeconds;
  const at = (seconds: number) => snapTick(t0 + (seconds * TIMEBASE) / speed, fps);
  const end = at(g.kind === 'point' ? up : up + repeats * cycle + up);
  if (end <= t0) return plan;
  plan.range.end = end;

  const arm = rig.parts[g.armId!]!;
  const fore = g.forearmId ? rig.parts[g.forearmId] : undefined;
  const rest = rigMatrices(rig, undefined, 0);
  const side = sideOf(rig, rest, arm.id) * (g.inward ? -1 : 1);
  const centreOf = (p: RigPartDef): Point => {
    const given = g.centres?.[p.id];
    if (given) return given;
    const img = p.assetId !== undefined ? doc.entities.assets[p.assetId]?.image : undefined;
    return { x: (img?.width ?? 200) / 2, y: (img?.height ?? 200) / 2 };
  };

  /** The part's rotation as it shows at the start, every key counted. */
  const hereOf = (p: RigPartDef) => {
    const keys = layer.anim[partPath(p.id, 'rotation')]?.keys ?? [];
    const offset = keys.length > 0 ? (interpolate(keys, t0) ?? 0) : 0;
    return clampRotation(p, p.rest.rotation + (Number.isFinite(offset) ? offset : 0)).value;
  };
  /** Keys for one part: absolute rotations, stored as offsets from the rest pose. A later key on a frame wins. */
  const write = (p: RigPartDef, keys: readonly (readonly [seconds: number, rotation: number])[]) => {
    const byTime = new Map(keys.map(([s, v]) => [at(s), v]));
    plan.tracks.set(
      partPath(p.id, 'rotation'),
      [...byTime].sort((a, b) => a[0] - b[0]).map(([t, v]) => ({ t, value: Math.round((v - p.rest.rotation) * 10000) / 10000, ease: 'inOut' as const })),
    );
  };
  /** The absolute rotation that turns the part by `turn` degrees outward from how it is drawn. */
  const rotationFor = (p: RigPartDef, turn: number) => p.rest.rotation - side * sense(rest, p) * turn;
  /** The raised rotation and swing, held inside the limits, and the turn outward that really gives. */
  const raise = (p: RigPartDef, turn: number, swing: number) => {
    const f = fit(p, rotationFor(p, turn), swing);
    if (f.held) plan.held.push(p.name);
    return { ...f, turned: -side * sense(rest, p) * (f.centre - p.rest.rotation) };
  };
  const swung = (p: RigPartDef, r: { centre: number; swing: number }) => {
    const out = rotationFor(p, 1) - p.rest.rotation; // the direction of "further up" for this part
    const keys: [number, number][] = [
      [0, hereOf(p)],
      [up, r.centre],
    ];
    for (let n = 0; n < repeats; n++) keys.push([up + (n + 0.25) * cycle, r.centre + out * r.swing], [up + (n + 0.75) * cycle, r.centre - out * r.swing]);
    keys.push([up + repeats * cycle, r.centre], [up + repeats * cycle + up, hereOf(p)]);
    return keys;
  };

  const armDrawn = drawnAngle(rig, rest, arm.id, side, centreOf(arm));
  const armTarget = g.kind === 'point' ? GESTURE_RULES.point : fore ? GESTURE_RULES.waveUpper : GESTURE_RULES.waveArm;
  const upper = raise(arm, armTarget - armDrawn, g.kind === 'wave' && !fore ? GESTURE_RULES.waveSwing : 0);
  if (g.kind === 'point') write(arm, [[0, hereOf(arm)], [up, upper.centre]]);
  else if (!fore) write(arm, swung(arm, upper));
  else
    write(arm, [
      [0, hereOf(arm)],
      [up, upper.centre],
      [up + repeats * cycle, upper.centre],
      [up + repeats * cycle + up, hereOf(arm)],
    ]);
  if (!fore) return plan;

  // The forearm turns with the upper arm, so it needs only the rest of the way.
  const foreDrawn = drawnAngle(rig, rest, fore.id, side, centreOf(fore));
  const foreTarget = g.kind === 'point' ? GESTURE_RULES.point : GESTURE_RULES.waveFore;
  const lower = raise(fore, foreTarget - foreDrawn - upper.turned, g.kind === 'wave' ? GESTURE_RULES.waveSwing : 0);
  if (g.kind === 'point') write(fore, [[0, hereOf(fore)], [up, lower.centre]]);
  else write(fore, swung(fore, lower));
  return plan;
}

/** Writes the tracks' keys on a layer. Their old keys inside the range, both ends included, go; the others stay. */
function replaceKeys(layer: Draft<Layer>, tracks: GesturePlan['tracks'], range: GesturePlan['range'], newId: () => string): void {
  for (const [path, keys] of tracks) {
    const kept = (layer.anim[path]?.keys ?? []).filter((k) => k.t < range.start || k.t > range.end);
    const added = keys.map((k) => ({ id: newId(), ...k }) as Keyframe);
    layer.anim[path] = { keys: [...kept, ...added].sort((a, b) => a.t - b.t) };
  }
}

/** Writes the gesture as keys, as one recipe. Does nothing if there is a problem: the caller checks first. */
export const applyGesture =
  (g: Gesture, newId: () => string): Recipe =>
  (d) => {
    const doc = d as ProjectDocument;
    if (gestureProblem(doc, g) !== null) return;
    const plan = gesturePlan(doc, g);
    replaceKeys(d.entities.layers[g.layerId] as Draft<Layer>, plan.tracks, plan.range, newId);
  };

// ---------- a mouth that follows an audio clip (LIP-03, DEV-222) ----------

export interface ClipMouth {
  clipId: string;
  /** The character layer whose mouth moves. */
  layerId: string;
}

const mouthSetsOf = (doc: ProjectDocument, layer: Layer | undefined) => {
  const c = layer?.characterId !== undefined ? doc.entities.characters[layer.characterId] : undefined;
  return c ? mouthSets(c) : [];
};

/** The character layers with a mouth that can open and shut. */
export const mouthLayers = (doc: ProjectDocument): Layer[] => Object.values(doc.entities.layers).filter((l) => mouthSetsOf(doc, l).length > 0);

/** The layer to offer first for a clip: the speaker's when the clip is a script line's voice, or the first one. */
export function suggestMouthLayer(doc: ProjectDocument, clipId: string): string | undefined {
  const layers = mouthLayers(doc);
  const assetId = doc.entities.audioClips[clipId]?.source.assetId;
  const take = Object.values(doc.entities.takes).find((t) => t.audioAssetId === assetId);
  const speaker = take ? doc.entities.lines[take.lineId]?.speakerId : undefined;
  return (layers.find((l) => speaker !== undefined && l.characterId === speaker) ?? layers[0])?.id;
}

/** Why the mouth cannot follow the clip, or null. */
export function clipMouthProblem(doc: ProjectDocument, m: ClipMouth): string | null {
  if (!doc.entities.audioClips[m.clipId]) return 'The clip no longer exists.';
  if (mouthSetsOf(doc, doc.entities.layers[m.layerId]).length === 0) return 'Needs a character on the timeline with a rest and an open mouth shape.';
  return isLocked(doc, m.layerId) ? 'Locked. Unlock the layer to edit its keys.' : null;
}

/** The clip's own time: its end belongs to what comes after it. */
const clipRange = (doc: ProjectDocument, clipId: string) => {
  const c = doc.entities.audioClips[clipId]!;
  return { start: c.start, end: c.start + c.duration - 1 };
};

/** How many mouth keys are in the clip's time now, which adding would replace. */
export function clipMouthKeys(doc: ProjectDocument, m: ClipMouth): number {
  if (!doc.entities.audioClips[m.clipId]) return 0;
  const { start, end } = clipRange(doc, m.clipId);
  const layer = doc.entities.layers[m.layerId];
  return mouthSetsOf(doc, layer).reduce((n, s) => n + (layer!.anim[swapPath(s.setId)]?.keys ?? []).filter((k) => k.t >= start && k.t <= end).length, 0);
}

/** Whether the mouth would open at all in the clip. */
export const clipHasSound = (doc: ProjectDocument, clipId: string, sound: SoundPeaks): boolean => {
  const clip = doc.entities.audioClips[clipId];
  return clip !== undefined && mouthChanges(sound, clip, doc.settings.fps).some((c) => c.open);
};

/**
 * Moves the layer's mouth with the clip's sound, as hold keys. Only mouth keys in the clip's time are replaced. The
 * keys do not follow the clip afterwards. Does nothing if there is a problem or no sound: the caller checks first.
 */
export const applyClipMouth =
  (m: ClipMouth, sound: SoundPeaks, newId: () => string): Recipe =>
  (d) => {
    const doc = d as ProjectDocument;
    if (clipMouthProblem(doc, m) !== null || !clipHasSound(doc, m.clipId, sound)) return;
    const { fps } = doc.settings;
    const layer = d.entities.layers[m.layerId] as Draft<Layer>;
    const changes = mouthChanges(sound, doc.entities.audioClips[m.clipId]!, fps);
    const tracks: GesturePlan['tracks'] = new Map(
      mouthSetsOf(doc, layer as Layer).map((s) => [swapPath(s.setId), changes.map((c) => ({ t: frameToTick(c.frame, fps), value: c.open ? s.openId : s.restId, ease: 'hold' as const }))]),
    );
    replaceKeys(layer, tracks, clipRange(doc, m.clipId), newId);
  };

// ---------- the mouth set (CHAR-12) ----------

export interface MouthSetInput {
  characterId: string;
  /** The part cut as the mouth: its image becomes the rest shape. */
  partId: string;
  /** The open shape, an image of the same size as the rest image, so both sit in the same place. */
  open: Asset;
  ids: { set: string; rest: string; open: string };
}

export function mouthSetProblem(doc: ProjectDocument, input: MouthSetInput): string | null {
  const c = doc.entities.characters[input.characterId];
  const part = c?.rig?.parts[input.partId];
  if (!c?.rig || !part) return 'That part no longer exists.';
  if (part.swapSetId !== undefined || part.assetId === undefined) return `“${part.name}” already shows a set of images.`;
  if (Object.values(c.rig.swapSets).some((s) => s.slot === 'mouth')) return `“${c.name}” already has a mouth set.`;
  const rest = doc.entities.assets[part.assetId]?.image;
  const open = input.open.image;
  if (!rest || !open || rest.width !== open.width || rest.height !== open.height) return 'The open shape must be the same size as the mouth’s image.';
  return null;
}

/** Makes the part show a mouth set of two shapes, rest and open, as one undo step. */
export const addMouthSet =
  (input: MouthSetInput): Recipe =>
  (d) => {
    const doc = d as ProjectDocument;
    if (mouthSetProblem(doc, input) !== null) return;
    const rest = doc.entities.characters[input.characterId]!.rig!.parts[input.partId]!.assetId!;
    d.entities.assets[input.open.id] = { ...input.open } as Draft<Asset>;
    addSwapSet(
      input.characterId,
      {
        set: { id: input.ids.set, slot: 'mouth', name: 'Mouth' },
        variants: [
          { id: input.ids.rest, name: 'Rest', assetId: rest, mouthShape: 'rest' },
          { id: input.ids.open, name: 'Open', assetId: input.open.id, mouthShape: 'AI' },
        ],
        part: { partId: input.partId },
      },
      d.entities.assets,
    )(d);
  };
