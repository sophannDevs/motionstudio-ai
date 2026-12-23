// Project document, schema version 1, MVP subset (PROJECT_SCHEMA §3, §7, §9, §15). Pure zod.
// The Phase 8 contract in experiments/contracts/ is the specification check, not the source (DEC-038).
import { z } from 'zod';

export const PROJECT_FORMAT = 'motionstudio.project';
export const SCHEMA_VERSION = 1;
/** Ticks per second (DEC-013, PROPOSED): divisible by every MVP frame rate and sample rate. */
export const TIMEBASE = 705_600_000;
/** Project file size cap proposed by TE-10 (10 MiB opened in about 416 ms). */
export const PROJECT_MAX_BYTES = 10 * 1024 * 1024;
export const ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;

export const FPS_VALUES = [24, 25, 30, 50, 60] as const;
export const SAMPLE_RATES = [44100, 48000] as const;
/** DD-12: one canvas limit everywhere, Export's 16–7680 × 16–4320 px. */
export const CANVAS_LIMITS = { minW: 16, maxW: 7680, minH: 16, maxH: 4320 } as const;

/**
 * A valid ID: matches ID_PATTERN and is not an `Object.prototype` member such as `toString`, which a plain-object
 * lookup would otherwise resolve (M6 security review, M6-S1).
 */
export const isId = (s: string): boolean => ID_PATTERN.test(s) && !(s in Object.prototype);
export const IdSchema = z.string().refine(isId, 'not a valid ID');
const Ticks = z.number().int().min(0).max(Number.MAX_SAFE_INTEGER);
const Duration = Ticks.refine((t) => t > 0, 'duration must be greater than 0');
const Colour = z.string().regex(/^#[0-9A-Fa-f]{6}$/, 'colour must be #RRGGBB');
const Language = z.enum(['en', 'km', 'ko']);
export const ProjectNameSchema = z.string().min(1).max(120);
const Name = z.string().min(1).max(120);
const Iso = z.iso.datetime();
/** Bounded so matrix products stay finite (M6-S3). */
const Num = z.number().min(-1e9).max(1e9);
const Fps = z.union([z.literal(24), z.literal(25), z.literal(30), z.literal(50), z.literal(60)]);
const SampleRate = z.union([z.literal(44100), z.literal(48000)]);
const Width = z.number().int().min(CANVAS_LIMITS.minW).max(CANVAS_LIMITS.maxW);
const Height = z.number().int().min(CANVAS_LIMITS.minH).max(CANVAS_LIMITS.maxH);
const map = <T extends z.ZodType>(v: T) => z.record(z.string(), v);

export const ProjectSettingsSchema = z.strictObject({
  width: Width,
  height: Height,
  fps: Fps,
  sampleRate: SampleRate,
  background: Colour,
  languages: z.strictObject({ source: Language, content: z.array(Language).min(1).max(3) }),
});
export type ProjectSettings = z.infer<typeof ProjectSettingsSchema>;

const SceneSchema = z.strictObject({
  id: IdSchema,
  title: Name,
  duration: Duration,
  description: z.string().max(2000).optional(),
});

export const ASSET_KINDS = ['image', 'audio'] as const;
export const AssetSchema = z.strictObject({
  id: IdSchema,
  kind: z.enum(ASSET_KINDS),
  name: z.string().min(1).max(255),
  storage: z.enum(['copied', 'linked']),
  path: z.string().min(1).max(4096),
  sizeBytes: z.number().int().min(0),
  sha256: z.string().regex(/^[0-9a-f]{64}$/),
  mime: z.string().min(1).max(100),
  image: z.strictObject({ width: z.number().int().positive(), height: z.number().int().positive(), hasAlpha: z.boolean() }).optional(),
  audio: z
    .strictObject({ duration: Duration, sampleRate: z.number().int().positive(), channels: z.number().int().min(1).max(8) })
    .optional(),
  placeholder: z.boolean().optional(),
  // 'generated' is a voice take written by a local engine (VOICE-06 deviation, DEV-141).
  origin: z.discriminatedUnion('kind', [
    z.strictObject({ kind: z.literal('import') }),
    z.strictObject({ kind: z.literal('generated'), engine: z.string().min(1).max(40) }),
  ]),
  importedAt: Iso,
});
export type Asset = z.infer<typeof AssetSchema>;

/** At most this many images per swap set (M6-S2) [A]. */
export const MAX_SWAP_VARIANTS = 64;
const Vec = z.strictObject({ x: Num, y: Num });
const PartSchema = z.strictObject({
  id: IdSchema,
  name: Name,
  parentId: IdSchema.optional(),
  assetId: IdSchema.optional(),
  swapSetId: IdSchema.optional(),
  pivot: Vec,
  rest: z.strictObject({ x: Num, y: Num, rotation: Num, scaleX: Num, scaleY: Num }),
  rotationLimits: z.strictObject({ min: Num, max: Num }).optional(),
});
const SwapSetSchema = z.strictObject({
  id: IdSchema,
  slot: z.enum(['expression', 'mouth', 'pose', 'custom']),
  name: Name,
  defaultVariantId: IdSchema,
  variants: z
    .array(
      z.strictObject({
        id: IdSchema,
        name: Name,
        assetId: IdSchema,
        offset: Vec.optional(),
        expression: z.enum(['neutral', 'happy', 'sad', 'surprised', 'angry', 'thinking', 'serious', 'wink']).optional(),
        mouthShape: z.enum(['rest', 'AI', 'E', 'O', 'U', 'MBP', 'FV']).optional(),
      }),
    )
    .min(1)
    .max(MAX_SWAP_VARIANTS),
});
export const CharacterSchema = z.strictObject({
  id: IdSchema,
  name: Name,
  kind: z.enum(['static', 'cutout', 'voiceOnly']),
  description: z.string().max(2000).optional(),
  speakerColor: Colour,
  imageAssetId: IdSchema.optional(),
  rig: z.strictObject({ parts: map(PartSchema), drawOrder: z.array(IdSchema), swapSets: map(SwapSetSchema) }).optional(),
});
export type CharacterRecord = z.infer<typeof CharacterSchema>;

export const EASE_NAMES = ['linear', 'in', 'out', 'inOut', 'hold'] as const;
const Ease = z.union([
  z.enum(EASE_NAMES),
  z.strictObject({
    bezier: z.tuple([z.number().min(0).max(1), z.number().min(-0.5).max(1.5), z.number().min(0).max(1), z.number().min(-0.5).max(1.5)]),
  }),
]);
const KeyframeSchema = z.strictObject({ id: IdSchema, t: Ticks, value: z.union([Num, IdSchema]), ease: Ease });

export const LAYER_PROPS = ['x', 'y', 'scaleX', 'scaleY', 'rotation', 'opacity', 'anchorX', 'anchorY', 'zoom'] as const;
export const PART_PROPS = ['x', 'y', 'rotation', 'scaleX', 'scaleY'] as const;
/** At most this many parts per rig (M6 plan, owner 2026-12-13) [A]. */
export const MAX_RIG_PARTS = 64;
export const LAYER_KINDS = ['background', 'character', 'object', 'text', 'camera', 'group'] as const; // subtitle, effect: Could

const LayerSchema = z.strictObject({
  id: IdSchema,
  name: Name,
  kind: z.enum(LAYER_KINDS),
  children: z.array(IdSchema).optional(),
  visible: z.boolean(),
  locked: z.boolean(),
  characterId: IdSchema.optional(),
  assetId: IdSchema.optional(),
  text: z
    .strictObject({
      value: z.string().min(1).max(5000),
      fontFamily: z.enum(['Inter', 'Noto Sans Khmer', 'Noto Sans KR']),
      fontSize: z.number().min(1).max(1000),
      color: Colour,
      align: z.enum(['left', 'center', 'right']),
    })
    .optional(),
  base: z.partialRecord(z.enum(LAYER_PROPS), Num),
  anim: map(z.strictObject({ keys: z.array(KeyframeSchema).min(1) })),
  blendMode: z.enum(['normal', 'multiply', 'screen', 'overlay']),
});
export type Layer = z.infer<typeof LayerSchema>;

const ClipSchema = z.strictObject({
  id: IdSchema,
  layerId: IdSchema,
  start: Ticks,
  duration: Duration,
  name: Name.optional(),
  assetId: IdSchema.optional(),
});
const Gain = z.number().min(-60).max(12);
const AudioTrackSchema = z.strictObject({
  id: IdSchema,
  name: Name,
  kind: z.enum(['voiceover', 'music', 'sfx']),
  muted: z.boolean(),
  solo: z.boolean(),
  locked: z.boolean(),
  gainDb: Gain,
  pan: z.number().min(-1).max(1),
});
const AudioClipSchema = z.strictObject({
  id: IdSchema,
  audioTrackId: IdSchema,
  start: Ticks,
  duration: Duration,
  source: z.strictObject({ kind: z.literal('asset'), assetId: IdSchema }), // 'take' returns with VOICE-02
  trimIn: Ticks,
  gainDb: Gain,
  fadeIn: Ticks,
  fadeOut: Ticks,
});
const ExportPresetSchema = z.strictObject({
  id: IdSchema,
  name: Name,
  platform: z.string().max(60).optional(),
  container: z.literal('mp4'),
  videoCodec: z.literal('h264'),
  width: Width,
  height: Height,
  fps: Fps,
  quality: z.enum(['draft', 'standard', 'high']),
  rateControl: z.enum(['quality', 'bitrate']),
  bitrateMbps: z.number().positive().max(500).optional(),
  encoder: z.enum(['auto', 'hardware', 'software']),
  audio: z.strictObject({ include: z.boolean(), codec: z.literal('aac'), bitrateKbps: z.number().int().min(32).max(512) }),
});
// ---- Voice (PROJECT_SCHEMA §7.15, §7.16), filled by the Khmer voice deviation (DEV-141) ----
export const VOICE_ENGINES = ['voxcpm2'] as const;
export const VoiceParamsSchema = z.strictObject({
  /** VoxCPM2 voice design text, sent in brackets before each chunk; English works best [VoxCPM2 README]. */
  style: z.string().max(300),
  cfgValue: z.number().min(0.5).max(5),
  inferenceTimesteps: z.number().int().min(4).max(50),
  seed: z.number().int().min(0).max(2_147_483_647),
  pauseMs: z.number().int().min(0).max(3000),
});
export type VoiceParams = z.infer<typeof VoiceParamsSchema>;
const VoiceProfileSchema = z.strictObject({
  id: IdSchema,
  name: Name,
  engine: z.enum(VOICE_ENGINES),
  modelId: z.string().min(1).max(120),
  modelVersion: z.string().min(1).max(80),
  languages: z.array(Language).min(1).max(3),
  description: z.string().max(2000).optional(),
  params: VoiceParamsSchema,
  /** A take of this project's own synthetic voice used as the reference for every later line (voice consistency). Not a cloned person. */
  anchorTakeId: IdSchema.optional(),
});
export type VoiceProfile = z.infer<typeof VoiceProfileSchema>;
const DialogueLineSchema = z.strictObject({
  id: IdSchema,
  sceneId: IdSchema,
  speakerId: IdSchema.optional(),
  voiceId: IdSchema.optional(),
  text: z.string().min(1).max(5000),
  lang: Language,
  emotion: z.string().max(60).optional(),
  plannedStart: Ticks,
  /** Script order (the derived order by plannedStart is used once the timeline exists). */
  index: z.number().int().min(0),
  approvedTakeId: IdSchema.optional(),
});
export type DialogueLine = z.infer<typeof DialogueLineSchema>;
const TakeSchema = z.strictObject({
  id: IdSchema,
  lineId: IdSchema,
  n: z.number().int().min(1),
  audioAssetId: IdSchema,
  duration: Duration,
  voiceId: IdSchema,
  engine: z.enum(VOICE_ENGINES),
  modelVersion: z.string().min(1).max(80),
  params: VoiceParamsSchema,
  textSnapshot: z.string().min(1).max(5000),
  /** The chunks the text was generated in, for review of cut or rushed takes. */
  chunks: z.array(z.strictObject({ chars: z.number().int().min(0), seconds: z.number().min(0) })).max(200).optional(),
  device: z.string().max(40).optional(),
  /** The audio asset used as the voice reference, if any. */
  referenceAssetId: IdSchema.optional(),
  createdAt: Iso,
});
export type Take = z.infer<typeof TakeSchema>;

/** Collections of gated, Could or Deferred features stay empty in the MVP (§15). */
const MustBeEmpty = z.record(z.string(), z.never({ error: 'must be empty in the MVP' }));

export const ProjectDocumentSchema = z.strictObject({
  format: z.literal(PROJECT_FORMAT),
  schemaVersion: z.literal(SCHEMA_VERSION),
  timebase: z.literal(TIMEBASE),
  appVersion: z.string().min(1).max(40),
  project: z.strictObject({
    id: IdSchema,
    name: ProjectNameSchema,
    description: z.string().max(2000).optional(),
    createdAt: Iso,
    modifiedAt: Iso,
  }),
  settings: ProjectSettingsSchema,
  entities: z.strictObject({
    scenes: map(SceneSchema),
    assets: map(AssetSchema),
    characters: map(CharacterSchema),
    layers: map(LayerSchema),
    clips: map(ClipSchema),
    audioTracks: map(AudioTrackSchema),
    audioClips: map(AudioClipSchema),
    exportPresets: map(ExportPresetSchema),
    voices: map(VoiceProfileSchema),
    lines: map(DialogueLineSchema),
    takes: map(TakeSchema),
    lexicon: MustBeEmpty,
    cues: MustBeEmpty,
    notes: MustBeEmpty,
    presets: MustBeEmpty,
    aiRecords: MustBeEmpty,
  }),
  order: z.strictObject({ scenes: z.array(IdSchema).min(1), visualRoot: z.array(IdSchema).min(1), audioTracks: z.array(IdSchema) }),
  range: z.strictObject({ in: Ticks, out: Ticks }).optional(),
});
export type ProjectDocument = z.infer<typeof ProjectDocumentSchema>;

export const secondsToTicks = (s: number): number => Math.round(s * TIMEBASE);

/** Defaults from the design's New project dialog (`design/assets/mock-data/Home.json`, `NP0()`). */
export const NEW_PROJECT_DEFAULTS = {
  name: 'Untitled project',
  settings: {
    width: 1920,
    height: 1080,
    fps: 30,
    sampleRate: 48000,
    background: '#111318',
    languages: { source: 'en', content: ['en'] },
  } satisfies ProjectSettings,
  /** The first scene's length. Not in the design; 10 s is an assumption [A]. */
  sceneSeconds: 10,
} as const;

export interface NewProjectInput {
  ids: { project: string; scene: string; camera: string };
  name: string;
  description?: string;
  settings: ProjectSettings;
  now: string;
  appVersion: string;
}

/** A new project starts with one scene and the pinned camera (PROJ-01, PROJECT_SCHEMA §7.14). */
export function newProjectDocument(input: NewProjectInput): ProjectDocument {
  const { ids, settings } = input;
  return {
    format: PROJECT_FORMAT,
    schemaVersion: SCHEMA_VERSION,
    timebase: TIMEBASE,
    appVersion: input.appVersion,
    project: {
      id: ids.project,
      name: input.name,
      ...(input.description ? { description: input.description } : {}),
      createdAt: input.now,
      modifiedAt: input.now,
    },
    settings,
    entities: {
      scenes: { [ids.scene]: { id: ids.scene, title: 'Scene 1', duration: secondsToTicks(NEW_PROJECT_DEFAULTS.sceneSeconds) } },
      assets: {},
      characters: {},
      layers: {
        [ids.camera]: {
          id: ids.camera,
          name: 'Camera',
          kind: 'camera',
          visible: true,
          locked: false,
          base: { x: settings.width / 2, y: settings.height / 2, zoom: 1, rotation: 0 },
          anim: {},
          blendMode: 'normal',
        },
      },
      clips: {},
      audioTracks: {},
      audioClips: {},
      exportPresets: {},
      voices: {},
      lines: {},
      takes: {},
      lexicon: {},
      cues: {},
      notes: {},
      presets: {},
      aiRecords: {},
    },
    order: { scenes: [ids.scene], visualRoot: [ids.camera], audioTracks: [] },
  };
}
