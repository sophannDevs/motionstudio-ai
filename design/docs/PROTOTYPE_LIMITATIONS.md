# Prototype limitations

What the v2 prototype does **not** do, what it only pretends to do, and what has not been verified. Read this before treating any behaviour in the prototype as product behaviour. Production requirements for each gap are in `PRODUCTION_HANDOFF_REQUIREMENTS.md` (REQ-xx).

## 1. Simulated features (no real processing)

Every item below is visibly marked in the UI with the amber **Simulated** pill (header of each screen) and/or "(simulated)" in toasts and labels. The prototype makes **no** AI inference, **no** network calls to AI or cloud services, writes **no** project or media files, and uses **no** backend.

| Area | Where | What the user sees | What actually happens | Real implementation |
|---|---|---|---|---|
| AI generation (script → scenes, scene regenerate, project generation) | AIStudio, Storyboard | Staged progress, skeleton cards, 5 generated scenes, "Take N", 9 generation tasks, an optional failure at ~61 % | Timers advance progress; results are always the Kafka demo (`SC0`, `S0`); the failure is a toggle ("Simulate a failure on the next run") | REQ-08 (Ollama / Qwen2.5 plans as validated JSON) |
| AI Director | Main (drawer, Ctrl+J) | Plan cards with steps, Apply, Missing asset / Not supported / Preview only | Keyword rules over the prompt and the real layer/asset names build the plan; Apply edits the editor state for real (one undo step) | REQ-08 |
| Voice synthesis | Voice, AIStudio step 4, Characters › Voice | Generating progress, waveforms, takes, previews | Timers (+4 % per 200 ms, max 2 lines at once); waveforms are generated shapes; no audio is produced | REQ-09 (VoxCPM2, Piper) |
| Voice cloning | Voice › Voice Library | Consent dialog, cloned profile, Revoke | The dialog and consent checks are real UI logic; no reference audio is analysed and no voice model is created; "Record" is simulated | REQ-09 |
| Lip sync | Voice › Lip Sync, Characters › Lip Sync, Main | Phoneme and mouth-shape lanes, "Auto-sync from audio (Rhubarb)" | Marker editing is real; auto-sync and viseme timing are canned | REQ-09 |
| Background removal / cutout | Characters › Cutout, Library | Auto-detect box, clean mask, quality score, "Run again" | Brush strokes edit a real SVG mask; detection, the result and the score are canned; the detection box does not affect the "run" | REQ-08 (U²-Net / BiRefNet / SAM 2) |
| Auto-rig, pose detection | Characters › Rigging, Models › Task center | Rig with 15 bones, IK, Robo Guide failure | Bone editing is real UI state; detection and the failure are scripted | REQ-08 (MediaPipe Pose), REQ-07 |
| Speech recognition, subtitle generation, translation | AudioText | Auto-generate subtitles, Translate… (Qwen2.5 7B) | Cues come from the demo script; translations are pre-written (`KM`, `KO`) | REQ-08 (Whisper, local LLM) |
| Video rendering / export | Export, Export Manager, Main task popover | Export progress, ETA, file size, completed jobs, GIF failure | Estimates are computed from settings; progress is timer-driven; **no file is rendered or written**; "Open folder" / "Play" do nothing real | REQ-11 (FFmpeg) |
| Preview playback | Preview, Main canvas | Playing scenes with moving characters and subtitles | CSS/DOM animation of the demo; Preview's stage is a stand-in drawing, not the editor render | REQ-07 |
| Model downloads, updates, tests | Welcome › AI models, Models | Download progress, pause/resume, checksum failure (BiRefNet), "Test" results | Timers and canned results; nothing is downloaded | REQ-08 |
| Hardware detection | Welcome › Hardware, Models | Ryzen 7 7840HS, RTX 4060 Laptop 8 GB VRAM, 32 GB RAM, 512 GB SSD (364 GB free) | Fixed illustrative values, labelled "Illustrative values"; GPU/VRAM busy figures follow the simulated tasks | REQ-08 |
| Cloud calls, API keys, spending | Models › Processing & cloud, Welcome | Provider choice, API key field, Test connection, usage and limit, paid-request confirmation | No network request is ever made; the key is held in screen state only (never stored); usage stays at zero; the confirmation dialog is a preview | REQ-08 |
| Background tasks | Main popover, Models › Task center, Export Manager | 8 tasks with GPU limit 2, progress, failures, retry | Each screen runs its own copy on timers (values differ between screens: X07, H10) | REQ-01 |
| Save / open | All project screens | "Saved locally", Unsaved → Saving… → Saved, Open Project | Nothing is saved; Open Project reads no file | REQ-10 |
| File system actions | Home, Library, Export, Settings, Welcome | Browse…, Show in folder, Move models, Clear cache | Toasts only ("(simulated)") | REQ-10 / REQ-11 |
| Image/video generation | Models (SDXL, image-to-video) | Cards, compatibility | Catalogue entries only | REQ-08 (optional) |

### What *is* real in the prototype
- All layout, navigation links, dialogs, menus, keyboard handling and focus management shown in the screens.
- Editing state inside a screen: canvas transforms, layers, keyframes and easing, timeline clips (move, trim, split, snap), undo/redo, storyboard editing, subtitle cues and validation, mixer values, export settings and estimates, settings and shortcut recording.
- Reading the names, sizes and (for images) previews of files the user picks (FileReader / object URLs) in Library, Main, Characters, AIStudio and Voice; audio duration from metadata in the clone dialog.
- **Real downloads:** AudioText's **Export SRT / Export VTT** create real subtitle files in the browser.
- **Persistence of preferences only:** Home (`motionstudio.home.prefs`), Welcome (`motionstudio.welcome.prefs`) and Settings (`motionstudio.settings.v1`) use local storage. No other screen persists anything (H09).

## 2. No shared state between screens

The prototype was built as 16 separate artboards in the Claude Design canvas. **Artboards cannot share state, cannot pass parameters and cannot read URL hashes or queries.** Consequences:
- Every screen opens with its own copy of the Kafka demo, in its default tab and state. Work done on one screen (a new project, imported files, edited scenes, generated voices, review notes, a timeline range) is lost when you follow a link.
- Links open the target screen at its default tab, even when the label names a tab (X01, C06).
- The Workflow bar shows the step as done/current by position only; it does not know what the user completed.
- The same data exists in several copies that have drifted in places (tasks, speaker colours, character colours, quality options: see AUDIT_REPORT H01–H21).
- The editor's in/out range cannot reach Export (E18); Settings' shortcuts do not reach the editor (H02); Preview notes do not reach the editor (H04).

Production: REQ-01 (shared state), REQ-05 (routing and deep links), REQ-10 (persistence).

## 3. Runtime and tooling limits of this package

| Limit | Detail | Workaround in this package |
|---|---|---|
| Official runtime not included | Every `.dc.html` file loads `./support.js`, the Claude Design canvas runtime. It belongs to the canvas, is not in this package and cannot be exported. The files do not run by double-clicking. | `tools/preview/` contains `dc-lite.js`, an **unofficial** minimal runtime written for this handoff, plus a viewer and a zero-dependency server (`node tools/preview/serve.js`). It renders all 16 artboards and their interactions closely, but it is an approximation (focus timing, attribute edge cases). |
| Published canvas needs sign-in | The approved prototype lives at the claude.ai artifact (see `DESIGN_HANDOFF.md`). Automated tools could not open it (sign-in required). | Review it there in Play mode; use the local preview for day-to-day reference. |
| Screenshots are not canvas captures | All 77 images were rendered from the unchanged source by `dc-lite.js` in headless Chrome. | Labelled as local-runtime renders in `screenshots/README.md` and `manifest.json`. |
| Verification is automated only | `tools/verify/harness.js` (logic pass: 0 errors, 0 binding issues on all 16) and `tools/verify/check.py` (structure: OK) pass, and the local renders show no runtime errors; **hands-on review in the official canvas is still pending** (the product owner is doing it). | Treat "Fixed" in the audit as implemented and automatically checked, not accepted. |
| Type files not exported | The canvas type's own files (runtime, app shell, format reference) belong to the type publisher. | `docs/reference/DC_HTML_FORMAT_NOTES.md` summarises the format as used here. |

## 4. Design and content limits

- **Demo data only.** One project ("How Apache Kafka Works"), 5 scenes, 6 cast entries, 11 lines and cues, 26 assets, 18 motion presets, 21 effects/transitions, 11 templates, 14 model cards, 8 background tasks. See `MOCK_DATA_SPEC.md`.
- **Localisation.** The UI is English. Khmer and Korean appear as content (titles, subtitles, voices, lexicon); Welcome translates only its step titles. Font fallbacks for Khmer/Korean are not loaded on every screen (H15).
- **Light theme.** Specified in DesignSystem (Light palette with contrast values). Welcome and Settings can switch themselves to light (and say that the desktop app would apply it everywhere); every other screen is dark-only. Welcome's light palette differs from Settings (H13).
- **Desktop only.** Designed for 1440×900 and checked at 1280×720; no layout below 1280×720, no touch or tablet layout, Windows paths only.
- **Accessibility.** Contrast tokens were measured, focus rings, labels, roles, keyboard paths and status-by-icon were applied; there has been **no screen-reader test** (NVDA / Narrator / VoiceOver) and no formal WCAG audit. Some tab lists lack arrow keys (H16).
- **Performance.** Not measured. The editor DOM is large (13 layers, 59 clips); real performance depends on REQ-07.
- **Consistency gaps still present** (documented, not fixed, to preserve the approved prototype): button heights and header bars (X26, X23, S38), Export dialog focus handling (X27), toast timing (X24, H05), colour drift (H01, H13, H14). See AUDIT_REPORT.

## 5. Partly fixed audit findings

13 findings are **partly fixed** (5 recorded at v2 publication, 8 found when the source was re-read for this handoff). None blocks use of the prototype; each maps to a requirement.

| Finding | Gap | Requirement |
|---|---|---|
| E18 | Editor in/out range does not reach Export | REQ-02 |
| E19 | Layer order and track order are separate; track lock blocks clip edits only | REQ-03 |
| E45 | No J/K/L shuttle; shortcut map not final | REQ-04 |
| X01 | Links land on default tabs (no deep links) | REQ-05 |
| X24 | Toast variants and timings differ by screen | REQ-06 |
| X07 | Task lists are per-screen copies and differ | REQ-01 |
| S10 | Workflow bar links skip AI Studio's leave confirm | REQ-05 |
| C06 | Link labels name tabs the target does not open | REQ-05 |
| C48 | Khmer duration estimate by syllables only in Voice, not AudioText | REQ-12 |
| X23 | Header bars still differ in height/structure; one pill without a title | REQ-12 |
| X26 | Button heights 26 / 28 / 30 / 34 px despite the 26/28/32 scale | REQ-12 |
| X27 | Export dialog has no Esc / focus trap | REQ-12 |
| S38 | "28 px buttons" not true on 5 screens; Character Studio always says "Back to editor" | REQ-12 |
