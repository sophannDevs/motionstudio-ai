// DEV-002: the fixture pack for the M8 scenario (MVP_SCOPE §4). The committed files must be what the generator
// makes, the pack must hold what §4 asks for, and the app's own checks must accept or refuse each file as planned.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { inflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { PACK_DIR, TEXT, buildFixturePack } from '../../scripts/make-fixture-pack.mjs';
import { audioHeader } from '../../src/main/assets/audioProbe';
import { probeImage } from '../../src/main/assets/probe';
import { apply, invert, rigBounds, rigMatrices } from '../../src/shared/evaluator';
import { NEW_PROJECT_DEFAULTS, newProjectDocument, validateProject, type Asset, type ProjectDocument } from '../../src/shared/schema';

type Vec = { x: number; y: number };
interface PackPart {
  id: string;
  name: string;
  size: { width: number; height: number };
  parentId?: string;
  file?: string;
  swapSetId?: string;
  pivot: Vec;
  rest: Vec & { rotation: number; scaleX: number; scaleY: number };
  rotationLimits?: { min: number; max: number };
}
interface PackVariant { id: string; name: string; file: string; expression?: 'neutral' | 'happy'; mouthShape?: 'rest' | 'AI' }
interface PackSwapSet { id: string; slot: 'expression' | 'mouth'; name: string; defaultVariantId: string; variants: PackVariant[] }
interface PackCharacter { id: string; name: string; colours: Record<string, string>; rig: { parts: PackPart[]; drawOrder: string[]; swapSets: PackSwapSet[] } }
interface Pack {
  background: { file: string; width: number; height: number };
  characters: PackCharacter[];
  audio: { file: string; sampleRate: number; channels: number; seconds: number; onsets: number[]; burstSeconds: number }[];
  unsupported: { file: string };
  text: { source: string; km: string; ko: string; files: { km: string; ko: string } };
  files: string[];
}
type Character = ProjectDocument['entities']['characters'][string];

const committed = (name: string) => readFileSync(join(PACK_DIR, name));
const pack = JSON.parse(committed('pack.json').toString('utf8')) as Pack;

/** IHDR and the inflated image data: what a PNG shows, whatever deflate produced the bytes. */
function pngContent(b: Buffer): { ihdr: Buffer; raw: Buffer } {
  let ihdr: Buffer = Buffer.alloc(0);
  const idat: Buffer[] = [];
  for (let o = 8; o < b.length; ) {
    const len = b.readUInt32BE(o);
    const type = b.toString('ascii', o + 4, o + 8);
    if (type === 'IHDR') ihdr = b.subarray(o + 8, o + 8 + len);
    if (type === 'IDAT') idat.push(b.subarray(o + 8, o + 8 + len));
    o += 12 + len;
  }
  return { ihdr, raw: inflateSync(Buffer.concat(idat)) };
}

/** The 16-bit samples of a canonical 44-byte-header WAV, its sample rate and channel count. */
function wavSamples(b: Buffer): { rate: number; channels: number; samples: Int16Array } {
  expect(b.toString('ascii', 36, 40)).toBe('data');
  const data = b.subarray(44, 44 + b.readUInt32LE(40));
  return { rate: b.readUInt32LE(24), channels: b.readUInt16LE(22), samples: new Int16Array(data.buffer.slice(data.byteOffset, data.byteOffset + data.length)) };
}

/** Same header, and every sample within 1 of the other's: allows for a last-bit difference in Math.sin between platforms. */
function sameWav(a: Buffer, b: Buffer): boolean {
  if (a.length !== b.length || !a.subarray(0, 44).equals(b.subarray(0, 44))) return false;
  const x = wavSamples(a).samples;
  const y = wavSamples(b).samples;
  return x.every((v, i) => Math.abs(v - y[i]!) <= 1);
}

/** Where each burst starts: a non-zero sample after at least 10 ms of silence (or at the start of the file). */
function burstStarts(samples: Int16Array, rate: number): number[] {
  const gap = Math.round(0.01 * rate);
  const out: number[] = [];
  let zeros = gap;
  samples.forEach((s, i) => {
    if (s === 0) zeros++;
    else {
      if (zeros >= gap) out.push(i);
      zeros = 0;
    }
  });
  return out;
}

const allFiles = (c: PackCharacter) => [...c.rig.parts.flatMap((p) => (p.file ? [p.file] : [])), ...c.rig.swapSets.flatMap((s) => s.variants.map((v) => v.file))];
const assetId = (file: string) => `a_${file.replace(/\.png$/, '')}`;

/** The character a test builds from pack.json once its files are imported. Part and set ids get the character's id as a prefix. */
function characterFromPack(c: PackCharacter): Character {
  const id = (local: string) => `${c.id}_${local}`;
  return {
    id: c.id,
    name: c.name,
    kind: 'cutout',
    speakerColor: c.colours.shirt!,
    rig: {
      parts: Object.fromEntries(
        c.rig.parts.map(({ id: pid, name, parentId, file, swapSetId, pivot, rest, rotationLimits }) => [
          id(pid),
          {
            id: id(pid),
            name,
            pivot,
            rest,
            ...(parentId ? { parentId: id(parentId) } : {}),
            ...(file ? { assetId: assetId(file) } : {}),
            ...(swapSetId ? { swapSetId: id(swapSetId) } : {}),
            ...(rotationLimits ? { rotationLimits } : {}),
          },
        ]),
      ),
      drawOrder: c.rig.drawOrder.map(id),
      swapSets: Object.fromEntries(
        c.rig.swapSets.map((s) => [
          id(s.id),
          {
            id: id(s.id),
            slot: s.slot,
            name: s.name,
            defaultVariantId: id(s.defaultVariantId),
            variants: s.variants.map((v) => ({ id: id(v.id), name: v.name, assetId: assetId(v.file), ...(v.expression ? { expression: v.expression } : {}), ...(v.mouthShape ? { mouthShape: v.mouthShape } : {}) })),
          },
        ]),
      ),
    },
  };
}

describe('fixture pack (DEV-002)', () => {
  it('the committed files are what the generator makes', () => {
    const built = buildFixturePack();
    // Dot files (a stray .DS_Store) are not part of the pack.
    expect(readdirSync(PACK_DIR).filter((n) => !n.startsWith('.')).sort()).toEqual([...built.keys()].sort());
    expect(pack.files).toEqual([...built.keys()].sort());
    for (const [name, bytes] of built) {
      if (name.endsWith('.png')) expect(pngContent(committed(name)), name).toEqual(pngContent(bytes));
      else if (name.endsWith('.wav')) expect(sameWav(committed(name), bytes), name).toBe(true);
      else expect(committed(name).equals(bytes), name).toBe(true);
    }
    // Generating and inflating the whole pack took 2.6 s alone and 5.3 s in a loaded full run (2026-12-15).
  }, 30_000);

  it('holds what MVP_SCOPE §4 asks for', () => {
    expect(pack.background).toMatchObject({ width: 1920, height: 1080 });
    expect(pack.characters.map((c) => c.name)).toEqual(['Alex', 'Mia']);
    for (const c of pack.characters) {
      expect(c.rig.parts.filter((p) => p.file).length, c.id).toBeGreaterThanOrEqual(5);
      const slot = (s: PackSwapSet['slot']) => c.rig.swapSets.find((x) => x.slot === s)?.variants ?? [];
      expect(slot('expression').map((v) => v.expression)).toEqual(['neutral', 'happy']);
      expect(slot('mouth').map((v) => v.mouthShape)).toEqual(['rest', 'AI']);
    }
    expect(pack.audio).toHaveLength(2);
    expect(pack.unsupported.file).toBe('storyboard.gif');
    // The Khmer and Korean lines are cue 1 of the approved design data, unchanged.
    const spec = readFileSync(join(__dirname, '../../../design/docs/MOCK_DATA_SPEC.md'), 'utf8');
    expect(spec).toContain(TEXT.km);
    expect(spec).toContain(TEXT.ko);
    expect(pack.text).toMatchObject({ km: TEXT.km, ko: TEXT.ko });
    expect(committed(pack.text.files.km).toString('utf8')).toBe(`${TEXT.km}\n`);
    expect(committed(pack.text.files.ko).toString('utf8')).toBe(`${TEXT.ko}\n`);
  });

  it('the app reads every image and audio file and refuses the unsupported one', () => {
    const bg = probeImage(committed(pack.background.file));
    expect(bg.ok && bg.info).toMatchObject({ mime: 'image/png', width: 1920, height: 1080 });
    for (const c of pack.characters) {
      // Every image, a variant too, has its part's size and transparency.
      for (const p of c.rig.parts) {
        const files = p.file ? [p.file] : c.rig.swapSets.find((s) => s.id === p.swapSetId)!.variants.map((v) => v.file);
        for (const file of files) {
          const r = probeImage(committed(file));
          expect(r.ok && r.info, file).toMatchObject({ mime: 'image/png', width: p.size.width, height: p.size.height, hasAlpha: true });
        }
      }
      // The variants of a set look different.
      for (const s of c.rig.swapSets) {
        const [a, b] = s.variants.map((v) => pngContent(committed(v.file)).raw);
        expect(a!.equals(b!), `${c.id} ${s.id}`).toBe(false);
      }
    }
    for (const a of pack.audio) expect(audioHeader(committed(a.file)), a.file).toEqual({ mime: 'audio/wav', ext: 'wav' });
    const gif = committed(pack.unsupported.file);
    expect(gif.toString('ascii', 0, 6)).toBe('GIF89a');
    expect(probeImage(gif).ok).toBe(false);
    expect(audioHeader(gif)).toBeNull();
  });

  it('each rig, with its files imported, is a valid cut-out character', () => {
    const doc: ProjectDocument = newProjectDocument({ ids: { project: 'p', scene: 's1', camera: 'cam' }, name: 'Fixtures', settings: NEW_PROJECT_DEFAULTS.settings, now: '2026-12-15T09:00:00.000Z', appVersion: '0.1.0' });
    for (const c of pack.characters) {
      for (const file of allFiles(c)) {
        const r = probeImage(committed(file));
        if (!r.ok) throw new Error(`${file}: ${r.reason}`);
        const asset: Asset = {
          id: assetId(file),
          kind: 'image',
          name: file,
          storage: 'copied',
          path: `assets/images/${file}`,
          sizeBytes: committed(file).length,
          sha256: 'a'.repeat(64),
          mime: 'image/png',
          image: { width: r.info.width, height: r.info.height, hasAlpha: r.info.hasAlpha },
          origin: { kind: 'import' },
          importedAt: '2026-12-15T09:00:00.000Z',
        };
        doc.entities.assets[asset.id] = asset;
      }
      doc.entities.characters[c.id] = characterFromPack(c);
    }
    const r = validateProject(doc);
    expect(r.ok ? [] : r.problems).toEqual([]);
  });

  it('each rig stands up: parts join where a body joins, in a sensible draw order', () => {
    for (const c of pack.characters) {
      const parts = Object.fromEntries(c.rig.parts.map((p) => [p.id, p]));
      const rig = characterFromPack(c).rig!;
      const m = rigMatrices(rig, undefined, 0);
      const local = (id: string) => `${c.id}_${id}`;
      // A point of one part's image, in another part's image pixels.
      const into = (from: string, to: string, x: number, y: number) => {
        const p = apply(m.get(local(from))!, x, y);
        return apply(invert(m.get(local(to))!)!, p.x, p.y);
      };
      const inside = (p: Vec, id: string, margin = 0) => p.x >= -margin && p.y >= -margin && p.x <= parts[id]!.size.width + margin && p.y <= parts[id]!.size.height + margin;
      for (const p of c.rig.parts) {
        expect(inside(p.pivot, p.id), `${c.id} ${p.id} pivot`).toBe(true);
        // Where a part joins its parent is a point on the parent's image.
        if (p.parentId) expect(inside(into(p.id, p.parentId, p.pivot.x, p.pivot.y), p.parentId), `${c.id} ${p.id} joins ${p.parentId}`).toBe(true);
      }
      const torso = parts.torso!.size;
      const at = (id: string) => into(id, 'torso', parts[id]!.pivot.x, parts[id]!.pivot.y);
      // The head sits on the neck, the top centre of the torso, and is above it.
      expect(Math.abs(at('head').x - torso.width / 2)).toBeLessThanOrEqual(1);
      expect(at('head').y).toBeLessThan(torso.height * 0.1);
      expect(into('head', 'torso', 60, 0).y).toBeLessThan(0);
      // The face and the mouth lie on the head.
      for (const id of ['face', 'mouth'])
        for (const [x, y] of [[0, 0], [parts[id]!.size.width, 0], [0, parts[id]!.size.height], [parts[id]!.size.width, parts[id]!.size.height]] as const)
          expect(inside(into(id, 'head', x, y), 'head'), `${c.id} ${id} on the head`).toBe(true);
      expect(into('mouth', 'head', 30, 20).y).toBeGreaterThan(into('face', 'head', 60, 30).y);
      // Arms join at the shoulders (top quarter), legs at the hips (bottom tenth), left before right.
      for (const id of ['arm-left', 'arm-right']) expect(at(id).y).toBeLessThan(torso.height / 4);
      for (const id of ['leg-left', 'leg-right']) expect(at(id).y).toBeGreaterThan(torso.height * 0.9);
      expect(at('arm-left').x).toBeLessThan(torso.width / 2);
      expect(at('arm-right').x).toBeGreaterThan(torso.width / 2);
      expect(at('leg-left').x).toBeLessThan(at('leg-right').x);
      // Back to front: legs behind the torso, the head in front of it, the face and the mouth on top of the head.
      const order = (id: string) => c.rig.drawOrder.indexOf(id);
      for (const id of ['leg-left', 'leg-right']) expect(order(id)).toBeLessThan(order('torso'));
      expect(order('torso')).toBeLessThan(order('head'));
      for (const id of ['face', 'mouth']) expect(order(id)).toBeGreaterThan(order('head'));
      // Standing: taller than wide, the head above the rig origin (the neck) and the legs below the torso.
      const sizes = new Map<string, PackPart['size']>();
      for (const p of c.rig.parts) {
        if (p.file) sizes.set(assetId(p.file), p.size);
        for (const v of c.rig.swapSets.find((s) => s.id === p.swapSetId)?.variants ?? []) sizes.set(assetId(v.file), p.size);
      }
      const box = rigBounds(rig, (aid) => sizes.get(aid)!, () => true);
      expect(box.height).toBeGreaterThan(box.width);
      expect(box.y).toBeLessThan(0);
      expect(box.y + box.height).toBeGreaterThan(torso.height);
    }
  });

  it('each dialogue file starts a burst at every listed onset, to the sample, and nowhere else', () => {
    for (const a of pack.audio) {
      const { rate, channels, samples } = wavSamples(committed(a.file));
      expect({ rate, channels, seconds: samples.length / rate }).toEqual({ rate: a.sampleRate, channels: a.channels, seconds: a.seconds });
      expect(burstStarts(samples, rate), a.file).toEqual(a.onsets.map((t) => Math.round(t * rate)));
      for (const at of a.onsets) {
        const i = Math.round(at * rate);
        expect(samples.subarray(i - Math.round(0.05 * rate), i).every((s) => s === 0), `${a.file} silent before ${at}s`).toBe(true);
        expect(Math.max(...samples.subarray(i, i + Math.round(0.05 * rate)).map(Math.abs)), `${a.file} sound after ${at}s`).toBeGreaterThan(8000);
      }
    }
  });
});
