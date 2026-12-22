# UI proposal · ripple trim (DEV-194, TIME-10)

Written for the project owner, who approves this proposal before any code. It adds one timeline behaviour the approved design does not contain. It changes nothing under `design/`, and no application code, test or schema has been changed.

- **Status:** APPROVED by the owner, 2026-12-22, with the recommended answer to all three questions in §4. Reviewed by `ui-ux-reviewer` on 2026-12-22 (§5) · **Date:** 2026-12-22 · **Task:** [DEV-194](DEV-194.md) · **Plan:** [P12_SLICE5_PLAN.md](P12_SLICE5_PLAN.md) (approved 2026-12-22; how ripple trim is asked was left to this proposal).
- **Source of truth:** none for ripple trim. `docs/02-design/INTERACTION_SPEC.md:78` lists ripple editing as a proposed addition that the design does not have.

## 1. The rule: the end edge only

A layer clip is a span: it has a start and a duration and **no source offset** (`app/src/shared/schema/project.ts:161-168`). So a ripple trim of the start edge, which keeps the clip in place and shifts the later clips, would save **the same document** as a ripple trim of the end edge. The user would trim the head and see the tail cut. A normal start trim cannot ripple either: its end stays fixed, so moving later clips would overlap them or open a gap.

**Proposed:** ripple trim works on the **end edge only**.

**Wording that changes on approval** (FEATURES §11 row and criteria for TIME-10, the DEV-194 record, and the plan's DEV-194 lines):
- Criterion 1: "a ripple trim of a clip edge" becomes "a ripple trim of a clip's **end** edge".
- Criterion 3: "otherwise refused with a message and nothing changes" becomes "otherwise refused with a message: from the menu nothing changes; a drag stays at its last valid position".

## 2. How it is asked

**Drag:** hold **Cmd** (the app's `Mod` key) while pressing on a clip's end edge, then drag. The mode is fixed at the press: pressing or releasing Cmd during the drag changes nothing.

| Press with Cmd on | Result |
|---|---|
| A layer clip's end edge | Ripple trim |
| A clip so narrow that both edge zones cover the pointer | The end edge wins |
| A clip's body or start edge, or an audio clip | As without Cmd (move or plain trim) |
| With Shift as well | Toggles selection, as today |

Alt keeps turning snapping off. The end edge gets a tooltip: "Drag to trim. ⌘-drag to ripple trim: later clips on this track move; keys and audio do not."

**Keyboard and menu:** an Edit menu item, **"Ripple trim end to playhead"**. No shortcut.
- The clip's new end is the **end of the playhead's frame**, so the frame under the playhead stays in the clip, as Set Out does. This also lets the item reach the end of the project.
- Shown when the selection is exactly one layer clip, the playhead is at or after its start, and the new end differs from the current end. It can shorten or lengthen.
- Shown on a locked layer and when a later clip would be pushed past the project end; pressing it then says why.

**Not proposed:** a toolbar button, a persistent ripple mode, or a button that re-applies the last trim.

## 3. Behaviour

- Each later clip **on the same track** moves by the change in the trimmed clip's duration: earlier when shorter, later when longer. Gaps that were already there stay.
- **Keys, audio clips, other tracks and the in/out range do not move.**
- **One frame minimum:** the drag stops there, and the plan function refuses anything shorter.
- **Refusals:** a locked layer or locked group (the existing lock message); "A later clip cannot run past the end of the project." From the menu nothing changes. A drag stays at its last valid position and shows the message on release, as trim does today.
- **Snapping:** the trimmed clip and the later clips of its track are not snap targets, because they move with the edge.
- **One undo step**, named `Ripple trim clip of “<layer>”`.
- **Result**, in the same form as ripple delete: a success message with Undo, titled "Ripple trimmed clip". Its detail is "2 later clips on the same track moved earlier." (or "later", or "1 later clip"), or "No later clips to move.", followed by "Keys and audio did not move." The undo name is also announced. A drag that ends where it began says nothing.
- **A drag that also hit a limit** gives **one** message: the reason as its title, the result as its detail, with Undo. Only one such message shows at a time, so two would lose the result and its Undo. Settled in the build, not part of the approved text above.

## 4. Questions for the owner

Recommended answers are first.

1. **End edge only**, with the two criteria rewordings in §1 (recommended); or also offer the start edge, knowing it saves the same result.
2. **Cmd+drag and the menu item** (recommended); or the menu item only.
3. **End-to-end test runs** for this task, which open the app window: approve (recommended) or not.

## 5. Review

`ui-ux-reviewer`, 2026-12-22: approve after changes. It confirmed the end-edge reasoning against `project.ts` and `evaluate.ts`. An agent's opinion is interpretation, not observed evidence.

- **Applied:** where the "keys and audio stay" text appears; drag against menu refusals and the criterion 3 rewording; every Cmd case; the menu's playhead frame; the tooltip; exact result messages; the menu conditions; the full list of places to reword.
- **Not applied:** clamping the drag exactly to the limit (the drag keeps today's trim behaviour).
- **Outside this task:** `INTERACTION_SPEC.md:87` gives the Inspector's start and end fields as the keyboard route for trims, and `Inspector.tsx` has no such fields. A plain start trim therefore has no non-drag route.

## Change history

| Date | Change |
|---|---|
| 2026-12-22 | Drafted after reading the trim drag, `ripple.ts` and the clip schema |
| 2026-12-22 | `ui-ux-reviewer` findings applied (§5) |
| 2026-12-22 | Approved by the owner: end edge only, Cmd+drag and the menu item, e2e runs for this task |
