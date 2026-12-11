# Decision log

Engineering decisions for the MotionStudio AI production build. Each entry records the context, the proposal, the alternatives considered, the consequences and what must be validated before the decision can be accepted.

- **Scope.** Engineering decisions: architecture, tooling, testing, data and process. Decisions that change the approved design stay in `design/docs/`, as [CLAUDE.md](../../CLAUDE.md) requires (see INIT-09 in the [initialization report](../PROJECT_INITIALIZATION_REPORT.md)).
- **How a decision changes status.** A PROPOSED decision becomes ACCEPTED only when (1) the validation listed in its entry has been done and (2) the project owner approves it. Accepted decisions are not edited: a new entry supersedes them.
- **Proposed by:** Claude Code (AI assistant), 2026-12-11, after reading the design handoff. **Approver:** project owner.

| Status | Meaning |
|---|---|
| PROPOSED | Recorded for discussion; not validated, not approved |
| ACCEPTED | Validated and approved; implementation may rely on it |
| REJECTED | Considered and turned down (reason recorded) |
| SUPERSEDED | Replaced by a later entry (linked) |
| DEFERRED | Postponed to a named stage |

## Index

| ID | Decision | Status | Owner's position | Validated in |
|---|---|---|---|---|
| [DEC-001](#dec-001--electron-application-setup) | Electron application setup | PROPOSED | Not yet reviewed | Technical proof of concept |
| [DEC-002](#dec-002--shared-application-state) | Shared application state | PROPOSED | Not yet reviewed | Technical proof of concept |
| [DEC-003](#dec-003--development-only-state-lab) | Development-only State Lab | PROPOSED | Agreed in principle (2026-12-11) | Proof of concept; first REQ-01 review |
| [DEC-004](#dec-004--acceptance-testing-strategy) | Acceptance testing strategy | PROPOSED | Agreed in principle (2026-12-11) | Proof of concept |
| [DEC-005](#dec-005--demo-data-consolidation) | Demo data consolidation | PROPOSED | Agreed in principle (2026-12-11) | Prototype assessment |
| [DEC-006](#dec-006--git-branching-strategy) | Git branching strategy | PROPOSED | Agreed in principle (2026-12-11) | Owner review |
| [DEC-007](#dec-007--prototype-reuse-policy) | Prototype reuse policy | PROPOSED | Not yet reviewed | TE-01 |
| [DEC-008](#dec-008--stage-renderer-chosen-by-experiment) | Stage renderer chosen by experiment | PROPOSED | Not yet reviewed | TE-03 |
| [DEC-009](#dec-009--ai-runtime-integration-boundary) | AI runtime integration boundary | PROPOSED | Not yet reviewed | TE-04, TE-05, TE-06 |

"Agreed in principle" records the owner's response to the first implementation proposal. The entries stay PROPOSED until validated.

**Assessment notes.** The prototype assessment (2026-12-11, [PROTOTYPE_ASSESSMENT.md](../02-design/PROTOTYPE_ASSESSMENT.md)) appended dated notes to DEC-001 to DEC-006. The original text of each entry is unchanged. Experiment IDs (TE-xx) and risk IDs (TR-xx) refer to [INITIAL_TECHNICAL_RISKS.md](../03-architecture/INITIAL_TECHNICAL_RISKS.md).

---

## DEC-001 · Electron application setup

**Status:** PROPOSED · **Date:** 2026-12-11 · **Related:** brief §38, REQ-12, INIT-01, INIT-02, INIT-07, INIT-08

**Context.** The target stack is fixed by the original brief (§38) and [PRODUCTION_HANDOFF_REQUIREMENTS.md](../../design/docs/PRODUCTION_HANDOFF_REQUIREMENTS.md): Electron, React, TypeScript, Tailwind and Lucide; Windows first; local-first processing. Still open: the build tooling, the repository layout, how the design tokens reach Tailwind, and the security baseline.

**Proposal.**
- **Layout.** One npm package at the repository root, with source in `src/main`, `src/preload`, `src/renderer` and `src/shared`. `design/` stays beside it, untouched.
- **Build tooling.** electron-vite (Vite for the main, preload and renderer builds). React 19, strict TypeScript, npm (pnpm is not installed).
- **Styling.** Tailwind v4.
  - Colours: import `design/assets/tokens/tokens.css` unchanged, and generate the Tailwind colour mapping from `design-tokens.json` with a script. A test fails if the generated file is out of date.
  - Other scales (type, radii, elevation, z-index, control heights 26/28/32): write them by hand from DESIGN_SYSTEM.md §3–5 and §7, citing the section for each value, because the token files do not contain them (INIT-01).
  - Spacing: Tailwind's default spacing already gives the design's 4/6/8/12/16/24/32 px scale.
- **Icons.** `lucide-react`. Mapping to the names in `design/assets/icons/` comes later (REQ-12).
- **Fonts.** Bundle Inter, Noto Sans Khmer and Noto Sans KR locally (e.g. `@fontsource`). The app makes no network request for fonts (INIT-07), and every screen gets the Khmer and Korean fallbacks (H15).
- **Security baseline.** Context isolation on, sandbox on, no Node integration in the renderer, a content security policy, navigation and new windows blocked, a typed preload API, and validation (e.g. zod) of every message between the main and renderer processes.
- **Window.** 1440×900 by default, minimum 1280×720 (DESIGN_SYSTEM §12).
- **Theme.** Dark only until the light-theme tokens are complete (INIT-02).
- **Repository hygiene before installing anything:** a root `.gitignore` and `.gitattributes` (see DEC-006).

**Alternatives considered.**
- *Electron Forge with its Vite plugin*: the official tooling, and it includes packaging, but it needs more configuration. Still a candidate for packaging.
- *App in an `app/` subfolder*: separates it more clearly from `design/`, but needs more path configuration.
- *Tauri or other shells*: ruled out, because the brief fixes Electron.

**Consequences.** New dependencies (Electron, React, Tailwind, Vite, Lucide, fonts, a validation library, test tools) need approval before installation. Packaging, the bundled FFmpeg (REQ-11) and the AI sidecar processes (REQ-08) are not decided here.

**Validation required before acceptance (technical proof of concept).**
1. The app builds and runs on Windows 11 with the chosen tooling, using versions that are current at that time.
2. Tailwind v4 theme switching works through the token CSS variables.
3. Khmer and Korean text renders correctly with the bundled fonts.
4. A packaging path is chosen (electron-builder or Forge makers) that can later bundle FFmpeg and sidecar processes.
5. The owner approves the dependency list.

**Open questions.** Packaging tool; a single package or workspaces (main, renderer, sidecars); pinned Node version.

**Assessment notes (2026-12-11).** Status unchanged.
- Electron is classified POTENTIALLY COMPATIBLE: the prototype renders without errors in headless Chromium (77 of 77 states) and uses no desktop API. Every desktop action is simulated and needs the typed preload API ([TECHNOLOGY_COMPATIBILITY.md](../03-architecture/TECHNOLOGY_COMPATIBILITY.md) T-01).
- New open point: an in-window menu bar or a native menu and title bar on Windows (CMP-21).
- All 16 artboards load Google Fonts, which confirms the need to bundle fonts.
- The packaging choice must also cover the Python sidecars (TE-06).
- Validation is now experiment TE-08.

---

## DEC-002 · Shared application state

**Status:** PROPOSED · **Date:** 2026-12-11 · **Related:** REQ-01, REQ-06, REQ-07, REQ-10, INTERACTION_SPEC §11, MOCK_DATA_SPEC §4, INIT-03, INIT-04

**Context.** In the prototype every screen keeps its own copy of the data (PROTOTYPE_LIMITATIONS §2). REQ-01 asks for one project store that every screen reads and writes, one task service in the main process, and undo per project.

**Proposal.**
- **Project store in the renderer.** Zustand with Immer patches, holding the project document in the §4 shape, so the saved `project.json` (REQ-10) is the serialized store.
- **View state kept separate.** Selection, playhead, zoom and panel sizes are not in undo and not in the project file (INTERACTION_SPEC §11).
- **Undo history of commands.** Built from Immer patches: each command has a name and an ID. 100 steps deep. Repeated edits with the same name within 1.5 s merge into one step. A toast's Undo reverts the command it announced, and only while that command is the latest (REQ-06, H18).
- **Data model.**
  - zod schemas with inferred TypeScript types in `src/shared/model`.
  - Define the 9 types §4 leaves undefined (INIT-03).
  - Add a speaker colour to `Character` (H14).
  - Use the §4 task statuses, including `paused` (INIT-04).
- **Task service in the main process.**
  - Owns the queue, 2 GPU slots, progress as 0–1, the status, the error text and the route to the fix.
  - Export jobs share the same slots.
  - A demo implementation simulates progress, labelled as simulated.
  - It pushes full snapshots, and every task view reads one copy of them in the renderer, so all three views show identical values (REQ-01 criterion 3).
- **Access rule.** Screens use state only through typed hooks and selectors. No component imports demo data (REQ-01 criterion 5), enforced by a lint rule and a test.

**Alternatives considered.**
- *Redux Toolkit*: similar capabilities, more boilerplate.
- *Project document owned by the main process, mirrored in the renderer*: one writer, but every edit crosses processes, which risks latency for scrubbing (REQ-07: under 50 ms per frame).
- *Normalized `byId` maps*: scale better for large projects, but differ from the §4 file format.

**Consequences.** A multi-window design (for example a detached preview) would weaken the case for keeping the project in the renderer, and would need this decision revisited.

**Validation required before acceptance (technical proof of concept).**
1. Edit and undo latency on the demo project and on a project scaled about 10× (clips, keyframes).
2. How the animation engine (REQ-07) reads the store: directly, or through its own scene graph synchronized from the store.
3. Autosave and crash recovery (REQ-10) built on store snapshots.
4. IPC load of task updates at the chosen push rate.

**Open questions.** Does the product need more than one window? Which component owns the scene graph?

**Assessment notes (2026-12-11).** Status unchanged. Evidence in [SHARED_STATE_ASSESSMENT.md](../03-architecture/SHARED_STATE_ASSESSMENT.md).
- **Task service scope.** It must cover at least seven job kinds (editor tasks, model work, exports, voice generation, cutout and auto-rig, AI Studio generation, subtitle and translation jobs), not only the three task views REQ-01 names.
- **Export concurrency.** Export jobs share the GPU limit (REQ-01). The prototype's one-at-a-time export queue is not a rule to keep.
- **Undo.** The prototype has at least five undo mechanisms. The proposed history must serve every editor screen.
- **Undo depth.** It needs a design decision: Settings defaults to 200 while the editor caps at 100 (PA-01, DQ-04).
- **Task statuses.** The status set needs a decision (DQ-03). Export spells `canceled`; REQ-01 spells `cancelled`.
- **Settings service.** None exists, and one is required (CMP-69).
- **Validation.** Now experiment TE-02, extended to measure latency while seven job kinds push progress.

---

## DEC-003 · Development-only State Lab

**Status:** PROPOSED (agreed in principle, 2026-12-11) · **Date:** 2026-12-11 · **Related:** REQ-01, DEC-002, DEC-004

**Context.** REQ-01's acceptance criteria name screens that do not exist yet: Storyboard, AI Studio, the editor timeline, Preview, Export, Voice and the task views. Building them all just to close REQ-01 would mean UI that has to be rebuilt later.

**Proposal.**
- A development-only page (route `/dev/state-lab`), left out of production builds.
- Small panels for each consumer that REQ-01 names:
  - Storyboard scene rename;
  - AI Studio scene list;
  - editor timeline ruler with the voiceover track and review-note markers;
  - Preview scene segments;
  - Export "Single scene" picker;
  - the editor task popover, Task center and Export Manager.
- The panels use the same hooks the real screens will use. Simulated items are labelled.
- REQ-01 is reported as **"state layer verified, screen verification pending"**. Each criterion is checked again when its real screen is built.
- State Lab panels are removed once every consumer exists as a real screen.

**Alternatives considered.**
- *Build rough versions of the real screens now*: closer to the final screens, but means rework.
- *Automated tests only*: no visual check of shared updates.

**Consequences.** REQ-01 closes in two stages. Tracking must show the partial status clearly.

**Validation required before acceptance.**
1. Inspecting the production bundle confirms the State Lab is not in it.
2. The owner accepts REQ-01 closing in two stages.

**Assessment notes (2026-12-11).** Status unchanged.
- The prototype's own "Prototype states" strips (Characters, AI Studio) show the same need: forcing states for review. They are classified REMOVE, and the State Lab and tests take over that role (CMP-59).
- The design-system page could share the development-only route as a component gallery, if the owner decides it should not ship (DQ-09).

---

## DEC-004 · Acceptance testing strategy

**Status:** PROPOSED (agreed in principle, 2026-12-11) · **Date:** 2026-12-11 · **Related:** all REQs, DEC-003, DEC-005

**Context.** Every requirement has numbered acceptance criteria. CLAUDE.md asks that each requirement meet its criteria and that the design package stay unchanged.

**Proposal.**
- **Test layers.**
  - Unit tests (Vitest) for the model, store, selectors and services.
  - Component tests (React Testing Library) for hooks and panels.
  - Acceptance tests: one file per requirement, `tests/acceptance/req-XX.*.test.ts`. Test names start with the criterion, e.g. "REQ-01 AC1 …".
  - End-to-end tests (Playwright driving Electron) for screen-level criteria, once the screens exist.
- **Traceability.** A matrix of requirement → criterion → test → status. Its location will be decided in the project documentation stage.
- **Fixture tests.**
  - Counts: 5 scenes, 11 lines, 11/11/8 cues (EN/KM/KO), 13 layers, 13 tracks, 59 clips.
  - Schema validity.
  - Khmer and Korean strings unchanged.
- **Guards.**
  - A lint rule blocks demo-data imports in the renderer.
  - Staleness tests cover generated files (fixture, theme).
  - `python design/tools/verify/verify_package.py --no-write` is part of the standard check run, so any change to the prototype fails it.
- **Visual comparison** with `design/screenshots/`: a manual review per screen at first; automated screenshot comparison is evaluated in the proof of concept.
- **Definition of done:** type check, lint, tests and the design verification all pass.

**Alternatives considered.**
- *Jest*: slower with Vite and ESM.
- *End-to-end tests only*: slow and brittle.
- *Manual acceptance only*: cannot be repeated.

**Consequences.** Test tooling becomes a dependency (approval needed). The simulated task service needs an injectable clock so its tests are deterministic.

**Validation required before acceptance (technical proof of concept).**
1. Playwright drives the Electron app on Windows.
2. The timer-driven services run deterministically under test.
3. A continuous-integration provider is chosen (none yet; the remote is on GitHub).

**Assessment notes (2026-12-11).** Status unchanged. Evidence in [PROTOTYPE_VERIFICATION_REPORT.md](../02-design/PROTOTYPE_VERIFICATION_REPORT.md).
- **Logic tests.** The prototype's logic ran headlessly: 761 handlers and 19 behaviour scenarios. The same logic, ported to TypeScript, can be unit-tested, and the scenarios can become the first tests (TE-01).
- **Visual baseline.** 74 of 77 fresh renders are byte-identical to `design/screenshots/` and the other 3 differ by under 0.1 %. The screenshots are therefore a stable baseline for automated comparison.
- **Playwright.** Its Electron support is marked experimental, so it is classified REQUIRES TECHNICAL VALIDATION (T-14). Validation is now experiment TE-08.
- **A lesson for test design.** Three assessment scenarios first recorded PASS without testing their full claim, and were corrected. Acceptance tests should assert every part of the criterion they name.

---

## DEC-005 · Demo data consolidation

**Status:** PROPOSED (agreed in principle, 2026-12-11) · **Date:** 2026-12-11 · **Related:** REQ-01 criterion 5, MOCK_DATA_SPEC §3 and §Seeding, X07, H01, H06, H10, H14, INIT-05, INIT-06

**Context.** Each artboard holds its own copy of the demo data, and several copies have drifted (MOCK_DATA_SPEC §3, INIT-06). REQ-01 requires demo data to enter the app only through a seed loader.

**Proposal.**
- **One fixture project**, `fixtures/how-apache-kafka-works.msproj/`.
  - A script generates it from `design/assets/mock-data/*.json`, which is read-only input and never edited.
  - It is validated against the data model and committed.
  - A staleness test covers it.
  - It is loaded through the same path as user projects (REQ-10).
- **Environment data** (hardware, model catalogue, background tasks) is not project data. It goes into separate demo fixtures behind service interfaces and is labelled illustrative or simulated in the UI.
- **Original IDs are kept** (`s1`, `alex`, `c228`, `t1`) so every record can be traced back to the prototype.
- **Proposed canonical sources** (to be validated):

| Data | Proposed source | Other copies | Notes |
|---|---|---|---|
| Project metadata | MOCK_DATA_SPEC §1; Home `P0` (first entry) | — | |
| Scenes | Storyboard `S0`, plus extra fields from AI Studio `SC0` | Main, Preview, Export `SCENES` | Same values (S29) |
| Cast appearance | Characters `CAST0` | Voice `CAST`, Storyboard `CAST`, Preview | H01, INIT-06 |
| Speaker accent colours | Voice `CAST` (the only copy covering all 6 speakers) | AudioText `WHO_C`, AI Studio `CAST` | H14 |
| Voice profiles | Voice `PROF0` | — | |
| Dialogue lines | Voice `LINES0`, timed from `SUBS` | — | |
| Subtitles | AudioText `SUBS` (EN), `KM`, `KO` | Main and Preview `SUBS` | KO has 8 of 11 translated |
| Layers, tracks, clips | Main `L0()`, `T0()`, `CL0()` | — | The only source |
| Assets, templates | Library `ASSET0`, `TPL0` | Home `TPL` | H06 |
| Review notes | Preview's initial state (`Preview.dc.html:133`), copied into a supplement file that cites the source | — | INIT-05 |
| Lexicon | Voice seed (Kafka, Mia, Sophea) | — | |
| Export presets | Export `PLAT`, `RES`, `CODECS`, `QUAL` | — | |
| Background tasks | Models `T0` (progress 0–1; failed at 40 % and 76 %), plus Export `J0`'s completed jobs | Main `TASKS0()`, Export `J0` | X07, H10 |
| Model catalogue | Models `M0` | Welcome `MODELS` | |

**Alternatives considered.**
- *Hand-written fixtures*: risk drifting from the source and lose traceability.
- *Transforming the mock JSON when the app starts*: ties the app to the design package's layout and blurs REQ-01 criterion 5.

**Consequences.** Every canonical choice spreads into all screens. A wrong choice becomes visible everywhere, which also makes it easy to spot.

**Validation required before acceptance (prototype assessment).**
1. A drift matrix covering every duplicated constant across the 16 artboards.
2. The product owner confirms the canonical cast and speaker colours (H01, H14, INIT-06).
3. A decision on whether new drift (the candidate H22) is added to the audit package, by regenerating it with its scripts, never by hand.

**Assessment notes (2026-12-11).** Status unchanged. Evidence in [SHARED_STATE_ASSESSMENT.md](../03-architecture/SHARED_STATE_ASSESSMENT.md) §4 and [PROTOTYPE_VERIFICATION_REPORT.md](../02-design/PROTOTYPE_VERIFICATION_REPORT.md) §10.

**Validation progress:**
- **Item 1** (drift matrix): done for every duplicated data set.
- **Item 2:** open, as design questions DQ-01 (cast colours) and DQ-02 (speaker colours).
- **Item 3:** open, now covering two candidates: H22 (INIT-06, cast colours) and PA-02 (a fourth speaker-colour copy).

**Confirmed by comparison.** Scenes are identical in Storyboard `S0`, AI Studio `SC0` and the three `SCENES` copies (title, timing, description, background and prompt). Subtitles `SUBS` are identical in three copies, as are scene colours `SCOL`. Expressions `EXPR` match. Models `T0` already uses progress 0–1.

**Correction.**
- The table above gives Voice `CAST` as "the only copy covering all 6 speakers". Storyboard's `WHO_C` (`Storyboard.dc.html:157`) also covers all 6, with different values (Sophea `#7EE2A8`).
- The proposal may stand, but it needs a reason other than coverage. It waits for DQ-02.

**INIT-06 resolved.** Storyboard's `CAST` colours draw the scene-card figures (`Storyboard.dc.html:185`); they are not only tints.

**Review notes.** The seed must also carry the undo-depth and task-status choices once decided (DQ-03, DQ-04).

---

## DEC-006 · Git branching strategy

**Status:** PROPOSED (agreed in principle, 2026-12-11) · **Date:** 2026-12-11 · **Related:** INIT-08, INIT-10

**Context.** `main` holds a single commit, `41a3bfb` (the design baseline), tagged `design-v2-baseline` (local only so far). A GitHub remote, `origin`, now exists and `main` has been pushed to it; its visibility is not yet confirmed. The owner wants feature branches and small, incremental commits.

**Proposal.**
- **`main`** always passes the checks. The baseline is `41a3bfb`, tagged `design-v2-baseline` (annotated).
- **Short-lived branches** from `main`: `docs/<topic>`, `chore/<topic>`, `feat/req-XX-<topic>`, `fix/<topic>`, and `poc/<topic>` for throwaway proofs of concept.
- **One requirement per feature branch.** Commit after each step, and each commit leaves the checks passing.
- **Commit messages:** an imperative summary line; the body cites requirement and finding IDs (REQ-xx, X07, INIT-05…). Commits made with an AI assistant carry a co-author trailer.
- **Merging into `main`** happens only after the checks pass and the owner approves. Merge style (squash or merge commit) to be decided.
- During this stage, nothing is committed or pushed without the owner's approval.
- **Line endings.** Add a root `.gitattributes` (e.g. `* text=auto eol=lf`) before scaffolding. Rules in `design/.gitattributes` take precedence for paths under `design/`, so the prototype stays protected. All non-prototype text files in `design/` are already stored with LF, so no renormalization is expected; confirm this when the file is added.
- **Root `.gitignore`** before anything is installed: `node_modules/`, build output, `.env*`, coverage, OS files.

**Alternatives considered.**
- *Committing directly to `main`*: fast, but no review gate.
- *GitFlow with develop and release branches*: too heavy for one team at this stage.

**Consequences.** Every change is reviewed on a branch first, which adds a little overhead but keeps `main` always verified.

**Validation required before acceptance (owner review).**
1. The GitHub repository is confirmed private.
2. Review or pull-request process.
3. Merge style.
4. Tagging convention.

**Assessment notes (2026-12-11).** Status unchanged.
- The assessment was done on `docs/prototype-assessment`, branched from `docs/project-initialization` as the owner asked.
- The repository's visibility is still unconfirmed, so this branch is not pushed (blocker B-04).
- A root `.gitattributes` and `.gitignore` are still to be added before scaffolding (TR-19).

---

## DEC-007 · Prototype reuse policy

**Status:** PROPOSED · **Date:** 2026-12-11 · **Related:** [COMPONENT_REUSE_MATRIX.md](../02-design/COMPONENT_REUSE_MATRIX.md), TR-01, TE-01, CLAUDE.md

**Context.**
- The prototype is a Claude Design canvas whose runtime cannot be exported, and CLAUDE.md forbids editing it.
- The assessment found its logic accurate where tested (19 scenarios) and its renders stable (74 of 77 identical to the committed screenshots).
- No component can be copied as code. 75 components were classified by how much carries over.

**Proposal.**
- **Reference, not source.** The prototype is the behavioural and visual reference. No `.dc.html` content is copied wholesale into the application.
- **Logic is ported, tests first.** Logic classified REUSE or REFACTOR is ported into TypeScript modules by reading the source. Its behaviour is captured first as tests, starting from the assessment scenarios. Each module cites the prototype file and line it ports.
- **UI is rebuilt** in React from the specs and compared with `design/screenshots/`.
- **REMOVE rows never reach the product:** simulators, per-screen demo data, prototype state strips, the audit board, the design runtime.
- **Requirements win.** Where the prototype contradicts a requirement (confirmed defects CD-01 to CD-18), the requirement is built, not the prototype's behaviour.

**Alternatives considered.**
- *Converting templates to JSX automatically*: little value, because templates depend on per-file class names and monolithic state.
- *Embedding the artboards in the app*: the runtime is not exportable, and the artboards share no state.

**Consequences.** The work is a full rebuild (TR-01). Fidelity is checked by tests and screenshot comparison rather than by shared code.

**Validation required before acceptance.**
1. TE-01: the ported keyframe evaluation, history and split logic passes the scenarios, and the effort is recorded.
2. The owner approves the policy.

---

## DEC-008 · Stage renderer chosen by experiment

**Status:** PROPOSED · **Date:** 2026-12-11 · **Related:** REQ-07, REQ-11, CMP-41, T-04, TR-03, TR-12, TE-03

**Context.**
- REQ-07 asks for a renderer independent of the UI ("WebGL2/Canvas via PixiJS or similar") that scrubs in under 50 ms per frame.
- REQ-11 needs export frames from the same engine.
- The prototype's stage is DOM and SVG, so it gives no evidence of performance.

**Proposal.**
- **Defer the choice to TE-03.** Do not choose the renderer before the experiment. Compare PixiJS (WebGL) with a DOM or Canvas 2D baseline on the demo project and on one 10× larger.
- **Criteria:**
  - scrub latency;
  - Khmer and Korean text quality;
  - masks and blur;
  - identical preview and export frames;
  - behaviour while AI jobs use the GPU;
  - bundle size.
- **Renderer-independent core.** Keep the engine core (scene graph, keyframe evaluation CMP-46) independent of the renderer, so the choice can change.

**Alternatives considered.**
- *Choose PixiJS now*, as REQ-07 suggests: rework if text or export parity fail.
- *Keep the prototype's DOM/SVG approach*: simplest, but may miss the latency and export targets. This must be measured, not assumed.

**Validation required before acceptance.** TE-03 results; owner approval.

---

## DEC-009 · AI runtime integration boundary

**Status:** PROPOSED · **Date:** 2026-12-11 · **Related:** REQ-01, REQ-08, REQ-09, DEC-002, T-07 to T-11, TR-04 to TR-07, TE-04 to TE-06

**Context.**
- REQ-08 asks for runtimes as sidecar processes with a stable IPC contract: Ollama for planning, and mostly Python runtimes for vision, speech recognition and speech.
- REQ-08 criterion 5 requires the paid-call confirmation to be enforced at the IPC boundary.
- The assessment found seven kinds of background job and a likely VRAM limit.

**Proposal.**
- **Every AI job goes through the task service.** It is a task in the main-process task service (DEC-002). The renderer never talks to a runtime directly.
- **LLM through Ollama.** LLM calls use Ollama's local API, managed by the main process.
- **One sidecar contract for Python runtimes:** start, progress, cancel, result, error. The transport is chosen by TE-06: HTTP on the loopback address with a session token (for example FastAPI), or JSON-RPC over stdio.
- **Admission by GPU slots and memory,** not slots alone (TR-04).
- **Cloud calls only from the main process,** after the paid-call confirmation.

**Alternatives considered.**
- *The renderer calls runtimes directly*: simpler, but bypasses the task service and the paid-call rule.
- *One Python server hosting every model*: one deployment, but one crash stops everything, and memory is harder to control.

**Validation required before acceptance.** TE-04, TE-05 and TE-06; owner approval of the dependencies and model downloads they need.

---

## Change history

| Date | Change |
|---|---|
| 2026-12-11 | Log created with DEC-001 to DEC-006, all PROPOSED |
| 2026-12-11 | DEC-004 and DEC-006 updated for the GitHub remote and the `design-v2-baseline` tag; statuses unchanged |
| 2026-12-11 | Prototype assessment: dated notes appended to DEC-001 to DEC-006 (original text unchanged; DEC-005 correction recorded as a note); DEC-007 to DEC-009 added. All decisions remain PROPOSED |
