// What a template is made of (PROJ-07, DEV-231; DEC-058): one scene cut out of a project, or the whole project, with
// the texts and sounds the user chose. Pure: the project is read and never changed. The window makes a draft; main
// copies the files and completes it with `makeTemplate`.
import {
  TEMPLATE_FORMAT,
  TEMPLATE_LIMITS,
  TEMPLATE_PROJECT,
  TEMPLATE_TOO_LARGE,
  TEMPLATE_VERSION,
  parseTemplate,
  templateAssetPath,
  templateMediaFile,
  usedAssetIds,
  type Asset,
  type Layer,
  type ProjectDocument,
  type Template,
} from '../schema';
import { NUM_BOUND, clampFor, interpolate, sceneStarts, walkLayers, type Keyframe, type LayerProp } from '../evaluator';
import { frameFrom, frameToTick, projectDuration } from '../time';
import { swapPath } from './characters';
import { mouthLayers } from './gestures';
import { CAPTIONS_GROUP, mouthSets } from './production';
import { textLayerName } from './text';

export type TemplateScope = { kind: 'project' } | { kind: 'scene'; sceneId: string };

export interface TemplateCut {
  kind: Template['kind'];
  /** What is saved, as a project of its own that starts at 0. It still names every asset of the source. */
  doc: ProjectDocument;
  /** Curved movements that cross an edge of the scene: each has a key on every frame of the stretch inside. */
  edgeMoves: number;
  /** What a template never holds, counted for the user. */
  left: { recordings: number; lines: number; hiddenLayers: number };
  /** A mouth moves here and a voice is heard, so the mouth will move in silence: the movement is part of the picture. */
  silentMouths: boolean;
}
export type CutOutcome = { ok: true; cut: TemplateCut } | { ok: false; reason: 'empty' | 'tooLarge' };

/** Each key is at least five values in the file, so more keys than this never fit into a template. */
const MAX_EDGE_KEYS = Math.floor(TEMPLATE_LIMITS.maxValues / 5);

type Layers = ProjectDocument['entities']['layers'];

/** The layer tree with only the wanted layers; a group stays while something is left in it. */
function pruned(layers: Layers, root: readonly string[], wanted: (l: Layer) => boolean): { layers: Layers; visualRoot: string[] } {
  const kept: Layers = {};
  const walk = (ids: readonly string[]): string[] =>
    ids.filter((id) => {
      const l = layers[id];
      if (!l) return false;
      if (l.kind === 'group') {
        const children = walk(l.children ?? []);
        if (children.length === 0) return false;
        kept[id] = { ...l, children };
      } else if (wanted(l)) kept[id] = l;
      else return false;
      return true;
    });
  return { visualRoot: walk(root), layers: kept };
}

const only = <T>(all: Readonly<Record<string, T>>, wanted: (v: T) => boolean): Record<string, T> => Object.fromEntries(Object.entries(all).filter(([, v]) => wanted(v)));

/** A stretch of the project in ticks; `from` and `end` are the starts of video frames. */
interface Stretch {
  from: number;
  end: number;
  fps: number;
}

/**
 * The keys of one numeric property inside the stretch, moved to start at 0, so that every frame has the value it had. A
 * straight movement or a held value that crosses an edge gets one key at the edge. A curve cannot be shortened, so the
 * part of it inside gets a straight key on every frame. Null when that is more keys than a template can hold.
 */
function cutKeys(keys: readonly Keyframe[], { from, end, fps }: Stretch, clamp: (v: number) => number, newId: () => string, curved: (a: Keyframe, b: Keyframe) => void): Keyframe[] | null {
  const out: Keyframe[] = [];
  const move = (k: Keyframe, ease = k.ease) => out.push({ ...k, t: k.t - from, ease });
  const add = (t: number, value: number, ease: Keyframe['ease']) => out.push({ id: newId(), t: t - from, value, ease });
  for (const [i, a] of keys.entries()) {
    if (a.t >= end) break;
    const b = keys[i + 1];
    if (!b) {
      if (a.t >= from) move(a);
      break;
    }
    if (b.t <= from) continue;
    const inside = a.t >= from;
    const still = a.ease === 'hold' || a.value === b.value;
    if (still || a.ease === 'linear' || (inside && b.t <= end)) {
      if (inside) move(a);
      else add(from, interpolate(keys, from)!, still ? 'hold' : 'linear');
      if (!still && b.t > end) add(end, interpolate(keys, end)!, 'linear');
    } else {
      curved(a, b);
      if (inside) move(a, 'linear');
      // From the first frame of the stretch, or from the first frame after the key at `a`.
      for (let f = frameFrom(inside ? a.t + 1 : from, fps); ; f++) {
        const t = frameToTick(f, fps);
        if (t >= Math.min(b.t, end)) break;
        if (out.length > MAX_EDGE_KEYS) return null;
        add(t, clamp(interpolate(keys, t)!), 'linear');
      }
    }
    // The next key lies exactly on the end: it is where the last movement goes to.
    if (b.t === end && !still) move(b);
  }
  return out;
}

/** The variant shown at the start becomes a key at 0; without one, the set's own default shows until the first key. */
function cutSwaps(keys: readonly Keyframe[], { from, end }: Stretch): Keyframe[] {
  const before = keys.findLast((k) => k.t <= from);
  const inside = keys.filter((k) => k.t > from && k.t < end).map((k) => ({ ...k, t: k.t - from }));
  return before ? [{ ...before, t: 0 }, ...inside] : inside;
}

/**
 * The whole project or one scene as a project of its own. Layers that are hidden or never seen there, voices, script
 * lines and recordings are left out. A scene shows the same picture on each of its video frames.
 */
export function cutForTemplate(source: ProjectDocument, scope: TemplateScope, newId: () => string): CutOutcome {
  const e = source.entities;
  const { fps } = source.settings;
  const scene = scope.kind === 'scene' ? sceneStarts(source).find((s) => s.id === scope.sceneId) : undefined;
  const frame = (t: number) => frameToTick(frameFrom(t, fps), fps);
  const from = scene ? frame(scene.start) : 0;
  const end = scene ? frame(scene.start + scene.duration) : projectDuration(source);
  if (end <= from || (scope.kind === 'scene' && !scene)) return { ok: false, reason: 'empty' };
  const stretch: Stretch = { from, end, fps };

  // A clip counts when it covers the start of at least one video frame.
  const clips = only(e.clips, (c) => frame(Math.max(c.start, from)) < Math.min(c.start + c.duration, end));
  const shown = new Set(Object.values(clips).map((c) => c.layerId));
  const visible = new Set<string>();
  let hiddenLayers = 0;
  walkLayers(source, (l, parentId) => {
    if (l.kind === 'camera' || (l.visible && (parentId === null || visible.has(parentId)))) visible.add(l.id);
    else if (shown.has(l.id)) hiddenLayers++;
  });
  const tree = pruned(e.layers, source.order.visualRoot, (l) => l.kind === 'camera' || (visible.has(l.id) && shown.has(l.id)));
  if (tree.visualRoot.length <= 1) return { ok: false, reason: 'empty' };

  const moves = new Set<string>();
  const layers: Layers = {};
  let keyCount = 0;
  for (const l of Object.values(tree.layers)) {
    // The camera has no picture of its own, so being hidden means nothing for it; a template has no hidden layers.
    const layer: Layer = { ...l, visible: true };
    layers[l.id] = layer;
    if (!scene) continue;
    const base = { ...l.base };
    const anim: Layer['anim'] = {};
    for (const [prop, { keys: all }] of Object.entries(l.anim)) {
      if (prop.startsWith('swap.')) {
        const keys = cutSwaps(all, stretch);
        if (keys.length > 0) anim[prop] = { keys };
        continue;
      }
      const part = prop.startsWith('part.');
      const clamp = (v: number) => (part ? Math.min(NUM_BOUND, Math.max(-NUM_BOUND, v)) : clampFor(l, prop as LayerProp, v));
      const curves: string[] = [];
      const keys = cutKeys(all, stretch, clamp, newId, (a, b) => curves.push(`${l.id} ${a.t} ${b.t}`));
      if (!keys || (keyCount += keys.length) > MAX_EDGE_KEYS) return { ok: false, reason: 'tooLarge' };
      if (keys.some((k) => k.value !== keys[0]!.value)) {
        anim[prop] = { keys };
        // One movement often has several properties, so it is counted by its layer and times.
        for (const c of curves) moves.add(c);
      } else {
        // Nothing moves in this scene, so the value it has here needs no keys.
        const value = clamp(interpolate(all, from)!);
        if (!part) base[prop as LayerProp] = value;
        else if (value !== 0) anim[prop] = { keys: [{ id: newId(), t: 0, value, ease: 'linear' }] };
      }
    }
    Object.assign(layer, { base, anim });
  }

  // A recording that is a voice anywhere in the project is a voice on every track.
  const voices = new Set([
    ...Object.values(e.takes).map((t) => t.audioAssetId),
    ...Object.values(e.audioClips).flatMap((c) => (e.audioTracks[c.audioTrackId]?.kind === 'voiceover' ? [c.source.assetId] : [])),
  ]);
  const isVoice = ({ source: { assetId } }: { source: { assetId: string } }) => voices.has(assetId) || e.assets[assetId]?.origin.kind !== 'import';
  const heard = Object.values(e.audioClips).filter((c) => c.start < end && c.start + c.duration > from);
  const lines = Object.values(e.lines).filter((l) => !scene || l.sceneId === scene.id);
  const lineIds = new Set(lines.map((l) => l.id));
  const recordings = new Set([...heard.filter(isVoice).map((c) => c.source.assetId), ...Object.values(e.takes).flatMap((t) => (lineIds.has(t.lineId) ? [t.audioAssetId] : []))]);
  const audioClips: ProjectDocument['entities']['audioClips'] = {};
  for (const c of heard.filter((c) => !isVoice(c))) {
    // Cut like the editor's own split: a fade stays only at an end that was not cut.
    const start = Math.max(c.start, from);
    const stop = Math.min(c.start + c.duration, end);
    const duration = stop - start;
    const fadeIn = start > c.start ? 0 : Math.min(c.fadeIn, duration);
    const fadeOut = stop < c.start + c.duration ? 0 : Math.min(c.fadeOut, duration - fadeIn);
    audioClips[c.id] = { ...c, start: start - from, duration, trimIn: c.trimIn + start - c.start, fadeIn, fadeOut };
  }

  const { range: _range, ...rest } = source;
  const scenes = scene ? [scene.id] : source.order.scenes;
  const doc: ProjectDocument = {
    ...rest,
    entities: {
      ...e,
      scenes: Object.fromEntries(scenes.map((id) => [id, { id, title: e.scenes[id]!.title, duration: scene ? end - from : e.scenes[id]!.duration }])),
      layers,
      clips: Object.fromEntries(
        Object.values(clips)
          .filter((c) => layers[c.layerId])
          .map((c) => {
            if (!scene) return [c.id, c];
            const start = Math.max(c.start, from);
            return [c.id, { ...c, start: start - from, duration: Math.min(c.start + c.duration, end) - start }];
          }),
      ),
      audioClips,
      exportPresets: {},
      voices: {},
      lines: {},
      takes: {},
    },
    order: { ...source.order, scenes: [...scenes], visualRoot: tree.visualRoot },
  };
  const silentMouths = heard.some(isVoice) && mouthsMove(doc);
  return { ok: true, cut: { kind: scope.kind, doc: withUsedTracks(doc), edgeMoves: moves.size, left: { recordings: recordings.size, lines: lines.length, hiddenLayers }, silentMouths } };
}

/** Whether a character's mouth changes its shape, however that movement was made. */
const mouthsMove = (doc: ProjectDocument): boolean =>
  mouthLayers(doc).some((l) => mouthSets(doc.entities.characters[l.characterId!]!).some((set) => new Set(l.anim[swapPath(set.setId)]?.keys.map((k) => k.value)).size > 1));

/** Only the audio tracks that have a clip. */
function withUsedTracks(doc: ProjectDocument): ProjectDocument {
  const used = new Set(Object.values(doc.entities.audioClips).map((c) => c.audioTrackId));
  return {
    ...doc,
    entities: { ...doc.entities, audioTracks: only(doc.entities.audioTracks, (t) => used.has(t.id)) },
    order: { ...doc.order, audioTracks: doc.order.audioTracks.filter((id) => used.has(id)) },
  };
}

/** What to do with a text: ask for new words, leave the words as they are, or leave the text out. */
export type TextUse = 'fillIn' | 'keep' | 'leaveOut';
/** Texts with the same words, which one answer fills (the owner, 2026-12-25). Captions never share a row with other texts. */
export interface TemplateText {
  id: string;
  layerIds: string[];
  value: string;
  caption: boolean;
  /** What to start with. */
  use: TextUse;
  label: string;
}

const MAX_LABEL = 60;
function shortLabel(name: string): string {
  let out = '';
  for (const { segment } of new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(name.trim())) {
    if (out.length + segment.length > MAX_LABEL) break;
    out += segment;
  }
  return out.trim();
}

/** The texts of what is saved, in the order they appear, captions last. */
export function templateTexts(doc: ProjectDocument): TemplateText[] {
  const starts = new Map<string, number>();
  for (const c of Object.values(doc.entities.clips)) starts.set(c.layerId, Math.min(c.start, starts.get(c.layerId) ?? Infinity));
  const captions = new Set<string>();
  const found: Layer[] = [];
  walkLayers(doc, (l, parentId) => {
    if ((l.kind === 'group' && l.name === CAPTIONS_GROUP) || (parentId !== null && captions.has(parentId))) captions.add(l.id);
    if (l.text) found.push(l);
  });
  const at = (l: Layer) => (captions.has(l.id) ? Infinity : starts.get(l.id) ?? 0);
  found.sort((a, b) => (at(a) === at(b) ? starts.get(a.id)! - starts.get(b.id)! : at(a) - at(b)));
  const rows = new Map<string, Layer[]>();
  for (const l of found) {
    const key = `${captions.has(l.id)} ${l.text!.value}`;
    rows.set(key, [...(rows.get(key) ?? []), l]);
  }
  return [...rows.values()].map((all, i) => {
    const first = all[0]!;
    const caption = captions.has(first.id);
    // A name the app made from the words says nothing new; one the user gave does.
    const named = all.find((l) => l.name !== textLayerName(l.text!.value));
    return {
      id: first.id,
      layerIds: all.map((l) => l.id),
      value: first.text!.value,
      caption,
      use: caption ? 'leaveOut' : i < TEMPLATE_LIMITS.maxTexts ? 'fillIn' : 'keep',
      label: (named && shortLabel(named.name)) || `Text ${i + 1}`,
    };
  });
}

/** The sounds that can be copied, once each. Voice recordings are never among them. */
export const templateSounds = (doc: ProjectDocument): Asset[] => [...new Set(Object.values(doc.entities.audioClips).map((c) => c.source.assetId))].flatMap((id) => doc.entities.assets[id] ?? []);

/** What the window sends to main; main adds the ID, the dates and the files. */
export type TemplateDraft = Pick<Template, 'kind' | 'name' | 'description' | 'category' | 'note' | 'content' | 'slots'>;

/** The content with the user's choices: which texts to ask for or leave out, and which sounds to copy. */
export function templateContent(cut: TemplateCut, texts: readonly TemplateText[], sounds: ReadonlySet<string>): Pick<TemplateDraft, 'content' | 'slots'> {
  const out = new Set(texts.filter((t) => t.use === 'leaveOut').flatMap((t) => t.layerIds));
  const { doc } = cut;
  const e = doc.entities;
  const { layers, visualRoot } = pruned(e.layers, doc.order.visualRoot, (l) => !out.has(l.id));
  const cast = new Set(Object.values(layers).flatMap((l) => l.characterId ?? []));
  const characters = Object.fromEntries(
    Object.entries(e.characters)
      .filter(([id]) => cast.has(id))
      .map(([id, c]) => {
        // A cut-out character may still name a picture that is gone; its parts are what it shows.
        const { imageAssetId, ...rest } = c;
        return [id, imageAssetId !== undefined && e.assets[imageAssetId] ? c : rest];
      }),
  );
  const content = withUsedTracks({
    ...doc,
    entities: { ...e, layers, characters, clips: only(e.clips, (c) => layers[c.layerId] !== undefined), audioClips: only(e.audioClips, (c) => sounds.has(c.source.assetId)) },
    order: { ...doc.order, visualRoot },
  });
  const used = usedAssetIds(content);
  content.entities.assets = only(e.assets, (a) => used.has(a.id));
  const slots = texts.filter((t) => t.use === 'fillIn').map((t, i) => ({ id: `text-${i + 1}`, layerIds: t.layerIds, label: t.label.trim() }));
  return { content, slots };
}

/** Completes a draft: a template's own ID and dates everywhere, and one numbered file for each asset. */
export function makeTemplate(draft: TemplateDraft, made: { id: string; now: string; appVersion: string }): Template {
  const { content, description, note } = draft;
  const assets = Object.values(content.entities.assets).map((a): Asset => {
    const { id, kind, name, sizeBytes, sha256, mime, image, audio } = a;
    // Built from its parts, so a mark or a path of the source project cannot come along.
    return { id, kind, name, storage: 'copied', path: templateAssetPath(a), sizeBytes, sha256, mime, ...(image ? { image } : {}), ...(audio ? { audio } : {}), origin: { kind: 'import' }, importedAt: made.now };
  });
  return {
    format: TEMPLATE_FORMAT,
    version: TEMPLATE_VERSION,
    appVersion: made.appVersion,
    id: made.id,
    templateVersion: 1,
    kind: draft.kind,
    name: draft.name,
    ...(description ? { description } : {}),
    category: draft.category,
    createdAt: made.now,
    ...(note ? { note } : {}),
    content: {
      ...content,
      appVersion: made.appVersion,
      project: { ...TEMPLATE_PROJECT, createdAt: made.now, modifiedAt: made.now },
      entities: { ...content.entities, assets: Object.fromEntries(assets.map((a) => [a.id, a])) },
    },
    slots: draft.slots,
    media: Object.fromEntries(assets.map((a, i) => [a.id, templateMediaFile(a, i + 1)])),
  };
}

/** For the user, who knows layers and movements but no "values" or description file. */
export const TOO_LARGE_TO_SAVE = `This is too large for a template. It can hold ${TEMPLATE_LIMITS.maxItems / 1000},000 layers, or other things of one kind, and ${TEMPLATE_LIMITS.maxJsonBytes / 1024 / 1024} MB of layers and movements.`;

/** Why the draft cannot be a template, such as its size, in words for the user; null when it can. */
export function draftProblem(draft: TemplateDraft): string | null {
  const r = parseTemplate(JSON.stringify(makeTemplate(draft, { id: 'draft', now: '2026-01-01T00:00:00.000Z', appVersion: draft.content.appVersion })));
  if (r.ok) return null;
  return r.message === TEMPLATE_TOO_LARGE ? TOO_LARGE_TO_SAVE : r.message;
}
