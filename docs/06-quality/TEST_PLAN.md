# Test plan

How MotionStudio AI is tested: the test levels, the environments and hardware tiers, the test data, the manual passes, and where the evidence goes. Which test checks which criterion is in [ACCEPTANCE_CRITERIA.md](ACCEPTANCE_CRITERIA.md); performance targets are in [PERFORMANCE.md](PERFORMANCE.md).

- **Status:** PROPOSED. Written in Phase 5, Stage H. No test exists yet.
- **Responsible role:** QA Engineer · **Approver:** project owner · **Date:** 2026-12-11
- **Readers:** developers and reviewers, and whoever signs off a milestone or a release.
- **Related:** [CODING_STANDARDS.md](../05-development/CODING_STANDARDS.md) §9 · [MVP_SCOPE.md](../01-product/MVP_SCOPE.md) §4 · [POC_PLAN.md](../05-development/POC_PLAN.md) · [SECURITY.md](SECURITY.md) §13 · [RELEASE_PROCESS.md](../07-operations/RELEASE_PROCESS.md) §3 · DEC-004

## 1. Principles

- **A criterion passes only with evidence** (CLAUDE.md). A test that was not run is reported as not run.
- **Automated tests are named by criterion ID** (DEC-004; CODING_STANDARDS §9): a test for REQ-10 AC2 starts with `REQ-10 AC2`, and one for a feature criterion with the feature ID and number (for example `PROJ-04 c2`). There is no separate inventory of automated tests: the criterion ID is the link.
- **TC-xxx IDs are only for cases that do not belong to one criterion:** scenario runs, manual passes, install tests, network monitoring and similar (§5).
- **Tests are deterministic.** Clocks, random sources, file systems and sidecars are injectable; no test calls the network; AI tests use recorded fixtures, and live-model tests are a separate opt-in suite (CODING_STANDARDS §9).
- **Simulated is labelled.** A feature that is simulated or preview-only never counts as passing a criterion.

## 2. Test levels

| Level | Tool (candidate) | What it covers | Runs on |
|---|---|---|---|
| Unit | Vitest | Domain logic: evaluation, easing, time base, commands and undo, schemas, validators, the scheduler, the 19 prototype scenarios (TE-01) | Any developer machine |
| Integration | Vitest, with real files and stub processes | Main-process services: IPC pipeline (IPC_SPEC §13), saves and recovery, import probing, the sidecar contract with a stub sidecar (API_SPEC §7), FFmpeg arguments | Windows for file-system and process behaviour |
| End-to-end | Playwright against the built app (Electron support is experimental; TE-08) | User flows and screen-level criteria | Windows, both tiers |
| Visual | Playwright screenshots compared with `design/screenshots/` | Each screen against its approved render (CLAUDE.md) | Windows |
| Golden frames | Renders compared pixel by pixel | Preview and export parity (REQ-07 AC2, NFR-06, TE-14) | Each tier, same machine for both renders |
| Performance | Benchmark scripts | PERF-01 to PERF-16 | Both tiers |
| Manual | People, with a written procedure | Screen readers, native readers, listening tests, usability checks (§5) | Windows, both tiers where relevant |

## 3. Environments

| Environment | Purpose | Status |
|---|---|---|
| Minimum tier: Windows 11 x64, Intel Core i7-1355U class, integrated graphics, 16 GB RAM | Every Must feature, performance, install tests | No machine confirmed (B-05) |
| Recommended tier: Windows 11 x64, NVIDIA GPU with 8 GB VRAM | Every Must feature; gated AI features; REQ-07 AC1 | No machine confirmed (B-06) |
| Clean Windows 11 machine or virtual machine | Install, update and uninstall (TC-004) | To be set up |
| Developer machines (any OS) | Unit tests only; results from them do not count as tier evidence | Available |

- **Continuous integration** is not set up. When it is, it runs the unit, integration and documentation checks on every push; end-to-end, visual and performance tests stay on the tier machines.
- **Each recorded run states** the machine, operating system build, app build and versions, as PERFORMANCE §5 requires.

## 4. Test data

| Data | Used for | Source |
|---|---|---|
| Seed fixture from the demo data | Store and screen tests | DEC-005; waits on DQ-01 and DQ-02 (B-03) |
| Fixture pack: background, two cut-out characters, two English WAV lines, an unsupported file, Khmer and Korean lines | The end-to-end scenario, renderer, audio and lip-sync tests | DEV-002 (MR-10) |
| Evaluation sets: TE-04 prompt set, TE-06 20-image set, hand-labelled mouth cues | AI gates and AI output validation | DEV-007, DEV-009 |
| The 10× project | Scale tests | Generated in TE-02 |
| Hostile files: renamed, truncated, huge-dimension and corrupt media; malformed project files; hostile AI plans | Security tests | [SECURITY.md](SECURITY.md) §13 |

The repository is public, so test data contains no personal data, and every file's licence allows committing it.

## 5. Test cases outside single criteria

| ID | Case | Procedure | Evidence | Checks |
|---|---|---|---|---|
| TC-001 | **End-to-end scenario**, once per tier | The 12 steps of [MVP_SCOPE.md](../01-product/MVP_SCOPE.md) §4 with the fixture pack | Screenshots per step, logs, the exported MP4 and its `ffprobe` report | The MVP as a whole; milestone exits run the steps their features allow (ROADMAP §3) |
| TC-002 | **Screen readers** | Windows Narrator and NVDA, four tasks: create a project, import an image, add a keyframe, export ([DESIGN_SYSTEM.md](../02-design/DESIGN_SYSTEM.md) §7) | A written log of what was announced, with problems found | NFR-08; REQ-06 AC3 |
| TC-003 | **Khmer and Korean text** | A native reader checks the interface, the canvas and an exported frame against reference images | The reference images, the frames, the reader's notes | NFR-09; SYS-06; scenario step 4 |
| TC-004 | **Install, update, uninstall** | [DEPLOYMENT.md](../07-operations/DEPLOYMENT.md) §10 on a clean machine | A checklist with screenshots and folder listings | NFR-12; release item 7 |
| TC-005 | **Network monitoring** in "Local only" mode | Run TC-001 with outbound traffic captured; only user-started downloads may appear | The capture summary | NFR-07; REQ-08 AC1; SR-32 |
| TC-006 | **Fault injection on save** | Disk full, read-only folder, file locked by another program, forced kill during save and during autosave | Test output; the files left on disk | NFR-05; REQ-10 AC2 and AC4; TE-10 |
| TC-007 | **AI output validation** | The fixed prompt set through the AI Director; every plan validated against the command schema | The share of valid plans, with the failures and reasons | The PRODUCT_VISION metric; AI-01 (Should) |
| TC-008 | **Listening tests** | Agreed raters score the fixture lines per language, as agreed before TE-05 | The ratings sheet | VOICE gates (MVP_SCOPE §5) |
| TC-009 | **Migration** | Projects saved by the previous release open, migrate and are backed up first | Before and after files | Release item 8 |
| TC-010 | **Keyboard-only pass** | Every Must task done without a pointer | A written log | NFR-08 |

## 6. Entry and exit

- **A milestone's tests start** when its features are code-complete and its unit and integration tests pass.
- **A milestone exits** under [ROADMAP.md](../05-development/ROADMAP.md) §3: every criterion of its features passes with evidence, its scenario steps pass on both tiers, and the checks pass.
- **A release** needs the full checklist ([RELEASE_PROCESS.md](../07-operations/RELEASE_PROCESS.md) §3), including TC-001 to TC-005 and TC-009 on the release build.

## 7. Evidence

- **What is kept:** test reports, the exported files' `ffprobe` reports, screenshots, benchmark summaries, manual-pass logs.
- **Where:** a summary per milestone in the repository, under `docs/06-quality/evidence/` (created with the first evidence). Large files (videos, captures, raw logs) stay in an ignored local folder unless the owner approves committing them, as in [POC_PLAN.md](../05-development/POC_PLAN.md) §8.
- **What evidence must not contain:** personal data, user or host names, absolute local paths, or credentials, because the repository is public.

## 8. Defects

- A failing criterion is a defect against its REQ or feature ID.
- Defects that ship are recorded as known issues (KI-xx) in [KNOWN_ISSUES.md](../08-decisions/KNOWN_ISSUES.md), with their impact and workaround.
- A defect never closes by changing a criterion; a criterion changes only with the owner's approval in the document that owns it.

## 9. Open questions

| ID | Question | Recommendation | Owner |
|---|---|---|---|
| Q-01 | How deep is manual accessibility testing (PRD §7, NFR-08)? | TC-002's four tasks at each milestone that adds a screen, plus TC-010 at release | Owner |
| Q-02 | Who are the native Khmer and Korean readers and listeners (TC-003, TC-008)? | Name them before TE-03 and TE-05 | Owner |
| Q-03 | Which network capture tool is used for TC-005? | Choose with the tooling dependencies (not researched) | Developer, with owner approval |

## 10. Phase 8: testing architecture for production (2026-12-12)

| Level | Tool | Owner of the tests | Starts in | Evidence |
|---|---|---|---|---|
| Unit (pure `src/shared/`) | Vitest | The task that writes the module | M0 | Test output in the task's evidence file |
| Schema and contract | Vitest + zod; fixtures from `experiments/contracts/` | DEV-041 | M0 | Valid fixtures pass; each mutation fails for its rule; a negative control proves the tests can fail |
| IPC security | Vitest (handlers) + Playwright (Electron) | DEV-042 | M0 | IPC_SPEC §13 list; sender, schema and grant refusals |
| Persistence, migration, recovery | Vitest with forced kills (TE-10 harness) | DEV-044, DEV-070 | M1 | 50 forced kills, 0 corrupt files, per platform |
| Animation determinism | Vitest: random, reverse and repeated seeks equal sequential evaluation (TE-01) | DEV-046 | M1 | Equality, not tolerance |
| Renderer and parity | Playwright: preview window and export window frames identical; fast-motion frames (PF-16) | DEV-049 | M1 | Pixel difference 0 before encoding |
| Audio sync | Click and flash track in the MP4 (TE-11) | DEV-047, DEV-049 | M1 | Within ±1 frame (PERF-07) |
| Export verification | ffprobe on the output: size, rate, frames, codecs, duration | DEV-049 | M1 | Probe JSON saved with the evidence |
| UI and end-to-end | Playwright; screenshot comparison with `design/screenshots/` | DEV-055 onward | M0 | Screens compared; accessibility pass (FR-18) |
| Performance | The PERFORMANCE §5 method | Each milestone exit | M1 | Recorded values per platform (PERFORMANCE §8) |
| Packaging | Clean install, update, uninstall; Gatekeeper on macOS | DEV-150 | M9 | Per platform |

- **Mocked versus real AI:** no AI runs in the MVP. When a gated feature returns, mocked-provider tests check mechanics and a separate gate run with the real model checks quality; the two are never reported as one result.
- **Human review:** voice and lip-sync quality (when they return), Khmer and Korean text rendering (a native reader, scenario step 4) and subtitle readability.
- **Quality gates:** the harness gates G1 to G7 ([QUALITY_GATES.md](../05-development/harness/QUALITY_GATES.md)) plus, from M0, type check, lint, unit and contract tests, the import-rule script (DEC-037), `check_docs.py` and `verify_package.py --no-write`.
- **Regression policy:** a fixed defect gets a test that failed before the fix; Phase 7 readings are the performance baseline.
- **Not possible until production code exists:** build, packaging, end-to-end and every per-tier test. Phase 8 ran only the contract tests.

---

## 11. M9 stage 2a: packaged macOS build (2026-12-19)

- **Packaged smoke test:** `app/scripts/smoke-packaged.mjs` runs on macOS as well as Windows. On macOS S4 (the window screenshot) is recorded as SKIP, and S6c checks that no port opens. Run on the owner's Mac, which is not a clean machine: 16 passed, 0 failed, 1 skipped.
- **TC-004 on macOS:** run in part, in a scratch folder (DEPLOYMENT §15 lists each step as covered, partly covered or not covered). Gatekeeper's first-launch check needs a downloaded DMG with a quarantine attribute and is not covered.
- **The scenario (TC-001) on a packaged build cannot run yet:** Playwright cannot drive a build with the `nodeCliInspect` fuse off, and the packaged build has no FFmpeg until DEV-033. It needs another driver or the shipped FFmpeg.

## Change history

| Date | Change |
|---|---|
| 2026-12-11 | Placeholder created in Phase 5 (owner-approved) |
| 2026-12-11 | Written in Phase 5, Stage H: principles, test levels, environments, test data, TC-001 to TC-010, entry and exit, evidence, defects and open questions |
| 2026-12-11 | Stage J: KNOWN_ISSUES linked |
| 2026-12-12 | Phase 8: §10 testing architecture for production |
| 2026-12-18 | DEV-162: TC-001 recorded on the owner's Mac (`MS_SCENARIO_OUT`: screenshots, MP4, ffprobe, log kept outside the repository); TC-005 captured in two layers (in-app observers; `nettop` once a second, with a live positive control); the limits are in [DEV-162.json](../05-development/evidence/DEV-162.json) |
| 2026-12-19 | M9 stage 2a: §11, the packaged macOS smoke test, TC-004 in part, and why TC-001 cannot run on a packaged build yet |
| 2026-12-19 | TC-001 re-run on the development build (13 of 13) and the installed build checked by script; TC-001 on the installed build still not run (DEPLOYMENT §15.1) |
