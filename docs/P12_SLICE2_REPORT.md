# Phase 12 slice 2 report · Curve shapes, pose copy and paste, six more presets

The closing report for Phase 12 slice 2 (DEV-184 to DEV-186), checked against the slice plan and the feature criteria it added.

- **Status:** Draft, for the owner's review. Slice 2 is closed; **Phase 12 is not finished** (§5).
- **Responsible role:** Lead orchestrator · **Approver:** project owner · **Date:** 2026-12-20
- **Readers:** the owner, who decides what comes next; whoever plans slice 3.
- **Related:** [P12_SLICE2_PLAN.md](05-development/tasks/P12_SLICE2_PLAN.md) (approved 2026-12-20) · [P12_SLICE1_REPORT.md](P12_SLICE1_REPORT.md) · [P12_M0_PLAN.md](05-development/tasks/P12_M0_PLAN.md) §8 · [P12_DEV184_UI_PROPOSAL.md](05-development/tasks/P12_DEV184_UI_PROPOSAL.md) · [P12_DEV186_UI_PROPOSAL.md](05-development/tasks/P12_DEV186_UI_PROPOSAL.md) · [DEV-184](05-development/tasks/DEV-184.md), [DEV-185](05-development/tasks/DEV-185.md), [DEV-186](05-development/tasks/DEV-186.md) and their evidence files under `05-development/evidence/`.

## 1. Summary

- **Built and pushed to `main`, with no schema change:** named curve shapes (Back in, out, in-out as custom curves; bounce and elastic baked as ordinary keys); pose copy and paste for cut-out characters; and six more motion presets (Fade in, Pop in, Spin, Pulse, Shake, Float) with an Emphasis filter.
- **All three tasks are COMPLETED**, each with the owner's approval recorded in its record, and `check_completion.py --target COMPLETED` passed for each. DEV-184 and DEV-186 each had a UI proposal approved before code; DEV-186 added design decision DD-29.
- **Checks re-run for this report** at `768de5c` with a clean working tree (§3): unit and dom tests 1140 of 1140 pass; the four type checks, the import lint and the design package check exit 0.
- **Not run:** the e2e suite and the packaged smoke test for DEV-182 to DEV-186 (they open the app window and need the owner's approval); a hand check on the Mac of the new controls (§4).
- **Found in slice 1 code and fixed after the slice:** a paste of keys (DEV-182) onto a part whose rest rotation is not 0 clamped the rotation as an offset, but the limits are absolute (§4).

## 2. What was built

| Task | Delivered | Commit | Lines (insertions, from `git show --shortstat`) |
|---|---|---|---|
| DEV-184 | ANIM-09. Three Back shapes in a "Shapes" group of the ease select (the select names a shape only on an exact match). Two buttons, Bake bounce and Bake elastic, write ordinary keys between a key and its next, with the reason shown before a click. The bounce is exact parabolas as cubic Béziers; the elastic is a fitted approximation. Accuracy measured and recorded (below) | `4c3bc56` | 1,472 |
| DEV-185 | CHAR-09. Copy pose and Paste pose in the character part of the Inspector and in the Edit menu. A pose is the absolute value of every part at the playhead, held in the editor only (lost on quit). A paste writes part keys at the playhead through `writePartProps`, matched by part ID, as one undo step. No new shortcut | `bec802b` | 958 |
| DEV-186 | ANIM-10. Six presets that apply to every layer kind. The preset key type gains scale and rotation. The Library gains an Emphasis filter and direction settings that follow the preset (Spin: Clockwise, Counter-clockwise); the Inspector shows nine buttons. DD-29 added | `768de5c` | 846 |

The slice plan and the three task records are `c93c201`.

**Tests added.** The unit and dom suite went from 1036 (the end of slice 1) to 1140 tests (+104), and from 70 to 74 files. Per task, from the task records: DEV-184 47 (29 unit, 18 dom; 1036 to 1083), DEV-185 33 (25 unit, 8 dom; 1083 to 1116), DEV-186 24 (19 unit in `presets.test.ts`, 5 dom in `text.test.tsx`; 1116 to 1140). 47 + 33 + 24 = 104, which matches the difference. Mutation checks: five deliberate breaks each failed a test for DEV-184 and for DEV-186; none was run for DEV-185.

**Documents changed:** FEATURES §11 (ANIM-09, CHAR-09 and ANIM-10 as "Should (Phase 12)"; the MVP counts are unchanged), ANIMATION_ENGINE §4 (curve shapes) and §8 (the six presets), `design/docs/DESIGN_DECISIONS.md` (DD-29), TASKS.md §9 and the new UI proposals. Nothing under `design/prototype/` changed.

### Criteria against the evidence

| Feature | Criterion | Rating | Evidence and limit |
|---|---|---|---|
| ANIM-09 | 1. Back shapes set a custom curve as one undo step | MET in tests | `easeShapes.test.ts`, `easeShapes.test.tsx` |
| ANIM-09 | 2. A bake adds ordinary keys, with refusals and caps, as one undo step | MET in tests, **as reworded** | no key lies between a key and its next, so a bake never replaces keys; the owner confirmed the wording |
| ANIM-09 | 3. Values stay inside limits | MET in tests | layer limits, a part's absolute rotation limits, the ±1e9 bound |
| ANIM-09 | 4. Accuracy measured at 101 points and recorded | MET | see below; asserted as bounds, not as a match |
| ANIM-09 | 5. Only ordinary keys are saved | MET in tests | `validateProject` on every result |
| CHAR-09 | 1. Copy records every part at the playhead; paste writes keys through `writePartProps` as one undo step | MET in tests | `poses.test.ts`, `poses.test.tsx` |
| CHAR-09 | 2. Rotation and scale limits apply; clamped values are reported | MET in tests | the toast text is tested |
| CHAR-09 | 3. Parts the target lacks are skipped and counted; no match and a locked layer are refused | MET in tests | |
| CHAR-09 | 4. A neutral pose pasted over a moved part returns it | MET in tests | |
| CHAR-09 | 5. At most 500 keys; undo equal, redo the same | MET in tests | 500 allowed, 501 refused |
| CHAR-09 | 6. The pose is not saved | MET in tests | no pose in the document; `reset` clears it |
| ANIM-10 | 1 to 3. Editable keys as one undo step named after the preset; speed, loops, direction as documented; the same keys on a second apply | MET in tests | all six, with hand-computed values |
| ANIM-10 | 4. Values inside limits | MET in tests | scale 0.01 to 10, opacity 0 to 1, ±1e9 |
| ANIM-10 | 5. The camera and a locked layer are refused | MET in tests | all six |
| ANIM-10 | 6. The Library preview and the baked keys come from one table | MET in tests | both read `MOTION_PRESETS`; the preview frames are tested against the table |
| ANIM-10 | 7. Only ordinary keys are saved | MET in tests | |

"MET in tests" means unit or dom tests, not a person using the app.

**Measured accuracy of the bakes** (the largest difference from the textbook curve over 101 points, as a fraction of the value change; 30 fps; on this Mac; from the DEV-184 record):
- Bounce: exact when its contacts fall on frames (3e-16 at 44 frames, under 1e-6 at 22). Otherwise 0.016 at 30 to 120 frames, 0.0016 at 300 frames, 0.074 at 20 frames, and 0.157 at 12 and 15 frames, where the bake keeps fewer rebounds.
- Elastic (fitted approximation): 0.110 at 12 frames, 0.127 at 20, 0.105 at 30, 0.098 at 60, 0.0055 at 120, 0.021 at 300. Most of the error is the first crossing snapping to a frame.

## 3. Checks run

Run from `app/` at `768de5c`, each command alone, on 2026-12-20. The working tree was clean.

| Check | Result |
|---|---|
| `node node_modules/vitest/vitest.mjs run --project unit --project dom` | 74 files, 1140 tests, all passed |
| `tsc -p tsconfig.shared.json --noEmit` | exit 0 |
| `tsc -p tsconfig.node.json --noEmit` | exit 0 |
| `tsc -p tsconfig.web.json --noEmit` | exit 0 |
| `tsc -p tsconfig.e2e.json --noEmit` | exit 0 |
| `node scripts/check-imports.mjs` | exit 0; 193 files checked, 0 problems |
| `python3 design/tools/verify/verify_package.py --no-write` (from the repository root) | exit 0; "all checks passed" |

The document check (`python3 tools/docs/check_docs.py`) is run after this report is added; its result is in the task summary, not here.

**Not re-run for this report** (run at the close of each task and recorded in its evidence): the production build and the per-task gates (`run_gates.py`, `check_completion.py`).

Reviews, kept in the evidence files and the UI proposals: `qa-engineer` (all three), `security-reviewer` (DEV-184, DEV-185), `ui-ux-reviewer` (both proposals, the DEV-184 and DEV-186 results, and DEV-185's placement). An agent's opinion is interpretation, not observed evidence. Findings fixed during the slice include: an elastic overshoot and a part's absolute rotation limits (DEV-184); a stored pose offset past the schema's ±1e9 bound, a value that rounds to a zero offset writing a key, and the block's placement (DEV-185); and a spin near ±1e9 writing an unsavable value, which also closed the same gap for the older presets (DEV-186).

**Corrections found during the slice:** a bake never replaces keys (criterion 2 reworded); the 12-frame minimum cannot hold the full bounce, which needs 22 frames, so shorter segments get fewer rebounds; and the draft's Shake collision at high speed cannot happen at 24 to 60 fps (keys are at least 1.2 frames apart), so the proposal was corrected and a test pins it.

## 4. Not run or not verified

- **The e2e suite and the packaged smoke test** for DEV-182 to DEV-186. They open the app window and need the owner's approval for each run.
- **Hand checks on the Mac,** including Cmd+C and Cmd+V on keys (slice 1), the graph drag, the shape and bake buttons, Copy pose and Paste pose, and the six presets and their Library preview. No person used any of them in this slice.
- **How the Library preview looks,** including the four-times-larger drawing of Shake and Float.
- **A screen reader, contrast** (the 11 px notes and button sublabels), **wrapping** of the buttons at the Inspector's real width, and **Khmer and Korean labels.**
- **The DEV-182 rotation clamp** (found here) was fixed after this report was first written: see the follow-up note in [DEV-182](05-development/tasks/DEV-182.md). The older text said a paste onto a part with a non-zero rest rotation could pass the part's limits; it now clamps the absolute value.
- **The ±1e9 gap in `setPartValues`** (found in the DEV-185 security review) was fixed after this report was first written, at its source: `clampProp` now holds position and rotation inside the schema's ±1e9 (so `setProps`, `writeProps` and every typed value are covered), `writePartProps` bounds the stored offset, and an edited rest pose is bounded. Three tests; each fails when its part of the fix is removed.
- **No mutation check for DEV-185.**
- **Tests not written:** a text, hidden or group layer with the six new presets (they share the older presets' code path); a pose copied from a deleted layer or after the target's rig changed (the code matches by part ID at paste time).
- **Small items left as is:** Pop in's review text reads "opacity and scale"; the category counts ignore the search text (as in M8); the Inspector does not say that direction and loops are set in the Library; Copy pose has no disabled state; the Edit menu's "Paste pose" fails by toast, not with a reason, on a locked layer.
- **Measured numbers** are for this Mac and one frame rate. The fitted elastic curves came from a numeric search whose script was not kept.
- **Earlier open items** from the slice 1 report (§4 there) still stand: the light-theme handle contrast of 1.78:1, the two flaky tests, and no dependency audit.

## 5. What remains in Phase 12

Phase 12 is not finished. Slices 1 and 2 cover P12-01, P12-02, P12-03 (option a), P12-10 (option a), P12-12, and the segment-graph part of P12-04. Not built or not approved: P12-04's value graph (zoom, pan, several properties; a candidate for slice 3 with its own UI proposal), P12-05 (motion path; would reverse your 2026-12-16 "Not scheduled" reading), P12-09 (two-bone IK), P12-00 (schema v2 and everything that needs it), P12-08, P12-13, P12-20 (blocked, the AI Director is Deferred) and P12-21 (Phase 13). The proposed milestones are in the M0 plan §12.

Anything that must change the file format needs P12-00 first and your approval. No release was published and Phase 13 was not started.

## 6. Decisions for the owner

Recommended answers are first. Nothing here changes unless you say so.

1. **Next step:** (a) stop and do a hand check and the e2e runs first, since five tasks are verified only by tests (recommended); (b) plan slice 3 with no schema change, starting with P12-04's value graph and its UI proposal; (c) approve P12-00 and format-changing items; (d) stop Phase 12 here.
2. **Hand check on the Mac** of the controls in §4, and **e2e and smoke runs** for DEV-182 to DEV-186 (each run needs your approval to open the app window).
3. **The DEV-182 rotation clamp and the ±1e9 gap are fixed** (see §4); nothing from this slice is left open in the code.
4. **File the two flaky tests** in KNOWN_ISSUES (recommended), or leave them unfiled.
5. **From slice 1, still open:** the depth 32 against 64 mismatch, the PROJECT_SCHEMA §15 correction, a PROPOSED decision for not adding a Bone entity, and a separate task for the evaluator's Bézier solver.

## Change history

| Date | Change |
|---|---|
| 2026-12-20 | Drafted at the close of slice 2 (DEV-184 to DEV-186); checks re-run at `768de5c` |
| 2026-12-20 | The DEV-182 rotation clamp marked fixed (§1, §4, §6) |
| 2026-12-20 | The ±1e9 gap marked fixed (§4, §6) |

