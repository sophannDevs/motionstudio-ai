// Text layers and motion presets in the editor and the Library (DEV-082: ANIM-04 AC1 and AC2, ANIM-05, SYS-06
// AC1), with a fake stage renderer (jsdom has no WebGL; pixels are checked in e2e/text.e2e.test.ts).
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { EditorScreen } from '../../src/renderer/features/editor/EditorScreen';
import { LibraryScreen } from '../../src/renderer/features/library/LibraryScreen';
import { previewFrames } from '../../src/renderer/features/library/MotionLibrary';
import { MOTION_PRESETS } from '../../src/shared/commands';
import { useEditorStore } from '../../src/renderer/features/editor/editorStore';
import { setStageFactory } from '../../src/renderer/features/editor/stageContext';
import { useProjectStore } from '../../src/renderer/state/projectStore';
import { useToastStore } from '../../src/renderer/state/toastStore';
import type { DisplayList } from '../../src/shared/evaluator';
import { NEW_PROJECT_DEFAULTS, newProjectDocument, secondsToTicks, validateProject, type Asset, type OpenedProject } from '../../src/shared/schema';
import { frameToTick } from '../../src/shared/time';
import { fakeApi } from './fakeApi';
import { undoCommand } from '../../src/renderer/state/projectActions';

const NOW = '2026-12-15T10:00:00.000Z';
const rendered: DisplayList[] = [];

function asset(id: string): Asset {
  return {
    id,
    kind: 'image',
    name: `${id}.png`,
    storage: 'copied',
    path: `assets/images/${id}.png`,
    sizeBytes: 2048,
    sha256: 'a'.repeat(64),
    mime: 'image/png',
    image: { width: 400, height: 200, hasAlpha: true },
    origin: { kind: 'import' },
    importedAt: NOW,
  };
}

function load() {
  const document = newProjectDocument({ ids: { project: 'p1', scene: 's1', camera: 'c1' }, name: 'Demo', settings: NEW_PROJECT_DEFAULTS.settings, now: NOW, appVersion: '0.1.0' });
  document.entities.assets.desk = asset('desk');
  const p: OpenedProject = { projectId: 'p1', displayName: 'Demo', session: 'abcdefghijklmnop', document, revision: 0, availability: {} };
  useProjectStore.getState().load(p);
  useEditorStore.getState().reset('p1');
}

const doc = () => useProjectStore.getState().doc!;
const lastLabel = () => useProjectStore.getState().past.at(-1)!.label;
const valid = () => {
  const r = validateProject(doc());
  expect(r.ok ? [] : r.problems).toEqual([]);
};
const textLayer = () => Object.values(doc().entities.layers).find((l) => l.kind === 'text')!;
const showEditor = () =>
  render(
    <MemoryRouter>
      <EditorScreen />
    </MemoryRouter>,
  );

beforeEach(() => {
  Object.defineProperty(window, 'msApi', { value: fakeApi(), configurable: true });
  useProjectStore.getState().unload();
  useEditorStore.getState().reset(null);
  useToastStore.getState().clear();
  rendered.length = 0;
  setStageFactory(async () => ({
    init: vi.fn(async () => undefined),
    render: (l) => rendered.push(l),
    resize: vi.fn(),
    onTexture: () => () => undefined,
    onContextLost: () => () => undefined,
    onContextRestored: () => () => undefined,
    invalidate: vi.fn(),
    dispose: vi.fn(),
  }));
});

async function addText(name: string) {
  load();
  showEditor();
  fireEvent.click(screen.getByRole('button', { name: 'Text' }));
  fireEvent.click(within(screen.getByRole('list', { name: 'Text styles' })).getByRole('button', { name }));
  await screen.findByRole('textbox', { name: 'Text' });
}

describe('text layers in the editor (ANIM-05, SYS-06 AC1)', () => {
  it('the Text panel adds a Khmer title that the stage draws, selected and named after its words', async () => {
    await addText('Add khmer title text');
    const l = textLayer();
    expect(l.text).toMatchObject({ value: 'ចំណងជើង', fontFamily: 'Noto Sans Khmer' });
    expect(l.name).toBe('ចំណងជើង');
    expect(useEditorStore.getState().selection).toEqual([l.id]);
    expect(lastLabel()).toMatch(/^Add text to /);
    await waitFor(() => expect(rendered.at(-1)?.items.find((i) => i.layerId === l.id)?.content.kind).toBe('text'));
    valid();
  });

  it('the inspector sets the words, font, size, colour and alignment, each as one named step', async () => {
    await addText('Add title text');
    const area = screen.getByRole('textbox', { name: 'Text' });
    fireEvent.change(area, { target: { value: '안녕하세요' } });
    fireEvent.blur(area);
    expect(textLayer().text!.value).toBe('안녕하세요');
    expect(lastLabel()).toBe('Edit text of “Title”');
    expect(textLayer().name).toBe('안녕하세요');
    // Hangul in Inter: the inspector offers the bundled Korean font.
    fireEvent.click(screen.getByRole('button', { name: 'Use Noto Sans KR' }));
    expect(textLayer().text!.fontFamily).toBe('Noto Sans KR');
    expect(screen.queryByRole('button', { name: /^Use / })).toBeNull();
    fireEvent.change(screen.getByLabelText('Font'), { target: { value: 'Inter' } });
    expect(lastLabel()).toBe('Set font of “안녕하세요” to Inter');

    const size = screen.getByLabelText('Size');
    fireEvent.change(size, { target: { value: '2000' } });
    fireEvent.keyDown(size, { key: 'Enter' });
    expect(screen.getByText('Size is limited to 1–1000 px.')).toBeTruthy();
    expect(textLayer().text!.fontSize).toBe(1000);

    const hex = screen.getByLabelText('Colour hex value');
    fireEvent.change(hex, { target: { value: 'ff8800' } });
    fireEvent.keyDown(hex, { key: 'Enter' });
    expect(textLayer().text!.color).toBe('#FF8800');
    fireEvent.change(screen.getByLabelText('Colour hex value'), { target: { value: 'orange' } });
    fireEvent.keyDown(screen.getByLabelText('Colour hex value'), { key: 'Enter' });
    expect(screen.getByText('Colour is a hex value such as #FFFFFF.')).toBeTruthy();
    expect(textLayer().text!.color).toBe('#FF8800');

    fireEvent.click(screen.getByRole('button', { name: 'Align left' }));
    expect(textLayer().text!.align).toBe('left');
    expect(screen.getByRole('button', { name: 'Align left' }).getAttribute('aria-pressed')).toBe('true');
    valid();
  });

  it('refuses empty text with a message and puts the words back', async () => {
    await addText('Add title text');
    const area = screen.getByRole('textbox', { name: 'Text' }) as HTMLTextAreaElement;
    const steps = useProjectStore.getState().past.length;
    fireEvent.change(area, { target: { value: '   ' } });
    fireEvent.blur(area);
    expect(screen.getByText('Text cannot be empty.')).toBeTruthy();
    expect(area.value).toBe('Title');
    expect(useProjectStore.getState().past.length).toBe(steps);
  });

  it('a locked text layer cannot be edited', async () => {
    await addText('Add title text');
    act(() => useProjectStore.getState().apply('Lock', (d) => void (d.entities.layers[textLayer().id]!.locked = true)));
    expect((screen.getByRole('textbox', { name: 'Text' }) as HTMLTextAreaElement).readOnly).toBe(true);
    expect((screen.getByLabelText('Font') as HTMLSelectElement).disabled).toBe(true);
    // Still focusable, with the reason; a click does nothing.
    const bounce = screen.getByRole('button', { name: 'Apply Bounce at the playhead' });
    expect(bounce.getAttribute('aria-disabled')).toBe('true');
    expect(bounce.getAttribute('title')).toBe('Locked. Unlock the layer to apply a preset.');
    const steps = useProjectStore.getState().past.length;
    fireEvent.click(bounce);
    expect(useProjectStore.getState().past.length).toBe(steps);
  });
});

describe('motion presets in the editor (ANIM-04 AC1)', () => {
  async function addDesk() {
    load();
    showEditor();
    fireEvent.click(screen.getByRole('button', { name: 'Objects' }));
    fireEvent.click(screen.getByRole('button', { name: 'Add desk.png as an object' }));
    await screen.findByRole('treeitem', { name: /desk/ });
  }

  it('a preset button bakes editable keys at the playhead as one step named after the preset, and Undo removes them', async () => {
    await addDesk();
    act(() => useEditorStore.getState().setPlayhead(secondsToTicks(1)));
    const before = JSON.stringify(doc());
    const button = screen.getByRole('button', { name: 'Apply Slide in at the playhead' });
    expect(button.getAttribute('title')).toBe('Apply Slide in at the playhead. Adds keys from the playhead for 0.6 s, replacing keys of X position and opacity in that range.');
    fireEvent.click(button);
    const desk = Object.values(doc().entities.layers).find((l) => l.kind === 'object')!;
    expect(lastLabel()).toBe('Apply Slide in to “desk”');
    // 60 % of 0.6 s after 1 s is frame 40.8, snapped to 41.
    expect(desk.anim.x!.keys.map((k) => k.t)).toEqual([secondsToTicks(1), frameToTick(41, 30), secondsToTicks(1.6)]);
    expect(desk.anim.opacity!.keys.map((k) => k.value)).toEqual([0, 1, 1]);
    valid();
    // The toast says what happened and offers Undo, which removes every key in one step.
    expect(useToastStore.getState().toasts.at(-1)).toMatchObject({ tone: 'success', title: 'Applied Slide in to “desk”', undo: expect.any(Number) });
    act(() => undoCommand(useToastStore.getState().toasts.at(-1)!.undo!));
    expect(JSON.stringify(doc())).toBe(before);
  });

  it('the camera has no presets; the Motion library link is there for layers', async () => {
    await addDesk();
    expect(screen.getByRole('button', { name: 'Motion library' })).toBeTruthy();
    act(() => useEditorStore.getState().select(['c1']));
    expect(screen.queryByRole('button', { name: /^Apply .* at the playhead$/ })).toBeNull();
  });
});

describe('Library Motion tab (ANIM-04 AC1 and AC2)', () => {
  const showLibrary = () =>
    render(
      <MemoryRouter initialEntries={['/library?tab=motion']}>
        <LibraryScreen />
      </MemoryRouter>,
    );

  it('lists the twelve presets, and Apply needs a layer selected in the editor', () => {
    load();
    showLibrary();
    const motionTab = screen.getByRole('tab', { name: /Motion Library/ });
    expect(motionTab.getAttribute('aria-selected')).toBe('true');
    expect(screen.getByRole('tabpanel').getAttribute('aria-labelledby')).toBe(motionTab.id);
    // ← moves to the Asset Library tab and back with →; selection follows focus.
    fireEvent.keyDown(motionTab, { key: 'ArrowLeft' });
    expect(screen.getByRole('tab', { name: /Asset Library/ }).getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(screen.getByRole('tab', { name: /Asset Library/ }));
    fireEvent.keyDown(screen.getByRole('tab', { name: /Asset Library/ }), { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { name: /Motion Library/ }).getAttribute('aria-selected')).toBe('true');
    const list = screen.getByRole('list', { name: 'Motions' });
    expect(within(list).getAllByRole('button').map((b) => b.textContent)).toEqual([
      expect.stringContaining('Slide in'),
      expect.stringContaining('Fade out'),
      expect.stringContaining('Bounce'),
      expect.stringContaining('Fade in'),
      expect.stringContaining('Pop in'),
      expect.stringContaining('Spin'),
      expect.stringContaining('Pulse'),
      expect.stringContaining('Shake'),
      expect.stringContaining('Float'),
      expect.stringContaining('Wave'),
      expect.stringContaining('Slide out'),
      expect.stringContaining('Pop out'),
    ]);
    fireEvent.click(within(list).getByRole('button', { name: /Fade out/ }));
    const details = screen.getByRole('complementary', { name: 'Motion details' });
    expect(within(details).getByText('Select a layer in the editor first.', { selector: 'p' })).toBeTruthy();
    fireEvent.click(within(details).getByRole('button', { name: 'Apply in editor to selected layer' }));
    expect(useProjectStore.getState().past).toHaveLength(0);
    // Loops are a setting of looping presets only.
    expect(within(details).queryByText('Loops')).toBeNull();
  });

  it('speed, loops and direction change the baked keys (Bounce, 3 loops, down, 2×)', () => {
    load();
    act(() => {
      useProjectStore.getState().apply('Add', (d) => {
        d.entities.layers.L = { id: 'L', name: 'Desk', kind: 'object', visible: true, locked: false, assetId: 'desk', base: { x: 960, y: 540 }, anim: {}, blendMode: 'normal' };
        d.entities.clips.C = { id: 'C', layerId: 'L', start: 0, duration: d.entities.scenes.s1!.duration };
        d.order.visualRoot.splice(1, 0, 'L');
      });
      useEditorStore.getState().select(['L']);
    });
    showLibrary();
    fireEvent.click(within(screen.getByRole('list', { name: 'Motions' })).getByRole('button', { name: /Bounce/ }));
    const details = screen.getByRole('complementary', { name: 'Motion details' });
    expect(within(details).getByText('Applies to “Desk” in the editor.')).toBeTruthy();
    fireEvent.change(within(details).getByRole('slider', { name: /Speed/ }), { target: { value: '2' } });
    fireEvent.change(within(details).getByRole('slider', { name: /Loops/ }), { target: { value: '3' } });
    fireEvent.click(within(details).getByRole('button', { name: 'Down' }));
    // 3 × 1.4 s / 2 = 2.1 s, said before Apply (ANIMATION_ENGINE §8, step 4).
    expect(within(details).getByText('Adds keys from the playhead for 2.1 s, replacing keys of Y position in that range.')).toBeTruthy();
    fireEvent.click(within(details).getByRole('button', { name: 'Apply in editor to selected layer' }));
    expect(lastLabel()).toBe('Apply Bounce to “Desk”');
    const y = doc().entities.layers.L!.anim.y!.keys;
    // Down: 30 % of the 200 px height below, at 40 % of each 0.7 s cycle.
    expect(y.map((k) => k.value)).toEqual([540, 600, 540, 600, 540, 600, 540]);
    expect(y.at(-1)!.t).toBe(secondsToTicks(2.1));
    valid();
  });

  describe('the six presets of DD-29 (ANIM-10)', () => {
    const addLayer = () =>
      act(() => {
        useProjectStore.getState().apply('Add', (d) => {
          d.entities.layers.L = { id: 'L', name: 'Desk', kind: 'object', visible: true, locked: false, assetId: 'desk', base: { x: 960, y: 540 }, anim: {}, blendMode: 'normal' };
          d.entities.clips.C = { id: 'C', layerId: 'L', start: 0, duration: d.entities.scenes.s1!.duration };
          d.order.visualRoot.splice(1, 0, 'L');
        });
        useEditorStore.getState().select(['L']);
      });
    const list = () => screen.getByRole('list', { name: 'Motions' });
    const nav = () => screen.getByRole('navigation', { name: 'Motion categories' });

    it('the Emphasis filter lists Spin, Pulse, Shake, Float and Wave, the Exit filter its three, and the counts add up', () => {
      load();
      showLibrary();
      const counts = Object.fromEntries(within(nav()).getAllByRole('button').map((b) => [b.textContent!.replace(/\d+$/, ''), b.textContent!.match(/\d+$/)![0]]));
      expect(counts).toEqual({ 'All motions': '12', Entrance: '3', Exit: '3', Emphasis: '5', 'Custom motion': '1' });
      fireEvent.click(within(nav()).getByRole('button', { name: /Emphasis/ }));
      expect(within(list()).getAllByRole('button').map((b) => b.textContent)).toEqual([
        expect.stringContaining('Spin'),
        expect.stringContaining('Pulse'),
        expect.stringContaining('Shake'),
        expect.stringContaining('Float'),
        expect.stringContaining('Wave'),
      ]);
      fireEvent.click(within(nav()).getByRole('button', { name: /^Exit/ }));
      expect(within(list()).getAllByRole('button').map((b) => b.textContent)).toEqual([expect.stringContaining('Fade out'), expect.stringContaining('Slide out'), expect.stringContaining('Pop out')]);
    });

    it('the settings follow the preset: no direction for Fade in, turns for Spin, a preview note for Shake', () => {
      load();
      showLibrary();
      const details = () => screen.getByRole('complementary', { name: 'Motion details' });
      fireEvent.click(within(list()).getByRole('button', { name: /Fade in/ }));
      expect(within(details()).queryByRole('group', { name: /^Direction of/ })).toBeNull();
      expect(within(details()).queryByText('Loops')).toBeNull();
      fireEvent.click(within(list()).getByRole('button', { name: /Spin/ }));
      const turn = within(details()).getByRole('group', { name: 'Direction of turn' });
      expect(within(turn).getAllByRole('button').map((b) => b.textContent)).toEqual(['Clockwise', 'Counter-clockwise']);
      expect(within(turn).getByRole('button', { name: 'Clockwise' }).getAttribute('aria-pressed')).toBe('true');
      expect(within(details()).getByText(/^Adds keys from the playhead for 1 s, replacing keys of rotation/)).toBeTruthy();
      expect(within(details()).queryByText('The preview shows the movement larger than it will be.')).toBeNull();
      for (const name of [/Pulse/, /Pop in/]) {
        fireEvent.click(within(list()).getByRole('button', { name }));
        expect(within(details()).queryByRole('group', { name: /^Direction of/ })).toBeNull();
      }
      fireEvent.click(within(list()).getByRole('button', { name: /Shake/ }));
      expect(within(details()).getByRole('group', { name: 'Direction of travel' })).toBeTruthy();
      expect(within(details()).getByRole('button', { name: 'Right' }).getAttribute('aria-pressed')).toBe('true');
      fireEvent.click(within(list()).getByRole('button', { name: /Float/ }));
      expect(within(details()).getByRole('button', { name: 'Up' }).getAttribute('aria-pressed')).toBe('true');
      expect(within(details()).getByText('The preview shows the movement larger than it will be.')).toBeTruthy();
    });

    it('Spin from the Library turns the other way and keeps turning over two loops', () => {
      load();
      addLayer();
      showLibrary();
      fireEvent.click(within(list()).getByRole('button', { name: /Spin/ }));
      const details = screen.getByRole('complementary', { name: 'Motion details' });
      fireEvent.click(within(details).getByRole('button', { name: 'Counter-clockwise' }));
      fireEvent.change(within(details).getByRole('slider', { name: /Loops/ }), { target: { value: '2' } });
      fireEvent.click(within(details).getByRole('button', { name: 'Apply in editor to selected layer' }));
      expect(lastLabel()).toBe('Apply Spin to “Desk”');
      expect(doc().entities.layers.L!.anim.rotation!.keys.map((k) => k.value)).toEqual([0, -360, -720]);
      valid();
    });

    it('the preview is drawn from the preset’s key table: Spin turns the way it is set, Shake and Float are drawn larger', () => {
      const spin = MOTION_PRESETS.find((p) => p.id === 'spin')!;
      const frames = previewFrames(spin, { speed: 1, loops: 1, direction: 'left' });
      expect(frames.map((f) => f.offset)).toEqual(spin.keys.map((k) => k.u));
      expect(frames.map((f) => f.transform)).toEqual(['translate(0%, 0%) scale(1) rotate(0deg)', 'translate(0%, 0%) scale(1) rotate(-360deg)']);
      const shake = MOTION_PRESETS.find((p) => p.id === 'shake')!;
      expect(previewFrames(shake, { speed: 1, loops: 1, direction: 'right' })[1]!.transform).toBe('translate(12%, 0%) scale(1) rotate(0deg)');
      const wave = MOTION_PRESETS.find((p) => p.id === 'wave')!;
      expect(previewFrames(wave, { speed: 1, loops: 1, direction: 'left' }).map((f) => f.transform)).toEqual(
        [0, -12, 0, 12, 0].map((r) => `translate(0%, 0%) scale(1) rotate(${r}deg)`),
      );
      const pop = MOTION_PRESETS.find((p) => p.id === 'pop-in')!;
      expect(previewFrames(pop, { speed: 1, loops: 1, direction: 'right' }).map((f) => [f.opacity, f.transform])).toEqual([
        [0, 'translate(0%, 0%) scale(0.6) rotate(0deg)'],
        [1, 'translate(0%, 0%) scale(1.08) rotate(0deg)'],
        [1, 'translate(0%, 0%) scale(1) rotate(0deg)'],
      ]);
    });

    it('the Inspector shows twelve preset buttons, each with its review text', async () => {
      load();
      showEditor();
      fireEvent.click(screen.getByRole('button', { name: 'Objects' }));
      fireEvent.click(screen.getByRole('button', { name: 'Add desk.png as an object' }));
      await screen.findByRole('treeitem', { name: /desk/ });
      const names = screen.getAllByRole('button', { name: /^Apply .* at the playhead$/ }).map((b) => b.getAttribute('aria-label'));
      expect(names).toEqual(['Slide in', 'Fade out', 'Bounce', 'Fade in', 'Pop in', 'Spin', 'Pulse', 'Shake', 'Float', 'Wave', 'Slide out', 'Pop out'].map((n) => `Apply ${n} at the playhead`));
      expect(screen.getByRole('button', { name: 'Apply Pop in at the playhead' }).getAttribute('title')).toBe('Apply Pop in at the playhead. Adds keys from the playhead for 0.5 s, replacing keys of opacity and scale in that range.');
      fireEvent.click(screen.getByRole('button', { name: 'Apply Pulse at the playhead' }));
      expect(lastLabel()).toMatch(/^Apply Pulse to “desk”$/);
      valid();
    });
  });
});
