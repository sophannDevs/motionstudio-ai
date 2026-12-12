# Experiment reuse plan (Phase 8)

What production may take from the Phase 7 experiment code, and how. The rule is DEC-038: **nothing is copied into `app/` unchanged**. Code that is ported keeps its tests and cites its experiment in the commit.

- **Status:** PROPOSED · **Responsible role:** System Architect · **Approver:** project owner · **Date:** 2026-12-12
- **Readers:** whoever implements M0 to M4, and reviewers of those tasks.
- **Related:** [EXPERIMENT_REGISTRY.md](poc/EXPERIMENT_REGISTRY.md) · [ARCHITECTURE.md](../03-architecture/ARCHITECTURE.md) §15, §16 · [DECISION_LOG.md](../08-decisions/DECISION_LOG.md) DEC-007, DEC-037, DEC-038 · [TASKS.md](TASKS.md)
- **How it was made:** source files listed with `git ls-files experiments` on 2026-12-12 (156 tracked files before Phase 8, plus the Phase 8 contract folder). Test counts are from the [registry](poc/EXPERIMENT_REGISTRY.md). The quality notes come from the Stage H review findings (PF-xx), not from a new code review.

## 1. Classifications

| Class | Meaning |
|---|---|
| REFACTOR BEFORE REUSE | The approach and most logic carry over; rewrite to the coding standards, production types and the project schema, then port the tests |
| REIMPLEMENT | Keep the validated approach, write new code; the experiment shows *what* works, not production code |
| RETAIN AS FIXTURE | Keep in `experiments/` as test input or a reference result for production tests |
| RETAIN AS REFERENCE | Keep runnable in `experiments/` to reproduce a Phase 7 result; production does not use it |
| DEFER | Belongs to a feature that is Deferred or gated; keep as reference until it returns |
| DISCARD | Not needed; may be deleted later with the owner's approval (nothing is deleted in Phase 8) |

REUSE DIRECTLY is not used: no experiment was written to production standards (DEC-038).

## 2. Components

| Experiment | Source | Tests (Phase 7) | Limits and security notes | Class | Target | Required changes |
|---|---|---|---|---|---|---|
| TE-01 part 1 | `animation-engine/src/time.ts`, `ease.ts`, `evaluate.ts` | 28 of 28 | Layer parenting only; no part keys | REFACTOR BEFORE REUSE | `src/shared/time/`, `src/shared/evaluator/` | Use PROJECT_SCHEMA v1 types; add `part.*` and `swap.*` paths (DEC-034); keep the seek-equivalence tests |
| TE-01 parts 2–3 | `editor-logic/src/history.ts`, `clips.ts`, `timeline.ts` | 22 of 22 | Patterns, not the registry | REFACTOR BEFORE REUSE | `src/shared/commands/`, `src/shared/timeline/`, ARC-05 | Fold into the command registry (ARCHITECTURE §16.4); activity rule after owner decision |
| TE-02 | `shared-state/src/store.ts`, `schema.ts`, `fixture.ts` | 36 of 36 | Simplified schema (kinds `image`, `text`, `audio`) | REIMPLEMENT (store); RETAIN AS REFERENCE (benchmarks) | ARC-04, ARC-05 | Store over the v1 document; selectors per screen; patch history from TE-01 |
| Phase 8 contract | `contracts/src/project-v1.ts`, `contracts/fixtures/` | 51 of 51 | MVP subset only | REFACTOR BEFORE REUSE (schema); RETAIN AS FIXTURE (JSON files) | `src/shared/schema/`; `app/test/fixtures/` | Split per entity; add migrations; parse in a worker (AA-03); replace `Buffer.byteLength` with a size check in main before parsing, since `src/shared` has no Node APIs |
| TE-10 | `project-persistence/src/atomic.ts`, `projectio.ts`, `format.ts` | 25 of 25 | PF-01 (IDs into paths); the rename window | REFACTOR BEFORE REUSE | ARC-07 | Revised save sequence (DEC-017 note); real-path containment (SR-41); v1 schema |
| TE-08 | `desktop-foundation/src/main.mjs`, `preload.cjs`, `ipc.mjs` | 24 of 24 | Test app; symlinks untested | REFACTOR BEFORE REUSE | ARC-01, ARC-02, IPC layer | TypeScript; channels from IPC_SPEC; keep the negative-control e2e tests |
| TE-03 | `scene-rendering/renderer/main.ts`, `src/fixtures.mjs` | 9 of 9 | `extract` side effect | REIMPLEMENT | ARC-13 | `StageRenderer` over the evaluator's display list; Khmer and Korean fonts from SYS-06 |
| TE-14, TE-11 | `render-parity/`, `export-transport/src/main.mjs`, `preload.cjs`, `renderer/main.ts`, `renderer/mix.ts` | 4 of 4; 9 of 9 | PF-05, PF-06, PF-14 | REFACTOR BEFORE REUSE (port protocol, mix graph); RETAIN AS FIXTURE (parity frames) | ARC-15, ARC-17 | SR-44 port handling; copy frames (DEC-035) |
| TE-07 | `ffmpeg-encoding/src/presets.ts`, `export.ts`; `synth.ts` | 12 of 12 | PF-04, PF-07; GPL build used | REFACTOR BEFORE REUSE (argument builder); RETAIN AS FIXTURE (`synth.ts`) | ARC-17 | Bundled paths, protocol allow-list, 4 quality levels to match the design |
| Stage G | `demo/src/*`, `demo/renderer/main.ts` | 11 of 11 checks | Side file for camera and rig (PF-11) | RETAIN AS REFERENCE | — | The end-to-end shape for M4's integration test |
| TE-06 | `sidecar/harness/*.mjs`, `sidecar/py/*.py` | All checks | PF-02, PF-03, PF-08; U²-Net weights unlicensed | REFACTOR BEFORE REUSE (process kill-tree, for FFmpeg); DEFER (sidecar protocol); DISCARD (`http_main.py` unless the fallback is needed) | ARC-19 (one-shot part now); `sidecars/` later | The supervisor's kill-tree logic is refactored for FFmpeg with DEV-049 (export, MS-01); the long-lived sidecar parts wait for a gated feature |
| TE-04 | `local-llm/src/plan.ts`, `prompts.ts`, `fixture.ts` | Validator refused every invalid plan | Model FAIL | DEFER | ARC-20 later | Plan validator becomes command-registry `validate`; prompts kept for the next gate run |
| TE-05 | `voice/*.py` | 33 + 9 + 11 technical checks | PF-09; licences | DEFER | ARC-22 later | — |
| TE-13 | `lipsync/run.py` | 44 of 44 runs | Unsigned x86_64 binary | DEFER | ARC-23 later | — |
| Build output | `demo/dist/`, `demo/dist-core/` | — | Generated files | DISCARD (from production use) | — | Not ported |

## 3. What stays in `experiments/`

Everything stays, so each Phase 7 result can be reproduced from its README. `experiments/` is never imported by `app/`; the import-rule script (DEC-037) enforces that in M0.

## Change history

| Date | Change |
|---|---|
| 2026-12-12 | Created in Phase 8 |
| 2026-12-12 | Phase 8 architect review: supervisor class and milestone corrected; Node API note for the contract |
