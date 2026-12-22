# UI proposal · Cut out, gestures and character packages (Phase 14, slice 1)

Written for the project owner, who approves this proposal before any code. It adapts the approved Cutout tab of Character Studio and adds part cutting. It changes nothing under `design/`, and no application code has been changed.

- **Status:** APPROVED by the owner, 2026-12-23, with the recommended answer to each question in §10; recorded as DD-33 · **Date:** 2026-12-23 · **Plan:** [P14_SLICE1_PLAN.md](P14_SLICE1_PLAN.md) (proposed DEV-211 to DEV-213).
- **Source of truth:** SCR-04; `design/docs/INTERACTION_SPEC.md` §5.2 and §5.3; screenshot `design/screenshots/1440x900/characters-cutout.png`. The built screen follows the reduced Character Studio (DD-20).
- **Reviewed by:** no agent.

## 1. Shape

A new **Cut out** tab between Overview and Body parts. It keeps the approved layout: a toolbar on top, the drawing in the middle, settings on the right, and preview background and zoom below. Same controls and colours as the rest of the app.

```text
Alex  [Cut-out]   Overview  [Cut out]  Body parts  Rigging  Expressions
┌ 1 Frame › 2 Cut › 3 Joints › 4 Try a pose ─────────────── Undo  Redo ┐
│ Lasso  Polygon │ Erase  Restore  Paint ■ │ Clear background │ Pan    │
│ Size ──●── 24 px                                                     │
├───────────────────────────────────────────────┬──────────────────────┤
│                                               │ Parts                │
│                 the drawing                   │  ◉ Head        👁    │
│          (other parts are dimmed)             │  ○ Left arm    👁    │
│                                               │  ○ Body        👁    │
│                                               │ ──────────────────── │
│                                               │ Name  [Left arm   ]  │
│                                               │ Hangs from [Body ▾]  │
├───────────────────────────────────────────────┤ [Back] [Forward]     │
│ Preview on ▦ □ ■   Zoom − 100% +  Fit         │ [Merge into parent]  │
└───────────────────────────────────────────────┴──────────────────────┘
  Not applied: 3 changes. A crash loses them.      [Discard]  [Apply]
```

The four steps are views of the same work. You can go back at any time.

## 2. The steps

| Step | What you do | What the app does |
|---|---|---|
| **1 Frame** | Adjust a box around the character | Sets the box itself for a transparent PNG. Explains that empty margins make characters small in scenes |
| **2 Cut** | Outline a part and name it; refine with brushes | Moves those pixels from the selected part to the new one |
| **3 Joints** | Click where each part turns; set its parent; choose the overlap size | Builds the rig. Parts without a joint are listed |
| **4 Try a pose** | Move a slider per part, or choose Arms up or Arms out | Shows the result live. Saves nothing |

- **Names:** suggestions such as Head, Left arm, Left forearm, Left leg and Mouth, or your own. Left and right mean the character's own.
- **Clear background** works by clicking a plain background, with a tolerance setting. For a busy background the screen says it must be erased by hand.
- **Paint** picks its colour from the drawing. Painted areas are shown with a tint when "Show painted" is on.
- **Framing is fixed after the first Apply.** To frame again, start a new character from the original image.

## 3. Mouth

On the Expressions tab, an empty mouth set offers **Make from the drawing**:
1. Choose the part you cut as the mouth. It becomes **Rest**.
2. Choose the open shape: **Simple open mouth** or **Choose image…**
3. Drag and size it on the face, then **Create mouth set**.

A note says: "Approximate talking movement, not lip sync."

## 4. Gestures

In the editor, the inspector of a cut-out character gets a **Gestures** section:

```text
Gestures            [Wave] [Point] [Talk]
Arm      [Right arm ▾]     Forearm [None ▾]
Raise    [Outward | Inward]
Speed ──●── 1×      Repeats [ 3 ]
[Add at playhead]
```

- Talk shows only Length, and needs a mouth set with a rest and an open shape. Otherwise it is disabled with that reason.
- After adding: "Wave added to Alex", with Undo. If a limit held the arm back, the message says so.

## 5. Packages

- **Overview:** an **Export character…** button. It asks for an optional note on source and rights, then a location.
- **Character list:** an **Import…** button beside "+ New".
- After import: the new character is selected. After a refusal: the reason, and nothing is added.

## 6. States

| State | What you see |
|---|---|
| Static character | The tab opens at Frame. The first Apply makes it a cut-out, and the screen says so |
| Cut-out made from separate images, such as the sample cast | "This character was built from separate images, so there is no single drawing to cut." with "New character from an image" |
| Source image missing | The reason, with a link to the Library to relink it |
| A part with no pixels | Apply disabled: "Left arm is empty. Cut it again or remove it." |
| Parts without a joint | Apply is allowed. They turn about their centre, and a warning lists them |
| Applying | A busy button; the tools are disabled |
| Apply failed | The reason. Your unapplied work stays |
| Leaving with changes | "Leave Cut out?" with **Stay** focused |

## 7. Keyboard and accessibility

- E Erase, R Restore, H Pan, `[` and `]` for size, as in the approved design. New: C Lasso, P Polygon, B Paint. Lasso is not L, because L already toggles loop playback in the whole app.
- Undo and Redo act on this tool while it is open.
- Polygon points and joints can be placed and nudged with the arrow keys. **Lasso and brushes need a pointer;** Polygon is the keyboard way to cut.
- Every tool has a name and a tooltip. Messages are announced.

## 8. Differences from the approved design

| Design | Proposed | Why |
|---|---|---|
| "Appearance · Cutout" | "Cut out" | It now cuts parts as well as the background |
| Model, Run on, Run again, quality card, Auto-detect | Left out | No model in this slice |
| Edge refine, Feather | Left out | They refine a model's result |
| Before and after slider | Left out; parts can be shown or hidden | Less to build first |
| "Export transparent PNG" | Left out | The package covers reuse |
| Bones and Auto-rig in Rigging | Joints on parts | The part tree is the skeleton (DEC-053) |
| No part cutting | Lasso and Polygon | New: nothing in the design covers it |
| No gestures or packages | Sections 4 and 5 | New |

## 9. Proposed design decision (recorded as DD-33 on approval)

> **Cut out by hand (Phase 14).** Character Studio gets a Cut out tab that frames one drawing, cuts it into parts, places joints and tries poses, with no AI model. Model controls stay out until a background model passes its gate. The editor's inspector gets Wave, Point and Talk for cut-out characters, and characters can be exported and imported as packages.

## 10. Questions for the owner

Recommended answers are first.

1. **Tab name "Cut out"** (recommended), or keep "Appearance · Cutout".
2. **Four steps in one tab** (recommended), or a separate full-screen wizard.
3. **Gestures in the editor's inspector** (recommended), or in the motion library beside the presets.

---

## Change history

| Date | Change |
|---|---|
| 2026-12-23 | Created, awaiting the owner's approval |
| 2026-12-23 | Before approval: Lasso key changed from L to C, because L toggles loop playback. Approved by the owner; DD-33 added |
