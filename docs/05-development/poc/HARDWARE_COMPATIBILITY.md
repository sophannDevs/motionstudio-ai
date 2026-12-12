# Hardware compatibility (Phase 7)

What ran on which hardware, and what each workload needed. The machine itself is described in [ENVIRONMENT_ASSESSMENT.md](ENVIRONMENT_ASSESSMENT.md). Statuses are in [EXPERIMENT_REGISTRY.md](EXPERIMENT_REGISTRY.md).

- **Status:** TESTED on one machine only; every tier statement is NOT VERIFIED.
- **Responsible role:** Technical program manager · **Approver:** project owner · **Date:** 2026-12-12
- **Readers:** Phase 8 architects and whoever sets the hardware tiers.
- **Related:** [../POC_PLAN.md](../POC_PLAN.md) (B-05, B-06, TE-12) · [BENCHMARK_RESULTS.md](BENCHMARK_RESULTS.md) · [../../06-quality/PERFORMANCE.md](../../06-quality/PERFORMANCE.md)

## 1. Machines

| Machine | Status | Used for |
|---|---|---|
| macOS arm64, Apple M3 Pro (11 CPU cores, 14 GPU cores), 18 GiB unified memory, no CUDA | Available | Every result in Phase 7 |
| Minimum tier: Windows Intel laptop (POC_PLAN) | **BLOCKED** (B-05: no machine confirmed) | TE-12 and the Windows parts of TE-03, TE-04, TE-06, TE-07, TE-08 and TE-10 |
| Recommended tier: NVIDIA, 8 GB VRAM (POC_PLAN) | **BLOCKED** (B-06) | Tier numbers for TE-03, TE-04, TE-05, TE-07, TE-11 and TE-14 |

**No result in this phase is a tier result.** The M3 Pro has a different CPU, an integrated GPU with unified memory, and macOS, so its numbers cannot be scaled to either tier. How it compares with either tier was not measured.

## 2. Accelerators actually used

| Workload | Accelerator used | Alternative tried | Evidence |
|---|---|---|---|
| Stage rendering (PixiJS 8.23.0) | WebGL 2 on ANGLE Metal | Canvas 2D baseline | [scene-rendering README](../../../experiments/scene-rendering/README.md) |
| H.264 encoding | VideoToolbox (`h264_videotoolbox`) | libx264 (GPL reference only) | [ffmpeg-encoding README](../../../experiments/ffmpeg-encoding/README.md) |
| Local LLM (Qwen3.5 4B, Ollama) | Apple GPU (Metal) | CPU not run | [local-llm README](../../../experiments/local-llm/README.md) |
| VoxCPM2 | Apple GPU (MPS, float32 forced by the package) | CPU (bfloat16) | [voice README](../../../experiments/voice/README.md) |
| Piper | CPU | — | same |
| Background removal (U²-Net, u2netp) | CPU (ONNX Runtime) | — | [sidecar README](../../../experiments/sidecar/README.md) |
| Rhubarb lip sync | CPU, x86_64 binary under Rosetta 2 | — | [lipsync README](../../../experiments/lipsync/README.md) |

## 3. Memory per workload (measured here)

Values are cited from the results files, not copied estimates. Unified memory means the GPU figures come out of the same 18 GiB.

| Workload | Measurement | Source |
|---|---|---|
| Electron app idle | working set median 397.5 MB | `experiments/desktop-foundation/results/te-08-2026-12-12.json` `.idleWorkingSetMB` |
| Export main process during a 60 s export | peak working set 250 MB | `experiments/export-transport/results/te-11-2026-12-12.json` `.export60.hardware.peakMainWorkingSetMB` |
| Qwen3.5 4B (q4_K_M) loaded | 3.15 GB resident | [local-llm README](../../../experiments/local-llm/README.md) |
| VoxCPM2 on the Apple GPU | peak RSS 4.37 GB; GPU driver allocation 11.67 GB | `experiments/voice/results/te-05-voxcpm-mps-2026-12-12.json` `.peakRssBytes`, `.mpsDriverAllocatedBytes` |
| VoxCPM2 on the CPU | peak RSS 11.24 GB | `te-05-voxcpm-cpu-2026-12-12.json` `.peakRssBytes` |
| Piper | peak RSS 0.41 GB | `te-05-piper-2026-12-12.json` `.peakRssBytes` |

## 4. Consequences

- **VoxCPM2 and the LLM together would leave little room.** By arithmetic on the measured values: 11.67 GB (VoxCPM2 GPU allocation) + 3.15 GB (Qwen) + 0.40 GB (idle app) = 15.2 GB of 18 GiB. Running both at once was **not tested**. This supports running jobs one at a time by resource class (DEC-024, DD-05), to be measured on the tiers (TE-12).
- **VoxCPM2 generates slower than real time here:** real-time factor about 2.5 on the GPU and 4.5–5.6 on the CPU. Its speed on a minimum-tier laptop is NOT VERIFIED until TE-12 runs.
- **Piper fits the minimum tier on memory and speed** (0.41 GB, real-time factor 0.14 here), but it is GPL-3.0 and evaluation only ([LICENSES.md](../../06-quality/LICENSES.md)).
- **Rhubarb's macOS build is x86_64 only.** On Apple silicon it needs Rosetta 2 or an arm64 build from source.
- **Windows hardware encoders (NVENC, Quick Sync, AMF, Media Foundation) are untested.** The licence-compatible encoder path depends on them (PF-10 in [POC_LIMITATIONS.md](POC_LIMITATIONS.md)).

## Change history

| Date | Change |
|---|---|
| 2026-12-12 | Created at Phase 7 Stage I from the experiment results |
