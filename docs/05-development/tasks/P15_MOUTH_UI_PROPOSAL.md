# UI proposal · Mouths that follow the sound (Phase 15, slice 1)

Written for the project owner, who approves this proposal before any code. It adds one small section to the editor and changes a few messages. It changes nothing under `design/`, and no application code has been changed.

- **Status:** APPROVED by the owner, 2026-12-24, with the recommended answer to each question in §5; recorded as DD-34 · **Date:** 2026-12-24 · **Plan:** [P15_SLICE1_PLAN.md](P15_SLICE1_PLAN.md) (proposed DEV-220 to DEV-222).
- **Source of truth:** SCR-08 and SCR-07; the AI Studio screen (DEV-202). Same controls and colours as the rest of the app.
- **Reviewed by:** no agent.

## 1. Editor: a Mouth section for a voice clip

Shown in the right panel when **exactly one** audio clip is selected, between the clip's gain and the track settings.

```text
line01-alex.wav
0:00:00 – 0:05:00 · 5.00 s
Clip gain  [ 0      dB ]
──────────────────────────────
MOUTH
Character  [ Alex            ▾ ]
[ Move mouth with this sound ]
12 mouth keys in this time will be replaced.
Follows how loud the sound is; not lip sync. Music
or noise keeps the mouth moving. Run it again if you
move, trim or regenerate the clip.
──────────────────────────────
Track · Voiceover (voice) …
```

| Item | Behaviour |
|---|---|
| Character | The character layers that have a mouth set with a rest and an open shape. If the clip is a script line, its speaker is chosen already |
| Replaced count | Shown only when mouth keys exist in the clip's time |
| Result | One undo step, "Mouth movement on “Alex”", and a message saying it was added |

| State | What you see |
|---|---|
| No character has a usable mouth set | Button off: "Needs a character on the timeline with a rest and an open mouth shape." |
| Layer locked | Button off: "Locked. Unlock the layer to edit its keys." |
| Reading the sound | Button shows it is busy |
| File missing or unreadable | Message "The sound could not be read." Nothing changes |
| No sound found | Message "No sound found in this clip." Nothing changes |

The section is not in the Gestures panel: gestures start at the playhead and have no sound. **Talk stays as it is.**

## 2. AI Studio

- **Review step:** no new control. Under the "Mouth movement" tick: "Mouths follow the sound of each line. Not lip sync."
- **While sounds are read:** the preview area shows loading, as it does while fonts load.
- **A sound cannot be read:** the preview says which file, and offers the two ways on: turn Mouth movement off, or generate the line again.

## 3. Voiceover

An English line no longer shows "This line has no Khmer script." or the other Khmer advice. Nothing is added: no language label and no language control.

## 4. What does not change

The Timeline, mouth tracks, hand editing of keys, Character Studio, the Talk gesture and export.

## 5. Questions

| # | Question | Recommendation |
|---|---|---|
| 1 | The Mouth section in the audio panel, as above (rather than in the character's Gestures)? | Yes |
| 2 | Stop the AI Studio build when a sound cannot be read, instead of using the old pattern? | Yes |

---

## Change history

| Date | Change |
|---|---|
| 2026-12-24 | Created: the 15.A screen proposal, awaiting the owner's approval |
| 2026-12-24 | Approved by the owner; recorded as DD-34 |
