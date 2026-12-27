// The Preview screen (TIME-06, DD-18): quality Full, ½ and ¼, the in/out range shown and looped, safe areas and
// aspect guides, mute, keys, and the Export check aside. jsdom has no WebGL or Web Audio, so the stage is a fake
// and real playback is covered by the e2e tests.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { defaultConfig } from '../../src/renderer/features/export/ExportCheck';
import { PreviewScreen } from '../../src/renderer/features/preview/PreviewScreen';
import { EditorScreen } from '../../src/renderer/features/editor/EditorScreen';
import { useEditorStore } from '../../src/renderer/features/editor/editorStore';
import { setStageFactory } from '../../src/renderer/features/editor/stageContext';
import { setRangeTo } from '../../src/renderer/features/editor/timelineActions';
import { audioEngine } from '../../src/renderer/audio/engine';
import { useProjectStore } from '../../src/renderer/state/projectStore';
import { NEW_PROJECT_DEFAULTS, TIMEBASE, newProjectDocument, type OpenedProject } from '../../src/shared/schema';
import { fakeApi } from './fakeApi';

const NOW = '2026-12-13T10:00:00.000Z';
const FRAME = TIMEBASE / 30;
const store = () => useProjectStore.getState();
const ed = () => useEditorStore.getState();
let resize: ReturnType<typeof vi.fn<(opts: { width: number; height: number; quality: 0.25 | 0.5 | 1 }) => void>>;
let api: ReturnType<typeof fakeApi>;

beforeEach(() => {
  api = fakeApi();
  Object.defineProperty(window, 'msApi', { value: api, configurable: true });
  store().unload();
  ed().reset(null);
  resize = vi.fn<(opts: { width: number; height: number; quality: 0.25 | 0.5 | 1 }) => void>();
  setStageFactory(async () => ({
    init: vi.fn(async () => undefined),
    render: vi.fn(),
    resize,
    onTexture: () => () => undefined,
    onContextLost: () => () => undefined,
    onContextRestored: () => () => undefined,
    invalidate: vi.fn(),
    dispose: vi.fn(),
  }));
});

function preview() {
  const document = newProjectDocument({ ids: { project: 'p1', scene: 's1', camera: 'c1' }, name: 'Demo', settings: NEW_PROJECT_DEFAULTS.settings, now: NOW, appVersion: '0.1.0' });
  const p: OpenedProject = { projectId: 'p1', displayName: 'Demo', session: 'abcdefghijklmnop', document, revision: 0, availability: {} };
  store().load(p);
  return render(
    <MemoryRouter>
      <PreviewScreen />
    </MemoryRouter>,
  );
}

const root = () => screen.getByRole('toolbar', { name: 'Playback' });

describe('Preview (TIME-06)', () => {
  it('draws the engine frame at Full, ½ and ¼ quality', async () => {
    preview();
    const canvas = screen.getByTestId('preview-canvas');
    expect(canvas.dataset['quality']).toBe('1');
    await act(async () => undefined); // the stage starts at the chosen quality
    expect(resize).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText('Quality'), { target: { value: '0.5' } });
    expect(canvas.dataset['quality']).toBe('0.5');
    expect(resize).toHaveBeenLastCalledWith({ width: 1920, height: 1080, quality: 0.5 });
    fireEvent.change(screen.getByLabelText('Quality'), { target: { value: '0.25' } });
    expect(resize).toHaveBeenLastCalledWith({ width: 1920, height: 1080, quality: 0.25 });
  });

  it('shows the in/out range on the scrub bar and loops it with L (RA-07)', () => {
    preview();
    expect(screen.getByTestId('preview-range').textContent).toMatch(/No in\/out range/);
    act(() => setRangeTo({ in: 30 * FRAME, out: 60 * FRAME }));
    expect(screen.getByTestId('scrub-range')).toBeTruthy();
    expect(screen.getByTestId('preview-range').textContent).toBe('Range 00:00:01:00 – 00:00:02:00');
    const loop = within(root()).getByRole('button', { name: 'Loop' });
    expect(loop.getAttribute('aria-pressed')).toBe('false');
    fireEvent.keyDown(screen.getByTestId('scrub-bar'), { key: 'l' });
    expect(loop.getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByTestId('preview-range').textContent).toBe('Range 00:00:01:00 – 00:00:02:00, looping');
  });

  it('draws safe areas and an aspect guide over the stage', () => {
    preview();
    const container = document.body;
    expect(container.querySelectorAll('[data-safe-area]')).toHaveLength(0);
    fireEvent.click(within(root()).getByRole('button', { name: 'Safe areas' }));
    expect(container.querySelectorAll('[data-safe-area]')).toHaveLength(2);
    fireEvent.click(within(root()).getByRole('button', { name: '9:16' }));
    const guide = container.querySelector('[data-aspect-guide="9:16"] rect')!;
    expect(Number(guide.getAttribute('width'))).toBeCloseTo((1080 * 9) / 16);
    fireEvent.click(within(root()).getByRole('button', { name: 'None' }));
    expect(container.querySelector('[data-aspect-guide]')).toBeNull();
  });

  it('steps, seeks and mutes from the keyboard, and leaves the editor unmuted', () => {
    const { unmount } = preview();
    const bar = screen.getByTestId('scrub-bar');
    fireEvent.keyDown(bar, { key: 'ArrowRight' });
    expect(ed().playhead).toBe(FRAME);
    fireEvent.keyDown(bar, { key: 'ArrowRight', shiftKey: true });
    expect(ed().playhead).toBe(31 * FRAME);
    expect(bar.getAttribute('aria-valuetext')).toBe('00:00:01:01');
    fireEvent.keyDown(bar, { key: 'End' });
    expect(ed().playhead).toBe(299 * FRAME);
    fireEvent.keyDown(bar, { key: 'Home' });
    expect(ed().playhead).toBe(0);
    fireEvent.keyDown(bar, { key: 'm' });
    expect(audioEngine.muted).toBe(true);
    expect(within(root()).getByRole('button', { name: 'Mute (M)' }).getAttribute('aria-pressed')).toBe('true');
    unmount();
    expect(audioEngine.muted).toBe(false);
  });

  it('checks the export in the aside and continues to the Export dialog (EXPORT-05)', async () => {
    vi.mocked(api.export.preflight).mockImplementation(async () => ({ ok: true, value: { problems: [{ kind: 'warning', code: 'emptyRange', message: 'Part of the range shows nothing.' }], frames: 300 } }) as never);
    preview();
    const aside = screen.getByRole('complementary', { name: 'Export check' });
    await within(aside).findByText('Part of the range shows nothing.');
    expect(within(aside).getByText('1 item to check')).toBeTruthy();
    expect(within(aside).getByText('You can still export; these are warnings, not blockers.')).toBeTruthy();
    expect(api.export.preflight).toHaveBeenCalledWith(expect.objectContaining({ projectId: 'p1', range: { kind: 'project' }, config: { presetId: 'youtube2k', quality: 'standard', fileName: 'Demo' } }));
    fireEvent.click(within(aside).getByRole('button', { name: 'Continue to export' }));
    expect(await screen.findByRole('dialog', { name: 'Export video' })).toBeTruthy();
  });

  it('is reached from the editor header', () => {
    const document = newProjectDocument({ ids: { project: 'p1', scene: 's1', camera: 'c1' }, name: 'Demo', settings: NEW_PROJECT_DEFAULTS.settings, now: NOW, appVersion: '0.1.0' });
    store().load({ projectId: 'p1', displayName: 'Demo', session: 'abcdefghijklmnop', document, revision: 0, availability: {} });
    render(
      <MemoryRouter>
        <EditorScreen />
      </MemoryRouter>,
    );
    // The header's link; the Workflow bar has a Preview step too (DEV-056).
    expect(within(screen.getByRole('banner')).getByRole('link', { name: 'Preview' }).getAttribute('href')).toBe('/preview');
  });
});

describe('the default export preset (DD-42)', () => {
  it('is 2K for a 16:9 project of any size, else the first of its shape', () => {
    const pick = (width: number, height: number) => {
      const doc = newProjectDocument({ ids: { project: 'p1', scene: 's1', camera: 'c1' }, name: 'Demo', settings: { ...NEW_PROJECT_DEFAULTS.settings, width, height }, now: NOW, appVersion: '0.1.0' });
      return defaultConfig(doc).presetId;
    };
    expect(pick(2560, 1440)).toBe('youtube2k');
    expect(pick(1920, 1080)).toBe('youtube2k');
    expect(pick(1280, 720)).toBe('youtube2k');
    expect(pick(1080, 1920)).toBe('shorts');
  });
});
