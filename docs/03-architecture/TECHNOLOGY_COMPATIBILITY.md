# Technology compatibility

How each technology under consideration fits the approved design, the prototype and the production requirements, and what must be proven before it is adopted. Nothing here is a final choice. The decisions stay PROPOSED in the [decision log](../08-decisions/DECISION_LOG.md), and no dependency is installed without approval.

- **Date:** 2026-12-11 · **Branch:** `docs/prototype-assessment`
- **Method:** each technology was checked against what the design package says about it, what the prototype does today, and the requirement it would serve. No package was installed, no model was downloaded, and no network service was used. Version numbers are deliberately not fixed here; they are chosen in the proof of concept, at the versions current then.
- **Related:** [INITIAL_TECHNICAL_RISKS.md](INITIAL_TECHNICAL_RISKS.md) (risks TR-xx, experiments TE-xx) · [SHARED_STATE_ASSESSMENT.md](SHARED_STATE_ASSESSMENT.md) · [PROTOTYPE_ASSESSMENT.md](../02-design/PROTOTYPE_ASSESSMENT.md)

## Classification

| Class | Meaning |
|---|---|
| ALREADY USED | Product code in this repository already depends on it |
| POTENTIALLY COMPATIBLE | Fits the design and requirements; open points are ordinary engineering |
| REQUIRES REFACTORING | Fits, but prototype logic must be restructured to use it |
| REQUIRES TECHNICAL VALIDATION | Fit depends on an experiment: performance, hardware, packaging, licence or language coverage |
| NOT SUITABLE | Conflicts with the design or requirements |
| NOT EVALUATED | Not assessed in this stage |

The repository has no product code yet, so nothing is ALREADY USED. Python and Node.js are used only by the design package's tools (Python 3.12.10 and Node.js v24.22.1 on this machine, standard library only).

## 1. Summary

| ID | Technology | Proposed role | Classification | Experiment |
|---|---|---|---|---|
| T-01 | Electron | Desktop shell (fixed by the brief) | POTENTIALLY COMPATIBLE | TE-08 |
| T-02 | React | User interface | REQUIRES REFACTORING | TE-01 |
| T-03 | TypeScript | Language for app and shared model | REQUIRES REFACTORING | TE-01, TE-02 |
| T-04 | PixiJS | Stage and preview renderer | REQUIRES TECHNICAL VALIDATION | TE-03 |
| T-05 | Zustand | Renderer project store | POTENTIALLY COMPATIBLE | TE-02 |
| T-06 | SQLite | App-level index (not the project file) | REQUIRES TECHNICAL VALIDATION | TE-10 |
| T-07 | Python | AI sidecar processes | REQUIRES TECHNICAL VALIDATION | TE-06 |
| T-08 | FastAPI | Sidecar interface over local HTTP | REQUIRES TECHNICAL VALIDATION | TE-06 |
| T-09 | Ollama | Local LLM runtime | POTENTIALLY COMPATIBLE | TE-04 |
| T-10 | Qwen | Local LLM for planning, AI Director, translation | REQUIRES TECHNICAL VALIDATION | TE-04 |
| T-11 | VoxCPM2 | Primary text-to-speech and cloning | REQUIRES TECHNICAL VALIDATION | TE-05 |
| T-12 | FFmpeg | Encoding and export | POTENTIALLY COMPATIBLE | TE-07 |
| T-13 | Vitest | Unit and acceptance tests | POTENTIALLY COMPATIBLE | TE-01 |
| T-14 | Playwright | End-to-end tests driving Electron | REQUIRES TECHNICAL VALIDATION | TE-08 |

| Class | Count |
|---|---|
| ALREADY USED | 0 |
| POTENTIALLY COMPATIBLE | 5 |
| REQUIRES REFACTORING | 2 |
| REQUIRES TECHNICAL VALIDATION | 7 |
| NOT SUITABLE | 0 |
| NOT EVALUATED | 0 |

## 2. Hardware context

The prototype's hardware panels show a Ryzen 7 7840HS, an RTX 4060 Laptop GPU with 8 GB VRAM and 32 GB RAM. These are **illustrative values, labelled as such** in the prototype (PROTOTYPE_LIMITATIONS §1), not a confirmed target. The real minimum and recommended hardware must be confirmed before the AI experiments, because 8 GB of VRAM shapes several answers below (T-04, T-09 to T-11).

The design runs up to two GPU jobs at once (REQ-01). Several AI models resident together may not fit in 8 GB, so the scheduler may need to admit jobs by memory rather than by slot count alone (TR-04).

## 3. Assessment

### T-01 · Electron — POTENTIALLY COMPATIBLE
- **Design package:** fixed by the original brief (§38); Windows first ([PRODUCTION_HANDOFF_REQUIREMENTS.md](../../design/docs/PRODUCTION_HANDOFF_REQUIREMENTS.md)).
- **Prototype today:** standard HTML, CSS and JavaScript that renders without errors in headless Chromium (V-03: 77 of 77 states). Electron's renderer is Chromium. The prototype uses no Node or desktop API; every desktop action (folder pickers, opening files, saving) is simulated, so each needs a typed preload API.
- **Open points:** packaging tool; custom title bar and in-window menu bar (CMP-21); security baseline (DEC-001); bundling sidecars and FFmpeg.
- **Validate (TE-08):** scaffold with context isolation, sandbox and a content security policy; package on Windows 11; confirm fonts load offline.

### T-02 · React — REQUIRES REFACTORING
- **Design package:** target stack; component names come from the design system map.
- **Prototype today:** each artboard is one class with `state`, `setState` and `componentDidMount`, which is close to a React class component. But the templates use `{{holes}}`, `sc-if` and `sc-for`, so they must be rewritten as JSX. And the components are monolithic: the editor is 1,345 lines with 116 state keys and 270 handlers in one class.
- **Refactoring needed:** split each screen into components (the 37 inventory groups), move document state to the store, and port logic as plain TypeScript modules ([COMPONENT_REUSE_MATRIX.md](../02-design/COMPONENT_REUSE_MATRIX.md) §5).
- **Validate (TE-01):** port the editor's evaluation, history and split logic and render one screen; measure the effort.

### T-03 · TypeScript — REQUIRES REFACTORING
- **Design package:** target stack; MOCK_DATA_SPEC §4 gives the data model as TypeScript-style types.
- **Prototype today:** untyped JavaScript. The §4 model leaves 9 types undefined (DG-03) and two status sets disagree (DG-04).
- **Refactoring needed:** schemas (for example zod) with inferred types in a shared module; the undefined types defined; one status set.
- **Validate (TE-02):** the fixture generated from the demo data validates against the schemas.

### T-04 · PixiJS — REQUIRES TECHNICAL VALIDATION
- **Design package:** REQ-07 asks for "a renderer independent of the UI (WebGL2/Canvas via PixiJS or similar)" at project resolution and fps, with ½ and ¼ preview, and under 50 ms per scrubbed frame.
- **Prototype today:** the stage is DOM and SVG evaluated at the playhead; characters are procedural SVG figures; the cutout is an SVG mask.
- **Questions:**
  - Can text, including Khmer and Korean shaping, render correctly through the renderer's text path?
  - Do SVG-like vector characters, masks and blur effects translate to WebGL?
  - Does scrubbing stay under 50 ms on the demo project and on one 10× larger?
  - Can the same renderer produce export frames identical to the preview (REQ-11)?
  - How does it behave while AI jobs use the GPU?
- **Validate (TE-03):** render the demo scene (13 layers, 59 clips) with PixiJS and with a DOM/Canvas 2D baseline; compare scrub latency, text quality and frame parity.

### T-05 · Zustand — POTENTIALLY COMPATIBLE
- **Design package:** REQ-01 names "Zustand or Redux Toolkit in the renderer, backed by the main process for persistence".
- **Prototype today:** per-screen component state. The state kinds separate cleanly (SHARED_STATE_ASSESSMENT §3).
- **Open points:** undo through Immer patches (DEC-002); selector discipline in the editor; how the engine reads the store.
- **Validate (TE-02):** edit and undo latency at 10× scale while seven job kinds push progress.

### T-06 · SQLite — REQUIRES TECHNICAL VALIDATION
- **Design package:** not mentioned. REQ-10 specifies a project folder with a project file and media, which SQLite is not needed for.
- **Possible role:** an app-level index: recent projects for Home, the model registry, task history, cloud usage records.
- **Questions:** is it needed at all, or do JSON files suffice? A native module must be rebuilt for each Electron version and packaged.
- **Validate (TE-10):** compare JSON files and SQLite for the app index during the persistence experiment. Adopt only if JSON falls short.

### T-07 · Python — REQUIRES TECHNICAL VALIDATION
- **Design package:** REQ-08 and REQ-09 name runtimes that are mostly Python: rembg/U²-Net, BiRefNet, SAM 2, MediaPipe Pose, Whisper, VoxCPM2.
- **Repository today:** used only by the design tools (standard library).
- **Questions:**
  - How is a GPU-enabled Python environment shipped and updated? It is likely to be gigabytes.
  - How does the Electron main process start, supervise, cancel and restart sidecars?
  - Is there one sidecar, or one per model family?
- **Validate (TE-06):** package one sidecar (background removal), launch it from the main process, cancel a job, and measure installer size and cold start.

### T-08 · FastAPI — REQUIRES TECHNICAL VALIDATION
- **Design package:** not mentioned. REQ-08 asks for "sidecar processes with a stable IPC contract".
- **Option:** an HTTP interface on the loopback address, with streamed progress.
- **Alternatives:** JSON-RPC over standard input and output, or named pipes. These need no open port.
- **Security if HTTP is chosen:** bind to 127.0.0.1 only, use a random port and a per-session token, and reject cross-origin requests.
- **Validate (TE-06):** implement the same small contract (start, progress, cancel, result, error) both ways and compare robustness, cancellation and security.

### T-09 · Ollama — POTENTIALLY COMPATIBLE
- **Design package:** REQ-08 names Ollama for Qwen2.5 7B and 14B (planning and the AI Director). The Models screen lists it.
- **Fit:** a local HTTP API with model management and structured (JSON) output, which matches the AI Director's operation schema (INTERACTION_SPEC §6 production note).
- **Open points:** does the app install and manage Ollama, or require it? Port conflicts with an existing install. Keeping VRAM free for other jobs.
- **Validate (TE-04):** needs approval to download a model. Generate AI Director plans for the demo prompts and check them against the operation schema; measure latency and VRAM.

### T-10 · Qwen (Qwen2.5 7B / 14B) — REQUIRES TECHNICAL VALIDATION
- **Design package:** Qwen2.5 7B is the default for planning, the AI Director and subtitle translation; 14B is offered but shown as not installed.
- **Questions:**
  - **Fit on the target GPU (estimate, to be measured):** a 7B model at 4-bit quantisation should fit in 8 GB VRAM. A 14B model is unlikely to fit alongside anything else.
  - **Quality:** reliable structured output for the operation schema; translation quality into Khmer and Korean.
  - **Model choice:** newer model generations may exist by the time of the experiment.
- **Validate (TE-04).**

### T-11 · VoxCPM2 — REQUIRES TECHNICAL VALIDATION
- **Design package:** REQ-09 names VoxCPM2 as the primary TTS, with Piper as a fast fallback. The demo data configures the Khmer voice (Sophea) and the Korean voice (Jiwoo) on VoxCPM2 (`Voice.dc.html:351`).
- **Not verified in this stage:**
  - language coverage, especially **Khmer**;
  - emotion, speed, pitch and pause control;
  - voice cloning quality;
  - licence terms for distribution and cloned voices;
  - VRAM use and speed on the target GPU.
- **Consequence if Khmer is not supported:** the design's Khmer voice needs another engine, which changes REQ-09's plan.
- **Validate (TE-05):** needs approval to download models. Synthesise the demo lines in English, Khmer and Korean; review the licence.

### T-12 · FFmpeg — POTENTIALLY COMPATIBLE
- **Design package:** REQ-11 specifies a bundled FFmpeg with hardware encoders (NVENC, QSV, AMF) and a software fallback.
- **Fit:** every format and codec in Export's table (INTERACTION_SPEC §10) maps to a standard FFmpeg encoder or muxer:
  - H.264 and H.265 (software or hardware);
  - ProRes 422 and 4444;
  - VP9, including alpha;
  - AV1;
  - GIF through a palette;
  - PNG sequence;
  - PCM WAV;
  - MP3.
- **Open points:**
  - **Licensing:** builds that include GPL encoders (for example x264 and x265) are GPL. An LGPL build excludes them and relies on hardware or other encoders.
  - Binary size.
  - Burning in Khmer subtitles needs proper text shaping and the bundled fonts.
- **Validate (TE-07):** encode the demo's presets with an LGPL build and a GPL build; test NVENC; burn in Khmer subtitles; record the licence obligations.

### T-13 · Vitest — POTENTIALLY COMPATIBLE
- **Design package:** not mentioned; proposed in DEC-004.
- **Evidence:** this assessment ran the prototype's own logic headlessly. The harness fired 761 handlers and the 19 scenarios checked behaviour. The same logic as TypeScript modules is straightforward to unit-test, and the scenarios become test cases. Vitest is Vite-native, which suits the proposed electron-vite build.
- **Validate (TE-01):** the ported keyframe, history and split logic passes the scenario checks under Vitest.

### T-14 · Playwright — REQUIRES TECHNICAL VALIDATION
- **Design package:** not mentioned; proposed in DEC-004 for screen-level acceptance tests.
- **Fit:** Playwright can drive Electron, but that support is marked experimental. The package's `capture.js` already drives headless Chrome for screenshots, so screenshot comparison with `design/screenshots/` is a natural use.
- **Validate (TE-08):**
  - launch the development and packaged app on Windows;
  - compare one screen with its design screenshot;
  - run a timer-driven service deterministically.

## 4. Other stack items

These were not in the list to assess but belong to the proposed stack (DEC-001):

| Item | Note |
|---|---|
| Tailwind CSS | Colours come from the token CSS variables. Other scales are hand-copied from DESIGN_SYSTEM §3–5 (DG-01) |
| Lucide icons | Icon mapping to `design/assets/icons/` is part of REQ-12 |
| Fonts | Inter, Noto Sans Khmer and Noto Sans KR must be bundled. All 16 artboards load Google Fonts today (V-06) |
| Schema validation (e.g. zod) | Validates IPC messages and the project file (DEC-001, DEC-002) |

---

## Change history

| Date | Change |
|---|---|
| 2026-12-11 | Created during the prototype assessment |
