// The export-finished toast's trigger (SYS-04, MVP_SCOPE §4 step 11, DEV-162): only an export of this session that goes from active to done.
import { describe, expect, it } from 'vitest';
import { finishedExports } from '../../src/renderer/state/finishedExports';
import type { BackgroundTask } from '../../src/shared/schema';

const t = (over: Partial<BackgroundTask>): BackgroundTask => ({
  id: 't1',
  kind: 'export',
  name: 'Export · film',
  resourceClass: 'gpu',
  status: 'running',
  progress: 0.5,
  pausable: false,
  createdAt: '2026-12-18T10:00:00Z',
  ...over,
});

describe('finishedExports', () => {
  it('reports an export that was running and is done', () => {
    expect(finishedExports([t({})], [t({ status: 'done', progress: 1 })]).map((x) => x.id)).toEqual(['t1']);
  });
  it('does not report it twice, a cancelled or failed export, another kind, a restored task, or one first seen as done', () => {
    const done = t({ status: 'done', progress: 1 });
    expect(finishedExports([done], [done])).toEqual([]);
    expect(finishedExports([t({})], [t({ status: 'cancelled' })])).toEqual([]);
    expect(finishedExports([t({})], [t({ status: 'failed' })])).toEqual([]);
    expect(finishedExports([t({ kind: 'import' })], [t({ kind: 'import', status: 'done' })])).toEqual([]);
    expect(finishedExports([t({ restored: true })], [t({ restored: true, status: 'done' })])).toEqual([]);
    expect(finishedExports([], [done])).toEqual([]);
  });
});
