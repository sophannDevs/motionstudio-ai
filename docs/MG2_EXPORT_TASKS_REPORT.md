# MG-2 report · Export, tasks and the scenario (MS-01 exit)

The exit of MG-2, the second Must gaps milestone, checked against the ROADMAP §3 exit criteria for MS-01 (DEV-051).

- **Status:** DRAFT for the owner's decision. **Proposed result: MS-01 exits with conditions A to C (§4).** It cannot exit clean: the only machine is the owner's Mac, which is neither performance tier, and stage C (the design audit and screenshot comparison) has not run.
- **Responsible role:** Lead orchestrator · **Approver:** project owner · **Date:** 2026-12-19
- **Readers:** the owner, who decides the exit; whoever plans M9 stage 2 and Phase 10.
- **Related:** [MG2_PLAN.md](05-development/tasks/MG2_PLAN.md) (approved 2026-12-18) · [ROADMAP.md](05-development/ROADMAP.md) §3 · [DEV-051.md](05-development/tasks/DEV-051.md) · [DEV-051.json](05-development/evidence/DEV-051.json) · [DEV-111.json](05-development/evidence/DEV-111.json) · [DEV-162.json](05-development/evidence/DEV-162.json) · [MG1_SHELL_NOTIFICATIONS_REPORT.md](MG1_SHELL_NOTIFICATIONS_REPORT.md) (the MS-02 exit, same layout)

## 1. Summary

- **Built in MG-2:** DEV-064 (header heights, one AppHeader), DEV-111 (Export Manager, Task center, estimates, memory admission, the Custom range in Export) and DEV-162 (the recorded scenario run on the owner's Mac). All three are Done in [TASKS.md](05-development/TASKS.md).
- **MS-01 check (ROADMAP §3):** met on the Mac, within limits (§2, "The MS-01 check"). The scenario exported an MP4 of imported images, its task matched in the editor popover and the Export Manager, and no non-local request was observed in the app or by `nettop`.
- **Not run:** stage C's design audit and screenshot comparison; any Windows run (B-05); either performance tier (B-06); the native reading of the Khmer and Korean text.
- **Checks run here** (macOS, §3): the build, the four type checks, the import rule, unit and dom tests, the full e2e suite (108 passed, 1 skipped) and the document checks exit 0. The design baseline check failed once and passed on the rerun (§3).

## 2. ROADMAP §3 for MS-01

MS-01 holds PROJ-01, PROJ-03, ASSET-01, ANIM-07, TIME-03, EXPORT-01, MODEL-04 and TASK-01 (`05-development/ROADMAP.md:29`). "MET*" means no per-criterion record exists; the owner accepted those as provisionally met on 2026-12-19 (decision D7) and Phase 10 records each one. The starting ratings are the readiness report's Appendix A.

### Item 1 · Features

| Feature · criterion | Starting rating | Rating now | Evidence |
|---|---|---|---|
| PROJ-01 AC1, AC4 | MET* | **MET** on the Mac | DEV-162 step 1: schema-valid project, saved state ([DEV-162.json](05-development/evidence/DEV-162.json) `met_star_recheck`) |
| PROJ-01 AC2, AC3 | MET* | MET* (not covered by the scenario) | `met_star_recheck`; D7 |
| PROJ-03 AC1 | PARTIAL | PARTIAL: step 10 restores the scene, layers, keys, clips and audio; the interface part is not shown | `met_star_recheck`, step 10 |
| PROJ-03 AC2, AC3 | MET* | MET* (not covered beyond Saved) | `met_star_recheck`; D7 |
| ASSET-01 AC1–4 | MET* | **MET** on the Mac | DEV-162 step 2: 23 files imported, copies under `assets/`, the unsupported file refused by name |
| ANIM-07 AC1 | PARTIAL | PARTIAL, unchanged. The run records text overlap 0.924 (Khmer) and 0.839 (Korean), against 0.904 and 0.816 earlier; no pass mark is named in the record | DEV-162.json step 12; readiness report Appendix A |
| ANIM-07 AC2 | NOT VERIFIED (tiers) | NOT VERIFIED (DEV-031, B-06) | readiness report Appendix A |
| TIME-03 AC1–2 | PARTIAL | PARTIAL: scrub p50 13.0 ms, p95 15.4 ms on the Mac, recorded with no pass mark | DEV-162.json step 5 |
| TIME-03 AC3 | NOT VERIFIED (tiers) | NOT VERIFIED (DEV-031, B-06) | readiness report Appendix A |
| EXPORT-01 AC1 | MET | **MET** on the Mac: 1920×1080, 30/1, H.264 with AAC, 10.000 s | DEV-162.json step 12 |
| EXPORT-01 AC2 | PARTIAL (no software encoder, DEC-044 item 3) | PARTIAL, unchanged (DEV-033) | readiness report Appendix A |
| MODEL-04 AC1 | PARTIAL (scenario unrecorded) | **MET here, within limits:** no non-local request in 428 in-app events and none in 67 `nettop` samples. This is "none observed" at one-second sampling, not proof of no network use | DEV-162.json `network` and its `limits` |
| MODEL-04 AC2 | MET* | MET* (not covered by the scenario) | `met_star_recheck`; D7 |
| TASK-01 AC1–2 | MET | **MET** (export jobs; model and AI jobs are gated) | DEV-162 step 11; [DEV-111.json](05-development/evidence/DEV-111.json) |

**Item 1 does not hold in full.** Open: ANIM-07 AC1 and AC2, TIME-03 AC1 to AC3, EXPORT-01 AC2, PROJ-03 AC1, and the MET* ratings above.

### Item 2 · Scenario steps

MS-01 is the first milestone, so no step uses only its features: each also uses a later one (for example PROJ-02 and PROJ-04 are MS-03, TIME-04 is MS-05, EXPORT-02 to EXPORT-04 are MS-07; `05-development/ROADMAP.md:29-35`). The plan's reading (question 4 (a)) rates the MS-01 parts of the steps. The run is the DEV-162 run on the Mac, 13 of 13 tests, results kept outside the repository.

| Step | MS-01 part | Result on the Mac |
|---|---|---|
| 1 | PROJ-01 | create 178 ms; 1920×1080, 30 fps, 48 kHz, saved; listed after relaunch |
| 2 | ASSET-01 | 23 files imported, copied under `assets/`, the unsupported file refused by name |
| 10 | PROJ-03 | save, quit, reopen; recovery offered after a kill (4897 ms) |
| 11 | TASK-01, EXPORT-01 | the popover and the Export Manager show the same export (22 % and 22 %); cancel at 52 % leaves no file; restart completes in 2824 ms with the toast "Export finished" |
| 12 | EXPORT-01, MODEL-04 | MP4 1920×1080, 30/1, 10.000 s, AAC; network none observed |

**Not shown:** both tiers (ROADMAP §3 item 2 asks for them; B-05 and B-06). The scene is 10 s and the range 00:03:00 to 00:09:00 by the owner's decision of 2026-12-15, so the step text's 15 s and 00:12:00 stay NOT VERIFIED. The native reading of the Khmer and Korean text is not done (the Mac run records the ink size and overlap only).

### Item 3 · Screens

**NOT RUN.** The comparison with `design/screenshots/` at 1440×900 and 1280×720 is stage C. DEV-111 records "Not run: screenshots of the fields" and names F5 to F9 as known differences for stage C; F6 (no Export / Export Manager tabs and no active or failed badges) and F8 (no detail line or thumbnail on queued and running rows) were recorded, not fixed (owner, 2026-12-18). DEV-064 records its pixel comparison as open.

### Item 4 · Checks

See §3. The project has no linter by the owner's M0 decision; the type checks and the import-rule script are its static checks.

### Item 5 · Documents

Updated for the exit: this report, [INDEX.md](INDEX.md), [TASKS.md](05-development/TASKS.md) (DEV-051 row), the DEV-051 record and evidence. The decision log needs no change (DEC-051 was added by DEV-111). ROADMAP §6 and the CLAUDE.md current-stage line change only once the owner decides.

### Item 6 · Approval

**Pending the owner** (§5).

## 3. Checks run

Run on `main` at `6597c94`, macOS, 2026-12-19, from `app/` with the underlying commands (decision D9). Output lines are the tools' own.

| Check | Command | Exit | Result |
|---|---|---|---|
| Build | `electron-vite build` | 0 | main, preload and renderer built |
| Type checks | `tsc -p tsconfig.{shared,node,web,e2e}.json --noEmit` | 0 each | no errors |
| Import rule | `node scripts/check-imports.mjs` | 0 | 186 files checked, 0 problems |
| Unit and dom | `vitest run --project unit --project dom` | 0 | 65 files, 890 tests passed |
| e2e, full | `vitest run --project e2e` | 0 | 18 files passed, 1 skipped (19); 108 tests passed, 1 skipped (109); 216 s, on the build above. Which test skipped was not identified here (the e2e files skip when FFmpeg or ffprobe is missing, and on Windows for the scenario). Electron processes from another working folder, 1 day 10 hours old, were still alive and idle (no test runner was running); they were left alone |
| Docs | `check_docs.py`, `check_ids.py`, `check_index.py` | 0 each | 176 files, 1924 links, 0 problems; no duplicate IDs in 6 registries; 96 documents listed |
| Design baseline | `verify_package.py --no-write` | run 1: **1**, run 2: 0 | Run 1: check 2 (the logic pass) failed, "8 artboards · 241 handlers fired · 0 runtime errors". Run 2, immediately after: 16 artboards, 761 handlers, 0 errors, all 13 checks passed. The cause of run 1 is **NOT VERIFIED**; it ran before the e2e suite, with the idle leftover Electron processes above on the machine. The prototype also matches the baseline tag (`git diff --quiet design-v2-baseline -- design/prototype`, exit 0) |

The kept results of the DEV-162 run (screenshots, the MP4 and its `ffprobe`, the `nettop` samples, the log) are outside the repository by plan; the evidence file quotes values only.

## 4. Conditions carried forward

### A · Stage C, on the owner's Mac (D5)

1. SYS-01 AC1–2: the design audit and the screenshot comparison (MG-1 §4 A1; DEV-055).
2. The screenshot comparisons each task owns: the Export Manager and Task center including F5 to F9 (DEV-111), the Workflow bar, the toast, Storage, Help and About, the Layers drop outline and the Edit menu, and the headers (DEV-064).
3. SYS-04 AC3: the NVDA or Narrator pass, and SYS-02 AC1's real reload (MG-1 §4 A2 and A3). No evidence in DEV-111 or DEV-162 shows them run.
4. The DEV-161 criteria not covered by the scenario: TIME-03 AC1–2, AUDIO-01 AC1, AUDIO-02 AC2, CHAR-03 AC2, PROJ-02 AC3, ANIM-07 AC1 and SYS-06 AC3 (DEV-162 `met_star_recheck` names ASSET-03, TIME-05 AC1, PROJ-01 AC2–3, PROJ-02 AC2–3, PROJ-05 AC2–3 and MODEL-04 AC2 as not covered).

*Closed or narrowed by MG-2:* the e2e suite against the MG-1 and MG-2 code ran on the Mac (DEV-162.json: 108 of 108 on 2026-12-18); the header heights and REQ-12 AC5 are DEV-064, Done; SYS-02 AC2 (typed fix links) is MET here in DEV-111.

### B · Needs a machine or a decision, not stage C

1. **B-05:** a minimum-tier Windows machine. The Windows halves of every check stay open.
2. **B-06:** the Intel tier. ANIM-07 AC2 and TIME-03 AC3 (and the per-tier targets, DEV-031) cannot be shown without it.
3. **The native reading** of the Khmer and Korean text in the exported frame (plan question 3 (a)): the owner reads it; not done.
4. **Step 9 and the length:** the 15 s scene and the 00:12:00 range end (the 2026-12-15 decision).

### C · Not built, or known limits; MS-01 does not depend on them

1. EXPORT-01 AC2: no software encoder (DEV-033, DEC-044 item 3).
2. Estimates: the size is a ceiling and time is unproven beyond one export; the plan's ±20 % check is not met (DEC-051; EXPORT-02 AC3 and REQ-11 AC4 PARTIAL, [DEV-111.json](05-development/evidence/DEV-111.json)).
3. Deviations recorded in DEV-111 and not fixed (owner, 2026-12-18): S2 (partial-file deletion checks the name only), F6 and F8 (above).
4. The network claim is "none observed": one-second sampling, DNS not attributed, and Chromium's own stack and FFmpeg's sockets are covered only by `nettop` (DEV-162.json `network.limits`).
5. SR-49 (KI-25) is to be built as DEV-065 (owner, D4, 2026-12-19) and is a release condition; it is not part of MS-01.
6. The MET* criteria above are accepted provisionally (D7); Phase 10 records each one.

## 5. Decision needed

**MS-07 status, without an exit claim** (plan question 9 (a)): DEV-111 rated EXPORT-02 AC1 MET here, EXPORT-02 AC3 and REQ-11 AC4 PARTIAL, REQ-02 AC1–4 (the Custom range) MET here, EXPORT-04 AC2 and TASK-03 AC1 MET here, TASK-02 AC1 MET and AC2 MET with a fake free-memory figure (Windows NOT VERIFIED), and TASK-03 AC2 MET here. MS-07's membership was not re-derived for this report, and MS-07 has no exit here.

**Sign the MS-01 exit with conditions A to C**, as MUST_GAPS_PLAN's Exit allows (`05-development/tasks/MG2_PLAN.md:87`), or hold it until stage C and a tier machine exist. After a signature: ROADMAP §6 and the CLAUDE.md current-stage line are updated, and the next step is M9 stage 2 as the owner approves.

The qa-engineer review that the plan lists (step 9) has not run; it runs before the owner signs, if the owner asks for it.

---

## Change history

| Date | Change |
|---|---|
| 2026-12-19 | Written for DEV-051: ROADMAP §3 checked for MS-01, checks run, conditions A to C; the full e2e run recorded (108 passed, 1 skipped); for the owner's decision |
| 2026-12-19 | §3: the full e2e result added; the earlier "another run is using the Mac" note was wrong (the processes were idle leftovers) and is replaced |
