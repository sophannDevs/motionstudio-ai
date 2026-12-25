# Audio engine (proposed)

The proposed rules for sound in MotionStudio AI:
- decoding and the mix graph (§2, §3);
- the audio clock that leads playback, and picture sync (§4);
- the offline mix for export, which must equal the live mix (§5);
- the output device (§6);
- voice generation per dialogue line, and takes (§7).

Everything here is **PROPOSED**. The module is ARC-15; voice is ARC-22. The audio clock as master is DEC-022 (PROPOSED), and the offline mix equalling the live mix is assumption AA-06, tested in TE-11.

- **Status:** PROPOSED · **Responsible role:** System Architect · **Approver:** project owner · **Date:** 2026-12-11
- **Related:** [PROJECT_SCHEMA.md](../03-architecture/PROJECT_SCHEMA.md) §7.9, §7.15–§7.17 · [TIMELINE_ENGINE.md](TIMELINE_ENGINE.md) §7 · [EXPORT_ENGINE.md](EXPORT_ENGINE.md) · [CHARACTER_ENGINE.md](CHARACTER_ENGINE.md) §5 · [API_SPEC.md](../03-architecture/API_SPEC.md) §3.5
- **Sources:** MDN Web Audio pages (W-01 to W-05, §11); the design's audio and voice behaviour, `design/docs/INTERACTION_SPEC.md:357-422` (cited as IS); features AUDIO-01 to AUDIO-05 and VOICE-01 to VOICE-08 in [FEATURES.md](../01-product/FEATURES.md); voice engines in [TECH_STACK.md](../03-architecture/TECH_STACK.md) §6.4. Nothing here has been implemented or tested. **[A]** marks an assumption.

## 1. Scope and readers

For the developers of the audio engine (renderer), the voice service (main and sidecar) and the export pipeline.

## 2. Decoding

- Audio files are fetched through the media scheme by asset ID ([IPC_SPEC.md](../03-architecture/IPC_SPEC.md) §11) and decoded once with the Web Audio API into buffers at the project's sample rate (44,100 or 48,000 Hz, PROJECT_SCHEMA §7.2) **[A]**.
- **Memory:** a decoded stereo minute at 48 kHz in 32-bit floats is 23,040,000 bytes (computed: 60 × 48,000 × 2 × 4). Buffers are released when no clip uses them. Streaming long music files instead of decoding them whole is a fallback if TE-02 shows memory pressure on the minimum tier.
- **Missing media** plays silence and shows a badge (PROJECT_SCHEMA §12).

## 3. The mix graph

One function, `buildMixGraph(document, context, range)`, builds the graph for **both** live playback and the offline export mix (§5). Nothing else creates audio nodes for the project.

```mermaid
flowchart LR
  src[Clip source<br/>buffer, trimIn, speed] --> cg[Clip gain<br/>gainDb, fades, envelope]
  cg --> tg[Track gain and pan<br/>gainDb, pan]
  tg --> ms{Mute / solo}
  ms --> master[Master gain]
  master --> meter[Meters, Should]
  master --> out[Output: device, or offline buffer]
```

| Rule | Detail |
|---|---|
| Decibels | `linear = 10^(dB / 20)`; −60 dB and below is silence |
| Clip | Plays `[trimIn, trimIn + duration × speed)` of its source from `start` (PROJECT_SCHEMA §7.17) |
| Fades (Should) | Linear gain ramps over `fadeIn` and `fadeOut` **[A]** |
| Music envelope (Should, AUDIO-03) | Linear interpolation between envelope points in dB, −24 to 0 dB (IS:421) |
| Speed (Should) | Changes playback rate, so pitch changes too; pitch-preserving stretch is not in the MVP **[A]** |
| Pan | Equal-power stereo panning, −1 to 1 **[A]** |
| Solo | If any track is soloed, only soloed tracks play; mute always wins |
| Master | No limiter in the MVP; clipping is shown on the meter (Should) **[A]** |

The same rules apply to every track kind: voiceover, music and sound effects (PROJECT_SCHEMA §7.9).

## 4. The clock and picture sync

During playback the **audio output clock leads**, and the picture follows ([TIMELINE_ENGINE.md](TIMELINE_ENGINE.md) §7).

What the Web Audio API provides:
- `currentTime` is the elapsed time of the context's audio timeline, based on the sample frames processed. It "stops advancing while the context is suspended" and is separate from the system clock (W-01).
- `getOutputTimestamp()` returns `contextTime`, the context time of the frame the output device is currently rendering, and `performanceTime`, an estimate of when that frame was rendered on the `performance.now()` clock (W-02).
- `outputLatency` estimates the delay between handing audio to the system and the first sample being played; it "varies depending on the platform and the available hardware" (W-03).

**Proposed sync rule:**
1. On play at tick t₀, the engine schedules every audible clip relative to context time c₀ (the start time it chose).
2. Each display frame, the transport calls `getOutputTimestamp()` and computes the tick being **heard**: `t = t₀ + round((contextTime − c₀) × 705,600,000)`.
3. The picture draws that tick. Because `contextTime` refers to what the device is rendering, output latency is accounted for **[A]**.
4. **Target:** sound and picture within ±1 frame (AUDIO-01 criterion 1). TE-11 measures the real offset on both tiers; if `getOutputTimestamp()` is unreliable there, the fallback is `currentTime − outputLatency`.

- **Seeking** stops all sources and reschedules from the new tick.
- **Edits during playback** rebuild the affected part of the graph at the next frame boundary **[A]**.
- **Suspend:** when the window is hidden, the context may be suspended; the clock stops with it and playback pauses (W-01).

## 5. The offline mix for export

- Export renders the whole range offline with an `OfflineAudioContext`. `startRendering()` returns a promise that fulfils with the rendered buffer (W-04), and offline time advances as audio is rendered, independently of real time (W-01).
- The graph comes from the **same** `buildMixGraph` (§3), so the exported mix equals the preview mix (AUDIO-03 criterion 2; REQ-07 AC2). Meters are not built offline.
- The rendered buffer is written as a 32-bit float WAV into the job's staging folder and passed to FFmpeg ([EXPORT_ENGINE.md](EXPORT_ENGINE.md) §4). FFmpeg encodes it to AAC (PROJECT_SCHEMA §7.21).
- **Where it runs:** in the hidden export window, alongside frame rendering **[A]**; ARCHITECTURE §8.3 shows the mix in main, which has no Web Audio, so the export window is the proposed place. TE-11 confirms it.
- **Long projects:** a 10-minute stereo mix at 48 kHz is 230,400,000 bytes of floats (computed). Rendering in chunks is the fallback if that is too much for the minimum tier (TE-12).
- **AA-06** (offline equals live) is tested by rendering both and comparing samples within a small tolerance (TE-11).

## 6. Output device

- **MVP:** audio plays on the system's default device. When the default changes (headphones plugged in), Chromium follows it **[A]**.
- `AudioContext.setSinkId()` can choose a device, but MDN marks it experimental with limited availability, and it may need a permission (W-05). Whether it works in Electron 45 is NV. Choosing a device in Settings is therefore a PROPOSED ADDITION for later.
- **No sound** is a known support case ([TROUBLESHOOTING.md](../07-operations/TROUBLESHOOTING.md)): the track's mute and solo state is always visible, so the user can see why.

## 7. Voice generation (VOICE-01 to VOICE-06; Should)

### 7.1 Which voice speaks a line

1. The line's speaker is a character; the character's `voiceId` names a voice profile (VOICE-05; PROJECT_SCHEMA §7.15). A line without a speaker, or a speaker without a voice, cannot be generated and says why.
2. The profile names the engine and model. The **line's language** must be one of the profile's languages and available on this machine's tier ([TECH_STACK.md](../03-architecture/TECH_STACK.md) §10):

| Language | Minimum tier | Recommended tier | Gate |
|---|---|---|---|
| English | Piper with a cleared voice (PQ-18) | VoxCPM2 | TE-05 quality bar (VOICE-02 criterion 2) |
| Korean | Candidate only (MeloTTS) | VoxCPM2 | TE-05 |
| Khmer | Not available | VoxCPM2 | TE-05 (PQ-13) |

   Languages that fail TE-05 are shown as unavailable, never attempted (VOICE-06 criterion 2).
3. The lexicon (Could, VOICE-07) is applied to the text before synthesis.

### 7.2 Generating

- **"Generate missing / changed"** (REQ-09 AC1) makes one task covering every selected line that has no take, or whose text differs from its approved take's `textSnapshot` (PROJECT_SCHEMA §7.16).
- Inside the task, each line is one `voice.synthesize` job on the voice sidecar ([API_SPEC.md](../03-architecture/API_SPEC.md) §3.5), in line order. Progress is reported per line; Stop cancels the current line and skips the rest (VOICE-02 criterion 1).
- **Each result** is verified, moved to `audio/voice/<lineId>/<takeId>.wav`, and added as a new `Take` with its parameters, text snapshot and AI record (PROJECT_SCHEMA §7.23). Earlier takes are kept (VOICE-03 criterion 1).
- **Determinism:** the same text and parameters should give the same take only if the engine is deterministic; that is NV per engine and recorded in TE-05.

### 7.3 Approving and placing takes

- **Approving** a take sets the line's `approvedTakeId` and creates or updates its voiceover clip at `plannedStart`, as one command (PROJECT_SCHEMA §7.17; REQ-01 AC2; VOICE-04).
- **Trimmed or edited clips** are not replaced without asking (VOICE-04 criterion 2; RA-05).
- **Sync** moves the line's clip to the line's scene time (VOICE-03 criterion 3).
- **What a sync never does** (DEV-254): it does not move or remove the user's own recordings on the Voiceover track, and it does not leave a sound past the project's end. Music and effects are cut there after a question; when that is not possible, the sync does not run and says why.
- **Lip sync** for the approved take is a separate step ([CHARACTER_ENGINE.md](CHARACTER_ENGINE.md) §5).

### 7.4 Not in the MVP

Voice cloning and consent records (VOICE-08) are Deferred: they hold personal data and need a privacy review first (PROJECT_SCHEMA §7.15). Cloud voices are excluded (local only, DEC-025).

## 8. Meters and loudness

- **Meters** (Should, AUDIO-03) show peak level per track and on the master, from analyser nodes in the live graph.
- **Loudness** in LUFS and true peak (AUDIO-04) is Could. The prototype's −14 LUFS reading was simulated (IS:414).

## 9. Tests

| Test | Proves | Experiment |
|---|---|---|
| Mix rules | Gain, pan, mute, solo, fades and the envelope produce the expected samples for synthetic inputs | TE-11 |
| Live equals offline | The same range rendered live (captured) and offline matches within tolerance (AA-06) | TE-11 |
| Sync | A click track against a flashing frame stays within ±1 frame on both tiers (AUDIO-01) | TE-11, TE-12 |
| Voice batch | Generate missing / changed covers exactly the right lines, reports per line, and stops cleanly | TE-05, TE-06 |
| Approve | Approving creates the clip at the line's time; edited clips ask first | TE-02 |

## 10. Open questions

| Question | Options | Decided by |
|---|---|---|
| Where the offline mix runs | Export window (proposed) or a worker | TE-11 |
| Speed changes pitch | **Decided (owner, 2026-12-13, M4 plan):** yes in the MVP; pitch-preserving later | Owner |
| Output device choice | System default (proposed); `setSinkId` later | TE-08 |
| English voice on the minimum tier | Piper, if PQ-18's legal review clears it | Owner, PQ-18 |

## 11. Sources

All accessed 2026-12-11. The MDN browser-compatibility tables did not load, so no support claim comes from them.

| ID | Source | Used for |
|---|---|---|
| W-01 | https://developer.mozilla.org/en-US/docs/Web/API/BaseAudioContext/currentTime | What `currentTime` measures; it stops while suspended; offline time is independent of real time |
| W-02 | https://developer.mozilla.org/en-US/docs/Web/API/AudioContext/getOutputTimestamp | `contextTime` and `performanceTime` |
| W-03 | https://developer.mozilla.org/en-US/docs/Web/API/AudioContext/outputLatency | Output latency is an estimate that varies by platform |
| W-04 | https://developer.mozilla.org/en-US/docs/Web/API/OfflineAudioContext/startRendering | The promise and the rendered buffer |
| W-05 | https://developer.mozilla.org/en-US/docs/Web/API/AudioContext/setSinkId | Experimental, limited availability, may need permission |

## Phase 8 note (2026-12-12)

Voice generation is absent in the MVP; dialogue is imported audio on the Voiceover track. TE-11 and Stage G support one mix graph for live and offline (lag 0 ms in the file); the acoustic output offset is NOT_RUN.

---

## Change history

| Date | Change |
|---|---|
| 2026-12-11 | Placeholder created in Phase 5 (owner-approved) |
| 2026-12-11 | Written in Phase 5, Stage F: decoding, one mix graph for live and offline, the audio clock and picture sync (§4), the offline export mix, the output device, voice generation per line and per tier, takes, meters, tests |
| 2026-12-11 | Stage J: DEC-022 now exists in the decision log |
| 2026-12-12 | Phase 8 note added |
| 2026-12-13 | M4 plan approval: speed changes pitch in the MVP |
| 2026-12-25 | What a sync keeps, and the project's end (DEV-254) |
