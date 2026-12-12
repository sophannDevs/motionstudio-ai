import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createAppProtocolHandler, PRODUCTION_CSP, resolveInside } from '../../src/main/protocol';

let base: string;
let root: string;
beforeAll(() => {
  base = mkdtempSync(path.join(tmpdir(), 'ms-proto-'));
  root = path.join(base, 'renderer');
  mkdirSync(path.join(root, 'assets'), { recursive: true });
  writeFileSync(path.join(root, 'index.html'), '<!doctype html>');
  writeFileSync(path.join(root, 'assets', 'a.js'), 'x');
  writeFileSync(path.join(base, 'secret.txt'), 'secret');
  symlinkSync(path.join(base, 'secret.txt'), path.join(root, 'link.txt'));
  symlinkSync(base, path.join(root, 'dirlink'));
});
afterAll(() => rmSync(base, { recursive: true, force: true }));

describe('resolveInside (SR-41)', () => {
  it('resolves files inside the root', async () => {
    expect(await resolveInside(root, '/index.html')).toMatch(/index\.html$/);
    expect(await resolveInside(root, '/')).toMatch(/index\.html$/);
    expect(await resolveInside(root, '/assets/a.js')).toMatch(/a\.js$/);
  });
  it.each(['/../secret.txt', '/%2e%2e/secret.txt', '/..%2fsecret.txt', '/assets/../../secret.txt', '/link.txt', '/dirlink/secret.txt', '/C:/x', '/a\\..\\b', '/%00', '/assets', '/missing.js', '/%E0%A4%A'])(
    'refuses %s',
    async (p) => {
      expect(await resolveInside(root, p)).toBeNull();
    },
  );
});

describe('app:// handler', () => {
  const handle = () => createAppProtocolHandler(root);
  it('serves the page with the CSP header and nosniff', async () => {
    const r = await handle()(new Request('app://bundle/index.html'));
    expect(r.status).toBe(200);
    expect(r.headers.get('content-security-policy')).toBe(PRODUCTION_CSP);
    expect(r.headers.get('x-content-type-options')).toBe('nosniff');
    expect(r.headers.get('content-type')).toMatch(/^text\/html/);
  });
  it('refuses other hosts and methods', async () => {
    expect((await handle()(new Request('app://other/index.html'))).status).toBe(403);
    expect((await handle()(new Request('app://bundle/index.html', { method: 'POST', body: 'x' }))).status).toBe(403);
  });
  it('the production CSP has no unsafe sources and no remote hosts', () => {
    expect(PRODUCTION_CSP).not.toMatch(/unsafe-|https?:|\*/);
    expect(PRODUCTION_CSP).toContain("default-src 'none'");
  });
});
