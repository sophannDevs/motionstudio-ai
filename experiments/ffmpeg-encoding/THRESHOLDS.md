# TE-07 thresholds (written before any run, 2026-12-12)

**Machine:** macOS M3 Pro only. It is neither POC_PLAN tier, so nothing here is a tier result.

**FFmpeg:** the Homebrew build installed on this machine (9.0.1, GPL). It is used **for development only**. The approved LGPL build has no macOS release, so the licence-compatible encode is BLOCKED and is not claimed here. On this build the encoders are:
- "hardware": `h264_videotoolbox`, Apple's system encoder;
- "software": `libx264`. It is GPL and serves as a reference only; it can never ship (TECH_STACK §7). The Windows software fallback `h264_mf` does not exist on macOS.

**Input:** raw RGBA frames written to FFmpeg's standard input, and a WAV file from staging, as EXPORT_ENGINE §3–4 describes. Frames are synthetic: a gradient with a moving box. File sizes are therefore not representative of real artwork.

| Check | Workload | Threshold | Source |
|---|---|---|---|
| Preset output | the 6 Must presets (YouTube, YouTube Shorts, TikTok, Facebook, Instagram Reels, Instagram Feed), 10 s each, with both encoders | ffprobe reports an MP4 with H.264 at exactly the preset size (1920x1080, 1080x1920 or 1080x1350); 30/1 fps; 300 frames; yuv420p; AAC audio; duration 10 s within one frame | EXPORT-02 criterion 1; sizes from `design/prototype/project/Export.dc.html` `dims()` |
| Argument builder | unit tests | arguments are an array built only from a validated configuration; an invalid configuration (odd or out-of-range size, unknown fps, unsafe name) is refused before FFmpeg starts; no shell is used | API_SPEC §4.1, EXPORT_ENGINE §1 and §6 |
| Cancel | abort an export after about 1 s | 0 files left: no file under the final name and no temporary file | REQ-11 AC3, EXPORT_ENGINE §5–6 |
| Encoder failure | an encoder that cannot start, with `encoder: "hardware"` | the export fails with a non-zero exit, keeps the last lines of FFmpeg's error output, and leaves 0 files | EXPORT-04 criterion 1 |
| `auto` fallback | the same failing hardware encoder, with `encoder: "auto"` | one retry with the software encoder completes, and the result names the encoder used | EXPORT_ENGINE §4 |
| Quality levels | Draft, Standard, High and Maximum at 1920x1080 for 10 s, both encoders | recorded only: arguments, bitrate and size | TE-07 question 3 |
| Export time | 60 s at 1920x1080 and 30 fps (1,800 frames), both encoders | recorded only; no tier threshold can be set on this machine | POC_PLAN §4.7 |
