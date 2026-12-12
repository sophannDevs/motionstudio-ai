# Proof-of-concept readiness report (Phase 7)

The final report of Phase 7, "Technical Research and Proof of Concept". It says whether the project is ready for **Phase 8, Architecture Finalization**. It does not say the product is ready to build or release. Each section links to its detail rather than repeating it.

- **Status:** For owner review. **Classification: READY WITH CONDITIONS** (§1).
- **Responsible role:** Technical program manager · **Approver:** project owner · **Date:** 2026-12-12
- **Readers:** the owner, deciding whether to start Phase 8, and the Phase 8 architects.
- **Related:** [05-development/poc/EXPERIMENT_REGISTRY.md](05-development/poc/EXPERIMENT_REGISTRY.md) · [05-development/poc/TECHNOLOGY_DECISION_MATRIX.md](05-development/poc/TECHNOLOGY_DECISION_MATRIX.md) · [05-development/poc/POC_LIMITATIONS.md](05-development/poc/POC_LIMITATIONS.md) · [HARNESS_READINESS_REPORT.md](HARNESS_READINESS_REPORT.md)

## 1. Executive summary

**Classification: READY WITH CONDITIONS.**
- **Coverage:** 12 of the 14 planned experiments ran on one macOS M3 Pro, and an end-to-end demonstration produced a verified 15-second MP4 from a reopened project. TE-09 and TE-12 are BLOCKED.
- **The core pipeline is feasible on macOS:** time base, state, persistence, rendering, preview and export parity, export transport and audio sync.
- **Partial passes:** every component is PARTIAL_PASS, because nothing ran on the minimum or recommended tier (B-05, B-06).
- **The local AI Director failed its gate** (TE-04: 51.4 % valid plans against 95 %).
- **Voice, lip-sync and background-removal quality was never judged by people.**

Conditions for Phase 8:
1. **The owner accepts an alternative for the AI Director**, or defers it. §38 of the brief requires an explicitly accepted alternative after a failed experiment. Options: [POC_LIMITATIONS.md](05-development/poc/POC_LIMITATIONS.md) §3.
2. **Tier-dependent decisions** wait for B-05 and B-06 machines. These are the job limits (DEC-024), the encoders (DEC-029), packaging (DEC-028) and model choices. Phase 8 can finalize the tier-independent architecture first.
3. **Legal review before any shipping decision** that rests on FFmpeg, codecs, Piper or VoxCPM2 terms (PQ-16, PQ-18, LIC-11). It does not block architecture work.
4. **The project schema is revised** to hold the camera, pivots, parents and swap tracks, and one shape serves the planner and the document (PF-11, PF-12).

## 2. Phase 6 readiness verification

- The Phase 6 harness was rated READY WITH CONDITIONS for Phase 7 ([HARNESS_READINESS_REPORT.md](HARNESS_READINESS_REPORT.md) §1). Phase 7 ran on branch `poc/technical-poc`, from the Phase 6 commit `d910f08`.
- **Checks run on 2026-12-12 at Stage I:**
  - `python3 tools/docs/check_docs.py`: 0 problems;
  - `python3 scripts/harness/check_ids.py` and `check_index.py`: no failures;
  - `python3 design/tools/verify/verify_package.py --no-write`: 13 of 13 pass.
- **Not run:** the harness's pytest suite (`tests/harness/`), because pytest is not installed and installing it needs approval.
- **KI-17, the live controls, is partly answered.** During Phase 7 the project guard hook blocked shell commands that combined a heredoc or redirect with a `design/prototype/` path. That is one live control observed working; the others listed in KI-17 were not checked.

## 3. Hardware and environment assessment

One macOS arm64 M3 Pro, 18 GiB unified memory, no CUDA. It is neither tier. Detail: [ENVIRONMENT_ASSESSMENT.md](05-development/poc/ENVIRONMENT_ASSESSMENT.md) and [HARDWARE_COMPATIBILITY.md](05-development/poc/HARDWARE_COMPATIBILITY.md).

## 4. Research summary

- **Candidate research** is in TECH_STACK (Phase 5) and in each experiment's README.
- **Licence research** was checked against official sources at Stage H ([LICENSES.md](06-quality/LICENSES.md) §8).
- **Claims not verified** are marked NOT VERIFIED where they appear.

## 5. Experiment inventory

TE-01 to TE-14, mapped to the brief's experiments A to Q in [POC_PLAN.md](05-development/POC_PLAN.md) §3. There are no new experiment IDs, and the Stage G demonstration has no TE ID.

## 6. Experiment execution results

Status, what ran, numbers and gaps: [EXPERIMENT_REGISTRY.md](05-development/poc/EXPERIMENT_REGISTRY.md). Hypotheses and recommendations: [EXPERIMENT_RESULTS.md](05-development/poc/EXPERIMENT_RESULTS.md).

## 7. Passed experiments

**None.** No experiment is a full PASS: each ran on one machine that is neither tier.

## 8. Partially passed experiments

| Experiment | Status |
|---|---|
| TE-01 | IN_PROGRESS; parts 1 and 2 PARTIAL_PASS |
| TE-02, TE-08 | PARTIAL_PASS |
| TE-03, TE-06, TE-07, TE-10, TE-11, TE-14 | PARTIAL_PASS (macOS part) |
| TE-05, TE-13 | PARTIAL_PASS (technical part only) |
| Stage G demonstration | 11 of 11 checks; PARTIAL_PASS overall |

## 9. Failed experiments

**TE-04:** local LLM command plans, 37 of 72 valid (51.4 %) against a 95 % gate. Causes and next parts are in the [local-llm README](../experiments/local-llm/README.md).

## 10. Blocked experiments

- **TE-09:** needs the owner's sign-in.
- **TE-12:** needs a minimum-tier machine (B-05).
- **Blocked parts of other experiments:**
  - the LGPL FFmpeg encode (no macOS build);
  - Windows, NTFS and packaging (B-05);
  - recommended-tier measurements (B-06);
  - cut-out part animation (DEV-006).

## 11. Deferred experiments

- **Brief experiment N (skeletal rigging):** DEFERRED by the approved scope (DD-01).
- **Brief experiment J (application AI Director harness):** only TE-04's validator ran; no harness was built.

## 12. Performance benchmark results

[BENCHMARK_RESULTS.md](05-development/poc/BENCHMARK_RESULTS.md), mapped to PERF IDs in [PERFORMANCE.md](06-quality/PERFORMANCE.md) §7. No tier target was tested.

## 13. Desktop foundation results

TE-08: hardened Electron 45.7.0 baseline, 24 of 24 tests; launch to ready 333 ms. Packaging and Windows are untested ([desktop-foundation README](../experiments/desktop-foundation/README.md)).

## 14. Project persistence results

TE-10: atomic saves; 50 of 50 forced kills recovered; a moved folder opened with no missing media. Stage G's reopened project deep-equals the saved one. The schema has gaps (PF-11) ([project-persistence README](../experiments/project-persistence/README.md)).

## 15. Animation engine results

TE-01: integer ticks exact for every tested frame and sample rate; a pure evaluator, 500 layers in 0.86 ms. The owner must rescope the 19 prototype scenarios and decide the activity rule ([animation-engine README](../experiments/animation-engine/README.md)).

## 16. Timeline results

TE-01 parts 2 and 3: history, split, range, clip move, trim, paste and toast-bound undo. The activity rule matches the prototype on 12,607 layer-frames ([editor-logic README](../experiments/editor-logic/README.md)).

## 17. Rendering and export results

[RENDERING_EVALUATION.md](05-development/poc/RENDERING_EVALUATION.md):
- PixiJS scrubs in under 1 ms;
- preview and export frames are byte-identical;
- encoded frames reach 40.75 dB or better;
- export transport runs at 128.5 fps to VideoToolbox with four frames in flight.

The LGPL encoder is untested.

## 18. Local LLM evaluation

FAIL (§9). Model results: [AI_MODEL_EVALUATION.md](05-development/poc/AI_MODEL_EVALUATION.md).

## 19. AI Director Harness evaluation

- **Ran:** the closed command schema and validator (TE-04). They refused every invalid plan, and a prompt injection in a layer name had no effect.
- **Not run:** the director harness itself (tool loop, retries, user review) was not built.

## 20. Background removal evaluation

- **Protocol (TE-06):** a stdio JSON-RPC sidecar passes every check, including verifying results and refusing tampered ones.
- **Quality:** recorded only (IoU 0.19 on a hard background).
- **Weights:** the U²-Net weights have no licence, so they are evaluation only.

## 21. VoxCPM2 evaluation

- **Technically works** on the Apple GPU (33 of 33) and CPU (9 of 9).
- **Speed and memory:** real-time factor about 2.5 on the GPU, with 11.7 GB of GPU allocation.
- **Determinism:** identical takes with a fixed seed.
- **Quality:** not judged ([VOICE_QUALITY_EVALUATION.md](05-development/poc/VOICE_QUALITY_EVALUATION.md)).

## 22. Multilingual voice quality evaluation

**NOT_RUN.** No listeners are named (PQ-09, D-05), and no Khmer or Korean capability is claimed.

## 23. Character rigging evaluation

- **Not evaluated:** cut-out parts are BLOCKED on DEV-006, and skeletal rigs are DEFERRED (DD-01).
- **Stage G** used parent and child layers, which are not rigging.

## 24. Lip synchronization evaluation

TE-13:
- Rhubarb ran on all 44 takes.
- The output format is fixed.
- Times are rounded down to 10 ms (PF-15).
- Accuracy is NOT_RUN (DEV-009).
- The macOS build is x86_64 and unsigned.

## 25. Audio engine evaluation

TE-11 and Stage G:
- one mix graph renders offline and live identically;
- clicks are 0 ms from their flashes;
- the MP4 audio lag is 0 ms;
- voices start within 0.1 ms of their clips.

The acoustic output offset is NOT_RUN.

## 26. Hardware resource requirements

Measured on macOS only ([HARDWARE_COMPATIBILITY.md](05-development/poc/HARDWARE_COMPATIBILITY.md) §3):
- the app idles at about 0.4 GB;
- Qwen 4B uses 3.15 GB;
- VoxCPM2 uses 11.7 GB of GPU allocation;
- Piper uses 0.41 GB.

AI jobs must run one at a time on 16–18 GB machines (DEC-024). Tier requirements are not measured.

## 27. Security findings

The Stage H review found **no blocker**, and no private data in tracked files. Eight carry-forward findings (PF-01 to PF-08) and the voice and consent finding (PF-09) are in [POC_LIMITATIONS.md](05-development/poc/POC_LIMITATIONS.md) §2.

## 28. Licensing findings

[LICENSES.md](06-quality/LICENSES.md) §8:
- the FFmpeg LGPL conditions are confirmed, but no LGPL build was tested;
- Piper is GPL-3.0;
- the U²-Net weights have no licence;
- the VoxCPM2 weights are Apache-2.0 with usage restrictions, and its code licence is NOT VERIFIED;
- Qwen3.5 4B is Apache-2.0;
- Rhubarb is MIT.

**No component is declared commercially safe.**

## 29. End-to-end demonstration results

[INTEGRATION_DEMO_REPORT.md](05-development/poc/INTEGRATION_DEMO_REPORT.md): 11 of 11 checks met, PARTIAL_PASS overall. The plan was a fixture. AI generation, background removal, live playback, rigging and UI were **not** integrated.

## 30. Technology decision matrix

[TECHNOLOGY_DECISION_MATRIX.md](05-development/poc/TECHNOLOGY_DECISION_MATRIX.md). It is a proposal for Phase 8, and no candidate is RECOMMENDED without conditions.

## 31. Recommended architecture changes (for Phase 8 to decide)

- **Project schema:**
  - add camera, pivot, parent and swap tracks to PROJECT_SCHEMA (PF-11);
  - use one project shape for the AI context and the document (PF-12);
  - restrict asset IDs (PF-01).
- **AI model interface:** frames, or another small unit, with conversion in the app, if the AI Director stays (TE-04 finding 2). A closed schema with no destructive steps, unless new tests cover them.
- **Export:**
  - copy frames over the export port (PF-14);
  - run FFmpeg from a bundled path with a protocol allow-list (PF-04, PF-07);
  - never call `extract` on a live PixiJS node.
- **Sidecars:**
  - stdio JSON-RPC (DEC-020);
  - model checksum checks (PF-03);
  - no network access;
  - test-only job kinds removed (PF-08).
- **Persistence:** close the brief window in which `project.json` is absent during a save (TE-10 finding).

## 32. Recommended MVP scope changes (for the owner)

- **AI Director:** defer it, or narrow it to an accepted alternative (condition 1).
- **Voice:** keep it Should-level and gated on listening results. VoxCPM2 cannot be assumed on the minimum tier, and Piper needs legal review.
- **Background removal:** needs a model with licensed weights before it can be in scope.

These are proposals. The MVP is not expanded or cut here.

## 33. Remaining technical risks

[INITIAL_TECHNICAL_RISKS.md](03-architecture/INITIAL_TECHNICAL_RISKS.md) §8 gives the evidence per risk. Risks still open or realized:
- TR-04 (realized for the AI Director);
- TR-05;
- TR-08;
- TR-14;
- TR-18;
- TR-21;
- TR-22;
- TR-23.

## 34. Unverified assumptions

- **Tier performance**, including every NVIDIA and Windows assumption.
- **Licences not checked at source:** Electron, PixiJS, FastAPI, uvicorn, onnxruntime, Ollama, espeak-ng, the voxcpm code and its 149 dependencies.
- **Patents:** the AAC and H.264 patent position.
- **Quality:** voice, lip-sync and mask quality.
- **Thresholds:** that the thresholds came before the runs is supported only by the files' own statements (POC_LIMITATIONS §1).

## 35. Blockers

- **B-05 and B-06:** tier machines.
- **Owner sign-in:** TE-09.
- **DEV-006:** part animation.
- **DEV-009:** hand-labelled cues.
- **PQ-09 and D-05:** raters and listeners.
- **No macOS LGPL FFmpeg build.**
- **Owner decisions:** the TE-04 alternative; the TE-02 and TE-11 thresholds; the rescoping of TE-01's 19 scenarios and the activity rule.

## 36. Files created or modified

Generated with `git diff --stat d910f08..HEAD` and `git status --short` on 2026-12-12; see the list after this section.

**Committed in Phase 7** (`git diff --name-status d910f08..HEAD`, 15 commits from `05e531d` to `43162c7`). 162 files in all; counts are files per experiment folder (A added, M modified):

| Folder | Files |
|---|---|
| `experiments/animation-engine/` | A 5 |
| `experiments/demo/` | A 13 |
| `experiments/desktop-foundation/` | A 9 |
| `experiments/editor-logic/` | A 9 |
| `experiments/export-transport/` | A 13 |
| `experiments/ffmpeg-encoding/` | A 9 |
| `experiments/lipsync/` | A 5 |
| `experiments/local-llm/` | A 7 |
| `experiments/package.json` | A 1 |
| `experiments/pnpm-lock.yaml` | A 1 |
| `experiments/pnpm-workspace.yaml` | A 1 |
| `experiments/project-persistence/` | A 12 |
| `experiments/render-parity/` | A 5 |
| `experiments/scene-rendering/` | A 26 |
| `experiments/shared-state/` | A 9 |
| `experiments/sidecar/` | A 15 |
| `experiments/tsconfig.json` | A 1 |
| `experiments/vitest.config.ts` | A 1 |
| `experiments/voice/` | A 14 |

Documents changed in those commits: `docs/05-development/DEPENDENCIES.md` (M); `docs/05-development/poc/ENVIRONMENT_ASSESSMENT.md` (A); `docs/05-development/poc/EXPERIMENT_REGISTRY.md` (A); `docs/05-development/poc/POC_EXECUTION_PLAN.md` (A); `docs/06-quality/AI_DEVELOPMENT_SECURITY.md` (M); `docs/INDEX.md` (M).

**Stage I (committed afterwards in `b3939cb`):** new — `docs/05-development/poc/AI_MODEL_EVALUATION.md`, `docs/05-development/poc/BENCHMARK_RESULTS.md`, `docs/05-development/poc/EXPERIMENT_RESULTS.md`, `docs/05-development/poc/HARDWARE_COMPATIBILITY.md`, `docs/05-development/poc/INTEGRATION_DEMO_REPORT.md`, `docs/05-development/poc/POC_LIMITATIONS.md`, `docs/05-development/poc/RENDERING_EVALUATION.md`, `docs/05-development/poc/TECHNOLOGY_DECISION_MATRIX.md`, `docs/05-development/poc/VOICE_QUALITY_EVALUATION.md`, `docs/POC_READINESS_REPORT.md`; modified — `docs/03-architecture/INITIAL_TECHNICAL_RISKS.md`, `docs/03-architecture/TECH_STACK.md`, `docs/05-development/POC_PLAN.md`, `docs/05-development/poc/EXPERIMENT_REGISTRY.md`, `docs/05-development/poc/POC_EXECUTION_PLAN.md`, `docs/06-quality/LICENSES.md`, `docs/06-quality/PERFORMANCE.md`, `docs/06-quality/TRACEABILITY_MATRIX.md`, `docs/08-decisions/DECISION_LOG.md`, `docs/08-decisions/KNOWN_ISSUES.md`, `docs/INDEX.md`.

## 37. Evidence locations

- **Results files:** `experiments/<experiment>/results/*.json`, with a README and THRESHOLDS file in each folder.
- **Review findings:** POC_LIMITATIONS and LICENSES §8.
- **Local only, ignored by Git:**
  - model weights;
  - Python environments;
  - generated voice takes (`experiments/voice/audio/`);
  - lip-sync cues (`experiments/lipsync/out/`);
  - the Stage G MP4 and project folder (`experiments/demo/out/`).

  Each README's Run section regenerates them. Committing a media sample needs the owner's approval.

## 38. Recommended next steps

1. **The owner reviews this report** and decides conditions 1 to 4 (§1).
2. **The owner names the tier machines** (B-05, B-06), and TE-12 and the tier runs follow.
3. **The owner names the voice raters and listeners**, and the listening test runs on the kept takes.
4. **Start Phase 8 (Architecture Finalization)** with the tier-independent decisions:
   - schema (PF-11, PF-12);
   - state;
   - persistence;
   - rendering and export transport;
   - sidecar boundary;
   - security fixes PF-01 to PF-08.
5. **Production development does not start** until Phase 8's architecture is approved.

## 39. Completion criteria (brief §39)

| Criterion | Met? | Evidence |
|---|---|---|
| The development environment has been assessed | Yes | [ENVIRONMENT_ASSESSMENT.md](05-development/poc/ENVIRONMENT_ASSESSMENT.md) |
| Technology candidates have been researched | Yes | TECH_STACK (Phase 5); experiment READMEs; [LICENSES.md](06-quality/LICENSES.md) §8 |
| Critical feasibility experiments have actual evidence | Yes, for 12 of 14; TE-09 and TE-12 BLOCKED | [EXPERIMENT_REGISTRY.md](05-development/poc/EXPERIMENT_REGISTRY.md) |
| The core animation and export pipeline has been evaluated | Yes (macOS) | §15–§17; [RENDERING_EVALUATION.md](05-development/poc/RENDERING_EVALUATION.md) |
| Local AI feasibility evaluated or explicitly deferred | Evaluated: FAIL | §9, §18 |
| Voice generation feasibility evaluated or deferred | Technical part evaluated; quality NOT_RUN | §21, §22 |
| Performance and resource requirements measured where possible | Yes, on macOS only | [BENCHMARK_RESULTS.md](05-development/poc/BENCHMARK_RESULTS.md); [HARDWARE_COMPATIBILITY.md](05-development/poc/HARDWARE_COMPATIBILITY.md) |
| Security and licensing reviewed | Yes (Stage H) | §27, §28 |
| Failed experiments have documented alternatives or blockers | Documented; **no alternative accepted yet** (condition 1) | [POC_LIMITATIONS.md](05-development/poc/POC_LIMITATIONS.md) §3 |
| The integrated demonstration attempted and recorded | Yes | §29 |
| Recommendations supported by evidence | Yes; every row cites an experiment | [TECHNOLOGY_DECISION_MATRIX.md](05-development/poc/TECHNOLOGY_DECISION_MATRIX.md) |
| Remaining architecture decisions identified | Yes | §31; PF-01 to PF-16; DECISION_LOG Phase 7 notes |
| The PoC readiness report prepared | Yes | This document |

## 40. CLAUDE.md update (approved and applied 2026-12-12)

`CLAUDE.md` still says the next step is the technical proof of concept. This report does not edit it; as in Phase 5 (KI-14), the change is proposed here. The proposed replacement for its "Current stage" bullets:
- Done: Phases 2 to 6, and Phase 7 (technical proof of concept), on branch `poc/technical-poc`; see `docs/POC_READINESS_REPORT.md` (READY WITH CONDITIONS).
- Next: Phase 8, architecture finalization, after the owner settles the report's conditions. Experiment code under `experiments/` is not production code.

## Change history

| Date | Change |
|---|---|
| 2026-12-12 | Created at Phase 7, Stage I |
| 2026-12-12 | §39 completion table and §40 proposed CLAUDE.md update added; throughput and hardware statements corrected after review |
| 2026-12-12 | §40: the owner approved the CLAUDE.md update; applied |
| 2026-12-12 | Phase 8: §36 corrected; Stage I is committed (`b3939cb`) |
