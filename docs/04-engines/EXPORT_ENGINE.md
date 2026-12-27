# Export engine (proposed)

The proposed export path from a project to an MP4 file:
- presets and where they live (§1);
- the pre-flight check (§2);
- rendering frames in the hidden export window (§3);
- encoding with FFmpeg, encoder choice and fallback (§4);
- the queue, pause, cancel and failure (§5), and output files (§6).

Everything here is **PROPOSED**. The module is ARC-17; the sequence is diagram 9 in [ARCHITECTURE.md](../03-architecture/ARCHITECTURE.md) §8.3. The export window is DEC-021 and the LGPL FFmpeg build DEC-029; frame transport is tested in TE-11 and encoders in TE-07.

- **Status:** PROPOSED · **Responsible role:** System Architect · **Approver:** project owner · **Date:** 2026-12-11
- **Related:** [PROJECT_SCHEMA.md](../03-architecture/PROJECT_SCHEMA.md) §7.21 · [ANIMATION_ENGINE.md](ANIMATION_ENGINE.md) · [AUDIO_ENGINE.md](AUDIO_ENGINE.md) §5 · [IPC_SPEC.md](../03-architecture/IPC_SPEC.md) §7.5, §8.2 · [API_SPEC.md](../03-architecture/API_SPEC.md) §4.1 · [TECH_STACK.md](../03-architecture/TECH_STACK.md) §7
- **Sources:** the design's export behaviour, `design/docs/INTERACTION_SPEC.md:454-493` (cited as IS); [INTERACTION_SPEC.md](../02-design/INTERACTION_SPEC.md) §14; features EXPORT-01 to EXPORT-06 in [FEATURES.md](../01-product/FEATURES.md); REQ-11. Nothing here has been implemented or tested. **[A]** marks an assumption.

## 1. Presets

**In the MVP:** MP4 with H.264 video and AAC audio, with the design's platform presets, all 1080p at 30 fps (IS:458): YouTube 16:9, YouTube Shorts 9:16, TikTok 9:16, Facebook 16:9, Instagram Reels 9:16, Instagram Feed 4:5, plus Custom. Since 2026-12-27 (DD-41) there is also **YouTube 2K 16:9**, 2560×1440 at 30 fps, and every 16:9 project starts with it (DD-42). Frames are drawn at the project's size and scaled to the preset, so a 1080p project gains no detail from the 2K preset. MOV, WebM, GIF, PNG sequences, WAV, MP3, H.265, alpha and chapters are disabled with a reason (EXPORT-06, Could; [SCREEN_SPECIFICATIONS.md](../02-design/SCREEN_SPECIFICATIONS.md) SCR-11).

**Where presets live** (this settles IPC_SPEC Q-05 and DATABASE_SCHEMA Q-04):

| Kind | Stored | Why |
|---|---|---|
| Built-in presets | In the app, read-only | They change with app versions |
| The user's own presets | `export-presets.json` in app data ([DATABASE_SCHEMA.md](../03-architecture/DATABASE_SCHEMA.md) §5.4) | Reused across projects |
| Presets used by a project | Copies in `entities.exportPresets` in `project.json` (PROJECT_SCHEMA §6) | The project keeps exporting the same way when it moves to another machine, as animation presets do (PROJECT_SCHEMA §7.12) |

The range and the output location are chosen per export and are never part of a preset (PROJECT_SCHEMA §7.21).

**Sizes:** a custom size must be 16–7680 × 16–4320 px (DD-12) and is rounded to even numbers, which H.264 in 4:2:0 needs (IS:471) **[A]**. A preset whose aspect differs from the project's needs reframing, which is Could (EXPORT-06); until then presets whose aspect differs from the project's are **disabled with the reason** "Needs reframing, available in a later version", not hidden ([INTERACTION_SPEC.md](../02-design/INTERACTION_SPEC.md) §1, rule 7).

## 2. Pre-flight check (EXPORT-05)

Before the job is queued, `export:preflight` (IPC-40) checks:

| Check | Kind | Source |
|---|---|---|
| A used asset is missing | **Blocker** | EXPORT-05 criterion 1 |
| A used asset is a placeholder | Warning | EXPORT-05 criterion 2 |
| A line on the timeline has no approved take ("offline voice") | Warning | INTERACTION_SPEC §14 |
| Unresolved review notes (Could) | Warning | INTERACTION_SPEC §14 |
| The range is empty or outside the project | **Blocker** | REQ-02 |
| The output name is empty or not allowed on Windows | **Blocker** | IS:472 |
| Free space on the output disk is below the estimate plus a margin | **Blocker** if known; warning if no estimate | INTERACTION_SPEC §14 |
| No H.264 encoder is available | **Blocker** with a fix link | §4 |
| A text layer in the range has Khmer or Hangul letters its font does not include (M8, DEV-082) | Warning: they are drawn with a font of the computer | SYS-06; [ANIMATION_ENGINE.md](ANIMATION_ENGINE.md) §7 |

Blockers disable both submit buttons and are listed by name (IS:473). The **estimate** of size and time (EXPORT-02, Should) must fall within ±20 % once it ships (REQ-11 AC4).

## 3. Rendering frames

1. Main freezes the document sent with `export:start` (IPC-41) and opens a **hidden export window** for the job (C-07). The window has only the export channels ([IPC_SPEC.md](../03-architecture/IPC_SPEC.md) §7.5).
2. The window loads every asset texture and every font face the range needs **before** the first frame, so no frame is captured with a placeholder or a fallback font ([ANIMATION_ENGINE.md](ANIMATION_ENGINE.md) §7, §10).
3. For each frame n in the range, it evaluates tick `start + n × 705,600,000 / fps`, renders at quality 1, reads the RGBA pixels and sends them over the frame port ([IPC_SPEC.md](../03-architecture/IPC_SPEC.md) §8.2), with back-pressure.
4. It also renders the offline audio mix for the range ([AUDIO_ENGINE.md](AUDIO_ENGINE.md) §5).

- **Graphics restart** (as built, DEV-270): when the window loses its WebGL context, the export fails and can be retried. Frames read after that would be blank, or show placeholders while the pictures load again.
- **Same evaluator, same renderer** as the preview: a preview frame and the exported frame match apart from codec tolerance (REQ-07 AC2; ANIM-07; AA-13, TE-14).
- **Throughput** is the main risk: a 60 s 1080p export at 30 fps moves about 14.9 GB of RGBA (ARCHITECTURE §8.3). TE-11 measures it, and compares encoding inside the window with WebCodecs.
- **Progress** is frames sent ÷ frames in the range, reported through the task (the stage names "Rendering", "Encoding", "Finishing").

## 4. Encoding

- **FFmpeg** is the bundled LGPL shared build (DEC-029; [TECH_STACK.md](../03-architecture/TECH_STACK.md) §7), run through the process supervisor with an argument array built from the configuration ([API_SPEC.md](../03-architecture/API_SPEC.md) §4.1). Raw frames arrive on its standard input; the audio mix comes from a WAV in staging.
- **Encoder choice** (`encoder` in PROJECT_SCHEMA §7.21):

| Setting | Behaviour |
|---|---|
| `auto` (default) | The hardware encoder the hardware profile reports: NVENC on NVIDIA, Quick Sync on Intel, AMF on AMD. If it fails to start, retry once with the software fallback |
| `hardware` | Hardware only; fail with a clear error if none works |
| `software` | The software fallback only |

- **The software fallback** is Windows Media Foundation (`h264_mf`) in the proposal. OpenH264 cannot be used until its licence is reviewed, and x264 is GPL (MR-12, PQ-16; [TECH_STACK.md](../03-architecture/TECH_STACK.md) §7). Whether `h264_mf` encodes every preset on both tiers is NV (TE-07, TE-12). EXPORT-01 criterion 2 requires the export to complete on the minimum tier with the software encoder; if no software encoder qualifies, that criterion needs the owner's attention.
- **The encoder in use is shown** in the job's details, so a slow software export is explained ([TROUBLESHOOTING.md](../07-operations/TROUBLESHOOTING.md)).
- **Quality:** Draft, Standard, High and Maximum map to per-encoder settings found in TE-07; bitrate mode is VBR by default, CBR under Advanced (IS:474). The design's recommended bitrates by height (IS:474) are the starting point.
- **Audio:** FFmpeg's native AAC encoder (LGPL) at the preset's bitrate. Its patent status needs legal review (PQ-16).

## 5. Queue, pause, cancel and failure

- **One export at a time by default** (DD-05). Further exports wait as `queued`. "Export now" while another runs **queues behind it** (INTERACTION_SPEC §14; DQ-22 open).
- **Pause** (Should, EXPORT-04): the window stops sending frames and FFmpeg waits on its input **[A]**. Resume continues. If FFmpeg times out while paused, the job fails cleanly and can be retried.
- **Cancel** removes the partial file and keeps the job log (REQ-11 AC3; ARCHITECTURE §9).
- **Failure** shows the encoder's error (the last lines of its output, redacted), with **Retry** and, where useful, a fix: "Try software encoding", "Free disk space", "Relink media" (EXPORT-04 criterion 1).
- **Task values** are identical in the editor popover, the Task center and the Export Manager, because all three read one task service (REQ-01 AC3; TASK-03).
- **History:** every finished, failed or cancelled export is added to `export-history.json` ([DATABASE_SCHEMA.md](../03-architecture/DATABASE_SCHEMA.md) §5.3).

## 6. Output files

- The user picks the folder (a grant, IPC-53); the default is the exports folder from Settings.
- **The name** has the characters `\ / : * ? " < > |` replaced with `_` (IS:472) and Windows reserved names refused.
- **An existing file is never overwritten without a choice:** replace, keep both (adds a number), or cancel (INTERACTION_SPEC §14).
- FFmpeg writes to a temporary name in the same folder, which is renamed only after a clean exit ([API_SPEC.md](../03-architecture/API_SPEC.md) §4.1). A crash never leaves a file under the final name.
- **Open folder** and **Play** use `shell:showInFolder` and the system player (IPC-05) **[A]**.

## 7. Not in the MVP

| Feature | Tier | Note |
|---|---|---|
| Other formats, alpha, H.265 | Could (EXPORT-06) | Licences in [TECH_STACK.md](../03-architecture/TECH_STACK.md) §7 |
| Reframing 16:9 ↔ 9:16 (fit, fill, blurred fill) | Could | IS:476 |
| Subtitle burn-in or sidecar files | Could (SUB-02) | Burn-in through the app's renderer, not FFmpeg, so Khmer shapes correctly ([TECH_STACK.md](../03-architecture/TECH_STACK.md) §7) |
| Chapter markers | Could | IS:475 |

## 8. Tests

| Test | Proves | Experiment |
|---|---|---|
| Presets | Each MVP preset produces its documented size, frame rate and codecs (EXPORT-02 criterion 1) | TE-07 |
| Encoders | `auto` picks the hardware encoder and falls back; `software` completes on the minimum tier (EXPORT-01 criterion 2) | TE-07, TE-12 |
| Parity | Exported frames equal preview frames within codec tolerance | TE-14 |

**Codec tolerance for parity (PROPOSED, owner's choice of 2026-12-16, DEV-161):** PSNR of at least 40 dB over the whole frame, comparing the decoded export frame with the rendered frame after the export's own 4:2:0 BT.709 conversion (the same FFmpeg arguments with the video stored uncompressed). Only what the encoder loses counts. A whole-frame RGB comparison was considered first and dropped: on a cartoon-like 1080p frame the 4:2:0 conversion alone measured 39.99 dB, so it could fail at any bitrate. Measured with the development FFmpeg (VideoToolbox, Standard, 8 Mb/s, macOS): 44.02 dB or better (`app/test/unit/exportEncode.test.ts`). The renderer half, that the export window draws what Preview draws, needs the desktop e2e tests.
| Sync | Audio in the MP4 is within ±1 frame of the picture (EXPORT-01 criterion 1) | TE-11 |
| Cancel and failure | Cancel leaves no partial file; a forced encoder failure shows its error and Retry | TE-07 |
| Pre-flight | Each blocker in §2 blocks both submit paths | TE-08 |

## 9. Open questions

| Question | Options | Decided by |
|---|---|---|
| Software H.264 encoder | Media Foundation (proposed); OpenH264 after legal review | TE-07, PQ-16 |
| "Export now" while another export runs | **Decided (owner, 2026-12-13; DD-19):** queue behind | DQ-22, owner |
| Presets whose aspect differs from the project before reframing exists | **Decided (owner, 2026-12-13; DD-19):** disabled with a reason | Owner |

## Phase 8 note (2026-12-12)

Export hardening from Phase 7 is DEC-035: copied frames over the port (PF-14), bundled FFmpeg with a protocol allow-list (SR-43, SR-45), validated port messages (SR-44), no `extract` on live nodes. The shippable LGPL build is DEV-033. On macOS the encoder is VideoToolbox (TE-07).

---

## Change history

| Date | Change |
|---|---|
| 2026-12-11 | Placeholder created in Phase 5 (owner-approved) |
| 2026-12-11 | Written in Phase 5, Stage F: presets and where they live, the pre-flight check (§2), frame rendering in the export window (§3), encoding and encoder fallback, the queue, pause, cancel and failure, output files, tests |
| 2026-12-12 | Phase 8 note added |
| 2026-12-13 | M4 plan approval: §9 aspect and queue questions decided (DD-19) |
| 2026-12-15 | M8 (DEV-082): §2 font warning for text layers |
| 2026-12-16 | §8: the codec tolerance for parity, PROPOSED (DEV-161, ANIM-07 AC1) |
| 2026-12-25 | §3: an export fails when the graphics restart (DEV-270, KI-57) |
| 2026-12-27 | §1: the 2K (2560×1440) preset (DD-41) |
| 2026-12-27 | §1: 2K is the default for 16:9 projects (DD-42) |
