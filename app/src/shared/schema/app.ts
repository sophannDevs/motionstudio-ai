// Contracts for the M0 channels: IPC-01, IPC-04, IPC-60 (IPC_SPEC §7.1, §7.7).
import { z } from 'zod';

export const PlatformSchema = z.enum(['darwin', 'win32', 'linux']);

export const AppInfoSchema = z.strictObject({
  appVersion: z.string().max(50),
  contractVersion: z.number().int().nonnegative(),
  platform: PlatformSchema,
  electron: z.string().max(50),
  chrome: z.string().max(50),
  node: z.string().max(50),
  /** PROJ-04 autosave interval. Settings (SYS-05) will own it; 120 s is illustrative (DATABASE_SCHEMA §5.1). */
  autosaveSeconds: z.number().int().min(5).max(3600),
});
export type AppInfo = z.infer<typeof AppInfoSchema>;

/** IPC-04 takes a link ID from a fixed table, never a URL (IPC_SPEC §7.1, SR-06). URLs live in main. */
export const LINK_IDS = ['licence.ofl', 'licence.electron'] as const;
export const LinkIdSchema = z.enum(LINK_IDS);
export type LinkId = z.infer<typeof LinkIdSchema>;
export const OpenExternalRequestSchema = z.strictObject({ linkId: LinkIdSchema });
export type OpenExternalRequest = z.infer<typeof OpenExternalRequestSchema>;

export const LOG_LEVELS = ['debug', 'info', 'warn', 'error'] as const;
export const LogLevelSchema = z.enum(LOG_LEVELS);
export type LogLevel = z.infer<typeof LogLevelSchema>;

/** IPC-60: 2 KB (UTF-8 bytes) per message (IPC_SPEC §10). Messages never contain project text (§7.7). */
export const LOG_MESSAGE_MAX_BYTES = 2048;
/** UTF-8 length without TextEncoder, so src/shared stays free of host globals. */
export function utf8Bytes(s: string): number {
  let n = 0;
  for (const ch of s) {
    const cp = ch.codePointAt(0) ?? 0;
    n += cp < 0x80 ? 1 : cp < 0x800 ? 2 : cp < 0x10000 ? 3 : 4;
  }
  return n;
}
export const LogWriteRequestSchema = z.strictObject({
  level: LogLevelSchema,
  scope: z.string().regex(/^[a-z][a-z0-9.-]{0,39}$/),
  message: z.string().refine((m) => utf8Bytes(m) <= LOG_MESSAGE_MAX_BYTES, { message: 'over 2 KB' }),
});

/** Cuts a string to at most `max` UTF-8 bytes without splitting a code point. */
export function truncateUtf8(s: string, max = LOG_MESSAGE_MAX_BYTES): string {
  if (utf8Bytes(s) <= max) return s;
  let out = '';
  let used = 0;
  for (const ch of s) {
    const n = utf8Bytes(ch);
    if (used + n > max) break;
    out += ch;
    used += n;
  }
  return out;
}
export type LogWriteRequest = z.infer<typeof LogWriteRequestSchema>;
