// ASSET-07 (DEV-242): the "Clear plain backgrounds" window, opened from the ticks in the Library. jsdom has no canvas,
// so reading and writing pictures are replaced; the rule itself is real and has its own tests in
// unit/clearBackground.test.ts.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, configure, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { RouterProvider, createMemoryRouter } from 'react-router';
import { routes } from '../../src/renderer/router';
import { cutImages, type OpenedImage } from '../../src/renderer/features/characters/cutout/cutImages';
import { useProjectStore } from '../../src/renderer/state/projectStore';
import { useToastStore } from '../../src/renderer/state/toastStore';
import { CLEARED_ENGINE, CUT_OUT_ENGINE, NEW_PROJECT_DEFAULTS, newProjectDocument, type Asset, type OpenedProject } from '../../src/shared/schema';
import { assetUses, createCharacter } from '../../src/shared/commands';
import type { Pixels, Rect } from '../../src/shared/character';
import { fakeApi } from './fakeApi';

// The pictures are checked one after another, which takes longer than the usual second when the computer is busy.
configure({ asyncUtilTimeout: 10_000 });
vi.setConfig({ testTimeout: 30_000 });

const NOW = '2026-12-25T10:00:00.000Z';
const S = 40;
const WHITE = 0xffffffff;
const RED = 0xff0000c8;
const GREEN = 0xff50c800;
const store = () => useProjectStore.getState();
const real = { ...cutImages };

/** A red square with a hole, on one colour. The hole has the background's colour and is not joined to it. */
function plain(background = WHITE, size = S): Pixels {
  const k = size / S;
  const data = new Uint32Array(size * size).fill(background);
  for (let y = 10 * k; y < 30 * k; y++) for (let x = 10 * k; x < 30 * k; x++) if (!(x >= 18 * k && x < 22 * k && y >= 18 * k && y < 22 * k)) data[y * size + x] = RED;
  return { width: size, height: size, data };
}
const scene = (): Pixels => ({ width: S, height: S, data: Uint32Array.from({ length: S * S }, (_, i) => (0xff000000 | (i * 7919)) >>> 0) });
const transparent = (): Pixels => ({ ...plain(), data: plain().data.map((v) => (v === WHITE ? 0 : v)) });

const opened = (p: Pixels): OpenedImage => ({
  width: p.width,
  height: p.height,
  autoFrame: () => null,
  // The nearest pixel, which is enough here.
  read: (r: Rect, width, height) => ({ width, height, data: Uint32Array.from({ length: width * height }, (_, i) => p.data[Math.floor((Math.floor(i / width) * r.height) / height) * p.width + Math.floor(((i % width) * r.width) / width)]!) }),
});
const image = (id: string, over: Partial<Asset> = {}, size = S): Asset => ({
  id, kind: 'image', name: `${id}.png`, storage: 'copied', path: `assets/images/${id}.png`, sizeBytes: 100, sha256: 'a'.repeat(64), mime: 'image/png', image: { width: size, height: size, hasAlpha: false }, origin: { kind: 'import' }, importedAt: NOW, ...over,
});

let files: Map<string, Pixels>;
let encoded: Pixels[];
type Saved = { ok: true; value: { asset: Asset } } | { ok: false; error: { code: string; message: string } };
let saveImage: ReturnType<typeof vi.fn<(r: { label: string; png: string; madeBy?: string }) => Promise<Saved>>>;

beforeEach(() => {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  // One hundredth of the picture is one unit on the screen.
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ left: 0, top: 0, width: 100, height: 100 } as DOMRect);
  encoded = [];
  let n = 0;
  saveImage = vi.fn(async ({ label, png, madeBy }): Promise<Saved> => {
    const p = encoded[Number(png)]!;
    return { ok: true, value: { asset: { ...image(`made${n++}`), name: `${label}.png`, image: { width: p.width, height: p.height, hasAlpha: true }, origin: { kind: 'generated', engine: madeBy === 'clearBackground' ? CLEARED_ENGINE : CUT_OUT_ENGINE } } } };
  });
  cutImages.open = vi.fn(async (url: string) => {
    const p = files.get(url.split('/').at(-1)!);
    if (!p) throw new Error('no such file');
    return opened(p);
  });
  cutImages.encode = vi.fn(async (p: Pixels) => String(encoded.push({ ...p, data: p.data.slice() }) - 1));
  const api = fakeApi();
  Object.assign(api.assets, { saveImage });
  Object.defineProperty(window, 'msApi', { value: api, configurable: true });
  store().unload();
  useToastStore.getState().clear();
});
afterEach(() => {
  cleanup();
  Object.assign(cutImages, real);
  vi.restoreAllMocks();
});

const dialog = () => screen.getByRole('dialog', { name: /^Clear plain backgrounds/ });
const inside = () => within(dialog());
const row = (name: string) => inside().getByRole('button', { name: new RegExp(`^${name}\\.png`) });
const state = (name: string) => row(name).textContent!.replace(`${name}.png`, '');
const go = (name: RegExp = /^Clear \d+ background/) => inside().getByRole('button', { name });
const stage = () => screen.getByTestId('clear-stage');
const toasts = () => useToastStore.getState().toasts;

/** Opens the Library with these pictures, ticks them all and opens the window. */
async function open(pictures: Record<string, Pixels | null>, over: Record<string, Partial<Asset>> = {}, use: string[] = []) {
  files = new Map(Object.entries(pictures).flatMap(([id, p]) => (p ? [[id, p] as const] : [])));
  const document = newProjectDocument({ ids: { project: 'p1', scene: 's1', camera: 'c1' }, name: 'Demo', settings: NEW_PROJECT_DEFAULTS.settings, now: NOW, appVersion: '0.1.0' });
  for (const [id, p] of Object.entries(pictures)) document.entities.assets[id] = image(id, over[id], p?.width);
  const p: OpenedProject = { projectId: 'p1', displayName: 'Demo', session: 'abcdefghijklmnop', document, revision: 0, availability: {} };
  store().load(p);
  for (const id of use) store().apply('New character', createCharacter({ id: `c-${id}`, rootPartId: 'body', name: `Kim ${id}`, kind: 'static', speakerColor: '#9DB8FF', asset: document.entities.assets[id]! }));
  render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: ['/library'] })} />);
  for (const id of Object.keys(pictures)) fireEvent.click(await screen.findByRole('checkbox', { name: `Select ${id}.png` }));
  fireEvent.click(screen.getByRole('button', { name: 'Clear backgrounds…' }));
  await waitFor(() => expect(inside().queryAllByText('Checking…')).toHaveLength(0));
}

describe('what the window says about each picture', () => {
  it('names the state of every picture and counts only the ones it can clear', async () => {
    const small = plain();
    small.data.fill(WHITE);
    small.data[20 * S + 20] = RED;
    await open(
      { walk: plain(), dot: small, village: scene(), ghost: transparent(), blank: { width: S, height: S, data: new Uint32Array(S * S).fill(WHITE) }, broken: null, part: plain() },
      { part: { origin: { kind: 'generated', engine: CUT_OUT_ENGINE } } },
    );
    expect(Object.fromEntries(['walk', 'dot', 'village', 'ghost', 'blank', 'broken', 'part'].map((n) => [n, state(n)]))).toEqual({
      walk: 'Ready', dot: 'Check', village: 'Not plain', ghost: 'Already clear', blank: 'One colour', broken: 'Cannot be opened', part: 'From Cut out',
    });
    expect(go().textContent).toBe('Clear 2 backgrounds');
    expect(dialog().textContent).not.toMatch(/\bAI\b/);
    fireEvent.click(row('village'));
    expect(await inside().findByText(/The background is not one plain colour/)).toBeTruthy();
    fireEvent.click(row('dot'));
    expect(await inside().findByText(/More than 95% of the picture would go/)).toBeTruthy();
  });

  it('is off for sounds and missing pictures, with the reason of the tick boxes', async () => {
    files = new Map([['walk', plain()]]);
    const document = newProjectDocument({ ids: { project: 'p1', scene: 's1', camera: 'c1' }, name: 'Demo', settings: NEW_PROJECT_DEFAULTS.settings, now: NOW, appVersion: '0.1.0' });
    document.entities.assets.walk = image('walk');
    store().load({ projectId: 'p1', displayName: 'Demo', session: 'abcdefghijklmnop', document, revision: 0, availability: { walk: 'missing' } });
    render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: ['/library'] })} />);
    fireEvent.click(await screen.findByRole('checkbox', { name: 'Select walk.png' }));
    const b = screen.getByRole('button', { name: 'Clear backgrounds…' });
    expect(b.getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(b);
    expect(screen.queryByRole('dialog', { name: /^Clear plain/ })).toBeNull();
  });
});

describe('clearing', () => {
  it('makes new pictures, uses them where the originals were, and one undo takes it all back (AC1, AC4)', async () => {
    await open({ walk: plain(), run: plain(GREEN), sit: plain() }, {}, ['walk', 'run']);
    const before = store().doc!;
    fireEvent.click(go());
    await waitFor(() => expect(screen.queryByRole('dialog', { name: /^Clear plain/ })).toBeNull());
    expect(saveImage.mock.calls.map(([r]) => [r.label, r.madeBy])).toEqual([['run (clear)', 'clearBackground'], ['sit (clear)', 'clearBackground'], ['walk (clear)', 'clearBackground']]);
    expect(encoded.map((p) => [p.data[0], p.data[12 * S + 12], p.data[20 * S + 20]])).toEqual([[0, RED, GREEN], [0, RED, WHITE], [0, RED, WHITE]]);
    const doc = store().doc!;
    expect(Object.keys(doc.entities.assets).sort()).toEqual(['made0', 'made1', 'made2', 'run', 'sit', 'walk']);
    for (const id of ['walk', 'run', 'sit']) expect(doc.entities.assets[id]).toEqual(before.entities.assets[id]);
    expect([assetUses(doc, 'made0'), assetUses(doc, 'made2'), assetUses(doc, 'walk'), assetUses(doc, 'run')]).toEqual([['Kim run'], ['Kim walk'], [], []]);
    expect(toasts().at(-1)).toMatchObject({ title: 'Cleared 3 backgrounds', undo: store().lastApplied });
    // The cleared ones are ticked, ready for the next step.
    expect(screen.getAllByRole<HTMLInputElement>('checkbox', { name: /^Select / }).filter((b) => b.checked).map((b) => b.getAttribute('aria-label')).sort()).toEqual(['Select run (clear).png', 'Select sit (clear).png', 'Select walk (clear).png']);
    act(() => void store().undo());
    expect(store().doc).toEqual(before);
  });

  it('leaves the originals in place when the box is not ticked, and skips an unticked picture', async () => {
    await open({ walk: plain(), run: plain() }, {}, ['walk', 'run']);
    fireEvent.click(inside().getByRole('checkbox', { name: 'Use the cleared pictures where the originals are used' }));
    fireEvent.click(inside().getByRole('checkbox', { name: 'Clear run.png' }));
    expect(state('run')).toBe('Skipped');
    fireEvent.click(go(/^Clear 1 background$/));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: /^Clear plain/ })).toBeNull());
    expect(saveImage).toHaveBeenCalledTimes(1);
    expect(assetUses(store().doc!, 'walk')).toEqual(['Kim walk']);
    expect(assetUses(store().doc!, 'made0')).toEqual([]);
  });

  it('the cleared pictures are shown and ticked, also when a filter would hide them', async () => {
    await open({ walk: plain() }, {}, ['walk']);
    fireEvent(dialog(), new Event('cancel', { cancelable: true }));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: /^Clear plain/ })).toBeNull());
    fireEvent.click(within(screen.getByRole('group', { name: 'Images' })).getByRole('button', { name: /^Characters/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Clear backgrounds…' }));
    await waitFor(() => expect(inside().queryAllByText('Checking…')).toHaveLength(0));
    fireEvent.click(inside().getByRole('checkbox', { name: 'Use the cleared pictures where the originals are used' }));
    fireEvent.click(go());
    expect((await screen.findByRole<HTMLInputElement>('checkbox', { name: 'Select walk (clear).png' })).checked).toBe(true);
    expect(screen.getByText('1 selected')).toBeTruthy();
  });

  it('a picture over 2048 px is made smaller, says so, and does not replace the original', async () => {
    await open({ big: plain(WHITE, 2080) }, {}, ['big']);
    expect(inside().getByText(/Larger than 2048 px, so the cleared picture is made smaller/)).toBeTruthy();
    fireEvent.click(go());
    await waitFor(() => expect(saveImage).toHaveBeenCalled());
    await waitFor(() => expect(toasts().at(-1)).toMatchObject({ title: 'Cleared 1 background', detail: expect.stringContaining('your scenes keep the original') }));
    expect([encoded[0]!.width, encoded[0]!.height]).toEqual([2048, 2048]);
    expect(assetUses(store().doc!, 'big')).toEqual(['Kim big']);
  });

  it('Stop keeps the finished ones', async () => {
    await open({ a: plain(), b: plain(), c: plain() });
    const save = saveImage.getMockImplementation()!;
    let finish = () => undefined as void;
    saveImage.mockImplementationOnce(async (r) => {
      await new Promise<void>((ok) => (finish = ok));
      return save(r);
    });
    fireEvent.click(go());
    expect(await inside().findByText('Clearing 1 of 3')).toBeTruthy();
    expect(inside().getByText('Clearing 3 backgrounds').getAttribute('role')).toBe('status');
    expect(document.activeElement).toBe(inside().getByRole('button', { name: 'Stop' }));
    // Esc does not close the window while it works.
    fireEvent(dialog(), new Event('cancel', { cancelable: true }));
    expect(dialog()).toBeTruthy();
    await waitFor(() => expect(saveImage).toHaveBeenCalledTimes(1));
    fireEvent.click(inside().getByRole('button', { name: 'Stop' }));
    await act(async () => finish());
    expect((await inside().findByRole('alert')).textContent).toBe('Stopped. 1 cleared picture was added to the project.');
    expect(saveImage).toHaveBeenCalledTimes(1);
    expect(toasts().at(-1)).toMatchObject({ title: 'Stopped. 1 of 3 cleared.', undo: store().lastApplied });
    expect(store().doc!.entities.assets.made0).toBeTruthy();
    // The window stays, so what was set for the other two is not lost, and the rest can follow.
    expect([state('a'), state('b'), state('c')]).toEqual(['Cleared', 'Ready', 'Ready']);
    expect(document.activeElement).toBe(go(/^Clear 2 backgrounds$/));
    fireEvent.click(go());
    await waitFor(() => expect(screen.queryByRole('dialog', { name: /^Clear plain/ })).toBeNull());
    expect(saveImage).toHaveBeenCalledTimes(3);
    // All three are ticked, not only those of the second round.
    expect(screen.getByText('3 selected')).toBeTruthy();
  });

  it('waits and asks again when main has had too many messages in a second, so that a batch stays one undo step', async () => {
    await open({ a: plain(), b: plain() });
    saveImage.mockResolvedValueOnce({ ok: false, error: { code: 'E_RATE', message: 'Too many requests at once.' } });
    fireEvent.click(go());
    await waitFor(() => expect(screen.queryByRole('dialog', { name: /^Clear plain/ })).toBeNull());
    expect(saveImage.mock.calls.map(([r]) => r.label)).toEqual(['a (clear)', 'a (clear)', 'b (clear)']);
    expect(store().past).toHaveLength(1);
  });

  it('a failure is named with its reason and can be tried again; the others are kept', async () => {
    await open({ a: plain(), b: plain() });
    saveImage.mockResolvedValueOnce({ ok: false, error: { code: 'E_NO_SPACE', message: 'The disk is full.' } });
    fireEvent.click(go());
    expect(await inside().findByRole('alert')).toHaveProperty('textContent', '1 cleared picture was added to the project. Not cleared: a.png (The disk is full).');
    // Stop had the focus and is gone.
    expect(document.activeElement).toBe(go(/^Try again$/));
    expect([state('a'), state('b')]).toEqual(['Failed', 'Cleared']);
    expect(store().doc!.entities.assets.made0).toMatchObject({ name: 'b (clear).png' });
    fireEvent.click(go(/^Try again$/));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: /^Clear plain/ })).toBeNull());
    expect(Object.values(store().doc!.entities.assets).map((a) => a.name).sort()).toEqual(['a (clear).png', 'a.png', 'b (clear).png', 'b.png']);
  });

  it('when every picture fails, it does not speak of cleared ones', async () => {
    await open({ a: plain() });
    saveImage.mockResolvedValueOnce({ ok: false, error: { code: 'E_NO_SPACE', message: 'The disk is full.' } });
    fireEvent.click(go());
    expect(await inside().findByRole('alert')).toHaveProperty('textContent', 'Not cleared: a.png (The disk is full).');
    expect(store().past).toHaveLength(0);
  });

  it('adds nothing when the project was closed meanwhile', async () => {
    await open({ a: plain() });
    let finish = () => undefined as void;
    const save = saveImage.getMockImplementation()!;
    saveImage.mockImplementationOnce(async (r) => {
      await new Promise<void>((ok) => (finish = ok));
      return save(r);
    });
    fireEvent.click(go());
    await waitFor(() => expect(saveImage).toHaveBeenCalled());
    const past = store().past.length;
    act(() => store().load({ projectId: 'p1', displayName: 'Demo', session: 'zyxwvutsrqponmlk', document: store().doc!, revision: 0, availability: {} }));
    await act(async () => finish());
    expect(store().past.length).toBe(past);
    expect(store().doc!.entities.assets.made0).toBeUndefined();
  });
});

describe('settings, spots and the view', () => {
  const cleared = () => {
    fireEvent.click(go());
    return waitFor(() => expect(screen.queryByRole('dialog', { name: /^Clear plain/ })).toBeNull());
  };

  it('a click clears a leftover spot, on the cleared side only; Undo spot and Ctrl+Z take it back', async () => {
    await open({ a: plain(), b: plain() });
    const undo = () => inside().getByRole('button', { name: 'Undo spot' });
    expect(undo().getAttribute('aria-disabled')).toBe('true');
    const handle = inside().getByRole('slider', { name: 'Before and after' });
    // The hole is at 45 to 55 of 100. The handle in the middle covers the original there.
    fireEvent.click(stage(), { clientX: 46, clientY: 50 });
    expect(undo().getAttribute('aria-disabled')).toBe('true');
    fireEvent.keyDown(handle, { key: 'Home' });
    expect(handle.getAttribute('aria-valuenow')).toBe('0');
    // On the background, which is gone already.
    fireEvent.click(stage(), { clientX: 2, clientY: 2 });
    expect(inside().getByText('Nothing is left to clear there.')).toBeTruthy();
    fireEvent.click(stage(), { clientX: 50, clientY: 50 });
    expect(undo().getAttribute('aria-disabled')).toBeNull();
    expect(inside().getByText('1 spot cleared.')).toBeTruthy();
    undo().focus();
    fireEvent.click(undo());
    expect(undo().getAttribute('aria-disabled')).toBe('true');
    // The button is another element now, and still has the focus.
    expect(document.activeElement).toBe(undo());
    fireEvent.click(stage(), { clientX: 50, clientY: 50 });
    // A click on the picture gives it the focus, so the keys reach the window (jsdom does not move the focus itself).
    expect(stage().tabIndex).toBe(-1);
    expect(stage().hasAttribute('tabindex')).toBe(true);
    // The key of Z on a Khmer keyboard.
    fireEvent.keyDown(stage(), { key: 'ឋ', code: 'KeyZ', ctrlKey: true });
    expect(undo().getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(stage(), { clientX: 50, clientY: 50 });
    await waitFor(() => expect(go()).toBeTruthy());
    await waitFor(() => expect(go().getAttribute('aria-disabled')).toBeNull());
    await cleared();
    // Only in the picture that was clicked.
    expect(encoded.map((p) => p.data[20 * S + 20])).toEqual([0, WHITE]);
  });

  it('Tolerance counts for all pictures, or for the one shown', async () => {
    const shadow = () => {
      const p = plain();
      for (let x = 10; x < 30; x++) for (let y = 30; y < 34; y++) p.data[y * S + x] = 0xffd2d2d2;
      return p;
    };
    await open({ a: shadow(), b: shadow(), c: shadow() });
    const tolerance = () => inside().getByRole<HTMLInputElement>('slider', { name: 'Tolerance' });
    expect([tolerance().value, inside().getByRole<HTMLInputElement>('slider', { name: 'Trim edge' }).value]).toEqual(['24', '1']);
    fireEvent.change(tolerance(), { target: { value: '50' } });
    fireEvent.click(inside().getByRole('radio', { name: 'This picture' }));
    fireEvent.click(row('b'));
    fireEvent.change(tolerance(), { target: { value: '10' } });
    fireEvent.click(row('a'));
    expect(tolerance().value).toBe('50');
    await waitFor(() => expect(go().getAttribute('aria-disabled')).toBeNull());
    await cleared();
    expect(encoded.map((p) => p.data[32 * S + 20])).toEqual([0, 0xffd2d2d2, 0]);
  });

  it('a slider moved for all pictures leaves the other slider of each picture alone', async () => {
    await open({ a: plain(), b: plain() });
    const value = (name: string) => inside().getByRole<HTMLInputElement>('slider', { name }).value;
    const move = (name: string, to: number) => fireEvent.change(inside().getByRole('slider', { name }), { target: { value: String(to) } });
    fireEvent.click(inside().getByRole('radio', { name: 'This picture' }));
    move('Tolerance', 60);
    fireEvent.click(inside().getByRole('radio', { name: 'All pictures' }));
    move('Trim edge', 2);
    expect([value('Tolerance'), value('Trim edge')]).toEqual(['60', '2']);
    fireEvent.click(row('b'));
    expect([value('Tolerance'), value('Trim edge')]).toEqual(['24', '2']);
  });

  it('says which pictures are being checked again, and why the button is off', async () => {
    await open({ a: plain(), b: plain(), c: scene() });
    expect(inside().getByText('2 of 3 pictures will be cleared.').getAttribute('role')).toBe('status');
    fireEvent.change(inside().getByRole('slider', { name: 'Tolerance' }), { target: { value: '30' } });
    expect([state('a'), state('b'), state('c')]).toEqual(['Checking…', 'Checking…', 'Checking…']);
    expect(inside().getByText(/Checking 1 of 3…/)).toBeTruthy();
    expect(go().getAttribute('aria-disabled')).toBe('true');
    await waitFor(() => expect([state('a'), state('b'), state('c')]).toEqual(['Ready', 'Ready', 'Not plain']));
    expect(inside().queryByText(/Checking \d/)).toBeNull();
    for (const n of ['a', 'b']) fireEvent.click(inside().getByRole('checkbox', { name: `Clear ${n}.png` }));
    expect(inside().getByText('Tick at least one picture.')).toBeTruthy();
  });

  it('the backdrop, the zoom and the handle stay when another picture is chosen', async () => {
    await open({ a: plain(), b: plain() });
    fireEvent.click(inside().getByRole('button', { name: 'Green' }));
    fireEvent.click(inside().getByRole('button', { name: 'Zoom in' }));
    fireEvent.keyDown(inside().getByRole('slider', { name: 'Before and after' }), { key: 'Home' });
    fireEvent.click(row('b'));
    const handle = await inside().findByRole('slider', { name: 'Before and after' });
    expect(handle.getAttribute('aria-valuenow')).toBe('0');
    expect(inside().getByRole('button', { name: 'Green' }).getAttribute('aria-pressed')).toBe('true');
    expect(inside().getByText('125%')).toBeTruthy();
    fireEvent.keyDown(handle, { key: 'ArrowUp' });
    expect(handle.getAttribute('aria-valuenow')).toBe('2');
  });

  it('by keyboard: arrows go through the pictures, Space leaves one out, the handle moves', async () => {
    await open({ a: plain(), b: scene(), c: plain() });
    expect(document.activeElement).toBe(row('a'));
    // jsdom has no layout, so every row is at one height: Right goes on by one.
    fireEvent.keyDown(row('a'), { key: 'End' });
    expect(document.activeElement).toBe(row('c'));
    expect(row('c').getAttribute('aria-current')).toBe('true');
    expect(fireEvent.keyDown(row('c'), { key: ' ' })).toBe(false);
    expect(state('c')).toBe('Skipped');
    expect(go().textContent).toBe('Clear 1 background');
    // A picture that cannot be cleared cannot be ticked.
    fireEvent.keyDown(row('b'), { key: ' ' });
    expect(state('b')).toBe('Not plain');
    const handle = await inside().findByRole('slider', { name: 'Before and after' });
    fireEvent.keyDown(handle, { key: 'ArrowRight' });
    fireEvent.keyDown(handle, { key: 'ArrowLeft', shiftKey: true });
    expect(handle.getAttribute('aria-valuenow')).toBe('42');
  });

  it('Esc closes an untouched window at once, and asks first when something was set', async () => {
    await open({ a: plain() });
    fireEvent(dialog(), new Event('cancel', { cancelable: true }));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: /^Clear plain/ })).toBeNull());
    fireEvent.click(screen.getByRole('button', { name: 'Clear backgrounds…' }));
    await waitFor(() => expect(inside().queryAllByText('Checking…')).toHaveLength(0));
    fireEvent.change(inside().getByRole('slider', { name: 'Trim edge' }), { target: { value: '0' } });
    fireEvent(dialog(), new Event('cancel', { cancelable: true }));
    expect(await screen.findByRole('dialog', { name: 'Leave Clear plain backgrounds?' })).toBeTruthy();
    expect(dialog()).toBeTruthy();
    expect(store().past).toHaveLength(0);
  });

  it('a file that cannot be opened is looked at once, not again and again', async () => {
    await open({ broken: null });
    await act(async () => void (await new Promise((r) => setTimeout(r, 400))));
    expect(cutImages.open).toHaveBeenCalledTimes(1);
    expect(go(/^Clear 0 backgrounds$/).getAttribute('aria-disabled')).toBe('true');
  });
});
