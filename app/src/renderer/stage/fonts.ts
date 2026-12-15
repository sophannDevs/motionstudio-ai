// The faces a text layer needs (SYS-06, DEV-082). The bundled faces are declared with unicode-range, so a face is
// fetched only when some text needs it. Canvas text drawn before its face has loaded falls back to another font
// (HTML Living Standard, canvas `font`), and document.fonts.ready does not load a face nothing has used yet (CSS
// Font Loading, `ready`). The DEV-082 check saw exactly that in export: fallback fonts in the frame. So the stage
// draws a text only once load(font, text) has loaded the faces for its characters. document.fonts.check() is not
// used: it also answers true when a system font has the family's name (CSS Font Loading, check), and the DEV-082
// check met that on Windows with Noto Sans KR installed: check() said true, every bundled Noto Sans KR face was
// still unloaded, and the canvas drew a fallback font, because the bundled family hides the system one.
import type { TextContent } from '../../shared/evaluator';

type FontKey = Pick<TextContent, 'value' | 'fontFamily' | 'fontSize'>;

/** PixiJS measures a font's height with this Latin sample (CanvasTextMetrics METRICS_STRING and BASELINE_SYMBOL), so its faces load too. */
const HEIGHT_SAMPLE = '|ÉqÅM';
/**
 * Remembered outcomes; when full, the oldest is forgotten first, so typing cannot grow them without bound [A]. An
 * outcome is kept per font and set of characters (the faces a text needs depend only on its characters), so an
 * export, which loads every text first, stays far below this.
 */
const MAX_REMEMBERED = 4096;

export const fontOf = (t: Pick<TextContent, 'fontFamily' | 'fontSize'>): string => `${t.fontSize}px "${t.fontFamily}"`;
const charsOf = (value: string) => [...new Set(value)].sort().join('');
const keyOf = (t: FontKey) => `${fontOf(t)}\n${charsOf(t.value)}`;

const ready = new Set<string>();
const failed = new Set<string>();
const loading = new Map<string, Promise<boolean>>();
const handlers = new Set<() => void>();
let version = 0;

const fonts = (): FontFaceSet | undefined => (typeof document !== 'undefined' && document.fonts ? document.fonts : undefined);

function remember(set: Set<string>, key: string) {
  if (set.size >= MAX_REMEMBERED) set.delete(set.values().next().value!);
  set.add(key);
}

/** True once a load of the text's faces has finished here (or nothing can load fonts, as in jsdom). */
export function fontsReady(t: FontKey): boolean {
  return !fonts() || ready.has(keyOf(t));
}

/** True when loading the text's faces failed; the stage then draws it with whatever font the browser has. */
export const fontsFailed = (t: FontKey): boolean => failed.has(keyOf(t));

/**
 * Loads the faces the text needs and resolves true when they all loaded. A load runs once per text at a time; a text
 * already loaded costs one call that resolves at once. No matching face means a system font, which needs no load.
 */
export function loadFonts(t: FontKey): Promise<boolean> {
  const f = fonts();
  if (!f || fontsReady(t)) return Promise.resolve(true);
  const key = keyOf(t);
  if (failed.has(key)) return Promise.resolve(false);
  const running = loading.get(key);
  if (running) return running;
  const font = fontOf(t);
  const sample = charsOf(t.value) + HEIGHT_SAMPLE;
  const p = f
    .load(font, sample)
    .then(
      (faces) => faces.every((face) => face.status === 'loaded'),
      () => false,
    )
    .then((ok) => {
      loading.delete(key);
      remember(ok ? ready : failed, key);
      heights.clear(); // heights measured before the faces loaded were the fallback font's
      version += 1;
      for (const h of handlers) h();
      return ok;
    });
  loading.set(key, p);
  return p;
}

const heights = new Map<string, { ascent: number; descent: number }>();
let probe: CanvasRenderingContext2D | null | undefined;

/**
 * A line's ascent and descent for a CSS font: the larger of the Latin sample's ink (what PixiJS measures) and the
 * font's own ascent and descent. Khmer stacks reach above and below the sample: the DEV-082 check measured the
 * cue 1 line at 55.0/15.5 px against the sample's 53.0/14.0 at 56 px, so PixiJS clipped it; the font's own
 * metrics (60.0/16.0) contain it. The stage sizes text textures with this, and the editor its text boxes.
 */
export function fontHeight(font: string): { ascent: number; descent: number } | null {
  const hit = heights.get(font);
  if (hit) return hit;
  if (probe === undefined) {
    try {
      probe = typeof document !== 'undefined' && typeof navigator !== 'undefined' && !/jsdom/.test(navigator.userAgent) ? document.createElement('canvas').getContext('2d') : null;
    } catch {
      probe = null;
    }
  }
  if (!probe) return null;
  probe.font = font;
  const m = probe.measureText(HEIGHT_SAMPLE);
  const h = { ascent: Math.max(m.actualBoundingBoxAscent, m.fontBoundingBoxAscent), descent: Math.max(m.actualBoundingBoxDescent, m.fontBoundingBoxDescent) };
  if (heights.size >= MAX_REMEMBERED) heights.delete(heights.keys().next().value!);
  heights.set(font, h);
  return h;
}

/** Called after a load finishes, so callers measure and draw the text again. */
export function onFontsLoaded(handler: () => void): () => void {
  handlers.add(handler);
  return () => handlers.delete(handler);
}

/** Changes after each finished load; the editor uses it to measure text again. */
export const fontsVersion = (): number => version;
