# Plan · end-to-end tests for the value graph (DEV-191)

Written for the project owner, who approves the plan before any test is written. Plan only: no application code, test, config, schema or design file was changed.

- **Status:** APPROVED by the owner, 2026-12-20 ("approved, with the recommended answers": answers 1 to 7 as recommended; each app-window run is approved separately) · **Date:** 2026-12-20 · **Task:** [DEV-191](DEV-191.md) (new) · **Follows:** [P12_E2E_PLAN.md](P12_E2E_PLAN.md) (DEV-190), which left the value graph out ("it gets its own e2e once built").
- **Brief:** "plan an e2e test for the value graph" (owner, 2026-12-20), after DEV-187 to DEV-189 were completed and pushed. A search of `app/e2e/` finds **no e2e test that touches the Curves view**.
- **Not in scope:** a change to the app, a new dependency, FFmpeg or export, the segment graph in the Inspector (DEV-190 has it).

## 1. What e2e can add to the 93 dom tests

The dom tests run in jsdom: no layout (the plot is a fixed 600 × 200 box), no real pointer events or capture, no real wheel, no real z-order for hit testing, no real canvas. The DEV-188 and DEV-189 records and reviews name these as **not verified**. Only the built app can show:

| Not shown by jsdom | What an e2e test can check |
|---|---|
| The plot is measured by a `ResizeObserver`; jsdom keeps the default size | The plot fills its area at the real window size, points sit inside it, nothing is clipped; the left column and toolbar do not overflow |
| A real mouse drag, pointer capture, a held Shift or Escape during a drag | A drag of a key point changes the saved key; Shift locks the axis; Escape cancels; the saved file and undo agree |
| The wheel needs a non-passive listener to stop the page scrolling | A real wheel and Ctrl+wheel move and zoom the graph and the surrounding panels do not scroll |
| Hit testing by real z-order (QA's high finding: a handle lying on its key) | A real press on a selected key whose segment is linear drags the **key**; Alt+press drags the **handle** |
| The marquee with a held Shift on a real pointer | A Shift+drag rectangle selects the keys inside it |
| The drawing equals playback (POC-12-02) in the real app | The layer drawn on the real canvas at a time is where the curve says it is |
| Focus and shortcuts in the real page | Arrow, Alt+arrow, Shift+Space, `+` and `−` reach the graph and do not play or step the playhead |
| The saved file | Every result is saved with Mod+S and read back with the project parser: ordinary keys only |
| Whether it looks right | Screenshots of the Curves view, the handles, the marquee and the dimmed curves saved outside the repository, for you to look at (not assertions) |

## 2. Design of the tests

- **One new file,** `app/e2e/valueGraph.e2e.test.ts`, in the style of `phase12.e2e.test.ts`: tests run in order and share one project in one launched app. The small helpers it needs (`readProject`, `saved`, `undo`, `shot`, `keyButton`) are **copied**, not imported, so the finished DEV-190 file is not changed (Needs approval 6).
- **Setup:** create a project in the UI, import two images, save, close, write the layers into `project.json` as `phase12.e2e.test.ts` does, relaunch. Layers: `blue` (x keys at 0, 1 s and 2 s; opacity keys at 0 and 1 s; a hold key for the step case), `green` (still), `lock` (keys, `locked: true`). No FFmpeg, no export, so the file runs on any machine.
- **Each test** acts through the UI only. Mouse points come from the elements' real bounding boxes. Results are saved with Mod+S, waited on with `data-save-state="saved"`, read with `parseProjectText`, and compared with hand-computed values.
- **Time:** about 40 to 60 s added to the e2e suite **[A]**, one launch.
- **Flakiness rules:** wait on state, never on a fixed delay; a drag uses several mouse steps; pixel checks use the existing tolerance and a region far from edges; coordinates come from bounding boxes, not constants.

## 3. Test list (about 14 tests **[A]**)

| # | Feature | Test | Real-world check beyond jsdom |
|---|---|---|---|
| 1 | DD-30 | Select `blue`; the Curves button shows the graph and hides the tracks; Dope sheet brings them back; the choice is a view state (the project stays saved, not dirty) | real toolbar, no write |
| 2 | ANIM-11 | At the real window size the plot is measured: its box is wider than 160 px, every key point lies inside it, the curve path is drawn, the left column is 200 px, nothing overflows | real `ResizeObserver` and layout |
| 3 | ANIM-11 AC2 | A real mouse drag of a key point in time and value: the saved key has a new time (a whole frame) and value; one Mod+Z restores both | real pointer and capture |
| 4 | ANIM-11 AC2 | Holding Shift during a drag moves one axis only; Escape during a drag with the button held writes nothing | real modifier, real Escape |
| 5 | ANIM-11 AC4 | Focus a point: Up ×3 changes the value, Alt+Right moves a frame, Space does not play; the saved file holds the result and one undo per merged run | real focus and keys |
| 6 | ANIM-11 AC4 | The Time and Value fields set a key; a bad value shows its message and writes nothing | real inputs |
| 7 | ANIM-11 AC3 | A real wheel pans, Ctrl+wheel zooms, `+` and `−` zoom, Fit and Fit selected reframe; the page and the panels do not scroll; the project is not dirty | real non-passive wheel |
| 8 | ANIM-11 | Pressing the empty plot moves the playhead and the timecode follows | real scrub |
| 9 | ANIM-11 AC10 | The canvas at a time shows the layer where the curve says (pixel at the layer's centre at 0.5 s and 1.5 s) | drawing equals playback |
| 10 | DD-31 AC5 | With opacity keyed, a dimmed curve and its name show; its Show box hides it; the labels do not overlap at the real size | real layout |
| 11 | DD-31 AC6 | Select the first key: two handles show; a real drag of handle 2 writes a custom ease inside the limits as one undo step "Change easing" | real drag, saved ease |
| 12 | DD-31 AC6 | A real press on the selected key (linear segment) drags the key, not the handle (the element at the key's centre is the key); Alt+press drags the handle | real z-order and hit testing |
| 13 | DD-31 AC7 | Shift+click two points, Shift+drag a marquee, "Select all keys"; dragging one selected point moves all by the same time and value; one undo "Move keys"; the dope sheet shows them selected | real Shift, marquee, shared selection |
| 14 | ANIM-11 | On `lock`: a press on a key shows the lock message and changes nothing; the marquee still selects; handles refuse | real toast, saved file |

Each of tests 3, 5, 6, 11, 12 and 13 ends with the saved file valid under the strict schema. Screenshots: tests 2, 10, 11 and 13.

## 4. Criteria for DEV-191 (proposed **[A]**; no requirement covers a test task)

1. Each test above exists, runs against the built app, and passes on the owner's Mac; the run is shown in full.
2. A test fails when the behaviour it covers is removed: at least one deliberate break per area (key drag, keyboard, wheel, dimmed curves, handles, handle-under-key, multi-select, lock) makes a test fail, then is reverted. The breaks are made in the built bundle, never in app source, as in DEV-190.
3. The suite is stable: the new file passes three runs in a row **[A]**.
4. No app source, config or dependency changes; the only changes are the new test file, its evidence and the task records.
5. A control that does not work in the real app is reported, not hidden; a fix is made only on the owner's word.

## 5. Not covered and why

- **A screen reader, contrast, forced colours, Khmer and Korean labels:** Playwright cannot show them here.
- **Pixel-level look of the handles and dimmed curves:** screenshots go to a folder for you to look at; they are not assertions.
- **Cmd-key shortcuts through the native macOS menu:** the graph uses none.
- **Another machine or display scaling:** the run is on your Mac only.
- **Every dom case again:** the e2e covers what jsdom cannot (§1); the 93 dom cases stay the main evidence for logic.

## 6. Risks and permissions

- **Each run opens the app window and needs your approval** (CLAUDE.md). No install, download or config change is needed; Playwright and the build are already in place.
- Drag and wheel tests depend on the real window height: the timeline area may leave a short plot. Mitigation: points are placed from the measured plot, and `launch()` already sets the window to the design viewport (1440 × 900, `helpers.ts:92`).
- A defect found stops the task at a finding report; it is not fixed without your word. The known finding from DEV-190 (edit shortcuts do nothing after a ruler press) was fixed in `ffbed30`.
- **Working tree:** no uncommitted change of another session was found when this plan was written; the plan adds its own row and history line to `TASKS.md`.

## Needs approval

Recommended answers are first.

1. **Scope:** the 14 tests in one file (recommended), or tests 1 to 9 only (no dimmed curves, handles, multi-select), or a smoke set of five (1, 2, 3, 11, 13).
2. **Screenshots:** save them to a temporary folder outside the repository for you to look at (recommended), or none.
3. **Criteria 1 to 5** as written, including three stable runs and one deliberate break per area.
4. **Defects:** report any finding and wait for your word before fixing (recommended), or fix small ones in the same task.
5. **Task ID:** DEV-191, a new row in TASKS.md §9 (recommended).
6. **Helpers:** copy the few helpers into the new file and leave `phase12.e2e.test.ts` unchanged (recommended), or move the shared helpers to `e2e/support/` and edit the finished DEV-190 file.
7. **App-window runs:** you approve each run, the first when the tests are written (recommended).

## Change history

| Date | Change |
|---|---|
| 2026-12-20 | Drafted after the owner asked for an e2e test for the value graph; record DEV-191 created AWAITING_APPROVAL |
| 2026-12-20 | Approved by the owner with the recommended answers; DEV-191 started |
