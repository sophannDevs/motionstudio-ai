// DEV-182 (TIME-08) in the editor: Mod+C, Mod+V and Mod+D on selected keys, the Edit menu items, and the
// Inspector's scale field. Text fields keep their own copy and paste; every edit is one undo step.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { produce } from 'immer';
import { EditorScreen } from '../../src/renderer/features/editor/EditorScreen';
import { ProjectRuntime } from '../../src/renderer/shell/ProjectRuntime';
import { useEditorStore } from '../../src/renderer/features/editor/editorStore';
import { setStageFactory } from '../../src/renderer/features/editor/stageContext';
import { shortcuts } from '../../src/renderer/shortcuts';
import { useProjectStore } from '../../src/renderer/state/projectStore';
import { useToastStore } from '../../src/renderer/state/toastStore';
import { undo, redo } from '../../src/renderer/state/projectActions';
import { scaleSelectedKeys } from '../../src/renderer/features/editor/timelineActions';
import { addImageLayer, keysOf, type KeyRef } from '../../src/shared/commands';
import { NEW_PROJECT_DEFAULTS, TIMEBASE, newProjectDocument, validateProject, type Asset, type OpenedProject, type ProjectDocument } from '../../src/shared/schema';
import { fakeApi } from './fakeApi';

const NOW = '2026-12-20T10:00:00.000Z';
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

const k = (id: string, t: number, value: number) => ({ id, t, value, ease: 'linear' as const });

/** Two object layers; L1 has x keys at 0 s (10) and 1 s (30). */
function document1(): ProjectDocument {
  let d = newProjectDocument({ ids: { project: 'p1', scene: 's1', camera: 'c1' }, name: 'Demo', settings: NEW_PROJECT_DEFAULTS.settings, now: NOW, appVersion: '0.1.0' });
  d.entities.assets.lamp = asset('lamp');
  for (const id of ['L1', 'L2'])
    d = produce(d, addImageLayer({ id, clipId: `C${id}`, kind: 'object', asset: d.entities.assets.lamp!, span: { start: 0, duration: 10 * SEC } }));
  return produce(d, (x) => {
    x.entities.layers.L1!.name = 'Lamp one';
    x.entities.layers.L2!.name = 'Lamp two';
    x.entities.layers.L1!.anim.x = { keys: [k('a1', 0, 10), k('a2', SEC, 30)] };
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

function setup(doc: ProjectDocument = document1()) {
  const p: OpenedProject = { projectId: 'p1', displayName: 'Demo', session: 'abcdefghijklmnop', document: doc, revision: 0, availability: {} };
  store().load(p);
  render(
    <MemoryRouter>
      <ProjectRuntime />
      <EditorScreen />
    </MemoryRouter>,
  );
}

const keysOfL1 = (): KeyRef[] => keysOf(store().doc!, ['L1']).map(({ layerId, prop, keyId }) => ({ layerId, prop, keyId }));
const xTimes = (layer: string) => (store().doc!.entities.layers[layer]!.anim.x?.keys ?? []).map((x) => [x.t / SEC, x.value]);
const timeline = () => screen.getByTestId('timeline');
const ctrl = (code: string, key: string): KeyboardEventInit => ({ key, code, ctrlKey: true });
const historyLength = () => store().past.length;

describe('Mod+C and Mod+V on keys (TIME-08)', () => {
  it('copies the selected keys and pastes them at the playhead on the selected layer, as one undo step', async () => {
    setup();
    ed().select(['L1']);
    ed().selectKeys(keysOfL1());
    fireEvent.keyDown(timeline(), ctrl('KeyC', 'c'));
    expect(ed().clipboard.map((c) => [c.prop, c.dt / SEC, c.value])).toEqual([['x', 0, 10], ['x', 1, 30]]);

    ed().select(['L2']);
    ed().setPlayhead(2 * SEC);
    const before = historyLength();
    const original = store().doc;
    fireEvent.keyDown(timeline(), ctrl('KeyV', 'v'));
    expect(xTimes('L2')).toEqual([[2, 10], [3, 30]]);
    expect(xTimes('L1')).toEqual([[0, 10], [1, 30]]);
    expect(historyLength()).toBe(before + 1);
    expect(store().past.at(-1)!.label).toBe('Paste 2 keys onto “Lamp two”');
    // The pasted keys are now the selection.
    expect(ed().keys.map((r) => [r.layerId, r.prop])).toEqual([['L2', 'x'], ['L2', 'x']]);
    expect(ed().keys.every((r) => store().doc!.entities.layers.L2!.anim.x!.keys.some((x) => x.id === r.keyId))).toBe(true);
    const r = validateProject(store().doc!);
    expect(r.ok ? [] : r.problems).toEqual([]);

    const pasted = store().doc;
    undo();
    expect(store().doc).toEqual(original);
    redo();
    expect(store().doc).toEqual(pasted);
  });

  it('lets a text field keep its own copy and paste', () => {
    setup();
    ed().select(['L1']);
    ed().selectKeys(keysOfL1());
    // Inside the timeline, where the editor's own handlers would otherwise act: only the typing guard keeps them out.
    const field = document.createElement('input');
    timeline().appendChild(field);
    const doc = store().doc;
    // Control: the same key on a button in the timeline acts (and is default-prevented).
    const button = document.createElement('button');
    timeline().appendChild(button);
    expect(fireEvent.keyDown(button, ctrl('KeyC', 'c'))).toBe(false);
    expect(ed().clipboard).toHaveLength(2);
    ed().setClipboard([]);
    button.remove();
    // fireEvent returns false when the event was default-prevented: it must not be, so the field copies and pastes text.
    expect(fireEvent.keyDown(field, ctrl('KeyC', 'c'))).toBe(true);
    expect(fireEvent.keyDown(field, ctrl('KeyV', 'v'))).toBe(true);
    expect(ed().clipboard).toEqual([]);
    expect(store().doc).toBe(doc);
    field.remove();
  });

  it('passes the keys on when there is nothing to copy or paste, so native copy and paste still work', () => {
    setup();
    ed().select(['L1']);
    expect(fireEvent.keyDown(timeline(), ctrl('KeyC', 'c'))).toBe(true);
    expect(fireEvent.keyDown(timeline(), ctrl('KeyV', 'v'))).toBe(true);
    expect(ed().clipboard).toEqual([]);
  });

  it('refuses to paste onto a locked layer and changes nothing', () => {
    const doc = produce(document1(), (d) => {
      d.entities.layers.L2!.locked = true;
    });
    setup(doc);
    ed().select(['L1']);
    ed().selectKeys(keysOfL1());
    fireEvent.keyDown(timeline(), ctrl('KeyC', 'c'));
    ed().select(['L2']);
    const before = store().doc;
    fireEvent.keyDown(timeline(), ctrl('KeyV', 'v'));
    expect(store().doc).toBe(before);
    expect(useToastStore.getState().toasts.some((t) => /locked/.test(t.title))).toBe(true);
  });

  it('pastes onto the layer it came from when none is selected, replacing a key at the same time', () => {
    setup();
    ed().select(['L1']);
    ed().selectKeys(keysOfL1());
    fireEvent.keyDown(timeline(), ctrl('KeyC', 'c'));
    ed().select([]);
    ed().setPlayhead(SEC);
    fireEvent.keyDown(timeline(), ctrl('KeyV', 'v'));
    // The copy lands at 1 s and 2 s; the key at 1 s is replaced by the copy's first key (10).
    expect(xTimes('L1')).toEqual([[0, 10], [1, 10], [2, 30]]);
  });

  it('tells how many keys a paste skipped', () => {
    setup();
    ed().select(['L1']);
    ed().selectKeys(keysOfL1());
    fireEvent.keyDown(timeline(), ctrl('KeyC', 'c'));
    // The camera has x, so nothing is skipped; copy a scale key to the camera to skip it.
    store().apply('Test: scale key', (d) => {
      d.entities.layers.L1!.anim.scaleX = { keys: [k('s1', 0, 1)] };
    });
    ed().selectKeys(keysOfL1());
    fireEvent.keyDown(timeline(), ctrl('KeyC', 'c'));
    ed().select(['c1']);
    fireEvent.keyDown(timeline(), ctrl('KeyV', 'v'));
    expect(useToastStore.getState().toasts.some((t) => /skipped 1/.test(t.title))).toBe(true);
    expect(Object.keys(store().doc!.entities.layers.c1!.anim)).toEqual(['x']);
  });
});

describe('keys of several layers, several targets, limits', () => {
  const twoLayers = () =>
    produce(document1(), (d) => {
      d.entities.layers.L2!.anim.x = { keys: [k('b1', SEC, 5)] };
    });

  it('copies keys of two layers and pastes each back onto its own layer, keeping their distance in time', () => {
    setup(twoLayers());
    ed().select(['L1', 'L2']);
    ed().selectKeys(keysOf(store().doc!, ['L1', 'L2']).map(({ layerId, prop, keyId }) => ({ layerId, prop, keyId })));
    fireEvent.keyDown(timeline(), ctrl('KeyC', 'c'));
    ed().select(['L2']); // ignored: the copy came from two layers
    ed().selectKeys([]);
    ed().setPlayhead(3 * SEC);
    fireEvent.keyDown(timeline(), ctrl('KeyV', 'v'));
    expect(xTimes('L1')).toEqual([[0, 10], [1, 30], [3, 10], [4, 30]]);
    expect(xTimes('L2')).toEqual([[1, 5], [4, 5]]);
    expect(store().past.at(-1)!.label).toBe('Paste 3 keys onto 2 layers');
  });

  it('pastes keys copied from one layer onto every selected layer', () => {
    setup(twoLayers());
    ed().select(['L1']);
    ed().selectKeys(keysOfL1());
    fireEvent.keyDown(timeline(), ctrl('KeyC', 'c'));
    ed().select(['L2', 'c1']);
    ed().setPlayhead(5 * SEC);
    fireEvent.keyDown(timeline(), ctrl('KeyV', 'v'));
    expect(xTimes('L2')).toEqual([[1, 5], [5, 10], [6, 30]]);
    expect(store().doc!.entities.layers.c1!.anim.x!.keys).toHaveLength(2);
    expect(store().past.at(-1)!.label).toBe('Paste 4 keys onto 2 layers');
  });

  it('counts keys of a layer that was deleted as skipped', () => {
    setup(twoLayers());
    ed().select(['L1', 'L2']);
    ed().selectKeys(keysOf(store().doc!, ['L1', 'L2']).map(({ layerId, prop, keyId }) => ({ layerId, prop, keyId })));
    fireEvent.keyDown(timeline(), ctrl('KeyC', 'c'));
    store().apply('Test: delete L2', (d) => {
      delete d.entities.layers.L2;
    });
    fireEvent.keyDown(timeline(), ctrl('KeyV', 'v'));
    expect(useToastStore.getState().toasts.some((t) => /skipped 1/.test(t.title))).toBe(true);
  });

  it('refuses to copy or duplicate more than 500 keys, and leaves the clipboard alone', () => {
    const many = produce(document1(), (d) => {
      d.entities.layers.L1!.anim.x = { keys: Array.from({ length: 501 }, (_, i) => k(`m${i}`, i * (TIMEBASE / 30), i)) };
    });
    setup(many);
    ed().select(['L1']);
    ed().setClipboard([{ layerId: 'L1', prop: 'x', dt: 0, value: 1, ease: 'linear' }]);
    ed().selectKeys(keysOfL1());
    const before = store().doc;
    expect(fireEvent.keyDown(timeline(), ctrl('KeyC', 'c'))).toBe(false);
    expect(fireEvent.keyDown(timeline(), ctrl('KeyD', 'd'))).toBe(false);
    expect(store().doc).toBe(before);
    expect(ed().clipboard).toHaveLength(1);
    expect(useToastStore.getState().toasts.some((t) => /Too many keys/.test(t.title))).toBe(true);
  });

  it('keeps the clipboard when a duplicate is refused', () => {
    setup();
    ed().select(['L1']);
    ed().selectKeys(keysOfL1());
    fireEvent.keyDown(timeline(), ctrl('KeyC', 'c'));
    const copied = ed().clipboard;
    store().apply('Test: lock L1', (d) => {
      d.entities.layers.L1!.locked = true;
    });
    const before = store().doc;
    fireEvent.keyDown(timeline(), ctrl('KeyD', 'd'));
    expect(store().doc).toBe(before);
    expect(ed().clipboard).toBe(copied);
  });
});

describe('Mod+D on keys', () => {
  it('duplicates the selected keys at the playhead on their own layer; with no keys selected it still duplicates layers', () => {
    setup();
    ed().select(['L1']);
    ed().selectKeys(keysOfL1());
    ed().setPlayhead(3 * SEC);
    const layers = Object.keys(store().doc!.entities.layers).length;
    fireEvent.keyDown(timeline(), ctrl('KeyD', 'd'));
    expect(xTimes('L1')).toEqual([[0, 10], [1, 30], [3, 10], [4, 30]]);
    expect(Object.keys(store().doc!.entities.layers).length).toBe(layers);
    expect(store().past.at(-1)!.label).toBe('Duplicate 2 keys onto “Lamp one”');

    ed().selectKeys([]);
    fireEvent.keyDown(timeline(), ctrl('KeyD', 'd'));
    expect(Object.keys(store().doc!.entities.layers).length).toBe(layers + 1);
  });
});

describe('the Edit menu', () => {
  it('offers copy and duplicate with keys selected, and paste once keys are copied', async () => {
    setup();
    ed().select(['L1']);
    fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
    expect(screen.queryByRole('menuitem', { name: /Copy/ })).toBeNull();
    fireEvent.keyDown(document.body, { key: 'Escape', code: 'Escape' });
    ed().selectKeys(keysOfL1());
    if (!screen.queryByRole('menu')) fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
    const menu = await screen.findByRole('menu');
    fireEvent.click(within(menu).getByRole('menuitem', { name: /Copy 2 keys/ }));
    expect(ed().clipboard).toHaveLength(2);
    fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
    const again = await screen.findByRole('menu');
    expect(within(again).getByRole('menuitem', { name: /Paste 2 keys/ })).toBeTruthy();
  });
});

describe('scaling keys of a locked layer', () => {
  it('refuses, with the lock message, and changes nothing', () => {
    const doc = produce(document1(), (d) => {
      d.entities.layers.L1!.locked = true;
    });
    setup(doc);
    ed().select(['L1']);
    ed().selectKeys(keysOfL1());
    const before = store().doc;
    expect(scaleSelectedKeys(200)).toBe(false);
    expect(store().doc).toBe(before);
    expect(useToastStore.getState().toasts.some((t) => /locked/.test(t.title))).toBe(true);
  });
});

describe('Scale time in the Inspector', () => {
  it('scales the selected keys about the first one, as one undo step, and refuses a value outside 10 to 1000', async () => {
    setup();
    ed().select(['L1']);
    ed().selectKeys(keysOfL1());
    const tools = await screen.findByTestId('key-tools');
    const field = within(tools).getByLabelText('Scale time (%)') as HTMLInputElement;
    const scale = within(tools).getByRole('button', { name: 'Scale' });

    fireEvent.change(field, { target: { value: '5' } });
    fireEvent.click(scale);
    expect(within(tools).getByRole('status').textContent).toMatch(/10 to 1000/);
    expect(xTimes('L1')).toEqual([[0, 10], [1, 30]]);

    const before = historyLength();
    const original = store().doc;
    fireEvent.change(field, { target: { value: '200' } });
    fireEvent.click(scale);
    expect(xTimes('L1')).toEqual([[0, 10], [2, 30]]);
    expect(historyLength()).toBe(before + 1);
    expect(store().past.at(-1)!.label).toBe('Scale 2 keys in time to 200 %');
    await waitFor(() => expect((within(screen.getByTestId('key-tools')).getByLabelText('Scale time (%)') as HTMLInputElement).value).toBe('100'));
    const r = validateProject(store().doc!);
    expect(r.ok ? [] : r.problems).toEqual([]);

    undo();
    expect(store().doc).toEqual(original);
  });

  it('says why when two keys would meet, and changes nothing', async () => {
    setup();
    ed().select(['L1']);
    ed().selectKeys(keysOfL1());
    const tools = await screen.findByTestId('key-tools');
    // 1 s apart × 0.1 = 3 frames: fine. Make the keys one frame apart so that 0.1 lands both on one frame.
    store().apply('Test: close keys', (d) => {
      d.entities.layers.L1!.anim.x!.keys[1]!.t = TIMEBASE / 30;
    });
    fireEvent.change(within(tools).getByLabelText('Scale time (%)'), { target: { value: '10' } });
    const before = store().doc;
    fireEvent.click(within(tools).getByRole('button', { name: 'Scale' }));
    expect(store().doc).toBe(before);
    expect(useToastStore.getState().toasts.some((t) => /Keys not scaled/.test(t.title))).toBe(true);
  });

  it('does not offer the tools on a locked layer', async () => {
    const doc = produce(document1(), (d) => {
      d.entities.layers.L1!.locked = true;
    });
    setup(doc);
    ed().select(['L1']);
    ed().selectKeys(keysOfL1());
    const tools = await screen.findByTestId('key-tools');
    expect(within(tools).getByRole('button', { name: 'Scale' }).getAttribute('aria-disabled')).toBe('true');
    expect(within(tools).getByRole('button', { name: 'Duplicate' }).getAttribute('aria-disabled')).toBe('true');
  });
});
