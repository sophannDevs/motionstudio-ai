# Stage G integrated demonstration: thresholds (written before any demo code ran, 2026-12-12)

**Machine:** macOS arm64, Apple M3 Pro, 18 GiB; neither POC_PLAN tier (B-05, B-06). Not a new experiment ID: the brief's §27 demonstration, built from the existing experiments.

**One document flows through every step,** and the MP4 is rendered from the **reopened** project:
create (TE-10 folder) → import assets with SHA-256 → build with commands (TE-01 `History`) → apply a **fixture** plan through TE-04's `validate()` → refuse an invalid plan → edit one key, undo, redo → save (TE-10 atomic write) → reopen → preview (shown window) → export (TE-11 port, TE-07 arguments, TE-11 offline mix) → verify.

**Scenario (fixed here):** 15 s, 1920 × 1080, 30 fps, 450 frames.
- Layers, back to front: background; Mia with a mouth child layer; Alex with a mouth child layer; two audio layers. Art: the TE-03 fixture images (`bg`, `alex`, `mia`) and seven purpose-made mouth images, one per design mouth shape.
- Mia appears on the right (opacity 0 → 1, 1.0–1.5 s, x 1570). Alex appears on the left (opacity 0 → 1, 0–0.5 s, x 350).
- Alex moves toward the centre (x 350 → 820, 2.0–4.0 s): this step comes from the fixture plan.
- Edit: the 4.0 s key of Alex's x is changed from 820 to 760, undone, redone (final 760).
- Camera: zoom 1.00 → 1.20 and x 0 → 40, 3.0–14.0 s.
- Dialogue: `LINES0` line 1 (Alex) at 4.5 s and line 2 (Mia) at 8.5 s, using the TE-05 VoxCPM2 takes `voxcpm-mps-en-01` and `-02` (48 kHz). Pan Alex −0.3, Mia +0.3.
- Lip sync (optional part): the TE-13 Rhubarb cues of those takes, mapped 9 → 7 (CHARACTER_ENGINE §5.2), as hold keys on each mouth layer; `metadata.soundFile` is discarded.

**Labels:** the plan is a **fixture**, not AI output (TE-04 FAILED). The voices are real local VoxCPM2 takes with unrated quality and no chosen speaker voice. Rigging is BLOCKED (DEV-006): parent and child layers are not rigging. Background removal is not integrated (TE-06 evaluated it alone). FFmpeg is the Homebrew GPL development build. The components used are PARTIAL_PASS (macOS), not PASS.

| §28 check | Measurement | Threshold |
|---|---|---|
| Project creation | folder created; 2 + 7 images and 2 WAVs imported with SHA-256 | all files present, hashes recorded |
| Fixture plan and invalid plan | TE-04 `validate()` on an adapter of the demo project | fixture plan valid and applied as one undo step; an invalid plan (unknown layer, off-grid time) refused with the document unchanged (deep-equal) |
| Layers independent, transforms editable | evaluate at 5.0 s before and after the edit | Alex's x changes 820 → 760; every other layer and the camera identical; undo restores 820, redo 760 |
| Save and reopen | atomic save, then open | the reopened document deep-equals the saved one; reopening a copy with one WAV deleted reports that asset missing, without a crash |
| Preview reproducible | 6 sampled frames: shown preview window against hidden export window; random-order against sequential rendering | byte-identical |
| Export completes | port export, VideoToolbox, k = 4 | exit 0; the MP4 exists; a cancelled export leaves 0 files |
| Media properties | ffprobe | 1920 × 1080, 30/1, 450 video frames, H.264; AAC 48 kHz stereo; duration 15.0 s ± 0.05 s |
| Animation matches the timeline | 6 sampled MP4 frames (including one after the edit) against a direct render of the reopened document | each ≥ 35 dB PSNR (TE-14's threshold), and the best match among frames n − 1, n, n + 1 is n |
| Dialogue in sync | cross-correlation of the MP4's decoded audio with the offline mix | lag within ±1 frame (33.3 ms); value recorded |
| Mouth follows the cues (optional part) | evaluated mouth shape at 10 sampled ticks against the mapped cue list | all equal |
| Failures handled safely | invalid plan, missing asset, cancelled export | as above |
