# TE-03 thresholds (written before any run, 2026-12-12)

| Measure | Workload | Threshold | Source |
|---|---|---|---|
| Scrub time per frame (evaluate + render + GPU finish) | demo-sized scene: 13 layers (background, two characters with child arm parts, three text layers in English, Khmer and Korean, five props), 1920x1080, 200 random frames | under 50 ms, worst case | REQ-07 AC3 |
| Playback | same scene, 450 frames at 30 fps, preview at half resolution (960x540 backing store) | 0 dropped frames (a dropped frame = the displayed frame index advances by 2 or more between paints) | REQ-07 AC1 |
| Missing glyphs | the three text layers | font covers every character (`document.fonts.check`), 0 missing | POC_PLAN §4.3 |
| Khmer shaping (automatic signal only) | cluster ស្ត | shaped width of the cluster is smaller than the sum of its separate characters | runner's proposal; a native reader must still review the images (D-05) |
| WebGL context loss | lose and restore the context, render frame 150 again | rendering resumes; pixels equal the pre-loss frame within 2 per channel | ARCHITECTURE §9; tolerance is the runner's proposal |
| PixiJS against Canvas 2D | same scene, and 100 to 2,000 sprites | recorded only (DEC-008 is decided by the numbers, not a threshold) | POC_PLAN §4.3 |
| Texture load, disposal, memory | 20 PNGs of 512x512, 10 load/unload cycles | recorded only | brief experiment D |

Machine: macOS M3 Pro only. Neither POC_PLAN tier; nothing here is reported as a tier result.
