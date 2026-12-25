# Phase 16B: audit and plan for making real videos

Written for the project owner, who approves the plan before any work starts. Audit and plan only: no application code, test, config, schema or design file was changed.

- **Status:** APPROVED by the owner, 2026-12-25 ("yes, approve the plan with all eight recommendations"); DEV-250 started, commits are asked for separately · **Date:** 2026-12-25 · **Audited at:** `main`, `fa89587`. Code lines cited here are at that commit, because another session has uncommitted DEV-231 work in the tree.
- **Brief:** "PHASE 16B: real-world animated video production and end-to-end workflow validation" (owner, 2026-12-25). This is its Gate A (16B.00).
- **Stories, prompts and shot lists:** [P16B_PRODUCTION_PACK.md](P16B_PRODUCTION_PACK.md) (a draft of the brief's Gate B).
- **Corrected after approval, 2026-12-25:** while writing the Project 01 guide I found two gaps the first version missed (no control for a project's length, none for sound fades) and one claim that was too strong (the mouth can be made almost invisible). §5, §6 and §10 are changed; no decision in §13 changes.
- **IDs:** DEV-250 to DEV-253 were unused when proposed. Their task records and TASKS §15 were added on approval.
- **Agents used:** none. No agent has reviewed this document.

## 1. Result

**Overall: IMPLEMENTATION INCOMPLETE.** Phases 16 and 16A, which the brief expects to be finished, are not. The full Phase 16B cannot start yet.

**Project 01 can start now, on your Mac.** It needs only what the app already has, and it is also the picture trial (step 0) that Phase 16A is waiting for. One piece of work answers both.

| Question | Answer |
|---|---|
| Can the app make a real MP4 from a script today? | Yes, short ones. Your Khmer run of 2026-12-23 gave a 10-second MP4 with two characters and real voices, and you judged it "all pass" ([P13_SLICE1_REPORT.md](../../P13_SLICE1_REPORT.md) §2) |
| Has anyone made a video from AI-made pictures with it? | No. That run used the sample cast. No real drawing has been tried in the Cut out tab |
| Has the app exported anything longer than about 10 seconds? | Not that I found. A 60-second 1080p export was timed in an early experiment ([PERFORMANCE.md](../../06-quality/PERFORMANCE.md), PERF-05), not in the app |
| Is the brief's Windows focus possible now? | Not on this PC, and it contradicts your decision of 2026-12-19 (§3) |

## 2. What I understood

- You make the pictures in any AI tool. The app does everything after that: import, clean, animate, voice, captions, camera, export. No paid API and no code written by you.
- Phase 16B tests the app by making videos. It does not add features. Quality ideas go to 16C and speed ideas to 16D.
- Projects 01 (30 s, one character) and 02 (1 minute, two characters) come first. Projects 03 to 06 need your approval one at a time.
- The videos must come out of the app itself, and the files must be inspected, not just the success message.
- Only problems that lose data (P0) or block the video (P1) are fixed in this phase, and each fix needs your approval.

## 3. Two conflicts only you can settle

**Windows or Mac.** The brief asks for a professional Windows app and validation in the running app. On 2026-12-19 you cancelled the Windows work, because you use the app only on your Mac ([M9_PLAN.md](M9_PLAN.md), "M9 scope change"). You also asked for no app windows on this Windows PC. So on this PC the app window, voices, end-to-end tests and export through the app are **BLOCKED**, and voices have never been tested on Windows at all.
*Recommendation:* make Projects 01 and 02 on the Mac. Decide about Windows before 16D, and name a Windows PC where windows may open.

**The master context file.** The brief asks me to read and update `MOTIONSTUDIO_AI_MASTER_CONTEXT.md`. You had it removed on 2026-12-16 because it held a local folder path and the repository is public ([M8 report](../../M8_MVP_INTEGRATION_REPORT.md) §12). `AGENTS.md` does not exist either.
*Recommendation:* do not recreate them. `CLAUDE.md` and [INDEX.md](../../INDEX.md) do that job.

## 4. Repository and readiness

| Item | State on 2026-12-25 | Class |
|---|---|---|
| Git | `main` at `fa89587`, pushed. Uncommitted: another session's DEV-231 code and your briefs `16B.md`, `16C.md` and `16D.md`. I left all of them alone | — |
| **Phase 16** (templates) | DEV-230 is built but not approved; its unit tests must run on your Mac. DEV-231 is in progress. DEV-232 to DEV-235 are paused. No readiness report | IMPLEMENTATION INCOMPLETE |
| **Phase 16A** (AI pictures) | Step 1 is planned and approved; no code. Steps 2 to 7 are not approved. No readiness report | IMPLEMENTATION INCOMPLETE |
| **Phase 15** | DEV-223 still needs three runs on your Mac | READY WITH CONDITIONS |
| **Phase 14** (cut-out characters) | Closed without a run on a real drawing | READY WITH CONDITIONS |

### Checks run today, on Windows

| Check | Result |
|---|---|
| Unit tests | 1161 passed, 8 failed, 8 skipped |
| Component tests | 585 passed, 1 failed |
| Import rules (241 files) and four type checks | No problems |
| End-to-end tests, app window, voices, export through the app | **NOT RUN** (§3) |

**The nine failures:**
- **Seven** need permission to create symbolic links, which this Windows account lacks. Known.
- **One** is the Windows video encoder refusing a 16 × 16 test picture. The same encoder accepted 64 × 64 and larger, including 1920 × 1080, 1080 × 1920 and 1080 × 1080. The test picture is the problem, not the export.
- **One** (`characterPackages.test.tsx`) passed 5 of 5 when run alone. It looks like a timing problem under load, like KI-38 and KI-40. Registered as KI-46.

**The last full runs on your Mac:** 1669 unit and component tests and 182 end-to-end tests passed, 1 skipped (DEV-222, 2026-12-24).

## 5. What the app can do today

"VERIFIED" means tested on your Mac. It does not mean that a real story was made with it.

| Capability | Class | What to know |
|---|---|---|
| Save, reopen, undo, recovery after a crash | VERIFIED AND PRODUCTION USABLE | Tested with small projects |
| MP4 export, 1920 × 1080, 30 fps, H.264 and AAC | VERIFIED AND PRODUCTION USABLE | Up to about 10 seconds. Longer is not proven in the app |
| Portrait export, 1080 × 1920 | IMPLEMENTED BUT NOT VERIFIED | No real portrait video has been made |
| Square export, 1080 × 1080 | NOT IMPLEMENTED | A square project can be created, but no export preset fits it (`app/src/shared/export/index.ts:20`), and the export refuses other shapes (`app/src/main/export/service.ts:125`) |
| Importing pictures | IMPLEMENTED WITH LIMITATIONS | Many at once, originals kept. No drag and drop; anything past 200 files is dropped without a message |
| Clearing a background | IMPLEMENTED WITH LIMITATIONS | Plain colours only, inside the Cut out tab, one drawing at a time |
| Cutting a drawing into parts, joints | IMPLEMENTED BUT NOT VERIFIED | Never tried on a real drawing |
| Faces and poses | IMPLEMENTED WITH LIMITATIONS | Pictures swapped by keys. See §6, findings 1 to 3 |
| Reusing a character | PARTIALLY IMPLEMENTED | Export and import of a character file. No library yet (DEV-243) |
| Ready-made movement | PARTIALLY IMPLEMENTED | Wave, Point, Talk and 12 presets such as slide, bounce and float. No walk, run, sit, blink or breathing |
| Flipbook (sprite) animation | NOT IMPLEMENTED | The drawing engine could show it; no screen makes one |
| Khmer and English voices | IMPLEMENTED WITH LIMITATIONS | Development build on your Mac only. English has never been judged |
| Korean voice | OUT OF SCOPE | Your decision, 2026-12-25: Korean is text only |
| Mouth movement | IMPLEMENTED WITH LIMITATIONS | **Follows how loud the sound is. It is not lip sync:** no phonemes, no visemes. Keys can be corrected by hand |
| Your own voice recordings | IMPLEMENTED WITH LIMITATIONS | They work in the editor, mouth included. AI Studio refuses them (`app/src/shared/commands/production.ts:86`) |
| AI Studio: script to a staged scene | IMPLEMENTED WITH LIMITATIONS | Fixed rules, not an AI director. One background for the whole script, every line needs a speaker, no faces chosen |
| AI Director (a model that plans shots) | NOT IMPLEMENTED | Deferred: the tested model gave 51.4% valid plans against a 95% target |
| Backgrounds, props, layers, groups, locks | IMPLEMENTED WITH LIMITATIONS | Independently editable. No scene library |
| Camera: pan, zoom, turn, easing | IMPLEMENTED WITH LIMITATIONS | By keys. No shake; parallax only by moving layers by hand |
| Cuts and fades | IMPLEMENTED WITH LIMITATIONS | By hand, with keys. There is no transitions feature |
| Length of a project | PARTIALLY IMPLEMENTED | **No screen sets it.** A new project is 10 s. Only a script import or a voice sync changes it (KI-45) |
| Music, effects, volume, trim | IMPLEMENTED WITH LIMITATIONS | No control for sound fades, although the format and the player support them. No level meter and no limiter, so a loud mix can distort without a warning |
| Khmer, English and Korean captions | IMPLEMENTED WITH LIMITATIONS | Ordinary text layers: size, one colour, alignment. No outline, no automatic line wrapping, no subtitle file. No native reader has checked the Khmer or Korean |

## 6. What will get in the way

These come from reading the code. None was tried in the running app, so Project 01 must confirm them. Item 8 was also checked by running the app's own import code.

1. **One part shows one set of pictures.** Whole-body faces ("happy") and whole-body poses ("walking") must therefore share one **Poses** set. This has a benefit: poses keep their file names, while faces are labelled by the order you pick them.
2. **A separate mouth has no off switch** (`app/src/shared/schema/project.ts:133` has no visibility key for a part). Its width and height can be set to 1 %, the smallest allowed, which makes it almost invisible. It is drawn on top of every picture. If the head is in a different place in one picture, the mouth floats beside the face. It also covers any smile drawn in the picture, so moods must be shown with eyes and eyebrows.
3. **No screen can shift one picture of a set.** All pictures of a character need the same size and the same head and foot position. The Cut out tab works against this: it tightens the frame around a transparent picture by itself (`app/src/renderer/features/characters/cutout/useCutOut.ts:134`), so the frame must be set back by hand.
4. **Clearing many backgrounds is slow** until DEV-242 is built. Transparent PNG files from your AI tool avoid this.
5. **There is no walk cycle.** Walking here means two swapped pictures and a sliding layer. Expect some foot sliding.
6. **AI Studio needs an empty timeline and stages the whole script on one background.** Other backgrounds are added by hand afterwards.
7. **Long videos are limited.** A script holds at most 10 scenes, 60 lines and 4 speakers (`app/src/shared/text/script.ts:6`). Export loads every picture into memory first; 200 pictures at 1080p were calculated to need about 1.7 GB.

8. **A project's length cannot be set** (KI-45). Way round it: importing script lines with numbers adds 5-second scenes; lines numbered 1, 4 and 5 gave exactly 30 seconds. AI Studio always fits the length to the speech, so Project 02 needs the same trick to reach 1 minute.
9. **Captions added by hand grow and move when the camera zooms.** AI Studio corrects for this in the captions it makes; the editor does not.

**If finding 2 or 3 spoils the walking shots:** shrink the mouth as in item 2. If that is not enough, put the walking pictures on a second character without a mouth, and swap the two by their clip times.

## 7. The reference video

**Accessible, and already studied.** [P16_M0_PLAN.md](P16_M0_PLAN.md) §2 to §6 analysed the same link on 2026-12-24, from frames sampled in a browser and sound measured by script. Nobody listened to it, and I did not open it again today.

| What it does | Can the app do it today? |
|---|---|
| Whole drawings slide in and swap pose instantly | Yes, by hand with keys |
| A new shot about every 4 seconds, mostly with a still camera | Yes, by hand. Slow for long videos |
| Characters "breathe" about once a second | By hand only |
| Bubbles and stickers pop in | Yes, a softer version |
| Effects such as puffs and flames | No (needs flipbooks) |
| Outlined lettering | No, only as a picture |
| Walk cycles and moving mouths | None were seen in the parts studied |

The brief also asks for a scene-by-scene table. It does not exist yet and is part of DEV-250.

CapCut and ST Pro were used only through their public pages. Neither product was opened or tested.

## 8. Plan

```text
Gate A  this document
Gate B  story, prompts, shot lists (draft ready)      DEV-250
Gate C  you make the pictures; character set up       DEV-251
Gate D  Project 01  =  the picture trial of 16A       DEV-251
          |-- results decide 16A step 1 and any P0/P1 fix
Gate E  Project 02                                    DEV-252
Gate F  Projects 03 to 06, one approval each          no task yet
Gate G  quality scores, gap report, 16C/16D lists     DEV-253
Gate H  regression tests, readiness report            DEV-253
```

| Proposed task | Work | Who |
|---|---|---|
| **DEV-250** | Finish the pack after your corrections; the reference video's scene table; an empty issue list and score sheet | Claude |
| **DEV-251** | Project 01 | You make the pictures and run the app on the Mac; Claude guides each step, inspects the MP4 and records the results |
| **DEV-252** | Project 02 | The same |
| **DEV-253** | The brief's five reports, from what really happened | Claude; you give the quality scores |

**Two routes are tested on purpose.** Project 01 is built by hand in the editor. Project 02 starts in AI Studio and is then edited by hand.

**Longer projects.** Projects 05 and 06 do not fit one script (§6, item 7). They would be made as one project per chapter; joining the chapters is not built.

**Issues.** I suggest reusing the existing register ([KNOWN_ISSUES.md](../../08-decisions/KNOWN_ISSUES.md)) and adding the project and shot to each entry, instead of starting a second one. The brief's P0 to P3 map to the existing P0 to P3; its P4 goes to the backlog.

**Evidence.** Text goes in `docs/05-development/production/`, one page per project. Pictures, voices, project files and videos stay in a folder on your Mac outside the public repository, with each video's checksum in the page.

## 9. Test environment

| Machine | Use |
|---|---|
| **Your Mac** (M3 Pro) | Everything in the running app: pictures, voices, editing, export, playback, end-to-end tests |
| **This Windows PC** | Documents, unit and component tests, reading results. No app window |
| A second Windows PC | Only if you bring Windows back. None is named |

You need the development build with the voice engine, as in your run of 2026-12-23. No install, download or paid service is needed.

## 10. Risks

| Risk | Answer |
|---|---|
| The AI tool changes the face or size from picture to picture | Make one main picture first and use it as the reference for the rest. Reject pictures that do not match. If most fail, that is a finding, not a reason to fake it |
| The mouth floats or hides expressions | Shrink it, or the second-character workaround (§6); if both fail, a small fix is proposed to you as P1 |
| Khmer in the drafts is unnatural | You correct it before any voice is made |
| Loud mixes distort | Keep music low; Claude measures the exported file |
| Other work changes the app during the test | Use one fixed commit for each project and write it down |
| Rights to the pictures, music and voices | Note the tool and its terms for each file. Use only your own or licensed music. The voice engine's licence still blocks a public release (DEV-141), so ask before publishing a video |

## 11. When a project passes

**Projects 01 and 02 each pass when:**

1. The whole video was made in the app and exported by it. No video was assembled outside.
2. The project was saved, the app restarted and the project reopened with nothing lost. Undo and redo worked during editing.
3. The MP4 is 1920 × 1080, 30 fps, H.264 with AAC, within 1 second of the planned length, with no missing or unexpected black frames.
4. You watched it from start to finish in a normal player, with sound.
5. The original pictures are unchanged (checksums).
6. Every problem found is in the register, and no P0 or P1 is open without your written decision.
7. All 15 quality points of the brief have a score from 1 to 5 with a reason. Yours count for story and movement; measured facts are listed apart.

**Also for Project 01 (30 s):** idle, walking, talking, at least three moods, a moving camera, one or two backgrounds.

**Also for Project 02 (1 minute):** two characters whose mouths move only in their own lines, gestures, at least six shots, and Khmer captions that you have read and accepted.

**Phase 16B as a whole:** the brief's 20 criteria (§31). None is met today. Criterion 1 needs Phase 16A to be finished, so 16B can at best end READY WITH CONDITIONS before then.

## 12. Gates

Work stops at each gate until you approve.

| Gate | You receive | You decide |
|---|---|---|
| A | This audit | §13 |
| B | Final stories, prompts, shot lists | Whether to make the pictures |
| C | A check of your pictures and the character set-up | Good enough to animate, or remake |
| D | Project 01: video, measurements, issues | Accept; what to fix; whether 16A step 1 starts, and changed how |
| E | Project 02: the same | Accept; whether to go longer |
| F | One proposal per longer project | Go, wait or drop |
| G | Quality scores and the 16C and 16D lists | Your own scores |
| H | Regression results and the readiness report | Close 16B |

## 13. Needs your approval

| # | Question | Recommendation |
|---|---|---|
| 1 | Where are Projects 01 and 02 made? | On your Mac. Windows is decided before 16D |
| 2 | May Project 01 start although Phases 16 and 16A are not finished? | Yes, as the 16A picture trial. Project 02 waits for its results |
| 3 | Are the stories, names and characters in the pack right? | Yes, after you correct the Khmer |
| 4 | Which pictures first? | The 12 for Project 01 only. The other 12 after Gate D |
| 5 | Voices for Project 01? | The app's Khmer voices. Your own recording is the fallback |
| 6 | Square video? | Leave it out of 16B and put it on the 16C list |
| 7 | One issue register, text evidence in the repository, media outside it? | Yes (§8) |
| 8 | Recreate the master context file? | No (§3) |

**Your answer, 2026-12-25:** all eight as recommended.

Approving this plan approves DEV-250 and the preparation for DEV-251. It does not approve any code, commit, or project after 02.

## 14. Not verified

- Anything in the running app today, and everything in §6.
- How long one project takes you. Project 01 will tell.
- Export from the app of anything longer than about 10 seconds, or in portrait.
- The Khmer in the pack, which is an AI draft.
- Whether your AI tool can keep one character the same across nine pictures.

---

## Change history

| Date | Change |
|---|---|
| 2026-12-25 | First version: the Phase 16B audit and plan, awaiting approval |
| 2026-12-25 | Approved by the owner with all eight recommendations. §5, §6 and §10 corrected: project length, sound fades, captions under zoom, and hiding the mouth |
| 2026-12-25 | DEV-254 (three Voiceover fixes, KI-47 to KI-49) added to Phase 16B by the owner's approval of [P16C_PLAN.md](P16C_PLAN.md) |
| 2026-12-25 | DEV-254 built and reviewed, not yet approved; it also fixes KI-54, a sync that could leave a project that cannot be saved |
