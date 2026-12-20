// DEV-183 (ANIM-08) in the editor: the ease graph in the Inspector. Pointer drags are one undo step, handles work from
// the keyboard, the number fields stay in step, and a locked layer refuses. jsdom has no layout, so the graph's box is
// given as 268 × 150 at the origin: a client position then equals a position in the graph's view units.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { produce } from 'immer';
import { EditorScreen } from '../../src/renderer/features/editor/EditorScreen';
import { ProjectRuntime } from '../../src/renderer/shell/ProjectRuntime';
import { useEditorStore } from '../../src/renderer/features/editor/editorStore';
import { setStageFactory } from '../../src/renderer/features/editor/stageContext';
import { GRAPH, Y_RANGE, plotPoint } from '../../src/renderer/features/editor/easeGeometry';
import { easeFraction } from '../../src/shared/evaluator';
import { shortcuts } from '../../src/renderer/shortcuts';
import { useProjectStore } from '../../src/renderer/state/projectStore';
import { useToastStore } from '../../src/renderer/state/toastStore';
import { undo } from '../../src/renderer/state/projectActions';
import { addImageLayer } from '../../src/shared/commands';
import { NEW_PROJECT_DEFAULTS, TIMEBASE, newProjectDocument, validateProject, type Asset, type OpenedProject, type ProjectDocument } from '../../src/shared/schema';
import { fakeApi } from './fakeApi';

const NOW = '2026-12-20T12:00:00.000Z';
const SEC = TIMEBASE;
const store = () => useProjectStore.getState();
const ed = () => useEditorStore.getState();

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
type Ease = ProjectDocument['entities']['layers'][string]['anim'][string]['keys'][number]['ease'];
const k = (id: string, t: number, value: number, ease: Ease) => ({ id, t, value, ease });

/** One layer, L1, with x keys at 0 s (ease in-out) and 1 s. */
function document1(extra: (l: ProjectDocument['entities']['layers'][string]) => void = () => undefined): ProjectDocument {
  let d = newProjectDocument({ ids: { project: 'p1', scene: 's1', camera: 'c1' }, name: 'Demo', settings: NEW_PROJECT_DEFAULTS.settings, now: NOW, appVersion: '0.1.0' });
  d.entities.assets.lamp = asset('lamp');
  d = produce(d, addImageLayer({ id: 'L1', clipId: 'C1', kind: 'object', asset: d.entities.assets.lamp!, span: { start: 0, duration: 10 * SEC } }));
  return produce(d, (x) => {
    x.entities.layers.L1!.name = 'Lamp';
    x.entities.layers.L1!.anim.x = { keys: [k('a1', 0, 10, 'inOut'), k('a2', SEC, 30, 'linear')] };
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

function setup(doc: ProjectDocument = document1(), at = 0) {
  const p: OpenedProject = { projectId: 'p1', displayName: 'Demo', session: 'abcdefghijklmnop', document: doc, revision: 0, availability: {} };
  store().load(p);
  render(
    <MemoryRouter>
      <ProjectRuntime />
      <EditorScreen />
    </MemoryRouter>,
  );
  act(() => {
    ed().select(['L1']);
    ed().setPlayhead(at);
  });
}

const keyEase = (id = 'a1') => store().doc!.entities.layers.L1!.anim.x!.keys.find((x) => x.id === id)!.ease;
const group = () => screen.getByRole('group', { name: 'Easing curve' });
const handles = () => screen.getAllByRole('slider', { name: /Curve handle/ });
const box = () => screen.getByTestId('ease-graph');
/** Gives the graph's box its 268 × 150 size and returns the pointer position of a curve point. */
function at(x: number, y: number): { clientX: number; clientY: number } {
  const el = box();
  vi.spyOn(el, 'getBoundingClientRect').mockReturnValue({ left: 0, top: 0, right: 268, bottom: 150, width: 268, height: 150, x: 0, y: 0, toJSON: () => ({}) });
  const p = plotPoint(x, y);
  return { clientX: p.x, clientY: p.y };
}
const down = (h: Element, p: { clientX: number; clientY: number }) => fireEvent.pointerDown(h, { button: 0, pointerId: 1, ...p });
const move = (h: Element, p: { clientX: number; clientY: number }) => fireEvent.pointerMove(h, { pointerId: 1, buttons: 1, ...p });
const up = (h: Element, p: { clientX: number; clientY: number }) => fireEvent.pointerUp(h, { pointerId: 1, ...p });
const valid = () => {
  const r = validateProject(store().doc!);
  expect(r.ok ? [] : r.problems).toEqual([]);
};

describe('what the graph shows', () => {
  it('draws a named ease with two handles, a readout and a value text for each handle', () => {
    setup();
    expect(group()).toBeTruthy();
    const [h1, h2] = handles();
    expect(h1!.getAttribute('aria-valuetext')).toBe('x 0.42, y 0');
    expect(h2!.getAttribute('aria-valuetext')).toBe('x 0.58, y 1');
    expect(h1!.getAttribute('aria-roledescription')).toBe('curve handle');
    expect(within(group().parentElement!).getByText('cubic-bezier(0.42, 0, 0.58, 1)')).toBeTruthy();
    expect(box().querySelector('svg')!.getAttribute('aria-hidden')).toBe('true');
  });

  it('draws hold as a step, with its readout and no handles', () => {
    setup(document1((l) => (l.anim.x!.keys[0]!.ease = 'hold')));
    expect(screen.getByText('hold (step)')).toBeTruthy();
    expect(screen.queryAllByRole('slider', { name: /Curve handle/ })).toHaveLength(0);
    expect(box().querySelector('[data-step]')).toBeTruthy();
  });

  it('draws no graph when the keys here have different eases, or when there is no key at the playhead', () => {
    setup(document1((l) => (l.anim.y = { keys: [k('b1', 0, 5, 'linear'), k('b2', SEC, 6, 'linear')] })));
    expect(screen.queryByRole('group', { name: 'Easing curve' })).toBeNull();
    act(() => ed().setPlayhead(SEC / 2));
    expect(screen.queryByRole('group', { name: 'Easing curve' })).toBeNull();
  });

  it('says so when no later key follows, so the ease has no effect yet', () => {
    setup(document1(), SEC);
    expect(screen.getByText(/No later keyframe/)).toBeTruthy();
  });

  it('has no such note when a later key follows', () => {
    setup();
    expect(screen.queryByText(/No later keyframe/)).toBeNull();
  });
});

describe('the drawn path is the evaluator curve', () => {
  it('reads the rendered path of the in-out ease and agrees with easeFraction to 1e-6 at 100 points', () => {
    setup();
    const d = box().querySelector('path.stroke-accent-text')!.getAttribute('d')!;
    const n = d.match(/-?\d+(\.\d+)?/g)!.map(Number);
    const w = GRAPH.width - 2 * GRAPH.inset;
    const h = GRAPH.height - 2 * GRAPH.inset;
    const pt = (i: number) => ({ x: (n[i]! - GRAPH.inset) / w, y: Y_RANGE.max - ((n[i + 1]! - GRAPH.inset) / h) * (Y_RANGE.max - Y_RANGE.min) });
    const [p1, p2] = [pt(2), pt(4)];
    for (let i = 0; i <= 99; i++) {
      const s = i / 99;
      const r = 1 - s;
      const x = 3 * r * r * s * p1.x + 3 * r * s * s * p2.x + s * s * s;
      const y = 3 * r * r * s * p1.y + 3 * r * s * s * p2.y + s * s * s;
      expect(Math.abs(easeFraction('inOut', x) - y)).toBeLessThan(1e-6);
    }
  });
});

describe('dragging a handle', () => {
  it('sets a custom ease as one undo step named "Change easing", with the other handle kept', () => {
    setup();
    const [h1] = handles();
    const before = store().doc;
    const past = store().past.length;
    down(h1!, at(0.42, 0));
    move(h1!, at(0.3, 0.5));
    // During the drag the document shows the curve but no history entry exists yet.
    expect(keyEase()).toEqual({ bezier: [0.3, 0.5, 0.58, 1] });
    expect(store().past.length).toBe(past);
    move(h1!, at(0.2, 0.8));
    up(h1!, at(0.2, 0.8));
    expect(keyEase()).toEqual({ bezier: [0.2, 0.8, 0.58, 1] });
    expect(store().past.length).toBe(past + 1);
    expect(store().past.at(-1)!.label).toBe('Change easing');
    valid();
    expect(ed().message).toMatch(/cubic-bezier\(0\.2, 0\.8, 0\.58, 1\)/);
    undo();
    expect(store().doc).toEqual(before);
    expect(keyEase()).toBe('inOut');
  });

  it('limits x to 0 to 1 and y to -0.5 to 1.5', () => {
    setup();
    const [, h2] = handles();
    down(h2!, at(0.58, 1));
    move(h2!, { clientX: 5000, clientY: -5000 });
    up(h2!, { clientX: 5000, clientY: -5000 });
    expect(keyEase()).toEqual({ bezier: [0.42, 0, 1, 1.5] });
    const [h1] = handles();
    down(h1!, at(0.42, 0));
    move(h1!, { clientX: -5000, clientY: 5000 });
    up(h1!, { clientX: -5000, clientY: 5000 });
    expect(keyEase()).toEqual({ bezier: [0, -0.5, 1, 1.5] });
    valid();
  });

  it('is cancelled by Escape: the curve goes back and nothing is recorded', () => {
    setup();
    const [h1] = handles();
    const before = store().doc;
    const past = store().past.length;
    down(h1!, at(0.42, 0));
    move(h1!, at(0.1, 0.9));
    expect(keyEase()).not.toBe('inOut');
    fireEvent.keyDown(h1!, { key: 'Escape', code: 'Escape' });
    expect(store().doc).toBe(before);
    expect(store().past.length).toBe(past);
    // The key press did not also clear the layer selection.
    expect(ed().selection).toEqual(['L1']);
  });

  it('records nothing when the handle is released where it started', () => {
    setup();
    const [h1] = handles();
    const past = store().past.length;
    down(h1!, at(0.42, 0));
    up(h1!, at(0.42, 0));
    expect(store().past.length).toBe(past);
    expect(keyEase()).toBe('inOut');
  });

  it('is cancelled by a cancelled pointer: nothing is recorded', () => {
    setup();
    const [h1] = handles();
    const before = store().doc;
    const past = store().past.length;
    down(h1!, at(0.42, 0));
    move(h1!, at(0.1, 0.9));
    fireEvent.pointerCancel(h1!, { pointerId: 1 });
    expect(store().doc).toBe(before);
    expect(store().past.length).toBe(past);
    expect(store().gesture).toBeNull();
  });

  it('ends the drag without a record when the graph goes away, so a later edit does not commit it', () => {
    setup();
    const [h1] = handles();
    const before = store().doc;
    down(h1!, at(0.42, 0));
    move(h1!, at(0.1, 0.9));
    expect(store().gesture).not.toBeNull();
    // The playhead leaves the keys: no key here, so the graph unmounts in the middle of the drag.
    act(() => ed().setPlayhead(SEC / 2));
    expect(store().gesture).toBeNull();
    expect(store().doc).toBe(before);
  });

  it('records nothing when a named ease is dragged back to where it was, and keeps its name', () => {
    setup();
    const [h1] = handles();
    const past = store().past.length;
    down(h1!, at(0.42, 0));
    move(h1!, at(0.2, 0.5));
    move(h1!, at(0.42, 0));
    up(h1!, at(0.42, 0));
    expect(store().past.length).toBe(past);
    expect(keyEase()).toBe('inOut');
  });

  it('sets the same curve on every key at the playhead when they share one ease', () => {
    setup(document1((l) => (l.anim.y = { keys: [k('b1', 0, 5, 'inOut'), k('b2', SEC, 6, 'linear')] })));
    const [h1] = handles();
    down(h1!, at(0.42, 0));
    move(h1!, at(0.2, 0.8));
    up(h1!, at(0.2, 0.8));
    const l = store().doc!.entities.layers.L1!;
    expect(l.anim.x!.keys[0]!.ease).toEqual({ bezier: [0.2, 0.8, 0.58, 1] });
    expect(l.anim.y!.keys[0]!.ease).toEqual({ bezier: [0.2, 0.8, 0.58, 1] });
    expect(store().past.at(-1)!.label).toBe('Change easing');
    valid();
  });

  it('keeps the number fields in step with the graph', () => {
    setup();
    const [h1] = handles();
    down(h1!, at(0.42, 0));
    move(h1!, at(0.2, 0.8));
    up(h1!, at(0.2, 0.8));
    const field = (name: string) => (screen.getByLabelText(name) as HTMLInputElement).value;
    expect([field('x1'), field('y1'), field('x2'), field('y2')]).toEqual(['0.2', '0.8', '0.58', '1']);
  });

  it('a typed value in a field moves the handle', () => {
    setup(document1((l) => (l.anim.x!.keys[0]!.ease = { bezier: [0.2, 0.8, 0.58, 1] })));
    const x1 = screen.getByLabelText('x1') as HTMLInputElement;
    fireEvent.change(x1, { target: { value: '0.9' } });
    fireEvent.blur(x1);
    expect(handles()[0]!.getAttribute('aria-valuetext')).toBe('x 0.9, y 0.8');
  });
});

describe('the keyboard', () => {
  it('moves a handle by 0.01, or 0.1 with Shift, and merges the steps into one undo entry', () => {
    setup();
    const [h1] = handles();
    h1!.focus();
    const past = store().past.length;
    expect(fireEvent.keyDown(h1!, { key: 'ArrowRight', code: 'ArrowRight' })).toBe(false); // default-prevented
    expect(keyEase()).toEqual({ bezier: [0.43, 0, 0.58, 1] });
    fireEvent.keyDown(h1!, { key: 'ArrowUp', code: 'ArrowUp', shiftKey: true });
    expect(keyEase()).toEqual({ bezier: [0.43, 0.1, 0.58, 1] });
    fireEvent.keyDown(h1!, { key: 'ArrowLeft', code: 'ArrowLeft' });
    fireEvent.keyDown(h1!, { key: 'ArrowDown', code: 'ArrowDown' });
    expect(keyEase()).toEqual({ bezier: [0.42, 0.09, 0.58, 1] });
    expect(store().past.length).toBe(past + 1);
    expect(store().past.at(-1)!.label).toBe('Change easing');
    expect(h1!.getAttribute('aria-valuetext')).toBe('x 0.42, y 0.09');
    valid();
  });

  it('moves a handle by 0.1 with Shift in any direction, keeps the fields in step, and one undo undoes the whole run', () => {
    setup();
    const [h1] = handles();
    const before = store().doc;
    fireEvent.keyDown(h1!, { key: 'ArrowRight', code: 'ArrowRight', shiftKey: true });
    fireEvent.keyDown(h1!, { key: 'ArrowDown', code: 'ArrowDown', shiftKey: true });
    expect(keyEase()).toEqual({ bezier: [0.52, -0.1, 0.58, 1] });
    expect((screen.getByLabelText('x1') as HTMLInputElement).value).toBe('0.52');
    expect((screen.getByLabelText('y1') as HTMLInputElement).value).toBe('-0.1');
    undo();
    expect(store().doc).toEqual(before);
  });

  it('does not step the playhead, and stops at the limits', () => {
    setup();
    const [, h2] = handles();
    const playhead = ed().playhead;
    for (let i = 0; i < 60; i++) fireEvent.keyDown(h2!, { key: 'ArrowRight', code: 'ArrowRight' });
    expect(ed().playhead).toBe(playhead);
    expect(keyEase()).toEqual({ bezier: [0.42, 0, 1, 1] });
    for (let i = 0; i < 30; i++) fireEvent.keyDown(h2!, { key: 'ArrowUp', code: 'ArrowUp', shiftKey: true });
    expect((keyEase() as { bezier: number[] }).bezier[3]).toBe(1.5);
  });

  it('leaves other keys alone', () => {
    setup();
    const [h1] = handles();
    const before = store().doc;
    expect(fireEvent.keyDown(h1!, { key: 'a', code: 'KeyA' })).toBe(true);
    expect(store().doc).toBe(before);
  });
});

describe('a locked layer', () => {
  const locked = () => document1((l) => void (l.locked = true));

  it('refuses a drag with the lock message and changes nothing', () => {
    setup(locked());
    const [h1] = handles();
    expect(h1!.getAttribute('aria-disabled')).toBe('true');
    const before = store().doc;
    down(h1!, at(0.42, 0));
    move(h1!, at(0.1, 0.9));
    up(h1!, at(0.1, 0.9));
    expect(store().doc).toBe(before);
    expect(useToastStore.getState().toasts.some((t) => /locked/.test(t.title))).toBe(true);
  });

  it('refuses the arrow keys too', () => {
    setup(locked());
    const [h1] = handles();
    const before = store().doc;
    fireEvent.keyDown(h1!, { key: 'ArrowRight', code: 'ArrowRight' });
    expect(store().doc).toBe(before);
    expect(useToastStore.getState().toasts.some((t) => /locked/.test(t.title))).toBe(true);
  });
});
