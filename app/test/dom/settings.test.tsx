// DEV-059 (SCR-13 reduced, DD-22, DD-23, DD-25; REQ-04 rebinding with DEV-057's rules): the Settings screen and its
// Shortcuts section, rendered with a fake msApi whose settings calls behave like main's store (IPC-70 to IPC-72, IPC-82).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { RouterProvider, createMemoryRouter } from 'react-router';
import { routes } from '../../src/renderer/router';
import { fail, ok, type MsApi, type SettingsNotice, type SettingsSave, type SettingsSnapshot } from '../../src/shared/schema';
import { useSettingsStore, watchSettings } from '../../src/renderer/state/settingsStore';
import { useToastStore } from '../../src/renderer/state/toastStore';
import { shortcuts } from '../../src/renderer/shortcuts';
import { fakeApi } from './fakeApi';

type Shortcuts = Record<string, string[]>;
const SPLIT = 'Split clip at playhead';
const KEYFRAME = 'Add keyframe';
const REC_TAIL = '. Press keys, Esc cancels, Tab leaves.';

const NO_FOLDERS = { projectsFolder: null, exportsFolder: null, libraryFolder: null };
let current: SettingsSnapshot;
let push: ((s: SettingsSnapshot) => void) | null = null;
type Mutable<T> = { -readonly [K in keyof T]: T[K] };
/** The msApi settings bridge, mutable so a test can swap one call. */
let settings: Mutable<MsApi['settings']>;
let stop: () => void = () => undefined;

function install(start: Shortcuts = {}, extra: Partial<SettingsSnapshot> = {}) {
  current = { settings: { shortcuts: start, storage: NO_FOLDERS }, save: 'saved', notice: null, seq: 0, ...extra };
  push = null;
  settings = {
    get: vi.fn(async () => ok(current)),
    set: vi.fn(async (req) => {
      current = { ...current, settings: { ...current.settings, shortcuts: req.patch.shortcuts ?? current.settings.shortcuts }, save: 'saving', seq: current.seq + 1 };
      return ok(current);
    }),
    reset: vi.fn(async () => {
      current = { ...current, settings: { ...current.settings, shortcuts: {} }, save: 'saving', seq: current.seq + 1 };
      return ok(current);
    }),
    setFolder: vi.fn(async (req) => {
      current = { ...current, settings: { ...current.settings, storage: { ...current.settings.storage, [req.key]: req.folder ? { displayName: req.folder.displayName } : null } }, seq: current.seq + 1 };
      return ok({ snapshot: current, saved: true, check: req.folder ? { state: 'ok' as const, freeBytes: 5 * 1024 ** 3 } : null });
    }),
    onChanged: vi.fn((cb) => {
      push = cb;
      return () => void (push = null);
    }),
  };
  Object.defineProperty(window, 'msApi', { value: { ...fakeApi(), settings }, configurable: true });
}

async function open(path = '/settings', ready = true) {
  stop = watchSettings();
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(<RouterProvider router={router} />);
  if (ready) await screen.findByRole('table', { name: 'Keyboard shortcuts' });
  return router;
}

const row = (id: string) => document.querySelector<HTMLElement>(`[data-action="${id}"]`)!;
const saveState = () => document.querySelector<HTMLElement>('[data-save]')!;
const toastTitles = () => useToastStore.getState().toasts.map((t) => t.title);
const editButton = (label: string) => screen.getByRole('button', { name: `Change shortcut for ${label}` });

async function startRecording(label: string) {
  fireEvent.click(editButton(label));
  const rec = await screen.findByRole('button', { name: `Recording new shortcut for ${label}${REC_TAIL}` });
  await waitFor(() => expect(document.activeElement).toBe(rec));
  return rec;
}
async function press(el: Element, key: string, code: string, mods: { ctrlKey?: boolean; altKey?: boolean; shiftKey?: boolean } = {}) {
  await act(async () => {
    fireEvent.keyDown(el, { key, code, ...mods });
  });
}
async function click(el: Element) {
  await act(async () => {
    fireEvent.click(el);
  });
}
/** Main changes the settings and sends IPC-82, as the store does after a write or a failed write. */
async function emit(over: Partial<SettingsSnapshot>) {
  current = { ...current, ...over };
  await act(async () => push?.(current));
}
const lastSet = () => vi.mocked(settings.set).mock.lastCall?.[0].patch.shortcuts;

beforeEach(() => {
  useSettingsStore.setState({ status: 'loading', snapshot: null, error: null });
  useToastStore.getState().clear();
  shortcuts.setOverrides({});
});
afterEach(() => {
  stop();
  stop = () => undefined;
  vi.restoreAllMocks();
});

describe('Settings, reduced in M8 (SCR-13, DD-22, DD-25)', () => {
  it('opens the Shortcuts section, lists the unbuilt sections as planned with a reason, and shows the real save state', async () => {
    install();
    const router = await open();
    expect(router.state.location.pathname).toBe('/settings/shortcuts');
    const nav = screen.getByRole('navigation', { name: 'Settings sections' });
    expect(within(nav).getAllByRole('link').map((l) => l.textContent)).toEqual(['Storage', 'Keyboard shortcuts', 'Help & docs', 'About']);
    expect(within(nav).getByRole('link', { name: 'Keyboard shortcuts' }).getAttribute('aria-current')).toBe('page');
    const planned = Array.from(nav.querySelectorAll('[data-planned]'));
    expect(planned.map((li) => li.querySelector('.flex-1')?.textContent)).toEqual(['General', 'Editor', 'Performance', 'AI', 'Privacy & security']);
    for (const li of planned) {
      expect(li.getAttribute('title')).toMatch(/^Planned: \S.+\.$/);
      expect(li.textContent).toMatch(/, planned: \S.+\./);
    }
    expect(screen.getByRole('heading', { level: 1, name: 'Settings' })).toBeTruthy();
    expect(screen.getByRole('heading', { level: 2, name: 'Keyboard shortcuts' })).toBeTruthy();
    expect(saveState().textContent).toBe('Changes save automatically');
    expect(saveState().dataset.save).toBe('saved');
    expect(screen.queryByText(/Simulated/i)).toBeNull();
    expect(screen.getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Action', 'Category', 'Shortcut', 'Actions']);
    expect(screen.getByRole('button', { name: 'Home' })).toBeTruthy();
    // The design's header links, disabled with a reason: no project is open, and the AI Model Manager is planned.
    for (const [name, reason] of [
      ['Open editor', 'Open or create a project first.'],
      ['AI Models', 'The AI Model Manager comes in a later version.'],
    ] as const) {
      const b = screen.getByRole('button', { name });
      expect(b.getAttribute('aria-disabled')).toBe('true');
      expect(document.getElementById(b.getAttribute('aria-describedby') ?? '')?.textContent).toBe(reason);
    }
    expect(screen.getByText(/^Click the pencil, then press the new key combination \(Esc cancels, Tab moves on\)\./)).toBeTruthy();
    expect(screen.queryByRole('navigation', { name: 'Main' })).toBeNull(); // its own frame, no app sidebar
    // The address of an unbuilt section opens Keyboard shortcuts.
    await act(() => router.navigate('/settings/privacy'));
    expect(router.state.location.pathname).toBe('/settings/shortcuts');
  });

  it('shows loading, then a failed load with its reason', async () => {
    install();
    let answer: (r: unknown) => void = () => undefined;
    settings.get = vi
      .fn()
      .mockImplementationOnce(() => new Promise((r) => (answer = r)))
      .mockImplementation(async () => ok(current)) as never;
    await open('/settings', false);
    expect(await screen.findByText('Loading settings')).toBeTruthy();
    expect(saveState().textContent).toBe('Loading settings…');
    await act(async () => answer(fail('E_INTERNAL', { message: 'Something went wrong.' })));
    expect(screen.getByText('Settings could not be loaded')).toBeTruthy();
    expect(within(screen.getByRole('main')).getByRole('alert').textContent).toContain('Something went wrong.');
    expect(saveState().textContent).toBe('Settings are not available');
    expect(saveState().dataset.save).toBe('failed');
    // Try again asks main once more.
    await click(screen.getByRole('button', { name: 'Try again' }));
    await screen.findByRole('table', { name: 'Keyboard shortcuts' });
    expect(saveState().textContent).toBe('Changes save automatically');
  });

  const NOTICES: [SettingsNotice, SettingsSave, RegExp][] = [
    ['damaged', 'saved', /^Settings were reset because the file was damaged\. The damaged file was set aside\.$/],
    ['damaged', 'readOnly', /could not be set aside, so it is left as it is\. Defaults apply/],
    ['restored', 'saving', /^The settings file was damaged, so the last good copy was restored\.$/],
    ['newer', 'readOnly', /saved by a newer version of MotionStudio AI, so this version leaves them unchanged\. Defaults apply/],
    ['notAFile', 'readOnly', /is a link or a folder, so it was not read or changed\. Defaults apply/],
    ['unreadable', 'readOnly', /^The settings file could not be read\. Defaults apply/],
  ];
  it.each(NOTICES)('explains a %s settings file (save state %s)', async (notice, save, text) => {
    install({}, { notice, save });
    await open();
    const banner = document.querySelector<HTMLElement>(`[data-notice="${notice}"]`)!;
    expect(banner.getAttribute('role')).toBe('alert');
    expect(banner.textContent).toMatch(text);
    expect(saveState().dataset.save).toBe(save);
    if (save === 'readOnly') expect(saveState().textContent).toBe('Not saved: changes last until you quit');
  });

  it('shows a failed write and its recovery as main reports them (IPC-82)', async () => {
    install();
    await open();
    await emit({ save: 'failed', seq: 3 });
    expect(saveState().textContent).toBe('Not saved: the settings file could not be written');
    expect(document.querySelector('[data-notice="saveFailed"]')?.textContent).toMatch(/could not be saved\. It applies until you quit/);
    await emit({ save: 'saved', seq: 4 });
    expect(saveState().textContent).toBe('Changes save automatically');
    expect(document.querySelector('[data-notice="saveFailed"]')).toBeNull();
  });

  it('follows changes from main and ignores an older snapshot', async () => {
    install();
    await open();
    await emit({ settings: { shortcuts: { 'timeline.split': ['Mod+KeyB'] }, storage: NO_FOLDERS }, seq: 5 });
    expect(within(row('timeline.split')).getByText('Custom')).toBeTruthy();
    expect(shortcuts.keyText('timeline.split')).toBe('Ctrl+B');
    await act(async () => push?.({ ...current, settings: { shortcuts: {}, storage: NO_FOLDERS }, seq: 4 }));
    expect(within(row('timeline.split')).getByText('Custom')).toBeTruthy();
    expect(shortcuts.keyText('timeline.split')).toBe('Ctrl+B');
  });
});

describe('Keyboard shortcuts: the table (DEV-057 review conditions)', () => {
  it('lists the keys that stay in their controls, read-only (DEC-047 item 7)', async () => {
    install({});
    await open();
    const list = screen.getByTestId('local-keys');
    expect(within(list).getByText('Alt+↑ / Alt+↓')).toBeTruthy();
    expect(within(list).getByText('Alt+← / Alt+→')).toBeTruthy();
    expect(within(list).getByText('Cancel a drag on the canvas')).toBeTruthy();
    expect(within(list).queryAllByRole('button')).toHaveLength(0); // nothing to change
    expect(list.querySelector('[data-action]')).toBeNull(); // not part of the rebinding table
  });

  it('lists every action with its keys; fixed actions are read-only; Import and Export are disabled with a reason', async () => {
    install({ 'keyframe.add': [] });
    await open();
    const split = row('timeline.split');
    expect(within(split).getAllByRole('cell').map((c) => c.textContent)).toEqual([SPLIT, 'Timeline', 'SS', '']);
    expect(within(split).getByText('S', { selector: '.sr-only' })).toBeTruthy(); // spoken name (DD-26)
    expect(within(row('keyframe.add')).getByText('Not set')).toBeTruthy();
    expect(within(row('keyframe.add')).getByText('Custom')).toBeTruthy();
    expect(within(row('edit.redo')).getAllByRole('cell')[2]!.textContent).toBe('CtrlShiftZControl plus Shift plus ZorCtrlYControl plus Y');
    for (const id of ['edit.undo', 'edit.redo', 'edit.deselect']) {
      expect(within(row(id)).getByText('Fixed')).toBeTruthy();
      expect(within(row(id)).queryByRole('button')).toBeNull();
    }
    for (const [name, reason] of [
      ['Import…', 'Importing a shortcut file comes in a later version.'],
      ['Export', 'Exporting a shortcut file comes in a later version.'],
    ] as const) {
      const b = screen.getByRole('button', { name });
      expect(b.getAttribute('aria-disabled')).toBe('true');
      expect(document.getElementById(b.getAttribute('aria-describedby') ?? '')?.textContent).toBe(reason);
    }
  });

  it('filters by search text, key and category, and says when nothing matches', async () => {
    install();
    await open();
    const search = screen.getByRole('searchbox', { name: 'Search shortcuts' });
    fireEvent.change(search, { target: { value: 'keyframe' } });
    expect(row('keyframe.add')).toBeTruthy();
    expect(row('timeline.split')).toBeNull();
    fireEvent.change(search, { target: { value: 'ctrl+k' } });
    expect(Array.from(document.querySelectorAll('[data-action]')).map((r) => r.getAttribute('data-action'))).toEqual(['app.palette']);
    fireEvent.change(search, { target: { value: 'zzz' } });
    expect(screen.getByText('No shortcuts match “zzz”.')).toBeTruthy();
    fireEvent.change(search, { target: { value: '' } });
    const chips = screen.getByRole('group', { name: 'Shortcut category' });
    fireEvent.click(within(chips).getByRole('button', { name: 'Playback' }));
    expect(within(chips).getByRole('button', { name: 'Playback' }).getAttribute('aria-pressed')).toBe('true');
    expect(within(chips).getByRole('button', { name: 'All' }).getAttribute('aria-pressed')).toBe('false');
    const cats = Array.from(document.querySelectorAll('[data-action]')).map((r) => within(r as HTMLElement).getAllByRole('cell')[1]!.textContent);
    expect(cats.length).toBeGreaterThan(5);
    expect(new Set(cats)).toEqual(new Set(['Playback']));
  });
});

describe('Keyboard shortcuts: rebinding (REQ-04, DD-23, DEC-047)', () => {
  it('records Ctrl+B for Split, saves it, marks the row Custom, hands it to the dispatcher and returns focus', async () => {
    install();
    await open();
    const rec = await startRecording(SPLIT);
    expect(rec.textContent).toBe('Press keys… · Esc cancels · Tab leaves');
    await press(rec, 'b', 'KeyB', { ctrlKey: true });
    expect(lastSet()).toEqual({ 'timeline.split': ['Mod+KeyB'] });
    expect(within(row('timeline.split')).getByText('Custom')).toBeTruthy();
    expect(within(row('timeline.split')).getByText('Control plus B')).toBeTruthy();
    expect(shortcuts.keyText('timeline.split')).toBe('Ctrl+B');
    expect(toastTitles()).toEqual([`${SPLIT} → Ctrl+B`]);
    expect(saveState().textContent).toBe('Saving…');
    await waitFor(() => expect(document.activeElement).toBe(editButton(SPLIT)));
    // Pressing the same keys again changes nothing.
    await press(await startRecording(SPLIT), 'b', 'KeyB', { ctrlKey: true });
    expect(settings.set).toHaveBeenCalledTimes(1);
  });

  it('Esc cancels, a modifier alone waits, and an unusable key says so', async () => {
    install();
    await open();
    let rec = await startRecording(SPLIT);
    await press(rec, 'Control', 'ControlLeft', { ctrlKey: true });
    await press(rec, 'Shift', 'ShiftLeft', { shiftKey: true });
    expect(screen.getByRole('button', { name: `Recording new shortcut for ${SPLIT}${REC_TAIL}` })).toBe(rec);
    expect(within(row('timeline.split')).queryByRole('alert')).toBeNull();
    await press(rec, 'Unidentified', 'Unidentified');
    expect(within(row('timeline.split')).getByRole('alert').textContent).toBe('That key cannot be used in a shortcut. Try another.');
    await press(rec, 'Escape', 'Escape');
    expect(screen.queryByRole('button', { name: `Recording new shortcut for ${SPLIT}${REC_TAIL}` })).toBeNull();
    await waitFor(() => expect(document.activeElement).toBe(editButton(SPLIT)));
    rec = await startRecording(SPLIT);
    fireEvent.blur(rec); // Tab leaves: the blur ends recording
    expect(screen.queryByRole('button', { name: `Recording new shortcut for ${SPLIT}${REC_TAIL}` })).toBeNull();
    expect(settings.set).not.toHaveBeenCalled();
  });

  it('refuses reserved keys with the reason (DD-23)', async () => {
    install();
    await open();
    const rec = await startRecording(SPLIT);
    await press(rec, 'r', 'KeyR', { ctrlKey: true });
    const msg = within(row('timeline.split')).getByRole('alert');
    expect(msg.textContent).toBe('Ctrl+R is reserved and cannot be assigned. Try another.');
    expect(rec.getAttribute('aria-describedby')).toBe(msg.id);
    await press(rec, 'b', 'KeyB', { ctrlKey: true, altKey: true });
    expect(within(row('timeline.split')).getByRole('alert').textContent).toBe('Ctrl+Alt+B is reserved and cannot be assigned. Try another.');
    await press(rec, 'z', 'KeyZ', { ctrlKey: true });
    expect(within(row('timeline.split')).getByRole('alert').textContent).toBe('Ctrl+Z is reserved and cannot be assigned. Try another.');
    expect(settings.set).not.toHaveBeenCalled();
  });

  it('asks before taking a key in use: Cancel is focused, Replace leaves the other action without a shortcut, Undo restores', async () => {
    install();
    await open();
    await press(await startRecording(SPLIT), 'k', 'KeyK');
    const alert = within(row('timeline.split')).getByRole('alert');
    expect(alert.textContent).toBe(`K is already used by “${KEYFRAME}”. Replace it? “${KEYFRAME}” will have no shortcut.CancelReplace`);
    const cancel = within(alert).getByRole('button', { name: 'Cancel' });
    expect(document.activeElement).toBe(cancel);
    await click(cancel);
    expect(within(row('timeline.split')).queryByRole('alert')).toBeNull();
    expect(settings.set).not.toHaveBeenCalled();
    await waitFor(() => expect(document.activeElement).toBe(editButton(SPLIT)));

    await press(await startRecording(SPLIT), 'k', 'KeyK');
    await click(within(row('timeline.split')).getByRole('button', { name: 'Replace' }));
    expect(lastSet()).toEqual({ 'timeline.split': ['KeyK'], 'keyframe.add': [] });
    expect(within(row('keyframe.add')).getByText('Not set')).toBeTruthy();
    expect(toastTitles()).toEqual([`${SPLIT} → K · ${KEYFRAME} has no shortcut now`]);
    await click(within(screen.getByRole('region', { name: 'Notifications' })).getByRole('button', { name: 'Undo' }));
    expect(lastSet()).toEqual({});
    expect(within(row('keyframe.add')).queryByText('Not set')).toBeNull();
    expect(within(row('timeline.split')).queryByText('Custom')).toBeNull();
  });

  it('lets actions that never run together share a key (Split and Mute both on M)', async () => {
    install();
    await open();
    await press(await startRecording(SPLIT), 'm', 'KeyM');
    expect(within(row('timeline.split')).queryByRole('alert')).toBeNull();
    expect(lastSet()).toEqual({ 'timeline.split': ['KeyM'] });
    expect(within(row('playback.mute')).getByText('M', { selector: '.sr-only' })).toBeTruthy();
  });

  it('a refused save shows an error and keeps the shortcut', async () => {
    install();
    await open();
    settings.set = vi.fn(async () => fail('E_INVALID', { message: 'These shortcuts cannot be saved.' }));
    await press(await startRecording(SPLIT), 'b', 'KeyB', { ctrlKey: true });
    const t = useToastStore.getState().toasts;
    expect(t.map((x) => [x.tone, x.title, x.detail])).toEqual([['error', 'The shortcut could not be saved', 'These shortcuts cannot be saved.']]);
    expect(within(row('timeline.split')).queryByText('Custom')).toBeNull();
    expect(shortcuts.keyText('timeline.split')).toBe('S');
  });
});

describe('Keyboard shortcuts: reset', () => {
  it('resets one row to its default, with Undo', async () => {
    install({ 'timeline.split': ['Mod+KeyB'] });
    await open();
    await click(screen.getByRole('button', { name: `Reset ${SPLIT} to S` }));
    expect(lastSet()).toEqual({});
    expect(within(row('timeline.split')).queryByText('Custom')).toBeNull();
    await waitFor(() => expect(document.activeElement).toBe(editButton(SPLIT))); // the Reset button is gone
    expect(toastTitles()).toEqual([`${SPLIT} reset to S`]);
    await click(within(screen.getByRole('region', { name: 'Notifications' })).getByRole('button', { name: 'Undo' }));
    expect(lastSet()).toEqual({ 'timeline.split': ['Mod+KeyB'] });
  });

  it('asks before a reset takes a key now in use', async () => {
    install({ 'timeline.split': ['Mod+KeyB'], 'keyframe.add': ['KeyS'] });
    await open();
    await click(screen.getByRole('button', { name: `Reset ${SPLIT} to S` }));
    const alert = within(row('timeline.split')).getByRole('alert');
    expect(alert.textContent).toMatch(new RegExp(`^S is already used by “${KEYFRAME}”\\. Reset anyway\\? “${KEYFRAME}” will have no shortcut\\.`));
    expect(settings.set).not.toHaveBeenCalled();
    await click(within(alert).getByRole('button', { name: 'Replace' }));
    expect(lastSet()).toEqual({ 'keyframe.add': [] });
  });

  it('Reset all asks first with Cancel focused, then resets with Undo; with nothing changed it only says so', async () => {
    install();
    await open();
    await click(screen.getByRole('button', { name: 'Reset all' }));
    expect(toastTitles()).toEqual(['All shortcuts already use their defaults']);
    expect(screen.queryByRole('alertdialog')).toBeNull();

    await emit({ settings: { shortcuts: { 'timeline.split': ['Mod+KeyB'], 'keyframe.add': [] }, storage: NO_FOLDERS }, seq: 2 });
    await click(screen.getByRole('button', { name: 'Reset all' }));
    const dialog = screen.getByRole('alertdialog', { name: 'Reset all shortcuts' });
    expect(dialog.textContent).toContain('Reset all 2 customized shortcuts to their defaults? You can undo this from the message that follows.');
    expect(document.activeElement).toBe(within(dialog).getByRole('button', { name: 'Cancel' }));
    await click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(settings.reset).not.toHaveBeenCalled();
    const resetAll = screen.getByRole('button', { name: 'Reset all' });
    await waitFor(() => expect(document.activeElement).toBe(resetAll));
    // Esc closes it too, and focus goes back to Reset all.
    await click(resetAll);
    await press(screen.getByRole('alertdialog'), 'Escape', 'Escape');
    expect(screen.queryByRole('alertdialog')).toBeNull();
    await waitFor(() => expect(document.activeElement).toBe(resetAll));

    await click(screen.getByRole('button', { name: 'Reset all' }));
    await click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Reset all' }));
    expect(settings.reset).toHaveBeenCalledWith({ section: 'shortcuts' });
    expect(document.querySelectorAll('[data-action] [title="Customized"]')).toHaveLength(0);
    expect(toastTitles().at(-1)).toBe('All shortcuts reset');
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Reset all' })));
    await click(within(screen.getByRole('region', { name: 'Notifications' })).getByRole('button', { name: 'Undo' }));
    expect(lastSet()).toEqual({ 'timeline.split': ['Mod+KeyB'], 'keyframe.add': [] });
  });
});
