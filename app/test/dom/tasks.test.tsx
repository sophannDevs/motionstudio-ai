// The editor's task popover (TASK-01): status, stage and progress, Cancel, a failure's text with Retry and its
// fix link, and snapshots that never go back to an older sequence number.
import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { TaskButton } from '../../src/renderer/shell/TaskPopover';
import { useTaskStore } from '../../src/renderer/state/taskStore';
import { useProjectStore } from '../../src/renderer/state/projectStore';
import type { BackgroundTask, MsApi } from '../../src/shared/schema';
import { fakeApi } from './fakeApi';

const base = { kind: 'export', projectId: 'p1', resourceClass: 'gpu', pausable: false, createdAt: '2026-12-13T10:00:00Z' } as const;
const running: BackgroundTask = { ...base, id: 't1', name: 'Export · Film', status: 'running', progress: 0.42, stage: 'Rendering' };
const failed: BackgroundTask = {
  ...base,
  id: 't0',
  name: 'Export · Old',
  status: 'failed',
  progress: 0.1,
  error: { code: 'E_MEDIA', message: 'A used file is missing: sky.png.', retryable: true, fix: { label: 'Relink media', route: '/library' } },
};

let api: MsApi;
beforeEach(() => {
  api = fakeApi();
  Object.defineProperty(window, 'msApi', { value: api, configurable: true });
  useTaskStore.setState({ tasks: [], seq: -1 });
  useProjectStore.setState({ projectId: 'p1' });
});

function show() {
  render(
    <MemoryRouter initialEntries={['/editor']}>
      <Routes>
        <Route path="/editor" element={<TaskButton />} />
        <Route path="/library" element={<p>Library page</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('task popover (TASK-01)', () => {
  it('shows the running task with its stage and progress, and Cancel calls the task service', () => {
    useTaskStore.getState().take({ tasks: [failed, running], seq: 3 });
    show();
    const button = screen.getByRole('button', { name: 'Tasks: 1 active' });
    expect(button.textContent).toContain('42%');
    fireEvent.click(button);
    const dialog = screen.getByRole('dialog', { name: 'Tasks' });
    const bar = within(dialog).getByRole('progressbar', { name: 'Export · Film progress' });
    expect(bar.getAttribute('aria-valuetext')).toBe('42%, Rendering');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(api.tasks.cancel).toHaveBeenCalledWith({ taskId: 't1' });
  });

  it('keeps a failure’s message, offers Retry, and its fix link goes to the named screen', () => {
    useTaskStore.getState().take({ tasks: [failed], seq: 1 });
    show();
    fireEvent.click(screen.getByRole('button', { name: 'Tasks: a task failed' }));
    const item = screen.getByRole('dialog', { name: 'Tasks' }).querySelector('[data-task="t0"]') as HTMLElement;
    expect(within(item).getByText('A used file is missing: sky.png.')).toBeTruthy();
    fireEvent.click(within(item).getByRole('button', { name: 'Retry' }));
    expect(api.tasks.retry).toHaveBeenCalledWith({ taskId: 't0' });
    fireEvent.click(within(item).getByRole('button', { name: 'Relink media' }));
    expect(screen.getByText('Library page')).toBeTruthy();
  });

  it('ignores a snapshot older than the one it has, and Esc closes the popover', () => {
    useTaskStore.getState().take({ tasks: [running], seq: 5 });
    useTaskStore.getState().take({ tasks: [], seq: 4 });
    expect(useTaskStore.getState().tasks).toEqual([running]);
    show();
    fireEvent.click(screen.getByRole('button', { name: 'Tasks: 1 active' }));
    fireEvent.keyDown(screen.getByRole('dialog', { name: 'Tasks' }), { key: 'Escape' });
    expect(screen.queryByRole('dialog', { name: 'Tasks' })).toBeNull();
  });

  it('lists only this session’s tasks of the open project; restored history and other projects stay in the Task center (DEV-111)', () => {
    const restored: BackgroundTask = { ...failed, id: 'old', name: 'Export · Yesterday', restored: true, error: { code: 'E_INTERRUPTED', message: 'The app closed before this task finished.', retryable: false } };
    const other: BackgroundTask = { ...running, id: 'o1', name: 'Export · Other', projectId: 'p2' };
    useTaskStore.getState().take({ tasks: [restored, other], seq: 1 });
    show();
    // Neither counts: no active task of p1, and an earlier session's failure does not flag the button.
    fireEvent.click(screen.getByRole('button', { name: 'Tasks' }));
    const dialog = screen.getByRole('dialog', { name: 'Tasks' });
    expect(within(dialog).queryByText('Export · Yesterday')).toBeNull();
    expect(within(dialog).queryByText('Export · Other')).toBeNull();
  });
});
