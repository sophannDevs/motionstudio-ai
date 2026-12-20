# Phase 12 slice 3 report · The value graph (ANIM-11)

The closing report for Phase 12 slice 3 (DEV-187 to DEV-189), checked against the slice plan and the ANIM-11 criteria.

- **Status:** Draft, for the owner's review. Slice 3 is closed; **Phase 12 is not finished** (§5).
- **Responsible role:** Lead orchestrator · **Approver:** project owner · **Date:** 2026-12-20
- **Readers:** the owner, who decides what comes next; whoever plans slice 4.
- **Related:** [P12_SLICE3_PLAN.md](05-development/tasks/P12_SLICE3_PLAN.md) (approved 2026-12-20) · [P12_SLICE2_REPORT.md](P12_SLICE2_REPORT.md) · [P12_M0_PLAN.md](05-development/tasks/P12_M0_PLAN.md) §8 · [P12_DEV188_UI_PROPOSAL.md](05-development/tasks/P12_DEV188_UI_PROPOSAL.md) · [P12_DEV189_UI_PROPOSAL.md](05-development/tasks/P12_DEV189_UI_PROPOSAL.md) · [DEV-187](05-development/tasks/DEV-187.md), [DEV-188](05-development/tasks/DEV-188.md), [DEV-189](05-development/tasks/DEV-189.md) and their evidence files under `05-development/evidence/`.

## 1. Summary

- **Built and pushed to `main`, with no schema change:** a value graph, the **Curves** view in the timeline area (design decisions DD-30 and DD-31). It draws a property's value over time as the evaluator computes it; keys drag in time and value; the layer's other keyed properties show as dimmed curves; a key's outgoing segment has two Bézier handles that write an ordinary custom ease; several keys select and move together; zoom, pan and Fit work with the pointer and the keyboard.
- **All three tasks are COMPLETED**, each with the owner's approval recorded in its record, and `check_completion.py --target COMPLETED` passed for each. DEV-188 and DEV-189 each had a UI proposal approved before code.
- **Checks re-run for this report** at `84eb528` with a clean working tree (§3): unit and dom tests 1307 of 1307 pass; the four type checks, the import lint and the design package check exit 0.
- **Not run:** any e2e test of the value graph (none exists), the packaged smoke test, and a hand check on the Mac of the Curves view (§4). It was built and reviewed against a proposal, not against a screenshot, because the approved design has no value graph.
- **A process slip:** the DEV-188 files went into the DEV-190 commit `cf29463` by mistake; the owner left the history as it is (§2).

## 2. What was built

| Task | Delivered | Commit | Lines (insertions, from `git show --shortstat`) |
|---|---|---|---|
| DEV-187 | The groundwork, with no UI. `setKeyValues` and `keyValuesProblem` (`app/src/shared/commands/keyValues.ts`): a key keeps its time and ease, the value is clamped by `clampFor`, one undo step. The pure model `valueGraphModel.ts`: the curve sampled through the evaluator's `propAt`, key points, view and pointer conversions, zoom, pan and fit | `799d531` | 1,087 |
| DEV-188 | The Curves view (DD-30): a Dope sheet \| Curves toggle, a property list, Time and Value fields, a plot with grid, limits, curve, playhead and a button per key. One key drags in time and value as one undo step; arrow keys, the fields, wheel, middle button, `+` and `−`, Fit and Fit selected cover zoom and pan | `cf29463` (see below) | 2,877 for the whole commit |
| DEV-189 | Several properties as dimmed curves with a Show checkbox; two Bézier handles for one selected key's outgoing segment; Shift-press, Shift+Space and a marquee select several keys, which move together (DD-31) | `84eb528` | 1,585 |

The slice plan and the three task records are `623a56e`.

**A mix-up in the history.** The DEV-188 files were committed inside `cf29463`, whose message says DEV-190 (the e2e tests). The other session had staged them in the shared index between my staging and my commit, and the commit swept them in and was pushed. The owner left the history as it is, and the note is in [DEV-190](05-development/tasks/DEV-190.md). So the DEV-188 line count above is the whole commit (21 files, which also holds the 5 DEV-190 files), not DEV-188 alone.

**Tests added.** The unit and dom suite went from 1140 (the end of slice 2) to 1307 tests (+167), and from 74 to 79 files. Per task, from the task records: DEV-187 48 (14 in `keyValues.test.ts`, 34 in `valueGraphModel.test.ts`), DEV-188 56 (50 dom in `valueGraph.test.tsx`, 6 unit in `valueGraphUnits.test.ts`), DEV-189 58 (15 unit in `valueGraphHandles.test.ts`, 43 dom). 48 + 56 + 58 = 162. The suite difference is 167, so 5 tests are not accounted for by the records: the suite stood at 1144 when DEV-187 began (slice 2 follow-ups, +4), and DEV-189's record counts 58 where the suite rose by 59 (1248 to 1307). I did not trace either further. Mutation checks: 20 for DEV-187, 14 for DEV-188 (9 killed; of the 5 that survived two led to stronger tests, one line was removed, one is equivalent and one is a kept guard), 29 for DEV-189 (every one failed a test, after three new tests).

**Documents changed:** FEATURES §11 (ANIM-11 as "Should (Phase 12)"; the MVP counts are unchanged), `design/docs/DESIGN_DECISIONS.md` (DD-30 and DD-31), the DEV-180 measurement note ([P12_MEASUREMENT_BASELINE.md](05-development/poc/P12_MEASUREMENT_BASELINE.md) §6 to §8), TASKS.md §9 and the two UI proposals. Nothing under `design/prototype/` changed. No schema, evaluator, IPC or dependency file changed in any of the three tasks.

### Criteria against the evidence

| ANIM-11 criterion | Rating | Evidence and limit |
|---|---|---|
| 1. The drawn curve equals `propAt` at 100 ticks to 1e-6, for named eases, custom curves, Hold and the clamp (POC-12-02) | MET in tests | `valueGraphModel.test.ts`; x and opacity, six ease kinds, and the opacity agrees with the evaluated frame. The 100-tick loop does not run for every property |
| 2. A key drag changes time and value as one undo step, clamped, with the time rules; a locked layer refuses | MET in tests | `keyValues.test.ts`, `valueGraph.test.tsx`. "One undo step" is tested through the store in DEV-188 |
| 3. Zoom and pan on both axes with the pointer and the keyboard; Fit | MET in tests | wheel, Ctrl or ⌘ wheel, middle button, `+` and `−`, arrows, the toolbar. Not used by a person |
| 4. A keyboard or field alternative for every drag; a name and a value text on each point | MET in tests | arrow keys, Time and Value fields, `aria` text. No screen reader was used |
| 5. Several properties at once, the active one on its real axis | MET in tests | dimmed curves, each fitted to its own range, with a Show checkbox |
| 6. A handle drag writes a custom ease inside x 0 to 1 and y −0.5 to 1.5, one undo step; equal values refuse a vertical drag with a message | MET in tests, **as reworded by the proposal** | a near-flat segment keeps y and says why; Up and Down are also blocked there (a deviation, below) |
| 7. Several keys move together with the same checks | MET in tests | `editorStore.keys` is shared with the dope sheet |
| 8. Undo restores an equal document; redo repeats the result | MET in tests | |
| 9. The saved file holds only ordinary keys | MET in tests | no schema change |
| 10. The time to compute and render a property of 100 keys is measured and recorded; no budget | MET (measured) | below |

"MET in tests" means unit or dom tests (jsdom), not a person using the app.

**Measured redraw cost** (from the task records and the baseline note; on this Mac, in jsdom, not the running app; no budget set): sampling six 100-key properties about 0.3 ms (DEV-187); a pan or zoom of one 100-key property about 2.3 to 2.5 ms and the first mount about 14 to 15 ms (DEV-188); a pan or zoom with eight 100-key properties about 4.4 to 4.7 ms, and one property 2.4 to 2.6 ms (DEV-189).

**Deviations from the approved proposals, for the owner:**
- DEV-188: the value rounds to two decimals of the shown unit (the proposal said three); points are 9 px, not 11 px; the plot is a tab stop. The proposal text was corrected to match.
- DEV-189: a handle that lies on a key goes under it, and Alt+press on the key grabs it (the proposal said the handle is on top); dimmed curves are one grey, not each property's colour; the near-flat rule also blocks Up and Down on a handle of a near-flat segment. These are listed in the proposal's "Built differently" section.

## 3. Checks run

Run from `app/` at `84eb528`, each command alone, on 2026-12-20. The working tree was clean.

| Check | Result |
|---|---|
| `node node_modules/vitest/vitest.mjs run --project unit --project dom` | 79 files, 1307 tests, all passed |
| `tsc -p tsconfig.shared.json --noEmit` | exit 0 |
| `tsc -p tsconfig.node.json --noEmit` | exit 0 |
| `tsc -p tsconfig.web.json --noEmit` | exit 0 |
| `tsc -p tsconfig.e2e.json --noEmit` | exit 0 |
| `node scripts/check-imports.mjs` | exit 0; 198 files checked, 0 problems |
| `python3 design/tools/verify/verify_package.py --no-write` (from the repository root) | exit 0; its output ends with the list of what it does not cover |

The document check (`python3 tools/docs/check_docs.py`) is run after this report is added; its result is in the task summary, not here.

**Not re-run for this report** (run at the close of each task and recorded in its evidence): the production build and the per-task gates (`run_gates.py`, `check_completion.py`).

Reviews, kept in the evidence files and the UI proposals: `ui-ux-reviewer` (both proposals and both results) and `qa-engineer` (all three). `security-reviewer` was not used, as planned (no file, IPC or parse path was added). An agent's opinion is interpretation, not observed evidence. Findings fixed during the slice include: a degenerate view dividing by zero, an inherited name such as `constructor` breaking `keyPoints`, and a picture-id key on a number property (DEV-187); a size effect that followed the layer and not the plot, stale field text after a clamp, and a press on a locked layer that moved the playhead before refusing (DEV-188); and a handle on its key taking every press, a handle drag that committed to the old key after the selection moved, and a selection holding a repeated or deleted id that made every move refuse (DEV-189).

## 4. Not run or not verified

- **The e2e suite for the value graph.** None exists. The full e2e suite run on 2026-12-20 (22 files passed, 1 skipped) was built from a working tree that held DEV-189 unfinished, so it is not evidence for `84eb528`. Each run opens the app window and needs the owner's approval.
- **The packaged smoke test,** for all of Phase 12.
- **Hand checks on the Mac** of the Curves view: the drags, the wheel and middle-button zoom and pan, the handles and the marquee. The pointer tests run in jsdom, which has no layout, so a real window can still differ.
- **The running app's redraw time.** The numbers above are jsdom, and no budget exists.
- **A screen reader, contrast** (the dimmed curves and the teal handles), **the focus ring on handles in a real window, wrapping** of the labels, and **Khmer and Korean labels.**
- **Tests not written:** camera properties and a hidden layer for the value graph; Hold steps and the camera's limits have no tests of their own (they share code with other properties).
- **Left as is (DEV-188, DEV-189 records):** a group drag does not end if the selection changes during it; the flat-segment message can sit below the fold in a short left column; the marquee release is tested after a render in jsdom, not before one; announcement of a group drag says the count, not the time or value; `setKeyValues` does not re-check locks (the caller runs `keyValuesProblem`; a test pins this).
- **Value graph for rig-part and swap tracks** is not built; layer and camera properties only, as planned.
- **Earlier open items** from the slice 1 report still stand: the light-theme handle contrast of 1.78:1, the two flaky tests, and no dependency audit.

## 5. What remains in Phase 12

Phase 12 is not finished. Slices 1 to 3 cover P12-01, P12-02, P12-03 (option a), P12-04 (segment graph and value graph), P12-10 (option a) and P12-12. Not built or not approved: P12-05 (motion path; would reverse your 2026-12-16 "Not scheduled" reading), P12-09 (two-bone IK), P12-00 (schema v2 and everything that needs it, such as per-key tangents, saved clips and poses, markers), P12-08, P12-13, P12-18 (ripple edit, possible with no schema change), P12-20 (blocked, the AI Director is Deferred) and P12-21 (Phase 13). The proposed milestones are in the M0 plan §12.

Anything that must change the file format needs P12-00 first and your approval. No release was published and Phase 13 was not started.

## 6. Decisions for the owner

Recommended answers are first. Nothing here changes unless you say so.

1. **Next step:** (a) a hand check on the Mac of slices 1 to 3 and an e2e file for the value graph, since the Curves view is verified only by jsdom tests (recommended); (b) plan slice 4 with no schema change (for example P12-18 ripple edit); (c) approve P12-00 and format-changing items; (d) stop Phase 12 here.
2. **An e2e test for the value graph** (drag a key, drag a handle, marquee, zoom), in the style of DEV-190. It needs your approval to plan, and each run needs your approval to open the app window.
3. **The two bundled commits.** The DEV-188 files are in `cf29463` under a DEV-190 message. Leave as is (your decision) or add a note to DEV-188's record; no history change is planned.
4. **File the two flaky tests** in KNOWN_ISSUES (recommended), or leave them unfiled.
5. **From slice 1, still open:** the depth 32 against 64 mismatch, the PROJECT_SCHEMA §15 correction, a PROPOSED decision for not adding a Bone entity, and a separate task for the evaluator's Bézier solver.

## Change history

| Date | Change |
|---|---|
| 2026-12-20 | Drafted at the close of slice 3 (DEV-187 to DEV-189); checks re-run at `84eb528` |
