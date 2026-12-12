# TE-11 thresholds (written before any run, 2026-12-12)

**Machine:** macOS M3 Pro only; neither POC_PLAN tier. **FFmpeg:** the Homebrew development build (GPL, development only). **Scene:** the TE-03 renderer in a hidden export window, which also builds the audio mix.

| Check | Workload | Threshold | Source |
|---|---|---|---|
| MessagePort transport, correctness | frames sent from the hidden window to main over `MessageChannelMain`, written to FFmpeg's input | every frame arrives once and in order; the MP4 has the same number of frames; frames in flight never exceed *k*; sampled frames at least 35 dB PSNR against the preview (as in TE-14) | IPC_SPEC §8.2, EXPORT_ENGINE §3 |
| Port message validation | a frame message with the wrong size or type | refused by main; the export fails cleanly with 0 files left | IPC_SPEC §8.2 |
| Throughput | 300 frames at 1920x1080 for *k* = 1, 2, 4 and 8, buffer transferred or copied, to FFmpeg and to a discarding sink; 60 s (1,800 frames) at the best *k* | recorded only (no tier threshold possible here); proposes *k* | AA-05, TR-20, IPC_SPEC Q-04 |
| WebCodecs alternative | `VideoEncoder` H.264 in the export window, chunks to main, FFmpeg copies them into MP4 | recorded only: throughput, frame count and PSNR against the preview | IPC_SPEC Q-04, DEC-021 |
| Mix rules | `buildMixGraph` in an `OfflineAudioContext` with synthetic inputs: gain in dB, equal-power pan, mute, solo, fade-in, clip start and trim | each expected sample value within 0.0001 | AUDIO_ENGINE §3, §9 |
| Offline equals live | the same 3 s graph rendered offline and captured live, aligned on a marker impulse | maximum difference at most 0.001 (−60 dBFS, the "silence" level in AUDIO_ENGINE §3); runner's proposal | AA-06, AUDIO_ENGINE §5 |
| Sync in the MP4 | 10 s export with a white flash on frames 30, 60 … 270 and a click at the same times in the offline mix | every click within ±1 frame (±33.3 ms) of its flash after decoding | AUDIO-01, EXPORT-01 criterion 1 |
| Playback clock | `getOutputTimestamp()`, `outputLatency`, `baseLatency` while playing | recorded only; the acoustic offset needs capture hardware and is NOT RUN | AUDIO_ENGINE §4 |
