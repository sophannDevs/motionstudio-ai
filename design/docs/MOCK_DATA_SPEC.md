# Mock data specification

The prototype runs entirely on hard-coded demo data. This document defines that data (the **canonical demo**), shows where each part lives in the source, lists where copies have drifted, and proposes the typed model and seed files a production build should use.

- **Machine-readable copies:** `assets/mock-data/<Artboard>.json` (every top-level data constant, extracted by `tools/extract/extract.js`) and `assets/mock-data/INVENTORY.md` (every constant with its shape and first item).
- **Source of truth for values:** "Canonical demo data" in `docs/reference/FIX_BRIEF_AND_CANONICAL_DATA.md`, as summarised below.
- **Rules for mock data** (keep them in production fixtures): realistic but clearly demo; hardware and model numbers labelled *illustrative*; anything produced by AI marked *simulated*; no real personal data; Khmer and Korean samples included so text handling is exercised.

## 1. Canonical demo project

| Field | Value |
|---|---|
| Name | How Apache Kafka Works |
| Format | 16:9 · 1920×1080 · 30 fps · 01:00 (60 s, 1800 frames) · audio 48 kHz |
| Location | `D:\MotionStudio\Projects\How Apache Kafka Works` |
| Save state shown | "Saved locally" (simulated, see H09) |
| Scenes | 5 · Dialogue lines 11 · Subtitle cues 11 (EN), 11 (KM), 8 of 11 (KO) |
| Layers / tracks / clips (editor) | 13 layers (`L0()`), 13 tracks (`T0()`), 59 clips (`CL0()`) in `Main.dc.html` |

### Scenes
| # | Title | Start–end (s) | Duration |
|---|---|---|---|
| 1 | Introduction | 0–12 | 12 s |
| 2 | The problem | 12–24 | 12 s |
| 3 | Kafka architecture | 24–36 | 12 s |
| 4 | Message flow | 36–50 | 14 s |
| 5 | Summary | 50–60 | 10 s |

Sources: `SCENES` (Main, Preview, Export: `[start, end, title]`), `S0` (Storyboard: full scene records), `SC0` (AIStudio: generated-scene records). Same values in all copies.

### Dialogue and subtitle cues (`SUBS`: `[start, end, speaker, text]`)
| # | Time (s) | Speaker | Text |
|---|---|---|---|
| 1 | 0–4 | Alex | Hi! Today we're learning how Apache Kafka works. |
| 2 | 4–8 | Mia | What exactly is Apache Kafka? |
| 3 | 8–12 | Alex | It's a distributed event streaming platform. |
| 4 | 12–18 | Alex | Imagine dozens of apps sending data at once. |
| 5 | 18–24 | Mia | That sounds like a lot of traffic to manage. |
| 6 | 24–30 | Alex | Producers write events into topics. |
| 7 | 30–36 | Alex | Brokers store them in ordered partitions. |
| 8 | 36–43 | Alex | Consumers read messages at their own pace. |
| 9 | 43–50 | Mia | So nothing is lost if a consumer is slow? |
| 10 | 50–55 | Alex | Exactly — Kafka keeps a durable log. |
| 11 | 55–60 | Mia | Producers, topics, consumers. Got it! |

Translations: `KM` (11 Khmer lines) and `KO` (11 Korean lines, 3 marked untranslated in the subtitle model) in `AudioText.dc.html`; e.g. cue 1 KM "សួស្តី! ថ្ងៃនេះយើងរៀនពីរបៀបដែល Apache Kafka ដំណើរការ។", KO "안녕하세요! 오늘은 Apache Kafka의 작동 방식을 배워요.". Voice lines: `LINES0` in `Voice.dc.html` (`[speaker, text, take, …, emotion, status]`).

### Cast
| Character | Type | Rig / assets | Voice profile | Colours (skin / shirt) | Status |
|---|---|---|---|---|---|
| Alex | Rigged | 15 bones, IK arms & legs | Alex · warm EN | #E6B48F / #4F7BD8 | Ready |
| Mia | Sprite | 6 poses, 7 mouth shapes | Mia · bright EN | #F0C3A0 / #2FB5A6 | Ready |
| Teacher Kim | Static | 1 image, not rigged; cutout queued | Jiwoo · Korean | — | 1 step left |
| Robo Guide | Rigged | auto-rig **failed**: "No full body found · confidence 0.21" | Narrator · calm EN | — | Needs review |
| Sophea (សុភា) | Rigged | 15 bones | Sophea · Khmer | — | Ready |
| Narrator | voice only | — | Narrator · calm EN | — | — |

Shared sets: **expressions** Neutral, Happy, Sad, Surprised, Angry, Thinking, Serious, Wink; **mouth shapes** Closed/Rest, A/I, E, O, U, M/B/P, F/V. Sources: `CAST0` (Characters, full records incl. rig joints `J0`, bones `BN`, parents `PAR`, parts `PARTS`, animations `ANIMS`), `CAST` (Voice, Storyboard, AIStudio: display subsets), `EXPR`, `MOUTHS`/`MOUTH`/`SH`.

### Voice profiles (`PROF0`, Voice)
Alex · warm EN, Mia · bright EN, Narrator · calm EN, Sophea · Khmer, Jiwoo · Korean (all VoxCPM2, local) · Piper · fast EN (Piper, local, no emotion/pitch control) · Studio Pro (cloud, paid, not configured). Cloned voices are named "Cloned · <name>" and exist only after the consent flow. Lexicon seed: Kafka, Mia, Sophea.

### Library (`Library.dc.html`)
26 assets (`ASSET0`) in 14 categories (`ACATS`) and 4 folders (`FOLDERS`: Kafka project, Brand kit, Downloads, …); 18 motion presets (`MOT`, 19 categories); 21 effects and transitions (`EFX`: 13 effects, 8 transitions); 11 templates (`TPL0`): Explainer · 3 key ideas, Folk tale · ៣ ឈុត, Screen + presenter, Channel intro sting, Feature walkthrough, Shorts hook, Feed post · carousel, Offer announcement, Two-character talk, Stats in motion, Vocabulary lesson. Home's `TPL` holds the same 11 (Home's copy says "10 templates": H06).

### Home projects (`P0`)
How Apache Kafka Works (16:9, 01:00, demo) · Introduction to Artificial Intelligence (16:9, 04:12) · Office Conversation (9:16, 00:45) · រឿងនិទានខ្មែរ · Khmer Animated Story (16:9, 06:30) · Product Introduction Video (1:1, 01:30) · 한국어 수업 · Korean Language Lesson (16:9, 08:05) · Example · Two-character explainer (16:9, 00:30, bundled example) · Example · Shorts hook (9:16) (9:16, 00:15, bundled example). Non-demo cards are labelled "Opens demo data".

## 2. Environment data (illustrative)

| Item | Value |
|---|---|
| Hardware | Ryzen 7 7840HS · RTX 4060 Laptop, 8 GB VRAM · 32 GB RAM · 512 GB SSD, 364 GB free · acceleration CUDA · DirectML · CPU |
| Paths | Projects `D:\MotionStudio\Projects` · Models `D:\MotionStudio\Models` · Exports `D:\MotionStudio\Exports` · Cache `D:\MotionStudio\Cache` |
| Processing modes | Local only (default) · Hybrid · Cloud only; paid cloud requests always confirm (no threshold) |
| App version | MotionStudio AI 0.9.0 · prototype |
| Summary line | "7 of 12 local models installed · 1 update"; installed models use 7.6 GB |

### Model catalogue (`M0`, Models; 12 local + 2 cloud)
| id | Model | Category | Size | Status |
|---|---|---|---|---|
| qwen7 | Qwen2.5 7B Instruct (via Ollama) | language | 4.7 GB | installed |
| qwen14 | Qwen2.5 14B Instruct | language | 9.0 GB | not installed |
| vox | VoxCPM2 | voice | 2.1 GB | installed |
| piper | Piper TTS | voice | 63 MB | installed |
| u2 | U²-Net (rembg) | background removal | 176 MB | installed |
| biref | BiRefNet | background removal | 885 MB | download failed (checksum) |
| sam2 | SAM 2 (base+) | segmentation | 324 MB | not installed |
| mp | MediaPipe Pose | pose | 30 MB | installed, update to 0.10.14 |
| whisper | Whisper small | speech recognition | 466 MB | installed |
| rhubarb | Rhubarb Lip Sync | lip sync | 18 MB | installed |
| sdxl | SDXL base 1.0 | image generation | 6.9 GB | not installed |
| i2v | Image-to-video (optional) | video generation | 9.8 GB | not installed; needs 16 GB VRAM (incompatible) |
| cllm | Cloud language model | language | — | cloud, not configured |
| cvid | Cloud video generation | video | — | cloud, not configured |

Welcome's recommended list (`MODELS`, 8 entries) is a subset with its own tuple format.

### Background tasks (GPU limit 2)
| Task | Engine | Status | Progress |
|---|---|---|---|
| Export · YouTube 1080p | H.264 NVENC (GPU) | running | 42 % |
| Voiceover · Mia line 09 | VoxCPM2 (GPU) | running | 64 % |
| Background removal · Teacher Kim | U²-Net | queued (waiting for a GPU slot) | — |
| Export · TikTok 9:16 | — | queued | — |
| Auto-rig · Robo Guide | MediaPipe Pose | failed: "No full body found · confidence 0.21" → fix in Characters | see drift |
| Export · Office loop GIF | — | failed: "Palette generation ran out of memory at frame 114" | see drift |
| Proxy render · Scene 04 | — | done | 100 % |
| Subtitles · Whisper small (11 cues) | Whisper | done | 100 % |

Sources: `TASKS0()` (Main), `T0` (Models), `J0` (Export: export jobs only, plus three completed exports: YouTube 1080p, Facebook 1080p, Custom 1080×1080).

## 3. Known drift between copies

| Data | Copies | Difference | Ref |
|---|---|---|---|
| Background tasks | Main `TASKS0()` / Models `T0` / Export `J0` | Progress units 0–100 vs 0–1; statuses `queue/fail` vs `queued/failed`; failed tasks at 0 % (Main) vs 40 % / 76 % (Models, Export) | X07, H10 |
| Character skin colours | Preview vs all others | Alex #F2C9A5 / Mia #C98E6B in Preview vs #E6B48F / #F0C3A0 | H01 |
| Speaker accent colours | AudioText `WHO_C`, Voice `CAST`, AIStudio `CAST` | Mia, Teacher Kim and Sophea differ | H14 |
| Template count | Home copy vs `TPL`/`TPL0` | "10 templates" vs 11 | H06 |
| Background list | AIStudio `BGS` vs scenes | "Office · board wall" used by scenes 3–4 is not offered by the picker | H08 |
| Workspaces | Settings default-workspace options vs Main `WS` | Settings lists "Subtitles", the editor has no such workspace | H03 |
| Shortcuts | Settings `KS` (43) vs Main `SK` (50) / `KMAP` (61) | Main binds keys Settings does not list | H02 |
| Preview quality | Preview vs Main `QFPS` | Full/Half/Proxy vs Full/Half/Quarter/Proxy | H19 |

## 4. Proposed production data model (TypeScript)

One normalised store (REQ-01), serialised to `project.json` (REQ-10). IDs are stable strings; times are seconds (number) and converted to frames with the project fps at the edges.

```ts
type ID = string;
type Seconds = number;

interface Project {
  id: ID; name: string; description?: string; schemaVersion: number;
  format: { width: number; height: number; fps: 24 | 25 | 30 | 50 | 60; aspect: '16:9' | '9:16' | '1:1' | '4:5' | '4:3' | '21:9' | 'custom'; sampleRate: 44100 | 48000; background: string };
  duration: Seconds; range?: { in: Seconds; out: Seconds };           // REQ-02
  scenes: Scene[]; cast: Character[]; assets: Asset[];
  layers: Layer[]; tracks: Track[]; clips: Clip[];                       // REQ-03: layer order = visual track order
  voices: VoiceProfile[]; lines: DialogueLine[]; subtitles: Record<LangCode, Cue[]>;
  lexicon: LexiconEntry[]; notes: ReviewNote[]; exportPresets: ExportPreset[];
}
interface Scene { id: ID; index: number; title: string; start: Seconds; duration: Seconds; prompt: string; description: string;
  backgroundId?: ID; castIds: ID[]; objectIds: ID[]; camera: string; transitionIn: string; status: SceneStatus }
interface Character { id: ID; name: string; kind: 'static' | 'sprite' | 'rigged'; description: string; voiceId?: ID;
  colors?: { skin: string; shirt: string; pants?: string; hair?: string };
  cutout?: { maskAssetId: ID; quality: number; state: 'none' | 'queued' | 'done' | 'failed' };
  rig?: { bones: Bone[]; ik: { arms: boolean; legs: boolean }; state: 'none' | 'auto' | 'manual' | 'failed'; error?: string };
  expressions: Partial<Record<Expression, ID>>; mouths: Partial<Record<MouthShape, ID>>; poses: ID[]; animations: ID[] }
type Expression = 'neutral' | 'happy' | 'sad' | 'surprised' | 'angry' | 'thinking' | 'serious' | 'wink';
type MouthShape = 'rest' | 'AI' | 'E' | 'O' | 'U' | 'MBP' | 'FV';
interface Layer { id: ID; name: string; kind: 'background' | 'character' | 'object' | 'text' | 'subtitle' | 'effect' | 'camera' | 'group';
  parentId?: ID; visible: boolean; locked: boolean; props: Record<PropName, number | string>; keyframes: Keyframe[] }
interface Keyframe { prop: PropName; t: Seconds; value: number | string; ease: 'linear' | 'in' | 'out' | 'inOut' | 'hold' | { bezier: [number, number, number, number] } }
interface Track { id: ID; name: string; kind: 'visual' | 'voiceover' | 'music' | 'sfx'; layerId?: ID; muted: boolean; solo: boolean; locked: boolean; collapsed: boolean }
interface Clip { id: ID; trackId: ID; start: Seconds; duration: Seconds; sourceId?: ID; trimIn?: Seconds; fadeIn?: Seconds; fadeOut?: Seconds; speed?: number; gainDb?: number }
interface VoiceProfile { id: ID; name: string; engine: 'voxcpm2' | 'piper' | 'cloud'; languages: LangCode[]; description: string;
  cloned?: { consent: ConsentRecord; revokedAt?: string } }
interface DialogueLine { id: ID; sceneId: ID; speakerId: ID; text: string; emotion: string; start: Seconds; takes: Take[]; approvedTakeId?: ID }
interface Cue { id: ID; start: Seconds; end: Seconds; speakerId?: ID; text: string }
interface ReviewNote { id: ID; t: Seconds; text: string; resolved: boolean; author?: string }
interface Task { id: ID; name: string; kind: 'render' | 'voice' | 'cutout' | 'rig' | 'asr' | 'download' | 'proxy';
  engine: string; usesGpu: boolean; status: 'queued' | 'running' | 'paused' | 'failed' | 'done' | 'cancelled';
  progress: number /* 0–1 */; error?: string; fix?: { label: string; route: string }; projectId?: ID }
interface ModelEntry { id: ID; name: string; category: string; provider: 'local' | 'cloud'; version: string; sizeBytes: number;
  requirements: { ramGb: number; vramGb?: number }; license: string; status: 'available' | 'downloading' | 'installed' | 'update' | 'error' | 'incompatible' }
```

### Seeding
- Ship the canonical demo as a **fixture project** (`fixtures/how-apache-kafka-works.msproj/`) generated from `assets/mock-data/*.json`, and load it through the same open-project path as user projects.
- Keep environment data (hardware, models, tasks) behind service interfaces with a **demo implementation** for UI development and tests; the demo implementation must label values as illustrative in the UI, exactly as the prototype does.
- Tests should cover the Khmer and Korean strings (grapheme segmentation, duration estimates, font fallbacks).
