# Technology stack (candidate)

The candidate technology for each layer of MotionStudio AI, with:
- current versions, licences and the facts that constrain the choice;
- the experiment that must validate each candidate;
- the candidates that were rejected and why.

Every entry is a **candidate**: decisions DEC-001 to DEC-030 are PROPOSED, and nothing here is final until its experiment passes and the owner approves ([DECISION_LOG.md](../08-decisions/DECISION_LOG.md)).

- **Status:** PROPOSED · **Responsible role:** System Architect with the Technical Researcher · **Approver:** project owner · **Date:** 2026-12-11
- **Related:**
  - [TECHNOLOGY_COMPATIBILITY.md](TECHNOLOGY_COMPATIBILITY.md) (T-01 to T-14, the Phase 3 classification) · [ARCHITECTURE.md](ARCHITECTURE.md)
  - [POC_PLAN.md](../05-development/POC_PLAN.md) · [DEPENDENCIES.md](../05-development/DEPENDENCIES.md) · [LICENSES.md](../06-quality/LICENSES.md)
- **Evidence:** four technical-researcher runs on 2026-12-11 (desktop stack; AI runtimes and models; voice and lip sync; media, fonts and distribution). Sources are listed in §14, all accessed 2026-12-11.

## 1. How to read this document

- **Versions** are the latest published on 2026-12-11, read from the package registries or the projects' release pages. They will move; [DEPENDENCIES.md](../05-development/DEPENDENCIES.md) pins exact versions when the owner approves each install.
- **Evidence status:**
  - **VERIFIED** means an official source was read.
  - **NOT VERIFIED** (NV) means no source confirmed the claim.
  - **TESTED** means an experiment ran here. Nothing in this document is TESTED yet.
- **Reading depth.** The researchers read pages through a summarising fetch tool. Licence terms and driver requirements must be re-read at the source before any decision becomes ACCEPTED.
- **IDs:** T-01 to T-14 are from Phase 3. New technologies continue at T-15.
- **Hardware tiers** follow the owner's decision ([MVP_SCOPE.md](../01-product/MVP_SCOPE.md) §1):
  - **Minimum:** Intel Core i7-1355U, integrated graphics, 16 GB RAM, no NVIDIA GPU.
  - **Recommended:** NVIDIA, 8 GB VRAM.

## 2. Stack summary

| Layer | Candidate | Version (2026-12-11) | Licence | Tier | Decision | Validated by |
|---|---|---|---|---|---|---|
| Desktop shell | Electron (T-01) | 45.7.0 (Chromium 156, Node 24.23.0) | MIT | Must | DEC-001 | TE-08 |
| Build | Vite with electron-vite (T-15) | Vite 8.4.2; electron-vite 6.0.0 | MIT | Must | DEC-001 | TE-08 |
| Packaging | electron-builder with NSIS (T-16) | 26.18.0 | MIT | Must | DEC-028 | TE-08 |
| UI | React (T-02) | 19.3.1 | MIT | Must | DEC-001 | TE-01 |
| Language | TypeScript (T-03), **pinned to 6.0.x** | 6.0.3 (7.0.2 is the npm `latest`) | Apache-2.0 | Must | DEC-001 | TE-01 |
| Styling | Tailwind CSS (T-17) | 4.3.5 | MIT | Must | DEC-001 | TE-01 |
| Icons | lucide-react (T-21) | 1.90.0 | ISC | Must | DEC-001 | TE-01 |
| State | Zustand (T-05) with Immer patches (T-18) | 5.1.0; 11.2.14 | MIT | Must | DEC-002, DEC-003 | TE-02 |
| Schemas | zod (T-19) | 4.6.7 | MIT | Must | DEC-014 | TE-02 |
| Routing | React Router (T-20), hash or memory history | 8.5.4 | MIT | Must | DEC-001 | TE-01 |
| Stage renderer | PixiJS (T-04), WebGL | 8.23.0 | MIT | Must | DEC-008 | TE-03 |
| App index | JSON files; SQLite deferred (T-06) | — | — | Must | DEC-018 | TE-10 |
| Encoding | FFmpeg (T-12), LGPL shared build | 9.1 | LGPL (see §7) | Must | DEC-029 | TE-07 |
| Fonts | Inter, Noto Sans Khmer, Noto Sans KR (T-27) | @fontsource 5.3.x | OFL 1.1 | Must | — | TE-03 |
| Unit tests | Vitest (T-13) | 5.1.2 | MIT | Must | DEC-004 | TE-01 |
| End-to-end tests | Playwright (T-14), Electron support experimental | 1.66.0 | Apache-2.0 | Must | DEC-004 | TE-08 |
| AI sidecars | Python 3.13 or 3.14 (T-07) | 3.15.3 is current | PSF-2.0 | Should | DEC-009 | TE-06 |
| Sidecar transport | JSON-RPC 2.0 over stdio (preferred) or FastAPI on loopback (T-08) | FastAPI 0.167.0 | MIT | Should | DEC-020 | TE-06 |
| Inference | ONNX Runtime (T-22) | 1.32.0 | MIT | Should | DEC-009 | TE-06 |
| LLM runtime | Ollama (T-09); llama.cpp as the alternative (T-23) | 0.40.21; b13171 | MIT; MIT | Should | DEC-009 | TE-04 |
| LLM | Qwen3.5 4B (T-10); 2B and 9B as variants | Feb 2026 release | Apache-2.0 | Should | DEC-009 | TE-04 |
| Background removal | U²-Net, IS-Net or BiRefNet via ONNX (T-24) | — | Apache-2.0 / MIT code; weights partly NV | Should | DEC-009 | TE-06 |
| Text to speech | VoxCPM2 on the recommended tier (T-11); Piper with a cleared English voice on the minimum tier (T-25) | voxcpm 2.0.3; piper-tts 1.9.0 | Apache-2.0; **GPL-3.0-or-later** | Should | DEC-009 | TE-05 |
| Lip sync | Rhubarb Lip Sync (T-26) | 1.14.0 | MIT | Should | DEC-009 | TE-13 |

**Deferred technologies:** PyTorch (T-28), faster-whisper (T-29), MediaPipe Pose (T-30) and SAM 2 (T-31). They are covered in §6 for completeness, and no work is planned on them in the MVP.

## 3. Desktop shell and build

| Item | Facts (VERIFIED unless marked) | Consequence |
|---|---|---|
| Electron 45 | The latest three majors are supported on an 8-week cadence; Electron 43 reaches end of life in January 2027. Windows 10+ x64 and arm64; ia32 was dropped in 44. Context isolation is the default since 12 and the sandbox since 20. A sandboxed preload in 45 has no `Buffer`. Processes cannot be spawned from inside an ASAR archive | Plan an upgrade at least every 8 weeks during development. Unpack FFmpeg, sidecars and native modules from the archive. Use `protocol.handle` for project media, never `file://` |
| Vite 8 with electron-vite 6 | Vite 8 uses Rolldown and needs Node ^20.19 or ≥22.12. electron-vite 6 supports Vite 6 to 8. Its documentation site still shows version 5 (CONFLICTING), and maintenance depth is NOT VERIFIED | Acceptable for the proof of concept. TE-08 checks the build, hot reload and the main, preload and renderer outputs |
| Packaging | **electron-builder 26** builds NSIS (default), MSI, MSIX/AppX and portable targets, with `electron-updater` updates for NSIS. Squirrel.Windows is labelled legacy, and MSI is not supported by `electron-updater`. **Electron Forge 8.0.1** is the alternative: Squirrel.Windows, WiX MSI, experimental MSIX; the status of its Vite plugin is CONFLICTING between its release notes and its docs | **Recommended: electron-builder with NSIS** (DEC-028, PROPOSED), staying on 26.x until 27 is stable. Forge is the fallback |
| Code signing | No route gives immediate SmartScreen trust; EV certificates lost that advantage in 2024. Azure Artifact Signing costs about USD 9.99 per month and accepts **individuals only in the USA and Canada**; the organisation lists differ between two Microsoft pages (CONFLICTING). OV certificates cost about USD 150–300 a year, EV about USD 400 or more, and both need a hardware token since June 2023. Store-distributed MSIX is re-signed by Microsoft at no cost | **Owner decision** (PQ-05): signing route, cost and eligibility. See [DEPLOYMENT.md](../07-operations/DEPLOYMENT.md) |

## 4. User interface and state

| Item | Facts | Consequence |
|---|---|---|
| TypeScript | npm `latest` is 7.0.2, the Go-native compiler, which has **no JavaScript API**. typescript-eslint supports TypeScript ≥4.8.4 and <6.1.0. The publication date of 7.0 differs between npm and GitHub (CONFLICTING) | **Pin TypeScript 6.0.x** until the lint toolchain supports 7. Revisit at each milestone |
| React 19.3 and React Router 8.5 | React Router 8 needs React ≥19.2.7 and Node ≥22.22; it offers hash and memory routers. TanStack Router 1.171 is a typed alternative | React Router with a hash or memory router for a file-loaded app; route types from [UI_UX_DESIGN.md](../02-design/UI_UX_DESIGN.md) §4 |
| Tailwind 4.3 | Needs Chrome 111 or later (Electron 45 qualifies). `@theme` maps CSS variables. Uses a native binary (oxide) | The token build step in [DESIGN_SYSTEM.md](../02-design/DESIGN_SYSTEM.md) §9 generates the theme |
| Zustand 5.1 and Immer 11.2 | Zustand's store can be read outside React (the engine can subscribe). Selectors that return new objects loop unless `useShallow` is used. Immer's `produceWithPatches` gives patches and inverse patches once `enablePatches()` is called | Patch-based undo (TIME-05); the one-history design in [ARCHITECTURE.md](ARCHITECTURE.md) |
| zod 4.6 | `z.toJSONSchema()` emits JSON Schema draft 2020-12 | One schema source for the project file, IPC payloads and the AI command plan. Whether Ollama accepts the generated schemas as they are is NV (TE-04) |
| PixiJS 8.23 | WebGL is "recommended"; WebGPU and Canvas are experimental. Text is rasterised through the Canvas 2D API, so the browser's shaping applies (Khmer: NV). `BitmapText` cannot shape complex scripts. WebGL context loss is restored automatically. Unpacked size 80.4 MB. Performance on Intel integrated graphics: NV | Assume WebGL. Keep the renderer behind the `StageRenderer` interface (DEC-008 consequences). TE-03 runs on the minimum laptop |
| PixiJS 8.23 text (M8 note, DEV-082, 2026-12-15) | TESTED on Windows 11: Khmer and Korean match the browser's own Canvas 2D rendering on the canvas and in export once the bundled faces are loaded ([ANIMATION_ENGINE.md](../04-engines/ANIMATION_ENGINE.md) §7). PixiJS sizes a line from a Latin sample (`CanvasTextMetrics.measureFont`), which clipped Khmer stacks | The app replaces `measureFont`, a public static that is not a documented extension point (DEC-046). Keep PixiJS pinned exactly; an upgrade must pass the Khmer export check in `app/e2e/text.e2e.test.ts` |
| GSAP | 3.15.1. Its "Standard" licence is not an open-source licence and **prohibits use in tools that let users build visual animations without code** | **Not adopted** (§12) |

## 5. Storage

| Item | Facts | Consequence |
|---|---|---|
| Project file | JSON, validated with zod in the main process ([PROJECT_SCHEMA.md](PROJECT_SCHEMA.md)) | No database in the project folder |
| App index | Recent projects and export history are small. better-sqlite3 13.2.0 now ships N-API prebuilt binaries, so the "rebuild per Electron version" note (T-06) may be stale (NV). `node:sqlite` in Node 24.23 is a **release candidate**, not stable | **JSON files for the MVP** (DEC-018, PROPOSED); SQLite stays an option for a cross-project library index later |

## 6. AI, voice and lip sync (Should, gated)

### 6.1 Runtimes

| Item | Facts | Consequence |
|---|---|---|
| Python | 3.15.3 is current (2026-12-08). ONNX Runtime 1.32.0 publishes Windows wheels only up to Python 3.14, and PyInstaller needs Python below 3.16. The embeddable package is 13.1 MB without pip; python-build-standalone (MPL-2.0) and uv (MIT or Apache-2.0) are alternatives; PyInstaller is GPL-2.0-or-later with an exception that allows distributing built programs | **Python 3.13 or 3.14**, chosen in TE-06. Packaging variant chosen by measuring installer size, cold start and cancel time |
| Transport | FastAPI 0.167.0 (MIT) gives validation, OpenAPI and streaming, but an open loopback port needs a token and Origin checks (TR-07). JSON-RPC 2.0 over stdio needs no port and ends with its parent, but needs framing, cancellation, and protection against libraries printing to stdout | **Prefer stdio JSON-RPC** (DEC-020, PROPOSED). TE-06 tests both, including corrupted stdout and a second process probing the port |
| ONNX Runtime 1.32 | CPU package 16.7 MB; CUDA package 157.8 MB. The DirectML package is frozen at 1.24.4 and Microsoft calls DirectML "sustained engineering". Intel GPUs are reached through the OpenVINO execution-provider plugin (75.8 MB) | CPU first on the minimum tier; OpenVINO is an experiment; CUDA on the recommended tier |
| PyTorch 2.15 (Deferred, T-28) | CPU wheel about 126.7 MB. CUDA wheels need NVIDIA driver ≥580 and a Turing or newer GPU; Ollama needs driver ≥551.61, so the two driver floors differ. Intel GPU support (XPU) does not list Iris Xe or UHD graphics | Avoid PyTorch in the MVP where an ONNX model exists. A driver check at startup if PyTorch ever ships |

### 6.2 Language models (AI Director)

| Item | Facts | Consequence |
|---|---|---|
| Ollama 0.40.21 | MIT. Windows 10 22H2+, no admin rights. The installer is 2.03 GB and the embeddable zip 1.74 GB. Listens on 127.0.0.1:11434 by default; a user's own Ollama may already use that port. `format` accepts a JSON schema; `think: false` disables thinking; `OLLAMA_NO_CLOUD=1` disables cloud features. Intel iGPU support is not stated | **Owner decision** on distribution (PQ-17 in [DEPLOYMENT.md](../07-operations/DEPLOYMENT.md)): bundle a private instance, install on demand, or detect the user's own |
| llama.cpp b13171 (T-23) | MIT. Windows builds for CPU, CUDA, Vulkan, SYCL and OpenVINO. `llama-server` converts a JSON schema to a grammar, but silently skips unsupported keywords and does not support `anyOf` or `oneOf` mixed with properties | Alternative runtime with explicit Intel backends; the plan schema must stay within the supported subset |
| Qwen family | REQ-08 names Qwen2.5 7B and 14B (Apache-2.0). **Qwen2.5-3B is non-commercial** (`qwen-research`). Qwen3.5 has 0.8B, 2B, 4B and 9B sizes, all Apache-2.0; downloads are about 3.3–4.0 GB for 4B and 6.6–7.6 GB for 9B. Qwen4 and Qwen3.8 have no small models | **Qwen3.5 4B** as the default candidate (2B on slow CPUs, 9B tight on 8 GB VRAM). TE-04 compares it with Gemma 4 E4B (Apache-2.0) and Phi-4-mini (MIT) |
| Speed | Tokens per second on either tier: NV | TE-04 measures plan time on both tiers |

### 6.3 Background removal (CHAR-05)

| Item | Facts | Consequence |
|---|---|---|
| rembg 2.0.91 | MIT, but its **default model is BRIA RMBG-2.0, which is non-commercial**. Models download on first use into the user's home folder | Do not call rembg with defaults. Prefer running ONNX models directly, with an explicit allow-list and no download at run time |
| Models | U²-Net (code Apache-2.0; weights licence NV; 176 MB, or 4.7 MB for u2netp). BiRefNet (MIT; vendor figure 3.5 GB VRAM at FP16 for 1024 px; a lite variant exists). BRIA RMBG-1.4 and 2.0: non-commercial | Minimum tier: u2netp, u2net, IS-Net or BiRefNet-lite on the CPU. Recommended tier: BiRefNet at FP16. Weights licences checked before TE-06 |

### 6.4 Voice (VOICE-01 to VOICE-06)

| Item | Facts | Consequence |
|---|---|---|
| VoxCPM2 (T-11) | OpenBMB; the weights are recorded as Apache-2.0 with usage restrictions (§15); the code licence is NOT VERIFIED and is a **release blocker** (DEV-141 condition C2). 2B parameters, about 4.96 GB of weights. Lists **English, Korean and Khmer** among 30 languages. Vendor benchmark (scored by speech recognition, not listeners): Khmer CER 2.05, Korean CER 0.95, English WER 0.42. Needs about 8 GB VRAM, CUDA 12+, Python <3.13. CPU "works but is slow"; no CPU speed is published. No numeric speed, pitch or emotion controls (style is requested in text), and output varies between runs. Usage terms forbid impersonation and ask for AI content to be labelled; their legal force is NV | Primary engine on the **recommended tier**. It fills the whole 8 GB card, so the LLM must be unloaded first (the scheduler in [ARCHITECTURE.md](ARCHITECTURE.md)). Needs Python 3.12 for its sidecar |
| Piper (T-25) | Development moved to `OHF-Voice/piper1-gpl`; the engine is now **GPL-3.0-or-later** and embeds espeak-ng. Piper grants no licence for voices. Commercially cleared English voices are listed (for example `ljspeech`, `libritts`, several CC0 voices); `lessac`, `ryan` and the only Korean voice (`kss`) are non-commercial. **No Khmer voice.** Speed control only | English engine for the **minimum tier**, run as a separate program with its source offer and notices. Whether a separate process keeps the app outside the GPL is a **legal question** (PQ-18) |
| Korean on the minimum tier | MeloTTS (MIT; Korean model's training-data licence NV) claims CPU real time; Qwen3-TTS and CosyVoice 3 (Apache-2.0) need a GPU | Candidate only; Korean voice stays gated by TE-05 |
| Khmer | No permissive local Khmer voice was found for the minimum tier. MMS-TTS has Khmer but is non-commercial. Azure has two Khmer voices, but it is a paid cloud service | Decided: Khmer voice on the recommended tier only, if TE-05 passes (PQ-13) |
| Rejected | MMS-TTS, F5-TTS, XTTS-v2 and Fish Speech (non-commercial or restrictive terms); Chatterbox (retired by its authors); edge-tts (unofficial online service) | §12 |

### 6.5 Lip sync (LIP-01, LIP-02)

| Item | Facts | Consequence |
|---|---|---|
| Rhubarb Lip Sync 1.14.0 (T-26) | MIT, with bundled third-party notices. The Windows zip is 87.4 MB; the design assumed 18 MB (`design/docs/MOCK_DATA_SPEC.md:91`). Its English recogniser is English only; the "phonetic" recogniser works for any language but is "less precise". It produces 9 mouth shapes; the design uses 7. Input must be WAV or Ogg | One-shot command-line process. A 9-to-7 mapping is proposed in [CHARACTER_ENGINE.md](../04-engines/CHARACTER_ENGINE.md). TE-13 measures accuracy against hand-labelled cues |

### 6.6 Deferred AI technologies

| Item | Facts |
|---|---|
| faster-whisper 1.2.1 (T-29) | MIT, as are the Whisper weights. The tokenizer includes Khmer and Korean; accuracy NV |
| MediaPipe Pose 1.3.0 (T-30) | Code Apache-2.0; pose model licence NV; detection on stylised characters unproven |
| SAM 2.1 (T-31) | Apache-2.0; the README strongly recommends WSL on Windows. SAM 3 is gated under another licence: hold |

## 7. Media encoding

| Item | Facts | Consequence |
|---|---|---|
| FFmpeg 9.1 | LGPL 2.1 or later by default. libx264, libx265 and several filters are GPL; libfdk_aac is non-free and makes a build non-redistributable. FFmpeg's legal page lists the LGPL obligations: dynamic linking, shipping the exact source and configure line, notices in the About box and EULA, and no reverse-engineering ban in the EULA | Bundle an **LGPL shared build** (DEC-029, PROPOSED); no x264, x265 or fdk-aac |
| Prebuilt builds | ffmpeg.org links two Windows builders. BtbN's "lgpl" variant is configured with `--enable-version3`, so it is **LGPL v3**, not v2.1, and it compiles OpenH264 in. Its n9.1 lgpl-shared zip is 79.0 MiB. gyan.dev could not be read (HTTP 503) | Use BtbN lgpl-shared for TE-07, or build LGPL 2.1 ourselves; the v3 obligations need legal review |
| H.264 encoders without GPL | Hardware: NVENC (NVIDIA), Quick Sync (Intel, available on the i7-1355U) and AMF (AMD), plus Windows Media Foundation (`h264_mf`). Software: OpenH264 only, whose Cisco patent licence covers only Cisco's own separately downloaded binary | Minimum tier uses Quick Sync, with Media Foundation as the fallback. OpenH264 is unusable until legal review. **MR-12** |
| AAC audio | Native FFmpeg `aac` encoder (LGPL) | Use it. Patent status NEEDS LEGAL REVIEW |
| Patent pools | H.264 (Via LA): the first 100,000 units a year are free, then USD 0.20 per unit. AAC (Via LA): fees on encoders and decoders, with no free tier stated. HEVC: two pools, and the software rate could not be read | **Legal review before release** (PQ-16). H.265 is not in the MVP |
| Other formats (Could) | ProRes (`prores_ks`, alpha) and GIF (native palette) are LGPL. VP9 (`libvpx`) and AV1 (`libsvtav1`, `libaom`, `librav1e`) are BSD-licensed. The minimum laptop has no AV1 hardware encoder. WebM audio needs Opus or Vorbis, which the design's codec table omits | Recorded for EXPORT-06; no work in the MVP |
| Subtitle burn-in (Could) | libass uses HarfBuzz, which has a Khmer shaper, but no source shows FFmpeg burning in Khmer correctly | Burn-in through the app's renderer, not FFmpeg ([ARCHITECTURE.md](ARCHITECTURE.md)); TE-07 compares both |
| Node wrappers | `fluent-ffmpeg` is archived and unmaintained; `ffmpeg-static` ships GPL binaries; `ffmpeg.wasm` is slow and limited to 2 GB | Call the bundled `ffmpeg.exe` directly through the process supervisor |
| WebCodecs | No codec is guaranteed. Electron builds with proprietary codecs and OpenH264, but whether H.264 encoding works in Electron 45 on the minimum laptop is NOT TESTED | An alternative export path measured in TE-11 |

### 7.1 DEV-033 research (2026-12-16)

A technical-researcher review for DEV-033 (an LGPL FFmpeg for each MVP platform), accessed 2026-12-16.
- **Read only:** nothing was downloaded or built, so nothing here is TESTED.
- **Re-read before acceptance:** pages were read through a summarising fetch tool. Read the sources directly before a decision built on them is accepted.
- **Scope:** the rows above keep their original text; this section adds to them. Licence and patent findings are in [LICENSES.md](../06-quality/LICENSES.md) §10.

| Finding | Source (accessed 2026-12-16) | Status |
|---|---|---|
| FFmpeg 9.1 is the current stable release (2026-11-20). Releases are PGP-signed, and `ffmpeg-9.1.tar.xz.asc` exists; no signature was checked | https://ffmpeg.org/download.html | VERIFIED |
| ffmpeg.org links gyan.dev and BtbN for Windows, and only evermeet.cx for macOS | https://ffmpeg.org/download.html | VERIFIED |
| **gyan.dev** (unreadable in Phase 5): "All builds are 64-bit, static and licensed as GPLv3". It has no LGPL FFmpeg build | https://www.gyan.dev/ffmpeg/builds/ | VERIFIED |
| **evermeet.cx:** Intel x86_64 only, configured with `--enable-gpl --enable-version3`; no arm64 builds are planned | https://evermeet.cx/ffmpeg/ | VERIFIED |
| **BtbN `lgpl` variants:** still `--enable-version3` (LGPL v3). OpenH264, opencore-amr and gmp are compiled into every variant; on win64 also AMF, ffnvcodec and libvpl. Only the licence file goes into the zip; no source is offered. No macOS builds. Daily builds are kept 14 days, and the last of each month for two years. In release `autobuild-2026-12-15-12-47`, `ffmpeg-n9.1-latest-win64-lgpl-shared-9.1.zip` is 78.8 MiB | https://github.com/BtbN/FFmpeg-Builds (README, `variants/` and `scripts.d/` on master; releases page) | VERIFIED (scripts on master, not the release's tag). Whether the win64 build has `h264_mf`: NOT VERIFIED |
| **Martin Riedl** publishes macOS arm64 9.1 builds. No licence or LGPL variant is stated, and the build script adds `--enable-gpl` for x264 and x265 | https://ffmpeg.martin-riedl.de/ | VERIFIED (page, script); the binaries' configure line NOT VERIFIED |
| **FFmpeg 9.1 `configure`:** none of `mediafoundation`, `videotoolbox`, `audiotoolbox`, `amf`, `ffnvcodec`, `libvpl`, `libmfx` or `libopenh264` is on the GPL, version3 or non-free lists. The version3 list includes gmp and the opencore-amr libraries. Without those options a build reports "LGPL version 2.1 or later" | https://raw.githubusercontent.com/FFmpeg/FFmpeg/n9.1/configure | VERIFIED; the legal effect is for PQ-16 |
| **A minimal shared build is supported:** `--disable-everything`, the per-component `--enable-encoder=` (and similar) switches, `--enable-shared --disable-static`, `--disable-network`. `--disable-autodetect` also turns off Media Foundation and VideoToolbox, which must then be enabled explicitly. Every component the app uses is declared in 9.1 | `configure`, `allcodecs.c`, `allformats.c` and `allfilters.c` at tag n9.1 | VERIFIED (declarations); the build NOT TESTED |
| **Toolchains:** for Windows, MSYS2 MinGW-w64, MSVC (`--toolchain=msvc`) or a Linux cross-compile; for macOS, Xcode's toolchain. The FFmpeg wiki guides were blocked to automated access | https://ffmpeg.org/platform.html | VERIFIED (platform page); wiki NOT VERIFIED |
| **Windows H.264 encoder:** Microsoft documents an inbox software encoder, and a certified hardware encoder is used instead when present. FFmpeg's `h264_mf` leaves hardware encoding off by default (`hw_encoding` 0) | https://learn.microsoft.com/en-us/windows/win32/medfound/h-264-video-encoder · https://ffmpeg.org/ffmpeg-codecs.html | VERIFIED; which encoder runs on each tier NOT TESTED |
| **Windows N editions** lack Media Foundation and the H.264 and AAC codecs until the Media Feature Pack is installed | https://support.microsoft.com/en-us/windows/experience/platform-variants/media-feature-pack-for-windows-n | VERIFIED; the page does not name the encoder |
| **macOS signing:** notarization needs a Developer ID, the hardened runtime and valid signatures on every executable. Sign from the inside out, without `--deep`; changing an install name breaks a signature. Under the hardened runtime, libraries must share the app's Team ID. Apple places helper tools in `Contents/MacOS` or `Helpers`, libraries in `Frameworks`, and "everything that's not code" in Resources | developer.apple.com: notarizing macOS software, creating distribution-signed code, hardened runtime, placing content in a bundle | VERIFIED; whether electron-builder signs executables in `extraResources` NOT VERIFIED |
| **WebCodecs fallback:** H.264 support is optional in the spec. Chrome 158 encodes H.264 in hardware on some GPUs and otherwise falls back to a software encoder that the source does not name. Muxers: Mediabunny (MPL-2.0); mp4-muxer (MIT, deprecated); mp4box.js (BSD-3-Clause) | https://www.w3.org/TR/webcodecs-avc-codec-registration/ · https://developer.chrome.com/blog/d3d12-video-encoding · the muxers' repositories | VERIFIED; the macOS path NOT VERIFIED |

**Proposed route (PROPOSED, not decided).**
- Build a minimal shared FFmpeg 9.1 on each platform from the signed release tarball.
- Pin a configure line with no `--enable-version3`, no OpenH264, and no GPL or non-free parts.
- Host the exact source and configure text with the binaries (LIC-04).
- Use BtbN's build only for comparison until PQ-16 clears LGPL v3 and OpenH264.

This fits DEC-029. A dated note on DEC-029 waits until the M9 branch, which edits the decision log, is merged.

**Risks found.**
- No ready-made LGPL build exists for macOS on Apple silicon, so macOS depends on our own build and signing chain.
- The planned `resources/bin` folder is not where Apple places code. Signing and notarizing FFmpeg's libraries there is untested (SR-48).
- `h264_mf` speed on the minimum tier is unmeasured, and N editions may have no H.264 or AAC encoder.
- A `--disable-everything` line can miss a needed part; only a test finds it.

**Proposed experiments.** IDs are not yet assigned. Each needs the owner's approval for its downloads, tools or account.
1. **Windows build:** build it (or inspect BtbN's, for comparison). Encode every Must preset with `h264_mf` and `aac` on each tier available, and on a Windows 11 N virtual machine with and without the Media Feature Pack.
   - Pass: `-encoders` lists both encoders; `-L` reports LGPL 2.1 or later; `-buildconf` shows no `--enable-gpl`, `--enable-nonfree`, `--enable-version3` or `--enable-libopenh264`; ffprobe confirms the output.
2. **macOS build:** build on Apple silicon with VideoToolbox. Sign and notarize it in a test bundle in two placements, then spawn it from the hardened-runtime app. It needs the Apple developer account (DEV-034).
   - Pass: notarization accepted; arm64 only; no absolute build paths; the spawn works under library validation.
3. **Minimal configure line:** check that one line covers export and audio import (WAV, MP3, Ogg Vorbis, FLAC).
   - Pass: every feature works, and a release check of `-buildconf` and `-L` passes.

**Result of experiments 2 and 3, macOS part (2026-12-19, TESTED on the owner's Mac, [DEV-033](../05-development/tasks/DEV-033.md)).**
- A minimal shared arm64 FFmpeg 9.1 (pinned in `app/scripts/build-ffmpeg-macos.sh`) reports LGPL 2.1 or later; `-buildconf` has no `--enable-gpl`, `--enable-nonfree`, `--enable-version3` or `--enable-libopenh264`, and no local path; `-encoders` lists `h264_videotoolbox` and `aac`.
- One configure line covers all six built-in presets (with the app's exact arguments, synthetic frames and a 1 s sine WAV) and ffprobe for WAV, MP3, Ogg Vorbis and FLAC. So the "complete component list" risk is answered for these inputs, not for real projects.
- The first build targeted macOS 27 (`minos 27.0`) and recorded the build folder in `-buildconf`; both are fixed in the script (deployment target 13.0, the Electron 45.7.0 floor as read from its `Info.plist`; paths set through the environment).
- electron-builder 26.18.0 does sign executables and dylibs copied with `extraResources` into `Resources/bin` (each shows the hardened-runtime flag). It gave `ffmpeg` the app's JIT entitlements, which FFmpeg does not need (see DEPLOYMENT §16).
- Not tested: placement under a Developer ID signature, notarization and the spawn under library validation (no Apple account yet), and Windows (B-05).

**Not verified:**
- BtbN's real configure line and encoder list;
- the FFmpeg wiki;
- how electron-builder signs macOS executables;
- whether `h264_mf` picks hardware or software.

## 8. Fonts

| Font | Licence | Size (@fontsource variable) | Notes |
|---|---|---|---|
| Inter | SIL OFL 1.1, no Reserved Font Name | 1.9 MB | VERIFIED |
| Noto Sans Khmer | SIL OFL 1.1, no Reserved Font Name | 0.46 MB | VERIFIED |
| Noto Sans KR | SIL OFL 1.1 (Noto CJK licence file) | 3.8 MB | The Google Fonts licence page for this package was not read (NV) |

**OFL rules** (OFL FAQ, VERIFIED):
- Bundling with commercial software is allowed. A font may not be sold on its own.
- The copyright and licence text must ship with the fonts.
- Documents and images made with the fonts are not covered by the OFL. Video is not mentioned, so treating exported video like images is an inference that needs legal review.
- Subsetting a font counts as modifying it.

## 9. Testing

| Item | Facts | Consequence |
|---|---|---|
| Vitest 5.1.2 | Node ^22.12, ^24 or ≥26; `clearMocks` is on by default | Unit and logic tests, including the 19 prototype scenarios (TE-01) |
| Playwright 1.66.0 | Electron support is **experimental**. The `nodeCliInspect` fuse can break launching; a packaged app is launched by `executablePath` | End-to-end tests against the built app; TE-08 confirms the launch on Windows |

## 10. Per-tier summary (proposal)

| Use | Minimum tier | Recommended tier |
|---|---|---|
| Preview | PixiJS on WebGL (Intel graphics; speed NV) | Same |
| Export H.264 | Quick Sync; Media Foundation fallback | NVENC; Quick Sync or Media Foundation fallback |
| AI Director | Qwen3.5 4B or 2B on the CPU, as a background task | Qwen3.5 4B or 9B on the GPU |
| Background removal | ONNX on the CPU: u2netp, u2net, IS-Net or BiRefNet-lite | BiRefNet at FP16 on CUDA |
| English voice | Piper with a cleared voice | VoxCPM2 |
| Korean voice | MeloTTS candidate (gated) | VoxCPM2 (gated) |
| Khmer voice | Not available | VoxCPM2 (gated) |
| Lip sync | Rhubarb | Rhubarb |

## 11. New technology IDs

| ID | Technology | Status |
|---|---|---|
| T-15 | Vite with electron-vite | Candidate |
| T-16 | electron-builder (NSIS) | Candidate; Electron Forge is the alternative |
| T-17 | Tailwind CSS | Candidate |
| T-18 | Immer | Candidate |
| T-19 | zod | Candidate |
| T-20 | React Router | Candidate; TanStack Router is the alternative |
| T-21 | lucide-react | Candidate |
| T-22 | ONNX Runtime | Candidate (Should) |
| T-23 | llama.cpp | Alternative to Ollama |
| T-24 | Background-removal models (U²-Net, IS-Net, BiRefNet) | Candidate (Should) |
| T-25 | Piper | Candidate for minimum-tier English (Should); legal question open |
| T-26 | Rhubarb Lip Sync | Candidate (Should) |
| T-27 | Fonts: Inter, Noto Sans Khmer, Noto Sans KR | Candidate |
| T-28 | PyTorch | Deferred |
| T-29 | faster-whisper | Deferred |
| T-30 | MediaPipe Pose | Deferred |
| T-31 | SAM 2 | Deferred |

## 12. Rejected or excluded

| Candidate | Reason | Evidence status |
|---|---|---|
| GSAP | Its licence prohibits use in tools that let users build visual animations without code | VERIFIED (licence page) |
| BRIA RMBG-1.4 and 2.0 | Non-commercial weights | VERIFIED |
| rembg with its default model | The default is RMBG-2.0 | VERIFIED |
| Qwen2.5-3B | Non-commercial licence | VERIFIED |
| Piper voices `lessac`, `ryan`, `hfc_*`, `kss` | Non-commercial training data | VERIFIED |
| MMS-TTS, F5-TTS weights, XTTS-v2, Fish Speech | Non-commercial or restrictive terms | VERIFIED |
| MMS forced aligner model | Non-commercial | VERIFIED |
| Chatterbox | Retired by its authors (August 2026) | VERIFIED |
| edge-tts | Unofficial wrapper around an online service | Terms NV |
| libx264, libx265, libfdk_aac | GPL or non-free; incompatible with an LGPL build | VERIFIED |
| fluent-ffmpeg, ffmpeg-static | Unmaintained; GPL binaries | VERIFIED |
| SQLite in the MVP | Not needed for the data sizes involved | Judgement |

## 13. Owner decisions this stack needs

| ID | Decision | Recommendation |
|---|---|---|
| PQ-05 | Windows code-signing route and cost ([RELEASE_PROCESS.md](../07-operations/RELEASE_PROCESS.md)) | Decide before the first public build. Check the publisher's eligibility for Azure Artifact Signing |
| PQ-16 | Legal review of H.264, AAC, LGPL v3 FFmpeg builds and OpenH264 | Before release; not needed for the proof of concept |
| PQ-17 | How Ollama is distributed | A private instance on its own port and models folder, installed on demand from Models |
| PQ-18 | Piper's GPL licence as a separate program | Legal review before shipping Piper; meanwhile TE-05 evaluates it only |
| — | TypeScript 6.0.x pin; Python 3.13 or 3.14 | Accept as development defaults; revisit at each milestone |

**Phase 7 evidence (2026-12-12).** The stack above is still a candidate list. The proof of concept tested most candidates on one macOS machine. The results and a recommendation per candidate are in [poc/TECHNOLOGY_DECISION_MATRIX.md](../05-development/poc/TECHNOLOGY_DECISION_MATRIX.md). Phase 8 reviews them, and nothing in this document changes until then. In short:
- TE-04 failed with Qwen3.5 4B;
- no LGPL FFmpeg build was tested;
- the U²-Net weights have no licence;
- Piper is GPL-3.0;
- React was not exercised.

## 14. Sources (all accessed 2026-12-11)

**Desktop stack**
- Package registry entries `https://registry.npmjs.org/<package>/latest` for electron, react, typescript, vite, electron-vite, @electron-forge/cli, electron-builder, tailwindcss, zustand, immer, zod, react-router, @tanstack/react-router, pixi.js, gsap, vitest, @playwright/test, lucide-react, better-sqlite3 and the @fontsource packages.
- Publication dates: `https://api.deps.dev`.
- Electron: https://www.electronjs.org/docs/latest/tutorial/security · https://www.electronjs.org/docs/latest/tutorial/electron-timelines · https://www.electronjs.org/blog/electron-45-0 · https://www.electronjs.org/docs/latest/tutorial/asar-archives · https://www.electronjs.org/docs/latest/tutorial/code-signing · https://www.electronjs.org/docs/latest/tutorial/updates
- TypeScript and linting: https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/ · https://typescript-eslint.io/users/dependency-versions
- Build and packaging: https://electron-vite.org/guide/distribution · https://www.electron.build/docs/targets/ · https://www.electron.build/docs/features/code-signing/code-signing-win/
- Renderer and testing: https://pixijs.com/8.x/guides/components/renderers · https://playwright.dev/docs/api/class-electron
- GSAP licence: https://gsap.com/community/standard-license/
- Code signing: https://learn.microsoft.com/en-us/windows/apps/package-and-deploy/code-signing-options · https://learn.microsoft.com/en-us/azure/artifact-signing/quickstart

**AI runtimes and models**
- Python and packaging: https://www.python.org/downloads/ · https://docs.python.org/3/using/windows.html · https://github.com/astral-sh/python-build-standalone · https://pypi.org/pypi/pyinstaller/json · https://docs.astral.sh/uv/concepts/python-versions/
- Sidecar transport: https://pypi.org/pypi/fastapi/0.167.0/json · https://www.jsonrpc.org/specification
- PyTorch: https://pypi.org/pypi/torch/2.15.0/json · https://docs.pytorch.org/docs/2.15/notes/get_start_xpu.html
- ONNX Runtime: https://pypi.org/pypi/onnxruntime/1.32.0/json · https://onnxruntime.ai/docs/execution-providers/DirectML-ExecutionProvider.html · https://onnxruntime.ai/docs/execution-providers/OpenVINO-ExecutionProvider.html
- Ollama: https://docs.ollama.com/windows · https://docs.ollama.com/faq · https://docs.ollama.com/capabilities/structured-outputs · https://github.com/ollama/ollama/blob/main/LICENSE
- Language models: https://huggingface.co/Qwen/Qwen3.5-4B · https://huggingface.co/api/models/Qwen/Qwen2.5-3B-Instruct · https://huggingface.co/google/gemma-4-E4B-it · https://huggingface.co/microsoft/Phi-4-mini-instruct
- llama.cpp: https://github.com/ggml-org/llama.cpp/releases · https://github.com/ggml-org/llama.cpp/blob/master/grammars/README.md
- Background removal: https://github.com/danielgatis/rembg · https://huggingface.co/briaai/RMBG-2.0 · https://github.com/xuebinqin/U-2-Net · https://github.com/ZhengPeng7/BiRefNet
- Deferred models: https://github.com/facebookresearch/sam2 · https://github.com/openai/whisper · https://github.com/SYSTRAN/faster-whisper

**Voice and lip sync**
- VoxCPM2: https://huggingface.co/openbmb/VoxCPM2 · https://github.com/OpenBMB/VoxCPM · https://voxcpm.readthedocs.io/en/latest/ · https://arxiv.org/abs/2606.06928
- Piper: https://github.com/OHF-Voice/piper1-gpl · https://huggingface.co/rhasspy/piper-voices · https://www.gnu.org/licenses/gpl-faq.html
- Rejected or alternative TTS: https://huggingface.co/facebook/mms-tts-khm · https://github.com/myshell-ai/MeloTTS · https://github.com/QwenLM/Qwen3-TTS · https://huggingface.co/coqui/XTTS-v2 · https://github.com/resemble-ai/chatterbox
- Azure voices: https://learn.microsoft.com/en-us/azure/ai-services/speech-service/language-support?tabs=tts
- Lip sync: https://github.com/DanielSWolf/rhubarb-lip-sync

**Media, fonts and hardware**
- FFmpeg: https://ffmpeg.org/download.html · https://ffmpeg.org/legal.html · https://raw.githubusercontent.com/FFmpeg/FFmpeg/master/configure · https://ffmpeg.org/ffmpeg-codecs.html
- FFmpeg builds: https://github.com/BtbN/FFmpeg-Builds
- Patent pools: https://www.via-la.com/licensing-2/avc-h-264/ · https://www.via-la.com/licensing-2/aac/
- OpenH264: https://www.openh264.org/BINARY_LICENSE.txt
- Subtitle rendering: https://github.com/libass/libass
- Fonts: https://raw.githubusercontent.com/rsms/inter/master/LICENSE.txt · https://raw.githubusercontent.com/notofonts/khmer/main/OFL.txt · https://openfontlicense.org/ofl-faq/
- Hardware: https://www.intel.com/content/www/us/en/products/sku/232160/intel-core-i71355u-processor-12m-cache-up-to-5-00-ghz/specifications.html · https://developer.nvidia.com/video-encode-decode-gpu-support-matrix

**Not verified** across this document:
- speed and memory figures on either tier;
- Khmer shaping in PixiJS and in FFmpeg;
- the weights licences of U²-Net and IS-Net;
- the Noto Sans KR package licence page;
- gyan.dev builds;
- the HEVC software royalty rate;
- the Windows HEVC encoder being in the box;
- whether the owner qualifies for Azure Artifact Signing.

## 15. Phase 8: proposed production stack (2026-12-12)

Statuses: **PROPOSED FOR APPROVAL** (evidence supports it; owner approves), **WITH CONDITIONS** (named condition first), **DEFERRED**, **REJECTED**, **INSUFFICIENT EVIDENCE**. Every row stays PROPOSED in the decision log (owner decision 10). Versions are the ones Phase 7 tested; production pins them in [DEPENDENCIES.md](../05-development/DEPENDENCIES.md) after the owner approves each dependency.

| Purpose | Technology (tested version) | Evidence | Status | Licence | Condition, limitation or replacement |
|---|---|---|---|---|---|
| Desktop shell | Electron 45.7.0 | TE-08 | WITH CONDITIONS | MIT | Packaging and Windows untested; re-test PF-14 on upgrade |
| Build | electron-vite 6.0.0, Vite 8.4.2, TypeScript 6.0.3 | Used by every TE | PROPOSED FOR APPROVAL | MIT; Apache-2.0 (TS) | — |
| UI | React 19.3.1, design tokens, Tailwind, Lucide | No screens built | INSUFFICIENT EVIDENCE (low risk) | MIT; ISC (Lucide) | Checked by DEV-055; Tailwind and Lucide versions not yet pinned |
| State and undo | Zustand 5.1.0 + Immer 11.2.14 patches | TE-02, TE-01 | WITH CONDITIONS | MIT | TE-02 thresholds confirmed by the owner (DEV-035, 2026-12-12) |
| Schemas | zod 4.6.7 | TE-02, TE-04, TE-10, contract | PROPOSED FOR APPROVAL | MIT | JSON-schema output changes by version |
| Time base | Integer ticks, 705,600,000/s | TE-01 | PROPOSED FOR APPROVAL | — | Frames at any AI boundary |
| Project storage | JSON + atomic save; no database (DEC-018) | TE-10, contract | WITH CONDITIONS | — | Save-sequence fix; NTFS |
| Renderer | PixiJS 8.23.0, WebGL 2 | TE-03, TE-14 | WITH CONDITIONS | MIT | No `extract` on live nodes; tiers |
| Export transport | Hidden window + `MessageChannelMain`, copied frames | TE-11, Stage G | WITH CONDITIONS | — | DEC-035 |
| Audio | Web Audio, one mix graph | TE-11, Stage G | WITH CONDITIONS | Built in | Acoustic offset NOT_RUN |
| Encoding | FFmpeg **LGPL build**, VideoToolbox (macOS), platform encoders (Windows) | TE-07 used a GPL build only | INSUFFICIENT EVIDENCE | LGPL-2.1+ | DEV-033 and legal review (PQ-16); fallback WebCodecs + muxer, unevaluated |
| Encoding (development only) | Homebrew FFmpeg (GPL), libx264 | TE-07 | REJECTED for shipping | GPL | Measurement only |
| Tests | Vitest 5.1.2, Playwright 1.66.0 | Every TE | PROPOSED FOR APPROVAL | MIT; Apache-2.0 | Windows runs need B-05 |
| Packaging | electron-builder (NSIS; DMG for macOS) | Not run | INSUFFICIENT EVIDENCE | MIT (not re-verified) | DEC-028, DEC-032 |
| AI worker boundary | Python sidecar (stdio JSON-RPC), ONNX Runtime | TE-06 | DEFERRED (no MVP consumer) | — | Returns with a gated feature |
| Local LLM | Ollama 0.40.21 + Qwen3.5 4B | TE-04 FAIL | DEFERRED (AI Director Deferred) | MIT (Ollama, not re-verified); Apache-2.0 | New gate run before return |
| Voice | VoxCPM2, Piper | TE-05 | DEFERRED | VoxCPM2 weights Apache-2.0 with restrictions, code NOT VERIFIED; Piper GPL-3.0 | Listening test and licence clearance |
| Background removal | U²-Net weights | TE-06 | REJECTED for shipping | No weight licence | A model with licensed weights (not researched) |
| Lip sync | Rhubarb 1.14.0 | TE-13 | DEFERRED | MIT | Accuracy NOT_RUN; arm64 signed build |

**Not adopted:** shadcn/ui (not evaluated; the design system's own components are built from the tokens, DESIGN_SYSTEM.md); SQLite (DEC-018).

---

## Change history

| Date | Change |
|---|---|
| 2026-12-11 | Placeholder created in Phase 5 (owner-approved) |
| 2026-12-11 | Written in Phase 5, Stage D, from four research runs |
| 2026-12-11 | Phase 5, Stage J: "(new)" markers removed from §2, because DEC-014, DEC-018, DEC-020, DEC-028 and DEC-029 now exist; the decision range updated |
| 2026-12-12 | Phase 7, Stage I: pointer to the technology decision matrix added before §14; no candidate changed |
| 2026-12-12 | Phase 8: §15 proposed production stack with statuses from Phase 7 evidence |
| 2026-12-12 | TE-02 thresholds confirmed (DEV-035) |
| 2026-12-15 | M8 (DEV-082): §4 note on PixiJS text and the `measureFont` replacement |
| 2026-12-16 | §7.1 added: DEV-033 research on LGPL FFmpeg builds for Windows and macOS (builders, configure, signing, a proposed route and experiments) |
| 2026-12-19 | DEV-141 security review, §6.4 and §2: the VoxCPM2 code licence stays NOT VERIFIED and is a release blocker; the weights' terms are NOT VERIFIED here (line 120 reworded) |
| 2026-12-19 | §7.1: results of the macOS part of experiments 2 and 3 (DEV-033, TESTED): the minimal LGPL build, the six presets, the audio probes, the deployment target and path fixes |
