// The ms-media: scheme (IPC_SPEC §11, ARC-09): ms-media://<session>/asset/<assetId>.
// URLs name asset IDs, never paths; the session is random per open project, so a URL stops
// working when the project closes. Copied assets are resolved inside the project folder only.
import { readFile } from 'node:fs/promises';
import { ID_PATTERN } from '../shared/schema';

export const MEDIA_SCHEME = 'ms-media';

export interface MediaResolver {
  mediaPath: (session: string, assetId: string) => Promise<{ path: string; mime: string } | null>;
}

export function createMediaHandler(resolver: MediaResolver) {
  return async (request: Request): Promise<Response> => {
    if (request.method !== 'GET') return new Response(null, { status: 405 });
    let url: URL;
    try {
      url = new URL(request.url);
    } catch {
      return new Response(null, { status: 400 });
    }
    const m = /^\/asset\/([^/]+)$/.exec(url.pathname);
    const assetId = m?.[1];
    if (!/^[a-z0-9]{16,32}$/.test(url.host) || !assetId || !ID_PATTERN.test(assetId)) return new Response(null, { status: 404 });
    const found = await resolver.mediaPath(url.host, assetId);
    if (!found) return new Response(null, { status: 404 });
    let body: Uint8Array;
    try {
      body = await readFile(found.path);
    } catch {
      return new Response(null, { status: 404 });
    }
    const headers: Record<string, string> = {
      'Content-Type': found.mime,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'no-store',
      'Accept-Ranges': 'bytes',
    };
    // Byte ranges (DEV-141): audio elements need them to know the duration and to seek.
    const range = parseRange(request.headers.get('range'), body.byteLength);
    if (range === 'invalid') return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${body.byteLength}` } });
    if (range) {
      const part = body.subarray(range.start, range.end + 1);
      return new Response(part, {
        status: 206,
        headers: { ...headers, 'Content-Range': `bytes ${range.start}-${range.end}/${body.byteLength}`, 'Content-Length': String(part.byteLength) },
      });
    }
    return new Response(body, { status: 200, headers: { ...headers, 'Content-Length': String(body.byteLength) } });
  };
}

/** One `bytes=start-end` range (RFC 9110 §14.1.2); null when absent or not a single byte range. */
export function parseRange(h: string | null, size: number): { start: number; end: number } | null | 'invalid' {
  if (!h) return null;
  const m = /^bytes=(\d*)-(\d*)$/.exec(h.trim());
  if (!m || (m[1] === '' && m[2] === '')) return null;
  let start: number;
  let end: number;
  if (m[1] === '') {
    const suffix = Number(m[2]);
    if (suffix === 0) return 'invalid';
    start = Math.max(0, size - suffix);
    end = size - 1;
  } else {
    start = Number(m[1]);
    end = m[2] === '' ? size - 1 : Math.min(Number(m[2]), size - 1);
  }
  if (start >= size || end < start) return 'invalid';
  return { start, end };
}
