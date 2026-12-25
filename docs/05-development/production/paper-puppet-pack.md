# Paper puppet pack: character guide, prompts and "The Letter to the Storm"

Written for the project owner, who makes the pictures and the video. It goes with the analysis in [reference-video.md](reference-video.md).

- **Status:** DRAFT for owner review. The proof of concept is not approved and comes after Project 01 · **Date:** 2026-12-25
- **"Paper puppet"** is this page's name for the reference's style: whole drawings that slide, float and change to another drawing at once. No joints, no walking legs, no moving mouths.
- **Not tried:** any prompt with an AI image tool, and any step in the running app.
- **Tried:** the shot list in §4 to §7 was built in memory with the app's own functions and passed its project check (§8).
- **Original work only.** Do not give the tool frames from the reference video, its title, or the names of its characters. They belong to others.

## 1. Character guide

### What one character needs

| # | Picture | How many | Needed? |
|---|---|---|---|
| 1 | **Main pose:** full body, three-quarter view, calm | 1 | **Yes.** Everything else is made from it |
| 2 | **Other poses:** talking, raising a hand, dashing, hit, lying, sitting | 3 to 6 | **Yes.** This is where the movement comes from |
| 3 | **Close-up:** head to waist, larger and more detailed | 1 to 3 faces | **Yes,** for the important person |
| 4 | **Back view,** head to waist | 1 | For "over the shoulder" shots |
| 5 | Reference sheet | 1 | Helps the tool. Not used in the app |
| 6 | Eyes and eyebrows as separate edits | 0 to 3 | Only as new close-up faces |
| 7 | Mouths, separate hands, body parts | 0 | **Not for this style.** Prompts are in §3 if you want them |

### The two rules that matter most

1. **Every pose of one character has the same square picture size, and the feet or the body touch the same line.** Today the app centres a picture that has another size. In a test, a lying figure of another size hung 300 pixels above the floor.
2. **Decide early which way each person looks.** The app cannot mirror a picture. In the proof of concept Tam always looks right and Gale always looks left.

A square also gives a lying or dashing figure enough width. Use one size between 1024 and 2048 pixels a side for all of them. The sizes in §6 are for 1600.

### Keep the character the same

1. **Repeat the main pose until you like it.** Then never change it.
2. **Give the main pose to the tool as the reference** for every other picture. Never make pose 4 from pose 3: small errors add up.
3. **Paste the same style and character text every time.**
4. **Change one thing in each request.**
5. **Compare each result with the main pose:** head size, hair, hat, clothes, colours, line thickness. Throw away what differs.
6. **Save the prompt, the tool and the date** with each picture.

### Make the background easy to clear

- Ask for one flat colour that appears nowhere on the character, for example bright green or magenta.
- **Do not use light grey or white here.** The figure has a white sticker edge, and the app clears by colour.
- A transparent PNG is better still. A painted grey checkerboard is not transparency.
- Clearing many pictures at once is DEV-242, which is being built. Until it is ready, ask for transparent files.

### File names

Use the person, the word `pose` and the pose, for example `tam-pose-dash.png`. **The normal picture is `tam-stand.png`, without `pose`,** so the app chooses it as the normal one. The sorting screen of DEV-241 (built, waiting for your Mac tests) reads file names, and a story plan would find pictures by name.

**Corrected on 2026-12-25:** this page first said `tam-dash.png`. A test with the app's own function showed that such a name is set to Skip, because "dash" is not a word it knows. The short names in §4 to §7 are the same pictures; add `pose-` when you save them (not for `-stand`), or choose the use by hand in the sorting screen.

## 2. The two people

| | **Tam** | **Captain Gale** |
|---|---|---|
| Who | The smallest post rider in the harbour. Brave, polite, never in a hurry | A cloud spirit who steers the storm. Loud, and lonely |
| Shape | About two and a half heads tall, very large round head | The same height in heads, but wide and heavy |
| Always wears | Red cap with ear flaps, mustard raincoat, big brown satchel, green boots | Black captain's hat with a small yellow lightning pin, dark blue coat with silver buttons, grey boots |
| Face | Black oval eyes, no nose | Thick white eyebrows, beard and hair like clouds, pale blue skin |
| Looks | Right | Left |

The **Narrator** is only a voice.

## 3. Prompts to copy

Replace `[S]`, `[T]`, `[G]` and `[BG]` with the full blocks.

**S. Style**

```text
Cute cartoon sticker style. Small chibi body about two and a half heads tall, very large round head, simple black oval eyes, no nose. Thick dark outline, thin even white border around the whole figure like a paper sticker. Detailed costume, flat colours with one soft shadow tone and small highlights. Original character. No text, no watermark.
```

**T. Tam**

```text
Tam, a small cheerful post rider. Warm brown skin, short messy black hair under a red cap with ear flaps, a mustard-yellow raincoat, a very large brown leather satchel across the chest, green rubber boots.
```

**G. Captain Gale**

```text
Captain Gale, a wide, heavy cloud spirit who is the captain of a storm. Pale blue skin, thick white eyebrows, white beard and hair shaped like small clouds, a black captain's hat with a small yellow lightning pin, a long dark blue coat with silver buttons, grey boots.
```

**BG. Plain background**

```text
Plain flat bright green background, one colour only, no shadow on the ground. Square picture.
```

**A. Main pose**

```text
[S] Full body of one character: [T] Three-quarter view, looking to the right. Standing calmly, one hand on the satchel strap. The whole figure is visible with space around it, feet near the bottom of the picture. [BG]
```

**B. Reference sheet**

```text
Use the attached picture as the exact reference. [S] Character sheet of the same character: [T] Four full-body views side by side at the same height: front, three-quarter, side, back. Same clothes, colours and proportions in each view. [BG] No labels.
```

**C. One view: front, three-quarter, side or back**

```text
Use the attached picture as the exact reference. [S] [G] Draw the same character from the head to the waist, seen from behind. Same hat, coat and colours. Large in the picture. [BG]
```

For the others, write "seen from the front", "in three-quarter view, looking to the left", or "from the side, looking to the left".

**D. Close-up**

```text
Use the attached picture as the exact reference. [S] [G] Draw the same character from the head to the waist, larger and with more detail, in three-quarter view, looking to the left. Angry face, eyebrows low. [BG]
```

**E. Expressions** (edit the close-up, one picture each)

```text
Edit the attached picture. Change only the eyes and eyebrows: surprised, eyes wide open, eyebrows high. Keep the head, hat, beard, clothes, colours, size and background exactly the same.
```

For tears: *sad and happy at once, eyes shining, one large tear on the cheek*.

**F. Eye and eyebrow variations**

```text
Edit the attached picture. Change only the eyes: both eyes closed, two short curved lines. Keep everything else exactly the same.
```

Others: *half closed*; *looking up*; *one eyebrow raised*; *two small crosses, dizzy*.

**G2. Mouth shapes** (not used by this style)

```text
Edit the attached picture. Add a small open mouth under the eyes, as when saying "ah", simple dark shape with a pink tongue. Keep everything else exactly the same.
```

The seven shapes the app knows are listed in [storybook-pack.md](storybook-pack.md) §3, prompt G.

**H. Hands** (only for a picture of hands alone)

```text
Use the attached picture as the exact reference for skin, sleeve and line thickness. [S] Draw only the character's two hands holding a small open letter, seen from the front, with a little of the sleeves. Large in the picture. [BG]
```

**I. Full-body poses** (one picture each)

```text
Use the attached picture as the exact reference. [S] [T] The same character dashing to the right, body stretched forward, both arms back, satchel flying behind. Same size of head, same clothes and colours. The lowest point of the figure is at the same height as the feet in the reference. [BG]
```

| Picture | Words to use for the pose |
|---|---|
| `tam-letter` | standing and holding out a white envelope with both hands |
| `tam-dash` | as above |
| `tam-hit` | thrown back in the air, arms and legs spread, eyes shut tight |
| `tam-lie` | lying on the back on the ground, arms spread, dizzy eyes |
| `tam-sit` | sitting on the ground, legs forward, smiling eyes |
| `gale-shout` | leaning forward and shouting, one arm pointing to the left |
| `gale-throw` | one arm high above the head, calling lightning from the sky |
| `gale-sit` | sitting on the ground, legs forward, holding a small envelope |

**J. Clothes and things**

```text
[S] One small round birthday cake with white cream and one candle, seen from the front. Single object, large in the picture. [BG]
```

**K. Separate body parts** (not used by this style)

```text
Use the attached picture as the exact reference. [S] Cut-out animation parts of this character, laid out apart and not touching: head, body, two arms, two legs, satchel. Rounded ends at the joints. Same colours. [BG] No labels.
```

AI tools rarely draw parts that fit. Cutting the main pose in the app works better.

**L. Transparent picture**

```text
Edit the attached picture. Remove the green background completely and make it transparent. Keep the figure, its white border and its colours exactly the same. Do not draw a checkerboard.
```

On the Mac, `sips -g hasAlpha picture.png` must say `yes`.

**M. Backgrounds** (1920 × 1080, painted, no outlines, no people)

```text
Painted 2D cartoon background, more detail than the characters. A small harbour town with crooked houses under one huge dark storm cloud, wet stone square in front, grey and blue light. Flat empty ground across the picture, its line at 83 percent of the height. No people, no text.
```

```text
Edit the attached picture. The same town, the same houses and the same view, now in warm sunshine after rain: blue sky, small white clouds, puddles that reflect the light. Change nothing else.
```

```text
Painted 2D cartoon background. The wooden deck of a ship made of clouds, high in a dark purple storm sky, silver railing behind, ropes and lanterns, distant lightning. Flat empty deck across the picture, its line at 83 percent of the height. No people, no text.
```

```text
Painted 2D cartoon close-up. An open birthday card lying in two large blue-skinned hands, a simple drawing of a cloud with a party hat on the card, dark blurred background. No text.
```

**Blurred copy for close-ups:** run this on the Mac, in the picture folder. It was tried with a test picture on 2026-12-25.

```bash
ffmpeg -i bg-deck.png -vf gblur=sigma=14 bg-deck-blur.png
```

**N. Effects and stickers**

```text
[S] Four drawings of the same round smoke puff, side by side, from small and thick to large and thin. No face. [BG]
```

```text
[S] One tall yellow lightning bolt, pointing straight down, thick dark outline. [BG]
```

Others: *a round white sticker with a black question mark*; *a yellow star burst*; *a row of angry townspeople seen from behind, fists in the air*; *thin white rain lines, slightly tilted*, for the whole picture. Cut the four puffs into four square files of the same size.

**P. Name labels and chapter card.** AI tools often spell badly, so make these yourself. Any drawing program that saves transparent PNG files will do: thick rounded letters, white, one word in colour, dark outline. The app's own text has no outline and one colour.

**Q. Repair a picture that changed**

```text
Compare the two attached pictures. The first is correct. Correct the second so that the head size, hat, clothes, colours, outline and white border match the first. Keep the pose of the second.
```

## 4. The proof of concept: The Letter to the Storm

**45 seconds, English, 1920 × 1080, 30 frames a second.** Theme: some people shout because nobody visits them.

**Story.** A storm has sat on a small harbour for a hundred days. Everybody shouts at it. The smallest post rider brings it a letter, gets hit by lightning, and still delivers it. It is a birthday card. The rain stops.

```text
[The storm]
Narrator: For a hundred days, a storm sat on Little Harbour.
[The crowd]
Narrator: People shouted at it. It only got louder.
[Tam]
Narrator: Then came Tam, the smallest post rider, with one letter.
[The ship]
Narrator: This is Captain Gale.
Gale: Nobody visits a storm! Go home!
[The delivery]
Tam: I have a delivery.
[The letter]
Narrator: It was a birthday card. The first he ever got.
Gale: For me?
[The sun]
Narrator: And at last, the rain stopped.
[Next year]
Tam: Same time next year?
```

10 lines, 64 words, about 24 seconds at 160 words a minute. That length is an estimate. **Make the voices first, then move the shots to fit them.**

## 5. Shot list

| # | Time (s) | Place and framing | Action | Voice, from | Sound |
|---|---|---|---|---|---|
| 1 | 0–1.5 | Chapter card | — | — | Low thunder |
| 2 | 1.5–5.5 | Town in the storm, wide | Rain | Narrator, 1.6 | Rain, wind |
| 3 | 5.5–8.5 | The same, closer (camera 150 %) | Crowd in front; a star burst pops up | Narrator, 5.5 | Crowd, thunder |
| 4 | 8.5–12.5 | Town, wide | Tam slides in for 1.9 s and stops; name label at 10.6 | Narrator, 8.7 | Slide, pop |
| 5 | 12.5–14.5 | Gale close, blurred deck | Angry face; name label at 13 | Narrator, 12.8 | Deep drum |
| 6 | 14.5–18.5 | Cloud deck, wide | Gale changes to shouting; his words above him | Gale, 14.9 | Wind |
| 7 | 18.5–21 | Over Gale's shoulder | Tam holds out the letter; his words above him; a star burst | Tam, 18.9 | Pop |
| 8 | 21–26 | Deck, wide: the fight | Gale throws. Tam dashes away, bolt 1 falls where he stood, puff. Bolt 2 hits him: hit pose, thrown back, lying, puff | — | Bolts, dash, thud |
| 9 | 26–28.5 | The same, closer (camera 150 %) | Tam is up again with the letter; question mark over Gale at 27 | — | Soft pop |
| 10 | 28.5–33 | The card | Two steps closer by cuts: 130 % at 30, 170 % at 31.3 | Narrator, 28.8 | Music stops, paper |
| 11 | 33–36.5 | Gale close, blurred deck | Surprised; at 34.5 tears | Gale, 34.5 | Music returns, soft |
| 12 | 36.5–41 | Town, wide | Storm fades to sun in one second, 38.2 to 39.2 | Narrator, 37.6 | Rain fades, birds |
| 13 | 41–45 | Sunny town, wide | Both sit beside a cake; black from 44.3 | Tam, 41.9 | Music ends |

13 shots, 17 a minute, like the reference.

## 6. Movement and positions

Times are seconds; 0.1 s is 3 frames. **Set Anchor Y to 100 % on every person,** so that Y is the height of the feet.

| Layer | Size and place | Keys |
|---|---|---|
| Tam | Scale 32 %, Y 915 | X: 100 at 8.5 → 760 at 10.4 **Linear**, then Hold · 520 at 14.5 · 700 at 18.5 · 520 at 21 and 22 → 860 at 22.2 · 860 at 23.9 → 600 at 24.2 · 620 at 41 |
| Tam, scale | — | 42 % at 18.5, 32 % at 21, both **Hold** |
| Tam, poses | — | stand 8.5 · letter 18.5 · stand 21 · dash 22 · stand 22.3 · hit 23.9 · lie 24.2 · letter 27 · sit 41 |
| Gale | Scale 36 %, X 1400, Y 915 | Poses: stand 14.5 · shout 14.9 · stand 21 · throw 21.8 · stand 22.4 · throw 23.4 · stand 24.4 · sit 41 |
| Gale close | Scale 80 %, X 1100, Y 1330 | Poses: angry 12.5 · surprised 33 · tears 34.5 |
| Gale from behind | Scale 75 %, X 1480, Y 1330 | — |
| Bolt | Scale 60 % | X: 520 at 22.1, 860 at 23.7, both **Hold**. Y: -300 at 22.1 → 640 at 22.3; -300 at 23.7 → 640 at 23.9 |
| Star burst | Scale 50 %, X 960, Y 470 | Shows 6 to 7.5 and 20.2 to 21 |
| Question mark | Scale 40 %, X 1400, Y 470 | Shows from 27 to 28.5 |
| Puff 1 to 4 | Y 760 | X: 520 at 22.3, 860 at 23.9, both **Hold**. Each picture shows for 0.1 s, one after the other, from 22.3 and from 23.9 |
| Words, size 56 | Gale X 1300, Y 270 · Tam X 600, Y 200 · Gale X 560, Y 300 · Tam X 640, Y 300 | In the order of §4 |
| Name labels | Tam X 960, Y 300 · Gale X 560, Y 760 | — |
| Crowd, cake | Crowd Y 860 · Cake scale 45 %, X 960, Y 830 | — |
| Storm town | — | Opacity 100 % at 38.2 → 0 % at 39.2 |
| Black | Full picture | Opacity 0 % at 44.3 → 100 % at the last frame |
| Camera zoom, all **Hold** | X 960, but 1000 from 26 to 28.5 | 100 % at 0 · 150 % at 5.5 · 100 % at 8.5 · 150 % at 26 · 100 % at 28.5 · 130 % at 30 · 170 % at 31.3 · 100 % at 33 |
| Camera Y, all **Hold** | — | 540 at 0 · 700 at 5.5 · 540 at 8.5 · 700 at 26 · 540 at 28.5 |

- **Slide speed:** 18 % of the picture width a second, as measured in the reference.
- **Pop for stickers and labels:** the preset **Pop in**. For the stronger pop of the reference, scale 40 → 130 → 94 → 100 % in half a second.
- **Standing people look frozen today.** Height 100 → 99.2 → 100 % once a second gives a breath with the feet still. It is left out of the first version because it is many keys by hand.
- Labels and words appear only while the camera is at 100 %, because the camera also moves text.

## 7. Timeline, voices, sound and export

**Layers, front to back**

```text
Camera
Fade (black)
Chapter card
Spoken words | Name labels | Question mark, star burst
Rain
Puff 1 | Puff 2 | Puff 3 | Puff 4 | Bolt
Cake | Gale from behind | Gale close | Tam | Gale
Crowd
Backgrounds: card, blurred deck, deck, storm town, sunny town
Audio: Voiceover | Music | SFX
```

One layer can hold several clips. Split a clip at the playhead and delete the part you do not need.

**Voices and length.** Three voices, and a project of exactly 45 seconds:

1. Make the characters Tam and Gale. Make a third one named **Narrator** from any picture, and never put it on the canvas. No screen makes a voice-only character.
2. **AI Studio** → paste the script of §4 → match the three speakers → **continue to the voices**. This also makes the project 45 seconds long.
3. **Choose each voice yourself.** By default the app gives voices in speaking order, and Gale gets the bright woman's voice.
4. Generate the voices, then **leave AI Studio. Do not build the animation there:** its rules use one background for everything.
5. **Voice Library** → untick "Fit scene lengths to the narration" → **Sync to scenes**. Then move each voice to its time in §5.

Steps 2 and 3 were checked with the app's own functions, not in the window. "Import lines" on the Voice Library screen is not enough here: it gives all lines one voice.

**Mouths:** none. The figures have no mouths, as in the reference.

**Sound.** One quiet music track from beginning to end, except shot 10. One effect for each slide, pop, bolt and fall. The app has no control for sound fades, so choose music that starts and ends softly. Use only sound you may publish.

**Export:** Whole project · YouTube 16:9 · 1920 × 1080 · 30 frames a second · H.264 and AAC · High quality · 1,350 frames.

## 8. What was tested, and when it is accepted

**Dry run, 2026-12-25.** The plan above was built in memory with the app's own functions (`5afaca3` plus uncommitted work of another session). Nothing was drawn, and no video was made.

| Check | Result |
|---|---|
| The app's project check | Passed |
| Exactly one place fills the picture | In all 1,350 frames. During the fade of shot 12, two |
| Feet on one line in every pose | Yes, with square pictures |
| Words and labels while the camera is zoomed | Never |
| Spoken words inside the picture | Yes, with an estimated letter width |
| People and stickers inside the picture | Yes, except the first 0.3 s of Tam's entrance at the left edge |
| Lines overlap | No, at 160 words a minute |
| AI Studio accepts the script and the three speakers | Yes: 8 scenes, 45 s, three voices |

**Work by hand today:** 33 pictures, 28 layers, 43 clips and 71 keys, without breathing, voices and sound. A rain loop of three pictures would add 94 clips, so the first version uses one still rain picture. That is what [reference-video.md](reference-video.md) §12 would save.

| # | Accepted when |
|---|---|
| 1 | Every person, thing, label and camera step can still be edited in the project |
| 2 | No finished AI video was used |
| 3 | All 13 shots are there, at the planned times or moved to fit the voices |
| 4 | Tam and Gale look the same in every shot, by your judgement |
| 5 | Pose changes happen on one frame, and nobody floats above or sinks into the floor |
| 6 | The project opens again after a restart with nothing lost |
| 7 | The MP4 passes the checks in [README.md](README.md) §4 |
| 8 | You score the 15 points in [README.md](README.md) §5 |

### Smaller first test: 10 seconds, nine pictures

**Shots 4 to 6 only.** They last exactly 10 seconds, which is the length of a new project, so nothing has to be made longer. Subtract 8.5 from every time.

`bg-town-storm`, `bg-deck`, `bg-deck-blur`, `tam-stand`, `gale-stand`, `gale-shout`, `gale-close-angry`, `label-tam`, `label-gale`

They show a slide, labels, a close-up on a blurred background, a cut, a pose change and words above a speaker: most of the reference's language. **If these ten seconds please you, the style works for you.**

---

## Change history

| Date | Change |
|---|---|
| 2026-12-25 | First version: character guide, prompts, proof of concept and its dry run, for owner review |
| 2026-12-25 | File names corrected: the word `pose` is needed |
