// Character readiness (CHAR-06; CHARACTER_ENGINE §7). Derived from the document, never saved
// (PROJECT_SCHEMA §8). Static and cut-out characters have no rig step; "Add to scene" is allowed when nothing
// blocks, and explains any blocker (CHAR-06 AC2).
import type { Asset, ProjectDocument } from '../schema';

type Character = ProjectDocument['entities']['characters'][string];

export type StepState = 'done' | 'blocked' | 'warning' | 'optional' | 'notNeeded';
export type StepId = 'image' | 'background' | 'pivots' | 'expressions' | 'mouths';

export interface ReadinessStep {
  id: StepId;
  label: string;
  state: StepState;
  detail: string;
}

export interface Readiness {
  ready: boolean;
  blockers: string[];
  warnings: string[];
  steps: ReadinessStep[];
}

const EXPRESSION_COUNT = 8;
const MOUTH_COUNT = 7;

/** Every image the character shows: its image, its part images and its variants. */
function imagesOf(c: Character): string[] {
  const ids = new Set<string>();
  if (c.kind === 'static' && c.imageAssetId !== undefined) ids.add(c.imageAssetId);
  for (const p of Object.values(c.rig?.parts ?? {})) if (p.assetId !== undefined) ids.add(p.assetId);
  for (const s of Object.values(c.rig?.swapSets ?? {})) for (const v of s.variants) ids.add(v.assetId);
  return [...ids];
}

function step(id: StepId, label: string, state: StepState, detail: string): ReadinessStep {
  return { id, label, state, detail };
}

export function characterReadiness(doc: ProjectDocument, c: Character): Readiness {
  const assets = doc.entities.assets;
  const steps: ReadinessStep[] = [];

  if (c.kind === 'voiceOnly') {
    const blocked = 'A voice-only character has nothing to show on the canvas.';
    return { ready: false, blockers: [blocked], warnings: [], steps: [step('image', 'Image or parts', 'notNeeded', blocked)] };
  }

  const images = imagesOf(c);
  const known = images.map((id) => assets[id]).filter((a): a is Asset => a !== undefined);
  const placeholders = known.filter((a) => a.placeholder);

  // Image or parts.
  if (c.kind === 'static') {
    if (c.imageAssetId === undefined || !assets[c.imageAssetId]) steps.push(step('image', 'Image', 'blocked', 'Choose an image for this character.'));
    else if (placeholders.length > 0) steps.push(step('image', 'Image', 'warning', 'The image is a placeholder: its file is missing.'));
    else steps.push(step('image', 'Image', 'done', '1 image'));
  } else {
    const parts = Object.values(c.rig?.parts ?? {});
    const empty = parts.filter((p) => (p.assetId === undefined || !assets[p.assetId]) && (p.swapSetId === undefined || !c.rig?.swapSets[p.swapSetId]));
    if (parts.length === 0) steps.push(step('image', 'Body parts', 'blocked', 'Add at least one part.'));
    else if (empty.length > 0) steps.push(step('image', 'Body parts', 'blocked', `${empty.map((p) => p.name).join(', ')} ${empty.length === 1 ? 'has' : 'have'} no image.`));
    else if (placeholders.length > 0) steps.push(step('image', 'Body parts', 'warning', `${placeholders.length} image${placeholders.length === 1 ? ' is a placeholder' : 's are placeholders'}: the file is missing.`));
    else steps.push(step('image', 'Body parts', 'done', `${parts.length} part${parts.length === 1 ? '' : 's'}`));
  }

  // Background removed: optional; a warning when an image is not transparent [A].
  const opaque = known.filter((a) => a.image && !a.image.hasAlpha);
  steps.push(
    opaque.length > 0
      ? step('background', 'Transparent background', 'warning', `${opaque.length} image${opaque.length === 1 ? ' is' : 's are'} not transparent.`)
      : step('background', 'Transparent background', 'done', 'Every image is transparent.'),
  );

  if (c.kind === 'cutout') {
    const parts = Object.values(c.rig?.parts ?? {});
    const allZero = parts.length > 0 && parts.every((p) => p.pivot.x === 0 && p.pivot.y === 0);
    steps.push(
      allZero
        ? step('pivots', 'Pivots and parenting', 'warning', 'Every pivot is still at 0, 0.')
        : step('pivots', 'Pivots and parenting', parts.length > 0 ? 'done' : 'optional', parts.length > 1 ? `${parts.filter((p) => p.parentId !== undefined).length} linked to a parent` : 'One part'),
    );
    const sets = Object.values(c.rig?.swapSets ?? {});
    const expr = sets.filter((s) => s.slot === 'expression');
    const short = expr.filter((s) => s.variants.length < EXPRESSION_COUNT);
    if (expr.length === 0) steps.push(step('expressions', 'Expressions', 'optional', 'No expression set.'));
    else if (short.length > 0) steps.push(step('expressions', 'Expressions', 'warning', `${short[0]!.variants.length} of ${EXPRESSION_COUNT} expressions.`));
    else steps.push(step('expressions', 'Expressions', 'done', `${EXPRESSION_COUNT} of ${EXPRESSION_COUNT}`));
    const mouths = sets.filter((s) => s.slot === 'mouth');
    const shapes = mouths.length > 0 ? Math.max(...mouths.map((s) => new Set(s.variants.map((v) => v.mouthShape).filter(Boolean)).size)) : 0;
    // A voice is never set in the MVP's M6 (voices arrive with MS-10), so a short mouth set does not warn yet.
    steps.push(step('mouths', 'Voice and mouths', shapes >= MOUTH_COUNT ? 'done' : 'optional', mouths.length === 0 ? 'No mouth set.' : `${shapes} of ${MOUTH_COUNT} mouth shapes`));
  } else {
    steps.push(step('pivots', 'Pivots and parenting', 'notNeeded', 'Static characters have no parts.'));
    steps.push(step('mouths', 'Voice and mouths', 'optional', 'Voices come with a later milestone.'));
  }

  const blockers = steps.filter((s) => s.state === 'blocked').map((s) => s.detail);
  const warnings = steps.filter((s) => s.state === 'warning').map((s) => s.detail);
  return { ready: blockers.length === 0, blockers, warnings, steps };
}

/** "Ready", "Ready · 1 warning" or "1 step left", as on the design's badges (04-characters.png). */
export function readinessLabel(r: Readiness): string {
  if (!r.ready) return `${r.blockers.length} step${r.blockers.length === 1 ? '' : 's'} left`;
  if (r.warnings.length === 0) return 'Ready';
  return `Ready · ${r.warnings.length} warning${r.warnings.length === 1 ? '' : 's'}`;
}
