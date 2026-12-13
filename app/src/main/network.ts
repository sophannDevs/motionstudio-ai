// Local-only guarantee (DEV-050, MODEL-04, SECURITY §3): the app's sessions may load only the app's own
// schemes. Every other request is cancelled and logged by origin, never by full URL (paths can hold names).
import { APP_SCHEME } from './protocol';
import { MEDIA_SCHEME } from './media';

/** Schemes that never leave the machine. data: and blob: are in-memory; devtools: is Chromium's own UI. */
const LOCAL_SCHEMES = new Set([`${APP_SCHEME}:`, `${MEDIA_SCHEME}:`, 'data:', 'blob:', 'devtools:']);

export type RequestDecision = { allow: true } | { allow: false; origin: string };

/**
 * Decides one request. In development the Vite server's loopback origin (http and its HMR WebSocket) is
 * also allowed; `devOrigin` is undefined in packaged builds.
 */
export function decideRequest(url: string, devOrigin?: string): RequestDecision {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return { allow: false, origin: 'unparseable' };
  }
  if (LOCAL_SCHEMES.has(u.protocol)) return { allow: true };
  if (devOrigin) {
    const dev = new URL(devOrigin);
    const ws = dev.protocol === 'https:' ? 'wss:' : 'ws:';
    if ((u.protocol === dev.protocol || u.protocol === ws) && u.host === dev.host) return { allow: true };
  }
  return { allow: false, origin: u.protocol === 'file:' ? 'file:' : `${u.protocol}//${u.host}` };
}

export interface BlockedRequestLog {
  warn: (scope: string, message: string, data?: Record<string, unknown>) => void;
}

/** A webRequest.onBeforeRequest listener that applies decideRequest and logs what it blocks. */
export function createRequestFilter(log: BlockedRequestLog, devOrigin?: string) {
  return (details: { url: string; resourceType: string }, callback: (r: { cancel: boolean }) => void) => {
    const d = decideRequest(details.url, devOrigin);
    if (!d.allow) log.warn('network', 'blocked outbound request', { origin: d.origin, resourceType: details.resourceType });
    callback({ cancel: !d.allow });
  };
}
