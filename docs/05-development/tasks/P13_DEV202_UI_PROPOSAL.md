# UI proposal · script to animation, reduced AI Studio (DEV-202, STORY-05)

Written for the project owner, who approves this proposal before any code. It builds a cut-down version of the approved AI Studio screen. It changes nothing under `design/`, and no application code has been changed.

- **Status:** APPROVED by the owner, 2026-12-22, with the recommended answer to each question in §6 · **Date:** 2026-12-22 · **Task:** [DEV-202](DEV-202.md) · **Plan:** [P13_SLICE1_PLAN.md](P13_SLICE1_PLAN.md).
- **Source of truth:** SCR-05, `design/docs/SCREEN_INVENTORY.md:287-330`; screenshots `design/screenshots/1440x900/05-aistudio.png` and `aistudio-asset-mapping.png`.
- **Reviewed by:** no agent.

## 1. Shape

Same shell as the design: header, workflow bar (step 4), step row, one scrolling area, footer with "Step N of 4", Back and one primary button. Same controls and colour tokens as the rest of the app.

Header: `AI Studio` · project chip · "Script to animation" · a pill **"Rule-based · no AI model"** · Editor button.

Entry points that become active: the **AI Studio** sidebar item and workflow step 4. Home's "Create with AI" and "Create with AI prompt" stay disabled, because no AI is involved.

## 2. The four steps

### Step 1 · Content

```text
┌ Paste or open a finished script ──────────── [Open text file] ┐ ┌ Output ────────────┐
│ Write dialogue as "Name: line" and scenes in [brackets]      │ │ Language  Khmer    │
│ ┌──────────────────────────────────────────────────────────┐ │ │ Format    16:9 ·   │
│ │ [Scene: ថ្នាក់រៀន]                                         │ │ │ 1920×1080 · 30 fps │
│ │ Alex: សួស្តី!                                               │ │ └────────────────────┘
│ │ Mia: សួស្តី Alex!                                           │ │
│ └──────────────────────────────────────────────────────────┘ │
│ 2 speakers (Alex, Mia) · 2 lines · 1 scene                    │
└──────────────────────────────────────────────────────────────┘
                                                        [Match characters]
```

- A row that cannot be read is named under the box, and the button is disabled with that reason.
- An empty project offers the sample cast (a button or a ready-made project, settled in DEV-202).

### Step 2 · Asset mapping

```text
Characters                              Background
  Alex  [Alex ▾]   Ready                  [classroom ▾]
  Mia   [Mia  ▾]   Ready · 1 warning      Scaled to fill the frame
  [Open Character Library]

Dialogue assignment · who speaks each line
  1 [Alex ▾] សួស្តី!      2 [Mia ▾] សួស្តី Alex!
                                                   [Back] [Continue to voices]
```

- A speaker whose name equals a character's name is matched automatically.
- Blocked: a speaker with no character, a character not ready, two speakers on one character, no background. Each shows its reason.

### Step 3 · Voices

```text
Voice engine: VoxCPM2 · ready · mps
  Alex   [preset ▾]  seed [ 1 ]
  Mia    [preset ▾]  seed [ 2 ]
  1  Alex  សួស្តី!        Ready · 1.8 s   [Play] [Regenerate]
  2  Mia   សួស្តី Alex!   Generating part 1 of 1…
Quality is not rated by native listeners; listen to every line.
                                        [Stop generating] [Back] [Review]
```

- Pressing **Continue to voices** saves the scenes, lines and speakers in the project. If the project already has voiceover lines, it asks before replacing them.
- "Review" is enabled when every line has up-to-date audio.
- **Added 2026-12-23, at the owner's request:** a speaker with two or more lines can have a voice reference. "Use as voice reference" on a line makes that speaker's other lines copy it, and they show Changed until generated again. The speaker's row names the reference line and has Clear.

### Step 4 · Review and apply

```text
Scene 1 · ថ្នាក់រៀន · 6.2 s · full view     Alex, Mia · 2 captions · mouths
Scene 2 · …        · 5.8 s · 1.15× closer  …
Options:  [x] Captions  (White | Dark)   [x] Camera cuts   [x] Mouth movement
Not included: expressions, gestures, walking, real lip sync.
                                                     [Back] [Apply to project]
```

- The summary comes from a dry run on a copy. Nothing changes until Apply.
- After Apply: a success message with Undo, and **Open in editor**.

## 3. States

| State | What you see |
|---|---|
| No project open | The empty state used elsewhere, with "Go to Home" |
| Project already has layers besides the camera | Steps 1 and 2 work; **Continue to voices** is disabled: "This project already has content on the timeline. Use an empty timeline, or remove it first." Nothing in the project changes |
| Voice engine unavailable (installed app) | Steps 1 and 2 work; step 3 shows the engine's reason |
| Generating | Per-line progress; Stop |
| A line failed | The error on its row, with Regenerate |
| Applied | Success, Undo, Open in editor; Apply and script changes disabled until undone |

Unsaved script text asks "Leave AI Studio?" with **Stay** focused, as in the design. Saved lines and audio are in the project, so returning resumes from them.

## 4. Differences from the approved design

| Design | Proposed | Why |
|---|---|---|
| Six steps | Four: Content, Asset mapping, Voices, Review and apply | No AI storyboard; review and generate are one step |
| Script, Prompt and Topic modes | Script only | The others need a model |
| Audience, duration, animation style | Left out | They would have no effect |
| Objects panel, upload in the picker | Left out | Objects are added in the editor; images are imported in the Library |
| 6 voice profiles, emotion, speed, pronunciation | A preset, a seed and (since 2026-12-23) a voice reference per speaker | What the voice engine screen supports today |
| Voices generated in the last step | Generated in step 3 | Scene lengths come from the real audio |
| Model pill and "Simulated" pill | "Rule-based · no AI model" | True to what runs |
| Pause, resume, cancel of a project generation | Not needed | Apply is immediate and can be undone |

## 5. Proposed design decision (recorded as DD-32 on approval)

> **A reduced AI Studio, rule-based (Phase 13).** AI Studio builds an animation from a finished Khmer script in four steps (Content, Asset mapping, Voices, Review and apply) with fixed rules and no model. It keeps the approved name, and shows "Rule-based · no AI model". Prompt and Topic modes, the storyboard step and objects stay out until a model passes its gate.

## 6. Questions for the owner

Recommended answers are first.

1. **Keep the name "AI Studio"** with the rule-based pill (recommended), or use a different label such as "Script to animation".
2. **Four steps** as above (recommended).
3. **Captions, camera cuts and mouths on by default** (recommended).

---

## Change history

| Date | Change |
|---|---|
| 2026-12-22 | Created, awaiting the owner's approval |
| 2026-12-23 | Step 3 and §4: voice reference per speaker, requested by the owner |
