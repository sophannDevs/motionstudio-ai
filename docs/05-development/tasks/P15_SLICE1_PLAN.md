# Plan · Phase 15, slice 1 (15.A): mouths follow the sound, and English lines

Written for the project owner, who approves the plan before any code. Plan only: no application code, test, config, schema or design file was changed, and nothing was run except the documentation check.

- **Status:** APPROVED by the owner, 2026-12-24 ("approve the 15.A slice plan and screen proposal, all yes"), with the recommended answer to each question under Needs approval; no task has started, and commits are asked for separately · **Date:** 2026-12-24 · **Planned from:** `main` at `ff5e713`, with uncommitted DEV-214 work from another session in the tree.
- **Brief:** "yes, approve all of section 13, write the 15.A slice plan" (owner, 2026-12-24), from [P15_M0_PLAN.md](P15_M0_PLAN.md) §5, §6 and §13.
- **Screen proposal:** [P15_MOUTH_UI_PROPOSAL.md](P15_MOUTH_UI_PROPOSAL.md).
- **IDs:** DEV-220 to DEV-223, LIP-03, VOICE-09 and DD-34 were unused when proposed (a search of the documents and code). Task records, FEATURES §14, TASKS §12 and DD-34 were added on approval.
- **Agents used:** none. No agent has reviewed this plan or the proposal.

## Result

A character's mouth moves while its voice sounds and stays shut in silence, in AI Studio and on any voice clip you choose. English script lines are saved and checked as English. **No AI model, no download, no new dependency, no project format change, no new IPC channel.** It is not lip sync.

## Findings that shaped this plan

1. **Staging is instant, but reading sound is not.** AI Studio builds the animation once as a preview of what Apply will do, and again on Apply (`app/src/renderer/state/production.ts`). So the sound is read before the preview, as the caption fonts are, and both runs use the same values.
2. **AI Studio does not open the audio engine today.** Only the editor and the Asset Library set its session (`useSession`). The build step must do it, or every read returns nothing.
3. **The waveform data can be reused.** It holds 200 values a second, fewer on very long files (`app/src/renderer/audio/engine.ts:279`), so the rate is worked out from the data.
4. **The language of a line must come from its text.** Old projects have English lines saved as Khmer, which cannot be told apart from a choice. Nothing is rewritten when a project opens.
5. **The language never reaches the voice engine.** Only text is sent; splitting happens in the main process (`app/src/main/voice/service.ts:44`), so it must decide from the text too.
6. **The test audio is made of tones with known start times** (`app/e2e/fixtures/pack/`). Real speech exists only in local, untracked recordings, so committed tests use tones.

## Tasks and order

```text
DEV-220 English lines (independent)
DEV-221 the mouth rule, and AI Studio uses it
DEV-222 the same rule on a voice clip in the editor
DEV-223 proof: tones, real speech, then your two videos
```

Each is approved on its own. DEV-221 to DEV-223 depend on the one before. Sizes are relative, not time.

### DEV-220 · English lines (S)

- **Language from the text:** any Khmer letter means Khmer; otherwise Latin letters (and no Korean letters) mean English; anything else stays as today.
- **Where:** script Apply, script import, editing a line, and the on-screen `lang` attributes.
- **Warnings:** an English line gets none of the Khmer warnings, including the one that suggests Khmer number words.
- **Splitting:** in English text, a full stop followed by a space ends a sentence. Decimals and common abbreviations (Mr., Dr., e.g.) do not.
- **Unchanged:** Khmer text is split exactly as before. Lines you already generated keep their audio.
- **No control to correct the language** (question 3).

### DEV-221 · The mouth rule and AI Studio (M)

**The rule**, a pure function in `app/src/shared/audio`. All numbers are starting values [A], tuned in DEV-221.

| Point | Value |
|---|---|
| Loudness of a video frame | The largest sample in the frame's time, read at the clip's trim point |
| Loud reference | The 95th percentile of the frames above the floor, in the used part of the clip only (question 4) |
| Floor | 1% of full scale. A clip with nothing above it keeps the mouth shut |
| Sound | Above both the floor and 8% of the reference |
| Shortest shape | 2 frames, or about 0.067 s if that is longer. Shorter gaps and clicks are ignored |
| While sound lasts | Opens at its start. Shuts at a dip (below 60% of the neighbouring frames), or after 0.2 s open (rounded down to whole frames). Reopens after the shortest shape, only if at least that much sound remains |
| Silence | Shut. The mouth is also shut on the clip's last frame |
| When rules clash | Silence first, then the shortest shape, then the longest open time, then dips |
| Ignored | Clip gain, fades, mute and solo: the mouth follows the recording |

- **AI Studio** uses the rule instead of the fixed pattern. The keys are the same ordinary hold keys as today.
- **A sound that cannot be read** stops the build and names the file, if Mouth movement is on. There is no silent return to the fixed pattern.
- **The Talk gesture keeps the fixed pattern.** It has no sound.
- **Tuning** on takes 01 to 05 of the local VoxCPM2 Khmer and English recordings, so the values are settled before you approve this task.

### DEV-222 · Mouth on a voice clip (M)

- **Where:** the editor's audio panel, with exactly one clip selected. See the screen proposal.
- **What it writes:** hold keys on the chosen character layer, one undo step. It replaces mouth keys inside the clip's time only, and keeps those outside.
- **Keys do not follow the clip.** If you move, trim or regenerate it, run the action again.

### DEV-223 · Proof (S)

- **Automated:** tones with known silences; save and reopen; preview against MP4.
- **Real speech:** the tuned values are checked on takes 06 to 11 of the local recordings, which tuning did not use. Openings per second and the longest open and shut stretches are recorded.
- **Your two videos:** one Khmer, one English. You watch and judge.
- **The three results are reported separately**, in a slice report.

## Proposed FEATURES rows (added on approval, not counted in MVP totals)

Tier: **Should (Phase 15)**. Status PROPOSED.

| ID | Feature | Depends on | Requirement | Screen | Task |
|---|---|---|---|---|---|
| LIP-03 | Mouths follow the loudness of a voice clip | CHAR-03, VOICE-04 | REQ-09 | SCR-08, AI Studio | DEV-221, DEV-222 |
| VOICE-09 | English dialogue lines handled as English | VOICE-01 | REQ-09 | SCR-07, AI Studio | DEV-220 |

| ID | Proposed criteria |
|---|---|
| LIP-03 | 1. On made tones, the mouth first opens within 1 frame of the sound's start and is shut no later than 1 frame after its end. 2. Every silence of 0.2 s or more shows a shut mouth, and no open stretch is longer than the set time. 3. The same sound and project give the same keys apart from IDs. 4. Keys are ordinary hold keys, written in one undo step. 5. Running it again changes only mouth keys inside the clip's time. 6. Preview and MP4 show the same mouth at sampled points. 7. The app never calls it lip sync |
| VOICE-09 | 1. A new or edited line in Latin letters without Khmer is saved as English, and a Khmer line as Khmer. 2. An English line shows no Khmer warning. 3. Long English text is split at sentence ends. 4. Khmer text is split exactly as before. 5. Existing takes stay ready |

**Slice-wide:** existing projects open unchanged; the existing tests pass, with these changed on purpose: the two mouth tests of script staging in `app/test/dom/production.test.tsx` and the English case in `app/test/unit/khmer.test.ts:79`. The Talk gesture tests stay unchanged. You accept both videos. LIP-03 does **not** satisfy LIP-01, which needs accuracy against hand-labelled mouth shapes.

## Files to change (planned)

| File | Task | Change |
|---|---|---|
| `app/src/shared/text/khmer.ts` | 220 | Language from text, warnings, full stops |
| `app/src/renderer/state/voiceCommands.ts`; Voiceover and AI Studio screens | 220 | Save the language; `lang` attributes |
| `app/src/shared/audio/` (new file) | 221 | The mouth rule |
| `app/src/shared/commands/production.ts` | 221 | Staging uses loudness |
| `app/src/renderer/audio/engine.ts`, `state/production.ts`, `features/aistudio/` | 221 | Read the sound before the preview; errors |
| `app/src/shared/commands/gestures.ts` | 222 | Share the "replace keys in a range" step |
| `app/src/renderer/features/editor/` (`AudioInspector.tsx`, one new file) | 222 | The action and its states |
| `app/test/`, `app/e2e/` | all | Tests |
| FEATURES, TASKS, CHARACTER_ENGINE, USER_GUIDE, DESIGN_DECISIONS, decision log, INDEX, `CLAUDE.md` | all | Rows, DD-34, a PROPOSED decision, stage |

No schema, evaluator, renderer, main-process IPC or dependency change is planned. If one proves necessary, the work stops and comes to you.

## Risks

| Risk | Effect | Handling |
|---|---|---|
| Loudness mouths look mechanical | You would not use it | Tuned on real speech; judged by you; keys are editable |
| Noise or music inside a recording | The mouth stays open or keeps moving | Said on the screen; hand editing |
| Quiet word endings | The mouth shuts early | Checked on real speech; the 8% value is tuned |
| Reading long clips takes time | AI Studio's preview appears later | Shown as loading; each take is read once a session |
| Two sessions editing the same files | Lost or mixed work | No 15.A code until DEV-214 is closed |

## Verification

| Gate | How | Command (from `app/`) |
|---|---|---|
| Unit and component tests | Language, splitting, the rule, staging, screen states | `node node_modules/vitest/vitest.mjs run --project unit --project dom` |
| Types and imports | Four type checks, import lint | `node node_modules/typescript/bin/tsc -p tsconfig.shared.json --noEmit` (and `node`, `web`, `e2e`); `node scripts/check-imports.mjs` |
| End to end (opens the app window) | Tones to MP4, save and reopen | build, then `node node_modules/vitest/vitest.mjs run --project e2e` |
| Your run | DEV-223 | By hand, you watch and judge |
| Documents and design | Each task | `python3 tools/docs/check_docs.py`; `python3 design/tools/verify/verify_package.py --no-write` |

A security review is not proposed: no new file, channel or network access.

## Before coding starts

1. **DEV-214 is closed.** It is still in progress in the other session.
2. **You approve this plan and the screen proposal.**

The Khmer listening test (TE-05) can be run at any time; 15.A does not wait for it.

## Needs approval

| # | Question | Recommendation |
|---|---|---|
| 1 | This plan, tasks DEV-220 to DEV-223 (IDs from DEV-220 reserved for Phase 15), and LIP-03 and VOICE-09 with their criteria? | Yes |
| 2 | The screen proposal, recorded as DD-34? | Yes |
| 3 | Take a line's language from its text only, with **no control to correct it**? The audit said it could be corrected, but the project format cannot remember a manual choice | Yes |
| 4 | Compare loudness with the 95th percentile, not the single loudest point the audit named? One click would otherwise hide the speech | Yes |
| 5 | End-to-end test runs that open the app window? | Yes |

Commits are asked for separately.

---

## Change history

| Date | Change |
|---|---|
| 2026-12-24 | Created: the 15.A plan, awaiting the owner's approval |
| 2026-12-24 | Approved by the owner; records DEV-220 to DEV-223, FEATURES §14, TASKS §12 and DD-34 added |
