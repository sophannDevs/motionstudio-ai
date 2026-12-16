// Export channels (IPC_SPEC §7.5): pre-flight (IPC-40), start (IPC-41), the save dialog (IPC-53) and the export
// window's two channels (IPC-44, IPC-45). The configuration is the reduced one of DD-18: a built-in preset,
// a quality and a file name; the range is chosen per export.
import { z } from 'zod';
import { IdSchema, ProjectDocumentSchema } from './project';
import { GrantSchema } from './projectIpc';

export const EXPORT_PRESET_IDS = ['youtube', 'shorts', 'tiktok', 'facebook', 'reels', 'feed'] as const;
export const ExportConfigSchema = z.strictObject({
  presetId: z.enum(EXPORT_PRESET_IDS),
  quality: z.enum(['draft', 'standard', 'high']),
  fileName: z.string().max(255),
});
export type ExportConfig = z.infer<typeof ExportConfigSchema>;

export const RangeChoiceSchema = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('project') }),
  z.strictObject({ kind: z.literal('scene'), sceneId: IdSchema }),
  z.strictObject({ kind: z.literal('inout') }),
]);

export const PreflightProblemSchema = z.strictObject({
  kind: z.enum(['blocker', 'warning']),
  code: z.enum(['missingMedia', 'placeholder', 'emptyRange', 'badName', 'noEncoder', 'rangeCut', 'preset', 'font']),
  message: z.string().max(500),
  fix: z.strictObject({ label: z.string().max(80), route: z.string().max(200) }).optional(),
});

export const ExportPreflightRequestSchema = z.strictObject({
  projectId: IdSchema,
  document: ProjectDocumentSchema,
  config: ExportConfigSchema,
  range: RangeChoiceSchema,
});
export const ExportPreflightResponseSchema = z.strictObject({
  problems: z.array(PreflightProblemSchema).max(500),
  frames: z.number().int().min(0),
});

export const ExportStartRequestSchema = ExportPreflightRequestSchema.extend({ output: GrantSchema });
export const ExportStartResponseSchema = z.strictObject({ taskId: IdSchema });

export const SaveFileRequestSchema = z.strictObject({ purpose: z.literal('exportOutput'), suggestedName: z.string().max(255) });

const JobId = z.string().regex(/^[A-Za-z0-9_-]{8,64}$/);
export const ExportWindowReadyRequestSchema = z.strictObject({ jobId: JobId });
/** The frozen job the export window renders (C-07). */
export const ExportJobSchema = z.strictObject({
  document: ProjectDocumentSchema,
  session: z.string().regex(/^[A-Za-z0-9_-]{8,64}$/),
  start: z.number().int().min(0),
  frames: z.number().int().min(1),
  fps: z.number().int().min(1).max(120),
  sampleRate: z.number().int(),
  /** Ticks of audio to mix: exactly frames / fps seconds. */
  audioEnd: z.number().int().min(0),
});
export type ExportJob = z.infer<typeof ExportJobSchema>;
export const ExportWindowFailedRequestSchema = z.strictObject({ jobId: JobId, message: z.string().max(500) });

/** Messages on the frame port (IPC_SPEC §8.2), checked by main before use. */
export type FramePortMessage =
  | { type: 'audio'; bytes: ArrayBuffer }
  | { type: 'frame'; n: number; width: number; height: number; pixels: ArrayBuffer }
  | { type: 'done' };
export type FramePortReply = { type: 'ack'; n: number } | { type: 'audioOk' } | { type: 'stop' };
