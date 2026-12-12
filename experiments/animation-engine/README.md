# animation-engine (TE-01 part; brief experiment E)

Experimental code. Not production code; to be rewritten, not merged (POC_PLAN §8).

**Hypothesis:** a pure `evaluate(doc, tick)` over integer ticks gives exact, order-independent frame state for keyframes, easing, parent-child transforms and camera.

**Run:** `cd experiments && pnpm install && pnpm test` · typecheck: `pnpm exec tsc -p .`

**Files:** `src/time.ts` (ticks), `src/ease.ts` (cubic bezier, fixed iteration limits), `src/evaluate.ts` (validator, track and scene evaluator), `test/animation.test.ts`.

## Result on 2026-12-12 (macOS arm64, Node 24.13.1, Vitest 5.1.2, TypeScript 6.0.3)

- 28 of 28 tests pass; `tsc` reports no errors.
- Verified with known values: exact tick for every tested frame and sample rate (24, 25, 30, 50, 60, 23.976, 29.97, 59.94, 44.1 kHz, 48 kHz, 96 kHz); keys, in-between values, clamping, hold, left-key easing, plain-number rotation, anchors, parent-child matrices, parent opacity, camera.
- Determinism: 1,000 seeded random seeks, a full reverse pass, repeated evaluation and playback-speed ticks all equal the sequential result; the document is not mutated.
- Invalid input: unsorted, duplicate, fractional, NaN and out-of-range bezier keys, duplicate ids, unknown parents and cycles are reported by `validateDoc`.
- Informational timing: 450 frames of a 4-layer scene in 0.80 ms (one run, not a benchmark; no thresholds were set).

## Not covered (so this is not a PASS for TE-01)

- The 19 prototype scenarios were not ported; the scenarios in the tests are new and written for this engine.
- No history, split logic, clip rules or cut-out parts (pivots, part swaps; DEV-006 owner input pending).
- No comparison with frames as the time base, and no larger project; no benchmark with warm-up and repetitions.
- A wrong test of mine (7 fps treated as inexact; 705,600,000 divides by 7) was found and corrected; the engine was unchanged.

**Status: PARTIAL_PASS for brief experiment E; TE-01 remains IN_PROGRESS.**
