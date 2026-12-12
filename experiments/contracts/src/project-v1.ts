// Contract for project schema version 1, MVP subset (Phase 8). Not production code.
// Source of truth: docs/03-architecture/PROJECT_SCHEMA.md (§3.1, §6, §7, §9) as revised in Phase 8.
// Collections for features that are gated, Could or Deferred must be empty in the MVP (PROJECT_SCHEMA §15).
import { z } from "zod";

export const TIMEBASE = 705_600_000;
export const ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;
const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);

const Id = z.string().regex(ID_PATTERN, "ID must match ^[A-Za-z0-9_-]{1,64}$");
const Ticks = z.number().int().min(0).max(Number.MAX_SAFE_INTEGER);
const PositiveTicks = Ticks.refine((t) => t > 0, "duration must be > 0");
const Colour = z.string().regex(/^#[0-9A-Fa-f]{6}$/);
const Lang = z.enum(["en", "km", "ko"]);
const Name = z.string().min(1).max(120);
const IsoTime = z.iso.datetime();
const Finite = z.number().finite();

const ProjectMeta = z.strictObject({
  id: Id, name: Name, description: z.string().max(2000).optional(), createdAt: IsoTime, modifiedAt: IsoTime,
});
const Settings = z.strictObject({
  width: z.number().int().min(16).max(7680), height: z.number().int().min(16).max(4320),
  fps: z.union([z.literal(24), z.literal(25), z.literal(30), z.literal(50), z.literal(60)]),
  sampleRate: z.union([z.literal(44100), z.literal(48000)]),
  background: Colour,
  languages: z.strictObject({ source: Lang, content: z.array(Lang).min(1) }),
});
const Scene = z.strictObject({ id: Id, title: Name, duration: PositiveTicks, description: z.string().max(2000).optional() });

const Asset = z.strictObject({
  id: Id, kind: z.enum(["image", "audio"]), name: z.string().min(1).max(255),
  storage: z.enum(["copied", "linked"]), path: z.string().min(1).max(4096),
  sizeBytes: z.number().int().min(0), sha256: z.string().regex(/^[0-9a-f]{64}$/), mime: z.string().min(1).max(100),
  image: z.strictObject({ width: z.number().int().positive(), height: z.number().int().positive(), hasAlpha: z.boolean() }).optional(),
  audio: z.strictObject({ duration: PositiveTicks, sampleRate: z.number().int().positive(), channels: z.number().int().min(1).max(8) }).optional(),
  placeholder: z.boolean().optional(),
  origin: z.strictObject({ kind: z.literal("import") }),          // 'generated' returns with a gated AI feature
  importedAt: IsoTime,
});

const Vec = z.strictObject({ x: Finite, y: Finite });
const Part = z.strictObject({
  id: Id, name: Name, parentId: Id.optional(), assetId: Id.optional(), swapSetId: Id.optional(),
  pivot: Vec,
  rest: z.strictObject({ x: Finite, y: Finite, rotation: Finite, scaleX: Finite, scaleY: Finite }),
  rotationLimits: z.strictObject({ min: Finite, max: Finite }).optional(),
});
const MouthShape = z.enum(["rest", "AI", "E", "O", "U", "MBP", "FV"]);
const Expression = z.enum(["neutral", "happy", "sad", "surprised", "angry", "thinking", "serious", "wink"]);
const SwapSet = z.strictObject({
  id: Id, slot: z.enum(["expression", "mouth", "pose", "custom"]), name: Name, defaultVariantId: Id,
  variants: z.array(z.strictObject({
    id: Id, name: Name, assetId: Id, offset: Vec.optional(), expression: Expression.optional(), mouthShape: MouthShape.optional(),
  })).min(1),
});
const Rig = z.strictObject({ parts: z.record(z.string(), Part), drawOrder: z.array(Id), swapSets: z.record(z.string(), SwapSet) });
const Character = z.strictObject({
  id: Id, name: Name, kind: z.enum(["static", "cutout", "voiceOnly"]), description: z.string().max(2000).optional(),
  speakerColor: Colour, imageAssetId: Id.optional(), rig: Rig.optional(),
});

const Ease = z.union([
  z.enum(["linear", "in", "out", "inOut", "hold"]),
  z.strictObject({ bezier: z.tuple([z.number().min(0).max(1), z.number().min(-0.5).max(1.5), z.number().min(0).max(1), z.number().min(-0.5).max(1.5)]) }),
]);
const Keyframe = z.strictObject({ id: Id, t: Ticks, value: z.union([Finite, Id]), ease: Ease });
const KeyTrack = z.strictObject({ keys: z.array(Keyframe).min(1) });

export const LAYER_PROPS = ["x", "y", "scaleX", "scaleY", "rotation", "opacity", "anchorX", "anchorY", "zoom"] as const;
export const PART_PROPS = ["x", "y", "rotation", "scaleX", "scaleY"] as const;
const Layer = z.strictObject({
  id: Id, name: Name,
  kind: z.enum(["background", "character", "object", "text", "camera", "group"]),   // subtitle and effect are Could
  children: z.array(Id).optional(),
  visible: z.boolean(), locked: z.boolean(),
  characterId: Id.optional(), assetId: Id.optional(),
  text: z.strictObject({
    value: z.string().min(1).max(5000), fontFamily: z.enum(["Inter", "Noto Sans Khmer", "Noto Sans KR"]),
    fontSize: z.number().min(1).max(1000), color: Colour, align: z.enum(["left", "center", "right"]),
  }).optional(),
  base: z.partialRecord(z.enum(LAYER_PROPS), Finite),
  anim: z.record(z.string(), KeyTrack),
  blendMode: z.enum(["normal", "multiply", "screen", "overlay"]),
});
const Clip = z.strictObject({ id: Id, layerId: Id, start: Ticks, duration: PositiveTicks, name: Name.optional(), assetId: Id.optional() });
const AudioTrack = z.strictObject({
  id: Id, name: Name, kind: z.enum(["voiceover", "music", "sfx"]), muted: z.boolean(), solo: z.boolean(), locked: z.boolean(),
  gainDb: z.number().min(-60).max(12), pan: z.number().min(-1).max(1),
});
const AudioClip = z.strictObject({
  id: Id, audioTrackId: Id, start: Ticks, duration: PositiveTicks,
  source: z.strictObject({ kind: z.literal("asset"), assetId: Id }),   // 'take' returns with VOICE-02
  trimIn: Ticks, gainDb: z.number().min(-60).max(12), fadeIn: Ticks, fadeOut: Ticks,
});
const ExportConfiguration = z.strictObject({
  id: Id, name: Name, platform: z.string().max(60).optional(), container: z.literal("mp4"), videoCodec: z.literal("h264"),
  width: z.number().int().min(16).max(7680), height: z.number().int().min(16).max(4320),
  fps: z.union([z.literal(24), z.literal(25), z.literal(30), z.literal(50), z.literal(60)]),
  quality: z.enum(["draft", "standard", "high"]), rateControl: z.enum(["quality", "bitrate"]),
  bitrateMbps: z.number().positive().max(500).optional(), encoder: z.enum(["auto", "hardware", "software"]),
  audio: z.strictObject({ include: z.boolean(), codec: z.literal("aac"), bitrateKbps: z.number().int().min(32).max(512) }),
});
const Empty = z.record(z.string(), z.unknown()).refine((r) => Object.keys(r).length === 0, "must be empty in the MVP (gated, Could or Deferred feature)");

export const ProjectFileV1 = z.strictObject({
  format: z.literal("motionstudio.project"),
  schemaVersion: z.literal(1),
  timebase: z.literal(TIMEBASE),
  appVersion: z.string().min(1).max(40),
  project: ProjectMeta,
  settings: Settings,
  entities: z.strictObject({
    scenes: z.record(z.string(), Scene), assets: z.record(z.string(), Asset), characters: z.record(z.string(), Character),
    layers: z.record(z.string(), Layer), clips: z.record(z.string(), Clip),
    audioTracks: z.record(z.string(), AudioTrack), audioClips: z.record(z.string(), AudioClip),
    exportPresets: z.record(z.string(), ExportConfiguration),
    voices: Empty, lines: Empty, takes: Empty, lexicon: Empty, cues: Empty, notes: Empty, presets: Empty, aiRecords: Empty,
  }),
  order: z.strictObject({ scenes: z.array(Id).min(1), visualRoot: z.array(Id).min(1), audioTracks: z.array(Id) }),
  range: z.strictObject({ in: Ticks, out: Ticks }).optional(),
});
export type ProjectFile = z.infer<typeof ProjectFileV1>;

export interface Problem { path: string; message: string }

/** Checks that cross entities (PROJECT_SCHEMA §9). Runs only on a structurally valid file. */
export function semanticProblems(p: ProjectFile): Problem[] {
  const out: Problem[] = [];
  const bad = (path: string, message: string) => out.push({ path, message });
  const e = p.entities;

  for (const [name, map] of Object.entries(e) as [string, Record<string, { id?: string }>][]) {
    for (const [k, v] of Object.entries(map)) {
      if (!ID_PATTERN.test(k)) bad(`entities.${name}`, `key ${JSON.stringify(k)} is not a valid ID`);
      if (v && typeof v === "object" && "id" in v && v.id !== k) bad(`entities.${name}.${k}`, "map key does not equal the entity id");
    }
  }
  const once = (list: string[], map: Record<string, unknown>, what: string) => {
    if (new Set(list).size !== list.length) bad(`order.${what}`, "an ID appears twice");
    for (const id of list) if (!map[id]) bad(`order.${what}`, `unknown ${what} ${id}`);
    for (const id of Object.keys(map)) if (!list.includes(id)) bad(`order.${what}`, `${id} is not in the order list`);
  };
  once(p.order.scenes, e.scenes, "scenes");
  once(p.order.audioTracks, e.audioTracks, "audioTracks");

  // Layer tree: camera first; every layer reachable exactly once (which also rules out cycles).
  const cams = Object.values(e.layers).filter((l) => l.kind === "camera");
  if (cams.length !== 1) bad("entities.layers", `expected exactly one camera layer, found ${cams.length}`);
  if (e.layers[p.order.visualRoot[0]]?.kind !== "camera") bad("order.visualRoot", "the camera must be first");
  const seen = new Map<string, number>();
  const walk = (ids: string[], depth: number) => {
    if (depth > 64) { bad("order.visualRoot", "layer tree too deep or cyclic"); return; }
    for (const id of ids) {
      seen.set(id, (seen.get(id) ?? 0) + 1);
      const l = e.layers[id];
      if (!l) { bad("order.visualRoot", `unknown layer ${id}`); continue; }
      if ((seen.get(id) ?? 0) > 1) continue;
      if (l.children) walk(l.children, depth + 1);
    }
  };
  walk(p.order.visualRoot, 0);
  for (const id of Object.keys(e.layers)) {
    const n = seen.get(id) ?? 0;
    if (n !== 1) bad(`entities.layers.${id}`, `layer is reachable ${n} times from order.visualRoot (expected 1)`);
  }

  // Assets: copied paths stay inside the project (PF-01 data half; containment is re-checked on real paths at I/O).
  for (const a of Object.values(e.assets)) {
    if (a.storage === "copied") {
      const segs = a.path.split("/");
      if (!a.path.startsWith("assets/") || a.path.includes("\\") || segs.some((s) => s === ".." || s === "." || s === ""))
        bad(`entities.assets.${a.id}.path`, "a copied asset path must be project-relative under assets/, with forward slashes and no . or .. segments");
      // SR-50: names Windows cannot hold safely (alternate data streams, reserved names, trailing dot or space).
      if (segs.some((s) => s.includes(":") || /[. ]$/.test(s) || /^(con|prn|aux|nul|com[0-9]|lpt[0-9])(\..*)?$/i.test(s)))
        bad(`entities.assets.${a.id}.path`, "a copied asset path has a segment Windows cannot hold safely");
    } else {
      // SR-49: UNC and device paths are refused; other absolute paths need a fresh grant before they are opened (not a schema check).
      if (/^(\\\\|\/\/)/.test(a.path)) bad(`entities.assets.${a.id}.path`, "UNC and device paths are refused for linked assets");
      else if (!(a.path.startsWith("/") || /^[A-Za-z]:\\/.test(a.path))) bad(`entities.assets.${a.id}.path`, "a linked asset path must be absolute");
    }
    if (a.kind === "image" && !a.image) bad(`entities.assets.${a.id}`, "image asset without image metadata");
    if (a.kind === "audio" && !a.audio) bad(`entities.assets.${a.id}`, "audio asset without audio metadata");
  }
  const imageAsset = (id: string | undefined, where: string) => {
    if (!id) return;
    const a = e.assets[id];
    if (!a) bad(where, `unknown asset ${id}`); else if (a.kind !== "image") bad(where, `asset ${id} is not an image`);
  };

  // Characters and rigs.
  for (const c of Object.values(e.characters)) {
    const at = `entities.characters.${c.id}`;
    if (c.kind === "static") { if (!c.imageAssetId) bad(at, "a static character needs imageAssetId"); imageAsset(c.imageAssetId, at); }
    if (c.kind === "cutout" && !c.rig) bad(at, "a cut-out character needs a rig");
    if (c.kind !== "cutout" && c.rig) bad(at, "only cut-out characters have a rig");
    if (!c.rig) continue;
    const { parts, swapSets, drawOrder } = c.rig;
    for (const [k, s] of Object.entries(swapSets)) {
      if (k !== s.id) bad(`${at}.rig.swapSets.${k}`, "map key does not equal the entity id");
      if (!s.variants.some((v) => v.id === s.defaultVariantId)) bad(`${at}.rig.swapSets.${k}`, "defaultVariantId is not a variant");
      for (const v of s.variants) imageAsset(v.assetId, `${at}.rig.swapSets.${k}`);
    }
    for (const [k, part] of Object.entries(parts)) {
      const pat = `${at}.rig.parts.${k}`;
      if (k !== part.id) bad(pat, "map key does not equal the entity id");
      if (!!part.assetId === !!part.swapSetId) bad(pat, "a part shows exactly one of assetId or swapSetId");
      imageAsset(part.assetId, pat);
      if (part.swapSetId && !swapSets[part.swapSetId]) bad(pat, `unknown swap set ${part.swapSetId}`);
      if (part.parentId && !parts[part.parentId]) bad(pat, `unknown parent ${part.parentId}`);
      // cycle check: follow parents
      let cur: string | undefined = part.parentId; let hops = 0;
      while (cur && hops <= Object.keys(parts).length) { if (cur === part.id) { bad(pat, "part hierarchy has a cycle"); break; } cur = parts[cur]?.parentId; hops++; }
      if (part.rotationLimits && part.rotationLimits.min > part.rotationLimits.max) bad(pat, "rotationLimits.min > max");
    }
    if (new Set(drawOrder).size !== drawOrder.length || drawOrder.length !== Object.keys(parts).length || drawOrder.some((id) => !parts[id]))
      bad(`${at}.rig.drawOrder`, "drawOrder must list every part exactly once");
  }

  // Layers, key tracks.
  const keyIds = new Set<string>();
  for (const l of Object.values(e.layers)) {
    const at = `entities.layers.${l.id}`;
    if (l.children && l.kind !== "group") bad(at, "only groups have children");
    if (l.kind === "character") { if (!l.characterId || !e.characters[l.characterId]) bad(at, "character layer needs a known characterId"); }
    else if (l.characterId) bad(at, "characterId only on character layers");
    if (l.kind === "background" || l.kind === "object") { if (!l.assetId) bad(at, `${l.kind} layer needs assetId`); imageAsset(l.assetId, at); }
    if ((l.kind === "text") !== !!l.text) bad(at, "text content exactly on text layers");
    if (l.kind !== "camera" && "zoom" in l.base) bad(at, "zoom is a camera property");
    const rig = l.characterId ? e.characters[l.characterId]?.rig : undefined;
    for (const [path, track] of Object.entries(l.anim)) {
      const pat = `${at}.anim.${path}`;
      let discreteSet: { variants: { id: string }[] } | undefined;
      const parts = path.split(".");
      if ((LAYER_PROPS as readonly string[]).includes(path)) {
        if (path === "zoom" && l.kind !== "camera") bad(pat, "zoom is a camera property");
      } else if (parts[0] === "swap" && parts.length === 2) {
        discreteSet = rig?.swapSets[parts[1]];
        if (!discreteSet) bad(pat, "swap path names no swap set of this layer's character");
      } else if (parts[0] === "part" && parts.length === 3) {
        if (!rig?.parts[parts[1]]) bad(pat, "part path names no part of this layer's character rig");
        if (!(PART_PROPS as readonly string[]).includes(parts[2])) bad(pat, `unknown part property ${parts[2]}`);
      } else { bad(pat, "unknown property path"); continue; }
      let prev = -1;
      for (const k of track.keys) {
        if (keyIds.has(k.id)) bad(pat, `keyframe id ${k.id} is not unique in the project`);
        keyIds.add(k.id);
        if (k.t <= prev) bad(pat, "keys must be sorted by t with unique times");
        prev = k.t;
        if (discreteSet) {
          if (k.ease !== "hold") bad(pat, "discrete (swap) keys accept only hold");
          if (typeof k.value !== "string" || !discreteSet.variants.some((v) => v.id === k.value)) bad(pat, `value ${String(k.value)} is not a variant`);
        } else if (typeof k.value !== "number") bad(pat, "numeric property needs a number value");
        if (l.kind === "camera" && path === "rotation" && typeof k.value === "number" && Math.abs(k.value) > 15) bad(pat, "camera rotation is limited to ±15° (CAM-01)");
      }
    }
    if (l.kind === "camera" && Math.abs(l.base.rotation ?? 0) > 15) bad(at, "camera rotation is limited to ±15° (CAM-01)");
  }

  // Clips and overlap.
  const total = p.order.scenes.reduce((s, id) => s + (e.scenes[id]?.duration ?? 0), 0);
  const byOwner = new Map<string, { start: number; end: number; id: string }[]>();
  const push = (owner: string, id: string, start: number, dur: number) => {
    const l = byOwner.get(owner) ?? []; l.push({ start, end: start + dur, id }); byOwner.set(owner, l);
  };
  for (const c of Object.values(e.clips)) {
    if (!e.layers[c.layerId]) bad(`entities.clips.${c.id}`, `unknown layer ${c.layerId}`);
    imageAsset(c.assetId, `entities.clips.${c.id}`);
    push(`layer:${c.layerId}`, c.id, c.start, c.duration);
  }
  for (const c of Object.values(e.audioClips)) {
    const at = `entities.audioClips.${c.id}`;
    if (!e.audioTracks[c.audioTrackId]) bad(at, `unknown audio track ${c.audioTrackId}`);
    const a = e.assets[c.source.assetId];
    if (!a) bad(at, `unknown asset ${c.source.assetId}`); else if (a.kind !== "audio") bad(at, "audio clip source is not an audio asset");
    else if (a.audio && c.trimIn + c.duration > a.audio.duration) bad(at, "trimIn + duration runs past the end of the source");
    if (c.fadeIn + c.fadeOut > c.duration) bad(at, "fades are longer than the clip");
    push(`track:${c.audioTrackId}`, c.id, c.start, c.duration);
  }
  for (const [owner, list] of byOwner) {
    list.sort((a, b) => a.start - b.start);
    for (let i = 1; i < list.length; i++) if (list[i].start < list[i - 1].end) bad(owner, `clips ${list[i - 1].id} and ${list[i].id} overlap`);
  }
  if (p.range && !(p.range.in < p.range.out && p.range.out <= total)) bad("range", "range needs in < out <= project duration");
  return out;
}

export type ParseResult = { ok: true; project: ProjectFile } | { ok: false; problems: Problem[] };

/** Parse untrusted text the way the main process opens a project: size cap, forbidden keys, schema, semantics. */
export function parseProjectText(text: string, maxBytes = 10 * 1024 * 1024): ParseResult {
  if (new TextEncoder().encode(text).length > maxBytes) return { ok: false, problems: [{ path: "", message: "file exceeds the size cap" }] };
  let raw: unknown;
  const forbidden: string[] = [];
  try {
    raw = JSON.parse(text, function (key, value) { if (FORBIDDEN_KEYS.has(key)) forbidden.push(key); return value; });
  } catch { return { ok: false, problems: [{ path: "", message: "not valid JSON" }] }; }
  if (forbidden.length) return { ok: false, problems: forbidden.map((k) => ({ path: "", message: `forbidden key ${k}` })) };
  if (raw && typeof raw === "object" && "schemaVersion" in raw && typeof raw.schemaVersion === "number" && raw.schemaVersion > 1)
    return { ok: false, problems: [{ path: "schemaVersion", message: "made with a newer version" }] };
  const r = ProjectFileV1.safeParse(raw);
  if (!r.success) return { ok: false, problems: r.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })) };
  const sem = semanticProblems(r.data);
  return sem.length ? { ok: false, problems: sem } : { ok: true, project: r.data };
}
