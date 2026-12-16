// Camera view and guides (CAM-02, DEV-161). AC1: the editor's camera view is the exported framing, measured by
// comparing what the editor asks the stage to draw with what the export window draws for the same tick
// (`exportWindow.ts`: the same evaluator, with the export context), and by mapping the camera frame drawn in
// Stage view back to the exported frame's corners. AC2: the safe areas in the editor and in Preview have the
// same geometry. jsdom has no WebGL, so the stage is a fake that records its display lists.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { ReactElement } from 'react';
import { MemoryRouter } from 'react-router';
import { EditorScreen } from '../../src/renderer/features/editor/EditorScreen';
import { PreviewScreen } from '../../src/renderer/features/preview/PreviewScreen';
import { useEditorStore } from '../../src/renderer/features/editor/editorStore';
import { setStageFactory } from '../../src/renderer/features/editor/stageContext';
import { measureText } from '../../src/renderer/stage/textMetrics';
import { useProjectStore } from '../../src/renderer/state/projectStore';
import { apply, evaluate, invert, viewMatrix, type DisplayList } from '../../src/shared/evaluator';
import { NEW_PROJECT_DEFAULTS, TIMEBASE, newProjectDocument, type Asset, type OpenedProject, type ProjectDocument } from '../../src/shared/schema';
import { fakeApi } from './fakeApi';

const NOW = '2026-12-13T10:00:00.000Z';
const store = () => useProjectStore.getState();
const ed = () => useEditorStore.getState();
let lists: DisplayList[];

beforeEach(() => {
  Object.defineProperty(window, 'msApi', { value: fakeApi(), configurable: true });
  store().unload();
  ed().reset(null);
  lists = [];
  setStageFactory(async () => ({
    init: vi.fn(async () => undefined),
    render: (l: DisplayList) => void lists.push(l),
    resize: vi.fn(),
    onTexture: () => () => undefined,
    onContextLost: () => () => undefined,
    onContextRestored: () => () => undefined,
    invalidate: vi.fn(),
    dispose: vi.fn(),
  }));
});

const desk: Asset = {
  id: 'desk',
  kind: 'image',
  name: 'desk.png',
  storage: 'copied',
  path: 'assets/images/desk.png',
  sizeBytes: 2048,
  sha256: 'a'.repeat(64),
  mime: 'image/png',
  image: { width: 400, height: 200, hasAlpha: true },
  origin: { kind: 'import' },
  importedAt: NOW,
};

/** A project with one object and a camera that is panned, zoomed (125 %) and turned (10°), its x keyed over 2 s. */
function project(): ProjectDocument {
  const d = newProjectDocument({ ids: { project: 'p1', scene: 's1', camera: 'c1' }, name: 'Demo', settings: NEW_PROJECT_DEFAULTS.settings, now: NOW, appVersion: '0.1.0' });
  d.entities.assets.desk = desk;
  d.entities.layers.L1 = { id: 'L1', name: 'desk', kind: 'object', assetId: 'desk', visible: true, locked: false, base: { x: 700, y: 400 }, anim: {}, blendMode: 'normal' };
  d.order.visualRoot.push('L1');
  d.entities.clips.C1 = { id: 'C1', layerId: 'L1', start: 0, duration: 10 * TIMEBASE, assetId: 'desk' };
  const cam = d.entities.layers.c1!;
  cam.base = { ...cam.base, y: 500, zoom: 1.25, rotation: 10 };
  cam.anim.x = { keys: [{ id: 'k0', t: 0, value: 800, ease: 'linear' }, { id: 'k1', t: 2 * TIMEBASE, value: 1200, ease: 'linear' }] };
  return d;
}

function load(screenEl: ReactElement) {
  const p: OpenedProject = { projectId: 'p1', displayName: 'Demo', session: 'abcdefghijklmnop', document: project(), revision: 0, availability: {} };
  store().load(p);
  return render(<MemoryRouter>{screenEl}</MemoryRouter>);
}

/** What the export window draws at a tick (`exportWindow.ts`). */
const exported = (tick: number) => evaluate(store().doc!, tick, { purpose: 'export', textMetrics: measureText, missing: new Set<string>() });
const points = (el: Element) => el.getAttribute('points')!.split(' ').map((p) => p.split(',').map(Number) as [number, number]);
const close = (a: number, b: number) => Math.abs(a - b) < 1e-6;
const viewButton = (name: 'Camera' | 'Stage') => within(screen.getByRole('group', { name: 'Canvas view' })).getByRole('button', { name });

describe('the camera view shows the exported framing (CAM-02 AC1)', () => {
  it('draws in Camera view exactly the display list the export draws, at keyed and in-between frames', async () => {
    load(<EditorScreen />);
    for (const t of [0, TIMEBASE, 2 * TIMEBASE, 3 * TIMEBASE]) {
      act(() => ed().setPlayhead(t));
      await vi.waitFor(() => expect(lists.at(-1)?.tick).toBe(t));
      expect(lists.at(-1)).toEqual(exported(t));
    }
    // The camera's movement is in the list: the view at 1 s is not the view at 0.
    expect(exported(TIMEBASE).view).not.toEqual(exported(0).view);
    expect(exported(0).size).toEqual({ width: 1920, height: 1080 });
  });

  it('in Stage view, the camera frame maps back to the corners of the exported frame', async () => {
    load(<EditorScreen />);
    fireEvent.click(viewButton('Stage'));
    for (const t of [0, TIMEBASE]) {
      act(() => ed().setPlayhead(t));
      await vi.waitFor(() => expect(lists.at(-1)?.tick).toBe(t));
      const stageView = invert(lists.at(-1)!.view)!;
      const frame = points(screen.getByTestId('camera-frame').querySelector('[data-camera-frame]')!);
      const exportView = viewMatrix(store().doc!, t);
      const { width: W, height: H } = store().doc!.settings;
      const want = [[0, 0], [W, 0], [W, H], [0, H]];
      frame.forEach(([x, y], i) => {
        const s = apply(stageView, x, y); // overlay → stage
        const out = apply(exportView, s.x, s.y); // stage → exported frame
        expect(close(out.x, want[i]![0]!) && close(out.y, want[i]![1]!), `corner ${i} at ${t}: ${out.x},${out.y}`).toBe(true);
      });
    }
    // The view mode is an editor preference that outlives the project: back to Camera for the other tests.
    fireEvent.click(viewButton('Camera'));
    expect(ed().mode).toBe('camera');
  });
});

describe('safe areas match between the editor and Preview (CAM-02 AC2)', () => {
  it('draws the same action-safe and title-safe frames in both, in frame units', async () => {
    load(<EditorScreen />);
    fireEvent.click(viewButton('Camera'));
    fireEvent.click(screen.getByRole('button', { name: 'Safe areas' }));
    const inEditor = [...document.querySelectorAll('[data-testid="stage-overlay"] [data-safe-area]')].map((el) => ({ k: el.getAttribute('data-safe-area'), corners: points(el) }));
    cleanup();
    load(<PreviewScreen />);
    fireEvent.click(screen.getByRole('button', { name: 'Safe areas' }));
    const inPreview = [...document.querySelectorAll('[data-safe-area]')].map((el) => {
      const n = (a: string) => Number(el.getAttribute(a));
      const [x, y, w, h] = [n('x'), n('y'), n('width'), n('height')];
      return { k: el.getAttribute('data-safe-area'), corners: [[x, y], [x + w, y], [x + w, y + h], [x, y + h]] };
    });
    expect(inEditor.map((s) => s.k)).toEqual(['0.93', '0.9']);
    expect(inPreview).toEqual(inEditor);
    // 93 % of 1920×1080, centred.
    const [x0, y0] = inEditor[0]!.corners[0]!;
    expect(x0).toBeCloseTo(67.2, 9);
    expect(y0).toBeCloseTo(37.8, 9);
  });
});
