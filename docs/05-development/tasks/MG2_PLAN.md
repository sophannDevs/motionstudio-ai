# Plan · MG-2 (export, tasks and the scenario → MS-01 exit)

- **Status:** APPROVED by the owner, 2026-12-18 ("approve the MG-2 plan with the recommended answers"): the recommended answer (a) to each of Needs approval 1 to 12. Each commit, push and merge is asked for when it is due · **Date:** 2026-12-18 · **Planned from:** `origin/feat/req-05-must-gaps-1` at `34c68d7` (after PR #35). `main` is at `6e46f66` and holds none of MG-1.
- **Brief:** "plan MG-2". MUST_GAPS_PLAN gave MG-2 in outline only (`MUST_GAPS_PLAN.md:121-136`) and set four questions aside for now: D2, estimates, memory admission and Q-05 (`:291`).
- **Update (2026-12-18, after approval):** the owner's D5 change of 2026-12-18 ([MUST_GAPS_PLAN.md](MUST_GAPS_PLAN.md) Needs approval 8) made the owner's Mac the desktop machine, allowed app windows on it for the checks, and stopped using the Windows PC; Windows stays an MVP platform, and what only Windows can show waits for B-05. Stage C of this plan therefore runs on the Mac, and the answer to question 1 is superseded (see Needs approval 1). After PR #36 the e2e suite passes in full on the Mac (16 files, 99 tests; `DEV-161.md`, Progress 2026-12-18).
- **Where this plan was written:** outside the repository, then moved here once approved, as MUST_GAPS_PLAN was.
- **Records** (created at approval): [DEV-064](DEV-064.md) and [DEV-111](DEV-111.md), READY for stage A1; [DEV-162](DEV-162.md) and [DEV-051](DEV-051.md), READY, starting when their dependencies are Done.
- **Agents used:** none yet. Reviews are planned under Verification.

## Context loaded

- **Approved:**
  - REQ-01 AC3, REQ-02 AC1–4, REQ-05 AC3 and REQ-11 AC1–4 (`design/docs/PRODUCTION_HANDOFF_REQUIREMENTS.md:49`, `:66-70`, `:137`, `:264-267`);
  - FEATURES §8 for EXPORT-02 to EXPORT-04, TASK-02, TASK-03, TIME-04, MODEL-04 and the MS-01 features (`docs/01-product/FEATURES.md:168-242`);
  - DD-05 (limits per resource class, one export at a time), DD-18 (reduced Export) and DD-19 (queued exports, disabled reframing presets) (`design/docs/DESIGN_DECISIONS.md:20`, `:42-43`);
  - ROADMAP §3, including the MS-01 check: "An exported MP4 of an imported image plays, and its task matches in the editor and the Export Manager. No outbound request" (`ROADMAP.md:87`).
- **Ratings:** RELEASE_TESTING_READINESS_REPORT Appendix A (`:472-508`) and decisions D2 and D7 (`:439-446`); Q-05 (`docs/06-quality/ACCEPTANCE_CRITERIA.md:171`).
- **Design:** SCR-11 (`/export` and `/export/manager`; the Manager is a page, DQ-18) and SCR-12 (`/models/:tab`; the Task center is Must even without the Models tab, MR-03) (`docs/02-design/SCREEN_SPECIFICATIONS.md:160-189`). Screenshots: `export-manager.png`, `models-task-center.png`, `main-tasks.png`, `11-export.png`.
- **Already specified, not implemented** (checked by grep in `app/src`):
  - IPC-35 `tasks:clearHistory`, IPC-40 `export:preflight` with `estimate?: { bytes, durationMs }` and IPC-42 `export:history` (`docs/03-architecture/IPC_SPEC.md:170`, `:178`, `:180`);
  - `export-history.json` and `tasks-history.json` (`docs/03-architecture/DATABASE_SCHEMA.md:201-260`).
- **Code, read only:**
  - `/export` and `/models` are "planned" and unbuilt (`app/src/renderer/shell/screens.ts:28-29`, `app/src/renderer/nav/routes.ts:13-14`);
  - task history lives for the session only (`app/src/main/tasks/service.ts:31`);
  - a fix route is free text (`app/src/shared/schema/tasks.ts:16`);
  - Export offers whole project, a scene or the in/out range, with no editable range (`app/src/renderer/features/export/ExportDialog.tsx:109-117`);
  - six presets, all 1080p30 (`app/src/shared/export/index.ts:20-25`); no estimate and no ETA anywhere; no hardware or memory detection in `app/src/main`;
  - the scenario test skips itself only on Windows (`app/e2e/scenario.e2e.test.ts:25`, owner decision of 2026-12-16), so it runs on the Mac.

## Readiness

**READY WITH CONDITIONS for stage A1. DEV-051 cannot exit cleanly** unless question 1 is answered (a) or (b). *Answered (a) on 2026-12-18, then superseded the same day by the D5 change: the desktop checks run on the owner's Mac.*
- DEV-111's dependency, DEV-061, is COMPLETED.
- DEV-162 depends on DEV-161, which stays IN_PROGRESS for stage C. It needs a waiver, or it waits for stage C.
- **Desktop runs:** possible on the owner's Mac since the D5 change of 2026-12-18. The Windows halves of criteria that name Windows wait for B-05.

## Where the gaps stand

U = unit or component test, runnable here (with the development FFmpeg where noted). D = desktop run on the owner's Mac (D5).

| Criteria | Rated (Appendix A) | What is missing | Task | Verify |
|---|---|---|---|---|
| EXPORT-02 AC1 | PARTIAL: one preset probed | Probe every preset's size and fps | DEV-111 | U (dev FFmpeg) |
| EXPORT-02 AC2 | PARTIAL | Hardware encoder with software fallback; overlaps DEC-044 item 3 and DEV-033 | DEV-111 | U for selection logic; the encoder itself D |
| EXPORT-02 AC3, REQ-11 AC4 | NOT BUILT | Size and time estimates within ±20 % (question 3) | DEV-111 | U (dev FFmpeg) |
| EXPORT-03 AC1–4, TIME-04 AC1–4 (REQ-02) | AC1 PARTIAL, AC2 NOT BUILT, AC3 NOT VERIFIED, AC4 MET | A custom range edited in Export that writes the project range (question 2) | DEV-111 | U |
| EXPORT-04 AC2, TASK-03 AC1 (REQ-01 AC3) | NOT BUILT | The Export Manager and Task center, showing the same task values as the popover | DEV-111 | U (one store); D (screens) |
| TASK-02 AC1 | PARTIAL | Per-class limits shown and tested as queued | DEV-111 | U |
| TASK-02 AC2 | NOT BUILT | Memory admission (questions 4 and 5) | DEV-111 | U |
| TASK-03 AC2, SYS-02 AC2 (RA-10 AC3), REQ-05 AC3 | PARTIAL; moved from DEV-056 | Typed fix targets that open the owning screen, tab and item (question 6) | DEV-111 | U |
| EXPORT-04 (history) | — | Persisted export and task histories (IPC-35, IPC-42; DATABASE_SCHEMA §5.3, §5.5) | DEV-111 | U |
| MODEL-04 AC1 | PARTIAL: scenario unrecorded | Network monitoring across the scenario | DEV-162 | D |
| MVP_SCOPE §4 steps 1–12 | Unrecorded | A recorded run on each machine available | DEV-162 | D |
| ROADMAP MS-01 check | — | The MP4 plays; its task matches in the editor and the Manager; no outbound request | DEV-051 | D |

## Conflicts found (not resolved here)

1. **DEV-162 "on each machine available"** against the Windows PC no longer being used: the run is recorded on the Mac, and a Windows run waits for B-05 (resolved by the D5 change, 2026-12-18).
2. **D2:** M4 built whole project, scene or in/out. REQ-02 AC1–2 and scenario step 9 ("Export opens with Custom range 00:03:00–00:12:00", `MVP_SCOPE.md:132-134`) describe a range edited in Export (question 2).
3. **Estimates:** Should† in FEATURES (`:118`), but REQ-11 AC4 and REQ-02 AC1 ("the duration/size estimate reflects 24 s") need one (question 3).
4. **REQ-05 AC3** names "Fix in Characters" → Rigging. In the MVP, only export and import tasks exist, and none is known to fail with a Rigging fix (question 6; not verified by a full code search).
5. **DD-05** replaced REQ-01's "GPU slot limit of 2". TASK-02 AC2 needs detected memory, which Q-05 leaves Should (question 5).

## Scope

### Stage A1 · no decision needed (runs here)
1. **DEV-064, if scheduled here (question 8):** header heights of 47 and 40 px and one AppHeader, before the new pages use the header.
2. **Routes and pages:** typed routes `/export/manager` and `/models/tasks` in `renderer/nav/routes.ts` (removed from `UNBUILT`), screens marked built; the Export Manager page (filters and job rows) and the Task center tab, both reading the one task store, so all three views show the same name, status and progress (REQ-01 AC3).
3. **Persisted histories:** `export-history.json` and `tasks-history.json` in the app data folder as DATABASE_SCHEMA §5.3 and §5.5 specify, IPC-42 and IPC-35, with schema and migration tests.
4. **Typed fix targets:** `fix.route` becomes a typed Route checked with `parseRoute` in main and renderer; every failure the app produces gets the owning screen, tab and item.
5. **Every preset probed:** size and fps of each preset checked with the development FFmpeg (EXPORT-02 AC1).
6. **TASK-02 AC1:** per-class limits tested as queued.

### Stage A2 · after the owner's answers
- The range in Export (question 2), with inline correction of out-of-range and inverted values (REQ-02 AC4).
- Estimates (question 3) through IPC-40's `estimate`, checked against real encodes for each preset.
- Memory admission (questions 4 and 5), after `tech-research` on how Node reports free memory on Windows and macOS (NOT VERIFIED).
- REQ-05 AC3 (question 6).

### Stage C · desktop, on the owner's Mac (D5)
One Mac session for what is left of MG-1's stage C and MG-2's desktop work together. The Mac already has the repository, the locked packages (the e2e run of PR #36) and the development FFmpeg (DEV-161's AUDIO-02 AC2 encode, `DEV-161.json`):
- what is left of MG-1 stage C, sorted in MUST_GAPS_PLAN Needs approval 8 (the Mac items; DEV-161's open records);
- the e2e suite against the MG-2 code; the Manager and Task center against their screenshots;
- **DEV-162:** the scenario, steps 1–12, recorded on the Mac with network monitoring (MODEL-04 AC1); the scenario's Windows skip stays as it is;
- the MS-01 check.

**Exit:** DEV-051 against ROADMAP §3 for MS-01, signed with conditions if stage C has not run.

## Not in MG-2

- EXPORT-01 AC2 (software encoder, LGPL build): DEV-033.
- ANIM-07 AC2, TIME-03 AC3: per-tier targets, DEV-031; the Intel tier, B-06.
- Pause and reorder (IPC-32, IPC-34): Should.
- The Models tab and model downloads (MS-08): not built in the MVP.
- Reframing presets, other formats, subtitles: Could (DD-19, SCR-11).
- Alt+←/→ (Needs approval 4) and KI-30, unless the owner adds them (question 11).
- Windows-only checks (B-05): a Windows scenario run, TIME-03 recorded on Windows, the Recycle Bin (PROJ-02 AC3), NVDA or Narrator, the Media Foundation parity test, and Windows estimates and memory figures.
- M9 stage 2.

## Criteria expected to stay open after MG-2

- **Outside MG-2:** EXPORT-01 AC2, ANIM-07 AC2, TIME-03 AC3, B-06.
- **DEV-161's stage C halves, if stage C does not run:** TIME-03 AC1–2, ANIM-07 AC1 (renderer), PROJ-03 AC1 (interface), AUDIO-01 AC1, CHAR-03 AC2, PROJ-02 AC3.
- **MET\* ratings** that MS-01 rests on (PROJ-01, ASSET-01, PROJ-03 AC2–3, MODEL-04 AC2) until D7 is answered (question 7).
- **Windows halves (B-05):** every check above that names Windows; DEV-051 carries them as conditions.

## Files to change

| Area | Files |
|---|---|
| Routes and shell | `app/src/renderer/nav/routes.ts`, `app/src/renderer/shell/screens.ts`, `shell/TaskPopover.tsx` (links) |
| New pages | `app/src/renderer/features/export/ExportManager.tsx`, `app/src/renderer/features/models/TaskCenter.tsx` (new folder) |
| Export | `features/export/ExportDialog.tsx` (range, estimates), `app/src/shared/export/index.ts`, `app/src/main/export/*` |
| Tasks | `app/src/main/tasks/service.ts` (history, admission), `app/src/shared/schema/tasks.ts` (typed fix), new history stores in `app/src/main/` |
| IPC | channel names, preload, handlers for IPC-35, IPC-40 (`estimate`), IPC-42 |
| Header (if question 8 is a) | `shell/AppHeader.tsx`, `features/editor/EditorScreen.tsx`, `features/preview/PreviewScreen.tsx` |
| Tests | new unit and dom tests under `app/test/`; `app/e2e/export.e2e.test.ts`; `app/e2e/scenario.e2e.test.ts` (step 9 range; the Windows skip unchanged) |
| Docs | records and evidence for DEV-111, DEV-162, DEV-051 (and DEV-064); TASKS.md; MUST_GAPS_PLAN (MG-2 pointer); MVP_SCOPE §3 rows if readings are chosen; DECISION_LOG (PROPOSED entries for admission and estimates); IPC_SPEC and DATABASE_SCHEMA as-built notes; KNOWN_ISSUES; the MG-2 report; INDEX; the CLAUDE.md stage line at the exit |

## Dependencies to install

- No npm package.
- None on the Mac: the repository, the locked packages and the development FFmpeg are already there (PR #36; `DEV-161.json`, AUDIO-02 AC2).

## Risks

- **A second exit with conditions.** With the Mac as D5 the MS-01 check and the scenario can run, but the Windows halves stay open under B-05.
- **Estimate accuracy (±20 %)** depends on the machine; a time estimate from this Mac says nothing about Windows. Mitigation: measure on the Mac in stage C, record the method as PROPOSED, and leave the Windows measurement to B-05.
- **Memory admission** reads a free-memory figure whose meaning differs by OS (NOT VERIFIED). Mitigation: tech-research first; a TE if needed.
- **Parallel work:** DEV-150 (M9 stage 1) also edits TASKS.md; DEV-055 and DEV-161 stay open for stage C.
- **Size:** DEV-111 is L. A handoff at each stage.

## Verification

| Check | Command (in `app/`) |
|---|---|
| Type check | `tsc -p tsconfig.<shared, node, web, e2e>.json --noEmit` |
| Import rules | `node scripts/check-imports.mjs` |
| Unit and dom tests | `vitest run --project unit --project dom` |
| Build | `electron-vite build` |
| Preset probes and estimates | unit tests with the development FFmpeg (as DEV-161 ran AUDIO-02 here) |
| e2e, scenario, screens | `pnpm test:e2e` on the owner's Mac (D5) |
| Records and docs | `validate_task.py`, `run_gates.py --write` (before adding manual evidence), `check_completion.py`, `check_docs.py`, `check_ids.py`, `check_index.py`, `verify_package.py --no-write` |

**Reviews:** security-reviewer (the history files, IPC-35 and IPC-42, typed fix routes); ui-ux-reviewer (Export Manager, Task center, the range fields, against the screenshots); qa-engineer (tests and evidence); tech-research (free memory).

## Needs approval (recommended answer first)

1. **Desktop runs (blocks a clean DEV-051):**
   - (a) lift the scenario's Windows skip for MG-2, and run MG-1 stage C, DEV-162 and the MS-01 check in one Windows session (recommended);
   - (b) allow app windows on this Mac for MG-2's desktop checks;
   - (c) neither: MS-01 exits with conditions, as MS-02 did.
   - **Superseded (2026-12-18):** after answering (a), the owner made the Mac the D5 machine and stopped using the Windows PC (MUST_GAPS_PLAN Needs approval 8), which is option (b). The scenario's Windows skip is not lifted.
2. **D2, the export range:** (a) build a custom range in Export that edits the project range, as REQ-02 and scenario step 9 describe (recommended); (b) keep M4's choice and add MVP_SCOPE §3 rows for REQ-02 AC1 and AC2.
3. **Estimates:** (a) build size and time estimates in IPC-40, size from the bitrate and time from this machine's measured export rate, checked against real encodes (recommended); (b) record estimates as outside the MVP, with MVP_SCOPE §3 rows for REQ-11 AC4 and REQ-02 AC1's estimate.
4. **Memory admission:** (a) refuse to start, with the reason shown, as TASK-02 AC2 states (recommended); (b) keep the job queued until memory is free.
5. **Q-05, hardware detection:** (a) Must for the free and total memory TASK-02 needs, Should for everything else, because the MVP has no GPU job (recommended); (b) as ACCEPTANCE_CRITERIA proposes, Must for GPU, VRAM, RAM and CPU.
6. **REQ-05 AC3:** (a) met by typed fix links that open the owning screen, tab and item, with an MVP_SCOPE §3 row because no MVP task fails in Rigging (recommended); (b) build a check that can fail with a Rigging fix.
7. **D7, MET\*:** (a) accept MET\* where the named test passes, and re-check them in the DEV-162 run (recommended); (b) require a per-criterion record for each before DEV-051.
8. **DEV-064:** (a) in MG-2 stage A1, first, because the new pages use the header (recommended); (b) separately, before M9 stage 2.
9. **MS-07:** it has no exit task. (a) the MG-2 report states MS-07's status without an exit claim (recommended); (b) add an MS-07 exit task.
10. **DEV-162's dependency on DEV-161:** (a) waive it, since both finish in the same stage C session (recommended); (b) wait for DEV-161 to close.
11. **Alt+←/→ and KI-30:** (a) leave both out of MG-2 (recommended); (b) add them.
12. **Branch and commits:**
    - (a) you merge `feat/req-05-must-gaps-1` into `main` first, then MG-2 runs on `feat/req-11-must-gaps-2` from `main` (recommended);
    - (b) MG-2 branches from `feat/req-05-must-gaps-1`;
    - either way, a commit per item, and each commit, push and merge asked for when due.

**Answers (owner, 2026-12-18):** (a) to each of 1 to 12. In short: question 1 (a), one Windows session with the skip lifted, superseded the same day by the D5 change (desktop checks on the owner's Mac); a custom range edited in Export; size and time estimates; refuse to start on low memory, with the reason; hardware detection Must only for free and total memory; REQ-05 AC3 met by typed fix links with an MVP_SCOPE §3 row; MET\* accepted where the named test passes, re-checked in DEV-162; DEV-064 first in stage A1; MS-07's status reported without an exit claim; DEV-161 waived for DEV-162; Alt+←/→ and KI-30 left out; MG-1 merged into `main` by the owner before MG-2 code starts on `feat/req-11-must-gaps-2`.

## Change history

| Date | Change |
|---|---|
| 2026-12-18 | Drafted outside the repository from the MG-2 outline in MUST_GAPS_PLAN, the readiness report and the code; approved by the owner with the recommended answers and moved here; records DEV-064, DEV-111, DEV-162 and DEV-051 created |
| 2026-12-18 | After approval: stage C moved to the owner's Mac (D5 change, MUST_GAPS_PLAN Needs approval 8); question 1's answer marked superseded; Windows-only checks left to B-05 |
