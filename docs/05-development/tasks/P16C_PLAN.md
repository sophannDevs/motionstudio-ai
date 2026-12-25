# Phase 16C: audit and plan for better animation and easier editing

Written for the project owner, who approves the plan before any work starts. Audit and plan only: no application code, test, config, schema or design file was changed.

- **Status:** APPROVED by the owner, 2026-12-25 ("yes, I approved", to the plan with all five recommendations). Of its tasks, DEV-254 and, since later the same day, DEV-262 are approved (§15). DEV-254 is built and reviewed, and its tests must still be run on the owner's Mac ([DEV-254.md](DEV-254.md)). Commits are asked for separately · **Date:** 2026-12-25 · **Audited at:** `main`, `bafc05a`. Code lines cited here are at that commit, because another session has uncommitted DEV-231 work in the tree.
- **Brief:** "PHASE 16C: professional animation quality, UI/UX and production workflow improvements" (owner, 2026-12-25). This is its Gate A (16C.00).
- **IDs:** KI-47 to KI-52, DEV-254 and DEV-260 to DEV-266 were unused when proposed. On approval, KI-47 to KI-52 and DEV-254 were added to the registers. DEV-260 to DEV-266 stay provisional and appear only here.
- **Agents used:** `ui-ux-reviewer` read the character, library, voice and home screens. I checked every finding of its that is used in §6 and §7; the few I did not check are listed apart in §7.

## 1. Result

**Phase 16C: BLOCKED.** The brief says that improvements must come from the videos of Phase 16B. There are none yet: Project 01 has not started. Choosing improvements now would be guessing, which the brief forbids.

**One small fix should not wait.** Two buttons on the Voiceover screen can remove your recordings or generated voices without asking. You will use that screen in Projects 01 and 02 (§6, DEV-254).

| Question | Answer |
|---|---|
| Is there proof that the animation looks bad, or good? | No. No video has been made from AI pictures |
| What did the audit find without videos? | Six defects (§6), and the limits in §7 |
| Is a new engine or a new project format needed? | No (§8) |
| What comes next? | Your Project 01. Then the open work of Phases 15 to 16B, then 16C (§9) |

**In a build without DEV-254, on the Voiceover screen** (it was built on 2026-12-25):
- Do not press **Sync to scenes** after you have added your own recording as a voiceover, or trimmed a voice or changed its volume. Undo works only while the project is open.
- Untick **Replace current lines** before you import more lines, unless you want to lose the old lines and voices.
- Do not type numbers into the voice settings. Use the small arrows, or paste the number.

## 2. What I understood

- Phase 16C makes the animation look better and the app easier to use. It adds no unrelated features and does not redesign the app.
- Each improvement starts from a problem seen in a real video, and is shown before and after with the same pictures and the same story.
- Projects 01 and 02 are made again at the end. You judge how they look.
- Existing projects must still open, and the work must stay editable and undoable.
- Speed, memory and the Windows release belong to 16D.

## 3. Where the project stands

**Four phases are already open.** Starting 16C now would open a fifth.

| Phase | State on 2026-12-25 | Class |
|---|---|---|
| 15 · Mouths and English | DEV-223 needs three runs on your Mac | READY WITH CONDITIONS |
| 16 · Templates | DEV-230 needs its unit tests run on your Mac. DEV-231 is in progress, uncommitted. DEV-232 to DEV-235 are paused | IMPLEMENTATION INCOMPLETE |
| 16A · AI pictures | Step 1 approved, no code. It waits for Project 01, DEV-223 and DEV-230 | IMPLEMENTATION INCOMPLETE |
| 16B · Real videos | The guide is ready. Project 01 waits for your Khmer corrections and 12 pictures | IMPLEMENTATION INCOMPLETE |

**What the brief expects, and what exists:**

| Expected | Found |
|---|---|
| Project files and exported videos of 16B | None. The record in [project-01.md](../production/project-01.md) part B is empty |
| Quality scores | None. I have not invented any |
| Readiness reports of 16, 16A and 16B; feature gap report; 16C and 16D lists | None. The 16B ones, the gap report and the two lists are part of DEV-253 |
| The only finished video you have judged | Your 10-second Khmer run of 2026-12-23 with the sample cast: "all pass" ([P13_SLICE1_REPORT.md](../../P13_SLICE1_REPORT.md) §2) |
| `MOTIONSTUDIO_AI_MASTER_CONTEXT.md`, `AGENTS.md` | Do not exist. You decided not to recreate the first |

**Git:** `main` is at `bafc05a` and pushed. I left alone the uncommitted DEV-231 work, your briefs `16B.md`, `16C.md` and `16D.md`, and an empty folder whose name begins with "PHASE 16C".

## 4. Where the brief meets your earlier decisions

I kept your decisions. Nothing here needs a new answer unless you changed your mind.

| The brief asks for | You decided |
|---|---|
| A professional Windows app | The app is used on your Mac. Windows is decided before 16D |
| Lip sync checked in Korean | Korean is text only, with no voice |
| Improving the AI Director | It is deferred and does not exist, so there is nothing to improve. A shot list comes first |
| Updating the master context file | Not recreated |

## 5. Animation quality today

**No score is given,** because no production video exists. These are facts from the code, and from running parts of it outside the app window on 2026-12-25.

| The brief's actions | In the app |
|---|---|
| Waving, pointing, talking | **Yes:** Wave, Point, Talk, for cut-out characters |
| Jumping | **Partly:** the Bounce preset moves the whole layer up and down |
| Thinking, laughing, crying, emotional reactions | **Only as pictures you supply** |
| Idle, breathing, walking, running, sitting down, standing up | **No** |

- **Gestures join smoothly.** Point followed by Wave made no jump: the arm never turned more than 12.7° between two frames.
- **Point never comes down.** Ten seconds later the arm was still at 90°. There is no "lower the arm" move.
- **Gestures can overlap** when they use different parts, because each writes only its own keys. There is no blending between two moves of the same part.
- **Walking is hand work.** The Project 01 guide needs 33 picture changes, and 23 of them are for six seconds of walking.
- **Feet will probably slide.** Nothing links the walking pictures to the distance. In the guide, Dara moves about 40 pixels per picture; if the drawn step is longer or shorter, the feet slide. Project 01 will show it.
- **Pictures change in one frame,** with no blending. The reference video does the same, so this is a style and not a defect.

## 6. Confirmed defects

"Run" means that I ran the app's own code in a separate copy and saw the result. "Read" means that the code shows it. **None was tried in the running app.** Severity follows [ISSUE_MANAGEMENT.md](../../09-maintenance/ISSUE_MANAGEMENT.md); you set the priority.

| ID | Problem | Proof | Severity, priority |
|---|---|---|---|
| **KI-47** | **Sync to scenes removes your own recordings.** It clears the whole Voiceover track first, then reports success (`app/src/renderer/state/voiceCommands.ts:264`). The warning on the screen does not say so. Undo brings them back, and the files stay in the Library. **It also resets voices that you trimmed, or whose volume or fades you changed** (added after approval) | Run: the recording was gone, the music stayed; a voice trimmed to 1 s at -6 dB came back at 2 s and 0 dB | S1, P1 |
| **KI-48** | **Import lines removes all old lines and their generated voices,** with no question. "Replace current lines" is ticked by default (`app/src/renderer/features/voice/VoiceoverScreen.tsx:219`). Undo brings them back. **Remove line** also deletes that line's voices without saying so; once the project is closed, their files are gone (DEC-041) | Run: 2 voices before, 0 after one click. Remove line: read | S1, P1 |
| **KI-49** | **Typed numbers change in the voice settings.** Each key press is corrected at once (`VoiceoverScreen.tsx:196-201`) | Run: 20 became 40, 15 became 45, 1.5 became 5 | S3, P2 |
| **KI-50** | **AI Studio can choose a character's original drawing as the background.** After cutting, no character shows that drawing any more, so it looks unused (`app/src/renderer/features/aistudio/flow.ts:74`) | Run, with the project state set up by hand | S3, P3 |
| **KI-51** | **Wrong messages.** The workflow bar says of voices "Not part of the MVP", Home says that script mode is deferred, and New project says that it opens the Asset Library. Voices and scripts work, and it opens the editor (`app/src/renderer/shell/WorkflowBar.tsx:34`) | Read | S4, P3 |
| **KI-52** | **AI Studio forgets your choices when you leave it:** cast, background and caption options. It warns only about unsaved script text (`app/src/renderer/features/aistudio/AIStudioScreen.tsx:56`, `:94`) | Read | S3, P3 |

**Why some priorities are one level lower:** the project's rule gives S1 a P0 and S3 a P2, and allows one level less when a workaround is easy. For KI-47 and KI-48, Undo works while the project is open, and §1 tells you how to avoid both. For KI-50 and KI-52, you can see the choice on the screen and make it again.

**Already registered and still open:** KI-45 (a project's length cannot be set), KI-42 (a turned photo is drawn stretched), KI-44 (the Cut out tab forgets two things).

**Suspected and cleared:** "Use script" in AI Studio does not remove your music or recordings. It refuses to run when they are on the timeline.

## 7. The brief's areas, one by one

CONFIRMED means that the code shows the limit, not that it hurt a video. Projects 01 and 02 decide that.

| Area (brief) | Confirmed limit | Where it belongs |
|---|---|---|
| Movement (16C.01, .03) | No walk, breathing or lowering of an arm (§5) | **DEV-262** |
| Rig (.02) | No inverse kinematics, no bending of parts, no saved poses. Joint limits and copying a pose work | Wait. Your route is whole-body pictures; Project 01 shows whether that is enough |
| Faces (.04) | A picture in a set cannot be renamed, relabelled, replaced or shifted. The format allows all four, and no screen offers them. No blinking | 16A: DEV-241, and shifting in step 2 |
| Mouth (.05) | Follows loudness, two shapes. **It is not lip sync.** The keys do not follow a clip that is moved. Never checked on real speech outside tuning | DEV-223 first. Better shapes are Phase 15's P15-06 |
| AI pictures (.06) | No side-by-side view, no size or position matching. Clearing works on one drawing at a time | 16A, steps 1 and 2 |
| Scene layout (.07) | A dragged layer snaps only to the canvas edges and centre, not to other layers or a ground line. No shadow under the feet | After Project 02 |
| Camera (.08) | Keys only. No ready-made moves, no following a character, no shake. Captions added by hand grow when the camera zooms | After Project 01 |
| Timeline (.09) | Its height is fixed and shows about 6 rows. Project 02's script makes **21 rows**, 15 of them captions. Groups fold in the Layers panel but not in the timeline. No keys to jump from scene to scene | **DEV-263** |
| Character Studio (.10) | The picture chooser has no search, and lists the part images that the app made itself | 16A (DEV-241 filters), then check again |
| Libraries (.11) | One item selected at a time. No tags or favourites, which need a new project format | 16A and 16 |
| Scenes and storyboard (.12) | No screen adds, renames, deletes, reorders or copies a scene, or sets its length (KI-45). The approved feature STORY-01 asks for the first three | **DEV-261**. A storyboard screen is a later decision |
| Sound (.13) | No control for fades, although the format and the player support them. No level meter, no protection against distortion | **DEV-264** |
| Captions (.13) | Style is changed one caption at a time, so 15 captions mean 15 edits. No outline. Nobody has read the Khmer in an exported frame | DEV-233 (paused). Outline needs a new format |
| AI Director (.14) | Does not exist | Out of scope (§4) |
| Repeated work (.15) | After AI Studio builds a scene, one changed voice line means undoing the build, or moving captions and mouth keys by hand | After Project 02 |
| Design and access (.16) | Text contrast is good: of 45 text and background pairs in the design colours, only one is below 4.5 to 1 (4.30, hint text on a selected row). There is no light theme | No work now |

**Reported by the reviewer, not checked by me:** script lines cannot be added or reordered one by one; an asset does not show where it is used; small keyboard and label problems in the voice list. They go to Gate B as NEEDS VERIFICATION.

## 8. Architecture

**No change.** One project format, one way to draw a frame, one undo system and one exporter stay. Every task in §9 writes ordinary layers, clips and keys.

These would need a new project format. They are **deferred**, and best decided together: tags and favourites, outlined text, scenes that own their layers (copying or reordering a scene is hard without it), saved moves, and your own recording as a script line.

## 9. Plan

**Rule for the 16C list.** An item gets in only if it was seen in Project 01 or 02, or if it can lose work or give a wrong result. Everything else waits.

```text
You:    Project 01, the DEV-223 runs, the DEV-230 tests
Then:   DEV-231 is finished and committed (the other session)
        DEV-254  the Voiceover fixes          <- the only code asked for now
        16A step 1 (DEV-240 to DEV-244)
        Project 02
Gate B  DEV-260  the final 16C list, from real evidence
Gates C to F     the chosen tasks, one approval each
Gates G and H    DEV-266  both projects made again, then the report
```

| Proposed task | Work | Size | State |
|---|---|---|---|
| **DEV-254** (in 16B) | Sync keeps your own recordings, and asks before it resets a voice that you edited. Replacing or removing lines that have voices says first what is lost. Typed numbers stay as typed. (KI-47 to KI-49) | S | **Asked for now** |
| DEV-260 | Baseline and final list, after Projects 01 and 02 | S | Provisional |
| DEV-261 | Scenes: add, rename, delete and set the length | M | Provisional, likely |
| DEV-262 | Walk, breathe and lower the arm, written as ordinary keys. Walk takes two or more pictures, and a distance per step so that the feet can match | M | **Approved on 2026-12-25, now size L:** blinking added; starts after Project 01 and 16A step 1 ([P16C_ACTING_MOVES_PLAN.md](P16C_ACTING_MOVES_PLAN.md)) |
| DEV-263 | Timeline: folding groups, adjustable height, jumping between scenes | S | Provisional |
| DEV-264 | Sound: fade handles, and a warning when the mix is too loud | M | Provisional |
| DEV-265 | Small fixes (KI-50 to KI-52), and square export from your 16B list | S | Provisional |
| DEV-266 | Proof: Projects 01 and 02 again, before and after | M | Fixed part of the phase |

Sizes are relative, not time. DEV-261 to DEV-264 change approved screens, so each needs a short screen proposal first.

**Why DEV-254 is in 16B:** its brief allows P0 and P1 fixes with your approval. KI-49 is only P2; I included it because it is on the same screen and quietly changes your voice settings.

## 10. Files and risks

| Task | Main files (under `app/src/`) | What could break | Protection |
|---|---|---|---|
| DEV-254 | `renderer/state/voiceCommands.ts`, `voiceActions.ts`, `renderer/features/voice/VoiceoverScreen.tsx` | AI Studio uses the same sync. Kept recordings could overlap new voices, which the format forbids | Tests with recordings before, between and after the lines; the AI Studio tests |
| DEV-261 | `renderer/features/editor/Timeline.tsx`, a new scene command in `shared/commands/` | Layers, sound and the export range after a shorter or deleted scene | The user chooses what happens to what lies past the end; one undo step |
| DEV-262 | `shared/commands/` beside `gestures.ts`, `GestureSection.tsx` | Existing keys replaced | The gestures' rule: only keys in the move's own time are replaced |
| DEV-263 | `Timeline.tsx`, `editorStore.ts` | Hidden rows edited by accident | The rules of the track filter (TIME-11) |
| DEV-264 | `AudioInspector.tsx`, `shared/commands/audio.ts` | Preview and MP4 sound differ | Both already use one mix plan; compare the two |
| All | — | Two sessions writing the same files | One writing session at a time; DEV-231 is committed first |

No task needs an install, a download, a model or a paid service.

## 11. Before and after

1. **Keep the originals.** The finished Projects 01 and 02 are never changed. 16C works on copies, outside the repository.
2. **Same story, pictures and export settings.** Picture checksums prove it. The app version is written down for both.
3. **Same shot, same second.** For each improvement: the old frame or clip, the new one, and the problem it answers.
4. **You score** the same 15 points from 1 to 5, without being shown your old scores first. Measured facts are listed apart.
5. **An item that you cannot see or feel** is reported as "no visible improvement", not as done.

**Numbers known today:**

| Measure | Now | From |
|---|---|---|
| Picture changes by hand for 6 seconds of walking | 23 | The Project 01 guide, counted |
| Timeline rows for Project 02's script, against rows visible | 21, about 6 | Run with the app's own code; 28-pixel rows in the fixed panel |
| Edits to restyle 15 captions | 15 | Read |
| Screens that set a scene's length | 0 | Read |
| Time to set up a character, build the shots, export | Unknown | Project 01 |

## 12. When it passes

**DEV-254:**
1. After a sync, every recording that you added is still on the timeline at the same time. If a new voice needs that place, the app says so and changes nothing.
2. Replacing or removing lines that have voices asks first and gives the number of voices lost. Cancel changes nothing.
3. 20, 15 and 1.5 typed in the voice settings stay 20, 15 and 1.5. A number outside the limits is corrected when you leave the field, with a message.
4. Each action is one undo step. AI Studio works as before.
5. A trimmed or edited voice is not reset without asking (VOICE-04 criterion 2). Cancel changes nothing. Added by you after the approval.

**Every later task:** the problem was seen in a project, and is gone in its copy; the result is editable and undoable; old projects open unchanged; Preview and MP4 match; the related tests pass, with no test weakened.

**Phase 16C as a whole:** the brief's 21 criteria (§36). **None is met today.** Items you decide not to build are listed with the reason; they do not count as failures.

## 13. Gates

| Gate | You receive | You decide |
|---|---|---|
| A | This audit | §15 |
| B | What Projects 01 and 02 showed, and the final list | Which tasks are built, in which order |
| C to F | One task or a small group at a time | Accept or change each |
| G | Both projects before and after | Your scores |
| H | Test results and the readiness report | Close 16C |

## 14. Tests

**Baseline on Windows, 2026-12-25.** The app code at `bafc05a` is the same as at `fa89587`, where these ran: unit tests 1161 passed, 8 failed, 8 skipped; component tests 585 passed, 1 failed. The nine failures are known and explained in [P16B_PLAN.md](P16B_PLAN.md) §4. Import rules and type checks had no problems.

**Not run:** the app window, end-to-end tests, voices, and export through the app. You asked for no app windows on this PC, so before DEV-266 they run on your Mac.

## 15. Your decisions

Approved on 2026-12-25, all five as recommended.

| # | Question | Recommendation |
|---|---|---|
| 1 | Do the 16C improvements wait for Projects 01 and 02? | Yes. DEV-260 to DEV-266 stay a provisional list, with no code and no task records yet |
| 2 | Build DEV-254 as a 16B fix, after DEV-231 is committed and before Project 02? | Yes. It protects your recordings |
| 3 | Add KI-47 to KI-52 to the issue register? | Yes |
| 4 | The order in §9? | Yes. Your Project 01 comes first, because three phases wait for it |
| 5 | One readiness report, with the before-and-after pages beside each project, instead of the brief's four report files and a separate 16D list? | Yes. 16D items go in one section of that report |

Approving this plan does not approve any commit, or any task after DEV-254.

**Added the same day:** DEV-254 also asks before a sync resets a voice that you trimmed or changed ("yes, add the check, update CLAUDE.md and commit the 16C documents").

**Changed the same day, for DEV-262 only** ("Approve as recommended", to [P16C_ACTING_MOVES_PLAN.md](P16C_ACTING_MOVES_PLAN.md)): it starts after Project 01 and 16A step 1, and before Project 02. That changes decisions 1 and 4 and the order in §9 for this task. Blinking moves to it from 16A step 2. Walking with legs (DEV-267) is decided after Project 01. DEV-260, DEV-261 and DEV-263 to DEV-266 stay provisional.

## 16. Not verified

- Anything in the running app: every defect in §6 needs one look on your Mac.
- How any animation, face, mouth or caption looks in a real video.
- That feet slide (§5): it follows from the numbers, and nobody has seen it.
- Windows, a screen reader, and small window sizes.
- CapCut, ST Pro and the reference video were not opened for this audit. The reference video was studied on 2026-12-24 ([P16_M0_PLAN.md](P16_M0_PLAN.md) §2 to §6).

---

## Change history

| Date | Change |
|---|---|
| 2026-12-25 | First version: the Phase 16C audit and plan, awaiting approval |
| 2026-12-25 | Approved by the owner with all five recommendations. §1, §6 and §15 extended: sync also resets edited voices, and Undo works only while the project is open |
| 2026-12-25 | §9, §12 and §15: the check for edited voices added to DEV-254 by the owner |
| 2026-12-25 | Status: DEV-254 built and reviewed, not yet approved; KI-54 added to it by the owner |
| 2026-12-25 | §9 and §15: DEV-262 approved by the owner with its own plan and screen proposal, to start after Project 01 and 16A step 1; DEV-267 proposed there, not approved |
