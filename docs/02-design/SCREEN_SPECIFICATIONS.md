# Screen specifications (production)

What each screen must do in the production MVP. For every screen this document gives:
- its tier and route;
- its entry points and regions;
- what it contains in the MVP;
- the data it reads and writes;
- the states and validation it must add to the approved design;
- the features it serves.

Layout, controls and wording stay as the design specifies. The design's per-screen reference is [design/docs/SCREEN_INVENTORY.md](../../design/docs/SCREEN_INVENTORY.md). The screenshots for each screen are in `design/screenshots/1440x900/` and `design/screenshots/1280x720/`.

- **Status:** DRAFT · **Responsible role:** UI/UX Reviewer · **Approver:** project owner · **Date:** 2026-12-11
- **Related:**
  - [UI_UX_DESIGN.md](UI_UX_DESIGN.md) (tiers, routes, shared states) · [INTERACTION_SPEC.md](INTERACTION_SPEC.md)
  - [SCREEN_ASSESSMENT.md](SCREEN_ASSESSMENT.md) (F-XXX-nn screen features) · [FEATURES.md](../01-product/FEATURES.md)
- **Evidence:** the UI/UX reviewer agent's review of 2026-12-11. Citations use the aliases in [UI_UX_DESIGN.md](UI_UX_DESIGN.md) §1 (SI, IS, DS, RQ), and SA = `docs/02-design/SCREEN_ASSESSMENT.md`.

## 1. How to read a screen entry

- **States to add** and **validation to add** go beyond what the design specifies. They are PROPOSED ADDITIONS; the design's own states (cited) stay as they are.
- **Every screen** also handles the shared states in [UI_UX_DESIGN.md](UI_UX_DESIGN.md) §6: loading, error boundary, missing media, save failed and recovery. They are not repeated below.
- **CMP** IDs are the components in [COMPONENT_REUSE_MATRIX.md](COMPONENT_REUSE_MATRIX.md).

## 2. Screens

### SCR-01 Home (Must)

| Item | Specification |
|---|---|
| Route | `/home` |
| Purpose | Project dashboard, New project dialog, help (SI:37) |
| Entry points | App launch; the logo on every screen; File › New and Open (Ctrl+N and Ctrl+O must act, not only open the palette, IS:528) |
| Regions | Sidebar, toolbar, cards, menu, delete confirmation, New project dialog, help drawer (SI:37-43). CMP-38, 32, 21, 06, 07, 08, 01 |
| In the MVP | Blank and Import start modes. Template mode is Could; AI and Script modes and the "Create with AI" cards are disabled with a reason (SI:46, SI:51) |
| Reads → writes | The recent-projects index and preferences → a new project folder (name, description, location, colour, aspect, resolution, fps, sample rate; SI:50); rename, duplicate, move to the Recycle Bin, favourite |
| States specified | Filtered empty (SI:65); inline errors (SI:50); created summary (SI:51); delete Undo for 10 s (SI:48) |
| States to add | No projects yet; index loading; a project that is unreadable, moved or from a newer version; create failure on a full or read-only disk; a real "Last modified" sort |
| Validation to add | Existing folder; Windows reserved names; path length; Unicode normalisation (NFC) for Khmer and Korean names; write access. The size limit follows DQ-15 |
| Features | PROJ-01, PROJ-02, PROJ-06 (Could), F-HOM-01 to F-HOM-08 |

### SCR-02 Welcome (Should; look and storage steps Must)

| Item | Specification |
|---|---|
| Route | `/welcome/:step` |
| Purpose | First-run setup (SI:99) |
| Entry points | **Production opens it on first launch**; the prototype never does (SI:135). Also Settings › "Run welcome setup again" |
| Regions | Step navigation (260 px), scrolling body, fixed footer (SI:103-104). CMP-38, 29, 62, 75 |
| In the MVP | Welcome, look, storage and done: Must. Hardware and models: Should. The cloud step and the hybrid and cloud-only modes: Deferred (SI:110-111). The interface-language choice is hidden (DQ-19) |
| Reads → writes | Real hardware and the model catalogue → app settings through the settings service (not localStorage, SI:131) |
| States specified | Scan, then complete (SI:125); download progress (SI:125); incompatible model disabled with a reason (SI:113, SI:126) |
| States to add | Hardware detection failed or partial; a download failure, resume, checksum mismatch or full disk; offline; leaving mid-setup |
| Validation to add | Each folder exists, is writable and has free space |
| Features | SYS-05, SYS-09, MODEL-01, F-WEL-01 to F-WEL-06 |

### SCR-03 Library (Must)

| Item | Specification |
|---|---|
| Route | `/library/:tab`; as built `/library?tab=…`, and `/templates` opens the Templates tab |
| Purpose | Assets, motion presets, effects and templates, with an inspector (SI:159) |
| Entry points | Workflow bar step 2; Home; the editor's "Motion library" and palette; Characters; Preview's "Replace in Asset Library" (SI:197). Links now open the named tab (today all land on Assets, SI:213) |
| Regions | Tab strip, 212 px categories, grid with drop zone and bulk bar, 330 px inspector, menu (SI:164-166). CMP-09, 32, 27, 21, 28 |
| In the MVP | Assets tab with images and audio (the design also files SVG, video and fonts, SI:170, which are Could). Motion tab with the MVP preset subset (PQ-08). Effects & Transitions and Templates are Could. **Templates was built in Phase 16 (DEV-231),** see the note below |
| Reads → writes | Project assets, copied by default into `assets/` (RQ:240), with metadata. Preset settings (speed, cycle, loops, direction; SI:174) go to the editor when a preset is applied |
| States specified | Cause-specific empty states (SI:187); toasts for unsupported import, wrong-family replace and empty rename (SI:188); undo toasts (SI:189) |
| States to add | Import, copy and thumbnail progress through the task service; a partial-failure summary; corrupt, duplicate and missing files |
| Validation to add | Windows filename characters; size and dimension limits; the MVP format list |
| Features | ASSET-01 to ASSET-04, ANIM-04, FX-01, FX-02, PROJ-06 to PROJ-08, F-LIB-01 to F-LIB-08 |

**Templates tab and "Save as a template", as built (2026-12-25, DEV-231).** They follow the owner-approved proposal ([P16_TEMPLATES_UI_PROPOSAL.md](../05-development/tasks/P16_TEMPLATES_UI_PROPOSAL.md) §1, §2, §7), which lists the differences from the design (§8). Beyond it:
- **Not there yet:** "Start a project from this template" (DEV-232), "Import…" and "Export…" (DEV-234). The buttons are left out, not shown as disabled, and the empty library's text does not offer an import.
- **The tabs always show,** also with no project open. Then the Asset and Motion tabs hold "No project is open".
- **States added:** a category with nothing in it, a list that could not be read, and a library with more than 500 templates, of which 500 are shown.
- **Arrow keys** move between the categories and between the cards, and choose the one they reach. Each list is one Tab stop.
- **In the save window:** texts with the same words share one row (the owner, 2026-12-25). The first 50 texts are shown, then "Show all". Missing sounds are listed but cannot be ticked. A scene where nothing is left to show cannot be saved. Where a voice is heard and a mouth moves, the window says that the mouth will move in silence (the owner, 2026-12-25).

**Bringing in files, as built (2026-12-25, DEV-240).** It follows the owner-approved proposal ([P16A_IMPORT_UI_PROPOSAL.md](../05-development/tasks/P16A_IMPORT_UI_PROPOSAL.md) §1), here and in the editor (SCR-08). Beyond it:
- **Not there yet:** dropping files (it waits for a trial in the real app). The row does not mention dropping. The filters, tick boxes and two buttons came later (DEV-241, DEV-242); see the notes below.
- **The count and Stop** are under the import row, above every panel of the editor's rail, and in the picture picker of Character Studio. One file is imported without a count. Up to ten files go one by one, more in groups of ten; Stop takes effect after the file or group being read.
- **While importing,** only other imports wait. Closing the app then asks first. If the project is closed, nothing from the import is added, and a message says so.
- **The list of refused files** is a dialog. It also names the copies and what was left out of a folder, and offers "Import copies anyway" and, after Stop, "Undo the import".
- **The editor has no Folder button.** The approved proposal shows it in the Library only.
- **For screen readers,** the count is spoken at the start and at each quarter. When a focused Stop button goes away, the focus returns to the import button.

**Tick boxes, as built (2026-12-25, DEV-241, part 1).** They follow the same proposal (§1, §6). Beyond it:
- **The two buttons and the filters** came after the tick boxes; see the notes below.
- **A tick is not the open item.** A click or Enter opens an item under Details, as before. The tick box, Space, or Ctrl-click (Cmd-click on a Mac) ticks it. Shift-click ticks a range.
- **Ctrl+A or Cmd+A** ticks every item shown, and Esc takes every tick off, while the focus is in the middle of the screen. In the search field both keep their usual meaning.
- **Items hidden by the search or by the other category** keep their tick but are not counted, so nothing is done to a picture that is not in sight.
- **After an import,** the new pictures are ticked, and nothing else. Copies the project already had, and sounds, are not.
- **The cards are one Tab stop.** The arrow keys, Home and End move between them without opening them.
- **The "Missing" badge** moved to the right, to make room for the box.

**Sort into a character, and the filters, as built (2026-12-25, DEV-241, part 2).** The button "Sort into a character…" beside "N selected" opens the window. Both follow the same proposal (§1, §2). Beyond it:
- **Filters:** "All images" and "All audio" take the place of "Images" and "Audio". Backgrounds, Characters, Objects and "Not used" are worked out from the project, so a picture can be in more than one. The categories are one Tab stop.
- **The rows** are sorted by file name. A picture named after another character starts on Skip and says "Named after Bo". A picture the character already has under that label says "Already there".
- **Which character is chosen at the start:** the one most file names begin with, else a new one named after the files, else none.
- **A new character** is made from the part called Body or Torso, else a standing pose, else the first pose, else the first part. Its other parts hang from that one.
- **A body part in use** can be replaced only by a picture of the same size, because another size would move it away from its joint. The window says so.
- **The two lists "New faces hang from" and "Poses take over"** show only when they are needed and there is more than one part to choose.
- **States added:** three or more pictures with one label; two pictures that would replace the same one; a character whose parts all show a set of images already; a character with no parts; the limit of 64 parts or 64 sets; and a note when AI Studio could not move the mouth, because Rest or an open shape is missing.
- **A new pose set** keeps the part's own picture, named after its file. If a new pose has that name, the old picture gets a number.
- **Afterwards** the pictures left on Skip stay ticked, for a round with another character. When some pictures were replaced, the message says how many. If the list no longer holds the sorted pictures ("Not used"), the focus goes to the next card, or to the filter.
- **The message has two buttons,** Undo and "Open Alex". Messages had one before (SYS-04).

**Clear plain backgrounds, as built (2026-12-25, DEV-242).** The button "Clear backgrounds…" beside "N selected" opens it. It follows the same proposal (§4, §6). Beyond it:
- **A tick on each row** leaves a picture out, by a click or with Space. Such a row says "Skipped".
- **States added:** "One colour", "From Cut out", "Missing", "Cannot be opened", "Checking…", and after a run "Cleared" and "Failed". A picture the Cut out tab made is left out, because the character could not be cut any more.
- **Trim edge starts at 1 px,** as the proposal's drawing shows. It takes only pixels that are still mixed with the background.
- **A click on a leftover spot** works on the Cleared side of the handle only, and the hint says so. Ctrl+Z or Cmd+Z takes the last spot back.
- **The handle, the zoom and the preview background** stay when another picture is chosen. With "All pictures", only the slider that was moved changes for every picture.
- **Green** is a fixed colour outside the design tokens, like the white and the black beside it.
- **Afterwards** the Library shows all images, with the cleared ones ticked and nothing else.
- **After a failure or Stop** the window stays open, so that the settings and spots of the other pictures are not lost. It says what was cleared and what was not, and gives the focus to "Try again" or "Clear N backgrounds". What was cleared before that is in the project already, so going on is a second undo step.
- **For screen readers,** the progress is spoken at the start and at each quarter, and the number of pictures that will be cleared when it changes.

### SCR-04 Characters (Must, reduced)

| Item | Specification |
|---|---|
| Route | `/characters/:id/:tab` |
| Purpose | Prepare characters (SI:222) |
| Entry points | Workflow bar step 3; Home; Library's "Prepare in Character Studio"; the editor's character row and failed-task Fix links. Opens the character in the link, not always the first one (SI:266) |
| Regions | Header, 232 px cast list, title with readiness badge, tabs, panels (SI:224-228). CMP-34, 70, 71, 52, 09, 07 |
| In the MVP | Overview; Body parts; Rigging reduced to pivots, parenting and rotation limits; expression and mouth part-swap sets; Animations (Must). Cutout tab with background removal: Should. Voice and Lip Sync tabs: Should. IK toggles, auto-rig, Detect pose and Test animation: Deferred (SI:236). The "Rigged" type is shown as "Cut-out" (PQ-11) |
| Reads → writes | Library images, the cast, voice profiles → character type, parts, pivots, parents, swap sets, saved mask PNG, voice, readiness (SI:232-240) |
| States specified | Not processed, not rigged, no voice (SI:253); cutout progress and queue (SI:254); cutout failure with Retry and Task center (SI:255) |
| States to add | Model not installed; no characters yet; unreadable or oversized image; mask save failure; job cancelled; unsaved mask edits when leaving (leave guard); undo for re-parenting (SA:145) |
| Validation to add | "Add to scene" is gated on readiness (IS:297); unique names; image limits |
| Features | CHAR-01 to CHAR-07, VOICE-05, LIP-01, F-CHR-01 to F-CHR-11 |

**Edit… on the Expressions tab, as built (2026-12-25, DEV-241).** It corrects the label, name and image of a picture in a set, in one undo step ([P16A_IMPORT_UI_PROPOSAL.md](../05-development/tasks/P16A_IMPORT_UI_PROPOSAL.md) §3). Beyond the proposal:
- **The name follows the label** until the user types a name. A picture that had no label takes the name of its first one.
- **A name that another picture of the set has** is refused, like a label.
- **An image of another size** is allowed, with the note that the character may jump.

### SCR-05 AI Studio (Deferred)

Not built in the MVP. Its entry points are disabled with a reason: Home's "Create with AI" and quick-start cards, Workflow bar step 4, the editor's "Script to animation", Storyboard's "Back to AI Studio", and Characters' "Next: Animation prompt" (SI:333). The leave-guard pattern it introduced (CMP-64) is reused everywhere. Features: AI-03 (Deferred), F-AIS-01 to F-AIS-08.

### SCR-06 Storyboard (Could)

Built only if scheduled after the Must work. The MVP edits scenes in the editor (STORY-01, DQ-14). When the board is built:
- its 50-step local undo (SI:369) merges into the project history;
- the 1–60 s scene limit is checked against the project duration, not the literal 60 s.

Features: STORY-02, F-STB-01 to F-STB-07.

### SCR-07 Voice (Should, gate TE-05)

| Item | Specification |
|---|---|
| Route | `/voice/:tab` |
| Purpose | Dialogue lines, voice generation, takes and lip sync (SI:417) |
| Entry points | Workflow bar step 6; the editor's "Edit visemes", "Generate voice" and "Auto lip-sync"; Characters; Home. Links open the named tab (today always Conversation, SI:479) |
| Regions | Header with tabs, line list, two panes, library grid, lip-sync editor with a 300 px aside (SI:419-426). CMP-55, 35, 72, 15, 07 |
| In the MVP | Conversation, local generation, takes, Lip Sync and the local voice library: Should. Clone dialog, Revoke and Studio Pro: Deferred. Languages that failed TE-05 are shown as unavailable |
| Reads → writes | Lines, scenes, characters, installed voice engines, lexicon → take files in the project (RQ:215), status, approval, lip-sync keys. Clips go to the Voiceover track (RQ:219) |
| States specified | Empty states (SI:450); queued and generating progress (SI:451); blocked reasons (SI:452); undo toasts (SI:454) |
| States to add | **Generation failure with Retry** (none exists, SI:452); engine or model missing; out of memory; cancel; missing audio file; take deletion (SA:197); a warning before a retake discards edited lip keys (IS:401) |
| Validation to add | A text-length limit per line |
| Features | VOICE-01 to VOICE-07, LIP-01, LIP-02, F-VOI-01 to F-VOI-10 |

### SCR-08 Editor (Must)

| Item | Specification |
|---|---|
| Route | `/editor` |
| Purpose | Canvas, layers, inspector, timeline and keyframes (SI:488) |
| Entry points | Workflow bar step 7; Home; "Open" or "Back to editor" from other screens; Voice's send-clips; the task popover. Ctrl+N, Ctrl+O, Ctrl+E and Ctrl+, act directly (IS:528-533) |
| Regions | Header 40, bar 40, rail 60, assets and layers, canvas, playback 38, drawer, inspector, timeline, status 22 (SI:492-504). CMP-39, 40, 41, 42, 43, 23, 24, 25, 22, 21, 44 |
| In the MVP | Properties and Animation inspector tabs (Must); Effects tab (Could). Rail: Media, Characters, Backgrounds, Objects, Audio, Text and Animation (Must); Subtitles, Effects, Transitions and Templates (Could); Voice (Should). AI Director drawer and workspace: Should. Camera position, zoom and rotation: Must. Shake, Track, Parallax and Auto-frame: not in the MVP (SA:233). Scene segments on the ruler: Should† (STORY-01) |
| Reads → writes | The whole project document: layers, clips, keys, range, camera, scenes. Autosave. The range goes to Preview and Export |
| States specified | SI:529-535 |
| States to add | Project loading; missing-media placeholder and relink; save failed; empty project; preview buffering; GPU context lost; audio decode failure; duration shortened below existing clips; AI runtime offline |
| Validation specified | In before out by at least 1 frame (IS:121); minimum trim (IS:101); drop rules (IS:150); scale 1–1000 (IS:164); camera rotation ±15° (IS:165) |
| Validation to add | The project duration replaces the literal 60 s (IS:94, SI:537); the minimum trim is 1 frame ([INTERACTION_SPEC.md](INTERACTION_SPEC.md) §3) |
| Features | ANIM-01 to ANIM-07, CAM-01 to CAM-03, TIME-01 to TIME-05, STORY-01, AUDIO-01, AI-01, AI-02, TASK-03, SYS-03, SYS-07, F-EDI-01 to F-EDI-22 |

### SCR-09 Audio & Text (Must: Audio tab)

| Item | Specification |
|---|---|
| Route | `/audio-text/:tab` |
| Purpose | Audio clips and mixer; subtitle cues (SI:591) |
| Entry points | The editor's "Open Audio & text" and "Open Subtitle editor"; Settings (SI:640). Opens on **Audio** in the MVP (the design opens on Subtitles, SI:596) |
| Regions | Header with tabs and transport; timeline, mixer and 300 px aside; cue table and 380 px aside (SI:597-598). CMP-36, 73, 54, 35 |
| In the MVP | Audio tab: clip editing (Must), mixer and ducking (Should†). Text & subtitles tab: Could. Auto-generate (Whisper) and Translate: Deferred |
| Reads → writes | Audio tracks, audio clips and cues in the project document. SRT and VTT export (Could) |
| States specified | SI:629-632 |
| States to add | Audio decode failure or missing file; waveform progress; clip past the project end; export errors reported, not swallowed (H20, IS:431) |
| Validation to add | Clips bounded by the project duration |
| Features | AUDIO-01 to AUDIO-05, SUB-01 to SUB-04, ANIM-06, F-AUD-01 to F-AUD-12 |

### SCR-10 Preview (Must)

| Item | Specification |
|---|---|
| Route | `/preview` |
| Purpose | Full playback, review notes, export check (SI:667) |
| Entry points | The editor's "Preview & review", File menu and palette; Workflow bar step 8; Export's "Back to preview" (SI:686) |
| Regions | Header, bar, stage, scrub bar, 320–380 px aside (SI:669). CMP-41, 09, 74 |
| In the MVP | Stage and transport; quality Full, ½ and ¼ (one list shared with the editor; the design's lists differ, IS:443); range shown and looped; Export check tab (Must). Review notes tab: Could |
| Reads → writes | Frames from the scene renderer (RQ:171) and the range (RQ:64) → notes (Could) |
| States specified | Empty notes; buffering overlay (SI:682) |
| States to add | Render stall or failure; missing media; no audio device; empty project |
| Validation to add | Rules for which check items block export (missing media) and which only warn (placeholders) |
| Features | TIME-06, TIME-07, CAM-02, EXPORT-05, F-PRV-01 to F-PRV-07 |

### SCR-11 Export (Must)

| Item | Specification |
|---|---|
| Routes | `/export` (settings) and `/export/manager` |
| Purpose | Export settings and the Export Manager (SI:705) |
| Entry points | The editor's Export, File menu and Ctrl+E; Preview's "Export…" and "Continue to export"; Home's "Export project…"; task-popover links (SI:729) |
| Regions | Header tabs, settings column, estimates aside, footer; Manager filters and job rows (SI:707-709). CMP-45, 44, 53 |
| In the MVP | MP4 (H.264) with the platform presets, the range and the Manager (Must). MOV, WebM, GIF, PNG sequence, WAV, MP3, H.265, alpha and chapters are disabled with a reason. Subtitle burn-in and sidecar files are Could. The Export tab is a modal dialog; the Manager is a page (DQ-18) |
| Reads → writes | Project, range, presets → a task-service job, the MP4 file, export history, a log per job |
| States specified | SI:725 |
| States to add | Pre-flight blockers; real free space (static today, IS:476); file-name collision; encoder missing or crashed, and the hardware-to-software fallback (RQ:257); cleanup on cancel (RQ:266); the app quitting during an export |
| Validation specified | File-name characters; range errors; custom size 16–7680 × 16–4320, even values (SI:714); problems block both submit paths (IS:473) |
| Validation to add | The folder exists and is writable; path length |
| Features | EXPORT-01 to EXPORT-06, TIME-04, TASK-03, F-EXP-01 to F-EXP-10 |

### SCR-12 Models (Must: Task center; Should: Models tab)

| Item | Specification |
|---|---|
| Route | `/models/:tab` |
| Purpose | Models, processing, tasks (SI:749) |
| Entry points | Home; the editor popover's "Open Task Center"; Welcome; install links from Voice and Characters (SI:772). Links open the named tab (today always Models, SI:781) |
| Regions | 236 px category navigation, grid, 340 px details; tabs that scroll as one page (SI:751-754). CMP-44, 75, 62 |
| In the MVP | Task center tab: Must, even when the Models tab is not built (MR-03). Models tab: Should. Processing & cloud tab: reduced to a Local-only readout; routing, API keys, spending limits and paid confirmation are Deferred |
| Reads → writes | Real hardware, the catalogue, install state and the task service → installs, configuration, job limits |
| States specified | SI:768 |
| States to add | Hardware detection failure; runtime down; offline; full disk; licence acceptance |
| Validation to add | A disk-space check before download (RQ:192); job limits checked against detected memory |
| Features | TASK-01 to TASK-03, MODEL-01 to MODEL-05, F-MOD-01 to F-MOD-09 |

### SCR-13 Settings (Must)

| Item | Specification |
|---|---|
| Route | `/settings/:section` |
| Purpose | Preferences, shortcuts, help (SI:792) |
| Entry points | The editor's gear, Help menu, palette and Ctrl+,; Home; Models (SI:817) |
| Regions | 236 px navigation, 880 px column, 360 px article drawer (SI:794). CMP-69, 49, 37 |
| In the MVP | General (dark theme only, DQ-08), Editor, Performance, Storage, Shortcuts, Help and About: Must. The AI section: Should, with cloud rows Deferred. **The analytics and crash-report toggles (SI:803) are hidden**: no telemetry is planned (NFR-07) |
| Reads → writes | App settings in the app data folder (RQ:239) and the shortcut registry, used by every screen |
| States specified | SI:813 |
| States to add | A corrupt or newer settings file; an invalid shortcut import (SI:804); an unwritable path |
| Validation specified | Shortcut conflicts, with Replace (SI:813) |
| Validation to add | Path and range checks for every numeric setting |
| Features | SYS-03, SYS-05, SYS-10 (Deferred), F-SET-01 to F-SET-07 |

**M8 note (2026-12-15, DEV-059).** M8 builds the Shortcuts section only: `/settings` opens `/settings/shortcuts`, and the other sections are listed as planned with a reason (DD-22, DD-25). The states to add for a corrupt, newer or unusable file, and for a failed write, are built. The UI reviewer compared the screen with `design/prototype/project/Settings.dc.html`. These differences are open for the owner:
- **Header:** the shared AppHeader (REQ-12 AC5) is 58 px, not 47 px, and has no logo; a Home button takes the logo link's place. *2026-12-18, DEV-064:* the header is now 47 px with 18 px padding; it still shows no logo, because Settings sits beside the sidebar, whose logo row links to Home. "AI Models" and "Open editor" are disabled with a reason when they cannot be used (`Settings.dc.html:40-46`).
- **Navigation:** there is no "Search settings" box, because only one section is built (`:50`).
- **Shortcuts:** the "Master list" line waits for DEV-057, when the editor uses these keys (`:97`). A temporary note says that the editor keeps the default keys until then.
- **Colours:** Reset all has no red border, and the confirm and conflict rows have no tinted background (`:101`, `:104`, `:117`). There is no danger button variant or tint token yet; the reviewer proposes adding them.
- **Planned sections:** each one's reason appears as a tooltip and to screen readers, not as visible text.

**MG-1 note (2026-12-16, DEV-063; owner's answers Q1, Q3 and Q6).** Storage, Help & docs and About are built; General, Editor, Performance, AI and Privacy & security stay planned.
- **Storage:**
  - the projects and exports folders, each shown by name and state (ready with its free space, low space, not found, not a folder, cannot be written), with Choose…/Change… and Clear;
  - a disk-usage line with the cache size and the free space;
  - Clear cache, with an inline confirmation; it is disabled with "Cache is already empty" when there is nothing to clear.
  - **Differences from the design:**
    - a folder shows its name, not its full path in a text field, because paths stay in main (IPC_SPEC §6);
    - the AI models folder, the cache folder, "Delete cache older than" and the per-kind usage bar are hidden (DQ-06), as nothing uses them yet (`Settings.dc.html:67-71`, `:254-255`).
  - **Library folder (2026-12-25, DEV-230; owner-approved screen proposal, P16_TEMPLATES_UI_PROPOSAL §5):** a third row, under the other two, with the same states and buttons: "Where your templates are kept. Changing it does not move templates." It is not in the design. The Templates tab uses it since DEV-231.
- **Help & docs:** one row that opens Keyboard shortcuts. Article search, the help articles (Could) and Report a problem are hidden (`:124`).
- **About:** the version, Electron, Chromium and platform from `app:info`, and the licence links that ship (Inter and Noto Sans under OFL, Electron under MIT). Check for updates (SYS-11) and the AI model licences are hidden; no models ship (`:140-145`, `:185`).

### SCR-15 Workflow bar (Must)

| Item | Specification |
|---|---|
| Purpose | The nine-step bar under the header of each step screen (SI:875) |
| Placement | Home summary, Library, Characters, Storyboard, Voice, the editor, Audio & Text (as step 7), Preview and Export (SI:889) |
| Regions | One `nav`, 40 px: label, nine step pills, Back and Next (SI:877). CMP-01 |
| In the MVP | Step 4 (Deferred) and step 5 (Could) are disabled with a reason. Step 6 is available only if the voice gate passed. Back and Next skip unavailable steps (DQ-13) |
| Reads → writes | The route and step completion derived from project data (DQ-25) → nothing; it asks the leave guard before navigating |
| States specified | Done, current and upcoming; Back hidden at step 1; Next hidden at step 9 (SI:885) |
| States to add | Unavailable step; real completion; a step with a warning; scrolling the focused step into view at 1280 px (the scrollbar is hidden, SI:877) |
| Completion rule (recommended, DQ-25) | Create: the project exists. Import: at least one asset. Characters: at least one ready, or skipped. Storyboard: at least one scene. Voices: no missing or changed line. Timeline: at least one clip. Export: at least one completed export |
| Features | SYS-08, F-WFB-01 to F-WFB-03 |

### SCR-14 Design system and SCR-16 Audit (not shipped)

- **SCR-14** may become a development-only component gallery (DQ-09; F-DSY-01 to F-DSY-04).
- **SCR-16** is a design-review tool (F-ADT-01, F-ADT-02).

Neither is part of the product.

---

## Change history

| Date | Change |
|---|---|
| 2026-12-11 | Created in Phase 5 |
| 2026-12-15 | M8, DEV-059: SCR-13 note (the reduced screen as built, and its differences from the design) |
| 2026-12-16 | MG-1, DEV-063: SCR-13 note (Storage, Help & docs and About as built; the rows hidden under DQ-06) |
| 2026-12-18 | MG-2, DEV-064: SCR-13 header note (47 px) |
| 2026-12-25 | DEV-230: SCR-13 note, the library folder row |
| 2026-12-25 | DEV-231: SCR-03 note, the Templates tab and "Save as a template" as built |
| 2026-12-25 | DEV-240: SCR-03 note, bringing in files as built, without drag and drop |
| 2026-12-25 | DEV-241: SCR-03 note, tick boxes as built, without the two buttons and the filters |
| 2026-12-25 | DEV-241: SCR-03 note, sorting pictures into a character and the filters as built; SCR-04 note, Edit… |
| 2026-12-25 | DEV-242: SCR-03 note, clearing plain backgrounds as built |
