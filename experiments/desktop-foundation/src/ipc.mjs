// TE-08 experimental IPC rules. Pure functions so they can be unit-tested without Electron.
import { z } from "zod";

export const APP_URL_PREFIX = "file://"; // narrowed to the exact app page by the caller

export const schemas = {
  "app:info": z.strictObject({}),
  "state:set": z.strictObject({ key: z.enum(["theme", "zoom"]), value: z.union([z.string().max(32), z.number().finite()]) }),
  "file:pick": z.strictObject({}),
  "file:readText": z.strictObject({ grantId: z.string().regex(/^g_[a-f0-9]{16}$/) }),
};

export const MAX_READ_BYTES = 1_000_000;

/** Accept a call only from the app's own top-level page. */
export function senderAllowed(frame, appUrl) {
  if (!frame) return false;
  if (frame.parent !== null) return false; // sub-frames are refused
  return frame.url === appUrl;
}

export function parseArgs(channel, args) {
  const schema = schemas[channel];
  if (!schema) return { ok: false, error: "unknown channel" };
  if (args.length > 1) return { ok: false, error: "too many arguments" };
  const r = schema.safeParse(args[0] ?? {});
  return r.success ? { ok: true, value: r.data } : { ok: false, error: "invalid arguments" };
}
