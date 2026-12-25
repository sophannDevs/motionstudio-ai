// DEV-063 (SCR-13; SYS-05 AC2; DEV-063 Q1 to Q6): Settings › Storage, Help & docs and About, rendered with a fake
// msApi whose folder and storage calls answer as main does (IPC-52, IPC-75, IPC-77).
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { RouterProvider, createMemoryRouter } from 'react-router';
import { routes } from '../../src/renderer/router';
import { fail, ok, type FolderCheck, type FolderKey, type Grant, type SettingsSnapshot, type StorageUsage } from '../../src/shared/schema';
import { useSettingsStore, watchSettings } from '../../src/renderer/state/settingsStore';
import { useUiStore } from '../../src/renderer/state/uiStore';
import { fakeApi } from './fakeApi';

const GiB = 1024 ** 3;
const GRANT: Grant = { token: 'A'.repeat(22), kind: 'folder', purpose: 'settingsFolder', displayName: 'Exports' };
const NO_FOLDERS = { projectsFolder: null, exportsFolder: null, libraryFolder: null };
let current: SettingsSnapshot;
let usage: StorageUsage;
let stop: () => void = () => undefined;

function install(opts: { folders?: Partial<SettingsSnapshot['settings']['storage']>; usage?: Partial<StorageUsage>; setFolderCheck?: FolderCheck; saved?: boolean } = {}) {
  current = { settings: { shortcuts: {}, storage: { ...NO_FOLDERS, ...opts.folders } }, save: 'saved', notice: null, seq: 0 };
  usage = { cacheBytes: 0, modelsBytes: 0, freeBytes: 200 * GiB, folders: NO_FOLDERS, ...opts.usage };
  const api = fakeApi();
  const settings = {
    ...api.settings,
    get: vi.fn(async () => ok(current)),
    setFolder: vi.fn(async (req: { key: FolderKey; folder: Grant | null }) => {
      const check = req.folder ? (opts.setFolderCheck ?? { state: 'ok' as const, freeBytes: 5 * GiB }) : null;
      const saved = opts.saved ?? true;
      if (saved) {
        current = { ...current, settings: { ...current.settings, storage: { ...current.settings.storage, [req.key]: req.folder ? { displayName: req.folder.displayName } : null } }, seq: current.seq + 1 };
        usage = { ...usage, folders: { ...usage.folders, [req.key]: check } };
      }
      return ok({ snapshot: current, saved, check });
    }),
  };
  const storage = {
    usage: vi.fn(async () => ok(usage)),
    clearCache: vi.fn(async () => {
      const removedBytes = usage.cacheBytes;
      usage = { ...usage, cacheBytes: 0 };
      return ok({ removedBytes });
    }),
  };
  const dialogs = { ...api.dialogs, chooseFolder: vi.fn(async () => ok(GRANT)) };
  const msApi = { ...api, settings, storage, dialogs };
  Object.defineProperty(window, 'msApi', { value: msApi, configurable: true });
  return msApi;
}

async function open(path: string) {
  stop = watchSettings();
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(<RouterProvider router={router} />);
  await screen.findByRole('heading', { level: 2 });
  return router;
}
const folderRow = (key: string) => document.querySelector<HTMLElement>(`[data-folder="${key}"]`)!;
async function click(el: Element) {
  await act(async () => {
    fireEvent.click(el);
  });
}

afterEach(() => {
  stop();
  useSettingsStore.setState({ status: 'loading', snapshot: null, error: null });
});

describe('Settings › Storage (SYS-05 AC2)', () => {
  it('has a row for the library folder, which says what it is for and that changing it moves nothing (DEV-230)', async () => {
    const api = install();
    await open('/settings/storage');
    expect(folderRow('libraryFolder').textContent).toContain('Where your templates are kept. Changing it does not move templates.');
    expect(folderRow('libraryFolder').textContent).toContain('Not set.');
    await click(within(folderRow('libraryFolder')).getByRole('button', { name: 'Choose library folder' }));
    expect(api.settings.setFolder).toHaveBeenCalledWith({ key: 'libraryFolder', folder: GRANT });
    await waitFor(() => expect(folderRow('libraryFolder').querySelector('[data-folder-state]')?.textContent).toBe('Ready · 5.0 GB free'));
    expect(within(folderRow('libraryFolder')).getByRole('button', { name: 'Clear library folder' })).toBeTruthy();
  });

  it('shows both dialog folders as not set, the cache as empty with Clear cache disabled, and the free space', async () => {
    const api = install();
    const router = await open('/settings/storage');
    expect(router.state.location.pathname).toBe('/settings/storage');
    expect(screen.getByRole('heading', { level: 2, name: 'Storage' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Storage' }).getAttribute('aria-current')).toBe('page');
    for (const key of ['projectsFolder', 'exportsFolder']) {
      expect(folderRow(key).textContent).toContain('Not set: the dialog starts where your system chooses.');
      expect(within(folderRow(key)).getByRole('button', { name: /^Choose / })).toBeTruthy();
    }
    await waitFor(() => expect(document.querySelector('[data-usage]')!.textContent).toBe('0 B of cache · 200.0 GB free on the app data disk'));
    const clear = screen.getByRole('button', { name: /Clear cache…/ });
    expect(clear.getAttribute('aria-disabled')).toBe('true');
    expect(document.getElementById(clear.getAttribute('aria-describedby') ?? '')?.textContent).toBe('Cache is already empty');
    expect(screen.getByText('Cache is empty.')).toBeTruthy();
    // DQ-06: no row without a feature.
    for (const hidden of [/AI models folder/, /Cache & temporary files folder/, /Delete cache older than/]) expect(screen.queryByText(hidden)).toBeNull();
    expect(api.storage.usage).toHaveBeenCalled();
  });

  it('chooses a folder through a settingsFolder grant and shows its name and check', async () => {
    const api = install();
    await open('/settings/storage');
    await click(within(folderRow('exportsFolder')).getByRole('button', { name: /^Choose / }));
    expect(api.dialogs.chooseFolder).toHaveBeenCalledWith({ purpose: 'settingsFolder' });
    expect(api.settings.setFolder).toHaveBeenCalledWith({ key: 'exportsFolder', folder: GRANT });
    await waitFor(() => expect(folderRow('exportsFolder').querySelector('[data-folder-name]')?.textContent).toBe('Exports'));
    await waitFor(() => expect(folderRow('exportsFolder').querySelector('[data-folder-state]')?.textContent).toBe('Ready · 5.0 GB free'));
    expect(within(folderRow('exportsFolder')).getByRole('button', { name: 'Change exports folder' })).toBeTruthy();
    expect(folderRow('projectsFolder').textContent).toContain('Not set');
  });

  it('says why a folder was not saved, and keeps the setting', async () => {
    install({ saved: false, setFolderCheck: { state: 'notWritable', freeBytes: 9 * GiB } });
    await open('/settings/storage');
    await click(within(folderRow('projectsFolder')).getByRole('button', { name: /^Choose / }));
    expect((await within(folderRow('projectsFolder')).findByRole('alert')).textContent).toBe('That folder was not saved: MotionStudio AI cannot write to it.');
    expect(folderRow('projectsFolder').textContent).toContain('Not set');
  });

  it('shows each set folder’s state from the check: missing, not writable, low space', async () => {
    install({
      folders: { projectsFolder: { displayName: 'Projects' }, exportsFolder: { displayName: 'Exports' } },
      usage: { folders: { ...NO_FOLDERS, projectsFolder: { state: 'missing', freeBytes: null }, exportsFolder: { state: 'lowSpace', freeBytes: 512 * 1024 ** 2 } } },
    });
    await open('/settings/storage');
    await waitFor(() => expect(folderRow('projectsFolder').querySelector('[data-folder-state]')?.textContent).toBe('Folder not found. Choose it again, or choose another.'));
    expect(folderRow('exportsFolder').querySelector('[data-folder-state]')?.textContent).toBe('Less than 1.0 GB free · 512.0 MB free');
    expect(folderRow('projectsFolder').querySelector('.text-error-text')).toBeTruthy();
    expect(folderRow('exportsFolder').querySelector('.text-warning-text')).toBeTruthy();
  });

  it('clears a folder', async () => {
    const api = install({ folders: { projectsFolder: { displayName: 'Projects' } }, usage: { folders: { ...NO_FOLDERS, projectsFolder: { state: 'ok', freeBytes: 3 * GiB } } } });
    await open('/settings/storage');
    await click(within(folderRow('projectsFolder')).getByRole('button', { name: 'Clear projects folder' }));
    expect(api.settings.setFolder).toHaveBeenCalledWith({ key: 'projectsFolder', folder: null });
    await waitFor(() => expect(folderRow('projectsFolder').textContent).toContain('Not set'));
  });

  it('asks before clearing the cache; Cancel keeps it, Clear cache removes it', async () => {
    const api = install({ usage: { cacheBytes: 3 * 1024 ** 2 } });
    await open('/settings/storage');
    const open1 = await screen.findByRole('button', { name: /Clear cache…/ });
    await waitFor(() => expect(open1.getAttribute('aria-disabled')).toBeNull());
    await click(open1);
    const ask = screen.getByRole('alertdialog', { name: 'Clear cache' });
    expect(ask.textContent).toContain('Delete 3.0 MB of cached previews and temporary files?');
    await waitFor(() => expect(document.activeElement).toBe(within(ask).getByRole('button', { name: 'Cancel' })));
    await click(within(ask).getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(api.storage.clearCache).not.toHaveBeenCalled();
    await click(screen.getByRole('button', { name: /Clear cache…/ }));
    await click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Clear cache' }));
    expect(api.storage.clearCache).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(screen.getAllByRole('status').some((e) => e.textContent === 'Cache cleared · 3.0 MB freed')).toBe(true));
    await waitFor(() => expect(screen.getByText('Cache is empty.')).toBeTruthy());
  });

  it('closes the confirmation with Escape and returns focus to Clear cache…; a failed clear is an alert', async () => {
    const api = install({ usage: { cacheBytes: 2048 } });
    api.storage.clearCache.mockResolvedValue(fail('E_IO', { message: 'The cache could not be cleared.' }) as never);
    await open('/settings/storage');
    const trigger = await screen.findByRole('button', { name: /Clear cache…/ });
    await waitFor(() => expect(trigger.getAttribute('aria-disabled')).toBeNull());
    await click(trigger);
    const ask = screen.getByRole('alertdialog', { name: 'Clear cache' });
    await act(async () => {
      fireEvent.keyDown(within(ask).getByRole('button', { name: 'Cancel' }), { key: 'Escape' });
    });
    expect(screen.queryByRole('alertdialog')).toBeNull();
    await waitFor(() => expect(document.activeElement).toBe(trigger));
    await click(trigger);
    await click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Clear cache' }));
    await waitFor(() => expect(screen.getAllByRole('alert').some((e) => e.textContent === 'The cache could not be cleared.')).toBe(true));
  });

  it('keeps a low-space folder, with its warning (DEV-063 Q4)', async () => {
    install({ setFolderCheck: { state: 'lowSpace', freeBytes: 100 * 1024 ** 2 } });
    await open('/settings/storage');
    await click(within(folderRow('projectsFolder')).getByRole('button', { name: /^Choose / }));
    await waitFor(() => expect(folderRow('projectsFolder').querySelector('[data-folder-state]')?.textContent).toBe('Less than 1.0 GB free · 100.0 MB free'));
    expect(folderRow('projectsFolder').querySelector('[data-folder-name]')?.textContent).toBe('Exports');
  });

  it('shows the error when usage cannot be read', async () => {
    const api = install({ folders: { projectsFolder: { displayName: 'Projects' } } });
    api.storage.usage.mockResolvedValue(fail('E_INTERNAL', { message: 'Storage could not be measured.' }) as never);
    await open('/settings/storage');
    await waitFor(() => expect(document.querySelector('[data-usage]')!.textContent).toBe('Storage could not be measured.'));
    expect(folderRow('projectsFolder').textContent).toContain('Not checked: storage could not be measured.');
    api.storage.usage.mockResolvedValue(ok(usage) as never);
    await click(screen.getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(document.querySelector('[data-usage]')!.textContent).toContain('free on the app data disk'));
  });
});

describe('Settings › Help & docs and About (DEV-063 Q6)', () => {
  it('Help opens Keyboard shortcuts, and shows no article search or problem report', async () => {
    install();
    const router = await open('/settings/help');
    expect(screen.getByRole('heading', { level: 2, name: 'Help & docs' })).toBeTruthy();
    expect(screen.queryByRole('searchbox')).toBeNull();
    expect(screen.queryByText(/Report a problem/)).toBeNull();
    await click(screen.getByRole('link', { name: /Keyboard shortcuts.*See every shortcut/ }));
    expect(router.state.location.pathname).toBe('/settings/shortcuts');
  });

  it('About shows the real versions and opens the licences through IPC-04, with no update check', async () => {
    useUiStore.setState({ appInfo: { appVersion: '0.2.0', contractVersion: 1, platform: 'darwin', electron: '45.7.0', chrome: '140.0.0', node: '24.23.0', autosaveSeconds: 120 } as never });
    const api = install();
    await open('/settings/about');
    const dl = document.querySelector('[data-about]')!;
    expect(Array.from(dl.querySelectorAll('dd')).map((d) => d.textContent)).toEqual(['0.2.0', '45.7.0', '140.0.0', 'macOS']);
    expect(screen.queryByRole('button', { name: /Check for updates/ })).toBeNull();
    await click(screen.getByRole('button', { name: /Electron licence/ }));
    expect(api.shell.openExternal).toHaveBeenCalledWith({ linkId: 'licence.electron' });
    useUiStore.setState({ appInfo: null });
  });

  it('still sends an unbuilt section to Keyboard shortcuts', async () => {
    install();
    const router = await open('/settings/general');
    expect(router.state.location.pathname).toBe('/settings/shortcuts');
  });
});
