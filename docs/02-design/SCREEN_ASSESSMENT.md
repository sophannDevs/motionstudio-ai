# Screen assessment

Each of the 16 prototype artboards, with its features classified by how real they are in the prototype, what this assessment confirmed, and how the production screen should be built.

- **Date:** 2026-12-11 · **Branch:** `docs/prototype-assessment`
- **Sources:** [SCREEN_INVENTORY.md](../../design/docs/SCREEN_INVENTORY.md), [INTERACTION_SPEC.md](../../design/docs/INTERACTION_SPEC.md), [PROTOTYPE_LIMITATIONS.md](../../design/docs/PROTOTYPE_LIMITATIONS.md), the source in `design/prototype/project/`, and the checks in [PROTOTYPE_VERIFICATION_REPORT.md](PROTOTYPE_VERIFICATION_REPORT.md) (V-01 to V-08, scenarios such as MAIN-02).
- **Related:** [COMPONENT_REUSE_MATRIX.md](COMPONENT_REUSE_MATRIX.md) · [DESIGN_GAP_ANALYSIS.md](DESIGN_GAP_ANALYSIS.md) · [SHARED_STATE_ASSESSMENT.md](../03-architecture/SHARED_STATE_ASSESSMENT.md)

## Classification

| Class | Meaning in this document |
|---|---|
| FUNCTIONAL | Real logic that works in the prototype, in memory unless stated |
| PARTIALLY FUNCTIONAL | Part real; part missing, simulated, or limited to this screen |
| SIMULATED | The outcome comes from timers, canned data or a toast; nothing is processed |
| VISUAL ONLY | Static presentation with no behaviour behind it |
| NOT IMPLEMENTED | Required by the handoff requirements or the spec, but absent |
| NOT VERIFIED | Not checked in this stage (hands-on or the published canvas is needed) |

Two rules apply to every screen and are not repeated in each row:
- **Nothing persists** except preferences in Home, Welcome and Settings.
- **Nothing is shared between screens.** Every artboard starts from its own copy of the demo data ([SHARED_STATE_ASSESSMENT.md](../03-architecture/SHARED_STATE_ASSESSMENT.md)).

Evidence column: `S` = source reading, with file and line; `D` = handoff documents; `V-xx` or a scenario ID = the verification report.

Complexity is the relative effort to build the production screen: **S** small, **M** medium, **L** large, **XL** very large. It is an estimate for planning order, not a schedule.

---

## 1. Summary

| ID | Screen | File | Workflow step | Lines | Handlers fired (V-02) | Screenshot states (V-03) | Audit findings F / P (inventory) | Build | Complexity | Main requirements |
|---|---|---|---|---|---|---|---|---|---|---|
| SCR-01 | Home | `Home.dc.html` | 1 Create | 459 | 27 | 6 | 18 / 0 | Rebuild | M | REQ-10, REQ-05 |
| SCR-02 | Welcome | `Welcome.dc.html` | — | 214 | 4 | 4 | 8 / 0 | Rebuild | S | REQ-08, REQ-12 |
| SCR-03 | Library | `Library.dc.html` | 2 Import | 384 | 38 | 5 | 12 / 0 | Rebuild | M | REQ-01, REQ-10, REQ-05 |
| SCR-04 | Characters | `Characters.dc.html` | 3 Characters | 921 | 24 | 7 | 22 / 1 | Rebuild | XL | REQ-08, REQ-07, REQ-01 |
| SCR-05 | AI Studio | `AIStudio.dc.html` | 4 Prompt | 535 | 17 | 4 | 14 / 1 | Rebuild | L | REQ-08, REQ-01, REQ-05 |
| SCR-06 | Storyboard | `Storyboard.dc.html` | 5 Storyboard | 236 | 62 | 3 | 8 / 0 | Rebuild | M | REQ-01, REQ-05 |
| SCR-07 | Voice | `Voice.dc.html` | 6 Voices | 689 | 96 | 6 | 15 / 2 | Rebuild | XL | REQ-09, REQ-01 |
| SCR-08 | Editor (Main) | `Main.dc.html` | 7 Timeline | 1,345 | 270 | 8 | 45 / 4 | Rebuild | XL | REQ-07, REQ-01, REQ-02, REQ-03, REQ-04, REQ-06 |
| SCR-09 | Audio & Text | `AudioText.dc.html` | 7 (shares the editor's step) | 627 | 75 | 4 | 16 / 2 | Rebuild | L | REQ-08, REQ-11, REQ-06 |
| SCR-10 | Preview | `Preview.dc.html` | 8 Preview | 191 | 37 | 4 | — | Rebuild | M | REQ-07, REQ-01 |
| SCR-11 | Export | `Export.dc.html` | 9 Export | 374 | 39 | 4 | 11 / 2 | Rebuild | L | REQ-11, REQ-02, REQ-01 |
| SCR-12 | Models | `Models.dc.html` | — | 363 | 34 | 5 | 14 / 2 | Rebuild | L | REQ-08, REQ-01 |
| SCR-13 | Settings | `Settings.dc.html` | — | 334 | 17 | 6 | 13 / 0 | Rebuild | M | REQ-04, REQ-12, REQ-10 |
| SCR-14 | Design system | `DesignSystem.dc.html` | — (reference) | 314 | 9 | 5 | 4 / 0 | Dev-only reference | S | REQ-12 |
| SCR-15 | Workflow bar | `WorkflowBar.dc.html` | shared component | 45 | 0 | 3 | — | Port | S | REQ-05 |
| SCR-16 | Audit | `Audit.dc.html` | not product UI | 106 | 12 | 3 | — | Keep in `design/` only | — | — |

"Rebuild" means a new React screen built from the spec and the screenshots. No artboard can be copied into the app: the `.dc.html` format and its runtime are not exportable ([COMPONENT_REUSE_MATRIX.md](COMPONENT_REUSE_MATRIX.md) §1).

## 2. Feature totals

Counted from the per-screen tables below, one row per feature.

| Screen | Functional | Partly functional | Simulated | Visual only | Not implemented | Not verified | Total |
|---|---|---|---|---|---|---|---|
| SCR-01 Home | 2 | 2 | 2 | 1 | 0 | 1 | 8 |
| SCR-02 Welcome | 0 | 4 | 2 | 0 | 0 | 0 | 6 |
| SCR-03 Library | 1 | 3 | 2 | 1 | 1 | 0 | 8 |
| SCR-04 Characters | 2 | 4 | 5 | 0 | 0 | 0 | 11 |
| SCR-05 AI Studio | 1 | 4 | 3 | 0 | 0 | 0 | 8 |
| SCR-06 Storyboard | 2 | 0 | 3 | 0 | 1 | 1 | 7 |
| SCR-07 Voice | 4 | 3 | 3 | 0 | 0 | 0 | 10 |
| SCR-08 Editor | 10 | 5 | 5 | 0 | 2 | 0 | 22 |
| SCR-09 Audio & Text | 4 | 1 | 6 | 0 | 1 | 0 | 12 |
| SCR-10 Preview | 3 | 1 | 2 | 1 | 0 | 0 | 7 |
| SCR-11 Export | 4 | 0 | 3 | 1 | 2 | 0 | 10 |
| SCR-12 Models | 3 | 0 | 5 | 0 | 1 | 0 | 9 |
| SCR-13 Settings | 2 | 3 | 1 | 1 | 0 | 0 | 7 |
| SCR-14 Design system | 3 | 0 | 1 | 0 | 0 | 0 | 4 |
| SCR-15 Workflow bar | 1 | 0 | 0 | 1 | 1 | 0 | 3 |
| SCR-16 Audit | 1 | 0 | 0 | 1 | 0 | 0 | 2 |
| **Total** | **43** | **30** | **43** | **7** | **9** | **2** | **134** |

Read with care: one row is one *feature as listed here*, not a unit of effort. "Functional" means the logic works in the prototype's memory; almost none of it survives a reload or reaches another screen.

---

## SCR-01 · Home

Project dashboard and entry to the workflow: list, search, filters, New project dialog, help.

| ID | Feature | Class | Evidence and reason |
|---|---|---|---|
| F-HOM-01 | Project list: search, filters, sort, grid/list, favourites | PARTIALLY FUNCTIONAL | D: the "Last modified" sort does nothing; view, sort, filter and favourites persist in `localStorage` |
| F-HOM-02 | Rename, duplicate, delete with Undo | FUNCTIONAL | D, V-02: in memory; "moves to the system trash" only removes it from state |
| F-HOM-03 | Open a project, open a project file | SIMULATED | D: every project opens the editor's demo; the picked file is never read |
| F-HOM-04 | New project dialog: 5 start modes, validation, summary | PARTIALLY FUNCTIONAL | D: the entry is created; its settings are not applied anywhere; save is "(simulated)" |
| F-HOM-05 | Browse for or open a project folder | SIMULATED | D: toasts only |
| F-HOM-06 | Local AI card, storage, export badge | VISUAL ONLY | D: static text |
| F-HOM-07 | New project dialog focus trap and focus return | FUNCTIONAL | S: `trap` `Home.dc.html:~349`, `remember`/`restore` `:~347–348` |
| F-HOM-08 | Help dialog initial focus and backdrop click | NOT VERIFIED | D: INTERACTION_SPEC §14.3 marks both "not verified" (NV-08) |

**Confirmed or open gaps:** `.btn` is 30 px (CD-09). Delete asks for confirmation and also offers Undo (H11). "10 templates" vs 11 (H06).
**Production:** the list reads the real project index (REQ-10); Open loads the chosen project; one Dialog primitive (REQ-12).

## SCR-02 · Welcome

First-run setup: language, theme, AI processing mode, cloud choice, hardware check, model downloads, storage paths.

| ID | Feature | Class | Evidence and reason |
|---|---|---|---|
| F-WEL-01 | Language choice | PARTIALLY FUNCTIONAL | D: only step titles translate; stated in the UI |
| F-WEL-02 | Theme choice | PARTIALLY FUNCTIONAL | D: applies to this screen only |
| F-WEL-03 | Hardware detection | SIMULATED | D: fixed `HW` values revealed by a timer, labelled illustrative |
| F-WEL-04 | Recommended model downloads | SIMULATED | D: selection and size total are real; progress is a timer |
| F-WEL-05 | Cloud provider and storage paths | PARTIALLY FUNCTIONAL | D: stored and persisted; no keys; Browse is a toast |
| F-WEL-06 | Preferences persistence | PARTIALLY FUNCTIONAL | V-06: `localStorage`; no other screen reads it |

**Gaps:** `.btn` is 34 px (CD-09). Theme preview palette differs from Settings and the design system (H13).
**Production:** writes the app settings that Settings and Models read (REQ-01); real hardware detection (REQ-08).

## SCR-03 · Library

Asset, motion, effect and template libraries with an inspector.

| ID | Feature | Class | Evidence and reason |
|---|---|---|---|
| F-LIB-01 | Import by drop or browse | PARTIALLY FUNCTIONAL | D, V-06: real `File` objects and object URLs; session only; audio and video can't play |
| F-LIB-02 | Delete, duplicate, rename, replace, move with Undo | FUNCTIONAL | D, V-02: in memory |
| F-LIB-03 | Add to project | SIMULATED | D: sets a "Used in" flag; the editor never receives the asset |
| F-LIB-04 | Show in folder | SIMULATED | D: toast |
| F-LIB-05 | Motion preset preview and settings | PARTIALLY FUNCTIONAL | D: the CSS preview follows the settings; blend not previewed; settings never reach the editor |
| F-LIB-06 | Effects and transitions | VISUAL ONLY | D: preview thumbnails; "Apply" is a plain link to the editor |
| F-LIB-07 | Templates, including custom ones | PARTIALLY FUNCTIONAL | D: custom templates saved for the session; "Start a project…" opens Home without the template |
| F-LIB-08 | Open on a given tab (e.g. Motion) from a link | NOT IMPLEMENTED | NAV-01: always opens on `assets` (X01) |

**Production:** assets copied into the project folder (REQ-10) and shared with the editor's asset panel (REQ-01); tab routes (REQ-05).

## SCR-04 · Characters (Character Studio)

Cutout, body parts, rig or sprite poses, expressions, voice, lip-sync mouths, and a readiness checklist.

| ID | Feature | Class | Evidence and reason |
|---|---|---|---|
| F-CHR-01 | Create, rename, duplicate, delete characters with Undo | FUNCTIONAL | D, V-02: in memory; one-level Undo that restores the whole array (INTERACTION_SPEC §11) |
| F-CHR-02 | Background removal (U²-Net) | SIMULATED | S: `runCut` `:~635`, a 110 ms interval; the result is the same figure behind an SVG mask |
| F-CHR-03 | Brush mask, brush undo/redo, zoom, pan, compare | PARTIALLY FUNCTIONAL | D: real SVG mask strokes; no pixel matte; limit of 24 stroke groups |
| F-CHR-04 | Edge refine, feather, threshold | SIMULATED | D: CSS blur and drop-shadow; the "stale" flag is real |
| F-CHR-05 | Apply & save, export transparent PNG | PARTIALLY FUNCTIONAL | D: save sets `cut.saved`; export is a toast |
| F-CHR-06 | Auto-detect subject, pose, segmentation | SIMULATED | D: fixed box "Person · 0.98"; jittered landmarks |
| F-CHR-07 | Auto-rig | SIMULATED | D: 1.1 s timer; always succeeds |
| F-CHR-08 | Manual rigging: move joints, add or delete bones, re-parent, limits | PARTIALLY FUNCTIONAL | D: works in memory; IK toggles are flags with no solver; re-parent has no undo |
| F-CHR-09 | Expressions, lip-sync mouth images, sprite poses | PARTIALLY FUNCTIONAL | D: the picker stores the file name only |
| F-CHR-10 | Readiness checklist (`prepOf`) | FUNCTIONAL | S: `:~671–695`; computed from the character's state |
| F-CHR-11 | Voice preview; Add to current scene | SIMULATED | D: progress bar only; the editor never receives the scene change; not gated on Ready (H21) |

**Gaps:** 11 `.btn` elements are 24 px (CD-09); low-quality confirm button order (H12); cast colours differ from other screens (CD-13).
**Production:** cutout, detection and auto-rig as real background jobs through the task service (REQ-08); a raster mask editor; an IK solver; Add to scene gated on Ready.

## SCR-05 · AI Studio

Six-step wizard: content → asset mapping → scenes → voices → review plan → generate project.

| ID | Feature | Class | Evidence and reason |
|---|---|---|---|
| F-AIS-01 | Script parsing and statistics | FUNCTIONAL | D: `parse()` handles "Name: line" and `[directions]` |
| F-AIS-02 | Prompt and Topic modes | SIMULATED | D: output is always the Kafka demo; the UI says so |
| F-AIS-03 | Asset detection and mapping | PARTIALLY FUNCTIONAL | D: characters come from speakers; backgrounds and objects are fixed lists; an upload keeps its name only |
| F-AIS-04 | Storyboard and scene regeneration | SIMULATED | D: timers returning `SC0` |
| F-AIS-05 | Voice settings and preview | PARTIALLY FUNCTIONAL | D: settings reach the plan JSON; the preview has no audio |
| F-AIS-06 | Review plan and JSON | PARTIALLY FUNCTIONAL | D: edits flow into the JSON; layer and keyframe counts are constants |
| F-AIS-07 | Generate project: pause, resume, fail, retry, cancel | SIMULATED | D: real state machine on an 80 ms interval; nothing is produced |
| F-AIS-08 | Leave confirmation while generating | PARTIALLY FUNCTIONAL | S: `leaveTo` `:~385`; the WorkflowBar links bypass it (S10) |

**Gaps:** "Office · board wall" is used by scenes but not offered by the picker (H08).
**Production:** a local LLM returning the plan (REQ-08); generation through the task service; a dirty-state guard on every route (REQ-05).

## SCR-06 · Storyboard

Scene board with an inspector for prompt, timing, background, camera, transition, cast, dialogue and objects.

| ID | Feature | Class | Evidence and reason |
|---|---|---|---|
| F-STB-01 | Add, duplicate, split, merge, delete, reorder scenes, with 50-step undo | FUNCTIONAL | D, V-02 |
| F-STB-02 | Scene inspector, cast, dialogue and objects | FUNCTIONAL | D, V-02 |
| F-STB-03 | Regenerate | SIMULATED | D: 1.5 s timer; no new content |
| F-STB-04 | Scene preview | SIMULATED | D: a figure slides while a bar runs for the scene duration |
| F-STB-05 | Save status ("Saved locally") | SIMULATED | D: indicator only; nothing is stored (H09) |
| F-STB-06 | Open the editor at a scene | NOT IMPLEMENTED | D: the link opens the project start; the tooltip says so |
| F-STB-07 | Range select and keyboard reorder | NOT VERIFIED | D: marked "not verified" in the inventory (NV-09) |

**Gaps:** a fourth speaker-colour copy `WHO_C` (CD-12, PA-02).
**Production:** scenes from the shared store, so AI Studio, the editor, Preview and Export show the same scenes (REQ-01); deep link to the editor at a scene (REQ-05).

## SCR-07 · Voice (Voice Studio)

Dialogue lines, generation and takes, voice library with consent-gated cloning, lexicon, lip-sync editor.

| ID | Feature | Class | Evidence and reason |
|---|---|---|---|
| F-VOI-01 | Generate lines, single or bulk, at most 2 at once | SIMULATED | VOI-01: real queue on a 200 ms ticker; no audio |
| F-VOI-02 | Line status machine: missing, changed, queued, generating, review, approved | FUNCTIONAL | S: `restat` `:~428`, `ST` `:567` |
| F-VOI-03 | Takes: use, compare, diff | FUNCTIONAL | D: takes can't be deleted |
| F-VOI-04 | Playback, previews, Download WAV | SIMULATED | D: timers; the download is a toast |
| F-VOI-05 | Sync to scene timing | FUNCTIONAL | D: real retiming with "Undo sync" |
| F-VOI-06 | Send clips to the timeline | SIMULATED | D: the gate logic is real; the link passes no data (H07) |
| F-VOI-07 | Clone a voice with consent | PARTIALLY FUNCTIONAL | D: real file duration and consent validation; recording is a timer; no model |
| F-VOI-08 | Revoke consent | FUNCTIONAL | D: blocks generation with Undo; no confirmation (production note) |
| F-VOI-09 | Lip-sync editor | PARTIALLY FUNCTIONAL | D: markers and keys edit; visemes come from a text heuristic; edits are discarded when the take changes |
| F-VOI-10 | Pronunciation lexicon | PARTIALLY FUNCTIONAL | D: add, update, remove; never applied to synthesis |

**Gaps:** speaker colours differ from AudioText, AI Studio and Storyboard (CD-11, CD-12). The Khmer and Korean voices are configured for VoxCPM2 (`Voice.dc.html:351`), a technology assumption (TR-05).
**Production:** real TTS through the task service with failure and retry (REQ-09); the lexicon reaches the engine; consent records stored with the project.

## SCR-08 · Editor (Main)

Canvas, layers, inspector, timeline, keyframes, AI Director, command palette, workspaces. The largest artboard: 1,345 lines, 116 state keys, 270 handlers.

| ID | Feature | Class | Evidence and reason |
|---|---|---|---|
| F-EDI-01 | Layer tree: select, rename, group, lock, hide, reorder | FUNCTIONAL | S: `reorder` `:949`; MAIN-03 |
| F-EDI-02 | Canvas: render the scene at the playhead, select and move objects, nudge, zoom, guides | FUNCTIONAL | D, V-02, V-03 |
| F-EDI-03 | Timeline clips: select, move, trim, split, snapping, copy and paste | FUNCTIONAL | MAIN-05; S: `split` `:921` |
| F-EDI-04 | Keyframes with easing (bezier, hold) and evaluation | FUNCTIONAL | MAIN-04, MAIN-04b; S: `EASE` `:719`, `ev` `:834` |
| F-EDI-05 | Playback, loop, scrubbing | FUNCTIONAL | S: requestAnimationFrame `:844`, `:846`; MAIN-06 |
| F-EDI-06 | Undo and redo: 100 entries, named steps, 1.5 s merge | FUNCTIONAL | MAIN-07; S: `act` `:820`, `hist` `:821` |
| F-EDI-07 | In/out range (I, O, Alt+X) | PARTIALLY FUNCTIONAL | MAIN-02: drives loop and AI scope and is undoable; EXP-01: never reaches Export (E18) |
| F-EDI-08 | Layer order and track order | PARTIALLY FUNCTIONAL | MAIN-03, MAIN-03b: two separate orders; tracks can't be reordered (E19) |
| F-EDI-09 | Shortcut registry | PARTIALLY FUNCTIONAL | D: 50 actions in `SK`; Settings customisations are never read (H02); five shortcuts open the palette instead of acting (H17) |
| F-EDI-10 | J/K/L shuttle | NOT IMPLEMENTED | MAIN-06: J unbound, K adds a keyframe, L toggles loop (E45) |
| F-EDI-11 | Command palette | FUNCTIONAL | D, V-02 |
| F-EDI-12 | Workspaces and panel layout | FUNCTIONAL | D, V-02 |
| F-EDI-13 | Import local files | PARTIALLY FUNCTIONAL | D: real name, size, image preview and media duration; session only; not copied into a project |
| F-EDI-14 | Inspector by object kind | FUNCTIONAL | D, V-02 |
| F-EDI-15 | AI Director planning | SIMULATED | D: regex planner (INTERACTION_SPEC §6.3) |
| F-EDI-16 | AI plan apply and undo as one step | FUNCTIONAL | D: `applyPlan` `:~1042` applies real document operations through `act` |
| F-EDI-17 | Background task popover | SIMULATED | MAIN-09: 1 s timer; progress 0–100 |
| F-EDI-18 | Save and autosave status | SIMULATED | D: label and toast only |
| F-EDI-19 | Audio: meters, volume, fades | SIMULATED | D: no sound |
| F-EDI-20 | Camera Track, motion presets, parallax, non-Alex poses | SIMULATED | D: labelled "(simulated)" in the UI |
| F-EDI-21 | Toasts with Undo | PARTIALLY FUNCTIONAL | MAIN-08: durations off-rule; MAIN-08b: Undo targets the newest entry (H18) |
| F-EDI-22 | Open at a scene or time from another screen | NOT IMPLEMENTED | D: links are bare file names (X01, REQ-05) |

**Production:** the largest rebuild. The algorithms (evaluation, easing, history, document operations) are worth porting as typed modules with these scenarios as tests ([COMPONENT_REUSE_MATRIX.md](COMPONENT_REUSE_MATRIX.md) CMP-46 to CMP-49). The canvas and timeline need a renderer chosen by experiment (TE-03).

## SCR-09 · Audio & Text

Audio clip editor with mixer and envelope, and the subtitle editor with languages, translation and SRT/VTT.

| ID | Feature | Class | Evidence and reason |
|---|---|---|---|
| F-AUD-01 | Audio clips: split, trim, move, fades, speed | FUNCTIONAL | D: edits the data; no audio is processed; nudges have no undo |
| F-AUD-02 | Playback and level meters | SIMULATED | D: 100 ms timer; meters follow a sine |
| F-AUD-03 | Master LUFS and dBTP | SIMULATED | D: formula calibrated to −14 / −1 |
| F-AUD-04 | Noise reduction, remove silences, sync, beat detection | SIMULATED | D: fixed results, e.g. 118 BPM |
| F-AUD-05 | Library preview | PARTIALLY FUNCTIONAL | D: imported files play through `Audio`; stock sounds are silent |
| F-AUD-06 | Music volume envelope keyframes | FUNCTIONAL | D: INTERACTION_SPEC §8.2 |
| F-AUD-07 | Subtitle cues: edit, split, merge, validate, CPS warnings | FUNCTIONAL | D: text, time and speaker edits have no undo |
| F-AUD-08 | Auto-generate subtitles (Whisper) | SIMULATED | D: 1.3 s timer restores `SUBS` |
| F-AUD-09 | Translate (Qwen2.5 7B) | SIMULATED | D: 1.2 s timer and a sample dictionary |
| F-AUD-10 | SRT/VTT import and export | FUNCTIONAL | V-06: real `FileReader` and Blob download; errors swallowed (H20); VTT text not escaped |
| F-AUD-11 | Send titles to the editor | SIMULATED | D: toast "(simulated)" |
| F-AUD-12 | Delete an audio clip | NOT IMPLEMENTED | D: INTERACTION_SPEC §8.1 |

**Gaps:** the WorkflowBar shows step 7, the same as the editor. Dialogs have no focus trap.
**Production:** a real audio engine and mixer; Whisper and the LLM through the task service (REQ-08); one undo stack shared with the editor (REQ-06).

## SCR-10 · Preview

Playback review with notes, guides, crops and an export checklist.

| ID | Feature | Class | Evidence and reason |
|---|---|---|---|
| F-PRV-01 | Playback clock, scrubbing, scene jumps, subtitle timing | FUNCTIONAL | D: 50 ms clock |
| F-PRV-02 | Safe areas and crop guides | FUNCTIONAL | D, V-03 (`preview-safe-areas-9x16`) |
| F-PRV-03 | Review notes with markers and Undo | FUNCTIONAL | D: in this screen only; not linked to the editor (H04) |
| F-PRV-04 | Export check | PARTIALLY FUNCTIONAL | D: five fixed "Ready" rows plus two computed warnings |
| F-PRV-05 | Scene picture | VISUAL ONLY | D: a fixed illustration; editor edits never appear; skin colours differ (H01) |
| F-PRV-06 | Audio and mute | SIMULATED | D: mute changes an icon and a toast |
| F-PRV-07 | Frame cache and quality | SIMULATED | D: CSS blur; playback never waits for the cache |

**Production:** renders real frames from the animation engine (REQ-07); notes shared with the editor timeline (REQ-01).

## SCR-11 · Export

Export dialog and Export Manager.

| ID | Feature | Class | Evidence and reason |
|---|---|---|---|
| F-EXP-01 | Presets, formats, codecs and compatibility rules | FUNCTIONAL | D: INTERACTION_SPEC §10 |
| F-EXP-02 | Range: entire project, single scene, custom, with validation | FUNCTIONAL | D: `range()`; custom fields start at constants (EXP-01) |
| F-EXP-03 | Quality vs bitrate, and toggles | FUNCTIONAL | D: rules disable options with reasons |
| F-EXP-04 | File size and time estimates | SIMULATED | D: illustrative formulas; "364 GB free" is static |
| F-EXP-05 | Queue and job state machine: pause, cancel, retry, undo | FUNCTIONAL | EXP-02: one job at a time on a 300 ms tick |
| F-EXP-06 | Rendering and progress | SIMULATED | D: timer; no file is written |
| F-EXP-07 | Browse, play, open folder, copy details | SIMULATED | D: toasts |
| F-EXP-08 | Resource meters | VISUAL ONLY | D: illustrative |
| F-EXP-09 | Use the editor's in/out range | NOT IMPLEMENTED | EXP-01 (E18, REQ-02) |
| F-EXP-10 | Esc to close and focus trap | NOT IMPLEMENTED | EXP-03 (X27) |

**Production:** a real render pipeline with FFmpeg (REQ-11); the queue in the shared task service (REQ-01); the range taken from the editor (REQ-02).

## SCR-12 · Models (AI Model Manager)

Local models, processing and cloud settings, task center.

| ID | Feature | Class | Evidence and reason |
|---|---|---|---|
| F-MOD-01 | Filters and search | FUNCTIONAL | D, V-02 |
| F-MOD-02 | Model status machine and GPU-limit scheduler | FUNCTIONAL | MOD-01: GPU limit 2; in this screen only |
| F-MOD-03 | Routing rules, spending limit, paid-call confirmation, undo | FUNCTIONAL | D, V-03 (`models-paid-confirm`) |
| F-MOD-04 | Download, install, test models | SIMULATED | D: timers |
| F-MOD-05 | Hardware values and scan | SIMULATED | D: fixed values |
| F-MOD-06 | API-key test | SIMULATED | D: a length check |
| F-MOD-07 | Cloud usage and costs | SIMULATED | D: canned figures |
| F-MOD-08 | Task progress and failures | SIMULATED | MOD-01: 400 ms interval; progress 0–1 |
| F-MOD-09 | Open on the Task center tab from a link | NOT IMPLEMENTED | NAV-01: always opens on `models` (X01) |

**Production:** real model management and hardware detection (REQ-08); the task center reads the shared task service (REQ-01); keys stored with the OS credential store.

## SCR-13 · Settings

Preferences, keyboard shortcuts, storage, AI, help articles.

| ID | Feature | Class | Evidence and reason |
|---|---|---|---|
| F-SET-01 | Theme, accent, density, text size, contrast, motion | PARTIALLY FUNCTIONAL | D: live on this page only |
| F-SET-02 | Preference persistence | PARTIALLY FUNCTIONAL | S: `localStorage` `motionstudio.settings.v1`; no other screen reads it; the undo default 200 conflicts with the editor's 100 (PA-01) |
| F-SET-03 | Settings search | FUNCTIONAL | D, V-02 |
| F-SET-04 | Shortcut editing, conflicts, JSON import and export | PARTIALLY FUNCTIONAL | D: the editor never reads it (H02) |
| F-SET-05 | Help drawer and articles | FUNCTIONAL | D, V-02 |
| F-SET-06 | Language, folder pickers, move models, export or delete data, clear cache, report, update check | SIMULATED | D: state changes and toasts only |
| F-SET-07 | Hardware information | VISUAL ONLY | D: static text |

**Gaps:** "Subtitles" default workspace that the editor lacks (CD-10).
**Production:** settings become app state read by every screen (REQ-01); the shortcut list is the editor's registry (REQ-04).

## SCR-14 · Design system

In-app reference for tokens, components, editor parts and the simulated/integration map.

| ID | Feature | Class | Evidence and reason |
|---|---|---|---|
| F-DSY-01 | Token and component specimens | FUNCTIONAL | D, V-02 |
| F-DSY-02 | Contrast computation | FUNCTIONAL | D |
| F-DSY-03 | Command palette specimen with filtering and keyboard | FUNCTIONAL | D |
| F-DSY-04 | Specimen action outcomes | SIMULATED | D: toasts "(demo)" |

**Production:** a development-only component gallery built from the real components (it could share a route with the State Lab, DEC-003). Not part of the shipped app unless you decide otherwise.

## SCR-15 · Workflow bar

The 9-step bar shared by the step screens. The only shared code in the prototype.

| ID | Feature | Class | Evidence and reason |
|---|---|---|---|
| F-WFB-01 | Step links, Back and Next, `aria-current` | FUNCTIONAL | D; V-02: no handlers (links only) |
| F-WFB-02 | Step completion marks | VISUAL ONLY | D: ✓ by position, not by real completion |
| F-WFB-03 | Respecting a screen's leave guard | NOT IMPLEMENTED | D: plain links bypass AI Studio's guard (S10) |

**Production:** a router-aware component reading real step completion from the project.

## SCR-16 · Audit

The v1 → v2 audit board. Not product UI.

| ID | Feature | Class | Evidence and reason |
|---|---|---|---|
| F-ADT-01 | Findings table: search, filters, paging | FUNCTIONAL | V-02, V-07 |
| F-ADT-02 | Severity totals, plan columns, workflow map | VISUAL ONLY | D: static data; shows the v2 status (184 F / 5 P), not the package's (176 F / 13 P) |

**Production:** none. The board stays in `design/` as the audit record.

---

## Change history

| Date | Change |
|---|---|
| 2026-12-11 | Created during the prototype assessment |
