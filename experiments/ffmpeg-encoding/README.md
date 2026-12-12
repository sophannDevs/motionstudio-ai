# ffmpeg-encoding (TE-07, macOS development part; brief experiment G)

Experimental code. Not production code.

**Hypothesis:** one function can build FFmpeg arguments from a validated export configuration (PROJECT_SCHEMA §7.21). Raw RGBA frames piped to FFmpeg then produce each Must preset at its documented size, frame rate and codecs. Cancel and failure leave no file, and `auto` falls back to software.

**Run:** `cd experiments && pnpm exec vitest run ffmpeg-encoding` (uses `ffmpeg` and `ffprobe` on PATH, or `FFMPEG` and `FFPROBE`). Thresholds: `THRESHOLDS.md`, written before the run and not changed. Raw numbers: `results/te-07-2026-12-12.json`. Encoded files go to the ignored `.out/` folder.

**Files:**
- `src/presets.ts`: configuration schema, the design's presets and size rule, quality table, safe file names, and `buildArgs`.
- `src/export.ts`: the runner. It writes to FFmpeg's input with back-pressure, writes to a temporary file that is renamed only after exit 0, handles cancel and failure, retries `auto` once, redacts the kept error lines, and runs `ffprobe`.
- `src/synth.ts`: synthetic frames and the WAV mix.

## What this build can and cannot show

- **FFmpeg:** the build is Homebrew 9.0.1 with `--enable-gpl`, so it is for **development only**.
- **The licence-compatible encode is BLOCKED.** The approved LGPL build (BtbN 9.1) has no macOS release. A self-built LGPL FFmpeg is not approved.
- **Encoders used here:**
  - "hardware" is `h264_videotoolbox`, Apple's system encoder.
  - "software" is `libx264`, which is GPL and a reference only; it can never ship.
- **Not tested:** the shipping candidates, NVENC, Quick Sync, AMF and `h264_mf`. They are Windows-only (B-05, B-06).

## Result on 2026-12-12 (macOS arm64, Apple M3 Pro): 12 of 12 tests pass, `tsc` clean

| Check | Result | Threshold | Met |
|---|---|---|---|
| 6 Must presets, 10 s each, both encoders (12 files) | every file: MP4, H.264 High, exact size (1920x1080, 1080x1920, 1080x1350), 30/1 fps, 300 frames, yuv420p tagged BT.709 limited range, AAC 48 kHz stereo, 10.000 s | as written | yes |
| Argument builder | arguments are a string array built only from the validated configuration; 7 invalid configurations refused before FFmpeg starts; `shell: false`; names made safe and Windows reserved names refused | as written | yes |
| Cancel after about 1 s | cancelled; 0 files left | 0 files | yes |
| Hardware encoder that cannot start | exit 8; kept lines include "Unknown encoder" and "Encoder not found" with the folder redacted; 0 files | as written | yes |
| `auto` fallback | hardware attempt failed in 53 ms, software completed with 300 frames; result names `software` | as written | yes |

**Export time, 60 s at 1920x1080 and 30 fps** (1,800 frames, including frame generation; recorded only):

| Encoder | Wall time | Faster than real time | Output |
|---|---|---|---|
| `h264_videotoolbox` | 8.8 s | 6.8x | 4,175,813 bytes |
| `libx264` (GPL reference) | 8.0 s | 7.5x | 4,993,602 bytes |

- Generating the 1,800 frames alone took 0.4 s.
- The hardware encoder was not faster here. The RGBA-to-YUV conversion in FFmpeg's `scale` filter runs on the CPU for both encoders, and it is the likely shared cost. NOT VERIFIED: it was not profiled.
- These numbers do not include rendering in a window. TE-11 measures the full path.

**Quality levels at 1920x1080, 10 s** (kbit/s of the whole file, including 192 kbit/s audio; recorded only):

| Level | `h264_videotoolbox` (target = 8 x factor x 0.9 Mbps) | `libx264` (CRF) |
|---|---|---|
| Draft | 431 (target 3.6 M) | 433 (CRF 28) |
| Standard | 514 (target 5.4 M) | 587 (CRF 23) |
| High | 510 (target 7.2 M) | 660 (CRF 20) |
| Maximum | 702 (target 11.52 M) | 807 (CRF 17) |

- The synthetic frames are easy to compress, so VideoToolbox stayed far below its targets, and Standard and High came out the same.
- **The quality mapping is therefore not validated.** It needs real artwork. That is carried into TE-11 and TE-14, which render the demo scene.

## Findings

- **Schema and design disagree on quality levels.** PROJECT_SCHEMA §7.21 lists `draft | standard | high`, but the design has four levels, including Maximum (`design/assets/mock-data/Export.json` `QUAL`). The experiment schema accepts all four. The project schema needs a decision; this experiment does not change it.
- **Colour must be stated in the arguments.** An RGBA encode without colour arguments had no colour tags at all; ffprobe reported no `color_space`, range, primaries or transfer (checked on a 64x64 test encode). Players then have to guess, which risks a colour shift in TE-14. Which matrix FFmpeg uses by default was not checked. The arguments here convert to BT.709 limited range and tag it, and ffprobe confirms the tags.
- **FFmpeg's error lines contain the full output path.** The runner keeps them for the job log, so they are redacted before they are stored. The production job log needs the same rule.
- **VideoToolbox has no constant-quality option in these arguments.** "Quality" is mapped to the design's VBR estimate instead. Whether the Windows hardware encoders can use a quality mode is untested.

## Not covered (so this is PARTIAL_PASS for the macOS development part)

- **The licence-compatible encode (LGPL build):** BLOCKED. There is no macOS build, and self-building is not approved.
- **NVENC, Quick Sync, AMF and `h264_mf`; the minimum tier; a tier export-time threshold:** BLOCKED by B-05 and B-06.
- **Khmer subtitle burn-in:** not run (Could).
- **The quality mapping on real content:** not validated.
- **Pause, and a failure partway through an encode** (for example, a full disk): not run.

## Change history

| Date | Change |
|---|---|
| 2026-12-12 | First run recorded: 12 of 12 pass; PARTIAL_PASS (macOS development part) |
