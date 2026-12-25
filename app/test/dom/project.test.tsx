// M1 renderer: the project store (DEV-043), save and close flows (DEV-044), New project and recent
// projects (DEV-045), and the Asset Library (DEV-070 subset). Main is replaced by fakeApi.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { HISTORY_LIMIT, assetUses, commands, createProjectStore, useProjectStore } from '../../src/renderer/state/projectStore';
import { autosaveTick, closeProject, commandToast, saveProject, undoCommand } from '../../src/renderer/state/projectActions';
import { importImages, useImportStore } from '../../src/renderer/state/importFiles';
import { ProjectChip } from '../../src/renderer/shell/ProjectChip';
import { useToastStore } from '../../src/renderer/state/toastStore';
import { useConfirmStore } from '../../src/renderer/state/confirmStore';
import { NewProjectDialog } from '../../src/renderer/features/home/NewProjectDialog';
import { RecentProjects } from '../../src/renderer/features/home/RecentProjects';
import { LibraryScreen } from '../../src/renderer/features/library/LibraryScreen';
import { NEW_PROJECT_DEFAULTS, TIMEBASE, appError, serializeProject, newProjectDocument, ok, type Asset, type MsApi, type OpenedProject, type RecentView } from '../../src/shared/schema';
import { fakeApi } from './fakeApi';

const NOW = '2026-12-12T10:00:00.000Z';
const GRANT = { token: 'A'.repeat(22), kind: 'folder' as const, displayName: 'Projects', purpose: 'project' as const };
const FILE = { token: 'B'.repeat(22), kind: 'openFile' as const, displayName: 'cat.png', purpose: 'import' as const };

function opened(over: Partial<OpenedProject> = {}): OpenedProject {
  return {
    projectId: 'p1',
    displayName: 'Demo',
    session: 'abcdefghijklmnop',
    document: newProjectDocument({ ids: { project: 'p1', scene: 's1', camera: 'c1' }, name: 'Demo', settings: NEW_PROJECT_DEFAULTS.settings, now: NOW, appVersion: '0.1.0' }),
    revision: 0,
    availability: {},
    ...over,
  };
}

function asset(id: string, over: Partial<Asset> = {}): Asset {
  return {
    id,
    kind: 'image',
    name: `${id}.png`,
    storage: 'copied',
    path: `assets/images/${id}.png`,
    sizeBytes: 2048,
    sha256: 'a'.repeat(64),
    mime: 'image/png',
    image: { width: 64, height: 32, hasAlpha: true },
    origin: { kind: 'import' },
    importedAt: NOW,
    ...over,
  };
}

let api: MsApi;
function install(a: MsApi = fakeApi()) {
  api = a;
  Object.defineProperty(window, 'msApi', { value: a, configurable: true });
}
const toasts = () => useToastStore.getState().toasts;

beforeEach(() => {
  install();
  useProjectStore.getState().unload();
  useToastStore.getState().clear();
  useConfirmStore.setState({ current: null });
});
afterEach(() => vi.restoreAllMocks());

describe('project store (DEV-043)', () => {
  it('applies named commands, undoes and redoes them, and counts revisions', () => {
    const s = createProjectStore();
    s.getState().load(opened());
    expect(s.getState().save).toEqual({ kind: 'saved', at: null });
    expect(s.getState().apply('Import a', commands.addAssets([asset('a')]))).toBe(true);
    expect(s.getState().revision).toBe(1);
    expect(s.getState().save.kind).toBe('unsaved');
    expect(s.getState().undo()).toBe('Import a');
    expect(s.getState().doc?.entities.assets).toEqual({});
    expect(s.getState().redo()).toBe('Import a');
    expect(s.getState().doc?.entities.assets.a?.name).toBe('a.png');
    expect(s.getState().revision).toBe(3);
    expect(s.getState().redo()).toBeNull();
  });
  it('ignores a command that changes nothing, and a new edit clears redo', () => {
    const s = createProjectStore();
    s.getState().load(opened());
    expect(s.getState().apply('nothing', () => undefined)).toBe(false);
    expect(s.getState().past).toHaveLength(0);
    s.getState().apply('Import a', commands.addAssets([asset('a')]));
    s.getState().undo();
    s.getState().apply('Import b', commands.addAssets([asset('b')]));
    expect(s.getState().future).toHaveLength(0);
  });
  it(`keeps at most ${HISTORY_LIMIT} undo steps`, () => {
    const s = createProjectStore();
    s.getState().load(opened());
    s.getState().apply('Import a', commands.addAssets([asset('a')]));
    for (let i = 0; i < HISTORY_LIMIT + 5; i++) s.getState().apply(`Rename ${i}`, commands.renameAsset('a', `n${i}`));
    expect(s.getState().past).toHaveLength(HISTORY_LIMIT);
  });
  it('a save of an older revision leaves the project unsaved; stamp adds no history', () => {
    const s = createProjectStore();
    s.getState().load(opened());
    s.getState().apply('Import a', commands.addAssets([asset('a')]));
    s.getState().setSaving();
    s.getState().apply('Rename', commands.renameAsset('a', 'b'));
    expect(s.getState().save.kind).toBe('saving');
    s.getState().setSaved(1, NOW);
    expect(s.getState().save.kind).toBe('unsaved');
    s.getState().stamp(NOW, '9.9.9');
    expect(s.getState().past).toHaveLength(2);
    expect(s.getState().doc?.appVersion).toBe('9.9.9');
    s.getState().setSaved(2, NOW);
    expect(s.getState().save).toEqual({ kind: 'saved', at: NOW });
  });
  it('deleting an asset removes its audio clips, and undo restores both exactly', () => {
    const s = createProjectStore();
    const o = opened();
    const before = structuredClone(o.document);
    before.entities.assets.a = asset('a');
    s.getState().load({ ...o, document: before });
    expect(assetUses(before, 'a')).toEqual([]);
    s.getState().apply('Delete a', commands.deleteAsset('a'));
    expect(s.getState().doc?.entities.assets.a).toBeUndefined();
    s.getState().undo();
    expect(s.getState().doc).toEqual(before);
  });
});

describe('save and close (DEV-044)', () => {
  it('saves the current revision and shows Saved', async () => {
    useProjectStore.getState().load(opened());
    useProjectStore.getState().apply('Import a', commands.addAssets([asset('a')]));
    vi.mocked(api.project.save).mockResolvedValue(ok({ savedRevision: 1, savedAt: NOW }) as never);
    const [a, b] = await Promise.all([saveProject(), saveProject()]);
    expect(a && b).toBe(true);
    expect(api.project.save).toHaveBeenCalledTimes(1);
    expect(vi.mocked(api.project.save).mock.calls[0]![0]).toMatchObject({ projectId: 'p1', revision: 1 });
    expect(useProjectStore.getState().save).toEqual({ kind: 'saved', at: NOW });
  });
  it('a failed save keeps the changes, says why, and offers Retry', async () => {
    useProjectStore.getState().load(opened());
    useProjectStore.getState().apply('Import a', commands.addAssets([asset('a')]));
    vi.mocked(api.project.save).mockResolvedValue({ ok: false, error: appError('E_IO', { message: 'The disk is full.' }) } as never);
    expect(await saveProject()).toBe(false);
    expect(useProjectStore.getState().save).toEqual({ kind: 'failed', reason: 'The disk is full.' });
    expect(useProjectStore.getState().doc?.entities.assets.a).toBeDefined();
    expect(toasts().at(-1)).toMatchObject({ tone: 'error', title: 'Save failed', action: { label: 'Retry' } });
  });
  it('closing with unsaved changes asks first; Cancel keeps the project open', async () => {
    useProjectStore.getState().load(opened());
    useProjectStore.getState().apply('Import a', commands.addAssets([asset('a')]));
    const closing = closeProject();
    await waitFor(() => expect(useConfirmStore.getState().current?.title).toBe('Save changes first?'));
    useConfirmStore.getState().answer('cancel');
    expect(await closing).toBe(false);
    expect(useProjectStore.getState().projectId).toBe('p1');
    expect(api.project.close).not.toHaveBeenCalled();
  });
  it("Don't save closes without saving", async () => {
    useProjectStore.getState().load(opened());
    useProjectStore.getState().apply('Import a', commands.addAssets([asset('a')]));
    const closing = closeProject();
    await waitFor(() => expect(useConfirmStore.getState().current).not.toBeNull());
    useConfirmStore.getState().answer('discard');
    expect(await closing).toBe(true);
    expect(api.project.save).not.toHaveBeenCalled();
    expect(api.project.close).toHaveBeenCalledWith({ projectId: 'p1' });
    expect(useProjectStore.getState().projectId).toBeNull();
  });
});

describe('save state in the header (PROJ-03 AC3)', () => {
  it('shows Saved, Unsaved changes, Saving… and Save failed with Retry', async () => {
    useProjectStore.getState().load(opened());
    render(
      <MemoryRouter>
        <ProjectChip />
      </MemoryRouter>,
    );
    const chip = () => document.querySelector('[data-save-state]')!;
    expect(chip().getAttribute('data-save-state')).toBe('saved');
    act(() => void useProjectStore.getState().apply('Import a', commands.addAssets([asset('a')])));
    expect(chip().textContent).toMatch(/Unsaved/);
    act(() => useProjectStore.getState().setSaving());
    expect(chip().textContent).toMatch(/Saving/);
    act(() => useProjectStore.getState().setSaveFailed('The disk is full.'));
    expect(chip().textContent).toMatch(/failed/i);
    expect(screen.getByRole('button', { name: 'Retry' })).toBeTruthy();
  });
  it('the project menu opens with focus inside, moves with arrows and closes with Esc', () => {
    useProjectStore.getState().load(opened());
    render(
      <MemoryRouter>
        <ProjectChip />
      </MemoryRouter>,
    );
    const opener = screen.getByRole('button', { name: 'Project actions' });
    opener.focus();
    fireEvent.click(opener);
    const items = screen.getAllByRole('menuitem');
    expect(document.activeElement).toBe(items[0]);
    fireEvent.keyDown(items[0]!, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(items[1]);
    fireEvent.keyDown(items[1]!, { key: 'End' });
    expect(document.activeElement).toBe(items.at(-1));
    fireEvent.keyDown(items.at(-1)!, { key: 'Escape' });
    expect(screen.queryByRole('menu')).toBeNull();
    expect(document.activeElement).toBe(opener);
  });
});

describe('recovery offer (PROJ-04)', () => {
  it('blocks Save and autosave until the user answers, so the offered copy is not lost', async () => {
    useProjectStore.getState().load(opened({ recovery: { snapshotAt: NOW } }));
    useProjectStore.getState().apply('Import a', commands.addAssets([asset('a')]));
    expect(await saveProject()).toBe(false);
    await autosaveTick();
    expect(api.project.save).not.toHaveBeenCalled();
    expect(api.project.recovery.snapshot).not.toHaveBeenCalled();
    expect(toasts().at(-1)?.title).toBe('Answer the recovery question first');
  });
});

describe('Undo in a toast', () => {
  const newest = () => useProjectStore.getState().past.at(-1)!.id;
  const assetIds = () => Object.keys(useProjectStore.getState().doc!.entities.assets).sort();
  it('undoes its own command only while it is still the latest (REQ-06; Q5)', () => {
    useProjectStore.getState().load(opened());
    useProjectStore.getState().apply('Import a', commands.addAssets([asset('a')]));
    const importA = newest();
    useProjectStore.getState().apply('Import b', commands.addAssets([asset('b')]));
    undoCommand(importA);
    expect(assetIds()).toEqual(['a', 'b']);
    expect(toasts().at(-1)).toMatchObject({ title: 'Later changes came after it', detail: 'Use Undo in the header to step back.' });
    undoCommand(newest());
    expect(assetIds()).toEqual(['a']);
  });
  it('a command that changed nothing gets no Undo, so it never reverts an earlier one', () => {
    useProjectStore.getState().load(opened());
    useProjectStore.getState().apply('Import a', commands.addAssets([asset('a')]));
    expect(useProjectStore.getState().apply('Nothing', () => undefined)).toBe(false);
    commandToast({ tone: 'info', title: 'Nothing changed' });
    expect(toasts().at(-1)).not.toHaveProperty('undo');
    useProjectStore.getState().apply('Import b', commands.addAssets([asset('b')]));
    commandToast({ tone: 'info', title: 'Imported b' });
    expect(toasts().at(-1)?.undo).toBe(newest());
  });
  it('refuses an entry already undone with Ctrl+Z, and binds again after Redo', () => {
    useProjectStore.getState().load(opened());
    useProjectStore.getState().apply('Import a', commands.addAssets([asset('a')]));
    const importA = newest();
    useProjectStore.getState().undo();
    undoCommand(importA);
    expect(toasts().at(-1)?.title).toBe('Already undone');
    expect(assetIds()).toEqual([]);
    // Redo puts the same entry back on top: its toast's Undo works again.
    useProjectStore.getState().redo();
    expect(newest()).toBe(importA);
    undoCommand(importA);
    expect(assetIds()).toEqual([]);
  });
});

describe('New project dialog (PROJ-01)', () => {
  const show = (onCreated = vi.fn()) => {
    render(<NewProjectDialog open onClose={() => undefined} onCreated={onCreated} />);
    return onCreated;
  };
  it('asks for a folder and a valid name before it creates anything', async () => {
    show();
    fireEvent.change(screen.getByDisplayValue('Untitled project'), { target: { value: 'bad:name' } });
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Create project' })));
    expect(screen.getByText('Choose where to save the project.')).toBeTruthy();
    expect(screen.getByRole('textbox', { name: /Project name/ }).getAttribute('aria-invalid')).toBe('true');
    expect(api.project.create).not.toHaveBeenCalled();
  });
  it('refuses a custom size outside 16–7680 × 16–4320', async () => {
    show();
    fireEvent.click(screen.getByRole('radio', { name: /Custom/ }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Width' }), { target: { value: '9000' } });
    expect(screen.getByText(/Width must be 16–7680 px/)).toBeTruthy();
  });
  it('AI, script and template modes are disabled with a reason', () => {
    show();
    for (const name of [/Create with AI prompt/, /Create from script/, /Create from template/])
      expect(screen.getByRole('button', { name }).getAttribute('aria-disabled')).toBe('true');
  });
  it('creates the project with the chosen settings', async () => {
    vi.mocked(api.dialogs.chooseFolder).mockResolvedValue(ok(GRANT) as never);
    vi.mocked(api.project.create).mockResolvedValue(ok(opened()) as never);
    const onCreated = show();
    fireEvent.change(screen.getByDisplayValue('Untitled project'), { target: { value: 'My film' } });
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Browse' })));
    expect(screen.getByText('Projects')).toBeTruthy();
    fireEvent.click(screen.getByRole('radio', { name: /9:16/ }));
    fireEvent.change(screen.getByRole('combobox', { name: 'Frame rate' }), { target: { value: '24' } });
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Create project' })));
    expect(api.project.create).toHaveBeenCalledWith({
      folder: GRANT,
      name: 'My film',
      settings: { ...NEW_PROJECT_DEFAULTS.settings, width: 1080, height: 1920, fps: 24 },
    });
    expect(onCreated).toHaveBeenCalled();
    expect(useProjectStore.getState().projectId).toBe('p1');
  });
  it('shows main’s refusal next to the name', async () => {
    vi.mocked(api.dialogs.chooseFolder).mockResolvedValue(ok(GRANT) as never);
    vi.mocked(api.project.create).mockResolvedValue({ ok: false, error: appError('E_CONFLICT', { message: 'A project with this name is already there.', details: { field: 'name' } }) } as never);
    show();
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Browse' })));
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Create project' })));
    expect(screen.getByRole('alert').textContent).toBe('A project with this name is already there.');
  });
});

describe('recent projects (PROJ-02)', () => {
  const entries: RecentView[] = [
    { recentId: 'r1', projectId: 'p1', name: 'Alpha', folderName: 'Alpha.msproj', openedAt: NOW, status: 'ok' },
    { recentId: 'r2', projectId: 'p2', name: 'Beta', folderName: 'Beta.msproj', openedAt: NOW, status: 'missing' },
  ];
  const show = (query = '') => render(<RecentProjects query={query} onOpened={() => undefined} refreshKey={0} />);
  beforeEach(() => vi.mocked(api.recent.list).mockResolvedValue(ok(entries) as never));

  it('lists entries and marks a missing folder with Locate and Remove', async () => {
    show();
    const beta = (await screen.findByText('Beta')).closest('li')!;
    expect(beta.getAttribute('data-status')).toBe('missing');
    expect(within(beta).getByText('Folder not found. It was moved or deleted.')).toBeTruthy();
    expect(within(beta).getByRole('button', { name: 'Locate…' })).toBeTruthy();
    await act(async () => fireEvent.click(within(beta).getByRole('button', { name: 'Remove from list' })));
    expect(api.recent.remove).toHaveBeenCalledWith({ recentId: 'r2' });
  });
  it('filters by name', async () => {
    show('alp');
    await screen.findByText('Alpha');
    expect(screen.queryByText('Beta')).toBeNull();
  });
  it('says so when no name matches', async () => {
    show('zzz');
    expect(await screen.findByText('No projects match')).toBeTruthy();
  });
  it('Move to Trash shows an Undo that asks main to restore it', async () => {
    show();
    await screen.findByText('Alpha');
    fireEvent.click(screen.getByRole('button', { name: 'Actions for Alpha' }));
    await act(async () => fireEvent.click(screen.getByRole('menuitem', { name: 'Move to Trash…' })));
    expect(api.project.delete).toHaveBeenCalledWith({ recentId: 'r1' });
    const t = toasts().at(-1)!;
    expect(t).toMatchObject({ title: '“Alpha” moved to the Trash', action: { label: 'Undo' } });
    await act(async () => t.action!.run());
    expect(api.project.undoDelete).toHaveBeenCalledWith({ recentId: 'r1' });
  });
  it('rename checks the name before asking main', async () => {
    show();
    await screen.findByText('Alpha');
    fireEvent.click(screen.getByRole('button', { name: 'Actions for Alpha' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Rename…' }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Project name' }), { target: { value: 'CON' } });
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Rename' })));
    expect(screen.getByRole('alert')).toBeTruthy();
    expect(api.project.rename).not.toHaveBeenCalled();
    fireEvent.change(screen.getByRole('textbox', { name: 'Project name' }), { target: { value: 'Gamma' } });
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Rename' })));
    expect(api.project.rename).toHaveBeenCalledWith({ recentId: 'r1', name: 'Gamma' });
  });
});

describe('Asset Library (DEV-070 subset)', () => {
  const show = () =>
    render(
      <MemoryRouter>
        <LibraryScreen />
      </MemoryRouter>,
    );

  it('says no project is open', () => {
    show();
    expect(screen.getByText('No project is open')).toBeTruthy();
  });
  it('imports images, reports per-file failures, and undo removes them', async () => {
    useProjectStore.getState().load(opened());
    vi.mocked(api.dialogs.openFiles).mockResolvedValue(ok([FILE, { ...FILE, displayName: 'bad.gif' }]) as never);
    // A few files go to main one by one (DEV-240).
    vi.mocked(api.assets.import).mockImplementation((async ({ files }: { files: { displayName: string }[] }) =>
      ok(files[0]!.displayName === 'bad.gif' ? { assets: [], failures: [{ name: 'bad.gif', reason: 'This file type is not supported.' }], copies: [] } : { assets: [asset('cat')], failures: [], copies: [] })) as never);
    show();
    expect(screen.getByText('No images yet')).toBeTruthy();
    fireEvent.click(screen.getByRole('checkbox', { name: 'Link instead of copying' }));
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Browse…' })));
    expect(vi.mocked(api.assets.import).mock.calls[0]![0]).toMatchObject({ projectId: 'p1', mode: 'link' });
    expect(screen.getByText('cat.png')).toBeTruthy();
    expect(screen.getByText('Transparent')).toBeTruthy();
    // Refused files are in a list that stays until it is closed (DEV-240), no longer in a message.
    expect(useImportStore.getState().report).toMatchObject({ title: 'Imported 1 of 2', refused: [{ name: 'bad.gif', reason: 'This file type is not supported.' }] });
    act(() => void useProjectStore.getState().undo());
    expect(screen.queryByText('cat.png')).toBeNull();
  });
  it('a cancelled file dialog imports nothing', async () => {
    useProjectStore.getState().load(opened());
    await importImages('copy');
    expect(api.assets.import).not.toHaveBeenCalled();
  });
  it('renames in the inspector, refuses an empty name, and follows undo', () => {
    const o = opened();
    o.document.entities.assets.a = asset('a');
    useProjectStore.getState().load(o);
    show();
    fireEvent.click(screen.getByRole('button', { name: /a\.png/ }));
    const input = screen.getByRole('textbox', { name: 'Name' }) as HTMLInputElement;
    fireEvent.change(input, { target: { value: '   ' } });
    fireEvent.blur(input);
    expect(useProjectStore.getState().doc?.entities.assets.a?.name).toBe('a.png');
    expect(toasts().at(-1)?.title).toBe('Rename refused');
    fireEvent.change(input, { target: { value: 'Hero' } });
    fireEvent.blur(input);
    expect(useProjectStore.getState().doc?.entities.assets.a?.name).toBe('Hero');
    act(() => void useProjectStore.getState().undo());
    expect(input.value).toBe('a.png');
  });
  it('refuses to delete an asset a layer uses; otherwise deletes with Undo', () => {
    const o = opened();
    o.document.entities.assets.a = asset('a');
    o.document.entities.assets.b = asset('b');
    const layer = Object.values(o.document.entities.layers)[0]!;
    o.document.entities.layers.img = { ...layer, id: 'img', kind: 'object', name: 'Background', assetId: 'a' };
    useProjectStore.getState().load(o);
    show();
    fireEvent.click(screen.getByRole('button', { name: /a\.png/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(toasts().at(-1)).toMatchObject({ title: 'This asset is in use', detail: 'Remove it from Background first.' });
    expect(useProjectStore.getState().doc?.entities.assets.a).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: /b\.png/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(useProjectStore.getState().doc?.entities.assets.b).toBeUndefined();
    const t = toasts().at(-1)!;
    expect(t).toMatchObject({ title: 'Deleted “b.png”', undo: expect.any(Number) });
    // Choosing another asset is not a change: the toast's Undo still applies and brings back b.png's selection.
    fireEvent.click(screen.getAllByRole('button', { name: /a\.png/ }).find((b) => b.hasAttribute('aria-pressed'))!);
    act(() => undoCommand(t.undo!));
    expect(useProjectStore.getState().doc?.entities.assets.b).toBeDefined();
    // Undo selects it again (REQ-06 AC4; DEV-058).
    expect(screen.getAllByRole('button', { name: /b\.png/ }).filter((b) => b.getAttribute('aria-pressed') === 'true')).toHaveLength(1);
  });
  it('a refused delete changes nothing; Undo of a delete restores the project exactly, and a clip’s own image counts as a use (ASSET-03 AC3, DEV-161)', () => {
    const o = opened();
    o.document.entities.assets.a = asset('a');
    o.document.entities.assets.b = asset('b');
    o.document.entities.assets.c = asset('c');
    const layer = Object.values(o.document.entities.layers)[0]!;
    o.document.entities.layers.img = { ...layer, id: 'img', kind: 'object', name: 'Background', assetId: 'a' };
    o.document.order.visualRoot.push('img');
    o.document.entities.clips.k1 = { id: 'k1', layerId: 'img', start: 0, duration: TIMEBASE, assetId: 'c' };
    useProjectStore.getState().load(o);
    // As written to project.json (keys sorted: a map's insertion order carries no meaning).
    const docText = () => serializeProject(useProjectStore.getState().doc!);
    const before = docText();
    show();
    // Used by a layer, and used only by a clip: both refused, and the document is untouched.
    for (const [name, title] of [[/a\.png/, 'Background'], [/c\.png/, 'Background']] as const) {
      fireEvent.click(screen.getByRole('button', { name }));
      fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
      expect(toasts().at(-1)).toMatchObject({ title: 'This asset is in use', detail: `Remove it from ${title} first.` });
      expect(docText()).toBe(before);
    }
    // Unused: deleted, then Undo gives back the same record and the same project, field for field.
    const record = structuredClone(useProjectStore.getState().doc!.entities.assets.b);
    fireEvent.click(screen.getByRole('button', { name: /b\.png/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(useProjectStore.getState().doc?.entities.assets.b).toBeUndefined();
    act(() => undoCommand(toasts().at(-1)!.undo!));
    expect(useProjectStore.getState().doc?.entities.assets.b).toEqual(record);
    expect(docText()).toBe(before);
  });
  it('offers the other files found beside a relinked one, and relinks them in one undo step after the user confirms (KI-32)', async () => {
    const o = opened({ availability: { a: 'missing', b: 'missing' } });
    o.document.entities.assets.a = asset('a', { storage: 'linked', path: '/elsewhere/a.png' });
    o.document.entities.assets.b = asset('b', { storage: 'linked', path: '/elsewhere/b.png' });
    useProjectStore.getState().load(o);
    vi.mocked(api.dialogs.openFiles).mockResolvedValue(ok([{ ...FILE, purpose: 'relink' }]) as never);
    vi.mocked(api.assets.relink).mockResolvedValue(ok({ asset: asset('a', { storage: 'linked', path: '/found/a.png' }), match: 'same', alsoFound: [{ assetId: 'b', name: 'b.png', file: 'b.png' }], folder: '/found', offerId: 'offer-1' }) as never);
    vi.mocked(api.assets.relinkFound).mockResolvedValue(ok({ assets: [asset('b', { storage: 'linked', path: '/found/b.png' })], skipped: [] }) as never);
    show();
    fireEvent.click(screen.getByRole('button', { name: /a\.png/ }));
    const done = act(async () => fireEvent.click(screen.getByRole('button', { name: 'Relink…' })));
    await vi.waitFor(() => expect(useConfirmStore.getState().current?.title).toBe('Relink 1 more file?'));
    expect(api.assets.relinkFound).not.toHaveBeenCalled(); // nothing is granted before the user answers
    await act(async () => useConfirmStore.getState().answer('yes'));
    await done;
    expect(api.assets.relinkFound).toHaveBeenCalledWith({ projectId: 'p1', offerId: 'offer-1', assetIds: ['b'] });
    expect(useProjectStore.getState().availability.b).toBe('ok');
    expect(useProjectStore.getState().doc?.entities.assets.b?.path).toBe('/found/b.png');
  });
  it('relinks nothing more when the user answers Not now (KI-32)', async () => {
    const o = opened({ availability: { a: 'missing', b: 'missing' } });
    o.document.entities.assets.a = asset('a', { storage: 'linked', path: '/elsewhere/a.png' });
    useProjectStore.getState().load(o);
    vi.mocked(api.dialogs.openFiles).mockResolvedValue(ok([{ ...FILE, purpose: 'relink' }]) as never);
    vi.mocked(api.assets.relink).mockResolvedValue(ok({ asset: asset('a', { storage: 'linked', path: '/found/a.png' }), match: 'same', alsoFound: [{ assetId: 'b', name: 'b.png', file: 'b.png' }], folder: '/found', offerId: 'offer-1' }) as never);
    vi.mocked(api.assets.relinkFound).mockClear();
    show();
    fireEvent.click(screen.getByRole('button', { name: /a\.png/ }));
    const done = act(async () => fireEvent.click(screen.getByRole('button', { name: 'Relink…' })));
    await vi.waitFor(() => expect(useConfirmStore.getState().current).not.toBeNull());
    await act(async () => useConfirmStore.getState().answer('no'));
    await done;
    expect(api.assets.relinkFound).not.toHaveBeenCalled();
  });
  it('marks missing files and offers Relink', async () => {
    const o = opened({ availability: { a: 'missing' } });
    o.document.entities.assets.a = asset('a', { storage: 'linked', path: '/elsewhere/a.png' });
    useProjectStore.getState().load(o);
    vi.mocked(api.dialogs.openFiles).mockResolvedValue(ok([{ ...FILE, purpose: 'relink' }]) as never);
    vi.mocked(api.assets.relink).mockResolvedValue(ok({ asset: asset('a', { storage: 'linked', path: '/found/a.png' }), match: 'same', alsoFound: [], folder: null, offerId: null }) as never);
    show();
    expect(screen.getByText(/1 missing file\./)).toBeTruthy();
    expect(screen.getByText('Missing')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /a\.png/ }));
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Relink…' })));
    expect(api.assets.relink).toHaveBeenCalledWith({ projectId: 'p1', assetId: 'a', file: { ...FILE, purpose: 'relink' } });
    expect(useProjectStore.getState().availability.a).toBe('ok');
    expect(screen.queryByText(/missing file/)).toBeNull();
  });
});
