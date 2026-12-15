// REQ-12 AC1, AC2, AC5 (part) and navigation, checked in the running desktop app. Screenshots go to
// test-results/ (ignored) for comparison with design/screenshots/.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { APP_DIR, launch, type Launched } from './helpers';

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
  await L?.close();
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
    for (const el of Array.from(document.querySelectorAll<HTMLElement>('body *'))) {
      if (el.closest('[hidden]') || el.closest('dialog:not([open])')) continue;
      const cs = getComputedStyle(el);
      for (const p of colourProps) {
        const v = cs[p];
        // Only opaque colours count; transparent and alpha variants of tokens are skipped.
        if (/^rgb\(/.test(v) && !colours.has(v)) colours.set(v, `${el.tagName.toLowerCase()}.${p}`);
      }
      if (el.tagName === 'BUTTON') {
        const r = el.getBoundingClientRect();
        if (r.height > 0) buttons.push({ text: (el.textContent ?? '').trim().slice(0, 30), h: Math.round(r.height), w: Math.round(r.width), size: el.getAttribute('data-size') });
      }
    }
    return { colours: [...colours.entries()], buttons, font: getComputedStyle(document.body).fontFamily };
  });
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
      const header = box(document.querySelector('[data-component="AppHeader"]'))!;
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
      const a = await audit();
      for (const [c, where] of a.colours) if (!allowed.has(c)) failures.push(`${p}: ${c} at ${where}`);
      for (const b of a.buttons.filter((b) => b.size !== null)) if (![26, 28, 32].includes(b.h)) failures.push(`${p}: button ${b.text} ${b.h}px`);
    }
    await L.page.goto('app://bundle/index.html#/home');
    await L.page.getByRole('button', { name: 'Help' }).click();
    await L.page.locator('dialog[open]').waitFor();
    for (const tab of ['About', 'Licences']) {
      await L.page.getByRole('tab', { name: tab }).click();
      const a = await audit();
      for (const [c, where] of a.colours) if (!allowed.has(c)) failures.push(`help/${tab}: ${c} at ${where}`);
      for (const b of a.buttons.filter((b) => b.size !== null)) if (![26, 28, 32].includes(b.h)) failures.push(`help/${tab}: button ${b.text} ${b.h}px`);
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
      if (label === 'My Projects' || label === 'Asset Library' || label === 'Character Library') continue; // built in M1 and M6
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
