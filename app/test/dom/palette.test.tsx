// The command palette (DEV-057; SYS-03, REQ-04 AC1; DD-24, DD-26; DEC-047 item 9).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router';
import { CommandPalette } from '../../src/renderer/shell/CommandPalette';
import { filterEntries, paletteEntries, shortcuts } from '../../src/renderer/shortcuts';
import { useUiStore } from '../../src/renderer/state/uiStore';

const Where = () => <span data-testid="where">{useLocation().pathname}</span>;

function mount() {
  return render(
    <MemoryRouter initialEntries={['/editor']}>
      <CommandPalette />
      <Where />
    </MemoryRouter>,
  );
}
const openPalette = () => act(() => useUiStore.getState().setPaletteOpen(true));

let offs: (() => void)[] = [];
beforeEach(() => {
  vi.useFakeTimers();
  shortcuts.setOverrides({});
});
afterEach(() => {
  offs.forEach((off) => off());
  offs = [];
  act(() => useUiStore.getState().setPaletteOpen(false));
  cleanup();
  vi.useRealTimers();
});

describe('palette entries', () => {
  it('lists only actions that work on the screen, plus the built screens', () => {
    offs.push(shortcuts.register('timeline.split', () => undefined));
    const labels = paletteEntries(shortcuts).map((e) => e.label);
    expect(labels).toContain('Split clip at playhead');
    expect(labels).not.toContain('Add keyframe'); // no handler is registered for it
    expect(labels).toContain('Home');
    expect(labels).toContain('Asset Library');
  });

  it('has no AI Director, planned or deferred entry, and no voice entry but the built Voice Library (DD-24)', () => {
    const labels = paletteEntries(shortcuts).map((e) => e.label.toLowerCase());
    // The AI Model Manager entry opens the Task center, built since DEV-111 (SCR-12, MR-03); it is no AI action.
    // The Voice Library entry opens the Khmer voiceover screen (DEV-141, DEC-039).
    // Templates is a tab of the Library, built since DEV-231.
    expect(labels.filter((l) => !['ai model manager', 'voice library', 'templates'].includes(l) && /ai |director|voice|template|model/.test(l))).toEqual([]);
    expect(labels).toContain('ai model manager');
  });

  it('shows the key text of the current binding, so a rebinding shows here', () => {
    offs.push(shortcuts.register('timeline.split', () => undefined));
    const find = () => paletteEntries(shortcuts).find((e) => e.label === 'Split clip at playhead');
    expect(find()?.keys).toBe('S');
    shortcuts.setOverrides({ 'timeline.split': ['Mod+KeyB'] });
    expect(find()?.keys).toBe('Ctrl+B');
    expect(find()?.spoken).toBe('Control plus B');
  });

  it('filters by word start and category, and puts a label that starts with the query first', () => {
    offs.push(shortcuts.register('timeline.split', () => undefined), shortcuts.register('playback.start', () => undefined));
    const all = paletteEntries(shortcuts);
    expect(filterEntries(all, 'split').map((e) => e.label)).toEqual(['Split clip at playhead']);
    expect(filterEntries(all, 'clip spl').map((e) => e.label)).toEqual(['Split clip at playhead']);
    expect(filterEntries(all, 'playback').map((e) => e.label)).toContain('Go to start');
    expect(filterEntries(all, 'zzz')).toEqual([]);
    expect(filterEntries(all, '  ')).toHaveLength(all.length);
  });
});

describe('palette dialog', () => {
  it('opens as a modal combobox with the first result highlighted and its count announced', () => {
    offs.push(shortcuts.register('timeline.split', () => undefined));
    mount();
    openPalette();
    const input = screen.getByRole('combobox');
    const options = screen.getAllByRole('option');
    expect(options[0]!.getAttribute('aria-selected')).toBe('true');
    expect(input.getAttribute('aria-activedescendant')).toBe(options[0]!.id);
    expect(options[0]!.getAttribute('aria-posinset')).toBe('1');
    expect(options[0]!.getAttribute('aria-setsize')).toBe(String(options.length));
    expect(screen.getByRole('status').textContent).toBe(`${options.length} commands match`);
    expect(document.querySelector('dialog')!.getAttribute('aria-modal')).toBe('true');
  });

  it('reads each key as one name (DD-26)', () => {
    offs.push(shortcuts.register('edit.redo', () => undefined));
    mount();
    openPalette();
    expect(screen.getByLabelText('Control plus Shift plus Z')).toBeTruthy();
  });

  it('moves with the arrows, wraps, and says when nothing matches', () => {
    mount();
    openPalette();
    const input = screen.getByRole('combobox');
    const n = screen.getAllByRole('option').length;
    fireEvent.keyDown(input, { key: 'ArrowUp' });
    expect(screen.getAllByRole('option')[n - 1]!.getAttribute('aria-selected')).toBe('true');
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    expect(screen.getAllByRole('option')[0]!.getAttribute('aria-selected')).toBe('true');
    fireEvent.change(input, { target: { value: 'zzz' } });
    expect(screen.queryAllByRole('option')).toHaveLength(0);
    expect(screen.getByRole('status').textContent).toBe('No matching commands');
  });

  it('Enter runs the highlighted action after the palette closes', () => {
    const split = vi.fn();
    offs.push(shortcuts.register('timeline.split', split));
    mount();
    openPalette();
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'split' } });
    fireEvent.keyDown(screen.getByRole('combobox'), { key: 'Enter' });
    expect(useUiStore.getState().paletteOpen).toBe(false);
    expect(split).not.toHaveBeenCalled();
    act(() => void vi.runAllTimers());
    expect(split).toHaveBeenCalledTimes(1);
  });

  it('opens a screen with Enter', () => {
    mount();
    openPalette();
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'asset library' } });
    fireEvent.keyDown(screen.getByRole('combobox'), { key: 'Enter' });
    act(() => void vi.runAllTimers());
    expect(screen.getByTestId('where').textContent).toBe('/library');
  });

  it('a click runs the entry; Esc closes without running anything', () => {
    const split = vi.fn();
    offs.push(shortcuts.register('timeline.split', split));
    mount();
    openPalette();
    fireEvent(document.querySelector('dialog')!, new Event('cancel', { cancelable: true }));
    expect(useUiStore.getState().paletteOpen).toBe(false);
    openPalette();
    fireEvent.click(screen.getByText('Split clip at playhead'));
    act(() => void vi.runAllTimers());
    expect(split).toHaveBeenCalledTimes(1);
  });

  it('does not take Enter or arrows while an IME is composing', () => {
    offs.push(shortcuts.register('timeline.split', () => undefined));
    mount();
    openPalette();
    const input = screen.getByRole('combobox');
    fireEvent.keyDown(input, { key: 'ArrowDown', isComposing: true });
    expect(screen.getAllByRole('option')[0]!.getAttribute('aria-selected')).toBe('true');
    fireEvent.keyDown(input, { key: 'Enter', isComposing: true });
    expect(useUiStore.getState().paletteOpen).toBe(true);
  });
});

describe('palette list (UI/UX review B1, B2)', () => {
  it('scrolls the highlighted row into view as the arrows move', () => {
    const scroll = vi.fn();
    Element.prototype.scrollIntoView = scroll;
    mount();
    openPalette();
    scroll.mockClear();
    fireEvent.keyDown(screen.getByRole('combobox'), { key: 'ArrowDown' });
    expect(scroll).toHaveBeenCalledWith({ block: 'nearest' });
    delete (Element.prototype as { scrollIntoView?: unknown }).scrollIntoView;
  });

  it('keeps only options inside the listbox, and shows the empty message outside it', () => {
    mount();
    openPalette();
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'zzz' } });
    const list = screen.getByRole('listbox');
    expect(list.children).toHaveLength(0);
    expect(screen.getByText('No matching commands or screens.').closest('[role="listbox"]')).toBeNull();
    expect(screen.getByRole('combobox').getAttribute('aria-expanded')).toBe('false');
    expect(screen.getByRole('combobox').getAttribute('aria-activedescendant')).toBeNull();
  });

  it('points aria-activedescendant at an existing row as soon as the query changes', () => {
    offs.push(shortcuts.register('timeline.split', () => undefined), shortcuts.register('playback.start', () => undefined));
    mount();
    openPalette();
    const input = screen.getByRole('combobox');
    fireEvent.keyDown(input, { key: 'ArrowUp' }); // highlight the last row
    fireEvent.change(input, { target: { value: 'split' } });
    const id = input.getAttribute('aria-activedescendant')!;
    expect(document.getElementById(id)).not.toBeNull();
    expect(document.getElementById(id)!.getAttribute('aria-selected')).toBe('true');
  });
});

