// DEV-185 (CHAR-09) in the editor: Copy pose and Paste pose in the Character section of the Inspector, the same two
// items in the Edit menu, the toasts that say what happened, and one undo step per paste.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { EditorScreen } from '../../src/renderer/features/editor/EditorScreen';
import { ProjectRuntime } from '../../src/renderer/shell/ProjectRuntime';
import { useEditorStore } from '../../src/renderer/features/editor/editorStore';
import { setStageFactory } from '../../src/renderer/features/editor/stageContext';
import { shortcuts } from '../../src/renderer/shortcuts';
import { useProjectStore } from '../../src/renderer/state/projectStore';
import { useToastStore } from '../../src/renderer/state/toastStore';
import { undo } from '../../src/renderer/state/projectActions';
import { NEW_PROJECT_DEFAULTS, TIMEBASE, newProjectDocument, validateProject, type OpenedProject, type ProjectDocument } from '../../src/shared/schema';
import { PART_IMAGES, addCharacterLayer, cutoutCharacter, type PartImageName } from '../support/rig';
import { fakeApi } from './fakeApi';

const NOW = '2026-12-20T12:00:00.000Z';
const SEC = TIMEBASE;
const store = () => useProjectStore.getState();
const ed = () => useEditorStore.getState();
const toasts = () => useToastStore.getState().toasts;

/** L_alex has the arm raised to 45° at 1 s; L_alex2 is a twin; L_mia is another character; O is a plain image layer. */
function document1(): ProjectDocument {
  const doc = newProjectDocument({ ids: { project: 'p1', scene: 's1', camera: 'c1' }, name: 'Demo', settings: NEW_PROJECT_DEFAULTS.settings, now: NOW, appVersion: '0.1.0' });
  const assets = {} as Record<PartImageName, string>;
  for (const [name, img] of Object.entries(PART_IMAGES)) {
    const id = `img_${name}`;
    assets[name as PartImageName] = id;
    doc.entities.assets[id] = {
      id,
      kind: 'image',
      name: `${name}.png`,
      storage: 'copied',
      path: `assets/images/${name}.png`,
      sizeBytes: 100,
      sha256: 'a'.repeat(64),
      mime: 'image/png',
      image: { width: img.w, height: img.h, hasAlpha: false },
      origin: { kind: 'import' },
      importedAt: NOW,
    };
  }
  doc.entities.assets.ob = { ...doc.entities.assets.img_torso!, id: 'ob', name: 'ob.png', path: 'assets/images/ob.png' };
  doc.entities.layers.O = { id: 'O', name: 'O', kind: 'object', assetId: 'ob', visible: true, locked: false, base: { x: 100, y: 100 }, anim: {}, blendMode: 'normal' };
  doc.order.visualRoot.push('O');
  doc.entities.clips.CO = { id: 'CO', layerId: 'O', start: 0, duration: 10 * SEC };
  addCharacterLayer(doc, cutoutCharacter('alex', 'Alex', assets), { x: 600, y: 540 }, {
    'part.alex_arm.rotation': { keys: [{ id: 'r1', t: SEC, value: 45, ease: 'linear' }] },
  });
  addCharacterLayer(doc, cutoutCharacter('mia', 'Mia', assets), { x: 1300, y: 540 });
  const twin = structuredClone(doc.entities.layers.L_alex!);
  twin.id = 'L_alex2';
  twin.name = 'Alex 2';
  twin.anim = {};
  doc.entities.layers.L_alex2 = twin;
  doc.order.visualRoot.push('L_alex2');
  doc.entities.clips.C_alex2 = { id: 'C_alex2', layerId: 'L_alex2', start: 0, duration: 10 * SEC };
  return doc;
}

beforeEach(() => {
  Object.defineProperty(window, 'msApi', { value: fakeApi(), configurable: true });
  store().unload();
  ed().reset(null);
  useToastStore.getState().clear();
  shortcuts.setOverrides({});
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

function setup(doc: ProjectDocument = document1(), select = ['L_alex'], at = SEC) {
  const p: OpenedProject = { projectId: 'p1', displayName: 'Demo', session: 'abcdefghijklmnop', document: doc, revision: 0, availability: {} };
  store().load(p);
  render(
    <MemoryRouter>
      <ProjectRuntime />
      <EditorScreen />
    </MemoryRouter>,
  );
  act(() => {
    ed().select(select);
    ed().setPlayhead(at);
  });
}
const copyBtn = () => screen.getByRole('button', { name: 'Copy pose at the playhead' });
const pasteBtn = () => screen.getByRole('button', { name: 'Paste pose at the playhead' });
const keysOf = (layer: string, prop: string) => store().doc!.entities.layers[layer]!.anim[prop]?.keys ?? [];
const valid = () => {
  const r = validateProject(store().doc!);
  expect(r.ok ? [] : r.problems).toEqual([]);
};

describe('the pose buttons (CHAR-09)', () => {
  it('Paste is disabled with its reason until a pose is copied, and copying says what it took', () => {
    setup();
    expect(pasteBtn().getAttribute('aria-disabled')).toBe('true');
    expect(within(screen.getByTestId('pose-tools')).getByText('Copy a pose first.')).toBeTruthy();
    fireEvent.click(copyBtn());
    expect(ed().pose?.layerName).toBe('Alex');
    expect(toasts().at(-1)!.title).toBe('Pose copied from “Alex”');
    expect(toasts().at(-1)!.detail).toMatch(/^5 parts at the playhead/);
    expect(screen.getByTestId('pose-tools').textContent).toContain('from “Alex”');
    expect(pasteBtn().getAttribute('aria-disabled')).not.toBe('true');
  });

  it('pasting onto the twin writes keys at the playhead as one undo step, then undo removes them', () => {
    setup();
    fireEvent.click(copyBtn());
    act(() => {
      ed().select(['L_alex2']);
      ed().setPlayhead(2 * SEC);
    });
    fireEvent.click(pasteBtn());
    const arm = keysOf('L_alex2', 'part.alex_arm.rotation');
    expect(arm).toHaveLength(1);
    expect(arm[0]!.t).toBe(2 * SEC);
    expect(arm[0]!.value).toBe(45);
    expect(store().past.at(-1)!.label).toBe('Paste pose onto “Alex 2”');
    expect(toasts().at(-1)!.title).toBe('Paste pose onto “Alex 2”');
    expect(toasts().at(-1)!.tone).toBe('success');
    valid();
    act(() => void undo());
    expect(keysOf('L_alex2', 'part.alex_arm.rotation')).toHaveLength(0);
  });

  it('a character of another rig is refused with a warning and nothing changes', () => {
    setup();
    fireEvent.click(copyBtn());
    act(() => ed().select(['L_mia']));
    const before = store().doc;
    fireEvent.click(pasteBtn());
    expect(store().doc).toBe(before);
    expect(toasts().at(-1)!.tone).toBe('warning');
    expect(toasts().at(-1)!.detail).toMatch(/No part of the pose matches/);
  });

  it('a locked layer shows the lock reason on Paste and refuses', () => {
    setup();
    fireEvent.click(copyBtn());
    act(() => {
      store().apply('Lock', (d) => {
        d.entities.layers.L_alex2!.locked = true;
      });
      ed().select(['L_alex2']);
    });
    expect(within(screen.getByTestId('pose-tools')).getByText('Locked. Unlock the layer to edit its keys.')).toBeTruthy();
    const before = store().doc;
    fireEvent.click(pasteBtn());
    expect(store().doc).toBe(before);
  });
});

describe('the Edit menu (CHAR-09)', () => {
  it('offers Copy pose for one rig layer, and Paste pose once a pose is copied', async () => {
    setup();
    fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
    let menu = await screen.findByRole('menu');
    expect(within(menu).queryByRole('menuitem', { name: 'Paste pose' })).toBeNull();
    fireEvent.click(within(menu).getByRole('menuitem', { name: 'Copy pose' }));
    expect(ed().pose).not.toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
    menu = await screen.findByRole('menu');
    expect(within(menu).getByRole('menuitem', { name: 'Paste pose' })).toBeTruthy();
  });

  it('does not offer Copy pose for a layer with no rig', async () => {
    setup(document1(), ['O']);
    fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
    const menu = await screen.findByRole('menu');
    expect(within(menu).queryByRole('menuitem', { name: 'Copy pose' })).toBeNull();
  });
});

describe('what the paste toast reports and what is kept (CHAR-09)', () => {
  it('reports parts, keys, held limits and skipped parts', () => {
    setup();
    act(() => {
      ed().setPose({
        layerName: 'Alex',
        parts: [
          { partId: 'alex_arm', name: 'arm', values: { x: 150, y: 10, rotation: 300, scaleX: 1, scaleY: 1 } },
          { partId: 'ghost', name: 'ghost', values: { x: 1, y: 1, rotation: 1, scaleX: 1, scaleY: 1 } },
        ],
      });
      ed().select(['L_alex2']);
    });
    fireEvent.click(pasteBtn());
    expect(toasts().at(-1)!.detail).toBe('1 part, 1 keys; 1 value held at a limit; 1 part not in this rig, skipped.');
  });

  it('the copied pose is not in the document, and reset clears it', () => {
    setup();
    fireEvent.click(copyBtn());
    expect(JSON.stringify(store().doc)).not.toContain('layerName');
    act(() => ed().reset(null));
    expect(ed().pose).toBeNull();
  });
});

