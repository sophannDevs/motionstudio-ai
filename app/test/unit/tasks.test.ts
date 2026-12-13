// The task service (TASK-01, DEV-048): statuses, slots, progress, cancel, failure text and Retry.
import { describe, expect, it, vi } from 'vitest';
import { TaskFailure, coalesce, createTaskService, type TaskRun } from '../../src/main/tasks/service';
import { BackgroundTaskSchema } from '../../src/shared/schema';

function deferred() {
  let resolve!: () => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<void>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}
const tick = () => new Promise((r) => setTimeout(r, 0));

function service() {
  let n = 0;
  const changed = vi.fn();
  const s = createTaskService({ newId: () => `t${++n}`, now: () => new Date('2026-12-13T10:00:00Z'), changed });
  return { s, changed };
}
const spec = (name = 'Export · film') => ({ kind: 'export' as const, name, projectId: 'p1', resourceClass: 'gpu' as const });

describe('task service (TASK-01)', () => {
  it('runs a task from queued to done with progress that never goes down, and every task is schema-valid', async () => {
    const { s, changed } = service();
    const gate = deferred();
    let run: TaskRun | undefined;
    const id = s.submit(spec(), async (r) => {
      run = r;
      await gate.promise;
      return { resultRef: { kind: 'file', id: 'out1' } };
    });
    expect(s.get(id)!.status).toBe('running');
    run!.progress(0.4, 'Rendering');
    run!.progress(0.2);
    run!.progress(7);
    expect(s.get(id)).toMatchObject({ progress: 1, stage: 'Rendering' });
    gate.resolve();
    await tick();
    expect(s.get(id)).toMatchObject({ status: 'done', progress: 1, resultRef: { kind: 'file', id: 'out1' }, endedAt: '2026-12-13T10:00:00.000Z' });
    expect(changed).toHaveBeenCalled();
    for (const t of s.all()) expect(BackgroundTaskSchema.safeParse(t).success).toBe(true);
  });

  it('runs exports one at a time: the second queues behind the first (DD-05, DD-19)', async () => {
    const { s } = service();
    const a = deferred();
    const first = s.submit(spec('A'), () => a.promise);
    const second = s.submit(spec('B'), async () => undefined);
    expect([s.get(first)!.status, s.get(second)!.status]).toEqual(['running', 'queued']);
    a.resolve();
    await tick();
    await tick();
    expect([s.get(first)!.status, s.get(second)!.status]).toEqual(['done', 'done']);
  });

  it('cancels a queued task at once and a running one through its signal', async () => {
    const { s } = service();
    const a = deferred();
    let signal: AbortSignal | undefined;
    const first = s.submit(spec('A'), (r) => {
      signal = r.signal;
      r.signal.addEventListener('abort', () => a.reject(new Error('stopped')));
      return a.promise;
    });
    const second = s.submit(spec('B'), async () => undefined);
    expect(s.cancel(second)).toBe(true);
    expect(s.get(second)!.status).toBe('cancelled');
    expect(s.cancel(first)).toBe(true);
    expect(signal!.aborted).toBe(true);
    expect(s.get(first)!.stage).toBe('Cancelling');
    await tick();
    expect(s.get(first)!.status).toBe('cancelled');
    expect(s.get(first)!.error).toBeUndefined();
    expect(s.cancel(first)).toBe(false);
  });

  it('keeps a failure’s message and fix route; anything else becomes a plain message; Retry makes a new task', async () => {
    const { s } = service();
    let calls = 0;
    const id = s.submit(spec(), async () => {
      calls += 1;
      if (calls === 1) throw new TaskFailure({ code: 'E_ENCODER', message: 'The encoder stopped: invalid frame size.', retryable: true, fix: { label: 'Relink media', route: '/library' } });
    });
    await tick();
    expect(s.get(id)).toMatchObject({ status: 'failed', error: { code: 'E_ENCODER', message: 'The encoder stopped: invalid frame size.', fix: { route: '/library' } } });
    const again = s.retry(id)!;
    expect(again).not.toBe(id);
    await tick();
    expect(s.get(again)!.status).toBe('done');
    expect(s.retry(again)).toBeNull();

    const other = s.submit(spec(), async () => {
      throw new Error('/Users/someone/secret/path exploded');
    });
    await tick();
    expect(s.get(other)!.error!.message).not.toContain('/Users');
  });

  it('counts active tasks per project, for the quit guard', () => {
    const { s } = service();
    s.submit(spec(), () => new Promise(() => undefined));
    s.submit({ ...spec(), projectId: 'p2' }, async () => undefined);
    expect(s.activeCount()).toBe(2);
    expect(s.activeCount('p2')).toBe(1);
    s.cancelAll();
    expect(s.list('active').length).toBe(1); // the running one ends when its job settles
  });
});

describe('coalesce (IPC-81: at most 4 snapshots a second)', () => {
  it('collapses a burst into one call', () => {
    const fn = vi.fn();
    const timers: (() => void)[] = [];
    const c = coalesce(fn, 250, { set: (f) => timers.push(f) });
    c();
    c();
    c();
    expect(timers).toHaveLength(1);
    timers[0]!();
    expect(fn).toHaveBeenCalledTimes(1);
    c();
    expect(timers).toHaveLength(2);
  });
});
