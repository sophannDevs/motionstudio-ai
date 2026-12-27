// DEV-214 in the built app: the whole Phase 14 slice on the sample Alex flattened to one picture. A script cuts it
// along Alex's known part shapes, paints the gaps, places the joints, makes a mouth set, adds Wave and Talk, saves and
// reopens, moves the character to a second project as a package, and exports an MP4 there. Preview and video are
// compared with the saved part images (CHAR-12 AC6). Set MS_PROOF_SHOTS to a folder to keep screenshots and the MP4.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { APP_DIR, devTools, launch, removeDir, stubDialogs, tempDir, type Launched } from './helpers';
import { decodeFrameN, decodeImage, probe } from './support/media';
import { stubSave } from './support/ui';
import { apply, evaluate, invert, multiply, type DisplayItem } from '../src/shared/evaluator';
import { TIMEBASE, parseProjectText, type ProjectDocument } from '../src/shared/schema';
import { SAMPLE_CAST } from '../src/shared/schema/sampleCast';

const TOOLS = await devTools();
const root = tempDir('ms-e2e-proof-');
const userData = path.join(root, 'user');
const projectsDir = path.join(root, 'projects');
const outDir = path.join(root, 'out');
const drawingFile = path.join(root, 'alex.png');
const packageDir = path.join(outDir, 'alex.mscharacter');
const mp4 = path.join(root, 'proof.mp4');
const SHOTS = process.env.MS_PROOF_SHOTS;
const MOD = process.platform === 'darwin' ? 'Meta' : 'Control';
const FRAME = TIMEBASE / 30;
const W = 1920;
const H = 1080;
let L: Launched;

// ---- the sample Alex as one picture ----
const alex = SAMPLE_CAST[0]!;
/** Where each part's image sits at rest, from the top-left of the torso's image. */
const places = new Map<string, { x: number; y: number }>();
for (const p of alex.parts) {
  const parent = p.parentId ? places.get(p.parentId)! : { x: 0, y: 0 };
  places.set(p.id, p.parentId ? { x: parent.x + p.rest.x - p.pivot.x, y: parent.y + p.rest.y - p.pivot.y } : { x: 0, y: 0 });
}
/** The torso's image on the picture, leaving a clear margin round the whole figure. */
const TORSO = { x: 40, y: 140 };
const PICTURE = { width: 240, height: 580 };
/** The default face and mouth, and each limb, back to front. */
const LAYERS = alex.drawOrder.map((id) => {
  const p = alex.parts.find((x) => x.id === id)!;
  const set = alex.swapSets.find((s) => s.id === p.swapSetId);
  const at = places.get(id)!;
  return { id, file: p.file ?? set!.variants.find((v) => v.id === set!.defaultVariantId)!.file, x: TORSO.x + at.x, y: TORSO.y + at.y };
});

type Rows = [y: number, left: number, right: number][];
interface Flat { png: string; box: { x: number; y: number; width: number; height: number }; rows: Record<string, Rows> }
/** Draws the layers in the window, and records for each group of layers which rows of the picture it is in front of. */
const flatten = () =>
  L.page.evaluate(
    async ({ layers, size, groups }) => {
      const owner: string[] = new Array(size.width * size.height).fill('');
      const all = new OffscreenCanvas(size.width, size.height);
      const g = all.getContext('2d')!;
      for (const l of layers) {
        const bmp = await createImageBitmap(new Blob([Uint8Array.from(atob(l.data), (c) => c.charCodeAt(0))], { type: 'image/png' }));
        g.drawImage(bmp, l.x, l.y);
        const one = new OffscreenCanvas(size.width, size.height);
        const o = one.getContext('2d')!;
        o.drawImage(bmp, l.x, l.y);
        const d = o.getImageData(0, 0, size.width, size.height).data;
        for (let i = 0; i < owner.length; i++) if (d[i * 4 + 3]! > 0) owner[i] = l.id;
      }
      const rows: Record<string, [number, number, number][]> = {};
      let x0 = size.width;
      let y0 = size.height;
      let x1 = 0;
      let y1 = 0;
      for (let y = 0; y < size.height; y++) {
        const span: Record<string, [number, number]> = {};
        for (let x = 0; x < size.width; x++) {
          const id = owner[y * size.width + x]!;
          if (!id) continue;
          x0 = Math.min(x0, x);
          x1 = Math.max(x1, x);
          y0 = Math.min(y0, y);
          y1 = Math.max(y1, y);
          for (const [name, ids] of Object.entries(groups)) {
            if (!ids.includes(id)) continue;
            const s = (span[name] ??= [x, x]);
            s[1] = x;
          }
        }
        for (const [name, [a, b]] of Object.entries(span)) (rows[name] ??= []).push([y, a, b]);
      }
      const bytes = new Uint8Array(await (await all.convertToBlob({ type: 'image/png' })).arrayBuffer());
      return { png: btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join('')), box: { x: x0, y: y0, width: x1 - x0 + 1, height: y1 - y0 + 1 }, rows };
    },
    {
      layers: LAYERS.map((l) => ({ ...l, data: readFileSync(path.join(APP_DIR, 'samples/cast', l.file)).toString('base64') })),
      size: PICTURE,
      groups: { 'Right arm': ['arm-right'], Head: ['head', 'face', 'mouth'], Mouth: ['mouth'], 'Left leg': ['leg-left'], 'Right leg': ['leg-right'] } as Record<string, string[]>,
    },
  ) as Promise<Flat>;

let flat: Flat;
let drawingHash = '';
/** The colour of the picture at a point of the torso's image, so that paint matches what is there. */
const colourAt = (x: number, y: number) =>
  L.page.evaluate(
    async ([data, px, py]) => {
      const g = new OffscreenCanvas(1, 1).getContext('2d')!;
      g.drawImage(await createImageBitmap(new Blob([Uint8Array.from(atob(data as string), (c) => c.charCodeAt(0))], { type: 'image/png' })), -(px as number), -(py as number));
      return Array.from(g.getImageData(0, 0, 1, 1).data.slice(0, 3)) as [number, number, number];
    },
    [flat.png, TORSO.x + x, TORSO.y + y] as const,
  );
const hex = (rgb: readonly number[]) => `#${rgb.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
/** The torso's colour, and the skin below the mouth. */
let cloth: [number, number, number];
let skin: [number, number, number];

// ---- the Cut out tab ----
const button = (name: string | RegExp) => L.page.getByRole('button', { name, ...(typeof name === 'string' ? { exact: true } : {}) });
const shot = async (name: string) => {
  if (SHOTS) await L.page.screenshot({ path: path.join(SHOTS, `${name}.png`) });
};
async function save() {
  await L.page.keyboard.press(`${MOD}+s`);
  await L.page.locator('[data-save-state="saved"]').waitFor();
}
/** A point of the torso's image, as a point of the framed drawing. */
const inFrame = (x: number, y: number): [number, number] => [TORSO.x + x - flat.box.x, TORSO.y + y - flat.box.y];
/** A point of the picture, as a point of the framed drawing. */
const box = (x: number, y: number): [number, number] => [x - flat.box.x, y - flat.box.y];
async function onStage(points: [number, number][]): Promise<[number, number][]> {
  const b = (await L.page.getByTestId('cut-stage').boundingBox())!;
  const k = b.width / flat.box.width;
  return points.map(([x, y]) => [b.x + x * k, b.y + y * k]);
}
async function drag(points: [number, number][]) {
  const at = await onStage(points);
  await L.page.mouse.move(...at[0]!);
  await L.page.mouse.down();
  for (const p of at.slice(1)) await L.page.mouse.move(...p, { steps: at.length > 50 ? 1 : 3 });
  await L.page.mouse.up();
}
/** The outline of exactly a group's pixels, stepping row by row, as points of the framed drawing. */
function outline(rows: Rows): [number, number][] {
  const left = rows.flatMap(([y, a]) => [box(a, y), box(a, y + 1)]);
  const right = rows.flatMap(([y, , b]) => [box(b + 1, y), box(b + 1, y + 1)]).reverse();
  return [...left, ...right, left[0]!];
}
const pickPart = (name: string) => L.page.getByRole('list', { name: 'Parts' }).getByRole('button', { name: new RegExp(`^${name}( No joint)?$`) }).click();
async function cut(from: string, name: string, points: [number, number][]) {
  await pickPart(from);
  await button('Lasso').click();
  await drag(points);
  const field = L.page.getByRole('combobox', { name: 'Part name' });
  await expect.poll(() => field.getAttribute('placeholder')).toMatch(/^Part /);
  await field.fill(name);
  await field.press('Enter');
}
async function paint(part: string, hex: string, size: number, strokes: [number, number][][]) {
  await pickPart(part);
  await button('Paint').click();
  await L.page.getByRole('slider', { name: 'Size' }).fill(String(size));
  await L.page.getByLabel('Paint colour').fill(hex);
  for (const s of strokes) await drag(s);
}

// ---- the project ----
const readDoc = (project: string): ProjectDocument => {
  const r = parseProjectText(readFileSync(path.join(projectsDir, `${project}.msproj`, 'project.json'), 'utf8'));
  if (!r.ok) throw new Error(`project.json is not valid: ${r.reason}`);
  return r.document as ProjectDocument;
};
const character = (d: ProjectDocument) => Object.values(d.entities.characters)[0]!;
const partOf = (d: ProjectDocument, name: string) => Object.values(character(d).rig!.parts).find((p) => p.name === name)!;
const assetFile = (project: string, d: ProjectDocument, id: string) => path.join(projectsDir, `${project}.msproj`, d.entities.assets[id]!.path);
const layer = (d: ProjectDocument) => Object.values(d.entities.layers).find((l) => l.kind === 'character')!;
/** The layer's keys without IDs, by part name, so that two projects can be compared. */
function keysByName(d: ProjectDocument): string {
  const c = character(d);
  const names = (id: string) => c.rig!.parts[id]?.name ?? c.rig!.swapSets[id]?.name ?? id;
  const variants = new Map(Object.values(c.rig!.swapSets).flatMap((s) => s.variants.map((v) => [v.id, v.name] as const)));
  const tracks = Object.entries(layer(d).anim).map(([prop, track]) => {
    const [kind, id, ...rest] = prop.split('.');
    const keys = track.keys.map((k) => [k.t, typeof k.value === 'string' ? (variants.get(k.value) ?? k.value) : k.value]);
    return [[kind, names(id!), ...rest].join('.'), keys] as const;
  });
  return JSON.stringify(tracks.sort(([a], [b]) => a.localeCompare(b)));
}
/** What a character shows, apart from IDs: its parts back to front with their images' checksums. */
function look(d: ProjectDocument) {
  const c = character(d);
  const sha = (id: string | undefined) => (id === undefined ? undefined : d.entities.assets[id]!.sha256);
  return c.rig!.drawOrder.map((id) => {
    const p = c.rig!.parts[id]!;
    const set = p.swapSetId ? c.rig!.swapSets[p.swapSetId]! : undefined;
    return { name: p.name, parent: p.parentId && c.rig!.parts[p.parentId]!.name, pivot: p.pivot, rest: p.rest, image: sha(p.assetId), set: set?.variants.map((v) => [v.name, v.mouthShape, sha(v.assetId)]) };
  });
}
async function newProject(name: string, files: string[]) {
  const { page, app } = L;
  await stubDialogs(app, { folder: projectsDir, files });
  await button('New Project').click();
  await page.getByRole('textbox', { name: /Project name/ }).fill(name);
  await button('Browse').click();
  await page.getByText('projects', { exact: true }).waitFor();
  await button('Create project').click();
  await page.getByRole('heading', { level: 1, name: 'Editor' }).waitFor();
}
const goTo = (hash: string) => L.page.goto(L.page.url().replace(/#.*$/, hash));
async function addGestures() {
  const { page } = L;
  await page.getByRole('treeitem', { name: /alex/ }).first().click();
  const gestures = page.getByRole('region', { name: 'Gestures' });
  await gestures.getByRole('combobox', { name: 'Arm', exact: true }).selectOption({ label: 'Right arm' });
  await gestures.getByRole('button', { name: 'Add at playhead' }).click();
  await page.getByText('Wave added to alex').waitFor();
  await gestures.getByRole('button', { name: 'Talk' }).click();
  await gestures.getByRole('button', { name: 'Add at playhead' }).click();
  await page.getByText('Talk added to alex').waitFor();
}
/** The memory of all the app's processes, in MB. */
const memory = () => L.app.evaluate(({ app }) => Math.round(app.getAppMetrics().reduce((n, m) => n + m.memory.workingSetSize, 0) / 1024));

beforeAll(async () => {
  for (const d of [userData, projectsDir, outDir, ...(SHOTS ? [SHOTS] : [])]) mkdirSync(d, { recursive: true });
  L = await launch({ userData });
  L.page.setDefaultTimeout(8_000);
  flat = await flatten();
  const bytes = Buffer.from(flat.png, 'base64');
  writeFileSync(drawingFile, bytes);
  drawingHash = createHash('sha256').update(bytes).digest('hex');
}, 90_000);
afterAll(async () => {
  await L?.exit();
  removeDir(root);
});

describe('the flattened Alex becomes a character again', () => {
  it('is framed, cut along the known shapes, painted and jointed, and looks as before at rest', { timeout: 180_000 }, async () => {
    const { page } = L;
    await newProject('Proof', [drawingFile]);
    await button('Import').click();
    await page.getByText('Imported 1 image').waitFor();
    await goTo('#/characters');
    await button('New').click();
    const dialog = page.getByRole('dialog', { name: 'New character' });
    await dialog.getByRole('button', { name: 'alex.png' }).click();
    await dialog.getByRole('button', { name: 'Create character' }).click();
    await page.getByRole('heading', { level: 1, name: 'alex' }).waitFor();
    await page.getByRole('tab', { name: 'Cut out', exact: true }).click();
    await page.getByRole('heading', { name: 'Frame', exact: true }).waitFor();
    const value = (n: string) => page.getByRole('spinbutton', { name: n, exact: true }).inputValue().then(Number);
    expect({ x: await value('X'), y: await value('Y'), width: await value('W'), height: await value('H') }).toEqual(flat.box);
    await button('Next: Cut').click();

    // The left arm is behind the torso: only a sliver of it shows, so it stays in the body.
    for (const name of ['Right arm', 'Head', 'Left leg', 'Right leg']) await cut('Body', name, outline(flat.rows[name]!));
    const mouth = flat.rows['Mouth']!;
    const [mx0, mx1] = [Math.min(...mouth.map((r) => r[1])) - 2, Math.max(...mouth.map((r) => r[2])) + 3];
    const [my0, my1] = [mouth[0]![0] - 2, mouth.at(-1)![0] + 3];
    await cut('Head', 'Mouth', [box(mx0, my0), box(mx1, my0), box(mx1, my1), box(mx0, my1), box(mx0, my0 + 1)]);
    await shot('1-cut');

    // What the arm and the mouth covered is painted in the colour around it. The brush stays inside what they cover.
    cloth = await colourAt(80, 150);
    skin = await colourAt(mx0 - TORSO.x + 4, my1 - TORSO.y + 3);
    // The arm covered the torso: the finest brush along the line between each two rows of it, over what both rows cover,
    // up to the torso's right edge. A brush fills the pixels whose centres are within its radius, so a stroke from a+1
    // to b fills columns a to b of both rows: the arm's own pixels and none beside them.
    const arm = flat.rows['Right arm']!;
    await paint('Body', hex(cloth), 2, arm.slice(1).map(([y, a, b], i) => {
      const [, a0, b0] = arm[i]!;
      const left = Math.max(a, a0) + 1;
      return [box(left, y), box(Math.max(left, Math.min(b, b0, TORSO.x + 159)), y)];
    }));
    const radius = 3;
    const ys: number[] = [];
    for (let y = my0 + radius; y < my1 - radius; y += radius) ys.push(y);
    await paint('Head', hex(skin), radius * 2, [...ys, my1 - radius].map((y) => [box(mx0 + radius, y), box(mx1 - radius, y)]));
    await shot('2-painted');

    await page.getByRole('list', { name: 'Steps' }).getByRole('button', { name: 'Joints' }).click();
    const joints = [['Head', 80, 6], ['Mouth', 80, -20], ['Right arm', 146, 26], ['Left leg', 52, 226], ['Right leg', 108, 226]] as const;
    for (const [name, x, y] of joints) {
      await pickPart(name);
      const [p] = await onStage([inFrame(x, y)]);
      await page.mouse.click(...p!);
    }
    await shot('3-joints');
    await button('Apply').click();
    await page.getByText('No changes to apply.').waitFor();
    await save();

    const d = readDoc('Proof');
    expect(partOf(d, 'Head').parentId).toBe(partOf(d, 'Body').id);
    expect(partOf(d, 'Right arm').parentId).toBe(partOf(d, 'Body').id);
    expect(partOf(d, 'Mouth').parentId).toBe(partOf(d, 'Head').id);
    expect(createHash('sha256').update(readFileSync(drawingFile)).digest('hex')).toBe(drawingHash);
    // No hole where the arm was: below the head, the arm's side of the torso is solid up to the torso's outline.
    const bodyImage = readFileSync(assetFile('Proof', d, partOf(d, 'Body').assetId!)).toString('base64');
    const [left, top] = box(TORSO.x + 100, TORSO.y + 20);
    const holes = await page.evaluate(
      async ({ data, x, y, w, h }) => {
        const g = new OffscreenCanvas(w, h).getContext('2d')!;
        g.drawImage(await createImageBitmap(new Blob([Uint8Array.from(atob(data), (c) => c.charCodeAt(0))], { type: 'image/png' })), -x, -y);
        const px = g.getImageData(0, 0, w, h).data;
        const out: string[] = [];
        for (let i = 3; i < px.length; i += 4) if (px[i]! < 255) out.push(`${x + ((i >> 2) % w)},${y + Math.floor((i >> 2) / w)}`);
        return out;
      },
      { data: bodyImage, x: left, y: top, w: 57, h: 180 },
    );
    expect(holes, 'pixels of the body left open where the arm was').toEqual([]);
    // CHAR-10 AC2: the saved parts on top of each other against the framed picture.
    const files = character(d).rig!.drawOrder.map((id) => readFileSync(assetFile('Proof', d, character(d).rig!.parts[id]!.assetId!)).toString('base64'));
    const r = await page.evaluate(
      async ({ original, layers, f }) => {
        const pixels = async (list: string[], x: number, y: number) => {
          const g = new OffscreenCanvas(f.width, f.height).getContext('2d')!;
          for (const b of list) g.drawImage(await createImageBitmap(new Blob([Uint8Array.from(atob(b), (c) => c.charCodeAt(0))], { type: 'image/png' })), -x, -y);
          return g.getImageData(0, 0, f.width, f.height).data;
        };
        const a = await pixels([original], f.x, f.y);
        const b = await pixels(layers, 0, 0);
        const out = { opaque: 0, worst: 0, uncovered: 0, soft: 0, softChanged: 0, spilled: 0 };
        for (let i = 0; i < a.length; i += 4) {
          const diff = Math.max(...[0, 1, 2, 3].map((k) => Math.abs(a[i + k]! - b[i + k]!)));
          if (a[i + 3] === 255) {
            out.opaque++;
            out.worst = Math.max(out.worst, diff);
            if (b[i + 3]! < 255) out.uncovered++;
          } else if (a[i + 3]! > 0) {
            out.soft++;
            if (diff > 0) out.softChanged++;
          } else if (b[i + 3]! > 0) out.spilled++;
        }
        return out;
      },
      { original: flat.png, layers: files, f: flat.box },
    );
    console.log(`proof: assembled parts against the picture ${JSON.stringify(r)}; framed ${flat.box.width}×${flat.box.height}, ${files.length} parts`);
    expect(r).toMatchObject({ uncovered: 0, spilled: 0 });
    expect(r.opaque).toBeGreaterThan(30_000);
    expect(r.worst).toBeLessThanOrEqual(1);
  });

  it('gets a mouth set, waves outward, talks, and is the same after save and reopen', { timeout: 120_000 }, async () => {
    const { page } = L;
    await page.getByRole('tab', { name: 'Expressions', exact: true }).click();
    await button('Make from the drawing…').click();
    const dialog = page.getByRole('dialog', { name: 'Make a mouth set from the drawing' });
    expect(await dialog.getByRole('combobox', { name: 'Mouth part' }).locator('option:checked').innerText()).toBe('Mouth');
    await dialog.getByRole('button', { name: 'Create mouth set' }).click();
    await page.getByRole('list', { name: 'Mouth', exact: true }).getByText('Open', { exact: true }).waitFor();
    await page.getByRole('tab', { name: 'Overview', exact: true }).click();
    await button('Add to scene').click();
    await page.getByRole('heading', { level: 1, name: 'Editor' }).waitFor();
    await addGestures();
    await shot('4-gestures');
    await save();

    // The hand (the far end of the arm) goes up and away from the body, which for this arm is to the right.
    const d = readDoc('Proof');
    const arm = partOf(d, 'Right arm');
    const hand = inFrame(146, 140);
    const at = (tick: number) => {
      const list = evaluate(d, tick, { purpose: 'export', textMetrics: () => ({ width: 0, height: 0 }), missing: new Set() });
      const item = list.items.find((i) => i.partId === arm.id)!;
      return apply(multiply(list.view, item.world), ...hand);
    };
    expect(at(12 * FRAME).x).toBeGreaterThan(at(80 * FRAME).x + 20);
    expect(at(12 * FRAME).y).toBeLessThan(at(80 * FRAME).y - 40);

    await L.exit();
    L = await launch({ userData });
    L.page.setDefaultTimeout(8_000);
    await button('Open Proof').click();
    await L.page.getByRole('heading', { level: 1, name: 'Editor' }).waitFor();
    await goTo(`#/characters/${character(d).id}/overview`);
    await L.page.getByRole('heading', { level: 1, name: 'alex' }).waitFor();
    await save();
    const again = readDoc('Proof');
    expect(again.entities.characters).toEqual(d.entities.characters);
    expect(again.entities.layers).toEqual(d.entities.layers);
  });

  it('moves to a second project as a package, with the same parts', { timeout: 120_000 }, async () => {
    const { page, app } = L;
    await stubDialogs(app, { folder: outDir });
    await button('Export character…').click();
    await page.getByRole('dialog', { name: 'Export character' }).getByRole('button', { name: 'Choose location…' }).click();
    await page.getByText('Saved alex.mscharacter').waitFor();
    await goTo('#/');
    await newProject('Stage', []);
    await goTo('#/characters');
    await stubDialogs(app, { folder: packageDir });
    await button('Import character…').click();
    await page.getByRole('heading', { level: 1, name: 'alex' }).waitFor();
    await button('Add to scene').click();
    await page.getByRole('heading', { level: 1, name: 'Editor' }).waitFor();
    // A package holds no animation, so the gestures are added again here; they give the same keys.
    await addGestures();
    await save();
    console.log(`proof: the app's processes use ${await memory()} MB with the character on the stage`);
    expect(look(readDoc('Stage'))).toEqual(look(readDoc('Proof')));
    expect(keysByName(readDoc('Stage'))).toBe(keysByName(readDoc('Proof')));
  });
});

/** Frames: mouth open, mouth shut, arm raised, both ends of a swing, and after everything. */
const FRAMES = [0, 4, 12, 17, 26, 80];
const FRAME_COUNT = 90;
type Rgb = [number, number, number];
interface Sample { part: string; x: number; y: number; rgb: Rgb; proves: boolean }

/**
 * Points of one frame where a saved part image says what must be seen: the front-most part there, well inside an area
 * of one colour. `proves` marks a point whose colour differs clearly from what lies beneath, so that a missing or wrong
 * part could not pass there.
 */
function samples(doc: ProjectDocument, tick: number, images: Map<string, { w: number; h: number; rgba: Buffer }>, background: Rgb): Sample[] {
  const list = evaluate(doc, tick, { purpose: 'export', textMetrics: () => ({ width: 0, height: 0 }), missing: new Set() });
  const c = character(doc);
  const items = list.items.filter((i) => i.partId !== undefined);
  const prepared = items.map((i: DisplayItem) => ({
    part: c.rig!.parts[i.partId!]!.name,
    image: images.get((i.content as { assetId: string }).assetId)!,
    inverse: invert(multiply(list.view, i.world))!,
  }));
  type P = (typeof prepared)[number];
  const pixel = (p: P, x: number, y: number): [number, number, number, number] => {
    if (x < 0 || y < 0 || x >= p.image.w || y >= p.image.h) return [0, 0, 0, 0];
    const i = (y * p.image.w + x) * 4;
    return [p.image.rgba[i]!, p.image.rgba[i + 1]!, p.image.rgba[i + 2]!, p.image.rgba[i + 3]!];
  };
  const far = (a: readonly number[], b: readonly number[], by: number) => [0, 1, 2].some((k) => Math.abs(a[k]! - b[k]!) > by);
  const out: Sample[] = [];
  for (let y = 2; y < H; y += 4)
    for (let x = 2; x < W; x += 4) {
      let top: { p: P; rgb: Rgb } | undefined;
      let beneath: Rgb = background;
      let clear = true;
      for (const p of prepared) {
        const q = apply(p.inverse, x, y);
        const [qx, qy] = [Math.floor(q.x), Math.floor(q.y)];
        // Three pixels clear of any change, because the video's colour is stored at half size and smoothed.
        let seen = 0;
        for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) if (pixel(p, qx + dx, qy + dy)[3] > 0) seen++;
        if (seen === 0) continue;
        const [r, g, b, a] = pixel(p, qx, qy);
        let flatHere = seen === 49 && a === 255;
        for (let dy = -3; flatHere && dy <= 3; dy++)
          for (let dx = -3; dx <= 3; dx++) {
            const n = pixel(p, qx + dx, qy + dy);
            if (n[3] !== 255 || far(n, [r, g, b], 8)) flatHere = false;
          }
        if (top) beneath = top.rgb;
        // A later part that only partly covers the point makes what is seen there uncertain.
        if (flatHere) {
          top = { p, rgb: [r, g, b] };
          clear = true;
        } else clear = false;
      }
      if (top && clear) out.push({ part: top.p.part, x, y, rgb: top.rgb, proves: far(top.rgb, beneath, 50) });
    }
  return out;
}

describe.skipIf(!TOOLS.ffmpeg || !TOOLS.ffprobe)('the video from the second project', () => {
  it('is an MP4 that decodes to the end, and shows in Preview and in the file what the part images say (CHAR-12 AC6)', { timeout: 300_000 }, async () => {
    const FFMPEG = TOOLS.ffmpeg!;
    const FFPROBE = TOOLS.ffprobe!;
    await L.exit();
    const file = path.join(projectsDir, 'Stage.msproj', 'project.json');
    const d = readDoc('Stage');
    d.range = { in: 0, out: FRAME_COUNT * FRAME };
    writeFileSync(file, JSON.stringify(d, null, 2));
    const doc = readDoc('Stage');
    L = await launch({ userData });
    const { page, app } = L;
    page.setDefaultTimeout(8_000);
    await button('Open Stage').click();
    await page.getByRole('heading', { level: 1, name: 'Editor' }).waitFor();
    await stubSave(app, mp4);
    await button('Export').click();
    const dialog = page.getByRole('dialog', { name: 'Export video' });
    // These checks read 1080p pixels; Export starts with YouTube 2K (DD-42).
    await dialog.getByRole('radio', { name: /^YouTube 16:9/ }).click();
    await dialog.getByText('Ready to export.').waitFor();
    const started = Date.now();
    await dialog.getByRole('button', { name: 'Export now' }).click();
    await dialog.waitFor({ state: 'hidden' });
    await expect.poll(() => existsSync(mp4), { timeout: 180_000 }).toBe(true);
    console.log(`proof: ${FRAME_COUNT} frames exported in ${((Date.now() - started) / 1000).toFixed(1)} s`);

    const v = probe(FFPROBE, mp4).streams.find((s) => s['codec_type'] === 'video')!;
    expect([v['codec_name'], v['width'], v['height'], v['r_frame_rate'], Number(v['nb_frames'])]).toEqual(['h264', W, H, '30/1', FRAME_COUNT]);
    execFileSync(FFMPEG, ['-v', 'error', '-xerror', '-i', mp4, '-f', 'null', '-']);

    const images = new Map(Object.values(doc.entities.assets).map((a) => [a.id, decodeImage(FFMPEG, FFPROBE, assetFile('Stage', doc, a.id))]));
    await page.getByRole('banner').getByRole('link', { name: 'Preview' }).click();
    const canvas = page.getByTestId('preview-canvas');
    await canvas.waitFor();
    await expect.poll(() => canvas.evaluate((c: HTMLCanvasElement) => c.width)).toBe(W);
    const bar = page.getByTestId('scrub-bar');
    await bar.focus();
    await page.keyboard.press('Home');
    let at = 0;
    let worst = { preview: 0, export: 0 };
    const mouths = new Set<string>();
    for (const f of FRAMES) {
      for (; at < f; at++) await page.keyboard.press('ArrowRight');
      await expect.poll(() => bar.getAttribute('aria-valuenow')).toBe(String(Math.round(f * FRAME)));
      await page.waitForTimeout(300);
      const png = path.join(root, `preview-${f}.png`);
      await canvas.screenshot({ path: png });
      const preview = execFileSync(FFMPEG, ['-v', 'error', '-i', png, '-vf', `scale=${W}:${H}`, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: W * H * 3 + 1024 });
      const exported = decodeFrameN(FFMPEG, mp4, f);
      const rgbAt = (px: Buffer, x: number, y: number): Rgb => [px[(y * W + x) * 3]!, px[(y * W + x) * 3 + 1]!, px[(y * W + x) * 3 + 2]!];
      const points = samples(doc, f * FRAME, images, rgbAt(exported, 8, 8));
      const off = (a: Rgb, b: Rgb) => Math.max(...[0, 1, 2].map((k) => Math.abs(a[k]! - b[k]!)));
      for (const [name, px] of [['preview', preview], ['export', exported]] as const) {
        const bad = points.filter((s) => off(rgbAt(px, s.x, s.y), s.rgb) > 30);
        expect(bad.slice(0, 5).map((s) => `${s.part} ${s.x},${s.y} wants ${s.rgb} got ${rgbAt(px, s.x, s.y)}`), `${name}, frame ${f}: ${bad.length} of ${points.length} points differ`).toEqual([]);
        worst = { ...worst, [name]: Math.max(worst[name], ...points.map((s) => off(rgbAt(px, s.x, s.y), s.rgb))) };
      }
      const proven = (part: string) => points.filter((s) => s.part === part && s.proves).length;
      for (const part of ['Body', 'Head', 'Right arm']) expect(proven(part), `frame ${f}: points that prove ${part}`).toBeGreaterThan(3);
      for (const s of points) if (s.part === 'Mouth' && s.proves) mouths.add(`${s.rgb}`);
      // With the arm raised, the painted body shows where the arm was.
      if (f === 12) {
        const view = evaluate(doc, f * FRAME, { purpose: 'export', textMetrics: () => ({ width: 0, height: 0 }), missing: new Set() });
        const body = view.items.find((i) => i.partId === partOf(doc, 'Body').id)!;
        const where = apply(multiply(view.view, body.world), ...inFrame(140, 100));
        const [x, y] = [Math.round(where.x), Math.round(where.y)];
        for (const px of [preview, exported]) expect(off(rgbAt(px, x, y), cloth), `painted body at ${x},${y}: ${rgbAt(px, x, y)}`).toBeLessThanOrEqual(30);
      }
      if (SHOTS) writeFileSync(path.join(SHOTS, `5-preview-${f}.png`), readFileSync(png));
    }
    console.log(`proof: largest channel difference from the part images, preview ${worst.preview}, export ${worst.export}; mouth colours seen ${[...mouths].join(' | ')}`);
    // The open mouth was on screen at some frame.
    expect([...mouths]).toContain('91,28,34');
    if (SHOTS) copyFileSync(mp4, path.join(SHOTS, 'proof.mp4'));
  });
});
