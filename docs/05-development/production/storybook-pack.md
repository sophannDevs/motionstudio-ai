# Storybook pack: character guide, prompts and "The Last Lantern"

Written for the project owner, who makes the pictures and the video. It goes with the analysis in [reference-video-2.md](reference-video-2.md).

- **Status:** DRAFT for owner review. The proof of concept is not approved and comes after Project 01 · **Date:** 2026-12-25
- **Nothing here was tried** with an AI image tool or in the running app.
- **Original work only.** Do not give the tool frames from the reference video, or the name of its studio or characters.
- **The app never makes the pictures.** Use any tool you like. Check its cost and whether you may publish the result.

## 1. Character guide

### What one character needs

| # | Picture | Used for |
|---|---|---|
| 1 | **Main picture:** full body, three-quarter front, calm, mouth closed | Everything else is made from it. You cut it into parts |
| 2 | Back view, full body | Walking away, talking to someone |
| 3 | Close-up: head to waist, three-quarter front | Talking shots. A full-body picture is too small for these |
| 4 | Four eye drawings: open, half, closed, happy | Blinks and moods |
| 5 | Three eyebrow drawings: calm, worried, raised | Moods |
| 6 | Seven mouths: see §3, prompt G | Talking |
| 7 | Four hands: relaxed, open palm, holding, pointing | Gestures and holding things |

A side view and a full turnaround sheet help the tool stay consistent. The proof of concept does not use a side view.

### Keep the character the same

1. **Repeat picture 1 until you like it.** Then stop changing it.
2. **Give picture 1 to the tool as the reference** for every other picture. Never use picture 4 to make picture 5: small errors add up.
3. **Change one thing at a time.** For a mouth, ask for the same picture with only the mouth changed.
4. **Paste the same description every time** (blocks S and L, or S and O, in §3).
5. **Keep the size, position and light the same,** so that a cut mouth fits every face.
6. **Compare each result with picture 1:** face shape, hair, clothes, colours, line thickness, number of fingers. Throw away what differs.
7. **Save the prompt, tool and date** with each picture.

### Make cutting easy

- Ask for **one flat background colour** that appears nowhere on the character. The app can clear that. A painted grey checkerboard is not transparency.
- Arms slightly away from the body, legs apart, nothing overlapping.
- Full-body and close-up pictures: one size for all, with no side over 2048 pixels.
- **AI tools rarely draw separate body parts that fit.** Cut the main picture in the app instead. Prompt K is only a second choice.

### How to divide the figure

| Part | Hangs from | Swaps |
|---|---|---|
| Body | — | — |
| Head | Body | — |
| Eyes, eyebrows, mouth | Head | Three separate sets |
| Upper arm → forearm → hand, left and right | Body | Hand set |
| Thigh → shin → foot, left and right | Body | — |
| Held thing | Hand | Nothing (a transparent picture), dark lantern, lit lantern |

That is 18 parts; the app allows 64. Paint a little extra under each joint, so that no gap opens when it turns.

## 2. The two people

| | **Lina** | **Oren** |
|---|---|---|
| Who | 16, mends lanterns, quick and warm | About 70, her grandfather, once a river boatman |
| Shape | Slim, about seven heads tall, oval face | Tall, slightly bent, long face, broad hands |
| Hair | Dark brown, one loose braid over the left shoulder | Short white hair, short white beard |
| Always wears | Teal work jacket with rolled sleeves, cream shirt, brown trousers, brown boots | Dark blue fisherman's coat, mustard scarf, grey trousers, black boots |
| Mark | Small brass pin shaped like a leaf | Small scar through the right eyebrow |

## 3. Prompts to copy

Replace `[S]`, `[L]` and `[O]` with the full blocks. For Oren, use `[O]` instead of `[L]`.

**S. Style**

```text
2D storybook animation style. Clean dark outline of even thickness, flat colours with one soft shadow tone, realistic teenage and adult proportions, large expressive eyes, soft light from the upper left. Original character. No text, no watermark, no border.
```

**L. Lina**

```text
Lina, a slim 16-year-old girl, about seven heads tall, oval face, warm light-brown skin, large green-brown eyes, dark brown hair in one loose braid over her left shoulder. She wears a teal work jacket with rolled-up sleeves, a cream shirt, brown trousers and brown boots, and a small brass pin shaped like a leaf on the jacket.
```

**O. Oren**

```text
Oren, a tall, slightly bent man of about 70, long kind face, tanned skin, grey eyes, short white hair and a short white beard, a small scar through his right eyebrow, broad hands. He wears a dark blue fisherman's coat, a mustard-yellow scarf, grey trousers and black boots.
```

**A. Main picture (three-quarter front)**

```text
[S] Full body of one character: [L] Three-quarter front view, facing slightly right. Standing straight, calm face, mouth closed, arms slightly away from the body, fingers relaxed, legs slightly apart. The whole figure is visible with space around it. Plain flat light-grey background, no shadow on the ground.
```

**B. Reference sheet**

```text
[S] Character reference sheet of the same character as in the attached picture: [L] Four full-body views side by side at the same height: front, three-quarter front, side, back. Same clothes, colours and proportions in each view. Calm face, arms slightly away from the body. Plain flat light-grey background. No labels.
```

**C. One view (front, side or back)**

```text
Use the attached picture as the exact reference for this character. [S] [L] Draw the same character, full body, seen from the back. Same height, clothes, colours and line thickness. Standing straight, arms slightly away from the body. Plain flat light-grey background.
```

For the other views, replace "seen from the back" with "seen from the front" or "seen from the side, facing right".

**D. Close-up**

```text
Use the attached picture as the exact reference. [S] [L] Draw the same character from the head to the waist, three-quarter front view, facing slightly right. Calm face, mouth closed, arms relaxed and slightly away from the body. Large in the picture. Plain flat light-grey background.
```

**E. Expressions** (one picture each)

```text
Edit the attached picture. Change only the eyes and eyebrows: worried, eyebrows raised in the middle, eyes slightly narrowed. Keep the mouth, head position, hair, clothes, colours, size and background exactly the same.
```

Replace the words after "eyebrows:" with *happy, soft curved eyes*; *surprised, wide eyes, high eyebrows*; *sad, eyes looking down*; *determined, eyebrows low and straight*.

**F. Eyes for blinking**

```text
Edit the attached picture. Change only the eyelids: both eyes half closed. Keep everything else exactly the same.
```

Then the same prompt with "both eyes fully closed, relaxed".

**G. Mouths** (one picture each)

```text
Edit the attached picture. Change only the mouth: wide open, upper teeth and tongue visible, as when saying "ah". Keep the eyes, head position, colours, size and background exactly the same.
```

| Label in the app | Words to use after "mouth:" |
|---|---|
| rest | closed and relaxed |
| AI | wide open, upper teeth and tongue visible, as when saying "ah" |
| E | slightly open and wide, both rows of teeth visible, as when saying "ee" |
| O | open and round, as when saying "oh" |
| U | small and round, lips pushed forward, as when saying "oo" |
| MBP | lips pressed together, as when saying "m" |
| FV | lower lip touching the upper teeth, as when saying "f" |

Cut the **same rectangle** from every mouth picture. The app gives labels in the order you pick the pictures, so pick them in the order of this table.

**H. Hands**

```text
Use the attached picture as the exact reference for skin colour, sleeve and line thickness. [S] Draw only the character's right hand with a little of the sleeve, open, palm up. Large in the picture. Plain flat light-grey background.
```

Replace "open, palm up" with *relaxed*, *closed around a thin handle*, or *pointing with one finger*.

**I. Full-body poses** (only if joints cannot show the pose, for example sitting)

```text
Use the attached picture as the exact reference. [S] [L] The same character sitting on a wooden stool, seen in three-quarter front view, hands on the knees. Same clothes, colours and proportions. The stool is not drawn. Plain flat light-grey background.
```

**J. Clothes and things**

```text
[S] One old brass lantern with a round handle and one cracked glass panel, no flame, seen from the front. Single object, large in the picture. Plain flat light-blue background, no shadow.
```

Make three versions from the same picture: cracked and dark, mended and dark, mended and lit with a warm flame.

**K. Separate body parts** (second choice)

```text
Use the attached picture as the exact reference. [S] Cut-out animation parts of this character, laid out apart and not touching: head without face details, body, upper arm, forearm, hand, thigh, shin, foot. Each part has rounded ends for joints. Same size and colours as in the reference. Plain flat light-grey background. No labels.
```

**P. Transparent picture**

```text
Edit the attached picture. Remove the background completely and make it transparent. Keep the character, outline and colours exactly the same. Do not draw a checkerboard.
```

Check the file: `sips -g hasAlpha picture.png` on the Mac must say `yes`.

**M. Backgrounds** (1920 × 1080 or larger, no people)

```text
2D storybook animation background, painted in detail, no outlines around people because there are no people. Inside a small riverside workshop at dusk: a wooden workbench across the lower part, shelves with lanterns, coils of wire and glass jars, one round window with blue evening fog outside, warm light from a small stove. Wide view at eye level, empty space in the middle for two characters. No text.
```

```text
2D storybook animation background, painted in detail. A long wooden pier on a wide river at night in thick fog, seen from behind and slightly above, dark blue and grey, old posts with ropes, faint moonlight. Empty space on the pier for two characters. No people, no boats, no lights. No text.
```

```text
2D storybook animation background, painted in detail. The wide river at night in thick fog, seen from the end of a pier. Dark water in the lower half, fog in the upper half, almost empty. No people, no boats, no lights. No text.
```

**N. Front layers and effects**

```text
[S] A strip of dark river reeds along the bottom of the picture, for the front of a scene. Plain flat light-pink background. No text.
```

```text
[S] Four drawings of the same small warm lantern flame, side by side, each with a slightly different shape. Plain flat dark-blue background. No text.
```

**Q. Repair a picture that changed**

```text
Compare the two attached pictures. The first is correct. Correct the second so that the face shape, eye colour, hair, clothes and line thickness match the first. Keep the pose of the second.
```

## 4. The proof of concept: The Last Lantern

**45 seconds, English, 1920 × 1080, 30 fps.** Theme: a small light can be enough.

**Story.** The lantern that guides the boats is broken, and the night is foggy. Lina uses her last piece of glass to mend it. She and her grandfather raise it over the river. Out in the fog, a light answers.

| # | Speaker | Line | Mood |
|---|---|---|---|
| 1 | Oren | It will not light, Lina. And the boats are still out there. | Worried |
| 2 | Lina | Let me see it, Grandpa. | Calm |
| 3 | Lina | Only the glass is broken. I have one piece left. | Thinking |
| 4 | Oren | You were saving that for your own lamp. | Sad |
| 5 | Lina | My lamp can wait. They can't. | Determined |
| 6 | Oren | Will they see it through this fog? | Worried |
| 7 | Lina | Hold it higher! | Determined |
| 8 | Oren | There! Someone is answering! | Surprised, then happy |

55 words, about 22 seconds at 2.5 words a second. That speed is an estimate. **Make the voices first, then move the cuts to fit them.** A Khmer version is yours to write.

## 5. Shot list

"Push" is a slow zoom in, in percent a second. The letters in §6 name the moves.

| # | Time | Place and framing | Camera | Action | Line | Sound |
|---|---|---|---|---|---|---|
| 1 | 0:00–0:04 | Workshop, wide | Push 1 % | Lina works behind the bench. Oren walks in with the dark lantern (W, H) | — | Door, steps, stove |
| 2 | 0:04–0:09 | Workshop, Oren close | Push 1 % | Lifts the lantern, holds (G, H), blinks (B) | 1 | — |
| 3 | 0:09–0:11.5 | Workshop, Lina close | Still | Reaches out, palm up (G) | 2 | Cloth |
| 4 | 0:11.5–0:13.5 | Bench top: hands and cracked lantern | Push 2 % | A finger touches the crack | — | Glass tick |
| 5 | 0:13.5–0:18 | Workshop, Lina close | Push 1 % | Looks down, then up; blink on the head move (N) | 3 | — |
| 6 | 0:18–0:21.5 | Workshop, Oren close | Still | Head shakes slightly, eyes sad (N, B) | 4 | — |
| 7 | 0:21.5–0:24.5 | Workshop, both, half body | Push 1 % | Lina's hand to her chest, then down (G) | 5 | Music rises |
| 8 | 0:24.5–0:27 | Bench top | Push 2 % | The glass goes in, the flame and glow appear (F) | — | Click, flame |
| 9 | 0:27–0:31 | Pier, wide, back views, reeds in front | Push 1 % | Both walk towards the water (W) | — | Steps on wood, water |
| 10 | 0:31–0:34 | Pier, Oren close | Still | Looks into the fog (B) | 6 | Wind |
| 11 | 0:34–0:37 | Pier, both, half body | Push 1 % | Oren raises the lantern with overshoot (G, H) | 7 | Metal handle |
| 12 | 0:37–0:40 | River, wide, empty | Still | Nothing for two seconds. Then one small light fades in | — | Music stops; a far horn at 0:39 |
| 13 | 0:40–0:42.5 | Pier, Oren close | Push 3 % | Wide eyes, then a smile (B) | 8 | Music returns |
| 14 | 0:42.5–0:45 | Pier, wide, back views | Push 1 % | Three lights in the fog. Fade to black in the last 0.7 s | — | Horns, water |

**Between 8 and 9:** fade through black, 0.3 s on each side of the cut. All other changes are hard cuts.

## 6. Movement instructions

| Move | Keys | Today |
|---|---|---|
| **B** Blink | Eyes: half 1 frame, closed 3 frames, half 1 frame. Every 3 to 5 s, never on both people at once | By hand, on the eye set |
| **G** Gesture | Upper arm and forearm turn in 0.4 to 0.5 s with **Back out** easing. The forearm starts 2 frames later. Hold, then return in 0.5 s with **Ease in-out** | By hand. Point does the first half |
| **H** Held thing | The lantern is a part under the hand. Change its set at the same frame as the hand | By hand |
| **N** Head move | Head turns 4 to 8° in 0.2 s, with a blink in the middle | By hand |
| **W** Walk | One second for two steps. Hips, knees and feet; arms opposite. The layer moves one step length for each step | By hand, the hardest part. Shot 1 can hide Oren's legs behind the bench |
| **I** Rest | Body height 100 → 101 % → 100 in 3 s, starting at different times | By hand |
| **F** Flame | Four pictures in a row, 3 frames each. A glow picture with **Screen** blending, opacity 80 to 100 % | By hand |
| **Talk** | Mouth shapes on hold keys, each 4 to 9 frames | "Move mouth with this sound" gives two shapes. Add others by hand on loud words |

Only the speaker moves much. The other person blinks and rests. The reference does the same.

## 7. Timeline, voices and sound

**Layers, front to back**

```text
Camera
Fade (black, full frame)
Captions
Front layers: reeds, bench edge
Lantern glow
Lina close | Oren close | Lina full | Oren full | Lina back | Oren back
Backgrounds: workshop, bench top, pier, river
Audio: Voiceover | Music | SFX
```

Each view is its own character in the app, for example "Lina close" and "Lina back". Each clip lasts only as long as its shots.

**Project length.** A new project is 10 seconds long and no screen can change that (KI-45). Paste the eight lines with the numbers 1 to 8 in front into Voice Library, and keep **One scene per line** ticked. The app's own import code gives exactly 45 seconds for these lines (checked 2026-12-25). Then follow [project-01.md](project-01.md) §2: untick "Fit scene lengths to the narration" before **Sync to scenes**.

**Voices.** Two voices, English. Use the app's voices, or your own recordings. Do not press **Sync to scenes** after you add a recording (KI-47).

**Mouths.** Move each voice to its shot, then use **Mouth** on each clip with the close-up character.

**Captions.** The camera zoom also moves captions. Either leave them out, or zoom a group of the scene's layers instead of the camera. To keep the centre still at scale `s`, set the group to X = 960 × (1 − s) and Y = 540 × (1 − s). For 105 %: X −48, Y −27. This was checked in the drawing rules, not on the screen.

**Sound.** One calm music track, quiet under speech; water and wind for the pier; the effects in §5. There is no fade control, so choose music that starts and ends softly. Use only sound you may publish.

## 8. Export and acceptance

| Setting | Value |
|---|---|
| Preset | YouTube 16:9 |
| Picture | 1920 × 1080, 30 fps, H.264 |
| Sound | AAC |
| Length | 45 s, 1,350 frames |

| # | Accepted when |
|---|---|
| 1 | Every person, object and camera move can still be edited in the project |
| 2 | No finished AI video was used |
| 3 | All 14 shots are there, at the planned times or moved to fit the voices |
| 4 | Lina and Oren look the same in every shot, by your judgement |
| 5 | At least five different gestures or head moves, blinks for both, and one walk |
| 6 | Mouths move while a voice sounds and are shut in silence |
| 7 | The project opens again after a restart with nothing lost |
| 8 | The MP4 passes the checks in [README.md](README.md) §4 |
| 9 | You score the 15 points in [README.md](README.md) §5 and write down how long each step took |

**Smaller first test, if you want one:** shots 10 to 13 only, about 11 seconds. They need both close-ups, the pier, the river and the lantern, and they show talking, a gesture and a light. Walking and most of the pictures wait.

---

## Change history

| Date | Change |
|---|---|
| 2026-12-25 | First version: character guide, prompts and proof of concept, for owner review |
