# UI proposal · curve shapes: back, bounce, elastic (DEV-184, ANIM-09)

Written for the project owner, who approves this proposal before any code. It adds controls the approved design does not specify. It changes nothing under `design/`, and no application code, test or schema has been changed.

- **Status:** DRAFT, reviewed by `ui-ux-reviewer` on 2026-12-20 (approve with changes; applied, §7). **APPROVED by the owner, 2026-12-20** ("approve the proposal with the recommended answers"): answers 1 to 6 as recommended · **Date:** 2026-12-20 · **Task:** [DEV-184](DEV-184.md) · **Plan:** [P12_SLICE2_PLAN.md](P12_SLICE2_PLAN.md) · **Builds on:** [P12_DEV183_UI_PROPOSAL.md](P12_DEV183_UI_PROPOSAL.md)
- **Source of truth:** `design/docs/INTERACTION_SPEC.md` §3.5 (the ease chips and the graph). **Nothing in the design or the screenshots shows named shapes or baking**, so there is no picture to compare; the comparison is against the design text and DEV-183's built Inspector (`Inspector.tsx:211-260`).

## 1. What exists, and what is added

| Today (after DEV-183) | Added by DEV-184 |
|---|---|
| A select with Linear, Ease in, Ease out, Ease in-out, Hold and Custom curve (`EASES`, `Inspector.tsx:196`) | A group **Shapes** in the same select: Back in, Back out, Back in-out |
| The graph with two handles, the readout and the four number fields (shown for a custom curve) | Unchanged. A shape is a custom curve, so the graph and fields show and edit it |
| Nothing for a motion that needs several keys | Two buttons, **Bake bounce** and **Bake elastic**, that write ordinary keys |

## 2. Placement

Inside the existing **Animation** group, the select keeps its place. The two buttons go **below the graph, its readout and the last-key note, and above the four number fields**, in one row:

```text
Animation
  Ease to the next keyframe (2 keys here)
  [ Back out                            v ]   Linear … Hold, Custom curve,
  ┌──────────────────────────────────────┐    then the group "Shapes":
  │            the graph (DEV-183)       │    Back in, Back out, Back in-out
  └──────────────────────────────────────┘
  cubic-bezier(0.34, 1.5, 0.64, 1)
  (the last-key note, when it applies)
  Bake as keys
  [ Bake bounce ]  [ Bake elastic ]       (wrap onto two lines if needed)
  Replaces the keys between this key and the next with
  ordinary keys, and changes this key's ease. Undo removes
  all of it in one step.
  x1 [ ] y1 [ ] x2 [ ] y2 [ ]            (custom curves only)
```

The Inspector is 268 px wide inside its padding (DEV-183 §2), so two buttons fit side by side at the size of the preset buttons.

## 3. Behaviour

**Shapes.**
- On mixed eases the select reads "Mixed" and the graph is hidden (DEV-183); picking a shape sets every key at the playhead to it, as the other options do.
- Picking a shape writes a custom ease through `setEaseFor`, one undo step labelled “Set ease of “layer” to back out”. The graph redraws and the fields show the numbers.
- Values: Back out `[0.34, 1.5, 0.64, 1]`, Back in `[0.36, 0, 0.66, −0.5]` (its mirror) and Back in-out `[0.68, −0.5, 0.32, 1.5]` **[A]**; all inside the allowed y range −0.5 to 1.5. The overshoot of Back out is about 8 % (plan, Finding 2). The in-out figure is measured in the task.
- **Select values.** Each shape has its own option value (separate from `custom`) and the label lookup that names the undo step covers them. The four number fields show for a shape, because it is a custom curve. **The select shows a shape's name when the key's curve equals that shape exactly,** and "Custom curve" otherwise. Dragging a handle therefore changes the select from "Back out" to "Custom curve", which is true and keeps the select, the graph and the fields in step.

**Bake bounce and Bake elastic.**
- They apply to **every key at the playhead** that this group lists (as the ease select does), **whatever their eases**, each handled alone; swap keys are not listed, so they are never baked: for each, the keys strictly between it and the next key on the same property are replaced by keys that trace the curve. The left key's own ease is set to the first piece, so **the left key's ease changes** (the select then reads "Custom curve").
- A key is **skipped**, and counted in the message with its reason, when it has no next key, its segment is a Hold, or the segment is shorter than 12 frames **[A]**. If none qualifies, nothing is written. All of this is known from the document before a click, so the buttons carry `aria-disabled` with the reason ("No later keyframe", "Hold has nothing to bake", "Segment shorter than 12 frames", or the lock message) and stay focusable. With several keys, the reason lists the counts.
- At most 16 keys are inserted per segment **[A]**. One undo step, “Bake bounce on “layer” (changes the first key's ease)”. After the bake, the keys are ordinary: changing the left key's ease later does not redo the bake.
- Result message (a toast, as paste uses): “Baked bounce on “Alex”: 2 segments, 14 keys added, 3 replaced, the first keys' ease changed; 1 skipped (too short).” It names the layer, and for elastic on a limited property (opacity, scale) it adds “values past the limit are held at it”.
- Values pass the property's limits, so a bake on opacity or scale stays inside them. Elastic overshoots, so on opacity it flattens at 0 and 1; the toast says so, not only the note.

## 4. Keyboard and screen readers

- The shapes are options of a native select: arrow keys and typing work as for every other ease.
- The buttons are native buttons in the tab order, after the graph's handles, named "Bake bounce as keys" and "Bake elastic as keys", and linked to the note with `aria-describedby`. A button that cannot act keeps focus and carries `aria-disabled` with the reason (as the preset buttons do), so a screen-reader user hears why.
- The result message is announced through the existing toast live region only (the task checks that it is not spoken twice).
- A layer with no keys shows no Animation controls, so no bake buttons. Light theme and Khmer or Korean button labels are not checked here; the buttons wrap instead of truncating.
- No new shortcut.

## 5. Differences from the design text (for approval)

| Design | Proposal | Why |
|---|---|---|
| Ease chips: Linear, Ease-in, Ease-out, Ease-in-out, Hold | Production already uses a select with Custom curve (DEV-183 §5). A "Shapes" group of three options is added | Back is a curve, so it belongs with the ease choices. |
| No bake action | Two buttons and a note | Bounce and elastic need several keys; the schema has no ease that does it |

## 6. Verification plan

- The Inspector's real width is not measured here; DEV-183 built the graph in a 268-unit box.

- Unit tests: each shape's curve and limits, bake output for bounce and elastic (keys, eases, count, bounds), every refusal, undo and redo.
- **Measured accuracy** of both bakes against the textbook curves at 100 sampled points, recorded in the task evidence. The claim that the bounce bake can be exact is not yet verified.
- Dom tests: the select shows and sets shapes; the buttons' disabled reasons; the message; a locked layer.
- Not run without your approval: the e2e suite (opens the window). Not verifiable here: a screen reader, a real pointer.

## Needs approval

Recommended answers are first.

1. **Shapes:** a "Shapes" group in the existing select (recommended), or a row of chips, or a separate menu.
2. **Bake buttons:** below the graph (recommended), or in the Edit menu only.
3. **Bake scope:** every key at the playhead, skipping those that cannot (recommended), or only when exactly one key is at the playhead.
4. **The select names a shape** only on an exact match and otherwise says "Custom curve" (recommended), or always says "Custom curve".
5. **Side effect and messages:** the note, the undo label and the toast say that the first key's ease changes, and elastic's flattening on limited properties is in the toast (recommended).
6. **The [A] numbers:** 12 frames minimum, 16 keys per segment, and the three Back curves.

## 7. Review applied (2026-12-20)

`ui-ux-reviewer`: approve with changes. Applied: the side effect stated in the note, the undo label and the toast (F1); shape option values and the label lookup, and mixed eases (F2, F3); the buttons moved after the last-key note (F4); one reason per skip type, the layer name in the message, and disabled reasons known in advance (F5 and missing states); accessible names, `aria-describedby`, one announcement, and the elastic flattening in the toast. The reviewer's option of baking from inside the select was kept out: it would hide the side effect. Not verified by the review: contrast, a screen reader, the real width.

## 8. Built differently from this proposal (result review, 2026-12-20)

`ui-ux-reviewer` reviewed the built UI against this proposal (interpretation, code read only). It matches in structure. Differences, for your confirmation:
- **A bake only adds keys.** No key lies between a key and its next, so the "replaced" count and the "replaces the keys" wording could not occur. The note, the undo label and the toast say "adds ordinary keys" and omit "replaced". ANIM-09 criterion 2 is reworded to match (FEATURES §11).
- **Disabled reasons** use §3's wording for Hold ("Hold has nothing to bake.") and the short segment ("Segment shorter than 12 frames."), and add two the proposal did not list: "The next key has the same value." (two equal values) and "This key cannot be baked." The "no later key" reason reads "This is the last key, so there is nothing to bake towards.", so it does not repeat the graph's own "No later keyframe" note.
- **Mixed eases:** the select reads "Mixed", the graph and the number fields are hidden, and the bake buttons stay.
- **The note** names "each key here" when several keys are at the playhead, and no longer lists skip counts (the toast does, and a button's own reason does when all are skipped).
- **The toast** says "first keys' ease" for several segments.
- **When a button is disabled,** the tooltip's `aria-describedby` replaces the link to the note; the reason is announced instead. The tooltip shows on keyboard focus (tested).
- Not verified: contrast, a screen reader, wrapping of the two buttons at the real width, Khmer and Korean labels.

## Change history

| Date | Change |
|---|---|
| 2026-12-20 | Drafted at the start of DEV-184 |
| 2026-12-20 | Reviewed by ui-ux-reviewer; changes applied (§7) |
| 2026-12-20 | Approved by the owner with the recommended answers |
| 2026-12-20 | §8 added: how the built UI differs from this proposal |
