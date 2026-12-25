# Plan · Acting moves: blink, breathe, lower the arm, walk

Written for the project owner, who approves the plan before any code. Plan only: no application code, test, config, schema or design file was changed.

- **Status:** APPROVED by the owner, 2026-12-25 ("Approve as recommended", to all four questions). DEV-262 starts after Project 01 and 16A step 1, and before Project 02 ([DEV-262.md](DEV-262.md)). **DEV-267 is not approved;** it is decided after Project 01. No code has started · **Date:** 2026-12-25 · **Planned from:** `main` at `9bba9b2`, with another session's uncommitted DEV-254 work in the tree.
- **Brief:** "Write the plan" (owner, 2026-12-25), for item R1 of [reference-video-2.md](../production/reference-video-2.md) §12. It fills in the provisional DEV-262 of [P16C_PLAN.md](P16C_PLAN.md) §9.
- **Screen proposal:** [P16C_ACTING_MOVES_UI_PROPOSAL.md](P16C_ACTING_MOVES_UI_PROPOSAL.md).
- **IDs:** DEV-262 is provisional in P16C_PLAN. DEV-267, CHAR-15 to CHAR-17 and DD-37 were unused when proposed (searched in the documents and code). On approval, DEV-262, CHAR-15, CHAR-16 and DD-37 were added to the registers. DEV-267 and CHAR-17 stay proposals.
- **Agents used:** ui-ux-reviewer and system-architect, read-only, one round each. Their findings changed this plan; nobody has reviewed the changed version.

## Result

A cut-out character can blink, breathe, point and lower its arm, and walk, without keys made by hand. **No AI model, download, new dependency, project format change or new IPC channel.** Everything is written as ordinary keys, so you can edit or delete it.

## What this plan changes in your decisions

You approved the Phase 16C plan on 2026-12-25. This plan does not fit it in five places:

| Your 16C plan says | This plan |
|---|---|
| Improvements wait for Projects 01 and 02 (decision 1) | Recommends starting DEV-262 after Project 01 only (question 2) |
| Order: 16A step 1, then Project 02, then 16C (decision 4) | Puts DEV-262 between 16A step 1 and Project 02 |
| An item gets in only if it was seen in a project (§9) | Blinking and breathing were seen in the reference videos, **not yet in a project of yours** |
| Blinking belongs to 16A step 2 | Moves it here |
| Joints wait for Project 01, and walking uses pictures | Keeps the walk with pictures in DEV-262. Walking with legs becomes a separate task that you decide on later |

Walking with legs also uses a small part of what CHAR-08 (inverse kinematics) names, and CHAR-08 is Deferred. Only the leg turns are worked out, once, when you press the button. No bones or new rig type are added.

## What was tested first

I wrote a rough version of each move outside the repository and ran it through the app's own rules for placing parts, with the sample character Alex, 800 px tall. **It has not run in the app, and only still pictures of the walk were looked at.**

| Move | Result |
|---|---|
| **Blink** | 12 blinks in 45 s. A mood changed by hand was kept in every frame, and so was a two-second sleep. Running it again gave the same keys |
| **Breathe** | The head moves 6.4 px; the feet do not move. 60 keys for 45 s |
| **Point and lower** | The arm goes 7 degrees past level, settles, holds and returns exactly to its start |
| **Walk with legs** | 1,000 px in 7 steps and 3.5 s, with 176 keys. At 24, 25, 30, 50 and 60 fps, the standing foot slides at most 0.6 px and leaves the ground by at most 1.4 px |
| **Legs with knees** | The same, at 30 fps |
| **To the left, 6,000 px, one short step, double speed** | It ends exactly at the asked place. At most 0.6 px and 1.7 px, at 30 fps |
| **Breathe together with a walk** | **First version failed:** the feet left the ground by 13 px. With the walk's dip on the character instead of the body part, both orders give the same keys, and the feet hold as in the walk alone (24, 30 and 60 fps) |
| **Joints limited to 10°** | **It fails if the turn is only cut off:** the foot slides 71 px. So the steps must get shorter instead |
| **Walk with two pictures** | Nothing can hold the foot: with the Project 01 numbers, the character moves 40 px while each picture is shown |

The still pictures also showed both arms swinging the wrong way, which no number had shown. So a walk is checked by eye as well as by test.

## Findings that shaped the plan

1. **The sample legs are one piece, and the cutting tool suggests "Left leg", not thigh and shin** (`app/src/renderer/features/characters/cutout/CutOutTab.tsx:48`). Knees must be optional.
2. **An expression is named by the order of picking, not by its file** (`app/src/renderer/features/characters/characterActions.ts:202-209`). A closed-eyes picture can be called "Sad", so Blink shows the file name too.
3. **Every expression set is called "Expressions".** The screen must also name the part that shows it.
4. **Today's gestures replace the keys of the same property in their own time** (`app/src/shared/commands/gestures.ts:244`). For Blink that would erase your mood changes, so Blink adds between them.
5. **AI Studio puts a character that appears in several scenes on one layer.** A walk in scene 1 also changes where it stands in later scenes. The screen must warn.
6. **The app cannot mirror a character.** One drawn facing right walks left backwards (R5 would solve it).

## Tasks and order

```text
DEV-262  blink, breathe, point and lower, walk with pictures   (L)
DEV-267  walk with legs                                        (M)
```

Each is approved on its own. The proof in real videos stays in DEV-266. Sizes are relative, not time. P16C_PLAN gave DEV-262 size M; Blink makes it larger. All numbers below are starting values [A], tuned while building. Ranges and defaults are in the screen proposal §6.

**For every move:** one undo step; the same settings at the same place give the same keys. Blink, Breathe and both walks end on or before the clip's last frame.

### DEV-262 · Blink, breathe, point and lower, walk with pictures (L)

**Blink**

| Point | Rule |
|---|---|
| Needs | A picture set with an eyes-closed picture. Mouth sets are left out |
| One blink | Closed for 0.1 s. With a half-closed picture, one frame of it before and after |
| When | Every 2.5 to 5 s, unevenly. The times come from the layer and the start. A second character that starts at the same moment is moved so that the first blinks are at least 5 frames apart |
| Over which picture | Only over the set's normal picture. If you tick "This set shows only the eyes", over every picture, and the picture from before returns |
| Your own changes | Kept. No blink is placed within two frames of one |
| Closed or half-closed for 0.4 s or less | Counts as a blink and is replaced, **also if you made it by hand**. The screen says so |
| Closed for longer | Counts as sleeping and is kept |

**Breathe**

| Point | Rule |
|---|---|
| What moves | The body part, and everything on it, grows by 0.8 % of its normal size and returns |
| The body part | The part without a parent. If there are several, the one that carries the most parts |
| Feet | The lowest point stays still. If the body is drawn turned, it is moved along its own direction |
| Pace | One breath in 3 s. Each character starts at a different moment |
| Replaces | Height, up-down and left-right keys of the body part, in its own time |

**Point, extended**

| Point | Rule |
|---|---|
| Arm height | Low (45°), Level (90°, as today) or High (135°) |
| **Lower again** (new default on the screen) | Raise about 8 % too far, settle, hold, and return to the pose from before. If a rotation limit leaves no room for the 8 %, the arm rises without it |
| **Stay up** | With "Level", exactly the keys of today |
| Speed | Changes the raise and the return, not the hold |

**Walk with pictures**

| Point | Rule |
|---|---|
| Asks for | Two or more pictures from one set in your order, direction, distance, step length and speed |
| Pictures | Change evenly over each step. **The feet slide a little; the screen says so** |
| Movement | Even, on the canvas as seen with the camera at 100 %, also inside a scaled group. The step length is adjusted so that whole steps fill the distance |
| Afterwards | The picture that you had set before the walk ends returns. Walk pictures and blinks do not count |
| Replaces | Left-right keys of the character and picture changes of that set, in its own time |

### DEV-267 · Walk with legs (M)

| Point | Rule |
|---|---|
| Feet | Fixed to places on the ground; the leg turns are worked out from them. The moving foot is lifted a little, by making a whole leg slightly shorter or by bending the knee |
| Where the foot is | The lowest visible pixel of the leg's parts. If the picture cannot be read, the walk is refused |
| Legs | Two different parts that you choose, neither hanging from the other, both carried by the same body part |
| Lower legs and feet | Used when they exist. A part named foot or shoe stays flat |
| Step length | About 0.6 of the leg, adjusted so that whole steps fill the distance |
| Body | Starts and stops gently and dips a little. The dip is on the character's own position, so Breathe keeps working |
| Arms | Swing against the legs: both, left, right or none. An arm that is turned more than 30° at the start is left alone |
| Rotation limits | Steps get shorter until they fit. Below 0.15 of the leg, the walk is refused with the reason |
| Longest walk | 24 steps, about 600 keys |
| Start and end | Standing as drawn. If the legs are not standing at the start, the walk is refused with the reason |
| Replaces | In its own time: left-right and up-down keys of the character, and rotation and height keys of the legs, lower legs, feet and swinging arms |

**Also in this task:** the cutting tool suggests the names "Eyes", "Left lower leg" and "Right lower leg".

**For both walks,** a warning (the walk is still added) when the character has a later left-right key that pulls it away, when it has later clips on the same layer, or when other keys resize or turn it, or move its group, in that time.

### Not in this plan

Running, sitting, turning round, head movements, walking towards the camera, mirroring (R5), better mouths (R3), saved moves, and automatic blinking in AI Studio.

## Proposed FEATURES rows (added on approval, not counted in MVP totals)

Tier: **Should (Phase 16C)**. Status PROPOSED. Requirement REQ-07, screen SCR-08.

| ID | Feature | Depends on | Task |
|---|---|---|---|
| CHAR-15 | Blink, breathe, and an arm that lowers again | CHAR-03, CHAR-12 | DEV-262 |
| CHAR-16 | Walk with pictures | CHAR-03, CHAR-12 | DEV-262 |
| CHAR-17 | Walk with legs, feet planted | CHAR-02, CHAR-12 | DEV-267 |

**CHAR-15, proposed criteria**

1. Blink changes the picture only during a blink. Every key for another picture, and every closed stretch longer than 0.4 s, is kept.
2. Two characters given Blink at the same moment have first blinks at least 5 frames apart, and their lists of times differ.
3. While breathing, the lowest point of the character moves no more than 0.5 px at 1080p, up-down and sideways, when nothing else moves it.
4. Point with "Lower again" ends within 0.1° of the pose it started from. No part goes past its rotation limit, also in the overshoot.
5. Wave, Talk, and Point with "Level" and "Stay up" give the same keys as before.

**CHAR-16, proposed criteria**

1. The pictures change in the chosen order, and the picture described under "Afterwards" returns.
2. The walk ends within 1 px of the asked distance on the canvas, also in a scaled group.

**CHAR-17, proposed criteria**

1. For a character 800 px tall at 1080p, the standing foot moves no more than 2 px. This holds for whole legs and for legs with a lower part, in both directions, at 24, 25, 30, 50 and 60 fps, and with Breathe added before or after.
2. In the middle of each step, the moving foot is above the ground.
3. Each arm swings against the leg on its own side. With arms "None", no arm key changes.
4. The walk ends within 1 px of the asked distance on the canvas, standing as drawn.
5. Rotation limits shorten the steps. If the walk does not fit, nothing changes and the reason is shown.

**For all three:** ordinary keys, one undo step, and the same settings give the same keys apart from IDs. The project passes today's format check unchanged. Preview and MP4 show the same picture at sampled frames. You judge the movement natural on a real character; that judgement is recorded apart from the test results.

## Files to change (planned)

| File | Task | Change |
|---|---|---|
| `app/src/shared/commands/` (one or two new files, `index.ts`) | both | The rules for Blink, Breathe and Walk |
| `app/src/shared/commands/gestures.ts` | 262 | Point: height, hold and lower. Share its "replace keys in a range" step |
| `app/src/renderer/features/editor/GestureSection.tsx`, `gestureActions.ts`, `CharacterInspector.tsx` | both | New buttons, choices and messages; pass the clip and the file names |
| `app/src/renderer/features/characters/cutout/CutOutTab.tsx` | 267 | Three more suggested names |
| `app/test/unit/`, `app/test/dom/gestures.test.tsx`, `app/test/support/rig.ts` | both | Tests, and a test character with eyes, knees and uncropped parts |
| `app/e2e/gestures.e2e.test.ts` | both | Preview against MP4 |
| FEATURES, TASKS, CHARACTER_ENGINE, SCREEN_SPECIFICATIONS, USER_GUIDE, DESIGN_DECISIONS, INDEX, P16C_PLAN, `CLAUDE.md` | both | Rows, DD-37, how to use it, stage |

No change is planned in the project format, the drawing rules, the exporter, the main process or the dependencies. If one proves necessary, the work stops and comes to you.

**Tests changed on purpose:** only those that add Point from the screen, because its default there becomes "Lower again".

## Risks

| Risk | Effect | Handling |
|---|---|---|
| It looks mechanical | You would not use it | You judge it on a real character before each task closes |
| AI pictures have no usable legs, for example under a long skirt | DEV-267 is of no use | Decide on DEV-267 after Project 01. Walk with pictures, or frame the character without feet |
| A walk with legs makes many keys | 176 keys and several more timeline rows for 3.5 s; hard to edit by hand | Undo and run it again with other settings. Folding rows is DEV-263 |
| Parts cut from one large drawing have empty space around them | The foot is looked for in the wrong place | The lowest visible pixel is used, and the test character has such parts. Not covered by the trial |
| Two sessions edit the same files | Mixed or lost work | DEV-254 is committed first. One writing session at a time |

## Verification

| Gate | How | Command (from `app/`) |
|---|---|---|
| Unit and component tests | Rules, limits, screen states | `node node_modules/vitest/vitest.mjs run --project unit --project dom` |
| Types and imports | Four type checks, import lint | `node node_modules/typescript/bin/tsc -p tsconfig.shared.json --noEmit` (and `node`, `web`, `e2e`); `node scripts/check-imports.mjs` |
| End to end, **on your Mac only** (opens the app window) | Preview against MP4 | build, then `node node_modules/vitest/vitest.mjs run --project e2e` |
| Your judgement | On a real character, with sound off | By hand |
| Documents and design | Each task | `python tools/docs/check_docs.py`; `python design/tools/verify/verify_package.py --no-write` |

A security review is not proposed: no new file access, channel or network use.

## Your decisions

Approved on 2026-12-25, all four as recommended.

| # | Question | Recommendation |
|---|---|---|
| 1 | This plan for DEV-262, with CHAR-15 and CHAR-16 and their criteria? | Yes |
| 2 | When may DEV-262 start? **(a)** After Project 01 and 16A step 1, before Project 02. **(b)** After both projects, as you decided for all of 16C | **(a)** It moves only one task, and Project 02 then tests the moves in a real video. It changes your decisions 1 and 4 for this task only |
| 3 | DEV-267, walk with legs, with CHAR-17: approve now, or decide after Project 01? | **After Project 01.** It shows whether your AI pictures can be cut into legs at all |
| 4 | The screen proposal, recorded as DD-37, with "Lower again" as the new default for Point? | Yes |

No code starts before DEV-254 is closed and committed. Commits are asked for separately.

---

## Change history

| Date | Change |
|---|---|
| 2026-12-25 | Created: the acting moves plan, awaiting the owner's approval |
| 2026-12-25 | Approved by the owner with all four recommendations: DEV-262 after Project 01 and 16A step 1, DEV-267 to be decided after Project 01. DEV-262, CHAR-15, CHAR-16 and DD-37 registered |
