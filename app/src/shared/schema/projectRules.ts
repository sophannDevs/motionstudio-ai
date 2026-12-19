// Cross-entity rules (PROJECT_SCHEMA §9) and the safe parser used on open, save and recovery.
import {
  isId,
  LAYER_PROPS,
  PART_PROPS,
  MAX_RIG_PARTS,
  PROJECT_FORMAT,
  PROJECT_MAX_BYTES,
  ProjectDocumentSchema,
  SCHEMA_VERSION,
  type ProjectDocument,
} from './project';
import { utf8Bytes } from './app';

export interface Problem {
  path: string;
  message: string;
}

const FORBIDDEN = new Set(['__proto__', 'constructor', 'prototype']);
const WIN_UNSAFE_SEGMENT = /^(con|prn|aux|nul|com[0-9]|lpt[0-9])(\..*)?$/i;
const MAX_TREE_DEPTH = 64;
const CAMERA_MAX_ROLL = 15; // CAM-01

/** A copied asset path is project-relative under assets/ (PF-01, SR-40) and safe on Windows (SR-50). */
export function copiedPathProblem(path: string): string | null {
  const segs = path.split('/');
  if (!path.startsWith('assets/') || path.includes('\\') || segs.some((s) => s === '' || s === '.' || s === '..'))
    return 'a copied asset path must be under assets/, with forward slashes and no empty, . or .. segments';
  if (segs.some((s) => s.includes(':') || /[. ]$/.test(s) || WIN_UNSAFE_SEGMENT.test(s)))
    return 'a copied asset path has a segment Windows cannot hold safely';
  return null;
}

/**
 * A linked asset path is absolute. UNC and device paths (\\server\..., //..., \\?\..., \\.\...) are valid here on
 * purpose: they are refused where they are used (the service never opens, grants or links one; SR-49), so one such
 * path makes that asset read as missing instead of making the whole file fail to parse and main fall back to
 * project.json.bak (KI-31).
 */
export function linkedPathProblem(path: string): string | null {
  if (!(path.startsWith('/') || /^[A-Za-z]:\\/.test(path) || /^[\\/]{2}/.test(path))) return 'a linked asset path must be absolute';
  return null;
}

export function semanticProblems(doc: ProjectDocument): Problem[] {
  const out: Problem[] = [];
  const add = (path: string, message: string): void => {
    out.push({ path, message });
  };
  const e = doc.entities;

  // Map keys equal entity IDs.
  for (const [collection, entries] of Object.entries(e) as [string, Record<string, { id?: unknown }>][]) {
    for (const [key, value] of Object.entries(entries)) {
      if (!isId(key)) add(`entities.${collection}`, `key ${JSON.stringify(key)} is not a valid ID`);
      if (value.id !== key) add(`entities.${collection}.${key}`, 'map key does not equal the entity id');
    }
  }

  // Order lists name each entity exactly once.
  const exactlyOnce = (list: readonly string[], entries: Record<string, unknown>, what: string): void => {
    if (new Set(list).size !== list.length) add(`order.${what}`, 'an ID appears twice');
    for (const id of list) if (!(id in entries)) add(`order.${what}`, `unknown ${what} ${id}`);
    for (const id of Object.keys(entries)) if (!list.includes(id)) add(`order.${what}`, `${id} is not in the order list`);
  };
  exactlyOnce(doc.order.scenes, e.scenes, 'scenes');
  exactlyOnce(doc.order.audioTracks, e.audioTracks, 'audioTracks');

  // Layer tree: one camera, first; every layer reachable exactly once (no cycles).
  const cameras = Object.values(e.layers).filter((l) => l.kind === 'camera');
  if (cameras.length !== 1) add('entities.layers', `expected exactly one camera layer, found ${cameras.length}`);
  const first = doc.order.visualRoot[0];
  if (first === undefined || e.layers[first]?.kind !== 'camera') add('order.visualRoot', 'the camera must be first');
  const reached = new Map<string, number>();
  const walk = (ids: readonly string[], depth: number): void => {
    if (depth > MAX_TREE_DEPTH) {
      add('order.visualRoot', 'layer tree too deep or cyclic');
      return;
    }
    for (const id of ids) {
      const n = (reached.get(id) ?? 0) + 1;
      reached.set(id, n);
      const layer = e.layers[id];
      if (!layer) {
        add('order.visualRoot', `unknown layer ${id}`);
        continue;
      }
      if (n === 1 && layer.children) walk(layer.children, depth + 1);
    }
  };
  walk(doc.order.visualRoot, 0);
  for (const id of Object.keys(e.layers)) {
    const n = reached.get(id) ?? 0;
    if (n !== 1) add(`entities.layers.${id}`, `layer is reachable ${n} times from order.visualRoot (expected 1)`);
  }

  // Assets.
  for (const a of Object.values(e.assets)) {
    const at = `entities.assets.${a.id}`;
    const pathProblem = a.storage === 'copied' ? copiedPathProblem(a.path) : linkedPathProblem(a.path);
    if (pathProblem) add(`${at}.path`, pathProblem);
    if (a.kind === 'image' && !a.image) add(at, 'image asset without image metadata');
    if (a.kind === 'audio' && !a.audio) add(at, 'audio asset without audio metadata');
    if (a.kind === 'image' && a.audio) add(at, 'image asset with audio metadata');
    if (a.kind === 'audio' && a.image) add(at, 'audio asset with image metadata');
  }
  const needImage = (id: string | undefined, where: string): void => {
    if (id === undefined) return;
    const a = e.assets[id];
    if (!a) add(where, `unknown asset ${id}`);
    else if (a.kind !== 'image') add(where, `asset ${id} is not an image`);
  };

  // Characters and rigs.
  for (const c of Object.values(e.characters)) {
    const at = `entities.characters.${c.id}`;
    if (c.kind === 'static') {
      if (!c.imageAssetId) add(at, 'a static character needs imageAssetId');
      needImage(c.imageAssetId, at);
    }
    if (c.kind === 'cutout' && !c.rig) add(at, 'a cut-out character needs a rig');
    if (c.kind !== 'cutout' && c.rig) add(at, 'only cut-out characters have a rig');
    if (!c.rig) continue;
    const { parts, swapSets, drawOrder } = c.rig;
    // Too many parts or sets: report it and skip the per-part checks, which are quadratic (M6-S2).
    if (Object.keys(parts).length > MAX_RIG_PARTS || Object.keys(swapSets).length > MAX_RIG_PARTS) {
      add(`${at}.rig.parts`, `a rig has at most ${MAX_RIG_PARTS} parts and ${MAX_RIG_PARTS} swap sets`);
      continue;
    }
    for (const [key, set] of Object.entries(swapSets)) {
      const sat = `${at}.rig.swapSets.${key}`;
      if (key !== set.id) add(sat, 'map key does not equal the entity id');
      if (!set.variants.some((v) => v.id === set.defaultVariantId)) add(sat, 'defaultVariantId is not a variant');
      for (const v of set.variants) needImage(v.assetId, sat);
    }
    const partCount = Object.keys(parts).length;
    for (const [key, part] of Object.entries(parts)) {
      const pat = `${at}.rig.parts.${key}`;
      if (key !== part.id) add(pat, 'map key does not equal the entity id');
      if ((part.assetId === undefined) === (part.swapSetId === undefined)) add(pat, 'a part shows exactly one of assetId or swapSetId');
      needImage(part.assetId, pat);
      if (part.swapSetId !== undefined && !swapSets[part.swapSetId]) add(pat, `unknown swap set ${part.swapSetId}`);
      if (part.parentId !== undefined && !parts[part.parentId]) add(pat, `unknown parent ${part.parentId}`);
      let cur = part.parentId;
      for (let hops = 0; cur !== undefined && hops <= partCount; hops++) {
        if (cur === part.id) {
          add(pat, 'part hierarchy has a cycle');
          break;
        }
        cur = parts[cur]?.parentId;
      }
      if (part.rotationLimits && part.rotationLimits.min > part.rotationLimits.max) add(pat, 'rotationLimits.min > max');
    }
    const drawSet = new Set(drawOrder);
    if (drawSet.size !== drawOrder.length || drawOrder.length !== partCount || drawOrder.some((id) => !parts[id]))
      add(`${at}.rig.drawOrder`, 'drawOrder must list every part exactly once');
  }

  // Layers and key tracks.
  const keyIds = new Set<string>();
  for (const l of Object.values(e.layers)) {
    const at = `entities.layers.${l.id}`;
    if (l.children && l.kind !== 'group') add(at, 'only groups have children');
    if (l.kind === 'character') {
      if (l.characterId === undefined || !e.characters[l.characterId]) add(at, 'character layer needs a known characterId');
    } else if (l.characterId !== undefined) add(at, 'characterId only on character layers');
    if (l.kind === 'background' || l.kind === 'object') {
      if (l.assetId === undefined) add(at, `${l.kind} layer needs assetId`);
      needImage(l.assetId, at);
    } else if (l.assetId !== undefined) add(at, 'assetId only on background and object layers');
    if ((l.kind === 'text') !== (l.text !== undefined)) add(at, 'text content exactly on text layers');
    if (l.kind !== 'camera' && l.base.zoom !== undefined) add(at, 'zoom is a camera property');
    if (l.kind === 'camera' && Math.abs(l.base.rotation ?? 0) > CAMERA_MAX_ROLL) add(at, 'camera rotation is limited to ±15°');
    const rig = l.characterId !== undefined ? e.characters[l.characterId]?.rig : undefined;
    for (const [prop, track] of Object.entries(l.anim)) {
      const pat = `${at}.anim.${prop}`;
      const segs = prop.split('.');
      let variants: Set<string> | undefined;
      if ((LAYER_PROPS as readonly string[]).includes(prop)) {
        if (prop === 'zoom' && l.kind !== 'camera') add(pat, 'zoom is a camera property');
      } else if (segs[0] === 'swap' && segs.length === 2) {
        const set = rig && Object.hasOwn(rig.swapSets, segs[1] ?? '') ? rig.swapSets[segs[1] ?? ''] : undefined;
        variants = set ? new Set(set.variants.map((v) => v.id)) : undefined;
        if (!variants) add(pat, "swap path names no swap set of this layer's character");
      } else if (segs[0] === 'part' && segs.length === 3) {
        if (!rig || !Object.hasOwn(rig.parts, segs[1] ?? '')) add(pat, "part path names no part of this layer's character rig");
        if (!(PART_PROPS as readonly string[]).includes(segs[2] ?? '')) add(pat, `unknown part property ${segs[2] ?? ''}`);
      } else {
        add(pat, 'unknown property path');
        continue;
      }
      let prev = -1;
      for (const k of track.keys) {
        if (keyIds.has(k.id)) add(pat, `keyframe id ${k.id} is not unique in the project`);
        keyIds.add(k.id);
        if (k.t <= prev) add(pat, 'keys must be sorted by time, with unique times');
        prev = k.t;
        if (variants) {
          if (k.ease !== 'hold') add(pat, 'discrete (swap) keys accept only hold');
          if (typeof k.value !== 'string' || !variants.has(k.value)) add(pat, `value ${String(k.value)} is not a variant`);
        } else if (typeof k.value !== 'number') add(pat, 'numeric property needs a number value');
        if (l.kind === 'camera' && prop === 'rotation' && typeof k.value === 'number' && Math.abs(k.value) > CAMERA_MAX_ROLL)
          add(pat, 'camera rotation is limited to ±15°');
      }
    }
  }

  // Clips: references and no overlap per layer or track.
  const spans = new Map<string, { start: number; end: number; id: string }[]>();
  const span = (owner: string, id: string, start: number, duration: number): void => {
    const list = spans.get(owner) ?? [];
    list.push({ start, end: start + duration, id });
    spans.set(owner, list);
  };
  for (const c of Object.values(e.clips)) {
    if (!e.layers[c.layerId]) add(`entities.clips.${c.id}`, `unknown layer ${c.layerId}`);
    needImage(c.assetId, `entities.clips.${c.id}`);
    span(`layer:${c.layerId}`, c.id, c.start, c.duration);
  }
  const projectEnd = doc.order.scenes.reduce((sum, id) => sum + (e.scenes[id]?.duration ?? 0), 0);
  for (const c of Object.values(e.audioClips)) {
    const at = `entities.audioClips.${c.id}`;
    if (!e.audioTracks[c.audioTrackId]) add(at, `unknown audio track ${c.audioTrackId}`);
    const a = e.assets[c.source.assetId];
    if (!a) add(at, `unknown asset ${c.source.assetId}`);
    else if (a.kind !== 'audio') add(at, 'audio clip source is not an audio asset');
    else if (a.audio && c.trimIn + c.duration > a.audio.duration) add(at, 'trimIn + duration runs past the end of the source');
    if (c.fadeIn + c.fadeOut > c.duration) add(at, 'fades are longer than the clip');
    if (c.start + c.duration > projectEnd) add(at, 'the clip runs past the end of the project');
    span(`track:${c.audioTrackId}`, c.id, c.start, c.duration);
  }
  for (const [owner, list] of spans) {
    list.sort((a, b) => a.start - b.start);
    for (let i = 1; i < list.length; i++) {
      const prev = list[i - 1];
      const cur = list[i];
      if (prev && cur && cur.start < prev.end) add(owner, `clips ${prev.id} and ${cur.id} overlap`);
    }
  }

  // Voice (PROJECT_SCHEMA §7.15, §7.16).
  for (const v of Object.values(e.voices)) {
    if (v.anchorTakeId && e.takes[v.anchorTakeId]?.voiceId !== v.id) add(`entities.voices.${v.id}`, 'anchorTakeId is not a take of this voice');
    // VOICE-08 (cloning a person is Deferred): the anchor must be this app's own generated audio.
    const anchor = v.anchorTakeId ? e.takes[v.anchorTakeId] : undefined;
    const anchorAsset = anchor ? e.assets[anchor.audioAssetId] : undefined;
    if (anchorAsset && anchorAsset.origin.kind !== 'generated') add(`entities.voices.${v.id}`, 'anchorTakeId must be a generated take, not an imported recording');
  }
  for (const l of Object.values(e.lines)) {
    const at = `entities.lines.${l.id}`;
    if (!e.scenes[l.sceneId]) add(at, `unknown scene ${l.sceneId}`);
    if (l.voiceId && !e.voices[l.voiceId]) add(at, `unknown voice ${l.voiceId}`);
    if (l.speakerId && !e.characters[l.speakerId]) add(at, `unknown speaker ${l.speakerId}`);
    if (l.approvedTakeId && e.takes[l.approvedTakeId]?.lineId !== l.id) add(at, 'approvedTakeId is not a take of this line');
  }
  for (const t of Object.values(e.takes)) {
    const at = `entities.takes.${t.id}`;
    if (!e.lines[t.lineId]) add(at, `unknown line ${t.lineId}`);
    if (!e.voices[t.voiceId]) add(at, `unknown voice ${t.voiceId}`);
    const a = e.assets[t.audioAssetId];
    if (!a) add(at, `unknown asset ${t.audioAssetId}`);
    else if (a.kind !== 'audio') add(at, 'take audio is not an audio asset');
  }

  const total = doc.order.scenes.reduce((sum, id) => sum + (e.scenes[id]?.duration ?? 0), 0);
  if (doc.range && !(doc.range.in < doc.range.out && doc.range.out <= total)) add('range', 'range needs in < out <= project duration');
  return out;
}

export type ParseOutcome =
  | { ok: true; document: ProjectDocument }
  | { ok: false; reason: 'tooLarge' | 'notJson' | 'forbiddenKey' | 'newerVersion' | 'invalid'; problems: Problem[] };

/** Validates a document already in memory (save, recovery, development after each command). */
export function validateProject(value: unknown): ParseOutcome {
  const parsed = ProjectDocumentSchema.safeParse(value);
  if (!parsed.success) {
    return {
      ok: false,
      reason: 'invalid',
      problems: parsed.error.issues.map((i) => ({ path: i.path.map(String).join('.'), message: i.message })),
    };
  }
  const problems = semanticProblems(parsed.data);
  return problems.length > 0 ? { ok: false, reason: 'invalid', problems } : { ok: true, document: parsed.data };
}

/** Opens untrusted text: size cap, JSON, forbidden keys, newer version, schema, then §9 rules. */
export function parseProjectText(text: string, maxBytes: number = PROJECT_MAX_BYTES): ParseOutcome {
  if (utf8Bytes(text) > maxBytes) return { ok: false, reason: 'tooLarge', problems: [{ path: '', message: 'file exceeds the size cap' }] };
  const forbidden: string[] = [];
  let raw: unknown;
  try {
    raw = JSON.parse(text, (key: string, value: unknown) => {
      if (FORBIDDEN.has(key)) forbidden.push(key);
      return value;
    });
  } catch {
    return { ok: false, reason: 'notJson', problems: [{ path: '', message: 'not valid JSON' }] };
  }
  if (forbidden.length > 0)
    return { ok: false, reason: 'forbiddenKey', problems: forbidden.map((k) => ({ path: '', message: `forbidden key ${k}` })) };
  if (typeof raw === 'object' && raw !== null) {
    const r = raw as { format?: unknown; schemaVersion?: unknown };
    if (r.format === PROJECT_FORMAT && typeof r.schemaVersion === 'number' && r.schemaVersion > SCHEMA_VERSION)
      return { ok: false, reason: 'newerVersion', problems: [{ path: 'schemaVersion', message: 'made with a newer version' }] };
  }
  return validateProject(raw);
}

/** Copies a JSON value with every object's keys in UTF-16 code-unit order (`Array.prototype.sort`); arrays keep their order. */
function sortKeys(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortKeys);
  if (value === null || typeof value !== 'object') return value;
  const out: Record<string, unknown> = {};
  for (const k of Object.keys(value).sort()) out[k] = sortKeys((value as Record<string, unknown>)[k]);
  return out;
}

/**
 * Stable text form for writing: two-space JSON with a trailing newline. Every object's keys are written in
 * sorted order, so the same document always gives the same bytes, however its edits and undos ordered the keys:
 * an undo that puts back a deleted property adds it last (TIME-05 AC1).
 */
export function serializeProject(doc: ProjectDocument): string {
  return `${JSON.stringify(sortKeys(doc), null, 2)}\n`;
}
