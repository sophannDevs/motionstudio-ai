// What the four AI Studio steps know (STORY-05, DEV-202), derived from the project and the choices not saved in it.
// Pure, so it can be tested without the screen.
import { characterReadiness } from '../../../shared/character';
import type { ProjectDocument } from '../../../shared/schema';
import { parseDialogueScript, type DialogueScript, type ScriptResult } from '../../../shared/text/script';
import { madeFromPlan } from '../../state/promptStudio';
import { castScript, lineStatus, matchSpeakers, orderedLines, scriptProblem, type CastScript } from '../../state/voiceCommands';

export const STEP_TITLES = ['Content', 'Asset mapping', 'Voices', 'Review and apply'] as const;
export type StepNumber = 1 | 2 | 3 | 4;

/**
 * A line's rows as the text box takes them, so that reading them again gives the same text and the line keeps
 * its audio. A row the parser would not read as a continuation joins the row before.
 */
function asRows(text: string): string {
  const [first = '', ...rest] = text.split('\n').map((row) => row.trim()).filter(Boolean);
  return rest.reduce((out, row) => {
    const read = parseDialogueScript(`a: b\n${row}`);
    const continues = read.ok && read.script.scenes.length === 1 && read.script.scenes[0]!.lines.length === 1;
    return `${out}${continues ? '\n' : ' '}${row}`;
  }, first);
}
const sameText = (text: string) => text.replace(/\s+/g, ' ').trim();

/** The project's saved lines as a script, when every line names a character and every scene has a line. */
export function savedScript(doc: ProjectDocument): DialogueScript | null {
  const lines = orderedLines(doc);
  // The lines of an animation made from a prompt belong to the prompt.
  if (lines.length === 0 || madeFromPlan(doc)) return null;
  const scenes: DialogueScript['scenes'] = [];
  for (const sceneId of doc.order.scenes) {
    const own = lines.filter((l) => l.sceneId === sceneId);
    if (own.length === 0 || own.some((l) => l.speakerId === undefined || !doc.entities.characters[l.speakerId])) return null;
    scenes.push({ title: doc.entities.scenes[sceneId]!.title, lines: own.map((l) => ({ speaker: doc.entities.characters[l.speakerId!]!.name, text: l.text })) });
  }
  return { scenes, speakers: [...new Set(scenes.flatMap((s) => s.lines.map((l) => l.speaker)))] };
}

/** The script as the text box takes it. */
export const scriptText = (script: DialogueScript): string =>
  script.scenes.map((s) => [`[Scene: ${s.title}]`, ...s.lines.map((l) => `${l.speaker}: ${asRows(l.text)}`)].join('\n')).join('\n');

/** The script with some lines given to another of its speakers, keyed by line number from 0. */
export function reassign(script: DialogueScript, speakerOfLine: Readonly<Record<number, string>>): DialogueScript {
  let n = 0;
  const scenes = script.scenes.map((s) => ({
    title: s.title,
    lines: s.lines.map((l) => {
      const to = speakerOfLine[n++];
      return { speaker: to !== undefined && script.speakers.includes(to) ? to : l.speaker, text: l.text };
    }),
  }));
  return { scenes, speakers: [...new Set(scenes.flatMap((s) => s.lines.map((l) => l.speaker)))] };
}

/** True when the project's scenes and lines already are this script, so saving it would change nothing. */
export function matchesSaved(doc: ProjectDocument, input: CastScript): boolean {
  const lines = orderedLines(doc);
  const saved = doc.order.scenes.map((id) => [doc.entities.scenes[id]!.title, lines.filter((l) => l.sceneId === id).map((l) => [l.speakerId, sameText(l.text)])]);
  return JSON.stringify(saved) === JSON.stringify(input.scenes.map((s) => [s.title, s.lines.map((l) => [l.characterId, sameText(l.text)])]));
}

/** Every image a character shows. */
function characterImages(doc: ProjectDocument): Set<string> {
  const ids = new Set<string>();
  for (const c of Object.values(doc.entities.characters)) {
    if (c.imageAssetId !== undefined) ids.add(c.imageAssetId);
    for (const p of Object.values(c.rig?.parts ?? {})) if (p.assetId !== undefined) ids.add(p.assetId);
    for (const s of Object.values(c.rig?.swapSets ?? {})) for (const v of s.variants) ids.add(v.assetId);
  }
  return ids;
}

/** The one image no character uses, when there is exactly one: the obvious background. */
export function defaultBackground(doc: ProjectDocument): string | null {
  const used = characterImages(doc);
  const free = Object.values(doc.entities.assets).filter((a) => a.kind === 'image' && !used.has(a.id));
  return free.length === 1 ? free[0]!.id : null;
}

export interface FlowChoices {
  text: string;
  /** Characters chosen by hand; other speakers are matched by name. */
  cast: Readonly<Record<string, string>>;
  speakerOfLine: Readonly<Record<number, string>>;
  background: string | null;
}

export interface Flow {
  parsed: ScriptResult;
  /** The script after per-line speaker changes, or null while it cannot be read. */
  script: DialogueScript | null;
  cast: Record<string, string>;
  background: string;
  input: CastScript | null;
  /** The project already holds this script's scenes and lines. */
  saved: boolean;
  /** Why each step is not complete, or null. */
  problems: [content: string | null, mapping: string | null, voices: string | null];
  /** The last step that can be opened. */
  reach: StepNumber;
}

/**
 * The saved speaker whose name the parser cannot read, when the edited text has a row for them: reading it
 * would join that row to the line before.
 */
function unreadableSpeaker(saved: DialogueScript, text: string): string | null {
  const reads = (name: string) => {
    const r = parseDialogueScript(`${name}: a`);
    return r.ok && r.script.speakers[0] === name;
  };
  return saved.speakers.find((name) => !reads(name) && text.split('\n').some((row) => row.trim().startsWith(`${name}:`))) ?? null;
}

export function flowState(doc: ProjectDocument, choices: FlowChoices, missing: ReadonlySet<string>): Flow {
  const kept = savedScript(doc);
  // Text left as it was is taken from the records: a character's name need not be one the parser reads.
  const untouched = kept !== null && choices.text === scriptText(kept);
  const parsed: ScriptResult = untouched ? { ok: true, script: kept } : parseDialogueScript(choices.text);
  const script = parsed.ok ? reassign(parsed.script, choices.speakerOfLine) : null;
  const odd = kept && !untouched ? unreadableSpeaker(kept, choices.text) : null;
  const content =
    choices.text.trim() === ''
      ? 'Paste or open a script first.'
      : odd !== null
        ? `“${odd}” cannot be read as a speaker name. Rename the character before editing the script here.`
        : parsed.ok
          ? null
          : `${parsed.problems[0]!.row > 0 ? `Row ${parsed.problems[0]!.row}: ` : ''}${parsed.problems[0]!.message}`;

  const cast = script ? { ...matchSpeakers(doc, script.speakers), ...choices.cast } : {};
  const background = choices.background ?? defaultBackground(doc) ?? '';
  const cut = script ? castScript(doc, script, cast) : null;
  const input = cut?.ok ? cut.input : null;
  const saved = input !== null && matchesSaved(doc, input);

  let mapping: string | null = content;
  if (mapping === null && cut && !cut.ok) mapping = cut.reason;
  if (mapping === null && script) {
    for (const speaker of script.speakers) {
      const c = doc.entities.characters[cast[speaker]!]!;
      if (c.kind === 'voiceOnly') continue; // heard and captioned, not shown
      const r = characterReadiness(doc, c);
      if (!r.ready) {
        mapping = `${c.name} is not ready: ${r.blockers[0]}`;
        break;
      }
    }
  }
  if (mapping === null) {
    const image = doc.entities.assets[background];
    if (!image || image.kind !== 'image') mapping = 'Choose a background.';
    else if (missing.has(background)) mapping = 'The background’s file is missing. Choose another, or relink it.';
  }
  // Saving replaces scenes and lines, so it is refused where DEV-200 refuses it; a saved script needs no saving.
  if (mapping === null && input && !saved) mapping = scriptProblem(doc, input);

  const stale = saved ? orderedLines(doc).filter((l) => lineStatus(doc, l) !== 'ready').length : 0;
  const voices = mapping !== null ? mapping : !saved ? 'Continue to voices to save the script first.' : stale > 0 ? `${stale} line${stale === 1 ? ' needs' : 's need'} audio.` : null;

  const reach: StepNumber = content !== null ? 1 : mapping !== null || !saved ? 2 : stale > 0 ? 3 : 4;
  return { parsed, script, cast, background, input, saved, problems: [content, mapping, voices], reach };
}

/** Script text typed here that the project does not hold, so leaving would lose it. */
export function unsavedText(doc: ProjectDocument, text: string, flow: Flow): boolean {
  if (text.trim() === '' || flow.saved) return false;
  const saved = savedScript(doc);
  return saved === null || scriptText(saved) !== text;
}
