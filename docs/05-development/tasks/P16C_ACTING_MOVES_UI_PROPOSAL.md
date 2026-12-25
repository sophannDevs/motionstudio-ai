# UI proposal · Acting moves in the Gestures section

Written for the project owner, who approves this proposal before any code. It extends one section of the editor's right panel. It changes nothing under `design/`, and no application code has been changed.

- **Status:** APPROVED by the owner, 2026-12-25 ("Approve as recommended"), recorded as DD-37. The parts for walking with legs belong to DEV-267, which is not approved · **Date:** 2026-12-25 · **Plan:** [P16C_ACTING_MOVES_PLAN.md](P16C_ACTING_MOVES_PLAN.md) ([DEV-262](DEV-262.md), and the proposed DEV-267).
- **Source of truth:** SCR-08 and the Gestures section that you approved with DD-33. Same controls, colours and wording style.

## 1. The section

Shown where Gestures is today: one cut-out character selected in the editor. The heading stays **Gestures**. Three buttons become six.

```text
GESTURES
[ Wave  ] [ Point   ] [ Talk ]
[ Blink ] [ Breathe ] [ Walk ]
…choices for the pressed button…
[ Add at playhead ]
Adds editable keys from the playhead. …
```

**Wave and Talk do not change.** As today, each label stands above its list. The panel is narrow (280 to 330 px by default), so the columns for slider names and values get wider, and "12.4 s" or "1000 px" must fit on one line.

## 2. Point

```text
Arm, Forearm, Raise        as today
Arm height
[ Level                  ▾ ]    Low · Level · High
Afterwards
[ Lower again            ▾ ]    Lower again · Stay up
Hold    ──●────────   1.5 s     only with "Lower again"
Speed   ────●──────      1×
```

Today Point always goes to Level and stays up. "Level" with "Stay up" still does exactly that.

## 3. Blink

```text
Picture set
[ Expressions · Face        ▾ ]    set, then the part that shows it
Eyes closed
[ Sad · eyes-closed.png     ▾ ]
Half closed
[ None                      ▾ ]
☐ This set shows only the eyes
Length  ──────────●  12.4 s
Blinks every 2.5 to 5 s, only over “Neutral”.
```

| Item | Behaviour |
|---|---|
| Picture set | Every set of the character except mouths. A set with an eyes-closed picture comes first |
| Eyes closed, Half closed | Chosen already when a name or file name says so. "Half" is looked for first, so "half-closed" is never taken as closed. Otherwise the list says "Choose…" |
| File name | Shown, because the app names expressions by the order of picking |
| This set shows only the eyes | Off at first. When on, it blinks over every picture, for example sad eyes, and the last line changes to "over every picture" |

## 4. Breathe

```text
Strength  ──●────────  0.8 %
Speed     ────●──────     1×
Length    ──────────●  12.4 s
```

## 5. Walk

**With pictures (DEV-262)**

```text
Picture set
[ Poses · Body              ▾ ]
☑ 1  dara-walk-a
☑ 2  dara-walk-b
☐    dara-blink
Towards
[ Right                     ▾ ]
Distance     ────●────  1000 px
Step length  ────●────   240 px
Speed        ────●────       1×
4 steps, 2 s. The feet slide a little.
Draw the character facing the way it walks:
the app cannot mirror it.
```

One picture per line, numbered in the order that you tick them. A long name is cut, and the full name shows when you point at it. The steps are made a little longer or shorter so that whole steps fill the distance.

**With legs (DEV-267, only if you approve it later)**

```text
Walk with
[ Legs                      ▾ ]    Legs · Pictures
Left leg
[ Left leg                  ▾ ]
Left lower leg
[ None                      ▾ ]    only if a part hangs from the leg
Right leg, Right lower leg  the same
Towards, Distance, Speed    as above
Swing the arms
[ Both                      ▾ ]    Both · Left · Right · None
Left arm, Right arm
```

"Walk with" appears only with DEV-267. The legs are chosen already when the part names say so; otherwise the lists say "Choose…". The last line names the arms that were found.

## 6. Ranges and defaults

Starting values [A], tuned while building.

| Choice | Default | Range |
|---|---|---|
| Speed | 1× | As today for gestures |
| Hold | 1.5 s | 0 to 10 s |
| Length (Blink, Breathe) | To the end of the clip | 1 s to the end of the clip |
| Strength | 0.8 % | 0.4 to 2 % |
| Distance | Half of the canvas width | 50 px to twice the canvas width; with legs, also at most 24 steps |
| Step length (pictures) | 0.3 of the character's height | 50 px to the character's height |

## 7. States

**As today:** locked layer, no arm, no mouth set, "The rotation limits of … held it back". The "no arm" reason stays with Wave and Point only.

| State | What you see |
|---|---|
| Playhead is not on a clip of this layer | Button off for Blink, Breathe and Walk: "Move the playhead onto a clip of this layer." |
| No set with two pictures | Blink, and Walk with pictures, off: "Needs a set with two or more pictures. Make one on the Expressions tab." |
| No closed picture chosen | Button off: "Choose the picture with closed eyes." |
| Closed is the normal picture, or the same as half closed | Button off: "Choose a different picture for closed eyes." |
| No room for a blink | Nothing changes: "No blink was added. There is no free moment of this set's normal picture here." |
| Fewer than two pictures ticked | Button off: "Tick two or more pictures." |
| Legs not chosen, or the same, or one hangs from the other | Button off: "Choose two different legs." |
| Legs carried by different parts, or not readable | Button off, with the reason and the part's name |
| Legs are not standing at the start | Button off: "“Alex” is not standing here. Put its legs back first, or move the playhead." |
| No arms found | "Swing the arms" is off: "No part is named like an arm." |
| Walk longer than the clip | Button off: "The walk takes 3.5 s, but the clip ends in 2.0 s. Shorten the distance, raise the speed or lengthen the clip." |
| Point ends after the clip | Added, with a message: "The clip ends before the arm is down again." |
| Rotation limits shorten the steps | Added, with a message: "The rotation limits of “Left leg” made the steps shorter." |
| Rotation limits leave no walk | Nothing changes: "The rotation limits of “Left leg” leave no room to walk." |
| A later left-right key exists | Added, with a message: "“Alex” has a later position key at 8.0 s and will slide back to it." |
| Later clips on the same layer | Added, with a message: "“Alex” also appears later and will stand at the new place there." |
| Other keys resize, turn or carry the character in that time | Added, with a message: "“Alex” is also moved, resized or turned here, so the feet may slide." |
| Success | "Blink added to Alex" and so on. One undo step each |

If a walk has several messages, they are shown as one.

The line under the button names what is replaced, "in that time", and ends with "Undo removes them in one step.":

| Move | Text |
|---|---|
| Point, Wave, Talk | As today |
| Blink | "Adds blinks between your own picture changes. Closed eyes of 0.4 s or less count as blinks and are replaced." |
| Breathe | "Replaces height, up-down and left-right keys of the body." |
| Walk with pictures | "Replaces left-right keys of the character and picture changes of this set." |
| Walk with legs | "Replaces left-right and up-down keys of the character, and rotation and height keys of its legs, feet and swinging arms." |

## 8. Keyboard and screen readers

Six buttons in one group, each saying whether it is pressed, as today. Every slider says its value with its unit. The line with steps and seconds is read out when a slider is let go, not while it moves. Ticked pictures say their number.

## 9. What does not change

The Timeline, hand editing of keys, Character Studio (except three more suggested part names, with DEV-267), motion presets, the Mouth section, AI Studio and export.

## 10. Differences from the approved design

The design has no blinking, breathing or walking. DD-33 allowed Wave, Point and Talk. This proposal extends that section, changes Point's default from staying up to lowering again, and widens the slider columns. Nothing is removed.

## 11. Questions

| # | Question | Recommendation |
|---|---|---|
| 1 | One section with six buttons, instead of a second section for the new moves? | Yes |
| 2 | "Lower again" as the default for Point? | Yes. An arm that stays up is rarely wanted, and "Stay up" remains |
| 3 | Show the file name beside each expression name? | Yes, until pictures in a set can be renamed |

---

## Change history

| Date | Change |
|---|---|
| 2026-12-25 | Created: the screen proposal for the acting moves, awaiting the owner's approval |
| 2026-12-25 | Approved by the owner with the recommended answer to each question (DD-37); the parts for walking with legs wait for DEV-267 |
