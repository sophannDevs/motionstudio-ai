// TIME-11: which timeline tracks a name and type filter shows, and which filtered-out tracks hold a selection.
import { describe, expect, it } from 'vitest';
import { isFiltering, matchesAudio, matchesLayer, NO_FILTER, selectedAmong, type TrackType } from '../../src/renderer/features/editor/trackFilter';
import type { Layer, ProjectDocument } from '../../src/shared/schema';

const layer = (name: string, kind: Layer['kind']) => ({ name, kind });
const KINDS: Layer['kind'][] = ['camera', 'background', 'object', 'character', 'text', 'group'];

describe('track filter (TIME-11)', () => {
  it('is off for an empty or blank name and every type', () => {
    expect(isFiltering(NO_FILTER)).toBe(false);
    expect(isFiltering({ name: '   ', type: 'all' })).toBe(false);
    expect(isFiltering({ name: 'a', type: 'all' })).toBe(true);
    expect(isFiltering({ name: '', type: 'audio' })).toBe(true);
  });

  it('matches part of a name, ignoring case and the spaces around the typed text', () => {
    expect(matchesLayer({ name: '  DeS ', type: 'all' }, layer('My desk', 'object'))).toBe(true);
    expect(matchesLayer({ name: 'desks', type: 'all' }, layer('My desk', 'object'))).toBe(false);
    expect(matchesAudio({ name: 'voice', type: 'all' }, { name: 'Voiceover 2' })).toBe(true);
    expect(matchesAudio({ name: 'music', type: 'all' }, { name: 'Voiceover 2' })).toBe(false);
  });

  it('matches a Korean name whether it is stored composed or decomposed', () => {
    const composed = '\uD55C\uAE00';
    const decomposed = composed.normalize('NFD');
    expect(decomposed).not.toBe(composed);
    expect(matchesLayer({ name: composed, type: 'all' }, layer(decomposed, 'object'))).toBe(true);
    expect(matchesAudio({ name: decomposed, type: 'all' }, { name: composed })).toBe(true);
  });

  it('shows only the chosen kind of track', () => {
    const shown = (type: TrackType) => KINDS.filter((k) => matchesLayer({ name: '', type }, layer('x', k)));
    expect(shown('all')).toEqual(KINDS);
    expect(shown('layers')).toEqual(['background', 'object', 'character', 'text']);
    expect(shown('groups')).toEqual(['group']);
    expect(shown('camera')).toEqual(['camera']);
    expect(shown('audio')).toEqual([]);
    expect((['all', 'audio', 'layers', 'groups', 'camera'] as const).map((type) => matchesAudio({ name: '', type }, { name: 'Music' }))).toEqual([true, true, false, false, false]);
  });

  it('needs the name and the type to match together', () => {
    expect(matchesLayer({ name: 'desk', type: 'groups' }, layer('desk', 'object'))).toBe(false);
    expect(matchesLayer({ name: 'lamp', type: 'layers' }, layer('desk', 'object'))).toBe(false);
  });

  it('counts each filtered-out track that holds a selected layer, audio track, clip or key, once', () => {
    const doc = { entities: { clips: { c1: { layerId: 'a' } }, audioClips: { s1: { audioTrackId: 't1' } } } } as unknown as ProjectDocument;
    const out = { layers: ['a', 'b', 'c'], audioTracks: ['t1', 't2'] };
    const none = { selection: [], audioTrack: null, clips: [], keys: [] };
    expect(selectedAmong(doc, out, none)).toBe(0);
    expect(selectedAmong(doc, out, { ...none, selection: ['a', 'shown'] })).toBe(1);
    expect(selectedAmong(doc, out, { selection: ['a'], audioTrack: null, clips: ['c1'], keys: [{ layerId: 'a' }] })).toBe(1);
    expect(selectedAmong(doc, out, { ...none, clips: ['c1', 's1'], keys: [{ layerId: 'b' }] })).toBe(3);
    expect(selectedAmong(doc, out, { ...none, audioTrack: 't2' })).toBe(1);
  });
});
