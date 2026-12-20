# UI proposal addendum · several properties, Bézier handles and multi-select in the value graph (DEV-189, ANIM-11)

Written for the project owner, who approves this addendum before any code. It extends the Curves view built in DEV-188 ([P12_DEV188_UI_PROPOSAL.md](P12_DEV188_UI_PROPOSAL.md), approved; DD-30). It changes nothing under `design/`, and no application code, test or schema has been changed.

- **Status:** APPROVED by the owner, 2026-12-20 ("approved, with the recommended answers" to questions 1 to 12; question 11 allows the e2e run when ready). Reviewed by `ui-ux-reviewer` (applied, §4b) · **Date:** 2026-12-20 · **Task:** [DEV-189](DEV-189.md) · **Plan:** [P12_SLICE3_PLAN.md](P12_SLICE3_PLAN.md) · **Requirement:** REQ-07, proposed feature ANIM-11 criteria 5 to 7 and 10.
- **Source of truth:** none for these parts. The only approved design near them is the segment graph (`design/docs/INTERACTION_SPEC.md` §3.5, built in DEV-183: [P12_DEV183_UI_PROPOSAL.md](P12_DEV183_UI_PROPOSAL.md)), whose handles live in the unit square of one segment and sit in the Inspector. The comparison below is against that graph, the dope sheet as built and the Curves view as built (DEV-188).
- **Built already:** `valueGraphModel.ts` (sampling through `propAt`, view maths), `setKeyValues` and `keyValuesProblem` (DEV-187); the one-property Curves view, its drag, keyboard, fields and view controls (DEV-188). **Existing commands used, none new in the schema:** `moveKeys` with `keyMoveProblem` (several keys, already checked per track), `setKeyValues` (several keys), `setKeyEase` (a custom ease, clamped by the schema to x 0 to 1 and y −0.5 to 1.5).

## 1. What changes in the screen

```text
┌ left column, 200 px ───────┐ ┌ plot ───────────────────────────────────────────┐
│ PROPERTIES                 │ │                                  ○ opacity (dim)│
│ [✓] ● X           3 keys   │ │      ◆───────◇ ·····handle 2                    │
│ [✓] ○ Opacity     2 keys   │ │     ╱ handle 1 ·                                │
│ [ ] ○ Rotation    2 keys   │ │ ◆━━╯                       ◆   (active: bold)   │
│ [Select all keys]          │ │ ┌─ marquee (Shift+drag) ─┐                      │
│ SELECTED KEY               │ │ └────────────────────────┘                      │
│ Time  [00:00:01:00]        │ └──────────────────────────────────────────────────┘
│ Value [30]            px   │
│ Curve cubic-bezier(…)      │
└────────────────────────────┘
```

- **Properties list:** each row gets a small checkbox, **Show**, in front of the existing property button. The button still chooses the **active** property (the one on the real axis, with the points). The checkbox shows or hides that property's dimmed curve. The active property is always shown (its checkbox is checked and disabled with a title saying why).
- **Other properties** are drawn as **dimmed curves** (the property colour at 40 % opacity, 1 px) in the same plot, each **auto-fitted to the plot's height on its own range** (its lowest and highest key value, over all its keys, with the same padding as Fit). Its end carries a short label with the property name ("Opacity"), so the dimmed curves are told apart by text and not by colour. The vertical gridlines and value labels belong to the **active** property only; the dimmed curves have no value labels.
- **Dimmed curves are context, not controls:** no points, not focusable, no pointer events (`pointer-events: none`), hidden from assistive technology (`aria-hidden`; the property list is the text alternative). They follow the time zoom and pan, and **do not follow the vertical zoom and pan** (they stay fitted to the height, which is what auto-fitted means).
- **Selected key block:** a read-only line "Curve cubic-bezier(0.42, 0, 0.58, 1)" or "Curve hold" or "Curve linear" (the stored ease of the selected key). It is text, not a live region.
- **Handles:** see §3. **Selection:** see §4.

## 2. Several properties: rules

- **Which tracks:** layer and camera properties only (`propsFor`); rig-part and swap tracks stay out (they are on the dope sheet), as in DEV-188.
- **Default:** every keyed property is shown dimmed. A layer with eight keyed properties shows eight curves; the checkboxes reduce them. The choice is a view state (like the timeline view): not saved with the project, kept while the project is open, reset by `reset`.
- **Units and limits:** the active property's grid, labels and limit lines are unchanged from DEV-188. A dimmed property's limits are not drawn.
- **A dimmed curve is sampled with the same `propAt` function** as the active one, so it cannot disagree with playback (POC-12-02). Its sample count follows the plot width, as the active curve does.
- **Cost:** sampling and drawing grow with the number of shown properties. The redraw of eight 100-key properties is **measured and recorded with no threshold**, as in DEV-188 (ANIM-11 criterion 10), in jsdom only.
- **Switching the active property:** only the property buttons do it (dimmed curves cannot be clicked).

## 3. Bézier handles in value space

A key's `ease` shapes the segment from that key to the next one, as a cubic Bézier from (0, 0) to (1, 1) with control points (x1, y1) and (x2, y2) (DEV-183). In the value graph the same four numbers are drawn **in the segment's own box**: for a segment from key A (time tA, value vA) to key B (tB, vB), handle 1 is at time tA + x1 × (tB − tA) and value vA + y1 × (vB − vA); handle 2 likewise with x2 and y2. This is the true control polygon of the drawn curve, so the handle lines are tangent to the curve at the keys.

- **When handles show:** only when **exactly one key of the active property is selected**, that key has a later key, and its ease is not Hold. Then its outgoing segment shows two handles joined to its keys by grey control lines (the `--ms-text-tertiary` line colour of DEV-183). No handles for the last key (its ease has no effect yet), for Hold (a step has none; the Inspector's select stays the way to change it), for several selected keys, or for a swap or part track.
- **A named ease** shows its handles at the named positions. **Dragging one turns the ease into a custom curve**, as in DEV-183 (the other handle starts where the named curve had it).
- **Dragging a handle** moves it in time and value: the pointer position is turned back into x = (t − tA) / (tB − tA) and y = (v − vA) / (vB − vA), then **clamped silently to x 0 to 1 and y −0.5 to 1.5** while dragging (the schema's limits; the Inspector's number fields keep their inline message for typed values). One drag is **one undo step, "Change easing"** (store gesture: `begin`, `preview`, `commit`; Escape or a cancelled pointer writes nothing). The value shown at a handle is **not** a key value: it carries no number of its own. The handle's name states x and y.
- **The flat segment (a claim to settle):** when the two keys have **equal values** (vB = vA), a vertical position cannot be turned back into y (any y gives the same drawn line, so the pointer says nothing about it). Rule: the handles are drawn **on that flat line**, a **horizontal drag works** (x changes), a **vertical drag does nothing to y** and the plot's message line says "Both keys have the same value, so the curve's height has no effect here." (the left column's alert, as for field errors; shown once per drag, cleared on release). Up and Down on such a handle refuse with the same message. The Inspector's y1 and y2 fields still accept values (they have no visible effect on a flat segment, and the rule is not enforced there). **This is the proposal's answer, not a verified one.**
- **Keyboard:** each handle is a focusable stop after the plot's points; it is reached with Tab after the key points in time order (handle 1, then handle 2). **Arrows move it by 0.01, Shift by 0.1**: Left and Right change x, Up and Down change y (Up raises y), the numbers DEV-183 uses, so the handle moves the same on both graphs. Arrow steps within 1.5 s merge into one "Change easing" step. The arrow keys call `preventDefault` and `stopPropagation` so they never move the playhead or nudge a layer.
- **Alternative to dragging (WCAG 2.5.7):** the Inspector's four number fields x1, y1, x2 and y2 and its ease select (DEV-183), plus the arrow keys above. The Curves view does not repeat them.
- **Role:** the same as DEV-183: `role="slider"` with `aria-label` "Curve handle 1" or "Curve handle 2", `aria-valuenow` = x, `aria-valuemin` 0, `aria-valuemax` 1, `aria-roledescription` "curve handle", and **`aria-valuetext` "x 0.42, y 0"**, updated on every change; the live announcement is once per drag, "Easing changed to cubic-bezier(0.42, 0, 0.58, 1)".
- **Focus order:** the toolbar, the property list (checkbox then button per row), "Select all keys", the Time and Value fields, the plot, the key points in time order, then **the two handles, only while they show** (handle 1, then handle 2). Escape on a handle during a drag reverts it; on an idle handle it returns focus to its key (and does not clear the selection).
- **Where the Inspector's ease controls are:** in the Inspector (the select and x1, y1, x2, y2 fields, DEV-183), which stays on screen beside the graph; the Selected key block's "Curve …" line names the ease and ends with "Edit in the Inspector".
- **A near-flat segment:** a segment counts as flat when its height on screen, |vB − vA| in plot pixels, is under 4 px (the pointer cannot place y reliably), not only when the values are equal. Below that the same rule applies.
- **A named ease's other handle:** it starts where the named curve has it (for example Ease out starts handle 1 at (0, 0) and handle 2 at (0.58, 1)), listed in the named-shape table in `easeShapes.ts`.
- **Locked layer:** pressing or arrowing on a handle shows the lock message (`refuseLocked`) and changes nothing; handles are dimmed and `aria-disabled`, still focusable so the reason can be reached.
- **Look:** handle dots are `--ms-accent-teal`, 9 px with a **24 px hit area**, control lines grey, as in DEV-183; under forced colours they use system colours. Where the handle sits within 24 px of a key point, **the handle is on top** (handles only show for the one selected key, so the layering is local).
- **A handle outside the view** is not auto-panned into view when it is dragged (the plot is clamped to the schema's range, which can reach 0.5 of a segment's value height beyond its keys); focusing it with Tab pans the view to reveal it, as for key points.

## 4. Multi-select

- **Pointer:** a plain press on an **unselected** point selects that key alone (as in DEV-188). A plain press on an **already selected** point keeps the selection and a drag from it moves the whole selection; a click without a drag then selects that point alone, on release. **Shift+press toggles that key in the selection and starts no drag.** Shift held **after** a drag has started is still the axis lock of DEV-188; only Shift at the press means toggle. **A marquee is Shift+drag on the empty plot** (a dashed rectangle, accent colour at low opacity); keys of the **active property** inside it are **added** to the selection when the pointer is released. A plain press and drag on the empty plot still **scrubs the playhead**, as approved in DEV-188 (no change to what exists). No Ctrl or ⌘ variant.
- **Shared selection:** the selection is `editorStore.keys`, the one the dope sheet shows, so selecting in the graph shows in the dope sheet and the other way round. A marquee adds keys of the **active property of this layer** only; keys of other properties or layers that are already selected stay selected, and Shift-click on a point toggles only that point.
- **Moving a selection:** pressing and dragging **any selected point moves all selected keys of the active property together**, by the same time change (snapped to frames from the pressed point's movement) and the same value change, as **one undo step, "Move keys"** (one step "Move key" for one key, as today). The same checks as the dope sheet apply to all of them at once (`keyMoveProblem`: no key before 0, none on another key's time); a refusal is said and writes nothing. Values are clamped **per key** to the property's limits (so a selection pushed past a limit changes its spacing there; recommended over refusing, and the same rule as one key; Needs approval 7). Selected keys of **other** properties are **not moved** by a drag in the graph (the left column says "N selected here, M on other properties; those do not move"). Pressing an unselected point replaces the selection with that point.
- **Keyboard:** **Space or Enter selects the focused point alone; Shift+Space or Shift+Enter toggles it** in the selection (Space already selects and does not play, as in DEV-188). **Up and Down, Alt+Left and Alt+Right on a focused point that is selected move the whole selection** (the same steps: a value step, a frame, Shift for ten times or a second), merged within 1.5 s into one undo entry; on a point that is not selected they move that point alone, as today. A **"Select all keys"** button in the left column selects every key of the active property (the non-pointer way to the marquee; it is the keyboard alternative for WCAG 2.5.7). Escape during a drag cancels it; Escape otherwise clears the key selection as everywhere in the editor.
- **Global shortcuts do not change:** Move earlier or later (Alt+Comma, Alt+Period), Delete, Copy and Duplicate still act on **every** selected key, including keys on other properties or layers (as in the dope sheet). Only a drag or an arrow key in the graph is limited to the active property. Alt+Left and Alt+Right (a point's own frame nudge) do not collide with them.
- **Fields:** with more than one key selected the Time and Value fields are **disabled** and the line above them says "N keys selected on this property" (keys selected on other properties are not counted there, and with none on this property the line says "No key selected"); they work on one key only. (The keyboard moves several keys; a typed value for many keys is not offered.)
- **Names and announcements:** each point keeps its name and `aria-pressed`; the selection count is announced once when it changes by a marquee or "Select all keys" ("3 keys selected"); a drag's end announces "3 keys moved". The property list rows say "2 selected" after the key count when some of that property's keys are selected.
- **Locked layer:** a locked layer refuses a press on a point with the lock message and changes nothing, as in DEV-188. The marquee and "Select all keys" **do** work on a locked layer (selecting changes no data; moving still refuses). **This differs from DEV-188**, where a press on a locked layer's point selects nothing; it is Needs approval 8.
- **Keyboard and the marquee:** the marquee has no key equivalent for a subset; a subset is built with Shift+Space on each point, and "Select all keys" takes all. That meets WCAG 2.5.7 (the outcome, a chosen set of keys, is reachable without a drag).
- **Announcements** go through the editor's polite live region (`announce`), once per change; the flat-segment and field messages use the left column's alert, and are not announced twice.
- **A Ctrl or ⌘ click** as another toggle is not proposed (a Shift click is the dope sheet's toggle).

## 4b. States and limits

- **No keys on the layer:** the DEV-188 message; the Show checkboxes, "Select all keys" and the fields do not exist or are disabled.
- **One key on the property:** no handles (no later key); "Select all keys" selects it.
- **Camera layer:** its keyed properties are listed, dimmed and toggled like a layer's.
- **Hidden layer:** the graph works as for a visible one (hiding is a canvas state, not an edit lock).
- **Dimmed curve names:** each label is drawn at its curve's right end, 10 px, in `--ms-text-tertiary`; where two labels would overlap within 12 px vertically the later is moved down; a label is cut with an ellipsis at 90 px. Dimmed curves are decoration (`aria-hidden`; the dimmed stroke, 1 px at 40 %, is below 3:1 contrast on purpose); the property list carries the same information as text.
- **Narrow plot:** below the existing 160 px minimum the DEV-188 message shows; the marquee is a drag and needs no extra width.
- **Marquee motion:** no animation, so reduced motion needs no handling. Under forced colours the rectangle uses `Highlight`.
- **Long names (Khmer and Korean included):** a property or layer name is cut with an ellipsis and has a `title`, as in DEV-188.

## 5. Differences from the prototype, the design text and DEV-188 (for approval)

1. **Handles in value space** are new: DEV-183's handles live in a unit square in the Inspector. Both exist at once, and both write the same `ease`.
2. **Several properties on one plot** (dimmed, each auto-fitted) is new; it reuses the plot's colours at low opacity, no new token.
3. **A marquee** is new in the product; the dope sheet has none (searched `Timeline.tsx`). It is Shift+drag so the approved plain-drag scrub is unchanged.
4. **Moving several keys by value** is new; the dope sheet moves keys in time only.
5. **A "Show" checkbox in the property list** and a **"Select all keys"** button are new controls in the left column, which stays 200 px wide.
6. **Not in this task:** per-key tangents, a motion path (P12-05), part and swap tracks, snapping of values to a grid.

## 6. Verification plan

- **Unit:** the handle position maths (value space to x, y and back) round-trips; the flat segment is detected; the dimmed range of a property (its low and high) for a constant property and for a clamped one; a marquee's key set from a rectangle.
- **DOM:** the other properties draw dimmed and have no pointer or tab stop; the checkbox hides one; the active property cannot be hidden; handles show for one selected key with a later key and a non-Hold ease, and not for the last key, Hold, several keys or a locked-layer press; dragging a handle is one history entry "Change easing" and writes a custom ease inside the limits; a drag past the limits clamps; the flat segment ignores a vertical drag with the message and still accepts a horizontal one; Escape restores; arrows and Shift-arrows move a handle and merge; Shift+press and Shift+Space toggle; the marquee adds the keys inside it; the selection is shared with the dope sheet; dragging a selected point moves all selected keys of the property, one undo entry "Move keys"; a collision, a move before 0 and a locked layer refuse and write nothing; Up and Down and Alt+arrows move the selection; fields are disabled with several keys; "Select all keys".
- **Mutation checks** of the new code, as in DEV-187 and DEV-188.
- **Measured:** redraw of eight 100-key properties in jsdom (the DEV-188 bench, extended), recorded in `P12_MEASUREMENT_BASELINE.md`, no threshold. Not measured: the running app, layout, paint.
- **Reviews:** `ui-ux-reviewer` on this addendum and on the result; `qa-engineer` on the result. The e2e run opens the app window and waits for your word (question 11).

## Built differently from this proposal (result review, 2026-12-20)

`ui-ux-reviewer` and `qa-engineer` read the built graph. Changes made to the build, and differences for the owner:
- **A handle that lies on a key goes under it** (a linear segment puts handle 1 on its key and handle 2 on the next key, so a handle on top would take every press on those keys). Within 6 px of its key, the handle is under the key: a press drags the key, **Alt+press on the key grabs the handle**, and Tab and the arrow keys still reach it. This replaces "the handle is on top" in §3. A pointer user shapes a linear segment with Alt+drag, with the keys' arrow steps, or in the Inspector.
- **Dimmed curves are one grey** (`--ms-text-tertiary` at 40 %), not each property's own colour: there is no per-property colour in the tokens, and the name label tells them apart. §1 said "the property colour".
- **Every selected key shows as pressed**, not only a single one; the handles and the Time and Value fields still need exactly one.
- **The flat-segment message has its own alert** in the left column and is not tied to the Time and Value fields.
- **The Show checkbox has a 24 px hit area**, and the active property's checkbox is described by hidden text ("The property on show is always drawn").
- **The near-flat rule also applies to the arrow keys** (the same 4 px test at the current zoom), so Up and Down on a handle of a near-flat segment refuse until the graph is zoomed in.
- **Limit labels** (min and max) move 100 px in from the right edge while dimmed curves are drawn, so they do not sit under the dimmed names.
- **Keyboard moves of several keys are announced** ("2 keys moved"), as drags are.
- **The plot's name ends "Shift and drag selects keys."**
- **Known, not changed:** the left column scrolls, so on a short timeline the flat-segment alert can be below the fold (not checked in a window); a group drag does not end when the selection changes in the middle of it.

## Needs approval

Each has a recommended answer; "approved, with the recommended answers" accepts them all.

1. **Several properties:** the other keyed properties drawn dimmed, each auto-fitted to the plot's height, with a **Show** checkbox per property, all shown by default, not saved with the project (recommended). Alternatives: hidden until asked; or on a shared axis (unreadable across units).
2. **Dimmed curves are context only**: no points, no focus, no clicks; the property buttons switch the active property (recommended). Alternative: click a dimmed curve to make it active.
3. **Handles** appear for the **outgoing segment of exactly one selected key** (none for the last key, Hold or several keys) and write a custom ease through `setKeyEase` as one step "Change easing" (recommended).
4. **The flat segment:** handles on the flat line, a horizontal drag works, a vertical drag or Up and Down does nothing to y and says why (recommended; the proposal's own rule, not a verified one). Alternatives: let y change invisibly; or hide the handles on a flat segment.
5. **Marquee:** Shift+drag on the empty plot adds the active property's keys inside it; plain drag keeps scrubbing (recommended). Alternative: plain drag is the marquee and scrubbing moves to the time axis labels (changes DEV-188's approved behaviour).
6. **Moving a selection** moves the selected keys of the active property together, in time and value, as one step "Move keys"; selected keys of other properties do not move (recommended). Alternative: refuse when keys of other properties are selected.
7. **A selection pushed past a property's limit** is clamped per key (spacing changes there), the same rule as one key (recommended). Alternative: refuse the whole move.
8. **Locked layer:** selecting by marquee and "Select all keys" work, moving refuses with the lock message (recommended). Alternative: refuse every selection change on a locked layer (DEV-188's press does).
9. **Keyboard for several keys:** Shift+Space or Shift+Enter toggles; Up, Down and Alt+arrows move the whole selection when the focused point is selected; a **Select all keys** button; the Time and Value fields are disabled with several keys (recommended).
10. **Cost:** the redraw of eight 100-key properties is measured and recorded, no threshold (recommended, as DEV-188).
11. **e2e run for DEV-189:** the e2e suite may open the app window when the task is ready (recommended, as for DEV-188).
12. **Design decision:** add **DD-31** to `design/docs/DESIGN_DECISIONS.md` for these parts, as DD-30 was added for DEV-188 (recommended). It has no screenshot to compare against.

## Change history

| Date | Change |
|---|---|
| 2026-12-20 | Drafted for DEV-189 (first step of the task) |
| 2026-12-20 | Reviewed by ui-ux-reviewer; applied: focus order, Shift at press versus after, selected-point press, global shortcuts, near-flat rule, named-ease handles, states (§4b), locked-layer difference stated |
| 2026-12-20 | Approved by the owner with the recommended answers; DD-31 added; code may start |
| 2026-12-20 | Built-differently section added after the result reviews (handle under a coinciding key and Alt+press, one grey for dimmed curves, and others) |
