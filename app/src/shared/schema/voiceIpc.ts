// Contracts for local voice generation (VOICE-06 deviation, DEV-141; IPC_SPEC §7.5 shape).
// The renderer sends line text and voice settings; main owns the engine process and every path.
import { z } from 'zod';
import { AssetSchema, IdSchema, VoiceParamsSchema } from './project';

export const VoiceEngineStateSchema = z.enum(['unavailable', 'stopped', 'loading', 'ready', 'busy']);
export const VoiceStatusSchema = z.strictObject({
  engine: z.literal('voxcpm2'),
  state: VoiceEngineStateSchema,
  /** Plain words, no paths. */
  reason: z.string().max(300).optional(),
  device: z.string().max(40).optional(),
  modelVersion: z.string().max(80).optional(),
});
export type VoiceStatus = z.infer<typeof VoiceStatusSchema>;

export const VoiceGenerateRequestSchema = z.strictObject({
  projectId: IdSchema,
  lineId: IdSchema,
  text: z.string().min(1).max(5000),
  params: VoiceParamsSchema,
  /** An audio asset of this project used as the voice reference (the voice's anchor take). */
  referenceAssetId: IdSchema.optional(),
});
export const VoiceGenerateResponseSchema = z.strictObject({
  asset: AssetSchema,
  chunks: z.array(z.strictObject({ chars: z.number().int().min(0), seconds: z.number().min(0) })).max(200),
  device: z.string().max(40),
  modelVersion: z.string().max(80),
});
export type VoiceGenerateResponse = z.infer<typeof VoiceGenerateResponseSchema>;
export const VoiceCancelRequestSchema = z.strictObject({ projectId: IdSchema });

/** Main → renderer while a line is generated. */
export const VoiceProgressEventSchema = z.strictObject({
  lineId: IdSchema,
  stage: z.enum(['loading', 'generating', 'saving']),
  chunk: z.number().int().min(0),
  of: z.number().int().min(0),
});
export type VoiceProgressEvent = z.infer<typeof VoiceProgressEventSchema>;
