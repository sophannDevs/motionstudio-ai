// Export in main (DEV-049, DEV-110): the pre-export check with main's own knowledge (which files exist, whether
// the encoder is there), and starting a job on the task service. Main checks again at start, so the dialog
// cannot skip a blocker (EXPORT-05).
import { BUILTIN_PRESETS, AUDIO_KBPS, frameCount, outputName, preflight, resolveRange, usedAssets, videoKbps, presetFits, REFRAME_REASON } from '../../shared/export';
import { fail, ok, type ExportJob, type ProjectDocument, type Result } from '../../shared/schema';
import { TIMEBASE } from '../../shared/schema';
import type { RangeChoice } from '../../shared/export';
import type { ExportConfig, PreflightProblemSchema } from '../../shared/schema';
import type { z } from 'zod';
import { TaskFailure, type TaskService } from '../tasks/service';
import { exportJob, type ExportJobDeps } from './job';

type Problem = z.infer<typeof PreflightProblemSchema>;

export interface ExportServiceDeps {
  tasks: TaskService;
  /** Whether FFmpeg with the platform's H.264 encoder and aac was found (checked once at startup). */
  encoder: () => boolean;
  context: (projectId: string, windowId: number, assetIds: Iterable<string>) => Promise<{ session: string; missing: Set<string> } | null>;
  jobDeps: () => ExportJobDeps | null;
}

interface Request {
  projectId: string;
  document: ProjectDocument;
  config: ExportConfig;
  range: RangeChoice;
}

export function createExportService(d: ExportServiceDeps) {
  async function check(windowId: number, req: Request) {
    const preset = BUILTIN_PRESETS.find((p) => p.id === req.config.presetId)!;
    const range = resolveRange(req.document, req.range);
    const used = 'problem' in range ? new Set<string>() : usedAssets(req.document, range.start, range.end);
    const ctx = await d.context(req.projectId, windowId, used);
    if (!ctx) return null;
    const problems: Problem[] = preflight(req.document, { range, fileName: req.config.fileName, missing: ctx.missing, encoder: d.encoder() });
    if (!presetFits(preset, req.document.settings)) problems.unshift({ kind: 'blocker', code: 'preset', message: `${preset.name}: ${REFRAME_REASON}.` });
    const frames = 'problem' in range ? 0 : frameCount(range.start, range.end, preset.fps);
    return { preset, range, problems, frames, session: ctx.session };
  }

  return {
    async preflight(windowId: number, req: Request): Promise<Result<{ problems: Problem[]; frames: number }>> {
      const c = await check(windowId, req);
      if (!c) return fail('E_NOT_FOUND');
      return ok({ problems: c.problems, frames: c.frames });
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
      const taskId = d.tasks.submit({ kind: 'export', name: `Export · ${'name' in name ? name.name : 'video'}`, projectId: req.projectId, resourceClass: 'gpu' }, async (run) => {
        // Retry runs the same job: check again that the project is still open in this session and nothing is missing.
        if (!first) {
          const again = await check(windowId, req);
          if (!again || again.session !== c.session || again.problems.some((p) => p.kind === 'blocker'))
            throw new TaskFailure({ code: 'E_CONFLICT', message: 'The project changed since this export started. Start the export again from the Export dialog.', retryable: false });
        }
        first = false;
        return encode(run);
      });
      return ok({ taskId });
    },
  };
}
export type ExportService = ReturnType<typeof createExportService>;
