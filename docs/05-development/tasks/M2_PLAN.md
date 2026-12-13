# Plan · M2 Scene Editor (DEV-046, DEV-060 part, DEV-080 subset)

- **Status:** APPROVED by the owner, 2026-12-13; built, report in [M2_SCENE_EDITOR_REPORT.md](../../M2_SCENE_EDITOR_REPORT.md) ("Approve M2 as recommended": scope without characters, PixiJS 8.23.0, the DEV-080 waiver, the reduced editor layout as DD-15, commits on this branch) · **Date:** 2026-12-13 · **Branch:** `feat/req-07-scene-editor` (from `main` at `2deaf5e`)
- **Records:** [DEV-046](DEV-046.md), [DEV-060](DEV-060.md), [DEV-080](DEV-080.md).
- **Brief:** "Arrange backgrounds, characters and objects on a canvas" (`Prompt 9.md`, §9). ROADMAP §6 maps the brief's M2 to MS-04 (layers, canvas) and MS-06 (characters, after DEV-032).
- **Context loaded:**
  - ROADMAP §4 and §6; TASKS.md §5 (DEV-046, DEV-060, DEV-080, DEV-032).
  - FEATURES ANIM-01, ANIM-02, ANIM-07, TIME-05, CHAR-07, with their criteria (§8).
  - ANIMATION_ENGINE §3, §5, §6, §11, §12 and the Phase 8 note.
  - SCREEN_SPECIFICATIONS SCR-08; the screenshot `design/screenshots/1440x900/08-main-editor.png`.
  - TECH_STACK §4 and §15 (PixiJS row); EXPERIMENT_REUSE_PLAN rows TE-01 and TE-03.
  - Project schema v1 (`app/src/shared/schema/project.ts`): the layer kinds `background`, `object`, `group` and `camera` exist, so M2 needs no schema change.
  - The [M1 report](../../M1_PROJECTS_ASSETS_REPORT.md) §8, §9 and §11.
  - Every decision is PROPOSED. This plan builds on the renderer proposal (DEC-008), the evaluator design (ANIMATION_ENGINE) and the command layer (DEC-033).

## Readiness

**READY WITH CONDITIONS.** M1 is approved and merged (`2deaf5e`). DEV-043 is Done, so DEV-046 and DEV-060 can start. The open items are under "Needs approval".

## Conflicts found (not resolved here)

1. **Characters cannot be built yet.**
   - The brief's M2 includes characters, but CHAR-07 (add a character to a scene) needs character records (CHAR-01, MS-06), and CLAUDE.md lists DEV-032 (the cut-out part check) as an open condition before character work. DEV-032 has not started.
   - **Proposal:** M2 leaves characters out. Character layers arrive with MS-06, after DEV-032. An image of a character can still be placed as an object layer.
2. **DEV-080 cannot start under the harness.** It depends on DEV-051 (the MS-01 exit, which needs export in M4) and DEV-006 (the owner's inputs, including the preset list PQ-08). **Proposal:** waive both for the ANIM-01 and ANIM-02 subset, as DEV-051 was waived for DEV-070 in M1. Neither feature uses export or presets.
3. **The renderer is not settled.** DEC-008 is PROPOSED, TE-03 is PARTIAL_PASS (macOS part, `docs/POC_READINESS_REPORT.md:63`), and ANIMATION_ENGINE §12 still lists "PixiJS on WebGL or Canvas 2D".

   | Option | For | Against |
   |---|---|---|
   | **A (recommended): PixiJS 8.23.0** behind `StageRenderer` | The candidate in TECH_STACK (MIT; WebGL with automatic context restore). TE-03 passed 9 of 9 on macOS with it. Export (M4) and preview use the same renderer, so choosing now avoids a later switch | A new dependency: about 80 MB unpacked and 10 direct dependencies (`npm view pixi.js@8.23.0`, 2026-12-13). Speed on Intel graphics is NOT VERIFIED (B-06) |
   | B: Canvas 2D | No new dependency; simple | Slower for many layers; DEC-008 would likely switch to PixiJS in M3 or M4, and the renderer would be written twice |

4. **ANIM-07 can only be checked in part.** AC2 (a preview frame equals the exported frame) needs export (DEV-049, M4), and the scrub-latency target needs both hardware tiers (B-05, B-06). Both stay PARTIAL in M2.
5. **Clips decide when a layer is drawn** (owner decision of 2026-12-12, ANIMATION_ENGINE Phase 8 note). M2 has no timeline, so a new layer gets one clip covering the whole project. The timeline edits clips in M3.
6. **The editor screenshot shows much more than M2 builds.** See "Reduced editor layout" below.

## Scope (recommended)

1. **DEV-046: evaluator and renderer.**
   - `src/shared/evaluator/`: the transform, group and camera rules of ANIMATION_ENGINE §3 as a pure function from the document and a tick to a display list (§5). Keys are not interpolated yet; `base` values are used. The TE-01 code in `experiments/animation-engine/` is refactored, not copied (DEC-038).
   - `src/renderer/stage/`: the `StageRenderer` interface (§6) and its PixiJS implementation (option A). Textures load through `ms-media:` by asset ID; missing media draws as a labelled placeholder; a lost WebGL context reloads textures.
2. **DEV-060 part: one undo step per gesture.** Transactions and a merge key in the project store, so a drag or a run of nudges is one step; command names on history entries for the Edit menu.
3. **DEV-080 subset: the editor (SCR-08) for image layers.**
   - **Layers (ANIM-01):** add a background or object from an asset, rename, group and ungroup, hide, lock, duplicate, delete and reorder, each one undo step. The same order on the canvas and in the layers panel.
   - **Canvas (ANIM-02):** select, move, resize and rotate with handles; arrow keys nudge by 1 px, Shift+arrow by 10 px; snapping guides at the canvas edges and centre; locked layers refuse edits with the lock message.
   - **Inspector (ANIM-02):** x, y, scale, rotation, opacity and anchor, editing the same stored values as the canvas.
   - **Library "Add to scene"** (ASSET-03, left over from M1).
4. **Seed and e2e:** the converted demo project opens in the editor; an e2e flow adds a background and two objects, moves, resizes, rotates, groups, undoes, saves and reopens.

The work is committed in small commits after each step, on this branch only.

## Reduced editor layout

Compared with `08-main-editor.png`, M2 builds:
- the header (project name, save state, Undo and Redo);
- the left rail with Media, Backgrounds and Objects, and the asset panel;
- the layers panel;
- the canvas with a fit-to-window zoom and the selection overlay;
- the Properties inspector tab;
- the status bar (scene size, frame rate, layer count).

It leaves out, until their features arrive: the timeline and playback bar (M3), the Animation and Effects inspector tabs (M3, Could), the Camera and Stage toggle (CAM-02, M3), the workflow bar (SYS-08), the AI Director button and drawer (Deferred), the task indicator (DEV-048), the Characters, Text, Audio, Voice and Could rail items, and "Preview & review" and "Export" (M3 and M4). Missing regions are left out, not shown as placeholders, as for Home and Library in DD-14.

## Not in M2

- Characters and CHAR-07 (MS-06, after DEV-032).
- Keyframes, easing, presets, text, camera, timeline, playback (M3).
- Export, `readPixels`, preview-equals-export (M4).
- Windows (B-05) and the Intel tier (B-06).

## Files to change

- **`app/src/shared/`:** `evaluator/` (new), `commands/` (layer commands, new).
- **`app/src/renderer/`:** `stage/` (new), `features/editor/` (new), the project store (transactions, merge key), the router and sidebar entry for the editor, the Library's "Add to scene".
- **`app/test/` and `app/e2e/`:** evaluator golden values, layer commands, store transactions, editor components, an Electron pixel check of the canvas, and the editor e2e flow.
- **Docs:** the task records, evidence, TASKS.md, an M2 report, DEPENDENCIES (PixiJS, if approved), and a design decision for the reduced editor layout.

## Dependencies to install

| Package | Version | Why | Status |
|---|---|---|---|
| pixi.js | 8.23.0 (TECH_STACK §4; latest on npm, 2026-12-13) | The stage renderer (option A) | **Needs approval for `app/`** |

Nothing else. The install is done inside this worktree with its own `node_modules`, so the other session's checkout is not touched.

## Risks

- **WebGL in tests.** jsdom has no WebGL, so renderer pixels are checked in Electron (e2e), and the evaluator is tested as a pure function.
- **Drag performance** with many layers is not measured on the Intel tier (B-06).
- **The scope is three tasks with one large screen.** Each step is committed separately, so a stop leaves a working app.

## Verification

| Check | Command |
|---|---|
| Type check, import rules, unit and component tests | `pnpm -C app check` |
| Build and desktop tests (editor flow, canvas pixels) | `pnpm -C app build && pnpm -C app test:e2e` |
| Dependencies | `pnpm -C app audit` |
| Task records and completion | `validate_task.py` on each record; `check_completion.py` |
| Docs and design baseline | `python3 tools/docs/check_docs.py`; `python design/tools/verify/verify_package.py --no-write` |
| Design | Compare the editor with `08-main-editor.png` and the local preview |

## Needs approval

1. **Scope:** DEV-046, the DEV-060 part and the DEV-080 subset as above, with characters left out until DEV-032 and MS-06.
2. **Renderer:** option A, installing PixiJS 8.23.0 into `app/`.
3. **Waiver:** DEV-051 and DEV-006 as dependencies of DEV-080, for the ANIM-01 and ANIM-02 subset only.
4. **Reduced editor layout** as listed above, recorded as a design decision in `design/docs/`.
5. **Commits** on `feat/req-07-scene-editor` after each step, then a push and pull request when M2 is ready.

## Change history

| Date | Change |
|---|---|
| 2026-12-13 | Created (M2, Stage A) |
| 2026-12-13 | Approved by the owner as recommended |
| 2026-12-13 | Built; see the [M2 report](../../M2_SCENE_EDITOR_REPORT.md) |
| 2026-12-13 | M2 approved by the owner |
