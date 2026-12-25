# Plan · Phase 16A, step 1: bring in your AI pictures and reuse your characters

Written for the project owner, who approves the plan before any code. Plan only: no application code, test, config, schema or design file was changed.

- **Status:** APPROVED by the owner, 2026-12-25 ("yes, approve the plan and screen proposal with all 12 recommendations"), with the recommended answer to each question under Needs approval; no task has started, and commits are asked for separately · **Date:** 2026-12-25 · **Planned from:** `main` at `79468b0`, with uncommitted DEV-230 work from another session in the tree.
- **Brief:** "PHASE 16A: external AI asset import, advanced 2D character animation and storytelling production studio" (owner, 2026-12-25). This step is the brief's Gate B: §7 import, §8 background removal, §9 character package.
- **Screen proposal:** [P16A_IMPORT_UI_PROPOSAL.md](P16A_IMPORT_UI_PROPOSAL.md).
- **IDs:** DEV-240 to DEV-244, ASSET-05 to ASSET-07, CHAR-14, IPC-29, IPC-54, IPC-67 to IPC-69, DEC-059, DEC-060 and DD-36 were unused when proposed (a search of the documents and code). Task records, FEATURES §16, TASKS §14, IPC_SPEC §7.11, DEC-059 and DEC-060 (both PROPOSED) and DD-36 were added on approval.
- **Name:** "16A" here is the brief above. It is not slice "16.A" of the parked shots plan ([P16_M0_PLAN.md](P16_M0_PLAN.md)).
- **Agents used:** none. No agent has reviewed this plan or the proposal.

## Your decisions, 2026-12-25

You approved the audit's five recommendations ("yes, approve all five, write the step 1 plan and screen proposal"):

| # | Decision |
|---|---|
| 1 | DEV-230 is finished; DEV-231 to DEV-235 (templates) then pause until this step is done. Later the same day you started DEV-231 anyway; DEV-232 to DEV-235 stay paused |
| 2 | Voices stay Khmer and English. Korean stays text only |
| 3 | Automatic background removal is decided after step 0 (your trial with real art) |
| 4 | AI Director: a shot list first; a local model only if it passes a retest |
| 5 | SVG, inverse kinematics and true lip sync come later |

## Result

You drop a folder of pictures from any AI tool on the app. It imports the good ones, names the bad ones, and skips copies you already have. You clear plain backgrounds from many pictures at once, choose which picture is "Happy" or "Walking", and keep the finished character in a library for every project.

**No AI model, no download, no new dependency, no upload, no project format change.** The app never asks which AI tool made a picture.

## Findings that shaped this plan

1. **More than 200 files are lost without a word.** The file dialog's result is cut at 200 (`app/src/main/ipc/handlers.ts:160`), and no message says so.
2. **Labels follow the order you pick pictures.** The first becomes Neutral, the second Happy, and so on (`app/src/renderer/features/characters/characterActions.ts:201`). The command that corrects a label exists (`app/src/shared/commands/characters.ts:401`), but no screen uses it.
3. **Drag and drop was left out for a security reason:** it needs file paths, and the window may not have them ([M1 report](../../M1_PROJECTS_ASSETS_REPORT.md) §8; SR-16 in [SECURITY.md](../../06-quality/SECURITY.md)). DEV-240 shows a way that keeps paths away from the page.
4. **Every imported file already has a checksum,** so exact copies can be found. Nothing uses it for that today.
5. **A project file has no place for categories, tags or a licence per picture** (`AssetSchema` in `app/src/shared/schema/project.ts`). Filters in this step are worked out from how a picture is used.
6. **Pictures the app makes are at most 2048 px a side** (`app/src/shared/schema/projectIpc.ts:133`), and the cut-out tool deletes its own unused ones (`app/src/shared/commands/cutout.ts:153`). A cleared picture must therefore be marked as something else, or it could be deleted.
7. **The character package is already safe to share** (DEC-056). A library can hold the same folders, so no second format is needed.

## Before coding: step 0

No code. On your Mac, with today's app:

1. Make about 10 pictures of **one** character in your AI tool: a full-body picture, 3 or 4 poses, 3 or 4 faces, and a background. Ask for a plain, single-colour background behind the character.
2. Import them, clear one background in the Cut out tab, make a pose set, add the character to a scene, and export a short MP4.
3. Note the answers below. Keep the pictures out of this public repository.

| Question | What the answer changes |
|---|---|
| Are the backgrounds plain, truly transparent, or a painted checkerboard? | Whether DEV-242 is enough, or an AI model must be tested |
| Do size and face stay the same from picture to picture? | If not, the size and position tools of step 2 move into this step |
| How long did cutting one character take? | Whether to favour whole-picture poses over cut-out parts |
| What does your tool call its files? | Whether name suggestions (DEV-241) help you |

**Also before coding:** DEV-230 is closed (DEV-243 needs its library folder), and DEV-223 is closed (three runs on your Mac). DEV-231, which changes many of the same files, is committed first.

## Tasks and order

```text
step 0, DEV-230 and DEV-223 closed
DEV-240 bring files in: drop, folders, copies, progress
DEV-241 sort pictures into a character, and correct labels
DEV-242 clear plain backgrounds, many at once
DEV-243 character library
DEV-244 proof: one automated run, then your own
```

Each is approved on its own. DEV-241 and DEV-242 need DEV-240. DEV-243 needs DEV-230 only. Sizes are relative, not time.

### DEV-240 · Bring files in (M)

- **Drop** files or a folder on the Library or on the editor's asset panel. **Choose a folder** is also a button.
- **How paths stay safe.** The page passes the dropped file to the preload script, which asks Electron for its path and hands it to main. Main returns the same one-time tokens a file dialog gives, so the page never sees a path. Electron documents this use, and says a file made up by a page has no path ([webUtils](https://www.electronjs.org/docs/latest/api/web-utils), accessed 2026-12-25 through Context7; whether that page matches the app's Electron 45.7.0 is not known).
- **First, a small trial:** a real file and a real folder dropped on the app in Electron 45.7.0. If it does not work as documented, the task stops and comes to you.
- **Folders:** only the files directly inside, never deeper. Links are refused. Files of other types are counted, not listed one by one.
- **Copies:** a file with the same checksum as one the project still shows is skipped and named, with **Import anyway**. If the first one's file is missing, the new file is imported.
- **Limits:** 500 files at a time [A]. Above that, nothing is imported and the message gives the number.
- **Progress:** files go in groups, with a count and **Stop**. Stop keeps what is already in. The whole import is one undo step.
- **Security review** by the `security-reviewer` agent before this task closes.

### DEV-241 · Sort pictures into a character (L)

- **Choose pictures** in the Library, then **Sort into a character**: one you have, or a new one.
- **Each picture** gets a use (Expression, Mouth shape, Pose, Body part or Skip) and a label. Any other expression, such as Scared, Crying or Laughing, is kept by its name.
- **Suggestions come from file names** ("alex-happy.png" suggests Alex and Happy), from a short English word list [A]. They are marked as suggestions, and nothing happens until you press the button.
- **A label already taken** is shown. Replace keeps the keys on your timeline working, because only the picture changes; the old picture stays in the Library.
- **A new character from pose pictures** is made in the same step.
- **Everything is one undo step.** It uses the existing commands, so AI Studio, Preview and export need no change.
- **Correct later:** on the Expressions tab, each picture's name, label and image can be changed.
- **Library filters:** All, Backgrounds, Characters, Objects and Not used, counted from the project.

### DEV-242 · Clear plain backgrounds (M)

- **Many pictures at once,** each with a before and after view.
- **The rule:** find the colour along the picture's edge, then clear everything of that colour joined to the edge. Tolerance starts at 24, as in the Cut out tab. **Trim edge** (0 to 3 px) removes a thin leftover outline.
- **Leftover spots,** such as between an arm and the body, are cleared by clicking them. They are not cleared by themselves, because white eyes or a white shirt could go too.
- **Refused, with a reason:** already transparent; not one plain colour (less than 90% of the edge matches [A]), which includes painted checkerboards; damaged.
- **Your original is never changed.** The result is a new PNG. Where the original is used, the new picture takes its place if you leave that box ticked; that is in the same undo step.
- **Larger than 2048 px:** the result is made smaller to fit, the screen says so, and it does not take the original's place by itself, because it would change size in your scenes.
- **One picture is worked on at a time,** with a count and Stop.
- **Erase and Restore brushes** stay in the Cut out tab. This is not AI background removal (CHAR-05), and the screen does not call it that.

### DEV-243 · Character library (L)

- **Save to library** puts a copy of the character, its pictures and your source and rights note in your library folder, as `characters/<id>/v1/`. It is the same package as "Export character", with a card picture beside it.
- **Add from library** copies it into the open project with new IDs, through the same code as "Import character".
- **The library copy never changes** when you edit the character in a project, and the project still works if the library folder is gone.
- **Saving again makes a second character** ("Alex 2"), the same rule you approved for templates.
- **Checked each time it is used,** because anyone may change files in the folder. A damaged one is shown as damaged and does not hide the others.
- **Delete** works as for projects: the system asks, then Undo, then the system Trash.
- **Settings:** the library folder row says that it also holds characters.
- **Security review** by the `security-reviewer` agent before this task closes.

### DEV-244 · Proof (M)

1. **Automated run** with the tests' own art: a mixed folder with good, copied, damaged and wrong files; clear, sort, save to the library, add to a second project, export an MP4, and compare Preview with the MP4 at sampled points.
2. **Your run** with the pictures from step 0. You accept the look, or say what is wrong.
3. **Measured:** time and memory for 100 pictures. The Library shows full-size pictures as thumbnails today, so many large ones may be slow.

The two results are reported separately, in a step report.

## The brief's Gate B, item by item

| Brief | Where |
|---|---|
| Many files, previews, validation, originals kept, missing files, relinking | Built already; kept |
| Drag and drop, folders, copies | DEV-240 |
| Character, expression and pose assignment; categories | DEV-241 |
| Background assignment | Built (add to a scene as a background); the filter is new in DEV-241 |
| Transparent PNG, before and after, batch, cancel, retry, undo | DEV-242 |
| Erase, Restore | Built, in the Cut out tab |
| Automatic removal of busy backgrounds | Decided after step 0 |
| Edge refinement | Trim edge only (DEV-242) |
| Package: create, edit, duplicate, import, export, provenance note | Built; the library is DEV-243 |
| Views, eye variations, poses you can name and reuse | Step 2 |
| Actions in a package | Step 3 |
| Voice reference, clothing, archive | Not in this step (below) |
| SVG | Later; it needs a safety filter first |

## Proposed FEATURES rows (added on approval, not counted in MVP totals)

Tier: **Should (Phase 16A)**. Status PROPOSED.

| ID | Feature | Depends on | Requirement | Screen | Task |
|---|---|---|---|---|---|
| ASSET-05 | Bring in files and folders | ASSET-01 | REQ-10 | SCR-03, SCR-08 | DEV-240 |
| ASSET-06 | Sort pictures into a character | ASSET-05, CHAR-03, CHAR-04 | REQ-01, REQ-07 | SCR-03, SCR-04 | DEV-241 |
| ASSET-07 | Clear plain backgrounds from many pictures | ASSET-05 | REQ-01 | SCR-03 | DEV-242 |
| CHAR-14 | Character library | CHAR-13, DEV-230 | REQ-01, REQ-10 | SCR-04, SCR-13 | DEV-243 |

| ID | Proposed criteria |
|---|---|
| ASSET-05 | 1. Dropped files and a chosen folder import the same way as the file dialog. 2. The page never receives a path. 3. Every file not imported is named or counted, with the reason; none is lost silently, at 200 files or any other number. 4. An exact copy is not stored twice unless you ask. 5. Links, and folders inside the folder, are not followed. 6. Stop keeps what is in, and one undo removes the whole import. 7. The source files are byte-identical afterwards |
| ASSET-06 | 1. The label you choose is the one saved, whatever the order of the pictures. 2. Nothing is applied from a suggestion alone. 3. Replacing a picture keeps the timeline's keys. 4. It is one undo step. 5. The filter counts match the project. 6. AI Studio uses a mouth set made this way without changes |
| ASSET-07 | 1. The original file is byte-identical afterwards. 2. On test pictures with a known shape, no pixel of the shape is cleared and no edge-joined background is left, at the default settings. 3. Pictures it cannot clear are refused with a reason. 4. One undo restores every use of the originals. 5. The cut-out tool never deletes a cleared picture. 6. Preview and MP4 show the cleared picture the same at sampled points |
| CHAR-14 | 1. A character added from the library shows the same picture at rest as the one saved. 2. Editing it in a project leaves every library file byte-identical. 3. A project opens and exports with the library folder moved away. 4. Every hostile case refused for CHAR-13 is refused here too, and leaves no file. 5. Nothing in the library is overwritten. 6. Delete can be undone, then goes to the Trash |

**Step-wide:** existing projects open unchanged, the project format stays at version 1, and existing tests pass, except those that fix the old screen texts, which change on purpose.

## Channels and rules (named exactly in each task)

| ID | Channel | Why |
|---|---|---|
| IPC-29 | Dropped files to one-time tokens | DEV-240. Callable only through the preload script, which accepts file objects, not text |
| IPC-54 | Choose a folder of pictures | DEV-240. Main lists the files and returns tokens |
| IPC-20 (exists) | Import also gets the checksums the window still shows | DEV-240, to find copies |
| IPC-26 (exists) | A made picture says whether it was cut or cleared | DEV-242 (finding 6) |
| IPC-67 to IPC-69 | List, save and delete library characters | DEV-243 |
| IPC-28 (exists) | Import also accepts a library character's ID | DEV-243 |

- **SR-16 changes in one place.** Today it says the renderer never sends raw paths. It would say that the page never sees or sends one, and that the preload script may pass on the path of a file the user dropped. Recorded as DEC-059 (PROPOSED).
- **A library character is a character package** in the folder of DEC-058. Recorded as DEC-060 (PROPOSED).
- **Library card pictures** use the app's image address, by ID and never by path. DEV-231 planned the same for templates, so it can reuse this.

## Files to change (planned)

| File | Task | Change |
|---|---|---|
| `app/src/preload/index.ts`, `app/src/main/ipc/handlers.ts`, `app/src/main/index.ts` | 240 | Drop, folder dialog, no silent cut at 200 |
| `app/src/main/project/service.ts` | 240, 242, 243 | Copies, marked pictures, library save and add |
| `app/src/main/project/` (new library file), `app/src/main/media.ts` | 243 | List, check, delete; card pictures |
| `app/src/shared/schema/` | 240, 242, 243 | Channels and messages; not the project format |
| `app/src/shared/commands/` (two new files) | 241, 242 | Sort as one step; swap one picture for another everywhere |
| `app/src/shared/character/` (one new file) | 242 | The clearing rule, pure and tested |
| `app/src/shared/text/` or a new small file | 241 | Suggestions from file names |
| `app/src/renderer/features/library/` | 240 to 242 | Drop area, folder button, choosing many, filters, two dialogs |
| `app/src/renderer/features/editor/AssetPanel.tsx` | 240 | Drop area |
| `app/src/renderer/features/characters/` | 241, 243 | Correct a label; library dialog and button |
| `app/src/renderer/features/settings/StorageSection.tsx` | 243 | One text |
| `app/test/`, `app/e2e/` | all | Tests |
| FEATURES, TASKS, IPC_SPEC, SECURITY, ASSET_ENGINE, CHARACTER_ENGINE, SCREEN_SPECIFICATIONS, USER_GUIDE, DESIGN_DECISIONS, decision log, INDEX, `CLAUDE.md` | all | Rows, DEC-059, DEC-060, DD-36, stage |

No project schema, evaluator, renderer (stage), export or dependency change is planned. If one proves necessary, the work stops and comes to you.

## Not in this step

- **AI background removal, SVG, video and fonts.**
- **Tags, folders, favourites and a licence per picture:** they need project format version 2, which needs a migration first. The source and rights note of a library character already exists.
- **Archive:** save the character to the library, then delete it from the project.
- **New version of a library character,** and a voice reference inside it.
- **Size and position matching, separate eyes and brows, blinking, views:** step 2, unless step 0 shows they are needed first. *Blinking moved to DEV-262 of Phase 16C (owner, 2026-12-25; [P16C_ACTING_MOVES_PLAN.md](P16C_ACTING_MOVES_PLAN.md)).*

## Risks

| Risk | Effect | Handling |
|---|---|---|
| AI pictures of one character do not match in size or face | Poses jump when swapped | Step 0 shows it first; the size tools can move forward |
| The background colour is also in the character | Holes in the picture | Only areas joined to the edge are cleared; before and after view; Skip |
| Dropping gives the page more power than planned | Files read without your choice | The trial, tokens only, and the security review |
| Many large pictures | Slow Library, high memory | One at a time, a limit, and a measurement in DEV-244 |
| A shared library folder is changed by someone else | A damaged or harmful character | The checks of DEC-056 every time; security review |
| Pictures you may not use | A rights problem | The rights note travels with the character; you decide |
| Two sessions write in the same folder | Lost or mixed work | One writing session at a time; DEV-230 is committed first |

## Verification

| Gate | How | Command (from `app/`) |
|---|---|---|
| Unit and component tests | Copies, sorting, clearing rule, library checks, each refusal, screen states | `node node_modules/vitest/vitest.mjs run --project unit --project dom` |
| Types and imports | Four type checks, import lint | `node node_modules/typescript/bin/tsc -p tsconfig.shared.json --noEmit` (and `node`, `web`, `e2e`); `node scripts/check-imports.mjs` |
| End to end (opens the app window) | DEV-244's run, on your Mac only | build, then `node node_modules/vitest/vitest.mjs run --project e2e` |
| Your run | A real drop from Finder, and your own pictures | By hand |
| Documents and design | Each task | `python3 tools/docs/check_docs.py`; `python3 design/tools/verify/verify_package.py --no-write` |

**State before this step** (2026-12-25, Windows PC, `79468b0` plus unfinished DEV-230 work): unit and component tests 1,728 passed, 8 failed, 8 skipped; type checks, import lint, documents and design clean; end-to-end tests not run. The 8 failures are the known Windows ones in [P15_SLICE1_REPORT.md](../../P15_SLICE1_REPORT.md) §4. The tree was changing during the run, so the baseline is taken again when DEV-230 is committed.

## Needs approval

| # | Question | Recommendation |
|---|---|---|
| 1 | This plan, DEV-240 to DEV-244, and ASSET-05 to ASSET-07 and CHAR-14 with their criteria? | Yes |
| 2 | The screen proposal, recorded as DD-36? | Yes |
| 3 | The change to SR-16, so that dropping files works? Without it, only the buttons are built | Yes, after the trial and the security review |
| 4 | Exact copies are skipped unless you choose Import anyway? | Yes |
| 5 | Saving a character to the library again makes a second one, with no versions yet? | Yes |
| 6 | Leave out tags, favourites, a licence per picture and archive for now? | Yes |
| 7 | Two security reviews by the project's agent (DEV-240, DEV-243)? | Yes |
| 8 | End-to-end test runs that open the app window, on your Mac only? | Yes |

Commits are asked for separately. Code starts only after step 0, DEV-230 and DEV-223 are closed.

---

## Change history

| Date | Change |
|---|---|
| 2026-12-25 | Created: the Phase 16A step 1 plan, awaiting the owner's approval |
| 2026-12-25 | Approved by the owner with all recommendations; the records and entries wait until DEV-230 is committed |
| 2026-12-25 | DEV-230 committed (`0d72851`), not yet approved; records DEV-240 to DEV-244, FEATURES §16, TASKS §14, IPC_SPEC §7.11, DEC-059, DEC-060 and DD-36 added; the pause of DEV-232 to DEV-235 recorded in their files; DEV-231 started by the owner, so step 1 code also waits until it is committed |
| 2026-12-25 | "Not in this step": blinking moved to DEV-262 (owner, acting moves plan approval) |
| 2026-12-25 | DEV-240 started before step 0, DEV-223 and DEV-230 are closed: the owner put off the checks that need the real app. Everything but drag and drop is built; what differs is in [DEV-240.md](DEV-240.md) |
| 2026-12-25 | DEV-241 started by the owner before DEV-240 is approved, and built; what differs is in [DEV-241.md](DEV-241.md) |
| 2026-12-25 | DEV-242 started by the owner before DEV-240 is approved, and built; what differs is in [DEV-242.md](DEV-242.md) |
