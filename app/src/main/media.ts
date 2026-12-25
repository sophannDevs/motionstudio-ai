// The ms-media: scheme (IPC_SPEC §11, ARC-09): ms-media://<session>/asset/<assetId>, and
// ms-media://templates/thumb/<ref> for a template's card picture.
// URLs name asset IDs, never paths; the session is random per open project, so a URL stops
// working when the project closes. Copied assets are resolved inside the project folder only.
import { readFile } from 'node:fs/promises';
import { ID_PATTERN, TEMPLATE_MEDIA_HOST } from '../shared/schema';
import { probeImage } from './assets/probe';
import { audioHeader } from './assets/audioProbe';

export const MEDIA_SCHEME = 'ms-media';

export interface MediaResolver {
  mediaPath: (session: string, assetId: string) => Promise<{ path: string; mime: string } | null>;
  /** The checked bytes of a template's card picture (DEV-231). */
  templatePicture?: (ref: string) => Promise<Uint8Array | null>;
}

/**
 * `allowedOrigin` is the app's own page origin. Only that origin gets a CORS header, which WebGL needs to
 * upload an image from this scheme as a texture (M2 stage renderer); any other origin gets none.
 */
export function createMediaHandler(resolver: MediaResolver, allowedOrigin?: string) {
  return async (request: Request): Promise<Response> => {
    if (request.method !== 'GET') return new Response(null, { status: 405 });
    let url: URL;
    try {
      url = new URL(request.url);
    } catch {
      return new Response(null, { status: 400 });
    }
    if (url.host === TEMPLATE_MEDIA_HOST) {
      // A template's card picture, by the template's reference (PROJ-08): for an <img> only, so no CORS header.
      const ref = /^\/thumb\/([^/]+)$/.exec(url.pathname)?.[1];
      const picture = ref && ID_PATTERN.test(ref) ? await resolver.templatePicture?.(ref) : null;
      return picture ? new Response(new Uint8Array(picture), { status: 200, headers: { 'Content-Type': 'image/png', 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store' } }) : new Response(null, { status: 404 });
    }
    const m = /^\/asset\/([^/]+)$/.exec(url.pathname);
    const assetId = m?.[1];
    if (!/^[a-z0-9]{16,32}$/.test(url.host) || !assetId || !ID_PATTERN.test(assetId)) return new Response(null, { status: 404 });
    const found = await resolver.mediaPath(url.host, assetId);
    if (!found) return new Response(null, { status: 404 });
    let body: Uint8Array;
    try {
      body = await readFile(found.path);
      // Only real images and audio of the recorded type are served, so a linked path cannot expose another file.
      if (found.mime.startsWith('image/')) {
        const probe = probeImage(body);
        if (!probe.ok || probe.info.mime !== found.mime) return new Response(null, { status: 404 });
      }
      // Audio likewise: the header must match the recorded type; anything else is never served.
      else if (found.mime.startsWith('audio/')) {
        if (audioHeader(body)?.mime !== found.mime) return new Response(null, { status: 404 });
      } else return new Response(null, { status: 404 });
    } catch {
      return new Response(null, { status: 404 });
    }
    const headers: Record<string, string> = {
      'Content-Type': found.mime,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'no-store',
      'Accept-Ranges': 'bytes',
      Vary: 'Origin',
      ...(allowedOrigin && request.headers.get('Origin') === allowedOrigin ? { 'Access-Control-Allow-Origin': allowedOrigin } : {}),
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
