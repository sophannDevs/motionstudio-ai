// Results and errors crossing IPC (IPC_SPEC §9). Pure TypeScript and zod only.
import { z } from 'zod';
import { parseRoute } from '../nav/routes';

export const ERROR_CODES = [
  'E_SENDER',
  'E_INVALID',
  'E_DENIED',
  'E_GRANT',
  'E_RATE',
  'E_NOT_FOUND',
  'E_CONFLICT',
  'E_IO',
  'E_NEWER_VERSION',
  'E_CORRUPT',
  'E_UNAVAILABLE',
  'E_INTERNAL',
] as const;
export const ErrorCodeSchema = z.enum(ERROR_CODES);
export type ErrorCode = z.infer<typeof ErrorCodeSchema>;

/** Retryable per IPC_SPEC §9. */
export const RETRYABLE: Readonly<Record<ErrorCode, boolean>> = {
  E_SENDER: false,
  E_INVALID: false,
  E_DENIED: false,
  E_GRANT: false,
  E_RATE: true,
  E_NOT_FOUND: false,
  E_CONFLICT: false,
  E_IO: true,
  E_NEWER_VERSION: false,
  E_CORRUPT: false,
  E_UNAVAILABLE: false,
  E_INTERNAL: true,
};

/** Plain words, safe to show: no paths, no project text (IPC_SPEC §9). */
const DEFAULT_MESSAGES: Readonly<Record<ErrorCode, string>> = {
  E_SENDER: 'This request came from an unexpected part of the app and was refused.',
  E_INVALID: 'The request was not valid.',
  E_DENIED: 'The action was not allowed.',
  E_GRANT: 'Access to that file has expired. Choose it again.',
  E_RATE: 'Too many requests at once. Try again in a moment.',
  E_NOT_FOUND: 'The item could not be found.',
  E_CONFLICT: 'The item changed elsewhere. Reload and try again.',
  E_IO: 'The file could not be read or written.',
  E_NEWER_VERSION: 'This was made by a newer version of MotionStudio AI.',
  E_CORRUPT: 'The file is damaged and could not be opened.',
  E_UNAVAILABLE: 'A required component is not available.',
  E_INTERNAL: 'Something went wrong inside the app. The problem was logged.',
};

/**
 * A fix link (SYS-02 AC2, REQ-05 AC3; DEV-111): a label and a path that must name one of the app's typed routes,
 * so main cannot send, and the renderer cannot follow, a target outside the route list. Build it with `href()`.
 */
export function fixLinkSchema(labelMax: number) {
  return z.strictObject({ label: z.string().max(labelMax), route: z.string().max(200).refine((r) => parseRoute(r) !== null, 'not an app route') });
}

export const AppErrorSchema = z.strictObject({
  code: ErrorCodeSchema,
  message: z.string().max(500),
  retryable: z.boolean(),
  details: z
    .strictObject({
      field: z.string().max(200).optional(),
      problems: z.array(z.string().max(300)).max(10).optional(),
    })
    .optional(),
  fix: fixLinkSchema(100).optional(),
});
export type AppError = z.infer<typeof AppErrorSchema>;

export type Result<T> = { ok: true; value: T } | { ok: false; error: AppError };

export function ok<T>(value: T): Result<T> {
  return { ok: true, value };
}

export function appError(code: ErrorCode, extra: Partial<Omit<AppError, 'code' | 'retryable'>> = {}): AppError {
  return { code, retryable: RETRYABLE[code], ...extra, message: extra.message ?? DEFAULT_MESSAGES[code] };
}

export function fail<T = never>(code: ErrorCode, extra?: Partial<Omit<AppError, 'code' | 'retryable'>>): Result<T> {
  return { ok: false, error: appError(code, extra) };
}

export function resultSchema<T extends z.ZodType>(value: T) {
  return z.discriminatedUnion('ok', [
    z.strictObject({ ok: z.literal(true), value }),
    z.strictObject({ ok: z.literal(false), error: AppErrorSchema }),
  ]);
}
