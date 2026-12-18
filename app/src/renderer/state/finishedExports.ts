import { isActive, type BackgroundTask } from '../../shared/schema';

/** Exports of this session that were active in `before` and are done in `after`: SYS-04, MVP_SCOPE §4 step 11 ("a toast appears"). */
export function finishedExports(before: readonly BackgroundTask[], after: readonly BackgroundTask[]): BackgroundTask[] {
  const was = new Map(before.map((t) => [t.id, t]));
  return after.filter((t) => t.kind === 'export' && t.status === 'done' && !t.restored && was.has(t.id) && isActive(was.get(t.id)!));
}
