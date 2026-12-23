// DEV-212 (CHAR-12) on screen: the inspector's Gestures (what is offered, one undo step, the messages) and the
// Expressions tab's "Make from the drawing". jsdom has no canvas, so drawing and reading images are replaced; the
// real ones run in e2e/gestures.e2e.test.ts.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, RouterProvider, createMemoryRouter } from 'react-router';
import { routes } from '../../src/renderer/router';
import { EditorScreen } from '../../src/renderer/features/editor/EditorScreen';
import { useEditorStore } from '../../src/renderer/features/editor/editorStore';
import { setStageFactory } from '../../src/renderer/features/editor/stageContext';
import { mouthImages } from '../../src/renderer/features/characters/mouthImage';
import { ProjectRuntime } from '../../src/renderer/shell/ProjectRuntime';
import { undoCommand, undoProject } from '../../src/renderer/state/projectActions';
import { useProjectStore } from '../../src/renderer/state/projectStore';
import { useToastStore } from '../../src/renderer/state/toastStore';
import { addPart, createCharacter, mouthSets } from '../../src/shared/commands';
import { CUT_OUT_ENGINE, NEW_PROJECT_DEFAULTS, TIMEBASE, newProjectDocument, validateProject, type Asset, type OpenedProject, type ProjectDocument } from '../../src/shared/schema';
import { PART_IMAGES, addCharacterLayer, cutoutCharacter, type PartImageName } from '../support/rig';
import { fakeApi } from './fakeApi';

const NOW = '2026-12-23T12:00:00.000Z';
const store = () => useProjectStore.getState();
const toasts = () => useToastStore.getState().toasts;
const real = { ...mouthImages };
const image = (id: string, width: number, height: number, origin: Asset['origin'] = { kind: 'import' }): Asset => ({ id, kind: 'image', name: `${id}.png`, storage: 'copied', path: `assets/images/${id}.png`, sizeBytes: 100, sha256: 'a'.repeat(64), mime: 'image/png', image: { width, height, hasAlpha: false }, origin, importedAt: NOW });
const base = () => newProjectDocument({ ids: { project: 'p1', scene: 's1', camera: 'c1' }, name: 'Demo', settings: NEW_PROJECT_DEFAULTS.settings, now: NOW, appVersion: '0.1.0' });
const load = (document: ProjectDocument) => store().load({ projectId: 'p1', displayName: 'Demo', session: 'abcdefghijklmnop', document, revision: 0, availability: {} } satisfies OpenedProject);

beforeEach(() => {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  Object.defineProperty(window, 'msApi', { value: fakeApi(), configurable: true });
  store().unload();
  useEditorStore.getState().reset(null);
  useToastStore.getState().clear();
  setStageFactory(async () => ({ init: vi.fn(async () => undefined), render: vi.fn(), resize: vi.fn(), onTexture: () => () => undefined, onContextLost: () => () => undefined, onContextRestored: () => () => undefined, invalidate: vi.fn(), dispose: vi.fn() }));
});
afterEach(() => {
  cleanup();
  Object.assign(mouthImages, real);
  vi.restoreAllMocks();
});

// ---------- gestures ----------

const ARM = 'part.alex_arm.rotation';
function editor({ mouth = true, locked = false } = {}) {
  const doc = base();
  const assets = {} as Record<PartImageName, string>;
  for (const [name, size] of Object.entries(PART_IMAGES)) {
    assets[name as PartImageName] = name;
    doc.entities.assets[name] = image(name, size.w, size.h);
  }
  const c = cutoutCharacter('alex', 'Alex', assets);
  if (!mouth) delete c.rig!.parts.alex_mouth!.swapSetId;
  addCharacterLayer(doc, c, { x: 600, y: 540 });
  doc.entities.layers.L_alex!.locked = locked;
  load(doc);
  render(
    <MemoryRouter>
      <ProjectRuntime />
      <EditorScreen />
    </MemoryRouter>,
  );
  act(() => {
    useEditorStore.getState().select(['L_alex']);
    useEditorStore.getState().setPlayhead(TIMEBASE);
  });
  return within(screen.getByRole('region', { name: 'Gestures' }));
}
const anim = () => store().doc!.entities.layers.L_alex!.anim;
const add = async (g: ReturnType<typeof editor>) => {
  fireEvent.click(g.getByRole('button', { name: 'Add at playhead' }));
  await waitFor(() => expect(toasts().length).toBeGreaterThan(0));
};

describe('Gestures in the inspector', () => {
  it('suggests the arm, adds a wave at the playhead as one step, and says what a limit held back', async () => {
    const g = editor();
    expect((g.getByRole('combobox', { name: 'Arm' }) as HTMLSelectElement).value).toBe('alex_arm');
    await add(g);
    expect(anim()[ARM]!.keys[0]!.t).toBe(TIMEBASE);
    expect(anim()[ARM]!.keys.length).toBeGreaterThan(4);
    // The fixture's arm turns -90° to 120°, and a wave of one piece reaches further.
    expect(toasts().at(-1)).toMatchObject({ tone: 'warning', title: 'Wave added to Alex', detail: 'The rotation limits of “arm” held it back.' });
    expect(validateProject(store().doc!)).toMatchObject({ ok: true });
    act(() => undoCommand(toasts().at(-1)!.undo!));
    expect(anim()).toEqual({});
  });

  it('uses the forearm and the choices, and points', async () => {
    const g = editor();
    fireEvent.change(g.getByRole('combobox', { name: 'Forearm' }), { target: { value: 'alex_hand' } });
    fireEvent.click(g.getByRole('button', { name: 'Point' }));
    expect(g.queryByRole('slider', { name: 'Repeats' })).toBeNull();
    await add(g);
    expect(Object.keys(anim()).sort()).toEqual([ARM, 'part.alex_hand.rotation']);
    expect(toasts().at(-1)!.title).toBe('Point added to Alex');
    act(() => undoProject());
    expect(anim()).toEqual({});
  });

  it('talks for the length chosen, ending shut', async () => {
    const g = editor();
    fireEvent.click(g.getByRole('button', { name: 'Talk' }));
    expect(g.queryByRole('combobox', { name: 'Arm' })).toBeNull();
    fireEvent.change(g.getByRole('slider', { name: 'Length' }), { target: { value: '1' } });
    await add(g);
    const keys = anim()['swap.alex_mouths']!.keys;
    expect([keys[0]!.value, keys.at(-1)!.value, keys.at(-1)!.t]).toEqual(['alex_AI', 'alex_rest', 2 * TIMEBASE]);
  });

  it('says why Talk is not there without a mouth set', () => {
    const talk = editor({ mouth: false }).getByRole('button', { name: 'Talk' });
    expect(talk.getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(talk);
    expect(talk.getAttribute('aria-pressed')).toBe('false');
  });

  it('adds nothing on a locked layer', () => {
    const g = editor({ locked: true });
    fireEvent.click(g.getByRole('button', { name: 'Add at playhead' }));
    expect(anim()).toEqual({});
  });
});

// ---------- the mouth set ----------

type Saved = { ok: true; value: { asset: Asset } } | { ok: false; error: { code: string; message: string } };
let saveImage: ReturnType<typeof vi.fn<(r: { label: string; png: string }) => Promise<Saved>>>;
const kim = () => store().doc!.entities.characters.kim!;

async function expressions({ mouth = true, lips = { width: 180, height: 310 } } = {}) {
  const doc = base();
  doc.entities.assets.body = image('body', 180, 310);
  doc.entities.assets.lips = image('lips', lips.width, lips.height);
  load(doc);
  store().apply('New character', createCharacter({ id: 'kim', rootPartId: 'root', name: 'Kim', kind: 'cutout', speakerColor: '#9DB8FF', asset: doc.entities.assets.body! }));
  if (mouth) store().apply('Add part', addPart('kim', { id: 'm', name: 'Mouth', asset: doc.entities.assets.lips!, parentId: 'root' }));
  mouthImages.png = vi.fn(() => 'cG5n');
  saveImage = vi.fn(async (): Promise<Saved> => ({ ok: true, value: { asset: image('made', 180, 310, { kind: 'generated', engine: CUT_OUT_ENGINE }) } }));
  const api = fakeApi();
  Object.assign(api.assets, { saveImage });
  Object.defineProperty(window, 'msApi', { value: api, configurable: true });
  render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: ['/characters/kim/expressions'] })} />);
  fireEvent.click(await screen.findByRole('button', { name: 'Make from the drawing…' }));
  return within(screen.getByRole('dialog', { name: 'Make a mouth set from the drawing' }));
}
const type = (d: Awaited<ReturnType<typeof expressions>>, name: string, value: string) => {
  const field = d.getByRole('spinbutton', { name });
  fireEvent.change(field, { target: { value } });
  fireEvent.blur(field);
};
const create = (d: Awaited<ReturnType<typeof expressions>>) => fireEvent.click(d.getByRole('button', { name: 'Create mouth set' }));

describe('Make from the drawing', () => {
  it('makes the mouth part a rest and an open shape as one step', async () => {
    const d = await expressions();
    expect((d.getByRole('combobox', { name: 'Mouth part' }) as HTMLSelectElement).value).toBe('m');
    type(d, 'Width', '30');
    create(d);
    await waitFor(() => expect(mouthSets(kim())).toHaveLength(1));
    expect(vi.mocked(mouthImages.png).mock.calls[0]!.slice(0, 2)).toEqual([{ width: 180, height: 310, hasAlpha: false }, expect.objectContaining({ width: 30 })]);
    expect(store().doc!.entities.assets.made).toBeDefined();
    expect(validateProject(store().doc!)).toMatchObject({ ok: true });
    expect(screen.queryByRole('button', { name: 'Make from the drawing…' })).toBeNull();
    act(() => undoProject());
    expect(mouthSets(kim())).toHaveLength(0);
    expect(store().doc!.entities.assets.made).toBeUndefined();
  });

  it('keeps the shape inside the image and moves it with the arrow keys', async () => {
    const d = await expressions();
    // The fixture image has no clear pixels, so the shape starts as wide as the picture.
    type(d, 'Width', '30');
    type(d, 'X', '9999');
    const width = Number((d.getByRole('spinbutton', { name: 'Width' }) as HTMLInputElement).value);
    const x = d.getByRole('spinbutton', { name: 'X' }) as HTMLInputElement;
    expect(Number(x.value)).toBe(180 - width);
    fireEvent.keyDown(d.getByRole('button', { name: /^Open shape/ }), { key: 'ArrowLeft', shiftKey: true });
    expect(Number(x.value)).toBe(180 - width - 10);
  });

  it('keeps a number as it is typed until the field is left', async () => {
    const d = await expressions();
    const width = d.getByRole('spinbutton', { name: 'Width' }) as HTMLInputElement;
    fireEvent.change(width, { target: { value: '1' } });
    expect(width.value).toBe('1');
    fireEvent.change(width, { target: { value: '15' } });
    fireEvent.blur(width);
    expect(width.value).toBe('15');
  });

  it('starts with a shape inside a small mouth image', async () => {
    const d = await expressions({ lips: { width: 60, height: 20 } });
    const value = (name: string) => Number((d.getByRole('spinbutton', { name }) as HTMLInputElement).value);
    expect([value('X'), value('Y'), value('Width'), value('Height')]).toEqual([0, 0, 60, 20]);
  });

  it('cannot be cancelled while the image is being saved', async () => {
    const d = await expressions();
    let finish!: (r: Saved) => void;
    saveImage.mockImplementationOnce(() => new Promise<Saved>((r) => (finish = r)));
    create(d);
    fireEvent.click(d.getByRole('button', { name: 'Cancel' }));
    expect(screen.getByRole('dialog', { name: 'Make a mouth set from the drawing' })).toBeDefined();
    await act(async () => finish({ ok: true, value: { asset: image('made', 180, 310) } }));
    await waitFor(() => expect(mouthSets(kim())).toHaveLength(1));
  });

  it('shows why an image could not be saved, and changes nothing', async () => {
    const d = await expressions();
    saveImage.mockResolvedValueOnce({ ok: false, error: { code: 'E_IO', message: 'The disk is full.' } });
    const before = store().doc;
    create(d);
    expect(await d.findByRole('alert')).toHaveProperty('textContent', 'The disk is full.');
    expect(store().doc).toBe(before);
  });

  it('refuses when the character changed while the image was saved', async () => {
    const d = await expressions();
    saveImage.mockImplementationOnce(async () => {
      store().apply('Add part', addPart('kim', { id: 'hat', name: 'Hat', asset: store().doc!.entities.assets.lips!, parentId: 'root' }));
      return { ok: true, value: { asset: image('made', 180, 310) } };
    });
    create(d);
    expect(await d.findByRole('alert')).toHaveProperty('textContent', 'The character changed while the image was saved. Try again.');
    expect(mouthSets(kim())).toHaveLength(0);
  });

  it('says to cut the mouth first when there is no part for it', async () => {
    const d = await expressions({ mouth: false });
    expect(d.getByText(/First cut the mouth/)).toBeDefined();
    expect(d.getByRole('button', { name: 'Create mouth set' }).getAttribute('aria-disabled')).toBe('true');
  });
});
