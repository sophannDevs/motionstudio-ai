# Plan · Phase 12, slice 2 (DEV-184 to DEV-186)

Written for the project owner, who approves the plan before any code. Plan only: no application code, test, config, schema or design file was changed.

- **Status:** APPROVED by the owner, 2026-12-20 ("approved", with the recommended answers to Needs approval 1 to 8). Question 9 (app-window runs) is answered per task; question 10 (commit and push) was answered by the same word · **Date:** 2026-12-20 · **Planned from:** `main` at `21344d1`.
- **Brief:** "plan slice 2 with no schema change" (owner, 2026-12-20). Slice 1 is closed ([P12_SLICE1_REPORT.md](../../P12_SLICE1_REPORT.md)).
- **Records:** [DEV-184](DEV-184.md), [DEV-185](DEV-185.md), [DEV-186](DEV-186.md), approved, waiting their turn. Rows added to [TASKS.md](../TASKS.md) §9.
- **Agents used:** none for this plan. Reviews are planned under Verification.
- **Selection rule:** only work whose saved result is ordinary keys and nothing else, so it needs no schema v2, no migration and no change to the evaluator. Items that fail that rule, or that need a scope decision you have not made, are in "Not in this slice".

## Context loaded

| Source | Status | Used for |
|---|---|---|
| [P12_M0_PLAN.md](P12_M0_PLAN.md) §8, §10, §12 | DRAFT, committed | The candidate rows (P12-03, P12-10, P12-11, P12-12), priorities, POC list |
| [P12_SLICE1_REPORT.md](../../P12_SLICE1_REPORT.md) | Draft, committed (`21344d1`) | What exists now: key copy, paste and scale; the ease graph; the harness |
| `app/src/shared/commands/presets.ts` (whole file), `PresetSection.tsx`, `MotionLibrary.tsx:25-60,86-177` | Code, read only | How a preset is defined, baked and previewed |
| `app/src/shared/commands/characters.ts:505-535` (`writePartProps`), `app/src/shared/evaluator/evaluate.ts:73-115` (`PROP_LIMITS`, `clampFor`), `evaluator/ease.ts:10-15` (`NAMED_BEZIERS`) | Code, read only | How part keys are written and clamped; the named curves |
| `docs/05-development/tasks/M8_PLAN.md:37`, `docs/01-product/MVP_SCOPE.md:210`, `design/docs/DESIGN_DECISIONS.md` DD-21, DD-22 | Approved | Why the MVP has three presets and what the design says about them |
| `docs/04-engines/ANIMATION_ENGINE.md` §8 | PROPOSED | The preset rules as built |
| Decisions DEC-043, DEC-046 | PROPOSED (every decision is, CLAUDE.md) | The overshoot clamp; presets bake keys |

## Findings that shaped this plan

1. **Poses cannot ship with the app.** The M0 plan's "app-defined poses" assumed part names the app knows. Part IDs are minted when a part is made (`newId('part')`, `characterActions.ts:236`) and are local to a rig; `duplicateCharacter` keeps them (`characters.ts:128`). So a ready-made "wave" pose has no parts to bind to. What works with no schema change is **copying a pose from a rig layer and pasting it on a layer whose rig has parts with the same IDs**: another layer of the same character, or of a duplicated character. It is held in the editor like slice 1's key clipboard and is lost on quit. Saved poses need the schema (`entities.presets` is `z.never`), so they are not planned here.
2. **"Back" needs no baking.** The ease already accepts a custom curve with y from −0.5 to 1.5. A curve with y1 at that limit overshoots by about **8 %** (peak 1.08, sampled at 10,000 points for `[0.34, 1.5, 0.64, 1]`, a one-off check, not a test), against about 10 % for the common CSS "back" curve. So back in, out and in-out are **named shapes written as an ordinary custom ease**. Only **bounce and elastic** need several keys.
3. **The bounce curve can be baked exactly, in principle.** The textbook bounce is a chain of parabolas. A parabola is exactly a cubic Bézier with control points at thirds, and the existing custom ease can hold it. Whether the bake matches the textbook curve to the solver's tolerance is a **claim to verify in DEV-184**, not a result. Elastic (a damped sine) has no exact form and is approximated; the error is measured and reported.
4. **The other 15 presets of the design are not available.** They need a rig or a sprite (M8 plan, `M8_PLAN.md:37`), so DD-22 reduced the Motion tab to three. The six presets proposed here are **new motions that are not in the design's 18**. They apply to every layer kind. Adding them changes the approved Motion tab, so it needs a design decision entry and a UI proposal (Needs approval 7).
5. **Clips (P12-11) are mostly done.** Slice 1's copy, paste, duplicate and scale-in-time already reuse a set of keys during a session. What is left is saving a clip, which needs the schema. Not planned.
6. **Decisions are all PROPOSED.** As in every Phase 9 and slice 1 task, work proceeds on PROPOSED decisions and does not accept them.

## Tasks and order

```text
DEV-184 curve shapes: back, bounce, elastic   (independent; UI proposal first)
DEV-185 pose copy and paste                   (independent; reuses the slice 1 clipboard pattern)
DEV-186 six more motion presets               (independent; UI proposal and a design decision first)
```

Recommended order: DEV-184, DEV-185, DEV-186. The first two touch only the Inspector and the key and part commands. DEV-186 changes the Library and needs a design decision, so it goes last and cannot block the others. Each task is approved and closed on its own.

### DEV-184 · Curve shapes: back, bounce, elastic (P12-03, option a)

- **Shapes list.** Beside DEV-183's graph, a list of named shapes. Picking one writes a custom ease through `setEaseFor`, one undo step, the number fields and handles follow. Proposed shapes: **Back in, Back out, Back in-out** (y inside −0.5 to 1.5 [A]).
- **Bake Bounce and Bake Elastic.** For the selected key and the next key on the same property, the tool replaces the keys strictly between them with keys that trace the curve, using custom eases per piece. One undo step named "Bake bounce on “layer”". Proposed limits **[A]**: the segment must be at least 12 frames, at most 16 keys are inserted, a Hold segment and a locked layer are refused, and values pass `clampFor`. The result is ordinary keys: editing the left key's ease later does not re-bake.
- **Accuracy, measured.** Bounce is checked against the textbook curve at 100 sampled points and the largest difference is recorded. Elastic's difference is recorded the same way. The task states the numbers; it does not promise 1e-6.
- **UI proposal first** (short, reviewed by `ui-ux-reviewer`): where the list and the two buttons sit in the Inspector's key section.
- **Not in scope:** changing the evaluator or the five named eases, a new `ease` value (that is option b, the schema), per-key tangents.

### DEV-185 · Pose copy and paste (P12-10, option a)

- **Copy pose.** On a selected character layer with a rig, copies the value of every part property at the playhead (offsets from the rest pose, as `writePartProps` stores them) into the editor store, keyed by part ID. Not the system clipboard; lost on quit.
- **Paste pose.** Writes keys at the playhead on each selected rig layer, for the parts whose IDs exist in that layer's rig, through `writePartProps`, so rotation limits and scale limits apply and the caller is told when a value was clamped. A key is written for each property that is not neutral in the pose or that already has a track on the target, so pasting a neutral pose over a moved part returns it. Parts the target's rig lacks are skipped and counted. If **no** part matches (a pose from an unrelated character), or the layer is locked, the paste is refused with a message. One undo step "Paste pose onto “layer”". At most **500 keys [A]**: 64 parts × 5 properties is 320, so the cap holds, but it is enforced.
- **Part values only [A].** Expression and mouth variants (swap sets, hold keys) are not part of a pose.
- **Where:** two buttons in the character part of the Inspector, and Edit-menu items shown only when a pose can be copied or pasted (as slice 1). **No new shortcut [A]:** Mod+C and Mod+V stay with keys.
- **Not in scope:** poses saved in the project (schema), blending two poses (P12-13), swap-set variants, IK (P12-09).

### DEV-186 · Six more motion presets (P12-12)

Same rules as the three existing presets (ANIMATION_ENGINE §8): bake editable keys from the playhead, one undo step named after the preset, values relative to the layer, replace same-property keys inside the range, speed and loops and direction change the keys as documented, camera and locked layers refused. The preset type gains scale and rotation keys; the Library preview and the editor buttons read the same key table. All values below are proposals **[A]**.

| Preset | Category | Length at 1× | Keys (u: value) | Properties | Settings |
|---|---|---|---|---|---|
| Fade in | Entrance | 0.5 s | 0: opacity ×0, ease-out · 1: ×1 | opacity | speed |
| Pop in | Entrance | 0.5 s | 0: scale ×0.6, opacity ×0, ease-out · 0.6: scale ×1.08, opacity ×1, ease-in-out · 1: ×1 | scaleX, scaleY, opacity | speed |
| Spin | Emphasis | 1.0 s per cycle | 0: as placed · 1: +360° (clockwise for right, counter-clockwise for left), linear | rotation | speed, loops 1–10, direction (left or right) |
| Pulse | Emphasis | 0.8 s per cycle | 0: ×1 · 0.5: ×1.1, ease-in-out · 1: ×1 | scaleX, scaleY | speed, loops 1–10 |
| Shake | Emphasis | 0.5 s per cycle | a fixed pattern: 0, +3 %, −3 %, +2 %, −2 %, 0 of the layer's size along the direction, at u 0, 0.2, 0.4, 0.6, 0.8, 1. **No random numbers**, so the result is the same every time | position | speed, loops 1–10, direction |
| Float | Emphasis | 2.0 s per cycle | 0: as placed · 0.5: 5 % of the size along the direction, ease-in-out · 1: as placed | position | speed, loops 1–10, direction |

- **The 9 presets** are then Slide in, Fade out, Bounce and the six above. Bounce stays under "Custom motion" (the design's name); the four loops become a new **Emphasis** filter.
- **A design decision comes first** (DD entry, post-MVP, like FEATURES §11): the design's Motion tab shows only three presets (DD-22). Nothing under `design/prototype/` changes. The six motions are not in the prototype's 18, so there is no screenshot to compare; the proposal says so.
- **UI proposal first** (reviewed by `ui-ux-reviewer`): the Library's category filters, the card list, and the Inspector's preset buttons, which are a three-column grid and would hold nine.
- **Not in scope:** camera presets and camera shake (CAM-03 is Could; needs your scope decision), rig-based presets (the design's other 15), saving a preset, the design's ∞ loop (10 stays the most).

## Proposed FEATURES rows and criteria (not yet added to FEATURES.md)

On your approval they are added to [FEATURES.md](../../01-product/FEATURES.md) §11 with the criteria below, not counted in the MVP totals (as ANIM-08 and TIME-08 were). Tier proposed: **Should (Phase 12)**. Statuses are PROPOSED.

| ID | Feature | Description | Tier | Depends on | Requirement | Screen | Task |
|---|---|---|---|---|---|---|---|
| ANIM-09 | Curve shapes | Named shapes for a key's ease: back in, out and in-out as one custom curve, and bounce and elastic baked as ordinary keys. A livelier motion without hand-drawing the curve | Should (Phase 12) | ANIM-08 | REQ-07 | SCR-08 | DEV-184 |
| CHAR-09 | Copy and paste a pose | Copy a rig's part values at the playhead and paste them as keys at another time or on another layer whose rig has the same parts | Should (Phase 12) | CHAR-02, TIME-08 | REQ-07 | SCR-08 | DEV-185 |
| ANIM-10 | More motion presets | Six more transform-based presets that apply to every layer: Fade in, Pop in, Spin, Pulse, Shake, Float. Baked as editable keys | Should (Phase 12) | ANIM-04 | REQ-07 | SCR-03, SCR-08 | DEV-186 |

| ID | Proposed criteria |
|---|---|
| ANIM-09 | 1. Picking Back in, Back out or Back in-out sets a custom ease with y inside −0.5 to 1.5 as one undo step, and the graph and fields show it. 2. Bake bounce and Bake elastic replace the keys strictly inside the segment with ordinary keys, as one undo step; they refuse a Hold segment, a locked layer and a segment shorter than 12 frames, and insert at most 16 keys **[A]**. 3. Values stay inside the property's limits. 4. The bounce bake is compared with the textbook curve at 100 sampled points and elastic likewise; the largest differences are recorded in the task. 5. The saved file holds only ordinary keys (no schema change) |
| CHAR-09 | 1. Copy pose records every part property of the selected character layer at the playhead; paste writes keys at the playhead through `writePartProps`, as one undo step. 2. Rotation and scale limits apply; clamped values are reported. 3. Parts the target's rig lacks are skipped and counted; a paste where no part matches, and a locked layer, are refused with a message. 4. A neutral pose pasted over a moved part returns it. 5. At most 500 keys per paste **[A]**; undo restores an equal document and redo reproduces the result. 6. The pose is not saved with the project; the saved file holds only ordinary keys |
| ANIM-10 | 1. Each preset bakes editable keys over its range as one undo step named after the preset. 2. Speed, loops and direction change the keys as documented per preset. 3. Applying a preset again at the same playhead gives the same keys. 4. Values stay inside the property's limits. 5. The camera and a locked layer are refused. 6. The Library preview and the baked keys come from one key table. 7. The saved file holds only ordinary keys |

## Not in this slice

| Item | Why not |
|---|---|
| P12-04 value graph (zoom, pan, several properties) | Large editor surface; needs its own UI proposal. A candidate for slice 3 |
| P12-11 saved clips | Needs the schema. Reuse during a session is done by TIME-08 |
| P12-05 motion path | Would reverse your 2026-12-16 "Not scheduled" reading; a scope decision |
| P12-09 two-bone IK | Depends on the rig work and is P2; the baked solve drifts between sparse keys |
| P12-14 camera shake and presets | CAM-03 is Could; a scope decision |
| P12-18 ripple edit | Possible with no schema change; left for a later slice. Markers need the schema |
| P12-00 schema v2 and everything that needs it | Not approved |
| P12-08, P12-13 | Recommended against and for deferral (M0 plan §8) |

## Files to change (planned)

| File | Task | Change |
|---|---|---|
| `app/src/shared/commands/` (a new `easeShapes.ts`), `commands/index.ts` | 184 | Shape table, bounce and elastic bake recipes and their problem checks |
| `app/src/renderer/features/editor/EaseGraph.tsx` or the Inspector key section, `timelineActions.ts` | 184 | The shapes list and the two bake actions |
| `app/test/unit/easeShapes.test.ts`, `app/test/dom/easeShapes.test.tsx` | 184 | Tests, including the measured accuracy |
| `docs/05-development/tasks/P12_DEV184_UI_PROPOSAL.md` (new) | 184 | The UI proposal, first |
| `app/src/shared/commands/poses.ts` (new), `commands/index.ts` | 185 | `copyPose`, `pastePose`, problem checks |
| `app/src/renderer/features/editor/editorStore.ts`, `timelineActions.ts` (or a character action file), the character part of `Inspector.tsx`, `EditMenu.tsx` | 185 | In-app pose clipboard, actions, buttons, menu items |
| `app/test/unit/poses.test.ts`, `app/test/dom/poses.test.tsx` | 185 | Tests |
| `app/src/shared/commands/presets.ts` | 186 | Six presets; scale and rotation keys; `presetProps` by key content |
| `app/src/renderer/features/library/MotionLibrary.tsx`, `PresetSection.tsx` | 186 | Emphasis filter, preview of scale and rotation, nine buttons |
| `app/test/unit/presets.test.ts`, `app/test/dom/` library and preset tests | 186 | Tests for the new presets; the existing "three presets" test is updated |
| `docs/04-engines/ANIMATION_ENGINE.md` §8, `design/docs/DESIGN_DECISIONS.md` (new DD entry), `docs/05-development/tasks/P12_DEV186_UI_PROPOSAL.md` (new) | 186 | The preset table, the design decision, the UI proposal |
| `docs/01-product/FEATURES.md` §11, `MVP_SCOPE.md`, `INTERACTION_SPEC.md` (if shortcuts or menus change) | after approval | Rows, criteria, change history |
| `docs/05-development/TASKS.md` | now | §9 rows and history (done with this plan) |

No schema file, no `main/` or `preload/` file, no IPC channel, no evaluator file and no dependency is touched. `design/prototype/` stays byte-identical.

## Risks and permissions

- **Baseline still partly unrun.** The e2e suite and the packaged smoke test were not run for DEV-182 and DEV-183 (slice 1 report §4). Each task here changes the editor, so its e2e check opens the app window. **That needs your approval each time.** Without it a task is checked by unit and dom tests only, and says so.
- **Baked keys add to the file size.** Bake limits, the 500-key paste cap and the 10 MiB file cap bound it. The security review looks at what a bake and a pose paste can write.
- **Shake, Spin and Pulse change what a layer looks like at every key,** and a clamped value (scale 0.01 to 10, opacity 0 to 1) can flatten a motion. The tests cover the limits.
- **A pose is matched by part ID.** Editing the rig between copy and paste, or pasting onto a different character, gives skipped parts (reported) or a refusal when none match. A duplicated character keeps its part IDs, so a pose carries across; two rigs that happen to share IDs but mean different things would also match. That is a limit of IDs, and the message names how many parts were applied.
- **The Library change is a design change.** Done only after your decision (Needs approval 7).
- **Unverified before the work:** that the bounce bake matches the textbook curve exactly (Finding 3); how the preview draws scale and rotation keys. Both are checked inside the tasks and reported as measured.

## Verification

| Gate | How | Command (run from `app/`, each alone) |
|---|---|---|
| Tests | Existing 1036 stay green; new tests added | `node node_modules/vitest/vitest.mjs run --project unit --project dom` |
| Types | Four projects | `node node_modules/typescript/bin/tsc -p tsconfig.shared.json --noEmit`, then `tsconfig.node.json`, `tsconfig.web.json`, `tsconfig.e2e.json` |
| Imports | Includes the determinism rule | `node scripts/check-imports.mjs` |
| Build | Once per task | `node node_modules/electron-vite/bin/electron-vite.js build` |
| Docs and design | From the repository root | `python3 tools/docs/check_docs.py`; `python3 design/tools/verify/verify_package.py --no-write` |
| Completion | Per task | `python3 scripts/harness/check_completion.py` |
| Review | `ui-ux-reviewer` on the DEV-184 and DEV-186 proposals and results and on DEV-185's placement; `qa-engineer` on all three; `security-reviewer` on DEV-184 and DEV-185 (what a bake or a paste can write) | Reports kept in each task's evidence file |
| Not run | The e2e suite and the packaged smoke test, unless you approve each run; a hand check on the Mac | — |

## Needs approval

Recommended answers are first.

1. **Approve the plan and the three records?** Each task still stops for its own completion approval.
2. **Scope:** all three tasks (recommended), or drop one. DEV-186 is the only one that changes approved design text.
3. **Order:** DEV-184, DEV-185, DEV-186 (recommended).
4. **FEATURES rows ANIM-09, CHAR-09 and ANIM-10 as Should (Phase 12), with the criteria above?** (a) Yes (recommended); (b) a different tier; (c) no rows, criteria stay in this plan.
5. **Poses:** in-app only, part values only, lost on quit (recommended); or also swap-set variants; or saved in the app's settings folder (a main-process and security change, not planned).
6. **Bake limits [A]:** 12 frames minimum, 16 keys at most (recommended), or other numbers. Elastic is approximate and its error is reported, not promised.
7. **The six presets, with the values in the DEV-186 table [A], and a post-MVP design decision for them:** (a) yes (recommended); (b) a different list; (c) drop DEV-186 from this slice.
8. **Shortcuts:** no new shortcut for poses (recommended).
9. **App-window runs:** may the qa-engineer run the e2e suite for each task when it is ready? Answered per task. A hand check of slice 1 on your Mac is also still open.
10. **Commit and push** of this plan, the records and the TASKS.md rows, on your word.

## Change history

| Date | Change |
|---|---|
| 2026-12-20 | Drafted after the owner asked for slice 2 with no schema change; records DEV-184 to DEV-186 created AWAITING_APPROVAL |
| 2026-12-20 | Approved by the owner with the recommended answers; FEATURES rows ANIM-09, CHAR-09 and ANIM-10 added to §11; no task started |
| 2026-12-20 | ANIM-09 criterion 2 reworded during DEV-184 (a bake adds keys; it never replaces, because no key lies between a key and its next); the current wording is in FEATURES §11. The text above is kept as approved |
