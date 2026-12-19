# Roadmap

The phases from documentation to release, and the milestones MS-01 to MS-13 that build the MVP. This roadmap sets order and exit criteria, not dates: no phase or milestone has a duration or a deadline.

- **Status:** PROPOSED. Written in Phase 5, Stage G.
- **Responsible role:** Product Manager · **Approver:** project owner · **Date:** 2026-12-11
- **Readers:** the owner, who starts each phase and approves each milestone; whoever plans production work.
- **Related:** [FEATURES.md](../01-product/FEATURES.md) (the MS column is the source of each milestone's features) · [MVP_SCOPE.md](../01-product/MVP_SCOPE.md) · [POC_PLAN.md](POC_PLAN.md) · [TASKS.md](TASKS.md) · [RELEASE_PROCESS.md](../07-operations/RELEASE_PROCESS.md)

## 1. Phases

Each phase starts only when the owner starts it (CLAUDE.md).

| Phase | Name | Output | Exit |
|---|---|---|---|
| 5 | Complete project documentation | The documents in [INDEX.md](../INDEX.md) | Documentation readiness report approved by the owner |
| 6 | Agent harness engineering | Agents, skills and the task template, reusing the DEV-xxx IDs in [TASKS.md](TASKS.md) | Owner approval |
| 7 | Technical research and proof of concept | Experiment results, the end-to-end demonstration, Should gates decided ([POC_PLAN.md](POC_PLAN.md)) | Every experiment PASS, FAIL or DEFERRED with evidence; owner confirms the gates |
| 8 | Architecture finalization | PROPOSED decisions accepted, replaced or rejected from the results; per-tier targets in [PERFORMANCE.md](../06-quality/PERFORMANCE.md) | Owner approval of the final architecture |
| 9 | MVP production development | MS-01 to MS-11 (§2) | Every Must feature, and every Should feature whose gate passed, meets its criteria; the scenario in [MVP_SCOPE.md](../01-product/MVP_SCOPE.md) §4 passes on both tiers |
| 10 | Testing and production release | Beta, release candidate and stable release ([RELEASE_PROCESS.md](../07-operations/RELEASE_PROCESS.md) §2) | The release checklist passes; owner approval |

## 2. Milestones

The features of each milestone are the rows of [FEATURES.md](../01-product/FEATURES.md) with that MS value. They were read by a script on 2026-12-11 (87 features in 13 milestones); any change to a milestone's features is made in FEATURES first.

| MS | Goal | Features | Count | Tiers | Requirements advanced | Gate |
|---|---|---|---|---|---|---|
| MS-01 | **Vertical slice:** create a project, import an image, play it and export an MP4, with real tasks | PROJ-01, PROJ-03, ASSET-01, ANIM-07, TIME-03, EXPORT-01, MODEL-04, TASK-01 | 8 | 7 Must, 1 Must† | REQ-01, REQ-04, REQ-07, REQ-08, REQ-10, REQ-11 | Phase 8 complete |
| MS-02 | **App foundation:** shell, routing, shortcuts, notifications, settings, workflow bar, undo | TIME-05, SYS-01 to SYS-05, SYS-08 | 7 | 7 Must | REQ-01, REQ-04, REQ-05, REQ-06, REQ-10, REQ-12 | — |
| MS-03 | **Projects and assets:** project list, autosave and recovery, relinking, audio import, asset management | PROJ-02, PROJ-04, PROJ-05, ASSET-02, ASSET-03 | 5 | 5 Must (PROJ-02 partly Should†) | REQ-01, REQ-06, REQ-07, REQ-10 | — |
| MS-04 | **Animate:** layers, canvas and inspector, keyframes, motion presets, text, camera, Khmer and Korean | ANIM-01 to ANIM-05, CAM-01, CAM-02, SYS-06 | 8 | 8 Must | REQ-03, REQ-07, REQ-11, REQ-12 | PQ-08 (preset list) for ANIM-04 |
| MS-05 | **Timeline and audio:** tracks, clip editing, range, Preview, scenes, audio | TIME-01, TIME-02, TIME-04, TIME-06, STORY-01, AUDIO-01 to AUDIO-03, SYS-07 | 9 | 6 Must, 1 Should, 2 Should† | REQ-01, REQ-02, REQ-03, REQ-04, REQ-07 | Should items by capacity |
| MS-06 | **Characters:** records, cut-out parts, expression and mouth sets, readiness, adding to a scene | CHAR-01 to CHAR-04, CHAR-06, CHAR-07 | 6 | 4 Must, 2 Should† | REQ-01, REQ-07, REQ-09 | Should items by capacity |
| MS-07 | **Export and tasks:** presets, range, queue, pre-flight, scheduling, Task center | EXPORT-02 to EXPORT-05, TASK-02, TASK-03 | 6 | 6 Must | REQ-01, REQ-02, REQ-05, REQ-11 | — |
| MS-08 | **Models:** hardware detection, catalogue, downloads, first-run setup | MODEL-01 to MODEL-03, SYS-09 | 4 | 3 Should, 1 Should† | REQ-08 | Ships only with a gated feature that needs it (MR-04) |
| MS-09 | **AI:** background removal (the AI Director moved to MS-13 on 2026-12-12, §6) | CHAR-05 | 1 | 1 Should | REQ-08 | TE-06 (CHAR-05), TE-04 (AI-01, AI-02) |
| MS-10 | **Voice and lip sync** | VOICE-01 to VOICE-06, LIP-01, LIP-02 | 8 | 8 Should | REQ-01, REQ-09 | TE-05 (voice, per language), TE-13 (lip sync) |
| MS-11 | **Installer and updates** | SYS-11 | 1 | 1 Must† | — | PQ-05 (code signing) |
| MS-12 | **Could features,** only with owner approval after every Must feature meets its criteria | PROJ-06, ASSET-04, ANIM-06, CAM-03, TIME-07, STORY-02, AUDIO-04, VOICE-07, SUB-01 to SUB-03, FX-01, FX-02, EXPORT-06 | 14 | 8 Could, 6 Could† | REQ-01, REQ-07, REQ-09, REQ-11 | Owner approval |
| MS-13 | **Deferred,** after the MVP: skeletal rigs, the AI Studio wizard, cloning, cloud and others | CHAR-08, AUDIO-05, VOICE-08, AI-03, AI-04, SUB-04, MODEL-05, SYS-10 | 8 | 6 Deferred, 2 Deferred† | REQ-07, REQ-08, REQ-09 | A future roadmap |

"Requirements advanced" lists the REQ values of the milestone's features. A requirement closes only when all of its acceptance criteria pass, which may take several milestones.

### 2.1 Dependencies between milestones

Derived by a script from the "Depends on" column of FEATURES (2026-12-11). Only links that cross milestones are shown.

| MS | Needs features from |
|---|---|
| MS-01 | MS-02 (SYS-01, TIME-05), MS-04 (ANIM-01), MS-05 (AUDIO-01) |
| MS-03 | MS-01 |
| MS-04 | MS-01 |
| MS-05 | MS-01, MS-02, MS-03, MS-04 |
| MS-06 | MS-01, MS-04 |
| MS-07 | MS-01, MS-02, MS-03, MS-05 |
| MS-08 | MS-01, MS-02 |
| MS-09 | MS-01, MS-02, MS-04, MS-08 |
| MS-10 | MS-01, MS-05, MS-06, MS-08 |
| MS-12 | MS-01, MS-04, MS-05, MS-10 |
| MS-13 | MS-01, MS-02, MS-05, MS-06, MS-08, MS-09, MS-10, MS-12 |

**MS-01 depends on later milestones.** A vertical slice needs a thin part of the app shell (SYS-01), of undo (TIME-05, for Save), of layers (ANIM-01) and of audio playback (AUDIO-01, for export). The proposal: MS-01 builds only the parts of those four features that the slice uses, and their acceptance criteria are checked in their own milestones. The alternative is to build MS-02 first and start MS-01 after it. The owner chooses (§5 Q-01).

### 2.2 Proposed order

**MS-02 and MS-01 together, then MS-03, MS-04, MS-05, MS-06, MS-07, then MS-08 to MS-10 as their gates allow, then MS-11.** MS-12 waits for every Must feature; MS-13 is outside the MVP.

- **Gated milestones depend on Phase 7.** MS-09 and MS-10 are built only for the features whose gates passed; MS-08 is built only if one of them needs it. A failed gate removes features, never delays the Must milestones.
- **Should† items without a gate** (CHAR-04, CHAR-06, STORY-01, AUDIO-03, SYS-07, SYS-09) are built if their milestone has capacity after its Must work, and otherwise move to Could ([MVP_SCOPE.md](../01-product/MVP_SCOPE.md) §5).

## 3. Milestone exit criteria

The internal-alpha gate in [RELEASE_PROCESS.md](../07-operations/RELEASE_PROCESS.md) §2 is a milestone's exit criteria. A milestone exits when **all** of these hold:

1. **Features:** every Must feature in it, and every Should feature built in it, meets its acceptance criteria in [FEATURES.md](../01-product/FEATURES.md) §8, with evidence in [TEST_PLAN.md](../06-quality/TEST_PLAN.md).
2. **Scenario steps:** the steps of the end-to-end scenario ([MVP_SCOPE.md](../01-product/MVP_SCOPE.md) §4) that use only this milestone's and earlier milestones' features pass on both tiers.
3. **Screens:** every screen it touches is compared with its screenshot in `design/screenshots/`.
4. **Checks:** type check, lint, unit and end-to-end tests, `check_docs.py` and `verify_package.py --no-write` pass, with their output reported.
5. **Documents:** the documents it changes, and the decision log, are updated.
6. **Approval:** the owner approves the milestone.

**Milestone-specific checks** (in addition):

| MS | Also required |
|---|---|
| MS-01 | An exported MP4 of an imported image plays, and its task matches in the editor and the Export Manager. No outbound request (MODEL-04) |
| MS-03 | Recovery after a forced kill (scenario step 10) |
| MS-04 | Khmer and Korean text checked by reference images and a native reader (scenario step 4) |
| MS-05 | Sound and picture within ±1 frame (AUDIO-01) |
| MS-07 | The full scenario's export steps (11 and 12) on both tiers |
| MS-09, MS-10 | Only features whose gate passed; failed features are shown as unavailable with a reason |
| MS-11 | A clean install, update and uninstall on the minimum tier |
| Last MVP milestone | The whole scenario in MVP_SCOPE §4 passes on both tiers |

## 4. How this roadmap relates to other orders

- **The suggested requirement order** in `CLAUDE.md` (REQ-01 → REQ-10 → REQ-07 → REQ-12/06/05/04 → REQ-03 → REQ-11 → REQ-02 → REQ-08 → REQ-09) is not the milestone order. Milestones cut across requirements: MS-01 alone advances six of them. The requirement order still applies within a milestone, and REQ-08 and REQ-09 still come last because their features are gated.
- **The Phase 9 brief** (the "Prompt 9" file at the repository root) proposes ten milestones M0 to M9. They map as follows; where they differ, this roadmap is the proposal for the owner to confirm (§5 Q-02).

| Brief | What it delivers | Milestones here |
|---|---|---|
| M0 Production foundation | Launch and navigate | MS-02 |
| M1 Projects and assets | Create, save, reopen, import | MS-01 (PROJ-01, PROJ-03, ASSET-01), MS-03 |
| M2 Canvas | Arrange backgrounds, characters and objects | MS-04 (ANIM-01, ANIM-02), MS-01 (ANIM-07), MS-06 (CHAR-07) |
| M3 Keyframes | Animate with editable keyframes | MS-04, MS-05 |
| M4 Audio and export | Add audio and export a real video | MS-05 (audio), MS-01 (EXPORT-01), MS-07 |
| M5 Local AI models | Manage and run local models | MS-08 |
| M6 Voices and characters | Generate voices and animate characters | MS-06, MS-10 |
| M7 AI animation | Editable changes from prompts | MS-13 since 2026-12-12 (§6) |
| M8 Full workflow | The complete MVP workflow | The scenario in MVP_SCOPE §4 |
| M9 Distribution | Prepare for distribution | MS-11 |

The main differences: this roadmap exports a real MP4 in the first milestone (the brief waits until M4), builds the Must character work (MS-06) before and apart from the gated voice work, and keeps the Could and Deferred items (MS-12, MS-13) out of the MVP.

## 5. Open questions

| ID | Question | Recommendation | Owner |
|---|---|---|---|
| Q-01 | MS-01 needs thin parts of SYS-01, TIME-05, ANIM-01 and AUDIO-01. Build those parts in MS-01, or build MS-02 first? | Build MS-02 and MS-01 together, checking those four features' criteria in their own milestones | **Answered 2026-12-12 by the owner, as recommended** (M0 plan approval) |
| Q-02 | This roadmap or the Phase 9 brief's M0 to M9? | Keep the MS-xx IDs (FEATURES already uses them); use the brief's mapping in §4 for planning prompts | **Answered 2026-12-12 by the owner, as recommended** (M0 plan approval) |
| Q-03 | Where does the end-to-end scenario run between milestones? | Run the steps a milestone enables as part of its exit (§3 rule 2) | Owner |

## 6. Phase 8 revision (2026-12-12)

The MS-xx IDs stay (Q-02's recommendation). The owner's decisions of 2026-12-12 ([MVP_SCOPE.md](../01-product/MVP_SCOPE.md) §1 rows 7 to 10) change three milestones:

| MS | Change | Reason |
|---|---|---|
| MS-09 | AI-01 and AI-02 leave for MS-13; only CHAR-05 remains, still gated | TE-04 FAIL; AI Director Deferred |
| MS-08, MS-09, MS-10 | Not built in the MVP unless a gate passes later | Gate outcomes (MVP_SCOPE §5.1) |
| MS-11 | Installers for Windows **and macOS** | macOS added (DEC-032) |

**The brief's M0 to M9 after Phase 8.** Each milestone gets its own implementation prompt, acceptance criteria, verification and Git checkpoint.

| Brief | Milestones here | In the MVP build |
|---|---|---|
| M0 Production foundation | MS-02 (with DEV-040 to DEV-043) | Yes |
| M1 Projects and assets | MS-01, MS-03 | Yes |
| M2 Scene editor | MS-04 (layers, canvas), MS-06 (characters, after DEV-032) | Yes |
| M3 Timeline and animation | MS-04, MS-05 | Yes |
| M4 Audio and export | MS-05 (audio), MS-01 (EXPORT-01), MS-07 | Yes |
| M5 Local AI infrastructure | MS-08 | **No** (no gated feature has passed) |
| M6 Character and voice | MS-06 (Must character work); MS-10 | MS-06 yes; MS-10 no |
| M7 AI Director | MS-13 | **No** (Deferred) |
| M8 MVP integration | The MVP_SCOPE §4 scenario, with its documented fallbacks (imported audio, hand-keyed mouths) | Yes |
| M9 Release readiness | MS-11 plus RELEASE_PROCESS | Yes; needs DEV-033 and DEV-034 |

**MS-01 keeps its real MP4 export** (the vertical slice, §2): it is checked with the development FFmpeg build on the platforms available; the shippable LGPL build (DEV-033) is a release gate (MS-11), not an MS-01 gate. DEV-040 is tagged MS-02 but MS-01 tasks depend on it, because MS-02 and MS-01 are built together (§2.2, Q-01).

**Order unchanged:** MS-02 with MS-01, then MS-03, MS-04, MS-05, MS-06, MS-07, then MS-11. The critical path is in [TASKS.md](TASKS.md) §7.1. **Exit criterion change:** "both tiers" in §3 reads "each MVP platform and tier available"; a tier result stays required before release (B-05, B-06).

**Must gaps (2026-12-16).** The Phase 10 readiness check rated Phase 9 NOT READY for release testing and returned the open Must work to Phase 9 ([RELEASE_TESTING_READINESS_REPORT.md](../RELEASE_TESTING_READINESS_REPORT.md) §5). The owner approved two milestones for it, before M9 stage 2 ([MUST_GAPS_PLAN.md](tasks/MUST_GAPS_PLAN.md)):
- **MG-1**, shell, notifications and close-outs: DEV-055, DEV-056, DEV-058, DEV-063 and DEV-161, ending with the MS-02 exit (DEV-061);
- **MG-2**, export, tasks and the scenario: DEV-111 and DEV-162, ending with the MS-01 exit (DEV-051). It is planned after MG-1.

**MG-1 exit (2026-12-18).** The owner signed the MS-02 exit (DEV-061) with conditions: stage C on the Windows PC has not run, and some items are not built, among them DEV-064 (header heights and one AppHeader) and SYS-02 AC3. The conditions are listed in [MG1_SHELL_NOTIFICATIONS_REPORT.md](../MG1_SHELL_NOTIFICATIONS_REPORT.md) §4. MG-2 starts when the owner approves its plan; the owner approved it on 2026-12-18 ([MG2_PLAN.md](tasks/MG2_PLAN.md)).

**MG-2 exit (2026-12-19).** The owner signed the MS-01 exit (DEV-051) with conditions: stage C (the screen comparison) has not run, neither performance tier is open to test (B-05, B-06), and some items are not built or not met (EXPORT-01 AC2, the estimate accuracy). The conditions are listed in [MG2_EXPORT_TASKS_REPORT.md](../MG2_EXPORT_TASKS_REPORT.md) §4. The next step is M9 stage 2, as the owner approves.

*Update (2026-12-18):* stage C runs on the owner's Mac, not the Windows PC; the checks only Windows can show wait for B-05 ([MUST_GAPS_PLAN.md](tasks/MUST_GAPS_PLAN.md) Needs approval 8).

---

## Change history

| Date | Change |
|---|---|
| 2026-12-11 | Placeholder created in Phase 5 (owner-approved) |
| 2026-12-11 | Written in Phase 5, Stage G: phases 5 to 10, milestones MS-01 to MS-13 from FEATURES (counted by script), dependencies between milestones, exit criteria, and the mapping to the requirement order and the Phase 9 brief |
| 2026-12-12 | Phase 8: §6 added (MS-09 narrowed, gated milestones not built, MS-11 covers macOS, the brief's M0–M9 mapped) |
| 2026-12-12 | Phase 8 review: §2 and §4 tables brought in line with §6 |
| 2026-12-12 | Phase 8 architect review: MS-01 export checked with the development build; LGPL build gates release |
| 2026-12-12 | M0 (Phase 9): Q-01 and Q-02 answered by the owner (as recommended) |
| 2026-12-16 | §6: the Must gaps milestones MG-1 and MG-2 added before M9 stage 2 (owner approved the plan) |
| 2026-12-18 | §6: MG-1 exit signed with conditions (DEV-061) |
| 2026-12-18 | §6: note that stage C (D5) moved to the owner's Mac |
| 2026-12-18 | §6: MG-2 plan approved |
| 2026-12-19 | §6: MG-2 exit signed with conditions (DEV-051) |
