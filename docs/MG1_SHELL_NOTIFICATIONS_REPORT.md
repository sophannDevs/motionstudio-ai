# MG-1 report · Shell, notifications and close-outs (MS-02 exit)

The exit of MG-1, the first Must gaps milestone, checked against the ROADMAP §3 exit criteria for MS-02 (DEV-061).

- **Status:** APPROVED WITH CONDITIONS by the owner, 2026-12-18 ("sign the MS-02 exit with conditions"): **MS-02 exits with conditions A to C** (§4), because stage C (the Windows PC, D5) has not run and five items are not built.
- **Responsible role:** Lead orchestrator · **Approver:** project owner · **Date:** 2026-12-17
- **Readers:** the owner, who signs the exit; whoever plans MG-2 and stage C.
- **Related:** [MUST_GAPS_PLAN.md](05-development/tasks/MUST_GAPS_PLAN.md) (MG-1, Exit) · [ROADMAP.md](05-development/ROADMAP.md) §3 and §6 · [DEV-061.md](05-development/tasks/DEV-061.md) (plan, approved 2026-12-17) · [DEV-061.json](05-development/evidence/DEV-061.json)

## 1. Summary

- **Built in MG-1**, all merged into `feat/req-05-must-gaps-1` (at `db1f6c8`):
  - DEV-056: typed routes, deep links, the leave guard and the Workflow bar (PR #25, #30);
  - DEV-063: folder settings (PR #26, #27);
  - DEV-058: one toast host with Undo bound to a history step (PR #28, #29);
  - DEV-161 stages A1 and A2: Layers drag, the Edit menu and the missing tests (PR #32);
  - DEV-055 MG-1 part: ProgressBar, Select and the extended design audit (PR #33).
- **Not run:** nothing has run on Windows. The design audit, the screenshot comparison, the screen-reader pass and the e2e suite wait for stage C.
- **Not built:** the header heights, one shared AppHeader, and Alt+←/→ for history (§4 B).
- **Checks run here** (macOS, §3): every check that ran exits 0 on its final run; e2e did not run. The first unit and dom run exited 1 with "Electron failed to install correctly"; its cause is not verified, and the next run passed (§3).

DEV-055 and DEV-161 stay IN_PROGRESS for stage C. DEV-061 does not depend on them.

## 2. ROADMAP §3 for MS-02

MS-02 holds TIME-05, SYS-01 to SYS-05 and SYS-08 (`05-development/ROADMAP.md:28`). "MET (proposal)" is the evidence file's own wording. The owner approved those tasks as COMPLETED, but that approval alone does not accept each proposal.

### Item 1 · Features

| Feature · criterion | Result | Evidence |
|---|---|---|
| TIME-05 AC1 | MET | [DEV-062.md](05-development/tasks/DEV-062.md) and readiness report Appendix A (DEV-062.json records no per-criterion result) |
| TIME-05 AC2 | MET here: the Edit menu (macOS) | [DEV-161.json](05-development/evidence/DEV-161.json) |
| TIME-05 AC3 | DEFERRED (AI Director) | [RELEASE_TESTING_READINESS_REPORT.md](RELEASE_TESTING_READINESS_REPORT.md) Appendix A |
| TIME-05 AC4 | MET* (no per-criterion record; decision D7 is open) | Readiness report Appendix A and §8 D7 |
| SYS-01 AC1 (REQ-12 AC1) | OPEN: the audit is written but has not run (stage C) | [DEV-055.json](05-development/evidence/DEV-055.json) |
| SYS-01 AC2 (REQ-12 AC2) | Unchanged in MG-1: the dialog keyboard checks; the e2e part was not re-run | DEV-055.json |
| SYS-01 AC2 (REQ-12 AC5) | **OPEN, known failure:** the editor and Preview draw their own header | DEV-055.json |
| SYS-02 AC1 (REQ-05 AC1, AC2, AC4) | MET here, with DEV-056's limits: links into screens outside the MVP are not covered, AC2 is tested as a leave guard on MVP screens (Q-04), and a real reload was not run (stage C) | [DEV-056.json](05-development/evidence/DEV-056.json) |
| SYS-02 AC2 (RA-10 AC3) | Moved to MG-2 (DEV-111) | DEV-056.json |
| SYS-02 AC3 (Alt+←/→) | **OPEN, not built** (MUST_GAPS_PLAN Needs approval 4) | DEV-056.json |
| SYS-03 AC3, AC4 | MET | [DEV-057.json](05-development/evidence/DEV-057.json), the G4 note (no per-criterion record) |
| SYS-03 AC1, AC2, AC5 | PARTIAL, accepted by the owner in M8; Ctrl or Cmd waits for DEV-034 | DEV-057.json |
| SYS-04 AC1, AC2, AC4 | MET (proposal). For AC4, Home's project delete is not a history step and its Undo can fail (KI-30) | [DEV-058.json](05-development/evidence/DEV-058.json) |
| SYS-04 AC3 | OPEN: the screen-reader pass (stage C) | DEV-058.json |
| SYS-05 AC1 | MET (Windows, M8) | [DEV-059.json](05-development/evidence/DEV-059.json) |
| SYS-05 AC2 | MET (proposal, macOS) | [DEV-063.json](05-development/evidence/DEV-063.json) |
| SYS-08 AC1, AC2 | MET here. AC1 uses the DQ-25 rule approved in DEV-056's plan; `design/docs/DESIGN_DECISIONS.md:30` still lists DQ-25 as open | DEV-056.json |

**Not met: item 1 does not hold in full.**

### Item 2 · Scenario steps

A script (recorded in DEV-061.json) read each step's feature tags in [MVP_SCOPE.md](01-product/MVP_SCOPE.md) §4 and looked up each feature's MS value in [FEATURES.md](01-product/FEATURES.md) §2 to §7 (87 features). No step uses only MS-01 and MS-02 features: step 8 needs MS-05, step 11 needs MS-07, and step 12 checks step 11's output. So **no step is due at this exit.** The recorded scenario is DEV-162 (MG-2). "Each MVP platform and tier available" (ROADMAP §6): the MG-1 code has not run on Windows (earlier milestones did run there, for example DEV-059 and the DEV-160 e2e run), and the Intel tier (B-06) has not run.

### Item 3 · Screens

**NOT RUN.** The comparison with `design/screenshots/` at 1440×900 and 1280×720 is stage C. It covers the design audit (DEV-055), the Workflow bar (DEV-056), the toast (DEV-058), the Settings sections (DEV-063), the Layers drop outline and the Edit menu (DEV-161).

### Item 4 · Checks

See §3. The e2e suite is NOT RUN (stage C). The project has no linter by the owner's decision in M0 (DEV-063.json, G3); the type check and the import-rule script are its static checks.

### Item 5 · Documents

Updated by DEV-061: TASKS.md (rows DEV-055, DEV-061, DEV-161, and DEV-064 added), MUST_GAPS_PLAN (status and records lines), KNOWN_ISSUES (KI-30), INDEX and this report. The decision log needs no change for the exit. ROADMAP §6 and the CLAUDE.md current-stage line change only once the owner signs.

### Item 6 · Approval

Signed by the owner on 2026-12-18, with conditions A to C.

## 3. Checks run

Run on macOS (Darwin 27.0.0) in a worktree whose `app/` is unchanged from `db1f6c8`, on 2026-12-17. App commands run in `app/`, after `pnpm install --frozen-lockfile` (owner-approved). pnpm held back the install scripts of `pixi.js` and `skills`; they were not approved.

| Check | Command | Exit | Result |
|---|---|---|---|
| Type check | `tsc -p tsconfig.<shared, node, web, e2e>.json --noEmit`, and `tsconfig.json` (references) | 0 each | no output |
| Import rules | `node scripts/check-imports.mjs` | 0 | 171 files, 0 problems |
| Unit and dom tests, run 1 | `vitest run --project unit --project dom` | **1** | 2 files failed to load, 53 passed; 747 tests passed, 1 skipped. Error: "Electron failed to install correctly". The Electron package's `path.txt` and `dist/` carry the time 23:46:42, 6 s after the run started (23:46:36), although pnpm had already reported "Done" with exit 0. **Cause NOT VERIFIED.** Run 2 followed with no change in between |
| Unit and dom tests, run 2 | same | 0 | 55 files, 814 tests passed |
| Build | `electron-vite build` | 0 | three bundles built |
| e2e and design audit | `pnpm test:e2e` | — | NOT RUN (stage C) |
| Task record | `validate_task.py` | 0 | ok |
| Docs | `check_docs.py`, `check_ids.py`, `check_index.py` | 0 each | see [DEV-061.json](05-development/evidence/DEV-061.json) |
| Design baseline | `verify_package.py --no-write` | 0 | all checks passed |

Run 1's two files include `test/unit/service.test.ts`, which holds the known flaky test (DEV-056). Run 1 failed when the file loaded, before any test ran, so run 1 shows nothing about the flaky test.

## 4. Conditions carried forward

### A · Stage C, on the Windows PC (D5)

*Update (2026-12-18, after signature; the signed list below is unchanged):* D5 is now the owner's Mac. Items 1, 4, 5 and 6 run there, except DEV-063's junction, UNC and drive-root cases and the Media Foundation parity test. Items 2 and 3 and PROJ-02 AC3 are only partial on the Mac. Everything left waits for a Windows machine (B-05). The sorted list is in [MUST_GAPS_PLAN.md](05-development/tasks/MUST_GAPS_PLAN.md) Needs approval 8.

1. SYS-01 AC1–2: the design audit and the screenshot comparison (§2 item 3).
2. SYS-04 AC3: the NVDA or Narrator pass (DEV-058).
3. SYS-02 AC1: a real reload and relaunch, and the Windows mouse back button (DEV-056).
4. The e2e suite against the MG-1 code (DEV-055, DEV-056, DEV-161), and DEV-063's read-only folder test, junction cases and native dialogs with a start folder.
5. Screenshot comparisons owned by each task: the Workflow bar (DEV-056), the toast (DEV-058), Storage, Help and About (DEV-063), the Layers drop outline and the Edit menu (DEV-161).
6. DEV-161: TIME-03 AC1–2, AUDIO-01 AC1, AUDIO-02 AC2 (the Web Audio half), CHAR-03 AC2, PROJ-02 AC3, ANIM-07 AC1 (the renderer half) and SYS-06 AC3 (real metrics). Its handoff lists the method for each ([DEV-161.handoff.md](05-development/tasks/DEV-161.handoff.md)).

### B · Not built, or known to fail; stage C does not close them

1. **Header heights** of 47 and 40 px (MUST_GAPS_PLAN Needs approval 9) and **REQ-12 AC5** (one AppHeader): filed as **DEV-064** (owner, 2026-12-17). Its schedule, MG-2 or before M9 stage 2, is the owner's to set.
2. **SYS-02 AC3**, Alt+←/→: waits for MUST_GAPS_PLAN Needs approval 4.
3. **SYS-03 AC1, AC2, AC5:** partial, accepted in M8; DEV-034.
4. **SYS-02 AC2:** moved to MG-2 (DEV-111).
5. **TIME-03 AC3 and ANIM-07 AC2:** per-tier targets, left to DEV-031 (out of DEV-161).

### C · Owner questions left open in the tasks

| Task | Question |
|---|---|
| DEV-055, DEV-058 | The toast surface: the prototype's light, inverted card uses colours that are not tokens |
| DEV-055 | Raw text inputs and raw selects are not height-checked; the Preview aside is 300 px against 320–380 px |
| DEV-056 | A flaky test, `test/unit/service.test.ts` "delete waits for the Undo window…", cause not known. Differences from SCR-15: no bar on Home, no warning state, the done dot's background |
| DEV-058 | The error icon, the toast shadow, and the 5 s toast being last in keyboard order. **Home's project delete Undo can fail:** filed as KI-30 (owner, 2026-12-17) |
| DEV-063 | Carried as conditions (owner, 2026-12-17): the `lucide-react` licence link; security F5 (UNC paths) and F6 (a drive root named by its path); "Reset section" and "Move models to another drive" absent from Storage |
| DEV-161 | How to measure AUDIO-01 AC1 (handoff Q1); the Windows setup installs (Q2); the flaky test (Q3, the same as DEV-056's); PROJ-03 AC1's interface part left to DEV-162 |
| Plan | Whether the Windows PC also counts as B-05; the scenario's Windows skip (Needs approval 8); D7 (MET*); DQ-25 and DQ-07 still listed open in DESIGN_DECISIONS |

## 5. Decision needed

**Sign the MS-02 exit with conditions A to C**, as MUST_GAPS_PLAN's Exit allows (`05-development/tasks/MUST_GAPS_PLAN.md:119`), or hold it until stage C or DEV-064 is done. After a signature: ROADMAP §6 and the CLAUDE.md current-stage line are updated, and MG-2 is planned when the owner starts it.

---

## Change history

| Date | Change |
|---|---|
| 2026-12-17 | Written for DEV-061: ROADMAP §3 checked for MS-02, checks run, conditions A to C; for the owner's approval |
| 2026-12-17 | qa-engineer review (PASS WITH FIXES): sources for TIME-05 AC1 and SYS-03, limits on SYS-02 AC1 and SYS-04 AC4, Windows wording, stage C list, DEV-031 items |
| 2026-12-17 | Run 1's cause marked NOT VERIFIED; the held-back package named; status brought up to date |
| 2026-12-18 | Signed by the owner: MS-02 exits with conditions A to C |
| 2026-12-18 | §4 A: dated note that D5 is now the owner's Mac |
