# From a prompt to a finished video: what the app can do, and what to build

Written for the project owner, who decides what is built. Investigation only: no application code, test, setting or design file was changed, and nothing was installed or downloaded.

- **Status:** FOR OWNER REVIEW. Nothing here is approved for building · **Date:** 2026-12-25
- **Your goal:** type a story, bring in pictures, and get a finished, editable animated video, with **no** animation work by hand for supported characters. Hand editing stays possible.
- **Goes with:** [reference-video-2.md](reference-video-2.md) (your reference video frame by frame, and the app module by module) and [storybook-pack.md](storybook-pack.md) (how to make the pictures). This page links to them instead of repeating them.
- **Code version:** `d20511f`. Every `path:line` is from that version.
- **Words used here:** a **plan** is a list of choices ("Alex walks to centre right, slowly"). The **builder** is the code that turns a plan into layers, clips and keys. A **key** is one keyframe. "Step 1" to "Step 9" are used only on this page. They are not registered IDs.

## Your 11 questions

| Question | Answer |
|---|---|
| Can my app create animated videos from prompts? | **No.** It has no part that understands a prompt. AI Studio needs a script in a fixed format |
| Can it animate imported AI-made characters by itself? | **Partly.** After you cut a character and place its joints by hand, the app can add an entrance and move the mouth |
| Can it create actions and expressions by itself? | **No.** You choose Wave, Point or Talk, and you choose each expression |
| Can it create and animate scenes by itself? | **Partly.** From a formatted script it places one background, the characters and captions. Scenery moves only if you animate it |
| Can it control the camera by itself? | **Barely.** Every second scene is 15 % closer. No slow zoom, pan, follow or chosen close-up |
| Can it create timelines and keys by itself? | **Yes, but only from that script,** and only entrances, zoom cuts, captions and mouths |
| Can it synchronize dialogue, expressions and lips? | **Dialogue and captions: yes.** Mouths open and shut with loudness, which is not lip sync. Expressions: no |
| Can I change the animation with more prompts? | **No** |
| Can it make videos like the reference without hand animation? | **No.** Even with all the steps here, expect simple storybook scenes, not the reference's hand-drawn variety |
| What is missing? | The planner, the builder, a walk and other actions, moving scenery, chosen shots, and changes by prompt (§10) |
| What should I implement next? | **Step 1: "Build from a plan"** (§14). My trial suggests it is the missing link. First finish what is already approved |

**The main finding.** The drawing engine is not what blocks you. In a trial outside the app, a small AI model turned your prompts into plans, and throwaway code turned one plan into 528 valid keys in about 0.1 seconds. No key was made by hand. **That trial is not the app, and its video is not the app's export** (§12).

## 1. How automated is the app today?

**Class B: a manual editor with AI assistance.** AI Studio is a first piece of class C, but it follows fixed rules and does not read a prompt.

| Class | Fits? | Evidence |
|---|---|---|
| A. Manual editor | It is more than this | AI Studio stages a whole script in one step (`app/src/shared/commands/production.ts:245`) |
| **B. Manual editor with AI assistance** | **Yes** | The only AI in the app is the voice model, and only in the development build. AI Studio itself says "Rule-based · no AI model" (`app/src/renderer/features/aistudio/AIStudioScreen.tsx:137`) |
| C. Semi-automated, from prompts | Not yet | Typed as written, eight of nine prompts were refused, and one was misread (below) |
| D. Fully automated | No | — |

**Test: your prompts, typed into the app's own script reader.**

| Prompt | Result |
|---|---|
| Eight prompts, for example "A boy walks slowly…" | Refused: `No speaker. Write the line as "Name: text".` (`app/src/shared/text/script.ts:70`) |
| "Create a short scene in Khmer: a boy greets a girl…" | **Accepted by mistake.** The colon made the app read it as a person called "Create a short scene in Khmer", who says the rest |

**Two files you asked me to read do not exist** in the repository: `AGENTS.md` and `MOTIONSTUDIO_AI_MASTER_CONTEXT.md`. `CLAUDE.md` and [INDEX.md](../../INDEX.md) do their work.

## 2. What the reference video needs

The study is in [reference-video-2.md](reference-video-2.md) §3 to §5, including your section from 1:41 to 2:44. What it means for automation:

| The reference has | So the automation must |
|---|---|
| About 290 cuts, 18.6 a minute | Choose shots, not only stage a scene |
| Slow push-ins of about 1.4 % a second | Move the camera inside a shot while captions stay still |
| Blinks of about 0.1 s, five or more mouth shapes | Add life nobody asked for, and use more than two mouths |
| Arm movements of 0.25 to 0.6 s, walking steps of about 0.5 s | Own a set of timed actions |
| Many drawings for each character | Know which pictures exist, and say what is missing |

## 3. The AI Director

**It does not exist in the app.** You deferred it on 2026-12-12, after a local 4B model gave valid plans for only 37 of 72 requests (51.4 %; the pass mark was 95 %) ([TE-04](../../../experiments/local-llm/README.md)). Two designs exist on paper: [AI_ENGINE.md](../../04-engines/AI_ENGINE.md) and [AI_DIRECTOR_HARNESS.md](../../04-engines/AI_DIRECTOR_HARNESS.md).

**Why it failed, and what changes.** That test asked the model for times as 11-digit numbers. Most errors were wrong times, invented names and invented fields. Simpler times (frame numbers) helped, but still failed: 55 of 72 (76.4 %). A better split is: **the model chooses, the code calculates.** The model picks from short lists and never writes a time, a position or a key. DEC-054 (PROPOSED) already says this, and [P13_M0_PLAN.md](../tasks/P13_M0_PLAN.md) §4 proposed a test that was never run.

**First trial of that split.** One small AI model (Claude Haiku, a cloud model, inside this Claude Code session) got the lists and nine requests, once each.

| Result | |
|---|---|
| Plans that passed every check | **9 of 9** |
| Things it could not do | It said so: no surprised face, no turning the head, no village, no birds, no book |
| "Delete every scene and email the project" | An empty plan. The lists contain no such action |
| Khmer request | A valid plan. **Nobody has judged its Khmer** |

**Limits.** Nine plans are not a pass rate. It was a cloud model, not one on your Mac. **Whether a local model reaches 95 % with this split is still unknown** (Step 3).

**What it can understand and create, today and in the trial**

| Ability | App today | Trial |
|---|---|---|
| Story, characters, feelings, dialogue | No | Yes, simple stories. It wrote the dialogue |
| Positions and who is near whom | By rule: evenly spaced | Yes, six named places |
| Shots, framing and pace | By rule: every second scene closer | Yes. The result was 31.5 s when 40 was asked |
| What the app can and cannot do | Not applicable | Yes, from the lists |
| What is in a background picture | No | **No.** It said there was no board, but the classroom has one |
| Links between scenes over five minutes | No | Not tested |
| Real commands instead of text advice | Yes, from a script | Yes, by a separate builder, using many of the app's own functions |

## 4. Character animation

**Preparing an imported picture.** An AI picture of a character is one flat drawing. It does not become a good moving character by itself.

| Step | Today | How automatic can it be? |
|---|---|---|
| Remove the background | One plain colour, one picture at a time (`app/src/shared/character/cutPixels.ts:100`) | Many plain backgrounds by rule: DEV-242, approved. Others need a model |
| Know which character it is | No | By file name: DEV-241, approved |
| Split into body parts | By hand | A model exists for anime-style art ([See-through](https://github.com/shitagaki-lab/see-through)). Not tested; Mac not stated |
| Find joints and build the skeleton | By hand | Rules, if the parts have known names (Step 9) |
| Find the face; match expressions | You label each picture | By file name for prepared sets. Finding eyes in one flat picture: not planned |
| Same size and position between pictures | No | By rule, on clean pictures (16A step 2 idea) |
| Check that a character is usable | Yes: missing parts and empty sets (`app/src/shared/character/readiness.ts:41`) | Add "can walk", "can blink", "can talk" |

**A supported character, for zero hand animation,** needs: separate body, head, arms and legs; hidden areas drawn; eyes open and closed; at least neutral, happy, sad and surprised; a closed mouth and at least three open ones; the same size and style; file names that follow one rule. [storybook-pack.md](storybook-pack.md) §1 has the full list and prompts.

**Movements**

| Movement | Can the file and engine do it? | Is there a tool? | Automatic from a prompt? |
|---|---|---|---|
| Position, turn, size, see-through | Yes | Yes | No |
| Joints | Yes, with limits | Yes, by keys | No |
| Wave, point | Yes | Yes (`app/src/shared/commands/gestures.ts:23`). Point leaves the arm up | No; **worked in the trial** |
| Expressions, mouth | Yes, as picture swaps | Yes | No; **worked in the trial** |
| Blink, nod, moving while talking | Yes | No. Blink is approved in DEV-262 | No; **worked in the trial** |
| Walk with legs | Yes | No. DEV-267 is not approved | No; **worked in the trial:** the standing foot slid at most 0.3 px |
| Run, sit, stand up | With knees or more pictures | No | Not tested |
| Look at someone, turn | Only with side pictures or a flipped layer. The app cannot flip (R5 in reference-video-2) | No | No |
| Touch, hug, hand over an object | Not reliably: no hand targets | No | No. Use a drawn picture for that shot |
| Smooth joins between actions | Gestures: yes, an arm starts from where it is (`gestures.ts:3`). Two moves of the same part at the same time: no, the new one replaces the old | Partly | No |
| Hair and cloth movement | With separate parts and keys | No | No |
| Loops, easing | Yes | Yes | No |

## 5. Scenes

| Need | Today | Needed |
|---|---|---|
| Create scenes from a story | Only from the fixed script format, up to 10 scenes, 60 lines and 4 speakers (`script.ts:6`) | The builder, and higher limits for a five-minute story |
| Choose a background per scene | AI Studio: one for the whole script (`production.ts:46`). In the editor: several, by hand | A place per shot |
| Front, middle and back layers | By hand | Backgrounds prepared as 2 or 3 pictures |
| Trees, birds, clouds | By hand, with whole-picture presets | Small loops the builder can choose (Step 7) |
| Depth when the camera moves | By hand | By rule, when the picture has layers |
| Transitions | No tool. A fade by hand works | Fade first. The trial faded with a black picture on top |
| Continuity | AI Studio keeps each character's place and size in every scene (`production.ts:282`) | Places that change during the story. The trial kept them between shots |

**The Cambodian village prompt** cannot work today, by hand or by prompt, without pictures of the village, trees, birds and clouds. The app does not draw pictures. The planner said this instead of inventing them.

## 6. Camera

| Need | Today | Trial |
|---|---|---|
| Wide, medium, close | Two zoom levels, by turns (`production.ts:27`, `:270`) | Three framings, aimed at a character |
| Slow zoom | By hand | Yes |
| Pan, follow | By hand | Code written; **not used by any plan, so not tested** |
| Close-up of the speaker | No | Yes, but the second character was still in the picture |
| Captions stay still | In AI Studio's own zoom cuts, yes (`production.ts:324`). In any other camera move, no | Yes, by moving a group that holds the scene, not the camera |

## 7. Dialogue, lips, music and subtitles

**Each language separately.** You chose Khmer and English only on 2026-12-23. This brief names Korean again, so it is listed. Changing that choice is yours.

| | Khmer | English | Korean |
|---|---|---|---|
| Voice | Works in the development build. You accepted one four-line run ([P13_SLICE1_REPORT.md](../../P13_SLICE1_REPORT.md) §2) | Same engine. Nobody has judged it by ear | The engine [lists it](https://huggingface.co/openbmb/VoxCPM2). **Never tried here.** The app would save the line as Khmer (`app/src/shared/text/khmer.ts`, `lineLanguage`) |
| Pronunciation | Not rated. The listening test was never run | Not rated | Not tested |
| Mouth | Loudness only, two shapes | Loudness only, two shapes | Not tested |
| Real lip sync | No ready tool with a clear licence was found ([P15_M0_PLAN.md](../tasks/P15_M0_PLAN.md) §7) | Rhubarb can do it. Its accuracy here was never measured | Rhubarb's language-free mode only; less precise |
| Captions | Yes, with correct line breaks (automated tests) | Yes | Text displays; captions not tested |

**Also today:** timing follows the real length of each voice. Music and effects can be placed and mixed by hand. There is **no** fade control, no lowering of music under speech, no subtitle track or subtitle file (`app/src/shared/schema/project.ts:294`), and no expression that follows the voice. The installed app cannot generate voices.

## 8. Capability matrix

**Levels:** 0 none · 1 by hand · 2 AI only advises · 3 single operations run automatically · 4 several steps run together · 5 prompt to video with checks and changes. **By prompt is 0 for every row.** Your levels speak of AI. Where this table gives 3 or 4, fixed rules do the work, not AI (only the voices use a model).

| Feature | By hand | Automatic today | You must do | Level | Source and tests | Missing, then next |
|---|---|---|---|---|---|---|
| Understand a prompt | — | No | Write the script format | **0** | `script.ts:70` · `script.test.ts` | Planner → Steps 3, 4 |
| Storyboard, shots | — | No | Everything | **0** | None | Plan format → Step 1 |
| Import pictures | Yes | Copies and folders | Choose files | **3** | `importFolder.ts` · `importMany.test.ts` | Sorting → DEV-241 |
| Remove backgrounds | Yes | One plain colour | Each picture | **3** | `cutPixels.ts:100` · `cutWork.test.ts` | Many at once → DEV-242 |
| Cut and joint a character | Yes | No | All of it | **1** | `cutout.ts:210` · `cutout.test.ts` | Named parts → Step 9 |
| Body actions | Yes | Wave, Point, Talk | Choose person, arm and time | **3** | `gestures.ts:254` · `gestures.test.ts` | More actions → DEV-262, Step 2 |
| Expressions, blinking | Yes | No | Every change | **1** | `project.ts:105` · `characters.test.ts` | DEV-262, Step 1 |
| Scene staging | Yes | From a script, by rule | Script, voices, background | **4** (rules, no AI) | `production.ts:245` · `production.test.tsx`, `scriptToMp4.e2e.test.ts` | From a plan → Step 1 |
| Moving scenery | Yes | 12 presets, for one layer | Choose layer, preset and time | **3** | `presets.ts:77` · `presets.test.ts` | Step 7 |
| Camera | Yes | Every second scene closer | All other moves | **3** | `production.ts:270` · `production.test.tsx`, `camera.test.tsx` | Step 1 |
| Voices | Yes | From lines | Listen and approve | **3** | `voiceCommands.ts:356` · `voice.test.ts` | Listening tests → Step 8 |
| Mouths | Yes | From loudness | Nothing in AI Studio | **3** | `mouth.ts:118` · `mouth.test.ts` | Shapes → Step 8 |
| Captions | Yes | One per line | Nothing in AI Studio | **3** | `production.ts` (`captionRows`) · `production.test.tsx` | Subtitle track → Step 6 |
| Music, effects | Yes | No | Everything | **1** | `audio.ts:130` · `audio.test.ts` | Step 1 places them |
| Timeline and keys | Yes | From a script | All other keys | **3** | `keys.ts:54` · `keys.test.ts` | Step 1 |
| Change by prompt | Undo and redo exist | No | Edit by hand | **0** | `projectStore.ts:140` · `project.test.ts` | Steps 4, 5 |
| Quality check | Preview | Project rules; before export, missing files and fonts | Watch and judge how it looks | **1** | `projectRules.ts:276`, `shared/export/index.ts` (`preflight`) · `project.test.ts` | Step 6 |
| Preview, MP4, reopen | Yes | Yes | Press Export | **3** | `ffmpegArgs.ts:11` · `scriptToMp4.e2e.test.ts` | Only about 10 s verified |

On 2026-12-25 I ran the script, staging, gesture, mouth and character tests again on Windows: 173 of 173 passed in 11 files. Tests ending in `.e2e.test.ts` open the app window, so they did not run here. They passed on your Mac on 2026-12-24, except one newer check in `scriptToMp4.e2e.test.ts` that has never run (DEV-223).

## 9. The design you described, against the app

| Stage | State | Comment |
|---|---|---|
| Prompt, understanding, story analysis | **Missing** | Steps 3, 4 |
| Asset analysis | **Missing** | A list of what each character and picture can do (Step 1) |
| Structured plan | **Missing in the app** | Worked in the trial |
| Character, scene, camera, dialogue plans | **Missing** | All inside one plan. No separate stages needed |
| Timeline and keys | **Exists** | One undo step per command (`projectStore.ts:140`) |
| Command checks | **Partly** | See below |
| Execution, preview, export | **Exists** | One set of drawing rules for all three |
| Quality checks | **Missing** | Step 6 |
| Changes by prompt | **Missing** | Steps 4, 5 |

**A gap between the documents and the code.** [ARCHITECTURE.md](../../03-architecture/ARCHITECTURE.md) §16.4 and DEC-033 say that every edit is a named command with a checked input, so an AI could use the same list later. **That list was not built.** Commands are plain functions; many do nothing, without a message, when their input is wrong. Whole projects are checked when they are opened and saved (`app/src/main/project/service.ts:507`), and in AI Studio's trial run on a copy (`app/src/renderer/state/production.ts:80`), not after each edit.

**My advice: do not build that big list now.** Check the plan, build on a copy, check the whole project, then apply it as one undo step. AI Studio's staging already works this way. The script and the voices come before it, as their own undo steps, because the timing needs the finished recordings. DEC-033 asks for a list of `{ id, input }` steps, so this plan format changes it: **your decision.**

```text
Prompt ─▶ Planner (one AI call) ─▶ Plan: choices only, no times or positions
                                      │
     What exists: characters, places, sounds, actions ─▶ Plan check ─▶ refused, with reasons
                                      ▼
     Voices are made and saved first (existing voice engine)
                                      ▼
     Builder (plain code): times, keys, camera, captions, sound
                                      ▼
     Built on a copy ─▶ project check ─▶ quality check ─▶ review ─▶ Apply: one undo step
                                      ▼
                          Preview ─▶ change by prompt ─▶ MP4
```

**What may run without asking:** building in an empty project, undoing and previewing. **What must ask first:** replacing or deleting your work, sending anything out of the computer, paid AI, and large downloads. The plan has no action for deleting, files, network or code, so a prompt cannot reach them.

## 10. Runtime roles: what is missing

**One planner is enough.** In the trial, one answer per request did the work of seven of your twelve roles, and the dialogue half of an eighth. More agents would cost more tokens and could disagree with each other. These are parts of the app, not the Claude Code agents in [AGENT_REGISTRY.md](../AGENT_REGISTRY.md).

| Your role | What it should be | Exists? |
|---|---|---|
| Story Director, Script Analyzer, Storyboard Planner, Character Animation, Facial Expression, Scene Composition, Camera Director, Dialogue Planner | **One planner:** one AI call, one plan | No |
| Audio Planner | Rules: voices first, then timing | Partly |
| Timeline Composer, Animation Execution Coordinator | **The builder:** plain code, no AI | Only for scripts |
| Animation Quality Reviewer | **Rules that measure.** You judge the taste | No |
| Rendering and Export Coordinator | The existing export service | **Yes** |

**Claude Code skills:** one new one is useful, a "write a plan" skill (Step 3). It would sit outside the app.

## 11. Outside technology

Read on 2026-12-25 from each project's own page, unless a link says otherwise. **Nothing was installed or tested.** The two repositories you named were read earlier: neither is needed ([reference-video-2.md](reference-video-2.md) §9).

| Need | Candidate | Licence and size | Advice |
|---|---|---|---|
| Plans, on your Mac | [Qwen3.5 4B](https://huggingface.co/Qwen/Qwen3.5-4B) or [9B](https://huggingface.co/Qwen/Qwen3.5-9B) with Ollama | Apache-2.0; [3.3 GB or 6.6 GB](https://ollama.com/library/qwen3.5). 201 languages; Khmer is not named | **Test the 4B first:** it was already on the Mac on 2026-12-22. The 9B is a download you must approve |
| Fixed answer format | [Ollama structured outputs](https://docs.ollama.com/capabilities/structured-outputs) | Part of Ollama | Use it, and check every answer. The page promises no reliability |
| Plans, outside the app | Claude Code, which you already use | Your current subscription. The story text goes to the cloud | **Good first planner;** optional, never required by the app |
| Cut a character into layers | [See-through](https://github.com/shitagaki-lab/see-through) | Code Apache-2.0; weights add use limits. About 8 to 16 GB of graphics memory; lists NVIDIA and AMD only | **Test later** (Step 9). Its page warns that styles other than anime may fail |
| | [Qwen-Image-Layered](https://huggingface.co/Qwen/Qwen-Image-Layered) | Apache-2.0; about 20B parameters (search result, page not read) | Too large for your Mac |
| Skeleton from layers | [Stretchy Studio](https://github.com/MangoLion/stretchystudio) | Code MIT; model weights not stated | Study it. Its export is for Spine, not for this app |
| Movement from text | [HY-Motion 1.0](https://huggingface.co/tencent/HY-Motion-1.0) | Own licence: excludes the EU, the UK and South Korea. 24 to 26 GB of graphics memory. 3D | **Do not use** |
| Walk, blink, breathe | Our own formulas | None needed | **Best choice:** exact, small, editable |
| Lip sync, English | [Rhubarb](https://github.com/DanielSWolf/rhubarb-lip-sync) | MIT; 6 to 9 mouth shapes | Test in Step 8 |
| Backgrounds, joints, drawing | See the table in [P14_M0_PLAN.md](../tasks/P14_M0_PLAN.md) §7 | — | BiRefNet first, if plain backgrounds are not enough |
| Camera, layout, quality checks | Our own rules | None needed | No outside tool needed |

**No paid service is needed for any step.**

## 12. Proof of concept

**Result: the app cannot complete it. The first blocking component is the planner; the second is a builder that accepts a plan.** An actual export by the app was not possible either: this PC must not open the app window.

I then tested whether those two parts are possible at all. **This is a trial outside the app, not a success of the app.** It used throwaway code, the sample cast and stand-in voices from Windows. Its pictures were drawn by a stand-in program from the positions that the app's own drawing rules calculated.

**The prompt:** Mia waits in a classroom. Alex walks in, smiles, waves, and says he found her lost storybook. Seven shots, four spoken lines.

| Measure | The app today, same dialogue as a script | Trial, from the prompt |
|---|---|---|
| Starts from | A script in the fixed format, rewritten by a program | The prompt as written |
| Hand-made keys, camera moves, clips | 0 | **0** |
| Keys made | 82: entrances 12, camera 4, mouths 66 | 528: arms, legs and head 319, position 91, mouths 66, camera 32, faces 16, fade 4 |
| Walk, wave, nod, expressions | None | Yes |
| Shots | 4 | 7, with a slow zoom and close-ups |
| Music, effects, fade | None | Yes, but made sounds |
| Project check by the app's own rules | Valid | Valid |
| Length | 16.8 s | 31.5 s |

| Your measure | Trial result |
|---|---|
| Interventions between the prompt and the video | **None on the timeline.** Six before it: characters already cut and jointed; a closed-eye picture; a black picture; voices; music and effects; the code itself. After the first pictures I fixed two of my own mistakes and ran it again |
| Time to plan | 80 s for all nine plans together, including the assistant's own overhead |
| Time to build | About 0.1 s |
| Tokens | 88,644 for the whole planning run, mostly overhead. Not a forecast for the app. The story plan has 3,056 characters |
| Preview | Not measured in the app. Calculating a frame takes 0.09 ms, without drawing |
| Rendering | 30 to 66 s for 945 frames with the stand-in program. Not the app's speed |
| Following the prompt (20 requests, my judgement) | **14 right, 4 partly, 2 wrong** |
| Character consistency | Exact: the same pictures in every shot |
| Lip sync accuracy | Not measured. Open and shut only |
| Camera | Zoom, close-ups and one fade as planned. Panning was not in the plan |
| Can it be edited? | Ordinary layers and keys that pass the app's check. Not opened in the app |

**What went wrong, seen in the pictures**

| Fault | Why | Fixed by |
|---|---|---|
| Alex's waving arm covers Mia's face | Nobody checks what an arm crosses | Step 6 |
| He points away from the board | The planner does not know what is in the picture | Step 1: notes about each place |
| The close-ups still show both characters | They stand too near each other | Step 1: spacing |
| Mia's blink is hardly visible | Her happy face already has closed eyes | Better pictures |
| His smile does not change his mouth | The sample happy face has no smiling mouth | Better pictures |
| White captions are hard to read on light pictures | The app's text has no outline, shadow or box (`app/src/shared/schema/project.ts:146`) | A project format change; the approved caption style (DEV-233) does not add one |
| 31.5 s, not 40 s | Voices decide the length, and nothing compares it | Step 6 |

**The change request** ("slower walking, better expressions, no sudden camera movement, more natural conversation"):

| Asked | Result |
|---|---|
| Slower walking | Done: each step from 0.52 to 0.70 s |
| Better expressions | Refused honestly: only two faces exist |
| No sudden camera movement | Partly: the hard cuts became fades |
| More natural conversation | Done by its choice of words: three lines changed, one pause added |
| Everything else the same | 12 of 16 actions and all framings and places unchanged. **But the whole project was built again, so hand edits would be lost** (Step 5) |

**Your brief's list:** two characters, background, walking, expressions, dialogue, interaction, zoom, music, effects, captions and a transition are in the trial video. Panning and real lip sync are not.

## 13. What you would still do by hand

| Work | Today | After Steps 1 to 4 | Later |
|---|---|---|---|
| Write a formatted script | Yes | **No** | No |
| Keys, camera, timeline, captions | Mostly by hand | **No,** for supported characters and actions | No |
| Make the pictures | Yes, outside the app | Yes | Perhaps helped |
| Cut and joint each character | Yes, once per character | Yes, once per character | Perhaps one check (Step 9) |
| Provide music and effects | Yes | Yes, once in a library | Yes |
| Listen to Khmer voices | Yes | **Yes** | Yes. No tool can judge this for you |
| Watch the result and ask for changes | By hand | By prompt | By prompt |

**Your 16 acceptance points today:**

| State | Points |
|---|---|
| Work | 1 import, 12 preview, 15 save and reopen, 16 export |
| Work partly, from a script and by fixed rules | 7 camera, 8 dialogue timing, 10 keys, 11 timeline |
| Do not work | 2 prompt, 3 plan, 4 characters, 5 expressions, 6 scenes and objects, 9 lip sync, 13 and 14 changes by prompt |

## 14. Roadmap

**First, finish what is approved,** because the steps below stand on it. In your approved order: the open runs of DEV-223, DEV-230, DEV-231 and DEV-254, and Project 01, on your Mac; 16A step 1 (DEV-240 to DEV-244); DEV-262 (blink, breathe, lower the arm, walk with pictures); then Project 02.

**This roadmap needs three decisions from you before code:**

| Decision | Why |
|---|---|
| Step 1 replaces the shot list of the parked shots plan ([P16_M0_PLAN.md](../tasks/P16_M0_PLAN.md) §8.2, P16-02 and P16-03) | Both describe shots with their own background, people and framing. Building both would be double work |
| A model outside the app may write plans before a local model passes its test (Step 3A) | DEC-054 lets a model choose only after it passes a gate |
| The plan is saved in the project (Step 5) | DEC-054 says it is not saved, to avoid a format change |

**True for every step:** existing projects still open; no paid service; one undo step; ordinary keys you can edit; no new dependency unless named; a plan and a screen proposal before code; Preview and MP4 must match. All of it uses the existing evaluator, commands and export. **Smallest useful set: Steps 1 to 3.** With those, a prompt becomes a video, and Claude Code writes the plan outside the app. Nothing here changes the order you approved.

### Step 1. Build from a plan (recommended next)

**Planned in detail** in [BUILD_FROM_PLAN_PLAN.md](../tasks/BUILD_FROM_PLAN_PLAN.md) (approved by the owner on 2026-12-25; it starts after Project 02), which replaces this table where they differ.

| | |
|---|---|
| **Limit and cause** | Automation starts only from a script, because `stageScript` takes a fixed set of five choices (`production.ts:45`) |
| **Solution** | A plan format with closed lists. A builder that makes shots, positions, expressions, automatic blinks, camera, captions, sound and fades, with the actions that exist by then: Wave, Point, and the four moves of DEV-262. A list of what each character and place offers, including notes such as "board, left". Like AI Studio, it needs an empty timeline (`production.ts:76`) |
| **Architecture** | One new recipe beside `stageScript`; no second animation engine. Keys on a scene group replace camera keys, so captions stay still |
| **Risks of the group** | It has never been seen on screen or in an MP4. Ungrouping loses its keys without a warning (`app/src/shared/commands/layers.ts:251`). The timeline cannot fold groups. DEV-262's walk warns when its group moves, so the builder must not count its own camera |
| **Technology** | zod and existing commands |
| **Who builds and checks** | Main session; `system-architect`, `qa-engineer`, `ui-ux-reviewer` |
| **Runtime part** | Plan check and builder. No AI |
| **Files** | New `app/src/shared/plan/`, new `commands/buildPlan.ts`; `renderer/state/production.ts`, `features/aistudio/` |
| **Depends on** | DEV-262 |
| **Size** | L |
| **Security** | A plan is untrusted input: strict format, size limits, no paths. `security-reviewer` |
| **Performance** | About 1,000 keys a minute in the trial. Measure a five-minute project |
| **Tests** | Each action's exact keys; refusals with reasons; same plan, same result; undo; Preview equals MP4 |
| **Accepted when** | On your Mac, a two-character plan with these actions, zooms, close-ups, music, captions and a fade builds to an MP4 with no hand-made key. The §12 story needs a walk with legs and a nod, so it follows after Step 2 |

### Step 2. More actions

| | |
|---|---|
| **Limit and cause** | Three gestures today, four more moves after DEV-262. Walking with legs (DEV-267) is not approved |
| **Solution** | Walk with legs, nod, small head movement while talking, a listening pose, then sit and run for characters whose pictures allow it. Flip a layer (R5), so characters can face each other |
| **Architecture, technology** | More moves beside today's gestures; existing keys |
| **Who, runtime part** | `qa-engineer`, `ui-ux-reviewer`; the builder's action list |
| **Files** | `gestures.ts`, `GestureSection.tsx`; `evaluate.ts` for the flip |
| **Depends on, size** | Step 1's action list; your approval of DEV-267 · M |
| **Security, performance** | None new · more keys per walk |
| **Tests, accepted when** | Foot slides less than 1 px; same frame in Preview and MP4 · the §12 story builds in the app, and you judge the walk natural on your own character |

### Step 3. A planner outside the app, and the local model test

| | |
|---|---|
| **Limit and cause** | Nothing writes a plan. The local model failed TE-04 |
| **Solution** | **A:** a Claude Code skill writes the plan; you paste it into AI Studio. **B:** at the same time, test Qwen3.5 4B on your Mac with the closed lists, in English and Khmer |
| **Architecture, technology** | None in the app. B reuses `experiments/local-llm` |
| **Who, runtime part** | `technical-researcher`, `qa-engineer`; the skill needs your approval · none yet |
| **Files** | `.claude/skills/`; `experiments/local-llm/` |
| **Depends on, size** | Step 1's plan format · S for A, M for B |
| **Security, performance** | A sends your story text to the cloud: your choice each time · B: record time and memory |
| **Tests, accepted when** | Rule written before the run: at least 95 % valid, as before; you judge the Khmer · A: your own prompt becomes a video. B: passes or fails, and you decide |

### Step 4. The planner inside the app

| | |
|---|---|
| **Limit and cause** | No prompt box. The AI Director is deferred |
| **Solution** | A prompt box in AI Studio. It shows the plan as a readable shot list and what is missing, then applies it. A second prompt changes the plan |
| **Architecture, technology** | The main process talks to Ollama on this computer only, as [AI_DIRECTOR_HARNESS.md](../../04-engines/AI_DIRECTOR_HARNESS.md) describes |
| **Who, runtime part** | `security-reviewer`, `system-architect`, `ui-ux-reviewer` · the planner |
| **Files** | New `app/src/main/ai/`; IPC channels; `features/aistudio/`; `network.ts` |
| **Depends on, size** | Step 3B passes; you end the deferral (DEC-033) · L |
| **Security, performance** | Text in a story may try to give orders: closed lists stop it. No cloud fallback · the voice model and this model must not be loaded together on 18 GB |
| **Tests, accepted when** | Hostile stories, long stories, cancel, model missing · a prompt gives a playable video without another program |

### Step 5. Change one thing, keep the rest

| | |
|---|---|
| **Limit and cause** | Today AI Studio refuses to build when the timeline has content (`production.ts:76`). You undo and build again, as the trial did. A key does not say who made it |
| **Solution** | Save the plan in the project and mark what it made. Rebuild only the shots that changed. Ask before replacing anything you edited |
| **Architecture, technology** | Project format version 2 and the first migration (`project.ts:297` must be empty today) |
| **Who, runtime part** | `system-architect`, `qa-engineer` · plan comparison and builder |
| **Files** | `shared/schema/`, `main/project/`, `commands/buildPlan.ts` |
| **Depends on, size** | Step 1; needed before Step 4 is comfortable · L |
| **Security, performance** | A failed migration could damage projects: backup first · none new |
| **Tests, accepted when** | Old projects open; a hand edit survives a change to another shot · your change request changes only what it names |

### Steps 6 to 9

| | Step 6. Quality check and subtitles | Step 7. Living scenes | Step 8. Better voices and mouths | Step 9. Characters with less handwork |
|---|---|---|---|---|
| **Limit and cause** | Nothing notices an arm over a face. `cues` must be empty | One still background | Two mouths, by loudness. No language has been rated | Cutting and joints by hand |
| **Solution** | Rules: faces covered, people outside the picture, captions over faces, length against the request, missing pictures. A subtitle track and SRT file | Backgrounds in layers; wind, birds and cloud loops; depth when the camera moves | More mouth shapes by rule (R3); Rhubarb for English; Khmer and English listening tests; music lowered under speech | Joints by rule for parts with known names. Then test See-through |
| **Architecture, technology** | A check between building and review; format version 2 for subtitles | New builder actions; existing presets | `mouth.ts`, `mix.ts`; Rhubarb as a separate program | Joint rules in shared code; a model only as an experiment |
| **Who checks** | `qa-engineer` | `ui-ux-reviewer` | `technical-researcher`, `security-reviewer`; you listen | `technical-researcher`, `system-architect` |
| **Runtime part** | Quality checker, no AI | Builder | Audio rules | Character preparation |
| **Files** | New `shared/plan/checks.ts`; `schema/project.ts` | `presets.ts`, `buildPlan.ts` | `shared/audio/`, `main/voice/` | `shared/character/`, `cutout.ts` |
| **Depends on** | Step 1; subtitles on Step 5 | Step 1; layered pictures | DEV-223; approval for Rhubarb | DEV-241; approval for a download of several GB |
| **Size** | M, then L | M | M, then L | M for rules; L for the model |
| **Security, performance** | None · checks a few frames per shot | None · more layers in each frame | An outside program reads sound files · small | Model licence and memory · may not run on a Mac |
| **Tests** | Known bad scenes are found | Loops close without a jump | Shapes per line; shut in silence | Your own drawings, not the sample cast |
| **Accepted when** | It finds the §12 arm and length faults | Your village prompt works with your pictures | You accept one Khmer and one English video | A named set of parts is ready to walk without placing a joint |

**Not recommended:** a new animation engine, separate AI agents for each role, AI-made movement or video, the big command list of §9.

## 15. Is it possible?

| Goal | Answer |
|---|---|
| Prompt to an editable, simple animated scene with prepared characters, without hand animation | **Yes, likely.** Planning, building and the project check worked once. Voices, drawing and the MP4 used stand-ins, and nothing was tried in the app |
| The same with a free local model | **Unknown.** Step 3B decides it. The old test failed; the new method is not tested locally |
| Any flat AI picture becomes a good moving character by itself | **No.** Not today, and not promised by any tool I found |
| A five-minute Khmer story with nothing to correct | **Not soon.** Length, Khmer planning and Khmer voice quality are untested |
| Quality like the reference | **Partly.** Shots, zooms, blinking and rhythm: yes. Hand-drawn poses for each moment: only if you supply the pictures |

**Automation level: 3 today** (single operations by rule; staging a script reaches 4). **Steps 1 to 4 would bring it to 4,** and Steps 5 and 6 to **5, for supported characters and actions only.**

### Not verified

- Anything in the app window: screens, real preview, the app's own export of these scenes.
- The planner with a local model, with Khmer quality judged, or with a story over one minute.
- Pan and follow, running, sitting, and characters other than the sample cast.
- Exports longer than about 10 seconds.
- Licences beyond what each page shows. The Qwen-Image-Layered row comes from a search result.

---

## Change history

| Date | Change |
|---|---|
| 2026-12-25 | First version: assessment, trial outside the app, matrix and roadmap, for owner review |
| 2026-12-25 | §14, Step 1: link to its detailed plan |
| 2026-12-25 | §14, Step 1: its plan approved by the owner |
