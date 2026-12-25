# Phase 15 slice 1 report: mouths that follow the sound, and English lines

The report for Phase 15 slice 1 (15.A, DEV-220 to DEV-223), checked against the slice plan and the two features it added (LIP-03, VOICE-09).

- **Status:** DRAFT. DEV-220 to DEV-222 are COMPLETED. **DEV-223 is in progress:** its tests are written, but three runs on the owner's Mac are still to do (§3), so the slice is not closed.
- **Responsible role:** Lead orchestrator · **Approver:** project owner · **Date:** 2026-12-25
- **Readers:** the owner; whoever decides about 15.B.
- **Related:** [P15_SLICE1_PLAN.md](05-development/tasks/P15_SLICE1_PLAN.md) and [P15_MOUTH_UI_PROPOSAL.md](05-development/tasks/P15_MOUTH_UI_PROPOSAL.md) · [DEV-220](05-development/tasks/DEV-220.md), [DEV-221](05-development/tasks/DEV-221.md), [DEV-222](05-development/tasks/DEV-222.md), [DEV-223](05-development/tasks/DEV-223.md) · DD-34 · DEC-057 (PROPOSED).

## 1. Summary

- **A character's mouth moves while its voice sounds and stays shut in silence,** in AI Studio and on any voice clip you choose. English lines are saved, checked and split as English.
- **It is not lip sync.** It follows loudness only and does not satisfy LIP-01.
- **No AI model was added.** The project format, evaluator, renderer, main process and dependencies are unchanged since the end of Phase 14's code (`git diff a655b01..f174cae` on those folders lists nothing).
- **Not yet known:** how the mouths look on a real voice. Your two videos answer this.

## 2. What was built

| Task | Delivered | Commit |
|---|---|---|
| DEV-220 | A line's language comes from its text; no Khmer advice on English lines; English split at sentence ends | `64a86b5` |
| DEV-221 | The mouth rule, used by AI Studio in place of the fixed pattern | `44e563c` |
| DEV-222 | "Move mouth with this sound" on one voice clip in the editor | `6fe0fe8` |
| DEV-223 | A stricter save-and-reopen test, a measurement on real speech, and this report | not committed yet |

### Criteria against the evidence

"MET in tests" means automated tests, not a person using the app. The tests are named in each task record.

| Feature | Rating | Limit |
|---|---|---|
| LIP-03 criteria 1, 3, 4, 5, 7 | MET in tests (DEV-221, DEV-222) | Made tones only |
| LIP-03 criterion 2: shut in silence, never open too long | MET in tests on tones. **Real speech: NOT RUN** (§3.2) | — |
| LIP-03 criterion 6: Preview and MP4 show the same mouth | MET in tests (DEV-221, DEV-222) | Eight sampled frames, sample cast |
| VOICE-09 criteria 1 to 5 | MET in tests (DEV-220) | Nobody has judged English speech by ear |

**Slice-wide criteria:**

- **Existing projects open unchanged:** `app/test/unit/olderProject.test.ts` reads a project saved before Phase 14 without any change. It has two script lines, no voice takes and no sound.
- **The existing tests pass,** with the changes the plan names: 1669 of 1669 on the owner's Mac on 2026-12-24 ([DEV-222.json](05-development/evidence/DEV-222.json)). On Windows 8 tests fail (§4).
- **You accept both videos:** not yet.

## 3. The three results, reported separately

### 3.1 Made tones (automated)

`app/e2e/scriptToMp4.e2e.test.ts`: a four-line script with the sample cast, tone files as voices, exported to MP4.

| Check | Result |
|---|---|
| Each mouth opens and shuts with its own lines' tones; open 0.2 s at most | Passed on the owner's Mac, 2026-12-24 (DEV-221, DEV-222) |
| Preview and MP4 show the same mouth at eight frames | Passed, the same runs |
| After save and reopen, the mouth is the same at two frames, in Preview and in a second MP4 | Passed, the same runs |
| **New:** the reopened project is changed and saved again, and every mouth key is the same | **NOT RUN.** Written on a Windows PC where the app window is not opened; it passes the type check only |

The new check makes a real change (it mutes the voice track) and looks for it in the file. Without a change, the app can already show "saved", and the comparison would prove nothing.

### 3.2 Real speech: takes 06 to 11

`app/test/bench/mouthSpeech.bench.test.ts` runs the rule on the Phase 7 recordings that tuning did not use: six Khmer, six English. They exist only on the owner's Mac. It opens no window.

- **Control:** the same code reads the fixture tones and finds each burst within one frame, at 24, 25, 30 and 60 fps. Passed on 2026-12-25.
- **Real speech: NOT RUN.** The code was tried once with made stand-in sounds under the takes' names, to check that it works. Those numbers say nothing about speech and are not recorded.

| Take | Length | Sound | Openings | Openings a second of sound | Longest open | Longest shut between openings |
|---|---|---|---|---|---|---|
| To be filled in from the run | — | — | — | — | — | — |

"Sound" counts the frames the rule treats as sound. For comparison, DEV-221 measured 4.5 to 6.4 openings a second of sound on takes 01 to 05; how it counted sound is not recorded in detail, so small differences mean little. **The rule's values are not changed on these takes.** If one fails, it is reported and you decide.

### 3.3 Your two videos

**Not run yet.** One Khmer and one English, with real voices, made in AI Studio with the sample cast.

**Khmer** (the script of your accepted run in DEV-203):

```text
[Scene: ថ្នាក់រៀន]
Alex: សួស្តី Mia! ថ្ងៃនេះយើងរៀនអ្វី?
Mia: សួស្តី Alex! យើងរៀនពីប្រាសាទអង្គរវត្ត។
[Scene: ក្រោយម៉ោងរៀន]
Alex: ខ្ញុំចង់ទៅមើលប្រាសាទនោះណាស់។
Mia: ល្អណាស់! យើងទៅជាមួយគ្នា។
```

**English** (drafted by an AI assistant for this test; change it as you like):

```text
[Scene: Classroom]
Alex: Hi Mia! What are we learning today?
Mia: Hello Alex! We are learning about Angkor Wat. It is a very old temple.
[Scene: After class]
Alex: I really want to see that temple.
Mia: Great! Let us go there together.
```

| Question | Khmer | English |
|---|---|---|
| Does the mouth start and stop with the voice? | — | — |
| Is it shut in the pauses? | — | — |
| Does the movement look natural enough to use? | — | — |
| Is the voice clear? (English has never been judged) | — | — |
| **Do you accept the video?** | — | — |

## 4. Checks run

Run on 2026-12-25 on Windows 11 at `f174cae` plus DEV-223's test files.

| Check (from `app/`) | Result |
|---|---|
| `tsc --noEmit` for the shared, node, web and e2e configs | exit 0 on each |
| `node scripts/check-imports.mjs` | exit 0; 235 files, 0 problems |
| `node node_modules/vitest/vitest.mjs run --project bench mouthSpeech --reporter=default` | 1 passed (the control), 1 skipped (no recordings on this PC) |
| `node node_modules/vitest/vitest.mjs run --project unit --project dom` | **exit 1:** 1653 passed, 8 failed, 7 skipped, the same in two runs |
| `node node_modules/vitest/vitest.mjs run --project e2e` | **NOT RUN:** it opens the app window, which the owner does not want on this PC |

**The 8 failures are in tests this task did not change:**

- Seven create a symbolic link, which Windows refuses here (EPERM; also noted in [DEV-059](05-development/tasks/DEV-059.md)): four in `characterPackage.test.ts`, one in `savedImage.test.ts`, two in `service.test.ts`.
- One in `exportEncode.test.ts`: the Windows encoder `h264_mf` could not set its output type. The cause was not looked into.

## 5. Open checks and known gaps

**Not verified**

- Everything marked NOT RUN in §3.
- Noise or music inside a recording, and long recordings in the app.
- Windows; a screen reader.

**Known gaps**

- Mouth keys do not follow a clip that is moved, trimmed or generated again; old keys outside its new time are deleted by hand (DEV-222, accepted).
- Two mouth shapes only: open and shut.
- A line's language cannot be corrected by hand (plan, question 3).
- The user guide is still an outline.

## 6. Decisions for you

1. After the runs: do you accept both videos, and close the slice?
2. If the movement looks wrong: change the rule's values (they are assumptions **[A]**), or leave mouths off?
3. 15.B and later items are not approved.

## Change history

| Date | Change |
|---|---|
| 2026-12-25 | Created as a draft: tests written; the desktop run, the real-speech run and the owner's videos not done |
