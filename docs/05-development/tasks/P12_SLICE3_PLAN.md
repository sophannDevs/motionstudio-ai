# Plan · Phase 12, slice 3 (DEV-187 to DEV-189): the value graph

Written for the project owner, who approves the plan before any code. Plan only: no application code, test, config, schema or design file was changed.

- **Status:** APPROVED by the owner, 2026-12-20 ("approved, with the recommended answers" to Needs approval 1 to 9; question 8 is answered per task) · **Date:** 2026-12-20 · **Planned from:** `main` at `fe6852d`.
- **Brief:** "plan slice 3 with the value graph" (owner, 2026-12-20), on the basis of the slice 2 report's next-step option (b): no schema change ([P12_SLICE2_REPORT.md](../../P12_SLICE2_REPORT.md) §5).
- **Records:** [DEV-187](DEV-187.md), [DEV-188](DEV-188.md), [DEV-189](DEV-189.md), approved, waiting their turn. Rows added to [TASKS.md](../TASKS.md) §9.
- **Agents used:** none for this plan. Reviews are planned under Verification.
- **Selection rule:** the value graph is the only part of P12-04 that is left. Its saved result must be ordinary keys (time, value, ease) and nothing else, so it needs no schema v2, no migration and no change to the evaluator.

## Context loaded

| Source | Status | Used for |
|---|---|---|
| [P12_M0_PLAN.md](P12_M0_PLAN.md) §8 (P12-04), §10 (POC-12-02), §12 | DRAFT, committed | The candidate row ("value curve per property, drag Bézier handles, zoom, pan, multi-select"), its priority (P1) and its proof-of-concept check |
| [P12_SLICE1_PLAN.md](P12_SLICE1_PLAN.md) §DEV-183, [P12_DEV183_UI_PROPOSAL.md](P12_DEV183_UI_PROPOSAL.md) | Approved by the owner | What the segment graph already covers; the UI proposal pattern, geometry and accessibility rules to reuse |
| [P12_SLICE2_REPORT.md](../../P12_SLICE2_REPORT.md) §5 | Draft, committed | What remains in Phase 12 |
| `design/docs/INTERACTION_SPEC.md` §2 (timeline), §3.5 | Approved design (read only) | The design specifies a segment graph (built in DEV-183) and **no value graph** |
| `app/src/shared/commands/keys.ts` (whole file), `keyTools.ts` (exports) | Code, read only | `writeProps` (writes a key at a tick), `moveKeys`, `keyMoveProblem`, `setKeyEase`, `clampFor` |
| `app/src/shared/evaluator/evaluate.ts:73-115` | Code, read only | `PROP_LIMITS`, `clampFor`, `propAt`: how a value is read at a tick and clamped |
| `app/src/renderer/features/editor/Timeline.tsx:100-200`, `editorStore.ts`, `easeGeometry.ts` (exports), `EaseGraph.tsx` (signature) | Code, read only | How keys are grouped and selected, the key drag, and what geometry exists |
| `docs/01-product/FEATURES.md` §11 | Approved by the owner for ANIM-08 to ANIM-10 | The row and criteria format; the next free ID is ANIM-11 |
| Decisions DEC-042, DEC-043, DEC-046 | PROPOSED (every decision is, CLAUDE.md) | Keys write at the playhead; the overshoot clamp; presets bake keys |

Not read, so not claimed: the layout and height of the timeline area beyond the lines above, `ANIMATION_ENGINE.md`, and the DEV-180 measurement note's numbers.

## Findings that shaped this plan

1. **The value graph is new scope, not approved design.** `INTERACTION_SPEC.md` §3.5 describes only the segment graph, which DEV-183 built. A graph of a property's value over time, with zoom and pan, is not in the prototype or the design text. So there is **no screenshot to compare against**, a design decision entry (DD) is needed, and a UI proposal comes first, as for DEV-183 and DEV-186. The slice 2 report already marks this as needing its own UI proposal.
2. **Nothing in the data has to change.** A key is `{ id, t, value, ease }` (`schema/project.ts:129`). Dragging a point in time is `moveKeys` with `keyMoveProblem`; dragging it in value needs one small new command (set the value of chosen keys, clamped by `clampFor`); dragging a Bézier handle writes the existing `ease` custom curve through `setKeyEase`. The curve to draw can be sampled with `propAt`, the evaluator's own function, so the drawing and the playback cannot disagree by construction (the check is POC-12-02).
3. **Handles in value space have one degenerate case.** A segment's two handles are stored as `x1, y1, x2, y2` of a curve that runs from (0, 0) to (1, 1) inside the segment. In a value graph the handle's vertical position is `v0 + y × (v1 − v0)`. When the two keys have the same value (`v1 = v0`) a vertical drag changes nothing visible, and the pointer position cannot be turned back into `y`. The proposal must say what happens (the plan recommends: such a segment shows its handles on the flat line, only horizontal drags apply, and a vertical drag is refused with a message). This is a **claim to settle in the UI proposal**, not a result.
4. **Properties have different units.** x and y are in pixels, scale and opacity are ratios inside fixed limits, rotation is in degrees. Several properties on one vertical axis are unreadable, so "several properties" needs a rule. The plan recommends **one property on a real axis at a time, plus the others as dimmed, auto-fitted curves** [A]; the alternatives are in Needs approval 4.
5. **Which tracks.** `propsFor` gives eight properties for a layer and four for the camera (`keys.ts:16`). Swap tracks hold ids, not numbers (`swap.` prefix, `keys.ts:140`). Rig-part tracks are numbers, but their limits and their writing path are `writePartProps` (slice 2). **Layer and camera properties only [A];** part and swap tracks are not planned.
6. **Decisions are all PROPOSED.** Work proceeds on PROPOSED decisions and does not accept them, as in every earlier task.

## Tasks and order

```text
DEV-187 value-graph model and key-value command   (no UI; window-free; proves POC-12-02)
DEV-188 value graph panel, one property           (design decision and UI proposal first)
DEV-189 several properties, Bézier handles, multi-select
```

Recommended order: DEV-187, DEV-188, DEV-189. Each is approved and closed on its own. **You may stop after DEV-188:** it is already a useful value graph (see a property's curve, drag keys in time and value, zoom and pan). DEV-189 adds the remaining parts of the P12-04 row.

### DEV-187 · The value-graph model and the key-value command (P12-04, groundwork)

- **A new command, `setKeyValues(refs, values)`** in `app/src/shared/commands/` (a new file, so the shared key files stay unchanged). It sets the value of the referenced keys, clamps each with `clampFor` for its layer and property, refuses a locked layer and a swap track, and records one undo step. A key's time and ease are not touched.
- **A pure model** (no React): from a layer, a property and a time range it produces the curve as sampled points using `propAt` (sample density follows the view width), the key points, the value range with padding, and the conversions between view and pointer space, for zoom and pan. It reuses `easeGeometry.ts` conventions (a clamped y range, a path builder).
- **POC-12-02 as a test:** the sampled curve equals `propAt` at 100 evenly spaced ticks, to 1e-6, for named eases, custom curves (including overshoot), Hold, and the clamp at the first and last key. This is exact by construction when the model calls `propAt`; the test pins it so a future change cannot break it silently. (The DEV-183 finding that the evaluator's solver differs from the exact curve by up to 3.8e-4 on steep curves does not apply here, because the model samples the evaluator, not the exact curve.)
- **A measurement** with the DEV-180 harness: the time to sample one property of 100 keys, so the panel's redraw budget is known before the UI exists. Reported as measured, not promised.
- **Not in scope:** any UI, any change to the evaluator or the schema, part and swap tracks.

### DEV-188 · The value graph panel, one property (P12-04)

- **A design decision entry first** (DD-30, post-MVP, like DD-29): the approved design has no value graph. Nothing under `design/prototype/` changes.
- **A UI proposal first** ([P12_DEV188_UI_PROPOSAL.md], reviewed by `ui-ux-reviewer`) settling at least: where the panel lives, its states, the keyboard model and the accessibility rules. **Recommended placement [A]:** a **Curves** view that replaces the key lanes in the timeline area through a toggle (Dope sheet | Curves), sharing the timeline's time axis and playhead, so the graph reads in time with the clips above and no new window or panel is added. The alternatives are a floating panel and a view inside the 300 px Inspector (too narrow for a time axis). I have not read the timeline's layout code beyond key grouping and drag, so this placement is a recommendation to check in the proposal, not a finding.
- **What it does:** shows the chosen property of the selected layer over time; a point per key; dragging a point changes its time and value (one drag, one undo step "Move keys", through `moveKeys` and `setKeyValues`); the existing time rules apply (no key before 0, no two keys at one tick, snapping to frames); zoom (wheel with a modifier, and buttons) and pan on both axes; **Fit** to the selection or to all keys; the playhead drawn and draggable as in the timeline.
- **Accessibility, as for DEV-183:** each key point is focusable with arrow-key moves (value and time), a value text that reads time and value, a 24 px hit area, Escape cancels a drag, a locked layer refuses with the lock message, and every pointer action has a keyboard or field alternative (WCAG 2.5.7). The numeric fields of the existing Inspector stay the exact-value path.
- **Not in scope:** several properties at once, Bézier handles in the value space, a marquee select (all DEV-189), part and swap tracks, the motion path (P12-05).

### DEV-189 · Several properties, Bézier handles and multi-select (P12-04)

- **Several properties:** the other properties of the layer drawn as dimmed curves, each auto-fitted to its own range, with a legend; the active property keeps the real axis (recommended rule, Finding 4). A toggle shows or hides each property.
- **Bézier handles in value space:** for the selected key's segment, two handles drawn at the stored ease's control points mapped into value space; dragging one writes a custom ease through `setKeyEase`, clamped to x 0 to 1 and y −0.5 to 1.5 as in DEV-183. The flat-segment case follows the UI proposal (Finding 3).
- **Multi-select:** shift-click and a marquee select several points, shared with the timeline's key selection (`editorStore.keys`); dragging moves them together, with the same time checks.
- **A short addendum to the UI proposal** is approved before code, since these parts were out of DEV-188's proposal.
- **Not in scope:** per-key tangents (they need the schema), an editable motion path (P12-05), snapping of values to a grid [A: unplanned].

## Proposed FEATURES row and criteria (not yet added to FEATURES.md)

On your approval the row is added to [FEATURES.md](../../01-product/FEATURES.md) §11 with the criteria below, not counted in the MVP totals (as ANIM-08 to ANIM-10 were). Tier proposed: **Should (Phase 12)**. Status PROPOSED. Numbers marked **[A]** are assumptions for you to change.

| ID | Feature | Description | Tier | Depends on | Requirement | Screen | Task |
|---|---|---|---|---|---|---|---|
| ANIM-11 | Value graph | A graph of a property's value over time for the selected layer: drag keys in time and value, shape a segment's curve with handles, zoom and pan. Shape a motion by sight across keys, not one segment at a time | Should (Phase 12) | ANIM-08, TIME-08 | REQ-07 | SCR-08 | DEV-187, DEV-188, DEV-189 |

| ID | Proposed criteria |
|---|---|
| ANIM-11 | 1. The drawn curve equals the evaluator's value (`propAt`) at 100 evenly spaced ticks to 1e-6, for named eases, custom curves, Hold and the clamp outside the first and last key (POC-12-02). 2. Dragging a key point changes its time and value as one undo step; values are clamped to the property's limits and the camera's roll limit; no key moves before 0 or onto another key's tick; a locked layer refuses with the lock message. 3. Zoom and pan work on both axes with the pointer and with the keyboard; Fit frames the selected keys or all keys. 4. Every drag has a keyboard or field alternative, and each key point has a name and a value text. 5. Several properties show at once with the active property on its real axis (DEV-189). 6. Dragging a Bézier handle writes a custom ease inside x 0 to 1 and y −0.5 to 1.5 as one undo step; a segment whose two values are equal refuses a vertical drag with a message (DEV-189, subject to the UI proposal). 7. A selection of several keys moves together with the same checks (DEV-189). 8. Undo restores a document equal to the original and redo reproduces the result. 9. The saved file holds only ordinary keys (no schema change). 10. A property of at most **100 keys [A]** redraws within a budget stated from the DEV-187 measurement |

## Not in this slice

| Item | Why not |
|---|---|
| P12-05 motion path | Would reverse your 2026-12-16 "Not scheduled" reading; a scope decision |
| P12-09 two-bone IK | Depends on the rig work; P2 |
| P12-00 schema v2 and everything that needs it (per-key tangents, saved clips and poses, markers) | Not approved |
| P12-08, P12-13 | Recommended against and for deferral (M0 plan §8) |
| P12-18 ripple edit | Possible with no schema change; left for a later slice |
| Value graph for rig-part and swap tracks | Different write path and limits; not needed for the layer-level graph |

## Files to change (planned)

| File | Task | Change |
|---|---|---|
| `app/src/shared/commands/` (a new `keyValues.ts`), `commands/index.ts` | 187 | `setKeyValues` and its problem check |
| `app/src/renderer/features/editor/` (a new `valueGraphModel.ts`) | 187 | Sampling through `propAt`, view and pointer conversions, fit, zoom, pan |
| `app/test/unit/keyValues.test.ts`, `valueGraphModel.test.ts` | 187 | Tests, including POC-12-02 |
| the DEV-180 harness folder (an added case) | 187 | The sampling measurement |
| `docs/05-development/tasks/P12_DEV188_UI_PROPOSAL.md` (new), `design/docs/DESIGN_DECISIONS.md` (DD-30) | 188 | The proposal and the design decision, first |
| `app/src/renderer/features/editor/` (a new `ValueGraph.tsx`), `Timeline.tsx`, `editorStore.ts`, `timelineActions.ts` | 188 | The Curves view, its toggle and its actions |
| `app/test/dom/valueGraph.test.tsx` | 188, 189 | Tests |
| `ValueGraph.tsx`, `valueGraphModel.ts`, `Timeline.tsx` | 189 | Several properties, handles, multi-select |
| `docs/01-product/FEATURES.md` §11, `MVP_SCOPE.md` | after approval | Row, criteria, change history |
| `docs/05-development/TASKS.md` | now | §9 rows and history (done with this plan) |

No schema file, no `main/` or `preload/` file, no IPC channel, no evaluator file and no dependency is touched. `design/prototype/` stays byte-identical. The exact timeline files may change once the UI proposal places the panel.

## Risks and permissions

- **The biggest editor surface so far.** Pointer drags in two axes with zoom and pan have more states than DEV-183's handles. The mitigation is the split: the model first with window-free tests (DEV-187), one property second, the rest last.
- **Baseline still partly unrun.** The e2e suite and the packaged smoke test were not run for five Phase 12 tasks, and a hand check on the Mac is open ([P12_SLICE2_REPORT.md](../../P12_SLICE2_REPORT.md) §5). Each UI task needs the app window to be checked for real. **That needs your approval each time.** Without it a task is checked by unit and dom tests only, and says so.
- **Redraw cost.** Sampling many properties at many ticks on every pointer move could be slow. DEV-187 measures it first; DEV-188 and DEV-189 state the budget and the result as measured.
- **A drag can write many values.** Moving a large multi-selection writes one value per key. It is one undo step and bounded by the keys that exist; the 10 MiB file cap is unaffected because no key is added.
- **Two sources of truth on screen.** The graph, the Inspector's fields, the segment graph and the timeline diamonds all show one key. The tests must show that a drag updates all of them from the same document.
- **The graph is not what a viewer sees for a clamped property.** A custom curve can overshoot a property's limits (DEC-043); the drawn curve must be the clamped value, which is what `propAt` returns, and the proposal should say so.
- **No screenshot exists** to compare the value graph with. Review is against the UI proposal and the design system tokens.
- **Unverified before the work:** the placement in the timeline area (Finding 3 and DEV-188); the redraw cost; whether wheel zoom conflicts with the timeline's own zoom (`+` and `−`, INTERACTION_SPEC §11); the flat-segment rule.

## Verification

| Gate | How | Command (run from `app/`, each alone) |
|---|---|---|
| Tests | Existing suite stays green; new tests added | `node node_modules/vitest/vitest.mjs run --project unit --project dom` |
| Types | Four projects | `node node_modules/typescript/bin/tsc -p tsconfig.shared.json --noEmit`, then `tsconfig.node.json`, `tsconfig.web.json`, `tsconfig.e2e.json` |
| Imports | Includes the determinism rule | `node scripts/check-imports.mjs` |
| Build | Once per task | `node node_modules/electron-vite/bin/electron-vite.js build` |
| Docs and design | From the repository root | `python3 tools/docs/check_docs.py`; `python3 design/tools/verify/verify_package.py --no-write` |
| Completion | Per task | `python3 scripts/harness/check_completion.py` |
| Review | `ui-ux-reviewer` on the DEV-188 proposal, its addendum for DEV-189, and both results; `qa-engineer` on all three (mutation checks on `setKeyValues`, the time rules and the model); `security-reviewer` is not planned, because no file, IPC or parse path is added (say if you want one) | Reports kept in each task's evidence file |
| Not run | The e2e suite and the packaged smoke test, unless you approve each run; a hand check on the Mac | — |

## Needs approval

Recommended answers are first.

1. **Approve the plan and the three records?** Each task still stops for its own completion approval.
2. **Scope:** all three tasks (recommended), or only DEV-187 and DEV-188 (a usable one-property graph; DEV-189 stays a candidate).
3. **FEATURES row ANIM-11 as Should (Phase 12), with the criteria above?** (a) Yes (recommended); (b) a different tier; (c) no row, the criteria stay in this plan.
4. **Several properties:** the active property on a real axis with the others dimmed and auto-fitted (recommended); or one property only, ever; or all on one normalised axis.
5. **Placement:** a Curves view that replaces the key lanes in the timeline area through a toggle (recommended, to be confirmed in the UI proposal); or a floating panel.
6. **Tracks:** layer and camera properties only (recommended); rig-part tracks later, if wanted.
7. **Design decision:** a post-MVP entry DD-30 for the value graph, since the approved design has none (recommended).
8. **App-window runs:** may the `qa-engineer` run the e2e suite for each task when it is ready? Answered per task. The hand check of the earlier Phase 12 work on your Mac is also still open.
9. **Commit and push** of this plan, the records and the TASKS.md rows, on your word (nothing is committed now).

## Change history

| Date | Change |
|---|---|
| 2026-12-20 | Drafted after the owner asked for slice 3 with the value graph and no schema change; records DEV-187 to DEV-189 created AWAITING_APPROVAL |
| 2026-12-20 | Approved by the owner with the recommended answers; FEATURES row ANIM-11 added to §11; DD-30 is added with the DEV-188 UI proposal; no task started |
