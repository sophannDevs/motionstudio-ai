# Technology decision matrix (Phase 7)

A recommendation for each candidate technology, based on the Phase 7 evidence. **These are proposals for Phase 8 to review. Nothing here finalizes the stack;** every DEC stays PROPOSED, and the candidate list stays in [TECH_STACK.md](../../03-architecture/TECH_STACK.md).

- **Status:** proposal (2026-12-12), from TESTED results on macOS M3 Pro only.
- **Responsible role:** Technical program manager · **Approver:** project owner · **Date:** 2026-12-12
- **Readers:** the owner and the Phase 8 architects.
- **Related:** [EXPERIMENT_RESULTS.md](EXPERIMENT_RESULTS.md) · [POC_LIMITATIONS.md](POC_LIMITATIONS.md) · [HARDWARE_COMPATIBILITY.md](HARDWARE_COMPATIBILITY.md) · [../../06-quality/LICENSES.md](../../06-quality/LICENSES.md)

## How to read it

- **Recommendation statuses:** RECOMMENDED, RECOMMENDED WITH CONDITIONS, ALTERNATIVE REQUIRED, DEFERRED, REJECTED, INSUFFICIENT EVIDENCE.
- **Rules applied:**
  - no candidate is RECOMMENDED without conditions, because nothing ran on a target tier;
  - a failed or unrated quality gate cannot be recommended;
  - a component with no licence, or a GPL licence, cannot be recommended for shipping.
- **Columns:**
  - The §31 fields for official support, integration complexity, reliability and maintenance are in §5. They are filled only from Phase 7 observations; where Phase 7 measured nothing, the cell says "not assessed in Phase 7". Phase 5's sources are in TECH_STACK §14.
  - Licences marked † were verified at the source in the Stage H review (URLs in LICENSES.md). The others come from [DEPENDENCIES.md](../DEPENDENCIES.md) and were not re-verified.

## 1. Application platform

| Technology | Purpose | Evidence (Phase 7) | Hardware | Security | Licence and distribution | Alternatives | Remaining risks | Recommendation |
|---|---|---|---|---|---|---|---|---|
| Electron 45.7.0 | Desktop shell | TE-08: 24 of 24, hardened baseline, launch 333 ms, idle 398 MB. TE-11 port finding (PF-14) | macOS only | Sandbox, CSP, typed IPC held. PF-02, PF-06 | MIT | None tested | Packaging and Windows untested (DEC-028) | RECOMMENDED WITH CONDITIONS |
| React 19 | UI | Not exercised: no screens were built | — | — | MIT | — | Everything UI | INSUFFICIENT EVIDENCE |
| Zustand + Immer patches | Shared state and undo | TE-02: 36 of 36; edit and undo p95 0.07 ms at 10x. TE-01 history; Stage G | Not tier-tested | — | MIT | Plain reducers | Thresholds not owner-confirmed | RECOMMENDED WITH CONDITIONS |
| zod 4 | Schemas and validation | Used by TE-02, TE-04, TE-10 and Stage G. Ollama refuses zod tuples (TE-04) | — | Core of input validation | MIT | — | Version-specific JSON-schema output | RECOMMENDED WITH CONDITIONS |
| Integer ticks (705,600,000 per second) | Time base | TE-01: exact for 8 of 8 frame rates and 3 of 3 sample rates. Stage G: exact clip lengths | Independent of hardware | — | — | Frame counts (inexact for 8 of 24 rate pairs) | LLMs cannot do tick arithmetic (TE-04) | RECOMMENDED WITH CONDITIONS (owner review of DEC-013) |
| JSON project files, atomic writes | Persistence | TE-10: 50 of 50 kills recovered; Stage G reopen deep-equal | NTFS untested | PF-01 path check needed | — | SQLite (DEC-018) | §4.1 rename window; schema gaps PF-11 | RECOMMENDED WITH CONDITIONS |

## 2. Rendering, audio and export

| Technology | Purpose | Evidence | Hardware | Security | Licence and distribution | Alternatives | Remaining risks | Recommendation |
|---|---|---|---|---|---|---|---|---|
| PixiJS 8.23.0 (WebGL 2) | Stage renderer | TE-03 9 of 9; TE-14 parity; Stage G | ANGLE Metal only | Runs in a sandboxed renderer | MIT | Canvas 2D (50–100× slower) | `extract` side effect; tiers, 60 Hz | RECOMMENDED WITH CONDITIONS |
| Canvas 2D | Baseline renderer | TE-03 baseline | — | — | Built in | — | Too slow at scale | REJECTED as the primary renderer |
| Hidden export window + `MessageChannelMain` | Frame transport | TE-11 9 of 9; Stage G | macOS | PF-05, PF-06 | — | WebCodecs in the renderer (TE-11 ran it as an alternative) | Read-back bottleneck | RECOMMENDED WITH CONDITIONS |
| Web Audio, one mix graph offline and live | Audio engine | TE-11 mix rules and offline equals live; Stage G lag 0 ms | macOS | — | Built in | — | Acoustic offset NOT_RUN; live playback not integrated | RECOMMENDED WITH CONDITIONS |
| FFmpeg, LGPL build | Encoding and muxing | **None**: no macOS LGPL build was tested (PF-10) | — | PF-04, PF-07 | LGPL compliance list in LICENSES.md† | Platform encoders only | Patents (PQ-16) | INSUFFICIENT EVIDENCE |
| FFmpeg, Homebrew GPL build | Development measurement | Every Phase 7 encode | — | — | GPL: **must not ship** | LGPL build | — | REJECTED for shipping |
| VideoToolbox H.264 | macOS hardware encoder | TE-07, TE-11, Stage G | macOS only | — | OS framework | NVENC, Quick Sync, `h264_mf` (untested) | Windows path unknown | RECOMMENDED WITH CONDITIONS (macOS) |
| libx264 | Software encoder | TE-07 reference | — | — | GPL | Platform encoders | — | REJECTED for shipping |

## 3. Local AI

| Technology | Purpose | Evidence | Hardware | Security | Licence and distribution | Alternatives | Remaining risks | Recommendation |
|---|---|---|---|---|---|---|---|---|
| Ollama 0.40.21 | LLM runtime | TE-04: loopback, cloud off, load 2.0 s, unload 81 ms; refuses tuple schemas | Apple GPU | Loopback only | MIT (not re-verified) | llama.cpp (not approved) | Distribution (PQ-17) | RECOMMENDED WITH CONDITIONS, as a runtime only |
| Qwen3.5 4B q4_K_M | AI Director plans | **TE-04 FAIL**: 51.4 % against 95 % | 3.15 GB | Closed schema held | Apache-2.0† | Frames unit, repair, other models, Deferred | Owner must accept an alternative | ALTERNATIVE REQUIRED |
| Python sidecar, JSON-RPC over stdio | AI worker boundary | TE-06: every check passes | macOS | Token-free, no listening port. PF-03, PF-08 | — | FastAPI on loopback | Windows process tree | RECOMMENDED WITH CONDITIONS |
| FastAPI + uvicorn on loopback | Alternative worker boundary | TE-06: works; token, Host and Origin checks held; slower start | macOS | Listening port to defend | MIT, BSD-3 (not re-verified) | stdio | — | DEFERRED (fallback only) |
| ONNX Runtime (CPU) | Vision inference | TE-06 | CPU | — | MIT (not re-verified) | — | — | RECOMMENDED WITH CONDITIONS |
| U²-Net / u2netp weights | Background removal | TE-06: protocol checks; IoU 0.19 on a hard case | CPU | — | **No licence for the weights**† | A model with licensed weights (not researched) | Quality (CHAR-05) | REJECTED for shipping (evaluation only) |
| VoxCPM2 | Text to speech, 3 languages | TE-05: technical 33 of 33; listening NOT_RUN; RTF ~2.5 on GPU, 11.7 GB | Too heavy to assume for the minimum tier | Hidden download path; cloud SDK dependencies (PF-09) | Weights Apache-2.0† with usage restrictions; code licence NOT VERIFIED | Piper (English) | Quality, tiers, consent (REQ-09) | INSUFFICIENT EVIDENCE |
| Piper 1.9.0 | English TTS, minimum tier | TE-05: 11 of 11, RTF 0.14, 0.41 GB | Fits | — | **GPL-3.0**† | Another cleared engine | PQ-18 | DEFERRED (legal review) |
| Rhubarb 1.14.0 | Lip-sync cues | TE-13: 44 of 44 runs; accuracy NOT_RUN | x86_64 under Rosetta | Unsigned (PF-09) | MIT plus bundled notices† | — | Accuracy (DEV-009); arm64 build | INSUFFICIENT EVIDENCE |

## 4. Testing

| Technology | Purpose | Evidence | Recommendation |
|---|---|---|---|
| Vitest 5 | Unit and integration tests | Every TE's tests | RECOMMENDED WITH CONDITIONS |
| Playwright 1.66 (Electron) | End-to-end tests | TE-08, TE-11, TE-14 | RECOMMENDED WITH CONDITIONS (Windows untested) |

## 5. Support, integration, reliability and maintenance

| Technology | Official support (Phase 7 observation) | Integration complexity | Reliability (Phase 7 evidence) | Maintenance considerations |
|---|---|---|---|---|
| Electron 45.7.0 | Not assessed in Phase 7 | Moderate: preload, IPC validation and the app protocol needed by hand (TE-08); port transfer workaround (PF-14) | 24 of 24 tests; negative control failed as expected | Port behaviour to re-test on each upgrade (PF-14) |
| Zustand + Immer, zod | Not assessed in Phase 7 | Low | TE-02 36 of 36 | zod JSON-schema output changes by version (TE-04) |
| Integer ticks | — | Low in the app; an adapter is needed at the LLM boundary (TE-04) | Exact for every tested rate | — |
| JSON project files | — | Moderate: schema gaps needed a side file (PF-11) | 50 of 50 kills recovered | Schema migrations (TE-10 tested one) |
| PixiJS 8.23.0 | Not assessed in Phase 7 | Low; one API side effect to avoid (`extract`) | TE-03 9 of 9 after a fix; parity 12 of 12 | Side effect found in 8.23.0; re-test on upgrade |
| Export window + port | — | Moderate: protocol, acks, copied buffers | TE-11 9 of 9; Stage G | — |
| Web Audio mix | — | Low | Offline equals live in 5 of 5 runs | — |
| FFmpeg (LGPL) | Not assessed: no macOS build exists | Unknown | Not tested | Own build may be needed (PF-10) |
| VideoToolbox | OS framework | Low through FFmpeg | Every encode completed | — |
| Ollama | Not assessed in Phase 7 | Moderate: schema form and `num_ctx` must be set (TE-04) | Load and unload repeatable | Refusal of tuple schemas is version-specific |
| Qwen3.5 4B | Not assessed in Phase 7 | — | 51.4 % valid plans | — |
| Python stdio sidecar | — | Moderate: supervisor, framing, restart and verification (TE-06) | Every TE-06 check passed | Trimmed dependency sets per sidecar |
| ONNX Runtime | Not assessed in Phase 7 | Low | TE-06 jobs completed | — |
| VoxCPM2 | Not assessed in Phase 7 | High: 149 packages, cloud SDKs among them, a denoiser download to turn off, a seed set through torch (TE-05) | 33 of 33 technical checks; bit-identical with a fixed seed | The heavy dependency tree needs trimming |
| Piper | Not assessed in Phase 7 | Low | 11 of 11; not deterministic | GPL (PQ-18) |
| Rhubarb 1.14.0 | Not assessed in Phase 7 | Low | 44 of 44 runs; identical repeats | Only an x86_64, unsigned macOS build; arm64 would be built from source |

---

## Change history

| Date | Change |
|---|---|
| 2026-12-12 | Created at Phase 7 Stage I |
| 2026-12-12 | §5 added: support, integration, reliability and maintenance from Phase 7 observations (Stage I review) |
