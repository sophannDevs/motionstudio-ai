// What a played frame redraws in the editor (DEV-270, KI-56). The timeline and the panels depend on the project, not on
// the playhead, so playback leaves them alone; the parts that show the playhead still follow it. A waveform is drawn
// when its sound, its part or its size changes, not on every render.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';

const renders = vi.hoisted(() => ({ count: {} as Record<string, number> }));
/**
 * Counts every render of a panel. It calls the panel as a function, so the panel's own hooks belong to the counter: a
 * panel that subscribed to the playhead itself would be counted too, and not only one redrawn by the screen.
 */
const counted = vi.hoisted(() => <P,>(name: string, panel: (p: P) => unknown) => (p: P) => {
  renders.count[name] = (renders.count[name] ?? 0) + 1;
  return panel(p);
});
vi.mock('../../src/renderer/features/editor/Timeline', async (orig) => {
  const m = await orig<typeof import('../../src/renderer/features/editor/Timeline')>();
  return { ...m, Timeline: counted('timeline', m.Timeline) };
});
vi.mock('../../src/renderer/features/editor/LayersPanel', async (orig) => {
  const m = await orig<typeof import('../../src/renderer/features/editor/LayersPanel')>();
  return { ...m, LayersPanel: counted('layers', m.LayersPanel) };
});
vi.mock('../../src/renderer/features/editor/AssetPanel', async (orig) => {
  const m = await orig<typeof import('../../src/renderer/features/editor/AssetPanel')>();
  return { ...m, AssetPanel: counted('assets', m.AssetPanel), Rail: counted('rail', m.Rail) };
});
vi.mock('../../src/renderer/features/editor/Inspector', async (orig) => {
  const m = await orig<typeof import('../../src/renderer/features/editor/Inspector')>();
  return { ...m, Inspector: counted('inspector', m.Inspector) };
});

import { EditorScreen } from '../../src/renderer/features/editor/EditorScreen';
import { useEditorStore } from '../../src/renderer/features/editor/editorStore';
import { setStageFactory } from '../../src/renderer/features/editor/stageContext';
import { useProjectStore } from '../../src/renderer/state/projectStore';
import { audioEngine } from '../../src/renderer/audio/engine';
import { Waveform } from '../../src/renderer/audio/Waveform';
import { NEW_PROJECT_DEFAULTS, TIMEBASE, newProjectDocument, type Layer, type OpenedProject } from '../../src/shared/schema';
import { fakeApi } from './fakeApi';

const NOW = '2026-12-25T10:00:00.000Z';
const FRAME = TIMEBASE / 30;
const store = () => useProjectStore.getState();
const ed = () => useEditorStore.getState();

function openEditor() {
  const document = newProjectDocument({ ids: { project: 'p1', scene: 's1', camera: 'c1' }, name: 'Demo', settings: NEW_PROJECT_DEFAULTS.settings, now: NOW, appVersion: '0.1.0' });
  document.entities.layers['t1'] = {
    id: 't1', kind: 'text', name: 'Title', visible: true, locked: false, blendMode: 'normal', base: { x: 100, y: 100 },
    text: { value: 'Hello', fontFamily: 'Inter', fontSize: 40, color: '#FFFFFF', align: 'center' },
    anim: { x: { keys: [{ id: 'k1', t: 0, value: 100, ease: 'linear' }, { id: 'k2', t: 30 * FRAME, value: 400, ease: 'linear' }] } },
  } as Layer;
  document.entities.clips['cl1'] = { id: 'cl1', layerId: 't1', start: 0, duration: 5 * TIMEBASE };
  document.order.visualRoot = ['c1', 't1'];
  store().load({ projectId: 'p1', displayName: 'Demo', session: 'abcdefghijklmnop', document, revision: 0, availability: {} } as OpenedProject);
  ed().select(['t1']);
  render(
    <MemoryRouter>
      <EditorScreen />
    </MemoryRouter>,
  );
}
const inspectorX = () => within(screen.getByRole('complementary', { name: 'Inspector' })).getByLabelText<HTMLInputElement>('X').value;

describe('a played frame in the editor', () => {
  beforeEach(() => {
    Object.defineProperty(window, 'msApi', { value: fakeApi(), configurable: true });
    store().unload();
    ed().reset('p1');
    setStageFactory(async () => ({ init: vi.fn(async () => undefined), render: vi.fn(), resize: vi.fn(), onTexture: () => () => undefined, onContextLost: () => () => undefined, onContextRestored: () => () => undefined, invalidate: vi.fn(), dispose: vi.fn() }));
  });

  it('does not redraw the timeline, the layer list, the asset panel, the rail or the Inspector’s frame', () => {
    openEditor();
    const before = { ...renders.count };
    expect(Object.keys(before).sort()).toEqual(['assets', 'inspector', 'layers', 'rail', 'timeline']);
    for (let n = 1; n <= 20; n++) act(() => ed().setPlayhead(n * FRAME));
    expect(renders.count).toEqual(before);
  });

  it('still moves the playhead line, the time and the values in the Inspector', () => {
    openEditor();
    act(() => ed().setPlayhead(0));
    const line = () => screen.getByTestId('playhead').style.left;
    const at0 = { line: line(), x: inspectorX() };
    expect(at0.x).toBe('100');
    act(() => ed().setPlayhead(15 * FRAME));
    expect(inspectorX()).toBe('250');
    expect(line()).not.toBe(at0.line);
    expect(screen.getAllByText(/00:00:00:15/).length).toBeGreaterThan(0);
  });

  it('redraws the timeline when the project changes', () => {
    openEditor();
    const before = renders.count['timeline']!;
    act(() => {
      store().apply('Rename', (d) => {
        d.entities.layers['t1']!.name = 'Opening title';
      });
    });
    expect(renders.count['timeline']).toBeGreaterThan(before);
    expect(within(screen.getByTestId('timeline')).getAllByText('Opening title').length).toBeGreaterThan(0);
  });
});

describe('Waveform', () => {
  const observers: { cb: () => void; box: unknown; live: boolean }[] = [];
  let draws = 0;
  const buffer = { duration: 2 } as AudioBuffer;

  beforeEach(() => {
    draws = 0;
    observers.length = 0;
    vi.stubGlobal(
      'ResizeObserver',
      class {
        private own: (typeof observers)[number];
        constructor(cb: () => void) {
          this.own = { cb, box: undefined, live: true };
          observers.push(this.own);
        }
        observe(_el: Element, o?: { box?: string }) {
          this.own.box = o?.box;
        }
        unobserve() {}
        disconnect() {
          this.own.live = false;
        }
      },
    );
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation((() => ({ clearRect: () => void draws++, fillRect: () => undefined })) as never);
    vi.spyOn(audioEngine, 'buffer').mockReturnValue(buffer);
    vi.spyOn(audioEngine, 'peaksOf').mockReturnValue(new Float32Array([-1, 1, -0.5, 0.5]));
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });
  /** The browser calls each live observer once it is laid out, and again when the size in screen pixels changes. */
  const layout = () => observers.filter((o) => o.live).forEach((o) => o.cb());

  it('is drawn once, and not again when its parent renders with the same values', () => {
    const v = render(<Waveform assetId="a" from={0} to={1} />);
    layout();
    expect(draws).toBe(1);
    for (let i = 0; i < 5; i++) v.rerender(<Waveform assetId="a" from={0} to={1} />);
    expect(draws).toBe(1);
    expect(observers).toHaveLength(1);
  });

  it('is drawn again after a trim, for another sound, when its sound is decoded anew, and when its size changes', () => {
    const v = render(<Waveform assetId="a" from={0} to={1} />);
    layout();
    v.rerender(<Waveform assetId="a" from={0.5} to={1} />);
    layout();
    expect(draws).toBe(2);
    v.rerender(<Waveform assetId="b" from={0.5} to={1} />);
    layout();
    expect(draws).toBe(3);
    vi.mocked(audioEngine.buffer).mockReturnValue({ duration: 3 } as AudioBuffer);
    v.rerender(<Waveform assetId="b" from={0.5} to={1} />);
    layout();
    expect(draws).toBe(4);
    layout(); // zoom, or another display
    expect(draws).toBe(5);
    expect(observers.at(-1)!.box).toBe('device-pixel-content-box');
    v.unmount();
    expect(observers.filter((o) => o.live)).toEqual([]);
  });

  it('is drawn at once where sizes cannot be observed', () => {
    vi.stubGlobal('ResizeObserver', undefined);
    render(<Waveform assetId="a" from={0} to={1} />);
    expect(draws).toBe(1);
  });
});
