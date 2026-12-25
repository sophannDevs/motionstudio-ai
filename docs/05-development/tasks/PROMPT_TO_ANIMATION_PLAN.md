# Plan · Type a prompt, get an animation (no Claude, no language model)

Written for the project owner, who approves the plan before any code. Plan only: no application code, test, config, schema or design file was changed.

- **Status:** APPROVED by the owner, 2026-12-25 ("Approve and start. Yes to all 5 decisions"). Each task is still approved on its own when it is done · **Date:** 2026-12-25 · **Planned from:** `main` at `7ea43b2`.
- **Brief:** "Build an AI-Prompt-Driven Animation System (Without Claude)" (owner, 2026-12-25).
- **Builds on:** [BUILD_FROM_PLAN_PLAN.md](BUILD_FROM_PLAN_PLAN.md) (approved; its revision 2, effects, is not). That plan has the builder. This one adds the part that reads your prompt, the missing effects, and one simple screen. It does not repeat it.
- **IDs:** DEV-284 to DEV-287, STORY-09 to STORY-11, DEC-062 and DD-39 are proposals. None was in use on this date (searched in the documents and the code). They go into the registers on approval.

## 1. The short answer

| Question | Answer |
|---|---|
| Does the app use Claude or another outside AI now? | **No.** There is nothing to remove (§2) |
| Can the engine make these animations? | **Yes, for most of your list.** What is missing is the part that turns a prompt into steps, and weather |
| Must the app be rewritten? | **No.** Preview, export, the project format and the timeline stay as they are |
| Can fixed rules understand a prompt? | **Partly.** A first rough reader got 15 of 35 requests right on prompts that were not used to write it (§4). So the reader is built and tested first, and you can correct every step on the screen |

**Three limits you should know before you approve**

1. **The app cannot see what is painted inside a picture.** Without an AI vision model, it knows a picture by its file name, its size, its transparent parts, and what you tell it. A door painted into a background is only known after you mark the place, or give a separate door picture.
2. **A flat character picture cannot bend its arms or legs.** To walk, it needs two or more walk pictures, or you cut it into parts. Otherwise it slides. The app never redraws a character, so your character always looks the same.
3. **The reader knows a list of words, not all of English.** The list can grow. What it does not understand, it must show you. It must not guess in silence.

## 2. What was inspected

| Checked | Result |
|---|---|
| Outside AI in the code | No Claude, Anthropic, OpenAI, Gemini or Ollama call in `app/src`, `app/package.json` or `app/sidecars` (searched) |
| Internet | The app's windows may load only the app's own files; every other request is cancelled (`app/src/main/network.ts:19`) |
| The one AI model | The voice model VoxCPM2. It runs on your Mac with downloads switched off (`app/src/main/supervisor/voxcpm.ts:4`) and is needed only when somebody speaks |
| Where Claude was used | Outside the app: an assistant wrote the plan and the keys of "The Last Sunrise". **This is the work that the app must now do itself** |
| Same picture in Preview and video | The Editor, Preview and export use the same drawing rules (`app/src/renderer/features/editor/CanvasView.tsx:95`, `app/src/renderer/features/preview/PreviewScreen.tsx:162`, `app/src/renderer/exportWindow.ts:85`) |

**Your nine parts, against the app**

| Part you asked for | State | What it is or will be |
|---|---|---|
| Prompt parser | **New** | The reader, DEV-284 |
| Scene and picture analyzer | Partly | Exists: names (`app/src/shared/text/pictureNames.ts`), visible area (`app/src/renderer/stage/visiblePixels.ts`), clearing plain backgrounds (`app/src/shared/character/clearBackground.ts`). New: put together as one list, DEV-284 |
| Character animation | Partly | Exists: Wave, Point, Talk (`app/src/shared/commands/gestures.ts`), poses, expressions. Approved, not built: blink, breathe, walk with pictures (DEV-262) |
| Object animation | Partly | Exists: 12 movements (`app/src/shared/commands/presets.ts`). Planned in revision 2: float, sway, turn, pulse, flicker |
| Environment and weather | **New** | DEV-285 |
| Camera | Partly | Approved: wide, medium, close, zoom, pan. Revision 2: shake. New: follow a person, DEV-285 |
| Timeline and keys | **Exists** | Ordinary clips and keys, one undo step |
| Library of movements | Partly | The steps of the plan format, DEV-280 |
| Composition and rendering | **Exists** | Unchanged |

## 3. How it will work

```text
Your pictures ─▶ picture list (who, what, where; you can correct it)
                        │
Your prompt ─▶ reader ──┴─▶ steps in plain words ─▶ you correct, if needed
                                   │
                                   ▼
             plan ─▶ check ─▶ builder ─▶ ordinary layers and keys
             (DEV-280)        (DEV-281)          │
                                    Preview ─▶ edit ─▶ export (unchanged)
```

- **The reader only chooses steps** from a closed list. The builder works out times, distances and keys. The same prompt and pictures always give the same animation.
- **You never see JSON.** The plan format stays inside the app.
- **New movements are added to one table:** the words that ask for it, what it needs, and what builds it. No scene is written into the code.

**Your example, step by step**

| In your prompt | Step | Pictures it needs | If you do not have them |
|---|---|---|---|
| "slowly walks toward the door" | Walk to the door, slowly | Two or more walk pictures; a door picture or a marked place | Slides instead of walking; asks where the door is |
| "looks around nervously" | Look around, nervous | Pictures looking left and right, or a cut-out head | Shown as "not possible", with the pictures to add |
| "opens the door" | Reach, then the door changes | `door-closed` and `door-open`, the same size | Shown as "not possible", with the reason |
| "walks inside" | Walk into the door and disappear | As for walking | Slides and fades out |
| "camera slowly zooms in" | Slow zoom during all of it | None | — |
| "rain falls in the background" | Rain, behind the people | None. The app makes the rain | — |

## 4. What was tested first

I wrote a rough reader outside the repository: about 70 lines of fixed rules, no model. **It is not in the app.**

- **Your door example:** all six steps, in the right order, with "slowly", "nervously" and "while". The rules were written with this example in view, so this proves little.
- **Prompts not used to write the rules:** the eight shots of [throne-room-pack.md](../production/throne-room-pack.md) §7, run once. I had read the first one shortly before, and I knew the story. I counted the requests and judged each by hand.

| Result | Requests | Examples |
|---|---|---|
| Right | 15 of 35 | "Torches burn", "Zoom in slowly", "The camera shakes" |
| Not understood, and shown as such | 12 | "Fade to the same hall", "a red aura behind him", "He is angry" |
| **Wrong** | **8** | "He falls backwards" was given to Neri, not to the king. "Neri walks in from the left" became a walk to the left |

**What this means.** Eight wrong answers are worse than twelve missing ones, because you might not notice them. Four causes explain them: "he", "she" and "it"; other names for a person, such as "the king"; "from" and "to"; and a missing narrator. Rules can handle these four, but **that has not been shown yet.** So DEV-284 has a pass mark, and the work stops there if the reader misses it.

**Also learned from "The Last Sunrise"** (exported by the app's real exporter the same day): seven scene groups with moving size or position, and nine light layers of the kind "screen", came out as expected in the frames I looked at. BUILD_FROM_PLAN_PLAN says a group with keys had never been tried in an MP4. The exact comparison of Preview and MP4 is still not done.

## 5. The screen

A third choice beside script in AI Studio's first step: **Animation prompt | Script**. You choose; the app does not guess, because it once read a prompt with a colon as a speaker's name ([assessment](../production/prompt-to-animation-assessment.md) §1).

```text
┌ Your pictures ───────────────┐ ┌ Animation prompt ───────────────────────────┐
│ room.png        Background   │ │ The character slowly walks toward the door, │
│ mia-stand.png   Mia, normal  │ │ looks around nervously, opens the door …    │
│ mia-walk-1, 2   Mia, walk    │ └─────────────────────────────────────────────┘
│ door-closed, -open   Door    │                          [Generate Animation]
│ [Import] [Correct a picture] │
└──────────────────────────────┘
 What the app understood
  ✓ Mia walks to the door, slowly                     [Mia ▾] [walk ▾] [door ▾]
  ✗ Mia looks around: add mia-look-left and mia-look-right          [Leave out]
  ✓ Mia opens the door
  ✓ Mia walks inside
  ✓ Camera zooms in slowly, during all of it
  ✓ Rain, behind the people
```

| Point | Rule |
|---|---|
| Everything is clear | One press on **Generate Animation** builds it and opens Preview |
| Something is missing or unclear | It stops at this list. You correct a line, leave it out, or press **Generate anyway** |
| Every part of the prompt | Is shown as ✓, as changed ("slides, because there are no walk pictures"), or as ✗ with the reason |
| Generate again | Replaces the last result. If you changed it by hand, the app asks first. One undo brings it back |
| Several scenes | "Scene 1:", "Scene 2:" or an empty line starts a new scene |
| Speech | Words in quotation marks become a spoken line and a caption, with the voices of today |

The full screen proposal (DD-39), with all states and keyboard use, is written at the start of DEV-286 for your approval. It changes the approved DD-38: the prompt box takes the place of the box for a pasted plan.

## 6. Tasks and order

| Step | Task | Contents | Size |
|---|---|---|---|
| 0 | Waiting tests | Run the tests that wait for your Mac (DEV-223, DEV-230, DEV-231, DEV-240 to DEV-242, DEV-254, DEV-270), so that new code starts on tested code | S |
| 1 | DEV-280 | The plan format and its check, as approved | M |
| 2 | **DEV-284** (new) | The picture list and the reader. **It stops here if the test in §7 fails** | L |
| 3 | DEV-281 | The builder. First a thin version: place, slide, pose, show, zoom, pan, shake | L |
| 4 | **DEV-286** (new; replaces DEV-282) | The screen in §5. **From here you can type a prompt and get an animation** | M |
| 5 | DEV-262 | Blink, breathe, lower the arm, walk with pictures, as approved | L |
| 6 | **DEV-285** (new) | Rain, snow, smoke, fog, dust, drifting clouds, fire light; follow a person; use an object, such as a door | L |
| 7 | **DEV-287** (new; replaces DEV-283) | Proof on your Mac: your door example, and two different stories | S |

Each task is approved on its own. Sizes are relative, not time.

**How weather would be made (DEV-285, not tested yet).** The app makes one transparent picture of rain, larger than the canvas, and moves it down again and again with a few keys. It uses the existing layers, so Preview and video stay the same and the project format does not change. Smoke and fog are soft pictures that rise, grow and fade. If this looks poor, the task stops and comes to you.

**Not in this plan:** a flat picture that bends, finding things inside a painted picture, making new pictures, changing one part by a second prompt while keeping hand edits, Khmer prompts, and real lip sync.

## 7. Proposed criteria (added to FEATURES on approval; tier Should; not counted in MVP totals)

**STORY-09, the reader and the picture list (DEV-284)**

1. On at least 30 prompts that were not used to write the rules, at least 90 % of the requests are right, and at most 2 % are wrong without a mark. You write or choose at least 10 of the prompts [A].
2. Every part of a prompt is shown as understood, changed or not possible. Nothing disappears.
3. Without internet, and with the voice model not installed, it works the same. The same prompt and pictures give the same steps.
4. A new movement word can be added in one place, without a change in the reader's code.

**STORY-10, weather, following and objects (DEV-285)**

1. Rain, snow, smoke, fog and dust run to the end of the scene without a visible jump, and need no picture from you.
2. The camera follows a walking person and never shows the edge of the background.
3. A door opens on the frame when the person reaches it. Without the two pictures, it is refused with the reason.
4. A project stays under the size limits of BUILD_FROM_PLAN_PLAN.

**STORY-11, from prompt to video (DEV-286, DEV-287)**

1. Your door example becomes an MP4 with no key made by hand, and so do two stories with other people, places and actions.
2. Preview and MP4 show the same picture at sampled frames, also during rain, a zoom and a shake.
3. A character's pictures are never changed, and its size stays the same in a scene unless the prompt asks for a change.
4. Scripts work as today. One undo removes the whole animation. The result can be edited in the timeline.

Criteria STORY-06 and STORY-07 of BUILD_FROM_PLAN_PLAN stay. STORY-08 changes: its points about pasted plans fall away.

## 8. Decisions this plan touches

| Decision | Effect |
|---|---|
| DEC-061: a plan is a closed list, and code builds it | Kept. A reader in the app now writes the plan |
| DEC-054: code computes; the plan is not saved | Kept. Your prompt, corrections and marked places are kept until the project closes. Keep your own copy of the prompt. Saving them needs a new project format, which is a separate decision |
| DEC-033 and the AI Director | Stays Deferred. This plan does not need a model |
| **DEC-062, proposed** | Prompts are read by fixed rules, without a language model |
| Assessment, Steps 3 and 4 (a planner that is an AI model) | Replaced by the reader. A model on your Mac stays a possible later choice, only if you ask |

## 9. Risks

| Risk | Handling |
|---|---|
| The reader does not reach 90 % | It stops after DEV-284 and comes to you. Choices then: a guided form with menus instead of free text, or a small model on your Mac |
| A wrong step looks right in the list | Each line names who, what and where, and can be corrected. The 2 % limit counts exactly these |
| Pictures with unclear names, such as `image-12.png` | The list asks what they are. You answer once for each |
| Results look stiff | Movements are simple. Blink, breathe and walk pictures help most, so DEV-262 follows directly after the first working version |
| Building before Projects 01 and 02 | We learn less from real use first. "The Last Sunrise" gives some of that, but it was not Project 01 or 02 |

## 10. Your decisions

| # | Question | Recommended |
|---|---|---|
| 1 | A reader with fixed rules, with the three limits in §1? | Yes |
| 2 | Start now, before Projects 01 and 02, Phase 16A step 1 and DEV-262 are finished? | Yes, after the waiting tests in step 0 |
| 3 | Approve the effects of revision 2 (light, floating, flash, shake)? | Yes. Your brief needs them |
| 4 | The app makes its own rain, snow, smoke, fog and dust? | Yes |
| 5 | English prompts first, Khmer later? | Yes |

## Change history

| Date | Change |
|---|---|
| 2026-12-25 | Created from the owner's brief, after an inspection of the app and a trial reader; awaiting the owner's approval |
| 2026-12-25 | Approved by the owner, all five decisions as recommended; DEV-284 to DEV-287, STORY-09 to STORY-11, DEC-062 and DD-39 registered; DEV-280 and DEV-284 started |
| 2026-12-25 | DEV-280 built, ready for the owner's approval; DEV-284 built, its deciding test waits for the owner's prompts ([DEV-284.md](DEV-284.md)) |
| 2026-12-25 | The owner lifted the stop after DEV-284 ("Build it now"). DEV-281 and DEV-286 built; what differs from §5 is in [DEV-286.md](DEV-286.md) |
