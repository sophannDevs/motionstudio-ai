// ASSET-05 (DEV-240), the window's part: files go to main in groups with a count and Stop, the whole import is one undo
// step, and everything that did not come in is named or counted. Main's part is in unit/importMany.test.ts.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { RouterProvider, createMemoryRouter } from 'react-router';
import { LibraryScreen } from '../../src/renderer/features/library/LibraryScreen';
import { ImagePicker } from '../../src/renderer/features/characters/parts';
import { AssetPanel } from '../../src/renderer/features/editor/AssetPanel';
import { useEditorStore } from '../../src/renderer/features/editor/editorStore';
import { ImportProgress, ImportReportHost } from '../../src/renderer/shell/ImportStatus';
import { ProjectRuntime } from '../../src/renderer/shell/ProjectRuntime';
import { closeProject } from '../../src/renderer/state/projectActions';
import { IMPORT_GROUP, importFolder, importImages, useImportStore } from '../../src/renderer/state/importFiles';
import { useProjectStore } from '../../src/renderer/state/projectStore';
import { useToastStore } from '../../src/renderer/state/toastStore';
import { NEW_PROJECT_DEFAULTS, appError, newProjectDocument, ok, type Asset, type Grant, type OpenedProject } from '../../src/shared/schema';
import { fakeApi } from './fakeApi';

const NOW = '2026-12-25T10:00:00.000Z';
let tokens = 0;
const grant = (displayName: string): Grant => ({ token: String(tokens++).padStart(22, '0'), kind: 'openFile', displayName, purpose: 'import' });
/** A stand-in checksum: the same content gives the same one. */
const sum = (content: string) => [...content].map((c) => c.charCodeAt(0).toString(16)).join('').padEnd(64, '0').slice(0, 64);
const asset = (id: string, content = id, over: Partial<Asset> = {}): Asset => ({
  id,
  kind: 'image',
  name: `${id}.png`,
  storage: 'copied',
  path: `assets/images/${id}.png`,
  sizeBytes: 100,
  sha256: sum(content),
  mime: 'image/png',
  image: { width: 10, height: 10, hasAlpha: true },
  origin: { kind: 'import' },
  importedAt: NOW,
  ...over,
});
type Request = { projectId: string; files: Grant[]; mode: string; skipCopiesOf?: string[] };

let api: ReturnType<typeof fakeApi>;
let sent: Request[];
/** What each file name holds; a name that is not here holds its own name. */
let content: Record<string, string>;
let bad: Set<string>;
const store = () => useProjectStore.getState();
const toast = () => useToastStore.getState().toasts.at(-1);
const names = () => Object.values(store().doc!.entities.assets).map((a) => a.name);
const report = () => useImportStore.getState().report;

/** Main gives every opening of a project its own session. */
let opened = 0;
function load(assets: Asset[] = [], availability: OpenedProject['availability'] = {}, projectId = 'p1') {
  const session = String(opened++).padStart(16, 's');
  const document = newProjectDocument({ ids: { project: projectId, scene: 's1', camera: 'c1' }, name: 'T', settings: NEW_PROJECT_DEFAULTS.settings, now: NOW, appVersion: '0.1.0' });
  for (const a of assets) document.entities.assets[a.id] = a;
  store().load({ projectId, displayName: 'T', session, document, revision: 0, availability });
}

let made = 0;
beforeEach(() => {
  sent = [];
  content = {};
  bad = new Set();
  api = fakeApi();
  // Main, as the unit tests describe it: copies are skipped only when the request lists checksums.
  vi.mocked(api.assets.import).mockImplementation((async (req: Request) => {
    sent.push(req);
    const known = req.skipCopiesOf ? new Set(req.skipCopiesOf) : null;
    const out = { assets: [] as Asset[], failures: [] as { name: string; reason: string }[], copies: [] as unknown[] };
    for (const f of req.files) {
      const has = content[f.displayName] ?? f.displayName;
      if (bad.has(f.displayName)) out.failures.push({ name: f.displayName, reason: 'The image data is damaged.' });
      else if (known?.has(sum(has))) out.copies.push({ name: f.displayName, sha256: sum(has), file: grant(f.displayName) });
      else {
        out.assets.push(asset(`n${made++}`, has, { name: f.displayName }));
        known?.add(sum(has));
      }
    }
    return ok(out);
  }) as never);
  Object.defineProperty(window, 'msApi', { value: api, configurable: true });
  store().unload();
  load();
  useToastStore.getState().clear();
  useImportStore.setState({ progress: null, report: null, result: null });
});
/** Runs `then` before main answers message number `n`, counted from 1. */
function before(n: number, then: () => unknown) {
  const real = vi.mocked(api.assets.import).getMockImplementation()!;
  vi.mocked(api.assets.import).mockImplementation(async (r) => {
    if (sent.length === n - 1) await then();
    return real(r);
  });
}
const pick = (...files: string[]) => vi.mocked(api.dialogs.openFiles).mockResolvedValue(ok(files.map(grant)) as never);
const folder = (files: string[], rest: { others?: number; links?: number; folders?: number } = {}) =>
  vi.mocked(api.dialogs.importFolder).mockResolvedValue(ok({ files: files.map(grant), others: 0, links: 0, folders: 0, ...rest }) as never);
const many = (n: number) => Array.from({ length: n }, (_, i) => `${i}.png`);

describe('importing', () => {
  it('sends 25 files in groups, adds them in one undo step, and offers Undo', async () => {
    folder(many(25));
    await importFolder('copy');
    expect(sent.map((r) => r.files.length)).toEqual([IMPORT_GROUP, IMPORT_GROUP, 5]);
    expect(names()).toHaveLength(25);
    expect(store().past).toHaveLength(1);
    expect(toast()).toMatchObject({ tone: 'success', title: 'Imported 25 images', undo: store().past[0]!.id });
    act(() => void store().undo());
    expect(names()).toEqual([]);
  });

  it('a folder and picked files take the same way; the rest of the folder is counted', async () => {
    pick('a.png');
    await importImages('link');
    folder(['b.png'], { others: 5, links: 1, folders: 2 });
    await importFolder('link');
    expect(sent.map((r) => [r.projectId, r.mode, r.files.map((f) => f.displayName)])).toEqual([
      ['p1', 'link', ['a.png']],
      ['p1', 'link', ['b.png']],
    ]);
    expect(toast()).toMatchObject({ title: 'Imported 1 image', detail: '5 files of other types were skipped.\n1 link was not followed.\n2 folders inside it were not opened.' });
  });

  it('says when a folder holds nothing to import, and passes on main’s refusal of too many files', async () => {
    folder([], { others: 3 });
    await importFolder('copy');
    expect(toast()).toMatchObject({ title: 'No pictures or sounds were found in that folder', detail: '3 files of other types were skipped.' });
    vi.mocked(api.dialogs.importFolder).mockResolvedValue({ ok: false, error: appError('E_INVALID', { message: 'That is 812 files. Import at most 500 at a time.' }) } as never);
    await importFolder('copy');
    expect(useToastStore.getState().errors).toMatchObject([{ title: 'Nothing was imported', detail: 'That is 812 files. Import at most 500 at a time.' }]);
    expect(sent).toEqual([]);
    expect(store().past).toEqual([]);
  });

  it('Stop keeps what is in: it ends after the group being read, and one undo removes it', async () => {
    folder(many(60));
    before(2, () => useImportStore.getState().stop());
    await importFolder('copy');
    expect(sent).toHaveLength(2);
    expect(toast()).toMatchObject({ title: `Stopped. ${2 * IMPORT_GROUP} of 60 imported.`, undo: store().past[0]!.id });
    expect(names()).toHaveLength(2 * IMPORT_GROUP);
    act(() => void store().undo());
    expect(names()).toEqual([]);
    expect(useImportStore.getState().progress).toBeNull();
  });

  it('a few files go one by one, so Stop works for them too', async () => {
    pick('a.png', 'b.png', 'c.png');
    before(1, () => useImportStore.getState().stop());
    await importImages('copy');
    expect(sent.map((r) => r.files.length)).toEqual([1]);
    expect(names()).toEqual(['a.png']);
    expect(toast()).toMatchObject({ title: 'Stopped. 1 of 3 imported.' });
  });

  it('after Stop the message offers Undo, also when copies were skipped; with nothing in, it offers the copies', async () => {
    load([asset('alex')]);
    content = { 'copy.png': 'alex' };
    pick('new.png', 'copy.png', 'late.png');
    before(2, () => useImportStore.getState().stop());
    await importImages('copy');
    expect(toast()).toMatchObject({ title: 'Stopped. 1 of 3 imported.', detail: '1 file is already in this project: copy.png (the same as alex.png).', undo: store().past[0]!.id });
    expect(toast()!.action).toBeUndefined();
    sent = [];
    pick('copy.png', 'late.png');
    before(1, () => useImportStore.getState().stop());
    await importImages('copy');
    expect(toast()).toMatchObject({ title: 'Stopped. 0 of 2 imported.', action: { label: 'Import anyway' } });
  });

  it('says that nothing was imported when every file was refused', async () => {
    bad = new Set(['a.png', 'b.png']);
    pick('a.png', 'b.png');
    await importImages('copy');
    expect(report()).toMatchObject({ title: 'Nothing was imported', refused: [{ name: 'a.png' }, { name: 'b.png' }], undo: null });
    expect(store().past).toEqual([]);
  });

  it('waits and sends the group again when main is asked too often', async () => {
    folder(['a.png', 'b.png']);
    vi.mocked(api.assets.import).mockResolvedValueOnce({ ok: false, error: appError('E_RATE') } as never);
    await importFolder('copy');
    expect(names()).toEqual(['a.png', 'b.png']);
    expect(report()).toBeNull();
  });

  it('when a later group fails, keeps the files that are in and names every other one', async () => {
    folder(many(12));
    const real = vi.mocked(api.assets.import).getMockImplementation()!;
    vi.mocked(api.assets.import).mockImplementation(async (r) => (sent.length === 1 ? ({ ok: false, error: appError('E_INTERNAL') } as never) : real(r)));
    await importFolder('copy');
    expect(names()).toHaveLength(10);
    expect(report()).toMatchObject({ title: 'Imported 10 of 12', refused: [{ name: '10.png' }, { name: '11.png' }] });
  });

  it('adds nothing to another project that was opened meanwhile, and says so', async () => {
    folder(many(20));
    const real = vi.mocked(api.assets.import).getMockImplementation()!;
    vi.mocked(api.assets.import).mockImplementation(async (r) => {
      const out = await real(r);
      load([], {}, 'p2');
      return out;
    });
    expect(await importFolder('copy')).toEqual([]);
    expect(sent).toHaveLength(1);
    expect(names()).toEqual([]);
    expect(store().past).toEqual([]);
    expect(toast()).toMatchObject({ tone: 'warning', title: 'Import stopped' });
  });

  it('adds nothing to the same project opened again meanwhile: its files are gone', async () => {
    folder(many(20));
    before(2, () => load());
    expect(await importFolder('copy')).toEqual([]);
    expect(names()).toEqual([]);
    expect(store().past).toEqual([]);
    expect(toast()).toMatchObject({ tone: 'warning', title: 'Import stopped' });
  });

  it('while the project is being closed, a refusal from main is not reported as a list of refused files', async () => {
    folder(many(20));
    let closed: () => void = () => undefined;
    vi.mocked(api.project.close).mockImplementation((() => new Promise((done) => (closed = () => done(ok(null))))) as never);
    let closing: Promise<boolean> | null = null;
    const real = vi.mocked(api.assets.import).getMockImplementation()!;
    vi.mocked(api.assets.import).mockImplementation(async (r) => {
      if (sent.length === 0) return real(r);
      closing = closeProject();
      return { ok: false, error: appError('E_GRANT') } as never;
    });
    expect(await importFolder('copy')).toEqual([]);
    expect(report()).toBeNull();
    expect(names()).toEqual([]);
    expect(toast()).toMatchObject({ tone: 'warning', title: 'Import stopped' });
    closed();
    expect(await closing).toBe(true);
  });

  it('runs one import at a time', async () => {
    folder(many(20));
    pick('late.png');
    let go: () => void = () => undefined;
    const real = vi.mocked(api.assets.import).getMockImplementation()!;
    vi.mocked(api.assets.import).mockImplementationOnce(async (r) => {
      await new Promise<void>((done) => (go = done));
      return real(r);
    });
    const first = importFolder('copy');
    await waitFor(() => expect(api.assets.import).toHaveBeenCalledTimes(1));
    expect(await importImages('copy')).toEqual([]);
    expect(toast()).toMatchObject({ title: 'An import is already running' });
    go();
    await first;
    expect(names()).toHaveLength(20);
    expect(names()).not.toContain('late.png');
  });
});

describe('copies', () => {
  it('names a skipped copy and the picture it equals; Import anyway brings it in as a step of its own', async () => {
    load([asset('alex')]);
    content = { 'alex (1).png': 'alex', 'b.png': 'b', 'b again.png': 'b' };
    pick('alex (1).png', 'b.png', 'b again.png');
    await importImages('copy');
    expect(names()).toEqual(['alex.png', 'b.png']);
    expect(toast()).toMatchObject({
      title: 'Imported 1 image',
      detail: '2 files are already in this project: alex (1).png (the same as alex.png), b again.png (the same as b.png).',
      action: { label: 'Import anyway' },
    });
    await act(async () => toast()!.action!.run());
    expect(names()).toEqual(['alex.png', 'b.png', 'alex (1).png', 'b again.png']);
    for (const r of sent.slice(3)) expect(r).not.toHaveProperty('skipCopiesOf');
    expect(store().past).toHaveLength(2);
  });

  it('a copy in a later group is found too, and only five are named', async () => {
    const files = many(17);
    content = Object.fromEntries(files.slice(10).map((n, i) => [n, `${i}.png`]));
    folder(files);
    await importFolder('copy');
    expect(names()).toHaveLength(10);
    expect(toast()!.detail).toMatch(/^7 files are already in this project: 10\.png \(the same as 0\.png\), .* and 2 more\.$/);
  });

  it('nothing new: says so, changes nothing, and still offers Import anyway', async () => {
    load([asset('alex')]);
    content = { 'copy.png': 'alex' };
    pick('copy.png');
    await importImages('copy');
    expect(toast()).toMatchObject({ title: 'Nothing new to import', action: { label: 'Import anyway' } });
    expect(store().past).toEqual([]);
    expect(store().save.kind).toBe('saved');
  });

  it('does not count a picture whose file is missing or changed, or a placeholder', async () => {
    load([asset('ok'), asset('gone'), asset('changed'), asset('stand-in', 'x', { placeholder: true })], { gone: 'missing', changed: 'changed' });
    pick('new.png');
    await importImages('copy');
    expect(sent[0]!.skipCopiesOf).toEqual([sum('ok')]);
  });

  it('Import anyway does nothing once another project is open', async () => {
    load([asset('alex')]);
    content = { 'copy.png': 'alex' };
    pick('copy.png');
    await importImages('copy');
    const { action } = toast()!;
    load([], {}, 'p2');
    await act(async () => action!.run());
    expect(sent).toHaveLength(1);
    expect(names()).toEqual([]);
  });

  it('Character Studio: a picked file the project already has can still be chosen', async () => {
    load([asset('alex'), asset('mia')]);
    content = { 'copy.png': 'mia' };
    pick('copy.png');
    const onPick = vi.fn();
    const router = createMemoryRouter([{ path: '/', element: <ImagePicker open title="Choose" multiple confirm="Use" onClose={() => undefined} onPick={onPick} /> }]);
    render(<RouterProvider router={router} />);
    fireEvent.click(screen.getByRole('button', { name: /alex\.png/ }));
    expect(screen.queryByText(/already in this project/)).toBeNull();
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Import images…' })));
    // The app's messages lie behind this dialog, so it says the result itself.
    expect(screen.getByText(/^Nothing new to import/).textContent).toContain('1 file is already in this project: copy.png (the same as mia.png).');
    fireEvent.click(screen.getByRole('button', { name: 'Use (2)' }));
    expect(onPick.mock.calls[0]![0].map((a: Asset) => a.id)).toEqual(['alex', 'mia']);
  });
});

describe('on the screen', () => {
  const show = () => render(<RouterProvider router={createMemoryRouter([{ path: '/', element: <><LibraryScreen /><ImportReportHost /></> }])} />);

  it('shows the count and Stop, keeps the import buttons busy, and gives the focus back', async () => {
    folder(many(20));
    let go: () => void = () => undefined;
    const real = vi.mocked(api.assets.import).getMockImplementation()!;
    vi.mocked(api.assets.import).mockImplementation(async (r) => {
      if (sent.length === 1) await new Promise<void>((done) => (go = done));
      return real(r);
    });
    show();
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Folder…' })));
    await screen.findByText('Importing 10 of 20');
    expect(screen.getByRole('progressbar', { name: 'Import progress' }).getAttribute('aria-valuenow')).toBe('50');
    for (const name of ['Browse…', 'Folder…']) expect(screen.getByRole('button', { name }).getAttribute('aria-busy')).toBe('true');
    const stop = screen.getByRole('button', { name: 'Stop' });
    stop.focus();
    fireEvent.click(stop);
    expect(screen.getByRole('button', { name: 'Stopping…' })).toBeTruthy();
    await act(async () => go());
    await waitFor(() => expect(screen.queryByRole('progressbar')).toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Browse…' })));
    expect(names()).toHaveLength(20);
  });

  it('is spoken at the start and at each quarter, not for every file', () => {
    render(<ImportProgress />);
    const heard: string[] = [];
    for (let done = 0; done <= 8; done++) {
      act(() => useImportStore.setState({ progress: { done, total: 8, stopping: false } }));
      const now = screen.getByRole('status').textContent!;
      if (heard.at(-1) !== now) heard.push(now);
    }
    expect(heard).toEqual(['Importing 8 files', 'Importing, 25% done', 'Importing, 50% done', 'Importing, 75% done', 'Importing, 100% done']);
    act(() => useImportStore.setState({ progress: null }));
    expect(screen.getByRole('status').textContent).toBe('');
  });

  it('the editor shows the count above every panel of the rail', () => {
    act(() => useImportStore.setState({ progress: { done: 3, total: 8, stopping: false } }));
    render(<RouterProvider router={createMemoryRouter([{ path: '/', element: <AssetPanel doc={store().doc!} session={store().session!} /> }])} />);
    for (const rail of ['media', 'characters', 'backgrounds', 'objects', 'audio', 'text'] as const) {
      act(() => useEditorStore.getState().setRail(rail));
      expect(screen.getByText('Importing 3 of 8'), rail).toBeTruthy();
      expect(screen.getByRole('button', { name: 'Stop' }), rail).toBeTruthy();
    }
  });

  it('after Stop with refused files, the list offers Undo', async () => {
    bad = new Set(['0.png']);
    folder(many(30));
    before(2, () => useImportStore.getState().stop());
    show();
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Folder…' })));
    await screen.findByRole('dialog', { name: 'Stopped. 19 of 30 imported.' });
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Undo the import' })));
    expect(names()).toEqual([]);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('closing the app during an import asks first', async () => {
    const quit = async (answer: string) => {
      const ask = vi.mocked(api.app.onBeforeQuit).mock.calls.at(-1)![0] as (e: { tasks?: number }) => Promise<void>;
      let done: Promise<void>;
      act(() => void (done = ask({})));
      const question = await screen.findByRole('dialog', { name: 'An import is still running' });
      expect(question.textContent).toContain('nothing from it is added to the project');
      fireEvent.click(screen.getByRole('button', { name: answer }));
      await act(() => done);
    };
    vi.mocked(api.app.quit).mockResolvedValue(ok(null) as never);
    render(<RouterProvider router={createMemoryRouter([{ path: '/', element: <ProjectRuntime /> }])} />);
    act(() => useImportStore.setState({ progress: { done: 3, total: 8, stopping: false } }));
    await quit('Keep working');
    expect(api.app.quit).toHaveBeenLastCalledWith({ proceed: false });
    await quit('Close anyway');
    expect(api.app.quit).toHaveBeenLastCalledWith({ proceed: true });
  });

  it('one file shows no count', async () => {
    pick('a.png');
    let during: Element | null = null;
    const real = vi.mocked(api.assets.import).getMockImplementation()!;
    vi.mocked(api.assets.import).mockImplementation(async (r) => {
      await new Promise((done) => setTimeout(done, 5));
      during = document.querySelector('[role="progressbar"]');
      return real(r);
    });
    show();
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Browse…' })));
    await waitFor(() => expect(names()).toEqual(['a.png']));
    expect(during).toBeNull();
  });

  it('lists every refused file with its reason until it is closed, with the copies and the counts below', async () => {
    load([asset('alex')]);
    bad = new Set(['broken.png']);
    content = { 'copy.png': 'alex' };
    folder(['good.png', 'broken.png', 'copy.png'], { others: 1 });
    show();
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Folder…' })));
    const dialog = await screen.findByRole('dialog', { name: 'Imported 1 of 3' });
    expect(screen.getByRole('list', { name: 'Files not imported' }).textContent).toBe('broken.png: The image data is damaged.');
    expect(dialog.textContent).toContain('This file was not imported:');
    expect(dialog.textContent).toContain('1 file is already in this project: copy.png (the same as alex.png).');
    expect(dialog.textContent).toContain('1 file of other types was skipped.');
    expect(useToastStore.getState().toasts).toEqual([]);
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Import copies anyway' })));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(names()).toEqual(['alex.png', 'good.png', 'copy.png']);
  });
});
