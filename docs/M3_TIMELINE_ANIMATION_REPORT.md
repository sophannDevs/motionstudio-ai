# M3 timeline and animation report (Phase 9)

- **Status:** APPROVED by the owner, 2026-12-13 (§10) · **Date:** 2026-12-13 · **Branch:** `feat/req-07-timeline-animation` (from `main` at `30df908`)
- **Plan:** [M3_PLAN.md](05-development/tasks/M3_PLAN.md), approved by the owner on 2026-12-13 ("Approve M3 as recommended").
- **Tasks:** [DEV-047](05-development/tasks/DEV-047.md), [DEV-062](05-development/tasks/DEV-062.md) (TIME-05 AC1), [DEV-081](05-development/tasks/DEV-081.md) (ANIM-03, CAM-01, CAM-02), [DEV-090](05-development/tasks/DEV-090.md) (M3 subset).
- **Decisions:** [DEC-043](08-decisions/DECISION_LOG.md#dec-043--m3-key-timeline-and-playback-rules-as-built), PROPOSED; design decisions DD-16 (reduced timeline) and DD-17 (DQ-16 settled as REQ-03), approved with the plan.

## 1. Summary

M3 makes the editor animate.
- **Keys:** every property of a layer can be keyed at the playhead, from the inspector's key buttons or with K. Once a property has keys, an edit on the canvas or in the inspector writes a key. Eases: linear, ease in, ease out, ease in-out, hold and a custom curve.
- **Camera:** position, zoom and roll (at most ±15°) with keys; Camera and Stage views; safe areas.
- **Timeline:** one track per layer in the layers panel's order, camera first. Clips can be moved, trimmed and split, with snapping. A move that would overlap another clip is refused with a message. Key diamonds can be dragged, and tracks can be reordered, hidden and locked.
- **Playback:** play, pause, step, go to start or end, loop, and the shuttle keys (Alt+L, Alt+J). The in/out range is set with I and O, and cleared with Alt+X.
- **Undo across three editors:** 20 edits made on the canvas, in the inspector and on the timeline undo back to a byte-identical `project.json`, and redo again (TIME-05 AC1).
- **Results** (macOS, 2026-12-13): type check, import rules, 350 unit and component tests and 49 end-to-end tests pass. The design baseline check passes.
- **Reviews:** security, architecture, UI and QA reviewed the branch. Nothing was blocking. The fixes are in `a53b098`; what is left is in §8 and §9.

## 2. Scope delivered

| Task | What M3 delivers | State |
|---|---|---|
| DEV-081 | Keys and eases in the evaluator (`app/src/shared/evaluator/ease.ts`, `evaluate.ts`) and key commands (`app/src/shared/commands/keys.ts`). The camera layer's keys and roll limit. The Camera and Stage views with safe areas (`CanvasView.tsx`). The inspector's key buttons and ease section | Ready for approval |
| DEV-090 (M3 subset) | The timeline (`Timeline.tsx`): tracks in layer order (REQ-03, DD-17), clip move, trim and split, snapping, overlap refusal, the in/out range, key diamonds. Clip and range commands (`app/src/shared/commands/clips.ts`); time helpers (`app/src/shared/time/`) | Ready for approval |
| DEV-047 | Playback (`app/src/renderer/playback/transport.ts`, `Transport.tsx`): a frame-snapped transport behind a `Clock` interface, the system timer in M3 (DEC-022 note), loop over the range, the shuttle | Ready for approval |
| DEV-062 (TIME-05 AC1) | The 20-edit undo and redo test across the canvas, the inspector and the timeline (`app/test/dom/timeline.test.tsx`) | Ready for approval |

Not in M3, as planned: text layers, motion presets, scene editing, the Preview screen, SYS-07, audio and export (M4). DEV-061 was waived for DEV-090 by the owner with the plan.

## 3. Commits

| Commit | Content |
|---|---|
| `79a0431` | M3 plan and task records |
| `a5d8a05` | The owner's approval of the plan; DD-16, DD-17; note on DEC-022 |
| `0f681ec` | Keyframes, eases, clip and range commands |
| `b093bc8` | Timeline, transport, keyframe inspector, camera views |
| `02f6079` | M3 tests; fixes for stale inspector values and clip selection |
| `a53b098` | Fixes for the four reviews |
| `ef45783` | Documents, evidence and this report |
| (this commit) | Review of the documents: [A] markers, task scope on approval |

No dependency was added: `git diff --stat 30df908 -- app/package.json app/pnpm-lock.yaml app/src/main app/src/preload` prints nothing.

## 4. Deviations from the specifications

Recorded as [DEC-043](08-decisions/DECISION_LOG.md#dec-043--m3-key-timeline-and-playback-rules-as-built):
- A keyed edit lands on the frame where the gesture or the typing began; drags and seeks stop playback.
- Interpolated values are clamped to the property's limits, and the camera roll to ±15°, so a custom curve that overshoots stays in range. ANIMATION_ENGINE §4 allows overshoot; whether to clamp is an owner question (§10).
- Saved files sort every object's keys, not only the entity maps (extends DEC-042).
- The transport's `Clock` is the system timer until audio arrives in M4.

Also updated: ANIMATION_ENGINE §6 now shows the `StageRenderer` interface as built in M2 (DEC-042).

Recorded as DD-16: the reduced timeline. Left out until their features arrive: Overwrite and Insert, "+ Track", audio tracks, the workflow bar, the menus, Preview and Export, the AI Director.

Values chosen in M3 that no specification sets, marked [A] in the code: a new key's ease is linear; the Stage view is at 75 % zoom; safe areas at 93 % and 90 %; timeline zoom 10 to 600 px per second (80 at first); at most 2000 ruler labels. Key diamonds are 24 px for the WCAG 2.5.8 target size, not an assumption.

## 5. Security controls added

Details in [SECURITY.md](06-quality/SECURITY.md) §3, M3 note. M3 adds no IPC channel, file access, network request or dependency. The security review's findings were all about denial of service from a crafted project, and are fixed:
- the ruler draws at most 2000 labels, however long the project;
- the timeline groups clips and keys once per document change, not once per frame;
- playback re-renders only the playhead, not every track;
- key drags no longer use non-null assertions or `Math.min(...spread)` over unbounded arrays.

`pnpm audit --prod` (2026-12-13): "No known vulnerabilities found". The production licences are unchanged from M2.

## 6. Test evidence

Run on macOS (Darwin 27.0.0, Apple silicon), Electron 45.7.0, 2026-12-13, at commit `a53b098`:

| Command | Result |
|---|---|
| `pnpm -C app typecheck` | Pass |
| `pnpm -C app lint:imports` | Pass: 85 files checked, 0 problems |
| `pnpm -C app test` | Pass: 20 files, 350 tests |
| `pnpm -C app build` | Pass |
| `pnpm -C app test:e2e` | Pass: 6 files, 49 tests; no Electron process left running |
| `python3 design/tools/verify/verify_package.py --no-write` | Pass |
| `python3 tools/docs/check_docs.py` | 0 problems |

What the new tests cover:
- **Keys and time (unit, 22 in `keys.test.ts`):** every ease, interpolation and clamping, key commands, the camera and its roll limit, overshoot clamping, clips and the asset override, the range, time helpers, DD-17 placement, and byte-identical saves when a property is put back.
- **Transport (unit, 4):** the playhead moves by elapsed time onto frame starts, stops on the last frame, loops inside the range, and shuttles backwards and faster.
- **Editor (component, 19 in `timeline.test.tsx`):** tracks in layer order, reorder and undo, hide and lock in both directions, split, overlap refusal, key buttons and eases, the range, keyboard transport, key diamonds from the keyboard, a typed value landing on the frame where typing began, the shuttle, Delete on the camera, the ruler cap, and the 20-edit undo and redo test.
- **Editor (end-to-end, 9 in `timeline.e2e.test.ts`):** keyed motion checked by reading canvas pixels, Space play, trim with the Undo label, split with overlap refusal, dragging a track with undo, the Stage view and the roll limit, save, and no outside requests.

Per-task evidence: `docs/05-development/evidence/DEV-047.json`, `DEV-062.json`, `DEV-081.json` and `DEV-090.json`.

## 7. Review findings and what was done

**Architecture (system-architect agent):**
- High, fixed: a key drag checked order against the previewed document but applied to the gesture's base, so two keys could end up at one time.
- Fixed: keyed edits could land on the wrong frame (a drag during playback, typing before a seek); seeks during playback snapped back; overshooting curves could pass the limits; an undo that put a property back changed the saved key order; a misleading comment.
- Recorded in DEC-043: `Clock` is too thin for the audio clock in M4.

**Security (security-reviewer agent):** risk MEDIUM, denial of service only. M3-1 to M3-4 fixed (§5). It confirmed that M3 adds no network, `eval` or file access, and that shortcuts are ignored while typing.

**UI (ui-ux-reviewer agent):**
- Fixed: key diamonds work from the keyboard (F1) and are 24 px (F2); keyboard seeks announce the timecode (F3); the selected track has `aria-pressed` and bold text, not only a tint (F4); the grip's title names the keyboard route (F5); eye and lock no longer have both a changing name and `aria-pressed` (F6); an empty timeline says how to add a track.
- Already handled: F7 (the zoom slider's arrow keys are not taken by shortcuts, because inputs count as typing).
- Its note that DD-14 to DD-17 were missing was wrong: all four rows are in `design/docs/DESIGN_DECISIONS.md`.

**QA (qa-engineer agent):** the tests it asked for were added (§6), except the layers-panel reorder shown in the timeline, which is covered only through the shared document. Criteria status in §8.

## 8. Known limitations

- macOS only. Windows (B-05) and the Intel tier (B-06) were not run; playback smoothness with many layers was not measured.
- **Acceptance criteria status** (QA review, updated after the fixes):
  - **Pass:** ANIM-03 AC2 and AC3; CAM-01 AC1 and AC3; REQ-03 AC2, AC3 and AC4; TIME-01 AC2; TIME-02 AC3 and AC4; TIME-04 AC4; TIME-05 AC1.
  - **Partial:** ANIM-03 AC1 (no motion-path display); CAM-01 AC2 (no interface test); CAM-02 AC1 (the views exist; framing is not measured); TIME-01 AC1 (reorder tested from the timeline only); TIME-02 AC1 and AC2; TIME-03 AC1 and AC2; TIME-05 AC2 (the Undo button names the command; there is no Edit menu yet).
  - **Not covered:** CAM-02 AC2 (the Preview screen); TIME-01 AC3 (audio, M4); TIME-03 AC3 (the hardware tiers); REQ-02 AC1 and AC2 (Export, M4).
- No audio: playback is silent, and the clock is the system timer.
- One scene is shown at a time in the canvas; the timeline shows all scenes.

## 9. Remaining risks

- **The audio clock in M4** will change the `Clock` interface (DEC-043, Consequences).
- **Reverse and fast playback** have no audio rule yet.
- **Export in M4** still needs `readPixels`, a "frame ready" wait and an OffscreenCanvas path (ANIMATION_ENGINE §6).
- **Timeline speed** with many keys was not measured; the grouping is per document change.

## 10. Owner decisions needed

1. **Approve M3** for merging, after reviewing the pull request.
2. **DEC-043:** the key, timeline and playback rules in §4. Recommended: approve as PROPOSED until M4 validates them.
3. **Clamp overshooting curves?** Recommended: yes, as built, so the camera roll and the scale and opacity limits always hold.
4. **Audio at fast or reverse speeds in M4.** Recommended: silent, as most editors do.
5. **The PARTIAL and NOT COVERED criteria** in §8 move to later milestones. Recommended: accept.
6. **What closes on approval.** As with DEV-060 and DEV-080 in M2, only the M3 parts close: DEV-062 and DEV-081 in full, the M3 part of DEV-047 (the audio clock stays for M4) and the M3 subset of DEV-090 (TIME-06, STORY-01, AUDIO-01 to AUDIO-03, SYS-07, TIME-01 AC3 and the Export parts of TIME-04 stay open). Recommended: accept; M4 planning picks up the rest.

**Owner response (2026-12-13).** "Approve M3 and all six decisions as recommended; I'll merge PR #8." Recorded as: DEV-062 and DEV-081 COMPLETED, the DEV-047 M3 part and the DEV-090 M3 subset COMPLETED (the rest stays for M4 and later); a note on DEC-043 (still PROPOSED); overshooting curves stay clamped; M4 plays no audio at fast or reverse speeds; the PARTIAL and NOT COVERED criteria move to later milestones.

## 11. Next milestone

M4 (audio, the Preview screen and export) starts only when the owner approves.

## Change history

| Date | Change |
|---|---|
| 2026-12-13 | Created at the end of M3 |
| 2026-12-13 | [A] values corrected in §4; §10 item 6 on what closes on approval |
| 2026-12-13 | Owner approval recorded in §10 |
