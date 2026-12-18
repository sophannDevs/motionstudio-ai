# Plan · Must gaps (MG-1 in full, MG-2 in outline)

- **Status:** APPROVED by the owner, 2026-12-16 ("approve the plan with the recommended answers"). Settled: Needs approval 1, 2, 3, 5, 6, 9 and 10, and in 7 the Edit menu and the ANIM-04 reading. Still open, because they had no recommended answer: 4 (Alt+←/→), the ANIM-03 and ASSET-03 readings in 7, and 8 (no machine named, so MG-1 exits with conditions). Each commit, push and merge is asked for when it is due · **Date:** 2026-12-16 · **Branch:** `feat/req-05-must-gaps-1`, from `6e46f66` (`main` after #22)
- **Update (2026-12-16):** Needs approval 8 is settled. The owner named their home PC, a Windows machine, as the D5 machine. Where this plan says no machine is named, it describes the state at approval.
- **Update (2026-12-17):** the ANIM-03 and ASSET-03 readings in Needs approval 7 are settled (owner, 2026-12-16; `docs/01-product/MVP_SCOPE.md:80-81`). Needs approval 4 (Alt+←/→) is still open. At the MG-1 exit, the owner filed the header heights (Needs approval 9) and REQ-12 AC5 as DEV-064.
- **Update (2026-12-18):** the owner uses only this Mac for the project ("in this project I use only in Mac", 2026-12-17) and chose to run the desktop checks here. This Mac is now the D5 machine, and app windows may run on it for those checks, which replaces the "no desktop runs here" rule below. The Windows PC is no longer used.
- **Update (2026-12-18, later):** the owner chose to keep Windows as an MVP platform (DEC-032 and DEV-035 unchanged) and only move stage C to the Mac. What only Windows can show waits for B-05, as Needs approval 8 lists.
- **Where this plan was written:** outside the repository, then moved here once approved.
- **Brief:** the owner asked to "plan the Must gaps milestone". The work is the list the Phase 10 readiness check returned to Phase 9 ([RELEASE_TESTING_READINESS_REPORT.md](../../RELEASE_TESTING_READINESS_REPORT.md) §5). Decision D1 there suggests "one 'Must gaps' milestone before M9 stage 2", following M8_PLAN option B (`M8_PLAN.md:64`).
- **Records:**
  - MG-1: [DEV-056](DEV-056.md), [DEV-058](DEV-058.md) and [DEV-063](DEV-063.md), COMPLETED; [DEV-055](DEV-055.md) and [DEV-161](DEV-161.md), IN_PROGRESS for stage C; [DEV-061](DEV-061.md), the exit, COMPLETED: MS-02 exits with conditions, signed by the owner 2026-12-18 ([MG1_SHELL_NOTIFICATIONS_REPORT.md](../../MG1_SHELL_NOTIFICATIONS_REPORT.md)) (updated 2026-12-17);
  - MG-2: DEV-111 and DEV-162 are in TASKS.md; their records are created when MG-2 is planned.
- **Agents used** (advisory; their reports are interpretation, not evidence):
  - product-manager: criteria, tasks, stages, IDs;
  - system-architect: design, build order, decisions;
  - ui-ux-reviewer: design sources, deviations, design questions.
- **Context loaded:**
  - the readiness report §5, §6 and §8, and Appendix A: 60 criteria rated PARTIAL, NOT BUILT or NOT VERIFIED (report:181, computed from Appendix A; not recounted);
  - FEATURES §8, SYS-01 to SYS-08 (`docs/01-product/FEATURES.md:243-250`), EXPORT-02 (`:118`), TASK-03 (`:135`);
  - REQ-05 (`design/docs/PRODUCTION_HANDOFF_REQUIREMENTS.md:122-140`);
  - ACCEPTANCE_CRITERIA Q-04 and Q-05 (`docs/06-quality/ACCEPTANCE_CRITERIA.md:170-171`);
  - MVP_SCOPE §4 steps 8, 9 and 11 (`docs/01-product/MVP_SCOPE.md:124-137`);
  - ROADMAP §3 and §6 (`docs/05-development/ROADMAP.md:72-91`, `:147`);
  - TASKS.md rows DEV-051 to DEV-062, DEV-110, DEV-150 and DEV-151 (`TASKS.md:83-113`);
  - TASK_LIFECYCLE: COMPLETED is terminal (`docs/05-development/harness/TASK_LIFECYCLE.md:35`);
  - M8_PLAN and M9_PLAN; M9 status: approved, stage 1 done, DEV-150 IN_PROGRESS, DEV-151 COMPLETED.
  - Code checked by reading today:
    - routes (`app/src/renderer/router.tsx:14-30`);
    - toast timeout 6 s (`app/src/renderer/state/toastStore.ts:27`);
    - Alt+←/→ bound to `clip.earlier`/`clip.later` (`app/src/shared/shortcuts/actions.ts:80-81`);
    - the range select (`app/src/renderer/features/export/ExportDialog.tsx:110-127`);
    - header heights `h-58` (`app/src/renderer/shell/AppHeader.tsx:7`) and `h-44` (`app/src/renderer/features/editor/EditorScreen.tsx:234`);
    - snapping already in the timeline (`app/src/renderer/features/editor/Timeline.tsx:204-207`);
    - 31 lines call `navigate()` with a literal path (grep, `app/src/renderer`).

## Readiness

**NOT READY as one milestone. READY WITH CONDITIONS for MG-1 stage A.**
- **Reopening:** existing tasks cannot be reopened. COMPLETED is terminal, so decision D3 can only be settled with new IDs.
- **DEV-055 waiver:** DEV-056 and DEV-058 depend on DEV-055 (`TASKS.md:86`, `:88`). DEV-055 can close only after a desktop design audit, so it needs the same waiver given in M8 (`TASKS.md:187`).
- **MG-2 waits for MG-1:**
  - DEV-110's remainder depends on DEV-061 (`TASKS.md:108`);
  - TASK-03 depends on SYS-02 (`FEATURES.md:135`);
  - scenario step 11 needs the Export Manager (`MVP_SCOPE.md:135`).
- **No desktop runs here:** this PC runs no app windows (owner rule). Every desktop check waits for decision D5 (a machine). Without one, both exits can only be signed "with conditions", as M0 was.

## Where the gaps stand

U = unit or component test, which runs here. D = desktop run, which needs D5.

| Area | Criteria | What is missing | Task | Verify |
|---|---|---|---|---|
| Routing | SYS-02 AC1–3 (REQ-05 AC1, 2, 4; Alt+←/→) | Plain routes only: no deep links to tab and item, no leave guard, no back/forward, no route restore | DEV-056 | U; relaunch restore D |
| Workflow bar | SYS-08 AC1–2 | Not built | DEV-056 | U |
| Notifications | SYS-04 AC1–4 (REQ-06) | A minimal queue, 6 s for everything. No single host, roles or per-delete Undo | DEV-058 | U; AC3 screen-reader pass D |
| Shell and components | SYS-01 AC1–2 (REQ-12) | The audit covers Home, Help, colours and button heights only (`app/e2e/design.e2e.test.ts:119-139`) | DEV-055 | D |
| Settings folders | SYS-05 AC2 | No folder settings (`DEV-059.md:128`) | DEV-063 (new) | U |
| Editor close-outs | TIME-01 AC1, ANIM-01 AC2 (Layers drag); TIME-02 AC1–2; CAM-01 AC2; CAM-02 AC1–2; AUDIO-01 AC2; AUDIO-02 AC2 (gain in an export); ANIM-07 AC1 (TE-14 value); PROJ-03 AC1; SYS-06 AC1 (font policy test) | Layers drag not built; the rest are missing or weak tests | DEV-161 (new) | U, and the U part of FFmpeg checks with the dev build |
| Readings | ANIM-03 AC1, ASSET-03 AC3, TIME-05 AC2, ANIM-04 AC1–2, SYS-06 AC3 | Ratings rest on readings the criteria do not state | DEV-161 | Owner decision, then U |
| Desktop-only | TIME-03 AC1–2, AUDIO-01 AC1, CHAR-03 AC2, PROJ-02 AC3 | Need a recorded desktop run | DEV-161, DEV-162 | D |
| Export and tasks | EXPORT-02 AC1–3, EXPORT-03 AC1–3, EXPORT-04 AC2, TASK-02 AC1–2, TASK-03 AC1–2, TIME-04 AC1–3 | No Export Manager, Task center, estimates, memory admission, fix links or editable range | DEV-111 (MG-2) | U with dev FFmpeg; D |
| Scenario | MODEL-04 AC1; MVP_SCOPE §4 steps 1–12 | No recorded run | DEV-162 (MG-2) | D |

## Conflicts found (not resolved here)

1. **Alt+←/→.** SYS-02 AC3 and REQ-05 want Alt+← and Alt+→ for back and forward. The editor already binds them to "Move clips one frame earlier/later" (`actions.ts:80-81`).
2. **Estimates.** FEATURES lists estimates as Should† (`FEATURES.md:118`). REQ-02 AC1 and REQ-11 AC4 need one. (MG-2.)
3. **Export range (D2).** M4 built a whole-project, scene or in/out choice. REQ-02 AC1–2 and scenario step 9 ("Export opens with Custom range 00:03:00–00:12:00", `MVP_SCOPE.md:129-130`) describe a custom range edited in Export. (MG-2.)
4. **REQ-05 AC2 (Q-04).** The criterion tests AI Studio, which is not in the MVP. Q-04 proposes an MVP_SCOPE §3 row and a leave-guard test on an MVP screen (`ACCEPTANCE_CRITERIA.md:170`).
5. **SYS-06 AC3 (DQ-24, Q-04).** Voice and Subtitles are not in the MVP, so "the same result wherever used" has one user today: the shared text measure (`DEV-082.md:79`).
6. **ASSET-03 AC3.** Delete is refused while a layer uses the asset (M1 report:12), so "Undo restores its uses" never happens.
7. **ANIM-03 AC1.** The rating rests on "no motion path" (`DEV-081.md:68`), which the criterion text does not say.
8. **TIME-05 AC2.** The app has no Edit menu (M2 report:47). REQ-04 AC2 names a menu accelerator.
9. **DQ-07** was answered at M1 approval (`M1_PLAN.md:3`) but is still listed open (`design/docs/DESIGN_DECISIONS.md:30`).
10. **Unrecorded design deviations** (from the ui-ux-reviewer; design values not re-read by me):
    - the app header is 58 px, the design's 47 px;
    - the editor header is 44 px, the design's 40 px;
    - *2026-12-18 note:* the two header items are built by DEV-064 (MG-2): the standard header is 47 px, Preview included, the editor header 40 px, and Home has a page toolbar of about 58 px. Approved by the owner, 2026-12-18.
    - toasts stack at bottom-right; the design shows one at bottom-centre;
    - Export uses a native select, not scope chips and mm:ss fields.

## Scope

**Option A (recommended): two milestones.**

### MG-1 · Shell, notifications and close-outs → MS-02 exit (DEV-061)

**Stage A1: no decision needed.** In the architect's build order:
1. **DEV-056, navigation shell:**
   - a root layout route and a `renderer/nav/` module of typed routes;
   - the 31 literal `navigate()` calls replaced;
   - deep links to tab and item;
   - a leave-guard registry that every source passes through (header, workflow bar, menus, palette, back);
   - route restore on reload.
2. **DEV-058, notifications (all but AC2):**
   - one toast host in `ui/` with two live regions (status and alert);
   - history entries get IDs, so a toast can offer Undo for one delete.
3. **DEV-161, editor items:**
   - Layers drag (one undo step for canvas and track order);
   - the missing tests: clip move, snapping, CAM-01 dom test, stronger CAM-02 and AUDIO-01 AC2 checks, the TE-14 value for ANIM-07, gain measured in an exported clip, PROJ-03 compared by content, and the SYS-06 AC1 font policy.
4. **DEV-063, settings folders (SYS-05 AC2):**
   - Storage, Help and About sections;
   - a settings-folder grant, and the channel IPC-75 (`storage:usage` and `storage:clearCache`), which IPC_SPEC already specifies (`docs/03-architecture/IPC_SPEC.md:218`) but no code implements yet;
   - settings `schemaVersion` 2, with a v1 → v2 test.
5. **DEV-055, components:**
   - Toast, WorkflowBar, ProgressBar and Select in `ui/`;
   - the design audit extended to the editor, Preview, Export and Characters, plus a font-fallback check. Written now; it runs in stage C.

**Stage A2: after the owner's answers.**
- SYS-08, the workflow bar: AC2 needs no decision, AC1 needs DQ-25.
- SYS-04 AC2 durations (DQ-05).
- The Alt+←/→ binding (conflict 1).
- The Edit menu, if TIME-05 AC2 is read as needing one (conflict 8).
- Header heights (conflict 10).
- The ANIM-03, ASSET-03 and ANIM-04 readings.

**Stage C: desktop, needs D5.**
- The design audit run and the screenshot comparison at 1440×900 and 1280×720, using geometry assertions, not pixel diffs.
- The SYS-04 AC3 screen-reader pass (NVDA or Narrator).
- Relaunch restore.
- TIME-03 recorded on Windows, the real Recycle Bin (PROJ-02 AC3), and live audio sync (AUDIO-01 AC1).
- *Update (2026-12-18):* D5 is the owner's Mac. The items that name Windows are split in Needs approval 8.

**Exit:** DEV-061 against ROADMAP §3, signed with conditions if stage C has not run.

### MG-2 · Export, tasks and the scenario → MS-01 exit (DEV-051)

Outline only. It gets its own plan when MG-1 is approved. **Planned in [MG2_PLAN.md](MG2_PLAN.md), approved by the owner on 2026-12-18;** that plan supersedes this outline.
- **DEV-111, the rest of DEV-110:**
  - `/export/manager` and `/models/tasks`, with persisted histories;
  - memory-aware admission;
  - typed fix targets ("Fix in Characters" → Rigging, REQ-05 AC3);
  - every preset probed;
  - the range (D2) and estimates (conflict 2).
- **DEV-162:** a recorded run of the scenario (TC-001), steps 1–12, on each machine available.
- **DEV-051:** the MS-01 exit. The MP4 plays, and its task matches in the editor and the Export Manager (`ROADMAP.md:87`).

**Option B: one milestone with everything.** Not recommended:
- DEV-111 depends on DEV-061;
- M8_PLAN already judged "every remaining Must" too large for one milestone (`M8_PLAN.md:64`).

## Design

- **Proposed design records** (in `design/docs/`, each with the owner's approval):
  - DQ-05 answer: 2.6 s plain, 5 s with an action, errors stay; one toast at a time, bottom-centre (`INTERACTION_SPEC.md:238-242`);
  - DQ-25 answer: the rule at `SCREEN_SPECIFICATIONS.md:225`, with steps 4–6 disabled with a reason in the MVP;
  - DQ-07 recorded as answered;
  - hide Settings rows that have no feature yet (DQ-06).
- **Header heights:** 47 px and 40 px; the 58 px on Home becomes a page toolbar (ui-ux-reviewer).
- **Menubar:** File, Edit, View, Animation, Help.

## Architecture

All decisions PROPOSED, logged in DECISION_LOG.
- **A. Navigation shell:** root layout, typed routes, guard registry, and route restore from `localStorage` (validated on read).
- **B. History IDs and toast Undo.** Changes DEC-042 item 6, by a dated note.
- **D. An in-app Edit menu**, only if needed (conflict 8).
- **C. Memory admission, persisted histories, typed fix targets.** Deferred to MG-2.
- **Dependencies:** no new npm package.
- **To verify first with tech-research:**
  - the react-router 8.5.4 blocker API: NOT VERIFIED;
  - `os.freemem` for memory admission (MG-2): NOT VERIFIED, with a TE proposed.

## Security

A security-reviewer pass before the MG-1 merge, covering:
- IPC-75 as built, and the settings-folder grant (paths validated in main);
- the route stored in `localStorage` (no file paths; rejected if not a known route);
- the toast Undo path (renderer only; it runs a history command, never IPC).

MG-2 adds IPC-05, 35, 40 and 42, and fix targets that come from main. SR-49 (D4) is next to IPC-75 but stays out unless you add it.

## Not in MG-1

- SYS-03 AC1, 2 and 5 (DEV-057, DEV-034);
- SYS-11 (DEV-150);
- TIME-03 AC3 and ANIM-07 AC2 (DEV-031, tiers);
- EXPORT-01 AC2 (DEV-033);
- ANIM-05 AC2 (the native reader);
- TIME-05 AC3 (Deferred);
- REQ-05 AC3 as written (`MVP_SCOPE.md:77`);
- SR-49 (D4);
- M9 stage 2;
- the whole of MG-2.

## Criteria expected to stay open after MG-1

- **Without D5:** SYS-01 AC1–2, SYS-04 AC3, the relaunch part of SYS-02, TIME-03 AC1–2, AUDIO-01 AC1, PROJ-02 AC3, CHAR-03 AC2.
- **Without your answers:** SYS-04 AC2 (DQ-05), SYS-08 AC1 (DQ-25), SYS-02 AC3 (Alt keys), TIME-05 AC2, ANIM-03 AC1, ASSET-03 AC3, ANIM-04 AC1–2, SYS-06 AC3.
- **Left for MG-2:** export and tasks, the range, estimates, the scenario recording.

## Files to change (MG-1)

- **Navigation:**
  - `app/src/renderer/router.tsx`;
  - new `app/src/renderer/nav/`;
  - the files with the 31 literal `navigate()` calls.
- **Shell:**
  - `app/src/renderer/shell/AppHeader.tsx`;
  - new `shell/WorkflowBar.tsx`;
  - `features/editor/EditorScreen.tsx` (header).
- **Notifications:**
  - `app/src/renderer/state/toastStore.ts`;
  - the toast host moved into `app/src/renderer/ui/`;
  - `state/projectStore.ts` (history entry IDs).
- **Components:** new Toast, WorkflowBar, ProgressBar and Select in `app/src/renderer/ui/`.
- **Settings:**
  - the main settings service and its schema;
  - preload;
  - IPC_SPEC, if building IPC-75 changes its row;
  - `SettingsScreen` sections.
- **Editor:** the Layers panel and `features/editor/Timeline.tsx` (drag, tests).
- **Shortcuts:** `app/src/shared/shortcuts/actions.ts`, if conflict 1 moves the clip keys.
- **Tests:**
  - new unit and dom tests under `app/test/`;
  - `app/e2e/design.e2e.test.ts` (written here, run in stage C).
- **Docs:**
  - TASKS.md rows and the new IDs;
  - records and evidence for DEV-055, 056, 058, 061, 063 and 161;
  - a ROADMAP §6 note placing MG-1 and MG-2 before M9 stage 2;
  - DECISION_LOG entries A, B and (if needed) D;
  - KNOWN_ISSUES;
  - a milestone report;
  - INDEX;
  - the CLAUDE.md current-stage line (`.claude/rules/ai-config.md` applies).

## Dependencies to install

- No npm package.
- pnpm on this PC (D9) is optional: the plan runs the scripts' underlying commands, as DEV-170 did.

## Risks

- **Harness quirk, found while creating the records:** `validate_task.py` reads a list field that has a trailing comment (`dependencies: [DEV-055]   # waived ...`) as plain text, so it skips that record's ID and dependency checks (`scripts/harness/_common.py:73-79`). Fourteen records have such a line (counted by script). The MG-1 records keep each waiver on a comment line of its own, so their checks run. Recorded as KI-29; fixing the script is not in MG-1.
- **The navigation refactor** touches about 31 call sites and every screen. Mitigation: a dom test per route and per guarded source.
- **The settings schema bump** could break existing settings files. Mitigation: a v1 → v2 migration test.
- **Exits with conditions pile up unproven criteria.** DEV-160 already closed with G4 waived. Mitigation: settle D5 before the MG-1 exit.
- **Parallel work:** DEV-150 is IN_PROGRESS on `chore/m9-release-readiness`, so TASKS.md and shared docs may conflict. Merge `main` often.
- **Size:** MG-1 spans several sessions; write a handoff at each stage.
- **Open design answers** block 8 criteria (listed above).

## Verification

| Check | Command (this PC, no pnpm) |
|---|---|
| Type check (4 configs) | `node node_modules/typescript/bin/tsc -p <cfg> --noEmit` in `app/` |
| Import rules | `node scripts/check-imports.mjs` in `app/` |
| Unit and component tests | `node node_modules/vitest/vitest.mjs run --project unit --project dom` in `app/` |
| Build | `node node_modules/electron-vite/bin/electron-vite.js build` in `app/` |
| Desktop tests and design audit | `pnpm -C app test:e2e`, **on the D5 machine only** |
| Records | `validate_task.py`, `run_gates.py --write` (with `PYTHONUTF8=1`), `check_completion.py` |
| Docs and design baseline | `python tools/docs/check_docs.py`; `python design/tools/verify/verify_package.py --no-write` |
| Screens | Compare with `design/screenshots/` at 1440×900 and 1280×720 (D5) |

**Reviews:**
- security-reviewer: IPC-75, the grant, the stored route;
- ui-ux-reviewer: the shell, toasts, workflow bar, Settings;
- qa-engineer: tests and evidence;
- system-architect: decisions A, B and D;
- tech-research before the router blocker claim.

## Needs approval

1. **D1 and the scope:** option A, with MG-1 now and MG-2 planned after it (recommended), or option B.
2. **D3 and the new IDs:**
   - DEV-063: SYS-05 AC2;
   - DEV-161: the close-outs with no open task;
   - for MG-2: DEV-111 (the rest of DEV-110) and DEV-162 (the scenario recording);
   - records created for DEV-056, DEV-058 and DEV-061.
3. **Waive DEV-055** as a dependency of DEV-056 and DEV-058, as in M8.
4. **Alt+←/→:**
   - (a) navigation everywhere, with clip nudge moved to other keys;
   - (b) navigation outside the editor only, keeping clip nudge in the editor;
   - (c) other keys for navigation, which changes SYS-02 AC3.
5. **DQ-05 and DQ-25:** the answers under Design (recommended), recorded in `design/docs`.
6. **Q-04 and DQ-24:**
   - REQ-05 AC2 tested as a leave guard on an MVP screen;
   - AC4 means restore on reload, while relaunch follows "On launch";
   - SYS-06 AC3 met by one shared text measure;
   - MVP_SCOPE §3 rows added.
7. **Readings:**
   - TIME-05 AC2: build a small Edit menu (recommended);
   - ANIM-03 AC1 and ASSET-03 AC3: how each is met;
   - ANIM-04: the preset range from the playhead (part of D2).
8. **D5:** a machine for stage C. Without one, MG-1 exits with conditions.
   - **Settled (2026-12-16):** the owner's home PC, running Windows. Stage C can run there once stage A is built; nothing has run there for MG-1 yet.
   - Whether it is also B-05 is not decided.
   - The scenario test still skips itself on Windows (DEV-160 record), so recording DEV-162 there would need that decision changed.
   - **Changed (2026-12-18):** the owner will use only their Mac, so **D5 is the owner's Mac** and the Windows PC is no longer used. Windows stays an MVP platform (DEV-035). Nothing in stage C has been recorded from the Windows PC. Stage C items, sorted:
     - **Run on the Mac:** the design audit and screenshot comparison; the e2e suite (G4); relaunch restore; TIME-03 AC1–2; AUDIO-01 AC1; AUDIO-02 AC2 (Web Audio half); CHAR-03 AC2; ANIM-07 AC1 (renderer half, on VideoToolbox); SYS-06 AC3 (real metrics).
     - **Partial on the Mac, Windows half open under B-05.** The criterion names Windows, and its wording is unchanged: PROJ-02 AC3 (the Trash, not the Recycle Bin, `docs/01-product/FEATURES.md:169`); SYS-04 AC3 and NFR-08 (VoiceOver, not NVDA or Narrator, `docs/01-product/PRD.md:139`); SYS-02 AC1's Windows mouse back button.
     - **Windows only, waits for B-05:** TIME-03 recorded on Windows; DEV-063's junction cases, UNC paths (F5) and drive-root names (F6); the ANIM-07 parity test on Media Foundation; the Windows half of the font-fallback check.
     - The scenario test skips itself only on Windows (`app/e2e/scenario.e2e.test.ts:25`), so it runs on the Mac.
9. **Design deviations:** fix the header heights and record DQ-07 (recommended).
10. **Branch and commits:**
    - `feat/req-05-must-gaps-1`, with a commit after each stage-A item;
    - a push and pull request when MG-1 is ready;
    - each commit, push and merge asked for when due.

**MG-2 questions, asked later:** D2 (the range), estimates (build or record as outside the MVP), memory admission (wait or fail), Q-05.

## Change history

| Date | Change |
|---|---|
| 2026-12-16 | Drafted outside the repository from the product-manager, system-architect and ui-ux-reviewer reports |
| 2026-12-16 | Approved by the owner with the recommended answers and moved here; records created; IPC-75 corrected to the channel IPC_SPEC already specifies; the harness quirk added to Risks |
| 2026-12-16 | D5 settled: the owner named their Windows home PC for the desktop checks |
| 2026-12-17 | DEV-061: records line brought up to date; dated update on the settled readings and DEV-064 |
| 2026-12-18 | DEV-061 signed: MG-1 exits with conditions |
| 2026-12-18 | D5 changed to this Mac by the owner; desktop checks may run here; Windows platform scope not changed |
| 2026-12-18 | Windows kept as an MVP platform (owner); stage C items sorted into Mac, Mac-partial and Windows-only (Needs approval 8) |
| 2026-12-18 | MG-2 outline points to MG2_PLAN (approved) |
| 2026-12-18 | Conflict 10: the header items built by DEV-064 (note) |
