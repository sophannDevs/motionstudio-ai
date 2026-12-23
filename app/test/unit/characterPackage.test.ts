// DEV-213, IPC-27 and IPC-28 (CHAR-13): a character is saved as a folder and read into another project. A package may
// come from anyone, so every hostile case is refused with a reason and leaves no file in the project.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readdirSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, readdir, rename, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { applyPatches, enablePatches, produceWithPatches } from 'immer';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GrantStore } from '../../src/main/grants';
import { makeAuthorizeD2 } from '../../src/main/ipc/handlers';
import { createRouter } from '../../src/main/ipc/router';
import { ProjectService } from '../../src/main/project/service';
import { addImportedCharacter } from '../../src/shared/commands';
import { rigMatrices } from '../../src/shared/evaluator';
import {
  CH,
  CHANNELS,
  CHARACTER_PACKAGE_LIMITS,
  NEW_PROJECT_DEFAULTS,
  characterPackageFolderName,
  parseCharacterPackage,
  validateProject,
  type Asset,
  type CharacterPackage,
  type CharacterRecord,
  type Grant,
  type ImportedCharacter,
  type Result,
} from '../../src/shared/schema';
import { png } from '../support/images';

enablePatches();
const temp: string[] = [];
afterEach(async () => {
  vi.restoreAllMocks();
  for (const d of temp.splice(0)) await rm(d, { recursive: true, force: true });
});
const value = <T>(r: Result<T>): T => {
  if (!r.ok) throw new Error(`${r.error.code}: ${r.error.message} ${JSON.stringify(r.error.details ?? {})}`);
  return r.value;
};

/** A cut-out with a parent, limits, a turned child and a mouth set. */
function rigged(images: Asset[], name = 'Alex'): CharacterRecord {
  const [body, arm, rest, open] = images.map((a) => a.id) as [string, string, string, string];
  return {
    id: 'char-src',
    name,
    kind: 'cutout',
    description: 'Tall',
    speakerColor: '#36CFC0',
    imageAssetId: body,
    rig: {
      drawOrder: ['p-body', 'p-arm', 'p-mouth'],
      parts: {
        'p-body': { id: 'p-body', name: 'Body', assetId: body, pivot: { x: 10, y: 5 }, rest: { x: 10, y: 5, rotation: 0, scaleX: 1, scaleY: 1 } },
        'p-arm': { id: 'p-arm', name: 'Arm', parentId: 'p-body', assetId: arm, pivot: { x: 3, y: 4 }, rest: { x: 7, y: 2, rotation: 30, scaleX: 1.5, scaleY: 1 }, rotationLimits: { min: -45, max: 90 } },
        'p-mouth': { id: 'p-mouth', name: 'Mouth', parentId: 'p-body', swapSetId: 's-mouth', pivot: { x: 1, y: 1 }, rest: { x: 9, y: 3, rotation: 0, scaleX: 1, scaleY: 1 } },
      },
      swapSets: {
        's-mouth': {
          id: 's-mouth',
          slot: 'mouth',
          name: 'Mouth',
          defaultVariantId: 'v-rest',
          variants: [
            { id: 'v-open', name: 'Open', assetId: open, mouthShape: 'AI', offset: { x: 1, y: 2 } },
            { id: 'v-rest', name: 'Rest', assetId: rest, mouthShape: 'rest' },
          ],
        },
      },
    },
  };
}

async function setup(decodes: (b: Uint8Array) => boolean | null = () => null) {
  const root = await mkdtemp(join(tmpdir(), 'ms-char-'));
  temp.push(root);
  for (const d of ['app', 'out', 'files']) await mkdir(join(root, d));
  const log = { warn: vi.fn(), error: vi.fn(), info: vi.fn() };
  const service = new ProjectService({ appDataDir: join(root, 'app'), appVersion: '0.1.0', now: () => new Date(), trash: async () => undefined, decodes, log });
  const from = value(await service.create(1, root, 'From', NEW_PROJECT_DEFAULTS.settings));
  const into = value(await service.create(2, root, 'Into', NEW_PROJECT_DEFAULTS.settings));
  const paths = await Promise.all(
    [png(20, 10), png(6, 8, [0, 255, 0, 255]), png(2, 2, [0, 0, 255, 255]), png(2, 3, [9, 9, 9, 128])].map(async (b, i) => {
      const p = join(root, 'files', `picture ${i}.png`);
      await writeFile(p, b);
      return p;
    }),
  );
  const { assets } = value(await service.importFiles(1, from.projectId, paths, 'copy'));
  const character = rigged(assets);
  const out = join(root, 'out');
  const images = async (project = 'Into') => (await readdir(join(root, `${project}.msproj`, 'assets', 'images'))).sort();
  const exported = async (c = character, note?: string) => join(out, value(await service.exportCharacter(1, from.projectId, out, c, note)).folderName);
  const bring = (dir: string) => service.importCharacter(2, into.projectId, dir);
  return { root, service, from, into, assets, character, out, images, exported, bring, log };
}
const readJson = async (dir: string) => JSON.parse(await readFile(join(dir, 'character.json'), 'utf8')) as CharacterPackage;

describe('exporting and importing a character (CHAR-13)', () => {
  it('gives the same pictures in the same places in another project, with no path, voice or take in the package', async () => {
    const t = await setup();
    const dir = await t.exported(undefined, 'Drawn by me');
    expect(dir.endsWith('Alex.mscharacter')).toBe(true);
    expect((await readdir(dir)).sort()).toEqual(['character.json', 'images']);
    expect((await readdir(join(dir, 'images'))).sort()).toEqual(['001.png', '002.png', '003.png', '004.png']);
    const text = await readFile(join(dir, 'character.json'), 'utf8');
    expect(text).not.toContain(t.root);
    expect(text).not.toMatch(/voice|take|"path"|importedAt/i);

    const got = value(await t.bring(dir));
    expect(got.note).toBe('Drawn by me');
    const { character: c, assets } = got;
    expect(c).toMatchObject({ name: 'Alex', kind: 'cutout', description: 'Tall', speakerColor: '#36CFC0' });
    // The same picture at rest: each part in draw order has the same image content, matrix, name and limits.
    const look = (ch: CharacterRecord, list: Asset[]) => {
      const sha = (id: string | undefined) => list.find((a) => a.id === id)?.sha256;
      const at = rigMatrices(ch.rig!, undefined, 0);
      return ch.rig!.drawOrder.map((id) => {
        const p = ch.rig!.parts[id]!;
        const set = p.swapSetId ? ch.rig!.swapSets[p.swapSetId]! : undefined;
        return {
          name: p.name,
          parent: p.parentId && ch.rig!.parts[p.parentId]!.name,
          matrix: at.get(id),
          image: sha(p.assetId),
          limits: p.rotationLimits,
          set: set && { slot: set.slot, shown: set.variants.find((v) => v.id === set.defaultVariantId)!.name, variants: set.variants.map((v) => ({ n: v.name, s: v.mouthShape, o: v.offset, i: sha(v.assetId) })) },
        };
      });
    };
    expect(look(c, assets)).toEqual(look(t.character, t.assets));
    expect(look(c, assets).every((p) => p.image || p.set!.variants.every((v) => v.i))).toBe(true);
    expect(assets.find((a) => a.id === c.imageAssetId)!.sha256).toBe(t.assets[0]!.sha256);
    for (const a of assets) {
      expect(a).toMatchObject({ storage: 'copied', origin: { kind: 'import' } });
      const bytes = await readFile(join(t.root, 'Into.msproj', a.path));
      expect(createHash('sha256').update(bytes).digest('hex')).toBe(a.sha256);
      expect(await t.service.mediaPath(t.into.session, a.id)).not.toBeNull();
    }
  });

  it('gives two independent characters when imported twice, each as one undo step', async () => {
    const t = await setup();
    const dir = await t.exported();
    const a = value(await t.bring(dir));
    const b = value(await t.bring(dir));
    const ids = (x: ImportedCharacter) => {
      const { rig } = x.character;
      return [x.character.id, ...x.assets.map((i) => i.id), ...rig!.drawOrder, ...Object.keys(rig!.swapSets), ...Object.values(rig!.swapSets).flatMap((s) => s.variants.map((v) => v.id))];
    };
    expect(ids(a)).toHaveLength(11);
    expect(new Set([...ids(a), ...ids(b), ...ids({ character: t.character, assets: t.assets })]).size).toBe(33);

    const doc0 = t.into.document;
    const [doc1] = produceWithPatches(doc0, addImportedCharacter(a));
    const [doc2, , undo] = produceWithPatches(doc1, addImportedCharacter(b));
    expect(Object.values(doc2.entities.characters).map((c) => c.name)).toEqual(['Alex', 'Alex 2']);
    expect(Object.keys(doc2.entities.assets)).toHaveLength(8);
    expect(validateProject(doc2).ok).toBe(true);
    expect(applyPatches(doc2, undo)).toEqual(doc1);
    expect((await t.service.save(2, t.into.projectId, doc2, 1)).ok).toBe(true);
  });

  it('exports a static character, and one whose images are linked', async () => {
    const t = await setup();
    const { assets } = value(await t.service.importFiles(1, t.from.projectId, [join(t.root, 'files', 'picture 0.png')], 'link'));
    const dir = await t.exported({ id: 'c1', name: 'Tree', kind: 'static', speakerColor: '#9DB8FF', imageAssetId: assets[0]!.id });
    expect(await readFile(join(dir, 'character.json'), 'utf8')).not.toContain(t.root);
    const got = value(await t.bring(dir));
    expect(got.assets).toHaveLength(1);
    expect(got.assets[0]).toMatchObject({ storage: 'copied', name: 'picture 0.png', sha256: assets[0]!.sha256 });
    expect(got.character.imageAssetId).toBe(got.assets[0]!.id);
  });

  it('never overwrites, and leaves what was there as it was', async () => {
    const t = await setup();
    const dir = await t.exported();
    await writeFile(join(dir, 'mine.txt'), 'keep');
    expect(await t.service.exportCharacter(1, t.from.projectId, t.out, t.character)).toMatchObject({ ok: false, error: { code: 'E_CONFLICT' } });
    expect(await readFile(join(dir, 'mine.txt'), 'utf8')).toBe('keep');
    expect(await readdir(dir)).toHaveLength(3);
    // An empty folder and a file with that name are not replaced either.
    await mkdir(join(t.out, 'Empty.mscharacter'));
    await writeFile(join(t.out, 'File.mscharacter'), 'x');
    for (const name of ['Empty', 'File']) expect(await t.service.exportCharacter(1, t.from.projectId, t.out, { ...t.character, name })).toMatchObject({ ok: false, error: { code: 'E_CONFLICT' } });
    expect(await readdir(join(t.out, 'Empty.mscharacter'))).toEqual([]);
  });

  it('refuses to export what it could not import, and leaves no folder', async () => {
    const t = await setup();
    const go = (c: CharacterRecord) => t.service.exportCharacter(1, t.from.projectId, t.out, c);
    const loop = structuredClone(t.character);
    loop.rig!.parts['p-body']!.parentId = 'p-arm';
    expect(await go(loop)).toMatchObject({ ok: false, error: { code: 'E_INVALID' } });
    expect(await go({ ...t.character, imageAssetId: 'not-there' })).toMatchObject({ ok: false, error: { code: 'E_NOT_FOUND', message: expect.stringMatching(/missing/) } });
    expect(await go({ id: 'v', name: 'Voice', kind: 'voiceOnly', speakerColor: '#9DB8FF' })).toMatchObject({ ok: false, error: { code: 'E_INVALID' } });
    await rm(join(t.root, 'From.msproj', t.assets[1]!.path));
    expect(await go(t.character)).toMatchObject({ ok: false, error: { code: 'E_NOT_FOUND' } });
    expect(await readdir(t.out)).toEqual([]);
  });

  it('does not save a picture that Undo took away from the screen', async () => {
    const t = await setup();
    const seen = Object.fromEntries(t.assets.map((a) => [a.id, a.sha256]));
    const other = join(t.root, 'files', 'other.png');
    await writeFile(other, png(6, 8, [1, 2, 3, 255]));
    value(await t.service.replace(1, t.from.projectId, t.assets[1]!.id, other));
    // The window has undone the Replace; main still holds the new record.
    const go = () => t.service.exportCharacter(1, t.from.projectId, t.out, t.character, undefined, seen);
    expect(await go()).toMatchObject({ ok: false, error: { code: 'E_CONFLICT', message: expect.stringMatching(/Save the project/) } });
    expect(await readdir(t.out)).toEqual([]);
    const doc = structuredClone(t.from.document);
    for (const a of t.assets) doc.entities.assets[a.id] = a;
    value(await t.service.save(1, t.from.projectId, doc, 1));
    const dir = join(t.out, value(await go()).folderName);
    expect(Object.values((await readJson(dir)).images).map((i) => i.sha256)).toContain(t.assets[1]!.sha256);
  });

  it('keeps any character name inside the chosen folder', async () => {
    expect(characterPackageFolderName('../../etc/passwd')).toBe('-..-etc-passwd.mscharacter');
    expect(characterPackageFolderName('..')).toBe('Character.mscharacter');
    expect(characterPackageFolderName(' .hidden. ')).toBe('hidden.mscharacter');
    expect(characterPackageFolderName('a\u202eb\u0000c:d')).toBe('a-b-c-d.mscharacter');
    expect(characterPackageFolderName('CON')).toBe('Character CON.mscharacter');
    expect(characterPackageFolderName('សុខា')).toBe('សុខា.mscharacter');
    expect(Buffer.byteLength(characterPackageFolderName('ក'.repeat(120)))).toBeLessThanOrEqual(255);
    const t = await setup();
    await t.exported({ ...t.character, name: '../escape' });
    expect(await readdir(t.out)).toEqual(['-escape.mscharacter']);
    expect((await readdir(t.root)).sort()).toEqual(['From.msproj', 'Into.msproj', 'app', 'files', 'out']);
  });
});

describe('a package that must not be trusted (CHAR-13 AC3)', () => {
  type Change = (dir: string, t: Awaited<ReturnType<typeof setup>>) => Promise<unknown>;
  const edit = (f: (p: any) => unknown): Change => async (dir) => {
    const p = await readJson(dir);
    await writeFile(join(dir, 'character.json'), JSON.stringify(f(p) ?? p));
  };
  const first = (p: any) => Object.values(p.images)[0] as any;

  it.each<[string, Change, RegExp, string?]>([
    ['no description file', (d) => rm(join(d, 'character.json')), /No MotionStudio character/, 'E_NOT_FOUND'],
    ['a description that is not JSON', (d) => writeFile(join(d, 'character.json'), '{'), /damaged/],
    ['a description that is not UTF-8', (d) => writeFile(join(d, 'character.json'), Buffer.from([0x7b, 0xff, 0x7d])), /damaged/],
    ['a description over 1 MiB', edit((p) => ({ ...p, note: 'x'.repeat(CHARACTER_PACKAGE_LIMITS.maxJsonBytes) })), /larger than 1 MB/],
    ['another kind of file', edit((p) => ({ ...p, format: 'motionstudio.project' })), /not a MotionStudio character/],
    ['a newer version', edit((p) => ({ ...p, version: 2, extra: true })), /newer version/, 'E_NEWER_VERSION'],
    ['an unknown field', edit((p) => ({ ...p, script: 'x' })), /does not know/],
    ['an unknown field deep inside', edit((p) => void (p.character.rig.parts['p-arm'].voiceId = 'x')), /does not know/],
    ['a claimed origin', edit((p) => void (first(p).origin = { kind: 'generated', engine: 'cut-out' })), /does not know/],
    ['a __proto__ key', async (d) => writeFile(join(d, 'character.json'), (await readFile(join(d, 'character.json'), 'utf8')).replace('{', '{"__proto__":{"a":1},')), /not allowed/],
    ['a path that climbs out', edit((p) => void (first(p).file = 'images/../../secret.png')), /outside its images folder/],
    ['an absolute path', edit((p) => void (first(p).file = '/etc/passwd')), /outside its images folder/],
    ['a Windows path', edit((p) => void (first(p).file = 'images\\001.png')), /outside its images folder/],
    ['one file listed twice', edit((p) => void (first(p).file = 'images/002.png')), /twice/],
    ['a wrong checksum', edit((p) => void (first(p).sha256 = '0'.repeat(64))), /does not match/],
    ['a wrong size', edit((p) => void (first(p).sizeBytes += 1)), /does not match/],
    ['an image that was changed', (d) => writeFile(join(d, 'images', '001.png'), png(20, 10, [1, 1, 1, 255])), /does not match/],
    ['one image over 256 MiB', edit((p) => void (first(p).sizeBytes = CHARACTER_PACKAGE_LIMITS.maxFileBytes + 1)), /larger than 256 MB/],
    ['images over 512 MiB in all', edit((p) => void Object.values(p.images as Record<string, { sizeBytes: number }>).forEach((i) => (i.sizeBytes = CHARACTER_PACKAGE_LIMITS.maxFileBytes))), /512 MB/],
    ['more than 1,000 images', edit((p) => void (p.images = Object.fromEntries(Array.from({ length: 1001 }, (_, i) => [`i${i}`, { ...first(p), file: `images/${1000 + i}.png` }])))), /more than 1000/],
    ['an image nothing uses', edit((p) => void (p.images['extra'] = { ...first(p), file: 'images/009.png' })), /does not use/],
    ['an image that is not listed', edit((p) => void delete p.images[p.character.imageAssetId]), /does not list/],
    ['parts in a loop', edit((p) => void (p.character.rig.parts['p-body'].parentId = 'p-arm')), /do not fit/],
    ['an unknown parent', edit((p) => void (p.character.rig.parts['p-arm'].parentId = 'nobody')), /do not fit/],
    ['a missing image file', (d) => rm(join(d, 'images', '003.png')), /missing/],
    ['an extra file', (d) => writeFile(join(d, 'run.sh'), 'x'), /does not belong/],
    ['an extra image', (d) => writeFile(join(d, 'images', '099.png'), png(1, 1)), /does not belong/],
    ['a folder inside images', (d) => mkdir(join(d, 'images', 'more')), /does not belong/],
    ['an image that is a link', async (d, t) => { await rm(join(d, 'images', '001.png')); await symlink(join(t.root, 'files', 'picture 0.png'), join(d, 'images', '001.png')); }, /link/],
    ['an images folder that is a link', async (d, t) => { await rename(join(d, 'images'), join(t.root, 'moved')); await symlink(join(t.root, 'moved'), join(d, 'images')); }, /link/],
    ['a description that is a link', async (d, t) => { await rename(join(d, 'character.json'), join(t.root, 'moved.json')); await symlink(join(t.root, 'moved.json'), join(d, 'character.json')); }, /link/],
    ...(process.platform === 'win32' ? [] : ([['a pipe in place of the description', async (d) => { await rm(join(d, 'character.json')); execFileSync('mkfifo', [join(d, 'character.json')]); }, /not a normal file/]] as [string, Change, RegExp][])),
  ])('refuses %s and leaves no file', async (_what, change, why, code = 'E_CORRUPT') => {
    const t = await setup();
    const dir = await t.exported();
    await change(dir, t);
    expect(await t.bring(dir)).toMatchObject({ ok: false, error: { code, message: expect.stringMatching(why) } });
    expect(await t.images()).toEqual([]);
  });

  /** Replaces the last image with other bytes, listed correctly, so only the image check can refuse it. */
  const swapLast = async (dir: string, bytes: Buffer) => {
    const p = await readJson(dir);
    const last = Object.values(p.images).find((i) => i.file === 'images/004.png')!;
    last.sizeBytes = bytes.length;
    last.sha256 = createHash('sha256').update(bytes).digest('hex');
    await writeFile(join(dir, 'images', '004.png'), bytes);
    await writeFile(join(dir, 'character.json'), JSON.stringify(p));
  };

  it('removes the images already written when a later one is bad', async () => {
    const t = await setup((b) => b.length !== png(2, 3, [9, 9, 9, 7]).length || b[b.length - 20] !== png(2, 3, [9, 9, 9, 7])[b.length - 20]);
    const dir = await t.exported();
    await swapLast(dir, Buffer.from('this is not an image at all, only text'));
    expect(await t.bring(dir)).toMatchObject({ ok: false, error: { code: 'E_CORRUPT', message: expect.stringMatching(/Not a supported image/) } });
    await swapLast(dir, png(2, 3, [9, 9, 9, 7]));
    expect(await t.bring(dir)).toMatchObject({ ok: false, error: { code: 'E_CORRUPT', message: 'An image is damaged.' } });
    expect(await t.images()).toEqual([]);
  });

  it('refuses small files that hold too many pixels, before decoding the one that goes over', async () => {
    expect(CHARACTER_PACKAGE_LIMITS.maxPixels).toBe(1_073_741_824); // 256 images of 2048 × 2048, as SECURITY §5 says
    const decodes = vi.fn(() => null);
    const t = await setup(decodes);
    const dir = await t.exported();
    const side = 16384;
    const bomb = png(1, 1);
    bomb.writeUInt32BE(side, 16);
    bomb.writeUInt32BE(side, 20);
    const count = Math.floor(CHARACTER_PACKAGE_LIMITS.maxPixels / side ** 2) + 1;
    const p = await readJson(dir);
    const entry = { name: 'x.png', sizeBytes: bomb.length, sha256: createHash('sha256').update(bomb).digest('hex') };
    const names = Array.from({ length: count }, (_, i) => String(i + 1).padStart(3, '0'));
    await rm(join(dir, 'images'), { recursive: true });
    await mkdir(join(dir, 'images'));
    for (const n of names) await writeFile(join(dir, 'images', `${n}.png`), bomb);
    const parts = Object.fromEntries(names.map((n) => [`p${n}`, { id: `p${n}`, name: n, assetId: `i${n}`, pivot: { x: 0, y: 0 }, rest: { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1 } }]));
    const { imageAssetId: _none, ...character } = p.character;
    await writeFile(join(dir, 'character.json'), JSON.stringify({ ...p, images: Object.fromEntries(names.map((n) => [`i${n}`, { ...entry, file: `images/${n}.png` }])), character: { ...character, rig: { parts, drawOrder: Object.keys(parts), swapSets: {} } } }));
    decodes.mockClear();
    expect(await t.bring(dir)).toMatchObject({ ok: false, error: { message: expect.stringMatching(/too many pixels/) } });
    expect(decodes).toHaveBeenCalledTimes(count - 1);
    expect(await t.images()).toEqual([]);
  });

  it('ignores the files Finder leaves in folders, and never copies them', async () => {
    const t = await setup();
    const dir = await t.exported();
    await writeFile(join(dir, '.DS_Store'), 'x');
    await writeFile(join(dir, 'images', '._001.png'), 'x');
    expect((await t.bring(dir)).ok).toBe(true);
    expect(await t.images()).toHaveLength(4);
  });

  it('removes what it wrote when the project goes away during an import', async () => {
    const t = await setup();
    const dir = await t.exported();
    const inner = t.service as unknown as { d: { decodes: () => null }; open: Map<string, unknown> };
    let checked = 0;
    let written = 0;
    // The third image is being checked, so two are already in the project. Only the entry is dropped here: a real close
    // would also remove unused files itself, and hide a missing clean-up.
    inner.d.decodes = () => {
      if (++checked === 3) {
        written = readdirSync(join(t.root, 'Into.msproj', 'assets', 'images')).length;
        inner.open.delete(t.into.projectId);
      }
      return null;
    };
    expect(await t.bring(dir)).toMatchObject({ ok: false, error: { code: 'E_NOT_FOUND' } });
    expect(written).toBe(2);
    expect(await t.images()).toEqual([]);
  });

  it('does not write through a project whose image folder is a link', async () => {
    const t = await setup();
    const dir = await t.exported();
    const outside = join(t.root, 'outside');
    await mkdir(outside);
    await rm(join(t.root, 'Into.msproj', 'assets', 'images'), { recursive: true });
    await symlink(outside, join(t.root, 'Into.msproj', 'assets', 'images'));
    expect(await t.bring(dir)).toMatchObject({ ok: false, error: { code: 'E_IO' } });
    expect(await readdir(outside)).toEqual([]);
  });

  it('parses text on its own rules too', () => {
    expect(parseCharacterPackage('null')).toMatchObject({ ok: false, code: 'E_CORRUPT' });
    expect(parseCharacterPackage('[]')).toMatchObject({ ok: false, code: 'E_CORRUPT' });
  });
});

describe('the two channels (IPC-27, IPC-28)', () => {
  it('work only for the project’s own window, with a folder chosen for that purpose', async () => {
    const t = await setup();
    const grants = new GrantStore();
    const { createHandlers } = await import('../../src/main/ipc/handlers');
    const chosen: string[] = [];
    let pick = t.out;
    const { invoke } = createHandlers({
      grants,
      service: t.service,
      log: t.log,
      dialogs: { chooseFolder: async (_w: number, title: string) => (chosen.push(title), pick), openImages: async () => [], saveVideo: async () => null },
      settings: { snapshot: () => ({ settings: { storage: {} } }) },
    } as unknown as Parameters<typeof createHandlers>[0]);
    let clock = 0;
    const router = createRouter<number>({
      resolveSender: (windowId) => ({ windowId, role: 'editor' }),
      invokeHandlers: invoke,
      sendHandlers: {},
      confirmD3: async () => false,
      authorizeD2: makeAuthorizeD2(grants, t.service),
      log: t.log,
      now: () => (clock += 1000),
      checkResponses: true,
    });
    const choose = async (w: number, purpose: string) => value((await router.invoke(CH.dialogsChooseFolder, w, { purpose })) as Result<Grant>);
    expect(CHANNELS[CH.charactersExportPackage]).toMatchObject({ id: 'IPC-27', level: 'D2', windows: ['editor'] });
    expect(CHANNELS[CH.charactersImportPackage]).toMatchObject({ id: 'IPC-28', level: 'D2', windows: ['editor'] });

    const exportTo = (w: number, folder: Grant, over = {}) => router.invoke(CH.charactersExportPackage, w, { projectId: t.from.projectId, folder, character: t.character, images: Object.fromEntries(t.assets.map((a) => [a.id, a.sha256])), ...over });
    const denied = { ok: false, error: { code: 'E_GRANT' } };
    const forExport = await choose(1, 'characterExport');
    expect(await exportTo(1, await choose(1, 'characterImport'))).toMatchObject(denied);
    expect(await exportTo(1, grants.issue(1, t.out, 'folder', 'project'))).toMatchObject(denied);
    expect(await exportTo(1, { ...forExport, token: 'A'.repeat(22) })).toMatchObject(denied);
    expect(await exportTo(1, grants.issue(2, t.out, 'folder', 'characterExport'))).toMatchObject(denied); // another window's choice
    expect(await exportTo(1, forExport, { path: '/tmp' })).toMatchObject({ ok: false, error: { code: 'E_INVALID' } });
    expect(await readdir(t.out)).toEqual([]);
    expect(await exportTo(1, forExport)).toEqual({ ok: true, value: { folderName: 'Alex.mscharacter', images: 4 } });
    expect(await exportTo(1, forExport, { character: { ...t.character, name: 'Again' } })).toMatchObject(denied); // good for one call
    expect(await readdir(t.out)).toEqual(['Alex.mscharacter']);

    pick = join(t.out, 'Alex.mscharacter');
    const forImport = await choose(2, 'characterImport');
    const bring = (w: number, folder: Grant, projectId = t.into.projectId) => router.invoke(CH.charactersImportPackage, w, { projectId, folder });
    expect(await bring(2, await choose(2, 'characterExport'))).toMatchObject(denied);
    expect(await bring(2, grants.issue(1, pick, 'folder', 'characterImport'))).toMatchObject(denied);
    expect(await bring(2, forImport, t.from.projectId)).toMatchObject(denied);
    expect(await t.images()).toEqual([]);
    const second = await choose(2, 'characterImport');
    const [a, b] = await Promise.all([bring(2, forImport), bring(2, second)]);
    expect([a, b].filter((r) => r.ok)).toHaveLength(1);
    expect([a, b].find((r) => !r.ok)).toMatchObject({ error: { code: 'E_RATE' } });
    expect(await t.images()).toHaveLength(4);
    expect(await bring(2, forImport)).toMatchObject(denied);
    expect(chosen).toContain('Choose a character folder');
    expect(chosen).toContain('Choose where to save the character');
  });
});
