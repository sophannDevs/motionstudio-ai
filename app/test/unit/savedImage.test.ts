// DEV-210, IPC-26 `assets:saveImage`: main checks a PNG the window made, names it and writes it into the project. A
// refused image leaves no file. (That Electron's own decoder refuses damaged data is checked in
// e2e/cutoutFoundations.e2e.test.ts; here the decoder is injected.)
import { mkdir, mkdtemp, readFile, readdir, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { makeAuthorizeD2 } from '../../src/main/ipc/handlers';
import { createRouter } from '../../src/main/ipc/router';
import { GrantStore } from '../../src/main/grants';
import { ProjectService } from '../../src/main/project/service';
import { AssetSchema, CH, CHANNELS, CLEARED_ENGINE, CUT_OUT_ENGINE, IPC_LIMITS, MADE_IMAGE_LIMITS, MADE_IMAGE_MAX_TEXT, NEW_PROJECT_DEFAULTS, type Result } from '../../src/shared/schema';
import { jpegHeader, png } from '../support/images';

const temp: string[] = [];
afterEach(async () => {
  for (const d of temp.splice(0)) await rm(d, { recursive: true, force: true });
});

async function setup(decodes: () => boolean | null = () => null) {
  const root = await mkdtemp(join(tmpdir(), 'ms-made-'));
  temp.push(root);
  await mkdir(join(root, 'app'));
  const log = { warn: vi.fn(), error: vi.fn(), info: vi.fn() };
  const service = new ProjectService({ appDataDir: join(root, 'app'), appVersion: '0.1.0', now: () => new Date(), trash: async () => undefined, decodes, log });
  const created = await service.create(1, root, 'Made', NEW_PROJECT_DEFAULTS.settings);
  if (!created.ok) throw new Error(created.error.message);
  const { projectId, session } = created.value;
  const router = createRouter<number>({
    resolveSender: (windowId) => ({ windowId, role: 'editor' }),
    invokeHandlers: { [CH.assetsSaveImage]: (input, s) => {
      const r = input as { projectId: string; label: string; png: string; madeBy?: 'clearBackground' };
      return service.saveMadeImage(s.windowId, r.projectId, r.label, r.png, r.madeBy);
    } },
    sendHandlers: {},
    confirmD3: async () => false,
    authorizeD2: makeAuthorizeD2(new GrantStore(), service),
    log,
    now: () => (clock += 1000),
    checkResponses: true,
  });
  let clock = 0;
  const images = async () => (await readdir(join(root, 'Made.msproj', 'assets'), { recursive: true })).filter((n) => /\./.test(n));
  const send = (over: Record<string, unknown> = {}, windowId = 1) => router.invoke(CH.assetsSaveImage, windowId, { projectId, label: 'Left arm', png: png(20, 10).toString('base64'), ...over }) as Promise<Result<{ asset: ReturnType<typeof AssetSchema.parse> }>>;
  return { root, service, projectId, session, send, images, log };
}
/** A PNG padded to an exact size with an unused chunk before its end. */
function padded(size: number): Buffer {
  const p = png(4, 4);
  const extra = size - p.length - 12;
  const c = Buffer.alloc(extra + 12);
  c.writeUInt32BE(extra, 0);
  c.write('teSt', 4, 'latin1');
  return Buffer.concat([p.subarray(0, -12), c, p.subarray(-12)]);
}

describe('assets:saveImage (IPC-26)', () => {
  it('writes the image and returns an asset that main described', async () => {
    const t = await setup();
    const bytes = png(20, 10, [1, 2, 3, 128]);
    const r = await t.send({ png: bytes.toString('base64') });
    if (!r.ok) throw new Error(r.error.message);
    const a = r.value.asset;
    expect(a).toMatchObject({ kind: 'image', name: 'Left arm.png', storage: 'copied', path: `assets/images/${a.id}.png`, mime: 'image/png', sizeBytes: bytes.length, image: { width: 20, height: 10, hasAlpha: true }, origin: { kind: 'generated', engine: 'cut-out' } });
    expect((await readFile(join(t.root, 'Made.msproj', a.path))).equals(bytes)).toBe(true);
    expect(await t.service.mediaPath(t.session, a.id)).toMatchObject({ mime: 'image/png' }); // the window can show it at once
  });

  it('records that a background was cleared, so that the cut-out tool never deletes the picture (ASSET-07 AC5)', async () => {
    const t = await setup();
    expect(await t.send({ madeBy: 'clearBackground' })).toMatchObject({ ok: true, value: { asset: { origin: { kind: 'generated', engine: CLEARED_ENGINE } } } });
    expect(await t.send({ madeBy: 'cutOut' })).toMatchObject({ ok: true, value: { asset: { origin: { kind: 'generated', engine: CUT_OUT_ENGINE } } } });
    expect(CLEARED_ENGINE).not.toBe(CUT_OUT_ENGINE);
  });

  it('can never become a voice reference', async () => {
    const t = await setup();
    const r = await t.send();
    if (!r.ok) throw new Error(r.error.message);
    expect(await t.service.referenceFilePath(1, t.projectId, r.value.asset.id)).toMatchObject({ ok: false });
    expect(await readdir(join(t.root, 'app'))).not.toContain('generated-voice.json');
  });

  it('makes a safe name from any label', async () => {
    const t = await setup();
    const name = async (label: string) => {
      const r = await t.send({ label });
      return r.ok ? r.value.asset.name : r.error.code;
    };
    expect(await name('  \u0000 \n ')).toBe('Image.png');
    expect(await name('a\u202egnp.exe\u0007b')).toBe('a gnp.exe b.png');
    expect(await name('ដៃ\u200bឆ្វេង')).toBe('ដៃ\u200bឆ្វេង.png');
    const long = await name('👍'.repeat(60));
    expect(long).toBe(`${'👍'.repeat(50)}.png`);
    expect(long.length).toBeLessThanOrEqual(120); // a layer named after it must fit the project rules
    expect(await name('x'.repeat(121))).toBe('E_INVALID');
  });

  const good = png(4, 4);
  const b64 = (b: Uint8Array) => Buffer.from(b).toString('base64');
  it.each<[string, Record<string, unknown>, RegExp]>([
    ['a JPEG', { png: b64(jpegHeader(10, 10)) }, /Only PNG/],
    ['text', { png: b64(Buffer.from('hello, this is not an image at all')) }, /Not a supported image/],
    ['a side over 2048 px', { png: b64(png(2049, 1)) }, /2048 px/],
    ['a cut-off PNG', { png: b64(good.subarray(0, -20)) }, /damaged/],
    ['something hidden between two ends', { png: b64(Buffer.concat([good, Buffer.from('extra'), good.subarray(-12)])) }, /damaged/],
    ['something added after the end', { png: b64(Buffer.concat([good, Buffer.from('extra')])) }, /damaged/],
    ['base64 with other characters', { png: `${b64(good).slice(0, 8)}!${b64(good).slice(8)}` }, /damaged/],
    ['base64 with line breaks', { png: `${b64(good).slice(0, 8)}\n${b64(good).slice(8)}` }, /damaged/],
    ['a data URL', { png: `data:image/png;base64,${b64(good)}` }, /damaged/],
    ['an empty image', { png: '' }, /./],
    ['a path', { path: '../../x.png' }, /./],
    ['an origin', { origin: { kind: 'import' } }, /./],
    ['a tool it does not know', { madeBy: 'voxcpm2' }, /./],
  ])('refuses %s and leaves no file', async (_what, over, why) => {
    const t = await setup();
    const r = await t.send(over);
    expect(r).toMatchObject({ ok: false, error: { code: 'E_INVALID', message: expect.stringMatching(why) } });
    expect(await t.images()).toEqual([]);
  });

  it('refuses what the decoder cannot read, and leaves no file', async () => {
    const t = await setup(() => false);
    expect(await t.send()).toMatchObject({ ok: false, error: { message: 'The image data is damaged.' } });
    expect(await t.images()).toEqual([]);
  });

  it('accepts exactly 16 MiB through the router and refuses one byte more', async () => {
    const t = await setup();
    expect(MADE_IMAGE_LIMITS).toEqual({ maxBytes: 16 * 1024 * 1024, maxSide: 2048 });
    const at = padded(MADE_IMAGE_LIMITS.maxBytes);
    expect(at.length).toBe(MADE_IMAGE_LIMITS.maxBytes);
    expect((await t.send({ png: b64(at), label: '\u0001'.repeat(120) })).ok).toBe(true);
    const over = b64(padded(MADE_IMAGE_LIMITS.maxBytes + 1));
    expect(over.length).toBeLessThanOrEqual(MADE_IMAGE_MAX_TEXT); // base64 rounds up, so main's own check decides
    expect(await t.send({ png: over })).toMatchObject({ ok: false, error: { message: 'The image is larger than 16 MB.' } });
    expect(await t.send({ png: 'A'.repeat(MADE_IMAGE_MAX_TEXT + 4) })).toMatchObject({ ok: false, error: { code: 'E_INVALID' } });
    expect(await t.images()).toHaveLength(1);
  });

  it('works only for the window that has the project open (D2)', async () => {
    const t = await setup();
    expect(CHANNELS[CH.assetsSaveImage]).toMatchObject({ id: 'IPC-26', level: 'D2', windows: ['editor'] });
    expect(await t.send({}, 2)).toMatchObject({ ok: false, error: { code: 'E_GRANT' } });
    expect(await t.send({ projectId: 'other' })).toMatchObject({ ok: false, error: { code: 'E_GRANT' } });
    expect(await t.service.saveMadeImage(2, t.projectId, 'x', b64(good))).toMatchObject({ ok: false, error: { code: 'E_NOT_FOUND' } });
    expect(await t.images()).toEqual([]);
    expect(IPC_LIMITS.d1PerSecondPerChannel).toBe(20); // the cut-out tool saves its images one after another
  });

  it('saves one image at a time, and refuses the second before it is decoded', async () => {
    const decodes = vi.fn(() => null);
    const t = await setup(decodes);
    const [a, b] = await Promise.all([t.send(), t.send()]);
    expect(a.ok).toBe(true);
    expect(b).toMatchObject({ ok: false, error: { code: 'E_RATE' } });
    expect(decodes).toHaveBeenCalledTimes(1);
    expect((await t.send()).ok).toBe(true); // the next one works again
  });

  it('leaves no file when the project closes during a save', async () => {
    const t = await setup();
    // Hold the save before its write until the close, with its own clean-up, has ended.
    const inner = t.service as unknown as { mediaFolder: (...a: unknown[]) => Promise<string | null> };
    const real = inner.mediaFolder.bind(t.service);
    let release = () => undefined as void;
    const closed = new Promise<void>((r) => (release = r));
    vi.spyOn(inner, 'mediaFolder').mockImplementationOnce(async (...a) => {
      await closed;
      return real(...a);
    });
    const late = t.service.saveMadeImage(1, t.projectId, 'Late', b64(good));
    await t.service.close(1, t.projectId);
    release();
    expect(await late).toMatchObject({ ok: false, error: { code: 'E_NOT_FOUND' } });
    expect(await t.images()).toEqual([]);
  });

  it('is the user’s own image once Replace gives it another file (security review F1)', async () => {
    const t = await setup();
    const r = await t.send();
    if (!r.ok) throw new Error(r.error.message);
    const same = join(t.root, 'same.png');
    const other = join(t.root, 'other.png');
    await writeFile(same, png(20, 10));
    await writeFile(other, png(20, 10, [0, 0, 255, 255]));
    const { id } = r.value.asset;
    expect(await t.service.replace(1, t.projectId, id, same)).toMatchObject({ ok: true, value: { asset: { origin: { kind: 'generated' } } } });
    expect(await t.service.replace(1, t.projectId, id, other)).toMatchObject({ ok: true, value: { asset: { origin: { kind: 'import' } } } });
    const again = await t.send();
    if (!again.ok) throw new Error(again.error.message);
    expect(await t.service.relink(1, t.projectId, again.value.asset.id, other)).toMatchObject({ ok: true, value: { asset: { origin: { kind: 'import' } } } });
  });

  it('does not write through a symbolic link', async () => {
    const t = await setup();
    const outside = join(t.root, 'outside');
    await mkdir(outside);
    await rm(join(t.root, 'Made.msproj', 'assets', 'images'), { recursive: true, force: true });
    await symlink(outside, join(t.root, 'Made.msproj', 'assets', 'images'));
    expect(await t.send()).toMatchObject({ ok: false, error: { code: 'E_IO' } });
    expect(await readdir(outside)).toEqual([]);
  });
});
