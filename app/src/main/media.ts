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
    try {
      const body = await readFile(found.path);
      return new Response(body, {
        status: 200,
        headers: { 'Content-Type': found.mime, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store' },
      });
    } catch {
      return new Response(null, { status: 404 });
    }
  };
}
