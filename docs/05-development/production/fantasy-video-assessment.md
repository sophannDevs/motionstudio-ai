# Cinematic fantasy videos from pictures and prompts: findings and proposed plan

Written for the project owner. It answers the brief "Automated Cinematic 2D Storytelling and Prompt-to-Animation Production" of 2026-12-25. All prompts, the Character Bibles and the test scene are in [throne-room-pack.md](throne-room-pack.md).

- **Status:** FOR OWNER REVIEW. F1 to F5 below are proposals; nothing in them is approved and no app code was changed · **Date:** 2026-12-25 · **Code read:** commit `087d362`
- **Builds on:** [reference-video.md](reference-video.md) (this video and the pose style), [prompt-to-animation-assessment.md](prompt-to-animation-assessment.md) (planner and roadmap), [reference-video-2.md](reference-video-2.md), and the approved [Build from a plan](../tasks/BUILD_FROM_PLAN_PLAN.md) (DEV-280 to DEV-283). What they already say is linked, not repeated.
- **Not done:** the app window was not opened, no MP4 was made, no image tool was tried. §13 lists everything not verified.

**Two things about the brief itself**

1. **The link and the description do not match.** The link in this brief opens the storybook video at 1:53, a scene in a restaurant. The description (chibi figures, armour, portals, a throne room) fits your **first** reference at the same minute. I studied that one.
2. **No reference images arrived.** The brief came as text only. Send them if they show something the video does not.

## 1. Your 12 questions

| # | Question | Answer |
|---|---|---|
| 1 | Can the app make similar videos now? | **By hand, partly.** Loops of fire or dust and glowing light cannot be made on any screen in a practical way |
| 2 | Can it animate uploaded AI characters by itself? | **Only a little:** AI Studio places them, moves mouths and shows captions. It does not change poses, walk or react |
| 3 | Can it animate scenes and cameras from a prompt? | **No.** All nine of your example prompts are refused, because the app reads only `Name: line` |
| 4 | Magic effects and action? | **Not by itself.** By hand: moving, turning, growing and fading a picture |
| 5 | Can it make the whole timeline? | **From a script, yes. From a prompt, no.** In a trial outside the app, a text plan became a full 32-second timeline without a key by hand |
| 6 | Cinematic story videos? | **Likely reachable** in the pose style, in the steps of §11, if two first tests on your Mac pass (§13). You still judge the look |
| 7 | Which character pictures? | For each main person 5 or 6 poses, and 3 close-up faces for the important one. No body parts |
| 8 | Which places and effects? | One place, the same place in another light, and a blurred copy. Crystal, portal, soft lights, and 3 or 4 pictures each for fire, smoke, dust and sparks |
| 9 | Which techniques? | Whole-body poses that change at once, slides, picture loops, soft light pictures, cuts, few slow zooms |
| 10 | What is missing? | A plan reader, a planner, loops, glow, moving effects, camera shake, scene tools, automatic checks |
| 11 | What next? | Finish the approved work on your Mac. **Then one decision: should the approved plan (DEV-280 to DEV-282) also get the effects of F1?** (§11) |
| 12 | Fastest way? | Approved work → Build from a plan with F1 → Claude Code writes the plan. The planner inside the app comes later |

## 2. The video

The scene table of 1:53 to 3:08 and of the whole video is in [reference-video.md](reference-video.md) §2. This part adds exact measurements of the effects.

### Measured on 2026-12-25

I compared the picture frame by frame in the browser.

| What | Observed |
|---|---|
| Torches in the red hall | The flame changes about 15 times a second and **repeats exactly after 2.1 seconds:** a loop |
| Portal at 2:43 | Starts as a blurred patch at about 2:43.5 and is sharp from 2:44.0. After that the part I measured **does not change at all** for more than 3 seconds: one still picture |
| Ice claws, 2:44 to 2:46 | The same drawing falls again and again, two or three at a time, and fades out at the floor with a puff |
| The king when he is hit | One drawing for each moment: standing, crouching, falling, lying. No in-between drawings |
| Camera shake | **None** in the two fights I measured (2:37.6–2:40.6 and 2:44.8–2:47.0): one part of the background moved 0 pixels in 65 comparisons. As a control, the method found a picture that I had moved by 2 pixels |
| Name labels | Fade in within about 0.8 s |
| Portal or light in a laboratory, 2:32.8 | The light turns; the person stays still |

**So the reference is simpler than it looks.** Most of its "effects" are a few still pictures that appear, move and fade at the right moment.

### Techniques

"Likely" is my conclusion. The creator's program is not known and not needed.

| Part of the picture | Observed | Likely made with | Pictures you need | How the app could do it by itself |
|---|---|---|---|---|
| Characters | Chibi, thick outline, white edge, seen from three-quarter front; from behind in talks | Whole drawings | Poses, close-ups | `pose` in a plan (DEV-281) |
| Idle | Small breath in steps | Height keys | — | DEV-262, V2 |
| Walking | People slide; I saw no walking legs | Position keys | — | `slideTo` |
| Talk, gestures | Another drawing; words typed above | Swap, text | Talk pose | `pose`, `say`; typed words: V5 |
| Faces | Another close-up drawing | Swap | Close-up faces | `pose` on the close-up |
| Fight | Long dash drawing with streaks, hit and fallen drawings | Swap and a fast slide | Dash, hit, fall, lie | `pose`, `slideTo` fast |
| Flying | Floating figures | Slow up and down | Fly pose | F1 (float) |
| Magic, portal | Blurred, then sharp | Two pictures, fade | Portal; its soft copy is made by a command | `show` twice; growing: F1 |
| Glow | Soft light around the orb | A light picture, blended | Made by a command | F1 |
| Fire, embers, puffs | Loops | 3 or more pictures in turn | A series | `show` with a series; a button: V3 |
| Depth | Dark strip in front, sharp people on a painted place | Layers | A front strip | `show`, in front |
| Close-up | Larger, finer drawing on a blurred place | Second drawing, blurred copy | Close-up; the copy is made by a command | `bust`; the copy: F3 |
| Camera | Mostly still, hard cuts | — | — | Built |
| Introduction | Close-up, blurred place, name fades in | All of the above | Label | `show` with fade |
| Voice, music, effects | Speech over music, a sound for events (measured in the earlier study) | Mixing | Sounds | `say`, `sound`; quieter music: R8 |

## 3. Your nine steps

| Step | Today | After DEV-280 to DEV-283 and F1 | Still you |
|---|---|---|---|
| 1 Story | Any chat model with the master prompt | The same | Idea, checking |
| 2 Pictures | External tools | The same. The app does not draw | Making and choosing |
| 3 Upload | One flat folder (DEV-240, waiting for your Mac tests) | The same | Choose the folder |
| 4 Prompts | **No place to type them** | You paste a plan that Claude Code wrote from your prompt | Paste |
| 5 Picture analysis | File name, size, copies | What each person can do; what is missing | Correct wrong guesses |
| 6 Animation | From dialogue only | Shots, poses, effects, camera, sound, captions | Nothing |
| 7 Preview | Yes | Yes | Watch |
| 8 Change by prompt | No | Change the plan and build again. One shot only: Step 5 of the earlier roadmap | Say what is wrong |
| 9 Export | MP4; checked only up to about 10 seconds | The same | Judge |

## 4. Story, characters, places, effects and files

All of it is ready to copy in [throne-room-pack.md](throne-room-pack.md). The decisions in short:

- **Format:** Markdown for you, the app's script format for dialogue, JSON for the plan. One format cannot serve both people and programs well.
- **Same character every time:** one main picture, given as a reference to every request. The same words or seed alone do not promise it.
- **One picture for each pose,** a series of 3 or 4 for fire and smoke, no sprite sheets, no body parts.
- **Glow and blur need no image tool:** two free commands, tried here with test pictures.
- **File names decide what the app understands.** Tested with the app's own function: `neri-cast` is **not** recognised, `neri-pose-cast` is.
- **For the test scene:** 42 pictures, of which 26 need an AI tool, and 5 sounds.

## 5. What the app can find out about a picture

| Fact | Today | Can a rule do it? | Evidence |
|---|---|---|---|
| Kind: person, place, thing, effect | Partly: from how it is used | From the file name, and you confirm | `app/src/shared/commands/assetUses.ts:6` |
| Which character | From the name, one character at a time | Yes | `app/src/shared/commands/sortPictures.ts:145` |
| Pose, face | From 11 pose words, a few view words and some face words. **Attack, cast, hit, fall, fly and defend are unknown** | Yes, with more words (F4) | `app/src/shared/text/pictureNames.ts:59` |
| Looks left or right | No | No. Your rule: always the same way | None found |
| Size, transparency | Size yes. Transparency only as a mark in the file: a fully filled PNG can still count as transparent | Yes, by counting clear points (F4). Today only the file's header is read | `app/src/main/assets/probe.ts:4` |
| Feet line, middle | No | Yes: the lowest filled row (V1) | None found |
| Same scale as the main pose | A note when sizes differ | Yes, for the height of the drawing | `app/src/shared/commands/sortPictures.ts:145` |
| Body parts, joints | No | Not needed for this style | — |
| Perspective, layers of a place | No | No. Prompts keep the ground line at 84 % | None found |
| Missing pictures | Missing **files,** before export | Yes, from the plan (approved check, step 2); with a prompt for each: F4 | `app/src/shared/export/index.ts:142` |
| Which method fits | No | Yes: poses → swaps; series → loop; one picture → move, grow, fade; parts → joints | F4 |

**An honest limit:** one drawing of a person can slide, float, shake and fade. It cannot turn, sit or cast magic. The app should then say which picture is missing. It must never use another one without telling you.

## 6. Your nine prompts, tried

**Today:** the app's own script reader refuses all nine: "No speaker. Write the line as Name: text".

**Trial outside the app:** a small Claude model read the plan format and wrote one plan for each prompt, once, without correction. My checking script and a throwaway builder did the rest. The model was offered 7 of the 12 approved actions.

- **9 of 9 plans were valid and became valid projects.** The same checker refused 9 of 9 plans that I broke on purpose.
- **Valid is not good.** Prompt 8 asked for 30 seconds and got 15. It wrote placeholder lines instead of dialogue. Prompt 9 changed three of the five things you asked for, one of them in the wrong place, and said that it could not do the other two.
- **The model said what was missing** instead of inventing it.
- **Limits of this trial:** one run, one cloud model. The local model that failed before (TE-04) was not tested again.

The middle column is partly my conclusion, because the model was not offered all actions and nothing was built in the app.

| # | Prompt | Should work with the approved plan | Needs more | Pictures |
|---|---|---|---|---|
| 1 | Neri enters the hall | Enters, stops in front of him; walks with DEV-262 | A moving cape: no planned item. Pose drawings that change in turn could do it | 2 walk |
| 2 | Talk with a raised hand, blinking, nods | Pose, speech, blink with DEV-262 | Nod: Step 2, or a second drawing | Raised hand, closed eyes |
| 3 | Golden crystal | Crystal and sparks appear | Turn, float, light that grows: **F1** | Crystal, 4 sparks |
| 4 | Wide, slow zoom, close-up, blur | All, with a blurred copy that you make | Slower or weaker zoom: F1. The copy in the app: F3 | Close-up |
| 5 | Portal, fright, fall, shake | Portal blurred then sharp, poses, sound | Growing, shake: **F1** | 2 poses, portal |
| 6 | Torches, dust, light, shadows | Torches and dust as loops | Light that changes: F1. Moving shadows: only as pictures | 4 + 4 |
| 7 | Introduction with red aura and name | Close-up, zoom, aura, name fades in | Aura that pulses: F1. Words that type: V5. Cape: as in prompt 1 | Close-up, label |
| 8 | A whole 30-second scene | Yes, in parts | A length to aim for, better staging: **F2** | All |
| 9 | Five changes | Only a new plan and a new build | Changing one thing: Step 5 | — |

## 7. The throne-room trial

"The Last Sunrise": two original characters, one hall, eight shots, 32 seconds. Script, shots, plan and results are in [throne-room-pack.md](throne-room-pack.md) §7 to §9.

**Result:** the plan became a valid project, in memory, with the app's own commands. No key was placed by hand. Every asked pose showed on its exact frame, and one place filled every frame.

**The same plan twice**

| | The approved format | With F1 |
|---|---|---|
| Story, poses, walk, close-ups, captions, sounds, fade | Yes | Yes |
| Crystal floats and sways, its light grows | No, still picture | Yes |
| Portal grows, blue light pulses | No | Yes |
| Torches and aura shine | No | Yes |
| Shake when the king lands | No | Yes |
| Keys | 233 | 633 |

**F1 used presets and layer settings that exist already.** 15 of the 24 shown pictures used an addition.

**A shake needs its own group.** I tried it during a slow zoom too. Placed on the group that zooms, it left the king 24 pixels away from his place. On a second group around the first, the error was 0.

**What this does not prove:** I wrote the plan myself, the pictures were simple stand-ins, speech lengths were estimated, and my script drew the preview, not the app. By your own rule, this is **not** a successful automated production.

**Exact blockers in the app today:** no plan reader; no screen adds a scene or sets its length (KI-45); no screen plays pictures in turn (`app/src/shared/evaluator/evaluate.ts:149` can); no control for blending (`app/src/shared/schema/project.ts:158` has it); presets are refused on the camera (`app/src/shared/commands/presets.ts:303`).

## 8. Capability matrix

**By prompt: "no" for every row.** Fixed rules do what is automatic today; only the voices use a model.

- **Verified:** automated tests pass. Not that I watched it.
- **Manual:** the app has a control or preset for it, and you use it by hand.
- **Missing:** no control for it, even if you could imitate it with keys or a picture of your own.

**Tests:** I ran 21 test files on this Windows PC on 2026-12-25, among them every unit and screen test named below: **460 passed, 5 skipped, 3 failed.** Two of the three need a Windows permission to make links. The third encodes a 16 × 16 video, a size that this PC's encoder refuses; 64 × 64 and 1920 × 1080 work. No app code was changed. The tests that open the app were not run.
 Paths start at `app/src/`, tests at `app/test/`. More rows for editing and characters are in [reference-video.md](reference-video.md) §6 and [prompt-to-animation-assessment.md](prompt-to-animation-assessment.md) §8.

| # | Needed for this video | Class | Today, and what you do | Evidence: code · test | Missing → solution | P |
|---|---|---|---|---|---|---|
| 1 | Understand a story prompt | **Missing** | You write the script format | `shared/text/script.ts:70` · `unit/script.test.ts` | Planner → Step 3 | P1 |
| 2 | Shots from a plan | **Missing** | Everything by hand | None | DEV-280, DEV-281 | P0 |
| 3 | Import many pictures | **Implemented, not verified** | Choose a flat folder. Mac tests open | `main/project/importFolder.ts:28` · `unit/importMany.test.ts` | — | P0 |
| 4 | Clear backgrounds | **Implemented, not verified** | Choose pictures, check. Mac tests open | DEV-242 · `unit/clearBackground.test.ts` | — | P0 |
| 5 | Know what a picture is | **Partial** | Confirm each guess | `shared/commands/sortPictures.ts:145` · `unit/sortPictures.test.ts` | F4 | P1 |
| 6 | Whole-body poses | **Partial** | One key for each change; same size needed | `shared/commands/characters.ts:565` · `unit/characters.test.ts` | V1, DEV-281 | P0 |
| 7 | Breathe, blink, walk | **Missing** | Keys by hand | None | DEV-262 | P0 |
| 8 | Slide, dash, fall, fly | **Manual** | Poses and position keys | `shared/commands/presets.ts:77` · `unit/presets.test.ts` | V2, DEV-281 | P0 |
| 9 | Faces for feelings | **Manual** | Choose each face | `shared/commands/characters.ts:565` · `unit/characters.test.ts` | DEV-281 | P1 |
| 10 | Two actions together | **Partial** | Works when they use different properties. The same property is replaced | `shared/commands/gestures.ts:3` · `unit/gestures.test.ts` | Refused by the plan check, DEV-280 | P1 |
| 11 | Scenes and their places | **Partial** | AI Studio: one place for the whole script. No scene tools | `shared/commands/production.ts:46` · `dom/production.test.tsx` | DEV-281 | P0 |
| 12 | Wide, medium, close, slow zoom | **Partial** | AI Studio: two sizes in turn. The rest by hand | `shared/commands/production.ts:270` · `dom/camera.test.tsx` | DEV-281 | P0 |
| 13 | Extreme close-up, over the shoulder | **Manual** | Own drawings | None | Plan size `bust` | P1 |
| 14 | Camera follows a person | **Missing** | Keys by hand | None found | Step 2. The reference does not need it | P3 |
| 15 | Camera shake | **Missing** | Refused on the camera. Way round: group everything, use Shake on the group | `shared/commands/presets.ts:303` · `unit/presets.test.ts` | F1 | P1 |
| 16 | Blurred place | **Missing** | You make a blurred copy outside | None found | F3 | P2 |
| 17 | Layers at different speeds | **Missing** | Keys for each layer | None found | Step 7 | P3 |
| 18 | Fire, dust, sparks in turn | **Partial** | The drawing engine can. No screen | `shared/evaluator/evaluate.ts:149` · `unit/keys.test.ts` | V3, DEV-281 | P0 |
| 19 | Glowing light | **Partial** | The engine can. No screen; no test found | `renderer/stage/pixiStage.ts:176` · none | F1 | P0 |
| 20 | Portal, crystal, aura that live | **Manual** | Presets and keys, one by one | `shared/commands/presets.ts:77` · `unit/presets.test.ts` | F1 | P0 |
| 21 | Lightning, flash, impact, shockwave | **Manual** | A picture and keys | The same | F1, V3 | P1 |
| 22 | Particles, bending air, trails made by the app | **Missing** | — | None found | F5 | P3 |
| 23 | Shadow under a person | **Missing** | A picture, by hand | None found | F3 | P2 |
| 24 | Light that changes | **Missing** | A light picture, by hand | None found | F1 | P2 |
| 25 | Names and titles | **Partial** | Plain words, one colour | `shared/commands/text.ts` · `dom/text.test.tsx` | V5 | P1 |
| 26 | Fades between shots | **Manual** | Opacity keys | `shared/commands/presets.ts:77` · `unit/presets.test.ts` | DEV-281 | P1 |
| 27 | Voices | **Requires improvement** | Khmer: one run accepted. English: nobody judged it. **Korean: never tried, and saved as Khmer** | `shared/text/khmer.ts:23` · `unit/khmer.test.ts` | Listening tests, Step 8 | P1 |
| 28 | Mouths | **Not required** for this style | Two shapes, from loudness | `shared/audio/mouth.ts:118` · `unit/mouth.test.ts` | — | — |
| 29 | Captions | **Implemented and verified** in AI Studio | Nothing. White on light clothes is hard to read | `shared/commands/production.ts:199` · `dom/production.test.tsx` | Today: choose dark captions. An outline is not planned and needs new text settings. A subtitle file: Step 6 | P1 |
| 30 | Music and event sounds | **Manual** | Place and mix; no fades, no lowering | `shared/commands/audio.ts:130` · `unit/audio.test.ts` | DEV-281, R8 | P1 |
| 31 | Timeline and keys | **Implemented and verified** from a script | From a prompt: nothing | `shared/commands/production.ts:245` · `dom/production.test.tsx` | DEV-281 | P0 |
| 32 | Change by a new prompt | **Missing** | Edit by hand, or undo | None | Step 5 | P1 |
| 33 | Automatic checks | **Partial** | Files, fonts and project structure. Nothing about the picture | `shared/export/index.ts:142`, `shared/schema/projectRules.ts:46` · `unit/exportEncode.test.ts` | F2 | P1 |
| 34 | Preview, save, open again | **Implemented and verified** | — | `shared/evaluator/evaluate.ts`, `main/project/service.ts` · `dom/preview.test.tsx`, `unit/service.test.ts` | — | — |
| 35 | MP4 | **Implemented, not verified** at this commit | Press Export. Short videos passed on your Mac on 2026-12-24, before DEV-270 changed the export | `main/export/service.ts` · `e2e/scriptToMp4.e2e.test.ts` | Run it again on your Mac, then a one-minute video | P0 |
| 36 | Joints, body parts, sprite sheets | **Not required** for this style | — | — | — | — |

**Count of the 36 rows:** missing 11, partial 9, manual 7, verified 3, not verified 3, requires improvement 1, not required 2. **"AI-assisted but not automatic" fits no row:** the AI Director is deferred, and AI Studio works with fixed rules.

**Several things at once.** Walk and talk, a pose while speaking, a reaction to another person, and magic while the camera moves all work together in the plan, because they change different things. Two do not: blinking while a special pose shows (the closed eyes belong to the normal picture), and a cape that moves during a run, unless the run drawings show it.

## 9. Automatic checks

| Your list | Who can judge it | Today |
|---|---|---|
| Missing pictures; rendering failures | Rule | **Exists** before and during export |
| Asked pose, face or effect not shown | Rule | Missing. Done in the trial for poses |
| Edge of the place visible | Rule | Missing. In the trial it **found 14 bad frames** caused by the shake |
| People or labels outside the picture, people who cover each other | Rule | Missing. Done in the trial for labels |
| Size, feet on the floor | Rule | Missing. Done in the trial |
| Sudden camera jumps, shots that are too short, total length | Rule | Missing |
| Speech, captions and sounds in time | Rule | Tested for scripts; planned for plans (STORY-07) |
| Sound too loud or silent, black frames | Rule, on the finished file | By command: [README.md](README.md) §4 |
| Feet that slide | Rule | Not a fault here: people slide in this style |
| Another face, wrong clothes, changed character | You. A model might help later | Missing. No proof found that one works for cartoons (§10) |
| Natural movement, right feeling, beauty | **You** | — |

**When you ask for a change,** the rule must be: original pictures stay, and other shots stay. Today only "undo and build again" does that. Changing one shot and keeping your hand edits is Step 5.

## 10. Tools, agents and parts of the app

### The two repositories (opened again on 2026-12-25)

| Repository | Finding | Advice |
|---|---|---|
| [ai-motion-studio](https://github.com/gmidave/ai-motion-studio), MIT | Instructions and an installer for other tools. Nothing for sprites, particles or 2D characters | **Do not add** |
| [ffmpeg-skill](https://github.com/kajisho5/ffmpeg-skill), MIT | Editing scripts. **Useful idea:** checks for black, frozen and silent parts, and for loudness | **Do not add.** Use its list of checks as a model for F2 |

### Technology

Read from official pages on 2026-12-25, nothing installed. "S" means seen only in a search result. Models for planning, cutting and lip sync are in [prompt-to-animation-assessment.md](prompt-to-animation-assessment.md) §11.

| Area | Advice |
|---|---|
| Pose and series animation, camera, timeline, checks | Our own code. It exists or is planned |
| Skeletons, automatic joints, pose detection, face animation | Not needed for this style |
| Glow, light | Screen blending, already in PixiJS and in the project format |
| Blur, colour, bending | [Part of PixiJS 8](https://pixijs.com/8.x/guides/components/filters), so no new package. Not used by the app yet |
| Stronger glow, shockwave, light rays | [PixiJS Filters](https://github.com/pixijs/filters), MIT, a separate package. **Not needed now** |
| Particles | [Part of PixiJS 8](https://pixijs.com/8.x/guides/components/scene-objects/particle-container), "stable but experimental". Positions must come from the frame number, or Preview and MP4 differ |
| Ready-made effect pictures | [Kenney particles](https://kenney.nl/assets/particle-pack) and [smoke](https://kenney.nl/assets/smoke-particles), CC0 (S) |
| Sounds, music | [Kenney](https://kenney.nl/assets/rpg-audio), CC0 (S) · [YouTube Audio Library](https://support.google.com/youtube/answer/3376882) · [Freesound](https://freesound.org/help/faq/): check each sound, avoid "NC" |
| Is it the same character? | [DINOv2 small](https://huggingface.co/facebook/dinov2-small), Apache-2.0, about 90 MB. **No proof for cartoons.** Your eye is better today |
| MP4 | FFmpeg, already used |

### Image tools

| Tool | Takes pictures as reference | Transparent file |
|---|---|---|
| [Gemini](https://aistudio.google.com/docs/image-generation) | Up to 14, depending on the model | Yes, in the preview API. Not checked in the normal app |
| [OpenAI](https://developers.openai.com/api/docs/guides/image-generation) | Several | Yes (S) |
| [Ideogram](https://developer.ideogram.ai/api-reference/images/generate/ideogram-3-transparent) (S) | Character reference | Yes |
| [FLUX.2](https://docs.bfl.ai/flux_2/flux2_image_editing) | Up to 8 | Not documented |
| [Midjourney](https://docs.midjourney.com/hc/en-us/articles/36285124473997-Omni-Reference) (S) | Yes, depends on the version | None found |

No tool was tried. Prices and the right to publish must be checked before you choose. Without a transparent file, use the green background and DEV-242.

### Parts of the running app

These are parts of the app, not the Claude Code agents that help build it.

| Your list | AI or rules | Where |
|---|---|---|
| Script understanding, character animation, scene, camera, effects and dialogue planning | **One AI call** that writes one plan | Steps 3 and 4 |
| Picture analysis, character preparation | Rules, and you confirm | DEV-241, F4 |
| Timeline, execution | **Rules.** Never AI | DEV-281, F1 |
| Quality | Rules first; you judge the look | F2 |
| Rendering, export | Rules. Exists | Built |

**Why so little AI:** in the trials, models gave valid plans when they only had to choose, though not always good ones. A model failed when it had to calculate times and positions (TE-04). So the model chooses and the code calculates.

**Agents and skills for building it:** the six project agents and seven skills are enough. One new skill is useful, "write a story plan" (Step 3A). It needs your approval. The brief names an `AGENTS.md`; the project has none, and `CLAUDE.md` holds the rules.

## 11. Roadmap

**No step is started or approved by this page.** Existing items keep their names: V in [reference-video.md](reference-video.md) §12, Steps in [prompt-to-animation-assessment.md](prompt-to-animation-assessment.md) §14, R in [reference-video-2.md](reference-video-2.md) §12.

| Order | What | State | Size |
|---|---|---|---|
| 1 | Tests on your Mac for DEV-240 to DEV-242 and the other open tasks; Project 01 | Approved, waits for you | — |
| 2 | V1, feet on the floor for any picture size | Not approved | S |
| 3 | DEV-262 (breathe, blink, walk), then Project 02 | Approved | L |
| 4 | DEV-280 to DEV-283, Build from a plan | Approved | L |
| 5 | **F1, effects that live.** Best built together with order 4: see the decision below | **New** | M |
| 6 | Step 3A: Claude Code writes the plan from your prompt | Not approved | S |
| 7 | **F2, staging rules and checks** | First part of Step 6, with new rules | M |
| 8 | V5 labels, V6 flip, R8 quieter music | Not approved | S to M |
| 9 | **F3, blurred copy and shadow; F4, picture list** | The blurred copy is P16-06; the rest is **new** | S; M |
| 10 | Steps 3B, 4 and 5: planner inside the app, changes by prompt | Not approved | L |
| 11 | **F5, calculated effects,** only if pictures are not enough | **New** | L |

### The decision about F1

F1 adds words to the plan format that you approved. A word is only useful when the builder can build it, so both must come together.

| | A. Widen DEV-280 to DEV-282 now | B. Keep the approved plan, add F1 later |
|---|---|---|
| How | I revise the plan and the screen proposal, and you approve them again | F1 becomes version 2 of the plan format |
| Good | Format, check and builder are written once. The first proof can already have glow | The approved plan stays as it is and is finished sooner |
| Less good | DEV-281 becomes larger | The check, the builder and the review screen are opened twice |

**I recommend A,** because no code exists yet and light, loops and movement are what makes this style. The wanted length and default shots of F2 also need new words; they can join the same revision or wait.

**The owner chose A on 2026-12-25** ("Yes, revise it"). The revision is written in [BUILD_FROM_PLAN_PLAN.md](../tasks/BUILD_FROM_PLAN_PLAN.md) and waits for approval. The words of F2 are not in it. New tests changed two points: the builder writes its own keys instead of using the presets, and a shake needs a 2 % closer view, not 4 %. The word *glow* became *shine*, because the approved design already plans an effect called Glow (FX-01).

### What F1 to F5 contain

**Required for F1 to F4:** existing projects still open, no new package, no model, one undo step, ordinary layers and keys, Preview and MP4 the same. New controls need a short screen proposal first.

| | F1. Effects that live | F2. Staging rules and checks | F3. Blurred copy and shadow |
|---|---|---|---|
| **Limit today** | A shown picture stands still. No glow, no shake | A plan can be valid and still look poor: 15 s instead of 30, a torch behind a person | You blur outside the app. People have no shadow |
| **Cause** | Blending has no control. Presets start by hand, and not on the camera | Nothing knows the wanted length or looks at the picture | No tool exists |
| **Solution** | Plan words: *glow*; *keep moving* (float, sway, turn, pulse); *grow*, *brighten*; *leave with a fade*; *flash*; *shake*, on a second group around the scene; a gentle zoom. A place can list its own torches and dust once in the plan. In the editor: a Blending choice | A wanted length; loops and labels kept away from people; default shots when you name none (wide first, close for feelings). Checks from §9 before you press Build | One action saves a blurred copy (P16-06). A soft shadow picture that takes the person's place and follows |
| **Technology** | The numbers of the motion presets as own keys, on layers and on the outer group; `blendMode` | Rules on the drawing list, as in the trial | A copy made once; position keys |
| **Part of the app** | Plan check, builder | Plan check, quality rules | Library, builder |
| **Agents, skills** | `system-architect`, `ui-ux-reviewer`; `task-plan`, `team-review` | `qa-engineer`, `product-manager`; `task-plan` | `ui-ux-reviewer`; `task-plan` |
| **Files** (`app/src/`) | `shared/plan/` and `shared/commands/buildPlan.ts` (both new in DEV-280, DEV-281), `shared/commands/layers.ts`, `renderer/features/editor/Inspector.tsx` | New `shared/plan/checks.ts`; AI Studio's review step | `main/project/service.ts` and `shared/schema/projectIpc.ts` (saving made pictures), `shared/commands/buildPlan.ts` |
| **Architecture** | Project format stays at version 1. **The plan format grows** (DEC-061 needs a dated note) | The same for two of its words | None |
| **Size** | M | M | S |
| **Performance** | 633 instead of 233 keys in the trial. Series made 690 clips in 32 s: **measure the timeline** | Checks a few frames for each shot | One more picture |
| **Security** | The words are a closed list | None | The app writes a file: `security-reviewer` |
| **Tests** | Exact keys; same plan, same result; no edge of the place during a shake; Screen blending equal in Preview and MP4 | Known bad scenes are found; good ones pass | Shadow on the floor, also during a walk; the copy differs only in blur |
| **Accepted when** | Your prompts 3 and 5, and the aura of prompt 7, build without a key by hand, and you like the light | The 30-second prompt gives 27 to 33 s; a torch behind a person is reported | One action gives a blurred copy; shadows follow |

| | F4. Picture list | F5. Calculated effects |
|---|---|---|
| **Limit today** | You find out late which picture is missing. Six fight and magic words are unknown. Folders inside a folder are not opened | The app can only show pictures; it cannot make particles, blur or light |
| **Cause** | The app never compares a story with the Library | No effect layer in the project format |
| **Solution** | From a plan: a list of needed, found and missing pictures, **with a prompt to copy for each missing one.** More words for poses. Real transparency measured; feet as in V1. **Your folders like `CHAR_001/poses` only if you decide it:** criterion 5 of ASSET-05, which you approved, says that inner folders are not opened. One flat folder with good names does the same job | An effect layer with a few settings: kind, amount, colour, strength. Every particle's place comes from a start number and the frame number |
| **Technology** | Existing importer and name rules | PixiJS's own filters and particles |
| **Part of the app** | Picture analysis | Effects |
| **Agents, skills** | `product-manager`, `security-reviewer`; `team-review` | `system-architect`, `technical-researcher`; `tech-research`, `team-review` |
| **Files** (`app/src/`) | `shared/text/pictureNames.ts`, `shared/plan/`; `main/project/importFolder.ts` only for inner folders | `shared/schema/`, `shared/evaluator/`, `renderer/stage/`, `main/project/` |
| **Architecture** | None | **A new version of the project format.** Step 5 needs one too, so do both together |
| **Size** | M | L |
| **Performance** | Reads the points of each picture once | Slower export; must be measured |
| **Security** | With inner folders: depth and file count limited, links not followed | Limits on the number of particles |
| **Tests** | Wrong names; names in another order; pictures that are fully filled | The same frame twice is identical; Preview equals MP4; old projects open |
| **Accepted when** | "The Last Sunrise" with 5 pictures removed names exactly those 5 | An effect that pictures cannot show, named by you, looks right |

**Not recommended:** a new animation engine, AI-made movement or video, an agent for each role, sprite sheets, joints for every person.

## 12. Your 17 acceptance points

| Points | Today | After |
|---|---|---|
| 1, 2, 3: script, characters, places and effects with outside AI | You can start now with the pack; not tried | — |
| 4: upload | Yes, one flat folder | — |
| 5: paste prompts | No | Step 3A outside the app, Step 4 inside |
| 6: analyse pictures | Partly | DEV-280, F4 |
| 7, 8, 13: characters, scenes, movement, timeline | From dialogue only | DEV-281 |
| 9, 11: places, things, effects | No | DEV-281, F1 |
| 10: camera | Two sizes in turn | DEV-281 |
| 12: speech and sound | Speech and captions yes; music and effects by hand | DEV-281 |
| 14, 16: preview, save, open again | Yes | — |
| 15: improve with prompts | No | Step 5 |
| 17: export | Yes, short videos; to be run again after DEV-270 | A one-minute test |

**Zero keys by hand** is a realistic target for this style **when every needed picture exists.** "Supported" should mean: whole-body poses of one size, facing the right way, with the names of the pack, and series with equal sizes.

## 13. Is it possible?

**Yes, likely, for this style.** The reference uses still drawings, loops, fades and cuts. The code can draw all of them, and the trial's numbers are right. But two things have never been seen on a screen or in an MP4: **a scene group that zooms, and glow with Screen blending.** Test both first on your Mac. DEV-281 already begins with the first one. If they pass, what is missing is mostly the part that decides and places, not the part that draws.

| | Difficulty |
|---|---|
| Scenes like the trial, from a plan | Moderate: approved work plus F1 |
| From a prompt, with Claude Code outside the app | Small step after that |
| From a prompt inside the app, without the cloud | Uncertain: depends on a local model that has not passed yet |
| The same character in 14 pictures | Uncertain: depends on the image tool and your choice. **Probably the hardest part of the whole workflow** |
| As good as the reference | Depends on drawings, writing and sound more than on the app |

### Not verified

- Anything on a screen, in Preview or in an MP4: glow with Screen blending, series, group zooms, shake. **Glow has no test at all.**
- MP4 export since DEV-270 changed it: its desktop tests wait for your Mac.
- Every prompt in the pack with a real image or text tool; prices and publishing rights.
- Khmer and Korean versions of the script; any voice.
- Whether a local model can write these plans.
- Speed of the timeline with hundreds of clips; exports of a minute or longer.
- The parts of the video that I did not measure. In particular, shake may exist in other scenes.
- Pages marked "S".

## 14. Where your 18 deliverables are

| Deliverable | Place |
|---|---|
| 1, 2 Video analysis, techniques | §2, and [reference-video.md](reference-video.md) §2 |
| 3 to 9 Pictures, script prompt, characters, places, effects, upload | [throne-room-pack.md](throne-room-pack.md) §1 to §6; §4 and §5 here |
| 10 Prompt-to-animation workflow | §3, §6 |
| 11, 12, 13 Matrix, automatic animation, missing parts | §8, §9 |
| 14, 15 Runtime AI, agents, technology | §10 |
| 16 Proof of concept | §7, and [throne-room-pack.md](throne-room-pack.md) §7 to §9 |
| 17 Roadmap | §11 |
| 18 Feasibility | §13 |

## Change history

| Date | Change |
|---|---|
| 2026-12-25 | First version, for owner review |
| 2026-12-25 | §11: the owner's choice for F1 recorded, with two corrections from new tests |
