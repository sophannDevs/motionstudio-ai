// DEV-213 (CHAR-13): the Export dialog and the Import button, on their own. Main's file work is in
// unit/characterPackage.test.ts; here the bridge is replaced.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { RouterProvider, createMemoryRouter } from 'react-router';
import { ExportCharacter, ImportCharacter } from '../../src/renderer/features/characters/CharacterPackages';
import { useConfirmStore } from '../../src/renderer/state/confirmStore';
import { undoProject } from '../../src/renderer/state/projectActions';
import { useProjectStore } from '../../src/renderer/state/projectStore';
import { useToastStore } from '../../src/renderer/state/toastStore';
import { createCharacter } from '../../src/shared/commands';
import { NEW_PROJECT_DEFAULTS, newProjectDocument, validateProject, type Asset, type OpenedProject } from '../../src/shared/schema';
import { fakeApi } from './fakeApi';

const NOW = '2026-12-23T10:00:00.000Z';
const image = (id: string): Asset => ({ id, kind: 'image', name: `${id}.png`, storage: 'copied', path: `assets/images/${id}.png`, sizeBytes: 100, sha256: 'a'.repeat(64), mime: 'image/png', image: { width: 20, height: 40, hasAlpha: true }, origin: { kind: 'import' }, importedAt: NOW });
const store = () => useProjectStore.getState();
const toasts = () => useToastStore.getState().toasts;
const names = () => Object.values(store().doc!.entities.characters).map((c) => c.name);
const grant = (purpose: 'characterExport' | 'characterImport') => ({ ok: true as const, value: { token: 'A'.repeat(22), kind: 'folder' as const, displayName: 'out', purpose } });

let api: ReturnType<typeof fakeApi>;
let chooseFolder: ReturnType<typeof vi.fn>;
let exportPackage: ReturnType<typeof vi.fn>;
let importPackage: ReturnType<typeof vi.fn>;

beforeEach(() => {
  chooseFolder = vi.fn(async ({ purpose }) => grant(purpose));
  exportPackage = vi.fn(async () => ({ ok: true, value: { folderName: 'Kim.mscharacter', images: 1 } }));
  importPackage = vi.fn(async () => ({ ok: true, value: { character: { id: 'char-new', name: 'Kim', kind: 'static', speakerColor: '#9DB8FF', imageAssetId: 'a-new' }, assets: [image('a-new')], note: 'By me' } }));
  api = fakeApi();
  Object.assign(api.dialogs, { chooseFolder });
  Object.assign(api.characters, { exportPackage, importPackage });
  Object.defineProperty(window, 'msApi', { value: api, configurable: true });
  const document = newProjectDocument({ ids: { project: 'p1', scene: 's1', camera: 'cam' }, name: 'T', settings: structuredClone(NEW_PROJECT_DEFAULTS.settings) as never, now: NOW, appVersion: '0.1.0' });
  document.entities.assets['a1'] = image('a1');
  store().unload();
  store().load({ projectId: 'p1', displayName: 'T', session: 'abcdefabcdefabcd', document, revision: 0, availability: { a1: 'ok' } } as OpenedProject);
  store().apply('New', createCharacter({ id: 'kim', name: 'Kim', kind: 'static', asset: image('a1'), speakerColor: '#9DB8FF', rootPartId: 'root' }));
  useToastStore.getState().clear();
  useConfirmStore.setState({ current: null });
});

const show = () => {
  const router = createMemoryRouter([{ path: '*', element: (
    <>
      <ExportCharacter c={store().doc!.entities.characters['kim']!} />
      <ImportCharacter />
    </>
  ) }]);
  render(<RouterProvider router={router} />);
  return router;
};
const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

describe('Export character…', () => {
  it('asks for a note, then a location, and sends the character', async () => {
    show();
    click('Export character…');
    fireEvent.change(screen.getByLabelText('Source and rights (optional)'), { target: { value: '  Drawn by me  ' } });
    click('Choose location…');
    await waitFor(() => expect(toasts().map((t) => t.title)).toContain('Saved Kim.mscharacter'));
    expect(chooseFolder).toHaveBeenCalledWith({ purpose: 'characterExport' });
    expect(exportPackage.mock.calls[0]![0]).toMatchObject({ projectId: 'p1', note: 'Drawn by me', character: { id: 'kim', name: 'Kim' }, images: { a1: 'a'.repeat(64) } });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('stays open with the note when no folder is chosen, and shows the reason when it is refused', async () => {
    show();
    click('Export character…');
    const note = screen.getByLabelText('Source and rights (optional)');
    fireEvent.change(note, { target: { value: 'Mine' } });
    chooseFolder.mockResolvedValueOnce({ ok: true, value: null });
    click('Choose location…');
    await waitFor(() => expect(chooseFolder).toHaveBeenCalledTimes(1));
    expect(exportPackage).not.toHaveBeenCalled();
    expect((note as HTMLTextAreaElement).value).toBe('Mine');
    exportPackage.mockResolvedValueOnce({ ok: false, error: { code: 'E_CONFLICT', message: 'A character with that name is already saved in this folder.' } });
    click('Choose location…');
    expect((await screen.findByRole('alert')).textContent).toMatch(/already saved/);
  });
});

describe('Import…', () => {
  it('adds the character as one undo step, opens it and shows the note', async () => {
    const router = show();
    click('Import character…');
    await waitFor(() => expect(router.state.location.pathname).toContain('char-new'));
    expect(chooseFolder).toHaveBeenCalledWith({ purpose: 'characterImport' });
    expect(names()).toEqual(['Kim', 'Kim 2']); // the name was taken
    expect(store().availability['a-new']).toBe('ok');
    expect(validateProject(store().doc).ok).toBe(true);
    expect(toasts().at(-1)).toMatchObject({ title: '“Kim 2” imported', undo: expect.any(Number) });
    expect(useConfirmStore.getState().current?.body).toContain('By me');
    undoProject();
    expect(names()).toEqual(['Kim']);
    expect(store().doc!.entities.assets['a-new']).toBeUndefined();
  });

  it('adds nothing and gives the reason when the folder is refused', async () => {
    show();
    importPackage.mockResolvedValueOnce({ ok: false, error: { code: 'E_CORRUPT', message: 'The package has a link in it. Links are not allowed.' } });
    click('Import character…');
    await waitFor(() => expect(toasts().map((t) => t.detail)).toContain('The package has a link in it. Links are not allowed.'));
    expect(names()).toEqual(['Kim']);
  });

  it('adds nothing when another project is opened meanwhile', async () => {
    show();
    importPackage.mockImplementationOnce(async () => {
      useProjectStore.setState({ projectId: 'p2' });
      return { ok: true, value: { character: { id: 'char-new', name: 'Kim', kind: 'static', speakerColor: '#9DB8FF', imageAssetId: 'a-new' }, assets: [image('a-new')] } };
    });
    click('Import character…');
    await waitFor(() => expect(importPackage).toHaveBeenCalled());
    expect(names()).toEqual(['Kim']);
  });
});
