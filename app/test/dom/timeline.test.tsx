// M3 editor components (DEV-047, DEV-062, DEV-081, DEV-090): timeline, transport, keys in the inspector and
// undo across the canvas, inspector and timeline, with a fake stage renderer (jsdom has no WebGL).
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { EditorScreen } from '../../src/renderer/features/editor/EditorScreen';
import { useEditorStore } from '../../src/renderer/features/editor/editorStore';
import { setStageFactory } from '../../src/renderer/features/editor/stageContext';
import { pause, play } from '../../src/renderer/features/editor/timelineActions';
import { useProjectStore } from '../../src/renderer/state/projectStore';
import { useToastStore } from '../../src/renderer/state/toastStore';
import { NEW_PROJECT_DEFAULTS, TIMEBASE, newProjectDocument, serializeProject, validateProject, type Asset, type OpenedProject } from '../../src/shared/schema';
import { fakeApi } from './fakeApi';

const NOW = '2026-12-13T10:00:00.000Z';
const FRAME = TIMEBASE / 30;

function asset(id: string): Asset {
  return {
    id,
    kind: 'image',
    name: `${id}.png`,
    storage: 'copied',
    path: `assets/images/${id}.png`,
    sizeBytes: 2048,
    sha256: 'a'.repeat(64),
    mime: 'image/png',
    image: { width: 400, height: 200, hasAlpha: true },
    origin: { kind: 'import' },
    importedAt: NOW,
  };
}

const doc = () => useProjectStore.getState().doc!;
const store = () => useProjectStore.getState();
const ed = () => useEditorStore.getState();

beforeEach(() => {
  Object.defineProperty(window, 'msApi', { value: fakeApi(), configurable: true });
  store().unload();
  ed().reset(null);
  useToastStore.setState({ toasts: [] });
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

async function setup() {
  const document = newProjectDocument({ ids: { project: 'p1', scene: 's1', camera: 'c1' }, name: 'Demo', settings: NEW_PROJECT_DEFAULTS.settings, now: NOW, appVersion: '0.1.0' });
  document.entities.assets.desk = asset('desk');
  document.entities.assets.lamp = asset('lamp');
  const p: OpenedProject = { projectId: 'p1', displayName: 'Demo', session: 'abcdefghijklmnop', document, revision: 0, availability: {} };
  store().load(p);
  render(
    <MemoryRouter>
      <EditorScreen />
    </MemoryRouter>,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Objects' }));
  fireEvent.click(screen.getByRole('button', { name: 'Add desk.png as an object' }));
  await screen.findByRole('treeitem', { name: /desk/ });
  fireEvent.click(screen.getByRole('button', { name: 'Add lamp.png as an object' }));
  await screen.findByRole('treeitem', { name: /lamp/ });
  const id = (name: string) => Object.values(doc().entities.layers).find((l) => l.name === name)!.id;
  return { desk: id('desk'), lamp: id('lamp') };
}

const canvas = () => screen.getByRole('application', { name: /Canvas/ });
const timeline = () => screen.getByTestId('timeline');
const key = (target: Element, k: string, code: string, extra: Partial<KeyboardEventInit> = {}) => fireEvent.keyDown(target, { key: k, code, ...extra });
const field = (label: string) => within(screen.getByRole('complementary', { name: 'Inspector' })).getByLabelText(label, { exact: true });
const typeInto = (label: string, value: string) => {
  fireEvent.change(field(label), { target: { value } });
  fireEvent.keyDown(field(label), { key: 'Enter' });
};
const nextFrame = () => fireEvent.click(screen.getByRole('button', { name: 'Next frame (→)' }));
const valid = () => {
  const r = validateProject(doc());
  expect(r.ok ? [] : r.problems).toEqual([]);
};

describe('tracks follow the layer order (TIME-01, REQ-03)', () => {
  it('lists one track per layer in the layers panel order, camera first, and a reorder moves both in one undo step', async () => {
    await setup();
    const tracks = () => within(timeline()).getAllByRole('listitem').map((li) => li.getAttribute('data-track'));
    const tree = () => screen.getAllByRole('treeitem').map((r) => r.textContent?.trim().split(/\s/)[0]);
    expect(tree()).toEqual(['Camera', 'lamp', 'desk']);
    expect(tracks()).toEqual(doc().order.visualRoot);
    // Send the lamp backward from the tree (Alt+↓): the timeline follows (REQ-03 AC1, AC2).
    const lampRow = screen.getByRole('treeitem', { name: /lamp/ });
    fireEvent.click(lampRow);
    fireEvent.keyDown(lampRow, { key: 'ArrowDown', code: 'ArrowDown', altKey: true });
    expect(tree()).toEqual(['Camera', 'desk', 'lamp']);
    expect(tracks()).toEqual(doc().order.visualRoot);
    // AC3: one undo restores both orders.
    act(() => void store().undo());
    expect(tree()).toEqual(['Camera', 'lamp', 'desk']);
    expect(tracks()).toEqual(doc().order.visualRoot);
  });

  it('a new layer goes directly in front of the selected one, never in front of the camera (REQ-03 AC4, DD-17)', async () => {
    const { desk } = await setup();
    act(() => ed().select([desk]));
    fireEvent.click(screen.getByRole('button', { name: 'Add desk.png as an object' }));
    await waitFor(() => expect(doc().order.visualRoot).toHaveLength(4));
    expect(doc().order.visualRoot[0]).toBe('c1');
    expect(doc().order.visualRoot.indexOf(desk)).toBe(3);
    act(() => ed().select(['c1']));
    fireEvent.click(screen.getByRole('button', { name: 'Add lamp.png as an object' }));
    await waitFor(() => expect(doc().order.visualRoot).toHaveLength(5));
    expect(doc().order.visualRoot[0]).toBe('c1');
  });

  it('hiding or locking a track is the layer’s own visibility and lock (TIME-01 AC2)', async () => {
    const { desk } = await setup();
    fireEvent.click(within(timeline()).getByRole('button', { name: 'Hide “desk”' }));
    expect(doc().entities.layers[desk]!.visible).toBe(false);
    expect(screen.getByRole('treeitem', { name: /desk/ }).textContent).toBeTruthy();
    fireEvent.click(within(timeline()).getByRole('button', { name: 'Lock “desk”' }));
    expect(doc().entities.layers[desk]!.locked).toBe(true);
  });
});

describe('clips (TIME-02)', () => {
  it('S splits the selected layer’s clip at the playhead into exactly one more clip; Undo restores it', async () => {
    const { desk } = await setup();
    act(() => ed().select([desk]));
    act(() => ed().setPlayhead(FRAME * 30));
    key(canvas(), 's', 'KeyS');
    const clips = Object.values(doc().entities.clips).filter((c) => c.layerId === desk);
    expect(clips).toHaveLength(2);
    expect(clips.map((c) => c.start).sort((a, b) => a - b)).toEqual([0, FRAME * 30]);
    act(() => void store().undo());
    expect(Object.values(doc().entities.clips).filter((c) => c.layerId === desk)).toHaveLength(1);
  });

  it('refuses a move that would overlap another clip, with a message (AC3)', async () => {
    const { desk } = await setup();
    act(() => ed().select([desk]));
    act(() => ed().setPlayhead(FRAME * 30));
    key(canvas(), 's', 'KeyS');
    const second = ed().clips[0]!;
    act(() => ed().selectClips([second]));
    const before = serializeProject(doc());
    key(canvas(), 'ArrowLeft', 'ArrowLeft', { altKey: true });
    expect(serializeProject(doc())).toBe(before);
    expect(useToastStore.getState().toasts.map((t) => t.title)).toContain('Clips on one track cannot overlap.');
  });
});

describe('keys in the inspector (ANIM-03, CAM-01)', () => {
  it('the key button keys a property; an edit at another frame adds a second key, and the field shows the value at the playhead', async () => {
    const { desk } = await setup();
    act(() => ed().select([desk]));
    fireEvent.click(screen.getByRole('button', { name: 'Add X keyframe at the playhead' }));
    expect(doc().entities.layers[desk]!.anim.x!.keys).toHaveLength(1);
    act(() => ed().setPlayhead(FRAME * 60));
    typeInto('X', '1360');
    expect(doc().entities.layers[desk]!.anim.x!.keys.map((k) => [k.t, k.value])).toEqual([
      [0, 960],
      [FRAME * 60, 1360],
    ]);
    act(() => ed().setPlayhead(FRAME * 30));
    expect((field('X') as HTMLInputElement).value).toBe('1160');
    expect(screen.getByRole('button', { name: 'Add X keyframe at the playhead' })).toBeTruthy();
    valid();
  });

  it('camera fields key zoom and limit rotation to ±15° with a message', async () => {
    await setup();
    act(() => ed().select(['c1']));
    expect(field('Zoom')).toBeTruthy();
    typeInto('Rotation', '40');
    expect(screen.getByText('Rotation is limited to -15–15 °.')).toBeTruthy();
    expect(doc().entities.layers.c1!.base.rotation).toBe(15);
    fireEvent.click(screen.getByRole('button', { name: 'Add Zoom keyframe at the playhead' }));
    expect(doc().entities.layers.c1!.anim.zoom!.keys).toHaveLength(1);
    valid();
  });

  it('sets the ease of the keys at the playhead', async () => {
    const { desk } = await setup();
    act(() => ed().select([desk]));
    key(canvas(), 'k', 'KeyK');
    const select = screen.getByLabelText(/Ease to the next keyframe/);
    fireEvent.change(select, { target: { value: 'inOut' } });
    expect(Object.values(doc().entities.layers[desk]!.anim).every((t) => t.keys[0]!.ease === 'inOut')).toBe(true);
    fireEvent.change(screen.getByLabelText(/Ease to the next keyframe/), { target: { value: 'custom' } });
    expect(doc().entities.layers[desk]!.anim.x!.keys[0]!.ease).toEqual({ bezier: [0.42, 0, 0.58, 1] });
    valid();
  });
});

describe('range and transport (TIME-03, TIME-04)', () => {
  it('I and O set the range, corrected with a message when inverted; Alt+X clears it', async () => {
    await setup();
    act(() => ed().setPlayhead(FRAME * 60));
    key(canvas(), 'i', 'KeyI');
    act(() => ed().setPlayhead(FRAME * 30));
    key(canvas(), 'o', 'KeyO');
    // Out before in: swapped and reported, never silently (REQ-02 AC4).
    expect(doc().range).toEqual({ in: FRAME * 31, out: FRAME * 60 });
    expect(useToastStore.getState().toasts.some((t) => t.title === 'Range corrected')).toBe(true);
    expect(screen.getByTestId('range-label').textContent).toContain('00:00:01:01');
    key(canvas(), 'x', 'KeyX', { altKey: true });
    expect(doc().range).toBeUndefined();
  });

  it('steps, jumps to keys and toggles loop and snapping from the keyboard', async () => {
    const { desk } = await setup();
    act(() => ed().select([desk]));
    key(canvas(), 'k', 'KeyK');
    key(timeline(), 'End', 'End');
    expect(ed().playhead).toBe(TIMEBASE * 10 - FRAME);
    key(timeline(), 'ArrowLeft', 'ArrowLeft', { shiftKey: true });
    expect(ed().playhead).toBe(TIMEBASE * 9 - FRAME);
    key(timeline(), '[', 'BracketLeft');
    expect(ed().playhead).toBe(0);
    key(timeline(), 'l', 'KeyL');
    expect(ed().loop).toBe(true);
    key(timeline(), 'n', 'KeyN');
    expect(ed().snap).toBe(false);
    expect(screen.getByTestId('timecode').textContent).toContain('00:00:00:00');
  });
});

describe('undo across three editors (TIME-05 AC1, DEV-062)', () => {
  it('after 20 edits on the canvas, the inspector and the timeline, 20 undos restore the same project.json and 20 redos reapply them', async () => {
    const { desk, lamp } = await setup();
    const start = serializeProject(doc());
    const before = store().past.length;
    act(() => ed().select([desk]));
    // Canvas: 5 nudges, each at its own frame, so none merge.
    for (let i = 0; i < 5; i++) {
      key(canvas(), 'ArrowRight', 'ArrowRight');
      nextFrame();
    }
    // Inspector: 7 edits.
    typeInto('Y', '500');
    typeInto('Width', '150');
    typeInto('Rotation', '10');
    typeInto('Opacity', '80');
    typeInto('Anchor X', '40');
    fireEvent.click(screen.getByRole('button', { name: 'Add X keyframe at the playhead' }));
    typeInto('X', '700');
    // Timeline: 8 edits.
    key(canvas(), 'k', 'KeyK');
    key(canvas(), 's', 'KeyS');
    key(canvas(), 'i', 'KeyI');
    nextFrame();
    nextFrame();
    key(canvas(), 'o', 'KeyO');
    fireEvent.click(within(timeline()).getByRole('button', { name: 'Hide “lamp”' }));
    fireEvent.click(within(timeline()).getByRole('button', { name: 'Lock “lamp”' }));
    key(canvas(), 'x', 'KeyX', { altKey: true });
    fireEvent.click(within(timeline()).getByRole('button', { name: 'Unlock “lamp”' }));
    expect(doc().entities.layers[lamp]!.visible).toBe(false);
    valid();
    expect(store().past.length - before).toBe(20);
    const end = serializeProject(doc());
    for (let i = 0; i < 20; i++) act(() => void store().undo());
    expect(serializeProject(doc())).toBe(start);
    for (let i = 0; i < 20; i++) act(() => void store().redo());
    expect(serializeProject(doc())).toBe(end);
  });
});

describe('review fixes and QA gaps (DEC-043)', () => {
  it('a key diamond works from the keyboard: Enter selects its keys, Alt+→ moves them one frame', async () => {
    const { desk } = await setup();
    act(() => ed().select([desk]));
    key(canvas(), 'k', 'KeyK');
    const diamond = within(timeline()).getByRole('button', { name: 'Keyframe of “desk” at 00:00:00:00' });
    key(diamond, 'Enter', 'Enter');
    expect(ed().keys.length).toBeGreaterThan(0);
    expect(ed().keys.every((k) => k.layerId === desk)).toBe(true);
    key(diamond, 'ArrowRight', 'ArrowRight', { altKey: true });
    expect(doc().entities.layers[desk]!.anim.x!.keys.map((k) => k.t)).toEqual([FRAME]);
    expect(store().past.at(-1)?.label).toMatch(/^Move \d+ keys$/);
  });

  it('an inspector value typed before a seek is keyed at the frame where typing began', async () => {
    const { desk } = await setup();
    act(() => ed().select([desk]));
    fireEvent.click(screen.getByRole('button', { name: 'Add X keyframe at the playhead' }));
    fireEvent.change(field('X'), { target: { value: '123' } });
    act(() => ed().setPlayhead(10 * FRAME));
    fireEvent.blur(field('X'));
    expect(doc().entities.layers[desk]!.anim.x!.keys.map((k) => [k.t, k.value])).toEqual([[0, 123]]);
  });

  it('a keyboard seek during playback stops playback and announces the timecode', async () => {
    await setup();
    act(() => play());
    expect(ed().playing).toBe(true);
    key(timeline(), 'ArrowRight', 'ArrowRight');
    expect(ed().playing).toBe(false);
    expect(ed().message).toMatch(/^Playhead 00:00:00:0\d$/);
  });

  it('Alt+L shuttles forwards, doubling the speed up to 4×', async () => {
    await setup();
    key(timeline(), 'l', 'KeyL', { altKey: true });
    expect([ed().playing, ed().rate]).toEqual([true, 1]);
    key(timeline(), 'l', 'KeyL', { altKey: true });
    key(timeline(), 'l', 'KeyL', { altKey: true });
    key(timeline(), 'l', 'KeyL', { altKey: true });
    expect(ed().rate).toBe(4);
    act(() => pause());
  });

  it('Delete with the camera selected leaves the camera and the document alone', async () => {
    await setup();
    act(() => ed().select(['c1']));
    const before = serializeProject(doc());
    key(timeline(), 'Delete', 'Delete');
    expect(doc().entities.layers.c1).toBeDefined();
    expect(serializeProject(doc())).toBe(before);
  });

  it('hiding and locking in the layers panel shows on the track', async () => {
    const { desk } = await setup();
    const panel = screen.getByRole('tree');
    fireEvent.click(within(panel).getByRole('button', { name: 'Hide desk' }));
    expect(within(timeline()).getByRole('button', { name: 'Show “desk”' })).toBeTruthy();
    fireEvent.click(within(panel).getByRole('button', { name: 'Lock desk' }));
    expect(within(timeline()).getByRole('button', { name: 'Unlock “desk”' })).toBeTruthy();
    expect(doc().entities.layers[desk]!.locked).toBe(true);
  });

  it('the track name button says which tracks are selected without colour', async () => {
    const { desk } = await setup();
    act(() => ed().select([desk]));
    const row = within(timeline()).getAllByRole('listitem').find((li) => li.getAttribute('data-track') === desk)!;
    expect(within(row).getByRole('button', { name: 'desk' }).getAttribute('aria-pressed')).toBe('true');
  });

  it('draws at most 2000 ruler labels, however long the project', async () => {
    const document = newProjectDocument({ ids: { project: 'p1', scene: 's1', camera: 'c1' }, name: 'Long', settings: NEW_PROJECT_DEFAULTS.settings, now: NOW, appVersion: '0.1.0' });
    document.entities.scenes.s1!.duration = Number.MAX_SAFE_INTEGER;
    store().load({ projectId: 'p1', displayName: 'Long', session: 'abcdefghijklmnop', document, revision: 0, availability: {} });
    render(
      <MemoryRouter>
        <EditorScreen />
      </MemoryRouter>,
    );
    const labels = screen.getByTestId('ruler').querySelectorAll('span.tabular-nums').length;
    expect(labels).toBeGreaterThan(0);
    expect(labels).toBeLessThanOrEqual(2000);
    expect(within(timeline()).getByText(/No tracks yet/)).toBeTruthy();
  });
});
