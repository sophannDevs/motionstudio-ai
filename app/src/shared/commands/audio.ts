// Audio track and clip commands (AUDIO-02, TIME-01 AC3). Checks are pure functions that name the problem; the
// recipes apply an edit as one undo step. Clips stay on their track, inside their source and inside the project,
// and do not overlap on a track (the rules of DEC-043 for clips).
import type { Draft } from 'immer';
import type { Asset, ProjectDocument } from '../schema';
import { projectDuration } from '../time';

type Doc = Draft<ProjectDocument>;
type Recipe = (d: Doc) => void;
export type AudioTrack = ProjectDocument['entities']['audioTracks'][string];
export type AudioClip = ProjectDocument['entities']['audioClips'][string];
export type AudioTrackKind = AudioTrack['kind'];

export const AUDIO_TRACK_NAMES: Record<AudioTrackKind, string> = { voiceover: 'Voiceover', music: 'Music', sfx: 'Sound effects' };

export interface AudioSpan {
  id: string;
  start: number;
  duration: number;
  trimIn: number;
}

export function audioClipsOf(doc: ProjectDocument, trackId: string): AudioClip[] {
  return Object.values(doc.entities.audioClips)
    .filter((c) => c.audioTrackId === trackId)
    .sort((a, b) => a.start - b.start);
}

/** The source length of a clip in ticks, or Infinity when the asset's length is unknown. */
export function sourceLength(doc: ProjectDocument, c: Pick<AudioClip, 'source'>): number {
  return doc.entities.assets[c.source.assetId]?.audio?.duration ?? Infinity;
}

/** Why these spans cannot be applied, or null. */
export function audioSpanProblem(doc: ProjectDocument, spans: readonly AudioSpan[], minDuration: number): string | null {
  const end = projectDuration(doc);
  const next = new Map(spans.map((s) => [s.id, s]));
  const tracks = new Set<string>();
  for (const s of spans) {
    const c = doc.entities.audioClips[s.id];
    if (!c) return 'That clip no longer exists.';
    if (s.start < 0) return 'A clip cannot start before 0.';
    if (s.duration < minDuration) return 'A clip must be at least one frame long.';
    if (s.start + s.duration > end) return 'A clip cannot run past the end of the project.';
    if (s.trimIn < 0 || s.trimIn + s.duration > sourceLength(doc, c)) return 'A clip cannot run past the end of its audio file.';
    tracks.add(c.audioTrackId);
  }
  for (const t of tracks) {
    const list = audioClipsOf(doc, t)
      .map((c) => next.get(c.id) ?? c)
      .sort((a, b) => a.start - b.start);
    for (let i = 1; i < list.length; i++) if (list[i]!.start < list[i - 1]!.start + list[i - 1]!.duration) return 'Clips on one track cannot overlap.';
  }
  return null;
}

export const setAudioSpans =
  (spans: readonly AudioSpan[]): Recipe =>
  (d) => {
    for (const s of spans) {
      const c = d.entities.audioClips[s.id];
      if (!c) continue;
      c.start = s.start;
      c.duration = s.duration;
      c.trimIn = s.trimIn;
      // Fades never outlast the clip.
      if (c.fadeIn + c.fadeOut > c.duration) {
        c.fadeIn = Math.min(c.fadeIn, Math.floor(c.duration / 2));
        c.fadeOut = Math.min(c.fadeOut, c.duration - c.fadeIn);
      }
    }
  };

export function audioSplitProblem(doc: ProjectDocument, clipId: string, tick: number, minDuration: number): string | null {
  const c = doc.entities.audioClips[clipId];
  if (!c) return 'That clip no longer exists.';
  if (tick - c.start < minDuration || c.start + c.duration - tick < minDuration) return 'Move the playhead inside the clip to split it.';
  return null;
}

/** Splits an audio clip at the tick: the second half continues the source where the first stops. */
export const splitAudioClip =
  (clipId: string, tick: number, newClipId: string): Recipe =>
  (d) => {
    const c = d.entities.audioClips[clipId];
    if (!c) return;
    const cut = tick - c.start;
    const second: AudioClip = { ...JSON.parse(JSON.stringify(c)), id: newClipId, start: tick, duration: c.duration - cut, trimIn: c.trimIn + cut, fadeIn: 0 };
    second.fadeOut = Math.min(c.fadeOut, second.duration);
    c.duration = cut;
    c.fadeOut = 0;
    c.fadeIn = Math.min(c.fadeIn, cut);
    d.entities.audioClips[newClipId] = second;
  };

export const deleteAudioClips =
  (ids: readonly string[]): Recipe =>
  (d) => {
    for (const id of ids) delete d.entities.audioClips[id];
  };

export const setAudioClipGain =
  (ids: readonly string[], gainDb: number): Recipe =>
  (d) => {
    const g = Math.max(-60, Math.min(12, gainDb));
    for (const id of ids) {
      const c = d.entities.audioClips[id];
      if (c) c.gainDb = g;
    }
  };

export const setAudioTrack =
  (id: string, change: Partial<Pick<AudioTrack, 'muted' | 'solo' | 'locked' | 'gainDb' | 'name'>>): Recipe =>
  (d) => {
    const t = d.entities.audioTracks[id];
    if (!t) return;
    if (change.gainDb !== undefined) change = { ...change, gainDb: Math.max(-60, Math.min(12, change.gainDb)) };
    Object.assign(t, change);
  };

/** The clip on the track under the tick. */
export function audioClipAt(doc: ProjectDocument, trackId: string, tick: number): AudioClip | undefined {
  return audioClipsOf(doc, trackId).find((c) => c.start <= tick && tick < c.start + c.duration);
}

/**
 * Where an audio asset goes when added at a tick: the first unlocked track of the kind with room for it, or a new
 * track of that kind. The clip lasts the whole file, cut at the project's end. Null when nothing fits.
 */
export function placeAudio(
  doc: ProjectDocument,
  asset: Asset,
  kind: AudioTrackKind,
  at: number,
): { trackId: string | null; start: number; duration: number } | null {
  const end = projectDuration(doc);
  const len = asset.audio?.duration ?? 0;
  const start = Math.max(0, Math.min(at, end - 1));
  const duration = Math.min(len, end - start);
  if (duration <= 0) return null;
  for (const id of doc.order.audioTracks) {
    const t = doc.entities.audioTracks[id];
    if (!t || t.kind !== kind || t.locked) continue;
    const free = audioClipsOf(doc, id).every((c) => c.start + c.duration <= start || start + duration <= c.start);
    if (free) return { trackId: id, start, duration };
  }
  return { trackId: null, start, duration };
}

export interface AddAudioClip {
  clipId: string;
  asset: Asset;
  kind: AudioTrackKind;
  /** An existing track, or the ID for a new one. */
  trackId: string;
  newTrack: boolean;
  start: number;
  duration: number;
}

export function addAudioClip(input: AddAudioClip): Recipe {
  return (d) => {
    if (input.newTrack) {
      const same = d.order.audioTracks.filter((id) => d.entities.audioTracks[id]?.kind === input.kind).length;
      d.entities.audioTracks[input.trackId] = {
        id: input.trackId,
        name: same === 0 ? AUDIO_TRACK_NAMES[input.kind] : `${AUDIO_TRACK_NAMES[input.kind]} ${same + 1}`,
        kind: input.kind,
        muted: false,
        solo: false,
        locked: false,
        gainDb: 0,
        pan: 0,
      };
      d.order.audioTracks.push(input.trackId);
    }
    d.entities.audioClips[input.clipId] = {
      id: input.clipId,
      audioTrackId: input.trackId,
      start: input.start,
      duration: input.duration,
      source: { kind: 'asset', assetId: input.asset.id },
      trimIn: 0,
      gainDb: 0,
      fadeIn: 0,
      fadeOut: 0,
    };
  };
}

/** Removes a track and its clips. */
export const deleteAudioTrack =
  (id: string): Recipe =>
  (d) => {
    for (const c of Object.values(d.entities.audioClips)) if (c.audioTrackId === id) delete d.entities.audioClips[c.id];
    delete d.entities.audioTracks[id];
    d.order.audioTracks = d.order.audioTracks.filter((t) => t !== id);
  };
