// DEV-160, the M8 scenario (MVP_SCOPE §4), driven through the real UI with the fixture pack (DEV-002). One ordered file:
// each step needs the project the step before it left. Steps 1 and 2 are here; the rest are added step by step.
// Needs the development FFmpeg's ffprobe (DEC-044) for the audio import; without it the scenario is skipped and says so.
// Values with no threshold are recorded to a results file in a temporary folder, not judged (MVP_SCOPE §4).
// DEV-162, the recorded run: with MS_SCENARIO_OUT=<folder> (outside the repository) the results, one screenshot per
// step, the app's log, the exported MP4 with its ffprobe report and the network capture are kept there. Without it
// the scenario behaves as before and keeps nothing.
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { DEV_TOOLS_WHERE, devTools, killApp, launch, removeDir, stubDialogs, tempDir, type Launched } from './helpers';
import { NEW_PROJECT_DEFAULTS, TIMEBASE, parseProjectText, type ProjectDocument } from '../src/shared/schema';
import { apply, evaluate, interpolate, invert, multiply } from '../src/shared/evaluator';
import type { Page } from 'playwright';
import { importableFiles, loadPack, packFile, type PackCharacter, type PackPart } from './support/pack';
import { Recorder } from './support/recorder';
import { hookMainNetwork, isLocalEvent, readMainEvents, startNettop, type Netwatch, type NettopSummary } from './support/netwatch';
import { createProject, inspectorField, screenRgb, seekTo, stubSave, until } from './support/ui';
import { crop, decodeAudio, decodeFrameN, decodeImage, grayOf, inkBox, inkIoU, onsetsOf, probe } from './support/media';
import { quantile, startSyncProbe, stopSyncProbe } from './support/sync';
import { BG, referenceInk, screenGray } from './support/text';

const tools = await devTools();
const FFMPEG = tools.ffmpeg;
const FFPROBE = tools.ffprobe;
const hasProbe = !!FFPROBE;
if (!hasProbe) console.warn(`scenario e2e skipped: ffprobe was not found in ${DEV_TOOLS_WHERE}`);
// Owner decision (2026-12-16, DEV-160 record): the scenario is not run on Windows in M8.
const onWindows = process.platform === 'win32';
if (onWindows) console.warn('scenario e2e skipped on Windows: the owner decided on 2026-12-16 not to run it there in M8 (DEV-160)');
const runs = hasProbe && !onWindows;

const pack = loadPack();
const NAME = 'Kafka lesson';
const root = tempDir('ms-e2e-scenario-');
if (!runs) removeDir(root); // the hooks below do not run when every test is skipped
const projectsDir = path.join(root, 'projects');
const projectDir = path.join(projectsDir, `${NAME}.msproj`);
const userData = path.join(root, 'user-data');
/** Where the run's results are kept (DEV-162); undefined when the scenario is not a recorded run. */
const OUT = process.env['MS_SCENARIO_OUT'] ? path.resolve(process.env['MS_SCENARIO_OUT']) : undefined;
// The kept results (screenshots, logs, the MP4) must never land in the public repository.
if (OUT && !path.relative(path.resolve(__dirname, '..', '..'), OUT).startsWith('..')) throw new Error('MS_SCENARIO_OUT must be outside the repository');
const results = new Recorder(path.join(OUT ?? path.join(root, 'results'), 'scenario.json'));
const mainNetLog = path.join(root, 'main-network.jsonl');
const requests: string[] = [];
let nettop: Netwatch | undefined;
let nettopSummary: NettopSummary | undefined;
/** A screenshot of the app's window, kept when the run is recorded. */
async function snap(name: string) {
  if (!OUT || !L) return;
  mkdirSync(path.join(OUT, 'screenshots'), { recursive: true });
  await L.page.screenshot({ path: path.join(OUT, 'screenshots', `${name}.png`) }).catch(() => undefined);
}
let L: Launched | undefined;

/** Part names the app gives the images it adds: the file name without its extension. */
const imageName = (file: string) => file.replace(/\.png$/, '');
const parts = (c: PackCharacter) => c.rig.parts;
const field = (page: Page, group: RegExp, label: string) => page.getByRole('group', { name: group }).getByLabel(label, { exact: true });

/** Rigs one part of the open character in the Rigging tab to the pack's values: name, parent, pivot, rest pose, limits. */
async function rigPart(page: Page, c: PackCharacter, part: PackPart, current: string) {
  const tree = page.getByRole('list', { name: 'Parts' });
  await tree.getByRole('button', { name: current, exact: true }).click();
  const name = page.getByRole('textbox', { name: 'Part name' });
  await name.fill(part.name);
  await name.press('Enter');
  await tree.getByRole('button', { name: part.name, exact: true }).waitFor();
  if (part.parentId) {
    const parent = c.rig.parts.find((x) => x.id === part.parentId)!;
    await page.getByRole('combobox', { name: 'Parent' }).selectOption({ label: parent.name });
  }
  for (const [g, vals] of [
    [/^Pivot/, { X: part.pivot.x, Y: part.pivot.y }],
    [/^Rest pose/, { X: part.rest.x, Y: part.rest.y }],
  ] as const)
    for (const [label, v] of Object.entries(vals)) {
      const f = field(page, g, label);
      await f.fill(String(v));
      await f.press('Enter');
    }
  if (part.rotationLimits) {
    await page.getByRole('checkbox', { name: 'Limit how far it turns' }).check();
    for (const [label, v] of [['Min', part.rotationLimits.min], ['Max', part.rotationLimits.max]] as const) {
      const f = page.getByRole('spinbutton', { name: label, exact: true });
      await f.fill(String(v));
      await f.press('Enter');
    }
  }
}

/** Step 3 for one character: Character Studio, from the pack's images and rig table, through the UI only. */
async function buildCharacter(page: Page, c: PackCharacter, first: boolean) {
  const files = parts(c).filter((p) => p.file);
  const torso = files.find((p) => !p.parentId)!;
  await page.goto(page.url().replace(/#.*$/, '#/characters'));
  if (first) await page.getByText('No characters yet').waitFor();
  await page.getByRole('button', { name: 'New', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'New character' });
  await dialog.getByRole('radio', { name: /^Cut-out/ }).check();
  await dialog.getByRole('button', { name: torso.file! }).click();
  await dialog.getByRole('button', { name: 'Create character' }).click();
  // The new character is named after its image; wait for that heading so the rename is not typed into the page before it.
  await page.getByRole('heading', { level: 1, name: imageName(torso.file!), exact: true }).waitFor();
  const name = page.getByRole('textbox', { name: 'Name' });
  await name.fill(c.name);
  await name.press('Enter');
  await page.getByRole('heading', { level: 1, name: c.name, exact: true }).waitFor();

  await page.getByRole('tab', { name: 'Body parts' }).click();
  await page.getByRole('button', { name: 'Add parts…' }).click();
  const add = page.getByRole('dialog', { name: `Add parts to ${c.name}` });
  const rest = files.filter((p) => p !== torso);
  for (const p of rest) await add.getByRole('button', { name: p.file! }).click();
  await add.getByRole('button', { name: `Add parts (${rest.length})` }).click();
  await expect.poll(() => page.getByRole('list', { name: 'Body parts' }).getByRole('listitem').count()).toBe(files.length);

  await page.getByRole('tab', { name: 'Rigging' }).click();
  // Names first, so each parent can be chosen by its final name.
  for (const p of files) {
    const tree = page.getByRole('list', { name: 'Parts' });
    // The cut-out made from one image starts with a root part called Body; each added image is named after its file.
    await tree.getByRole('button', { name: p === torso ? 'Body' : imageName(p.file!), exact: true }).click();
    const n = page.getByRole('textbox', { name: 'Part name' });
    await n.fill(p.name);
    await n.press('Enter');
    await tree.getByRole('button', { name: p.name, exact: true }).waitFor();
  }
  for (const p of files) await rigPart(page, c, p, p.name);

  await page.getByRole('tab', { name: 'Expressions' }).click();
  for (const set of c.rig.swapSets) {
    const owner = parts(c).find((p) => p.swapSetId === set.id)!;
    const parent = c.rig.parts.find((p) => p.id === owner.parentId)!;
    const slot = set.slot === 'expression' ? 'Expressions' : 'Mouth shapes';
    const region = page.getByRole('region', { name: slot });
    await region.getByRole('combobox', { name: new RegExp(`^Hangs from \\(${slot}\\)`) }).selectOption({ label: parent.name });
    await region.getByRole('button', { name: set.slot === 'expression' ? 'New expression set…' : 'New mouth set…' }).click();
    const pick = page.getByRole('dialog', { name: set.slot === 'expression' ? 'New expressions set' : 'New mouth shapes set' });
    for (const v of set.variants) await pick.getByRole('button', { name: v.file }).click();
    await pick.getByRole('button', { name: `Create set (${set.variants.length})` }).click();
    await region.getByRole('list').first().waitFor();
  }
  // The parts the sets made get the pack's pivots and rest poses.
  await page.getByRole('tab', { name: 'Rigging' }).click();
  for (const owner of parts(c).filter((p) => p.swapSetId)) {
    // The app names the part a new expression set makes Face and a mouth set's Mouth: the pack's names.
    await rigPart(page, c, owner, owner.name);
  }
}

/** Where each character walks: position keys at 0 s, 2 s and 4 s (x, y in frame pixels). */
const WALK: Record<string, [number, number][]> = {
  Alex: [[480, 700], [820, 640], [1100, 700]],
  Mia: [[1440, 700], [1100, 640], [820, 700]],
};
const FPS = 30;
/** Where each dialogue line was placed on the Voiceover track, in seconds (step 7). */
const LINE_AT_SEC = [1, 5];
/** A fixed pseudo-random sequence (a linear congruential generator), so the "random" times are the same every run. */
function seeded(seed: number) {
  let x = seed;
  return () => (x = (x * 1664525 + 1013904223) % 4294967296) / 4294967296;
}
const frameOf = (timecode: string) => {
  const [h, m, sec, f] = timecode.split(' / ')[0]!.split(':').map(Number) as [number, number, number, number];
  return ((h * 60 + m) * 60 + sec) * FPS + f;
};

const imageCache = new Map<string, { w: number; h: number; rgba: Buffer }>();
/** An opaque pixel whose 7×7 neighbourhood is all one colour, so a blurred (lossy) copy still shows that colour. */
function flat(img: { w: number; h: number; rgba: Buffer }, x: number, y: number): boolean {
  const at = (px: number, py: number) => (py * img.w + px) * 4;
  if (x < 3 || y < 3 || x >= img.w - 3 || y >= img.h - 3) return false;
  const c = at(x, y);
  if (img.rgba[c + 3]! < 250) return false;
  for (let dy = -3; dy <= 3; dy++)
    for (let dx = -3; dx <= 3; dx++) {
      const o = at(x + dx, y + dy);
      if (img.rgba[o + 3]! < 250 || [0, 1, 2].some((i) => Math.abs(img.rgba[o + i]! - img.rgba[c + i]!) > 6)) return false;
    }
  return true;
}
/**
 * Where each character part is drawn at `tick`, with the colour of a flat-coloured pixel of its image: the one nearest the
 * image centre, in frame pixels, skipping any point a part drawn later covers or that falls outside the frame. The
 * evaluator is what the export and the editor both draw with, so the same points serve the Camera view and an export.
 */
function partSamples(doc: ProjectDocument, tick: number): { name: string; x: number; y: number; want: number[] }[] {
  const list = evaluate(doc, tick, { purpose: 'export', textMetrics: () => ({ width: 0, height: 0 }), missing: new Set() });
  const items = list.items;
  const covered = (from: number, at: { x: number; y: number }) =>
    items.slice(from + 1).some((o) => {
      const inv = invert(multiply(list.view, o.world));
      if (!inv || o.content.kind !== 'image') return false;
      const q = apply(inv, at.x, at.y);
      return q.x >= 0 && q.y >= 0 && q.x <= o.content.width && q.y <= o.content.height;
    });
  const out: { name: string; x: number; y: number; want: number[] }[] = [];
  for (const [i, item] of items.entries()) {
    if (item.content.kind !== 'image') continue;
    const asset = doc.entities.assets[item.content.assetId];
    if (!asset || !/^(alex|mia)-/.test(asset.name)) continue;
    if (!imageCache.has(asset.name)) imageCache.set(asset.name, decodeImage(FFMPEG!, FFPROBE!, packFile(asset.name)));
    const img = imageCache.get(asset.name)!;
    expect(img.w, `${asset.name} width`).toBe(item.content.width);
    let best: { x: number; y: number } | undefined;
    let bestD = Infinity;
    for (let y = 0; y < img.h; y += 2)
      for (let x = 0; x < img.w; x += 2) {
        if (!flat(img, x, y)) continue;
        const d = (x - img.w / 2) ** 2 + (y - img.h / 2) ** 2;
        if (d < bestD) [best, bestD] = [{ x, y }, d];
      }
    if (!best) continue;
    const at = apply(multiply(list.view, item.world), best.x + 0.5, best.y + 0.5);
    if (at.x < 4 || at.y < 4 || at.x > 1916 || at.y > 1076 || covered(i, at)) continue;
    const o = (best.y * img.w + best.x) * 4;
    out.push({ name: asset.name, x: at.x, y: at.y, want: [img.rgba[o]!, img.rgba[o + 1]!, img.rgba[o + 2]!] });
  }
  return out;
}

const readProject = (): ProjectDocument => {
  const r = parseProjectText(readFileSync(path.join(projectDir, 'project.json'), 'utf8'));
  if (!r.ok) throw new Error(`project.json is not valid: ${r.reason}`);
  return r.document;
};

/** Starts the app on the scenario's user-data folder, with the file dialogs answering the pack's files. */
async function start(env: Record<string, string> = {}) {
  L = await launch({ userData, env });
  L.page.context().on('request', (r) => requests.push(r.url()));
  await hookMainNetwork(L.app, mainNetLog);
  await stubDialogs(L.app, { folder: projectsDir, files: [...importableFiles(pack), packFile(pack.unsupported.file)] });
  return L;
}

beforeAll(async () => {
  if (!runs) return;
  mkdirSync(projectsDir, { recursive: true });
  mkdirSync(userData, { recursive: true });
  if (OUT) {
    mkdirSync(OUT, { recursive: true });
    nettop = startNettop(path.join(OUT, 'nettop.csv'));
  }
  await start();
});
afterEach(async (ctx) => {
  const n = /^step (\d+)/.exec(ctx.task.name)?.[1];
  if (n) await snap(`step-${n.padStart(2, '0')}-end`);
});
afterAll(async () => {
  results.write();
  await L?.exit();
  nettopSummary ??= await nettop?.stop();
  if (OUT && runs) {
    // The app's own log, with what it blocked, and the whole run's network summary.
    const logs = path.join(userData, 'logs');
    if (existsSync(logs)) cpSync(logs, path.join(OUT, 'app-log'), { recursive: true });
  }
  if (OUT && nettopSummary) writeFileSync(path.join(OUT, 'network-summary.json'), JSON.stringify({ nettop: nettopSummary, main: readMainEvents(mainNetLog), renderer: requests.map((u) => (/^(data|blob):/.test(u) ? u.split(':')[0] + ':' : u.replace(/^([a-z-]+:\/\/[^/?#]*).*$/, '$1'))) }, null, 2));
  removeDir(root);
});

describe.skipIf(!runs)('the MVP scenario (MVP_SCOPE §4)', () => {
  it('step 1: creates a 1920×1080, 30 fps, 48 kHz project, saved, and lists it after a relaunch (PROJ-01 to PROJ-03)', async () => {
    const { page } = L!;
    await results.time('1', 'create project, wall clock', () => createProject(page, NAME));
    const d = readProject();
    expect(d.project.name).toBe(NAME);
    expect(d.settings).toMatchObject({ width: 1920, height: 1080, fps: 30, sampleRate: 48000 });
    expect(d.settings).toMatchObject({ width: NEW_PROJECT_DEFAULTS.settings.width, fps: NEW_PROJECT_DEFAULTS.settings.fps });
    expect(existsSync(path.join(projectDir, 'project.json'))).toBe(true);
    await page.locator('[data-save-state="saved"]').waitFor();

    // Quit the way a person does, relaunch, and find the project in Recent projects.
    await L!.app.close();
    await start();
    await L!.page.getByRole('button', { name: `Open ${NAME}` }).waitFor();
    await L!.page.getByRole('button', { name: `Open ${NAME}` }).click();
    await L!.page.getByRole('heading', { level: 1, name: 'Editor' }).waitFor();
  });

  it('step 2: imports the pack, copies it under assets/, and refuses the unsupported file by name (ASSET-01, ASSET-02)', async () => {
    const { page } = L!;
    const importable = importableFiles(pack);
    await page.getByRole('button', { name: 'Import', exact: true }).click();
    // The pack holds the same picture under two names (a left and a right arm). An exact copy is skipped and named
    // (ASSET-05 AC4); the characters need every file, so the copies come in with "Import anyway".
    const different = new Set(importable.map((f) => createHash('sha256').update(readFileSync(f)).digest('hex'))).size;
    expect(different).toBeLessThan(importable.length);
    await page.getByText(`Imported ${different} of ${importable.length + 1}`).waitFor();
    await page.getByText(new RegExp(`${pack.unsupported.file}: `)).waitFor();
    // The list of refused files stays until it is closed (DEV-240).
    await page.getByRole('dialog', { name: /^Imported/ }).getByRole('button', { name: 'Import copies anyway' }).click();
    await page.getByText(new RegExp(`^Imported ${importable.length - different} `)).first().waitFor();

    // Thumbnails or durations: images draw, audio rows show a length.
    await page.getByRole('button', { name: 'BGs' }).click();
    const thumb = page.getByRole('button', { name: `Add ${pack.background.file} as a background` }).locator('img');
    await thumb.waitFor();
    // The thumbnail is served by ms-media: and decodes at the picture's own width.
    const width = await thumb.evaluate(async (img: HTMLImageElement) => {
      await img.decode().catch(() => undefined);
      return img.naturalWidth;
    });
    expect(width).toBe(pack.background.width);
    await page.getByRole('button', { name: 'Audio', exact: true }).click();
    const rows = page.getByRole('list', { name: 'Audio' }).locator('[data-audio-asset]');
    await expect(rows.count()).resolves.toBe(pack.audio.length);
    for (const a of pack.audio) await expect(rows.filter({ hasText: a.file }).innerText()).resolves.toContain(`0:0${a.seconds}`);

    await page.keyboard.press('ControlOrMeta+s');
    await page.locator('[data-save-state="saved"]').waitFor();
    const d = readProject();
    const assets = Object.values(d.entities.assets);
    expect(assets).toHaveLength(importable.length);
    // The copies are stored under their own ids; the asset names are the pack's file names.
    expect(assets.map((a) => a.name).sort()).toEqual(importable.map((f) => path.basename(f)).sort());
    expect(assets.some((a) => a.name === pack.unsupported.file)).toBe(false);
    for (const a of assets) {
      expect(a.storage).toBe('copied');
      expect(a.path.startsWith('assets/'), a.path).toBe(true);
      expect(existsSync(path.join(projectDir, a.path)), a.path).toBe(true);
    }
    for (const a of pack.audio) {
      const got = assets.find((x) => x.name === a.file)!;
      expect(got.audio).toMatchObject({ sampleRate: a.sampleRate, channels: a.channels });
    }
    results.measure('2', 'files imported', assets.length);
  });

  it('step 3: builds both characters in Character Studio and adds them to the scene (CHAR-01 to CHAR-03, CHAR-07)', async () => {
    const { page } = L!;
    for (const [i, c] of pack.characters.entries()) await results.time('3', `${c.name} built in Character Studio, wall clock`, () => buildCharacter(page, c, i === 0));
    await page.keyboard.press('ControlOrMeta+s');
    await page.locator('[data-save-state="saved"]').waitFor();
    const d = readProject();
    for (const c of pack.characters) {
      const saved = Object.values(d.entities.characters).find((x) => x.name === c.name);
      expect(saved?.kind, `${c.name} is a cut-out`).toBe('cutout');
      const rig = saved!.rig!;
      const byName = Object.fromEntries(Object.values(rig.parts).map((p) => [p.name, p]));
      // At least 5 parts, 2 parent-child links, and each part as the pack's rig table says (pivot, rest, limits, parent).
      expect(Object.keys(rig.parts)).toHaveLength(parts(c).length);
      expect(Object.values(rig.parts).filter((p) => p.parentId !== undefined).length).toBeGreaterThanOrEqual(2);
      for (const want of parts(c)) {
        const got = byName[want.name];
        expect(got, `${c.name} part ${want.name}`).toBeDefined();
        expect(got!.pivot, `${c.name} ${want.name} pivot`).toEqual(want.pivot);
        expect({ x: got!.rest.x, y: got!.rest.y }, `${c.name} ${want.name} rest`).toEqual({ x: want.rest.x, y: want.rest.y });
        expect(got!.rotationLimits, `${c.name} ${want.name} limits`).toEqual(want.rotationLimits);
        expect(got!.parentId ? rig.parts[got!.parentId]!.name : undefined, `${c.name} ${want.name} parent`).toBe(want.parentId ? parts(c).find((x) => x.id === want.parentId)!.name : undefined);
      }
      // Two expressions and two mouth shapes, in the pack's order, with their names.
      const sets = Object.values(rig.swapSets);
      const shapes = (list: { slot: string; variants: { expression?: string | undefined; mouthShape?: string | undefined }[] }[]) =>
        Object.fromEntries(list.map((x) => [x.slot, x.variants.map((v) => v.expression ?? v.mouthShape)]));
      expect(shapes(sets)).toEqual(shapes(c.rig.swapSets));
    }
    results.measure('3', 'characters built', Object.keys(d.entities.characters).length);
  });

  it('step 3: adds both characters to the scene, and rotating a parent turns its children about its pivot (CHAR-03 AC2, CHAR-07)', async () => {
    const { page } = L!;
    // Alex, then Mia, each from her own Add to scene in Character Studio.
    for (const c of pack.characters) {
      await page.goto(page.url().replace(/#.*$/, '#/characters'));
      await page.getByRole('list', { name: 'Cast' }).getByRole('button', { name: new RegExp(c.name) }).click();
      await page.getByRole('heading', { level: 1, name: c.name, exact: true }).waitFor();
      await page.getByRole('button', { name: 'Add to scene' }).click();
      await page.getByRole('heading', { level: 1, name: 'Editor' }).waitFor();
      await page.getByRole('treeitem', { name: new RegExp(c.name) }).first().waitFor();
    }
    // The head turns by 20° from the inspector; the face and mouth, hanging from it, must turn about the head's pivot.
    const worlds = (d: ProjectDocument, tick: number) => {
      const list = evaluate(d, tick, { purpose: 'export', textMetrics: () => ({ width: 0, height: 0 }), missing: new Set() });
      const at = (partName: string, lx: number, ly: number) => {
        const char = Object.values(d.entities.characters).find((x) => x.name === 'Alex')!;
        const id = Object.values(char.rig!.parts).find((p) => p.name === partName)!.id;
        const item = list.items.find((i) => i.partId === id)!;
        return apply(multiply(list.view, item.world), lx, ly);
      };
      return at;
    };
    await page.keyboard.press('ControlOrMeta+s');
    await page.locator('[data-save-state="saved"]').waitFor();
    const before = readProject();
    const alex = pack.characters[0]!;
    const head = alex.rig.parts.find((p) => p.id === 'head')!;
    const face = alex.rig.parts.find((p) => p.id === 'face')!;
    await page.getByRole('treeitem', { name: /Alex/ }).first().click();
    const inspector = page.getByRole('complementary', { name: 'Inspector' });
    await inspector.getByRole('combobox', { name: 'Part' }).selectOption({ label: 'Head' });
    const rot = inspector.getByLabel('Part rotation', { exact: true });
    await rot.fill('20');
    await rot.press('Enter');
    await expect.poll(() => rot.inputValue()).toBe('20');
    await page.keyboard.press('ControlOrMeta+s');
    await page.locator('[data-save-state="saved"]').waitFor();
    const after = readProject();
    const sceneTick = 0;
    const pivotBefore = worlds(before, sceneTick)('Head', head.pivot.x, head.pivot.y);
    const pivotAfter = worlds(after, sceneTick)('Head', head.pivot.x, head.pivot.y);
    const fb = worlds(before, sceneTick)('Face', face.pivot.x, face.pivot.y);
    const fa = worlds(after, sceneTick)('Face', face.pivot.x, face.pivot.y);
    // The pivot stays; the face's centre keeps its distance to it and moves round it by about 20°.
    expect(Math.hypot(pivotAfter.x - pivotBefore.x, pivotAfter.y - pivotBefore.y), 'the head pivot does not move').toBeLessThan(0.5);
    const r = (p: { x: number; y: number }) => Math.hypot(p.x - pivotBefore.x, p.y - pivotBefore.y);
    expect(Math.abs(r(fa) - r(fb)), 'the face keeps its distance to the pivot').toBeLessThan(0.5);
    const angle = (p: { x: number; y: number }) => Math.atan2(p.y - pivotBefore.y, p.x - pivotBefore.x);
    let turn = ((angle(fa) - angle(fb)) * 180) / Math.PI;
    if (turn > 180) turn -= 360;
    if (turn < -180) turn += 360;
    results.measure('3', 'face turn when the head turns 20°', Math.round(turn * 100) / 100, '°');
    expect(Math.abs(Math.abs(turn) - 20)).toBeLessThan(0.5);
  });

  it('step 4: a Khmer line and a Korean line as text layers, drawn with the bundled fonts (ANIM-05 AC1, SYS-06)', async () => {
    const { page } = L!;
    const SIZE = 56;
    const lines = [
      { name: 'Khmer', value: pack.text.km, family: 'Noto Sans Khmer', y: 120 },
      { name: 'Korean', value: pack.text.ko, family: 'Noto Sans KR', y: 960 },
    ];
    await page.getByRole('navigation', { name: 'Editor panels' }).getByRole('button', { name: 'Text', exact: true }).click();
    for (const l of lines) {
      await page.getByRole('button', { name: 'Add title text' }).click();
      const words = page.getByRole('textbox', { name: 'Text', exact: true });
      await words.fill(l.value);
      await words.press('Tab');
      // The title's font does not cover the script; the inspector offers the bundled one.
      await page.getByRole('button', { name: `Use ${l.family}` }).click();
      await expect.poll(() => page.getByRole('combobox', { name: 'Font' }).inputValue()).toBe(l.family);
      for (const [label, v] of [['Size', String(SIZE)]] as const) {
        const f = page.getByRole('textbox', { name: label, exact: true });
        await f.fill(v);
        await f.press('Enter');
      }
      const hex = page.getByRole('textbox', { name: 'Colour hex value' });
      await hex.fill('FFFFFF');
      await hex.press('Enter');
      for (const [label, v] of [['X', '960'], ['Y', String(l.y)]] as const) {
        const f = inspectorField(page, label);
        await f.fill(v);
        await f.press('Enter');
      }
    }
    // Nothing selected, so no selection box is drawn over the text.
    const overlay = page.getByTestId('stage-overlay');
    const box = (await overlay.boundingBox())!;
    await page.mouse.click(box.x + box.width - 6, box.y + box.height / 2);
    await page.waitForTimeout(1500); // let the first frames and any font loads settle
    const dpr = await page.evaluate(() => window.devicePixelRatio);
    const scale = (box.width / 1920) * dpr;
    const gray = await screenGray(L!.app, page.getByTestId('stage-canvas'));
    for (const l of lines) {
      const ref = await referenceInk(page, `${SIZE}px "${l.family}"`, l.value);
      expect(ref.loaded, `${l.name}: the bundled face loads`).toBe(true);
      const band = inkBox(gray, BG, Math.round((l.y - 120) * scale), Math.round((l.y + 120) * scale));
      expect(band, `${l.name}: ink on the canvas`).not.toBeNull();
      const want = { w: (ref.gray.w - 8) * scale, h: (ref.gray.h - 8) * scale };
      results.measure('4', `${l.name} ink on the canvas`, `${band!.w}×${band!.h}`, 'px', `reference ${ref.gray.w - 8}×${ref.gray.h - 8}, scaled ${want.w.toFixed(1)}×${want.h.toFixed(1)}, scale ${scale.toFixed(3)}`);
      // Same font, nothing clipped: the same ink size within 4 px and 4 % (the stage texture is scaled down).
      expect(Math.abs(band!.w - want.w), `${l.name}: width`).toBeLessThanOrEqual(4 + 0.04 * want.w);
      expect(Math.abs(band!.h - want.h), `${l.name}: height`).toBeLessThanOrEqual(4 + 0.04 * want.h);
    }
    await page.keyboard.press('ControlOrMeta+s');
    await page.locator('[data-save-state="saved"]').waitFor();
    const texts = Object.values(readProject().entities.layers).filter((x) => x.kind === 'text');
    expect(texts.map((x) => [x.text!.value, x.text!.fontFamily, x.text!.fontSize]).sort((a, b) => (a[0] as string).localeCompare(b[0] as string))).toEqual(
      lines.map((l) => [l.value, l.family, SIZE]).sort((a, b) => (a[0] as string).localeCompare(b[0] as string)),
    );
  });

  it('step 5: each character gets three position keys with ease in-out and a motion preset; the inspector shows the evaluated value (ANIM-03, ANIM-04)', async () => {
    const { page } = L!;
    const inspector = page.getByRole('complementary', { name: 'Inspector' });
    for (const [name, points] of Object.entries(WALK)) {
      await page.getByRole('treeitem', { name: new RegExp(name) }).first().click();
      for (const [i, [x, y]] of points.entries()) {
        await seekTo(page, i * 2);
        await expect.poll(() => page.getByTestId('timecode').innerText()).toContain(`00:00:0${i * 2}:00`);
        if (i === 0) {
          // The first key is made with the property's key button; the later ones by editing the animated value.
          for (const prop of ['X', 'Y']) await inspector.getByRole('button', { name: `Add ${prop} keyframe at the playhead` }).click();
        }
        for (const [label, v] of [['X', x], ['Y', y]] as const) {
          const f = inspectorField(page, label);
          await f.fill(String(v));
          await f.press('Enter');
          await expect.poll(() => f.inputValue()).toBe(String(v));
        }
        await inspector.getByLabel(/^Ease to the next keyframe/).selectOption({ label: 'Ease in-out' });
      }
      // One motion preset, applied after the walk so it does not replace the position keys.
      await seekTo(page, 5);
      await expect.poll(() => page.getByTestId('timecode').innerText()).toContain('00:00:05:00');
      await page.getByRole('button', { name: 'Apply Bounce at the playhead' }).click();
    }
    await page.keyboard.press('ControlOrMeta+s');
    await page.locator('[data-save-state="saved"]').waitFor();
    const doc = readProject();
    for (const [name, points] of Object.entries(WALK)) {
      const layer = Object.values(doc.entities.layers).find((l) => l.kind === 'character' && l.name === name)!;
      for (const prop of ['x', 'y'] as const) {
        const keys = layer.anim[prop]!.keys;
        const walk = keys.filter((k) => k.t % (2 * TIMEBASE) === 0 && k.t <= 4 * TIMEBASE);
        expect(walk.map((k) => k.value), `${name} ${prop} keys at 0, 2 and 4 s`).toEqual(points.map((p) => p[prop === 'x' ? 0 : 1]));
        expect(walk.map((k) => k.ease), `${name} ${prop} ease`).toEqual(['inOut', 'inOut', 'inOut']);
      }
      // The preset added keys from 5 s on.
      expect(Object.values(layer.anim).some((a) => a.keys.some((k) => k.t >= 5 * TIMEBASE)), `${name}: preset keys`).toBe(true);
    }
    results.measure('5', 'animated characters', Object.keys(WALK).length);

    // At three pseudo-random frames inside the walk, the inspector shows what the evaluator gives for the saved keys.
    const next = seeded(20261215);
    const frames: number[] = [];
    while (frames.length < 3) {
      const f = 1 + Math.floor(next() * (4 * FPS - 2));
      if (f % (2 * FPS) !== 0 && !frames.includes(f)) frames.push(f);
    }
    for (const [name] of Object.entries(WALK)) {
      await page.getByRole('treeitem', { name: new RegExp(name) }).first().click();
      const layer = Object.values(doc.entities.layers).find((l) => l.kind === 'character' && l.name === name)!;
      for (const f of frames) {
        await seekTo(page, f / FPS);
        const shown = await page.getByTestId('timecode').innerText();
        const at = frameOf(shown); // the click snaps to a frame; the evaluator is asked for that frame
        for (const [label, prop] of [['X', 'x'], ['Y', 'y']] as const) {
          const want = interpolate(layer.anim[prop]!.keys, Math.round((at * TIMEBASE) / FPS))!;
          await expect.poll(async () => Math.abs(Number(await inspectorField(page, label).inputValue()) - want), { message: `${name} ${label} at frame ${at}` }).toBeLessThanOrEqual(0.01);
        }
      }
    }
    results.measure('5', 'frames checked for the evaluated value', frames.join(', '));

    // Scrub time: from each pointer event on the ruler to the second animation frame after it (±16.7 ms). TE-03's 50 ms
    // (POC_PLAN §4.3) is PROPOSED, so the value is recorded without a pass mark. It covers the app's state and layout
    // update, not the GPU's presentation of the picture.
    const ruler = (await page.getByTestId('ruler').boundingBox())!;
    await page.evaluate(() => {
      const w = window as unknown as { __scrub: { ms: number; changed: boolean }[] };
      w.__scrub = [];
      const tc = document.querySelector('[data-testid="timecode"]')!;
      document.addEventListener(
        'pointermove',
        (e) => {
          const t0 = e.timeStamp;
          const before = tc.textContent;
          requestAnimationFrame(() => requestAnimationFrame((t) => w.__scrub.push({ ms: t - t0, changed: tc.textContent !== before })));
        },
        true,
      );
    });
    await page.mouse.move(ruler.x + 40, ruler.y + 10);
    await page.mouse.down();
    for (let i = 0; i < 60; i++) {
      await page.mouse.move(ruler.x + 40 + i * 6, ruler.y + 10);
      await page.waitForTimeout(20);
    }
    await page.mouse.up();
    const scrub = (await page.evaluate(() => (window as unknown as { __scrub: { ms: number; changed: boolean }[] }).__scrub)).filter((x) => x.changed).map((x) => x.ms).sort((a, b) => a - b);
    expect(scrub.length, 'scrub moves that changed the playhead').toBeGreaterThan(30);
    const q = (p: number) => scrub[Math.floor(p * (scrub.length - 1))]!.toFixed(1);
    results.measure('5', 'scrub, pointer event to the second frame after it', `p50 ${q(0.5)}, p95 ${q(0.95)}, max ${q(1)}`, 'ms', `${scrub.length} moves; TE-03 target 50 ms is PROPOSED; no pass mark`);
  });

  it.skipIf(!FFMPEG)('step 6: the camera pans, zooms 100 % to 150 % and rolls within ±15°, and the Camera view draws the framing (CAM-01, CAM-02 AC1)', async () => {
    const { page } = L!;
    const inspector = page.getByRole('complementary', { name: 'Inspector' });
    await page.getByRole('group', { name: 'Canvas view' }).getByRole('button', { name: 'Camera' }).click();
    await page.getByRole('treeitem', { name: /Camera/ }).click();
    // Keys at 0 s, 2 s and 4 s: pan right and up, zoom 100 % to 150 %, roll to 10° and back to -10°.
    const CAM: [number, number, number, number][] = [[960, 540, 100, 0], [1100, 520, 125, 10], [1200, 500, 150, -10]];
    for (const [i, [x, y, zoom, rot]] of CAM.entries()) {
      await seekTo(page, i * 2);
      await expect.poll(() => page.getByTestId('timecode').innerText()).toContain(`00:00:0${i * 2}:00`);
      if (i === 0) for (const prop of ['X', 'Y', 'Zoom', 'Rotation']) await inspector.getByRole('button', { name: `Add ${prop} keyframe at the playhead` }).click();
      for (const [label, v] of [['X', x], ['Y', y], ['Zoom', zoom], ['Rotation', rot]] as const) {
        const f = inspectorField(page, label);
        await f.fill(String(v));
        await f.press('Enter');
        await expect.poll(() => f.inputValue()).toBe(String(v));
      }
    }
    // The roll stops at 15°, with the reason.
    const rotation = inspectorField(page, 'Rotation');
    await rotation.fill('20');
    await rotation.press('Enter');
    await page.getByText('Rotation is limited to -15–15 °.').waitFor();
    await expect.poll(() => rotation.inputValue()).toBe('15');
    await rotation.fill('-10');
    await rotation.press('Enter');
    await expect.poll(() => rotation.inputValue()).toBe('-10');

    await page.keyboard.press('ControlOrMeta+s');
    await page.locator('[data-save-state="saved"]').waitFor();
    const doc = readProject();
    const cam = Object.values(doc.entities.layers).find((l) => l.kind === 'camera')!;
    expect(cam.anim['x']!.keys.map((k) => k.t)).toEqual([0, 2 * TIMEBASE, 4 * TIMEBASE]);
    expect(cam.anim['zoom']!.keys.map((k) => k.value)).toEqual([1, 1.25, 1.5]);
    expect(cam.anim['rotation']!.keys.map((k) => k.value)).toEqual([0, 10, -10]);
    expect(cam.anim['y']!.keys.map((k) => k.value)).toEqual([540, 520, 500]);

    // The Camera view shows the framing: at four times, each character part that the evaluator puts on top at some
    // pixel shows that part's own colour there. The evaluator is what the export draws with (characters.e2e).
    await page.mouse.click(0, 0); // nothing under the pointer; keeps the selection box off the stage
    const stage = page.getByTestId('stage-canvas');
    let checked = 0;
    for (const seconds of [0.5, 1.5, 3, 4]) {
      await seekTo(page, seconds);
      const shown = await page.getByTestId('timecode').innerText();
      const tick = Math.round((frameOf(shown) * TIMEBASE) / FPS);
      await page.waitForTimeout(400);
      const shot = await screenRgb(L!.app, stage);
      const k = shot.w / 1920; // frame pixels to screenshot pixels
      for (const p of partSamples(doc, tick)) {
        const o = (Math.round(p.y * k) * shot.w + Math.round(p.x * k)) * 3;
        const got = [shot.rgb[o]!, shot.rgb[o + 1]!, shot.rgb[o + 2]!];
        expect(got.every((c, j) => Math.abs(c - p.want[j]!) <= 40), `${seconds} s ${p.name} at ${Math.round(p.x)},${Math.round(p.y)}: ${got} not ${p.want}`).toBe(true);
        checked++;
      }
    }
    expect(checked, 'part samples checked in the Camera view').toBeGreaterThanOrEqual(20);
    results.measure('6', 'part samples in the Camera view that show the evaluator colour', checked);
    results.notVerified('6', 'Camera view against the exported frame (CAM-02 AC1)', 'compared in the export step');
  });

  it('step 7: both lines go to the Voiceover track at their times, the mouths are keyed by hand, and playback keeps time (AUDIO-01, VOICE-02, LIP-02)', async () => {
    const { page } = L!;
    // No voice or lip-sync gate has passed (no model ships in the MVP), so the imported WAV files are the dialogue
    // and the mouth shapes are keyed by hand, as MVP_SCOPE §4 step 7 says.
    const LINE_AT = [1, 5]; // seconds: Alex's line, then Mia's
    await page.getByRole('button', { name: 'Audio', exact: true }).click();
    for (const [i, a] of pack.audio.entries()) {
      await seekTo(page, LINE_AT[i]!);
      await expect.poll(() => page.getByTestId('timecode').innerText()).toContain(`00:00:0${LINE_AT[i]}:00`);
      await page.getByRole('button', { name: `Add ${a.file} as voiceover` }).click();
    }
    const clips = page.locator('[data-audio-clip]');
    await expect.poll(() => clips.count()).toBe(2);
    // AUDIO-01 AC2: a waveform is drawn for every audio clip (decoded through ms-media:, so it appears after the fetch).
    for (const i of [0, 1])
      await until(
        () =>
          clips.nth(i).locator('canvas').evaluate((c: HTMLCanvasElement) => {
            const ctx = c.getContext('2d');
            if (!ctx || c.width < 2) return false;
            const d = ctx.getImageData(0, 0, c.width, c.height).data;
            for (let k = 3; k < d.length; k += 4) if (d[k]! > 0) return true;
            return false;
          }),
        15_000,
        `waveform of clip ${i + 1}`,
      );
    results.measure('7', 'audio clips with a drawn waveform', 2);

    // Mouth keys: open at each burst's start, closed when it ends. The character is selected, its mouth set swapped at the playhead.
    const mouthKeys: { name: string; frame: number; to: 'AI' | 'Rest' }[] = [];
    for (const [i, a] of pack.audio.entries()) {
      const who = a.speaker;
      await page.getByRole('treeitem', { name: new RegExp(who) }).first().click();
      if (i === 0) {
        // One expression key too: Alex turns Happy as her line starts (CHAR-03 AC1, AC2).
        await seekTo(page, LINE_AT[0]!);
        await page.getByRole('complementary', { name: 'Inspector' }).getByLabel(/^Expression · /).selectOption({ label: 'Happy' });
      }
      for (const onset of a.onsets) {
        for (const [dt, to] of [[0, 'AI'], [a.burstSeconds, 'Rest']] as const) {
          const t = LINE_AT[i]! + onset + dt;
          await seekTo(page, t);
          const frame = frameOf(await page.getByTestId('timecode').innerText());
          const select = page.getByRole('complementary', { name: 'Inspector' }).getByLabel(/^Mouth · /);
          await select.selectOption({ label: to === 'Rest' ? 'Rest (default)' : 'AI' });
          mouthKeys.push({ name: who, frame, to });
        }
      }
    }
    await page.keyboard.press('ControlOrMeta+s');
    await page.locator('[data-save-state="saved"]').waitFor();
    const doc = readProject();

    // Each clip starts within one frame of the intended time, on one Voiceover track.
    const tracks = Object.values(doc.entities.audioTracks);
    expect(tracks.map((t) => t.kind)).toEqual(['voiceover']);
    const placed = Object.values(doc.entities.audioClips).sort((a, b) => a.start - b.start);
    expect(placed).toHaveLength(2);
    for (const [i, c] of placed.entries()) {
      const off = ((c.start / TIMEBASE) - LINE_AT[i]!) * FPS;
      results.measure('7', `${pack.audio[i]!.file} start against ${LINE_AT[i]} s`, Math.round(off * 100) / 100, 'frames');
      expect(Math.abs(off), pack.audio[i]!.file).toBeLessThanOrEqual(1);
      expect(c.audioTrackId).toBe(tracks[0]!.id);
    }
    // The mouth is open at each onset's frame and closed again after its burst, as the evaluator draws it.
    const mouthAsset = (who: string, tick: number) => {
      const char = Object.values(doc.entities.characters).find((x) => x.name === who)!;
      const part = Object.values(char.rig!.parts).find((p) => p.name === 'Mouth')!;
      const list = evaluate(doc, tick, { purpose: 'export', textMetrics: () => ({ width: 0, height: 0 }), missing: new Set() });
      const item = list.items.find((i) => i.partId === part.id)!;
      return item.content.kind === 'image' ? doc.entities.assets[item.content.assetId]!.name : '';
    };
    for (const k of mouthKeys) expect(mouthAsset(k.name, Math.round((k.frame * TIMEBASE) / FPS)), `${k.name} mouth at frame ${k.frame}`).toBe(`${k.name.toLowerCase()}-mouth-${k.to === 'Rest' ? 'rest' : 'ai'}.png`);
    // …and each opening is within one frame of the burst it is for.
    for (const [i, a] of pack.audio.entries())
      for (const [j, onset] of a.onsets.entries()) {
        const open = mouthKeys.filter((k) => k.name === a.speaker && k.to === 'AI')[j]!;
        expect(Math.abs(open.frame - (LINE_AT[i]! + onset) * FPS), `${a.speaker} burst ${j}`).toBeLessThanOrEqual(1);
      }
    results.measure('7', 'mouth keys placed by hand', mouthKeys.length);

    // Live sync in the editor, then in Preview: play from the start for 3 s and compare the clock with the timecode.
    const live = async (where: 'Editor' | 'Preview', id: string) => {
      await page.keyboard.press('Home');
      await startSyncProbe(page, id);
      await page.getByRole('button', { name: 'Play (Space)' }).click();
      await page.waitForTimeout(3000);
      await page.getByRole('button', { name: 'Pause (Space)' }).click();
      const r = await stopSyncProbe(page, (starts) => starts[0]! - LINE_AT[0]!);
      expect(r.starts.length, `${where}: sources scheduled`).toBeGreaterThanOrEqual(2);
      expect(r.diffs.length, `${where}: samples while playing`).toBeGreaterThan(40);
      // The two lines are scheduled four seconds apart, as placed.
      const gap = (r.starts[1]! - r.starts[0]!) - (LINE_AT[1]! - LINE_AT[0]!);
      expect(Math.abs(gap) * FPS, `${where}: gap between the two lines`).toBeLessThanOrEqual(1);
      const p50 = quantile(r.diffs, 0.5);
      results.measure('7', `${where} live sync, displayed minus played`, `p5 ${(quantile(r.diffs, 0.05) * 1000).toFixed(1)}, p50 ${(p50 * 1000).toFixed(1)}, p95 ${(quantile(r.diffs, 0.95) * 1000).toFixed(1)}`, 'ms', `${r.diffs.length} frames; same clock drives both, so this is the engine's bookkeeping, not speaker to screen`);
      expect(Math.abs(p50) * FPS, `${where}: median offset in frames`).toBeLessThanOrEqual(1);
    };
    await page.getByRole('application', { name: /Canvas/ }).focus();
    await live('Editor', 'timecode');
    await page.getByRole('banner').getByRole('link', { name: 'Preview' }).click(); // the header's, not the Workflow bar step (DEV-056)
    await page.getByTestId('preview-canvas').waitFor();
    await page.getByTestId('scrub-bar').focus();
    await live('Preview', 'preview-timecode');
    await page.getByRole('link', { name: 'Back to editor' }).click();
    await page.getByRole('heading', { level: 1, name: 'Editor' }).waitFor();
  });

  it.skipIf(!FFMPEG)('step 8: with snapping on, trim one clip, split another with S, reorder two characters, then rebind Split to Ctrl+B (TIME-01, TIME-02, TIME-05, SYS-03)', async () => {
    const { page } = L!;
    const canvasArea = page.getByRole('application', { name: /Canvas/ });
    const clipOf = (text: string) => page.locator('[data-testid="timeline"] [data-clip]').filter({ has: page.locator('xpath=.') }).and(page.locator(`[aria-label^="Clip of “${text}"]`));
    expect(await page.getByRole('button', { name: /^Snap/ }).getAttribute('aria-pressed'), 'snapping is on').toBe('true');

    // Trim: the playhead is at 6 s; the Khmer clip's end is dragged to 4 px past it. Frame rounding alone would give
    // 00:00:06:01 or :02; snapping to the playhead (SNAP_PX 6) gives 00:00:06:00 exactly.
    await seekTo(page, 6);
    await expect.poll(() => page.getByTestId('timecode').innerText()).toContain('00:00:06:00');
    const khmer = clipOf(pack.text.km.slice(0, 4));
    const b = (await khmer.boundingBox())!;
    await page.mouse.move(b.x + b.width - 2, b.y + b.height / 2);
    await page.mouse.down();
    const sixSeconds = (await page.getByTestId('ruler').boundingBox())!.x + 6 * 80;
    await page.mouse.move(sixSeconds + 4, b.y + b.height / 2, { steps: 8 });
    await page.mouse.up();
    await expect.poll(() => khmer.getAttribute('aria-label')).toMatch(/to 00:00:06:00/);
    await expect.poll(() => page.getByRole('button', { name: /^Undo Trim clip/ }).count()).toBe(1);

    // Split another clip with S: the Korean line, at 5 s.
    await page.getByRole('treeitem', { name: new RegExp(pack.text.ko.slice(0, 4)) }).first().click();
    await seekTo(page, 5);
    await canvasArea.focus();
    const koreanClips = () => page.locator(`[aria-label^="Clip of “${pack.text.ko.slice(0, 4)}"]`);
    expect(await koreanClips().count()).toBe(1);
    await page.keyboard.press('s');
    await expect.poll(() => koreanClips().count()).toBe(2);
    await expect.poll(() => koreanClips().first().getAttribute('aria-label')).toMatch(/00:00:00:00 to 00:00:05:00/);
    await expect.poll(() => koreanClips().nth(1).getAttribute('aria-label')).toMatch(/00:00:05:00 to 00:00:10:00/);

    // Reorder: at 3 s Alex and Mia stand on the same spot, so the one in front shows its torso there. Drag the one that
    // is behind above the other in Layers; the track order and the canvas order change, one Ctrl+Z restores both.
    await page.keyboard.press('ControlOrMeta+s');
    await page.locator('[data-save-state="saved"]').waitFor();
    const doc = readProject();
    await seekTo(page, 3);
    await expect.poll(() => page.getByTestId('timecode').innerText()).toContain('00:00:03:00');
    await page.mouse.click(0, 0);
    const colours = new Map(['alex', 'mia'].map((n) => [n, decodeImage(FFMPEG!, FFPROBE!, packFile(`${n}-torso.png`))]));
    const torsoColour = (n: string) => {
      const d = colours.get(n)!;
      const o = (Math.floor(d.h / 2) * d.w + Math.floor(d.w / 2)) * 4;
      return [d.rgba[o]!, d.rgba[o + 1]!, d.rgba[o + 2]!];
    };
    expect(torsoColour('alex'), 'the two torsos differ in colour').not.toEqual(torsoColour('mia'));
    const view = evaluate(doc, Math.round((3 * FPS * TIMEBASE) / FPS), { purpose: 'export', textMetrics: () => ({ width: 0, height: 0 }), missing: new Set() });
    const torsoItem = view.items.find((i) => i.content.kind === 'image' && doc.entities.assets[i.content.assetId]?.name === 'alex-torso.png')!;
    const c = torsoItem.content as { width: number; height: number };
    const at = apply(multiply(view.view, torsoItem.world), c.width / 2, c.height / 2);
    const frontAt = async () => {
      await page.waitForTimeout(300);
      const shot = await screenRgb(L!.app, page.getByTestId('stage-canvas'));
      const k = shot.w / 1920;
      const o = (Math.round(at.y * k) * shot.w + Math.round(at.x * k)) * 3;
      const got = [shot.rgb[o]!, shot.rgb[o + 1]!, shot.rgb[o + 2]!];
      const dist = (n: string) => torsoColour(n).reduce((sum, v, i) => sum + (v - got[i]!) ** 2, 0);
      return dist('alex') < dist('mia') ? 'Alex' : 'Mia';
    };
    const tree = async () => (await page.getByRole('treeitem').allInnerTexts()).map((r) => r.trim());
    const tracks = () => page.locator('[data-track]').evaluateAll((els) => els.map((e) => e.getAttribute('data-track')));
    const order = async () => (await tree()).filter((n) => n === 'Alex' || n === 'Mia');
    const first = await order(); // front to back in Layers: the top row is in front
    const front0 = await frontAt();
    expect(front0, 'the canvas shows the top row in front').toBe(first[0]);
    const trackBefore = await tracks();
    const behind = first[1]!;
    const grip = page.locator('[data-track]').filter({ hasText: behind }).locator('[title^="Drag to reorder"]');
    const front = page.locator('[data-track]').filter({ hasText: first[0]! });
    const g = (await grip.boundingBox())!;
    const f = (await front.boundingBox())!;
    await page.mouse.move(g.x + g.width / 2, g.y + g.height / 2);
    await page.mouse.down();
    await page.mouse.move(g.x + g.width / 2, f.y + 4, { steps: 8 });
    await page.mouse.up();
    await expect.poll(order).toEqual([first[1], first[0]]);
    expect(await tracks(), 'the timeline tracks follow').not.toEqual(trackBefore);
    expect(await frontAt(), 'the canvas order changed').toBe(first[1]);
    await canvasArea.focus();
    await page.keyboard.press('ControlOrMeta+z');
    await expect.poll(order).toEqual(first);
    expect(await tracks(), 'one Undo restores the tracks').toEqual(trackBefore);
    expect(await frontAt(), 'one Undo restores the canvas').toBe(first[0]);
    await page.keyboard.press('ControlOrMeta+Shift+z');
    await expect.poll(order).toEqual([first[1], first[0]]);
    expect(await frontAt(), 'Redo reorders the canvas again').toBe(first[1]);

    // Snapping off (TIME-02 AC2): the same kind of drag now lands on the frame it was released on, not on the playhead.
    await page.getByRole('button', { name: /^Snap/ }).click();
    expect(await page.getByRole('button', { name: /^Snap/ }).getAttribute('aria-pressed'), 'snapping is off').toBe('false');
    await seekTo(page, 7);
    const korean2 = koreanClips().nth(1);
    const kb = (await korean2.boundingBox())!;
    await page.mouse.move(kb.x + kb.width - 2, kb.y + kb.height / 2);
    await page.mouse.down();
    await page.mouse.move((await page.getByTestId('ruler').boundingBox())!.x + 7 * 80 + 4, kb.y + kb.height / 2, { steps: 8 });
    await page.mouse.up();
    const unsnapped = (await korean2.getAttribute('aria-label'))!;
    expect(unsnapped, 'without snapping the end is on a frame near the pointer, not on the playhead').toMatch(/to 00:00:07:0[12]/);
    await canvasArea.focus();
    await page.keyboard.press('ControlOrMeta+z');
    await expect.poll(() => korean2.getAttribute('aria-label')).toMatch(/to 00:00:10:00/);
    await page.getByRole('button', { name: /^Snap/ }).click();
    expect(await page.getByRole('button', { name: /^Snap/ }).getAttribute('aria-pressed'), 'snapping is on again').toBe('true');
    results.measure('8', 'trim with snapping off, 4 px past the playhead', unsnapped.replace(/^.*, /, ''));

    // Rebind Split to Ctrl+B in Settings: S then does nothing, Ctrl+B splits.
    await page.getByRole('button', { name: 'Settings (Ctrl+,)' }).click();
    await page.getByRole('table', { name: 'Keyboard shortcuts' }).waitFor();
    await page.getByRole('button', { name: 'Change shortcut for Split clip at playhead' }).click();
    await page.getByRole('button', { name: /^Recording new shortcut for Split clip at playhead/ }).waitFor();
    await page.keyboard.press('ControlOrMeta+b');
    await page.locator('[data-action="timeline.split"]').getByText('Control plus B').waitFor();
    await page.getByRole('button', { name: 'Open editor' }).click();
    await page.getByRole('heading', { level: 1, name: 'Editor' }).waitFor();
    await page.getByRole('treeitem', { name: new RegExp(pack.text.km.slice(0, 4)) }).first().click();
    await seekTo(page, 3);
    await canvasArea.focus();
    const khmerClips = () => page.locator(`[aria-label^="Clip of “${pack.text.km.slice(0, 4)}"]`);
    expect(await khmerClips().count()).toBe(1);
    await page.keyboard.press('s');
    await page.waitForTimeout(500);
    expect(await khmerClips().count(), 'S no longer splits').toBe(1);
    await page.keyboard.press('ControlOrMeta+b');
    await expect.poll(() => khmerClips().count()).toBe(2);
    results.measure('8', 'front character at 3 s', `${first[0]} → ${first[1]} → ${first[0]} → ${first[1]}`, undefined, 'drag, Undo, Redo');
  });

  it('step 9: I and O set the range, Preview loops it, Export opens on it, and Alt+X returns Export to the whole project (TIME-04, EXPORT-03)', async () => {
    const { page } = L!;
    // MVP_SCOPE §4 step 9 sets I at 00:03:00 and O at 00:12:00. This scenario's scene is 10 s long (the owner chose
    // 3 s to 9 s, 2026-12-15), so the range is 00:03:00 to 00:09:00; the 12 s end is NOT VERIFIED.
    const canvasArea = page.getByRole('application', { name: /Canvas/ });
    await seekTo(page, 3);
    await expect.poll(() => page.getByTestId('timecode').innerText()).toContain('00:00:03:00');
    await canvasArea.focus();
    await page.keyboard.press('i');
    // O includes the playhead's frame, so the out point goes on frame 269 (a quarter into it, whether the ruler rounds or floors).
    await seekTo(page, 269.25 / 30 - 0.5 / 80);
    await canvasArea.focus();
    await page.keyboard.press('o');
    await expect(page.getByTestId('range-label').innerText()).resolves.toContain('00:00:03:00 – 00:00:09:00');
    results.notVerified('9', 'range end at 00:12:00 (MVP_SCOPE §4)', 'the scenario scene is 10 s; 00:09:00 was used by the owner’s decision');

    // Preview loops the range: from 8 s, the playhead passes 9 s, wraps to 3 s and never leaves the range.
    await seekTo(page, 8);
    await page.getByRole('banner').getByRole('link', { name: 'Preview' }).click(); // the header's, not the Workflow bar step (DEV-056)
    await page.getByTestId('preview-canvas').waitFor();
    await page.getByTestId('scrub-bar').focus();
    await page.keyboard.press('l');
    await expect(page.getByTestId('preview-range').innerText()).resolves.toBe('Range 00:00:03:00 – 00:00:09:00, looping');
    await page.getByRole('button', { name: 'Play (Space)' }).click();
    const seen: number[] = [];
    for (let i = 0; i < 40; i++) {
      seen.push(frameOf(await page.getByTestId('preview-timecode').innerText()));
      await page.waitForTimeout(100);
    }
    await page.getByRole('button', { name: 'Pause (Space)' }).click();
    expect(Math.min(...seen), 'the playhead stays at or after 3 s').toBeGreaterThanOrEqual(3 * FPS - 1);
    expect(Math.max(...seen), 'the playhead stays before 9 s').toBeLessThan(9 * FPS);
    expect(Math.max(...seen), 'it reached the end of the range').toBeGreaterThan(8.5 * FPS);
    const top = seen.indexOf(Math.max(...seen));
    expect(seen.slice(top).some((f) => f < 6 * FPS), 'it wrapped back into the range').toBe(true);
    await page.getByRole('link', { name: 'Back to editor' }).click();
    await page.getByRole('heading', { level: 1, name: 'Editor' }).waitFor();

    // Export opens on the range, with the custom range's fields (DEV-111, EXPORT-03 AC1); Alt+X in Export returns it to
    // Entire project (MVP_SCOPE §4 step 9); Alt+X in the editor clears the project's range and Export opens on the whole project.
    const openExport = async () => {
      await page.getByRole('button', { name: 'Export', exact: true }).click();
      const dialog = page.getByRole('dialog', { name: 'Export video' });
      // These checks read 1080p sizes; Export starts with YouTube 2K (DD-42).
      await dialog.getByRole('radio', { name: /^YouTube 16:9/ }).click();
      await dialog.getByText('Ready to export.').waitFor();
      return dialog;
    };
    const closeExport = async () => {
      await page.keyboard.press('Escape');
      await page.getByRole('dialog', { name: 'Export video' }).waitFor({ state: 'hidden' });
    };
    const dialog = await openExport();
    expect(await dialog.getByLabel('Range').inputValue(), 'Export opens on the custom range').toBe('inout');
    expect(await dialog.getByLabel('Start').inputValue(), 'the custom range starts at 00:03:00').toBe('00:00:03:00');
    const endField = await dialog.getByLabel('End').inputValue();
    results.measure('9', 'Export custom range fields', `${await dialog.getByLabel('Start').inputValue()} to ${endField}`, undefined, 'edited in Export (DEV-111)');
    expect(endField, 'the custom range ends at 00:09:00 (out point 00:00:08:29 is inclusive)').toMatch(/^00:00:(09:00|08:29)$/);
    expect(await dialog.getByTestId('export-summary').innerText()).toBe('6.00 s · 180 frames at 30 fps · 1920×1080');
    await snap('step-09-export-custom-range');
    await dialog.getByLabel('Start').focus();
    await page.keyboard.press('Alt+x');
    await expect.poll(() => dialog.getByLabel('Range').inputValue(), { message: 'Alt+X in Export returns it to Entire project' }).toBe('project');
    expect(await dialog.getByTestId('export-summary').innerText()).toBe('10.00 s · 300 frames at 30 fps · 1920×1080');
    results.measure('9', 'Alt+X in Export', 'Entire project, 10.00 s · 300 frames');
    await snap('step-09-export-entire-project');
    await closeExport();
    await canvasArea.focus();
    await page.keyboard.press('Alt+x');
    await expect(page.getByTestId('range-label').innerText()).resolves.toBe('No range');
    const again = await openExport();
    expect(await again.getByLabel('Range').inputValue()).toBe('project');
    expect(await again.getByTestId('export-summary').innerText()).toBe('10.00 s · 300 frames at 30 fps · 1920×1080');
    await closeExport();
  });

  it('step 10: Ctrl+S, quit and reopen restores everything; an edit, a kill and a relaunch offer recovery (PROJ-03, PROJ-04)', async () => {
    const snapshot = async () => {
      const { page } = L!;
      await page.getByTestId('timeline').waitFor();
      return {
        layers: (await page.getByRole('treeitem').allInnerTexts()).map((t) => t.trim()),
        clips: (await page.locator('[data-clip]').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label') ?? ''))).sort(),
        audio: (await page.locator('[data-audio-clip]').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label') ?? ''))).sort(),
        range: await page.getByTestId('range-label').innerText(),
      };
    };
    const openFilm = async (page: Page) => {
      await page.getByRole('button', { name: `Open ${NAME}` }).click();
      await page.getByRole('heading', { level: 1, name: 'Editor' }).waitFor();
    };
    const canvasArea = L!.page.getByRole('application', { name: /Canvas/ });
    await canvasArea.focus();
    await L!.page.keyboard.press('ControlOrMeta+s');
    await L!.page.locator('[data-save-state="saved"]').waitFor();
    const before = await snapshot();
    expect(before.layers.length, 'layers before the quit: Camera, two characters and two text lines').toBe(5);
    expect(before.audio, 'audio clips before the quit').toHaveLength(2);
    const projectId = readProject().project.id;

    // Quit the way a person does (the project is saved, so there is no question) and open it again.
    await L!.app.close();
    await start({ MS_AUTOSAVE_SECONDS: '5' });
    await openFilm(L!.page);
    expect(await snapshot(), 'everything is restored after a quit and reopen').toEqual(before);

    // An edit that is not saved, then a kill. The recovery copy must be at most one autosave interval (5 s here) behind.
    await L!.page.getByRole('navigation', { name: 'Editor panels' }).getByRole('button', { name: 'Text', exact: true }).click();
    await L!.page.getByRole('button', { name: 'Add title text' }).click();
    const edited = Date.now();
    await L!.page.locator('[data-save-state="unsaved"]').waitFor();
    const meta = path.join(userData, 'recovery', projectId, 'meta.json');
    const end = Date.now() + 15_000;
    while (!existsSync(meta) && Date.now() < end) await new Promise((r) => setTimeout(r, 100));
    expect(existsSync(meta), 'the app wrote a recovery copy').toBe(true);
    const lag = Date.now() - edited;
    results.measure('10', 'edit to recovery copy', lag, 'ms', 'autosave interval 5 s (MS_AUTOSAVE_SECONDS), plus timing slack of 3 s');
    expect(lag).toBeLessThan(5_000 + 3_000);
    await killApp(L!.app);

    await start();
    await openFilm(L!.page);
    await L!.page.getByRole('heading', { name: 'Recover unsaved changes?' }).waitFor();
    await L!.page.getByRole('button', { name: 'Recover' }).click();
    await L!.page.getByRole('heading', { name: 'Recover unsaved changes?' }).waitFor({ state: 'hidden' });
    const after = await snapshot();
    expect(after.layers.length, 'the unsaved layer came back').toBe(before.layers.length + 1);
    expect(after.layers.slice(1), 'the other layers are as they were').toEqual(expect.arrayContaining(before.layers.slice(1)));
    expect(after.audio).toEqual(before.audio);
  });

  it.skipIf(!FFMPEG)('step 11: exports H.264 MP4 at 1080p30, same task in the popover and the Export Manager, cancel at 50 % and restart; step 12 verifies the file: size, rate, length, audio onsets, text and camera (EXPORT-01 to EXPORT-04, TASK-01, TASK-03, SYS-04)', async () => {
    const { page } = L!;
    const outFile = path.join(OUT ? path.join(OUT, 'export') : path.join(root, 'out'), 'Kafka lesson.mp4');
    mkdirSync(path.dirname(outFile), { recursive: true });
    // Step 10 left the layer that the recovery test added: take it away, so it does not cover the lines checked below.
    const known = [/^Camera/, /^Alex/, /^Mia/, new RegExp(`^${pack.text.km.slice(0, 4)}`), new RegExp(`^${pack.text.ko.slice(0, 4)}`)];
    const extra = (await page.getByRole('treeitem').allInnerTexts()).map((t) => t.trim()).filter((t) => !known.some((k) => k.test(t)));
    expect(extra, 'the one layer the recovery test added').toHaveLength(1);
    await page.getByRole('treeitem', { name: extra[0]! }).first().click();
    await page.getByRole('application', { name: /Canvas/ }).focus();
    await page.keyboard.press('Delete');
    await expect.poll(async () => (await page.getByRole('treeitem').allInnerTexts()).length).toBe(5);
    await page.keyboard.press('ControlOrMeta+s');
    await page.locator('[data-save-state="saved"]').waitFor();
    const doc = readProject();

    await stubSave(L!.app, outFile);
    await page.getByRole('button', { name: 'Export', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Export video' });
    // These checks read 1080p pixels; Export starts with YouTube 2K (DD-42).
    await dialog.getByRole('radio', { name: /^YouTube 16:9/ }).click();
    await dialog.getByText('Ready to export.').waitFor();
    expect(await dialog.getByLabel('Range').inputValue()).toBe('project');
    const t0 = performance.now();
    await dialog.getByRole('button', { name: 'Export now' }).click();
    await page.getByText('Export started').waitFor();

    // The editor's task popover and the Export Manager show the same name, status and progress (TASK-03, DEV-111).
    const percentOf = async (row: import('playwright').Locator) => Number(await row.getByRole('progressbar').getAttribute('aria-valuenow'));
    await page.getByRole('button', { name: /^Tasks/ }).click();
    const popRow = page.getByRole('dialog', { name: 'Tasks' }).locator('[data-task][data-status="running"]');
    await popRow.waitFor();
    await until(async () => (await percentOf(popRow)) >= 10, 120_000, 'the export reaches 10 %');
    const popName = (await popRow.locator('span').first().innerText()).trim();
    const popPct = await percentOf(popRow);
    await snap('step-11-task-popover');
    await page.getByRole('dialog', { name: 'Tasks' }).getByRole('button', { name: 'Export Manager' }).click();
    await page.getByRole('heading', { level: 1, name: 'Export Manager' }).waitFor();
    const mgrRow = page.locator('[data-export-row][data-status="running"]');
    await mgrRow.waitFor();
    const mgrName = (await mgrRow.locator('span.font-semibold').first().innerText()).trim();
    const mgrPct = await percentOf(mgrRow);
    expect(mgrName, 'the Export Manager names the same export as the popover').toBe(popName);
    expect(await mgrRow.getAttribute('data-status'), 'the same status').toBe('running');
    expect(Math.abs(mgrPct - popPct), 'progress read a moment apart is about the same').toBeLessThanOrEqual(25);
    results.measure('11', 'popover and Export Manager show the same export', `“${popName}”, running, popover ${popPct} %, manager ${mgrPct} %`);
    await snap('step-11-export-manager-running');

    // Cancel at about 50 %: the partial file is removed (EXPORT-04 AC1).
    await until(async () => (await percentOf(mgrRow)) >= 50, 180_000, 'the export reaches 50 %');
    const cancelAt = await percentOf(mgrRow);
    await mgrRow.getByRole('button', { name: `Cancel ${mgrName}` }).click();
    await page.locator('[data-export-row][data-status="cancelled"]').waitFor({ timeout: 30_000 });
    await snap('step-11-export-manager-cancelled');
    await until(() => !existsSync(outFile), 10_000, 'the partial file is removed');
    expect(existsSync(outFile), 'no file after the cancel').toBe(false);
    expect(readdirSync(path.dirname(outFile)), 'no partial file beside it').toEqual([]);
    expect(cancelAt, 'cancelled at about 50 %').toBeLessThanOrEqual(80);
    results.measure('11', 'cancelled at', cancelAt, '%', 'no file or partial file left in the folder');

    // Restart: the export completes, with a toast, and the Export Manager row is done.
    const t1 = performance.now();
    await page.locator('[data-export-row][data-status="cancelled"]').getByRole('button', { name: `Retry ${mgrName}` }).click();
    await page.getByText('Export finished').first().waitFor({ timeout: 180_000 });
    const wall = Math.round(performance.now() - t1);
    await snap('step-11-export-finished-toast');
    const doneRow = page.locator('[data-export-row][data-status="done"]').first();
    await doneRow.waitFor();
    expect(await doneRow.locator('span.font-semibold').first().innerText()).toBe(mgrName);
    await snap('step-11-export-manager-done');
    results.measure('11', 'export wall clock, whole project 10 s at 1080p30, the restarted run', wall, 'ms', `${process.platform}; threshold from TE-07 not set; the first run took ${Math.round(t1 - t0)} ms to the cancel, with the page changes`);
    results.measure('11', 'export row after the restart', (await doneRow.innerText()).replace(/\s+/g, ' ').trim());
    results.measure('11', 'completion toast', 'Export finished', undefined, 'shown when the restarted export completed');
    await page.getByRole('button', { name: 'Open editor' }).click();
    await page.getByRole('heading', { level: 1, name: 'Editor' }).waitFor();
    expect(existsSync(outFile)).toBe(true);

    // Step 12: the file measures 1920×1080, 30 fps, as long as the scene, with an AAC audio stream.
    const info = probe(FFPROBE!, outFile);
    if (OUT) writeFileSync(path.join(OUT, 'ffprobe.json'), JSON.stringify(info, null, 2));
    const v = info.streams.find((x) => x['codec_type'] === 'video')!;
    const a = info.streams.find((x) => x['codec_type'] === 'audio')!;
    expect([v['codec_name'], v['width'], v['height'], v['r_frame_rate'], v['pix_fmt']]).toEqual(['h264', 1920, 1080, '30/1', 'yuv420p']);
    expect(Number(v['nb_frames'])).toBe(300);
    expect(Math.abs(Number(info.format.duration) - 10) * FPS, 'length against 10 s, in frames').toBeLessThanOrEqual(1);
    expect([a['codec_name'], a['sample_rate'], a['channels']]).toEqual(['aac', '48000', 2]);
    results.measure('12', 'file', `${v['width']}×${v['height']} ${v['r_frame_rate']} ${info.format.duration} s, ${(Number(info.format.size) / 1e6).toFixed(2)} MB`);
    results.notVerified('12', 'length 15 s ± 1 frame (MVP_SCOPE §4)', 'the scenario scene is 10 s; the file matches the 10 s scene within 1 frame');

    // Audio: the first burst of each line starts within one frame of its clip start plus the burst's offset in the file.
    const samples = decodeAudio(FFMPEG!, outFile);
    const heard = onsetsOf(samples, 48000, 0.05, 0.12);
    const want = pack.audio.flatMap((l, i) => l.onsets.map((o) => LINE_AT_SEC[i]! + o));
    results.measure('12', 'onsets heard in the export', heard.map((t) => t.toFixed(3)).join(', '), 's', `expected ${want.map((t) => t.toFixed(3)).join(', ')}`);
    expect(heard.length, 'one burst for each onset in the pack').toBe(want.length);
    const firsts = [0, pack.audio[0]!.onsets.length];
    for (const [i, idx] of firsts.entries()) {
      const off = (heard[idx]! - want[idx]!) * FPS;
      results.measure('12', `${pack.audio[i]!.file} first onset, export against the clip start`, Math.round(off * 100) / 100, 'frames');
      expect(Math.abs(off), `${pack.audio[i]!.file} first onset`).toBeLessThanOrEqual(1);
    }
    for (const [i, t] of heard.entries()) expect(Math.abs(t - want[i]!) * FPS, `onset ${i}`).toBeLessThanOrEqual(1);

    // Text: at frame 0 the camera is level, and both lines are drawn with the bundled faces, 1:1: the same ink size
    // as the browser's own rendering, and the same glyphs (ink overlap).
    const frame0 = decodeFrameN(FFMPEG!, outFile, 0);
    const gray = grayOf(frame0, 1920, 1080);
    for (const l of [{ name: 'Khmer', value: pack.text.km, family: 'Noto Sans Khmer', y: 120 }, { name: 'Korean', value: pack.text.ko, family: 'Noto Sans KR', y: 960 }]) {
      const ref = await referenceInk(page, `56px "${l.family}"`, l.value);
      const band = inkBox(gray, BG, l.y - 120, l.y + 120);
      expect(band, `${l.name}: ink in the frame`).not.toBeNull();
      const got = crop(gray, band!, BG);
      const iou = inkIoU(got, ref.gray, BG);
      results.measure('12', `${l.name} text in the exported frame`, `ink ${band!.w}×${band!.h}, reference ${ref.gray.w - 8}×${ref.gray.h - 8}, overlap ${iou.toFixed(3)}`);
      expect(Math.abs(band!.w - (ref.gray.w - 8)), `${l.name}: width`).toBeLessThanOrEqual(2);
      expect(Math.abs(band!.h - (ref.gray.h - 8)), `${l.name}: height`).toBeLessThanOrEqual(2);
      expect(iou, `${l.name}: same glyphs`).toBeGreaterThan(0.75);
    }
    results.notVerified('12', 'text read by a native reader (ANIM-05 AC2)', 'no native reader is named');

    // Camera: at four times, each character part is where the evaluator puts it and shows its colour in the exported
    // frame, and the same points show the colour in the Camera view (CAM-02 AC1: the Camera view shows the exported framing).
    await page.getByRole('group', { name: 'Canvas view' }).getByRole('button', { name: 'Camera' }).click();
    await page.mouse.click(0, 0);
    let both = 0;
    const farthest: number[] = [];
    for (const seconds of [0.5, 1.5, 3, 4]) {
      const frame = Math.round(seconds * FPS);
      const tick = Math.round((frame * TIMEBASE) / FPS);
      await seekTo(page, seconds);
      expect(frameOf(await page.getByTestId('timecode').innerText()), `Camera view at ${seconds} s`).toBe(frame);
      await page.waitForTimeout(400);
      const shot = await screenRgb(L!.app, page.getByTestId('stage-canvas'));
      const k = shot.w / 1920;
      const exported = decodeFrameN(FFMPEG!, outFile, frame);
      for (const p of partSamples(doc, tick)) {
        const e = (Math.round(p.y) * 1920 + Math.round(p.x)) * 3;
        const gotExport = [exported[e]!, exported[e + 1]!, exported[e + 2]!];
        const o = (Math.round(p.y * k) * shot.w + Math.round(p.x * k)) * 3;
        const gotView = [shot.rgb[o]!, shot.rgb[o + 1]!, shot.rgb[o + 2]!];
        expect(gotExport.every((c, j) => Math.abs(c - p.want[j]!) <= 40), `${seconds} s ${p.name} in the export: ${gotExport} not ${p.want}`).toBe(true);
        const apart = Math.max(...gotView.map((c, j) => Math.abs(c - gotExport[j]!)));
        farthest.push(apart);
        expect(apart, `${seconds} s ${p.name}: Camera view ${gotView} against export ${gotExport}`).toBeLessThanOrEqual(40);
        both++;
      }
    }
    expect(both, 'part points compared').toBeGreaterThanOrEqual(20);
    results.measure('12', 'camera framing, Camera view against the export', `${both} points, largest colour difference ${Math.max(...farthest)}`, undefined, 'per channel, 0 to 255');
    // CHAR-03 AC2: at 1.5 s Alex's face is Happy and her mouth open (keys at 1.0 s and 1.4 s). The export, Preview and the
    // evaluator agree on the part images there. Preview is scrubbed to frame 45 with the arrow key.
    const at45 = partSamples(doc, Math.round((45 * TIMEBASE) / FPS));
    const names = at45.map((q) => q.name);
    expect(at45.length, 'part points compared at 1.5 s (13 when this was written)').toBeGreaterThanOrEqual(10);
    expect(names, 'the open mouth is among the points at 1.5 s').toContain('alex-mouth-ai.png');
    expect(names, 'the Happy face is among the points at 1.5 s').toContain('alex-face-happy.png');
    expect(names, 'Mia is still on her Neutral face').not.toContain('mia-face-happy.png');
    await page.getByRole('banner').getByRole('link', { name: 'Preview' }).click(); // the header's, not the Workflow bar step (DEV-056)
    const previewCanvas = page.getByTestId('preview-canvas');
    await previewCanvas.waitFor();
    await until(async () => (await previewCanvas.evaluate((c: HTMLCanvasElement) => c.width)) === 1920);
    await page.getByTestId('scrub-bar').focus();
    await page.keyboard.press('Home');
    for (let i = 0; i < 45; i++) await page.keyboard.press('ArrowRight');
    await expect.poll(() => page.getByTestId('preview-timecode').innerText().then(frameOf)).toBe(45);
    await page.waitForTimeout(400);
    const previewShot = await screenRgb(L!.app, previewCanvas);
    const pk = previewShot.w / 1920;
    const exported45 = decodeFrameN(FFMPEG!, outFile, 45);
    for (const q of at45) {
      const e = (Math.round(q.y) * 1920 + Math.round(q.x)) * 3;
      const o = (Math.round(q.y * pk) * previewShot.w + Math.round(q.x * pk)) * 3;
      const inExport = [exported45[e]!, exported45[e + 1]!, exported45[e + 2]!];
      const inPreview = [previewShot.rgb[o]!, previewShot.rgb[o + 1]!, previewShot.rgb[o + 2]!];
      expect(inExport.every((c, j) => Math.abs(c - q.want[j]!) <= 40), `1.5 s ${q.name} in the export: ${inExport} not ${q.want}`).toBe(true);
      expect(inPreview.every((c, j) => Math.abs(c - q.want[j]!) <= 40), `1.5 s ${q.name} in Preview: ${inPreview} not ${q.want}`).toBe(true);
    }
    results.measure('12', 'part images at 1.5 s the same in the export, Preview and the evaluator', at45.length, 'points', 'includes the Happy face and the open mouth');

    // CAM-02 AC2: the safe areas are the same share of the frame in the editor and in Preview.
    const share = (selector: string) =>
      page.evaluate((sel) => {
        const out: Record<string, number> = {};
        for (const el of Array.from(document.querySelectorAll(sel))) {
          const svg = el.closest('svg')!;
          const vb = svg.viewBox.baseVal;
          const box = (el as SVGGraphicsElement).getBBox();
          out[el.getAttribute('data-safe-area')!] = Math.round((box.width / vb.width) * 1000) / 1000;
        }
        return out;
      }, selector);
    await page.getByRole('button', { name: 'Safe areas' }).click();
    const inPreviewShare = await share('[data-safe-area]');
    await page.getByRole('link', { name: 'Back to editor' }).click();
    await page.getByRole('heading', { level: 1, name: 'Editor' }).waitFor();
    const safeButton = page.getByRole('button', { name: 'Safe areas' });
    if ((await safeButton.getAttribute('aria-pressed')) !== 'true') await safeButton.click();
    await page.getByTestId('stage-overlay').waitFor();
    const inEditorShare = await share('[data-safe-area]');
    await safeButton.click();
    expect(Object.keys(inEditorShare).sort(), 'two guides in the editor').toEqual(['0.9', '0.93']);
    expect(inEditorShare, 'the editor and Preview draw the same guides').toEqual(inPreviewShare);
    results.measure('12', 'safe areas, share of the frame in the editor and in Preview', JSON.stringify(inEditorShare));

    // The camera move is visible: with its keys taken out, the same part is drawn somewhere else at 4 s.
    const still = structuredClone(doc);
    for (const l of Object.values(still.entities.layers)) if (l.kind === 'camera') l.anim = {};
    const moved = partSamples(doc, 4 * TIMEBASE).find((q) => q.name === 'alex-torso.png');
    const level = partSamples(still, 4 * TIMEBASE).find((q) => q.name === 'alex-torso.png');
    expect(moved && level, 'Alex torso is on screen at 4 s with and without the camera move').toBeTruthy();
    const shift = Math.hypot(moved!.x - level!.x, moved!.y - level!.y);
    results.measure('12', 'camera move at 4 s: Alex torso shifts by', Math.round(shift), 'px', 'against the same scene with the camera keys removed');
    expect(shift).toBeGreaterThan(50);
  });

  it('made no request outside the app: not the renderer, not the main process, not any socket of the app or FFmpeg (MODEL-04 AC1)', async () => {
    const outside = requests.filter((u) => !/^(app|ms-media|devtools|data|blob):/.test(u));
    expect(outside, 'renderer requests outside the app').toEqual([]);
    const main = readMainEvents(mainNetLog);
    results.measure('network', 'main process events (requests, connects, DNS lookups, http calls)', main.length, undefined, `${main.filter((e) => !isLocalEvent(e)).length} not local`);
    expect(main.filter((e) => !isLocalEvent(e)), 'main-process network events that leave the machine').toEqual([]);
    if (nettop) {
      nettopSummary = await nettop.stop();
      const n = nettopSummary;
      results.measure('network', 'nettop: samples, watched pids, processes with sockets, connected sockets, not local', `${n.samples}, ${n.watchedPids}, ${n.processes.length}, ${n.sockets.length}, ${n.nonLocal.length}`, undefined, 'macOS nettop, once a second, the app’s process tree and FFmpeg');
      expect(n.samples, 'nettop sampled the run').toBeGreaterThan(10);
      expect(n.watchedPids, 'the app’s process tree was found (main, renderer, GPU, network, utility)').toBeGreaterThan(3);
      expect(n.nonLocal, 'sockets to a non-local address').toEqual([]);
    } else results.notVerified('network', 'nettop capture (TC-005)', 'not a recorded run: set MS_SCENARIO_OUT');
  });
});
