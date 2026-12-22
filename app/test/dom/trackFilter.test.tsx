// DEV-195 (TIME-11) in the editor: the name box and type list above the timeline's row headers, the count of
// filtered-out tracks, and that the filter changes no document field and no selection.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { produce } from 'immer';
import { EditorScreen } from '../../src/renderer/features/editor/EditorScreen';
import { ProjectRuntime } from '../../src/renderer/shell/ProjectRuntime';
import { useEditorStore } from '../../src/renderer/features/editor/editorStore';
import { NO_FILTER } from '../../src/renderer/features/editor/trackFilter';
import { setStageFactory } from '../../src/renderer/features/editor/stageContext';
import { shortcuts } from '../../src/renderer/shortcuts';
import { useProjectStore } from '../../src/renderer/state/projectStore';
import { useToastStore } from '../../src/renderer/state/toastStore';
import { addAudioClip, addImageLayer } from '../../src/shared/commands';
import { NEW_PROJECT_DEFAULTS, TIMEBASE, newProjectDocument, serializeProject, validateProject, type Asset, type OpenedProject, type ProjectDocument } from '../../src/shared/schema';
import { PART_IMAGES, addCharacterLayer, cutoutCharacter, type PartImageName } from '../support/rig';
import { fakeApi } from './fakeApi';

const NOW = '2026-12-22T10:00:00.000Z';
const SEC = TIMEBASE;
const store = () => useProjectStore.getState();
const ed = () => useEditorStore.getState();

const image: Asset = {
  id: 'lamp',
  kind: 'image',
  name: 'lamp.png',
  storage: 'copied',
  path: 'assets/images/lamp.png',
  sizeBytes: 2048,
  sha256: 'a'.repeat(64),
  mime: 'image/png',
  image: { width: 400, height: 200, hasAlpha: true },
  origin: { kind: 'import' },
  importedAt: NOW,
};
const sound: Asset = {
  id: 'talk',
  kind: 'audio',
  name: 'talk.wav',
  storage: 'copied',
  path: 'assets/audio/talk.wav',
  sizeBytes: 4096,
  sha256: 'b'.repeat(64),
  mime: 'audio/wav',
  audio: { duration: 2 * SEC, sampleRate: 48000, channels: 2 },
  origin: { kind: 'import' },
  importedAt: NOW,
};

/** A camera, the layers "Desk" and "Lamp", a group "Furniture" holding "Desk chair", and a voiceover and a music track. */
function document1(): ProjectDocument {
  let d = newProjectDocument({ ids: { project: 'p1', scene: 's1', camera: 'c1' }, name: 'Demo', settings: NEW_PROJECT_DEFAULTS.settings, now: NOW, appVersion: '0.1.0' });
  d.entities.assets.lamp = image;
  d.entities.assets.talk = sound;
  for (const id of ['desk', 'lamp', 'chair'])
    d = produce(d, addImageLayer({ id, clipId: `clip-${id}`, kind: 'object', asset: image, span: { start: 0, duration: 4 * SEC } }));
  d = produce(d, addAudioClip({ clipId: 'say', asset: sound, kind: 'voiceover', trackId: 'voice', newTrack: true, start: 0, duration: 2 * SEC }));
  d = produce(d, addAudioClip({ clipId: 'song', asset: sound, kind: 'music', trackId: 'music', newTrack: true, start: 0, duration: 2 * SEC }));
  return produce(d, (x) => {
    x.entities.layers.desk!.name = 'Desk';
    x.entities.layers.lamp!.name = 'Lamp';
    x.entities.layers.chair!.name = 'Desk chair';
    x.entities.layers.desk!.anim.x = { keys: [{ id: 'k1', t: 0, value: 10, ease: 'linear' }, { id: 'k2', t: SEC, value: 30, ease: 'linear' }] };
    x.entities.layers.furniture = { id: 'furniture', kind: 'group', name: 'Furniture', visible: true, locked: false, base: {}, anim: {}, blendMode: 'normal', children: ['chair'] };
    x.order.visualRoot = [...x.order.visualRoot.filter((id) => id !== 'chair'), 'furniture'];
  });
}

beforeEach(() => {
  Object.defineProperty(window, 'msApi', { value: fakeApi(), configurable: true });
  store().unload();
  ed().reset(null);
  useToastStore.getState().clear();
  shortcuts.setOverrides({});
  setStageFactory(async () => ({
    init: vi.fn(async () => undefined),
    render: vi.fn(),
    resize: vi.fn(),
    onTexture: () => () => undefined,
    onContextLost: () => () => undefined,
    onContextRestored: () => () => undefined,
    invalidate: vi.fn(),
    dispose: vi.fn(),
  }));
});

const opened = (session: string): OpenedProject => ({ projectId: 'p1', displayName: 'Demo', session, document: document1(), revision: 0, availability: {} });

function setup() {
  store().load(opened('abcdefghijklmnop'));
  render(
    <MemoryRouter>
      <ProjectRuntime />
      <EditorScreen />
    </MemoryRouter>,
  );
}

const timeline = () => screen.getByTestId('timeline');
const nameBox = () => within(timeline()).getByRole('searchbox', { name: 'Filter tracks' });
const typeList = () => within(timeline()).getByRole('combobox', { name: 'Track type' });
const type = (text: string) => fireEvent.change(nameBox(), { target: { value: text } });
const choose = (value: string) => fireEvent.change(typeList(), { target: { value } });
const layerRows = () => [...timeline().querySelectorAll<HTMLElement>('[data-track]')].map((el) => el.dataset['track']);
const audioRows = () => [...timeline().querySelectorAll<HTMLElement>('[data-audio-track]')].map((el) => el.dataset['audioTrack']);
const count = () => screen.getByTestId('track-count').textContent;
const spoken = () => screen.getByTestId('filter-status').textContent;
const grips = () => within(timeline()).queryAllByTitle(/^Drag to reorder/);

describe('the timeline track filter (TIME-11)', () => {
  it('starts from a valid project with every track shown', () => {
    setup();
    const r = validateProject(store().doc!);
    expect(r.ok ? [] : r.problems).toEqual([]);
    expect(layerRows()).toEqual(['c1', 'lamp', 'desk', 'furniture', 'chair']);
    expect(audioRows()).toEqual(['voice', 'music']);
    expect(count()).toBe('7 tracks · 1 scene');
    expect(spoken()).toBe('All tracks shown');
    expect(screen.getByTestId('filter-status').getAttribute('aria-live')).toBe('polite');
    // Both controls are native form fields in the tab order.
    expect([nameBox().tabIndex, typeList().tabIndex]).toEqual([0, 0]);
    expect(within(timeline()).queryByRole('button', { name: 'Clear track filter' })).toBeNull();
  });

  it('shows only the tracks whose name contains the text, ignoring case, and all again when it is cleared (AC1)', () => {
    setup();
    type('DESK');
    // The child of a group that does not match is shown without it.
    expect(layerRows()).toEqual(['desk', 'chair']);
    expect(audioRows()).toEqual([]);
    expect(screen.queryByRole('list', { name: 'Audio tracks' })).toBeNull();
    type('voice');
    expect(layerRows()).toEqual([]);
    expect(audioRows()).toEqual(['voice']);
    type('');
    expect(layerRows()).toEqual(['c1', 'lamp', 'desk', 'furniture', 'chair']);
    expect(audioRows()).toEqual(['voice', 'music']);
  });

  it('shows only the chosen kind of track, together with the name (AC2)', () => {
    setup();
    choose('layers');
    expect([layerRows(), audioRows()]).toEqual([['lamp', 'desk', 'chair'], []]);
    choose('groups');
    expect([layerRows(), audioRows()]).toEqual([['furniture'], []]);
    choose('audio');
    expect([layerRows(), audioRows()]).toEqual([[], ['voice', 'music']]);
    choose('camera');
    expect([layerRows(), audioRows()]).toEqual([['c1'], []]);
    choose('layers');
    type('desk');
    expect(layerRows()).toEqual(['desk', 'chair']);
    choose('all');
    type('');
    expect(layerRows()).toHaveLength(5);
  });

  it('keeps the selection of a filtered-out track, says so, and actions still act on it (AC3, AC4)', () => {
    setup();
    act(() => {
      ed().select(['lamp']);
      ed().selectClips(['clip-lamp']);
    });
    type('desk');
    expect(layerRows()).not.toContain('lamp');
    expect([ed().selection, ed().clips]).toEqual([['lamp'], ['clip-lamp']]);
    expect(count()).toBe('5 filtered out · 1 selected');
    expect(spoken()).toBe('2 of 7 tracks shown, 1 filtered out with a selection');

    fireEvent.click(within(timeline()).getByRole('button', { name: 'Ripple delete' }));
    expect(store().doc!.entities.clips['clip-lamp']).toBeUndefined();
    expect(count()).toBe('5 filtered out · 1 selected');
  });

  it('acts on a selected audio clip and a selected key of filtered-out tracks (AC3)', () => {
    setup();
    act(() => ed().selectClips(['say']));
    type('desk');
    expect(audioRows()).toEqual([]);
    expect(count()).toBe('5 filtered out · 1 selected');
    fireEvent.click(within(timeline()).getByRole('button', { name: /^Delete/ }));
    expect(store().doc!.entities.audioClips.say).toBeUndefined();

    type('');
    act(() => {
      ed().select(['desk']);
      ed().selectKeys([{ layerId: 'desk', prop: 'x', keyId: 'k1' }]);
    });
    type('lamp');
    expect(ed().keys).toHaveLength(1);
    fireEvent.keyDown(timeline(), { key: 'Delete', code: 'Delete' });
    expect(store().doc!.entities.layers.desk!.anim.x?.keys.map((k) => k.id) ?? []).toEqual(['k2']);
  });

  it('shows the part and swap rows of a shown character, and none of a filtered-out one', () => {
    setup();
    const assets = Object.fromEntries(Object.keys(PART_IMAGES).map((n) => [n, 'lamp'])) as Record<PartImageName, string>;
    const withCharacter = produce(document1(), (x) => {
      addCharacterLayer(x, cutoutCharacter('alex', 'Alex', assets), { x: 500, y: 540 }, { 'part.alex_arm.rotation': { keys: [{ id: 'r0', t: 0, value: 0, ease: 'linear' }] } });
    });
    act(() => store().load({ ...opened('characterprojects'), document: withCharacter }));
    act(() => ed().select(['L_alex']));
    const subRows = () => timeline().querySelectorAll('[data-subtrack]').length;
    expect(subRows()).toBeGreaterThan(0);
    type('alex');
    expect(layerRows()).toEqual(['L_alex']);
    expect(subRows()).toBeGreaterThan(0);
    type('desk');
    expect(subRows()).toBe(0);
  });

  it('counts the filtered-out tracks without a selection (AC4)', () => {
    setup();
    choose('audio');
    expect(count()).toBe('5 filtered out');
    act(() => ed().selectAudioTrack('voice'));
    choose('layers');
    expect(count()).toBe('4 filtered out · 1 selected');
  });

  it('still hears a soloed track that is filtered out', () => {
    setup();
    fireEvent.click(within(timeline()).getByRole('button', { name: 'Solo “Music”' }));
    type('voice');
    expect(within(timeline()).getByRole('button', { name: /^Audio clip/ }).className).toContain('opacity-50');
  });

  it('changes no document field and no undo step, and a reopened project starts with no filter (AC5)', () => {
    setup();
    const doc = store().doc!;
    const saved = serializeProject(doc);
    const steps = store().past.length;
    type('desk');
    choose('layers');
    expect(store().doc).toBe(doc);
    expect(serializeProject(store().doc!)).toBe(saved);
    expect(store().past).toHaveLength(steps);

    // The same project, closed and opened again from Home: the editor is not mounted then, and its own reset sees
    // the same project id, so it does not run.
    cleanup();
    store().unload();
    store().load(opened('ponmlkjihgfedcba'));
    expect(ed().projectId).toBe('p1');
    expect(ed().trackFilter).toEqual(NO_FILTER);
  });

  it('keeps keys typed in the name box away from layers and playback (AC6)', () => {
    setup();
    // Each of these keys would change something from the timeline: the playhead is inside the selected clip (S
    // splits it) and a copied key waits to be pasted.
    act(() => {
      ed().select(['desk']);
      ed().selectClips(['clip-desk']);
      ed().setPlayhead(2 * SEC);
      ed().setClipboard([{ layerId: 'desk', prop: 'x', dt: 0, value: 99, ease: 'linear' }]);
    });
    const doc = store().doc;
    const keys = [{ key: 'Delete', code: 'Delete' }, { key: 'Backspace', code: 'Backspace' }, { key: ' ', code: 'Space' }, { key: 's', code: 'KeyS' }, { key: 'd', code: 'KeyD', ctrlKey: true }, { key: 'v', code: 'KeyV', ctrlKey: true }];
    nameBox().focus();
    type('de');
    for (const init of keys) {
      fireEvent.keyDown(nameBox(), init);
      fireEvent.keyDown(typeList(), init);
    }
    expect(store().doc).toBe(doc);
    expect(ed().playing).toBe(false);
    // Esc while an input method is composing belongs to it.
    fireEvent.keyDown(nameBox(), { key: 'Escape', code: 'Escape', isComposing: true });
    expect(ed().trackFilter.name).toBe('de');
    // The same paste from the timeline itself does change the project, so the checks above can fail.
    fireEvent.keyDown(timeline(), { key: 'v', code: 'KeyV', ctrlKey: true });
    expect(store().doc).not.toBe(doc);
  });

  it('Esc in the name box clears the text only; the clear button clears both and focuses the box (AC6)', () => {
    setup();
    act(() => ed().select(['desk']));
    type('de');
    choose('layers');
    fireEvent.keyDown(nameBox(), { key: 'Escape', code: 'Escape' });
    expect(ed().trackFilter).toEqual({ name: '', type: 'layers' });
    expect(ed().selection).toEqual(['desk']);

    type('de');
    const clear = within(timeline()).getByRole('button', { name: 'Clear track filter' });
    clear.focus();
    fireEvent.click(clear);
    expect(ed().trackFilter).toEqual(NO_FILTER);
    expect(document.activeElement).toBe(nameBox());
    expect(spoken()).toBe('All tracks shown');
  });

  it('says when no track matches and offers to clear the filter', () => {
    setup();
    type('nothing like this');
    expect([layerRows(), audioRows()]).toEqual([[], []]);
    expect(within(timeline()).getByText('No tracks match.')).toBeTruthy();
    expect(spoken()).toBe('No tracks match');
    fireEvent.click(within(timeline()).getByRole('button', { name: 'Clear filter' }));
    expect(layerRows()).toHaveLength(5);
    expect(document.activeElement).toBe(nameBox());
  });

  it('does not show the empty-project hint over a filter that matches nothing', () => {
    setup();
    act(() => store().load({ ...opened('emptyprojectsessn'), document: newProjectDocument({ ids: { project: 'p1', scene: 's1', camera: 'c1' }, name: 'Demo', settings: NEW_PROJECT_DEFAULTS.settings, now: NOW, appVersion: '0.1.0' }) }));
    expect(within(timeline()).getByText(/No tracks yet/)).toBeTruthy();
    type('zzz');
    expect(within(timeline()).getByText('No tracks match.')).toBeTruthy();
    expect(within(timeline()).queryByText(/No tracks yet/)).toBeNull();
  });

  it('offers no drag to reorder while filtering', () => {
    setup();
    expect(grips()).toHaveLength(4);
    type('desk');
    expect(grips()).toHaveLength(0);
    expect(within(timeline()).getAllByTitle('Clear the filter to reorder by dragging')).toHaveLength(2);
    type('');
    expect(grips()).toHaveLength(4);
  });

  it('keeps the filter while the curves view is shown', () => {
    setup();
    type('desk');
    fireEvent.click(within(timeline()).getByRole('button', { name: 'Curves' }));
    expect(within(timeline()).queryByRole('searchbox', { name: 'Filter tracks' })).toBeNull();
    fireEvent.click(within(timeline()).getByRole('button', { name: 'Dope sheet' }));
    expect(layerRows()).toEqual(['desk', 'chair']);
  });
});
