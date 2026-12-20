# UI proposal · ripple delete and close gap (DEV-192, TIME-09)

Written for the project owner, who approves this proposal before any code. It adds two timeline actions the approved design does not contain. It changes nothing under `design/`, and no application code, test or schema has been changed.

- **Status:** APPROVED by the owner, 2026-12-20 ("approve the DEV-192 UI proposal with the recommended answers", questions 1 to 9; question 9 is answered for the e2e run when it is ready). Reviewed by `ui-ux-reviewer` on 2026-12-20 (changes applied, §7) · **Date:** 2026-12-20 · **Task:** [DEV-192](DEV-192.md) · **Plan:** [P12_SLICE4_PLAN.md](P12_SLICE4_PLAN.md) (approved 2026-12-20; the ripple scope, no shortcut and this proposal were answers 4, 5 and 8).
- **Source of truth:** there is none for these actions. `design/docs/INTERACTION_SPEC.md` §2 and `design/screenshots/` show Split, Delete, Snap and the range tools in the timeline toolbar and no ripple edit; the spec's production note lists "ripple/roll edits" as work to build, without a design (`INTERACTION_SPEC.md:152`), so the feature is endorsed but unspecified. So the comparison below is against the **timeline toolbar as built** (`Timeline.tsx`, the toolbar at the top of the section) and the design tokens.
- **Built already (planned in DEV-192):** nothing. This proposal fixes the rules before `ripple.ts` is written.

## 1. What exists, and what is added

| Today (production) | Added by DEV-192 |
|---|---|
| Delete removes the selected clips and leaves a gap (`deleteAny`) | **Ripple delete:** removes the selected clips and moves each later clip **on the same track** earlier by the removed length |
| A gap between clips stays until clips are dragged by hand | **Close gap:** with the playhead inside a gap on a selected track, moves the later clips of that track earlier so the next clip meets the previous one |
| Overlaps, a start before 0 and an end past the project are refused (`spanProblem`) | The same check runs on every ripple; nothing new can overlap |

**What does not move.** Only clips of the same track move. **Keys, audio clips and other tracks stay where they are.** A layer's keys sit at absolute times, so after a ripple the layer's motion can be off its new span; the actions say so in their help text and in their result message. The existing key tools (Scale time, Paste, the keys' own drag) move keys when that is wanted.

## 2. Placement

The timeline toolbar is 36 px high. The proposal adds **two text buttons** right after Delete, in the Dope sheet view only (the Curves view hides the clips):

```text
Timeline tools:  [split][delete] [Ripple delete][Close gap] [key]  Snap | [in][out][clear] range…      [ Dope sheet | Curves ]
```

- **Text, not icons.** The design's icon set has no ripple or gap icon, and adding one is a design-asset change. The buttons use the same style as **Fit** in the Curves toolbar: `h-28`, `rounded-md`, `px-8`, `text-label`, `text-fg-2`, `hover:bg-raised`, `whitespace-nowrap`, `shrink-0`. [A]
- **The range label yields first.** Its text already truncates (`min-w-0 truncate`), so a narrow window shortens "Range …" before it pushes the buttons out. The two buttons add about 190 px of text to 14 controls that stand there today, and they are the first text-only controls on the toolbar's left (Snap has an icon), a small visual change for you to judge. The Dope sheet | Curves toggle and the new buttons never wrap. Not yet measured at the editor's minimum window width; the build checks it and the result is reported.
- **Always enabled in the Dope sheet view,** like Split: a press with nothing to act on says why in a message and changes nothing. A disabled button cannot show its reason, so it is not used. [A]
- **Edit menu:** "Ripple delete 2 clips" appears while layer clips are selected, and "Close gap" appears while the playhead is inside a gap that can close on a selected track, as the key and pose items appear only when they apply. No shortcut. [A]
- **Focus:** the buttons are in the toolbar's tab order after Delete. After a press, focus stays on the button (it is not removed with the clips; the build verifies that focus does not fall to the page body).
- **Names and help:** the visible text is "Ripple delete" and "Close gap". Titles: "Ripple delete: delete the selected clips and move the later clips on the same track earlier. Keys and audio do not move." and "Close gap: move the later clips on the selected track earlier to meet the previous clip. Keys and audio do not move."

## 3. Behaviour

**Ripple delete**
- Acts on the selected **layer clips** (`editor().clips`). Several clips on several tracks: each track ripples on its own. Selected keys are left alone (unlike Delete, where keys come first): pressing Ripple delete is an explicit request for clips.
- A later clip moves earlier by the total length of the deleted clips that start before it on its track. Gaps that were already there stay.
- Two clips deleted from one track move a later clip by the sum of their lengths. Nothing to move after the deleted clips is **not** a refusal: it deletes, as Delete does, and the message says "no later clips to move".
- The in/out range and other tracks do not move.
- One undo step. Selection after: the clips selection is cleared (as Delete).
- **All or nothing:** if any selected clip is on a locked layer, nothing at all changes and the lock message is shown, as Delete does.
- **Refused, with a message and no change:** no clip selected ("Select a clip to ripple delete."); a locked layer, itself or inside a locked group (the existing lock message); audio clips selected ("Ripple delete works on layer clips; audio clips do not move."). If a layer clip and an audio clip are both selected, the audio rule applies first, as Delete does today.

**Close gap**
- Acts on each **candidate layer**: the selected layers **and the layers of the selected clips**. A candidate is acted on when the playhead is **inside a gap** on it: not over a clip (a clip covers its start up to, not including, its end, as `clipAt` does) and with a later clip on that track. So the gap is `[end of the previous clip, start of the next clip)`, or from 0 when there is no previous clip; a playhead exactly at a clip's end is in the gap, and exactly at a clip's start is on the clip.
- The next clip and every later clip on that track move earlier by the gap's length. A gap before the first clip closes to 0. [A]
- Candidates with no gap at the playhead or no later clip are skipped and counted in the message ("2 tracks skipped"). **A locked candidate refuses the whole action** with the lock message, as every other clip action does. If none can act, the action is refused: "Put the playhead in a gap on a selected track."
- One undo step.

**Result message (a toast, as Delete's):** "Ripple deleted 2 clips" or "Closed a gap of 12 frames on “desk”" (the length in frames, since a gap can be under a second), with the detail "Later clips on the same track moved earlier. Keys and audio did not move." The result **and every refusal** are also announced to a screen reader through the editor's announcer (`editor().announce`, as `splitAtPlayhead` does); the shared `say` helper only shows a toast, so the build adds the announcement.

**Undo names (the Edit menu and the toast's Undo):** they begin with the action and name the target, as the existing commands do: "Ripple delete clip of “desk”", "Ripple delete 3 clips", "Close gap on “desk”", "Close gap on 2 tracks". [A]

## 4. States

| State | Behaviour |
|---|---|
| No project, or the Curves view | The buttons are not shown (Curves) or the editor is not open |
| No clip selected, press Ripple delete | Message "Select a clip to ripple delete."; nothing changes |
| Locked layer | The lock message the other clip actions use; nothing changes |
| Playhead over a clip, press Close gap | Message "Put the playhead in a gap on a selected track."; nothing changes |
| No layer and no clip selected, press Close gap | Message "Select a track to close a gap on." |
| Only a clip selected, press Close gap | Acts on that clip's track |
| Keys also selected, press Ripple delete | The keys are untouched; the clips ripple |
| Playback running | The press pauses nothing; the action reads the playhead's current tick, as Split does |
| A very long track | The work is one pass over that track's clips; bounded by the clips that exist |

## 5. Accessibility

- Every action is a button with a text name, reachable by Tab and operable with Enter and Space, and an Edit menu item. There is no pointer-only path (WCAG 2.5.7).
- The result and each refusal are announced (`editor().announce`) and shown as a message.
- **Contrast and size:** the same tokens as the Fit button; 28 px high. Contrast is measured in the build, not by eye.
- A screen reader and Khmer and Korean labels are **not** verified and will be reported as such.

## 6. Not in this proposal

A shortcut (your answer 5 to the plan), a Ripple on/off mode (the design's production note hints at one), keeping the buttons in the Curves view (the clips are not drawn there).

## 7. Review applied (2026-12-20)

`ui-ux-reviewer`, interpretation not observed evidence. Applied: the gap's edges (`clipAt`'s start-inclusive rule); Close gap also uses the layers of selected clips; a locked layer refuses the whole action; selected keys and a mixed selection; the in/out range and the sum of two deleted clips; gap length in frames; refusals announced, not only toasted; focus after the action; the crowding and first-text-controls notes. Left to measure in the build: the toolbar at the minimum window width and the buttons' contrast.

Original list of what is not in this proposal:

Moving keys or audio with the clips, ripple trim, a ripple on/off mode, a shortcut, an icon, markers and regions, a ripple that crosses tracks.

## Questions for the owner

Recommended answers are first.

1. **Approve this proposal?** Code starts only after your approval.
2. **Text buttons** "Ripple delete" and "Close gap" after Delete in the Dope sheet view (recommended), or icons (needs two new icons in the design's icon set, a design change).
3. **Always enabled, with the reason on press** (recommended, as Split), or disabled with a tooltip.
4. **A gap before the first clip closes to 0** (recommended), or Close gap works only between two clips.
5. **Undo names that start with the action and name the target,** such as "Ripple delete 3 clips" (recommended). The criteria say the step is "named Ripple delete"; this reads it as "begins with".
6. **Edit menu items appear only when they apply** (recommended), or always show with a "nothing to do" state.
7. **A locked track refuses the whole Close gap** (recommended, as every clip action), or it skips locked tracks and acts on the rest.
8. **The buttons stay out of the Curves view** (recommended; the clips are not drawn there), or they show in both views.
9. **An e2e run** of the Phase 12 file with a new ripple case when the task is ready, as for DEV-190 (it opens the app window and needs your approval then).

## Change history

| Date | Change |
|---|---|
| 2026-12-20 | Drafted for DEV-192 |
| 2026-12-20 | Reviewed by `ui-ux-reviewer`; changes applied (§7) |
| 2026-12-20 | Approved by the owner with the recommended answers |
| 2026-12-20 | Built; the result review changed the Edit menu to count layer clips only |
