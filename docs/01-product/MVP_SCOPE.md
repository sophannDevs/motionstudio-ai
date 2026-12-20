# MVP scope

This document sets what the first release contains, what it leaves out, and how a Should feature earns its place. It also defines the end-to-end scenario that proves the MVP works, and it lists the scope risks and the open product questions.

- **Status:** DRAFT. The tier lists in §2 follow the owner's decisions of 2026-12-11 (option A) and 2026-12-12 (rows 7 to 10). Everything else is proposed.
- **Responsible role:** Product Manager · **Approver:** project owner · **Date:** 2026-12-11
- **Related:**
  - [PRODUCT_VISION.md](PRODUCT_VISION.md) · [PRD.md](PRD.md) · [FEATURES.md](FEATURES.md)
  - [POC_PLAN.md](../05-development/POC_PLAN.md) (the gates) · [ROADMAP.md](../05-development/ROADMAP.md)
  - [ACCEPTANCE_CRITERIA.md](../06-quality/ACCEPTANCE_CRITERIA.md)

## 1. Owner decisions (2026-12-11)

| # | Decision | Effect on scope |
|---|---|---|
| 1 | **MVP = option A.** Must, Should, Could and Deferred lists as in §2 | §2 |
| 2 | **Two hardware tiers.** Minimum is the development machine's class: Intel Core i7-1355U, integrated Intel graphics, 16 GB RAM, no NVIDIA GPU; full editing and export, AI only where the CPU allows. Recommended: an NVIDIA GPU with 8 GB VRAM (RTX 4060 Laptop class) | Every Must feature runs on both tiers. A Should feature may be limited to the recommended tier if its gate shows that |
| 3 | **Characters:** static images and cut-out characters (part images, pivots, parenting, part swaps). Skeletal rigs, IK and auto-rig are Deferred | REQ-07 AC4 is outside the MVP (§3) |
| 4 | **Voice:** English is the Should target; Khmer and Korean voice are gated by TE-05. Khmer and Korean **text** is Must | VOICE-06 has its own gate |
| 5 | **Process:** branch `docs/product-specification`; three checkpoint commits, each asked first | — |
| 6 | **Checkpoint 1 (same day):** PQ-07, PQ-10 to PQ-14 and ten design questions decided as recommended (§7; `design/docs/DESIGN_DECISIONS.md` DD-01 to DD-13). Accessibility (FR-18) is Must. EXPORT-05 and SYS-08 are Must. Scene segments (STORY-01) are Should | §2, §7 |

**Owner decisions of 2026-12-12 (Phase 8, after the proof of concept):**

| # | Decision | Effect on scope |
|---|---|---|
| 7 | **AI Director deferred.** TE-04 failed its gate (37 of 72 valid plans, 51.4 % against 95 %). AI-01 and AI-02 move from Should to Deferred. The closed command schema and validator stay in the architecture, because manual edits and undo use the same command layer | §2; DEC-033 |
| 8 | **Gate outcomes confirmed.** The §5 "If it fails" rules apply as written: voice generation (VOICE-01 to VOICE-06), background removal (CHAR-05), lip sync (LIP-01, LIP-02) and model management (MODEL-01 to MODEL-03) are absent until their gates pass. Fallbacks: imported audio, user-supplied transparent PNGs, hand-keyed mouth shapes | §5; [§5.1](#51-gate-status-after-phase-7-2026-12-12) |
| 9 | **macOS added to the MVP platforms.** Every Phase 7 result is from macOS (Apple silicon). Windows stays in scope; its platform-specific decisions wait for the B-05 and B-06 machines. The owner confirmed on 2026-12-12 that macOS is added, not swapped for Windows | §2 "Not in the MVP"; FR-22; DEC-032 |
| 10 | **Decisions stay PROPOSED** until tier validation exists; the owner's position is recorded in the decision log | DECISION_LOG |

Whether an NVIDIA machine will be available for the proof of concept is open (PQ-01 in [PRODUCT_VISION.md](PRODUCT_VISION.md) §11).

## 2. Scope by tier

Counted by a script over [FEATURES.md](FEATURES.md) on 2026-12-11: 87 features; recounted on 2026-12-12 after decision 7 (FEATURES §9). A dagger (†) marks a tier the product manager proposed, because the owner's lists do not name the item; each is open for review.

| Tier | Count | Features |
|---|---|---|
| **Must** | 45 | PROJ-01 to PROJ-05 · ASSET-01 to ASSET-03 · CHAR-01, CHAR-02, CHAR-03, CHAR-07 · ANIM-01 to ANIM-05, ANIM-07 · CAM-01, CAM-02 · TIME-01 to TIME-06 · AUDIO-01, AUDIO-02 · EXPORT-01 to EXPORT-05 · MODEL-04† · TASK-01 to TASK-03 · SYS-01 to SYS-06, SYS-08, SYS-11† |
| **Should** (gated) | 18 | CHAR-04†, CHAR-05, CHAR-06† · STORY-01 · AUDIO-03† · VOICE-01 to VOICE-06 · LIP-01, LIP-02 · MODEL-01 to MODEL-03 · SYS-07†, SYS-09† |
| **Could** | 14 | PROJ-06 · ASSET-04† · ANIM-06† · CAM-03† · TIME-07 · STORY-02 · AUDIO-04† · VOICE-07† · SUB-01 to SUB-03 · FX-01, FX-02 · EXPORT-06† |
| **Deferred** | 10 | CHAR-08 · AUDIO-05† · VOICE-08 · AI-01, AI-02 (decision 7) · AI-03, AI-04 · SUB-04 · MODEL-05 · SYS-10† |

**In plain terms, the MVP lets a user:**
- create a project, import images and audio, and build static or cut-out characters;
- animate layers and the camera with keyframes and motion presets, add Khmer, Korean or English text, and edit audio;
- preview, set a range and export an MP4;
- save, autosave and recover, with undo for every edit;
- use real task progress, notifications, shortcuts and navigation.

If their gates pass, it adds local English voice, lip sync, background removal and model management. The AI Director is Deferred (decision 7).

**Not in the MVP:**
- the script-to-animation wizard and image or video generation;
- voice cloning;
- skeletal rigs, IK and auto-rig;
- speech-to-subtitles and translation;
- cloud AI;
- light theme and interface translation;
- Linux. (macOS joined the MVP on 2026-12-12, decision 9.)

### 2.1 Rules that keep the scope honest

- **No silent expansion.** A feature moves to a higher tier only with the owner's approval, recorded in this document's change history.
- **Gated means absent.** A Should feature whose gate failed is not shipped and is not shown as available. Where the design shows its control, the control is disabled with a reason ([INTERACTION_SPEC.md](../02-design/INTERACTION_SPEC.md) §1).
- **Could is opportunistic.** Could features are built only after every Must feature meets its criteria, and only with the owner's approval.
- **Deferred items keep their design.** The approved design for them stays in `design/` unchanged.

## 3. Requirement criteria outside the MVP

The requirement texts are not changed; this table records which criteria the MVP does not meet, and why. Line numbers refer to [PRODUCTION_HANDOFF_REQUIREMENTS.md](../../design/docs/PRODUCTION_HANDOFF_REQUIREMENTS.md). Changing a requirement's text is a design-docs decision for the owner.

| Requirement | Criterion or clause | Why it is outside the MVP | Covered later by |
|---|---|---|---|
| REQ-01 | AC1, the Storyboard and AI Studio parts; AC4 (review notes) (lines 48, 51) | Those screens are Could or Deferred (RA-04) | STORY-02, AI-03, TIME-07 |
| REQ-05 | AC3 as written (the auto-rig example) | Auto-rig is Deferred; the criterion is reworded per RA-10. It is read as: every failed task's Fix link is a typed route that opens its owning screen, tab and item (`app/src/shared/nav/routes.ts`, checked by `parseRoute` in main and the renderer). No MVP task fails in Rigging, so the Rigging target is not built (owner, MG-2 plan question 6 (a), 2026-12-18; DEV-111) | CHAR-08 |
| REQ-07 | AC4 (arm IK, line 181); sprite sheets and skeletal rigs in the character support line (line 173) | Owner decision 3 | CHAR-08 |
| REQ-07 | AC1 on the minimum tier | The criterion names the recommended hardware; minimum-tier targets come from TE-03 (RA-12) | [PERFORMANCE.md](../06-quality/PERFORMANCE.md) |
| REQ-07 | Motion-path display, in the keyframe model of the expected behaviour (line 172); FEATURES ANIM-03 and PRD FR-07 | Not built. ANIM-03 AC1 is read as the easing criterion it states (every easing type interpolates as specified), which the evaluator tests meet; owner, 2026-12-16 (DEV-161) | Not scheduled |
| REQ-06 | AC4 (line 160) for an asset that is in use: "restores the asset and its uses exactly" (ASSET-03 AC3) | Deleting an asset that a layer, clip, audio clip or character uses is refused with a message, so no delete removes uses. ASSET-03 AC3 is read as met by that refusal and by Undo restoring an unused asset exactly; owner, 2026-12-16 (DEV-161) | Not scheduled |
| REQ-05 | AC2 as written (line 136): "From AI Studio step 3, clicking any Workflow bar step shows 'Leave AI Studio?'" | AI Studio is Deferred. AC2 is tested as a leave guard on MVP screens (Q-04, owner, 2026-12-16). The New project and New character dialogs with edits block any router navigation, Back included, and ask "Leave …?" with Stay and Leave; Stay keeps the edits. While such a modal is open, the Workflow bar, the header and the palette cannot be reached, so a test guard on the editor shows that each source (Workflow bar, header, palette, Back, project menu) passes through the same guard (DEV-056, `app/test/dom/nav.test.tsx`) | AI-03 |
| REQ-05 | AC4 (line 138) read for a desktop app: "reloading the window" | Reloading restores the route from the URL; a relaunch follows "On launch" and does not restore it (Q-04, owner, 2026-12-16; DEC-048). After a crash reload no project is open, so a restored editor route shows "No project is open" until the recovery offer reopens the project | Not scheduled |
| REQ-12 | SYS-06 AC3 (FEATURES §8; REQ-12 AC3, DQ-24): grapheme-aware text metrics give "the same result wherever they are used" | Voice and Subtitles, the other places that would measure text, are not in the MVP. AC3 is read as one shared text measure: the editor, Preview, Characters and the export window size text with `stage/textMetrics.ts` `measureText` (Q-04 and DQ-24, owner, 2026-12-16; DEV-161, `app/test/unit/textMeasure.test.ts` and `app/test/dom/textMeasure.test.tsx`). Grapheme-aware metrics on a real canvas are not tested yet (stage C) | SUB-01, VOICE-01 when they are built |
| REQ-08 | AC5 (paid-request confirmation); the cloud, Whisper, MediaPipe and image-generation parts of the expected behaviour | Cloud and those runtimes are Deferred | MODEL-05, SUB-04, CHAR-08, AI-04 |
| REQ-09 | AC2 (cloning with consent) | Cloning is Deferred | VOICE-08 |
| REQ-08 | The AI Director and structured-plan part of the expected behaviour (line 195) | Deferred (decision 7, TE-04 FAIL) | AI-01, AI-02 |
| REQ-08 | AC2 (background removal, line 201); AC4 and the model-manager behaviour (line 203); the voice and cutout parts of AC1 and AC3 | Gates not passed (decision 8); returns with CHAR-05 or MODEL-01 to MODEL-03 | CHAR-05, MODEL-01 to MODEL-03 |
| REQ-09 | AC1 and AC3 (lines 222, 224) and AC4 for every language while no voice gate has passed | Gates not passed (decision 8); imported audio and hand-keyed mouths instead | VOICE-01 to VOICE-06, LIP-01, LIP-02 |
| REQ-09 | AC4 for any language that fails TE-05 | Language gate | VOICE-06 |
| REQ-10 | AC1, the subtitle, voice-take and review-note items | Those features are Could or Should; the criterion is re-run as each lands (RA-20) | SUB-01, VOICE-03, TIME-07 |
| REQ-11 | AC1's burnt-in subtitles clause; AC2 (9:16 reframing); formats other than MP4 | Could (RA-18) | SUB-02, EXPORT-06 |

## 4. End-to-end acceptance scenario

This scenario proves the MVP on real data. It runs on **both hardware tiers**, with a purpose-made fixture pack (MR-10), and takes about 15 s of video (450 frames at 30 fps). Thresholds marked "from TE-xx" are set when that experiment reports; until then the step records the measured value without a pass mark.

**Fixture pack:**
- 1 background PNG;
- 2 cut-out characters, with at least 5 part PNGs each, plus mouth and expression parts;
- 2 English dialogue WAV files;
- 1 unsupported file;
- one Khmer line and one Korean line of text.

**Steps:**
1. **Create.** Create a 1920×1080, 30 fps, 48 kHz project.
   - Its folder and `project.json` exist, and the header shows Saved.
   - After a relaunch the project is in Recent projects. (PROJ-01 to PROJ-03)
2. **Import.** Import the fixture pack.
   - Supported files show thumbnails or durations and are copied under `assets/`.
   - The unsupported file is rejected with a message naming it. (ASSET-01, ASSET-02)
3. **Characters.** Build both cut-out characters.
   - Each has at least 5 parts, pivots, at least 2 parent-child links, 2 expressions and 2 mouth shapes.
   - Rotating a parent turns its children about the pivot.
   - Add both characters to the scene. (CHAR-01 to CHAR-03, CHAR-07)
4. **Text.** Add a text layer with the Khmer line and the Korean line.
   - Neither shows missing glyphs or broken clusters on the canvas or in the exported frame.
   - The check uses a reference image and a native reader. (ANIM-05, SYS-06)
5. **Animate.** Give each character at least 3 position keys with ease in-out, and one motion preset.
   - At 3 random times the inspector shows the evaluated value.
   - Scrub time is recorded against the target from TE-03. (ANIM-03, ANIM-04)
6. **Camera.** Over at least 3 s, add a pan, a zoom from 100 % to 150 % and a rotation within −15° to 15° (`design/docs/INTERACTION_SPEC.md:165`).
   - Camera view shows the framing. (CAM-01, CAM-02)
7. **Dialogue.**
   - *If the voice gate passed:* generate English voice for 2 lines, with progress per line, and check that Stop works.
   - *Otherwise:* use the imported WAV files.
   - Either way, the clips go to the Voiceover track. Each starts within 1 frame of the intended time and plays in sync in the editor and in Preview.
   - *If the lip-sync gate passed:* auto lip sync keys both clips, and one key is edited. *Otherwise:* key the mouth shapes by hand. (VOICE-02, VOICE-04, LIP-01, LIP-02)
8. **Edit.** With snapping on, trim one clip and split another with S. Then drag one character above the other in Layers.
   - The canvas order and the track order both change, and one Ctrl+Z restores both. Redo works.
   - After Split is rebound to Ctrl+B in Settings, S no longer splits. (TIME-01, TIME-02, TIME-05, SYS-03)
9. **Range.** Set I at 00:03:00 and O at 00:12:00.
   - Preview loops that range.
   - Export opens with Custom range 00:03:00–00:12:00.
   - Alt+X resets Export to Entire project. (TIME-04, EXPORT-03)
10. **Save and recover.** Press Ctrl+S, quit and reopen: everything is restored.
    - Make an edit, kill the process and relaunch.
    - Recovery is offered, and the restored state is at most one autosave interval old. (PROJ-03, PROJ-04)
11. **Export.** Export H.264 MP4 at 1080p30.
    - The editor task popover and the Export Manager show the same name, status and progress.
    - Cancelling at about 50 % removes the partial file.
    - Restarting the export completes it, and a toast appears. (EXPORT-01 to EXPORT-04, TASK-01, TASK-03, SYS-04)
12. **Verify the output.**
    - The file plays, and measures 1920×1080, 30 fps and 15 s ± 1 frame.
    - Audio is present and in sync within 1 frame at both dialogue starts.
    - The Khmer and Korean text is legible, and the camera move is visible.
    - Record the wall-clock export time on each tier; the pass threshold comes from TE-07.

**The scenario passes** when every step passes on both tiers, and [TEST_PLAN.md](../06-quality/TEST_PLAN.md) holds the evidence: screenshots, logs, the exported file and its probe report.

**macOS notes (DEV-034, the owner's answers of 2026-12-19; also in the DEC-032 note).**
- **Tier:** no macOS minimum hardware is named. "Both tiers" is read as Windows tiers plus the owner's Mac (Apple silicon) as the development and recommended machine; macOS performance stays "recorded, not passed".
- **Shortcuts:** on macOS, Cmd takes the place of Ctrl in steps 8 to 10 and everywhere else REQ-04 and SYS-03 name Ctrl, with no extra macOS-only shortcuts. The exact map is [INTERACTION_SPEC.md](../02-design/INTERACTION_SPEC.md) §9.1 (PROPOSED; the code does not follow it yet).
- **Scenario run:** recorded on the owner's Mac with the packaged build. The run of 2026-12-18 was a development-build run and stays labelled so.

## 5. Gates for Should features

A Should feature enters the build only if its experiment passes ([POC_PLAN.md](../05-development/POC_PLAN.md)). The pass criteria below are PROPOSED. They must be agreed before the experiment runs, so that a result cannot be judged after the fact.

| Features | Gate | Proposed pass criteria | If it fails |
|---|---|---|---|
| AI-01, AI-02 | TE-04 | At least 95 % of plans for the fixed prompt set validate against the command schema. Median plan time is within a limit the owner sets for each tier. On the minimum tier the model runs on the CPU | Not shipped. If only the minimum tier fails, ship on the recommended tier only (FR-20) |
| CHAR-05 | TE-06 | Masks of acceptable quality on at least 80 % of a 20-image character set (rated by the owner). Time per image within the agreed limit on the minimum tier. No non-commercial model can be reached | Not shipped. Users supply transparent PNGs |
| VOICE-01 to VOICE-05 | TE-05 (English) | A listening test on the fixture lines meets an agreed rating. Generation time per line is within the agreed limit on each tier. The voice's licence allows commercial use | Not shipped. Users import recorded audio (UF-07) |
| VOICE-06 | TE-05 (Khmer, Korean) | Native listeners rate intelligibility and naturalness at or above the agreed threshold, for each language | That language is unavailable. Research found no commercially usable local Khmer voice for the minimum tier (PQ-13) |
| LIP-01, LIP-02 | TE-13 | Mouth cues fall within ±1 frame of a hand-labelled reference for an agreed share of cues, for English at least | Not shipped. Mouth shapes are keyed by hand |
| MODEL-01 to MODEL-03 | Needed by any gated feature above | Hardware values match the operating system's own tools on both tiers. Download, resume and checksum tests pass | Shipped only with a gated feature that needs them |
| CHAR-04, CHAR-06, STORY-01, AUDIO-03, SYS-07, SYS-09 | None (capacity) | The milestone has capacity after its Must work | Moved to Could |

### 5.1 Gate status after Phase 7 (2026-12-12)

Evidence: [POC_READINESS_REPORT.md](../POC_READINESS_REPORT.md). The owner confirmed these outcomes (decision 8).

| Features | Gate result | Outcome now |
|---|---|---|
| AI-01, AI-02 | TE-04 FAIL (51.4 %) | Deferred (decision 7) |
| CHAR-05 | TE-06 protocol passed; quality rated by no one; the U²-Net weights have no licence | Absent; users supply transparent PNGs |
| VOICE-01 to VOICE-05 | TE-05 technical part passed; listening test NOT_RUN; no voice cleared for commercial use (Piper GPL-3.0, VoxCPM2 code licence NOT VERIFIED) | Absent; users import recorded audio |
| VOICE-06 | Native listeners NOT_RUN | Absent; no Khmer or Korean voice is claimed |
| LIP-01, LIP-02 | TE-13 technical part passed; accuracy NOT_RUN (DEV-009) | Absent; mouth shapes are keyed by hand |
| MODEL-01 to MODEL-03 | Travel with a gated feature; none passed | Absent |

A gate that passes later brings its feature back through the owner, as §2.1 requires.

## 6. Scope risks

The product manager raised these risks against decision A. They are numbered MR-xx: the draft used "SR", which is the prefix for security requirements.

| ID | Risk | Evidence | Mitigation (proposed) |
|---|---|---|---|
| MR-01 | Must cut-out characters need part images, but the only tools that make them (background removal, the mask editor) are Should. No tool in the design cuts an image into parts; the Body parts tab only orders, hides and sets pivots | `design/docs/INTERACTION_SPEC.md:279` | Users supply part PNGs in the MVP. The user guide shows how. PQ-07 |
| MR-02 | Must motion presets. The design ties character animations to a solved rig | `design/docs/INTERACTION_SPEC.md:258` | Choose a transform-only subset of the 18 presets (PQ-08) |
| MR-03 | The Must Task center sits on the Should Models screen (SCR-12), and REQ-01 AC3 names "Models › Task center" | `design/docs/PRODUCTION_HANDOFF_REQUIREMENTS.md:49` | The Task center tab ships in the MVP even when the Models tab does not ([SCREEN_SPECIFICATIONS.md](../02-design/SCREEN_SPECIFICATIONS.md) SCR-12) |
| MR-04 | Voice depends on model management; both are Should | `design/docs/PRODUCTION_HANDOFF_REQUIREMENTS.md:210` | MODEL-01 to MODEL-03 travel with the first gated feature that passes |
| MR-05 | The original experiments covered the Should items unevenly: none for lip sync or hardware detection, and TE-04 measured VRAM, which the minimum tier lacks | `docs/03-architecture/INITIAL_TECHNICAL_RISKS.md` (TE list) | TE-12 and TE-13 added; TE-04 extended to the CPU ([POC_PLAN.md](../05-development/POC_PLAN.md)) |
| MR-06 | Minimum-tier performance of the Must features is unmeasured | `docs/03-architecture/INITIAL_TECHNICAL_RISKS.md` (TE-03, TR-04) | TE-03 and TE-12 run on the minimum machine; targets set from the results |
| MR-07 | Scenes are needed by Must features (Preview segments, Export's "Single scene", REQ-01 AC1) but the Storyboard is Could | `docs/02-design/SCREEN_ASSESSMENT.md` (SCR-10, SCR-11) | STORY-01 (minimal scene segments, Should†); DQ-14 |
| MR-08 | The readiness checklist blocks Rigged characters on a rig step | `design/docs/INTERACTION_SPEC.md:293` | Redefine it for Static and Cut-out (CHAR-06) |
| MR-09 | Undo has five separate mechanisms in the prototype | `design/docs/INTERACTION_SPEC.md:496-505` | One command history (TIME-05; [ARCHITECTURE.md](../03-architecture/ARCHITECTURE.md)) |
| MR-10 | The acceptance scenario needs a fixture art and audio pack, because the demo art is CSS-drawn | `design/docs/DESIGN_OVERVIEW.md:82` | Create or license a fixture pack before the proof of concept (DEV task in [TASKS.md](../05-development/TASKS.md)) |
| MR-11 | Research found no commercially usable local Khmer voice that runs on the minimum tier, and no cleared Korean Piper voice | [TECH_STACK.md](../03-architecture/TECH_STACK.md) §6 | PQ-13; VOICE-06 may ship on the recommended tier only, or not at all |
| MR-12 | No software H.264 encoder is free of licence or patent questions in a non-GPL build; the minimum tier relies on Intel Quick Sync | [TECH_STACK.md](../03-architecture/TECH_STACK.md) §7 | TE-07; legal review (PQ-16) |

## 7. Open product questions

Questions PQ-01 to PQ-06 are in [PRODUCT_VISION.md](PRODUCT_VISION.md) §11 and [RELEASE_PROCESS.md](../07-operations/RELEASE_PROCESS.md). Design questions (DQ-xx) are in [DESIGN_GAP_ANALYSIS.md](../02-design/DESIGN_GAP_ANALYSIS.md) §7.

**Status (2026-12-11):**
- **Accepted by the owner as recommended:** PQ-07, PQ-10, PQ-11, PQ-12, PQ-13 and PQ-14.
- **Answered 2026-12-14 (M8 plan):** PQ-08, the three presets that apply to all layers: Slide in, Fade out and Bounce (`design/docs/DESIGN_DECISIONS.md` DD-22).
- **Still open:** PQ-09, PQ-15 and PQ-16.

| ID | Question | Recommendation | Blocks |
|---|---|---|---|
| PQ-07 | Where do part images for cut-out characters come from? | Users supply part PNGs; no slicing tool in the MVP | CHAR-02 |
| PQ-08 | Which motion presets are in the MVP? | The transform-only presets among the 18 (to be listed by the UI/UX reviewer) | ANIM-04 |
| PQ-09 | What is the English voice quality bar? | A listening rating agreed before TE-05, plus a time-per-line limit for each tier | VOICE-01 to VOICE-05 |
| PQ-10 | What does "Local only" cover? | No AI inference or data upload over the network. Model downloads and update checks are separate actions that the user starts. Loopback traffic to a local runtime is allowed | MODEL-04, FR-19 |
| PQ-11 | Rename the design's "Rigged" character type to "Cut-out" in the MVP? | Yes; record it in `design/docs/` with the owner's approval | CHAR-01, CHAR-06 |
| PQ-12 | Job limits: one global GPU limit, or limits per resource class (RA-01)? | Per resource class, sized from detected hardware | TASK-02 |
| PQ-13 | Khmer voice on the minimum tier: require the recommended tier, accept slow CPU generation, or offer a paid cloud voice later? | Recommended tier only, if TE-05 passes; no cloud in the MVP | VOICE-06 |
| PQ-14 | Import: copy by default, with linking as an option (RA-17)? | Yes | ASSET-01, PROJ-05 |
| PQ-15 | Minimum-tier performance targets (preview fps and scale, scrub time, export speed) | Set from TE-03, TE-07 and TE-12 results, then approved | NFR-02 to NFR-04 |
| PQ-16 | Codec licensing: which encoders may ship (H.264, AAC, H.265), and does that need legal review? | Legal review before release; MP4 via hardware encoders with a reviewed software fallback | EXPORT-01 |

---

## Change history

| Date | Change |
|---|---|
| 2026-12-11 | Created in Phase 5 |
| 2026-12-11 | Checkpoint 1: owner decisions recorded (§1 row 6, §7 status); STORY-01 tier confirmed as Should |
| 2026-12-12 | Phase 8: owner decisions 7 to 10 (AI Director deferred, gate outcomes confirmed, macOS added, decisions stay PROPOSED); §2 recounted; §5.1 added |
| 2026-12-12 | Phase 8 review: §3 rows for REQ-08 and REQ-09 criteria outside the MVP after decisions 7 and 8; status line |
| 2026-12-12 | Decision 9: the owner confirmed macOS is added, not swapped |
| 2026-12-14 | PQ-08 answered by the owner (M8 plan) |
| 2026-12-16 | §3: rows for the motion-path display (ANIM-03 AC1 reading) and for deleting an asset in use (ASSET-03 AC3 reading), both decided by the owner for DEV-161 |
| 2026-12-16 | §3: rows for REQ-05 AC2 (the leave guard on MVP screens) and AC4 (reload, not relaunch), as the owner approved for Q-04 (DEV-056) |
| 2026-12-17 | §3: row for SYS-06 AC3 (one shared text measure), as the owner approved for Q-04 and DQ-24 (DEV-161) |
| 2026-12-18 | §3: REQ-05 AC3 row extended with the typed-fix-link reading, as the owner approved in the MG-2 plan (DEV-111) |
| 2026-12-19 | DEV-034: §4 macOS notes (no minimum tier named, Cmd for Ctrl, the scenario on the packaged build on the owner's Mac) |
| 2026-12-19 | §4 macOS notes: the shortcut map now links INTERACTION_SPEC §9.1 |
| 2026-12-20 | No tier changed. The owner approved two post-MVP additions, ANIM-08 and TIME-08, listed in FEATURES §11 and outside the MVP counts (Phase 12 slice 1 plan) |
