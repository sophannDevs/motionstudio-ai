# Dependencies

The packages, runtimes, binaries and models the proof of concept and the MVP would use, with the experiment that needs each and the approval it is waiting for. **Nothing here is approved or installed.**

- **Status:** PROPOSED. Written in Phase 5, Stage G.
- **Responsible role:** System Architect · **Approver:** project owner · **Date:** 2026-12-11
- **Readers:** the owner, who approves installs and downloads per experiment.
- **Related:** [TECH_STACK.md](../03-architecture/TECH_STACK.md) (research, sources and reasons) · [POC_PLAN.md](POC_PLAN.md) · [CODING_STANDARDS.md](CODING_STANDARDS.md) §13 · [LICENSES.md](../06-quality/LICENSES.md) · [INITIAL_TECHNICAL_RISKS.md](../03-architecture/INITIAL_TECHNICAL_RISKS.md) §5 (B-01, B-02)

## 1. How to use this list

- **Approval is per experiment.** The owner approves the rows an experiment needs before it runs (B-01 for packages, B-02 for models, runtimes and binaries). The approval date and the exact pinned version are then filled in, and the row's status becomes Approved.
- **Versions are candidates.** They are the latest published versions on 2026-12-11, taken from [TECH_STACK.md](../03-architecture/TECH_STACK.md) §2 and §6, which cites the sources. They are pinned exactly when approved, and the lockfile is committed (CODING_STANDARDS §13). "Not researched" means TECH_STACK gives no version; nothing was filled in from memory.
- **Licences** are as TECH_STACK records them. Model weights are checked separately from code, and anything marked NV or as a legal question is re-read at the source before approval ([LICENSES.md](../06-quality/LICENSES.md)).
- **"Needed by" follows [POC_PLAN.md](POC_PLAN.md) §4,** so it lists every experiment whose questions need the item. It differs from TECH_STACK §2's "Validated by" column in one place: Tailwind CSS, lucide-react and React Router are assigned to TE-08 here, because the TE-01 logic port has no user interface, while TE-08 builds and compares a screen.
- **Production use** needs a second approval when production starts: approving a package for an experiment does not approve it for the app.
- **Excluded technologies** (GSAP, non-commercial models and voices, GPL encoders, unmaintained FFmpeg wrappers) are listed with reasons in [TECH_STACK.md](../03-architecture/TECH_STACK.md) §12 and must not be installed.

## 2. Node packages (B-01)

| Package | T-ID | Purpose | Candidate version | Licence | Needed by | Status | Approved | Pinned |
|---|---|---|---|---|---|---|---|---|
| Electron | T-01 | Desktop shell; also the runtime for checks that must run in its Chromium | 45.7.0 | MIT | TE-02, TE-03, TE-08, TE-10, TE-11, TE-12, TE-14 | Approved 2026-12-12 (Wave 1); installed in the ignored experiments workspace | Owner, 2026-12-12 (M0 plan) | 45.7.0 in `app/package.json` |
| Vite | T-15 | Build tool | 8.4.2 | MIT | TE-08 | Approved 2026-12-12 (Wave 1); installed in the ignored experiments workspace | Owner, 2026-12-12 (M0 plan) | 8.4.2 in `app/package.json` |
| electron-vite | T-15 | Electron build integration | 6.0.0 | MIT | TE-08 | Approved 2026-12-12 (Wave 1); installed in the ignored experiments workspace | Owner, 2026-12-12 (M0 plan) | 6.0.0 in `app/package.json` |
| electron-builder | T-16 | Windows packaging (NSIS) | 26.18.0 | MIT | TE-08; DEV-150 | Approved 2026-12-16 (M9 plan); installed in `app/` as a development dependency. It brings `@electron/fuses` 1.8.0 and `@electron/asar` 3.4.1 with it | Owner, 2026-12-16 (M9 plan) | 26.18.0 in `app/package.json` |
| React | T-02 | User interface | 19.3.1 | MIT | TE-01, TE-08 | Approved 2026-12-12 (Wave 1); installed in the ignored experiments workspace | Owner, 2026-12-12 (M0 plan) | 19.3.1 in `app/package.json` |
| TypeScript | T-03 | Language, pinned to 6.0.x | 6.0.3 | Apache-2.0 | TE-01 and every code experiment | Approved 2026-12-12 (Wave 1); installed in the ignored experiments workspace | Owner, 2026-12-12 (M0 plan) | 6.0.3 in `app/package.json` |
| Tailwind CSS | T-17 | Styling | 4.3.5 | MIT | TE-08 | Not approved | Owner, 2026-12-12 (M0 plan) | 4.3.5 in `app/package.json` |
| lucide-react | T-21 | Icons | 1.90.0 | ISC | TE-08 | Not approved | Owner, 2026-12-12 (M0 plan) | 1.90.0 in `app/package.json` |
| React Router | T-20 | Routing (hash or memory history) | 8.5.4 | MIT | TE-08 | Not approved | Owner, 2026-12-12 (M0 plan) | 8.5.4 in `app/package.json` |
| Zustand | T-05 | Store | 5.1.0 | MIT | TE-02 | Approved 2026-12-12 (Wave 1); installed in the ignored experiments workspace | Owner, 2026-12-12 (M0 plan) | 5.1.0 in `app/package.json` |
| Immer | T-18 | Patches for undo | 11.2.14 | MIT | TE-02 | Approved 2026-12-12 (Wave 1); installed in the ignored experiments workspace. Approved for `app/` by the owner, 2026-12-12 (M1 plan); pinned in `app/package.json`; licence MIT read from the registry | — | — |
| zod | T-19 | Schemas and validation | 4.6.7 | MIT | TE-02, TE-04, TE-08 | Approved 2026-12-12 (Wave 1); installed in the ignored experiments workspace | Owner, 2026-12-12 (M0 plan) | 4.6.7 in `app/package.json` |
| PixiJS | T-04 | Stage renderer | 8.23.0 | MIT | TE-03, TE-11, TE-12, TE-14 | Approved 2026-12-12 (Wave 2); installed in the ignored experiments workspace. Approved for `app/` by the owner, 2026-12-13 (M2 plan); pinned in `app/package.json`; licence MIT read from the installed package; its bundled agent skill is not approved | — | — |
| @fontsource Inter, Noto Sans Khmer, Noto Sans KR | T-27 | Bundled fonts | 5.3.1, 5.3.1, 5.3.2 | OFL 1.1 | TE-03 | Approved 2026-12-12 (Wave 2); installed in the ignored experiments workspace | Owner, 2026-12-12 (M0 plan) | 5.3.1, 5.3.1, 5.3.2 in `app/package.json` |
| Vitest | T-13 | Unit and logic tests | 5.1.2 | MIT | TE-01, TE-02 and others | Approved 2026-12-12 (Wave 1); installed in the ignored experiments workspace | Owner, 2026-12-12 (M0 plan) | 5.1.2 in `app/package.json` |
| Playwright | T-14 | End-to-end tests (Electron support experimental) | 1.66.0 | Apache-2.0 | TE-08 | Approved 2026-12-12 (Wave 1); installed in the ignored experiments workspace | Owner, 2026-12-12 (M0 plan) | 1.66.0 (`playwright` package, run by Vitest) in `app/package.json` |
| @tailwindcss/vite | T-17 | Tailwind's Vite plugin | 4.3.5 | MIT | M0 | Installed in `app/` | Owner, 2026-12-12 (M0 plan) | 4.3.5 |
| @vitejs/plugin-react | — | React support in Vite | 6.3.1 | MIT | M0 | Installed in `app/` | Owner, 2026-12-12 (M0 plan: React and test support) | 6.3.1 |
| @testing-library/react, @testing-library/dom | — | Component tests | 16.3.3, 10.4.2 | MIT | M0 | Installed in `app/`. The DOM package is the peer that the React package needs; the plan did not list it by name | Owner, 2026-12-12 (M0 plan: test support) | 16.3.3, 10.4.2 |
| jsdom | — | DOM for component tests | 31.2.0 | MIT | M0 | Installed in `app/` | Owner, 2026-12-12 (M0 plan) | 31.2.0 |
| @types/react, @types/react-dom, @types/node | — | Type definitions | 19.3.3, 19.3.0, 26.6.12 | MIT | M0 | Installed in `app/`. `@types/node` was not listed in the plan by name; it is needed for main-process types | Owner, 2026-12-12 (M0 plan; `@types/node` to confirm) | 19.3.3, 19.3.0, 26.6.12 |
| A linter (for example typescript-eslint) and a formatter | — | Code style ([CODING_STANDARDS.md](CODING_STANDARDS.md)) | Not researched | Not researched | TE-08 | Not approved; to be researched | — | — |

**Alternatives kept for comparison, not installed unless an experiment needs them:** Electron Forge instead of electron-builder, and TanStack Router instead of React Router ([TECH_STACK.md](../03-architecture/TECH_STACK.md) §11).

## 3. Python packages (B-01; Should features)

| Package | T-ID | Purpose | Candidate version | Licence | Needed by | Status | Approved | Pinned |
|---|---|---|---|---|---|---|---|---|
| FastAPI | T-08 | Loopback HTTP transport, compared with stdio | 0.167.0 | MIT | TE-06 | Approved 2026-12-12 (Wave 3); installed 2026-12-12 in an ignored uv environment for TE-06 (`experiments/sidecar/requirements.lock.txt`) | — | — |
| uvicorn | T-08 | ASGI server that FastAPI needs to serve HTTP | 0.56.0 | BSD-3-Clause (PyPI, accessed 2026-12-12) | TE-06 | Approved 2026-12-12 by the owner for TE-06; installed in the same environment | — | — |
| ONNX Runtime (CPU; CUDA on the recommended tier) | T-22 | Inference for background removal | 1.32.0 | MIT | TE-06 | Approved 2026-12-12 (Wave 3); 1.32.0 installed 2026-12-12 for TE-06, used with `CPUExecutionProvider` only (the wheel also ships Azure and CoreML providers) | — | — |
| voxcpm | T-11 | VoxCPM2 voice engine | 2.0.3 | Apache-2.0 | TE-05 | Approved 2026-12-12 (Wave 3); dependency tree (149 packages) shown to the owner and installed 2026-12-12 in an ignored uv environment for TE-05, pinned in `experiments/voice/requirements-voxcpm.lock.txt` | — | — |
| piper-tts | T-25 | English voice on the minimum tier | 1.9.0 | **GPL-3.0-or-later**; evaluation only until PQ-18 is answered | TE-05 | Approved 2026-12-12 (Wave 3); 1.9.0 installed 2026-12-12 in an ignored uv environment for TE-05 (1.9.1 exists, not used); evaluation only | — | — |
| A packager (PyInstaller, python-build-standalone or uv) | — | Shipping a sidecar | Not researched | PyInstaller GPL-2.0-or-later with an exception; python-build-standalone MPL-2.0; uv MIT or Apache-2.0 | TE-06 | Not approved; chosen in TE-06 | — | — |

## 4. Runtimes, binaries and models (B-02)

Downloads, some of them large. Sizes are as TECH_STACK records them.

| Item | T-ID | Purpose | Candidate version | Licence | Size noted | Needed by | Status |
|---|---|---|---|---|---|---|---|
| Python | T-07 | Sidecar runtime | 3.13 or 3.14 (3.15.3 is current); VoxCPM2 needs a version below 3.13 | PSF-2.0 | Embeddable package 13.1 MB | TE-05, TE-06 | Approved 2026-12-12 (Wave 3); 3.12.14 and 3.13.15 installed 2026-12-12 through `uv` (which also adds `python3.12` and `python3.13` to the user's `~/.local/bin`): 3.12 for VoxCPM2 and 3.13 for sidecars, through `uv` (python-build-standalone, MPL-2.0), in ignored virtual environments; this Mac already has Homebrew Python 3.15.2 |
| electron-builder's build tools: 7-Zip, NSIS 3.0.4.1 and nsis-resources 3.4.1 | T-16 | Building the NSIS installer. Downloaded by electron-builder on the first `pnpm package:win` from the `electron-builder-binaries` releases on GitHub and kept in its cache; winCodeSign is fetched only when signing is configured | As electron-builder 26.18.0 pins them | Not read (DEV-150 research) | Not recorded | DEV-150 | Covered by the electron-builder approval (owner, 2026-12-16, M9 plan); downloaded 2026-12-16 |
| FFmpeg, LGPL shared build | T-12 | Encoding and probing | 9.1 (BtbN lgpl-shared, which is LGPL v3; or a self-built LGPL 2.1) | LGPL; v3 obligations need legal review (PQ-16) | Zip 79.0 MiB | TE-07, TE-10, TE-11, TE-12 | Approved 2026-12-12 (Wave 2), not downloaded: BtbN publishes Linux and Windows builds only, none for macOS (https://github.com/BtbN/FFmpeg-Builds/releases, accessed 2026-12-12), so a licence-compatible encode on this Mac is BLOCKED. **2026-12-16 (DEV-033 research):** still no BtbN macOS build; BtbN's lgpl builds are LGPL v3 and also contain OpenH264, opencore-amr and gmp; the n9.1 lgpl-shared zip in release `autobuild-2026-12-15-12-47` is 78.8 MiB ([TECH_STACK.md](../03-architecture/TECH_STACK.md) §7.1). The proposed shippable build is self-built (next row) |
| FFmpeg 9.1 source tarball, signed (`ffmpeg-9.1.tar.xz` and its `.asc`) | T-12 | A self-built minimal LGPL 2.1+ shared build for each platform (DEV-033, DEC-029 note of 2026-12-16) | 9.1 | LGPL 2.1 or later, as configured without version3, GPL or non-free parts | Not recorded | DEV-033 experiments (TECH_STACK §7.1) | Not approved. The build toolchain is not chosen: MSYS2 MinGW-w64, MSVC or a Linux cross-compile for Windows; Xcode tools for macOS |
| FFmpeg, GPL build | T-12 | Reference comparison in TE-07 only; never shipped | 9.1 | GPL | Not recorded | TE-07 | Not approved |
| Ollama | T-09 | Local LLM runtime | 0.40.21 | MIT | Installer 2.03 GB; zip 1.74 GB | TE-04 | Approved 2026-12-12 (Wave 3); installed 2026-12-12 through Homebrew (not set to start at login); Homebrew formula `ollama` 0.40.21, MIT (checked with `brew info`, 2026-12-12); distribution is PQ-17 |
| llama.cpp | T-23 | Alternative LLM runtime | b13171 | MIT | Not recorded | TE-04 (if Ollama fails) | Not approved |
| Qwen3.5 4B (2B and 9B variants) | T-10 | AI Director model | Feb 2026 release | Apache-2.0 | 4B about 3.3–4.0 GB; 9B about 6.6–7.6 GB | TE-04 | 4B approved 2026-12-12 (Wave 3) and pulled 2026-12-12 as `qwen3.5:4b-q4_K_M` (ID `d8b0f5e9760c`; `ollama show --license` gives Apache License 2.0), 3.3 GB (https://ollama.com/library/qwen3.5/tags, accessed 2026-12-12); licence apache-2.0 on the model card (https://huggingface.co/Qwen/Qwen3.5-4B, accessed 2026-12-12); 2B and 9B not approved |
| Gemma 4 E4B; Phi-4-mini | — | Models compared with Qwen3.5 in TE-04 | Not researched | Apache-2.0; MIT | Not recorded | TE-04 | Not approved |
| U²-Net (u2netp), IS-Net, BiRefNet (and lite) | T-24 | Background removal | — | Code Apache-2.0 or MIT; **weights partly NV** | U²-Net 176 MB; u2netp 4.7 MB | TE-06 | U²-Net and u2netp approved 2026-12-12 (Wave 3) after a licence check; the check found **no documented licence for the weights** (repo code Apache-2.0; training data DUTS "all rights reserved", http://saliencydetection.net/duts/, accessed 2026-12-12), so the owner approved them for **local evaluation only, not for redistribution**. Downloaded 2026-12-12 from rembg's release `v0.0.0` (u2net.onnx 175,997,641 bytes, SHA-256 `8d10d2f3bb75ae3b6d527c77944fc5e7dcd94b29809d47a739a7a728a912b491`; u2netp.onnx 4,574,861 bytes, SHA-256 `309c8469258dda742793dce0ebea8e6dd393174f89934733ecc8b14c76f4ddd8`); IS-Net and BiRefNet not approved |
| VoxCPM2 weights | T-11 | Voice, recommended tier | 2B parameters | Apache-2.0 | About 4.96 GB | TE-05 | Approved 2026-12-12 (Wave 3); downloaded 2026-12-12 at revision `7936080b41163874f38610f46f438e2c0757f9fd` (4,960,731,830 bytes per the Hub listing), into an ignored folder |
| Piper voices (commercially cleared English only) | T-25 | Voice, minimum tier | Not chosen | Per voice; `lessac`, `ryan`, `hfc_*` and `kss` are excluded | Not recorded | TE-05 | One commercially cleared English voice approved 2026-12-12 (Wave 3); `en_US-ljspeech-high` chosen and downloaded 2026-12-12 (model card: public domain, https://huggingface.co/rhasspy/piper-voices/raw/main/en/en_US/ljspeech/high/MODEL_CARD, accessed 2026-12-12) |
| MeloTTS Korean | — | Korean voice candidate, minimum tier | Not researched | MIT; training-data licence NV | Not recorded | TE-05 | Not approved |
| Rhubarb Lip Sync | T-26 | Lip-sync cues | 1.14.0 | MIT, with bundled notices (MIT, BSD, Boost; `LICENSE.md` in the zip, read 2026-12-12) | Windows zip 87.4 MB; macOS zip 86,870,942 bytes | TE-13 | Approved 2026-12-12 by the owner for evaluation; macOS zip downloaded 2026-12-12 into an ignored folder (SHA-256 `f991deacac6c973a14a4431a16a58b842f436531e120cfaea142c87c0d3ab4c5`; none published). The macOS binary is x86_64 and unsigned and runs through Rosetta 2 |
| OpenVINO execution provider | — | Intel GPU inference, experiment only | Not researched | Not researched | 75.8 MB | TE-06 (optional) | Not approved |

## 5. Tools that are not installed

These need no install, or are already decided elsewhere:
- **Context7** is a hosted MCP service used for library documentation (DEC-011); nothing is installed locally.
- **The repository's own scripts** (`tools/docs/check_docs.py`, `design/tools/verify/verify_package.py`) use only the Python standard library.

---

## Change history

| Date | Change |
|---|---|
| 2026-12-11 | Placeholder created in Phase 5 (owner-approved) |
| 2026-12-11 | Written in Phase 5, Stage G: Node and Python packages, runtimes, binaries and models, each with its candidate version from TECH_STACK, licence, the experiment that needs it, and approval status |
| 2026-12-12 | Phase 7, Wave 1: the owner approved Electron, Vite (as peer of electron-vite and Vitest), electron-vite, React (with react-dom), TypeScript, Zustand, Immer, zod, Vitest and Playwright, plus @types/react 19.3.3 and @types/node 26.6.12 (type definitions, not licence-checked); installed in the git-ignored `experiments/` workspace at the versions listed. Nothing else is approved |
| 2026-12-12 | Phase 7, Wave 2: the owner approved PixiJS 8.23.0, the three @fontsource font packages and the BtbN LGPL FFmpeg 9.1 build. PixiJS and the fonts are installed in the ignored experiments workspace; the FFmpeg build was not downloaded because BtbN has no macOS build |
| 2026-12-12 | Phase 7, Wave 3: the owner approved the required set: Ollama, Qwen3.5 4B, Python 3.12 and 3.13 through uv, voxcpm and the VoxCPM2 weights, piper-tts with one cleared English voice (evaluation only), FastAPI, ONNX Runtime (CPU), and the U²-Net and u2netp weights after a licence check. Optional models (Qwen3.5 2B and 9B, Gemma 4 E4B, Phi-4-mini, MeloTTS Korean, IS-Net, BiRefNet), llama.cpp and the packager are not approved |
| 2026-12-12 | Ollama 0.40.21 and `qwen3.5:4b-q4_K_M` installed for TE-04 |
| 2026-12-12 | voxcpm 2.0.3, piper-tts 1.9.0, Python 3.12 and 3.13, the VoxCPM2 weights and the `en_US-ljspeech-high` Piper voice installed for TE-05 |
| 2026-12-12 | FastAPI, uvicorn (newly approved) and ONNX Runtime installed for TE-06; U²-Net and u2netp downloaded for evaluation only (no documented weights licence) |
| 2026-12-12 | Rhubarb Lip Sync 1.14.0 approved and downloaded for TE-13 (evaluation) |
| 2026-12-12 | M0 (Phase 9): the M0 packages approved by the owner and pinned in `app/package.json` (licences read from the installed packages); support packages added. Immer, PixiJS, electron-builder and the linter are not installed |
| 2026-12-12 | M1 (Phase 9): Immer 11.2.14 approved by the owner and pinned in `app/` |
| 2026-12-13 | M2 (Phase 9): PixiJS 8.23.0 approved by the owner and pinned in `app/` |
| 2026-12-16 | M9 (DEV-150): electron-builder 26.18.0 approved by the owner and pinned in `app/`; §4 row for the build tools it downloads |
| 2026-12-16 | DEV-033 research: the FFmpeg LGPL row updated (BtbN v3 contents, 78.8 MiB); a row for the FFmpeg 9.1 source tarball added, not approved |
