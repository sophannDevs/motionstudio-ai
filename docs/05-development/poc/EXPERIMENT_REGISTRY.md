# Experiment registry (Phase 7)

The running status of each proof-of-concept experiment, with evidence. Scope, questions and pass criteria stay in [../POC_PLAN.md](../POC_PLAN.md); this file records only what has actually been run. An experiment not listed as run is NOT_RUN.

- **Status:** TESTED for the rows below; every other TE row is PLANNED in POC_PLAN.
- **Responsible role:** Technical program manager · **Approver:** project owner · **Date:** 2026-12-12
- **Readers:** the owner and whoever writes the PoC report.
- **Related:** [POC_EXECUTION_PLAN.md](POC_EXECUTION_PLAN.md) · [ENVIRONMENT_ASSESSMENT.md](ENVIRONMENT_ASSESSMENT.md)

**Machine for every result below:** macOS arm64, Apple M3 Pro, 18 GiB. It is neither POC_PLAN tier (B-05, B-06). Branch `poc/technical-poc`; Wave 1, TE-03 and TE-07 committed locally; later results not yet committed.

| ID | Brief | Status | What ran | Not covered | Evidence |
|---|---|---|---|---|---|
| TE-01 | E (part) | IN_PROGRESS; experiment E part is PARTIAL_PASS | Integer-tick time base, bezier easing, keyframe evaluator, parent-child and camera. 28 of 28 tests pass; random, reverse and repeated seeks equal sequential evaluation | The 19 prototype scenarios, history, split logic, clip rules, cut-out parts, scale benchmark | `experiments/animation-engine/README.md`; run `cd experiments && pnpm test` |
| TE-08 | A | PARTIAL_PASS | Electron 45.7.0 app driven by Playwright; secure web preferences, restricted preload, validated IPC, grants, CSP, navigation and network blocks. 24 of 24 tests pass; a negative control made 5 tests fail as expected. Launch to ready median 333 ms, idle 398 MB (informational, no thresholds set) | Packaging (electron-builder not approved), Windows, native dialog, symlinks and junctions, IPC_SPEC §13 list | `experiments/desktop-foundation/README.md`, `results/te-08-2026-12-12.json` |
| TE-02 | B | PARTIAL_PASS | Zustand + Immer patch store, zod schema, six selector views, AI-plan transaction, asset delete with undo. 36 of 36 tests pass. At 10x (130 layers, 590 clips, 6 views, 7 job reports): edit p95 0.07 ms, undo p95 0.07 ms, save work median 1.0 ms (serial re-run), all within the **proposed, owner-unconfirmed** thresholds (16 ms, 16 ms, 100 ms). Keyed maps were not faster than arrays; `randomUUID` works in Electron 45.7.0 | React rendering, worker validation (AA-03), real screens, minimum tier, prototype data; PERF-08 numbers not owner-agreed | `experiments/shared-state/README.md`, `THRESHOLDS.md`, `results/te-02-2026-12-12.json` |
| TE-03 | D | PARTIAL_PASS (macOS part) | PixiJS 8.23.0 (WebGL 2 on ANGLE Metal) in a sandboxed Electron renderer with strict CSP; 13-layer scene with English, Khmer and Korean text. 9 of 9 tests pass after the text-crop fix. Scrub worst 0.6 ms at 1920x1080 (threshold 50 ms); playback 450 frames, 0 dropped at half resolution; 0 missing glyphs; Khmer cluster shaped (automatic signal); hit test, resize and context loss (difference 0) pass. The first run's context-loss failure came from `extract` turning a node into a render group (cause found in TE-14). PixiJS was 50 to 100 times faster than Canvas 2D at 100 to 2,000 sprites | Native review of the Khmer and Korean text (D-05 listeners not named), Windows and tiers (B-05, B-06), 60 Hz display, long-session memory, real artwork | `experiments/scene-rendering/README.md`, `THRESHOLDS.md`, `results/te-03-2026-12-12.json` |
| TE-07 | G | PARTIAL_PASS (macOS development part) | Argument builder from a validated export configuration; raw RGBA piped to FFmpeg; temporary output renamed after exit 0. 12 of 12 tests pass. All 6 Must presets encode with `h264_videotoolbox` and with `libx264` (GPL reference) at the exact size, 30 fps, 300 frames, H.264 High, AAC; cancel and a failing encoder leave 0 files; `auto` falls back to software. 60 s 1080p exports in 8.8 s (VideoToolbox) and 8.0 s (x264). Findings: schema has 3 quality levels, design has 4; colour tags must be set explicitly; error lines must be redacted | The licence-compatible LGPL encode (no macOS build; BLOCKED), NVENC, Quick Sync, AMF and `h264_mf` (B-05, B-06), quality mapping on real artwork, subtitle burn-in, pause | `experiments/ffmpeg-encoding/README.md`, `THRESHOLDS.md`, `results/te-07-2026-12-12.json` |
| TE-14 | H, P (parity) | PARTIAL_PASS (macOS part) | The TE-03 scene in a shown preview window and a hidden export window, same bundle. 4 of 4 tests pass. 12 sampled frames identical between windows (difference 0); after H.264 encoding (x264 CRF 20 as GPL reference, VideoToolbox High) every sampled frame is 40.75 dB PSNR or better (threshold 35, runner's proposal) and no frame is shifted; most of the loss is 4:2:0 colour conversion (42.8 to 43.9 dB with no codec). Finding: in PixiJS 8.23.0, `extract` on one node leaves it a render group and changes the scene; `disableRenderGroup()` restores it exactly | Tiers and Windows (B-05, B-06), LGPL encoder (BLOCKED), real artwork and long ranges, production transport and audio (TE-11) | `experiments/render-parity/README.md`, `THRESHOLDS.md`, `results/te-14-2026-12-12.json` |
| TE-10 | C | PARTIAL_PASS (macOS part) | Atomic writes with backup, recovery snapshots, safe parse, migration, missing media and relink. 25 of 25 tests pass. 50 of 50 forced kills recovered with 0 corrupt files; a moved folder opened with 0 missing media; proposed size cap 10 MiB (10.9 MB opened in 415.858 ms). Finding: §4.1 leaves `project.json` briefly absent between the two renames; open recovers from `.bak` | NTFS and antivirus (B-05), power loss, renderer crash, lock file, import format matrix | `experiments/project-persistence/README.md`, `results/` |

Statuses used: PLANNED, READY, IN_PROGRESS, PASS, PARTIAL_PASS, FAIL, BLOCKED, NOT_RUN, DEFERRED. PARTIAL_PASS is not a pass.

## Change history

| Date | Change |
|---|---|
| 2026-12-12 | Created with TE-01 (part) and TE-08 results |
| 2026-12-12 | Added TE-02 (PARTIAL_PASS) |
| 2026-12-12 | Added TE-10 (macOS part); TE-02 numbers updated to the serial re-run |
| 2026-12-12 | Added TE-03 (macOS part, PARTIAL_PASS); corrected the commit note under the machine line |
| 2026-12-12 | Added TE-07 (macOS development part, PARTIAL_PASS) |
| 2026-12-12 | Added TE-14 (macOS part, PARTIAL_PASS); TE-03 updated to 9 of 9 after its cause was found |
