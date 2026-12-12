# Proof-of-concept execution plan

The order, approvals and deliverables for running Phase 7 on the current machine. It does not restate scope: experiments TE-01 to TE-14, their questions and pass criteria live in [POC_PLAN.md](../POC_PLAN.md), and the brief's experiments A to Q map onto them there (§3).

- **Status:** PROPOSED. Nothing in this plan is approved; no dependency is installed and no experiment has run.
- **Note (2026-12-12, Stage I):** the owner approved Waves 1 to 5, which ran as recorded in the [registry](EXPERIMENT_REGISTRY.md); Wave 6 is the Stage H review and the Stage I documents. Wave 0 is still open: TE-09 is BLOCKED, and some thresholds are not confirmed by the owner; the status line above is the Stage A original. The LGPL FFmpeg build of Wave 2 was not obtained (no macOS build; PF-10).
- **Responsible role:** Technical program manager · **Approver:** project owner · **Date:** 2026-12-12
- **Readers:** the owner, who approves each wave below before it starts.
- **Related:** [ENVIRONMENT_ASSESSMENT.md](ENVIRONMENT_ASSESSMENT.md) · [../DEPENDENCIES.md](../DEPENDENCIES.md) (versions, licences, sizes) · [../../03-architecture/INITIAL_TECHNICAL_RISKS.md](../../03-architecture/INITIAL_TECHNICAL_RISKS.md)

## 1. Constraints from the assessment

- The only machine is a macOS Apple M3 Pro with 18 GiB shared memory and 60 GiB free disk. It is neither POC_PLAN tier, so Windows-only and NVIDIA-only questions (TE-07 hardware encoders, TE-08 packaging, TE-10 NTFS, TE-12) stay BLOCKED by B-05 and B-06 and are reported as such. Nothing is relabelled to fit.
- The installed FFmpeg is a GPL build, so it is used for development only. The LGPL build under test is a separate download.
- Order follows the brief: core animation and export first, AI second. A failed or blocked AI experiment never blocks the core pipeline.

## 2. Waves

Each wave needs your approval of its list before anything is installed. Waves are ordered by POC_PLAN §5.

| Wave | Experiments (brief) | Installs and downloads to approve | Agents | Deliverables |
|---|---|---|---|---|
| **0** (no install) | TE-09 needs your browser sign-in; open numbers in POC_PLAN §7 | None | product-manager for the numbers | Numbers agreed and dated in POC_PLAN §7 |
| **1** Desktop and logic | TE-08 (A), TE-01 (E, F), TE-02 (B), TE-10 (C, macOS part only) | Node packages in a git-ignored `experiments/` workspace: Electron 45.7.0, electron-vite 6.0.0, React 19.3.1, TypeScript 6.0.3, Zustand 5.1.0, Immer 11.2.14, zod 4.6.7, Vitest 5.1.2, Playwright 1.66.0. All MIT or Apache-2.0. Size not yet measured; reported after install | system-architect (design), security-reviewer (IPC), qa-engineer (evidence) | Tests with real output; startup and idle memory; IPC valid and invalid cases |
| **2** Render and export | TE-03 (D), TE-07 (G), TE-14 and TE-11 (H, P) | PixiJS 8.23.0, bundled Noto fonts (OFL 1.1); an **LGPL FFmpeg build, 79.0 MiB** (BtbN lgpl-shared, version 9.1) for the licence-compatible measurement | qa-engineer, technical-researcher (FFmpeg licence) | Frame-time curve by layer count; real MP4 checked with ffprobe; preview-versus-export frame diff |
| **3a** LLM | TE-04 (I, J) | Ollama 0.40.21 (2.03 GB installer), Qwen3.5 4B (about 3.3 to 4.0 GB). One model first; 2B and 9B only after a result | technical-researcher, security-reviewer | Fixed prompt set, validator, measured latency and memory; fixtures labelled apart from model output |
| **3b** Sidecar, masks | TE-06 (K, M) | Python 3.13 or 3.14 uv environment; u2netp (4.7 MB), then U²-Net (176 MB) if needed. Weight licences checked first | technical-researcher | JSON-RPC contract tests; masks for review |
| **3c** Voice | TE-05 (L) | Python 3.12 uv environment; VoxCPM2 weights, about 4.96 GB. Research first; run only if the Apple GPU or CPU path is documented | technical-researcher | Timings and real-time factor; audio samples for native-listener review. No quality score is written by me |
| **4** Lip sync, audio | TE-13 (O, P) | Rhubarb 1.14.0 (macOS build, size not yet checked) | qa-engineer | Cue accuracy against hand labels |
| **5** Demonstration | The scenario in [MVP_SCOPE.md](../../01-product/MVP_SCOPE.md) §4 | None beyond earlier waves | all as needed | MP4, project file, results per area |
| **6** Review, report | Brief's stages H and I | None | qa-engineer, security-reviewer | `docs/POC_READINESS_REPORT.md` and the other poc documents |

Brief experiments not run as written: **N** (skeletal rigs) is Deferred by the approved scope (DD-01) and is covered by TE-01's cut-out part; **Q** is covered by TE-12 (BLOCKED here) and TE-04's memory readings; only a macOS single-machine reading is possible for now.

## 3. Rules for every experiment

- Hypothesis, thresholds and commands are written into the experiment's README before it runs; thresholds are never changed afterwards.
- Benchmarks record hardware, versions, inputs, warm-up, repetitions and median and worst values (POC_PLAN §7).
- Results go in EXPERIMENT_RESULTS.md with evidence paths. Weights, caches, large media and raw logs stay in ignored folders.
- Only experiments with execution evidence get PASS. No cloud AI is used; a failed local model is reported, not replaced.

## 4. Decisions needed from the owner

| ID | Question | Recommendation |
|---|---|---|
| D-01 | Approve Wave 1's Node packages (B-01) | Yes, nothing else yet |
| D-02 | Branch name: POC_PLAN Q-02 | `poc/technical-poc` from the Phase 6 commit (DEC-006 allows `poc/<topic>`; the brief's `experiment/` prefix does not match) |
| D-03 | Accept macOS M3 Pro as the only machine for now, with Windows and NVIDIA work BLOCKED (B-05, B-06) | Yes, and name the other machines when available |
| D-04 | Commit and push policy | Local commits only, on request; no push |
| D-05 | Native Khmer and Korean listeners for TE-03 and TE-05 (Q-03) | Name them before Wave 2 |
| D-06 | Fixture pack: create small purpose-made art and audio (Q-04, DEV-002) | Create, under a licence that allows committing |

## Change history

| Date | Change |
|---|---|
| 2026-12-12 | Created in Phase 7, Stage A |
| 2026-12-12 | Stage I: dated note on execution added under the status line |
