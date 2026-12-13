# M2 scene editor report (Phase 9)

- **Status:** APPROVED by the owner, 2026-12-13 (§10) · **Date:** 2026-12-13 · **Branch:** `feat/req-07-scene-editor` (from `main` at `2deaf5e`)
- **Plan:** [M2_PLAN.md](05-development/tasks/M2_PLAN.md), approved by the owner on 2026-12-13 ("Approve M2 as recommended").
- **Tasks:** [DEV-046](05-development/tasks/DEV-046.md), [DEV-060](05-development/tasks/DEV-060.md) (M2 part), [DEV-080](05-development/tasks/DEV-080.md) (M2 subset).
- **Decisions:** [DEC-042](08-decisions/DECISION_LOG.md#dec-042--m2-scene-editor-rules-and-interfaces-as-built), PROPOSED; design decision DD-15 (reduced editor layout, approved with the plan).

## 1. Summary

M2 lets a user open a project in the editor, place images on the canvas as backgrounds and objects, and arrange them.
- **Editor:** after Home opens or creates a project, the editor opens. It has an asset rail (Media, Backgrounds, Objects), a layers panel, the canvas, a Properties inspector and a status bar (DD-15).
- **Layers:** add from an asset, rename, hide, lock, duplicate, delete, group, ungroup and reorder. The canvas and the layers panel show the same order.
- **Canvas:** select, move, resize and rotate with handles; arrow keys nudge by 1 px (Shift: 10 px); snapping guides at the canvas edges and centre (Alt turns them off); Esc cancels a drag; locked layers refuse edits with a message.
- **Inspector:** X, Y, width, height, rotation, opacity and anchor, editing the same stored values as the canvas, with range messages.
- **Undo:** each drag, run of nudges or typed value is one undo step; the Undo and Redo buttons name the command (for example "Undo Move “Desk”").
- **Library:** "Add to scene" as a background or an object.
- **Results** (macOS, 2026-12-13): type check, import rules, 305 unit and component tests and 40 end-to-end tests pass. The design baseline check passes.
- **Reviews:** security, architecture, UI and QA reviewed the branch. Nothing was blocking; the fixes are in `8f92fc7`, and what is left is in §8 and §9.

## 2. Scope delivered

| Task | What M2 delivers | State |
|---|---|---|
| DEV-046 | The evaluator (`app/src/shared/evaluator/`): layer transforms, groups and the camera of ANIMATION_ENGINE §3 as a pure function from the document and a tick to a display list. The `StageRenderer` interface and its PixiJS implementation (`app/src/renderer/stage/`), with placeholders for missing media and texture reload after a lost WebGL context | Ready for approval |
| DEV-060 (M2 part) | Gestures (`begin`, `preview`, `commit`, `cancel`) and a merge key in the project store; command labels on history entries, shown on Undo and Redo | Ready for approval |
| DEV-080 (M2 subset) | The editor screen (SCR-08, reduced by DD-15) with layers (ANIM-01) and the canvas and inspector (ANIM-02) for background, object and group layers; "Add to scene" in the Library | Ready for approval |

Not in M2, as planned: characters (MS-06, after DEV-032), keys, presets, text editing, the camera tools, the timeline and playback (M3), export (M4).

## 3. Commits

| Commit | Content |
|---|---|
| `eeadf5c` | M2 plan, task records, DD-15 |
| `b1ec2bb` | Evaluator, layer commands, one undo step per gesture |
| `e054292` | PixiJS 8.23.0 (owner-approved), the stage renderer and the editor screen |
| `8f92fc7` | Fixes for the four reviews |
| `f5bcfd7` | Documents, evidence and this report |

## 4. Deviations from the specifications

Recorded as [DEC-042](08-decisions/DECISION_LOG.md#dec-042--m2-scene-editor-rules-and-interfaces-as-built):
- Groups and the camera are always active; clips decide only when image layers are drawn. A new layer gets one clip over the whole project.
- The `StageRenderer` interface differs from ANIMATION_ENGINE §6: it adds `onTexture`, `onContextRestored` and `invalidate`, and loads textures itself instead of taking a `textures` member.
- Ungroup is approximate when a group has non-uniform scale and rotated children, or values at a limit.
- History entries have a label but no ID or selection; Undo does not restore the selection.
- "Edit menu" in TIME-05 AC2: the app has no native Edit menu yet, so the command name is shown on the header's Undo and Redo buttons.

Recorded as DD-15: the reduced editor layout. The screen leaves out the timeline, playback, the Animation and Effects tabs, the Camera and Stage toggle, the workflow bar, the AI Director, the task indicator, the other rail items, and Preview and Export.

Values chosen in M2 that no specification sets (not marked in the code): the merge window of 1.5 s, the snap distance of 6 screen px, the duplicate offset of 20 px, and the value limits (scale 1 % to 1000 %, zoom 0.1 to 10).

## 5. Security controls added

Details in [SECURITY.md](06-quality/SECURITY.md) §3, M2 note.
- PixiJS runs without `'unsafe-eval'` in the CSP, through its `pixi.js/unsafe-eval` module.
- `ms-media:` answers CORS only for the app's own origin, with `Vary: Origin`.
- Text layers are drawn only up to a size cap.
- PixiJS's bundled agent skill is not approved ([AI_DEVELOPMENT_SECURITY.md](06-quality/AI_DEVELOPMENT_SECURITY.md) §10).
- `pnpm audit --prod` (2026-12-13): "No known vulnerabilities found". Production licences, from `pnpm licenses list --prod`: MIT (18 packages, including pixi.js), ISC (2), BSD-3-Clause (2), OFL-1.1 (3, the fonts).

## 6. Test evidence

Run on macOS (Darwin 27.0.0, Apple silicon), Electron 45.7.0, 2026-12-13, at commit `8f92fc7`:

| Command | Result |
|---|---|
| `pnpm -C app typecheck` | Pass |
| `pnpm -C app lint:imports` | Pass: 76 files checked, 0 problems |
| `pnpm -C app test` | Pass: 17 files, 305 tests |
| `pnpm -C app build` | Pass |
| `pnpm -C app test:e2e` | Pass: 5 files, 40 tests; no Electron process left running |
| `python3 design/tools/verify/verify_package.py --no-write` | Pass |
| `python3 tools/docs/check_docs.py` | 0 problems |

What the tests cover:
- **Evaluator:** the transform golden values of ANIMATION_ENGINE §11, groups, the camera view, clip activity and the front-to-back order.
- **Layer commands:** every command, the camera staying first, locks inherited from groups, ungroup baking the transform and removing the group's clips, and limits.
- **Store:** one entry per gesture, cancel, merged nudges, Redo, and undo restoring the same saved bytes.
- **Editor (component tests, 10):** the layers tree and its keys, the inspector fields and messages, lock and missing-file cues.
- **Editor (end-to-end, 12):** open a project, add a background and two objects from the Library, move, resize, rotate, nudge, snap with guides and Alt, group, undo and redo, lock, save and reopen. Canvas pixels are read in Electron to check that the images are drawn where the document says.

Per-task evidence: `docs/05-development/evidence/DEV-046.json`, `DEV-060.json` and `DEV-080.json`.

## 7. Review findings and what was done

**Security (security-reviewer agent):** risk LOW, nothing blocking.
- Fixed: the text-size cap (M2-S1) and a depth and cycle guard when walking a subtree (M2-S2), with tests.
- M2-S3: pnpm offers to approve PixiJS's bundled agent skill. Left unapproved and recorded (§5).

**Architecture (system-architect agent):**
- Fixed: texture reload after a lost WebGL context, the merge window (1.5 s), Save As committing an open gesture, ungroup removing the group's clips, and new layers getting a clip over the whole project as planned.
- Recorded in DEC-042: groups always active, the `StageRenderer` changes, approximate ungroup, history without ID and selection.
- Open for M3: edit paths write `base` values, so a drag on an animated property must write a key (the inspector shows animated values read-only now); the clip `assetId` override is not applied.

**UI (ui-ux-reviewer agent):**
- Fixed: focus rings on the canvas and the tree, eye and lock toggles always visible at 24 px, the selected row's left bar (DD-07), "(file missing)" and "(locked by its group)" cues, a "Try again" button when the canvas cannot start, announcements of moves and nudges, the inspector status line, and a plain "Properties" heading instead of tabs (DD-15).
- Open: some text uses an 11 px size not in the tokens; the tree has no `aria-setsize` and `aria-posinset` and no jump between parent and child; colour contrast was not measured.

**QA (qa-engineer agent):** added tests for guides, Alt, Redo, every handle, missing files, Shift+L and ungroup clips. Still not covered: losing and restoring the WebGL context, the camera on the canvas.

## 8. Known limitations

- macOS only. Windows (B-05) and the Intel tier (B-06) were not run; drag speed with many layers was not measured.
- **Acceptance criteria that stay PARTIAL:**
  - ANIM-01 AC2: checked for the canvas and the layers panel; the timeline part waits for M3.
  - ANIM-07 AC1: the editor draws from the evaluator's display list; the scrub-latency target needs both tiers. AC2 (preview equals export) needs export (M4).
  - TIME-05 AC1 (three editors) waits for M3; AC2 is checked on the Undo button, as there is no Edit menu; AC3 is Deferred; AC4 (depth 100, DD-13) is unchanged from M1.
- The camera layer is listed in the layers panel; the inspector shows a note instead of fields, and the camera cannot be edited (CAM-01, M3).
- One scene is shown at a time; the scene list is a select.

## 9. Remaining risks

- **Keys in M3** will change how drags and the inspector write values (DEC-042, Consequences).
- **Export in M4** needs `readPixels`, a "frame ready" wait and an OffscreenCanvas path in the renderer (TE-14).
- **PixiJS size:** about 80 MB unpacked (`npm view pixi.js@8.23.0`, 2026-12-13); the effect on the packaged app was not measured.

## 10. Owner decisions needed

1. **Approve M2** for merging, after reviewing the pull request.
2. **DEC-042:** the editor rules and interface changes in §4. Recommended: approve as PROPOSED until M3 and M4 validate them.
3. **PixiJS's bundled agent skill:** keep it unapproved. Recommended: yes.
4. **The PARTIAL criteria** in §8 move to M3 and M4. Recommended: accept.

**Owner response (2026-12-13).** "Approve M2 and all four decisions as recommended; I'll merge PR #7." Recorded as: DEV-046 COMPLETED, the DEV-060 M2 part and the DEV-080 subset COMPLETED; a note on DEC-042 (still PROPOSED); the PixiJS agent skill stays unapproved; the PARTIAL criteria move to M3 and M4.

## 11. Next milestone

M3 (keys, presets, text, camera, timeline and playback) starts only when the owner approves.

## Change history

| Date | Change |
|---|---|
| 2026-12-13 | Created at the end of M2 |
| 2026-12-13 | Owner approval recorded in §10 |
