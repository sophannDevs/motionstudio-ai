# TE-14 thresholds (written before any run, 2026-12-12)

**Machine:** macOS M3 Pro only; neither POC_PLAN tier.

**Setup:**
- **Scene:** the TE-03 renderer and scene (13 layers, three scripts).
- **Two windows run the same bundle:** a shown "preview" window, like the editor, and a hidden "export" window (`show: false`), like EXPORT_ENGINE §3.
- **Frames compared:** 12 sampled ticks.
- **Encoding:** the TE-07 argument builder and runner, on the Homebrew development FFmpeg.
- **"Codec tolerance" has no number in the requirements** (REQ-07 AC2, EXPORT_ENGINE §8). The figures below are the runner's proposal and are labelled that way.

| Check | Workload | Threshold | Source |
|---|---|---|---|
| Window parity | same ticks, read from each window's canvas (`gl.readPixels`), RGBA | at most 1 per channel on every pixel | REQ-07 AC2, AA-13; tolerance is the runner's proposal |
| Readback path | in the export window, canvas readback against `extract.pixels` with a 1920x1080 frame | recorded only; decides which path export should use | EXPORT_ENGINE §3 step 3 |
| Through the codec | export-window frames 0–149 (5 s) encoded with `libx264` CRF 20 (High; GPL reference) and `h264_videotoolbox` (High), decoded as BT.709 limited range to RGB, compared with the preview frame at the same index | every sampled frame at least 35 dB PSNR (runner's proposal); 150 frames decoded | REQ-07 AC2, EXPORT_ENGINE §8 |
| No frame shift | the same decoded frames | for each sampled frame whose neighbours differ, decoded frame n is closer to preview frame n than to n-1 or n+1 | ANIMATION_ENGINE §11 (seek equals play) |
| Conversion baseline | RGBA to 4:2:0 BT.709 limited range and back, no codec | recorded only; separates colour conversion and chroma subsampling from codec loss | — |
| Text-extract side effect (TE-03 finding) | `extract.canvas({ target: textNode })`, then the same frame read again | recorded only: does the frame change, and does it change the canvas readback | TE-03 README |
