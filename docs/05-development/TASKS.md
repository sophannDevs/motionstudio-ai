# Development tasks

The task inventory (DEV-xxx) from the end of Phase 5 to the MVP: preparation for the proof of concept, one task per experiment, Phase 8, the first two milestones in detail, and later milestones as single tasks broken down when they start.

- **Status:** PROPOSED. Written in Phase 5, Stage G. Phase 7 and Phase 8 statuses updated on 2026-12-12.
- **Responsible role:** Product Manager · **Approver:** project owner · **Date:** 2026-12-11
- **Readers:** the owner, and whoever plans and tracks the work. Phase 6 reuses these IDs in its task template, so this is the only task inventory.
- **Related:** [ROADMAP.md](ROADMAP.md) · [POC_PLAN.md](POC_PLAN.md) · [FEATURES.md](../01-product/FEATURES.md) · [DEPENDENCIES.md](DEPENDENCIES.md)

## 1. How to read this list

- **IDs** are DEV-001 onward and are never renumbered. Gaps are left between groups so related tasks can be added nearby.
- **Phase or MS** says where the task belongs ([ROADMAP.md](ROADMAP.md)).
- **Covers** names the requirement, feature, experiment or blocker the task serves.
- **Depends on** lists tasks that must be done first. The critical path (§7) is computed from this column.
- **Size** is a relative judgement, not an estimate of time: **S** (a small, well-understood change), **M** (several parts or one unknown), **L** (many parts or real unknowns). "Owner" marks a decision or approval rather than build work. No task has hours or days; sizing in hours waits until Phase 7 shows the real difficulty.
- **Status:** Not started, Blocked, In progress, Done. A task is Done only when its "done when" holds, with evidence.

## 2. Before the proof of concept

| ID | Task | Phase or MS | Covers | Depends on | Done when | Size | Status |
|---|---|---|---|---|---|---|---|
| DEV-001 | Approve the dependency list for each experiment | 7 (prep) | B-01 | — | The rows each experiment needs in DEPENDENCIES §2 and §3 show Approved, a date and a pinned version | Owner | Not started |
| DEV-002 | Create or license the fixture pack | 7 (prep) | MR-10, TR-22 | — | The pack in [MVP_SCOPE.md](../01-product/MVP_SCOPE.md) §4 exists under a licence that allows committing it: 1 background, 2 cut-out characters with at least 5 part PNGs plus mouth and expression parts, 2 English WAV lines, 1 unsupported file, 1 Khmer and 1 Korean line | M | Done (M8, approved 2026-12-15; the WAV lines are tones) |
| DEV-003 | Confirm the test machines | 7 (prep) | B-05, B-06 | — | A minimum-tier Windows machine and a recommended-tier machine are named, with their specifications recorded | Owner | Not started |
| DEV-004 | Approve model and runtime downloads | 7 (prep) | B-02 | DEV-001 | The rows each experiment needs in DEPENDENCIES §4 show Approved | Owner | Not started |
| DEV-005 | Agree the open numbers before the runs | 7 (prep) | POC_PLAN §7 | — | Every number in POC_PLAN §7 is filled in, dated and approved | Owner | Not started |
| DEV-006 | Owner inputs the experiments need | 7 (prep) | CHAR-02 part-animation schema; PQ-08 preset list; DQ-01 and DQ-02 (the rest of B-03) | — | Each is decided and recorded where it belongs | Owner | Not started |
| DEV-007 | Prepare the TE-04 prompt set and the TE-06 image set | 7 (prep) | TE-04, TE-06 | — | The fixed prompt set for TE-04 and the 20-image character set for TE-06 exist | M | Not started |
| DEV-009 | Hand-label mouth cues for the fixture dialogue | 7 (prep) | TE-13 | DEV-002 | Reference cues exist for both fixture WAV lines | S | Not started |
| DEV-008 | Finish Phase 5 (Stages H and J) | 5 | Quality documents; decision log entries DEC-013 onward | — | The Phase 5 documents are complete and the readiness report is approved | M | In progress: Stages H and J written; waiting for the owner's approval of the readiness report |

## 3. Proof of concept (Phase 7)

One task per experiment. Scope and pass criteria are in [POC_PLAN.md](POC_PLAN.md) §4; the order follows POC_PLAN §5.

| ID | Task | Phase or MS | Covers | Depends on | Done when | Size | Status |
|---|---|---|---|---|---|---|---|
| DEV-010 | Run TE-01: logic port and time base | 7 | TR-01, TR-09; AA-01 | DEV-001, DEV-005, DEV-006 | POC_PLAN §4.1 answered; status PASS, PARTIAL_PASS or FAIL with evidence | M | In progress: TE-01 IN_PROGRESS, parts 1–2 PARTIAL_PASS (scenario rescope settled by the owner, DEV-035) |
| DEV-011 | Run TE-02: state store and undo | 7 | TR-02, TR-09; AA-02, AA-03 | DEV-001, DEV-005 | POC_PLAN §4.2 answered with evidence | M | In progress: TE-02 PARTIAL_PASS with evidence; awaiting owner sign-off |
| DEV-012 | Run TE-03: stage renderer | 7 | TR-03, TR-12; AA-04 | DEV-001, DEV-002, DEV-003, DEV-005 | POC_PLAN §4.3 answered on both tiers | L | macOS part done (PARTIAL_PASS); tiers Blocked (B-05, B-06) |
| DEV-013 | Run TE-04: local LLM plans | 7 | TR-04; AA-10, AA-12 | DEV-003, DEV-004, DEV-007 | POC_PLAN §4.4 answered on both tiers; AI gate decided | L | Blocked (B-05, B-06): TE-04 FAIL on macOS; AI gate decided (AI-01, AI-02 Deferred, 2026-12-12) |
| DEV-014 | Run TE-05: text to speech | 7 | TR-05; PQ-09, PQ-13, PQ-18 | DEV-002, DEV-003, DEV-004, DEV-015 | POC_PLAN §4.5 answered; voice gates decided per language | L | Technical part done (PARTIAL_PASS); listening Blocked (PQ-09) |
| DEV-015 | Run TE-06: sidecars and background removal | 7 | TR-06, TR-07; AA-08 | DEV-003, DEV-004, DEV-007, DEV-017 | POC_PLAN §4.6 answered; transport chosen; CHAR-05 gate decided | L | macOS part done (PARTIAL_PASS); CHAR-05 gate not passed (weights unlicensed) |
| DEV-016 | Run TE-07: FFmpeg encoding | 7 | TR-08; AA-11 | DEV-004, DEV-003 | POC_PLAN §4.7 answered on both tiers | M | macOS development part done (PARTIAL_PASS); LGPL build not tested (DEV-033) |
| DEV-017 | Run TE-08: Electron baseline and security | 7 | TR-07, TR-11; AA-09 | DEV-001, DEV-003 | POC_PLAN §4.8 answered; packaging works on Windows | L | macOS part done (PARTIAL_PASS); packaging and Windows Blocked |
| DEV-018 | Run TE-09: hands-on canvas walkthrough | 7 | TR-14 | — | Differences listed or parity confirmed | Owner | Blocked (owner sign-in) |
| DEV-019 | Run TE-10: persistence and media import | 7 | TR-13, TR-23; AA-07 | DEV-001, DEV-003, DEV-017 | POC_PLAN §4.10 answered on Windows | M | macOS part done (PARTIAL_PASS); Windows Blocked (B-05) |
| DEV-020 | Run TE-11: export transport, audio sync and colour | 7 | TR-20; AA-05, AA-06 | DEV-012, DEV-016 | POC_PLAN §4.11 answered on both tiers | L | macOS part done (PARTIAL_PASS) |
| DEV-021 | Run TE-12: minimum-hardware baseline | 7 | TR-21; AA-12; PQ-15 | DEV-012, DEV-016, DEV-013 | POC_PLAN §4.12 answered; values proposed as targets | M | Blocked (B-05) |
| DEV-022 | Run TE-13: lip sync | 7 | LIP gate | DEV-004, DEV-009 | POC_PLAN §4.13 answered; lip-sync gate decided | M | Technical part done (PARTIAL_PASS); accuracy Blocked (DEV-009) |
| DEV-023 | Run TE-14: preview and export parity | 7 | TR-03; AA-13 | DEV-012, DEV-016 | POC_PLAN §4.14 answered | M | macOS part done (PARTIAL_PASS) |
| DEV-024 | Run the end-to-end demonstration | 7 | MVP_SCOPE §4 | DEV-010 to DEV-023 | The scenario runs on both tiers with real or documented-fallback components; results reported per area | L | Blocked (B-05, B-06): macOS run 11 of 11 checks, PARTIAL_PASS |
| DEV-025 | Report the Phase 7 results and confirm the gates | 7 | Should gates | DEV-024 | Results recorded; the owner confirms each gate | Owner | In progress: results recorded in POC_READINESS_REPORT; gates confirmed by the owner 2026-12-12; awaiting owner sign-off |

## 4. Architecture finalization (Phase 8)

| ID | Task | Phase or MS | Covers | Depends on | Done when | Size | Status |
|---|---|---|---|---|---|---|---|
| DEV-030 | Settle the PROPOSED decisions from the results | 8 | DEC-001 onward | DEV-025 | Each decision the experiments informed is accepted, replaced or rejected, with the owner's approval | M | In progress (Phase 8). Owner decision 2026-12-12: entries stay PROPOSED until tier validation; positions recorded. Waived as a dependency of DEV-040 for M0 by the owner, 2026-12-12 |
| DEV-031 | Set per-tier performance targets | 8 | PQ-15; PERFORMANCE.md | DEV-025 | Targets from the measurements are written and approved | S | Blocked (B-05, B-06); macOS readings recorded in PERFORMANCE §8 |
| DEV-032 | Cut-out part animation check: part and swap keys through the evaluator and PixiJS, preview equals export | 8–9 (before MS-04 character work) | CHAR-02, CHAR-03; DEC-034; ARCHITECTURE §16.3 | — | Two characters with at least 5 parts each animate about their pivots; a parent rotation turns its children; preview and export frames identical; results in `experiments/` | M | Done (M6, approved 2026-12-14) |
| DEV-033 | Obtain or build an LGPL FFmpeg for each MVP platform, and get the legal review | 8–9 (before release) | PF-10, PQ-16, DEC-029 | — | An LGPL build encodes every Must preset with the platform encoder on macOS (and Windows with B-05); the legal review is recorded | Owner + M | Research done 2026-12-16 (read-only: TECH_STACK §7.1, LICENSES §10, DEC-029 note); no build or experiment has run, and the legal review has not started | 2026-12-19: record [DEV-033](tasks/DEV-033.md) with the stage 2a research slice (the app's FFmpeg needs read from the code); In progress; no download or build. Stage 2b the same day, on the Mac: a minimal LGPL FFmpeg 9.1 built (`app/scripts/build-ffmpeg-macos.sh`), all six presets encode and the four audio formats probe (TESTED, synthetic input), and the unsigned macOS build bundles it (smoke test 16 of 16). Open: Developer ID signing and notarization, the legal review, source hosting, Windows (B-05). 2026-12-19: **descoped to local-Mac-only by the owner** (Windows, signing and notarization, legal review and source hosting dropped; macOS build kept; see [DEV-033.md](tasks/DEV-033.md)). |
| DEV-034 | Name the macOS minimum hardware, decide on an Apple developer account, and settle macOS shortcuts and the macOS scenario run | 8 | DEC-032, SR-48; SYS-03, REQ-04 (Ctrl versus Cmd); MVP_SCOPE §4 ("both tiers" and Ctrl shortcuts in steps 8 to 10) | — | The decisions recorded in MVP_SCOPE and DEC-032 | Owner | Answers recorded 2026-12-19 (the owner chose the recommended ones); the Cmd shortcut map is written as a proposal (INTERACTION_SPEC §9.1) | 2026-12-19: record [DEV-034](tasks/DEV-034.md), READY, waiting for the owner's answers. Answers recorded in MVP_SCOPE §4 and a DEC-032 note. 2026-12-19: **descoped to local-Mac-only by the owner** (minimum tier, Apple account and the installed-build scenario dropped; the Cmd shortcut map stays; see [DEV-034.md](tasks/DEV-034.md)). |
| DEV-035 | Confirm the open Phase 7 numbers and rules, and the inputs M0–M1 need | 8 | TE-02 and TE-11 thresholds; TE-01 scenario rescope; activity rule (ANIMATION_ENGINE §12); project folder suffix and recovery location (PROJECT_SCHEMA §14); package manager (DEC-037) | — | Each is decided and recorded in its experiment README and PERFORMANCE | Owner | Done: owner decided 2026-12-12 (pnpm; `.msproj`; recovery in app data; TE-02 and TE-11 thresholds confirmed; clip-span activity rule; TE-01 rescoped) |

## 5. MS-01 and MS-02 in detail

MS-01 needs thin parts of SYS-01, TIME-05, ANIM-01 and AUDIO-01 ([ROADMAP.md](ROADMAP.md) §2.1); the tasks below build only those parts, and the full features finish in MS-02, MS-04 and MS-05. This breakdown assumes the candidate stack passes Phase 7 and is revised if it does not.

| ID | Task | Phase or MS | Covers | Depends on | Done when | Size | Status |
|---|---|---|---|---|---|---|---|
| DEV-040 | Production scaffold with the security baseline, build, lint and test tooling | MS-02 | SYS-01 (part); DEC-001 | DEV-030 | The empty app launches with the TE-08 settings on macOS, and on Windows once B-05 exists; checks run in one command; the import-rule script (DEC-037) fails on a forbidden import | M | Done (owner approved, 2026-12-12; M0 on macOS). Windows run blocked by B-05. Evidence: M0_PRODUCTION_FOUNDATION_REPORT |
| DEV-041 | Shared contracts: project schema, IPC schemas, results and errors | MS-01 | REQ-10; PROJECT_SCHEMA, IPC_SPEC | DEV-040 | Schemas compile and validate the seed fixture | M | Done (owner approved M1, 2026-12-13; macOS). Evidence: M1_PROJECTS_ASSETS_REPORT |
| DEV-042 | IPC pipeline: sender check, strict validation, danger levels, grants | MS-01 | IPC_SPEC §4 to §6 | DEV-041 | The IPC_SPEC §13 tests for the channels in use pass | M | Done (owner approved M1, 2026-12-13; macOS). Evidence: M1_PROJECTS_ASSETS_REPORT |
| DEV-043 | Project store with patch-based undo (the part Save needs) | MS-01 | TIME-05 (part) | DEV-041 | Edits produce patches; undo and redo work in tests | M | Done (owner approved M1, 2026-12-13). `mergeKey` follows in M2 |
| DEV-044 | Create and save projects with atomic writes | MS-01 | PROJ-01, PROJ-03 | DEV-042, DEV-043 | PROJ-01 and PROJ-03 criteria pass; the revised save sequence (PROJECT_SCHEMA §15) passes 50 forced kills with 0 corrupt files | M | Done (owner approved M1, 2026-12-13; macOS). 50 forced kills, 0 corrupt files (three runs) |
| DEV-045 | Import images into the project, with the media scheme | MS-01 | ASSET-01 | DEV-044 | ASSET-01 criteria pass for images | M | Done (owner approved M1, 2026-12-13; images, macOS) |
| DEV-046 | Evaluator and stage renderer for image layers | MS-01 | ANIM-07, ANIM-01 (part) | DEV-043 | The ANIM-07 criteria that need only image layers pass | L | Done (M2 part, approved 2026-12-13) |
| DEV-047 | Playback transport with the audio clock | MS-01 | TIME-03, AUDIO-01 (part) | DEV-046 | TIME-03 criteria pass | M | Done (M3 part, approved 2026-12-13) |
| DEV-048 | Task service with progress, cancel and history | MS-01 | TASK-01 | DEV-042 | TASK-01 criteria pass | M | Done (M4, approved 2026-12-13) |
| DEV-049 | Export window and FFmpeg pipeline | MS-01 | EXPORT-01 | DEV-046, DEV-047, DEV-048 | EXPORT-01 criteria pass on each MVP platform available, with the development FFmpeg build; the shippable LGPL build is DEV-033 and gates release, not this task | L | Done for macOS (M4, approved 2026-12-13; Windows under B-05, LGPL build DEV-033) |
| DEV-050 | Local-only guarantee and its test | MS-01 | MODEL-04 | DEV-040 | No outbound request during the MS-01 checks | S | Done (owner approved M1, 2026-12-13). WebRTC over TCP open (M1 report §9) |
| DEV-051 | MS-01 exit | MS-01 | ROADMAP §3 | DEV-044, DEV-045, DEV-049, DEV-050, DEV-111, DEV-162 | ROADMAP §3 criteria hold; owner approves | S | Done (the MG-2 exit, signed by the owner with conditions 2026-12-19; conditions A to C in [MG2_EXPORT_TASKS_REPORT.md](../MG2_EXPORT_TASKS_REPORT.md) §4; qa-engineer review PASS WITH FIXES, fixes applied; e2e: one unidentified failure in three runs, treated as a flake) |
| DEV-055 | App shell and component library from the tokens | MS-02 | SYS-01 | DEV-040 | SYS-01 criteria pass; screens match their screenshots | L | In progress. M0 part implemented (tokens, core components, shell, Home); the MG-1 part (Toast, WorkflowBar, ProgressBar, Select and the extended design audit) merged in PR #33. Open: the design audit and screenshot comparison (stage C, D5); the header heights and REQ-12 AC5 moved to DEV-064 ([MUST_GAPS_PLAN.md](tasks/MUST_GAPS_PLAN.md)) 2026-12-20: **COMPLETED with conditions** by the owner (REQ-12 AC1 not claimed as met; screen-review questions open; see [DEV-055.md](tasks/DEV-055.md)). |
| DEV-056 | Routing, deep links, leave guard and workflow bar | MS-02 | SYS-02, SYS-08 | DEV-055 | SYS-02 and SYS-08 criteria pass | M | Done (MG-1, approved by the owner 2026-12-17, PR #25 and #30; SYS-02 AC3, Alt+←/→, open until MUST_GAPS_PLAN Needs approval 4; stage C desktop checks not run) |
| DEV-057 | Shortcut registry and command palette | MS-02 | SYS-03 | DEV-055 | SYS-03 criteria pass | M | Done (M8, approved 2026-12-15); REQ-04 AC1, AC2 and AC5 PARTIAL |
| DEV-058 | Notifications | MS-02 | SYS-04 | DEV-055, DEV-060 | SYS-04 criteria pass | S | Done (MG-1, approved by the owner 2026-12-17, PR #28 and #29; REQ-06 AC3, the screen-reader pass on D5, open) |
| DEV-059 | Settings, storage and help | MS-02 | SYS-05 | DEV-055 | SYS-05 criteria pass | M | Done (M8 subset, approved 2026-12-15) |
| DEV-060 | Undo and redo for every editor | MS-02 | TIME-05 | DEV-043 | TIME-05 criteria pass | M | Done (M2 part, approved 2026-12-13) |
| DEV-061 | MS-02 exit | MS-02 | ROADMAP §3 | DEV-056, DEV-057, DEV-058, DEV-059, DEV-060 | ROADMAP §3 criteria hold; owner approves | S | Done (the MG-1 exit, signed by the owner with conditions 2026-12-18, PR #34; conditions A to C in [MG1_SHELL_NOTIFICATIONS_REPORT.md](../MG1_SHELL_NOTIFICATIONS_REPORT.md) §4) |
| DEV-062 | Undo across the three editors (TIME-05 AC1) | MS-02 | TIME-05 (part) | DEV-043 | TIME-05 AC1 passes | S | Done (M3 part, approved 2026-12-13) |
| DEV-063 | Folder settings: the rest of DEV-059 (SYS-05 AC2) | MS-02 | SYS-05 (AC2); IPC-75 | DEV-059 | SYS-05 AC2 passes | M | Done (MG-1, approved by the owner 2026-12-17, PR #26 and #27; open items 1 to 3 of its completion summary stay open) |
| DEV-064 | Header heights and one AppHeader (the rest of DEV-055) | MS-02 | SYS-01 (REQ-12 AC5) | DEV-040 | The app header is 47 px, Preview included, and the editor header 40 px (MUST_GAPS_PLAN Needs approval 9; Preview per the owner, 2026-12-18); the editor and Preview use the one AppHeader | S | Done (owner approved, 2026-12-18; built on `feat/req-12-app-header`; [evidence](evidence/DEV-064.json); pixel comparison and Windows run open for stage C) |
| DEV-065 | Linked-path grant (SR-49, KI-25) | MS-02 | SYS-01; SECURITY §17 SR-49 | DEV-041, DEV-044 | A linked asset's absolute path read from a project file is not opened until the user grants it on this machine through an OS dialog; the grant is kept per project in app data; UNC and device paths are refused; a test shows a hostile project cannot read an ungranted file | M | Done (owner approved, 2026-12-19; on branch `feat/req-10-linked-grant`, not merged; 21 new tests, unit and dom 910, e2e 108 passed and 1 skipped; security review and a follow-up review both PASS WITH FIXES, all fixed except KI-34; KI-32 open; Windows NOT VERIFIED; [DEV-065.md](tasks/DEV-065.md); [report §8](../RELEASE_TESTING_READINESS_REPORT.md)) |
| DEV-066 | Relink the other missing files in the same folder (KI-32) | MS-03 | PROJ-05; PROJECT_SCHEMA §12 | DEV-065 | After one missing file is relinked, the app offers to relink the other missing files found in the same folder by name, size and hash (PROJECT_SCHEMA §12, "Relink"); each relink issues its grant through the existing relink path; no new acceptance criteria are written here | S | Done (owner approved, 2026-12-19; plan approved with the five recommended answers; unit and dom 925, e2e 114 passed and 1 skipped; security and UX reviews done, findings fixed or accepted; Windows NOT VERIFIED; [DEV-066.md](tasks/DEV-066.md); [KI-32](../08-decisions/KNOWN_ISSUES.md)) |

## 6. Later milestones

Each is broken into tasks when its milestone starts, using the IDs reserved after it. Gated milestones are built only for the features whose gate passed.

| ID | Task | Phase or MS | Covers | Depends on | Done when | Size | Status |
|---|---|---|---|---|---|---|---|
| DEV-070 | Build MS-03: projects and assets | MS-03 | PROJ-02, PROJ-04, PROJ-05, ASSET-02, ASSET-03 | DEV-051 | ROADMAP §3 criteria hold | L | M1 subset Done (owner approved, 2026-12-13: PROJ-02, PROJ-04, PROJ-05 AC1-2, ASSET-03; DEV-051 waived for it). ASSET-02 in M4 |
| DEV-071 | Import audio (the rest of DEV-070) | MS-03 | ASSET-02 | DEV-070 | ASSET-02 criteria pass | M | Done (M4, approved 2026-12-13) |
| DEV-080 | Build MS-04: animate | MS-04 | ANIM-01 to ANIM-05, CAM-01, CAM-02, SYS-06 | DEV-051, DEV-006 | ROADMAP §3 criteria hold | L | Done (M2 part, approved 2026-12-13) |
| DEV-081 | MS-04 in M3: keyframes and camera | MS-04 | ANIM-03, CAM-01, CAM-02 | DEV-046 | Their criteria pass | L | Done (M3 part, approved 2026-12-13) |
| DEV-082 | MS-04 in M8: motion presets and text layers | MS-04 | ANIM-04, ANIM-05, SYS-06 (AC1, AC2) | DEV-081 | Their criteria pass | L | Done (M8); ANIM-05 AC2 native review open |
| DEV-090 | Build MS-05: timeline and audio | MS-05 | TIME-01, TIME-02, TIME-04, TIME-06, STORY-01, AUDIO-01 to AUDIO-03, SYS-07 | DEV-061, DEV-070, DEV-080 | ROADMAP §3 criteria hold | L | Done (M3 part, approved 2026-12-13) |
| DEV-091 | Audio playback, audio clips and Preview (M4 part of MS-05) | MS-05 | AUDIO-01, AUDIO-02, TIME-01 (AC3), TIME-06 | DEV-047, DEV-071 | Their criteria pass | L | Done (M4 part, approved 2026-12-13) |
| DEV-100 | Build MS-06: characters | MS-06 | CHAR-01 to CHAR-04, CHAR-06, CHAR-07 | DEV-080, DEV-032 | ROADMAP §3 criteria hold | L | Done (M6, approved 2026-12-14; CHAR-03 AC2 for expressions and CHAR-04 AC1 e2e moved to a later milestone) |
| DEV-110 | Build MS-07: export and tasks | MS-07 | EXPORT-02 to EXPORT-05, TASK-02, TASK-03 | DEV-061, DEV-070, DEV-090 | ROADMAP §3 criteria hold | L | Done (M4 subset, approved 2026-12-13) |
| DEV-111 | Export Manager, Task center, estimates and range: the rest of DEV-110 | MS-07 | EXPORT-02 to EXPORT-04, TASK-02, TASK-03, TIME-04 | DEV-061 | Their criteria the readiness report left open (§5) pass | L | Done 2026-12-18 (MG-2, on `feat/req-11-dev-111`, owner-approved; open: EXPORT-02 AC3 and REQ-11 AC4 estimates, Windows memory figure, screens against screenshots; [evidence](evidence/DEV-111.json)) |
| DEV-120 | Build MS-08: models (only if a gated feature needs it) | MS-08 | MODEL-01 to MODEL-03, SYS-09 | DEV-061, DEV-025 | ROADMAP §3 criteria hold | M | Blocked: no gated feature has passed |
| DEV-130 | Build MS-09: background removal (gated; the AI Director moved to MS-13 on 2026-12-12) | MS-09 | CHAR-05 | DEV-080, DEV-120 | ROADMAP §3 criteria hold for the features that passed | L | Blocked: CHAR-05 gate not passed; AI-01, AI-02 Deferred |
| DEV-140 | Build MS-10: voice and lip sync (gated) | MS-10 | VOICE-01 to VOICE-06, LIP-01, LIP-02 | DEV-090, DEV-100, DEV-120 | ROADMAP §3 criteria hold for the features that passed | L | Blocked: gates not passed (TE-05 listening, TE-13 accuracy) |
| DEV-141 | Khmer voiceover slice with VoxCPM2, ahead of MS-10 (owner deviation, DEC-039) | MS-10 | VOICE-06 (part), VOICE-02 (part) | DEV-043 | Script import, per-line generation, preview, regenerate and sync work in the app with the real model; tests pass; listening test still open | M | Merged to main (b57bdd3); approved with conditions by the owner 2026-12-19. Conditions: C1 the consent fix (V-1, V-2) met: merged to main in PR #47 (804312d, 2026-12-19); C2 the `voxcpm` code licence, the weights' terms and the community kit's provenance verified before release (release blocker); C3 native-listener test (TE-05, PQ-13); C4 Windows (B-05); C5 sidecar packaging and checksums (MS-08); C6 AI-label decision for exports |
| DEV-150 | Build MS-11: installers and updates (Windows and macOS) | MS-11 | SYS-11; PQ-05; DEC-032 | DEV-100, DEV-110, DEV-033, DEV-034 | ROADMAP §3 criteria hold; the full MVP_SCOPE §4 scenario passes on both tiers | M | **CANCELLED by the owner, 2026-12-19** (local Mac use only, no release; Windows part closed; the unsigned macOS DMG build and smoke test stay as built; see [DEV-150.md](tasks/DEV-150.md)). Earlier: In progress (M9 stage 1, approved 2026-12-16: an unsigned Windows installer; DEV-033, DEV-034 and the rest of DEV-110 waived for stage 1 only). The packaged smoke test, TC-004 and the desktop tests are BLOCKED until the owner names another Windows machine or a virtual machine | 2026-12-19, stage 2a on the Mac: an unsigned arm64 DMG builds, the packaged smoke test passes (16 passed, 1 skipped) and TC-004 ran in part; see DEV-150 Progress. The macOS smoke test and TC-004 are no longer BLOCKED; the Windows ones are.
| DEV-151 | Release-checklist readiness: a dry run of the release checklist (M9 stage 1) | MS-11 | RELEASE_PROCESS §3 and §6; SECURITY §14; LICENSES §6; SR-38; LIC-02 | DEV-150 (its stage-1 build; not a blocking dependency) | Every item of RELEASE_PROCESS §3 and §6 and SECURITY §14 is marked PASS, FAIL, BLOCKED or NOT_RUN with its evidence; third-party notices are generated for review; a CHANGELOG entry is written for the alpha (M9_PLAN stage 1 step 6) | S | Done (M9 stage 1; approved by the owner 2026-12-16; the BLOCKED checklist rows stay open) |
| DEV-160 | MVP integration: the MVP_SCOPE §4 scenario (M8) | M8 | MVP_SCOPE §4; TIME-01, TIME-02, AUDIO-01, CHAR-03, CAM-02 | DEV-002, DEV-057, DEV-059, DEV-082 | The ten steps pass on each MVP platform available, with the documented fallbacks; values from TE-xx recorded | L | Done (M8, closed by the owner 2026-12-16 without a recorded run; G4 waived, criteria unproven) |
| DEV-161 | Close-out of the criteria left open with no task | MG-1 | TIME-01, TIME-02, TIME-03, ANIM-01, ANIM-03, ANIM-04, ANIM-07, CAM-01, CAM-02, AUDIO-01, AUDIO-02, CHAR-03, ASSET-03, PROJ-02, PROJ-03, TIME-05 (AC2), SYS-06 (AC1, AC3) | DEV-160 | Each criterion passes, or stays open with its reason recorded (readiness report §5) | L | In progress (MG-1, plan approved 2026-12-16); stages A1 and A2 built and tested (PR #32); stage C (D5) open 2026-12-20: **COMPLETED with conditions** by the owner (AUDIO-01 AC1, the hand records, ANIM-07 renderer half, the Trash check and Windows stay open; see [DEV-161.md](tasks/DEV-161.md)). |
| DEV-162 | Recorded run of the MVP scenario (TC-001), steps 1 to 12 | MG-2 | MVP_SCOPE §4; MODEL-04 (AC1) | DEV-111, DEV-161 | Every step recorded on each machine available, with its result kept | M | Done (owner approved, 2026-12-19; the Mac run of 2026-12-18: the scenario 13 of 13, the full e2e suite 108 of 108, network none observed; NOT VERIFIED and still open: the Khmer and Korean native reading (the owner has not yet read the text), the 15 s length and 00:12:00 range end, and a Windows run; [DEV-162.md](tasks/DEV-162.md)) |

MS-12 (Could) and MS-13 (Deferred) get tasks only when the owner schedules them.

## 7. Critical path

Computed by a script over the "Depends on" column of §2 to §6 on 2026-12-11: the longest chain of tasks, counted in tasks (sizes are judgements and are not added up).

The longest chain has **18 tasks**. Several chains tie at that length; one of them is:

DEV-001 → DEV-004 → DEV-015 → DEV-014 → DEV-024 → DEV-025 → DEV-030 → DEV-040 → DEV-041 → DEV-043 → DEV-046 → DEV-047 → DEV-049 → DEV-051 → DEV-070 → DEV-090 → DEV-110 → DEV-150

**Every task on a longest chain** (26): DEV-001, DEV-003, DEV-004, DEV-013 to DEV-017, DEV-020, DEV-021, DEV-023, DEV-024, DEV-025, DEV-030, DEV-040, DEV-041, DEV-043, DEV-046, DEV-047, DEV-049, DEV-051, DEV-070, DEV-080, DEV-090, DEV-110, DEV-150.

In words: the owner's approvals and machines come first; in Phase 7 the voice, encoding, transport, baseline and parity experiments are equally critical, and the demonstration and gate decisions close it; then the scaffold, store, renderer, transport and export of MS-01, followed by MS-03 and MS-04 (tied), MS-05, MS-07 and the installer.

**What this means:** the owner tasks DEV-001, DEV-003 and DEV-004 start the critical path; nothing in Phase 7 can start before them. The fixture pack, the agreed numbers and the evaluation sets (DEV-002, DEV-005, DEV-007, DEV-009) are one task short of the longest chain, and the owner inputs (DEV-006) two, so a delay there quickly joins the critical path (slack computed by the same script).

**Off the critical path:** the gated milestones (DEV-120 to DEV-140) run in parallel with the Must milestones, so a failed gate removes features without delaying the Must work. The AI experiments are on it only because Phase 7 closes with all gates decided together (DEV-024, DEV-025).

### 7.1 Recomputed in Phase 8 (2026-12-12)

The same script, run over the updated table (59 tasks; **none** has the status Done, because none has met its "done when" with the owner's sign-off), gives a longest chain of **18 tasks**, as in Phase 5:

DEV-001 → DEV-004 → DEV-016 → DEV-023 → DEV-024 → DEV-025 → DEV-030 → DEV-040 → DEV-041 → DEV-043 → DEV-046 → DEV-047 → DEV-049 → DEV-051 → DEV-070 → DEV-090 → DEV-110 → DEV-150

Tasks on a longest chain (26): DEV-001, DEV-003, DEV-004, DEV-013 to DEV-017, DEV-020, DEV-021, DEV-023, DEV-024, DEV-025, DEV-030, DEV-040, DEV-041, DEV-043, DEV-046, DEV-047, DEV-049, DEV-051, DEV-070, DEV-080, DEV-090, DEV-110, DEV-150.

- **Why it is still 18.** The Phase 7 tasks name "both tiers" in their "done when", so they stay Blocked on B-05 and B-06, and DEV-025 and DEV-030 depend on them. The preparation tasks DEV-001 to DEV-009 were not re-checked here and keep their recorded status.
- **The path from Phase 9's start:** if the owner signs off DEV-025 and DEV-030 on the macOS evidence, with the tier parts carried as release conditions, the remaining chain is the 12 tasks DEV-030 → DEV-040 → DEV-041 → DEV-043 → DEV-046 → DEV-047 → DEV-049 → DEV-051 → DEV-080 → DEV-090 → DEV-110 → DEV-150. Source of this figure: an earlier run of the same script on 2026-12-12, when DEV-010, DEV-011, DEV-013, DEV-024 and DEV-025 were briefly marked Done (corrected since). Because DEV-030 depends only on DEV-025, the chain from DEV-030 onward does not change.
- **Off the chain but before release:** DEV-032 (part animation, before MS-06), DEV-033 (LGPL FFmpeg and legal review) and DEV-034 (macOS hardware, Apple account, shortcut mapping) feed DEV-150.

## 8. Phase 10: testing and production release

Phase 10 follows Phase 9 (the "Prompt 10" brief at the repository root). Only its readiness check has started; Phase 10 testing waits for its result and the owner's approval. IDs from DEV-170 onward are reserved for Phase 10.

| ID | Task | Phase or MS | Covers | Depends on | Done when | Size | Status |
|---|---|---|---|---|---|---|---|
| DEV-170 | Phase 10 readiness check: is Phase 9 ready for release testing? | 10 (readiness check only) | Prompt 10 §5; ROADMAP §1 (Phase 9 exit); RELEASE_PROCESS §3 and §6; DEC-032 | — | A report classifies Phase 9 as READY FOR RELEASE TESTING, READY WITH CONDITIONS or NOT READY, with evidence for each item of Prompt 10 §5, and lists by DEV ID the work that returns to Phase 9; the owner approves | M | Done (approved by the owner, 2026-12-16): Phase 9 NOT READY for release testing; decisions D1 to D9 answered by 2026-12-19 except DQ-01 and B-05, which stay open ([report](../RELEASE_TESTING_READINESS_REPORT.md); [plan](tasks/DEV-170.plan.md)) |

## 9. Phase 12: advanced animation

**Closed by the owner on 2026-12-22, with open checks** ([P12_SLICE5_REPORT.md](../P12_SLICE5_REPORT.md) §4, §5).

Phase 12 follows the Phase 12 brief (the "Prompt 12" file at the repository root). The owner approved it slice by slice, five slices from 2026-12-20 to 2026-12-22, each with **no schema change**; the rest of the brief is not planned. IDs from DEV-180 onward are reserved for Phase 12. The scope, evidence and review are in [P12_M0_PLAN.md](tasks/P12_M0_PLAN.md); the first slice plan is [P12_SLICE1_PLAN.md](tasks/P12_SLICE1_PLAN.md).

| ID | Task | Phase or MS | Covers | Depends on | Done when | Size | Status |
|---|---|---|---|---|---|---|---|
| DEV-180 | Evaluator measurement harness (POC-12-11) | 12 | P12_M0_PLAN §10; REQ-07 AC1 | — | A window-free harness times the evaluator on a deterministic fixture with warm-up and repeated runs, and a note records the numbers for this Mac; the owner approves | S | Done (approved by the owner, 2026-12-20): [results](poc/P12_MEASUREMENT_BASELINE.md) |
| DEV-181 | Evaluator determinism rule and the cache decision (P12-01) | 12 | REQ-07 AC3; ANIMATION_ENGINE §9, §10 | DEV-180 | The import lint refuses clocks and random numbers in the evaluator with a test, §9 and §10 say what exists, and a cache recommendation cites the measurements; the owner approves | S | Done (owner approved 2026-12-20) |
| DEV-182 | Key copy, paste, duplicate and scale in time (P12-02; proposed TIME-08) | 12 | REQ-07; DEC-046 | — | The proposed TIME-08 criteria are met with evidence and no schema change; the owner approves | M | Done (owner approved 2026-12-20) |
| DEV-183 | Curve graph for a key ease (P12-04; proposed ANIM-08) | 12 | `design/docs/INTERACTION_SPEC.md` §3.5; REQ-07 | — | A UI proposal is approved, then the proposed ANIM-08 criteria are met with evidence and no schema change; the owner approves | M | Done (owner approved 2026-12-20; criterion 4 restated) |

**Slice 2** (no schema change; plan [P12_SLICE2_PLAN.md](tasks/P12_SLICE2_PLAN.md), approved by the owner 2026-12-20):

| ID | Task | Phase or MS | Covers | Depends on | Done when | Size | Status |
|---|---|---|---|---|---|---|---|
| DEV-184 | Curve shapes: back, bounce and elastic (P12-03; proposed ANIM-09) | 12 | P12_M0_PLAN §8; REQ-07 | — | A UI proposal is approved, then the proposed ANIM-09 criteria are met with evidence and no schema change; the owner approves | M | Done (owner approved 2026-12-20; criterion 2 reworded) |
| DEV-185 | Pose copy and paste (P12-10; proposed CHAR-09) | 12 | P12_M0_PLAN §8; REQ-07; CHAR-02 | — | The proposed CHAR-09 criteria are met with evidence and no schema change; the owner approves | M | Done (owner approved 2026-12-20) |
| DEV-186 | Six more motion presets (P12-12; proposed ANIM-10) | 12 | P12_M0_PLAN §8; ANIM-04; DD-21, DD-22 | — | A design decision and a UI proposal are approved, then the proposed ANIM-10 criteria are met with evidence and no schema change; the owner approves | M | Done (owner approved 2026-12-20) |

**Slice 3** (no schema change; plan [P12_SLICE3_PLAN.md](tasks/P12_SLICE3_PLAN.md), approved by the owner 2026-12-20):

| ID | Task | Phase or MS | Covers | Depends on | Done when | Size | Status |
|---|---|---|---|---|---|---|---|
| DEV-187 | Value-graph model and key-value command (P12-04 groundwork; proposed ANIM-11) | 12 | P12_M0_PLAN §8, §10 (POC-12-02); REQ-07 | — | The sampled curve equals the evaluator to 1e-6, `setKeyValues` is tested, the sampling cost is measured and no schema changes; the owner approves | M | Done (owner approved 2026-12-20) |
| DEV-188 | Value graph panel, one property (P12-04; proposed ANIM-11) | 12 | P12_M0_PLAN §8; REQ-07 | DEV-187 | A design decision and a UI proposal are approved, then the proposed ANIM-11 criteria 2 to 4 are met with evidence and no schema change; the owner approves | L | Done 2026-12-20, approved by the owner |
| DEV-189 | Several properties, Bézier handles and multi-select in the value graph (P12-04; proposed ANIM-11) | 12 | P12_M0_PLAN §8; REQ-07 | DEV-188 | A UI proposal addendum is approved, then the proposed ANIM-11 criteria 5 to 7 are met with evidence and no schema change; the owner approves | M | Done 2026-12-20, approved by the owner |
| DEV-190 | End-to-end tests for the Phase 12 controls (DEV-182 to DEV-186) | 12 | P12_E2E_PLAN; REQ-07 | — | The planned e2e tests pass on the owner's Mac, each feature has a deliberate break that fails one, no app change; the owner approves | M | Completed 2026-12-20 (15 tests, 3 runs, 6 breaks) |
| DEV-191 | End-to-end tests for the value graph (DEV-188, DEV-189) | 12 | P12_E2E_VALUEGRAPH_PLAN; REQ-07 | DEV-189 | The planned e2e tests pass on the owner's Mac, each area has a deliberate break that fails one, no app change; the owner approves | M | Completed 2026-12-20 (15 tests, 3 runs, 9 breaks) |
| DEV-192 | Ripple delete and close gap for clips (P12-18 part; proposed TIME-09) | 12 | P12_SLICE4_PLAN; REQ-07 | — | A UI proposal is approved, then the proposed TIME-09 criteria are met with evidence and no schema change; the owner approves | S | Done 2026-12-20, approved by the owner |
| DEV-193 | Wave, Slide out and Pop out presets (P12-12 rest; proposed ANIM-12) | 12 | P12_SLICE4_PLAN; REQ-07 | — | The proposed ANIM-12 criteria are met with evidence and no schema change; the owner approves | S | Done 2026-12-20, approved by the owner |
| DEV-194 | Ripple trim for clips (P12-18 part; proposed TIME-10) | 12 | P12_SLICE5_PLAN; REQ-07 | DEV-192 | A UI proposal is approved, then the proposed TIME-10 criteria are met with evidence and no schema change; the owner approves | S | Done 2026-12-22, approved by the owner |
| DEV-195 | Filter and search tracks in the timeline (P12-18 part; proposed TIME-11) | 12 | P12_SLICE5_PLAN; REQ-07 | — | A UI proposal is approved, then the proposed TIME-11 criteria are met with evidence and no schema change; the owner approves | S | Done 2026-12-22, approved by the owner |
| DEV-196 | Stabilise KI-37 and KI-38 and correct three open document items | 12 | P12_SLICE5_PLAN; KNOWN_ISSUES | — | Each test passes ten full-suite runs in a row or the entry stays open with the reason; the three document items are corrected; docs check clean; the owner approves | S | Done 2026-12-22, approved by the owner |

## 10. Phase 13: script to animation

Phase 13 follows the Phase 13 brief (the "Prompt 13" file at the repository root). Only slice 1 (13.A: fixed rules, no AI model) is planned; see [P13_SLICE1_PLAN.md](tasks/P13_SLICE1_PLAN.md). IDs from DEV-200 onward are reserved for Phase 13.

| ID | Task | Phase or MS | Covers | Depends on | Done when | Size | Status |
|---|---|---|---|---|---|---|---|
| DEV-200 | Script with scenes and speakers, a voice each (proposed STORY-03) | 13 | P13_SLICE1_PLAN; REQ-01, REQ-09 | — | The proposed STORY-03 criteria are met with evidence and no schema change; the owner approves | M | Done 2026-12-22, approved by the owner |
| DEV-201 | Staging rules from a script (proposed STORY-04) | 13 | P13_SLICE1_PLAN; REQ-01 | DEV-200 | The proposed STORY-04 criteria are met with evidence and no schema change; the owner approves | L | Done 2026-12-22, approved by the owner |
| DEV-202 | Reduced AI Studio screen (proposed STORY-05) | 13 | P13_DEV202_UI_PROPOSAL; REQ-01 | DEV-200, DEV-201 | The proposed STORY-05 criteria 1 to 6 are met with evidence; the owner approves | L | Done 2026-12-22, approved by the owner |
| DEV-203 | End-to-end test and one real Khmer run to MP4 | 13 | P13_SLICE1_PLAN; REQ-01 | DEV-202 | The proposed STORY-05 criterion 7 is met and the two results are reported separately; the owner approves | M | Done 2026-12-23, approved by the owner |

## 11. Phase 14: characters from one drawing

Phase 14 follows the Phase 14 brief (the "Prompt 14" file at the repository root). Only slice 1 (14.A: cutting by hand, no AI model) is planned; see [P14_SLICE1_PLAN.md](tasks/P14_SLICE1_PLAN.md). IDs from DEV-210 onward are reserved for Phase 14.

| ID | Task | Phase or MS | Covers | Depends on | Done when | Size | Status |
|---|---|---|---|---|---|---|---|
| DEV-210 | Foundations: save a made image, part geometry, visible-pixel selection | 14 | P14_SLICE1_PLAN; CHAR-10, CHAR-11 | DEV-203 | The record's criteria are met with evidence and no schema change; the owner approves | M | Done 2026-12-23, approved by the owner |
| DEV-211 | The Cut out screen: frame, cut, joints, try a pose | 14 | P14_SLICE1_PLAN; CHAR-10, CHAR-11 | DEV-210 | The record's criteria are met with evidence and no schema change; the owner approves | L | Done 2026-12-23, approved by the owner |
| DEV-212 | Mouth from the drawing, and Wave, Point and Talk | 14 | P14_SLICE1_PLAN; CHAR-12 | DEV-211 | The record's criteria are met with evidence and no schema change; the owner approves | M | Done 2026-12-23, approved by the owner |
| DEV-213 | Character package: export and import | 14 | P14_SLICE1_PLAN; CHAR-13 | DEV-210 | The record's criteria are met with evidence and no schema change; the owner approves | M | Done 2026-12-23, approved by the owner |
| DEV-214 | Proof: automated run, then the owner's character to MP4 | 14 | P14_SLICE1_PLAN; CHAR-10, CHAR-12, CHAR-13 | DEV-211, DEV-212, DEV-213 | The record's criteria are met with evidence and no schema change; the owner approves | M | Done 2026-12-24, closed by the owner without the owner's run (not done) |

## 12. Phase 15: voice and lip sync

Phase 15 follows the Phase 15 brief (the "Prompt 15" file at the repository root), for Khmer and English only. Only slice 1 (15.A: mouths follow the sound, and English lines; no AI model) is planned; see [P15_SLICE1_PLAN.md](tasks/P15_SLICE1_PLAN.md). IDs from DEV-220 onward are reserved for Phase 15.

| ID | Task | Phase or MS | Covers | Depends on | Done when | Size | Status |
|---|---|---|---|---|---|---|---|
| DEV-220 | English dialogue lines handled as English | 15 | P15_SLICE1_PLAN; VOICE-09 | DEV-214 | The record's criteria are met with evidence and no schema change; the owner approves | S | Done 2026-12-24, approved by the owner |
| DEV-221 | The mouth rule, used by AI Studio | 15 | P15_SLICE1_PLAN; LIP-03 | DEV-214, DEV-220 | The record's criteria are met with evidence and no schema change; the owner approves | M | Done 2026-12-24, approved by the owner |
| DEV-222 | Move a mouth with a chosen voice clip in the editor | 15 | P15_SLICE1_PLAN; LIP-03 | DEV-221 | The record's criteria are met with evidence and no schema change; the owner approves | M | Done 2026-12-24, approved by the owner |
| DEV-223 | Proof: tones, real speech, then the owner's two videos | 15 | P15_SLICE1_PLAN; LIP-03, VOICE-09 | DEV-220, DEV-222 | The record's criteria are met with evidence and no schema change; the owner approves | S | In progress since 2026-12-25 |

## 13. Phase 16: templates

Phase 16 follows the owner's templates brief of 2026-12-25. Only slice 1 (save, use and share templates, and one caption style; no AI model) is planned; see [P16_SLICE1_PLAN.md](tasks/P16_SLICE1_PLAN.md). No task was to start before DEV-223 is closed; on 2026-12-25 the owner lifted that for DEV-230 only. The same day the owner paused DEV-231 to DEV-235 until Phase 16A step 1 (§14) is done, then started DEV-231 anyway; DEV-232 to DEV-235 stay paused. IDs DEV-230 to DEV-239 are reserved for Phase 16.

| ID | Task | Phase or MS | Covers | Depends on | Done when | Size | Status |
|---|---|---|---|---|---|---|---|
| DEV-230 | Template format, checks and library folder | 16 | P16_SLICE1_PLAN; PROJ-06, PROJ-07, PROJ-08 | DEV-223 | The record's criteria are met with evidence and no project schema change; the owner approves | M | In progress since 2026-12-25; the owner lifted the wait for DEV-223. Built and reviewed; the unit tests must still be run on the owner's Mac |
| DEV-231 | Save as a template, and the Templates tab | 16 | P16_SLICE1_PLAN; PROJ-07, PROJ-08 | DEV-230 | The record's criteria are met with evidence and no project schema change; the owner approves | L | In progress since 2026-12-25; started by the owner before DEV-230 is closed. Built and reviewed; the unit and desktop tests must still be run on the owner's Mac |
| DEV-232 | New project from a template | 16 | P16_SLICE1_PLAN; PROJ-06 | DEV-230, DEV-231 | The record's criteria are met with evidence and no project schema change; the owner approves | M | Not started; paused by the owner until DEV-244 is Done |
| DEV-233 | Caption style for text | 16 | P16_SLICE1_PLAN; ANIM-13 | DEV-223 | The record's criteria are met with evidence and no project schema change; the owner approves | S | Not started; waits for DEV-223; paused by the owner until DEV-244 is Done |
| DEV-234 | Export and import a template folder | 16 | P16_SLICE1_PLAN; PROJ-08 | DEV-230, DEV-231 | The record's criteria are met with evidence and no project schema change; the owner approves | M | Not started; paused by the owner until DEV-244 is Done |
| DEV-235 | Proof: the brief's 21 steps, then the owner's own run | 16 | P16_SLICE1_PLAN; PROJ-06, PROJ-07, PROJ-08, ANIM-13 | DEV-231 to DEV-234 | The record's criteria are met with evidence and no project schema change; the owner approves | M | Not started; paused by the owner until DEV-244 is Done |

## 14. Phase 16A: storytelling studio

Phase 16A follows the owner's brief of 2026-12-25 on importing AI-made pictures and storytelling. Only step 1 (bring in pictures, sort them, clear plain backgrounds, and a character library; no AI model) is planned; see [P16A_SLICE1_PLAN.md](tasks/P16A_SLICE1_PLAN.md). No code was to start before the owner's trial (step 0 in the plan), DEV-223 and DEV-230 are closed; on 2026-12-25 the owner put off the checks that need the real app and asked for the next task, which was read as lifting this for DEV-240 only. IDs DEV-240 to DEV-249 are reserved for Phase 16A.

| ID | Task | Phase or MS | Covers | Depends on | Done when | Size | Status |
|---|---|---|---|---|---|---|---|
| DEV-240 | Bring files in: drop, folders, copies, progress | 16A | P16A_SLICE1_PLAN; ASSET-05 | DEV-223, DEV-230 | The record's criteria are met with evidence and no project schema change; the owner approves | M | In progress: folder, copies and progress built and reviewed; drag and drop waits for its trial in the real app; tests wait for the owner's Mac |
| DEV-241 | Sort pictures into a character, and correct labels | 16A | P16A_SLICE1_PLAN; ASSET-06 | DEV-240 | The record's criteria are met with evidence and no project schema change; the owner approves | L | Verifying, started by the owner before DEV-240 is approved: built and reviewed; tests wait for the owner's Mac |
| DEV-242 | Clear plain backgrounds from many pictures | 16A | P16A_SLICE1_PLAN; ASSET-07 | DEV-240 | The record's criteria are met with evidence and no project schema change; the owner approves | M | In progress, started by the owner before DEV-240 is approved: built and reviewed; tests wait for the owner's Mac |
| DEV-243 | Character library | 16A | P16A_SLICE1_PLAN; CHAR-14 | DEV-223, DEV-230 | The record's criteria are met with evidence and no project schema change; the owner approves | L | Not started; waits for step 0, DEV-223 and DEV-230 |
| DEV-244 | Proof: one automated run, then the owner's own run | 16A | P16A_SLICE1_PLAN; ASSET-05 to ASSET-07, CHAR-14 | DEV-240 to DEV-243 | The record's criteria are met with evidence and no project schema change; the owner approves | M | Not started |

## 15. Phase 16B: making real videos

Phase 16B follows the owner's brief of 2026-12-25 on real-world video production. It tests the app by making videos and adds no features; see [P16B_PLAN.md](tasks/P16B_PLAN.md). Project 01 is also step 0 of Phase 16A (§14). Longer projects have no task yet. IDs DEV-250 to DEV-259 are reserved for Phase 16B.

| ID | Task | Phase or MS | Covers | Depends on | Done when | Size | Status |
|---|---|---|---|---|---|---|---|
| DEV-250 | Production pack, guide and records for the first real videos | 16B | P16B_PLAN, Gate B | — | The record's criteria are met with evidence; the owner approves | S | In progress since 2026-12-25; waits for the owner's corrections to the Khmer |
| DEV-251 | Project 01, a 30-second video with one character | 16B | P16B_PLAN, Gates C and D; P16A step 0 | DEV-250 | The record's criteria are met with evidence; the owner approves | M | Not started; made by the owner on the Mac |
| DEV-252 | Project 02, a 1-minute conversation between two characters | 16B | P16B_PLAN, Gate E | DEV-251 | The record's criteria are met with evidence; the owner approves | M | Not started |
| DEV-253 | Quality scores, gap report, 16C and 16D lists, and the readiness report | 16B | P16B_PLAN, Gates G and H | DEV-251, DEV-252 | The record's criteria are met with evidence; the owner approves | M | Not started |
| DEV-254 | Voiceover screen: keep recordings, ask before voices are lost or reset, typed numbers stay; a sync never leaves a project that cannot be saved | 16B | P16C_PLAN §9 and §12; KI-47 to KI-49, KI-54; VOICE-04 | — | The record's criteria are met with evidence and no project schema change; the owner approves | S | In progress since 2026-12-25; built and reviewed; the tests must still be run on the owner's Mac |

## 16. Phase 16C: better animation and easier editing

Phase 16C follows the owner's brief of 2026-12-25; see [P16C_PLAN.md](tasks/P16C_PLAN.md). Its improvements wait for the results of Projects 01 and 02, except DEV-262, which the owner approved with its own plan ([P16C_ACTING_MOVES_PLAN.md](tasks/P16C_ACTING_MOVES_PLAN.md)) to start after Project 01 and Phase 16A step 1, and before Project 02. DEV-260, DEV-261, DEV-263 to DEV-266 (P16C_PLAN §9) and DEV-267 (walk with legs, in the acting moves plan) are proposals and are not listed here. IDs DEV-260 to DEV-269 are reserved for Phase 16C.

| ID | Task | Phase or MS | Covers | Depends on | Done when | Size | Status |
|---|---|---|---|---|---|---|---|
| DEV-262 | Acting moves: blink, breathe, point and lower, walk with pictures | 16C | P16C_ACTING_MOVES_PLAN; CHAR-15, CHAR-16 | DEV-244, DEV-251, DEV-254 | The record's criteria are met with evidence and no project schema change; the owner approves | L | Not started; plan approved by the owner; waits for DEV-251, DEV-244 and DEV-254 |

## 17. Phase 16D: speed, stability and Windows

Phase 16D follows the owner's brief of 2026-12-25; see [P16D_PLAN.md](tasks/P16D_PLAN.md). It waits for Project 02 and Phase 16C, except DEV-270, which the owner approved to start now. IDs DEV-270 to DEV-279 are reserved for Phase 16D; the others are provisional and appear only in the plan.

| ID | Task | Phase or MS | Covers | Depends on | Done when | Size | Status |
|---|---|---|---|---|---|---|---|
| DEV-270 | Smooth playback in the Editor, and an export that stops when the graphics restart | 16D | P16D_PLAN §12 and §15; KI-56, KI-57 | — | The record's criteria are met with evidence and no project schema change; the owner approves | S | In progress since 2026-12-25; built and reviewed; the tests must still be run on the owner's Mac |

## 18. Build from a plan (prompt to animation, step 1)

The app builds an animation from a checked text plan, with no AI model; see [BUILD_FROM_PLAN_PLAN.md](tasks/BUILD_FROM_PLAN_PLAN.md). On 2026-12-25 the owner lifted the wait for Project 02 and approved [PROMPT_TO_ANIMATION_PLAN.md](tasks/PROMPT_TO_ANIMATION_PLAN.md): the app reads a typed prompt with fixed rules, and DEV-284 to DEV-287 were added. Before that, it was to start after Project 02. Whether it goes before or after the other work of Phases 16C and 16D is decided when DEV-253 has written those lists. Each task is approved on its own.

| ID | Task | Phase or MS | Covers | Depends on | Done when | Size | Status |
|---|---|---|---|---|---|---|---|
| DEV-280 | A story plan: its format, its check, and the list of what the project offers | After Project 02 | BUILD_FROM_PLAN_PLAN; STORY-06 | DEV-252 and DEV-262, both waived | The record's criteria are met with evidence and no project schema change; the owner approves | M | Built and reviewed, ready for the owner's approval; revision 2 approved and the waits lifted by the owner |
| DEV-281 | The builder: an animation from a checked plan | After Project 02 | BUILD_FROM_PLAN_PLAN; STORY-07 | DEV-280 | The record's criteria are met with evidence and no project schema change; the owner approves | L | Built 2026-12-25; VERIFYING; not approved |
| DEV-282 | Plans in AI Studio, and a question before Sync | After Project 02 | BUILD_FROM_PLAN_PLAN; STORY-08 | DEV-281 | The record's criteria are met with evidence and no project schema change; the owner approves | M | Cancelled 2026-12-25: replaced by DEV-286 |
| DEV-283 | Proof: a one-minute story in the pose style, on the owner's Mac | After Project 02 | BUILD_FROM_PLAN_PLAN; STORY-07 | DEV-251, DEV-252, DEV-282 | The record's criteria are met with evidence and no project schema change; the owner approves | S | Cancelled 2026-12-25: replaced by DEV-287 |
| DEV-284 | The prompt reader and the picture list | Prompt to animation | PROMPT_TO_ANIMATION_PLAN; STORY-09 | DEV-280 | The record's criteria are met with evidence and no project schema change; the owner approves | L | Built 2026-12-25; VERIFYING, waits for prompts from the owner |
| DEV-285 | Weather, a camera that follows, and using objects | Prompt to animation | PROMPT_TO_ANIMATION_PLAN; STORY-10 | DEV-281 | The record's criteria are met with evidence and no project schema change; the owner approves | L | Not started; plan approved by the owner |
| DEV-286 | The Animation prompt screen, and a question before Sync | Prompt to animation | PROMPT_TO_ANIMATION_PLAN; STORY-11 | DEV-281, DEV-284 | The record's criteria are met with evidence and no project schema change; the owner approves | M | Built 2026-12-25; VERIFYING; not approved |
| DEV-287 | Proof: the door example and two other stories, on the owner's Mac | Prompt to animation | PROMPT_TO_ANIMATION_PLAN; STORY-11 | DEV-262, DEV-285, DEV-286 | The record's criteria are met with evidence and no project schema change; the owner approves | S | Not started; plan approved by the owner |
| DEV-288 | A Paper puppet style for prompt animations | Prompt to animation | PAPER_PUPPET_PLAN; STORY-12 | DEV-280, DEV-281, DEV-284, DEV-286, all waived | The record's criteria are met with evidence and no project schema change; the owner approves | M | COMPLETED: approved by the owner, 2026-12-26 |

---

## Change history

| Date | Change |
|---|---|
| 2026-12-11 | Placeholder created in Phase 5 (owner-approved) |
| 2026-12-11 | Written in Phase 5, Stage G: preparation tasks (including the fixture pack, MR-10), one task per experiment, Phase 8, MS-01 and MS-02 in detail, later milestones, and the critical path computed by script |
| 2026-12-11 | Stage J: DEV-008 status updated |
| 2026-12-12 | Phase 8: statuses of DEV-010 to DEV-025, DEV-030, DEV-031, DEV-120 to DEV-140 updated; DEV-032 to DEV-035 added; DEV-040, DEV-100, DEV-130, DEV-150 revised (macOS, AI Director deferred); §7.1 critical path recomputed by script; no task marked Done (statuses corrected after the Phase 8 review) |
| 2026-12-12 | Phase 8 architect review: DEV-035 covers the M0–M1 owner inputs |
| 2026-12-12 | DEV-035 Done: owner decisions recorded |
| 2026-12-12 | M0 (Phase 9): DEV-040, DEV-041, DEV-042, DEV-055 statuses (M0 parts implemented, awaiting approval); DEV-043 moved to M1; DEV-030 waiver for M0 noted |
| 2026-12-12 | M0 approved by the owner: DEV-040 Done; DEV-041 and DEV-055 in progress |
| 2026-12-13 | M1 approved by the owner: DEV-041 to DEV-045 and DEV-050 Done; the DEV-070 M1 subset Done |
| 2026-12-13 | M2 planned and approved: DEV-046, DEV-060 (part) and DEV-080 (subset) in progress |
| 2026-12-13 | M2 built: DEV-046, DEV-060 (part) and DEV-080 (subset) ready for approval |
| 2026-12-13 | M2 approved by the owner: DEV-046 Done; the DEV-060 M2 part and the DEV-080 subset Done; their other parts stay for M3 |
| 2026-12-13 | M3 planned: DEV-047 and DEV-090 (subset) awaiting approval; DEV-081 and DEV-062 proposed |
| 2026-12-13 | M3 approved by the owner: DEV-062 and DEV-081 added; DEV-047, DEV-062, DEV-081 and the DEV-090 subset in progress; DEV-061 waived for DEV-090 |
| 2026-12-12 | M1 plan approved: DEV-043 to DEV-045, DEV-050 and the DEV-070 subset scheduled; DEV-051 waived for the subset |
| 2026-12-12 | DEV-141 added: Khmer voiceover slice (DEC-039), started by the owner ahead of MS-10 |
| 2026-12-12 | M1 implemented: DEV-041, DEV-050 and the DEV-070 subset ready for approval; DEV-042 to DEV-045 implemented, records waiting on their dependencies (M1 report) |
| 2026-12-13 | M3 ready for approval: DEV-047, DEV-062, DEV-081 and the DEV-090 subset (M3 report) |
| 2026-12-13 | M3 approved by the owner: DEV-062 and DEV-081 Done; the DEV-047 M3 part and the DEV-090 subset Done; the audio clock and the other DEV-090 parts stay for M4 and later |
| 2026-12-13 | M4 planned: DEV-048, DEV-049 and DEV-110 (subset) awaiting approval; DEV-071 and DEV-091 proposed |
| 2026-12-13 | M4 approved by the owner: DEV-071 and DEV-091 added; DEV-048, DEV-049, DEV-071, DEV-091 and the DEV-110 subset in progress; DEV-061 waived for DEV-091 and DEV-110 |
| 2026-12-13 | M4 ready for approval: DEV-048, DEV-049, DEV-071, the DEV-091 M4 part and the DEV-110 subset (M4 report) |
| 2026-12-13 | M4 approved by the owner: DEV-048 and DEV-071 Done; DEV-049 Done for macOS; the DEV-091 M4 part and the DEV-110 subset Done; the rest stays for later milestones |
| 2026-12-13 | M6 planned: DEV-032 and DEV-100 awaiting approval; M5 not built (no gated feature has passed) |
| 2026-12-13 | M6 approved by the owner: DEV-032 and DEV-100 in progress; DEV-080's open parts waived for DEV-100 |
| 2026-12-13 | M6 ready for approval: DEV-032 and DEV-100 (M6 report) |
| 2026-12-14 | M6 approved by the owner: DEV-032 and DEV-100 Done; CHAR-03 AC2 (expressions) and CHAR-04 AC1 (e2e) move to a later milestone |
| 2026-12-14 | M8 planned: DEV-002, DEV-057 and DEV-059 (subset) awaiting approval; DEV-082 and DEV-160 proposed |
| 2026-12-14 | M8 approved by the owner: DEV-082 and DEV-160 added; DEV-002, DEV-057, DEV-059 (subset), DEV-082 and DEV-160 in progress; DEV-055 waived for DEV-057 and DEV-059 |
| 2026-12-15 | M8: DEV-002 (fixture pack) ready for approval |
| 2026-12-15 | M8: DEV-002 approved by the owner, Done |
| 2026-12-15 | M8: DEV-082 (presets and text) ready for approval |
| 2026-12-15 | M8: DEV-082 approved by the owner, Done |
| 2026-12-15 | M8: DEV-059 (settings and the Shortcuts screen) ready for approval |
| 2026-12-15 | M8: DEV-059 approved by the owner, Done |
| 2026-12-15 | M8: DEV-057 (shortcut registry, palette and application menu) built, tested and reviewed; ready for approval |
| 2026-12-15 | M8: DEV-057 approved by the owner, Done |
| 2026-12-16 | M8: DEV-160 completes without a Windows run of the scenario (owner decision); the M8 report records Windows as not run |
| 2026-12-16 | M8: DEV-160 closed by the owner without a recorded run of the scenario (G4 waived; no criterion status changes), Done |
| 2026-12-16 | M8 approved by the owner ("approve M8, keep the rest open"); the open decisions in the M8 report §12 stay open |
| 2026-12-16 | M9 planned and approved by the owner (option A, stage 1): DEV-150 in progress; DEV-033, DEV-034 and the rest of DEV-110 waived for stage 1 only |
| 2026-12-16 | DEV-150: the packaged smoke test, TC-004 and the desktop tests BLOCKED on the development PC (the owner does not want the app window there) |
| 2026-12-16 | DEV-033: read-only research recorded; the build, the experiments and the legal review have not started |
| 2026-12-16 | DEV-151 added with the owner's approval (release-checklist dry run, M9 stage 1 step 6); in progress |
| 2026-12-16 | DEV-151 ready for the owner's approval (gates G1 to G6 pass; G2 reviewed by the system architect) |
| 2026-12-16 | DEV-151 approved by the owner, Done |
| 2026-12-16 | §8 added: Phase 10, with DEV-170 (the readiness check, plan approved by the owner); IDs from DEV-170 reserved for Phase 10 |
| 2026-12-16 | DEV-170 approved by the owner, Done: Phase 9 NOT READY for release testing |
| 2026-12-16 | Must gaps plan (MG-1 in full, MG-2 in outline) approved by the owner: DEV-063, DEV-111, DEV-161 and DEV-162 added; DEV-055 waived for DEV-056 and DEV-058; DEV-056, DEV-058, DEV-063 and DEV-161 in progress |
| 2026-12-16 | DEV-161: stage A1 item 3 (Layers drag and the missing tests) built; the Edit menu (A2) and the desktop records (C) are open |
| 2026-12-17 | DEV-056, DEV-058 and DEV-063 approved by the owner, Done (their records were completed in PR #30, #29 and #27); the open items are in each row |
| 2026-12-17 | DEV-061 (MG-1 exit) ready for the owner's approval: DEV-055 and DEV-161 rows updated for PR #33 and #32; DEV-064 added for the header heights and REQ-12 AC5 (owner) |
| 2026-12-18 | DEV-061 signed by the owner, Done: MS-02 exits with conditions; DEV-055 and DEV-161 stay in progress for stage C |
| 2026-12-18 | DEV-111 planned and started (stage A1) under the standing MG-2 approval |
| 2026-12-18 | DEV-051 task plan approved by the owner with the recommended answers; it starts when DEV-111 and DEV-162 are Done |
| 2026-12-18 | DEV-162 task plan approved by the owner with the recommended answers; it starts when DEV-111 is Done |
| 2026-12-18 | DEV-162 done and ready for approval: the recorded run on the Mac, results kept outside the repository |
| 2026-12-18 | DEV-064 built and approved by the owner, Done: plan approved with the recommended answers (Preview 47 px) |
| 2026-12-18 | MG-2 plan approved by the owner ([MG2_PLAN.md](tasks/MG2_PLAN.md)): records for DEV-064, DEV-111, DEV-162 and DEV-051 created; DEV-064 scheduled first in MG-2; DEV-111 and DEV-162 added as dependencies of DEV-051; DEV-161 waived for DEV-162 |
| 2026-12-19 | DEV-065 added (the SR-49 linked-path grant, Proposed) after the owner's decision D4; DEV-170 row: D1 to D9 answered except DQ-01 and B-05 |
| 2026-12-19 | DEV-162 approved by the owner, Done; the row no longer says the Khmer and Korean text was read (it is not verified); DEV-051 can start |
| 2026-12-19 | DEV-051 started: the MG-2 report written as a draft (MS-01 exit with conditions proposed); e2e run and QA review pending |
| 2026-12-19 | DEV-051: the full e2e run recorded (108 passed, 1 skipped); QA review not run |
| 2026-12-19 | DEV-051: qa-engineer review (PASS WITH FIXES) applied to the MG-2 report; one e2e flake recorded as not identified |
| 2026-12-19 | DEV-051 Done: the owner signed the MS-01 exit with conditions A to C |
| 2026-12-19 | DEV-141: approved with conditions C1 to C6 by the owner; licences are a release blocker (security review V-1 to V-6; consent fix merged to main in PR #47, C1 met) |
| 2026-12-19 | DEV-141: C1 recorded as met (PR #47, 804312d); C2 to C6 stay open |
| 2026-12-19 | DEV-141: V-4 (model checksums) and V-6 (no interpreter override when packaged) built; C5 stays open |
| 2026-12-19 | DEV-065 task plan written, AWAITING_APPROVAL (four questions for the owner) |
| 2026-12-19 | M9 stage 2 plan approved by the owner ([M9_STAGE2_PLAN.md](tasks/M9_STAGE2_PLAN.md)): stage 2a only; DEV-150, DEV-033 and DEV-034 stay as they are until 2a work starts |
| 2026-12-19 | DEV-150: M9 stage 2a built and reviewed on the Mac (partly met); the scenario on the installed build did not run |
| 2026-12-19 | DEV-065 plan approved by the owner with the recommended answers; the build waits for a branch |
| 2026-12-19 | DEV-065 built on its branch and ready for the owner's approval; KI-25 fixed there, KI-31 to KI-33 added |
| 2026-12-19 | DEV-065 approved by the owner, Done on its branch (merge pending): KI-31 and KI-33 fixed at the owner's request, KI-32 open |
| 2026-12-19 | DEV-065: follow-up security review applied (PASS WITH FIXES, KI-34 left open) |
| 2026-12-19 | DEV-033 and DEV-034: recommended answers added as PROPOSED for the owner to confirm; CLAUDE.md stage line records M9 stage 2a |
| 2026-12-19 | DEV-065 merged into main by the owner's approval; DEV-066 added (Proposed): the bulk relink of KI-32 |
| 2026-12-19 | DEV-033 stage 2b (the macOS LGPL build, tested and bundled) and DEV-034 (the owner's four answers recorded); statuses unchanged |
| 2026-12-19 | DEV-034: the Cmd shortcut map written (INTERACTION_SPEC §9.1), PROPOSED |
| 2026-12-19 | DEV-033: the release signing script `sign-macos-release.sh` written and dry-run tested with an ad-hoc identity |
| 2026-12-19 | DEV-066 built and reviewed; awaiting the owner's approval |
| 2026-12-19 | DEV-150 cancelled by the owner (local Mac use only, no release; Windows part closed); DEV-033 and DEV-034 unchanged |
| 2026-12-19 | DEV-033 and DEV-034 descoped to local-Mac-only by the owner; statuses unchanged |
| 2026-12-19 | DEV-033 READY_FOR_APPROVAL (local-Mac scope; evidence and architecture review recorded) |
| 2026-12-19 | DEV-033 COMPLETED at the local-Mac-only scope (owner approval; entitlements risk accepted as local-only) |
| 2026-12-20 | DEV-055 and DEV-161 completed with conditions by the owner; DEV-150 cancelled earlier; DEV-034 code change 2 made |
| 2026-12-20 | §9 added: Phase 12 slice 1, DEV-180 to DEV-183 (plan approved by the owner on 2026-12-20; DEV-180 started); IDs from DEV-180 reserved for Phase 12 |
| 2026-12-20 | §9: the slice 1 plan approved by the owner; DEV-180 IN_PROGRESS |
| 2026-12-20 | DEV-180 ready for the owner's approval (the measurement harness and its results note) |
| 2026-12-20 | DEV-180 approved by the owner, Done |
| 2026-12-20 | DEV-181 started (DEV-180 is Done) |
| 2026-12-20 | DEV-181 ready for the owner's approval |
| 2026-12-20 | DEV-181 approved by the owner and completed |
| 2026-12-20 | DEV-182 started; built, tests added, in verification |
| 2026-12-20 | DEV-182 ready for the owner's approval |
| 2026-12-20 | DEV-182 approved by the owner and completed |
| 2026-12-20 | DEV-183 started; UI proposal drafted (P12_DEV183_UI_PROPOSAL) |
| 2026-12-20 | DEV-183 UI proposal approved by the owner; code started |
| 2026-12-20 | DEV-183 built and reviewed; gate G4 FAIL on criterion 4 until the owner decides |
| 2026-12-20 | DEV-183 criterion 4 restated by the owner; ready for approval |
| 2026-12-20 | DEV-183 approved by the owner and completed |
| 2026-12-20 | §9: Phase 12 slice 2 planned (DEV-184 to DEV-186, no schema change; P12_SLICE2_PLAN); records AWAITING_APPROVAL |
| 2026-12-20 | §9: the slice 2 plan approved by the owner; DEV-184 to DEV-186 not started |
| 2026-12-20 | DEV-184 started; UI proposal drafted (P12_DEV184_UI_PROPOSAL) |
| 2026-12-20 | DEV-184 UI proposal approved by the owner; code built and reviewed; ready for approval |
| 2026-12-20 | DEV-184 approved by the owner and completed |
| 2026-12-20 | DEV-185 started, built and reviewed; ready for approval |
| 2026-12-20 | DEV-185 approved by the owner and completed |
| 2026-12-20 | DEV-186 started; UI proposal drafted (P12_DEV186_UI_PROPOSAL) |
| 2026-12-20 | DEV-186 UI proposal approved by the owner (DD-29 added); built and reviewed; ready for approval |
| 2026-12-20 | DEV-186 approved by the owner and completed |
| 2026-12-20 | DEV-182 follow-up: a pasted part key is clamped by its absolute value (owner request) |
| 2026-12-20 | DEV-185 follow-up: stored numbers held inside the schema's ±1e9 at the source (owner request) |
| 2026-12-20 | §9: Phase 12 slice 3 planned (DEV-187 to DEV-189, the value graph, no schema change; P12_SLICE3_PLAN); records AWAITING_APPROVAL |
| 2026-12-20 | §9: the slice 3 plan approved by the owner; DEV-187 to DEV-189 not started |
| 2026-12-20 | DEV-187 started |
| 2026-12-20 | DEV-187 built and reviewed; ready for approval |
| 2026-12-20 | DEV-187 approved by the owner and completed |
| 2026-12-20 | §9: e2e tests for DEV-182 to DEV-186 planned (DEV-190; P12_E2E_PLAN); record AWAITING_APPROVAL |
| 2026-12-20 | DEV-190 plan approved by the owner; started |
| 2026-12-20 | DEV-188 started; UI proposal drafted (P12_DEV188_UI_PROPOSAL) |
| 2026-12-20 | DEV-188 UI proposal approved by the owner (DD-30 added; ANIM-11 criterion 10 reworded); code started |
| 2026-12-20 | DEV-188 built and reviewed; approved by the owner |
| 2026-12-20 | DEV-190 e2e file passes three runs and six deliberate breaks fail it; approved by the owner; COMPLETED |
| 2026-12-20 | DEV-189 started; UI proposal addendum drafted (P12_DEV189_UI_PROPOSAL) |
| 2026-12-20 | DEV-189 UI proposal addendum approved by the owner (DD-31 added); built and reviewed; approved by the owner |
| 2026-12-20 | §9: e2e tests for the value graph planned (DEV-191; P12_E2E_VALUEGRAPH_PLAN); record AWAITING_APPROVAL |
| 2026-12-20 | DEV-191 plan approved by the owner; started |
| 2026-12-20 | §9: slice 4 planned (DEV-192 ripple, DEV-193 presets; P12_SLICE4_PLAN); records AWAITING_APPROVAL |
| 2026-12-20 | Slice 4 plan approved by the owner with the recommended answers; TIME-09 and ANIM-12 added to FEATURES §11; no task started |
| 2026-12-20 | DEV-193 started (Wave, Slide out, Pop out) |
| 2026-12-20 | DEV-193 built and reviewed; approved by the owner; COMPLETED |
| 2026-12-20 | DEV-192 started; UI proposal drafted (P12_DEV192_UI_PROPOSAL) |
| 2026-12-20 | DEV-191 e2e file passes three runs and nine deliberate breaks fail it; approved by the owner; COMPLETED |
| 2026-12-20 | DEV-192 UI proposal approved by the owner; built and reviewed; approved by the owner; COMPLETED |
| 2026-12-22 | §9: slice 5 planned (DEV-194 ripple trim, DEV-195 track filter, DEV-196 housekeeping; P12_SLICE5_PLAN); records AWAITING_APPROVAL |
| 2026-12-22 | Slice 5 plan approved by the owner with the recommended answers; TIME-10 and TIME-11 added to FEATURES §11; no task started |
| 2026-12-22 | DEV-196 started (KI-37, KI-38, three document corrections) |
| 2026-12-22 | DEV-196 done and ready for approval: KI-37 fixed, KI-38 not reproduced, KI-39 and KI-40 filed, DEC-053 (PROPOSED) |
| 2026-12-22 | DEV-196 approved by the owner; COMPLETED |
| 2026-12-22 | DEV-195 built and reviewed; ready for the owner's approval |
| 2026-12-22 | DEV-195 approved by the owner; COMPLETED |
| 2026-12-22 | DEV-194 UI proposal approved by the owner; built and reviewed; ready for the owner's approval |
| 2026-12-22 | DEV-194 approved by the owner; COMPLETED |
| 2026-12-22 | §9: Phase 12 closed on the owner's instruction, with open checks (P12_SLICE5_REPORT); heading and introduction updated to cover all five slices |
| 2026-12-22 | §10 added: Phase 13 slice 1, DEV-200 to DEV-203, awaiting plan approval; IDs from DEV-200 reserved for Phase 13 |
| 2026-12-22 | §10: DEV-200 built and checked; waits for the owner's completion approval |
| 2026-12-22 | DEV-200 approved by the owner; COMPLETED |
| 2026-12-22 | §10: DEV-200 status reworded to "Done", the word the task checker reads for dependencies; DEV-201 started |
| 2026-12-22 | §10: DEV-201 built and checked; waits for the owner's completion approval |
| 2026-12-22 | DEV-201 approved by the owner; COMPLETED |
| 2026-12-22 | §10: DEV-202 started; in progress |
| 2026-12-22 | DEV-202 approved by the owner; COMPLETED. DEV-203 started |
| 2026-12-23 | DEV-203: the owner's real Khmer run passed; awaiting completion approval |
| 2026-12-23 | §11 added: Phase 14 slice 1, DEV-210 to DEV-214, plan approved by the owner; not started; IDs from DEV-210 reserved for Phase 14 |
| 2026-12-23 | DEV-203 approved by the owner; COMPLETED. DEV-210 started |
| 2026-12-23 | DEV-210 built and reviewed; awaiting completion approval |
| 2026-12-23 | DEV-210 approved by the owner; COMPLETED |
| 2026-12-23 | DEV-211 started |
| 2026-12-23 | DEV-211 built and reviewed; awaiting completion approval |
| 2026-12-23 | DEV-211 approved by the owner; COMPLETED |
| 2026-12-23 | DEV-212 started |
| 2026-12-23 | DEV-212 built and reviewed; awaiting completion approval |
| 2026-12-23 | DEV-212 completion approved by the owner |
| 2026-12-23 | DEV-213 built and reviewed; awaiting completion approval |
| 2026-12-23 | DEV-213 completion approved by the owner |
| 2026-12-23 | DEV-212 and DEV-213 rows: status worded "Done", as the task checker reads it |
| 2026-12-23 | DEV-214 started |
| 2026-12-24 | §12 added: Phase 15 slice 1, DEV-220 to DEV-223, plan approved by the owner; not started; IDs from DEV-220 reserved for Phase 15 |
| 2026-12-24 | DEV-214 closed by the owner without the owner's run; COMPLETED. DEV-220 started |
| 2026-12-24 | DEV-220 built and reviewed; awaiting completion approval |
| 2026-12-24 | DEV-220 approved by the owner; COMPLETED |
| 2026-12-24 | DEV-221 built and reviewed; awaiting completion approval |
| 2026-12-24 | DEV-221 approved by the owner; COMPLETED |
| 2026-12-24 | DEV-222 built and reviewed; awaiting completion approval |
| 2026-12-24 | DEV-222 approved by the owner; COMPLETED |
| 2026-12-25 | DEV-223 started; tests written, the runs on the owner's Mac not done |
| 2026-12-25 | §13 added: Phase 16 slice 1, DEV-230 to DEV-235, plan approved by the owner; not started, waits for DEV-223; IDs from DEV-230 reserved for Phase 16 |
| 2026-12-25 | DEV-230 started; the owner lifted the wait for DEV-223, for this task only |
| 2026-12-25 | DEV-230 built and reviewed; VERIFYING, gate G3 waits for the unit tests on the owner's Mac |
| 2026-12-25 | §14 added: Phase 16A step 1, DEV-240 to DEV-244, plan approved by the owner; not started; IDs from DEV-240 reserved for Phase 16A. §13: DEV-232 to DEV-235 paused by the owner until DEV-244 is Done; DEV-231 started by the owner |
| 2026-12-25 | §15 added: Phase 16B, DEV-250 to DEV-253, plan approved by the owner; DEV-250 started. §14: the ID range of Phase 16A ends at DEV-249 |
| 2026-12-25 | §13: DEV-231 built and reviewed; VERIFYING, gate G3 waits for the runs on the owner's Mac |
| 2026-12-25 | §15: DEV-254 added (three Voiceover fixes), approved with the Phase 16C plan; waits until DEV-231 is committed. DEV-260 to DEV-266 stay provisional in P16C_PLAN and are not listed here |
| 2026-12-25 | §15: DEV-254 started after DEV-231 was committed, KI-54 added to it by the owner, built and reviewed; VERIFYING, gate G3 waits for the runs on the owner's Mac |
| 2026-12-25 | §16 added: Phase 16C, with DEV-262 only, plan approved by the owner; not started. IDs DEV-260 to DEV-269 reserved for Phase 16C |
| 2026-12-25 | §14: DEV-240 started before step 0, DEV-223 and DEV-230 are closed; all but drag and drop built and reviewed |
| 2026-12-25 | §14: DEV-241 started by the owner before DEV-240 is approved; its tick boxes built |
| 2026-12-25 | §14: DEV-241 built and reviewed: the sort window, Edit… and the filters |
| 2026-12-25 | §14: DEV-242 started by the owner before DEV-240 is approved; built and reviewed |
| 2026-12-25 | §17 added: Phase 16D, with DEV-270 only, approved by the owner and built; VERIFYING, gate G3 waits for the runs on the owner's Mac |
| 2026-12-25 | §18 added: DEV-280 to DEV-283, build an animation from a plan, approved by the owner; not started |
| 2026-12-25 | §18: DEV-280 to DEV-283: revision 2 of the plan (effects) waits for the owner's approval |
| 2026-12-25 | §18: DEV-284 to DEV-287 added (prompt to animation without a language model, owner approval); DEV-282 and DEV-283 replaced; revision 2 approved; DEV-280 and DEV-284 started |
| 2026-12-25 | §18: DEV-280 built and reviewed, ready for approval; DEV-284 built, VERIFYING. The waiting tests of DEV-223 to DEV-270 run on the owner's Mac; results in their records |
| 2026-12-25 | §18: DEV-281 and DEV-286 built (the owner lifted the wait for the reader's test), VERIFYING |
| 2026-12-26 | §18: DEV-288 added (Paper puppet style, owner approval of the plan); steps 1 to 5 built |
| 2026-12-26 | §18: DEV-288: step 6 (screen) built |
| 2026-12-26 | §18: DEV-288: trial and review done |
| 2026-12-26 | §18: DEV-288 approved by the owner |
