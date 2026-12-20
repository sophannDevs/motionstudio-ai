// DEV-057 in the editor screen: keys pressed while the Export dialog has focus never change the project
// (DEC-047, Consequences), and tooltips read the registry, so a rebinding shows at once (SYS-03, REQ-04 AC1).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router';
import { EditorScreen } from '../../src/renderer/features/editor/EditorScreen';
import { ProjectRuntime } from '../../src/renderer/shell/ProjectRuntime';
import { useEditorStore } from '../../src/renderer/features/editor/editorStore';
import { setStageFactory } from '../../src/renderer/features/editor/stageContext';
import { shortcuts } from '../../src/renderer/shortcuts';
import { useProjectStore } from '../../src/renderer/state/projectStore';
import { useToastStore } from '../../src/renderer/state/toastStore';
import { NEW_PROJECT_DEFAULTS, TIMEBASE, newProjectDocument, type Asset, type OpenedProject } from '../../src/shared/schema';
import { fakeApi } from './fakeApi';

const NOW = '2026-12-15T10:00:00.000Z';
const FRAME = TIMEBASE / 30;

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

const Where = () => <span data-testid="where">{useLocation().pathname}</span>;
const store = () => useProjectStore.getState();
const ed = () => useEditorStore.getState();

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
afterEach(() => shortcuts.setOverrides({}));

async function setup() {
  const document = newProjectDocument({ ids: { project: 'p1', scene: 's1', camera: 'c1' }, name: 'Demo', settings: NEW_PROJECT_DEFAULTS.settings, now: NOW, appVersion: '0.1.0' });
  document.entities.assets.lamp = asset('lamp');
  const p: OpenedProject = { projectId: 'p1', displayName: 'Demo', session: 'abcdefghijklmnop', document, revision: 0, availability: {} };
  store().load(p);
  render(
    <MemoryRouter>
      <ProjectRuntime />
      <EditorScreen />
      <Where />
    </MemoryRouter>,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Objects' }));
  fireEvent.click(screen.getByRole('button', { name: 'Add lamp.png as an object' }));
  await screen.findByRole('treeitem', { name: /lamp/ });
}

const press = (target: Element, init: KeyboardEventInit) => fireEvent.keyDown(target, init);

describe('the Export dialog suspends the editor shortcuts', () => {
  it('changes neither the project nor the playhead for any of these editor or shell keys', async () => {
    await setup();
    // Control: with no dialog, the editor keys act.
    press(document.body, { key: 'ArrowRight', code: 'ArrowRight' });
    expect(ed().playhead).toBe(FRAME);

    // Control for the shell's keys: undo removes the layer, redo brings it back.
    const layers = () => Object.keys(store().doc!.entities.layers).length;
    const withLamp = layers();
    press(document.body, { key: 'z', code: 'KeyZ', ctrlKey: true });
    await waitFor(() => expect(layers()).toBe(withLamp - 1));
    press(document.body, { key: 'y', code: 'KeyY', ctrlKey: true });
    await waitFor(() => expect(layers()).toBe(withLamp));
    expect(ed().playhead).toBe(FRAME);

    press(document.body, { key: 'e', code: 'KeyE', ctrlKey: true });
    const dialog = await screen.findByRole('dialog', { name: 'Export video' });
    const before = { doc: store().doc, playhead: ed().playhead, selection: ed().selection, playing: ed().playing, zoom: ed().zoom };
    const target = within(dialog).getAllByRole('button')[0]!;
    const keys: KeyboardEventInit[] = [
      { key: ' ', code: 'Space' },
      { key: 's', code: 'KeyS' },
      { key: 'k', code: 'KeyK' },
      { key: 'n', code: 'KeyN' },
      { key: 'i', code: 'KeyI' },
      { key: 'o', code: 'KeyO' },
      { key: 'l', code: 'KeyL' },
      { key: 'Home', code: 'Home' },
      { key: 'End', code: 'End' },
      { key: 'ArrowRight', code: 'ArrowRight' },
      { key: 'ArrowRight', code: 'ArrowRight', altKey: true },
      { key: 'Delete', code: 'Delete' },
      { key: 'Backspace', code: 'Backspace' },
      { key: ']', code: 'BracketRight' },
      { key: '=', code: 'Equal' },
      { key: 'd', code: 'KeyD', ctrlKey: true },
      { key: 'c', code: 'KeyC', ctrlKey: true },
      { key: 'v', code: 'KeyV', ctrlKey: true },
      { key: 'g', code: 'KeyG', ctrlKey: true },
      { key: ']', code: 'BracketRight', ctrlKey: true },
      { key: 'L', code: 'KeyL', shiftKey: true },
      { key: 'H', code: 'KeyH', shiftKey: true },
      { key: 'z', code: 'KeyZ', ctrlKey: true },
      { key: 'y', code: 'KeyY', ctrlKey: true },
    ];
    for (const k of keys) press(target, k);
    expect(store().doc).toBe(before.doc);
    expect({ playhead: ed().playhead, selection: ed().selection, playing: ed().playing, zoom: ed().zoom }).toEqual({
      playhead: before.playhead,
      selection: before.selection,
      playing: before.playing,
      zoom: before.zoom,
    });
  });
});

describe('tooltips read the registry', () => {
  it('shows the default key, and a rebinding at once', async () => {
    await setup();
    expect(screen.getByRole('button', { name: 'Split at playhead (S)' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Go to start (Home)' })).toBeTruthy();
    act(() => shortcuts.setOverrides({ 'timeline.split': ['Mod+KeyB'] }));
    expect(screen.getByRole('button', { name: 'Split at playhead (Ctrl+B)' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Split at playhead (S)' })).toBeNull();
  });

  it('shows the playback keys from the registry too, and follows a rebinding', async () => {
    await setup();
    expect(screen.getByRole('button', { name: 'Play (Space)' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Previous frame (←)' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Next frame (→)' })).toBeTruthy();
    act(() => shortcuts.setOverrides({ 'playback.nextFrame': ['Mod+KeyB'], 'playback.toggle': ['KeyP'] }));
    expect(screen.getByRole('button', { name: 'Next frame (Ctrl+B)' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Play (P)' })).toBeTruthy();
    expect(screen.getByTitle('Loop (L)')).toBeTruthy();
    act(() => shortcuts.setOverrides({ 'playback.loop': ['KeyG'] }));
    expect(screen.getByTitle('Loop (G)')).toBeTruthy();
  });

  it('drops the hint of an unbound action', async () => {
    await setup();
    act(() => shortcuts.setOverrides({ 'timeline.split': [] }));
    expect(screen.getByRole('button', { name: 'Split at playhead' })).toBeTruthy();
  });

  it('shows the registry keys for layer order (Alt+arrow in the layer tree stays a local alternative)', async () => {
    await setup();
    expect(screen.getByRole('button', { name: 'Bring forward (Ctrl+])' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Send backward (Ctrl+[)' })).toBeTruthy();
  });
});

describe('REQ-04 AC2: a rebinding changes the editor at once', () => {
  it('toggles snapping with the new key, and the old key no longer does', async () => {
    await setup();
    expect(ed().snap).toBe(true);
    press(document.body, { key: 'n', code: 'KeyN' });
    expect(ed().snap).toBe(false); // control: the default key acts
    act(() => shortcuts.setOverrides({ 'timeline.snap': ['Mod+KeyB'] }));
    press(document.body, { key: 'n', code: 'KeyN' });
    expect(ed().snap).toBe(false); // N does nothing now
    press(document.body, { key: 'b', code: 'KeyB', ctrlKey: true });
    expect(ed().snap).toBe(true);
    act(() => shortcuts.setOverrides({}));
    press(document.body, { key: 'n', code: 'KeyN' });
    expect(ed().snap).toBe(false); // Reset restores N
  });
});

describe('the Settings gear', () => {
  it('opens Settings from the editor header, and its tooltip shows the key', async () => {
    await setup();
    fireEvent.click(screen.getByRole('button', { name: 'Settings (Ctrl+,)' }));
    expect(screen.getByTestId('where').textContent).toBe('/settings');
  });
});

describe('typing in the editor', () => {
  it('does not trigger single-key shortcuts in a text field, with a Latin, Khmer or Korean letter', async () => {
    await setup();
    press(document.body, { key: 'ArrowRight', code: 'ArrowRight' }); // control: outside a field the key acts
    expect(ed().playhead).toBe(FRAME);
    const field = document.createElement('input');
    document.body.appendChild(field);
    const doc = store().doc;
    for (const key of ['s', 'ស', 'ㄴ']) press(field, { key, code: 'KeyS' });
    press(field, { key: 'k', code: 'KeyK' });
    press(field, { key: ' ', code: 'Space' });
    press(field, { key: 'Home', code: 'Home' });
    press(field, { key: 'ArrowRight', code: 'ArrowRight' });
    expect(store().doc).toBe(doc);
    expect(ed().playing).toBe(false);
    expect(ed().playhead).toBe(FRAME);
    field.remove();
  });
});
