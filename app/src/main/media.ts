// The ms-media: scheme (IPC_SPEC §11, ARC-09): ms-media://<session>/asset/<assetId>.
// URLs name asset IDs, never paths; the session is random per open project, so a URL stops
// working when the project closes. Copied assets are resolved inside the project folder only.
import { readFile } from 'node:fs/promises';
import { ID_PATTERN } from '../shared/schema';
import { probeImage } from './assets/probe';
import { audioHeader } from './assets/audioProbe';

export const MEDIA_SCHEME = 'ms-media';

export interface MediaResolver {
  mediaPath: (session: string, assetId: string) => Promise<{ path: string; mime: string } | null>;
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
    const m = /^\/asset\/([^/]+)$/.exec(url.pathname);
    const assetId = m?.[1];
    if (!/^[a-z0-9]{16,32}$/.test(url.host) || !assetId || !ID_PATTERN.test(assetId)) return new Response(null, { status: 404 });
    const found = await resolver.mediaPath(url.host, assetId);
    if (!found) return new Response(null, { status: 404 });
    try {
      const body = await readFile(found.path);
      // Only real images and audio of the recorded type are served, so a linked path cannot expose another file.
      if (found.mime.startsWith('image/')) {
        const probe = probeImage(body);
        if (!probe.ok || probe.info.mime !== found.mime) return new Response(null, { status: 404 });
      }
      // Audio likewise: the header must match the recorded type; anything else is never served.
      else if (found.mime.startsWith('audio/')) {
        if (audioHeader(body)?.mime !== found.mime) return new Response(null, { status: 404 });
      } else return new Response(null, { status: 404 });
      return new Response(body, {
        status: 200,
        headers: {
          'Content-Type': found.mime,
          'X-Content-Type-Options': 'nosniff',
          'Cache-Control': 'no-store',
          Vary: 'Origin',
          ...(allowedOrigin && request.headers.get('Origin') === allowedOrigin ? { 'Access-Control-Allow-Origin': allowedOrigin } : {}),
        },
      });
    } catch {
      return new Response(null, { status: 404 });
    }
  };
}
