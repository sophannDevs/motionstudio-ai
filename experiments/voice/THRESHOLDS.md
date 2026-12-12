# TE-05 thresholds (written before install and before any synthesis, 2026-12-12)

**Machine:** macOS arm64, Apple M3 Pro, 18 GiB; neither POC_PLAN tier (B-05, B-06). No result here is a tier result.

**Engines (owner approval 2026-12-12, Wave 3):**
- VoxCPM2: `voxcpm` 2.0.3 on Python 3.12 (uv), weights `openbmb/VoxCPM2` revision `7936080b41163874f38610f46f438e2c0757f9fd` (4.96 GB). `load_denoiser=False`: the default denoiser is a separate ModelScope model that is not approved. `optimize` is CUDA-only in the package and stays off.
- Piper: `piper-tts` 1.9.0 on Python 3.13 (uv), voice `en_US/ljspeech/high` (model card: public domain). Evaluation only (PQ-18).
- Weights and caches live in ignored folders under `experiments/voice/`; telemetry off; synthesis runs with the Hub offline after the one download.

**Lines (fixture, copied from the design, not written by the runner):**
- English: the 11 lines of `LINES0`, `design/prototype/project/Voice.dc.html:362`.
- Khmer: the 11 lines of `KM`, `design/prototype/project/AudioText.dc.html:299`.
- Korean: the 11 lines of `KO`, `design/prototype/project/AudioText.dc.html:300`.

**No quality score is written by the runner.** English quality needs the listening bar of PQ-09; Khmer and Korean need native listeners (D-05). The WAV files are kept (ignored) for that review. Every check below is technical.

| Check | Workload | Threshold | Source |
|---|---|---|---|
| VoxCPM2 runs on the Apple GPU | load with `device="mps"`; all 33 lines, seed 42 | every line returns audio: a 48 kHz mono WAV, 0.5–20 s long, peak above −40 dBFS, no NaN, under 1 % of samples clipped | AUDIO_ENGINE §7, TE-05 brief |
| VoxCPM2 on the CPU | load with `device="cpu"`; the first 3 lines of each language | same as above; recorded as the fallback path | POC_EXECUTION_PLAN 3c |
| Piper English | all 11 English lines | same as above at the voice's own sample rate | AUDIO_ENGINE §7 |
| Time per line | every line above | recorded: wall time and real-time factor (generation time ÷ audio length), median and maximum per engine, device and language; the per-tier limit is the owner's (PQ-09) | MVP_SCOPE PQ-09 |
| Load and memory | each engine and device | recorded: load time; peak resident memory of the process; on MPS, driver-allocated memory | POC_PLAN brief |
| Determinism | first 3 lines of each language on MPS (VoxCPM2) and of English (Piper), run twice with the same seed | recorded: identical samples or the largest difference; AUDIO_ENGINE §7 leaves it NV (line 108) | AUDIO_ENGINE §7 |
| Language coverage | Khmer and Korean | recorded only: the engine accepts the text and returns audio; whether it is intelligible is for native listeners | VOICE-06, D-05 |
