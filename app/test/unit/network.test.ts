// DEV-050: the request filter allows only the app's own schemes (and the dev server in development).
import { describe, expect, it, vi } from 'vitest';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { createRequestFilter, decideRequest } from '../../src/main/network';
import { PRODUCTION_CSP } from '../../src/main/protocol';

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

describe('fonts are bundled, and none is fetched from the network (SYS-06 AC1, DEV-161)', () => {
  const app = join(__dirname, '..', '..');
  const FAMILIES = { Inter: 'inter', 'Noto Sans Khmer': 'noto-sans-khmer', 'Noto Sans KR': 'noto-sans-kr' } as const;
  /** The @fontsource stylesheets a renderer entry imports: package and weight file. */
  const sheetsOf = (entry: string) => [...readFileSync(join(app, 'src', 'renderer', entry), 'utf8').matchAll(/^import '@fontsource\/([a-z-]+)\/([\w-]+\.css)';$/gm)].map((m) => ({ pkg: m[1]!, file: m[2]! }));
  const remote = /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i; // any scheme (http:, https:, data:…) or a protocol-relative URL

  it('every family a text layer can use is imported from a bundled package, in the app and in the export window', () => {
    for (const entry of ['main.tsx', 'exportWindow.ts']) {
      const pkgs = new Set(sheetsOf(entry).map((s) => s.pkg));
      expect([...pkgs].sort(), entry).toEqual(Object.values(FAMILIES).sort());
    }
  });

  it('each imported stylesheet names only font files inside its package, and they exist', () => {
    const sheets = [...sheetsOf('main.tsx'), ...sheetsOf('exportWindow.ts')];
    expect(sheets.length).toBeGreaterThanOrEqual(Object.keys(FAMILIES).length);
    let files = 0;
    for (const { pkg, file } of sheets) {
      const dir = join(app, 'node_modules', '@fontsource', pkg);
      const css = readFileSync(join(dir, file), 'utf8');
      const urls = [...css.matchAll(/url\(\s*['"]?([^'")]+)['"]?\s*\)/g)].map((m) => m[1]!);
      expect(urls.length, `${pkg}/${file}`).toBeGreaterThan(0);
      for (const u of urls) {
        expect(remote.test(u), `${pkg}/${file}: ${u}`).toBe(false);
        expect(statSync(join(dir, u)).isFile(), `${pkg}/${file}: ${u}`).toBe(true);
        files++;
      }
      expect(css).not.toMatch(/@import/);
    }
    expect(files).toBeGreaterThan(0);
  });

  it('the app’s own styles load no font or stylesheet from a URL', () => {
    for (const f of [join(app, 'src', 'renderer', 'styles', 'index.css'), join(app, '..', 'design', 'assets', 'tokens', 'tokens.css')]) {
      const css = readFileSync(f, 'utf8');
      for (const m of css.matchAll(/@import\s+(?:url\()?\s*['"]([^'"]+)['"]/g)) expect(remote.test(m[1]!), `${f}: @import ${m[1]}`).toBe(false);
      for (const m of css.matchAll(/url\(\s*['"]?([^'")]+)['"]?\s*\)/g)) expect(remote.test(m[1]!), `${f}: url(${m[1]})`).toBe(false);
    }
  });

  it('the content security policy allows fonts from the app only, in production and in development', () => {
    const fontSrc = (csp: string) => csp.split(';').map((d) => d.trim()).filter((d) => d.startsWith('font-src'));
    expect(fontSrc(PRODUCTION_CSP)).toEqual(["font-src 'self'"]);
    expect(PRODUCTION_CSP).toMatch(/default-src 'none'/);
    // Development changes script, style and connect sources only (src/main/index.ts).
    const main = readFileSync(join(app, 'src', 'main', 'index.ts'), 'utf8');
    const dev = main.match(/const devCsp = PRODUCTION_CSP([\s\S]*?);\n/)![1]!;
    expect(dev).not.toMatch(/font-src/);
  });

  // The built renderer, when there is one (electron-vite build): its stylesheets name only bundled font files.
  const out = join(app, 'out', 'renderer');
  it.skipIf(!existsSync(out))('the built renderer names only font files it ships', () => {
    const all = (dir: string): string[] => readdirSync(dir).flatMap((n) => (statSync(join(dir, n)).isDirectory() ? all(join(dir, n)) : [join(dir, n)]));
    const built = all(out);
    const cssFiles = built.filter((f) => f.endsWith('.css'));
    expect(cssFiles.length).toBeGreaterThan(0);
    let fonts = 0;
    for (const f of cssFiles) {
      const css = readFileSync(f, 'utf8');
      for (const m of css.matchAll(/url\(\s*['"]?([^'")]+)['"]?\s*\)/g)) {
        const u = m[1]!;
        expect(remote.test(u), `${f}: ${u}`).toBe(false);
        if (/\.woff2?$/.test(u)) {
          expect(existsSync(join(dirname(f), u)), `${f}: ${u}`).toBe(true);
          fonts++;
        }
      }
    }
    expect(fonts).toBeGreaterThan(0);
  });
});
