# Phase 16 (proposed) · Milestone 16.0: reference video style, analysis and architecture proposal

Written for the project owner, who decides whether this phase starts and with what scope. Analysis and proposal only: no application code, schema, dependency or decision entry was changed.

- **Status:** PARKED by the owner, 2026-12-25: Phase 16 is now the templates brief ([P16_SLICE1_PLAN.md](P16_SLICE1_PLAN.md)). This plan is kept for later, but comes before scripts use templates, because both change the same staging code. Its proposals are not approved · **Date:** 2026-12-24 · **Source checked:** `main` at `6fe0fe8`, working tree clean before this file.
- **Update, 2026-12-25:** the shot list (P16-02 and P16-03) is replaced by [BUILD_FROM_PLAN_PLAN.md](BUILD_FROM_PLAN_PLAN.md), approved by the owner. The rest of this plan stays parked.
- **Brief:** "Analyze and Recreate the Complete Video Production Style" (owner, 2026-12-24). It asks for nine deliverables before any code; they are §2 to §10.
- **Reference:** [The ENTIRE Story of Marvel Rivals Explained! (Animated)](https://www.youtube.com/watch?v=KfksrWOHrHs), KinoMakesSense, accessed 2026-12-24.
- **IDs:** `P16-xx` are proposal labels. No feature, task or decision ID was created.
- **Agents used:** none.

## 1. Result in brief

1. **The style is simpler to build than it looks.** Characters are whole drawings that slide, float and switch to another drawing. In the footage inspected, no walk cycle, bending limb or moving mouth was seen (limits in §2). The camera is locked in most shots; energy comes from a cut about every 4 seconds.
2. **The app already has the hard part:** whole-body pose sets, keys, camera, groups, sound tracks and one renderer for preview and MP4. What is missing is the staging that uses them.
3. **The quality comes from the artwork.** The creator says every outline is hand-drawn. The app cannot draw; you supply the poses and backgrounds.
4. **Recommendation:** build a shot list that drives poses, camera, labels and sound (16.A), with no AI model, dependency or project format change. Prove it on one minute of video before anything else.
5. **A full 20-minute video in one project is not advised yet** (§8, risks). Work in chapters.

## 2. How the video was studied, and the limits

The video was played in a browser and sampled there; it was not downloaded or saved.

| What | How | Limit |
|---|---|---|
| Pictures | The whole video viewed as still frames, 1 to 5 s apart | Short events between samples can be missed |
| Movement | Seven passages stepped at 1/30 to 1/2 s: 0:23–0:25, 2:21–2:23, 5:09–5:10, 6:30–6:31, 8:18–8:22, 9:39–9:40, 10:38–10:53 | "Not seen" means not seen in these passages and stills |
| Cuts | A script compared neighbouring frames from 0:00 to 19:15 | Approximate: flashes can count as cuts, and similar shots can be missed |
| Camera | A script tracked up to 63 points over 1.2 s or less in 40 shots spread over the video. On a test frame it read a 2 % zoom as 1.9 % and a 1 % zoom as 0.9 % | 10 of the 40 could not be measured. "Locked" means under 0.5 % a second of zoom or sideways movement and under 0.7 % up or down, so a slower push counts as locked. Only shots longer than 2.4 s were sampled |
| Sound | Levels and pitch for 0:00–2:53 and about 6:24–15:30; sudden onsets for the first 170 s; by script | The rest was not analysed. **Nobody listened.** Music style and the identity of effects are not known |
| Words | The video's own transcript | Automatic timing, by segment |

## 3. Reference analysis: look and story

| Item | Observed |
|---|---|
| Length and shape | 19:33, eight chapters of about 1 to 4.5 minutes |
| Characters | Small bodies, large round white heads, simple black eyes, no nose or mouth on most; very detailed costumes; thick black outline with a white sticker edge |
| Consistency | The same drawing returns in many scenes. Each character has a small full-body version for wide shots and a large detailed one for close-ups |
| Expressions | Mostly the eyes, plus stickers: "?", "!" and a picture inside a speech bubble |
| Labels | Rounded white letters with a black outline for names; key words in red, yellow or green; defeated names struck through |
| Chapter cards | Black screen, small "CHAPTER SIX", large title with one coloured word |
| Pace | 294 cuts found, about 15 a minute. Half of all shots last under 3.2 s; one in ten lasts over 7.6 s; the longest, a fight, lasts 20.8 s |

**Story pattern:** it opens on a character and an object, with no greeting. Sentences are short (median 10 words). Reveals get a sentence of their own. Most chapters end with the villain gaining something, and the last line leaves the story open.

## 4. Character animation breakdown

**Technique: whole drawings moved like paper puppets.** The end screen (from 19:25) shows the creator's own timeline: backgrounds on the main track, cut shot by shot, with whole characters and effects on tracks above. Some character poses sit on plain blue and some effects on plain green, which suggests they are drawn on a flat colour that is then removed. The app's **Clear background** tool does the same job for your drawings.

| Move | Measured | How to build it here | Gap |
|---|---|---|---|
| Enter | Slides in at **constant speed**, about 18 % of the frame width a second, then stops dead (0:23.9–0:24.7). The pose does not change | Two position keys, linear | P16-01 |
| Run | One running drawing slides across; the legs do not cycle (2:21–2:22) | Run pose and linear slide | P16-01 |
| Change pose | Instant swap from one drawing to the next (0:24.9) | A hold key on the **Poses** set (built) | P16-01 |
| Stand still | "Breathing": about once a second the head drops about 4 px at 1080p while the lower body moves about 1 px, in steps. Two characters breathe out of step (measured in one shot, 8:18–8:22) | Small height scale from the feet, 1 s loop, a different start for each character. The built Float preset (5 %, 2 s) moves the whole body, so it does not match | P16-01 |
| Bubble or sticker pops in | Fades in while growing to about 130 % in 0.17 s, falls to about 94 %, settles after about 0.5 s (0:24.9–0:25.4) | Built Pop in is softer (108 %); add a stronger version | P16-01 |
| Attack | An orb crosses in about 0.3 s, then a puff opens into a ring that thins out in about 0.4 s (5:09–5:10) | Slide, then a flipbook | P16-01, P16-07 |
| Hit or defeat | Swap to a lying drawing | Pose swap | P16-01 |
| Lip movement, bending limbs | **Not seen** (limits in §2) | Leave off by default | None |

**Why it looks alive:** something almost always moves (a breath, a flame, falling petals, a sticker) and a new shot comes every few seconds. It is not detailed character animation.

## 5. Background and camera

| Item | Observed | How to build it here |
|---|---|---|
| Background | A painted, detailed scene with a flat floor strip where characters stand | One background image per shot |
| Foreground | Some shots have a railing, crowd or floor edge in front of the characters | A separate image above them (built) |
| Depth | Close-ups use a strongly blurred background behind a sharp character | A blurred copy (P16-06) |
| Life in the background | Fire, embers, birds, petals, lightning, glow | Flipbooks and loops (P16-07) |
| Camera | **Mostly locked.** Of 40 shots sampled, 27 were locked, 3 drifted by up to 1.5 % of the frame a second and 10 could not be measured; a few of those 10 may contain a zoom or pan (for example 4:37 and 9:06) | No movement by default |
| "Zoom" | Usually a hard cut to a tighter view: the letter at 10:48–10:52 steps closer in cuts | Camera zoom with hold keys (built) |
| Tracking shot | The character stays in place while the background slides (16:43) | Move the background layer |
| Parallax | Not tested separately | Optional extra, your taste |
| Shake | None found in the stepped passages | Optional |
| Transitions | Mostly hard cuts. Sometimes the picture slides off in about 0.27 s, a short black gap follows, and the next slides in at the same speed (6:31) | Position keys on the scene's group (P16-03) |

**This differs from the brief's request for cinematic camera and parallax.** The reference gets its energy from cutting, not from moving the camera. Both can be supported, but copying the reference means a still camera.

## 6. Sound and voice

| Item | Measured | For your channel |
|---|---|---|
| Narrator | Low voice, median pitch about 115 Hz | "Low, calm man" voice preset (built); its English must be judged by ear |
| Speed | 155 words a minute over the whole video; 165 while someone is speaking | Aim for 155 to 165 |
| Pauses | Few. The first 2:53 has no gap in the sound longer than 0.34 s | Short gaps between lines (built setting) |
| Other speakers | Some characters have their own lines. Higher pitch in short samples (about 190 to 270 Hz) suggests different voices | One voice per speaker (built) |
| Music | Sound continues under nearly all pauses, which suggests a steady bed. Only one quiet gap of 0.4 s or more was found from about 6:30 to 15:30 | One quiet music clip per chapter |
| Balance | The quietest tenth of the sound is about 11 dB below the middle level | Start music about 12 dB under the voice, then adjust by ear |
| Effects | In the first 170 s, **70 % of cuts have a sudden sound right after them**, against 31 % expected by chance. It may be speech starting, not an effect | Recommended, not proven in the reference: an effect on entrances, pops and some cuts (P16-04) |
| Fights | Almost no narration at 5:04–5:25 (about 10 words in 21 s, from the transcript). The sound there was not captured | Shots without a spoken line must be possible (P16-02) |
| On-screen words | Characters' dialogue is typed above them. The narration has no burned-in captions | Dialogue text in the shot list; narration captions optional |

## 7. Production workflow recommended for this app

**What is known about the original:** the video description says the outlines are hand-drawn, that AI was used only to help colour some backgrounds, and that the script, editing and animation were made by a human. The end screen shows a layered editing timeline (§4). The software is not named, so none is assumed. Everything below is a recommendation.

| # | Stage | Technique | In → out | Tool | Complexity | Where it fits |
|---|---|---|---|---|---|---|
| 1 | Script | Narration in short sentences; spoken lines marked by speaker | Story → script | You, or an assistant outside the app | Low | AI Studio, step 1 |
| 2 | Shots | One row per shot: background, framing, who, pose, action, label, sound | Script → shot list | New: shot list (P16-02) | High | AI Studio, before staging |
| 3 | Characters | One master drawing, then every pose drawn from it at the same size | Master → 4 to 8 poses | Your image tool; Cut out tab to clear the background | Medium, mostly artwork | Character Library, **Poses** set (built) |
| 4 | Backgrounds | A wide painting, plus a separate foreground strip; a blurred copy for close-ups | Prompt → 2 or 3 images | Your image tool; blurred copy in the app (P16-06) | Low to medium | Asset Library |
| 5 | Poses and movement | Enter, change pose, breathe, pop, hit, exit | Shot row → keys | New: acting moves (P16-01) | Medium | Shared commands, as gestures are today |
| 6 | Animation | Ordinary keys on layers | Keys → frames | Built | None | Evaluator, unchanged |
| 7 | Camera | Hard cuts between framings, still camera; slide transition; push or shake only when asked | Shot row → camera keys | Cuts and zoom built; the rest new (P16-03) | Low | Camera layer, scene group |
| 8 | Voice | One low, calm narrator; a voice per speaking character | Lines → WAV | VoxCPM2 (built), or a recording you import | Low | Voiceover |
| 9 | Music and effects | A quiet music bed; an effect on each visible event | Your sound files → clips | Tracks and mix built; automatic placement new (P16-04) | Medium | Audio tracks |
| 10 | Timing | Measure the voice first, then place shots on the spoken words | Takes → shot times | Sync built per line; shots inside a line are new (P16-02) | Medium | Staging |
| 11 | Export | One evaluator for preview and MP4 | Project → MP4 | Built | None | Export |

## 8. The existing app, and what is missing

### 8.1 Architecture today

```text
Script ─▶ lines and speakers ─▶ VoxCPM2 takes ─▶ voice sync, scene lengths
                                                       │
Images ─▶ assets ─▶ characters (parts, pose and mouth sets) ─▶ stageScript (fixed rules)
                                                       ▼
                     project document (layers, clips, keys, audio)
                                                       ▼
         evaluate(document, time) ─▶ PixiJS stage ─▶ editor, Preview, and MP4 through FFmpeg
         mixPlan(document) ───────▶ Web Audio ────▶ the same mix live and in the MP4
```

| System | Today | Evidence | Verdict |
|---|---|---|---|
| Image generation | None (AI-04 Deferred). Images are imported | [P14_M0_PLAN.md](P14_M0_PLAN.md) §3 | Keep outside the app |
| Character identity | One character record reused by every layer; whole-body pose sets switched by hold keys | `app/src/shared/schema/project.ts:95`; `app/src/renderer/features/characters/ExpressionsTab.tsx:20` | **REUSE** |
| Acting | 12 whole-layer presets; Wave, Point, Talk | `app/src/shared/commands/presets.ts:15`; `gestures.ts:23` | **EXTEND** |
| Scenes and staging | One background for the whole script; a zoom of 1.15 on every second scene; needs an empty timeline | `app/src/shared/commands/production.ts:24,71,242` | **EXTEND** |
| Script limits | 10 scenes, 60 lines, 120 characters a line, 4 speakers | `app/src/shared/text/script.ts:6` | **EXTEND** |
| Narrator | The staging accepts a voice-only character, but no screen creates one | `production.ts:89`; search of `app/src/renderer` | **EXTEND** |
| Layers and depth | Groups, order, opacity, blend modes. No depth value and no blur | `project.ts:138`; `app/src/renderer/stage/pixiStage.ts` | **EXTEND** |
| Frame-by-frame images | A clip can show its own image on a layer; no screen makes such clips | `app/src/shared/evaluator/evaluate.ts:149,246` | **EXTEND** |
| Text | Three fonts, one colour, no outline | `project.ts:146-155` | **EXTEND** |
| Camera | Position, zoom, roll with keys. Presets refuse the camera, so no shake | `presets.ts:303` | **EXTEND** |
| Voice | VoxCPM2, development build only; English not judged; about 2.5 times slower than real time | [P15_M0_PLAN.md](P15_M0_PLAN.md) §3, §4 | **REUSE** |
| Sound | Voiceover, music and effect tracks; gain, pan, fades, mute, solo. No automatic placement, no lowering of music under speech | `project.ts:171-191`; `app/src/shared/audio/mix.ts` | **EXTEND** |
| Preview and MP4 | The same evaluator, renderer and mix plan | `app/src/renderer/exportWindow.ts` | **REUSE** |

### 8.2 Gap analysis

| ID | Reference technique | App today | Missing | Format change | Size |
|---|---|---|---|---|---|
| P16-01 | Slide in, change pose, breathe, pop, hit, exit | Pose sets, keys, presets | Moves with the values in §4, on one character or sticker, as one undo step | No | M |
| P16-02 | A new shot every few seconds, each with its own background, cast and framing | One background, one framing rule | A shot list, its checks, a review step, and staging per shot | No | L |
| P16-03 | Cuts to close-ups, slide transition | Camera keys, groups | Framing and transition from the shot list; push and shake as options | No | S |
| P16-04 | An effect with each event, music under everything | Manual placement | Cue rules, a sound folder with names, a music bed | No | M |
| P16-05 | Outlined lettering, typed dialogue, chapter cards | Plain text | Outlined labels saved as images (no format change, but not editable as text); later, a real outline and a comic font | **Only** for editable outline and font | S, then M |
| P16-10 | Stickers and picture bubbles | Image layers and Pop in | Naming them in the shot list; you supply the images | No | S |
| P16-11 | Subtitles on the timeline | Captions as text layers | Subtitle file (P15-04) and subtitle track (P15-08); the reference does not caption its narration | File: no. Track: **yes** | S, then M |
| P16-06 | Blurred background behind a sharp close-up; foreground strip | Layers | A blurred copy saved as an image; parallax written as keys | No | M |
| P16-07 | Puffs, bursts, flames | Clip images in the evaluator | "Make a flipbook" from numbered images | No | S |
| P16-08 | 20 minutes, eight chapters | Limits in §8.1 | Higher limits, tested; joining chapters | No | M |
| P16-09 | Script in, video out | Fixed rules | A model that writes the shot list; needs the Phase 13 retest first | No | L |

S, M and L are relative size, not time.

### 8.3 Risks and technical limits

| Risk | Why | Handling |
|---|---|---|
| Memory in long exports | Every image a job uses is loaded before the first frame (`exportWindow.ts`, `preload`). 200 images at 1920 × 1080 are about 1.7 GB uncompressed (200 × 1920 × 1080 × 4 bytes, computed) | One project per chapter; measure before raising limits |
| Artwork is the real cost | A cast of 6 with 6 poses is 36 drawings | Start with 2 characters; reuse poses across chapters |
| Poses do not match in size or face | Image tools drift | Same canvas size, feet on the same line, the master as reference; a check in the app compares sizes |
| English voice may not suit | Never judged | Listen first (step 1 of 16.A); an imported recording is the fallback, placed by hand until P15-03 |
| A shot list becomes a second editor | Too many options | Closed lists only; everything it writes is ordinary, editable keys |
| Too close to the original | It is one person's work, with characters owned by others | Copy techniques, not drawings, characters, logos, music or sounds. Use your own cast |

## 9. Proposed architecture

**Rule kept from Phase 13: the shot list chooses, code computes.** No new engine, no second timeline.

```text
Script + shot list ──parse and check──▶ plan (in memory, closed lists)
Voice takes ─────────measured times───┐
Pose sets, images, sounds by name ────┤
                                      ▼
   stageShots: one recipe, one undo step
     ├─ layers and clips per shot        ├─ acting moves (P16-01)
     ├─ camera keys (P16-03)             ├─ labels
     └─ effect and music clips (P16-04)
                                      ▼
   ordinary project ─▶ the existing editor, Preview and MP4
```

| Point | Proposal |
|---|---|
| Shot list | Plain text beside the script, one row per shot. An assistant or you can write it. A wrong name or value is reported by row and nothing changes |
| Timing | A shot starts at a line, or at a word position inside a line. The position is estimated from the text's length; there is no word timing in the app, so you can nudge it |
| Scenes and shots | Several shots sit inside one scene, so 16.A keeps today's limit of 10 scenes. Shots without a spoken line are allowed |
| Acting moves | Pure functions beside `gestures.ts`: they return keys for position, scale, rotation and the pose set |
| Depth | Optional parallax is written as keys on each layer, worked out from the camera move, because the format has no depth value |
| Blur | A blurred copy made once in the window and saved through the existing made-image channel (IPC-26, at most 2048 px a side) |
| Sound | Cue rules map an event (enter, hit, label) to a named file in your project; clips go on ordinary effect tracks |
| Labels | Drawn once with an outline in a bundled font and saved as an image, like the blurred copy. Changing the words means making the label again |
| Format | Unchanged in 16.A. Editable outlines and a comic font (the rest of P16-05) need new text fields: your decision, best taken with the version 2 work planned in [P15_M0_PLAN.md](P15_M0_PLAN.md) §6 |
| Dependencies and models | None |

**Example of a shot list row** (proposed, not final):

```text
[Shot: courtyard | wide | cut]
Prince: enters left, pose walk → stand
Mentor: right, pose stern
Sticker: question, above Mentor
Label: "The Golden Prince"
Sound: enter = whoosh, label = pop
```

## 10. Roadmap

Each slice stops for your approval, with a screen proposal before new controls.

| Order | Slice | Contents | Done when (proposed) |
|---|---|---|---|
| 1 | **16.A Shots and acting** | P16-01, P16-02, P16-03, P16-10, outlined labels as images, plain dialogue text above a speaker (typing effect in 16.D), a pose size check, and a way to create a narrator | One minute with 2 characters, 3 backgrounds and at least 15 shots (the reference's pace) is built from text, exports to MP4, and matches Preview at sampled frames. One undo removes it. Old projects open unchanged. You accept the look |
| 2 | **16.B Sound** | P16-04; music lowered under speech (P15-05) | Each cue starts within 1 frame of its event; preview and MP4 use the same mix; you accept the balance |
| 3 | **16.C Depth and effects** | P16-06, P16-07 | Blurred copies, parallax and flipbooks look the same in Preview and MP4 |
| 4 | **16.D Lettering** | The rest of P16-05, with format version 2 and migration | Older projects migrate with a backup; outline and font match in Preview and MP4 |
| 5 | **16.E Full length** | P16-08; subtitle file (P16-11) | One real chapter exports with memory measured; limits set from that number |
| 6 | **16.F Automation** | P16-09 | Only after the Phase 13 model retest passes |

**Mapping to the brief's requirements:** A consistent characters: built, plus the size check in 16.A. B natural animation: 16.A. C cinematic backgrounds: 16.A and 16.C. D audio: 16.B. E one timeline: built, driven by 16.A; subtitles are captions today, with a subtitle file in 16.E. F automated production: 16.A from a shot list; 16.F from a story alone.

**Tests for every slice:** unit tests for the pure rules, component tests for screens, and one end-to-end run that compares Preview with the MP4, as in earlier phases.

## 11. Verified and not verified

- **Verified in the video:** the look, cuts, camera and timings in §3 to §6, within the limits in §2.
- **Verified in the code:** every path cited in §8, read at `6fe0fe8`.
- **Suggested, not proven:** the music bed, effects on cuts (it may be speech) and separate voices, which come from measurements and not from listening.
- **Not verified:** the creator's software; music style; how VoxCPM2 sounds in English; memory and speed of a full chapter in this app.
- **Not run:** application tests and exports, because no application code changed.

## 12. Needs your approval

| # | Question | Recommendation |
|---|---|---|
| 1 | Start Phase 16 with slice 16.A? DEV-223, the proof of Phase 15's first slice, is still open | Yes. Finish or pause DEV-223 first, so two slices are not open together |
| 2 | No moving mouths by default? | Yes: none was seen in the reference, and it saves drawings. The option stays |
| 3 | Keep image generation outside the app? | Yes |
| 4 | Labels in 16.A as outlined images, with editable outlines and a comic font later? | Yes: images need no format change. The later step (16.D) needs one, and a font licence |
| 5 | A still camera by default, as in the reference, with push and parallax as options? | Yes |
| 6 | Long videos as one project per chapter? | Yes, until 16.E measures memory |

On your yes, the next step is a detailed plan and screen proposal for 16.A. No code before you approve them.

---

## Change history

| Date | Change |
|---|---|
| 2026-12-24 | Created: reference analysis, app assessment, gaps, architecture and roadmap |
| 2026-12-25 | Parked by the owner; Phase 16 is the templates brief (P16_SLICE1_PLAN) |
| 2026-12-25 | P16-02 and P16-03 replaced by the approved plan to build from a plan; the rest stays parked |
