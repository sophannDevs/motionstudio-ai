# Benchmark results (Phase 7)

The measured numbers of Phase 7, grouped by metric, each cited to its results file and JSON key. Targets live in [PERFORMANCE.md](../../06-quality/PERFORMANCE.md) and the experiments' THRESHOLDS files; they are not repeated here.

- **Status:** TESTED on macOS arm64, Apple M3 Pro, 18 GiB. **Not a tier**: no number here passes or fails a tier target (B-05, B-06).
- **Responsible role:** Technical program manager · **Approver:** project owner · **Date:** 2026-12-12
- **Readers:** Phase 8 architects; whoever sets PERFORMANCE targets.
- **Related:** [HARDWARE_COMPATIBILITY.md](HARDWARE_COMPATIBILITY.md) · [EXPERIMENT_REGISTRY.md](EXPERIMENT_REGISTRY.md)

Paths are relative to `experiments/`. Each README gives the warm-up, repetitions and inputs.

## 1. Desktop and editing

| Metric | Value | Source |
|---|---|---|
| Launch to ready (median / worst) | 332.8 / 347.4 ms | `desktop-foundation/results/te-08-2026-12-12.json` `.launchToReadyMs` |
| IPC round trip (median / worst) | 0.1 / 2 ms | same, `.ipcRoundTripMs` |
| Keyframe evaluation, 500 layers | 0.86 ms per frame (median) | `editor-logic/results/te-01-part2-2026-12-12.json` `.bench.evaluate.medianMsPerFrame` |
| Undo commit (median / max) | 0.005 / 0.022 ms | same, `.bench.history` |
| Store edit and undo at 10x with seven job kinds reporting (p95) | 0.074 / 0.069 ms | `shared-state/results/te-02-2026-12-12.json` `.wl04.edit`, `.wl04.undo` |
| Keyed maps against arrays at 10x, edit p95 (no job load) | 0.030 / 0.031 ms | same, `.keyedVsArrays.10x` |

## 2. Project files

| Metric | Value | Source |
|---|---|---|
| Save, 1 MB project (median / worst) | 10.7 / 11.3 ms | `project-persistence/results/te-10-measure-2026-12-12.json` `.sizes.100x.save` |
| Open, 1 MB project (median / worst) | 28.4 / 30.7 ms | same, `.sizes.100x.open` |
| Open at the proposed 10 MiB cap | 415.9 ms median | [project-persistence README](../../../experiments/project-persistence/README.md) |
| Stage G save / reopen | 18.6 / 1.7 ms | `demo/results/stage-g-2026-12-12.json` `.saveReopen` |

## 3. Rendering

| Metric | Value | Source |
|---|---|---|
| Scrub, 1920 x 1080, PixiJS (median / p95 / worst) | 0.1 / 0.2 / 0.6 ms | `scene-rendering/results/te-03-2026-12-12.json` `.scrub1080.pixi` |
| Same scene, Canvas 2D (median / worst) | 7.3 / 15.3 ms | same, `.scrub1080.canvas2d` |
| Playback frame interval (median / worst) | 8.3 / 10.4 ms (120 Hz display) | same, `.playbackFull.rafIntervals` |

## 4. Export

| Metric | Value | Source |
|---|---|---|
| Frame transport to VideoToolbox, k = 4 | 128.5 fps (80.3 at k = 1, 131.1 at k = 8) | `export-transport/results/te-11-2026-12-12.json` `.throughput[5].fps` (k = 4, hardware); entries 1, 3, 5 and 7 for k = 1 to 8 |
| 60 s 1080p export through the port (VideoToolbox) | 13.1 s wall; 10.1 s of it render and read-back | same, `.export60.hardware` |
| 60 s 1080p export, frames already in memory (TE-07) | 8.8 s VideoToolbox, 8.0 s libx264 | [ffmpeg-encoding README](../../../experiments/ffmpeg-encoding/README.md) |
| Stage G, 15 s with audio | 3.57 s wall | `demo/results/stage-g-2026-12-12.json` `.export.wallMs` |
| PSNR after H.264 (lowest sampled frame) | 40.75 dB (TE-14); 44.66 dB (Stage G) | `render-parity/results/te-14-2026-12-12.json` `.codec`; stage-g `.parity` |

## 5. Local AI

| Metric | Value | Source |
|---|---|---|
| Qwen3.5 4B plan time (median / p95) | 4.72 / 11.55 s | `local-llm/results/te-04-2026-12-12.json` `.ticks.planMs` |
| Qwen cold request / unload | 2.01 s / 81 ms | same, `.load.coldRequestMs`, `.unload.ms` |
| VoxCPM2 real-time factor, GPU (en / km / ko median) | 2.53 / 2.59 / 2.51 | `voice/results/te-05-voxcpm-mps-2026-12-12.json` `.summary` |
| VoxCPM2 real-time factor, CPU (en / km / ko median) | 4.45 / 5.61 / 4.78 | `te-05-voxcpm-cpu-2026-12-12.json` `.summary` |
| VoxCPM2 model load, GPU / CPU | 67.5 / 12.8 s | `.loadS` in the two files above |
| Piper real-time factor (median) | 0.142 | `te-05-piper-2026-12-12.json` `.summary` |
| Sidecar ready (median / p95) | 48.3 / 62.1 ms | `sidecar/results/te-06-2026-12-12.json` `.coldStart.readyMs` |
| Background removal job, U²-Net / u2netp (median) | 430 / 187 ms | same, `.removeBackground.perModel` |
| Rhubarb real-time factor, English (PocketSphinx) / Khmer (phonetic) median | 1.34 / 0.27 | `lipsync/results/te-13-2026-12-12.json` `.byGroup` |

## 6. Not measured

- Every minimum-tier and recommended-tier number (TE-12; B-05, B-06).
- Windows encoders, packaging size, installer launch time.
- Long-session memory, and React screens over the store (no UI was built).

## Change history

| Date | Change |
|---|---|
| 2026-12-12 | Created at Phase 7 Stage I from the results files |
