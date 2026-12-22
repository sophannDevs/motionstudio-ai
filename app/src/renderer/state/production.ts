// "Build animation from script" (STORY-04, DEV-201): the voice sync with scene fitting, then the staging rules,
// in one recipe, so it is one undo step. The review's dry run uses the same recipe on a copy.
import { current, produce, type Draft } from 'immer';
import { stageScript, stagingProblem, stagingSummary, stagingWarnings, speakingCharacters, type SceneSummary, type StageChoices } from '../../shared/commands';
import { characterContentSize } from '../../shared/evaluator';
import { TIMEBASE, validateProject, type ProjectDocument } from '../../shared/schema';
import { editorContext, measureText } from '../features/editor/stageContext';
import { lineStatus, orderedLines, voiceCommands } from './voiceCommands';

export const BUILD_LABEL = 'Build animation from script';

/** The caller loads the bundled fonts first: until then captions are measured with a fallback font. */
export interface BuildContext {
  /** Assets whose file is missing. */
  missing: ReadonlySet<string>;
  newId: () => string;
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
    if (buildProblem(before, choices) !== null) return;
    const sizes = Object.fromEntries(
      speakingCharacters(before).map((c) => [c.id, characterContentSize(before, c.id, editorContext(context.missing))]),
    );
    voiceCommands.syncVoiceover({ fitScenes: true, trackId: context.newId(), ids: context.newId })(d);
    stageScript({ ...choices, sizes, measure: measureText, newId: context.newId })(d);
  };

export type BuildPlan = { ok: false; reason: string } | { ok: true; scenes: SceneSummary[]; warnings: string[] };

/** What Apply would do, from a dry run on a copy; the project is not changed. */
export function planAnimation(doc: ProjectDocument, choices: StageChoices, context: BuildContext): BuildPlan {
  const reason = buildProblem(doc, choices);
  if (reason !== null) return { ok: false, reason };
  const gone = missingFile(doc, context.missing);
  if (gone !== null) return { ok: false, reason: `The file “${gone}” is missing. Relink it in the Asset Library.` };
  const staged = produce(doc, buildAnimation(choices, context));
  const checked = validateProject(staged);
  if (!checked.ok) return { ok: false, reason: `The animation would not make a valid project: ${checked.problems[0]?.message ?? 'unknown problem'}.` };
  return { ok: true, scenes: stagingSummary(staged, choices, TIMEBASE), warnings: stagingWarnings(doc, choices) };
}
