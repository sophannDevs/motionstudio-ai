// ASSET-07 (DEV-242): the clearing rule on pictures whose shape is known pixel by pixel, and the command that puts the
// cleared pictures into the project.
import { describe, expect, it } from 'vitest';
import { applyPatches, enablePatches, produceWithPatches } from 'immer';
import { CLEAR_DEFAULTS, clearBackground, type ClearResult, type ClearSettings, type Pixels } from '../../src/shared/character';
import { addClearedImages, addPart, addSwapSet, assetUses, clearedLabel, createCharacter, cutParts } from '../../src/shared/commands';
import { CLEARED_ENGINE, CUT_OUT_ENGINE, NEW_PROJECT_DEFAULTS, newProjectDocument, validateProject, type Asset, type ProjectDocument } from '../../src/shared/schema';

enablePatches();

type Rgb = readonly [number, number, number];
const px = ([r, g, b]: Rgb, a = 255) => ((a << 24) | (Math.round(b) << 16) | (Math.round(g) << 8) | Math.round(r)) >>> 0;
const DEFAULTS: ClearSettings = { ...CLEAR_DEFAULTS, spots: [] };
const cleared = (r: ClearResult) => {
  if (r.kind !== 'cleared') throw new Error(r.kind);
  return r;
};

const W = 120;
const H = 160;
const WHITE: Rgb = [255, 255, 255];
const INK: Rgb = [20, 20, 24];
const SKIN: Rgb = [240, 200, 170];
const SHIRT: Rgb = [200, 40, 50];

/** The figure at a point: a head with white eyes, a white-striped shirt, thin legs and a light hand; null is background. */
function figure(x: number, y: number): Rgb | null {
  const inside = (cx: number, cy: number, rx: number, ry: number) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;
  if (inside(50, 38, 4, 4) || inside(70, 38, 4, 4)) return WHITE;
  if (inside(60, 40, 22, 24)) return SKIN;
  if (inside(60, 40, 25, 27)) return INK;
  if (x >= 36 && x < 84 && y >= 66 && y < 120) return x >= 40 && x < 80 && y >= 80 && y < 90 ? WHITE : SHIRT;
  if (inside(92, 100, 9, 6)) return SKIN;
  if ((x >= 44 && x < 52 && y >= 118 && y < 150) || (x >= 68 && x < 71 && y >= 118 && y < 150)) return INK;
  return null;
}
/** The figure on a colour, each pixel averaged from `n` × `n` points: 1 gives hard edges, 4 smooth ones. */
function draw(background: Rgb, n: number, noise = 0): { p: Pixels; whole: Uint8Array; none: Uint8Array } {
  const data = new Uint32Array(W * H);
  const whole = new Uint8Array(W * H);
  const none = new Uint8Array(W * H);
  let seed = 7;
  const shake = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff - 0.5) * 2 * noise;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const sum = [0, 0, 0];
      let hits = 0;
      for (let j = 0; j < n; j++)
        for (let i = 0; i < n; i++) {
          const c = figure(x + (i + 0.5) / n, y + (j + 0.5) / n);
          if (c) hits++;
          (c ?? background).forEach((v, k) => (sum[k]! += v));
        }
      const at = y * W + x;
      whole[at] = hits === n * n ? 1 : 0;
      none[at] = hits === 0 ? 1 : 0;
      data[at] = px(sum.map((v) => Math.max(0, Math.min(255, v / (n * n) + shake()))) as unknown as Rgb);
    }
  return { p: { width: W, height: H, data }, whole, none };
}
const BACKGROUNDS: [string, Rgb][] = [
  ['white', WHITE],
  ['green', [0, 200, 80]],
  ['grey', [128, 128, 128]],
  ['light blue', [180, 215, 250]],
];

describe('the clearing rule at the default settings (ASSET-07 AC2)', () => {
  it.each(BACKGROUNDS.flatMap(([name, c]) => [[name, 'hard edges', c, 1, 0], [name, 'smooth edges', c, 4, 0], [name, 'smooth edges and noise', c, 4, 8]] as const))('%s, %s: keeps every pixel of the shape and clears every pixel of the background', (_n, _e, c, n, noise) => {
    const { p, whole, none } = draw(c, n, noise);
    const before = p.data.slice();
    const r = cleared(clearBackground(p, DEFAULTS));
    let lost = 0;
    let left = 0;
    for (let i = 0; i < before.length; i++) {
      if (whole[i] === 1 && r.pixels.data[i] !== before[i]) lost++;
      if (none[i] === 1 && r.pixels.data[i] !== 0) left++;
    }
    expect({ lost, left }).toEqual({ lost: 0, left: 0 });
    expect(p.data).toEqual(before);
    expect(r.look).toBe(false);
  });

  it('white eyes and white stripes inside the figure stay on a white background', () => {
    const r = cleared(clearBackground(draw(WHITE, 1).p, DEFAULTS));
    for (const [x, y] of [[50, 38], [70, 38], [60, 85]] as const) expect(r.pixels.data[y * W + x]).toBe(px(WHITE));
  });

  it.each([1, 0.2, 5].flatMap((slope) => [1, 2, 3].map((trim) => [slope, trim] as const)))('keeps a light area that runs out against a dark one at the outline (slope %d, trim %d)', (slope, trim) => {
    // Skin that gets thinner along the outline until ink takes its place, at all four sides.
    const shape = (x: number, y: number) => x >= 10 && x < 90 && y >= 20 && y < 100;
    const skin = (x: number, y: number) => {
      const [u, v] = [Math.min(x - 10, 89 - x), Math.min(y - 20, 99 - y)];
      return u < v ? (Math.abs(y - 60) - 8) * slope >= u : (Math.abs(x - 50) - 8) * slope >= v;
    };
    const data = Uint32Array.from({ length: W * H }, (_, i) => px(!shape(i % W, Math.floor(i / W)) ? WHITE : skin(i % W, Math.floor(i / W)) ? SKIN : INK));
    const r = cleared(clearBackground({ width: W, height: H, data }, { ...DEFAULTS, trim }));
    const wrong = [...data.keys()].filter((i) => r.pixels.data[i] !== (shape(i % W, Math.floor(i / W)) ? data[i] : 0));
    expect(wrong.map((i) => [i % W, Math.floor(i / W)])).toEqual([]);
  });

  it('Trim edge takes the mixed pixels of a smooth edge, and only those', () => {
    const { p, whole } = draw([0, 200, 80], 4);
    const greenish = (d: Uint32Array) => d.reduce((n, v) => n + (v >>> 24 !== 0 && ((v >>> 8) & 255) > (v & 255) + 60 ? 1 : 0), 0);
    const none = cleared(clearBackground(p, { ...DEFAULTS, trim: 0 })).pixels.data;
    const one = cleared(clearBackground(p, DEFAULTS)).pixels.data;
    expect(greenish(none)).toBeGreaterThan(20);
    expect(greenish(one)).toBeLessThan(greenish(none) / 5);
    const three = cleared(clearBackground(p, { ...DEFAULTS, trim: 3 })).pixels.data;
    for (let i = 0; i < whole.length; i++) if (whole[i] === 1) expect(three[i]).toBe(p.data[i]);
  });
});

describe('settings and spots', () => {
  it('Tolerance decides how far from the background colour still goes', () => {
    const p = draw(WHITE, 1).p;
    // A soft shadow under the feet. It does not reach the picture's edge, which would then not be one plain colour.
    for (let y = 151; y < H - 2; y++) for (let x = 30; x < 90; x++) p.data[y * W + x] = px([215, 215, 215]);
    const at = 155 * W + 60;
    expect(cleared(clearBackground(p, DEFAULTS)).pixels.data[at]).not.toBe(0);
    expect(cleared(clearBackground(p, { ...DEFAULTS, tolerance: 45 })).pixels.data[at]).toBe(0);
  });

  it('a spot closed off by the figure stays until it is pointed at, and then goes with its own outline', () => {
    const { p } = draw([0, 200, 80], 4);
    // A closed ring, as between an arm and the body.
    for (let y = 0; y < 21; y++) for (let x = 0; x < 21; x++) {
      const d = Math.hypot(x - 10, y - 10);
      if (d <= 10 && d > 6) p.data[(y + 125) * W + x + 85] = px(INK);
    }
    const spot = { x: 95.5, y: 135.2 };
    const at = 135 * W + 95;
    const closed = cleared(clearBackground(p, DEFAULTS));
    expect(closed.pixels.data[at]).not.toBe(0);
    const open = cleared(clearBackground(p, { ...DEFAULTS, spots: [spot] }));
    expect(open.pixels.data[at]).toBe(0);
    expect(open.pixels.data[135 * W + 87]).toBe(px(INK));
    expect(open.share).toBeGreaterThan(closed.share);
    // A point outside the picture, or on something already cleared, changes nothing.
    expect(cleared(clearBackground(p, { ...DEFAULTS, spots: [{ x: -3, y: 900 }, { x: 1, y: 1 }] })).pixels.data).toEqual(closed.pixels.data);
  });

  it('goes around the figure when it touches the edge', () => {
    const p = draw(WHITE, 1).p;
    for (let y = 100; y < H; y++) for (let x = 40; x < 80; x++) p.data[y * W + x] = px(SHIRT);
    const r = cleared(clearBackground(p, DEFAULTS));
    expect([0, 119, 159 * W, 159 * W + 119].map((i) => r.pixels.data[i])).toEqual([0, 0, 0, 0]);
    expect(r.pixels.data[159 * W + 60]).toBe(px(SHIRT));
  });
});

describe('pictures that are left out, with the reason (AC3)', () => {
  const fill = (at: (x: number, y: number) => number, width = 96, height = 96): Pixels => ({ width, height, data: Uint32Array.from({ length: width * height }, (_, i) => at(i % width, Math.floor(i / width))) });

  it('an already clear background, with the figure standing on the lower edge too', () => {
    const p = draw(WHITE, 1).p;
    const mask = draw(WHITE, 1).none;
    for (let i = 0; i < mask.length; i++) if (mask[i] === 1) p.data[i] = 0;
    expect(clearBackground(p, DEFAULTS)).toEqual({ kind: 'alreadyClear' });
    for (let y = 80; y < H; y++) for (let x = 20; x < 100; x++) p.data[y * W + x] = px(SHIRT);
    expect(clearBackground(p, DEFAULTS)).toEqual({ kind: 'alreadyClear' });
  });

  it('a scene, a wide gradient and two halves are not one plain colour', () => {
    expect(clearBackground(fill((x, y) => px(y < 50 ? [90, 160, 240] : [60, 140, 60 + (x % 30)])), DEFAULTS)).toEqual({ kind: 'notPlain', checkerboard: false });
    expect(clearBackground(fill((_, y) => px([y * 2, y * 2, y * 2])), DEFAULTS)).toEqual({ kind: 'notPlain', checkerboard: false });
    expect(clearBackground(fill((x) => px(x < 48 ? [255, 255, 255] : [200, 200, 200])), DEFAULTS)).toEqual({ kind: 'notPlain', checkerboard: false });
  });

  it('exactly 90% of one colour along the edge is enough, less is not', () => {
    // 100 × 100: the edge is counted as 400 pixels.
    const p = (n: number) => fill((x, y) => (y === 99 && x >= 30 && x < 30 + n ? px(SHIRT) : px(WHITE)), 100, 100);
    expect(clearBackground(p(40), DEFAULTS).kind).toBe('cleared');
    expect(clearBackground(p(41), DEFAULTS).kind).toBe('notPlain');
  });

  it('names a painted checkerboard, also with noise and with a figure on it; stripes are not one', () => {
    let seed = 3;
    const shake = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) % 7) - 3;
    const board = (size: number, light: number, dark: number, noisy: boolean) =>
      fill((x, y) => {
        if (x > 30 && x < 60 && y > 20) return px(SHIRT);
        const v = ((Math.floor(x / size) + Math.floor(y / size)) % 2 === 0 ? light : dark) + (noisy ? shake() : 0);
        return px([Math.min(255, v), Math.min(255, v), Math.min(255, v)]);
      }, 160, 160);
    for (const [size, light, dark] of [[8, 255, 204], [16, 255, 204], [10, 153, 102]] as const)
      for (const noisy of [false, true]) expect(clearBackground(board(size, light, dark, noisy), DEFAULTS), `${size} ${light} ${dark} ${noisy}`).toEqual({ kind: 'notPlain', checkerboard: true });
    expect(clearBackground(fill((x) => px(Math.floor(x / 8) % 2 === 0 ? [255, 255, 255] : [204, 204, 204]), 160, 160), DEFAULTS)).toEqual({ kind: 'notPlain', checkerboard: false });
  });

  it('a picture of one colour only would leave nothing; an unusual share asks for a look', () => {
    expect(clearBackground(fill(() => px(WHITE)), DEFAULTS)).toEqual({ kind: 'nothingLeft' });
    const dot = cleared(clearBackground(fill((x, y) => (x > 40 && x < 50 && y > 40 && y < 50 ? px(INK) : px(WHITE))), DEFAULTS));
    expect(dot.look).toBe(true);
    const frame = cleared(clearBackground(fill((x, y) => (x > 0 && x < 95 && y > 0 && y < 95 ? px(INK) : px(WHITE))), DEFAULTS));
    expect(frame.look).toBe(true);
    expect(clearBackground(fill(() => px(WHITE), 1, 1), DEFAULTS)).toEqual({ kind: 'nothingLeft' });
  });
});

// ---------- the command ----------

const NOW = '2026-12-25T10:00:00.000Z';
const image = (id: string, engine?: string, size = 40): Asset => ({
  id, kind: 'image', name: `${id}.png`, storage: 'copied', path: `assets/images/${id}.png`, sizeBytes: 100, sha256: 'a'.repeat(64), mime: 'image/png', image: { width: size, height: size, hasAlpha: true },
  origin: engine ? { kind: 'generated', engine } : { kind: 'import' }, importedAt: NOW,
});
/** A project that uses `pic` in every place a picture can be used. */
function used(): ProjectDocument {
  let doc = newProjectDocument({ ids: { project: 'p1', scene: 's1', camera: 'c1' }, name: 'T', settings: NEW_PROJECT_DEFAULTS.settings, now: NOW, appVersion: '0.1.0' });
  const run = (f: (d: ProjectDocument) => void) => ([doc] = produceWithPatches(doc, f as never));
  const pic = image('pic');
  run((d) => {
    d.entities.assets.pic = pic;
    d.entities.assets.other = image('other');
    const base = { x: 0, y: 0, scaleX: 1, scaleY: 1, rotation: 0, opacity: 1, anchorX: 0.5, anchorY: 0.5 };
    d.entities.layers.back = { id: 'back', name: 'Back', kind: 'background', visible: true, locked: true, assetId: 'pic', base, anim: {}, blendMode: 'normal' };
    d.entities.layers.thing = { id: 'thing', name: 'Thing', kind: 'object', visible: true, locked: false, assetId: 'other', base, anim: {}, blendMode: 'normal' };
    d.order.visualRoot.push('back', 'thing');
    d.entities.clips.k = { id: 'k', layerId: 'thing', start: 0, duration: 48000, assetId: 'pic' };
  });
  run(createCharacter({ id: 'alex', name: 'Alex', kind: 'cutout', asset: pic, speakerColor: '#9DB8FF', rootPartId: 'body' }) as never);
  run(addPart('alex', { id: 'arm', name: 'Arm', asset: pic, parentId: 'body' }) as never);
  run(addSwapSet('alex', { set: { id: 'faces', slot: 'expression', name: 'Faces' }, variants: [{ id: 'v1', name: 'Happy', assetId: 'pic', expression: 'happy' }, { id: 'v2', name: 'Sad', assetId: 'other', expression: 'sad' }], part: { id: 'face', name: 'Face', parentId: 'body' } }, { pic, other: image('other') }) as never);
  return doc;
}

describe('putting cleared pictures into the project', () => {
  it('uses the cleared picture everywhere the original was, and one undo brings every use back (AC4)', () => {
    const doc = used();
    const uses = assetUses(doc, 'pic');
    expect(uses).toEqual(['Back', 'Thing', 'Alex', 'Alex · Body', 'Alex · Arm', 'Alex · Faces']);
    const [next, , inverse] = produceWithPatches(doc, addClearedImages([{ originalId: 'pic', asset: image('clear', CLEARED_ENGINE) }], true) as never) as [ProjectDocument, unknown, never];
    expect(assetUses(next, 'pic')).toEqual([]);
    expect(assetUses(next, 'clear')).toEqual(uses);
    expect(next.entities.assets.pic).toEqual(doc.entities.assets.pic);
    expect([validateProject(doc).ok, validateProject(next).ok]).toEqual([true, true]);
    expect(applyPatches(next, inverse)).toEqual(doc);
  });

  it('leaves the uses alone when asked to, and when the size is another one', () => {
    const doc = used();
    const run = (asset: Asset, replace: boolean) => (produceWithPatches(doc, addClearedImages([{ originalId: 'pic', asset }], replace) as never) as unknown as [ProjectDocument])[0];
    for (const next of [run(image('clear', CLEARED_ENGINE), false), run(image('clear', CLEARED_ENGINE, 20), true)]) {
      expect(assetUses(next, 'clear')).toEqual([]);
      expect(assetUses(next, 'pic')).toEqual(assetUses(doc, 'pic'));
      expect(next.entities.assets.clear).toBeTruthy();
    }
  });

  it('the cut-out tool never deletes a cleared picture, though it deletes its own (AC5)', () => {
    for (const [engine, kept] of [[CLEARED_ENGINE, true], [CUT_OUT_ENGINE, false]] as const) {
      const [doc] = produceWithPatches(used(), addClearedImages([{ originalId: 'pic', asset: image('clear', engine) }], true) as never) as unknown as [ProjectDocument];
      const arm = [{ id: 'arm', asset: image('new-arm', CUT_OUT_ENGINE) }];
      const [alone] = produceWithPatches(doc, ((d: ProjectDocument) => {
        // The arm is the last place that shows it.
        delete d.entities.layers.back!.assetId;
        delete d.entities.clips.k!.assetId;
        d.entities.characters.alex!.imageAssetId = 'other';
        d.entities.characters.alex!.rig!.parts.body!.assetId = 'other';
        d.entities.characters.alex!.rig!.swapSets.faces!.variants[0]!.assetId = 'other';
      }) as never) as unknown as [ProjectDocument];
      expect(assetUses(alone, 'clear')).toEqual(['Alex · Arm']);
      const [after] = produceWithPatches(alone, cutParts('alex', arm) as never) as unknown as [ProjectDocument];
      expect(after.entities.characters.alex!.rig!.parts.arm!.assetId).toBe('new-arm');
      expect(after.entities.assets.clear !== undefined, engine).toBe(kept);
    }
  });

  it('names it after the original', () => {
    expect(clearedLabel('alex-walk.png')).toBe('alex-walk (clear)');
    expect(clearedLabel('v1.2 walk.JPEG')).toBe('v1.2 walk (clear)');
    expect(clearedLabel('.png')).toBe('Image (clear)');
    expect([...clearedLabel(`${'👍'.repeat(60)}.webp`)]).toHaveLength(50);
    expect(clearedLabel('ដើរ.png')).toBe('ដើរ (clear)');
  });
});
