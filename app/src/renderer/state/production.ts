// "Build animation from script" (STORY-04, DEV-201): the voice sync with scene fitting, then the staging rules,
// in one recipe, so it is one undo step. The review's dry run uses the same recipe on a copy.
import { current, produce, type Draft } from 'immer';
import type { SoundPeaks } from '../../shared/audio';
import { mouthLines, stageScript, stagingProblem, stagingSummary, stagingWarnings, speakingCharacters, type SceneSummary, type StageChoices } from '../../shared/commands';
import { characterContentSize } from '../../shared/evaluator';
import { TIMEBASE, validateProject, type ProjectDocument } from '../../shared/schema';
import { editorContext, measureText } from '../features/editor/stageContext';
import { editedVoices, lineStatus, orderedLines, voiceCommands } from './voiceCommands';

export const BUILD_LABEL = 'Build animation from script';

/** The caller loads the bundled fonts first: until then captions are measured with a fallback font. */
export interface BuildContext {
  /** Assets whose file is missing. */
  missing: ReadonlySet<string>;
  /** The recordings the mouths follow, read before the dry run (soundsNeeded); one that could not be read is left out. */
  sounds: ReadonlyMap<string, SoundPeaks>;
  newId: () => string;
}

/** The recordings to read before building: none when Mouth movement is off. */
export const soundsNeeded = (doc: ProjectDocument, choices: Pick<StageChoices, 'mouths'>): string[] => (choices.mouths ? mouthLines(doc).map((m) => m.assetId) : []);

/** Why the mouths cannot follow the sound, with the two ways on, or null. There is no silent return to a fixed pattern. */
function unreadSound(doc: ProjectDocument, choices: StageChoices, sounds: BuildContext['sounds']): string | null {
  const gone = choices.mouths ? mouthLines(doc).find((m) => !sounds.has(m.assetId)) : undefined;
  if (!gone) return null;
  const line = orderedLines(doc).findIndex((l) => l.id === gone.line.id) + 1;
  return `The sound “${doc.entities.assets[gone.assetId]?.name ?? gone.assetId}” could not be read. Turn off Mouth movement, or go back and generate line ${line} again.`;
}

/** Why the animation cannot be built, or null. */
export function buildProblem(doc: ProjectDocument, choices: StageChoices): string | null {
  const problem = stagingProblem(doc, choices.backgroundAssetId);
  if (problem !== null) return problem;
  const stale = orderedLines(doc).filter((l) => lineStatus(doc, l) !== 'ready').length;
  return stale > 0 ? `${stale} line${stale === 1 ? ' needs' : 's need'} new audio. Generate ${stale === 1 ? 'it' : 'them'} first.` : null;
}

/** The name of a voice or character file the animation would use and that is missing, or null. */
function missingFile(doc: ProjectDocument, missing: ReadonlySet<string>): string | null {
  const used = [
    ...orderedLines(doc).map((l) => doc.entities.takes[l.approvedTakeId!]?.audioAssetId),
    ...speakingCharacters(doc)
      .filter((c) => c.kind !== 'voiceOnly')
      .flatMap((c) => [
        c.imageAssetId,
        ...Object.values(c.rig?.parts ?? {}).map((p) => p.assetId),
        ...Object.values(c.rig?.swapSets ?? {}).flatMap((s) => s.variants.map((v) => v.assetId)),
      ]),
  ];
  const id = used.find((a) => a !== undefined && missing.has(a));
  return id === undefined ? null : (doc.entities.assets[id]?.name ?? id);
}

export const buildAnimation =
  (choices: StageChoices, context: BuildContext) =>
  (d: Draft<ProjectDocument>): void => {
    const before = current(d) as ProjectDocument;
    if (buildProblem(before, choices) !== null || unreadSound(before, choices, context.sounds) !== null) return;
    const sizes = Object.fromEntries(
      speakingCharacters(before).map((c) => [c.id, characterContentSize(before, c.id, editorContext(context.missing))]),
    );
    voiceCommands.syncVoiceover({ fitScenes: true, trackId: context.newId(), ids: context.newId })(d);
    stageScript({ ...choices, sizes, sounds: context.sounds, measure: measureText, newId: context.newId })(d);
  };

export type BuildPlan = { ok: false; reason: string } | { ok: true; scenes: SceneSummary[]; warnings: string[] };

/** What Apply would do, from a dry run on a copy; the project is not changed. */
export function planAnimation(doc: ProjectDocument, choices: StageChoices, context: BuildContext): BuildPlan {
  const reason = buildProblem(doc, choices);
  if (reason !== null) return { ok: false, reason };
  const gone = missingFile(doc, context.missing);
  if (gone !== null) return { ok: false, reason: `The file “${gone}” is missing. Relink it in the Asset Library.` };
  const unread = unreadSound(doc, choices, context.sounds);
  if (unread !== null) return { ok: false, reason: unread };
  const staged = produce(doc, buildAnimation(choices, context));
  const checked = validateProject(staged);
  if (!checked.ok) return { ok: false, reason: `The animation would not make a valid project: ${checked.problems[0]?.message ?? 'unknown problem'}.` };
  // The build places every voice again, so the review names the edits that go (VOICE-04 criterion 2).
  const edited = editedVoices(doc);
  const reset = edited > 0 ? [`${edited === 1 ? 'A voice' : `${edited} voices`} you trimmed or changed on the timeline ${edited === 1 ? 'goes' : 'go'} back to full length and normal volume.`] : [];
  return { ok: true, scenes: stagingSummary(staged, choices, TIMEBASE), warnings: [...reset, ...stagingWarnings(doc, choices)] };
}
