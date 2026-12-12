# Acceptance criteria

Where each acceptance criterion stands in the MVP, and how it is tested. The criterion texts are not copied here: requirement criteria are in [PRODUCTION_HANDOFF_REQUIREMENTS.md](../../design/docs/PRODUCTION_HANDOFF_REQUIREMENTS.md) and feature criteria in [FEATURES.md](../01-product/FEATURES.md) §8. Neither text is changed by this document (`docs/01-product/PRD.md:64`).

- **Status:** PROPOSED. Written in Phase 5, Stage H. No criterion has been tested.
- **Responsible role:** QA Engineer · **Approver:** project owner · **Date:** 2026-12-11
- **Readers:** whoever builds or signs off a milestone or a release.
- **Related:** [MVP_SCOPE.md](../01-product/MVP_SCOPE.md) §3, §5 · [PRD.md](../01-product/PRD.md) §6 (RA-01 to RA-20) · [TEST_PLAN.md](TEST_PLAN.md) · [PERFORMANCE.md](PERFORMANCE.md) · [TRACEABILITY_MATRIX.md](TRACEABILITY_MATRIX.md)

## 1. How to read this document

- **Test names** start with the criterion ID (DEC-004; [TEST_PLAN.md](TEST_PLAN.md) §1), so a criterion's tests are found by searching for its ID.
- **A criterion passes** only when every part of it passes with evidence, on both tiers where it involves hardware.
- **Status** of each requirement criterion in the MVP:
  - **In MVP:** tested as written, or as reworded by the RA item in the note. A reworded criterion keeps its ID; the rewording is recorded in PRD §6 and does not change the requirement text.
  - **In part:** some clauses are outside the MVP (MVP_SCOPE §3); the rest is tested.
  - **Gated:** tested only if its Should feature passes its gate (MVP_SCOPE §5).
  - **Capacity:** tested only if its Should† feature is built.
  - **Blocked:** cannot be tested until an owner decision is made.
  - **Open:** the documents disagree, or a clause is out of scope without a recorded rewording; the owner decides (§5).
  - **Outside:** not in the MVP; recorded as "outside the MVP" (`docs/01-product/PRD.md:64`; MVP_SCOPE §3).
- **Feature criteria** cite the requirement criteria they implement. The "Feature criteria" column was built by a script that reads the "REQ-xx ACn" mentions in FEATURES §8 (2026-12-11).

## 2. Requirement criteria

52 criteria across REQ-01 to REQ-12, read by a script from the requirement document on 2026-12-11. REQ-12's criteria are numbered 1, 5, 2, 3, 4 in the source (RA-19), so each row cites its line.

| Criterion | Source | Status | Feature criteria | Test | Note |
|---|---|---|---|---|---|
| REQ-01 AC1 | `PRODUCTION_HANDOFF_REQUIREMENTS.md:47` | In part | STORY-01 | E2E | Storyboard and AI Studio parts outside (RA-04); the rest needs scene segments (STORY-01, built only if capacity allows) |
| REQ-01 AC2 | `PRODUCTION_HANDOFF_REQUIREMENTS.md:48` | Gated | VOICE-04 | E2E | Needs voice generation (TE-05); a new take replaces the clip only if linked and unedited (RA-05) |
| REQ-01 AC3 | `PRODUCTION_HANDOFF_REQUIREMENTS.md:49` | In MVP | EXPORT-04, TASK-03 | E2E | Reworded: same name, status and progress in all three views (RA-01, DD-05) |
| REQ-01 AC4 | `PRODUCTION_HANDOFF_REQUIREMENTS.md:50` | Outside | — | — | Review notes are Could (TIME-07; RA-04) |
| REQ-01 AC5 | `PRODUCTION_HANDOFF_REQUIREMENTS.md:51` | In MVP | — | Lint | Checked by a lint rule, not as a product test (RA-06) |
| REQ-02 AC1 | `PRODUCTION_HANDOFF_REQUIREMENTS.md:67` | In MVP | EXPORT-03, TIME-04 | E2E | Times written as mm:ss:ff (RA-07) |
| REQ-02 AC2 | `PRODUCTION_HANDOFF_REQUIREMENTS.md:68` | In MVP | EXPORT-03, TIME-04 | E2E |  |
| REQ-02 AC3 | `PRODUCTION_HANDOFF_REQUIREMENTS.md:69` | In MVP | EXPORT-03, TIME-04 | E2E |  |
| REQ-02 AC4 | `PRODUCTION_HANDOFF_REQUIREMENTS.md:70` | In MVP | EXPORT-03, TIME-04 | E2E |  |
| REQ-03 AC1 | `PRODUCTION_HANDOFF_REQUIREMENTS.md:87` | In MVP | ANIM-01, TIME-01 | Unit, E2E | Generalised beyond the demo names (RA-08) |
| REQ-03 AC2 | `PRODUCTION_HANDOFF_REQUIREMENTS.md:88` | In MVP | ANIM-01, TIME-01 | Unit, E2E |  |
| REQ-03 AC3 | `PRODUCTION_HANDOFF_REQUIREMENTS.md:89` | In MVP | TIME-01 | Unit, E2E |  |
| REQ-03 AC4 | `PRODUCTION_HANDOFF_REQUIREMENTS.md:90` | In MVP | CAM-01, TIME-01 | Unit, E2E |  |
| REQ-04 AC1 | `PRODUCTION_HANDOFF_REQUIREMENTS.md:114` | In MVP | SYS-03 | Unit, E2E |  |
| REQ-04 AC2 | `PRODUCTION_HANDOFF_REQUIREMENTS.md:115` | In MVP | SYS-03 | Unit, E2E |  |
| REQ-04 AC3 | `PRODUCTION_HANDOFF_REQUIREMENTS.md:116` | In MVP | SYS-03 | Unit, E2E |  |
| REQ-04 AC4 | `PRODUCTION_HANDOFF_REQUIREMENTS.md:117` | In MVP | SYS-03 | Unit, E2E |  |
| REQ-04 AC5 | `PRODUCTION_HANDOFF_REQUIREMENTS.md:118` | Capacity | SYS-03, SYS-07 | Unit, E2E | Needs workspaces (SYS-07, Should†) |
| REQ-05 AC1 | `PRODUCTION_HANDOFF_REQUIREMENTS.md:135` | In part | SYS-02 | E2E | C06 links into Voice (Should) and Subtitles (Could); only links to screens that ship are testable. Not yet in MVP_SCOPE §3 (Q-04) |
| REQ-05 AC2 | `PRODUCTION_HANDOFF_REQUIREMENTS.md:136` | Open | SYS-02 | E2E | Names AI Studio, which is Deferred; no RA item rewords it. Proposed: test the leave guard on an MVP screen (Q-04) |
| REQ-05 AC3 | `PRODUCTION_HANDOFF_REQUIREMENTS.md:137` | In MVP | TASK-03 | E2E | Reworded: any failed task's Fix link opens the owning tab and item (RA-10) |
| REQ-05 AC4 | `PRODUCTION_HANDOFF_REQUIREMENTS.md:138` | In MVP | SYS-02 | E2E | Reworded: relaunch restores the route (RA-10) |
| REQ-06 AC1 | `PRODUCTION_HANDOFF_REQUIREMENTS.md:157` | In MVP | SYS-04 | Unit, E2E, manual |  |
| REQ-06 AC2 | `PRODUCTION_HANDOFF_REQUIREMENTS.md:158` | Blocked | SYS-04 | Unit, E2E, manual | Needs the toast durations (DQ-05; RA-11) |
| REQ-06 AC3 | `PRODUCTION_HANDOFF_REQUIREMENTS.md:159` | In MVP | SYS-04 | Unit, E2E, manual | Automated role checks plus TC-002 (RA-11) |
| REQ-06 AC4 | `PRODUCTION_HANDOFF_REQUIREMENTS.md:160` | In MVP | ASSET-03, SYS-04 | Unit, E2E, manual |  |
| REQ-07 AC1 | `PRODUCTION_HANDOFF_REQUIREMENTS.md:178` | In part | — | Performance (PERF-01) | Recommended tier as written; minimum tier from PERF-01 (RA-12) |
| REQ-07 AC2 | `PRODUCTION_HANDOFF_REQUIREMENTS.md:179` | In MVP | ANIM-07, CHAR-03 | Golden frames (TE-14) | Same machine and render path (RA-13) |
| REQ-07 AC3 | `PRODUCTION_HANDOFF_REQUIREMENTS.md:180` | In MVP | ANIM-03 | Unit, performance (PERF-03) | Per tier: under 50 ms on the recommended tier; minimum from PERF-03 (RA-13) |
| REQ-07 AC4 | `PRODUCTION_HANDOFF_REQUIREMENTS.md:181` | Outside | — | — | Skeletal rigs and IK are Deferred (CHAR-08; owner decision 3) |
| REQ-08 AC1 | `PRODUCTION_HANDOFF_REQUIREMENTS.md:200` | In MVP | AI-01, MODEL-04 | Integration, TC-005 | Must; an AI request is inference or data upload, not a user-started download (RA-15, FR-19) |
| REQ-08 AC2 | `PRODUCTION_HANDOFF_REQUIREMENTS.md:201` | Gated | CHAR-05 | Integration, TC-005 | Background removal (TE-06) |
| REQ-08 AC3 | `PRODUCTION_HANDOFF_REQUIREMENTS.md:202` | Gated | CHAR-05 | Integration, TC-005 | Any AI job; "GPU slot" read as its resource class (RA-15, DD-05) |
| REQ-08 AC4 | `PRODUCTION_HANDOFF_REQUIREMENTS.md:203` | Open | MODEL-01 | Integration, TC-005 | MODEL-01 is Should in FEATURES but Must in MODEL_MANAGEMENT §8, and TASK-02 (Must) sizes job limits from detected hardware (DD-05) (Q-05) |
| REQ-08 AC5 | `PRODUCTION_HANDOFF_REQUIREMENTS.md:204` | Outside | — | — | Cloud is Deferred (MODEL-05) |
| REQ-09 AC1 | `PRODUCTION_HANDOFF_REQUIREMENTS.md:222` | Gated | VOICE-02 | Integration, manual | English voice (TE-05) |
| REQ-09 AC2 | `PRODUCTION_HANDOFF_REQUIREMENTS.md:223` | Outside | — | — | Cloning is Deferred (VOICE-08) |
| REQ-09 AC3 | `PRODUCTION_HANDOFF_REQUIREMENTS.md:224` | Gated | LIP-01 | Integration, manual | Measured against hand-labelled cues, not the aligner (TE-13; RA-16) |
| REQ-09 AC4 | `PRODUCTION_HANDOFF_REQUIREMENTS.md:225` | Gated | VOICE-06 | Integration, manual | Per language (TE-05); the lexicon clause needs VOICE-07 (Could), not yet in MVP_SCOPE §3 (Q-04) |
| REQ-10 AC1 | `PRODUCTION_HANDOFF_REQUIREMENTS.md:243` | In part | PROJ-03 | Integration, TC-006 | Subtitle, voice-take and review-note items re-run as those features land (RA-20) |
| REQ-10 AC2 | `PRODUCTION_HANDOFF_REQUIREMENTS.md:244` | In MVP | PROJ-04 | Integration, TC-006 | Loss bounded by one autosave interval (RA-17) |
| REQ-10 AC3 | `PRODUCTION_HANDOFF_REQUIREMENTS.md:245` | In MVP | PROJ-05 | Integration, TC-006 | Copied media; linked media is handled by relink (RA-17, DD-06) |
| REQ-10 AC4 | `PRODUCTION_HANDOFF_REQUIREMENTS.md:246` | In MVP | PROJ-03 | Integration, TC-006 |  |
| REQ-11 AC1 | `PRODUCTION_HANDOFF_REQUIREMENTS.md:264` | In part | EXPORT-01 | Integration, E2E | Burnt-in subtitles clause is Could (RA-18) |
| REQ-11 AC2 | `PRODUCTION_HANDOFF_REQUIREMENTS.md:265` | Outside | CAM-02 | — | 9:16 reframing is Could (EXPORT-06; RA-18) |
| REQ-11 AC3 | `PRODUCTION_HANDOFF_REQUIREMENTS.md:266` | In MVP | EXPORT-04 | Integration, E2E |  |
| REQ-11 AC4 | `PRODUCTION_HANDOFF_REQUIREMENTS.md:267` | In MVP | EXPORT-02 | Integration, E2E | Once estimates ship (EXPORT-02 criterion 3) |
| REQ-12 AC1 | `PRODUCTION_HANDOFF_REQUIREMENTS.md:291` | In MVP | SYS-01 | Automated audit, E2E, manual | Limited to colours and sizes (RA-19) |
| REQ-12 AC5 | `PRODUCTION_HANDOFF_REQUIREMENTS.md:292` | In MVP | SYS-01 | Automated audit, E2E, manual |  |
| REQ-12 AC2 | `PRODUCTION_HANDOFF_REQUIREMENTS.md:293` | In MVP | SYS-01 | Automated audit, E2E, manual |  |
| REQ-12 AC3 | `PRODUCTION_HANDOFF_REQUIREMENTS.md:294` | In part | SYS-06 | Automated audit, E2E, manual | Voice is Should and Subtitles Could; the Khmer duration rule is open (DQ-24). Not yet in MVP_SCOPE §3 (Q-04) |
| REQ-12 AC4 | `PRODUCTION_HANDOFF_REQUIREMENTS.md:295` | Blocked | — | Automated audit, E2E, manual | Needs the canonical cast colours (DQ-01) |

**Counts** (same script): 30 In MVP, 6 In part, 6 Gated, 1 Capacity, 2 Blocked, 2 Open, 5 Outside.

**Criteria that no feature criterion cites** (8): REQ-01 AC4, REQ-07 AC4, REQ-08 AC5 and REQ-09 AC2 are outside the MVP; REQ-01 AC5 is a lint rule; REQ-07 AC1 is covered by PERF-01; REQ-12 AC4 is blocked by DQ-01; REQ-05 AC3 is covered by TASK-03 criterion 2 through its rewording (RA-10), so the table shows it.

## 3. Feature criteria

The 65 Must and Should features, read by a script from FEATURES on 2026-12-11. Their criteria are in FEATURES §8. "Main test levels" is a proposal by feature category; the developer adds levels where a criterion needs them.

| Feature | Tier | Gate | MS | Main test levels |
|---|---|---|---|---|
| PROJ-01 Create project | Must | — | MS-01 | Integration, E2E |
| PROJ-02 Project list, open and manage | Must (rename, duplicate, delete: Should†) | — | MS-03 | Integration, E2E |
| PROJ-03 Save and Save As | Must | — | MS-01 | Integration, E2E |
| PROJ-04 Autosave and recovery | Must | — | MS-03 | Integration, E2E |
| PROJ-05 Relink and portable projects | Must | — | MS-03 | Integration, E2E |
| ASSET-01 Import images | Must | — | MS-01 | Integration, E2E |
| ASSET-02 Import audio | Must | — | MS-03 | Integration, E2E |
| ASSET-03 Organize and use assets | Must | — | MS-03 | Integration, E2E |
| CHAR-01 Character records | Must | — | MS-06 | Unit, E2E |
| CHAR-02 Cut-out parts and hierarchy | Must | — | MS-06 | Unit, E2E |
| CHAR-03 Expression and mouth sets | Must | — | MS-06 | Unit, E2E |
| CHAR-04 Sprite pose sets | Should† | Capacity | MS-06 | Unit, E2E |
| CHAR-05 Cutout: AI background removal and mask editor | Should | TE-06 | MS-09 | Unit, E2E |
| CHAR-06 Readiness checklist | Should† | Capacity | MS-06 | Unit, E2E |
| CHAR-07 Add a character to a scene | Must | — | MS-06 | Unit, E2E |
| ANIM-01 Layers | Must | — | MS-04 | Unit, golden frames, E2E |
| ANIM-02 Canvas and inspector | Must | — | MS-04 | Unit, golden frames, E2E |
| ANIM-03 Keyframes and easing | Must | — | MS-04 | Unit, golden frames, E2E |
| ANIM-04 Motion presets | Must | — | MS-04 | Unit, golden frames, E2E |
| ANIM-05 Text layers | Must | — | MS-04 | Unit, golden frames, E2E |
| ANIM-07 Scene renderer | Must | — | MS-01 | Unit, golden frames, E2E |
| CAM-01 Camera layer | Must | — | MS-04 | Unit, golden frames, E2E |
| CAM-02 Camera view and guides | Must | — | MS-04 | Unit, golden frames, E2E |
| TIME-01 Tracks with one shared order | Must | — | MS-05 | Unit, E2E |
| TIME-02 Clip editing | Must | — | MS-05 | Unit, E2E |
| TIME-03 Playback and transport | Must | — | MS-01 | Unit, E2E |
| TIME-04 In/out range | Must | — | MS-05 | Unit, E2E |
| TIME-05 Undo and redo | Must | — | MS-02 | Unit, E2E |
| TIME-06 Preview screen | Must | — | MS-05 | Unit, E2E |
| STORY-01 Scene segments | Should | Capacity | MS-05 | Unit, E2E |
| AUDIO-01 Audio playback and waveforms | Must | — | MS-05 | Integration, E2E |
| AUDIO-02 Audio clip editing | Must | — | MS-05 | Integration, E2E |
| AUDIO-03 Mixer and envelope | Should† | Capacity | MS-05 | Integration, E2E |
| VOICE-01 Dialogue lines | Should | TE-05 | MS-10 | Integration (recorded fixtures), manual |
| VOICE-02 Local voice generation (English) | Should | TE-05 | MS-10 | Integration (recorded fixtures), manual |
| VOICE-03 Takes and timing | Should | TE-05 | MS-10 | Integration (recorded fixtures), manual |
| VOICE-04 Voice clips on the timeline | Should | TE-05 | MS-10 | Integration (recorded fixtures), manual |
| VOICE-05 Voice profiles | Should | TE-05 | MS-10 | Integration (recorded fixtures), manual |
| VOICE-06 Khmer and Korean voices | Should (TE-05 language gate) | TE-05 (per language) | MS-10 | Integration (recorded fixtures), manual |
| LIP-01 Automatic lip sync | Should | TE-13 | MS-10 | Integration (recorded fixtures) |
| LIP-02 Lip-sync editor | Should | TE-13 | MS-10 | Integration (recorded fixtures) |
| AI-01 AI Director plan | Deferred (2026-12-12) | TE-04 FAIL | MS-13 | Integration (recorded fixtures), TC-007 |
| AI-02 Plan review and apply | Deferred (2026-12-12) | TE-04 FAIL | MS-13 | Integration (recorded fixtures), TC-007 |
| EXPORT-01 MP4 render | Must | — | MS-01 | Integration, E2E |
| EXPORT-02 Presets, quality and estimates | Must | — | MS-07 | Integration, E2E |
| EXPORT-03 Export range | Must | — | MS-07 | Integration, E2E |
| EXPORT-04 Export queue and manager | Must | — | MS-07 | Integration, E2E |
| EXPORT-05 Pre-export check | Must | — | MS-07 | Integration, E2E |
| MODEL-01 Hardware detection | Should | With a gated feature | MS-08 | Integration, E2E |
| MODEL-02 Model catalogue | Should | With a gated feature | MS-08 | Integration, E2E |
| MODEL-03 Model download, install and test | Should | With a gated feature | MS-08 | Integration, E2E |
| MODEL-04 Local-only guarantee | Must† | — | MS-01 | Integration, E2E |
| TASK-01 Task service | Must | — | MS-01 | Unit, E2E |
| TASK-02 Resource-aware scheduling | Must | — | MS-07 | Unit, E2E |
| TASK-03 Task center and fix links | Must | — | MS-07 | Unit, E2E |
| SYS-01 App shell and component library | Must | — | MS-02 | E2E, visual |
| SYS-02 Routing, deep links and leave guard | Must | — | MS-02 | E2E, visual |
| SYS-03 Shortcut registry and command palette | Must | — | MS-02 | E2E, visual |
| SYS-04 Notifications | Must | — | MS-02 | E2E, visual |
| SYS-05 Settings, storage and help | Must | — | MS-02 | E2E, visual |
| SYS-06 Khmer and Korean text | Must | — | MS-04 | E2E, visual |
| SYS-07 Workspaces and panels | Should† | Capacity | MS-05 | E2E, visual |
| SYS-08 Workflow bar | Must | — | MS-02 | E2E, visual |
| SYS-09 First-run setup | Should† | Capacity | MS-08 | E2E, visual |
| SYS-11 Windows installer and updates | Must† | — | MS-11 | TC-004 (install tests) |

## 4. Criteria added by the requirements analysis

PRD §6 proposes new criteria where a requirement had none: undo across editors (RA-03, in TIME-05), Preview range looping (RA-07), groups and audio-only mute and solo (RA-08), camera, audio sync and cut-out characters (RA-14), the AI Director (RA-15), English voice (RA-16), migration and atomic writes (RA-17), and export on the minimum tier (RA-18). Where FEATURES §8 has adopted them as feature criteria, they are tested like any other; the rest stay proposals in PRD §6 until the owner accepts them.

## 5. Open questions

| ID | Question | Recommendation | Owner |
|---|---|---|---|
| Q-01 | Toast durations (DQ-05) block REQ-06 AC2 | Decide before MS-02 | Owner |
| Q-02 | Canonical cast colours (DQ-01) block REQ-12 AC4 and the seed fixture | Decide before Phase 7 | Owner |
| Q-03 | Khmer duration estimates (DQ-24) affect REQ-12 AC3 | Decide before MS-10 | Owner |
| Q-04 | Four partial or reworded criteria are not recorded in MVP_SCOPE §3: REQ-05 AC1 (links into Should and Could screens), REQ-05 AC2 (AI Studio), the lexicon clause of REQ-09 AC4, and REQ-12 AC3 (Subtitles) | Add rows to MVP_SCOPE §3, and an RA item for REQ-05 AC2 that tests the leave guard on an MVP screen | Owner |
| Q-05 | Is hardware detection (MODEL-01) Must or Should? MODEL_MANAGEMENT §8 says Must; FEATURES and MVP_SCOPE say Should; TASK-02 (Must) needs detected hardware | Must for the parts TASK-02 needs (GPU, VRAM, RAM, CPU), Should for the Models screen display | Owner |

---

## Change history

| Date | Change |
|---|---|
| 2026-12-11 | Placeholder created in Phase 5 (owner-approved) |
| 2026-12-11 | Written in Phase 5, Stage H: status and tests for the 52 requirement criteria and the 65 Must and Should features, generated by script and checked by hand |
| 2026-12-12 | Phase 8: AI-01 and AI-02 Deferred to MS-13 (owner decision, TE-04 FAIL) |
