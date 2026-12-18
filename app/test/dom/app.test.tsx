// Shell, navigation, state, startup check and error boundary, rendered with a fake msApi.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { RouterProvider, createMemoryRouter } from 'react-router';
import { routes } from '../../src/renderer/router';
import { ErrorBoundary } from '../../src/renderer/ErrorBoundary';
import { createUiStore, useUiStore } from '../../src/renderer/state/uiStore';
import { App } from '../../src/renderer/App';
import { SCREENS } from '../../src/renderer/shell/screens';
import { appError, ok } from '../../src/shared/schema';
import { INFO, fakeApi } from './fakeApi';

let written: unknown[] = [];

function installApi(info: unknown = ok(INFO)) {
  written = [];
  const api = fakeApi({ info, write: (m) => void written.push(m) });
  Object.defineProperty(window, 'msApi', { value: api, configurable: true });
}

beforeEach(() => {
  installApi();
  useUiStore.setState({ status: 'starting', appInfo: null, startupError: null, helpOpen: false });
});
afterEach(() => vi.restoreAllMocks());

describe('ui store', () => {
  it('starts, becomes ready or failed, and toggles help', () => {
    const s = createUiStore();
    expect(s.getState().status).toBe('starting');
    s.getState().setReady(INFO);
    expect(s.getState()).toMatchObject({ status: 'ready', appInfo: INFO });
    s.getState().setFailed(appError('E_INTERNAL'));
    expect(s.getState().status).toBe('failed');
    s.getState().setHelpOpen(true);
    expect(s.getState().helpOpen).toBe(true);
    expect(s.getState().theme).toBe('dark');
  });
});

describe('navigation', () => {
  it('starts at Home and shows no fake projects', async () => {
    const router = createMemoryRouter(routes, { initialEntries: ['/'] });
    render(<RouterProvider router={router} />);
    expect(router.state.location.pathname).toBe('/home');
    expect(await screen.findByText('No projects yet')).toBeTruthy();
    expect(screen.queryByText(/Opens demo data|Kafka/)).toBeNull();
  });
  it('every sidebar link reaches a screen; unbuilt screens are labelled', async () => {
    const router = createMemoryRouter(routes, { initialEntries: ['/home'] });
    render(<RouterProvider router={router} />);
    const nav = screen.getByRole('navigation', { name: 'Main' });
    const links = Array.from(nav.querySelectorAll('a'));
    expect(links.length).toBe(10);
    const built = new Set(SCREENS.filter((s) => s.availability.kind === 'built').map((s) => s.path));
    for (const a of links.slice(1)) {
      await act(async () => {
        fireEvent.click(a);
      });
      // The Export Manager and the Task center carry their design headers, "Export" and "AI Models" (DEV-111).
      const heading: Record<string, string> = { '/export/manager': 'Export', '/models/tasks': 'AI Models' };
      expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(heading[a.getAttribute('href') ?? ''] ?? a.textContent?.replace('(not available yet)', '').trim());
      if (!built.has(a.getAttribute('href') ?? '')) expect(screen.getByRole('main').textContent).toMatch(/not available yet|not part of the MVP/i);
    }
  });
  it('an unknown path shows Page not found', () => {
    render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: ['/nope'] })} />);
    expect(screen.getByText('Page not found')).toBeTruthy();
  });
});

describe('startup (IPC_SPEC §12)', () => {
  it('shows the shell once app:info answers', async () => {
    render(<App />);
    await waitFor(() => expect(screen.getByText('Recent projects')).toBeTruthy());
    expect(useUiStore.getState().appInfo).toEqual(INFO);
  });
  it('blocks the app on a contract version mismatch and logs it', async () => {
    installApi(ok({ ...INFO, contractVersion: 99 }));
    render(<App />);
    await waitFor(() => expect(screen.getByText('MotionStudio AI could not start')).toBeTruthy());
    expect(screen.getByText(/out of step/)).toBeTruthy();
    expect(written).toEqual([expect.objectContaining({ level: 'error', scope: 'startup' })]);
  });
  it('shows a plain error when main refuses', async () => {
    installApi({ ok: false, error: appError('E_SENDER') });
    render(<App />);
    await waitFor(() => expect(screen.getByText('MotionStudio AI could not start')).toBeTruthy());
  });
});

describe('logToMain', () => {
  it('replaces control characters so the escaped payload stays under the channel cap', async () => {
    const { logToMain } = await import('../../src/renderer/ipc/client');
    logToMain('info', 'ui', '\u0001'.repeat(5000));
    const m = written[0] as { message: string };
    expect(m.message).toMatch(/^ +$/);
    expect(JSON.stringify(m).length).toBeLessThan(4096);
  });
});

describe('error boundary', () => {
  it('catches a render error, logs it to main without a stack, and offers a reload', () => {
    const Boom = () => {
      throw new Error('kaboom');
    };
    vi.spyOn(console, 'error').mockImplementation(() => {});
    render(
      <ErrorBoundary>
        <Boom />
      </ErrorBoundary>,
    );
    expect(screen.getByRole('alert').textContent).toMatch(/Something went wrong/);
    expect(screen.getByRole('button', { name: 'Reload the window' })).toBeTruthy();
    expect(written).toEqual([{ level: 'error', scope: 'ui', message: 'render error: Error: kaboom' }]);
  });
});

describe('help dialog', () => {
  it('opens from the sidebar and asks main to open a licence link by ID', async () => {
    render(<App />);
    await waitFor(() => screen.getByText('Recent projects'));
    fireEvent.click(screen.getByRole('button', { name: 'Help' }));
    await act(async () => {
      fireEvent.click(screen.getByRole('tab', { name: 'Licences' }));
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Electron licence/ }));
    });
    expect(window.msApi.shell.openExternal).toHaveBeenCalledWith({ linkId: 'licence.electron' });
  });
});
