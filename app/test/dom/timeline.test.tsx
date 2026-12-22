// M3 editor components (DEV-047, DEV-062, DEV-081, DEV-090): timeline, transport, keys in the inspector and
// undo across the canvas, inspector and timeline, with a fake stage renderer (jsdom has no WebGL).
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { EditorScreen } from '../../src/renderer/features/editor/EditorScreen';
import { dropIndex } from '../../src/renderer/features/editor/LayersPanel';
import { useEditorStore } from '../../src/renderer/features/editor/editorStore';
import { setStageFactory } from '../../src/renderer/features/editor/stageContext';
import { pause, play } from '../../src/renderer/features/editor/timelineActions';
import { useProjectStore } from '../../src/renderer/state/projectStore';
import { useToastStore } from '../../src/renderer/state/toastStore';
import { groupLayers, setLocked, setSpans } from '../../src/shared/commands';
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
  useToastStore.getState().clear();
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

describe('dragging in Layers (TIME-01 AC1, ANIM-01 AC2, DEV-161)', () => {
  const tree = () => screen.getAllByRole('treeitem').map((r) => r.getAttribute('data-layer'));
  const tracks = () => within(timeline()).getAllByRole('listitem').map((li) => li.getAttribute('data-track')).filter(Boolean);
  const row = (name: RegExp) => screen.getByRole('treeitem', { name });
  /** A press on a row, then moves and a release on the tree: rows are 30 px apart (jsdom has no layout). */
  const dragRow = (name: RegExp, dy: number) => {
    const list = screen.getByRole('tree', { name: 'Project layers' });
    fireEvent.pointerDown(row(name), { button: 0, pointerId: 1, clientY: 100 });
    fireEvent.pointerMove(list, { pointerId: 1, buttons: 1, clientY: 100 + dy / 2 });
    fireEvent.pointerMove(list, { pointerId: 1, buttons: 1, clientY: 100 + dy });
    fireEvent.pointerUp(list, { pointerId: 1, clientY: 100 + dy });
  };

  it('moves the layer on the canvas and on the timeline together; one undo restores both', async () => {
    // The canvas order is what the stage is asked to draw (back to front), so it is read from the renderer.
    const render = vi.fn();
    setStageFactory(async () => ({ init: vi.fn(async () => undefined), render, resize: vi.fn(), onTexture: () => () => undefined, onContextLost: () => () => undefined, onContextRestored: () => () => undefined, invalidate: vi.fn(), dispose: vi.fn() }));
    const { desk, lamp } = await setup();
    const canvasOrder = () => (render.mock.lastCall![0] as { items: { layerId: string }[] }).items.map((i) => i.layerId).reverse();
    await waitFor(() => expect(canvasOrder()).toEqual([lamp, desk]));
    expect(tree()).toEqual(['c1', lamp, desk]);
    expect(tracks()).toEqual(['c1', lamp, desk]);
    const past = store().past.length;

    dragRow(/lamp/, 30);
    expect(tree()).toEqual(['c1', desk, lamp]);
    expect(tracks()).toEqual(['c1', desk, lamp]);
    await waitFor(() => expect(canvasOrder()).toEqual([desk, lamp]));
    expect(store().past.length).toBe(past + 1);
    expect(store().past.at(-1)?.label).toBe('Reorder “lamp”');
    valid();

    act(() => void store().undo());
    expect(tree()).toEqual(['c1', lamp, desk]);
    expect(tracks()).toEqual(['c1', lamp, desk]);
    await waitFor(() => expect(canvasOrder()).toEqual([lamp, desk]));
  });

  it('never moves a layer in front of the camera, never drags the camera, and a press without travel is a click', async () => {
    const { desk, lamp } = await setup();
    const before = serializeProject(doc());
    dragRow(/desk/, -90); // three rows up: stops below the camera
    expect(tree()).toEqual(['c1', desk, lamp]);
    act(() => void store().undo());
    expect(serializeProject(doc())).toBe(before);
    dragRow(/Camera/, 60);
    expect(serializeProject(doc())).toBe(before);
    dragRow(/lamp/, 2);
    expect(serializeProject(doc())).toBe(before);
    // A press released outside the list, then a move with no button held: no drag starts.
    const list = screen.getByRole('tree', { name: 'Project layers' });
    fireEvent.pointerDown(row(/lamp/), { button: 0, pointerId: 1, clientY: 100 });
    fireEvent.pointerMove(list, { pointerId: 1, buttons: 0, clientY: 160 });
    fireEvent.pointerMove(list, { pointerId: 1, buttons: 1, clientY: 190 });
    fireEvent.pointerUp(list, { pointerId: 1, clientY: 190 });
    expect(serializeProject(doc())).toBe(before);
  });

  it('refuses to move a locked layer, with the lock message', async () => {
    const { lamp } = await setup();
    fireEvent.click(screen.getByRole('button', { name: 'Lock lamp' }));
    expect(doc().entities.layers[lamp]!.locked).toBe(true);
    const before = serializeProject(doc());
    dragRow(/lamp/, 30);
    expect(serializeProject(doc())).toBe(before);
    expect(useToastStore.getState().toasts.map((t) => t.title)).toContain('“lamp” is locked');
  });

  it('maps the row under the pointer to the sibling that holds it, through collapsed and nested rows', () => {
    const d = newProjectDocument({ ids: { project: 'p1', scene: 's1', camera: 'c1' }, name: 'Demo', settings: NEW_PROJECT_DEFAULTS.settings, now: NOW, appVersion: '0.1.0' });
    const layer = (id: string, children?: string[]) => ({ id, name: id, kind: children ? ('group' as const) : ('object' as const), visible: true, locked: false, base: {}, anim: {}, blendMode: 'normal' as const, ...(children ? { children } : {}) });
    Object.assign(d.entities.layers, { a: layer('a'), g: layer('g', ['g1', 'g2']), g1: layer('g1'), g2: layer('g2'), b: layer('b') });
    d.order.visualRoot = ['c1', 'a', 'g', 'b'];
    const open = ['c1', 'a', 'g', 'g1', 'g2', 'b'];
    const root = (id: string) => ({ id, parentId: null, from: d.order.visualRoot.indexOf(id) });
    // a, two rows down, lands on g1: its sibling there is the group g.
    expect(dropIndex(d, open, root('a'), 2)).toBe(2);
    expect(dropIndex(d, open, root('a'), 4)).toBe(3);
    // With g collapsed its children are not shown, so two rows down from a is b.
    expect(dropIndex(d, ['c1', 'a', 'g', 'b'], root('a'), 2)).toBe(3);
    expect(dropIndex(d, open, root('b'), -9)).toBe(1);
    // Inside the group, a row outside it sends the child to that end of the group.
    const child = { id: 'g2', parentId: 'g', from: 1 };
    expect(dropIndex(d, open, child, -1)).toBe(0);
    expect(dropIndex(d, open, child, -3)).toBe(0);
    expect(dropIndex(d, open, { id: 'g1', parentId: 'g', from: 0 }, 5)).toBe(1);
  });
});

describe('ripple delete and close gap (TIME-09, DEV-192)', () => {
  const S = TIMEBASE;
  /** desk's clips: 1 to 2 s (`a`), 3 to 4 s (`b`) and 5 to 7 s (`c`); lamp keeps its own clip. A key of desk sits at 4.5 s. */
  async function gapped() {
    const ids = await setup();
    const a = Object.values(doc().entities.clips).find((c) => c.layerId === ids.desk)!.id;
    act(() =>
      store().apply('setup', (d) => {
        d.entities.clips[a]!.start = 1 * S;
        d.entities.clips[a]!.duration = 1 * S;
        d.entities.clips.b = { id: 'b', layerId: ids.desk, start: 3 * S, duration: 1 * S };
        d.entities.clips.c = { id: 'c', layerId: ids.desk, start: 5 * S, duration: 2 * S };
        d.entities.layers[ids.desk]!.anim.x = { keys: [{ id: 'kx', t: 4.5 * S, value: 7, ease: 'linear' }] };
      }),
    );
    act(() => ed().select([]));
    act(() => ed().setPlayhead(0));
    return { ...ids, a };
  }
  const starts = (layerId: string) =>
    Object.values(doc().entities.clips)
      .filter((c) => c.layerId === layerId)
      .sort((x, y) => x.start - y.start)
      .map((c) => [c.id, c.start / S, c.duration / S]);
  const titles = () => useToastStore.getState().toasts.map((x) => x.title);
  const details = () => useToastStore.getState().toasts.map((x) => x.detail);
  const press = (name: string) => fireEvent.click(within(timeline()).getByRole('button', { name }));

  it('has the two buttons in the Dope sheet view and not in Curves', async () => {
    await gapped();
    expect(within(timeline()).getByRole('button', { name: 'Ripple delete' })).toBeTruthy();
    expect(within(timeline()).getByRole('button', { name: 'Close gap' })).toBeTruthy();
    fireEvent.click(within(timeline()).getByRole('button', { name: 'Curves' }));
    expect(within(timeline()).queryByRole('button', { name: 'Ripple delete' })).toBeNull();
    expect(within(timeline()).queryByRole('button', { name: 'Close gap' })).toBeNull();
  });

  it('Ripple delete removes the selected clip and moves the later ones on its track; keys do not move; one Undo restores', async () => {
    const { desk, lamp, a } = await gapped();
    const lampBefore = starts(lamp);
    act(() => ed().selectClips(['b']));
    press('Ripple delete');
    expect(starts(desk)).toEqual([[a, 1, 1], ['c', 4, 2]]);
    expect(starts(lamp)).toEqual(lampBefore);
    expect(doc().entities.layers[desk]!.anim.x!.keys.map((k) => k.t)).toEqual([4.5 * S]);
    expect(titles()).toContain('Ripple deleted clip');
    expect(details().join(' ')).toContain('Keys and audio did not move.');
    expect(store().past.at(-1)!.label).toBe('Ripple delete clip of “desk”');
    expect(ed().clips).toEqual([]);
    valid();
    act(() => void store().undo());
    expect(starts(desk).map((r) => r[1])).toEqual([1, 3, 5]);
  });

  it('Ripple delete of the last clip of a track just deletes it and says no later clip moved', async () => {
    const { desk } = await gapped();
    act(() => ed().selectClips(['c']));
    press('Ripple delete');
    expect(starts(desk).map((r) => r[0] === 'c')).not.toContain(true);
    expect(details().join(' ')).toContain('No later clips to move.');
    expect(store().past.at(-1)!.label).toBe('Ripple delete clip of “desk”');
  });

  it('Ripple delete with nothing selected, or a locked layer, says why and changes nothing', async () => {
    const { desk } = await gapped();
    const before = serializeProject(doc());
    press('Ripple delete');
    expect(titles()).toContain('Select a clip to ripple delete.');
    expect(serializeProject(doc())).toBe(before);
    act(() => store().apply('lock', setLocked([desk], true)));
    const locked = serializeProject(doc());
    act(() => ed().selectClips(['b']));
    press('Ripple delete');
    expect(titles()).toContain('“desk” is locked');
    expect(serializeProject(doc())).toBe(locked);
  });

  it('Close gap moves the later clips earlier by the gap the playhead is in, as one named step; Undo restores', async () => {
    const { desk } = await gapped();
    act(() => ed().select([desk]));
    act(() => ed().setPlayhead(2.5 * S));
    press('Close gap');
    expect(starts(desk).map((r) => r[1])).toEqual([1, 2, 4]);
    expect(titles()).toContain('Closed a gap of 30 frames on “desk”');
    expect(details().join(' ')).toContain('Keys and audio did not move.');
    expect(store().past.at(-1)!.label).toBe('Close gap on “desk”');
    expect(doc().entities.layers[desk]!.anim.x!.keys.map((k) => k.t)).toEqual([4.5 * S]);
    valid();
    act(() => void store().undo());
    expect(starts(desk).map((r) => r[1])).toEqual([1, 3, 5]);
  });

  it('Close gap closes a gap before the first clip to 0, and works from a selected clip alone', async () => {
    const { desk } = await gapped();
    act(() => ed().selectClips(['b']));
    act(() => ed().setPlayhead(0.5 * S));
    press('Close gap');
    expect(starts(desk).map((r) => r[1])).toEqual([0, 2, 4]);
  });

  it('Close gap says why when it cannot act, and changes nothing', async () => {
    const { desk } = await gapped();
    const before = serializeProject(doc());
    press('Close gap');
    expect(titles()).toContain('Select a track to close a gap on.');
    act(() => ed().select([desk]));
    act(() => ed().setPlayhead(5.5 * S));
    press('Close gap');
    expect(titles()).toContain('Put the playhead in a gap on a selected track.');
    act(() => ed().setPlayhead(7.5 * S));
    press('Close gap');
    expect(serializeProject(doc())).toBe(before);
    act(() => store().apply('lock', setLocked([desk], true)));
    act(() => ed().setPlayhead(2.5 * S));
    const locked = serializeProject(doc());
    press('Close gap');
    expect(titles()).toContain('“desk” is locked');
    expect(serializeProject(doc())).toBe(locked);
  });

  it('the Edit menu offers Ripple delete while clips are selected, and Close gap only in a gap that can close', async () => {
    const { desk } = await gapped();
    const openMenu = () => {
      fireEvent.click(screen.getByRole('button', { name: /^Edit$/ }));
      return screen.getByRole('menu', { name: 'Edit' });
    };
    let menu = openMenu();
    expect(within(menu).queryByRole('menuitem', { name: /Ripple delete/ })).toBeNull();
    expect(within(menu).queryByRole('menuitem', { name: 'Close gap' })).toBeNull();
    fireEvent.keyDown(menu, { key: 'Escape' });
    // An audio clip shares the clip selection but cannot be rippled, so it does not make the item appear.
    act(() => ed().selectClips(['an-audio-clip']));
    fireEvent.keyDown(menu, { key: 'Escape' });
    menu = openMenu();
    expect(within(menu).queryByRole('menuitem', { name: /Ripple delete/ })).toBeNull();
    fireEvent.keyDown(menu, { key: 'Escape' });
    act(() => ed().select([desk]));
    act(() => ed().selectClips(['b']));
    act(() => ed().setPlayhead(2.5 * S));
    menu = openMenu();
    expect(within(menu).getByRole('menuitem', { name: 'Ripple delete 1 clip' })).toBeTruthy();
    fireEvent.click(within(menu).getByRole('menuitem', { name: 'Close gap' }));
    expect(starts(desk).map((r) => r[1])).toEqual([1, 2, 4]);
  });

  describe('ripple trim (TIME-10, DEV-194)', () => {
    const PPS = 80; // the initial zoom, px per second
    const HEADER = 200;
    const menuItem = () => {
      fireEvent.click(screen.getByRole('button', { name: /^Edit$/ }));
      const menu = screen.getByRole('menu', { name: 'Edit' });
      return { menu, item: within(menu).queryByRole('menuitem', { name: 'Ripple trim end to playhead' }) };
    };
    const choose = () => fireEvent.click(menuItem().item!);
    /** Presses `from` px inside the clip's edge and drags by dx. jsdom has no layout, so the box is given from its times. */
    function drag(clipId: string, edge: 'start' | 'end' | 'body', dx: number, extra: { metaKey?: boolean; shiftKey?: boolean; altKey?: boolean } = { metaKey: true }) {
      const el = timeline().querySelector<HTMLElement>(`[data-clip="${clipId}"]`)!;
      const c = doc().entities.clips[clipId]!;
      const left = HEADER + (c.start / S) * PPS;
      const right = left + (c.duration / S) * PPS;
      vi.spyOn(el, 'getBoundingClientRect').mockReturnValue({ left, right, top: 0, bottom: 28, width: right - left, height: 28, x: left, y: 0, toJSON: () => ({}) });
      const x0 = edge === 'end' ? right - 2 : edge === 'start' ? left + 2 : (left + right) / 2;
      fireEvent.pointerDown(el, { button: 0, pointerId: 1, clientX: x0, ...extra });
      fireEvent.pointerMove(el, { pointerId: 1, clientX: x0 + dx / 2, altKey: extra.altKey });
      fireEvent.pointerMove(el, { pointerId: 1, clientX: x0 + dx, altKey: extra.altKey });
      fireEvent.pointerUp(el, { pointerId: 1, clientX: x0 + dx });
    }

    it('the Edit menu item sets the end to the playhead’s frame and moves the later clips; one Undo restores', async () => {
      const { desk, lamp } = await gapped();
      const before = serializeProject(doc());
      const lampClips = starts(lamp);
      const past = store().past.length;
      act(() => ed().selectClips(['b']));
      act(() => ed().setPlayhead(3.5 * S - FRAME)); // the frame that ends at 3.5 s
      choose();
      expect(starts(desk).map((r) => [r[1], r[2]])).toEqual([[1, 1], [3, 0.5], [4.5, 2]]);
      expect(starts(lamp)).toEqual(lampClips);
      expect(doc().entities.layers[desk]!.anim.x!.keys.map((k) => k.t)).toEqual([4.5 * S]);
      expect(store().past.length).toBe(past + 1);
      expect(store().past.at(-1)!.label).toBe('Ripple trim clip of “desk”');
      expect(titles()).toContain('Ripple trimmed clip');
      expect(details()).toContain('1 later clip on the same track moved earlier. Keys and audio did not move.');
      valid();
      act(() => void store().undo());
      expect(serializeProject(doc())).toBe(before);
    });

    it('the menu item can lengthen: later clips move later', async () => {
      const { desk, a } = await gapped();
      act(() => ed().selectClips([a]));
      act(() => ed().setPlayhead(2.5 * S - FRAME));
      choose();
      expect(starts(desk).map((r) => [r[1], r[2]])).toEqual([[1, 1.5], [3.5, 1], [5.5, 2]]);
      expect(details()).toContain('2 later clips on the same track moved later. Keys and audio did not move.');
    });

    it('the menu item is offered only when it would change the end of one selected layer clip', async () => {
      const { a } = await gapped();
      const offered = (ids: string[], playhead: number) => {
        act(() => ed().selectClips(ids));
        act(() => ed().setPlayhead(playhead));
        const { menu, item } = menuItem();
        fireEvent.keyDown(menu, { key: 'Escape' });
        return item !== null;
      };
      expect(offered([], 1.5 * S)).toBe(false);
      expect(offered([a, 'b'], 1.5 * S)).toBe(false);
      expect(offered(['an-audio-clip'], 1.5 * S)).toBe(false);
      expect(offered([a], 1 * S - FRAME)).toBe(false); // before the clip starts
      expect(offered([a], 2 * S - FRAME)).toBe(false); // the end it has already
      expect(offered([a], 1 * S)).toBe(true); // its first frame: one frame long
      expect(offered([a], 6 * S)).toBe(true);
    });

    it('a locked layer, or a later clip pushed past the end of the project, says why and changes nothing', async () => {
      const { desk, a } = await gapped();
      const end = doc().order.scenes.reduce((sum, id) => sum + doc().entities.scenes[id]!.duration, 0);
      act(() => ed().selectClips([a]));
      const before = serializeProject(doc());
      act(() => ed().setPlayhead(end - FRAME));
      choose();
      expect(titles()).toContain('A later clip cannot run past the end of the project.');
      expect(serializeProject(doc())).toBe(before);
      act(() => store().apply('lock', setLocked([desk], true)));
      const locked = serializeProject(doc());
      act(() => ed().setPlayhead(1.5 * S - FRAME));
      choose();
      expect(titles()).toContain('“desk” is locked');
      expect(serializeProject(doc())).toBe(locked);
    });

    it('Cmd-dragging the end edge ripples the later clips as one step; keys do not move', async () => {
      const { desk } = await gapped();
      const before = serializeProject(doc());
      const past = store().past.length;
      drag('b', 'end', -0.5 * PPS, { metaKey: true, altKey: true });
      expect(starts(desk).map((r) => [r[1], r[2]])).toEqual([[1, 1], [3, 0.5], [4.5, 2]]);
      expect(doc().entities.layers[desk]!.anim.x!.keys.map((k) => k.t)).toEqual([4.5 * S]);
      expect(store().past.length).toBe(past + 1);
      expect(store().past.at(-1)!.label).toBe('Ripple trim clip of “desk”');
      expect(details()).toContain('1 later clip on the same track moved earlier. Keys and audio did not move.');
      valid();
      act(() => void store().undo());
      expect(serializeProject(doc())).toBe(before);
    });

    it('a ripple drag does not snap to the later clips it is moving', async () => {
      const { desk } = await gapped();
      // b ends at 4 s and c starts at 5 s: 3 px short of 5 s would snap to c if c were a target. One move only: an
      // earlier move would already have pushed c out of reach, and the test would pass without the exclusion.
      const el = timeline().querySelector<HTMLElement>('[data-clip="b"]')!;
      vi.spyOn(el, 'getBoundingClientRect').mockReturnValue({ left: 440, right: 520, top: 0, bottom: 28, width: 80, height: 28, x: 440, y: 0, toJSON: () => ({}) });
      fireEvent.pointerDown(el, { button: 0, pointerId: 1, clientX: 518, metaKey: true });
      fireEvent.pointerMove(el, { pointerId: 1, clientX: 518 + PPS - 3 });
      fireEvent.pointerUp(el, { pointerId: 1, clientX: 518 + PPS - 3 });
      const b = starts(desk)[1]!;
      expect(Math.round(Number(b[2]) * S)).toBe(S + 29 * FRAME); // 4.9625 s → the frame at 4.967 s, not c's start at 5 s
    });

    it('a drag that would push a later clip past the end keeps its last valid position and says why', async () => {
      const { desk } = await gapped();
      const el = timeline().querySelector<HTMLElement>('[data-clip="b"]')!;
      vi.spyOn(el, 'getBoundingClientRect').mockReturnValue({ left: 440, right: 520, top: 0, bottom: 28, width: 80, height: 28, x: 440, y: 0, toJSON: () => ({}) });
      fireEvent.pointerDown(el, { button: 0, pointerId: 1, clientX: 518, metaKey: true });
      fireEvent.pointerMove(el, { pointerId: 1, clientX: 518 + PPS }); // 1 s longer: fits
      fireEvent.pointerMove(el, { pointerId: 1, clientX: 518 + 60 * PPS }); // far past the end: refused
      fireEvent.pointerUp(el, { pointerId: 1, clientX: 518 + 60 * PPS });
      expect(starts(desk).map((r) => [r[1], r[2]])).toEqual([[1, 1], [3, 2], [6, 2]]);
      // One message holds the reason and the result, so the reason does not replace the result and its Undo.
      expect(titles()).toEqual(['A later clip cannot run past the end of the project.']);
      expect(details()).toEqual(['1 later clip on the same track moved later. Keys and audio did not move.']);
      expect(useToastStore.getState().toasts[0]!.undo).toBeDefined();
      valid();
    });

    it('a drag that ends where it began adds no step and says nothing', async () => {
      await gapped();
      const before = serializeProject(doc());
      const past = store().past.length;
      const el = timeline().querySelector<HTMLElement>('[data-clip="b"]')!;
      vi.spyOn(el, 'getBoundingClientRect').mockReturnValue({ left: 440, right: 520, top: 0, bottom: 28, width: 80, height: 28, x: 440, y: 0, toJSON: () => ({}) });
      fireEvent.pointerDown(el, { button: 0, pointerId: 1, clientX: 518, metaKey: true });
      fireEvent.pointerMove(el, { pointerId: 1, clientX: 478 });
      fireEvent.pointerMove(el, { pointerId: 1, clientX: 518 });
      fireEvent.pointerUp(el, { pointerId: 1, clientX: 518 });
      expect(serializeProject(doc())).toBe(before);
      expect(store().past.length).toBe(past);
      expect(titles()).not.toContain('Ripple trimmed clip');
    });

    it('without Cmd the end edge trims only that clip; with Cmd the body moves it and the start edge trims its start', async () => {
      const { desk } = await gapped();
      drag('b', 'end', -0.5 * PPS, { altKey: true });
      expect(starts(desk).map((r) => [r[1], r[2]])).toEqual([[1, 1], [3, 0.5], [5, 2]]);
      expect(store().past.at(-1)!.label).toBe('Trim clip of “desk”');
      drag('b', 'body', 0.5 * PPS, { metaKey: true, altKey: true });
      expect(starts(desk).map((r) => [r[1], r[2]])).toEqual([[1, 1], [3.5, 0.5], [5, 2]]);
      expect(store().past.at(-1)!.label).toBe('Move clip of “desk”');
      drag('c', 'start', 0.5 * PPS, { metaKey: true, altKey: true });
      expect(starts(desk).map((r) => [r[1], r[2]])).toEqual([[1, 1], [3.5, 0.5], [5.5, 1.5]]);
      expect(store().past.at(-1)!.label).toBe('Trim clip of “desk”');
    });

    it('Shift with Cmd only toggles the selection', async () => {
      await gapped();
      const before = serializeProject(doc());
      drag('b', 'end', -0.5 * PPS, { metaKey: true, shiftKey: true });
      expect(ed().clips).toEqual(['b']);
      expect(serializeProject(doc())).toBe(before);
    });

    it('with Cmd, a clip too narrow for two edge zones is ripple trimmed, not start trimmed', async () => {
      const { desk } = await gapped();
      act(() => store().apply('narrow', setSpans([{ id: 'b', start: 3 * S, duration: 2 * FRAME }])));
      const el = timeline().querySelector<HTMLElement>('[data-clip="b"]')!;
      vi.spyOn(el, 'getBoundingClientRect').mockReturnValue({ left: 440, right: 445, top: 0, bottom: 28, width: 5, height: 28, x: 440, y: 0, toJSON: () => ({}) });
      fireEvent.pointerDown(el, { button: 0, pointerId: 1, clientX: 441, metaKey: true });
      fireEvent.pointerMove(el, { pointerId: 1, clientX: 441 + PPS, altKey: true });
      fireEvent.pointerUp(el, { pointerId: 1, clientX: 441 + PPS });
      expect(starts(desk)[1]![1]).toBe(3); // the start stayed
      expect(store().past.at(-1)!.label).toBe('Ripple trim clip of “desk”');
      expect(starts(desk)[2]![1]).toBe(6);
    });

    it('a ripple drag stops at one frame', async () => {
      const { desk } = await gapped();
      drag('b', 'end', -10 * PPS, { metaKey: true, altKey: true });
      expect(Math.round(Number(starts(desk)[1]![2]) * S)).toBe(FRAME);
      valid();
    });

    it('with several clips selected, a Cmd drag trims only the pressed one', async () => {
      const { desk, lamp, a } = await gapped();
      const lampClips = starts(lamp);
      act(() => ed().selectClips([a, 'b']));
      drag('b', 'end', -0.5 * PPS, { metaKey: true, altKey: true });
      expect(starts(desk).map((r) => [r[1], r[2]])).toEqual([[1, 1], [3, 0.5], [4.5, 2]]);
      expect(starts(lamp)).toEqual(lampClips);
      expect(ed().clips).toEqual(['b']);
    });

    it('trimming the last clip of a track says no later clip moved', async () => {
      await gapped();
      drag('c', 'end', -0.5 * PPS, { metaKey: true, altKey: true });
      expect(details()).toContain('No later clips to move. Keys and audio did not move.');
    });

    it('a layer inside a locked group is refused, from the menu and by drag', async () => {
      const { desk } = await gapped();
      act(() => store().apply('group', groupLayers([desk], 'g1', 'Set')));
      act(() => store().apply('lock', setLocked(['g1'], true)));
      expect(doc().entities.layers[desk]!.locked).toBe(false);
      const locked = serializeProject(doc());
      act(() => ed().selectClips(['b']));
      act(() => ed().setPlayhead(3.5 * S - FRAME));
      choose();
      expect(serializeProject(doc())).toBe(locked);
      drag('b', 'end', -0.5 * PPS);
      expect(serializeProject(doc())).toBe(locked);
    });

    it('a Cmd drag on a locked layer is refused', async () => {
      const { desk } = await gapped();
      act(() => store().apply('lock', setLocked([desk], true)));
      const locked = serializeProject(doc());
      drag('b', 'end', -0.5 * PPS);
      expect(serializeProject(doc())).toBe(locked);
      expect(titles()).toContain('“desk” is locked');
    });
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

  describe('moving a clip by dragging (AC1, AC2; DEV-161)', () => {
    const S = TIMEBASE;
    const PPS = 80; // the initial zoom, px per second; a frame is 2.67 px
    const HEADER = 200;
    /** desk's clip at 1–3 s, lamp's at 5–7 s, playhead at 0. */
    async function twoClips() {
      const ids = await setup();
      const clipOf = (layerId: string) => Object.values(doc().entities.clips).find((c) => c.layerId === layerId)!.id;
      const d = clipOf(ids.desk);
      const l = clipOf(ids.lamp);
      act(() => store().apply('setup', setSpans([{ id: d, start: 1 * S, duration: 2 * S }, { id: l, start: 5 * S, duration: 2 * S }])));
      act(() => ed().setPlayhead(0));
      return { ...ids, d, l };
    }
    /** Drags the middle of a clip by dx px. jsdom has no layout, so the clip's box is given from its times. */
    function dragClip(clipId: string, dx: number, extra: { altKey?: boolean } = {}) {
      const el = timeline().querySelector<HTMLElement>(`[data-clip="${clipId}"]`)!;
      const c = doc().entities.clips[clipId]!;
      const left = HEADER + (c.start / S) * PPS;
      const right = left + (c.duration / S) * PPS;
      vi.spyOn(el, 'getBoundingClientRect').mockReturnValue({ left, right, top: 0, bottom: 28, width: right - left, height: 28, x: left, y: 0, toJSON: () => ({}) });
      const x0 = (left + right) / 2;
      fireEvent.pointerDown(el, { button: 0, pointerId: 1, clientX: x0 });
      fireEvent.pointerMove(el, { pointerId: 1, clientX: x0 + dx / 2, ...extra });
      fireEvent.pointerMove(el, { pointerId: 1, clientX: x0 + dx, ...extra });
      fireEvent.pointerUp(el, { pointerId: 1, clientX: x0 + dx, ...extra });
    }

    it('lands on a frame, keeps its length, and is one undo step', async () => {
      const { d } = await twoClips();
      const past = store().past.length;
      dragClip(d, 1.5 * PPS + 1); // 1.5125 s: between frames
      const c = doc().entities.clips[d]!;
      expect(c.start).toBe(75 * FRAME); // 2.5125 s → frame 75 (2.5 s)
      expect(c.start % FRAME).toBe(0);
      expect(c.duration).toBe(2 * S);
      expect(store().past.length).toBe(past + 1);
      expect(store().past.at(-1)?.label).toBe('Move clip of “desk”');
      valid();
      act(() => void store().undo());
      expect(doc().entities.clips[d]!.start).toBe(1 * S);
    });

    it('with snapping on, the start snaps to another clip’s edge within 6 px; off, or with Alt, it does not', async () => {
      const { d } = await twoClips();
      // The start lands 4 px (1.5 frames) after lamp's end at 7 s.
      const dx = 6 * PPS + 4;
      expect(ed().snap).toBe(true);
      dragClip(d, dx);
      expect(doc().entities.clips[d]!.start).toBe(7 * S);
      act(() => void store().undo());
      dragClip(d, dx, { altKey: true });
      expect(doc().entities.clips[d]!.start).toBe(212 * FRAME); // 7.05 s → the nearest frame, 7.067 s
      act(() => void store().undo());
      fireEvent.click(within(timeline()).getByRole('button', { name: /^Snap/ }));
      expect(ed().snap).toBe(false);
      dragClip(d, dx);
      expect(doc().entities.clips[d]!.start).toBe(212 * FRAME);
      // Snapping is a preference the editor keeps across projects: turn it back on for the other tests.
      fireEvent.click(within(timeline()).getByRole('button', { name: /^Snap/ }));
      expect(ed().snap).toBe(true);
    });

    it('with snapping on, the end snaps to another clip’s edge too', async () => {
      const { d } = await twoClips();
      // The end lands 4 px before lamp's start at 5 s.
      dragClip(d, 2 * PPS - 4);
      const c = doc().entities.clips[d]!;
      expect(c.start + c.duration).toBe(5 * S);
    });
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

  it('the camera cannot be deleted from Layers, the canvas or the timeline; with others selected only they go (CAM-01 AC2)', async () => {
    const { desk } = await setup();
    const cameraRow = screen.getByRole('treeitem', { name: /Camera/ });
    fireEvent.click(cameraRow);
    expect(ed().selection).toEqual(['c1']);
    const before = serializeProject(doc());
    const layersDelete = within(screen.getByRole('region', { name: 'Project layers' })).getByRole('button', { name: /^Delete/ });
    expect(layersDelete).toHaveProperty('disabled', true);
    key(cameraRow, 'Delete', 'Delete');
    key(canvas(), 'Delete', 'Delete');
    key(canvas(), 'Backspace', 'Backspace');
    fireEvent.click(within(timeline()).getByRole('button', { name: /^Delete/ }));
    expect(serializeProject(doc())).toBe(before);
    expect(useToastStore.getState().toasts.map((t) => t.title)).toContain('The camera cannot be deleted');
    // The camera and a layer: the layer is deleted, the camera stays first.
    fireEvent.click(screen.getByRole('treeitem', { name: /desk/ }), { metaKey: true });
    expect(ed().selection).toEqual(['c1', desk]);
    key(canvas(), 'Delete', 'Delete');
    expect(doc().entities.layers[desk]).toBeUndefined();
    expect(doc().entities.layers.c1?.kind).toBe('camera');
    expect(doc().order.visualRoot[0]).toBe('c1');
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

  it('a press on the ruler gives the timeline focus, so Mod+C, Mod+V and Delete still reach it (KI-36)', async () => {
    await setup();
    (document.activeElement as HTMLElement | null)?.blur();
    expect(document.activeElement).toBe(document.body);
    fireEvent.pointerDown(screen.getByTestId('ruler'), { button: 0, pointerId: 1, clientX: 40 });
    expect(document.activeElement).toBe(timeline());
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
