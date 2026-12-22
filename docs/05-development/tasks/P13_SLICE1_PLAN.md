# Plan · Phase 13, slice 1 (13.A, DEV-200 to DEV-203): script to animation with fixed rules

Written for the project owner, who approves the plan before any code. Plan only: no application code, test, config, schema or design file was changed, and nothing was run.

- **Status:** APPROVED by the owner, 2026-12-22 ("yes, approve the plan and screens, start DEV-200"), with the recommended answer to each question under Needs approval; commits are asked for separately · **Date:** 2026-12-22 · **Planned from:** `main` at `91af1a2`.
- **Brief:** "start 13.A with the detailed plan and screen proposal" (owner, 2026-12-22), from [P13_M0_PLAN.md](P13_M0_PLAN.md) §6.
- **Screen proposal:** [P13_DEV202_UI_PROPOSAL.md](P13_DEV202_UI_PROPOSAL.md).
- **Records:** [DEV-200](DEV-200.md), [DEV-201](DEV-201.md), [DEV-202](DEV-202.md), [DEV-203](DEV-203.md). Rows in [TASKS.md](../TASKS.md) §10.
- **Agents used:** none. No agent has reviewed this plan or the proposal.

## Result

You paste a Khmer script with `Name: line` rows. The app makes a voice per speaker, then places a background, characters, entrances, camera cuts, captions and mouth movement. The result is an ordinary editable project that exports to MP4. **Fixed rules make every choice; no AI model is involved.**

## Context loaded

| Source | Status | Used for |
|---|---|---|
| AI Studio: `design/docs/SCREEN_INVENTORY.md:287-330`, screenshots `05-aistudio.png`, `aistudio-asset-mapping.png` | Approved design (prototype behaviour) | Screen layout and script format |
| `docs/01-product/FEATURES.md` VOICE-01, VOICE-05, STORY-01 | Approved rows | Overlap with the new rows |
| `khmer.ts`, `voiceCommands.ts`, `voiceActions.ts`, `VoiceoverScreen.tsx` | Code | Script import, takes, sync |
| `characters.ts`, `presets.ts`, `text.ts`, `layers.ts`, `evaluate.ts`, `pixiStage.ts` | Code, read in part | Staging rules |
| `app/e2e/fixtures/pack/` | Test fixtures, the project's own art | Sample cast |

Not read, so not claimed: how rig bounds set a character's content size, the font-loading code, the workflow-bar and route code beyond their AI Studio lines, and the end-to-end support code beyond the pack loader. Each task reads what it needs first, and a result that changes the plan comes back to you.

## Findings that shaped this plan

1. **Speakers are not stored by anything today.** The schema allows a speaker and a voice per line; only one narrator is created.
2. **A voice-reference fault appears with two voices.** "Use as voice reference" always sets the first voice (`VoiceoverScreen.tsx:76`, used by the button on each line), so on the second character's line it would set the wrong voice. DEV-200 fixes it.
3. **The camera moves captions too.** The view is applied to the whole frame (`pixiStage.ts:186`). So the camera only cuts, and captions are positioned to cancel the zoom.
4. **Text does not wrap.** The recipe must add line breaks (`pixiStage.ts:141`).
5. **Voice works only in the development build** (`voxcpm.ts`, `resolveVoxcpmConfig`). The installed app cannot run this end to end.
6. **This overlaps VOICE-01 and VOICE-05,** which are gated by TE-05. It delivers part of them under the existing voice deviation (DEC-039), with no quality claim. STORY-05 also builds part of the AI Studio wizard screen (AI-03, Deferred); AI-03 itself stays Deferred.

## Tasks and order

```text
DEV-200 script format, speakers, one voice each
DEV-201 staging rules (pure, tested without a window)
DEV-202 the AI Studio screen, review and Apply
DEV-203 end-to-end test and one real Khmer run to MP4
```

Each depends on the one before and is approved on its own.

### DEV-200 · Script, speakers and voices
- **First step, a check:** with the installed voice engine, make two short Khmer samples with two voice settings, outside the app. You listen. If they cannot be told apart, the work stops and comes back to you.
- **Format:** a `[…]` row (for example `[Scene: ការិយាល័យ]`) starts a scene; lines before the first one are scene 1. A line is `Name: text`, with `:`, `：` or `៖`. A row without a name continues the line above. Line text is not changed.
- **Limits [A]:** 20,000 characters (the design's cap), 10 scenes, 60 lines, 120 characters a line (three caption rows; a longer line must be split), 4 speakers. A row that cannot be read, or a scene with no line, is reported by row number and nothing changes.
- **A new parser**; `parseScript` stays as it is for the Voiceover screen.
- **One command** sets the project's scenes and lines from the script, with each line's speaker and voice. Takes are kept for lines whose speaker and text did not change. **It refuses a project with any layer besides the camera,** because changing scene lengths would move scenes under existing content. After Apply, undo the staging before changing the script.
- **Voices:** one per speaker, named after the character, each with its own style text and seed. The Voiceover screen uses each line's own voice for settings and reference.

### DEV-201 · Staging rules

Apply runs the existing voice sync with "fit scene lengths", then these rules, as **one undo step** named "Build animation from script". All times land on whole frames. The voice sync lives in the renderer, so the renderer runs sync and then the `shared` staging recipe inside a single `apply`; the dry run uses the same combination.

| Item | Rule |
|---|---|
| Timing | The existing rules: 0.3 s before the first line of a scene, the voice's pause between lines, 0.5 s after the last |
| Background | The chosen image, scaled to cover the frame, for the whole project |
| Characters | A fixed place each, evenly spaced, in order of first speaking; 70 % of frame height, feet near the bottom; on screen in the scenes where they speak |
| Entrance | The "Slide in" preset from the nearer side, the first time only |
| Camera | Cuts only: scene 1 full view, every second scene 1.15× closer |
| Captions | One text layer per line, in a "Captions" group, shown while the line is spoken; Khmer font; broken at word boundaries, about 40 characters a row |
| Mouths | Open and rest shapes alternate every 4 frames during the character's own line, ending at rest |
| Not done | Expressions, gestures, walking, pointing, music, sound effects, transitions |

### DEV-202 · Screen
The four steps in the screen proposal. It also adds a **sample cast** you can load into an empty project (Alex, Mia and a classroom, from the project's own fixture art), so you can try the flow without making art. How it is loaded (a button, or a ready-made project folder) is settled after reading the pack loader.

### DEV-203 · Proof
- An end-to-end test with a project seeded with the pack's tone files, so no voice model runs.
- One real run by you: two characters, two scenes, four Khmer lines, about 20 to 30 seconds, exported to MP4. **The two results are reported separately.**

## Proposed FEATURES rows (added on approval, not counted in MVP totals)

Tier: **Should (Phase 13)**. Status PROPOSED.

| ID | Feature | Depends on | Requirement | Screen | Task |
|---|---|---|---|---|---|
| STORY-03 | Script with scenes and speakers | STORY-01, CHAR-01 | REQ-01, REQ-09 | SCR-05 | DEV-200 |
| STORY-04 | Staging from a script | STORY-03, CHAR-06, ANIM-04 | REQ-01 | SCR-05 | DEV-201 |
| STORY-05 | Script-to-animation screen (rule-based) | STORY-04 | REQ-01 | SCR-05 | DEV-202, DEV-203 |

| ID | Proposed criteria |
|---|---|
| STORY-03 | 1. `Name: line` and `[…]` rows give scenes, speakers and lines, with line text unchanged. 2. A row that cannot be read is reported by number and nothing changes. 3. Each speaker is matched to one character of the project, and no two speakers to the same one. 4. Each speaker's lines use that speaker's voice, and a voice reference applies to that voice only. 5. The script is refused, with the reason, on a project with any layer besides the camera |
| STORY-04 | 1. Background, characters, entrances, camera cuts, captions and mouths are ordinary editable data; no schema change. 2. One undo removes them and restores the earlier voice track and scene lengths. 3. The same input gives the same result apart from IDs. 4. The project passes validation. 5. Captions show only during their line and stay inside the frame; mouth keys fall only within that character's lines and end at rest. 6. A character without a mouth set gets a warning, not a failure |
| STORY-05 | 1. Four steps; a later step opens when the earlier ones are complete. 2. Nothing is staged before Apply, and Apply is one undo step. 3. When Apply is blocked, the reason is shown. 4. The screen says no AI model is used and shows no control without effect. 5. Keyboard reachable; progress is announced. 6. Leaving with unsaved script text asks first. 7. An MP4 of the four-line run exports and plays |

## Files to change (planned)

| File | Task | Change |
|---|---|---|
| `app/src/shared/text/script.ts` (new) | 200 | Parser |
| `app/src/renderer/state/voiceCommands.ts`, `voiceActions.ts` | 200 | The script command and voices per speaker |
| `app/src/renderer/features/voice/VoiceoverScreen.tsx` | 200, 202 | Each line's own voice; a warning about syncing after staging |
| `app/src/shared/commands/production.ts` (new) | 201 | Staging rules |
| `app/src/renderer/features/aistudio/` (new), `screens.ts`, `routes.ts`, `WorkflowBar.tsx` | 202 | The screen and its two entry points |
| `app/test/unit/`, `app/test/dom/`, `app/e2e/` | all | Tests |
| FEATURES, TASKS, `design/docs/DESIGN_DECISIONS.md` (DD-32), decision log | all | Rows, DD-32, and a PROPOSED entry for the architecture |

No schema, evaluator, IPC or dependency change is planned. If one proves necessary, the work stops and comes to you.

## Risks

| Risk | Effect | Handling |
|---|---|---|
| Two voices sound alike, or Khmer is poor | The result is not usable | Checked first in DEV-200; you judge; no quality claim |
| White captions on a light background are hard to read | Captions have no outline or box today | A white or dark choice in step 4 |
| Characters of very different shapes are placed badly | Overlap or cut off | Ordinary layers; move them by hand |
| Mouths move during pauses inside a line | Looks approximate | Stated on the screen; real lip sync is not in this slice |
| Syncing or regenerating voice after Apply | Voice and staging drift apart | Warning; undo and apply again |
| A `:` inside ordinary text is read as a name | A wrong speaker | Step 2 lists the speakers; fix the script |

## Verification

| Gate | How | Command (from `app/`) |
|---|---|---|
| Unit and component tests | Parser, command, every staging rule, screen states | `node node_modules/vitest/vitest.mjs run --project unit --project dom` |
| Types and imports | Four type checks, import lint | `node node_modules/typescript/bin/tsc -p tsconfig.shared.json --noEmit` (and `node`, `web`, `e2e`); `node scripts/check-imports.mjs` |
| End to end (opens the app window) | DEV-202, DEV-203 | build, then `node node_modules/vitest/vitest.mjs run --project e2e` |
| Real voice run | DEV-200 check and DEV-203 | By hand, you listen and watch |
| Documents and design | Each task | `python3 tools/docs/check_docs.py`; `python3 design/tools/verify/verify_package.py --no-write` |

## Needs approval

| # | Question | Recommendation |
|---|---|---|
| 1 | This plan, the four tasks and the three FEATURES rows with their criteria? | Yes |
| 2 | The screen proposal, and recording it as DD-32? | Yes |
| 3 | Running the installed voice engine (no download), starting with the two-voice check? | Yes |
| 4 | End-to-end runs that open the app window? | Yes |
| 5 | The sample cast from fixture art for your first tries? | Yes; your own art later |

Commits are asked for separately.

---

## Change history

| Date | Change |
|---|---|
| 2026-12-22 | Created: the 13.A plan, awaiting the owner's approval |
