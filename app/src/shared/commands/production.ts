// Staging from a script (STORY-04, DEV-201; DEC-054): fixed rules place a background, characters, entrances,
// camera cuts, captions and mouth movement over the voice clips on the timeline. No model. The recipe uses the
// editor's own commands, so the result is ordinary layers, clips and keys that can be edited by hand.
import type { Draft } from 'immer';
import { mouthChanges, type SoundPeaks } from '../audio';
import { characterReadiness } from '../character';
import { PROP_LIMITS, sceneStarts, type TextContent } from '../evaluator';
import type { DialogueLine, ProjectDocument } from '../schema';
import { fontForScript } from '../text';
import { frameFrom, frameToTick, projectDuration, tickToFrame } from '../time';
import { addCharacterLayer } from './characters';
import { addImageLayer, groupLayers, renameLayer, setProps } from './layers';
import { applyPreset, presetById, presetSize } from './presets';
import { TEXT_LIMITS, addTextLayer } from './text';

type Doc = Draft<ProjectDocument>;
type Recipe = (d: Doc) => void;
type Character = ProjectDocument['entities']['characters'][string];
type Size = { width: number; height: number };

/** The group that holds a script's captions. Saving a template looks for this name (DEV-231). */
export const CAPTIONS_GROUP = 'Captions';

/** The fixed rules [A]. Fractions are of the frame. */
export const STAGE_RULES = {
  /** Every second scene is this much closer. */
  closeZoom: 1.15,
  characterHeight: 0.7,
  /** The lowest characters stand; the close view shows down to about 0.935. Captions raise it (characterSpace). */
  feet: 0.93,
  /** Kept clear between the tallest caption and the feet, and above the heads when captions raise them. */
  clearance: 0.015,
  captionBottom: 0.97,
  captionWidth: 0.9,
  captionMaxHeight: 0.4,
  captionSize: 0.05,
  /** Characters a caption row, in a wide or square frame and in a tall one. */
  rowChars: { wide: 40, tall: 24 },
  /** Frames a mouth stays open or shut in the Talk gesture, which has no sound to follow. */
  mouthFrames: 4,
} as const;

export const CAPTION_COLORS = { white: '#FFFFFF', dark: '#111318' } as const;

export interface StageChoices {
  backgroundAssetId: string;
  captions: boolean;
  captionColor: keyof typeof CAPTION_COLORS;
  cameraCuts: boolean;
  mouths: boolean;
}

export interface StageScript extends StageChoices {
  /** Each speaking character's content size (characterContentSize). */
  sizes: Readonly<Record<string, Size>>;
  /** The waveform of each line's recording, by asset; needed for the lines of mouthLines when mouths are on. */
  sounds: ReadonlyMap<string, SoundPeaks>;
  measure: (text: TextContent) => Size;
  newId: () => string;
}

const linesByIndex = (doc: ProjectDocument): DialogueLine[] => Object.values(doc.entities.lines).sort((a, b) => a.index - b.index);

/** Speaking characters, in the order they are first heard: scene by scene, then script order. */
export function speakingCharacters(doc: ProjectDocument): Character[] {
  const scene = new Map(doc.order.scenes.map((id, i) => [id, i]));
  const ids = linesByIndex(doc)
    .sort((a, b) => scene.get(a.sceneId)! - scene.get(b.sceneId)! || a.index - b.index)
    .flatMap((l) => (l.speakerId !== undefined ? [l.speakerId] : []));
  return [...new Set(ids)].flatMap((id) => doc.entities.characters[id] ?? []);
}

/** Why the script cannot be staged, or null. Checked before the voice sync, so nothing changes when refused. */
export function stagingProblem(doc: ProjectDocument, backgroundAssetId: string): string | null {
  const layers = Object.values(doc.entities.layers);
  if (layers.some((l) => l.kind !== 'camera')) return 'This project already has content on the timeline. Use an empty timeline, or remove it first.';
  if (layers.some((l) => l.locked)) return 'The camera is locked. Unlock it first.';
  // The sync rebuilds one voiceover track. Audio anywhere else could end past the fitted scenes.
  const voiceTrack = Object.values(doc.entities.audioTracks).find((t) => t.kind === 'voiceover')?.id;
  if (Object.values(doc.entities.audioClips).some((c) => c.audioTrackId !== voiceTrack || doc.entities.assets[c.source.assetId]?.origin.kind !== 'generated'))
    return 'This project has music or other audio on the timeline. Remove it first.';
  const lines = linesByIndex(doc);
  if (lines.length === 0) return 'There are no script lines.';
  if (lines.some((l) => l.speakerId === undefined || !doc.entities.characters[l.speakerId])) return 'Every line needs a speaker.';
  const silent = lines.some((l) => {
    const take = l.approvedTakeId !== undefined ? doc.entities.takes[l.approvedTakeId] : undefined;
    const audio = take ? doc.entities.assets[take.audioAssetId] : undefined;
    return !audio?.audio || audio.origin.kind !== 'generated';
  });
  if (silent) return 'Every line needs generated audio first.';
  for (const c of speakingCharacters(doc)) {
    if (c.kind === 'voiceOnly') continue;
    const readiness = characterReadiness(doc, c);
    if (!readiness.ready) return `“${c.name}” is not ready: ${readiness.blockers[0]}`;
  }
  const background = doc.entities.assets[backgroundAssetId];
  if (!background?.image || background.placeholder) return 'Choose a background image.';
  return null;
}

/** The mouth sets a part shows that have both a rest and an open shape. */
export function mouthSets(c: Character): { setId: string; restId: string; openId: string }[] {
  const rig = c.rig;
  if (!rig) return [];
  const shown = new Set(Object.values(rig.parts).map((p) => p.swapSetId));
  return Object.values(rig.swapSets).flatMap((set) => {
    if (set.slot !== 'mouth' || !shown.has(set.id)) return [];
    const rest = set.variants.find((v) => v.mouthShape === 'rest');
    const open = (['AI', 'O', 'E', 'U'] as const).map((shape) => set.variants.find((v) => v.mouthShape === shape)).find(Boolean);
    return rest && open ? [{ setId: set.id, restId: rest.id, openId: open.id }] : [];
  });
}

/** The recordings that move a mouth: each line with a take, spoken by a shown character with a usable mouth set. */
export function mouthLines(doc: ProjectDocument): { line: DialogueLine; assetId: string }[] {
  const moves = new Set(speakingCharacters(doc).filter((c) => c.kind !== 'voiceOnly' && mouthSets(c).length > 0).map((c) => c.id));
  return linesByIndex(doc).flatMap((line) => {
    const take = line.approvedTakeId !== undefined ? doc.entities.takes[line.approvedTakeId] : undefined;
    return take && line.speakerId !== undefined && moves.has(line.speakerId) ? [{ line, assetId: take.audioAssetId }] : [];
  });
}

/** The Talk gesture over the frames [first, last): open and shut by turns, and shut at `last` (STAGE_RULES.mouthFrames each). */
export function talkKeys(first: number, last: number, openId: string, restId: string): Map<number, string> {
  const keys = new Map<number, string>();
  for (let f = first, n = 0; f < last; f += STAGE_RULES.mouthFrames, n++) keys.set(f, n % 2 === 0 ? openId : restId);
  return keys.set(last, restId);
}

/** What the result will lack or replace, in words; read from the project before staging. */
export function stagingWarnings(doc: ProjectDocument, choices: Pick<StageChoices, 'mouths'>): string[] {
  const out: string[] = [];
  const { width: W, height: H } = doc.settings;
  const moved = (l: ProjectDocument['entities']['layers'][string]) =>
    Object.keys(l.anim).length > 0 || (l.base.x ?? W / 2) !== W / 2 || (l.base.y ?? H / 2) !== H / 2 || (l.base.zoom ?? 1) !== 1 || (l.base.rotation ?? 0) !== 0;
  if (Object.values(doc.entities.layers).some((l) => l.kind === 'camera' && moved(l))) out.push('The camera’s position and keys are replaced.');
  for (const c of speakingCharacters(doc)) {
    if (c.kind === 'voiceOnly') out.push(`“${c.name}” is voice-only: it is heard and captioned, not shown.`);
    else if (choices.mouths) {
      const sets = mouthSets(c);
      if (sets.length === 0) out.push(`“${c.name}” has no mouth set with a rest and an open shape, so its mouth will not move.`);
      // Before its first key a set shows its default shape.
      else if (sets.some((s) => c.rig!.swapSets[s.setId]!.defaultVariantId !== s.restId))
        out.push(`“${c.name}”’s mouth set does not start at rest, so its mouth shows another shape until it first speaks.`);
    }
  }
  return out;
}

// ---------- captions ----------

const COENG = '\u17D2';
const CLOSING = /^[។៕៖ៗ?!？！,.;:…”’»)\]}」』]+$/;

const graphemes = (s: string): string[] => [...new Intl.Segmenter('km', { granularity: 'grapheme' }).segment(s)].map((g) => g.segment);

/** Words (ICU's Khmer dictionary), with closing punctuation kept on the word before it. */
function words(text: string): string[] {
  const out: string[] = [];
  for (const { segment } of new Intl.Segmenter('km', { granularity: 'word' }).segment(text)) {
    if (out.length > 0 && CLOSING.test(segment)) {
      // A space before the mark stays with it, so the mark cannot start a row.
      const space = /^\s+$/.test(out[out.length - 1]!) && out.length > 1 ? out.pop()! : '';
      out[out.length - 1] += space + segment;
    } else out.push(segment);
  }
  return out;
}

function fill(tokens: readonly string[], max: number): string[] {
  const rows: string[] = [];
  let row = '';
  const length = (s: string) => graphemes(s.trim()).length;
  const flush = () => {
    if (row.trim()) rows.push(row.trim());
    row = '';
  };
  for (const token of tokens) {
    if (length(row + token) <= max) {
      row += token;
      continue;
    }
    flush();
    if (length(token) <= max) {
      row = token;
      continue;
    }
    // A word longer than a row is cut between grapheme clusters, never after a coeng.
    for (const g of graphemes(token)) {
      if (length(row + g) > max && !row.endsWith(COENG)) flush();
      row += g;
    }
  }
  flush();
  return rows;
}

/** A line's caption rows: at most `max` characters each, in as few rows as that allows, of even length. */
export function captionRows(text: string, max: number): string[] {
  const tokens = words(text.replace(/\s*\n\s*/g, ' ').trim());
  const total = graphemes(tokens.join('')).length;
  const rows = Math.ceil(total / max);
  for (let target = Math.ceil(total / Math.max(1, rows)); target < max; target++) {
    const even = fill(tokens, target);
    if (even.length <= rows) return even;
  }
  return fill(tokens, max);
}

/** The caption's text, sized so that the measured box fits the frame. */
export function captionText(line: string, color: string, frame: Size, measure: StageScript['measure'], rowChars: { wide: number; tall: number } = STAGE_RULES.rowChars): TextContent {
  const perRow = frame.width >= frame.height ? rowChars.wide : rowChars.tall;
  const value = captionRows(line, perRow).join('\n');
  const maxWidth = frame.width * STAGE_RULES.captionWidth;
  const maxHeight = frame.height * STAGE_RULES.captionMaxHeight;
  const size = Math.round(Math.min(frame.height * STAGE_RULES.captionSize, maxWidth / ((frame.width >= frame.height ? STAGE_RULES.rowChars.wide : STAGE_RULES.rowChars.tall) * 0.65)));
  const text: TextContent = { value, fontFamily: fontForScript(value) ?? 'Inter', fontSize: Math.max(TEXT_LIMITS.minSize, size), color, align: 'center' };
  const box = measure(text);
  const k = Math.min(1, maxWidth / box.width, maxHeight / box.height);
  return k < 1 ? { ...text, fontSize: Math.max(TEXT_LIMITS.minSize, Math.floor(text.fontSize * k)) } : text;
}

/**
 * Where the characters stand and how tall they may be, in frame pixels: above the tallest caption at every zoom,
 * the same in every scene, and shorter only when the head would otherwise leave the closest view.
 */
function characterSpace(H: number, captionHeight: number, closest: number): { feet: number; height: number } {
  const lowest = H * STAGE_RULES.feet;
  const tallest = H * STAGE_RULES.characterHeight;
  if (captionHeight <= 0) return { feet: lowest, height: tallest };
  // A place on the screen, as the place in the frame that the closest view shows there.
  const inFrame = (screenY: number) => H / 2 + (screenY - H / 2) / closest;
  const gap = H * STAGE_RULES.clearance;
  const feet = Math.min(lowest, inFrame(H * STAGE_RULES.captionBottom - captionHeight - gap));
  return { feet, height: Math.min(tallest, feet - inFrame(gap)) };
}

// ---------- the recipe ----------

/**
 * Stages the script. The voice clips must already be on the timeline (the voice sync, with scene fitting),
 * stagingProblem must be null, and with mouths on every recording of mouthLines must be in `sounds`; otherwise
 * nothing changes.
 */
export function stageScript(input: StageScript): Recipe {
  return (d) => {
    const doc = d as ProjectDocument;
    if (stagingProblem(doc, input.backgroundAssetId) !== null) return;
    if (input.mouths && mouthLines(doc).some((m) => !input.sounds.has(m.assetId))) return;
    const { width: W, height: H, fps } = d.settings;
    const scenes = sceneStarts(doc);
    const zoomOf = new Map(scenes.map((s, i) => [s.id, input.cameraCuts && i % 2 === 1 ? STAGE_RULES.closeZoom : 1]));
    const lines = linesByIndex(doc);
    const clipOf = new Map(Object.values(doc.entities.audioClips).map((c) => [c.source.assetId, { start: c.start, end: c.start + c.duration, clip: c }]));
    const spoken = new Map<string, NonNullable<ReturnType<typeof clipOf.get>>>();
    for (const l of lines) {
      const clip = clipOf.get(doc.entities.takes[l.approvedTakeId!]!.audioAssetId);
      if (!clip) return;
      spoken.set(l.id, clip);
    }
    const speakers = speakingCharacters(doc);
    const shown = speakers.filter((c) => c.kind !== 'voiceOnly');

    // Camera: back to the full view, then a cut at each scene start. Old keys would move the captions.
    const camera = Object.values(d.entities.layers).find((l) => l.kind === 'camera');
    if (camera) {
      camera.anim = {};
      camera.base = { x: W / 2, y: H / 2, zoom: 1, rotation: 0 };
      if (input.cameraCuts && scenes.length > 1)
        camera.anim['zoom'] = { keys: scenes.map((s) => ({ id: input.newId(), t: s.start, value: zoomOf.get(s.id)!, ease: 'hold' as const })) };
    }

    const backgroundId = input.newId();
    addImageLayer({ id: backgroundId, clipId: input.newId(), kind: 'background', asset: doc.entities.assets[input.backgroundAssetId]!, span: { start: 0, duration: projectDuration(doc) } })(d);
    // An asset's name can be longer than a layer's may be; renaming shortens it.
    renameLayer(backgroundId, d.entities.layers[backgroundId]!.name)(d);

    const color = CAPTION_COLORS[input.captionColor];
    const captionOf = new Map(input.captions ? lines.map((l) => [l.id, captionText(l.text, color, d.settings, input.measure)] as const) : []);
    const space = characterSpace(H, Math.max(0, ...[...captionOf.values()].map((t) => input.measure(t).height)), Math.max(...zoomOf.values()));

    // Characters: evenly spaced in speaking order, one layer each, shown in the scenes where they speak.
    const slide = presetById('slide-in')!;
    shown.forEach((c, i) => {
      const own = lines.filter((l) => l.speakerId === c.id);
      const inScenes = scenes.filter((s) => own.some((l) => l.sceneId === s.id));
      const size = input.sizes[c.id] ?? { width: 200, height: 200 };
      const fit = Math.min(space.height / size.height, ((W / (shown.length + 1)) * 0.95) / size.width);
      const k = Math.min(PROP_LIMITS.scaleX.max, Math.max(PROP_LIMITS.scaleX.min, Math.round(fit * 10000) / 10000));
      const x = (W * (i + 1)) / (shown.length + 1);
      const layerId = input.newId();
      addCharacterLayer({ id: layerId, clipId: input.newId(), character: c, size, span: inScenes[0]! })(d);
      for (const s of inScenes.slice(1)) {
        const id = input.newId();
        d.entities.clips[id] = { id, layerId, start: s.start, duration: s.duration };
      }
      setProps({ [layerId]: { x, y: space.feet - (k * size.height) / 2, scaleX: k, scaleY: k } })(d);
      // From the nearer side; the direction is the way it travels.
      applyPreset({ layerId, preset: slide, settings: { direction: x <= W / 2 ? 'right' : 'left' }, start: inScenes[0]!.start, size: presetSize(size.width, size.height, k, k, d.settings), newId: input.newId })(d);

      if (!input.mouths) return;
      for (const set of mouthSets(c)) {
        const keys = new Map<number, string>();
        for (const l of own) {
          const { clip } = spoken.get(l.id)!;
          for (const m of mouthChanges(input.sounds.get(clip.source.assetId)!, clip, fps)) keys.set(m.frame, m.open ? set.openId : set.restId);
        }
        if (keys.size === 0) continue;
        d.entities.layers[layerId]!.anim[`swap.${set.setId}`] = {
          keys: [...keys].sort((a, b) => a[0] - b[0]).map(([f, value]) => ({ id: input.newId(), t: frameToTick(f, fps), value, ease: 'hold' as const })),
        };
      }
    });

    if (!input.captions) return;
    const made: string[] = [];
    // Last line first: each new layer goes in front, so the group lists the lines in script order.
    for (const l of [...lines].reverse()) {
      const { start, end } = spoken.get(l.id)!;
      const from = frameFrom(start, fps);
      const to = Math.max(from + 1, tickToFrame(end, fps));
      const layerId = input.newId();
      addTextLayer({ id: layerId, clipId: input.newId(), text: captionOf.get(l.id)!, span: { start: frameToTick(from, fps), duration: frameToTick(to, fps) - frameToTick(from, fps) } })(d);
      // The camera's zoom applies to text too, so the caption is placed and sized to cancel it.
      const z = zoomOf.get(l.sceneId)!;
      setProps({ [layerId]: { x: W / 2, y: H / 2 + (H * STAGE_RULES.captionBottom - H / 2) / z, scaleX: 1 / z, scaleY: 1 / z, anchorY: 1 } })(d);
      made.unshift(layerId);
    }
    groupLayers(made, input.newId(), CAPTIONS_GROUP)(d);
  };
}

export interface SceneSummary {
  id: string;
  title: string;
  seconds: number;
  zoom: number;
  characters: string[];
  captions: number;
  mouths: boolean;
}

/** One row a scene, for the review step; read from the staged project. */
export function stagingSummary(doc: ProjectDocument, choices: StageChoices, ticksPerSecond: number): SceneSummary[] {
  return sceneStarts(doc).map((s, i) => {
    const lines = linesByIndex(doc).filter((l) => l.sceneId === s.id);
    const present = speakingCharacters(doc).filter((c) => lines.some((l) => l.speakerId === c.id) && c.kind !== 'voiceOnly');
    return {
      id: s.id,
      title: s.title,
      seconds: s.duration / ticksPerSecond,
      zoom: choices.cameraCuts && i % 2 === 1 ? STAGE_RULES.closeZoom : 1,
      characters: present.map((c) => c.name),
      captions: choices.captions ? lines.length : 0,
      mouths: choices.mouths && present.some((c) => mouthSets(c).length > 0),
    };
  });
}
