// The task service (TASK-01, DEV-048; ARCHITECTURE ARC-16). One queue in main for long work. A task is queued,
// then runs when its resource class has a free slot (DD-05: exports one at a time), and ends done, failed or
// cancelled. Progress is 0 to 1 and never goes down while running. A failure keeps its message and fix route;
// Retry starts a new task from the same job. No Electron import, so it is unit-tested directly.
// DEV-111: tasks are written to tasks-history.json (DATABASE_SCHEMA §5.5) on every status change, never on
// progress, so a task that was queued or running when the app stopped is shown at the next start as failed with
// E_INTERRUPTED. Such a restored task has no job behind it and cannot be retried.
import { z } from 'zod';
import { href } from '../../shared/nav/routes';
import { BackgroundTaskSchema, isActive, MAX_TASKS, TaskErrorSchema, type BackgroundTask, type TaskError } from '../../shared/schema';

export interface TaskRun {
  /** This run's task ID: a retry is a new task with a new ID. */
  readonly id: string;
  readonly signal: AbortSignal;
  /** Names a partial file this run may leave if the app stops (null once it is gone), so the next start deletes it. */
  partialFile(path: string | null): void;
  /** Reports progress (clamped to 0–1 and never lower than before) and, optionally, the stage name. */
  progress(value: number, stage?: string): void;
}

export interface TaskResult {
  resultRef?: BackgroundTask['resultRef'];
}

/** A job that can run, and run again on Retry. */
export type TaskJob = (run: TaskRun) => Promise<TaskResult | void>;

export type TaskSpec = Pick<BackgroundTask, 'kind' | 'name' | 'projectId' | 'resourceClass'> & {
  /** The caller's own key, kept for Retry and given to end listeners (the export history finds its job by it). */
  tag?: string;
  /** The screen that owns this kind of task: the Fix link of any failure that names none (TASK-03 AC2, RA-10). */
  fix?: TaskError['fix'];
};

/** A failure with words the user can act on. Anything else thrown becomes a generic message. */
export class TaskFailure extends Error {
  constructor(readonly error: TaskError) {
    super(error.message);
  }
}

/** Running tasks per resource class [A]; exports (gpu) run one at a time (DD-05). */
export const SLOTS: Record<BackgroundTask['resourceClass'], number> = { gpu: 1, cpuHeavy: 1, light: 4 };
/** Finished tasks kept, in memory and in tasks-history.json (DATABASE_SCHEMA §5.5). */
export const HISTORY = 200;

/** A task as tasks-history.json holds it: the task and, for an export, the partial file it may leave (main only). */
export const StoredTaskSchema = BackgroundTaskSchema.extend({ partialPath: z.string().min(1).max(4096).optional() });
export type StoredTask = z.infer<typeof StoredTaskSchema>;
/** Most entries the file holds: the history and the tasks still active when it was written [A]. */
export const STORED_MAX = HISTORY + 100;

/** The message shown for a task the app stopped during (§5.5). */
export const INTERRUPTED_MESSAGE = 'The app closed before this task finished. Start it again.';

/**
 * Tasks read at startup (§5.5): every one is marked restored; one that was still queued, running or paused is
 * recorded as failed with E_INTERRUPTED. Not retryable, unlike §5.5 says, because its job did not survive the
 * restart; an export links back to the Export dialog instead. Returns the partial files to delete.
 */
export function restoreTasks(stored: readonly StoredTask[], nowIso: string): { tasks: BackgroundTask[]; partials: string[] } {
  const partials: string[] = [];
  const tasks: BackgroundTask[] = [];
  for (const s of stored) {
    const { partialPath, ...task } = s;
    if (partialPath) partials.push(partialPath);
    if (!isActive(task)) {
      tasks.push({ ...task, restored: true });
      continue;
    }
    const { stage: _stage, etaMs: _eta, ...rest } = task;
    const error: TaskError = {
      code: 'E_INTERRUPTED',
      message: INTERRUPTED_MESSAGE,
      retryable: false,
      ...(task.kind === 'export' ? { fix: { label: 'Open Export', route: href({ to: 'editor', export: true }) } } : {}),
    };
    tasks.push({ ...rest, status: 'failed', endedAt: nowIso, error, restored: true });
  }
  return { tasks, partials };
}

const GENERIC: TaskError = { code: 'E_INTERNAL', message: 'The task failed unexpectedly. Try again; if it keeps failing, check the log.', retryable: true };

/**
 * A failure as it is stored and sent: checked against the schema, so a fix link that names no app route (SYS-02
 * AC2) is dropped here, before it can reach tasks-history.json or a snapshot. Anything else invalid becomes the
 * generic failure.
 */
export function checkedError(error: TaskError): TaskError {
  if (TaskErrorSchema.safeParse(error).success) return error;
  const { fix: _fix, ...rest } = error;
  return TaskErrorSchema.safeParse(rest).success ? rest : GENERIC;
}

interface Entry {
  task: BackgroundTask;
  spec: TaskSpec;
  /** Null for a task restored from the history. */
  job: TaskJob | null;
  abort: AbortController;
  partialPath?: string;
}

export interface TaskServiceDeps {
  newId: () => string;
  now?: () => Date;
  /** Called after every change; the caller coalesces snapshots (IPC-81). */
  changed?: () => void;
  log?: { warn: (scope: string, msg: string, extra?: Record<string, unknown>) => void };
  /** Writes the task list, newest first, on every status change (tasks-history.json). */
  save?: (tasks: StoredTask[]) => Promise<void>;
  /** Tasks from the last run, already passed through `restoreTasks`. */
  restored?: readonly BackgroundTask[];
}

export function createTaskService(d: TaskServiceDeps) {
  const now = () => (d.now ?? (() => new Date()))().toISOString();
  const entries = new Map<string, Entry>();
  const order: string[] = [];
  const changed = () => d.changed?.();
  const endListeners = new Set<(t: BackgroundTask, tag: string | undefined) => void>();

  function stored(): StoredTask[] {
    return [...order]
      .reverse()
      .map((id) => {
        const e = entries.get(id)!;
        return e.partialPath && isActive(e.task) ? { ...e.task, partialPath: e.partialPath } : e.task;
      })
      .slice(0, STORED_MAX);
  }
  let saving: Promise<void> = Promise.resolve();
  function persist() {
    if (!d.save) return;
    saving = d.save(stored()).catch((err: unknown) => d.log?.warn('tasks', 'task history not written', { error: err instanceof Error ? err.name : typeof err }));
  }

  // The restored history, newest last in `order` like everything else.
  const restored = [...(d.restored ?? [])].sort((a, b) => (a.createdAt < b.createdAt ? -1 : a.createdAt > b.createdAt ? 1 : 0)).slice(-HISTORY);
  for (const t of restored) {
    if (entries.has(t.id)) continue;
    entries.set(t.id, { task: t, spec: { kind: t.kind, name: t.name, resourceClass: t.resourceClass }, job: null, abort: new AbortController() });
    order.push(t.id);
  }

  const patch = (e: Entry, p: Partial<BackgroundTask>) => {
    e.task = { ...e.task, ...p };
  };

  function prune() {
    const finished = order.filter((id) => !isActive(entries.get(id)!.task));
    for (const id of finished.slice(0, Math.max(0, finished.length - HISTORY))) {
      entries.delete(id);
      order.splice(order.indexOf(id), 1);
    }
  }

  function pump() {
    for (const id of order) {
      const e = entries.get(id)!;
      if (e.task.status !== 'queued') continue;
      const busy = order.filter((x) => {
        const t = entries.get(x)!.task;
        return t.status === 'running' && t.resourceClass === e.task.resourceClass;
      }).length;
      if (busy >= SLOTS[e.task.resourceClass]) continue;
      start(e);
    }
  }

  function finish(e: Entry, p: Partial<BackgroundTask>) {
    if (!isActive(e.task)) return;
    patch(e, { ...p, endedAt: now() });
    delete e.partialPath;
    prune();
    persist();
    for (const l of endListeners) {
      try {
        l(e.task, e.spec.tag);
      } catch (err) {
        d.log?.warn('tasks', 'end listener failed', { error: err instanceof Error ? err.name : typeof err });
      }
    }
    changed();
    pump();
  }

  function start(e: Entry) {
    patch(e, { status: 'running', startedAt: now() });
    persist();
    changed();
    const run: TaskRun = {
      id: e.task.id,
      signal: e.abort.signal,
      partialFile(path) {
        if (!isActive(e.task)) return;
        if (path) e.partialPath = path;
        else delete e.partialPath;
        persist();
      },
      progress(value, stage) {
        if (e.task.status !== 'running') return;
        const v = Math.max(e.task.progress, Math.min(1, Math.max(0, Number.isFinite(value) ? value : 0)));
        if (v === e.task.progress && (stage === undefined || stage === e.task.stage)) return;
        patch(e, stage === undefined ? { progress: v } : { progress: v, stage });
        changed();
      },
    };
    let p: Promise<TaskResult | void>;
    try {
      p = e.job!(run);
    } catch (err) {
      p = Promise.reject(err);
    }
    p.then(
      (r) => {
        if (e.abort.signal.aborted) return finish(e, { status: 'cancelled' });
        finish(e, { status: 'done', progress: 1, ...(r && r.resultRef ? { resultRef: r.resultRef } : {}) });
      },
      (err: unknown) => {
        if (e.abort.signal.aborted) return finish(e, { status: 'cancelled' });
        const error: TaskError =
          err instanceof TaskFailure ? err.error : GENERIC;
        if (!(err instanceof TaskFailure)) d.log?.warn('tasks', 'task failed', { kind: e.task.kind, error: err instanceof Error ? err.name : typeof err });
        const own = checkedError(error);
        finish(e, { status: 'failed', error: own.fix || !e.spec.fix ? own : checkedError({ ...own, fix: e.spec.fix }) });
      },
    );
  }

  function submit(spec: TaskSpec, job: TaskJob): string {
    const id = d.newId();
    const task: BackgroundTask = {
      id,
      kind: spec.kind,
      name: spec.name,
      ...(spec.projectId ? { projectId: spec.projectId } : {}),
      resourceClass: spec.resourceClass,
      status: 'queued',
      progress: 0,
      pausable: false,
      createdAt: now(),
    };
    entries.set(id, { task, spec, job, abort: new AbortController() });
    order.push(id);
    persist();
    changed();
    pump();
    return id;
  }

  return {
    submit,
    /** Cancels a queued or running task. A running job is told through its signal and ends as cancelled. */
    cancel(id: string): boolean {
      const e = entries.get(id);
      if (!e || !isActive(e.task)) return false;
      const wasQueued = e.task.status === 'queued';
      e.abort.abort();
      if (wasQueued) finish(e, { status: 'cancelled' });
      else {
        patch(e, { stage: 'Cancelling' });
        changed();
      }
      return true;
    },
    /** Starts the job of a failed or cancelled task again, as a new task. */
    retry(id: string): string | null {
      const e = entries.get(id);
      if (!e || !e.job || (e.task.status !== 'failed' && e.task.status !== 'cancelled')) return null;
      return submit(e.spec, e.job);
    },
    get(id: string): BackgroundTask | undefined {
      return entries.get(id)?.task;
    },
    list(scope: 'active' | 'history'): BackgroundTask[] {
      return order.map((id) => entries.get(id)!.task).filter((t) => (scope === 'active' ? isActive(t) : !isActive(t)));
    },
    /** Every task, oldest first. */
    all(): BackgroundTask[] {
      return order.map((id) => entries.get(id)!.task);
    },
    /**
     * What a window mirrors (IPC-81, IPC-30), oldest first and at most MAX_TASKS: every active task it may see,
     * then the newest finished tasks in the room left, so a long history never pushes out an active task.
     */
    visible(activeVisible: (t: BackgroundTask) => boolean, finishedVisible: (t: BackgroundTask) => boolean = activeVisible): BackgroundTask[] {
      const all = order.map((id) => entries.get(id)!.task);
      const active = all.filter((t) => isActive(t) && activeVisible(t)).slice(-MAX_TASKS);
      const room = MAX_TASKS - active.length;
      const finished = room > 0 ? all.filter((t) => !isActive(t) && finishedVisible(t)).slice(-room) : [];
      const keep = new Set([...active, ...finished]);
      return all.filter((t) => keep.has(t));
    },
    /** IPC-35: forgets every finished task; active tasks stay. Returns how many were removed. */
    clearHistory(): number {
      const gone = order.filter((id) => !isActive(entries.get(id)!.task));
      for (const id of gone) {
        entries.delete(id);
        order.splice(order.indexOf(id), 1);
      }
      if (gone.length > 0) {
        persist();
        changed();
      }
      return gone.length;
    },
    /** Called once for each task that reaches done, failed or cancelled (the export history listens). */
    onEnd(listener: (t: BackgroundTask, tag: string | undefined) => void): () => void {
      endListeners.add(listener);
      return () => endListeners.delete(listener);
    },
    /** Resolves when the last history write has finished (quit waits for it). */
    settled(): Promise<void> {
      return saving;
    },
    activeCount(projectId?: string): number {
      return order.filter((id) => {
        const t = entries.get(id)!.task;
        return isActive(t) && (projectId === undefined || t.projectId === projectId);
      }).length;
    },
    /** Cancels everything still active (quit). */
    cancelAll(): void {
      for (const id of [...order]) this.cancel(id);
    },
  };
}
export type TaskService = ReturnType<typeof createTaskService>;

/** Calls `fn` at most once per `ms`, always ending with a call after the last request (IPC-81). */
export function coalesce(fn: () => void, ms: number, timer: { set: (f: () => void, ms: number) => unknown } = { set: (f, t) => setTimeout(f, t) }) {
  let pending = false;
  let last = -Infinity;
  return () => {
    if (pending) return;
    const wait = Math.max(0, last + ms - Date.now());
    pending = true;
    timer.set(() => {
      pending = false;
      last = Date.now();
      fn();
    }, wait);
  };
}
