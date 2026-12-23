// DEV-211 the Cut out tab (DD-33; CHAR-10, CHAR-11): its states, cutting by pointer and by keyboard, the tool's own
// Undo (keys and header buttons), the leave guard, Apply and its failures, and that a pose saves nothing. jsdom has no
// canvas, so image reading and writing are replaced; the real ones run in e2e/cutOut.e2e.test.ts.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { RouterProvider, createMemoryRouter } from 'react-router';
import { routes } from '../../src/renderer/router';
import { useEditorStore } from '../../src/renderer/features/editor/editorStore';
import { cutImages, type OpenedImage } from '../../src/renderer/features/characters/cutout/cutImages';
import { moveEdge } from '../../src/renderer/features/characters/cutout/CutCanvas';
import { undoCommand } from '../../src/renderer/state/projectActions';
import { useProjectStore } from '../../src/renderer/state/projectStore';
import { useToastStore } from '../../src/renderer/state/toastStore';
import { CUT_OUT_ENGINE, NEW_PROJECT_DEFAULTS, newProjectDocument, validateProject, type Asset, type OpenedProject } from '../../src/shared/schema';
import { addPart, createCharacter, renameCharacter } from '../../src/shared/commands';
import { armTurn, isArmName, visibleRect, type Pixels, type Rect } from '../../src/shared/character';
import { fakeApi } from './fakeApi';

const NOW = '2026-12-13T10:00:00.000Z';
const W = 60;
const H = 80;
const store = () => useProjectStore.getState();
const kim = () => store().doc!.entities.characters.kim!;
const real = { ...cutImages };

const asset = (id: string, width = W, height = H, origin: Asset['origin'] = { kind: 'import' }): Asset => ({
  id, kind: 'image', name: `${id}.png`, storage: 'copied', path: `assets/images/${id}.png`, sizeBytes: 100, sha256: 'a'.repeat(64), mime: 'image/png', image: { width, height, hasAlpha: true }, origin, importedAt: NOW,
});
/** An opaque figure from (5, 5) to (55, 75) on a clear ground. */
function drawing(): Pixels {
  const data = new Uint32Array(W * H);
  for (let y = 5; y < 75; y++) for (let x = 5; x < 55; x++) data[y * W + x] = (0xff000000 | (y << 8) | x) >>> 0;
  return { width: W, height: H, data };
}
const opened = (p: Pixels): OpenedImage => ({
  width: p.width,
  height: p.height,
  autoFrame: () => visibleRect(p),
  read: (r: Rect, width, height) => {
    const data = new Uint32Array(width * height);
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) data[y * width + x] = p.data[(y + r.y) * p.width + x + r.x]!;
    return { width, height, data };
  },
});

/** The pixels behind each image: imported ones, and the ones the tab saved. */
let files: Map<string, Pixels>;
let encoded: Pixels[];
type Saved = { ok: true; value: { asset: Asset } } | { ok: false; error: { code: string; message: string } };
let saveImage: ReturnType<typeof vi.fn<(r: { label: string; png: string }) => Promise<Saved>>>;

beforeEach(() => {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  files = new Map([['alex', drawing()]]);
  encoded = [];
  let n = 0;
  saveImage = vi.fn(async ({ label, png }): Promise<Saved> => {
    const p = encoded[Number(png)]!;
    const a = { ...asset(`made${n++}`, p.width, p.height, { kind: 'generated', engine: CUT_OUT_ENGINE }), name: `${label}.png` };
    files.set(a.id, p);
    return { ok: true, value: { asset: a } };
  });
  cutImages.open = vi.fn(async (url: string) => {
    const p = files.get(url.split('/').at(-1)!);
    if (!p) throw new Error('The image could not be opened.');
    return opened(p);
  });
  cutImages.encode = vi.fn(async (p: Pixels) => String(encoded.push({ ...p, data: p.data.slice() }) - 1));
  const api = fakeApi();
  Object.assign(api.assets, { saveImage });
  Object.defineProperty(window, 'msApi', { value: api, configurable: true });
  store().unload();
  useEditorStore.getState().reset(null);
  useToastStore.getState().clear();
});
afterEach(() => {
  cleanup();
  Object.assign(cutImages, real);
  vi.restoreAllMocks();
});

const addHat = () => void store().apply('Add part', addPart('kim', { id: 'hat', name: 'Hat', asset: store().doc!.entities.assets.hat! }));

async function open({ separate = false, missing = false, tab = 'cutout' } = {}) {
  const document = newProjectDocument({ ids: { project: 'p1', scene: 's1', camera: 'c1' }, name: 'Demo', settings: NEW_PROJECT_DEFAULTS.settings, now: NOW, appVersion: '0.1.0' });
  for (const a of [asset('alex'), asset('hat', 20, 20)]) document.entities.assets[a.id] = a;
  const p: OpenedProject = { projectId: 'p1', displayName: 'Demo', session: 'abcdefghijklmnop', document, revision: 0, availability: missing ? { alex: 'missing' } : {} };
  store().load(p);
  store().apply('New character', createCharacter({ id: 'kim', rootPartId: 'body', name: 'Kim', kind: 'cutout', speakerColor: '#9DB8FF', asset: document.entities.assets.alex! }));
  if (separate) addHat();
  const router = createMemoryRouter(routes, { initialEntries: [`/characters/kim/${tab}`] });
  render(<RouterProvider router={router} />);
  if (!separate && !missing && tab === 'cutout') await screen.findByRole('heading', { name: 'Frame' });
  return router;
}
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const step = (name: string) => fireEvent.click(within(screen.getByRole('list', { name: 'Steps' })).getByRole('button', { name: new RegExp(name) }));
const stage = () => screen.getByTestId('cut-stage');
const partNames = () => within(screen.getByRole('list', { name: 'Parts' })).getAllByRole('button').filter((b) => !b.getAttribute('aria-label')).map((b) => b.textContent);
const status = () => screen.getByTestId('cut-status').textContent;
/** Draws around a box of the drawing. Without a layout, one pixel on the screen is one pixel of the drawing. */
function lasso(x: number, y: number, w: number, h: number) {
  const el = stage();
  const at = (cx: number, cy: number) => ({ clientX: cx, clientY: cy, button: 0, pointerId: 1 });
  fireEvent.pointerDown(el, at(x, y));
  for (const [cx, cy] of [[x + w, y], [x + w, y + h], [x, y + h]] as const) fireEvent.pointerMove(el, at(cx, cy));
  fireEvent.pointerUp(el, at(x, y + h));
}
/** A text field with suggestions, so its role is combobox. */
const nameField = () => screen.getByRole('combobox', { name: 'Part name' }) as HTMLInputElement;
const nameIt =(name: string) => {
  const field = nameField();
  fireEvent.change(field, { target: { value: name } });
  fireEvent.keyDown(field, { key: 'Enter' });
};
const listed = (p: Pixels) => [...p.data];

describe('what the tab shows', () => {
  it('a character of separate images, a missing image and an unreadable one each say what to do', async () => {
    await open({ separate: true });
    expect(await screen.findByText(/built from separate images, so there is no single drawing to cut/)).toBeTruthy();
    expect(button('New character from an image')).toBeTruthy();
    cleanup();
    store().unload();
    await open({ missing: true });
    expect(await screen.findByText(/“alex.png” cannot be found/)).toBeTruthy();
    expect(button('Open the Library')).toBeTruthy();
    cleanup();
    store().unload();
    files.clear();
    await open({ tab: 'overview' });
    fireEvent.click(screen.getByRole('tab', { name: 'Cut out' }));
    expect(await screen.findByText('The drawing could not be opened')).toBeTruthy();
    files.set('alex', drawing());
    fireEvent.click(button('Try again'));
    expect(await screen.findByRole('heading', { name: 'Frame' })).toBeTruthy();
  });

  it('frames the figure by itself, and the edges move by keyboard inside the picture', async () => {
    await open();
    const value = (n: string) => (screen.getByRole('spinbutton', { name: n }) as HTMLInputElement).value;
    expect(['X', 'Y', 'W', 'H'].map(value)).toEqual(['5', '5', '50', '70']);
    fireEvent.keyDown(button(/^Left edge/), { key: 'ArrowLeft' });
    expect(['X', 'W'].map(value)).toEqual(['4', '51']);
    fireEvent.keyDown(button(/^Left edge/), { key: 'ArrowLeft', shiftKey: true });
    expect(['X', 'W'].map(value)).toEqual(['0', '55']);
    expect(moveEdge({ x: 0, y: 0, width: 60, height: 80 }, 'bottom', -500, { width: 60, height: 80 })).toEqual({ x: 0, y: 0, width: 60, height: 16 });
    expect(moveEdge({ x: 10, y: 10, width: 20, height: 20 }, 'right', 500, { width: 60, height: 80 })).toEqual({ x: 10, y: 10, width: 50, height: 20 });
  });
});

describe('cutting (CHAR-10)', () => {
  it('cuts with the lasso, names the part, and goes on from the part it came from', async () => {
    await open();
    step('Cut');
    expect(partNames()).toEqual(['Body']);
    lasso(0, 0, 20, 30);
    expect(partNames()).toEqual(['Part 1', 'Body']);
    expect(document.activeElement).toBe(nameField());
    nameIt('Left arm');
    expect(partNames()).toEqual(['Left arm', 'Body']);
    expect(document.activeElement).toBe(stage());
    expect(nameField().value).toBe('Body');
    // Nothing of Body is there any more.
    lasso(0, 0, 10, 10);
    expect(partNames()).toHaveLength(2);
    expect(useToastStore.getState().toasts.some((t) => t.title === 'Nothing was cut')).toBe(true);
    expect(store().past).toHaveLength(1); // only "New character": the project is untouched
  });

  it('cuts with the keyboard alone, and the letters pick tools except while typing', async () => {
    await open();
    step('Cut');
    fireEvent.keyDown(window, { key: 'p', code: 'KeyP' });
    expect(button('Polygon').getAttribute('aria-pressed')).toBe('true');
    const press = (key: string, times = 1, shiftKey = false) => { for (let i = 0; i < times; i++) fireEvent.keyDown(stage(), { key, shiftKey }); };
    // From the middle (25, 35) to a triangle in the top left.
    press('Enter');
    press('ArrowLeft', 2, true);
    press('Enter');
    press('ArrowUp', 3, true);
    press('Enter');
    fireEvent.click(button('Finish outline'));
    expect(partNames()).toEqual(['Part 1', 'Body']);
    const field = nameField();
    fireEvent.keyDown(field, { key: 'e', code: 'KeyE' });
    expect(button('Erase').getAttribute('aria-pressed')).toBe('false');
    fireEvent.keyDown(window, { key: 'e', code: 'KeyE', metaKey: true });
    expect(button('Erase').getAttribute('aria-pressed')).toBe('false');
    fireEvent.keyDown(window, { key: 'e', code: 'KeyE' });
    expect(button('Erase').getAttribute('aria-pressed')).toBe('true');
    fireEvent.keyDown(window, { key: ']', code: 'BracketRight' });
    expect((screen.getByRole('slider', { name: 'Size' }) as HTMLInputElement).value).toBe('28');
  });

  it('Undo and Redo act on the tool, from the keys and the header, and never on older project steps (AC3)', async () => {
    await open();
    expect(button('Undo').getAttribute('aria-disabled')).toBe('true'); // "New character" is not offered here
    step('Cut');
    lasso(0, 0, 20, 30);
    nameIt('Left arm');
    fireEvent.click(button(/^Undo /));
    expect(partNames()).toEqual(['Part 1', 'Body']);
    fireEvent.keyDown(window, { key: 'z', code: 'KeyZ', ctrlKey: true });
    expect(partNames()).toEqual(['Body']);
    fireEvent.keyDown(window, { key: 'z', code: 'KeyZ', ctrlKey: true });
    expect(store().past).toHaveLength(1);
    expect(kim()).toBeTruthy();
    fireEvent.click(button(/^Redo /));
    fireEvent.click(button(/^Redo /));
    expect(partNames()).toEqual(['Left arm', 'Body']);
  });

  it('leaving with unapplied work asks, also from "+ New" (AC6)', async () => {
    const router = await open();
    step('Cut');
    lasso(0, 0, 20, 30);
    fireEvent.click(button('New'));
    const dialog = await screen.findByRole('dialog', { name: 'Leave Cut out?' });
    fireEvent.click(within(dialog).getAllByRole('button')[0]!);
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Leave Cut out?' })).toBeNull());
    expect(screen.queryByRole('dialog', { name: 'New character' })).toBeNull();
    fireEvent.click(screen.getByRole('tab', { name: 'Overview' }));
    await screen.findByRole('dialog', { name: 'Leave Cut out?' });
    expect(router.state.location.pathname).toBe('/characters/kim/cutout');
  });

  it('framing is locked once there are cuts; framing again asks and starts them over', async () => {
    await open();
    step('Cut');
    lasso(0, 0, 20, 30);
    step('Frame');
    expect(screen.queryByRole('spinbutton', { name: 'X' })).toBeNull();
    fireEvent.click(button('Frame again…'));
    fireEvent.click(within(await screen.findByRole('dialog', { name: 'Frame again?' })).getByRole('button', { name: 'Start over' }));
    expect(await screen.findByRole('spinbutton', { name: 'X' })).toBeTruthy();
    step('Cut');
    expect(partNames()).toEqual(['Body']);
  });
});

describe('Apply', () => {
  it('saves the drawing and the parts one at a time, as one project undo step that can be undone here (AC3)', async () => {
    await open();
    let running = 0;
    let most = 0;
    const save = saveImage.getMockImplementation()!;
    saveImage.mockImplementation(async (r) => {
      most = Math.max(most, ++running);
      await new Promise((ok) => setTimeout(ok, 1));
      running--;
      return save(r);
    });
    step('Cut');
    lasso(0, 0, 20, 30);
    nameIt('Left arm');
    fireEvent.click(button('Apply'));
    await waitFor(() => expect(store().past).toHaveLength(2));
    expect(most).toBe(1);
    expect(saveImage).toHaveBeenCalledTimes(3);
    expect(validateProject(store().doc!).ok).toBe(true);
    const parts = Object.values(kim().rig!.parts);
    expect(parts.map((p) => [p.name, p.parentId])).toEqual([['Body', undefined], ['Left arm', 'body']]);
    // At rest the parts together are the framed drawing, pixel for pixel.
    const [source, body, arm] = [kim().imageAssetId!, ...parts.map((p) => p.assetId!)].map((id) => files.get(id)!) as [Pixels, Pixels, Pixels];
    expect([source.width, source.height]).toEqual([50, 70]);
    expect(listed(body).map((v, i) => v || arm.data[i]!)).toEqual(listed(source));
    // The tab reads the saved files back, and can go on.
    expect(await screen.findByText('No changes to apply.')).toBeTruthy();
    expect(partNames()).toEqual(['Left arm', 'Body']);
    fireEvent.click(button(/^Undo Cut out/));
    await screen.findByRole('heading', { name: 'Frame' });
    expect(kim().imageAssetId).toBe('alex');
    fireEvent.click(button(/^Redo Cut out/));
    await waitFor(() => expect(partNames()).toEqual(['Left arm', 'Body']));
  });

  it('a failed save changes nothing and keeps the work; trying again works', async () => {
    await open();
    step('Cut');
    lasso(0, 0, 20, 30);
    saveImage.mockResolvedValueOnce({ ok: false, error: { code: 'E_NO_SPACE', message: 'The disk is full.' } });
    fireEvent.click(button('Apply'));
    expect((await within(screen.getByRole('main')).findByRole('alert')).textContent).toMatch(/^Not applied:.*Your work is still here\.$/);
    expect(store().past).toHaveLength(1);
    expect(partNames()).toEqual(['Part 1', 'Body']);
    await waitFor(() => expect(button('Apply').getAttribute('aria-disabled')).not.toBe('true'));
    fireEvent.click(button('Apply'));
    await waitFor(() => expect(store().past).toHaveLength(2));
  });

  it('an empty part blocks Apply and is named; a change from outside is not written over', async () => {
    await open();
    step('Cut');
    lasso(0, 0, 60, 80); // all of Body
    expect(status()).toBe('Body is empty. Restore or paint into it, or remove it.');
    fireEvent.click(button('Apply'));
    expect(saveImage).not.toHaveBeenCalled();
    fireEvent.click(button(/^Undo /));
    lasso(0, 0, 20, 30);
    act(() => void store().apply('Rename', renameCharacter('kim', 'Mia')));
    expect(status()).toMatch(/^Not applied/); // a new name does not matter to the cuts
    act(addHat);
    expect(within(screen.getByRole('main')).getByRole('alert').textContent).toMatch(/changed outside Cut out/);
    fireEvent.click(button('Apply'));
    expect(saveImage).not.toHaveBeenCalled();
  });
});

describe('work that must not be lost or misplaced (review of DEV-211)', () => {
  const withCut = async () => {
    await open();
    step('Cut');
    lasso(0, 0, 20, 30);
    nameIt('Left arm');
  };
  const applied = async () => {
    fireEvent.click(button('Apply'));
    await waitFor(() => expect(store().past).toHaveLength(2));
    await screen.findByText('No changes to apply.');
  };

  it('Save As keeps the cuts, and they can be applied to the copy', async () => {
    await withCut();
    act(() => store().load({ projectId: 'p2', displayName: 'Copy', session: 'ponmlkjihgfedcba', document: JSON.parse(JSON.stringify(store().doc)), revision: 0, availability: {} }));
    expect(partNames()).toEqual(['Left arm', 'Body']);
    expect(screen.queryByText(/changed outside/)).toBeNull();
    fireEvent.click(button('Apply'));
    await waitFor(() => expect(Object.values(kim().rig!.parts)).toHaveLength(2));
  });

  it('Save As keeps cuts made after an earlier Apply too, as the app reads the copy back', async () => {
    await withCut();
    await applied();
    lasso(30, 40, 10, 10);
    nameIt('Pocket');
    // Main validates the copy, which puts the keys in the schema's order, and reports every file as found.
    const copy = validateProject(JSON.parse(JSON.stringify(store().doc)));
    if (!copy.ok) throw new Error('not valid');
    const document = copy.document;
    expect(JSON.stringify(document.entities.characters.kim!.rig)).not.toBe(JSON.stringify(kim().rig));
    act(() => store().load({ projectId: 'p2', displayName: 'Copy', session: 'ponmlkjihgfedcba', document, revision: 0, availability: Object.fromEntries(Object.keys(document.entities.assets).map((id) => [id, 'ok' as const])) }));
    expect(screen.queryByText(/changed outside/)).toBeNull();
    expect(partNames()).toEqual(['Left arm', 'Pocket', 'Body']);
    fireEvent.click(button('Apply'));
    await waitFor(() => expect(Object.values(kim().rig!.parts)).toHaveLength(3));
  });

  it('an Apply that ends with the same rig still opens again', async () => {
    await withCut();
    await applied();
    fireEvent.click(button('Forward'));
    fireEvent.click(button('Back'));
    expect(status()).toMatch(/^Not applied: 2 changes/);
    fireEvent.click(button('Apply'));
    await waitFor(() => expect(screen.queryByText('No changes to apply.') ?? screen.queryByText(/^Not applied: Nothing was changed/)).toBeTruthy());
    expect(partNames()).toEqual(['Left arm', 'Body']);
  });

  it('a Save As during Apply is reported, and nothing is written', async () => {
    await withCut();
    const save = saveImage.getMockImplementation()!;
    saveImage.mockImplementationOnce(async (r) => {
      store().load({ projectId: 'p2', displayName: 'Copy', session: 'ponmlkjihgfedcba', document: JSON.parse(JSON.stringify(store().doc)), revision: 0, availability: {} });
      return save(r);
    });
    fireEvent.click(button('Apply'));
    expect(await screen.findByText(/saved under another name meanwhile\. Apply again\./)).toBeTruthy();
    expect(kim().imageAssetId).toBe('alex');
    expect(partNames()).toEqual(['Left arm', 'Body']);
  });

  it('the Undo of the Apply message does not change the project under newer cuts', async () => {
    await withCut();
    await applied();
    const id = store().past.at(-1)!.id;
    lasso(30, 40, 10, 10);
    act(() => undoCommand(id));
    expect(store().past).toHaveLength(2);
    expect(partNames()).toHaveLength(3);
    nameIt('');
    fireEvent.click(button(/^Undo Cut /));
    act(() => undoCommand(id)); // still something to redo in the tool
    expect(store().past).toHaveLength(2);
  });

  it('old cuts cannot be applied while the character is being read again', async () => {
    await withCut();
    act(addHat);
    const past = store().past.length;
    let go = () => {};
    const openNow = cutImages.open;
    cutImages.open = async (url) => {
      await new Promise<void>((ok) => (go = ok));
      return openNow(url);
    };
    fireEvent.click(button('Discard'));
    const dialog = await screen.findByRole('dialog', { name: 'Discard your cuts?' });
    expect(within(dialog).getByRole('button', { name: 'Keep working' }).hasAttribute('data-autofocus')).toBe(true);
    await act(async () => fireEvent.click(within(dialog).getByRole('button', { name: 'Discard' })));
    expect(screen.queryByRole('button', { name: 'Apply' })).toBeNull();
    act(() => go());
    expect(store().past).toHaveLength(past);
  });

  it('Ctrl+Z works from the name field right after a cut, but leaves typed text to the field', async () => {
    await open();
    step('Cut');
    lasso(0, 0, 20, 30);
    fireEvent.change(nameField(), { target: { value: 'Le' } });
    fireEvent.keyDown(nameField(), { key: 'z', code: 'KeyZ', ctrlKey: true });
    expect(partNames()).toHaveLength(2);
    fireEvent.change(nameField(), { target: { value: '' } });
    fireEvent.keyDown(nameField(), { key: 'z', code: 'KeyZ', ctrlKey: true });
    expect(partNames()).toEqual(['Body']);
  });

  it('a hidden part is not changed unseen; hiding a limb chooses what is behind it', async () => {
    await withCut();
    fireEvent.click(within(screen.getByRole('list', { name: 'Parts' })).getByRole('button', { name: 'Left arm' }));
    fireEvent.click(button('Hide Left arm here'));
    expect(nameField().value).toBe('Body');
    fireEvent.click(button('Hide Body here'));
    const before = status();
    lasso(30, 40, 10, 10);
    expect(partNames()).toHaveLength(2);
    expect(status()).toBe(before);
    expect(screen.getByTestId('cut-hint').textContent).toMatch(/“Body” is hidden/);
  });

  it('a character with nothing to cut leaves Undo to the project', async () => {
    await open({ separate: true });
    await screen.findByText(/built from separate images/);
    fireEvent.click(button('Undo Add part'));
    expect(store().past).toHaveLength(1);
  });
});

describe('joints and poses (CHAR-11)', () => {
  it('places a joint by click, field and keys, and lists the parts without one', async () => {
    await open();
    step('Cut');
    lasso(0, 0, 20, 30);
    nameIt('Left arm');
    step('Joints');
    fireEvent.click(within(screen.getByRole('list', { name: 'Parts' })).getByRole('button', { name: /^Left arm/ }));
    expect(screen.getByText(/^No joint yet: Body, Left arm\./)).toBeTruthy();
    fireEvent.pointerDown(stage(), { clientX: 12, clientY: 8, button: 0, pointerId: 1 });
    fireEvent.pointerUp(stage(), { clientX: 12, clientY: 8, pointerId: 1 });
    fireEvent.keyDown(stage(), { key: 'ArrowRight' });
    const value = (n: string) => (screen.getByRole('spinbutton', { name: n }) as HTMLInputElement).value;
    expect([value('X'), value('Y')]).toEqual(['13', '8']);
    expect(screen.getByText(/^No joint yet: Body\./)).toBeTruthy();
    // Dragging is one step with the click that began it.
    fireEvent.pointerDown(stage(), { clientX: 14, clientY: 20, button: 0, pointerId: 1 });
    for (const x of [15, 16, 17]) fireEvent.pointerMove(stage(), { clientX: x, clientY: 21, pointerId: 1 });
    fireEvent.pointerUp(stage(), { clientX: 17, clientY: 21, pointerId: 1 });
    expect([value('X'), value('Y')]).toEqual(['17', '21']);
    fireEvent.click(button(/^Undo /));
    expect([value('X'), value('Y')]).toEqual(['13', '8']);
  });

  it('a pose moves the picture and changes neither the project nor the work (AC4)', async () => {
    await open();
    step('Cut');
    lasso(0, 0, 20, 30);
    nameIt('Left arm');
    const [doc, revision, before] = [store().doc, store().revision, status()];
    step('Try a pose');
    const arm = () => document.querySelectorAll<HTMLElement>('[data-pose-part]')[1]!.style.transform;
    const rest = arm();
    fireEvent.click(button('Arms up'));
    expect(arm()).not.toBe(rest);
    fireEvent.click(button('Reset'));
    expect(arm()).toBe(rest);
    fireEvent.change(screen.getByRole('slider', { name: 'Left arm' }), { target: { value: '40' } });
    expect(arm()).not.toBe(rest);
    expect(store().doc).toBe(doc);
    expect(store().revision).toBe(revision);
    expect(status()).toBe(before);
  });

  it('knows an arm by its name, and which way is up', () => {
    expect(['Left arm', 'Right upper arm', 'Left forearm', 'Lower arm', 'Armour'].map(isArmName)).toEqual([true, true, false, false, false]);
    // A hanging arm on the right side of the picture turns to the right and up; on the left, the other way.
    expect(armTurn('out', { x: 80, y: 20 }, { x: 80, y: 60 }, 50)).toBe(-90);
    expect(armTurn('out', { x: 20, y: 20 }, { x: 20, y: 60 }, 50)).toBe(90);
    expect(armTurn('up', { x: 80, y: 20 }, { x: 80, y: 60 }, 50)).toBe(-165);
    expect(armTurn('up', { x: 20, y: 20 }, { x: 20, y: 60 }, 50)).toBe(165);
  });
});
