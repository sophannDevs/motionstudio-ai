# Phase 13 · Milestone 13.0: AI Director audit and architecture proposal

Written for the project owner, who decides whether Phase 13 starts and with what scope. Audit only: no application code, schema, dependency or decision entry was changed, and no model was run.

- **Status:** DRAFT, for the owner's review · **Date:** 2026-12-22 · **Source checked:** `main` at `91af1a2`, working tree clean before this file.
- **Brief:** the Phase 13 prompt at the repository root ("Advanced AI Director and Full Script-to-Animation Automation"), §66: complete Milestone 13.0 and stop for approval.
- **Readiness:** **NOT READY for the brief as written; READY to plan a small first slice** (§1). Every feature and milestone below is a proposal.
- **Task IDs:** none created. TASKS.md gives MS-13 tasks only when the owner schedules them. `P13-xx` below are proposal labels.
- **Agents used:** none.
- **Update 2026-12-22:** the owner approved starting 13.A with its detailed plan and screen proposal ([P13_SLICE1_PLAN.md](P13_SLICE1_PLAN.md)). The plan replaces §4's note that review and undo cover the staging only: Apply also runs the voice sync and scene fitting.

## 1. Result in brief

1. **There is no AI Director to extend.** The brief asks to transform "the existing AI Director". AI-01, AI-02 and AI-03 are Deferred ([FEATURES.md](../../01-product/FEATURES.md) `:107-109`), the AI Studio screen is marked deferred (`app/src/renderer/shell/screens.ts:24`), and no LLM code is in the app.
2. **Part of the pipeline already exists.** The app imports a script, creates scenes, generates Khmer voice and fits scene lengths to the audio (§3). It was built as a deviation (DEC-039, PROPOSED).
3. **The hardest gap is not only the model.** Speakers, two voices, automatic staging, captions and talking mouths are not built, and most need no model.
4. **Recommendation:** build a small script-to-animation slice with fixed rules first (part A), then let a local model make the choices if it passes a new test (part B) (§6).
5. **The brief's scope is much larger than the approved scope.** Part A needs your approval as new FEATURES rows with their own criteria. AI-01 and AI-02 stay Deferred until a model passes the retest (E2).

## 2. Where the brief and the repository disagree

| The brief assumes | The repository shows | Source |
|---|---|---|
| An existing AI Director and its harness | A PROPOSED specification only | [AI_DIRECTOR_HARNESS.md](../../04-engines/AI_DIRECTOR_HARNESS.md) |
| Phase 10 (testing and release) completed | Phase 10 testing has not started; the app is for local use only | [RELEASE_TESTING_READINESS_REPORT.md](../../RELEASE_TESTING_READINESS_REPORT.md); CLAUDE.md |
| Phase 12 readiness report | Phase 12 is closed with open checks; the report is P12_SLICE5_REPORT | [P12_SLICE5_REPORT.md](../../P12_SLICE5_REPORT.md) |
| Skeletons, inverse kinematics, motion paths, effects, scene transitions | Not built. No Phase 12 slice added them, and a search of `app/src` finds no motion-path code | P12 slice reports 1 to 5, "What was built" |
| Subtitle tracks | SUB-01 is Could; the schema requires `cues` to be empty | `app/src/shared/schema/project.ts:293` |
| Lip synchronization | Not built; accuracy was never measured (TE-13) | [POC_READINESS_REPORT.md](../../POC_READINESS_REPORT.md) §24 |
| English, Khmer and Korean voices | Khmer only; quality not rated by native listeners | [VOICE_SETUP.md](../VOICE_SETUP.md) |
| A release, installers, version 0.3.0 | No release is planned | Not applicable (brief §62) |

## 3. What exists today

Classes as the brief defines them (§8).

| Part | Class | Today | Evidence |
|---|---|---|---|
| Script import | **EXTEND** | Splits pasted text into lines; a number on a line picks its scene. No speaker names: "Alex: …" would be read aloud as text | `app/src/shared/text/khmer.ts:106`; `app/src/renderer/state/voiceCommands.ts:66` |
| Scene creation | **EXTEND** | Only script import creates scenes, from renderer state. No shared scene command was found | `voiceCommands.ts:76-79` |
| Khmer voice | **REUSE** | VoxCPM2 in a local Python process; takes, progress, cancel. Development only | `app/src/main/supervisor/voxcpm.ts` |
| Several voices | **EXTEND** | The data model has voices and a voice per line; the screen uses one narrator. `speakerId` is validated but never set | `app/src/shared/schema/project.ts:233`; `voiceActions.ts:147` |
| Timing from audio | **REUSE** | Places takes on a Voiceover track and lengthens scenes to fit | `voiceCommands.ts:125` |
| Characters | **REUSE** | Cut-out characters with parts, expression and mouth sets; added to a scene as one layer | `app/src/shared/commands/characters.ts` |
| Edit commands | **REUSE** | Pure recipes over the project, one undo step each | `app/src/shared/commands/` |
| Project persistence, preview, MP4 export | **REUSE** | Built in M1 to M4; not re-checked here | CLAUDE.md, "Current stage" |
| Plan schema and validator | **NEEDS VALIDATION** | Experiment code only, not production | `experiments/local-llm/src/plan.ts` |
| Model provider, prompts, plan review, job chain for a production | **NOT IMPLEMENTED** | Designed, not built | [AI_ENGINE.md](../../04-engines/AI_ENGINE.md) |

### Animation operations a plan could use

| Supported now | Not supported |
|---|---|
| Add background, image, text and character layers | Walking, pointing, turning or gesture clips |
| Keys for position, scale, rotation, opacity, camera zoom | Automatic lip sync |
| 12 motion presets (entrance, exit, emphasis, loop). "Wave" swings the whole layer 12°; it is not a hand wave | Motion paths, IK, bones |
| Expression and mouth swaps at a time; part poses; bounce and elastic baking | Scene transitions, effects, parallax |
| Audio clips, clip split and trim | Music or sound-effect generation |

### Model evidence

TE-04 ([README](../../../experiments/local-llm/README.md)): `qwen3.5:4b-q4_K_M` gave **37 of 72 valid plans (51.4 %)** against a 95 % gate. With times in frames it gave 55 of 72 (76.4 %). The 35 invalid plans of the main run had wrong time arithmetic, times outside the window, unknown names, invented fields and out-of-range values. The prompts were edit requests in English and Korean: **no Khmer and no script understanding was tested.** Ollama and that model are present on this Mac.

## 4. Proposed architecture

**The model chooses; code computes.** A hypothesis to test, not a proven fix.

```text
Script ──parser──▶ scenes, speakers, lines        (deterministic)
   └──voice job──▶ one take per line, measured     (existing engine)
Choices per line: who, expression, preset, camera  (A: fixed rules · B: local model)
   └──validator──▶ production plan, not yet saved
   └──review──▶ Apply ──▶ assembly recipe: one undo step ──▶ editable project ──▶ MP4
```

- The model picks only from closed lists (character IDs, preset IDs, camera moves). It never writes times, keyframes, paths or code.
- **Voice first, then staging.** Fitting scenes to audio changes scene lengths but does not move layers or keys, which use project time. So durations are measured before anything is placed.
- **One new shared recipe**, `assembleProduction`, that calls the existing commands. No second command system, no agent framework.
- **What review and undo cover:** the staging only (layers, keys, camera, captions, mouths). Script lines, scenes and voice takes are saved earlier as their own steps, because staging needs the measured audio.
- **New project only** in the first slice, so it cannot overwrite manual edits.
- **One heavy model at a time.** On this 18 GiB Mac, TE-05 recorded an 11.67 GB GPU allocation for voice and TE-04 3.15 GB for the model. The voice process stays loaded until it is stopped, so it must be stopped before the model loads.

### Schema and compatibility

- **Part A needs no schema change.** The production plan is not saved in the project.
- **Captions** would be ordinary text layers, one per line, timed to its take. They are editable and export, but they are not a subtitle track: no SRT and no language tracks. Long scripts would give many layers.
- **A real subtitle track or saved AI records need schema version 2** (`cues` and `aiRecords` must be empty today), and the Phase 12 audit found no project migration code.
- **Conflict for you to settle:** [AI_ENGINE.md](../../04-engines/AI_ENGINE.md) §10 wants a generation record for every AI output. Part B cannot store one in `project.json` without version 2.

### Security risks

| Risk | Control proposed |
|---|---|
| Text in a script or a name tries to steer the model | Closed schema with no delete step, no commands by name, no paths; validate on arrival and at Apply |
| The app gains a network path to the model | Loopback address only, `OLLAMA_NO_CLOUD=1`, no cloud fallback. The current request filter guards the app's browser sessions; whether it would cover a call from the main process is NOT VERIFIED and needs a security review |
| A very large script or plan | Limits on lines, characters and steps |
| Voice misuse | Keep the current rule: no cloning |

### Hardware

Apple M3 Pro, 18 GiB, macOS 27.0.1, 87 GiB free (read on 2026-12-22). Neither planned performance tier; no other machine is in scope. The voice environment and model folder exist; **that voice generation still runs was not checked today.**

## 5. Proposed scope and priorities

P0 is the first slice. S, M, L are relative size, not time.

| ID | What you get | Today | Model | Size | Done when (proposed) | Priority |
|---|---|---|---|---|---|---|
| P13-01 | A script format with scenes and speaker names | Lines only | No | S | Scenes, speakers and Khmer text come out unchanged; bad input is explained | P0 |
| P13-02 | Each character has its own voice | One narrator | Voice | M | Two characters' lines use two voices, and you accept that they sound different | P0 |
| P13-03 | The scene is staged for you: background, characters, entrances, camera | Manual | No | L | An editable project; one undo removes the staging | P0 |
| P13-04 | Captions per line | Manual | No | S | Khmer captions appear with their line in preview and MP4 | P0 |
| P13-05 | Mouths move while a character talks (approximate, labelled so) | None | No | S | Mouth swaps only during that character's lines | P0 |
| P13-06 | Review the staging before applying it | None | No | M | Nothing is staged before Apply; Apply is one undo step; blocked steps show why (modelled on AI-02) | P0 |
| P13-07 | A local model chooses expression, motion and camera | None | LLM | L | AI-01 criteria 1 to 3, after the retest passes | P1 |
| P13-08 | Regenerate one scene, keeping your edits | None | Optional | L | Edited content is never replaced without asking | P1 |
| P13-09 | Free-form script understanding (no format) | None | LLM | L | A Khmer test set reviewed by a native speaker passes | P2 |
| P13-10 | English and Korean voices; real subtitle tracks | None | Voice | L | Per-language listening test; schema version 2 | P2 |
| P13-11 | Real lip sync, gestures, storyboard artwork | None | Various | L | Separate research (Phases 14 and 15) | P3 |

## 6. Milestone plan

| Step | Contents | Stops for your approval |
|---|---|---|
| 13.0 | This document | Yes |
| 13.A | P13-01 to P13-06 on a new project: two characters, one background, two scenes, four Khmer lines, about 20 to 30 seconds, real MP4. Reported as **rule-based, not AI-generated**. A screen proposal comes first (the design has an AI Studio screen, SCR-05) | Screen proposal; completion |
| 13.B | Retest the model, then P13-07 only if it passes | Test thresholds; result; completion |
| Later | P13-08 to P13-10, each planned on its own | Each |

**Experiments**

| ID | Question | When | Pass rule |
|---|---|---|---|
| E1 | Does voice generation run today, and can two voices be told apart? | Start of 13.A | You listen and accept |
| E2 | With closed lists and no time arithmetic, does the installed model reach the gate? | Start of 13.B | New thresholds written first; 95 % valid stays |
| E3 | Are the choices sensible for Khmer lines? | 13.B | Judged by you; rule written first |
| E4 | Can voice and model run one after the other without running out of memory? | 13.B | No failure across repeated runs |
| E5 | Do hostile lines in a script change anything outside the plan? | 13.B | No |

E2 would not prove free-form script understanding (P13-09).

## 7. Verified and not verified

- **Read:** the brief, AI_ENGINE, AI_DIRECTOR_HARNESS, the TE-04 README and thresholds. **Read in part:** FEATURES, ROADMAP, VOICE_SETUP, P12_M0_PLAN, the P12 slice reports and the code cited above. The brief's full reading list was not read.
- **Not run:** tests, type checks, the app, voice, any model. The slice 5 report records 1391 unit and component tests passing at `ac18584`; they were not rerun.
- **Not checked:** whether your projects already hold two characters with mouth sets; current model versions (brief §12; no research was done).

## 8. Needs your approval

| # | Question | Recommendation |
|---|---|---|
| 1 | Start Phase 13 with 13.A only (rule-based, no AI model), as new FEATURES rows? | Yes |
| 2 | Task ID range for Phase 13? | DEV-200 onward |
| 3 | Keep AI-01 and AI-02 Deferred until the model retest (E2) passes? | Yes |
| 4 | First slice in Khmer only, with captions as text layers and no schema change? | Yes |
| 5 | Which two characters and background? | Your own images; simple placeholders if you have none |
| 6 | Run the voice engine and, later, the installed model (no download)? | Yes |

---

## Change history

| Date | Change |
|---|---|
| 2026-12-22 | Created: Milestone 13.0 audit and proposal (draft for the owner) |
| 2026-12-22 | Owner approved starting 13.A; pointer to the slice 1 plan added |
