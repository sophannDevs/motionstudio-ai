# Plan · Phase 12, slice 1 (DEV-180 to DEV-183)

Written for the project owner, who approves the plan before any code. Plan only: no application code, test, config or schema was changed.

- **Status:** APPROVED by the owner, 2026-12-20 ("approve the slice 1 plan with the recommended answers"): the recommended answers to Needs approval 1 to 7. Question 8 (app-window runs) is answered per task, and question 9 (commit and push) is asked when due · **Date:** 2026-12-20 · **Planned from:** `main` at `311ef15`.
- **Brief:** the owner approved the first slice with no schema change (2026-12-20): P12-01, P12-02 and P12-04 of [P12_M0_PLAN.md](P12_M0_PLAN.md) §8, with the measurement harness first.
- **Owner answers that shaped this plan (2026-12-20):** task IDs from DEV-180; the plan drafts the FEATURES rows and the criteria; the measurement harness comes first.
- **Records:** [DEV-180](DEV-180.md), [DEV-181](DEV-181.md), [DEV-182](DEV-182.md) and [DEV-183](DEV-183.md), DEV-180 IN_PROGRESS, the others approved and waiting their turn. Rows added to [TASKS.md](../TASKS.md) §9.
- **Agents used:** none for this plan. Reviews are planned under Verification.

## Context loaded

| Source | Status | Used for |
|---|---|---|
| [P12_M0_PLAN.md](P12_M0_PLAN.md) §4, §8, §10, §14 | DRAFT, committed (`311ef15`) | The slice, the POC thresholds, the regression list |
| `design/docs/INTERACTION_SPEC.md` §3.5 (`:186-189`) | **Approved design** | The curve graph: 150 px, two draggable handles, x 0 to 1, y −0.5 to 1.5, one undo step, a readout |
| `design/docs/INTERACTION_SPEC.md` §3.6, §512 | Approved design | The motion path is "display only"; bezier drags merge into one undo entry |
| `docs/01-product/MVP_SCOPE.md:65,67,80` | Approved | Tier moves are recorded in its change history; the motion-path display is "Not scheduled" |
| `docs/04-engines/ANIMATION_ENGINE.md` §4, §9, §10 | PROPOSED | Evaluation rules; the cache and the lint rule it describes |
| `app/src/shared/commands/keys.ts`, `renderer/features/editor/timelineActions.ts`, `Inspector.tsx:198-280`, `shared/shortcuts/actions.ts`, `app/scripts/check-imports.mjs`, `app/vitest.config.mts` | Code, read only | What exists today |
| Decisions DEC-043, DEC-046 | PROPOSED (every decision is, CLAUDE.md) | Overshoot clamp; presets bake keys |

## Conflicts and corrections found while planning

1. **P12-04 is partly approved design, not new scope.** The approved design (§3.5) specifies a draggable two-handle curve graph for the selected key's ease. Production has four number fields and no graph (`Inspector.tsx:255-280`). So **DEV-183 closes a gap against the approved design**, and my earlier statement that the graph editor is "new scope" (P12_M0_PLAN §8, §14) was too broad. What remains new scope is a **value graph** across a whole property (zoom, pan, several properties). That is not planned here; it would be DEV-184, after DEV-183, with a UI proposal first.
2. **"Nudge" already exists.** Keys move by a frame (Shift: one second) with Alt+arrows (`Timeline.tsx`, key diamond handling). DEV-182 drops nudge.
3. **The segment-curve editor cannot edit tangents.** A key stores one ease for the segment to its right; there are no per-key handles. That is the schema's limit, and it stays (no schema change).
4. **Decisions are all PROPOSED.** As in every Phase 9 milestone, work proceeds on PROPOSED decisions and does not accept them.

## Tasks and order

```text
DEV-180 measurement harness ──► DEV-181 determinism guard + cache decision
DEV-182 key tools                      (independent)
DEV-183 curve graph in the Inspector   (independent; a UI proposal comes first)
```

Recommended order: DEV-180, DEV-181, DEV-182, DEV-183. Each is approved and closed on its own.

### DEV-180 · Measurement harness (POC-12-11)

- **What:** a repeatable script that times the production evaluator on a fixed, generated fixture, with warm-up and repeated runs, and writes a dated results note. **No app window**, so it measures `evaluate()`, keyed-property lookup and Bézier solving only. **Scrub, canvas and export time need the running app and are not measured**; the note says so.
- **How (needs approval):** a new opt-in vitest project `bench` in `app/vitest.config.mts` with files in `app/test/bench/`. The default check command (`--project unit --project dom`) does not run it, so the 926-test baseline is unchanged. No new dependency.
- **Fixture:** built in code from fixed numbers: N layers, K keys per property, a 64-part rig, a camera. Deterministic; a checksum of the display lists at the sampled ticks is printed so a changed fixture is visible.
- **Output:** median, p95 and spread, at least 3 warm-up and 10 measured runs, plus OS, architecture and Node version. Results go to a note under `docs/05-development/poc/` and are labelled "this Mac, not a hardware tier" (KI-23). **No budget is set from it without your approval.**

### DEV-181 · Determinism guard and the cache decision (P12-01)

- **Guard:** extend `scripts/check-imports.mjs` to refuse `Date`, `performance`, `Math.random`, `crypto` and timer calls in `src/shared/evaluator/` (the rule ANIMATION_ENGINE §10 describes and nothing enforces). It reuses the script's existing comment stripping. A test in `test/unit/imports.test.ts` feeds it a violating fixture and the real tree.
- **Cache decision:** from DEV-180's numbers, a written recommendation: build a per-layer cache or not. **No cache is built in this task.** If the numbers support one, it becomes a new task that you approve.
- **Documents:** ANIMATION_ENGINE §9 and §10 are corrected to say what exists.
- **Not in scope:** the depth 32 against 64 mismatch (P12_M0_PLAN §5 row 6). It is a separate defect candidate; filing it waits for your answer.

### DEV-182 · Key copy, paste, duplicate and scale in time (P12-02)

Behaviour proposed here, to approve with the plan:
- **Copy** takes the selected keys into an **in-app clipboard** (the editor store), not the operating system's. No IPC change, no file access. It holds property, time offset from the earliest key, value and ease. It is lost on quit.
- **Paste** puts the earliest copied key at the playhead (on the frame grid) on each selected layer. A key lands only on a property the target has (`propsFor`, and part tracks only when the target character has that part ID); the rest are skipped and counted in the message. A pasted key **replaces** a key at the same tick on that track (the same rule as presets, DEC-046). Values are clamped (`clampFor`). Locked layers refuse. At most 500 keys per paste **[A]**. One undo step, named "Paste N keys onto “layer”". Nothing is written if any step is refused.
- **Duplicate keys** is copy and paste at the playhead in one step **[A]**.
- **Scale in time** multiplies the gaps between the selected keys around the earliest one, by a factor from 0.1 to 10 **[A]**, snapped to frames. Refused with a message if two keys would land on one tick or a key would pass the project start. One undo step. **UI for the factor is a percent field in the key section of the Inspector** (a small addition, shown in the UI proposal).
- **Shortcuts:** `edit.copy` (Mod+C) and `edit.paste` (Mod+V) added to the shortcut table in the editor scope; the comment at `shortcuts/actions.ts:6` ("no clipboard action") is updated. Conflicts with text fields are checked against the shortcut rules (DEC-047) before the change.
- **Not in scope:** nudge (exists), cross-project paste of part keys, the system clipboard.

### DEV-183 · Curve graph for the selected key's ease (P12-04, the part the design specifies)

- **What:** the design's §3.5 graph in the Inspector's key section: a 150 px square showing the segment curve from `easeFraction`, a step for Hold, two draggable handles (x clamped 0 to 1, y −0.5 to 1.5), the readout "cubic-bezier(x1, y1, x2, y2)" or "hold (step)". A drag sets a custom ease through the existing `setKeyEase`, as **one undo step** ("Change easing", merged as in INTERACTION_SPEC §512). The four number fields stay: they give exact values.
- **Keyboard and accessibility:** each handle is focusable; arrows move it by 0.01 (Shift: 0.1); the graph has an accessible name and the readout is announced. WCAG 2.5.7 asks for an alternative to dragging, and the number fields are that.
- **First step, before any code: a UI proposal** (a short document, with a rough layout against the Inspector's existing sections), reviewed by `ui-ux-reviewer`, for your approval. The design is not changed (`design/` stays byte-identical); the proposal only places the specified graph.
- **Not in scope:** a value graph across time, zoom and pan, per-key tangents (no schema), and the editable motion path.

## Proposed FEATURES rows and criteria (not yet added to FEATURES.md)

On your approval they are added to [FEATURES.md](../../01-product/FEATURES.md) §4 and §8, with the tier move in [MVP_SCOPE.md](../../01-product/MVP_SCOPE.md)'s change history (`MVP_SCOPE.md:65`). Tier proposed: **Should**, because the Must feature ANIM-03 meets its own criteria without them. Statuses are PROPOSED. **P12-01 gets no row:** it is a quality rule under REQ-07 AC3 and CODING_STANDARDS rule 4.

| ID | Feature | Description | Tier | Depends on | Requirement | Screen |
|---|---|---|---|---|---|---|
| ANIM-08 | Curve graph for an ease | The design's two-handle graph for the selected key's ease, with exact fields kept. Shape a motion by sight and by number | Should | ANIM-03 | REQ-07 | SCR-08 |
| TIME-08 | Copy, paste and scale keys | Copy keys, paste them at the playhead on other layers or times, duplicate, and scale selected keys in time. Reuse motion without re-keying | Should | ANIM-03, TIME-02 | REQ-07 | SCR-08 |

| ID | Proposed criteria |
|---|---|
| ANIM-08 | 1. The graph draws the selected key's segment curve, and a step for Hold (`INTERACTION_SPEC.md:188`). 2. Dragging a handle sets a custom ease within x 0 to 1 and y −0.5 to 1.5, as one undo step named "Change easing". 3. The drawn curve and the evaluator agree to 1e-6 at 100 sampled points. 4. Each handle can be moved by keyboard, and the number fields stay in step with the graph |
| TIME-08 | 1. Copy then paste puts the keys at the playhead with the same relative times, values and eases, as one undo step. 2. A pasted key replaces a key at the same tick; a property the target lacks is skipped and reported; a locked layer refuses. 3. Scale in time keeps the first key fixed, snaps to frames, and refuses when two keys would meet or one would pass the start. 4. Undo restores a document equal to the original; redo reproduces the result. 5. Copy and paste leave the saved file free of anything but ordinary keys (no schema change) |

Criteria for DEV-180 and DEV-181 come from [P12_M0_PLAN.md](P12_M0_PLAN.md) §10 and are in their records.

## Files to change (planned)

| File | Task | Change |
|---|---|---|
| `app/vitest.config.mts` | 180 | Add the opt-in `bench` project |
| `app/test/bench/evaluator.bench.test.ts`, `app/test/bench/fixture.ts` | 180 | Harness and fixture |
| `docs/05-development/poc/P12_MEASUREMENT_BASELINE.md` | 180, 181 | Results and the cache recommendation |
| `app/scripts/check-imports.mjs`, `app/test/unit/imports.test.ts` | 181 | The determinism rule and its test |
| `docs/04-engines/ANIMATION_ENGINE.md` | 181 | §9 and §10 say what exists |
| `app/src/shared/commands/keys.ts` | 182 | `pasteKeys`, `scaleKeys` recipes and their problem checks |
| `app/src/renderer/features/editor/editorStore.ts`, `timelineActions.ts`, `EditMenu.tsx`, `Inspector.tsx` | 182 | In-app key clipboard, actions, menu entries, the percent field |
| `app/src/shared/shortcuts/actions.ts` | 182 | `edit.copy`, `edit.paste` |
| `app/test/unit/keys.test.ts`, `app/test/dom/editorKeys.test.tsx` | 182 | Tests |
| `docs/05-development/tasks/P12_DEV183_UI_PROPOSAL.md` (new) | 183 | The UI proposal, first |
| `app/src/renderer/features/editor/Inspector.tsx`, a new graph component | 183 | The graph |
| `app/test/dom/editorKeys.test.tsx` | 183 | Tests |
| `docs/01-product/FEATURES.md`, `MVP_SCOPE.md`, `ACCEPTANCE_CRITERIA.md`, `TRACEABILITY_MATRIX.md`, `docs/INDEX.md` | after approval | The new rows, criteria and tier record |
| `docs/05-development/TASKS.md` | now | §9 and its change-history row (done with this plan) |

No schema file, no `main/` or `preload/` file, no IPC channel and no dependency is touched.

## Risks and permissions

- **Baseline is unmeasured and partly unrun** (no e2e, no smoke test, no audit, P12_M0_PLAN §13). DEV-182 and DEV-183 change the editor, so their e2e checks open the app window. **That needs your approval each time** (the qa-engineer rule, Phase 11). Without it, they are checked by unit and dom tests only, and the report says so.
- **DEV-180's numbers describe this Mac only** and one code path. They are not a tier and not a user-facing speed.
- **Shortcut clashes:** Mod+C and Mod+V inside text fields must keep working. Checked against the shortcut rules before the change.
- **Keys written by paste and scale** add to the project size; the 500-key cap and the 10 MiB file cap are the bounds. The security review (below) looks at them.
- **Design baseline:** `design/prototype/` stays byte-identical (`verify_package.py --no-write` in each task's gates).

## Verification

| Gate | How | Command (run from `app/`, each alone) |
|---|---|---|
| Tests | Existing 926 stay green; new tests added | `node node_modules/vitest/vitest.mjs run --project unit --project dom` |
| Harness | DEV-180 only | `node node_modules/vitest/vitest.mjs run --project bench` |
| Types | Four projects | `node node_modules/typescript/bin/tsc -p tsconfig.shared.json --noEmit`, then `tsconfig.node.json`, `tsconfig.web.json`, `tsconfig.e2e.json` |
| Imports | Includes the new rule | `node scripts/check-imports.mjs` |
| Docs and design | From the repository root | `python3 tools/docs/check_docs.py`; `python3 design/tools/verify/verify_package.py --no-write` |
| Completion | Per task | `python3 scripts/harness/check_completion.py` |
| Review | `qa-engineer` on DEV-181 and DEV-182; `ui-ux-reviewer` on the DEV-183 proposal and result; `security-reviewer` on DEV-182 (what a paste can write) | Reports kept in each task's evidence file |
| Not run | The e2e suite and the packaged smoke test, unless you approve each run | — |

## Needs approval

Recommended answers are first.

1. **Approve the plan and the four records?** Each task still stops for its own completion approval.
2. **The harness runner:** (a) an opt-in `bench` project in `vitest.config.mts` (recommended); (b) a standalone script outside vitest, which needs a TypeScript runner the project does not have.
3. **FEATURES rows ANIM-08 and TIME-08 as Should, with the criteria above?** (a) Yes (recommended); (b) a different tier; (c) no rows, criteria stay in this plan.
4. **Scale in time:** keep it in DEV-182 with a percent field in the Inspector (recommended), or drop it from this slice.
5. **Key clipboard:** in-app only, lost on quit (recommended), or also the system clipboard (an IPC and security change, not planned).
6. **Paste conflict rule:** replace a key at the same tick (recommended, as presets do), or refuse.
7. **DEV-183 scope:** the design's segment graph only (recommended), with a value graph as a later DEV-184 after a UI proposal.
8. **App-window runs:** may the qa-engineer run the e2e suite for DEV-182 and DEV-183 when they are ready? Answered per task.
9. **Commit and push** of this plan, the records and the TASKS.md rows, on your word.

## Change history

| Date | Change |
|---|---|
| 2026-12-20 | Drafted after the owner approved the first slice with no schema change; records DEV-180 to DEV-183 created AWAITING_APPROVAL; P12-04 corrected: the segment graph is approved design (INTERACTION_SPEC §3.5), only the value graph is new |
| 2026-12-20 | Approved by the owner with the recommended answers; DEV-180 started; FEATURES rows ANIM-08 and TIME-08 added as a post-MVP section so the MVP counts stay unchanged |
| 2026-12-20 | ANIM-08 criterion 3 (1e-6 agreement) restated by the owner during DEV-183; the current wording is in FEATURES §11. The text above is kept as approved |
