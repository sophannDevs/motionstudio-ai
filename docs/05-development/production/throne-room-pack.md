# Throne room pack: master prompts and "The Last Sunrise"

Written for the project owner, who makes the pictures with AI image tools and gives them to the app. It goes with the findings in [fantasy-video-assessment.md](fantasy-video-assessment.md).

- **Status:** DRAFT for owner review. The proof of concept is not approved · **Date:** 2026-12-25
- **Not tried:** any prompt here with an AI text or image tool, and any step in the running app.
- **Tried:** the script passes the app's script reader. The plan in §8 was built into a valid project in memory by a throwaway builder, not by the app (§9).
- **Original work only.** Do not give a tool frames from the reference video, its title, or the names of its characters.

**F1 to F5 and V1 to V6** are proposed improvements: F in [fantasy-video-assessment.md](fantasy-video-assessment.md) §11, V in [reference-video.md](reference-video.md) §12.

**What to copy:** the script prompt (§1), then your characters (§3), places (§4), things and effects (§5). Save the files with the names in §6.

## 1. Script

### Which format

| Text | Format | Why |
|---|---|---|
| Story, characters, picture list: for you | **Markdown** | Easy to read and correct |
| Dialogue: for today's app | `[Scene: title]` and `Name: line` | The only text AI Studio reads today (`app/src/shared/text/script.ts:70`) |
| Shots, actions, camera, effects: for the app later | **JSON,** the approved [plan format](../tasks/BUILD_FROM_PLAN_PLAN.md) | Strict, so a mistake is refused with a reason instead of guessed. You never have to write it |

One file for everything is not a good idea: a format that is easy for you is too loose for a program, and the other way round.

### Master prompt for a script

Fill in the first six lines. It works with any chat model.

```text
You are a writer and storyboard artist for short 2D cartoon videos. The style is "paper puppet": whole chibi drawings that slide, float and change to another drawing at once. No realistic movement.

CONTENT TYPE: fantasy
LANGUAGE OF THE DIALOGUE: English
LENGTH: 45 seconds
IDEA: A small star-keeper brings a lost sunrise back to a king who has lived in the dark for a hundred years.
CHARACTERS: 2, plus a narrator
PLACES: 1

Rules
- Everything is original. No names, costumes or places from films, games or comics.
- At most 4 people speak. A line has at most 120 characters. Speech runs at about 150 words a minute, and a third of the time has no speech, so 45 seconds hold about 75 words.
- A new shot about every 3 to 4 seconds. Change the size of the shot often: wide, medium, close.
- Show a feeling by changing the drawing, not by describing small movements.
- Use few drawings: at most 6 poses and 3 close-up faces for each person. Use them again.

Give me five parts, with these headings.

PART A. STORY, in Markdown: title; the idea in one sentence; the characters with their personality and how they feel about each other; the world; chapters.

PART B. CHARACTER BIBLE, one table for each character: ID; name; personality; shape and size in heads; face; hair; skin; clothes and armour; things they always carry; five colours as hex codes; which way they look; rules that never change; what must never appear.

PART C. SHOT LIST, one row for each shot: number; title; place; wide, medium or close; who is there and where (left, centre-left, centre-right, right); action; feeling; camera; effect; sound; music; how it starts (cut or fade); seconds.

PART D. SCRIPT FOR THE APP, in a code block, exactly like this and nothing else:
[Scene: The dark hall]
Narrator: One line of speech.

[Scene: The next scene]
Name: One line of speech.

PART E. PICTURE LIST: file name; what it shows; which shots use it. File names use small letters and hyphens. The normal standing picture is name-stand, for example neri-stand. Every other pose is name-pose-word, for example neri-pose-cast. Pictures that play in turn end in -1, -2, -3.

At the end, list everything in the idea that this style cannot show.
```

### Words for each content type

| Type | Add to the prompt |
|---|---|
| Fantasy | One magic rule, and what it costs. One magic thing that changes the place |
| Superhero-inspired, original | A new power, a new costume and a new city. The power has a weakness. No known names or symbols |
| Action, adventure | One goal, three tries, the first two fail. Each hit is a new drawing |
| Khmer folktale | A village, a clever or kind hero, a lesson at the end. Say which tale it follows, or that it is new. **A Khmer reader must check the text** |
| History | Real dates and places with their sources. Mark every invented line. **Check the facts before publishing** |
| Learning | One question, three steps, one answer. A label for each new word |
| Comedy | A plan that goes wrong in the same way twice, and differently the third time. Silent reaction shots |
| Science fiction | One machine and one rule. Screens and labels tell the facts |
| Talk between several people | At most 3 in one shot. Show the speaker close, then the listener's face |

### The example, part D

Checked with the app's own reader on 2026-12-25: accepted, 8 scenes, 8 lines, 3 speakers.

```text
[Scene: The dark hall]
Narrator: For a hundred years, no morning came to the Ash Hall.

[Scene: Neri arrives]
Neri: My king, I have brought your sunrise back.

[Scene: The king]
Varro: Light? In my hall? Nobody dares.

[Scene: The crystal]
Neri: It is only a small one. Look.

[Scene: It is warm]
Varro: It is... warm.

[Scene: The portal]
Neri: Then let me open the sky!

[Scene: Is that the morning?]
Varro: Is that... the morning?

[Scene: Morning]
Narrator: And the old king looked up, and smiled.
```

## 2. Character Bibles

| | **CHAR_001 Neri** | **CHAR_002 King Varro** |
|---|---|---|
| Personality | Small, calm, stubborn. Never raises her voice | Proud and tired. Kind under the noise |
| Feels about the other | Is sorry for him | Thinks she is a trick |
| Shape | About two and a half heads tall, large round head | The same in heads, but wide and heavy |
| Face, skin | Black oval eyes, no nose; warm dark brown skin | Heavy grey eyebrows, black eyes; tan skin |
| Hair | Short copper-orange curls | Large charcoal beard in one point |
| Clothes | Cream tunic, teal sash with small stars, brown boots | Slate-blue robe, ash-grey fur collar, round iron shoulder plates |
| Always carries | A small brass lantern on the back | A crown of dead branches |
| Colours | `#865840` `#D6702C` `#EEDEBE` `#1E8C8C` `#D6A842` | `#D6B08C` `#42404A` `#466088` `#A8A8AC` `#785636` |
| Looks | Right, always | Left, always |
| Never changes | Lantern, sash, curls, head size | Crown, beard shape, two plates, head size |
| Must not appear | Long hair, hat, weapon, wings | Gold crown, red cape, sword, white hair |
| Pictures | 6 poses | 5 poses and 3 close-ups |

**Why "always looks right":** the app cannot mirror a picture yet (V6 in [reference-video.md](reference-video.md) §12).

For your own people, copy the table's first column and fill in one column for each.

## 3. Character prompts

Replace `[S]`, `[N]`, `[V]` and `[BG]` with the whole block. `[N]` is the character you are drawing.

**S. Style**

```text
Cute cartoon sticker style. Small chibi body about two and a half heads tall, very large round head, simple black oval eyes, no nose. Thick dark outline, thin even white border around the whole figure like a paper sticker. Detailed costume, flat colours with one soft shadow tone and small highlights. Original character. No text, no watermark.
```

**N. Neri**

```text
Neri, a small young star-keeper. Warm dark brown skin, short copper-orange curls, a cream tunic with a teal sash that has small stars on it, brown boots, a small brass lantern on the back.
```

**V. King Varro**

```text
King Varro, a wide, heavy old king. Tan skin, heavy grey eyebrows, a large charcoal beard that ends in one point, a crown made of dead branches, a slate-blue robe with an ash-grey fur collar, round iron shoulder plates, dark boots.
```

**BG. Plain background**

```text
Plain flat bright green background, one colour only, no shadow on the ground. Square picture.
```

**X. Must not appear.** Some tools have a box for this. In others, add it as "Do not draw: …".

```text
extra arms, extra fingers, two characters, different clothes, realistic skin, 3D render, photo, text, letters, watermark, frame, cropped feet, shadow on the ground, painted checkerboard
```

**1. Main picture.** Repeat it until you like it, then never change it.

```text
[S] Full body of one character: [N] Three-quarter view, looking to the right. Standing calmly, arms down. The whole figure is visible with space around it, feet near the bottom of the picture. [BG]
```

**2. Every other pose**

```text
Use the attached picture as the exact reference for the face, hair, clothes, colours, line thickness and head size. [S] [N] The same character, <WORDS FROM THE TABLE>. Looking to the right. The lowest point of the figure is at the same height as the feet in the reference. [BG]
```

| Pose | Words | Pose | Words |
|---|---|---|---|
| Idle | standing, weight on one leg, breathing out | Attack | one arm swinging forward, body leaning in, short speed lines |
| Walk 1 | walking, right leg in front, left arm in front | Defend | knees bent, both forearms crossed in front of the face |
| Walk 2 | walking, left leg in front, right arm in front | Cast magic | both hands raised high, palms open, clothes blowing up |
| Run | running, body stretched forward, both feet off the ground | Fly | floating, legs together behind, clothes blowing back |
| Jump | in the air, knees up, arms up | Fall | thrown backwards, arms and legs spread, eyes shut tight |
| Sit | sitting on the ground, legs forward | Land | crouching on one knee, one hand on the ground |
| Stand | the main picture | Defeated | lying on the back, arms spread, dizzy eyes |
| Talk | one hand open in front, mouth open | Point | one arm straight to the right, finger out |
| Listen | head tilted, hands together, mouth closed | Wave | one hand high, palm open |
| Think | one hand on the chin, looking up | Offer | both hands held out, palms up |

**3. Views**

```text
Use the attached picture as the exact reference. [S] [N] The same character, full body, seen <VIEW>. Same clothes, colours, head size and height. [BG]
```

Views: *from the front · from behind · from the left side · from the right side · in three-quarter view from the front · in three-quarter view from behind*. For a **portrait**, write "from the head to the waist, large and with more detail". For your style you need three-quarter front, and one from behind only for over-the-shoulder shots.

**4. Close-up**

```text
Use the attached picture as the exact reference. [S] [V] Draw the same character from the head to the waist, larger and with more detail, in three-quarter view, looking to the left. Calm face. [BG]
```

**5. Faces** (edit the close-up; one picture for each)

```text
Edit the attached picture. Change only the eyes, eyebrows and mouth: <FACE>. Keep the head, hair, clothes, colours, size and background exactly the same.
```

| Face | Words | Face | Words |
|---|---|---|---|
| Neutral | calm, mouth closed | Determined | eyebrows low and straight, eyes narrow |
| Happy | eyes open and bright, small smile | Smiling | closed happy eyes, wide smile |
| Sad | eyebrows up in the middle, mouth down | Laughing | eyes shut in two curves, mouth wide open |
| Angry | eyebrows low in the middle, teeth | Talking | mouth half open |
| Surprised | eyes very wide, eyebrows high, small round mouth | Eyes closed | two short curved lines |
| Confused | one eyebrow up, mouth to one side | Afraid | wide eyes with tiny pupils, wavy mouth |

**6. Repair a picture that changed**

```text
Compare the two attached pictures. The first is correct. Correct the second so that the head size, hair, clothes, colours, outline and white border match the first. Keep the pose of the second.
```

**7. Separate body parts.** **Not needed for this style.** If you want joints for one person, use prompt K in [paper-puppet-pack.md](paper-puppet-pack.md) §3 or the cutting guide in [storybook-pack.md](storybook-pack.md) §1. Cutting one good picture in the app works better than asking a tool for parts.

### Keep the character the same

**The same words or the same seed do not promise the same character.** What helps, most important first:

1. **Give the main picture as a reference** to every request. Never make pose 4 from pose 3.
2. Choose a tool that accepts references. Tools checked on 2026-12-25 are in [fantasy-video-assessment.md](fantasy-video-assessment.md) §10.
3. Paste the same `[S]` and `[N]` blocks every time, and change one thing in each request.
4. Put each result beside the main picture and check: head size, hair, lantern or crown, sash or plates, colours, line thickness. Throw away what differs.
5. Save the prompt, the tool and the date with the picture.

### One picture, a series, or joints?

| Use | For | In the app |
|---|---|---|
| **One picture for each pose** | Talk, offer, cast, hit, fall, sit | The main method. Works today by hand, later from a plan |
| **Two pictures in turn** | Walking | DEV-262, approved, not built |
| **3 or 4 pictures in turn** | Fire, smoke, dust, sparks | The engine can play them for things, not for people; no screen offers it yet (V3). A moving cape would need pose changes in turn |
| **A sprite sheet** | — | **Not supported.** Ask for separate files, or cut the sheet |
| **Joints** | A wave that must be smooth | Works, but you cut the parts by hand. Hardly needed here |

## 4. Places

### Layers

Ask for them only when the camera moves or somebody walks behind something. **For most shots one finished picture is enough,** and that is also what the reference shows.

| Layer | File | Transparent? | Moves |
|---|---|---|---|
| 1 Sky | `hall-sky` | No | Slowest |
| 2 Far | `hall-far` | Yes | Slow |
| 3 Main | `hall` | No, or windows open | With the camera |
| 4 Middle things | `hall-pillars` | Yes | With the camera |
| 5 Ground | part of `hall` | — | People stand here: the same line in every picture |
| 6 Front | `hall-front` | Yes | Fastest. A dark, simple shape |
| 7 Air | `dust-1` … `dust-4` | Yes | A loop |
| 8 Light | `sun-rays`, `glow` | Yes, bright shapes only | Fades in and out |

Moving layers at different speeds is done **by hand** today, one layer at a time.

**8. A place**

```text
Painted 2D cartoon background, more detail than the characters, soft edges, no outlines. <PLACE>. Seen straight from the front, eye level. Flat empty ground across the whole picture, its line at 84 percent of the height. Light from <DIRECTION>. Colours: <THREE COLOURS>. Wide picture, 1920 by 1080. No people, no text.
```

**9. One layer of it**

```text
Edit the attached picture. Keep only <the pillars in front / the far mountains / the sky>, at exactly the same place and size. Make everything else plain flat bright green.
```

**10. The same place from another side**

```text
Use the attached picture as the exact reference for the walls, windows, materials, colours and light. Draw the same place <seen from the throne towards the door / closer, only the wall behind the throne / from a low position looking up>. Same style. No people, no text.
```

| Place | Words | Place | Words |
|---|---|---|---|
| Fantasy castle | courtyard with crooked towers, banners, a stone bridge | Mountains | a path along a cliff, clouds below |
| Throne room | see below | Battlefield | broken wagons, flags, smoke far away |
| Ancient temple | mossy stone steps, tree roots over the walls | Cambodian village | wooden houses on stilts, sugar palms, a red earth road, a rice field |
| Medieval village | crooked houses, a well, wet stones | Historical place | name the place and the year; compare it with real photos |
| Future city | round towers, flying trams, evening light | Room | one window, a table, warm lamp light |
| Laboratory | glass tubes, screens without text, cables | Magic dimension | floating islands, two moons, a purple sky |
| Space | a small ship's window, stars, one large planet | Forest | tall trunks, light between leaves, ferns in front |

**The throne room, night**

```text
Painted 2D cartoon background, more detail than the characters, soft edges, no outlines. A large old throne room at night: tall round-topped windows with dark blue glass, grey stone pillars, a throne of dead branches on three low steps at the right side, two empty iron torch stands. Seen straight from the front, eye level. Flat empty stone floor across the whole picture, its line at 84 percent of the height. Cold moonlight. Colours: dark blue, slate grey, a little brown. Wide picture, 1920 by 1080. No people, no fire, no text.
```

**The same room, morning**

```text
Edit the attached picture. The same room, the same view, every window, pillar and stone in the same place, now at sunrise: golden light in the windows, warm orange walls. Change nothing else.
```

**The blurred copy** (free; tried on 2026-12-25 on Windows with a test picture)

```bash
ffmpeg -i hall.png -vf gblur=sigma=14 hall-blur.png
```

## 5. Things and effects

**11. A thing** (furniture, book, weapon, vehicle, treasure, door, tree, rock, building, machine)

```text
[S] One <THING>, seen from the front, large in the picture. Single object. [BG]
```

**12. A series of pictures**

```text
[S] Four drawings of the same <flame / smoke puff / burst of sparks>, side by side with space between them, the same size and the same lowest point. <From small and thick to large and thin. / Four moments of the same flame, moving a little to the left and right.> [BG]
```

Cut the four drawings into four files of the same size.

**13. The portal**

```text
[S] A magic portal: a wide flat oval ring of blue light with a white inner edge. Inside the ring, a golden morning sky with small clouds and a low sun. Seen from slightly below. Nothing outside the ring. [BG]
```

**14. The crystal**

```text
[S] One small golden crystal, five sides, light in the middle, seen from the front. No glow around it. [BG]
```

**No glow in the picture** is important: a glow painted on green leaves a green edge. Make the glow as its own picture.

### Drawn outside, or made by the app?

| Effect | Best way | Needs |
|---|---|---|
| Fire, smoke, dust, sparks, flying particles | Series of 3 or 4 pictures | V3 |
| Glow, aura, light of a torch or crystal | One soft round picture with Screen blending, changing in size or strength | F1. No drawing needed: see the command below |
| Portal, magic circle, energy ball, crystal | One picture; the app makes it grow, turn and float | F1 |
| Lightning, beam | One or two pictures, shown for 0.1 to 0.3 s, with a flash | Plan action `show` |
| Explosion | Series of 4 to 6 pictures, a flash and a shake | V3, F1 |
| Shockwave, impact | One ring picture that grows and fades, or a star burst | F1 |
| Teleport | Flash, change of place, puff | Plan actions |
| Screen flash | One white picture that fades in 0.2 s | F1 |
| Hundreds of particles, bending air | Calculated by the app | F5. **Not needed for this scene** |

**Glow without an image tool** (free; tried on 2026-12-25 on Windows). Change `r`, `g` and `b` for another colour, for example 70, 150, 255 for blue.

```bash
ffmpeg -f lavfi -i "color=c=black:s=400x400,format=rgba,geq=r=255:g=196:b=70:a='255*pow(max(0,1-hypot(X-200,Y-200)/200),1.6)'" -frames:v 1 glow.png
```

**The soft portal** (the first moment, before it becomes sharp)

```bash
ffmpeg -i portal.png -vf "format=rgba,gblur=sigma=26:planes=15" -frames:v 1 portal-soft.png
```

**Give a glow only bright shapes.** Screen blending removes the dark parts, so the portal itself must stay a normal picture.

**Ready-made, free:** Kenney's particle and smoke packs are CC0, which allows YouTube videos. Read in search results only; their pages did not open ([fantasy-video-assessment.md](fantasy-video-assessment.md) §10).

## 6. Files

### Folder

The app takes the pictures and sounds **directly inside one folder.** It counts folders inside it but does not open them (`app/src/main/project/importFolder.ts:33`), and it does not read `character.json` or `script.md`. So:

```text
last-sunrise/
  app/          all files for the app, in one flat folder: import this one
  reference/    main pictures, character sheets, rejected versions
  text/         story, Character Bible, prompts, script, plan
```

Your proposed structure with `CHAR_001/poses/` and so on is a good archive. The app does not open inner folders, and you approved that rule (ASSET-05, criterion 5). With the names below, one flat folder does the same job. PNG, JPG, WebP, WAV, MP3, OGG and FLAC are accepted; up to 500 files, 256 MB for a picture.

### Names

| Kind | Name | Why |
|---|---|---|
| Normal picture | `neri-stand` | **Must begin with "stand".** Tested: with `neri-pose-stand`, the app made "cast" the normal picture, because it comes first in the alphabet |
| Other poses | `neri-pose-cast` | **Write the word `pose`.** The words for poses that the app knows are pose, walk, run, sit, stand, jump, wave, point, dance, sleep and kneel. Tested: `neri-cast` is set to Skip, `neri-pose-cast` is recognised |
| Close-up | `varro-close-pose-calm` | A character of its own, "Varro close". **Sort these before King Varro.** Tested: once "Varro" exists, the app takes them for his and skips them |
| Not as a pose | `varro-surprised` | Becomes a **facial expression**. For a whole body, write `varro-pose-surprised` |
| Series | `torch-1`, `torch-2` | Played in turn. The same size, no number missing |
| Place, thing, sound | `hall`, `crystal`, `portal-open` | Any clear word |

### Checklist for "The Last Sunrise"

| Group | Files | How many | Made with |
|---|---|---|---|
| Neri | `neri-stand`; `neri-pose-` walk-1, walk-2, offer, cast, talk | 6 | AI tool |
| Varro | `varro-stand`; `varro-pose-` talk, surprised, fall, sit | 5 | AI tool |
| Varro, close | `varro-close-pose-` calm, surprised, tears | 3 | AI tool |
| Places | hall, hall-dawn | 2 | AI tool |
| Things | crystal, portal | 2 | AI tool |
| Series | torch-1 to 4, puff-1 to 4 | 8 | AI tool |
| Blurred copies | hall-blur, portal-soft | 2 | Commands above |
| Light | glow, glow-blue, aura, sun-rays | 4 | Command above; the rays in a drawing program |
| Air | dust-1 to 4, sparks-1 to 4 | 8 | A free pack or a drawing program |
| Labels | label-neri, label-varro | 2 | A drawing program; AI tools often spell badly |
| **Pictures** | | **42** | **26 with an AI tool, 16 without** |
| Sounds | hall-music, footsteps, magic-hum, portal-open, impact | 5 | Free libraries, with the licence saved |

`varro-pose-talk` is not used by the plan below; leave it out if you want one picture less. All poses and close-ups are square and the same size, with the feet on the same line.

## 7. Storyboard and prompts

| # | Shot | Seconds | Picture | Moves | Effect | Sound |
|---|---|---|---|---|---|---|
| 1 | The dark hall | 0.0–4.3 | Wide. The king alone, right | Slow zoom in | Torches, dust | Narrator, music |
| 2 | Neri arrives | 4.3–11.3 | Wide. She walks in to centre-left | Walk; name pops | Torches, dust | Footsteps, Neri |
| 3 | The king | 11.3–14.0 | Close-up on the blurred hall | Slow zoom in; name fades in | Red aura | Varro |
| 4 | The crystal | 14.0–17.4 | Wide. Crystal between them | Crystal pops, floats, sways | Glow grows; sparks | Hum, Neri |
| 5 | It is warm | 17.4–18.9 | Close-up, surprised | Slow zoom in | — | Varro |
| 6 | The portal | 18.9–24.8 | Wide. Portal above the king | He is surprised, falls, sits | Blur to sharp, growing; blue glow; sparks; puff; shake | Open, impact, Neri |
| 7 | Is that the morning? | 24.8–26.9 | Close-up, tears | Still | — | Varro |
| 8 | Morning | 26.9–31.9 | Wide. The hall in gold | Slow zoom out; fade through black | Sun rays grow | Narrator |

Seconds come from the dry run, with speech counted at 160 words a minute. Real voices will change them.

**Prompts for the scene, as you would type them.** Today the app cannot use them. They are ready for the planner (Steps 3 and 4 of the [earlier roadmap](prompt-to-animation-assessment.md)).

```text
1. Wide shot of the dark hall. King Varro stands at the right. Torches burn, dust floats. Zoom in slowly while the narrator speaks.
2. Neri walks in from the left and stops at centre-left. Footsteps. Her name pops up above her. She talks to the king.
3. Close-up of the king on the blurred hall, with a red aura behind him. His name appears at the left. He is angry.
4. Neri holds out both hands. A golden crystal appears between them, floats and turns a little, and its light grows.
5. Close-up: the king is surprised.
6. Neri raises both hands. A blue portal opens above the king, first blurred, then sharp. He looks up, falls backwards and sits on the floor. The camera shakes when he lands.
7. Close-up: the king has tears in his eyes.
8. Fade to the same hall at sunrise. Sun rays grow. Zoom out slowly.
```

## 8. The plan

This is the exact plan that was built (§9), in the approved format: 8 shots, 60 actions. You do not have to read it.

<details>
<summary>Show the plan</summary>

```json
{
  "planVersion": 1, "title": "The Last Sunrise", "music": "hall-music",
  "people": [{ "name": "Narrator", "size": "voice" }, { "name": "Neri", "size": "child" }, { "name": "Varro", "size": "full" }, { "name": "Varro close", "size": "bust", "drawingOf": "Varro" }],
  "shots": [
    { "title": "The dark hall", "place": "hall", "framing": "wide", "focus": "all", "move": "zoomIn", "transition": "cut", "beats": [
      { "do": "show", "picture": "torch", "at": "left", "level": "floor", "size": "medium", "enter": "cut", "lasts": "shot", "depth": "behind", "start": "with" },
      { "do": "show", "picture": "torch", "at": "centreRight", "level": "floor", "size": "medium", "enter": "cut", "lasts": "shot", "depth": "behind", "start": "with" },
      { "do": "show", "picture": "dust", "at": "centre", "level": "middle", "size": "full", "enter": "cut", "lasts": "shot", "depth": "front", "start": "with" },
      { "do": "stand", "who": "Varro", "at": "right", "start": "with" },
      { "do": "say", "who": "Narrator", "line": "For a hundred years, no morning came to the Ash Hall.", "start": "after" }
    ] },
    { "title": "Neri arrives", "place": "hall", "framing": "wide", "focus": "all", "move": "none", "transition": "cut", "beats": [
      { "do": "show", "picture": "torch", "at": "left", "level": "floor", "size": "medium", "enter": "cut", "lasts": "shot", "depth": "behind", "start": "with" },
      { "do": "show", "picture": "torch", "at": "centreRight", "level": "floor", "size": "medium", "enter": "cut", "lasts": "shot", "depth": "behind", "start": "with" },
      { "do": "show", "picture": "dust", "at": "centre", "level": "middle", "size": "full", "enter": "cut", "lasts": "shot", "depth": "front", "start": "with" },
      { "do": "stand", "who": "Varro", "at": "right", "start": "with" },
      { "do": "sound", "name": "footsteps", "start": "with" },
      { "do": "walkTo", "who": "Neri", "to": "centreLeft", "speed": "normal", "start": "with" },
      { "do": "show", "picture": "label-neri", "level": "middle", "size": "small", "enter": "pop", "lasts": "short", "depth": "front", "on": "Neri", "start": "after" },
      { "do": "pose", "who": "Neri", "name": "neri-pose-talk", "start": "after" },
      { "do": "say", "who": "Neri", "line": "My king, I have brought your sunrise back.", "start": "with" }
    ] },
    { "title": "The king", "place": "hall-blur", "framing": "wide", "focus": "all", "move": "zoomIn", "transition": "cut", "beats": [
      { "do": "show", "picture": "aura", "at": "centreRight", "level": "middle", "size": "large", "enter": "cut", "lasts": "shot", "depth": "behind", "start": "with" },
      { "do": "stand", "who": "Varro close", "at": "centreRight", "start": "with" },
      { "do": "show", "picture": "label-varro", "at": "left", "level": "middle", "size": "small", "enter": "fade", "lasts": "shot", "depth": "front", "start": "with" },
      { "do": "say", "who": "Varro", "line": "Light? In my hall? Nobody dares.", "start": "after" }
    ] },
    { "title": "The crystal", "place": "hall", "framing": "wide", "focus": "all", "move": "none", "transition": "cut", "beats": [
      { "do": "show", "picture": "torch", "at": "left", "level": "floor", "size": "medium", "enter": "cut", "lasts": "shot", "depth": "behind", "start": "with" },
      { "do": "show", "picture": "torch", "at": "centreRight", "level": "floor", "size": "medium", "enter": "cut", "lasts": "shot", "depth": "behind", "start": "with" },
      { "do": "show", "picture": "dust", "at": "centre", "level": "middle", "size": "full", "enter": "cut", "lasts": "shot", "depth": "front", "start": "with" },
      { "do": "stand", "who": "Neri", "at": "centreLeft", "start": "with" },
      { "do": "stand", "who": "Varro", "at": "right", "start": "with" },
      { "do": "pose", "who": "Neri", "name": "neri-pose-offer", "start": "with" },
      { "do": "sound", "name": "magic-hum", "start": "with" },
      { "do": "show", "picture": "glow", "at": "centre", "level": "middle", "size": "large", "enter": "fade", "lasts": "shot", "depth": "front", "start": "with" },
      { "do": "show", "picture": "crystal", "at": "centre", "level": "middle", "size": "small", "enter": "pop", "lasts": "shot", "depth": "front", "start": "with" },
      { "do": "show", "picture": "sparks", "at": "centre", "level": "middle", "size": "medium", "enter": "cut", "lasts": "shot", "depth": "front", "start": "with" },
      { "do": "say", "who": "Neri", "line": "It is only a small one. Look.", "start": "after" }
    ] },
    { "title": "It is warm", "place": "hall-blur", "framing": "wide", "focus": "all", "move": "zoomIn", "transition": "cut", "beats": [
      { "do": "stand", "who": "Varro close", "at": "centreRight", "start": "with" },
      { "do": "pose", "who": "Varro close", "name": "varro-close-pose-surprised", "start": "after" },
      { "do": "say", "who": "Varro", "line": "It is... warm.", "start": "with" }
    ] },
    { "title": "The portal", "place": "hall", "framing": "wide", "focus": "all", "move": "none", "transition": "cut", "beats": [
      { "do": "show", "picture": "torch", "at": "left", "level": "floor", "size": "medium", "enter": "cut", "lasts": "shot", "depth": "behind", "start": "with" },
      { "do": "show", "picture": "torch", "at": "centreRight", "level": "floor", "size": "medium", "enter": "cut", "lasts": "shot", "depth": "behind", "start": "with" },
      { "do": "show", "picture": "dust", "at": "centre", "level": "middle", "size": "full", "enter": "cut", "lasts": "shot", "depth": "front", "start": "with" },
      { "do": "stand", "who": "Neri", "at": "centreLeft", "start": "with" },
      { "do": "stand", "who": "Varro", "at": "right", "start": "with" },
      { "do": "pose", "who": "Neri", "name": "neri-pose-cast", "start": "with" },
      { "do": "say", "who": "Neri", "line": "Then let me open the sky!", "start": "with" },
      { "do": "sound", "name": "portal-open", "start": "after" },
      { "do": "show", "picture": "portal-soft", "at": "right", "level": "top", "size": "medium", "enter": "fade", "lasts": "short", "depth": "behind", "start": "with" },
      { "do": "show", "picture": "glow-blue", "at": "right", "level": "top", "size": "large", "enter": "fade", "lasts": "shot", "depth": "behind", "start": "with" },
      { "do": "show", "picture": "portal", "at": "right", "level": "top", "size": "medium", "enter": "fade", "lasts": "shot", "depth": "behind", "start": "after" },
      { "do": "show", "picture": "sparks", "at": "right", "level": "middle", "size": "large", "enter": "cut", "lasts": "shot", "depth": "front", "start": "with" },
      { "do": "pose", "who": "Varro", "name": "varro-pose-surprised", "start": "with" },
      { "do": "pause", "length": "short", "start": "after" },
      { "do": "pose", "who": "Varro", "name": "varro-pose-fall", "start": "after" },
      { "do": "sound", "name": "impact", "start": "with" },
      { "do": "show", "picture": "puff", "at": "right", "level": "floor", "size": "medium", "enter": "cut", "lasts": "once", "depth": "front", "start": "with" },
      { "do": "pose", "who": "Varro", "name": "varro-pose-sit", "start": "after" },
      { "do": "pause", "length": "long", "start": "after" }
    ] },
    { "title": "Is that the morning?", "place": "hall-blur", "framing": "wide", "focus": "all", "move": "none", "transition": "cut", "beats": [
      { "do": "stand", "who": "Varro close", "at": "centreRight", "start": "with" },
      { "do": "pose", "who": "Varro close", "name": "varro-close-pose-tears", "start": "with" },
      { "do": "say", "who": "Varro", "line": "Is that... the morning?", "start": "with" },
      { "do": "pause", "length": "short", "start": "after" }
    ] },
    { "title": "Morning", "place": "hall-dawn", "framing": "wide", "focus": "all", "move": "zoomOut", "transition": "fade", "beats": [
      { "do": "show", "picture": "sun-rays", "at": "centre", "level": "middle", "size": "full", "enter": "fade", "lasts": "shot", "depth": "front", "start": "with" },
      { "do": "stand", "who": "Neri", "at": "centreLeft", "start": "with" },
      { "do": "stand", "who": "Varro", "at": "right", "start": "with" },
      { "do": "say", "who": "Narrator", "line": "And the old king looked up, and smiled.", "start": "after" },
      { "do": "pause", "length": "long", "start": "after" }
    ] }
  ],
  "missing": [
    { "what": "Camera shake when the king falls", "why": "The format has no such action." },
    { "what": "Glow that grows and pulses", "why": "The format shows a picture without changing it." }
  ]
}
```

</details>

**The timeline it gave**

| Rows | How many | What is on them |
|---|---|---|
| Captions | 8 | One for each line |
| Fade | 1 | A black picture, shown only before "Morning" |
| Shown pictures | 14 | Torches, dust, crystal, glow, portal, sparks, puff, labels, rays |
| People | 3 | Neri, Varro, Varro close |
| Places | 3 | hall, hall-blur, hall-dawn |
| Scene group, camera | 2 | The zooms are on the group, so captions stay still |
| Sound | 3 tracks | Music, and two for effects because two sounds overlap |

31.8 seconds, 8 scenes, 233 keys and 728 clips. **690 of the clips are single pictures of the torches, dust, sparks and puff.** That is a lot for the timeline screen and must be measured (V3).

## 9. What was tried, and what is still by hand

**Dry run on 2026-12-25, in memory.** The plan was written by me, not by a model. A throwaway builder turned it into a project with the app's own commands. The app was not opened, no app code was changed, and no key was placed by hand.

| Check | The approved format | With the additions of F1 |
|---|---|---|
| The app's project check | Valid | Valid |
| Length, layers, keys | 31.8 s, 31, 233 | 31.9 s, 31, 633 |
| Every asked pose shows on its frame | 8 of 8 | 8 of 8 |
| One place fills the picture in every frame | Yes | Yes. **Without a 4 % closer view, the shake showed the edge of the hall in 14 frames** |
| Feet on the floor in every frame | Yes, with square stand-in pictures | Yes |
| Build time on this PC | 0.07 s | 0.03 s |
| Shake during a slow zoom (a separate test) | — | On the zooming group, the king ended 24 pixels off. With a second group around it: 0 |

**Built again with the words of revision 2** ([BUILD_FROM_PLAN_PLAN.md](../tasks/BUILD_FROM_PLAN_PLAN.md), not approved yet): 50 actions instead of 60, 32.6 s, 33 layers, 492 keys, valid. The torches and dust are written once, for the hall. The plan in §8 is still the approved format.

**The preview clip.** I drew the second version with simple stand-in pictures made by a script, to see the timing and composition. It has no sound, and **the app did not make it.** It is not proof that the app can make this video.

**What looking at it showed**

1. A torch directly behind a person disappears. The builder should keep loops away from the places where people stand, or warn.
2. White captions without an outline are hard to read over light clothes in a close-up. Today you can only choose dark ones. An outline is not planned: it needs new text settings.
3. Glow with Screen blending removes the dark parts of a picture. So the glow must be its own picture.
4. The same three decorations had to be repeated in each of the four hall shots: 12 of 60 actions. A place should be able to keep its own torches and dust (F1).

**Still by hand, or missing, to make this video in the app today**

| Step | Today |
|---|---|
| Make the 42 pictures and 5 sounds | You, outside the app. This stays so |
| Import, clear backgrounds, sort the poses | The app helps: DEV-240 to DEV-242, waiting for your Mac tests |
| Eight shots in three versions of the place | By hand. No screen adds a scene or sets its length (KI-45) |
| Poses at the right moment | By hand, one key each |
| Torches, dust, sparks, puff in turn | **Not possible in a practical way.** No screen offers it |
| Glow with Screen blending | **Not possible.** No screen sets it |
| Growing, floating, swaying, fading | By hand with presets and keys |
| Camera shake | Only by grouping all layers and using Shake on the group |
| Names with an outline | A picture you make |
| Sounds at the right moment, quieter music | By hand; no fades |

**Accepted when** you give the app the 42 pictures, the 5 sounds and one text, press Build, and the MP4 shows all eight shots with no key placed by hand. You judge whether it looks good.

## Change history

| Date | Change |
|---|---|
| 2026-12-25 | First version, for owner review |
| 2026-12-25 | §9: the story built again with the words of revision 2 |
