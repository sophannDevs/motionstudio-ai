# UI proposal · Plans in AI Studio

Written for the project owner, who approves this proposal before any code. It adds plans to the four steps that AI Studio has today. It changes nothing under `design/`, and no application code has been changed.

- **Status:** APPROVED by the owner, 2026-12-25, with the plan; recorded as DD-38. No code has started · **Date:** 2026-12-25 · **Plan:** [BUILD_FROM_PLAN_PLAN.md](BUILD_FROM_PLAN_PLAN.md) (DEV-282).
- **Source of truth:** SCR-05, and the four steps that you approved with DD-32 ([P13_DEV202_UI_PROPOSAL.md](P13_DEV202_UI_PROPOSAL.md)). Same steps, controls, colours and wording style.

## 1. Shape

**The four steps stay:** Content, Asset mapping, Voices, Review and apply. The pill "Rule-based · no AI model" stays, because it is still true. With a script, nothing changes, except the texts marked "new" in step 1.

## 2. Step 1 · Content

```text
┌ Paste or open a finished script or plan ───── [Open text file] ┐ ┌ Output ─────────┐
│ Write dialogue as “Name: line” and scenes in [brackets],       │ │ as today        │
│ or paste a plan.                                          new  │ └─────────────────┘
│ ┌────────────────────────────────────────────────────────────┐ │ ┌ For a plan ─────┐
│ │ { "planVersion": 1, "title": "The lost storybook", …       │ │ │ What a plan may │
│ └────────────────────────────────────────────────────────────┘ │ │ use here    new │
│ Plan “The lost storybook” · 7 shots · 2 people · 4 lines       │ │ [Show the list] │
│ The project does not store the plan. Keep your file.           │ └─────────────────┘
└────────────────────────────────────────────────────────────────┘
                                                        [Match characters]
```

| Item | Behaviour |
|---|---|
| Script or plan | Text that starts with `{` is read as a plan. There is no extra switch |
| Open text file | Also accepts `.json` |
| Coming back to a project whose lines came from a plan | Opens here, with an empty box and: "The lines in this project came from a plan. Paste the plan again to build it. Lines with the same speaker and text keep their audio." |
| Problems | Listed under the box as today, by shot and action: "Shot 3, action 2: “Mia” is not placed yet. Add stand, slideTo or walkTo first." The first eight, then "And 4 more." |
| Show the list | Opens a dialog with a read-only text: the plan's format, and the people, pictures, places and sounds of this project. **Select all** marks the text; you copy it with Ctrl+C or Cmd+C. The app has no clipboard permission and sends nothing. The dialog says: "It contains the names of your characters and files." |

## 3. Step 2 · Asset mapping

```text
People
  Alex  [Alex ▾]  Ready        Can wave, point, blink, walk
                               Faces: alex-face-neutral, alex-face-happy
                               Poses: alex-dash, alex-hit, alex-sit
  Mia   [Mia  ▾]  Ready        Can wave, point, blink
                               Cannot walk: no two pictures with “walk” in the file name.
  Narrator                     Voice only, not shown
Places                         Sounds
  classroom  [classroom ▾]       calm-music (music)  [calm-music ▾]
  river      [Choose…   ▾]       chime               [chime      ▾]
Shown pictures
  puff       [puff-1 to puff-4 ▾]  a loop of 4
  label-mia  [label-mia        ▾]
Missing in this project
  A storybook to hold · The project has no such picture.
                                                   [Back] [Continue to voices]
```

- The same name is matched by itself, ignoring capital letters, as for speakers today.
- **"Dialogue assignment" is not shown for a plan,** because the plan says who speaks.
- "Missing in this project" comes from the plan. It never blocks.
- "Sounds" and "Shown pictures" are left out when the plan has none.
- A person whose size is `voice` uses the character with that name if there is one. If not, the app makes a voice-only one when you continue to the voices. Today no screen can make a narrator.
- Close-up and back drawings, such as "Gale close", are matched like any other person, and the list says "Drawing of Gale".

## 4. Step 3 · Voices

As today. When the plan has no spoken line, the step says "This plan has no spoken lines." and Review is open.

## 5. Step 4 · Review and apply

```text
What Apply will do · 7 shots · 31.5 s
  1  Alex arrives   classroom · wide, zooms in    6.2 s
     Mia stands on the right. Alex walks to the centre right, then waves.
  2  Good news      classroom · close on Alex     2.9 s
     Alex: “Hi Mia! I found your storybook!”
  …
Nothing changes until you press Apply.
⚠ Alex walks to the left in shot 4. The app cannot mirror pictures; check that it does not look backwards.
⚠ Alex: “alex-dash” has another size than his other poses. His feet may leave the floor.
⚠ Alex has a separate mouth. It stays in its place when he changes to “alex-lie”.
⚠ “label-mia” is outside the picture in shot 5, because the shot is framed closer.
⚠ Mia does not blink from shot 3 on, because her face changed. Blinking works over the normal face only.

Options
  [x] Captions (White | Dark)   [x] Mouth movement
  [x] Blink by themselves   [x] Breathe   [x] Move the head while speaking
Edit the framing on the layer “Scene”. Do not ungroup it: the framing would be lost.
                                                     [Back] [Apply to project]
```

- "Camera cuts" is not shown for a plan, because the plan sets the framing.
- An option that would change nothing is off, with the reason, as today: "Breathe needs a cut-out character."
- The shots are read-only here. To change one, go back to step 1.
- After Apply: the message, **Undo** and **Open in editor** of today.

## 6. Voiceover screen: a question before Sync

Shown only when Sync would move a voice or change a scene's length, and the timeline has layers besides the camera:

> **Sync under a finished animation?**
> Syncing moves 4 voices and shortens 1 scene. The mouths, captions and movements stay where they are, so they no longer fit. You can undo this.
> [Cancel] [Sync anyway]

If the question about edited voices or cut sounds would appear too, both are shown as one, as today.

## 7. States

| State | What you see |
|---|---|
| Two pictures share a file name | Step 2 is blocked: "Two faces of Alex have the file name “happy”. Rename one in the Library." The same for poses |
| A pose is not there | In step 2: "Shot 8, action 6: Alex has no pose “alex-hit”. His poses are: alex-dash, alex-sit." |
| A shown picture has no match, or a series has a gap | Step 2 is blocked: "Choose a picture for “puff”." or "“puff-3” is missing between puff-2 and puff-4." or "The pictures of “puff” have different sizes." |
| Not a complete plan | "This is not a complete plan. Paste all of it, from the first { to the last }." |
| Another version | "This plan is version 2. This app reads version 1." |
| Too long | "The plan is longer than 200 KB." |
| A person cannot do something | In step 2, after the characters are chosen: "Shot 1, action 2: Mia cannot walk. Use slideTo, or add walk pictures." |
| A place or sound has no match | Step 2 is blocked: "Choose a picture for “river”." |
| A file is missing | As today, with the file's name |
| The timeline has content | As today: "This project already has content on the timeline. Use an empty timeline, or remove it first." |
| The black picture for a fade cannot be saved | Nothing is built: "The picture for the fades could not be saved." with the reason |
| Leaving AI Studio | No question for a plan: its text, your choices and the options stay until the project closes, also after Save As |
| Closing the project or quitting | Asks when plan text was typed or changed here and not built: "The plan is not saved in the project. Closing discards it." |
| Apply is working | The button is off until the black picture is saved and the animation is built. If the project changed meanwhile, nothing is built and the review is prepared again |
| Applied | As today: the steps are locked until you undo |

## 8. Differences from the approved design

| Design | Proposed | Why |
|---|---|---|
| Script, Prompt and Topic modes | Script and plan, in one text box | Prompt and Topic need a model (Steps 3 and 4) |
| Objects panel | A "Missing in this project" list | Objects in hands are a later step |
| Storyboard of pictures | A list of shots in words | No thumbnails yet; Preview shows the result |

## 9. Proposed design decision (recorded as DD-38 on approval)

> **Plans in AI Studio.** The text box of step 1 also takes a story plan. The four steps stay. Step 2 adds places, sounds, shown pictures, what each person can do, voice-only narrators and what is missing; step 4 lists the shots in plain words and offers blinking, breathing and head movement. The Voiceover screen asks before Sync changes voices or scene lengths under a finished animation. The pill "Rule-based · no AI model" stays.

---

## Change history

| Date | Change |
|---|---|
| 2026-12-25 | Created, awaiting the owner's approval |
| 2026-12-25 | Poses, shown pictures and voice-only narrators added for the pose style. Still awaiting approval |
| 2026-12-25 | Two warnings, the narrator rule and "Drawing of" added after a review |
| 2026-12-25 | Approved by the owner with the plan; recorded as DD-38 |
