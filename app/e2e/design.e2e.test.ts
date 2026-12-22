// REQ-12 AC1, AC2, AC5 (part) and navigation, checked in the running desktop app. Screenshots go to
// test-results/ (ignored) for comparison with design/screenshots/.
// DEV-055 (MG-1) adds the project screens: the New Project dialog, the editor, Preview, the Export dialog and
// Characters, each audited for colours, control sizes and the Khmer and Korean font fallbacks, with the region
// sizes SCREEN_SPECIFICATIONS gives. Written on macOS without being run; it runs in stage C (D5).
// Subtrees marked data-content show the user's own colours or fonts and are left out (DEV-055 plan, Q3 and Q6).
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { APP_DIR, launch, removeDir, stubDialogs, tempDir, type Launched } from './helpers';
import { png } from '../test/support/images';
import { PART_IMAGES } from '../test/support/rig';

const TOKENS_CSS = path.resolve(APP_DIR, '../design/assets/tokens/tokens.css');
const SHOTS = path.join(APP_DIR, 'test-results/screens');

/** Dark token colours from the tokens file, as rgb() strings. */
function tokenColours(): Set<string> {
  const css = readFileSync(TOKENS_CSS, 'utf8');
  const dark = css.slice(0, css.indexOf('[data-theme="light"]'));
  const out = new Set<string>();
  for (const m of dark.matchAll(/#([0-9a-fA-F]{6})/g)) {
    const h = m[1]!;
    out.add(`rgb(${parseInt(h.slice(0, 2), 16)}, ${parseInt(h.slice(2, 4), 16)}, ${parseInt(h.slice(4, 6), 16)})`);
  }
  return out;
}

let L: Launched;
beforeAll(async () => {
  L = await launch();
  mkdirSync(SHOTS, { recursive: true });
});
afterAll(async () => {
  // The audit leaves its project with unsaved changes: quit without the quit prompt, as editor.e2e does.
  await L?.exit();
});

async function setSize(w: number, h: number) {
  await L.app.evaluate(({ BrowserWindow }, [w, h]) => BrowserWindow.getAllWindows()[0]!.setContentSize(w!, h!), [w, h]);
  await L.page.waitForTimeout(250);
}

async function audit() {
  return L.page.evaluate(() => {
    const colourProps = ['color', 'backgroundColor', 'borderTopColor', 'borderRightColor', 'borderBottomColor', 'borderLeftColor', 'outlineColor'] as const;
    const colours = new Map<string, string>();
    const buttons: { text: string; h: number; w: number; size: string | null }[] = [];
    const fontMisses: string[] = [];
    const isControl = (el: Element) => ['INPUT', 'SELECT', 'TEXTAREA', 'BUTTON'].includes(el.tagName);
    const hasText = (el: Element) => Array.from(el.childNodes).some((n) => n.nodeType === Node.TEXT_NODE && (n.textContent ?? '').trim() !== '');
    for (const el of Array.from(document.querySelectorAll<HTMLElement>('body *'))) {
      if (el.closest('[hidden]') || el.closest('dialog:not([open])')) continue;
      // The user's own colours and fonts (swatches, font previews) are content, not chrome.
      if (el.closest('[data-content]')) continue;
      // <option> rows carry the native list's own colours and have no box of their own.
      if (el.tagName === 'OPTION') continue;
      const cs = getComputedStyle(el);
      // REQ-12 AC1: every visible piece of text, and every control, falls back to the bundled Khmer and Korean faces.
      if ((hasText(el) || isControl(el)) && el.getClientRects().length > 0 && !(cs.fontFamily.includes('Noto Sans Khmer') && cs.fontFamily.includes('Noto Sans KR'))) {
        fontMisses.push(`${el.tagName.toLowerCase()} "${(el.textContent ?? '').trim().slice(0, 20)}": ${cs.fontFamily}`);
      }
      for (const p of colourProps) {
        const v = cs[p];
        // Only opaque colours count; transparent and alpha variants of tokens are skipped.
        if (/^rgb\(/.test(v) && !colours.has(v)) colours.set(v, `${el.tagName.toLowerCase()}.${p}`);
      }
      // Select components are 28 px like the design's .inp (DS:24); the raw text inputs (30 px) are a known gap.
      if (el.dataset.component === 'Select') {
        const r = el.getBoundingClientRect();
        if (r.height > 0) buttons.push({ text: `select ${el.getAttribute('aria-label') ?? ''}`.trim(), h: Math.round(r.height), w: Math.round(r.width), size: 'select' });
      }
      if (el.tagName === 'BUTTON') {
        const r = el.getBoundingClientRect();
        if (r.height > 0) buttons.push({ text: (el.textContent ?? '').trim().slice(0, 30), h: Math.round(r.height), w: Math.round(r.width), size: el.getAttribute('data-size') });
      }
    }
    return { colours: [...colours.entries()], buttons, fontMisses, font: getComputedStyle(document.body).fontFamily };
  });
}

/** Colours outside the tokens, controls outside 26/28/32 px, and text without the font fallbacks (REQ-12 AC1). */
function problems(where: string, a: Awaited<ReturnType<typeof audit>>, allowed: Set<string>): string[] {
  const out: string[] = [];
  for (const [c, at] of a.colours) if (!allowed.has(c)) out.push(`${where}: ${c} at ${at}`);
  for (const b of a.buttons.filter((b) => b.size !== null && b.size !== 'select')) if (![26, 28, 32].includes(b.h)) out.push(`${where}: button ${b.text} ${b.h}px`);
  for (const b of a.buttons.filter((b) => b.size === 'select')) {
    // One exception: the timeline's track type list uses the small 26 px control size to fit the 39 px ruler cell
    // (owner-approved, P12_DEV195_UI_PROPOSAL).
    const want = b.text === 'select Track type' ? 26 : 28;
    if (b.h !== want) out.push(`${where}: ${b.text} ${b.h}px, not ${want}`);
  }
  for (const f of a.fontMisses) out.push(`${where}: no Khmer or Korean fallback on ${f}`);
  return out;
}

describe('design system in the running app', () => {
  it.each([
    [1280, 720],
    [1440, 900],
  ])('Home at %ix%i passes the style audit (REQ-12 AC1) and is captured', async (w, h) => {
    await setSize(w, h);
    await L.page.goto('app://bundle/index.html#/home');
    await L.page.waitForSelector('text=Recent projects');
    await L.page.evaluate(() => document.fonts.ready);
    await L.page.screenshot({ path: path.join(SHOTS, `01-home-${w}x${h}.png`) });
    const a = await audit();
    const allowed = tokenColours();
    const stray = a.colours.filter(([c]) => !allowed.has(c));
    expect(stray).toEqual([]);
    // Real buttons are only 26, 28 or 32 px high (TK controlSizes). Card-shaped quick-start tiles are not
    // control buttons and carry no data-size; they are listed separately in the report.
    const controls = a.buttons.filter((b) => b.size !== null);
    expect(controls.length).toBeGreaterThan(0);
    for (const b of controls) expect([26, 28, 32]).toContain(b.h);
    for (const b of controls.filter((b) => b.size === 'icon')) expect([b.w, b.h]).toEqual([28, 28]);
    expect(a.font).toContain('Noto Sans Khmer');
    expect(a.font).toContain('Noto Sans KR');
    expect(a.fontMisses).toEqual([]);
  });

  it('the bundled Khmer and Korean faces actually load (not just named in CSS)', async () => {
    const r = await L.page.evaluate(async () => {
      const k = await document.fonts.load('14px "Noto Sans Khmer"', 'ភាសាខ្មែរ');
      const kr = await document.fonts.load('14px "Noto Sans KR"', '한국어');
      const inter = await document.fonts.load('13px "Inter"', 'Abc');
      return { khmer: k.length, korean: kr.length, inter: inter.length, ok: document.fonts.check('14px "Noto Sans Khmer"', 'ភាសា') && document.fonts.check('14px "Noto Sans KR"', '한국어') };
    });
    expect(r.khmer).toBeGreaterThan(0);
    expect(r.korean).toBeGreaterThan(0);
    expect(r.inter).toBeGreaterThan(0);
    expect(r.ok).toBe(true);
  });

  it('Home layout matches the design screenshot geometry at 1440 wide', async () => {
    // Reference values read from design/screenshots/1440x900/01-home.png (1 px = 1 CSS px):
    // sidebar 228 px wide; top bar about 58 px; content starts at x = 252; four quick-start cards in one row;
    // primary action "New Project" ends 24 px from the right edge.
    await setSize(1440, 900);
    await L.page.goto('app://bundle/index.html#/home');
    await L.page.waitForSelector('text=Recent projects');
    const g = await L.page.evaluate(() => {
      const box = (el: Element | null) => el?.getBoundingClientRect();
      const aside = box(document.querySelector('aside'))!;
      const header = box(document.querySelector('[data-component="PageToolbar"]'))!;
      const cards = Array.from(document.querySelectorAll('#quick-start + div > button')).map((b) => b.getBoundingClientRect());
      const np = box(Array.from(document.querySelectorAll('button')).find((b) => b.textContent?.trim() === 'New Project') ?? null)!;
      return { asideW: aside.width, headerH: header.height, cardsX: cards.map((c) => Math.round(c.x)), cardsY: cards.map((c) => Math.round(c.y)), npRightGap: Math.round(window.innerWidth - np.right) };
    });
    expect(g.asideW).toBe(228);
    expect(Math.abs(g.headerH - 58)).toBeLessThanOrEqual(2);
    expect(g.cardsX).toHaveLength(4);
    expect(g.cardsX[0]).toBe(252);
    expect(new Set(g.cardsY).size).toBe(1);
    expect(g.npRightGap).toBe(24);
  });

  it('every screen and the Help dialog pass the colour and control-size audit (REQ-12 AC1)', async () => {
    const allowed = tokenColours();
    const paths = ['projects', 'ai-studio', 'templates', 'library', 'characters', 'voice', 'export', 'models', 'settings', 'nowhere'];
    const failures: string[] = [];
    for (const p of paths) {
      await L.page.goto(`app://bundle/index.html#/${p}`);
      // Settings has its own frame: its h1 is in the header, and its section heading in main (DEV-059).
      await L.page.waitForSelector(p === 'settings' ? 'main h2' : 'main h1, main [role="alert"]');
      failures.push(...problems(p, await audit(), allowed));
    }
    await L.page.goto('app://bundle/index.html#/home');
    await L.page.getByRole('button', { name: 'Help' }).click();
    await L.page.locator('dialog[open]').waitFor();
    for (const tab of ['About', 'Licences']) {
      await L.page.getByRole('tab', { name: tab }).click();
      failures.push(...problems(`help/${tab}`, await audit(), allowed));
    }
    await L.page.keyboard.press('Escape');
    expect(failures).toEqual([]);
  });

  it('every sidebar item navigates; unbuilt screens say so plainly', async () => {
    await setSize(1440, 900);
    const labels = ['My Projects', 'AI Studio', 'Templates', 'Asset Library', 'Character Library', 'Voice Library', 'Export Manager', 'AI Model Manager', 'Settings'];
    for (const label of labels) {
      await L.page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: new RegExp(`^${label}`) }).click();
      await L.page.getByRole('heading', { level: 1, name: label }).waitFor({ timeout: 5000 });
      if (label === 'Settings') {
        // Built in M8 (DEV-059), in its own frame without the sidebar: its Home button goes back.
        await L.page.getByRole('table', { name: 'Keyboard shortcuts' }).waitFor({ timeout: 5000 });
        await L.page.getByRole('button', { name: 'Home', exact: true }).click();
        continue;
      }
      if (label === 'My Projects' || label === 'Asset Library' || label === 'Character Library' || label === 'Voice Library' || label === 'Export Manager' || label === 'AI Model Manager') continue; // built in M1, M6 and DEV-111
      const text = await L.page.locator('main').innerText();
      expect(/not available yet|not part of the MVP/i.test(text)).toBe(true);
    }
    await L.page.getByRole('link', { name: /go to Home/ }).click();
    expect(L.page.url()).toMatch(/#\/home$/);
  });

  it('disabled actions explain why and do nothing', async () => {
    const btn = L.page.getByRole('button', { name: /Start guided workflow/ });
    expect(await btn.getAttribute('aria-disabled')).toBe('true');
    const describedBy = await btn.getAttribute('aria-describedby');
    expect(describedBy).toBeTruthy();
    expect(await L.page.locator(`[id="${describedBy}"]`).textContent()).toMatch(/Not available yet/);
    await btn.click({ force: true });
    expect(L.page.url()).toMatch(/#\/home$/);
    expect(await L.page.locator('dialog[open]').count()).toBe(0);
  });

  it('the Help dialog passes the keyboard checks (REQ-12 AC2) and its tabs use arrows, Home and End (AC5)', async () => {
    const opener = L.page.getByRole('button', { name: 'Help' });
    await opener.focus();
    await L.page.keyboard.press('Enter');
    const dialog = L.page.locator('dialog[open]');
    await dialog.waitFor();
    await L.page.screenshot({ path: path.join(SHOTS, 'help-dialog-1440x900.png') });
    // Focus moved in.
    expect(await L.page.evaluate(() => Boolean(document.activeElement?.closest('dialog[open]')))).toBe(true);
    // Tab cycles inside.
    for (let i = 0; i < 8; i++) {
      await L.page.keyboard.press('Tab');
      expect(await L.page.evaluate(() => Boolean(document.activeElement?.closest('dialog[open]')))).toBe(true);
    }
    // Tabs: select About, then use the keys.
    await L.page.getByRole('tab', { name: 'About' }).click();
    await L.page.keyboard.press('ArrowRight');
    expect(await L.page.getByRole('tab', { name: 'Licences' }).getAttribute('aria-selected')).toBe('true');
    await L.page.keyboard.press('ArrowRight');
    expect(await L.page.getByRole('tab', { name: 'About' }).getAttribute('aria-selected')).toBe('true');
    await L.page.keyboard.press('End');
    expect(await L.page.getByRole('tab', { name: 'Licences' }).getAttribute('aria-selected')).toBe('true');
    await L.page.keyboard.press('Home');
    expect(await L.page.getByRole('tab', { name: 'About' }).getAttribute('aria-selected')).toBe('true');
    // The About panel shows real data from app:info.
    expect(await dialog.innerText()).toContain('45.7.0');
    // Esc closes and focus returns to the opener.
    await L.page.keyboard.press('Escape');
    await L.page.waitForFunction(() => !document.querySelector('dialog[open]'));
    expect(await L.page.evaluate(() => document.activeElement?.textContent?.trim())).toBe('Help');
  });

  it('an unknown route shows a not-found state, not a crash', async () => {
    await L.page.goto('app://bundle/index.html#/nowhere');
    await L.page.getByText('Page not found').waitFor({ timeout: 5000 });
    await L.page.goto('app://bundle/index.html#/home');
  });
});

// DEV-055 (MG-1): the project screens. Runs last, on the same app, with a project of its own.
describe('design system on the project screens (DEV-055)', () => {
  const root = tempDir('ms-e2e-design-');
  const projectsDir = path.join(root, 'projects');
  const mediaDir = path.join(root, 'media');
  const SIZES: [number, number][] = [
    [1440, 900],
    [1280, 720],
  ];

  beforeAll(async () => {
    for (const d of [projectsDir, mediaDir]) mkdirSync(d, { recursive: true });
    for (const [name, img] of Object.entries(PART_IMAGES)) writeFileSync(path.join(mediaDir, `${name}.png`), png(img.w, img.h, [...img.rgb, 255] as [number, number, number, number]));
    await stubDialogs(L.app, { folder: projectsDir, files: Object.keys(PART_IMAGES).map((n) => path.join(mediaDir, `${n}.png`)) });
  });
  afterAll(() => removeDir(root));

  /** Width or height of the first element matching `selector`, or null when it is missing. */
  const size = (selector: string, dim: 'width' | 'height') =>
    L.page.evaluate(([sel, d]) => {
      const r = document.querySelector(sel!)?.getBoundingClientRect();
      return r ? Math.round(r[d as 'width' | 'height']) : null;
    }, [selector, dim] as const);

  /** Audits the current screen at both design sizes, saves a screenshot of each, and checks the given regions. */
  async function check(name: string, regions: { selector: string; dim: 'width' | 'height'; min: number; max: number; source: string }[] = []) {
    const allowed = tokenColours();
    const failures: string[] = [];
    for (const [w, h] of SIZES) {
      await setSize(w, h);
      await L.page.evaluate(() => document.fonts.ready);
      await L.page.screenshot({ path: path.join(SHOTS, `${name}-${w}x${h}.png`) });
      failures.push(...problems(`${name} ${w}x${h}`, await audit(), allowed));
      for (const r of regions) {
        const v = await size(r.selector, r.dim);
        if (v === null || v < r.min || v > r.max) failures.push(`${name} ${w}x${h}: ${r.selector} ${r.dim} ${v} px, expected ${r.min}–${r.max} (${r.source})`);
      }
    }
    await setSize(1440, 900);
    return failures;
  }

  it('the New Project dialog, with its Select fields, passes the audit', async () => {
    await L.page.goto('app://bundle/index.html#/home');
    await L.page.getByRole('button', { name: 'New Project', exact: true }).click();
    await L.page.locator('dialog[open]').waitFor();
    const failures = await check('home-new-project-dialog');
    // The Select component: 28 px, like the design's .inp (DS:24).
    for (const name of ['Frame rate', 'Audio sample rate']) expect(await L.page.getByRole('combobox', { name }).evaluate((e) => Math.round(e.getBoundingClientRect().height))).toBe(28);
    await L.page.getByRole('textbox', { name: /Project name/ }).fill('Design audit');
    await L.page.getByRole('button', { name: 'Browse', exact: true }).click();
    await L.page.getByText('projects', { exact: true }).waitFor();
    await L.page.getByRole('button', { name: 'Create project' }).click();
    await L.page.getByRole('heading', { level: 1, name: 'Editor' }).waitFor();
    expect(failures).toEqual([]);
  });

  it('the editor passes the audit and keeps the region sizes of SCR-08', async () => {
    await L.page.getByRole('button', { name: 'Import', exact: true }).click();
    await L.page.getByText(`Imported ${Object.keys(PART_IMAGES).length} images`).waitFor();
    // SCREEN_SPECIFICATIONS.md:120 (SI:492-504): bar 40, rail 60, playback 38, status 22. The editor header is the
    // 40 px AppHeader variant (DESIGN_SYSTEM §13 item 7; DEV-064).
    const failures = await check('08-main-editor', [
      { selector: '[data-component="AppHeader"][data-variant="editor"]', dim: 'height', min: 38, max: 42, source: 'editor header 40' },
      { selector: '[data-component="WorkflowBar"]', dim: 'height', min: 38, max: 42, source: 'workflow bar 40' },
      { selector: 'nav[aria-label="Editor panels"]', dim: 'width', min: 58, max: 62, source: 'rail 60' },
      { selector: 'main[aria-label="Canvas"] [role="toolbar"][aria-label="Playback"]', dim: 'height', min: 36, max: 40, source: 'playback 38' },
      { selector: 'footer[aria-label="Status"]', dim: 'height', min: 20, max: 24, source: 'status 22' },
    ]);
    expect(failures).toEqual([]);
  });

  it('the Export dialog passes the audit', async () => {
    await L.page.getByRole('button', { name: 'Export', exact: true }).click();
    const dialog = L.page.getByRole('dialog', { name: 'Export video' });
    await dialog.waitFor();
    const failures = await check('11-export');
    for (const name of ['Range', 'Quality']) expect(await dialog.getByLabel(name).evaluate((e) => Math.round(e.getBoundingClientRect().height))).toBe(28);
    await L.page.keyboard.press('Escape');
    await L.page.waitForFunction(() => !document.querySelector('dialog[open]'));
    expect(failures).toEqual([]);
  });

  it('Preview passes the audit and keeps the region sizes of SCR-10', async () => {
    await L.page.getByRole('banner').getByRole('link', { name: 'Preview' }).click(); // the header's, not the Workflow bar step
    await L.page.getByTestId('preview-canvas').waitFor();
    // Preview uses the standard 47 px header (DESIGN_SYSTEM §6.1; DEV-064).
    expect(await check('10-preview', [{ selector: '[data-component="AppHeader"][data-variant="standard"]', dim: 'height', min: 45, max: 49, source: 'header 47' }])).toEqual([]);
  });

  // SCREEN_SPECIFICATIONS.md:152 (SI:669) wants a 320–380 px aside. The app's is 300 px (PreviewScreen.tsx:366), a known
  // deviation listed in the DEV-055 evidence. This pins it: the test turns red when the aside is fixed (then assert
  // 320–380 here) and also when the aside is missing, which an it.fails would hide.
  it('the Preview aside is 300 px wide (known deviation from the spec 320–380 px)', async () => {
    expect(await size('aside[aria-label="Export check"]', 'width')).toBe(300);
  });

  it('Characters passes the audit on every tab and keeps the 232 px cast list of SCR-04', async () => {
    await L.page.goto(L.page.url().replace(/#.*$/, '#/characters'));
    await L.page.getByText('No characters yet').waitFor();
    await L.page.getByRole('button', { name: 'New', exact: true }).click();
    const dialog = L.page.getByRole('dialog', { name: 'New character' });
    await dialog.getByRole('radio', { name: /^Cut-out/ }).check();
    await dialog.getByRole('button', { name: 'torso.png' }).click();
    const failures = await check('characters-new-dialog');
    await dialog.getByRole('button', { name: 'Create character' }).click();
    await L.page.getByRole('heading', { level: 1, name: 'torso' }).waitFor();
    await L.page.getByRole('tab', { name: 'Body parts' }).click();
    await L.page.getByRole('button', { name: 'Add parts…' }).click();
    const parts = L.page.getByRole('dialog', { name: 'Add parts to torso' });
    for (const n of ['head', 'arm']) await parts.getByRole('button', { name: `${n}.png` }).click();
    await parts.getByRole('button', { name: 'Add parts (2)' }).click();
    // SCREEN_SPECIFICATIONS.md:79 (SI:224-228): a 232 px cast list.
    const cast = [
      { selector: 'nav[aria-label="Characters"]', dim: 'width' as const, min: 230, max: 234, source: 'cast list 232' },
      { selector: '[data-component="AppHeader"][data-variant="standard"]', dim: 'height' as const, min: 45, max: 49, source: 'header 47 (DEV-064)' },
    ];
    for (const [tab, shot] of [
      ['Overview', '04-characters'],
      ['Body parts', 'characters-cutout'],
      ['Rigging', 'characters-rigging'],
      ['Expressions', 'characters-expressions'],
    ] as const) {
      await L.page.getByRole('tab', { name: tab }).click();
      await L.page.getByRole('tab', { name: tab, selected: true }).waitFor();
      failures.push(...(await check(shot, cast)));
    }
    expect(failures).toEqual([]);
  });
});
