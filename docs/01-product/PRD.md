# Product requirements document (PRD)

This document states what the first release of MotionStudio AI must do. It covers:
- who the product is for;
- how the approved requirements map to the MVP tiers;
- the requirements still missing;
- the conflicts found in the approved requirements.

It does not restate the requirements. [PRODUCTION_HANDOFF_REQUIREMENTS.md](../../design/docs/PRODUCTION_HANDOFF_REQUIREMENTS.md) (REQ-01 to REQ-12) remains the source, and this document links to it.

- **Status:** DRAFT · **Responsible role:** Product Manager · **Approver:** project owner · **Date:** 2026-12-11
- **Related:**
  - [PRODUCT_VISION.md](PRODUCT_VISION.md) · [FEATURES.md](FEATURES.md) · [MVP_SCOPE.md](MVP_SCOPE.md)
  - [USER_STORIES.md](USER_STORIES.md) · [USER_FLOWS.md](USER_FLOWS.md)
  - [ACCEPTANCE_CRITERIA.md](../06-quality/ACCEPTANCE_CRITERIA.md) · [TRACEABILITY_MATRIX.md](../06-quality/TRACEABILITY_MATRIX.md)
- **Evidence:** the product-manager agent's analysis of 2026-12-11. The lead spot-checked every design-document citation against the files, and all matched.

## 1. Scope

- **In scope:** the MVP described in [MVP_SCOPE.md](MVP_SCOPE.md), on Windows 11 (x64). The owner approved the tiers on 2026-12-11.
- **Out of scope:** everything marked Deferred in [FEATURES.md](FEATURES.md), and platforms other than Windows (FR-22).
- **Approval rule:** nothing here is final until the owner approves it. Proposed resolutions are marked PROPOSAL, and a requirement change to the approved design goes to `design/docs/` with the owner's approval.

## 2. Problem and product summary

People who make short explainers, lessons, stories and social clips need animation tools that are approachable, keep their work on their own machine, and let AI help without taking control ([PRODUCT_VISION.md](PRODUCT_VISION.md) §2). The product is a local-first desktop studio for AI-assisted 2D animated videos (`design/docs/DESIGN_OVERVIEW.md:5`).

The first release must take a user from an empty project to an exported MP4 on real data. That is the P0 definition in `design/docs/PRODUCTION_HANDOFF_REQUIREMENTS.md:7`.

## 3. Personas and target users

The design package lists target users but defines no personas. The list is in `design/docs/reference/ORIGINAL_PRODUCT_BRIEF.md:28-42`: YouTube creators, educators, storytellers, social creators, marketers, teachers and students, tutorial creators, independent animators, beginners and professional editors.

The three personas below are PROPOSALS grounded in that list. Each has a hardware tier from the owner's decision of 2026-12-11.

| ID | Persona | Goals | Skills | Hardware | Grounding |
|---|---|---|---|---|---|
| PER-01 | **Classroom explainer maker:** a teacher or tutor | Makes 1–5 minute lessons in Khmer, Korean or English; needs readable text and clear narration | Little or no animation experience | Minimum tier (a laptop without NVIDIA) | Brief lines 32, 36 and 39; the Khmer and Korean demo content (`design/docs/MOCK_DATA_SPEC.md:46`) |
| PER-02 | **Solo social creator** | Makes 15–60 s clips for YouTube, Shorts, TikTok and Reels; wants presets and fast iteration; keeps work local | Some editing experience | Either tier | Brief lines 31 and 34. Tension: 9:16 reframing is Could (EXPORT-06) |
| PER-03 | **Independent animator or editor adopting AI** | Wants editable AI output and familiar layers and keyframes | Fluent in layers, keyframes and timelines | Recommended tier (NVIDIA 8 GB) | Brief lines 38 and 40; `design/docs/DESIGN_OVERVIEW.md:7` |

- **Primary persona for the MVP:** PER-01. It has the strictest constraints (minimum hardware, Khmer text, no animation experience), so a release that serves PER-01 serves the others.
- **To validate:** the personas have not been checked with real users. [PRODUCT_VISION.md](PRODUCT_VISION.md) §11 records this as an assumption.

## 4. Approved requirements and their MVP tier

The requirement priorities (P0, P1) come from `design/docs/PRODUCTION_HANDOFF_REQUIREMENTS.md:12-25`. The owner's tiers of 2026-12-11 change some of them (RA-20): REQ-02 to REQ-06 are P1 but Must, and REQ-08 and REQ-09 are P1 but Should.

| REQ | Title | Priority | MVP tier | MVP limits | Features |
|---|---|---|---|---|---|
| REQ-01 | Shared project state | P0 | Must | Acceptance criteria apply to the screens present in the MVP (RA-04) | TASK-01 to TASK-03, TIME-05, SYS-02 |
| REQ-02 | Editor in/out range reaches Export | P1 | Must | Project duration instead of 60 s | TIME-04, EXPORT-03 |
| REQ-03 | One ordering model | P1 | Must | — | ANIM-01, TIME-01 |
| REQ-04 | Shortcut map, one registry | P1 | Must | Shuttle keys decided by DQ-17 | SYS-03, SYS-07 |
| REQ-05 | Routing and deep links | P1 | Must | AC3 reworded (RA-10) | SYS-02, SYS-08, TASK-03 |
| REQ-06 | One notification system | P1 | Must | Durations decided by DQ-05 | SYS-04 |
| REQ-07 | Animation engine | P0 | Must | No skeletal rigs or IK; AC4 outside the MVP (owner decision 3, RA-14) | ANIM-01 to ANIM-07, CAM-01, CAM-02, CHAR-02, CHAR-03, TIME-02, TIME-03, TIME-06, AUDIO-01 |
| REQ-08 | Local AI models | P1 | Should | AC1 is Must (MODEL-04). Cloud, Whisper, auto-rig and image generation are Deferred; the AI Director (AI-01, AI-02) is Deferred since 2026-12-12 | AI-01, AI-02 (Deferred), MODEL-01 to MODEL-04, CHAR-05 |
| REQ-09 | Voice and lip sync | P1 | Should | English first. Khmer and Korean gated by TE-05. Cloning Deferred | VOICE-01 to VOICE-06, LIP-01, LIP-02 |
| REQ-10 | Project persistence | P0 | Must | Import defaults to copy (RA-17) | PROJ-01 to PROJ-05, ASSET-01 to ASSET-03 |
| REQ-11 | Rendering and export | P0 | Must | MP4 (H.264) only; other formats, 9:16 reframing and burn-in are Could | EXPORT-01 to EXPORT-05 |
| REQ-12 | Component, token and content consistency | P1 | Must | AC1 limited to colours and sizes (RA-19) | SYS-01, SYS-06 |

**Rule for acceptance criteria outside the MVP.** The requirement text is not changed. [ACCEPTANCE_CRITERIA.md](../06-quality/ACCEPTANCE_CRITERIA.md) marks each such criterion "outside the MVP", with the reason, and [MVP_SCOPE.md](MVP_SCOPE.md) §3 lists them. Changing the requirement text itself is a design-docs decision for the owner.

## 5. Functional requirements not covered by REQ-01 to REQ-12

The approved requirements were written to close prototype findings, not to describe the whole product. These FR items fill the gaps, and all of them are PROPOSALS. Tiers marked † are the product manager's proposal.

| ID | Requirement | Source | Tier | Features |
|---|---|---|---|---|
| FR-01 | Import images and audio against an accepted-type list; name every rejected file | `design/docs/USER_FLOWS.md:34`; REQ-10 line 240 has no criterion | Must | ASSET-01, ASSET-02 |
| FR-02 | Organize assets: rename, replace, delete with undo; folders and tags | `design/docs/USER_FLOWS.md:35` | Must (rename, replace, delete); Should† (folders, tags) | ASSET-03 |
| FR-03 | Add assets by drop or by track; a background replaces the Background clip | `design/docs/INTERACTION_SPEC.md:54-63`, `:150` | Must | ASSET-03, TIME-02 |
| FR-04 | Manage layers: group, lock, hide, duplicate, delete; the camera cannot be deleted | `design/docs/INTERACTION_SPEC.md:197-224` | Must | ANIM-01 |
| FR-05 | Edit on the canvas: select, move, resize, rotate, snap guides, zoom | `design/docs/INTERACTION_SPEC.md:14-46` | Must | ANIM-02 |
| FR-06 | Edit clips: move, trim, split, snap, overwrite or insert, paste | `design/docs/INTERACTION_SPEC.md:84-116` | Must | TIME-02 |
| FR-07 | Edit keyframes, with the easing graph and motion-path display | `design/docs/INTERACTION_SPEC.md:156-193`; REQ-07 line 172 gives only the model | Must | ANIM-03 |
| FR-08 | Motion presets: preview, configure and apply a transform-only subset | `design/docs/MOCK_DATA_SPEC.md:64` (18 presets); MR-02 | Must | ANIM-04 |
| FR-09 | Camera view and stage view; pan, zoom and rotation keys | `design/docs/INTERACTION_SPEC.md:48-52`, `:165-167` | Must | CAM-01, CAM-02 |
| FR-10 | Text layers with Khmer and Korean text on the canvas and in exports | `design/docs/DESIGN_OVERVIEW.md:27`; REQ-12 covers interface fonts only | Must | ANIM-05, SYS-06 |
| FR-11 | Prepare cut-out characters: parts, pivots, parenting, expression and mouth sets | Owner decision 3; `design/docs/INTERACTION_SPEC.md:271-286` | Must | CHAR-01 to CHAR-03, CHAR-07 |
| FR-12 | Manage projects on Home: list, search, open; rename, duplicate, delete | `docs/02-design/SCREEN_ASSESSMENT.md`, F-HOM-01 to F-HOM-06 | Must | PROJ-02 |
| FR-13 | Edit audio clips; mixer | F-AUD-01, F-AUD-02, F-AUD-06, F-AUD-12 | Must (clip editing); Should† (mixer) | AUDIO-02, AUDIO-03 |
| FR-14 | Edit scenes, dialogue lines and review notes | F-STB-01, F-VOI-02, F-PRV-03 | Should† (scenes, lines); Could (notes) | STORY-01, VOICE-01, TIME-07 |
| FR-15 | Author subtitles: cues, languages, style, SRT and VTT | F-AUD-07, F-AUD-10 | Could | SUB-01 to SUB-03 |
| FR-16 | Effects, transitions and templates | F-LIB-06, F-LIB-07 | Could | FX-01, FX-02, PROJ-06 |
| FR-17 | Settings and first-run setup | F-SET-01 to F-SET-07, F-WEL-01 to F-WEL-06 | Must (core settings); Should† (first run) | SYS-05, SYS-09 |
| FR-18 | Accessibility baseline: keyboard access, contrast, status by icon and text, a screen-reader pass | `design/docs/DESIGN_OVERVIEW.md:26`; `design/docs/PROTOTYPE_LIMITATIONS.md:63` | Must (owner, 2026-12-11; DD-07) | All; NFR-08 |
| FR-19 | Network policy: AI makes no network call. Model downloads and update checks happen only when the user starts them | `design/docs/PRODUCTION_HANDOFF_REQUIREMENTS.md:6`, `:197` | Must† | MODEL-04 |
| FR-20 | Hardware-tier gating: the minimum tier shows an AI feature only where its gate passed on the CPU | Owner decision 2; `design/docs/PRODUCTION_HANDOFF_REQUIREMENTS.md:193` | Should† | MODEL-01 |
| FR-21 | Windows installer and update policy | `design/docs/PRODUCTION_HANDOFF_REQUIREMENTS.md:5` | Must† | SYS-11 |
| FR-22 | macOS and Linux | Owner: Windows 11 first; owner 2026-12-12 added macOS ([MVP_SCOPE.md](MVP_SCOPE.md) §1 row 9) | macOS: Must (Apple silicon, the only platform with Phase 7 evidence); Linux: Deferred† | SYS-11 |

**Why FR-18 is Must (proposed by the lead, accepted by the owner on 2026-12-11).** The design states accessibility as a principle (`design/docs/DESIGN_OVERVIEW.md:26`). Two approved criteria already test it: REQ-12 AC2 (dialog keyboard checks) and REQ-06 AC3 (screen-reader announcements). The open question is only the depth of manual testing ([TEST_PLAN.md](../06-quality/TEST_PLAN.md)).

## 6. Requirements analysis: conflicts and gaps

Every resolution below is a PROPOSAL. Items marked **Owner** need a decision before the affected feature is built, and [MVP_SCOPE.md](MVP_SCOPE.md) §7 collects them. Decisions already taken cite their DD-xx record in `design/docs/DESIGN_DECISIONS.md`. Line numbers refer to `design/docs/PRODUCTION_HANDOFF_REQUIREMENTS.md` unless another file is named.

| ID | Requirement | Issue (evidence) | Proposed resolution | Needs |
|---|---|---|---|---|
| RA-01 | REQ-01 | AC3 says exports obey the GPU slot limit of 2, but its own note and F-EXP-05 run export one job at a time (lines 43, 49). The minimum tier has no discrete GPU | Job limits per resource class (GPU, CPU-heavy, light), sized from detected hardware; export class 1 by default. Reword AC3 to "same name, status and progress in all three views" | Decided 2026-12-11 (DD-05) |
| RA-02 | REQ-01, REQ-11 | REQ-01 lists 5 statuses without `paused` (line 43); REQ-11 requires pause (line 260) | Six statuses including `paused` (DQ-03) | Decided 2026-12-11 (DD-04) |
| RA-03 | REQ-01 | Undo covers every screen (line 44), but no criterion tests it. Depth is open (DQ-04) | New criterion, in FEATURES.md TIME-05: 20 edits across 3 editors, 20 undos restore an identical `project.json`, redo reapplies, an AI plan is one step | — |
| RA-04 | REQ-01 | AC1 and AC4 name Storyboard, AI Studio and review notes (lines 48, 50), which are Could or Deferred | Apply them to the screens present in the MVP | — |
| RA-05 | REQ-01 | AC2 puts a regenerated take on the Voiceover track (line 49), but the flow has an explicit "Send clips" step (`design/docs/USER_FLOWS.md:86`). Overwriting a trimmed clip is undefined | A new take replaces the clip only if the clip is linked and unedited; otherwise a toast offers Replace | Owner |
| RA-06 | REQ-01 | AC5 is a code-structure rule (line 51) | Keep it as a lint check, not a product criterion | — |
| RA-07 | REQ-02 | Preview showing and looping the range has no criterion; AC1's timecode format is inconsistent | Add a Preview criterion; write times as mm:ss:ff | — |
| RA-08 | REQ-03 | No criterion for groups moving as one, shared visibility and lock, or mute and solo on audio tracks only; AC1 uses demo names | Add three criteria; generalize AC1 | — |
| RA-09 | REQ-04 | The J/K/L choice is open and is not among DQ-01 to DQ-12; the precedence of global and editor shortcuts is undefined | DQ-17 covers J/K/L. Editor-scope shortcuts win inside the editor; global ones apply elsewhere | DQ-17 decided 2026-12-11 (DD-08); precedence rule open |
| RA-10 | REQ-05 | AC3 relies on auto-rig (Deferred); AC4's "reloading the window" is unclear in a desktop app; Alt+←/→ has no criterion | AC3: any failed task's Fix link opens the owning tab and item. AC4: relaunch restores the route. Add a history criterion | — |
| RA-11 | REQ-06 | The error-toast duration is open (DQ-05), so AC2 cannot be tested; no screen-reader test has run (`design/docs/PROTOTYPE_LIMITATIONS.md:63`) | Decide DQ-05. Test AC3 with automated role checks plus a manual NVDA and Narrator pass | Owner (DQ-05) |
| RA-12 | REQ-07 | AC1 names an RTX 4060 Laptop (line 178), which the minimum tier lacks. "Dropped frames" is undefined. The Kafka demo art is CSS-drawn (`design/docs/DESIGN_OVERVIEW.md:82`) | Per-tier targets: AC1 for the recommended tier, minimum-tier targets from TE-03 on the minimum machine. A dropped frame is one shown later than 1.5 times the frame interval. Build a fixture pack (MR-10) | Owner (design-docs record) |
| RA-13 | REQ-07 | Pixel-identical (AC2) is ambiguous across machines; "< 50 ms" (AC3) names no hardware | Parity on the same machine and render path; per-tier AC3 | — |
| RA-14 | REQ-07 | Camera and audio sync have no criterion; AC4 (IK) is outside the MVP | Add camera, audio-sync and cut-out criteria; mark AC4 outside the MVP | — |
| RA-15 | REQ-08 | The structured-plan, one-undo-step rule (line 195) has no criterion. AC1's "zero outbound AI requests" sits beside model downloads (line 192). AC3 says "GPU slot" | Add an AI Director criterion. An "AI request" is inference or data upload (FR-19). AC1 Must, AC2 to AC4 Should, AC5 Deferred | — |
| RA-16 | REQ-09 | AC3 measures lip sync against the aligner's own output (line 224), which is circular. AC4 has no intelligibility measure. English voice has no criterion | A hand-labelled reference set with a tolerance (TE-13); intelligibility defined by TE-05; a new English-voice criterion | Owner (quality bar) |
| RA-17 | REQ-10 | "Copies or links" (line 240) conflicts with AC3 (a moved project opens without missing media). AC1 lists items of Could features. No criterion for migration or atomic write (TR-13). AC2 has no loss bound | Import copies by default; linked media is excluded from AC3 and handled by relink (PROJ-05). Add migration and atomic-write criteria. AC2's bound is one autosave interval | Decided 2026-12-11 (DD-06) |
| RA-18 | REQ-11 | AC1 is a 60 s demo with no hardware tier and includes burn-in (Could); hardware encoders are not on every machine (TR-08) | Add a criterion that export completes on the minimum tier; mark the subtitle and 9:16 clauses Could | — |
| RA-19 | REQ-12 | AC numbering runs 1, 5, 2, 3, 4 (lines 291-295). AC1's "no colour outside the token set" is limited by DG-01 and DG-02 (tokens cover colours and sizes only) | Keep the numbers as written; limit AC1 to colours and sizes | — |
| RA-20 | Priorities | P1 requirements REQ-02 to REQ-06 are Must; REQ-08 and REQ-09 are Should. The build order puts REQ-10 before REQ-07, so REQ-10 AC1 can only be checked as features land | Record the mapping (§4); re-run REQ-10 AC1 at each milestone | — |

Related architecture conflicts (time units, document shape, one ordering model) are recorded in [ARCHITECTURE.md](../03-architecture/ARCHITECTURE.md) §11 and [PROJECT_SCHEMA.md](../03-architecture/PROJECT_SCHEMA.md).

## 7. Non-functional requirements

Numeric targets are set in [PERFORMANCE.md](../06-quality/PERFORMANCE.md) once TE-03, TE-07 and TE-11 have measured them on both hardware tiers. Until then a target is either the approved one from a requirement or marked "to be measured". All items are PROPOSALS.

| ID | Category | Requirement | Verification |
|---|---|---|---|
| NFR-01 | Platform | Windows 11 x64. Both hardware tiers from the owner's decision run every Must feature | Test on both tiers ([TEST_PLAN.md](../06-quality/TEST_PLAN.md)) |
| NFR-02 | Performance: playback | Recommended tier: REQ-07 AC1 (1080p demo at 30 fps, ½ preview, no dropped frames). Minimum tier: to be measured by TE-03 | PERF-xx tests |
| NFR-03 | Performance: scrub | Recommended tier: < 50 ms per frame (REQ-07 AC3). Minimum tier: to be measured | PERF-xx tests |
| NFR-04 | Performance: export | Export completes on both tiers; time targets from TE-07 | PERF-xx tests |
| NFR-05 | Reliability | No silent data loss. Atomic saves; a crash loses at most one autosave interval; a failed save keeps the previous file (REQ-10) | Fault-injection tests (TE-10) |
| NFR-06 | Determinism | The same project and frame give the same image in preview and export on the same machine (REQ-07 AC2) | Golden-frame tests |
| NFR-07 | Privacy and network | Local-only by default. No telemetry. No AI inference or data upload over the network. Downloads only when the user starts them (FR-19) | Network-monitoring test |
| NFR-08 | Accessibility | WCAG 2.2 level AA for the criteria listed in [DESIGN_SYSTEM.md](../02-design/DESIGN_SYSTEM.md) §7; a full keyboard path for every Must task; manual NVDA and Narrator passes | Automated checks plus manual passes |
| NFR-09 | Text and language | Khmer and Korean render correctly in the interface, the canvas and exported frames, with bundled fonts. The interface language is English in the MVP | Reference images plus native-reader review |
| NFR-10 | Security | Electron hardening, a narrow typed IPC, path confinement, no arbitrary code or shell from AI output ([SECURITY.md](../06-quality/SECURITY.md)) | Security review and tests |
| NFR-11 | Resource use | Editing and export work with no AI runtime installed. AI jobs never starve the editor; memory admission per TASK-02 | Tests on the minimum tier |
| NFR-12 | Install and updates | One installer. User data and models survive updates and uninstall unless the user removes them | Install tests ([DEPLOYMENT.md](../07-operations/DEPLOYMENT.md)) |
| NFR-13 | Licensing | Every shipped component and model has a recorded, compatible licence; nothing non-commercial ships ([LICENSES.md](../06-quality/LICENSES.md)) | Licence audit at release |
| NFR-14 | Diagnosability | Local logs with redaction; a diagnostics bundle the user can export; nothing is sent automatically | Review ([TROUBLESHOOTING.md](../07-operations/TROUBLESHOOTING.md)) |
| NFR-15 | Maintainability | Code follows [CODING_STANDARDS.md](../05-development/CODING_STANDARDS.md); each requirement's criteria have automated tests where possible | Code review; coverage report |

## 8. Constraints

These come from `design/docs/PRODUCTION_HANDOFF_REQUIREMENTS.md:5-6`, the project rules in `CLAUDE.md`, and the owner's decisions.
- Local-first processing. No cloud call without a configured provider (cloud is Deferred). Every paid request would need confirmation.
- Hardware and model figures shown to users come from real detection, never hard-coded values.
- The approved design in `design/` is the reference. Changes to it go through `design/docs/` with the owner's approval.
- The candidate stack is not final. Decisions DEC-001 onwards stay PROPOSED until validated ([DECISION_LOG.md](../08-decisions/DECISION_LOG.md)).
- No large model is downloaded, and no paid AI service is used, without the owner's approval.

## 9. Dependencies and assumptions

**Dependencies:**
- The proof of concept ([POC_PLAN.md](../05-development/POC_PLAN.md)) decides the renderer, the sidecar transport, the encoder path and every Should gate.
- A fixture art and audio pack is needed for acceptance testing (MR-10).
- Native Khmer and Korean reviewers are needed for text and voice checks.

**Assumptions** (to validate):
- The personas represent real users (§3).
- Users can supply part images for cut-out characters (MR-01, PQ-07).
- A minimum-tier laptop can preview and export the MVP scenario at a usable speed (TE-03, TE-07).

## 10. Release criteria for the MVP

The MVP is releasable when all of these hold:
- Every Must feature meets its criteria in [FEATURES.md](FEATURES.md) §8, with evidence.
- The end-to-end scenario in [MVP_SCOPE.md](MVP_SCOPE.md) §4 passes on both hardware tiers.
- Each Should feature either passed its gate and meets its criteria, or is absent from the build. A gated feature that is not shipped must not appear as available.
- The NFR verifications in §7 pass.
- The release checklist in [RELEASE_PROCESS.md](../07-operations/RELEASE_PROCESS.md) is complete, including the licence audit.
- The owner approves.

---

## Change history

| Date | Change |
|---|---|
| 2026-12-11 | Created in Phase 5 |
| 2026-12-11 | Checkpoint 1: FR-18 Must and RA-01, RA-02, RA-09 (shuttle keys) and RA-17 decided by the owner |
| 2026-12-12 | Phase 8: FR-22 split; macOS joins the MVP (owner decision), Linux stays Deferred |
| 2026-12-12 | Phase 8 review: REQ-08 row notes the AI Director deferral |
