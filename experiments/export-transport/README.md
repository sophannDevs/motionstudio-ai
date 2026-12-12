# export-transport (TE-11, macOS part)

Experimental code. Not production code.

**Hypothesis:** a hidden export window can send 1920x1080 frames to the main process over a `MessageChannelMain` port, with back-pressure, fast enough to feed FFmpeg (IPC_SPEC §8.2, EXPORT_ENGINE §3). The audio mix follows the documented rules, renders the same offline as live, and stays in sync with the picture in the exported MP4 (AA-05, AA-06, AUDIO-01).

**Run:** `cd experiments && pnpm exec vitest run export-transport`. Thresholds: `THRESHOLDS.md`, written before the run and not changed. Raw numbers: `results/te-11-2026-12-12.json`.

**What runs:**
- **Window:** a hidden window (`show: false`; `isVisible()` confirmed false) loads the TE-03 renderer and scene, plus the export code.
- **Port:** main creates the port and hands one end only to this window. The preload forwards it to the page.
- **Main process:** checks every frame message (type, frame number, 1920x1080, byte length). It writes the pixels to FFmpeg's input and acknowledges each frame once FFmpeg has taken it. The window sends a frame only while fewer than *k* frames are unacknowledged.
- **Encoding:** the TE-07 arguments and runner pattern, on the Homebrew development FFmpeg 9.0.1 (GPL, development only). Electron is 45.7.0.
- **Audio:** `renderer/mix.ts` builds the mix graph (gain in dB, equal-power pan, mute, solo, clip gain, fade-in, start and trim) for both `OfflineAudioContext` and a live `AudioContext`.

## Result on 2026-12-12 (macOS arm64, Apple M3 Pro): 9 of 9 tests pass, `tsc` clean

| Check | Result | Threshold | Met |
|---|---|---|---|
| Port transport, correctness (copied buffers, *k* = 4, VideoToolbox) | 300 of 300 frames, in order, each once; at most 4 in flight; MP4 has 300 frames and lasts 10.000 s; sampled frames 40.77 to 42.98 dB PSNR | all in order, same count, ≤ *k* in flight, ≥ 35 dB | yes |
| Port message validation | a 1,000-byte frame at n = 5 was refused ("refused frame message at n=5"), the export failed, 0 files left | refused, 0 files left | yes |
| Mix rules, 11 cases | largest error 2.4 × 10⁻⁸ | ≤ 0.0001 each | yes |
| Offline equals live, 5 runs | maximum difference 0 in all 5 runs, over 3.000 s each | ≤ 0.001 | yes |
| Sync in the MP4 | 9 flashes and 9 clicks found; every click 0.00 ms from its flash | within ±33.3 ms | yes |

**Recorded only: throughput.** 300 frames at 1920x1080, copied buffers.

| *k* | discarding sink, fps | FFmpeg VideoToolbox, fps | time waiting for acks (VideoToolbox) |
|---|---|---|---|
| 1 | 118.2 | 80.3 | 1,748 ms |
| 2 | 149.3 | 120.9 | 318 ms |
| 4 | 152.6 | 128.5 | 198 ms |
| 8 | 157.6 | 131.1 | 176 ms |

- `libx264` at *k* = 4 reached 113.7 fps.
- **60 s (1,800 frames) at *k* = 4:** VideoToolbox took 13.1 s (4.58 × real time) and `libx264` 13.5 s (4.46 ×).
- **Where the time goes:** in the VideoToolbox run, rendering and `gl.readPixels` took 10.1 s of the 13.1 s. The bottleneck is readback, not the port.
- **Memory:** the main process's peak working set stayed between 226 and 283 MB in every run.
- **Proposed *k*:** 4. Going from 4 to 8 gained about 2 %.

**Recorded only: WebCodecs alternative.** A `VideoEncoder` (`avc1.640028`, `prefer-hardware`, 7.2 Mbit/s, Annex B) in the same window encoded 300 frames in 1.6 s.
- The chunks were copied to main, and FFmpeg copied them into MP4 without re-encoding. The result is 300 frames, 10.000 s, High profile, tagged BT.709 limited range, with sampled frames at 40.83 to 43.00 dB.
- No pixel readback is needed: creating the frames took 43 ms in total.
- **Not checked:** behaviour on Windows, which encoder Chromium actually used, and the licence position of shipping it (DEC-021).

**Recorded only: playback clock.** `outputLatency` was 0.029 s and `baseLatency` 0.0058 s. `currentTime − getOutputTimestamp().contextTime` was 35.1 to 37.3 ms. The acoustic offset (speaker to ear) needs capture hardware and was NOT RUN.

## Finding: a transferred ArrayBuffer reaches `MessagePortMain` as null (Electron 45.7.0)

- **Observed:** when the transfer list of a page's `MessagePort.postMessage` holds an ArrayBuffer, the main process receives `event.data === null`. This happened at 1,000 bytes and at 8,294,400 bytes, for an ArrayBuffer and for a Uint8Array over the transferred buffer.
- **What works:** the same messages copied (structured clone, no transfer list) arrive intact at both sizes. So do messages sent from the preload, and typed arrays sent with `ipcRenderer.send`.
- **Repeatable:** a standalone 3-file Electron probe, kept outside the repository, gave the same result.
- **Not found:** the Electron documentation for `MessagePortMain` does not mention this. Checked through Context7 on 2026-12-12; not checked against the Electron issue tracker.
- **Consequence:** the throughput row "buffer transferred or copied" ran only the copied case. The transferred case is recorded as a failure, with error "data is null", in `results/`.
- **For production:** send frames as copies, or check this again on the Electron version that ships. A copy costs one extra 8 MB memory copy per frame. The copied path still reached 128 fps here.

## Harness fixes during the run (no threshold changed)

- **Copied, not transferred:** the WebCodecs chunks and the mixed audio are now copied, because of the finding above.
- **Job id on every message:** frames, acks and results now carry the job's id. Before this, late messages from a failed job could end the next job.
- **WebCodecs muxing:** with `-framerate 30` on the raw H.264 input, the MP4 got broken timestamps: 1.67 s long, non-monotonic DTS, and only 102 frames decoded. With `-r 30` as the input option it is 10.000 s at 30/1, with 300 frames decoded.
- **Live capture:** the first capture used a `ScriptProcessorNode` and failed 3 of 5 runs at 0.814. The first difference always fell 128 samples into a capture block, which points at the capture, not the mix.
  - Capture now uses an AudioWorklet that tags every 128-sample quantum with its frame number, so a gap is detected instead of silently shifting the data.
  - With it, all 5 runs give a difference of 0.
  - 4 of the 5 runs miss 3 quanta at capture samples 128 to 511. That is before the marker (sample 14,784), outside the compared range, which the test checks.
  - The ScriptProcessor result is kept here as evidence, but it does not count as a mix failure.

## Not covered (so this is PARTIAL_PASS)

- **The tiers and Windows** (B-05, B-06). The licence-compatible encoder is BLOCKED (see TE-07).
- **Real artwork, real audio, and exports longer than 60 s.**
- **Acoustic offset** of live playback (needs capture hardware).
- **Colour on the port path** was not re-measured here. It uses the TE-07 arguments, whose BT.709 limited-range tagging and conversion loss were checked in TE-07 and TE-14. For WebCodecs only the stream's colour tags were recorded.
- **Sync measures the export pipeline, not perception.** Clicks and flashes are both placed from the frame index, so the check shows that muxing keeps them aligned, not that a viewer perceives sync.
- **The offline-against-live threshold (0.001)** was the runner's proposal; the owner confirmed it, with the other thresholds above, on 2026-12-12 (DEV-035).

## Change history

| Date | Change |
|---|---|
| 2026-12-12 | First run recorded: 9 of 9 pass; MessagePort transfer finding; PARTIAL_PASS. Figures are from the last full-suite run, which `results/` holds |
| 2026-12-12 | Thresholds confirmed by the owner (DEV-035) |
