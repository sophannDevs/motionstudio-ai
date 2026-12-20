# Phase 12 slice 1 report · Evaluator harness, key tools and the ease graph

The closing report for Phase 12 slice 1 (DEV-180 to DEV-183), checked against the slice plan and the feature criteria it added.

- **Status:** Draft, for the owner's review. Slice 1 is closed; **Phase 12 is not finished** (§5).
- **Responsible role:** Lead orchestrator · **Approver:** project owner · **Date:** 2026-12-20
- **Readers:** the owner, who decides what comes next; whoever plans slice 2.
- **Related:** [P12_SLICE1_PLAN.md](05-development/tasks/P12_SLICE1_PLAN.md) (approved 2026-12-20) · [P12_M0_PLAN.md](05-development/tasks/P12_M0_PLAN.md) §8, §12 · [P12_MEASUREMENT_BASELINE.md](05-development/poc/P12_MEASUREMENT_BASELINE.md) · [P12_DEV183_UI_PROPOSAL.md](05-development/tasks/P12_DEV183_UI_PROPOSAL.md) · [DEV-180](05-development/tasks/DEV-180.md), [DEV-181](05-development/tasks/DEV-181.md), [DEV-182](05-development/tasks/DEV-182.md), [DEV-183](05-development/tasks/DEV-183.md) and their evidence files under `05-development/evidence/`.

## 1. Summary

- **Built and pushed to `main`, with no schema change:** a window-free evaluator measurement harness; a lint rule that keeps the evaluator deterministic; copy, paste, duplicate and scale in time for keys; and the design's curve graph for a key's ease.
- **All four tasks are COMPLETED**, each with the owner's approval recorded in its record, and `check_completion.py --target COMPLETED` passed for each.
- **Checks re-run for this report** at `b648172` (§3): unit and dom tests 1036 of 1036 pass; the four type checks and the import lint exit 0.
- **Not run:** the e2e suite and the packaged smoke test for DEV-182 and DEV-183 (they open the app window and need the owner's approval); a hand check on the Mac of Cmd+C, Cmd+V and a graph drag (§4).
- **One finding the owner already decided:** the evaluator's Bézier solver differs from the exact curve by up to 3.8e-4 on some steep custom curves. The owner restated ANIM-08 criterion 3 and kept the evaluator unchanged (§2).

## 2. What was built

| Task | Delivered | Commit | Lines (insertions, from `git log --stat`) |
|---|---|---|---|
| DEV-180 | The plan, and the harness (POC-12-11): an opt-in `bench` test project and a fixed 43-layer fixture. Results: about 0.05 ms per `evaluate()` frame on this Mac, about 0.1 % of the 50 ms scrub budget (REQ-07 AC1) | `cf53343` | 880 |
| DEV-181 | The determinism rule in `scripts/check-imports.mjs`: no `Date`, `performance`, `Math.random`, `crypto` or timers under `src/shared/evaluator`. The cache decision: **no per-layer cache, not now** (baseline §5). ANIMATION_ENGINE §9 and §10 corrected | `57386de` | 334 |
| DEV-182 | TIME-08. Copy, paste, duplicate and scale in time for keys, an in-app clipboard (not the system one), Mod+C and Mod+V, Edit menu items and an Inspector block. Rules: paste replaces a key at the same tick, clamps limits, at most 500 keys, refuses on locked layers; scale refuses when keys would meet or pass the start | `2cd6fbe` | 1,388 |
| DEV-183 | ANIM-08. The two-handle curve graph in the Inspector (INTERACTION_SPEC §3.5): drag and arrow keys, one undo step per drag, a readout, a locked-layer refusal. The four number fields stay | `b648172` | 1,117 |

The Milestone 12.0 audit and plan draft is `311ef15` and is not part of these four tasks.

**Tests added.** The unit and dom suite went from 926 to 1036 tests (+110). Per task, from the test files: DEV-181 26 (`imports.test.ts`), DEV-182 44 (27 in `keyTools.test.ts`, 17 in `keyTools.test.tsx`), DEV-183 40 (18 in `easeGeometry.test.ts`, 22 in `easeGraph.test.tsx`). 26 + 44 + 40 = 110, which matches the difference. DEV-180's harness is in the opt-in `bench` project and is not in that count.

**Documents changed:** FEATURES §11 (ANIM-08 and TIME-08 as "Should (Phase 12)"; the MVP counts are unchanged), INTERACTION_SPEC §9.1 (Copy keys and Paste keys; 49 actions, 17 with a `Mod` default), ANIMATION_ENGINE §9 and §10, TASKS.md §9, and the baseline note.

### Criteria against the evidence

| Feature | Criterion | Rating | Evidence and limit |
|---|---|---|---|
| ANIM-08 | 1. The graph draws the segment curve, and a step for Hold | MET in tests | `easeGeometry.test.ts`, `easeGraph.test.tsx` (jsdom) |
| ANIM-08 | 2. A handle drag sets a custom ease within x 0 to 1, y −0.5 to 1.5, as one undo step "Change easing" | MET in tests | dom tests with a mocked layout box; **not a real pointer drag** |
| ANIM-08 | 3. The drawn curve is the exact cubic and agrees with the evaluator to 1e-6 for named eases and the custom curves tested | MET as **restated by the owner** | The evaluator differs by up to 3.8e-4 on curves whose x is nearly flat (for example `[1,0,0,1]`). The restated text is in FEATURES §11 and the plan's change history |
| ANIM-08 | 4. Each handle can be moved by keyboard; the fields stay in step | MET in tests | arrow keys 0.01, Shift 0.1; merge through `setEaseFor` |
| TIME-08 | 1. Copy then paste at the playhead, same relative times, values and eases, one undo step | MET in tests | `keyTools.test.ts`, `keyTools.test.tsx` |
| TIME-08 | 2. Replace at the same tick; skipped properties reported; locked refuses; at most 500 keys | MET in tests | includes camera roll clamp and swap keys forced to hold |
| TIME-08 | 3. Scale keeps the first key fixed, snaps, refuses on collision or before the start (0.1 to 10) | MET in tests | an off-grid pivot is also refused (found in review, fixed) |
| TIME-08 | 4. Undo restores an equal document; redo reproduces it | MET in tests | |
| TIME-08 | 5. The saved file holds only ordinary keys | MET in tests | the strict schema accepts the result |
| TIME-08 | Mod+C and Mod+V in a text field still copy and paste text (DEV-182 record) | MET in dom tests; **macOS native menu NOT VERIFIED** | see §4 |

"MET in tests" means unit or dom tests, not a person using the app.

## 3. Checks run

Run from `app/` at `b648172`, each command alone, on 2026-12-20. The working tree was clean.

| Check | Result |
|---|---|
| `node node_modules/vitest/vitest.mjs run --project unit --project dom` | 70 files, 1036 tests, all passed |
| `tsc -p tsconfig.shared.json --noEmit` | exit 0 |
| `tsc -p tsconfig.node.json --noEmit` | exit 0 |
| `tsc -p tsconfig.web.json --noEmit` | exit 0 |
| `tsc -p tsconfig.e2e.json --noEmit` | exit 0 |
| `node scripts/check-imports.mjs` | exit 0; 191 files checked, 0 problems |

The document check (`python3 tools/docs/check_docs.py`) and the design baseline check (`python3 design/tools/verify/verify_package.py --no-write`) are run after this report is added; their results are in the task summary, not here.

**Not re-run for this report** (run at the close of DEV-183 and recorded in its evidence): the production build, the `bench` project, and the per-task gates (`run_gates.py`, `check_completion.py`).

Reviews, kept in the evidence files and the UI proposal: `qa-engineer` (DEV-181, DEV-182, DEV-183), `security-reviewer` (DEV-182), `ui-ux-reviewer` (DEV-183 proposal and result). An agent's opinion is interpretation, not observed evidence. Findings fixed during the slice include scanner false negatives (DEV-181); an off-grid scale pivot, a vacuous text-field test, a missing 500-key cap on copy and a clipboard set too early (DEV-182); and the focus ring, unmount-mid-drag cleanup, dimmed locked handles and a no-op drag that recorded an undo step (DEV-183).

## 4. Not run or not verified

- **The e2e suite and the packaged smoke test** for DEV-182 and DEV-183. They open the app window and need the owner's approval for each run.
- **Cmd+C and Cmd+V on macOS.** Whether the page receives them before the native Edit menu takes them is not verified; e2e key presses bypass the native menu. If it fails on the Mac, the planned fallback is document `copy` and `paste` handlers (not built).
- **A real pointer drag,** pointer capture and layout. The graph tests use jsdom with a mocked box.
- **A real forced-colors window and a screen reader** (VoiceOver on a two-axis slider).
- **Part keys in the graph,** and expiry of the 1.5 s merge window.
- **Light theme.** The handle contrast is 1.78:1 against the 3:1 needed. The MVP ships the dark theme only (DQ-08), where the curve is 6.93:1 and the handle 9.59:1. Fix before Light is enabled.
- **Renderer, scrub and export timing.** The harness measures `evaluate()` only; no claim is made about the running app or any hardware tier.
- **A dependency audit.** None was run in this slice.
- **Two timing-sensitive tests failed intermittently and are not filed:** `test/unit/service.test.ts` (the delete waits for the Undo window, about 1 run in 10; the error text was not captured) and `test/dom/settingsSections.test.tsx` ("asks before clearing the cache", once, 1,040 ms; it passed 5 of 5 alone). No task in this slice touched either file. They did not fail in the run in §3.

## 5. What remains in Phase 12

Phase 12 is not finished. Slice 1 covers P12-01, P12-02, and the segment-graph part of P12-04 from [P12_M0_PLAN.md](05-development/tasks/P12_M0_PLAN.md) §8. P12-04's value graph (zoom, pan, several properties) is not built. The rest is unstarted and unapproved: P12-00 (schema v2 plumbing), P12-03, P12-05 to P12-19, P12-20 (blocked, the AI Director is Deferred) and P12-21 (Phase 13). The proposed milestones are in the M0 plan §12. Of the proofs of concept in plan §10 (POC-12-01 to POC-12-10, and POC-12-11), only POC-12-11 (the harness) was built as such; DEV-183's tests check the drawn curve against the evaluator, which is part of what POC-12-02 asks, but no POC note was written for it.

Anything that must change the file format needs P12-00 first and your approval. No release was published and Phase 13 was not started.

## 6. Decisions for the owner

Recommended answers are first. Nothing here changes unless you say so.

1. **Next step:** (a) plan slice 2 from tools that bake ordinary keys, with no schema change, for example P12-12 (more presets), P12-10 and P12-11 (poses and clips as applied keys) and P12-03 (more eases as baked curves) (recommended); (b) approve P12-00 and format-changing items; (c) stop Phase 12 here.
2. **Hand check on the Mac** of Cmd+C, Cmd+V and a graph drag, and **e2e and smoke runs** for DEV-182 and DEV-183 (each needs your approval to open the app window).
3. **File the two flaky tests** in KNOWN_ISSUES (recommended), or leave them unfiled.
4. **File the depth 32 against 64 mismatch** found in the audit (P12_M0_PLAN §5), as a defect candidate.
5. **Correct PROJECT_SCHEMA §15,** which contradicts §11.
6. **Write a PROPOSED decision entry** for not adding a Bone entity (P12-08).
7. **Fix the evaluator's Bézier solver** in a separate task, or leave it. A fix would change exported frames by up to about 4e-4 of the eased fraction on rare curves, so it needs its own approval.

## Change history

| Date | Change |
|---|---|
| 2026-12-20 | Drafted at the close of slice 1 (DEV-180 to DEV-183); checks re-run at `b648172` |
