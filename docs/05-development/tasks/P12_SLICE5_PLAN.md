# Plan · Phase 12, slice 5 (DEV-194 to DEV-196): ripple trim, track filter and housekeeping

Written for the project owner, who approves the plan before any code. Plan only: no application code, test, config, schema or design file was changed.

- **Status:** APPROVED by the owner, 2026-12-22 ("approve the slice 5 plan with the recommended answers", Needs approval 1 to 9); commit and push still wait for the owner's word · **Date:** 2026-12-22 · **Planned from:** `main` at `e6a458e`.
- **Brief:** "plan slice 5 with no schema change" (owner, 2026-12-22), from the slice 4 report's next-step option (b) ([P12_SLICE4_REPORT.md](../../P12_SLICE4_REPORT.md) §5, §6).
- **Records:** [DEV-194](DEV-194.md), [DEV-195](DEV-195.md), [DEV-196](DEV-196.md), approved, waiting their turn. Rows added to [TASKS.md](../TASKS.md) §9.
- **Agents used:** none for this plan. Reviews are planned under Verification.
- **Selection rule:** as in slice 4, only items that need **no schema change and no reversal of an earlier owner decision**. **Little of that kind is left.** The honest summary is: two small timeline features, and housekeeping that the earlier slices left open. Everything else needs a decision from you and is listed in "Not in this slice".

## Context loaded

| Source | Status | Used for |
|---|---|---|
| [P12_SLICE4_REPORT.md](../../P12_SLICE4_REPORT.md) §5, §6 | Draft, committed | What remains, and the open decisions |
| [P12_SLICE4_PLAN.md](P12_SLICE4_PLAN.md) "Not in this slice" | Approved | Items already ruled out, with their reasons |
| [P12_M0_PLAN.md](P12_M0_PLAN.md) §8 (rows P12-05 to P12-21), §10 | DRAFT, committed | Schema impact and priority per row |
| `docs/08-decisions/KNOWN_ISSUES.md` KI-37, KI-38 | Filed 2026-12-20 | The two timing tests |
| `docs/05-development/tasks/DEV-192.md`, `P12_DEV192_UI_PROPOSAL.md` | Completed, approved | What ripple already does and refuses |

Not read, so not claimed: the clip drag and trim code in `Timeline.tsx`, how rows are built there (for the filter), the two flaky test files, and the two documents that disagree on depth 32 and 64. Each task's first step is to read them, and a result that changes the plan comes back to you.

## Findings that shaped this plan

1. **TIME-09 left two natural follow-ups.** Ripple delete and Close gap are built. P12-18 also lists ripple (trim, a mode) and "filter and search tracks". Markers and regions (TIME-07) are Could and need v2.
2. **Ripple trim moves clips only.** Clips are visible spans and keys sit at absolute times, so the same rule as DEV-192 applies: keys and audio do not follow, and the control says so.
3. **A track filter is view state.** It is not saved and touches no document field. Its risk is in selection, focus order and the playhead lines when rows are hidden, which is unverified.
4. **The housekeeping items are real and small.** KI-37 and KI-38 are known to fail now and then (S4, P3), and three document corrections were listed as open in the slice 3 and slice 4 reports. They need no app source change.
5. **No new FEATURES rows are needed for DEV-196**; it is a chore. DEV-194 and DEV-195 need rows (below), not yet added.
6. **Everything here is PROPOSED.** Decisions stay PROPOSED, and work proceeds on them as in earlier tasks.

## Tasks and order

```text
DEV-196 housekeeping: KI-37, KI-38, three document corrections   (no feature; tests and documents only)
DEV-194 ripple trim for clips                                     (TIME-10; short UI proposal, then code)
DEV-195 filter and search tracks in the timeline                  (TIME-11; short UI proposal, then code)
```

The three are independent. Recommended order: DEV-196 first (it stabilises the suite the other two run), then DEV-194, then DEV-195. Each is approved and closed on its own, and you may stop after any.

### DEV-196 · Housekeeping
- **KI-37 and KI-38:** run each file alone and inside the full suite many times, capture the error text, find the wait that is too short, fix the test (never the app), and close the entry in KNOWN_ISSUES. Done when each passes ten full-suite runs in a row **[A: ten]**. If a failure cannot be reproduced, say so and leave the entry open.
- **Three document corrections:** the depth 32 against 64 mismatch, the PROJECT_SCHEMA §15 correction, and a PROPOSED decision entry for not adding a Bone entity (M0 plan P12-08). Each gets a change-history row; the decision stays PROPOSED.
- **Not in scope:** the evaluator's Bézier solver task (it changes the evaluator and needs its own plan), the light-theme handle contrast (a design token question).

### DEV-194 · Ripple trim for clips (P12-18, part)
- Trimming a clip's end edge (not its start edge: [P12_DEV194_UI_PROPOSAL.md](P12_DEV194_UI_PROPOSAL.md) §1, approved 2026-12-22) moves the later clips of the same track by the change, as one undo step named "Ripple trim". The same refusals as DEV-192: a locked layer, a start before 0, an overlap, an end past the project.
- **How it is asked** is decided in a half-page UI proposal after the clip drag code is read. Options: a modifier key held during the existing trim drag (a shortcut question for you), or a "Ripple trim" button that applies to the selected clip's last trim. A persistent ripple mode is **not** proposed.
- **Pure function first** in `ripple.ts`, tested without a window, as for DEV-192.
- **Not in scope:** a ripple mode, moving keys or audio, markers and regions.

### DEV-195 · Filter and search tracks (P12-18, part)
- A text box and a type filter (layers, groups, audio, camera) above the timeline rows. Rows that do not match are hidden; the match is on the layer's name. View state only, not saved, cleared when the project closes.
- **Rules:** hidden rows keep their keys and clips; selecting, deleting and ripple act on the selection as before, so a hidden but selected layer stays selected and the filter says how many are hidden; the playhead and the ruler are unaffected.
- **Short UI proposal first,** reviewed by `ui-ux-reviewer`; no design screenshot exists to compare with.
- **Not in scope:** saving the filter, filtering the Layers panel or the canvas, "select all matches".

## Proposed FEATURES rows and criteria (added to FEATURES §11 on approval)

On your approval they are added to [FEATURES.md](../../01-product/FEATURES.md) §11, not counted in the MVP totals. Tier proposed: **Should (Phase 12)**. Status PROPOSED. **[A]** marks an assumption.

| ID | Feature | Description | Tier | Depends on | Requirement | Screen | Task |
|---|---|---|---|---|---|---|---|
| TIME-10 | Ripple trim | Trim a clip edge and move the later clips of its track by the change | Should (Phase 12) | TIME-09 | REQ-07 | SCR-08 | DEV-194 |
| TIME-11 | Filter and search tracks | Show only the timeline rows that match a name or a type | Should (Phase 12) | TIME-02 | REQ-07 | SCR-08 | DEV-195 |

| ID | Proposed criteria |
|---|---|
| TIME-10 | 1. A ripple trim of a clip edge moves each later clip of the same track by the change in the clip's length, as one undo step named "Ripple trim". 2. The trimmed clip's length changes by the trim; a trim that would make it shorter than one frame is refused. 3. No clip starts before 0, overlaps another or runs past the project end; otherwise refused with a message and nothing changes. 4. A locked layer refuses with the lock message. 5. Keys, audio and other tracks do not move, and the control says so. 6. Undo restores a document equal to the original and redo repeats the result. 7. No schema change; only ordinary clips are saved |
| TIME-11 | 1. Typing a name shows only the rows whose name contains it, ignoring case; clearing it shows all rows. 2. A type filter shows only that kind of row. 3. Hidden rows keep their clips, keys and selection; selection actions work as before. 4. The number of hidden rows is shown. 5. The filter is not saved and changes no document field. 6. The text box is reachable by keyboard and its state is announced |

## Not in this slice

| Item | Why not |
|---|---|
| P12-05 motion path (a) | Would reverse your 2026-12-16 "Not scheduled" reading; a scope decision. It is the largest no-schema item left, if you want it |
| P12-09 two-bone IK | CHAR-08 is Deferred. The first step would be the proof of concept POC-12-06, with no product code |
| P12-14 camera shake and framing presets | CAM-03 is Could, and presets refuse the camera by rule |
| P12-11 (a) app-defined key sets | Covered mostly by key copy and paste and Copy pose; a gap would have to be named |
| A value graph for rig-part and swap tracks | A different write path (`writePartProps`) and limits; not asked for, and not read for this plan. A candidate for slice 6 |
| "Point" preset | No definition of it exists |
| P12-00 schema v2 and everything that needs it | Not approved |
| P12-08, P12-13, P12-20, P12-21 | Recommended against, deferred, blocked and Phase 13 |

## Files to change (planned)

| File | Task | Change |
|---|---|---|
| `app/test/unit/service.test.ts`, `app/test/dom/settingsSections.test.tsx` | 196 | The wait fixes |
| `docs/08-decisions/KNOWN_ISSUES.md`, PROJECT_SCHEMA, ARCHITECTURE and the DECISION_LOG | 196 | Closures, corrections and the PROPOSED decision, with change-history rows |
| `app/src/shared/commands/ripple.ts`, `app/src/renderer/features/editor/timelineActions.ts`, `Timeline.tsx`, `EditMenu.tsx` | 194 | The trim plan and its control |
| `app/src/renderer/features/editor/Timeline.tsx` and the editor store | 195 | Filter state and control |
| Tests under `app/test/unit` and `app/test/dom`, and `app/e2e/phase12.e2e.test.ts` | 194, 195 | Unit, dom and one e2e case each |
| `docs/05-development/tasks/` two UI proposals (new), FEATURES §11, `docs/05-development/TASKS.md` | 194, 195 | Proposals; rows after approval |

No schema file, no `main/` or `preload/` file, no IPC channel, no evaluator file and no dependency is touched. `design/prototype/` stays byte-identical. The exact files may change once the code is read.

## Risks and permissions

- **A flaky test may not reproduce.** KI-38's error text was never captured. DEV-196 then ends with an honest "not reproduced" and the entry stays open.
- **Ripple trim and the existing trim drag may collide.** A modifier key could clash with another binding; a collision check is part of the proposal.
- **A filter can hide a selected layer.** The plan keeps the selection and shows the hidden count; focus order is unverified.
- **Each UI task needs an app-window run** for its e2e case, which needs your approval each time. The hand check on the Mac of slices 1 to 4 is still open.
- **Another session** may edit `TASKS.md`. Commits stage only this slice's files and rows.

## Verification

| Gate | How | Command (from `app/`, each alone) |
|---|---|---|
| Tests | Suite stays green; new tests added | `node node_modules/vitest/vitest.mjs run --project unit --project dom` |
| Types | Four projects | `node node_modules/typescript/bin/tsc -p tsconfig.shared.json --noEmit`, then `tsconfig.node.json`, `tsconfig.web.json`, `tsconfig.e2e.json` |
| Imports, build | Once per task | `node scripts/check-imports.mjs`; `node node_modules/electron-vite/bin/electron-vite.js build` |
| e2e | A case each for DEV-194 and DEV-195 (opens the app window; each run needs your approval) | `node node_modules/vitest/vitest.mjs run --project e2e e2e/phase12.e2e.test.ts` |
| Docs and design | From the repository root | `python3 tools/docs/check_docs.py`; `python3 design/tools/verify/verify_package.py --no-write` |
| Completion | Per task | `python3 scripts/harness/check_completion.py` |
| Review | `ui-ux-reviewer` on both proposals and results; `qa-engineer` on DEV-194 and DEV-195 (mutation checks); none for DEV-196 (no app source) | Reports kept in each evidence file |
| Not run | The packaged smoke test and a hand check on the Mac, unless you approve them | none |

## Needs approval

Recommended answers are first.

1. **Approve the plan and the three records?** Each task still stops for its own completion approval.
2. **Scope:** all three (recommended), or any subset.
3. **FEATURES rows TIME-10 and TIME-11 as Should (Phase 12), with the criteria above?** (a) Yes (recommended); (b) a different tier; (c) no rows.
4. **How ripple trim is asked:** decide in the UI proposal after the code is read (recommended); or a modifier key now; or a button only.
5. **Ripple trim moves clips only,** as ripple delete does (recommended), or also keys (bigger; needs its own proposal).
6. **Filter scope:** the timeline rows only (recommended), or also the Layers panel.
7. **DEV-196 pass rule:** ten full-suite runs in a row per test (recommended), or a different number.
8. **Motion path (P12-05 a):** not in this slice (recommended), or reverse your 2026-12-16 reading and plan it as slice 6.
9. **Commit and push** of this plan, the records and the TASKS.md rows, on your word (nothing is committed now).

## Change history

| Date | Change |
|---|---|
| 2026-12-22 | Drafted after the owner asked for slice 5 with no schema change; records DEV-194 to DEV-196 created AWAITING_APPROVAL |
| 2026-12-22 | Approved by the owner with the recommended answers; FEATURES rows TIME-10 and TIME-11 added to §11; DEV-196 record type set to `code`; no task started |
| 2026-12-22 | DEV-194 narrowed to the end edge (owner, UI proposal approval). The TIME-10 row and criteria proposed above are the first wording; [FEATURES.md](../../01-product/FEATURES.md) §11 holds the current one |
