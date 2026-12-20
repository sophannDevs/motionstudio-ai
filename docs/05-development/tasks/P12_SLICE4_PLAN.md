# Plan · Phase 12, slice 4 (DEV-192, DEV-193): ripple edit and more presets

Written for the project owner, who approves the plan before any code. Plan only: no application code, test, config, schema or design file was changed.

- **Status:** APPROVED by the owner, 2026-12-20 ("approve the slice 4 plan with the recommended answers", Needs approval 1 to 10) · **Date:** 2026-12-20 · **Planned from:** `main` at `20dd4e7`.
- **Brief:** "plan slice 4 with no schema change" (owner, 2026-12-20), on the basis of the slice 3 report's next-step option (b) ([P12_SLICE3_REPORT.md](../../P12_SLICE3_REPORT.md) §5, §6).
- **Records:** [DEV-192](DEV-192.md), [DEV-193](DEV-193.md), approved, waiting their turn. Rows added to [TASKS.md](../TASKS.md) §9.
- **Agents used:** none for this plan. Reviews are planned under Verification.
- **Selection rule:** of the items the M0 plan left, only those that need **no schema change and no reversal of an earlier owner decision** are planned. The rest are in "Not in this slice", each with the decision it waits for.

## Context loaded

| Source | Status | Used for |
|---|---|---|
| [P12_M0_PLAN.md](P12_M0_PLAN.md) §8 (P12-05, P12-09, P12-11, P12-12, P12-14, P12-18), §10, §12 | DRAFT, committed | Which rows remain, their schema impact (a or b), their priority |
| [P12_SLICE3_REPORT.md](../../P12_SLICE3_REPORT.md) §5, §6 | Draft, committed | What remains, and the open decisions |
| `docs/01-product/FEATURES.md` rows TIME-02, TIME-07, ANIM-04, CAM-03, CHAR-08, and the §11 Phase 12 rows | Approved for ANIM-08 to ANIM-11 and TIME-08 | The tiers: TIME-07 and CAM-03 are **Could**; CHAR-08 is **Deferred**; the next free IDs are TIME-09 and ANIM-12 |
| `app/src/shared/commands/clips.ts` (whole file) | Code, read only | A clip is `{ id, layerId, start, duration }`; `spanProblem` refuses overlap, a start before 0 and an end past the project; `setSpans` and `deleteClips` are the writers |
| `app/src/shared/commands/presets.ts` (exports, `presetProblem`) | Code, read only | Nine presets; `presetProblem` refuses the camera and locked layers by design |
| `app/src/renderer/features/editor/Timeline.tsx` (`deleteAny`, the clip drag) | Code, read only | Where a ripple action would sit |

Not read, so not claimed: the audio clip commands (`audio.ts`), the Library's preset card layout, the shortcut table, and how many existing tests cover clip deletion.

## Findings that shaped this plan

1. **Ripple is possible with no schema change.** It only changes clip `start` values, through the existing `setSpans` and `deleteClips`, with the existing `spanProblem` check. `grep` finds no "ripple" in `app/src`.
2. **A clip is a visible span; keys are not part of a clip.** Keys live in the layer's `anim` at absolute times (`keys.ts`). So a "ripple delete" that shifts later clips earlier would leave the layer's keys where they were, and the motion would no longer match its span. This is the one real design question of DEV-192 (Needs approval 4). The plan recommends moving **clips only**, saying so in the UI, because moving keys as well reaches across every layer and the audio tracks and has no precedent in this app.
3. **Presets deliberately refuse the camera** (`presetProblem`, "Presets do not apply to the camera"). P12-12 lists "camera zoom and pan", but that would reverse a rule written in DEV-186, and CAM-03 (camera shake and parallax) is Could. So camera presets are a scope decision, not part of this slice.
4. **P12-12's list is partly done.** Fade in, Pop in (scale), Spin (rotate), Shake and Float are built (slice 2). Left from the list: **wave**, **point** and the camera ones. "Point" has no clear 2D meaning (it could be a rotation to a direction or a scale nudge), so it is not planned without a definition from you. Exits are thin: the Library has 3 entrance, 1 exit, 4 emphasis and 1 custom motion (the slice 2 e2e count), so **Slide out** and **Pop out** are proposed as the natural pair of Slide in and Pop in. They are additions beyond the P12-12 list, so they need your word (Needs approval 6).
5. **Everything here is PROPOSED.** Decisions stay PROPOSED, and work proceeds on them as in every earlier task.
6. **The earlier Phase 12 work is only checked by tests.** The hand check on the Mac is still open, and DEV-191 (e2e for the value graph) is in progress in another session ([P12_SLICE3_REPORT.md](../../P12_SLICE3_REPORT.md) §4).

## Tasks and order

```text
DEV-192 ripple delete and close gap for clips    (TIME-09; UI proposal short, no design screenshot exists)
DEV-193 three more presets: Wave, Slide out, Pop out   (ANIM-12; extends DD-29's table, no new UI)
```

The two are independent and can run in either order. Recommended: DEV-193 first (small, the table and the Library already exist), then DEV-192. Each is approved and closed on its own, and you may stop after either.

### DEV-192 · Ripple delete and close gap for clips (P12-18, part)

- **Ripple delete:** deletes the selected clips and moves every later clip **on the same track** earlier by the deleted length, so no gap is left. One undo step named "Ripple delete".
- **Close gap:** with one gap selected by the playhead on a track, moves the later clips of that track earlier to meet the previous clip. One undo step named "Close gap".
- **Rules:** the existing `spanProblem` check applies (no start before 0, no overlap, nothing past the end); a locked layer refuses with the lock message; a track with no later clip changes nothing and says so; several selected clips on several tracks ripple each track on its own. Keys, audio and other tracks are **not** moved (Needs approval 4).
- **Pure functions first:** `ripplePlan(doc, clipIds)` returns the new spans or the refusal, as `keyTools.ts` does for keys, so the rule is tested without a window.
- **Where:** two buttons in the timeline toolbar and two items in the Edit menu; **no new shortcut** [A], as in DEV-185 (Shift+Delete is the usual editor key, but it is not in the shortcut table and a collision check is a separate step; say if you want it).
- **UI proposal:** a half-page one (placement, labels, the message that keys do not move, refusals), reviewed by `ui-ux-reviewer` before code. No screenshot exists to compare with; review is against the proposal and the design tokens.
- **Not in scope:** moving keys or audio with the clips, ripple trim, a ripple toggle mode, markers and regions (TIME-07 is Could and needs v2), track filter and search.

### DEV-193 · Three more presets: Wave, Slide out, Pop out (P12-12, rest)

- **Added to `MOTION_PRESETS`** with the same shape as the nine existing ones, and no new UI: the Library, the Inspector's buttons, the preview and the key table all read the table (ANIM-10 AC6).
  - **Wave:** a rotation swing about the layer's pivot, left and right, repeating. Emphasis; loops follow the Loops setting; direction picks the first swing [A: 12° each way, to be tuned in the review].
  - **Slide out:** the mirror of Slide in; the layer travels off its place in the chosen direction while keeping its opacity. Exit. **Built differently (DEV-193, 2026-12-20):** it travels one full size and fades out over the last 40 %, because a full-size slide that kept its opacity would end on the stage, visible and off its place, next to Slide in's fade from invisible.
  - **Pop out:** scale to 0.6 and fade to 0 with a small anticipation (1.08), the mirror of Pop in. Exit.
- **Rules unchanged:** values inside the limits, the camera and locked layers refused, one undo step named after the preset, the same keys on a second apply, and the ±1e9 bound.
- **Tests:** the preset table tests (hand-computed values, key counts at 10 loops, direction groups), the Library filter counts (Entrance 3, Exit 3, Emphasis 5) and the preview frames from the table.
- **Not in scope:** camera presets (Needs approval 7), "Point" (no definition), a custom preset editor, saved presets (they need v2).

## Proposed FEATURES rows and criteria (not yet added to FEATURES.md)

On your approval the rows are added to [FEATURES.md](../../01-product/FEATURES.md) §11, not counted in the MVP totals (as ANIM-08 to ANIM-11 were). Tier proposed: **Should (Phase 12)**. Status PROPOSED. Numbers marked **[A]** are assumptions for you to change.

| ID | Feature | Description | Tier | Depends on | Requirement | Screen | Task |
|---|---|---|---|---|---|---|---|
| TIME-09 | Ripple delete and close gap | Delete clips and close the gap on their track in one step; close one gap. Edit a sequence without re-placing every later clip | Should (Phase 12) | TIME-02 | REQ-07 | SCR-08 | DEV-192 |
| ANIM-12 | More motion presets | Wave, Slide out and Pop out, with the nine existing presets' settings and rules | Should (Phase 12) | ANIM-04, ANIM-10 | REQ-07 | SCR-03, SCR-08 | DEV-193 |

| ID | Proposed criteria |
|---|---|
| TIME-09 | 1. Ripple delete removes the selected clips and moves each later clip on the same track earlier by the removed length, as one undo step named "Ripple delete". 2. Close gap moves the later clips of a track earlier to meet the previous clip, as one undo step named "Close gap". 3. No clip starts before 0, overlaps another or runs past the project end; otherwise the action is refused with a message and nothing changes. 4. A locked layer refuses with the lock message. 5. Keys, audio and other tracks do not move, and the control says so (subject to Needs approval 4). 6. Undo restores a document equal to the original and redo repeats the result. 7. The saved file holds only ordinary clips (no schema change) |
| ANIM-12 | 1. Wave, Slide out and Pop out apply as editable keys over the chosen range, as one undo step named after the preset. 2. Speed, loops and direction change the keys as documented for each. 3. Values stay inside the limits (scale 0.01 to 10, opacity 0 to 1, ±1e9). 4. The camera and a locked layer are refused. 5. The Library preview and the baked keys come from one table. 6. Applying twice gives the same keys. 7. Only ordinary keys are saved (no schema change) |

## Not in this slice

| Item | Why not |
|---|---|
| P12-05 motion path | Would reverse your 2026-12-16 "Not scheduled" reading; a scope decision |
| P12-09 two-bone IK | CHAR-08 is Deferred and it is P2; a baked solve drifts between sparse keys and per-frame baking grows the file. If you want it, the first step is the proof of concept POC-12-06, with no product code |
| P12-14 camera shake and framing presets, camera presets in P12-12 | CAM-03 is Could, and presets refuse the camera by rule (Finding 3); a scope decision |
| P12-11 (a) app-defined key sets | Mostly covered by key copy and paste (DEV-182) and Copy pose (DEV-185); a gap would have to be named first |
| P12-00 schema v2 and everything that needs it (saved poses and clips, markers and regions, per-key tangents, parallax, effects, transitions) | Not approved |
| P12-08, P12-13 | Recommended against and for deferral (M0 plan §8) |
| A value graph for rig-part and swap tracks | Different write path and limits (`writePartProps`); not asked for |
| P12-20, P12-21 | Blocked (AI Director Deferred) and Phase 13 |

## Files to change (planned)

| File | Task | Change |
|---|---|---|
| `app/src/shared/commands/` (a new `ripple.ts`), `commands/index.ts` | 192 | `ripplePlan` and the two recipes, over `setSpans` and `deleteClips` |
| `app/src/renderer/features/editor/Timeline.tsx`, `EditMenu.tsx` | 192 | Two buttons and two menu items |
| `app/test/unit/ripple.test.ts`, `app/test/dom/timeline.test.tsx` | 192 | Tests |
| `docs/05-development/tasks/P12_DEV192_UI_PROPOSAL.md` (new) | 192 | The proposal, first |
| `app/src/shared/commands/presets.ts` | 193 | Three entries in `MOTION_PRESETS`, and the `PresetId` union |
| `app/test/unit/presets.test.ts`, `app/test/dom/text.test.tsx` and the Library tests | 193 | Tests and the new filter counts |
| `docs/01-product/FEATURES.md` §11, `ANIMATION_ENGINE.md` §8 | after approval | Rows, criteria, the three presets, change history |
| `docs/05-development/TASKS.md` | now | §9 rows and history (done with this plan) |

No schema file, no `main/` or `preload/` file, no IPC channel, no evaluator file and no dependency is touched. `design/prototype/` stays byte-identical. The exact files may change once the UI proposal places the buttons.

## Risks and permissions

- **Ripple and keys disagree.** A ripple that moves clips and not keys can leave a layer's motion off its new span. The plan says this in the control, and the question is yours (Needs approval 4). A user can still move the keys with the existing key tools.
- **A ripple writes many clips at once.** It is one undo step, bounded by the clips that exist, and no clip is added, so the 10 MiB file cap is unaffected.
- **The new presets change what the Library shows.** The counts in the e2e test written for DEV-190 (`All motions 9`, `Exit 1`, `Emphasis 4`) will change; that test file must be updated in DEV-193, which is allowed by the task and named here so it is not a surprise.
- **The earlier hand check is still open.** Each UI task needs the app window checked for real, which needs your approval each time. Without it a task is checked by unit and dom tests (and the e2e files that exist) only, and says so.
- **No screenshot exists** to compare ripple with. Review is against the UI proposal and the design system tokens.
- **Another session is working** on DEV-191 and edits `TASKS.md`. Commits must stage only this plan's files and the hunks of `TASKS.md` that are this plan's.
- **Unverified before the work:** where the two buttons fit in the toolbar at its width; how a ripple reads with several selected clips on several tracks; whether an exit preset's last frame, with the layer clip still showing, looks wrong (a Slide out that ends at full opacity off its place).

## Verification

| Gate | How | Command (run from `app/`, each alone) |
|---|---|---|
| Tests | Existing suite stays green; new tests added | `node node_modules/vitest/vitest.mjs run --project unit --project dom` |
| Types | Four projects | `node node_modules/typescript/bin/tsc -p tsconfig.shared.json --noEmit`, then `tsconfig.node.json`, `tsconfig.web.json`, `tsconfig.e2e.json` |
| Imports | Includes the determinism rule | `node scripts/check-imports.mjs` |
| Build | Once per task | `node node_modules/electron-vite/bin/electron-vite.js build` |
| e2e | The Phase 12 file for DEV-193's changed counts; a new case for ripple | `node node_modules/vitest/vitest.mjs run --project e2e e2e/phase12.e2e.test.ts` (opens the app window; each run needs your approval) |
| Docs and design | From the repository root | `python3 tools/docs/check_docs.py`; `python3 design/tools/verify/verify_package.py --no-write` |
| Completion | Per task | `python3 scripts/harness/check_completion.py` |
| Review | `ui-ux-reviewer` on the DEV-192 proposal and result; `qa-engineer` on both (mutation checks on `ripplePlan` and the new presets); `security-reviewer` is not planned, because no file, IPC or parse path is added (say if you want one) | Reports kept in each task's evidence file |
| Not run | The packaged smoke test, unless you approve it; a hand check on the Mac | — |

## Needs approval

Recommended answers are first.

1. **Approve the plan and the two records?** Each task still stops for its own completion approval.
2. **Scope:** both tasks (recommended), or only DEV-193 (the smaller one), or only DEV-192.
3. **FEATURES rows TIME-09 and ANIM-12 as Should (Phase 12), with the criteria above?** (a) Yes (recommended); (b) a different tier; (c) no rows, the criteria stay in this plan.
4. **What ripple moves:** clips on the track only, and the control says keys, audio and other tracks stay (recommended); or also the layer's keys after the cut (bigger and riskier; needs its own proposal); or also audio.
5. **Shortcuts:** buttons and Edit menu items only (recommended); or Shift+Delete for Ripple delete after a collision check.
6. **The two exit presets beyond the P12-12 list (Slide out and Pop out):** add them (recommended, to balance the 3 entrance and 1 exit); or only Wave.
7. **Camera presets (zoom and pan):** not in this slice (recommended; it reverses a DEV-186 rule and CAM-03 is Could); or plan them as a separate task with your scope decision.
8. **UI proposal for DEV-192** reviewed by `ui-ux-reviewer` before code (recommended, as for DEV-188 and DEV-189), or skipped for two buttons.
9. **App-window runs:** may the `qa-engineer` run the Phase 12 e2e file when each task is ready? Answered per task. The hand check of the earlier Phase 12 work on your Mac is also still open.
10. **Commit and push** of this plan, the records and the TASKS.md rows, on your word (nothing is committed now).

## Change history

| Date | Change |
|---|---|
| 2026-12-20 | Drafted after the owner asked for slice 4 with no schema change; records DEV-192 and DEV-193 created AWAITING_APPROVAL |
| 2026-12-20 | Approved by the owner with the recommended answers; FEATURES rows TIME-09 and ANIM-12 added to §11; no task started |
| 2026-12-20 | DEV-193 built: Slide out fades over its last 40 % instead of keeping its opacity (note in the DEV-193 section) |
