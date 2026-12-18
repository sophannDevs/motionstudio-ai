// The editor's Edit menu (TIME-05 AC2, DEV-161): it shows "Undo <command name>" and "Redo <command name>" from the
// one project history, and each item runs exactly one step.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { EditorScreen } from '../../src/renderer/features/editor/EditorScreen';
import { EditMenu, MAX_LABEL, shortLabel } from '../../src/renderer/features/editor/EditMenu';
import { useEditorStore } from '../../src/renderer/features/editor/editorStore';
import { setStageFactory } from '../../src/renderer/features/editor/stageContext';
import { useProjectStore } from '../../src/renderer/state/projectStore';
import { useToastStore } from '../../src/renderer/state/toastStore';
import { NEW_PROJECT_DEFAULTS, newProjectDocument, type Asset, type OpenedProject } from '../../src/shared/schema';
import { fakeApi } from './fakeApi';
import { shortcuts } from '../../src/renderer/shortcuts';

const NOW = '2026-12-17T10:00:00.000Z';
const desk: Asset = {
  id: 'desk', kind: 'image', name: 'desk.png', storage: 'copied', path: 'assets/images/desk.png', sizeBytes: 2048,
  sha256: 'a'.repeat(64), mime: 'image/png', image: { width: 400, height: 200, hasAlpha: true }, origin: { kind: 'import' }, importedAt: NOW,
};

const project = () => useProjectStore.getState();
const docText = () => JSON.stringify(project().doc);

function load() {
  const document = newProjectDocument({ ids: { project: 'p1', scene: 's1', camera: 'c1' }, name: 'Demo', settings: NEW_PROJECT_DEFAULTS.settings, now: NOW, appVersion: '0.1.0' });
  document.entities.assets.desk = desk;
  project().load({ projectId: 'p1', displayName: 'Demo', session: 'abcdefghijklmnop', document, revision: 0, availability: {} } as OpenedProject);
}

const rename = (name: string) => project().apply('Rename scene', (d) => void (Object.values(d.entities.scenes)[0]!.title = name));
const editButton = () => screen.getByRole('button', { name: 'Edit' });
function openMenu() {
  fireEvent.click(editButton());
  return screen.getByRole('menu', { name: 'Edit' });
}
const items = (menu: HTMLElement) => within(menu).getAllByRole('menuitem').map((i) => i.textContent);

beforeEach(() => {
  Object.defineProperty(window, 'msApi', { value: fakeApi(), configurable: true });
  project().unload();
  useEditorStore.getState().reset(null);
  useToastStore.getState().clear();
  load();
});

describe('Edit menu (TIME-05 AC2)', () => {
  it('is in the editor header', () => {
    setStageFactory(async () => ({
      init: vi.fn(async () => undefined), render: () => undefined, resize: vi.fn(), onTexture: () => () => undefined,
      onContextLost: () => () => undefined, onContextRestored: () => () => undefined, invalidate: vi.fn(), dispose: vi.fn(),
    }));
    render(<MemoryRouter><EditorScreen /></MemoryRouter>);
    const header = document.querySelector('header[data-component="AppHeader"]') as HTMLElement;
    expect(within(header).getByRole('button', { name: 'Edit' }).getAttribute('aria-haspopup')).toBe('menu');
  });

  it('says so when there is nothing to undo or redo, and then changes nothing', () => {
    render(<EditMenu />);
    const before = docText();
    expect(items(openMenu())).toEqual(['Nothing to undo', 'Nothing to redo']);
    fireEvent.click(screen.getByRole('menuitem', { name: 'Nothing to undo' }));
    expect(screen.queryByRole('menu')).toBeNull();
    expect(docText()).toBe(before);
    expect(project().past).toHaveLength(0);
  });

  it('shows the command name with its key, and each item runs one step', () => {
    render(<EditMenu />);
    const start = docText();
    rename('One');
    const one = docText();
    rename('Two');
    expect(project().apply('Set frame rate', (d) => void (d.settings.fps = 24))).toBe(true);
    const menu = openMenu();
    const undoKey = shortcuts.keyText('edit.undo');
    const redoKey = shortcuts.keyText('edit.redo');
    expect(undoKey).toBeTruthy();
    expect(redoKey).toBeTruthy();
    expect(items(menu)).toEqual([`Undo Set frame rate${undoKey}`, 'Nothing to redo']);

    fireEvent.click(within(menu).getByRole('menuitem', { name: /^Undo Set frame rate/ }));
    expect(screen.queryByRole('menu')).toBeNull();
    expect(project().past.map((e) => e.label)).toEqual(['Rename scene', 'Rename scene']);
    expect(items(openMenu())).toEqual([`Undo Rename scene${undoKey}`, `Redo Set frame rate${redoKey}`]);

    fireEvent.click(screen.getByRole('menuitem', { name: /^Undo Rename scene/ }));
    expect(docText()).toBe(one);
    fireEvent.click(openMenu().querySelector('[role="menuitem"]')!);
    expect(docText()).toBe(start);
    expect(items(openMenu())[0]).toBe('Nothing to undo');

    fireEvent.click(screen.getByRole('menuitem', { name: /^Redo Rename scene/ }));
    expect(docText()).toBe(one);
  });

  it('names the step Undo runs while a gesture is open', () => {
    render(<EditMenu />);
    const start = docText();
    rename('One');
    project().begin('Move layer');
    project().preview((d) => void (d.settings.fps = 25));
    const first = openMenu().querySelector('[role="menuitem"]')!;
    expect(first.textContent).toMatch(/^Undo Rename scene/);
    fireEvent.click(first);
    // undo() ends the open gesture without a step, then undoes the step the menu named.
    expect(project().gesture).toBeNull();
    expect(project().past).toHaveLength(0);
    expect(project().future.map((e) => e.label)).toEqual(['Rename scene']);
    expect(docText()).toBe(start);
  });

  it('works from the keyboard: focus on the first item, Esc closes and returns focus', () => {
    render(<EditMenu />);
    rename('One');
    editButton().focus();
    const menu = openMenu();
    expect(editButton().getAttribute('aria-expanded')).toBe('true');
    const [first, second] = within(menu).getAllByRole('menuitem');
    expect(document.activeElement).toBe(first);
    fireEvent.keyDown(menu, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(second);
    fireEvent.keyDown(menu, { key: 'Escape' });
    expect(screen.queryByRole('menu')).toBeNull();
    expect(document.activeElement).toBe(editButton());
  });

  it('opens with ArrowDown on the button and shows that it is open', () => {
    render(<EditMenu />);
    editButton().focus();
    fireEvent.keyDown(editButton(), { key: 'ArrowDown' });
    const menu = screen.getByRole('menu', { name: 'Edit' });
    expect(document.activeElement).toBe(within(menu).getAllByRole('menuitem')[0]);
    expect(editButton().className).toContain('bg-raised');
  });

  it('cuts a long command name at a grapheme boundary', () => {
    expect(shortLabel('Move clip of “desk”')).toBe('Move clip of “desk”');
    const khmer = 'Rename “' + 'ស្តី'.repeat(50) + '”';
    const cut = shortLabel(khmer);
    const seg = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
    const parts = Array.from(seg.segment(cut), (x) => x.segment);
    expect(parts).toHaveLength(MAX_LABEL);
    expect(cut.endsWith('…')).toBe(true);
    // Every grapheme kept is a whole grapheme of the original.
    const whole = new Set(Array.from(seg.segment(khmer), (x) => x.segment));
    for (const g of parts.slice(0, -1)) expect(whole.has(g)).toBe(true);
    render(<EditMenu />);
    project().apply(khmer, (d) => void (Object.values(d.entities.scenes)[0]!.title = 'X'));
    expect(items(openMenu())[0]).toBe(`Undo ${cut}${shortcuts.keyText('edit.undo')}`);
  });
});
