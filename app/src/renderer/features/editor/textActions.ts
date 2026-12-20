// Text and preset workflows (DEV-082: ANIM-04, ANIM-05, SYS-06). Each user action is one named command, so
// Undo shows its name (TIME-05 AC2); locked layers refuse edits with the lock message.
import {
  addTextLayer,
  applyPreset,
  normalizeSettings,
  presetById,
  presetProblem,
  presetProps,
  presetRange,
  presetSize,
  setText,
  textProblem,
  type PresetSettings,
} from '../../../shared/commands';
import type { TextContent } from '../../../shared/evaluator';
import { layerFrames, propAt } from '../../../shared/evaluator';
import { useProjectStore } from '../../state/projectStore';
import { toast } from '../../state/toastStore';
import { commandToast } from '../../state/projectActions';
import { useEditorStore } from './editorStore';
import { currentScene, layerName, newId, refuseLocked } from './editorActions';
import { editorContext } from './stageContext';

const project = () => useProjectStore.getState();
const editor = () => useEditorStore.getState();

function missingSet(): Set<string> {
  return new Set(Object.entries(project().availability).filter(([, v]) => v === 'missing').map(([k]) => k));
}

export interface TextStyle {
  id: string;
  label: string;
  /** Shown in the style's own font. */
  sample: string;
  text: Partial<TextContent>;
}

/** The Text panel's styles: a title in each bundled family, as in the design's Text tab (Main.dc.html TEXT). */
export const TEXT_STYLES: readonly TextStyle[] = [
  { id: 'title', label: 'Title · Inter', sample: 'Title', text: { value: 'Title', fontFamily: 'Inter' } },
  { id: 'khmer', label: 'Khmer title · Noto Sans Khmer', sample: 'ចំណងជើង', text: { value: 'ចំណងជើង', fontFamily: 'Noto Sans Khmer' } },
  { id: 'korean', label: 'Korean title · Noto Sans KR', sample: '한국어 제목', text: { value: '한국어 제목', fontFamily: 'Noto Sans KR' } },
];

/** Adds a text layer to the scene at the playhead, at the centre, in front of the selected layer (DD-17). */
export function addText(styleId: string): string | null {
  const doc = project().doc;
  const style = TEXT_STYLES.find((s) => s.id === styleId);
  const scene = doc ? currentScene(doc) : null;
  if (!doc || !style || !scene) return null;
  const id = newId('layer');
  const above = editor().selection.find((x) => doc.entities.layers[x]) ?? null;
  const ok = project().apply(`Add text to ${scene.title}`, addTextLayer({ id, clipId: newId('clip'), text: style.text, span: { start: scene.start, duration: scene.duration }, above }));
  if (!ok) return null;
  editor().select([id]);
  return id;
}

/** Changes a text layer's text or style. Returns why it was refused, or null. */
export function setTextFor(id: string, patch: Partial<TextContent>, label: string): string | null {
  const doc = project().doc;
  if (!doc) return null;
  if (refuseLocked(doc, [id])) return 'Locked.';
  const problem = textProblem(patch);
  if (problem) return problem;
  project().apply(label, setText(id, patch));
  return null;
}

/** What applying the preset at the playhead will do, said before Apply (ANIMATION_ENGINE §8, step 4). */
export function presetReview(presetId: string, settings: Partial<PresetSettings>): string {
  const preset = presetById(presetId);
  const doc = project().doc;
  if (!preset || !doc) return '';
  const s = normalizeSettings(preset, settings);
  const r = presetRange(preset, s, editor().playhead, doc.settings.fps);
  const seconds = Math.round(((r.end - r.start) / doc.timebase) * 100) / 100;
  const PROP_WORD: Record<string, string> = { x: 'X position', y: 'Y position', opacity: 'opacity', scaleX: 'scale', scaleY: 'scale', rotation: 'rotation' };
  const what = [...new Set(presetProps(preset, s.direction).map((p) => PROP_WORD[p]))].join(' and ');
  return `Adds keys from the playhead for ${seconds} s, replacing keys of ${what} in that range.`;
}

/** Bakes a preset into the layer's keys at the playhead: one undo step named after the preset (ANIM-04 AC1). */
export function applyPresetTo(layerId: string | null | undefined, presetId: string, settings: Partial<PresetSettings> = {}): boolean {
  const doc = project().doc;
  const preset = presetById(presetId);
  if (!doc || !preset) return false;
  const problem = presetProblem(doc, layerId);
  if (problem) {
    toast({ tone: 'warning', title: `${preset.name} was not applied`, detail: problem });
    return false;
  }
  const id = layerId!;
  const tick = editor().playhead;
  const layer = doc.entities.layers[id]!;
  const frame = layerFrames(doc, tick, editorContext(missingSet())).get(id);
  const size = presetSize(frame?.width ?? 0, frame?.height ?? 0, propAt(layer, 'scaleX', tick), propAt(layer, 'scaleY', tick), doc.settings);
  const ok = project().apply(`Apply ${preset.name} to “${layerName(doc, id)}”`, applyPreset({ layerId: id, preset, settings, start: tick, size, newId: () => newId('key') }));
  if (ok) {
    editor().announce(`${preset.name} applied to ${layerName(doc, id)}`);
    commandToast({ tone: 'success', title: `Applied ${preset.name} to “${layerName(doc, id)}”`, detail: 'The keys are in the timeline and can be edited.' });
  }
  return ok;
}
