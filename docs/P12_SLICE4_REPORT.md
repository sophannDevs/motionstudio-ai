# Phase 12 slice 4 report · More presets, ripple delete and close gap

The closing report for Phase 12 slice 4 (DEV-192 and DEV-193), checked against the slice plan and the two features it added (ANIM-12 and TIME-09).

- **Status:** Draft, for the owner's review. Slice 4 is closed; **Phase 12 is not finished** (§5).
- **Responsible role:** Lead orchestrator · **Approver:** project owner · **Date:** 2026-12-20
- **Readers:** the owner, who decides what comes next; whoever plans slice 5.
- **Related:** [P12_SLICE4_PLAN.md](05-development/tasks/P12_SLICE4_PLAN.md) (approved 2026-12-20) · [P12_SLICE3_REPORT.md](P12_SLICE3_REPORT.md) · [P12_DEV192_UI_PROPOSAL.md](05-development/tasks/P12_DEV192_UI_PROPOSAL.md) · [DEV-192](05-development/tasks/DEV-192.md), [DEV-193](05-development/tasks/DEV-193.md) and their evidence files under `05-development/evidence/`.

## 1. Summary

- **Built and pushed to `main`, with no schema change:** three more motion presets (Wave, Slide out, Pop out), which brings the Library to 12 motions with an Exit filter of three; and two timeline clip actions, **Ripple delete** and **Close gap**, which move the later clips of one track and leave keys, audio and other tracks alone.
- **Both tasks are COMPLETED**, each with the owner's approval recorded in its record, and `check_completion.py --target COMPLETED` passed for each. DEV-192 had a UI proposal approved before code.
- **Checks re-run for this report** at `2d20a25` (§3): unit and dom tests 1349 of 1349 pass; the four type checks, the import lint and the design package check exit 0.
- **e2e:** `phase12.e2e.test.ts` (16 tests, including a new ripple case) passed three runs in a row on the first build of DEV-192 and once more on its final build. The full e2e suite was run afterwards on a fresh build of `d402fe2` (the report commit; no app source differs from `2d20a25`): 23 files passed and 1 skipped, 151 tests passed and 1 skipped, in 281 s (§3).
- **Not run:** the packaged smoke test and a hand check on the Mac of the new presets and buttons (§4).
- **Approval timing, for the record:** your DEV-192 approval came while its two result reviews were still running. They found one defect afterwards (an Edit menu item for audio-only selections), fixed before the commit. This is written in the DEV-192 record.

## 2. What was built

| Task | Delivered | Commit | Lines (insertions, from `git show --shortstat`) |
|---|---|---|---|
| Plan | The slice plan, the two task records and the FEATURES rows TIME-09 and ANIM-12 (Should (Phase 12), not counted in the MVP totals) | `6779235` | 270 |
| DEV-193 | ANIM-12. Wave (a 12° swing each way over 1.2 s per cycle, no net turn), Slide out (one full size away over 0.5 s, fading over the last 40 %) and Pop out (scale 1, 1.08, 0.6 with opacity 1, 1, 0 over 0.5 s) in the preset table; no UI code changed, because the Library, the Inspector buttons, the preview and the key table read that table | `021ea5c` | 513 |
| DEV-192 | TIME-09. `ripple.ts` with pure plans (`ripplePlan`, `closeGapPlan`) and recipes; the actions and messages in `timelineActions.ts`; two text buttons after Delete in the Dope sheet view; two Edit menu items that appear only when they apply. No shortcut, no new icon | `2d20a25` | 985 |

**Tests added.** The unit and dom suite went from 1307 (the end of slice 3) to 1349 tests (+42), and from 79 to 80 files (`ripple.test.ts` is the new file). Per task, from the records: DEV-193 +14 (1307 to 1321; unit cases in `presets.test.ts` and changed Library cases in `text.test.tsx`), DEV-192 +28 (20 unit in `ripple.test.ts` and 8 dom in `timeline.test.tsx`; 1321 to 1349). 14 + 28 = 42, which matches the difference. Mutation checks: ten for DEV-193 and fifteen for DEV-192, each failing at least one test (one DEV-192 break survived at first and led to a stronger test).

**Documents changed:** FEATURES §11 (TIME-09 and ANIM-12), ANIMATION_ENGINE §8 (the three presets), the slice plan and the UI proposal. Nothing under `design/` changed. No schema, evaluator, IPC or dependency file changed in either task.

### Criteria against the evidence

| Feature | Criterion | Rating | Evidence and limit |
|---|---|---|---|
| ANIM-12 | 1. Each applies as editable keys, one undo step named after the preset | MET in tests | `presets.test.ts` (inverse patches for all three); the Inspector's button titles in `text.test.tsx` |
| ANIM-12 | 2. Speed, loops and direction change the keys as documented | MET in tests | Wave loops (13 and 41 keys) and direction; Slide out in four directions; Pop out at 2× speed |
| ANIM-12 | 3. Values stay inside the limits | MET in tests | scale 0.01 to 10, opacity 0 to 1, and ±1e9 for Slide out and Wave |
| ANIM-12 | 4. The camera and a locked layer are refused | MET in tests | all three |
| ANIM-12 | 5. The Library preview and the baked keys come from one table | MET in tests and e2e | preview frames, the Library counts 12, 3, 3, 5 and a Wave frame in the e2e Library test |
| ANIM-12 | 6. Applying twice gives the same keys | MET in tests | |
| ANIM-12 | 7. Only ordinary keys are saved | MET in tests | `validateProject` on every result |
| TIME-09 | 1. Ripple delete moves the later clips on the same track by the removed length, one undo step | MET in tests and e2e | `ripple.test.ts`, `timeline.test.tsx`, the e2e case. **As reworded:** the undo name *begins* with "Ripple delete" and names the target (your answer 5 to the proposal) |
| TIME-09 | 2. Close gap moves the later clips earlier to meet the previous clip, one undo step | MET in tests and e2e | the gap is `[end of the previous clip, start of the next)`; a gap before the first clip closes to 0 |
| TIME-09 | 3. No start before 0, no overlap, no end past the project, otherwise refused | MET in tests | adjacent clips, a clip past the end |
| TIME-09 | 4. A locked layer refuses | MET in tests | both actions; for Close gap a locked track refuses the whole action |
| TIME-09 | 5. Keys, audio and other tracks do not move, and the control says so | MET in tests, partly | a real key and the in/out range are asserted in the unit and dom tests; the e2e layer has no keys; the button titles and the toast text say so. No test uses audio clips |
| TIME-09 | 6. Undo restores an equal document and redo repeats | MET in tests | `ripple.test.ts` |
| TIME-09 | 7. Only ordinary clips are saved | MET in tests | no schema change |

"MET in tests" means unit or dom tests, not a person using the app.

**Deviations from the approved plan and proposal, for the owner:**
- DEV-193: Slide out **fades over the last 40 %** instead of keeping its opacity (the plan said "keeping its opacity"), because a full-size slide left fully visible would end on the stage, off its place. The plan, the engine doc and the preset's own text say so. Wave's 12° swing is an assumption.
- DEV-192: none from the approved proposal. The reviews' changes (the gap's edges, the layers of selected clips, locked tracks refusing the whole action, announcements) were applied to the proposal before code.

## 3. Checks run

Run from `app/` at `2d20a25`, each command alone, on 2026-12-20. The working tree had one uncommitted file, `docs/05-development/TASKS.md` (the other session's rows), which no check reads.

| Check | Result |
|---|---|
| `node node_modules/vitest/vitest.mjs run --project unit --project dom` | 80 files, 1349 tests, all passed |
| `tsc -p tsconfig.shared.json --noEmit` | exit 0 |
| `tsc -p tsconfig.node.json --noEmit` | exit 0 |
| `tsc -p tsconfig.web.json --noEmit` | exit 0 |
| `tsc -p tsconfig.e2e.json --noEmit` | exit 0 |
| `node scripts/check-imports.mjs` | exit 0; 199 files checked, 0 problems |
| `python3 design/tools/verify/verify_package.py --no-write` (from the repository root) | exit 0; its output ends with the list of what it does not cover |

**Full e2e suite** (2026-12-22, `node node_modules/vitest/vitest.mjs run --project e2e` after a build of `d402fe2`, which carries the slice 4 source unchanged): 23 files passed and 1 skipped (24), 151 tests passed and 1 skipped (152), 281 s. This includes the DEV-191 value graph file from the other session.

The document check (`python3 tools/docs/check_docs.py`) is run after this report is added; its result is in the task summary, not here.

**e2e runs this slice (recorded in the task evidence):** DEV-193: the Phase 12 file failed twice on the pose-paste test (a pixel difference of 3.6 % against a 3 % limit, down from 83 points before the paste, with a 700 px offset that is not a whole number of screen pixels); the limit was loosened to 6 % and at most half of the unpasted difference, and the file passed three runs in a row. DEV-192: one failure in the new test (a clip chosen by position was the wrong one after an Undo; it now picks by time label), then three passes and a pass on the final build. A flaky unit test from the register (KI-37) failed once in a full-suite run and passed on rerun.

**Not re-run for this report** (run at the close of each task and recorded in its evidence): the production build and the per-task gates (`run_gates.py`, `check_completion.py`).

Reviews, kept in the evidence files and the UI proposal: `qa-engineer` (both tasks) and `ui-ux-reviewer` (the DEV-192 proposal and result). An agent's opinion is interpretation, not observed evidence. Findings fixed during the slice include: missing tests for existing keys in the range, 24 fps at 2× speed and a clamp assertion (DEV-193); and the gap's edges, the layers of selected clips, a locked track refusing the whole action, announcements and the audio-only Edit menu item (DEV-192).

## 4. Not run or not verified

- **The packaged build.** The full e2e run (§3) uses the built app in `out/`, not the packaged app. The one skipped test was not examined here; it is probably the FFmpeg text export test skipped in the last full run, but this was not checked.
- **The packaged smoke test,** for all of Phase 12.
- **Hand checks on the Mac** of the three presets (how they look in the Library preview and on the canvas, especially Slide out's last frame while the clip still shows) and of the two buttons (feel, focus, the Edit menu).
- **Contrast** of the two new buttons (not measured), **focus after Ripple delete** (no assertion exists), **a screen reader,** and **Khmer and Korean labels.**
- **Tests not written:** a hidden layer and a group layer for the new presets; Slide out's speed alone; a nested locked group and audio selected with layer clips for the clip actions.
- **Known behaviours left as is (DEV-192):** the span check runs before the lock check, so a ripple that cannot move a clip past the project end shows that message even on a locked layer; Close gap is offered in the Edit menu on a locked track and refuses on press; the Edit menu items are read when it opens, not live while it stays open; no separator before the new buttons and the text uses `text-fg-2` where Snap's idle text is `text-fg-3` (the reviewer's opinions, not applied).
- **Earlier open items** still stand from the earlier reports: the light-theme handle contrast of 1.78:1, no dependency audit, the two flaky tests (now filed as KI-37 and KI-38), and the older items in §6.

## 5. What remains in Phase 12

Phase 12 is not finished. Slices 1 to 4 cover P12-01, P12-02, P12-03 (option a), P12-04 (segment graph and value graph), P12-10 (option a), P12-12 (a part: nine more presets) and P12-18 (a part: ripple delete and close gap). Not built or not approved: P12-05 (motion path; would reverse your 2026-12-16 "Not scheduled" reading), P12-09 (two-bone IK; CHAR-08 is Deferred; the first step would be the proof of concept POC-12-06 with no product code), P12-14 and the camera presets of P12-12 (CAM-03 is Could and presets refuse the camera by rule), "Point" (no definition), ripple trim and a ripple mode, P12-00 (schema v2 and everything that needs it: saved poses and clips, markers and regions, per-key tangents, parallax, effects, transitions), P12-08, P12-13, P12-20 (blocked, the AI Director is Deferred) and P12-21 (Phase 13). The proposed milestones are in the M0 plan §12.

Anything that must change the file format needs P12-00 first and your approval. No release was published and Phase 13 was not started.

## 6. Decisions for the owner

Recommended answers are first. Nothing here changes unless you say so.

1. **Next step:** (a) a hand check on the Mac of slices 1 to 4, since the Library, the Curves view and the clip buttons are verified mostly by tests (recommended); (b) plan slice 5 with no schema change from what is left (little remains that needs no decision from you: ripple trim, the camera presets, IK as a proof of concept); (c) approve P12-00 and format-changing items; (d) stop Phase 12 here.
2. **The one skipped e2e test:** whether to look into why it is skipped (the full e2e run itself is done, §3).
3. **Slide out's fade** (the deviation above): keep it, or make it keep its opacity as the plan first said.
4. **The two Edit menu and toolbar details** the reviewer raised (a separator before the new buttons, the `text-fg-2` shade): leave as is (recommended), or tidy.
5. **From earlier slices, still open:** the depth 32 against 64 mismatch, the PROJECT_SCHEMA §15 correction, a PROPOSED decision for not adding a Bone entity, and a separate task for the evaluator's Bézier solver.

## Change history

| Date | Change |
|---|---|
| 2026-12-20 | Drafted at the close of slice 4 (DEV-192 and DEV-193); checks re-run at `2d20a25` |
| 2026-12-22 | Added the full e2e run (23 files, 151 tests passed, 1 skipped) in §1, §3, §4 and §6 |
