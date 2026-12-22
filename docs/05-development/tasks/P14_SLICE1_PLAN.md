# Plan · Phase 14, slice 1 (14.A): one drawing to a waving, talking character

Written for the project owner, who approves the plan before any code. Plan only: no application code, test, config, schema or design file was changed, and the app was not run.

- **Status:** APPROVED by the owner, 2026-12-23 ("yes, approve the plan and the Cut out screen proposal"), with the recommended answer to each question under Needs approval; commits are asked for separately · **Date:** 2026-12-23 · **Planned from:** `main` at `d8d6e97`, with uncommitted Phase 13 closing work from another session in the tree.
- **Brief:** "yes, approve all nine, write the 14.A slice plan" (owner, 2026-12-23), from [P14_M0_PLAN.md](P14_M0_PLAN.md) §4 and §13.
- **Screen proposal:** [P14_CUT_OUT_UI_PROPOSAL.md](P14_CUT_OUT_UI_PROPOSAL.md).
- **IDs:** DEV-210 to DEV-214, CHAR-10 to CHAR-13, DD-33 and IPC-26 to IPC-28 are **proposed**. A search of the documents and code found them unused. Records and TASKS rows are created when you approve.
- **Agents used:** none. No agent has reviewed this plan or the proposal.

## Result

You open one drawing, outline its body parts and click its joints. The app builds the rig. You then add a wave and mouth movement, reuse the character in another project, and export a real MP4. **No AI model, no download, no new dependency, no project format change.**

## Findings that shaped this plan

1. **Start from the whole body, not from nothing.** The drawing begins as one part, "Body". Cutting an arm moves its pixels out of Body, so no pixel can be forgotten.
2. **Empty margins would misplace characters.** Script staging sizes and stands a character by its image box (`app/src/shared/commands/production.ts`). A wide margin would make it small and floating. So the tool begins by framing the drawing tightly.
3. **Moving a pivot today moves the picture.** The Rigging screen changes the pivot but not the rest position (`updatePart` in `characters.ts`), so the part jumps. A corrected formula kept the picture still in 1,000 random cases, to within rounding error. This changes existing behaviour, so it is question 3 below.
4. **Several places treat a part's image box as the part:** clicking in the editor and in Rigging, the selection outline, the turn handle and the rotation wedge. With shared canvases these would all be wrong. They must use the visible pixels.
5. **Image bytes do not fit the app's message check as they are.** Messages are measured as JSON (`app/src/main/ipc/router.ts`), where 1 MB of image bytes measured 12.5 MB. Sending the PNG as base64 text adds about a third and needs no change to that security code.
6. **Script staging gets talking for free.** It already moves any mouth set that has a rest and an open shape.
7. **The sample character has one-piece arms.** A wave must work with a whole arm as well as with an upper arm and a forearm.

## Tasks and order

```text
DEV-210 foundations: save a made image, part geometry, visible-pixel selection
DEV-211 the Cut out screen: frame, cut, joints, try a pose
DEV-212 mouth, Wave, Point and Talk
DEV-213 character package: export and import
DEV-214 proof: automated run, then your own character to MP4
```

Each depends on the one before and is approved on its own. DEV-213 needs only DEV-210, so it can move if you want it earlier.

### DEV-210 · Foundations (M)
- **Save a made image (IPC-26 `assets:saveImage`).** The window sends a PNG; the main process checks it, names it, writes it to the project and returns the asset.
  - Limits [A]: PNG only, 2048 px on the long side, 16 MiB.
  - Main sets the origin itself, as "generated" by the cut-out tool. The current format already allows this.
- **Pure geometry:** joints to pivots and rest positions, the corrected pivot move, and a command that adds or replaces cut parts together.
- **Visible pixels:** selection, outline, handle and wedge use where a part has pixels. If a part's pixels cannot be read, the image box is used as today.

### DEV-211 · The Cut out screen (L)
- **Frame.** A crop box, set automatically for a transparent PNG and by hand otherwise. The framed image is scaled down if its long side is over 2048 px and saved as the character's source image. Your original file stays in the Library, unchanged.
- **Background.** For a plain background, click it to clear connected pixels of a similar colour, then fix with Erase and Restore. A busy background is erased by hand in this slice.
- **Cut.** Lasso or polygon. The selected pixels move from the current part to a new, named part.
- **Refine.** Erase, Restore (from the source image) and Paint (a colour picked from the drawing, for the area hidden behind a limb).
- **Joints.** One point per part, plus its parent. A joint can copy a small disc of opaque pixels into both parts so a turn shows no gap.
- **Try a pose.** Sliders turn each part inside its limits. Nothing is saved.
- **Apply.** Saves the changed parts as one project undo step named "Cut out …". Parts keep their IDs, so existing animation keys survive a later re-cut. Replaced images that nothing else uses leave the Library in the same step.
- **Leaving with unapplied work asks first.** **A crash loses work since the last Apply;** the screen says so. Applied cuts stay editable, so Apply doubles as Save.

### DEV-212 · Mouth and gestures (M)
- **Mouth.** Cut the drawn mouth from the head and paint the gap. The cut becomes the "rest" shape. The "open" shape is a simple built-in one or your own image, positioned and sized on the face.
- **Wave** raises the arm, swings it, and returns. **Point** raises the arm and holds. **Talk** alternates open and rest every 4 frames, as staging does.
- **You choose the arm** (and the forearm, if there is one). The app suggests one from part names and guesses which way is outward; a switch turns it round.
- **Output is ordinary keys**, inside rotation limits, one undo step. Like presets, a gesture replaces keys of the same properties inside its time range and keeps those outside.

### DEV-213 · Character package (M)
- **Format:** a folder `Name.mscharacter` with `character.json` (its own format name and version 1) and an `images` folder.
- **Contains:** name, description, parts, joints, limits, expression, mouth and pose sets, their images, and an optional note about source and rights. It holds no voice, no animation and no path from your Mac.
- **Export (IPC-27 `characters:exportPackage`):** you choose a location. An existing folder is never overwritten.
- **Import (IPC-28 `characters:importPackage`):** you choose the package. Every item gets a new ID, and a taken name gets a number.
- **Refused, with the reason:** links, unexpected paths, unknown fields, a newer version, a wrong checksum, a damaged image, or anything over the limits [A] (1 MiB description file, 1,000 images, 512 MiB in all). A refused import leaves no files in the project.
- **Folder choice:** the existing folder dialog gets two new purposes, so a folder chosen here cannot be used for anything else.

### DEV-214 · Proof (M)
- **Automated:** the sample Alex flattened to one image, cut by a script along his known part shapes, rigged, waved, talked, saved, reopened, packaged into a second project and exported to MP4.
- **Your character:** you cut and animate one real drawing of yours. I record how long it takes; that number decides whether AI-suggested outlines (14.C) are worth building.
- **The two results are reported separately.**

## Proposed FEATURES rows (added on approval, not counted in MVP totals)

Tier: **Should (Phase 14)**. Status PROPOSED.

| ID | Feature | Depends on | Requirement | Screen | Task |
|---|---|---|---|---|---|
| CHAR-10 | Cut one drawing into parts | CHAR-02 | REQ-07, REQ-01 | SCR-04 | DEV-210, DEV-211 |
| CHAR-11 | Joints from clicks, and pose testing | CHAR-10 | REQ-07 | SCR-04 | DEV-210, DEV-211 |
| CHAR-12 | Mouth preparation and arm gestures | CHAR-03, CHAR-11 | REQ-07 | SCR-04, SCR-08 | DEV-212 |
| CHAR-13 | Character package | CHAR-01 | REQ-01, REQ-07 | SCR-04 | DEV-213 |

| ID | Proposed criteria |
|---|---|
| CHAR-10 | 1. The original file is byte-identical afterwards. 2. At rest, the assembled parts match the framed source within 1 level per channel wherever the source is fully opaque and not erased, with no uncovered pixel; soft-edge pixels are counted and reported. 3. Every stroke and cut can be undone inside the tool, and Apply is one project undo step. 4. After save and reopen, parts can be cut and restored again. 5. Re-cutting keeps part IDs and animation keys. 6. Leaving with unapplied work asks first |
| CHAR-11 | 1. Placing or moving a joint does not move the picture at rest. 2. A part turns about its joint and its children follow. 3. A parent that would make a loop is refused with the reason. 4. Trying a pose changes nothing in the project. 5. Clicking a part in Rigging and in the editor selects the front-most part with a visible pixel there |
| CHAR-12 | 1. Wave, Point and Talk write ordinary keys, as one undo step each. 2. Keys respect rotation limits, and a clamped gesture says so. 3. Wave works with a whole arm and with an upper arm plus forearm. 4. Applying the same gesture again at the same place gives the same keys apart from IDs. 5. A mouth made here works in script staging without changes. 6. Preview and export show the same part at sampled points |
| CHAR-13 | 1. Export then import into another project gives the same picture at rest. 2. Importing twice gives two independent characters. 3. Each hostile case listed under DEV-213 is refused with a reason and leaves no file behind. 4. Export never overwrites. 5. Import is one undo step |

**Slice-wide:** existing projects open unchanged and the existing test suite passes; you accept your own character's result (DEV-214).

## Files to change (planned)

| File | Task | Change |
|---|---|---|
| `app/src/shared/character/` (new files) | 210, 212, 213 | Joint geometry, package format |
| `app/src/shared/commands/characters.ts`, new `gestures.ts` | 210, 212 | Cut-part command, pivot move, gestures |
| `app/src/main/project/service.ts`, `ipc/handlers.ts` | 210, 213 | Save image; export and import |
| `app/src/shared/schema/` channel and dialog files, `app/src/preload/index.ts` | 210, 213 | Three channels, two folder purposes |
| `app/src/renderer/features/characters/` | 211 to 213 | The new tab, mouth step, package buttons |
| `CanvasView.tsx`, `parts.tsx`, `RiggingTab.tsx` | 210 | Visible-pixel selection, pivot move |
| `routes.ts`, `CharacterInspector.tsx` | 211, 212 | The tab; the gesture section |
| `app/test/`, `app/e2e/` | all | Tests |
| FEATURES, TASKS, IPC_SPEC, CHARACTER_ENGINE, SECURITY, USER_GUIDE, DESIGN_DECISIONS, decision log, INDEX | all | Rows, DD-33 and PROPOSED decisions |

No project schema, evaluator, renderer or dependency change is planned. If one proves necessary, the work stops and comes to you.

## Risks

| Risk | Effect | Handling |
|---|---|---|
| Cutting is slow or fiddly | You would not use it | DEV-214 times it on your drawing. Applied work can be continued later |
| Shaded or textured art | Painted areas and the mouth patch show | Said on the screen; you can import a repainted image for a part |
| Arms crossing the body | The hidden body area must be painted | Choose art with arms away from the body |
| Browser colour or orientation handling changes pixels | The source would not match | Tested first in DEV-210 with rotated JPEGs and images with colour profiles |
| Memory: about 8.4 MB per 1024 × 2048 part, uncompressed | Slow with several characters | The 2048 px cap; memory measured in DEV-214 |
| A hostile package | File access outside the project | Checks in DEV-213 and a security review before it is called done |
| Undo confusion between tool and project | Lost work | Undo acts on the tool while it is open, and the screen says so |

## Verification

| Gate | How | Command (from `app/`) |
|---|---|---|
| Unit and component tests | Geometry, commands, gestures, package refusals, screen states | `node node_modules/vitest/vitest.mjs run --project unit --project dom` |
| Types and imports | Four type checks, import lint | `node node_modules/typescript/bin/tsc -p tsconfig.shared.json --noEmit` (and `node`, `web`, `e2e`); `node scripts/check-imports.mjs` |
| End to end (opens the app window) | Pixel match, save and reopen, package, MP4 | build, then `node node_modules/vitest/vitest.mjs run --project e2e` |
| Security review | DEV-210 and DEV-213 | The project's `security-reviewer` agent |
| Your run | DEV-214 | By hand, you watch and judge |
| Documents and design | Each task | `python3 tools/docs/check_docs.py`; `python3 design/tools/verify/verify_package.py --no-write` |

Pixel checks need a real browser canvas, so they run end to end, not in the component tests.

## Before coding starts

1. **Phase 13 slice 1 is closed.** You approved that order. DEV-203 itself still needs your completion approval, and its report still shows `E2E_RESULT` instead of a test result.
2. **Your drawing** is needed by DEV-214, not before. Front-facing, full body, arms away from the body, and yours to use.

## Needs approval

| # | Question | Recommendation |
|---|---|---|
| 1 | This plan, tasks DEV-210 to DEV-214 (IDs from DEV-210 reserved for Phase 14), and CHAR-10 to CHAR-13 with their criteria? | Yes |
| 2 | The screen proposal, recorded as DD-33? | Yes |
| 3 | Moving a pivot in Rigging keeps the picture still, for **all** characters? Existing keys then turn the part about the new pivot | Yes |
| 4 | The three named channels (IPC-26 to IPC-28) and two folder purposes? | Yes |
| 5 | No crash recovery for unapplied cuts in this slice? | Yes; Apply often |
| 6 | One simple built-in open mouth, drawn for this project? | Yes |
| 7 | The `security-reviewer` agent for DEV-210 and DEV-213, and end-to-end runs that open the app window? | Yes |

Commits are asked for separately.

---

## Change history

| Date | Change |
|---|---|
| 2026-12-23 | Created: the 14.A plan, awaiting the owner's approval |
| 2026-12-23 | Approved by the owner; task records, FEATURES §13, TASKS §11 and DD-33 added |
