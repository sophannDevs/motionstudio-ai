# Development tasks

The task inventory (DEV-xxx) from the end of Phase 5 to the MVP: preparation for the proof of concept, one task per experiment, Phase 8, the first two milestones in detail, and later milestones as single tasks broken down when they start.

- **Status:** PROPOSED. Written in Phase 5, Stage G. No task has started.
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
| DEV-002 | Create or license the fixture pack | 7 (prep) | MR-10, TR-22 | — | The pack in [MVP_SCOPE.md](../01-product/MVP_SCOPE.md) §4 exists under a licence that allows committing it: 1 background, 2 cut-out characters with at least 5 part PNGs plus mouth and expression parts, 2 English WAV lines, 1 unsupported file, 1 Khmer and 1 Korean line | M | Not started |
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
| DEV-010 | Run TE-01: logic port and time base | 7 | TR-01, TR-09; AA-01 | DEV-001, DEV-005, DEV-006 | POC_PLAN §4.1 answered; status PASS, PARTIAL_PASS or FAIL with evidence | M | Not started |
| DEV-011 | Run TE-02: state store and undo | 7 | TR-02, TR-09; AA-02, AA-03 | DEV-001, DEV-005 | POC_PLAN §4.2 answered with evidence | M | Not started |
| DEV-012 | Run TE-03: stage renderer | 7 | TR-03, TR-12; AA-04 | DEV-001, DEV-002, DEV-003, DEV-005 | POC_PLAN §4.3 answered on both tiers | L | Not started |
| DEV-013 | Run TE-04: local LLM plans | 7 | TR-04; AA-10, AA-12 | DEV-003, DEV-004, DEV-007 | POC_PLAN §4.4 answered on both tiers; AI gate decided | L | Not started |
| DEV-014 | Run TE-05: text to speech | 7 | TR-05; PQ-09, PQ-13, PQ-18 | DEV-002, DEV-003, DEV-004, DEV-015 | POC_PLAN §4.5 answered; voice gates decided per language | L | Not started |
| DEV-015 | Run TE-06: sidecars and background removal | 7 | TR-06, TR-07; AA-08 | DEV-003, DEV-004, DEV-007, DEV-017 | POC_PLAN §4.6 answered; transport chosen; CHAR-05 gate decided | L | Not started |
| DEV-016 | Run TE-07: FFmpeg encoding | 7 | TR-08; AA-11 | DEV-004, DEV-003 | POC_PLAN §4.7 answered on both tiers | M | Not started |
| DEV-017 | Run TE-08: Electron baseline and security | 7 | TR-07, TR-11; AA-09 | DEV-001, DEV-003 | POC_PLAN §4.8 answered; packaging works on Windows | L | Not started |
| DEV-018 | Run TE-09: hands-on canvas walkthrough | 7 | TR-14 | — | Differences listed or parity confirmed | Owner | Not started |
| DEV-019 | Run TE-10: persistence and media import | 7 | TR-13, TR-23; AA-07 | DEV-001, DEV-003, DEV-017 | POC_PLAN §4.10 answered on Windows | M | Not started |
| DEV-020 | Run TE-11: export transport, audio sync and colour | 7 | TR-20; AA-05, AA-06 | DEV-012, DEV-016 | POC_PLAN §4.11 answered on both tiers | L | Not started |
| DEV-021 | Run TE-12: minimum-hardware baseline | 7 | TR-21; AA-12; PQ-15 | DEV-012, DEV-016, DEV-013 | POC_PLAN §4.12 answered; values proposed as targets | M | Not started |
| DEV-022 | Run TE-13: lip sync | 7 | LIP gate | DEV-004, DEV-009 | POC_PLAN §4.13 answered; lip-sync gate decided | M | Not started |
| DEV-023 | Run TE-14: preview and export parity | 7 | TR-03; AA-13 | DEV-012, DEV-016 | POC_PLAN §4.14 answered | M | Not started |
| DEV-024 | Run the end-to-end demonstration | 7 | MVP_SCOPE §4 | DEV-010 to DEV-023 | The scenario runs on both tiers with real or documented-fallback components; results reported per area | L | Not started |
| DEV-025 | Report the Phase 7 results and confirm the gates | 7 | Should gates | DEV-024 | Results recorded; the owner confirms each gate | Owner | Not started |

## 4. Architecture finalization (Phase 8)

| ID | Task | Phase or MS | Covers | Depends on | Done when | Size | Status |
|---|---|---|---|---|---|---|---|
| DEV-030 | Settle the PROPOSED decisions from the results | 8 | DEC-001 onward | DEV-025 | Each decision the experiments informed is accepted, replaced or rejected, with the owner's approval | M | Not started |
| DEV-031 | Set per-tier performance targets | 8 | PQ-15; PERFORMANCE.md | DEV-025 | Targets from the measurements are written and approved | S | Not started |

## 5. MS-01 and MS-02 in detail

MS-01 needs thin parts of SYS-01, TIME-05, ANIM-01 and AUDIO-01 ([ROADMAP.md](ROADMAP.md) §2.1); the tasks below build only those parts, and the full features finish in MS-02, MS-04 and MS-05. This breakdown assumes the candidate stack passes Phase 7 and is revised if it does not.

| ID | Task | Phase or MS | Covers | Depends on | Done when | Size | Status |
|---|---|---|---|---|---|---|---|
| DEV-040 | Production scaffold with the security baseline, build, lint and test tooling | MS-02 | SYS-01 (part); DEC-001 | DEV-030 | The empty app launches on Windows with the TE-08 settings; checks run in one command | M | Not started |
| DEV-041 | Shared contracts: project schema, IPC schemas, results and errors | MS-01 | REQ-10; PROJECT_SCHEMA, IPC_SPEC | DEV-040 | Schemas compile and validate the seed fixture | M | Not started |
| DEV-042 | IPC pipeline: sender check, strict validation, danger levels, grants | MS-01 | IPC_SPEC §4 to §6 | DEV-041 | The IPC_SPEC §13 tests for the channels in use pass | M | Not started |
| DEV-043 | Project store with patch-based undo (the part Save needs) | MS-01 | TIME-05 (part) | DEV-041 | Edits produce patches; undo and redo work in tests | M | Not started |
| DEV-044 | Create and save projects with atomic writes | MS-01 | PROJ-01, PROJ-03 | DEV-042, DEV-043 | PROJ-01 and PROJ-03 criteria pass | M | Not started |
| DEV-045 | Import images into the project, with the media scheme | MS-01 | ASSET-01 | DEV-044 | ASSET-01 criteria pass for images | M | Not started |
| DEV-046 | Evaluator and stage renderer for image layers | MS-01 | ANIM-07, ANIM-01 (part) | DEV-043 | The ANIM-07 criteria that need only image layers pass | L | Not started |
| DEV-047 | Playback transport with the audio clock | MS-01 | TIME-03, AUDIO-01 (part) | DEV-046 | TIME-03 criteria pass | M | Not started |
| DEV-048 | Task service with progress, cancel and history | MS-01 | TASK-01 | DEV-042 | TASK-01 criteria pass | M | Not started |
| DEV-049 | Export window and FFmpeg pipeline | MS-01 | EXPORT-01 | DEV-046, DEV-047, DEV-048 | EXPORT-01 criteria pass on both tiers | L | Not started |
| DEV-050 | Local-only guarantee and its test | MS-01 | MODEL-04 | DEV-040 | No outbound request during the MS-01 checks | S | Not started |
| DEV-051 | MS-01 exit | MS-01 | ROADMAP §3 | DEV-044, DEV-045, DEV-049, DEV-050 | ROADMAP §3 criteria hold; owner approves | S | Not started |
| DEV-055 | App shell and component library from the tokens | MS-02 | SYS-01 | DEV-040 | SYS-01 criteria pass; screens match their screenshots | L | Not started |
| DEV-056 | Routing, deep links, leave guard and workflow bar | MS-02 | SYS-02, SYS-08 | DEV-055 | SYS-02 and SYS-08 criteria pass | M | Not started |
| DEV-057 | Shortcut registry and command palette | MS-02 | SYS-03 | DEV-055 | SYS-03 criteria pass | M | Not started |
| DEV-058 | Notifications | MS-02 | SYS-04 | DEV-055, DEV-060 | SYS-04 criteria pass | S | Not started |
| DEV-059 | Settings, storage and help | MS-02 | SYS-05 | DEV-055 | SYS-05 criteria pass | M | Not started |
| DEV-060 | Undo and redo for every editor | MS-02 | TIME-05 | DEV-043 | TIME-05 criteria pass | M | Not started |
| DEV-061 | MS-02 exit | MS-02 | ROADMAP §3 | DEV-056, DEV-057, DEV-058, DEV-059, DEV-060 | ROADMAP §3 criteria hold; owner approves | S | Not started |

## 6. Later milestones

Each is broken into tasks when its milestone starts, using the IDs reserved after it. Gated milestones are built only for the features whose gate passed.

| ID | Task | Phase or MS | Covers | Depends on | Done when | Size | Status |
|---|---|---|---|---|---|---|---|
| DEV-070 | Build MS-03: projects and assets | MS-03 | PROJ-02, PROJ-04, PROJ-05, ASSET-02, ASSET-03 | DEV-051 | ROADMAP §3 criteria hold | L | Not started |
| DEV-080 | Build MS-04: animate | MS-04 | ANIM-01 to ANIM-05, CAM-01, CAM-02, SYS-06 | DEV-051, DEV-006 | ROADMAP §3 criteria hold | L | Not started |
| DEV-090 | Build MS-05: timeline and audio | MS-05 | TIME-01, TIME-02, TIME-04, TIME-06, STORY-01, AUDIO-01 to AUDIO-03, SYS-07 | DEV-061, DEV-070, DEV-080 | ROADMAP §3 criteria hold | L | Not started |
| DEV-100 | Build MS-06: characters | MS-06 | CHAR-01 to CHAR-04, CHAR-06, CHAR-07 | DEV-080 | ROADMAP §3 criteria hold | L | Not started |
| DEV-110 | Build MS-07: export and tasks | MS-07 | EXPORT-02 to EXPORT-05, TASK-02, TASK-03 | DEV-061, DEV-070, DEV-090 | ROADMAP §3 criteria hold | L | Not started |
| DEV-120 | Build MS-08: models (only if a gated feature needs it) | MS-08 | MODEL-01 to MODEL-03, SYS-09 | DEV-061, DEV-025 | ROADMAP §3 criteria hold | M | Not started |
| DEV-130 | Build MS-09: background removal and AI Director (gated) | MS-09 | CHAR-05, AI-01, AI-02 | DEV-080, DEV-120 | ROADMAP §3 criteria hold for the features that passed | L | Not started |
| DEV-140 | Build MS-10: voice and lip sync (gated) | MS-10 | VOICE-01 to VOICE-06, LIP-01, LIP-02 | DEV-090, DEV-100, DEV-120 | ROADMAP §3 criteria hold for the features that passed | L | Not started |
| DEV-150 | Build MS-11: installer and updates | MS-11 | SYS-11; PQ-05 | DEV-100, DEV-110 | ROADMAP §3 criteria hold; the full MVP_SCOPE §4 scenario passes on both tiers | M | Not started |

MS-12 (Could) and MS-13 (Deferred) get tasks only when the owner schedules them.

## 7. Critical path

Computed by a script over the "Depends on" column of §2 to §6 on 2026-12-11: the longest chain of tasks, counted in tasks (sizes are judgements and are not added up).

The longest chain has **18 tasks**. Several chains tie at that length; one of them is:

DEV-001 → DEV-004 → DEV-015 → DEV-014 → DEV-024 → DEV-025 → DEV-030 → DEV-040 → DEV-041 → DEV-043 → DEV-046 → DEV-047 → DEV-049 → DEV-051 → DEV-070 → DEV-090 → DEV-110 → DEV-150

**Every task on a longest chain** (26): DEV-001, DEV-003, DEV-004, DEV-013 to DEV-017, DEV-020, DEV-021, DEV-023, DEV-024, DEV-025, DEV-030, DEV-040, DEV-041, DEV-043, DEV-046, DEV-047, DEV-049, DEV-051, DEV-070, DEV-080, DEV-090, DEV-110, DEV-150.

In words: the owner's approvals and machines come first; in Phase 7 the voice, encoding, transport, baseline and parity experiments are equally critical, and the demonstration and gate decisions close it; then the scaffold, store, renderer, transport and export of MS-01, followed by MS-03 and MS-04 (tied), MS-05, MS-07 and the installer.

**What this means:** the owner tasks DEV-001, DEV-003 and DEV-004 start the critical path; nothing in Phase 7 can start before them. The fixture pack, the agreed numbers and the evaluation sets (DEV-002, DEV-005, DEV-007, DEV-009) are one task short of the longest chain, and the owner inputs (DEV-006) two, so a delay there quickly joins the critical path (slack computed by the same script).

**Off the critical path:** the gated milestones (DEV-120 to DEV-140) run in parallel with the Must milestones, so a failed gate removes features without delaying the Must work. The AI experiments are on it only because Phase 7 closes with all gates decided together (DEV-024, DEV-025).

---

## Change history

| Date | Change |
|---|---|
| 2026-12-11 | Placeholder created in Phase 5 (owner-approved) |
| 2026-12-11 | Written in Phase 5, Stage G: preparation tasks (including the fixture pack, MR-10), one task per experiment, Phase 8, MS-01 and MS-02 in detail, later milestones, and the critical path computed by script |
| 2026-12-11 | Stage J: DEV-008 status updated |
