// DEV-141: Khmer text handling for voice generation. The text is never changed, only cut at safe places.
import { describe, expect, it } from 'vitest';
import { chunkForTts, khmerWarnings, lineLanguage, parseScript, splitSentences } from '../../src/shared/text/khmer';

// Sample narration written for these tests (plain Khmer prose, no third-party text).
const S1 = 'សួស្តីអ្នកទាំងអស់គ្នា!';
const S2 = 'ថ្ងៃនេះយើងនឹងស្វែងយល់ពីរបៀបប្រើប្រាស់បញ្ញាសិប្បនិម្មិតសម្រាប់ផលិតវីដេអូ។';
const S3 = 'ប្រទេសកម្ពុជាមានប្រវត្តិសាស្ត្រដ៏យូរលង់ និងវប្បធម៌ដ៏សម្បូរបែប។';
const LONG = 'ប្រាសាទអង្គរវត្តត្រូវបានសាងសង់ឡើងនៅសតវត្សទីដប់ពីរ ដោយព្រះបាទសូរ្យវរ្ម័នទីពីរ ហើយវាជាប្រាសាទសាសនាដ៏ធំបំផុតមួយនៅលើពិភពលោក ដែលទាក់ទាញភ្ញៀវទេសចរជាច្រើនលាននាក់ជារៀងរាល់ឆ្នាំមកទស្សនា';

const strip = (s: string) => s.replace(/\s+/g, '');
const COENG = '្';

describe('splitSentences', () => {
  it('splits after khan, bariyoosan, ? and ! and keeps every character', () => {
    const parts = splitSentences(`${S1} ${S2}${S3}៕ តើអ្នកដឹងទេ?`);
    expect(parts).toEqual([S1, S2, `${S3}៕`, 'តើអ្នកដឹងទេ?']); // repeated marks stay together
    expect(parts[0]).toBe(S1);
    expect(parts[1]).toBe(S2);
    expect(strip(parts.join(''))).toBe(strip(`${S1} ${S2}${S3}៕ តើអ្នកដឹងទេ?`));
  });
  it('keeps a closing quote with its sentence', () => {
    expect(splitSentences('គាត់និយាយថា «សួស្តី!» ហើយញញឹម។')).toEqual(['គាត់និយាយថា «សួស្តី!»', 'ហើយញញឹម។']);
  });
});

describe('chunkForTts', () => {
  it('packs short sentences together up to the limit', () => {
    expect(chunkForTts(`${S1} ${S2}`, 200)).toEqual([`${S1} ${S2}`]);
    expect(chunkForTts(`${S1} ${S2}`, 80)).toEqual([S1, S2]);
  });
  it('never loses or changes a character', () => {
    for (const max of [20, 40, 80, 120]) {
      const text = `${S1} ${S2} ${LONG}។ ${S3}`;
      const chunks = chunkForTts(text, max);
      expect(strip(chunks.join(''))).toBe(strip(text.normalize('NFC')));
      for (const c of chunks) expect(c.length).toBeLessThanOrEqual(max);
    }
  });
  it('breaks a long sentence with no spaces at word boundaries, never inside a cluster', () => {
    const chunks = chunkForTts(LONG.replace(/ /g, ''), 40);
    expect(chunks.length).toBeGreaterThan(1);
    for (const c of chunks) {
      // A chunk never starts with a subscript sign or a dependent vowel, and never ends with a coeng.
      expect(c.endsWith(COENG)).toBe(false);
      expect(/^[ា-៓]/.test(c)).toBe(false);
    }
  });
  it('returns nothing for blank text', () => {
    expect(chunkForTts('  \n ')).toEqual([]);
  });
});

describe('parseScript', () => {
  it('reads labelled script lines with their numbers, including continuation rows', () => {
    const lines = parseScript(`SCRIPT LINE 1: ${S1}\nSCRIPT LINE 2: ${S2}\n${S3}\n\nScene 4 — ${S1}`);
    expect(lines).toEqual([
      { sceneNumber: 1, text: S1 },
      { sceneNumber: 2, text: `${S2}\n${S3}` },
      { sceneNumber: 4, text: S1 },
    ]);
  });
  it('reads Khmer numerals and numbered lists', () => {
    expect(parseScript(`ឃ្លា ៣: ${S1}`)).toEqual([{ sceneNumber: 3, text: S1 }]);
    expect(parseScript(`1. ${S1}\n2) ${S2}`)).toEqual([
      { sceneNumber: 1, text: S1 },
      { sceneNumber: 2, text: S2 },
    ]);
  });
  it('treats each row as a line when nothing is labelled', () => {
    expect(parseScript(`﻿${S1}\r\n${S2}\r\n\r\n${S3}`)).toEqual([{ text: S1 }, { text: S2 }, { text: S3 }]);
  });
});

describe('khmerWarnings', () => {
  it('advises on Latin digits, Latin words and lines with no Khmer', () => {
    expect(khmerWarnings(S1)).toEqual([]);
    expect(khmerWarnings('ឆ្នាំ 2026').map((w) => w.kind)).toEqual(['latinDigits']);
    expect(khmerWarnings('សួស្តី Alex').map((w) => w.kind)).toEqual(['latinWords']);
    expect(khmerWarnings('2026').map((w) => w.kind)).toEqual(['noKhmer', 'latinDigits']);
    expect(khmerWarnings('안녕하세요').map((w) => w.kind)).toEqual(['noKhmer']);
  });
  it('gives an English line none of the advice, numbers included (VOICE-09)', () => {
    expect(khmerWarnings('Hello')).toEqual([]);
    expect(khmerWarnings('We opened in 2026, at 9:30.')).toEqual([]);
  });
});

describe('English lines (VOICE-09, DEV-220)', () => {
  it('takes the language from the letters: Khmer first, then Latin without Korean', () => {
    expect(lineLanguage('Hello there!')).toBe('en');
    expect(lineLanguage('Café 24')).toBe('en');
    expect(lineLanguage(S1)).toBe('km');
    expect(lineLanguage('Hello Alex, សួស្តី')).toBe('km');
  });
  it('keeps the given language when the letters do not tell', () => {
    for (const text of ['', '2026', '...?!', '안녕하세요', 'Hello 안녕']) {
      expect(lineLanguage(text)).toBe('km');
      expect(lineLanguage(text, 'ko')).toBe('ko');
    }
  });

  it('ends a sentence at a full stop before a space, with its closing quote', () => {
    expect(splitSentences('We went home. It was late. Nobody spoke.')).toEqual(['We went home.', 'It was late.', 'Nobody spoke.']);
    expect(splitSentences('She said “Go.” Then she left. (He stayed.) I can’t. You can.')).toEqual(['She said “Go.”', 'Then she left.', '(He stayed.)', 'I can’t.', 'You can.']);
    expect(splitSentences("I can't. You can.")).toEqual(["I can't.", 'You can.']);
    expect(splitSentences('Wait... what? Yes! Go.')).toEqual(['Wait...', 'what?', 'Yes!', 'Go.']);
  });
  it('does not end one at a decimal, a file name, an abbreviation or an initial', () => {
    for (const s of ['It is 3.5 metres long.', 'Open notes.txt now.', 'Mr. Smith met Dr. Jones.', 'Bring fruit, e.g. apples, at 5 p.m. today.', 'J. Smith wrote it.', 'See No. 5 below.']) expect(splitSentences(s)).toEqual([s]);
    expect(splitSentences('No. I will not.')).toEqual(['No.', 'I will not.']);
  });
  it('splits long English at sentence ends and loses nothing', () => {
    const a = 'The old temple stands beside a wide and quiet river, where the children play.';
    const b = 'Every morning the monks cross the bridge and greet the farmers on their way.';
    const c = 'Dr. Sok has studied its 3.5 metre walls for many years.';
    expect(chunkForTts(`${a} ${b} ${c}`)).toEqual([a, b, c]);
    expect(chunkForTts('Hello there. How are you?')).toEqual(['Hello there. How are you?']);
  });
  it('splits Khmer text as before, a full stop included', () => {
    expect(splitSentences('លោក Smith. មកដល់ហើយ។ អរគុណ។')).toEqual(['លោក Smith. មកដល់ហើយ។', 'អរគុណ។']);
  });
});
