// ASSET-06 (DEV-241): choosing several items in the Asset Library. A tick is not the open item, works by mouse and by
// keyboard, and never counts an item that is not shown.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { LibraryScreen } from '../../src/renderer/features/library/LibraryScreen';
import { notPictures } from '../../src/renderer/features/library/ticks';
import { useImportStore } from '../../src/renderer/state/importFiles';
import { useProjectStore } from '../../src/renderer/state/projectStore';
import { useToastStore } from '../../src/renderer/state/toastStore';
import { NEW_PROJECT_DEFAULTS, newProjectDocument, ok, type Asset } from '../../src/shared/schema';
import { fakeApi } from './fakeApi';

const NOW = '2026-12-25T10:00:00.000Z';
const picture = (id: string, over: Partial<Asset> = {}): Asset => ({
  id,
  kind: 'image',
  name: `${id}.png`,
  storage: 'copied',
  path: `assets/images/${id}.png`,
  sizeBytes: 100,
  sha256: id.padEnd(64, '0').replace(/[^0-9a-f]/g, 'a'),
  mime: 'image/png',
  image: { width: 10, height: 10, hasAlpha: true },
  origin: { kind: 'import' },
  importedAt: NOW,
  ...over,
});
const sound = (id: string): Asset => {
  const { image: _image, ...rest } = picture(id);
  return { ...rest, kind: 'audio', name: `${id}.wav`, path: `assets/audio/${id}.wav`, mime: 'audio/wav', audio: { duration: 48000, sampleRate: 48000, channels: 1 } };
};
const store = () => useProjectStore.getState();
let api: ReturnType<typeof fakeApi>;

function show(...assets: Asset[]) {
  const document = newProjectDocument({ ids: { project: 'p1', scene: 's1', camera: 'c1' }, name: 'T', settings: NEW_PROJECT_DEFAULTS.settings, now: NOW, appVersion: '0.1.0' });
  for (const a of assets) document.entities.assets[a.id] = a;
  store().load({ projectId: 'p1', displayName: 'T', session: 'abcdefabcdefabcd', document, revision: 0, availability: {} });
  render(
    <MemoryRouter>
      <LibraryScreen />
    </MemoryRouter>,
  );
}
/** Cards are in name order here: they were all imported at the same moment. */
const card = (name: string) => screen.getByRole('button', { name: new RegExp(`${name}\\.(png|wav)`) });
const box = (name: string) => screen.getByRole<HTMLInputElement>('checkbox', { name: new RegExp(`^Select ${name}\\.`) });
const ticked = () => screen.queryAllByRole<HTMLInputElement>('checkbox', { name: /^Select / }).filter((b) => b.checked).map((b) => b.getAttribute('aria-label')!.replace(/^Select |\..*$/g, ''));
const count = () => within(screen.getByRole('group', { name: 'Selection' })).getByRole('status').textContent;
const details = () => within(screen.getByRole('complementary', { name: 'Asset details' }));
const opened = () => details().queryByRole<HTMLInputElement>('textbox', { name: 'Name' })?.value ?? null;

beforeEach(() => {
  api = fakeApi();
  Object.defineProperty(window, 'msApi', { value: api, configurable: true });
  store().unload();
  useToastStore.getState().clear();
  useImportStore.setState({ progress: null, report: null, result: null });
});

describe('ticks in the Asset Library', () => {
  it('a tick box counts the item and does not open it; × takes every tick off', () => {
    show(picture('a'), picture('b'), picture('c'));
    expect(count()).toBe('');
    expect(screen.queryByRole('button', { name: 'Clear selection' })).toBeNull();
    fireEvent.click(box('a'));
    fireEvent.click(box('c'));
    expect(ticked()).toEqual(['a', 'c']);
    expect(count()).toBe('2 selected');
    expect(opened()).toBeNull();
    fireEvent.click(box('a'));
    expect(count()).toBe('1 selected');
    // Opening an item leaves the ticks alone.
    fireEvent.click(card('b'));
    expect(opened()).toBe('b.png');
    expect(ticked()).toEqual(['c']);
    const clear = screen.getByRole('button', { name: 'Clear selection' });
    clear.focus();
    fireEvent.click(clear);
    expect(ticked()).toEqual([]);
    expect(count()).toBe('');
    // The button is gone, so the focus goes to the cards.
    expect(document.activeElement).toBe(card('b'));
  });

  it('Shift-click takes a range from the item touched last, in both directions; Ctrl-click takes one', () => {
    show(...['a', 'b', 'c', 'd', 'e', 'f'].map((id) => picture(id)));
    fireEvent.click(box('e'));
    fireEvent.click(box('c'), { shiftKey: true });
    expect(ticked()).toEqual(['c', 'd', 'e']);
    fireEvent.click(screen.getByRole('button', { name: 'Clear selection' }));
    // From an open card, on the cards themselves.
    fireEvent.click(card('a'));
    fireEvent.click(card('b'), { shiftKey: true });
    expect(ticked()).toEqual(['a', 'b']);
    fireEvent.click(card('f'), { ctrlKey: true });
    fireEvent.click(card('a'), { ctrlKey: true });
    expect(ticked()).toEqual(['b', 'f']);
    expect(opened()).toBe('a.png');
  });

  it('a Shift-click with nothing touched before ticks that one item', () => {
    show(picture('a'), picture('b'));
    fireEvent.click(box('b'), { shiftKey: true });
    expect(ticked()).toEqual(['b']);
  });

  it('by keyboard: one Tab stop, the arrow keys move without opening, Space ticks', () => {
    show(picture('a'), picture('b'), picture('c'));
    const stops = () => screen.getAllByRole('listitem').flatMap((li) => [...li.querySelectorAll<HTMLElement>('button, input')]).filter((el) => el.tabIndex === 0);
    expect(stops()).toEqual([card('a')]);
    act(() => card('a').focus());
    fireEvent.keyDown(card('a'), { key: 'ArrowRight' });
    expect(document.activeElement).toBe(card('b'));
    expect(opened()).toBeNull();
    expect(stops()).toEqual([card('b')]);
    expect(fireEvent.keyDown(card('b'), { key: ' ', code: 'Space' }), 'Space must not also press the card').toBe(false);
    expect(ticked()).toEqual(['b']);
    fireEvent.keyDown(card('b'), { key: 'End' });
    expect(document.activeElement).toBe(card('c'));
    // From a tick box, the arrows go on from its card.
    act(() => box('a').focus());
    fireEvent.keyDown(box('a'), { key: 'ArrowRight' });
    expect(document.activeElement).toBe(card('b'));
  });

  it('Ctrl+A ticks what is shown, and Esc takes the ticks off', () => {
    show(picture('alex-1'), picture('alex-2'), picture('mia'), sound('voice'));
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'alex' } });
    expect(fireEvent.keyDown(card('alex-1'), { key: 'a', code: 'KeyA', ctrlKey: true })).toBe(false);
    expect(count()).toBe('2 selected');
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: '' } });
    expect(ticked()).toEqual(['alex-1', 'alex-2']);
    fireEvent.keyDown(card('mia'), { key: 'Escape' });
    expect(ticked()).toEqual([]);
  });

  it('leaves Ctrl+A in the search field to the field', () => {
    show(picture('a'));
    expect(fireEvent.keyDown(screen.getByRole('searchbox'), { key: 'a', code: 'KeyA', ctrlKey: true })).toBe(true);
    expect(ticked()).toEqual([]);
  });

  it('does not count an item that the search or the category hides; its tick comes back with it', () => {
    show(picture('alex'), picture('mia'), sound('voice'));
    fireEvent.click(box('alex'));
    fireEvent.click(box('mia'));
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'mia' } });
    expect(count()).toBe('1 selected');
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: /^All audio/ }));
    expect(count()).toBe('');
    fireEvent.click(box('voice'));
    expect(count()).toBe('1 selected');
    fireEvent.click(screen.getByRole('button', { name: /^All images/ }));
    expect(ticked()).toEqual(['alex', 'mia']);
  });

  it('ticks the pictures an import brought in, and nothing else; Undo of the import takes them away', async () => {
    show(picture('old'), picture('ticked'));
    fireEvent.click(box('ticked'));
    const files = ['new-1', 'new-2', 'old-again', 'voice'].map((n, i) => ({ token: String(i).padStart(22, '0'), kind: 'openFile', displayName: n, purpose: 'import' }));
    vi.mocked(api.dialogs.importFolder).mockResolvedValue(ok({ files, others: 0, links: 0, folders: 0 }) as never);
    vi.mocked(api.assets.import).mockImplementation((async ({ files: [f] }: { files: typeof files }) => {
      const n = f!.displayName;
      if (n === 'old-again') return ok({ assets: [], failures: [], copies: [{ name: n, sha256: picture('old').sha256, file: f }] });
      return ok({ assets: [n === 'voice' ? sound(n) : picture(n)], failures: [], copies: [] });
    }) as never);
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Folder…' })));
    await waitFor(() => expect(ticked()).toEqual(['new-1', 'new-2']));
    act(() => void store().undo());
    expect(count()).toBe('');
    expect(ticked()).toEqual([]);
  });
});

describe('notPictures', () => {
  it('gives the reason the buttons are off, or none', () => {
    expect(notPictures([picture('a'), picture('b')], {})).toBeUndefined();
    expect(notPictures([picture('a'), sound('v')], {})).toBe('This works with pictures, not with sounds.');
    expect(notPictures([picture('a'), picture('b')], { a: 'missing', b: 'changed' })).toBe('1 picture is missing. Relink it or untick it first.');
    expect(notPictures([picture('a'), picture('b', { placeholder: true })], { a: 'missing' })).toBe('2 pictures are missing. Relink them or untick them first.');
  });
});
