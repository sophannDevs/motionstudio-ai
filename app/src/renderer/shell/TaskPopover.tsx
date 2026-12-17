// The editor's task popover (TASK-01; SCR-08 header): every task of the open project with its status, stage and
// progress, Cancel while it is queued or running, and for a failure its message, Retry and the fix link.
// Esc or a click outside closes it, and focus returns to the button (REQ-12 AC2).
import { useEffect, useRef, useState } from 'react';
import { parseRoute, useGo } from '../nav';
import type { BackgroundTask } from '../../shared/schema';
import { isActive } from '../../shared/schema';
import { Button, Icon } from '../ui';
import { cx } from '../ui/cx';
import { activeTasks, cancelTask, retryTask, useTaskStore } from '../state/taskStore';

const STATUS: Record<BackgroundTask['status'], { label: string; cls: string }> = {
  queued: { label: 'Queued', cls: 'text-fg-3' },
  running: { label: 'Running', cls: 'text-accent-text' },
  paused: { label: 'Paused', cls: 'text-warning-text' },
  failed: { label: 'Failed', cls: 'text-error-text' },
  done: { label: 'Done', cls: 'text-success-text' },
  cancelled: { label: 'Cancelled', cls: 'text-fg-3' },
};

export function TaskButton() {
  const tasks = useTaskStore((s) => s.tasks);
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const active = activeTasks(tasks);
  const running = active.find((t) => t.status === 'running');
  const failed = tasks.some((t) => t.status === 'failed');
  const label = active.length > 0 ? `Tasks: ${active.length} active` : failed ? 'Tasks: a task failed' : 'Tasks';
  return (
    <div className="relative">
      <button
        ref={button}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={label}
        onClick={() => setOpen((o) => !o)}
        className={cx('flex h-28 items-center gap-6 rounded-md px-8 text-label hover:bg-raised', active.length > 0 ? 'text-fg' : failed ? 'text-error-text' : 'text-fg-2')}
      >
        <Icon name={running ? 'spinner' : failed && active.length === 0 ? 'warning' : 'workflow'} size={13} className={running ? 'animate-spin' : undefined} />
        Tasks
        {active.length > 0 ? <span className="rounded-full bg-accent px-6 text-[11px] font-semibold text-fg">{active.length}</span> : null}
        {running ? <span className="tabular-nums text-fg-3">{Math.floor(running.progress * 100)}%</span> : null}
      </button>
      {open ? <TaskPopover tasks={tasks} onClose={() => setOpen(false)} opener={button} /> : null}
    </div>
  );
}

function TaskPopover({ tasks, onClose, opener }: { tasks: BackgroundTask[]; onClose: () => void; opener: React.RefObject<HTMLButtonElement | null> }) {
  const ref = useRef<HTMLDivElement>(null);
  const go = useGo();
  useEffect(() => {
    ref.current?.focus();
    const outside = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node) && !opener.current?.contains(e.target as Node)) onClose();
    };
    document.addEventListener('mousedown', outside);
    const back = opener.current;
    return () => {
      document.removeEventListener('mousedown', outside);
      if (back?.isConnected) back.focus();
    };
  }, [onClose, opener]);
  const list = [...tasks].reverse();
  return (
    <div
      ref={ref}
      role="dialog"
      aria-label="Tasks"
      tabIndex={-1}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          onClose();
        }
      }}
      className="absolute right-0 top-34 z-50 flex max-h-420 w-360 flex-col overflow-hidden rounded-lg border border-line bg-panel shadow-lg outline-none"
    >
      <h2 className="border-b border-line-subtle px-12 py-8 text-body font-semibold text-fg">Tasks</h2>
      {list.length === 0 ? (
        <p className="px-12 py-12 text-label text-fg-3">No tasks yet. Exports appear here while they run.</p>
      ) : (
        <ul aria-label="Tasks" className="flex min-h-0 flex-col overflow-y-auto">
          {list.map((t) => (
            <li key={t.id} className="flex flex-col gap-4 border-b border-line-subtle px-12 py-8" data-task={t.id} data-status={t.status}>
              <div className="flex items-center gap-8">
                <span className="min-w-0 flex-1 truncate text-label font-semibold text-fg">{t.name}</span>
                <span className={cx('text-[11px]', STATUS[t.status].cls)}>{STATUS[t.status].label}</span>
              </div>
              {isActive(t) ? (
                <>
                  <div
                    role="progressbar"
                    aria-label={`${t.name} progress`}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={Math.floor(t.progress * 100)}
                    aria-valuetext={`${Math.floor(t.progress * 100)}%${t.stage ? `, ${t.stage}` : ''}`}
                    className="h-4 overflow-hidden rounded-full bg-raised"
                  >
                    <div className="h-full bg-accent" style={{ width: `${t.progress * 100}%` }} />
                  </div>
                  <div className="flex items-center gap-8 text-[11px] text-fg-3">
                    <span className="flex-1">
                      {[t.stage ?? (t.status === 'queued' ? 'Waiting for the running export to finish' : ''), `${Math.floor(t.progress * 100)}%`].filter(Boolean).join(' · ')}
                    </span>
                    <Button size="sm" variant="ghost" onClick={() => void cancelTask(t.id)} {...(t.stage === 'Cancelling' ? { disabledReason: 'Cancelling…' } : {})}>
                      Cancel
                    </Button>
                  </div>
                </>
              ) : null}
              {t.status === 'failed' && t.error ? (
                <>
                  <p className="text-[11px] text-error-text" role="alert">
                    {t.error.message}
                  </p>
                  <div className="flex gap-6">
                    {t.error.retryable ? (
                      <Button size="sm" icon="relink" onClick={() => void retryTask(t.id)}>
                        Retry
                      </Button>
                    ) : null}
                    {t.error.fix ? (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          onClose();
                          // The target comes from main: it is used only when it names one of the app's routes.
                          const to = parseRoute(t.error!.fix!.route);
                          if (to) go(to);
                        }}
                      >
                        {t.error.fix.label}
                      </Button>
                    ) : null}
                  </div>
                </>
              ) : null}
              {t.status === 'cancelled' ? (
                <div className="flex gap-6">
                  <Button size="sm" icon="relink" onClick={() => void retryTask(t.id)}>
                    Retry
                  </Button>
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
