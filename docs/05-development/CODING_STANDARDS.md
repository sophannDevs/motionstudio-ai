# Coding standards

How production code for MotionStudio AI is written, organized, tested and reviewed. No application code exists yet. These standards apply from the first proof-of-concept branch onward.

- **Status:** PROPOSED. Everything that depends on a technology is **provisional** until the architecture is finalized after the proof of concept (DEC-001, DEC-002, DEC-008 and DEC-009 are still PROPOSED).
- **Responsible role:** System Architect, with the QA Engineer for testing and the Security Reviewer for §10 · **Date:** 2026-12-11
- **Related:**
  - [ARCHITECTURE.md](../03-architecture/ARCHITECTURE.md) · [TECH_STACK.md](../03-architecture/TECH_STACK.md) · [DEPENDENCIES.md](DEPENDENCIES.md)
  - [TEST_PLAN.md](../06-quality/TEST_PLAN.md) · [SECURITY.md](../06-quality/SECURITY.md)
  - [AI_DEVELOPMENT_WORKFLOW.md](AI_DEVELOPMENT_WORKFLOW.md), for code written with AI assistance

## 1. Principles

1. **Requirements first.** Code implements a REQ-xx criterion or a task (DEV-xxx) and cites it. Where the prototype contradicts a requirement, the requirement wins (DEC-007).
2. **One source of truth per piece of state.** It is named in [PROJECT_SCHEMA.md](../03-architecture/PROJECT_SCHEMA.md) §8. No screen keeps a private copy of project data (REQ-01).
3. **Pure core, thin edges.** Domain logic is plain TypeScript with no I/O:
   - the model;
   - keyframe evaluation;
   - timeline operations;
   - command validation.

   The edges (React, Electron IPC, file system, sidecars) stay thin and are tested separately.
4. **Deterministic by construction.** Frame evaluation is a pure function of the project and the frame number ([ANIMATION_ENGINE.md](../04-engines/ANIMATION_ENGINE.md)). Clocks and random sources are injected.
5. **Fail loudly, recover gracefully.** Errors are never swallowed (H20). The user sees an actionable message, and the log keeps the detail.
6. **Small, reviewable changes.** One requirement per feature branch, with small commits (DEC-006).

## 2. Repository and module organization (provisional)

This layout follows DEC-001's proposed single-package layout.

```
src/
  main/        Electron main process: windows, IPC handlers, services (tasks, persistence, models, export, sidecar supervisor)
  preload/     The typed bridge only: no logic beyond forwarding validated calls
  renderer/    React UI: app shell, routes, screens, components, hooks, the project store
  shared/      Code that every process may import: model schemas (zod), types, pure engine logic, IPC contracts
sidecars/      Python AI workers, one package per runtime family (DEC-009)
tests/         Acceptance tests per requirement (tests/acceptance/req-XX.*.test.ts), fixtures, end-to-end tests
fixtures/      The generated demo project (DEC-005)
tools/         Repository tooling (docs check, fixture generator)
design/        Approved design package: read-only
```

**Import rules**, to be enforced by lint rules once the stack is approved:
- `renderer` never imports from `main`, and `main` never imports from `renderer`. Both may import `shared`.
- `shared` imports no Node, Electron or DOM API.
- No module under `renderer` imports demo data (REQ-01 criterion 5).
- Engine code (`shared/engine`) imports neither the renderer library nor React (DEC-008: a renderer-independent core).

## 3. TypeScript

- `strict: true`, `noUncheckedIndexedAccess: true` and `exactOptionalPropertyTypes: true`. `any` is not allowed; `unknown` is narrowed by validation.
- **Schemas are the source of types.** Persisted and IPC-crossing types are zod schemas with inferred types (DEC-002). Hand-written duplicates of those types are not allowed.
- **Discriminated unions for variants** such as layer kinds, track kinds, commands and task statuses. A `switch` over a union is exhaustive (`assertNever`).
- **Units in names** wherever a number carries a unit: `durationFrames`, `startFrame`, `gainDb`, `opacity01`, `rotationDeg`, `sampleRateHz`. Time units follow [PROJECT_SCHEMA.md](../03-architecture/PROJECT_SCHEMA.md) §4.
- **No floating-point equality** on time: time is integer frames or integer samples.
- Named exports only, so a renamed symbol is found by search.
- Errors are typed: domain functions return `Result<T, DomainError>` for expected failures and throw only for programmer errors.

## 4. React (provisional)

- Function components and hooks only.
- **State placement:**
  - Project data comes from the project store through typed selectors.
  - View state (selection, zoom, panel sizes) lives in a separate view store or in local component state.
  - Neither is duplicated ([PROJECT_SCHEMA.md](../03-architecture/PROJECT_SCHEMA.md) §8).
- **Components do not call IPC directly.** They call hooks or services that wrap the preload API.
- **Styling uses the design tokens only** (REQ-12): no literal colours or sizes in components. Button sizes are sm 26, md 28 and lg 32 px (`design/docs/DESIGN_SYSTEM.md` §7).
- **Accessibility is part of done:**
  - every interactive element has a role and an accessible name;
  - status is never shown by colour alone;
  - dialogs trap focus and return it on close (REQ-12 criterion 2).
- Shared components come from the one component library: Button, Dialog, Tabs, Toast and the others (`design/docs/COMPONENT_INVENTORY.md`). A screen never defines its own toast or dialog (REQ-06 criterion 1).
- **Performance:**
  - The canvas and timeline subscribe to narrow selectors.
  - Long lists are virtualized.
  - No layout work runs in the playback loop.

## 5. Electron (provisional)

Security rules are mandatory. The full rule set is in [SECURITY.md](../06-quality/SECURITY.md) §2.
- **Process setup:** `contextIsolation: true`, `sandbox: true`, `nodeIntegration: false`, a strict content security policy, and navigation and new windows blocked.
- **The preload exposes one typed API object.** Every call maps to one IPC channel from [IPC_SPEC.md](../03-architecture/IPC_SPEC.md).
  - It exposes no generic `invoke(channel, …)`.
  - It exposes no `fs`, `child_process` or `shell`.
- **Main-process handlers:**
  - validate every payload with the channel's schema;
  - check the caller's frame;
  - return typed errors.
- **Paths:**
  - File paths come from OS dialogs or from validated project-relative paths, never from raw renderer strings ([SECURITY.md](../06-quality/SECURITY.md) §5).
  - Child processes (FFmpeg, sidecars) are spawned with argument arrays, never through a shell.

## 6. Python sidecars (provisional)

- **Python version:** pinned per sidecar.
- **Type checking:** type hints everywhere and a type checker in CI.
- **Formatter and linter:** one tool each, chosen with the tooling dependencies.
- **One package per runtime family,** each implementing the sidecar contract in [API_SPEC.md](../03-architecture/API_SPEC.md) §3 (start, progress, cancel, result, error).
- **No network access unless a task needs it.** Model downloads are done by the main process's model manager, not by sidecars ([MODEL_MANAGEMENT.md](../04-engines/MODEL_MANAGEMENT.md)).
- **No `eval` or `pickle` on untrusted input.** Model files load only from the verified model store; use safe-tensor formats where the runtime supports them.
- **Messages:**
  - Every message is JSON validated against the contract.
  - Log lines go to stderr.
  - Protocol messages go to stdout, or to the chosen transport (DEC-009).

## 7. Naming conventions

| Item | Convention | Example |
|---|---|---|
| TypeScript files | `kebab-case.ts`; React components `PascalCase.tsx` | `keyframe-eval.ts`, `TimelineTrack.tsx` |
| Types, interfaces, components | PascalCase | `Keyframe`, `ExportPreset` |
| Functions, variables | camelCase, verbs for functions | `evaluateLayerAt`, `startFrame` |
| Constants | UPPER_SNAKE_CASE | `MAX_UNDO_DEPTH` |
| IPC channels | `domain:action` | `project:save`, `task:cancel` |
| Commands (undoable) | `domain.verb` | `clip.split`, `layer.reorder` |
| Python modules, functions | snake_case | `remove_background` |
| Test names | Start with the criterion or task ID | `REQ-02 AC1 range reaches export` |
| Branches | DEC-006 prefixes | `feat/req-07-keyframes` |

## 8. Error handling and logging

- **Error classes:** expected domain errors (validation, missing asset, unsupported format), environment errors (disk full, permission denied, process crash) and programmer errors (bugs).
- **The user sees:** what failed, why (with the OS reason where there is one), and one action, such as Retry, Relink or Open settings (REQ-10 criterion 4; REQ-11 criterion 3). Long work reports through the task service, not toasts (REQ-06).
- **Logging** follows [ARCHITECTURE.md](../03-architecture/ARCHITECTURE.md) §10:
  - structured JSON lines;
  - levels `error`, `warn`, `info` and `debug`;
  - one log per process, with rotation.
- **Never logged:**
  - API keys or credentials;
  - prompt text, script text and dialogue content unless the user enables diagnostic logging;
  - full file paths outside the project, when a project-relative path suffices.

## 9. Testing

The full strategy is in [TEST_PLAN.md](../06-quality/TEST_PLAN.md). Code-level rules:
- New domain logic arrives with unit tests. A port from the prototype arrives with the prototype's behaviour captured as tests first (DEC-007).
- Each acceptance criterion has a test whose name starts with the criterion ID (DEC-004), and the test asserts every part of the criterion.
- **Clocks, random sources, file systems and sidecars are injectable,** so tests are deterministic. Simulated services carry a visible "Simulated" label in the UI.
- **No test calls the network.** AI tests use recorded fixtures. Live-model tests are a separate, opt-in suite.

## 10. Security in code

- **Inputs:** validate at every trust boundary: IPC, sidecar messages, project files, imported media metadata, subtitle files and AI output ([SECURITY.md](../06-quality/SECURITY.md)).
- **No secrets:**
  - not in source, project files, logs or test fixtures;
  - API keys go in the OS credential store (REQ-08).
- **No dynamic code:**
  - no `eval`, `new Function` or `innerHTML` with untrusted content;
  - AI output is data, never code ([AI_ENGINE.md](../04-engines/AI_ENGINE.md) §6).
- **Dependencies:** added only with owner approval and recorded in [DEPENDENCIES.md](DEPENDENCIES.md), with their licence.

## 11. Performance

The targets are in [PERFORMANCE.md](../06-quality/PERFORMANCE.md). Code-level rules:
- Frame evaluation allocates nothing per frame on the hot path, beyond the reused buffers.
- Heavy work runs off the UI thread: decoding, waveform peaks, thumbnails and export frames run in workers or the main process.
- Measure before optimizing. Every performance claim cites a benchmark run.

## 12. Documentation in code

- **Ports:** a module that ports prototype logic cites the source file and line it ports (DEC-007).
- **Public functions:** each public function of a service or engine has a doc comment stating its units and its error cases.
- **Architectural changes** go to the decision log first ([DECISION_LOG.md](../08-decisions/DECISION_LOG.md)).
- **Docs under `docs/`** change in the same branch as the code they describe, and go through the doc check.

## 13. Dependency management

- **Owner approval comes before any install** (CLAUDE.md; blocker B-01).
- **Each dependency is recorded** in [DEPENDENCIES.md](DEPENDENCIES.md) with its purpose, licence, version and approval date.
- **Versions:** exact versions are pinned and the lockfile is committed. Upgrades are their own commits.
- **Licences:** checked before adoption ([LICENSES.md](../06-quality/LICENSES.md)). Model weights are checked separately from code.

## 14. Git workflow and code review

- **Branches, commits and merges** follow DEC-006: one requirement per branch, imperative commit summaries, IDs in the body, and owner approval to merge.
- **Review checklist:**
  1. The change cites its REQ or DEV ID, and its acceptance tests pass.
  2. Type check, lint, unit and acceptance tests, the docs check, and `verify_package.py --no-write` all pass.
  3. There is no new IPC channel without an IPC_SPEC entry and a schema.
  4. There is no new dependency without approval.
  5. Tokens are used, accessibility is checked, and status never relies on colour alone.
  6. Errors are visible to the user and logged without secrets.
  7. The screen is compared with its screenshot in `design/screenshots/`.

---

## Change history

| Date | Change |
|---|---|
| 2026-12-11 | Created in Phase 5 (provisional standards) |
