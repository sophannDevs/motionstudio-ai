// DEV-190: the Phase 12 controls of DEV-182 to DEV-186 in the built app, which the unit and dom tests could not show:
// a real pointer drag on the ease graph (ANIM-08), the ease shapes and the bounce bake (ANIM-09), key copy, paste and
// scale with real shortcuts (TIME-08), pose copy and paste drawn on the real canvas (CHAR-09), and the six presets in
// the Library (a really running preview) and in the Inspector (ANIM-10). Every result is saved with Mod+S and read back
// with the project parser. The tests run in order and share one project. No FFmpeg is needed and nothing is exported.
// Playwright sends key presses to the page, so they skip the native menu: whether macOS gives Cmd+C to the page first
// is not tested here (P12_E2E_PLAN §5). Screenshots of the new controls go to a temporary folder, for a person to look at.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { Locator, Page } from 'playwright';
import { launch, removeDir, stubDialogs, tempDir, type Launched } from './helpers';
import { createProject, screenRgb, seekTo, until } from './support/ui';
import { png } from '../test/support/images';
import { PART_IMAGES, addCharacterLayer, cutoutCharacter, type PartImageName } from '../test/support/rig';
import { EASE_SHAPES, addImageLayer } from '../src/shared/commands';
import { TIMEBASE, parseProjectText, type ProjectDocument } from '../src/shared/schema';

const root = tempDir('ms-e2e-p12-');
const userData = path.join(root, 'user');
const projectsDir = path.join(root, 'projects');
const mediaDir = path.join(root, 'media');
const projectFile = path.join(projectsDir, 'Phase 12.msproj', 'project.json');
/** Screenshots of the new controls, kept for a person to look at; not asserted and not deleted with the project. */
const shotsDir = path.join(tmpdir(), 'ms-e2e-phase12-screenshots');
const S = (s: number) => Math.round(s * TIMEBASE);
const BLUE = [40, 60, 220] as const;
const GREEN = [40, 180, 60] as const;
let L: Launched | undefined;

type Layer = ProjectDocument['entities']['layers'][string];
const readProject = (): ProjectDocument => {
  const r = parseProjectText(readFileSync(projectFile, 'utf8'));
  if (!r.ok) throw new Error(`project.json is not valid: ${r.reason} ${JSON.stringify(r.problems ?? [])}`);
  return r.document;
};
const layerOf = (doc: ProjectDocument, name: string): Layer => Object.values(doc.entities.layers).find((l) => l.name === name)!;
const canvas = (page: Page) => page.getByRole('application', { name: /Canvas/ });
const inspector = (page: Page) => page.getByRole('complementary', { name: 'Inspector' });
const timecode = (page: Page) => page.getByTestId('timecode').innerText();
const key = (id: string, t: number, value: number, ease: 'linear' = 'linear') => ({ id, t, value, ease });
const near = (c: readonly number[], want: readonly number[]) => c.every((v, i) => Math.abs(v - want[i]!) <= 24);

/** Saves with Mod+S and reads the file until `ok` holds (the save is asynchronous). */
async function saved(page: Page, ok: (d: ProjectDocument) => boolean = () => true): Promise<ProjectDocument> {
  let doc = readProject();
  let last = 0;
  await until(async () => {
    // A command can finish a moment after the key press that started it, so save again until the file shows it.
    if (Date.now() - last > 700) {
      last = Date.now();
      await canvas(page).focus();
      await page.keyboard.press('ControlOrMeta+s');
    }
    doc = readProject();
    return ok(doc);
  }, 10_000, 'the saved project');
  return doc;
}
const undo = async (page: Page) => {
  await canvas(page).focus();
  await page.keyboard.press('ControlOrMeta+z');
};
async function shot(name: string, target: Locator) {
  mkdirSync(shotsDir, { recursive: true });
  await target.screenshot({ path: path.join(shotsDir, `${name}.png`) });
}
/** The colour at a fraction of the stage canvas. */
async function pixel(fx: number, fy: number): Promise<[number, number, number]> {
  const g = await screenRgb(L!.app, L!.page.getByTestId('stage-canvas'));
  const i = (Math.floor(fy * (g.h - 1)) * g.w + Math.floor(fx * (g.w - 1))) * 3;
  return [g.rgb[i]!, g.rgb[i + 1]!, g.rgb[i + 2]!];
}
const keyButton = (page: Page, layer: string, t: number) => page.locator(`[data-track="${layer}"] [data-key-time="${t}"]`);
const layerKeyTimes = (page: Page, layer: string) => page.locator(`[data-track="${layer}"] [data-key-time]`).evaluateAll((els) => els.map((e) => Number(e.getAttribute('data-key-time'))));
/** Waits for a message to be shown; the same words can also be in a hidden tooltip. */
const visibleText = (page: Page, text: string) =>
  until(async () => {
    for (const e of await page.getByText(text).all()) if (await e.isVisible()) return true;
    return false;
  }, 10_000, `“${text}” shown`);
const tree = (page: Page, name: string) => page.getByRole('treeitem').filter({ hasText: new RegExp(`^${name}$`) });

beforeAll(async () => {
  for (const d of [userData, projectsDir, mediaDir]) mkdirSync(d, { recursive: true });
  const files: string[] = [];
  for (const [name, img] of Object.entries(PART_IMAGES)) {
    files.push(path.join(mediaDir, `${name}.png`));
    writeFileSync(files.at(-1)!, png(img.w, img.h, [...img.rgb, 255] as [number, number, number, number]));
  }
  for (const [name, rgb] of [['blue', BLUE], ['green', GREEN]] as const) {
    files.push(path.join(mediaDir, `${name}.png`));
    writeFileSync(files.at(-1)!, png(200, 200, [...rgb, 255]));
  }
  L = await launch({ userData });
  await stubDialogs(L.app, { folder: projectsDir, files });
});
afterAll(async () => {
  await L?.exit();
  removeDir(root);
});

describe('the Phase 12 controls in the desktop app', () => {
  it('imports the images, then opens a project with a keyed object, a static object, and a character with a twin', async () => {
    let { page } = L!;
    await createProject(page, 'Phase 12');
    await page.getByRole('button', { name: 'Import', exact: true }).click();
    await page.getByText(`Imported ${Object.keys(PART_IMAGES).length + 2} images`).waitFor();
    await page.keyboard.press('ControlOrMeta+s');
    await page.locator('[data-save-state="saved"]').waitFor();
    await L!.app.close();

    const doc = readProject();
    const assets = {} as Record<PartImageName, string>;
    const asset = (name: string) => Object.values(doc.entities.assets).find((a) => a.name === `${name}.png`)!;
    for (const a of Object.values(doc.entities.assets)) assets[a.name.replace('.png', '') as PartImageName] = a.id;
    const span = { start: 0, duration: S(10) };
    // "blue" moves from x 960 to 1560 over 2 s; "green" is still, for the presets.
    addImageLayer({ id: 'blue', clipId: 'Cblue', kind: 'object', asset: asset('blue'), span })(doc as never);
    addImageLayer({ id: 'green', clipId: 'Cgreen', kind: 'object', asset: asset('green'), span })(doc as never);
    doc.entities.layers.blue!.name = 'blue';
    doc.entities.layers.blue!.base.y = 260;
    doc.entities.layers.blue!.anim.x = { keys: [key('b1', 0, 960), key('b2', S(2), 1560)] };
    doc.entities.layers.green!.base.y = 800;
    addCharacterLayer(doc, cutoutCharacter('alex', 'Alex', assets), { x: 500, y: 540 }, {
      'part.alex_arm.rotation': { keys: [key('r0', 0, 0), key('r1', S(1), 100)] },
    });
    const twin = structuredClone(doc.entities.layers.L_alex!);
    twin.id = 'L_alex2';
    twin.name = 'Alex 2';
    twin.anim = {};
    twin.base = { ...twin.base, x: 1200 };
    doc.entities.layers.L_alex2 = twin;
    doc.order.visualRoot.push('L_alex2');
    doc.entities.clips.C_alex2 = { id: 'C_alex2', layerId: 'L_alex2', start: 0, duration: S(10) };
    addCharacterLayer(doc, cutoutCharacter('mia', 'Mia', assets), { x: 1750, y: 540 });
    writeFileSync(projectFile, JSON.stringify(doc, null, 2));
    expect(parseProjectText(readFileSync(projectFile, 'utf8')).ok).toBe(true);

    L = await launch({ userData });
    page = L.page;
    await page.getByRole('button', { name: 'Open Phase 12' }).click();
    await page.getByRole('heading', { level: 1, name: 'Editor' }).waitFor();
    await until(async () => (await page.getByText('Starting the canvas').count()) === 0);
    await tree(page, 'blue').waitFor();
  });

  // ---- DEV-183 and DEV-184: the ease graph, the shapes and the bake ----

  it('a real mouse drag on a curve handle makes a custom ease as one undo step (ANIM-08)', async () => {
    const { page } = L!;
    await tree(page, 'blue').click();
    await keyButton(page, 'blue', 0).click();
    const select = page.getByLabel(/^Ease to the next keyframe/);
    await select.waitFor();
    expect(await select.inputValue()).toBe('linear');
    const handle = page.getByRole('slider', { name: 'Curve handle 1' });
    await handle.scrollIntoViewIfNeeded();
    const h = (await handle.boundingBox())!;
    await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2);
    await page.mouse.down();
    await page.mouse.move(h.x + h.width / 2 + 50, h.y + h.height / 2 - 30, { steps: 8 });
    await page.mouse.up();
    await expect.poll(() => select.inputValue()).toBe('custom');
    await shot('ease-graph-custom', page.getByRole('group', { name: 'Easing curve' }));
    const doc = await saved(page, (d) => typeof layerOf(d, 'blue').anim.x!.keys[0]!.ease === 'object');
    const ease = layerOf(doc, 'blue').anim.x!.keys[0]!.ease as { bezier: number[] };
    expect(ease.bezier).toHaveLength(4);
    expect(ease.bezier.every((v) => Number.isFinite(v))).toBe(true);
    await undo(page);
    await expect.poll(() => select.inputValue()).toBe('linear');
  });

  it('a handle moves with the arrow keys, the number fields follow, and the steps merge into one undo (ANIM-08 AC4)', async () => {
    const { page } = L!;
    const select = page.getByLabel(/^Ease to the next keyframe/);
    // A custom curve shows the four number fields; start one from the current shape.
    await select.selectOption('custom');
    const x1 = page.getByLabel('x1', { exact: true });
    const before = await x1.inputValue();
    await page.getByRole('slider', { name: 'Curve handle 1' }).focus();
    for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowRight');
    await expect.poll(() => x1.inputValue()).not.toBe(before);
    const after = Number(await x1.inputValue());
    expect(after).toBeCloseTo(Number(before) + 0.03, 2);
    await undo(page);
    // One undo undoes the three presses; a second undoes picking "Custom curve".
    await expect.poll(async () => Number(await x1.inputValue())).toBeCloseTo(Number(before), 2);
    await undo(page);
    await expect.poll(() => select.inputValue()).toBe('linear');
  });

  it('the ease select offers the Shapes, and Back out is saved as its curve (ANIM-09 AC1)', async () => {
    const { page } = L!;
    const select = page.getByLabel(/^Ease to the next keyframe/);
    const shapes = await select.locator('optgroup[label="Shapes"] option').allInnerTexts();
    expect(shapes).toEqual(['Back in', 'Back out', 'Back in-out']);
    await select.selectOption('backOut');
    const back = EASE_SHAPES.find((s) => s.id === 'backOut')!;
    const doc = await saved(page, (d) => JSON.stringify(layerOf(d, 'blue').anim.x!.keys[0]!.ease) === JSON.stringify({ bezier: [...back.bezier] }));
    expect(layerOf(doc, 'blue').anim.x!.keys[0]!.ease).toEqual({ bezier: [...back.bezier] });
    expect(await select.inputValue()).toBe('backOut');
    await undo(page);
    await expect.poll(() => select.inputValue()).toBe('linear');
  });

  it('Bake bounce adds ordinary keys that the canvas draws, and one undo removes them (ANIM-09 AC2)', async () => {
    const { page } = L!;
    const bake = page.getByRole('button', { name: 'Bake bounce as keys' });
    expect(await bake.getAttribute('aria-disabled')).toBeNull();
    await shot('bake-buttons', page.getByLabel(/^Ease to the next keyframe/).locator('xpath=ancestor::*[3]'));
    await bake.click();
    const doc = await saved(page, (d) => layerOf(d, 'blue').anim.x!.keys.length > 2);
    const keys = layerOf(doc, 'blue').anim.x!.keys;
    expect(keys.length).toBeGreaterThan(2);
    expect(keys.map((k) => k.t)).toEqual([...keys.map((k) => k.t)].sort((a, b) => a - b));
    expect([keys[0]!.t, keys[0]!.value, keys.at(-1)!.t, keys.at(-1)!.value]).toEqual([0, 960, S(2), 1560]);
    // The canvas draws a baked key where its value says: seek to one by clicking its diamond.
    const mid = keys[Math.floor(keys.length / 2)]!;
    await keyButton(page, 'blue', mid.t).click();
    await until(async () => near(await pixel(Number(mid.value) / 1920, 260 / 1080), BLUE), 10_000, 'the layer drawn at a baked key');
    await undo(page);
    const back = await saved(page, (d) => layerOf(d, 'blue').anim.x!.keys.length === 2);
    expect(layerOf(back, 'blue').anim.x!.keys.map((k) => [k.t, k.value])).toEqual([[0, 960], [S(2), 1560]]);
  });

  // ---- DEV-182: key copy, paste and scale ----

  it('Mod+C and Mod+V copy the selected keys to the playhead as ordinary keys (TIME-08 AC1)', async () => {
    const { page } = L!;
    await keyButton(page, 'blue', 0).click();
    await keyButton(page, 'blue', S(2)).click({ modifiers: ['Shift'] });
    await expect.poll(() => page.getByTestId('key-tools').innerText()).toContain('2 selected keys');
    await page.keyboard.press('ControlOrMeta+c');
    await expect.poll(() => page.getByTestId('key-tools').innerText()).toContain('2 copied');
    await seekTo(page, 3);
    await expect.poll(() => timecode(page)).toContain('00:00:03:00');
    // seekTo presses the ruler; the edit shortcuts must still reach the timeline afterwards (KI-36).
    await page.keyboard.press('ControlOrMeta+v');
    const doc = await saved(page, (d) => layerOf(d, 'blue').anim.x!.keys.length === 4);
    expect(layerOf(doc, 'blue').anim.x!.keys.map((k) => [k.t, k.value])).toEqual([[0, 960], [S(2), 1560], [S(3), 960], [S(5), 1560]]);
    await shot('key-tools', page.getByTestId('key-tools'));
  });

  it('Scale time stretches the selected keys about the first (TIME-08 AC3)', async () => {
    const { page } = L!;
    // The paste selected the keys it wrote (the 3 s and 5 s keys).
    await expect.poll(() => page.getByTestId('key-tools').innerText()).toContain('2 selected keys');
    await page.getByLabel('Scale time (%)').fill('200');
    await page.getByTestId('key-tools').getByRole('button', { name: 'Scale', exact: true }).click();
    const doc = await saved(page, (d) => layerOf(d, 'blue').anim.x!.keys.length === 4 && layerOf(d, 'blue').anim.x!.keys[3]!.t === S(7));
    expect(layerOf(doc, 'blue').anim.x!.keys.map((k) => [k.t, k.value])).toEqual([[0, 960], [S(2), 1560], [S(3), 960], [S(7), 1560]]);
  });

  it('Mod+C and Mod+V in a text field copy and paste text, not keys (DEV-182)', async () => {
    const { page } = L!;
    const field = page.getByLabel('Scale time (%)');
    await field.fill('150');
    await field.press('ControlOrMeta+a');
    await field.press('ControlOrMeta+c');
    await field.press('ControlOrMeta+v');
    expect(await field.inputValue()).toBe('150');
    expect(await layerKeyTimes(page, 'blue')).toHaveLength(4);
    const doc = await saved(page);
    expect(layerOf(doc, 'blue').anim.x!.keys).toHaveLength(4);
  });

  // ---- DEV-185: poses, drawn on the real canvas ----

  it('Copy pose, then Paste pose on the twin, gives it the same pose on the canvas, and undo removes it (CHAR-09)', async () => {
    const { page } = L!;
    await tree(page, 'Alex').click();
    await seekTo(page, 1);
    await expect.poll(() => timecode(page)).toContain('00:00:01:00');
    await canvas(page).focus();
    await page.getByRole('button', { name: 'Copy pose at the playhead' }).click();
    await visibleText(page, 'Pose copied from “Alex”');

    // Alex draws at x 500 and the twin at x 1200, 700 px to the right in the 1920 px frame.
    const similarity = async () => {
      const g = await screenRgb(L!.app, page.getByTestId('stage-canvas'));
      const at = (x: number, y: number) => {
        const i = (Math.round((y / 1080) * (g.h - 1)) * g.w + Math.round((x / 1920) * (g.w - 1))) * 3;
        return [g.rgb[i]!, g.rgb[i + 1]!, g.rgb[i + 2]!];
      };
      const bg = at(20, 20);
      let differs = 0;
      let drawn = 0;
      for (let y = 380; y <= 900; y += 8)
        for (let x = 380; x <= 800; x += 8) {
          const a = at(x, y);
          const b = at(x + 700, y);
          if (a.some((v, i) => Math.abs(v - bg[i]!) > 24)) drawn++;
          if (a.some((v, i) => Math.abs(v - b[i]!) > 24)) differs++;
        }
      return { drawn, differs };
    };
    await until(async () => (await similarity()).drawn > 100, 10_000, 'Alex drawn');
    // Before the paste the twin stands in the rest pose, so the two differ where the arm is.
    // A selection box is drawn over the canvas, so clear the selection before comparing pictures.
    const clearSelection = async () => {
      await canvas(page).focus();
      await page.keyboard.press('Escape');
      await until(async () => (await page.getByRole('treeitem', { selected: true }).count()) === 0, 5_000, 'no layer selected');
    };
    await clearSelection();
    await shot('pose-before', page.getByTestId('stage-canvas'));
    const rest = await similarity();
    expect(rest.differs).toBeGreaterThan(20);

    await tree(page, 'Alex 2').click();
    await page.getByRole('button', { name: 'Paste pose at the playhead' }).click();
    await visibleText(page, 'Paste pose onto “Alex 2”');
    await shot('pose-tools', page.getByTestId('pose-tools'));
    await clearSelection();
    await shot('pose-after', page.getByTestId('stage-canvas'));
    await until(async () => {
      const s = await similarity();
      // The twin is 700 px away, a fractional number of screen pixels, so diagonal edges differ a little (3.6 % was
      // measured on 2026-12-20): the paste must remove more than half of the rest pose's differences and leave at most 6 %.
      return s.drawn > 100 && s.differs <= s.drawn * 0.06 && s.differs <= rest.differs * 0.5;
    }, 10_000, 'the twin drawn like Alex');
    const doc = await saved(page, (d) => (layerOf(d, 'Alex 2').anim['part.alex_arm.rotation']?.keys.length ?? 0) > 0);
    expect(layerOf(doc, 'Alex 2').anim['part.alex_arm.rotation']!.keys.map((k) => [k.t, k.value])).toEqual([[S(1), 100]]);
    expect(Object.keys(doc).includes('pose')).toBe(false);

    // The Edit menu offers both.
    await page.getByRole('button', { name: 'Edit', exact: true }).click();
    const menu = page.getByRole('menu', { name: 'Edit' });
    expect(await menu.getByRole('menuitem', { name: 'Paste pose', exact: true }).count()).toBe(1);
    await page.keyboard.press('Escape');

    await undo(page);
    const gone = await saved(page, (d) => !layerOf(d, 'Alex 2').anim['part.alex_arm.rotation']);
    expect(layerOf(gone, 'Alex 2').anim['part.alex_arm.rotation']).toBeUndefined();
  });

  it('a pose pasted on another character is refused with a message and changes nothing (CHAR-09 AC3)', async () => {
    const { page } = L!;
    await tree(page, 'Mia').click();
    await page.getByRole('button', { name: 'Paste pose at the playhead' }).click();
    await visibleText(page, 'Pose not pasted');
    const doc = await saved(page);
    expect(Object.keys(layerOf(doc, 'Mia').anim)).toEqual([]);
  });

  // ---- DEV-186: the six presets ----

  it('the Library lists twelve motions, with an Emphasis filter of five and an Exit filter of three (ANIM-10, ANIM-12)', async () => {
    const { page } = L!;
    await tree(page, 'green').click();
    await page.getByRole('button', { name: 'Motion library' }).click();
    const nav = page.getByRole('navigation', { name: 'Motion categories' });
    await nav.waitFor();
    const counts = (await nav.getByRole('button').allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').trim());
    expect(counts).toEqual(['All motions 12', 'Entrance 3', 'Exit 3', 'Emphasis 5', 'Custom motion 1']);
    await nav.getByRole('button', { name: /Emphasis/ }).click();
    const names = (await page.getByRole('list', { name: 'Motions' }).getByRole('button').allTextContents()).map((t) => t.trim());
    expect(names.map((n) => /Spin|Pulse|Shake|Float|Wave/.exec(n)?.[0])).toEqual(['Spin', 'Pulse', 'Shake', 'Float', 'Wave']);
    await nav.getByRole('button', { name: /^Exit/ }).click();
    const exits = (await page.getByRole('list', { name: 'Motions' }).getByRole('button').allTextContents()).map((t) => t.trim());
    expect(exits.map((n) => /Fade out|Slide out|Pop out/.exec(n)?.[0])).toEqual(['Fade out', 'Slide out', 'Pop out']);
    await nav.getByRole('button', { name: /Emphasis/ }).click();
  });

  it('the preview really animates from the key table: Spin turns the set way, Shake is drawn larger (ANIM-10 AC6)', async () => {
    const { page } = L!;
    const list = page.getByRole('list', { name: 'Motions' });
    const details = page.getByRole('complementary', { name: 'Motion details' });
    const frames = () =>
      page.evaluate(() => {
        const box = document.querySelector('[aria-label="Motion details"] .bg-accent') as HTMLElement | null;
        const a = box?.getAnimations()[0];
        return a ? (a.effect as KeyframeEffect).getKeyframes().map((k) => String(k.transform)) : [];
      });
    await list.getByRole('button', { name: /Spin/ }).click();
    const turn = details.getByRole('group', { name: 'Direction of turn' });
    expect(await turn.getByRole('button').allInnerTexts()).toEqual(['Clockwise', 'Counter-clockwise']);
    await turn.getByRole('button', { name: 'Counter-clockwise' }).click();
    await details.getByRole('slider', { name: /Loops/ }).fill('10');
    await shot('library-spin', details);
    await details.getByRole('button', { name: 'Play preview' }).click();
    await expect.poll(async () => (await frames()).at(-1) ?? '').toMatch(/rotate\(-360deg\)/);
    await details.getByRole('button', { name: 'Stop preview' }).click();
    await list.getByRole('button', { name: /Shake/ }).click();
    await details.getByRole('button', { name: 'Play preview' }).click();
    await expect.poll(async () => (await frames())[1] ?? '').toMatch(/translate\(12%/);
    await shot('library-shake', details);
    await details.getByRole('button', { name: 'Stop preview' }).click();
    await list.getByRole('button', { name: /Wave/ }).click();
    await details.getByRole('button', { name: 'Play preview' }).click();
    await expect.poll(async () => (await frames())[1] ?? '').toMatch(/rotate\(12deg\)/);
    await details.getByRole('button', { name: 'Stop preview' }).click();
  });

  it('Apply Spin from the Library keys the selected layer\'s rotation, counter-clockwise (ANIM-10 AC1, AC2)', async () => {
    const { page } = L!;
    const list = page.getByRole('list', { name: 'Motions' });
    const details = page.getByRole('complementary', { name: 'Motion details' });
    await list.getByRole('button', { name: /Spin/ }).click();
    await details.getByRole('button', { name: 'Counter-clockwise' }).click();
    await details.getByRole('slider', { name: /Loops/ }).fill('2');
    await details.getByRole('button', { name: 'Apply in editor to selected layer' }).click();
    await page.getByRole('heading', { level: 1, name: 'Editor' }).waitFor();
    const doc = await saved(page, (d) => (layerOf(d, 'green').anim.rotation?.keys.length ?? 0) > 0);
    expect(layerOf(doc, 'green').anim.rotation!.keys.map((k) => k.value)).toEqual([0, -360, -720]);
  });

  it('the Inspector has twelve preset buttons; Pop in hides the layer at its first frame and shows it grown by 1 s (ANIM-10)', async () => {
    const { page } = L!;
    await tree(page, 'green').click();
    const names = (await page.getByRole('button', { name: /^Apply .* at the playhead$/ }).evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')))) as string[];
    expect(names).toEqual(['Slide in', 'Fade out', 'Bounce', 'Fade in', 'Pop in', 'Spin', 'Pulse', 'Shake', 'Float', 'Wave', 'Slide out', 'Pop out'].map((n) => `Apply ${n} at the playhead`));
    await shot('inspector-presets', page.getByRole('region', { name: 'Animation presets' }).or(page.locator('section[aria-labelledby^="presets-"]')));
    await canvas(page).focus();
    await page.keyboard.press('Home');
    await expect.poll(() => timecode(page)).toContain('00:00:00:00');
    await page.getByRole('button', { name: 'Apply Pop in at the playhead' }).click();
    const doc = await saved(page, (d) => (layerOf(d, 'green').anim.scaleX?.keys.length ?? 0) === 3);
    const green = layerOf(doc, 'green');
    expect(green.anim.scaleX!.keys.map((k) => k.value)).toEqual([0.6, 1.08, 1]);
    expect(green.anim.opacity!.keys.map((k) => k.value)).toEqual([0, 1, 1]);
    // Frame 0 is invisible (opacity 0); a second in, the layer is drawn.
    await until(async () => !near(await pixel(960 / 1920, 800 / 1080), GREEN), 10_000, 'the layer hidden at its first frame');
    await seekTo(page, 1);
    await until(async () => near(await pixel(960 / 1920, 800 / 1080), GREEN), 10_000, 'the layer drawn after the pop');
  });

  // ---- DEV-192: ripple delete and close gap ----

  it('Ripple delete and Close gap move the later clips of one track, as one undo step each, and leave the keys (TIME-09)', async () => {
    const { page } = L!;
    const clipsOfMia = (d: ProjectDocument) =>
      Object.values(d.entities.clips)
        .filter((c) => c.layerId === 'L_mia')
        .sort((x, y) => x.start - y.start)
        .map((c) => [c.start / S(1), c.duration / S(1)]);
    // A clip by its time label: after an Undo a restored clip is last in the page, not in time order.
    const clip = (from: string, to: string) => page.locator(`[data-testid="timeline"] [data-track="L_mia"] [data-clip][aria-label*="${from} to ${to}"]`);
    const toolbar = page.getByRole('toolbar', { name: 'Timeline tools' });
    const total = clipsOfMia(await saved(page))[0]![1]!;

    // Three clips: 0 to 2 s, 2 to 3 s and 3 s to the end.
    await tree(page, 'Mia').click();
    for (const s of [2, 3]) {
      await seekTo(page, s);
      await canvas(page).focus();
      await page.keyboard.press('s');
    }
    await expect.poll(() => page.locator('[data-testid="timeline"] [data-track="L_mia"] [data-clip]').count()).toBe(3);
    await shot('ripple-buttons', toolbar);

    // At the smallest window the app allows (1280 wide) the toolbar still holds every control, and the new buttons are whole.
    const [w0, h0] = await L!.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.getSize());
    await L!.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.setSize(1280, 720));
    await expect
      .poll(() => toolbar.evaluate((el) => (el.scrollWidth <= el.clientWidth + 1 ? 'fits' : `overflows by ${el.scrollWidth - el.clientWidth}`)))
      .toBe('fits');
    for (const name of ['Ripple delete', 'Close gap', 'Dope sheet', 'Curves']) {
      const b = await toolbar.getByRole('button', { name }).evaluate((el) => {
        const r = el.getBoundingClientRect();
        const p = el.closest('[role="toolbar"]')!.getBoundingClientRect();
        return { whole: r.left >= p.left - 1 && r.right <= p.right + 1, clipped: el.scrollWidth > el.clientWidth + 1 };
      });
      expect(b, name).toEqual({ whole: true, clipped: false });
    }
    await shot('ripple-buttons-1280', toolbar);
    await L!.app.evaluate(({ BrowserWindow }, [w, h]) => BrowserWindow.getAllWindows()[0]!.setSize(w!, h!), [w0!, h0!]);

    // Ripple delete the middle clip: the last one moves 1 s earlier.
    await clip('00:00:02:00', '00:00:03:00').click();
    await toolbar.getByRole('button', { name: 'Ripple delete' }).click();
    await visibleText(page, 'Ripple deleted clip');
    let doc = await saved(page, (d) => clipsOfMia(d).length === 2);
    expect(clipsOfMia(doc)).toEqual([[0, 2], [2, total - 3]]);
    expect(Object.keys(layerOf(doc, 'Mia').anim)).toEqual([]);
    await undo(page);
    doc = await saved(page, (d) => clipsOfMia(d).length === 3);
    expect(clipsOfMia(doc)).toEqual([[0, 2], [2, 1], [3, total - 3]]);

    // Delete the middle clip (a gap of 1 s), then close the gap from the middle of it.
    await clip('00:00:02:00', '00:00:03:00').click();
    await page.keyboard.press('Delete');
    doc = await saved(page, (d) => clipsOfMia(d).length === 2);
    expect(clipsOfMia(doc)).toEqual([[0, 2], [3, total - 3]]);
    await seekTo(page, 2.5);
    await tree(page, 'Mia').click();
    await toolbar.getByRole('button', { name: 'Close gap' }).click();
    await visibleText(page, 'Closed a gap of');
    doc = await saved(page, (d) => clipsOfMia(d)[1]![0] === 2);
    expect(clipsOfMia(doc)).toEqual([[0, 2], [2, total - 3]]);

    // With the playhead over a clip there is no gap: the button says so and nothing changes.
    await seekTo(page, 1);
    await toolbar.getByRole('button', { name: 'Close gap' }).click();
    await visibleText(page, 'Put the playhead in a gap on a selected track.');
    expect(clipsOfMia(await saved(page))).toEqual([[0, 2], [2, total - 3]]);
    await undo(page);
    doc = await saved(page, (d) => clipsOfMia(d)[1]![0] === 3);
    expect(clipsOfMia(doc)).toEqual([[0, 2], [3, total - 3]]);
  });

  // ---- DEV-194: ripple trim ----

  it('Cmd+dragging a clip’s end edge, and the Edit menu item, trim it and move the later clip (TIME-10)', async () => {
    const { page } = L!;
    const clipsOfMia = (d: ProjectDocument) =>
      Object.values(d.entities.clips)
        .filter((c) => c.layerId === 'L_mia')
        .sort((x, y) => x.start - y.start)
        .map((c) => ({ start: c.start, duration: c.duration }));
    const clips = page.locator('[data-testid="timeline"] [data-track="L_mia"] [data-clip]');
    const first = page.locator('[data-testid="timeline"] [data-track="L_mia"] [data-clip][aria-label*="00:00:00:00 to"]');
    const before = clipsOfMia(await saved(page));
    expect(before.length).toBe(2);
    expect(await clips.count()).toBe(2);
    const [one, two] = [before[0]!, before[1]!];
    const gap = two.start - one.duration;

    // A real drag of the end edge, a quarter of the clip to the left, with Cmd held at the press.
    await first.scrollIntoViewIfNeeded();
    const box = (await first.boundingBox())!;
    const [x, y] = [box.x + box.width - 3, box.y + box.height / 2];
    const mod = process.platform === 'darwin' ? 'Meta' : 'Control';
    await page.mouse.move(x, y);
    await page.keyboard.down(mod);
    await page.mouse.down();
    await page.keyboard.up(mod);
    await page.mouse.move(x - box.width / 4, y, { steps: 8 });
    await page.mouse.up();
    await visibleText(page, 'Ripple trimmed clip');
    let doc = await saved(page, (d) => clipsOfMia(d)[0]!.duration < one.duration);
    const short = clipsOfMia(doc)[0]!.duration;
    expect(clipsOfMia(doc)).toEqual([{ start: 0, duration: short }, { start: short + gap, duration: two.duration }]);
    await shot('ripple-trim', page.getByTestId('timeline'));
    await undo(page);
    doc = await saved(page, (d) => clipsOfMia(d)[0]!.duration === one.duration);
    expect(clipsOfMia(doc)).toEqual(before);

    // The menu: the frame under the playhead stays in the clip, so at 1 s the clip ends one frame after it.
    await seekTo(page, 1);
    await first.click();
    await page.getByRole('button', { name: 'Edit', exact: true }).click();
    await page.getByRole('menuitem', { name: 'Ripple trim end to playhead' }).click();
    const end = S(1) + TIMEBASE / 30;
    doc = await saved(page, (d) => clipsOfMia(d)[0]!.duration === end);
    expect(clipsOfMia(doc)).toEqual([{ start: 0, duration: end }, { start: end + gap, duration: two.duration }]);
    await undo(page);
    doc = await saved(page, (d) => clipsOfMia(d)[0]!.duration === one.duration);
    expect(clipsOfMia(doc)).toEqual(before);
  });

  // ---- DEV-195: the track filter ----

  it('the track filter fits above the row headers, shows the matching tracks and changes nothing in the file (TIME-11)', async () => {
    const { page } = L!;
    const timeline = page.getByTestId('timeline');
    const box = timeline.getByRole('searchbox', { name: 'Filter tracks' });
    const types = timeline.getByRole('combobox', { name: 'Track type' });
    const cell = page.getByTestId('track-count').locator('..');
    const rows = () => timeline.locator('[data-track]').count();
    const before = await saved(page);
    const all = await rows();

    await box.fill('alex');
    await expect.poll(rows).toBe(2);
    await expect.poll(() => page.getByTestId('track-count').innerText()).toContain('filtered out');
    // Both lines and all three controls are inside the 200 by 40 px cell.
    const fit = await cell.evaluate((el) => {
      const p = el.getBoundingClientRect();
      const outside = [...el.querySelectorAll('input, select, button')].filter((c) => {
        const r = c.getBoundingClientRect();
        return r.left < p.left - 1 || r.right > p.right + 1 || r.top < p.top - 1 || r.bottom > p.bottom + 1;
      });
      return { outside: outside.length, overflow: el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1, inputWidth: el.querySelector('input')!.getBoundingClientRect().width };
    });
    expect(fit).toMatchObject({ outside: 0, overflow: false });
    expect(fit.inputWidth).toBeGreaterThanOrEqual(80);
    await shot('track-filter', cell);

    // Delete typed in the box edits the text, not the selected layer.
    await tree(page, 'Mia').click();
    await box.click();
    await page.keyboard.press('Delete');
    await page.keyboard.press('Escape');
    await expect.poll(rows).toBe(all);
    await types.selectOption('camera');
    await expect.poll(rows).toBe(1);
    await timeline.getByRole('button', { name: 'Clear track filter' }).click();
    await expect.poll(rows).toBe(all);
    expect(await box.evaluate((el) => el === document.activeElement)).toBe(true);
    expect((await saved(page)).entities).toEqual(before.entities);
  });

  // ---- layout ----

  it('at the real Inspector width nothing in the new blocks overflows or is clipped', async () => {
    const { page } = L!;
    const panel = inspector(page);
    const width = (await panel.boundingBox())!.width;
    expect(width).toBeGreaterThan(200);
    for (const [layer, selector] of [
      ['green', 'section[aria-labelledby^="presets-"]'],
      ['blue', '[data-testid="key-tools"]'],
      ['Alex', '[data-testid="pose-tools"]'],
    ] as const) {
      await tree(page, layer).click();
      if (layer === 'blue') await keyButton(page, 'blue', 0).click();
      const block = panel.locator(selector).first();
      await block.waitFor();
      const clipped = await block.evaluate((el) => {
        const bad: string[] = [];
        for (const e of el.querySelectorAll<HTMLElement>('button, label, p, h3')) if (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline') bad.push(`${e.tagName} ${e.textContent?.slice(0, 30)}`);
        if (el.scrollWidth > el.clientWidth + 1) bad.push('the block itself');
        return bad;
      });
      expect(clipped, `${layer}: ${selector}`).toEqual([]);
    }
    expect(await panel.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
  });
});
