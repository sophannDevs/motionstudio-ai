# Stage G: integrated demonstration (brief §27)

**Status: all 11 checks in `THRESHOLDS.md` met (macOS); the demonstration as a whole is PARTIAL_PASS.** The steps run end to end on one document, and the MP4 is rendered from the reopened project. It is not a full pass because the parts it is built from are PARTIAL_PASS, the plan is a fixture (TE-04 FAILED), and the voices have not been rated. This is not a new experiment ID.

**Machine:** macOS arm64, Apple M3 Pro, 18 GiB; neither POC_PLAN tier (B-05, B-06). Electron 45.7.0, PixiJS 8.23.0, Vite 8.4.2, FFmpeg 9.0.1 (the Homebrew GPL build, for development only), VideoToolbox H.264.

## What it shows, and what it does not

| Part | Source | Label |
|---|---|---|
| Project folder, import with SHA-256, atomic save, reopen, missing-asset report | TE-10 `projectio.ts` (unchanged) | PARTIAL_PASS component |
| Named undo steps | TE-01 `History` (unchanged) | PARTIAL_PASS component |
| Plan check | TE-04 `validate()` on an adapter of the demo project | **The plan is a fixture written by the runner, not model output** |
| Evaluation | TE-01 `evaluate()` | |
| Rendering | TE-03 Pixi scene pattern; shown preview window and hidden export window, same bundle | |
| Export | TE-11 port protocol (k = 4, acks), TE-07 `buildArgs`, TE-11 `buildMixGraph` offline | |
| Voices | TE-05 VoxCPM2 takes `voxcpm-mps-en-01` and `-02` | quality not rated; no speaker voice chosen |
| Lip sync (optional part) | TE-13 Rhubarb cues, mapped 9 → 7 | accuracy not measured (DEV-009) |
| Characters | TE-03 fixture art; mouths are child layers | **parent and child layers are not rigging** (DEV-006 BLOCKED) |
| Background removal | — | not integrated (TE-06 tested it on its own) |

## Run

```
cd experiments
node node_modules/vite/bin/vite.js build --config demo/vite.core.config.ts
node node_modules/vite/bin/vite.js build --config demo/vite.config.ts
cd demo && node ../node_modules/electron/cli.js src/main.mjs
```

Needs the TE-05 takes in `../voice/audio/`, the TE-13 cues in `../lipsync/out/`, and `ffmpeg` and `ffprobe` on the PATH. The run deletes and rewrites `out/` (the project folder, mouth images, MP4, mix), which Git ignores, and writes `results/stage-g-2026-12-12.json`. A run took about 14 s.

**Files:**
- `src/doc.ts`: the demo document and its extension schema;
- `src/core.ts`: Node side: create, import, commands, plans, edit, save and reopen;
- `renderer/main.ts`: drawing, frame read-back, mix, export transport;
- `src/main.mjs`: the runner, windows, export and verification.

## Results

| Check | Threshold | Result |
|---|---|---|
| Project creation | all files present, hashes recorded | 10 images (3 fixture images and 7 mouth images) and 2 WAVs imported, 12 SHA-256 records. The threshold's "2 + 7 images" is a miscount: there are 3 fixture images (`bg`, `alex`, `mia`) |
| Fixture plan and invalid plan | fixture valid, applied as one undo step; invalid refused, document unchanged | Fixture valid, no reasons, one undo step. Invalid plan refused with two reasons: "unknown layer dragon" and "time 1411200007 is not on the frame grid". Document unchanged (deep-equal) |
| Layers independent | Alex x 820 → 760; everything else identical; undo 820, redo 760 | 820 → 760; other layers and camera identical at 5.0 s; undo 820; redo 760 |
| Save and reopen | deep-equal; a missing WAV is reported without a crash | Deep-equal (save 18.6 ms, open 1.7 ms). A copy with `voice-mia` deleted opened and reported `["voice-mia"]` |
| Preview reproducible | byte-identical | 6 of 6 frames (8, 40, 75, 150, 255, 400) gave the same SHA-256 in the preview and export windows, and in random and sequential order |
| Export completes | exit 0, MP4 exists; cancel leaves 0 files | Exit 0, 1.85 MB, 3.6 s wall time for 450 frames. Cancelled after 60 frames: 0 files left |
| Media properties | 1920 × 1080, 30/1, 450 frames, H.264; AAC 48 kHz stereo; 15.0 s ± 0.05 | H.264 High, 1920 × 1080, 30/1, 450 frames counted, yuv420p BT.709; AAC 48 kHz, 2 channels; 15.000 s |
| Animation matches the timeline | each ≥ 35 dB, best match at n | PSNR 44.66–45.96 dB; the best match was n for 6 of 6 frames. **The margin is thin where motion is slow:** frame 400 is 45.85 dB against 45.83 and 45.76 for its neighbours, and frame 150 is 45.96 against 45.68 |
| Dialogue in sync | lag within ±33.3 ms | Lag 0 samples (0 ms) between the offline mix and the MP4's decoded audio, correlation 0.9998 (4.4–12.2 s) |
| Mouth follows the cues | 10 of 10 equal | 10 of 10 equal; the samples include the shapes `AI`, `E` and `rest` |
| Failures handled safely | as above | Invalid plan, missing asset and cancelled export are all handled as above |

**Added after the thresholds were set (recorded, no threshold):** the lag check compares the mix with the MP4, so it would not catch a clip placed at the wrong time. The runner therefore also finds where each voice starts in the MP4 (amplitude over 0.02, adjusted for the pan) and compares that with the clip start plus the take's own leading silence. Alex starts 0 ms from 4.5129 s; Mia starts −0.1 ms from 8.5259 s.

Looked at by eye: frame 40 shows Mia fading in, frame 150 shows Alex at the edited position, and frame 200 shows Alex's mouth open. This was not compared against the approved design (the demo uses fixture art, not the design's characters).

## Findings for Phase 8

1. **The TE-10 project file cannot hold this scene on its own.** It has no camera track, no pivot, no parent link and no swap (mouth) track. They were kept in a validated `demo-extensions.json` next to `project.json`, saved with the same atomic write. PROJECT_SCHEMA needs these fields in the one document of record, so that a single save covers everything.
2. **The TE-04 planner's project shape differs from the saved project** (layer kinds camera, character, object and background against image, text and audio; clips as start and duration against start and end ticks). An adapter was needed, and the camera only exists in the adapter. The two shapes should become one.
3. **Clip lengths from audio are exact in ticks:** at 48 kHz one sample is 14,700 ticks, so the clip end is the sample count × 14,700, with no rounding.
4. **Rhubarb's times (10 ms) fit the tick grid exactly** (7,056,000 ticks), but they are not on the frame grid. The mouth keys hold between frames, and the frame shows the key at or before its tick.

## Not covered

- Windows and Linux; the two POC_PLAN machine tiers.
- AI plan generation (TE-04 FAILED; a fixture stands in for it).
- Voice and lip-sync quality (PQ-09, D-05, DEV-009); rigging (DEV-006); background removal in the pipeline.
- Live playback with audio in the preview window (TE-11 measured the playback clock separately).
- The UI: the demo has no editor screens and was not compared with `design/screenshots/`.

## Change history

| Date | Change |
|---|---|
| 2026-12-12 | Created with the first complete run |
