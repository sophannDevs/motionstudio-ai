// Export in main (DEV-049, DEV-110): the pre-export check with main's own knowledge (which files exist, whether
// the encoder is there), and starting a job on the task service. Main checks again at start, so the dialog
// cannot skip a blocker (EXPORT-05). DEV-111: every export that ends (done, failed, or cancelled, even while
// still queued) is added to export-history.json (DATABASE_SCHEMA §5.3) when its task ends.
import { basename, isAbsolute } from 'node:path';
import { href } from '../../shared/nav/routes';
import { z } from 'zod';
import { BUILTIN_PRESETS, AUDIO_KBPS, SEED_PIXELS_PER_SECOND, estimateBytes, estimateMs, exportMemoryBytes, frameCount, outputName, preflight, resolveRange, usedAssets, videoKbps, presetFits, REFRAME_REASON } from '../../shared/export';
import { fail, ok, type ExportJob, type ProjectDocument, type Result } from '../../shared/schema';
import { TIMEBASE } from '../../shared/schema';
import type { RangeChoice } from '../../shared/export';
import { ExportHistoryViewSchema, type BackgroundTask, type ExportConfig, type ExportHistoryView, type PreflightProblemSchema } from '../../shared/schema';
import { TaskFailure, type TaskService } from '../tasks/service';
import { exportJob, type ExportJobDeps } from './job';

type Problem = z.infer<typeof PreflightProblemSchema>;

/** An absolute local .mp4 path: no network (UNC) paths and no NUL, since the file is edited outside the app (security review S1). */
export function isLocalMp4Path(p: string): boolean {
  return isAbsolute(p) && !p.includes('\0') && !p.startsWith('\\\\') && !p.startsWith('//') && /\.mp4$/i.test(p);
}

/** An export-history.json entry (§5.3): the view plus the absolute output path, which stays in main. */
export const ExportHistoryEntrySchema = ExportHistoryViewSchema.omit({ fileName: true }).extend({ outputPath: z.string().min(1).max(4096).refine(isLocalMp4Path, 'not a local .mp4 path').optional() });
export type ExportHistoryEntry = z.infer<typeof ExportHistoryEntrySchema>;

export interface ExportHistoryPort {
  all(): readonly ExportHistoryEntry[];
  add(e: ExportHistoryEntry): Promise<void>;
  replace(entries: readonly ExportHistoryEntry[]): Promise<void>;
  settled(): Promise<void>;
}

/** What the history needs to know about a job, kept by its task tag so a Retry records the same export. */
interface JobMeta {
  projectId: string;
  projectName: string;
  presetName: string;
  config: ExportConfig;
  range: ExportHistoryEntry['range'];
  outputPath: string;
}

export interface ExportServiceDeps {
  tasks: TaskService;
  /** Whether FFmpeg with the platform's H.264 encoder and aac was found (checked once at startup). */
  encoder: () => boolean;
  context: (projectId: string, windowId: number, assetIds: Iterable<string>) => Promise<{ session: string; missing: Set<string> } | null>;
  jobDeps: () => ExportJobDeps | null;
  history?: ExportHistoryPort;
  /** Memory a new job can use, in bytes, or undefined when this platform gives no usable figure (TASK-02 AC2). */
  freeMemory?: () => number | undefined;
  newId?: () => string;
  /** The size of a finished file, or undefined when it cannot be read. */
  fileBytes?: (path: string) => Promise<number | undefined>;
  log?: { warn: (s: string, m: string, e?: Record<string, unknown>) => void };
}

interface Request {
  projectId: string;
  document: ProjectDocument;
  config: ExportConfig;
  range: RangeChoice;
}

const gib = (n: number) => (n / 2 ** 30).toFixed(1);

/** Pixels per second of this machine's finished exports (the last ten), or the seed before there is one. */
export function measuredRate(entries: readonly ExportHistoryEntry[]): number {
  const rates = entries
    .filter((e) => e.status === 'done' && e.durationMs > 0)
    .slice(0, 10)
    .map((e) => {
      const p = BUILTIN_PRESETS.find((x) => x.name === e.presetName);
      return p ? (p.width * p.height * frameCount(e.range.startTick, e.range.endTick, p.fps)) / (e.durationMs / 1000) : 0;
    })
    .filter((r) => r > 0)
    .sort((a, b) => a - b);
  return rates.length ? rates[Math.floor(rates.length / 2)]! : SEED_PIXELS_PER_SECOND;
}

export function createExportService(d: ExportServiceDeps) {
  const meta = new Map<string, JobMeta>();
  let tagN = 0;
  const ms = (iso: string | undefined) => (iso ? Date.parse(iso) : NaN);

  async function record(t: BackgroundTask, m: JobMeta) {
    if (!d.history || (t.status !== 'done' && t.status !== 'failed' && t.status !== 'cancelled')) return;
    const end = ms(t.endedAt);
    const began = ms(t.startedAt);
    const durationMs = Number.isFinite(end) && Number.isFinite(began) ? Math.max(0, Math.round(end - began)) : 0;
    const bytes = t.status === 'done' ? await d.fileBytes?.(m.outputPath) : undefined;
    const entry: ExportHistoryEntry = {
      exportId: d.newId?.() ?? `x-${t.id}`,
      taskId: t.id,
      projectId: m.projectId,
      projectName: m.projectName,
      presetName: m.presetName,
      config: m.config,
      range: m.range,
      status: t.status,
      ...(t.status === 'done' ? { outputPath: m.outputPath } : {}),
      ...(bytes !== undefined ? { bytes } : {}),
      durationMs,
      finishedAt: t.endedAt ?? new Date().toISOString(),
    };
    await d.history.add(entry);
  }
  const recording = new Set<Promise<void>>();
  d.tasks.onEnd((t, tag) => {
    const m = tag !== undefined ? meta.get(tag) : undefined;
    if (t.kind !== 'export' || !m) return;
    const p = record(t, m).catch((err: unknown) => d.log?.warn('export', 'export history not written', { error: err instanceof Error ? err.name : typeof err }));
    recording.add(p);
    void p.finally(() => recording.delete(p));
  });

  async function check(windowId: number, req: Request) {
    const preset = BUILTIN_PRESETS.find((p) => p.id === req.config.presetId)!;
    const range = resolveRange(req.document, req.range);
    const used = 'problem' in range ? new Set<string>() : usedAssets(req.document, range.start, range.end);
    const ctx = await d.context(req.projectId, windowId, used);
    if (!ctx) return null;
    const problems: Problem[] = preflight(req.document, { range, fileName: req.config.fileName, missing: ctx.missing, encoder: d.encoder() });
    if (!presetFits(preset, req.document.settings)) problems.unshift({ kind: 'blocker', code: 'preset', message: `${preset.name}: ${REFRAME_REASON}.` });
    const frames = 'problem' in range ? 0 : frameCount(range.start, range.end, preset.fps);
    // A job that needs more memory than is free is not started, and the reason is shown (TASK-02 AC2).
    const need = exportMemoryBytes(preset.width, preset.height);
    const free = d.freeMemory?.();
    if (free !== undefined && need > free) problems.push({ kind: 'blocker', code: 'memory', message: `Not enough free memory: this export needs about ${gib(need)} GB and ${gib(free)} GB is free. Close other apps and try again.` });
    return { preset, range, problems, frames, session: ctx.session };
  }

  return {
    async preflight(windowId: number, req: Request): Promise<Result<{ problems: Problem[]; frames: number; estimate: { bytes: number; durationMs: number } }>> {
      const c = await check(windowId, req);
      if (!c) return fail('E_NOT_FOUND');
      const seconds = c.frames / c.preset.fps;
      const estimate = {
        bytes: estimateBytes(videoKbps(req.config.quality, c.preset.width, c.preset.height, c.preset.fps), seconds),
        durationMs: estimateMs(c.preset.width, c.preset.height, c.frames, measuredRate(d.history?.all() ?? [])),
      };
      return ok({ problems: c.problems, frames: c.frames, estimate });
    },

    /** Starts the job after the same check; `outputPath` comes from the user's save grant. */
    async start(windowId: number, req: Request, outputPath: string): Promise<Result<{ taskId: string }>> {
      const c = await check(windowId, req);
      if (!c) return fail('E_NOT_FOUND');
      const blocker = c.problems.find((p) => p.kind === 'blocker');
      if (blocker || 'problem' in c.range) return fail('E_INVALID', { message: blocker?.message ?? 'The export cannot start.' });
      const deps = d.jobDeps();
      if (!deps) return fail('E_INVALID', { message: 'No H.264 encoder is available.' });
      const name = outputName(req.config.fileName);
      const fps = c.preset.fps;
      const job: ExportJob = {
        document: structuredClone(req.document),
        session: c.session,
        start: c.range.start,
        frames: c.frames,
        fps,
        sampleRate: req.document.settings.sampleRate,
        audioEnd: c.range.start + Math.round((c.frames * TIMEBASE) / fps),
      };
      const encode = exportJob(deps, { job, width: c.preset.width, height: c.preset.height, videoKbps: videoKbps(req.config.quality, c.preset.width, c.preset.height, fps), audioKbps: AUDIO_KBPS, outputPath });
      let first = true;
      const tag = `export-${++tagN}`;
      meta.set(tag, {
        projectId: req.projectId,
        projectName: req.document.project.name,
        presetName: c.preset.name,
        config: req.config,
        range: { kind: req.range.kind === 'inout' ? 'custom' : req.range.kind, startTick: c.range.start, endTick: c.range.end },
        outputPath,
      });
      // Every export failure links back to the Export dialog, where it can be started again (TASK-03 AC2).
      const fix = { label: 'Open Export', route: href({ to: 'editor', export: true }) };
      const taskId = d.tasks.submit({ kind: 'export', name: `Export · ${'name' in name ? name.name : 'video'}`, projectId: req.projectId, resourceClass: 'gpu', tag, fix }, async (run) => {
        // Retry runs the same job: check again that the project is still open in this session and nothing is missing.
        if (!first) {
          const again = await check(windowId, req);
          const memory = again?.problems.find((p) => p.code === 'memory');
          if (memory && again?.session === c.session && again.problems.every((p) => p.code === 'memory' || p.kind !== 'blocker')) throw new TaskFailure({ code: 'E_UNAVAILABLE', message: memory.message, retryable: true });
          if (!again || again.session !== c.session || again.problems.some((p) => p.kind === 'blocker'))
            throw new TaskFailure({ code: 'E_CONFLICT', message: 'The project changed since this export started. Start the export again from the Export dialog.', retryable: false });
        }
        first = false;
        return encode(run);
      });
      return ok({ taskId });
    },

    /** IPC-42: the export history, newest first, without paths. */
    history(): ExportHistoryView[] {
      return (d.history?.all() ?? []).map(({ outputPath, ...e }) => (outputPath ? { ...e, fileName: basename(outputPath) } : e));
    },
    /** The output of a finished export, for Show in folder (IPC-05); main only. */
    outputOf(exportId: string): string | undefined {
      const e = d.history?.all().find((x) => x.exportId === exportId);
      return e?.status === 'done' ? e.outputPath : undefined;
    },
    /** Resolves when every history entry of an ended export is written (quit waits for it). */
    async settled(): Promise<void> {
      await Promise.all([...recording]);
      await d.history?.settled();
    },
    /** IPC-35 clears this too: entries go, the exported files stay (§5.3). Returns how many were removed. */
    async clearHistory(): Promise<number> {
      const n = d.history?.all().length ?? 0;
      if (n > 0) await d.history!.replace([]);
      return n;
    },
  };
}
export type ExportService = ReturnType<typeof createExportService>;
