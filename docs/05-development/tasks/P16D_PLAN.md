# Phase 16D: audit and plan for speed, stability and the Windows release

Written for the project owner, who approves the plan before any work starts. Audit and plan only: no application code, test, config, schema or design file was changed.

- **Status:** APPROVED by the owner, 2026-12-25 ("yes, approve the plan with all six recommendations"). Only DEV-270 may start (§17); it is built, and its tests must still be run on the owner's Mac ([DEV-270.md](DEV-270.md)). Commits are asked for separately · **Date:** 2026-12-25 · **Audited at:** `main`, `a8ca190`. Code lines cited here are at that commit. DEV-240 was committed during the audit (`d20511f`) and is not covered.
- **Brief:** "PHASE 16D: performance, stability, GPU optimization and Windows production release" (owner, 2026-12-25). This is its Gate A (16D.00).
- **IDs:** KI-56 to KI-61 and DEV-270 to DEV-279 were unused when proposed. On approval, KI-56 to KI-61 and DEV-270 were added to the registers. DEV-271 to DEV-279 stay provisional and appear only here.
- **Agents used:** `security-reviewer` read the code for §9 and §10. What I did not check myself is marked there.

## 1. Result

**Phase 16D: BLOCKED.** It should make real videos run well, and there are none yet. Phases 16A to 16C are not finished either. The Windows part comes last, when you name a PC (§10).

**The audit still found things worth knowing now:**

| Question | Answer |
|---|---|
| Is the app fast enough for a 30-second or 1-minute video? | Probably. Nobody has measured it in the running app |
| And for longer videos? | **Playback in the Editor will probably stutter from about 3 minutes.** The cause is known and the fix is small (KI-56) |
| Are saving and opening slow? | No. They need no work, and neither does the calculation of each frame |
| Can an export go wrong without telling you? | **By reading the code, yes,** in one rare case: the graphics system restarts during the export (KI-57) |
| Does the Windows installer give a usable app? | **No.** It cannot export a video, import sound or make voices (§10) |
| Is a new engine, WebGPU or a new project format needed? | No |

**For your work on the Mac today:**
- If playback in the Editor stutters, use the Preview screen. It does much less work per frame.
- After you make voices, quit the app and open it again before you export. The voice model stays in memory until you quit, and it took 11.67 GB on your 18 GiB Mac.

## 2. What I understood

- Measure first, then improve only what the measurements show to be slow.
- Projects must never be lost, and the app must recover after a crash.
- Long videos are proven step by step, from 30 seconds to 20 minutes. A length that was not tested is not promised.
- Everything stays local. No engine or format is replaced, and video quality is never lowered to look faster.
- The phase ends with a Windows installer that you can use yourself. Publishing it is a separate decision.

## 3. Where the project stands

| Phase | State on 2026-12-25 | Class |
|---|---|---|
| 15 · Mouths and English | DEV-223 needs three runs on your Mac | READY WITH CONDITIONS |
| 16 · Templates | DEV-230 and DEV-231 need tests on your Mac. DEV-232 to DEV-235 are paused | IMPLEMENTATION INCOMPLETE |
| 16A · AI pictures | DEV-240 is built and not approved. DEV-241 and DEV-242 were started in other sessions during this audit | IMPLEMENTATION INCOMPLETE |
| 16B · Real videos | Project 01 waits for your Khmer corrections and 12 pictures | IMPLEMENTATION INCOMPLETE |
| 16C · Animation and editing | Plan approved. DEV-254 needs tests on your Mac. The rest waits for Projects 01 and 02 | **BLOCKED** |

**Readiness of 16C: not met.** What 16D expects from it does not exist: no finished videos, no readiness report, and no list of speed problems. The 16C report will have a section for that list, as you decided.

**Git:** other sessions have uncommitted Library work and documents in the tree. I left them alone.

## 4. Where the brief meets your earlier decisions

| The brief asks for | You decided |
|---|---|
| A Windows release | Windows, signing and the legal review are not planned, because the app is used only on your Mac (2026-12-19). Windows is decided before 16D (2026-12-25). **Decided on 2026-12-25:** your Mac first, and a Windows build for your own use last, when you name a PC (§10, choice B) |
| Managing several AI models | The app has one, the VoxCPM2 voice, and only in the development build on your Mac. The AI Director does not exist |
| Ten report files and the master context file | One readiness report per phase, and no master context file |

## 5. What was measured

**How:** on this Windows PC on 2026-12-25, in a separate copy of the code, without opening the app window. The PC has an Intel Core i7-1355U, 15.7 GB of memory, Intel UHD graphics and no NVIDIA card. That is the project's minimum tier ([MVP_SCOPE.md](../../01-product/MVP_SCOPE.md)). Only 1.4 GB of memory was free.

**Test stories:** made by a script, and not real videos. Each minute has 6 scenes, 15 voice lines, 15 captions and 2 characters that change pictures and move their mouths.

### Playback in the Editor

The time the screen needs for each played frame. At 30 frames per second only 33.3 ms are available, and drawing the picture must fit in as well.

| Length | Parts on the screen | Now, typical | Now, slow frames (p95) | With a trial fix, typical | With a trial fix, p95 |
|---|---|---|---|---|---|
| 30 seconds | 1,943 | 10.6 ms | 16.2 ms | 1.7 ms | 3.1 ms |
| 1 minute | 3,057 | 14.6 ms | 17.9 ms | 1.7 ms | 3.0 ms |
| 3 minutes | 7,659 | **34.1 ms** | 37.7 ms | 1.4 ms | 2.8 ms |
| 5 minutes | 12,261 | **58.2 ms** | 67.1 ms | 1.6 ms | 2.7 ms |
| 10 minutes | 23,766 | **142.7 ms** | 199.1 ms | 2.0 ms | 3.4 ms |

- The Preview screen needed 2.1 to 8.0 ms at every length, without any fix.
- **Limit of this test:** it runs in a simulated browser that draws nothing, on this PC. The real app will give other numbers, and your Mac may be faster. The cause does not depend on the machine.
- The trial fix exists only in the separate copy.

### Everything else

| What | Result | Conclusion |
|---|---|---|
| Calculating one frame | 0.03 ms at 1 minute, 0.51 ms at 20 minutes | No work needed |
| Saving a project | 33 ms at 1 minute, 99 ms at 20 minutes (typical) | No work needed |
| Opening a project file | 17 ms at 1 minute, 100 ms at 20 minutes (typical, without pictures) | No work needed |
| Recovery copy | 21 to 69 ms (typical) | No work needed |
| Encoding 1080p video on this PC, encoder alone | Windows' own encoder 76.7 frames per second, Intel's hardware encoder 66.2 | The hardware encoder gives no gain here |
| NVIDIA encoder on this PC | FFmpeg lists it, and it fails | An encoder must be tried, not only looked up |
| Khmer, Korean, spaces and a 401-character path | A one-second video was written and read back correctly in each | No problem found |

**Calculated, not measured.** Memory for pictures and sound in the test stories, on top of the app itself:

| Length | Pictures | Pictures and sound together, during an export |
|---|---|---|
| 1 minute | 0.12 GB | 0.2 GB |
| 5 minutes | 0.35 GB | 0.8 GB |
| 10 minutes | 0.63 GB | 1.6 GB |
| 20 minutes | 1.18 GB | 3.1 GB |

**Earlier measurements on your Mac:**
- With the Phase 7 experiments, not the finished app ([PERFORMANCE.md](../../06-quality/PERFORMANCE.md) §7): a 60-second 1080p export took 13.1 s, and 450 frames played at half quality with none dropped.
- With the app: three runs of 50 forced stops during saving left no damaged file ([M1_PROJECTS_ASSETS_REPORT.md](../../M1_PROJECTS_ASSETS_REPORT.md)). The exports in the reports are about 10 seconds long.

**Never measured in the finished app:** playback speed, memory, graphics load, a long export, a long working session, or anything on Windows.

## 6. Defects found

"Run" means that I ran the app's own code and saw it. "Read" means that the code shows it. None was tried in the running app. Severity follows [ISSUE_MANAGEMENT.md](../../09-maintenance/ISSUE_MANAGEMENT.md); you set the priority.

| ID | Problem | Proof | Severity, priority |
|---|---|---|---|
| **KI-56** | **The Editor redraws everything on every played frame.** It follows the playhead (`app/src/renderer/features/editor/EditorScreen.tsx:69`), so the timeline and all panels are redrawn with it. Every waveform is redrawn too (`app/src/renderer/audio/Waveform.tsx:16`). A comment in the code says the opposite (`Timeline.tsx:978`) | Run: §5. The timeline was redrawn 20 times in 20 frames | S3, P2 |
| **KI-57** | **An export can report success with black or grey frames.** If the graphics system restarts during an export, the export window does not notice. Only the Editor's canvas does (`CanvasView.tsx:123`; compare `app/src/renderer/exportWindow.ts:85-97`) | Read. How the lost frames look follows from how WebGL works, and was not reproduced | S3, P2 |
| **KI-58** | **The memory check before an export counts neither pictures nor sound.** It asks for about 0.6 GB at 1080p, whatever the length (`app/src/shared/export/index.ts:60`). A long export can start without enough memory | Read, and §5 | S3, P3 until long videos exist |
| **KI-59** | **Generated voices are saved without a safety check that other files get.** If someone gives you a project folder prepared with a hidden link, a voice file could be written outside the project (`app/src/main/project/service.ts:1312`; compare `:281`) | Read, found by the security review | S3, P3 |
| **KI-60** | **On Windows, Khmer text would reach the voice model damaged.** The setting meant to prevent it is ignored because of another option (`app/src/main/supervisor/voxcpm.ts:104-109`) | Run: with these options Python reads text as Korean `cp949` on this PC, not as UTF-8. The voice model was not run | S2, P2, only if voices ever run on Windows |
| **KI-61** | **The voice model stays in memory until you quit the app** (`app/src/main/voice/service.ts:104`) | Read. Its size was measured on 2026-12-12 ([HARDWARE_COMPATIBILITY.md](../poc/HARDWARE_COMPATIBILITY.md) §3) | S3, P2 |

**Suspected, to be tried on the Mac:** a very long sound clip may show an empty waveform. The waveform is one image as wide as the clip, and browsers have a maximum width. MDN says that drawing stops working above it, and that the limit differs between browsers (<https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/canvas>, 2026-12-25). I found no official number for ours.

**Already registered:** KI-26 (`taskkill`), KI-45 (a project's length cannot be set), KI-55 (very large pictures).

## 7. The brief's areas, one by one

| Area (brief) | What exists | What is missing | Class |
|---|---|---|---|
| Processor (.02) | Frame calculation is fast | KI-56 | IMPLEMENTED WITH LIMITATIONS |
| Memory (.03) | Limits on file sizes and on undo (100 steps) | Pictures are never unloaded while the canvas is open. All sound is decoded and kept. KI-58 | IMPLEMENTED WITH LIMITATIONS |
| Graphics (.04) | Drawing by the graphics card, and recovery in the Editor | KI-57. No report of which graphics card is used | IMPLEMENTED WITH LIMITATIONS |
| Preview (.05) | Full, half and quarter quality. Exports always use full quality | Speed not measured in the finished app | IMPLEMENTED BUT NOT VERIFIED |
| Timeline (.06) | Works | It draws every clip and key, even those outside the view | IMPLEMENTED WITH LIMITATIONS |
| Libraries (.07) | Pictures load when they come into view | No small previews: the full picture is loaded each time. Listing 500 templates took 3.3 to 4.4 s (DEV-231) | IMPLEMENTED WITH LIMITATIONS |
| AI models (.08) | One local voice model, loaded when first used | KI-61. The brief's other models (AI Director, background removal by AI, lip sync) do not exist in the app | PARTIALLY IMPLEMENTED |
| Background tasks (.09) | Exports run in a queue with progress, cancel and retry | Voices, imports and background clearing are not in that queue | PARTIALLY IMPLEMENTED |
| Export (.10) | 1080p, wide and tall, and 4:5, checked with ffprobe | No square format. No check for free disk space, and nothing keeps the computer awake. The sound must be ready within 120 seconds (`app/src/main/export/job.ts:109`), which a long project may miss | IMPLEMENTED WITH LIMITATIONS |
| Long videos (.11) | Exports of about 10 seconds | No real video. A script holds 60 lines, about 4 minutes at the pace of §5 | NOT IMPLEMENTED |
| Autosave and recovery (.12) | A recovery copy every 120 seconds, and safe saving, tested with forced stops on the Mac | You cannot choose the interval. A crash of the window alone was not tested | IMPLEMENTED WITH LIMITATIONS |
| Backups and storage (.13) | One previous version of each project. Free space is shown in Settings | No dated backups, no restore screen | PARTIALLY IMPLEMENTED |
| Errors and logs (.14) | Local logs without personal names, nothing sent | A failed export is not logged. The app cannot show its logs or make a report ([DIAGNOSTICS_GUIDE.md](../../09-maintenance/DIAGNOSTICS_GUIDE.md) §5) | PARTIALLY IMPLEMENTED |
| Hardware and profiles (.15) | Two hardware tiers are defined | Neither was tested | BLOCKED |
| Windows installer (.16) | An unsigned installer can be built | §10 | PARTIALLY IMPLEMENTED |
| Security (.17) | Strict Electron settings and checked file access | §9 | IMPLEMENTED WITH LIMITATIONS |
| Final check (.18) | Nothing | Needs all of the above | BLOCKED |

**Nothing is rated "verified and production ready",** because no real video has gone through the app.

## 8. Architecture

**It stays.** One project format, one frame calculation, one undo system and one exporter are enough for the lengths in the brief. Two parts may need to change inside, if measurements show it:

- **Sound for an export** is mixed as one piece and copied twice. For long videos it should be mixed and written in short pieces.
- **Pictures** should be unloaded when no nearby scene needs them.

**Not proposed:** WebGPU, CUDA, a new timeline library, or hardware encoders on Windows. Nothing measured asks for them.

**Performance profiles** (Performance, Balanced, High Quality): not now. The preview quality buttons already do the useful part.

## 9. Security and dependencies

The review found nothing critical. KI-59 and KI-60 come from it. The other points matter mostly on Windows or for a public release:

| Point | When |
|---|---|
| The app does not check that the bundled FFmpeg is the original file. Already open as SR-43 | Before any Windows build |
| The development app and the installed app share one data folder (reported by the reviewer) | Before you use an installed build beside the development one |
| Folder settings accept network folders (reported by the reviewer) | With backups, DEV-277 |
| Logs do not hide a user name written in Khmer (reported by the reviewer) | Before a problem report can be shared, DEV-277 |
| Tests for hidden links are skipped on Windows (reported by the reviewer) | Before any Windows build |

**Not reviewed:** the new folder import of DEV-240.

**Dependencies:** the last check, on 2026-12-16, found no known problems in the parts that ship and 26 in the build tools. Electron 45 is planned to be supported until 27 April 2027 ([SECURITY_AND_DEPENDENCIES.md](../../09-maintenance/SECURITY_AND_DEPENDENCIES.md)). A new check sends package names and versions to the npm registry, so I will ask you first, at DEV-279.

## 10. Windows

**State of the installer:** last built on 2026-12-16, unsigned, 132 MB, and marked "not maintained" ([DEPLOYMENT.md](../../07-operations/DEPLOYMENT.md)).

| Can the installed Windows app... | Answer |
|---|---|
| be installed, updated and removed? | Never tested |
| export a video or import sound? | **No.** It contains no FFmpeg. A Windows build with a suitable licence must be made or chosen first |
| make voices? | **No.** Voices work only in the development build. On your Mac the model took 11.67 GB of graphics memory, or 11.24 GB without the graphics card, where one second of speech took 4.5 to 5.6 seconds |
| edit, preview and save? | Expected, because the code is shared. Not tested in an installed build |

**This PC is the minimum tier, but it cannot be the test machine.** You asked for no app windows here, and it is not a clean Windows.

| Choice | What you get | What it needs |
|---|---|---|
| **A. Mac only** | 16D is about speed, safety and long videos on your Mac | Nothing new |
| **B. Mac first, then your own Windows build** | A, and at the end an unsigned installer for yourself. Voices are made on the Mac and carried over in the project | A Windows PC where the app may open, and a Windows FFmpeg |
| **C. Public Windows release** | An installer for other people | B, and a signing certificate, a legal review of FFmpeg and the voice licences, and a way to deliver updates |

**You chose B on 2026-12-25.** The speed and safety work is the same for both systems, so doing it first wastes nothing. The Windows part starts only when you name a PC. Windows will show a warning for an unsigned installer. I will not switch that protection off.

## 11. Targets

Three targets already exist in [PERFORMANCE.md](../../06-quality/PERFORMANCE.md) and stay. The rest are proposals.

| What | Target | Source |
|---|---|---|
| Playback at half quality, 30 frames per second | No dropped frames, for 1, 3 and 5 minutes | PERF-01, extended to longer videos |
| Moving the playhead by hand | Under 50 ms | PERF-03 |
| Work lost after a crash | At most one autosave interval | PERF-10 |
| Screen work for each played frame, in the test of §5 | 95 of 100 frames under 10 ms at every length | New |
| Common timeline actions | 95 of 100 under 100 ms | The brief |
| Starting the app | Under 10 seconds | The brief |
| Memory after opening and closing the same project 20 times | At most 10 % more than after the second time | New |
| Export | Finishes, with the right length and frame count, and sound within one frame. Checked in the file, not on the screen | PERF-07 and the brief |

## 12. Plan

Numbers after DEV-270 are provisional. **A task is built only if the measurements of DEV-271 show that it is needed,** except the ones for safety (DEV-277, DEV-279).

| Task | Content | When |
|---|---|---|
| **DEV-270** | Two small fixes: smooth playback in the Editor (KI-56), and an export that stops with a clear error when the graphics system restarts (KI-57) | Approved to start now |
| DEV-271 | Measure the finished app on your Mac: playback, memory, start and export with Projects 01 and 02 and the test stories. The result is a list of what is really slow (Gate B) | After Project 02 |
| DEV-272 | Memory: unload pictures, mix sound in pieces, correct the memory check (KI-58) | After DEV-271 |
| DEV-273 | Timeline: draw only the visible part | After DEV-271 |
| DEV-274 | Libraries: small previews, faster lists | After DEV-271 |
| DEV-275 | Unload the voice model when it is not used (KI-61). Voices and imports in the task queue | After DEV-271 |
| DEV-276 | Long exports: disk space check, keep the computer awake, 3 to 20 minutes (§13) | After DEV-272 |
| DEV-277 | Safety: choose the autosave interval, dated backups and restore, log failures, a problem report that you can read before you share it. Needs a screen proposal first | After DEV-271 |
| DEV-278 | Windows: FFmpeg, installer, and tests of install, update and removal | Only with choice B or C and a named PC |
| DEV-279 | Security fixes (KI-59 and §9), dependency check, all tests, the readiness report | Last |

**Order of all open work:** the tests on your Mac for DEV-223, DEV-230, DEV-231, DEV-240 and DEV-254; Project 01; 16A step 1; DEV-262; Project 02; 16C; then 16D. DEV-270 can be built beside this, because it touches none of it.

**How I measure:** the project's own test programs in `app/test/bench` and `app/e2e`, extended and not duplicated. Before and after are measured on the same machine with the same story, one at a time, and reported as typical and p95 values. Graphics load is reported only if your Mac shows it reliably.

## 13. Long videos, recovery and endurance

| Step | Material | Rule |
|---|---|---|
| 30 seconds, 1 minute | Your Projects 01 and 02 | Real videos |
| 3, 5, 10, 20 minutes | Test stories made by a script inside the app's project format, exported by the app | The next length starts only when the last one passed. They test load and are never shown as real productions |
| A real 3-minute or 5-minute story | Only if you want to make one | Decided after Project 02 |

The report names the longest video that passed. Longer ones are not promised.

- **Recovery tests,** on throw-away projects only: the app is stopped while editing, saving and exporting; the window alone crashes; a temporary file is damaged; a picture is missing after a restart. The last good project must open each time.
- **Endurance:** automatic sessions of 30 minutes, 1 hour and 2 hours on your Mac, with memory recorded. You start them, and nobody has to watch.

## 14. Files and risks

| Task | Main files | What could break |
|---|---|---|
| DEV-270 | `EditorScreen.tsx`, `Waveform.tsx`, `exportWindow.ts` | A panel could stop following the playhead, or a waveform could stay old after zooming |
| DEV-272, DEV-276 | `stage/pixiStage.ts`, `audio/engine.ts`, `main/export/` | A picture missing in a frame; a click or a gap in the sound. MP4 files before and after are compared |
| DEV-273 | `Timeline.tsx` | Dragging or selecting something just outside the view |
| DEV-274, DEV-275 | `features/library/`, `main/voice/`, `main/tasks/` | A wrong preview; the first voice after a pause takes longer |
| DEV-277 | `main/project/`, `main/log.ts`, Settings | Saving is the most sensitive code. The forced-stop tests run again |
| DEV-278 | `electron-builder.yml`, `main/supervisor/` | Mac and Windows builds could drift apart |

**The trial fix and the existing tests:** I ran the component tests once in full with the fix: 622 passed and 11 failed, 10 of them because this PC was too slow. The ten files concerned were then run alone, with and without the fix: 178 passed and 1 failed each time, and it was a different test. Both of those tests passed when repeated. This suggests that the fix breaks nothing. It is not proof.

## 15. When it passes

**DEV-270:**
1. In the test of §5, 95 of 100 frames need under 10 ms at every length up to 10 minutes, measured on your Mac before and after.
2. During playback, the time, the canvas and every value that follows the playhead still move.
3. A waveform is redrawn after zooming, trimming, or changing the sound or the screen, and not on each frame.
4. When the graphics system restarts during an export, the export fails with a clear message, can be retried, and leaves no finished-looking video.
5. A normal export gives the same frames as before. All existing tests pass, with no test weakened.

**Every later task:** measured before and after, no loss of video quality, old projects open unchanged, and the related tests pass.

**Phase 16D as a whole:** the brief's 24 criteria (§38). **None is met today.** Without a Windows PC, criteria 16 and 17 stay open and the report says so. The report rates readiness for your own use and for a public release separately.

**Versions:** the app stays at 0.1.0. A release candidate is named at Gate J, and I create no tag or release without your order.

## 16. Gates

| Gate | You receive | You decide |
|---|---|---|
| A | This audit | §17 |
| B | The measurements of DEV-271 and the final list | Which tasks are built, in which order |
| C, D | DEV-272 to DEV-274, before and after | Accept or change each |
| E, F | DEV-275 and DEV-276, and the longest video that passed | Accept or change |
| G | DEV-277: first its screens, then the result | Accept or change |
| H | DEV-278 | Only with choice B or C |
| I, J | DEV-279: security, all tests, the readiness report | Close 16D |

## 17. Your decisions

Approved on 2026-12-25, all six as recommended.

| # | Question | Recommendation |
|---|---|---|
| 1 | Windows: A, B or C (§10)? | **B.** Speed and safety on your Mac first. A Windows build for yourself comes last, and only when you name a PC where the app may open |
| 2 | Build DEV-270 now? | Yes. The fixes are small and help Projects 01 and 02. Its tests need your Mac |
| 3 | Add KI-56 to KI-61 to the issue register? | Yes |
| 4 | Does the rest of 16D wait for Project 02 and 16C? | Yes. DEV-271 to DEV-279 stay a provisional list, with no code and no task records yet |
| 5 | The targets in §11? | Yes, to be corrected at Gate B if your Mac shows that one is wrong |
| 6 | Test stories made by a script for 3 to 20 minutes, instead of real stories? | Yes. Otherwise you would have to make 38 minutes of video for a load test |

Approving this plan does not approve any commit, download, Windows build or release.

## 18. Not verified

- Anything in the running app: playback, memory, graphics load, exports and every defect in §6.
- That the export really shows black or grey frames after a graphics restart (KI-57).
- The memory values for long videos. They are calculated from the test stories.
- The Windows installer, a clean Windows, an NVIDIA card, and voices on Windows.
- DEV-240, for speed and for security.
- That nothing is sent over the network. This was not measured again for this audit.

---

## Change history

| Date | Change |
|---|---|
| 2026-12-25 | First version: the Phase 16D audit and plan, awaiting approval |
| 2026-12-25 | Approved by the owner with all six recommendations. KI-56 to KI-61 and DEV-270 registered; DEV-270 built |
