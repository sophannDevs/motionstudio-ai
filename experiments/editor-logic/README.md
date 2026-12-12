# editor-logic (TE-01 parts 2 and 3: scenarios, history, clip commands, time base)

Experimental code. Not production code; to be rewritten, not merged (POC_PLAN §8).

**Hypothesis:** the editor's logic can be written as typed modules over integer ticks that meet the prototype's behaviour where the design keeps it, and the documented rules where it changes it. Those rules are ARC-05 for history and TIMELINE_ENGINE §2 and §6 for split and range.

**Run:** `cd experiments && pnpm exec vitest run editor-logic`. Thresholds and the treatment of all 19 scenarios: `THRESHOLDS.md`, written before the run and not changed. Raw numbers: `results/te-01-part2-2026-12-12.json`.

**Files:**
- `src/history.ts`: named commands on Immer patches; opt-in 1.5 s merge; depth 100; edits that change nothing are ignored.
- `src/timeline.ts`: in/out range, split and add-keyframes, in ticks. It uses `animation-engine/src/time.ts` and `evaluate.ts`.
- `test/editor-logic.test.ts`.

The prototype's code was read but not copied (DEC-007). Expected values come from PROTOTYPE_VERIFICATION_REPORT §7.

## Result on 2026-12-12 (macOS arm64, Apple M3 Pro, Node 24.13.1): 13 of 13 tests pass, `tsc` clean

| Check | Result | Expected | Met |
|---|---|---|---|
| MAIN-02 range | `{12 s, 36 s}`; undo `{12 s, 60 s}`; redo then clear: none | report line 121 | yes |
| MAIN-04 keyframes | 24 s = 11, 27 s = 22, 25.5 s = 16.5, before = 11 | line 125 | yes |
| MAIN-04b hold | 25.5 s = 11 | line 126 | yes |
| MAIN-05 split | clips 4 → 5 → undo 4; the left part keeps its ID; the document after undo equals the one before | line 127; TIMELINE_ENGINE:41 | yes |
| MAIN-06, K part | keys 2 → 8: one per unkeyed property, at its evaluated value. A second K at the same time and K on an audio layer change nothing | line 128 (2 → 7) | yes, see the note |
| MAIN-07 depth | 120 edits → history 100, redo 0; undoing everything stops at edit 20 | line 130 | yes |
| History rules | a no-op records nothing; merge within 1.5 s, none at 1.6 s, none without the flag; a new edit clears redo | ARC-05 | yes |
| Refusals | split at an edge, outside the clip, or on a locked layer is refused and records nothing; out ≤ in is refused; 12.01 s snaps to 12 s; 90 s clamps to 60 s | TIMELINE_ENGINE §2, §6 | yes |
| Ticks exact | 8 of 8 frame rates and 3 of 3 sample rates are whole numbers of ticks | POC_PLAN §4.1 | yes |

**Notes on the reformulated scenarios:**
- **MAIN-06:** the prototype has 5 animatable properties with one `sc` scale, so 2 → 7. This engine has 6, with `scaleX` and `scaleY`, so the same rule gives 2 → 8.
- **Split margin:** the prototype refuses a split within 0.01 s of an edge (`fr()` seconds). The documented rule is "within one frame", which is what is tested here, in ticks after snapping to the frame.
- **Key matching:** the prototype matches keys within half a frame of float seconds. Here, keys match by exact tick.
- **Merge:** the merge window slides as in the prototype: each merged edit restarts the 1.5 s.

## Recorded only

**Frames against ticks** (computed by the test):
- **Fractional samples:** 8 of the 24 pairs of frame rate and sample rate (8 rates × 44.1, 48 and 96 kHz) do not give a whole number of audio samples per frame. Examples: 44.1 kHz at 24 fps is 1,837.5 samples, and 48 kHz at 29.97 fps is 1,601.6. A frame-count time base therefore cannot place audio exactly. Ticks place both exactly.
- **Float seconds:** stepping float seconds one frame at a time for 1 h at 29.97 fps (107,892 frames) drifts only 1.9 × 10⁻⁹ s. But mapping each time back with `floor(t × fps)` gives the previous frame for 47,113 of them, because a time held at an exact frame start rounds just below it.
  - This shows the risk of float seconds.
  - It is not a prototype defect: the prototype rounds with `fr()` and runs only at 30 fps.

**Scale benchmark** (warm-up, then 5 repetitions; this machine only, no tier):
- **Evaluation:** evaluating 500 layers (parent chains, 6 properties × 20 keys each) took a median of 0.86 ms per frame. That is 1,800 frames in 1.54 to 1.58 s per repetition.
- **Large timeline** (500 layers and 5,000 clips):
  - a property commit: median 0.005 ms (largest 0.022 ms);
  - a split: median 3.4 ms (largest 8.8 ms);
  - undoing 100 steps: 466 ms (about 4.7 ms each).
- **Where the cost is:** split and undo copy the 5,000-element clip array. A production design keyed by ID, as in TE-02, should avoid this. That was not measured here.

**Effort** (line counts from `wc -l`; time spent was not measured):
- This part: 51 lines of history, 81 of timeline commands, and 193 of tests.
- It reuses part 1's 192 lines (time base 18, easing 42, evaluator 132).

## Part 3 result on 2026-12-12: clip commands, activity rule, toast-bound undo (9 more tests; 22 of 22 pass)

Files: `src/clips.ts` (71 lines) and `test/clips.test.ts` (139 lines). `src/history.ts` gained entry IDs and `undoIf` (now 62 lines). Raw numbers: `results/te-01-part3-2026-12-12.json`.

| Check | Result | Met |
|---|---|---|
| Activity rule 2 against the prototype | the prototype's 27 seeded clips on 7 layers (values from `design/prototype/project/Main.dc.html:742-754`): 12,607 layer-frames from 0 to 60 s, 0 mismatches with `s ≤ t < s + d` | yes |
| Rules 1 and 3 | a hidden group or opacity 0 hides the layer; the camera is drawn without a clip; a gap between clips is not drawn | yes |
| Move | changes `start`; refused on overlap and on a locked layer; keys keep their absolute times | yes |
| Many clips | a two-clip move is one undo step; when one clip would overlap, neither moves; clips moving together may pass through each other's old spans | yes |
| Trim | refused on overlap and under one frame. Audio: moving the start from 2 s to 1.5 s takes `trimIn` from 1 s to 0.5 s; refused when `trimIn` would go below 0 or past the 5 s source's end | yes |
| Delete | the layer's keys stay; refused on a locked layer | yes |
| Paste | new IDs, same row, offsets kept; refused when it would land on a clip | yes |
| Nudge merge | three nudges of the same clip within 1.5 s are one step; a nudge of another clip is a new step | yes |
| Toast-bound undo | after Split and then Move, the Split toast's Undo changes nothing; the Move toast's Undo reverts the move; then the Split toast's Undo works, because Split is the latest again | yes |

**Differences from the prototype's `active()` (`design/prototype/project/Main.dc.html:833`), recorded for the owner's decision on ANIMATION_ENGINE §12:**
- **Same:** rule 2, a clip span of `s ≤ t < s + d`, matches exactly.
- **Different:**
  - The engine adds group visibility (rule 1) and opacity above 0 (rule 3).
  - The prototype also requires the clip's *track* to be visible; here a layer has one row (REQ-03).
  - The prototype's camera has clips; here the camera has none and is always active.

## Not covered (so TE-01 stays IN_PROGRESS, at most PARTIAL_PASS)

- **13 of the 19 scenarios are not ported:** UI rows, task-queue rows, and gap rows that a requirement changes (see `THRESHOLDS.md`). **Owner decision (2026-12-12, DEV-035):** POC_PLAN §4.1's "all 19 scenarios pass" is rescoped to the 6 ported scenarios. The other 13 are checked by the acceptance tests of the requirements that change them (REQ-01, REQ-03, REQ-06) or are UI rows, as `THRESHOLDS.md` lists. The clip-span activity rule (ANIMATION_ENGINE §12) is confirmed.
- **Selection restore** on undo (ARC-05).
- **Cut-out parts** (pivots, parenting of parts, part swaps): BLOCKED until the owner settles the part-animation schema (DEV-006).
- **Snapping, ripple and overwrite edits, copy across rows, and audio-track rows** (TIMELINE_ENGINE §3 and §4).
- **The owner's decision on the activity rule** (ANIMATION_ENGINE §12). This experiment only shows that rule 2 matches the prototype.
- **The minimum tier:** benchmark numbers are from this machine only.

## Change history

| Date | Change |
|---|---|
| 2026-12-12 | First run recorded: 13 of 13 pass; 6 of 19 scenarios ported, 13 classified out of scope |
| 2026-12-12 | Part 3: clip commands, activity rule against the prototype, toast-bound undo; 22 of 22 pass |
| 2026-12-12 | TE-01 scenario rescope and activity rule decided by the owner (DEV-035) |
