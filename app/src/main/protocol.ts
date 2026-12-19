// The app:// protocol serves the built renderer (SR-08) with the CSP as a header (SR-13).
import { lstat, readFile, realpath } from 'node:fs/promises';
import { extname, isAbsolute, join, relative, resolve, sep } from 'node:path';

export const APP_SCHEME = 'app';
export const APP_HOST = 'bundle';
export const APP_ORIGIN = `${APP_SCHEME}://${APP_HOST}`;

/** SECURITY.md §3 policy, minus sources the app does not use yet (media-src, blob:). M1 adds ms-media: images; DEV-141 adds ms-media: audio for voice takes. */
export const PRODUCTION_CSP = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' ms-media:",
  "media-src ms-media:",
  "font-src 'self'",
  // ms-media: for fetch: the renderer decodes audio with Web Audio from asset URLs (M4, AUDIO_ENGINE §2).
  "connect-src 'self' ms-media:",
  "base-uri 'none'",
  "form-action 'none'",
  "frame-ancestors 'none'",
  "object-src 'none'",
].join('; ');

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.json': 'application/json',
};

/**
 * Resolves a request path inside `root`, refusing traversal, absolute paths and symbolic links (SR-41).
 * Returns null when the request must be refused.
 */
export async function resolveInside(root: string, urlPath: string): Promise<string | null> {
  let decoded: string;
  try {
    decoded = decodeURIComponent(urlPath);
  } catch {
    return null;
  }
  if (decoded.includes('\0') || decoded.includes('\\') || /(^|\/)\.\.(\/|$)/.test(decoded) || /^\/*[A-Za-z]:/.test(decoded)) return null;
  const rel = decoded.replace(/^\/+/, '') || 'index.html';
  const candidate = resolve(root, rel);
  const realRoot = await realpath(root);
  const inside = (p: string, r: string) => {
    const d = relative(r, p);
    return d !== '' && !d.startsWith('..') && !isAbsolute(d) && !d.split(sep).includes('..');
  };
  if (!inside(candidate, resolve(root))) return null;
  try {
    const st = await lstat(candidate);
    if (st.isSymbolicLink() || !st.isFile()) return null;
    const real = await realpath(candidate);
    return inside(real, realRoot) ? real : null;
  } catch {
    return null;
  }
}

export function createAppProtocolHandler(rendererDir: string) {
  return async (request: Request): Promise<Response> => {
    const url = new URL(request.url);
    if (request.method !== 'GET' || url.host !== APP_HOST) return new Response(null, { status: 403 });
    const file = await resolveInside(rendererDir, url.pathname);
    if (!file) return new Response(null, { status: 404 });
    const body = await readFile(file);
    return new Response(body, {
      status: 200,
      headers: {
        'Content-Type': TYPES[extname(file).toLowerCase()] ?? 'application/octet-stream',
        'Content-Security-Policy': PRODUCTION_CSP,
        'X-Content-Type-Options': 'nosniff',
      },
    });
  };
}

export const rendererIndexUrl = `${APP_ORIGIN}/index.html`;
export const rendererDirFrom = (mainDir: string) => join(mainDir, '../renderer');
