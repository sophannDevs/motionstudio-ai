# UI proposal · A style for prompt animations

Written for the project owner, who approves this proposal before any code. It adds two controls to the Animation prompt screen. It changes nothing under `design/`, and no application code has been changed.

- **Status:** APPROVED by the owner, 2026-12-26, with the plan; recorded as DD-40. Built in DEV-288, approved by the owner, 2026-12-26 · **Date:** 2026-12-26 · **Plan:** [PAPER_PUPPET_PLAN.md](PAPER_PUPPET_PLAN.md) (DEV-288).
- **Source of truth:** SCR-05 and the Animation prompt screen of DD-39 (`app/src/renderer/features/aistudio/PromptStudio.tsx`). Same panel, controls, colours and wording style. DD-39's screen is built and still waits for your approval.

## 1. Where it is

In the panel **Your prompt**, below the text box, in front of today's options. Nothing else on the screen moves.

**Soft film (the first choice):**

```text
┌ Your prompt ──────────────────────────────────────────────────────┐
│ Say in English what happens, in order. …                          │
│ ┌───────────────────────────────────────────────────────────────┐ │
│ │ Wide shot. Mia walks in from the left …                       │ │
│ └───────────────────────────────────────────────────────────────┘ │
│ Style [ Soft film ▾ ]                                             │
│ Gentle zooms, soft movements, all words at the bottom.            │
│ [x] Captions [White ▾]  [x] Mouth movement  [x] Gentle breathing  │
│ 1920×1080 · 30 fps                                                │
└───────────────────────────────────────────────────────────────────┘
```

**Paper puppet:**

```text
│ Style [ Paper puppet ▾ ]                                          │
│ Still camera, quick cuts, words above the person who speaks.      │
│ [x] Captions [White ▾]  [ ] Narrator’s words                      │
│ [x] Mouth movement  [x] Gentle breathing                          │
```

## 2. Behaviour

| Item | Behaviour |
|---|---|
| **Style** | A list with **Soft film** and **Paper puppet,** like the list for the caption colour. The line below it says what the chosen style does |
| **Captions** | As today. In Paper puppet, a visible person's words stand above that person |
| **Narrator's words** | Only shown in Paper puppet. Off at first. When it is on, the narrator's words stand at the bottom. When Captions is off, it is off too, with the reason "Captions are off." |
| **Gentle breathing** | The same option in both styles. In Paper puppet the breath is smaller and in steps |
| Changing the style | Keeps the prompt, corrections and other options. The timeline does not change until **Generate Animation** is pressed |
| Generating again | As today: it replaces the last result, and asks first when you changed the timeline by hand |
| While the animation is being made | The list and the options cannot be changed, as today |
| After closing the project | The style is Soft film again, as the other options go back to their first values |

**When you change the style after an animation was made,** this line appears below the description until you generate again, or go back to the style that was used:

> The animation on the timeline was made with Soft film. Press Generate Animation to use Paper puppet.

## 3. What you see in the picture

```text
Wide shot                              Close-up
┌──────────────────────────────┐       ┌──────────────────────────────┐
│        ░ I have a letter ░   │       │     ░ Is it … for me? ░      │
│        ░ for you!        ░   │       │         .-""""-.             │
│              (••)            │       │        /  •  •  \            │
│   (••)       /||\            │       │        \        /            │
│   /||\        ||             │       │      ---`------'---          │
└──────────────────────────────┘       └──────────────────────────────┘
 ░ = soft patch, so the words can be read on any background
```

- The words appear and go with the voice, with the short fade of today's captions.
- They have the size of today's captions, in at most 24 characters a row, so that they stay near the speaker. Long lines can differ (§4).
- A name above a person ends when that person begins to speak.

## 4. States and messages

| State | What you see |
|---|---|
| The patch picture cannot be saved | Nothing is built: "The soft patch behind the words could not be saved." with the reason |
| A line has no recording | When Captions is on, its words are shown, also the narrator's when Narrator’s words is off. The message of today stays: "One line has no voice: only the words are shown." |
| Words do not fit above somebody | No message. The rows become wider, then the letters smaller. If that is not enough, the words stand at the bottom, as today |
| A prompt without spoken words | Nothing special. The options stay as they are |

No new question, dialog or colour.

## 5. Keyboard and screen readers

- The list and the switch are the app's own controls, reached with Tab in the order shown.
- The list has the name "Style", and its description line is read with it.
- The line about the animation made with another style is a status message, so it is read when it appears.

## 6. Differences from the approved design

| Design | Proposed | Why |
|---|---|---|
| No style choice on the Animation prompt screen (DD-39) | The list **Style** | Two ways of moving and cutting, without losing today's |
| "Look" in Properties means Normal or Shine (DD-38) | The word **Style** | One word must not mean two things |
| Captions at the bottom | Above the speaker, in one style | As in the reference |

## 7. Proposed design decision (recorded as DD-40 on approval)

> **A style for prompt animations.** The Animation prompt screen has a list, **Style**: Soft film (the first choice, as before) or Paper puppet (still camera, quick cuts, small stepped breath, poses that change at once, words above the speaker). In Paper puppet, **Narrator's words** is a switch that is off at first. Changing the style changes nothing until Generate Animation is pressed.

---

## Change history

| Date | Change |
|---|---|
| 2026-12-26 | Created on the owner's request; awaiting approval |
| 2026-12-26 | Approved by the owner with the plan; recorded as DD-40 |
| 2026-12-26 | Built as proposed |
| 2026-12-26 | The result approved by the owner |
