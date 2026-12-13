# M4 audio and export report (Phase 9)

- **Status:** APPROVED by the owner, 2026-12-13 (§10) · **Date:** 2026-12-13 · **Branch:** `feat/req-11-audio-export` (from `main` at `5c29380`)
- **Plan:** [M4_PLAN.md](05-development/tasks/M4_PLAN.md), approved by the owner on 2026-12-13 ("Approve M4 as recommended": option A).
- **Tasks:** [DEV-048](05-development/tasks/DEV-048.md) (TASK-01), [DEV-049](05-development/tasks/DEV-049.md) (EXPORT-01), [DEV-071](05-development/tasks/DEV-071.md) (ASSET-02), [DEV-091](05-development/tasks/DEV-091.md) (AUDIO-01, AUDIO-02, TIME-01 AC3, TIME-06), [DEV-110](05-development/tasks/DEV-110.md) (subset: EXPORT-03, EXPORT-04 AC1, EXPORT-05).
- **Decisions:** [DEC-044](08-decisions/DECISION_LOG.md) (development FFmpeg, PROPOSED); design decisions DD-18 (reduced Preview and Export) and DD-19 (export queue, presets of another aspect), approved with the plan.

## 1. Summary

M4 adds sound and the first real output: an MP4 file.
- **Audio import:** WAV, MP3, Ogg Vorbis and FLAC, read with ffprobe. Audio files can be previewed in the Asset Library and added as voiceover, music or a sound effect.
- **Audio in the editor:**
  - audio tracks under the visual tracks, with waveforms, mute, solo and lock;
  - audio clips can be moved, trimmed, split and deleted, and their gain changed, with the mouse or the keyboard;
  - playback follows the audio clock (DEC-022), and falls back to the system timer if the sound device does not start within 0.3 s.
- **Tasks:** long jobs run as tasks with progress, Cancel and Retry, in a popover in the editor header. Quitting asks first while a task runs.
- **Export:**
  - **Pipeline:** a hidden export window renders each frame with the same evaluator and stage as the editor. It sends the pixels to main through a port with back-pressure, and the mix is rendered offline with the same mix graph as playback. FFmpeg (`h264_videotoolbox`, AAC) writes a temp file, which is renamed only when the encode ends cleanly.
  - **Export dialog:** shows the platform presets, a range (project, scene or in/out), quality, the file name and the export check.
  - **Cancel and failure:** Cancel leaves no file. A failure shows a message without paths, and Retry runs the check again.
- **Preview** (`/preview`): the stage at Full, ½ or ¼ quality, a scrub bar with scenes and the in/out range, the transport with loop over the range, safe areas and 9:16, 1:1 and 4:5 guides, mute, and the Export check aside.
- **Results** (macOS, 2026-12-13): the type check (four projects), the import rules (111 files), 405 unit and component tests in 27 files and 61 end-to-end tests in 8 files pass. The design baseline check passes (§6).
- **Reviews:** the security, architecture, UI and QA agents reviewed the branch. The security reviewer marked two findings as blocking a merge; they and most other findings are fixed in `a140689`. The rest are in §8 and §9.

## 2. Scope delivered

| Feature | Criteria | Status | Evidence |
|---|---|---|---|
| ASSET-02 | AC1 to AC3 | PASS | `test/unit/audioImport.test.ts` (copies a WAV with duration, rate and channels; refuses by name; real ffprobe import); `e2e/audio.e2e.test.ts` (import, waveform pixels, playback, save) |
| AUDIO-01 | AC1, AC2 | PARTIAL | AC2: waveforms drawn (`audio.e2e`, one clip). AC1: in export, the decoded click lands within 1/30 s of 0.5 s (`export.e2e`, "the picture the right way up and the sound in sync"). In the editor and Preview the same audio clock drives playback, but no test shows the audio device ran, so ±1 frame there is NOT VERIFIED |
| AUDIO-02 | AC1, AC2 | PARTIAL | AC1: move, trim, split, delete (`test/unit/audio.test.ts`, `test/dom/audio.test.tsx`, `audio.e2e`). AC2: gain is in the mix plan used by playback and export (`audio.test.ts`); no test exports a clip with gain and measures the level |
| TIME-01 AC3 | mute and solo | PASS | `audio.test.ts` (mute wins over solo), `audio.test.tsx` (mute, solo and lock in the inspector) |
| TIME-06 | AC1, AC2 | PASS | `test/dom/preview.test.tsx` (Full, ½, ¼; range shown and looped with L); `export.e2e` ("previews at Full and ½ quality and loops the in/out range": backing canvas 1920×1080 then 960×540; the playhead wraps inside the range for 2.5 s) |
| TASK-01 | all | PASS for the export job | `test/unit/tasks.test.ts` (statuses, progress, cancel, error and fix, one gpu slot), `test/dom/tasks.test.tsx`. Model downloads and AI jobs do not exist yet |
| EXPORT-01 | AC1, AC2 | AC1 PASS, AC2 PARTIAL | AC1: `export.e2e` (ffprobe: h264 1920×1080 30/1 yuv420p, 30 frames, AAC 48 kHz stereo, 1 s; a decoded frame is the right way up). AC2: macOS with VideoToolbox only; Windows (B-05), the minimum tier (B-06) and the LGPL build (DEV-033) are not run |
| EXPORT-03 | range | PASS for the MVP ranges | `test/unit/exportEncode.test.ts` (whole project, scene, in/out, a range cut with a note); `export.e2e` (in/out range export). Presets of another aspect disabled (DD-19) |
| EXPORT-04 | AC1 | PASS | `export.e2e`: cancel during a whole-project export leaves no file; a failure shows a message without paths and Retry finishes the file |
| EXPORT-05 | check | PASS | `exportEncode.test.ts` (missing media blocks with a list and a fix; placeholders warn); `preview.test.tsx` and `export.e2e` ("Ready to export.") |

## 3. Commits

| Commit | What |
|---|---|
| `e9c8405` | Plan and owner approval |
| `2d458cb` | Tool runner and audio import with ffprobe |
| `dc05812` | Audio tracks, playback on the audio clock, audio in the Library |
| `148b07d` | Task service, its channels and the editor task popover |
| `667765a` | Export rules, the float WAV writer and the FFmpeg arguments |
| `c64471a` | MP4 export: export window, frame port, FFmpeg job and the Export dialog |
| `6511bd6` | Preview screen |
| `ff68fb2` | Failure and Retry e2e |
| `a140689` | Review fixes |
| `91d3432` | Documents, and the FFmpeg version in the log |

## 4. Deviations from the specifications

From the engines and the IPC catalogue:
- **Waveform peaks are kept in memory** (200 per second, at most 400,000 per file), not in `cache/peaks` (AUDIO_ENGINE §2). They are computed again when a project opens.
- **`tasks:retry` is D1, not D2.** It acts only on a task the calling window owns, and the export job re-runs main's check on retry.
- **Export window channels are named `export.window:ready`, `export.window:failed` and `export.window:port`**, to fit the channel-name rule; only the export window may call them.
- **Export renders at the project size and the preset's frame rate; FFmpeg scales to the preset size** (Lanczos, BT.709 limited range). Projects whose frame rate differs from the preset are rendered at the preset's rate.
- **Task history is not persisted** across restarts (TASK-03 comes later).
- **Speed:** playback at other speeds is silent, as approved in M3. Speed changing pitch (approved in M4) applies when clip speed arrives (Should).

From the design, beyond what DD-18 lists, for the owner to approve (§10):
- Preview has no subtitles toggle, speed select, fullscreen button or workflow Back and Next.
- The Export dialog has no preview frame, and the folder is chosen in the system save dialog at "Export now" rather than in a "Save to" field.

Values chosen in M4 that no specification sets, marked [A] in the code:
- 0.05 s scheduling lead and 0.3 s stall before the timer fallback;
- 4, 8 and 14 Mbit/s video at 1080p30 for draft, standard and high, and 192 kbit/s AAC;
- an encoder time-out of two seconds a frame, at least two minutes;
- a two-minute start deadline for the export window;
- task slots: gpu 1, cpu-heavy 1, light 4; a history of 50.

## 5. Security controls added

Details in [SECURITY.md](06-quality/SECURITY.md) §3, M4 note.
- **Child processes:** ffprobe and FFmpeg run only through the supervisor (`main/supervisor/tools.ts`, SR-52):
  - `shell: false` and a minimal environment;
  - fixed tool folders (DEC-044);
  - a time-out, and a kill of the process tree.
- **FFmpeg arguments:**
  - every path carries a `file:` prefix;
  - the protocols are limited to `pipe` and `file`;
  - the mix is read only by the WAV demuxer, after main checks its RIFF/WAVE header.
- **Output:**
  - the file is written only to the path the person chose in the save dialog, through a one-time grant (`exportOutput`);
  - the temp file sits beside it and is renamed only on a clean exit;
  - a name without `.mp4` that would replace an existing file asks first.
- **Export window:**
  - hidden, with the same secure preferences, CSP header and navigation, window-open and permission guards as the editor;
  - its channels are refused from the editor, and the editor's from it.
- **Frame port:** main checks each frame's order, size and count, and refuses more than three unacknowledged frames.
- **Cleanup:**
  - cancel, failure and quit remove the temp file and staging;
  - quit waits up to 10 s for running tasks to stop;
  - staging is swept at start.
- **Errors** shown to the renderer have paths redacted.
- **Network:** the only renderer `fetch` is for `ms-media:` audio bytes (`renderer/audio/mediaBytes.ts`), and the no-network test allows only that.
- **Dependencies:** no npm dependency was added in M4 (`app/package.json` and the lock file are unchanged since `5c29380`). `pnpm audit --prod` was not run in M4, because AI sessions do not run pnpm.

## 6. Test evidence

Run on macOS on 2026-12-13 from `app/` with the node commands in CLAUDE.md, on the code at `91d3432` (the docs commit, which also logs the FFmpeg version). Evidence files: `docs/05-development/evidence/DEV-048.json`, `DEV-049.json`, `DEV-071.json`, `DEV-091.json` and `DEV-110.json`:

| Check | Result |
|---|---|
| Type check (`tsconfig.shared`, `node`, `web`, `e2e`) | no errors |
| Import rules | `import-rule: 111 files checked, 0 problems` |
| Unit and component tests | `Tests  405 passed (405)` in 27 files |
| Build | `✓ built` |
| End-to-end tests | `Test Files  8 passed (8)`, `Tests  61 passed (61)` |

- **Export e2e:** the export e2e (7 tests) uses the development FFmpeg from `/opt/homebrew/bin` (DEC-044). Without it, those tests are skipped, not passed.
- **Preview against the design:** the Preview screen was compared with `design/screenshots/1440x900/10-preview.png` and `preview-export-check.png`, using a screenshot of the built app. The layout matches apart from the deviations in §4.

## 7. Review findings and what was done

| Reviewer | Finding | Done |
|---|---|---|
| Security | F1 (MEDIUM, blocking): main did not enforce the frame in-flight limit | Fixed: main refuses more than 3 unacknowledged frames and any frame past the count |
| Security | F2 (MEDIUM, blocking): some quit paths skipped task cleanup | Fixed: quit cancels and waits; the hung-renderer close cancels; staging swept at start |
| Security | F3: FFmpeg probed the mix's format | Fixed: `-f wav` and a header check |
| Security | F4: `.mp4` added after the overwrite prompt | Fixed: a second prompt |
| Security | F5, F6: encoder start after cancel; no start deadline | Fixed |
| Security | F7: redaction stops at whitespace | Open (§9) |
| Architecture | The export window preloaded images the check had not looked at | Fixed: both use `usedAssets` |
| Architecture | Retry skipped main's check | Fixed: Retry checks again and refuses if the project changed |
| Architecture | An encoder crash showed the stdin error instead of FFmpeg's | Fixed |
| Architecture | Cancel during the final rename; scheduled sound keeps playing after the timer fallback; the export window imports `measureText` from the editor folder | Open (§8) |
| UI | Export check errors, save dialog error, disabled reasons, aria-live, role alert, task stage separator, aside wording | Fixed |
| UI | Fullscreen button; fixed 640 px and 360 px widths; `text-[11px]` sizes; toast over the controls; preset radios without arrow keys; no focus trap in the Tasks popover | Open (§8, §10) |
| QA | No defects. Gaps: live sync in the editor and Preview, exported gain level, missing media in the dialog e2e, a second waveform, the software encoder | Recorded in §2 and §8 |

## 8. Known limitations

- **AUDIO-01 AC1 in the editor and Preview is NOT VERIFIED.** Only the export's sync is measured.
- **AUDIO-02 AC2:** that gain is exported is shown through the shared mix plan, not by measuring an exported file.
- **EXPORT-01 AC2:** run on macOS with VideoToolbox only.
- **Cancel during the final rename:**
  - The finished file may be left in place while the task shows "Cancelled".
  - The window for this is milliseconds.
- **Audio after the timer fallback:** if the audio device starts late, sound that was already scheduled plays and can drift from the picture.
- **UI:**
  - the Export dialog (640 px) and the Tasks popover (360 px) do not shrink below a 1280×720 window;
  - some captions use an 11 px size instead of a token;
  - preset radios need Tab, not the arrow keys;
  - the Tasks popover has no focus trap.
- **Not run:** Windows (B-05) and the minimum tier (B-06).

## 9. Remaining risks

- **Path redaction** stops at whitespace. A path the job does not know about, and that contains a space, could leak in part. The output, temp and staging paths are replaced exactly first.
- **Export speed** with rendering in the window is not measured on the minimum tier.
- **The shippable FFmpeg** is an LGPL build (DEV-033), and it gates release.

## 10. Owner decisions needed

1. **Approve M4** for merging, after reviewing the pull request.
2. **The design deviations in §4:**
   - Preview without subtitles, speed, fullscreen and the workflow buttons;
   - the Export dialog without a preview frame, choosing the folder in the system save dialog.

   Recommended: accept for M4 and add them to DD-18; the screenshots stay the target.
3. **Retry** checks the export again and refuses if the project changed, asking for a new export from the dialog. Recommended: as built.
4. **The PARTIAL and NOT VERIFIED criteria** in §2 and §8 move to later milestones. Recommended: accept, with the live sync measurement as the first follow-up.
5. **What closes on approval.** Recommended:
   - DEV-048 and DEV-071 close;
   - DEV-049 closes for macOS, with Windows carried under B-05 and the LGPL build under DEV-033;
   - the M4 part of DEV-091 closes (STORY-01, SYS-07 and AUDIO-03 stay open);
   - the M4 subset of DEV-110 closes (EXPORT-02, EXPORT-04 AC2, TASK-02 and TASK-03 stay open).

**Owner response (2026-12-13).** "Approve M4 and all four decisions as recommended; I'll merge PR #9." Recorded as:
- DEV-048 and DEV-071 COMPLETED;
- DEV-049 COMPLETED for macOS, with Windows under B-05 and the LGPL build under DEV-033;
- the DEV-091 M4 part and the DEV-110 subset COMPLETED, with the rest left for later milestones;
- the design deviations in §4 added to DD-18;
- Retry stays as built;
- the PARTIAL and NOT VERIFIED criteria move to later milestones, with the live sync measurement first.

## 11. Next milestone

The next milestone starts only when the owner approves (ROADMAP §6).

## Change history

| Date | Change |
|---|---|
| 2026-12-13 | Created at the end of M4 |
| 2026-12-13 | Owner approval recorded in §10 |
