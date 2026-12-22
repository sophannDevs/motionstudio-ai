// DEV-191: the value graph (the Curves view, DEV-188 and DEV-189; ANIM-11, DD-30, DD-31) in the built app, which the dom
// tests could not show: the real size of the plot, a real mouse drag with a held Shift and Escape, the real wheel, real
// hit testing of a handle that lies on its key, the marquee, the group move, the lock message, and the real canvas
// against the curve. Every result is saved with Mod+S and read back with the project parser. The tests run in order and
// share one project. No FFmpeg is needed and nothing is exported. Screenshots of the view go to a temporary folder, for a
// person to look at (not assertions).
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { Locator, Page } from 'playwright';
import { launch, removeDir, stubDialogs, tempDir, type Launched } from './helpers';
import { createProject, screenRgb, seekTo, until } from './support/ui';
import { png } from '../test/support/images';
import { addImageLayer } from '../src/shared/commands';
import { TIMEBASE, parseProjectText, type ProjectDocument } from '../src/shared/schema';

const root = tempDir('ms-e2e-vg-');
const userData = path.join(root, 'user');
const projectsDir = path.join(root, 'projects');
const mediaDir = path.join(root, 'media');
const projectFile = path.join(projectsDir, 'Value graph.msproj', 'project.json');
/** Screenshots of the view, kept for a person to look at; not asserted and not deleted with the project. */
const shotsDir = path.join(tmpdir(), 'ms-e2e-value-graph-screenshots');
const S = (s: number) => Math.round(s * TIMEBASE);
const BLUE = [40, 60, 220] as const;
const GREEN = [40, 180, 60] as const;
let L: Launched | undefined;

type Layer = ProjectDocument['entities']['layers'][string];
type Ease = Layer['anim'][string]['keys'][number]['ease'];
const readProject = (): ProjectDocument => {
  const r = parseProjectText(readFileSync(projectFile, 'utf8'));
  if (!r.ok) throw new Error(`project.json is not valid: ${r.reason} ${JSON.stringify(r.problems ?? [])}`);
  return r.document;
};
const layerOf = (doc: ProjectDocument, name: string): Layer => Object.values(doc.entities.layers).find((l) => l.name === name)!;
const keyIn = (doc: ProjectDocument, layer: string, prop: string, id: string) => layerOf(doc, layer).anim[prop]!.keys.find((k) => k.id === id)!;
const key = (id: string, t: number, value: number, ease: Ease = 'linear') => ({ id, t, value, ease });
const canvas = (page: Page) => page.getByRole('application', { name: /Canvas/ });
const tree = (page: Page, name: string) => page.getByRole('treeitem').filter({ hasText: new RegExp(`^${name}$`) });
const graph = (page: Page) => page.getByTestId('value-graph');
const plot = (page: Page) => page.getByTestId('value-graph-plot');
const point = (page: Page, id: string) => page.locator(`[data-testid="value-graph-plot"] [data-key="${id}"]`);
const handle = (page: Page, n: 1 | 2) => graph(page).getByRole('slider', { name: `Curve handle ${n}` });
const timecode = (page: Page) => page.getByTestId('timecode').innerText();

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
/** For "writes nothing" checks: lets any late command land, saves, waits for the saved state, then reads the file. */
async function savedQuiet(page: Page): Promise<ProjectDocument> {
  await page.waitForTimeout(400);
  await canvas(page).focus();
  await page.keyboard.press('ControlOrMeta+s');
  await page.locator('[data-save-state="saved"]').waitFor();
  await page.waitForTimeout(300);
  return readProject();
}
const undo = async (page: Page) => {
  await canvas(page).focus();
  await page.keyboard.press('ControlOrMeta+z');
};
async function shot(name: string, target: Locator) {
  mkdirSync(shotsDir, { recursive: true });
  await target.screenshot({ path: path.join(shotsDir, `${name}.png`) });
}
/** The centre of an element on the screen. */
async function centre(loc: Locator): Promise<{ x: number; y: number }> {
  const b = (await loc.boundingBox())!;
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
}
/** A drag with the real mouse in several steps; `during` runs once the button is down and the pointer has left the start. */
async function drag(page: Page, from: { x: number; y: number }, by: { dx: number; dy: number }, during?: () => Promise<void>) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + Math.sign(by.dx) * 8, from.y + Math.sign(by.dy) * 8, { steps: 3 });
  if (during) await during();
  await page.mouse.move(from.x + by.dx, from.y + by.dy, { steps: 8 });
  await page.mouse.up();
}
/** The colour at a fraction of the stage canvas. */
async function pixel(fx: number, fy: number): Promise<[number, number, number]> {
  const g = await screenRgb(L!.app, L!.page.getByTestId('stage-canvas'));
  const i = (Math.floor(fy * (g.h - 1)) * g.w + Math.floor(fx * (g.w - 1))) * 3;
  return [g.rgb[i]!, g.rgb[i + 1]!, g.rgb[i + 2]!];
}
const near = (c: readonly number[], want: readonly number[]) => c.every((v, i) => Math.abs(v - want[i]!) <= 24);
const pressed = (page: Page, id: string) => point(page, id).getAttribute('aria-pressed');
/** Waits for a message to be shown; the same words can also be in a hidden tooltip. */
const visibleText = (page: Page, text: string) =>
  until(async () => {
    for (const e of await page.getByText(text).all()) if (await e.isVisible()) return true;
    return false;
  }, 10_000, `“${text}” shown`);

/** Shows the Curves view of a layer, whatever the earlier test left: the view, then the layer. */
async function showGraph(page: Page, layer: string) {
  if ((await graph(page).count()) === 0) await page.getByRole('group', { name: 'Timeline view' }).getByRole('button', { name: 'Curves' }).click();
  const label = async () => (await plot(page).getAttribute('aria-label', { timeout: 500 }).catch(() => '')) ?? '';
  if (!(await label()).includes(`of “${layer}”`)) await tree(page, layer).click();
  await until(async () => (await label()).includes(`of “${layer}”`), 10_000, `the graph of ${layer}`);
}

beforeAll(async () => {
  for (const d of [userData, projectsDir, mediaDir]) mkdirSync(d, { recursive: true });
  const files: string[] = [];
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

afterEach(async () => {
  // A failed test must not leave a modifier held for the next one.
  for (const k of ['Shift', 'Alt', 'Control', 'Meta']) await L?.page.keyboard.up(k).catch(() => undefined);
  await L?.page.mouse.up().catch(() => undefined);
});

describe('the value graph in the desktop app', () => {
  it('imports the images, then opens a project with a keyed object, a static one and a locked one', async () => {
    let { page } = L!;
    await createProject(page, 'Value graph');
    await page.getByRole('button', { name: 'Import', exact: true }).click();
    await page.getByText('Imported 2 images').waitFor();
    await page.keyboard.press('ControlOrMeta+s');
    await page.locator('[data-save-state="saved"]').waitFor();
    await L!.app.close();

    const doc = readProject();
    const asset = (name: string) => Object.values(doc.entities.assets).find((a) => a.name === `${name}.png`)!;
    const span = { start: 0, duration: S(10) };
    for (const [id, name] of [['blue', 'blue'], ['green', 'green'], ['lock', 'blue']] as const) {
      addImageLayer({ id, clipId: `C${id}`, kind: 'object', asset: asset(name), span })(doc as never);
      doc.entities.layers[id]!.name = id;
    }
    const blue = doc.entities.layers.blue!;
    blue.base.y = 260;
    // x: three keys, the first segment eased in-out (its handles are off the keys), the second linear (its handles lie on them).
    blue.anim.x = { keys: [key('b1', 0, 960, 'inOut'), key('b2', S(1), 1260), key('b3', S(2), 1560)] };
    blue.anim.opacity = { keys: [key('o1', 0, 0.4), key('o2', S(1), 1)] };
    blue.anim.y = { keys: [key('y1', 0, 260), key('y2', S(1), 400)] };
    doc.entities.layers.green!.base.y = 800;
    const lock = doc.entities.layers.lock!;
    lock.base.y = 600;
    lock.locked = true;
    lock.anim.x = { keys: [key('l1', 0, 300), key('l2', S(1), 700)] };
    writeFileSync(projectFile, JSON.stringify(doc, null, 2));
    expect(parseProjectText(readFileSync(projectFile, 'utf8')).ok).toBe(true);

    L = await launch({ userData });
    page = L.page;
    await page.getByRole('button', { name: 'Open Value graph' }).click();
    await page.getByRole('heading', { level: 1, name: 'Editor' }).waitFor();
    await until(async () => (await page.getByText('Starting the canvas').count()) === 0);
    await tree(page, 'blue').waitFor();
  });

  // ---- the view ----

  it('Curves replaces the dope sheet and back, and the choice writes nothing to the project (DD-30)', async () => {
    const { page } = L!;
    await tree(page, 'blue').click();
    const group = page.getByRole('group', { name: 'Timeline view' });
    await group.getByRole('button', { name: 'Curves' }).click();
    await graph(page).waitFor();
    await expect(page.getByRole('list', { name: 'Tracks' }).count()).resolves.toBe(0);
    await group.getByRole('button', { name: 'Dope sheet' }).click();
    await page.getByRole('list', { name: 'Tracks' }).waitFor();
    await expect(graph(page).count()).resolves.toBe(0);
    await group.getByRole('button', { name: 'Curves' }).click();
    await graph(page).waitFor();
    // A view state is not an edit: the project is still saved.
    await expect(page.locator('[data-save-state="saved"]').count()).resolves.toBe(1);
  });

  it('the plot is measured at the real size: points inside it, the left column 200 px wide, nothing overflowing (ANIM-11)', async () => {
    const { page } = L!;
    const box = (await plot(page).boundingBox())!;
    expect(box.width).toBeGreaterThan(160);
    expect(box.height).toBeGreaterThan(60);
    // The drawing's own size follows the measured size, which jsdom cannot show (it keeps a 600 × 200 default).
    const size = async () => (await plot(page).locator('svg').first().getAttribute('viewBox'))!.split(' ').slice(2).map(Number);
    // It arrives with a resize observation, which can come after the view is shown.
    await until(async () => Math.abs((await size())[0]! - box.width) < 1.5, 10_000, 'the plot measured');
    const [w, h] = await size();
    expect(Math.abs(w! - box.width)).toBeLessThan(1.5);
    expect(Math.abs(h! - box.height)).toBeLessThan(1.5);
    for (const id of ['b1', 'b2', 'b3']) {
      const c = await centre(point(page, id));
      expect(c.x).toBeGreaterThanOrEqual(box.x - 1);
      expect(c.x).toBeLessThanOrEqual(box.x + box.width + 1);
      expect(c.y).toBeGreaterThanOrEqual(box.y - 1);
      expect(c.y).toBeLessThanOrEqual(box.y + box.height + 1);
    }
    expect(await point(page, 'b2').getAttribute('aria-label')).toMatch(/^X key at 00:00:01:00, 1260 px$/);
    expect((await plot(page).getByTestId('value-curve').getAttribute('d'))!.length).toBeGreaterThan(20);
    const column = (await graph(page).locator(':scope > div').first().boundingBox())!;
    expect(Math.round(column.width)).toBe(200);
    const overflow = await graph(page).evaluate((el) => ({ x: el.scrollWidth - el.clientWidth, y: el.scrollHeight - el.clientHeight }));
    expect(overflow.x).toBeLessThanOrEqual(0);
    await shot('curves-view', graph(page));
  });

  // ---- a key point ----

  it('a real mouse drag moves a key in time and value as one undo step (ANIM-11 AC2)', async () => {
    const { page } = L!;
    await showGraph(page, 'blue');
    const before = keyIn(readProject(), 'blue', 'x', 'b2');
    await drag(page, await centre(point(page, 'b2')), { dx: 60, dy: -25 });
    const doc = await saved(page, (d) => keyIn(d, 'blue', 'x', 'b2').t !== before.t);
    const k = keyIn(doc, 'blue', 'x', 'b2');
    expect(k.t).toBeGreaterThan(before.t);
    // Dragged up on the screen: the value rose, and the time is a whole frame.
    expect(k.value as number).toBeGreaterThan(before.value as number);
    expect(k.t % (TIMEBASE / doc.settings.fps)).toBe(0);
    expect(keyIn(doc, 'blue', 'x', 'b1').t).toBe(0);
    expect(keyIn(doc, 'blue', 'x', 'b3').value).toBe(1560);
    await undo(page);
    const back = await saved(page, (d) => keyIn(d, 'blue', 'x', 'b2').t === before.t);
    expect(keyIn(back, 'blue', 'x', 'b2').value).toBe(before.value);
  });

  it('Shift held in a drag locks the larger axis, and Escape with the button held writes nothing (ANIM-11 AC2)', async () => {
    const { page } = L!;
    await showGraph(page, 'blue');
    const before = keyIn(readProject(), 'blue', 'x', 'b2');
    await drag(page, await centre(point(page, 'b2')), { dx: 90, dy: -30 }, () => page.keyboard.down('Shift'));
    await page.keyboard.up('Shift');
    const doc = await saved(page, (d) => keyIn(d, 'blue', 'x', 'b2').t !== before.t);
    // The larger move was sideways: the time changed and the value did not.
    expect(keyIn(doc, 'blue', 'x', 'b2').value).toBe(before.value);
    await undo(page);
    await saved(page, (d) => keyIn(d, 'blue', 'x', 'b2').t === before.t);

    const from = await centre(point(page, 'b2'));
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(from.x + 40, from.y - 20, { steps: 6 });
    await page.keyboard.press('Escape');
    await page.mouse.move(from.x + 70, from.y - 30, { steps: 4 });
    await page.mouse.up();
    const after = await savedQuiet(page);
    expect(keyIn(after, 'blue', 'x', 'b2').t).toBe(before.t);
    expect(keyIn(after, 'blue', 'x', 'b2').value).toBe(before.value);
    // Positive control: the same press and drag without Escape does move the key.
    await drag(page, from, { dx: 70, dy: -30 });
    await saved(page, (d) => keyIn(d, 'blue', 'x', 'b2').t !== before.t);
    await undo(page);
    await saved(page, (d) => keyIn(d, 'blue', 'x', 'b2').t === before.t);
  });

  it('the arrow keys change the value and move the key a frame, merge into one undo, and Space does not play (ANIM-11 AC4)', async () => {
    const { page } = L!;
    await showGraph(page, 'blue');
    const before = keyIn(readProject(), 'blue', 'x', 'b2');
    await point(page, 'b2').click();
    await point(page, 'b2').focus();
    for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowUp');
    await page.keyboard.press('Alt+ArrowRight');
    // Space on a point selects it and moves the playhead to it (a button's own click); it does not play.
    await page.keyboard.press('Space');
    await expect.poll(() => timecode(page)).toMatch(/^00:00:01:01 /);
    const stopped = await timecode(page);
    // A negative check: playback would advance the playhead within this time.
    await page.waitForTimeout(400);
    expect(await timecode(page)).toBe(stopped);
    const frame = TIMEBASE / readProject().settings.fps;
    const doc = await saved(page, (d) => keyIn(d, 'blue', 'x', 'b2').t === before.t + frame);
    expect(keyIn(doc, 'blue', 'x', 'b2').value).toBe((before.value as number) + 3);
    await undo(page);
    const back = await saved(page, (d) => keyIn(d, 'blue', 'x', 'b2').t === before.t);
    expect(keyIn(back, 'blue', 'x', 'b2').value).toBe(before.value);
  });

  it('the Time and Value fields set a key, and a bad value shows its message and writes nothing (ANIM-11 AC4)', async () => {
    const { page } = L!;
    await showGraph(page, 'blue');
    const before = keyIn(readProject(), 'blue', 'x', 'b2');
    await point(page, 'b2').click();
    const value = graph(page).getByLabel('Key value, px');
    const time = graph(page).getByLabel('Key time');
    await value.fill('abc');
    await value.press('Enter');
    await visibleText(page, 'Enter a number.');
    expect(keyIn(await savedQuiet(page), 'blue', 'x', 'b2').value).toBe(before.value);
    await value.fill('1300');
    await value.press('Enter');
    await time.fill('00:00:01:10');
    await time.press('Enter');
    const frame = TIMEBASE / readProject().settings.fps;
    const doc = await saved(page, (d) => keyIn(d, 'blue', 'x', 'b2').t === before.t + 10 * frame);
    expect(keyIn(doc, 'blue', 'x', 'b2').value).toBe(1300);
    await undo(page);
    await undo(page);
    const back = await saved(page, (d) => keyIn(d, 'blue', 'x', 'b2').t === before.t);
    expect(keyIn(back, 'blue', 'x', 'b2').value).toBe(before.value);
  });

  // ---- the view: wheel, zoom, fit, scrub ----

  it('the real wheel pans, Ctrl or ⌘ with the wheel zooms, the buttons and keys zoom, and the page does not scroll (ANIM-11 AC3)', async () => {
    const { page } = L!;
    await showGraph(page, 'blue');
    const box = (await plot(page).boundingBox())!;
    const spread = async () => (await centre(point(page, 'b3'))).x - (await centre(point(page, 'b1'))).x;
    const top = async () => (await centre(point(page, 'b2'))).y;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    const y0 = await top();
    await page.mouse.wheel(0, 40);
    await expect.poll(top).not.toBe(y0);
    await page.mouse.wheel(0, -40);
    await expect.poll(top).toBeCloseTo(y0, 0);
    const s0 = await spread();
    await page.keyboard.down('ControlOrMeta');
    await page.mouse.wheel(0, 60);
    await page.keyboard.up('ControlOrMeta');
    await expect.poll(spread).toBeLessThan(s0);
    await page.getByRole('button', { name: 'Fit graph' }).click();
    await expect.poll(spread).toBeCloseTo(s0, 0);
    const s1 = await spread();
    await page.getByRole('button', { name: 'Zoom graph out (−)' }).click();
    await expect.poll(spread).toBeLessThan(s1);
    await page.getByRole('button', { name: 'Fit graph' }).click();
    await plot(page).focus();
    await page.keyboard.press('Equal');
    await expect.poll(spread).toBeGreaterThan(s1);
    await page.getByRole('button', { name: 'Fit selected' }).click();
    // The wheel stopped the page's own scrolling, and none of this was an edit.
    expect(await page.evaluate(() => window.scrollY + (document.scrollingElement?.scrollTop ?? 0))).toBe(0);
    await expect(page.locator('[data-save-state="saved"]').count()).resolves.toBe(1);
    await page.getByRole('button', { name: 'Fit graph' }).click();
  });

  it('pressing the empty plot moves the playhead and the timecode follows (ANIM-11)', async () => {
    const { page } = L!;
    await showGraph(page, 'blue');
    const box = (await plot(page).boundingBox())!;
    const before = await timecode(page);
    await page.mouse.click(box.x + box.width * 0.5, box.y + 6);
    await expect.poll(() => timecode(page)).not.toBe(before);
    await expect(page.getByTestId('graph-playhead').count()).resolves.toBe(1);
  });

  it('the layer on the real canvas is where the curve says it is (POC-12-02)', async () => {
    const { page } = L!;
    // At 1.5 s the opacity key has finished (1), x is halfway between its last two keys (1260 and 1560, so 1410) and y
    // has stopped at its last key (400). Before that the layer is faded, which would blur the colour test.
    const group = page.getByRole('group', { name: 'Timeline view' });
    await showGraph(page, 'blue');
    await group.getByRole('button', { name: 'Dope sheet' }).click();
    await seekTo(page, 1.5);
    const w = 1920;
    const h = 1080;
    await until(async () => near(await pixel(1410 / w, 400 / h), BLUE), 10_000, 'the layer drawn halfway between its last two keys');
    expect(near(await pixel(1000 / w, 400 / h), BLUE)).toBe(false);
    expect(near(await pixel(1750 / w, 400 / h), BLUE)).toBe(false);
  });

  // ---- several properties ----

  it('the other properties are drawn dimmed with their names, a Show box hides one, and the names do not overlap (DD-31 AC5)', async () => {
    const { page } = L!;
    await showGraph(page, 'blue');
    const dim = graph(page).getByTestId('dim-curve');
    await expect.poll(() => dim.count()).toBe(2);
    const labels = graph(page).getByTestId('dim-label');
    expect((await labels.allInnerTexts()).sort()).toEqual(['Opacity', 'Y']);
    const [a, b] = await Promise.all([labels.nth(0).boundingBox(), labels.nth(1).boundingBox()]);
    const apart = Math.abs(a!.y - b!.y);
    expect(apart).toBeGreaterThanOrEqual(10);
    await shot('curves-dimmed', graph(page));
    const show = graph(page).getByRole('checkbox', { name: 'Show Opacity curve' });
    await show.uncheck();
    await expect.poll(() => dim.count()).toBe(1);
    await show.check();
    await expect.poll(() => dim.count()).toBe(2);
    expect(await graph(page).getByRole('checkbox', { name: 'Show X curve' }).isDisabled()).toBe(true);
    await expect(page.locator('[data-save-state="saved"]').count()).resolves.toBe(1);
  });

  // ---- handles ----

  it('a real drag of a handle writes a custom ease inside the limits as one undo step (DD-31 AC6)', async () => {
    const { page } = L!;
    await showGraph(page, 'blue');
    await point(page, 'b1').click();
    await handle(page, 2).waitFor();
    await expect(graph(page).getByRole('slider', { name: /Curve handle/ }).count()).resolves.toBe(2);
    await shot('curves-handles', graph(page));
    const c = await centre(handle(page, 2));
    await drag(page, c, { dx: -70, dy: -20 });
    const doc = await saved(page, (d) => typeof keyIn(d, 'blue', 'x', 'b1').ease === 'object' && (keyIn(d, 'blue', 'x', 'b1').ease as { bezier: number[] }).bezier[2] !== 0.58);
    const bz = (keyIn(doc, 'blue', 'x', 'b1').ease as { bezier: number[] }).bezier;
    expect(bz).toHaveLength(4);
    expect(bz[2]).toBeLessThan(0.58);
    expect(bz[0]).toBeGreaterThanOrEqual(0);
    expect(bz[0]).toBeLessThanOrEqual(1);
    expect(bz.every((v) => v >= -0.5 && v <= 1.5)).toBe(true);
    await undo(page);
    const back = await saved(page, (d) => keyIn(d, 'blue', 'x', 'b1').ease === 'inOut');
    expect(keyIn(back, 'blue', 'x', 'b1').ease).toBe('inOut');
  });

  it('a press on a selected key whose handle lies on it drags the key, and Alt+press drags the handle (DD-31 AC6, real hit testing)', async () => {
    const { page } = L!;
    await showGraph(page, 'blue');
    // The segment from b2 to b3 is linear: handle 1 is exactly on b2.
    await point(page, 'b2').click();
    await handle(page, 1).waitFor();
    const c = await centre(point(page, 'b2'));
    const top = await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest('[data-key]')?.getAttribute('data-key') ?? null, c);
    expect(top).toBe('b2');
    const before = keyIn(readProject(), 'blue', 'x', 'b2');
    await drag(page, c, { dx: 50, dy: -20 });
    const moved = await saved(page, (d) => keyIn(d, 'blue', 'x', 'b2').t !== before.t);
    expect(keyIn(moved, 'blue', 'x', 'b2').ease).toBe('linear');
    await undo(page);
    await saved(page, (d) => keyIn(d, 'blue', 'x', 'b2').t === before.t);

    await point(page, 'b2').click();
    const again = await centre(point(page, 'b2'));
    await page.keyboard.down('Alt');
    await drag(page, again, { dx: 40, dy: -30 });
    await page.keyboard.up('Alt');
    const doc = await saved(page, (d) => typeof keyIn(d, 'blue', 'x', 'b2').ease === 'object');
    expect(keyIn(doc, 'blue', 'x', 'b2').t).toBe(before.t);
    expect(keyIn(doc, 'blue', 'x', 'b2').value).toBe(before.value);
    await undo(page);
    await saved(page, (d) => keyIn(d, 'blue', 'x', 'b2').ease === 'linear');
  });

  // ---- several keys ----

  it('Shift+click, a Shift+drag marquee and Select all keys select several keys, and one drag moves them together (DD-31 AC7)', async () => {
    const { page } = L!;
    await showGraph(page, 'blue');
    await point(page, 'b1').click();
    await point(page, 'b3').click({ modifiers: ['Shift'] });
    expect([await pressed(page, 'b1'), await pressed(page, 'b2'), await pressed(page, 'b3')]).toEqual(['true', 'false', 'true']);
    await expect(graph(page).getByRole('slider', { name: /Curve handle/ }).count()).resolves.toBe(0);

    // A marquee around b2 adds it.
    const c2 = await centre(point(page, 'b2'));
    await page.keyboard.down('Shift');
    await page.mouse.move(c2.x - 30, c2.y - 30);
    await page.mouse.down();
    await page.mouse.move(c2.x + 30, c2.y + 30, { steps: 6 });
    await shot('curves-marquee', graph(page));
    await graph(page).getByTestId('marquee').waitFor();
    await page.mouse.up();
    await page.keyboard.up('Shift');
    await expect.poll(() => pressed(page, 'b2')).toBe('true');
    await expect(graph(page).getByTestId('marquee').count()).resolves.toBe(0);

    // Select all, then one drag moves all three by the same time and value.
    await graph(page).getByRole('button', { name: 'Select all keys' }).click();
    expect([await pressed(page, 'b1'), await pressed(page, 'b2'), await pressed(page, 'b3')]).toEqual(['true', 'true', 'true']);
    const before = readProject();
    await drag(page, await centre(point(page, 'b2')), { dx: 40, dy: -20 });
    const doc = await saved(page, (d) => keyIn(d, 'blue', 'x', 'b2').t !== keyIn(before, 'blue', 'x', 'b2').t);
    const dt = (id: string, s: number) => keyIn(doc, 'blue', 'x', id).t - s;
    expect(dt('b1', 0)).toBeGreaterThan(0);
    expect(dt('b2', S(1))).toBe(dt('b1', 0));
    expect(dt('b3', S(2))).toBe(dt('b1', 0));
    const dv = (id: string, v: number) => (keyIn(doc, 'blue', 'x', id).value as number) - v;
    expect(dv('b1', 960)).toBeGreaterThan(0);
    expect(dv('b2', 1260)).toBeCloseTo(dv('b1', 960), 6);
    expect(dv('b3', 1560)).toBeCloseTo(dv('b1', 960), 6);
    // The keys of the other properties did not move.
    expect(keyIn(doc, 'blue', 'opacity', 'o2').t).toBe(S(1));
    await undo(page);
    const back = await saved(page, (d) => keyIn(d, 'blue', 'x', 'b2').t === S(1));
    expect(keyIn(back, 'blue', 'x', 'b1').t).toBe(0);
    expect(keyIn(back, 'blue', 'x', 'b3').value).toBe(1560);

    // The selection is the dope sheet's.
    await page.getByRole('group', { name: 'Timeline view' }).getByRole('button', { name: 'Dope sheet' }).click();
    // Several diamonds of the blue layer show as selected in the dope sheet.
    await expect.poll(() => page.locator('[data-track="blue"] [data-key-time][aria-pressed="true"]').count()).toBeGreaterThan(0);
    await page.getByRole('group', { name: 'Timeline view' }).getByRole('button', { name: 'Curves' }).click();
    await graph(page).waitFor();
  });

  // ---- a locked layer ----

  it('a locked layer refuses a press, a drag, a handle and an arrow with the lock message, while the marquee still selects (DD-31)', async () => {
    const { page } = L!;
    await showGraph(page, 'lock');
    const before = readProject();
    await point(page, 'l1').click();
    await visibleText(page, '“lock” is locked');
    expect(await pressed(page, 'l1')).toBe('false');
    await drag(page, await centre(point(page, 'l2')), { dx: 40, dy: -20 });
    expect(await pressed(page, 'l2')).toBe('false');

    const c = await centre(point(page, 'l1'));
    await page.keyboard.down('Shift');
    await page.mouse.move(c.x - 25, c.y - 25);
    await page.mouse.down();
    await page.mouse.move(c.x + 25, c.y + 25, { steps: 5 });
    await page.mouse.up();
    await page.keyboard.up('Shift');
    await expect.poll(() => pressed(page, 'l1')).toBe('true');
    await handle(page, 1).waitFor();
    expect(await handle(page, 1).getAttribute('aria-disabled')).toBe('true');
    await handle(page, 1).focus();
    await page.keyboard.press('ArrowRight');
    const doc = await savedQuiet(page);
    expect(layerOf(doc, 'lock').anim.x).toEqual(layerOf(before, 'lock').anim.x);
    await expect.poll(() => page.locator('[data-save-state="saved"]').count()).toBe(1);
  });
});
