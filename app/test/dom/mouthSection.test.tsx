// DEV-222 (LIP-03) on screen: the audio panel's Mouth section and each of its states (P15_MOUTH_UI_PROPOSAL §1).
// jsdom cannot decode sound, so the engine's read is replaced; the real one runs in e2e/scriptToMp4.e2e.test.ts.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { audioEngine } from '../../src/renderer/audio/engine';
import { EditorScreen } from '../../src/renderer/features/editor/EditorScreen';
import { useEditorStore } from '../../src/renderer/features/editor/editorStore';
import { setStageFactory } from '../../src/renderer/features/editor/stageContext';
import { undoProject } from '../../src/renderer/state/projectActions';
import { useProjectStore } from '../../src/renderer/state/projectStore';
import { useToastStore } from '../../src/renderer/state/toastStore';
import type { SoundPeaks } from '../../src/shared/audio';
import { NEW_PROJECT_DEFAULTS, TIMEBASE, newProjectDocument, type Asset, type ProjectDocument } from '../../src/shared/schema';
import { PART_IMAGES, addCharacterLayer, cutoutCharacter, type PartImageName } from '../support/rig';
import { fakeApi } from './fakeApi';

const NOW = '2026-12-24T09:00:00.000Z';
const base = { storage: 'copied' as const, sizeBytes: 10, sha256: 'a'.repeat(64), importedAt: NOW, origin: { kind: 'import' as const } };
const SOUND: SoundPeaks = { peaks: Float32Array.from({ length: 800 }, (_, i) => (i >= 200 && i < 280 ? (i % 2 ? 0.5 : -0.5) : 0)), seconds: 2 };
const PATH = 'swap.kim_mouths';
const store = () => useProjectStore.getState();
const toasts = () => useToastStore.getState().toasts.map((t) => [t.title, t.detail]);
const keys = (id = 'kim') => store().doc!.entities.layers[`L_${id}`]!.anim[`swap.${id}_mouths`]?.keys ?? [];
const reads = (sound: SoundPeaks | null) => vi.mocked(audioEngine.readSounds).mockImplementation(async (_s, ids) => new Map(sound ? ids.map((id) => [id, sound]) : []));

beforeEach(() => {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  vi.spyOn(audioEngine, 'readSounds');
  reads(SOUND);
  Object.defineProperty(window, 'msApi', { value: fakeApi(), configurable: true });
  store().unload();
  useEditorStore.getState().reset(null);
  useToastStore.getState().clear();
  setStageFactory(async () => ({ init: vi.fn(async () => undefined), render: vi.fn(), resize: vi.fn(), onTexture: () => () => undefined, onContextLost: () => () => undefined, onContextRestored: () => () => undefined, invalidate: vi.fn(), dispose: vi.fn() }));
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

/** Kim and Lee with mouths, and two 2 s clips one after the other: Lee's script line, then a plain sound. */
function editor(change: (d: ProjectDocument) => void = () => {}, select = ['line']) {
  const doc = newProjectDocument({ ids: { project: 'p1', scene: 's1', camera: 'c1' }, name: 'Demo', settings: NEW_PROJECT_DEFAULTS.settings, now: NOW, appVersion: '0.1.0' });
  const names = Object.keys(PART_IMAGES) as PartImageName[];
  for (const n of names) doc.entities.assets[n] = { ...base, id: n, kind: 'image', name: `${n}.png`, path: `assets/images/${n}.png`, mime: 'image/png', image: { width: PART_IMAGES[n].w, height: PART_IMAGES[n].h, hasAlpha: true } } as Asset;
  const images = Object.fromEntries(names.map((n) => [n, n])) as Record<PartImageName, string>;
  addCharacterLayer(doc, cutoutCharacter('kim', 'Kim', images), { x: 500, y: 500 });
  addCharacterLayer(doc, cutoutCharacter('lee', 'Lee', images), { x: 900, y: 500 });
  doc.entities.audioTracks.vo = { id: 'vo', name: 'Voiceover', kind: 'voiceover', muted: false, solo: false, locked: false, gainDb: 0, pan: 0 };
  doc.order.audioTracks.push('vo');
  for (const [i, id] of ['line', 'plain'].entries()) {
    doc.entities.assets[`${id}Wav`] = { ...base, id: `${id}Wav`, kind: 'audio', name: `${id}.wav`, path: `assets/audio/${id}.wav`, mime: 'audio/wav', audio: { duration: 2 * TIMEBASE, sampleRate: 48000, channels: 1 } } as Asset;
    doc.entities.audioClips[id] = { id, audioTrackId: 'vo', start: i * 2 * TIMEBASE, duration: 2 * TIMEBASE, source: { kind: 'asset', assetId: `${id}Wav` }, trimIn: 0, gainDb: 0, fadeIn: 0, fadeOut: 0 };
  }
  doc.entities.lines.li = { id: 'li', index: 0, speakerId: 'lee', text: 'Hello', lang: 'en' } as never;
  doc.entities.takes.tk = { id: 'tk', lineId: 'li', audioAssetId: 'lineWav' } as never;
  change(doc);
  store().load({ projectId: 'p1', displayName: 'Demo', session: 'abcdefghijklmnop', document: doc, revision: 0, availability: {} });
  render(
    <MemoryRouter>
      <EditorScreen />
    </MemoryRouter>,
  );
  act(() => useEditorStore.getState().selectClips(select));
}
const section = () => within(screen.getByRole('region', { name: 'Mouth' }));
const character = () => section().getByRole('combobox', { name: 'Character' }) as HTMLSelectElement;
const move = () => section().getByRole('button', { name: 'Move mouth with this sound' });
const off = () => move().getAttribute('aria-disabled') === 'true';

describe('the Mouth section of an audio clip', () => {
  it('offers the speaker of the line, adds keys as one undo step, and says what running it again replaces', async () => {
    editor();
    expect(character().selectedOptions[0]!.textContent).toBe('Lee');
    expect(section().getByText(/not lip sync/)).toBeTruthy();
    expect(section().queryByText(/will be replaced/)).toBeNull();
    const before = store().doc;
    fireEvent.click(move());
    await waitFor(() => expect(toasts()).toEqual([['Mouth movement added to Lee', undefined]]));
    expect(store().past.map((e) => e.label)).toEqual(['Mouth movement on “Lee”']);
    expect(keys('lee').map((k) => [k.t / TIMEBASE, k.value, k.ease])).toEqual([[0, 'lee_rest', 'hold'], [0.5, 'lee_AI', 'hold'], [0.7, 'lee_rest', 'hold']]);
    expect(keys('kim')).toEqual([]);
    expect(section().getByText('3 mouth keys in this time will be replaced.')).toBeTruthy();
    act(() => void undoProject());
    expect(store().doc).toEqual(before);
  });

  it('moves the character chosen, and starts again from the speaker on another clip', async () => {
    editor();
    fireEvent.change(character(), { target: { value: 'L_kim' } });
    fireEvent.click(move());
    await waitFor(() => expect(keys('kim')).toHaveLength(3));
    expect(keys('lee')).toEqual([]);
    act(() => useEditorStore.getState().selectClips(['plain']));
    act(() => useEditorStore.getState().selectClips(['line']));
    expect(character().selectedOptions[0]!.textContent).toBe('Lee');
  });

  it('is there for exactly one clip', () => {
    editor(undefined, ['line', 'plain']);
    expect(screen.queryByRole('region', { name: 'Mouth' })).toBeNull();
  });

  it('counts one key in the singular', () => {
    editor((d) => void (d.entities.layers.L_lee!.anim['swap.lee_mouths'] = { keys: [{ id: 'a', t: 0, value: 'lee_AI', ease: 'hold' }] }));
    expect(section().getByText('1 mouth key in this time will be replaced.')).toBeTruthy();
  });

  it('is off, with the reason, on a locked layer and without a usable mouth', async () => {
    editor((d) => void (d.entities.layers.L_lee!.locked = true));
    expect(off()).toBe(true);
    fireEvent.focus(move());
    expect(await screen.findByText('Locked. Unlock the layer to edit its keys.')).toBeTruthy();
    cleanup();
    editor((d) => {
      for (const c of ['kim', 'lee']) delete d.entities.characters[c]!.rig!.parts[`${c}_mouth`]!.swapSetId;
    });
    expect(section().queryByRole('combobox')).toBeNull();
    expect(off()).toBe(true);
    fireEvent.focus(move());
    expect(await screen.findByText('Needs a character on the timeline with a rest and an open mouth shape.')).toBeTruthy();
  });

  it('shows it is busy while the sound is read, and changes nothing if the clip goes away meanwhile', async () => {
    let give = (): void => undefined;
    vi.mocked(audioEngine.readSounds).mockImplementation(() => new Promise((done) => (give = () => done(new Map([['lineWav', SOUND]])))));
    editor();
    fireEvent.click(move());
    expect(move().getAttribute('aria-busy')).toBe('true');
    act(() => void store().apply('Delete clip', (d) => void delete d.entities.audioClips.line));
    const before = store().doc;
    await act(async () => give());
    await waitFor(() => expect(toasts()).toEqual([['Mouth movement not added', 'The clip no longer exists.']]));
    expect(store().doc).toBe(before);
  });

  it.each([
    ['cannot be read', null, 'The sound could not be read.'],
    ['is silent', { peaks: new Float32Array(800), seconds: 2 }, 'No sound found in this clip.'],
  ])('says so and changes nothing when the sound %s', async (_name, sound, detail) => {
    reads(sound);
    editor();
    const before = store().doc;
    fireEvent.click(move());
    await waitFor(() => expect(toasts()).toEqual([['Mouth movement not added', detail]]));
    expect(store().doc).toBe(before);
    expect(move().getAttribute('aria-busy')).toBeNull();
  });
});
