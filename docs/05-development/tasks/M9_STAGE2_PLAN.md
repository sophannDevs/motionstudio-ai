# Plan · M9 stage 2 (signed builds, LGPL FFmpeg, macOS packaging, scenario on installed builds)

- **Status:** APPROVED by the owner, 2026-12-19 ("do the recommend above for me"): the recommended answer (a) to each of Needs approval 1 to 4 and 6. Question 5 (the inputs) is not answered and does not block 2a. Each commit, push and merge is asked for when due.
- **Date:** 2026-12-19 · **Planned from:** `main` at `902af82` (MG-2 exit signed, DEV-051 Done); branch `chore/m9-release-stage-2` created from `main` at `b8e9202` (one later commit, the DEV-065 plan), in its own worktree.
- **Brief:** "start the next step, M9 stage 2". M9_PLAN gave stage 2 in outline only and said it "gets its own plan" (`docs/05-development/tasks/M9_PLAN.md:125`).
- **Tasks:** DEV-150 (IN_PROGRESS, stage 1 built), DEV-033 and DEV-034 (both required to complete DEV-150; stage 1 waived them, `DEV-150.md:14`). No new ID needed. DEV-031 (tier targets) and DEV-065 (SR-49 grant) are related and stay separate.
- **Where this plan was written:** outside the repository, because another session is using the main checkout (a different branch with uncommitted edits); moved here once approved, as M9_PLAN was.

## Context loaded

- **Approved:** M9_PLAN stage 2 list (`M9_PLAN.md:125-132`); DEV-150 (`DEV-150.md:24-49`); owner answers D1 to D9 (`RELEASE_TESTING_READINESS_REPORT.md:436-470`): D5 is the owner's Mac, B-05 stays unnamed, D4 builds the SR-49 grant (DEV-065) and the release stays blocked until it is Done.
- **Task rows:** DEV-033 "Research done 2026-12-16; no build or experiment has run; the legal review has not started"; DEV-034 "Not started"; DEV-031 "Blocked (B-05, B-06)" (`TASKS.md:61,63,64`).
- **Open conditions:** DEV-033, DEV-034, B-05, B-06 and SR-51 before release (`CLAUDE.md`).
- **Release gate:** RELEASE_PROCESS §2 and §3. A release candidate needs the §3 checklist to pass in full.
- **Not read for this plan:** DEC-028, DEC-029 and DEC-032 text, TECH_STACK §7.1, LICENSES §10, DEPLOYMENT, SECURITY SR-48 and SR-51. Each is read before its step starts. Their statuses are PROPOSED unless the decision log says otherwise (NOT VERIFIED here).

## Readiness (Gate 1)

**NOT READY to build the whole of stage 2. READY WITH CONDITIONS for a first slice (2a).**
- Every item in M9_PLAN Needs approval 9 is still open: PQ-05 (signing route), DEV-034 (Apple account, macOS minimum hardware, Mac shortcuts, whether a Mac is available), DEV-033 (FFmpeg source, legal reviewer), PQ-06 (where releases are published), B-06, and LIC-01 and PQ-03 (before any public build).
- Windows signing, notarization and the Windows halves need things this session cannot supply: a certificate, an Apple account, a named Windows machine (B-05), an Intel-tier machine (B-06).
- **The stage cannot reach "the release checklist passes in full" now.** That depends on B-05, B-06, SR-51, DEV-065 and the legal review. This plan says so up front instead of promising it.

## Scope

### 2a · Runs now, on the owner's Mac (D5), no new input beyond approval
1. **macOS packaging, unsigned:** an electron-builder DMG on the Mac, using the stage-1 configuration (electron-builder is already approved; no new package). Fuses and the package file list checked as in stage 1.
2. **The stage-1 BLOCKED checks, run on the Mac for the macOS build:** the packaged smoke test (`app/scripts/smoke-packaged.mjs`), TC-004 install, update-in-place and uninstall with user data kept, and the desktop tests. The Windows halves stay BLOCKED (B-05).
3. **The scenario on the installed macOS build,** recorded with network monitoring, as DEV-162 did on the dev build (SR-32). Needs the shipped FFmpeg: with the development FFmpeg, it is recorded as "development FFmpeg" and not as a stage-2 pass.
4. **DEV-033, research slice only:** pick the candidate LGPL FFmpeg sources from TECH_STACK §7.1 and LICENSES §10 and list the encoders each Must preset needs. **No download, build or install** (those are 2b).
5. **Docs:** records and evidence for DEV-150, DEV-033 and DEV-034; TASKS.md; a DEC-028 and DEC-029 note; DEPLOYMENT, TEST_PLAN and SECURITY §14 notes; a stage-2 status note in the M9 plan.

### 2b · After the owner's inputs (separate approval each)
- **DEV-033:** obtain or build the LGPL FFmpeg for macOS (and Windows with B-05), check every Must preset with the platform encoder, and record the legal review (the owner or the named reviewer).
- **DEV-034:** record the macOS minimum hardware, the Apple account decision and the shortcut mapping in MVP_SCOPE and DEC-032.
- **macOS signing and notarization** (Developer ID, hardened runtime; SR-48, SYS-11 AC3) once the Apple account exists.
- **Windows signing** (SR-51, PQ-05) once the route and certificate exist; applied after the fuses, to the installer and every bundled executable.

### 2c · Needs a machine
- The Windows installer checks and scenario run (B-05); per-tier performance targets (DEV-031, B-05, B-06); the release checklist in full, then the hand-over to Phase 10.

## Not in stage 2

- Any in-app updater (PQ-04: manual download).
- Publishing (PQ-06) and choosing the app's licence (LIC-01, PQ-03).
- DEV-065 (SR-49 grant): its own task, but a release blocker.
- Model packs and the Models tab (MS-08).
- Phase 10 testing.

## Criteria expected to stay open after 2a

- **SYS-11:** AC1 unsigned only; AC3 (macOS signing and notarization) not started until 2b.
- **EXPORT-01 AC2** (software encoder): DEV-033, 2b.
- **SR-51, SR-48:** open until signing exists.
- **Every Windows check:** B-05. **Tier targets:** B-06.

## Files to change (2a)

| Area | Files |
|---|---|
| Packaging | electron-builder configuration and `app/scripts/` (macOS target, if the stage-1 configuration lacks it; to be read first) |
| Tests | the packaged smoke test and TC-004 for macOS; a recorded run, results kept outside the repository |
| Docs | DEV-150, DEV-033 and DEV-034 records and evidence; TASKS.md; M9_PLAN status note; DECISION_LOG notes on DEC-028 and DEC-029 (dated notes, no status change); DEPLOYMENT; TEST_PLAN; SECURITY §14; INDEX; the stage-2 report; the CLAUDE.md stage line at the end |

## Dependencies to install (needs your approval, none done)

- **2a:** none expected. electron-builder is approved and installed from stage 1 (NOT VERIFIED on the Mac: it must be in the locked packages, as the e2e run showed for Electron).
- **2b:** FFmpeg build tools or a prebuilt LGPL FFmpeg (a download); Apple notarization tooling comes with Xcode command line tools (NOT VERIFIED which are installed); a signing certificate tool for Windows. Each is asked for when due.

## Security

- **Secrets:** certificates, Apple credentials and notarization passwords never enter the repository, the evidence files or this session. Signing runs from the owner's machine with credentials in the OS keychain or a CI secret store, which is a decision for the owner (question 4).
- **Bundled binaries:** every executable in the installer is signed, and the file list is checked as in stage 1. No development FFmpeg ships (`app/vendor/` stays out).
- **No outbound request** from the app: the scenario run keeps the `nettop` check.
- **Reviews:** security-reviewer (signing flow, hardened runtime entitlements, fuses, secrets handling); system-architect (DEC-028 and DEC-029 notes); qa-engineer (install tests, smoke test, evidence); tech-research (electron-builder macOS target, notarization and LGPL FFmpeg facts, before any is stated in a document).

## Risks

- **A third exit with conditions.** Stage 2 cannot pass in full without B-05, B-06, a certificate and an Apple account. The honest result of 2a is "macOS unsigned build installed and the scenario recorded on it", with the rest listed.
- **The legal review** (DEV-033) has no owner or date; it can block release.
- **Cost and account lead time:** an Apple Developer account and a Windows certificate cost money and take time to obtain (NOT VERIFIED: price and lead time; to be checked with tech-research when you decide).
- **Shared tree:** another session is on `fix/voice-reference-consent`; stage 2 work runs in its own worktree to avoid mixing.
- **Stage-1 e2e flake:** one unidentified e2e failure in three runs (MG-2) could affect the installed-build runs; a failure there is reported, not retried until it passes.

## Verification (run from `app/`, each command alone)

| Check | Command |
|---|---|
| Type check | `node node_modules/typescript/bin/tsc -p tsconfig.{shared,node,web,e2e}.json --noEmit` |
| Import rules | `node scripts/check-imports.mjs` |
| Unit and dom | `node node_modules/vitest/vitest.mjs run --project unit --project dom` |
| Build | `node node_modules/electron-vite/bin/electron-vite.js build` |
| e2e | `node node_modules/vitest/vitest.mjs run --project e2e` |
| Package, packaged smoke test, TC-004 | the stage-1 scripts, for the macOS target (names read first) |
| Records and docs | `validate_task.py`, `run_gates.py --write` (before manual evidence), `check_completion.py`, `tools/docs/check_docs.py`, `check_ids.py`, `check_index.py`, `verify_package.py --no-write` |

## Needs your approval (recommended answer first)

1. **Scope now:** (a) approve 2a only, then ask again for each 2b item as its input arrives (recommended); (b) approve the whole of stage 2 and wait for every input; (c) hold stage 2 until PQ-05 and DEV-034 are decided.
2. **Branch:** (a) `chore/m9-release-stage-2` from `main` at `902af82`, in its own worktree, because another session is using the main checkout (recommended); (b) another branch name.
3. **DEV-033 and DEV-034 as waived dependencies of DEV-150:** (a) keep the stage-1 waiver for 2a, since 2a does not complete DEV-150 (recommended); (b) remove it now.
4. **Signing credentials (before 2b):** (a) the owner signs on their own machine and no credential reaches this session or the repository (recommended); (b) a CI secret store, which needs its own plan.
5. **Inputs, whenever you can answer:** PQ-05 the Windows signing route; DEV-034 the Apple developer account, the macOS minimum hardware and the Mac shortcuts; DEV-033 the FFmpeg source and who does the legal review; PQ-06 where releases are published; LIC-01 and PQ-03 before any public build; whether the Mac is also the macOS minimum tier.
6. **Reviews:** (a) security-reviewer, system-architect, qa-engineer and tech-research as listed (recommended); (b) fewer.

## Change history

| Date | Change |
|---|---|
| 2026-12-19 | Drafted outside the repository for M9 stage 2 after the MG-2 exit; awaiting the owner's approval |
| 2026-12-19 | Approved by the owner with the recommended answers (2a only, own worktree, waiver kept, owner signs on their machine, four reviews); moved into the repository on `chore/m9-release-stage-2` |
| 2026-12-19 | Stage 2a status: items 1, 2 and 5 partly met; item 3 (the scenario on the installed build) not run (Playwright cannot drive the packaged build; no FFmpeg until DEV-033); item 4 not started; reviews done, see DEV-150 Progress and DEPLOYMENT §15 |
