// The navigation shell (SYS-02, REQ-05; DEV-056): deep links to tab and item (AC1), the leave guard from every
// source (AC2 on MVP screens, as approved for Q-04: the New project and New character dialogs, and a test guard
// on the editor that a Workflow bar click must pass), and Back and Forward (SYS-02 AC3, without keys).
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { RouterProvider, createMemoryRouter } from 'react-router';
import { routes } from '../../src/renderer/router';
import { registerGuard, resetGuards } from '../../src/renderer/nav/guard';
import { CHARACTER_TAB_IDS, isKnownRoute } from '../../src/renderer/nav/routes';
import { SCREENS } from '../../src/renderer/shell/screens';
import { CHARACTER_TABS } from '../../src/renderer/features/characters/CharacterStudio';
import { useHistoryTrail } from '../../src/renderer/nav/history';
import { useEditorStore } from '../../src/renderer/features/editor/editorStore';
import { setStageFactory } from '../../src/renderer/features/editor/stageContext';
import { useProjectStore } from '../../src/renderer/state/projectStore';
import { useUiStore } from '../../src/renderer/state/uiStore';
import { NEW_PROJECT_DEFAULTS, newProjectDocument, type Asset } from '../../src/shared/schema';
import { createCharacter } from '../../src/shared/commands';
import { fakeApi } from './fakeApi';

const NOW = '2026-12-16T10:00:00.000Z';
const store = () => useProjectStore.getState();

function png(id: string): Asset {
  return {
    id,
    kind: 'image',
    name: `${id}.png`,
    storage: 'copied',
    path: `assets/images/${id}.png`,
    sizeBytes: 100,
    sha256: 'a'.repeat(64),
    mime: 'image/png',
    image: { width: 200, height: 400, hasAlpha: true },
    origin: { kind: 'import' },
    importedAt: NOW,
  };
}

function load(withCharacter = false) {
  const document = newProjectDocument({ ids: { project: 'p1', scene: 's1', camera: 'c1' }, name: 'Demo', settings: NEW_PROJECT_DEFAULTS.settings, now: NOW, appVersion: '0.1.0' });
  for (const a of [png('alex'), png('desk')]) document.entities.assets[a.id] = a;
  store().load({ projectId: 'p1', displayName: 'Demo', session: 'abcdefghijklmnop', document, revision: 0, availability: {} });
  if (withCharacter) store().apply('New', createCharacter({ id: 'robo', name: 'Robo', kind: 'cutout', asset: document.entities.assets.alex!, speakerColor: '#36CFC0', rootPartId: 'robo-root' }));
}

function open(...entries: string[]) {
  const router = createMemoryRouter(routes, { initialEntries: entries, initialIndex: entries.length - 1 });
  render(<RouterProvider router={router} />);
  return router;
}

const where = (r: ReturnType<typeof open>) => r.state.location.pathname + r.state.location.search;
const leaveDialog = (name: RegExp | string) => screen.findByRole('dialog', { name });

beforeEach(() => {
  Object.defineProperty(window, 'msApi', { value: fakeApi(), configurable: true });
  store().unload();
  useEditorStore.getState().reset(null);
  useUiStore.setState({ paletteOpen: false });
  useHistoryTrail.setState({ keys: [], index: 0 });
  resetGuards();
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

describe('deep links to tab and item (REQ-05 AC1)', () => {
  it('every screen in the sidebar list is a known route, and the character tabs match', () => {
    for (const s of SCREENS) expect(isKnownRoute(s.path), s.path).toBe(true);
    expect(CHARACTER_TABS.map((t) => t.id)).toEqual([...CHARACTER_TAB_IDS]);
  });
  it('opens the Library on the Motion tab', () => {
    load();
    open('/library?tab=motion');
    expect(screen.getByRole('tab', { name: /Motion/ }).getAttribute('aria-selected')).toBe('true');
  });
  it('opens the Library with the linked asset selected', async () => {
    load();
    open('/library?asset=desk');
    await waitFor(() => expect(screen.getByRole('button', { name: /desk\.png/, pressed: true })).toBeTruthy());
  });
  it('opens a character on the named tab', async () => {
    load(true);
    const id = 'robo';
    expect(store().doc!.entities.characters[id]).toBeTruthy();
    const router = open(`/characters/${id}/rigging`);
    expect(where(router)).toBe(`/characters/${id}/rigging`);
    expect(screen.getByRole('tab', { name: 'Rigging' }).getAttribute('aria-selected')).toBe('true');
  });
  it('opens the editor with the Export dialog (Workflow bar step 9)', async () => {
    load();
    const router = open('/editor?export=1');
    expect(await screen.findByRole('dialog', { name: 'Export video' })).toBeTruthy();
    await waitFor(() => expect(where(router)).toBe('/editor'));
  });
  it('opens Settings on a section', () => {
    const router = open('/settings');
    expect(where(router)).toBe('/settings/shortcuts');
  });
});

describe('the leave guard from every source (REQ-05 AC2)', () => {
  const guardEditor = () => registerGuard({ title: 'Leave the test work?', body: 'Test work is lost.' });

  it('a Workflow bar step asks; Stay keeps the screen, Leave goes', async () => {
    load();
    const router = open('/editor');
    guardEditor();
    const bar = screen.getByRole('navigation', { name: 'Project workflow' });
    fireEvent.click(within(bar).getByRole('link', { name: /^Import/ }));
    const dialog = await leaveDialog('Leave the test work?');
    expect(where(router)).toBe('/editor');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Stay' }));
    await waitFor(() => expect(dialog.hasAttribute('open')).toBe(false));
    expect(where(router)).toBe('/editor');
    fireEvent.click(within(bar).getByRole('link', { name: 'Next step: Preview' }));
    fireEvent.click(within(await leaveDialog('Leave the test work?')).getByRole('button', { name: 'Leave' }));
    await waitFor(() => expect(where(router)).toBe('/preview'));
  });

  it('the header asks', async () => {
    load();
    const router = open('/editor');
    guardEditor();
    fireEvent.click(within(screen.getByRole('banner')).getByRole('link', { name: 'MotionStudio AI, go to Home' }));
    await leaveDialog('Leave the test work?');
    expect(where(router)).toBe('/editor');
  });

  it('the command palette asks', async () => {
    load();
    const router = open('/editor');
    guardEditor();
    act(() => useUiStore.getState().setPaletteOpen(true));
    fireEvent.click(await screen.findByRole('option', { name: /^Asset Library/ }));
    await leaveDialog('Leave the test work?');
    expect(where(router)).toBe('/editor');
  });

  it('Back asks', async () => {
    load();
    const router = open('/home', '/editor');
    guardEditor();
    await act(async () => void router.navigate(-1));
    await leaveDialog('Leave the test work?');
    expect(where(router)).toBe('/editor');
  });

  it('the project menu asks before it closes the project', async () => {
    load();
    const router = open('/editor');
    guardEditor();
    fireEvent.click(within(screen.getByRole('banner')).getByRole('button', { name: 'Project actions' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Close project' }));
    const dialog = await leaveDialog('Leave the test work?');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Stay' }));
    await waitFor(() => expect(dialog.hasAttribute('open')).toBe(false));
    expect(window.msApi!.project.close).not.toHaveBeenCalled();
    expect(store().projectId).toBe('p1');
    fireEvent.click(within(screen.getByRole('banner')).getByRole('button', { name: 'Project actions' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Close project' }));
    fireEvent.click(within(await leaveDialog('Leave the test work?')).getByRole('button', { name: 'Leave' }));
    await waitFor(() => expect(where(router)).toBe('/home'));
    expect(window.msApi!.project.close).toHaveBeenCalled();
  });

  it('Back to an entry that was reached with LEAVE_OK still asks', async () => {
    const router = open('/home');
    fireEvent.click(screen.getByRole('button', { name: 'New Project' }));
    await screen.findByRole('dialog', { name: /New project/i });
    await act(async () => void router.navigate('/library', { state: { leaveOk: true } }));
    await act(async () => void router.navigate('/home'));
    fireEvent.click(screen.getByRole('button', { name: 'New Project' }));
    const form = await screen.findByRole('dialog', { name: /New project/i });
    fireEvent.change(within(form).getByRole('textbox', { name: /Project name|Name/ }), { target: { value: 'Kept' } });
    await act(async () => void router.navigate(-1));
    await leaveDialog('Leave New project?');
    expect(where(router)).toBe('/home');
  });

  it('nothing asks when no guard is active', async () => {
    load();
    const router = open('/editor');
    fireEvent.click(within(screen.getByRole('navigation', { name: 'Project workflow' })).getByRole('link', { name: /^Import/ }));
    await waitFor(() => expect(where(router)).toBe('/library'));
  });

  it('the New project dialog with edits asks; Stay keeps the edits', async () => {
    const router = open('/home');
    fireEvent.click(screen.getByRole('button', { name: 'New Project' }));
    const form = await screen.findByRole('dialog', { name: /New project/i });
    const name = within(form).getByRole('textbox', { name: /Project name|Name/ }) as HTMLInputElement;
    fireEvent.change(name, { target: { value: 'Robot short' } });
    await act(async () => void router.navigate('/library'));
    const ask = await leaveDialog('Leave New project?');
    expect(where(router)).toBe('/home');
    fireEvent.click(within(ask).getByRole('button', { name: 'Stay' }));
    await waitFor(() => expect(ask.hasAttribute('open')).toBe(false));
    expect((within(form).getByRole('textbox', { name: /Project name|Name/ }) as HTMLInputElement).value).toBe('Robot short');
    await act(async () => void router.navigate('/library'));
    fireEvent.click(within(await leaveDialog('Leave New project?')).getByRole('button', { name: 'Leave' }));
    await waitFor(() => expect(where(router)).toBe('/library'));
  });

  it('the New project dialog without edits does not ask', async () => {
    const router = open('/home');
    fireEvent.click(screen.getByRole('button', { name: 'New Project' }));
    await screen.findByRole('dialog', { name: /New project/i });
    await act(async () => void router.navigate('/library'));
    await waitFor(() => expect(where(router)).toBe('/library'));
  });

  it('the New character dialog with a chosen image asks', async () => {
    load();
    const router = open('/characters');
    fireEvent.click(screen.getByRole('button', { name: 'New' }));
    const picker = await screen.findByRole('dialog', { name: 'New character' });
    fireEvent.click(within(picker).getByRole('button', { name: 'alex.png' }));
    await act(async () => void router.navigate('/editor'));
    await leaveDialog('Leave New character?');
    expect(where(router)).toBe('/characters');
  });
});

describe('Back and Forward (SYS-02 AC3, without keys)', () => {
  it('the palette lists Go back and Go forward when there is somewhere to go', async () => {
    load();
    const router = open('/home');
    act(() => useUiStore.getState().setPaletteOpen(true));
    expect(screen.queryByRole('option', { name: /^Go back/ })).toBeNull();
    act(() => useUiStore.getState().setPaletteOpen(false));
    await act(async () => void router.navigate('/library'));
    act(() => useUiStore.getState().setPaletteOpen(true));
    fireEvent.click(await screen.findByRole('option', { name: /^Go back/ }));
    await waitFor(() => expect(where(router)).toBe('/home'));
    act(() => useUiStore.getState().setPaletteOpen(true));
    fireEvent.click(await screen.findByRole('option', { name: /^Go forward/ }));
    await waitFor(() => expect(where(router)).toBe('/library'));
  });
});
