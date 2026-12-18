# Proof-of-concept plan

How the technical proof of concept (Phase 7) runs: experiments TE-01 to TE-14, what each must settle, the approvals and machines they need, the order, the end-to-end demonstration, and the gates for Should features.

- **Status:** PROPOSED. Written in Phase 5, Stage G. No experiment has run; every experiment's status is PLANNED.
- **Responsible role:** System Architect · **Approver:** project owner · **Date:** 2026-12-11
- **Readers:** the owner, who approves each experiment before it runs, and whoever runs Phase 7.
- **Related:** [INITIAL_TECHNICAL_RISKS.md](../03-architecture/INITIAL_TECHNICAL_RISKS.md) (risks, experiment rows, blockers) · [MVP_SCOPE.md](../01-product/MVP_SCOPE.md) §4 and §5 (the scenario and the gates) · [ARCHITECTURE.md](../03-architecture/ARCHITECTURE.md) §14 (assumptions AA-01 to AA-13) · [DEPENDENCIES.md](DEPENDENCIES.md) · [TASKS.md](TASKS.md) · [ROADMAP.md](ROADMAP.md)

## 1. Rules

- **Nothing runs without approval.** Each experiment needs the owner's approval of its dependencies (B-01) and, where named, of model and runtime downloads (B-02). The lists to approve are in [DEPENDENCIES.md](DEPENDENCIES.md).
- **Thresholds come first.** Every pass criterion is agreed and written down before the experiment runs, and is never relaxed afterwards to turn a failure into a pass. Where a criterion still says "agreed" or "set by the owner", the number is filled in under §7 before the run.
- **Only existing numbers are used here.** This plan invents no performance target. The numbers it quotes come from the requirements and the scope: under 50 ms per scrubbed frame (REQ-07 AC3), sound and picture within ±1 frame (AUDIO-01, EXPORT-01), at least 95 % valid plans and at least 80 % acceptable masks (MVP_SCOPE §5), and estimates within ±20 % (REQ-11 AC4). Per-tier targets are the PERF-xx rows in [PERFORMANCE.md](../06-quality/PERFORMANCE.md), set from the results (PQ-15).
- **Experiment code is not production code.** It lives on proof-of-concept branches (§8) and is rewritten, not merged, when production starts.
- **Failures are results.** A failed gate removes a Should feature or picks a fallback; it is recorded, not hidden ([MVP_SCOPE.md](../01-product/MVP_SCOPE.md) §2.1).

### 1.1 Statuses

Experiments use the statuses from the Phase 7 brief: **PLANNED, READY** (approvals, machine and thresholds in place), **IN_PROGRESS, PASS, PARTIAL_PASS, FAIL, BLOCKED, NOT_RUN** and **DEFERRED**. PARTIAL_PASS is not a pass, and an experiment that did not run validates nothing.

These are separate from the evidence statuses used across the documents (VERIFIED, NOT VERIFIED, TESTED). A claim becomes TESTED only when an experiment that covers it reaches PASS or PARTIAL_PASS, and the result says which part.

## 2. Before any experiment runs

| Prerequisite | Needed by | Task |
|---|---|---|
| The owner approves each experiment's dependency list (B-01) | Every experiment except TE-09 | DEV-001 |
| The owner approves model and runtime downloads (B-02) | TE-04, TE-05, TE-06, TE-07, TE-11, TE-12, TE-13 | DEV-004 |
| A Windows minimum-tier machine is confirmed (B-05) | TE-07, TE-10, TE-12, parts of TE-03, TE-04, TE-06, TE-08 | DEV-003 |
| A recommended-tier machine is confirmed (B-06) | Every recommended-tier measurement; the end-to-end scenario | DEV-003 |
| The fixture pack exists (MR-10, TR-22) | TE-03, TE-05, TE-11, TE-13, TE-14, the scenario | DEV-002 |
| The evaluation sets exist: the TE-04 prompt set, the TE-06 image set, the TE-13 hand-labelled cues | TE-04, TE-06, TE-13 | DEV-007, DEV-009 |
| Thresholds and ratings are agreed (§7) | Each experiment with an open number | DEV-005 |
| Owner inputs: the part-animation schema for CHAR-02 and the transform-only preset list (PQ-08) | TE-01 (cut-out part), the scenario | DEV-006 |

This Phase 5 session ran on macOS, and the machine used for earlier work is not recorded. Nothing in this plan that names Windows, NTFS, Quick Sync, Media Foundation or the minimum laptop can be checked until B-05 is resolved.

## 3. Overview

"Prompt 7" is the Phase 7 brief kept at the repository root. Its experiments A to Q map onto the existing IDs; no new experiment IDs are created for them.

Statuses as of 2026-12-12 (Phase 7 Stage I); evidence and detail in [poc/EXPERIMENT_REGISTRY.md](poc/EXPERIMENT_REGISTRY.md). PARTIAL_PASS is not a pass.

| ID | Experiment | Phase 7 group | Brief's experiments | Machine | Approvals | Status |
|---|---|---|---|---|---|---|
| TE-01 | Logic port and time base | 7B, 7D | E, F, N (cut-out part) | Any | B-01 | IN_PROGRESS; parts 1 and 2 PARTIAL_PASS (registry) |
| TE-02 | State store and undo | 7A | B, F | Any; latency also on the minimum tier | B-01 | PARTIAL_PASS |
| TE-03 | Stage renderer | 7B | D | Both tiers | B-01, B-05, B-06 | PARTIAL_PASS (macOS) |
| TE-04 | Local LLM plans | 7C | I, J, Q (in part) | Both tiers; CPU on the minimum tier | B-01, B-02, B-05, B-06 | FAIL |
| TE-05 | Text to speech | 7C | L | Both tiers | B-01, B-02, raters | PARTIAL_PASS (technical part) |
| TE-06 | Sidecars and background removal | 7C | K, M | Both tiers | B-01, B-02 | PARTIAL_PASS (macOS) |
| TE-07 | FFmpeg encoding | 7B | G | Both tiers, Windows | B-01, B-02, B-05 | PARTIAL_PASS (macOS development part) |
| TE-08 | Electron baseline and security | 7A | A | Windows for packaging | B-01, B-05 | PARTIAL_PASS |
| TE-09 | Hands-on canvas walkthrough | — (assessment) | — | Owner's browser | Owner sign-in | BLOCKED (owner sign-in) |
| TE-10 | Persistence and media import | 7A | C | Windows (NTFS) | B-01, B-05 | PARTIAL_PASS (macOS) |
| TE-11 | Export transport, audio sync, colour | 7B, 7D | H (transport), P | Both tiers | B-01, B-02 | PARTIAL_PASS (macOS) |
| TE-12 | Minimum-hardware baseline | 7A, 7C | Q, hardware detection | Minimum tier | B-01, B-02, B-05 | BLOCKED (B-05) |
| TE-13 | Lip sync | 7D | O | Any | B-01, B-02 | PARTIAL_PASS (technical part); accuracy NOT_RUN |
| TE-14 | Preview and export parity | 7B | H (parity) | Both tiers | B-01 | PARTIAL_PASS (macOS) |

**Where the brief and the approved scope differ:**
- **Experiment N** asks for skeletal rigs with bones and joints. The MVP has cut-out characters only; skeletal rigs, IK and auto-rig are Deferred (DD-01, CHAR-08). N is therefore covered by TE-01's cut-out part, and the brief's bone tests are not run.
- **Experiment Q** (AI resource management) is covered by the job limits per resource class (DD-05): TE-12 measures them on the minimum tier, and TE-04 records model load, memory and unload.
- **The brief's documents** under `docs/05-development/poc/` (registry, results, benchmarks and others) are created when Phase 7 starts, not now. This plan stays the single source for scope and gates.

## 4. Experiments

Each experiment lists the questions the Phase 5 documents send to it. A question left out here would be a promise that nobody tests, so this list is the checklist for the run. "Pass" gives the criteria known today; numbers still open are listed in §7.

### 4.1 TE-01 Logic port and time base

- **Goal:** the editor's logic works as typed modules, and the time base is chosen.
- **Questions:**
  - The ported keyframe evaluation, easing, history and split logic passes the 19 prototype scenarios as unit tests ([TECHNOLOGY_COMPATIBILITY.md](../03-architecture/TECHNOLOGY_COMPATIBILITY.md)).
  - Integer ticks against frames as the time base (AA-01, PROJECT_SCHEMA C-01, DEC-013).
  - The rule that clips decide when a layer is drawn, compared with the prototype's behaviour ([ANIMATION_ENGINE.md](../04-engines/ANIMATION_ENGINE.md)).
  - Cut-out part evaluation: pivots, parenting and part swaps ([CHARACTER_ENGINE.md](../04-engines/CHARACTER_ENGINE.md) §3), once the owner settles the part-animation schema (DEV-006).
- **Pass:** all 19 scenarios pass; the time base keeps every supported frame rate and sample rate exact; effort recorded.
- **Feeds:** DEC-004, DEC-007, DEC-013; REQ-07.

### 4.2 TE-02 State store and undo

- **Goal:** the store, schemas and patch-based undo hold up at scale.
- **Questions:**
  - Edit and undo latency at 10× the demo project while seven job kinds report progress (AA-02).
  - Keyed maps against the §4 arrays, both measured (PROJECT_SCHEMA C-02, DEC-014).
  - The fixture generated from the demo data validates against the schemas (DEC-005).
  - Whole-document saves stay fast at 10× scale; patches are the fallback ([IPC_SPEC.md](../03-architecture/IPC_SPEC.md) §14 Q-03).
  - Parsing and validating in a worker keep the main process responsive (AA-03, with TE-10).
  - The Web Crypto random UUID is available in Electron 45 ([PROJECT_SCHEMA.md](../03-architecture/PROJECT_SCHEMA.md)).
  - Undo cases from the engines: delete then undo restores an asset and every use; applying an AI plan is one undo step; approving a voice take creates its clip ([ASSET_ENGINE.md](../04-engines/ASSET_ENGINE.md) §9, [AI_ENGINE.md](../04-engines/AI_ENGINE.md) §11, [AUDIO_ENGINE.md](../04-engines/AUDIO_ENGINE.md) §9).
  - Memory used by decoded audio on the minimum tier; streaming long files is the fallback ([AUDIO_ENGINE.md](../04-engines/AUDIO_ENGINE.md)).
- **Pass:** latency within the agreed target (§7); task views identical across screens (REQ-01 AC3).
- **Feeds:** DEC-002, DEC-005, DEC-014.

### 4.3 TE-03 Stage renderer

- **Goal:** choose the renderer by measurement.
- **Questions:**
  - PixiJS on WebGL against a Canvas 2D baseline, drawing the demo scene (13 layers, 59 clips) (DEC-008, AA-04).
  - Scrub time per frame on both tiers.
  - Khmer and Korean text shaping, checked with reference images and a native reader ([ANIMATION_ENGINE.md](../04-engines/ANIMATION_ENGINE.md) §7, [DESIGN_SYSTEM.md](../02-design/DESIGN_SYSTEM.md)).
  - Recovery after a lost WebGL context ([ARCHITECTURE.md](../03-architecture/ARCHITECTURE.md) §9).
- **Pass:** under 50 ms per scrubbed frame on the demo (REQ-07 AC3); 1080p at 30 fps at ½ preview resolution without dropped frames on the recommended tier (REQ-07 AC1); no missing glyphs or broken clusters. Minimum-tier values are recorded and become targets (PQ-15).
- **Feeds:** DEC-008; PERFORMANCE.md.

### 4.4 TE-04 Local LLM plans

- **Goal:** find out whether a local model writes usable command plans on both tiers.
- **Model:** the candidates in [TECH_STACK.md](../03-architecture/TECH_STACK.md) §6.2 (Qwen3.5 4B as default, compared with the alternatives listed there). The register's original row names Qwen2.5 7B; see its §7.3.
- **Questions:**
  - For the fixed prompt set, plans validate against the command schema, or fail with reasons (AA-10; [AI_ENGINE.md](../04-engines/AI_ENGINE.md) §11).
  - The JSON schema generated from zod is accepted by Ollama as it is ([API_SPEC.md](../03-architecture/API_SPEC.md) §2 and §7).
  - Plan time on the recommended GPU and on the minimum tier's CPU (MR-05); the timeout per tier.
  - The real size of the context sent to the model, and how it is cut ([AI_ENGINE.md](../04-engines/AI_ENGINE.md) §4).
  - Installing a verified model file into Ollama without Ollama downloading it, and the minimum Ollama version ([MODEL_MANAGEMENT.md](../04-engines/MODEL_MANAGEMENT.md) §10 Q-03, PQ-10, PQ-17).
  - Model load time, memory and unload (the brief's experiment Q).
  - Hardware detection on Windows, with TE-12 (AA-12).
- **Pass:** the AI-01 and AI-02 gate in [MVP_SCOPE.md](../01-product/MVP_SCOPE.md) §5.
- **Feeds:** DEC-009; the gate for AI-01 and AI-02.

### 4.5 TE-05 Text to speech

- **Goal:** decide which voices can ship, per language and tier.
- **Questions:**
  - VoxCPM2 on the recommended tier and Piper with a cleared English voice on the minimum tier, on the fixture lines ([TECH_STACK.md](../03-architecture/TECH_STACK.md) §6.4).
  - English quality against the rating agreed beforehand (PQ-09).
  - Khmer and Korean intelligibility and naturalness, rated by native listeners (PQ-13, VOICE-06).
  - Whether the same parameters give the same take, per engine ([AUDIO_ENGINE.md](../04-engines/AUDIO_ENGINE.md) §7).
  - Licences of the code and of each voice's weights; Piper's GPL licence is evaluated only (PQ-18).
- **Pass:** the VOICE-01 to VOICE-06 gates in [MVP_SCOPE.md](../01-product/MVP_SCOPE.md) §5. A language that fails is shown as unavailable.
- **Feeds:** DEC-009; the voice gates; PQ-13, PQ-18.

### 4.6 TE-06 Sidecars and background removal

- **Goal:** prove the sidecar contract and package one real sidecar.
- **Questions:**
  - JSON-RPC over stdio against FastAPI on loopback, including corrupted stdout and a second process (AA-08; [API_SPEC.md](../03-architecture/API_SPEC.md) §8 Q-01, DEC-020).
  - Line framing against `Content-Length` headers (API_SPEC Q-02).
  - The timings in API_SPEC §3: time to ready, health pings, hang detection, cancel grace, restart backoff, idle shutdown, one job per sidecar.
  - Ending the whole process tree on Windows, with no orphans.
  - Keeping protocol output separate from library output on stdout.
  - Output verification: wrong hash, extra file, path escape and wrong type are refused (with TE-08).
  - Python version (3.13 or 3.14) and packaging: installer size, cold start, cancellation ([TECH_STACK.md](../03-architecture/TECH_STACK.md) §6.1).
  - Background removal on the 20-image character set; the low-quality threshold ([CHARACTER_ENGINE.md](../04-engines/CHARACTER_ENGINE.md) §6).
  - Model downloads: resume, a changed byte rejected, too little disk refused, removal frees the installed size ([MODEL_MANAGEMENT.md](../04-engines/MODEL_MANAGEMENT.md) §9).
  - How runtimes are installed: on first use or in the installer (MODEL_MANAGEMENT Q-04, PQ-17).
  - Voice batches stop cleanly, with TE-05 ([AUDIO_ENGINE.md](../04-engines/AUDIO_ENGINE.md) §9).
- **Pass:** the CHAR-05 gate in [MVP_SCOPE.md](../01-product/MVP_SCOPE.md) §5, and every contract test in API_SPEC §7.
- **Feeds:** DEC-009, DEC-020; the CHAR-05 gate.

### 4.7 TE-07 FFmpeg encoding

- **Goal:** every Must preset encodes with a licence-compatible encoder on both tiers.
- **Questions:**
  - The export presets with an LGPL build (BtbN lgpl-shared, or a self-built LGPL 2.1), compared with a GPL build for reference only ([TECH_STACK.md](../03-architecture/TECH_STACK.md) §7, DEC-029).
  - NVENC, Quick Sync and Media Foundation (`h264_mf`); `auto` picks hardware and falls back; `software` completes on the minimum tier (AA-11; [EXPORT_ENGINE.md](../04-engines/EXPORT_ENGINE.md) §8).
  - Quality levels mapped to per-encoder settings; the exact arguments per preset ([API_SPEC.md](../03-architecture/API_SPEC.md) §4).
  - Cancel leaves no partial file; a forced encoder failure shows its error and Retry.
  - Subtitle burn-in through the app's renderer against FFmpeg, for Khmer (Could; recorded only).
- **Pass:** each Must preset produces its documented size, frame rate and codecs (EXPORT-02 criterion 1); wall-clock export time recorded per tier, from which the scenario's threshold is set.
- **Feeds:** DEC-029; PQ-16 (legal review stays open).

### 4.8 TE-08 Electron baseline and security

- **Goal:** a secure scaffold that tests can drive, packaged for Windows.
- **Questions:**
  - Context isolation, sandbox and a content security policy; the electron-vite build, hot reload, and packaging with electron-builder ([TECH_STACK.md](../03-architecture/TECH_STACK.md) §3).
  - Playwright launching the built app on Windows; one screen compared with its design screenshot.
  - The typed IPC surface: sender checks, strict schemas, grants and the media scheme (AA-09; [IPC_SPEC.md](../03-architecture/IPC_SPEC.md) §13), and the limits in IPC_SPEC §10.
  - Junctions and symbolic links inside a granted folder that point outside it ([IPC_SPEC.md](../03-architecture/IPC_SPEC.md) §6).
  - Hostile input: renamed, truncated, huge and corrupt media ([ASSET_ENGINE.md](../04-engines/ASSET_ENGINE.md) §9); hostile AI plans ([AI_ENGINE.md](../04-engines/AI_ENGINE.md) §11).
  - No outbound request during the scenario (MODEL-04).
  - The pre-flight blockers stop both export paths ([EXPORT_ENGINE.md](../04-engines/EXPORT_ENGINE.md) §8).
  - Usability checks proposed by the specs: snap distance ([TIMELINE_ENGINE.md](../04-engines/TIMELINE_ENGINE.md) §8) and letter shortcuts matching the physical key on Khmer and Korean layouts ([INTERACTION_SPEC.md](../02-design/INTERACTION_SPEC.md) §9).
- **Pass:** secure defaults verified; every IPC_SPEC §13 test written and passing; the screenshot comparison runs on Windows.
- **Feeds:** DEC-001, DEC-004, DEC-019 and DEC-028.

### 4.9 TE-09 Hands-on canvas walkthrough

- **Goal:** confirm that the local renders match the published canvas.
- **Scope:** as in [INITIAL_TECHNICAL_RISKS.md](../03-architecture/INITIAL_TECHNICAL_RISKS.md) §3; needs the owner's sign-in, no install.
- **Pass:** differences listed, or parity confirmed.

### 4.10 TE-10 Persistence and media import

- **Goal:** saving never loses work, and imported media is read correctly.
- **Questions:**
  - Atomic replace by rename on NTFS, with antivirus scanning and with the file open in another program (AA-07; [DATABASE_SCHEMA.md](../03-architecture/DATABASE_SCHEMA.md) §4).
  - Autosave, recovery after a forced kill, and the work lost after a renderer crash (TR-23).
  - The project file size cap ([PROJECT_SCHEMA.md](../03-architecture/PROJECT_SCHEMA.md) §9).
  - JSON files against SQLite for the app-level stores, and store load time at startup (DATABASE_SCHEMA §8).
  - The import format matrix, read by both ffprobe and Chromium, including AAC in M4A; size and dimension caps ([ASSET_ENGINE.md](../04-engines/ASSET_ENGINE.md) §2, §3).
  - Hashing cost at open, and the size-plus-date fallback.
  - A project folder moved to another drive or machine opens without missing media (REQ-10 AC3), and relinking works.
- **Pass:** recovery after a forced kill restores the state of the last autosave; no corrupt file after injected faults; the format matrix and caps recorded.
- **Feeds:** DEC-002, DEC-017 and DEC-018; T-06.

### 4.11 TE-11 Export transport, audio sync and colour

- **Goal:** the export path is fast enough and keeps sound, picture and colour right.
- **Questions:**
  - Frames over a `MessagePort` from the hidden export window to FFmpeg: throughput, copies, and the number of frames in flight (AA-05, TR-20; [IPC_SPEC.md](../03-architecture/IPC_SPEC.md) §14 Q-04).
  - WebCodecs as the alternative path.
  - The audio output clock as master during playback ([AUDIO_ENGINE.md](../04-engines/AUDIO_ENGINE.md) §4).
  - The offline mix in the export window equals the live mix within a tolerance (AA-06; AUDIO_ENGINE §5); the mix rules with synthetic inputs.
  - Colour range and matrix are kept through encoding ([ANIMATION_ENGINE.md](../04-engines/ANIMATION_ENGINE.md)).
- **Pass:** sound and picture within ±1 frame in playback and in the MP4 (AUDIO-01, EXPORT-01 criterion 1); offline equals live within the agreed tolerance; throughput recorded on both tiers.
- **Feeds:** DEC-021 and DEC-022; PERFORMANCE.md.

### 4.12 TE-12 Minimum-hardware baseline

- **Goal:** measure what the minimum laptop can do, so its targets are set from data (PQ-15, MR-06).
- **Questions:**
  - Scrub, playback and export on the minimum tier, alone and with another job running (TR-21).
  - Hardware detection against the operating system's own tools; compatibility badges (AA-12; [MODEL_MANAGEMENT.md](../04-engines/MODEL_MANAGEMENT.md) §9).
  - Job limits per resource class (DD-05) and sidecar idle shutdown.
  - Software encoding on the minimum tier, with TE-07.
  - Memory for the offline mix of a long range; chunked rendering is the fallback.
- **Pass:** detection matches the operating system's tools on both tiers (MODEL-01 to MODEL-03 gate); the other values are recorded and proposed as targets.
- **Feeds:** PERFORMANCE.md; DEC-024.

### 4.13 TE-13 Lip sync

- **Goal:** decide whether automatic lip sync ships.
- **Questions:**
  - Rhubarb's JSON output on the fixture dialogue, and the exact fields ([API_SPEC.md](../03-architecture/API_SPEC.md) §4).
  - The 9-to-7 mouth mapping, especially the judgement calls C and H ([CHARACTER_ENGINE.md](../04-engines/CHARACTER_ENGINE.md) §5).
  - Accuracy against hand-labelled cues.
- **Pass:** the LIP-01 and LIP-02 gate in [MVP_SCOPE.md](../01-product/MVP_SCOPE.md) §5.
- **Feeds:** DEC-009; the lip-sync gate.

### 4.14 TE-14 Preview and export parity

- **Goal:** the export shows exactly what the preview shows.
- **Questions:** the same ticks rendered by the editor's renderer and by the export window at quality 1, compared pixel by pixel (AA-13; [ANIMATION_ENGINE.md](../04-engines/ANIMATION_ENGINE.md) §11).
- **Pass:** frames equal apart from codec tolerance (REQ-07 AC2; [EXPORT_ENGINE.md](../04-engines/EXPORT_ENGINE.md) §8).
- **Feeds:** DEC-021.

## 5. Order

The order follows the brief's stages and the dependencies between experiments. Experiments in the same step can run in parallel.

| Step | Brief's stage | Experiments | Why here |
|---|---|---|---|
| 0 | A, B | Prerequisites in §2; TE-09 | Approvals, machines, fixtures and thresholds first; TE-09 needs no install |
| 1 | C | TE-08, TE-01, TE-02, TE-10 | The scaffold, logic and store that the others build on |
| 2 | D | TE-03, TE-07, then TE-14 and TE-11 | TE-14 and TE-11 need the renderer and an FFmpeg build |
| 3 | E | TE-04; TE-06, then TE-05 | TE-04 talks to Ollama through its own API, so it can start once its downloads are approved. TE-05 runs as a sidecar, so it follows TE-06 |
| 4 | F | TE-13, TE-12 | TE-13 needs fixture audio; TE-12 measures everything else on the minimum tier |
| 5 | G | The end-to-end demonstration (§6) | Uses only what passed, or documented fallbacks |
| 6 | H, I | Independent review; results and decisions | Results go to the decision log and to Phase 8 |

## 6. End-to-end demonstration and gates

- **The demonstration** is the end-to-end acceptance scenario in [MVP_SCOPE.md](../01-product/MVP_SCOPE.md) §4: about 15 s, 1920×1080, 30 fps, two cut-out characters, an MP4, on both tiers. It is not restated here. Where a gated feature failed, the scenario's own fallback applies (imported WAV files, hand-keyed mouths), and the report says so; fixture data is never described as AI output.
- **The brief's example** (two named characters, a camera zoom) fits inside that scenario; the fixture pack (DEV-002) supplies the art and audio.
- **Results are reported separately** for the core pipeline, AI plans, voice, background removal, cut-out characters and lip sync. A playable MP4 alone does not make the proof of concept a success.
- **Gates for Should features:** the pass criteria are in [MVP_SCOPE.md](../01-product/MVP_SCOPE.md) §5 and are not copied here. This plan adds only the procedure: agree the open numbers (§7), run the experiment, record the result, and let the owner confirm the gate.

## 7. Numbers to agree before the runs

These numbers are open. Each is filled in, with the owner's approval and a date, before its experiment moves to READY.

| Number | Experiment | Source |
|---|---|---|
| Edit and undo latency at 10× scale | TE-02 | Register §3 TE-02 ("target latency") |
| Median plan time per tier | TE-04 | MVP_SCOPE §5 |
| English listening rating; time per line per tier | TE-05 | PQ-09 |
| Khmer and Korean intelligibility and naturalness thresholds | TE-05 | MVP_SCOPE §5 |
| Who rates the masks, and the time per image on the minimum tier | TE-06 | MVP_SCOPE §5 |
| The share of lip-sync cues that must fall within ±1 frame | TE-13 | MVP_SCOPE §5 |
| Tolerance for offline against live audio | TE-11 | AUDIO_ENGINE §9 |
| Codec tolerance for frame parity | TE-14 | EXPORT_ENGINE §8 (2026-12-16: PSNR ≥ 40 dB against the 4:2:0 reference, PROPOSED, DEV-161) |
| Repetitions, warm-up and the measurement method for every benchmark | All | The Phase 7 brief's benchmark rules |

**Every benchmark records:** hardware, operating system, runtime, dependency and model versions, input data, configuration, warm-up, repetitions, method, and the median and worst results.

## 8. Branches, code and evidence

- **Branches:** `poc/<topic>`, one per experiment or closely related group, following DEC-006. The brief suggests `experiment/technical-poc`, which DEC-006 does not allow; using it would need a dated note on DEC-006 and the owner's approval. Recommendation: keep `poc/`.
- **Code location:** an `experiments/` folder on the proof-of-concept branches, one subfolder per experiment, with a README, the code, its tests, and run and benchmark instructions (as the brief suggests). It is never merged into the production folders.
- **Results:** written back to the documentation branch: this plan's statuses, the risk register, TECH_STACK, PERFORMANCE and the decision log.
- **Evidence:** test reports, benchmark summaries, sample frames, voice samples, plan examples and `ffprobe` output. Model weights, caches, large media and raw logs stay in ignored local folders unless the owner approves committing them. The repository is public, so evidence must hold no personal data or local paths.

## 9. Open questions

| ID | Question | Recommendation | Owner |
|---|---|---|---|
| Q-01 | Which machines run the experiments (B-05, B-06)? | Name both machines and record their specifications before step 1 | Owner |
| Q-02 | `poc/` branches or the brief's `experiment/technical-poc`? | `poc/<topic>`, as DEC-006 says | Owner |
| Q-03 | Who are the native Khmer and Korean listeners for TE-05 and the text check? | Name them before TE-03 and TE-05 | Owner |
| Q-04 | Create or license the fixture pack (MR-10)? | Create a small, purpose-made pack under a licence that allows committing it | Owner |

---

## Change history

| Date | Change |
|---|---|
| 2026-12-11 | Placeholder created in Phase 5 (owner-approved) |
| 2026-12-11 | Written in Phase 5, Stage G: rules, prerequisites, the scope of TE-01 to TE-14 gathered from the Phase 5 documents, the mapping of the Phase 7 brief's experiments A to Q, order, demonstration, numbers to agree, branches and evidence |
| 2026-12-11 | Stage H: the performance-target reference points to the PERF-xx rows |
| 2026-12-11 | Stage J: "planned" markers removed from the decision references, because DEC-013 to DEC-030 now exist |
| 2026-12-12 | Phase 7, Stage I: experiment statuses updated from PLANNED to the registry's results; TE-09 and TE-12 BLOCKED |
| 2026-12-16 | §7: note that the codec tolerance for frame parity is now proposed in EXPORT_ENGINE §8 (DEV-161) |
