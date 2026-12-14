# Plan · M6 Characters

- **Status:** APPROVED by the owner, 2026-12-13 (Approve M6 and all nine decisions as recommended.: option A, DEV-032 in production code with a tolerance after decoding, the DEV-080 waiver, building on DEC-034, delete asks then removes layers, rotation limits as specified, 64 parts, DD-20, commits on this branch) · **Date:** 2026-12-13 · **Branch:** `feat/req-07-characters` (from `main` at `c940fb6`)
- **Records:** [DEV-032](DEV-032.md) (cut-out part animation check), [DEV-100](DEV-100.md) (MS-06).
- **Brief:** "M6 Character and voice". ROADMAP §6 builds its Must character work (MS-06) in the MVP; MS-10 (voice and lip sync) waits for its gates. M5 (local AI models, MS-08) is not built, because no gated feature has passed yet (ROADMAP §6).
- **Context loaded:**
  - ROADMAP §3 and §6; TASKS.md (DEV-032, DEV-080, DEV-100).
  - FEATURES CHAR-01 to CHAR-08 and their criteria (§8).
  - CHARACTER_ENGINE §2 to §4, §7 to §9; ARCHITECTURE §16.3; DEC-034 (PROPOSED); SCREEN_SPECIFICATIONS SCR-04.
  - The screenshots `design/screenshots/1440x900/04-characters.png` and `characters-rigging.png` (`characters-expressions.png`, `characters-cutout.png` and `characters-lipsync.png` listed).
  - The [M4 report](../../M4_AUDIO_EXPORT_REPORT.md) §8 to §10.
  - Project schema v1 (`app/src/shared/schema/project.ts`, `projectRules.ts`). It already has characters (static, cut-out, voice only), rigs with parts, pivots, rest poses, rotation limits, draw order and swap sets, character layers, and `part.<id>.<prop>` and `swap.<id>` key paths, with validation (cycles, draw order, hold-only swap keys).
  - The evaluator (`app/src/shared/evaluator/evaluate.ts`) draws a character layer as its static image only. Nothing creates characters yet.
  - The contract fixture `experiments/contracts/fixtures/valid-cutout.json`.

## Readiness

**READY WITH CONDITIONS.** M4 is merged (`c940fb6`). The schema needs no change. The conditions are under "Needs approval".

## Conflicts found (not resolved here)

1. **DEV-100 cannot start under the harness.** It depends on DEV-080, which is Done only for its M2 part: ANIM-04, ANIM-05 and SYS-06 are still open. It also depends on DEV-032, which this plan does first.
2. **DEV-032 builds on a PROPOSED decision.** DEC-034 (part key paths, one document) is PROPOSED, and DEV-032 is the validation it asks for (item 2).
3. **"Preview and export frames identical"** (DEV-032) cannot hold byte for byte. The export is H.264, which is lossy. Both paths use the same evaluator and stage code, so the rendered frames are the same before encoding. A test can compare the preview with a decoded export frame only within a tolerance.
4. **ARCHITECTURE §16.3 said DEV-032 runs "at the start of M2, before any character UI".** It did not run then. Running it as M6's first step keeps "before any character UI".
5. **SCR-04 lists an "Animations" tab as Must,** but no CHAR feature or criterion covers it. Motion presets were left out in M3.
6. **Another session's branch overlaps.** The local branch `feat/req-09-khmer-tts` (not pushed, not merged) changes `project.ts` and the supervisor. M6 changes the evaluator and commands, not the schema, so the overlap is smaller than in M4.

## Scope

**Option A (recommended): DEV-032, then MS-06 with its two Should† features.**
1. **DEV-032, first, before any character UI:**
   - the evaluator places each part about its pivot, parent before child, in `drawOrder`, with part keys added to the rest pose;
   - swap keys choose a variant, falling back to the default, and to `rest` for a missing mouth;
   - the Pixi stage draws the parts.
   - Proof: a two-character fixture with at least 5 parts each, unit tests on the part transforms, and an e2e test that exports an MP4 and compares decoded frames with the preview canvas at chosen frames. Results are noted in `experiments/character-parts/RESULTS.md`.
2. **Character records (CHAR-01):** create a character from an imported image as Static or Cut-out; rename, duplicate and delete with undo; the cast list updates on every screen.
3. **Parts (CHAR-02):**
   - add parts from imported images; set pivots, parents and rotation limits;
   - re-parent with undo, refusing cycles;
   - Static to Cut-out makes the image the root part.
4. **Swap sets (CHAR-03, CHAR-04):** expression (the design's 8), mouth (7 shapes) and pose sets, each variant an imported image.
5. **Readiness (CHAR-06):** derived, as in CHARACTER_ENGINE §7.
6. **Add to scene (CHAR-07):** one command adds a character layer and a clip for the scene at the playhead.
7. **The editor:**
   - selecting a character layer lists its parts in the inspector;
   - a part's x, y, rotation and scale can be edited and keyed like layer properties;
   - a part can be rotated on the canvas about its pivot, clamped to its limits with a message;
   - expression, mouth and pose are set at the playhead as hold keys;
   - part and swap keys show on the timeline.

**Option B: Must only.** As option A without CHAR-04 and CHAR-06, which move to Could. It saves little: poses are swap sets and readiness is derived.

## Reduced Character Studio (proposed DD-20)

- **Route** `/characters/:id/:tab`. Regions: the header, the cast list (232 px) with "+ New", the title with type and readiness badges, and tabs.
- **Tabs:**
  - **Overview:** name, type, description, the image, Used in, Duplicate, Delete, readiness and the "Add to scene" button.
  - **Body parts:** parts from imported images.
  - **Rigging:** the part hierarchy, pivots, parents and rotation limits, on a canvas.
  - **Expressions:** expression, mouth and pose sets.
- **Left out until their features arrive:**
  - the Appearance · Cutout tab (CHAR-05), Voice and Lip Sync (MS-10);
  - Animations (conflict 5);
  - Auto-rig, Detect pose, Segmentation, bones and IK, Test animation (Deferred);
  - the global library across projects, the workflow bar.
- **Types are shown as Static and Cut-out.** The "Sprite" and "Rigged" labels are not used (PQ-11). A sprite character is a cut-out with a pose set.

## Security

- No new IPC channel, child process, network request or file write. Part and variant images are assets already imported through the Library, so no new file access.
- **A crafted project could make evaluation slow.** Each rig has a part limit **[A: 64 parts]**, checked by the project rules, and parent chains are walked once per frame with cycles already refused.

## Not in M6 (option A)

- CHAR-05 (background removal; gated, MS-09).
- CHAR-08 (bones, IK, auto-rig; Deferred).
- Voice profiles and lip sync (MS-10).
- The Animations tab, the global character library, the workflow bar.
- ANIM-04, ANIM-05 and SYS-06 (the open parts of DEV-080).

## Acceptance criteria expected to stay PARTIAL

- **DEV-032 "frames identical":** measured within an encoder tolerance after decoding (conflict 3).
- **CHAR-01 AC2 "every screen":** the screens that list characters in M6 are Character Studio and the editor.

## Files to change

- **`app/src/shared/`:**
  - `evaluator/`: rig evaluation and swap variants;
  - `commands/`: characters, parts, swap sets, re-parenting, add to scene;
  - `schema/projectRules.ts`: the part limit;
  - a readiness function.
- **`app/src/renderer/`:**
  - `stage/`: part display items;
  - `features/characters/` (new): Character Studio;
  - `features/editor/`: character layers, part selection, part and swap keys, the timeline's part and swap tracks;
  - `shell/screens.ts`: Character Library becomes built.
- **`app/test/` and `app/e2e/`:**
  - rig math and swap fallback;
  - commands with undo, and cycle refusal;
  - readiness;
  - Character Studio component tests;
  - an e2e test that builds a cut-out character, animates it, exports it and compares the result with the preview.
- **`experiments/character-parts/RESULTS.md`** (the DEV-032 results note).
- **Docs:** task records, evidence, TASKS.md, DD-20, an M6 report, a note on DEC-034, SECURITY §3.

## Dependencies to install

None. The e2e comparison decodes the preview screenshot and the exported frame with the development FFmpeg (DEC-044), as the M4 tests do.

## Risks

- **Size.** A new screen with a rig canvas, plus editor changes. Each step is committed separately.
- **Fixture images.** The tests build part images in code (solid colours), as the M4 tests did. There are no real character drawings for a visual check against the screenshots.
- **The voice branch** (conflict 6).

## Verification

| Check | Command |
|---|---|
| Type check, import rules, unit and component tests | the node commands in CLAUDE.md |
| Build and desktop tests | the node build and e2e commands in CLAUDE.md |
| Part animation (DEV-032) | the e2e export compared with the preview at chosen frames |
| Task records and completion | `validate_task.py` on each record; `check_completion.py` |
| Docs and design baseline | `python3 tools/docs/check_docs.py`; `python3 design/tools/verify/verify_package.py --no-write` |
| Design | Compare with `04-characters.png`, `characters-rigging.png` and `characters-expressions.png` |

## Needs approval

1. **Scope:** option A (recommended) or option B.
2. **DEV-032 in production code** as M6's first step, with its results note in `experiments/`. "Frames identical" is accepted as the same rendering code, checked within an encoder tolerance after decoding. Recommended: yes.
3. **Records:** waive DEV-080's open parts (ANIM-04, ANIM-05, SYS-06) as a dependency of DEV-100. DEV-100 starts after DEV-032.
4. **Build on DEC-034 (PROPOSED).** DEV-032 provides its validation item 2; the status stays PROPOSED until you approve it.
5. **Deleting a character used in scenes.** Recommended: ask first, naming the scenes, then remove its layers too, as one undo step.
6. **Rotation limits:** canvas and typed edits are clamped with a message, and stored keys are evaluated as stored (CHARACTER_ENGINE §3.2). Recommended: as specified.
7. **The part limit:** 64 parts per rig **[A]**. Recommended: yes.
8. **The reduced Character Studio** as above, recorded as DD-20 in `design/docs/`, with the Animations tab left out (conflict 5).
9. **Commits** on `feat/req-07-characters` after each step, then a push and pull request when M6 is ready.

## Change history

| Date | Change |
|---|---|
| 2026-12-13 | Created (M6, task plan) |
| 2026-12-13 | Approved by the owner as recommended (option A) |
| 2026-12-14 | M6 approved by the owner (M6 report §10) |
