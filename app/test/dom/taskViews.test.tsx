// DEV-111: the Export Manager (SCR-11) and the Task center (SCR-12) on the one task store. The popover, the Task
// center and the Export Manager show the same name, status and percentage (REQ-01 AC3, EXPORT-04 AC2, TASK-03
// AC1); a failure's fix link opens the screen it names (TASK-03 AC2, RA-10); Clear history and Show in folder
// call their channels; restored tasks offer no Retry.
import { beforeEach, describe, expect, it } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { RouterProvider, createMemoryRouter } from 'react-router';
import { routes } from '../../src/renderer/router';
import { TaskButton } from '../../src/renderer/shell/TaskPopover';
import { useTaskStore } from '../../src/renderer/state/taskStore';
import { useProjectStore } from '../../src/renderer/state/projectStore';
import { ok, type BackgroundTask, type ExportHistoryView, type MsApi } from '../../src/shared/schema';
import { fakeApi } from './fakeApi';

const base = { kind: 'export', projectId: 'p1', resourceClass: 'gpu', pausable: false } as const;
const running: BackgroundTask = { ...base, id: 't-run', name: 'Export · Film', status: 'running', progress: 0.457, stage: 'Rendering', createdAt: '2026-12-18T10:00:00Z', startedAt: '2026-12-18T10:00:00Z' };
const queued: BackgroundTask = { ...base, id: 't-q', name: 'Export · Teaser', status: 'queued', progress: 0, createdAt: '2026-12-18T10:01:00Z' };
const failed: BackgroundTask = {
  ...base,
  id: 't-fail',
  name: 'Export · Broken',
  status: 'failed',
  progress: 0.2,
  createdAt: '2026-12-18T09:00:00Z',
  startedAt: '2026-12-18T09:00:00Z',
  endedAt: '2026-12-18T09:00:30Z',
  error: { code: 'E_CONFLICT', message: 'The project changed since this export started.', retryable: false, fix: { label: 'Open Export', route: '/editor?export=1' } },
};
const restored: BackgroundTask = { ...failed, id: 't-old', name: 'Export · Yesterday', projectId: 'p0', restored: true, error: { code: 'E_INTERRUPTED', message: 'The app closed before this task finished. Start it again.', retryable: false } };
const doneTask: BackgroundTask = { ...base, id: 't-done', name: 'Export · Final', status: 'done', progress: 1, createdAt: '2026-12-18T08:00:00Z', startedAt: '2026-12-18T08:00:00Z', endedAt: '2026-12-18T08:01:00Z' };
const doneEntry: ExportHistoryView = {
  exportId: 'x-done',
  taskId: 't-done',
  projectId: 'p1',
  projectName: 'Demo',
  presetName: 'YouTube 16:9',
  config: { presetId: 'youtube', quality: 'standard', fileName: 'final' },
  range: { kind: 'project', startTick: 0, endTick: 10 },
  status: 'done',
  fileName: 'final.mp4',
  bytes: 5 * 1024 * 1024,
  durationMs: 60000,
  finishedAt: '2026-12-18T08:01:00Z',
};
const oldEntry: ExportHistoryView = { ...doneEntry, exportId: 'x-old', taskId: 'gone', fileName: 'older.mp4', projectName: 'Other', finishedAt: '2026-12-01T08:00:00Z' };

let api: MsApi;
beforeEach(() => {
  api = fakeApi();
  (api.export.history as unknown as { mockResolvedValue: (v: unknown) => void }).mockResolvedValue(ok([doneEntry, oldEntry]));
  Object.defineProperty(window, 'msApi', { value: api, configurable: true });
  useTaskStore.setState({ tasks: [], seq: -1 });
  useTaskStore.getState().take({ tasks: [restored, doneTask, failed, running, queued], seq: 1 });
  useProjectStore.setState({ projectId: 'p1' });
});

function at(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(<RouterProvider router={router} />);
  return router;
}

describe('Export Manager (SCR-11, EXPORT-04)', () => {
  it('lists active exports first, then finished ones with their history, and an entry whose task is gone', async () => {
    at('/export/manager');
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Export Manager');
    const list = await screen.findByRole('list', { name: 'Exports' });
    await waitFor(() => expect(list.querySelector('[data-export-row="gone"]')).toBeTruthy());
    const rows = Array.from(list.querySelectorAll('li')).map((li) => li.getAttribute('data-export-row'));
    expect(rows.slice(0, 2)).toEqual(['t-run', 't-q']);
    expect(rows).toEqual(expect.arrayContaining(['t-fail', 't-done', 't-old', 'gone']));
    const done = list.querySelector('[data-export-row="t-done"]') as HTMLElement;
    expect(done.textContent).toContain('final.mp4 · YouTube 16:9 · Standard');
    expect(done.textContent).toContain('5.0 MB');
    expect(screen.getByTestId('export-summary').textContent).toBe('6 exports · 1 exporting · 1 queued · 2 failed');
  });

  it('filters, shows a finished file in its folder by export ID, and clears the history', async () => {
    at('/export/manager');
    const list = await screen.findByRole('list', { name: 'Exports' });
    fireEvent.click(screen.getByRole('button', { name: 'Completed · 2' }));
    await waitFor(() => expect(list.querySelectorAll('li')).toHaveLength(2));
    fireEvent.click(screen.getByRole('button', { name: 'Show final.mp4 in folder' }));
    expect(api.shell.showInFolder).toHaveBeenCalledWith({ target: { exportId: 'x-done' } });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Clear history' }));
    });
    expect(api.tasks.clearHistory).toHaveBeenCalled();
  });

  it('offers no Retry for a restored task, and a failure’s fix link opens the screen it names', async () => {
    const router = at('/export/manager');
    const list = await screen.findByRole('list', { name: 'Exports' });
    const old = list.querySelector('[data-export-row="t-old"]') as HTMLElement;
    expect(within(old).queryByRole('button', { name: /Retry/ })).toBeNull();
    const broken = list.querySelector('[data-export-row="t-fail"]') as HTMLElement;
    expect(within(broken).getByRole('alert').textContent).toContain('The project changed since this export started.');
    fireEvent.click(within(broken).getByRole('button', { name: 'Open Export' }));
    // The editor opens its Export dialog for `?export=1` and then drops the query.
    expect(router.state.location.pathname).toBe('/editor');
  });

  it('marks the row a link names (`?task=`)', async () => {
    at('/export/manager?task=t-fail');
    const list = await screen.findByRole('list', { name: 'Exports' });
    expect(list.querySelector('[aria-current="true"]')?.getAttribute('data-export-row')).toBe('t-fail');
  });
});

describe('Task center (SCR-12, TASK-03)', () => {
  it('opens from /models, lists every task with its project, and the unbuilt tabs say why', () => {
    const router = at('/models');
    expect(router.state.location.pathname).toBe('/models/tasks');
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('AI Model Manager');
    expect(screen.getByRole('button', { name: /^Models/ }).getAttribute('aria-disabled') ?? screen.getByRole('button', { name: /^Models/ }).hasAttribute('disabled')).toBeTruthy();
    expect(screen.getByTestId('task-summary').textContent).toBe('1 running · 1 queued · 2 failed');
    const rows = Array.from(document.querySelectorAll('[data-task-row]')).map((r) => r.getAttribute('data-task-row'));
    expect(rows).toEqual(['t-run', 't-q', 't-fail', 't-done', 't-old']);
    const old = document.querySelector('[data-task-row="t-old"]') as HTMLElement;
    expect(old.textContent).toContain('Earlier session');
    expect(within(old).queryByRole('button', { name: /Retry/ })).toBeNull();
  });

  it('links an export to its row in the Export Manager', () => {
    const router = at('/models/tasks');
    const row = document.querySelector('[data-task-row="t-fail"]') as HTMLElement;
    fireEvent.click(within(row).getByRole('button', { name: 'Open Export · Broken in the Export Manager' }));
    expect(router.state.location.pathname + router.state.location.search).toBe('/export/manager?task=t-fail');
  });

  it('cancels an active task', () => {
    at('/models/tasks');
    fireEvent.click(screen.getByRole('button', { name: 'Cancel Export · Film' }));
    expect(api.tasks.cancel).toHaveBeenCalledWith({ taskId: 't-run' });
  });

  it('refuses a /models tab that is not one of the three', () => {
    at('/models/nope');
    expect(screen.getByText('Page not found')).toBeTruthy();
  });
});

describe('the three task views show the same values (REQ-01 AC3)', () => {
  const values = (root: ParentNode, name: string) => {
    const bar = within(root as HTMLElement).getByRole('progressbar', { name: `${name} progress` });
    return { pct: bar.getAttribute('aria-valuetext') };
  };

  it('the running export has the same name, status and percentage in the popover, the Task center and the Export Manager', async () => {
    const { unmount } = render(<RouterProvider router={createMemoryRouter([{ path: '/', element: <TaskButton /> }], { initialEntries: ['/'] })} />);
    fireEvent.click(screen.getByRole('button', { name: 'Tasks: 2 active' }));
    const pop = screen.getByRole('dialog', { name: 'Tasks' }).querySelector('[data-task="t-run"]') as HTMLElement;
    const inPopover = { ...values(pop, 'Export · Film'), status: within(pop).getByText('Running').textContent };
    unmount();

    const center = at('/models/tasks');
    const crow = document.querySelector('[data-task-row="t-run"]') as HTMLElement;
    const inCenter = { ...values(crow, 'Export · Film'), status: crow.querySelector('[data-status="running"]')?.textContent };
    expect(crow.textContent).toContain('45%');
    void center;
    document.body.innerHTML = '';

    at('/export/manager');
    const list = await screen.findByRole('list', { name: 'Exports' });
    const mrow = list.querySelector('[data-export-row="t-run"]') as HTMLElement;
    const inManager = { ...values(mrow, 'Export · Film'), status: mrow.querySelector('span[data-status="running"]')?.textContent };

    expect(inPopover).toEqual({ pct: '45%, Rendering', status: 'Running' });
    expect(inCenter).toEqual(inPopover);
    expect(inManager).toEqual(inPopover);
  });
});
