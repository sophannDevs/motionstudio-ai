// What every task view shows for a task (REQ-01 AC3; DEV-111): the editor's popover, the Task center and the
// Export Manager use these, so the same task has the same name, status, stage and percentage in all three.
import type { BackgroundTask } from '../../shared/schema';
import { isActive } from '../../shared/schema';
import { Icon, type IconName } from '../ui';
import { cx } from '../ui/cx';

export const TASK_STATUS: Record<BackgroundTask['status'], { label: string; cls: string; icon: IconName }> = {
  queued: { label: 'Queued', cls: 'text-fg-3', icon: 'neutral' },
  running: { label: 'Running', cls: 'text-accent-text', icon: 'spinner' },
  paused: { label: 'Paused', cls: 'text-warning-text', icon: 'pause' },
  failed: { label: 'Failed', cls: 'text-error-text', icon: 'warning' },
  done: { label: 'Done', cls: 'text-success-text', icon: 'success' },
  cancelled: { label: 'Cancelled', cls: 'text-fg-3', icon: 'close' },
};

/** Whole percent, rounded down, so no view shows 100 % before the task is done. */
export const percent = (t: Pick<BackgroundTask, 'progress'>): number => Math.floor(t.progress * 100);

/** The line above a task's bar. */
export function progressText(t: BackgroundTask): string {
  if (t.status === 'queued') return t.stage ?? 'Waiting for the running export to finish';
  if (isActive(t)) return t.stage ?? 'Working';
  if (t.status === 'done') return 'Finished';
  if (t.status === 'cancelled') return 'Cancelled';
  return t.error?.code === 'E_INTERRUPTED' ? 'Interrupted' : `Stopped at ${percent(t)}%`;
}

/** Elapsed time, m:ss, from start to end (or to `now` while running). */
export function elapsed(t: Pick<BackgroundTask, 'startedAt' | 'endedAt'>, now: number): string {
  const start = t.startedAt ? Date.parse(t.startedAt) : NaN;
  if (!Number.isFinite(start)) return '0:00';
  const end = t.endedAt ? Date.parse(t.endedAt) : now;
  const s = Math.max(0, Math.floor(((Number.isFinite(end) ? end : now) - start) / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}

export function TaskStatusChip({ status, className }: { status: BackgroundTask['status']; className?: string }) {
  const s = TASK_STATUS[status];
  return (
    <span className={cx('inline-flex items-center gap-4 rounded-full bg-raised px-8 py-2 text-[11px] font-semibold', s.cls, className)} data-status={status}>
      <Icon name={s.icon} size={12} className={status === 'running' ? 'animate-spin' : undefined} />
      {s.label}
    </span>
  );
}
