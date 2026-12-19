// DEV-065 (SR-49): the linked-file grant store on its own.
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LinkGrants, isNetworkOrDevicePath } from '../../src/main/project/linkGrants';

let dir: string;
const file = () => join(dir, 'linked-grants.json');
const entry = (over: Record<string, unknown> = {}) => ({ projectId: 'p1', assetId: 'a1', path: '/Users/me/a.png', real: '/Users/me/a.png', ...over });

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'ms-grants-'));
});
afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

describe('isNetworkOrDevicePath', () => {
  it('is two leading separators of either kind', () => {
    for (const p of ['\\\\server\\s', '//server/s', '\\\\?\\C:\\a', '\\\\.\\X', '/\\server/s', '\\/server/s']) expect(isNetworkOrDevicePath(p)).toBe(true);
    for (const p of ['/Users/me/a.png', 'C:\\a.png', '/a//b.png', '\\x.png']) expect(isNetworkOrDevicePath(p)).toBe(false);
  });
});

describe('LinkGrants', () => {
  it('stores a grant, answers for the exact tuple only, and survives a restart', async () => {
    const g = new LinkGrants(dir);
    await g.load();
    await g.add('p1', 'a1', '/Users/me/a.png', '/real/a.png');
    expect(g.has('p1', 'a1', '/Users/me/a.png')).toBe(true);
    expect(g.realOf('p1', 'a1', '/Users/me/a.png')).toBe('/real/a.png');
    for (const [p, a, path] of [['p2', 'a1', '/Users/me/a.png'], ['p1', 'a2', '/Users/me/a.png'], ['p1', 'a1', '/Users/me/b.png']] as const) {
      expect(g.has(p, a, path)).toBe(false);
      expect(g.realOf(p, a, path)).toBeNull();
    }
    const again = new LinkGrants(dir);
    await again.load();
    expect(again.realOf('p1', 'a1', '/Users/me/a.png')).toBe('/real/a.png');
  });

  it('never records or answers for a network or device path, in the path or in its real path', async () => {
    const g = new LinkGrants(dir);
    await g.load();
    await g.add('p1', 'a1', '//server/share/a.png', '/real/a.png');
    await g.add('p1', 'a2', '/Users/me/a.png', '\\\\server\\share\\a.png');
    expect(g.size).toBe(0);
    expect(g.has('p1', 'a1', '//server/share/a.png')).toBe(false);
    expect(g.realOf('p1', 'a1', '//server/share/a.png')).toBeNull();
  });

  it('drops network tuples and entries without a real path when loading, and keeps the good ones', async () => {
    await writeFile(
      file(),
      JSON.stringify({
        version: 2,
        grants: [entry(), entry({ assetId: 'a2', path: '//server/s/a.png', real: '/r' }), entry({ assetId: 'a3', real: '\\\\server\\s' }), { projectId: 'p1', assetId: 'a4', path: '/x.png' }, null, 'x'],
      }),
    );
    const g = new LinkGrants(dir);
    await g.load();
    expect(g.size).toBe(1);
    expect(g.has('p1', 'a1', '/Users/me/a.png')).toBe(true);
  });

  it('sets aside a store in another version, with its own message, and means no grants', async () => {
    await writeFile(file(), JSON.stringify({ version: 1, grants: [{ projectId: 'p1', assetId: 'a1', path: '/Users/me/a.png' }] }));
    const warn = vi.fn();
    const g = new LinkGrants(dir, warn, () => 7);
    await g.load();
    expect(g.size).toBe(0);
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/older format/));
    expect(await readdir(dir)).toEqual(['linked-grants.old-7.json']);
  });

  it('sets aside a damaged store and means no grants', async () => {
    await writeFile(file(), '{ broken');
    const warn = vi.fn();
    const g = new LinkGrants(dir, warn, () => 9);
    await g.load();
    expect(g.size).toBe(0);
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/damaged/));
    expect(await readdir(dir)).toEqual(['linked-grants.corrupt-9.json']);
  });

  it('removeProject drops only that project and writes the change', async () => {
    const g = new LinkGrants(dir);
    await g.load();
    await g.add('p1', 'a1', '/a.png', '/a.png');
    await g.add('p2', 'a1', '/a.png', '/a.png');
    await g.removeProject('p1');
    expect(g.has('p1', 'a1', '/a.png')).toBe(false);
    expect(g.has('p2', 'a1', '/a.png')).toBe(true);
    const stored = JSON.parse(await readFile(file(), 'utf8')) as { grants: { projectId: string }[] };
    expect(stored.grants.map((x) => x.projectId)).toEqual(['p2']);
  });

  it('a grant whose real path changed is replaced and counts as the newest entry', async () => {
    const g = new LinkGrants(dir);
    await g.load();
    await g.add('p1', 'a1', '/a.png', '/r1');
    await g.add('p1', 'a2', '/b.png', '/r2');
    await g.add('p1', 'a1', '/a.png', '/r3');
    expect(g.realOf('p1', 'a1', '/a.png')).toBe('/r3');
    const stored = JSON.parse(await readFile(file(), 'utf8')) as { grants: { assetId: string }[] };
    expect(stored.grants.map((x) => x.assetId)).toEqual(['a2', 'a1']);
  });
});
