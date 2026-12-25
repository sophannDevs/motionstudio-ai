// Text layer commands (ANIM-05, SYS-06; DEV-082). Each returns an Immer recipe, recorded as one undo step. The
// three bundled fonts are the only choices (SYS-06 AC1); the limits are the project schema's.
import type { Draft } from 'immer';
import type { Layer, ProjectDocument } from '../schema';
import type { TextContent } from '../evaluator';
import { TEXT_FONTS, type TextFont } from '../text';
import { parentOf } from './layers';

export { TEXT_FONTS, fontForScript, scriptsIn, uncoveredScripts, type TextFont } from '../text';

type Doc = Draft<ProjectDocument>;
type Recipe = (d: Doc) => void;
export type TextAlign = TextContent['align'];

export const TEXT_ALIGNS: readonly TextAlign[] = ['left', 'center', 'right'];
/** The schema's limits for a text layer (src/shared/schema/project.ts). */
export const TEXT_LIMITS = { maxChars: 5000, minSize: 1, maxSize: 1000 } as const;
/** A new text layer [A: the design shows no default; white 72 px centred reads on the dark default background]. */
export const TEXT_DEFAULTS: TextContent = { value: 'Text', fontFamily: 'Inter', fontSize: 72, color: '#FFFFFF', align: 'center' };

/** Why a change cannot be applied, in the inspector's words; null when it can. */
export function textProblem(patch: Partial<TextContent>): string | null {
  if (patch.value !== undefined) {
    if (patch.value.trim().length === 0) return 'Text cannot be empty.';
    if (patch.value.length > TEXT_LIMITS.maxChars) return `Text is at most ${TEXT_LIMITS.maxChars} characters.`;
  }
  if (patch.fontFamily !== undefined && !TEXT_FONTS.includes(patch.fontFamily)) return 'Choose one of the bundled fonts.';
  if (patch.fontSize !== undefined && !(Number.isFinite(patch.fontSize) && patch.fontSize >= TEXT_LIMITS.minSize && patch.fontSize <= TEXT_LIMITS.maxSize))
    return `Size is ${TEXT_LIMITS.minSize} to ${TEXT_LIMITS.maxSize} px.`;
  if (patch.color !== undefined && !/^#[0-9A-Fa-f]{6}$/.test(patch.color)) return 'Colour is a hex value such as #FFFFFF.';
  if (patch.align !== undefined && !TEXT_ALIGNS.includes(patch.align)) return 'Alignment is left, centre or right.';
  return null;
}

const COENG = '\u17D2';

/**
 * A layer name from the text: its first line, shortened to 40 characters [A]. It is cut between grapheme clusters,
 * and never after a Khmer coeng, which joins the next consonant below the one before it. It is shorter when needed to
 * fit the 120 UTF-16 units a name may have: one emoji can take 11 of them (DEV-230 review).
 */
export function textLayerName(value: string): string {
  const line = value.split(/\r\n|\r|\n/).find((l) => l.trim().length > 0)?.trim() ?? 'Text';
  const graphemes = [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(line)].map((g) => g.segment);
  if (graphemes.length <= 40 && line.length <= 120) return line;
  const kept = graphemes.slice(0, 39);
  while (kept.join('').length > 119) kept.pop();
  let cut = kept.join('');
  while (cut.endsWith(COENG)) cut = cut.slice(0, -1);
  return `${cut}…`;
}

export interface AddTextLayer {
  id: string;
  clipId: string;
  text?: Partial<TextContent>;
  /** The span the layer is shown for, like an image layer's (one clip). */
  span: { start: number; duration: number };
  /** The selected layer: the new layer goes directly in front of it, never in front of the camera (DD-17). */
  above?: string | null;
}

/** A text layer at the centre of the canvas, in front (or in front of the selected layer). */
export function addTextLayer(input: AddTextLayer): Recipe {
  return (d) => {
    const text: TextContent = { ...TEXT_DEFAULTS, ...input.text };
    const layer: Layer = {
      id: input.id,
      name: textLayerName(text.value),
      kind: 'text',
      visible: true,
      locked: false,
      text,
      base: { x: d.settings.width / 2, y: d.settings.height / 2 },
      anim: {},
      blendMode: 'normal',
    };
    d.entities.layers[input.id] = layer as Draft<Layer>;
    d.entities.clips[input.clipId] = { id: input.clipId, layerId: input.id, start: input.span.start, duration: input.span.duration };
    const anchor = input.above ? d.entities.layers[input.above] : undefined;
    if (anchor && anchor.kind !== 'camera') {
      const parent = parentOf(d as ProjectDocument, anchor.id);
      const list = parent ? d.entities.layers[parent]!.children! : d.order.visualRoot;
      list.splice(list.indexOf(anchor.id), 0, input.id);
      // Index 0 of the root is the camera (PROJECT_SCHEMA §7.14).
    } else d.order.visualRoot.splice(Math.min(1, d.order.visualRoot.length), 0, input.id);
  };
}

/**
 * Changes a text layer's text, font, size, colour or alignment. A layer still named after its old text is
 * renamed after the new one. Invalid changes are refused (textProblem), so the caller shows why.
 */
export function setText(id: string, patch: Partial<TextContent>): Recipe {
  return (d) => {
    const l = d.entities.layers[id];
    if (!l || l.kind !== 'text' || !l.text || textProblem(patch) !== null) return;
    const before = l.text.value;
    // Only the fields given: an explicit undefined must not clear a required field.
    for (const [k, v] of Object.entries(patch)) if (v !== undefined) (l.text as Record<string, unknown>)[k] = v;
    if (patch.value !== undefined && l.name === textLayerName(before)) l.name = textLayerName(patch.value);
  };
}
