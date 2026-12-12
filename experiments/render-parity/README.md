# render-parity (TE-14, macOS part; brief experiments H and P, parity part)

Experimental code. Not production code.

**Hypothesis:** the export shows exactly what the preview shows (REQ-07 AC2, AA-13). The same tick drawn by the editor's renderer and by a hidden export window gives the same pixels. After H.264 encoding, every frame differs only by codec loss, and no frame is shifted.

**Run:** `cd experiments && pnpm exec vitest run render-parity`. Thresholds: `THRESHOLDS.md`, written before the run and not changed. Raw numbers: `results/te-14-2026-12-12.json`.

**What runs:**
- **Renderer:** the TE-03 renderer and scene, built once. The TE-03 main opens a shown preview window and, with `POC_EXPORT_WINDOW=1`, a hidden export window running the same bundle.
- **Readback:** frames are read with `gl.readPixels` straight after the render, or through `extract.pixels` with a 1920x1080 frame.
- **Encoding:** the TE-07 runner and arguments, on the Homebrew development FFmpeg.
- **Transport:** in this harness, frames reach FFmpeg through Playwright, as base64. That is not the production transport; TE-11 measures the real one.

## Result on 2026-12-12 (macOS arm64, Apple M3 Pro): 4 of 4 tests pass, `tsc` clean

The export window was confirmed hidden (`isVisible()` false).

| Check | Result | Threshold | Met |
|---|---|---|---|
| Window parity, 12 sampled frames | identical: maximum difference 0 on every channel of every frame | at most 1 per channel | yes |
| Through the codec, `libx264` CRF 20 (GPL reference) | 150 of 150 frames decoded; sampled frames 40.75 to 43.04 dB PSNR | at least 35 dB on every sampled frame | yes |
| Through the codec, `h264_videotoolbox` (High) | 150 of 150 frames decoded; sampled frames 41.71 to 42.83 dB PSNR | at least 35 dB on every sampled frame | yes |
| No frame shift | for all 12 sampled frames and both encoders, decoded frame n is closest to preview frame n. Its PSNR is about 41–43 dB, against about 33–36 dB for n-1 and n+1 | closest to its own index | yes |

**Recorded only:**
- **Readback path:** in the export window, canvas readback and `extract.pixels` (with frame) differ by at most 1 per channel (PSNR 85.8 to 107 dB), so either path works.
- **Conversion baseline:** RGBA to 4:2:0 BT.709 limited range and back, with no codec, gives 42.8 to 43.9 dB. Most of the difference after encoding therefore comes from colour conversion and chroma subsampling, not from the codec. The largest single-pixel differences (up to 167) sit on sharp coloured edges such as text and shape outlines, where 4:2:0 halves the colour resolution: 0.4 to 0.9 % of channels differ by more than 8.
- **Time:** exporting 150 frames through this harness took about 23 s per encoder. The parts were not timed separately. In TE-07 the encoder alone took about 1.4 s for 300 frames, so most of these 23 s is render, readback and the base64 transport through Playwright.

## Finding: `extract` on one node turns it into a render group (cause of the TE-03 failure)

- **Observed in PixiJS 8.23.0:** after `renderer.extract.pixels({ target: node })` on one text layer, the node's `isRenderGroup` changes from false to true and its group transform resets to identity. The same frame read again then differs by up to 211 per channel (25.06 dB).
- **Fix:** calling `node.disableRenderGroup()` afterwards brings the frame back exactly (difference 0).
- **For production:** export must read the whole frame, from the canvas or from `extract` on the stage with a frame; never extract a single scene node. Any feature that does extract a node, such as thumbnails or a layer crop, must restore the render-group state, or work on a copy of the node.
- **Not checked:** whether this is a reported PixiJS bug, or how it behaves on other PixiJS versions.

## Not covered (so this is PARTIAL_PASS)

- **The tiers and Windows** (B-05, B-06). The licence-compatible encoder is BLOCKED (see TE-07).
- **Real artwork and a long range:** the scene is the TE-03 fixture, and only 150 frames are exported.
- **Production transport, audio and sync:** the MessagePort path, WebCodecs, audio and sync are TE-11.
- **Quality levels other than High.**

## Change history

| Date | Change |
|---|---|
| 2026-12-12 | First run recorded: 4 of 4 pass; render-group finding; PARTIAL_PASS |
