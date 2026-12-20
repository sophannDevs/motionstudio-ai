# UI proposal · the value graph, one property (DEV-188, ANIM-11)

Written for the project owner, who approves this proposal before any code. It adds a view the approved design does not contain. It changes nothing under `design/`, and no application code, test or schema has been changed.

- **Status:** APPROVED by the owner, 2026-12-20 ("approved, with the recommended answers" to questions 1 to 10; question 10 is answered for the e2e run when it is ready). Reviewed by `ui-ux-reviewer` on 2026-12-20 (changes applied, §11) · **Date:** 2026-12-20 · **Task:** [DEV-188](DEV-188.md) · **Plan:** [P12_SLICE3_PLAN.md](P12_SLICE3_PLAN.md) · **Requirement:** REQ-07, proposed feature ANIM-11 (Should, Phase 12).
- **Source of truth:** there is none for this view. `design/docs/INTERACTION_SPEC.md` §2 (timeline) and §3.5 (the segment graph, built in DEV-183) describe no graph of a value over time, and `design/screenshots/` has no picture of one. So the comparison below is against the **timeline as built** (`Timeline.tsx`) and the design tokens, not against a screenshot.
- **Built already (DEV-187):** the model and the command this view uses: `valueGraphModel.ts` (sampling through the evaluator, zoom, pan, fit) and `setKeyValues` with `keyValuesProblem`. This proposal adds no new data rule.

## 1. What exists, and what is added

| Today (production) | Added by DEV-188 |
|---|---|
| The timeline shows one diamond per time on a layer, all properties together (`Timeline.tsx`); keys move in time only | A **Curves** view of one property of one layer: the curve over time, a point per key, drag a point in time **and** in value |
| The Inspector shows a key's value in a field at the playhead and the segment graph of its ease (DEV-183) | A value axis with units, zoom and pan on both axes, Fit |
| Nudge the keys at a time in time: Alt+Left and Alt+Right (`nudgeKeys`; moves every selected key) | In the graph, Alt+Left and Alt+Right move **the one selected key**; Up and Down nudge its value |

## 2. Placement

The timeline section is 260 px high: a 36 px toolbar and the scrolling area below it (`Timeline.tsx`). The proposal adds a **Dope sheet | Curves** toggle to the timeline toolbar and, in Curves, replaces the scrolling area (the tracks) with the graph. No new window or panel, and the timeline keeps its height and its tools.

```text
Timeline tools:  [split][delete][key]  Snap | [in][out][clear] range…      [ Dope sheet | Curves ]  [zoom −][+][Fit graph]
┌──────────────────────┬───────────────────────────────────────────────────────────────────────────┐
│ Properties           │   0:00      0:01      0:02      0:03      0:04                              │ 18 px labels
│ ◉ X            3 keys│ 400 ┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄                       │
│ ○ Opacity      2 keys│                          ╭───◆                                           │ value labels
│                      │ 200 ┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄╭─────╯┄┄┄┄┄┄┄┄┄                                       │ on the left of
│ Selected key         │            ◆──────╯                                                      │ the plot
│ 0:01.0  [  120 ] px  │   0 ┄┄◆┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄                       │
│                      │         │ playhead (red, as in the dope sheet)                           │
└──────────────────────┴───────────────────────────────────────────────────────────────────────────┘
   200 px (HEADER_W)                plot: the rest of the width, about 200 px high (the 224 px area less 18 px of labels)
```

- **Left column (200 px, the same width as the dope sheet's track headers):** the layer's keyed properties as a list (one is active, `aria-pressed`), each with its key count, and under it the **selected key** with two exact fields: **Time** (a timecode, as the transport's field) and **Value** (with the property's unit). The fields are the non-drag way to set both (WCAG 2.5.7). Each edits the selected key directly, wherever the playhead is (the Inspector's fields write at the playhead; these do not). Time goes through `moveKeys` with `keyMoveProblem`, value through `setKeyValues`. Names longer than the column are truncated with the full name as a tooltip; Khmer and Korean text in the column is **not verified**.
- **Which layer:** the one selected layer. With no layer, or several, the plot area says "Select one layer to see its curves." With one layer and no keys: "No keyframes on “Name”. Add one with the keyframe button (K)." A layer's properties come from `propsFor`: eight for a layer (x, y, scaleX and scaleY, shown as Width and Height as in the Inspector, rotation, opacity, anchorX and anchorY) and four for the camera (x, y, zoom, rotation; its roll is limited to ±15°). Only properties with keys are listed. **Rig-part and swap tracks are not listed** (they have their own write path); a layer whose keys are all on parts shows "This layer's keys are on its parts. Use the dope sheet." A hidden layer behaves like a visible one.
- **Tools that stay:** split, delete, add keyframe, snap, in and out, and the range label keep working on the selection. **The timeline's zoom slider and Fit apply to the dope sheet**, so in Curves they are replaced by graph zoom in, zoom out, **Fit** (all keys of the property) and **Fit selected** (the selected key).
- **The global `+` and `−` keys** zoom the timeline (they are bound in the editor scope). In Curves they zoom the **graph** instead (both axes, about the plot's centre), because the dope sheet is hidden; in the dope sheet they are unchanged. This is a change to an existing shortcut's target and is listed in §6.
- **Toggle shortcut: none [A].** The toggle is a pair of buttons in the toolbar. After pressing it, focus stays on the toggle.
- **Focus order in Curves:** the toolbar, then the property list, the Time and Value fields, then the key points in time order. The plot itself is one more stop, placed before the points; it pans with the arrow keys and takes `+` and `−`.
- **Size:** the area is 224 px high at the timeline's fixed 260 px, and the plot takes the rest of the width; there is no narrower state to design (the editor's minimum window decides). A plot under 160 px wide shows the message "Make the window wider to see the graph." [A]

## 3. Drawing

- **Plot:** `bg-app` fill, grid lines in `--ms-line-subtle` at "nice" steps (1, 2 or 5 times a power of ten) about every 40 px, labels in `text-fg-3`, tabular numbers. The plot is inset 10 px, as the ease graph.
- **Curve:** 2 px, `--color-accent-text`, drawn from `sampleCurve` (every point is the evaluator's `propAt`, so it is exactly what playback shows, including the clamp and Hold steps). `vector-effect: non-scaling-stroke`.
- **Key points:** the same diamond and colours as the dope sheet's keys (warning tones), 9 px drawn (the build's size, as the dope sheet's keys) with a **24 px hit area** (WCAG 2.5.8). **Selected** is shown by more than colour: a thicker `fg` outline **and** a 17 px ring around the diamond. A point on or past the plot's edge stays visible and usable (the plot does not clip its points). A key outside the view is not drawn; focusing it with Tab pans the view to reveal it. Where two points are closer than 24 px the selected one is on top, then the later one; zooming in separates them, and Tab order is by time.
- **Limits [A]:** a property with limits (opacity 0 to 100 %, scale 1 to 1000 %, anchor 0 to 100 %, zoom 10 to 1000 %, the camera's roll ±15°) shows a dashed line at each limit that is inside the view, with a text label ("max 100 %"), so the line is not colour only. A custom curve that overshoots a limit is drawn **clamped**, which is what plays.
- **Hold:** the evaluator draws a step; the point's label says "hold" so it is known without seeing the step. Dragging a point on a Hold segment moves it as any other; its ease does not change.
- **Playhead:** a 1 px line in the dope sheet's playhead colour (`bg-error`).
- **Units on the axis and in the value text:** as the Inspector's fields (`Inspector.tsx:33-72`): px for x and y, ° for rotation, **% for scale, opacity, anchor and camera zoom** (value × 100). Stored values are unchanged.
- **Forced colours:** strokes, fills, limit lines, the playhead and the point rings use system colours (`CanvasText`, `GrayText`, `Highlight`), as the ease graph. The playhead line is also labelled with its timecode at the top, so it does not rely on its red.
- **Light theme:** token-based fills, no separate rule.
- **Difference from the dope sheet:** the graph's horizontal axis has **its own range**, not the timeline's zoom and scroll, so zooming the graph does not move the dope sheet and the reverse.

## 4. Behaviour

- **Select:** pressing a key point selects **that key only** (replacing the selection), moves the playhead to its time (as the dope sheet), and shows it in "Selected key". The selection is the store's (`editorStore.keys`). The dope sheet draws one diamond per time with all its properties, and lights it fully only when all of them are selected, so a single key shows as a **not fully selected** diamond there (the existing rule, `Timeline.tsx` `sel = refs.every(...)`). **Shift-click and marquee are DEV-189.** If the store holds anything other than exactly one key of the shown property (several keys, or a key of another property or layer), "Selected key" says "No single key selected" with the count, and both fields are disabled.
- **What moves:** in the graph, a drag and Alt+arrows move **the one selected key**, not every key at that time. The dope sheet is unchanged: it still moves all selected keys at a time together (`INTERACTION_SPEC` §3.4).
- **Drag:** a drag of more than 3 px moves the point in **time and value together**. **Shift locks to the larger axis [A].** Time snaps to whole frames; the value is rounded to two decimals of the shown unit (0.01 px, 0.01 %) and clamped to the property's limits. The drag is **one undo step** named "Move key", written with the store's gesture (`begin`, `preview`, `commit`) from `moveKeys` and `setKeyValues`.
- **Refusals, reported not silent:** no key before 0 and no two keys at one time (`keyMoveProblem`), a locked layer, and an unusable value. The point stays at the last good place; the last refusal is shown in a toast on release, as the dope sheet does (TIME-02 AC3). A press on a locked layer's point shows the lock toast (`refuseLocked`) and changes nothing; so does an arrow key on it.
- **Escape** during a drag cancels it and writes nothing, and that Escape does not also clear the selection (the DEV-183 pattern). **Escape with no drag in progress is not ours:** it falls through to the editor's deselect, as everywhere.
- **A drag ends without a record** when the pointer is lost or cancelled, the graph goes away, a different layer or property is chosen, the view is toggled back to the dope sheet, or undo or redo runs (the DEV-183 pattern: the store's gesture is cancelled, never left open). **A seek or playback during a drag does not end it:** the playhead moves, the drag goes on.
- **Empty plot:** press and drag moves the playhead (scrub), as the dope sheet's track area.
- **The graph replaces the timeline's scrolling area** (it does not live inside the `overflow-auto` scroller), so there is no native scroll to fight. The plot takes the wheel with a non-passive listener that calls `preventDefault`.
- **Pan:** the wheel pans, **vertical delta moves the value axis and horizontal delta the time axis; with Shift the vertical delta moves the time axis** (the browser's usual swap, so a mouse without a horizontal wheel can pan time). Dragging with the middle button also pans. **A non-wheel, non-pointer path:** when the plot area has focus, the arrow keys pan by a tenth of the visible span (Shift: half), and `+` and `−` zoom. (Space is not used: it toggles playback.)
- **Zoom:** Ctrl or ⌘ with the wheel (a trackpad pinch arrives as this) zooms both axes about the pointer; **Ctrl or ⌘ with Shift** zooms time only, **with Alt** value only. Buttons zoom both axes about the plot's centre. Limits from the model (`ZOOM_LIMITS`: 0.1 s to an hour, a value span of 0.001 to the schema bound). The plot area is a focusable `group` (one Tab stop) so the keyboard pan and zoom have somewhere to live.
- **Fit:** frames all the keys of the property with a 10 % margin, including an overshoot between keys. It runs when the layer or the property changes, and on the Fit buttons. **It does not run on every edit**, so a drag does not make the view jump. Fit is not animated.
- **Value and Time fields:** typing and pressing Enter sets the selected key through `setKeyValues` (one undo step "Change key value") or `moveKeys` (one step "Move key"); an invalid, out-of-range or refused entry (another key at that time, before 0, locked) shows an inline message and keeps the old value (limits clamp, as every other field). The Time field takes a timecode in the project's format, parsed as the transport's field does.

## 5. Keyboard and screen readers

- **Each key point is a `<button>`**, not a slider. The reason: a point has two coordinates (a slider has one), Left and Right do not move it (they step the playhead), and the editor keeps Space for a focused button (`EditorScreen.tsx` `onButton`), so Space selects the point instead of toggling playback. It is `aria-pressed` when selected, `aria-roledescription="curve key"`, with the **name** "X key at 0:01:10, 120 px" (plus ", hold" for a Hold key and ", locked" for a locked layer). The name changes when the key moves, which is the point's value text. `aria-disabled` is **not** used: a locked layer's point stays operable so that pressing it can say why.
- **Keys on a focused point:** **Up and Down** change the value by one step (1 unit of the field: 1 px, 1°, 1 %; **Shift** ten steps); **Alt+Left and Alt+Right** move the key in time by a frame (**Shift** one second), through `moveKeys` for that one key; **Enter or Space** selects it and moves the playhead. The handler calls `preventDefault` **and `stopPropagation`** for Up and Down, because Up and Down move a selected canvas object in the same editor scope, and a test proves the layer does not move. Steps within **1.5 s** merge into one undo entry (`MERGE_WINDOW_MS`, INTERACTION_SPEC §4), with a merge key of the key's ID.
- **Announcements:** the new key position is announced **once when a drag ends** ("Key moved to 0:01:10, 120 px") through the editor's polite live region; arrow steps are not announced separately (the button's name changes, and a screen reader reads that); a field edit is announced the same way; refusals are toasts, which are announced.
- **The plot is a `group`** named "Value graph, X of “Layer”"; the drawing is `aria-hidden`. The property list is a group of toggle buttons (`aria-pressed`); the active one is also marked with a filled dot, so it is not colour only.
- **Zoom, Fit, pan** have buttons with names and tooltips and a keyboard path on the focused plot, so no wheel or drag gesture is the only way (WCAG 2.5.7). **Time and value of a key** have fields (§2).
- **Target sizes:** points 24 px; the toolbar buttons follow the existing 28 px pattern. Where points overlap, zoom separates them (§3).
- **Contrast** of the curve, the points, the limit lines and the grid against `--ms-bg-app` is **not yet measured**; it is checked and recorded in the evidence file. A real forced-colours window is not tested. Reduced motion needs no rule: nothing animates, and Fit jumps.

## 6. Differences from the approved design (for approval)

1. **A new view.** The design has no value graph (§1). It is a post-MVP addition. Nothing under `design/prototype/` changes. A design decision **DD-30** is proposed (§9).
2. **A toggle in the timeline toolbar.** The design's timeline is the dope sheet only. The toggle adds two buttons to the toolbar; the dope sheet is the default and is unchanged.
3. **Its own horizontal range.** The graph does not follow the timeline's zoom and scroll (§3). The alternative, one shared range, is described under Needs approval 3.
4. **Units shown as the Inspector shows them** (%, °, px), not as stored.
5. **A key's value editable by drag and by field.** Until now a key's value changed only by editing the property at the playhead (a field or the canvas).
6. **`+` and `−` zoom the graph while Curves is showing** (they zoom the timeline otherwise). The keys are the same; their target follows the visible view.
7. **One key moves, not every key at its time,** in the graph. The dope sheet keeps moving the group.

## 7. Verification plan

- **Unit** (the model is done in DEV-187): the toolbar toggle state, the unit conversion for each property, the "nice" grid steps, the value text, the step sizes.
- **DOM:** the toggle shows the graph and the dope sheet again; the empty states (no layer, several layers, no keys); the property list; a pointer drag is one history entry "Move key" and writes both time and value; Escape restores; Shift locks the axis; a drag that would cross another key or go before 0 is refused with the message and leaves the document; a locked layer refuses; arrows change the value and merge; Alt+arrows move the key in time; Enter selects and seeks; the value field sets the key and rejects bad input; every point has a name and a value text; zoom and pan change the view and not the document; Fit frames the keys; the view does not jump after an edit; the selected key is the same one the dope sheet shows.
- **More DOM lines (from the review):** Space on a point selects and does not toggle playback; Up and Down on a point do not move the selected canvas layer; Escape with no drag falls through to deselect, and during a drag cancels only the drag; `+` and `−` zoom the graph in Curves and the timeline in the dope sheet; a playhead change during a drag does not end it, and undo, a property change and the toggle do; a Hold key's name says hold; a locked layer's point is named locked and refuses with the toast; a selection of several keys, or of a key of another property, disables the fields; a key's Time field refuses another key's tick; two points under 24 px apart keep their Tab order; a focused off-view point pans into view. jsdom has no layout, so pointer drags, wheel zoom about the pointer and "the view does not jump" are tested with the plot's geometry supplied by the test; the real behaviour is for a hand check or an e2e run.
- **Redraw time: measured, not gated.** DEV-188 records the time to compute and render a property with 100 keys, in the DOM test environment and (if you approve a run) in the app on the Mac, and reports the numbers. **No pass or fail threshold** is set from a number that cannot be reproduced on another machine; the owner decides a budget after seeing them. This rewords ANIM-11 criterion 10 (§10).
- **Reviews:** `ui-ux-reviewer` on this proposal (done) and on the result, which compares the result with this proposal, the dope sheet as built and the tokens, because no screenshot exists; `qa-engineer` on the result. Not run unless you approve: the e2e suite and the packaged smoke test; a pointer drag in the real app is therefore checked by DOM tests only.
- **No screenshot comparison exists** for this view.

## 8. Not in this proposal

Several properties at once, Bézier handles in value space, Shift-click and marquee selection, moving several keys together (all DEV-189); rig-part and swap tracks; a motion path (P12-05); snapping values to a grid; a shortcut for the toggle; saving the graph's view with the project; a loading state (the editor has none for the timeline).

## 9. The design decision (added to `design/docs/DESIGN_DECISIONS.md` when you approve)

> **DD-30 · A value graph, post-MVP (Phase 12).** The timeline area has a **Dope sheet | Curves** toggle. Curves shows one keyed property of the selected layer as a curve over time, with a point per key that can be dragged in time and value, its own zoom and pan, and the property's units as the Inspector shows them. While Curves shows, `+` and `−` zoom the graph. The approved timeline and the prototype are unchanged; the dope sheet stays the default. The view is not in the prototype and has no screenshot; it is reviewed against the dope sheet as built and the design tokens. | The timeline (SCR-08) | ANIM-11

## 10. Criterion 10 of ANIM-11, reworded

The plan's criterion 10 reads "a property of at most 100 keys redraws within a budget stated from the DEV-187 measurement". The review found that a threshold measured in a test environment is weak evidence. Proposed wording, for your approval: "**The time to compute and render a property of 100 keys is measured and recorded; the owner sets any budget from it.**" The row in FEATURES.md §11 is changed only if you approve.

## 11. Review applied (2026-12-20)

`ui-ux-reviewer`: the review read parts of the timeline, the editor screen and the shortcut table; it did not read DESIGN_DECISIONS, the DEV-183 proposal or the tokens, opened no screenshot and measured no contrast. Its findings, and what changed:
- **High, Space:** a `role="slider"` point would let Space toggle playback. Points are now buttons (§5), and Space-drag pan was dropped.
- **High, Escape:** the case with no drag now falls through to deselect (§4).
- **High, `+` and `−`:** they zoom the graph while Curves shows (§2, §6).
- **High, wheel:** the graph replaces the scroller, a non-passive listener takes the wheel, Shift swaps the axis, and the plot has keyboard pan and zoom (§4).
- **Medium:** Up and Down use `stopPropagation` and a test; the merge window is 1.5 s (`MERGE_WINDOW_MS`, checked in `projectStore.ts`); Alt+arrows and a drag move one key, not the time group; the dope sheet shows a lone key as a not fully selected diamond; scale shows as Width and Height.
- **Missing states added:** the camera's roll limit, Hold, a point at the edge, close keys, a multi-key selection, changes during a drag, the locked reason, a layer with only part keys, long names, focus order, size, reduced motion, and a field edit away from the playhead.
- **Accessibility added:** a Time field (WCAG 2.5.7), non-colour cues for selection, the limits, the playhead and the active property, forced-colours coverage of every drawn part, and announcements for field edits.
- **Verification:** the 16 ms gate was dropped for a recorded measurement; more DOM lines; the review's reference is stated.
- **Not changed:** the separate horizontal range (the reviewer called it an owner decision; it is Needs approval 3, with its cost), and the no-shortcut toggle.
- **Not verified by me or the reviewer:** contrast, forced colours in a real window, Khmer and Korean in the left column, and the real behaviour of wheel and drag.

## Needs approval

Recommended answers are first.

1. **Approve this proposal so DEV-188 can write code, add DD-30, and reword ANIM-11 criterion 10 as in §10?** Yes, with the changes you name.
2. **Placement:** the Dope sheet | Curves toggle replacing the track area, with the property list and the selected key's Time and Value fields in the left column (recommended); or a floating panel.
3. **Horizontal range:** the graph has its own range, with Fit (recommended); or it follows the timeline's zoom and scroll. **Cost of the first:** two time axes in one area, so the playhead and key times can look different from the dope sheet's until you press Fit; the second ties the graph's width and zoom to the timeline's.
4. **Drag:** the one selected key, free in time and value, Shift locks to the larger axis, time to frames, value to two decimals of the shown unit (recommended; the build keeps 0.01 % of a percentage, where three decimals of the stored ratio kept only 0.1 %).
5. **Pan and zoom:** wheel pans (Shift swaps the axis), Ctrl or ⌘ + wheel zooms both axes (with Shift time only, with Alt value only), middle-drag pans, the focused plot pans with the arrows and zooms with `+` and `−` (recommended).
6. **Keyboard on a point:** Up and Down change the value, Alt+Left and Alt+Right move the key in time, Space and Enter select; `+` and `−` zoom the graph while Curves shows; no shortcut for the toggle (recommended).
7. **Units:** % for scale, opacity, anchor and camera zoom, ° for rotation, px for x and y, as the Inspector (recommended); or stored values.
8. **Limit lines:** dashed and labelled in text (recommended), or none.
9. **Redraw time:** measured and recorded with no threshold, and criterion 10 reworded (recommended); or a number you give.
10. **App-window run:** may the `qa-engineer` run the e2e suite for DEV-188 when it is ready? A pointer drag, wheel zoom and focus are otherwise checked only by DOM tests with supplied geometry.

## Change history

| Date | Change |
|---|---|
| 2026-12-20 | Drafted for DEV-188 (first step of the task) |
| 2026-12-20 | Reviewed by ui-ux-reviewer; changes applied (§11); §10 added; Time field, button points, `+` and `−`, wheel and Escape rules, more states |
| 2026-12-20 | Approved by the owner with the recommended answers; DD-30 added; ANIM-11 criterion 10 reworded in FEATURES §11; code may start |
| 2026-12-20 | Wording brought to the build after the result reviews: the plot is a tab stop, points are 9 px, the value rounds to two decimals of the shown unit, "Fit key" is "Fit selected" |
