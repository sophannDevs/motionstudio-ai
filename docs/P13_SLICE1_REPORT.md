# Phase 13 slice 1 report: script to animation with fixed rules

The closing report for Phase 13 slice 1 (13.A, DEV-200 to DEV-203), checked against the slice plan and the three features it added (STORY-03 to STORY-05).

- **Status:** Slice 1 is closed. DEV-200 to DEV-203 are COMPLETED (DEV-203 approved by the owner, 2026-12-23).
- **Responsible role:** Lead orchestrator · **Approver:** project owner · **Date:** 2026-12-23
- **Readers:** the owner; whoever plans the next Phase 13 work.
- **Related:** [P13_SLICE1_PLAN.md](05-development/tasks/P13_SLICE1_PLAN.md) and [P13_DEV202_UI_PROPOSAL.md](05-development/tasks/P13_DEV202_UI_PROPOSAL.md) (both approved 2026-12-22) · [P13_M0_PLAN.md](05-development/tasks/P13_M0_PLAN.md) · [DEV-200](05-development/tasks/DEV-200.md), [DEV-201](05-development/tasks/DEV-201.md), [DEV-202](05-development/tasks/DEV-202.md), [DEV-203](05-development/tasks/DEV-203.md) and their evidence files under `05-development/evidence/`.

## 1. Summary

- **It works end to end on your Mac.** A Khmer script with two characters became an editable animation and an MP4, with real local voices. You judged that run "all pass" on 2026-12-23.
- **Fixed rules make every choice; no AI model directs the animation.** The only model involved is the voice engine. AI-01 to AI-03 stay Deferred.
- **It works only in the development build.** The installed app cannot generate voices (DEC-039).
- **No project schema change.** One IPC channel was added (§2, differences).
- **Phase 13 is not finished.** 13.B and the later items are neither planned in detail nor approved (§5).

## 2. What was built

| Task | Delivered | Commits |
|---|---|---|
| DEV-200 | STORY-03. A script format with `[Scene: …]` and `Name: line` rows, one undoable script command, and one voice per speaker | `b28bc88` |
| DEV-201 | STORY-04. Staging rules: background, characters, entrances, camera cuts, captions and mouth movement, as one undo step | `711c5a4`, `886d902` |
| DEV-202 | STORY-05. The four-step AI Studio screen, and a sample cast (Alex, Mia, a classroom) | `8f778f4` |
| DEV-203 | An end-to-end test from script to MP4, and your real run | `6c2b2d8` |

The unit and component suite went from 1391 tests in 82 files (the end of Phase 12) to 1454 in 87.

### Criteria against the evidence

"MET in tests" means automated tests, not a person using the app.

| Feature | Criteria | Rating | Evidence and limit |
|---|---|---|---|
| STORY-03 | 1 to 5 | MET in tests | `script.test.ts`, `scriptCommands.test.ts`, `voice.test.tsx`. You accepted two voices as different in the voice check, and again in the real run |
| STORY-04 | 1 to 6 | MET in tests | `production.test.tsx`. Captions, mouths and the camera cut were also seen in the real MP4 |
| STORY-05 | 1 to 6 | MET in tests | `aistudio.test.tsx`, `aistudio.e2e.test.ts`. No screen reader was used |
| STORY-05 | 7: an MP4 of the four-line run exports and plays | MET | Both runs below |

### The two runs, reported separately

| | Fixture audio (automated) | Real Khmer run (you) |
|---|---|---|
| Date | 2026-12-22, and in the full suite in §3 | 2026-12-23 |
| Voices | Tone files; no voice model | VoxCPM2, four lines, each generated once |
| MP4 | H.264 1920×1080, 30 fps, AAC; every frame present | The same format; 300 frames, 10.0 s; decodes without an error |
| Timing | Each tone within one frame of its place; caption-like white pixels appear during each line and go after it (the test does not read the text) | Sound during all four lines; the captions correct in the six frames looked at |
| Judged by | The test | You: clear Khmer, two different voices, captions and mouths in time, acceptable look, plays in QuickTime |

**Limits of the real run:** one run, one listener, four short lines, the sample cast. It is not a voice quality rating. Two things were pointed out before you judged it: line 3 is fast (about 22 characters a second; the app warns above 25), and line 1 has a 0.9 s silence after its first word.

**Differences from the plan:**

- The real run is 10 seconds long; the plan expected about 20 to 30.
- The plan said an IPC change would stop the work and come to you first. DEV-202 added one channel, IPC-25 `assets:importSample`, for the sample cast button. Its record lists the channel, and you approved DEV-202 as complete, but no record shows that you were asked before it was built.
- STORY-03 criterion 5 is stricter: a project with audio other than generated voices is also refused. You approved this.
- After DEV-201 was complete, the characters were moved up so that captions do not cover their feet, at your request. No architecture review of that change (`886d902`) is recorded.

## 3. Checks run

Run on 2026-12-23 at `d8d6e97`; no app source file was changed. The build is the one your real run used. One end-to-end test file was changed during these checks (below).

| Check (from `app/`) | Result |
|---|---|
| `node node_modules/vitest/vitest.mjs run --project unit --project dom` | 87 files, 1454 tests, all passed |
| `tsc --noEmit` for the shared, node, web and e2e configs | exit 0 on each |
| `node scripts/check-imports.mjs` | exit 0; 210 files checked, 0 problems |
| `node node_modules/vitest/vitest.mjs run --project e2e` | **No fully clean run.** Run 1: 157 passed, 1 failed, 1 skipped. Run 2: 156 passed, 2 failed, 1 skipped. Different tests failed each time (below). The skipped test needs `MS_E2E_VOICE=1` |
| The slice's own end-to-end files, `scriptToMp4` and `aistudio`, run alone | exit 0; 5 tests, all passed; they also passed in both full runs |

**Run 1: one failure, now fixed in the test.** The failing test waits for the message "Range corrected" in Export (`export.e2e.test.ts`), the same failure seen once in DEV-202. A temporary logging copy, run six times, showed the cause: the message always appears, but in four of the six runs "Export finished", from the test before it, replaced it after 9 to 17 ms. The app shows one message at a time by design. The earlier test now waits for its own message; the file then passed five runs out of five.

**The same can happen to you:** a warning can be replaced at once if an export finishes at that moment. The Export dialog's field still shows the corrected time.

**Run 2: two failures from one cause, not confirmed.** Step 10 of the MVP scenario (`scenario.e2e.test.ts`) adds one title, kills the app and recovers the project; it found two titles. Step 11 failed because of the extra title. The file passed in run 1 and in two later runs alone. Recovery replaces the whole document (`projectActions.ts`), so from reading the code it cannot duplicate a layer. The likely cause is a stray key press: the "Add title text" button keeps the focus for about 5 seconds while the test waits. This was not reproduced.

## 4. Open checks and known gaps

**Not verified**

- **Khmer caption wrapping** in a real run: all four captions fitted on one row.
- The **packaged app**, where the sample images are read from inside the package.
- **Longer scripts**, three or four speakers (their voices have not been listened to), and your own characters and background.
- **Square and tall video** from a real run; tests cover the caption and character placement only.
- A **screen reader**, and window sizes other than 1440×900; only steps 2 and 4 were also checked at 1280×800. The design audit does not cover step 4, and the DEV-202 screenshots were taken before its last changes.

**Known behaviour, left as it is**

- Regenerating or syncing a voice after Apply puts the voice and the staging out of step. Undo and apply again; the Voiceover screen warns about syncing.
- Mouths keep moving during pauses inside a line. This is not real lip sync.
- "Import lines" uses the project's first voice, which may be a speaker's.
- A renamed character's voice keeps its old name.

**Seen and not filed as known issues**

- A warning can be replaced at once by a later message (§3).
- The scenario test's second title in run 2 (§3): filed as KI-41 on 2026-12-23.
- Two older faults, read from the code and not reproduced: an image with a name over 120 characters, added as a layer in the editor, gives a project that cannot be saved; and "Sync to scenes" without scene fitting can place clips past the project's end.

## 5. The rest of Phase 13

From [P13_M0_PLAN.md](05-development/tasks/P13_M0_PLAN.md) §5. Nothing here is approved.

| Item | Capability | State |
|---|---|---|
| P13-01 to P13-06 | Script format, a voice each, staging, captions, mouths, review before Apply | Built in this slice |
| P13-07 | A local model chooses expression, motion and camera (13.B) | Not started; first the model must pass a retest |
| P13-08 | Regenerate one scene and keep your edits | Not started |
| P13-09 | Understand a script without the format | Not started |
| P13-10 | English and Korean voices; real subtitle tracks | Not started; needs a schema change |
| P13-11 | Real lip sync, gestures, storyboard artwork | Not started; separate research |

## 6. Decisions for you

1. **Approve DEV-203 as complete?** Recommended: yes. This closes slice 1. **Approved, 2026-12-23.**
2. **What next?** Recommended: use slice 1 for one or two of your own videos before planning more, because so far it has made one 10-second video. The alternatives are 13.B, or closing Phase 13 here.
3. **File the unfiled items in §4 as known issues?** Recommended: yes. **Answered in part, 2026-12-23:** the second title is KI-41; the other items are not filed.

## Change history

| Date | Change |
|---|---|
| 2026-12-23 | Drafted after the owner's real Khmer run passed; checks re-run at `d8d6e97` |
| 2026-12-23 | DEV-203 approved by the owner: slice 1 closed; the second title filed as KI-41 |
