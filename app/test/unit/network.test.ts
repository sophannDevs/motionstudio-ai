// DEV-050: the request filter allows only the app's own schemes (and the dev server in development).
import { describe, expect, it, vi } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { createRequestFilter, decideRequest } from '../../src/main/network';

describe('decideRequest', () => {
  it.each(['app://motionstudio/index.html', 'ms-media://abcdefghijklmnop/asset/a1', 'data:image/png;base64,AA', 'blob:app://motionstudio/1', 'devtools://devtools/x'])(
    'allows %s',
    (url) => expect(decideRequest(url).allow).toBe(true),
  );
  it.each([
    ['https://example.com/x?q=1', 'https://example.com'],
    ['http://127.0.0.1:5173/', 'http://127.0.0.1:5173'],
    ['ws://localhost:5173/', 'ws://localhost:5173'],
    ['file:///Users/someone/secret.png', 'file:'],
    ['ftp://example.com/', 'ftp://example.com'],
    ['not a url', 'unparseable'],
  ])('blocks %s and reports only %s', (url, origin) => expect(decideRequest(url)).toEqual({ allow: false, origin }));
  it('allows the dev server and its WebSocket only when given', () => {
    const dev = 'http://localhost:5173';
    expect(decideRequest('http://localhost:5173/src/main.tsx', dev).allow).toBe(true);
    expect(decideRequest('ws://localhost:5173/', dev).allow).toBe(true);
    expect(decideRequest('http://localhost:5174/', dev).allow).toBe(false);
    expect(decideRequest('https://localhost:5173/', dev).allow).toBe(false);
  });
});

describe('createRequestFilter', () => {
  it('cancels and logs a blocked request without its path', () => {
    const warn = vi.fn();
    const cb = vi.fn();
    createRequestFilter({ warn })({ url: 'https://tracker.example/p?user=me', resourceType: 'image' }, cb);
    expect(cb).toHaveBeenCalledWith({ cancel: true });
    expect(warn).toHaveBeenCalledWith('network', 'blocked outbound request', { origin: 'https://tracker.example', resourceType: 'image' });
  });
  it('lets a local request through silently', () => {
    const warn = vi.fn();
    const cb = vi.fn();
    createRequestFilter({ warn })({ url: 'app://motionstudio/index.html', resourceType: 'mainFrame' }, cb);
    expect(cb).toHaveBeenCalledWith({ cancel: false });
    expect(warn).not.toHaveBeenCalled();
  });
});

describe('no network code in the app (MODEL-04 AC2)', () => {
  // Static check: main and the renderer contain no updater, download or HTTP client call. Requests made
  // by pages are covered by the filter above and by the e2e check.
  const files = (dir: string): string[] =>
    readdirSync(dir).flatMap((n) => {
      const p = join(dir, n);
      return statSync(p).isDirectory() ? files(p) : /\.(ts|tsx)$/.test(n) ? [p] : [];
    });
  it('main, preload and renderer use no fetch, net, http(s), WebSocket or autoUpdater', () => {
    const root = join(__dirname, '..', '..', 'src');
    const bad = /\b(autoUpdater|net\.request|net\.fetch|require\(['"]https?['"]\)|from ['"]node:https?['"]|new WebSocket|XMLHttpRequest)\b|\bfetch\(/;
    // The one exception: the renderer reads project audio through the app's own ms-media: protocol (M4, AUDIO-01).
    const mediaBytes = join(root, 'renderer', 'audio', 'mediaBytes.ts');
    const hits = ['main', 'preload', 'renderer']
      .flatMap((d) => files(join(root, d)))
      .filter((f) => f !== mediaBytes && bad.test(readFileSync(f, 'utf8')));
    expect(hits).toEqual([]);
  });
  it('the only fetch reads an ms-media: URL built in place', () => {
    const src = readFileSync(join(__dirname, '..', '..', 'src', 'renderer', 'audio', 'mediaBytes.ts'), 'utf8');
    expect([...src.matchAll(/\bfetch\(/g)]).toHaveLength(1);
    const calls = [...src.matchAll(/\bfetch\((`[^`]*`)\)/g)].map((m) => m[1]);
    expect(calls).toEqual(['`ms-media://${encodeURIComponent(session)}/asset/${encodeURIComponent(assetId)}`']);
    expect(src).not.toMatch(/autoUpdater|XMLHttpRequest|new WebSocket|net\./);
  });
});
