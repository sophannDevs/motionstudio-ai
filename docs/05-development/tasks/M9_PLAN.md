# Plan · M9 Release readiness

- **Status:** APPROVED by the owner, 2026-12-16 ("approve option A with the waivers and electron-builder"): option A, the stage-1 waivers of DEV-033, DEV-034 and the rest of DEV-110 (Needs approval 3), and electron-builder 26.x (Needs approval 4). Needs approval 2 was approved on 2026-12-16 ("approve DEV-151 and start the release-checklist dry run"). Needs approval 5 to 9 are still open, and each commit, push and merge in 10 is asked for when it is due · **Date:** 2026-12-16 · **Branch:** `chore/m9-release-readiness`, from `14a0db3` (the M8 merge on `origin/main`), in its own worktree; the owner approved starting stage 1 on a new branch in its own worktree
- **Where this plan was written:** outside the repository while another session worked in the main checkout, then moved here once approved.
- **Records:** [DEV-150](DEV-150.md) (MS-11: installers and updates). Proposed new ID: DEV-151, release-checklist readiness (Needs approval 2).
- **Brief:** "M9 Release readiness": MS-11 plus RELEASE_PROCESS; "needs DEV-033 and DEV-034" ([ROADMAP.md](../ROADMAP.md) §6).
- **Context loaded:**
  - ROADMAP §1 (Phase 9 exit), §3 (MS-11 exit), §6; TASKS.md rows DEV-033, DEV-034, DEV-110, DEV-150. Plans, PROPOSED.
  - FEATURES §8 SYS-11 AC1 to AC3; PRD FR-21, FR-22; TRACEABILITY_MATRIX (SYS-11 has no REQ).
  - RELEASE_PROCESS §1 to §6 and DEPLOYMENT §1 to §13, both PROPOSED. DEPLOYMENT §1 marks every packaging and updater behaviour NV. TEST_PLAN TC-004.
  - SECURITY §14 (release items), SR-10, SR-32, SR-38, SR-39, SR-48, SR-51.
  - DEC-028, DEC-029, DEC-032 and DEC-044 with their notes, all PROPOSED. LICENSES LIC-01, LIC-02, LIC-04. MVP_SCOPE §1 row 2 (the tiers).
  - TE-08: packaging NOT_RUN (`experiments/desktop-foundation/README.md:22`). TECH_STACK §16: packaging "INSUFFICIENT EVIDENCE".
  - The [M8 report](../../M8_MVP_INTEGRATION_REPORT.md) (approved 2026-12-16) and [M8_PLAN.md](M8_PLAN.md) option B.
  - Code:
    - no packaging tool or configuration in `app/` (`app/package.json`);
    - packaged builds look for FFmpeg only in `resources/bin` (`app/src/main/supervisor/tools.ts:27`);
    - a single-instance lock exists (`app/src/main/index.ts:79`);
    - DevTools are off in packaged builds (`app/src/main/windows.ts:39`);
    - `dist/` and `release/` are git-ignored (`.gitignore:3`, `:6`).
  - This machine, read on 2026-12-16 with `Get-CimInstance`: 13th Gen Intel Core i7-1355U, Intel UHD Graphics, 15.7 GiB visible memory, Windows 11 Pro 64-bit (10.0.26300). MVP_SCOPE §1 row 2 defines the minimum tier as "Intel Core i7-1355U, integrated Intel graphics, 16 GB RAM".

## Readiness

**NOT READY for the whole of DEV-150. READY WITH CONDITIONS for stage 1.**
- DEV-150 depends on DEV-033 and DEV-034, both Not started. DEV-110 is Done only for its M4 subset (TASKS.md).
- Stage 1 needs none of them if you waive them for it, as DEV-051, DEV-055 and DEV-061 were waived before. It does need one dependency approval: electron-builder.
- Stage 2 starts only after the decisions in Needs approval 9.

## Where the release stands

| Release need | Source | State |
|---|---|---|
| Windows installer, update and uninstall | SYS-11 AC1; MS-11 exit | Not built. Packaging has never run (TE-08 NOT_RUN) |
| User data survives an update | SYS-11 AC2 | Not tested |
| macOS installs without a Gatekeeper block | SYS-11 AC3; SR-48 | Needs an Apple developer account (DEV-034) and a Mac |
| Windows code signature | SR-51; PQ-05 | Route not chosen |
| Shippable FFmpeg | DEC-029; DEV-033 | Not started. Packaged builds have no export until it lands (DEC-044 item 2) |
| Fuses | SECURITY §14 item 2 | Values proposed, not applied |
| Menu keystrokes and remote debugging on a packaged build | SECURITY §14 items 7, 8 | Open |
| Dependency audit | SR-38 | Tool not chosen |
| Third-party notices | LICENSES LIC-02, LIC-04 | Not generated |
| The app's own licence | LIC-01; PQ-03 | Not chosen; needed before any public build |
| Update channel; where releases are published | PQ-04; PQ-06 | Open. DEPLOYMENT §5 recommends manual download |
| Minimum-tier Windows machine | B-05 | Not named. This machine matches the specification (above) |
| Recommended-tier machine | B-06 | None |
| Every Must feature meets its criteria | ROADMAP §1 (Phase 9 exit); RELEASE_PROCESS §3 item 3 | Not yet (conflict 1) |
| The scenario on both tiers, with no outbound request | DEV-150 "done when"; RELEASE_PROCESS §3 item 9; SR-32 | No recorded run; skipped on Windows (M8 report §6) |

## Conflicts found (not resolved here)

1. **Must features are still open.** ROADMAP §1 ends Phase 9 only when every Must feature meets its criteria.
   - M8 left SYS-01, SYS-02, SYS-04, SYS-08, the rest of SYS-05, EXPORT-02, TASK-02 and TASK-03 unbuilt (M8_PLAN "Not in M8"; Must per MVP_SCOPE §3).
   - Several criteria are PARTIAL: TIME-01 AC1, TIME-02 AC1, AUDIO-01 AC1, ANIM-05 AC2, SYS-06 AC1 and REQ-04 AC1, AC2 and AC5 (M8 report §2, §3), and EXPORT-01 AC2 (DEC-044 consequences).
   - M8_PLAN option B recommended a separate milestone for these before M9. This list was not re-checked criterion by criterion.
2. **DEV-150's "done when" needs the scenario on both tiers.**
   - There is no recommended-tier machine (B-06).
   - The scenario test skips itself on Windows (owner, 2026-12-16) and has no recorded run on macOS.
   - The desktop tests launch the unpackaged app (`app/e2e/helpers.ts:87`), not an installed one.
3. **An installed build cannot export, or import audio, until DEV-033 lands.**
   - Packaged builds look for FFmpeg only in their own resources (DEC-044 item 2; `tools.ts:27`).
   - The development FFmpeg in `app/vendor/` must never be packaged (DEC-044 note, 2026-12-14).
   - So the scenario cannot pass on an installed build before DEV-033.
4. **SYS-11 AC2 and DEPLOYMENT §10 step 2 name models,** but the MVP ships no model and no model manager (CLAUDE.md; MS-08 not built). Proposed reading: settings, recent projects, export history and a project must survive. Models don't apply until MS-08 ships (Needs approval 7).
5. **Fuses and the desktop tests may clash.** Disabling `nodeCliInspect` may stop Playwright from driving the app (SECURITY §14 item 2), so the release build needs its own smoke test.
6. **SYS-11 traces to no REQ** (TRACEABILITY_MATRIX), so DEC-006's `feat/req-XX-<topic>` branch form does not fit. Proposed: `chore/`.
7. **There is no app icon** in `design/assets/`: it has 163 SVG interface icons and no `.ico` or `.icns`. An installer needs one. The release icon is a design decision (`design/docs/`).
8. **DEPLOYMENT is PROPOSED and NV** for every packaging and updater behaviour (DEPLOYMENT §1). The electron-builder pages could not be read in Phase 5 (§12). Nothing in this plan is built on those claims before research confirms them.

## Scope

**Option A (recommended): M9 in two stages, with stage 1 now.**

**Stage 1: an unsigned internal-alpha installer on Windows.** It needs only the electron-builder approval and the waivers.
1. **Research first** (`tech-research`, the technical researcher, Context7 for the electron-builder docs). The result is a sourced claim table on:
   - an NSIS per-user install without administrator rights, with a folder choice and a Start-menu shortcut;
   - keeping app data on uninstall, with removal as an opt-in;
   - executables in `resources/bin`, outside the archive;
   - leaving `app/vendor/` out of the package;
   - applying fuses, through the builder or `@electron/fuses`;
   - whether a DMG can be built on Windows;
   - how a packaged Electron 45 build treats `--remote-debugging-port`.
2. **Packaging configuration** (DEC-028):
   - electron-builder 26.x, NSIS target, per-user;
   - files from `out/`; output to `release/`, which is already git-ignored;
   - `resources/bin/` reserved for the DEV-033 build;
   - a `package:win` script.

   The version stays 0.x, and the build is labelled unsigned (DEPLOYMENT §6; RELEASE_PROCESS §1).
3. **Fuses** as proposed in SECURITY §14 item 2, applied at package time, before any signing.
4. **A packaged smoke test.** It checks that:
   - the installed app starts and creates its app data;
   - a second launch focuses the first (`index.ts:79`);
   - no Reload or DevTools keystroke works (§14 item 7);
   - remote debugging is refused or ignored (§14 item 8);
   - the pre-export check blocks with "No H.264 encoder is available" (DEC-044 item 2).

   It is automated if research shows Playwright can drive the packaged app. Otherwise it is a scripted manual checklist with screenshots.
5. **Install tests (TC-004)** on a clean Windows 11 environment (Needs approval 5), installing build N and then N+1:
   - DEPLOYMENT §10 steps 1, 3, 4 and 5;
   - step 2 without a model;
   - step 6 does not apply while builds are unsigned.
6. **A dry run of the release checklist (DEV-151):**
   - every item of RELEASE_PROCESS §3 and §6, and of SECURITY §14 items 1 to 8, is marked PASS, FAIL, BLOCKED (with its blocker) or NOT_RUN;
   - third-party notices are generated from the shipped packages, for review (LIC-02);
   - a dependency audit runs (SR-38), if you approve the tool;
   - a CHANGELOG entry is written for the alpha.
7. **Docs:**
   - the task records and evidence, and TASKS.md;
   - the electron-builder row in DEPENDENCIES;
   - a DEC-028 note (the Windows packaging part of TE-08 has run);
   - notes in DEPLOYMENT, TEST_PLAN and SECURITY §14;
   - an M9 report, INDEX, and the "Current stage" in CLAUDE.md.

**Stage 1 status (2026-12-16).** The commits are on `chore/m9-release-readiness`.
- **Steps 1 to 3:** done.
- **Step 4, packaged smoke test:** the script is written (`app/scripts/smoke-packaged.mjs`). An earlier build passed 10 of 10 checks.
  - **BLOCKED** for the current build, with the security-review fixes: the owner does not want the app window opened on the development PC (2026-12-16), so these steps wait until the owner names another Windows 11 machine or a virtual machine (M9_PLAN Needs approval 5).
- **Step 5, install tests (TC-004): BLOCKED** for the same reason.
- **Desktop tests** (`test:e2e`) after the stage-1 code change: **BLOCKED** on the development PC for the same reason.
- **Allowed on the development PC:** building and packaging without starting the app (`build`, `package:win`), `check` and `test`.
- **Step 6:** approved by the owner on 2026-12-16 ("approve DEV-151 and start the release-checklist dry run"). The dry run is recorded in [DEV-151](DEV-151.md): 28 items, 5 PASS, 3 FAIL, 16 BLOCKED, 2 NOT_RUN and 2 NOT_APPLICABLE. The owner chose `pnpm audit` for the dependency audit (SR-38): the production packages have no advisories. DEV-151 was approved as completed on 2026-12-16; its BLOCKED rows stay open.
- **Step 7:** in progress. The M9 report, INDEX and CLAUDE.md wait for the end of stage 1.

**Stage 2: after your decisions.** This approval does not cover it; it gets its own plan.

**M9 scope change (2026-12-19, owner).** The owner runs the app only on their own Mac and does not release it. DEV-150 is CANCELLED and its Windows part is closed (B-05, the Windows smoke test and TC-004 are not needed); DEV-033 and DEV-034 are descoped to local-Mac-only (no signing, notarization, Apple account, legal review or source hosting). What was built stays: the unsigned macOS DMG build, its packaged smoke test and the macOS LGPL FFmpeg. The stage-1 and stage-2 steps above that name Windows, signing or release are no longer planned; they return only if the owner decides to release. See [DEV-150](DEV-150.md), [DEV-033](DEV-033.md) and [DEV-034](DEV-034.md).
- **DEV-033:** the LGPL FFmpeg in `resources/bin` for each platform, its encoders, and the legal review.
- **Windows signing** (SR-51, PQ-05), applied after the fuses, to the installer and every bundled executable.
- **macOS:** a DMG with a Developer ID, hardened runtime and notarization (SR-48, DEV-034), built on a Mac; SYS-11 AC3.
- **The scenario recorded** on each platform and tier available, with the shipped FFmpeg and no outbound request (SR-32); per-tier performance targets (DEV-031).
- **The release checklist passes in full,** which hands over to Phase 10 (RELEASE_PROCESS §2, release candidate).

**Option B: the Must gaps first, then M9.**
- First a milestone for conflict 1: DEV-055, DEV-056, DEV-058, DEV-061, the rest of DEV-059 and DEV-110, and the PARTIAL criteria. Then M9 as above.
- This follows M8_PLAN's recommendation, but it delays the first packaging run.

**Option C: both in parallel.**
- Stage 1 runs in one worktree and the Must gaps in another session.
- Their code barely overlaps: packaging configuration and `scripts/` against renderer screens.
- Both edit TASKS.md, INDEX and CLAUDE.md, so merges need care (AGENT_ROUTING rule 3: two sessions must not edit the same file).

**Why A:**
- Packaging is the only MVP area that has never run (TE-08 NOT_RUN; TECH_STACK §16).
- DEC-028 needs its Windows packaging part to be accepted.
- This machine matches the minimum tier, so the risk can be measured now.
- Windows-only failures found late are an open M8 risk (M8 report §11).

## Security

- **New in stage 1:** fuses; a packaged build without DevTools; an installer that writes per-user. No new IPC channel or child process.
- **Nothing from the developer machine ships:**
  - `app/vendor/` (the development FFmpeg), the tests, the desktop tests and the fixtures are left out;
  - the package's file list is recorded in the evidence and checked.
- **Unsigned builds** are internal alpha only, labelled so (DEPLOYMENT §6), and never published.
- **The dependency audit** may query the package registry from the development machine (NOT VERIFIED for the chosen tool). The app itself makes no request.
- **Reviews:**
  - security: fuses, the package file list, the packaged-build checks;
  - QA: the install tests and the smoke test;
  - architecture: the DEC-028 configuration.

## Not in stage 1

- Signing, notarization, the LGPL FFmpeg, macOS packaging, the scenario on installed builds, tier measurements (all stage 2).
- Any in-app update check or updater. PQ-04 recommends manual download (DEPLOYMENT §5).
- The Must gaps of conflict 1 (option B or C).
- Publishing anything (PQ-06); choosing the app's licence (LIC-01, PQ-03).

## Criteria expected to stay open after stage 1

- **SYS-11:** AC1 met only for an unsigned build; AC2 met without models; AC3 not started.
- **MS-11 exit:** met on this machine only if you name it as B-05 and approve the clean environment.
- **DEV-150's "done when":** not met, because the scenario, both tiers, DEV-033 and signing are still open. DEV-150 stays In progress after stage 1.

## Files to change (stage 1)

- **`app/package.json`:** electron-builder, pinned, and a `package:win` script.
- **`app/electron-builder.yml`** (new), or a `build` block in `package.json`: targets, files, extra resources, NSIS options, fuses.
- **`app/build/`** (new, if needed): installer resources such as the icon (conflict 7).
- **`app/scripts/`** (new files):
  - a fuse hook, if the builder does not apply fuses itself;
  - a notices generator that reads the shipped packages' licence files, with no new dependency.
- **`app/src/main/index.ts`:** only if research shows a packaged build needs an explicit guard against remote debugging.
- **`app/e2e/` or `app/test/`:** the packaged smoke test.
- **Docs:** as in stage 1 step 7, plus `docs/05-development/evidence/DEV-150.json` and `DEV-151.json`.

## Dependencies to install

- **electron-builder 26.x.** DEPENDENCIES lists 26.18.0, MIT, Not approved. The version is re-checked during research before it is pinned.
- **Possibly `@electron/fuses`,** if electron-builder cannot set fuses itself (stage 1 step 1). Asked for separately.
- **A dependency-audit tool,** only if the package manager's own audit is not enough (SR-38 leaves the tool open).

Nothing is installed until you approve. `pnpm install` in the new worktree only restores the lockfile.

## Risks

- **Packaging behaviour is unverified** (DEPLOYMENT §1). Research may change the configuration.
- **Fuses may break** the app's process spawning (`runAsNode`) or the test harness (`nodeCliInspect`) (SECURITY §14 item 2).
- **A clean Windows environment** may need Windows Sandbox, which means turning on a Windows feature (a settings change on this machine), or a virtual machine.
- **SmartScreen will warn** on unsigned installers (TECH_STACK §3, code signing). This is expected for an alpha.
- **The worktree needs its own development FFmpeg** in `app/vendor/ffmpeg/bin`, which is git-ignored (DEC-044 note). Without it, the export tests there fail.
- **The installer's size is unknown** (DEPLOYMENT §2). TE-08 measured the unpacked runtime at 259 MB (`experiments/desktop-foundation/README.md:22`).

## Verification

| Check | Command |
|---|---|
| Type check, import rules, unit and component tests | `pnpm -C app check` |
| Build and desktop tests (unpackaged) | `pnpm -C app build && pnpm -C app test:e2e` |
| Package | `pnpm -C app package:win` (new) |
| Packaged smoke test | the new test, or the checklist (stage 1 step 4) |
| Install tests | the TC-004 checklist, with screenshots and folder listings |
| Release-checklist dry run | the per-item table in the DEV-151 evidence |
| Task records and completion | `python scripts/harness/validate_task.py` on each record; `python scripts/harness/check_completion.py` |
| Docs and design baseline | `python tools/docs/check_docs.py`; `python design/tools/verify/verify_package.py --no-write` |

## Needs approval

1. **Scope:** option A (recommended), B or C.
2. **New ID:** DEV-151, release-checklist readiness (RELEASE_PROCESS §3 and §6; SECURITY §14 items 1 to 8), added to TASKS.md.
3. **Waivers for stage 1:** DEV-033, DEV-034 and the rest of DEV-110 as dependencies of DEV-150. They stay required to complete DEV-150.
4. **Dependency:** install electron-builder 26.x as a dev dependency in `app/`, with the exact version pinned after research. The audit tool is asked for separately, if one is needed.
5. **B-05 and a clean environment:**
   - name this machine as the minimum-tier Windows machine (specification above);
   - choose the clean Windows 11 environment for TC-004: Windows Sandbox (turning on a Windows feature here), a virtual machine, or another machine.
   - **Note (2026-12-16):** the owner does not want the app window opened on the development PC during testing. The packaged smoke test, TC-004 and any B-05 check that opens the app therefore need another machine, or a virtual machine or CI runner the owner names.
6. **PQ-04:** no in-app update check in the first release; updates are installed by downloading the next installer (DEPLOYMENT §5). Recommended: yes.
7. **The SYS-11 AC2 reading (conflict 4):** test with settings, recent projects, export history and a project; models once MS-08 ships. Recommended: yes.
8. **App icon (conflict 7):** Electron's default icon for unsigned alpha builds now, and a design decision on the release icon later (recommended); or you supply an icon.
9. **Stage 2 inputs.** These don't need deciding today, but they set the timeline:
   - PQ-05, the signing route;
   - DEV-034: the Apple developer account, the macOS minimum hardware and the Mac shortcuts, and whether a Mac is available;
   - DEV-033: where the FFmpeg build comes from, and who does the legal review;
   - B-06; PQ-06, where releases are published;
   - LIC-01 and PQ-03, before any public build.
10. **Branch and commits:** `chore/m9-release-readiness` from `main` at `14a0db3`, in its own worktree because another session is using the main checkout. A commit after each step, then a push and pull request when stage 1 is ready.

## Change history

| Date | Change |
|---|---|
| 2026-12-16 | Created (M9, task plan), outside the repository while another session uses the main checkout |
| 2026-12-16 | Approved by the owner: option A, the stage-1 waivers and electron-builder; moved into the repository on `chore/m9-release-readiness` |
| 2026-12-16 | Needs approval 5: note that tests opening the app window do not run on the development PC |
| 2026-12-16 | Stage 1 status: steps 1 to 3 done; the smoke test of the current build, TC-004 and the desktop tests BLOCKED until another Windows machine or a virtual machine is named |
| 2026-12-16 | Needs approval 2 approved (DEV-151); stage 1 step 6: the dry run recorded |
| 2026-12-16 | Stage 1 step 6: dry-run totals updated after the DEV-151 review |
| 2026-12-16 | Stage 1 step 6 done: DEV-151 approved as completed |
| 2026-12-19 | Scope change: DEV-150 cancelled, DEV-033 and DEV-034 descoped to local-Mac-only by the owner |
