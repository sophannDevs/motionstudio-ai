// DEV-210 in the built app (CHAR-10, CHAR-11; P14_SLICE1_PLAN). First, how Chromium treats a photo's rotation tag and
// an embedded colour profile, because the cut-out tool reads and writes pixels through a canvas. Then saving an image
// the window made, against Electron's own decoder; and selecting, by visible pixels, parts whose image boxes overlap.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { launch, removeDir, stubDialogs, tempDir, type Launched } from './helpers';
import { pngFrom, swappedRedGreenIcc, withOrientation } from '../test/support/images';
import { parseProjectText, type Asset, type MsApi, type ProjectDocument } from '../src/shared/schema';
import { projectDuration } from '../src/shared/time';

const root = tempDir('ms-e2e-cut-');
const userData = path.join(root, 'user');
const projectsDir = path.join(root, 'projects');
const mediaDir = path.join(root, 'media');
const projectFile = path.join(projectsDir, 'Cut film.msproj', 'project.json');
const MOD = process.platform === 'darwin' ? 'Meta' : 'Control';
let L: Launched | undefined;

const readDoc = (): ProjectDocument => {
  const r = parseProjectText(readFileSync(projectFile, 'utf8'));
  if (!r.ok) throw new Error(`project.json is not valid: ${r.reason}`);
  return r.document as ProjectDocument;
};
const byName = (doc: ProjectDocument, name: string): Asset => Object.values(doc.entities.assets).find((a) => a.name === name)!;

/** The media session of the open project, read from an image the Library shows. */
async function session(): Promise<string> {
  const { page } = L!;
  await page.goto(page.url().replace(/#.*$/, '#/library'));
  const src = await page.locator('img[src^="ms-media:"]').first().getAttribute('src');
  return new URL(src!).host;
}

/** What the page decodes an asset to: its size, and the colours at points given as fractions of that size. */
async function decoded(ses: string, assetId: string, points: [number, number][]) {
  return L!.page.evaluate(
    async ({ url, points }) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.src = url;
      await img.decode();
      const c = document.createElement('canvas');
      c.width = img.naturalWidth;
      c.height = img.naturalHeight;
      const g = c.getContext('2d', { willReadFrequently: true })!;
      g.drawImage(img, 0, 0);
      const before = g.getImageData(0, 0, c.width, c.height).data;
      // Canvas to PNG and back: what a saved part would hold.
      const blob = await new Promise<Blob>((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('no blob'))), 'image/png'));
      const again = await createImageBitmap(blob);
      g.clearRect(0, 0, c.width, c.height);
      g.drawImage(again, 0, 0);
      const after = g.getImageData(0, 0, c.width, c.height).data;
      let worstOpaque = 0;
      let worstSoft = 0;
      for (let i = 0; i < before.length; i += 4) {
        const d = Math.max(...[0, 1, 2, 3].map((k) => Math.abs(before[i + k]! - after[i + k]!)));
        if (before[i + 3] === 255) worstOpaque = Math.max(worstOpaque, d);
        else worstSoft = Math.max(worstSoft, d);
      }
      return {
        width: c.width,
        height: c.height,
        at: points.map(([fx, fy]) => {
          const i = (Math.floor(fy * c.height) * c.width + Math.floor(fx * c.width)) * 4;
          return [...before.slice(i, i + 4)];
        }),
        worstOpaque,
        worstSoft,
      };
    },
    { url: `ms-media://${ses}/asset/${assetId}`, points },
  );
}

/** Colours in a screenshot of the editor's canvas, at stage positions. */
async function stageColours(points: [number, number][]): Promise<number[][]> {
  const { page } = L!;
  const shot = await page.getByTestId('stage-canvas').screenshot();
  return page.evaluate(
    async ({ b64, points }) => {
      const bytes = Uint8Array.from(atob(b64), (ch) => ch.charCodeAt(0));
      const bmp = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
      const c = document.createElement('canvas');
      c.width = bmp.width;
      c.height = bmp.height;
      const g = c.getContext('2d')!;
      g.drawImage(bmp, 0, 0);
      return points.map(([x, y]) => [...g.getImageData(Math.round((x / 1920) * bmp.width), Math.round((y / 1080) * bmp.height), 1, 1).data.slice(0, 3)]);
    },
    { b64: shot.toString('base64'), points },
  );
}
const hue = ([r, g, b]: readonly number[]) => (r! > 150 && g! < 110 && b! < 110 ? 'red' : g! > 150 && r! < 130 && b! < 130 ? 'green' : b! > 150 && r! < 110 && g! < 110 ? 'blue' : `${r},${g},${b}`);

beforeAll(async () => {
  for (const d of [userData, projectsDir, mediaDir]) mkdirSync(d, { recursive: true });
  L = await launch({ userData });
  const { page, app } = L;
  // Stored 80 × 40, left half red and right half blue. The tag says: turn a quarter clockwise to show it.
  const jpeg = Buffer.from(
    await page.evaluate(async () => {
      const c = document.createElement('canvas');
      c.width = 80;
      c.height = 40;
      const g = c.getContext('2d')!;
      g.fillStyle = '#ff0000';
      g.fillRect(0, 0, 40, 40);
      g.fillStyle = '#0000ff';
      g.fillRect(40, 0, 40, 40);
      const b = await new Promise<Blob | null>((ok) => c.toBlob(ok, 'image/jpeg', 1));
      return [...new Uint8Array(await b!.arrayBuffer())];
    }),
  );
  const files: Record<string, Buffer> = {
    'turned.jpg': withOrientation(jpeg, 6),
    'profile.png': pngFrom(40, 40, () => [255, 0, 0, 255], swappedRedGreenIcc()),
    // Every alpha level, over a changing colour: what survives a canvas round trip.
    'soft.png': pngFrom(64, 64, (x, y) => [x * 4, y * 4, 128, x < 16 ? 255 : (y * 64 + x) % 256]),
  };
  for (const [n, b] of Object.entries(files)) writeFileSync(path.join(mediaDir, n), b);
  await stubDialogs(app, { folder: projectsDir, files: Object.keys(files).map((n) => path.join(mediaDir, n)) });
  await page.getByRole('button', { name: 'New Project', exact: true }).click();
  await page.getByRole('textbox', { name: /Project name/ }).fill('Cut film');
  await page.getByRole('button', { name: 'Browse', exact: true }).click();
  await page.getByText('projects', { exact: true }).waitFor();
  await page.getByRole('button', { name: 'Create project' }).click();
  await page.getByRole('heading', { level: 1, name: 'Editor' }).waitFor();
  await page.getByRole('button', { name: 'Import', exact: true }).click();
  await page.getByText(`Imported ${Object.keys(files).length} images`).waitFor();
  await page.keyboard.press(`${MOD}+s`);
  await page.locator('[data-save-state="saved"]').waitFor();
});
afterAll(async () => {
  await L?.exit();
  removeDir(root);
});

describe('image rotation and colour (DEV-210, checked first)', () => {
  it('decodes a rotated photo upright and applies a colour profile', async () => {
    const doc = readDoc();
    const ses = await session();
    const turned = byName(doc, 'turned.jpg');
    const t = await decoded(ses, turned.id, [[0.5, 0.2], [0.5, 0.8]]);
    const p = await decoded(ses, byName(doc, 'profile.png').id, [[0.5, 0.5]]);
    const s = await decoded(ses, byName(doc, 'soft.png').id, []);
    // The decoded size is the upright one; asset.image is not, so the cut-out tool must never use it for a photo.
    expect({ width: t.width, height: t.height }).toEqual({ width: 40, height: 80 });
    expect(t.at.map(hue)).toEqual(['red', 'blue']);
    expect(hue(p.at[0]!)).toBe('green');
    // Canvas to PNG and back changes nothing, soft edges included.
    expect([t, p, s].flatMap((x) => [x.worstOpaque, x.worstSoft])).toEqual([0, 0, 0, 0, 0, 0]);
  });
});

/** Two parts cut from one 200 × 400 drawing. The arm is in front; its image is clear except for the arm itself. */
const BODY = { x: 20, y: 50, w: 100, h: 330 };
const ARM = { x: 140, y: 60, w: 40, h: 140 };
const only = (r: typeof BODY, rgb: [number, number, number]) => pngFrom(200, 400, (x, y) => (x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h ? [...rgb, 255] : [0, 0, 0, 0]));
const saved: { asset: Asset; bytes: Buffer }[] = [];

describe('saving an image the window made (IPC-26)', () => {
  const save = (projectId: string, label: string, bytes: Buffer) =>
    L!.page.evaluate((req) => (window as unknown as { msApi: MsApi }).msApi.assets.saveImage(req), { projectId, label, png: bytes.toString('base64') });
  const imagesDir = path.join(path.dirname(projectFile), 'assets', 'images');

  it('writes a good PNG; the real decoder refuses damaged ones, and they leave no file', async () => {
    const { id } = readDoc().project;
    const before = readdirSync(imagesDir).length;
    const good = only(ARM, [255, 0, 0]);
    // The header and the end are intact, so only decoding can tell: broken pixel data, and no pixel data at all.
    const idat = good.indexOf('IDAT');
    const broken = Buffer.from(good);
    broken.fill(0xaa, idat + 6, idat + 30);
    const none = Buffer.concat([good.subarray(0, idat - 4), good.subarray(-12)]);
    for (const [what, bytes] of Object.entries({ broken, none }))
      expect(await save(id, what, bytes), what).toMatchObject({ ok: false, error: { code: 'E_INVALID', message: 'The image data is damaged.' } });
    expect(readdirSync(imagesDir)).toHaveLength(before);
    for (const [label, bytes] of [['Body', only(BODY, [0, 0, 255])], ['Arm', good]] as const) {
      const r = await save(id, label, bytes);
      if (!r.ok) throw new Error(r.error.message);
      expect(readFileSync(path.join(path.dirname(projectFile), r.value.asset.path)).equals(bytes)).toBe(true);
      saved.push({ asset: r.value.asset, bytes });
    }
    expect(saved.map((s) => s.asset.name)).toEqual(['Body.png', 'Arm.png']);
  });

  it('an image that was never added to the project is cleaned up when it closes', async () => {
    await L!.app.close();
    for (const s of saved) expect(existsSync(path.join(path.dirname(projectFile), s.asset.path))).toBe(false);
  });
});

/** The box around a polygon's corners on the screen. (Its boundingBox() would include the drawn line's width.) */
const cornersOf = (selector: string) =>
  L!.page.locator(selector).evaluate((el) => {
    const pts = [...(el as SVGPolygonElement).points].map((p) => p.matrixTransform((el as SVGPolygonElement).getScreenCTM()!));
    const x = Math.min(...pts.map((p) => p.x));
    const y = Math.min(...pts.map((p) => p.y));
    return { x, y, width: Math.max(...pts.map((p) => p.x)) - x, height: Math.max(...pts.map((p) => p.y)) - y };
  });

describe('parts that share one drawing (CHAR-11)', () => {
  beforeAll(async () => {
    const doc = readDoc();
    for (const { asset, bytes } of saved) {
      writeFileSync(path.join(path.dirname(projectFile), asset.path), bytes);
      doc.entities.assets[asset.id] = asset;
    }
    const [body, arm] = saved.map((s) => s.asset) as [Asset, Asset];
    const at = (x: number, y: number) => ({ pivot: { x, y }, rest: { x, y, rotation: 0, scaleX: 1, scaleY: 1 } });
    doc.entities.characters.kim = {
      id: 'kim',
      name: 'Kim',
      kind: 'cutout',
      speakerColor: '#9DB8FF',
      imageAssetId: body.id,
      rig: { parts: { body: { id: 'body', name: 'Body', assetId: body.id, ...at(100, 200) }, arm: { id: 'arm', name: 'Arm', parentId: 'body', assetId: arm.id, ...at(160, 70) } }, drawOrder: ['body', 'arm'], swapSets: {} },
    };
    const layer = (id: string, l: Partial<ProjectDocument['entities']['layers'][string]> & { kind: 'object' | 'character' }, x: number, k: number) => {
      doc.entities.layers[id] = { id, name: id, visible: true, locked: false, base: { x, y: 540, scaleX: k, scaleY: k }, anim: {}, blendMode: 'normal', ...l };
      doc.order.visualRoot.splice(1, 0, id);
      doc.entities.clips[`C_${id}`] = { id: `C_${id}`, layerId: id, start: 0, duration: projectDuration(doc) };
    };
    layer('Turned', { kind: 'object', assetId: byName(doc, 'turned.jpg').id }, 400, 8);
    layer('Profile', { kind: 'object', assetId: byName(doc, 'profile.png').id }, 1500, 8);
    layer('Kim', { kind: 'character', characterId: 'kim' }, 960, 2);
    writeFileSync(projectFile, JSON.stringify(doc, null, 2));
    readDoc(); // still valid
    L = await launch({ userData });
    await L.page.getByRole('button', { name: 'Open Cut film' }).click();
    await L.page.getByRole('heading', { level: 1, name: 'Editor' }).waitFor();
  });

  it('the stage applies the rotation tag and the colour profile too', async () => {
    // The photo's shape is wrong here (KI-42): import records its size before the turn. Only its colours are checked.
    await expect.poll(async () => (await stageColours([[400, 460], [400, 620], [1500, 540]])).map(hue), { timeout: 15_000 }).toEqual(['red', 'blue', 'green']);
  });

  it('a click in the editor picks the front-most part with a visible pixel there, and the outline fits it (AC5)', async () => {
    const { page } = L!;
    const box = (await page.getByTestId('stage-overlay').boundingBox())!;
    const k = box.width / 1920;
    /** A point of the drawing, on the screen: Kim is at the stage centre, twice the size. */
    const on = (x: number, y: number) => [box.x + (960 + (x - 100) * 2) * k, box.y + (540 + (y - 200) * 2) * k] as const;
    const part = page.getByRole('complementary', { name: 'Inspector' }).getByRole('combobox', { name: 'Part' });
    const chosen = () => part.evaluate((s: HTMLSelectElement) => s.selectedOptions[0]?.textContent ?? '');
    await page.mouse.click(...on(60, 100)); // selects the character
    await part.waitFor();
    // The masks load just after the character is selected, so the first pick may still use the boxes.
    await expect.poll(async () => { await page.mouse.click(...on(60, 100)); return chosen(); }).toContain('Body');
    await page.mouse.click(...on(160, 100));
    await expect.poll(chosen).toContain('Arm');
    const outline = await cornersOf('[data-part-overlay="arm"] polygon');
    const [x, y] = on(ARM.x, ARM.y);
    for (const [got, want] of [[outline.x, x], [outline.y, y], [outline.width, ARM.w * 2 * k], [outline.height, ARM.h * 2 * k]] as const) expect(Math.abs(got - want)).toBeLessThan(1);
  });

  it('a click in Rigging does the same; dragging a pivot leaves the picture still, as one undo step (AC1, AC5)', async () => {
    const { page } = L!;
    await page.goto(page.url().replace(/#.*$/, '#/characters/kim/rigging'));
    const heading = page.getByRole('region', { name: 'Part settings' }).getByRole('heading');
    const arm = page.locator('img[data-part="arm"]');
    const box = (await arm.boundingBox())!;
    const k = box.width / 200;
    const on = (x: number, y: number) => [box.x + x * k, box.y + y * k] as const;
    await expect.poll(async () => { await page.mouse.click(...on(60, 100)); return heading.innerText(); }).toContain('Body');
    await page.mouse.click(...on(160, 100));
    await expect.poll(() => heading.innerText()).toContain('Arm');
    await page.mouse.click(...on(130, 390)); // nothing is visible there: the choice stays
    expect(await heading.innerText()).toContain('Arm');
    const outline = await cornersOf('[data-part-outline="arm"]');
    for (const [got, want] of [[outline.x, on(ARM.x, 0)[0]], [outline.y, on(0, ARM.y)[1]], [outline.width, ARM.w * k], [outline.height, ARM.h * k]] as const) expect(Math.abs(got - want)).toBeLessThan(1);

    const fields = async () => Promise.all([0, 1].flatMap((i) => ['X', 'Y'].map((n) => page.getByRole('spinbutton', { name: n, exact: true }).nth(i).inputValue().then(Number))));
    expect(await fields()).toEqual([160, 70, 160, 70]); // pivot, then rest
    const dot = (await page.getByRole('button', { name: /^Pivot of Arm/ }).boundingBox())!;
    const from = [dot.x + dot.width / 2, dot.y + dot.height / 2] as const;
    await page.mouse.move(...from);
    await page.mouse.down();
    await page.mouse.move(from[0] - 10 * k, from[1] + 60 * k, { steps: 4 });
    await page.mouse.up();
    await expect.poll(fields, { timeout: 5_000 }).not.toEqual([160, 70, 160, 70]);
    const [px, py, rx, ry] = (await fields()) as [number, number, number, number];
    expect(Math.abs(px - 150) + Math.abs(py - 130)).toBeLessThanOrEqual(4);
    expect([rx, ry]).toEqual([px, py]);
    expect(await arm.boundingBox()).toEqual(box);
    await page.keyboard.press(`${MOD}+z`);
    await expect.poll(fields).toEqual([160, 70, 160, 70]);
  });
});
