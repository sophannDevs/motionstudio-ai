# UI proposal · filter and search tracks in the timeline (DEV-195, TIME-11)

Written for the project owner. It adds a filter the approved design does not contain. It changes nothing under `design/`.

- **Status:** APPROVED by the owner, 2026-12-22, **after the build** ("approve DEV-195, commit only its changes and push", answering the question that listed the five choices below; recommended answers). The owner had said "approved and finish DEV-195" before this proposal was written · **Date:** 2026-12-22 · **Task:** [DEV-195](DEV-195.md) · **Plan:** [P12_SLICE5_PLAN.md](P12_SLICE5_PLAN.md) (approved 2026-12-22; filter scope was answer 6).
- **Source of truth:** there is none. No design screenshot or `design/docs/INTERACTION_SPEC.md` passage shows a timeline filter. The comparison is against the timeline **as built** (`app/src/renderer/features/editor/Timeline.tsx`) and the name search of the Layers panel (`LayersPanel.tsx`).

## 1. What is added

A name box and a type list above the timeline's row headers. Rows that do not match are not shown. Nothing in the project changes.

## 2. Placement

The ruler's left cell (200 px wide, 39 px inside its border) stands above the row headers and holds only the text "4 tracks · 1 scene" today. It takes a 13 px status line and a line of 26 px controls (the small control size, `design/assets/tokens/design-tokens.json` `controlSizes.sm`), so no row of the timeline is lost:

```text
| 4 tracks · 1 scene               |  ruler …
| [Filter tracks       ] [All   v] |
```

While a filter is on:

```text
| 3 filtered out · 1 selected      |  ruler …
| [desk          ] [All   v] [×]   |
```

- The name box is a search field named "Filter tracks" (placeholder the same), as "Filter layers" in the Layers panel. Its built-in clear cross is hidden, so there is one clear control.
- The type list has the accessible name "Track type": **All**, **Layers** (background, object, character, text), **Groups**, **Audio**, **Camera**. It is the app's `Select`, with a new compact 26 px size.
- The × is named "Clear track filter" and appears only while a filter is on.
- "Filtered out", not "hidden": in this app "hidden" means a layer's visibility.
- The focus ring of these controls is drawn inside them, so that it does not cover the status line.
- Dope sheet view only. The Curves view has no rows; the filter is kept while you look at curves.

## 3. Behaviour

| Rule | Choice |
|---|---|
| Name match | The row's name contains the text, ignoring case and the spaces around it, as the Layers panel does. Audio tracks match on their track name |
| Name and type | Both must match |
| Nesting | A matching layer is shown even when its group does not match, and keeps its indent. A group's children are not shown only because the group matches |
| Part and swap rows | Follow their character layer: they show when it shows, whatever their own names (this reads TIME-11 criterion 1 as about tracks, not their sub-rows) |
| Count | Rows filtered out: layer rows and audio tracks. "Selected" counts filtered-out tracks that hold a selected layer, clip, key or audio track |
| Selection | Unchanged by the filter. Delete, Ripple delete, copy, nudge and the other actions act on the selection as before, **including rows that are hidden**. The cell says how many hidden rows hold a selection |
| No match | "No tracks match." with a **Clear filter** button where the rows were. The "No tracks yet" hint of an empty project is not shown while a filter is on |
| Clearing | The × button, the empty-state button, or Esc in the name box. × and the empty-state button reset the name and the type, and move focus to the name box (the button pressed disappears); Esc clears the name only. No new shortcut |
| Lifetime | Editor view state: not saved, not an undo step, cleared when a project is closed or another is opened |
| Reorder by dragging | **Off while a filter is on** (a blank space keeps the grip's width, with the tooltip "Clear the filter to reorder by dragging"), because the landing place could be a hidden row. The reorder shortcuts and the Layers panel still reorder |
| Unchanged | Snapping still snaps to clips on hidden rows; solo still counts hidden audio tracks; the ruler, range and playhead |

**A new layer that does not match** is added as usual and counted as hidden.

## 4. Keyboard and accessibility

- The name box, the type list and both clear buttons are in the tab order, before the track rows.
- Keys typed in the name box or the type list do not act on layers or playback: the shortcut dispatcher already ignores typing targets. A test checks Delete, Space and Mod+D.
- A polite live region that is always present says how many tracks are shown, how many filtered-out tracks hold a selection, when none match and, after clearing, that all are shown.
- Screen-reader behaviour is not tested with a real screen reader.

## 5. Not in this proposal

Saving the filter, filtering the Layers panel or the canvas, "select all matches", a shortcut to focus the box. Also not changed: when the timeline is scrolled sideways, the playhead line can paint over the left column, as it already does over the row headers today (from the code; not observed).

## Questions for the owner

Recommended answers are first; the build follows them.

1. **Place:** in the ruler's left cell (recommended, no lost row), or a row of its own under the toolbar.
2. **Hidden selected rows:** actions still act on them and the status line says so (recommended, TIME-11 criterion 3), or filtering a row out deselects it.
3. **A matching layer without its group** (recommended), or also show its parent groups.
4. **Drag to reorder is off while filtering** (recommended), or it works and skips over hidden rows as the Layers panel does.
5. **A shown character keeps all its part and swap rows,** whatever their names (recommended; reads TIME-11 criterion 1 as about tracks), or those rows are filtered by name too.

## Change history

| Date | Change |
|---|---|
| 2026-12-22 | Drafted for DEV-195 |
| 2026-12-22 | Reviewed by `ui-ux-reviewer` before code; applied: line heights and control sizes, one labelled clear button, focus after clearing, the live region, "filtered out" wording, empty states, the grip's space, the field name |
| 2026-12-22 | Built; question 5 added after the `qa-engineer` review; still not approved as a document |
| 2026-12-22 | Result review: focus ring drawn inside the controls; Korean names normalised for matching |
| 2026-12-22 | Approved by the owner after the build, with the recommended answers |
