// Timeline, key and playback workflows (DEV-047, DEV-081, DEV-090). Each edit is one named command in the
// project store (TIME-05); locked layers refuse every edit path (DD-17).
import {
  addKeys,
  clipAt,
  correctRange,
  deleteClips,
  deleteKeys,
  keyMoveProblem,
  keysOf,
  MAX_PASTE_KEYS,
  copyKeys,
  moveKeys,
  pastePlan,
  pasteKeys,
  propsFor,
  removeKeysAt,
  scaleKeys,
  scalePlan,
  setKeyEase,
  setRange,
  setSpans,
  spanProblem,
  splitClip,
  splitProblem,
  type ClipKey,
  type KeyRef,
  type PasteTarget,
  type BakeKind,
  bakeEase,
  bakePlan,
  skipText,
  closeGap,
  closeGapPlan,
  rippleDelete,
  ripplePlan,
  rippleTrim,
  rippleTrimPlan,
  type TrimPlan,
} from '../../../shared/commands';
import type { Ease, LayerProp } from '../../../shared/evaluator';
import { TIMEBASE, type ProjectDocument } from '../../../shared/schema';
import { frameToTick, lastFrameTick, projectDuration, snapTick, tickToFrame, timecode } from '../../../shared/time';
import { useProjectStore } from '../../state/projectStore';
import { toast } from '../../state/toastStore';
import { commandToast } from '../../state/projectActions';
import { createTransport, type Transport } from '../../playback/transport';
import { audioEngine } from '../../audio/engine';
import { useEditorStore } from './editorStore';
import { deleteSelection, labelFor, layerName, newId, refuseLocked } from './editorActions';
import { deleteAudio, nudgeAudio, selectedAudio, splitAudioAtPlayhead } from './audioActions';

const project = () => useProjectStore.getState();
const editor = () => useEditorStore.getState();

const say = (title: string): void => void toast({ tone: 'info', title });
const frame = (doc: ProjectDocument) => TIMEBASE / doc.settings.fps;

// ---------- playhead and transport ----------

/** Moves the playhead to a frame inside the project. A seek stops playback, so the playhead stays where it was put. */
export function seek(tick: number): void {
  const doc = project().doc;
  if (!doc) return;
  if (editor().playing) pause();
  const t = Math.max(0, Math.min(lastFrameTick(doc), snapTick(tick, doc.settings.fps)));
  editor().setPlayhead(t);
}

/** A seek from a key or a button: also tells a screen reader where the playhead is. */
export function seekTo(tick: number): void {
  seek(tick);
  const doc = project().doc;
  if (doc) editor().announce(`Playhead ${timecode(editor().playhead, doc.settings.fps)}`);
}

export function stepFrames(n: number): void {
  const doc = project().doc;
  if (!doc) return;
  const f = tickToFrame(editor().playhead, doc.settings.fps) + n;
  seekTo(frameToTick(Math.max(0, f), doc.settings.fps));
}

export const stepSeconds = (n: number): void => {
  const doc = project().doc;
  if (doc) stepFrames(Math.round(n * doc.settings.fps));
};

let transport: Transport | null = null;

/** Playback runs over the in/out range when looping with a range (RA-07), otherwise over the project. */
function bounds(): { start: number; end: number } {
  const doc = project().doc;
  if (!doc) return { start: 0, end: 0 };
  if (editor().loop && doc.range) return { start: doc.range.in, end: doc.range.out };
  return { start: 0, end: projectDuration(doc) };
}

function ensureTransport(): Transport | null {
  const doc = project().doc;
  if (!doc) return null;
  const fps = doc.settings.fps;
  if (transport && (transport as Transport & { fps?: number }).fps === fps) return transport;
  transport?.stop();
  const t = createTransport({
    fps,
    bounds,
    loop: () => editor().loop,
    rate: () => editor().rate,
    playhead: () => editor().playhead,
    setPlayhead: (tick) => editor().setPlayhead(tick),
    stopped: () => editor().setPlaying(false),
    // The audio output clock leads at normal speed (DEC-022); other speeds are silent on the timer (DEC-043).
    clockFor: (tick, rate) => {
      const d = project().doc;
      return d ? audioEngine.play(d, tick, bounds().end, rate) : undefined;
    },
    halted: () => audioEngine.stop(),
  });
  transport = Object.assign(t, { fps });
  return transport;
}

export function play(rate = 1): void {
  const t = ensureTransport();
  if (!t) return;
  editor().setPlaying(true, rate);
  t.play();
}

export function pause(): void {
  transport?.stop();
  if (editor().playing) editor().setPlaying(false);
}

export const togglePlay = (): void => (editor().playing ? pause() : play(1));

/** Alt+L and Alt+J (DD-08): each press doubles the speed in that direction, up to 4×. */
export function shuttle(direction: 1 | -1): void {
  const { playing, rate } = editor();
  const next = playing && Math.sign(rate) === direction ? Math.min(4, Math.abs(rate) * 2) * direction : direction;
  editor().setPlaying(true, next);
  ensureTransport()?.play();
  editor().announce(`Playing ${next < 0 ? 'backwards ' : ''}at ${Math.abs(next)}×`);
}

export function stopTransport(): void {
  transport?.stop();
  transport = null;
  audioEngine.stop();
}

// An edit, or a decode that finishes, during playback: the sound from the next moment follows the document.
useProjectStore.subscribe((s, prev) => {
  if (s.doc && s.doc !== prev.doc && audioEngine.playing) audioEngine.reschedule(s.doc);
});
audioEngine.onChange(() => {
  const d = project().doc;
  if (d && audioEngine.playing) audioEngine.reschedule(d);
});

// ---------- range (TIME-04) ----------

function applyRange(proposed: { in: number; out: number }, label: string): void {
  const doc = project().doc;
  if (!doc) return;
  const r = correctRange(doc, proposed, frame(doc));
  if (!r) return;
  if (doc.range && doc.range.in === r.range.in && doc.range.out === r.range.out) return;
  project().apply(label, setRange(r.range));
  const fps = doc.settings.fps;
  if (r.message) toast({ tone: 'warning', title: 'Range corrected', detail: `${r.message} Now ${timecode(r.range.in, fps)} to ${timecode(r.range.out, fps)}.` });
  editor().announce(`Range ${timecode(r.range.in, fps)} to ${timecode(r.range.out, fps)}`);
}

export function setInPoint(): void {
  const doc = project().doc;
  if (!doc) return;
  const t = editor().playhead;
  applyRange({ in: t, out: doc.range?.out ?? projectDuration(doc) }, 'Set in point');
}

export function setOutPoint(): void {
  const doc = project().doc;
  if (!doc) return;
  // Out is the end of the playhead's frame, so the frame under the playhead is inside the range.
  const t = editor().playhead + frame(doc);
  applyRange({ in: doc.range?.in ?? 0, out: Math.round(t) }, 'Set out point');
}

export function setRangeTo(proposed: { in: number; out: number }): void {
  applyRange(proposed, 'Set range');
}

export function clearRange(): void {
  const doc = project().doc;
  if (!doc?.range) return;
  project().apply('Clear range', setRange(null));
  editor().announce('Range cleared');
}

// ---------- keys (ANIM-03) ----------

/** K and the inspector's key button: keys every property of the selected layers at the playhead. */
export function addKeyAtPlayhead(props?: readonly LayerProp[]): void {
  const doc = project().doc;
  if (!doc) return;
  const ids = editor().selection.filter((id) => doc.entities.layers[id]);
  if (ids.length === 0) return say('Select a layer to add a keyframe');
  if (refuseLocked(doc, ids)) return;
  const t = editor().playhead;
  const label = props?.length === 1 ? `Add ${props[0]} key to “${layerName(doc, ids[0]!)}”` : labelFor('Add keys to', doc, ids);
  project().apply(label, (d) => {
    for (const id of ids) {
      const l = d.entities.layers[id];
      if (l) addKeys(id, props ?? propsFor(l), t, () => newId('key'))(d);
    }
  });
  editor().announce(`Keyframe at ${timecode(t, doc.settings.fps)}`);
}

export function removeKeyAtPlayhead(layerId: string, props: readonly LayerProp[]): void {
  const doc = project().doc;
  if (!doc || refuseLocked(doc, [layerId])) return;
  project().apply(`Remove ${props.length === 1 ? props[0] : ''} key from “${layerName(doc, layerId)}”`.replace('  ', ' '), removeKeysAt(layerId, props, editor().playhead));
}

/** [ and ]: the previous or next key of the selected layers (or of every layer). */
export function jumpKey(direction: 1 | -1): void {
  const doc = project().doc;
  if (!doc) return;
  const sel = editor().selection.filter((id) => doc.entities.layers[id]);
  const times = [...new Set(keysOf(doc, sel.length ? sel : Object.keys(doc.entities.layers)).map((k) => k.t))].sort((a, b) => a - b);
  const t = editor().playhead;
  const next = direction > 0 ? times.find((x) => x > t) : [...times].reverse().find((x) => x < t);
  if (next === undefined) return say(direction > 0 ? 'No later keyframe' : 'No earlier keyframe');
  seekTo(next);
}

/** Alt+, and Alt+. (INTERACTION_SPEC §5) move the selected keys by one frame. */
export function nudgeKeys(frames: number): void {
  const doc = project().doc;
  const keys = editor().keys;
  if (!doc || keys.length === 0) return;
  if (refuseLocked(doc, [...new Set(keys.map((k) => k.layerId))])) return;
  const delta = Math.round(frames * frame(doc));
  const problem = keyMoveProblem(doc, keys, delta);
  if (problem) return say(problem);
  project().apply(keys.length === 1 ? 'Move key' : `Move ${keys.length} keys`, moveKeys(keys, delta), { mergeKey: `keys:${keys.map((k) => k.keyId).join(',')}` });
}

/** Sets the ease of the keys. `mergeKey` joins a run of steps (the graph's arrow keys) into one undo entry. */
export function setEaseFor(keys: readonly KeyRef[], ease: Ease, label = 'Set ease', mergeKey?: string): void {
  const doc = project().doc;
  if (!doc || keys.length === 0) return;
  if (refuseLocked(doc, [...new Set(keys.map((k) => k.layerId))])) return;
  project().apply(label, setKeyEase(keys, ease), mergeKey === undefined ? undefined : { mergeKey });
}

/**
 * The Inspector's Bake bounce and Bake elastic (ANIM-09): ordinary keys between each key at the playhead and its
 * next, and the first key's ease changed. One undo step. The result is said in a toast, which a screen reader
 * announces; nothing else speaks it.
 */
export function bakeEaseFor(keys: readonly KeyRef[], kind: BakeKind): boolean {
  const doc = project().doc;
  if (!doc || keys.length === 0) return false;
  if (refuseLocked(doc, [...new Set(keys.map((k) => k.layerId))])) return false;
  const plan = bakePlan(doc, keys, kind);
  if (plan.problem !== null) {
    toast({ tone: 'warning', title: `${kind === 'bounce' ? 'Bounce' : 'Elastic'} not baked`, detail: plan.problem });
    return false;
  }
  const name = layerName(doc, keys[0]!.layerId);
  if (!project().apply(`Bake ${kind} on “${name}” (changes the first key's ease)`, bakeEase(keys, kind, () => newId('key')))) return false;
  const n = plan.items.length;
  const skipped = skipText(plan.skipped);
  toast({
    tone: 'success',
    title: `Baked ${kind} on “${name}”`,
    detail: `${n} segment${n === 1 ? '' : 's'}, ${plan.added} keys added, the ${n === 1 ? "first key's" : "first keys'"} ease changed${skipped ? `; skipped: ${skipped}` : ''}${plan.limited ? '; values past the limit are held at it' : ''}.`,
  });
  return true;
}

// ---------- key copy, paste, duplicate and scale (TIME-08) ----------

const keyWord = (n: number) => (n === 1 ? 'key' : 'keys');

/** The selected keys that are still in the document. */
function selectedKeys(doc: ProjectDocument): KeyRef[] {
  return editor().keys.filter((k) => doc.entities.layers[k.layerId]?.anim[k.prop]?.keys.some((x) => x.id === k.keyId));
}

/** A copy or duplicate of more keys than one paste may write is refused up front, so a copy can always be pasted. */
function tooMany(n: number): true {
  toast({ tone: 'warning', title: 'Too many keys', detail: `One copy or paste holds at most ${MAX_PASTE_KEYS} keys; ${n} are selected. Select fewer.` });
  return true;
}

/** Mod+C and the Edit menu: copies the selected keys into the editor's own clipboard. False when none are selected. */
export function copySelectedKeys(): boolean {
  const doc = project().doc;
  if (!doc) return false;
  const clip = copyKeys(doc, selectedKeys(doc));
  if (clip.length === 0) return false;
  if (clip.length > MAX_PASTE_KEYS) return tooMany(clip.length);
  editor().setClipboard(clip);
  say(`Copied ${clip.length} ${keyWord(clip.length)}`);
  editor().announce(`Copied ${clip.length} ${keyWord(clip.length)}`);
  return true;
}

/** Each layer the copied keys came from receives its own keys. A layer that is gone stays, so its keys count as skipped. */
function sourceTargets(clip: readonly ClipKey[]): PasteTarget[] {
  return [...new Set(clip.map((c) => c.layerId))].map((layerId) => ({ layerId, keys: clip.filter((c) => c.layerId === layerId) }));
}

/** Runs one paste: refuses on a lock or a problem, tells what was skipped, and selects the keys it wrote. */
function paste(doc: ProjectDocument, targets: PasteTarget[], verb: string): boolean {
  const layerIds = targets.map((t) => t.layerId).filter((id) => doc.entities.layers[id]);
  if (layerIds.length === 0) {
    say('The layers the keys came from are gone. Select a layer to paste onto.');
    return false;
  }
  if (refuseLocked(doc, layerIds)) return false;
  const at = editor().playhead;
  const plan = pastePlan(doc, targets, at);
  if (plan.problem !== null) {
    toast({ tone: 'warning', title: 'Nothing pasted', detail: plan.problem });
    return false;
  }
  const n = plan.items.length;
  const label = layerIds.length === 1 ? `${verb} ${n} ${keyWord(n)} onto “${layerName(doc, layerIds[0]!)}”` : `${verb} ${n} ${keyWord(n)} onto ${layerIds.length} layers`;
  if (!project().apply(label, pasteKeys(targets, at, () => newId('key')))) return false;
  // Select what was written, found again by place: replaced keys have new IDs.
  const written = project().doc;
  const made: KeyRef[] = [];
  for (const item of plan.items) {
    const key = written?.entities.layers[item.layerId]?.anim[item.prop]?.keys.find((k) => k.t === item.t);
    if (key) made.push({ layerId: item.layerId, prop: item.prop, keyId: key.id });
  }
  editor().selectKeys(made);
  const where = timecode(at, doc.settings.fps);
  if (plan.skipped > 0) {
    toast({ tone: 'warning', title: `${verb === 'Paste' ? 'Pasted' : 'Duplicated'} ${n} ${keyWord(n)}, skipped ${plan.skipped}`, detail: 'A skipped key is for a property, part or swap set the layer does not have.' });
  } else {
    commandToast({ tone: 'success', title: `${verb === 'Paste' ? 'Pasted' : 'Duplicated'} ${n} ${keyWord(n)} at ${where}` });
  }
  editor().announce(`${verb === 'Paste' ? 'Pasted' : 'Duplicated'} ${n} ${keyWord(n)} at ${where}`);
  return true;
}

/**
 * Mod+V and the Edit menu: puts the copied keys at the playhead, the earliest at the playhead. Keys copied from one
 * layer go onto each selected layer (or back onto that layer when none is selected); keys copied from several layers
 * go back onto their own layers. False when nothing is copied.
 */
export function pasteCopiedKeys(): boolean {
  const doc = project().doc;
  const clip = editor().clipboard;
  if (!doc || clip.length === 0) return false;
  const sources = new Set(clip.map((c) => c.layerId));
  const selected = editor().selection.filter((id) => doc.entities.layers[id]);
  const targets: PasteTarget[] = sources.size === 1 && selected.length > 0 ? selected.map((layerId) => ({ layerId, keys: clip })) : sourceTargets(clip);
  paste(doc, targets, 'Paste');
  return true;
}

/** Mod+D on keys: copies the selected keys and pastes them at the playhead on their own layers. False when none are selected. */
export function duplicateSelectedKeys(): boolean {
  const doc = project().doc;
  if (!doc) return false;
  const clip = copyKeys(doc, selectedKeys(doc));
  if (clip.length === 0) return false;
  if (clip.length > MAX_PASTE_KEYS) return tooMany(clip.length);
  // The clipboard changes only when the duplicate was made.
  if (paste(doc, sourceTargets(clip), 'Duplicate')) editor().setClipboard(clip);
  return true;
}

/** The Inspector's scale field: the gaps between the selected keys times `percent` / 100, about the earliest key. */
export function scaleSelectedKeys(percent: number): boolean {
  const doc = project().doc;
  if (!doc) return false;
  const keys = selectedKeys(doc);
  if (keys.length === 0) {
    say('Select keys in the timeline to scale them');
    return false;
  }
  if (refuseLocked(doc, [...new Set(keys.map((k) => k.layerId))])) return false;
  const fps = doc.settings.fps;
  const plan = scalePlan(doc, keys, percent / 100, fps);
  if (plan.problem !== null) {
    toast({ tone: 'warning', title: 'Keys not scaled', detail: plan.problem });
    return false;
  }
  if (!plan.changed) {
    say('The keys already have that spacing');
    return false;
  }
  const shown = Math.round(percent * 100) / 100;
  const ok = project().apply(`Scale ${keys.length} ${keyWord(keys.length)} in time to ${shown} %`, scaleKeys(keys, percent / 100, fps));
  if (ok) editor().announce(`Scaled ${keys.length} ${keyWord(keys.length)} to ${shown} %`);
  return ok;
}

/** The keys of a layer at the playhead. */
export function keysAtPlayhead(doc: ProjectDocument, layerId: string): KeyRef[] {
  const t = editor().playhead;
  return keysOf(doc, [layerId])
    .filter((k) => k.t === t)
    .map(({ layerId: l, prop, keyId }) => ({ layerId: l, prop, keyId }));
}

// ---------- clips (TIME-02) ----------

/** S: splits the selected clips, or every clip of the selected layers, under the playhead. */
export function splitAtPlayhead(): void {
  const doc = project().doc;
  if (!doc) return;
  const t = editor().playhead;
  if (splitAudioAtPlayhead(selectedAudio(doc), editor().audioTrack ?? undefined)) return;
  const sel = editor().selection.filter((id) => doc.entities.layers[id]);
  const fromClips = editor().clips.map((id) => doc.entities.clips[id]).filter((c) => c && c.start < t && t < c.start + c.duration);
  const clips = fromClips.length ? fromClips : sel.map((id) => clipAt(doc, id, t)).filter((c) => c);
  if (clips.length === 0) return say('Put the playhead over a clip to split it');
  if (refuseLocked(doc, clips.map((c) => c!.layerId))) return;
  for (const c of clips) {
    const problem = splitProblem(doc, c!.id, t, frame(doc));
    if (problem) return say(problem);
  }
  const made: string[] = [];
  project().apply(clips.length === 1 ? `Split clip of “${layerName(doc, clips[0]!.layerId)}”` : `Split ${clips.length} clips`, (d) => {
    for (const c of clips) {
      const id = newId('clip');
      made.push(id);
      splitClip(c!.id, t, id)(d);
    }
  });
  editor().selectClips(made);
  editor().announce(`Split at ${timecode(t, doc.settings.fps)}`);
}

/** Alt+← and Alt+→ on selected clips: one frame, or a second with Shift. */
export function nudgeClips(frames: number): void {
  const doc = project().doc;
  if (!doc) return;
  const audio = selectedAudio(doc);
  if (audio.length > 0) return nudgeAudio(audio, frames);
  const ids = editor().clips.filter((id) => doc.entities.clips[id]);
  if (ids.length === 0) return;
  if (refuseLocked(doc, ids.map((id) => doc.entities.clips[id]!.layerId))) return;
  const delta = Math.round(frames * frame(doc));
  const spans = ids.map((id) => ({ id, start: doc.entities.clips[id]!.start + delta, duration: doc.entities.clips[id]!.duration }));
  const problem = spanProblem(doc, spans, frame(doc));
  if (problem) return say(problem);
  project().apply(ids.length === 1 ? 'Move clip' : `Move ${ids.length} clips`, setSpans(spans), { mergeKey: `clips:${ids.join(',')}` });
}

const RIPPLE_NOTE = 'Keys and audio did not move.';

/** A refusal is shown as a message and announced, so a screen reader hears it too (DEV-192 proposal §3). */
function refuse(message: string): false {
  say(message);
  editor().announce(message);
  return false;
}

/** The layers a clip action means: the selected layers and the layers of the selected clips. */
function clipTargets(doc: ProjectDocument): string[] {
  const fromClips = editor().clips.map((id) => doc.entities.clips[id]?.layerId);
  return [...new Set([...editor().selection, ...fromClips])].filter((id): id is string => id !== undefined && !!doc.entities.layers[id]);
}

/**
 * Ripple delete (TIME-09): deletes the selected layer clips and moves each later clip on the same track earlier by
 * the removed length. Keys, audio clips, other tracks and the range stay. Refused, with a message and no change:
 * nothing selected, audio clips selected, a locked layer.
 */
export function rippleDeleteSelected(): boolean {
  const doc = project().doc;
  if (!doc) return false;
  if (selectedAudio(doc).length > 0) return refuse('Ripple delete works on layer clips; audio clips do not move.');
  const plan = ripplePlan(doc, editor().clips, frame(doc));
  if (plan.problem) return refuse(plan.problem);
  if (refuseLocked(doc, plan.layers)) {
    editor().announce('A locked track: nothing changed');
    return false;
  }
  const n = plan.deleted.length;
  const label = n === 1 ? `Ripple delete clip of “${layerName(doc, plan.layers[0]!)}”` : `Ripple delete ${n} clips`;
  if (!project().apply(label, rippleDelete(plan))) return false;
  editor().selectClips([]);
  const moved = plan.spans.length;
  commandToast({
    tone: 'success',
    title: n === 1 ? 'Ripple deleted clip' : `Ripple deleted ${n} clips`,
    detail: `${moved > 0 ? `${moved} later ${moved === 1 ? 'clip' : 'clips'} on the same track moved earlier.` : 'No later clips to move.'} ${RIPPLE_NOTE}`,
  });
  editor().announce(`${label}. ${RIPPLE_NOTE}`);
  return true;
}

export const rippleTrimLabel = (doc: ProjectDocument, layerId: string): string => `Ripple trim clip of “${layerName(doc, layerId)}”`;

/**
 * The message and the announcement after a ripple trim, from the menu or from a drag (TIME-10 AC5). `stopped` is
 * why a drag went no further: it becomes the title of the one message, so it does not replace the result and Undo.
 */
export function reportRippleTrim(label: string, plan: TrimPlan, stopped: string | null = null): void {
  const { moved, delta } = plan;
  const what =
    moved > 0 ? `${moved} later ${moved === 1 ? 'clip' : 'clips'} on the same track moved ${delta < 0 ? 'earlier' : 'later'}.` : 'No later clips to move.';
  commandToast({ tone: stopped ? 'warning' : 'success', title: stopped ?? 'Ripple trimmed clip', detail: `${what} ${RIPPLE_NOTE}` });
  editor().announce(`${label}. ${RIPPLE_NOTE}`);
}

/**
 * The clip and new length for "Ripple trim end to playhead", or null when the item does not apply: exactly one
 * layer clip selected and the playhead at or after its start. The new end is the end of the playhead's frame, as
 * for Set Out, so that frame stays in the clip and the end of the project can be reached.
 */
export function rippleTrimTarget(doc: ProjectDocument): { clipId: string; duration: number } | null {
  const ids = editor().clips;
  const c = ids.length === 1 ? doc.entities.clips[ids[0]!] : undefined;
  const t = editor().playhead;
  if (!c || t < c.start) return null;
  const duration = Math.round(t + frame(doc)) - c.start;
  return duration === c.duration ? null : { clipId: c.id, duration };
}

/** Ripple trim from the Edit menu, the route that needs no drag (TIME-10). Refused: a locked layer, a later clip pushed past the end. */
export function rippleTrimToPlayhead(): boolean {
  const doc = project().doc;
  if (!doc) return false;
  const target = rippleTrimTarget(doc);
  // The playhead can move while the menu is open (playback), so the item may no longer apply.
  if (!target) return refuse('Select one clip and put the playhead in or after it, away from its current end.');
  const { layerId } = doc.entities.clips[target.clipId]!;
  if (refuseLocked(doc, [layerId])) {
    editor().announce('A locked track: nothing changed');
    return false;
  }
  const plan = rippleTrimPlan(doc, target.clipId, target.duration, frame(doc));
  if (plan.problem) return refuse(plan.problem);
  const label = rippleTrimLabel(doc, layerId);
  if (!project().apply(label, rippleTrim(plan))) return false;
  reportRippleTrim(label, plan);
  return true;
}

/** Why Close gap would do nothing at the playhead now, or null when it can act (for the Edit menu). */
export function closeGapProblem(doc: ProjectDocument): string | null {
  const targets = clipTargets(doc);
  return closeGapPlan(doc, targets, editor().playhead, frame(doc)).problem;
}

/**
 * Close gap (TIME-09): on each selected layer (or layer of a selected clip) with the playhead inside a gap, moves the
 * next clip and all later ones earlier by the gap. A locked track refuses the whole action.
 */
export function closeGapAtPlayhead(): boolean {
  const doc = project().doc;
  if (!doc) return false;
  const targets = clipTargets(doc);
  if (targets.length === 0) return refuse('Select a track to close a gap on.');
  if (refuseLocked(doc, targets)) {
    editor().announce('A locked track: nothing changed');
    return false;
  }
  const plan = closeGapPlan(doc, targets, editor().playhead, frame(doc));
  if (plan.problem) return refuse(plan.problem);
  const n = plan.gaps.length;
  const label = n === 1 ? `Close gap on “${layerName(doc, plan.gaps[0]!.layerId)}”` : `Close gap on ${n} tracks`;
  if (!project().apply(label, closeGap(plan))) return false;
  const frames = n === 1 ? Math.max(1, Math.round(plan.gaps[0]!.length / frame(doc))) : 0;
  const skipped = plan.skipped > 0 ? ` ${plan.skipped} ${plan.skipped === 1 ? 'track' : 'tracks'} skipped (no gap at the playhead).` : '';
  commandToast({
    tone: 'success',
    title: n === 1 ? `Closed a gap of ${frames} ${frames === 1 ? 'frame' : 'frames'} on “${layerName(doc, plan.gaps[0]!.layerId)}”` : `Closed ${n} gaps`,
    detail: `Later clips on the same track moved earlier. ${RIPPLE_NOTE}${skipped}`,
  });
  editor().announce(`${label}. ${RIPPLE_NOTE}`);
  return true;
}

/** Delete: keys first, then clips, then layers (the design's order). */
export function deleteAny(): void {
  const doc = project().doc;
  if (!doc) return;
  const keys = editor().keys.filter((k) => doc.entities.layers[k.layerId]?.anim[k.prop]?.keys.some((x) => x.id === k.keyId));
  if (keys.length > 0) {
    if (refuseLocked(doc, [...new Set(keys.map((k) => k.layerId))])) return;
    if (project().apply(keys.length === 1 ? 'Delete key' : `Delete ${keys.length} keys`, deleteKeys(keys)))
      commandToast({ tone: 'success', title: keys.length === 1 ? 'Deleted key' : `Deleted ${keys.length} keys` });
    editor().selectKeys([]);
    return;
  }
  const audio = selectedAudio(doc);
  if (audio.length > 0) return deleteAudio(audio);
  const clips = editor().clips.filter((id) => doc.entities.clips[id]);
  if (clips.length > 0) {
    if (refuseLocked(doc, clips.map((id) => doc.entities.clips[id]!.layerId))) return;
    if (project().apply(clips.length === 1 ? 'Delete clip' : `Delete ${clips.length} clips`, deleteClips(clips)))
      commandToast({ tone: 'success', title: clips.length === 1 ? 'Deleted clip' : `Deleted ${clips.length} clips` });
    editor().selectClips([]);
    return;
  }
  deleteSelection();
}

export function toggleSnap(): void {
  const on = !editor().snap;
  editor().setSnap(on);
  editor().announce(on ? 'Snapping on' : 'Snapping off');
}

export function toggleLoop(): void {
  const on = !editor().loop;
  editor().setLoop(on);
  editor().announce(on ? 'Loop on' : 'Loop off');
}

export function toggleMode(): void {
  const next = editor().mode === 'camera' ? 'stage' : 'camera';
  editor().setMode(next);
  editor().announce(next === 'camera' ? 'Camera view' : 'Stage view');
}
