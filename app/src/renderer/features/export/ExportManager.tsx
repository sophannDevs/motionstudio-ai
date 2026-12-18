// The Export Manager page (SCR-11 `/export/manager`, DQ-18; EXPORT-04; DEV-111). One row per export: the export
// tasks of the one task store (so the values match the editor's popover and the Task center, REQ-01 AC3), joined
// by task ID with the export history (IPC-42) for the preset, file name and Show in folder; history entries whose
// task is no longer listed appear on their own. Left out of the design (export-manager.png): the simulated
// resource cards, pause and reorder (Should), Play (no channel opens the file), Retry at 480p.
import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import type { BackgroundTask, ExportHistoryView } from '../../../shared/schema';
import { isActive } from '../../../shared/schema';
import { parseRoute, useGo } from '../../nav';
import { AppHeader } from '../../shell/AppHeader';
import { TaskStatusChip, percent, progressText } from '../../shell/taskText';
import { cancelTask, retryTask, useTaskStore } from '../../state/taskStore';
import { useProjectStore } from '../../state/projectStore';
import { toast } from '../../state/toastStore';
import { Button, EmptyState, IconButton, ProgressBar } from '../../ui';
import { cx } from '../../ui/cx';

type Filter = 'all' | 'active' | 'done' | 'failed';
interface Row {
  key: string;
  task?: BackgroundTask;
  entry?: ExportHistoryView;
  status: BackgroundTask['status'];
  at: string;
}

const MB = 1024 * 1024;
const size = (bytes: number) => (bytes >= 1024 * MB ? `${(bytes / (1024 * MB)).toFixed(1)} GB` : `${Math.max(0.1, bytes / MB).toFixed(1)} MB`);
const when = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
};
const QUALITY = { draft: 'Draft', standard: 'Standard', high: 'High' } as const;

/** The export history, read again whenever an export task ends. */
function useExportHistory(endedKey: string): [ExportHistoryView[], () => void] {
  const [entries, setEntries] = useState<ExportHistoryView[]>([]);
  const [n, setN] = useState(0);
  useEffect(() => {
    let live = true;
    void window.msApi?.export.history().then((r) => {
      if (live && r.ok) setEntries(r.value);
    });
    return () => {
      live = false;
    };
  }, [endedKey, n]);
  return [entries, () => setN((x) => x + 1)];
}

export function ExportManager() {
  const tasks = useTaskStore((s) => s.tasks);
  const projectId = useProjectStore((s) => s.projectId);
  const projectName = useProjectStore((s) => s.doc?.project.name ?? null);
  const go = useGo();
  const [params] = useSearchParams();
  const focus = params.get('task');
  const [filter, setFilter] = useState<Filter>('all');
  const exportsOnly = useMemo(() => tasks.filter((t) => t.kind === 'export'), [tasks]);
  const endedKey = exportsOnly.filter((t) => !isActive(t)).map((t) => t.id).join(',');
  const [entries, reload] = useExportHistory(endedKey);

  const rows = useMemo<Row[]>(() => {
    const byTask = new Map(entries.map((e) => [e.taskId, e]));
    const out: Row[] = exportsOnly.map((t) => {
      const entry = byTask.get(t.id);
      return { key: t.id, task: t, ...(entry ? { entry } : {}), status: t.status, at: t.endedAt ?? t.createdAt };
    });
    const listed = new Set(exportsOnly.map((t) => t.id));
    for (const e of entries) if (!listed.has(e.taskId)) out.push({ key: e.exportId, entry: e, status: e.status, at: e.finishedAt });
    // Active first, in queue order; then finished, newest first.
    const active = out.filter((r) => r.task && isActive(r.task));
    const done = out.filter((r) => !(r.task && isActive(r.task))).sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0));
    return [...active, ...done];
  }, [exportsOnly, entries]);

  const count = (f: Filter) => rows.filter((r) => match(r, f)).length;
  const shown = rows.filter((r) => match(r, filter));
  const running = rows.filter((r) => r.status === 'running').length;
  const queued = rows.filter((r) => r.status === 'queued').length;
  const failed = rows.filter((r) => r.status === 'failed').length;
  const finished = rows.filter((r) => !(r.task && isActive(r.task))).length;

  useEffect(() => {
    if (focus) document.querySelector(`[data-export-row="${CSS.escape(focus)}"]`)?.scrollIntoView?.({ block: 'nearest' });
  }, [focus, rows.length]);

  const clear = async () => {
    const r = await window.msApi?.tasks.clearHistory();
    if (r && !r.ok) toast({ tone: 'error', title: 'The history could not be cleared', detail: r.error.message });
    else if (r) toast({ tone: 'success', title: 'History cleared', detail: 'Every finished task, exports included, was removed from the Export Manager and the Task center. The exported files were not touched.' });
    reload();
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <AppHeader
        title="Export Manager"
        leading={<span className="text-label text-fg-2">Export Manager</span>}
        actions={
          <Button size="sm" onClick={() => go({ to: 'editor' })} {...(projectId ? {} : { disabledReason: 'Open a project first.' })}>
            Open editor
          </Button>
        }
      />
      <div className="flex min-h-0 flex-1 flex-col gap-12 overflow-y-auto px-62 py-18">
        <div className="flex flex-wrap items-center gap-8">
          <h2 className="text-h1 font-semibold text-fg">Export Manager</h2>
          <span className="text-label text-fg-3" data-testid="export-summary">
            {[`${rows.length} ${rows.length === 1 ? 'export' : 'exports'}`, `${running} exporting`, `${queued} queued`, `${failed} failed`].join(' · ')}
          </span>
          <div className="flex-1" />
          <div role="group" aria-label="Show" className="flex gap-6">
            {(
              [
                ['all', 'All'],
                ['active', 'Active'],
                ['done', 'Completed'],
                ['failed', 'Failed'],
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
          <Button size="sm" onClick={() => void clear()} {...(finished === 0 ? { disabledReason: 'There is no finished export to clear.' } : {})}>
            Clear history
          </Button>
          <Button size="sm" variant="primary" onClick={() => go({ to: 'editor', export: true })} {...(projectId ? {} : { disabledReason: 'Open a project to export it.' })}>
            New export
          </Button>
        </div>
        <div className="flex items-center gap-12 rounded-lg border border-line bg-card px-16 py-10 text-label text-fg-2">
          <span className="flex-1">Exports run one at a time. Every background task, exports included, is listed in the Task center. Clear history removes every finished task from both lists and keeps the exported files.</span>
          <Button size="sm" onClick={() => go({ to: 'models', tab: 'tasks' })}>
            Open Task center
          </Button>
        </div>
        {shown.length === 0 ? (
          <EmptyState icon="export" title={rows.length === 0 ? 'No exports yet' : 'No exports match this filter'}>
            {rows.length === 0 ? 'Exports you start from the editor appear here, with their progress and result.' : 'Choose All to see every export.'}
          </EmptyState>
        ) : (
          <ul aria-label="Exports" className="flex flex-col overflow-hidden rounded-lg border border-line bg-card">
            {shown.map((r) => (
              <ExportRow key={r.key} row={r} focused={focus !== null && (r.task?.id === focus || r.entry?.taskId === focus)} projectName={r.task?.projectId === projectId ? projectName : null} />
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function match(r: Row, f: Filter): boolean {
  if (f === 'all') return true;
  if (f === 'active') return r.status === 'queued' || r.status === 'running' || r.status === 'paused';
  return r.status === f;
}

function ExportRow({ row, focused, projectName }: { row: Row; focused: boolean; projectName: string | null }) {
  const go = useGo();
  const { task, entry, status } = row;
  const name = task?.name ?? `Export · ${entry?.fileName ?? entry?.presetName ?? 'video'}`;
  const project = entry?.projectName ?? projectName;
  const detail = entry ? [entry.fileName, entry.presetName, QUALITY[entry.config.quality]].filter(Boolean).join(' · ') : null;
  const active = task ? isActive(task) : false;
  const pct = task ? percent(task) : status === 'done' ? 100 : 0;
  const line = task ? progressText(task) : status === 'done' ? 'Finished' : status === 'cancelled' ? 'Cancelled' : 'Failed';
  const error = task?.error;
  const show = async () => {
    if (!entry) return;
    const r = await window.msApi?.shell.showInFolder({ target: { exportId: entry.exportId } });
    if (r && !r.ok) toast({ tone: 'error', title: 'The file could not be shown', detail: r.error.message });
  };
  return (
    <li
      className={cx('flex flex-col gap-8 border-b border-line-subtle px-16 py-12 last:border-b-0', focused && 'bg-raised')}
      data-export-row={task?.id ?? entry?.taskId}
      data-status={status}
      aria-current={focused ? 'true' : undefined}
    >
      <div className="flex items-center gap-16">
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <span className="truncate text-body font-semibold text-fg">{name}</span>
          <span className="truncate text-label text-fg-2">{[project, when(row.at)].filter(Boolean).join(' · ')}</span>
          {detail ? <span className="truncate text-[11px] text-fg-3">{detail}</span> : null}
        </div>
        <div className="flex w-300 shrink-0 flex-col gap-4">
          <div className="flex items-center gap-8 text-label">
            <span className="min-w-0 flex-1 truncate text-fg-2">{line}</span>
            <span className="font-semibold tabular-nums text-fg">{pct}%</span>
          </div>
          <ProgressBar size={4} label={`${name} progress`} value={pct / 100} valueText={`${pct}%${task?.stage ? `, ${task.stage}` : ''}`} />
        </div>
        <span className="w-80 shrink-0 text-label tabular-nums text-fg-2">{entry?.bytes !== undefined ? size(entry.bytes) : '—'}</span>
        <TaskStatusChip status={status} className="w-96 shrink-0 justify-center" />
        <div className="flex w-72 shrink-0 justify-end gap-4">
          {active && task ? <IconButton icon="close" label={`Cancel ${name}`} onClick={() => void cancelTask(task.id)} /> : null}
          {status === 'done' && entry?.fileName ? <IconButton icon="open" label={`Show ${entry.fileName} in folder`} onClick={() => void show()} /> : null}
          {task && !task.restored && (status === 'cancelled' || (status === 'failed' && task.error?.retryable)) ? <IconButton icon="relink" label={`Retry ${name}`} onClick={() => void retryTask(task.id)} /> : null}
        </div>
      </div>
      {status === 'failed' && error ? (
        <div className="flex items-center gap-12 rounded-md border border-error bg-app px-12 py-8" role="alert">
          <p className="flex-1 text-label text-fg">
            <span className="font-semibold text-error-text">Error: </span>
            {error.message}
          </p>
          {error.fix ? (
            <Button
              size="sm"
              onClick={() => {
                const to = parseRoute(error.fix!.route);
                if (to) go(to);
              }}
            >
              {error.fix.label}
            </Button>
          ) : null}
        </div>
      ) : null}
    </li>
  );
}
