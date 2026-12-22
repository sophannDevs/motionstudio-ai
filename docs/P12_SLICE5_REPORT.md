# Phase 12 slice 5 report and Phase 12 closure

The closing report for Phase 12 slice 5 (DEV-194 to DEV-196), checked against the slice plan, and the record of the closure of Phase 12.

- **Status:** Draft, for the owner's review. Slice 5 is closed. **Phase 12 is closed** by the owner's instruction of 2026-12-22 ("write the slice 5 closing report and close Phase 12"), **with open checks** (§4).
- **Responsible role:** Lead orchestrator · **Approver:** project owner · **Date:** 2026-12-22
- **Readers:** the owner; whoever plans work after Phase 12.
- **Related:** [P12_SLICE5_PLAN.md](05-development/tasks/P12_SLICE5_PLAN.md) (approved 2026-12-22) · [P12_SLICE4_REPORT.md](P12_SLICE4_REPORT.md) · [P12_M0_PLAN.md](05-development/tasks/P12_M0_PLAN.md) §8 · [P12_DEV194_UI_PROPOSAL.md](05-development/tasks/P12_DEV194_UI_PROPOSAL.md) · [P12_DEV195_UI_PROPOSAL.md](05-development/tasks/P12_DEV195_UI_PROPOSAL.md) · [DEV-194](05-development/tasks/DEV-194.md), [DEV-195](05-development/tasks/DEV-195.md), [DEV-196](05-development/tasks/DEV-196.md) and their evidence files under `05-development/evidence/`.

## 1. Summary

- **Built and pushed to `main`, with no schema change:** **ripple trim** of a clip's end edge (Cmd+drag, or an Edit menu item), and a **name and type filter** for the timeline tracks. One flaky test was fixed and three open document items were closed.
- **All three tasks are COMPLETED**, each with the owner's approval in its record, and `check_completion.py --target COMPLETED` passes for each.
- **Checks re-run for this report** at `ac18584` (§3): unit and dom tests 1391 of 1391 pass; the four type checks, the import lint and the design package check exit 0.
- **Not run at the final commit:** the end-to-end tests (§3), the packaged smoke test and a hand check on the Mac (§4).

## 2. What was built

| Task | Delivered | Commits | Lines (insertions, from `git show --shortstat`) |
|---|---|---|---|
| DEV-196 | KI-37 fixed (test only) and its Undo window assertion; PROJECT_SCHEMA §15 corrected; DEC-053 (PROPOSED, no Bone entity); KI-39 and KI-40 filed. KI-38 not reproduced, left open | `64300bc`, `84c7589`, `201bca6` | 257, 8, 4 |
| DEV-195 | TIME-11. A pure filter (`trackFilter.ts`), view state that is not saved, and a name box, type list, count and clear button above the row headers | `c2b295a` | 881 |
| DEV-194 | TIME-10. `rippleTrimPlan` and `rippleTrim` in `ripple.ts`; Cmd+drag on a clip's end edge; the Edit menu item "Ripple trim end to playhead". One undo step, no shortcut | `ac18584` | 746 |

**Tests.** The unit and dom suite went from 1349 tests in 80 files (the end of slice 4) to 1391 in 82 (+42). DEV-195 added 21 (6 unit, 15 dom, from its record); the other 21 are DEV-194's (derived: 42 − 21).

**Breaks.** DEV-194 made six deliberate breaks: five failed a test at once, one survived until its test was rewritten, and the dom cases added after the QA review were not mutation-checked. DEV-195: 18 of 18 breaks made a test fail; on an earlier set of 17, one survived the first run and the reopen test was strengthened.

No schema, evaluator, IPC or dependency file changed. Nothing under `design/` changed.

### Criteria against the evidence

"MET in tests" means unit, dom or e2e tests, not a person using the app. The ratings are those of the task evidence.

| Feature | Criteria | Rating | Evidence and limit |
|---|---|---|---|
| TIME-10 | 1 to 7: later clips move as one undo step; one-frame minimum; refusals past the end and on a locked layer or group; keys, audio and other tracks stay; undo and redo; ordinary clips only | MET in tests | `ripple.test.ts`, `timeline.test.tsx`, one e2e case (Cmd only). For criterion 5, the menu item itself says that keys and audio stay only after the trim |
| TIME-11 | 1 to 6: name and type filters; filtered-out rows keep their selection and actions; the count is shown; no document change; keyboard reachable with a live region | MET in tests | `trackFilter.test.ts`, `trackFilter.test.tsx`, one e2e case (see §3). Criterion 1 is read as about tracks (a shown character's part and swap rows stay), a reading the owner approved. No screen reader was used |
| DEV-196 | The two timing tests pass ten full runs in a row, or the entry stays open; three document items corrected | MET | 20 of 20 runs after the KI-37 fix (before the assertion of `201bca6` was added). KI-38 stays open. The depth mismatch was in code, not a document: filed as KI-39 |

**Differences from the plan:**

- DEV-194 offers the **end edge only**. A clip has no source offset, so a start-edge ripple would save the same document. You approved this with the UI proposal.
- DEV-195 was **built before its UI proposal was approved**. You approved the proposal's recommended answers together with the completion.
- The order was DEV-196, DEV-195, DEV-194, not the recommended DEV-196, DEV-194, DEV-195.
- Several Claude Code sessions worked in one working tree at the same time. Some runs in the evidence were therefore made on a tree that held two tasks, as each record says.

## 3. Checks run

Run from `app/` at `ac18584` with a clean working tree, each command alone, on 2026-12-22.

| Check | Result |
|---|---|
| `node node_modules/vitest/vitest.mjs run --project unit --project dom` | 82 files, 1391 tests, all passed |
| `tsc -p tsconfig.shared.json --noEmit` | exit 0 |
| `tsc -p tsconfig.node.json --noEmit` | exit 0 |
| `tsc -p tsconfig.web.json --noEmit` | exit 0 |
| `tsc -p tsconfig.e2e.json --noEmit` | exit 0 |
| `node scripts/check-imports.mjs` | exit 0; 200 files checked, 0 problems |
| `python3 design/tools/verify/verify_package.py --no-write` (from the repository root) | exit 0; its output ends with the list of what it does not cover |

**e2e.** Not run for this report, and the full e2e suite was not run in slice 5 (its last recorded full run is in the [slice 4 report](P12_SLICE4_REPORT.md) §3). `phase12.e2e.test.ts` passed 18 of 18 in slice 5, as two records report:

- DEV-195 describes a run at 22:01, made before its last edits and not repeated by it.
- DEV-194 reports a run "on the final build". That record already said so at 22:08, and `Timeline.tsx` was last changed at 22:10, before the commit at 22:11. No later run is recorded.

**So no e2e run is confirmed on the committed code.**

**Seen after drafting, before the commit:** an uncommitted change to `app/e2e/design.e2e.test.ts`, made outside this report's work, lets the timeline's track type list be 26 px high where that test requires 28 px. The list is 26 px in the committed code (DEV-195), so the design check of the full suite **is likely to fail at `ac18584`**. A full e2e run was in progress; its result was not seen.

## 4. Open checks and known gaps at closure

**Not run or not verified**

- A **hand check on the Mac** of slices 1 to 5. In slice 5: Cmd+drag on a clip's end edge, the track filter, and Khmer or Korean typing in its box.
- The **e2e tests** on the final commit, and the **packaged smoke test** for all of Phase 12.
- The DEV-195 **focus-ring fix**, not seen rendered.
- **Contrast** of the new controls, a **screen reader**, and **Khmer and Korean** input and labels.
- That **Ctrl alone** does not ripple on macOS, and Cmd on an audio clip.

**Filed and open**

- KI-38 (a flaky settings test, never reproduced), KI-39 (a layer deeper than 32 groups is not drawn) and KI-40 (a flaky command palette test), in [KNOWN_ISSUES.md](08-decisions/KNOWN_ISSUES.md).
- DEC-053 (no Bone entity) stays PROPOSED.

**Seen and not filed**

- `test/dom/timeline.test.tsx`, the "20 edits, 20 undos, 20 redos" case, timed out at 5 s once in 21 full-suite runs on 2026-12-22. That run took about twice as long as usual while another test run was going on; the cause is not confirmed.
- [INTERACTION_SPEC.md](02-design/INTERACTION_SPEC.md) line 87 gives the Inspector's start and end fields as the keyboard route for trims. The DEV-194 record says the Inspector has no such fields, so a plain start trim has no route without a drag.
- A key diamond near a clip's end takes the Cmd press, so it drags the key (from reading the layout, not reproduced; the menu item works).

**Carried from earlier slices:** the evaluator's Bézier solver task, the light-theme handle contrast of 1.78:1, no dependency audit, and the slice 4 report's questions on the skipped e2e test, Slide out's fade and two button details.

The closing reports of **slices 1 to 4 are still drafts**. Closing the phase does not approve them.

## 5. Phase 12 closure

Against the Phase 12 scope in [P12_M0_PLAN.md](05-development/tasks/P12_M0_PLAN.md) §8. The plan was a proposal; you approved it slice by slice. **Not built** means not planned: reopening an item needs your approval, and it is not a rejection.

| Item | Capability | Outcome |
|---|---|---|
| P12-00 | Schema v2 plumbing | Not built |
| P12-01 | Evaluator determinism guard and cache decision | Built (DEV-180, DEV-181) |
| P12-02 | Keyframe editing | Built in part: copy, paste, duplicate and scale in time (DEV-182); nudge already existed. Snapping to keys was in no task |
| P12-03 | More eases | Built as baked keys and custom curves: back, bounce, elastic (DEV-184). Shortest-path rotation not built |
| P12-04 | Graph editor | Built: the ease graph (DEV-183) and the value graph (DEV-187 to DEV-189) |
| P12-05 | Motion path | Not built. It would reverse your 2026-12-16 "Not scheduled" answer |
| P12-06 | Layer parenting beyond groups | Not built |
| P12-07 | Rig changes | Not built |
| P12-08 | Bone entity | Not built (DEC-053, PROPOSED) |
| P12-09 | Two-bone IK | Not built (CHAR-08 is Deferred) |
| P12-10 | Poses | Built in part: copy and paste a pose as keys (DEV-185). Saved poses not built |
| P12-11 | Animation clips | Not built |
| P12-12 | More presets | Built in part: nine more, 12 in the Library (DEV-186, DEV-193). Camera presets and "Point" not built |
| P12-13 | Blending | Not built |
| P12-14 | Camera shake, framing and follow | Not built |
| P12-15 | Parallax | Not built |
| P12-16 | Effects | Not built |
| P12-17 | Scene transitions | Not built |
| P12-18 | Timeline | Built in part: ripple delete and close gap (DEV-192), ripple trim (DEV-194), track filter (DEV-195). Markers and regions not built |
| P12-19 | Inspector controls | Built in part, following the features above. No path or clip controls |
| P12-20 | AI Director commands | Blocked: the AI Director is Deferred |
| P12-21 | Script-to-animation | Phase 13, not in Phase 12 |

The Phase 12 tasks DEV-180 to DEV-196 are all COMPLETED (read from their records; DEV-190 and DEV-191 are the e2e test tasks). No release was published. **Phase 13 has not started** and needs your approval.

## 6. What you may want to do next

Recommended first. Nothing here changes unless you say so.

1. The hand check in §4, then an e2e run on the final commit (it opens the app window, so it needs your approval).
2. File the unfiled items in §4 as known issues.
3. Review the slice 1 to 5 reports, or leave them as drafts.

## Change history

| Date | Change |
|---|---|
| 2026-12-22 | Drafted at the close of slice 5 (DEV-194 to DEV-196); checks re-run at `ac18584`; Phase 12 closure recorded on the owner's instruction |
