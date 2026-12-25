# Storybook reference video: analysis, what the app can do, and what to build next

Written for the project owner, who decides what is built. Investigation only: no application code, test, setting or design file was changed, and nothing was installed or downloaded.

- **Status:** FOR OWNER REVIEW. Nothing here is approved for building · **Date:** 2026-12-25
- **Reference:** [Bon Appétit! | Stories for Teenagers](https://www.youtube.com/watch?v=cD4aQKOkGoE), English Fairy Tales, 15:45, accessed 2026-12-25. It is not the video in [reference-video.md](reference-video.md).
- **Goes with:** [storybook-pack.md](storybook-pack.md), which holds the character guide, the prompts and the 45-second proof of concept.
- **App version:** studied at `bafc05a` plus the DEV-231 work, which another session committed (`655fb73`, `9bba9b2`) while this was written. Code lines are cited at `9bba9b2`. The tests ran shortly before that commit.
- **Labels:** R1 to R12 are used only on this page. They are not registered IDs.

**Update, 2026-12-25:** the owner chose the other reference's style, whole-body poses, as the main style ([reference-video.md](reference-video.md)). This page is kept for later work with joints.

## 1. The answers

| Your question | Answer |
|---|---|
| Can the app make videos like the reference now? | **Partly.** The engine can draw this style. A short scene is possible with a lot of hand work. A 15-minute video with about 290 shots is not practical yet |
| Can I make similar original characters with outside AI tools? | **Probably yes.** Several tools accept a reference picture, which is what keeps a character the same. No tool was tried here |
| Can the app animate them naturally? | **Partly.** Arms, heads and faces can move well by keyframes. Blinking, breathing, walking and good talking mouths have no tool, so you would key them by hand |
| What works already? | Keyframes, easing, jointed characters, picture swaps, camera zoom, sound mixing, MP4 export |
| What needs improvement? | Bringing in and sorting pictures, the timeline, captions under zoom, talking mouths, the voice screen |
| What is missing? | Blinking, breathing, walking, saved actions, mirroring, scene tools, effects, a subtitle track |
| What is the fastest practical way? | Keep the engine. Make jointed characters from AI pictures, then build a small set of ready-made movements (R1) |
| What should be built next? | First finish what is approved (DEV-254, which another session has started, then DEV-240 to DEV-244). Then **R1, the acting moves** |

**One finding changes an earlier assumption.** Your current route swaps whole-body pictures. This reference does not: when an arm moves, every frame shows a new angle. To look like it, a character needs **jointed arms and a separate head, eyes and mouth**. The app already supports this.

## 2. How the video was studied

| | |
|---|---|
| **Looked at** | Frames of the whole video every 5 seconds, every second from 1:41 to 2:44, and frame by frame in selected moments |
| **Measured by script** | Cuts (2,932 samples, 0.32 s apart) and camera movement (72 shots spread over the video) |
| **Camera check** | The tool was tested first on known zooms of 1, 2 and 5 %. It read 1.02, 2.02 and 4.99 % |
| **Sound** | **Nobody listened.** Only the level was measured, for one minute (1:43 to 2:43). Voices, music and effects cannot be judged from that |
| **Not known** | Which software the makers used, and how they work. Those parts are marked as inferred |

No frame, sound or dialogue from the video is stored in this repository.

## 3. Video analysis

### 3.1 Observed

| Subject | What the frames show |
|---|---|
| **Style** | Clean dark outlines, flat colour with one or two shadow tones on people. Backgrounds are painted in more detail, with warm lamps against blue night |
| **Proportions** | Realistic teenagers and adults with large eyes, about seven heads tall (judged by eye) |
| **Views** | Mostly three-quarter front. Back views are common. One person can change from front to back inside a shot |
| **Shots** | About 290 cuts, 18.6 a minute. Half of the shots last 2.6 s or less; the longest is 16 s |
| **Camera** | 61 shots could be measured. In 24 the camera moves slowly **in**; 37 are still. No shot pulled out. Typical speed is 1.4 % a second, from 0.65 to 5.6 |
| **Depth** | 12 moving shots were checked for layers moving at different speeds. **None was found.** In four of them many points could not be followed, so a small effect could be missed. Depth comes from objects and backs placed in front |
| **Arms** | A swing takes about 0.25 to 0.6 s, goes slightly too far, settles, then holds for seconds (1:55.6 to 1:56.2) |
| **Mouths** | At least five different drawings, changed at once with nothing in between. Each stays 0.12 to 0.32 s (1:49.0 to 1:50.6) |
| **Blinks** | About 0.1 s, with a half-closed drawing. At 6:56 and 6:57 the eyes close exactly while the head changes position |
| **Walking** | Legs really cross, with a step about every half second (2:05). Some walks show only the upper body |
| **Running** | No clear full-body run was found |
| **Sitting** | A cook stands at 8:54 and sits at 8:55, behind a table that hides the legs |
| **People at rest** | Often almost completely still. Only the speaker moves |
| **Holding things** | Bowls, a basket and papers move with the hands |
| **Effects** | Steam, fire, glowing windows, wind, a star flash on a stumble, a thought bubble |
| **Transitions** | Nearly all hard cuts. A few short fades through white (2:21, 7:20, 10:38), one fade to black, one split screen |
| **Text** | Small white subtitles on a dark strip that never moves with the camera |
| **Sound level** | Almost never silent: the longest quiet moment in the measured minute was 1.1 s |

### 3.2 Inferred, not proven

- The people are jointed cut-out figures with swapped heads, mouths, hands and views, moved by keyframes. This is common in studio 2D software.
- The makers draw one background large, then reuse it. The alley shot at 2:04 and the basket at 2:11 return at 2:33 and 2:39.
- Blinks are used on purpose to hide a change of head drawing.
- Music or background sound runs under almost everything.

## 4. Scene by scene

**Techniques used in both tables**

| Key | Technique | In the app |
|---|---|---|
| **A** | Hard cut, slow push in | Camera zoom keys |
| **B** | Jointed arm: quick swing, small overshoot, long hold | Part rotation keys with **Back out** easing |
| **C** | Swapped mouths | Mouth set, hold keys |
| **D** | Blink, often on a head move | A second set for eyes, hold keys by hand |
| **E** | Walk with crossing legs | Leg part keys by hand |
| **F** | Change of view, front to back | A second character for the back view |
| **G** | Thing held in the hand | Extra part hanging from the hand |
| **H** | Repeating effect: steam, fire, glow | Images with opacity or position keys. No picture loop tool |
| **I** | People or objects in front | Image layers on top |
| **J** | Fade through white or black | Full-frame image with opacity keys |

### 4.1 Your section, 1:41 to 2:44

| Time | Observed | Likely made with (inferred) | To reproduce |
|---|---|---|---|
| 1:41 | Wide kitchen; the head cook gives an order | Three figures, one background | A, B, C |
| 1:44 | Close on the young cook: hand to forehead, then palm up; another cook's back in front | Close-up figure, front layer | A, B, C, D, I |
| 1:50 | Wide, 10 s. The head cook swings both arms out and holds about 3 s; the others barely move | Arm keys on one figure only | A, B, C |
| 2:00 | Close; the cook lifts a bowl and leaves | Bowl fixed to the hands | B, G |
| 2:04 | Alley at night. He walks to a crate, changes to a back view at 2:07, puts the food down and goes back | Walk cycle, two views | E, F, G |
| 2:11 | A basket; a hand reaches in | One arm over a still picture | B |
| 2:14 | Mia at her shelter, then stirring a pot | Back view, moving arm, steam and fire loops | A, B, F, H |
| 2:17 | The pot; food drops in | Small pictures with position keys | H |
| 2:20 | Street; a short white flash hides Mia's change from back to front | Fade through white | F, G, J |
| 2:22 | An old man and a girl drink, then he talks | Bowl and hand move together | B, C, G |
| 2:30 | Mia close; her arm rises in 0.25 s with a blink | Arm keys, eye swap | A, B, C, D |
| 2:33 | The alley walk again | Reused shot | E |
| 2:39 | The basket again, with another hand | Reused background | B |

### 4.2 The rest of the video

| Time | Story (from the pictures) | Techniques |
|---|---|---|
| 0:00 | Teaser, then the kingdom; slow move in on the castle | A, H |
| 0:18 | The restaurant and the king | A, B, C, I |
| 0:45 | The street; a man walks, trips on a stone and drops his food; a girl remembers in a thought bubble | E (upper body, then feet), B, G, H, a picture in a bubble |
| 2:50 | Guests; a girl is bored by the food | B, C, D, I |
| 3:40 | The chef has doubts, leaves, and finds Mia's shelter | E (upper body), F, H |
| 4:35 | The chef and Mia talk; he tastes the food | B, C, D, F, G. The camera is still |
| 7:15 | Mia trains as a chef | J, B, G |
| 8:05 | Serving guests; one sits down | B, C, I |
| 9:25 | War, a new king, and a refusal | B, C, G |
| 10:38 | Prison and the prison kitchen | J, A, I (bars in front), H |
| 12:55 | A meal with the prisoners; the guards join | A, B, C, G |
| 14:15 | The old king returns with soldiers | A, E, F |
| 14:35 | Reward, then an ending in split screen | J, C, two pictures side by side |

The second table was read from frames 5 seconds apart, so short actions may be missing.

## 5. Techniques to use

**Recommended mix: jointed cut-outs + picture swaps + keyframes + a slow zoom.** The app has all four.

| Technique | Verdict | Why |
|---|---|---|
| Cut-out animation | **Use** | It matches what the frames show |
| Skeletal animation | **Use, as built** | Parts already follow their parent. No outside engine is needed |
| Expression swapping | **Use** | Mouths, eyes and brows in this style change at once |
| Keyframe animation | **Use** | Every movement here can be written as keys |
| Procedural animation | **Use to write keys** | Blinks, breathing and walks can be worked out by a rule, then edited by hand |
| Lip sync | **Use, in two steps** | First more mouth variety from loudness, later real speech sounds (R3) |
| Sprite animation | **Only for effects** | Steam, fire and splashes |
| Inverse kinematics | **Not as a feature** | A small formula can place the feet while a walk is written. In a test, 9 keys per joint kept the foot within 0.2 px sideways and 1.9 px up or down on a 400 px leg |
| Mesh deformation | **Later, optional** | Softer clothes and hair. This reference does not need it. PixiJS, already in the app, [has mesh objects](https://pixijs.com/8.x/guides/components/scene-objects/mesh) |
| Morphing | **No** | The reference shows no in-between drawings on mouths |
| Frame-by-frame drawing | **No** | Too much artwork for the result |
| AI facial animation | **No** | It gives finished video, which you could not edit |

## 6. What the app can do today

**How this was checked.** I read the source and ran the unit and component tests. I also ran the app's own drawing rules on small test cases. **The app window was not opened,** because this company PC must not run it. So "verified" means proven by automated tests, here or on your Mac, and not that I watched it work.

| Test result, 2026-12-25, Windows | |
|---|---|
| Full run | 1,841 passed, 17 failed, 8 skipped |
| 8 of the 17 | Known limits of this PC: 7 need a right to make symbolic links, 1 needs an encoder setting Windows refuses |
| The other 9 | 8 ran out of time and 1 could not find a dialog while the PC was busy. All 9 passed when their files ran again with less load |
| Your Mac | 1,669 of 1,669 on 2026-12-24 ([DEV-222.json](../evidence/DEV-222.json)) |

| # | Module | Class | What exists, and what limits it |
|---|---|---|---|
| 1 | Character Studio | **Requires improvement** | Cutting, parts, joints, expressions. No screen renames, relabels or shifts a picture in a set. Nobody has cut a real drawing yet |
| 2 | Background removal | **Partial** | Clears one plain colour, one drawing at a time (`app/src/shared/character/cutPixels.ts:100`). Edges are hard |
| 3 | Character rigging | **Requires improvement** | 64 parts, joint limits. Front-to-back order is fixed, no mirroring (§7, row 9) |
| 4 | Animation engine | **Implemented and verified** | Keys, easing, groups. Editor, preview and export use one set of rules (`app/src/shared/evaluator/evaluate.ts:2`) |
| 5 | Facial expressions | **Partial** | 8 expressions (`app/src/shared/schema/project.ts:105`). Separate eyes and brows work as extra sets. No automatic blink |
| 6 | Pose library | **Partial** | Copy and paste a pose; it is lost when you quit. Whole pictures can be a Poses set |
| 7 | Motion and actions | **Partial** | 12 whole-layer presets, and Wave, Point, Talk (`app/src/shared/commands/gestures.ts:23`). No walk, breathing or sitting |
| 8 | Timeline | **Requires improvement** | Works and is tested. Shows about six rows and cannot fold groups |
| 9 | Scene editor | **Partial** | The canvas works. No screen adds, renames or deletes a scene, or sets its length (KI-45) |
| 10 | Camera | **Requires improvement** | Zoom, move and tilt by keys: enough for this style. Captions move with it |
| 11 | Backgrounds and assets | **Requires improvement** | PNG, JPEG, WebP and sound. No folder import, filters or tags yet (DEV-240 to DEV-242) |
| 12 | Voice Studio | **Requires improvement** | Khmer and English voices in the development build. English has never been judged by ear. Two buttons can remove voices (KI-47, KI-48) |
| 13 | Lip sync | **Partial** | Follows loudness, not speech. Uses 2 of the 7 mouth shapes (test below) |
| 14 | AI Director | **Missing, and not needed for this goal** | AI Studio stages a script by fixed rules, with one background for the whole script (`app/src/shared/commands/production.ts:46`) |
| 15 | Templates | **Implemented, not verified** | Built and committed in DEV-231, not approved; its tests still have to run on your Mac |
| 16 | Sound and subtitles | **Partial** | Three kinds of track, mixing. No fade control, no lowering of music under speech, no subtitle track |
| 17 | Rendering and export | **Implemented and verified for short videos** | MP4, H.264 and AAC, the same picture as Preview. Nothing longer than about 10 s has been checked |

**Count:** verified 2, not verified 1, requires improvement 6, partial 7, missing 1.

**Four small tests, run outside the repository on the app's own code**

| Question | Result |
|---|---|
| Can a character have eyes, brows and seven mouths as separate sets? | **Yes.** The project is valid, and a blink during speech showed the right three pictures |
| Does "Move mouth with this sound" use all seven mouths? | **No.** It used only closed and one open shape |
| Can a layer be mirrored? | **No.** Asking for -100 % stored 1 %. But the file format accepts the value, and the drawing rules place the layer mirrored |
| Can a scene zoom while captions stay still? | **Yes, by zooming a group.** The picture matched the camera zoom exactly and the caption did not move. With the camera at 109 %, the caption moved 39 px down |

## 7. Comparison with the reference

| # | Feature seen | Technique needed | In the app | Status | Missing |
|---|---|---|---|---|---|
| 1 | Characters in one style, several views | Pictures from an outside tool, sorted into a character | Import, cutting, sets | Partial | Folder import, sorting, clearing many pictures (approved, not built) |
| 2 | Blink about 0.1 s | Eye swap: half, closed, half | Eye set by hand | Partial | Automatic blinking |
| 3 | Arm swings with overshoot, holds, returns | Rotation keys | Wave and Point; **Back out** easing by hand | Partial | Return of the arm, more gestures, either arm or both |
| 4 | Standing people look alive | Small slow movement | Float moves the whole body | Missing | Breathing |
| 5 | Walk with crossing legs | Leg keys matched to distance | Keys by hand | Missing | Walk, step length |
| 6 | Five or more mouths | Swaps timed to the voice | Seven shapes in the format | Partial | Use of more than two shapes |
| 7 | About 19 shots a minute, many places | A list of shots with their own background | Layers and clips by hand | Partial | Scene and shot tools |
| 8 | Front, back and close-up views | One figure for each view | Separate characters | Partial | Views kept together in one character |
| 9 | Facing left or right | Mirroring | None | Missing | Flip |
| 10 | Subtitles that stay still | Text outside the camera | Text layers | Partial | A "stay still" option, one shared style |
| 11 | Continuous sound under speech | Fades, music lowered under voices | Volume per clip and track | Partial | Fade handles, automatic lowering |
| 12 | Steam, fire, flash | Looping pictures, glow | Images, screen blending | Partial | A loop tool |
| 13 | Held bowls and baskets | Part hanging from a hand | Works with an extra part | Works | — |
| 14 | Slow push in, hard cuts | Zoom keys | Built | Works | — |
| 15 | Fades through white or black | Opacity keys | By hand | Works | — |

| # | Improvement | Technology | Size | Priority | Accepted when |
|---|---|---|---|---|---|
| 1 | R2 | Existing importer | M | **P0** (approved) | The criteria of DEV-240 to DEV-244 |
| 2, 3, 4, 5 | R1 | Existing keys and easing | M | **P0** | A 10 s shot has blinks, breathing and one gesture that returns, with no key made by hand. In a walk, the standing foot moves no more than 2 px at 1080p |
| 6 | R3 | Existing sound analysis; later a speech tool | S, then L | **P1** | At least four mouth shapes appear in one line, and the mouth is shut in silence |
| 7 | R4 | Existing scenes and clips | M, then L | **P1** | Add, rename, delete and resize a scene; each has its own background |
| 8 | R9 | Character library | M | P2 | Front and back views switch without looking for another character |
| 9 | R5 | Existing scale property | S | **P1** | A flipped character looks the same in the editor, Preview and MP4 |
| 10 | R6 | Drawing rules | S to M | **P1** | At 160 % zoom, captions keep their size and place |
| 11 | R8 | Existing mixer | M | P2 | Music falls under speech and returns; Preview and MP4 sound the same |
| 12 | R10 | Existing clip images | S | P2 | Four numbered pictures become a loop |
| 13 to 15 | None | — | — | — | — |

Sizes are relative (S, M, L), not time.

## 8. Missing features and limits

**The minimum to come close to this reference:** R1, R2, R3 (first step) and R4. Without them each shot can still be made, but by hand.

- **Two mouth shapes** look like opening and closing, not talking.
- **Gestures are three,** and Point never brings the arm down.
- **Front-to-back order cannot change.** An arm cannot move from behind the body to in front of it. Way round: a swapped picture of the hand.
- **There is one camera for everything.** Every layer moves the same way. The reference does the same, so this is not a gap here.
- **Text has no outline.** Use a dark strip behind the subtitle, as the reference does.
- **No finished video exists to judge.** Project 01 has not started, so nobody knows how AI pictures look after cutting. This is the biggest unknown.

## 9. Outside tools, agents and skills

### The two repositories you named (read on 2026-12-25, not installed)

| | [ai-motion-studio](https://github.com/gmidave/ai-motion-studio) | [ffmpeg-skill](https://github.com/kajisho5/ffmpeg-skill) |
|---|---|---|
| **What it is** | Instructions and an installer that help a coding assistant use 38 other tools: 3D, code-made video, AI video, sound | 41 video and sound editing scripts for a coding assistant |
| **Licence** | MIT for its own files; each tool has its own, some non-commercial | MIT |
| **Does it animate jointed characters?** | No such skill or template was found | No |
| **Verdict** | **Do not add.** It solves a different problem and brings large installs | **Not needed now.** Its checks overlap with the commands in [README.md](README.md) §4 |

### Animation and AI tools

Licences were read on the linked pages on 2026-12-25. For the three online services, only search results were read. Nothing was tried.

| Need | Finding | Recommendation |
|---|---|---|
| Character animation engine | [Spine](https://esotericsoftware.com/spine-runtimes-license) needs an editor licence. [Live2D](https://www.live2d.com/en/sdk/license/) is proprietary. [DragonBones](https://github.com/DragonBones/DragonBonesJS) is MIT | **Keep your own engine.** It already draws this style, and a second one would split the project format |
| Mouth shapes from speech | [Rhubarb](https://github.com/DanielSWolf/rhubarb-lip-sync) is MIT and recognises English. It has a simpler mode for other languages; Khmer is untested. Its Mac build is for Intel processors | Test later, in R3's second step |
| Background removal | [BiRefNet](https://huggingface.co/ZhengPeng7/BiRefNet) is MIT. [RMBG-2.0](https://huggingface.co/briaai/RMBG-2.0) is non-commercial | Not needed if pictures have a plain background |
| Characters on your own computer | [FLUX.2 klein 4B](https://huggingface.co/black-forest-labs/FLUX.2-klein-4B) is Apache-2.0 and takes several reference pictures. [FLUX.1 Kontext dev](https://huggingface.co/black-forest-labs/FLUX.1-Kontext-dev) is non-commercial | The best local candidate to try. Whether it runs well on your Mac is not known |
| Characters online | [Gemini](https://ai.google.dev/gemini-api/docs/image-generation), [OpenAI](https://developers.openai.com/api/docs/guides/image-generation) and [Midjourney](https://docs.midjourney.com/hc/en-us/articles/36285124473997-Omni-Reference) accept reference pictures | Your choice, outside the app. Cost and publishing rights: check before use |

**The app itself needs none of these.** It takes the finished pictures from any tool.

### Agents and skills

**No new agent or skill is needed.** The main session writes; the six project agents only advise.

| Work | Agent | Skill |
|---|---|---|
| Plan a task, check it, close it | `product-manager`, `qa-engineer` | `task-plan`, `task-complete` |
| Changes to drawing rules or format (R5, R6) | `system-architect` | `team-review` |
| New controls on a screen | `ui-ux-reviewer` | `team-review` |
| A speech tool or an image model | `technical-researcher` | `tech-research` |
| Reading many files from disk (R2) | `security-reviewer` | `team-review` |
| Documents | — | `doc-update`, `docs-consistency` |

## 10. The production workflow

| # | Step | Today | Where |
|---|---|---|---|
| 1 | Story and script | Manual | Outside; paste it into AI Studio or Voice Library |
| 2 | Storyboard | **Not supported** | On paper, or the shot list in the pack |
| 3 | Character pictures | Outside tool | Prompts in the pack |
| 4 | Expressions, poses, parts | Outside tool, then manual cutting | Character Studio, Cut out |
| 5 | Backgrounds and props | Outside tool | — |
| 6 | Import | Manual; folders with DEV-240 | Library |
| 7 | Remove backgrounds | Partly automatic: plain colours, one at a time | Cut out |
| 8 | Prepare and rig | Manual | Parts, Rigging, Expressions |
| 9 | Reusable actions | **Not supported,** except three gestures | — |
| 10 | Build scenes and layers | Automatic with one background; else manual | AI Studio, editor |
| 11 | Animate | Manual, with presets and gestures | Editor |
| 12 | Voices | Automatic in the development build, or your recording | Voice Library |
| 13 | Mouths and expressions | Mouth automatic with two shapes; expressions manual | Editor |
| 14 | Camera | Manual; simple cuts automatic in AI Studio | Editor |
| 15 | Music and effects | Manual | Audio tracks |
| 16 | Subtitles | Automatic as text layers in AI Studio; no subtitle file | AI Studio, Text |
| 17 | Preview and refine | Manual | Preview |
| 18 | Export MP4 | Automatic | Export |
| 19 | Check the video | Manual, with ready commands | [README.md](README.md) §4 |

## 11. Proof of concept

**The Last Lantern:** an original 45-second scene with two people, two places, 14 shots and eight English lines. The complete plan is in [storybook-pack.md](storybook-pack.md) §4 to §8.

- It uses jointed characters, layers and keys, never finished AI video.
- It has no kitchen, king or food shelter, and copies no character from the reference.
- It can be tried with today's app. Much of the acting would be keyed by hand, and that shows how much R1 saves.
- **It comes after Project 01.** Your approval so far covers no project after Project 02.

## 12. Roadmap

**True for every item:** no new dependency, paid service or model unless it says so. Existing projects still open. Each action is one undo step and writes ordinary keys, so you can edit the result. Each new control needs a short screen proposal first. Editor, Preview and MP4 must match.

### First: finish what is already approved

| | Work | Why it matters here | State |
|---|---|---|---|
| **R12** | DEV-254: the Voiceover screen stops removing recordings | You will use that screen for every video | Approved. Another session was changing its files on 2026-12-25; not finished |
| **R2** | DEV-240 to DEV-244: folders, sorting, clearing many pictures, character library | One character here needs about 20 pictures: 3 views and 18 small variations ([storybook-pack.md](storybook-pack.md) §1) | Approved; waits for Project 01, DEV-223 and DEV-230 |

### R1. Acting moves (recommended next)

| | |
|---|---|
| **Objective** | Characters look alive without hand keys: blink, breathe, gesture and return, walk |
| **Limit today** | Three gestures. Point leaves the arm up. No blink, breathing or walk |
| **Solution** | Widen the provisional DEV-262. Add four moves beside today's gestures: **Blink** at uneven times, also on head moves; **Breathe** with a different start for each person; **Gesture** with a small overshoot, a hold and a return; **Walk** with a step length that matches the distance |
| **Technology** | Existing keys and easing. The walk uses a small formula for two leg joints |
| **Agent, skill** | `ui-ux-reviewer` and `qa-engineer`; `task-plan` |
| **Files** | `app/src/shared/commands/gestures.ts`, `app/src/renderer/features/editor/GestureSection.tsx`, `gestureActions.ts` |
| **Depends on** | A character with separate eyes, arms and legs. DEV-262 is provisional and needs your approval |
| **Size** | M. Blink and Breathe are small; Walk is the largest part |
| **Performance** | More keys in each project. Long scenes need a measurement |
| **Security, licence** | None: no input, file or outside code |
| **Tests** | Exact key times; foot position; undo; the same frame in Preview and MP4 |
| **Accepted when** | The row in §7, and you judge the movement natural on a real character |

### R3. Better talking mouths

| | |
|---|---|
| **Objective** | Mouths that look like speech |
| **Limit today** | One open shape (`production.ts:102`), opened by loudness |
| **Solution** | **Step 1:** choose between small, wide and round shapes by loudness, without repeating one. It is **not lip sync**, but it works in Khmer too. **Step 2:** real speech sounds for English (P15-06) |
| **Technology** | Step 1: existing sound analysis. Step 2: Rhubarb is a candidate and must be tested |
| **Agent, skill** | `technical-researcher`, `qa-engineer`; `tech-research` |
| **Files** | `app/src/shared/audio/mouth.ts`, `app/src/shared/commands/production.ts`, `app/src/renderer/features/editor/MouthSection.tsx` |
| **Depends on** | The three DEV-223 runs on your Mac. Step 2 needs your approval for a new tool |
| **Size** | S, then L |
| **Performance** | Step 1: small. Step 2: not measured |
| **Security, licence** | Step 2 runs an outside program on your sound files, so it needs a security review |
| **Tests** | Shapes used per line; shut in silence; real Khmer and English speech |
| **Accepted when** | The row in §7, and you prefer it to today's mouth in a side-by-side video |

### R4. Scenes and shots

| | |
|---|---|
| **Objective** | Build many short shots quickly, each with its own background |
| **Limit today** | No scene tools (KI-45). AI Studio places one background |
| **Solution** | **Step 1:** add, rename, delete and resize scenes (provisional DEV-261). **Step 2:** a shot list with background, framing, people and line (P16-02) |
| **Technology** | Existing scenes, layers and clips |
| **Agent, skill** | `product-manager`, `system-architect`, `ui-ux-reviewer`; `team-review` |
| **Files** | `app/src/renderer/features/editor/Timeline.tsx`, a new command in `app/src/shared/commands/`; later `production.ts` and AI Studio |
| **Depends on** | Your approval. The shots plan is parked |
| **Size** | M, then L |
| **Performance** | Many layers in one project; measure with 20 or more shots |
| **Security, licence** | None |
| **Tests** | What happens to layers and sound when a scene gets shorter or is deleted; undo |
| **Accepted when** | The row in §7; then the proof of concept's 14 shots are built from a list |

### Smaller items

| | Objective and limit | Solution and files | Agent | Size | Main risk and test |
|---|---|---|---|---|---|
| **R5** Flip | Characters face both ways. The smallest scale is 1 % (`evaluate.ts:82`) | A Flip button for a layer. `evaluate.ts`, `Inspector.tsx` | `system-architect` | S | Handles, cutting and gestures on a flipped character; compare Preview and MP4 |
| **R6** Still captions | Captions grow under the camera | "Keep still when the camera moves" on text. `evaluate.ts`, `TextInspector.tsx`. It may need one new optional field in the format | `system-architect` | S to M | Older versions of the app opening the file |
| **R7** Adjust a set | A picture in a set cannot be shifted or relabelled, though the format allows it | Name, label and position controls. `ExpressionsTab.tsx` | `ui-ux-reviewer` | S | Planned in 16A step 2; bring it forward if cut mouths do not line up |
| **R8** Sound | No fades, no lowering of music | Fade handles (DEV-264), then lowering (P15-05). `AudioInspector.tsx`, `app/src/shared/audio/mix.ts` | `qa-engineer` | M | Preview and MP4 must sound the same |
| **R9** Views | Front and back are separate characters | Keep them together in the character library | `system-architect` | M | Probably a format change; decide it with the other format changes |
| **R10** Loops | No steam or fire tool | Make a loop from numbered pictures (P16-07) | `qa-engineer` | S | Many clips; measure export time |
| **R11** Timeline | Six visible rows | Folding and height (DEV-263) | `ui-ux-reviewer` | S | Editing hidden rows by mistake |

**Not recommended now:** a new animation engine, bending of parts, a joint-dragging tool, depth movement, an AI Director, AI-made video.

**Update, 2026-12-25:** the owner's goal is now a finished video from a prompt, without animation by hand. For that goal a planner is needed after all, so this list and row 14 of §6 are replaced by [prompt-to-animation-assessment.md](prompt-to-animation-assessment.md) §3 and §14. The rest of this page stands.

## 13. Difficulty and effort

| Part | Difficulty | Why |
|---|---|---|
| Drawing style | Low in the app | It depends on the pictures, not on code |
| Same character in every picture | **High** | It depends on your outside tool; expect many tries |
| Cutting and joints | Medium | Manual work, once for each view |
| Acting | High by hand, low with R1 | 22 s of speech needs roughly 70 to 180 mouth keys at the reference's pace |
| Camera and cuts | Low | Built |
| 14 shots, 45 s | Medium | The proof of concept |
| 290 shots, 15 min | **Very high today** | Needs R1 to R4, and export of long videos is unproven |

**Order:** R12 → R2 → **R1** → R3 step 1 and R4 step 1 → R5, R6, R7 → R8, R10, R11 → R4 step 2 → R3 step 2 and R9.

## 14. Final feasibility

**The style is feasible with the present app and engine. The volume is not, yet.**

- **Feasible now, by hand:** one short scene in this style.
- **Feasible after R1 to R4:** short stories of one to three minutes, made regularly.
- **Not proven:** a 15-minute video.
- **What code cannot give:** good drawings, good timing and good voices. They decide most of the quality.

### Not verified

- Anything in the running app today, and any picture from an AI tool.
- The reference's voices, music and effects by ear.
- How the reference was really made.
- A flipped layer, or a zooming group with captions, on the screen and in an MP4. They were tested only in the drawing rules.
- Speed and memory with many layers.

---

## Change history

| Date | Change |
|---|---|
| 2026-12-25 | First version: video analysis, capability assessment, gaps and roadmap, for owner review |
| 2026-12-25 | §12: note that the goal now includes prompts; points to prompt-to-animation-assessment |
| 2026-12-25 | Note: the owner chose whole-body poses as the main style |
