# AI model evaluation (Phase 7)

A summary of every local AI model run in Phase 7: what it was asked to do, the result against its gate, and what is still unknown. The numbers are in the linked READMEs and [BENCHMARK_RESULTS.md](BENCHMARK_RESULTS.md); voice is summarized separately in [VOICE_QUALITY_EVALUATION.md](VOICE_QUALITY_EVALUATION.md).

- **Status:** TESTED on macOS M3 Pro only. No tier result (B-05, B-06).
- **Responsible role:** Technical program manager · **Approver:** project owner · **Date:** 2026-12-12
- **Readers:** the owner and the Phase 8 architects.
- **Related:** [EXPERIMENT_REGISTRY.md](EXPERIMENT_REGISTRY.md) · [../../04-engines/AI_ENGINE.md](../../04-engines/AI_ENGINE.md) · [../../06-quality/LICENSES.md](../../06-quality/LICENSES.md)

**Every model ran locally.** No cloud AI was used. Ollama ran on loopback with cloud features off ([local-llm README](../../../experiments/local-llm/README.md)).

| Model | Task | Runtime | Gate | Result | Licence (Stage H, sources in LICENSES.md) |
|---|---|---|---|---|---|
| Qwen3.5 4B, `q4_K_M` | Animation command plans (AI Director) | Ollama 0.40.21, Apple GPU | ≥ 95 % valid plans | **FAIL: 37 of 72 valid (51.4 %)**; 76.4 % with times in frames (recorded only) | Apache-2.0 (verified on the model card) |
| VoxCPM2 (2B) | Text to speech, English, Khmer and Korean | `voxcpm` 2.0.3, Apple GPU and CPU | Technical checks; listening (PQ-09) | Technical 33 of 33 (GPU), 9 of 9 (CPU); listening **NOT_RUN** | Weights Apache-2.0 with usage restrictions on the card; code licence NOT VERIFIED |
| Piper, `en_US-ljspeech-high` | Text to speech, English | piper-tts 1.9.0, CPU | Technical checks | 11 of 11; listening NOT_RUN | Code GPL-3.0: evaluation only (PQ-18) |
| U²-Net, u2netp | Background removal | ONNX Runtime 1.32.0, CPU, in a sidecar | Protocol checks; quality recorded only | Protocol checks pass. Mask IoU 0.19 on a striped background (both models) | **No licence for the weights**: evaluation only |
| Rhubarb 1.14.0 (PocketSphinx; phonetic) | Lip-sync cues | x86_64 binary under Rosetta 2 | Format, timing; accuracy (DEV-009) | 44 of 44 runs; 35 of 44 meet the ±1 ms end check; accuracy **NOT_RUN** | MIT plus bundled notices |

## Findings that affect the architecture

- **Small LLMs cannot do tick arithmetic.** Times in frames removed every off-grid error. If the AI Director is kept, the model interface should use frames, or another small unit, with exact conversion in the app. This is not validated: the frames variant also missed the gate ([local-llm README](../../../experiments/local-llm/README.md) finding 2).
- **The closed schema is the safety boundary.** Prompt injection in a layer name had no effect because no delete step exists. A future schema with destructive steps would need new tests.
- **Ollama needs explicit settings.** It refuses zod tuples (HTTP 400), and its default context of 4,096 tokens cut off one reply.
- **Model memory dominates.** VoxCPM2 takes 11.67 GB of GPU allocation, and Qwen 3.15 GB, in an 18 GiB machine. Jobs must be serialized (DEC-024; [HARDWARE_COMPATIBILITY.md](HARDWARE_COMPATIBILITY.md)).
- **Hidden downloads.** VoxCPM2's default loader fetches an unapproved ModelScope denoiser (turned off here; PF-09).

## Not evaluated

- Other models: Qwen3.5 2B and 9B, Gemma, Phi, llama.cpp (not approved).
- CPU-only LLM runs; Khmer prompts.
- Human rating of plans, voices, masks and cues.

## Change history

| Date | Change |
|---|---|
| 2026-12-12 | Created at Phase 7 Stage I |
