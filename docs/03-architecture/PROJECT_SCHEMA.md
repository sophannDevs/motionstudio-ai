# Project schema (proposed)

The proposed project file format, version 1. It defines:
- the 24 entities the project needs, each with a TypeScript interface and a JSON example;
- identifiers, relationships, time units, coordinates and frame-rate handling;
- which state is saved in the project, in app settings, in the interface only, or in background jobs;
- validation, versioning, migration, missing media and portability.

Everything here is **PROPOSED**. It changes the design's data model in `design/docs/MOCK_DATA_SPEC.md` §4 in several places, each listed under the entity. The two biggest changes, integer ticks (C-01) and keyed maps (C-02), need the owner's decision and the TE-01 and TE-02 experiments.

- **Status:** PROPOSED · **Responsible role:** System Architect · **Approver:** project owner · **Date:** 2026-12-11
- **Related:** [ARCHITECTURE.md](ARCHITECTURE.md) · [DATABASE_SCHEMA.md](DATABASE_SCHEMA.md) · [IPC_SPEC.md](IPC_SPEC.md) · [ANIMATION_ENGINE.md](../04-engines/ANIMATION_ENGINE.md) · [CHARACTER_ENGINE.md](../04-engines/CHARACTER_ENGINE.md) · [FEATURES.md](../01-product/FEATURES.md)
- **Sources:**
  - the design's data model, `design/docs/MOCK_DATA_SPEC.md:126-170` (cited as MD);
  - the interaction rules, `design/docs/INTERACTION_SPEC.md` (cited as IS);
  - the demo fixture, `design/assets/mock-data/`;
  - the system-architect analysis of 2026-12-11.
- **Evidence status:** no part of this schema has been implemented in production. The arithmetic in §4 was computed with a script. **Phase 8:** the MVP subset is checked by an isolated contract, `experiments/contracts/` (51 of 51 tests, with a negative control; §15).

## 1. How to read this document

- Each entity in §7 shows its **MVP tier** from [FEATURES.md](../01-product/FEATURES.md), **where it is stored**, its interface, a JSON example and its **changes from MD §4**.
- `Ticks` is an integer time (§4). `ID` is a string identifier (§3). `LangCode` is `'en' | 'km' | 'ko'` in the MVP (a BCP 47 code later).
- Deferred entities (Bone; voice cloning) are sketched so that later versions have a place for them, but they are **not part of schema version 1**.
- The decisions behind this schema are DEC-013 to DEC-017 and DEC-027, all PROPOSED ([DECISION_LOG.md](../08-decisions/DECISION_LOG.md)).

## 2. Principles

1. **One source of truth per fact.** A value that can be computed from saved data is computed, never saved (C-10). §8 lists the derived values.
2. **Keyed maps plus order lists** (DEC-014). Each collection is a `Record<ID, T>`; where order matters, a separate list of IDs holds it. This departs from MD §4, which uses arrays, and from DEC-002, which preferred the §4 arrays (`docs/08-decisions/DECISION_LOG.md:151`). The owner decides, with TE-02 measuring both.
3. **One ordering model** (DEC-015). The layer tree is the only z-order; the timeline's visual track rows are derived from it (REQ-03).
4. **Integer time** (DEC-013, §4) and **project pixels** (DEC-016, §5).
5. **Paths are relative to the project folder**, except for linked media (§12).
6. **Strict validation.** Unknown fields are rejected; every reference must resolve (§9).
7. **AI output is data.** Generated media is saved as assets or takes, with a provenance record (§7.23).

## 3. Identifiers and relationships

### 3.1 Identifiers

| Rule | Detail |
|---|---|
| Form | `type ID = string`, matching `^[A-Za-z0-9_-]{1,64}$` |
| Uniqueness | Unique **within its collection**. The fixture uses `alex` for both a layer (`design/assets/mock-data/Main.json:722`) and a character (`design/assets/mock-data/INVENTORY.md:99`); per-collection uniqueness keeps both valid (C-11) |
| Keyframe IDs | Unique within the project, so that a selection survives edits |
| New IDs | A random UUID from the Web Crypto API (NOT VERIFIED in Electron 45; checked in TE-02) |
| Stability | IDs never change and are never reused. Duplicating an entity gives the copy new IDs. Fixture IDs are kept (DEC-005) |
| Map keys | Every map key equals its entity's `id` |

### 3.2 Relationships

```mermaid
erDiagram
  SCENE ||--o{ DIALOGUE_LINE : contains
  LAYER ||--o{ CLIP : "has clips"
  LAYER |o--o{ LAYER : "group children"
  LAYER }o--o| CHARACTER : shows
  LAYER }o--o| ASSET : shows
  CHARACTER ||--o| CHARACTER_RIG : "cut-out"
  CHARACTER_RIG ||--o{ CHARACTER_PART : has
  CHARACTER_PART }o--|| ASSET : image
  CHARACTER }o--o| VOICE_PROFILE : speaks-with
  DIALOGUE_LINE }o--|| CHARACTER : speaker
  DIALOGUE_LINE ||--o{ TAKE : takes
  TAKE }o--|| ASSET : audio
  AUDIO_TRACK ||--o{ AUDIO_CLIP : has
  AUDIO_CLIP }o--o| ASSET : plays
  AUDIO_CLIP }o--o| TAKE : plays
  AI_RECORD ||--o{ ASSET : produced
  AI_RECORD ||--o{ TAKE : produced
```

| From | To | On delete of the target |
|---|---|---|
| `Clip.layerId` | Layer | Deleting a layer deletes its clips in the same command (one undo step) |
| `Layer.children` | Layers | Deleting a group deletes its children in the same command |
| `Layer.characterId`, `Layer.assetId` | Character, Asset | Deleting a character or asset removes its uses in the same command; Undo restores the asset and its uses exactly (ASSET-03 criterion 3) |
| `CharacterPart.assetId`, `SwapVariant.assetId` | Asset | As above |
| `Character.voiceId` | VoiceProfile | The reference is cleared |
| `DialogueLine.speakerId`, `Cue.speakerId` | Character | Deleting a speaking character asks first; its lines keep their text and move to "No speaker" |
| `DialogueLine.approvedTakeId`, `Take.lineId` | Take, DialogueLine | Deleting a line deletes its takes; the take audio files stay until the project is cleaned (§12) |
| `AudioClip.source` | Asset or Take | As for assets; a clip whose take was deleted becomes a missing-media clip |
| `AIGenerationRecord.outputs` | Assets, takes | The record stays; the output is marked deleted |

## 4. Time units and frame rate

| Item | Proposal |
|---|---|
| Unit | The **tick**: 1/705,600,000 of a second. `type Ticks = number`, always an integer ≥ 0 |
| Why this number | 705,600,000 = 2⁹ · 3² · 5⁵ · 7². It divides exactly by every design frame rate (24, 25, 30, 50, 60) and both sample rates (44,100 and 48,000 Hz), so every frame and every sample falls on a whole tick |
| Safe range | Integers stay exact in a JSON number up to 2⁵³, which is about 12.77 million seconds, or about 147 days, of project time |
| Saved as | A plain JSON number; validation rejects non-integers |
| Frame rate | `settings.fps` is one of 24, 25, 30, 50, 60 (MD:134-136). Frame *n* starts at *n* × 705,600,000 / fps ticks |
| Editing | Clip edges and keys snap to the frame grid when snapping is on (TIME-02). Audio trims may fall between frames |
| Changing fps | Times are kept. A "Conform to frame grid" command rounds keys and clip edges to the new grid, as one undo step |
| Display | The interface shows timecode or frames; conversion happens at the interface edge only |

Conversions at each rate (computed):

| Rate | Ticks per frame or sample |
|---|---|
| 24 fps | 29,400,000 |
| 25 fps | 28,224,000 |
| 30 fps | 23,520,000 |
| 50 fps | 14,112,000 |
| 60 fps | 11,760,000 |
| 44,100 Hz | 16,000 |
| 48,000 Hz | 14,700 |

So 12 s is 8,467,200,000 ticks, and the 60 s demo is 42,336,000,000 ticks.

**Alternatives.**
- Floating-point seconds, as in MD:128, drift under repeated edits and make equal times compare unequal.
- Integer frames, as in IS:152's production note, lose precision when the frame rate changes. They also cannot place audio exactly: 44,100 Hz at 24 fps is 1,837.5 samples per frame.

Frames are the close second choice. TE-01 decides between them, and the owner approves (C-01, DEC-013).

## 5. Coordinate system and units

| Property | Unit | Range | Shown in the interface as |
|---|---|---|---|
| `x`, `y` | Project pixels. Origin at the top-left of the canvas; x grows to the right, y grows downwards | Any; may be outside the canvas | px |
| `rotation` | Degrees, clockwise | Any; camera ±15° (CAM-01) | ° |
| `scaleX`, `scaleY` | Factor; 1 = 100 % | 0.01–10 (the design's field clamps 1–1000 %, IS:163) | % |
| `opacity` | 0–1 | 0–1 | % |
| `anchorX`, `anchorY` | Fraction of the layer's own bounds; 0.5, 0.5 is the centre | 0–1 | Anchor grid |
| Camera `zoom` | Factor; 1 = 100 % | 0.1–10 | % (CAM-01) |

- The prototype stores `x` and `y` as a percentage of the stage width and height (IS:162). That unit is anisotropic, so a circle moved diagonally would travel a different distance in each axis. Migration multiplies by the canvas size: the fixture's Alex at 11 %, 31 % becomes 211.2, 334.8 px on a 1920 × 1080 canvas (computed).
- Changing the canvas size keeps pixel positions. An explicit "Rescale content" command scales positions and sizes, as one undo step.
- The full rules, including parenting and the camera transform, are in [ANIMATION_ENGINE.md](../04-engines/ANIMATION_ENGINE.md) §3.

## 6. File structure

The project file is `project.json` in the project folder (§10).

```ts
type ID = string;
type Ticks = number;              // integer, §4
type LangCode = 'en' | 'km' | 'ko';

interface ProjectFile {
  format: 'motionstudio.project';
  schemaVersion: 1;
  timebase: 705600000;            // ticks per second; fixed for version 1
  appVersion: string;             // the app version that last saved the file
  project: ProjectMeta;           // §7.1
  settings: ProjectSettings;      // §7.2
  entities: {
    scenes: Record<ID, Scene>;
    assets: Record<ID, Asset>;
    characters: Record<ID, Character>;
    layers: Record<ID, Layer>;
    clips: Record<ID, Clip>;
    audioTracks: Record<ID, AudioTrack>;
    audioClips: Record<ID, AudioClip>;
    voices: Record<ID, VoiceProfile>;
    lines: Record<ID, DialogueLine>;
    takes: Record<ID, Take>;
    lexicon: Record<ID, LexiconEntry>;          // Could
    cues: Record<ID, Cue>;                      // Could
    notes: Record<ID, ReviewNote>;              // Could
    presets: Record<ID, AnimationPreset>;       // project copies of presets
    exportPresets: Record<ID, ExportConfiguration>;
    aiRecords: Record<ID, AIGenerationRecord>;
  };
  order: {
    scenes: ID[];                 // playback order
    visualRoot: ID[];             // top-level layers, top to bottom; the camera is always first
    audioTracks: ID[];            // top to bottom
  };
  subtitles?: { tracks: SubtitleTrack[] };      // Could, §7.18
  range?: { in: Ticks; out: Ticks };            // REQ-02; shared by the editor, Preview and Export
}
```

## 7. Entities

| § | Entity | Stored in | Tier |
|---|---|---|---|
| 7.1 | Project | `project.json` | Must |
| 7.2 | Project settings | `project.json` | Must |
| 7.3 | Scene | `project.json` | Must (one scene); Should (segments, STORY-01) |
| 7.4 | Asset | `project.json` plus media files | Must |
| 7.5 | Character | `project.json` | Must |
| 7.6 | Character rig (cut-out) | `project.json` | Must |
| 7.7 | Bone | Not in version 1 | Deferred |
| 7.8 | Layer | `project.json` | Must |
| 7.9 | Timeline track | Visual rows derived; audio tracks in `project.json` | Must |
| 7.10 | Clip | `project.json` | Must |
| 7.11 | Keyframe | `project.json` (inside layers) | Must |
| 7.12 | Animation preset | App library; a copy in `project.json` when applied | Must (subset) |
| 7.13 | Motion path | Derived | Must (display) |
| 7.14 | Camera | `project.json` (a pinned layer) | Must |
| 7.15 | Voice profile | `project.json` | Should |
| 7.16 | Dialogue (line, take, lexicon) | `project.json` plus audio files | Should; lexicon Could |
| 7.17 | Audio clip | `project.json` | Must |
| 7.18 | Subtitle track and cue | `project.json` | Could |
| 7.19 | Effect | `project.json` (inside layers) | Could |
| 7.20 | Transition | `project.json` (inside clips) | Could |
| 7.21 | Export configuration | App presets; project presets in `project.json` | Must |
| 7.22 | Background task | Main process; task history in app data | Must |
| 7.23 | AI generation record | `project.json` | Should |
| 7.24 | Undo and redo history | Renderer memory only | Must |

### 7.1 Project

```ts
interface ProjectMeta {
  id: ID;
  name: string;                   // 1–120 characters
  description?: string;
  createdAt: string;              // ISO 8601, UTC
  modifiedAt: string;             // set on save
}
```

```json
{
  "format": "motionstudio.project",
  "schemaVersion": 1,
  "timebase": 705600000,
  "appVersion": "0.1.0",
  "project": {
    "id": "p-kafka",
    "name": "How Apache Kafka Works",
    "createdAt": "2026-12-11T09:00:00Z",
    "modifiedAt": "2026-12-11T09:40:00Z"
  }
}
```

**Changes from MD §4.**
- `format` becomes the file signature, and the canvas format moves to `settings`.
- `timebase`, `appVersion`, `createdAt` and `modifiedAt` are added.
- `duration` is removed: the project's duration is the sum of its scene durations (C-10). A project always has at least one scene (STORY-01 criterion 1).

### 7.2 Project settings

```ts
interface ProjectSettings {
  width: number;                  // 16–7680 (DD-12)
  height: number;                 // 16–4320 (DD-12)
  fps: 24 | 25 | 30 | 50 | 60;
  sampleRate: 44100 | 48000;
  background: string;             // #RRGGBB
  languages: { source: LangCode; content: LangCode[] };
}
```

```json
{
  "width": 1920, "height": 1080, "fps": 30, "sampleRate": 48000,
  "background": "#101418",
  "languages": { "source": "en", "content": ["en", "km", "ko"] }
}
```

**Changes from MD §4.**
- `aspect` is derived from width and height ("custom" when no preset matches), so it is not saved.
- `languages` is added for the Khmer and Korean content (SYS-06).
- App preferences (folders, autosave interval, undo depth, shortcuts) are **not** project settings; they live in `settings.json` (§8).

### 7.3 Scene

```ts
interface Scene {
  id: ID;
  title: string;
  duration: Ticks;                // > 0
  description?: string;
  status?: SceneStatus;           // undefined in the design; see §14
  prompt?: string;                // Deferred (AI Studio, AI-03)
}
type SceneStatus = 'draft' | 'ready';   // placeholder until the design defines it
```

```json
{ "id": "s2", "title": "The problem", "duration": 8467200000 }
```

**Changes from MD §4.**
- `index` and `start` are derived from `order.scenes` and the durations; scenes are contiguous.
- `castIds`, `objectIds` and `backgroundId` are derived from the layers that have clips within the scene's range.
- `camera` and `transitionIn` were free text that repeated what the camera keys and transitions already hold, so they are removed.

### 7.4 Asset

```ts
interface Asset {
  id: ID;
  kind: 'image' | 'audio';        // 'video' and 'font' arrive with ASSET-04 (Could)
  name: string;                   // display name; the original file name by default
  storage: 'copied' | 'linked';   // copied is the default (DD-06)
  path: string;                   // copied: project-relative, forward slashes; linked: absolute (§12)
  sizeBytes: number;
  sha256: string;
  mime: string;
  image?: { width: number; height: number; hasAlpha: boolean };
  audio?: { duration: Ticks; sampleRate: number; channels: number };
  folder?: string;                // Should
  tags?: string[];                // Should
  placeholder?: boolean;          // a stand-in to be replaced; listed by the export check (EXPORT-05)
  origin: { kind: 'import' } | { kind: 'generated'; aiRecordId: ID };
  importedAt: string;
}
```

```json
{
  "id": "a-alex-head",
  "kind": "image",
  "name": "alex_head.png",
  "storage": "copied",
  "path": "assets/images/a-alex-head.png",
  "sizeBytes": 48211,
  "sha256": "9f2c…",
  "mime": "image/png",
  "image": { "width": 512, "height": 512, "hasAlpha": true },
  "origin": { "kind": "import" },
  "importedAt": "2026-12-11T09:05:00Z"
}
```

The size and hash in this example are illustrative. Whether a file is available is **not** saved; it is checked when the project opens (§12).

**Changes from MD §4.** MD §4 uses `Asset` without defining it (`docs/PROJECT_INITIALIZATION_REPORT.md:229` lists it among nine undefined types); this is a new definition.

### 7.5 Character

```ts
interface Character {
  id: ID;
  name: string;
  kind: 'static' | 'cutout' | 'voiceOnly';   // shown as Static, Cut-out (DD-01) and Voice only
  description?: string;
  speakerColor: string;           // #RRGGBB; used by subtitles and the Voice screen
  voiceId?: ID;                   // Should (VOICE-05)
  imageAssetId?: ID;              // static characters
  rig?: CharacterRig;             // cut-out characters, §7.6
}
```

```json
{
  "id": "alex",
  "name": "Alex",
  "kind": "cutout",
  "description": "Software developer who explains Kafka",
  "speakerColor": "#9DB8FF",
  "voiceId": "v-alex-en",
  "rig": { "…": "§7.6" }
}
```

**Changes from MD §4.**
- `kind` changes from `static | sprite | rigged` to `static | cutout | voiceOnly`: Cut-out replaces Rigged (DD-01), sprite poses are a Should swap set (CHAR-04), and the narrator is a voice-only character.
- `colors` (skin, shirt and so on) described the prototype's drawn figures; real characters are made of images, so it is removed.
- `cutout` (the background-removal state) moves to the task and to the resulting asset.
- `expressions`, `mouths` and `poses` become swap sets in the rig.
- `rig.bones` and `ik` are Deferred (§7.7).
- Readiness is derived (CHAR-06).

### 7.6 Character rig (cut-out)

A cut-out rig is a hierarchy of image parts. A part's parent decides how it moves; the separate draw order decides what is drawn in front. An arm can be parented to the torso but drawn behind it.

```ts
interface CharacterRig {
  parts: Record<ID, CharacterPart>;
  drawOrder: ID[];                // back to front
  swapSets: Record<ID, SwapSet>;
}
interface CharacterPart {
  id: ID;
  name: string;
  parentId?: ID;                  // must not form a cycle
  assetId?: ID;                   // empty when the part shows a swap set
  swapSetId?: ID;
  pivot: { x: number; y: number };             // pixels in the part image
  rest: { x: number; y: number; rotation: number; scaleX: number; scaleY: number }; // relative to the parent
  rotationLimits?: { min: number; max: number }; // degrees (CHAR-02)
}
interface SwapSet {
  id: ID;
  slot: 'expression' | 'mouth' | 'pose' | 'custom';
  name: string;
  variants: SwapVariant[];
  defaultVariantId: ID;
}
interface SwapVariant {
  id: ID;
  name: string;
  assetId: ID;
  offset?: { x: number; y: number };
  expression?: Expression;        // for slot 'expression'
  mouthShape?: MouthShape;        // for slot 'mouth'
}
type Expression = 'neutral' | 'happy' | 'sad' | 'surprised' | 'angry' | 'thinking' | 'serious' | 'wink'; // MD:146
type MouthShape = 'rest' | 'AI' | 'E' | 'O' | 'U' | 'MBP' | 'FV';                                        // MD:147
```

```json
{
  "parts": {
    "torso": { "id": "torso", "name": "Torso", "assetId": "a-alex-torso",
               "pivot": { "x": 128, "y": 40 }, "rest": { "x": 0, "y": 0, "rotation": 0, "scaleX": 1, "scaleY": 1 } },
    "head":  { "id": "head", "name": "Head", "parentId": "torso", "assetId": "a-alex-head",
               "pivot": { "x": 256, "y": 470 }, "rest": { "x": 0, "y": -180, "rotation": 0, "scaleX": 1, "scaleY": 1 },
               "rotationLimits": { "min": -30, "max": 30 } },
    "mouth": { "id": "mouth", "name": "Mouth", "parentId": "head", "swapSetId": "ss-mouth",
               "pivot": { "x": 32, "y": 16 }, "rest": { "x": 0, "y": 60, "rotation": 0, "scaleX": 1, "scaleY": 1 } }
  },
  "drawOrder": ["torso", "head", "mouth"],
  "swapSets": {
    "ss-mouth": { "id": "ss-mouth", "slot": "mouth", "name": "Mouth", "defaultVariantId": "m-rest",
                  "variants": [ { "id": "m-rest", "name": "Rest", "assetId": "a-mouth-rest", "mouthShape": "rest" },
                                { "id": "m-o", "name": "O", "assetId": "a-mouth-o", "mouthShape": "O" } ] }
  }
}
```

The positions in this example are illustrative. Users supply the part images (PQ-07). Swapping is keyed on the layer through a discrete property (§7.11).

### 7.7 Bone (Deferred)

Bones, inverse kinematics and auto-rigging are Deferred (CHAR-08; owner decision 3), so `Bone` is **not part of schema version 1**. When they are approved, a migration adds a `bones` map to `CharacterRig`. A starting point:

```ts
// Not in schema version 1.
interface Bone {
  id: ID;
  name: string;
  parentId?: ID;
  length: number;                 // project pixels
  rest: { x: number; y: number; rotation: number };
  partIds: ID[];                  // parts this bone moves
  ik?: { chainLength: number; targetId?: ID };
}
```

### 7.8 Layer

```ts
type LayerKind = 'background' | 'character' | 'object' | 'text' | 'subtitle' | 'effect' | 'camera' | 'group';
type PropName = 'x' | 'y' | 'scaleX' | 'scaleY' | 'rotation' | 'opacity' | 'anchorX' | 'anchorY' | 'zoom';
type PartProp = 'x' | 'y' | 'rotation' | 'scaleX' | 'scaleY';
type PropPath = PropName | `swap.${string}`    // swap.<swapSetId>, a discrete property
  | `part.${string}.${PartProp}`;              // part.<partId>.<prop> (Phase 8, §15): x, y, rotation are added to the rest pose; scaleX, scaleY multiply it

interface Layer {
  id: ID;
  name: string;
  kind: LayerKind;
  children?: ID[];                // groups only, top to bottom
  visible: boolean;               // shared with its track row (REQ-03)
  locked: boolean;                // shared with its track row (REQ-03)
  characterId?: ID;               // kind 'character'
  assetId?: ID;                   // kind 'background' or 'object'
  text?: TextContent;             // kind 'text'
  base: Partial<Record<PropName, number>>;     // values where a property has no keys
  anim: Partial<Record<PropPath, KeyTrack>>;   // §7.11
  blendMode: 'normal' | 'multiply' | 'screen' | 'overlay';
  effects?: Effect[];             // Could, §7.19
}
interface TextContent {
  value: string;
  fontFamily: 'Inter' | 'Noto Sans Khmer' | 'Noto Sans KR';
  fontSize: number;               // project pixels
  color: string;
  align: 'left' | 'center' | 'right';
}
```

```json
{
  "id": "title",
  "name": "Title",
  "kind": "text",
  "visible": true,
  "locked": false,
  "text": { "value": "How Apache Kafka Works", "fontFamily": "Inter", "fontSize": 72, "color": "#FFFFFF", "align": "center" },
  "base": { "x": 633.6, "y": 37.8, "opacity": 1 },
  "anim": {},
  "blendMode": "normal"
}
```

The position comes from the fixture's 33 %, 3.5 % (computed for 1920 × 1080). The font size and colour are illustrative.

**Changes from MD §4.**
- `parentId` is replaced by `children` on the group, so the tree and its order are stored once (DEC-015).
- `props` becomes `base`, and `keyframes` becomes per-property key tracks in `anim`.
- Visibility and lock are stored only on the layer (REQ-03).
- The prototype's extra layer fields, such as flip, mask, border and colour adjustments (`design/assets/mock-data/Main.json`, `L0()`), are effects (Could) or Deferred.

### 7.9 Timeline track

**Visual track rows are not saved.** The timeline derives one row per layer from the layer tree, so layer order and track order cannot disagree (REQ-03, DEC-015). A row's visibility and lock are the layer's.

**Audio tracks are saved**, in `order.audioTracks`:

```ts
interface AudioTrack {
  id: ID;
  name: string;
  kind: 'voiceover' | 'music' | 'sfx';
  muted: boolean;
  solo: boolean;
  locked: boolean;
  gainDb: number;                 // −60 to +12
  pan: number;                    // −1 to 1
}
```

```json
{ "id": "vo", "name": "Voiceover", "kind": "voiceover", "muted": false, "solo": false, "locked": false, "gainDb": 0, "pan": 0 }
```

**Changes from MD §4.**
- `Track` with `kind: 'visual'` and `layerId` is removed.
- `collapsed` is view state (IS:510), not document state.
- The prototype lets a layer's clips sit on another layer's track (IS:229). A single ordering model removes that; DQ-16 asks the owner how new tracks are placed and how lock behaves (C-03).

### 7.10 Clip

A visual clip is a span of time on a layer's row.

```ts
interface Clip {
  id: ID;
  layerId: ID;
  start: Ticks;
  duration: Ticks;                // > 0
  name?: string;
  assetId?: ID;                   // a media clip that shows a different asset than the layer's default
  presetId?: ID;                  // the preset applied to this clip, for display only (§7.12)
  transitionIn?: Transition;      // Could, §7.20
  transitionOut?: Transition;     // Could
}
```

```json
{ "id": "c228", "layerId": "cam", "start": 0, "duration": 8467200000, "name": "Wide shot" }
```

Clips on one layer may not overlap; an edit that would overlap is refused with a message (TIME-02 criterion 3).

**Changes from MD §4.**
- `trackId` becomes `layerId`.
- The audio fields (`trimIn`, fades, speed, gain) move to `AudioClip`.
- The fixture's `t` and `ly` fields, which could disagree (`design/assets/mock-data/INVENTORY.md:208`), collapse into `layerId`.

### 7.11 Keyframe

Keys are stored per property, sorted by time, with stable IDs, as IS:193 recommends.

```ts
interface KeyTrack { keys: Keyframe[] }        // sorted by t; no two keys share a t
interface Keyframe {
  id: ID;
  t: Ticks;                       // project time
  value: number | string;         // string only for swap.* (a variant ID)
  ease: Ease;                     // shapes the segment to the next key (IS:172)
}
type Ease = 'linear' | 'in' | 'out' | 'inOut' | 'hold' | { bezier: [number, number, number, number] };
```

```json
{
  "anim": {
    "zoom": { "keys": [
      { "id": "k200", "t": 8467200000, "value": 1.0, "ease": "inOut" },
      { "id": "k201", "t": 16934400000, "value": 1.25, "ease": "linear" }
    ] },
    "swap.ss-mouth": { "keys": [
      { "id": "k310", "t": 0, "value": "m-rest", "ease": "hold" }
    ] }
  }
}
```

`k200` comes from the fixture (zoom 100 % at 12 s). `k201` and `k310` are illustrative.

- **Named eases** use the fixture's curves: in = (0.42, 0, 1, 1), out = (0, 0, 0.58, 1), inOut = (0.42, 0, 0.58, 1) (`design/assets/mock-data/Main.json`, `EASE`).
- **Discrete properties** (`swap.*`) accept only `hold`.
- **Evaluation:** before the first key, a property takes the first key's value; after the last key, the last key's value; between keys, the left key's ease shapes the segment (IS:172). [ANIMATION_ENGINE.md](../04-engines/ANIMATION_ENGINE.md) has the full rules.
- **Changes from MD §4:** `prop` becomes the track key, `t` is in ticks, and IDs are added. Bezier `y` values may run from −0.5 to 1.5 (IS:180).

### 7.12 Animation preset

```ts
interface AnimationPreset {
  id: ID;
  name: string;
  category: 'entrance' | 'exit' | 'emphasis' | 'motion' | 'loop';
  appliesTo: LayerKind[];
  defaultDuration: Ticks;
  mode: 'relative' | 'absolute';  // relative values add to the layer's current value
  params?: { speed?: number; loops?: number; direction?: 'left' | 'right' | 'up' | 'down' };
  tracks: Partial<Record<PropName, { u: number; value: number; ease: Ease }[]>>;  // u is 0–1 across the duration
}
```

```json
{
  "id": "pr-fade-in", "name": "Fade in", "category": "entrance", "appliesTo": ["character", "object", "text"],
  "defaultDuration": 11760000, "mode": "absolute",
  "tracks": { "opacity": [ { "u": 0, "value": 0, "ease": "out" }, { "u": 1, "value": 1, "ease": "linear" } ] }
}
```

The example is illustrative (a 0.5 s fade at 30 fps would be 14,112,000 ticks; this one is 1/60 s × 10 = 1/6 s).

- Applying a preset **bakes editable keys** over the chosen range, as one undo step named after the preset (ANIM-04, following the DQ-21 recommendation).
- The applied preset is copied into `entities.presets`, so the project stays readable when the app's library changes. `Clip.presetId` records it for display only.
- MD §4 does not define presets; this is a new definition.

**Note (M8, DEV-082, 2026-12-15).** Not built in the MVP. The MVP presets are defined in app code with their own shape (`MotionPreset`, `app/src/shared/commands/presets.ts`); applying one bakes keys, and nothing about the preset is saved: `entities.presets` stays empty (§15) and clips have no `presetId`. The copy into the project and `Clip.presetId` return with user-defined presets. How the MVP presets bake: [ANIMATION_ENGINE.md](../04-engines/ANIMATION_ENGINE.md) §8; DEC-046.

### 7.13 Motion path

A motion path is **derived** from a layer's `x` and `y` keys and is not saved (IS:191 shows it for display only).

```ts
interface MotionPath {            // computed for display
  layerId: ID;
  samples: { t: Ticks; x: number; y: number }[];   // the prototype samples every 1/6 s (IS:191)
  keyTimes: Ticks[];
}
```

An editable path with spatial bezier handles is not in the MVP. When it is approved, a migration adds optional handles to position keys.

### 7.14 Camera

The camera is a pinned layer with `kind: 'camera'`. It is always first in `order.visualRoot`, and it cannot be moved, grouped or deleted (IS §4.1; CAM-01 criteria 2 and 3).

| Property | Meaning | Unit |
|---|---|---|
| `x`, `y` | The stage point at the centre of the view | Project pixels |
| `zoom` | Magnification | Factor (1 = 100 %) |
| `rotation` | Camera roll | Degrees, ±15° (CAM-01) |
| `shake` | Amplitude, frequency and seed | Could (CAM-03) |

```json
{
  "id": "cam", "name": "Camera", "kind": "camera", "visible": true, "locked": false,
  "base": { "x": 960, "y": 540, "zoom": 1, "rotation": 0 },
  "anim": { "zoom": { "keys": [ { "id": "k200", "t": 8467200000, "value": 1.0, "ease": "inOut" } ] } },
  "blendMode": "normal"
}
```

The prototype keys `zoom` in % and pans with `px` and `py` in units from −30 to 30 (IS:167). How a pan unit maps to pixels is not defined in the design (§14).

### 7.15 Voice profile

```ts
interface VoiceProfile {
  id: ID;
  name: string;
  engine: 'voxcpm2' | 'piper';    // local engines only (DEC-025)
  modelId: string;                // catalogue ID
  modelVersion: string;
  languages: LangCode[];
  description?: string;
  defaults: { speed: number; pitch: number; pauseMs: number; emotion?: string };
  // cloned?: Deferred (VOICE-08); needs a consent record
}
```

```json
{
  "id": "v-alex-en", "name": "Alex · warm EN", "engine": "voxcpm2", "modelId": "voxcpm2", "modelVersion": "2.0",
  "languages": ["en"], "description": "Warm, clear male developer voice. Friendly, mid pace.",
  "defaults": { "speed": 1, "pitch": 0, "pauseMs": 250 }
}
```

The name and description come from the fixture (`design/assets/mock-data/Voice.json`, `PROF0`); the model version and defaults are illustrative.

**Changes from MD §4.**
- The `'cloud'` engine is removed from version 1 (local only).
- `cloned` and `ConsentRecord` are Deferred: consent records hold personal data and need a privacy review first.

### 7.16 Dialogue

```ts
interface DialogueLine {
  id: ID;
  sceneId: ID;
  speakerId?: ID;                 // a Character; a voice-only narrator is a character too
  text: string;
  lang: LangCode;
  emotion?: string;
  plannedStart: Ticks;            // where Sync places the line (VOICE-03)
  approvedTakeId?: ID;
}
interface Take {
  id: ID;
  lineId: ID;
  n: number;                      // take number, 1, 2, 3…
  audioAssetId: ID;               // the WAV, stored under audio/voice/<lineId>/
  duration: Ticks;
  voiceId: ID;
  engine: string;
  modelVersion: string;
  params: { speed: number; pitch: number; pauseMs: number; emotion?: string };
  textSnapshot: string;           // the text the take was generated from
  mouthCues?: MouthCue[];         // Should (LIP-01)
  mouthCuesEdited?: boolean;      // edits are kept until a new take replaces them (LIP-02)
  aiRecordId?: ID;
  createdAt: string;
}
interface MouthCue { start: Ticks; end: Ticks; shape: MouthShape }   // relative to the take's start
interface LexiconEntry {          // Could (VOICE-07)
  id: ID; word: string; sayAs: string; lang: LangCode; scope: 'project' | 'line'; lineId?: ID;
}
```

```json
{
  "lines": {
    "ln1": { "id": "ln1", "sceneId": "s1", "speakerId": "alex", "lang": "en",
             "text": "Hi! Today we're learning how Apache Kafka works.",
             "plannedStart": 0, "approvedTakeId": "tk1" }
  },
  "takes": {
    "tk1": { "id": "tk1", "lineId": "ln1", "n": 1, "audioAssetId": "a-tk1", "duration": 2822400000,
             "voiceId": "v-alex-en", "engine": "voxcpm2", "modelVersion": "2.0",
             "params": { "speed": 1, "pitch": 0, "pauseMs": 250 },
             "textSnapshot": "Hi! Today we're learning how Apache Kafka works.",
             "aiRecordId": "ai1", "createdAt": "2026-12-11T09:20:00Z" }
  }
}
```

The text comes from the fixture (`design/assets/mock-data/Main.json`, `SUBS`); the IDs and the 4 s take are illustrative.

- **Derived, not saved:** the line's status (no take, generated, approved, or changed when `text` differs from the approved take's `textSnapshot`) and its order (by `plannedStart`).
- **Changes from MD §4:** `takes` move to their own map, `start` becomes `plannedStart` (the timeline position belongs to the audio clip), and `lang` is added.
- The global lip-sync offset and smoothing (IS:400) are defined in [CHARACTER_ENGINE.md](../04-engines/CHARACTER_ENGINE.md), with the 9-to-7 mouth-shape mapping ([TECH_STACK.md](TECH_STACK.md) §6.5).

### 7.17 Audio clip

```ts
interface AudioClip {
  id: ID;
  audioTrackId: ID;
  start: Ticks;
  duration: Ticks;
  source: { kind: 'asset'; assetId: ID } | { kind: 'take'; lineId: ID; takeId: ID };
  trimIn: Ticks;                  // offset into the source
  gainDb: number;                 // −60 to +12
  fadeIn: Ticks;                  // Should
  fadeOut: Ticks;                 // Should
  speed?: number;                 // Should; 1 when absent
  envelope?: { id: ID; t: Ticks; gainDb: number }[];   // music only, −24 to 0 dB (IS §8.2); Should
}
```

```json
{
  "id": "ac-ln1", "audioTrackId": "vo", "start": 0, "duration": 2822400000,
  "source": { "kind": "take", "lineId": "ln1", "takeId": "tk1" },
  "trimIn": 0, "gainDb": 0, "fadeIn": 0, "fadeOut": 0
}
```

- **Approving a take** (REQ-01 AC2) creates a voiceover clip at the line's `plannedStart`. It also moves untrimmed clips of that line to the new take, all as one command.
- **Trimmed or edited clips** are not replaced without asking (VOICE-04 criterion 2).
- **Changes from MD §4:** this is the audio part of the old `Clip`, with a typed `source`.

### 7.18 Subtitle track and cue (Could)

The design keeps one cue with its text in every language (IS:424). MD:140 keeps separate cue lists per language. This schema follows IS:424 because it shares timing across languages, but the choice is open (C-09).

```ts
interface SubtitleTrack { lang: LangCode; isSource: boolean; visible: boolean }
interface Cue {
  id: ID;
  start: Ticks;
  end: Ticks;                     // > start
  speakerId?: ID;
  text: Partial<Record<LangCode, string>>;
  sourceSnapshot?: Partial<Record<LangCode, string>>;  // source text at translation time; detects stale translations
}
```

```json
{
  "id": "cue1", "start": 0, "end": 2822400000, "speakerId": "alex",
  "text": {
    "en": "Hi! Today we're learning how Apache Kafka works.",
    "km": "សួស្តី! ថ្ងៃនេះយើងរៀនពីរបៀបដែល Apache Kafka ដំណើរការ។",
    "ko": "안녕하세요! 오늘은 Apache Kafka의 작동 방식을 배워요."
  }
}
```

The texts come from the fixture (`design/assets/mock-data/AudioText.json`, `DICT`).

### 7.19 Effect (Could)

```ts
interface Effect {
  id: ID;
  type: 'blur' | 'glow' | 'shadow';   // FX-01; more types arrive with later features
  enabled: boolean;
  params: Record<string, number | string | boolean>;   // validated per type
}
```

```json
{ "id": "fx1", "type": "shadow", "enabled": true, "params": { "offsetX": 4, "offsetY": 4, "blur": 8, "color": "#000000", "opacity": 0.4 } }
```

The example is illustrative.

### 7.20 Transition (Could)

```ts
interface Transition {
  type: 'dissolve' | 'wipe';      // FX-02; more types arrive with the feature
  duration: Ticks;
  params?: { direction?: 'left' | 'right' | 'up' | 'down' };
}
```

```json
{ "type": "dissolve", "duration": 11760000 }
```

The example is illustrative: 1/60 s × 1 = 11,760,000 ticks would be a single frame at 60 fps; a real dissolve is longer.

### 7.21 Export configuration

The configuration saved as a preset. The range and the output location are chosen per export and are **not** part of a preset.

```ts
interface ExportConfiguration {
  id: ID;
  name: string;
  platform?: string;              // label, for example "YouTube"
  container: 'mp4';               // MOV, WebM, GIF and others arrive with EXPORT-06 (Could)
  videoCodec: 'h264';
  width: number;                  // 16–7680 (DD-12)
  height: number;                 // 16–4320
  fps: 24 | 25 | 30 | 50 | 60;
  quality: 'draft' | 'standard' | 'high';
  rateControl: 'quality' | 'bitrate';
  bitrateMbps?: number;
  encoder: 'auto' | 'hardware' | 'software';   // auto: hardware with a software fallback (EXPORT-02)
  audio: { include: boolean; codec: 'aac'; bitrateKbps: number };
  reframe?: 'fit' | 'fill' | 'blur';           // Could
  subtitles?: { mode: 'off' | 'burn' | 'sidecar'; langs: LangCode[] };   // Could
}
```

```json
{
  "id": "ep-youtube-1080", "name": "YouTube 1080p", "platform": "YouTube", "container": "mp4", "videoCodec": "h264",
  "width": 1920, "height": 1080, "fps": 30, "quality": "high", "rateControl": "quality",
  "encoder": "auto", "audio": { "include": true, "codec": "aac", "bitrateKbps": 192 }
}
```

The name, size and frame rate come from the fixture (`design/assets/mock-data/Export.json`, `J0`); the audio bitrate is illustrative. Which software H.264 encoder can ship is under legal review (MR-12, PQ-16; [TECH_STACK.md](TECH_STACK.md) §7).

### 7.22 Background task

Tasks belong to the **main process**, not to the project (C-06). The renderer keeps a read-only mirror. Finished tasks are kept in a task history in app data.

```ts
interface BackgroundTask {
  id: ID;
  kind: 'export' | 'voice' | 'lipsync' | 'cutout' | 'aiPlan' | 'download' | 'import';
  name: string;
  projectId?: ID;
  resourceClass: 'gpu' | 'cpuHeavy' | 'light';  // DD-05
  status: 'queued' | 'running' | 'paused' | 'failed' | 'done' | 'cancelled';   // DD-04
  progress: number;               // 0–1, never decreasing while running
  stage?: string;
  etaMs?: number;
  pausable: boolean;
  createdAt: string; startedAt?: string; endedAt?: string;
  memory?: { ramMb?: number; vramMb?: number };   // admission check (TASK-02)
  error?: { code: string; message: string; retryable: boolean; fix?: { label: string; route: string } };
  logRef?: string;                // the job's log in app data
  resultRef?: { kind: 'asset' | 'take' | 'plan' | 'file'; id: string };
}
```

```json
{
  "id": "t1", "kind": "export", "name": "Export · YouTube 1080p", "projectId": "p-kafka",
  "resourceClass": "gpu", "status": "running", "progress": 0.42, "stage": "Encoding", "pausable": true,
  "createdAt": "2026-12-11T09:30:00Z", "startedAt": "2026-12-11T09:30:02Z"
}
```

The name and progress come from the fixture (`design/assets/mock-data/Main.json`, `TASKS0()`).

**Changes from MD §4.**
- `usesGpu` becomes `resourceClass` (DD-05).
- `error` becomes a typed object with a fix route.
- The `rig` and `asr` kinds are Deferred.
- `proxy` is Should (ANIM-07).

**As built (2026-12-18, DEV-111).** `BackgroundTask` has one added optional field, `restored?: true`: the task is from an earlier session and has no Retry. A restart records an unfinished task as `failed` with `E_INTERRUPTED` and `retryable: false`. Every failure carries a typed `fix` (`fixLinkSchema`: the route must parse with `parseRoute`; the owning screen is named when the job names none). `memory` is not set by any job yet: the memory check is made before an export starts (DEC-051).

### 7.23 AI generation record (Should)

Each piece of generated content has a provenance record in the project. That lets the interface mark AI output (`design/docs/MOCK_DATA_SPEC.md:7`) and keeps engine versions with the work (DEC-027, PROPOSED).

```ts
interface AIGenerationRecord {
  id: ID;
  kind: 'voice' | 'lipsync' | 'cutout' | 'aiPlan';
  engine: string;
  model: string;
  modelVersion: string;
  params: Record<string, string | number | boolean>;
  prompt?: string;                // aiPlan only; stays in the user's project, never in logs
  inputs: { kind: 'line' | 'asset' | 'take'; id: ID }[];
  outputs: { kind: 'asset' | 'take' | 'command'; id: ID; deleted?: boolean }[];
  taskId?: ID;
  createdAt: string;
}
```

```json
{
  "id": "ai1", "kind": "voice", "engine": "voxcpm2", "model": "voxcpm2", "modelVersion": "2.0",
  "params": { "speed": 1, "pitch": 0 }, "inputs": [ { "kind": "line", "id": "ln1" } ],
  "outputs": [ { "kind": "take", "id": "tk1" } ], "taskId": "t7", "createdAt": "2026-12-11T09:20:00Z"
}
```

Whether to keep prompts in the project is an owner question (§14).

### 7.24 Undo and redo history

The history lives **only in the renderer's memory**. It is never saved. Opening a project starts an empty history; restoring from recovery restores the document but not its history.

```ts
interface Command {
  id: ID;
  label: string;                  // shown in Edit › Undo <label> and in toasts
  patches: Patch[];               // Immer patches (TECH_STACK.md §4)
  inversePatches: Patch[];
  selectionBefore: SelectionRef;
  selectionAfter: SelectionRef;
  mergeKey?: string;              // repeated edits with the same key within 1.5 s merge (IS:510)
  at: number;                     // performance.now() when created
}
interface History {
  past: Command[];
  future: Command[];
  depth: number;                  // 100 by default; 50–500 in Settings (DD-13)
}
```

- One history per project covers every editor (TIME-05).
- A toast's Undo button is bound to its command's ID, not to "the last command" (SYS-04).
- Saving does not clear the history.

**As built (2026-12-17, DEV-058; DEC-049).** `HistoryEntry` in `app/src/renderer/state/projectStore.ts` has a numeric `id`; a merged entry keeps its first ID. `selectionBefore` is a snapshot of each screen's registered selection scope, taken when the command or gesture starts. `selectionAfter` is taken when Undo runs, not when the command finishes, because callers change the selection after a command; Redo restores it. The field `inversePatches` is named `inverse`. A toast's Undo reverts its entry only while that entry is the newest; there is no selective undo.

## 8. State ownership

Each fact has one owner. This table extends [ARCHITECTURE.md](ARCHITECTURE.md) §6.

| Kind of state | Owner | Saved where | In undo | Examples |
|---|---|---|---|---|
| **Persisted project** | Project store (ARC-04) | `project.json` | Yes | §7.1–7.21, §7.23 |
| **Project media** | Project folder | `assets/`, `audio/` | References only | Imported images, generated takes |
| **App settings** | Settings service (ARC-25), main | `settings.json` in app data | No | Folders, autosave interval, undo depth, shortcuts, default export preset |
| **App index** | App index (ARC-31), main | `recent.json`, `export-history.json` | No | Recent projects, export history ([DATABASE_SCHEMA.md](DATABASE_SCHEMA.md)) |
| **Per-screen view preferences** | Renderer | Local storage (`design/docs/PRODUCTION_HANDOFF_REQUIREMENTS.md:239`) | No | Panel sizes, workspace, last tab |
| **Transient interface state** | Renderer | Not saved | No | Selection, playhead, zoom, playing, drafts, track collapse, tree expansion |
| **Background jobs** | Task service (ARC-16), main | Task history in app data | No | §7.22 |
| **Environment** | Main | Model registry, hardware cache | No | Installed models, hardware profile |
| **Recovery** | Persistence (ARC-07), main | `recovery/` in app data | No | Autosave snapshots |
| **Derived** | Computed | Never | No | Below |

**Derived values (never saved):**
- scene start times;
- project duration;
- the aspect label;
- visual track rows;
- a dialogue line's status;
- character readiness;
- media availability;
- motion paths;
- where each asset is used;
- workflow-bar step completion (SYS-08);
- the waveform peaks and thumbnails in `cache/`.

The prototype changes track collapse and tree expansion inside the document, so undo restores them as a side effect (IS:510). In this schema they are transient interface state, which removes that quirk.

## 9. Validation

- **Where:** zod schemas in `src/shared` (ARC-03). The main process validates every document it reads or writes: on open, on save and on recovery. Development builds also validate after every command.
- **Rules:**
  - `format` matches, and `schemaVersion` is an integer no greater than the app's (§11).
  - The file is under a size cap; TE-10 sets the cap.
  - Objects are strict: unknown fields are rejected. The keys `__proto__`, `constructor` and `prototype` are refused everywhere.
  - IDs match §3.1; map keys equal their entity's `id`.
  - Every reference resolves. Every ID appears exactly once in its order list, and every layer is reachable from `order.visualRoot` exactly once.
  - The layer tree and every part hierarchy are free of cycles. The camera is first in `order.visualRoot`.
  - Ticks are integers ≥ 0; durations are > 0; cue `end` > `start`; keys are sorted, with unique times.
  - Clips on one layer do not overlap; audio clips on one track do not overlap.
  - Values are within the §5 ranges, and the canvas within DD-12.
  - Strings have length limits, and colours match `#RRGGBB`.
- **Note (2026-12-13, M6 as built).** Schema version 1 is stricter after the M6 security review ([M6 report](../M6_CHARACTERS_REPORT.md) §5), with no version change:
  - an ID may not name an `Object.prototype` member such as `toString` (`isId` in `app/src/shared/schema/project.ts`), and key paths name only a rig's own parts and swap sets;
  - every number is within ±1e9;
  - a rig has at most 64 parts and 64 swap sets, and a swap set at most 64 images [A].
- **On failure at open:** the app shows the first problems in plain words and offers `project.json.bak` (§10). It never opens a partly valid document silently.
- **On failure at save:** the document is not written. The failure is logged as a defect, and the in-memory document is kept, so the user can Save As elsewhere.

## 10. Project folder layout

```text
<Project name>.msproj/            a folder
  project.json                    the document
  project.json.bak                the previous good save
  project.v<N>.json               a backup made before migrating from version N (§11)
  .msproj-lock                    process ID, random session ID and time; no user or host names
  assets/
    images/<assetId>.<ext>
    audio/<assetId>.<ext>
  audio/
    voice/<lineId>/<takeId>.wav   generated takes
  cache/                          thumbnails, waveform peaks, proxies; safe to delete, rebuilt on demand
```

```text
App data (per user)
  settings.json
  recent.json, export-history.json
  tasks-history.json
  recovery/<projectId>/snapshot.json, meta.json
  models/registry.json
  logs/
```

- **Stored file names** use the asset ID plus the original extension. That avoids name clashes and Windows reserved names such as `CON` or `NUL`; the original name is kept in `Asset.name`.
- **Saving** is atomic: write a temporary file, flush it, move the current file to `.bak`, then rename the new file into place. *Revised in Phase 8 (§15): copy, not move, the current file to `.bak`, so `project.json` is never absent; the revised sequence must pass the TE-10 kill test before DEV-044.* New media is written before the document that references it ([DATABASE_SCHEMA.md](DATABASE_SCHEMA.md) §4).
- **Recovery snapshots** live in app data, not in the project. Recovery then still works when the project's disk is full or read-only. The owner decided this on 2026-12-12 (DEV-035).
- **Exports** go to the folder the user chooses, not into the project.
- The `.msproj` folder suffix was decided by the owner on 2026-12-12 (DEV-035).

## 11. Versioning, migration and backward compatibility

| Rule | Detail |
|---|---|
| Version number | `schemaVersion` is an integer, starting at 1. Every schema change increases it, even an added optional field: strict validation would reject the field in an older app anyway |
| Migrations | Pure functions from version N to N+1, in `src/shared`, run in order by the main process **before** validation |
| Backup first | Before migrating, the main process copies `project.json` to `project.v<N>.json` in the project folder |
| After migrating | The document opens marked unsaved. The file on disk changes only when the user saves |
| Newer files | A file with a higher `schemaVersion` than the app supports is refused with a clear message ("made with a newer version"), and it is never saved over |
| No downgrade | The app never writes an older format |
| Tests | Each migration has a fixture test: an old file goes in, and the expected new file comes out |
| `appVersion` | Records the version that last saved, for support |
| Prototype data | The design fixture is not a user format. A one-off seed loader (ARC-33) converts it to version 1 (§13); it is not shipped as a migration |

## 12. Missing media and portability

**Missing media**
- Each asset saves its path, size and SHA-256 hash.
- When a project opens, the main process checks every referenced file. The result is transient.
- A missing image draws as a labelled placeholder. A missing audio clip plays silence and shows a badge.
- Export is blocked until each missing item is relinked or removed, and the pre-export check lists them (EXPORT-05).
- **Relink:** the user picks a file. The app checks its size and hash and warns if they differ. It then offers to relink other missing files found in the same folder by name, size and hash. As built (DEV-066): one folder level, the same file name, size and SHA-256, a regular file (not a link); the user confirms the named files in the app, and only then does main grant each one (SR-49).
- References are never dropped silently.

**Portability**
- With copied media (the default, DD-06), the project folder is self-contained: it can be zipped, moved or copied to another machine.
- Linked media keeps an absolute path. That path is the one place a project file can contain a user's folder names, so linking is opt-in. On another machine linked media shows as missing until relinked.
- A command that copies linked media into the project would make such projects portable, but it is not in the MVP scope (§14).
- Fonts are the three bundled families (SYS-06). Projects do not embed fonts in version 1.
- Generated takes are saved as WAV files, so playing a project does not need the voice model installed.
- The cache is never required. A project copied without `cache/` rebuilds it.

**Backward compatibility** is covered by §11: older projects migrate forward with a backup, and newer ones are refused.

## 13. Mapping from the prototype fixture

The seed loader (ARC-33) converts the design fixture into a version 1 project. It is used for development, tests and the demo; it does not change `design/`.

| Prototype | Version 1 | Note |
|---|---|---|
| Times in seconds | Ticks | × 705,600,000 |
| `x`, `y` in stage % | Pixels | × width / 100, × height / 100 |
| `sc`, `o`, `zoom` in % | Factor, 0–1, factor | ÷ 100 |
| `r` | `rotation` | Unchanged |
| Camera `px`, `py` (−30 to 30) | Camera `x`, `y` | Mapping undefined (§14) |
| `e: 'Ease-in-out'` and the others | `ease: 'inOut'`; custom curves as `bezier` | |
| Separate layer and track order; clips on other layers' tracks | One layer tree; clips on their own layer | Cross-track clips need a decision (C-03, DQ-16) |
| IDs shared across entity types | Kept, unique per collection | C-11 |
| Character `type: 'Rigged'` | `kind: 'cutout'` | DD-01; part images are supplied by the user (PQ-07) |
| Scene status `st` (four numbers) | Not converted | Undefined (§14) |

## 14. Open questions

| Question | Options | Decided by |
|---|---|---|
| Time base (C-01) | Ticks (proposed) or integer frames | Owner, after TE-01 (DEC-013) |
| Document structure (C-02) | Keyed maps (proposed) or the §4 arrays | Owner, after TE-02 (DEC-014) |
| Track placement and lock (C-03) | See DQ-16 | Owner (design decision) |
| Subtitle model (C-09) | One cue with text per language (proposed) or separate lists | Owner, when SUB-01 is scheduled |
| Camera pan units | Map the prototype's −30 to 30 to pixels, or redefine pan in pixels | Design decision (`design/docs/`) |
| Scene status | Define `SceneStatus`, or drop it from the MVP | Design decision; Storyboard is Could |
| Recovery location | **Decided: app data** (owner, 2026-12-12, DEV-035) | Owner, with DEC-017 |
| Prompts in AI records | Keep (proposed, user's own project) or keep only a hash | Owner, with DEC-027 |
| Copy linked media into the project | Add a command, or keep relinking only | Owner; not in the MVP |
| Folder suffix | **Decided: `.msproj`** (owner, 2026-12-12, DEV-035) | Owner |

## 15. Phase 8 revision (2026-12-12)

The proof of concept found two gaps (PF-11, PF-12 in [POC_LIMITATIONS.md](../05-development/poc/POC_LIMITATIONS.md) §2). This section records how schema version 1 closes them. Status stays PROPOSED (owner decision 10 in [MVP_SCOPE.md](../01-product/MVP_SCOPE.md) §1).

| Finding | What the evidence showed | Resolution in version 1 |
|---|---|---|
| PF-11 | The TE-10 file had no camera, pivot, parent or swap fields, so Stage G kept them in a side file | This document already defines them: the camera layer (§7.14), parts with `parentId`, `pivot` and `rest` (§7.6) and swap keys (§7.11). The real gap was **part animation**: `PropPath` now includes `part.<partId>.<prop>` (§7.8), which answers [CHARACTER_ENGINE.md](../04-engines/CHARACTER_ENGINE.md) Q-01 for keys. **Rule:** production implements this schema as one document; there are no side files |
| PF-12 | The TE-04 planner used another project shape, joined by an adapter | The AI Director is Deferred (MVP_SCOPE decision 7). When it returns, its context is a **read-only projection** computed from this document, with times converted to frames at that boundary (TE-04 finding 2). No second stored shape |
| PF-01 | IDs reached file paths without a pattern check | §3.1 already requires `^[A-Za-z0-9_-]{1,64}$`. Added: a copied asset's `path` must start with `assets/`, use forward slashes and have no `.`, `..` or empty segments. Code that turns a path into a file still checks containment on the **real** path (PF-02; [SECURITY.md](../06-quality/SECURITY.md) §17) |
| TE-10 finding | `project.json` is briefly absent between the two renames of a save (§10) | The save keeps `project.json` present at all times: write `project.json.tmp`, flush, copy the old file to `.bak`, then one rename over `project.json`. Open still falls back to `.bak` ([DEC-017](../08-decisions/DECISION_LOG.md#dec-017--atomic-saves-autosave-snapshots-and-recovery) Phase 8 note) |

**MVP subset of version 1.** With the gate outcomes of 2026-12-12 (MVP_SCOPE §5.1), these collections stay in the file but must be **empty** in the MVP: `voices`, `lines`, `takes`, `lexicon`, `cues`, `notes`, `presets` and `aiRecords`. An audio clip's source is an asset only, and an asset's origin is `import` only. ~~A feature that passes its gate later fills its collection without a schema version change, because the shape already exists.~~ *Corrected below (2026-12-22).* Lip-sync data on a take (`Take.lipSync`, CHARACTER_ENGINE Q-01) is not added until LIP-01 passes its gate.

**Correction (2026-12-22, DEV-196, PROPOSED).** The struck sentence contradicts §11 and [BACKUP_ROLLBACK_COMPATIBILITY](../09-maintenance/BACKUP_ROLLBACK_COMPATIBILITY.md) §6 rule 1. The rule is §11: **any change to what a file may hold raises `schemaVersion`** and comes with a migration, a backup and a fixture test. Filling a collection that version 1 requires to be empty is such a change: `lexicon`, `cues`, `notes`, `presets` and `aiRecords` are `z.never` in `app/src/shared/schema/project.ts`, so this build refuses a file that has any of them. One change was made without a bump: DEV-141 filled `voices`, `lines` and `takes` (note below). That is what was built, not a precedent for the next collection.

**DEV-141 note (2026-12-12, DEC-039, PROPOSED).** On branch `feat/req-09-khmer-tts`, `voices`, `lines` and `takes` are filled for the Khmer voiceover deviation. `VoiceProfile` carries VoxCPM2 `params` (style, cfg, steps, seed, pause) and an optional `anchorTakeId` instead of `defaults`. `DialogueLine` adds `voiceId` and `index`. `Take` stores `params`, `chunks` and `device`. Take WAVs are audio assets under `assets/audio/`, with `origin: { kind: 'generated', engine }`. The schema version is unchanged (the shapes already existed). Source: `app/src/shared/schema/project.ts`.

**Contract.** `experiments/contracts/` implements this subset in zod with the §9 rules and refuses 41 single-rule mutations of a valid cut-out fixture ([README](../../experiments/contracts/README.md)). It is a check of this document, not production code.

**Still open** (from §14): track placement and lock (C-03, DQ-16), camera pan units. Recovery location (app data) and folder suffix (`.msproj`) were decided by the owner on 2026-12-12 (DEV-035). Time base (C-01) and keyed maps (C-02) keep their proposals; see the Phase 8 notes on DEC-013 and DEC-014. The folder suffix and the recovery location are needed before project creation (DEV-044) and are in DEV-035.

**Seed fixture.** The design fixture has voices and dialogue lines (`design/docs/MOCK_DATA_SPEC.md:140`). The seed loader (ARC-33) converts it to the **MVP subset**: those collections are left empty and the lines are dropped, so DEV-041's "validate the seed fixture" means the converted seed. A development-only flag to keep them is not proposed.

## 16. Template folder (PROJ-06 to PROJ-08, DEV-230)

A template is a small project document with a description, in a folder of its own ([DEC-058](../08-decisions/DECISION_LOG.md), PROPOSED). The document is this schema, unchanged: the same rules (§9), evaluator and renderer serve it. A project made from a template keeps no link to it.

```text
Name.mstemplate/        a shared copy; in the library folder: templates/<id>/v1/ (DEV-231)
  template.json         format "motionstudio.template", version 1
  thumb.png             the card picture; may be missing
  media/                001.png, 002.wav, …
```

| In `template.json` | Holds |
|---|---|
| `format`, `version`, `appVersion` | The template format's own version, separate from `schemaVersion` |
| `id`, `templateVersion`, `createdAt` | The ID also names the library folder, so it is lower case and no Windows device name. A saved version never changes; a change is a new version |
| `kind` | `project`, or `scene` with exactly one scene |
| `name`, `description?`, `category`, `note?` | The category is one of ten short names, such as `educational`; the labels on screen are the design's, and can change without touching a file. The note is source and rights, in the user's words |
| `content` | A valid project document that is also small enough to save as a project (§9) |
| `slots` | The answers to ask for, at most 100: an ID, a label, and the text layers the answer fills (`layerIds`), such as a title shown in two scenes. Those layers all have the same words, which are the starting text. A layer is in one answer only |
| `media` | Each asset's file in `media/`. Its size, checksum, type and pixel size are in the content's asset, and only there |

**Refused, in every use:**
- voices, script lines, takes, a voiceover track, or a sound the app generated;
- a hidden layer;
- the source project's ID, name, description or dates, a scene description, a play range or an export preset. The content has the fixed ID `template`, the name `Template`, and `createdAt` as every date;
- an answer for a layer that is not a text, for a layer another answer has, or for texts with different words;
- a linked file, a placeholder, an asset or character that nothing uses, a listed file that nothing uses, a used file that is not there, or two assets that a disk would put in one file.

An image the app made has the origin `generated`; the save turns it into `import` (DEV-231).

**Saving, as built (DEV-231).** `cutForTemplate` and `templateContent` are pure functions; they read the project and never change it.
- **A scene** starts and ends on whole video frames. Clips are trimmed and moved to the start. A movement that crosses an edge gets a key at the edge. A curve cannot be shortened, so the part of it inside the scene gets a straight key on every frame, which keeps each frame's picture. A property that does not move in the scene becomes a plain value.
- **Left out:** layers that are hidden or never seen in what is saved, voices, script lines, takes, generated recordings, export presets and the play range. Music and effects are copied only when the user ticks them.
- **Main completes the template** from its own record of the project's files: new ID, dates, file names and checksums. It copies each file, checks that it is still the one the project knows, and writes `template.json` last, without indentation. If any step fails, the new folder is removed.

**In the library (DEV-231),** `<library folder>/templates/<id>/v1/` is read again each time the gallery opens. The folder's name and version must be the template's own. A folder that was copied or renamed is shown as damaged, so that Delete never takes the wrong one. A folder with no `v1`, `v2` and so on is not a template and is passed over, and so is a link. A `v1` that is a link, or holds one, is damaged.

**One checker for every use.** `parseTemplate` checks the text of `template.json`, and `openTemplate` the folder. Saving, listing, importing and starting a project all go through them, each time, because anyone or any sync tool may change files in the folder. Only an image's or a sound's own content waits until that file is read. A sound's length is not checked here, because that takes ffprobe; the tasks that copy the sound do it (DEV-232, DEV-234).

**Filling in.** `projectFromTemplate` is a pure function: the same template, words, ID and time give the same project. It copies everything, gives the project its own ID and name, and sets the dates. An answer goes into every layer it names. Each layer keeps its own look; its font changes only when it has no letters for the words. An empty text, one over 5,000 characters, or one the template does not ask for is refused.

**Limits [A]:** 10 MiB for `template.json`; 1,000 files, 256 MiB each and 512 MiB in all; 1,073,741,824 pixels in all; 5,000 of any one thing, such as layers; 350,000 values in the file; a card picture of at most 4 MiB and 1,024 px a side. The values are counted before the file is parsed. Without that limit a hostile 10 MB file kept the checker busy for more than 25 seconds; with it, the worst of ten hostile files took 1.1 seconds (measured on the Windows development PC, 2026-12-25). A project at its own size limit, full of keys, has up to 297,000 values.

**Versions.**
- **Any change to the template format raises `version`,** even an added optional field or a new category. Any change to the content raises `schemaVersion` (§11). An app that finds a higher number says "made by a newer version"; without the rule it would say "damaged".
- **When `schemaVersion` 2 comes,** its migration also runs on a template's content.
- **Each released version keeps a frozen example that must always open.** Version 1 is `app/test/fixtures/template-v1.json`; it is never edited after its first commit.

Code: `app/src/shared/schema/template.ts` (format and checks), `app/src/shared/commands/template.ts` (filling in), `app/src/shared/commands/templateContent.ts` (what is saved), `app/src/main/project/templateFolder.ts` (folder reader), `app/src/main/project/templateLibrary.ts` (list, save and delete). `package.ts` and `packageFolder.ts`, beside them, hold what templates share with character packages ([CHARACTER_ENGINE.md](../04-engines/CHARACTER_ENGINE.md) §8.1).

---

## Change history

| Date | Change |
|---|---|
| 2026-12-11 | Placeholder created in Phase 5 (owner-approved) |
| 2026-12-11 | Written in Phase 5, Stage E: 24 entities, time base, coordinates, state ownership, validation, folder layout, versioning, missing media |
| 2026-12-11 | Stage E: the lip-sync link now points to CHARACTER_ENGINE (no LIP_SYNC_ENGINE document is planned) |
| 2026-12-11 | Stage J: the decision-log line citation in §2 updated to `:151` (the log grew above it) |
| 2026-12-12 | Phase 8: §15 added (PF-11, PF-12, PF-01, save sequence, MVP subset); `PropPath` gains part paths; evidence line names the contract |
| 2026-12-12 | Phase 8 architect review: part scale multiplies; §10 save line points to the revision; seed fixture converted to the MVP subset; open items before DEV-044 |
| 2026-12-12 | Recovery location and folder suffix decided by the owner (DEV-035) |
| 2026-12-13 | M6: §9 note on the stricter v1 rules (prototype-named IDs, number bounds, rig limits) |
| 2026-12-15 | M8 (DEV-082): §7.12 note, presets are not saved in the MVP |
| 2026-12-17 | DEV-058: §7.24 as-built note (history IDs, selection snapshots; DEC-049) |
| 2026-12-18 | MG-2, DEV-111: §7.22 as-built note (`restored`, interrupted tasks, typed fix links) |
| 2026-12-12 | DEV-141 note: voices, lines and takes filled for the Khmer voiceover deviation (DEC-039) |
| 2026-12-19 | DEV-066: §12 Relink offer as built (KI-32) |
| 2026-12-22 | DEV-196: §15 corrected: filling a collection that version 1 keeps empty raises `schemaVersion` (§11); DEV-141 recorded as the one change made without a bump |
| 2026-12-25 | §16 added: the template folder, its checks and limits (DEV-230). The project schema is unchanged |
| 2026-12-25 | §16: one answer may fill several texts that have the same words (owner, DEV-230) |
| 2026-12-25 | §16: saving and the library folder as built (DEV-231). The format is unchanged |
