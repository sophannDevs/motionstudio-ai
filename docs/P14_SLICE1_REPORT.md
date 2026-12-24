# Phase 14 slice 1 report: one drawing, cut by hand, to a moving character

The report for Phase 14 slice 1 (14.A, DEV-210 to DEV-214), checked against the slice plan and the four features it added (CHAR-10 to CHAR-13).

- **Status:** CLOSED by the owner on 2026-12-24 **without the owner's run**. The automated run is done; nobody has tried a real drawing.
- **Responsible role:** Lead orchestrator · **Approver:** project owner · **Date:** 2026-12-24
- **Readers:** the owner; whoever decides about 14.B and 14.C.
- **Related:** [P14_SLICE1_PLAN.md](05-development/tasks/P14_SLICE1_PLAN.md) and [P14_CUT_OUT_UI_PROPOSAL.md](05-development/tasks/P14_CUT_OUT_UI_PROPOSAL.md) · [DEV-210](05-development/tasks/DEV-210.md), [DEV-211](05-development/tasks/DEV-211.md), [DEV-212](05-development/tasks/DEV-212.md), [DEV-213](05-development/tasks/DEV-213.md), [DEV-214](05-development/tasks/DEV-214.md).

## 1. Summary

- **The whole path works in an automated run:** one flat picture became a rigged character that waves, talks, moves to a second project and exports to MP4.
- **No AI model is used.** You cut the parts yourself.
- **The project format, the evaluator and the dependencies are unchanged** (`git diff 5a5fad6..ff5e713`); in `project.ts` a type is only exported. Selecting on the stage now goes by visible pixels (DEV-210). Three IPC channels were added (IPC-26 to IPC-28).
- **Not yet known:** how long cutting a real drawing takes, how it looks, and how much memory it needs. Your run would have answered these; it was not done.

## 2. What was built

| Task | Delivered | Commit |
|---|---|---|
| DEV-210 | Saving a picture the window made, joint geometry, selection by visible pixels | `7ccc368` |
| DEV-211 | The Cut out tab: frame, clear the background, cut, paint, joints, try a pose, Apply | `09c37dc` |
| DEV-212 | A mouth set made from the drawing; Wave, Point and Talk as ordinary keys | `af974d9` |
| DEV-213 | A character saved as a folder and imported into another project | `ff5e713` |
| DEV-214 | The automated proof; your run was not done | `a655b01` |

### Criteria against the evidence

"MET in tests" means automated tests, not a person using the app.

| Feature | Rating | Limit |
|---|---|---|
| CHAR-10 Cut one drawing (criteria 1 to 6) | MET in tests | Drawn test figures and the sample Alex only |
| CHAR-11 Joints and pose test (1 to 5) | MET in tests | — |
| CHAR-12 Mouth and gestures (1 to 6) | MET in tests | Fixed angles and times **[A]** |
| CHAR-13 Character package (1 to 5) | MET in tests, with one exception you accepted | A WebP damaged after its header is imported |

**Slice-wide criteria:**

- **Existing projects open unchanged:** a project saved by the app from before the slice (`5a5fad6`) opened in the current app with no warning, and after saving only its "last modified" time differed. That open-and-save run was a one-off test, not kept. The saved file is now a fixture (`app/test/fixtures/before-phase14.project.json`), and the kept test (`app/test/unit/olderProject.test.ts`) checks only that it still reads unchanged.
- **The existing tests pass:** see §4.
- **You accept your own character's result: NOT MET.** The run was not done, and you closed the slice without it.

### Differences from the plan and the approved proposal

All accepted by the owner and recorded in DD-33 or the task record:

- Once there are cuts the frame is locked, and "Frame again" starts over (DEV-211).
- An empty part's message is worded differently (DEV-211).
- Import is an icon button, not an "Import…" text button (DEV-213).
- The open mouth is moved by dragging or arrow keys and sized with Width and Height fields, not dragged to size (DEV-212).

## 3. The two runs, reported separately

### 3.1 Automated run (sample Alex)

`app/e2e/proof.e2e.test.ts`. The sample Alex is drawn into one flat picture (framed 176 × 504). A script cuts it along his known part shapes, paints what the arm and mouth covered, places the joints, makes the mouth set, adds Wave and Talk, saves and reopens, exports a package, imports it into a second project, adds the gestures there, and exports 90 frames to MP4.

| Check | Result |
|---|---|
| Parts put together at rest against the picture | 65,046 opaque pixels, largest difference 0; none uncovered, none spilled |
| Where the arm was | No hole in the torso |
| After save and reopen | The character and the keys are identical |
| Second project | The same parts and images; the same gestures give the same keys apart from IDs |
| MP4 | H.264 1920 × 1080, 30 fps, 90 frames; decodes to the end |
| Preview and MP4 at six frames | Every sampled point matched the saved part images: largest channel difference 10 in Preview and 23 in the MP4 (limit 30). The body, head and right arm had to show in every frame, and the open mouth in at least one; the legs and the shut mouth were not required |
| Memory | About 590 MB for all the app's processes with this small character on the stage: one reading, not a peak |

**Limits of this run:**

- **It is not a test of cutting a real drawing.** The script knows where each part is.
- **The left arm stays in the body.** Alex's left arm is behind his torso, so only a sliver shows in a flat picture. The wave uses the right arm.
- **Hidden areas are painted flat.** Where the arm covered the torso, the torso's outline is missing when the arm is raised. A real drawing will have the same effect wherever a limb hides something.
- The package holds no animation, so the gestures are added again in the second project.
- The 90-frame range was set by editing the project file, not in the app.
- The expected positions come from the app's own evaluator, so an evaluator error that affects Preview and export alike would not be found here.
- The memory figure comes from a very small character and says nothing about a large one.

### 3.2 Your run (your own drawing)

**Not done.** You closed DEV-214 without it on 2026-12-24. The table stays empty, for a run at any later time:

| Item | Value |
|---|---|
| Framed size and number of parts | — |
| Time: framing to Apply (this decides whether 14.C is worth building) | — |
| Time: mouth set | — |
| Time: gestures | — |
| Time: export | — |
| Highest memory use of the app | — |
| Your judgement of the look | — |

The drawing and its screenshots stay out of this public repository unless you agree otherwise.

## 4. Checks run

Run on 2026-12-24 at commit `ff5e713` plus DEV-214's test files.

| Check (from `app/`) | Result |
|---|---|
| `tsc --noEmit` for the shared, node, web and e2e configs | exit 0 on each |
| `node scripts/check-imports.mjs` | exit 0; 233 files, 0 problems |
| `node node_modules/vitest/vitest.mjs run --project unit --project dom` | 97 files, 1623 tests, all passed |
| `node node_modules/vitest/vitest.mjs run --project e2e`, after a build | 30 files passed, 1 skipped; 179 tests passed, 1 skipped (the four proof tests included) |

The same checks were repeated on 2026-12-24 at `2a33c41`, with the same counts ([DEV-214.json](05-development/evidence/DEV-214.json)).

The unit and component suite went from 1454 tests in 87 files (the end of Phase 13 slice 1) to 1623 in 97.

## 5. Open checks and known gaps

**Not verified**

- A real drawing, and the time and memory it needs (§3.2).
- Windows; a screen reader; contrast; small windows; Khmer or Korean part names.
- Time and memory near the size limits of a package or a large drawing.

**Known gaps**

- A busy background must be erased by hand.
- A part hidden behind another has to be painted by hand, or stays missing.
- Unapplied cuts are lost in a crash.
- A gesture that rotation limits hold back is not tried in the other direction (DEV-212, open review finding).
- The user guide is still an outline.

## 6. Decisions for you

1. ~~Accept the result, and close the slice?~~ **Closed by you on 2026-12-24 without your run.** The look of a real drawing is not accepted, because it was not seen.
2. 14.C (AI-suggested outlines): your cutting time was to decide this, and it is not known. 14.B and 14.C are not approved.

## Change history

| Date | Change |
|---|---|
| 2026-12-24 | Created with the automated run; your run not done |
| 2026-12-24 | Closed by the owner without the owner's run; §3.2 and the criterion on it recorded as not done and not met |
