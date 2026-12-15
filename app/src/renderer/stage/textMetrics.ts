// The text box of a text layer (ARC-32; ANIMATION_ENGINE §7): one module for the editor, Preview and export, so
// the evaluator places text where the stage draws it. It follows PixiJS 8.23's rules for the texture it draws
// (CanvasTextMetrics): lines split at \r\n, \r or \n; a line's width is the larger of its advance and its ink
// bounds; every line is the font's height (fonts.ts fontHeight, which the stage's measureFont also returns).
import type { TextContent } from '../../shared/evaluator';
import { fontHeight, fontOf, fontsReady, loadFonts } from './fonts';

/** PixiJS's line split (textTokenization NEWLINE_SPLIT_REGEX). */
export const LINE_BREAK = /\r\n|\r|\n/;

let measure: CanvasRenderingContext2D | null | undefined;

function context(): CanvasRenderingContext2D | null {
  if (measure === undefined) {
    try {
      measure = typeof document !== 'undefined' && typeof navigator !== 'undefined' && !/jsdom/.test(navigator.userAgent) ? document.createElement('canvas').getContext('2d') : null;
    } catch {
      measure = null;
    }
  }
  return measure;
}

export function measureText(t: TextContent): { width: number; height: number } {
  const lines = t.value.split(LINE_BREAK);
  const c = context();
  if (!c) return { width: Math.max(...lines.map((l) => l.length)) * t.fontSize * 0.6, height: lines.length * t.fontSize * 1.2 };
  // Until the faces load, the width is the fallback font's; callers measure again after (useFontsVersion).
  if (!fontsReady(t)) void loadFonts(t);
  c.font = fontOf(t);
  const h = fontHeight(fontOf(t));
  const lineHeight = h ? h.ascent + h.descent : t.fontSize * 1.2;
  const width = Math.max(
    ...lines.map((l) => {
      const m = c.measureText(l);
      // CanvasTextMetrics._measureText: max(advance, actualBoundingBoxRight + actualBoundingBoxLeft).
      return Math.max(m.width, (m.actualBoundingBoxRight ?? 0) + (m.actualBoundingBoxLeft ?? 0));
    }),
  );
  return { width, height: lines.length * lineHeight };
}
