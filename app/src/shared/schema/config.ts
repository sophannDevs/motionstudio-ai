// Application configuration, validated at startup (DEV-040).
import { z } from 'zod';
import { LogLevelSchema, PlatformSchema } from './app';

export const AppConfigSchema = z.strictObject({
  appName: z.literal('MotionStudio AI'),
  appVersion: z.string().regex(/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/),
  mode: z.enum(['development', 'production']),
  platform: PlatformSchema,
  logLevel: LogLevelSchema,
  /** Rotate the log at this size; keep this many old files (ARCHITECTURE §10). */
  log: z.strictObject({ maxBytes: z.number().int().min(64 * 1024).max(50 * 1024 * 1024), keep: z.number().int().min(1).max(10) }),
});
export type AppConfig = z.infer<typeof AppConfigSchema>;
