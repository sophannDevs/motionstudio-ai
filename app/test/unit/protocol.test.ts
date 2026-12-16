import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createAppProtocolHandler, PRODUCTION_CSP, resolveInside } from '../../src/main/protocol';

/** Windows allows file symlinks only with Developer Mode or administrator rights; elsewhere they always work. */
const canLinkFiles = (() => {
  const d = mkdtempSync(path.join(tmpdir(), 'ms-proto-probe-'));
  try {
    symlinkSync(path.join(d, 'target'), path.join(d, 'link'), 'file');
    return true;
  } catch {
    return false;
  } finally {
    rmSync(d, { recursive: true, force: true });
  }
})();

let base: string;
let root: string;
beforeAll(() => {
  base = mkdtempSync(path.join(tmpdir(), 'ms-proto-'));
  root = path.join(base, 'renderer');
  mkdirSync(path.join(root, 'assets'), { recursive: true });
  writeFileSync(path.join(root, 'index.html'), '<!doctype html>');
  writeFileSync(path.join(root, 'assets', 'a.js'), 'x');
  writeFileSync(path.join(base, 'secret.txt'), 'secret');
  if (canLinkFiles) symlinkSync(path.join(base, 'secret.txt'), path.join(root, 'link.txt'), 'file');
  // On Windows a junction needs no rights, so it is the directory link anyone can make there.
  symlinkSync(base, path.join(root, 'dirlink'), process.platform === 'win32' ? 'junction' : 'dir');
});
afterAll(() => rmSync(base, { recursive: true, force: true }));

describe('resolveInside (SR-41)', () => {
  it('resolves files inside the root', async () => {
    expect(await resolveInside(root, '/index.html')).toMatch(/index\.html$/);
    expect(await resolveInside(root, '/')).toMatch(/index\.html$/);
    expect(await resolveInside(root, '/assets/a.js')).toMatch(/a\.js$/);
  });
  it.skipIf(!canLinkFiles)('refuses /link.txt (a file symlink out of the root)', async () => {
    expect(await resolveInside(root, '/link.txt')).toBeNull();
  });
  it.each(['/../secret.txt', '/%2e%2e/secret.txt', '/..%2fsecret.txt', '/assets/../../secret.txt', '/dirlink/secret.txt', '/C:/x', '/a\\..\\b', '/%00', '/assets', '/missing.js', '/%E0%A4%A'])(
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
