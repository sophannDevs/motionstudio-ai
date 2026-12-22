// DEV-200 (STORY-03 criteria 1 and 2): the dialogue script parser.
import { describe, expect, it } from 'vitest';
import { SCRIPT_LIMITS, parseDialogueScript, type ScriptResult } from '../../src/shared/text/script';

const script = (r: ScriptResult) => {
  if (!r.ok) throw new Error(r.problems.map((p) => `${p.row}: ${p.message}`).join(' | '));
  return r.script;
};
const problems = (raw: string) => {
  const r = parseDialogueScript(raw);
  return r.ok ? [] : r.problems;
};
const rows = (raw: string) => problems(raw).map((p) => p.row);

const HELLO = 'សួស្តីអ្នកទាំងអស់គ្នា!';
const THANKS = 'សូមអរគុណសម្រាប់ការទស្សនា។';

describe('parseDialogueScript', () => {
  it('reads scenes, speakers and lines, with the line text as written', () => {
    const s = script(parseDialogueScript(`[Scene: ថ្នាក់រៀន]\nAlex: ${HELLO}\nMia: ${THANKS}\n\n[ឈុត ២ — ក្រៅ]\nAlex: Apache Kafka ជាអ្វី?`));
    expect(s.speakers).toEqual(['Alex', 'Mia']);
    expect(s.scenes).toEqual([
      { title: 'ថ្នាក់រៀន', lines: [{ speaker: 'Alex', text: HELLO }, { speaker: 'Mia', text: THANKS }] },
      { title: 'ក្រៅ', lines: [{ speaker: 'Alex', text: 'Apache Kafka ជាអ្វី?' }] },
    ]);
  });

  it('puts lines before the first heading in scene 1, and accepts ：, ៖, CRLF and a byte-order mark', () => {
    const s = script(parseDialogueScript(`\uFEFFតារា៖ ${HELLO}\r\nមាលា：${THANKS}\r\n[បញ្ចប់]\r\nតារា: បាទ`));
    expect(s.speakers).toEqual(['តារា', 'មាលា']);
    expect(s.scenes.map((x) => [x.title, x.lines.length])).toEqual([['Scene 1', 2], ['បញ្ចប់', 1]]);
    expect(s.scenes[0]!.lines[1]!.text).toBe(THANKS);
  });

  it('drops "Scene N:" from a heading only when it is a word of its own', () => {
    const titles = ['[Scenery]', '[ឈុតខ្មែរ]', '[Scene]', '[Scene 2: ផ្ទះ]', '[ឈុត១ ផ្ទះ]'];
    const s = script(parseDialogueScript(titles.map((t) => `${t}\nAlex: ${HELLO}`).join('\n')));
    expect(s.scenes.map((x) => x.title)).toEqual(['Scenery', 'ឈុតខ្មែរ', 'Scene', 'ផ្ទះ', 'ផ្ទះ']);
  });

  it('matches one speaker written in two cases, keeping the first spelling', () => {
    const s = script(parseDialogueScript(`ALEX: ${HELLO}\nAlex : ${THANKS}`));
    expect(s.speakers).toEqual(['ALEX']);
    expect(s.scenes[0]!.lines.map((l) => l.speaker)).toEqual(['ALEX', 'ALEX']);
  });

  it('continues a line with a row that names nobody, including one with a time or a sentence before a colon', () => {
    const s = script(parseDialogueScript(`Alex: ${HELLO}\n10:30 ព្រឹក\n${THANKS} ចាំមើល៖ នេះ`));
    expect(s.speakers).toEqual(['Alex']);
    expect(s.scenes[0]!.lines).toEqual([{ speaker: 'Alex', text: `${HELLO}\n10:30 ព្រឹក\n${THANKS} ចាំមើល៖ នេះ` }]);
  });

  it('reports every row that cannot be read, by number', () => {
    expect(rows(`គ្មានអ្នកនិយាយ\nAlex: ${HELLO}`)).toEqual([1]);
    // A blank row or a heading ends a line, so the next nameless row has no speaker.
    expect(rows(`Alex: ${HELLO}\n\nគ្មានអ្នកនិយាយ`)).toEqual([3]);
    expect(rows(`Alex: ${HELLO}\n[២]\nគ្មានអ្នកនិយាយ\nAlex: ${THANKS}`)).toEqual([3]);
    expect(rows(`[មួយ]\n[ពីរ]\nAlex: ${HELLO}`)).toEqual([1]);
    expect(rows(`Alex:\nMia: ${HELLO}`)).toEqual([1]);
  });

  it('keeps the limits', () => {
    expect(rows(`Alex: ${'ក'.repeat(SCRIPT_LIMITS.lineChars)}`)).toEqual([]);
    expect(problems(`Alex: ${'ក'.repeat(SCRIPT_LIMITS.lineChars + 1)}`)[0]).toMatchObject({ row: 1, message: expect.stringContaining('split it') });
    expect(problems(['A', 'B', 'C', 'D', 'E'].map((n) => `${n}: ${HELLO}`).join('\n'))[0]!.message).toContain('At most 4 speakers');
    expect(problems(Array.from({ length: 61 }, () => `A: ${HELLO}`).join('\n'))[0]!.message).toContain('At most 60 lines');
    expect(problems(Array.from({ length: 11 }, (_, i) => `[${i}]\nA: ${HELLO}`).join('\n'))[0]!.message).toContain('At most 10 scenes');
    expect(problems('x'.repeat(SCRIPT_LIMITS.chars + 1))[0]).toMatchObject({ row: 0 });
    expect(problems('\n  \n')).toEqual([{ row: 0, message: 'The script has no lines.' }]);
  });
});
