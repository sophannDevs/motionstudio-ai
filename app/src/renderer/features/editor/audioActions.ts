// Audio track and clip workflows (DEV-091; AUDIO-02, TIME-01 AC3). Each edit is one named command; a locked audio
// track refuses every edit (DD-17). Audio clips share the timeline's clip selection with visual clips.
import {
  addAudioClip,
  audioClipAt,
  audioSpanProblem,
  audioSplitProblem,
  deleteAudioClips,
  placeAudio,
  setAudioClipGain,
  setAudioSpans,
  setAudioTrack,
  splitAudioClip,
  type AudioSpan,
  type AudioTrackKind,
} from '../../../shared/commands';
import { TIMEBASE, type ProjectDocument } from '../../../shared/schema';
import { timecode } from '../../../shared/time';
import { useProjectStore } from '../../state/projectStore';
import { toast } from '../../state/toastStore';
import { commandToast } from '../../state/projectActions';
import { useEditorStore } from './editorStore';
import { newId } from './editorActions';

const project = () => useProjectStore.getState();
const editor = () => useEditorStore.getState();
const say = (title: string): void => void toast({ tone: 'info', title });
const frame = (doc: ProjectDocument) => TIMEBASE / doc.settings.fps;

export const KIND_LABEL: Record<AudioTrackKind, string> = { voiceover: 'voiceover', music: 'music', sfx: 'sound effect' };

/** The audio clips among the selected clip IDs. */
export const selectedAudio = (doc: ProjectDocument): string[] => editor().clips.filter((id) => doc.entities.audioClips[id]);

/** Refuses with a message when any of these audio tracks is locked. */
export function refuseLockedTracks(doc: ProjectDocument, trackIds: readonly string[]): boolean {
  const locked = [...new Set(trackIds)].map((id) => doc.entities.audioTracks[id]).find((t) => t?.locked);
  if (!locked) return false;
  toast({ tone: 'warning', title: `“${locked.name}” is locked`, detail: 'Unlock the track to edit it.' });
  return true;
}

const tracksOf = (doc: ProjectDocument, ids: readonly string[]) => ids.map((id) => doc.entities.audioClips[id]!.audioTrackId);

/** "Add to timeline" from the asset panel: at the playhead, on a free track of the kind, or a new one. */
export function addAudioToTimeline(assetId: string, kind: AudioTrackKind): string | null {
  const doc = project().doc;
  const asset = doc?.entities.assets[assetId];
  if (!doc || !asset || asset.kind !== 'audio') return null;
  const place = placeAudio(doc, asset, kind, editor().playhead);
  if (!place) {
    say('Move the playhead inside the project to add audio');
    return null;
  }
  const clipId = newId('aclip');
  const trackId = place.trackId ?? newId('atrack');
  const ok = project().apply(
    `Add “${asset.name}” as ${KIND_LABEL[kind]}`,
    addAudioClip({ clipId, asset, kind, trackId, newTrack: place.trackId === null, start: place.start, duration: place.duration }),
  );
  if (!ok) return null;
  editor().select([]);
  editor().selectClips([clipId]);
  editor().announce(`Added “${asset.name}” at ${timecode(place.start, doc.settings.fps)}`);
  return clipId;
}

/** Applies new spans for audio clips, refusing with the reason (the timeline's drag and nudge). */
export function audioSpanCheck(doc: ProjectDocument, spans: readonly AudioSpan[]): string | null {
  return audioSpanProblem(doc, spans, Math.round(frame(doc)));
}

export function nudgeAudio(ids: readonly string[], frames: number): void {
  const doc = project().doc;
  if (!doc || ids.length === 0 || refuseLockedTracks(doc, tracksOf(doc, ids))) return;
  const delta = Math.round(frames * frame(doc));
  const spans = ids.map((id) => {
    const c = doc.entities.audioClips[id]!;
    return { id, start: c.start + delta, duration: c.duration, trimIn: c.trimIn };
  });
  const problem = audioSpanCheck(doc, spans);
  if (problem) return say(problem);
  project().apply(ids.length === 1 ? 'Move audio clip' : `Move ${ids.length} audio clips`, setAudioSpans(spans), { mergeKey: `aclips:${ids.join(',')}` });
}

/** S on audio: the selected audio clips under the playhead, or the clip under it on the selected track. */
export function splitAudioAtPlayhead(ids: readonly string[], trackId?: string): boolean {
  const doc = project().doc;
  if (!doc) return false;
  const t = editor().playhead;
  let clips = ids.map((id) => doc.entities.audioClips[id]).filter((c) => c && c.start < t && t < c.start + c.duration);
  if (clips.length === 0 && trackId) clips = [audioClipAt(doc, trackId, t)].filter((c) => c);
  if (clips.length === 0) return false;
  if (refuseLockedTracks(doc, clips.map((c) => c!.audioTrackId))) return true;
  for (const c of clips) {
    const problem = audioSplitProblem(doc, c!.id, t, frame(doc));
    if (problem) {
      say(problem);
      return true;
    }
  }
  const made: string[] = [];
  project().apply(clips.length === 1 ? 'Split audio clip' : `Split ${clips.length} audio clips`, (d) => {
    for (const c of clips) {
      const id = newId('aclip');
      made.push(id);
      splitAudioClip(c!.id, t, id)(d);
    }
  });
  editor().selectClips(made);
  editor().announce(`Split at ${timecode(t, doc.settings.fps)}`);
  return true;
}

export function deleteAudio(ids: readonly string[]): void {
  const doc = project().doc;
  if (!doc || ids.length === 0 || refuseLockedTracks(doc, tracksOf(doc, ids))) return;
  if (project().apply(ids.length === 1 ? 'Delete audio clip' : `Delete ${ids.length} audio clips`, deleteAudioClips(ids)))
    commandToast({ tone: 'success', title: ids.length === 1 ? 'Deleted audio clip' : `Deleted ${ids.length} audio clips` });
  editor().selectClips([]);
}

export function setClipGain(ids: readonly string[], gainDb: number): void {
  const doc = project().doc;
  if (!doc || ids.length === 0 || refuseLockedTracks(doc, tracksOf(doc, ids))) return;
  project().apply(`Set clip gain to ${gainDb} dB`, setAudioClipGain(ids, gainDb), { mergeKey: `again:${ids.join(',')}` });
}

export function setTrackGain(id: string, gainDb: number): void {
  const doc = project().doc;
  const t = doc?.entities.audioTracks[id];
  if (!doc || !t || refuseLockedTracks(doc, [id])) return;
  project().apply(`Set gain of “${t.name}” to ${gainDb} dB`, setAudioTrack(id, { gainDb }), { mergeKey: `tgain:${id}` });
}

/** Gain limits in dB (schema `Gain`). */
export const GAIN_DB = { min: -60, max: 12 } as const;

/** Mute, solo and lock are track state; lock and unlock always work, the others refuse on a locked track. */
export function toggleTrack(id: string, key: 'muted' | 'solo' | 'locked'): void {
  const doc = project().doc;
  const t = doc?.entities.audioTracks[id];
  if (!doc || !t) return;
  if (key !== 'locked' && refuseLockedTracks(doc, [id])) return;
  const on = !t[key];
  const verb = { muted: on ? 'Mute' : 'Unmute', solo: on ? 'Solo' : 'Unsolo', locked: on ? 'Lock' : 'Unlock' }[key];
  const done = { muted: on ? 'muted' : 'unmuted', solo: on ? 'soloed' : 'no longer soloed', locked: on ? 'locked' : 'unlocked' }[key];
  project().apply(`${verb} “${t.name}”`, setAudioTrack(id, { [key]: on }));
  editor().announce(`“${t.name}” ${done}`);
}
