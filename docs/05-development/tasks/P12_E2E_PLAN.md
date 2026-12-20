# Plan · end-to-end tests for the Phase 12 controls (DEV-190)

Written for the project owner, who approves the plan before any test is written. Plan only: no application code, test, config, schema or design file was changed.

- **Status:** APPROVED by the owner, 2026-12-20 ("approve the plan with the recommended answers": answers 1 to 6 as recommended; each app-window run is approved separately) · **Date:** 2026-12-20 · **Task:** [DEV-190](DEV-190.md) (new; DEV-187 to DEV-189 are the slice 3 value-graph tasks planned in [P12_SLICE3_PLAN.md](P12_SLICE3_PLAN.md))
- **Brief:** "plan e2e tests for DEV-182 to DEV-186" (owner, 2026-12-20), after the existing e2e suite passed (21 files, 120 tests, 1 skipped) and a search found **no e2e test that touches any of the new controls**.
- **Not in scope:** the value graph of slice 3 (it gets its own e2e once built), a change to the app, a new dependency, FFmpeg or export.

## 1. What the e2e suite can add to the unit and dom tests

The unit and dom tests run in jsdom with a mocked layout box, no real pointer, no real Web Animations and no real canvas. The e2e suite runs the built Electron app, so it is the only place that can show, for DEV-182 to DEV-186:

| Gap in the current evidence | What an e2e test can check |
|---|---|
| A real pointer drag of the ease graph's handles (DEV-183) | A mouse drag on the SVG in real layout changes the saved ease, and undo reverts it |
| Keyboard shortcuts reaching the page (DEV-182) | Playwright key presses reach the renderer, so Mod+C, Mod+V and Mod+D act on keys. **They bypass the native menu**, so this does not answer whether macOS gives the keys to the page first (hand check, §5) |
| The real saved file | Every result is saved with Mod+S and read back with the project parser: ordinary keys only (all five tasks) |
| The Library preview (DEV-186) | The preview box really animates (`getAnimations()` on the box), with the right transform for Spin and the gain for Shake |
| Real pixels (DEV-186, DEV-185) | A preset moves or scales the layer on the real canvas (as `timeline.e2e.test.ts` samples pixels); a pasted pose draws the target as the source |
| Real width and wrapping (all) | The Inspector's real width, and no horizontal overflow or clipped label in the new blocks |
| Whether the controls look right | Screenshots of each new control saved outside the repository, for you to look at (not assertions) |

## 2. Design of the tests

- **One new file,** `app/e2e/phase12.e2e.test.ts`, in the style of `timeline.e2e.test.ts`: tests run in order and share one project in one launched app; helpers come from `e2e/helpers.ts` and `e2e/support/ui.ts` (no new helper file unless a helper is used twice).
- **Setup:** create a project in the UI, import two images, add a keyed object, save, close, write two five-part characters (`Alex`, and a twin layer of the same character, and `Mia`) into `project.json` as `characters.e2e.test.ts` does (there is no UI to build a rig), relaunch. The character images are the existing test part images; **no FFmpeg is needed** and no export runs, so the file is not skipped on a machine without it.
- **Each test** acts through the UI only, saves with Mod+S, waits for `data-save-state="saved"`, reads `project.json` with `parseProjectText`, and asserts on the keys. Values are hand-computed from the same tables the unit tests use.
- **Time:** the file adds about 40 to 60 s to the 253 s suite **[A]**, one launch.
- **Flakiness rules:** wait on state (`until`, `waitFor`), never on a fixed delay; pixel checks use the existing tolerance of 12 per channel and a region far from edges.

## 3. Test list (about 14 tests **[A]**)

| # | Feature | Test | Real-world check beyond jsdom |
|---|---|---|---|
| 1 | DEV-183 | Select an object with two keys; the ease section shows the graph; drag the first handle with the mouse; `project.json` holds a custom ease changed from before and Mod+Z restores the old one | real pointer drag, pointer capture, layout |
| 2 | DEV-183 | Focus a handle and press arrow keys; the number fields follow | real focus |
| 3 | DEV-184 | The ease select has a "Shapes" group; pick Back out; the saved ease equals the Back out curve; the select names it again after reload | real select, saved file |
| 4 | DEV-184 | Click Bake bounce on a segment of 1 s or more; the saved track has more keys, the first key's ease changed, one Mod+Z removes all; Bake is disabled with its reason on a short segment | real undo, saved file |
| 5 | DEV-184 | Seek into the bounce and sample the canvas: the layer's position at a rebound frame differs from the linear one | real evaluator and canvas |
| 6 | DEV-182 | Select two keys (click, Shift+click), Mod+C, move the playhead, Mod+V; the saved keys include copies at the playhead; Mod+D duplicates a layer's keys | real shortcuts |
| 7 | DEV-182 | Scale in time by 2 in the Inspector; saved key times doubled from the first key; a locked layer refuses with its message | real saved file |
| 8 | DEV-182 | Mod+C and Mod+V inside a text field copy and paste text and do not touch keys | real text-field focus |
| 9 | DEV-185 | Select Alex, seek 1 s, Copy pose; select the twin, seek 2 s, Paste pose; the saved twin has part keys at 2 s; Edit menu shows Paste pose; Mod+Z removes them; selecting Mia and pasting shows the warning toast and changes nothing | real selection, toast, saved file |
| 10 | DEV-185 | After pasting, the canvas draws the twin's arm where Alex's arm was (sampled pixels at the arm centre, as `characters.e2e.test.ts` does) | real render of a pose |
| 11 | DEV-186 | Library > Motion: the filter list is All 9, Entrance 3, Exit 1, Emphasis 4, Custom 1; Emphasis lists Spin, Pulse, Shake, Float | real Library |
| 12 | DEV-186 | Select Spin, Counter-clockwise, Play preview; the preview box has a running animation whose last keyframe is `rotate(-360deg)`; Shake's preview moves four times further than its baked offset | real Web Animations |
| 13 | DEV-186 | Apply Spin from the Library onto the selected layer; the saved rotation keys are 0 and −360; apply Pop in from the Inspector at the playhead; at the first frame the layer is small and at the last it is full size (pixel count of the layer's colour) | real canvas, nine buttons |
| 14 | all | The Inspector, at its real width, has no horizontal overflow, and none of the new buttons or headings is clipped; screenshots of each new control are saved to a temporary folder | real layout (closes "button wrapping at the real width" for English) |

Each of tests 1, 3, 4, 6, 7, 9 and 13 ends with the saved file valid under the strict schema.

## 4. Criteria for DEV-190 (proposed **[A]**; no requirement covers a test task)

1. Each test above exists, runs against the built app, and passes on the owner's Mac; the run is shown in full.
2. A test fails when the behaviour it covers is removed: at least one deliberate break per feature (shapes, bake, key paste, pose paste, preset apply, preview) makes a test fail, then is reverted.
3. The suite is stable: the new file passes three runs in a row **[A]**.
4. No app source, config or dependency changes; the only changes are the new test file, its evidence and the task records.
5. Findings from the run (a control that does not work in the real app) are reported, not hidden; a defect found is fixed only on the owner's word.

## 5. Not covered and why

- **Cmd+C and Cmd+V through the macOS menu.** Playwright sends key events to the page and skips the native menu, so it cannot show whether the page gets the keys first. This needs your hand on the Mac (press Cmd+C on selected keys; press Cmd+V).
- **A screen reader, contrast, Khmer and Korean labels.** Not testable with Playwright here; the Khmer and Korean labels would need translated strings the app does not have yet.
- **The e2e of the value graph** (slice 3) is part of those tasks, not this one.
- **Pixel accuracy of the bounce and elastic** against the textbook curves is a measured number in DEV-184's record, not an e2e matter.

## 6. Risks and permissions

- **Each run opens the app window and needs your approval** (CLAUDE.md; the plan below asks once for the plan and again before the first run). No install, download or config change is needed; Playwright and the build are already in place.
- A pixel test can be flaky under display scaling; the tests sample the centre of coloured areas with a tolerance, as the existing ones do.
- If a control is found not to work in the real app, the task stops at a finding report; it does not fix the app unless you say so.
- **Working tree:** `TASKS.md` and `FEATURES.md` already hold uncommitted slice 3 changes from another session. This plan adds its own row and history line to `TASKS.md` and touches nothing else of theirs.

## Needs approval

Recommended answers are first.

1. **Scope:** all 14 tests in one file (recommended), or only tests 1 to 10 (no Library or layout tests), or a smaller smoke set of five.
2. **Screenshots:** save them to a temporary folder outside the repository for you to look at (recommended), or no screenshots.
3. **Criteria 1 to 5** as written, including three stable runs and one deliberate break per feature.
4. **Defects:** report any finding and wait for your word before fixing (recommended), or fix small ones in the same task.
5. **Task ID:** DEV-190, because DEV-187 to DEV-189 are taken by slice 3 (recommended).
6. **App-window runs:** you approve each run, the first when the tests are written (recommended).

## Change history

| Date | Change |
|---|---|
| 2026-12-20 | Drafted after the owner asked for e2e tests for DEV-182 to DEV-186; record DEV-190 created AWAITING_APPROVAL |
| 2026-12-20 | Approved by the owner with the recommended answers; DEV-190 started |
