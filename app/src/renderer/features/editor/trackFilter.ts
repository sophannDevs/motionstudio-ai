// Which timeline tracks a filter shows (TIME-11). View state only: it changes no document field and no selection.
import type { AudioTrack } from '../../../shared/commands';
import type { Layer, ProjectDocument } from '../../../shared/schema';

export type TrackType = 'all' | 'layers' | 'groups' | 'audio' | 'camera';

export interface TrackFilter {
  name: string;
  type: TrackType;
}

export const NO_FILTER: TrackFilter = { name: '', type: 'all' };

export const TRACK_TYPES: readonly { value: TrackType; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'layers', label: 'Layers' },
  { value: 'groups', label: 'Groups' },
  { value: 'audio', label: 'Audio' },
  { value: 'camera', label: 'Camera' },
];

export const isFiltering = (f: TrackFilter): boolean => f.name.trim() !== '' || f.type !== 'all';

/**
 * Ignoring case and the spaces around the typed text. Both sides are normalised, so that a composed Korean name
 * matches a decomposed one, as file names on macOS can be.
 */
const fold = (s: string): string => s.normalize('NFC').toLowerCase();
const nameMatches = (f: TrackFilter, name: string): boolean => fold(name).includes(fold(f.name.trim()));

export function matchesLayer(f: TrackFilter, layer: Pick<Layer, 'name' | 'kind'>): boolean {
  const type: TrackType = layer.kind === 'group' ? 'groups' : layer.kind === 'camera' ? 'camera' : 'layers';
  return (f.type === 'all' || f.type === type) && nameMatches(f, layer.name);
}

export const matchesAudio = (f: TrackFilter, track: Pick<AudioTrack, 'name'>): boolean =>
  (f.type === 'all' || f.type === 'audio') && nameMatches(f, track.name);

/** How many of the filtered-out tracks hold a selected layer, audio track, clip or key: edits still act on them. */
export function selectedAmong(
  doc: ProjectDocument,
  out: { layers: readonly string[]; audioTracks: readonly string[] },
  sel: { selection: readonly string[]; audioTrack: string | null; clips: readonly string[]; keys: readonly { layerId: string }[] },
): number {
  const layers = new Set(sel.selection);
  for (const k of sel.keys) layers.add(k.layerId);
  const audio = new Set(sel.audioTrack ? [sel.audioTrack] : []);
  for (const id of sel.clips) {
    const clip = doc.entities.clips[id];
    if (clip) layers.add(clip.layerId);
    const sound = doc.entities.audioClips[id];
    if (sound) audio.add(sound.audioTrackId);
  }
  return out.layers.filter((id) => layers.has(id)).length + out.audioTracks.filter((id) => audio.has(id)).length;
}
