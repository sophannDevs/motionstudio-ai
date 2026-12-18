// Memory admission and estimates (TASK-02 AC2, EXPORT-02 AC3, DEV-111). The free-memory figure is a fake here; the
// real one (Electron, free + file cache + purgeable on macOS) is described in the DEV-111 record.
import { describe, expect, it, vi } from 'vitest';
import { createExportService, measuredRate, type ExportHistoryEntry } from '../../src/main/export/service';
import { createTaskService } from '../../src/main/tasks/service';
import { EXPORT_BASE_BYTES, SEED_PIXELS_PER_SECOND, estimateBytes, estimateMs, exportMemoryBytes } from '../../src/shared/export';
import { NEW_PROJECT_DEFAULTS, TIMEBASE, newProjectDocument } from '../../src/shared/schema';

const doc = () => newProjectDocument({ ids: { project: 'p1', scene: 's1', camera: 'c1' }, name: 'Demo', settings: NEW_PROJECT_DEFAULTS.settings, now: '2026-12-18T10:00:00.000Z', appVersion: '0.1.0' });
const req = { projectId: 'p1', document: doc(), config: { presetId: 'youtube' as const, quality: 'standard' as const, fileName: 'film' }, range: { kind: 'project' as const } };

function setup(free: number | undefined, history: ExportHistoryEntry[] = []) {
  let n = 0;
  const tasks = createTaskService({ newId: () => `t${++n}`, now: () => new Date('2026-12-18T10:00:00Z'), save: async () => undefined });
  const exp = createExportService({
    tasks,
    encoder: () => true,
    context: async () => ({ session: 's', missing: new Set<string>() }),
    jobDeps: () => ({ ffmpeg: 'ffmpeg', videoEncoder: 'h264_videotoolbox', stagingRoot: '/nonexistent\0', openWindow: () => { throw new Error('no window'); }, log: { info: vi.fn(), warn: vi.fn() } }),
    history: { all: () => history, add: async () => undefined, replace: async () => undefined, settled: async () => undefined },
    freeMemory: () => free,
  });
  return { tasks, exp };
}

describe('memory admission (TASK-02 AC2)', () => {
  const need = exportMemoryBytes(1920, 1080);
  it('does not start a job that needs more than is free, and says why', async () => {
    const { tasks, exp } = setup(need - 1);
    const check = await exp.preflight(1, req);
    expect(check.ok && check.value.problems.find((p) => p.code === 'memory')).toMatchObject({ kind: 'blocker' });
    expect(check.ok && check.value.problems.find((p) => p.code === 'memory')!.message).toMatch(/Not enough free memory.*GB is free/);
    const r = await exp.start(1, req, '/tmp/out/film.mp4');
    expect(r.ok).toBe(false);
    expect(tasks.all()).toHaveLength(0);
  });
  it('starts when enough is free, and when the platform gives no figure', async () => {
    for (const free of [need, undefined]) {
      const { tasks, exp } = setup(free);
      expect((await exp.start(1, req, '/tmp/out/film.mp4')).ok).toBe(true);
      expect(tasks.all()).toHaveLength(1);
    }
  });
  it('needs more for a bigger picture', () => {
    expect(exportMemoryBytes(1080, 1920)).toBe(exportMemoryBytes(1920, 1080));
    expect(exportMemoryBytes(3840, 2160)).toBeGreaterThan(need);
    expect(need).toBeGreaterThan(EXPORT_BASE_BYTES);
  });
});

describe('estimates (EXPORT-02 AC3)', () => {
  it('sizes from the bitrate and the length', () => {
    expect(estimateBytes(8000, 10)).toBe(Math.round(((8000 + 192) * 1000 * 10) / 8));
  });
  it('uses the seed rate before any export has finished, then the median of this machine\'s', () => {
    expect(measuredRate([])).toBe(SEED_PIXELS_PER_SECOND);
    const entry = (durationMs: number): ExportHistoryEntry => ({ exportId: 'x', taskId: 't', projectId: 'p1', projectName: 'Demo', presetName: 'YouTube 16:9', config: req.config, range: { kind: 'project', startTick: 0, endTick: 10 * TIMEBASE }, status: 'done', durationMs, finishedAt: '2026-12-18T10:00:00Z' });
    // 300 frames of 1920×1080 in 10 s = 62.2 Mpx/s
    expect(measuredRate([entry(10_000)])).toBeCloseTo((1920 * 1080 * 300) / 10, -3);
    expect(estimateMs(1920, 1080, 300, measuredRate([entry(10_000)]))).toBeCloseTo(10_000, -2);
    expect(measuredRate([{ ...entry(10_000), status: 'failed' }])).toBe(SEED_PIXELS_PER_SECOND);
  });
  it('is returned with the check', async () => {
    const { exp } = setup(undefined);
    const r = await exp.preflight(1, req);
    expect(r.ok && r.value.estimate.bytes).toBe(estimateBytes(8000, 10));
    expect(r.ok && r.value.estimate.durationMs).toBe(estimateMs(1920, 1080, 300, SEED_PIXELS_PER_SECOND));
  });
});
