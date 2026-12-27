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
| [DEC-010](#dec-010--ai-development-environment) | AI development environment | PROPOSED | Approved for setup (2026-12-11) | Phase 4 validation; owner review |
| [DEC-011](#dec-011--mcp-connector-policy) | MCP connector policy | PROPOSED | Approved for setup (2026-12-11) | Phase 4 validation; owner review |
| [DEC-012](#dec-012--ai-development-permissions-and-security) | AI development permissions and security | PROPOSED | Approved for setup (2026-12-11) | Phase 4 validation; owner review |
| [DEC-013](#dec-013--integer-time-base-ticks) | Integer time base (ticks) | PROPOSED | Not yet reviewed | TE-01 |
| [DEC-014](#dec-014--project-document-as-keyed-maps-with-order-lists) | Project document as keyed maps with order lists | PROPOSED | Not yet reviewed | TE-02 |
| [DEC-015](#dec-015--one-ordering-model-the-layer-tree) | One ordering model: the layer tree | PROPOSED | Not yet reviewed; DQ-16 open | DQ-16; REQ-03 tests |
| [DEC-016](#dec-016--project-pixels-as-the-coordinate-unit) | Project pixels as the coordinate unit | PROPOSED | Not yet reviewed | Evaluator unit tests |
| [DEC-017](#dec-017--atomic-saves-autosave-snapshots-and-recovery) | Atomic saves, autosave snapshots and recovery | PROPOSED | Not yet reviewed | TE-10 |
| [DEC-018](#dec-018--app-data-in-json-files-with-no-database-in-the-mvp) | App data in JSON files, with no database in the MVP | PROPOSED | Not yet reviewed | TE-10 |
| [DEC-019](#dec-019--typed-ipc-with-one-validation-pipeline-and-file-grants) | Typed IPC with one validation pipeline and file grants | PROPOSED | Not yet reviewed | TE-08 |
| [DEC-020](#dec-020--sidecar-protocol-json-rpc-20-over-stdio) | Sidecar protocol: JSON-RPC 2.0 over stdio | PROPOSED | Not yet reviewed | TE-06 |
| [DEC-021](#dec-021--one-evaluator-and-renderer-for-preview-and-export-through-a-hidden-export-window) | One evaluator and renderer for preview and export | PROPOSED | Not yet reviewed | TE-11, TE-14 |
| [DEC-022](#dec-022--the-audio-output-clock-drives-playback) | The audio output clock drives playback | PROPOSED | Not yet reviewed | TE-11 |
| [DEC-023](#dec-023--one-settings-service-in-the-main-process) | One settings service in the main process | PROPOSED | Rules for the M8 subset approved (owner, 2026-12-15; see the note); DD-10, DD-11 and DD-13 fix some of its values | REQ-04 and REQ-10 tests |
| [DEC-024](#dec-024--job-scheduling-by-resource-class-and-memory) | Job scheduling by resource class and memory | PROPOSED | Resource classes decided (DD-05, 2026-12-11) | TE-04, TE-12 |
| [DEC-025](#dec-025--local-only-ai-in-the-mvp) | Local-only AI in the MVP | PROPOSED | Scope of "Local only" accepted (PQ-10, 2026-12-11) | Network-monitoring test |
| [DEC-026](#dec-026--cut-out-characters-as-the-mvp-character-model) | Cut-out characters as the MVP character model | PROPOSED | Decided as design decision DD-01 (2026-12-11) | REQ-07 tests with a fixture pack |
| [DEC-027](#dec-027--a-provenance-record-for-ai-output) | A provenance record for AI output | PROPOSED | Not yet reviewed | Owner decision on prompts |
| [DEC-028](#dec-028--packaging-with-electron-builder-and-nsis) | Packaging with electron-builder and NSIS | PROPOSED | Not yet reviewed | TE-08 |
| [DEC-029](#dec-029--lgpl-ffmpeg-build) | LGPL FFmpeg build | PROPOSED | Not yet reviewed | TE-07, TE-12; legal review |
| [DEC-030](#dec-030--app-pages-served-from-a-custom-app-protocol) | App pages served from a custom app protocol | PROPOSED | Not yet reviewed | TE-08 |
| [DEC-032](#dec-032--macos-apple-silicon-as-an-mvp-platform) | macOS (Apple silicon) as an MVP platform | PROPOSED | Platform added (owner, 2026-12-12) | Signed build; macOS tier named |
| [DEC-033](#dec-033--ai-director-deferred-one-command-layer-kept-for-every-edit) | AI Director deferred; one command layer kept | PROPOSED | Deferral decided (owner, 2026-12-12) | M3 command tests |
| [DEC-034](#dec-034--project-schema-version-1-closes-pf-11-and-pf-12) | Project schema version 1 closes PF-11 and PF-12 | PROPOSED | Not yet reviewed | Contract tests; DEV-032 |
| [DEC-035](#dec-035--export-path-hardening-from-the-proof-of-concept) | Export path hardening from the proof of concept | PROPOSED | Not yet reviewed | Export tests per platform |
| [DEC-036](#dec-036--sidecar-hardening-kept-for-gated-features) | Sidecar hardening, kept for gated features | PROPOSED | Not yet reviewed | First gated feature |
| [DEC-037](#dec-037--production-repository-structure-one-app-module-folders) | Production repository structure: one app, module folders | PROPOSED | Not yet reviewed | M0 |
| [DEC-038](#dec-038--experiment-code-is-reference-not-production) | Experiment code is reference, not production | PROPOSED | Not yet reviewed | Owner review |
| [DEC-039](#dec-039--khmer-voiceover-with-voxcpm2-ahead-of-ms-10-deviation) | Khmer voiceover with VoxCPM2 ahead of MS-10 (deviation) | PROPOSED | Started by the owner (2026-12-12); gate TE-05 still open | Native listening test; licence check; sidecar packaging |
| [DEC-040](#dec-040--m1-project-and-asset-interfaces-as-built) | M1 project and asset interfaces as built | PROPOSED | Approved as built for M1 (owner, 2026-12-13) | DEV-048 replaces the synchronous results |
| [DEC-041](#dec-041--unused-copied-media-is-removed-when-the-project-closes) | Unused copied media is removed when the project closes | PROPOSED | Q-02 timing confirmed (owner, 2026-12-13) | none left; acceptance is the owner's call |
| [DEC-042](#dec-042--m2-scene-editor-rules-and-interfaces-as-built) | M2 scene editor rules and interfaces as built | PROPOSED | Approved as built for M2 (owner, 2026-12-13) | M3 (keys, timeline) and M4 (export, TE-14) |
| [DEC-043](#dec-043--m3-key-timeline-and-playback-rules-as-built) | M3 key, timeline and playback rules as built | PROPOSED | Approved as built for M3 (owner, 2026-12-13) | M4 (audio clock, export) |
| [DEC-044](#dec-044--development-ffmpeg-from-a-fixed-path-list-videotoolbox-only) | Development FFmpeg from a fixed path list, VideoToolbox only | PROPOSED | Approved for development (owner, 2026-12-13, M4 plan) | DEV-033 (LGPL build) |
| [DEC-045](#dec-045--re-parenting-a-part-keeps-its-rest-pose) | Re-parenting a part keeps its rest pose | PROPOSED | Owner chose "as built" for the MVP (2026-12-14, M6 report §10) | Rigging feedback |
| [DEC-046](#dec-046--m8-motion-presets-and-text-layers-as-built) | M8 motion presets and text layers as built | PROPOSED | Built in M8 (DEV-082); M8 approved by the owner (2026-12-16), the range question open | Native-reader review (ANIM-05 AC2); macOS |
| [DEC-047](#dec-047--one-shortcut-registry-with-scopes-and-physical-key-bindings) | One shortcut registry with scopes and physical-key bindings | PROPOSED | Approved for M8 (owner, 2026-12-15, DEV-057 and DEV-059 review) | DEV-057 (REQ-04 AC1 to AC5) |
| [DEC-048](#dec-048--navigation-shell-typed-routes-one-leave-guard-the-route-from-the-hash) | Navigation shell: typed routes, one leave guard, the route from the hash | PROPOSED | Not yet reviewed (approach approved with the DEV-056 plan, owner, 2026-12-16) | DEV-056 (REQ-05 AC1, AC2, AC4; SYS-02) |
| [DEC-049](#dec-049--one-toast-system-with-undo-bound-to-a-history-entry) | One toast system, with Undo bound to a history entry | PROPOSED | Not yet reviewed (approach approved with the DEV-058 plan, owner, 2026-12-17) | DEV-058 (REQ-06 AC1 to AC4; SYS-04) |
| [DEC-050](#dec-050--an-in-app-edit-menu-in-the-editor-header) | An in-app Edit menu in the editor header | PROPOSED | Not yet reviewed (approach approved with the DEV-161 plan, owner, 2026-12-17) | DEV-161 (TIME-05 AC2) |
| [DEC-051](#dec-051--export-estimates-and-memory-admission) | Export estimates and memory admission | PROPOSED | Not yet reviewed (approach approved with the MG-2 plan, owner, 2026-12-18) | DEV-111 (EXPORT-02 AC3, TASK-02 AC2) |
| [DEC-052](#dec-052--the-issue-register-is-known_issuesmd-no-public-issue-tracker) | The issue register is KNOWN_ISSUES.md; no public issue tracker | PROPOSED | Not yet reviewed (Phase 11-lite approved by the owner, 2026-12-20) | Phase 11 Stage 11.2 (ISSUE_MANAGEMENT.md) |
| [DEC-053](#dec-053--the-cut-out-rig-is-the-skeleton-no-bone-entity) | The cut-out rig is the skeleton; no Bone entity | PROPOSED | Not yet reviewed (writing the entry approved with the slice 5 plan, owner, 2026-12-22) | Owner review; POC-12-06 if inverse kinematics is approved |
| [DEC-054](#dec-054--script-to-animation-code-computes-the-plan-is-not-saved) | Script to animation: code computes; the plan is not saved | PROPOSED | Not yet reviewed (approach approved with the Phase 13 slice 1 plan, owner, 2026-12-22) | DEV-201 (STORY-04) |
| [DEC-055](#dec-055--cut-out-parts-are-images-of-the-drawings-size) | Cut-out parts are images of the drawing's size | PROPOSED | `system-architect` in DEV-210 (approach approved with the Phase 14 slice 1 plan, owner, 2026-12-23) | DEV-210 (CHAR-10, CHAR-11) |
| [DEC-056](#dec-056--a-character-is-shared-as-a-folder-and-import-trusts-nothing-in-it) | A character is shared as a folder, and import trusts nothing in it | PROPOSED | `security-reviewer`, by reading (approach approved with the Phase 14 slice 1 plan, owner, 2026-12-23) | DEV-213 (CHAR-13) |
| [DEC-057](#dec-057--mouths-follow-loudness-by-a-fixed-rule-and-ordinary-keys) | Mouths follow loudness, by a fixed rule and ordinary keys | PROPOSED | `system-architect`, by reading (approach approved with the Phase 15 slice 1 plan, owner, 2026-12-24) | DEV-221, DEV-222 (LIP-03) |
| [DEC-058](#dec-058--a-template-is-a-small-project-in-a-folder-the-user-chooses) | A template is a small project, in a folder the user chooses | PROPOSED | Not yet reviewed (approach approved with the Phase 16 slice 1 plan, owner, 2026-12-25) | DEV-230 to DEV-234 (PROJ-06 to PROJ-08) |
| [DEC-059](#dec-059--the-preload-script-may-pass-on-the-path-of-a-dropped-file) | The preload script may pass on the path of a dropped file | PROPOSED | Not yet reviewed (approach approved with the Phase 16A step 1 plan, owner, 2026-12-25) | DEV-240 (ASSET-05) |
| [DEC-060](#dec-060--a-library-character-is-a-character-package) | A library character is a character package | PROPOSED | Not yet reviewed (approach approved with the Phase 16A step 1 plan, owner, 2026-12-25) | DEV-243 (CHAR-14) |
| [DEC-061](#dec-061--a-story-plan-is-a-closed-list-of-shots-and-actions-and-code-builds-it) | A story plan is a closed list of shots and actions, and code builds it | PROPOSED | `system-architect`, by reading, two rounds (approach approved with the plan, owner, 2026-12-25) | DEV-280 to DEV-283 (STORY-06 to STORY-08) |
| [DEC-062](#dec-062--prompts-are-read-by-fixed-rules-without-a-language-model) | Prompts are read by fixed rules, without a language model | PROPOSED | Not yet reviewed (approach approved with the plan, owner, 2026-12-25) | DEV-284 (STORY-09) |
| [DEC-063](#dec-063--voice-precision-is-a-setting-and-float32-stays-the-default) | Voice precision is a setting, and float32 stays the default | PROPOSED | bfloat16 made the default by the owner (note of 2026-12-27) | Owner listens; DEV-141 |
| [DEC-064](#dec-064--project-status-is-kept-outside-claudemd) | Project status is kept outside CLAUDE.md | PROPOSED | Plan approved by the owner (2026-12-27) | Use; owner approval |

"Agreed in principle" records the owner's response to the first implementation proposal. The entries stay PROPOSED until validated.

**Assessment notes.** The prototype assessment (2026-12-11, [PROTOTYPE_ASSESSMENT.md](../02-design/PROTOTYPE_ASSESSMENT.md)) appended dated notes to DEC-001 to DEC-006. The original text of each entry is unchanged. Experiment IDs (TE-xx) and risk IDs (TR-xx) refer to [INITIAL_TECHNICAL_RISKS.md](../03-architecture/INITIAL_TECHNICAL_RISKS.md).

**Phase 4 notes.** The AI development environment setup (2026-12-11, [DEVELOPMENT_ENVIRONMENT.md](../05-development/DEVELOPMENT_ENVIRONMENT.md)):
- added DEC-010 to DEC-012;
- appended a dated note to DEC-006.

"Approved for setup" means the owner approved the Phase 4 plan, so the configuration could be created and validated. Acceptance still follows the owner's review of the Phase 4 report.

**Follow-up for Phase 5.** DEC-008 and DEC-009 have no Consequences section. The system-architect agent found this during its validation run; the template expects one.

**Phase 7 notes (Stage I, 2026-12-12).** The proof of concept produced evidence for these entries, all on one macOS M3 Pro, which is neither tier. **No entry changes status.** Each stays PROPOSED until it has validation on the named tiers and the owner's approval. Detail: [EXPERIMENT_RESULTS.md](../05-development/poc/EXPERIMENT_RESULTS.md).
- **Supported on macOS:**
  - DEC-001 (TE-08);
  - DEC-019 (TE-08), except link containment: symbolic links and junctions were not tested, and the PoC's containment checks follow links (PF-02);
  - DEC-002 (TE-02, Stage G);
  - DEC-008 (TE-03);
  - DEC-013 (TE-01: exact for every tested rate);
  - DEC-017 (TE-10);
  - DEC-020 (TE-06);
  - DEC-021 (TE-11, TE-14, Stage G).
- **Weakened:** DEC-014. TE-02 found keyed maps no faster than arrays, so the entry must rest on other grounds.
- **Not validated:**
  - DEC-009 for the language model (TE-04 FAIL, 51.4 % against 95 %);
  - DEC-022 (acoustic offset NOT_RUN);
  - DEC-024 (TE-12 BLOCKED);
  - DEC-028 (no packaging);
  - DEC-029 (no LGPL build tested; PF-10).
- **New material for Phase 8, recorded as findings rather than entries:** PF-01 to PF-16 in [POC_LIMITATIONS.md](../05-development/poc/POC_LIMITATIONS.md), including the project-schema gaps (PF-11, PF-12).

**Phase 8 notes (2026-12-12).** Owner decisions of 2026-12-12 ([MVP_SCOPE.md](../01-product/MVP_SCOPE.md) §1 rows 7 to 10): macOS added to the MVP, AI Director deferred, gate outcomes confirmed, and **every entry stays PROPOSED** until tier validation exists; the owner's position is recorded in the index. Added DEC-032 to DEC-038. Dated notes on DEC-009, DEC-013, DEC-014, DEC-017, DEC-024, DEC-028 and DEC-029; original text unchanged. Where the brief says APPROVED, this log says ACCEPTED, which still needs the listed validation.

**Phase 5 notes (Stage J, 2026-12-11).**
- **New entries.** DEC-013 to DEC-030 were added, all PROPOSED.
  - DEC-013 to DEC-029 record the proposals that the Phase 5 documents already cited by number.
  - DEC-030 records SECURITY SR-08 (SECURITY Q-04).
  - Each entry summarizes its source document and links to it; the detail stays in that document.
- **Notes on existing entries.**
  - DEC-001, DEC-002 and DEC-004 have dated notes.
  - DEC-008 and DEC-009 have dated notes that close the follow-up above.
- **"Owner's position"** is filled in only where an owner decision exists: a DD-xx in `design/docs/DESIGN_DECISIONS.md`, or a PQ-xx accepted in [MVP_SCOPE.md](../01-product/MVP_SCOPE.md) §7. An owner decision on the design does not make the engineering entry ACCEPTED.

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

**Phase 5 notes (2026-12-11).** Status unchanged.
- **Candidate versions** are in [TECH_STACK.md](../03-architecture/TECH_STACK.md) §2 (Electron 45.7.0, electron-vite 6.0.0, React 19.3.1, TypeScript pinned to 6.0.x, Tailwind 4.3.5). Nothing is installed ([DEPENDENCIES.md](../05-development/DEPENDENCIES.md)).
- **Open question "packaging tool":** now proposed as electron-builder with NSIS (DEC-028). The single-package-or-workspaces question is still open.
- **The security baseline is detailed** as SR-01 to SR-39 in [SECURITY.md](../06-quality/SECURITY.md), with the proposed CSP (§3) and fuse settings (§14). Serving the CSP as a header needs the app's pages on a custom protocol, proposed as DEC-030.

**Owner note (2026-12-12, DEV-035).** The package manager is **pnpm**, as used by the Phase 7 experiments (`experiments/pnpm-lock.yaml`), not npm as this entry's original text says. See DEC-037. Status unchanged: PROPOSED.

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

**Phase 5 notes (2026-12-11).** Status unchanged. Later work changed parts of this proposal:
- **Data model.** This entry holds the document "in the §4 shape" and lists normalized `byId` maps as an alternative. [PROJECT_SCHEMA.md](../03-architecture/PROJECT_SCHEMA.md) §2 now proposes keyed maps with order lists (DEC-014), and integer ticks for time (DEC-013). If DEC-014 is accepted, it supersedes the data-model part of this entry.
- **Owner decisions** (`design/docs/DESIGN_DECISIONS.md`): six task statuses (DD-04, answering DQ-03); undo depth 100 by default, 50–500 in Settings (DD-13, answering DQ-04); job limits per resource class instead of 2 GPU slots (DD-05; scheduling in DEC-024).
- **Task queue.** It lives in the main process, and the renderer keeps a read-only mirror ([ARCHITECTURE.md](../03-architecture/ARCHITECTURE.md) §6, C-06).
- **Settings service:** proposed as DEC-023.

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

**Phase 5 notes (2026-12-11).** Status unchanged.
- **The traceability location is settled:** [TRACEABILITY_MATRIX.md](../06-quality/TRACEABILITY_MATRIX.md), generated by a script.
- **Test layers, test IDs (TC-xxx) and the criterion naming rule** are in [TEST_PLAN.md](../06-quality/TEST_PLAN.md); each criterion's MVP status is in [ACCEPTANCE_CRITERIA.md](../06-quality/ACCEPTANCE_CRITERIA.md).
- **Validation items 1 to 3 are still open.** No continuous-integration provider is chosen (TEST_PLAN §1).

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

**Phase 4 notes (2026-12-11).** Status unchanged.
- **The repository is public.** The owner confirmed this from the GitHub page and approved pushing to it.
  - `docs/project-initialization`, `docs/prototype-assessment` and the `design-v2-baseline` tag were pushed on 2026-12-11.
  - Blocker B-04 is closed as "public".
  - Validation item 1 ("confirmed private") therefore cannot be met as written. The owner should confirm at review that public visibility is intended. AI_DEVELOPMENT_SECURITY §7 lists what that means.
- **Root `.gitattributes` and `.gitignore` were added** on `chore/ai-dev-environment`.
  - `git ls-files --eol` shows that the only files stored with CRLF are the 10 prototype files, which keep `-text`.
  - No stored file changes. TR-19 is mitigated.
- **The Git rules are now enforced** by permission rules (DEC-012): destructive forms are denied, and every commit and push asks.
- **GitHub rulesets** for `main` and tags are recommended as server-side protection.
- **Branch prefixes are used as proposed;** the experiment branch prefix stays `poc/`.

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

**Phase 5 notes (2026-12-11).** Status unchanged. This note adds the missing Consequences section (Phase 4 follow-up).
- **Consequences.**
  - The engine documents put the renderer behind one interface (ARC-13; [ANIMATION_ENGINE.md](../04-engines/ANIMATION_ENGINE.md) §6). If TE-03 rejects PixiJS, the rework is limited to that module.
  - Export uses the same renderer (DEC-021), so this choice also decides the exported frames.
  - On the minimum tier the renderer shares the integrated GPU with export and AI (TR-21).
- **Candidate:** PixiJS 8.23.0 ([TECH_STACK.md](../03-architecture/TECH_STACK.md) §2). Khmer text quality and the scrub targets on both tiers are AA-04 (TE-03, TE-12).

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

**Phase 5 notes (2026-12-11).** Status unchanged. This note adds the missing Consequences section (Phase 4 follow-up) and links the later proposals.
- **Consequences.**
  - One process per runtime family means a crash fails only that family's tasks, and the editor keeps working ([ARCHITECTURE.md](../03-architecture/ARCHITECTURE.md) §2, principle 6). It costs more memory than one shared server.
  - The process supervisor (ARC-19) and the sidecar protocol are new code to build and test.
  - No cloud call exists in the MVP (DEC-025), so the paid-call confirmation (REQ-08 AC5) is outside the MVP ([MVP_SCOPE.md](../01-product/MVP_SCOPE.md) §3).
- **Transport:** stdio is preferred (DEC-020).
- **Admission:** by resource class and memory, as the owner decided in DD-05 (DEC-024).
- **Still open:** how the Python runtime ships ([API_SPEC.md](../03-architecture/API_SPEC.md) Q-03); whether the app runs its own Ollama (PQ-17).

**Phase 8 note (2026-12-12).** The AI Director is Deferred (owner, after TE-04 FAIL) and every Python feature is gated, so the MVP has no AI runtime boundary in use. The boundary design stays for the first gated feature that returns (ARCHITECTURE §16.2).

---

## DEC-010 · AI development environment

**Status:** PROPOSED (approved for setup, 2026-12-11) · **Date:** 2026-12-11 · **Related:** DEC-006, DEC-011, DEC-012; [AI_DEVELOPMENT_WORKFLOW.md](../05-development/AI_DEVELOPMENT_WORKFLOW.md), [AGENT_REGISTRY.md](../05-development/AGENT_REGISTRY.md), [DEVELOPMENT_ENVIRONMENT.md](../05-development/DEVELOPMENT_ENVIRONMENT.md), [CONTEXT_MANAGEMENT.md](../05-development/CONTEXT_MANAGEMENT.md)

**Context.**
- **The brief.** Phase 4 asks for an AI-assisted development environment built from Claude Code's own capabilities, kept minimal, secure and maintainable, before Phase 5 (project documentation).
- **Starting point.** The repository had no `.claude/` configuration.
- **Version gap.** Claude Code 2.1.222 is installed, while the documentation describes releases up to 2.1.345, and unknown configuration fields are ignored without an error.

**Proposal.**
- **The main Claude Code session orchestrates** and is the only one that edits files.
- **Six project agents, advisory and read-only:**
  - product-manager, system-architect, technical-researcher, ui-ux-reviewer, qa-engineer and security-reviewer;
  - no `Agent` tool and no `permissionMode` in any of them;
  - sonnet for analysis and review, the session model for architecture and security.
  - 14 future agents are documented with their triggers, but not created.
- **Three skills:** `team-review`, `tech-research` and `doc-update`. The other workflows are deferred, each with a trigger.
- **Three path-scoped rules:** `design-baseline`, `documentation` and `ai-config`. Technology rules are deferred and marked PROVISIONAL.
- **No hooks and no `AGENTS.md`.** `CLAUDE.md` is rewritten to under 100 lines and points to the documents.
- **A docs check:** `tools/docs/check_docs.py`, standard library only.
- **Version:** stay on 2.1.222 for Phase 4 (the owner's choice), and re-validate after any update.

**Alternatives considered.**
- *Writing agents for each role now*: concurrent edits and broader permissions before any code exists.
- *A custom orchestration platform*: excluded by the brief; the Agent Harness Engineering phase comes later.
- *`AGENTS.md` as the main instructions*: 2.1.222 does not read it natively, only Claude Code is used, and it would duplicate `CLAUDE.md`.
- *Hooks for enforcement*: they add a process to every tool call, and the permission rules are enough for now.

**Consequences.**
- **All writes go through one session.** That is acceptable while the work is documentation.
- **Agents and skills load at session start.** After a change, start a new session.
- **The registry documents must stay in step** with the definition files (`ai-config` rule).

**Validation required before acceptance.**
- The Phase 4 validation (DEVELOPMENT_ENVIRONMENT §7; AGENT_REGISTRY §6): done on 2026-12-11.
- Owner review of the Phase 4 report.
- Re-validation after any Claude Code update.

---

## DEC-011 · MCP connector policy

**Status:** PROPOSED (approved for setup, 2026-12-11) · **Date:** 2026-12-11 · **Related:** DEC-010, DEC-012; [MCP_CONFIGURATION.md](../05-development/MCP_CONFIGURATION.md)

**Context.**
- **The brief.** It asks for an evaluation of Context7, Playwright, GitHub, Chrome DevTools, Hugging Face and Figma MCP, and for no unnecessary connectors.
- **The account.** The owner's account also brings unrelated servers and connectors into every session, some of them for production systems.

**Proposal.**
- **Configured:** Context7, in the project `.mcp.json`, as a remote HTTP server with no key.
- **Deferred,** with install commands and security flags recorded:
  - Playwright (TE-08);
  - Chrome DevTools (TE-03, with telemetry off);
  - Hugging Face (TE-04 and TE-05, anonymous).
- **Rejected for now:**
  - GitHub (the Git CLI suffices; it needs a token; issue text is an injection channel);
  - Figma (the design is not in Figma).
- **A custom MotionStudio MCP comes later,** after the engines exist.
- **The account level:**
  - unrelated servers are blocked in this project by the personal settings file;
  - the publishing connectors (artifacts, Claude Docs) are limited by `CLAUDE.md`.
- **Every new connector needs** the owner's approval, an update to MCP_CONFIGURATION and this entry, and a validation call.

**Alternatives considered.**
- *Install all the evaluated connectors now*: more tools in context, more data leaving the machine, little value before there is code.
- *No MCP*: loses current library documentation.
- *Context7 as a local stdio server*: needs `npx` on Windows, where launch failures are reported, and the queries still go to the hosted service.

**Consequences.**
- Library lookups send queries to a third party (Upstash). The free tier allows 1,000 calls a month.
- Context7 content is a lead, not evidence, for decisions.

**Validation required before acceptance.**
- The Context7 tool call from the main session and from the researcher agent: done on 2026-12-11 (MCP_CONFIGURATION §5).
- Owner review.
- Re-evaluation at the named phases.

---

## DEC-012 · AI development permissions and security

**Status:** PROPOSED (approved for setup, 2026-12-11) · **Date:** 2026-12-11 · **Related:** DEC-006, DEC-010, DEC-011, TR-07; [AI_DEVELOPMENT_SECURITY.md](../06-quality/AI_DEVELOPMENT_SECURITY.md)

**Context.**
- The repository is public.
- AI sessions can run shell commands.
- The owner's account reaches systems outside this project.
- Phase 4 requires least privilege, no destructive or unauthorized actions, and no secrets in the repository.

**Proposal.**
- **Committed project settings:**
  - deny edits to the prototype, the generated audit report and `.git/`;
  - deny reading or writing env and key files, and the Claude credential and configuration files;
  - deny destructive Git commands in both Bash and PowerShell;
  - disable bypass mode;
  - ask before configuration edits, Git state changes (commit, push, merge and similar, and any `git -C`), package installs, model pulls, downloads, Claude Code configuration commands and recursive deletes;
  - allow read-only Git and the two checks;
  - do not auto-approve project MCP servers.
- **Personal settings,** not committed: block unrelated account-level servers by name.
- **Agents:** least privilege as in DEC-010.
- **Owner decisions recommended:**
  - GitHub rulesets for `main` and tags;
  - the GitHub "noreply" address for future commits;
  - blocking the publishing connectors (SEC-03).

**Alternatives considered.**
- *Instructions only*: not enforced.
- *A PreToolUse hook guard*: matches more reliably, but adds a process to every call and is complex in Windows shells. Deferred; to be used if the rules prove insufficient.
- *Deny all network access*: would block the research the project needs.

**Consequences.**
- **More approval prompts** (commits, pushes, installs, configuration edits). Intended.
- **Shell rules are guard rails, not a boundary.** Refspec deletion is covered only by the ask on every push.

**Validation required before acceptance.**
- The deny-rule tests and the security review: done on 2026-12-11 (AI_DEVELOPMENT_SECURITY §8, §9).
- Not yet tested: the bypass lock and the ask prompts.
- The owner's review and decision on SEC-03.

---

## DEC-013 · Integer time base (ticks)

**Status:** PROPOSED · **Date:** 2026-12-11 · **Related:** REQ-07, REQ-11, C-01, AA-01, TE-01; [PROJECT_SCHEMA.md](../03-architecture/PROJECT_SCHEMA.md) §4

**Context.**
- The design's data model stores times as seconds (`design/docs/MOCK_DATA_SPEC.md:128`), while the interaction spec's production note asks for integer frames (`design/docs/INTERACTION_SPEC.md:152`). This is conflict C-01 in [ARCHITECTURE.md](../03-architecture/ARCHITECTURE.md) §11.
- Keys, clips, audio and export frames must land exactly on frames and samples at 24, 25, 30, 50 and 60 fps, and at 44,100 and 48,000 Hz.

**Proposal.**
- **The tick is the unit.** Every saved time is an integer number of ticks, and one tick is 1/705,600,000 of a second (PROJECT_SCHEMA §4).
- **Why that number.** 705,600,000 divides exactly by every design frame rate and both sample rates, so every frame and every sample starts on a whole tick. The conversion table in PROJECT_SCHEMA §4 was computed by script.
- **Range.** JSON numbers stay exact up to 2⁵³ ticks, about 147 days of project time.
- **Frames are an editing rule, not a storage rule.**
  - Snapping to the frame grid happens when editing.
  - Changing the frame rate keeps all times; a separate "Conform to frame grid" command rounds them, as one undo step.
- **Conversion to timecode or frames** happens only at the interface edge.

**Alternatives considered.**
- *Floating-point seconds* (the design's model): drift under repeated edits, and equal times can compare unequal.
- *Integer frames*: the close second. They lose precision when the frame rate changes and cannot place audio exactly (44,100 Hz at 24 fps is 1,837.5 samples per frame).

**Consequences.**
- Every module converts at its edge, so the time helpers in `src/shared` (ARC-03) become a dependency of almost everything.
- The seed loader multiplies the fixture's seconds by 705,600,000 (PROJECT_SCHEMA §13).
- Raw tick values are hard to read in a saved file.

**Validation required before acceptance.**
1. TE-01 (AA-01): exactness across rates and repeated edits, compared with integer frames.
2. The owner chooses between ticks and frames (PROJECT_SCHEMA §14).

**Phase 8 note (2026-12-12).** TE-01 found ticks exact for 8 of 8 frame rates and 3 of 3 sample rates, while frame counts were inexact for 8 of 24 rate pairs. TE-04 showed a language model cannot do tick arithmetic, so any AI boundary uses frames and converts in the app (DEC-033). The proposal stands; owner review pending.

---

## DEC-014 · Project document as keyed maps with order lists

**Status:** PROPOSED · **Date:** 2026-12-11 · **Related:** REQ-01, REQ-10, DEC-002, C-02, C-11, AA-02, TE-02; [PROJECT_SCHEMA.md](../03-architecture/PROJECT_SCHEMA.md) §2, §3

**Context.**
- DEC-002 proposes holding the document in the shape of `design/docs/MOCK_DATA_SPEC.md` §4, which uses arrays. It lists normalized `byId` maps as an alternative that scales better but differs from the §4 file format.
- The schema written in Stage E chose the maps (conflict C-02).

**Proposal.**
- **Collections are maps.** Each collection is a `Record<ID, T>`, and each map key equals its entity's `id` (PROJECT_SCHEMA §2, principle 2; §3.1).
- **Order is separate.** Where order matters, a separate list of IDs holds it.
- **IDs are unique per collection,** which keeps the fixture's shared IDs valid (C-11).
- **Validation enforces consistency.** Every ID appears exactly once in its order list (PROJECT_SCHEMA §9).
- **Schemas are written in zod,** with the TypeScript types inferred from them (ARC-03; zod 4.6.7 is the candidate, [TECH_STACK.md](../03-architecture/TECH_STACK.md) §2).

**Alternatives considered.**
- *The §4 arrays* (DEC-002's proposal): the same shape as the design file and the fixture, at the scaling cost DEC-002 records.

**Consequences.**
- The saved format departs from the design's §4, so the seed loader converts the fixture (PROJECT_SCHEMA §13).
- Maps and order lists must stay consistent; validation and tests enforce it.
- If accepted, this entry supersedes the data-model part of DEC-002.

**Validation required before acceptance.**
1. TE-02 (AA-02) measures both shapes on the demo project and on one 10× larger.
2. The owner decides (PROJECT_SCHEMA §14).

**Phase 8 note (2026-12-12).** TE-02 found keyed maps **no faster** than arrays, so speed is not a ground. The proposal is kept on other grounds: Immer patch paths name entities by ID and stay valid when order changes (undo of a reorder does not shift other patches); references resolve without a search; per-collection uniqueness is checked by the map key. The contract in `experiments/contracts/` enforces key = id and order-list consistency (51 of 51). Owner decides with DEC-002.

---

## DEC-015 · One ordering model: the layer tree

**Status:** PROPOSED · **Date:** 2026-12-11 · **Related:** REQ-03, C-03, DQ-16; [PROJECT_SCHEMA.md](../03-architecture/PROJECT_SCHEMA.md) §7.8, §7.9; [TIMELINE_ENGINE.md](../04-engines/TIMELINE_ENGINE.md) §2

**Context.**
- REQ-03 shares visibility and lock between a layer and its track (`design/docs/PRODUCTION_HANDOFF_REQUIREMENTS.md:84`).
- The prototype keeps separate layer and track orders, and lets clips sit on other layers' tracks (`design/docs/INTERACTION_SPEC.md:95`, `:145`, `:229`). This is conflict C-03.

**Proposal.**
- **The layer tree is the only z-order:** `order.visualRoot` from top to bottom, with children inside their group. A group stores `children` instead of each layer storing `parentId`.
- **Track rows are derived.** The timeline shows one row per layer, and the rows are not saved. A row's visibility and lock are its layer's.
- **Clips live on their own layer.**

**Alternatives considered.**
- *Two orders kept in step* (the prototype's model): layer order and track order can disagree, which REQ-03 rules out.

**Consequences.**
- The prototype's clips on other layers' tracks cannot be represented, and the seed loader needs a rule for them (PROJECT_SCHEMA §13).
- Where a new track goes, and what lock blocks, are still design question DQ-16 ([TIMELINE_ENGINE.md](../04-engines/TIMELINE_ENGINE.md) §8).

**Validation required before acceptance.**
1. The owner answers DQ-16, recorded in `design/docs/`.
2. The REQ-03 acceptance tests pass ([TEST_PLAN.md](../06-quality/TEST_PLAN.md)).

---

## DEC-016 · Project pixels as the coordinate unit

**Status:** PROPOSED · **Date:** 2026-12-11 · **Related:** REQ-07, REQ-11; [PROJECT_SCHEMA.md](../03-architecture/PROJECT_SCHEMA.md) §5; [ANIMATION_ENGINE.md](../04-engines/ANIMATION_ENGINE.md) §3

**Context.** The prototype stores positions as a percentage of the stage's width and height (`design/docs/INTERACTION_SPEC.md:162`). That unit differs between the two axes, so an object moved diagonally travels a different distance in each axis.

**Proposal.**

| Property | Unit |
|---|---|
| Position | Project pixels, with the origin at the top left and y growing downwards |
| Rotation | Degrees, clockwise |
| Scale | A factor, where 1 is 100 % |
| Opacity | 0 to 1 |
| Anchor | A fraction of the layer's own bounds |

- Changing the canvas size keeps pixel positions. A separate "Rescale content" command scales them, as one undo step.
- The full transform rules are in ANIMATION_ENGINE §3.

**Alternatives considered.**
- *The prototype's stage percentages*: they distort movement, because the two axes have different units.

**Consequences.**
- The seed loader converts positions: Alex at 11 %, 31 % becomes 211.2, 334.8 px on a 1920 × 1080 canvas (computed, PROJECT_SCHEMA §5).
- The camera's pan units are still undefined (PROJECT_SCHEMA §14; ANIMATION_ENGINE §12).

**Validation required before acceptance.**
1. No experiment in [POC_PLAN.md](../05-development/POC_PLAN.md) is assigned to this choice. It is checked by the evaluator's unit tests (ANIMATION_ENGINE §11).
2. The owner approves.

---

## DEC-017 · Atomic saves, autosave snapshots and recovery

**Status:** PROPOSED · **Date:** 2026-12-11 · **Related:** REQ-10, C-13, TR-23, AA-07, TE-10; [DATABASE_SCHEMA.md](../03-architecture/DATABASE_SCHEMA.md) §4, §5.6; [PROJECT_SCHEMA.md](../03-architecture/PROJECT_SCHEMA.md) §10; [ARCHITECTURE.md](../03-architecture/ARCHITECTURE.md) §9

**Context.**
- REQ-10 requires that no work is lost silently.
- The prototype has no persistence service ([PROTOTYPE_ASSESSMENT.md](../02-design/PROTOTYPE_ASSESSMENT.md)).

**Proposal.**
- **One atomic write function.** Every file goes through `writeFileAtomic` in the main process (DATABASE_SCHEMA §4.1):
  1. write a temporary file in the same folder;
  2. flush it to disk;
  3. move the current file to `.bak`;
  4. rename the new file into place.

  On any error, the temporary file is removed and the current file is left as it was.
- **Write order.** New media is written before the document that refers to it (DATABASE_SCHEMA §4.2).
- **Autosave.** A recovery snapshot is written to app data at each autosave interval, if the document has changed. It is deleted after a successful save.
- **Recovery.** On relaunch, or after a renderer crash or reload, the app offers to restore a snapshot that is newer than the saved file (C-13; ARCHITECTURE §9).
- **One writer per file,** and a lock file in each project folder (DATABASE_SCHEMA §4.3).

**Alternatives considered.**
- *Recovery snapshots in the project folder*: recovery would fail when the project's disk is full or read-only (PROJECT_SCHEMA §10).
- *Writing over the file in place*: a crash could leave half a file. The atomic protocol leaves either the old file or the new one.

**Consequences.**
- At most one autosave interval of work can be lost (TR-23).
- Recovery snapshots put project content in app data ([DATABASE_SCHEMA.md](../03-architecture/DATABASE_SCHEMA.md) §9).
- The autosave default and range are still open (DATABASE_SCHEMA Q-02).

**Validation required before acceptance.**
1. TE-10 (AA-07): atomic rename on NTFS, including with antivirus scanning. It needs a Windows machine (B-05).
2. The owner decides the recovery location (PROJECT_SCHEMA §14) and the autosave interval.

**Phase 8 note (2026-12-12).** TE-10 recovered 50 of 50 forced kills, but found `project.json` briefly absent between the two renames. Revised sequence: write `project.json.tmp` and flush, copy the current file to `.bak`, then one rename over `project.json` (PROJECT_SCHEMA §15). NTFS and antivirus remain untested (B-05).

**Owner note (2026-12-12, DEV-035).** Recovery snapshots are stored in app data (`recovery/<projectId>/`), as proposed; the project folder suffix is `.msproj` (PROJECT_SCHEMA §10, §14). Status unchanged: PROPOSED.

---

## DEC-018 · App data in JSON files, with no database in the MVP

**Status:** PROPOSED · **Date:** 2026-12-11 · **Related:** REQ-10, T-06, TE-10; [DATABASE_SCHEMA.md](../03-architecture/DATABASE_SCHEMA.md) §2, §5, §8; [TECH_STACK.md](../03-architecture/TECH_STACK.md) §5

**Context.**
- The app keeps several small stores: settings, recent projects, export history, export presets, task history, the hardware profile and the model registry.
- The SQLite options carry costs. `better-sqlite3` is a native module that must match the Electron version, and `node:sqlite` was a release candidate on 2026-12-11 (TECH_STACK §5).

**Proposal.**
- **Format.** Each store is a small versioned JSON file with a common envelope, validated with zod and written atomically (DEC-017).
- **Ownership.** Each store has one owning service in the main process.
- **Damaged files.** A file that fails to load is set aside, and the store is rebuilt from defaults (DATABASE_SCHEMA §6).
- **Size.** Retention limits keep the files small (DATABASE_SCHEMA Q-03).

**Alternatives considered.**
- *SQLite through `better-sqlite3`*: a native module to rebuild for each Electron version.
- *SQLite through `node:sqlite`*: not yet stable.

**Consequences.**
- There is no native module to build.
- Search across projects is not possible. DATABASE_SCHEMA §8 says when to reconsider.

**Validation required before acceptance.**
1. TE-10 measures how fast the stores load at their retention limits.
2. The owner approves the retention limits.

---

## DEC-019 · Typed IPC with one validation pipeline and file grants

**Status:** PROPOSED · **Date:** 2026-12-11 · **Related:** REQ-01, REQ-08, REQ-10, DEC-001, AA-09, TE-08; [IPC_SPEC.md](../03-architecture/IPC_SPEC.md); [SECURITY.md](../06-quality/SECURITY.md) §4

**Context.**
- The renderers are sandboxed, and the main process is the only authority for files, processes and the network ([ARCHITECTURE.md](../03-architecture/ARCHITECTURE.md) §2).
- A compromised renderer can call any function the preload exposes.

**Proposal.**
- **No generic channel.** The preload exposes one frozen object, `msApi`, with one named function per channel, using `invoke` and `handle` (IPC_SPEC §2).
- **One pipeline for every call** (IPC_SPEC §4):
  1. check the sender;
  2. validate the input strictly with zod;
  3. apply the danger policy;
  4. run the handler;
  5. validate the response.
- **Danger levels.** There are four, D0 to D3. Main draws its own confirmation for D3 calls; a renderer cannot confirm for the user (IPC_SPEC §5).
- **File grants, never raw paths.** The renderer holds grant tokens, project-relative paths or IDs (IPC_SPEC §6).
- **Errors are result values** (IPC_SPEC §9).
- **Each window has its own channel list** (IPC_SPEC §4).
- **A contract version is checked at startup** (IPC_SPEC §12).

**Alternatives considered.**
- *Exposing `ipcRenderer` generically*: Electron advises against it (IPC_SPEC E-01).
- *Confirmations drawn by the renderer*: they prove nothing if the renderer is compromised.

**Consequences.**
- Each new feature adds a channel, a schema, a danger level and tests (IPC_SPEC §13).
- D3 actions take one more click (IPC_SPEC Q-01).

**Validation required before acceptance.**
1. TE-08 (AA-09) runs the IPC_SPEC §13 tests.
2. Whether links and junctions inside a project folder can escape it is not verified (NV), and is part of TE-08.
3. The owner decides IPC_SPEC Q-01.

---

## DEC-020 · Sidecar protocol: JSON-RPC 2.0 over stdio

**Status:** PROPOSED · **Date:** 2026-12-11 · **Related:** REQ-08, REQ-09, DEC-009, TR-07, AA-08, TE-06; [API_SPEC.md](../03-architecture/API_SPEC.md) §3; [TECH_STACK.md](../03-architecture/TECH_STACK.md) §6.1

**Context.** DEC-009 left the transport to TE-06: HTTP on the loopback address with a session token, or JSON-RPC over stdio.

**Proposal.**
- **Messages.** JSON-RPC 2.0, one message per line, at most 1 MB per line. Batches are not used.
- **Standard output belongs to the protocol.** The sidecar redirects Python's `sys.stdout` to standard error, and standard error is the log stream.
- **Lifecycle:** `ready`, `hello`, `job.start`, progress and result notifications, `health.ping` and `shutdown`. The timings are in API_SPEC §3.4.
- **Large data goes through files** in a staging folder. Main verifies them before moving them into the project (API_SPEC §3.7).
- **One job at a time per sidecar** in the MVP.

**Alternatives considered.**
- *FastAPI on loopback*: needs a token and Origin checks, and opens a port that other local processes can probe (TR-07).
- *`Content-Length` framing*: the fallback, if line framing breaks.

**Consequences.**
- No network port is opened.
- Any library that prints to standard output could corrupt the protocol unless the redirect holds; TE-06 tests this.

**Validation required before acceptance.**
1. TE-06 (AA-08) tests both transports, including corrupted standard output and a second process probing the port.
2. The owner approves after TE-06.

---

## DEC-021 · One evaluator and renderer for preview and export, through a hidden export window

**Status:** PROPOSED · **Date:** 2026-12-11 · **Related:** REQ-07, REQ-11, DEC-008, C-07, TR-20, AA-05, AA-13, TE-11, TE-14; [ARCHITECTURE.md](../03-architecture/ARCHITECTURE.md) §4, §8.3; [EXPORT_ENGINE.md](../04-engines/EXPORT_ENGINE.md) §3; [IPC_SPEC.md](../03-architecture/IPC_SPEC.md) §8.2

**Context.**
- REQ-07 AC2 requires the exported frames to match the preview.
- The main process has no GPU renderer and no Web Audio.

**Proposal.**
- **One evaluator.** A pure function, `evaluate(document, tick, context)`, lives in `src/shared` and serves both the preview and export.
- **One hidden window per export.** It is sandboxed, receives a frozen copy of the document, and has only the export channels.
- **Assets before frames.** The window loads every texture and font the range needs before the first frame.
- **Frames.** For each frame, the window evaluates the tick, renders at full quality, reads the RGBA pixels and sends them to main over a `MessagePort`, with back-pressure. Main writes them to FFmpeg.
- **Audio.** The window also renders the offline audio mix (DEC-022).

**Alternatives considered.**
- *WebCodecs encoding inside the export window*: compared in TE-11.
- *A separate export renderer*: it would break "preview equals export" ([ARCHITECTURE.md](../03-architecture/ARCHITECTURE.md) §1).

**Consequences.**
- **Data volume.** A 60 s 1080p export at 30 fps moves about 14.9 GB of RGBA (computed). This is the main export risk (TR-20).
- **A second renderer window.** It only reads, which answers DEC-002's concern about several windows (C-07).
- **GPU sharing.** On the minimum tier, the export window shares the GPU with the preview and AI (TR-21).

**Validation required before acceptance.**
1. TE-11 (AA-05) measures throughput. Whether the frames can move without a copy is not verified.
2. TE-14 (AA-13) compares preview and export frames.
3. The owner approves.

---

## DEC-022 · The audio output clock drives playback

**Status:** PROPOSED · **Date:** 2026-12-11 · **Related:** REQ-02, REQ-07, REQ-11, AA-06, TE-11; [AUDIO_ENGINE.md](../04-engines/AUDIO_ENGINE.md) §4, §5; [TIMELINE_ENGINE.md](../04-engines/TIMELINE_ENGINE.md) §7

**Context.**
- Sound and picture must stay within one frame of each other (AUDIO-01).
- The export mix must equal the preview mix (REQ-07 AC2).

**Proposal.**
- **The audio clock leads.** Each display frame, the transport works out the tick being heard from `getOutputTimestamp()`, and the picture draws that tick (AUDIO_ENGINE §4).
- **Fallback timing.** If that call is unreliable, the transport uses `currentTime − outputLatency`.
- **No audio.** With no audio, or every track muted, a monotonic timer drives playback **[A]**.
- **Export audio.** It is mixed offline with an `OfflineAudioContext`, built by the same mix-graph function as the preview (AUDIO_ENGINE §5).
- **Tests.** The clock is injected, so tests can drive it.

**Alternatives considered.**
- *A timer as master, with audio started beside it*: simpler, but the two clocks drift apart and the audio would need correcting **[A]**.

**Consequences.**
- The picture may skip frames to stay in sync.
- Playback pauses when the system suspends the audio context.
- A 10-minute stereo mix at 48 kHz is 230,400,000 bytes of samples (computed), so long exports may need the mix rendered in chunks.

**Validation required before acceptance.**
1. TE-11 measures the real sound-to-picture offset on both tiers.
2. TE-11 compares the offline mix with the live mix (AA-06).


**Note (2026-12-13).** M3 has no audio, so the owner approved a system-timer clock behind a clock interface for M3 playback (M3 plan). The audio clock replaces it when audio arrives in M4; this entry is unchanged and stays PROPOSED.

---

## DEC-023 · One settings service in the main process

**Status:** PROPOSED · **Date:** 2026-12-11 · **Related:** REQ-01, REQ-04, REQ-10, CMP-69, PA-01, DD-10, DD-11, DD-13; [ARCHITECTURE.md](../03-architecture/ARCHITECTURE.md) ARC-25; [DATABASE_SCHEMA.md](../03-architecture/DATABASE_SCHEMA.md) §5.1; [API_SPEC.md](../03-architecture/API_SPEC.md) API-07

**Context.**
- In the prototype, the Settings screen saves values but nothing reads them (CMP-69).
- The undo depth disagreed between screens (PA-01; settled by DD-13).
- Without a settings service, 3 of the 14 cross-screen flows cannot work ([SHARED_STATE_ASSESSMENT.md](../03-architecture/SHARED_STATE_ASSESSMENT.md)).

**Proposal.**
- **One owner.** ARC-25 owns `settings.json` in app data, with the schema in DATABASE_SCHEMA §5.1.
- **The renderer keeps a mirror.** It writes through `settings:set`, a rate-limited D1 channel ([IPC_SPEC.md](../03-architecture/IPC_SPEC.md) §7.8), and receives change events.
- **Writes are coalesced,** to at most one every 500 ms **[A]**.
- **Unsupported values are left out of the schema:**
  - Light and System themes (DD-10);
  - the interface language (DD-11);
  - analytics;
  - cloud providers.
- **Shortcut bindings are part of the settings** (ARC-26).

**Alternatives considered.**
- *Per-screen local storage* (the prototype): no other screen reads it, and the production screen specification rules it out ([SCREEN_SPECIFICATIONS.md](../02-design/SCREEN_SPECIFICATIONS.md)).
- *Settings inside the project file*: settings belong to the user, not to one project.

**Consequences.**
- There is one more mirrored store, and every settings change crosses IPC.
- Per-screen view preferences stay in the renderer's local storage ([PROJECT_SCHEMA.md](../03-architecture/PROJECT_SCHEMA.md) §8).

**Validation required before acceptance.**
1. No experiment in [POC_PLAN.md](../05-development/POC_PLAN.md) is assigned. The REQ-04 and REQ-10 acceptance tests cover it.
2. The owner approves the open defaults (DATABASE_SCHEMA Q-01, Q-02).

**Note (2026-12-15, M8, DEV-057 and DEV-059 review).** The architecture, security and UI reviewers checked the M8 subset before it is built, and the owner approved their rules ("approve all decisions as recommended"). The status stays PROPOSED.
- Shortcut bindings are stored as [DATABASE_SCHEMA.md](../03-architecture/DATABASE_SCHEMA.md) §5.1 says: overrides only, and an empty list means unbound. The rules for bindings are in DEC-047.
- `settings:set` (IPC-71) replaces the `shortcuts` section as a whole. Main validates the merged settings before writing, within the limits of [IPC_SPEC.md](../03-architecture/IPC_SPEC.md) §7.8.
- The file's size is checked before it is read. A newer `schemaVersion` is opened read-only and never written (DATABASE_SCHEMA §6). The recent-projects store does not do this yet: it treats a newer file as damaged and ignores a failed set-aside (`app/src/main/storage/recent.ts:20`, `:57`), so the settings service must not copy it.
- Writes are coalesced to one every 500 ms, as proposed above, and a pending write is flushed on quit.
- `settings:changed` (IPC-82) tells every editor window about a change. It is not yet in `app/src/shared/schema/channelNames.ts`.
- Errors and logs name the store and an error code, never a path or a value.

**Note (2026-12-15, M8, DEV-059 as built).** The service is `app/src/main/storage/settings.ts`, and the status stays PROPOSED.
- The channels return, and IPC-82 carries, a snapshot with the save state and any file notice ([IPC_SPEC.md](../03-architecture/IPC_SPEC.md) §7.8, as-built note).
- `settings:changed` is now in `app/src/shared/schema/channelNames.ts`.
- A newer file means defaults for the session, never written. A link or folder makes the session read-only ([DATABASE_SCHEMA.md](../03-architecture/DATABASE_SCHEMA.md) §6, settings note).
- The flush on quit runs again for each quit until a write fails ([SECURITY.md](../06-quality/SECURITY.md) §3, M8 evidence).
- DEV-059's tests are evidence toward the REQ-10 validation above; REQ-04's tests come with DEV-057.

**Note (2026-12-16, MG-1, DEV-063 as built; owner's answers Q1 to Q5).** The status stays PROPOSED.
- **Folder settings** are set only from a `settingsFolder` grant, through IPC-77, and are checked in main for existence, writability and free space (SYS-05 AC2). A missing folder, a file, or a folder that cannot be written is refused. Less than 1 GiB free **[A]** is kept, with a warning.
- **Writability is proved by creating and removing a file,** not by `access(W_OK)`, which can misreport Windows permissions.
- **Folder paths stay in main.** The renderer sees each folder's name ([IPC_SPEC.md](../03-architecture/IPC_SPEC.md) §7.8, DEV-063 note).
- **Settings `schemaVersion` 2** has a pure v1 → v2 migration ([DATABASE_SCHEMA.md](../03-architecture/DATABASE_SCHEMA.md) §7). A build that knows only version 1 opens a version 2 file read-only, with the "newer" banner, as §6 intends.
- **The settings are read.** The project and export dialogs start in the set folders, so they are not stored unused (CMP-69).

---

## DEC-024 · Job scheduling by resource class and memory

**Status:** PROPOSED · **Date:** 2026-12-11 · **Related:** REQ-01, REQ-08, REQ-11, DD-04, DD-05, PQ-12, C-05, TR-04, TR-21, AA-12, TE-04, TE-12; [API_SPEC.md](../03-architecture/API_SPEC.md) §2.1; [DATABASE_SCHEMA.md](../03-architecture/DATABASE_SCHEMA.md) §5.7

**Context.**
- REQ-01 sets a limit of 2 GPU slots.
- The assessment found that video memory (VRAM) is the likely limit (TR-04).
- The minimum tier has no discrete GPU, so a GPU slot count means little there (C-05).
- The owner decided limits per resource class (DD-05, answering PQ-12).

**Proposal.**
- **Each task declares its class and memory.** The class is `gpu`, `cpuHeavy` or `light`, and the task gives a memory estimate.
- **Admission.** A task starts when its class has a free slot and its memory estimate fits. Otherwise it stays queued (API_SPEC §2.1).
- **Limits come from the hardware.** They are sized from the detected hardware profile (ARC-21), and the user can override them.
- **Exports run one at a time** by default.
- **Six task statuses** (DD-04).

**Alternatives considered.**
- *One global limit of 2 GPU slots* (REQ-01 AC3): it means little without a discrete GPU, and DD-05 replaces it.

**Consequences.**
- Scheduling depends on reliable hardware detection (AA-12).
- The numbers for each class are not set yet; they come from TE-04 and TE-12 ([PERFORMANCE.md](../06-quality/PERFORMANCE.md)).
- Whether exports take a GPU slot is still design question DQ-22.

**Validation required before acceptance.**
1. TE-04 and TE-12 test detection and admission on both tiers. This needs machines for both tiers (B-05, B-06).
2. The owner approves the limits.

**Phase 8 note (2026-12-12).** No AI job runs in the MVP (gate outcomes, MVP_SCOPE §5.1). The task service still schedules exports and imports; per-resource limits for AI wait for TE-12 and the first gated feature.

---

## DEC-025 · Local-only AI in the MVP

**Status:** PROPOSED · **Date:** 2026-12-11 · **Related:** REQ-08, REQ-09, FR-19, NFR-07, PQ-10, PQ-13, C-14, PQ-17; [AI_ENGINE.md](../04-engines/AI_ENGINE.md) §9; [ARCHITECTURE.md](../03-architecture/ARCHITECTURE.md) §3

**Context.**
- REQ-08 asks for local-first AI.
- The owner accepted PQ-10, which defines what "Local only" covers ([MVP_SCOPE.md](../01-product/MVP_SCOPE.md) §7).

**Proposal.**
- **No AI over the network.** No AI inference and no data upload go over the network.
- **Downloads only on request.** Model downloads and update checks happen only when the user starts them.
- **Loopback is allowed.** Traffic to local runtimes on the loopback address is allowed. Ollama is reached on 127.0.0.1 only and runs with its cloud features disabled.
- **Voice engines are local only** ([PROJECT_SCHEMA.md](../03-architecture/PROJECT_SCHEMA.md) §7.15).
- **No telemetry** (NFR-07).
- **Paid cloud models are Deferred** (MODEL-05). The credential store and paid-call gate (ARC-30) are reserved interfaces only.

**Alternatives considered.**
- *Optional cloud providers in the MVP*: they need credentials and the paid-call gate.
- *A cloud voice for Khmer on the minimum tier*: not in the MVP (PQ-13).

**Consequences.**
- AI quality depends on the user's hardware.
- Khmer voice needs the recommended tier (PQ-13).
- REQ-08 AC5 is outside the MVP ([MVP_SCOPE.md](../01-product/MVP_SCOPE.md) §3).

**Validation required before acceptance.**
1. A network-monitoring test during the MVP scenario (MODEL-04 criterion 1; AI_ENGINE §9).
2. The owner decides PQ-17: whether the app runs its own Ollama.

---

## DEC-026 · Cut-out characters as the MVP character model

**Status:** PROPOSED · **Date:** 2026-12-11 · **Related:** REQ-07, REQ-09, DD-01, PQ-07, PQ-11, C-08, MR-10, TR-22; [CHARACTER_ENGINE.md](../04-engines/CHARACTER_ENGINE.md) §2–§4; [PROJECT_SCHEMA.md](../03-architecture/PROJECT_SCHEMA.md) §7.5, §7.6

**Context.**
- The owner decided that the design's "Rigged" character type is "Cut-out" in the MVP (DD-01, answering PQ-11).
- Users supply the part images (PQ-07).
- This entry records the engineering model behind those decisions.

**Proposal.**
- **Three character kinds:** `static`, `cutout` and `voiceOnly` (CHARACTER_ENGINE §2).
- **A cut-out character is made of part images** in a hierarchy, with pivots, parenting, rotation limits and swap sets. The mouth swap set drives lip sync.
- **Sprite poses are a `pose` swap set,** not a separate kind.
- **Converting Static to Cut-out** is one command with undo.
- **Bones are Deferred** (PROJECT_SCHEMA §7.7).

**Alternatives considered.**
- *Skeletal rigs with IK and auto-rig* (the design's "Rigged"): deferred by DD-01.
- *Automatic rigs from a single image*: not assumed possible ([PRODUCT_VISION.md](../01-product/PRODUCT_VISION.md) §9).

**Consequences.**
- The demo characters have no part images, so a fixture pack is needed before the cut-out pipeline can be shown or tested (MR-10, C-08, TR-22).
- The readiness checklist (CHAR-06) has no requirement behind it ([TRACEABILITY_MATRIX.md](../06-quality/TRACEABILITY_MATRIX.md) Q-01).

**Validation required before acceptance.**
1. No experiment in [POC_PLAN.md](../05-development/POC_PLAN.md) is assigned to this choice.
2. The REQ-07 character criteria are tested once the fixture pack exists.
3. The owner approves the engineering model.

---

## DEC-027 · A provenance record for AI output

**Status:** PROPOSED · **Date:** 2026-12-11 · **Related:** REQ-08, REQ-09; [PROJECT_SCHEMA.md](../03-architecture/PROJECT_SCHEMA.md) §7.23; [AI_ENGINE.md](../04-engines/AI_ENGINE.md) §10

**Context.** The design asks the interface to mark AI-generated content (`design/docs/MOCK_DATA_SPEC.md:7`). Keeping engine and model versions with the work also lets a result be explained later.

**Proposal.**
- **Each piece of AI output has a record** saved in the project. The record holds:
  - the kind, engine, model and model version;
  - the parameters;
  - the inputs and outputs;
  - the task and the time.
- **The prompt** is kept only for AI plans. It stays in the user's project and never goes into logs.
- **The record outlives its output.** When an output is deleted, its record stays and marks it deleted.

**Alternatives considered.**
- *No record*: AI output cannot be marked or explained.
- *Keeping only a hash of the prompt*: an open owner question (PROJECT_SCHEMA §14).

**Consequences.**
- Projects can contain prompts. That is the user's own data, but it matters if projects are shared.
- The schema grows with each new kind of AI output.

**Validation required before acceptance.**
1. The owner decides whether prompts are kept.
2. No experiment is assigned. The AI feature tests check that records are written.

---

## DEC-028 · Packaging with electron-builder and NSIS

**Status:** PROPOSED · **Date:** 2026-12-11 · **Related:** DEC-001, T-16, PQ-05, TE-08; [TECH_STACK.md](../03-architecture/TECH_STACK.md) §3; [DEPLOYMENT.md](../07-operations/DEPLOYMENT.md) §2, §5

**Context.** DEC-001 left the packaging tool open. The app must bundle FFmpeg and, later, Python sidecars.

**Proposal.**
- **electron-builder 26.x with the NSIS installer target,** staying on 26.x until version 27 is stable.
- **Executables stay outside the archive.** FFmpeg, the sidecars and any native modules are unpacked from the app archive, because Electron cannot start processes from inside it (TECH_STACK §3).
- **Updates are checked only when the user asks** (DEPLOYMENT §5).

**Alternatives considered.**
- *Electron Forge 8*: Squirrel.Windows, WiX MSI or experimental MSIX. The status of its Vite plugin conflicts between its release notes and its documentation. It is the fallback.
- *An MSI installer*: `electron-updater` does not support it.

**Consequences.**
- The code-signing route is still an owner decision (PQ-05). No route gives immediate SmartScreen trust.
- Updates through `electron-updater` work only with the NSIS target.

**Validation required before acceptance.**
1. The Windows packaging part of TE-08. It needs a Windows machine (B-05).
2. The owner approves.

**Phase 8 note (2026-12-12).** macOS joined the MVP (owner, 2026-12-12). electron-builder also produces the macOS app and DMG; signing and notarization are SR-48 and need an Apple developer account, which is the owner's decision. Nothing was packaged in Phase 7; see DEC-032.

**Note (2026-12-16, M9 stage 1, DEV-150).** The owner approved electron-builder 26.18.0 with the M9 plan. The Windows packaging part of validation item 1 has run in part, on Windows 11 (TESTED):
- `pnpm package:win` builds an unsigned NSIS installer from `app/electron-builder.yml`. The installer is configured as per-user, with a folder choice, no desktop shortcut, and app data kept on uninstall. None of this has been seen at install time yet.
- The fuses of SECURITY.md §14 item 2 are applied by electron-builder's `electronFuses` option and read back from the built executable.
- The packaged smoke test (`app/scripts/smoke-packaged.mjs`) passed 10 of 10 checks on an earlier build. The current build, with the security-review fixes, has not been smoke-tested: the owner does not want the app window opened on the development PC ([DEPLOYMENT.md](../07-operations/DEPLOYMENT.md) §14).
- Executables are not unpacked yet, because no FFmpeg is bundled before DEV-033.
- The archive is reduced to `out/` and `zod`: 19,566,642 bytes in the current build, against 195,230,926 with every production dependency. The installer is 132,144,024 bytes.
- Installing, updating and uninstalling (TC-004) have not run.
- electron-builder cannot build the macOS target on Windows (its source, DEV-150 research), so the DMG needs a Mac.

The status stays PROPOSED.

---

**Note (2026-12-19, M9 stage 2a, DEV-150).** The macOS part of validation item 1 has run in part, on the owner's Mac (Apple silicon), TESTED: electron-builder 26.18.0 builds an unsigned (ad-hoc) arm64 DMG; the fuses read back from the built app as SECURITY §14 requires; the packaged smoke test passes (16 passed, 1 skipped). electron-builder signed the app with `com.apple.security.cs.disable-library-validation` by default, so an explicit entitlements file is needed before signing. Not run: Developer ID signing and notarization (DEV-034), the DMG on a clean Mac, an update over an older version. Details: [DEPLOYMENT.md](../07-operations/DEPLOYMENT.md) §15. Status unchanged.

## DEC-029 · LGPL FFmpeg build

**Status:** PROPOSED · **Date:** 2026-12-11 · **Related:** REQ-11, T-12, MR-12, PQ-16, AA-11, TE-07, TE-12; [TECH_STACK.md](../03-architecture/TECH_STACK.md) §7; [LICENSES.md](../06-quality/LICENSES.md) §3; [EXPORT_ENGINE.md](../04-engines/EXPORT_ENGINE.md) §4

**Context.**
- FFmpeg is LGPL 2.1 or later by default, but libx264, libx265 and several filters are GPL.
- libfdk_aac makes a build impossible to redistribute.
- The LGPL's obligations are listed on FFmpeg's legal page (TECH_STACK §7).

**Proposal.**
- **Bundle an LGPL shared build** of FFmpeg, with no x264, x265 or fdk-aac.
- **Call `ffmpeg.exe` directly** through the process supervisor, with arguments as an array.
- **H.264 uses hardware encoders:** NVENC, Quick Sync or AMF. Windows Media Foundation is the software fallback.
- **Audio uses FFmpeg's native AAC encoder.**
- **The LGPL obligations are tracked** in [LICENSES.md](../06-quality/LICENSES.md).

**Alternatives considered.**
- *A GPL build with x264*: a better software encoder, but GPL terms. It is used only as a reference in TE-07.
- *`ffmpeg-static`*: it ships GPL binaries.
- *`ffmpeg.wasm`*: slow, and limited to 2 GB.
- *BtbN's prebuilt "lgpl" build*: it is LGPL v3 and includes OpenH264, so it needs legal review first.

**Consequences.**
- No software H.264 encoder is free of licence questions (MR-12). The minimum tier relies on Quick Sync.
- Codec licensing needs legal review before release (PQ-16).

**Validation required before acceptance.**
1. TE-07 and TE-12 (AA-11): every Must preset encodes on both tiers.
2. A legal review.
3. The owner approves.

**Phase 8 note (2026-12-12).** No LGPL build was tested (PF-10); no ready-made macOS LGPL build was found in Phase 7, so one may have to be built from source with the encoder list limited to platform encoders (VideoToolbox on macOS). A fallback that avoids shipping FFmpeg for encoding is WebCodecs in the export window, which TE-11 ran as an alternative, plus an MP4 muxer; it is not evaluated for licence or quality. Legal review (PQ-16) is still required before release.

**Note (2026-12-16, DEV-033 research).** Read-only research, recorded in [TECH_STACK.md](../03-architecture/TECH_STACK.md) §7.1 and [LICENSES.md](../06-quality/LICENSES.md) §10; nothing was built or tested.
- **BtbN's "lgpl" build** (an alternative above) is still LGPL v3 and still compiles in OpenH264. It also compiles in opencore-amr and gmp. It ships no source, and its daily builds are deleted after 14 days.
- **Other builders:** gyan.dev's builds are all GPLv3. No ready-made LGPL build exists for macOS on Apple silicon.
- **FFmpeg 9.1's configure:** Media Foundation, VideoToolbox, AMF, ffnvcodec, libvpl and OpenH264 are on none of the version3, GPL or non-free lists. So a build without OpenH264, opencore-amr and gmp reports "LGPL version 2.1 or later".
- **Proposed route (PROPOSED):** a minimal shared FFmpeg 9.1, built by us on each platform from the signed release tarball, with a pinned configure line and the source hosted with the binaries. BtbN's build is for comparison only.
- **WebCodecs** stays a weak fallback: H.264 support is optional in its specification.
- **Next:** three experiments are proposed in TECH_STACK §7.1, each needing the owner's approval. The legal review (PQ-16) is still required; 13 draft questions are in LICENSES §10.

The status stays PROPOSED.

---

**Note (2026-12-19, M9 stage 2a, DEV-033).** The app's FFmpeg needs were read from the code and recorded in [DEV-033](../05-development/tasks/DEV-033.md): the `rawvideo` and `wav` demuxers, the `pipe` and `file` protocols, the `vflip`, `scale` and `format` filters, the `aac` encoder, the `mp4` muxer, `h264_videotoolbox` on macOS and `h264_mf` on Windows; ffprobe for WAV, MP3, Ogg and FLAC. This is the input for the minimal configure line the proposed route needs. Nothing was downloaded or built. The macOS pass criterion (a spawn under library validation) now also depends on the app not carrying `disable-library-validation`. Status unchanged.

**Note (2026-12-19, M9 stage 2b, DEV-033).** The proposed route ran on the owner's Mac (Apple silicon), from the PGP-verified `ffmpeg-9.1.tar.xz` (the key's identity is not trust-certified; its fingerprint was not cross-checked with a second source). A minimal shared arm64 build, with no `--enable-version3`, GPL, non-free or OpenH264, reports "LGPL version 2.1 or later"; `-buildconf` names none of those options and no local path; `-encoders` lists `h264_videotoolbox` and `aac`. All six built-in presets encode with the app's exact arguments, also from the signed copy inside the packaged app, and ffprobe reads WAV, MP3, Ogg Vorbis and FLAC (TESTED, synthetic input; see [DEV-033](../05-development/tasks/DEV-033.md)). The configure line is pinned in `app/scripts/build-ffmpeg-macos.sh`. Not done: the Developer ID signing and notarization test (it needs the Apple account), the Windows build (B-05), the legal review (no reviewer named), and the hosting of the source and configure text (LIC-04; PQ-06). Status unchanged.

**Note (2026-12-19, local use only, DEV-033).** The owner dropped the legal review (PQ-16), Windows (B-05), signing and source hosting, because the app is used only on their own Mac and is not released. The status stays PROPOSED, valid for local use only; it cannot be ACCEPTED while validation item 2 (the legal review) is not done. Only the macOS part of validation item 1 has run.

## DEC-030 · App pages served from a custom app protocol

**Status:** PROPOSED · **Date:** 2026-12-11 · **Related:** DEC-001, DEC-019, SR-08, SR-13, AA-09, TE-08; [SECURITY.md](../06-quality/SECURITY.md) §2, §3, §14; [IPC_SPEC.md](../03-architecture/IPC_SPEC.md) §11

**Context.**
- Electron's security checklist recommends serving local pages from a custom protocol instead of `file://` (item 18).
- A CSP header cannot be applied to `file://` pages (item 7).
- [SECURITY.md](../06-quality/SECURITY.md) SR-08 and SR-13 depend on this. Until now, ARCHITECTURE and IPC_SPEC covered only the media scheme `ms-media:` (SECURITY Q-04).

**Proposal.**
- **A privileged app scheme for pages.** It is registered before the app's `ready` event and handled with `protocol.handle`.
- **It serves only the packaged renderer files,** read-only, with the CSP as an HTTP header (SR-13).
- **It stays separate from `ms-media:`,** which serves project media (IPC_SPEC §11).
- **The `grantFileProtocolExtraPrivileges` fuse is turned off** in release builds (SECURITY §14).
- **The scheme name and its privileges** are chosen in TE-08.

**Alternatives considered.**
- *`file://` pages*, Electron's default with `loadFile`: no CSP header, and they need the file-protocol privileges the fuse would remove.
- *A CSP in a `<meta>` tag only*: weaker than the header Electron prefers (SR-13).

**Consequences.**
- There is one more protocol handler to secure and test.
- Routing must work under the scheme. The candidate router uses hash or memory history ([TECH_STACK.md](../03-architecture/TECH_STACK.md) §2).

**Validation required before acceptance.**
1. TE-08 (AA-09) checks four things:
   - the pages load from the scheme with the CSP header;
   - `file://` is refused;
   - the fuse is off in the release build;
   - the app still works with the fuse off.
2. The owner approves.

## DEC-031 · A lightweight, repository-based development harness

**Status:** PROPOSED · **Date:** 2026-12-12 · **Related:** DEC-006, DEC-010, DEC-011, DEC-012, KI-17, KI-18; [HARNESS_ARCHITECTURE.md](../05-development/harness/HARNESS_ARCHITECTURE.md), [TASK_LIFECYCLE.md](../05-development/harness/TASK_LIFECYCLE.md), [QUALITY_GATES.md](../05-development/harness/QUALITY_GATES.md)

**Context.**
- Phase 6 asks for a controlled workflow for Claude Code and the advisory agents: task tracking, quality gates, evidence, session recovery and approvals.
- No application code exists, so code gates (type check, build, app tests) cannot run yet.

**Proposal.**
- **Native first:** Claude Code rules, skills, permission rules and one `PreToolUse` hook, plus standard-library Python scripts in `scripts/harness/` with `unittest` tests in `tests/harness/`. No orchestration framework and no new agents.
- **Task records** in `docs/05-development/tasks/` carry an eleven-status lifecycle and reuse the DEV IDs; [TASKS.md](../05-development/TASKS.md) keeps its four statuses and stays the only inventory. `HD-nn` IDs are for harness demonstrations only.
- **Seven gates** (G1 to G7). A task is complete only when every mandatory gate is PASS (or NOT_APPLICABLE with a reason), the evidence file backs it, and the owner approves. An unexecuted check is never PASS.
- **Four new skills:** `task-plan`, `task-complete`, `session-handoff`, `docs-consistency`. Other workflows stay deferred (AI_DEVELOPMENT_WORKFLOW §6.2).
- **Scripts support both machines:** `python` and `python3` allow rules; the hook is written in Node.
- **One optional GitHub Actions workflow** runs the checks on pull requests; it has not run.

**Alternatives considered.**
- *An agent framework (LangGraph, CrewAI, AutoGen):* more moving parts than the problem needs; no demonstrated requirement.
- *Extending TASKS.md to eleven statuses:* a large table would carry per-task detail it was not built for.
- *Instructions only:* cheap, but nothing would stop a false "done".

**Consequences.**
- Part of the harness is ADVISORY by nature (agent choice, context loading). The scripts check records and evidence afterwards, not the model's behaviour.
- A task record is one more file per active task.
- Live loading of the hook, the deny rules, the skills and the agents is not yet confirmed (KI-17).

**Validation required before acceptance.**
1. The live checklist in [HARNESS_RUNBOOK.md](../05-development/harness/HARNESS_RUNBOOK.md) §6 passes in a session started inside the repository.
2. The harness tests pass on the Windows machine (KI-18).
3. The owner approves.

**Note (2026-12-27; status stays PROPOSED).** `run_gates.py` now computes G3 for `code` tasks: the checks that `app/scripts/check-all.mjs --list-code` names, including the production build. A computed G3 result replaces a saved one, and a kept entry carries its commands with it ([QUALITY_GATES.md](../05-development/harness/QUALITY_GATES.md) §4). There is still no format or general lint check.


## DEC-032 · macOS (Apple silicon) as an MVP platform

**Status:** PROPOSED · **Date:** 2026-12-12 · **Related:** FR-22, SYS-11, DEC-028, DEC-029, SR-48, B-05, B-06; [MVP_SCOPE.md](../01-product/MVP_SCOPE.md) §1 row 9; [ARCHITECTURE.md](../03-architecture/ARCHITECTURE.md) §16.7

**Context.**
- The MVP named Windows 11 only (FR-22 Deferred), with Windows minimum and recommended tiers.
- Every Phase 7 result came from one macOS M3 Pro; no Windows machine was available (B-05, B-06).
- The owner added macOS to the MVP on 2026-12-12. The owner confirmed the same day: added, not swapped for Windows.

**Proposal.**
- **Two MVP platforms:** Windows 11 x64 and macOS on Apple silicon (arm64). Linux stays Deferred.
- **macOS builds** are produced by electron-builder (DEC-028), signed with a Developer ID, hardened runtime, notarized (SR-48). Bundled executables are arm64 and signed.
- **Encoders:** VideoToolbox H.264 on macOS through the LGPL FFmpeg build (DEC-029).
- **Hardware tier for macOS** is named by the owner; until then macOS performance is recorded, not passed (PERFORMANCE §8).

**Alternatives considered.**
- *Windows only (status quo):* every platform-specific decision would wait for B-05 with no evidence.
- *macOS only:* contradicts the Windows-first requirement in the design handoff (`design/docs/PRODUCTION_HANDOFF_REQUIREMENTS.md:5`).

**Consequences.**
- Release needs an Apple developer account (cost; owner's decision) and a notarization step in the release checklist.
- Tests run on both platforms before release; Windows-specific checks (NTFS, junctions, process trees, Quick Sync) still need B-05.
- The handoff's Windows paths (`D:\MotionStudio`) are already replaced by first-run folder choice (C-12).

**Validation required before acceptance.**
1. A signed, notarized build opens on a clean Apple-silicon Mac without a Gatekeeper block (SYS-11 criterion 3).
2. The owner names the macOS minimum hardware.
3. The owner approves.

**Note (2026-12-19, DEV-034).** The owner chose the recommended answers in [DEV-034](../05-development/tasks/DEV-034.md) (this record is the owner's statement of 2026-12-19, "recommended for all"): (1) no minimum hardware is named yet; macOS performance stays "recorded, not passed" until a lower-spec Apple-silicon Mac is measured; the owner's Mac is the development and recommended machine; (2) an Apple developer account is needed before any public macOS build and before the signing and notarization test, and internal alpha builds stay ad-hoc signed and labelled unsigned; (3) Cmd replaces Ctrl for every command REQ-04 and SYS-03 name with Ctrl, with no extra macOS-only shortcuts (the exact map is still to be written and checked against SYS-03); (4) the macOS scenario is recorded on the owner's Mac with the packaged build, and the 2026-12-18 run stays labelled a development-build run. The owner signs on their own machine; no credential reaches the repository or the AI session. Validation item 2 stays open: no tier is named. Status unchanged.

## DEC-033 · AI Director deferred; one command layer kept for every edit

**Status:** PROPOSED · **Date:** 2026-12-12 · **Related:** AI-01, AI-02, REQ-08, TE-04, PF-12, PF-13, DEC-009, DEC-027, SR-30; [MVP_SCOPE.md](../01-product/MVP_SCOPE.md) §1 row 7; [ARCHITECTURE.md](../03-architecture/ARCHITECTURE.md) §16.4

**Context.**
- TE-04: 37 of 72 plans valid (51.4 %) against a 95 % gate with Qwen3.5 4B through Ollama. Times in frames reached 76.4 % in a recorded variant. The validator refused every invalid plan.
- The owner deferred AI-01 and AI-02 on 2026-12-12.

**Proposal.**
- **The AI Director is not built in the MVP.** No LLM runtime, model or prompt UI ships. The design's AI controls are hidden or disabled with a reason (MVP_SCOPE §2.1).
- **The command registry is built anyway** (ARCHITECTURE §16.4): every manual edit is a named command with a strict input schema, a `validate` step against project invariants and Immer patches for undo.
- **When the AI Director returns,** it produces a list of `{ id, input }` steps for the same registry, uses a read-only projection of the document as context with times in frames (PF-12, TE-04 finding 2), and must pass a new gate run.

**Alternatives considered.**
- *Frames as the model's time unit plus validator-driven repair:* untested under a gate; 76.4 % is the best recorded value.
- *Another or larger model:* not approved; heavier on the minimum tier.

**Consequences.**
- No AI runtime, model download or model manager in the MVP; DEC-024 and PQ-17 leave the critical path.
- REQ-08 criteria for the Director are recorded as outside the MVP.
- The command layer costs no extra work: undo, history labels and invariants need it regardless.

**Validation required before acceptance.**
1. The command registry passes its unit tests with DEV-043 (MS-01) and the TIME-05 undo criteria in MS-02.
2. The owner approves.

**Note (2026-12-25; status stays PROPOSED).** The command registry of the second point was not built; edits are ordinary commands in `app/src/shared/commands/`. For plans, the third point is replaced by [DEC-061](#dec-061--a-story-plan-is-a-closed-list-of-shots-and-actions-and-code-builds-it), PROPOSED: a plan names shots and actions, and code builds them. The AI Director stays Deferred.

## DEC-034 · Project schema version 1 closes PF-11 and PF-12

**Status:** PROPOSED · **Date:** 2026-12-12 · **Related:** PF-01, PF-11, PF-12, DEC-014, DEC-017, CHAR-02, CHAR-03; [PROJECT_SCHEMA.md](../03-architecture/PROJECT_SCHEMA.md) §15; `experiments/contracts/`

**Context.**
- Stage G kept the camera, pivots, parents and swap tracks in a side file, because the TE-10 experiment file had no fields for them (PF-11). The planner's shape differed from the document (PF-12).
- PROJECT_SCHEMA already defines those fields; part-level key paths were missing (CHARACTER_ENGINE Q-01).

**Proposal.**
- Add `part.<partId>.<x|y|rotation|scaleX|scaleY>` key paths.
- Production implements the full schema as **one** document; no side files.
- Any AI context is a computed projection, never a second stored shape.
- Copied asset paths are confined to `assets/` (PF-01).
- Gated, Could and Deferred collections stay in the file and are empty in the MVP.

**Alternatives considered.**
- *Animate parts only through swap sets:* no smooth arm movement; fails the design's character motion.
- *A side file per character:* two saves for one document; Stage G showed the cost.

**Consequences.**
- The evaluator must apply part keys on top of each part's rest pose (DEV-032 follow-up, ARCHITECTURE §16.3).
- No schema version change is needed when a gated feature fills its collection.

**Validation required before acceptance.**
1. The contract tests pass (TESTED 2026-12-12: 51 of 51, negative control 34 fail).
2. DEV-032 shows part keys evaluated and rendered identically in preview and export.
3. The owner approves.

**Note (2026-12-13).** The owner approved building M6 on this decision ("Approve M6 and all nine decisions as recommended"). DEV-032 runs first in M6 and provides validation item 2. The status stays PROPOSED.

**Note (2026-12-13, as built).** Validation item 2 is met within the approved tolerance: `app/e2e/characters.e2e.test.ts` exports two five-part characters with part and swap keys and finds the expected part at every sampled point, in the decoded frames and in Preview ([results](../../experiments/character-parts/RESULTS.md)). Part keys are offsets added to the rest pose (`app/src/shared/evaluator/rig.ts`). In the editor, a part edit in a scene always makes a key at the playhead; the rest pose is edited only in Character Studio [A] ([M6 report](../M6_CHARACTERS_REPORT.md) §4). Item 3, the owner's approval, is open. The status stays PROPOSED.

**Note (2026-12-14).** The owner approved M6 and its decisions ("Yes, approve M6 and all seven as recommended", [M6 report](../M6_CHARACTERS_REPORT.md) §10), including that a part edit in a scene always makes a key. DEV-032 is COMPLETED. The status stays PROPOSED, as decisions stay PROPOSED until tier validation (owner decision, 2026-12-12; TASKS DEV-030).

## DEC-035 · Export path hardening from the proof of concept

**Status:** PROPOSED · **Date:** 2026-12-12 · **Related:** DEC-021, DEC-029, PF-04, PF-05, PF-06, PF-07, PF-14, PF-16, SR-43 to SR-45; [EXPORT_ENGINE.md](../04-engines/EXPORT_ENGINE.md)

**Context.** TE-07, TE-11, TE-14 and Stage G showed the hidden export window and FFmpeg path working on macOS, with byte-identical preview and export frames, and found six issues.

**Proposal.**
- Frames are **copied** over `MessageChannelMain` (a transferred ArrayBuffer arrives as null in Electron 45.7.0, PF-14), with at most four frames in flight.
- FFmpeg and ffprobe start from bundled absolute paths (SR-43) with `-protocol_whitelist file,pipe` and `file:` paths (SR-45); colour tags are set explicitly; error output is redacted.
- Frame and audio messages are schema-checked; the port goes to one listener through the context bridge (SR-44).
- Never call PixiJS `extract` on a live scene node; read back the whole frame.
- Parity tests use fast-motion frames or a stronger measure (PF-16).

**Alternatives considered.**
- *WebCodecs in the export window* (TE-11 alternative): no bundled encoder licence question for video, but needs an MP4 muxer and an audio encoder path; not evaluated for licence or quality.

**Consequences.** One copy per frame; TE-11 measured 128.5 fps on macOS with copying, above the 30 fps export need. Each Electron upgrade re-tests PF-14.

**Validation required before acceptance.**
1. The export tests pass on each MVP platform with the shipped FFmpeg build.
2. The owner approves.

## DEC-036 · Sidecar hardening, kept for gated features

**Status:** PROPOSED · **Date:** 2026-12-12 · **Related:** DEC-020, PF-02, PF-03, PF-08, PF-09, SR-41, SR-42, SR-46, SR-47; [API_SPEC.md](../03-architecture/API_SPEC.md) §3

**Context.** TE-06 passed every protocol check for a stdio JSON-RPC sidecar. The review found four gaps. No sidecar ships in the MVP (DEC-033, MVP_SCOPE §5.1).

**Proposal.** When the first sidecar returns: model checksums verified by main before `hello`; containment on real paths with links refused; no network for sidecar processes; `test.*` job kinds compiled out of release builds; a consent record before any voice cloning.

**Alternatives considered.** *FastAPI on loopback:* works (TE-06) but adds a listening port to defend; kept as a fallback only.

**Consequences.** None for the MVP build; the rules are ready for the first gated feature.

**Validation required before acceptance.**
1. The sidecar tests cover each rule.
2. The owner approves.

## DEC-037 · Production repository structure: one app, module folders

**Status:** PROPOSED · **Date:** 2026-12-12 · **Related:** DEC-006, DEC-031, ARC-01 to ARC-33; [ARCHITECTURE.md](../03-architecture/ARCHITECTURE.md) §15

**Context.** The Phase 8 brief illustrates a monorepo with about ten packages. The project has one developer, one application and no second consumer of any module.

**Proposal.** One Electron application in `app/` with `src/main`, `src/preload`, `src/renderer` and `src/shared` (pure modules), dependency rules checked by a script, no empty folders created before M0. `sidecars/` appears only when a gated feature returns.

**Alternatives considered.**
- *A pnpm monorepo with packages per engine:* clearer boundaries, but more build configuration, versioning and tooling for one consumer.
- *Everything in the renderer:* breaks the evaluator's purity and the main-process authority.

**Consequences.** Boundaries depend on the import-rule script; splitting a folder into a package later is a mechanical move. **Open:** the package manager. DEC-001's Phase 5 text says npm; Phase 7's experiments used pnpm (`experiments/pnpm-lock.yaml`). The owner chooses before M0 (DEV-035).

**Validation required before acceptance.**
1. M0 creates the structure with the import-rule script failing on a forbidden import (negative test).
2. The owner approves.

**Owner note (2026-12-12, DEV-035).** The open package-manager question is settled: **pnpm**. Status unchanged: PROPOSED.

**M0 note (2026-12-12).** Validation item 1 now has evidence. M0 created `app/` with the four source folders, and `app/scripts/check-imports.mjs` fails on forbidden imports; its negative fixtures are in `app/test/unit/imports.test.ts` (TESTED, macOS). A separate type check of `src/shared` with no DOM or Node types guards the "no host globals" rule. `app/` is a standalone pnpm project with its own lockfile. Item 2 (owner approval) is open. Status unchanged: PROPOSED.

## DEC-038 · Experiment code is reference, not production

**Status:** PROPOSED · **Date:** 2026-12-12 · **Related:** DEC-007, DEC-037; [EXPERIMENT_REUSE_PLAN.md](../05-development/EXPERIMENT_REUSE_PLAN.md)

**Context.** Phase 7 left about 160 files of experiment code under `experiments/`. Some is close to production shape (the time base, the evaluator, the persistence functions); none was written to production standards.

**Proposal.** No file is copied from `experiments/` into `app/` unchanged. Each component is classified (REUSE DIRECTLY is not used; REFACTOR BEFORE REUSE, REIMPLEMENT, RETAIN AS FIXTURE, RETAIN AS REFERENCE, DISCARD, DEFER) in the reuse plan. Code ported from an experiment brings its tests and cites the experiment in the commit. `experiments/` stays runnable for reproduction.

**Alternatives considered.** *Promote experiment folders to packages:* fastest, but carries test-only shortcuts (for example `test.*` job kinds, PATH lookups) into production.

**Consequences.** Some re-typing; in exchange, every production module passes the coding standards and security rules from the start.

**Validation required before acceptance.** The owner approves.

## DEC-039 · Khmer voiceover with VoxCPM2 ahead of MS-10 (deviation)

**Status:** PROPOSED · **Date:** 2026-12-12 · **Related:** DEC-009, DEC-020, DEC-025, DEC-027, DEC-036, DEC-038; VOICE-06; TE-05; DEV-141; [VOICE_SETUP.md](../05-development/VOICE_SETUP.md)

**Context.** The owner asked for Khmer voiceover generated with VoxCPM2, using the community kit `chomroeun123/voxcpm2-khmer-tts-` (a Windows install script, a CLI and a video pipeline around the `voxcpm` package; no licence file in the ZIP the owner supplied). The roadmap puts voice in M6 (MS-10), behind gate TE-05, and MVP_SCOPE decision 8 keeps voice generation absent until the gate passes. On 2026-12-12, during M1, the owner chose to start now with: an engine interface and a minimal UI; the TE-05 environment and the `openbmb/VoxCPM2` weights already on the development machine (no new download or install); and a separate branch.

**Proposal.**
- A Python sidecar (`app/sidecars/voxcpm/voxcpm_sidecar.py`) speaks JSON-RPC 2.0 over stdio (DEC-020). It loads the pinned revision once, offline (`HF_HUB_OFFLINE=1`), without the denoiser (TE-05 finding 2), and passes the text with `normalize=False`.
- `app/src/main/supervisor/voxcpm.ts` is the only code that spawns it (ARC-19): a minimal environment, `python -I`, one line at a time, cancel between chunks, restart after a crash.
- Khmer text is cut in TypeScript (`app/src/shared/text/khmer.ts`) at sentence marks (។ ៕ ? !), then at ICU word boundaries, never inside a grapheme cluster. The characters are never changed; Latin digits only raise a warning.
- Each line becomes a take: a 48 kHz PCM WAV under `assets/audio/`, an audio asset with `origin.kind = 'generated'`. The project schema's existing `voices`, `lines` and `takes` shapes (PROJECT_SCHEMA §7.15, §7.16) are filled instead of staying empty. "Sync to scenes" builds the Voiceover track of `audioClips`, which the later timeline and export read.
- Voice consistency comes from one voice profile (style text, cfg, steps, a fixed seed applied before every chunk) and an optional reference take. The reference must be a take of this project's own synthetic voice; cloning a person stays Deferred (VOICE-08).
- The `VoiceEngine` interface in `app/src/main/voice/service.ts` keeps other engines possible.

**Alternatives considered.**
- *Run the kit's `khmer_tts.py` as a separate tool and import its WAVs:* no app changes, but the owner wanted generation inside the app.
- *A FastAPI service on loopback:* adds a listening port (DEC-036).
- *The fine-tune `ravuthz/VoxCPM2-khmer`:* not downloaded. Its format, size and licence are NOT VERIFIED.

**Consequences.**
- A Khmer voice feature exists before its quality gate. The UI says that native listeners have not rated it.
- The development build depends on a local Python environment (by default the TE-05 one). A release build has no sidecar packaging yet, so the voice engine reports "unavailable" there.
- PROJECT_SCHEMA §15 (empty `voices`/`lines`/`takes`, import-only origin) no longer holds on this branch. Take files sit in `assets/audio/` rather than `audio/voice/<lineId>/`, so the existing purge-on-save rule (IPC_SPEC Q-02) covers them.
- The `ms-media:` handler now answers byte-range requests (206, `Content-Length`), which audio elements need for duration and seeking.
- IPC: `voice:status`, `voice:generate` (one line, synchronous, not the task-based IPC-96 shape) and `voice:cancel`, plus the `voice:progress` event. The CSP gains `media-src ms-media:`.

**Validation required before acceptance.**
1. Native Khmer listeners rate intelligibility and naturalness at an agreed threshold (TE-05, PQ-13, D-05).
2. The `voxcpm` code licence and the weights' usage terms are verified for commercial use (TECH_STACK §15 marks the code licence NOT VERIFIED).
3. Sidecar packaging and model management exist for release builds (MS-08), with DEC-036's checksum and containment rules.
4. Windows is tested (only macOS on Apple silicon was run).
5. The owner approves.

**Note 2026-12-19 (DEV-141 review).** The owner approved DEV-141 with conditions; this entry stays PROPOSED. A security review of main found that the voice-reference rule above ("a take of this project's own synthetic voice") was not enforced in main (V-1, V-2). The fix is merged to main (PR #47, 804312d; condition C1 met): main accepts a reference only if the asset is audio, generated by `voxcpm2`, and its current hash is in an app-data ledger of hashes this app generated (`generated-voice.json`); the project schema also refuses an imported recording as a voice anchor. Consequence: a project opened on another computer cannot use its earlier takes as references until a take is generated there. The `voxcpm` code licence, the weights' terms and the community kit's provenance are a release blocker (validation 2). Since built (2026-12-19, on `main`, not yet reviewed by the owner): V-4, the sidecar refuses to load model files whose SHA-256 differs from the pinned table; V-6, a packaged build ignores `MS_VOXCPM_PYTHON`. Still open: an AI label on exports (V-3), and checksums for the sidecar's Python packages (part of C5).

---

## DEC-040 · M1 project and asset interfaces as built

**Status:** PROPOSED · **Date:** 2026-12-12 · **Related:** DEC-014, DEC-017, DEC-019; [IPC_SPEC.md](../03-architecture/IPC_SPEC.md) §7, §8; [PROJECT_SCHEMA.md](../03-architecture/PROJECT_SCHEMA.md) §7.24, §15; [M1 report](../M1_PROJECTS_ASSETS_REPORT.md). The number DEC-039 is used on the voice branch (`feat/req-09-khmer-tts`), so this entry starts at DEC-040.

**Context.** M1 built the project and asset channels before the task service (DEV-048) and the event layer exist. Some IPC_SPEC shapes assume both.

**Proposal.**
- `assets:import` (IPC-20) and `assets:replace` (IPC-22) return their result directly, not `{ taskId }`, until DEV-048 builds the task service.
- The renderer derives the save state from the store's revisions; there is no `project:saveState` event (IPC-80) and no `assets:availability` watcher (IPC-85). Availability is computed at open and after relink.
- New channel IPC-19 `project:undoDelete` (D1). `project:delete` waits 10 s before the move to the trash, and pending deletes run at quit.
- `project:open` (IPC-18) has no `lock` field: a held lock returns `E_CONFLICT`.
- Save As gives the copy a new project ID. Undo and redo raise the revision, so undoing back to the saved state shows "Unsaved changes".
- Schema version 1 leaves out `Asset.folder` and `tags`, `Character.voiceId`, `Scene.status` and `prompt`, `subtitles`, and the subtitle and effect layer kinds. Adding them back needs a schema version bump (PROJECT_SCHEMA §15).
- Main accepts in a saved document only linked paths it chose itself or read from disk.

**Alternatives considered.** *Build the task service first:* delays M1 by DEV-048. *Restore the omitted fields as optional now:* avoids a later bump but writes fields nothing reads yet.

**Consequences.** IPC-20 and IPC-22 change shape when DEV-048 lands. History entries have no `mergeKey` yet; M2 needs one before timeline drags.

**Validation required before acceptance.** DEV-048 replaces the synchronous results; the owner approves.

**Note (2026-12-13).** The owner approved M1 with this entry as recommended ("Approve M1 and all four decisions as recommended"). It stays PROPOSED until DEV-048 replaces the synchronous results.

---

## DEC-041 · Unused copied media is removed when the project closes

**Status:** PROPOSED · **Date:** 2026-12-12 · **Related:** DEC-017, DEC-040; IPC_SPEC Q-02; PROJECT_SCHEMA §7.24.

**Context.** The owner chose on 2026-12-12 that a removed asset's file is deleted at the next save (Q-02). The M1 architecture review found that undo history outlives a save (PROJECT_SCHEMA §7.24): delete an asset, save, then Undo would restore a record whose file is gone. Replace, Relink and Import followed by Undo had the same gap, and an import racing a save could lose its new file.

**Proposal.** Main removes copied files under `assets/` that nothing uses when the project closes, when undo history ends. It keeps every file named by the saved `project.json` and by this folder's recovery snapshot, and deletes nothing when `project.json` cannot be read. Relinking a copied asset writes a new file instead of overwriting the old one. Folders under `assets/` that are symbolic links are never purged.

**Alternatives considered.**
- *At save, but keep files undo can reach:* the renderer would have to send main the asset IDs in its history.
- *Only on an explicit "Remove unused media" action:* no surprise deletions, but files pile up.

**Consequences.** Unused files stay on disk while the project is open. A crash leaves them until the next close.

**Validation required before acceptance.** The owner confirms this timing for Q-02.

**Note (2026-12-13).** The owner confirmed this timing ("Approve M1 and all four decisions as recommended"). The status stays PROPOSED, as for the other entries settled by the owner; moving it to ACCEPTED is the owner's call.

---

## DEC-042 · M2 scene editor rules and interfaces as built

**Status:** PROPOSED · **Date:** 2026-12-13 · **Related:** DEC-008, DEC-015, DEC-021, DEC-033; ANIMATION_ENGINE §3, §5, §6; PROJECT_SCHEMA §7.24; [M2 report](../M2_SCENE_EDITOR_REPORT.md).

**Context.** M2 built the evaluator, the PixiJS stage and the editor for image layers (DEV-046, DEV-060 part, DEV-080 subset). The architecture review of 2026-12-13 found choices that the specifications leave open, and changes to the `StageRenderer` interface of ANIMATION_ENGINE §6.

**Proposal.**
1. **Groups and the camera are always active.** Clips decide when a background or object layer is drawn; a group draws its children whenever they are active. A new layer gets one clip from tick 0 to the end of the project.
2. **`StageRenderer` as built** (`app/src/renderer/stage/StageRenderer.ts`): `init`, `render`, `resize`, `onTexture`, `onContextLost`, `onContextRestored`, `invalidate` and `dispose`. The `textures` member of §6 is dropped; textures load inside the renderer by asset ID through `ms-media:`. `readPixels`, a "frame ready" wait and an OffscreenCanvas path are still needed before export (M4, TE-14).
3. **One undo step per gesture.** The project store has `begin`, `preview`, `commit` and `cancel` for drags, and a merge key for repeated edits (nudges, typed values) within 1.5 s. Autosave skips while a gesture is open; Save and Save As commit it first.
4. **Saved files sort entity keys**, so undo restores the same bytes.
5. **Ungroup bakes the group's transform into its children.** The result is exact for uniform scale; with non-uniform group scale and rotated children, or values at a limit, it is approximate.
6. **History entries carry a label but no ID or selection.** Undo does not restore the selection.

**Alternatives considered.**
- *Clips on groups too:* more control, but nothing in M2 can edit them; possible in M3 with the timeline.
- *Textures passed in by the caller (§6 as written):* the renderer would depend on the asset service; rejected for M2.
- *A transaction object instead of begin/commit:* equivalent; the store functions were simpler to test.

**Consequences.**
- Edit paths read and write `base` values. When keys arrive in M3, a drag on an animated property must write a key instead, or the inspector must stay read-only for it (it is read-only now).
- The clip `assetId` override of PROJECT_SCHEMA is not applied by the evaluator yet.
- ANIMATION_ENGINE §6 must be updated to match, or this entry superseded, before M4.

**Validation required before acceptance.** M3: keys and the timeline work with these gesture rules (TIME-05 AC1 across three editors). M4: export draws through the same renderer and matches preview (ANIM-07 AC2, TE-14). The owner's review.

**Note (2026-12-13).** The owner approved these rules as built for M2 ("Approve M2 and all four decisions as recommended"). The status stays PROPOSED until M3 and M4 give the validation above.

**Note (2026-12-17, DEV-058).** Item 6 no longer holds: history entries now carry an ID and a selection snapshot, and Undo restores the selection (DEC-049). The original text above is kept.

---

---

## DEC-043 · M3 key, timeline and playback rules as built

**Status:** PROPOSED · **Date:** 2026-12-13 · **Related:** DEC-022, DEC-042; ANIMATION_ENGINE §4, §6; INTERACTION_SPEC §4; DD-08, DD-16, DD-17; [M3 report](../M3_TIMELINE_ANIMATION_REPORT.md).

**Context.** M3 added keys, the camera, the timeline, the in/out range and playback (DEV-047, DEV-062 part, DEV-081, DEV-090). The specifications leave some rules open, and the architecture review of 2026-12-13 found cases where an edit could land on the wrong frame or a value could leave its range.

**Proposal.**
1. **Keyed edits.** An edit to a property that has keys writes a key; a property without keys keeps writing its `base` value (DEC-042). The key goes on the frame where the gesture or the typing began, not where the playhead is when it ends. A drag, a seek or a step stops playback first. A new key's ease is linear **[A]**. Removing a property's last key keeps the value it had there as the `base` value, so nothing jumps.
2. **Limits hold during interpolation.** `propAt` clamps an interpolated value to the property's limits, and the camera's roll to ±15°, so a custom curve that overshoots cannot leave the range (ANIMATION_ENGINE §4).
3. **Drags check the document they started from.** Previews apply to the gesture's base document (DEC-042), so key and clip drags check overlap and order against that document too.
4. **Saved files sort every object's keys,** not only the entity maps (extends DEC-042 item 4), so an undo that puts a deleted property back gives the same bytes (TIME-05 AC1).
5. **Clip rules.** A clip starts at or after 0, lasts at least one frame and ends by the project's end; clips on one track do not overlap. A refused drag keeps the last allowed position and shows the reason. Times always snap to frames; with snapping on, also to 0, the end, the playhead, scene edges, the range and other clips' edges within 6 screen px; Alt turns snapping off for one drag.
6. **Range.** I sets the in point at the playhead, O sets the out point at the end of the playhead's frame. An inverted or out-of-project range is corrected (swapped or clamped), with a message saying what changed.
7. **Playback clock.** The transport reads a `Clock` interface (`now()` in seconds). In M3 it is the system timer; the audio output clock replaces it in M4 (DEC-022 note). Each frame snaps the tick to a frame start, so what is shown is always evaluated from the document. Looping with a range plays the range; Alt+L and Alt+J double the speed in that direction up to 4× (DD-08).
8. **Values no specification sets, marked [A] in the code:** a new key's ease (linear), the Stage view at 75 % zoom, safe areas at 93 % and 90 %, timeline zoom 10 to 600 px per second (80 at first), at most 2000 ruler labels.

**Alternatives considered.**
- *Key at the playhead when the edit ends:* simpler, but a value typed before a seek landed on the wrong frame (review finding).
- *Clamp overshoot only when saving or exporting:* the canvas would show values that export cannot; rejected.
- *Leave overshoot unclamped:* allowed by the custom-curve range, but it breaks CAM-01 AC1 and the scale and opacity limits; rejected pending the owner's view.
- *Audio clock now:* no audio until M4; the interface keeps the change local.

**Consequences.**
- `Clock.now()` is too thin for the audio clock: M4 needs output latency and a start offset, so the interface will grow (architecture review).
- Reverse and fast playback have no audio rule yet; M4 must decide (silence is the usual choice) before audio plays.
- `PROP_LIMITS` and the camera roll limit moved into the evaluator; commands re-export them.

**Validation required before acceptance.** M4: playback against the audio clock stays frame-accurate (TIME-03), and export matches preview with keys and the camera (ANIM-07 AC2, TE-14). The owner's review.

**Note (2026-12-13).** The owner approved these rules as built for M3 ("Approve M3 and all six decisions as recommended"), including clamping overshooting curves and, for M4, no audio at fast or reverse speeds. The status stays PROPOSED until M4 gives the validation above.

**Note (2026-12-13, M4).** The audio clock as built:
- **The clock is supplied by the audio engine.** `TransportTarget.clockFor(tick, rate)` returns the audio engine's output clock after scheduling the sound. The clock reads `getOutputTimestamp()`, or `currentTime` minus `outputLatency`.
- **The thin `Clock` stayed thin.** It is not extended with latency or a start time.
- **Fallback:** if the context is not running 0.3 s after play **[A]**, that play keeps time with the system timer.
- **Speeds:** fast and reverse playback stays silent on the timer.

Validation so far:
- The export matches the preview pipeline: the same evaluator and mix graph, with the decoded sound within one frame (M4 report §2).
- Frame accuracy of live playback against the audio clock is NOT VERIFIED (M4 report §8).

The status stays PROPOSED.

---

## DEC-044 · Development FFmpeg from a fixed path list, VideoToolbox only

**Status:** PROPOSED · **Date:** 2026-12-13 · **Related:** DEC-029, DEC-035; API_SPEC §2.2, §4; EXPORT_ENGINE §4; DEV-033, DEV-049; [M4 plan](../05-development/tasks/M4_PLAN.md).

**Context.** M4 needs FFmpeg and ffprobe for audio probing and MP4 export. The shippable LGPL build (DEV-033) does not exist yet. The only build on the development Mac is Homebrew's `ffmpeg version 9.0.1`, configured with `--enable-gpl --enable-libx264 --enable-videotoolbox` (`ffmpeg -buildconf`, 2026-12-13). API_SPEC §2.2 allows executables only by absolute path from a fixed table, never from a project, a setting or the renderer.

**Proposal.**
1. **Development builds** (not packaged) look for `ffmpeg` and `ffprobe` in a fixed list of absolute paths: `/opt/homebrew/bin` and `/usr/local/bin` **[A]**. Nothing is read from `PATH`, the environment, a setting or a project.
2. **Packaged builds** look only in their own unpacked resources. Until DEV-033 ships a binary there, ffprobe-based audio import and export are unavailable, and the pre-export check blocks with "No H.264 encoder is available".
3. **Encoders:** video only `h264_videotoolbox`, audio only FFmpeg's native `aac`. libx264 and other GPL components are never selected.
4. **The binary is never bundled, copied or committed.**
5. The tool's version is recorded at startup (API_SPEC §5).

**Alternatives considered.**
- *Read `FFMPEG` from the environment:* convenient, but any process that sets it chooses what the app runs; rejected.
- *Bundle the Homebrew build:* GPL; cannot ship (DEC-029); rejected.
- *Wait for DEV-033:* blocks M4 on a legal review; rejected for development.

**Consequences.**
- Development exports work only on Macs with Homebrew FFmpeg in one of the listed folders; Windows needs DEV-033 or a later entry.
- EXPORT-01 AC2 (software encoder on the minimum tier) stays PARTIAL until DEV-033.

**Validation required before acceptance.** DEV-033 replaces the development lookup with the bundled LGPL build, and the legal review is recorded. The owner's review.

**Note (2026-12-13).** The owner approved this rule for development with the M4 plan ("Approve M4 as recommended"). The status stays PROPOSED.

**Note (2026-12-13, as built).** `findTools` in `app/src/main/supervisor/tools.ts` follows items 1 and 2. The encoders are checked once at startup, and the version's first line is logged. The arguments select only `h264_videotoolbox` and `aac`, and a unit test runs a real encode checked with ffprobe (`app/test/unit/exportEncode.test.ts`). The status stays PROPOSED.

**Note (2026-12-14, M8, Windows development).** For Windows development builds the owner chose one fixed folder inside the repository (M8, DEV-160). Item 1 now also lists, on Windows only, `vendor/ffmpeg/bin` under the app folder (`app.getAppPath()`, which is `app/` in a development build) **[A]**, where the developer copies `ffmpeg.exe` and `ffprobe.exe` (`app/src/main/supervisor/tools.ts:22`, `:24`).
- Git ignores `app/vendor/` (`.gitignore:12`), and the packaging in DEV-033 must leave it out, so item 4 still holds.
- PATH, the environment, settings and projects are still never read, and packaged builds are unchanged.
- The desktop tests now use the app's own lookup (`app/e2e/helpers.ts:33`) instead of their own macOS paths.
- Item 3 is unchanged, so MP4 export on Windows still stops at "No H.264 encoder is available" until a Windows encoder is decided.

The status stays PROPOSED.

**Note (2026-12-14, M8, Windows encoder).** The owner chose Windows Media Foundation (`h264_mf`) for MP4 export on Windows, the fallback DEC-029 proposes. This replaces the last bullet of the note above.
- Item 3 now reads: video uses `h264_videotoolbox` on macOS and `h264_mf` on Windows; audio uses only `aac`. libx264 and other GPL components are still never selected (`app/src/main/export/ffmpegArgs.ts:12`, `:78`).
- The startup check looks for the platform's encoder (`:111`). Other platforms have none, so their pre-export check blocks.
- The hardware encoders (Quick Sync, NVENC, AMF) wait for B-05 and B-06.
- A unit test encodes with the development FFmpeg's encoder and checks the MP4 with ffprobe and a decoded frame (`app/test/unit/exportEncode.test.ts:126`). It ran and passed with `h264_mf` on Windows 11 on 2026-12-14.
- Whether `h264_mf` encodes every preset on both hardware tiers is still NOT VERIFIED (TE-07, TE-12).

**Note (2026-12-19, M9 stage 2b, DEV-033).** Item 2 now has a macOS build: `app/electron-builder.yml` copies the staged LGPL FFmpeg into `resources/bin` (`mac.extraResources`), and the packaged app's smoke test S2 finds both tools and the encoders (16 of 16 checks passed on the ad-hoc build). The Windows build still has none (B-05). The lookup code is unchanged.

**Note (2026-12-19, local use only, DEV-033).** Item 4 means the development Homebrew binary is never bundled; it does not forbid the self-built LGPL FFmpeg that the macOS build now bundles in `resources/bin` (item 2 and the note above). The owner uses the app only on their own Mac and does not release it. The status stays PROPOSED.

The status stays PROPOSED.

## DEC-045 · Re-parenting a part keeps its rest pose

**Status:** PROPOSED · **Date:** 2026-12-13 · **Related:** CHAR-02, DEC-034; CHARACTER_ENGINE §3; DEV-100; [M6 report](../M6_CHARACTERS_REPORT.md) §4, §10.

**Context.** A part's rest pose (x, y, rotation, scale) is stored relative to its parent. When a part is moved to another parent, either the stored values stay, so the part can jump on screen, or they are recomputed so it stays where it is. CHARACTER_ENGINE §3 does not say which. The architecture review of M6 raised it.

**Proposal.** `reparentPart` (`app/src/shared/commands/characters.ts`) keeps the stored rest pose and refuses cycles. The change is one undo step, so a jump can be undone at once.

**Alternatives considered.**
- *Compensate:* recompute the rest pose from the old and new parents' matrices at rest, so the part stays in place. Keys on the part are offsets and are not recomputed, so the part can still move in animated frames; it also adds rounding to the stored values.
- *Ask each time:* an extra dialog for a frequent rigging step.

**Consequences.**
- Re-parenting can move a part on screen; the person then drags it or types its position.
- Existing keys keep their meaning as offsets from the rest pose.

**Validation required before acceptance.** The owner's review, and feedback from rigging real characters.

**Note (2026-12-14).** The owner chose to keep the rest pose as built for the MVP ([M6 report](../M6_CHARACTERS_REPORT.md) §10 item 2; "Yes, approve M6 and all seven as recommended"). Feedback from rigging real characters is still needed, so the status stays PROPOSED.

---

## DEC-046 · M8 motion presets and text layers as built

**Status:** PROPOSED · **Date:** 2026-12-15 · **Related:** ANIM-04, ANIM-05, SYS-06, ARC-32, PQ-08, DD-21, DD-22, TR-12, TR-24; ANIMATION_ENGINE §7, §8; PROJECT_SCHEMA §7.12, §15; TECH_STACK §4; DEV-082.

**Context.** DEV-082 adds the three PQ-08 presets and text layers. The specifications do not say where the MVP presets are defined, what applying a preset again does, how the stage measures a text box, or when a font counts as loaded. The architecture review of DEV-082 (2026-12-15) asked for these rules to be recorded.

**Proposal.**
1. **Presets are defined in app code** (`app/src/shared/commands/presets.ts`). Each has keys at fractions of one cycle, with an ease, an offset as a fraction of the layer's size and, for Slide in and Fade out, an opacity.
   - Applying one writes keys of X or Y position (and opacity when the preset has it) from the playhead for loops × length ÷ speed, snapped to frames. It is one undo step named after the preset (DD-21).
   - Nothing about the preset is saved: `entities.presets` stays empty and clips have no `presetId` (PROJECT_SCHEMA §7.12 note).
2. **Values are relative** to the layer's value at the start, read with the preset's own range left out. Applying the same preset again at the same place gives the same keys; it does not add to the earlier offset. Keys inside the range are replaced; keys outside it are kept.
3. **Settings:** speed 0.25× to 2×; loops 1 to 10, for the looping preset only; direction of travel left, right, up or down.
4. **Text box.** The stage measures text with the rules PixiJS uses to draw it, in one module that the editor, Preview and export share (`app/src/renderer/stage/textMetrics.ts`):
   - width: the widest line, each line the larger of its advance and its ink width;
   - height: the number of lines × the line height, which is the larger of a Latin sample's ink and the font's own ascent plus descent.
   - The app replaces PixiJS's `CanvasTextMetrics.measureFont` to give that line height (`app/src/renderer/stage/pixiStage.ts`). It is a public static, not a documented extension point.
5. **Font readiness** is decided from `document.fonts.load()`: a family and set of characters is ready when every face it returns has the status `loaded`.
   - `document.fonts.check()` is not used: a system font of the same name made it report true.
   - Until then the layer draws nothing. The export window waits for every text layer's fonts and fails the export if one does not load.
   - Readiness is remembered per family and set of characters, for at most 4096 entries; the oldest is dropped first.
6. **One family per layer, with no fallback list.** The inspector offers the bundled font for a script it finds, and export's pre-flight check warns for each layer and script (EXPORT_ENGINE §2; TR-24).

**Alternatives considered.**
- *Save presets in the project* (`entities.presets` and `Clip.presetId`, PROJECT_SCHEMA §7.12): the MVP schema keeps them empty and no screen shows a clip's preset. Deferred to user-defined presets.
- *Offset from the current value, earlier preset keys included:* each new application moved the layer further (review finding); rejected.
- *Keep PixiJS's own `measureFont`:* it clipped Khmer stacks by 2 px in export (TR-12 note in [INITIAL_TECHNICAL_RISKS.md](../03-architecture/INITIAL_TECHNICAL_RISKS.md) §9); rejected.
- *`document.fonts.check()`:* reported a system font as the bundled one; rejected.
- *A fallback font list per layer:* would fix mixed scripts in one layer, but changes the schema; left to the owner (TR-24).

**Consequences.**
- PixiJS stays pinned exactly; an upgrade must pass the Khmer export check in `app/e2e/text.e2e.test.ts` (TECH_STACK §4 note).
- An applied preset cannot be edited or removed as one unit; its keys are ordinary keys.
- Letters outside a layer's font depend on the computer's fonts (TR-24).

**Validation required before acceptance.**
1. DEV-082's tests for ANIM-04 AC1 and AC2, ANIM-05 AC1 and SYS-06 AC1 and AC2 pass (Windows 11, 2026-12-15; [DEV-082](../05-development/tasks/DEV-082.md)).
2. A native reader reviews the Khmer rendering (ANIM-05 AC2).
3. The same checks pass on macOS.
4. The owner approves, including whether "from the playhead for the preset's length" meets ANIM-04's "over the chosen range".

**Note (2026-12-16).** The owner approved M8 ("approve M8, keep the rest open", [M8 report](../M8_MVP_INTEGRATION_REPORT.md) §12). The range question of item 4 and the native reader of item 2 stay open, and macOS is not run, so the status stays PROPOSED.

---

## DEC-047 · One shortcut registry with scopes and physical-key bindings

**Status:** PROPOSED · **Date:** 2026-12-15 · **Related:** REQ-04, SYS-03, ARC-26, DEC-023, DD-08, DD-23, DEV-057, DEV-059, DEV-034; [M8_PLAN.md](../05-development/tasks/M8_PLAN.md).

**Context.**
- The shortcuts are written in several key handlers: the editor (`app/src/renderer/features/editor/EditorScreen.tsx`), the project shell (`app/src/renderer/shell/ProjectRuntime.tsx:179-204`: Ctrl+S, Z, Y, O and N), Preview, the layers panel and the timeline. REQ-04 asks for one registry that every screen, Settings and the command palette use.
- The architecture, security and UI reviewers checked DEV-057 and DEV-059 before they are built. The owner approved their recommendations on 2026-12-15 ("approve all decisions as recommended").

**Proposal.**
1. **Where it lives.**
   - `app/src/shared/shortcuts/` holds the action table (action ID, label, scope, default bindings, whether the action is fixed, whether it may run while typing), the binding format, the conflict check and the schema of saved overrides. It is shared because main validates writes with it.
   - `app/src/renderer/shortcuts/` holds the effective bindings (defaults plus overrides), one window `keydown` dispatcher, and the key text that Settings, the palette and tooltips show. Screens register handlers for actions and no longer read keys themselves.
2. **Names.** "Shortcut", "action ID" and "binding"; never "command" or "key", which already name undoable edits (`app/src/shared/commands/`) and animation keys.
3. **Bindings use physical keys** (`KeyboardEvent.code`) in a fixed modifier order, for example `Mod+Shift+KeyB`. `Mod` matches Ctrl or Cmd, as the code does today; Settings shows "Ctrl" until DEV-034 settles macOS. Key events during IME composition are ignored (ARC-26).
4. **Scopes and conflicts.**
   - The global scope contains the editor, which contains the canvas, the timeline and the layers panel. Preview is a scope of its own. An open dialog suspends every other scope.
   - The most specific scope runs first.
   - **A conflict** is the same binding in the same scope, or in a scope that contains it or that it contains (owner, D1). Sibling scopes may share a binding.
   - Replace leaves the other action unbound; Cancel changes nothing; Reset restores one action or the whole section.
5. **Typing guard,** in the dispatcher only: a binding without Ctrl or Cmd never fires while a text field has focus. An action may opt in; Save does, Undo does not.
6. **Reserved bindings** cannot be assigned, and main refuses them as well as the interface (owner, D2; DD-23): Esc and Tab, which the design reserves; reload, developer tools and quit; the clipboard, select-all and undo keys; and any binding with Ctrl+Alt, which is AltGr on many layouts. The exact list is fixed with DEV-057's tests.
7. **Moved into the registry in M8:** the shortcuts of the editor, Preview, the project shell, the layers panel and the timeline. **Kept local and listed read-only in Settings:** Esc cancelling a canvas drag, tree navigation, Enter and Esc in text fields, and the dialog, menu and tab keys.
8. **Electron's default menu is replaced** (owner, D7). When an app sets no menu, Electron installs a default one whose View menu has Reload and Toggle Developer Tools ([menu API](https://github.com/electron/electron/blob/main/docs/api/menu.md) and [menus tutorial](https://github.com/electron/electron/blob/main/docs/tutorial/menus.md), accessed 2026-12-15). The app sets none: `app/src/main/` has no `setApplicationMenu` or `removeMenu`, and the windows set no menu option (`app/src/main/windows.ts:17-38`). DEV-057 replaces it after technical research; whether macOS needs the Edit menu for copy and paste is NOT VERIFIED.
9. **Ctrl+K** opens the palette and can be rebound, with Reset (owner, D5).
10. **Persistence** follows DEC-023 and DATABASE_SCHEMA §5.1: overrides only, from action ID to bindings, with an empty list meaning unbound.

**Note (2026-12-19, DEV-034).** Item 3's "until DEV-034 settles macOS" is settled as a proposal: Cmd takes the place of Ctrl in the 15 `Mod` defaults, with no extra macOS-only shortcuts ([INTERACTION_SPEC.md](../02-design/INTERACTION_SPEC.md) §9.1). Three code changes follow and are not made: macOS key text, `Mod` as Cmd only on macOS, and Cmd+H, Cmd+M and the system keys reserved on macOS. Status unchanged.

**Alternatives considered.**
- *A hotkey library:* a new dependency, and M8 plans none ([M8_PLAN.md](../05-development/tasks/M8_PLAN.md), "Dependencies to install").
- *Each screen reads a shared map in its own handler:* the handlers drift apart, against REQ-04 AC1 and AC2.
- *Electron menu accelerators:* they have no focus scopes and do not see text-field focus.
- *Conflicts across the whole app,* as in the prototype: stricter than REQ-04's "within a scope", and sibling scopes such as Preview and the editor could not share a key.
- *Conflicts only in the same scope,* REQ-04's wording: a binding in both the editor and the canvas scope would hide one of the two without a warning.

**Consequences.**
- One `keydown` listener for shortcuts; every shortcut needs an action ID.
- The M2 and M3 keyboard tests must pass unchanged after the move.
- The handlers in the editor and Preview move after DEV-082 is committed, because DEV-082 changes those files.
- The dialog scope fixes a likely bug, found by reading the code and not yet run: the Export dialog sits inside the editor's key handler and handles only Tab (`app/src/renderer/ui/Dialog.tsx:51-64`), so keys such as S may reach the editor while the dialog has focus. DEV-057 adds a test for it first.

**Validation required before acceptance.**
1. DEV-057's tests for REQ-04 AC1 to AC5 (AC1, AC2 and AC5 are expected PARTIAL; see DEV-057).
2. The M2 and M3 keyboard tests pass unchanged.
3. A test with a Khmer or Korean keyboard layout shows that bindings still match.
4. The owner approves.

**Note (2026-12-15, DEV-057, built; status stays PROPOSED).**
- **Built:** the registry, the dispatcher with scopes and the typing guard, the project shell, Preview and the editor on the registry, the palette (item 9) and tooltips that read the registry. Validation items 1 to 3 have tests ([DEV-057.md](../05-development/tasks/DEV-057.md) completion summary). Two things differ from the text above: the Export-dialog case is now tested, and some Alt+arrow handlers in the layer tree and the timeline stay local (`app/src/renderer/features/editor/LayersPanel.tsx:103`, `Timeline.tsx:284`, `:339`, `:472`); the owner decides whether they move into the registry.
- **Item 8, researched and built.** The app sets its own menu at startup, before Electron installs the default one (`app/src/main/menu.ts`): macOS has the app, Edit and Window role menus and no View menu; Windows and Linux have no menu; a development run adds a Develop menu with Reload, Force Reload and Toggle Developer Tools. Windows set `devTools` off when the app is packaged.

  | Claim | Status | Source | Accessed |
  |---|---|---|---|
  | The default menu has File, Edit, View and Window; it is installed only if the app set no menu | VERIFIED | [menu API](https://github.com/electron/electron/blob/main/docs/api/menu.md), `shell/browser/api/electron_api_menu.cc` (main branch, no version shown) | 2026-12-15 |
  | `Menu.setApplicationMenu(null)` suppresses the default menu, and on Windows and Linux removes the menu bar | VERIFIED | the same page | 2026-12-15 |
  | `webPreferences.devTools: false` stops `openDevTools()`; it does not stop `executeJavaScript` | VERIFIED | [web-preferences](https://github.com/electron/electron/blob/main/docs/api/structures/web-preferences.md), `electron_api_web_contents.cc` | 2026-12-15 |
  | The running app's default menu has Reload (CmdOrCtrl+R), Force Reload, Toggle Developer Tools (Alt+Command+I), Actual Size, Zoom In, Zoom Out and Toggle Full Screen | TESTED | a probe of the built app on macOS, Electron 45.7.0, a development run | 2026-12-15 |
  | The built menu has no such item: unit test on all three platforms and a desktop test (`app/test/unit/menu.test.ts`, `app/e2e/menu.e2e.test.ts`) | TESTED | macOS, Electron 45.7.0 | 2026-12-15 |
  | macOS needs an Edit menu for copy, paste and undo in text fields | NOT VERIFIED | the pages do not say | 2026-12-15 |
  | Copy and paste work in text fields on Windows and Linux with no menu | NOT VERIFIED | not stated, not tested | 2026-12-15 |
  | What menu remains on macOS after `setApplicationMenu(null)` | NOT VERIFIED | the page describes Windows and Linux only | 2026-12-15 |
  | A real Cmd or Ctrl+Z reaches the app's undo, not the Edit menu's | NOT VERIFIED | automation cannot send native menu keys | 2026-12-15 |

  The three NOT VERIFIED behaviours need a manual run of real keystrokes on a packaged build on each platform (SECURITY.md §14 item 7). The Edit menu stays on macOS until then.

**Note (2026-12-15, DEV-057 review).**
- **Owner decision:** the Alt+arrow handlers in the layer tree and the timeline stay local. Settings lists them read-only under "Keys that work only where they apply" (`app/src/renderer/features/settings/ShortcutsSection.tsx`), and REQ-04 AC2 stays PARTIAL for M8. Moving them into the registry is left to a later milestone. This adds them to the local keys of item 7.
- **Review fixes:** the palette's `run()` now applies the limits of a key press (no dialog action, nothing while a modal is open, focus scopes), the playback tooltips read the registry, and the palette scrolls its highlighted row into view.

---

## DEC-048 · Navigation shell: typed routes, one leave guard, the route from the hash

**Status:** PROPOSED · **Date:** 2026-12-16 · **Related:** SYS-02, SYS-08, REQ-05, Q-04, DQ-25, DD-02; DEC-047; DEV-056; [MUST_GAPS_PLAN.md](../05-development/tasks/MUST_GAPS_PLAN.md) (Decision A); [DEV-056 record](../05-development/tasks/DEV-056.md).

**Context.** The app had plain routes (`app/src/renderer/router.tsx`) and 31 `navigate()` calls with a literal path. REQ-05 asks for deep links to tabs and items, a leave guard from every source, back and forward, and the route kept on reload. In react-router 8.5.4 a router uses only the last blocker registered with it and warns "A router only supports one blocker at a time" (`app/node_modules/react-router/dist/development/lib/router/router.js:1341`).

**Proposal.**
- **Typed routes** (`app/src/renderer/nav/routes.ts`): every destination is built by `href(route)` and checked by `parseRoute(path)`. A grep test fails on a literal path outside `nav/` and the route table.
- **One leave guard:** a pathless root layout (`nav/RootLayout.tsx`) wraps every route and holds the only `useBlocker`. Screens and dialogs register guards (`useLeaveGuard`). A source with a side effect asks first (`go.after`, for example Close project) and then navigates with `LEAVE_OK`.
- **Back and Forward:** the root layout follows the router's entries, so the palette offers Go back and Go forward only when there is somewhere to go. No keys yet: Alt+←/→ waits for the owner (MUST_GAPS_PLAN, Needs approval 4).
- **Route on reload:** the hash router keeps the route in the URL, so a reload restores it. A relaunch loads the index without a hash and follows "On launch" (the approved Q-04 reading). The hash is validated at start, and an unknown route opens Home. Nothing is stored in `localStorage`, which changes MUST_GAPS_PLAN's Decision A (owner, 2026-12-16, DEV-056 Q2).

**Alternatives considered.**
- *A `useBlocker` in each guarded screen:* only the last one would work.
- *The route copied to `localStorage`:* it would also bring the route back after a relaunch, against the approved reading, and it adds a stored value that has to be validated.
- *Paths as strings with a lint rule:* no lint plugin is assumed (DEC-037), and a typed builder also checks the tab and item values.

**Consequences.**
- A new screen adds its route to `nav/routes.ts`, and a new unsaved state calls `useLeaveGuard`.
- A second `useBlocker` anywhere would silently disable the guard, and a test forbids it.
- A fix link that comes from main (a task's `fix.route`) is used only when `parseRoute` accepts it.
- After a crash reload no project is open, so a restored editor route shows "No project is open" until the recovery offer reopens it.

**Validation required before acceptance.** The owner's review; the DEV-056 dom and unit tests; a security-reviewer pass on route validation (MUST_GAPS_PLAN, Security); a reload checked on the desktop machine (stage C).

## DEC-049 · One toast system, with Undo bound to a history entry

**Status:** PROPOSED · **Date:** 2026-12-17 · **Related:** SYS-04, REQ-06, DQ-05, DD-28, H18; DEC-042 item 6, DEC-048; PROJECT_SCHEMA §7.24; INTERACTION_SPEC §13; DEV-058; [DEV-058 record](../05-development/tasks/DEV-058.md).

**Context.** Before DEV-058, `ProjectRuntime` drew a toast host on three screen shells, so Home and the Library showed toasts through a different shell than the editor, and callers passed their own timeouts (19 of 62 calls). A toast's Undo compared object identity with the newest history entry, and Undo did not restore the selection (DEC-042 item 6). REQ-06 asks for one notification system, the DQ-05 durations, screen-reader roles, and an Undo that reverts exactly the command it announced and restores the selection.

**Proposal.**
1. **One host:** `app/src/renderer/ui/ToastHost.tsx`, mounted once in the root layout (DEC-048). It is the only reader of the toast list, and a test checks this. It always mounts two live regions: `role="alert"` for errors and `role="status"` for the rest.
2. **One API, no durations:** `toast({ tone, title, detail?, action?, undo? })`. The duration comes from DD-28 alone; `timeout` was removed from the API, and a test fails if a caller passes one.
3. **History IDs:** every history entry gets a numeric `id`. A merged entry keeps the first ID. The store's `lastApplied` names the entry the last `apply` or `commit` made, or is null when it changed nothing. `commandToast()` binds the toast's `undo` to that ID, so a command that changed nothing never gets an Undo that would revert an earlier one.
4. **Undo by ID, not selective:** `undoCommand(id)` undoes only while that entry is the newest. Otherwise it changes nothing and says "Already undone" or "Later changes came after it. Use Undo in the header to step back."
5. **Selection scopes:** a screen registers a scope (`state/selectionScopes.ts`) while it is shown. Each entry keeps `selectionBefore`, captured when the command starts. Undo restores it, and Redo restores `selectionAfter`, captured when Undo ran. Scopes: the editor (layers, clips, keys, audio track, part), the Characters screen (character and tab), Rigging (part) and the Library (asset). A scope that is not shown is skipped.

**Alternatives considered.**
- *Selective undo of an older entry:* it would apply inverse patches out of order, and the owner chose not to have it (Q5).
- *A queue of toasts (RQ:149):* an error that stays would hold back later Undo toasts. The owner chose replace with errors kept apart (DD-28).
- *Selection inside the document:* selection is view state (ARC-06) and must not reach `project.json`.

**Consequences.**
- A new screen whose commands change what is selected registers a scope.
- `selectionAfter` is the selection when Undo ran, not when the command finished, because callers change the selection after `apply`. This differs from PROJECT_SCHEMA §7.24.
- The deleted-project toast on Home is not a history step and keeps its own Undo action. At 5 s, with an unlimited pause on hover or focus, its Undo can come after main's DQ-07 window and then fails with "It could not be restored".
- REQ-06's `duration?` option is not offered.

**Validation required before acceptance.** The owner's review; the DEV-058 unit and dom tests; an NVDA or Narrator pass on the owner's Windows PC (D5) for REQ-06 AC3.

*Note (2026-12-18):* D5 is now the owner's Mac. A VoiceOver pass there is partial evidence only; the NVDA or Narrator pass waits for a Windows machine (B-05).

---

## DEC-050 · An in-app Edit menu in the editor header

**Status:** PROPOSED · **Date:** 2026-12-17 · **Related:** TIME-05 AC2, REQ-04, INTERACTION_SPEC §10; DEC-047 item 8, DEC-049; MUST_GAPS_PLAN (conflict 8, Decision D); [DEV-161 record](../05-development/tasks/DEV-161.md).

**Context.** TIME-05 AC2 says "The Edit menu shows the command name" (FEATURES §8), and INTERACTION_SPEC §10 says it shows "Undo <command name>". The app had no Edit menu where Windows users could see it. Windows and Linux set no application menu, and macOS has only the native Edit role menu, whose Undo does not name the command (DEC-047 item 8, `app/src/main/menu.ts`). Since M2, AC2 had been checked on the header's Undo and Redo buttons (M2 report:47). The design's editor header has a full menubar: File, Edit, View, Animation, AI and Help (`design/docs/SCREEN_INVENTORY.md:494`). The owner approved a small in-app Edit menu for MG-1 on 2026-12-16, and on 2026-12-17 chose an Edit menu only.

**Proposal.**
1. An "Edit" button in the editor header opens the shared `ui/Menu` (`app/src/renderer/features/editor/EditMenu.tsx`).
2. Its items are "Undo <label>" and "Redo <label>". Each label comes from the one project history: the newest entry of `past` and the first entry of `future`. Each item shows the registry's key text for `edit.undo` or `edit.redo` and runs the same `undo()` or `redo()` as the keys and the header buttons.
3. With an empty history, an item reads "Nothing to undo" or "Nothing to redo" and does nothing, so `ui/Menu` needs no disabled state.
4. `main/menu.ts` is unchanged. The native macOS Edit role menu stays, because copy and paste in text fields may depend on it (NOT VERIFIED, DEC-047 item 8).

**Alternatives considered.**
- *The design's full menubar:* larger, overlaps DEV-055's header work, and most of its menus have no MVP commands yet (the AI menu is Deferred). The owner chose the Edit menu only.
- *A native Edit menu with dynamic labels:* Windows has no menu bar by design (DEC-047 item 8), and Electron accelerators do not see focus scopes.
- *Reading AC2 as met by the header buttons:* left an unproven "menu" criterion.

**Consequences.**
- During a gesture, the menu names the step before the gesture, because `undo()` first cancels the gesture and then undoes that step. A dom test covers this.
- If the full menubar is built later, this menu becomes its Edit menu.
- The ui-ux-reviewer's review on 2026-12-17 found the following:
  - **Fixed:** ArrowDown on the button opens the menu, and the button stays highlighted while the menu is open. A command name longer than 36 graphemes is cut at a grapheme boundary and ends with an ellipsis.
  - **Deviations recorded, not changed:**
    - "Nothing to undo" is a focusable item with no `aria-disabled`, and it shows no toast (the owner's choice: no change to `ui/Menu`);
    - there are no clipboard or selection items;
    - the button is not a `role="menubar"` item, so ←/→ does nothing;
    - the button is 28 px high, like the other header links, where the prototype's is 26 px.
- Its placement next to the title is checked against the screenshots only in the desktop audit (stage C).

**Validation required before acceptance.** The owner's review; `app/test/dom/editMenu.test.tsx`; the screenshot comparison in stage C (D5).

---

## DEC-051 · Export estimates and memory admission

**Status:** PROPOSED · **Date:** 2026-12-18 · **Related:** EXPORT-02 AC3, REQ-11 AC4, TASK-02 AC2, IPC-40; [DEV-111 record](../05-development/tasks/DEV-111.md) (conflicts 2 and 3).

**Context.** IPC-40 may return an estimate (Should), and TASK-02 AC2 says a job whose memory need exceeds what is free is not started, with the reason shown. Node's `os.freemem()` and `process.availableMemory()` gave 0.57 GiB on a 18 GiB Mac whose `memory_pressure` reported 52 % free (tested 2026-12-18, Node v24.13.1), so neither can admit jobs on macOS. Electron 45.7.0's `process.getSystemMemoryInfo()` gave free 0.10, fileBacked 3.49 and purgeable 0.10 GiB on the same machine.

**Proposal.**
1. Free memory for admission is Electron's `free + fileBacked + purgeable` on macOS and `free` elsewhere (`main/index.ts`). With no usable figure, nothing is refused.
2. An export needs `512 MiB + width × height × 4 × 8` bytes [A]. A larger need than the free figure adds a blocker, code `memory`, with the figures in its message. Start and Retry check again.
3. The size estimate is the largest the preset's bitrate allows, `(video kbps + 192) × seconds / 8`, shown as "Up to about". The time estimate is pixels × frames divided by this machine's rate: the median of its last ten finished exports, or a seed of 100 Mpx/s [A] before any.

**Alternatives considered.** `os.freemem()` (refuses jobs on a machine with room); a native call to `host_statistics64` (a native module, not needed); a fixed time per frame (ignores the preset's size).

**Consequences.**
- One 1080p30 export of 30 frames took 0.54 s (115 Mpx/s) and wrote 7 KB for a blank scene against an estimate of 1.0 MB, so the size is a ceiling and the ±20 % check of the MG-2 plan is not met for size. Time is unproven beyond that one export.
- The Windows figure is NOT VERIFIED until B-05.
- The need figure is an assumption, not a measurement of peak use.

**Validation required before acceptance.** The owner's review; `app/test/unit/exportAdmission.test.ts`; peak memory of real exports on both platforms (B-05 for Windows).

## DEC-052 · The issue register is KNOWN_ISSUES.md; no public issue tracker

**Status:** PROPOSED · **Date:** 2026-12-20 · **Related:** [ISSUE_MANAGEMENT.md](../09-maintenance/ISSUE_MANAGEMENT.md), [KNOWN_ISSUES.md](KNOWN_ISSUES.md), Phase 11 Stage 11.2.

**Context.** Phase 11 asks for a lightweight issue workflow and says to reuse GitHub Issues or an existing system, and not to build a new one. The app has one user, who is also the owner and approver. The repository is public. `KNOWN_ISSUES.md` already holds `KI-nn` rows with stable IDs, cited from many documents, and DEV-170 decision D8 expected a defect register that was never created. `gh` is not installed.

**Proposal.**
1. `KNOWN_ISSUES.md` is the issue register. IDs stay `KI-nn`, never reused. New rows start with a tag line `[Type · S# · P# · STATUS]`.
2. Severity (S1 to S4) and priority (P0 to P3) are set separately; a security or data-integrity finding keeps its severity, and postponing it is written as a priority and status with the owner's reason.
3. A fix is a harness task (`DEV-xxx`), and its completion summary is the resolution report.
4. No public issue tracker is used. Security findings are not described in public detail before a fix.

**Alternatives considered.**
- GitHub Issues: public by default, so logs, paths and findings would be published; needs `gh` or the web; adds a second register next to 34 cited KI rows.
- A new register document with new IDs: duplicates KNOWN_ISSUES and breaks existing citations.
- Moving all KI rows into a new file: churn with no benefit for one user.

**Consequences.**
- The register's columns do not carry type, severity or priority for KI-01 to KI-34; ISSUE_MANAGEMENT §11 classifies the open application rows as a dated snapshot instead. Statuses in the snapshot can go stale until the owner approves it or the rows are updated.
- If a second person ever reports issues, this decision should be revisited.

**Validation required before acceptance.** The owner's review; the flow used on at least one real issue (a fix through §6 with a resolution report) and found workable.

---

## DEC-053 · The cut-out rig is the skeleton; no Bone entity

**Status:** PROPOSED · **Date:** 2026-12-22 · **Related:** [PROJECT_SCHEMA.md](../03-architecture/PROJECT_SCHEMA.md) §7.6, §7.7; [P12_M0_PLAN.md](../05-development/tasks/P12_M0_PLAN.md) §8 (P12-08), §14 question 6; CHAR-08 (Deferred); DEV-196.

**Context.** PROJECT_SCHEMA §7.7 sketches a `Bone` entity for later: a migration would add a `bones` map to `CharacterRig`. Phase 12 asked for skeleton work. The rig already has parts with `parentId`, `pivot` and `rest`, which move as rigid bones with forward kinematics.

**Proposal.**
1. Treat the cut-out rig as the skeleton. Do not add a `Bone` entity, a `bones` map or a migration for one.
2. Any inverse kinematics, if CHAR-08 is approved later, targets the existing parts.
3. §7.7 stays as a sketch, not a plan.

**Alternatives considered.**
- Add the `Bone` entity of §7.7: needs schema version 2 with a migration, and repeats what parts already hold.

**Consequences.**
- No schema change for skeleton work.
- A part cannot have a length or joint of its own apart from its image and pivot, so deformable meshes are not covered. Revisit this decision if they are approved.

**Validation required before acceptance.** The owner's approval. If inverse kinematics is approved, its proof of concept (POC-12-06) shows that parts are enough for a two-bone solve.

---

## DEC-054 · Script to animation: code computes; the plan is not saved

**Status:** PROPOSED · **Date:** 2026-12-22 · **Related:** [P13_SLICE1_PLAN.md](../05-development/tasks/P13_SLICE1_PLAN.md); DEC-033; [AI_ENGINE.md](../04-engines/AI_ENGINE.md) §6, §10; STORY-03 to STORY-05.

**Context.** Phase 13 asks for an animation from a script. The local model failed its gate (TE-04, DEC-033), and part of the failures were wrong time arithmetic and unknown names.

**Proposal.**
1. The app computes every time and value. Staging is one recipe over the project that calls the existing edit commands, applied as one undo step.
2. Slice 1 makes every choice with fixed rules. A model, if one passes a later gate, may only choose from closed lists (characters, presets, camera moves).
3. The plan is not saved in the project, so no schema change is needed.

**Alternatives considered.**
- A model that writes keys and times: failed TE-04.
- Saving the plan or a generation record: needs schema version 2 (`aiRecords` must be empty), and there is no project migration.

**Consequences.**
- One command layer serves manual editing and staging.
- Staging cannot be regenerated partly; undo and apply again.
- A model-made choice would have no saved generation record, which AI_ENGINE §10 asks for. Revisit before any model is used.

**Validation required before acceptance.** DEV-201 meets the STORY-04 criteria with no schema change, and the owner approves.

---

## DEC-055 · Cut-out parts are images of the drawing's size

**Status:** PROPOSED · **Date:** 2026-12-23 · **Related:** [P14_SLICE1_PLAN.md](../05-development/tasks/P14_SLICE1_PLAN.md); DEC-053; [CHARACTER_ENGINE.md](../04-engines/CHARACTER_ENGINE.md) §3; CHAR-10, CHAR-11; DEV-210.

**Context.** Phase 14 cuts one drawing into parts by hand. The project format has no mask or source-region field, and there is no project migration.

**Proposal.**
1. Each part is a PNG of the framed drawing's size, transparent outside the part. Its transparency is the mask. A re-cut keeps the size; only the first framing may change it.
2. A joint is a point on the drawing. Adding, re-cutting or re-parenting parts **with the cut-out tool** (`cutParts`) keeps every part where it was at rest. The Parent field in Rigging (`reparentPart`) is unchanged: it keeps the stored rest pose, so a part can move (DEC-045).
3. Moving a pivot keeps the picture still, for all characters.
4. Selection uses visible pixels, because the image boxes overlap.
5. The editor window sends made images to main as base64 PNG text (IPC-26), so the message check stays as it is.

**Alternatives considered.**
- Images trimmed to each part, with offsets: smaller, but every re-cut would move the pivot, the rest pose and the keys' meaning.
- A mask entity in the project: needs schema version 2 and a migration.
- Sending raw bytes: messages are measured as JSON, where 1 MB of bytes measured 12.5 MB.

**Consequences.**
- No schema, evaluator or renderer change.
- More graphics memory per part: about 8.4 MB for 1024 × 2048, uncompressed. The side limit is 2048 px; DEV-214 measures memory.

**Validation required before acceptance.** DEV-210 to DEV-214 meet CHAR-10 and CHAR-11 with no schema change, and the owner approves.

---

## DEC-056 · A character is shared as a folder, and import trusts nothing in it

**Status:** PROPOSED · **Date:** 2026-12-23 · **Related:** [P14_SLICE1_PLAN.md](../05-development/tasks/P14_SLICE1_PLAN.md); [CHARACTER_ENGINE.md](../04-engines/CHARACTER_ENGINE.md) §8.1; [IPC_SPEC.md](../03-architecture/IPC_SPEC.md) IPC-27, IPC-28; [SECURITY.md](../06-quality/SECURITY.md) §5; CHAR-13; DEV-213.

**Context.** A character built in one project is wanted in another. A package can come from another person, so it is input from outside.

**Proposal.**
1. A package is a folder `Name.mscharacter` with `character.json` (its own format name and version) and an `images` folder. It is separate from the project format.
2. Import gives every item a new ID, numbers a taken name, sets each image's origin to `import`, and is one undo step.
3. Anything the reader does not know, or over a limit, refuses the whole package. A newer version is refused, not read in part.
4. Export never overwrites. It sends the checksum of each image the window shows, so a picture that Undo removed is not saved.
5. The note on source and rights stays in the package. The project keeps no copy.

**Alternatives considered.**
- A zip archive: one file to share, but it needs an archive library (a new dependency) and protection against path tricks and decompression bombs.
- A shared character library in the app data: easier reuse on one computer, but nothing to hand to someone else, and a second store to keep.
- A field for the note in the project: needs schema version 2 and a migration.

**Consequences.**
- No project schema, evaluator, renderer or dependency change.
- The user shares a folder, not one file.
- Images travel byte for byte, with any hidden photo details.
- The note is lost if the package folder is deleted.
- A change to the package format needs a new version number and a rule for reading version 1.

**Validation required before acceptance.** DEV-213 meets CHAR-13, and the owner approves. DEV-214 moves the owner's own character.

**Note (2026-12-24).** The owner closed DEV-214 without their own run, so the owner's own character has not been moved. The automated run moved the sample Alex. This validation item stays open; status unchanged.

---

## DEC-057 · Mouths follow loudness, by a fixed rule and ordinary keys

**Status:** PROPOSED · **Date:** 2026-12-24 · **Related:** [P15_SLICE1_PLAN.md](../05-development/tasks/P15_SLICE1_PLAN.md); [CHARACTER_ENGINE.md](../04-engines/CHARACTER_ENGINE.md) §4.1; DEC-054; LIP-03; DEV-221, DEV-222.

**Context.** AI Studio moved mouths in a fixed pattern for as long as a clip lasted, also in its silences. Lip sync (LIP-01) needs a tool that has not passed its gate.

**Proposal.**
1. A pure rule in `shared/audio` turns the waveform data the app already makes into open and shut mouth frames. No model, no dependency.
2. The result is saved as ordinary hold keys. The project does not record that a rule made them, so the keys do not follow a clip that is moved, trimmed or generated again.
3. Loudness is compared with the 95th percentile of the clip's own frames, so one click does not hide the speech. This needs 20 sounding frames (about 0.67 s at 30 fps); in a shorter line a click can be the reference, and hides only what is below 8% of it.
4. The recordings are read before the review's dry run, and Apply uses the same ones. A recording that cannot be read stops the build; there is no silent return to the fixed pattern.
5. The app never calls it lip sync.

**Alternatives considered.**
- Work the mouth out from the sound while drawing: it would follow a moved clip, but the evaluator would need sound data, and the keys could not be edited.
- Several mouth shapes by loudness: more movement, but it would suggest an accuracy that is not there.
- Rhubarb Lip Sync (LIP-01): real shapes, but a new tool, and its accuracy on Khmer is not known here.

**Consequences.**
- No schema, evaluator, renderer, IPC or dependency change.
- AI Studio's review waits until the recordings are decoded.
- Noise or music inside a recording keeps the mouth moving.
- The values are assumptions, tuned on ten local recordings by measurement only.

**Validation required before acceptance.** DEV-221 and DEV-222 meet LIP-03; DEV-223 checks recordings that tuning did not use, and the owner accepts one Khmer and one English video.

---

## DEC-058 · A template is a small project, in a folder the user chooses

**Status:** PROPOSED · **Date:** 2026-12-25 · **Related:** [P16_SLICE1_PLAN.md](../05-development/tasks/P16_SLICE1_PLAN.md); [DATABASE_SCHEMA.md](../03-architecture/DATABASE_SCHEMA.md) §2; [IPC_SPEC.md](../03-architecture/IPC_SPEC.md) §7.10; DEC-056; PROJ-06 to PROJ-08; DEV-230 to DEV-234.

**Context.** The owner wants to save finished work and use it again, on this computer or another. Projects must not break when a template changes, and a template can come from another person.

**Proposal.**
1. A template holds a valid project document, a short description, the list of texts to fill in, and its media with checksums. The project checker, evaluator, renderer and export are used unchanged.
2. Starting a project copies everything. The project keeps no link to the template.
3. Templates live in a library folder the user chooses in Settings › Storage, one folder per template and version. App data holds only the folder's path.
4. A shared template is one version folder, named `Name.mstemplate`. It is checked like a character package (DEC-056), and again every time it is used.
5. Voices, script lines, takes, generated recordings, hidden layers and paths never go into a template, and an imported one that holds them is refused.
6. A saved version never changes. The first slice saves version 1 only.

**Alternatives considered.**
- A separate template format with its own scenes and layers: smaller files, but a second checker, evaluator and renderer path to keep the same.
- Projects that refer to templates: changes would spread to every project, but a missing or changed template would break them.
- Templates in app data: no folder to choose, but app data may be lost, and holds no project content.
- A zip archive: refused for the reasons in DEC-056.

**Consequences.**
- No project schema, evaluator, renderer, export or dependency change. The settings file goes to version 3.
- A template carries the project format version, so it needs the same migrations as projects when that version changes.
- Media is copied for each template and each project, which uses more disk space.
- The user chooses a folder before the first save.

**Validation required before acceptance.** An architecture review in DEV-230 and a security review in DEV-234; DEV-230 to DEV-234 meet PROJ-06 to PROJ-08; the owner's own run in DEV-235; the owner approves. The format and the file ending are not final before the architecture review.

**Note (2026-12-25, DEV-230, architecture review done; status stays PROPOSED).** The `system-architect` agent read the code and found no blocker and seven things to fix before anyone saves a template; all seven are fixed. What the format now also says ([PROJECT_SCHEMA.md](../03-architecture/PROJECT_SCHEMA.md) §16):
- **Version rule:** any change to the template format, including an optional field or a new category, raises `version`; any change to the content raises the project's `schemaVersion`. Each released version keeps a frozen example that must open. The alternative, ignoring unknown fields, would let older apps open more files but could silently drop content.
- **Categories** are stored as short names, not as the English labels.
- **The ID** is lower case and no Windows device name, because it names a folder.
- **A file's size and checksum** are only in the content's asset, not repeated in the list of files as the plan had it.
- **The ending `.mstemplate`:** one web search on 2026-12-25 found no other product that uses it, which does not prove that none does. The reader does not check the ending, so changing it later is cheap.

**Decided by the owner (2026-12-25):** one answer may fill several text layers, such as a title repeated in two scenes. The layers of one answer must have the same words, so that the form shows one starting text that is true for all of them; the checker refuses others. That rule is a choice made while building, not the owner's. No template had been saved, so the format stays at version 1.

---

## DEC-059 · The preload script may pass on the path of a dropped file

**Status:** PROPOSED · **Date:** 2026-12-25 · **Related:** [P16A_SLICE1_PLAN.md](../05-development/tasks/P16A_SLICE1_PLAN.md); [SECURITY.md](../06-quality/SECURITY.md) SR-16; [IPC_SPEC.md](../03-architecture/IPC_SPEC.md) §6 and §7.11; ASSET-05; DEV-240.

**Context.** The owner wants to drop files and folders on the app. A dropped file does not come from a system dialog, so main has no grant for it. SR-16 says the renderer never sends raw file paths, which is why M1 left drag and drop out.

**Proposal.**
1. The page passes the dropped file objects to one preload function. The preload script asks Electron for each path (`webUtils.getPathForFile`) and sends the paths to main.
2. Main checks each path like a file chosen in a dialog, and returns the same single-use grants. For a dropped folder it lists the files directly inside. The page gets grants and file names, never a path.
3. The preload function accepts file objects only, never text. A file made by script has no path and is refused.
4. SR-16 then reads: the page never sees or sends a path; the preload script may pass on the path of a file the user dropped. **SR-16 stays as written until DEV-240 is built and reviewed.**

**Alternatives considered.**
- No drag and drop, only the file and folder dialogs: SR-16 unchanged, but slower for the owner's many pictures. This is the fallback.
- Giving the page the path: simpler, but it breaks the rule that protects every other file call.
- Sending the file's bytes through the page: no path, but large copies in memory, and nothing to link to for "Link, do not copy".

**Consequences.**
- One new way for a file to reach main without a system dialog. The preload script becomes part of the file-access checks and needs its own tests.
- A page that was taken over could pass on only files the user dropped. This has to be shown by the security review.

**Validation required before acceptance.** A trial with a real file and a real folder in the app's Electron 45.7.0 (the documentation read on 2026-12-25 may be for another version); tests that text, made-up files and links are refused; a `security-reviewer` review in DEV-240; the owner approves.

---

## DEC-060 · A library character is a character package

**Status:** PROPOSED · **Date:** 2026-12-25 · **Related:** [P16A_SLICE1_PLAN.md](../05-development/tasks/P16A_SLICE1_PLAN.md); DEC-056; DEC-058; [DATABASE_SCHEMA.md](../03-architecture/DATABASE_SCHEMA.md) §2; CHAR-14; DEV-243.

**Context.** The owner wants to make a character once and use it in many projects. Characters can already be shared as a checked folder (DEC-056), and a library folder the user chooses exists since DEV-230 (DEC-058).

**Proposal.**
1. A library character is the same package as "Export character", kept in the library folder as `characters/<id>/v1/`, with a card picture beside it.
2. Adding it to a project copies it with new IDs, through the same code as "Import character". The project keeps no link to the library.
3. Every check of DEC-056 runs each time a library character is used, because anyone may change the folder.
4. A saved character never changes. Saving again makes a second one with a number in its name. Newer versions of one character come later.

**Alternatives considered.**
- Projects that refer to a shared character, as the approved design's "Global library" suggests: one change would reach every project, but a missing or changed library would break them.
- A second format for the library: could hold more, such as a voice reference, but needs a second checker.
- Characters in app data: no folder to choose, but app data holds no project content.

**Consequences.**
- No project schema, evaluator, renderer, export or dependency change.
- Pictures are copied for each project, which uses more disk space.
- A correction to a character does not reach projects that already use it.
- Characters and templates share one library folder and its settings row.

**Validation required before acceptance.** A `security-reviewer` review in DEV-243; CHAR-14's criteria met, including each hostile case of CHAR-13; the owner's own run in DEV-244; the owner approves.

---

## DEC-061 · A story plan is a closed list of shots and actions, and code builds it

**Status:** PROPOSED · **Date:** 2026-12-25 · **Related:** [BUILD_FROM_PLAN_PLAN.md](../05-development/tasks/BUILD_FROM_PLAN_PLAN.md); DEC-033; DEC-054; TE-04; STORY-06 to STORY-08; DEV-280 to DEV-283.

**Context.** The owner wants a whole animation from a text. In TE-04 a model wrote editing steps with times, and 37 of 72 plans were valid. DEC-033 expected a later AI Director to return `{ id, input }` steps for a command registry, but that registry was never built. In a trial outside the app on 2026-12-25, plans without times were valid 9 times out of 9 ([prompt-to-animation-assessment.md](../05-development/production/prompt-to-animation-assessment.md)).

**Proposal.**
1. A plan is strict JSON text with a version number. It says which shots there are, who is in them, what they do and what they say, from a closed list of actions. It holds no times, sizes in pixels or keys.
2. The app checks every plan the same way, whoever wrote it. A plan that breaks a rule is refused with the shot and action number, and nothing changes.
3. The app's own code works out times and positions, and builds ordinary layers and keys through the existing commands, in one undo step.
4. The plan itself is not saved in the project (DEC-054). Only a mark on its scenes is.

**Alternatives considered.**
- The `{ id, input }` steps of DEC-033: every edit possible, but a model must then get times and positions right, which failed in TE-04.
- A longer script format: easier to type, but shots, poses and pictures do not fit into lines of dialogue.
- Saving the plan in the project: changing one shot later becomes easier, but it needs a format change. Left to Step 5 of the assessment.

**Consequences.**
- No AI model, dependency, project schema, evaluator or export change.
- What a plan can do is limited to its list of actions. A new action needs a new version of the check and the builder.
- A plan is text from outside, so its size, fields and names are checked before use.
- After hand edits, building again means Undo first.

**Validation required before acceptance.** A test on the owner's Mac that a group with keys looks the same in Preview and MP4, before the builder; the criteria of STORY-06 to STORY-08 met; a `security-reviewer` review of the plan text in DEV-280 and of the made picture in DEV-281; the owner's judgement in DEV-283; the owner approves.

**Note (2026-12-25; status stays PROPOSED).** The owner asked for a revision of the plan with effects: light, movement, growing, a flash, a shake, and pictures that a place always has. The principle does not change: a closed list of words, without times or keys. The words would join version 1, because no version was built. Two findings: the builder writes its own keys, because the app's motion presets replace keys at both ends of their range; and picture loops need a limit, because the largest plan would exceed the 10 MB limit of a project. The revision waits for the owner's approval ([BUILD_FROM_PLAN_PLAN.md](../05-development/tasks/BUILD_FROM_PLAN_PLAN.md), parts marked "new").

**Note (2026-12-26; status stays PROPOSED).** Since [DEV-288](../05-development/tasks/DEV-288.md) code builds a plan in one of two styles, Soft film or Paper puppet. The result depends on the plan, the project and the style. The style is a choice on the screen and is not saved in the project, and the plan format did not change. Their values are in one table, `app/src/shared/plan/style.ts`.

---

## DEC-062 · Prompts are read by fixed rules, without a language model

**Status:** PROPOSED · **Date:** 2026-12-25 · **Related:** [PROMPT_TO_ANIMATION_PLAN.md](../05-development/tasks/PROMPT_TO_ANIMATION_PLAN.md); DEC-033; DEC-054; DEC-061; STORY-09 to STORY-11; DEV-284 to DEV-287.

**Context.** The owner wants to type an animation prompt and get an animation, without Claude, another outside AI or a language model. In TE-04 a local model failed its gate. A throwaway reader with fixed rules got 15 of 35 requests right on prompts not used to write it, missed 12 and got 8 wrong.

**Proposal.**
1. The app reads the prompt with its own word lists and rules. The result is the closed list of steps of DEC-061.
2. Every part of the prompt is reported as understood, changed or not possible. The user can correct each step.
3. One table holds the words of each step, so a word is added without a change in the reader's code.
4. The reader must pass STORY-09 criterion 1 before the screen is built on it.

**Alternatives considered.**
- A language model on the user's computer: more freedom of words, but a large download, and none has passed the gate yet.
- A cloud model: ruled out by the owner.
- Menus instead of text: exact, but not what the owner asked for. It is the fallback if the test fails.

**Consequences.**
- No model, download, network use or dependency. The same prompt gives the same steps.
- The reader knows only the words in its lists, in English.
- The app does not see what is painted in a picture; it relies on names, sizes, transparency and labels.

**Validation required before acceptance.** STORY-09 met, with prompts of the owner in the test; the owner approves.

---

## DEC-063 · Voice precision is a setting, and float32 stays the default

**Status:** PROPOSED · **Date:** 2026-12-27 · **Related:** DEC-039; DEV-141; [VOICE_SETUP.md](../05-development/VOICE_SETUP.md) §4.1.

**Context.** On the owner's Mac (18 GiB of shared memory) the voice model in float32 swapped, and a line of a few seconds could take minutes. The weights are stored in bfloat16. The voxcpm library uses float32 on an Apple GPU because it reports glitches in lower precision there.

**Proposal.**
1. `MS_VOXCPM_DTYPE` selects `float32` (default) or `bfloat16`; main passes it to the sidecar. A failed bfloat16 load falls back to float32.
2. The sidecar encodes a voice reference once per file content, and releases unused GPU memory when idle.
3. It sizes the model's decode cache to the line only in bfloat16 on an Apple GPU, the one case measured. It changes the audio and gained little (VOICE_SETUP §4.1).
4. Both wrap private methods of voxcpm 2.0.3 (`_inference`, `build_prompt_cache`), so a new version of the library needs a check of the wrappers.

**Alternatives considered.**
- bfloat16 as the default: faster, but it changes the voice and nobody has judged it by ear in a recorded test.
- Fewer diffusion steps: changes the audio; not measured.
- An MLX port: a second implementation with its own download and quality check.
- A newer torch: needs an install; not measured here.

**Consequences.**
- On 2026-12-27 the owner approved bfloat16 for one chapter of their own.
- One speed test, with the Mac swapping during the float32 run; figures in VOICE_SETUP §4.1.
- Reusing the encoded reference gave identical files in bfloat16; one float32 line was identical between the old and new sidecar.

**Validation required before acceptance.** The owner compares float32 and bfloat16 takes by ear; the owner decides whether to keep the smaller cache; the owner approves.

**Note (2026-12-27; status stays PROPOSED).** The owner made bfloat16 the default, in place of float32 in the title and in point 1 above. `MS_VOXCPM_DTYPE=float32` goes back. So the smaller cache of point 3 is now on by default on an Apple GPU. No side-by-side listening result is recorded.

---

## DEC-064 · Project status is kept outside CLAUDE.md

**Status:** PROPOSED · **Date:** 2026-12-27 · **Related:** DEC-010; [PROJECT_STATUS.md](../05-development/PROJECT_STATUS.md); `CLAUDE.md`.

**Context.** `CLAUDE.md` is loaded by every session. Its "Current stage" section was 11,419 of about 17,700 characters, mostly approval history that few tasks need.

**Proposal.**
1. The full history lives in `docs/05-development/PROJECT_STATUS.md`, moved there unchanged.
2. `CLAUDE.md` keeps the standing decisions, the open waits and what is not approved.
3. Every approval, closure or new condition is recorded in the status document; `CLAUDE.md` changes only when an open item or a standing decision changes.

**Alternatives considered.**
- Keeping the history in `CLAUDE.md`: one place, but every session pays for it.
- Relying on TASKS.md and the task records alone: not compared item by item, so a condition could be lost.

**Consequences.**
- `CLAUDE.md` is 8,733 characters (`wc -c`, 2026-12-27).
- Status is in two places, and the summary can fall behind.
- A session that needs the history must open a second file.

**Validation required before acceptance.** Some weeks of use with no condition missed; the owner approves.

---

## Change history

| Date | Change |
|---|---|
| 2026-12-11 | Log created with DEC-001 to DEC-006, all PROPOSED |
| 2026-12-11 | DEC-004 and DEC-006 updated for the GitHub remote and the `design-v2-baseline` tag; statuses unchanged |
| 2026-12-11 | Prototype assessment: dated notes appended to DEC-001 to DEC-006 (original text unchanged; DEC-005 correction recorded as a note); DEC-007 to DEC-009 added. All decisions remain PROPOSED |
| 2026-12-11 | Phase 4 (AI development environment): DEC-010 to DEC-012 added, PROPOSED and approved for setup; dated note on DEC-006 (repository public, B-04 closed, line-ending policy added); follow-up recorded for DEC-008 and DEC-009 (no Consequences section) |
| 2026-12-11 | Phase 5, Stage J: DEC-013 to DEC-030 added, all PROPOSED; dated notes on DEC-001, DEC-002, DEC-004, DEC-008 and DEC-009 (the last two close the Consequences follow-up); original text unchanged |
| 2026-12-12 | Phase 6 (agent harness): DEC-031 added, PROPOSED; original text of earlier entries unchanged |
| 2026-12-12 | Phase 7, Stage I: dated evidence notes added under the index; no entry changed status; original text unchanged |
| 2026-12-12 | Phase 8: DEC-032 to DEC-038 added (PROPOSED); dated notes on DEC-009, DEC-014, DEC-017, DEC-024, DEC-028, DEC-029; Phase 8 notes block; original text unchanged |
| 2026-12-12 | Phase 8 architect review: dated note on DEC-013; DEC-033 validation milestone corrected; DEC-037 package-manager question |
| 2026-12-12 | DEC-032 context: the owner confirmed macOS is added, not swapped |
| 2026-12-12 | Owner notes on DEC-001, DEC-017 and DEC-037 (DEV-035: pnpm, app-data recovery, `.msproj`) |
| 2026-12-12 | M0 (Phase 9): dated note on DEC-037 (validation item 1 evidence) |
| 2026-12-12 | DEC-039 added (PROPOSED): Khmer voiceover with VoxCPM2 ahead of MS-10, started by the owner as a deviation |
| 2026-12-12 | M1: DEC-040 and DEC-041 added (PROPOSED); DEC-039 is used on the voice branch |
| 2026-12-13 | Owner approval notes on DEC-040 and DEC-041; statuses unchanged |
| 2026-12-13 | M2: DEC-042 added (PROPOSED) |
| 2026-12-13 | Owner approval note on DEC-042; status unchanged |
| 2026-12-13 | M3: note on DEC-022 (timer clock until audio in M4) |
| 2026-12-13 | M3: DEC-043 added (PROPOSED) |
| 2026-12-13 | DEC-043 item 8: list of [A] values matched to the code |
| 2026-12-13 | Owner approval note on DEC-043; status unchanged |
| 2026-12-13 | M4: DEC-044 added (PROPOSED; approved for development by the owner) |
| 2026-12-13 | M4 as built: notes on DEC-043 (audio clock) and DEC-044; statuses unchanged |
| 2026-12-13 | M6 plan: note on DEC-034 (build on it; DEV-032 validates item 2); status unchanged |
| 2026-12-13 | M6 as built: note on DEC-034 (item 2 evidence; part edits always key); DEC-045 added (PROPOSED) |
| 2026-12-14 | M6 approved by the owner: notes on DEC-034 and DEC-045; statuses unchanged |
| 2026-12-14 | M8: note on DEC-044 (the Windows development folder); status unchanged |
| 2026-12-14 | M8: note on DEC-044 (`h264_mf` on Windows); status unchanged |
| 2026-12-15 | M8, DEV-057 and DEV-059 review: DEC-047 added (PROPOSED; approved for M8 by the owner); note on DEC-023; status unchanged |
| 2026-12-15 | M8, DEV-082: DEC-046 added (PROPOSED) |
| 2026-12-15 | M8, DEV-059: as-built note on DEC-023; status unchanged |
| 2026-12-15 | M8, DEV-057: built note on DEC-047 (item 8 researched and built, validation status, local Alt+arrow handlers); status unchanged |
| 2026-12-15 | M8, DEV-057 review: second note on DEC-047 (Alt+arrow handlers stay local and are listed in Settings; review fixes); status unchanged |
| 2026-12-16 | M8 approved by the owner: note on DEC-046; statuses unchanged |
| 2026-12-16 | M9 stage 1, DEV-150: note on DEC-028 (unsigned Windows packaging run, fuses read back, smoke test); status unchanged |
| 2026-12-16 | DEV-033 research: note on DEC-029 (builders, configure licence lists, a proposed self-built LGPL 2.1+ route); status unchanged |
| 2026-12-16 | MG-1, DEV-056: DEC-048 added (navigation shell), PROPOSED |
| 2026-12-16 | MG-1, DEV-063: note on DEC-023 (folder settings, their checks, schema version 2); status unchanged |
| 2026-12-17 | MG-1, DEV-058: DEC-049 added (one toast system, Undo by history ID, selection scopes), PROPOSED; note on DEC-042 item 6 |
| 2026-12-17 | MG-1, DEV-161: DEC-050 added (an in-app Edit menu in the editor header), PROPOSED |
| 2026-12-18 | DEC-049: dated note on its validation, D5 now the owner's Mac |
| 2026-12-18 | MG-2, DEV-111: DEC-051 added (export estimates and memory admission), PROPOSED |
| 2026-12-19 | DEC-039: dated note: owner approved DEV-141 with conditions; reference consent enforced in main; licences a release blocker; status stays PROPOSED |
| 2026-12-19 | DEC-039: note corrected: the consent fix is merged (PR #47), C1 met |
| 2026-12-19 | DEC-039: note: V-4 and V-6 built |
| 2026-12-19 | M9 stage 2a: notes on DEC-028 (the macOS package, fuses, the entitlements finding) and DEC-029 (the app's FFmpeg needs); status unchanged |
| 2026-12-19 | M9 stage 2b (DEV-033, DEV-034): notes on DEC-029 (the LGPL build ran and passed on the Mac), DEC-044 (the macOS build bundles it) and DEC-032 (the owner's four macOS answers); statuses unchanged |
| 2026-12-19 | DEC-047: dated note: the macOS shortcut map is proposed (INTERACTION_SPEC §9.1); status unchanged |
| 2026-12-19 | DEC-029 and DEC-044: dated notes (local use only; legal review dropped, the bundled build clarified); statuses unchanged |
| 2026-12-20 | Phase 11, Stage 11.2: DEC-052 added (the issue register is KNOWN_ISSUES.md, no public issue tracker), PROPOSED |
| 2026-12-22 | DEV-196: DEC-053 added (the cut-out rig is the skeleton; no Bone entity), PROPOSED |
| 2026-12-22 | Phase 13 slice 1: DEC-054 added (script to animation: code computes; the plan is not saved), PROPOSED |
| 2026-12-23 | Phase 14 slice 1: DEC-055 added (cut-out parts are images of the drawing's size), PROPOSED |
| 2026-12-23 | Phase 14 slice 1: DEC-056 added (a character is shared as a folder; import trusts nothing in it), PROPOSED; the index row of DEC-055, left out before, added |
| 2026-12-24 | DEV-214 closed without the owner's run: note on DEC-056 (one validation item stays open); status unchanged |
| 2026-12-24 | Phase 15 slice 1: DEC-057 added (mouths follow loudness, by a fixed rule and ordinary keys), PROPOSED |
| 2026-12-25 | Phase 16 slice 1: DEC-058 added (a template is a small project, in a folder the user chooses), PROPOSED |
| 2026-12-25 | DEV-230: note on DEC-058 (architecture review, version rule, one open question); status unchanged |
| 2026-12-25 | DEV-230: DEC-058 note: the open question answered by the owner (one answer may fill several texts); status unchanged |
| 2026-12-25 | Phase 16A step 1: DEC-059 (the preload script may pass on the path of a dropped file) and DEC-060 (a library character is a character package) added, PROPOSED |
| 2026-12-25 | DEC-061 added (a story plan is a closed list of shots and actions, and code builds it), PROPOSED; note on DEC-033, its original text unchanged |
| 2026-12-25 | DEC-061: dated note (effects proposed for the plan, own keys, a limit on loops); status unchanged |
| 2026-12-25 | DEC-062 added (prompts are read by fixed rules, without a language model), PROPOSED |
| 2026-12-26 | Dated note on DEC-061: two styles (DEV-288) |
| 2026-12-27 | DEC-063 added (voice precision is a setting; float32 stays the default), PROPOSED |
| 2026-12-27 | DEC-063: dated note (the owner made bfloat16 the default); status unchanged |
| 2026-12-27 | DEC-064 added (project status is kept outside CLAUDE.md), PROPOSED |
| 2026-12-27 | DEC-031: dated note (`run_gates.py` computes G3); status unchanged |
