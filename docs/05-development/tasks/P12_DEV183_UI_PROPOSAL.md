# UI proposal · the curve graph for a key's ease (DEV-183, ANIM-08)

Written for the project owner, who approved this proposal before any code. It places a control the approved design already specifies. It changes nothing under `design/`, and no application code, test or schema has been changed.

- **Status:** APPROVED by the owner, 2026-12-20 ("approve the proposal with the recommended answers"): answers 1 to 5 as recommended, that is the full −0.5 to 1.5 range inside the box, the two-axis slider with a value text, no graph for mixed eases, and the nearest-token colours with the start and end dots and the last-key note. Reviewed by `ui-ux-reviewer` on 2026-12-20 (approve with changes; applied, §7) · **Date:** 2026-12-20 · **Task:** [DEV-183](DEV-183.md) · **Plan:** [P12_SLICE1_PLAN.md](P12_SLICE1_PLAN.md) · **Requirement:** REQ-07, feature ANIM-08 (Should, FEATURES §11).
- **Source of truth:** `design/docs/INTERACTION_SPEC.md` §3.5 (line 188) and §11 (line 512, merged drags); the prototype's markup at `design/prototype/project/Main.dc.html:538-548` (read only). There is **no screenshot** of this graph in `design/screenshots/`, so the comparison below is against the design text and the prototype markup, not a picture.

## 1. What the design says, and what production has

| Design (§3.5) | Production today (`Inspector.tsx`, `AnimationSection`) |
|---|---|
| Ease chips Linear, Ease-in, Ease-out, Ease-in-out, Hold | A select with the same five names plus "Custom curve" (kept) |
| A 150 px graph that draws the bezier, or a step for Hold | **Missing** |
| Two handles; drag sets Custom; x 0 to 1, y −0.5 to 1.5; one undo step "Change easing" | **Missing.** Four number fields x1, y1, x2, y2 with the same limits, shown only for Custom |
| Readout "cubic-bezier(…)" or "hold (step)" | **Missing** |

DEV-183 adds the missing three rows. The select and the four fields stay, because they give exact values and are the alternative to dragging (WCAG 2.5.7).

## 2. Placement

The Inspector is 300 px wide (`Inspector.tsx:99`), so the content is 268 px wide. The graph goes inside the existing **Animation** group, between the select and the four fields:

```text
Animation
  Ease to the next keyframe (2 keys here)
  [ Ease in-out                         v ]
  ┌──────────────────────────────────────┐   150 px high, full width
  │ ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  ·  · ○─┤   ○ = end point (1, 1)
  │ grid 4 × 4          ╭───────────●     │   ● = a handle (teal, 11 px)
  │                 ╭───╯                 │   curve: accent, 2 px
  │ ●──────────────╯   control lines: grey│
  │ ○ start point (0, 0)                  │
  └──────────────────────────────────────┘
  cubic-bezier(0.42, 0, 0.58, 1)               readout, tabular numbers
  x1 [0.42] y1 [0] x2 [0.58] y2 [1]            shown for a custom curve, as today
  ── selected keys ──  Copy Paste Duplicate    (DEV-182, unchanged)
```

**Geometry.** The box is 150 px high and fills the 268 px content width. As in the prototype, the plot sits **10 px inside the box** (`Main.dc.html:543`), so the plot is about 248 px wide for x 0 to 1 and **130 px high for y −0.5 to 1.5** (65 px per y unit) in the view's own units; the box's 1 px border makes the rendered plot about 2 px smaller each way. The box does not clip, so the 24 px hit area of a handle on the plot's edge may reach 2 px past the box.

**Colours.** The curve is `--ms-accent-text` (the prototype's #9D91F7) and the handles `--ms-accent-teal` (#36CFC0), both tokens. The prototype hard-codes three more colours that have no token: the box fill #14171D, the grid #22262F and the control lines #5B6270. The proposal draws the box fill with `--ms-bg-app`, the grid with `--ms-line-subtle`, and the control lines with `--ms-text-tertiary` at reduced opacity so that they stay quieter than the curve. This is a visible difference from the prototype, listed in §5 for approval. Because the box border has too little contrast to identify the graph (`--ms-line-default` is 1.33:1 on cards, DESIGN_SYSTEM §7), the graph is identified by its name, its readout and the curve and handles (`--ms-accent-text` and `--ms-accent-teal`), not by the border. All fills follow the theme tokens, so the light theme needs no separate rule.

## 3. Behaviour

- **Which keys:** the keys of the selected layer at the playhead, the same set the select and the fields change today. If their eases differ, the select says "Mixed" and **the graph is not drawn** (nothing to show; choosing an ease from the select makes them equal).
- **Curve:** drawn from the key's ease: a named ease as its bezier (PROJECT_SCHEMA §7.11), a custom ease as its four numbers. **Hold** draws a step (flat, then up at the end) and no handles, with the readout "hold (step)".
- **Handles:** shown for every ease except Hold, as in the prototype. A named ease shows its handles at the named positions; dragging one **turns the ease into a custom curve** (the other handle starts where the named curve had it).
- **Limits:** x 0 to 1, y −0.5 to 1.5, the same as the number fields and the schema. Out-of-range pointer positions are clamped silently while dragging (the pointer is the control; the fields keep their inline message for typed values).
- **Undo:** one drag is one undo step named "Change easing", using the project store's gesture (`begin`, `preview` on each move, `commit` on release). **Escape or a cancelled pointer** restores the curve and writes nothing. Arrow-key steps within 1.5 s merge into one step (the rule in INTERACTION_SPEC §11, line 512).
- **Locked layer:** pressing or arrowing on a handle shows the lock message ("“Name” is locked", with how to unlock) and changes nothing. Handles are `aria-disabled`, still focusable so the reason can be reached.
- **No keys at the playhead:** no graph; the existing message stays (`Inspector.tsx:222`). The prototype draws an empty graph with the readout "—" in that state.
- **Last key of a property (no later key):** its ease has no effect yet. The graph still draws it, with a line under the readout: "No later keyframe, so this ease has no effect yet." (A small addition to the design, so that the graph is not misleading.)
- **A custom curve equal to a named ease** is shown as "Custom curve" in the select, as today.
- **Fields stay in step:** while dragging, the fields and the readout show the live values; after the drag they are the committed values.

## 4. Keyboard and screen readers

- Each handle is focusable (Tab order: handle 1, handle 2, then the fields). **Arrows move it by 0.01, Shift by 0.1**: Left and Right change x, Up and Down change y (Up raises y, as on the graph). Home and End are not used.
- **Role (a question for the reviewer):** each handle is `role="slider"` with `aria-label` "Curve handle 1" or "Curve handle 2", `aria-valuenow` = x, `aria-valuemin` 0, `aria-valuemax` 1, and **`aria-valuetext` "x 0.42, y 0"** (numbers are shown without trailing zeros, to three decimals) (kept up to date on every change, because `aria-valuenow` follows x only), and `aria-roledescription="curve handle"`, so both numbers are read. A slider with two axes is not standard ARIA. The alternatives are two sliders per handle (four tab stops, which the four number fields already provide) or a plain focusable `group`. The recommendation is the two-axis slider with `aria-valuetext`, because the fields are the fully standard path for the same four numbers.
- The graph is a `group` named "Easing curve". The drawing is `aria-hidden`. The visible readout is plain text, not a live region, and is not also the group's description (so it is not read twice). The new curve is announced **once, when a drag ends**, through the editor's polite live region (`announce`), not on every move. **Arrow steps are not announced separately**: each step changes the handle's value text, which a screen reader reads on its own, and a second announcement would speak it twice.
- **Keys on a handle:** the arrow keys call `preventDefault`, so the editor's key dispatcher does not also move the playhead (Left and Right are the frame-step shortcuts). A test covers it.
- **Locked:** the lock message is the same toast every other locked edit shows (`refuseLocked`).
- **Pointer targets:** the dot is drawn 11 px as in the prototype, with a **24 px hit area** (WCAG 2.5.8; DESIGN_SYSTEM §7). Focus shows the standard focus ring.
- **Contrast and forced colours:** the curve and handles are graphical objects (3:1 needed). Their contrast against `--ms-bg-app` is **not yet measured**; it is checked and recorded in the evidence file. Under `forced-colors: active` the strokes and handle fills use system colours (`CanvasText`, `Highlight`) so the graph stays visible; tokens.css has no forced-colors rule, so this is new and is checked by a style test only, not in a real forced-colors window.
- **Motion:** the graph has no animation, so reduced motion needs no handling.
- **Width:** the Inspector is fixed at 300 px, so there is no narrower state to design.

## 5. Differences from the prototype and the design text (for approval)

1. **Vertical mapping.** The prototype maps y 0 to 1 onto the plot and lets overshoot handles leave the box (`overflow: visible`, `Main.dc.html:543`, y from `1-b[1]` at `:1280`). Production maps **y −0.5 to 1.5 onto the 130 px plot** (inset kept), so every allowed handle position is visible inside the 150 px. Cost: one y unit is about 65 px against about 130 px in the prototype, so curves look flatter. **Option B:** the prototype mapping, with handles beyond the box. **Recommended: A.** A taller box would deviate from the "150 px" in the design text.
2. **Colours.** The control lines, grid and box fill use the nearest tokens (§2) because the prototype's greys have no token; the control lines are dimmed by opacity.
3. **Select instead of chips.** The prototype and §3.5 have ease chips. Production has a select with "Custom curve" added. **No decision record was found for that choice** (searched the M3 report and DEV-081), so it is listed here for you to accept; it is not changed by this task.
4. **Start and end dots.** The mock-up draws a dot at (0, 0) and at (1, 1) that the prototype does not have, so the ends of the curve are clear when a handle sits on one (the named ease-in puts handle 2 on (1, 1)). Easy to drop.
5. **Hit area and focus.** The prototype's handle is an 11 px `span` with a mouse handler only. Production adds the 24 px hit area, pointer capture, keyboard and a focus ring.
6. **One drag, one step.** §11 (line 512) merges repeated bezier actions with the same label within 1.5 s. Production makes **each drag exactly one step** (a gesture), which is stricter, and merges only arrow-key steps within 1.5 s.
7. **No-key state and last key** (§3): no graph with no keys, and a note on a key with no later key.

## 6. Verification plan

- Unit: the drawn path's points agree with the evaluator's `easeFraction` to 1e-6 at 100 sampled points, for each named ease and for custom curves, including overshoot; clamping of x and y.
- DOM: a pointer drag is one history entry named "Change easing", and Escape restores; arrows and Shift-arrows; the fields and the readout follow; Hold draws a step with no handles; a mixed selection draws no graph; arrow keys on a handle do not move the playhead; the last-key note; a locked layer refuses with the lock message; text in the fields still works; every handle has a name and a value text.
- Reviews: `ui-ux-reviewer` on this proposal (done) and on the result; `qa-engineer` on the result. Not run unless you approve: the e2e suite, which opens the app window; a pointer drag in the real app is therefore checked by DOM tests only.
- No screenshot comparison exists for this graph (see Source of truth); the evidence file records the comparison with the design text and the prototype markup.

## 7. Review applied (2026-12-20)

`ui-ux-reviewer`: approve with changes. Applied: the inset is kept and y is mapped onto the inner 130 px (medium); the colours without a token are named and left for your approval, with the contrast of the box border stated (medium); the select is listed as an unrecorded choice instead of "approved" (low); the start and end dots, the no-key state and the drag-versus-merge rule are listed (low); states added for last key, light theme, forced colours, reduced motion and width; `aria-roledescription`, the readout and announcement pattern, and `preventDefault` on handle keys added. Not verified by the reviewer or by me: the contrast ratios of curve and handles, and the behaviour under forced colours in a real window. This is an interpretation, not observed evidence.

## 8. Built differently from this proposal (result review, 2026-12-20)

`ui-ux-reviewer` (conforms with defects) and `qa-engineer` reviewed the built graph. Changes made to the build, and notes:
- **Focus:** the handle uses the app's global focus outline (`index.css`), not a ring, so it also shows in forced-colors mode.
- **Locked:** a locked layer's handles are dimmed (the disabled opacity) as well as `aria-disabled`.
- **Cleanup:** if the graph goes away in the middle of a drag, or the pointer is cancelled or lost, the drag ends without a record.
- **No-op drag:** a handle released where it started records nothing, and a named ease stays named.
- **Removed:** the `title` tooltip on the handles (keyboard users never saw it, and it repeated the instructions).
- **Known, not changed:** two handles on the same spot overlap their hit areas (handle 2 is on top); `aria-valuemin` and `aria-valuemax` describe x only, and the value text carries y; Escape on an idle handle clears the layer selection like everywhere else in the editor.

## Needs approval

Recommended answers are first.

1. **Approve this proposal so DEV-183 can write code?** Yes, with the changes you name.
2. **Vertical mapping:** A, y −0.5 to 1.5 inside the 150 px box (recommended); or B, the prototype's mapping with overshoot outside the box.
3. **Handle role:** the two-axis slider with a value text (recommended), or two sliders per handle.
4. **Mixed eases:** draw no graph (recommended), or draw a dimmed empty box with a note.
5. **Colours and small additions:** accept the nearest-token colours with dimmed control lines (§2), the start and end dots, and the last-key note (recommended), or tell me which to drop or change.

## Change history

| Date | Change |
|---|---|
| 2026-12-20 | Drafted for DEV-183 (first step of the task) |
| 2026-12-20 | Reviewed by ui-ux-reviewer; changes applied (§5, §7); question 5 added |
| 2026-12-20 | Approved by the owner with the recommended answers to questions 1 to 5; code may start |
| 2026-12-20 | §8 added after the result review (ui-ux-reviewer, qa-engineer); arrow steps are not announced separately; value text without trailing zeros |
