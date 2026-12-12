# Product vision

What MotionStudio AI is for, who it serves, what makes it different, and where its boundaries lie. This is the top of the product documents: the PRD, feature inventory, user stories, user flows and MVP scope all derive from it.

- **Status:** DRAFT · **Responsible role:** Product Manager · **Approver:** project owner · **Date:** 2026-12-11
- **Scope:** the product as a whole. The first release is defined in [MVP_SCOPE.md](MVP_SCOPE.md).
- **Related:**
  - [PRD.md](PRD.md) · [FEATURES.md](FEATURES.md) · [MVP_SCOPE.md](MVP_SCOPE.md)
  - Design sources: [design/docs/DESIGN_OVERVIEW.md](../../design/docs/DESIGN_OVERVIEW.md) and [design/docs/PRODUCTION_HANDOFF_REQUIREMENTS.md](../../design/docs/PRODUCTION_HANDOFF_REQUIREMENTS.md)

## 1. Purpose

MotionStudio AI is a local-first desktop studio for making 2D animated videos with AI assistance: explainers, lessons, stories and social clips (`design/docs/DESIGN_OVERVIEW.md:5`).

1. The user imports backgrounds, characters, objects and audio, then writes a script or a prompt.
2. AI drafts an **editable project**: scenes, character motion, dialogue, voiceovers, camera moves, subtitles and timeline keyframes.
3. The user refines everything in a layer-and-keyframe editor, previews it, and exports it for YouTube, Shorts, TikTok, Reels and other platforms.

The product's core promise is that **AI output is a starting point the user owns**: structured, editable, reviewable and reversible. It is not a flattened video.

## 2. Problems being solved

| Problem | How MotionStudio AI addresses it | Source |
|---|---|---|
| Animated explainers take specialist skills and several tools: illustration, animation, voice recording, editing | One desktop studio covers import, characters, animation, voice, subtitles, timeline and export | `DESIGN_OVERVIEW.md:31-43` |
| Generative video tools tend to output a finished clip that cannot be edited part by part | AI output is applied as ordinary layers, clips and keyframes, in one undoable step | `DESIGN_OVERVIEW.md:22` |
| Cloud AI services cost money per use and send content to third parties | Local processing by default; cloud is optional and every paid request is confirmed | `DESIGN_OVERVIEW.md:24`; `PRODUCTION_HANDOFF_REQUIREMENTS.md:6` |
| Creators in Khmer and Korean are poorly served by tools built for English first | Khmer and Korean text, voices, subtitles and lexicon are first-class | `DESIGN_OVERVIEW.md:27` |

The last two rows state design intent. They have not been checked against competing products (§11).

## 3. Target users

The design names the kinds of video, not personas (`DESIGN_OVERVIEW.md:5`). The PRD proposes personas from them: [PRD.md](PRD.md) §3.

| Segment | Typical output |
|---|---|
| Educators and trainers | Lessons and explainer videos with narration and subtitles |
| Independent creators | Story videos and social clips (9:16, 16:9, 4:5) |
| Small teams and businesses | Product and process explainers, such as the demo project "How Apache Kafka Works" |
| Multilingual creators | The same video in English, Khmer and Korean |

**Assumed skill level.** The users are comfortable with desktop editing tools but are not professional animators. The design's inspirations point this way: CapCut Desktop, After Effects, Character Animator, Figma and DaVinci Resolve (`DESIGN_OVERVIEW.md:7`). This assumption is not validated with users (§11).

## 4. Primary use cases

1. **Create an explainer from a script:** script, then scenes, then voices, timeline and export. In the MVP the AI part of this flow is DEFERRED; see [MVP_SCOPE.md](MVP_SCOPE.md).
2. **Animate prepared characters:** import character art, place it on backgrounds, animate it with keyframes and motion presets, and move the camera.
3. **Direct changes with a prompt:** ask the AI Director for a change, review the proposed plan, apply it as one undoable step, then edit the result.
4. **Voice a dialogue:** generate local voiceovers per line and character, with basic lip sync.
5. **Deliver for several platforms:** export the same project in several aspect ratios, with subtitles burned in or as sidecar files.

## 5. Differentiation (intended)

- **Editable AI output.** AI produces structured plans and commands, executed by validated application functions. Nothing is a one-shot render. See [AI_ENGINE.md](../04-engines/AI_ENGINE.md).
- **Local-first by default.** Every AI feature is designed to run on the user's machine. Cloud use is opt-in and confirmed per paid request.
- **Honest about capability.** Simulated or preview-only features are labelled. Hardware and model figures come from real detection (`PRODUCTION_HANDOFF_REQUIREMENTS.md:6`).
- **Multilingual content from the start:** English, Khmer and Korean.
- **Deterministic animation.** The same project renders the same frame in preview and in export (REQ-07 criterion 2).

## 6. Product principles

These are the principles of the Phase 5 brief, mapped to the approved design principles (`DESIGN_OVERVIEW.md:19-27`). Every product and engineering document applies them.

| # | Principle | Design principle or requirement |
|---|---|---|
| 1 | Local-first operation | Design principle 4; REQ-08 |
| 2 | No mandatory paid AI API for the core workflow, subject to validated model capability | Design principle 4; the brief's hard constraints (`PRODUCTION_HANDOFF_REQUIREMENTS.md:6`) |
| 3 | Optional cloud integrations, used only with explicit user authorization | REQ-08 criterion 5 |
| 4 | Editable scenes, layers, characters, tracks and keyframes | Design principle 2; REQ-07 |
| 5 | Deterministic animation playback | REQ-07 criteria 2 and 3 |
| 6 | Preview and export consistency | REQ-07 criterion 2; REQ-11 |
| 7 | Non-destructive editing wherever practical | Design principle 5; [ASSET_ENGINE.md](../04-engines/ASSET_ENGINE.md) |
| 8 | Shared project state across screens | REQ-01 |
| 9 | Reliable project persistence | REQ-10 |
| 10 | Undo and redo | Design principle 5; `design/docs/INTERACTION_SPEC.md` §11 |
| 11 | Explicit user control over AI-generated changes | Design principle 2 |
| 12 | Privacy and security by design | [SECURITY.md](../06-quality/SECURITY.md) |
| 13 | Hardware-aware AI model management | REQ-08 |
| 14 | Clear distinction between simulated and implemented functionality | Design principle 3 |
| 15 | Professional desktop editing experience | Design principle 6 |
| 16 | Extensible architecture without unnecessary complexity | [ARCHITECTURE.md](../03-architecture/ARCHITECTURE.md) |

## 7. Local-first strategy

- **Default mode is "Local only".** In that mode the app makes no network request for AI (REQ-08 criterion 1). Fonts are bundled, so the interface makes no network request either (DEC-001).
- **The editing core needs no AI and no GPU.** Projects, import, animation, timeline, preview and export must work on the minimum hardware tier (§9).
- **AI features degrade by hardware.** Each AI feature declares its hardware needs. The model manager shows real compatibility for the machine. Nothing is downloaded silently ([MODEL_MANAGEMENT.md](../04-engines/MODEL_MANAGEMENT.md)).
- **Cloud is opt-in.** A provider is used only when the user configures it. Every paid request shows the provider, model, data sent and estimated cost, and waits for confirmation. Spending limits block by default (`DESIGN_OVERVIEW.md:24`).
- **There is no silent fallback.** A local failure never falls back to a cloud service on its own.

## 8. Goals

### Short term: first release (MVP)

Owner decision, 2026-12-11 ([MVP_SCOPE.md](MVP_SCOPE.md)):
- **An editable animation core that works end to end on real data:**
  1. create a project;
  2. import images and audio;
  3. animate layers and cut-out characters with keyframes, motion presets and a basic camera;
  4. preview;
  5. export MP4.
- **One local AI slice,** with each feature shipped only if its proof-of-concept experiment passes:
  - voice for dialogue lines;
  - basic lip sync;
  - background removal;
  - the AI Director with review before apply;
  - model management.
- **Windows 11 first.**

### Long term

- The full designed workflow: Create, Import, Characters, Prompt, Storyboard, Voices, Timeline, Preview, Export (`DESIGN_OVERVIEW.md:21`).
- Script-to-animation generation, storyboard generation, multi-character dialogue with consented voice cloning, speech-to-subtitles and translation.
- Skeletal character rigs with inverse kinematics, and assisted rigging.
- Optional cloud providers, with confirmation and spending limits.
- Linux builds (a proposed requirement; [DEPLOYMENT.md](../07-operations/DEPLOYMENT.md)). macOS joined the MVP on 2026-12-12 ([MVP_SCOPE.md](MVP_SCOPE.md) §1 row 9).

## 9. Product boundaries

| In scope | Out of scope, unless the owner decides otherwise |
|---|---|
| **2D and 2.5D animation.** 2.5D means layered 2D with depth ordering, parallax and camera moves | A 3D animation platform: 3D models, 3D rigs, 3D scene editing |
| Cut-out and sprite characters; skeletal 2D rigs later | Automatic production-quality rigs from a single image (not assumed possible; [CHARACTER_ENGINE.md](../04-engines/CHARACTER_ENGINE.md)) |
| Local AI models for planning, segmentation, voice, lip sync, speech recognition | Training or fine-tuning models in the app |
| Video export through a bundled encoder | A hosting, publishing or social-media upload service |
| Single-user desktop projects | Real-time collaboration, cloud project storage, accounts |

**Hardware tiers** (owner decision, 2026-12-11):

| Tier | Machine class | Expected capability |
|---|---|---|
| Minimum | 13th-generation Intel Core i7 U-series laptop (i7-1355U), integrated Intel UHD graphics, 16 GB RAM, no NVIDIA GPU. This is the current development machine | Full editing, preview and export. AI only where the CPU can run it acceptably, proven by experiment |
| Recommended | NVIDIA GPU with 8 GB VRAM (the RTX 4060 Laptop class named in REQ-07 criterion 1) | All local AI features within the documented limits |

Neither tier's AI capability has been measured yet. It is validated in the proof of concept ([POC_PLAN.md](../05-development/POC_PLAN.md)).

## 10. Success metrics

All targets are **PROPOSED**. They are confirmed or adjusted after the proof of concept on reference hardware. Detailed measurement is in [PERFORMANCE.md](../06-quality/PERFORMANCE.md) and [ACCEPTANCE_CRITERIA.md](../06-quality/ACCEPTANCE_CRITERIA.md).

| Metric | Proposed target | Measured by |
|---|---|---|
| End-to-end MVP scenario (one background, two characters, about 15 s, export) completes on the minimum tier without network access | 100 % of runs | Acceptance test ([MVP_SCOPE.md](MVP_SCOPE.md) §4) |
| Preview and export frame parity | Pixel-identical at the same resolution, apart from codec tolerance | REQ-07 criterion 2 |
| Outbound AI network requests in "Local only" mode | Zero | REQ-08 criterion 1 |
| Work lost after a crash | No more than one autosave interval | REQ-10 criterion 2 |
| AI Director plans valid against the command schema on the test prompt set | To be set after TE-04 | AI output validation ([TEST_PLAN.md](../06-quality/TEST_PLAN.md)) |
| Time for a first-time user to export a 15 s video from prepared assets | To be set after usability testing | Usability session (not planned yet) |

## 11. Assumptions, risks and open questions

**Assumptions.**
- The target users and their skill level come from the design's description, not from user research.
- Local models good enough for the AI slice exist and run on the recommended tier. This is to be validated (TE-04 to TE-06, TE-11 to TE-13).
- English voice quality is acceptable with a local engine. Khmer and Korean voice may not be (TR-05).

**Risks** (detail in [INITIAL_TECHNICAL_RISKS.md](../03-architecture/INITIAL_TECHNICAL_RISKS.md)):
- local AI may not fit the hardware tiers (TR-04);
- TTS language coverage and licences (TR-05);
- the rebuild scale (TR-01).

**Open questions.**

| ID | Question | Owner |
|---|---|---|
| PQ-01 | Will an NVIDIA GPU machine be available for the Phase 7 experiments? If not, GPU claims stay NOT VERIFIED | Project owner |
| PQ-02 | Is the intended differentiation (§5) checked against current competing products before release? | Project owner |
| PQ-03 | Distribution model: free, paid or open source? This affects the licence choices ([LICENSES.md](../06-quality/LICENSES.md)) | Project owner |

---

## Change history

| Date | Change |
|---|---|
| 2026-12-11 | Created in Phase 5 |
| 2026-12-12 | Phase 8 review: macOS no longer listed as outside the MVP |
