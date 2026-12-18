// The Task center tab of AI Models (SCR-12 `/models/tasks`; Must even without the Models tab, MR-03; TASK-01 to
// TASK-03; DEV-111). Every task of the one task store: this project's active tasks and the finished history of
// every project, with the same status and progress as the editor's popover and the Export Manager (REQ-01 AC3).
// A failure shows its message, Retry when it can run again, and its typed fix link (RA-10). Left out of the
// design (models-task-center.png): the simulated resource chips, the GPU limit picker, pause and Pause all (Should),
// Show log (no per-task log exists). The Models and Processing tabs are not built and say why.
import { useEffect, useMemo, useState } from 'react';
import type { BackgroundTask } from '../../../shared/schema';
import { isActive } from '../../../shared/schema';
import { parseRoute, useGo, type ModelTabId } from '../../nav';
import { AppHeader } from '../../shell/AppHeader';
import { TaskStatusChip, elapsed, percent, progressText } from '../../shell/taskText';
import { cancelTask, retryTask, useTaskStore } from '../../state/taskStore';
import { useProjectStore } from '../../state/projectStore';
import { toast } from '../../state/toastStore';
import { Button, EmptyState, IconButton, ProgressBar } from '../../ui';
import { cx } from '../../ui/cx';

type Filter = 'all' | 'running' | 'failed' | 'done';
const KIND: Record<BackgroundTask['kind'], string> = {
  export: 'Video export',
  voice: 'Voiceover',
  lipsync: 'Lip sync',
  cutout: 'Background removal',
  aiPlan: 'AI plan',
  download: 'Download',
  import: 'Import',
};
const TABS: { id: ModelTabId; label: string; reason?: string }[] = [
  { id: 'models', label: 'Models', reason: 'The MVP ships no AI model, so there is nothing to install.' },
  { id: 'processing', label: 'Processing & cloud', reason: 'Everything runs on this computer; there is nothing to set up.' },
  { id: 'tasks', label: 'Task center' },
];

export function TaskCenter({ focus }: { focus?: string | undefined }) {
  const tasks = useTaskStore((s) => s.tasks);
  const projectId = useProjectStore((s) => s.projectId);
  const projectName = useProjectStore((s) => s.doc?.project.name ?? null);
  const go = useGo();
  const [filter, setFilter] = useState<Filter>('all');
  const [now, setNow] = useState(() => Date.now());
  const anyRunning = tasks.some((t) => t.status === 'running');
  useEffect(() => {
    if (!anyRunning) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [anyRunning]);
  useEffect(() => {
    if (focus) document.querySelector(`[data-task-row="${CSS.escape(focus)}"]`)?.scrollIntoView?.({ block: 'nearest' });
  }, [focus, tasks.length]);

  // Active first, in queue order; then finished, newest first.
  const rows = useMemo(() => {
    const active = tasks.filter(isActive);
    const done = tasks.filter((t) => !isActive(t)).reverse();
    return [...active, ...done];
  }, [tasks]);
  const match = (t: BackgroundTask, f: Filter) => f === 'all' || (f === 'running' ? isActive(t) : f === 'done' ? t.status === 'done' || t.status === 'cancelled' : t.status === f);
  const count = (f: Filter) => rows.filter((t) => match(t, f)).length;
  const shown = rows.filter((t) => match(t, filter));
  const running = rows.filter((t) => t.status === 'running').length;
  const queued = rows.filter((t) => t.status === 'queued').length;
  const failed = rows.filter((t) => t.status === 'failed').length;
  const finished = rows.length - running - queued - rows.filter((t) => t.status === 'paused').length;

  const clear = async () => {
    const r = await window.msApi?.tasks.clearHistory();
    if (r && !r.ok) toast({ tone: 'error', title: 'The history could not be cleared', detail: r.error.message });
    else if (r) toast({ tone: 'success', title: 'History cleared', detail: 'Every finished task, exports included, was removed from the Task center and the Export Manager. Running tasks and exported files were not touched.' });
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <AppHeader
        title="AI Model Manager"
        leading={
          <nav aria-label="AI Models" className="flex h-full items-center gap-4">
            {TABS.map((t) =>
              t.reason ? (
                <Button key={t.id} size="sm" variant="ghost" disabledReason={t.reason}>
                  {t.label}
                </Button>
              ) : (
                <span key={t.id} aria-current="page" className="flex h-full items-center gap-6 self-stretch border-b-2 border-accent px-8 text-body font-semibold text-fg">
                  {t.label}
                  {running > 0 ? <span className="rounded-full bg-accent px-6 text-[11px] font-semibold text-fg">{running} running</span> : null}
                  {failed > 0 ? <span className="rounded-full bg-raised px-6 text-[11px] font-semibold text-error-text">{failed} failed</span> : null}
                </span>
              ),
            )}
          </nav>
        }
        actions={
          <>
            <span className="rounded-full border border-success px-8 py-2 text-[11px] font-semibold text-success-text">Local only</span>
            <Button size="sm" onClick={() => go({ to: 'editor' })} {...(projectId ? {} : { disabledReason: 'Open a project first.' })}>
              Open editor
            </Button>
          </>
        }
      />
      <div className="flex min-h-0 flex-1 flex-col gap-12 overflow-y-auto px-62 py-18">
        <div className="flex flex-wrap items-center gap-8">
          <h2 className="text-h1 font-semibold text-fg">Background tasks</h2>
          <span className="text-label text-fg-3" data-testid="task-summary">
            {[`${running} running`, `${queued} queued`, `${failed} failed`].join(' · ')}
          </span>
          <div className="flex-1" />
          <span className="text-label text-fg-3">Exports run one at a time</span>
          <div role="group" aria-label="Show" className="flex gap-6">
            {(
              [
                ['all', 'All'],
                ['running', 'Running'],
                ['failed', 'Failed'],
                ['done', 'Done'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                aria-pressed={filter === id}
                onClick={() => setFilter(id)}
                className={cx('h-28 rounded-md border px-10 text-label', filter === id ? 'border-accent bg-selected text-fg' : 'border-line text-fg-2 hover:bg-raised')}
              >
                {label} · {count(id)}
              </button>
            ))}
          </div>
          <Button size="sm" onClick={() => void clear()} {...(finished === 0 ? { disabledReason: 'There is no finished task to clear.' } : {})}>
            Clear history
          </Button>
        </div>
        {shown.length === 0 ? (
          <EmptyState icon="workflow" title={rows.length === 0 ? 'No background tasks' : 'No tasks match this filter'}>
            {rows.length === 0 ? 'Long jobs such as exports run here in the background and stay listed when they finish.' : 'Choose All to see every task.'}
          </EmptyState>
        ) : (
          <table className="w-full table-fixed border-separate border-spacing-0 overflow-hidden rounded-lg border border-line bg-card text-left">
            <thead>
              <tr className="text-label text-fg-3">
                <th scope="col" className="w-[26%] border-b border-line px-16 py-8 font-normal">Task</th>
                <th scope="col" className="w-[14%] border-b border-line px-8 py-8 font-normal">Project</th>
                <th scope="col" className="w-[26%] border-b border-line px-8 py-8 font-normal">Progress</th>
                <th scope="col" className="w-[10%] border-b border-line px-8 py-8 font-normal">Time</th>
                <th scope="col" className="w-[12%] border-b border-line px-8 py-8 font-normal">Status</th>
                <th scope="col" className="w-[12%] border-b border-line px-8 py-8 font-normal">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {shown.map((t) => (
                <TaskRow key={t.id} task={t} now={now} focused={t.id === focus} project={t.projectId !== undefined && t.projectId === projectId ? projectName : null} />
              ))}
            </tbody>
          </table>
        )}
        <p className="text-[11px] text-fg-3">The editor's task list and the Export Manager show these same tasks. Tasks keep running when you switch screens.</p>
      </div>
    </div>
  );
}

function TaskRow({ task: t, now, focused, project }: { task: BackgroundTask; now: number; focused: boolean; project: string | null }) {
  const go = useGo();
  const pct = percent(t);
  const active = isActive(t);
  const cell = 'border-b border-line-subtle px-8 py-10 align-top';
  return (
    <>
      <tr data-task-row={t.id} data-status={t.status} aria-current={focused ? 'true' : undefined} className={cx(focused && 'bg-raised')}>
        <td className={cx(cell, 'pl-16')}>
          <span className="block truncate text-body font-semibold text-fg">{t.name}</span>
          <span className="block text-label text-fg-3">{KIND[t.kind]}</span>
        </td>
        <td className={cx(cell, 'truncate text-label text-fg-2')}>{project ?? (t.restored ? 'Earlier session' : '—')}</td>
        <td className={cell}>
          <div className="flex items-center gap-8 text-label">
            <span className="min-w-0 flex-1 truncate text-fg-2">{progressText(t)}</span>
            <span className="font-semibold tabular-nums text-fg">{pct}%</span>
          </div>
          <ProgressBar size={4} className="mt-4" label={`${t.name} progress`} value={pct / 100} valueText={`${pct}%${t.stage ? `, ${t.stage}` : ''}`} />
        </td>
        <td className={cx(cell, 'text-label tabular-nums text-fg-2')}>{t.status === 'queued' ? 'Not started' : t.error?.code === 'E_INTERRUPTED' ? 'Elapsed —' : `Elapsed ${elapsed(t, now)}`}</td>
        <td className={cell}>
          <TaskStatusChip status={t.status} />
        </td>
        <td className={cx(cell, 'pr-16')}>
          <div className="flex justify-end gap-4">
            {active ? <IconButton icon="close" label={`Cancel ${t.name}`} onClick={() => void cancelTask(t.id)} /> : null}
            {!t.restored && (t.status === 'cancelled' || (t.status === 'failed' && t.error?.retryable)) ? <IconButton icon="relink" label={`Retry ${t.name}`} onClick={() => void retryTask(t.id)} /> : null}
            {t.kind === 'export' ? <IconButton icon="external" label={`Open ${t.name} in the Export Manager`} onClick={() => go({ to: 'exportManager', task: t.id })} /> : null}
          </div>
        </td>
      </tr>
      {t.status === 'failed' && t.error ? (
        <tr>
          <td colSpan={6} className="border-b border-line-subtle px-16 pb-12">
            <div className="flex flex-col gap-8 rounded-md border border-error bg-app px-12 py-8" role="alert">
              <p className="text-label text-fg">
                <span className="font-semibold text-error-text">Error: </span>
                {t.error.message}
              </p>
              {t.error.fix ? (
                <div className="flex gap-6">
                  <Button
                    size="sm"
                    variant="primary"
                    onClick={() => {
                      const to = parseRoute(t.error!.fix!.route);
                      if (to) go(to);
                    }}
                  >
                    {t.error.fix.label}
                  </Button>
                </div>
              ) : null}
            </div>
          </td>
        </tr>
      ) : null}
    </>
  );
}
