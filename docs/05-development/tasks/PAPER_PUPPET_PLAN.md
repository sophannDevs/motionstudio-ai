# Plan · "Paper puppet" style for prompt animations

Written for the project owner, who approves the plan before any code. Plan only: no application code, test, config, schema or design file was changed.

- **Status:** APPROVED by the owner, 2026-12-26, with all six recommendations; all steps done and approved by the owner, 2026-12-26 ([DEV-288.md](DEV-288.md)) · **Date:** 2026-12-26 · **Planned from:** `main` at `eabef61`.
- **Request:** "Paper puppet look: I write its task plan and screen proposal; no code until you approve them" (owner, 2026-12-26).
- **Based on:** [reference-video.md](../production/reference-video.md) §15, step 1. **Screen:** [PAPER_PUPPET_UI_PROPOSAL.md](PAPER_PUPPET_UI_PROPOSAL.md).
- **IDs:** no existing task covers this work. DEV-288, STORY-12 and DD-40 were free on this date (searched in the documents) and are registered since the approval.
- **[A]** marks a starting value that can change after you have seen it.

## 1. The short answer

The Animation prompt screen gets a choice, **Style: Soft film or Paper puppet.** Soft film is what you have today and does not change. Paper puppet uses the timing and movement measured in the reference video. The same prompt can be made with either.

**What it will not do:** draw pictures, or add the outlined comic letters of the reference. The app's text has one colour and no outline (`app/src/shared/schema/project.ts`), so outlines are a later step (V5).

## 2. What changes in the new style

| # | Subject | Soft film (today) | Paper puppet | Source of the value |
|---|---|---|---|---|
| 1 | Silence between two lines across a cut | About 1.05 s | At most 0.35 s: 0.15 s after a line, 0.08 s at the end of a shot, 0.05 s at the start of the next | The reference is almost never quiet; the split is [A] |
| 2 | Camera when the prompt says nothing | Gentle zoom to 107 % | Still | 27 of 40 measured shots were locked |
| 3 | Breathing | 1.6 s, smooth, 1.2 % of the height, all together | 0.95 s, in 4 steps, 0.45 % (about 3.2 px for a full person at 1080p), each person at another moment | Measured: about 0.95 s, 2.5 to 4 px. Number of steps [A] |
| 4 | Pose change | A small squash | At once, with nothing added | Seen frame by frame |
| 5 | Pop | 20, 115, 100 % in 0.3 s | 70, 130, 94, 100 % in 0.5 s, and fading in during the first 0.17 s | Measured, except the 70 % [A] |
| 6 | Words of a person in the picture | At the bottom | Above the speaker | Seen |
| 7 | Words of the narrator | At the bottom | Not shown, unless you switch them on | Seen |

**What stays the same in both:** sizes and places of people (only the floor line can be lower, §3), sliding speed (18 % of the width a second, already the measured value), voices, voice levels, music, sounds, mouths, and everything the prompt asks for. "The camera slowly zooms in" still zooms.

## 3. Rules

**Timing**
- The silence before the first line of the film (0.3 s) and after the last one (0.5 s) stays.
- A shot that fades in, and the shot before it, keep today's pauses. Otherwise words would begin in the dark.
- A shot ends 0.08 s after the last thing in it is finished: words, walk, pop, effect or picture series. Nothing is cut off.
- Today's shortest length of 1.5 s is dropped only for shots with speech. It would leave a silence after a short line such as "No!". The 3 s for a shot with an effect stays, except for a movement of a picture that was already seen in an earlier shot.
- The rule covers the pauses that the app adds. A recording can have silence at its own start or end. That is measured in the trial (§6) and reported, not cut.

**Words above a speaker**
- They never cover that speaker's face, stay completely inside the picture, and do not grow with the camera. If the camera moves because the prompt asks for it, the highest place of the head during the line counts.
- The first of these that fits is used: **(a)** above the head, at most 24 characters a row; **(b)** wider rows, up to today's 60; **(c)** smaller letters, down to 60 % of a caption's size [A]; **(d)** at the bottom with the shade, as today. A line may have 120 characters, so a long line in a close-up can end at (d).
- The head is found from what can be seen of the pose that is shown at that moment. Today the app reads only the normal picture, so the pose pictures are added to that reading. Where a character has no face part, the upper part of the drawing counts as the face [A].
- Behind them lies one soft dark patch (light for dark words), so they can be read on any background. The app makes this picture once, in the same way as today's caption shade.
- When a thing, such as a portal, is above the speaker's head, the words stand at the bottom in that shot (owner, 2026-12-26). Light does not count.
- A name above the same person ends when that person's first line begins, and has 1.5 s before it [A] (owner, 2026-12-26). Otherwise the two would cover each other.
- Somebody who speaks but is not in the picture: the words stand at the bottom, as today.
- When Captions is on, a line without a recording shows its words, also the narrator's when Narrator's words is off. When Captions is off, no words are shown, as today.
- The shade for words at the bottom is prepared whenever a line might need it. The pictures are made before the voices, so the app cannot know yet which voice will be missing.

**Breath and floor**
- Each person keeps one rhythm for the whole film, and the close-up drawing shares it, so a cut does not make anybody jump.
- The floor is raised for words at the bottom only when the film can have such words. Without them, people stand on the normal floor line. The floor is the same in every shot.

**Result**
- Ordinary layers, clips and keys, in one undo step, as today.
- The style is a choice on the screen, kept until the project closes, like the other choices there. It is not saved in the project.
- Changing the style changes nothing on the timeline until you press **Generate Animation** again.

## 4. Steps

1. **Fix today's result first.** Tests that hold the exact output of Soft film for three plans, so that any change to it is found.
2. **Style values.** Put the values of §2 in one table for each style, beside `PLAN_LOOK` and `PLAN_TIMES`. The schedule and the builder read the chosen table.
3. **Camera.** The step from requests to a plan gets the style, and leaves out the default zoom.
4. **Movement:** breath, pose change, pop.
5. **Words:** place above the speaker, patch, narrator.
6. **Screen,** as in the proposal.
7. **Trial on your Mac** (§6), then the reviews and the evidence file.

Each step ends with its tests. **The work stops and comes to you** if it needs a change of the project format, the evaluator, the exporter or a dependency.

## 5. Files to change

| File (`app/src/`) | Change |
|---|---|
| `shared/plan/schedule.ts` | Pauses from the chosen style; fades keep today's |
| `shared/plan/resolve.ts` and the function that calls it | No default zoom in Paper puppet |
| `shared/commands/buildPlan.ts` | Style table, breath, pose change, pop, words above a speaker, the patch |
| `renderer/state/promptStudio.ts` | The style and "Narrator's words" among the choices; the patch picture; pose pictures in `visibleBoxes` |
| `renderer/features/aistudio/PromptStudio.tsx` | The controls |
| `renderer/ui/Select.tsx`, `renderer/ui/Tooltip.tsx` | A list keeps its description while it cannot be changed (after the first review) |
| `app/test/unit/buildPlan.test.ts`, `app/test/unit/promptReader.test.ts`, `app/test/dom/promptStudio.test.tsx`, `app/e2e/promptStudio.e2e.test.ts` | Tests |

**Not touched:** the script mode of AI Studio, the editor, the project format, Preview and export.

## 6. Trial on your Mac

The same prompt is made twice, once with each style, on a **copy** of a project that already has pictures and voices, such as "The King's Gift". Both are exported as MP4 and put side by side for you.

- **You judge** which one is closer to the reference, and whether the values marked [A] are right.
- Those pictures were not drawn for this style, so the trial shows movement and rhythm, not the drawing style. For that, use the 10-second test in [paper-puppet-pack.md](../production/paper-puppet-pack.md).
- The videos stay outside the repository.

## 7. Proposed criteria (STORY-12; tier Should; not counted in MVP totals)

1. With Soft film, the same prompt, pictures and recordings give the same layers, keys and sounds as before this task, apart from IDs.
2. With Paper puppet, the clips of two spoken lines in neighbouring shots, with nothing else between them and no fade, are at most 0.35 s apart, at 24, 25, 30 and 60 frames a second.
3. The picture is still in every shot for which the prompt asks no camera move and no shake.
4. The feet of a person who stands stay on one line during breathing and pose changes, when the pictures have the same size. A new pose is complete on its first frame. Two people do not breathe at the same moment.
5. The words of a visible speaker start within one frame of the voice, are completely inside the picture, and do not cover that speaker's face, in wide, medium and close shots, also with a line of 120 characters. The narrator's words follow the switch.
6. Preview and MP4 show the same picture at sampled frames, with a breath, a pop and words above a speaker among them.
7. A 40-shot plan is still built within 2 s on your Mac, and stays below the size limit for a project.
8. The controls work with the keyboard, and one undo removes the whole animation.

## 8. Verification

| Gate | How | Command |
|---|---|---|
| Unit and screen tests | Criteria 1 to 5, 7 and 8 | `node node_modules/vitest/vitest.mjs run --project unit --project dom` (from `app/`) |
| Types | Four checks | `node node_modules/typescript/bin/tsc -p tsconfig.shared.json --noEmit`, then `tsconfig.node.json`, `tsconfig.web.json`, `tsconfig.e2e.json` (from `app/`) |
| Import rule | Script | `node scripts/check-imports.mjs` (from `app/`) |
| Real app, after a build | Criteria 6 to 8 | `node node_modules/vitest/vitest.mjs run --project e2e` (from `app/`) |
| Documents | Script | `python3 tools/docs/check_docs.py` |
| Design baseline | Script | `python3 design/tools/verify/verify_package.py --no-write` |
| Look | The trial in §6 | Your judgement |

**Reviews:** `ui-ux-reviewer` for the screen and the place of the words. `security-reviewer` only if the way a made picture is saved must change; the plan is to use the existing way.

## 9. Risks

| Risk | Handling |
|---|---|
| Soft film changes by accident | Step 1 comes first, and criterion 1 |
| Very short pauses sound rushed | The values are [A]; you hear them in the trial |
| The breath makes many keys: about 4.2 a second for each person, against 1.25 today (computed: 4 ÷ 0.95 and 1 ÷ 0.8) | Criterion 7 measures time and size. If it is too much, breath only while a person is in the picture for more than 2 s |
| Words above two people who stand close together | Only the line being spoken is shown, so two lines never stand there together |
| A soft patch looks less like the reference than outlined letters | Accepted for now. V5 brings the outline |
| The voice still cannot run across a cut | It is step 3 of the order in reference-video §15, a task of its own |

## 10. Size and dependencies

- **Size:** M (relative, not time).
- **No** new dependency, download, AI model, paid service or setting.
- **Builds on** DEV-280, DEV-281, DEV-284 and DEV-286. They are built but **not approved,** so the readiness gate is not met. You decide in §11.
- **DEV-262** (approved, not started) adds blinking and breathing in the editor. It does not depend on this task.

## 11. Your decisions

| # | Question | Recommended |
|---|---|---|
| 1 | Add Paper puppet as a second style, with Soft film unchanged and still the first choice? | Yes |
| 2 | Start before DEV-280, DEV-281, DEV-284 and DEV-286 are approved? | Yes. You did the same for DEV-286. Their open checks stay open |
| 3 | A soft patch behind the words for now, and outlined letters later (V5)? | Yes |
| 4 | Narrator's words off at first in Paper puppet? | Yes, as in the reference. One click shows them |
| 5 | The screen proposal, with the name "Style"? | Yes |
| 6 | Register DEV-288, STORY-12 and DD-40, and create the task record? | Yes. Approval of the plan includes this |

---

## Change history

| Date | Change |
|---|---|
| 2026-12-26 | Created on the owner's request; awaiting approval |
| 2026-12-26 | Approved by the owner; IDs registered; steps 1 to 5 built. The smallest letters are 60 % of a caption's size, because the app's own limit is 1 pixel |
| 2026-12-26 | Step 6 (screen) built |
| 2026-12-26 | Step 7 (trial and review) done. The 3 s for a moving picture no longer count when it was seen in an earlier shot |
| 2026-12-26 | §3: words off a thing above the head, and names 1.5 s, on the owner's request after the trial |
| 2026-12-26 | §3 and §5 brought in line with the code after the architecture review |
| 2026-12-26 | The result approved by the owner |
