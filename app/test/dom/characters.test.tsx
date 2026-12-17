// DEV-100 Character Studio (SCR-04, DD-20): create from a Library image as Static or Cut-out, rename (unique),
// duplicate and delete with Undo (CHAR-01 AC1); the cast list updates without reload (AC2); delete asks and
// names the scenes (decision 5); parts, re-parenting that refuses cycles, limits (CHAR-02); sets (CHAR-03,
// CHAR-04); readiness explains blockers and gates "Add to scene" (CHAR-06); add to scene (CHAR-07).
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { RouterProvider, createMemoryRouter } from 'react-router';
import { routes } from '../../src/renderer/router';
import { useEditorStore } from '../../src/renderer/features/editor/editorStore';
import { setStageFactory } from '../../src/renderer/features/editor/stageContext';
import { useProjectStore } from '../../src/renderer/state/projectStore';
import { useToastStore } from '../../src/renderer/state/toastStore';
import { useConfirmStore } from '../../src/renderer/state/confirmStore';
import { NEW_PROJECT_DEFAULTS, newProjectDocument, validateProject, type Asset, type OpenedProject } from '../../src/shared/schema';
import { addPart, addSwapSet, createCharacter, deleteCharacter, renameCharacter, updatePart } from '../../src/shared/commands';
import { fakeApi } from './fakeApi';
import { undoCommand } from '../../src/renderer/state/projectActions';
import { addSwapSetFrom, removePartAction, removeSwapSetAction, removeVariantAction } from '../../src/renderer/features/characters/characterActions';

const NOW = '2026-12-13T10:00:00.000Z';

function png(id: string, w = 200, h = 400): Asset {
  return {
    id,
    kind: 'image',
    name: `${id}.png`,
    storage: 'copied',
    path: `assets/images/${id}.png`,
    sizeBytes: 100,
    sha256: 'a'.repeat(64),
    mime: 'image/png',
    image: { width: w, height: h, hasAlpha: true },
    origin: { kind: 'import' },
    importedAt: NOW,
  };
}

const doc = () => useProjectStore.getState().doc!;
const store = () => useProjectStore.getState();
const toasts = () => useToastStore.getState().toasts;
const cast = () => Object.values(doc().entities.characters);
const valid = () => {
  const r = validateProject(doc());
  expect(r.ok ? [] : r.problems).toEqual([]);
};

beforeEach(() => {
  Object.defineProperty(window, 'msApi', { value: fakeApi(), configurable: true });
  store().unload();
  useEditorStore.getState().reset(null);
  useToastStore.getState().clear();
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

function load() {
  const document = newProjectDocument({ ids: { project: 'p1', scene: 's1', camera: 'c1' }, name: 'Demo', settings: NEW_PROJECT_DEFAULTS.settings, now: NOW, appVersion: '0.1.0' });
  for (const a of [png('alex'), png('arm', 40, 140), png('head', 120, 120), png('mouthRest', 60, 20), png('mouthAI', 60, 40)]) document.entities.assets[a.id] = a;
  const p: OpenedProject = { projectId: 'p1', displayName: 'Demo', session: 'abcdefghijklmnop', document, revision: 0, availability: {} };
  store().load(p);
}

function open(path = '/characters') {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(<RouterProvider router={router} />);
  return router;
}

/** "+ New", choose the type and an image, then Create. */
async function create(kind: 'Cut-out' | 'Static', image = 'alex.png') {
  fireEvent.click(screen.getByRole('button', { name: 'New' }));
  const dialog = await screen.findByRole('dialog', { name: 'New character' });
  fireEvent.click(within(dialog).getByRole('radio', { name: new RegExp(`^${kind}`) }));
  fireEvent.click(within(dialog).getByRole('button', { name: image }));
  await act(async () => fireEvent.click(within(dialog).getByRole('button', { name: 'Create character' })));
}

const castNames = () => within(screen.getByRole('list', { name: 'Cast' })).getAllByRole('button').map((b) => b.querySelector('.font-semibold')?.textContent);

describe('Character Studio records (CHAR-01)', () => {
  it('starts empty, creates a cut-out from a Library image, and lists it at once', async () => {
    load();
    const router = open();
    expect(screen.getByText('No characters yet')).toBeTruthy();
    await create('Cut-out');
    await waitFor(() => expect(router.state.location.pathname).toMatch(/^\/characters\/char-[^/]+\/overview$/));
    expect(cast()).toHaveLength(1);
    expect(cast()[0]).toMatchObject({ name: 'alex', kind: 'cutout' });
    expect(castNames()).toEqual(['alex']);
    expect(screen.getByRole('heading', { level: 1, name: 'alex' })).toBeTruthy();
    expect(screen.getAllByText('Cut-out').length).toBeGreaterThan(0);
    valid();
  });

  it('renames with a unique name, duplicates and deletes, each with Undo; the cast list follows', async () => {
    load();
    open();
    await create('Static');
    await create('Cut-out', 'head.png');
    expect(castNames()).toEqual(['alex', 'head']);
    const name = screen.getByRole('textbox', { name: 'Name' }) as HTMLInputElement;
    fireEvent.change(name, { target: { value: 'ALEX' } });
    fireEvent.blur(name);
    expect(within(screen.getByRole('main')).getByRole('alert').textContent).toMatch(/already called “ALEX”/);
    expect(name.value).toBe('head');
    fireEvent.change(name, { target: { value: 'Mia' } });
    fireEvent.blur(name);
    await waitFor(() => expect(castNames()).toEqual(['alex', 'Mia']));
    store().undo();
    await waitFor(() => expect(castNames()).toEqual(['alex', 'head']));
    store().redo();
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Duplicate' })));
    await waitFor(() => expect(castNames()).toEqual(['alex', 'Mia', 'Mia copy']));
    expect(screen.getByRole('heading', { level: 1, name: 'Mia copy' })).toBeTruthy();
    // Not in a scene: deleted at once, with Undo.
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Delete' })));
    await waitFor(() => expect(castNames()).toEqual(['alex', 'Mia']));
    const undo = toasts().find((t) => t.title === 'Deleted “Mia copy”')!;
    expect(screen.queryByRole('heading', { level: 1, name: 'Mia copy' })).toBeNull();
    act(() => undoCommand(undo.undo!));
    await waitFor(() => expect(castNames()).toEqual(['alex', 'Mia', 'Mia copy']));
    // Undo brings back the character that was shown when it was deleted (REQ-06 AC4; DEV-058).
    expect(await screen.findByRole('heading', { level: 1, name: 'Mia copy' })).toBeTruthy();
    // Redo deletes it again and goes back to the character shown when Undo ran, which still exists.
    act(() => void store().redo());
    await waitFor(() => expect(castNames()).toEqual(['alex', 'Mia']));
    expect(screen.queryByRole('heading', { level: 1, name: 'Mia copy' })).toBeNull();
    expect(screen.getByRole('heading', { level: 1, name: 'alex' })).toBeTruthy();
    valid();
  });

  it('deleting a character used in a scene asks, names the scene, and removes its layer too, as one undo step', async () => {
    load();
    open();
    await create('Cut-out');
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Add to scene' })));
    const layer = Object.values(doc().entities.layers).find((l) => l.kind === 'character')!;
    expect(layer).toBeTruthy();
    // Back to the studio (Add to scene opened the editor).
    const router = open(`/characters/${layer.characterId}/overview`);
    await act(async () => fireEvent.click(screen.getAllByRole('button', { name: 'Delete' }).at(-1)!));
    const ask = useConfirmStore.getState().current!;
    expect(ask.title).toBe('Delete “alex”?');
    expect(ask.body).toMatch(/used in Scene 1.*removes its layer/);
    await act(async () => useConfirmStore.getState().answer('delete'));
    await waitFor(() => expect(router.state.location.pathname).toBe('/characters'));
    expect(cast()).toHaveLength(0);
    expect(doc().entities.layers[layer.id]).toBeUndefined();
    store().undo();
    expect(cast()).toHaveLength(1);
    expect(doc().entities.layers[layer.id]).toBeTruthy();
    valid();
  });

  it('Static becomes Cut-out in one step, the image as its root part', async () => {
    load();
    open();
    await create('Static');
    fireEvent.click(screen.getByRole('tab', { name: 'Body parts' }));
    await act(async () => fireEvent.click(await screen.findByRole('button', { name: 'Make cut-out' })));
    const c = cast()[0]!;
    expect(c.kind).toBe('cutout');
    expect(Object.values(c.rig!.parts)).toHaveLength(1);
    store().undo();
    expect(cast()[0]!.kind).toBe('static');
  });
});

describe('parts, rigging and sets (CHAR-02, CHAR-03, CHAR-04)', () => {
  async function withParts() {
    load();
    const router = open();
    await create('Cut-out');
    const id = cast()[0]!.id;
    await act(async () => router.navigate(`/characters/${id}/parts`));
    fireEvent.click(screen.getByRole('button', { name: 'Add parts…' }));
    const dialog = await screen.findByRole('dialog', { name: /Add parts to/ });
    fireEvent.click(within(dialog).getByRole('button', { name: 'arm.png' }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'head.png' }));
    await act(async () => fireEvent.click(within(dialog).getByRole('button', { name: 'Add parts (2)' })));
    return { router, id };
  }

  it('adds parts from Library images, hanging from the chosen parent, in one undo step', async () => {
    const { id } = await withParts();
    const rig = doc().entities.characters[id]!.rig!;
    expect(Object.values(rig.parts).map((p) => p.name)).toEqual(['Body', 'arm', 'head']);
    const body = rig.drawOrder[0]!;
    expect(rig.parts[rig.drawOrder[1]!]!.parentId).toBe(body);
    expect(within(screen.getByRole('list', { name: 'Body parts' })).getAllByRole('listitem')).toHaveLength(3);
    store().undo();
    expect(Object.keys(doc().entities.characters[id]!.rig!.parts)).toHaveLength(1);
    valid();
  });

  it('re-parents with undo and refuses a cycle with its reason; limits and pivots are edited', async () => {
    const { router, id } = await withParts();
    await act(async () => router.navigate(`/characters/${id}/rigging`));
    const tree = screen.getByRole('list', { name: 'Parts' });
    fireEvent.click(within(tree).getByRole('button', { name: 'Body' }));
    const rig = () => doc().entities.characters[id]!.rig!;
    const arm = rig().drawOrder[1]!;
    fireEvent.change(screen.getByRole('combobox', { name: 'Parent' }), { target: { value: arm } });
    expect(toasts().at(-1)).toMatchObject({ title: 'Parent not changed', detail: 'A part cannot hang from one of its own children.' });
    expect(rig().parts[rig().drawOrder[0]!]!.parentId).toBeUndefined();
    fireEvent.click(within(tree).getByRole('button', { name: 'head' }));
    fireEvent.change(screen.getByRole('combobox', { name: 'Parent' }), { target: { value: arm } });
    expect(rig().parts[rig().drawOrder[2]!]!.parentId).toBe(arm);
    store().undo();
    expect(rig().parts[rig().drawOrder[2]!]!.parentId).toBe(rig().drawOrder[0]);
    fireEvent.click(screen.getByRole('checkbox', { name: 'Limit how far it turns' }));
    expect(rig().parts[rig().drawOrder[2]!]!.rotationLimits).toEqual({ min: -90, max: 90 });
    const max = screen.getByRole('spinbutton', { name: 'Max' });
    fireEvent.change(max, { target: { value: '120' } });
    fireEvent.blur(max);
    expect(rig().parts[rig().drawOrder[2]!]!.rotationLimits).toEqual({ min: -90, max: 120 });
    const px = screen.getAllByRole('spinbutton', { name: 'X' })[0]!;
    fireEvent.change(px, { target: { value: '10' } });
    fireEvent.blur(px);
    expect(rig().parts[rig().drawOrder[2]!]!.pivot.x).toBe(10);
    valid();
  });

  it('removing a part, a swap image or a swap set shows an Undo that restores it exactly; Rigging selects the part again (REQ-06 AC4)', async () => {
    const { router, id } = await withParts();
    const rig = () => doc().entities.characters[id]!.rig!;
    const lastUndo = () => toasts().at(-1)!.undo!;
    // A part, with the Rigging selection.
    await act(async () => router.navigate(`/characters/${id}/rigging`));
    const parts = () => within(screen.getByRole('list', { name: 'Parts' }));
    const arm = Object.values(rig().parts).find((p) => p.name === 'arm')!.id;
    fireEvent.click(parts().getByRole('button', { name: /arm/ }));
    let before = JSON.stringify(doc());
    act(() => removePartAction(id, arm));
    expect(rig().parts[arm]).toBeUndefined();
    expect(toasts().at(-1)?.title).toBe('Removed “arm”');
    fireEvent.click(parts().getByRole('button', { name: /head/ }));
    act(() => undoCommand(lastUndo()));
    expect(doc()).toEqual(JSON.parse(before));
    expect(parts().getByRole('button', { name: /arm/ }).getAttribute('aria-current')).toBe('true');
    // A swap image, then the whole set.
    const head = Object.values(rig().parts).find((p) => p.name === 'head')!.id;
    const assets = doc().entities.assets;
    let setId: string | null = null;
    act(() => void (setId = addSwapSetFrom(id, 'mouth', [assets.mouthRest!, assets.mouthAI!], { parentId: head })));
    const variant = rig().swapSets[setId!]!.variants[1]!;
    before = JSON.stringify(doc());
    act(() => removeVariantAction(id, setId!, variant.id));
    expect(rig().swapSets[setId!]!.variants).toHaveLength(1);
    act(() => undoCommand(lastUndo()));
    expect(doc()).toEqual(JSON.parse(before));
    act(() => removeSwapSetAction(id, setId!));
    expect(rig().swapSets[setId!]).toBeUndefined();
    act(() => undoCommand(lastUndo()));
    expect(doc()).toEqual(JSON.parse(before));
    valid();
  });

  it('creates a mouth set tagged in the design’s order, adds a shape and sets the default', async () => {
    const { router, id } = await withParts();
    await act(async () => router.navigate(`/characters/${id}/expressions`));
    const mouths = screen.getByRole('region', { name: 'Mouth shapes' });
    fireEvent.click(within(mouths).getByRole('button', { name: 'New mouth set…' }));
    const dialog = await screen.findByRole('dialog', { name: 'New mouth shapes set' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'mouthRest.png' }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'mouthAI.png' }));
    await act(async () => fireEvent.click(within(dialog).getByRole('button', { name: 'Create set (2)' })));
    const set = Object.values(doc().entities.characters[id]!.rig!.swapSets)[0]!;
    expect(set).toMatchObject({ slot: 'mouth', name: 'Mouth shapes' });
    expect(set.variants.map((v) => [v.name, v.mouthShape])).toEqual([
      ['Rest', 'rest'],
      ['AI', 'AI'],
    ]);
    const part = Object.values(doc().entities.characters[id]!.rig!.parts).find((p) => p.swapSetId === set.id)!;
    expect(doc().entities.characters[id]!.rig!.parts[part.parentId!]!.name).toBe('head');
    fireEvent.click(within(screen.getByRole('list', { name: 'Mouth shapes' })).getByRole('button', { name: /^Make .* the default$/ }));
    expect(Object.values(doc().entities.characters[id]!.rig!.swapSets)[0]!.defaultVariantId).toBe(set.variants[1]!.id);
    valid();
  });
});

describe('readiness and add to scene (CHAR-06, CHAR-07)', () => {
  it('a cut-out with no parts is blocked; the checklist and Add to scene explain why', async () => {
    load();
    const router = open();
    await create('Cut-out');
    const id = cast()[0]!.id;
    await act(async () => router.navigate(`/characters/${id}/parts`));
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Remove Body' })));
    await act(async () => router.navigate(`/characters/${id}/overview`));
    expect(screen.getByRole('status', { name: 'Readiness' }).textContent).toMatch(/Not ready yet.*Add at least one part/);
    const add = screen.getByRole('button', { name: /Add to scene/ });
    expect(add.getAttribute('aria-disabled')).toBe('true');
    expect(within(screen.getByRole('list', { name: 'Readiness checklist' })).getAllByRole('listitem')[0]!.getAttribute('data-state')).toBe('blocked');
    expect(castNames()).toEqual(['alex']);
    expect(screen.getAllByText('1 step left').length).toBeGreaterThan(0);
  });

  it('Add to scene adds one character layer and a clip over the scene at the playhead, as one undo step', async () => {
    load();
    const router = open();
    await create('Cut-out');
    const before = Object.keys(doc().entities.layers).length;
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Add to scene' })));
    await waitFor(() => expect(router.state.location.pathname).toBe('/editor'));
    const layers = Object.values(doc().entities.layers).filter((l) => l.kind === 'character');
    expect(layers).toHaveLength(1);
    expect(Object.keys(doc().entities.layers)).toHaveLength(before + 1);
    const clip = Object.values(doc().entities.clips).find((c) => c.layerId === layers[0]!.id)!;
    expect(clip).toMatchObject({ start: 0, duration: doc().entities.scenes.s1!.duration });
    expect(useEditorStore.getState().selection).toEqual([layers[0]!.id]);
    expect(store().past.at(-1)!.label).toBe('Add “alex” to Scene 1');
    store().undo();
    expect(Object.values(doc().entities.layers).filter((l) => l.kind === 'character')).toHaveLength(0);
    valid();
  });
});

describe('the cast in the editor and the scene at the playhead (CHAR-01 AC2, CHAR-07)', () => {
  it('the editor’s Characters panel follows create, rename and delete without a reload', async () => {
    load();
    const router = open();
    await create('Cut-out');
    const id = cast()[0]!.id;
    await act(async () => router.navigate('/editor'));
    fireEvent.click(screen.getByRole('button', { name: 'Characters' }));
    const names = () => within(screen.getByRole('list', { name: 'Characters' })).getAllByRole('listitem').map((li) => li.querySelector('.font-semibold')!.textContent);
    expect(names()).toEqual(['alex']);
    act(() => void store().apply('Rename', renameCharacter(id, 'Mia')));
    expect(names()).toEqual(['Mia']);
    act(() => void store().apply('New', createCharacter({ id: 'kim', name: 'Kim', kind: 'static', asset: doc().entities.assets.head!, speakerColor: '#36CFC0', rootPartId: 'x' })));
    expect(names()).toEqual(['Kim', 'Mia']);
    act(() => void store().apply('Delete', deleteCharacter('kim')));
    expect(names()).toEqual(['Mia']);
  });

  it('adds to the scene under the playhead: with the playhead in Scene 2 the clip covers Scene 2', async () => {
    load();
    const d = doc();
    store().apply('Scene 2', (draft) => {
      draft.entities.scenes.s2 = { id: 's2', title: 'Scene 2', duration: d.entities.scenes.s1!.duration / 2 };
      draft.order.scenes.push('s2');
    });
    const router = open();
    await create('Cut-out');
    useEditorStore.getState().reset('p1');
    useEditorStore.getState().setPlayhead(d.entities.scenes.s1!.duration + 100);
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Add to scene' })));
    await waitFor(() => expect(router.state.location.pathname).toBe('/editor'));
    const layer = Object.values(doc().entities.layers).find((l) => l.kind === 'character')!;
    const clip = Object.values(doc().entities.clips).find((c) => c.layerId === layer.id)!;
    expect(clip).toMatchObject({ start: d.entities.scenes.s1!.duration, duration: d.entities.scenes.s1!.duration / 2 });
    expect(store().past.at(-1)!.label).toBe('Add “alex” to Scene 2');
    valid();
  });
});

describe('character layers in the editor (CHAR-02, CHAR-03, CHAR-07)', () => {
  /** Alex: a body with an arm (limits −90..120) and a two-shape mouth, already in Scene 1. */
  async function inEditor() {
    load();
    const router = open();
    await create('Cut-out');
    const id = cast()[0]!.id;
    const body = doc().entities.characters[id]!.rig!.drawOrder[0]!;
    store().apply('Arm', addPart(id, { id: 'arm', name: 'Arm', asset: doc().entities.assets.arm!, parentId: body }));
    store().apply('Limits', updatePart(id, 'arm', { rotationLimits: { min: -90, max: 120 } }));
    store().apply('Mouth', addSwapSet(id, { set: { id: 'mouth', slot: 'mouth', name: 'Mouth shapes' }, variants: [{ id: 'rest', name: 'Rest', assetId: 'mouthRest', mouthShape: 'rest' }, { id: 'ai', name: 'AI', assetId: 'mouthAI', mouthShape: 'AI' }], part: { id: 'mouthPart', name: 'Mouth', parentId: body } }, doc().entities.assets));
    await act(async () => router.navigate('/editor'));
    fireEvent.click(screen.getByRole('button', { name: 'Characters' }));
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Add alex to the scene' })));
    const layer = Object.values(doc().entities.layers).find((l) => l.kind === 'character')!;
    expect(useEditorStore.getState().selection).toEqual([layer.id]);
    return { id, layer: layer.id };
  }

  it('edits a part at the playhead as keys, clamping rotation to its limits with a message (AC3)', async () => {
    const { layer } = await inEditor();
    const inspector = screen.getByRole('complementary', { name: 'Inspector' });
    fireEvent.change(within(inspector).getByRole('combobox', { name: 'Part' }), { target: { value: 'arm' } });
    expect(useEditorStore.getState().part).toBe('arm');
    const rot = within(inspector).getByLabelText('Part rotation') as HTMLInputElement;
    fireEvent.change(rot, { target: { value: '200' } });
    fireEvent.blur(rot);
    expect(doc().entities.layers[layer]!.anim['part.arm.rotation']!.keys).toMatchObject([{ t: 0, value: 120 }]);
    expect(within(inspector).getByText('“Arm” turns only from -90° to 120°.')).toBeTruthy();
    expect(rot.value).toBe('120');
    // The key button removes it again; the part returns to rest.
    fireEvent.click(within(inspector).getByRole('button', { name: 'Remove part rotation keyframe at the playhead' }));
    expect(doc().entities.layers[layer]!.anim['part.arm.rotation']).toBeUndefined();
    valid();
  });

  it('sets the mouth at the playhead as a hold key, shown on a labelled timeline row (CHAR-03 AC1)', async () => {
    const { layer } = await inEditor();
    const inspector = screen.getByRole('complementary', { name: 'Inspector' });
    fireEvent.change(within(inspector).getByRole('combobox', { name: /Mouth · Mouth shapes/ }), { target: { value: 'ai' } });
    expect(doc().entities.layers[layer]!.anim['swap.mouth']!.keys).toMatchObject([{ t: 0, value: 'ai', ease: 'hold' }]);
    const row = document.querySelector('[data-subtrack="swap.mouth"]')!;
    expect(row.textContent).toContain('Mouth shapes');
    expect(within(row as HTMLElement).getByRole('button', { name: /Mouth shapes keyframe of “alex” at 00:00:00:00: AI/ })).toBeTruthy();
    // The ease menu ignores swap keys: with only a swap key here, there is nothing to ease.
    expect(within(inspector).queryByRole('combobox', { name: /Ease/ })).toBeNull();
    valid();
  });
});
