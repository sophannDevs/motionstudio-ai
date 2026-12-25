# Project 01: The Kite (30 seconds)

Written for the project owner, who makes this video on the Mac. Part A is the guide; part B is the record, filled in as you go. This is also the picture trial (step 0) of [Phase 16A](../tasks/P16A_SLICE1_PLAN.md).

- **Status:** NOT STARTED. Waits for your corrected Khmer and the 12 pictures · **Task:** [DEV-251](../tasks/DEV-251.md)
- **Story, prompts and shot list:** [P16B_PRODUCTION_PACK.md](../tasks/P16B_PRODUCTION_PACK.md) · **Rules:** [README.md](README.md)
- **Nobody has tried these steps in the running app.** They were written from the code at `fa89587`. If a step does not work as written, stop, write down what you saw, and tell Claude. That is a result, not a mistake.

# Part A: the guide

## 1. Prepare

1. Put the 12 pictures in one new folder outside the repository. In Terminal, in that folder:
   ```bash
   sips -g pixelWidth -g pixelHeight -g hasAlpha *.png
   shasum -a 256 *.png > originals.sha256
   ```
   The nine `dara-` pictures must have the same width and height, and `hasAlpha: yes` if they are transparent.
2. In the repository, write down the app's version: `git rev-parse --short HEAD`. Keep that version until the video is finished.
3. Start the app as you did for your Khmer video of 2026-12-23.

**Stop here if** the sizes differ, or a transparent picture says `hasAlpha: no`. Send Claude the output first.

## 2. Make the project 30 seconds long

A new project is 10 seconds long, and **no screen can make it longer** (KI-45). The script import can, because it adds 5-second scenes. Checked with the app's own code on 2026-12-25: the lines below give exactly 30 seconds.

1. **New Project** → name it, Landscape 1920 × 1080, 30 fps → **Create project**.
2. Open **Voice Library**. Paste the corrected Khmer with these numbers in front:
   ```text
   1. ថ្ងៃនេះខ្យល់ល្អណាស់! ខ្ញុំចង់បង្ហោះខ្លែង។
   4. អូ! ខ្លែងរបស់ខ្ញុំហោះទៅឆ្ងាយហើយ!
   5. មិនអីទេ។ ខ្ញុំនឹងទៅរកវា!
   ```
3. Keep **One scene per line** ticked → **Import lines**. The numbers matter: 4 and 5 create the missing scenes.
4. **Generate all**. Listen to each line; use **Regenerate** if one is unclear.
5. **Untick "Fit scene lengths to the narration"**, then **Sync to scenes**. If it stays ticked, the project becomes about 19 seconds long.
6. Open the editor. The time display must end with `00:00:30:00`. Save.

**Your own recording instead of the app's voice:** still do steps 2 and 3, skip 4 and 5, then import the recording and add it as **Voice** from the Audio panel.

## 3. Set up Dara

1. **Import** all 12 pictures.
2. **Character Library** → **New** → **Cut-out** → `dara-neutral.png` → **Create character**. Name it Dara.
3. **Cut out** tab, step Frame: set X 0, Y 0, and W and H to the picture's own size. The app starts with a tighter frame, which would not match the other pictures.
4. **Next: Cut.** If the background is a plain colour, clear it now with **Clear background**.
5. With **Lasso**, draw around the mouth with a little skin around it. Name the part **Mouth**.
6. Select **Body** → **Paint** → paint skin colour over the gap where the mouth was. **Apply**.
7. **Expressions** tab → **Make from the drawing…** → place the open mouth → **Create mouth set**.
8. Same tab, **Poses** → choose the part Body → **New pose set…** → pick the other eight `dara-` pictures → **Create set**.
9. Click through all the poses. For each one, write in B3 whether the mouth sits on the face.
10. Save, then **Add to scene**.

**If the other pictures have a coloured background:** the app can clear only one drawing at a time, so do not do that eight times. Make them again as transparent files, or stop here and tell Claude. It is the most important answer for Phase 16A.

## 4. Build the shots

Times are seconds. `14:29` means 14 seconds and 29 frames. Drag the end of a clip to shorten or lengthen it.

**Layers, from back to front**

| Layer | How to add | Clip |
|---|---|---|
| `bg-village-road` | BGs panel | 0 to 15 |
| `bg-rice-field` | BGs panel | 15 to 30 |
| `prop-kite` | Objects panel; make it small | 0 to 22 |
| Dara | Already added; feet on the ground | **Lengthen to 30.** It starts only 10 seconds long |

**Dara's pictures** (select Dara, move the playhead, choose under **Pose**)

| Time | Picture | | Time | Picture |
|---|---|---|---|---|
| 0 | default | | 15 | wave |
| 2 | blink | | 18 | surprised |
| 2:04 | default | | 22 | sad |
| 4 | happy | | 23:15 | thinking |
| 9 to 15 | walk-a and walk-b by turns, every 8 frames | | 24:15 | happy |
| | | | 27 | wave |

Try making four walking keys, then copying them with ⌘C and ⌘V. Write down whether that works.

**Positions** (X only; add a key at each time)

| Time | Dara X | Kite |
|---|---|---|
| 0 and 9 | 500 | Beside Dara |
| 14:29 | 1400 | Moves with Dara |
| 15 | 800 | Above his raised hand. Add the **Float** preset |
| 18 to 21 | 800 | Flies to the upper right, out of the picture |

**Camera** (select **Camera** in the layers; choose **Hold** under "Ease to the next keyframe" where the table says cut)

| Time | Zoom | X | To the next key |
|---|---|---|---|
| 0 | 100 % | 960 | Hold (cut) |
| 4 | 160 % | on Dara, at least 600 | Hold (cut) |
| 9 | 130 % | 739 | Linear (the camera follows him) |
| 14:29 | 130 % | 1181 | Hold (cut) |
| 15 | 100 % | 960 | Hold (cut) |
| 18 | 160 % | 800 | Hold (cut) |
| 22 | 250 % | 800, and Y on his face | Hold (cut) |
| 27 | 160 % | 800 | Ease in-out (slow zoom out) |
| 29:29 (last frame) | 100 % | 960 | — |

**Keep the camera inside the background,** or the empty canvas shows at the edge:

| Zoom | X between | Y between |
|---|---|---|
| 100 % | 960 only | 540 only |
| 130 % | 739 and 1181 | 416 and 664 |
| 160 % | 600 and 1320 | 338 and 742 |
| 250 % | 384 and 1536 | 216 and 864 |

**Fade out:** opacity 100 % at 29 and 0 % at 29:29, on the rice field and on Dara.

## 5. Voice and mouth

1. Move the three voice clips: line 1 to 4:24 (4.8 s), line 2 to 19:15, line 3 to 24:15.
2. Click each clip → **Mouth** → Dara → **Move mouth with this sound**. The mouth follows the loudness; it is not lip sync.
3. Where the mouth sits wrongly, for example while walking: choose the part **Mouth** and set **Part width** and **Part height** to 1 %. That makes it almost invisible. One frame earlier, set a key at 100 %, or it shrinks slowly. Set it back to 100 % before he speaks.

**Music and captions are left out of Project 01.** The app has no control for a sound fade, and captions added by hand grow and move when the camera zooms. Project 02 tests both.

## 6. Check, save and export

1. Undo ten steps, then redo them. Nothing should be missing.
2. Save, quit the app, start it and open the project again. Play it from start to end.
3. **Export** → **Whole project** → **YouTube 16:9** → **Export now**.
4. Watch the MP4 in QuickTime to the end, with sound.
5. In the picture folder: `shasum -c originals.sha256`. Every line must say OK.
6. Run the three commands in [README.md](README.md) §4 and give Claude the output.

# Part B: the record

## B1. Facts

| Item | Result |
|---|---|
| Date, app version (commit) | — |
| Image tool and its terms of use | — |
| Voices: the app's, or your recording | — |
| Pictures made in total to get the 12 | — |
| Time for the pictures · character · shots and voice · export | — |

## B2. The four questions for Phase 16A

| Question | Answer |
|---|---|
| Are the backgrounds plain, truly transparent, or a painted checkerboard? | — |
| Do size and face stay the same from picture to picture? | — |
| How long did cutting the character take? | — |
| What does your tool call its files? | — |

## B3. Does the mouth sit on the face?

| Picture | Yes or no | Picture | Yes or no |
|---|---|---|---|
| neutral | — | blink | — |
| happy | — | walk-a | — |
| sad | — | walk-b | — |
| surprised | — | wave | — |
| thinking | — | | |

## B4. Acceptance

From [P16B_PLAN.md](../tasks/P16B_PLAN.md) §11.

| # | Criterion | Result |
|---|---|---|
| 1 | Made and exported in the app only | — |
| 2 | Undo, redo, save, restart and reopen lost nothing | — |
| 3 | MP4: 1920 × 1080, 30 fps, H.264 and AAC, 29 to 31 s, no missing or unexpected black frames | — |
| 4 | Watched to the end in a normal player, with sound | — |
| 5 | Original pictures unchanged | — |
| 6 | Problems registered; no open P0 or P1 without your written decision | — |
| 7 | Quality scored below | — |
| 8 | Idle, walking, talking, at least three moods, a moving camera, one or two backgrounds | — |

## B5. Your scores

1 is unusable, 5 is excellent for this style.

| Point | Score | Why |
|---|---|---|
| Character consistency | — | — |
| Facial expressions | — | — |
| Movement | — | — |
| Rigging | — | — |
| Mouth movement | — | — |
| Backgrounds | — | — |
| Composition | — | — |
| Camera | — | — |
| Story clarity | — | — |
| Dialogue | — | — |
| Sound mix | — | — |
| Captions | not used | — |
| Transitions | — | — |
| Visual consistency | — | — |
| Export quality | — | — |

## B6. How easy was it?

| Question | Answer |
|---|---|
| Which step took the longest? | — |
| Which step was confusing? | — |
| What did you have to repeat many times? | — |
| What could not be done in the app at all? | — |

## B7. Problems

| Number | Shot | Short description |
|---|---|---|
| KI-45 | all | Known before the start: a project's length cannot be set |

---

## Change history

| Date | Change |
|---|---|
| 2026-12-25 | First version (DEV-250): the guide, and an empty record |
