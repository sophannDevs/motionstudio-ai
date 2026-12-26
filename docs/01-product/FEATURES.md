# Feature inventory

Every product feature of MotionStudio AI, with a stable ID. For each feature the inventory gives:
- its MVP tier;
- the requirements and screens it relates to;
- the prototype screen features it covers;
- the milestone that builds it;
- for Must and Should features, its acceptance criteria.

- **Status:** DRAFT · **Responsible role:** Product Manager · **Approver:** project owner · **Date:** 2026-12-11
- **Related:**
  - [PRD.md](PRD.md) · [MVP_SCOPE.md](MVP_SCOPE.md) · [USER_STORIES.md](USER_STORIES.md)
  - [ROADMAP.md](../05-development/ROADMAP.md) (milestones MS-xx) · [TRACEABILITY_MATRIX.md](../06-quality/TRACEABILITY_MATRIX.md)
  - Screen features: [SCREEN_ASSESSMENT.md](../02-design/SCREEN_ASSESSMENT.md)
- **Evidence:**
  - A product-manager agent drafted the inventory on 2026-12-11 from the requirements, the user flows and the 134 screen features. The lead adjusted two tiers (§10).
  - Counts in §1 and §9 come from a script over this file (§9).

## 1. How to read this inventory

- **IDs** are `<CATEGORY>-nn` and are never renumbered.
  - Categories: PROJ, ASSET, CHAR, ANIM, TIME, AUDIO, VOICE, LIP, AI, STORY, SUB, CAM, FX, EXPORT, MODEL, TASK, SYS.
  - Export features use `EXPORT-`, because `EXP-nn` already names the Phase 3 verification scenarios.
- **Tier** is the MVP tier from the owner's decision of 2026-12-11 ([MVP_SCOPE.md](MVP_SCOPE.md)): Must, Should, Could or Deferred.
  - A **Should** feature ships in the MVP only if its proof-of-concept gate passes. The gate is named in the AC section (§8).
  - A dagger (†) marks a tier that the owner's lists do not name. It is a proposal, open for review.
- **REQ** is the production requirement in [design/docs/PRODUCTION_HANDOFF_REQUIREMENTS.md](../../design/docs/PRODUCTION_HANDOFF_REQUIREMENTS.md). "—" means no requirement covers the feature yet; [PRD.md](PRD.md) §5 proposes FR-xx items for those.
- **Screens** are SCR-xx; **screen features** are F-XXX-nn, both from [SCREEN_ASSESSMENT.md](../02-design/SCREEN_ASSESSMENT.md). "(part)" means only part of that screen feature belongs to this feature.
- **MS** is the milestone in [ROADMAP.md](../05-development/ROADMAP.md) that builds the feature.

## 2. Project (PROJ)

| ID | Feature | Description and user benefit | Tier | Depends on | REQ | Screens | Screen features | MS |
|---|---|---|---|---|---|---|---|---|
| PROJ-01 | Create project | Name, folder, aspect, size, fps and sample rate; starts with one scene. The user starts from a correctly formatted video | Must | SYS-01 | REQ-10 | SCR-01 | F-HOM-04 (part) | MS-01 |
| PROJ-02 | Project list, open and manage | Recent projects, search, open; rename, duplicate and delete with undo. Find and reopen work quickly | Must (rename, duplicate, delete: Should†) | PROJ-01, PROJ-03 | REQ-10, REQ-06 | SCR-01 | F-HOM-01, F-HOM-02, F-HOM-03, F-HOM-05, F-HOM-06 | MS-03 |
| PROJ-03 | Save and Save As | Ctrl+S; an honest save state, including failure. Work is never lost silently | Must | TIME-05 | REQ-10 | SCR-01, SCR-08 | F-EDI-18, F-STB-05 | MS-01 |
| PROJ-04 | Autosave and recovery | Interval autosave; recovery after a crash. A crash costs at most one interval of work | Must | PROJ-03 | REQ-10 | SCR-08 | F-EDI-18 | MS-03 |
| PROJ-05 | Relink and portable projects | Relative media paths; relinking of missing media. Projects survive being moved or copied | Must | ASSET-01 | REQ-10 | — | — | MS-03 |
| PROJ-06 | Start from a template | New project from a template | Could | PROJ-01 | — | SCR-01, SCR-03 | F-LIB-07 | MS-12 |

## 3. Assets and characters (ASSET, CHAR)

| ID | Feature | Description and user benefit | Tier | Depends on | REQ | Screens | Screen features | MS |
|---|---|---|---|---|---|---|---|---|
| ASSET-01 | Import images | Drop or browse; copy (default) or link; thumbnails and metadata. Bring artwork in | Must | PROJ-01 | REQ-10 | SCR-03, SCR-08 | F-LIB-01 (part), F-EDI-13 | MS-01 |
| ASSET-02 | Import audio | Duration, waveform and preview. Bring narration, music and effects in | Must | PROJ-01 | REQ-10, REQ-07 | SCR-03, SCR-08, SCR-09 | F-LIB-01 (part), F-EDI-13, F-AUD-05 | MS-03 |
| ASSET-03 | Organize and use assets | Rename, replace, delete with undo, add to scene; folders and tags Should†. Keep a project's media tidy | Must | ASSET-01 | REQ-10, REQ-01 | SCR-03, SCR-08 | F-LIB-02, F-LIB-03, F-LIB-04 | MS-03 |
| ASSET-04 | Video, fonts and starter assets | Other media types; bundled sample assets | Could† | ASSET-01 | — | SCR-03 | F-LIB-01 (part) | MS-12 |
| CHAR-01 | Character records | Create, rename, duplicate, delete; type Static or Cut-out. Reuse a character across scenes | Must | ASSET-01 | REQ-07, REQ-01 | SCR-04 | F-CHR-01 | MS-06 |
| CHAR-02 | Cut-out parts and hierarchy | Part images, pivots, parent-child links, rotation limits. Animate a character by its parts | Must | CHAR-01, ANIM-01 | REQ-07 | SCR-04, SCR-08 | F-CHR-08 (part) | MS-06 |
| CHAR-03 | Expression and mouth sets | Part swaps for the design's 8 expressions and 7 mouth shapes. Faces and speech without drawing frames | Must | CHAR-02 | REQ-07, REQ-09 | SCR-04 | F-CHR-09 (part) | MS-06 |
| CHAR-04 | Sprite pose sets | Pose images swapped by keyframes | Should† | CHAR-01 | REQ-07 | SCR-04 | F-CHR-09 (part) | MS-06 |
| CHAR-05 | Cutout: AI background removal and mask editor | A background-removal job, then brush-mask refinement; saves a transparent PNG. Turn a photo or drawing into a usable cutout | Should | ASSET-01, MODEL-03, TASK-01 | REQ-08 | SCR-04, SCR-03 | F-CHR-02, F-CHR-03, F-CHR-04, F-CHR-05 | MS-09 |
| CHAR-06 | Readiness checklist | "Ready?" steps, redefined for static and cut-out characters | Should† | CHAR-02 | — | SCR-04 | F-CHR-10 | MS-06 |
| CHAR-07 | Add a character to a scene | Adds the character as a layer at the playhead's scene | Must | CHAR-01, ANIM-01 | REQ-01 | SCR-04 | F-CHR-11 (part) | MS-06 |
| CHAR-08 | Skeletal rigs, IK and auto-rig | Bones, inverse kinematics, auto-rigging, pose detection | Deferred | CHAR-02, MODEL-03 | REQ-07 (criterion 4), REQ-08 | SCR-04, SCR-12 | F-CHR-06, F-CHR-07, F-CHR-08 (part) | MS-13 |

## 4. Animation, camera and timeline (ANIM, CAM, TIME, STORY)

| ID | Feature | Description and user benefit | Tier | Depends on | REQ | Screens | Screen features | MS |
|---|---|---|---|---|---|---|---|---|
| ANIM-01 | Layers | Background, character, image, text and group layers; one z-order | Must | PROJ-01 | REQ-03, REQ-07 | SCR-08 | F-EDI-01 | MS-04 |
| ANIM-02 | Canvas and inspector | Select, move, resize and rotate; guides; property fields. Direct manipulation with exact values | Must | ANIM-01 | REQ-07 | SCR-08 | F-EDI-02, F-EDI-14 | MS-04 |
| ANIM-03 | Keyframes and easing | Per-property keys; linear, ease and hold; custom bezier; motion-path display. Precise, editable motion | Must | ANIM-01 | REQ-07 | SCR-08 | F-EDI-04 | MS-04 |
| ANIM-04 | Motion presets | Browse, preview, configure and apply a transform-based subset; applying bakes editable keys (DQ-21). Motion without hand-keying | Must | ANIM-03 | — | SCR-03, SCR-08 | F-LIB-05, F-EDI-20 (part) | MS-04 |
| ANIM-05 | Text layers | Font, size, colour, alignment; Khmer and Korean shaping | Must | ANIM-01, SYS-06 | — | SCR-08, SCR-09 | F-AUD-11 (part) | MS-04 |
| ANIM-06 | Speech bubbles and title templates | Bubble and title presets | Could† | ANIM-05 | — | SCR-09 | F-AUD-11 (part) | MS-12 |
| ANIM-07 | Scene renderer | One renderer for canvas, preview and export frames; proxy media Should†. What you see is what you export | Must | ANIM-01 | REQ-07, REQ-11 | SCR-08, SCR-10 | F-EDI-02, F-PRV-05, F-PRV-07 | MS-01 |
| CAM-01 | Camera layer | Pan, zoom and rotation, with keyframes. Cinematic framing | Must | ANIM-03 | REQ-07 | SCR-08 | F-EDI-20 (part) | MS-04 |
| CAM-02 | Camera view and guides | Camera and stage views; safe areas; crop guides Should† | Must | CAM-01 | REQ-07, REQ-11 | SCR-08, SCR-10 | F-EDI-02, F-PRV-02 | MS-04 |
| CAM-03 | Camera shake and parallax | Extra camera effects | Could† | CAM-01 | REQ-07 | SCR-08 | F-EDI-20 (part) | MS-12 |
| TIME-01 | Tracks with one shared order | Hide, lock, mute, solo; layer order equals track order | Must | ANIM-01 | REQ-03 | SCR-08 | F-EDI-01, F-EDI-08 | MS-05 |
| TIME-02 | Clip editing | Move, trim, split, snap, paste, insert | Must | TIME-01 | REQ-07 | SCR-08 | F-EDI-03 | MS-05 |
| TIME-03 | Playback and transport | Play, scrub, step, loop; shuttle keys (DQ-17) | Must | ANIM-07 | REQ-07, REQ-04 | SCR-08, SCR-10 | F-EDI-05, F-EDI-10, F-PRV-01 | MS-01 |
| TIME-04 | In/out range | I, O and Alt+X; shared with Preview and Export | Must | TIME-03 | REQ-02 | SCR-08, SCR-10, SCR-11 | F-EDI-07, F-EXP-09 | MS-05 |
| TIME-05 | Undo and redo | One history per project, covering every editor. Safe experimentation | Must | — | REQ-01 | SCR-08 (all editors) | F-EDI-06 | MS-02 |
| TIME-06 | Preview screen | Review playback, quality, mute, range loop | Must | ANIM-07, TIME-04 | REQ-07 | SCR-10 | F-PRV-01, F-PRV-05 | MS-05 |
| TIME-07 | Review notes and markers | Notes at a time; markers on the timeline | Could | TIME-06 | REQ-01 | SCR-10, SCR-08 | F-PRV-03 | MS-12 |
| STORY-01 | Scene segments | Named time ranges, shared by the timeline, Preview and Export; minimal editing in the editor (DQ-14) | Should | TIME-01 | REQ-01 | SCR-08, SCR-10, SCR-11 | F-STB-01 (part) | MS-05 |
| STORY-02 | Storyboard board | Add, split, merge and reorder scenes; inspector; preview | Could | STORY-01 | REQ-01 | SCR-06 | F-STB-01 (part), F-STB-02, F-STB-04, F-STB-07 | MS-12 |

## 5. Audio, voice and lip sync (AUDIO, VOICE, LIP)

| ID | Feature | Description and user benefit | Tier | Depends on | REQ | Screens | Screen features | MS |
|---|---|---|---|---|---|---|---|---|
| AUDIO-01 | Audio playback and waveforms | Audio synchronized to the timeline; waveform display | Must | ASSET-02, TIME-03 | REQ-07 | SCR-08, SCR-09, SCR-10 | F-AUD-02 (part), F-PRV-06, F-EDI-19 (part) | MS-05 |
| AUDIO-02 | Audio clip editing | Trim, split, move, delete, gain; fades and speed Should† | Must | AUDIO-01, TIME-02 | REQ-07 | SCR-08, SCR-09 | F-AUD-01, F-AUD-12 | MS-05 |
| AUDIO-03 | Mixer and envelope | Track volume, meters, music envelope (ducking) | Should† | AUDIO-01 | — | SCR-09 | F-AUD-02 (part), F-AUD-06, F-EDI-19 (part) | MS-05 |
| AUDIO-04 | Loudness meter | LUFS and true-peak reading | Could† | AUDIO-03 | — | SCR-09 | F-AUD-03 | MS-12 |
| AUDIO-05 | Audio clean-up | Noise reduction, silence and beat detection | Deferred† | AUDIO-01 | — | SCR-09 | F-AUD-04 | MS-13 |
| VOICE-01 | Dialogue lines | Lines with speaker, emotion, start time and status | Should | STORY-01 | REQ-01, REQ-09 | SCR-07 | F-VOI-02 | MS-10 |
| VOICE-02 | Local voice generation (English) | Generate missing or changed lines locally; progress per line; stop. No cloning | Should | VOICE-01, MODEL-03, TASK-01 | REQ-09 | SCR-07 | F-VOI-01 (part), F-VOI-04 | MS-10 |
| VOICE-03 | Takes and timing | Compare and approve takes; sync a line to its scene time | Should | VOICE-02 | REQ-09 | SCR-07 | F-VOI-03, F-VOI-05 | MS-10 |
| VOICE-04 | Voice clips on the timeline | Approved takes land on the Voiceover track at the line's time | Should | VOICE-03, TIME-02 | REQ-01, REQ-09 | SCR-07, SCR-08 | F-VOI-06 | MS-10 |
| VOICE-05 | Voice profiles | Local voice profiles; one voice per character | Should | VOICE-02, CHAR-01 | REQ-09 | SCR-07, SCR-04 | F-CHR-11 (part) | MS-10 |
| VOICE-06 | Khmer and Korean voices | Khmer and Korean synthesis | Should (TE-05 language gate) | VOICE-02 | REQ-09 | SCR-07 | F-VOI-01 (part) | MS-10 |
| VOICE-07 | Pronunciation lexicon | Entries applied to synthesis | Could† | VOICE-02 | REQ-09 | SCR-07 | F-VOI-10 | MS-12 |
| VOICE-08 | Voice cloning with consent | Consent flow, consent records, revoke | Deferred | VOICE-05 | REQ-09 | SCR-07 | F-VOI-07, F-VOI-08 | MS-13 |
| LIP-01 | Automatic lip sync | Mouth-shape keys generated from a voice clip | Should | CHAR-03, VOICE-04 | REQ-09 | SCR-07, SCR-04 | F-VOI-09 (part) | MS-10 |
| LIP-02 | Lip-sync editor | Edit markers and offset; keys visible on the timeline | Should | LIP-01 | REQ-09 | SCR-07, SCR-08 | F-VOI-09 (part) | MS-10 |

## 6. AI, subtitles, effects and export (AI, SUB, FX, EXPORT)

| ID | Feature | Description and user benefit | Tier | Depends on | REQ | Screens | Screen features | MS |
|---|---|---|---|---|---|---|---|---|
| AI-01 | AI Director plan | A prompt plus project context becomes a structured, validated command plan. Describe a change instead of keying it | Deferred (owner, 2026-12-12) | MODEL-03, TASK-01, ANIM-03 | REQ-08 | SCR-08 | F-EDI-15 | MS-13 |
| AI-02 | Plan review and apply | Plan cards with blocked steps explained; apply is one undo step. Control over AI changes | Deferred (owner, 2026-12-12) | AI-01, TIME-05 | REQ-08 | SCR-08 | F-EDI-16 | MS-13 |
| AI-03 | Script-to-animation wizard | AI Studio's six steps, storyboard generation, AI start modes on Home | Deferred | AI-02, STORY-02, VOICE-02 | REQ-08 | SCR-05, SCR-06, SCR-01 | F-AIS-01, F-AIS-02, F-AIS-03, F-AIS-04, F-AIS-05, F-AIS-06, F-AIS-07, F-STB-03, F-HOM-04 (part) | MS-13 |
| AI-04 | Image and video generation | Optional generators | Deferred | MODEL-03 | REQ-08 | SCR-12 | — | MS-13 |
| SUB-01 | Manual subtitle cues and languages | Cue table; EN, KM and KO tracks; validation | Could | TIME-01, SYS-06 | REQ-01 | SCR-09 | F-AUD-07 | MS-12 |
| SUB-02 | Subtitle style and burn-in | Style; burn-in or sidecar on export | Could | SUB-01, EXPORT-01 | REQ-11 | SCR-09, SCR-11 | — | MS-12 |
| SUB-03 | SRT and VTT import and export | Real subtitle files | Could | SUB-01 | REQ-11 | SCR-09 | F-AUD-10 | MS-12 |
| SUB-04 | Speech-to-subtitles and translation | Whisper and local LLM | Deferred | SUB-01, MODEL-03 | REQ-08 | SCR-09 | F-AUD-08, F-AUD-09 | MS-13 |
| FX-01 | Layer effects | Blur, glow, shadow | Could | ANIM-07 | — | SCR-03, SCR-08 | F-LIB-06 (part) | MS-12 |
| FX-02 | Transitions | Dissolve, wipe and other transitions | Could | ANIM-07 | — | SCR-03, SCR-06, SCR-08 | F-LIB-06 (part) | MS-12 |
| EXPORT-01 | MP4 render | H.264 MP4 through the bundled encoder, with mixed audio. Share the video anywhere | Must | ANIM-07, AUDIO-01, TASK-01 | REQ-11 | SCR-11 | F-EXP-06 | MS-01 |
| EXPORT-02 | Presets, quality and estimates | Platform presets, quality and bitrate; hardware encoder with software fallback; estimates Should† | Must | EXPORT-01 | REQ-11 | SCR-11 | F-EXP-01 (part), F-EXP-03, F-EXP-04 | MS-07 |
| EXPORT-03 | Export range | Entire project, single scene, custom range, with inline correction | Must | TIME-04 | REQ-02 | SCR-11 | F-EXP-02, F-EXP-09 | MS-07 |
| EXPORT-04 | Export queue and manager | Progress, time remaining, cancel, retry; pause and reorder Should† | Must | TASK-01 | REQ-11, REQ-01 | SCR-11 | F-EXP-05, F-EXP-07 | MS-07 |
| EXPORT-05 | Pre-export check | Missing media and placeholder checks; checks for notes and voices arrive with those features | Must | PROJ-05 | REQ-11 | SCR-10, SCR-11 | F-PRV-04 | MS-07 |
| EXPORT-06 | Other formats and reframing | MOV, WebM, GIF, PNG sequence, WAV, MP3; 9:16 fit modes | Could† | EXPORT-01 | REQ-11 | SCR-11 | F-EXP-01 (part) | MS-12 |

## 7. Models, tasks and system (MODEL, TASK, SYS)

| ID | Feature | Description and user benefit | Tier | Depends on | REQ | Screens | Screen features | MS |
|---|---|---|---|---|---|---|---|---|
| MODEL-01 | Hardware detection | Real CPU, GPU, VRAM, RAM and disk values; compatibility badges | Should | — | REQ-08 | SCR-12, SCR-02, SCR-13 | F-MOD-05, F-WEL-03, F-SET-07 | MS-08 |
| MODEL-02 | Model catalogue | Filter, status, size, licence | Should | MODEL-01 | REQ-08 | SCR-12 | F-MOD-01 | MS-08 |
| MODEL-03 | Model download, install and test | Resume, checksum, disk-space check, removal | Should | MODEL-02, TASK-01 | REQ-08 | SCR-12, SCR-02 | F-MOD-04, F-WEL-04 | MS-08 |
| MODEL-04 | Local-only guarantee | No network request for AI inference or data upload; Local only is the default (PRD FR-19) | Must† | — | REQ-08 | SCR-12, SCR-02 | F-MOD-03 (part) | MS-01 |
| MODEL-05 | Cloud providers and paid calls | Providers, API keys, spending limits, paid-call confirmation | Deferred | MODEL-04 | REQ-08 | SCR-12, SCR-02 | F-MOD-03 (part), F-MOD-06, F-MOD-07, F-WEL-05 (part) | MS-13 |
| TASK-01 | Task service | One queue; statuses (DQ-03), progress 0–1, cancel, errors with fix routes | Must | — | REQ-01 | SCR-08, SCR-11, SCR-12 | F-MOD-08 (part), F-EDI-17 (part) | MS-01 |
| TASK-02 | Resource-aware scheduling | Job limits per resource class, admission by memory | Must | TASK-01 | REQ-01 | SCR-12 | F-MOD-02 | MS-07 |
| TASK-03 | Task center and fix links | Editor popover, Task center, meters, deep-linked fixes | Must | TASK-01, SYS-02 | REQ-01, REQ-05 | SCR-08, SCR-11, SCR-12 | F-EDI-17 (part), F-MOD-08 (part), F-EXP-08 | MS-07 |
| SYS-01 | App shell and component library | AppHeader, Button, Dialog, Tabs, focus handling | Must | — | REQ-12 | all | F-HOM-07, F-HOM-08, F-EXP-10 | MS-02 |
| SYS-02 | Routing, deep links and leave guard | Typed routes with tab and item; back and forward | Must | SYS-01 | REQ-05 | all | F-LIB-08, F-MOD-09, F-STB-06, F-EDI-22, F-AIS-08, F-WFB-03 | MS-02 |
| SYS-03 | Shortcut registry and command palette | One registry; rebinding; conflict detection; Ctrl+K | Must | SYS-01 | REQ-04 | SCR-08, SCR-13 | F-EDI-09, F-EDI-11, F-SET-04 | MS-02 |
| SYS-04 | Notifications | One toast system; Undo bound to its command | Must | TIME-05 | REQ-06 | all | F-EDI-21 | MS-02 |
| SYS-05 | Settings, storage and help | Preferences, folders, cache; appearance Should†; help articles Could† | Must | SYS-01 | REQ-10, REQ-04 | SCR-13 | F-SET-01, F-SET-02, F-SET-03, F-SET-05, F-SET-06 (part), F-WEL-02 (part), F-WEL-05 (part), F-WEL-06 (part) | MS-02 |
| SYS-06 | Khmer and Korean text | Bundled fonts; correct shaping in the interface, the canvas and exported frames; grapheme-aware text metrics | Must | — | REQ-12 | SCR-08, SCR-09, SCR-11 | — | MS-04 |
| SYS-07 | Workspaces and panels | Layout presets; resizable, persistent panels | Should† | SYS-01 | REQ-04 | SCR-08 | F-EDI-12 | MS-05 |
| SYS-08 | Workflow bar | Guided steps with completion from project data; unavailable steps disabled with a reason (DQ-13, DQ-25) | Must | SYS-02 | REQ-05 | SCR-15 | F-WFB-01, F-WFB-02 | MS-02 |
| SYS-09 | First-run setup | Welcome flow: look, storage, hardware, models | Should† | SYS-05, MODEL-01 | REQ-08 | SCR-02 | F-WEL-01 (part), F-WEL-02 (part), F-WEL-03, F-WEL-04, F-WEL-05 (part), F-WEL-06 (part) | MS-08 |
| SYS-10 | Interface language and light theme | Localized interface; light palette | Deferred† | SYS-05 | — | SCR-02, SCR-13 | F-WEL-01 (part), F-WEL-02 (part), F-SET-01 (part), F-SET-06 (part) | MS-13 |
| SYS-11 | Installers and updates (Windows; macOS added 2026-12-12) | Installer; update policy (PQ-04) | Must† | — | — | — | F-SET-06 (part) | MS-11 |

## 8. Acceptance criteria (Must and Should features)

Criteria reuse the requirement criteria where they exist (for example "REQ-10 AC1" is criterion 1 of REQ-10). Criteria are written for the MVP tier. Could and Deferred features receive criteria when they are scheduled. Numeric performance thresholds come from [PERFORMANCE.md](../06-quality/PERFORMANCE.md), and the full test mapping is in [ACCEPTANCE_CRITERIA.md](../06-quality/ACCEPTANCE_CRITERIA.md).

**Gates for Should features** (from [POC_PLAN.md](../05-development/POC_PLAN.md)):

| Features | Gate |
|---|---|
| CHAR-05 | TE-06 (sidecar and background removal) |
| AI-01, AI-02 | TE-04 (local LLM plans) |
| VOICE-01 to VOICE-05 | TE-05 (English quality) |
| VOICE-06 | TE-05 (Khmer and Korean listening test) |
| LIP-01, LIP-02 | TE-13 (lip sync) |
| MODEL-01 to MODEL-03 | Required by any of the gated features above |
| Should† items without a gate | Ship if the milestone has capacity |

### Project

| ID | Acceptance criteria |
|---|---|
| PROJ-01 | 1. Creating a project writes a project folder with a schema-valid `project.json` at the chosen location. 2. Invalid names (empty, illegal characters, Windows reserved names) and unwritable folders are refused inline with the reason. 3. A custom size outside the agreed limit (DQ-15) is refused inline. 4. The header shows the saved state. |
| PROJ-02 | 1. After a relaunch, Recent projects lists exactly the projects opened before, newest first. 2. A project whose folder is missing shows as missing, with Locate. 3. Deleting a project moves it to the Recycle Bin and offers Undo (DQ-07). |
| PROJ-03 | 1. REQ-10 AC1, for MVP entities: scenes, layers, keyframes, clips, characters, assets, camera, range. 2. REQ-10 AC4. 3. The save indicator moves Unsaved changes → Saving… → Saved (time) → Save failed (reason, Retry). |
| PROJ-04 | 1. REQ-10 AC2: after a forced kill, relaunch offers recovery. 2. The recovered state is no older than one autosave interval. |
| PROJ-05 | 1. REQ-10 AC3, for copied media. 2. Linked media that is missing shows a badge and opens the relink dialog. 3. Export pre-flight lists the missing items. |

### Assets and characters

| ID | Acceptance criteria |
|---|---|
| ASSET-01 | 1. Supported images import with a thumbnail, pixel size and file size. 2. Copied files land under the project's `assets/` folder. 3. Unsupported or corrupt files are rejected with a message naming each file. 4. A partial batch reports successes and failures. |
| ASSET-02 | 1. Supported audio imports with its duration and waveform peaks. 2. Preview playback works. 3. Unsupported files are rejected by name. |
| ASSET-03 | 1. Rename refuses an empty name. 2. Replace accepts only the same media family. 3. Delete offers Undo and restores the asset and its uses exactly (REQ-06 AC4). |
| CHAR-01 | 1. A character can be created from at least one image as Static or Cut-out, renamed, duplicated and deleted with Undo. 2. The cast list in every screen updates without reload (REQ-01). |
| CHAR-02 | 1. Each part has a pivot and an optional parent. 2. Rotating a parent rotates its children about the parent's pivot, at any frame. 3. Rotation limits are enforced on canvas edits. 4. Re-parenting is undoable. |
| CHAR-03 | 1. A hold keyframe on the expression or mouth property swaps the part set at exactly that frame. 2. Preview and export show the same set at the same frame (REQ-07 AC2). |
| CHAR-04 | 1. A pose set swaps images by keyframe, frame-accurately. |
| CHAR-05 | 1. REQ-08 AC2: background removal produces a transparent PNG saved in the project, with an editable mask. 2. The job runs through the task service with progress and cancel. 3. Its failure shows the real error and a retry (REQ-08 AC3). |
| CHAR-06 | 1. Readiness lists the blockers for static and cut-out characters (no rig step). 2. "Add to scene" explains any blocker. |
| CHAR-07 | 1. "Add to scene" creates one character layer at the playhead's scene, visible on the canvas and the timeline, as one undo step. |

### Animation, camera and timeline

| ID | Acceptance criteria |
|---|---|
| ANIM-01 | 1. Layers can be added, renamed, grouped, hidden, locked, duplicated and deleted, each as one undo step. 2. Z-order is identical on the canvas, in Layers and on the timeline (REQ-03 AC1, AC2). |
| ANIM-02 | 1. Canvas drags and inspector fields edit the same stored value in document units. 2. Arrow keys nudge (WCAG 2.5.7). 3. Locked layers refuse edits with the lock message. |
| ANIM-03 | 1. Every easing type interpolates as specified, including bezier and hold. 2. Values clamp outside the first and last key (as MAIN-04). 3. REQ-07 AC3: seeking to any frame shows the evaluated value, independent of the playback history. |
| ANIM-04 | 1. Applying a preset inserts editable keys over the chosen range as one undo step named after the preset. 2. The preset's parameters (speed, loops, direction) change the inserted keys as documented. |
| ANIM-05 | 1. A Khmer line and a Korean line render without missing glyphs or broken clusters, on the canvas and in an exported frame. 2. The check uses a reference image and a native-reader review. |
| ANIM-07 | 1. REQ-07 AC2: a preview frame and the exported frame at the same resolution match, apart from codec tolerance. 2. The scrub latency target from PERFORMANCE.md is met on both hardware tiers. |
| CAM-01 | 1. Camera position, zoom (as a percentage) and rotation (±15°) can be keyed. 2. The camera layer cannot be deleted. 3. No track is created above Camera (REQ-03 AC4). |
| CAM-02 | 1. The camera view shows the exported framing. 2. The safe areas match between the editor and Preview (REQ-11 AC2, guides part). |
| TIME-01 | 1. REQ-03 AC1 to AC4. 2. Visibility and lock are shared by layer and track. 3. Mute and solo apply to audio tracks only. |
| TIME-02 | 1. Move, trim and split snap to frames. 2. Snapping can be toggled. 3. Overlaps on one track are refused with a message. 4. Split adds exactly one clip, and undo restores it (as MAIN-05). |
| TIME-03 | 1. Play, pause, step, loop and seek work by keyboard and pointer. 2. The shuttle keys follow the DQ-17 decision. 3. Playback stays within the dropped-frame target in PERFORMANCE.md on both tiers. |
| TIME-04 | REQ-02 AC1 to AC4, using the project duration instead of 60 s. |
| TIME-05 | 1. RA-03 ([PRD.md](PRD.md) §6): after 20 edits across at least three editors, 20 undos restore a `project.json` identical to the start, and 20 redos reapply the edits. 2. The Edit menu shows the command name. 3. An applied AI plan is one step. 4. The depth follows DQ-04. |
| TIME-06 | 1. Preview plays the engine's frames at Full, ½ and ¼ quality. 2. It shows and loops the in/out range (RA-07). |
| STORY-01 | 1. A new project has one scene. 2. Scenes can be added at the playhead, renamed and deleted in the editor (DQ-14). 3. A rename shows in the timeline ruler, Preview and Export's scene picker without reload (REQ-01 AC1, MVP screens). |

### Audio, voice and lip sync

| ID | Acceptance criteria |
|---|---|
| AUDIO-01 | 1. Audio plays in sync with the picture within ±1 frame at the project frame rate, in the editor and in Preview. 2. Waveforms draw for every audio clip. |
| AUDIO-02 | 1. Trim, split, move and delete work on audio clips. 2. Gain changes are heard and exported. |
| AUDIO-03 | 1. Track volume and meters reflect the mix. 2. The exported mix matches the preview mix. |
| VOICE-01 | 1. Lines can be created, edited and deleted with undo, each with a speaker, emotion and start time. 2. The status shows missing, changed or generated. |
| VOICE-02 | 1. REQ-09 AC1: "Generate missing / changed" creates English audio for every line without audio, reports progress per line, and can be stopped. 2. The TE-05 English quality bar is met. |
| VOICE-03 | 1. Takes are kept with metadata. 2. Approving a take updates the line. 3. Sync places the line at its scene time. |
| VOICE-04 | 1. REQ-01 AC2: an approved take appears on the Voiceover track at the line's time and plays in Preview. 2. A trimmed or edited clip is not replaced without asking (RA-05). |
| VOICE-05 | 1. Each character can have one voice profile. 2. Generation uses that profile. |
| VOICE-06 | 1. REQ-09 AC4, for the languages that pass the TE-05 listening test. 2. Languages that fail are shown as unavailable, not attempted. |
| LIP-01 | 1. Auto lip sync keys the mouth set for a voice clip. 2. The keys align with a hand-labelled reference within the TE-13 tolerance (RA-16 replaces REQ-09 AC3's circular check). |
| LIP-02 | 1. Mouth keys can be moved, changed and offset, with undo. 2. They are visible on the timeline. |

### AI, export, models, tasks and system

| ID | Acceptance criteria |
|---|---|
| AI-01 | 1. For the TE-04 prompt set, every returned plan validates against the command schema. 2. An invalid plan is rejected with its reasons and never applied. 3. With "Local only", no outbound request is made (REQ-08 AC1). |
| AI-02 | 1. Nothing changes before Apply. 2. Apply is one undo step. 3. Steps that touch locked layers or stale project state are marked blocked, with the reason. |
| EXPORT-01 | 1. REQ-11 AC1, MVP part: a playable MP4 at the project size and fps, with audio in sync within ±1 frame. 2. The export completes on the minimum tier with the software encoder (RA-18). |
| EXPORT-02 | 1. Each preset produces the documented size and fps. 2. A hardware encoder is used when available, with a software fallback. 3. Estimates fall within ±20 % (REQ-11 AC4) once estimates ship. |
| EXPORT-03 | REQ-02 AC1 to AC4, on the Export side. |
| EXPORT-04 | 1. REQ-11 AC3: cancelling removes the partial file, and a failure shows the encoder error and Retry. 2. The task views show identical values (REQ-01 AC3, RA-01 wording). |
| EXPORT-05 | 1. Export is blocked while any used media is missing, with a list of the items. 2. Placeholder assets are listed as warnings. |
| MODEL-01 | 1. REQ-08 AC4: CPU, GPU, VRAM, RAM and disk values match the operating system's own tools on both hardware tiers. |
| MODEL-02 | 1. Every catalogue entry shows its version, size, licence and hardware requirement. 2. Entries incompatible with the machine are marked, with the reason. |
| MODEL-03 | 1. A download resumes after interruption. 2. A checksum mismatch is never installed. 3. The disk space check runs before the download. 4. Removing a model frees its disk space. |
| MODEL-04 | 1. REQ-08 AC1: with Local only, network monitoring shows no AI inference or upload request across the MVP scenario. 2. Model downloads and update checks happen only when the user starts them (PRD FR-19). |
| TASK-01 | 1. Every background job (export, model download, AI job) appears in one queue, with a status from the agreed set (DQ-03), progress from 0 to 1, and cancel. 2. A failure keeps its error text and fix route. |
| TASK-02 | 1. Jobs above a resource class's limit wait as queued. 2. A job whose memory need exceeds what is free is not started, and the reason is shown. |
| TASK-03 | 1. REQ-01 AC3: the editor popover, Task center and Export Manager show the same values. 2. Each failed task's Fix link opens the owning screen, tab and item (RA-10). |
| SYS-01 | 1. REQ-12 AC1, limited to colours and sizes (RA-19). 2. REQ-12 AC2 and AC5. |
| SYS-02 | 1. REQ-05 AC1, AC2, AC4. 2. AC3 is reworded per RA-10. 3. Alt+← and Alt+→ navigate history. |
| SYS-03 | REQ-04 AC1 to AC5. |
| SYS-04 | REQ-06 AC1 to AC4, with the durations from DQ-05. |
| SYS-05 | 1. Preferences persist in the app data folder, never in project files (REQ-10). 2. Folder settings validate existence, writability and free space. |
| SYS-06 | 1. The fonts are bundled, and no font is fetched from the network. 2. Khmer and Korean render correctly in the interface, the canvas and exported frames. 3. Grapheme-aware text metrics give the same result wherever they are used (REQ-12 AC3, DQ-24). |
| SYS-07 | 1. Every workspace in Settings' default-workspace list exists in the editor (REQ-04 AC5). 2. Panel sizes persist per workspace. |
| SYS-08 | 1. Every step's completion comes from project data (DQ-25) and is shown with an icon and text. 2. Unavailable steps are disabled with a reason, and Back and Next skip them. |
| SYS-09 | 1. First run sets the storage folders and look. 2. It shows the real hardware and the models that are compatible with it. |
| SYS-11 | 1. The installer installs, updates and uninstalls on a clean Windows 11 machine. 2. User data and models survive an update ([RELEASE_PROCESS.md](../07-operations/RELEASE_PROCESS.md) §3). 3. (Added 2026-12-12) The macOS build installs, opens without a Gatekeeper block and uninstalls on a clean Apple-silicon Mac; signing and notarization need an Apple developer account, which is the owner's decision (DEC-032). |

## 9. Coverage and counts

Counted by a script over this file on 2026-12-11 and recounted on 2026-12-12 (note below the table). The script reads the tier column of the tables in §2 to §7 and extracts the F-XXX-nn IDs. It compares them with the screen-feature IDs in [SCREEN_ASSESSMENT.md](../02-design/SCREEN_ASSESSMENT.md).

| Tier | Features |
|---|---|
| Must | 45 |
| Should | 18 |
| Could | 14 |
| Deferred | 10 |
| **Total** | **87** |

Recounted by the same script on 2026-12-12, after the owner moved AI-01 and AI-02 to Deferred (TE-04 failed its gate; [MVP_SCOPE.md](MVP_SCOPE.md) §1 row 7). Their acceptance criteria in §8 are kept for the release that brings them back.

- **Screen features covered:** 128 of 134. Every screen feature is mapped, apart from these 6:
  - F-DSY-01 to F-DSY-04: the design-system page, a development-only gallery unless DQ-09 decides it ships;
  - F-ADT-01 and F-ADT-02: the audit board, which is not product UI (SCREEN_ASSESSMENT SCR-16).
- **Prototype-only controls** are excluded by nature, such as the "Simulate a failure on the next run" toggle and the "Prototype states" strip (CMP-59).
- **Features with no screen feature:** PROJ-05, AI-04, SUB-02 and SYS-06. These capabilities come from the requirements or the vision, not from a prototype control.
- **Split screen features:** some screen features span MVP and later work, and the "(part)" mark shows which part is where. Examples: F-CHR-08 (cut-out part Must, skeletal part Deferred), F-HOM-04 (blank and import modes Must, AI and script modes Deferred), F-LIB-01, F-EXP-01, F-EDI-20, F-SET-06, F-MOD-03 and the F-WEL items.

## 10. Lead adjustments and open questions

**Lead adjustments to the product manager's draft** (accepted by the owner on 2026-12-11):
- **EXPORT-05** moved from Should† to Must. REQ-11 lists the pre-flight check, and the UI/UX review rates the Export check as needed for the MVP.
- **SYS-08** moved from Should† to Must. The Workflow bar is the design's primary navigation (`design/docs/DESIGN_OVERVIEW.md:21`), and S10 is resolved through it.

**Open questions affecting features:**
- Decided on 2026-12-11: DQ-13, DQ-14 and DQ-17 (`design/docs/DESIGN_DECISIONS.md`); PQ-07 and PQ-10 ([MVP_SCOPE.md](MVP_SCOPE.md) §7).
- Still open: DQ-25 (Workflow bar completion) in [DESIGN_GAP_ANALYSIS.md](../02-design/DESIGN_GAP_ANALYSIS.md) §7; PQ-09 (the English voice quality bar) in [MVP_SCOPE.md](MVP_SCOPE.md) §7. DQ-21 and PQ-08 were settled on 2026-12-14 (DD-21, DD-22).

---

## 11. Phase 12 additions (after the MVP)

Added on 2026-12-20, with the owner's approval of the Phase 12 slice 1 plan ([P12_SLICE1_PLAN.md](../05-development/tasks/P12_SLICE1_PLAN.md)). These rows are **not counted** in §9: the MVP's 87 features and their tiers are unchanged. Tier "Should (Phase 12)" means built after the MVP's Must features, with no gate and no schema change. Status: PROPOSED until their tasks complete.

| ID | Feature | Description | Tier | Depends on | Requirement | Screen | Task |
|---|---|---|---|---|---|---|---|
| ANIM-08 | Curve graph for an ease | The design's two-handle graph for the selected key's ease, with the exact fields kept. Shape a motion by sight and by number | Should (Phase 12) | ANIM-03 | REQ-07 | SCR-08 | DEV-183 |
| TIME-08 | Copy, paste and scale keys | Copy keys, paste them at the playhead on other layers or times, duplicate, and scale selected keys in time. Reuse motion without re-keying | Should (Phase 12) | ANIM-03, TIME-02 | REQ-07 | SCR-08 | DEV-182 |
| ANIM-09 | Curve shapes | Named shapes for a key's ease: back in, out and in-out as one custom curve, and bounce and elastic baked as ordinary keys. A livelier motion without hand-drawing the curve | Should (Phase 12) | ANIM-08 | REQ-07 | SCR-08 | DEV-184 |
| CHAR-09 | Copy and paste a pose | Copy a rig's part values at the playhead and paste them as keys at another time or on another layer whose rig has the same parts | Should (Phase 12) | CHAR-02, TIME-08 | REQ-07 | SCR-08 | DEV-185 |
| ANIM-10 | More motion presets | Six more transform-based presets that apply to every layer: Fade in, Pop in, Spin, Pulse, Shake, Float. Baked as editable keys | Should (Phase 12) | ANIM-04 | REQ-07 | SCR-03, SCR-08 | DEV-186 |
| ANIM-11 | Value graph | A graph of a property's value over time for the selected layer: drag keys in time and value, shape a segment's curve with handles, zoom and pan. Shape a motion by sight across keys, not one segment at a time | Should (Phase 12) | ANIM-08, TIME-08 | REQ-07 | SCR-08 | DEV-187, DEV-188, DEV-189 |
| TIME-09 | Ripple delete and close gap | Delete clips and close the gap on their track in one step; close one gap. Edit a sequence without re-placing every later clip | Should (Phase 12) | TIME-02 | REQ-07 | SCR-08 | DEV-192 |
| ANIM-12 | More motion presets | Wave, Slide out and Pop out, with the nine existing presets' settings and rules | Should (Phase 12) | ANIM-04, ANIM-10 | REQ-07 | SCR-03, SCR-08 | DEV-193 |
| TIME-10 | Ripple trim | Trim a clip's end edge and move the later clips of its track by the change | Should (Phase 12) | TIME-09 | REQ-07 | SCR-08 | DEV-194 |
| TIME-11 | Filter and search tracks | Show only the timeline rows that match a name or a type | Should (Phase 12) | TIME-02 | REQ-07 | SCR-08 | DEV-195 |

| ID | Acceptance criteria |
|---|---|
| ANIM-08 | 1. The graph draws the selected key's segment curve, and a step for Hold (`design/docs/INTERACTION_SPEC.md` §3.5). 2. Dragging a handle sets a custom ease within x 0 to 1 and y −0.5 to 1.5, as one undo step named "Change easing". 3. The drawn curve is the exact cubic through the handles. It agrees with the evaluator to 1e-6 at 100 sampled points for the named eases and for the custom curves tested. For curves whose x is nearly flat somewhere (for example x1 near 1 with x2 near 0) the evaluator's solver stops at x within 1e-7 and differs by more, by up to 3.8e-4 among the curves measured; the evaluator is not changed (owner, 2026-12-20). 4. Each handle can be moved by keyboard, and the number fields stay in step with the graph |
| TIME-08 | 1. Copy then paste puts the keys at the playhead with the same relative times, values and eases, as one undo step. 2. A pasted key replaces a key at the same tick; a property the target lacks is skipped and reported; a locked layer refuses; at most 500 keys per paste. 3. Scale in time (factor 0.1 to 10) keeps the first key fixed, snaps to frames, and refuses when two keys would meet or one would pass the start. 4. Undo restores a document equal to the original; redo reproduces the result. 5. The saved file holds only ordinary keys (no schema change) |
| ANIM-09 | 1. Picking Back in, Back out or Back in-out sets a custom ease with y inside −0.5 to 1.5 as one undo step, and the graph and fields show it. 2. Bake bounce and Bake elastic add ordinary keys between a key and its next and change the first key's ease, as one undo step; they refuse a Hold segment, a locked layer and a segment shorter than 12 frames, and insert at most 16 keys per segment and 500 per bake. 3. Values stay inside the property's limits. 4. The bounce bake is compared with the textbook curve at 100 sampled points and elastic likewise; the largest differences are recorded in the task. 5. The saved file holds only ordinary keys (no schema change) |
| CHAR-09 | 1. Copy pose records every part property of the selected rig layer at the playhead; paste writes keys at the playhead through `writePartProps`, as one undo step. 2. Rotation and scale limits apply; clamped values are reported. 3. Parts the target's rig lacks are skipped and counted; a paste where no part matches, and a locked layer, are refused with a message. 4. A neutral pose pasted over a moved part returns it. 5. At most 500 keys per paste; undo restores an equal document and redo reproduces the result. 6. The pose is not saved with the project; the saved file holds only ordinary keys |
| ANIM-10 | 1. Each preset bakes editable keys over its range as one undo step named after the preset. 2. Speed, loops and direction change the keys as documented per preset. 3. Applying a preset again at the same playhead gives the same keys. 4. Values stay inside the property's limits. 5. The camera and a locked layer are refused. 6. The Library preview and the baked keys come from one key table. 7. The saved file holds only ordinary keys |
| ANIM-11 | 1. The drawn curve equals the evaluator's value (`propAt`) at 100 evenly spaced ticks to 1e-6, for named eases, custom curves, Hold and the clamp outside the first and last key (POC-12-02). 2. Dragging a key point changes its time and value as one undo step; values are clamped to the property's limits and the camera's roll limit; no key moves before 0 or onto another key's tick; a locked layer refuses with the lock message. 3. Zoom and pan work on both axes with the pointer and with the keyboard; Fit frames the selected keys or all keys. 4. Every drag has a keyboard or field alternative, and each key point has a name and a value text. 5. Several properties show at once with the active property on its real axis (DEV-189). 6. Dragging a Bézier handle writes a custom ease inside x 0 to 1 and y −0.5 to 1.5 as one undo step; a segment whose two values are equal refuses a vertical drag with a message (DEV-189, subject to the UI proposal). 7. A selection of several keys moves together with the same checks (DEV-189). 8. Undo restores a document equal to the original and redo reproduces the result. 9. The saved file holds only ordinary keys (no schema change). 10. The time to compute and render a property of 100 keys is measured and recorded; the owner sets any budget from it |
| TIME-09 | 1. Ripple delete removes the selected clips and moves each later clip on the same track earlier by the removed length, as one undo step named "Ripple delete". 2. Close gap moves the later clips of a track earlier to meet the previous clip, as one undo step named "Close gap". 3. No clip starts before 0, overlaps another or runs past the project end; otherwise the action is refused with a message and nothing changes. 4. A locked layer refuses with the lock message. 5. Keys, audio and other tracks do not move, and the control says so (subject to Needs approval 4). 6. Undo restores a document equal to the original and redo repeats the result. 7. The saved file holds only ordinary clips (no schema change) |
| ANIM-12 | 1. Wave, Slide out and Pop out apply as editable keys over the chosen range, as one undo step named after the preset. 2. Speed, loops and direction change the keys as documented for each. 3. Values stay inside the limits (scale 0.01 to 10, opacity 0 to 1, ±1e9). 4. The camera and a locked layer are refused. 5. The Library preview and the baked keys come from one table. 6. Applying twice gives the same keys. 7. Only ordinary keys are saved (no schema change) |
| TIME-10 | 1. A ripple trim of a clip's end edge moves each later clip of the same track by the change in the clip's length, as one undo step named "Ripple trim". 2. The trimmed clip's length changes by the trim; a trim that would make it shorter than one frame is refused. 3. No clip starts before 0, overlaps another or runs past the project end; otherwise refused with a message: from the menu nothing changes, and a drag stays at its last valid position. 4. A locked layer refuses with the lock message. 5. Keys, audio and other tracks do not move, and the control says so. 6. Undo restores a document equal to the original and redo repeats the result. 7. No schema change; only ordinary clips are saved |
| TIME-11 | 1. Typing a name shows only the rows whose name contains it, ignoring case; clearing it shows all rows. 2. A type filter shows only that kind of row. 3. Hidden rows keep their clips, keys and selection; selection actions work as before. 4. The number of hidden rows is shown. 5. The filter is not saved and changes no document field. 6. The text box is reachable by keyboard and its state is announced |

## 12. Phase 13 additions (after the MVP)

Added on 2026-12-22, with the owner's approval of the Phase 13 slice 1 plan ([P13_SLICE1_PLAN.md](../05-development/tasks/P13_SLICE1_PLAN.md)). These rows are **not counted** in §9. Tier "Should (Phase 13)". Fixed rules make every choice; no AI model is involved, and AI-01 to AI-03 stay Deferred.

| ID | Feature | Description | Tier | Depends on | Requirement | Screen | Task |
|---|---|---|---|---|---|---|---|
| STORY-03 | Script with scenes and speakers | Read `Name: line` and `[Scene: …]` rows; give each speaker a character and a voice. Start an animation from a finished script | Should (Phase 13) | STORY-01, CHAR-01 | REQ-01, REQ-09 | SCR-05 | DEV-200 |
| STORY-04 | Staging from a script | Background, characters, entrances, camera cuts, captions and mouth movement by fixed rules, as editable data | Should (Phase 13) | STORY-03, CHAR-06, ANIM-04 | REQ-01 | SCR-05 | DEV-201 |
| STORY-05 | Script-to-animation screen (rule-based) | A four-step AI Studio that reviews and applies the staging | Should (Phase 13) | STORY-04 | REQ-01 | SCR-05 | DEV-202, DEV-203 |

| ID | Acceptance criteria |
|---|---|
| STORY-03 | 1. `Name: line` and `[…]` rows give scenes, speakers and lines, with line text unchanged. 2. A row that cannot be read is reported by number and nothing changes. 3. Each speaker is matched to one character of the project, and no two speakers to the same one. 4. Each speaker's lines use that speaker's voice, and a voice reference applies to that voice only. 5. The script is refused, with the reason, on a project with any layer besides the camera, or with audio clips other than generated voice audio |
| STORY-04 | 1. Background, characters, entrances, camera cuts, captions and mouths are ordinary editable data; no schema change. 2. One undo removes them and restores the earlier voice track and scene lengths. 3. The same input gives the same result apart from IDs. 4. The project passes validation. 5. Captions show only during their line and stay inside the frame; mouth keys fall only within that character's lines and end at rest. 6. A character without a mouth set gets a warning, not a failure |
| STORY-05 | 1. Four steps; a later step opens when the earlier ones are complete. 2. Nothing is staged before Apply, and Apply is one undo step. 3. When Apply is blocked, the reason is shown. 4. The screen says no AI model is used and shows no control without effect. 5. Keyboard reachable; progress is announced. 6. Leaving with unsaved script text asks first. 7. An MP4 of the four-line run exports and plays |

## 13. Phase 14 additions (after the MVP)

Added on 2026-12-23, with the owner's approval of the Phase 14 slice 1 plan ([P14_SLICE1_PLAN.md](../05-development/tasks/P14_SLICE1_PLAN.md)). These rows are **not counted** in §9. Tier "Should (Phase 14)". The person cuts and places joints by hand; no AI model is involved. CHAR-05 stays gated, and CHAR-08 and AI-04 stay Deferred.

| ID | Feature | Description | Tier | Depends on | Requirement | Screen | Task |
|---|---|---|---|---|---|---|---|
| CHAR-10 | Cut one drawing into parts | Frame a drawing, outline its parts and refine them with brushes; the original is kept | Should (Phase 14) | CHAR-02 | REQ-07, REQ-01 | SCR-04 | DEV-210, DEV-211 |
| CHAR-11 | Joints from clicks, and pose testing | Click where each part turns; the app builds the rig; try poses without saving | Should (Phase 14) | CHAR-10 | REQ-07 | SCR-04 | DEV-210, DEV-211 |
| CHAR-12 | Mouth preparation and arm gestures | A mouth set made from the drawing; Wave, Point and Talk as ordinary keys | Should (Phase 14) | CHAR-03, CHAR-11 | REQ-07 | SCR-04, SCR-08 | DEV-212 |
| CHAR-13 | Character package | Export a character as a folder and import it into another project | Should (Phase 14) | CHAR-01 | REQ-01, REQ-07 | SCR-04 | DEV-213 |

| ID | Acceptance criteria |
|---|---|
| CHAR-10 | 1. The original file is byte-identical afterwards. 2. At rest, the assembled parts match the framed source within 1 level per channel wherever the source is fully opaque and not erased, with no uncovered pixel; soft-edge pixels are counted and reported. 3. Every stroke and cut can be undone inside the tool, and Apply is one project undo step. 4. After save and reopen, parts can be cut and restored again. 5. Re-cutting keeps part IDs and animation keys. 6. Leaving with unapplied work asks first |
| CHAR-11 | 1. Placing or moving a joint does not move the picture at rest. 2. A part turns about its joint and its children follow. 3. A parent that would make a loop is refused with the reason. 4. Trying a pose changes nothing in the project. 5. Clicking a part in Rigging and in the editor selects the front-most part with a visible pixel there |
| CHAR-12 | 1. Wave, Point and Talk write ordinary keys, as one undo step each. 2. Keys respect rotation limits, and a clamped gesture says so. 3. Wave works with a whole arm and with an upper arm plus forearm. 4. Applying the same gesture again at the same place gives the same keys apart from IDs. 5. A mouth made here works in script staging without changes. 6. Preview and export show the same part at sampled points |
| CHAR-13 | 1. Export then import into another project gives the same picture at rest. 2. Importing twice gives two independent characters. 3. Each hostile case listed in the slice plan under DEV-213 is refused with a reason and leaves no file behind. 4. Export never overwrites. 5. Import is one undo step |

## 14. Phase 15 additions (after the MVP)

Added on 2026-12-24, with the owner's approval of the Phase 15 slice 1 plan ([P15_SLICE1_PLAN.md](../05-development/tasks/P15_SLICE1_PLAN.md)). These rows are **not counted** in §9. Tier "Should (Phase 15)". No AI model is involved. LIP-03 follows loudness only and does **not** satisfy LIP-01.

| ID | Feature | Description | Tier | Depends on | Requirement | Screen | Task |
|---|---|---|---|---|---|---|---|
| LIP-03 | Mouths follow the loudness of a voice clip | The mouth moves while the voice sounds and stays shut in silence, in AI Studio and on a chosen clip | Should (Phase 15) | CHAR-03, VOICE-04 | REQ-09 | SCR-08, AI Studio | DEV-221, DEV-222 |
| VOICE-09 | English dialogue lines handled as English | The language is taken from the line's text; English lines are saved, checked and split as English | Should (Phase 15) | VOICE-01 | REQ-09 | SCR-07, AI Studio | DEV-220 |

| ID | Acceptance criteria |
|---|---|
| LIP-03 | 1. On made tones, the mouth first opens within 1 frame of the sound's start and is shut no later than 1 frame after its end. 2. Every silence of 0.2 s or more shows a shut mouth, and no open stretch is longer than the set time. 3. The same sound and project give the same keys apart from IDs. 4. Keys are ordinary hold keys, written in one undo step. 5. Running it again changes only mouth keys inside the clip's time. 6. Preview and MP4 show the same mouth at sampled points. 7. The app never calls it lip sync |
| VOICE-09 | 1. A new or edited line in Latin letters without Khmer is saved as English, and a Khmer line as Khmer. 2. An English line shows no Khmer warning. 3. Long English text is split at sentence ends. 4. Khmer text is split exactly as before. 5. Existing takes stay ready |

## 15. Phase 16 additions (after the MVP)

Added on 2026-12-25, with the owner's approval of the Phase 16 slice 1 plan ([P16_SLICE1_PLAN.md](../05-development/tasks/P16_SLICE1_PLAN.md)). PROJ-07, PROJ-08 and ANIM-13 are **not counted** in §9; their tier is "Should (Phase 16)". PROJ-06 keeps its row in §2 and its tier (Could, MS-12). The owner agreed to build it before every Must feature meets its criteria; only its criteria are new here. No AI model is involved.

| ID | Feature | Description | Tier | Depends on | Requirement | Screen | Task |
|---|---|---|---|---|---|---|---|
| PROJ-07 | Save a scene or project as a template | Pictures, characters, text and movement are copied; voices never are | Should (Phase 16) | PROJ-03 | REQ-10 | SCR-03, SCR-08 | DEV-230, DEV-231 |
| PROJ-08 | Template library, export and import | A library folder the user chooses, a gallery, and sharing as a folder | Should (Phase 16) | PROJ-07 | REQ-10 | SCR-03, SCR-13 | DEV-230, DEV-231, DEV-234 |
| ANIM-13 | Caption style for text | One look for chosen text, without changing words or timing | Should (Phase 16) | ANIM-05 | REQ-07 | SCR-08 | DEV-233 |

PROJ-06 is built by DEV-230 and DEV-232.

| ID | Acceptance criteria |
|---|---|
| PROJ-06 | 1. With the words unchanged, the new project shows the same picture as the template's source at sampled frames. 2. It opens, saves, reopens and exports with the library folder moved away. 3. It has its own project ID, and the template's size and rates. 4. Khmer words typed into a Latin text are drawn with the Khmer font. 5. The template's files are byte-identical afterwards. 6. A failed creation leaves no folder |
| PROJ-07 | 1. The source project's files and undo history are unchanged. 2. A scene saved as a template shows the same picture as that scene at every sampled frame, including movement that crosses its edges. 3. The template holds no voice, line, take, generated recording or path. 4. Every file copied is named before saving. 5. A failed save leaves nothing in the library |
| PROJ-08 | 1. The gallery works with no project open, and its counts come from data. 2. A template exported and imported into an empty library makes a project with the same picture. 3. Each refused case listed under DEV-234 gives a reason and leaves no file. 4. Export never overwrites. 5. A damaged template is shown as damaged and does not hide the others. 6. Delete can be undone, then goes to the Trash |
| ANIM-13 | 1. Words, line breaks and timing are unchanged. 2. It is one undo step. 3. At the caption's start, the text is inside the picture at every tested camera zoom. 4. Skipped layers are counted, with the reason. 5. Preview and MP4 show the same at sampled points |

## 16. Phase 16A additions (after the MVP)

Added on 2026-12-25, with the owner's approval of the Phase 16A step 1 plan ([P16A_SLICE1_PLAN.md](../05-development/tasks/P16A_SLICE1_PLAN.md)). They are **not counted** in §9; their tier is "Should (Phase 16A)". Values marked [A] in the plan are assumptions. No AI model is involved.

| ID | Feature | Description | Tier | Depends on | Requirement | Screen | Task |
|---|---|---|---|---|---|---|---|
| ASSET-05 | Bring in files and folders | Drop files or a folder, or choose a folder; copies are found and every refused file is reported | Should (Phase 16A) | ASSET-01 | REQ-10 | SCR-03, SCR-08 | DEV-240 |
| ASSET-06 | Sort pictures into a character | Choose what each picture is (expression, mouth shape, pose or body part), correct it later, and filter pictures by use | Should (Phase 16A) | ASSET-05, CHAR-03, CHAR-04 | REQ-01, REQ-07 | SCR-03, SCR-04 | DEV-241 |
| ASSET-07 | Clear plain backgrounds from many pictures | A fixed colour rule, not AI, with a before and after view; originals are kept | Should (Phase 16A) | ASSET-05 | REQ-01 | SCR-03 | DEV-242 |
| CHAR-14 | Character library | Save a character once and add it to any project as a copy | Should (Phase 16A) | CHAR-13; DEV-230's library folder | REQ-01, REQ-10 | SCR-04, SCR-13 | DEV-243 |

| ID | Acceptance criteria |
|---|---|
| ASSET-05 | 1. Dropped files and a chosen folder import the same way as the file dialog. 2. The page never receives a path. 3. Every file not imported is named or counted, with the reason; none is lost silently, at 200 files or any other number. 4. An exact copy is not stored twice unless you ask. 5. Links, and folders inside the folder, are not followed. 6. Stop keeps what is in, and one undo removes the whole import. 7. The source files are byte-identical afterwards |
| ASSET-06 | 1. The label you choose is the one saved, whatever the order of the pictures. 2. Nothing is applied from a suggestion alone. 3. Replacing a picture keeps the timeline's keys. 4. It is one undo step. 5. The filter counts match the project. 6. AI Studio uses a mouth set made this way without changes |
| ASSET-07 | 1. The original file is byte-identical afterwards. 2. On test pictures with a known shape, no pixel of the shape is cleared and no edge-joined background is left, at the default settings. 3. Pictures it cannot clear are refused with a reason. 4. One undo restores every use of the originals. 5. The cut-out tool never deletes a cleared picture. 6. Preview and MP4 show the cleared picture the same at sampled points |
| CHAR-14 | 1. A character added from the library shows the same picture at rest as the one saved. 2. Editing it in a project leaves every library file byte-identical. 3. A project opens and exports with the library folder moved away. 4. Every hostile case refused for CHAR-13 is refused here too, and leaves no file. 5. Nothing in the library is overwritten. 6. Delete can be undone, then goes to the Trash |

## 17. Phase 16C additions (after the MVP)

Added on 2026-12-25, with the owner's approval of the acting moves plan ([P16C_ACTING_MOVES_PLAN.md](../05-development/tasks/P16C_ACTING_MOVES_PLAN.md)). They are **not counted** in §9; their tier is "Should (Phase 16C)". Values marked [A] in the plan are assumptions. No AI model is involved. Walking with legs (CHAR-17) is only proposed in that plan.

| ID | Feature | Description | Tier | Depends on | Requirement | Screen | Task |
|---|---|---|---|---|---|---|---|
| CHAR-15 | Blink, breathe, and an arm that lowers again | Moves written as ordinary keys, between and beside the user's own | Should (Phase 16C) | CHAR-03, CHAR-12 | REQ-07 | SCR-08 | DEV-262 |
| CHAR-16 | Walk with pictures | Two or more pictures change over each step while the character moves; the feet slide a little | Should (Phase 16C) | CHAR-03, CHAR-12 | REQ-07 | SCR-08 | DEV-262 |

| ID | Acceptance criteria |
|---|---|
| CHAR-15 | 1. Blink changes the picture only during a blink. Every key for another picture, and every closed stretch longer than 0.4 s, is kept. 2. Two characters given Blink at the same moment have first blinks at least 5 frames apart, and their lists of times differ. 3. While breathing, the lowest point of the character moves no more than 0.5 px at 1080p, up-down and sideways, when nothing else moves it. 4. Point with "Lower again" ends within 0.1° of the pose it started from. No part goes past its rotation limit, also in the overshoot. 5. Wave, Talk, and Point with "Level" and "Stay up" give the same keys as before |
| CHAR-16 | 1. The pictures change in the chosen order, and afterwards the picture that was set before the walk ends returns; walk pictures and blinks do not count. 2. The walk ends within 1 px of the asked distance on the canvas, also in a scaled group |

For both: ordinary keys, one undo step, and the same settings give the same keys apart from IDs. The project passes today's format check unchanged. Preview and MP4 show the same picture at sampled frames. The owner judges the movement natural on a real character, recorded apart from the test results.

## 18. Build from a plan (after the MVP)

Added on 2026-12-25, with the owner's approval of the plan ([BUILD_FROM_PLAN_PLAN.md](../05-development/tasks/BUILD_FROM_PLAN_PLAN.md)). They are **not counted** in §9; their tier is "Should (after Project 02)". Values marked [A] in the plan are assumptions. No AI model is involved: a plan is text that you paste, and AI-01 to AI-03 stay Deferred.

| ID | Feature | Description | Tier | Depends on | Requirement | Screen | Task |
|---|---|---|---|---|---|---|---|
| STORY-06 | A story plan, checked against the project | A closed list of shots and actions as text, a check that names the shot and action, and a list of what the project offers | Should (after Project 02) | STORY-03, CHAR-15, CHAR-16 | REQ-01 | SCR-05 | DEV-280 |
| STORY-07 | Build an animation from a plan | Shots, poses, shown pictures, movement, voices, captions, framing and sound as ordinary layers and keys, in one undo step | Should (after Project 02) | STORY-04, STORY-06 | REQ-01 | SCR-05 | DEV-281, DEV-283 |
| STORY-08 | Plans in AI Studio | The four steps also take a plan and list its shots in plain words | Should (after Project 02) | STORY-05, STORY-07 | REQ-01 | SCR-05, SCR-07 | DEV-282 |
| STORY-09 | Read an animation prompt | Fixed rules turn an English prompt and the list of pictures into steps; every part is shown as understood, changed or not possible | Should (after the MVP) | STORY-06 | REQ-01 | SCR-05 | DEV-284 |
| STORY-10 | Weather, a following camera, using objects | Rain, snow, smoke, fog and dust made by the app; a camera that follows; a person who opens a door | Should (after the MVP) | STORY-07 | REQ-01 | SCR-05 | DEV-285 |
| STORY-11 | From prompt to video | Import, type, Generate Animation, correct, preview, export | Should (after the MVP) | STORY-07, STORY-09, STORY-10 | REQ-01 | SCR-05, SCR-07 | DEV-286, DEV-287 |
| STORY-12 | A Paper puppet style | A second style for prompt animations: still camera, quick cuts, small stepped breath, poses that change at once, words above the speaker | Should (after the MVP) | STORY-07, STORY-09, STORY-11 | REQ-01 | SCR-05 | DEV-288 |

| ID | Acceptance criteria |
|---|---|
| STORY-06 | 1. A plan with an unknown field or action, or that breaks a rule above, is refused with the shot and action number, and nothing changes. 2. The project list names every action, person, picture, place and sound that a plan may use. For each person, it names only the actions that person can do. 3. Text over the size limit is refused before it is read as a plan. Text that is not a plan is refused with a reason |
| STORY-07 | 1. The same plan and recordings give the same layers and keys, apart from IDs. 2. The result passes the project check with no format change. One undo removes all of it. 3. Every frame shows exactly one place, and it covers the whole canvas in every zoom and pan. Captions do not move on the canvas meanwhile. 4. Every caption starts within one frame of its voice. Mouths follow the sound with the rules a script uses today. 5. A project that would not pass the check is never built; the reason names the shot. 6. Preview and MP4 show the same picture at sampled frames, also in the middle of a zoom and of a fade. 7. A 40-shot plan is built within 2 s on your Mac. 8. On your Mac, a one-minute story with two people, two places, a close-up, a zoom, a fade, music and captions becomes an MP4 with no key made by hand. Your judgement of it is recorded apart from the test results. 9. Every `pose` is visible from its exact frame, in Preview too. A person's feet stay on one line in every pose whose picture has the same size, in every framing. 10. A numbered series plays in order without a gap, and ends with its shot at the latest |
| STORY-08 | 1. A script still works as today, with the same result. 2. Nothing is built before Apply to project. When a step is blocked, the reason is shown. 3. Everything in the plan's `missing` list is shown before you build. 4. Sync on the Voiceover screen asks first when it would move a voice or change a shot's length under an animation. 5. Leaving AI Studio and returning, or Save As, keeps the plan text, the choices and the options. After closing and reopening a project whose lines came from a plan, AI Studio asks for the plan and does not treat the lines as a script. 6. Every control works with the keyboard |
| STORY-09 | 1. On at least 30 prompts that were not used to write the rules, at least 90 % of the requests are right, and at most 2 % are wrong without a mark. The owner writes or chooses at least 10 of the prompts [A]. 2. Every part of a prompt is shown as understood, changed or not possible. Nothing disappears. 3. Without internet, and with the voice model not installed, it works the same. The same prompt and pictures give the same steps. 4. A new movement word can be added in one place, without a change in the reader's code |
| STORY-10 | 1. Rain, snow, smoke, fog and dust run to the end of the scene without a visible jump, and need no picture from you. 2. The camera follows a walking person and never shows the edge of the background. 3. A door opens on the frame when the person reaches it. Without the two pictures, it is refused with the reason. 4. A project stays under the size limits of BUILD_FROM_PLAN_PLAN |
| STORY-11 | 1. Your door example becomes an MP4 with no key made by hand, and so do two stories with other people, places and actions. 2. Preview and MP4 show the same picture at sampled frames, also during rain, a zoom and a shake. 3. A character's pictures are never changed, and its size stays the same in a scene unless the prompt asks for a change. 4. Scripts work as today. One undo removes the whole animation. The result can be edited in the timeline |
| STORY-12 | 1. With Soft film, the same prompt, pictures and recordings give the same layers, keys and sounds as before this task, apart from IDs. 2. With Paper puppet, the clips of two spoken lines in neighbouring shots, with nothing else between them and no fade, are at most 0.35 s apart, at 24, 25, 30 and 60 frames a second. 3. The picture is still in every shot for which the prompt asks no camera move and no shake. 4. The feet of a person who stands stay on one line during breathing and pose changes, when the pictures have the same size. A new pose is complete on its first frame. Two people do not breathe at the same moment. 5. The words of a visible speaker start within one frame of the voice, are completely inside the picture, and do not cover that speaker's face, in wide, medium and close shots, also with a line of 120 characters. The narrator's words follow the switch. 6. Preview and MP4 show the same picture at sampled frames, with a breath, a pop and words above a speaker among them. 7. A 40-shot plan is still built within 2 s on your Mac, and stays below the size limit for a project. 8. The controls work with the keyboard, and one undo removes the whole animation. |

Since 2026-12-25 a typed prompt takes the place of a pasted plan ([PROMPT_TO_ANIMATION_PLAN.md](../05-development/tasks/PROMPT_TO_ANIMATION_PLAN.md)): of STORY-08, only criteria 4 and 6 still count, in DEV-286.

"A rule above" in STORY-06 means the plan's section "What the check refuses".

## Change history

| Date | Change |
|---|---|
| 2026-12-11 | Created in Phase 5 |
| 2026-12-11 | Checkpoint 1: STORY-01 confirmed as Should; lead adjustments and DQ-13, DQ-14, DQ-17, PQ-07, PQ-10 marked as decided by the owner |
| 2026-12-12 | Phase 8: AI-01 and AI-02 moved from Should to Deferred (owner, after TE-04 FAIL); §9 recounted; SYS-11 covers macOS (owner added macOS); AI-01, AI-02 milestone MS-13 (Phase 8 review) |
| 2026-12-14 | DQ-21 and PQ-08 marked settled (M8 plan, DD-21 and DD-22) |
| 2026-12-20 | §11: ANIM-08 and TIME-08 added as Phase 12 additions (owner approval of the slice 1 plan); the MVP counts in §9 are unchanged |
| 2026-12-20 | §11: ANIM-08 criterion 3 restated by the owner after DEV-183 measured the evaluator's solver (differs from the exact curve by up to 3.8e-4 on some steep curves); the evaluator is not changed |
| 2026-12-20 | §11: ANIM-09, CHAR-09 and ANIM-10 added as Phase 12 additions (owner approval of the slice 2 plan); the MVP counts in §9 are unchanged |
| 2026-12-20 | §11: ANIM-09 criterion 2 reworded during DEV-184: no key lies between a key and its next, so a bake adds keys and never replaces any; it also changes the first key's ease. Confirmed by the owner at DEV-184 completion, 2026-12-20 |
| 2026-12-20 | §11: ANIM-11 added as a Phase 12 addition (owner approval of the slice 3 plan); the MVP counts in §9 are unchanged |
| 2026-12-20 | §11: ANIM-11 criterion 10 reworded (owner, DEV-188 UI proposal approval): a recorded measurement, no threshold |
| 2026-12-20 | §11: TIME-09 and ANIM-12 added as Phase 12 additions (owner approval of the slice 4 plan); the MVP counts in §9 are unchanged |
| 2026-12-22 | §11: TIME-10 and TIME-11 added as Phase 12 additions (owner approval of the slice 5 plan); the MVP counts in §9 are unchanged |
| 2026-12-22 | §11: TIME-10 narrowed to the end edge (description and criterion 1), and criterion 3 states what a refused drag does (owner, DEV-194 UI proposal approval) |
| 2026-12-22 | §12: STORY-03 to STORY-05 added as Phase 13 additions (owner approval of the Phase 13 slice 1 plan); the MVP counts in §9 are unchanged |
| 2026-12-22 | §12: STORY-03 criterion 5 also refuses audio clips other than generated voice audio (DEV-200; stricter than the approved plan, for the owner to confirm with the completion approval) |
| 2026-12-22 | §12: the owner approved DEV-200 as complete, including the stricter STORY-03 criterion 5 |
| 2026-12-23 | §13: CHAR-10 to CHAR-13 added as Phase 14 additions (owner approval of the Phase 14 slice 1 plan); the MVP counts in §9 are unchanged |
| 2026-12-24 | §14: LIP-03 and VOICE-09 added as Phase 15 additions (owner approval of the Phase 15 slice 1 plan); the MVP counts in §9 are unchanged |
| 2026-12-25 | §15: PROJ-07, PROJ-08 and ANIM-13 added as Phase 16 additions, and criteria for PROJ-06 (owner approval of the Phase 16 slice 1 plan); the MVP counts in §9 are unchanged |
| 2026-12-25 | §16: ASSET-05 to ASSET-07 and CHAR-14 added as Phase 16A additions (owner approval of the Phase 16A step 1 plan); the MVP counts in §9 are unchanged |
| 2026-12-25 | §17: CHAR-15 and CHAR-16 added as Phase 16C additions (owner approval of the acting moves plan); the MVP counts in §9 are unchanged |
| 2026-12-25 | §18: STORY-06 to STORY-08 added (owner approval of the plan to build an animation from a plan); the MVP counts in §9 are unchanged |
| 2026-12-25 | §18: STORY-09 to STORY-11 added (owner approval of the prompt-to-animation plan); STORY-08 mostly replaced; the MVP counts in §9 are unchanged |
| 2026-12-26 | §18: STORY-12 added (owner approval of the Paper puppet plan); the MVP counts in §9 are unchanged |
