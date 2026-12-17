// The toast host and the delete toasts (SYS-04; REQ-06 AC1, AC3, AC4; DEV-058).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { RouterProvider, createMemoryRouter } from 'react-router';
import { ToastHost } from '../../src/renderer/ui';
import { RootLayout } from '../../src/renderer/nav/RootLayout';
import { useEditorStore } from '../../src/renderer/features/editor/editorStore';
import { addAssetToScene, deleteSelection } from '../../src/renderer/features/editor/editorActions';
import { addKeyAtPlayhead, deleteAny, keysAtPlayhead } from '../../src/renderer/features/editor/timelineActions';
import { addAudioToTimeline } from '../../src/renderer/features/editor/audioActions';
import { useProjectStore } from '../../src/renderer/state/projectStore';
import { toast, useToastStore } from '../../src/renderer/state/toastStore';
import { NEW_PROJECT_DEFAULTS, TIMEBASE, newProjectDocument, type Asset, type OpenedProject } from '../../src/shared/schema';
import { fakeApi } from './fakeApi';

const NOW = '2026-12-17T10:00:00.000Z';
const base = { storage: 'copied', sizeBytes: 10, origin: { kind: 'import' }, importedAt: NOW } as const;
const image: Asset = { ...base, id: 'desk', kind: 'image', name: 'desk.png', path: 'assets/images/desk.png', sha256: 'a'.repeat(64), mime: 'image/png', image: { width: 400, height: 200, hasAlpha: true } };
const sound: Asset = { ...base, id: 'song', kind: 'audio', name: 'song.wav', path: 'assets/audio/song.wav', sha256: 'b'.repeat(64), mime: 'audio/wav', audio: { duration: 4 * TIMEBASE, sampleRate: 48000, channels: 2 } };

const project = () => useProjectStore.getState();
const ed = () => useEditorStore.getState();
const docText = () => JSON.stringify(project().doc);
const region = () => screen.getByRole('region', { name: 'Notifications' });

function load() {
  const document = newProjectDocument({ ids: { project: 'p1', scene: 's1', camera: 'c1' }, name: 'Demo', settings: NEW_PROJECT_DEFAULTS.settings, now: NOW, appVersion: '0.1.0' });
  document.entities.assets.desk = image;
  document.entities.assets.song = sound;
  project().load({ projectId: 'p1', displayName: 'Demo', session: 'abcdefghijklmnop', document, revision: 0, availability: {} } as OpenedProject);
}

beforeEach(() => {
  Object.defineProperty(window, 'msApi', { value: fakeApi(), configurable: true });
  project().unload();
  ed().reset(null);
  useToastStore.getState().clear();
});
afterEach(() => vi.useRealTimers());

describe('one host (REQ-06 AC1)', () => {
  it('the root layout mounts exactly one notification region, on every screen', async () => {
    const router = createMemoryRouter([{ element: <RootLayout />, children: [{ path: '/', element: <p>Home</p> }, { path: '/b', element: <p>B</p> }] }]);
    render(<RouterProvider router={router} />);
    expect(screen.getAllByRole('region', { name: 'Notifications' })).toHaveLength(1);
    await act(() => router.navigate('/b'));
    expect(screen.getAllByRole('region', { name: 'Notifications' })).toHaveLength(1);
  });
});

describe('the host (REQ-06 AC2, AC3)', () => {
  it('errors are announced in an alert region, other toasts in a status region; both are always there', () => {
    render(<ToastHost />);
    const alert = within(region()).getByRole('alert');
    const status = within(region()).getByRole('status');
    expect(alert.getAttribute('aria-live')).toBe('assertive');
    expect(status.getAttribute('aria-live')).toBe('polite');
    act(() => void toast({ tone: 'success', title: 'Saved' }));
    act(() => void toast({ tone: 'error', title: 'Save failed', detail: 'Disk full.' }));
    expect(status.textContent).toContain('Saved');
    expect(alert.textContent).toContain('Error:');
    expect(alert.textContent).toContain('Save failed');
    fireEvent.click(within(alert).getByRole('button', { name: 'Dismiss' }));
    expect(alert.textContent).toBe('');
  });

  it('a plain toast leaves after 2.6 s, one with an action after 5 s, an error stays; hover pauses the countdown', () => {
    vi.useFakeTimers();
    render(<ToastHost />);
    act(() => void toast({ tone: 'info', title: 'Plain' }));
    act(() => void vi.advanceTimersByTime(2599));
    expect(region().textContent).toContain('Plain');
    act(() => void vi.advanceTimersByTime(1));
    expect(region().textContent).not.toContain('Plain');

    act(() => void toast({ tone: 'info', title: 'With action', action: { label: 'Open', run: () => undefined } }));
    act(() => void vi.advanceTimersByTime(4999));
    expect(region().textContent).toContain('With action');
    const card = within(region()).getByText('With action').closest('[data-toast]')!;
    fireEvent.mouseEnter(card);
    act(() => void vi.advanceTimersByTime(60_000));
    expect(region().textContent).toContain('With action');
    fireEvent.mouseLeave(card);
    act(() => void vi.advanceTimersByTime(5000));
    expect(region().textContent).not.toContain('With action');

    act(() => void toast({ tone: 'error', title: 'Broken' }));
    act(() => void vi.advanceTimersByTime(600_000));
    expect(region().textContent).toContain('Broken');
  });
});

describe('Undo in the toast restores the item, its place and its selection (REQ-06 AC4)', () => {
  const undoButton = () => within(region()).getByRole('button', { name: 'Undo' });

  function withLayer() {
    load();
    render(<ToastHost />);
    const id = addAssetToScene('desk', 'object')!;
    ed().select([id]);
    return id;
  }

  it('layers', () => {
    const id = withLayer();
    const before = docText();
    act(() => deleteSelection());
    expect(project().doc!.entities.layers[id]).toBeUndefined();
    act(() => ed().select([]));
    fireEvent.click(undoButton());
    expect(docText()).toBe(before);
    expect(ed().selection).toEqual([id]);
  });

  it('keys', () => {
    const id = withLayer();
    act(() => addKeyAtPlayhead(['x']));
    const keys = keysAtPlayhead(project().doc!, id);
    expect(keys.length).toBeGreaterThan(0);
    act(() => ed().selectKeys(keys));
    const before = docText();
    act(() => deleteAny());
    expect(keysAtPlayhead(project().doc!, id)).toEqual([]);
    expect(within(region()).getByText(/Deleted key/)).toBeTruthy();
    fireEvent.click(undoButton());
    expect(docText()).toBe(before);
    expect(ed().keys).toEqual(keys);
  });

  it('clips', () => {
    const id = withLayer();
    const clip = Object.values(project().doc!.entities.clips).find((c) => c.layerId === id)!.id;
    act(() => ed().selectClips([clip]));
    const before = docText();
    act(() => deleteAny());
    expect(project().doc!.entities.clips[clip]).toBeUndefined();
    fireEvent.click(undoButton());
    expect(docText()).toBe(before);
    expect(ed().clips).toEqual([clip]);
  });

  it('audio clips', () => {
    load();
    render(<ToastHost />);
    const clip = addAudioToTimeline('song', 'music')!;
    act(() => ed().selectClips([clip]));
    const before = docText();
    act(() => deleteAny());
    expect(project().doc!.entities.audioClips[clip]).toBeUndefined();
    expect(within(region()).getByText('Deleted audio clip')).toBeTruthy();
    fireEvent.click(undoButton());
    expect(docText()).toBe(before);
    expect(ed().clips).toEqual([clip]);
  });

  it('refuses when a later change came after it, and changes nothing', () => {
    const id = withLayer();
    act(() => deleteSelection());
    const undo = undoButton();
    act(() => void addAssetToScene('desk', 'object'));
    const after = docText();
    fireEvent.click(undo);
    expect(docText()).toBe(after);
    expect(project().doc!.entities.layers[id]).toBeUndefined();
    expect(region().textContent).toContain('Later changes came after it');
  });
});
