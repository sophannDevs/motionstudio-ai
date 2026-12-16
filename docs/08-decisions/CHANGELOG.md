# Changelog

A record of notable changes to the MotionStudio AI repository, grouped by phase. No version has been released yet, so most entries are phases and commits; the 0.1.0 internal alpha entry is a draft of the first release notes. Once releases exist, release notes follow [RELEASE_PROCESS.md](../07-operations/RELEASE_PROCESS.md) and are added here under version headings.

- **Status:** DRAFT · **Responsible role:** Lead orchestrator · **Date:** 2026-12-11
- **Source of truth:** the Git history (`git log --all`). Every entry here cites its commit, and the counts come from `git show --stat`.
- **Related:** [DECISION_LOG.md](DECISION_LOG.md) · [KNOWN_ISSUES.md](KNOWN_ISSUES.md) · [INDEX.md](../INDEX.md)

## Unreleased: 0.1.0 internal alpha (M9 stage 1)

Draft release notes for the owner's review (DEV-151). The build is for the owner only (internal alpha, [RELEASE_PROCESS.md](../07-operations/RELEASE_PROCESS.md) §2). Nothing is tagged or published (PQ-06).

- **Build:** `MotionStudio-AI-Setup-0.1.0-unsigned.exe` from `main` at `c5e9624` (`pnpm package:win`). Windows 11 x64, installed per user. It is unsigned, so Windows SmartScreen warns ([DEPLOYMENT.md](../07-operations/DEPLOYMENT.md) §6, §14).
- **Features** (each milestone approved by the owner):
  - projects and assets ([M1](../M1_PROJECTS_ASSETS_REPORT.md));
  - the scene editor ([M2](../M2_SCENE_EDITOR_REPORT.md));
  - the timeline and animation ([M3](../M3_TIMELINE_ANIMATION_REPORT.md));
  - audio and export ([M4](../M4_AUDIO_EXPORT_REPORT.md));
  - characters ([M6](../M6_CHARACTERS_REPORT.md));
  - MVP integration: motion presets, text layers, settings and the application menu ([M8](../M8_MVP_INTEGRATION_REPORT.md)).
- **Fix since M8:** a deleted project stays hidden while it moves to the trash (`695757c`).
- **Security:** Electron fuses are set at package time. The packaged app is built to refuse remote-debugging switches at startup; that was tested on an earlier stage-1 build, not yet on this one ([SECURITY.md](../06-quality/SECURITY.md) §14 note).
- **Known issues:**
  - **No export from the installed app.** No FFmpeg is bundled until DEV-033, so the pre-export check is expected to report that no H.264 encoder is available (DEC-044 item 2). An earlier stage-1 build logged no encoder; this build has not been started.
  - **Platforms:** Windows only; the macOS build needs a Mac (DEV-034).
  - **Unfinished scope:** some Must features are not built, and some criteria are partial ([M9_PLAN.md](../05-development/tasks/M9_PLAN.md) conflict 1).
  - **Untested install:** installing, updating and uninstalling have not been tested (TC-004).
  - **Full list:** [KNOWN_ISSUES.md](KNOWN_ISSUES.md). Where each release item stands: [DEV-151](../05-development/tasks/DEV-151.md).
- **Migration notes:** none. This is the first build, and project files are `schemaVersion` 1.

## Unreleased: Phase 6, agent harness engineering

Branch `chore/agent-harness`, created from `main` at `2b18413`. Not committed yet; the owner decides when.

- **Scripts and tests:** `scripts/harness/` (ID, index, task-record, gate, completion and handoff checks, and the shell guard hook) and `tests/harness/`.
- **Configuration:** four skills; one `PreToolUse` hook and allow rules in `.claude/settings.json`; an optional pull-request workflow.
- **Documents:** eleven documents in `docs/05-development/harness/`, `AI_DIRECTOR_HARNESS.md`, `HARNESS_READINESS_REPORT.md`; DEC-031; KI-17 and KI-18.
- **Records:** templates in `templates/`; demonstration records HD-01 (success) in `docs/05-development/tasks/` and its evidence.
- **Unchanged:** `design/` (verified against `design-v2-baseline`), the deny and ask rules, the agents.

## Unreleased: Phase 5, complete project documentation

Branch `docs/product-specification`, created from `chore/ai-dev-environment` at `2f67690`. Committed in owner-approved checkpoints. Pushed, and fast-forwarded into `main` at `abbcf1d` with the owner's approval on 2026-12-11.

- **Checkpoint 1 (Stages B and C):**
  - the product documents in `docs/01-product/`;
  - UI_UX_DESIGN, DESIGN_SYSTEM, SCREEN_SPECIFICATIONS and INTERACTION_SPEC in `docs/02-design/`;
  - CODING_STANDARDS and the `docs/07-operations/` documents;
  - 26 placeholder pages for documents written in later stages;
  - the index update;
  - `design/docs/DESIGN_DECISIONS.md` (DD-01 to DD-13).
- **Work in progress, commit `abbcf1d` ("from company"):** TECH_STACK (Stage D), ARCHITECTURE and PROJECT_SCHEMA (Stage E) written; the briefs for Prompts 6 to 9 added at the repository root (7 files changed, 9,509 insertions, 15 deletions). It left six broken links.
- **Stage E, completed (commit `e94aea1`):** IPC_SPEC, API_SPEC and the new DATABASE_SCHEMA; the six broken links fixed; INDEX statuses updated.
- **Stage F (commit `2e80cbc`):** the eight engine documents in `docs/04-engines/` (animation, timeline, character, asset, audio, export, AI, model management); export-preset storage settled in EXPORT_ENGINE §1, with notes in IPC_SPEC and DATABASE_SCHEMA.
- **Stage G (commit `2ecdcce`):** POC_PLAN (scope of TE-01 to TE-14, the Phase 7 brief's experiments mapped, order, numbers to agree), ROADMAP (phases 5 to 10, MS-01 to MS-13 with exit criteria), TASKS (DEV-001 to DEV-150 with a computed critical path) and DEPENDENCIES (nothing approved); INITIAL_TECHNICAL_RISKS §7 adds TR-20 to TR-23, TE-11 to TE-14 and blockers B-05 and B-06.
- **Stage H (commit `541536e`):** TEST_PLAN (TC-001 to TC-010), ACCEPTANCE_CRITERIA (52 requirement criteria and 65 features, by script), PERFORMANCE (PERF-01 to PERF-16, no new numbers), SECURITY (SR-01 to SR-39, proposed CSP and fuses), LICENSES (LIC-01 to LIC-16), TRACEABILITY_MATRIX (by script) and DEPLOYMENT; Stage H markers resolved in IPC_SPEC, API_SPEC, MODEL_MANAGEMENT, ANIMATION_ENGINE and POC_PLAN.
- **Stage J:** DEC-013 to DEC-030 added to the decision log (PROPOSED), with dated notes on DEC-001, DEC-002, DEC-004, DEC-008 and DEC-009; KNOWN_ISSUES (KI-01 to KI-16) and DOCUMENTATION_READINESS_REPORT (verdict: ready for Phase 6, with conditions) written; ARCHITECTURE §12 corrected and DEC-030 added to ARC-01; the "planned" decision markers removed from IPC_SPEC, AUDIO_ENGINE, POC_PLAN, TECH_STACK, DEPLOYMENT and INITIAL_TECHNICAL_RISKS; SECURITY Q-04 answered; the TRACEABILITY_MATRIX Decisions column regenerated; decision-log line citations in ARCHITECTURE and PROJECT_SCHEMA updated.

- **Added: the product and specification documents.** Product, design, architecture, engines, development planning, quality, security, licensing and operations. The full list is in [INDEX.md](../INDEX.md) and [DOCUMENTATION_READINESS_REPORT.md](../DOCUMENTATION_READINESS_REPORT.md).
- **Owner decisions (2026-12-11):**
  - MVP scope option A;
  - two hardware tiers;
  - cut-out characters in the MVP;
  - English voice as Must, with Khmer and Korean voice gated by TE-05.

  Recorded in [MVP_SCOPE.md](../01-product/MVP_SCOPE.md).
- **Owner decisions at checkpoint 1 (2026-12-11):** ten design questions and six product questions, as recommended (DD-01 to DD-13; MVP_SCOPE §7).
- **Decision log (Stage J):** new PROPOSED entries DEC-013 to DEC-030; existing entries got dated notes only.

## Phase 4: AI development environment

Commit `2f67690` on `chore/ai-dev-environment`, 2026-12-11: 27 files changed, 2,318 insertions, 10 deletions. Pushed as part of `docs/product-specification` and `main`; the `chore/ai-dev-environment` branch itself is not on GitHub.

- **Added:**
  - project instructions (`CLAUDE.md`);
  - six advisory agents, three skills and three path-scoped rules;
  - shared permission rules;
  - the Context7 MCP connector;
  - the docs check `tools/docs/check_docs.py`;
  - root `.gitattributes` and `.gitignore`.
- **Added documents:**
  - `docs/05-development/`: AI_DEVELOPMENT_WORKFLOW, AGENT_REGISTRY, MCP_CONFIGURATION, CONTEXT_MANAGEMENT, DEVELOPMENT_ENVIRONMENT;
  - `docs/06-quality/AI_DEVELOPMENT_SECURITY.md`.
- **Decisions:** DEC-010 to DEC-012 PROPOSED; a note added to DEC-006.

## Phase 3: prototype assessment

Commit `b5611e6` on `docs/prototype-assessment`, 2026-12-11: 10 files changed, 1,877 insertions. Pushed.

- **Added:**
  - PROTOTYPE_ASSESSMENT, SCREEN_ASSESSMENT, COMPONENT_REUSE_MATRIX, DESIGN_GAP_ANALYSIS and PROTOTYPE_VERIFICATION_REPORT (`docs/02-design/`);
  - SHARED_STATE_ASSESSMENT, TECHNOLOGY_COMPATIBILITY and INITIAL_TECHNICAL_RISKS (`docs/03-architecture/`);
  - `docs/INDEX.md`.
- **Decisions:** DEC-007 to DEC-009 PROPOSED; assessment notes added to DEC-001 to DEC-006.

## Phase 2: repository initialization

- **Commit `b541e02`, 2026-12-11:** added PROJECT_INITIALIZATION_REPORT and the decision log, with DEC-001 to DEC-006 (2 files, 572 insertions).
- **Commit `e519d91`, 2026-12-11:** recorded the GitHub remote and the baseline tag in the initialization documents (2 files changed, 27 insertions, 19 deletions). Branch `docs/project-initialization`, pushed.

## Design handoff (v2 baseline)

Commit `41a3bfb` on `main`, tagged `design-v2-baseline`, 2026-12-11: 351 files, 36,632 insertions. Pushed.

- The approved v2 design package in `design/`: the prototype (16 artboards), design documents, the audit (189 findings), screenshots, tokens, icons, demo data and tools.
- The prototype must stay byte-identical (`python design/tools/verify/verify_package.py --no-write`).

---

## Change history

| Date | Change |
|---|---|
| 2026-12-11 | Created in Phase 5 from the Git history |
| 2026-12-11 | Phase 5 entry updated for checkpoint 1 |
| 2026-12-11 | Push status corrected; the `abbcf1d` work and Stage E added |
| 2026-12-11 | Stage F added |
| 2026-12-11 | Stage G added; commit IDs for Stages E and F |
| 2026-12-11 | Stage H added; commit ID for Stage G |
| 2026-12-11 | Stage J added; commit ID for Stage H |
| 2026-12-16 | Draft entry for the 0.1.0 internal alpha (M9 stage 1, DEV-151); Phases 7 to 9 still have no entries |
| 2026-12-16 | DEV-151 review: preamble brought up to date; the alpha entry says which behaviour was tested on an earlier build |
