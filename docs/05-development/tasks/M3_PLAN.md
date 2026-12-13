# Plan · M3 Timeline and animation

- **Status:** APPROVED by the owner, 2026-12-13 ("Approve M3 as recommended": option A, DEV-081 and DEV-062, the DEV-061 waiver, DQ-16 as REQ-03, the timer clock, DD-16, commits on this branch) · **Implementation:** ready for approval, see [M3_TIMELINE_ANIMATION_REPORT.md](../../M3_TIMELINE_ANIMATION_REPORT.md) · **Date:** 2026-12-13 · **Branch:** `feat/req-07-timeline-animation` (from `main` at `30df908`)
- **Records:** [DEV-047](DEV-047.md), [DEV-090](DEV-090.md); [DEV-081](DEV-081.md), [DEV-062](DEV-062.md).
- **Brief:** "M3 — Timeline and Animation": animate objects with editable keyframes (`Prompt 9.md`, §9). ROADMAP §6 maps it to MS-04 and MS-05, with MS-05's audio in M4.
- **Context loaded:**
  - ROADMAP §4 and §6; TASKS.md §5 (DEV-047, DEV-060, DEV-080, DEV-090).
  - FEATURES ANIM-03 to ANIM-05, CAM-01, CAM-02, TIME-01 to TIME-06, STORY-01, SYS-06, SYS-07, with their criteria (§8).
  - REQ-02 and REQ-03 (`design/docs/PRODUCTION_HANDOFF_REQUIREMENTS.md`).
  - ANIMATION_ENGINE §4, §7 and §8; INTERACTION_SPEC §4, §5 and §9; DESIGN_GAP_ANALYSIS DQ-16 and DQ-21; MVP_SCOPE PQ-08.
  - The screenshot `design/screenshots/1440x900/08-main-editor.png`.
  - The [M2 report](../../M2_SCENE_EDITOR_REPORT.md) §8 and §9, and DEC-042's consequences.
  - Project schema v1 (`app/src/shared/schema/project.ts`). It already has keys with eases and bezier curves, clips, scenes, the in/out range and text layers. It has no `Clip.presetId`.

## Readiness

**READY WITH CONDITIONS.** M2 is merged (`30df908`). DEV-046 is Done, so DEV-047 can start. The conditions are under "Needs approval".

## Conflicts found (not resolved here)

1. **Two records that M3 needs are closed.** DEV-080 (MS-04) and DEV-060 (TIME-05) were COMPLETED for their M2 parts, and COMPLETED is final (TASK_LIFECYCLE). Their remaining work has no open record.
2. **DEV-090 cannot start under the harness.** It depends on DEV-061, the MS-02 exit, which has not started.
3. **Motion presets are blocked by two open questions.** DQ-21 (bake keys or stay linked) and PQ-08 (which presets) are both open. Applying a preset also needs `Clip.presetId`, which schema v1 does not have, so a schema change would be needed.
4. **DQ-16 is open:** where a new track goes, what lock blocks, and whether clips move between tracks. REQ-03 says a new track goes directly above the selected one, and INTERACTION_SPEC §4 says REQ-03 wins.
5. **The playback clock.** DEV-047 is named "with the audio clock" (DEC-022, PROPOSED), but M3 has no audio. Audio arrives in M4.
6. **Range and Preview need Export.** REQ-02 AC1 to AC3 and TIME-06 involve the Export and Preview screens (M4).
7. **The camera's limits.** CAM-01 AC1 limits camera rotation to ±15°. M2 does not enforce this.

## Scope

**Option A (recommended): animation, timeline, playback and camera.**
1. **Keyframes (ANIM-03), new DEV-081:**
   - keys per property, with the linear, in, out, in-out, hold and custom bezier eases of ANIMATION_ENGINE §4, and clamping outside the first and last key;
   - a key button per property in the inspector;
   - a drag or typed value on a keyed property writes a key at the playhead, not the `base` value (DEC-042, Consequences);
   - selected keys move by one frame with Alt+, and Alt+.;
   - the evaluator applies the clip's `assetId` override.
2. **Camera (CAM-01, CAM-02), new DEV-081:**
   - position, zoom (shown as %) and rotation (limited to ±15°) can be keyed;
   - the camera cannot be deleted, and no track goes above it;
   - a Camera and Stage view toggle, with safe-area guides in the editor.
3. **Timeline (TIME-01, TIME-02), DEV-090:**
   - **Tracks:** one track per visual layer, in the same order as the layers panel; reordering either one updates both in one undo step (REQ-03 AC1 to AC4); hide and lock are shared with the layer.
   - **Clips:** move, trim and split, snapped to frames (snapping can be turned off); overlaps on a track are refused with a message.
   - **Keys:** shown as diamonds on each track.
   - **Ruler:** shows the scene segments.
4. **Playback (TIME-03), DEV-047:**
   - play, pause, step, loop and seek, by keyboard and pointer, with the keys decided in DD-08 (Space to play and pause, Alt+J and Alt+L to shuttle, L to loop, K to add a key);
   - the clock sits behind an interface, so the audio clock can replace it in M4.
5. **In/out range (TIME-04, editor part), DEV-090:** I, O and Alt+X; out-of-range values are corrected with a message; looping plays the range.
6. **Undo across three editors (TIME-05 AC1), new DEV-062:** a test with 20 edits across the canvas, inspector and timeline, then 20 undos back to an identical `project.json`, then 20 redos.
7. **Docs:** bring ANIMATION_ENGINE §6 in line with the `StageRenderer` as built (DEC-042), before M4.

**A follow-up milestone before M4** (planned after M3) would cover:
- text layers with Khmer and Korean (ANIM-05, SYS-06);
- motion presets (ANIM-04, once DQ-21 and PQ-08 are decided);
- adding and renaming scenes (STORY-01);
- the Preview screen (TIME-06).

**Option B: all of MS-04 and the visual part of MS-05 in M3.** This is option A plus that follow-up. It needs DQ-21 and PQ-08 decided now, a schema change for `presetId`, and a native Khmer reader. It roughly doubles M3.

## Reduced timeline layout (DD-16, if approved)

**Added to the editor of DD-15:**
- the transport bar under the canvas, with time, step, play and loop;
- the timeline panel, with a toolbar (split, delete, snap toggle, zoom), the ruler with scene segments, the playhead, the in/out range, and one track per visual layer showing its clips and key diamonds;
- the Camera and Stage toggle;
- an "Animation" heading for keys in the inspector.

**Still left out:**
- the Overwrite and Insert modes;
- "+ Track" (layers are added from the asset rail);
- the timeline's audio tracks (M4);
- the workflow bar, the menus, and Preview and Export (M4);
- the AI Director (Deferred).

## Not in M3

- Audio (M4), export and preview-equals-export (M4).
- Characters (MS-06, after DEV-032).
- Text, presets, scene editing and the Preview screen (option A only).
- Workspaces (SYS-07, Should).
- Windows (B-05) and the Intel tier (B-06).

## Acceptance criteria expected to stay PARTIAL

- **TIME-03 AC3** (dropped frames on both tiers) needs B-05 and B-06.
- **TIME-04** (REQ-02 AC1 to AC3) needs Export (M4); only AC4 and the editor part are checked.
- **CAM-02 AC2** (safe areas match Preview) needs the Preview screen.
- **ANIM-07 AC2** stays for M4.
- **TIME-01 AC3** (mute and solo on audio tracks) needs audio (M4).

## Files to change

- **`app/src/shared/`:**
  - `evaluator/`: keys, eases, the bezier solver, the `assetId` override;
  - `commands/`: keys, clips, range and camera limits;
  - `timeline/` (new): snapping, frame and time helpers.
- **`app/src/renderer/`:**
  - `features/editor/`: timeline panel, transport, key controls, view toggle, safe areas;
  - `playback/` (new): the clock and transport state.
- **`app/test/` and `app/e2e/`:** eases and golden values, clip and key commands, REQ-03 order, the 20-edit undo test, and a playback e2e that checks the canvas changes over time.
- **Docs:** the task records, evidence, TASKS.md, an M3 report, DD-16, a note on DEC-022, ANIMATION_ENGINE §6.

## Dependencies to install

None. The bezier solver is written from ANIMATION_ENGINE §4; the reference code in `experiments/animation-engine/` is refactored, not copied (DEC-038).

## Risks

- **Size.** Three editors and playback; each step is committed separately, so a stop leaves a working app.
- **Playback smoothness** on the Intel tier is not measured (B-06).
- **The keyed-drag rule** changes how M2's drags and the inspector write values; the M2 tests guard the unkeyed path.

## Verification

| Check | Command |
|---|---|
| Type check, import rules, unit and component tests | `pnpm -C app check` |
| Build and desktop tests | `pnpm -C app build && pnpm -C app test:e2e` |
| Dependencies | `pnpm -C app audit --prod` |
| Task records and completion | `validate_task.py` on each record; `check_completion.py` |
| Docs and design baseline | `python3 tools/docs/check_docs.py`; `python3 design/tools/verify/verify_package.py --no-write` |
| Design | Compare the editor with `08-main-editor.png` |

## Needs approval

1. **Scope:** option A (recommended) or option B.
2. **Records:**
   - new IDs DEV-081 (the M3 part of MS-04: ANIM-03, CAM-01, CAM-02) and DEV-062 (TIME-05 AC1 across three editors), added to TASKS.md;
   - waive DEV-061 as a dependency of DEV-090, for TIME-01, TIME-02 and TIME-04 only.
3. **DQ-16, as REQ-03 says** (recommended): a new track goes directly above the selected one and never above the camera; lock blocks every edit; clips do not move between tracks in the MVP.
4. **Playback clock:** in M3, a clock from the system timer behind an interface. The audio clock (DEC-022) takes over in M4. Recorded as a note on DEC-022.
5. **Reduced timeline layout** as above, recorded as DD-16 in `design/docs/`.
6. **Commits** on `feat/req-07-timeline-animation` after each step, then a push and pull request when M3 is ready.
7. **Option B only:** DQ-21 (recommended: applying a preset bakes editable keys), PQ-08 (the preset list), and a schema change adding `Clip.presetId`.

## Change history

| Date | Change |
|---|---|
| 2026-12-13 | Created (M3, Stage A) |
| 2026-12-13 | Approved by the owner as recommended (option A) |
| 2026-12-13 | Implementation ready for approval (M3 report) |
| 2026-12-13 | M3 approved by the owner |
