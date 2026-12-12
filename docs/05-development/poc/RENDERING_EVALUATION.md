# Rendering and export evaluation (Phase 7)

How the rendering path did from end to end: evaluation, stage rendering, preview-against-export parity, frame transport and encoding. The numbers are in the linked READMEs and [BENCHMARK_RESULTS.md](BENCHMARK_RESULTS.md).

- **Status:** TESTED on macOS M3 Pro; each part is PARTIAL_PASS in the [registry](EXPERIMENT_REGISTRY.md).
- **Responsible role:** Technical program manager · **Approver:** project owner · **Date:** 2026-12-12
- **Readers:** Phase 8 architects.
- **Related:** [../../04-engines/ANIMATION_ENGINE.md](../../04-engines/ANIMATION_ENGINE.md) · [../../04-engines/EXPORT_ENGINE.md](../../04-engines/EXPORT_ENGINE.md) · DEC-008, DEC-013, DEC-021, DEC-029

## 1. The path

| Step | Experiment | Result on macOS |
|---|---|---|
| Keyframe evaluation in integer ticks | TE-01 | Pure, order-independent: random, reverse and repeated seeks equal sequential evaluation. 500 layers take 0.86 ms per frame |
| Stage rendering, PixiJS on WebGL 2 (ANGLE Metal) | TE-03 | Scrub worst 0.6 ms at 1080p (threshold 50 ms). 450-frame playback with 0 dropped. Khmer and Korean glyphs present. Context loss recovered. 50–100× faster than Canvas 2D at 100–2,000 sprites |
| Preview window against hidden export window | TE-14, Stage G | Byte-identical frames (12 of 12 in TE-14; 6 of 6 in Stage G) |
| Frame transport to FFmpeg | TE-11 | `MessageChannelMain` port with acks, k frames in flight, 128.5 fps at k = 4 (80–131 fps for k = 1 to 8) to VideoToolbox. Read-back is the bottleneck |
| Encoding | TE-07 | All six Must presets correct with VideoToolbox and with libx264 (GPL reference) |
| Encoded against rendered | TE-14, Stage G | 40.75 dB PSNR or better after H.264, mostly from 4:2:0 colour conversion. No frame shifted |

## 2. Findings that matter for Phase 8

- **Do not call PixiJS `extract` on a live node.** In 8.23.0 it leaves the node a render group and changes later frames. `disableRenderGroup()` restores it (TE-14).
- **Copy frames; do not transfer them.** A transferred ArrayBuffer reaches `MessagePortMain` as null in Electron 45.7.0 (PF-14).
- **Set colour tags explicitly** (BT.709 limited range) and redact FFmpeg error lines (TE-07).
- **The schema has three quality levels; the design has four** (TE-07; PROJECT_SCHEMA against Export).
- **Text crop:** TE-03's first run cropped text. The fix and its cause are in the [scene-rendering README](../../../experiments/scene-rendering/README.md).

## 3. Not evaluated

- **The licence-compatible encoder** (LGPL FFmpeg; Windows hardware encoders): BLOCKED (PF-10).
- **Tier hardware:**
  - 60 Hz displays;
  - real artwork;
  - long timelines;
  - long-session GPU memory.
- **Native review of Khmer and Korean text rendering** (D-05).

## Change history

| Date | Change |
|---|---|
| 2026-12-12 | Created at Phase 7 Stage I |
