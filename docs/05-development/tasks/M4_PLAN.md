# Plan · M4 Audio and export

- **Status:** APPROVED by the owner, 2026-12-13 ("Approve M4 as recommended": option A, DEV-071 and DEV-091, the DEV-061 waiver, DEC-044 for the development FFmpeg, DQ-22 queue behind, presets of another aspect disabled, speed changes pitch, DD-18, commits on this branch) · **Date:** 2026-12-13 · **Branch:** `feat/req-11-audio-export` (from `main` at `5c29380`)
- **Records:** [DEV-048](DEV-048.md), [DEV-049](DEV-049.md), [DEV-110](DEV-110.md) (M4 subset). Proposed new IDs: DEV-071 and DEV-091 (see "Needs approval").
- **Brief:** "M4 Audio and export". ROADMAP §6 maps it to MS-05 (audio), MS-01 (EXPORT-01) and MS-07.
- **Context loaded:**
  - ROADMAP §6; TASKS.md §5 (DEV-047 to DEV-051, DEV-070, DEV-090, DEV-110).
  - FEATURES ASSET-02, AUDIO-01 to AUDIO-03, TIME-06, STORY-01, SYS-07, EXPORT-01 to EXPORT-05, TASK-01 to TASK-03, with their criteria (§8).
  - AUDIO_ENGINE §2 to §6 and §9; EXPORT_ENGINE §1 to §8; ASSET_ENGINE §2 and §8; API_SPEC §2.2, §4.1 and §4.2; SCREEN_SPECIFICATIONS SCR-09 to SCR-11.
  - The screenshots `design/screenshots/1440x900/10-preview.png`, `11-export.png`, `export-manager.png` and `audiotext-audio-editor.png`.
  - The [M3 report](../../M3_TIMELINE_ANIMATION_REPORT.md) §8 to §10 and DEC-043's consequences.
  - POC results: [POC_READINESS_REPORT.md](../../POC_READINESS_REPORT.md) §17 and §25 (TE-07, TE-11, TE-14 macOS parts).
  - Project schema v1 (`app/src/shared/schema/project.ts`). It already has audio assets, audio tracks (mute, solo, lock, gain, pan), audio clips (trim, gain, fades) and export presets. `projectRules.ts` checks that audio clips do not overlap on a track and stay inside their source; it does not check that they end inside the project.
  - FFmpeg on this machine: `ffmpeg version 9.0.1`, from Homebrew. Its build configuration includes `--enable-gpl --enable-libx264 --enable-videotoolbox`, and it has the encoders `h264_videotoolbox` and `aac` (`ffmpeg -buildconf`, `ffmpeg -encoders`, 2026-12-13).

## Readiness

**READY WITH CONDITIONS.** M3 is merged (`5c29380`). DEV-046 and the M3 part of DEV-047 are Done. The conditions are under "Needs approval".

## Conflicts found (not resolved here)

1. **The remaining work has no open record.** DEV-047 (the audio clock), DEV-070 (ASSET-02) and DEV-090 (TIME-06, AUDIO-01 to AUDIO-03, STORY-01, SYS-07, TIME-01 AC3) were COMPLETED for their earlier parts, and COMPLETED is final (TASK_LIFECYCLE). New IDs are proposed below.
2. **DEV-110 cannot start under the harness.** It depends on DEV-061, the MS-02 exit, which has not started (as DEV-090 did in M3).
3. **The only FFmpeg available is GPL.** The Homebrew build includes x264. ROADMAP §6 allows a development build for EXPORT-01; the shippable LGPL build is DEV-033, a release gate. M4 would use only `h264_videotoolbox` and `aac`, never x264, and never bundle this binary.
4. **No LGPL software H.264 encoder on macOS.** EXPORT-01 AC2 asks for an export on the minimum tier with the software encoder. VideoToolbox is the platform encoder; whether its software path counts is for the owner and DEV-033.
5. **Another session's branch overlaps.** The local branch `feat/req-09-khmer-tts` (not pushed, not merged; made from an M1-era commit) adds a VoxCPM2 sidecar supervisor (`app/src/main/supervisor/voxcpm.ts`), 70 lines in `project.ts`, voice IPC channels and a Voiceover screen. M4 adds the FFmpeg runner and audio clip code. If both continue, they will conflict in the schema and the supervisor. Voice generation is not in the MVP unless its gate passes (ROADMAP §6).
6. **The M3 follow-up is still open.** The M3 plan proposed text layers, motion presets, scene editing (STORY-01) and the Preview screen before M4. Only the Preview screen is in option A below.

## Scope

**Option A (recommended): audio and MP4 export.**
1. **Audio import (ASSET-02), new DEV-071:**
   - import WAV, MP3, Ogg Vorbis and FLAC (ASSET_ENGINE §2), probed with ffprobe in a separate process; anything else is refused by name;
   - waveform peaks cached in `cache/peaks/`;
   - preview playback in the Library;
   - AAC in M4A only if decoding is confirmed in Electron (ASSET_ENGINE §2, Should).
2. **Audio playback and clips (AUDIO-01, AUDIO-02, TIME-01 AC3), new DEV-091:**
   - one `buildMixGraph` for live and offline (AUDIO_ENGINE §3): clip gain, track gain and pan, mute and solo;
   - audio tracks on the timeline, with waveforms; clips can be moved, trimmed, split and deleted, and their gain set; the rules of DEC-043 for clips apply;
   - the audio clock leads playback (AUDIO_ENGINE §4). The `Clock` interface grows to carry output latency and a start time (DEC-043, Consequences). Playback is silent at fast and reverse speeds (owner, M3);
   - an "Add to timeline" for audio assets in the Library.
3. **Preview screen (TIME-06), new DEV-091:** stage and transport, quality Full, ½ and ¼, the range shown and looped, safe areas, and an Export check tab (EXPORT-05).
4. **Task service (TASK-01), DEV-048:** one queue in main; the statuses of DD-04 (DQ-03), progress 0 to 1, cancel, and errors that keep their text and a fix route. The task popover in the editor shows it.
5. **MP4 export (EXPORT-01), DEV-049:**
   - a hidden export window that loads every texture first, then renders each frame of the range through the same evaluator and renderer;
   - `readPixels` and a "frame ready" wait in the `StageRenderer` (ANIMATION_ENGINE §6);
   - frames go to FFmpeg over the frame port with back-pressure (DEC-035);
   - the offline mix (same `buildMixGraph`) is written as a WAV in staging;
   - FFmpeg encodes H.264 with VideoToolbox and AAC, to a temporary name that is renamed on a clean exit.
6. **Export range and checks (EXPORT-03, EXPORT-05; EXPORT-04 AC1), DEV-110 subset:**
   - the whole project, one scene, or the in/out range, corrected with a message;
   - the pre-export check of EXPORT_ENGINE §2: missing media blocks, placeholders warn, empty range blocks, bad file name blocks, no encoder blocks;
   - cancel removes the partial file; a failure shows the encoder's error (redacted) and Retry.
7. **Export dialog (reduced, DD-18):** the platform presets at the project's aspect, file name and folder (with a grant), quality, the check result, Cancel and "Export now".

**A follow-up milestone, M4b** (planned after M4) would cover:
- the Export Manager and queue (EXPORT-04, Must), presets and estimates (EXPORT-02), TASK-02, TASK-03;
- the mixer (AUDIO-03, Should), STORY-01 and SYS-07 (Should);
- text layers and motion presets from the M3 follow-up.

**Option B: all of M4 as the roadmap lists it.** Option A plus the Export Manager, EXPORT-02, TASK-02, TASK-03, AUDIO-03, STORY-01 and SYS-07. It is roughly twice option A.

## Reduced Preview and Export layout (DD-18, if approved)

- **Preview (`10-preview.png`):** the stage, scrub bar and transport, the quality list, the range, safe areas, and an aside with the Export check tab. Left out: review notes (Could), the workflow bar.
- **Export (`11-export.png`):** a modal with the platform presets, file name, Save to, quality, a preview frame and the check result. MOV, WebM, GIF, PNG, WAV, MP3, H.265 and transparency are shown disabled with a reason (EXPORT_ENGINE §1). Left out: Advanced encoding, "Add to queue", the estimates, the Export Manager tab (M4b).
- **Audio on the timeline (`08-main-editor.png`):** audio tracks under the visual tracks, with mute, solo, lock and waveforms. The Audio & Text screen (`audiotext-audio-editor.png`) is M4b.

## Security

M4 adds the app's first child processes, its first new IPC channels since M1, and writes outside the project folder. Each follows SECURITY.md and API_SPEC §2.2:
- **Tool runner:** FFmpeg and ffprobe only, by absolute path from a fixed table (DEC-044, below); argument arrays built by one function from the export configuration, never from user text; no shell; a minimal environment; the job's staging folder as working folder; the whole process tree ended on cancel or quit.
- **FFmpeg input:** the protocol allow-list of DEC-035 (SR-43, SR-45).
- **Probing:** ffprobe output parsed as JSON and validated with a schema; a file it cannot read is refused.
- **IPC:** new channels for the task service, export pre-flight and start, the export window's frame port and audio peaks, each with a strict schema (SR-14). The export window gets only the export channels.
- **Output:** the folder comes from a grant (IPC-53); the file is written to a temporary name and renamed; an existing file is never overwritten without a choice; full paths are redacted from FFmpeg errors before they are stored.
- **No network:** the outbound-request check of M1 (DEV-050) is extended to the export window.

## Not in M4 (option A)

- The Export Manager, the queue screen, pause and reorder (EXPORT-04 rest, M4b).
- EXPORT-02 presets beyond the project's aspect, estimates, hardware-to-software fallback (M4b).
- TASK-02, TASK-03, AUDIO-03, STORY-01, SYS-07 (M4b).
- The Audio & Text screen; fades and speed (Should).
- Characters (MS-06), voice generation (gated).
- The LGPL FFmpeg build (DEV-033), Windows (B-05) and the Intel tier (B-06).

## Acceptance criteria expected to stay PARTIAL

- **EXPORT-01 AC2** (software encoder on the minimum tier): no LGPL software encoder; needs DEV-033 and B-06.
- **AUDIO-01 AC1** (±1 frame) is measured in the app's own capture; the acoustic offset at the speaker is not measured (POC §25).
- **TIME-03 AC3** and **EXPORT-01** on Windows need B-05 and B-06.
- **EXPORT-04 AC2** and **TASK-03** (the same values in three views) need the Export Manager and Task center (M4b).
- **ASSET-02** for AAC in M4A, if Electron cannot decode it.

## Files to change

- **`app/src/main/`:** `tools/` (new: the tool table, runner, FFmpeg arguments, ffprobe parsing), `tasks/` (new: the task service), `export/` (new: export window, staging, output rename), asset import for audio, IPC handlers.
- **`app/src/shared/`:** `audio/` (new: the mix rules, decibels, peaks), schema additions for IPC payloads, commands for audio tracks and clips, the project rule that audio clips end inside the project.
- **`app/src/renderer/`:** `audio/` (new: the mix graph, decoding, the audio clock), `playback/` (the clock interface), `stage/` (`readPixels`, frame ready), `features/preview/` and `features/export/` (new), the export window entry, timeline audio tracks, the Library's audio cards.
- **`app/test/` and `app/e2e/`:** mix rules on synthetic buffers, live equals offline, FFmpeg arguments, ffprobe parsing, the task service, an e2e export that checks the MP4 with ffprobe (size, fps, duration, audio stream) and a click-and-flash sync check, cancel leaving no file.
- **Docs:** task records, evidence, TASKS.md, DEC-044, DD-18, an M4 report, SECURITY §3, notes on DEC-022 and DEC-043.

## Dependencies to install

None from npm. WAV writing, peaks and the mix are written from AUDIO_ENGINE; the reference code in `experiments/ffmpeg-encoding/` and `experiments/export-transport/` is refactored, not copied (DEC-038). **The Homebrew FFmpeg already on this machine is used for development** (see "Needs approval"); nothing is downloaded.

## Risks

- **Size.** Audio, a new window, child processes and a new screen. Each step is committed separately, so a stop leaves a working app.
- **Export speed.** The POC sent 128.5 fps to VideoToolbox without rendering; with rendering in the window it is not measured.
- **Audio sync** depends on `getOutputTimestamp()` in Electron 45, which is not verified (AUDIO_ENGINE §4).
- **The voice branch** (conflict 5).

## Verification

| Check | Command |
|---|---|
| Type check, import rules, unit and component tests | `pnpm -C app check` |
| Build and desktop tests | `pnpm -C app build && pnpm -C app test:e2e` |
| Exported file | `ffprobe` on the e2e output: H.264 and AAC streams, project size and fps, duration of the range |
| Dependencies | `pnpm -C app audit --prod` |
| Task records and completion | `validate_task.py` on each record; `check_completion.py` |
| Docs and design baseline | `python3 tools/docs/check_docs.py`; `python3 design/tools/verify/verify_package.py --no-write` |
| Design | Compare with `10-preview.png`, `11-export.png` and `08-main-editor.png` |

## Needs approval

1. **Scope:** option A (recommended) or option B.
2. **Records:**
   - new IDs DEV-071 (ASSET-02, the rest of DEV-070) and DEV-091 (the M4 part of MS-05: AUDIO-01, AUDIO-02, TIME-01 AC3, TIME-06 and the audio clock), added to TASKS.md;
   - waive DEV-061 as a dependency of DEV-110 and DEV-091, and DEV-051 (MS-01 exit) where it applies, for these parts only.
3. **Development FFmpeg (DEC-044, PROPOSED):** in development builds only, the app looks for `ffmpeg` and `ffprobe` in a fixed list of absolute paths (`/opt/homebrew/bin`, `/usr/local/bin`) **[A]**. A packaged build looks only in its own resources, finds nothing until DEV-033, and the pre-export check blocks with "No H.264 encoder is available". Only `h264_videotoolbox` and `aac` are used; the binary is never bundled or committed.
4. **DQ-22,** "Export now" while another export runs. Recommended: it queues behind (EXPORT_ENGINE §5). With option A there is one export at a time.
5. **Presets whose aspect differs from the project.** Recommended: shown disabled with the reason "Needs reframing, available in a later version" (EXPORT_ENGINE §1).
6. **Speed changes pitch** (AUDIO_ENGINE §10). Recommended: yes in the MVP; speed itself is Should and not in option A.
7. **Reduced Preview and Export layout** as above, recorded as DD-18 in `design/docs/`.
8. **Commits** on `feat/req-11-audio-export` after each step, then a push and pull request when M4 is ready. Nothing has been committed yet.

## Change history

| Date | Change |
|---|---|
| 2026-12-13 | Created (M4, Stage A) |
| 2026-12-13 | Approved by the owner as recommended (option A) |
| 2026-12-13 | Implementation ready for approval (M4 report) |
| 2026-12-13 | M4 approved by the owner |
