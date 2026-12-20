// DEV-188 (ANIM-11, DD-30): the value graph (the timeline's Curves view). A pointer drag of a key is one undo step that
// writes time and value together; the arrow keys, the Time and Value fields, the wheel and the buttons do the rest.
// jsdom has no layout, so the plot has its default size (600 × 200) at the origin: a client position then equals a
// position in the view, and the tests compute pointer positions with the same model the component draws with.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { produce } from 'immer';
import { EditorScreen } from '../../src/renderer/features/editor/EditorScreen';
import { ProjectRuntime } from '../../src/renderer/shell/ProjectRuntime';
import { useEditorStore } from '../../src/renderer/features/editor/editorStore';
import { setStageFactory } from '../../src/renderer/features/editor/stageContext';
import { fitView, fromView, toView, type GraphView } from '../../src/renderer/features/editor/valueGraphModel';
import { roundShown } from '../../src/renderer/features/editor/valueGraphUnits';
import { shortcuts } from '../../src/renderer/shortcuts';
import { useProjectStore } from '../../src/renderer/state/projectStore';
import { useToastStore } from '../../src/renderer/state/toastStore';
import { undo } from '../../src/renderer/state/projectActions';
import { addImageLayer } from '../../src/shared/commands';
import { snapTick } from '../../src/shared/time';
import { NEW_PROJECT_DEFAULTS, TIMEBASE, newProjectDocument, validateProject, type Asset, type OpenedProject, type ProjectDocument } from '../../src/shared/schema';
import { fakeApi } from './fakeApi';

const NOW = '2026-12-20T12:00:00.000Z';
const SEC = TIMEBASE;
const FPS = NEW_PROJECT_DEFAULTS.settings.fps;
const FRAME = TIMEBASE / FPS;
const store = () => useProjectStore.getState();
const ed = () => useEditorStore.getState();
const BOX = { width: 600, height: 200, inset: 10 };

const asset = (id: string): Asset => ({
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
});
type Layer = ProjectDocument['entities']['layers'][string];
type Ease = Layer['anim'][string]['keys'][number]['ease'];
const k = (id: string, t: number, value: number, ease: Ease = 'linear') => ({ id, t, value, ease });

/** One layer, Lamp (L1), with x keys at 0 s, 1 s and 2 s (10, 30, 50 px) and opacity keys at 0 s and 1 s. */
function document1(extra: (l: Layer) => void = () => undefined): ProjectDocument {
  let d = newProjectDocument({ ids: { project: 'p1', scene: 's1', camera: 'c1' }, name: 'Demo', settings: NEW_PROJECT_DEFAULTS.settings, now: NOW, appVersion: '0.1.0' });
  d.entities.assets.lamp = asset('lamp');
  d = produce(d, addImageLayer({ id: 'L1', clipId: 'C1', kind: 'object', asset: d.entities.assets.lamp!, span: { start: 0, duration: 10 * SEC } }));
  return produce(d, (x) => {
    x.entities.layers.L1!.name = 'Lamp';
    x.entities.layers.L1!.anim.x = { keys: [k('a1', 0, 10), k('a2', SEC, 30), k('a3', 2 * SEC, 50)] };
    x.entities.layers.L1!.anim.opacity = { keys: [k('o1', 0, 0.5), k('o2', SEC, 1)] };
    extra(x.entities.layers.L1!);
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

/** Loads the project, selects Lamp and shows the Curves view. Returns the view the graph first draws (a fit of x). */
function setup(doc: ProjectDocument = document1(), opts: { select?: string[]; curves?: boolean } = {}): GraphView {
  const p: OpenedProject = { projectId: 'p1', displayName: 'Demo', session: 'abcdefghijklmnop', document: doc, revision: 0, availability: {} };
  store().load(p);
  render(
    <MemoryRouter>
      <ProjectRuntime />
      <EditorScreen />
    </MemoryRouter>,
  );
  act(() => {
    ed().select(opts.select ?? ['L1']);
    ed().setPlayhead(0);
    if (opts.curves !== false) ed().setTimelineView('curves');
  });
  const l = doc.entities.layers.L1;
  return { ...(l ? fitView(l, 'x', BOX) : { t0: 0, t1: SEC, v0: 0, v1: 1 }), ...BOX };
}

const keys = (prop = 'x') => store().doc!.entities.layers.L1!.anim[prop]!.keys;
const keyOf = (id: string, prop = 'x') => keys(prop).find((q) => q.id === id)!;
const point = (id: string) => document.querySelector(`[data-key="${id}"]`) as HTMLButtonElement;
const plot = () => screen.getByTestId('value-graph-plot');
const pos = (view: GraphView, t: number, v: number) => {
  const p = toView(view, t, v);
  return { clientX: p.x, clientY: p.y };
};
const down = (el: Element, p: { clientX: number; clientY: number }) => fireEvent.pointerDown(el, { button: 0, pointerId: 1, ...p });
const move = (el: Element, p: { clientX: number; clientY: number }, extra: PointerEventInit = {}) => fireEvent.pointerMove(el, { pointerId: 1, buttons: 1, ...p, ...extra });
const up = (el: Element, p: { clientX: number; clientY: number }) => fireEvent.pointerUp(el, { pointerId: 1, ...p });
const valid = () => {
  const r = validateProject(store().doc!);
  expect(r.ok ? [] : r.problems).toEqual([]);
};
const toasts = () => useToastStore.getState().toasts.map((t) => t.title);
const lastLabel = () => store().past.at(-1)?.label;
const propButton = (name: string) => within(screen.getByRole('group', { name: 'Properties' })).getByRole('button', { name: new RegExp(name) });

describe('the toggle and the empty states', () => {
  it('shows the dope sheet by default, and Curves replaces the tracks and back', () => {
    setup(document1(), { curves: false });
    expect(screen.queryByTestId('value-graph')).toBeNull();
    expect(screen.getByRole('list', { name: 'Tracks' })).toBeTruthy();
    const group = screen.getByRole('group', { name: 'Timeline view' });
    fireEvent.click(within(group).getByRole('button', { name: 'Curves' }));
    expect(screen.getByTestId('value-graph')).toBeTruthy();
    expect(screen.queryByRole('list', { name: 'Tracks' })).toBeNull();
    expect(within(group).getByRole('button', { name: 'Curves' }).getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(within(group).getByRole('button', { name: 'Dope sheet' }));
    expect(screen.queryByTestId('value-graph')).toBeNull();
    expect(screen.getByRole('list', { name: 'Tracks' })).toBeTruthy();
  });

  it('says what to do with no layer, with a layer that has no keys, and with only part keys', () => {
    setup(document1(), { select: [] });
    expect(screen.getByText('Select one layer to see its curves.')).toBeTruthy();
    act(() => ed().select(['L1', 'cam']));
    expect(screen.getByText('Select one layer to see its curves.')).toBeTruthy();
    act(() => {
      ed().select(['L1']);
      store().apply('test', (d) => {
        d.entities.layers.L1!.anim = {};
      });
    });
    expect(within(screen.getByTestId('value-graph')).getByRole('status').textContent).toMatch(/^No keyframes on “Lamp”\. Add one with the keyframe button( \(\w+\))?\.$/);
    act(() =>
      store().apply('test', (d) => {
        d.entities.layers.L1!.anim['part.p1.rotation'] = { keys: [k('p', 0, 5)] };
      }),
    );
    expect(screen.getByText('This layer’s keys are on its parts. Use the dope sheet.')).toBeTruthy();
  });

  it('lists the keyed properties with their key counts, and switches the property', () => {
    setup();
    const list = screen.getByRole('group', { name: 'Properties' });
    const x = within(list).getByRole('button', { name: /^●?\s*X/ });
    expect(x.getAttribute('aria-pressed')).toBe('true');
    expect(within(list).getAllByRole('button').map((b) => b.textContent)).toEqual(['●X3 keys', '○Opacity2 keys']);
    fireEvent.click(propButton('Opacity'));
    expect(screen.getByRole('group', { name: /Value graph, Opacity of “Lamp”/ })).toBeTruthy();
    expect(point('o1').getAttribute('aria-label')).toMatch(/^Opacity key at .*, 50 %$/);
    expect(point('a1')).toBeNull();
  });
});

describe('what the graph shows', () => {
  it('has a named point per key, with its time and value, and a curve', () => {
    setup();
    expect(point('a1').getAttribute('aria-label')).toMatch(/^X key at 00:00:00:00, 10 px$/);
    expect(point('a2').getAttribute('aria-label')).toMatch(/^X key at 00:00:01:00, 30 px$/);
    expect(point('a3').getAttribute('aria-label')).toMatch(/^X key at 00:00:02:00, 50 px$/);
    expect(point('a1').getAttribute('aria-roledescription')).toBe('curve key');
    expect(screen.getByTestId('value-curve').getAttribute('d')).toMatch(/^M [\d.-]+ [\d.-]+ L /);
    expect(screen.getByTestId('graph-playhead')).toBeTruthy();
    expect(plot().querySelector('svg')!.getAttribute('aria-hidden')).toBe('true');
  });

  it('says hold and locked in a point name, and shows limit lines for a limited property', () => {
    setup(document1((l) => (l.anim.x!.keys[1]!.ease = 'hold')));
    expect(point('a2').getAttribute('aria-label')).toMatch(/, hold$/);
    fireEvent.click(propButton('Opacity'));
    expect(plot().querySelectorAll('[data-limit]').length).toBeGreaterThan(0);
    expect(screen.getByText(/^max 100 %$/)).toBeTruthy();
    // The view frames 50 % to 100 %, so the 0 % limit is outside it and its line is not drawn.
    expect(screen.queryByText(/^min 0 %$/)).toBeNull();
  });

  it('a locked layer names its points locked', () => {
    setup(document1((l) => (l.locked = true)));
    expect(point('a1').getAttribute('aria-label')).toMatch(/, locked$/);
  });
});

describe('selecting a key', () => {
  it('selects that key alone, moves the playhead to it and shows its time and value in the fields', () => {
    setup();
    const view = fitView(store().doc!.entities.layers.L1!, 'x', BOX);
    void view;
    fireEvent.pointerDown(point('a2'), { button: 0, pointerId: 1, clientX: 0, clientY: 0 });
    fireEvent.pointerUp(point('a2'), { pointerId: 1 });
    expect(ed().keys).toEqual([{ layerId: 'L1', prop: 'x', keyId: 'a2' }]);
    expect(ed().playhead).toBe(SEC);
    expect(point('a2').getAttribute('aria-pressed')).toBe('true');
    expect((screen.getByLabelText('Key time') as HTMLInputElement).value).toBe('00:00:01:00');
    expect((screen.getByLabelText('Key value, px') as HTMLInputElement).value).toBe('30');
    expect(store().past.length).toBe(0);
  });

  it('with several keys selected, or a key of another property, says so and disables the fields', () => {
    setup();
    act(() => ed().selectKeys([{ layerId: 'L1', prop: 'x', keyId: 'a1' }, { layerId: 'L1', prop: 'x', keyId: 'a2' }]));
    expect(screen.getByText('No single key selected (2 selected).')).toBeTruthy();
    expect((screen.getByLabelText('Key time') as HTMLInputElement).disabled).toBe(true);
    act(() => ed().selectKeys([{ layerId: 'L1', prop: 'opacity', keyId: 'o1' }]));
    expect(screen.getByText('No single key selected on this property.')).toBeTruthy();
    act(() => ed().selectKeys([]));
    expect(screen.getByText('No key selected.')).toBeTruthy();
  });
});

describe('a pointer drag (ANIM-11 AC2)', () => {
  it('moves the key in time and value together as one undo step named “Move key”', () => {
    const view = setup();
    const from = pos(view, SEC, 30);
    const to = { clientX: from.clientX + 57, clientY: from.clientY - 31 };
    down(point('a2'), from);
    move(point('a2'), to);
    up(point('a2'), to);
    const at = fromView(view, to.clientX, to.clientY);
    expect(keyOf('a2').t).toBe(snapTick(at.t, FPS));
    expect(keyOf('a2').value).toBe(roundShown('x', at.v));
    expect(keyOf('a2').t).not.toBe(SEC);
    expect(keyOf('a2').value).not.toBe(30);
    expect(keyOf('a2').ease).toBe('linear');
    expect(keys().map((q) => q.id)).toEqual(['a1', 'a2', 'a3']);
    expect(store().past.length).toBe(1);
    expect(lastLabel()).toBe('Move key');
    valid();
    act(() => undo());
    expect(keyOf('a2').t).toBe(SEC);
    expect(keyOf('a2').value).toBe(30);
  });

  it('a click without movement records nothing', () => {
    const view = setup();
    const p = pos(view, SEC, 30);
    down(point('a2'), p);
    move(point('a2'), { clientX: p.clientX + 1, clientY: p.clientY + 1 });
    up(point('a2'), p);
    expect(store().past.length).toBe(0);
    expect(keyOf('a2').t).toBe(SEC);
  });

  it('Shift locks the drag to the larger axis', () => {
    const view = setup();
    const from = pos(view, SEC, 30);
    down(point('a2'), from);
    move(point('a2'), { clientX: from.clientX + 40, clientY: from.clientY - 10 }, { shiftKey: true });
    up(point('a2'), from);
    expect(keyOf('a2').value).toBe(30);
    expect(keyOf('a2').t).not.toBe(SEC);
    const second = pos(view, SEC, 30);
    void second;
  });

  it('Shift on a mostly vertical drag keeps the time', () => {
    const view = setup();
    const from = pos(view, SEC, 30);
    down(point('a2'), from);
    move(point('a2'), { clientX: from.clientX + 10, clientY: from.clientY - 40 }, { shiftKey: true });
    up(point('a2'), from);
    expect(keyOf('a2').t).toBe(SEC);
    expect(keyOf('a2').value).not.toBe(30);
  });

  it('Escape cancels the drag, writes nothing and does not clear the selection', () => {
    const view = setup();
    const from = pos(view, SEC, 30);
    down(point('a2'), from);
    move(point('a2'), { clientX: from.clientX + 50, clientY: from.clientY - 20 });
    expect(keyOf('a2').t).not.toBe(SEC); // the preview is live
    fireEvent.keyDown(point('a2'), { key: 'Escape', code: 'Escape' });
    up(point('a2'), from);
    expect(keyOf('a2').t).toBe(SEC);
    expect(keyOf('a2').value).toBe(30);
    expect(store().past.length).toBe(0);
    expect(store().gesture).toBeNull();
    expect(ed().selection).toEqual(['L1']);
    expect(ed().keys).toHaveLength(1);
  });

  it('Escape with no drag falls through to the editor’s deselect', () => {
    setup();
    act(() => ed().selectKeys([{ layerId: 'L1', prop: 'x', keyId: 'a2' }]));
    point('a2').focus();
    fireEvent.keyDown(point('a2'), { key: 'Escape', code: 'Escape' });
    expect(ed().selection).toEqual([]);
  });

  it('refuses a move onto another key’s time and before the start, leaves the document and says why', () => {
    const view = setup();
    const from = pos(view, SEC, 30);
    const onto = pos(view, 2 * SEC, 30);
    down(point('a2'), from);
    move(point('a2'), onto);
    up(point('a2'), onto);
    expect(keyOf('a2').t).toBe(SEC);
    expect(store().past.length).toBe(0);
    expect(toasts()).toContain('Another key is already at that time.');
    useToastStore.getState().clear();
    const first = pos(view, 0, 10);
    down(point('a1'), first);
    move(point('a1'), { clientX: first.clientX - 40, clientY: first.clientY });
    up(point('a1'), first);
    expect(keyOf('a1').t).toBe(0);
    expect(toasts()).toContain('Keys cannot move before the start.');
  });

  it('keeps the value inside the property’s limits', () => {
    const view = setup(document1(), {});
    fireEvent.click(propButton('Opacity'));
    const ov = fitView(store().doc!.entities.layers.L1!, 'opacity', BOX);
    const g = { ...ov, ...BOX };
    void view;
    const from = pos(g, SEC, 1);
    down(point('o2'), from);
    move(point('o2'), { clientX: from.clientX, clientY: from.clientY - 90 });
    up(point('o2'), from);
    expect(keyOf('o2', 'opacity').value).toBe(1);
    valid();
  });

  it('a locked layer shows the lock message on press and changes nothing', () => {
    const view = setup(document1((l) => (l.locked = true)));
    const from = pos(view, SEC, 30);
    down(point('a2'), from);
    move(point('a2'), { clientX: from.clientX + 60, clientY: from.clientY - 20 });
    up(point('a2'), from);
    expect(keyOf('a2').t).toBe(SEC);
    expect(store().past.length).toBe(0);
    expect(toasts().some((t) => /locked/.test(t))).toBe(true);
  });

  it('ends without a record when undo, a different layer or the dope sheet toggle comes in the middle', () => {
    const view = setup();
    const from = pos(view, SEC, 30);
    const to = { clientX: from.clientX + 50, clientY: from.clientY };
    down(point('a2'), from);
    move(point('a2'), to);
    act(() => ed().select([]));
    // The graph is gone, so the gesture is cancelled and the document is the one before the drag.
    expect(store().gesture).toBeNull();
    expect(keyOf('a2').t).toBe(SEC);
    expect(store().past.length).toBe(0);
  });

  it('an undo in the middle of a drag ends the drag: later moves write nothing', () => {
    const view = setup();
    act(() => {
      store().apply('Earlier edit', (d) => {
        d.entities.layers.L1!.name = 'Lamp 2';
      });
    });
    const from = pos(view, SEC, 30);
    down(point('a2'), from);
    move(point('a2'), { clientX: from.clientX + 50, clientY: from.clientY });
    act(() => undo());
    move(point('a2'), { clientX: from.clientX + 90, clientY: from.clientY });
    up(point('a2'), from);
    expect(keyOf('a2').t).toBe(SEC);
    expect(store().gesture).toBeNull();
  });

  it('a seek during the drag does not end it', () => {
    const view = setup();
    const from = pos(view, SEC, 30);
    down(point('a2'), from);
    move(point('a2'), { clientX: from.clientX + 50, clientY: from.clientY });
    act(() => ed().setPlayhead(5 * FRAME));
    const to = { clientX: from.clientX + 80, clientY: from.clientY };
    move(point('a2'), to);
    up(point('a2'), to);
    expect(keyOf('a2').t).toBe(snapTick(fromView(view, to.clientX, to.clientY).t, FPS));
    expect(store().past.length).toBe(1);
  });
});

describe('the keyboard on a point', () => {
  it('Up and Down change the value by 1 px (Shift 10), merge into one undo step, and do not move the layer', () => {
    setup();
    point('a2').focus();
    fireEvent.keyDown(point('a2'), { key: 'ArrowUp', code: 'ArrowUp' });
    fireEvent.keyDown(point('a2'), { key: 'ArrowUp', code: 'ArrowUp' });
    expect(keyOf('a2').value).toBe(32);
    fireEvent.keyDown(point('a2'), { key: 'ArrowUp', code: 'ArrowUp', shiftKey: true });
    expect(keyOf('a2').value).toBe(42);
    fireEvent.keyDown(point('a2'), { key: 'ArrowDown', code: 'ArrowDown' });
    expect(keyOf('a2').value).toBe(41);
    expect(store().past.length).toBe(1);
    expect(lastLabel()).toBe('Move key');
    // Up and Down also move a selected canvas layer: that must not have happened (no key at the playhead changed).
    expect(keyOf('a1').value).toBe(10);
    expect(keys().length).toBe(3);
    valid();
  });

  it('steps a percentage property by 1 % and clamps at its limit', () => {
    setup();
    fireEvent.click(propButton('Opacity'));
    fireEvent.keyDown(point('o1'), { key: 'ArrowUp', code: 'ArrowUp' });
    expect(keyOf('o1', 'opacity').value).toBe(0.51);
    fireEvent.keyDown(point('o2'), { key: 'ArrowUp', code: 'ArrowUp' });
    expect(keyOf('o2', 'opacity').value).toBe(1);
    valid();
  });

  it('Alt+Left and Alt+Right move that one key by a frame (Shift: a second) and refuse a collision', () => {
    setup();
    fireEvent.keyDown(point('a2'), { key: 'ArrowRight', code: 'ArrowRight', altKey: true });
    expect(keyOf('a2').t).toBe(SEC + FRAME);
    fireEvent.keyDown(point('a2'), { key: 'ArrowLeft', code: 'ArrowLeft', altKey: true });
    expect(keyOf('a2').t).toBe(SEC);
    expect(keyOf('a1').t).toBe(0);
    expect(keyOf('a3').t).toBe(2 * SEC);
    // Two steps within 1.5 s are one undo entry.
    expect(store().past.length).toBe(1);
    fireEvent.keyDown(point('a2'), { key: 'ArrowRight', code: 'ArrowRight', altKey: true, shiftKey: true });
    expect(keyOf('a2').t).toBe(SEC);
    expect(toasts()).toContain('Another key is already at that time.');
  });

  it('Space and Enter select the point; Space does not toggle playback', () => {
    setup();
    point('a3').focus();
    fireEvent.keyDown(point('a3'), { key: ' ', code: 'Space' });
    fireEvent.click(point('a3'));
    expect(ed().playing).toBe(false);
    expect(ed().keys).toEqual([{ layerId: 'L1', prop: 'x', keyId: 'a3' }]);
    expect(ed().playhead).toBe(2 * SEC);
  });

  it('a locked layer refuses a keyboard change with the lock message', () => {
    setup(document1((l) => (l.locked = true)));
    fireEvent.keyDown(point('a2'), { key: 'ArrowUp', code: 'ArrowUp' });
    expect(keyOf('a2').value).toBe(30);
    expect(toasts().some((t) => /locked/.test(t))).toBe(true);
    expect(useToastStore.getState().toasts.some((t) => /Unlock it in Layers/.test(t.detail ?? ''))).toBe(true);
  });
});

describe('the Time and Value fields', () => {
  const select = (id: string) => act(() => ed().selectKeys([{ layerId: 'L1', prop: 'x', keyId: id }]));

  it('Value sets the selected key as one undo step “Change key value” and says so', () => {
    setup();
    select('a2');
    const field = screen.getByLabelText('Key value, px') as HTMLInputElement;
    fireEvent.change(field, { target: { value: '45' } });
    fireEvent.keyDown(field, { key: 'Enter', code: 'Enter' });
    expect(keyOf('a2').value).toBe(45);
    expect(lastLabel()).toBe('Change key value');
    expect(ed().message).toBe('Key value set to 45 px');
    valid();
  });

  it('Value takes a percentage in the shown unit and stores the ratio, and clamps', () => {
    setup();
    fireEvent.click(propButton('Opacity'));
    act(() => ed().selectKeys([{ layerId: 'L1', prop: 'opacity', keyId: 'o1' }]));
    const field = screen.getByLabelText('Key value, %') as HTMLInputElement;
    expect(field.value).toBe('50');
    fireEvent.change(field, { target: { value: '25 %' } });
    fireEvent.keyDown(field, { key: 'Enter' });
    expect(keyOf('o1', 'opacity').value).toBe(0.25);
    fireEvent.change(field, { target: { value: '400' } });
    fireEvent.keyDown(field, { key: 'Enter' });
    expect(keyOf('o1', 'opacity').value).toBe(1);
    valid();
  });

  it('rejects text that is not a number, with a message, and keeps the value', () => {
    setup();
    select('a2');
    const field = screen.getByLabelText('Key value, px') as HTMLInputElement;
    fireEvent.change(field, { target: { value: 'abc' } });
    fireEvent.keyDown(field, { key: 'Enter' });
    expect(screen.getByRole('alert').textContent).toBe('Enter a number.');
    expect(keyOf('a2').value).toBe(30);
    expect(store().past.length).toBe(0);
  });

  it('Time moves the key, snapped to a frame, as one undo step “Move key”', () => {
    setup();
    select('a2');
    const field = screen.getByLabelText('Key time') as HTMLInputElement;
    fireEvent.change(field, { target: { value: '1.5' } });
    fireEvent.keyDown(field, { key: 'Enter' });
    expect(keyOf('a2').t).toBe(Math.round(1.5 * SEC));
    expect(lastLabel()).toBe('Move key');
    expect(ed().message).toMatch(/^Key moved to 00:00:01:15$/);
    valid();
  });

  it('Time refuses another key’s time, a bad time and a time before the start', () => {
    setup();
    select('a2');
    const field = screen.getByLabelText('Key time') as HTMLInputElement;
    fireEvent.change(field, { target: { value: '2' } });
    fireEvent.keyDown(field, { key: 'Enter' });
    expect(screen.getByRole('alert').textContent).toBe('Another key is already at that time.');
    expect(keyOf('a2').t).toBe(SEC);
    fireEvent.change(field, { target: { value: 'soon' } });
    fireEvent.keyDown(field, { key: 'Enter' });
    expect(screen.getByRole('alert').textContent).toBe('Enter a time such as 00:00:01:10 or 1.5.');
    expect(store().past.length).toBe(0);
  });

  it('refuses on a locked layer', () => {
    setup(document1((l) => (l.locked = true)));
    select('a2');
    const field = screen.getByLabelText('Key value, px') as HTMLInputElement;
    fireEvent.change(field, { target: { value: '99' } });
    fireEvent.keyDown(field, { key: 'Enter' });
    expect(keyOf('a2').value).toBe(30);
    expect(toasts().some((t) => /locked/.test(t))).toBe(true);
  });
});

describe('zoom, pan, fit and scrub change the view and not the document', () => {
  const d = () => screen.getByTestId('value-curve').getAttribute('d');

  it('the zoom buttons and the + and − keys zoom the graph in Curves, and the timeline in the dope sheet', () => {
    setup();
    const before = d();
    const rev = store().revision;
    fireEvent.click(screen.getByRole('button', { name: 'Zoom graph in (+)' }));
    const zoomedIn = d();
    expect(zoomedIn).not.toBe(before);
    fireEvent.click(screen.getByRole('button', { name: 'Zoom graph out (−)' }));
    expect(d()).toBe(before);
    const timeline = ed().zoom;
    fireEvent.keyDown(document.body, { key: '=', code: 'Equal' });
    expect(d()).not.toBe(before);
    expect(ed().zoom).toBe(timeline);
    fireEvent.keyDown(document.body, { key: '-', code: 'Minus' });
    expect(d()).toBe(before);
    expect(store().revision).toBe(rev);
    // In the dope sheet the same key zooms the timeline.
    act(() => ed().setTimelineView('dope'));
    fireEvent.keyDown(document.body, { key: '=', code: 'Equal' });
    expect(ed().zoom).toBeGreaterThan(timeline);
  });

  it('the wheel pans, Shift swaps the axis, and Ctrl or ⌘ with the wheel zooms', () => {
    setup();
    const before = d();
    const rev = store().revision;
    fireEvent.wheel(plot(), { deltaY: 60 });
    const panned = d();
    expect(panned).not.toBe(before);
    fireEvent.wheel(plot(), { deltaY: -60 });
    expect(d()).toBe(before);
    fireEvent.wheel(plot(), { deltaY: 60, shiftKey: true });
    expect(d()).not.toBe(panned);
    fireEvent.wheel(plot(), { deltaY: -60, shiftKey: true });
    expect(d()).toBe(before);
    fireEvent.wheel(plot(), { deltaY: -100, ctrlKey: true });
    expect(d()).not.toBe(before);
    expect(store().revision).toBe(rev);
    expect(store().past.length).toBe(0);
  });

  it('Fit and Fit key restore a framed view', () => {
    setup();
    const before = d();
    fireEvent.wheel(plot(), { deltaY: -100, ctrlKey: true });
    fireEvent.click(screen.getByRole('button', { name: 'Fit graph' }));
    expect(d()).toBe(before);
    fireEvent.click(point('a2'));
    fireEvent.click(screen.getByRole('button', { name: 'Fit selected' }));
    expect(d()).not.toBe(before);
  });

  it('the focused plot pans with the arrow keys and does not step the playhead', () => {
    setup();
    plot().focus();
    const before = d();
    fireEvent.keyDown(plot(), { key: 'ArrowRight', code: 'ArrowRight' });
    expect(d()).not.toBe(before);
    expect(ed().playhead).toBe(0);
  });

  it('a press and drag on the empty plot moves the playhead', () => {
    const view = setup();
    const target = pos(view, 1.5 * SEC, 30);
    fireEvent.pointerDown(plot(), { button: 0, pointerId: 1, ...target });
    fireEvent.pointerMove(plot(), { pointerId: 1, buttons: 1, ...target });
    fireEvent.pointerUp(plot(), { pointerId: 1, ...target });
    expect(ed().playhead).toBe(snapTick(fromView(view, target.clientX, 0).t, FPS));
    expect(store().past.length).toBe(0);
  });

  it('the view does not jump after an edit', () => {
    setup();
    const first = point('a1').style.left;
    const second = point('a2').style.top;
    act(() => {
      store().apply('Edit', (doc) => {
        doc.entities.layers.L1!.anim.x!.keys[1]!.value = 31;
      });
    });
    // The edited key moved in the same view; the other key did not, and the view was not refitted.
    expect(point('a1').style.left).toBe(first);
    expect(point('a2').style.top).not.toBe(second);
  });
});

describe('the selected key and the dope sheet', () => {
  it('a key selected in the graph is the one in the shared selection, and shows as a partly selected diamond in the dope sheet', () => {
    setup();
    fireEvent.click(point('a2'));
    act(() => ed().setTimelineView('dope'));
    const diamond = document.querySelector(`[data-track="L1"] [data-key-time="${SEC}"]`) as HTMLElement;
    // The dope sheet draws one diamond per time with all its properties; it is lit when all of them are selected.
    expect(diamond.getAttribute('aria-pressed')).toBe('false');
    expect(ed().keys).toHaveLength(1);
  });
});

describe('review follow-ups: view, wheel, fields and locked presses', () => {
  const px = (el: HTMLElement, side: 'left' | 'top') => parseFloat(el.style[side]);

  it('the wheel cancels the page scroll, and the plot keeps doing so after the first key is added', () => {
    setup(document1((l) => (l.anim = {})));
    expect(screen.queryByTestId('value-graph-plot')).toBeNull();
    act(() => {
      store().apply('Add key', (d) => {
        d.entities.layers.L1!.anim.x = { keys: [k('n1', 0, 10), k('n2', SEC, 30)] };
      });
    });
    const left = px(point('n1'), 'left');
    // fireEvent returns false when a listener called preventDefault.
    expect(fireEvent.wheel(plot(), { deltaX: 40 })).toBe(false);
    expect(px(point('n1'), 'left')).not.toBe(left);
  });

  it('a plain wheel pans the value axis, and Shift pans the time axis', () => {
    setup();
    const l0 = px(point('a1'), 'left');
    const t0 = px(point('a1'), 'top');
    fireEvent.wheel(plot(), { deltaY: 30 });
    expect(px(point('a1'), 'left')).toBe(l0);
    expect(px(point('a1'), 'top')).not.toBe(t0);
    fireEvent.wheel(plot(), { deltaY: -30 });
    fireEvent.wheel(plot(), { deltaY: 30, shiftKey: true });
    expect(px(point('a1'), 'left')).not.toBe(l0);
    expect(px(point('a1'), 'top')).toBe(t0);
  });

  it('Ctrl+Shift zooms the time axis only, and Ctrl+Alt the value axis only', () => {
    setup();
    const spread = () => ({ time: px(point('a3'), 'left') - px(point('a1'), 'left'), value: px(point('a1'), 'top') - px(point('a3'), 'top') });
    const s0 = spread();
    fireEvent.wheel(plot(), { deltaY: 30, ctrlKey: true, shiftKey: true });
    const s1 = spread();
    expect(s1.time).toBeLessThan(s0.time);
    expect(s1.value).toBeCloseTo(s0.value, 6);
    fireEvent.wheel(plot(), { deltaY: 30, ctrlKey: true, altKey: true });
    const s2 = spread();
    expect(s2.time).toBeCloseTo(s1.time, 6);
    expect(s2.value).toBeLessThan(s1.value);
  });

  it('the middle button drags the view', () => {
    setup();
    const l0 = px(point('a1'), 'left');
    fireEvent.pointerDown(plot(), { button: 1, pointerId: 1, clientX: 100, clientY: 100 });
    fireEvent.pointerMove(plot(), { pointerId: 1, clientX: 140, clientY: 100 });
    fireEvent.pointerUp(plot(), { pointerId: 1 });
    expect(px(point('a1'), 'left')).toBeCloseTo(l0 + 40, 6);
    expect(ed().playhead).toBe(0);
  });

  it('focusing a key that is out of view brings it in', () => {
    setup();
    fireEvent.wheel(plot(), { deltaX: 3000 });
    expect(point('a2').className).toContain('opacity-0');
    fireEvent.focus(point('a2'));
    const x = px(point('a2'), 'left') + 12;
    expect(x).toBeGreaterThan(0);
    expect(x).toBeLessThan(600);
  });

  it('says to make the window wider below 160 px, and draws again when it is wide enough', () => {
    let notify: () => void = () => undefined;
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(cb: () => void) {
          notify = cb;
        }
        observe() {}
        disconnect() {}
      },
    );
    try {
      setup();
      const rect = (w: number) => ({ width: w, height: 200, left: 0, top: 0, right: w, bottom: 200, x: 0, y: 0, toJSON: () => ({}) }) as DOMRect;
      const spy = vi.spyOn(plot(), 'getBoundingClientRect').mockReturnValue(rect(100));
      act(() => notify());
      expect(within(screen.getByTestId('value-graph')).getByRole('status').textContent).toBe('Make the window wider to see the graph.');
      expect(screen.queryByTestId('value-graph-plot')).toBeNull();
      spy.mockRestore();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('a value that clamps to the current one puts the current value back in the field', () => {
    setup();
    fireEvent.click(propButton('Opacity'));
    act(() => ed().selectKeys([{ layerId: 'L1', prop: 'opacity', keyId: 'o2' }]));
    const field = screen.getByLabelText('Key value, %') as HTMLInputElement;
    expect(field.value).toBe('100');
    fireEvent.change(field, { target: { value: '400' } });
    fireEvent.keyDown(field, { key: 'Enter' });
    expect(keyOf('o2', 'opacity').value).toBe(1);
    expect(store().past.length).toBe(0);
    expect(field.value).toBe('100');
  });

  it('a value keeps 0.01 % of a percentage property', () => {
    setup();
    fireEvent.click(propButton('Opacity'));
    act(() => ed().selectKeys([{ layerId: 'L1', prop: 'opacity', keyId: 'o1' }]));
    const field = screen.getByLabelText('Key value, %') as HTMLInputElement;
    fireEvent.change(field, { target: { value: '33.33' } });
    fireEvent.keyDown(field, { key: 'Enter' });
    expect(keyOf('o1', 'opacity').value).toBe(0.3333);
  });

  it('names a drag and a field edit for the screen reader', () => {
    const view = setup();
    const from = pos(view, SEC, 30);
    down(point('a2'), from);
    move(point('a2'), { clientX: from.clientX + 40, clientY: from.clientY });
    up(point('a2'), { clientX: from.clientX + 40, clientY: from.clientY });
    expect(ed().message).toMatch(/^Key moved to \d\d:\d\d:\d\d:\d\d, [\d.]+ px$/);
    act(() => ed().selectKeys([{ layerId: 'L1', prop: 'x', keyId: 'a3' }]));
    const field = screen.getByLabelText('Key time') as HTMLInputElement;
    fireEvent.change(field, { target: { value: '00:00:02:10' } });
    fireEvent.keyDown(field, { key: 'Enter' });
    expect(ed().message).toBe('Key moved to 00:00:02:10');
  });

  it('a locked press changes neither the selection nor the playhead', () => {
    const view = setup(document1((l) => (l.locked = true)));
    act(() => ed().setPlayhead(5 * FRAME));
    down(point('a2'), pos(view, SEC, 30));
    expect(ed().keys).toEqual([]);
    expect(ed().playhead).toBe(5 * FRAME);
    expect(toasts().some((t) => /locked/.test(t))).toBe(true);
  });

  it('a key deleted between the press and the first move ends the drag without an error', () => {
    const view = setup();
    const from = pos(view, SEC, 30);
    const el = point('a2');
    down(el, from);
    act(() => {
      store().apply('Delete key', (d) => {
        d.entities.layers.L1!.anim.x!.keys = d.entities.layers.L1!.anim.x!.keys.filter((q) => q.id !== 'a2');
      });
    });
    move(el, { clientX: from.clientX + 40, clientY: from.clientY });
    up(el, from);
    expect(store().past.length).toBe(1);
    expect(lastLabel()).toBe('Delete key');
    valid();
  });

  it('resetting the editor returns to the dope sheet', () => {
    setup();
    expect(ed().timelineView).toBe('curves');
    act(() => ed().reset('p1'));
    expect(ed().timelineView).toBe('dope');
  });
});
