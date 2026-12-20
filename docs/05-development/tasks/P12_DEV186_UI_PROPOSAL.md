# UI proposal · six more motion presets (DEV-186, ANIM-10)

Written for the project owner, who approves this proposal, and the design decision it needs, before any code. It adds motions and a filter the approved design does not show. It changes nothing under `design/prototype/`, and no application code, test or schema has been changed.

- **Status:** DRAFT, reviewed by `ui-ux-reviewer` on 2026-12-20 (applied). **APPROVED by the owner, 2026-12-20** ("approve the proposal with the recommended answers"): answers 1 to 6 as recommended; DD-29 added · **Date:** 2026-12-20 · **Task:** [DEV-186](DEV-186.md) · **Plan:** [P12_SLICE2_PLAN.md](P12_SLICE2_PLAN.md) (the preset table, answer 7 approved with the recommended values)
- **Source of truth:** `design/docs/DESIGN_DECISIONS.md` DD-21 (a preset bakes editable keys) and DD-22 (the Motion tab shows only the three presets that apply to every layer); `docs/04-engines/ANIMATION_ENGINE.md` §8; the Library's Motion tab and the editor's preset buttons as built in M8 (`MotionLibrary.tsx`, `PresetSection.tsx`). The design's Motion tab (`design/screenshots/library-motion.png`) shows the design's own 18 motions. **None of the six new ones is in it, so there is no picture to compare**; the comparison is against the built M8 screens.

## 1. What exists, and what is added

| Today (M8) | Added by DEV-186 |
|---|---|
| Three presets: Slide in (Entrance), Fade out (Exit), Bounce (Custom motion) | Six more: Fade in, Pop in (Entrance); Spin, Pulse, Shake, Float (a new **Emphasis** category) |
| Library filters: All motions, Entrance, Exit, Custom motion | One more filter, **Emphasis**, between Exit and Custom motion |
| A preset keys position and opacity | A preset may also key scale and rotation, so the preset table gains two kinds of key |
| Settings: speed, loops (Bounce only), direction of travel (four buttons, always shown) | Same settings; the direction group is shown only when the preset uses it, and Spin names its directions as turns |
| Inspector: three preset buttons in a three-column grid | Nine buttons in the same grid (three rows) |

Nothing is saved except ordinary keys (DD-21); the saved file and the schema do not change.

## 2. The six presets (all values are **[A]**, from the approved plan)

| Preset | Category | Length at 1× | Keys (u: value) | Keys these properties | Settings |
|---|---|---|---|---|---|
| Fade in | Entrance | 0.5 s | 0: opacity ×0, ease-out · 1: ×1 | opacity | speed |
| Pop in | Entrance | 0.5 s | 0: scale ×0.6, opacity ×0, ease-out · 0.6: scale ×1.08, opacity ×1, ease-in-out · 1: scale ×1, opacity ×1 | scaleX, scaleY, opacity | speed |
| Spin | Emphasis | 1.0 s per cycle | 0: as placed · 1: +360°, linear. Each cycle adds another 360°, so loops keep turning | rotation | speed, loops 1 to 10, direction of turn |
| Pulse | Emphasis | 0.8 s per cycle | 0: ×1 · 0.5: ×1.1, ease-in-out · 1: ×1 | scaleX, scaleY | speed, loops 1 to 10 |
| Shake | Emphasis | 0.5 s per cycle | 0, +3 %, −3 %, +2 %, −2 %, 0 of the layer's size along the direction, at u 0, 0.2, 0.4, 0.6, 0.8, 1, linear. **No random numbers**; the result is the same every time | position | speed, loops 1 to 10, direction |
| Float | Emphasis | 2.0 s per cycle | 0: as placed · 0.5: 5 % of the size along the direction, ease-in-out · 1: as placed | position | speed, loops 1 to 10, direction |

Rules shared with the three existing presets (ANIMATION_ENGINE §8): the keys start at the playhead on the frame grid; values are relative to the layer at the playhead, read without the keys being replaced, so applying a preset again at the same playhead gives the same keys; keys of the same properties inside the range are replaced and others are kept; one undo step, named "Apply {preset} to “{layer}”"; the camera and locked layers are refused.

New relative rules, all following the opacity rule already in use:
- **Scale** is the layer's scale at the playhead multiplied by the preset's factor, clamped to 0.01 to 10 (the property's limits).
- **Rotation** is the layer's rotation at the playhead plus the preset's degrees. Spin's direction: Right turns clockwise (+), Left counter-clockwise (−).
- **Defaults:** Shake travels right, Float up (as Bounce does), Spin clockwise. Spin accepts only Left and Right; an Up or Down setting is replaced by the default.
- **Spin ends rotated by a whole number of turns.** It looks like where it started but is stored as 360° more per turn (0°, 360°, 720° …). Applying Spin again at the same playhead gives the same keys, as for every preset (the layer's rotation is read without the keys being replaced). Applying it at a later playhead, after the first range, starts from the rotation the layer holds there, so it turns on from 360°.
- **Join rule (all looping presets):** the last key of a cycle is the first key of the next, so they share one key. Keys written: Shake 5 per loop + 1, Float and Pulse 2 per loop + 1, Spin 1 per loop + 1; at 10 loops that is 51, 21 and 11 keys on one property, and twice that for Pulse's two scale tracks.
- **Short cycles:** keys are snapped to the frame grid and, if two ever land on one frame, the later one replaces the earlier (the guard that already exists). With the project's frame rates (24 to 60 fps) this cannot happen for these six: the closest keys are Shake's, 0.1 s ÷ speed apart, at least 1.2 frames at 2× and 24 fps. The review found the case in the draft; the arithmetic shows it does not occur, and a test pins it.

## 3. Placement and wording

**Library, Motion tab.** The category list becomes: All motions (9) · Entrance (3) · Exit (1) · **Emphasis (4)** · Custom motion (1). Cards, the details panel, the preview, and "Apply in editor to selected layer" are unchanged. Spin, Pulse, Shake and Float show the existing **Loop** badge and the cycle length. The footnote ("Motions for rigged characters and sprites come later.") stays.

**The settings group** changes only in which controls it shows:

| Preset | Speed | Loops | Direction group |
|---|---|---|---|
| Fade in, Pop in | yes | no | none (nothing travels) |
| Pulse | yes | yes | none |
| Spin | yes | yes | "Direction of turn": **Clockwise**, **Counter-clockwise** (kept as Right and Left) |
| Shake, Float | yes | yes | "Direction of travel": Left, Right, Up, Down (as now) |
| Slide in, Fade out, Bounce | unchanged | unchanged | unchanged |

**Review text** (the sentence before Apply and in the buttons' tooltips) names the properties: "Adds keys from the playhead for 0.5 s, replacing keys of scale and opacity in that range." Words: X position, Y position, opacity, scale, rotation.

**Preview.** The details panel's preview box (56 × 36 px, in a 120 px tall area that clips what leaves it) already animates from the same key table. It gains scale and rotation: each key becomes `translate(...) scale(...) rotate(...)`, with Spin's sign taken from its direction. For Spin the preview shows one 360° turn repeated, which looks the same as the baked keys. Shake and Float move only 3 to 5 % of the layer's size, under 2 px in the box, which cannot be seen; so the table gives the preview a **gain of 4 for these two** and the details panel says "The preview shows the movement larger than it will be." Rotation and the 1.08× scale fit inside the area. The preview still runs only when asked (the Play button), so nothing moves unbidden; this covers reduced-motion settings as today.

**Inspector, preset buttons.** The three-column grid holds nine buttons in three rows. Order (answer 1): the three existing first, then the six, so the buttons people know stay where they are.

```text
Animation presets                        Motion library
[ Slide in ] [ Fade out ] [ Bounce  ]
[ Fade in  ] [ Pop in   ] [ Spin    ]
[ Pulse    ] [ Shake    ] [ Float   ]
Adds editable keys from the playhead and replaces keys of the
same properties in that range. Undo removes them in one step.
```

Each button keeps the icon, name and "0.5s" or "0.8s · loop" line, its accessible name "Apply {preset} at the playhead", and the locked tooltip. Six more buttons add roughly 100 px of height to the Inspector (an estimate, not measured). The design's Inspector shows its preset buttons in four columns; the built one already uses three (M8), so each button is about 85 px wide and the longest names ("Fade out", "Slide in") fit.

## 4. Behaviour

- **Keys are written from the same table** as the preview (ANIM-10 AC6): one `MOTION_PRESETS` entry per preset, read by the baker, the preview, the review text and the buttons.
- **Replacing:** a preset that keys scale replaces scaleX and scaleY keys in its range; one that keys rotation replaces rotation keys. Pop in therefore also replaces opacity keys, as Slide in does.
- **Cap:** at most 10 loops (the key counts are in §2).
- **Limits:** scale is clamped to 0.01 to 10, so Pulse or Pop in on a layer already near 10 flattens at the limit; the app has no negative scale, so a flipped layer is not a case. Opacity stays 0 to 1.
- **Refusals** are the same messages as today: no layer, the camera, a locked layer.
- **The first key holds before the playhead.** After Fade in and Pop in the layer is hidden until the playhead, as after Slide in.

## 5. Keyboard and screen readers

No new control types. The new filter is a button in the same list (`aria-current`). The Spin direction buttons are `aria-pressed` buttons in a group whose one name is "Direction of turn" (no second copy in the text). A direction group that does not apply is not rendered, so it is not in the tab order. Each Inspector button keeps its accessible name, tooltip and description note. The preview stays `aria-hidden`; the summary text carries the same information.

## 6. Differences from the design (for approval)

| Design | Proposal | Why |
|---|---|---|
| The Motion tab lists the design's 18 motions; M8 showed three (DD-22) | Nine are shown; six are new and are not in the design | They apply to every layer kind and need no rig. The design's other 15 stay out (they need a rig or a sprite) |
| Categories: All, Entrance, Exit, Custom motion (M8) | A fourth filter, **Emphasis** | Spin, Pulse, Shake and Float are neither entrance nor exit |
| One direction group for every preset | Hidden when unused; Spin names turns | A control that does nothing misleads |

## 7. Design decision to add on approval (DD-29)

> **DD-29 · Six more motion presets, post-MVP (Phase 12).** The Library's Motion tab and the editor's preset buttons list nine presets: the three of DD-22 and Fade in, Pop in, Spin, Pulse, Shake and Float, which apply to every layer kind and bake editable keys as DD-21 says. The Library gains an Emphasis category. They are new motions, not among the prototype's 18; `design/prototype/` and its screenshots are unchanged. The other 15 motions stay out (they need a rig or a sprite). Answers: ANIM-10.

It goes into `design/docs/DESIGN_DECISIONS.md` (a new section dated 2026-12-20) only after you approve this proposal. That file is not the prototype; the prototype and the audit report stay untouched.

## 8. Verification plan

- Unit tests: each preset's keys per property, speed, loops (Spin accumulates turns), direction, the same keys on a second apply, values inside limits (scale 0.01 to 10, opacity 0 to 1), the camera and locked layers refused, one undo step with the preset's name, redo, a valid project, ordinary keys only.
- A test that the Library preview frames and the baked keys come from the same table (one key list per preset).
- Dom tests: the Emphasis filter and counts, the settings shown per preset, the nine Inspector buttons, the review text.
- Not run without your approval: the e2e suite (opens the window). Not verifiable here: a real pointer, a screen reader, contrast, how the preview looks, button wrapping in Khmer and Korean. The design's own screenshots cannot be compared (§ top).

## Needs approval

Recommended answers are first.

1. **Order of the nine buttons and cards:** the three existing first, then the six (recommended), or grouped by category (Entrance, Exit, Emphasis, Custom).
2. **Category:** a new **Emphasis** filter for Spin, Pulse, Shake and Float (recommended), or put them under Custom motion with Bounce.
3. **Direction group:** hidden when a preset does not travel, and Spin shows Clockwise and Counter-clockwise (recommended), or always show the four direction buttons.
4. **Defaults:** Shake travels right, Float up, Spin clockwise (recommended).
5. **The [A] numbers** in §2 (lengths, factors, percentages, the Shake pattern, the preview gain of 4 for Shake and Float), and the frame-snapping rule for short cycles.
6. **DD-29** as worded in §7, added on approval.

## Change history

| Date | Change |
|---|---|
| 2026-12-20 | Drafted for DEV-186 |
| 2026-12-20 | `ui-ux-reviewer` applied: short-cycle snapping rule, Spin default and directions, the join rule and key counts, Spin's second apply, the preview gain and clipping, limits, the grid difference, accessibility; the Spin question became a rule |
| 2026-12-20 | Approved by the owner with the recommended answers; DD-29 added |
| 2026-12-20 | Short-cycle rule corrected during the build: no collision is possible at 24 to 60 fps (1.2 frames at the closest) |
