// M2 editor components (DEV-080 subset): asset panel, layers panel, inspector and canvas states, with a
// fake stage renderer (jsdom has no WebGL; real pixels are checked in e2e/editor.e2e.test.ts).
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { EditorScreen } from '../../src/renderer/features/editor/EditorScreen';
import { useEditorStore } from '../../src/renderer/features/editor/editorStore';
import { setStageFactory } from '../../src/renderer/features/editor/stageContext';
import { useProjectStore } from '../../src/renderer/state/projectStore';
import { useToastStore } from '../../src/renderer/state/toastStore';
import type { DisplayList } from '../../src/shared/evaluator';
import { NEW_PROJECT_DEFAULTS, newProjectDocument, type Asset, type OpenedProject } from '../../src/shared/schema';
import { fakeApi } from './fakeApi';
import { undoCommand } from '../../src/renderer/state/projectActions';

const NOW = '2026-12-13T10:00:00.000Z';
const rendered: DisplayList[] = [];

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

function load() {
  const document = newProjectDocument({ ids: { project: 'p1', scene: 's1', camera: 'c1' }, name: 'Demo', settings: NEW_PROJECT_DEFAULTS.settings, now: NOW, appVersion: '0.1.0' });
  document.entities.assets.desk = asset('desk');
  const p: OpenedProject = { projectId: 'p1', displayName: 'Demo', session: 'abcdefghijklmnop', document, revision: 0, availability: {} };
  useProjectStore.getState().load(p);
}

const doc = () => useProjectStore.getState().doc!;
const show = () =>
  render(
    <MemoryRouter>
      <EditorScreen />
    </MemoryRouter>,
  );

beforeEach(() => {
  Object.defineProperty(window, 'msApi', { value: fakeApi(), configurable: true });
  useProjectStore.getState().unload();
  useEditorStore.getState().reset(null);
  useToastStore.getState().clear();
  rendered.length = 0;
  setStageFactory(async () => ({
    init: vi.fn(async () => undefined),
    render: (l) => rendered.push(l),
    resize: vi.fn(),
    onTexture: () => () => undefined,
    onContextLost: () => () => undefined,
    onContextRestored: () => () => undefined,
    invalidate: vi.fn(),
    dispose: vi.fn(),
  }));
});

async function addDesk() {
  load();
  show();
  fireEvent.click(screen.getByRole('button', { name: 'Objects' }));
  fireEvent.click(screen.getByRole('button', { name: 'Add desk.png as an object' }));
  await screen.findByRole('treeitem', { name: /desk/ });
}

describe('editor (SCR-08, DD-15)', () => {
  it('without a project, offers a way to Home', () => {
    show();
    expect(screen.getByText('No project is open')).toBeTruthy();
  });

  it('adding an asset creates a layer in the current scene that the stage draws', async () => {
    await addDesk();
    const layer = Object.values(doc().entities.layers).find((l) => l.kind === 'object')!;
    expect(layer.name).toBe('desk');
    expect(useEditorStore.getState().selection).toEqual([layer.id]);
    await waitFor(() => expect(rendered.at(-1)?.items.map((i) => i.layerId)).toEqual([layer.id]));
    expect(screen.getByRole('treeitem', { name: /desk/ }).getAttribute('aria-selected')).toBe('true');
    // With no timeline yet, the layer's clip covers the whole project (M2_PLAN, conflict 5).
    expect(Object.values(doc().entities.clips)).toEqual([expect.objectContaining({ layerId: layer.id, start: 0, duration: doc().entities.scenes.s1!.duration })]);
  });

  it('shows a missing file on the layer row and in the inspector', async () => {
    await addDesk();
    act(() => useProjectStore.getState().setAvailability({ desk: 'missing' }));
    expect(screen.getByText('(file missing)')).toBeTruthy();
    expect(screen.getByText('The file is missing. Relink it in the Asset Library.')).toBeTruthy();
  });

  it('Shift+L locks and unlocks the selection (DD-08)', async () => {
    await addDesk();
    const row = screen.getByRole('treeitem', { name: /desk/ });
    fireEvent.keyDown(row, { key: 'L', code: 'KeyL', shiftKey: true });
    expect(Object.values(doc().entities.layers).find((l) => l.kind === 'object')!.locked).toBe(true);
    fireEvent.keyDown(row, { key: 'L', code: 'KeyL', shiftKey: true });
    expect(Object.values(doc().entities.layers).find((l) => l.kind === 'object')!.locked).toBe(false);
  });

  it('inspector fields write document units and name the undo step', async () => {
    await addDesk();
    const x = screen.getByLabelText('X');
    fireEvent.change(x, { target: { value: '100.5' } });
    fireEvent.keyDown(x, { key: 'Enter' });
    const layer = Object.values(doc().entities.layers).find((l) => l.kind === 'object')!;
    expect(layer.base.x).toBe(100.5);
    expect(useProjectStore.getState().past.at(-1)!.label).toBe('Set x of “desk”');
    const w = screen.getByLabelText('Width');
    fireEvent.change(w, { target: { value: '0' } });
    fireEvent.keyDown(w, { key: 'Enter' });
    expect(screen.getByText('Width is limited to 1–1000 %.')).toBeTruthy();
    expect(Object.values(doc().entities.layers).find((l) => l.kind === 'object')!.base.scaleX).toBe(0.01);
    fireEvent.change(w, { target: { value: 'abc' } });
    fireEvent.keyDown(w, { key: 'Enter' });
    expect(screen.getByText('Enter a number.')).toBeTruthy();
  });

  it('F2 renames from the layers panel; Escape keeps the old name', async () => {
    await addDesk();
    const row = screen.getByRole('treeitem', { name: /desk/ });
    fireEvent.keyDown(row, { key: 'F2' });
    const input = screen.getByRole('textbox', { name: 'Layer name' });
    fireEvent.change(input, { target: { value: 'Office desk' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    await screen.findByRole('treeitem', { name: /Office desk/ });
    fireEvent.keyDown(screen.getByRole('treeitem', { name: /Office desk/ }), { key: 'F2' });
    const again = screen.getByRole('textbox', { name: 'Layer name' });
    fireEvent.change(again, { target: { value: 'Nope' } });
    fireEvent.keyDown(again, { key: 'Escape' });
    expect(screen.getByRole('treeitem', { name: /Office desk/ })).toBeTruthy();
  });

  it('a locked layer makes the inspector read-only and refuses Delete with the lock message', async () => {
    await addDesk();
    fireEvent.click(screen.getByRole('button', { name: 'Unlocked' }));
    expect((screen.getByLabelText('X') as HTMLInputElement).readOnly).toBe(true);
    fireEvent.keyDown(screen.getByRole('treeitem', { name: /desk/ }), { key: 'Delete' });
    expect(useToastStore.getState().toasts.at(-1)!.title).toBe('“desk” is locked');
    expect(Object.values(doc().entities.layers).some((l) => l.kind === 'object')).toBe(true);
  });

  it('Delete removes the selection as one step, with Undo in the toast', async () => {
    await addDesk();
    fireEvent.keyDown(screen.getByRole('treeitem', { name: /desk/ }), { key: 'Delete' });
    expect(Object.values(doc().entities.layers).some((l) => l.kind === 'object')).toBe(false);
    const t = useToastStore.getState().toasts.at(-1)!;
    expect(t.title).toBe('Deleted “desk”');
    act(() => undoCommand(t.undo!));
    expect(Object.values(doc().entities.layers).some((l) => l.kind === 'object')).toBe(true);
  });

  it('changes how a picture lies over what is behind it, in one step, and not while it is locked (DEV-286)', async () => {
    await addDesk();
    const desk = () => Object.values(doc().entities.layers).find((l) => l.kind === 'object')!;
    const look = () => screen.getByRole('combobox', { name: 'Look' }) as HTMLSelectElement;
    expect(look().value).toBe('normal');
    const n = useProjectStore.getState().past.length;
    fireEvent.change(look(), { target: { value: 'screen' } });
    expect(desk().blendMode).toBe('screen');
    expect(useProjectStore.getState().past).toHaveLength(n + 1);
    act(() => void useProjectStore.getState().undo());
    expect(look().value).toBe('normal');
    act(() => void useProjectStore.getState().apply('Another look', (d) => void (d.entities.layers[desk().id]!.blendMode = 'multiply')));
    expect(look().selectedOptions[0]!.textContent).toBe('Other');
    fireEvent.click(screen.getByRole('button', { name: 'Lock desk' }));
    expect(look().disabled).toBe(true);
  });

  it('shows a reason when the canvas cannot start', async () => {
    setStageFactory(async () => {
      throw new Error('no WebGL');
    });
    load();
    show();
    await screen.findByText('The canvas could not start');
  });
});
