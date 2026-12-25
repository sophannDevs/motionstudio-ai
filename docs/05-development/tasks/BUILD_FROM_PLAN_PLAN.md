# Plan · Build from a plan (prompt to animation, step 1)

Written for the project owner, who approves the plan before any code. Plan only: no application code, test, config, schema or design file was changed.

- **Status:** APPROVED by the owner, 2026-12-25 ("Approve the plan"), with the recommended answer to each question in "Your decisions". No code has started: DEV-280 waits for Project 02 and DEV-262 · **Date:** 2026-12-25 · **Planned from:** `main` at `5afaca3`, with another session's uncommitted 16A and 16D work in the tree.
- **Brief:** "Write the plan" (owner, 2026-12-25), for Step 1 of [prompt-to-animation-assessment.md](../production/prompt-to-animation-assessment.md) §14.
- **Screen proposal:** [BUILD_FROM_PLAN_UI_PROPOSAL.md](BUILD_FROM_PLAN_UI_PROPOSAL.md).
- **IDs:** DEV-280 to DEV-283, STORY-06 to STORY-08, DEC-061 and DD-38 are proposals. None was in use on this date (searched in the documents and the code). DEV-270 to DEV-279 are left to the proposed Phase 16D plan ([P16D_PLAN.md](P16D_PLAN.md)). They were added to the registers on approval.
- **Style:** on 2026-12-25 the owner chose **whole-body poses** as the main style ([reference-video.md](../production/reference-video.md), "The style decision"). The actions `pose` and `show`, the sizes `bust` and `voice`, and higher limits were added for it on the same day.
- **Agents used:** system-architect, read-only, two rounds: the plan (ten findings), then only the additions for the style (eight findings). All of them changed this plan. Nobody has reviewed the result of the second round.

## Result

You give AI Studio a **plan**: a short text that says which shots the story has, who is in them, what they do and what they say. The app checks it, makes the voices, and builds the whole animation as ordinary, editable layers and keys.

**No AI model, download, new dependency or project format change.** This step does not understand a prompt. It builds what a plan says. Until Step 3, a person or an assistant outside the app writes the plan.

**What you would see:** a story with several places, close-ups, zooms, movement, changing whole-body poses, stickers, name labels, puffs and flames, waving, pointing, changing faces, blinking, dialogue with moving mouths, captions, music, sounds and fades, without a key made by hand.

## What was tested first

I reused the trial of the assessment (outside the repository, with the app's own functions) and tested the open questions. **Nothing ran in the app's window or as an MP4 of the app.**

| Question | Test | Result | So the plan |
|---|---|---|---|
| How do captions stay still while the picture zooms? | A zoom from 1× to 1.18× over 4 s, with a caption | The app's camera moves the caption by 122 px. Nine keys on the caption bring that to 0.08 px, but if you then change the camera by hand it is wrong by 69 px. With the keys on a **group that holds the scene**: 0 px | Uses a "Scene" group, not the camera |
| How does a fade look? | One frame in the middle of a fade | Fading the Scene group makes people **see-through**: legs and wall show through the body. A black picture on top looks right | Uses a black picture |
| What does **Sync** on the Voiceover screen do after a build? | The app's own sync, on the trial story | It moves voices by up to 1.6 s. Mouths, captions and movements stay behind | Asks you first (today it would not) |
| Can one project have many shots and places? | Every shot as its own project scene; two places in turn | Valid. Exactly one place in each of 945 frames | One project scene for each shot |
| What does AI Studio show if you save a plan's lines, close the project and open it again? | The app's own functions | **It takes the lines for a script.** Going on would build the simple script animation, not your plan. With one silent shot, the box is empty instead | Marks such a project and asks for the plan again |
| Is a long story too heavy? | 70 shots, 313 s | 5,163 keys, a 0.37 MB file, built in 1.4 s, checked in 0.03 s, 0.3 ms for each frame. This is the calculation only, not drawing | No new limit is needed. Drawing is measured on your Mac |
| Can a story in the pose style be written as a plan? | [The Letter to the Storm](../production/paper-puppet-pack.md) §4 as a plan of 13 shots, built by a small trial builder | **Only with two more actions:** 10 of its 13 shots need a pose or a shown picture. With them the project is valid, all 16 poses start on their exact frame, feet stay on the floor, and exactly one place fills each of 1,194 frames. Two copies of a loop behind the people, and one sticker twice at once, also work | Has `pose` and `show` |
| What does the app's project check refuse? | Three faults put into that project on purpose | Two clips at once on one layer; a shot of 0 seconds; two poses of one person on one frame | Has a rule against each |
| Are the limits high enough for it? | The same plan | **No.** Its fight has 19 actions, and it has 5 people, because a close-up drawing counts as one. Only 3 of them speak | 24 actions in a shot; 12 people, of whom 4 speak |
| Where is the face, for a close-up? | The centre of the part that shows the face or mouth, on Alex and Mia | 0.82 to 0.89 of the height, on the head in both | Taken from the character, not guessed |

## Findings that shaped the plan

1. **A picture can have the wrong name.** The app names expressions by the order in which you pick them (`app/src/renderer/features/characters/characterActions.ts:202`), and the Expressions tab cannot rename them. A closed-eyes picture can be called "Sad". So a plan names pictures by **file name**, which you can change in the Library.
2. **The app blocks the system clipboard on purpose** (`app/src/main/index.ts:158`). So the list for the planner is a text box that you select and copy yourself. No permission is opened.
3. **A plan is not kept in the project** (DEC-054). The app remembers the text, your choices and the options until the project closes, also after Save As. After that, your own file is the only copy. The screen says so, and closing asks first when plan text was typed or changed and not built.
4. **So the project gets a mark.** The first scene's description, a field that exists and is unused today (`app/src/shared/schema/project.ts:53`), says "Made from a story plan". When you come back, AI Studio opens at step 1 and asks for the plan instead of taking the lines for a script. Using a script later removes the mark.
5. **Today's rules look only at people who speak.** A plan also has silent shots and silent people. So the builder checks readiness, size and files for every person, place, face and sound in the plan. Scripts keep their rules.

## The plan format

A plan is JSON text: strict, easy to check, and the form that worked 9 times out of 9 in the trial. You do not have to read it: the last step shows it as a list of shots in plain words.

```json
{
  "planVersion": 1,
  "title": "The lost storybook",
  "people": [{ "name": "Alex", "size": "full" }, { "name": "Mia", "size": "child" }],
  "music": "calm-music",
  "shots": [
    { "title": "Alex arrives", "place": "classroom", "framing": "wide", "focus": "all", "move": "zoomIn", "transition": "fade",
      "beats": [
        { "do": "stand", "who": "Mia", "at": "right", "start": "after" },
        { "do": "walkTo", "who": "Alex", "to": "centreRight", "speed": "normal", "start": "with" },
        { "do": "wave", "who": "Alex", "hand": "right", "start": "after" }
      ] },
    { "title": "Good news", "place": "classroom", "framing": "close", "focus": "Alex", "move": "none", "transition": "cut",
      "beats": [{ "do": "say", "who": "Alex", "line": "Hi Mia! I found your storybook!", "start": "after" }] }
  ],
  "missing": [{ "what": "A storybook to hold", "why": "The project has no such picture." }]
}
```

**There are no times, sizes in pixels or keys in a plan.** The app works them out. That is what failed with a model before (TE-04), and what DEC-054 decided.

| Part | Choices |
|---|---|
| `size` | full, child (0.75 of full), bust (a drawing from head to waist, large, its lower edge below the picture), voice (heard, never shown: a narrator) |
| `framing` | wide, medium, close (close needs one person as `focus`) |
| `move` | none, zoomIn, zoomOut, panLeft, panRight |
| `transition` | cut, fade (how the shot starts) |
| Positions | offLeft, left, centreLeft, centreRight, right, offRight |
| `start` | after (when the one before ends), with (together with it) |
| `missing` | What the story asked for and the project cannot do. Shown to you, never hidden |

| Action | What happens | The person needs |
|---|---|---|
| `stand` | Is there already | — |
| `slideTo` | Moves without walking, like a paper figure. `speed`: normal (18 % of the picture width a second, as in the reference) or fast (90 %, a dash) | — |
| `pose` | Changes to another whole-body picture on one frame, and keeps it until the next `pose` or the end of the shot | A Poses set. The name is the picture's file name |
| `show` | A picture appears: a sticker, a name label, a crowd, a bolt. Pictures named `puff-1`, `puff-2` and so on play in turn. You choose the place (one of the positions, `centre`, or above a person), the height, the size, how it enters (`cut`, `pop`, `fade`, `drop`), how long it stays, and whether it is in front of the people or behind them | Nothing. The picture must be in your project |
| `walkTo` | Walks with pictures (DEV-262) | Two or more pictures of one set with "walk" in the file name |
| `wave`, `point` | The gestures of the editor; the arm goes down again (DEV-262) | A part named like an arm |
| `feel` | Another face | An expression set |
| `blink` | One to five blinks | A closed-eyes picture (the rule of DEV-262) |
| `say` | Voice, mouth and caption | Nothing. A voice-only character can only do this |
| `sound` | A sound of your project | — |
| `pause` | Short or long | — |

**Limits [A]:** 40 shots, 24 actions in a shot, 12 people, 200 KB of text (measured before the text is read, also when it is pasted). As for scripts today: 60 lines, 120 characters in a line, 4 people who speak.

**Close-up and back drawings** are entries of their own under `people`, for example `{ "name": "Gale close", "size": "bust", "drawingOf": "Gale" }`. Only one drawing of a person is visible at a time: placing one takes the others away. "Gale" speaks for all of them, so one voice is enough.

**Who is there.** People stay where they are only when the next shot follows directly in the same place. `stand` at offLeft or offRight takes a person out of the picture. `say` never needs the person to be visible.

**How long things last [A]**

| Action | Time until an `after` action starts |
|---|---|
| `stand` | 0 |
| `pose` | 0.4 s |
| `show` | Only its entrance: cut 0, drop 0.2 s, fade 0.3 s, pop 0.5 s. With `once`, one run of the series |
| A whole shot | At least 1.5 s, also for a chapter card without any action |

| `show`, `lasts` | One picture | A series, 0.1 s for each picture |
|---|---|---|
| `once` | Refused; use `short` | Plays one time |
| `short` | 1.5 s | Repeats for 1.5 s |
| `shot` | To the end of the shot | Repeats to the end of the shot |

An exact file name wins over a series: with both `puff` and `puff-1`, "puff" means the single picture.

**What the check refuses,** each with the shot and action number, and nothing changes.

In step 1, from the text alone:

- an unknown field or action;
- an action other than `say` before the person is placed;
- two people in one position;
- two lines at the same time, two movements of the same arm or person at the same time, or `feel` or `pose` during `walkTo`, because a walk may use the same picture set;
- any action except `say` for a person whose size is `voice`, and `say` for a person with `drawingOf`;
- two poses of one person on the same frame;
- `feel` or `blink` while a pose other than the normal one shows, because the face belongs to the normal picture;
- `close` on a `bust`, which is large already;
- `close` on a person who is not visible, or who walks or slides in that shot.

In step 2, once your characters and files are chosen:

- a person, place or sound with no match. You choose one there;
- something the chosen character cannot do, for example walking without walk pictures;
- a face or pose that two pictures share as a file name. Rename one in the Library;
- a pose that the chosen character does not have;
- a shown picture that the project does not have;
- a numbered series with a gap, or with pictures of different sizes, because it would jump.

## How the builder works

```text
Plan ─▶ check ─▶ names matched to your characters, pictures and sounds
                    │
                    ▼
        lines and scenes saved (one undo step) ─▶ voices made, as today
                    │
                    ▼
        try-out on a copy ─▶ whole-project check ─▶ review in plain words
                    │
                    ▼
        Build animation: one undo step, ordinary layers and keys
```

| Point | Rule |
|---|---|
| Scenes | Each shot becomes one scene, so the timeline, Preview and Export show the shots by name |
| Times | From each action, the distance, and the real length of each recording. Starting values come from the trial |
| Layers, front to back | Captions · Fade · Scene. Inside the Scene: pictures shown in front · `bust` people · other people, in the order of the plan · pictures shown behind · places. One layer for each person and each place, with a clip for each shot they appear in |
| Poses | Each shot starts with the character's normal picture, then one key for each `pose`. A pose on the first frame takes the place of that first key. `feel` is different: it stays until the next `feel`, also in later shots. Automatic blinks leave out every pose but the normal one. The review warns when a person who uses `pose` also has a separate face or mouth part, because a pose does not move it. Poses whose pictures differ in size are named in the review until the app can keep their feet on the floor (V1 in [reference-video.md](../production/reference-video.md) §12) |
| Shown pictures | One layer for each picture and depth, with a clip each time it appears, and one more layer for each copy at the same time. Place, height and size are Hold keys for each appearance. They zoom with the Scene; the review warns when one falls outside a medium or close picture. A series is one layer whose clips show the pictures in turn, which the drawing rules already support (`app/src/shared/evaluator/evaluate.ts:149`); no screen has used it yet |
| Narrator | A person of size `voice` uses the character with that name, of any kind, and is never shown. If there is none, a voice-only character is made, in the same undo step as the lines. The project format has this kind (`app/src/shared/schema/project.ts:115`), but no screen makes one today. It is not checked for being ready, because a voice-only character never is (`app/src/shared/character/readiness.ts:45`) |
| Face for `close` | The centre of the part that shows the face or mouth. A character without such a part, as in the pose style: 0.80 of the height [A] |
| Framing | Keys on the Scene group, added after the people are built, so a walk covers the distance that was asked. A frame never goes past the edge of the place; pans use a scale above 1. The app's camera is set back to 100 % and left free for you |
| By itself | People blink and breathe (DEV-262), and their head moves a little while they speak. Each can be turned off. The times come from the person's place in the plan, so building again gives the same. Automatic blinks leave out the time of a `blink` in the plan. After `feel`, a person does not blink until the normal face returns, as decided for DEV-262; the review says so |
| Sound | Voices on the Voiceover track, in the places the plan gives them. Music repeats to the end, quieter than speech, with a soft start and end. Sounds that overlap go on separate tracks. A sound is cut at the end of the film, and the review says so |
| Fade | One black picture, made when you press Apply and shown only during fades. It is not offered as a place. Undo removes it again |
| Start | An empty timeline, as today (`app/src/shared/commands/production.ts:76`) |
| Changing it | Undo, change the plan, build again. Lines with the same speaker and text keep their audio. Or edit by hand. Save As and closing the project clear the undo history, as today; after that, remove the layers, music and sounds before you build again |

**Not in this step:** understanding a prompt (Steps 3 and 4), walking with legs, nodding on command and turning the head (Step 2), changing one shot and keeping hand edits (Step 5), following a walking person with the camera, moving scenery, objects in hands, and real lip sync. For the pose style also: a fade from one place straight into another, words that type themselves, and outlined words written in the app (a label is a picture you supply).

## Tasks and order

```text
DEV-280  plan format, checks, project list     (M)
DEV-281  the builder                           (L)
DEV-282  plans in AI Studio                    (M)
DEV-283  proof with a real story on your Mac   (S)
```

Each is approved on its own. Sizes are relative, not time.

| Task | Depends on | Contents |
|---|---|---|
| DEV-280 | DEV-262 (its rules for closed eyes and walk pictures) | The format, the check with its messages, and the list of what your project offers |
| DEV-281 | DEV-280 | **First, on your Mac:** one test that a group with keys looks the same in Preview and MP4. It has never been tried. If it fails, the work stops and comes to you. Then silent shots, the voice-only narrator, loading all pictures before Preview plays, the mark, the black picture (with its security review) and the builder |
| DEV-282 | DEV-281 | The four steps for a plan, keeping its text and choices, and the question before Sync |
| DEV-283 | DEV-282, characters from Projects 01 and 02 | A one-minute story in the pose style, with two people, two places, at least three poses for each person and one picture loop, exported and judged by you |

## Proposed FEATURES rows (added on approval, not counted in MVP totals)

Tier: **Should**. Status PROPOSED. Requirement REQ-01, screen SCR-05.

| ID | Feature | Depends on | Task |
|---|---|---|---|
| STORY-06 | A story plan, checked against the project | STORY-03, CHAR-15, CHAR-16 | DEV-280 |
| STORY-07 | Build an animation from a plan | STORY-04, STORY-06 | DEV-281, DEV-283 |
| STORY-08 | Plans in AI Studio | STORY-05, STORY-07 | DEV-282 |

**STORY-06, proposed criteria**

1. A plan with an unknown field or action, or that breaks a rule above, is refused with the shot and action number, and nothing changes.
2. The project list names every action, person, picture, place and sound that a plan may use. For each person, it names only the actions that person can do.
3. Text over the size limit is refused before it is read as a plan. Text that is not a plan is refused with a reason.

**STORY-07, proposed criteria**

1. The same plan and recordings give the same layers and keys, apart from IDs.
2. The result passes the project check with no format change. One undo removes all of it.
3. Every frame shows exactly one place, and it covers the whole canvas in every zoom and pan. Captions do not move on the canvas meanwhile.
4. Every caption starts within one frame of its voice. Mouths follow the sound with the rules a script uses today.
5. A project that would not pass the check is never built; the reason names the shot.
6. Preview and MP4 show the same picture at sampled frames, also in the middle of a zoom and of a fade.
7. A 40-shot plan is built within 2 s on your Mac.
8. On your Mac, a one-minute story with two people, two places, a close-up, a zoom, a fade, music and captions becomes an MP4 with no key made by hand. Your judgement of it is recorded apart from the test results.
9. Every `pose` is visible from its exact frame, in Preview too. A person's feet stay on one line in every pose whose picture has the same size, in every framing.
10. A numbered series plays in order without a gap, and ends with its shot at the latest.

**STORY-08, proposed criteria**

1. A script still works as today, with the same result.
2. Nothing is built before **Apply to project**. When a step is blocked, the reason is shown.
3. Everything in the plan's `missing` list is shown before you build.
4. Sync on the Voiceover screen asks first when it would move a voice or change a shot's length under an animation.
5. Leaving AI Studio and returning, or Save As, keeps the plan text, the choices and the options. After closing and reopening a project whose lines came from a plan, AI Studio asks for the plan and does not treat the lines as a script.
6. Every control works with the keyboard.

## Decisions this plan touches

| Decision | Effect |
|---|---|
| DEC-054: a plan is not saved in the project | Kept. Only the mark is saved. It changes in Step 5 |
| DEC-054: a model may choose only after it passes a test | Kept in the app, which has no model. The app cannot know who wrote a plan, so it checks every plan the same way. Regular writing by an assistant is Step 3, a separate decision |
| DEC-033: a later AI Director returns `{ id, input }` steps for a command registry | **Changed.** The registry was never built. A new decision, DEC-061 (PROPOSED), would say: a plan is a closed list of shots and actions, and code builds it. DEC-033 gets a dated note |
| Parked shots plan, P16-02 and P16-03 ([P16_M0_PLAN.md](P16_M0_PLAN.md) §8.2) | **Replaced,** if you agree. Both describe shots with their own place, people and framing. The rest of that plan stays parked |

## Files to change (planned)

| File | Task | Change |
|---|---|---|
| `app/src/shared/plan/` (new) | 280 | Format, check, project list |
| `app/src/shared/commands/buildPlan.ts` (new), `index.ts` | 281 | The builder, on top of the existing commands |
| `app/src/shared/commands/production.ts` | 281 | Share its caption and mouth steps; no change in what a script gives |
| `app/src/renderer/state/production.ts` | 281, 282 | Try-out and build for plans |
| `app/src/renderer/state/voiceCommands.ts` | 281 | Silent shots and the mark |
| `app/src/renderer/state/voiceActions.ts` | 282 | The question before Sync |
| `app/src/renderer/features/aistudio/` | 282 | Plan texts in the four steps |
| `app/src/shared/schema/projectIpc.ts`, `app/src/main/project/service.ts` | 281 | One more kind of picture that the app may make ("fade"), on the existing channel IPC-26 |
| `app/test/unit/`, `app/test/dom/`, `app/e2e/` | all | Tests |
| FEATURES, TASKS, DECISION_LOG, AI_ENGINE, SCREEN_SPECIFICATIONS, USER_GUIDE, DESIGN_DECISIONS, INDEX, P16_M0_PLAN, `CLAUDE.md` | all | Rows, DEC-061, DD-38, how to use it, stage |

No change is planned in the project format, the drawing rules, the exporter or the dependencies. If one proves necessary, the work stops and comes to you.

## Risks

| Risk | Effect | Handling |
|---|---|---|
| The Scene group looks different in the MP4 | The whole approach fails | Tested first, on your Mac, before the builder |
| Ungrouping "Scene" loses its framing without a warning (`app/src/shared/commands/layers.ts:251`) | A close-up becomes a wide view | Written in the review step. Undo brings it back |
| One floor height for all places [A]: 0.88 of the canvas | People float or sink in a background with another floor | Draw backgrounds with the floor there, or move people by hand. A floor for each place needs a format change (Step 7) |
| A walk to the left looks backwards | The app cannot mirror a picture | A warning in the review step for each walk to the left |
| A pose picture has another size than the others | The person hangs above the floor or sinks (300 px in a test) | A warning in the review step. V1 repairs it and is small; it should come first |
| A picture loop makes many clips | The timeline becomes full, and may become slow | 193 of the trial's 229 clips belong to three picture loops. Measured on your Mac in DEV-281 |
| Preview does not load pictures before it plays; only the export does (`app/src/renderer/exportWindow.ts:69`) | A pose or loop picture that is still loading is drawn as a crossed box for a moment (`app/src/renderer/stage/pixiStage.ts:132`). Found by reading the code; nobody has seen it yet | DEV-281 loads them first. Watch for it in Project 01, which already uses poses |
| Another session changes the same files (AI Studio's data, the made pictures) | Mixed or lost work | One writing session at a time; the other work is committed first |
| Many tracks on the timeline | Hard to edit by hand | The builder uses one layer for each person and place. Folding tracks is DEV-263, not approved |
| You find JSON hard to write | You cannot make plans alone | The review shows plain words. Step 3 writes plans for you |
| Step 3 shows that a model needs another format | Rework in DEV-280 | `planVersion` allows a second version. The format here differs a little from the trial's and has not been tried with a model |

## Verification

| Gate | How | Command (from `app/`) |
|---|---|---|
| Unit and component tests | Every rule and refusal, exact keys, screen states | `node node_modules/vitest/vitest.mjs run --project unit --project dom` |
| Types and imports | Four type checks, import lint | `node node_modules/typescript/bin/tsc -p tsconfig.shared.json --noEmit` (and `node`, `web`, `e2e`); `node scripts/check-imports.mjs` |
| End to end, **on your Mac only** (opens the app window) | Preview against MP4 | build, then `node node_modules/vitest/vitest.mjs run --project e2e` |
| Security review | A plan is text from outside: size, strict fields, no paths. And the new made picture | `security-reviewer`: the plan text before DEV-280 closes, the picture before DEV-281 closes |
| Your judgement | The finished story, with sound | By hand |
| Documents and design | Each task | `python tools/docs/check_docs.py`; `python design/tools/verify/verify_package.py --no-write` |

## Your decisions

| # | Question | Recommendation |
|---|---|---|
| 1 | This plan, with the actions for the pose style: DEV-280 to DEV-283, STORY-06 to STORY-08 with their criteria, and DEC-061 as PROPOSED? | Yes |
| 2 | Does it replace the shot list of the parked shots plan (P16-02 and P16-03)? | Yes. Building both would be double work |
| 3 | When may it start? **(a)** After Project 02, so your approved order does not change up to there. Whether it goes before or after the other 16C and 16D work is decided then, when those lists exist. **(b)** After DEV-262, before Project 02; then DEV-283 still waits for the characters of Project 02 | **(a)** Projects 01 and 02 give real characters and show what is really missing |
| 4 | The screen proposal, recorded as DD-38? | Yes |

Commits are asked for separately.

---

## Change history

| Date | Change |
|---|---|
| 2026-12-25 | Created: the plan for Step 1 of the prompt-to-animation assessment, awaiting the owner's approval |
| 2026-12-25 | Widened for the pose style chosen by the owner: `pose`, `show`, the sizes `bust` and `voice`, higher limits, criteria 9 and 10; a second trial. Still awaiting approval |
| 2026-12-25 | After a review of these additions: `drawingOf`, who stays in the picture, lengths, order of layers, narrator, loops, and loading pictures before Preview plays. Trial repeated |
| 2026-12-25 | Approved by the owner, with the recommended answers; DEV-280 to DEV-283, STORY-06 to STORY-08, DEC-061 and DD-38 registered. Nothing started |
