// A dialogue script with scenes and speakers (STORY-03, DEV-200): "[Scene: …]" rows start a scene and
// "Name: line" rows are spoken lines, the approved AI Studio's format (design F-AIS-01). Pure; the line text is
// kept as written. `parseScript` in khmer.ts stays as it is for the Voiceover screen's unnamed lines.

/** [A] in the plan, except `chars`, the design's cap. A line of 120 is at most three caption rows. */
export const SCRIPT_LIMITS = { chars: 20_000, scenes: 10, lines: 60, lineChars: 120, speakers: 4, nameChars: 40, titleChars: 120 } as const;

export interface DialogueRow {
  speaker: string;
  text: string;
}
export interface DialogueScript {
  scenes: { title: string; lines: DialogueRow[] }[];
  /** Each name once, spelled as first written, in order of first speaking. */
  speakers: string[];
}
export interface ScriptProblem {
  /** 1-based row of the input; 0 when the problem is the script as a whole. */
  row: number;
  message: string;
}
export type ScriptResult = { ok: true; script: DialogueScript } | { ok: false; problems: ScriptProblem[] };

/** Speaker and character names match ignoring case and surrounding space ("ALEX" is Alex). */
export const speakerKey = (name: string): string => name.normalize('NFC').trim().toLocaleLowerCase('en');

const HEADING = /^\[(.*)\]$/;
/** "Scene 2:" before a title; only as a word of its own, so "[Scenery]" keeps its title. */
const HEADING_PREFIX = /^(?:scene|ឈុត)(?=$|[\s0-9០-៩:：៖\-–—.])\s*[0-9០-៩]*\s*[:：៖\-–—.]?\s*/i;
/** The part before the first colon (or the Khmer ៖). */
const NAMED = /^([^:：៖]*)[:：៖](.*)$/;
/** A name is short, is not a number and has no sentence mark, so "10:30" or "ចាំ។ មើល៖" is not a speaker. */
const NOT_A_NAME = /^[0-9០-៩\s.]*$|[។៕?!？！[\]]/;

export function parseDialogueScript(raw: string): ScriptResult {
  if (raw.length > SCRIPT_LIMITS.chars) return { ok: false, problems: [{ row: 0, message: `The script is longer than ${SCRIPT_LIMITS.chars.toLocaleString('en')} characters.` }] };
  const problems: ScriptProblem[] = [];
  const scenes: { title: string; row: number; lines: (DialogueRow & { row: number })[] }[] = [];
  const names = new Map<string, string>();
  let current: (DialogueRow & { row: number }) | null = null;
  const rows = raw.replace(/^\uFEFF/, '').split(/\r\n?|\n/);

  rows.forEach((full, i) => {
    const row = i + 1;
    const text = full.trim();
    if (text === '') {
      current = null;
      return;
    }
    const heading = HEADING.exec(text);
    if (heading) {
      current = null;
      const inner = heading[1]!.trim();
      const title = inner.replace(HEADING_PREFIX, '').trim() || inner;
      if (title.length > SCRIPT_LIMITS.titleChars) problems.push({ row, message: `The scene title is longer than ${SCRIPT_LIMITS.titleChars} characters.` });
      scenes.push({ title: title || `Scene ${scenes.length + 1}`, row, lines: [] });
      return;
    }
    const named = NAMED.exec(text);
    const name = named?.[1]!.trim() ?? '';
    if (named && name !== '' && name.length <= SCRIPT_LIMITS.nameChars && !NOT_A_NAME.test(name)) {
      const key = speakerKey(name);
      if (!names.has(key)) names.set(key, name);
      if (scenes.length === 0) scenes.push({ title: 'Scene 1', row, lines: [] });
      current = { speaker: names.get(key)!, text: named[2]!.trim(), row };
      scenes[scenes.length - 1]!.lines.push(current);
      return;
    }
    if (current) current.text = `${current.text}\n${text}`.trim();
    else problems.push({ row, message: 'No speaker. Write the line as "Name: text".' });
  });

  let lines = 0;
  for (const scene of scenes) {
    if (scene.lines.length === 0) problems.push({ row: scene.row, message: 'This scene has no lines.' });
    for (const l of scene.lines) {
      lines++;
      if (l.text === '') problems.push({ row: l.row, message: `${l.speaker} has no text.` });
      else if (l.text.length > SCRIPT_LIMITS.lineChars) problems.push({ row: l.row, message: `The line has ${l.text.length} characters; split it into lines of at most ${SCRIPT_LIMITS.lineChars}.` });
    }
  }
  if (lines === 0 && problems.length === 0) problems.push({ row: 0, message: 'The script has no lines.' });
  if (scenes.length > SCRIPT_LIMITS.scenes) problems.push({ row: 0, message: `At most ${SCRIPT_LIMITS.scenes} scenes.` });
  if (lines > SCRIPT_LIMITS.lines) problems.push({ row: 0, message: `At most ${SCRIPT_LIMITS.lines} lines.` });
  if (names.size > SCRIPT_LIMITS.speakers) problems.push({ row: 0, message: `At most ${SCRIPT_LIMITS.speakers} speakers; the script has ${names.size}.` });
  if (problems.length > 0) return { ok: false, problems: problems.sort((a, b) => a.row - b.row) };

  return {
    ok: true,
    script: {
      scenes: scenes.map((s) => ({ title: s.title, lines: s.lines.map(({ speaker, text }) => ({ speaker, text })) })),
      speakers: [...names.values()],
    },
  };
}
