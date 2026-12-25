# Plan · Phase 16, slice 1: templates you can save, use and share

Written for the project owner, who approves the plan before any code. Plan only: no application code, test, config, schema or design file was changed.

- **Status:** APPROVED by the owner, 2026-12-25 ("yes, approve the slice plan and screen proposal, all yes"), with the recommended answer to each question under Needs approval; DEV-230 and DEV-231 are built and not yet approved; DEV-232 to DEV-235 are paused by the owner until Phase 16A step 1 is done ([P16A_SLICE1_PLAN.md](P16A_SLICE1_PLAN.md)); commits are asked for separately · **Date:** 2026-12-25 · **Planned from:** `main` at `d104a7d`, working tree clean.
- **Brief:** "PROMPT 16 — Templates, Animation Libraries and Reusable Content Workflows" (owner, 2026-12-25), then "yes, approve all seven, write the slice plan and screen proposal" (owner, 2026-12-25). The seven answers are in the next section.
- **Screen proposal:** [P16_TEMPLATES_UI_PROPOSAL.md](P16_TEMPLATES_UI_PROPOSAL.md).
- **IDs:** DEV-230 to DEV-235, PROJ-07, PROJ-08, ANIM-13, IPC-62 to IPC-66, DEC-058 and DD-35 were unused when proposed (a search of the documents and code). PROJ-06 "Start from a template" already existed and is reused. Task records, FEATURES §15, TASKS §13, IPC_SPEC §7.10, DEC-058 (PROPOSED) and DD-35 were added on approval.
- **Agents used:** none. No agent has reviewed this plan or the proposal.

## Your decisions, 2026-12-25

| # | Question | Decision |
|---|---|---|
| 1 | Which plan is Phase 16? | The templates brief. The shots plan ([P16_M0_PLAN.md](P16_M0_PLAN.md)) is kept for later, but comes before scripts use templates, because both change the same staging code |
| 2 | DEV-223, the last task of Phase 15? | Its three runs on your Mac come first |
| 3 | First slice without a project format change? | Yes |
| 4 | Where do templates live? | In a library folder you choose, in Settings › Storage |
| 5 | Sharing as a folder or a zip? | A folder |
| 6 | Korean? | Text only, as today |
| 7 | How are templates chosen? | By you, and by fixed rules where needed. No AI for now |

## Result

You save a scene or a whole project as a template, find it in the Library, and start a new project from it by filling in the words. You can apply one caption style to any text, and share a template as a folder. **No AI model, no download, no new dependency, no upload, no project format change.**

Projects never depend on templates. Everything is copied, so a project still opens after its template is changed, moved or deleted.

## Findings that shaped this plan

1. **A template can be a small project.** The app already checks, draws, previews and exports a project document. If a template holds one, all of that works unchanged, and only a short description is new.
2. **App data is the wrong place for templates.** App data may be lost without losing work, and holds no project content (`docs/03-architecture/DATABASE_SCHEMA.md:31`). This is why the library is a folder you choose.
3. **Movement can cross a scene's edge.** Keys belong to layers, not scenes, and times are counted from the start of the project. Cutting out a scene must work out each value at the edge, or the picture jumps.
4. **A script project carries private and stale content.** It holds voice recordings, script lines and captions of those lines. A template must leave the voices out, and then the captions make no sense by default.
5. **The character package already solves the hard part of sharing:** checked file names, checksums, limits, refusal of links, no overwriting (`app/src/main/project/characterPackage.ts`; DEC-056). Its reading and checking code is made general, not written twice.
6. **Library pictures have no safe route to the screen yet.** The app's image address serves only files of an open project (`docs/03-architecture/IPC_SPEC.md:362-370`), and templates must show with no project open.
7. **Text has no outline, shadow or box** (`app/src/shared/schema/project.ts:146-155`). A caption style can only set size, colour, alignment and position until the project format changes.

## What a template is

One folder per template in your library folder: `templates/<id>/v1/`, with `template.json`, `thumb.png` and a `media` folder. A shared copy is the same version folder, named `Name.mstemplate`.

| In `template.json` | Meaning |
|---|---|
| Format name, version, app version | Its own format, version 1 |
| ID, template version | A saved version never changes |
| Kind, name, description, category, note | "scene" or "project"; the note is source and rights in your words |
| Content | A valid project document. Length, shape, fonts and characters are read from it, not stored twice |
| Text to fill in | Which text layers ask for new words, and their labels. The words in the content are the starting text |
| Media | Each file's name, size and checksum |

This is simpler than the sketch you saw: "required" and "longest length" for a text are dropped, because a project already refuses empty text and has a length limit.

**Always left out:** voice recordings, script lines, takes and voice settings; hidden layers; files the content does not use; scene descriptions; the project's name, description and ID; export settings; every path on your computer.
**Copied:** images, characters in use, text, movement, and music or effects only if you tick them. A linked file is copied in.

The format and the `.mstemplate` ending stay PROPOSED (DEC-058) until the architecture review in DEV-230, as your brief asks.

## Tasks and order

```text
DEV-223 (Phase 15) closed first
DEV-230 template format, checks, library folder
DEV-231 save as a template, and the Templates tab
DEV-232 new project from a template
DEV-233 caption style (independent)
DEV-234 export and import a template folder
DEV-235 proof: the brief's 21 steps, then your own run
```

Each is approved on its own. DEV-231, DEV-232 and DEV-234 depend on DEV-230; DEV-232 and DEV-234 also need DEV-231. Sizes are relative, not time.

### DEV-230 · Template format, checks and library folder (M)

- **Format and checker** in `app/src/shared/schema`, on top of the project checker. One checker serves saving, listing, importing and starting a project.
- **Filling in the words** is one pure function: same template and words, same project, apart from IDs and dates.
- **Library folder:** a third folder in Settings › Storage. The settings file goes from version 2 to 3 with a migration; your present folders and shortcuts are kept.
- **Checked every time it is used,** not only when imported, because anyone or any sync tool may change files in the folder.
- **Future format changes:** the content is migrated by the same steps as projects, when such steps exist.
- **Architecture review** by the `system-architect` agent before this task closes. Its findings come to you with the task.

### DEV-231 · Save as a template, and the Templates tab (L)

- **Save** the whole project or one scene. The project's files and undo history are not touched.
- **Cutting out a scene:** it starts and ends on whole video frames; clips are trimmed and moved to the start; layers never shown in the scene are left out. A movement that crosses an edge gets a key at the edge. If it is a curve, that one stretch gets a key on every frame, which keeps the picture exact, and the dialog says so.
- **Each text** is set to Fill in, Keep or Leave out. Text in a group named "Captions" starts as Leave out (finding 4), and other text as Fill in.
- **Templates tab** in the Library: cards, categories with counts, search, details, delete. It works with no project open.
- **Card picture:** drawn by the app's own renderer when you save, at the middle of the first scene [A].
- **Delete** works as for projects: a system confirmation, an Undo message, then the system Trash.
- **Channels:** IPC-62 `templates:list`, IPC-63 `templates:save`, IPC-64 `templates:delete`. The image address also serves a template's card picture, by template ID and never by path.

### DEV-232 · New project from a template (M)

- **New project › Create from template** is switched on: choose a template, fill in the words, name the project, choose where to save.
- **Size, frame rate, sample rate and canvas colour** come from the template.
- **Khmer or Korean words in a Latin text** get the bundled font that has those letters. Text keeps its size; if it is wider than the picture, the form warns you.
- **The app writes the project** (IPC-10 gains a template field), checks every file against its checksum, and opens the editor. If anything fails, the new folder is removed.

### DEV-233 · Caption style (S)

- **One style,** the look AI Studio already gives, now for any text: centred near the bottom, 5% of the picture's height, smaller if needed to fit 90% of the width and 40% of the height, in white or dark.
- **Never changes** the words, line breaks or timing. The font changes only when the present one lacks the letters.
- **Zoomed scenes:** size and place are worked out from the camera at the caption's start, as AI Studio does.
- **One undo step.** Layers that are locked, or have position or size movement, are skipped and counted.

### DEV-234 · Export and import a template folder (M)

- **Export** (IPC-65) to a place you choose. An existing folder is never overwritten.
- **Import** (IPC-66) checks everything before anything is added to the library. A template with the same ID and version is refused as already there.
- **Refused, with a reason, leaving no file behind:** links and Windows folder junctions; unexpected names or paths; unknown or forbidden fields; a newer version; a wrong checksum or size; a damaged or disguised file; too many pixels; a missing file; content that is not a valid project; **any voice, line, take or generated recording**; a text to fill in that points nowhere; anything over the limits.
- **Limits [A]:** a 10 MiB description, 1,000 media files, 512 MiB in all, 100 texts to fill in, 500 templates listed.
- **Nothing in a template is ever run.** It is data only.
- **Security review** by the `security-reviewer` agent before this task closes.

### DEV-235 · Proof (M)

The brief's 21 steps, in one automated run on tests' own artwork, then the same path by you with your own project.

| Steps in the brief | New or existing | Shown by |
|---|---|---|
| 1 open a project; 7 to 9 character, animation preset, voice or audio; 11 preview; 12 edit keys; 14, 15 save and reopen; 18 1080p MP4 | Existing features, on a project made from a template | Automated run, then you |
| 2 to 4 save, check, gallery | New (DEV-230, DEV-231) | Automated run, then you |
| 5, 6 new project, new words | New (DEV-232) | Automated run, then you |
| 10 caption style; 13 undo and redo it | New (DEV-233) | Automated run, then you |
| 16, 17 original project and template unchanged | New check: every file's checksum before and after | Automated run |
| 19 to 21 export, import into an empty second library, use it | New (DEV-234) | Automated run, then you |

The two results are reported separately in a slice report.

## Proposed FEATURES rows (added on approval, not counted in MVP totals)

Tier: **Should (Phase 16)**. Status PROPOSED. PROJ-06 keeps its row and its tier (Could, MS-12); only its criteria are new.

| ID | Feature | Depends on | Requirement | Screen | Task |
|---|---|---|---|---|---|
| PROJ-06 (exists) | Start from a template | PROJ-01 | — | SCR-01, SCR-03 | DEV-230, DEV-232 |
| PROJ-07 | Save a scene or project as a template | PROJ-03 | REQ-10 | SCR-03, SCR-08 | DEV-230, DEV-231 |
| PROJ-08 | Template library, export and import | PROJ-07 | REQ-10 | SCR-03, SCR-13 | DEV-230, DEV-231, DEV-234 |
| ANIM-13 | Caption style for text | ANIM-05 | REQ-07 | SCR-08 | DEV-233 |

| ID | Proposed criteria |
|---|---|
| PROJ-06 | 1. With the words unchanged, the new project shows the same picture as the template's source at sampled frames. 2. It opens, saves, reopens and exports with the library folder moved away. 3. It has its own project ID, and the template's size and rates. 4. Khmer words typed into a Latin text are drawn with the Khmer font. 5. The template's files are byte-identical afterwards. 6. A failed creation leaves no folder |
| PROJ-07 | 1. The source project's files and undo history are unchanged. 2. A scene saved as a template shows the same picture as that scene at every sampled frame, including movement that crosses its edges. 3. The template holds no voice, line, take, generated recording or path. 4. Every file copied is named before saving. 5. A failed save leaves nothing in the library |
| PROJ-08 | 1. The gallery works with no project open, and its counts come from data. 2. A template exported and imported into an empty library makes a project with the same picture. 3. Each refused case listed under DEV-234 gives a reason and leaves no file. 4. Export never overwrites. 5. A damaged template is shown as damaged and does not hide the others. 6. Delete can be undone, then goes to the Trash |
| ANIM-13 | 1. Words, line breaks and timing are unchanged. 2. It is one undo step. 3. At the caption's start, the text is inside the picture at every tested camera zoom. 4. Skipped layers are counted, with the reason. 5. Preview and MP4 show the same at sampled points |

**Slice-wide:** existing projects open unchanged, and the project format stays at version 1; existing tests pass, except those that say templates are not available yet or fix the settings version, which change on purpose.

## Files to change (planned)

| File | Task | Change |
|---|---|---|
| `app/src/shared/schema/` (new template file; `settings.ts`, `channels.ts`, grants) | 230, 231, 234 | Format and checker, settings version 3, channels, two folder purposes |
| `app/src/shared/commands/` (two new files) | 231, 233 | Cutting out a scene; caption style |
| `app/src/main/project/characterPackage.ts` | 230 | Its general parts move to a shared file; behaviour unchanged |
| `app/src/main/` (new template library file; `project/service.ts`, `ipc/handlers.ts`, `grants.ts`, `media.ts`, `storage/settings.ts`) | 230 to 234 | Read, write, delete, export, import; create from a template; card pictures |
| `app/src/renderer/features/library/`, `shell/screens.ts`, `app/src/shared/nav/routes.ts` | 231, 234 | Templates tab, save dialog, routes |
| `app/src/renderer/shell/ProjectChip.tsx`, `features/home/`, `features/settings/StorageSection.tsx` | 230 to 232 | Menu item, New project, folder row |
| `app/src/renderer/features/editor/` | 233 | Caption style section |
| `app/test/`, `app/e2e/` | all | Tests |
| FEATURES, TASKS, IPC_SPEC, DATABASE_SCHEMA, SECURITY, USER_GUIDE, DESIGN_DECISIONS, decision log, INDEX, `CLAUDE.md` | all | Rows, DEC-058, DD-35, stage |

No project schema, evaluator, renderer, export or dependency change is planned. If one proves necessary, the work stops and comes to you.

## Not in this slice

Adding a template to a project that already exists; saving a new version of a template; movement, brand and workflow libraries; templates for scripts or batches; ready-made templates; outlines, shadows or boxes on text; favourites; a playing preview in the gallery. Phase 17 is not started.

## Risks

| Risk | Effect | Handling |
|---|---|---|
| Your words are longer than the template's | Text runs out of the picture | A warning in the form; you resize it in the editor |
| Someone else's artwork or music in a shared template | A rights problem | Files are named before saving; a note for source and rights; music is off by default |
| Photos hold hidden details, such as a place | Private data is shared | The save and export screens say so. Files are copied as they are |
| The library folder is moved, or on a drive that is not connected | Templates cannot be found | The tab says so and offers to choose it again. Projects are not affected |
| A harmful imported template | Damage or a crash | The refusals and limits of DEV-234, and the security review |
| A movement curve cut at an edge gives many keys | Harder to edit by hand | Only that stretch, and the save dialog says so |
| Moving the character package's code breaks it | Characters cannot be imported | Its existing tests must pass unchanged |

## Verification

| Gate | How | Command (from `app/`) |
|---|---|---|
| Unit and component tests | Format, cutting, filling in, caption style, each refused case, screen states | `node node_modules/vitest/vitest.mjs run --project unit --project dom` |
| Types and imports | Four type checks, import lint | `node node_modules/typescript/bin/tsc -p tsconfig.shared.json --noEmit` (and `node`, `web`, `e2e`); `node scripts/check-imports.mjs` |
| End to end (opens the app window) | The 21 steps, on your Mac only | build, then `node node_modules/vitest/vitest.mjs run --project e2e` |
| Your run | DEV-235 | By hand, with your own project |
| Documents and design | Each task | `python3 tools/docs/check_docs.py`; `python3 design/tools/verify/verify_package.py --no-write` |

**State before this slice** (2026-12-25, Windows PC, `d104a7d`): unit tests 1,068 passed, 8 failed, 7 skipped; component tests 585 passed; type checks, import lint, documents and design clean; end-to-end tests not run. The 8 failures are the known Windows ones in [P15_SLICE1_REPORT.md](../../P15_SLICE1_REPORT.md) §4. Seven of them need symbolic links, which this PC refuses, so link refusal is proven on your Mac; folder junctions are tried on Windows.

## Before coding starts

1. **DEV-223 is closed:** the desktop tests, the measurement on real speech, and your Khmer and English videos, all on your Mac.
2. **You approve this plan and the screen proposal.**

## Needs approval

| # | Question | Recommendation |
|---|---|---|
| 1 | This plan, tasks DEV-230 to DEV-235, and PROJ-07, PROJ-08 and ANIM-13 with their criteria? | Yes |
| 2 | Take PROJ-06 now? The roadmap allows a Could feature only after every Must feature meets its criteria (`docs/05-development/ROADMAP.md:40`), and some of those checks are still open or were waived | Yes, as Phases 12 to 15 were also taken first |
| 3 | The screen proposal, recorded as DD-35? | Yes |
| 4 | Voice recordings, script lines and hidden layers are **always** left out, with no option to include them? | Yes |
| 5 | No "new version" of a template yet: saving again makes a second template? | Yes |
| 6 | Ship no ready-made templates, so the gallery starts empty? The design shows 11, but they need artwork with clear rights | Yes |
| 7 | One architecture review (DEV-230) and one security review (DEV-234) by the project's agents? | Yes |
| 8 | End-to-end test runs that open the app window, on your Mac only? | Yes |

Commits are asked for separately.

---

## Change history

| Date | Change |
|---|---|
| 2026-12-25 | Created: the Phase 16 slice 1 plan, awaiting the owner's approval |
| 2026-12-25 | Approved by the owner; records DEV-230 to DEV-235, FEATURES §15, TASKS §13, IPC_SPEC §7.10, DEC-058 and DD-35 added |
| 2026-12-25 | Status: DEV-230 built, not yet approved; DEV-231 started by the owner; DEV-232 to DEV-235 paused by the owner until Phase 16A step 1 is done |
| 2026-12-25 | Status: DEV-231 built, not yet approved |
