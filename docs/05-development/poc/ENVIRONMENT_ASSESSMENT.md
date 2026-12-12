# Environment assessment (Phase 7, Stage A)

What the machine used for the proof of concept can do today, measured by read-only commands, and how it is classified for each kind of work. It also holds the hardware-compatibility view; a separate HARDWARE_COMPATIBILITY.md is created when measurements exist.

- **Status:** TESTED (read-only inspection; no experiment has run). Classifications are judgements from these readings and are NOT VERIFIED by any workload yet.
- **Responsible role:** Technical program manager · **Approver:** project owner · **Date:** 2026-12-12
- **Readers:** the owner, who approves installs and downloads from [POC_EXECUTION_PLAN.md](POC_EXECUTION_PLAN.md).
- **Related:** [../POC_PLAN.md](../POC_PLAN.md) (Q-01, B-05, B-06) · [../DEPENDENCIES.md](../DEPENDENCIES.md) · [../../03-architecture/INITIAL_TECHNICAL_RISKS.md](../../03-architecture/INITIAL_TECHNICAL_RISKS.md)

## 1. Machine readings (2026-12-12)

| Item | Reading | Command |
|---|---|---|
| Operating system | macOS 27.0.1, arm64 | `sw_vers`, `uname -m` |
| CPU | Apple M3 Pro, 11 cores (11 physical) | `sysctl machdep.cpu.brand_string hw.ncpu` |
| RAM | 18 GiB total (19,327,352,832 bytes); unified with the GPU | `sysctl hw.memsize` |
| RAM free at the time | Low: about 0.1 GiB free pages and about 4 GiB inactive. One snapshot only; macOS caches aggressively, so it says little about headroom | `vm_stat` |
| GPU | Apple M3 Pro integrated, 14 cores, Metal 4. No dedicated VRAM. **No CUDA** (Apple silicon) | `system_profiler SPDisplaysDataType` |
| Storage | 460 GiB volume, **60 GiB free (87% used)** | `df -h` |
| Node.js / npm / pnpm | 24.13.1 / 11.8.0 / 12.23.0 | `--version` |
| Python | System 3.15.2; also installed: 3.14, 3.12 (Homebrew) and 3.11, 3.14 (uv). No torch in the default interpreter | `uv python list --only-installed` |
| uv, Homebrew, Git | 0.12.16, 7.0.18, 2.54.0 | `--version` |
| FFmpeg / FFprobe | 9.0.1, Homebrew build, **configured with `--enable-gpl --enable-version3`** | `ffmpeg -version` |
| Encoders present | libx264, libx265, h264_videotoolbox, hevc_videotoolbox, prores_videotoolbox. VideoToolbox presence is not a test that it encodes correctly | `ffmpeg -encoders` |
| Ollama / conda | Not installed | `command -v` |
| Existing model files | A Hugging Face cache of about 8.2 GB exists (for example Kokoro-82M, Whisper large-v3-turbo, WavLM). Its contents are not part of the plan and have not been inspected beyond directory names | `du`, `ls` |

## 2. Classification

| Kind of work | Rating | Reason and caveat |
|---|---|---|
| Desktop application development (Electron, React, Vitest) | Suitable | Node 24 and a native arm64 toolchain. Windows packaging cannot be tested here (B-05) |
| 2D animation rendering (PixiJS/WebGL) | Suitable | Metal-backed WebGL on a 14-core GPU. Numbers are macOS-only and do not stand in for the Windows tiers |
| Video encoding | Suitable, with a licence caveat | H.264/H.265 in software and VideoToolbox. The installed FFmpeg is a GPL build: usable for development measurement, never shipped. The LGPL build under test (TE-07) must be fetched |
| Local language model inference | Probably suitable for 2B to 4B models | 18 GiB unified memory and Metal via Ollama. NOT VERIFIED; the plan's default is Qwen3.5 4B at about 3.3 to 4.0 GB. 9B is a risk beside a running app |
| Background removal | Suitable on CPU or Metal | Small models (u2netp 4.7 MB; U²-Net 176 MB). NOT VERIFIED |
| Voice generation (VoxCPM2, 2B) | Uncertain | Weights about 4.96 GB. VoxCPM2 needs Python below 3.13 (DEPENDENCIES §4); 3.12 is already installed. No CUDA path; Apple GPU support of the code is NOT VERIFIED, and CPU may be slow. Research first |
| Concurrent AI workloads | Not suitable to assume | One shared 18 GiB pool for the OS, Electron, a model and a TTS model. Plan for serialized jobs (DD-05) |

**CPU fallback:** every AI experiment must report a CPU-only run first, because this machine has no CUDA and its GPU memory is shared.

## 3. Consequences for the plan

- **This machine is neither tier in POC_PLAN.** The minimum tier is a Windows Intel laptop and the recommended tier is NVIDIA with 8 GB VRAM (B-05, B-06). Results here are labelled "macOS M3 Pro" and never relabelled as either tier.
- **Disk is the tightest limit:** the approved candidates add roughly 12 to 15 GB (Ollama 2 GB, Qwen 4 GB, VoxCPM2 5 GB, Python packages and torch), against 60 GiB free. Download one model at a time and remove each after its experiment unless kept on purpose.
- **Python:** use isolated uv environments on 3.12 for VoxCPM2 and 3.13 or 3.14 elsewhere. Nothing is installed globally.

## Change history

| Date | Change |
|---|---|
| 2026-12-12 | Created in Phase 7, Stage A from read-only inspection |
