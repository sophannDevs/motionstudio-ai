// Khmer script handling for voice generation (VOICE-06). Pure TypeScript; no Electron, no Node APIs.
// The text is never rewritten: chunks are exact slices of the input (minus surrounding whitespace),
// so the engine receives the original Khmer script. Cuts fall only on sentence marks, spaces or
// word boundaries (ICU's Khmer dictionary through Intl.Segmenter), and never inside a grapheme
// cluster, so a coeng (U+17D2) subscript or a dependent vowel is never separated from its base.
// English lines are told apart by their letters (VOICE-09): they get no Khmer advice, and a full stop ends a sentence.
import type { DialogueLine } from '../schema';
import { scriptsIn } from '.';

/** Khmer block U+1780–U+17FF and Khmer Symbols U+19E0–U+19FF. */
export const KHMER_RE = /[ក-៿᧠-᧿]/;
/** Sentence ends: khan (។), bariyoosan (៕), and ? ! with their full-width forms. */
const SENTENCE_END = /[។៕?!？！]/;
/** Chunk size for one generation call. TE-05 saw possibly cut takes near 4 s, so chunks stay short [A]. */
export const DEFAULT_MAX_CHARS = 120;

export const hasKhmer = (s: string): boolean => KHMER_RE.test(s);

/**
 * A line's language, from its letters (VOICE-09): any Khmer letter means Khmer; else Latin letters without Korean
 * ones mean English. Text that tells nothing (digits, marks, Korean) keeps `otherwise`.
 */
export function lineLanguage(text: string, otherwise: DialogueLine['lang'] = 'km'): DialogueLine['lang'] {
  if (hasKhmer(text)) return 'km';
  return /\p{Script=Latin}/u.test(text) && scriptsIn(text).length === 0 ? 'en' : otherwise;
}

/**
 * English words whose full stop does not end a sentence, and single letters (e.g., p.m., J. Smith) but not the end
 * of "can't.". One that does end a sentence is not cut there; the text is then cut at the next mark.
 */
const ABBREVIATION = /(?:^|[^\p{L}\p{N}])(?:mr|mrs|ms|dr|prof|sr|jr|st|vs|etc|approx|dept)\.$|(?:^|[^\p{L}\p{N}'’])\p{L}\.$/iu;

/** Whether the full stop at the end of `before` ends an English sentence, given the text after it. */
function fullStopEnds(before: string, after: string): boolean {
  if (!/^[”"'’»)\]]*\s/.test(after) || ABBREVIATION.test(before)) return false;
  // "No. 5" is a number; "No. I won't." is a sentence.
  return !(/(?:^|[^\p{L}\p{N}])no\.$/iu.test(before) && /^\s+\d/.test(after));
}

function segments(text: string, granularity: 'grapheme' | 'word'): string[] {
  return [...new Intl.Segmenter('km', { granularity }).segment(text)].map((s) => s.segment);
}

/**
 * Splits text after each sentence mark (and a following closing quote or bracket), keeping every character.
 * In an English text a full stop before a space is a sentence mark too, except in a common abbreviation.
 */
export function splitSentences(text: string): string[] {
  const out: string[] = [];
  let cur = '';
  const english = lineLanguage(text) === 'en';
  const g = segments(text, 'grapheme');
  for (let i = 0; i < g.length; i++) {
    const ch = g[i]!;
    cur += ch;
    const stop = english && ch === '.' && fullStopEnds(cur, g.slice(i + 1, i + 12).join(''));
    if (ch === '\n' || stop || (SENTENCE_END.test(ch) && !SENTENCE_END.test(g[i + 1] ?? ''))) {
      while (i + 1 < g.length && (/^[”"'»)\]」』]$/.test(g[i + 1]!) || (stop && g[i + 1] === '’'))) cur += g[++i]!;
      out.push(cur);
      cur = '';
    }
  }
  if (cur) out.push(cur);
  return out.map((s) => s.trim()).filter((s) => s.length > 0);
}

/** Breaks one over-long sentence at word boundaries; a single word longer than max is cut at grapheme boundaries. */
function breakLong(sentence: string, max: number): string[] {
  const out: string[] = [];
  let cur = '';
  const flush = () => {
    if (cur.trim()) out.push(cur.trim());
    cur = '';
  };
  for (const w of segments(sentence, 'word')) {
    if (cur.length + w.length <= max) {
      cur += w;
      continue;
    }
    flush();
    if (w.length <= max) {
      cur = w;
      continue;
    }
    for (const g of segments(w, 'grapheme')) {
      if (cur.length + g.length > max) flush();
      cur += g;
    }
  }
  flush();
  return out;
}

/**
 * Chunks for one generation call each. Whole sentences are packed together up to `max` characters;
 * a longer sentence is broken at word boundaries. Joining the chunks with the removed whitespace gives
 * back the input, so no character is lost or changed.
 */
export function chunkForTts(text: string, max = DEFAULT_MAX_CHARS): string[] {
  const chunks: string[] = [];
  let buf = '';
  for (const s of splitSentences(text.normalize('NFC'))) {
    if (s.length > max) {
      if (buf) chunks.push(buf);
      buf = '';
      chunks.push(...breakLong(s, max));
      continue;
    }
    const joined = buf ? `${buf} ${s}` : s;
    if (joined.length <= max) buf = joined;
    else {
      chunks.push(buf);
      buf = s;
    }
  }
  if (buf) chunks.push(buf);
  return chunks;
}

export interface ScriptLine {
  /** 1-based scene number given in the script ("SCRIPT LINE 3:", "Scene 3 -", "3."), if any. */
  sceneNumber?: number;
  text: string;
}

const LABEL = /^\s*(?:\[?\s*(?:script\s*line|line|scene|ឃ្លា|ឈុត)\s*#?\s*([0-9០-៩]+)\s*\]?|([0-9០-៩]+)\s*[.)])\s*[:：\-–—.)]?\s*/i;
const KHMER_DIGITS = '០១២៣៤៥៦៧៨៩';
const toNumber = (s: string) => Number([...s].map((c) => (KHMER_DIGITS.includes(c) ? String(KHMER_DIGITS.indexOf(c)) : c)).join(''));

/**
 * Reads a script into lines. Labelled lines ("SCRIPT LINE 1: …", "Scene 2 — …", "3. …") start a new line
 * and carry their number; unlabelled rows continue the current labelled line, or each stand alone when
 * the script has no labels. Blank rows separate lines. Only the label is removed; the text is kept as written.
 */
export function parseScript(raw: string): ScriptLine[] {
  const rows = raw.replace(/\r\n?/g, '\n').replace(/^﻿/, '').split('\n');
  const labelled = rows.some((r) => LABEL.test(r) && hasKhmerOrText(r.replace(LABEL, '')));
  const out: ScriptLine[] = [];
  let cur: ScriptLine | null = null;
  for (const row of rows) {
    if (row.trim() === '') {
      cur = null;
      continue;
    }
    const m = LABEL.exec(row);
    if (labelled && m) {
      const n = m[1] ?? m[2];
      cur = { ...(n ? { sceneNumber: toNumber(n) } : {}), text: row.replace(LABEL, '').trim() };
      out.push(cur);
    } else if (labelled && cur) {
      cur.text = `${cur.text}\n${row.trim()}`.trim();
    } else {
      cur = { text: row.trim() };
      out.push(cur);
      if (!labelled) cur = null;
    }
  }
  return out.filter((l) => l.text.length > 0);
}
function hasKhmerOrText(s: string) {
  return s.trim().length > 0;
}

export interface TextWarning {
  kind: 'latinDigits' | 'noKhmer' | 'latinWords';
  message: string;
}

/** Advice only; the text is never changed automatically. An English line gets none (VOICE-09); `lang` is its saved language. */
export function khmerWarnings(text: string, lang?: DialogueLine['lang']): TextWarning[] {
  const w: TextWarning[] = [];
  if (lineLanguage(text, lang) === 'en') return w;
  if (!hasKhmer(text)) w.push({ kind: 'noKhmer', message: 'This line has no Khmer script.' });
  if (/[0-9]/.test(text)) w.push({ kind: 'latinDigits', message: 'Numbers may be read unclearly. Consider writing them in Khmer words.' });
  if (hasKhmer(text) && /[A-Za-z]{2,}/.test(text)) w.push({ kind: 'latinWords', message: 'Latin words in a Khmer line may be pronounced in another accent.' });
  return w;
}
