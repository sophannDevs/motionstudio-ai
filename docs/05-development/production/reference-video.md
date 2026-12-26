# Paper puppet reference video: analysis, what the app can do, and what to build next

Written for the project owner, who decides what is built. Investigation only: no application code, test, setting or design file was changed, and nothing was installed or downloaded.

- **Status:** the owner chose this style on 2026-12-25 ("Yes, pose style"). Of the improvements in §12, only V4 is approved, as DEV-280 to DEV-283; it starts after Project 02 · **Date:** 2026-12-25
- **Reference:** [The ENTIRE Story of Marvel Rivals Explained! (Animated)](https://www.youtube.com/watch?v=KfksrWOHrHs), 19:33, accessed 2026-12-24 and 2026-12-25. You asked for special attention to the part from 1:53.
- **Goes with:** [paper-puppet-pack.md](paper-puppet-pack.md): character guide, prompts and the 45-second proof of concept.
- **Earlier work on the same video:** [P16_M0_PLAN.md](../tasks/P16_M0_PLAN.md) §2 to §9 (parked). The other reference, with jointed characters, is in [reference-video-2.md](reference-video-2.md).
- **App version:** `5afaca3`, with another session's uncommitted work in the tree. Code lines are cited at `5afaca3`.
- **Labels:** V1 to V6 are used only on this page. They are not registered IDs.
- **Newer than §6 to §10, §12 and §13:** those parts describe the app before prompt animations were built (DEV-281, DEV-284, DEV-286). [§15](#15-check-against-todays-app-2026-12-26) has the state of 2026-12-26 and the proposed order.

## The style decision

**Whole-body poses are the main style** (owner, 2026-12-25). What follows from it:

| Subject | Effect |
|---|---|
| Characters | Whole drawings in a Poses set, all of one square size. No joints, unless a gesture needs an arm |
| Project 01 | Unchanged. It already uses this method, and becomes the first test of the style |
| [Build from a plan](../tasks/BUILD_FROM_PLAN_PLAN.md) | Widened the same day with `pose` and `show`, and approved by the owner. It starts after Project 02 |
| DEV-262, approved (blink, breathe, lower the arm, walk with pictures) | Unchanged. Breathing matters most for this style |
| DEV-267, not approved (walk with legs) | Not needed for this style. Recommendation: decline it when you decide, after Project 01 |
| [Reference 2](reference-video-2.md), with joints, and [The Last Lantern](storybook-pack.md) | Kept for later. Its R2, R5 and R8 are useful here too |

## The answers

| Your question | Answer |
|---|---|
| Can my app make videos like the reference now? | **Yes for a short scene, by hand. Not yet for a long video.** 8 of 10 techniques I tried with the app's own functions work. A 45-second plan passes the project check, but needs 43 clips and 71 keys made by hand |
| Can I make similar original characters with outside AI tools? | **Probably yes.** This style asks for 5 to 10 whole drawings of each person, all made from one main drawing. No tool was tried |
| Can the app animate them naturally? | **Yes, in the way the reference does it:** slides, pose changes, pops and cuts. The reference has no walking legs, bending arms or moving mouths in the passages I studied |
| What works already? | Pose changes on an exact frame, slides, fades, close-ups by cuts, layers, stickers, sound tracks, MP4 export |
| What needs improvement? | Poses of different sizes, ready-made moves, bringing in many pictures, labels, sound fades |
| What is missing? | A tool for many short shots, picture loops, mirroring, outlined text, typed words, a blurred copy |
| What is the fastest practical way? | Whole-body pose pictures, no joints. Start with a **10-second test of nine pictures** ([pack](paper-puppet-pack.md) §8). It needs no new code |
| What should be built next? | First finish what is approved: Project 01 and the picture tools (DEV-240 to DEV-242). Then **V1 feet on the floor** (small) and **V2 puppet moves** (medium). Then shots from a plan (V4) |

**Two findings that change your plans**

1. **This style is easier for your app than the other reference.** It needs no joints, no walk and no lip sync. Project 01, with its nine whole pictures of Dara, already uses this method.
2. **The proposal [Build from a plan](../tasks/BUILD_FROM_PLAN_PLAN.md) had no action for the main technique here.** It could slide, wave and change a face, but not change to a named pose, show an effect loop, or put a name label on screen. **Repaired on 2026-12-25:** it now has `pose` and `show`, tried with the proof of concept of this study.

## How it was studied

| | |
|---|---|
| **Looked at** | Frames of the whole video every 4 to 5 seconds; every second from 1:53 to 3:19; and six moments at 0.05 to 0.16 s steps |
| **Measured by script** | Cuts from 1:53 to 3:09, camera movement in 19 shots, small idle movements, sound level |
| **Camera check** | The tool was tested on known zooms of 1, 2 and 3 %. It read 0.98, 2.04 and 3.02 % |
| **Sound** | **Nobody listened.** Voices, music and effects cannot be judged from the level alone |
| **Not known** | The software and the way of working. The [video description](https://www.youtube.com/watch?v=KfksrWOHrHs) says that all black outlines are drawn by hand and that AI only helped to colour some backgrounds |

"Observed" below means seen in frames or measured. "Inferred" means a likely method, not proven. No frame, sound or dialogue from the video is stored in this repository.

## 1. Video analysis

### Observed

| Subject | What the frames show |
|---|---|
| **Style** | Thick dark outlines and a thin white edge, like paper stickers. Characters have flat colour with soft shadow. Backgrounds are painted, without a white edge |
| **Proportions** | Small bodies, about two to two and a half heads tall, with very large round heads (by eye). Costumes are very detailed |
| **Versions of one person** | A small full body, a larger and finer close-up, and often a back view |
| **Faces** | Simple eyes. Most have no nose or mouth. Feeling comes from eyebrows, the pose, stickers such as a question mark, and words |
| **Blinks, mouths** | None seen in the passages studied frame by frame |
| **Arms, hands, head** | They do not bend or turn. A raised hand is another whole drawing, shown from one frame to the next (2:43.3) |
| **Walking, running** | No leg movement. A standing or running drawing slides at constant speed and stops at once (1:57.8 to 1:59.0; 2:05.5 to 2:06.8, down some stairs) |
| **Fighting** | Dash drawing with streaks, then hit, falling and lying drawings, 0.15 to 1.2 s each (2:39, 2:45 to 2:46.6) |
| **Standing still** | A small breath in steps, repeating about every 0.95 s. The head moves about 2.5 pixels at 1080p; two people are slightly out of step (2:14 to 2:17) |
| **Layers** | Painted place, characters, and sometimes a strip in front: floor edge, embers, a crowd |
| **Close-ups** | A strongly blurred background behind a sharp person |
| **Camera** | 13 of 19 shots from 1:53 were locked; the other 6 could not be measured. No clear camera move was found. "Zooms" are cuts to a closer picture |
| **Rhythm** | From 1:53.75 to 3:07.6: **20 shots in 74 s,** 16 a minute. Half last 3.1 s or less; the longest is 11.4 s |
| **Light and effects** | Glow around orbs, light beams, flames, embers, smoke puffs, speed lines, a white flash. Flames loop |
| **Transitions** | Nearly all hard cuts. One cross-fade of about 1 s that turns a blue city red (2:19). Elsewhere a slide with a short black gap |
| **Words on screen** | White letters with a dark outline and one or two words in red. Characters' lines are typed above them, with a white line pointing to the speaker. The narration is not captioned, except for a few key phrases |
| **Sound level** | Almost never quiet from 1:53 to 3:08: the longest low moment lasts 0.6 s |

### Inferred, not proven

- Each person is a set of finished drawings, changed by swapping the picture. No sign of a skeleton was found.
- Places are painted once and used again: the city, hall and street of 2:17 to 2:32 return at 2:48 to 2:55.
- Flames and puffs are a few drawings shown in turn.
- Music or background sound runs under almost everything.

### How the two references differ

| | This one | [Reference 2](reference-video-2.md) |
|---|---|---|
| Movement | Whole drawings slide and change | Arms, heads and mouths move on joints |
| Camera | Locked, with cuts | Slow push in, with cuts |
| Artwork for each person | 5 to 10 whole drawings | About 20 small pictures and careful cutting |
| Missing in your app | Shots, moves, loops, labels | Shots, walking, blinking, better mouths |

## 2. Scene by scene

### The techniques and where they stand

I wrote each technique with the app's own functions, passed the result through its project check and read the frames its drawing rules give. **Nothing was drawn on a screen.**

| Name | How it is made | In the app today |
|---|---|---|
| **Slide** | Two position keys, Linear | Works |
| **Pose** | Poses set, changed by a key | Works on the exact frame. Pictures must have the same size |
| **Cut** | A new shot, or the closer picture of a person | Works, by hand |
| **Breath** | Height keys, feet fixed | Works, by hand |
| **Loop** | A few drawings in turn | The engine can do it on one layer. **No screen offers it** |
| **Pop** | Size 130 → 94 → 100 % | Works by hand. The preset Pop in is softer |
| **Label** | A picture of the words, faded in | Works as a picture. The app's own text has no outline |
| **Typed** | One text layer for each step | Works, but one short line needed 4 layers |
| **Fade** | Opacity keys | Works |
| **Blur** | A blurred copy of the place | Made outside the app |
| **Versions** | Close-up or back drawing | A separate character for each |
| **Glow** | A light picture with Screen blending | The engine can do it. **No screen offers it** (corrected 2026-12-25; it said "Works") |

### 2.1 Your section, 1:53 to 3:08

| Time | Observed | Likely made with (inferred) and how to reproduce |
|---|---|---|
| 1:53.0 | Two armoured rivals close up, split by a bright diagonal line, an orb between them | Versions, Glow. One picture in the app |
| 1:53.8 | Chapter card: small line, large title, one red word, on black | Label |
| 1:55.1 | A small caped figure floats among drifting ruins; a yellow spark sticker by the head | Float, Pop |
| 1:57.8 | A wide red hall. A figure in a green cloak slides in for 1.2 s and stops; a purple-skinned lord stands on the stairs; a name label | Slide, Label, Loop (flames), strip in front with embers |
| 2:02.4 | The lord, half body, on a blurred hall; a two-word label, one word red | Versions, Blur, Label |
| 2:04.1 | Wide. An orb leaves the hand, stops and glows; the lord slides down the stairs; words are typed above the speaker | Slide twice, Glow, Typed |
| 2:08.9 | Over the lord's shoulder, facing the green figure | Versions (back), Blur, Typed |
| 2:11.2 | The reverse: green cloak from behind, the lord facing us | The same |
| 2:14.1 | Wide. Words; both only breathe | Breath, Typed |
| 2:17.3 | A city at night. A one-second fade to a red version; the moon turns red and a dark castle appears; bats | Fade between two versions of one painting; Slide or Loop for the bats |
| 2:21.3 | A street, one shot of 11.4 s: monsters fly, a crowd in running drawings slides off, a flying machine brings heroes, and a team lines up | Many Slides, one after another; Loop for the bats |
| 2:32.7 | A thinking man in a laboratory, hand on chin; a light portal turns; a name label | Versions, Loop, Label |
| 2:37.4 | A fight in a courtyard: a hero becomes a long dash drawing with streaks in about 0.2 s; monsters change to hit and fallen drawings | Pose, Slide, Loop |
| 2:40.9 | Back in the hall, 7.6 s: heroes slide in; a question mark; a hero raises a hand; a portal opens above; ice claws fall one after another; the lord changes drawing at each hit and lies down; his name is crossed out | Slide, Pop, Pose, Loop (puffs), Label. The portal starts blurred and becomes sharp: Fade between Blur and sharp |
| 2:48.5 | The city again, from red back to blue | Fade, reused paintings |
| 2:50.1 | The lord lies on the floor with crosses for eyes; four heroes stand | Pose, Cut |
| 2:52.6 | The street again; one line of narration with two red words | Label |
| 2:54.9 | A crypt with a statue and candles; the green figure and a floating red gem | Float, Loop |
| 2:57.2 | The lord from the front, the orb between his hands turns from orange to red; speed lines; flames | Fade between two orbs, Loop |
| 3:00.0 | Very close: hands and gem, blurred robe behind; a label with one red word | Versions, Blur, Label |
| 3:04.2 | The green figure, half body, holds the gem; flames | Versions, Loop |
| 3:07.6 | Chapter card | Label |

### 2.2 The rest of the video

Read from frames about 5 seconds apart, so short actions may be missing. Rows with exact times come from the earlier study.

| Time | Observed | Techniques |
|---|---|---|
| 0:00–1:53 | A dark house, close-ups with a second figure behind, a balcony, a picture inside a speech bubble (0:28), places with captions, a split screen (1:00), a hand with an orb (1:24) | Cut, Versions, Blur, Label |
| 0:23.9–0:25.4 | A slide at 18 % of the width a second; a pose change; a bubble that pops to 130 % | Slide, Pose, Pop |
| 3:09–5:38 | A garden city with changing dates, a glowing cave, people in a row, robots, a spaceship, a torn-paper wipe (4:50), a battle with puffs and a dome, an explosion | Label, Slide, Loop. The torn paper is a white picture that slides |
| 5:09–5:10 | An orb crosses in 0.3 s; a puff becomes a ring in 0.4 s | Slide, Loop |
| 5:40–9:05 | An East Asian gate and city, a dragon, a long talk between two people (6:10 to 7:25), fighters in colour columns, a duel by moonlight, arrows that show an exchange | Cut, Typed, Pose, Label |
| 6:31 | The picture slides away in 0.27 s, a short black gap, the next slides in | Position keys on a group |
| 9:05–11:10 | A wedding garden, a wall of screens, a shark (10:10), a letter that gets closer in steps (10:48 to 10:55) | Cut with Hold keys, Pose |
| 11:10–12:55 | A press room with a dark crowd in front (11:30), crossed-out names, a map with two globes, office talks, a laser | Strip in front, Label |
| 12:55–14:50 | Close-ups in armour, a sphere with a label, a temple, a sword, a white flash (14:10), a fallen figure, a scroll | Versions, Fade to white, Pose |
| 14:50–19:10 | A storm between two platforms, a split screen with a red line (15:40), a plan board, a corridor where the place slides behind a still person (16:43), a large battle, a ride on a bear (19:10) | Slide on the place, Loop, Pose |
| 19:15–19:33 | End cards. The creator's own timeline shows many layers | — |

**Across the whole video,** measured earlier: 294 cuts, about 15 a minute; 27 of 40 sampled shots had a still camera.

## 3. Character creation guide

The full guide is in [paper-puppet-pack.md](paper-puppet-pack.md) §1. In short:

1. Make **one main drawing** and repeat it until you like it.
2. Make every other pose **from that drawing**, never from another pose.
3. Use **the same square size for all poses, with the feet on the same line.** This matters most in today's app.
4. Make one larger close-up, and one back view for talking scenes.
5. Use a plain bright background, not grey or white, because the figure has a white edge.

For two people and a 45-second story this is 14 character pictures.

## 4. Asset prompts

[paper-puppet-pack.md](paper-puppet-pack.md) §3 has one prompt to copy for each kind of picture you listed: reference sheet, four views, expressions, mouths, eyes and eyebrows, hands, full-body poses, clothes and things, separate body parts, transparent pictures, backgrounds, effects and stickers.

**Not needed for this style:** mouths, separate hands and body parts. **None of the prompts was tried.**

## 5. Techniques to use

**Recommended mix: picture swaps + keyframes + a few moves written by rule + short picture loops + cuts.**

| Technique | For this reference | Why |
|---|---|---|
| Sprite animation (whole poses) | **Use. The core** | It is what the frames show |
| Keyframes | **Use** | Slides, pops, fades |
| Procedural movement | **Use to write keys** | Breath, pop, dash and hit follow fixed values that you can still edit |
| Frame-by-frame | **Only for effects** | Three or four drawings for flames, puffs and rain |
| Expression swapping | **Use on close-ups** | Another whole close-up drawing |
| Cut-out parts | Optional | Only if you want a waving arm |
| 2D skeleton, inverse kinematics | **Not needed** | Nothing bends |
| Mesh deformation, morphing | **Not needed** | Drawings change at once, with nothing in between |
| Lip sync, AI face animation | **Not needed** | Most faces have no mouth |

## 6. What the app can do today

**How this was checked.** I read the code, ran tests and wrote the techniques with the app's own functions. **The app window was not opened,** because this company PC must not run it. So "verified" means proven by automated tests, not that I watched it work.

| Tests on this PC, 2026-12-25 | Result |
|---|---|
| Shared rules, 26 files: drawing, characters, poses, moves, sound, voices, scripts, templates, project | 601 passed, 1 skipped, 1 ran out of time under load and passed when run alone |
| Screens, 15 files: AI Studio, characters, poses, mouth, camera, timeline, preview, sound, text, templates, editor | 248 passed |
| Desktop tests, real MP4, voices | **Not run.** They open the app |

**Techniques tried:** 8 of 10 work, and the whole test project is valid. **The two that fail:**

| Test | Result |
|---|---|
| A pose with another picture size | Its lower edge hung **300 pixels above the floor.** The file format already has a shift for each picture (`app/src/shared/schema/project.ts:104`) and so does a command (`app/src/shared/commands/characters.ts:408`). With the right shift the error was **0 pixels.** No screen writes it |
| Facing the other way | Asked for −60 %, stored 1 %. The smallest size is 1 % (`app/src/shared/evaluator/evaluate.ts:82`) |

| # | Module | Class | What exists, and what limits it | For this style |
|---|---|---|---|---|
| 1 | Character Studio | **Requires improvement** | Create, cut out, pose sets. Sorting pictures into a character is being built (DEV-241) | Needed |
| 2 | Background removal | **Partial** | One plain colour. Many pictures at once is being built (DEV-242) | Needed |
| 3 | Character rigging | **Requires improvement** | 64 parts, joints. No mirroring | Hardly needed |
| 4 | Animation engine | **Implemented and verified** | Keys, easing, groups; one set of rules for editor, Preview and MP4 | Needed; ready |
| 5 | Facial expressions | **Partial** | 8 expressions; separate sets for eyes work | Little |
| 6 | Pose library | **Partial** | Whole-body sets of up to 64 pictures work (`app/src/renderer/features/characters/ExpressionsTab.tsx:20`). Different sizes jump | **The core** |
| 7 | Motion and actions | **Partial** | 12 presets; Wave, Point, Talk. No dash, hit, exit or stepped breath | **The core** |
| 8 | Timeline | **Requires improvement** | Works. Few rows visible, no folding | Needed |
| 9 | Scene editor | **Partial** | The canvas works. No screen adds, deletes or resizes a scene (KI-45) | **The core** |
| 10 | Camera | **Requires improvement** | Zoom and move by keys. Text moves with it | Little |
| 11 | Backgrounds and assets | **Requires improvement** | Pictures and sounds. Folder import is built, not approved (DEV-240) | Needed |
| 12 | Voice Studio | **Requires improvement** | English and Khmer voices in the development build; English not judged | Needed |
| 13 | Lip sync | **Partial** | Open and shut by loudness, not by speech (`app/src/shared/audio/mouth.ts:1`) | Not needed |
| 14 | AI Director | **Missing** | AI Studio stages a script by fixed rules with one background. A plan-based builder is proposed | Helps with volume |
| 15 | Templates | **Implemented, not verified** | DEV-231; its tests still have to run on your Mac | Optional |
| 16 | Sound and subtitles | **Partial** | Tracks and mixing. No fade control, no lowering of music, no subtitle track | Needed |
| 17 | Rendering and export | **Implemented and verified for short videos** | H.264 and AAC. Nothing longer than about 10 s has been checked | Needed |

**Count:** verified 2, not verified 1, requires improvement 6, partial 7, missing 1. These are the same classes as in [reference-video-2.md](reference-video-2.md) §6; only the last column is new.

## 7. Comparison with the reference

| # | Feature seen | Technique | In the app | Status | Missing |
|---|---|---|---|---|---|
| 1 | Pose changes in one frame | Whole-body swaps | Poses set, hold keys | Partial | Feet stay on the floor with any picture size |
| 2 | Slide in, dash, hit, exit | Position keys and a pose | Presets with other values | Partial | Ready-made moves with the reference's values |
| 3 | A small breath in steps | Height keys | Float moves the feet too | Partial | A breath with fixed feet |
| 4 | Stickers and bubbles that pop | Size keys | Pop in, softer | Partial | A stronger pop |
| 5 | Flames, puffs, rain | Picture loop | Engine only | Partial | A button |
| 6 | A new shot every 3 s, each with its own place | Shot list | By hand | Partial | A builder |
| 7 | Many drawings (your 45 s need 33) | Import, sort, clear | Folders built; clearing one by one | Partial | DEV-240 to DEV-242 |
| 8 | Outlined words, one in colour | Outlined text | Plain text | Missing | Labels |
| 9 | Words typed above the speaker | Text in steps | One layer a step | Partial | One action |
| 10 | People look both ways | Mirroring | None | Missing | Flip |
| 11 | Music under everything, a sound for each event | Mixing | Volume by hand | Partial | Fades, lowering, placement |
| 12 | Blurred place behind a close-up | Blur | None | Missing | A blurred copy |
| 13 | Small, close and back versions | Several drawings | Separate characters | Partial | Kept together |
| 14 | Fades and slides between shots | Opacity and group keys | By hand | Works | — |
| 15 | Locked camera, hard cuts | Clips, Hold keys | Built | Works | — |

| # | Improvement | Technology | Complexity | Priority | Accepted when |
|---|---|---|---|---|---|
| 1 | **V1** | The shift already in the format | S | **P0** | A pose picture of any size stands on the same line, at most 1 pixel off, in the editor, Preview and MP4 |
| 2, 3, 4 | **V2** (P16-01) | Existing keys | M | **P0** | Shots 4 and 8 of the proof of concept are made without a key by hand; feet do not move during a breath |
| 5 | **V3** (P16-07) | Clip pictures, already in the engine | S | **P1** | Three rain pictures become a loop in one action. In the proof of concept that saves 94 clips |
| 6 | **V4** (DEV-280 to DEV-283, widened) | Existing layers and clips | L | **P0** | The 13 shots of the proof of concept are built from a plan, without a key by hand |
| 7 | DEV-240 to DEV-242 | Existing importer | M | **P0** (approved) | Their own criteria |
| 8, 9 | **V5** (P16-05) | Words drawn once and saved as a picture | S, then M | **P1** | You type a label, choose one coloured word, and Preview and MP4 look the same |
| 10 | **V6** (R5) | Existing size property | S | **P1** | A flipped person looks the same in the editor, Preview and MP4 |
| 11 | R8, P16-04 | Existing mixer | M | P2 | Music falls under speech and returns; Preview and MP4 sound the same |
| 12 | P16-06 | A copy made once in the app | S to M | P2 | One action gives a blurred copy in the Library |
| 13 | R9 | Character library | M | P2 | Versions change without looking for another character |
| 14, 15 | None | — | — | — | — |

P0 is needed to come close to the reference, P1 makes it clearly better, P2 can wait. S, M and L are relative size, not time. R numbers are in [reference-video-2.md](reference-video-2.md) §12; P16 numbers in [P16_M0_PLAN.md](../tasks/P16_M0_PLAN.md) §8.2.

## 8. Missing features and limits

**The minimum to come close to this reference:** DEV-240 to DEV-242, V1, V2 and V4. Without them every shot can still be made, but by hand.

- **Volume is the real problem.** At 16 shots a minute, a 10-minute video has about 160 shots.
- **The pictures decide the quality.** The reference looks rich because every pose, costume and place is carefully drawn. Code cannot give that.
- **A picture's size cannot be repaired on a screen today.** The new sorting screen warns when pose sizes differ, but does not correct them.
- **AI Studio is not built for this style.** It uses one place for the whole script and needs an empty timeline (`app/src/shared/commands/production.ts:76`).
- **"Import lines" gives every line one voice** (`app/src/renderer/state/voiceCommands.ts:293`). Different voices come only through AI Studio, and a narrator needs a character of their own.
- **Text moves with the camera.** This style avoids the problem: the camera is locked, and closer views are other drawings.
- **Long exports are unproven.** All pictures of an export are loaded first. The proof of concept needs about 0.24 GB for all 35 pictures of its list (computed: width × height × 4 bytes).
- **No finished video exists to judge.** Project 01 has not started. This is still the biggest unknown.

## 9. Outside tools, agents and skills

### The two repositories you named (GitHub, 2026-12-25, not installed)

| | [ai-motion-studio](https://github.com/gmidave/ai-motion-studio) | [ffmpeg-skill](https://github.com/kajisho5/ffmpeg-skill) |
|---|---|---|
| **What it is** | An installer, six skills and templates for code-made motion graphics, AI video, 3D and captions | 41 video and sound scripts for a coding assistant, and a server for them |
| **Licence** | GitHub does not recognise one. Its text says MIT for its own files; each tool has its own | MIT |
| **Pose-swap characters?** | None found | No |
| **Verdict** | **Do not add.** It helps to write motion graphics as code, not to make editable scenes in your app | **Not needed now.** The commands in [README.md](README.md) §4 already check the MP4 |

### Other tools

The study of animation engines, image tools and speech tools is in [reference-video-2.md](reference-video-2.md) §9. **For this style you need only one outside tool: an image tool that accepts a reference picture.** An animation engine, a rigging tool and a lip-sync tool are not needed. The app needs no paid service.

### Agents and skills

**No new agent or skill is needed.** The main session builds; the project agents only advise.

| Work | Agent | Skill |
|---|---|---|
| Plan, check and close a task | `product-manager`, `qa-engineer` | `task-plan`, `task-complete` |
| V1, V4, V6: drawing rules and the builder | `system-architect` | `team-review` |
| V2, V3, V5: new controls | `ui-ux-reviewer` | `team-review` |
| V4: a plan is outside text; V5: the app writes a picture file | `security-reviewer` | `team-review` |
| Documents | — | `doc-update`, `docs-consistency` |

## 10. The production workflow

| # | Step | Today | Where |
|---|---|---|---|
| 1 | Story and script | Manual | Outside, then AI Studio |
| 2 | Storyboard and shot list | **Not supported.** V4 | On paper, or the pack |
| 3 | Characters | Outside tool | Prompts in the pack |
| 4 | Expressions, poses, parts | Outside tool. No parts for this style | Prompts in the pack |
| 5 | Backgrounds and things | Outside tool | Prompts in the pack |
| 6 | Import | Manual. Folders are built, not approved (DEV-240) | Library |
| 7 | Remove backgrounds | Partly automatic, one plain picture at a time; many with DEV-242 | Cut out |
| 8 | Prepare and rig | Manual: one pose set for each person. No joints | Character Studio, Expressions |
| 9 | Reusable actions | **Not supported,** except presets and three gestures. V2 | — |
| 10 | Scenes and layers | Manual | Editor |
| 11 | Animate | Manual: pose keys and position keys | Editor |
| 12 | Voices | Automatic in the development build, or your recording | AI Studio, Voice Library |
| 13 | Lip sync and expressions | No lip sync needed. Expressions manual | Editor |
| 14 | Camera | Manual, a few Hold keys | Editor |
| 15 | Music and effects | Manual | Sound tracks |
| 16 | Subtitles, words on screen | Words manual. **No subtitle file** | Text, or pictures |
| 17 | Preview and refine | Manual | Preview |
| 18 | Export MP4 | Automatic | Export |
| 19 | Check the video | Manual, with ready commands | [README.md](README.md) §4 |

## 11. Proof of concept

**The Letter to the Storm:** an original 45-second story. A tiny post rider brings a birthday card to a lonely storm. Two people, two places, 13 shots, 10 lines. Everything is in [paper-puppet-pack.md](paper-puppet-pack.md) §2 to §8: people, prompts, shots, positions, timeline, voices, sound and export.

- It uses layers, pose sets and keys that you can edit, never finished AI video.
- It copies no person, place, word or drawing from the reference.
- **It was built in memory with the app's own functions and passed the project check.** That test also found and corrected a fight in which a bolt flew through the wrong person.
- **Start with its 10-second part:** three shots, nine pictures, no new code.
- **It comes after Project 01.** Your approval covers no project after Project 02.

## 12. Roadmap

**True for every item:** no new dependency, model or paid service. Existing projects still open. Each action is one undo step and writes ordinary keys. Each new control needs a short screen proposal. The editor, Preview and MP4 must match.

### First: finish what is approved

Project 01 and the open checks on your Mac, then DEV-240 to DEV-242. Project 01 uses whole-body pictures, so **it is also the first real test of this style.** Your rule that improvements wait for Projects 01 and 02 still stands; V1 to V6 respect it unless you decide otherwise.

### V1 to V4

| | V1. Feet on the floor | V2. Puppet moves | V3. Picture loop | V4. Shots from a plan |
|---|---|---|---|---|
| **Objective** | Poses of any size stand on the same line | Enter, exit, dash, hit, breathe and pop with one click | Flames, puffs and rain from numbered pictures | A video with many shots, without keys by hand |
| **Limit today** | Another size hangs in the air or sinks | 12 presets with other values; three gestures | The engine can, no screen does | Shots are made one by one |
| **Solution** | Set the shift when pictures are added, from the size of the main pose: same middle, same lower edge. Add a button for sets that exist | Moves with the measured values: slide 18 % of the width a second without a fade; pop 130 → 94 → 100 % in 0.5 s; breath every 0.95 s; dash and hit with a pose of your choice | "Make a loop" for selected pictures: one layer, chosen speed and length | [Build from a plan](../tasks/BUILD_FROM_PLAN_PLAN.md), now with `pose` and `show`. Slides between shots are left out: the reference uses them rarely |
| **Technology** | A field already in the format | Existing keys, beside today's gestures | Clip pictures (`evaluate.ts:149`) | Existing commands |
| **Agent, skill** | `system-architect`, `qa-engineer`; `task-plan` | `ui-ux-reviewer`, `qa-engineer`; `task-plan` | `ui-ux-reviewer`; `task-plan` | `system-architect`, `security-reviewer`; `team-review` |
| **Files** (`app/src/`) | `shared/commands/characters.ts`, `sortPictures.ts`; `renderer/features/characters/EditPicture.tsx` | `shared/commands/gestures.ts`; `renderer/features/editor/GestureSection.tsx` | A new command in `shared/commands/`; the editor's Objects panel | Those in the plan |
| **Depends on** | DEV-241, which another session is changing now | Shares its place with DEV-262. Breathe should exist once, with a "stepped" choice | — | Project 02 and DEV-262; V1 should come first. Not V3: the builder writes its own loops |
| **Complexity** | S | M | S | L |
| **Performance** | None | A few keys for each move | Many clips; measure the timeline with 100 | Measure 40 shots |
| **Security, licence** | None | None | None | A plan is outside text: strict format and size limits |
| **Tests** | Taller, wider and smaller pictures; old projects unchanged | Exact values and frames; feet fixed; undo | Order, speed, end of the loop; undo | Each action; refusals; same plan, same result |
| **Accepted when** | The row in §7 | The row in §7, and you like the movement | The row in §7 | The row in §7 |

### V5 and V6

| | V5. Labels | V6. Flip |
|---|---|---|
| **Objective** | Names, chapter cards and spoken words as in the reference | People look both ways |
| **Limit today** | One colour, no outline (`project.ts:147-155`) | The smallest size is 1 % |
| **Solution** | **Step 1:** type words, choose one coloured word, and save the outlined label as a picture. **Step 2:** words that type themselves, with a pointer | A Flip button for a layer |
| **Technology** | The app's fonts and its existing way of saving a made picture | The size property below zero |
| **Agent, skill** | `ui-ux-reviewer`, `security-reviewer`; `team-review` | `system-architect`; `team-review` |
| **Files** (`app/src/`) | A new dialog in the editor; the made-picture channel (IPC-26) | `shared/evaluator/evaluate.ts`, `renderer/features/editor/Inspector.tsx` |
| **Depends on** | Your choice: a picture now, or real outlined text later with a format change | — |
| **Complexity** | S, then M | S |
| **Performance** | One picture for each label | None |
| **Security, licence** | The app writes a file; check the font's licence for a comic font | None |
| **Tests** | Khmer and English; long words; edges | Handles, gestures and parts on a flipped person; Preview against MP4 |
| **Accepted when** | The row in §7 | The row in §7 |

**Later:** sound fades and quieter music under speech (R8), sounds placed by event (P16-04), a blurred copy (P16-06), versions kept together (R9), subtitles.

**Not recommended for this style:** joints for every person, a walk with legs, better lip sync, a new animation engine, AI-made video.

**Order:** approved work and Project 01 → V1 → V2 → V3 → V4 → V5 → V6 → later items.

## 13. Difficulty and effort

| Part | Difficulty | Why |
|---|---|---|
| Movement style | Low | Slides, swaps and cuts are the simplest things the app does |
| Same person in every pose | **High** | It depends on your image tool; expect many tries |
| Preparing characters | Low | No cutting and no joints |
| 10 seconds, 3 shots | Low | Nine pictures |
| 45 seconds, 13 shots | Medium | 33 pictures, 28 layers, 43 clips, 71 keys by hand, plus voices and sound |
| 10 minutes, about 160 shots | **Very high today** | At the same rate, about 530 clips and 870 keys (computed from the row above). Needs V2 and V4, and long exports are unproven |

**Effort to build:** V1, V3 and V6 are small. V2 is medium. V5 is small, then medium. V4 is large. Your tests on the Mac come on top of each.

## 14. Final feasibility

**Feasible, and easier than the other reference. The style fits the app you already have.**

- **Feasible now, by hand:** a 10 to 45-second story in this style.
- **Feasible after DEV-240 to DEV-242, V1, V2 and V4:** regular videos of one to three minutes.
- **Not proven:** 10 to 20 minutes.
- **What code cannot give:** good drawings, a good story, good timing and good voices. In this reference they do most of the work.

**Copy the method, not the content.** The characters, places and music of the reference belong to others. Use your own cast.

### Not verified

- Anything in the running app, and any MP4 made for this study.
- Any picture from an AI tool, and whether a person stays the same over many poses.
- The reference by ear, and how it was really made.
- Six camera shots, and short actions between frames 5 seconds apart.
- Speed and memory with many shots.

## 15. Check against today's app, 2026-12-26

The owner sent the brief "Analyze and Recreate the Complete Video Production Style" again. [P16_M0_PLAN.md](../tasks/P16_M0_PLAN.md) and this page already answer it, so this section adds only what is new. **No code was changed.** App version: `eabef61`.

### New observations

Seen on 2026-12-26 in 60 frames over the whole video (19.5 s apart), and in two passages stepped at 0.1 and 0.2 s. The earlier description of the style still holds.

| Time | Observed |
|---|---|
| 9:14.8–9:15.0 | A very short cross-fade of about 0.2 s into an impact shot |
| 9:15.0–9:16.9 | The impact shot: one flying drawing of two people, a turning ring behind them, speed lines, a bright light, and a card that turns and leaves the picture. The card is the main movement |
| 17:40.0 | **The same impact shot is used again,** eight minutes later |
| 17:43.0–17:43.6 | **A puff hides a disappearance.** A flat purple shape covers a person, opens with holes and breaks into pieces. When it is gone, the person is gone |
| 17:43.8–17:44.4 | The next shot starts with the people already there, and the same puff around them. The two puffs join two places without a transition |
| 17:43.8–17:44.8 | A question mark over a head, there for about a second, then faded out |

**Sound:** measured by script from 17:00 to 17:51. The longest moment more than 20 dB below the middle level lasted 0.3 s, so the sound is almost continuous here too. **Nobody listened:** the kind of music, the effects and the acting of the voices are still unknown.

### What the app can do now

Read from the code. Not tried in the running app on this date.

| Technique | Before | Now |
|---|---|---|
| Many shots without keys by hand (V4) | Missing | **Built,** not approved: a prompt becomes a plan, and the plan becomes layers and keys (DEV-281, DEV-284, DEV-286) |
| Picture loops, pops, names, breathing, flash, shake | By hand or missing | **Built** through the prompt. A loop still has no button in the editor (V3) |
| Glow | No screen | **Built:** "Shine" in the editor (`app/src/renderer/features/editor/Inspector.tsx:200`) |
| Music and a sound for an event | By hand | **Built** through the prompt. Music does not get quieter under speech |
| Voices at one level | By hand | **Built** for prompt animations and "Sync to scenes" |

### Where a prompt animation still differs from the reference

| # | Subject | Reference | App today | Evidence |
|---|---|---|---|---|
| 1 | **Silence at each cut** | Almost none | About 1.05 s between two spoken lines in different shots: 0.25 s after the line, 0.5 s at the end, 0.3 s at the start | `app/src/shared/plan/schedule.ts` (`afterLine`, `tail`, `lead`) |
| 2 | **A sentence over several pictures** | Usual | Not possible: a line belongs to one shot, and the shot ends after it | `app/src/shared/plan/format.ts` (`say`), `schedule.ts` |
| 3 | Camera | Mostly locked | A gentle zoom in every shot, unless the prompt says still | `app/src/shared/plan/resolve.ts:204` |
| 4 | Breathing | About 0.95 s, in steps, 2.5 to 4 px at 1080p, people out of step | 1.6 s, smooth, about 8.6 px for a full person (computed: 1.2 % of 0.66 × 1080), everybody together | `app/src/shared/commands/buildPlan.ts` (`breathe`) |
| 5 | Pose change | At once | At once, with a small squash | `buildPlan.ts` (`squash`) |
| 6 | Pop | To 130 %, 94 %, 100 % in 0.5 s, while fading in | 20 %, 115 %, 100 % in 0.3 s | `buildPlan.ts` (case `pop`) |
| 7 | Words | Dialogue above the speaker; narration mostly without captions; outline, one coloured word, crossed-out names | All lines at the bottom on a soft shade, or none; names in one colour, no outline | `buildPlan.ts` |
| 8 | Poses of different sizes | Feet stay on the floor | Only a warning (V1) | `buildPlan.ts` (`posed`) |
| 9 | Looking both ways | Usual | Only a warning; no mirroring (V6) | `buildPlan.ts:615` |
| 10 | Disappearing in a puff | 17:43 | "Vanish" makes a person leave at the side | `app/src/shared/plan/words.ts:71` |
| 11 | Length | 19:33, about 15 cuts a minute | 40 shots, which is under 3 minutes at that pace; 60 lines, 4 speakers | `format.ts` (`PLAN_LIMITS`) |

Rows 3, 5 and 7 are **not mistakes.** The owner asked for these rules on 2026-12-25, to come closer to another edit ([DEV-281.md](../tasks/DEV-281.md)). So the reference style must be a choice beside them, not a replacement.

### Proposed order

Proposals, except where a task is named. None needs a new dependency, an AI model or a paid service. Sizes are relative, not time. Whether the project format stays unchanged must be confirmed in each task plan.

| Step | What | Rows | Size | State |
|---|---|---|---|---|
| 1 | **"Paper puppet" look** on the Animation prompt screen: still camera, stepped breath, no squash, the pop of the reference, short gaps, spoken words above the speaker, no captions for a narrator | 1, 3 to 6, part of 7 | M | Built and approved by the owner, 2026-12-26: [PAPER_PUPPET_PLAN.md](../tasks/PAPER_PUPPET_PLAN.md) |
| 2 | **V1, feet on the floor** | 8 | S | Not approved |
| 3 | **Voice over cuts:** one line may run across several shots | 2 | M to L | Not approved |
| 4 | **V5, labels:** outline, one coloured word, crossed out | 7 | S, then M | Not approved |
| 5 | **Puff and impact shot:** a person vanishes or appears under a picture series | 10 | S to M | Not approved |
| 6 | **V6, flip** | 9 | S | Not approved |
| 7 | Quieter music under speech (R8) | — | M | Not approved |
| 8 | Longer videos: higher limits, measured first | 11 | M | Not approved |
| — | Blinking and walk pictures (DEV-262); weather and a camera that follows (DEV-285) | — | L each | Plans approved. The reference hardly needs them |

**Step 1 is accepted when** the same prompt, made with each look, gives two animations; the present look is unchanged; two lines in neighbouring shots are at most 0.35 s apart in the new look; and Preview and MP4 show the same picture.

**Not known yet:** whether step 1 looks right. That needs a short film with original pictures, such as [paper-puppet-pack.md](paper-puppet-pack.md) §8.

---

## Change history

| Date | Change |
|---|---|
| 2026-12-25 | First version (DEV-250): the passages already recorded, and what is missing |
| 2026-12-25 | Rewritten after a study of the video itself: scene table completed, app compared, roadmap and answers added. It was PARTIAL because no browser was available; the recorded passages are kept in §2.2 |
| 2026-12-25 | The owner chose this style; its effects recorded. V4 matches the widened Build-from-a-plan proposal |
| 2026-12-25 | V4 approved by the owner (Build from a plan); V1 to V3, V5 and V6 are not |
| 2026-12-25 | Glow corrected: no screen sets blending. Effects measured and the fantasy scene planned in [fantasy-video-assessment.md](fantasy-video-assessment.md) |
| 2026-12-26 | §15 added on the owner's repeated brief: new observations (puff, impact shot), the app after DEV-281, DEV-284 and DEV-286, and a proposed order. Older sections are kept and point to it |
| 2026-12-26 | §15: step 1 links to its plan, which awaits approval |
| 2026-12-26 | §15: step 1 approved by the owner and in progress (DEV-288) |
| 2026-12-26 | §15: step 1 built and approved by the owner (DEV-288) |
