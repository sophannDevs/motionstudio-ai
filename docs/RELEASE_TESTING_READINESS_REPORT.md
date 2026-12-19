# Release testing readiness report

The Phase 10 readiness check (DEV-170): is Phase 9 ready for release testing? Written for the project owner, who decides whether Phase 10 testing starts and what goes back to Phase 9.

- **Status:** Approved by the owner, 2026-12-16 ("approve DEV-170"); the decisions in §8 stay open · **Classification: NOT READY** · **Date:** 2026-12-16
- **Task:** [DEV-170](05-development/tasks/DEV-170.md), with its [plan](05-development/tasks/DEV-170.plan.md) (approved by the owner on 2026-12-16)
- **Source checked:** commit `c5e9624` (`origin/main`, the M9 stage-1 merge), on the Windows 11 development PC
- **Scope:** Prompt 10 §5 only ("Verify Phase 9 readiness"). Not the release testing plan (§6), the full application audit (§7) or the traceability audit (§8).
- **Related:** [M9_PLAN.md](05-development/tasks/M9_PLAN.md) · [RELEASE_PROCESS.md](07-operations/RELEASE_PROCESS.md) · [MVP_SCOPE.md](01-product/MVP_SCOPE.md) · [ACCEPTANCE_CRITERIA.md](06-quality/ACCEPTANCE_CRITERIA.md)

**Note (2026-12-16, after #18).** The release-checklist dry run, [DEV-151](05-development/tasks/DEV-151.md), merged after this check. It ran against the same commit, `c5e9624`, and overtakes these statements, which are left as they were checked:
- §4.8, SR-38, and §14 item 3: `pnpm audit`, chosen by the owner, found 0 advisories in the 25 production packages (DEV-151.md:111).
- §4.8, SR-10, and §14 item 6: Electron 45.7.0 is a supported major (DEV-151.md:114).
- §4.8, §14 item 2: the fuses were read back from the `c5e9624` build itself, PASS for the unsigned build (DEV-151.md:110).
- §4.10, LIC-02: the third-party notices are now generated, by `pnpm notices`. They are not yet reviewed, shown in the app or installed. Electron's own notice files exist ([LICENSES.md](06-quality/LICENSES.md) §11).
- §4.13 and §6:
  - DEV-151 is no longer an open approval: it is in progress.
  - The dependency-audit tool is chosen.
  - SR-38 is met for this build.

**The classification does not change.** None of these touches the Must features, the scenario run or the desktop runs. DEV-151 itself rates acceptance FAIL (DEV-151.md:86).

**Note (2026-12-16, after #21).** DEV-151 was completed after the note above was written.
- **Status:** the owner approved it on 2026-12-16, so it is Done, not in progress (DEV-151.md:5, :15).
- **Moved rows:** its review fixes moved the rows cited above. By row ID, they are now:
  - S3, the dependency audit: DEV-151.md:116 (was :111);
  - S6, the Electron version: DEV-151.md:119 (was :114);
  - S2, the fuses: DEV-151.md:115 (was :110);
  - R3, acceptance FAIL: DEV-151.md:91 (was :86).
- **Notices:** the review also added Tailwind CSS to the generated notices, so 24 packages ship ([LICENSES.md](06-quality/LICENSES.md) §11).
- **The classification still does not change.**

## 1. Result

**NOT READY.** Critical implementation requirements are incomplete. As Prompt 10 §5 directs, the affected work returns to Phase 9 (§5).

Three findings decide it:
1. **Must features are unbuilt or fail their criteria.**
   - 12 of the 45 Must features meet all their criteria. If criteria with no per-criterion record count as not verified, the number is 8.
   - Of the 122 Must criteria, 15 are not built, 36 are partial and 9 are not verified.
   - SYS-02 (routing, deep links, leave guard) and SYS-08 (workflow bar) are not built at all (§4.2, Appendix A).
2. **The MVP scenario (TC-001) has no recorded run on any platform.** DEV-160 was closed with G4 waived and no criterion status changed ([DEV-160.md:66-70](05-development/tasks/DEV-160.md)). The test skips itself on Windows (`app/e2e/scenario.e2e.test.ts:24-27`).
3. **No desktop or packaged run exists for the current code.** The last desktop run (Windows, `6eb77d8`) is older than the startup guard (`932aba0`) and the recent-projects fix (`695757c`). The packaged smoke test of the current build, TC-004 and the desktop tests are BLOCKED until a machine or virtual machine is named ([M9_PLAN.md:117-120](05-development/tasks/M9_PLAN.md)).

**What passed today:**
- the four type checks and the import rules;
- 640 unit and component tests: 635 passed, 5 skipped on Windows by design;
- the production build;
- the docs, design-baseline, ID and index checks (§3).

**Nothing is hidden.** No criterion was lowered. Only waivers the owner recorded count, and no Must criterion is waived.

**What would change the result:**
- **READY WITH CONDITIONS:** every Must feature is built (§5), and what remains is a list of conditions, each with an owner and a route (§6).
- **READY FOR RELEASE TESTING:** every Must criterion is met with evidence or waived by the owner, the scenario is recorded and a desktop run on the current code exists.

## 2. How the check was done

- **Sources:**
  - the milestone reports M0 to M8, [M9_PLAN.md](05-development/tasks/M9_PLAN.md) and the task records;
  - [TASKS.md](05-development/TASKS.md), [MVP_SCOPE.md](01-product/MVP_SCOPE.md) §2 and [FEATURES.md](01-product/FEATURES.md);
  - [ACCEPTANCE_CRITERIA.md](06-quality/ACCEPTANCE_CRITERIA.md), [TEST_PLAN.md](06-quality/TEST_PLAN.md), [SECURITY.md](06-quality/SECURITY.md), [PERFORMANCE.md](06-quality/PERFORMANCE.md) and [LICENSES.md](06-quality/LICENSES.md);
  - [KNOWN_ISSUES.md](08-decisions/KNOWN_ISSUES.md), the [decision log](08-decisions/DECISION_LOG.md) and `design/docs/DESIGN_DECISIONS.md`;
  - the code in `app/`.
- **Agents.** Three read-only agents worked from the files:
  - product-manager: the Must criteria (§4.2, Appendices A and B);
  - qa-engineer: the test inventory (§4.3);
  - security-reviewer: the security findings (§4.8).

  Before use, their citations were spot-checked against the files: `DEV-160.json:73`, `DEV-160.md:66-70`, `ExportDialog.tsx:111-125`, `router.tsx:1`, `screens.ts:27-31`, `toastStore.ts:1-3`, `tools.ts:16-19,73-76` and `service.ts:272-279`. All matched. The other citations are as the agents reported them.
- **Commands** (§3). pnpm is not installed on this PC, so the commands behind `pnpm check` and `pnpm build` (`app/package.json`, scripts) ran directly through `app/node_modules`: TypeScript 6.0.3, Vitest 5.1.2 and electron-vite 6.0.0. Earlier Windows runs record pnpm 12.23.0 (M6 report:105; M8 report:110), but it is not on this PC's PATH today, and the records do not say whether those runs used this PC. Installing pnpm needs the owner's approval (decision D9).
- **Not run:**
  - The desktop tests, `pnpm dev`, `pnpm preview`, packaging, the packaged smoke test and TC-004. They open the app window, which the owner does not want on this PC (2026-12-16).
  - The dependency audit: SR-38 has no chosen tool (owner, 2026-12-16).
  - Listing open pull requests: `gh` is not installed.
- **Counts:**
  - The totals in §4.2 are summed by a script from the count columns of Appendix A, for example:

    `python -c "import re;t=open('docs/RELEASE_TESTING_READINESS_REPORT.md',encoding='utf-8').read().split('\n## Appendix A')[1].split('\n## Appendix B')[0];r=[l.split('|')[2:8] for l in t.splitlines() if re.match(r'\| [A-Z]+-\d',l)];print(len(r),[sum(int(x) for x in c) for c in zip(*r)])"`

    Appendix B is counted the same way, over its eight count columns.
  - The per-criterion statuses are the product-manager agent's reading of the cited records. They are not new test results.

## 3. Checks run today (Windows 11, `c5e9624`)

| Check | Command (from `app/` unless noted) | Result |
|---|---|---|
| Type check, 4 projects | `tsc -p tsconfig.shared.json`, `tsconfig.node.json`, `tsconfig.web.json`, `tsconfig.e2e.json` (each `--noEmit`) | Exit 0; 0 errors in each |
| Import rules (ARCHITECTURE §15) | `node scripts/check-imports.mjs` | 153 files checked, 0 problems |
| Unit and component tests | `vitest run --project unit --project dom` | 42 files; 635 passed, 5 skipped (640); 43.9 s; exit 0 |
| Production build | `electron-vite build` | Exit 0; writes the git-ignored `out/` |
| Docs (repository root) | `python tools/docs/check_docs.py` | 157 files, 1786 relative links, 0 problems (final run, with every DEV-170 change in place) |
| Design baseline (root) | `python design/tools/verify/verify_package.py --no-write` | 13 checks pass, 0 fail; exit 0 |
| IDs (root) | `python scripts/harness/check_ids.py` | No duplicate IDs in 6 registries |
| Index (root) | `python scripts/harness/check_index.py` | Every listed document exists; none unlisted |

**The 5 skips:**
- 4 skip on Windows by design: `test/unit/service.test.ts:86`, `:118` and `:528`, and `test/unit/storage.test.ts:95` (read-only folders and symlinks).
- `test/unit/protocol.test.ts:41` skips when file links cannot be made.

**Other notes on the run:**
- The FFmpeg tests ran with the development FFmpeg. The encoding test used `h264_mf`.
- One test returns early on Windows with no assertion and counts as passed: `test/unit/audioImport.test.ts:87` (KI-27).

## 4. Findings by Prompt 10 §5 item

### 4.1 Approved MVP milestones

| Milestone | State | Source |
|---|---|---|
| M0 Production foundation | Approved with conditions, 2026-12-12 | [M0 report](M0_PRODUCTION_FOUNDATION_REPORT.md) |
| M1 Projects and assets | Approved, 2026-12-13 | [M1 report](M1_PROJECTS_ASSETS_REPORT.md) §10 |
| M2 Scene editor | Approved, 2026-12-13; PARTIAL criteria moved to later milestones | [M2 report](M2_SCENE_EDITOR_REPORT.md) §10 |
| M3 Timeline and animation | Approved, 2026-12-13; PARTIAL and NOT COVERED criteria moved | [M3 report](M3_TIMELINE_ANIMATION_REPORT.md) §10 |
| M4 Audio and export | Approved, 2026-12-13; PARTIAL and NOT VERIFIED criteria moved | [M4 report](M4_AUDIO_EXPORT_REPORT.md) §10 |
| M5 Local AI infrastructure | Not built: no gated feature passed. Deferred with approval | ROADMAP §6 |
| M6 Characters | Approved, 2026-12-14; CHAR-03 AC2 and CHAR-04 AC1 moved | [M6 report](M6_CHARACTERS_REPORT.md) §10 |
| M7 AI Director | Not built: Deferred (MVP_SCOPE decision 7). Deferred with approval | ROADMAP §6 |
| M8 MVP integration | Approved, 2026-12-16 ("keep the rest open"). DEV-160 closed without a recorded run. §12 decisions 2 and 5 to 8 are open | [M8 report](M8_MVP_INTEGRATION_REPORT.md) §12 |
| M9 Release readiness | In progress. Stage 1 was approved 2026-12-16 and steps 1 to 3 are done; the smoke test, TC-004 and the desktop tests are BLOCKED; stage 2 is not planned | [M9_PLAN.md:115-125](05-development/tasks/M9_PLAN.md) |

**Task status.** TASKS.md has 65 rows before DEV-170. Counted by the first word of the status column:

| Status | Rows |
|---|---|
| Done (many only for a milestone part or subset) | 27 |
| Not started | 13 |
| In progress | 7 |
| Blocked | 8 |
| Partial results (the Phase 7 experiments and the DEV-070 subset) | 10 |

**Phase 9 tasks still open:**
- DEV-051 and DEV-061, the MS-01 and MS-02 exits: Not started.
- DEV-055: In progress.
- DEV-056 and DEV-058: Not started.
- DEV-070: only the M1 subset is done.
- DEV-150: In progress.

**"Done" rows with open criteria.** DEV-057, DEV-080, DEV-090, DEV-100 and DEV-110 read Done, but criteria in their "done when" are still PARTIAL (TASKS.md:87, 102, 105, 107, 108).

ROADMAP §1 ends Phase 9 only when every Must feature meets its criteria ([M9_PLAN.md:52](05-development/tasks/M9_PLAN.md)).

### 4.2 Required features

**Must criteria** (45 features; criteria from FEATURES.md, counted from Appendix A):

| Status | Criteria |
|---|---|
| MET (a record names the criterion as passed) | 40 |
| MET* (no per-criterion record; the task closed and a test named for it passes) | 21 |
| PARTIAL | 36 |
| NOT BUILT | 15 |
| NOT VERIFIED (built, with no passing evidence) | 9 |
| DEFERRED (TIME-05 AC3) | 1 |
| WAIVED | 0 |
| **Total** | **122** |

**Features:**
- **Fully met:** 12. That counts MET* as met; on the strict reading, 8.
- **Unbuilt criteria:** 12 features have at least one.
- **Not built at all:** SYS-02 and SYS-08.

**REQ-01 to REQ-12** (52 criteria, Appendix B):

| Status | Criteria |
|---|---|
| MET | 9 |
| MET* | 1 |
| PARTIAL | 15 |
| NOT BUILT | 7 |
| NOT VERIFIED | 6 |
| BLOCKED | 2 |
| GATED | 7 |
| OUTSIDE the MVP | 5 |

The 5 OUTSIDE agree with ACCEPTANCE_CRITERIA.md:83.

**Corrections to M9_PLAN conflict 1** ([M9_PLAN.md:52-55](05-development/tasks/M9_PLAN.md)):
- **Partly built, not "unbuilt":** SYS-01 (M0 built the shell), SYS-04 (a minimal toast queue), EXPORT-02, TASK-02 and TASK-03.
- **Confirmed not built:** SYS-02, SYS-08 and SYS-05 AC2.
- **Missing from that list:** 32 criteria. That is the 60 criteria Appendix A rates PARTIAL, NOT BUILT or NOT VERIFIED, less the 28 the list names (computed from Appendix A): SYS-11 AC1–3, TIME-02 AC2, TIME-03 AC1–3, TIME-04 AC1–3, EXPORT-03 AC1–3, EXPORT-04 AC2, AUDIO-01 AC2, AUDIO-02 AC2, ANIM-01 AC2, ANIM-03 AC1, ANIM-04 AC1–2, ANIM-07 AC1–2, CAM-01 AC2, CAM-02 AC1–2, CHAR-03 AC2, ASSET-03 AC3, PROJ-02 AC3, PROJ-03 AC1, MODEL-04 AC1, TIME-05 AC2 and SYS-06 AC3.

**The export range.**
- The Export dialog offers the whole project, one scene or the in/out range (`app/src/renderer/features/export/ExportDialog.tsx:111-125`).
- REQ-02 AC1 and AC2 ask for a custom range, edited in Export, with a size estimate.
- M4 recorded "PASS for the MVP ranges" (M4 report:36). This check does not lower the criterion: TIME-04 and EXPORT-03 AC1 are rated PARTIAL and AC2 NOT BUILT. Decision D2 settles which reading holds.

**Records that disagree:**
- **The DEV-160 proposals.** The M8 report lists criteria "closed" by them (M8 report:72-76), but nothing changes on closing (M8 report:52; DEV-160.md:69, 96). This check uses the second reading.
- **ANIM-07.** The M2 report numbers AC1 and AC2 the other way round from FEATURES.md:198.
- **ANIM-04.** DEV-082 records it as met on a reading "for the owner to confirm" (DEV-082:94). This check rates it PARTIAL until the owner confirms, as it does for the export range (decision D2).
- **CAM-01 AC2.** M3 lists a camera-delete test (M3 report:86) but also says there is no interface test (M3 report:112).

**Should and Deferred features** (MVP_SCOPE §5.1):
- **Built:** CHAR-06 (PASS) and CHAR-04 (PARTIAL).
- **Capacity, not built:** STORY-01, AUDIO-03, SYS-07 and SYS-09.
- **Gated, absent:** 12 features (CHAR-05, VOICE-01 to VOICE-06, LIP-01, LIP-02, MODEL-01 to MODEL-03). They are classified as gated, not missing.
- **Deferred:** AI-01 and AI-02.

### 4.3 Existing automated tests

The qa-engineer agent's inventory. Counts are `it`/`test` lines; `it.each` adds cases at run time.

| Project | Files | Test lines | Last runs |
|---|---|---|---|
| unit | 27 | 339 | Today, Windows: 635 passed, 5 skipped, unit and dom together (§3) |
| dom | 15 | 177 | Same run |
| e2e | 16 (15 that start the app, plus a pack loader) | 92 | Windows 11, 2026-12-16: 80 passed at `6eb77d8` ([DEV-160.json:73](05-development/evidence/DEV-160.json)); the scenario's 13 tests skipped at `8ec4665` (`:78`). macOS, 2026-12-15: 14 files, 76 passed ([DEV-057.json:128](05-development/evidence/DEV-057.json)) |
| Packaged smoke test | `app/scripts/smoke-packaged.mjs` | 17 check IDs | An earlier build passed 10 of 10, recorded only in prose (DEPLOYMENT.md:127). 7 checks never ran. The current build is BLOCKED |

- **Recorded history.** The full test count grew milestone by milestone: 20 e2e tests in M0, 76 by 2026-12-15 on macOS. The M6 Windows check failed 13 e2e and 2 unit tests (M6 report:110-111). The M8 fixes brought Windows to 80 of 80, with the window hidden by a hook outside the repository (M8 report:110).
- **Unexplained failures.**
  - On macOS, DEV-057's first full run failed 5 tests, which passed on the next two runs ([DEV-057.json:83,88](05-development/evidence/DEV-057.json)).
  - On Windows, unit tests timed out under load (M8 report §11).
  - Neither cause was found.
- **TEST_PLAN gaps:**
  - TC-001: no scenario run.
  - TC-002, TC-003 and TC-010 (screen readers, native reader, keyboard only): no records.
  - TC-004 (install): BLOCKED.
  - TC-005 (network capture): no tool and no capture (TEST_PLAN.md:93).
  - TC-006 (faults): read-only tests skip on Windows; disk-full is tested for settings only; there is no locked-file test.
  - TC-009 (migration): no test.
  - No pixel comparison with `design/screenshots/` exists: `design.e2e` checks only the Home geometry.
  - There is no golden-frame test and no benchmark script.
- **Mocked paths.** All are labelled in the code; none is presented as real.
  - Native dialogs are stubbed in e2e.
  - The dom tests use a fake API and a fake stage.
  - The `electron` module is mocked in unit tests. An earlier build of the startup guard ran packaged (SECURITY.md:282); the current guard, after the later review fixes, has not.
  - The scenario's dialogue is generated tones.
  - The crash test saves through the API, not through autosave.
  - FFmpeg is the development build.

### 4.4 Known defects

- **[KNOWN_ISSUES.md](08-decisions/KNOWN_ISSUES.md) is out of date.**
  - Its header still says no application code exists (KNOWN_ISSUES.md:3).
  - Its open rows, KI-01 to KI-24, date from Phase 5 to Phase 8, and several are overtaken without being closed (for example KI-01, KI-05, KI-20, KI-24).
  - No defect register exists for the app code; defects live in the milestone reports (decision D8).
- **Open in the milestone reports:**
  - The Layers panel has no drag reorder (TIME-01 AC1).
  - Local Alt+arrow keys ignore a rebinding.
  - The Mac key text reads "Ctrl" until DEV-034.
  - The scenario's 60 s default timeout is shorter than its waits of up to 180 s.

  Sources: M8 report §10, §11.
- **Found by this check,** added as KI-25 to KI-28:
  - KI-25: SR-49 is not enforced. Linked paths read from a project file are trusted without a grant (`app/src/main/project/service.ts:276`, against SECURITY.md:334).
  - KI-26: `taskkill` is started by its bare name (`app/src/main/supervisor/tools.ts:75`), although the file says nothing comes from PATH (`:18`).
  - KI-27: a test passes on Windows without asserting anything (`app/test/unit/audioImport.test.ts:87`).
  - KI-28: statuses written before Phase 9 are stale:
    - KNOWN_ISSUES.md:3;
    - SECURITY.md:5 and the §17 "Status now" column;
    - DEVELOPMENT_ENVIRONMENT.md §10 ("Windows is not tested");
    - M8 report:122-123, which says DEV-160.json does not exist and cites `service.test.ts:473`, now `:528`.

### 4.5 Unfinished functionality

- **Screens the app marks as not built:**
  - planned: Export Manager (SCR-11), AI Model Manager (SCR-12) and Templates (SCR-03);
  - deferred: AI Studio (SCR-05) and Voice Library (SCR-07).

  Source: `app/src/renderer/shell/screens.ts:24-30`. They open a labelled placeholder that "never pretends to work" (`app/src/renderer/features/unavailable/NotAvailableScreen.tsx:1,14`).
- **Reduced screens, recorded as design decisions:**
  - the editor (DD-15), the timeline (DD-16), Preview and Export (DD-18), Character Studio (DD-20);
  - Settings, which shows only Shortcuts (DD-22);
  - Home and Library (M1 report §10, decision 3).
- **Code markers.** `app/src` outside tests has no TODO, FIXME, HACK or "not implemented" marker. The 3 matches for "mock" are comments: a test note, and the design's mock-data path cited as the source of defaults.
- **Open Phase 9 tasks:** see §4.1.

### 4.6 Architecture deviations

- **No decision is ACCEPTED.** The decision log has 46 entries and 46 "Status: PROPOSED" lines (counted with `grep`). The owner keeps them PROPOSED until tier validation (CLAUDE.md; DEV-030).
- **Approved "as built" in Phase 9, still PROPOSED:**
  - DEC-040: the M1 interface;
  - DEC-041: when unused copied files are removed;
  - DEC-042: the editor rules;
  - DEC-043: the key, timeline and playback rules;
  - DEC-044: the development FFmpeg path list;
  - DEC-045: re-parenting keeps the rest pose;
  - DEC-046: the M8 motion presets and text layers;
  - DEC-047: one shortcut registry with scopes and physical-key bindings.
- **Documents and code disagree** (security review):
  - SR-19 describes a worker and a size check before parsing; the code has no worker and reads the whole file first (`app/src/main/project/service.ts:331`, against SECURITY.md:175).
  - SR-49 (KI-25).
  - The startup check covers 4 preferences at runtime, not SR-01 to SR-08 at build time (`app/src/main/windows.ts:90-97`, against SECURITY.md:237, 251).
  - Packaged builds honour `MS_LOG_LEVEL` (`app/src/main/config.ts:19`), which no document mentions.
- **The import rules hold:** 153 files, 0 problems (§3).
- **Open architecture-readiness conditions:** DEV-033, DEV-034, B-05, B-06 and SR-51 (CLAUDE.md).

### 4.7 Design deviations

- **Accepted by the owner** and recorded in `design/docs/DESIGN_DECISIONS.md`:
  - the reduced screens: DD-15, DD-16, DD-18, DD-20 and DD-22;
  - the M8 shortcut and palette rules: DD-23 to DD-27;
  - the reduced Home and Library from M1.
- **Open:**
  - the Settings screen's differences from SCR-13 (M8 report §12, item 7);
  - the DEV-082 design records F1, F2, F7, F8 and F9 (item 6);
  - the Layers-panel drag (item 2).
- **Evidence:**
  - The design baseline is unchanged: 13 of 13 checks pass (§3).
  - No new screenshots were taken, because the app window is not opened on this PC. The current build's screens are therefore NOT VERIFIED against `design/screenshots/`.

### 4.8 Security findings

Overall risk: MEDIUM (security-reviewer). Read from the code, not observed on the current build, the Electron baseline matches the documents: SR-01 to SR-09, SR-12 to SR-18, SR-44, SR-45 and SR-52, and the M0 to M8 review fixes are FIXED.

| ID | Finding | Severity | Status | Blocks release testing / release |
|---|---|---|---|---|
| SR-51 | No Windows code signature | HIGH | OPEN (PQ-05) | No / Yes |
| SR-48 | No macOS signing or notarization; no `mac:` build | HIGH | OPEN (DEV-034) | Yes, for macOS installed builds / Yes |
| SR-22, SR-28, SR-41 on Windows | Junction and process-tree containment unproven on NTFS | MEDIUM | NOT VERIFIED (B-05) | No / Yes |
| SR-43 | Bundled tools not hash-checked; the per-user `bin` folder is writable | MEDIUM | OPEN | No / Yes (with DEV-033) |
| SR-38 | Dependency audit | MEDIUM | NOT_RUN (owner decision); last `pnpm audit --prod` 2026-12-13 (M3 report:67) | No / Yes |
| SR-32 | No outbound requests | MEDIUM | Filter in code; scenario monitoring NOT_RUN; WebRTC over TCP open (M1 report:128) | No / Yes |
| SR-49 | Grant before opening a linked path | MEDIUM | OPEN (KI-25) | No / Owner decides (D4) |
| SR-10 | Supported Electron major (45.7.0) | n/a | NOT VERIFIED | No / Yes |
| SR-35, SR-19 | Path redaction in logs; worker parse | LOW | OPEN; PARTIAL | No / No |
| N-1, N-2 | `taskkill` by name (KI-26); the refused-switch list is a deny list | LOW | OPEN | No / Fix before signing (N-1) |
| SR-46 and the sidecar, AI, model and update items | — | — | NOT APPLICABLE to the MVP | — |

**SECURITY §14:**

| Item | Status |
|---|---|
| 1 | PARTIAL: an earlier packaged build started in production mode with no error, but the SR-01 to SR-08 check has not run as a release-build check (SECURITY.md:274). The current build is BLOCKED: it needs another machine |
| 2 | Fuses PASS for the unsigned build (configuration matches; readback TESTED on an earlier build, SECURITY.md:275). Read them again after signing |
| 3 | NOT_RUN |
| 4 | BLOCKED (PQ-05, DEV-034) |
| 5 | NOT_RUN: no scenario run |
| 6 | NOT_RUN |
| 7 | BLOCKED |
| 8 | BLOCKED for the current build: an earlier build was TESTED (SECURITY.md:282); S6b to S6e and S12b never ran |

**What blocks what:**
- **Release testing:** no security item blocks it. Items 1, 7 and 8 need a machine.
- **The release itself:** SR-51, SR-48, SR-38, SR-32 (item 5), item 6, the Windows containment checks, SR-43 with DEV-033, and the fuse readback after signing all block it.

### 4.9 Performance limitations

- **No tier measurement exists.**
  - B-05 is not named and B-06 does not exist; DEV-031 is Blocked.
  - The recorded readings are from Phase 7, on macOS (Apple M3 Pro, not a tier) (PERFORMANCE.md §8).
  - No benchmark script exists in `app/scripts/`.
  - REQ-07 AC1 is NOT VERIFIED.
- **Pass marks already set:**
  - PERF-01, PERF-03, PERF-07 and PERF-10 have hardware-independent pass marks.
  - The PERF-08 thresholds were confirmed by the owner (DEV-035).
  - PERF-12 to PERF-15 are not in the MVP.
- **This PC matches the minimum-tier specification** ([M9_PLAN.md:21](05-development/tasks/M9_PLAN.md)). It is not named as B-05, and the app window is not opened here, so nothing can be measured on it.

### 4.10 Licensing status

| Item | State | Needed for |
|---|---|---|
| LIC-01 | The app's own licence is not chosen (PQ-03) | Any public build |
| LIC-02 | Third-party notices are not generated; the notices for Electron's bundled FFmpeg are NOT VERIFIED | Release |
| LIC-03 | The Noto Sans KR licence is NOT VERIFIED | Release |
| LIC-04 | LGPL FFmpeg: the conditions are VERIFIED, but the build is NOT TESTED and the legal review has not started (DEV-033) | Release; export in installed builds |
| LIC-05 | Codec patents: legal review (PQ-16) | Release |
| LIC-15 | Exported video with the bundled fonts: legal review | Release |
| LIC-06 to LIC-14, LIC-16 | Not applicable: those features do not ship | — |

### 4.11 Supported operating systems

| Platform | Evidence | Classification |
|---|---|---|
| Windows 11 x64 (MVP, DEC-032) | Unit tests pass today. Desktop tests 80 of 80 at `6eb77d8`, window hidden. The scenario never ran. An unsigned installer was built (M9 stage 1) and never install-tested | NOT VERIFIED for release |
| macOS arm64 (MVP since DEC-032) | M0 to M8 were built and tested on a machine that is not a tier. Last desktop run: 76 passed, 2026-12-15. No package, no notarization, no minimum hardware (DEV-034) | NOT VERIFIED for release |
| Linux | Not in the MVP | UNSUPPORTED |

### 4.12 Git status

- **Commits:** `HEAD` = `origin/main` = `c5e9624`, the merge of pull request #16 (M9 stage 1). The working tree holds only this check's documents.
- **Unmerged:** `docs/dev-033-deferred-notes` (`e05c9d0`, pushed) records the DEV-033 research in TASKS.md, DEPENDENCIES.md and the decision log. On `main`, DEV-033 still reads "Not started".
- **Tags:** only `design-v2-baseline`. There is no release tag.
- **Not verified:** open pull requests and branch or tag protection, because `gh` is not installed.
- **A removed file in history:** a file removed in M8 for containing a local path stays in earlier history (M8 report §12, item 9). The owner chose not to rewrite history.

### 4.13 Release dependencies

| Dependency | Source | State |
|---|---|---|
| LGPL FFmpeg and its legal review | DEV-033, DEC-029 | Not started on `main`; research recorded on the unmerged branch (§4.12) |
| macOS minimum hardware, Apple developer account, Mac shortcuts | DEV-034, SR-48 | Not started |
| Minimum-tier Windows machine | B-05 | Not named |
| Recommended-tier machine | B-06 | None |
| Windows signing route | SR-51, PQ-05 | Not chosen |
| Dependency audit tool | SR-38 | Not chosen |
| App licence | LIC-01, PQ-03 | Not chosen |
| Update channel and publishing place | PQ-04, PQ-06 | Open |
| App icon | M9 Needs approval 8 | Open; no `.ico` or `.icns` in `design/assets/` |
| A machine or virtual machine for the desktop tests, the smoke test and TC-004 | M9 Needs approval 5 | Not named |
| Release-checklist task DEV-151; PQ-04 reading; SYS-11 AC2 reading; stage-2 inputs | M9 Needs approval 2, 6, 7, 9 | Open |

## 5. Work returned to Phase 9

Appendix A's "Remaining work" column is the full list, criterion by criterion. The rows below group it by task.

| Task | Work | Criteria |
|---|---|---|
| DEV-056 | Routing, deep links, leave guard, workflow bar | SYS-02 AC1–3; SYS-08 AC1–2 (DQ-25) |
| DEV-058 | Notifications | SYS-04 AC1–4 (AC2 needs DQ-05) |
| DEV-055 | App shell and components | SYS-01 AC1–2 |
| DEV-059 (rest) | Settings, storage and help | SYS-05 AC2 |
| DEV-110 (rest) | Export Manager, Task center, estimates, memory check | EXPORT-02 AC1–3, EXPORT-04 AC2, TASK-02 AC1–2, TASK-03 AC1–2; EXPORT-03 and TIME-04 AC1–3 (AC1–2 by decision D2) |
| DEV-082 | Text layers | SYS-06 AC1 and AC3 (AC3 after decision D6); ANIM-04 AC1–2 by decision D2 |
| DEV-057, DEV-034 | Shortcuts | SYS-03 AC1, AC2, AC5 (the owner accepted them as partial; Ctrl or Cmd waits for DEV-034) |
| No open task (decision D3) | The criteria left PARTIAL or NOT VERIFIED when milestones closed | TIME-01 AC1 (Layers drag), TIME-02 AC1–2, TIME-03 AC1–2, AUDIO-01 AC1–2, AUDIO-02 AC2, CHAR-03 AC2, ANIM-01 AC2, ANIM-03 AC1, ANIM-07 AC1, CAM-01 AC2, CAM-02 AC1–2, TIME-05 AC2, ASSET-03 AC3, PROJ-02 AC3, PROJ-03 AC1 |
| No open task (decision D3) | A recorded MVP scenario run (TC-001) on each platform available | MODEL-04 AC1, and the scenario steps; DEV-160 is closed; on Windows it needs a machine (D5) |
| Decision D4 | Linked-path grant | SR-49 (KI-25) |
| DEV-150 | The blocked stage-1 steps | SYS-11 AC1–2: smoke test, TC-004, desktop tests (D5) |
| DEV-051, DEV-061 | MS-01 and MS-02 exits, after the rows above | ROADMAP §3 |

## 6. Conditions that need no Phase 9 code

These would remain once §5 is done, and would make the result READY WITH CONDITIONS:
- B-05 and B-06, with the per-tier criteria TIME-03 AC3, ANIM-07 AC2 and REQ-07 AC1 (DEV-031);
- DEV-033 (EXPORT-01 AC2, and export in installed builds);
- DEV-034 and SR-48 (SYS-11 AC3, macOS);
- SR-51 and SR-38;
- LIC-01, LIC-02, LIC-04, LIC-05 and LIC-15;
- a native reader for ANIM-05 AC2;
- a network-capture tool for TC-005.

## 7. Not verified

- Desktop behaviour of the current code, on any platform.
- Per-file results of the desktop runs: the records give totals only.
- That the current packaged build starts; the fuse readback after the last change.
- The MET* criteria (22 Must, 1 REQ): no per-criterion record exists.
- The current build's screens against `design/screenshots/`.
- Open pull requests and branch protection (`gh` not installed).
- The documented `pnpm` commands on this PC (pnpm not installed). Their underlying commands were run instead (§2).

## 8. Decisions needed from the owner

- **D1.** Accept NOT READY, and decide how the §5 work returns to Phase 9. For example, one "Must gaps" milestone before M9 stage 2: M8_PLAN option B recommended a separate milestone for every remaining Must ([M8_PLAN.md:64](05-development/tasks/M8_PLAN.md)), and M9_PLAN repeated it as its option B.
- **D2.** Two readings that decide criteria:
  - The export range: accept the M4 reading (whole project, scene or in/out) as the MVP meaning of REQ-02 AC1–2, or build a custom range edited in Export.
  - The preset range for ANIM-04: confirm "from the playhead for the preset's length" (DEV-082:94), or not.
- **D3.** The PARTIAL criteria with no open task, and the scenario recording: one new task (the product-manager agent proposes one new ID), or reopen DEV-090, DEV-091, DEV-100, DEV-110 and DEV-160.
- **D4.** SR-49: build the grant, or waive it for the MVP.
- **D5.** Name a machine or virtual machine for the desktop tests, the smoke test, TC-004 and the Windows scenario run, and decide whether it is also B-05.
- **D6.** The open design questions: DQ-05 (toasts), DQ-25 (workflow bar), DQ-24 with Q-04 (SYS-06 AC3, REQ-05 AC2, REQ-12 AC3) and DQ-01 (REQ-12 AC4).
- **D7.** Accept MET* criteria as met, or require a per-criterion record for each.
- **D8.** Bring KNOWN_ISSUES and the stale statuses (KI-28) up to date now, or replace them with Phase 10's defect register later.
- **D9.** pnpm on the development PC: install it, which needs approval, or keep running the scripts' underlying commands.

**Note (2026-12-16, Must gaps plan).** The owner approved the Must gaps plan with its recommended answers ([MUST_GAPS_PLAN.md](05-development/tasks/MUST_GAPS_PLAN.md)). This settles some of the decisions above; the classification does not change.
- **D1:** settled. Two milestones before M9 stage 2: MG-1, ending with the MS-02 exit, and MG-2, ending with the MS-01 exit.
- **D2:** the ANIM-04 reading is confirmed. The export range is still open and is asked in the MG-2 plan.
- **D3:** settled with new IDs, because COMPLETED tasks cannot be reopened. DEV-161 takes the criteria with no open task, and DEV-162 the scenario recording. DEV-063 and DEV-111 take the rest of DEV-059 and DEV-110.
- **D6:** in part. DQ-05, DQ-25, and DQ-24 with Q-04 have answers; DQ-01 stays open.
- **D5:** no machine named, so MG-1 exits with conditions.
  - **Later the same day:** the owner named their home PC, a Windows machine, for D5. Whether it is also B-05 is not decided. No run is recorded from it for this work yet.
  - **2026-12-18:** the owner changed D5 to their Mac and no longer uses the Windows PC. No run was recorded from the Windows PC. B-05 (a minimum-tier Windows machine) is still not named, so the checks only Windows can show stay open ([MUST_GAPS_PLAN.md](05-development/tasks/MUST_GAPS_PLAN.md) Needs approval 8).
- **Still open (until the 2026-12-19 note below):** D4, D7, D8 and D9.

**Note (2026-12-19, owner answers).** The owner answered the decisions that were still open. The classification (NOT READY) does not change; this note records answers, not test results.
- **D2:** settled. The export range is the Custom range edited in Export, as built by MG-2 (DEV-111, `docs/05-development/tasks/DEV-111.md:94`; evidence `docs/05-development/evidence/DEV-111.json`). The whole-project, scene and in/out choices stay beside it. The criteria TIME-04 and EXPORT-03 are still rated by their Phase 10 test, not by this answer.
- **D4:** build the SR-49 grant (KI-25). New task DEV-065; the release stays blocked until it is Done. The waiver option was not chosen.
- **D5:** B-05 (a minimum-tier Windows machine) stays unnamed; the checks only Windows can show stay open before release.
- **D6:** DQ-01 stays open (REQ-12 AC4 stays BLOCKED). The owner chooses the canonical cast colours; no answer is recorded.
- **D7:** the MET* criteria are accepted as provisionally met. Each needs a per-criterion record when Phase 10 tests it; the strict count (8 fully met) stays the reference until then.
- **D8:** update the stale statuses now (KI-28). Done on 2026-12-19 for the items in the next paragraph; the SECURITY.md §17 "Status now" column was not audited row by row (see KNOWN_ISSUES KI-28).
- **D9:** keep running the scripts' underlying commands; pnpm is not installed (as CLAUDE.md already directs for AI sessions).

---

## Appendix A. Must features, criterion by criterion

Statuses are as defined in §4.2. Platform: macOS unless marked; "win-file" means the feature's desktop test file passed in the Windows run of 2026-12-16 (file level, not per criterion).

Citation aliases:
- "Mn" is the milestone report `docs/Mn_*_REPORT.md`;
- "DEV-nnn" without a suffix is the record `docs/05-development/tasks/DEV-nnn.md`;
- code paths are under `app/`.

| Feature | MET | MET* | PARTIAL | NOT BUILT | NOT VERIFIED | DEFERRED | Criteria | Evidence | Remaining work |
|---|---|---|---|---|---|---|---|---|---|
| PROJ-01 | 0 | 4 | 0 | 0 | 0 | 0 | AC1–4 MET* | DEV-044:49,62-64; M1:14,84; `test/dom/project.test.tsx:240-253` (also win-file) | — |
| PROJ-02 | 0 | 2 | 1 | 0 | 0 | 0 | AC1–2 MET*; AC3 PARTIAL (real Recycle Bin not covered) | DEV-070:48,61; M1:115 | No open task |
| PROJ-03 | 0 | 2 | 1 | 0 | 0 | 0 | AC1 PARTIAL (interface part); AC2–3 MET* | DEV-044:51,64; M1:115 | No open task |
| PROJ-04 | 2 | 0 | 0 | 0 | 0 | 0 | AC1–2 MET | M1:84,115; `e2e/projects.e2e.test.ts:158` (also win-file) | — |
| PROJ-05 | 1 | 2 | 0 | 0 | 0 | 0 | AC1–2 MET*; AC3 MET (with EXPORT-05) | DEV-070:61; M4:38; `test/unit/service.test.ts:425,442` | — |
| ASSET-01 | 0 | 4 | 0 | 0 | 0 | 0 | AC1–4 MET* | DEV-045:49,62; M1:12,84 | — |
| ASSET-02 | 3 | 0 | 0 | 0 | 0 | 0 | AC1–3 MET | M4:29 (also win-file) | — |
| ASSET-03 | 0 | 2 | 1 | 0 | 0 | 0 | AC1–2 MET*; AC3 PARTIAL (delete is refused while a layer uses the asset, so "restores the asset and its uses exactly" is never exercised) | DEV-070:48; M1:12; FEATURES.md:180 | No open task |
| CHAR-01 | 2 | 0 | 0 | 0 | 0 | 0 | AC1–2 MET | M6:33-34 | — |
| CHAR-02 | 4 | 0 | 0 | 0 | 0 | 0 | AC1–4 MET | M6:35-38 | — |
| CHAR-03 | 1 | 0 | 1 | 0 | 0 | 0 | AC1 MET; AC2 PARTIAL (expression swaps not exported in a test) | M6:39-40; DEV-100:74 | No open task |
| CHAR-07 | 1 | 0 | 0 | 0 | 0 | 0 | AC1 MET | M6:44 | — |
| ANIM-01 | 1 | 0 | 1 | 0 | 0 | 0 | AC1 MET; AC2 PARTIAL (timeline part, with TIME-01 AC1) | DEV-080:53,66-68; M3:112 | No open task |
| ANIM-02 | 0 | 3 | 0 | 0 | 0 | 0 | AC1–3 MET* | DEV-080:66; M2:13,81 | — |
| ANIM-03 | 2 | 0 | 1 | 0 | 0 | 0 | AC1 PARTIAL (no motion-path display); AC2–3 MET | M3:111-112; DEV-081:68 | No open task |
| ANIM-04 | 0 | 0 | 2 | 0 | 0 | 0 | AC1–2 PARTIAL: met only on a range reading the owner has not confirmed ("from the playhead for the preset's length"; Windows) | DEV-082:94; M8:44,217 | Decision D2 |
| ANIM-05 | 1 | 0 | 1 | 0 | 0 | 0 | AC1 MET (Windows); AC2 PARTIAL (no native reader named) | DEV-082:95-96,107 | DEV-082; a native reader |
| ANIM-07 | 0 | 0 | 1 | 0 | 1 | 0 | AC1 PARTIAL (parts within ±40 per channel; text overlap 0.904 and 0.816); AC2 NOT VERIFIED (tiers) | DEV-032:69; DEV-082:90; DEV-046:66 | DEV-031; no open task |
| CAM-01 | 2 | 0 | 1 | 0 | 0 | 0 | AC1, AC3 MET; AC2 PARTIAL (no interface test) | M3:111-112 | No open task |
| CAM-02 | 0 | 0 | 1 | 0 | 1 | 0 | AC1 PARTIAL (framing not measured); AC2 NOT VERIFIED | M3:112-113; DEV-160:96 | No open task |
| TIME-01 | 2 | 0 | 1 | 0 | 0 | 0 | AC1 PARTIAL (no drag in the Layers panel); AC2–3 MET | M3:111-112; M4:32; M8:75,190 | Owner decision (M8:213) |
| TIME-02 | 2 | 0 | 2 | 0 | 0 | 0 | AC1–2 PARTIAL; AC3–4 MET | M3:112; M8:76-77 | No open task |
| TIME-03 | 0 | 0 | 2 | 0 | 1 | 0 | AC1–2 PARTIAL; AC3 NOT VERIFIED (tiers) | M3:112-113; DEV-047:65 | DEV-031; no open task |
| TIME-04 | 1 | 0 | 1 | 1 | 1 | 0 | AC1 PARTIAL; AC2 NOT BUILT; AC3 NOT VERIFIED; AC4 MET (REQ-02, decision D2) | `src/renderer/features/export/ExportDialog.tsx:111-125`; M3:111,113 | DEV-110; D2 |
| TIME-05 | 1 | 1 | 1 | 0 | 0 | 1 | AC1 MET; AC2 PARTIAL (no Edit menu); AC3 DEFERRED; AC4 MET* | M3:111-112; DEV-062:61,63; `test/dom/project.test.tsx:90` | No open task |
| TIME-06 | 2 | 0 | 0 | 0 | 0 | 0 | AC1–2 MET | M4:33 | — |
| AUDIO-01 | 0 | 0 | 2 | 0 | 0 | 0 | AC1 PARTIAL (editor and Preview not verified); AC2 PARTIAL (one clip) | M4:30,134,138; M8:87 | No open task; scenario recording |
| AUDIO-02 | 1 | 0 | 1 | 0 | 0 | 0 | AC1 MET; AC2 PARTIAL (gain not measured) | M4:31 | No open task |
| EXPORT-01 | 1 | 0 | 1 | 0 | 0 | 0 | AC1 MET (also win-file); AC2 PARTIAL (no software encoder selected, DEC-044 item 3) | M4:35; DECISION_LOG.md:1566,1583 | DEV-033 |
| EXPORT-02 | 0 | 0 | 2 | 1 | 0 | 0 | AC1 PARTIAL (one preset probed); AC2 PARTIAL; AC3 NOT BUILT: no estimates exist (the criterion applies "once estimates ship", FEATURES.md:232, and REQ-11 AC4 asks for them) | `src/shared/export/index.ts:19,35`; M4:172 | DEV-110 |
| EXPORT-03 | 1 | 0 | 1 | 1 | 1 | 0 | AC1 PARTIAL; AC2 NOT BUILT; AC3 NOT VERIFIED; AC4 MET (REQ-02, decision D2) | M4:36; `src/renderer/features/export/ExportDialog.tsx:111-125` | DEV-110; D2 |
| EXPORT-04 | 1 | 0 | 0 | 1 | 0 | 0 | AC1 MET; AC2 NOT BUILT (no Export Manager or Task center) | M4:37; `src/renderer/shell/screens.ts:29-30` | DEV-110 |
| EXPORT-05 | 2 | 0 | 0 | 0 | 0 | 0 | AC1–2 MET | M4:38 | — |
| MODEL-04 | 0 | 1 | 1 | 0 | 0 | 0 | AC1 PARTIAL (scenario unrecorded); AC2 MET* | M1:84,115; M3:87; `test/unit/network.test.ts:46` | Scenario recording; SR-32 |
| TASK-01 | 2 | 0 | 0 | 0 | 0 | 0 | AC1–2 MET (export jobs; model and AI jobs are gated) | M4:34 | — |
| TASK-02 | 0 | 0 | 1 | 1 | 0 | 0 | AC1 PARTIAL; AC2 NOT BUILT (no memory check) | M4:34,74,172 | DEV-110 |
| TASK-03 | 0 | 0 | 1 | 1 | 0 | 0 | AC1 NOT BUILT; AC2 PARTIAL (the popover's Fix link) | `src/renderer/shell/screens.ts:29-30`; M4:172 | DEV-110 |
| SYS-01 | 0 | 0 | 2 | 0 | 0 | 0 | AC1–2 PARTIAL (the design audit leaves out the editor and Preview) | M0:326-328; `e2e/design.e2e.test.ts:121` | DEV-055 |
| SYS-02 | 0 | 0 | 0 | 3 | 0 | 0 | AC1–3 NOT BUILT | `src/renderer/router.tsx:1` | DEV-056 |
| SYS-03 | 2 | 0 | 3 | 0 | 0 | 0 | AC1, AC2, AC5 PARTIAL (accepted as partial by the owner); AC3–4 MET | DEV-057:112-120,139; M8:48-49 | DEV-057; DEV-034 (Ctrl or Cmd) |
| SYS-04 | 0 | 0 | 1 | 1 | 2 | 0 | AC1, AC3 NOT VERIFIED; AC2 NOT BUILT (DQ-05); AC4 PARTIAL | `src/renderer/state/toastStore.ts:1-2`; M2:46 | DEV-058 |
| SYS-05 | 1 | 0 | 0 | 1 | 0 | 0 | AC1 MET (Windows); AC2 NOT BUILT | DEV-059:124-128 | DEV-059 |
| SYS-06 | 1 | 0 | 1 | 1 | 0 | 0 | AC1 PARTIAL; AC2 MET (Windows); AC3 NOT BUILT (DQ-24, Q-04) | DEV-082:44,95-97 | DEV-082; D6 |
| SYS-08 | 0 | 0 | 0 | 2 | 0 | 0 | AC1–2 NOT BUILT (DQ-25) | TASKS.md:86 | DEV-056 |
| SYS-11 | 0 | 0 | 0 | 1 | 2 | 0 | AC1–2 NOT VERIFIED (installer configured; install tests BLOCKED); AC3 NOT BUILT | DEV-150:46; M9_PLAN:118-119 | DEV-150, DEV-033, DEV-034 |

## Appendix B. REQ-01 to REQ-12

| REQ | MET | MET* | PARTIAL | NOT BUILT | NOT VERIFIED | BLOCKED | GATED | OUTSIDE | Criteria and evidence |
|---|---|---|---|---|---|---|---|---|---|
| REQ-01 | 0 | 0 | 0 | 2 | 1 | 0 | 1 | 1 | AC1 NOT BUILT (STORY-01 stays open, M4:171); AC2 GATED; AC3 NOT BUILT (popover only, `screens.ts:29-30`); AC4 OUTSIDE; AC5 NOT VERIFIED (no demo text in `app/src`, but no rule enforces it) |
| REQ-02 | 1 | 0 | 1 | 1 | 1 | 0 | 0 | 0 | AC1 PARTIAL; AC2 NOT BUILT (§4.2, D2); AC3 NOT VERIFIED (only the unrecorded scenario step 9); AC4 MET (M3:111; M4:36) |
| REQ-03 | 3 | 0 | 1 | 0 | 0 | 0 | 0 | 0 | AC1 PARTIAL (no Layers drag); AC2–4 MET (M3:111) |
| REQ-04 | 2 | 0 | 3 | 0 | 0 | 0 | 0 | 0 | AC1, AC2, AC5 PARTIAL; AC3–4 MET (M8:48-49) |
| REQ-05 | 0 | 0 | 1 | 2 | 1 | 0 | 0 | 0 | AC1–2 NOT BUILT (AC2 open, ACCEPTANCE_CRITERIA.md:49); AC3 PARTIAL; AC4 NOT VERIFIED |
| REQ-06 | 0 | 0 | 1 | 0 | 2 | 1 | 0 | 0 | AC1, AC3 NOT VERIFIED; AC2 BLOCKED (DQ-05); AC4 PARTIAL |
| REQ-07 | 0 | 0 | 2 | 0 | 1 | 0 | 0 | 1 | AC1 NOT VERIFIED (PERF-01 on macOS only, PERFORMANCE.md:82); AC2–3 PARTIAL; AC4 OUTSIDE |
| REQ-08 | 0 | 0 | 1 | 0 | 0 | 0 | 3 | 1 | AC1 PARTIAL; AC2–4 GATED (the export failure and Retry part passes, M4:37); AC5 OUTSIDE |
| REQ-09 | 0 | 0 | 0 | 0 | 0 | 0 | 3 | 1 | AC1, AC3, AC4 GATED; AC2 OUTSIDE |
| REQ-10 | 1 | 1 | 2 | 0 | 0 | 0 | 0 | 0 | AC1 PARTIAL; AC2 MET; AC3 MET* (`service.test.ts:442`; "another drive" not tested); AC4 PARTIAL (read-only test skips on Windows; full disk untested) |
| REQ-11 | 2 | 0 | 0 | 1 | 0 | 0 | 0 | 1 | AC1 MET for the MVP part; AC2 OUTSIDE; AC3 MET; AC4 NOT BUILT |
| REQ-12 | 0 | 0 | 3 | 1 | 0 | 1 | 0 | 0 | AC1, AC2, AC5 PARTIAL; AC3 NOT BUILT (Q-04); AC4 BLOCKED (DQ-01) |

---

## Change history

| Date | Change |
|---|---|
| 2026-12-16 | Created for DEV-170 (Phase 10 readiness check): NOT READY, as a draft for the owner's approval |
| 2026-12-16 | Approved by the owner ("approve DEV-170, commit and push the branch"); the decisions D1 to D9 stay open |
| 2026-12-16 | Note after #18 (DEV-151): the statements it overtakes on SR-38, SR-10, the fuses, LIC-02 and DEV-151 are listed; the classification is unchanged |
| 2026-12-16 | qa-engineer evidence review (PASS WITH FIXES) applied: ANIM-04 AC1–2 and ASSET-03 AC3 rated PARTIAL (Must totals recomputed: 12 features fully met, 8 strict); §5 lists every open criterion; SECURITY §14 item 1 PARTIAL; startup-guard wording, DEC-046 and DEC-047, pnpm note, readiness definition and citations corrected |
| 2026-12-16 | Note after #21: DEV-151 is Done; the DEV-151 rows cited in the note after #18 moved, and their new lines are given by row ID |
| 2026-12-16 | Note in §8: the owner approved the Must gaps plan; D1 and D3 are settled, D2 and D6 in part |
| 2026-12-16 | §8 note: the owner named a machine for D5 (their Windows home PC); the classification is unchanged |
| 2026-12-18 | §8 note: D5 changed to the owner's Mac; the classification is unchanged |
| 2026-12-19 | §8 note: the owner answered D2, D4, D7, D8 and D9, kept DQ-01 and B-05 open; DEV-065 added for SR-49; the classification is unchanged |
