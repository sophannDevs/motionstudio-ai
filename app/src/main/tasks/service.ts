// The task service (TASK-01, DEV-048; ARCHITECTURE ARC-16). One queue in main for long work. A task is queued,
// then runs when its resource class has a free slot (DD-05: exports one at a time), and ends done, failed or
// cancelled. Progress is 0 to 1 and never goes down while running. A failure keeps its message and fix route;
// Retry starts a new task from the same job. No Electron import, so it is unit-tested directly.
import { isActive, type BackgroundTask, type TaskError } from '../../shared/schema';

export interface TaskRun {
  readonly signal: AbortSignal;
  /** Reports progress (clamped to 0–1 and never lower than before) and, optionally, the stage name. */
  progress(value: number, stage?: string): void;
}

export interface TaskResult {
  resultRef?: BackgroundTask['resultRef'];
}

/** A job that can run, and run again on Retry. */
export type TaskJob = (run: TaskRun) => Promise<TaskResult | void>;

export type TaskSpec = Pick<BackgroundTask, 'kind' | 'name' | 'projectId' | 'resourceClass'>;

/** A failure with words the user can act on. Anything else thrown becomes a generic message. */
export class TaskFailure extends Error {
  constructor(readonly error: TaskError) {
    super(error.message);
  }
}

/** Running tasks per resource class [A]; exports (gpu) run one at a time (DD-05). */
export const SLOTS: Record<BackgroundTask['resourceClass'], number> = { gpu: 1, cpuHeavy: 1, light: 4 };
/** Finished tasks kept for the session [A]. A persistent history is TASK-03 (M4b). */
export const HISTORY = 50;

interface Entry {
  task: BackgroundTask;
  spec: TaskSpec;
  job: TaskJob;
  abort: AbortController;
}

export interface TaskServiceDeps {
  newId: () => string;
  now?: () => Date;
  /** Called after every change; the caller coalesces snapshots (IPC-81). */
  changed?: () => void;
  log?: { warn: (scope: string, msg: string, extra?: Record<string, unknown>) => void };
}

export function createTaskService(d: TaskServiceDeps) {
  const now = () => (d.now ?? (() => new Date()))().toISOString();
  const entries = new Map<string, Entry>();
  const order: string[] = [];
  const changed = () => d.changed?.();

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
    prune();
    changed();
    pump();
  }

  function start(e: Entry) {
    patch(e, { status: 'running', startedAt: now() });
    changed();
    const run: TaskRun = {
      signal: e.abort.signal,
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
      p = e.job(run);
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
          err instanceof TaskFailure ? err.error : { code: 'E_INTERNAL', message: 'The task failed unexpectedly. Try again; if it keeps failing, check the log.', retryable: true };
        if (!(err instanceof TaskFailure)) d.log?.warn('tasks', 'task failed', { kind: e.task.kind, error: err instanceof Error ? err.name : typeof err });
        finish(e, { status: 'failed', error });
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
      if (!e || (e.task.status !== 'failed' && e.task.status !== 'cancelled')) return null;
      return submit(e.spec, e.job);
    },
    get(id: string): BackgroundTask | undefined {
      return entries.get(id)?.task;
    },
    list(scope: 'active' | 'history'): BackgroundTask[] {
      return order.map((id) => entries.get(id)!.task).filter((t) => (scope === 'active' ? isActive(t) : !isActive(t)));
    },
    /** Everything the renderer mirrors: active tasks, then the recent history. */
    all(): BackgroundTask[] {
      return order.map((id) => entries.get(id)!.task);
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
