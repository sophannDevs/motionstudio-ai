// DEV-184 (ANIM-09) in the editor: named shapes in the Inspector's ease select, and Bake bounce and Bake elastic.
// A shape is one undo step; the select names a shape only on an exact match; a bake is one undo step, says what it
// did in a toast, and says before a click why it cannot act. Values are hand-computed.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { produce } from 'immer';
import { EditorScreen } from '../../src/renderer/features/editor/EditorScreen';
import { ProjectRuntime } from '../../src/renderer/shell/ProjectRuntime';
import { useEditorStore } from '../../src/renderer/features/editor/editorStore';
import { setStageFactory } from '../../src/renderer/features/editor/stageContext';
import { shortcuts } from '../../src/renderer/shortcuts';
import { useProjectStore } from '../../src/renderer/state/projectStore';
import { useToastStore } from '../../src/renderer/state/toastStore';
import { undo } from '../../src/renderer/state/projectActions';
import { EASE_SHAPES, addImageLayer } from '../../src/shared/commands';
import { bakeEaseFor } from '../../src/renderer/features/editor/timelineActions';
import { NEW_PROJECT_DEFAULTS, TIMEBASE, newProjectDocument, validateProject, type Asset, type OpenedProject, type ProjectDocument } from '../../src/shared/schema';
import { fakeApi } from './fakeApi';

const NOW = '2026-12-20T12:00:00.000Z';
const SEC = TIMEBASE;
const FRAME = TIMEBASE / 30;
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

/** One layer, L1 “Lamp”, with x keys at 0 s (ease in-out, value 10) and 1 s (value 30). */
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

const keys = (prop = 'x') => store().doc!.entities.layers.L1!.anim[prop]!.keys;
const easeSelect = () => screen.getByLabelText(/Ease to the next keyframe/) as HTMLSelectElement;
const bakeButton = (kind: 'bounce' | 'elastic') => screen.getByRole('button', { name: `Bake ${kind} as keys` });
const valid = () => {
  const r = validateProject(store().doc!);
  expect(r.ok ? [] : r.problems).toEqual([]);
};
const toasts = () => useToastStore.getState().toasts;

describe('Back shapes in the ease select (ANIM-09 AC1)', () => {
  it('lists Back in, Back out and Back in-out in a Shapes group', () => {
    setup();
    const group = within(easeSelect()).getByRole('group', { name: 'Shapes' });
    expect(within(group).getAllByRole('option').map((o) => o.textContent)).toEqual(['Back in', 'Back out', 'Back in-out']);
  });

  it('picking a shape sets that custom curve as one undo step, the select names it, the fields show it, undo restores', () => {
    setup();
    const before = store().doc;
    fireEvent.change(easeSelect(), { target: { value: 'backOut' } });
    const back = EASE_SHAPES.find((s) => s.id === 'backOut')!;
    expect(keys()[0]!.ease).toEqual({ bezier: [...back.bezier] });
    expect(easeSelect().value).toBe('backOut');
    expect(store().past.at(-1)!.label).toBe('Set ease of “Lamp” to back out');
    const field = (n: string) => Number((screen.getByLabelText(n) as HTMLInputElement).value);
    expect([field('x1'), field('y1'), field('x2'), field('y2')]).toEqual([...back.bezier]);
    valid();
    act(() => undo());
    expect(store().doc).toEqual(before);
    expect(easeSelect().value).toBe('inOut');
  });

  it('a curve changed after a shape reads Custom curve again', () => {
    setup();
    fireEvent.change(easeSelect(), { target: { value: 'backOut' } });
    const handle = screen.getAllByRole('slider', { name: /Curve handle/ })[0]!;
    handle.focus();
    fireEvent.keyDown(handle, { key: 'ArrowRight' });
    expect(easeSelect().value).toBe('custom');
  });

  it('on a locked layer the select does not change the ease', () => {
    setup(document1((l) => void (l.locked = true)));
    expect(easeSelect().disabled).toBe(true);
  });
});

describe('Bake bounce and Bake elastic (ANIM-09 AC2, AC3)', () => {
  it('Bake bounce adds ordinary keys between the key and its next, as one undo step, and says what it did', () => {
    setup();
    const before = store().doc;
    fireEvent.click(bakeButton('bounce'));
    const all = keys();
    expect(all.length).toBeGreaterThan(2);
    expect(all[0]!.id).toBe('a1');
    expect(all[all.length - 1]!.id).toBe('a2');
    expect(typeof all[0]!.ease).toBe('object');
    expect(all.every((x, i) => i === 0 || all[i - 1]!.t < x.t)).toBe(true);
    expect(all.every((x) => x.t % FRAME === 0)).toBe(true);
    expect(store().past.at(-1)!.label).toBe("Bake bounce on “Lamp” (changes the first key's ease)");
    const t = toasts().find((x) => x.title === 'Baked bounce on “Lamp”');
    expect(t?.detail).toMatch(/^1 segment, \d+ keys added, the first key's ease changed\.$/);
    valid();
    act(() => undo());
    expect(store().doc).toEqual(before);
  });

  it('Bake elastic does the same, and on a property with limits the message says values are held at the limit', () => {
    setup(document1((l) => void (l.anim.opacity = { keys: [k('o1', 0, 0, 'linear'), k('o2', SEC, 1, 'linear')] })));
    fireEvent.click(bakeButton('elastic'));
    expect(keys().length).toBeGreaterThan(2);
    expect(keys('opacity').length).toBeGreaterThan(2);
    for (const x of keys('opacity')) expect((x.value as number) >= 0 && (x.value as number) <= 1).toBe(true);
    const t = toasts().find((x) => x.title === 'Baked elastic on “Lamp”');
    expect(t?.detail).toMatch(/2 segments/);
    expect(t?.detail).toMatch(/values past the limit are held at it\.$/);
    valid();
  });

  it('works on keys with different eases (mixed), each handled alone', () => {
    setup(document1((l) => void (l.anim.y = { keys: [k('y1', 0, 0, 'out'), k('y2', SEC, 50, 'linear')] })));
    expect(easeSelect().value).toBe('');
    fireEvent.click(bakeButton('bounce'));
    expect(keys('x').length).toBeGreaterThan(2);
    expect(keys('y').length).toBeGreaterThan(2);
  });

  it('a button says why it cannot act, before a click: no later key, a Hold, a short segment, a flat segment', () => {
    // At the last key.
    setup(document1(), SEC);
    expect(bakeButton('bounce').getAttribute('aria-disabled')).toBe('true');
    expect(within(bakeButton('bounce').parentElement!).getByRole('tooltip', { hidden: true }).textContent).toBe('This is the last key, so there is nothing to bake towards.');
    const before = store().doc;
    fireEvent.click(bakeButton('bounce'));
    expect(store().doc).toBe(before);
  });

  it.each([
    ['a Hold', (l: ProjectDocument['entities']['layers'][string]) => void (l.anim.x!.keys[0]!.ease = 'hold'), 'Hold has nothing to bake.'],
    ['a short segment', (l: ProjectDocument['entities']['layers'][string]) => void (l.anim.x!.keys[1]!.t = 5 * FRAME), 'Segment shorter than 12 frames.'],
    ['two equal values', (l: ProjectDocument['entities']['layers'][string]) => void (l.anim.x!.keys[1]!.value = 10), 'The next key has the same value.'],
  ])('refuses %s with its reason shown on the button', (_name, mutate, reason) => {
    setup(document1(mutate));
    expect(bakeButton('elastic').getAttribute('aria-disabled')).toBe('true');
    expect(within(bakeButton('elastic').parentElement!).getByRole('tooltip', { hidden: true }).textContent).toBe(reason);
    const before = store().doc;
    fireEvent.click(bakeButton('elastic'));
    expect(store().doc).toBe(before);
  });

  it('a locked layer shows the lock reason and writes nothing', () => {
    setup(document1((l) => void (l.locked = true)));
    expect(bakeButton('bounce').getAttribute('aria-disabled')).toBe('true');
    expect(within(bakeButton('bounce').parentElement!).getByRole('tooltip', { hidden: true }).textContent).toBe('Locked. Unlock the layer to edit its keys.');
    const before = store().doc;
    fireEvent.click(bakeButton('bounce'));
    expect(store().doc).toBe(before);
  });

  it('with several keys, a skipped one is counted in the message and the rest are baked', () => {
    setup(document1((l) => void (l.anim.y = { keys: [k('y1', 0, 0, 'linear'), k('y2', 5 * FRAME, 50, 'linear')] })));
    fireEvent.click(bakeButton('bounce'));
    expect(keys('x').length).toBeGreaterThan(2);
    expect(keys('y').length).toBe(2);
    const t = toasts().find((x) => x.title === 'Baked bounce on “Lamp”');
    expect(t?.detail).toMatch(/skipped: 1 is shorter than 12 frames/);
  });

  it('the buttons are named for what they do and linked to the note', () => {
    setup();
    for (const kind of ['bounce', 'elastic'] as const) {
      const id = bakeButton(kind).getAttribute('aria-describedby')!;
      expect(document.getElementById(id)?.textContent).toMatch(/changes this key’s ease/);
    }
  });

  it('shows no bake buttons when no key is at the playhead', () => {
    setup(document1(), SEC / 2);
    expect(screen.queryByTestId('bake-tools')).toBeNull();
  });
});

describe('guards the buttons do not reach (QA review)', () => {
  it('bakeEaseFor itself refuses a locked layer with the lock message and writes nothing', () => {
    setup(document1((l) => void (l.locked = true)));
    const before = store().doc;
    const refs = ['a1'].map((keyId) => ({ layerId: 'L1', prop: 'x', keyId }));
    expect(bakeEaseFor(refs, 'bounce')).toBe(false);
    expect(store().doc).toBe(before);
    expect(toasts().some((t) => /locked/.test(t.title))).toBe(true);
  });

  it('a disabled button shows its reason on keyboard focus, not only on hover', () => {
    setup(document1(), SEC);
    const button = bakeButton('bounce');
    const tip = within(button.parentElement!).getByRole('tooltip', { hidden: true });
    expect(tip.hidden).toBe(true);
    fireEvent.focus(button);
    expect(tip.hidden).toBe(false);
    expect(button.getAttribute('aria-describedby')).toBe(tip.id);
  });

  it('with several keys the note says how each key is handled', () => {
    setup(document1((l) => void (l.anim.y = { keys: [k('y1', 0, 0, 'out'), k('y2', SEC, 50, 'linear')] })));
    expect(screen.getByTestId('bake-tools').textContent).toMatch(/each key here and its next/);
  });
});

