// DEV-042 grants, DEV-044 atomic writes, DEV-045 image probe and the media scheme.
import { mkdtemp, readFile, readdir, rm, utimes, writeFile, chmod, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { GrantStore } from '../../src/main/grants';
import { WriteQueue, removeStaleTemps, writeFileAtomic } from '../../src/main/storage/atomic';
import { probeImage } from '../../src/main/assets/probe';
import { createMediaHandler } from '../../src/main/media';
import { GrantSchema } from '../../src/shared/schema';
import { jpegHeader, png, webpExtended, webpLossless } from '../support/images';

let dir: string;
beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'ms-storage-'));
});
afterEach(async () => {
  await chmod(dir, 0o755).catch(() => undefined);
  await rm(dir, { recursive: true, force: true });
});

describe('grants (IPC_SPEC §6)', () => {
  it('issues 128-bit tokens that match the schema and never expose the path', () => {
    const g = new GrantStore().issue(1, '/Users/x/Projects', 'folder', 'project');
    expect(GrantSchema.safeParse(g).success).toBe(true);
    expect(JSON.stringify(g)).not.toContain('/Users');
    expect(g.displayName).toBe('Projects');
  });
  it('binds a grant to its window and purpose', () => {
    const s = new GrantStore();
    const g = s.issue(1, '/a/b.png', 'openFile', 'import');
    expect(s.valid(g, 2, ['import'])).toBe(false);
    expect(s.valid(g, 1, ['project'])).toBe(false);
    expect(s.valid({ ...g, kind: 'folder' }, 1, ['import'])).toBe(false);
    expect(s.valid(g, 1, ['import'])).toBe(true);
  });
  it('single-use grants are consumed; folder grants are not', () => {
    const s = new GrantStore();
    const f = s.issue(1, '/a/b.png', 'openFile', 'import');
    expect(s.take(f, 1, ['import'])).toBe('/a/b.png');
    expect(s.take(f, 1, ['import'])).toBeNull();
    const d = s.issue(1, '/a', 'folder', 'project');
    expect(s.take(d, 1, ['project'])).toBe('/a');
    expect(s.take(d, 1, ['project'])).toBe('/a');
  });
  it('a forged token is refused, and grants die with their window', () => {
    const s = new GrantStore();
    const g = s.issue(1, '/a', 'folder', 'project');
    expect(s.take({ ...g, token: 'A'.repeat(22) }, 1, ['project'])).toBeNull();
    s.issue(2, '/b', 'folder', 'project');
    s.dropWindow(1);
    expect(s.take(g, 1, ['project'])).toBeNull();
    expect(s.size).toBe(1);
  });
});

describe('writeFileAtomic (DATABASE_SCHEMA §4.1, PROJECT_SCHEMA §15)', () => {
  it('writes, keeps the previous version as .bak, and leaves no temporary file', async () => {
    const f = join(dir, 'project.json');
    await writeFileAtomic(f, 'one', { backup: true });
    await writeFileAtomic(f, 'two', { backup: true });
    expect(await readFile(f, 'utf8')).toBe('two');
    expect(await readFile(`${f}.bak`, 'utf8')).toBe('one');
    expect((await readdir(dir)).sort()).toEqual(['project.json', 'project.json.bak']);
  });
  it('the target is present and whole at every step, and a failure leaves it unchanged', async () => {
    const f = join(dir, 'project.json');
    await writeFileAtomic(f, 'old', { backup: true });
    const seen: string[] = [];
    await expect(
      writeFileAtomic(f, 'new', {
        backup: true,
        hook: async (step) => {
          seen.push(`${step}:${await readFile(f, 'utf8')}`);
          if (step === 'backedUp') throw new Error('injected');
        },
      }),
    ).rejects.toThrow('injected');
    expect(seen).toEqual(['written:old', 'synced:old', 'backupCopied:old', 'backedUp:old']);
    expect(await readFile(f, 'utf8')).toBe('old');
    expect((await readdir(dir)).filter((n) => n.includes('.tmp-'))).toEqual([]);
  });
  it('a failure while the backup is copied leaves the old .bak and the target whole', async () => {
    const f = join(dir, 'project.json');
    await writeFileAtomic(f, 'one', { backup: true });
    await writeFileAtomic(f, 'two', { backup: true });
    const hook = (step: string) => {
      if (step === 'backupCopied') throw new Error('killed');
    };
    await expect(writeFileAtomic(f, 'three', { backup: true, hook })).rejects.toThrow('killed');
    expect(await readFile(f, 'utf8')).toBe('two');
    expect(await readFile(`${f}.bak`, 'utf8')).toBe('one');
    expect((await readdir(dir)).filter((n) => n.includes('.tmp-'))).toEqual([]);
  });
  it.skipIf(process.platform === 'win32' || process.getuid?.() === 0)('a read-only folder fails with EACCES and changes nothing', async () => {
    const f = join(dir, 'project.json');
    await writeFileAtomic(f, 'old');
    await chmod(dir, 0o555);
    await expect(writeFileAtomic(f, 'new')).rejects.toMatchObject({ code: 'EACCES' });
    await chmod(dir, 0o755);
    expect(await readFile(f, 'utf8')).toBe('old');
  });
  it('removes temporary files older than an hour only', async () => {
    await writeFile(join(dir, 'x.json.tmp-0123456789ab'), '');
    await writeFile(join(dir, 'y.json.tmp-0123456789ac'), '');
    const old = new Date(Date.now() - 2 * 60 * 60 * 1000);
    await utimes(join(dir, 'x.json.tmp-0123456789ab'), old, old);
    expect(await removeStaleTemps(dir)).toBe(1);
    expect(await readdir(dir)).toEqual(['y.json.tmp-0123456789ac']);
  });
  it('one writer per file: writes never overlap and the newest waiting write wins', async () => {
    const q = new WriteQueue();
    const order: string[] = [];
    let active = 0;
    const job = (name: string) => async () => {
      active++;
      expect(active).toBe(1);
      order.push(name);
      await new Promise((r) => setTimeout(r, 5));
      active--;
    };
    const first = q.enqueue('f', job('a'));
    await new Promise((r) => setTimeout(r, 1)); // 'a' is now writing
    await Promise.all([first, q.enqueue('f', job('b')), q.enqueue('f', job('c'))]);
    expect(order).toEqual(['a', 'c']); // 'b' was replaced while it waited
    await Promise.all([q.enqueue('g', job('x')), q.enqueue('g', job('y'))]);
    expect(order).toEqual(['a', 'c', 'y']); // writes queued before the first starts are merged too
  });
});

describe('image probe (ASSET-01)', () => {
  it('reads size and transparency from PNG, JPEG and WebP headers', () => {
    expect(probeImage(png(3, 2))).toEqual({ ok: true, info: { mime: 'image/png', ext: 'png', width: 3, height: 2, hasAlpha: true } });
    expect(probeImage(jpegHeader(640, 480))).toEqual({ ok: true, info: { mime: 'image/jpeg', ext: 'jpg', width: 640, height: 480, hasAlpha: false } });
    expect(probeImage(webpLossless(300, 200, true))).toEqual({ ok: true, info: { mime: 'image/webp', ext: 'webp', width: 300, height: 200, hasAlpha: true } });
    expect(probeImage(webpExtended(1920, 1080, false))).toEqual({ ok: true, info: { mime: 'image/webp', ext: 'webp', width: 1920, height: 1080, hasAlpha: false } });
  });
  it('identifies by content, not by name, and refuses everything else with a reason', () => {
    expect(probeImage(Buffer.from('GIF89a......'))).toMatchObject({ ok: false, reason: expect.stringContaining('PNG, JPEG or WebP') });
    expect(probeImage(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'))).toMatchObject({ ok: false });
    expect(probeImage(png(2, 2).subarray(0, 20))).toMatchObject({ ok: false, reason: expect.stringContaining('damaged') });
    expect(probeImage(Buffer.from([0xff, 0xd8, 0xff, 0x00, 0x00]))).toMatchObject({ ok: false });
  });
  it('refuses images larger than the side limit', () => {
    expect(probeImage(webpExtended(20000, 10, false))).toMatchObject({ ok: false, reason: expect.stringContaining('16384') });
  });
});

describe('ms-media scheme (IPC_SPEC §11)', () => {
  const session = 'abcdef0123456789abcdef01';
  it('serves a known asset with its type and nosniff; refuses unknown sessions, IDs and methods', async () => {
    const file = join(dir, 'a.png');
    await writeFile(file, png(1, 1));
    const h = createMediaHandler({ mediaPath: async (s, id) => (s === session && id === 'a1' ? { path: file, mime: 'image/png' } : null) });
    const r = await h(new Request(`ms-media://${session}/asset/a1`));
    expect(r.status).toBe(200);
    expect(r.headers.get('Content-Type')).toBe('image/png');
    expect(r.headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect((await h(new Request(`ms-media://${session}/asset/zz`))).status).toBe(404);
    expect((await h(new Request(`ms-media://other0123456789abcdef/asset/a1`))).status).toBe(404);
    expect((await h(new Request(`ms-media://${session}/asset/..%2F..%2Fetc`))).status).toBe(404);
    expect((await h(new Request(`ms-media://${session}/file/a1`))).status).toBe(404);
    expect((await h(new Request(`ms-media://${session}/asset/a1`, { method: 'POST' }))).status).toBe(405);
  });
  it('sends a CORS header to the app origin only (WebGL textures), never to another origin', async () => {
    const file = join(dir, 'c.png');
    await writeFile(file, png(1, 1));
    const h = createMediaHandler({ mediaPath: async () => ({ path: file, mime: 'image/png' }) }, 'app://bundle');
    const get = (origin?: string) => h(new Request(`ms-media://${session}/asset/a1`, origin ? { headers: { Origin: origin } } : {}));
    expect((await get('app://bundle')).headers.get('Access-Control-Allow-Origin')).toBe('app://bundle');
    expect((await get('https://evil.example')).headers.get('Access-Control-Allow-Origin')).toBeNull();
    expect((await get('null')).headers.get('Access-Control-Allow-Origin')).toBeNull();
    expect((await get()).headers.get('Access-Control-Allow-Origin')).toBeNull();
  });
  it('serves only a real image of the recorded type', async () => {
    const text = join(dir, 'secret.txt');
    await writeFile(text, 'password=hunter2');
    const pngFile = join(dir, 'b.png');
    await writeFile(pngFile, png(1, 1));
    const h = createMediaHandler({
      mediaPath: async (_s, id) => (id === 'txt' ? { path: text, mime: 'image/png' } : id === 'jpg' ? { path: pngFile, mime: 'image/jpeg' } : null),
    });
    expect((await h(new Request(`ms-media://${session}/asset/txt`))).status).toBe(404);
    expect((await h(new Request(`ms-media://${session}/asset/jpg`))).status).toBe(404);
  });
  it('serves byte ranges for audio seeking (DEV-141)', async () => {
    const file = join(dir, 'a.wav');
    await writeFile(file, Buffer.from('RIFF\0\0\0\0WAVE0123456789')); // a WAV header, then ten digits at offsets 12 to 21
    const h = createMediaHandler({ mediaPath: async () => ({ path: file, mime: 'audio/wav' }) });
    const url = `ms-media://${session}/asset/a1`;
    const full = await h(new Request(url));
    expect([full.headers.get('Content-Length'), full.headers.get('Accept-Ranges')]).toEqual(['22', 'bytes']);
    const r = await h(new Request(url, { headers: { Range: 'bytes=14-17' } }));
    expect(r.status).toBe(206);
    expect(r.headers.get('Content-Range')).toBe('bytes 14-17/22');
    expect(await r.text()).toBe('2345');
    expect(await (await h(new Request(url, { headers: { Range: 'bytes=19-' } }))).text()).toBe('789');
    expect(await (await h(new Request(url, { headers: { Range: 'bytes=-3' } }))).text()).toBe('789');
    expect((await h(new Request(url, { headers: { Range: 'bytes=40-' } }))).status).toBe(416);
  });
});

it('test images are real files the probe accepts', async () => {
  await mkdir(join(dir, 'x'));
  await writeFile(join(dir, 'x', 'a.png'), png(1, 1));
  expect(probeImage(await readFile(join(dir, 'x', 'a.png'))).ok).toBe(true);
});
