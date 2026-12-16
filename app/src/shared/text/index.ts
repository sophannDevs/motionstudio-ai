// Text and script helpers (ARCHITECTURE §15, shared/text; SYS-06): the bundled fonts and which of them a script
// needs. Pure, so the editor, the export check and main use the same answer.
import type { Layer } from '../schema';

export type TextFont = NonNullable<Layer['text']>['fontFamily'];

/** The bundled families, the only choices (SYS-06 AC1). */
export const TEXT_FONTS: readonly TextFont[] = ['Inter', 'Noto Sans Khmer', 'Noto Sans KR'];

const KHMER = /[ក-៿᧠-᧿]/;
const HANGUL = /[ᄀ-ᇿ㄰-㆏ꥠ-꥿가-힯ힰ-퟿]/;

/** The scripts of the text that one bundled family covers and the others do not, with that family. */
export function scriptsIn(value: string): { script: 'Khmer' | 'Korean'; font: TextFont }[] {
  const out: { script: 'Khmer' | 'Korean'; font: TextFont }[] = [];
  if (KHMER.test(value)) out.push({ script: 'Khmer', font: 'Noto Sans Khmer' });
  if (HANGUL.test(value)) out.push({ script: 'Korean', font: 'Noto Sans KR' });
  return out;
}

/** The bundled font made for the text's script, when the text has Khmer or Hangul; otherwise null. */
export function fontForScript(value: string): TextFont | null {
  return scriptsIn(value)[0]?.font ?? null;
}

/** Scripts of the text that its font does not cover: their letters are drawn with a font of the computer. */
export function uncoveredScripts(value: string, font: TextFont): { script: 'Khmer' | 'Korean'; font: TextFont }[] {
  return scriptsIn(value).filter((s) => s.font !== font);
}
