# Experiment registry (Phase 7)

The running status of each proof-of-concept experiment, with evidence. Scope, questions and pass criteria stay in [../POC_PLAN.md](../POC_PLAN.md); this file records only what has actually been run. An experiment not listed as run is NOT_RUN.

- **Status:** TESTED for the rows below; every other TE row is PLANNED in POC_PLAN.
- **Responsible role:** Technical program manager · **Approver:** project owner · **Date:** 2026-12-12
- **Readers:** the owner and whoever writes the PoC report.
- **Related:** [POC_EXECUTION_PLAN.md](POC_EXECUTION_PLAN.md) · [ENVIRONMENT_ASSESSMENT.md](ENVIRONMENT_ASSESSMENT.md)

**Machine for every result below:** macOS arm64, Apple M3 Pro, 18 GiB. It is neither POC_PLAN tier (B-05, B-06). Branch `poc/technical-poc`; nothing committed yet.

| ID | Brief | Status | What ran | Not covered | Evidence |
|---|---|---|---|---|---|
| TE-01 | E (part) | IN_PROGRESS; experiment E part is PARTIAL_PASS | Integer-tick time base, bezier easing, keyframe evaluator, parent-child and camera. 28 of 28 tests pass; random, reverse and repeated seeks equal sequential evaluation | The 19 prototype scenarios, history, split logic, clip rules, cut-out parts, scale benchmark | `experiments/animation-engine/README.md`; run `cd experiments && pnpm test` |
| TE-08 | A | PARTIAL_PASS | Electron 45.7.0 app driven by Playwright; secure web preferences, restricted preload, validated IPC, grants, CSP, navigation and network blocks. 24 of 24 tests pass; a negative control made 5 tests fail as expected. Launch to ready median 333 ms, idle 398 MB (informational, no thresholds set) | Packaging (electron-builder not approved), Windows, native dialog, symlinks and junctions, IPC_SPEC §13 list | `experiments/desktop-foundation/README.md`, `results/te-08-2026-12-12.json` |
| TE-02 | B | PARTIAL_PASS | Zustand + Immer patch store, zod schema, six selector views, AI-plan transaction, asset delete with undo. 36 of 36 tests pass. At 10x (130 layers, 590 clips, 6 views, 7 job reports): edit p95 0.07 ms, undo p95 0.07 ms, save work median 1.0 ms (serial re-run), all within the **proposed, owner-unconfirmed** thresholds (16 ms, 16 ms, 100 ms). Keyed maps were not faster than arrays; `randomUUID` works in Electron 45.7.0 | React rendering, worker validation (AA-03), real screens, minimum tier, prototype data; PERF-08 numbers not owner-agreed | `experiments/shared-state/README.md`, `THRESHOLDS.md`, `results/te-02-2026-12-12.json` |
| TE-10 | C | PARTIAL_PASS (macOS part) | Atomic writes with backup, recovery snapshots, safe parse, migration, missing media and relink. 25 of 25 tests pass. 50 of 50 forced kills recovered with 0 corrupt files; a moved folder opened with 0 missing media; proposed size cap 10 MiB (10.9 MB opened in 415.858 ms). Finding: §4.1 leaves `project.json` briefly absent between the two renames; open recovers from `.bak` | NTFS and antivirus (B-05), power loss, renderer crash, lock file, import format matrix | `experiments/project-persistence/README.md`, `results/` |

Statuses used: PLANNED, READY, IN_PROGRESS, PASS, PARTIAL_PASS, FAIL, BLOCKED, NOT_RUN, DEFERRED. PARTIAL_PASS is not a pass.

## Change history

| Date | Change |
|---|---|
| 2026-12-12 | Created with TE-01 (part) and TE-08 results |
| 2026-12-12 | Added TE-02 (PARTIAL_PASS) |
| 2026-12-12 | Added TE-10 (macOS part); TE-02 numbers updated to the serial re-run |
