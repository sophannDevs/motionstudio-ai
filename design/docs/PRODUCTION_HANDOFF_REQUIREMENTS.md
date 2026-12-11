# Production handoff requirements

The approved v2 prototype shows **what** MotionStudio AI does and how it feels. This document lists what a production build must add or change that the prototype could not or did not deliver. Each requirement has a unique ID, a priority, the prototype's current behaviour (with source references), the expected behaviour, dependencies and testable acceptance criteria.

- **Target stack** (from the original brief, §38): React + TypeScript + Tailwind CSS + Lucide icons, modular components, packaged as an **Electron** desktop app (Windows first: the demo paths are `D:\MotionStudio\…`).
- **Hard constraints carried over from the brief:** local-first processing; no cloud call without a configured provider; every paid cloud request asks for confirmation (no threshold option); hardware and model numbers shown to users must come from real detection, never placeholders; status never by colour alone; undo for destructive actions.
- **Priorities:** **P0** required for a first usable release (create → edit → export works end to end on real data); **P1** required for the product as designed; **P2** can follow.
- **Traceability:** "Findings" refers to `AUDIT_REPORT.md`; "H" items are handoff discrepancies listed there.

## Overview

| ID | Requirement | Priority | Depends on | Closes findings |
|---|---|---|---|---|
| REQ-01 | Shared project state across all screens | P0 | — | X07 (partly), H04, H07, H10, H21 |
| REQ-02 | Editor in/out range reaches Export | P1 | REQ-01, REQ-11 | E18 (partly) |
| REQ-03 | One ordering model for layers and timeline tracks | P1 | REQ-01, REQ-07 | E19 (partly) |
| REQ-04 | Final keyboard-shortcut map, one registry | P1 | REQ-01 | E45 (partly), H02, H03, H17 |
| REQ-05 | Routing with deep links to tabs, items and steps | P1 | REQ-01 | X01 (partly), C06 (partly), S10 (partly) |
| REQ-06 | One reusable notification system | P1 | — | X24 (partly), H05, H11, H18, H20 |
| REQ-07 | Real animation engine (scene graph, keyframes, playback) | P0 | REQ-01 | — |
| REQ-08 | Real local AI models (download, run, schedule) | P1 | REQ-01, REQ-10 | — |
| REQ-09 | Real voice synthesis, cloning with consent, lip sync | P1 | REQ-08, REQ-10 | — |
| REQ-10 | Real project persistence (save, open, autosave, recovery) | P0 | REQ-01 | H09 |
| REQ-11 | Real rendering and export | P0 | REQ-07, REQ-10, REQ-01 | — |
| REQ-12 | Component, token and content consistency | P1 | — | X23, X26, X27, S38, C48 (partly), H01, H06, H08, H12–H16, H19 |

Suggested build order: REQ-01 → REQ-10 → REQ-07 → REQ-12 / REQ-06 / REQ-05 / REQ-04 (in parallel) → REQ-03 → REQ-11 → REQ-02 → REQ-08 → REQ-09.

---

## REQ-01 · Shared project state

**Priority:** P0 · **Depends on:** — · **Enables:** REQ-02, REQ-03, REQ-04, REQ-05, REQ-07, REQ-10, REQ-11

**Prototype today.** Each artboard is an isolated component with its own copy of the demo data and its own state (Claude Design canvas constraint). Examples:
- Scenes exist as `SC0` (`AIStudio.dc.html`), `S0` (`Storyboard.dc.html`), `SCENES` (`Main`, `Preview`, `Export`): same values, separate copies.
- Background tasks exist as `TASKS0()` (`Main.dc.html:793`, progress 0–100, statuses `run/queue/fail`), `T0` (`Models.dc.html`, progress 0–1, `run/queued/failed`) and `J0` (`Export.dc.html`); failed-task progress differs (X07, H10).
- Edits made in one screen (a renamed scene, a regenerated voice line, a review note, a cast change) are not visible in any other screen. "Send 11 clips to timeline" (Voice) is a link that passes no data (H07).

**Expected behaviour.**
- One project store (e.g. Zustand or Redux Toolkit in the renderer, backed by the main process for persistence) holding: project metadata, scenes, cast, assets, voice profiles, dialogue lines and takes, subtitle cues per language, layers, tracks, clips, keyframes, review notes, export presets, and the task queue.
- Every screen reads and writes the same store through typed selectors and actions; no screen owns a private copy of project data.
- One task service (main process) owns background tasks: queue, GPU slot limit (2 by default), progress 0–1, status enum `queued | running | failed | done | cancelled`, error text and a "fix" link target. Editor popover, Task center and Export Manager subscribe to it.
- Undo/redo is per project and covers every screen that edits project data (see INTERACTION_SPEC §Undo).

**Acceptance criteria.**
1. Renaming scene 3 in Storyboard shows the new name in AI Studio, the editor timeline ruler, Preview's scene segments and Export's "Single scene" picker without reload.
2. A voice line regenerated in Voice Studio appears as the new take on the editor's Voiceover track and in Preview playback.
3. Editor task popover, Models › Task center and Export › Export Manager show identical task names, statuses and progress (same values, same units) at all times. Export jobs obey the same GPU slot limit (Export's prototype queue runs one job at a time).
4. Review notes added in Preview appear as timeline markers in the editor and can be opened from there (H04).
5. No React component imports demo constants directly; demo data enters only through a seed/fixture loader (see MOCK_DATA_SPEC).

---

## REQ-02 · Editor in/out range reaches Export

**Priority:** P1 · **Depends on:** REQ-01, REQ-11 · **Finding:** E18 (partly fixed)

**Prototype today.** The editor sets and clears a range with I, O and Alt+X (`setIn`, `setOut`, `clearRange`, `Main.dc.html:868`). The range drives loop playback and the AI Director's scope. Export has its own range controls (`scope: 'all' | 'scene' | 'custom'`, `rin`, `rout`, clamping note) that start at defaults (`Export.dc.html`), because nothing is shared.

**Expected behaviour.**
- The in/out range is project state (REQ-01). Export opens with **Custom range** pre-selected and filled from the editor range when one is set; otherwise **Entire project**.
- Editing the range in Export updates the editor range (same field), and both clamp to `0 … project duration` on frame boundaries at the project fps.
- Preview shows the range on its scrub bar and can loop it.

**Acceptance criteria.**
1. Set I at 00:12:00 and O at 00:36:00 in the editor → open Export → "Custom range 00:12–00:36" is selected and the duration/size estimate reflects 24 s.
2. Change the Export range to 00:10–00:20 → return to the editor → the timeline shows the new range.
3. Alt+X in the editor clears the range; Export then defaults to Entire project.
4. Out-of-range or inverted values are corrected with an inline message, never silently.

---

## REQ-03 · One ordering model for layers and timeline tracks

**Priority:** P1 · **Depends on:** REQ-01, REQ-07 · **Finding:** E19 (partly fixed)

**Prototype today.** Layers (`L0()`, Layers panel, `dragLayer` at `Main.dc.html:~1100`) and tracks (`T0()`, `reorder`/`moveTrack` at `Main.dc.html:~949–955`) are separate lists. Track hide/lock propagate to their layers, but reordering one list does not reorder the other.

**Expected behaviour.**
- A single scene graph defines z-order. Visual tracks (background, character, object, effect, text, subtitle, camera) are views of that graph; audio tracks (voiceover, music, SFX) are a separate, ordered audio list.
- Dragging a layer in the Layers panel moves its track to the matching position in the timeline, and vice versa. Groups move as one.
- Camera stays pinned to the top of visual tracks; new tracks insert directly above the selected track (never above Camera).
- Visibility and lock are one property shared by layer and track; mute/solo apply to audio tracks only.

**Acceptance criteria.**
1. Drag "Mia" above "Alex" in Layers → Mia renders in front of Alex on the canvas and her track moves above Alex's track.
2. Drag the "Objects" track below "Characters" → the Layers panel reflects the same order.
3. Undo restores both orders in one step.
4. A new track is never created above Camera.

---

## REQ-04 · Final keyboard-shortcut map, one registry

**Priority:** P1 · **Depends on:** REQ-01 · **Finding:** E45 (partly fixed) · **H02, H03, H17**

**Prototype today.**
- Settings › Keyboard shortcuts (`KS`, 43 entries, `Settings.dc.html`) is labelled the master list and says "the editor uses exactly these keys".
- The editor's registry (`SK` 50 entries, `KMAP` 61 key strings, `REMAP` for retired combos, `Main.dc.html:783–790`) also binds Ctrl+X, Ctrl+A, Shift+H, Ctrl+], Ctrl+[, Alt+X, Ctrl+' and Alt+1–6, which Settings does not list (H02).
- Shortcuts customised in Settings are stored (`motionstudio.settings.v1`) but never reach the editor.
- J/K/L shuttle was not added because K = add keyframe and L = loop (E45).
- Settings › Default workspace offers a "Subtitles" workspace that the editor does not have (H03).
- Ctrl+E, Ctrl+N, Ctrl+O, Ctrl+, and Ctrl+Shift+V open the command palette pre-filtered instead of running the action, because artboards can only navigate through links (H17).

**Expected behaviour.**
- One shortcut registry module (action id → default binding → scope) shared by every screen, the command palette, menus (shown as accelerators), tooltips, Help and Settings.
- Scopes: global (app), editor, timeline, canvas, dialog. Text inputs never trigger single-key shortcuts.
- Settings edits the user bindings in that registry, detects conflicts within a scope and offers reset per action and for all.
- Decide J/K/L: either (a) adopt J/K/L shuttle and move "add keyframe" and "loop" to other keys, or (b) keep K/L and document that shuttle uses Shift+J / Shift+L. Record the decision in the registry and Help.
- Workspace list is one constant used by the editor's workspace menu and Settings' default-workspace option.

**Acceptance criteria.**
1. Every binding that works in the editor appears in Settings, the command palette and Help, with the same key text.
2. Rebinding "Split clip" from S to Ctrl+B in Settings changes the editor behaviour, the menu accelerator and the tooltip immediately; S no longer splits.
3. Assigning a key already used in the same scope shows a conflict with "Replace" / "Cancel".
4. Single-letter shortcuts never fire while typing in an input, textarea, select or contenteditable.
5. The Default workspace option list equals the editor's workspace list.

---

## REQ-05 · Routing with deep links to tabs, items and steps

**Priority:** P1 · **Depends on:** REQ-01 · **Findings:** X01, C06, S10 (all partly fixed)

**Prototype today.** Navigation is plain links between artboards (`<a href="Voice.dc.html">`); a target always opens at its default tab and item. Links whose label names a tab land on the default tab (C06): "Open lip-sync editor" and "Edit visemes" open Voice on Conversation; "Motion library" opens Library on Assets; "Open Task center" and "AI Models › Processing & cloud" open Models on Models. AI Studio's "Leave AI Studio?" confirm guards its header links but not the Workflow bar links (S10).

**Expected behaviour.**
- Client-side router (e.g. React Router with hash or memory history in Electron) with typed routes, e.g. `/voice/lipsync?line=06`, `/library/motion`, `/models/tasks?task=t5`, `/characters/robo/rigging`, `/editor?scene=3&t=24.0`, `/export?range=12-36`.
- Every in-app link that names a destination tab or item opens exactly there.
- A route-leave guard API: screens with unsaved or in-progress work (AI Studio wizard, dialogs with edits) can block navigation from **any** source: header, Workflow bar, menus, palette, back button.
- Browser-like back/forward between screens (Alt+← / Alt+→).

**Acceptance criteria.**
1. Each of the links listed in C06 opens the named tab (and item where given).
2. From AI Studio step 3, clicking any Workflow bar step shows "Leave AI Studio?" with Stay / Leave; Stay keeps the wizard state.
3. A Task center row's "Fix in Characters" opens Character Studio on the failing character's Rigging tab.
4. Reloading the window restores the current route.

---

## REQ-06 · One reusable notification system

**Priority:** P1 · **Depends on:** — · **Finding:** X24 (partly fixed) · **H05, H11, H18, H20**

**Prototype today.** The pattern is documented in DesignSystem (one toast at a time, message + one action, 5 s with an action, 2.6 s without; undo first, confirm only when undo is impossible). Only the editor implements four variants (`toast(m, kind, undo, …)` at `Main.dc.html:816`, durations 3.4 s / 6 s / 7 s for errors). Export and Models use 3.5 s / 6 s; other screens have their own toast code (H05).

**Expected behaviour.**
- One `NotificationProvider` + `useToast()` API: `toast({ kind: 'success'|'info'|'warning'|'error', message, action?: { label, run }, undo?: () => void, duration? })`.
- Default durations per the design-system rule (5 s with an action or undo, 2.6 s otherwise; errors stay until dismissed or 7 s, decided once). Hover or focus pauses the timer.
- A toast's Undo reverts exactly the action it announced (a command id in the history), never simply the newest history entry (H18). Failures are reported as failures, never swallowed (H20).
- Errors use `role="alert"`, others `role="status"`; every variant has an icon and text (not colour alone).
- Long-running work reports through the task service (REQ-01), not toasts; toasts only announce start/finish/failure with a link to the task.
- Destructive actions use undo toasts; confirmations only when undo is impossible (e.g. deleting files on disk, revoking a cloned voice).

**Acceptance criteria.**
1. All screens import the same component; no screen defines its own toast markup or timers.
2. Durations match the documented rule everywhere (automated test over the API).
3. Screen readers announce errors immediately and other toasts politely.
4. Every delete that can be undone shows Undo and restores the item exactly (including selection and position).

---

## REQ-07 · Real animation engine

**Priority:** P0 · **Depends on:** REQ-01 · **Enables:** REQ-03, REQ-11

**Prototype today.** The editor canvas is DOM/CSS: layers are positioned elements, characters are CSS-drawn figures, keyframes `{prop, t, value, ease}` are evaluated per property in JS (`PROPS`, `EASE`, `bezY`), and playback uses `requestAnimationFrame`. Character rigs (15 bones, IK) are illustrated, not solved; poses, expressions and mouth shapes swap drawings.

**Expected behaviour.**
- A renderer independent of the UI (WebGL2/Canvas via PixiJS or similar) drawing the scene graph at the project resolution and fps, with a preview resolution option (Full / ½ / ¼) and proxy media.
- Keyframe model: per-property tracks, linear / ease in / ease out / ease in-out / hold / custom bezier, motion paths, parenting; deterministic evaluation at any time t (same result in preview and export).
- Character support: static images, sprite sheets (poses × mouths), and skeletal rigs with bone hierarchy, IK chains for arms and legs, mesh or part-based skinning; expressions and visemes as switchable part sets.
- Camera layer: position, zoom, rotation, shake; safe-area overlays.
- Audio playback synchronised to the timeline (Web Audio), with waveform rendering.

**Acceptance criteria.**
1. The Kafka demo (5 scenes, 2 characters, camera moves, 11 lines) plays at 30 fps in preview at 1080p on the reference hardware class (RTX 4060 Laptop) without dropped frames at ½ preview resolution.
2. A frame rendered by the preview and the same frame rendered by export (REQ-11) are pixel-identical at the same resolution (tolerance only for video codec).
3. Moving the playhead to any time shows the evaluated state of every keyframed property; scrubbing is responsive (< 50 ms per frame on the demo).
4. Alex's arm IK reaches a target dragged on the canvas, with bone limits respected.

---

## REQ-08 · Real local AI models

**Priority:** P1 · **Depends on:** REQ-01, REQ-10

**Prototype today.** All AI is simulated: AI Studio generation and the AI Director return scripted plans; background removal, auto-rig, pose and segmentation show canned results; model downloads advance timers; "Test" results are fixed; hardware values are illustrative (Ryzen 7 7840HS, RTX 4060 Laptop 8 GB, 32 GB RAM). Processing modes Local only / Hybrid / Cloud only and the paid-request confirmation exist as UI only (`Models.dc.html`). See PROTOTYPE_LIMITATIONS.

**Expected behaviour.**
- Model manager in the main process: catalogue with versions, sizes, licences, hardware requirements; download with resume, checksum verification, disk-space check; install/remove/update; storage under the configured models folder (default `D:\MotionStudio\Models`).
- Real hardware detection (CPU, GPU, VRAM, RAM, disk) used for compatibility badges; no hard-coded values.
- Runtimes as sidecar processes with a stable IPC contract: Ollama (Qwen2.5 7B/14B) for planning and the AI Director; rembg/U²-Net, BiRefNet, SAM 2 for cutout/segmentation; MediaPipe Pose for auto-rig; Whisper for subtitles; Rhubarb for lip sync; optional image/video generation where hardware allows.
- AI Director and AI Studio produce **structured plans** (JSON schema of edits) validated against the current project before they are shown; applying a plan is one undoable step.
- All jobs go through the task service (REQ-01) with GPU slot limits, cancellation, progress and actionable errors.
- Cloud providers only when configured; API keys in the OS credential store (never in project files or logs); Local only mode makes **zero** network requests for AI; every paid request shows provider, model, data sent and estimated cost and waits for confirmation; spending limit enforced.

**Acceptance criteria.**
1. With "Local only", network monitoring shows no outbound AI requests during generation, cutout, voice and subtitles.
2. Removing the background of a character image produces a transparent PNG saved in the project, with an editable mask.
3. A failed job shows the real error and a working retry/fix path; cancelling frees the GPU slot.
4. Hardware panel values match the machine (verified against OS tools).
5. In Hybrid/Cloud modes, a paid request without confirmation is impossible (unit-tested at the IPC boundary).

---

## REQ-09 · Real voice synthesis, cloning with consent, lip sync

**Priority:** P1 · **Depends on:** REQ-08, REQ-10

**Prototype today.** Voice Studio simulates generation (timers, canned waveforms), takes and approvals; Piper is shown without emotion/pitch control; the clone-a-voice dialog collects consent statements and a consent document reference but creates a profile without audio processing; lip-sync visemes and timing are illustrative; "Auto-sync from audio (Rhubarb)" is simulated.

**Expected behaviour.**
- Local TTS (VoxCPM2 primary, Piper fast fallback) generating per-line audio with speaker, emotion, speed, pitch and pauses; deterministic file naming in the project folder; takes kept with metadata.
- Pronunciation lexicon applied to synthesis (per project and global), including Khmer and Korean.
- Voice cloning only after the consent flow: speaker identity, recording of a consent statement (or signed document), the three consent checkboxes, storage of the consent record with the profile, and **Revoke** that deletes the cloned model and blocks its use.
- Lip sync from audio (Rhubarb or equivalent) to the shared mouth set (Closed/Rest, A/I, E, O, U, M/B/P, F/V), editable on the timeline.
- Generated clips land on the Voiceover track at the line's scene time (REQ-01).

**Acceptance criteria.**
1. "Generate missing / changed" creates audio for every line without audio, reports progress per line and can be stopped.
2. A cloned voice cannot be created without all consent fields; revoking removes it from every picker and from disk.
3. Lip-sync keys for a generated line align within ±1 frame of phoneme boundaries reported by the aligner.
4. Khmer and Korean lines synthesise with the matching voices and respect the lexicon.

---

## REQ-10 · Real project persistence

**Priority:** P0 · **Depends on:** REQ-01

**Prototype today.** Nothing project-related is saved. The header chip says "Saved locally" (and the editor shows Unsaved → Saving… → Saved), but only preferences persist, and only on Home (`motionstudio.home.prefs`), Welcome (`motionstudio.welcome.prefs`) and Settings (`motionstudio.settings.v1`) (H09). Open Project reads no file; imports are kept in memory for the session.

**Expected behaviour.**
- Project format: a folder (`<name>.msproj/`) with a versioned `project.json` (schema + migrations), `assets/`, `audio/`, `renders/`, `cache/` (cache can be deleted safely). Media referenced by relative path; missing-media relinking.
- Save (Ctrl+S), Save As, Open (Ctrl+O), recent projects list, autosave (interval from Settings) and crash recovery from the last autosave.
- The save indicator reflects real state: Unsaved changes → Saving… → Saved (time) → Save failed (with reason and retry).
- Preferences in the app data folder (not project files); per-screen view preferences may stay in local storage.
- Import copies or links files (user choice), filed by type, with thumbnails and metadata extracted.

**Acceptance criteria.**
1. Create, edit, save, quit, reopen: every scene, layer, keyframe, clip, subtitle, voice take and review note is restored.
2. Killing the process mid-edit and relaunching offers to recover the autosave.
3. A project folder moved to another drive opens without missing media.
4. Saving to a full or read-only disk shows "Save failed" with the OS reason; no data loss.

---

## REQ-11 · Real rendering and export

**Priority:** P0 · **Depends on:** REQ-07, REQ-10, REQ-01

**Prototype today.** The Export dialog (platform presets, formats MP4/MOV/WebM/GIF/PNG sequence/WAV/MP3, codecs, aspect, resolution, fps, quality → bitrate, hardware acceleration, subtitles burn-in/sidecar, range) computes estimates, but rendering is simulated: progress comes from timers, files are not written, "Show in folder" does nothing real. The GIF memory error is a scripted example.

**Expected behaviour.**
- Render pipeline: frames from the animation engine (REQ-07) + mixed audio → FFmpeg (bundled) with hardware encoders where available (NVENC/QSV/AMF) and software fallback.
- Presets as in the prototype (YouTube 16:9 1080p, Shorts/TikTok/Reels 9:16, Facebook, Instagram Feed 4:5, Custom); reframing for other aspect ratios (blur / fit / fill) as shown.
- Subtitles: burn-in with the chosen style or sidecar `.srt` / `.vtt` per language.
- Export queue through the task service: GPU limit, pause/cancel/retry, per-job logs, accurate ETA, output size; "Show in folder" and "Open" via the OS.
- Pre-flight check (as on Preview's Export check tab): missing media, placeholder assets, offline voices, unresolved review notes.

**Acceptance criteria.**
1. Exporting the demo as YouTube 1080p H.264 produces a playable 60 s MP4, 1920×1080, 30 fps, with audio in sync (±1 frame) and burnt-in subtitles when chosen.
2. The 9:16 export reframes per the chosen fit mode; safe areas match Preview's guides.
3. Cancelling an export removes the partial file; a failure shows the FFmpeg error summary and a retry.
4. Estimates (size, time) are within ±20 % of the actual result for the demo presets.

---

## REQ-12 · Component, token and content consistency

**Priority:** P1 · **Depends on:** — · **Findings:** X23, X26, X27, S38, C48 (partly fixed after handoff re-verification) · **H01, H06, H08, H12–H16, H19**

**Prototype today.**
- Button heights vary despite the documented sm 26 / md 28 / lg 32 scale: `.btn` is 26 px in Main, 28 px in most screens, 30 px in Home, AIStudio, Export and Preview, 34 px in Welcome; Characters and AudioText have inline 22–26 px buttons (X26, S38).
- Export's dialog has no Esc handling or focus trap and is a non-modal section; others trap focus and close on Esc (X27).
- Header bars differ in height and structure (40 / 47 / 48 px, padding-sized; none on Home and Welcome); AI Studio's Simulated pill has no explanatory title (X23). Character Studio always shows "Back to editor", even when reached from the workflow (S38).
- Welcome's theme palette, speaker accent colours and font loading differ between screens (H13–H15); some tab lists lack arrow-key navigation (H16); a confirm dialog puts the continue action first (H12).
- AudioText estimates reading speed from graphemes only; Voice estimates Khmer duration by syllables (C48).
- Preview draws Alex and Mia with skin colours that differ from the canonical cast (H01); Home says "10 templates" for 11 (H06); AI Studio's background picker lacks "Office · board wall" used by scenes 3–4 (H08).

**Expected behaviour.**
- Tokens (`assets/tokens/design-tokens.json`, `tokens.css`) are the only source of colours, sizes, radii and type; Tailwind theme generated from them.
- One component library (see COMPONENT_INVENTORY): Button (sm/md/lg), IconButton, Dialog (modal, focus trap, Esc, return focus), Drawer, Tabs, Menu, Toast (REQ-06), Workflow bar, Simulated/"Preview" badge (only while features are simulated).
- Shared text utilities for Khmer/Korean: grapheme segmentation (`Intl.Segmenter`), syllable/cluster-based duration and reading-speed estimates used by Voice and Subtitles alike.
- Content counts and names derive from data (template count from the template list, cast colours from the cast record), never typed into copy.
- Back/close targets come from navigation history (REQ-05), not fixed links.

**Acceptance criteria.**
1. An automated style audit finds no button outside 26/28/32 px, no colour outside the token set and no screen without the Khmer and Korean font fallbacks.
5. One AppHeader component (height, logo → Home, project chip, save state, Simulated badge with explanation) is used by every project screen; every tab list supports ←/→, Home and End.
2. Every dialog passes keyboard checks: focus moves in on open, Tab cycles inside, Esc closes (or asks if there are unsaved edits), focus returns to the opener.
3. The same Khmer subtitle line shows the same duration estimate in Voice and in Subtitles.
4. Character colours are identical on every screen and in exports.
