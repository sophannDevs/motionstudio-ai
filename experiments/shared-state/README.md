# shared-state (TE-02; brief experiment B)

Experimental code. Not production code.

**Hypothesis:** one Zustand store holding a keyed-map project, with Immer patches for undo, keeps six screens consistent and keeps edit and undo fast at 10 times the demo size.

**Run:** `cd experiments && pnpm install && node node_modules/electron/install.js && pnpm exec vitest run shared-state` · thresholds: `THRESHOLDS.md` (written before the run) · raw numbers: `results/te-02-2026-12-12.json`.

**Files:** `src/schema.ts` (zod), `src/fixture.ts` (generated demo-shaped project, WL-04), `src/store.ts` (store, history, plan transaction, six views), tests in `test/`.

## Result on 2026-12-12 (macOS arm64, Apple M3 Pro, Node 24.13.1, Electron 45.7.0): 36 of 36 tests pass, `tsc` clean

Numbers below are from the serial re-run (test files one at a time; see `vitest.config.ts`), which wrote `results/te-02-2026-12-12.json`. The first run, with files in parallel, gave edit p95 0.118 ms and undo p95 0.117 ms.

**Against the thresholds in THRESHOLDS.md (proposed by the PoC runner; confirmed by the owner on 2026-12-12, DEV-035):**

| Measure | Result | Threshold | Met |
|---|---|---|---|
| Edit, 130 layers, 590 clips, 6 views, 7 job reports interleaved | p95 0.074 ms, worst 0.24 ms | p95 < 16 ms | yes |
| Undo / redo, same | p95 0.069 / 0.071 ms | p95 < 16 ms | yes |
| Save work at 10x: stringify + validate (85,095 bytes) | median 0.99 ms | median < 100 ms | yes |
| Selective notification | property edit reached Scene editor and Preview only; job progress notified no project view | as stated | yes |
| Atomic plan; one-step undo; delete-asset undo | plan with 3 invalid commands changed nothing and added no history; valid plan = one undo step; deleting an asset removed its layers and clips and left no dangling reference; one undo restored it | as stated | yes |

**Other results:**
- Schema: 12 invalid mutations rejected (bad UUID, dangling references, NaN, out-of-range opacity, fractional tick, unknown field, key/id mismatch and others); generated 1x and 10x fixtures validate (13 layers, 59 clips; 130 layers, 590 clips).
- `crypto.randomUUID()` works in the sandboxed Electron 45.7.0 renderer: 10,000 calls, all unique, all version 4, secure context true.
- **Keyed maps against arrays (DEC-014), edit median / undo median, ms:** 1x 0.0050 / 0.0032 against 0.0053 / 0.0022; 10x 0.0241 / 0.0052 against 0.0189 / 0.0022; 100x 0.164 / 0.160 against 0.061 / 0.0026. **Keyed maps were not faster in this micro-benchmark;** at 100x arrays were faster even with a linear search. Every case is far below 1 ms, so speed does not decide DEC-014. Any case for keyed maps rests on stable references and order lists, which this run did not measure. Save work at 100x: median 11.7 ms, p95 18.4 ms (882,366 bytes).
- Finding: after undoing a deletion, Immer re-adds map entries at the end, so object key order differs from the original. Data is deeply equal and `layerOrder` is exact. Order must therefore live in order lists, never in key order.

## Not covered (so this is PARTIAL_PASS, not PASS)

- No React binding or rendered screens: "views" are selector functions on the vanilla store, so re-render cost is not measured. The six panels are not real UI.
- Fixture is synthetic and generated, not the prototype's data. Job reports are interleaved synchronously, not concurrent.
- Not run: parsing and validating in a worker (AA-03), patch-based saves, memory of decoded audio on the minimum tier, undo of "approve a voice take", the 19 prototype scenarios (TE-01), the minimum tier (B-05). One machine, one process, 500 repetitions.
- Thresholds were the runner's proposal; the owner confirmed them on 2026-12-12 (DEV-035), so PERF-08's target is agreed. The status stays PARTIAL_PASS: nothing ran on B-05 or B-06.

**Status: PARTIAL_PASS.** Recommended decision input for DEC-002 and DEC-014: the store and patch undo meet the proposed numbers on this machine with large margin; DEC-014 is not decided by performance.
