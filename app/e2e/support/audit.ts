// The design audit of the running app (REQ-12 AC1), moved out of design.e2e so AI Studio's steps can use it too.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import type { Page } from 'playwright';
import { APP_DIR } from '../helpers';

const TOKENS_CSS = path.resolve(APP_DIR, '../design/assets/tokens/tokens.css');

/** Dark token colours from the tokens file, as rgb() strings. */
export function tokenColours(): Set<string> {
  const css = readFileSync(TOKENS_CSS, 'utf8');
  const dark = css.slice(0, css.indexOf('[data-theme="light"]'));
  const out = new Set<string>();
  for (const m of dark.matchAll(/#([0-9a-fA-F]{6})/g)) {
    const h = m[1]!;
    out.add(`rgb(${parseInt(h.slice(0, 2), 16)}, ${parseInt(h.slice(2, 4), 16)}, ${parseInt(h.slice(4, 6), 16)})`);
  }
  return out;
}

export async function auditPage(page: Page) {
  return page.evaluate(() => {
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
export function problems(where: string, a: Awaited<ReturnType<typeof auditPage>>, allowed: Set<string>): string[] {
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
