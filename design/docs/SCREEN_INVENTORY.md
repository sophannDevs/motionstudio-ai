# Screen inventory

All 16 artboards of the approved v2 prototype, in workflow order. Each section was written from the source (`prototype/project/<Name>.dc.html`); `:N` / `~N` are line numbers in that file. Identifiers in backticks are state keys, handlers and constants you can search for.

**Status notes.** Finding statuses inside the sections were taken from `audit/fix-status.txt` (status at v2 publication). Findings marked **†** were recorded as fixed at v2 but are **partly fixed** after the handoff re-verification; see `AUDIT_REPORT.md`. Discrepancies that are not findings are listed there as H01–H10. Screens reached only through the canvas: there is no router; every navigation is a plain link to another artboard, and each artboard starts from its own default state.

## Summary

| # | Artboard | Source | Size | Role / workflow step | Purpose | Findings (final status) | Default screenshot |
|---|---|---|---|---|---|---|---|
| 1 | `Home` | `prototype/project/Home.dc.html` | 66 KB | Workflow step 1 Create project | Project dashboard, New project dialog, help | 18 (18 F · 0 P) | [1440](../screenshots/1440x900/01-home.png) |
| 2 | `Welcome` | `prototype/project/Welcome.dc.html` | 31 KB | Product screen | First-run setup (7 steps) | 8 (8 F · 0 P) | [1440](../screenshots/1440x900/02-welcome.png) |
| 3 | `Library` | `prototype/project/Library.dc.html` | 74 KB | Workflow step 2 Import assets | Assets, motions, effects & transitions, templates | 12 (12 F · 0 P) | [1440](../screenshots/1440x900/03-library.png) |
| 4 | `Characters` | `prototype/project/Characters.dc.html` | 145 KB | Workflow step 3 Prepare characters | Character Studio: cutout, body parts, rig, expressions, lip sync | 23 (22 F · 1 P) | [1440](../screenshots/1440x900/04-characters.png) |
| 5 | `AIStudio` | `prototype/project/AIStudio.dc.html` | 77 KB | Workflow step 4 Animation prompt | Script/prompt → asset mapping → scenes → voices → plan → generate (simulated) | 15 (14 F · 1 P) | [1440](../screenshots/1440x900/05-aistudio.png) |
| 6 | `Storyboard` | `prototype/project/Storyboard.dc.html` | 37 KB | Workflow step 5 Storyboard | Scene list/grid editing before voiceovers | 8 (8 F · 0 P) | [1440](../screenshots/1440x900/06-storyboard.png) |
| 7 | `Voice` | `prototype/project/Voice.dc.html` | 130 KB | Workflow step 6 Voiceovers | Conversation voiceovers, generate, voice library & cloning, lip sync | 17 (15 F · 2 P) | [1440](../screenshots/1440x900/07-voice.png) |
| 8 | `Main` | `prototype/project/Main.dc.html` | 259 KB | Workflow step 7 Edit timeline | Animation editor: canvas, layers, inspector, timeline, keyframes, AI Director | 49 (45 F · 4 P) | [1440](../screenshots/1440x900/08-main-editor.png) |
| 9 | `AudioText` | `prototype/project/AudioText.dc.html` | 113 KB | Workflow step 7 (audio & subtitles) | Audio mixer and subtitles/titles editor | 18 (16 F · 2 P) | [1440](../screenshots/1440x900/09-audiotext.png) |
| 10 | `Preview` | `prototype/project/Preview.dc.html` | 30 KB | Workflow step 8 Preview | Playback review with notes and export checklist | — | [1440](../screenshots/1440x900/10-preview.png) |
| 11 | `Export` | `prototype/project/Export.dc.html` | 61 KB | Workflow step 9 Export | Export dialog and Export Manager | 13 (11 F · 2 P) | [1440](../screenshots/1440x900/11-export.png) |
| 12 | `Models` | `prototype/project/Models.dc.html` | 70 KB | Product screen | Local model manager, processing & cloud, task center | 16 (14 F · 2 P) | [1440](../screenshots/1440x900/12-models.png) |
| 13 | `Settings` | `prototype/project/Settings.dc.html` | 60 KB | Product screen | Preferences, keyboard shortcuts, help articles | 13 (13 F · 0 P) | [1440](../screenshots/1440x900/13-settings.png) |
| 14 | `DesignSystem` | `prototype/project/DesignSystem.dc.html` | 63 KB | Design reference (in-app) | Tokens, components, editor parts, simulated/integration map | 4 (4 F · 0 P) | [1440](../screenshots/1440x900/14-designsystem.png) |
| 15 | `WorkflowBar` | `prototype/project/WorkflowBar.dc.html` | 5 KB | Shared component | 9-step workflow bar embedded in step screens | — | [1440](../screenshots/1440x40/15-workflowbar.png) |
| 16 | `Audit` | `prototype/project/Audit.dc.html` | 64 KB | Audit board (not product UI) | 189 findings, filters, plan, workflow map | — | [1440](../screenshots/1440x900/16-audit.png) |

Cross-screen findings ("All screens" / "Cross-screen"): 8 (4 F · 4 P), counted separately. Counts include findings that name several screens.


## Home — Home dashboard + New project

**Screenshots:** [01-home (1280x720)](../screenshots/1280x720/01-home.png) · [01-home (1440x900)](../screenshots/1440x900/01-home.png) · [home-help-drawer (1440x900)](../screenshots/1440x900/home-help-drawer.png) · [home-my-projects-list (1440x900)](../screenshots/1440x900/home-my-projects-list.png) · [home-new-project-dialog (1440x900)](../screenshots/1440x900/home-new-project-dialog.png) · [home-project-created (1440x900)](../screenshots/1440x900/home-project-created.png)

**Source:** `prototype/project/Home.dc.html` · 65.6 KB · workflow step 1 (Create). The page shell has no WorkflowBar. `<dc-import name="WorkflowBar" step="1" show-next="{{noNext}}">` appears only inside the New Project "Project created" summary (`:253`), and `noNext` is `false`, so the bar shows no Next link.

**Purpose.** Project dashboard and the entry point of the guided workflow. It lists the demo projects with search, filters, sort, grid/list views and per-project actions. It also hosts the New Project dialog: 5 start modes, validation, and a "Project created" summary that hands off to step 2. Home is not project-scoped, so it has no project chip.

**Layout regions**
- Root `div tabindex=-1` (`:36`): `height:100vh;display:flex;overflow:hidden`; `onKeyDown={{rootKey}}`; a click anywhere closes the menu (`closeAll`).
- Left sidebar, 228 px, scrolls on its own (`:37–54`): logo → Home, section nav (`NAV`), and a "Local AI" card ("7 of 12 local models installed · 1 update", "Storage · 148 GB of 512 GB used", "Manage models →").
- Main column (`:56`): a fixed toolbar (search, Simulated pill, Open Project, Create with AI, New Project), then a content area that scrolls (`flex:1;min-height:0;overflow:auto`). The content holds Quick start cards, the project list and "Jump into a workspace"; Quick start and the workspace cards appear only when `section:'home'`.
- Overlays: context menu (`.menu`, fixed); delete `alertdialog`; Open-project dialog; New Project dialog (940 px, scrolling body, fixed footer); Help drawer (400 px, right); toast.

**Features**
- *Sidebar nav* (`NAV`, `:397`): Home and My Projects switch `section`. My Projects shows a count badge, hides Quick start and the workspace cards, and titles the list "My projects". Links to AI Studio, Asset Library, Character Library, Voice Library, Export Manager (static badge "2"), AI Model Manager and Settings. Templates → `openNew('tpl')`; Help → `openHelp()`.
- *Project list*: `P0` (8 projects, 2 of them bundled examples) in `state.projects`. Search by name (`q`), filter chips `FILTERS` (All, Favorites, Examples, 16:9, Vertical), sort `SORTS`, grid/list toggle (`view`). Cards have a CSS-drawn office thumbnail, ratio and duration tags, an "Opens demo data" tag on every non-demo project, and an "Example" badge.
- *Project actions*: Star toggles a favourite (`favT`, `aria-pressed`). The ⋯ button, right-click or Shift+F10 opens the menu (`openMenu`): Open → Main; Rename: inline in both grid and list (`startRename`/`rnDone`); Duplicate: adds "(copy)" (`dup`); Add/Remove favourite; Open project folder: toast only; Export project… → Export; Delete…: `askDel` → `confirm` dialog → `doDel`. Undo for 10 s restores `this.prev`. The menu shows "Prototype: Open and Export use the demo project".
- *Open Project* (`pickFile`, hidden `<input type=file accept=.msproj,.json>`): picking a file opens the `openSel` dialog "Open “name”?", which says the file isn't read. Its "Open in editor" button → Main.
- *New Project dialog* (`newOpen`, `openNew(mode)`, `:354`): Start modes (`MODES`): blank, ai, script, tpl, import. Fields in `np` (defaults from `NP0`): name, description; storage (`PATH` = `D:\MotionStudio\Projects`; Browse is a toast); 5 canvas colour swatches; aspect ratio (`RATIOS`: 7 entries, including Custom 16–8192 px, checked by `okPx`), with resolution chips; fps 24/25/30/60, sample rate 44.1/48 kHz; a live preview and summary line. Template mode shows the 11 `TPL` cards (the same list as Library `TPL0`); picking one sets the ratio and resolution. Import mode: "Choose .msproj file…" (`pickImport`) shows the real file name. `errors()` checks for an empty name, illegal characters, a bad custom size, no template and no file. Errors show inline (`role=alert`) and focus moves to the first bad field.
- *Create* (`create()`, `:383`): Prepends the project to the list ("Just now"). Switches the dialog to the `created` summary: settings rows ("Saved to … (simulated)"), an amber note that the next steps use the Kafka demo, and the embedded WorkflowBar. Primary button by mode: AI or script → "Continue in AI Studio"; import → "Open in editor"; otherwise "Next: Import assets". A secondary link sits beside it (`MODE_NAME`, `LBL`, `HINT`).
- *Help drawer* (`help`): The 9-step workflow (`WF`); step 1 reopens New Project. Shortcut tables `KEYS_HOME` and `KEYS_EDIT`. An "About this prototype" note and "All settings & docs" → Settings.
- *Quick start* (`starts`) and *Jump into a workspace* (`guides`): link cards; each workspace card opens the demo project.

**Components used** — shared: Simulated pill (`.sim`); toast with Undo (`toast(m,undo,ms)`, 4 s by default, 10 s for delete); modal dialogs with a Tab trap (`trap()`); WorkflowBar (summary only); `.btn` (30 px), `.ib`, `.chip`, `.inp`; screen-local: sidebar nav, project card and list row (`role=table` div grid), context menu (`role=menu`), ratio tiles, template cards, help drawer.

**Interactions & keyboard**
- Root `rootKey` ignores form fields and does nothing while a dialog or the drawer is open: `/` focuses search, `?` opens Help, Esc closes the menu.
- Card/row `cardKey`: F2 rename, Ctrl+D duplicate, Del delete, Ctrl+E opens the menu with focus on Export, ContextMenu or Shift+F10 opens the menu. Enter opens through the native link.
- Menu `menuKey`: ↑/↓/Home/End move; Esc or Tab closes; F2, Ctrl+D, Del and Ctrl+E work inside it too. Rename input: Enter saves, Esc cancels, blur saves.
- Dialogs (`dlgKey`/`delKey`/`openKey`/`helpKey`): Tab trap, Esc closes, a backdrop click closes. Enter in a New Project text input creates the project.
- Focus (`componentDidUpdate`, `:333`): each overlay focuses on open, in turn: the first menu item, the name field or import button, the summary's primary button, delete Cancel, Help close, "Open in editor". `remember()`/`restore()` return focus to the opener.

**States**
- Empty: `emptyMsg` says either "No projects match “q”." (with "Clear search") or "No projects in “filter” yet." (with "Show all projects"). Loading: none. Error: validation messages (`errs`) with red borders and `aria-invalid`.
- Success: the `created` summary ("Project created" or "Project imported"); the "Duplicated …" toast.
- Confirm/undo: the delete `alertdialog` → toast "Moved … to trash" with Undo. Duplicate and rename have no undo. No prototype-state toggles.

**Data**
- `P0`: 8 projects. Only the Kafka one has `demo:true`; every `href` is `Main.dc.html` · `RATIOS`, `TPL` (11), `MODES`/`MODE_NAME`/`LBL`/`HINT`, `WF` (9 steps), `KEYS_HOME`/`KEYS_EDIT`, `FILTERS`, `SORTS`, `NP0()`, `PATH`, `IC`.
- localStorage `motionstudio.home.prefs` = `{view, sort, filter, favs[]}`: read in the constructor, written in `componentDidUpdate`.

**Navigation**
- Out: `Main.dc.html`: cards and rows, menu Open, the Open-project dialog, the summary's "Open in editor", workspace cards "Edit the demo explainer" and "Try the AI Director". `AIStudio.dc.html`: toolbar "Create with AI", sidebar, quick start "Create with AI" and "Create from script", summary "Continue in AI Studio". `Library.dc.html`: sidebar "Asset Library", summary "Next: Import assets" / "Import assets", Help step 2. `Characters.dc.html`: sidebar, workspace card "Rig a character…", Help step 3. `Voice.dc.html`: sidebar "Voice Library", workspace card "Voices & lip sync". `Export.dc.html`: sidebar "Export Manager", menu "Export project…". `Models.dc.html`: sidebar, "Manage models →". `Settings.dc.html`: sidebar, Help footer. `Storyboard.dc.html` and `Preview.dc.html`: Help workflow list only.
- In: The logo on every other screen. WorkflowBar step 1, and Library's Back. Welcome: logo, "Skip — configure later", "Go to Home" (`:34`, `:129`, `:133`). Main: File "New project…" and "Open project…" (`:1060`), the palette (`:879`), and template items "Opens Home › Create from template" (`:767`). Library: "Start a project from this template" (`:302`, `:347`). AIStudio: logo, through the leave confirm (`:497`).

**Simulated vs functional**

| Feature | Functional in prototype | Simulated how |
|---|---|---|
| List, search, filter, sort, view, favourites | Yes; view, sort, filter and favourites persist | — |
| Rename / duplicate / delete + undo | Yes, in memory | "Moves to the system trash" only removes it from state |
| Open a project / Open Project file | The link works; the picker returns the real file name | The file is never read; every project opens Main's Kafka demo ("Opens demo data") |
| New Project create | Validation, new list entry, summary | Settings aren't applied anywhere; "Saved to … (simulated)" |
| Browse / Open project folder | — | Toasts: "Folder picker opens in the desktop app (simulated)" and "Would open … (desktop app)" |
| Local AI card, storage, Export badge | — | Static text |

**Implementation status**
- Findings, all confirmed in code except where noted: Fixed (F): S01 · S03 · S11 · S12 · S13 · S14 · S15 · S16 · S17 · S18 · S19 · S39 · S40 · S41 · S42 · S43 · S49 · X05 · X16 · X21 · S02 · S38† · X23 · X26†. Partly fixed (P): X24 · X01.
- Gaps: X26/S38: `.btn` is 30 px (`Home.dc.html:18`), not 28. The copy says "10 templates" (`:192`, `:422`), but `TPL` (`:311`) and Library's `TPL0` both hold 11. The "Last modified" sort does nothing: the list keeps `P0` order with new projects first. Only preferences persist. Created, renamed and deleted projects reset on reload.


## Welcome — Welcome & onboarding

**Screenshots:** [02-welcome (1280x720)](../screenshots/1280x720/02-welcome.png) · [02-welcome (1440x900)](../screenshots/1440x900/02-welcome.png) · [welcome-ai-models (1440x900)](../screenshots/1440x900/welcome-ai-models.png) · [welcome-ai-processing (1440x900)](../screenshots/1440x900/welcome-ai-processing.png)

**Source:** `prototype/project/Welcome.dc.html` · 31.0 KB · not a workflow step (no WorkflowBar).

**Purpose.** First-run setup wizard covering language and theme, AI processing mode, an optional cloud-provider choice, a hardware check, recommended model downloads, storage paths and a summary. It ends with "Go to Home" or "Open demo project". Hardware detection, downloads and cloud are simulated. Choices persist in localStorage for this screen only.

**Layout regions**
- Root (`:31`): `height:100vh;overflow:hidden`, with a centred card (max 1060×760). Theme tokens are CSS variables (`themeVars` from `PAL`).
- Left nav, 260 px, scrolls on its own (`:33–44`): logo → Home ("skip setup"), Simulated pill + "First-run setup", a clickable step list (`steps`), and a persistence note.
- Right side: Scrolling body (`setBody`, `tabindex=-1`): step eyebrow, then the step content. Fixed footer (`:128–134`): "Skip — configure later" → Home, "Step N of M", Back, and the primary button (`nextLabel`). On the last step the footer shows "Go to Home" and "Open demo project" instead.

**Features**
- *Steps* (`STEPS`, `list()`): welcome, look, mode, cloud, hw, models, storage, done. The cloud step appears only when the mode isn't "Local only", so the wizard has 7 or 8 steps. The nav jumps to any step (`go(id)`); the footer moves one step at a time (`move(±1)`).
- *Welcome*: headline and 4 pillars (`pillars`).
- *Language & theme*: `LANGS`: English / ខ្មែរ / 한국어 (`lang`). Only the step titles and the eyebrow are translated (`STEPS` columns, `STEPWORD`), and a status note says so. Theme Dark/Light (`theme`) re-skins this screen immediately.
- *AI processing*: radio group "Local only" (Recommended) / "Hybrid" / "Cloud only" (`mode`). Cloud only clears the model selection; switching back restores `defSel()` if nothing is selected.
- *Connect a provider*: 3 toggles (`PROV`): cloud language model, Studio Pro voices, cloud image-to-video → `prov`. Each shows "Key needed later" or "Off". A note says API keys are never entered here and links to Models. "Configure later" (`configureLater`) clears the providers and advances.
- *Hardware*: the `HW` rows (Ryzen 7 7840HS, RTX 4060 Laptop, 32 GB RAM, 8 GB VRAM, 512 GB SSD · 364 GB free, CUDA/DirectML/CPU) appear progressively as `scan` goes 0→100 (+7 every 90 ms, first visit only). Labelled "Illustrative values". A recommended-profile note follows.
- *AI models*: `MODELS` (8) as checkboxes (`sel`). "Image-to-video (optional)" is disabled with a reason: it needs 16 GB VRAM and 8 GB is detected. The selected total size shows in `dl`. The button reads "Download selected & continue" or "Continue without downloads".
- *Storage*: editable `DIRS` (Projects, Models, Exports, Cache under `D:\MotionStudio\`). Browse shows a toast "(simulated)". Also a free-space line and a download progress card (`dlRows`) with "View in AI Models".
- *Ready*: `sumRows` summary, plus the download card or a "No models are downloading" note.

**Components used** — Simulated pill (`.sim`); a plain toast (3.5 s, no Undo); `.opt` option cards (`aria-pressed`, `role=radio`); progress bars (`role=progressbar`); spinner; `.btn` (34 px); no WorkflowBar and no project chip.

**Interactions & keyboard**
- No root `onKeyDown` and no shortcuts; only native control keyboard behaviour.
- On each step change, `componentDidUpdate` scrolls the body to the top and focuses it (`focus({preventScroll:true})`).
- Step buttons carry `aria-current="step"` and sr-only "(done)" / "(current step)" text.

**States**
- Progress: Hardware: "Scanning hardware…" spinner → "✓ Detection complete". Downloads (`startDl` runs on leaving the models step; 400 ms ticks, speed based on size): "Downloading in the background (simulated)" with per-model % → "Downloads complete (simulated)".
- Disabled-with-reason: the incompatible model. There are no error or failure states.
- Empty: "No models are downloading". Success: the Ready step. No confirm/undo and no prototype toggles.

**Data**
- `STEPS`, `STEPWORD`, `LANGS`, `PAL` (Dark and Light token sets), `MODELS` (name, role, description, size, MB, default, compatible), `PROV`, `DIRS`, `PREFS`; `HW` is defined inside `renderVals`.
- localStorage `motionstudio.welcome.prefs` = `{lang, theme, mode, sel, projDir, modDir, expDir, cacheDir, prov, cloudLater}`, validated on load.

**Navigation**
- Out: `Home.dc.html`: logo, "Skip — configure later", "Go to Home". `Main.dc.html`: "Open demo project". `Models.dc.html`: "AI Models › Processing & cloud" (`:85`), "AI Models" (`:105`, `:124`), "View in AI Models" (`:115`, `:123`).
- In: Settings "Run the welcome setup again" (`Settings.dc.html:132`) and Help "Getting started › Open welcome setup" (`:175`); Main Help menu "Welcome tour" (`Main.dc.html:1065`). Nothing opens Welcome automatically.

**Simulated vs functional**

| Feature | Functional in prototype | Simulated how |
|---|---|---|
| Language | Step titles and eyebrow translate | The rest of the UI stays English (stated in the UI) |
| Theme | Applied to this screen | Every other screen stays dark |
| Hardware detection | — | Fixed `HW` values revealed by a timer; labelled illustrative |
| Model downloads | Selection and size total | Progress timer; Models still shows "7 of 12 installed" |
| Cloud providers / storage paths | Stored and persisted | No keys; Browse is a toast |
| Preferences | Persisted in localStorage | Not read by any other screen |

**Implementation status**
- Findings, all confirmed in code except where noted: Fixed (F): S20 · S21 · S22 · S23 · S50 · X15 · X16 · X21 · X22 · S38† · X23 · X26†. Partly fixed (P): X24 · X01.
- Gaps: X26: `.btn` is 34 px (`Welcome.dc.html:17`), outside the 26/28/32 scale. X01: "AI Models › Processing & cloud" (`:85`) opens Models on its default `tab:'models'` (`Models.dc.html:241`). Choices never reach Settings or Models.


## Library — Libraries · Assets, Motion, Effects, Templates

**Screenshots:** [03-library (1280x720)](../screenshots/1280x720/03-library.png) · [03-library (1440x900)](../screenshots/1440x900/03-library.png) · [library-effects (1440x900)](../screenshots/1440x900/library-effects.png) · [library-motion (1440x900)](../screenshots/1440x900/library-motion.png) · [library-templates (1440x900)](../screenshots/1440x900/library-templates.png)

**Source:** `prototype/project/Library.dc.html` · 73.5 KB · workflow step 2 (Import assets) — `<dc-import name="WorkflowBar" step="2">` (`:46`)

**Purpose.** The project's asset browser, with four tabs: Asset Library (import, organise, rename, replace, duplicate, move and delete, all with undo), Motion Library presets, Effects & Transitions, and Templates (including custom templates the user saves). Each item previews in a right-hand inspector. Hand-offs to Main, Characters and Home are plain links that carry no selection.

**Layout regions**
- Fixed shell `.root` (`:37`): `height:100vh;overflow:hidden`.
- Header, 47 px (`:38–45`): logo + "Library" → Home, project chip "How Apache Kafka Works · Saved locally", "Open editor" → Main, Simulated pill. WorkflowBar below (`:46`).
- Tab strip (`:47–53`): 4 `role=tab` buttons with counts (`tabs`) and a search box (`q`).
- Work area (`:54–149`): three panes that scroll on their own: left: categories/folders, 212 px; centre: `main#lib-panel` with the drop zone, title with tag chips (or "Save this project as a template"), bulk bar, card grid and empty state; right: inspector, 330 px.
- Overlays: context menu (`:151`), toast (`:152`), hidden Replace file input (`:150`).

**Features**
- *Assets* (`tab:'assets'`, the default): 26 seeded items (`ASSET0`, `:169`) in 14 categories (`ACATS`, including Recently used and Favorites), with live counts. Folder filter with counts (`FOLDERS`, `folder`) and tag chips (`tag`). Search over the name and meta line (`q`, `metaLine`).
- *Import*: the drop zone, a click on the zone, or "Browse…" → `importFiles` (`:250`). `catOfFile` sorts by MIME type or extension into Images, SVG, Videos, Fonts, and Music / Sound effects / Voice recordings. Unsupported files are skipped and named in the toast. Images get object-URL thumbnails. Items go into the current folder (or "Kafka project") marked "Not used yet". Undo removes the whole batch.
- *Asset actions* (inspector `cur.btns` and context menu `openMenu`, `:299–336`): Add to project (`addToProject`, simulated). Prepare in Character Studio: a link, shown for the Characters category and .png files. Open in Templates tab (`openTpl`). Replace… (`startReplace`/`repFile`): rejects a file of another family (image, audio, video, font). Rename (`startRename`/`commitRename`): inline; an empty name is rejected. Duplicate (`dupAsset`): gives a unique "copy N" name. Move to folder (`moveTo`); the menu item focuses the inspector's folder select. Show in folder: toast only. Favourite (`tgFav`). Delete (`delAssets`): warns if the asset is in use.
- *Bulk* (`multi`, `bulk`, `:351`): Add to favorites, Move to folder, Delete, Select all N, Clear.
- *Inspector* (`cur.meta`): type, details, size, alpha, tags, Used in, and location (`locOf` → `D:\MotionStudio\Projects\How Apache Kafka Works\assets\<cat>` or `D:\MotionStudio\Library\<folder>`). Warnings for Robo Guide, Teacher Kim and robo_guide_full.png (`WARN`, `CARDWARN`).
- *Motion* (`tab:'motion'`): 18 presets (`MOT`) in 19 categories (`MCATS`), previewed on a CSS-keyframe figure (`manim`, `figure`). Settings are kept per preset in `mcBy`: speed, cycle, loops (10 = ∞), blend, direction (`DIRT`) and path (`PATHS`/`PATHINFO`). The "Custom" path is marked simulated. Play/Pause, Replay, Reset (`:290–298`).
- *Effects & Transitions* (`tab:'effects'`, `EFX`): 13 effects drawn on the office scene with CSS filters and overlays; 8 animated A→B transitions.
- *Templates* (`tab:'templates'`): 11 templates (`TPL0`, `:205`) drawn at their true ratios (`TL`). Categories in `TCATS`, including My templates. Save as custom template (`saveCustom`), Save this project as a template (`saveProj`) and delete custom (`delTpl`), all with undo. "Start a project from this template" → Home.

**Components used** — shared: header pattern, WorkflowBar, toast with Undo (`toast(m,undo)`: 6.5 s with Undo, 3.5 s without), `.btn` (28 px), `.ib`, `.inp`, `role=tablist` tabs, named favourite toggles (`aria-pressed`); screen-local: category list, cards with a star and a bulk checkbox (`.mchk`), drop zone, bulk bar, `role=menu` context menu, inspector, and the thumbnail drawers (`thumb`, `scene`, `figure`, `tplDraw`).

**Interactions & keyboard**
- Mouse: Click selects. Ctrl/Cmd/Shift+click toggles multi-select (assets only; Shift toggles and does not select a range). Right-click opens the menu. Dropping OS files on the zone imports them (`dragOver`, `dropFiles`). Cards are `draggable`, but nothing accepts the drop.
- Root `onKey` (`:373`, skips form fields): Esc closes, in order: menu → rename → multi-select → selection. Del deletes, F2 renames, Ctrl+D duplicates, Ctrl+A selects all visible assets. Tabs: roving tabindex with ←/→/Home/End (`tabKey`). Menu: ↑/↓/Home/End; Tab closes it; the first item gets focus on open.
- Rename input: focused and selected on open; Enter saves, Esc cancels, blur saves.
- Motion cards animate only on hover, selection or focus. `prefers-reduced-motion` turns card animation off and starts the preview paused (`this.reduce`).

**States**
- Empty: Cause-specific `emptyMsg`: no match (→ "Clear search and tags"), empty folder, no favourites, empty category. Empty My templates offers "Save this project as a template". Inspector: "Select an item…" (`noCur`). Loading: none; imports are instant.
- Error: toasts for an unsupported import, a Replace with the wrong family, an empty rename, and "Already in <folder>". Warning panels for Robo Guide and Teacher Kim.
- Success/undo: Undo toasts for import, delete, duplicate, rename, replace, move, add to project, and save/delete template. Bulk "Add to favorites" has no undo. No prototype-state toggles.

**Data**
- Assets and categories: `ASSET0` (26), `ACATS`, `FOLDERS`, `MOT`/`MCATS`, `EFX`/`ECATS`, `TPL0`/`TCATS` · Drawing: `TL`; `SCN`/`FIG`/`DUO` (office scenes, with the canonical cast colours); `FONTFAM`/`FONTSAMPLE` · Text and motion: `WARN`/`CARDWARN`, `PATHS`/`PATHINFO`/`DIRT` · Icons and colours: `CATC`/`CATIC`/`NAMEIC`/`IC`.
- localStorage: none.

**Navigation**
- Out: `Home.dc.html`: logo; "Start a project from this template". `Main.dc.html`: "Open editor"; Motion "Apply in editor to selected layer"; Effects "Add to selected clip in editor". `Characters.dc.html`: "Prepare in Character Studio". WorkflowBar: Back → Home, Next → Characters.
- In (every entry lands on the Assets tab): WorkflowBar step 2. Home: summary "Next: Import assets" / "Import assets" (`:393–394`), sidebar "Asset Library" (`:397`), Help list (`:316`). Main: "Motion library" (`:526`, `:1063`), palette "Asset library" (`:880`). Characters: "Open Motion Library" (`:414`). Preview: "Replace in Asset Library" (`:158`).

**Simulated vs functional**

| Feature | Functional in prototype | Simulated how |
|---|---|---|
| Import (drop/browse) | Real `File`s, sorted by type, image thumbnails | Session only; nothing copied to disk; audio and video are not analysed or playable |
| Delete / duplicate / rename / replace / move | Yes, with undo | Other screens never see the change |
| Add to project | Sets the "Used in" flag | Toast "(simulated: the editor's asset panel is not linked…)" |
| Show in folder | — | Toast "Would open … in File Explorer (simulated)" |
| Motion preview/settings | The CSS preview follows the settings | Blend isn't previewed; Custom path previews as an arc; settings never reach the editor |
| Effects / transitions | Preview thumbnails | "Apply" is a plain link to Main |
| Templates | Custom templates saved and deleted (session only) | "Start a project…" opens Home without the template |

**Implementation status**
- Findings, all confirmed in code except where noted: Fixed (F): S03 · S04 · S05 · S33 · S34 · S35 · S36 · S37 · S47 · S48 · S49 · S11 · S02 · S38† · X23 · X26† · X21. Partly fixed (P): X01 · X24. S03 is met through tab counts; templates themselves are picked in Home. X21's persistence applies to Welcome, Home and Settings; Library stores nothing.
- Gaps: X01: the "Motion library" links (Main:526, Main:1063, Characters:414) land on the Assets tab, because state starts at `tab:'assets'` (`:243`). No persistence: imports are object URLs and a reload resets everything. Card drag has no drop target. No Shift range select. Audio and video assets can't be played; their waveforms are generated from the file name (`wave`).


## Characters — Character Studio · Cutout & Rigging

**Screenshots:** [04-characters (1280x720)](../screenshots/1280x720/04-characters.png) · [04-characters (1440x900)](../screenshots/1440x900/04-characters.png) · [characters-cutout (1440x900)](../screenshots/1440x900/characters-cutout.png) · [characters-expressions (1440x900)](../screenshots/1440x900/characters-expressions.png) · [characters-lipsync (1440x900)](../screenshots/1440x900/characters-lipsync.png) · [characters-rigging (1440x900)](../screenshots/1440x900/characters-rigging.png) · [characters-robo-failed (1440x900)](../screenshots/1440x900/characters-robo-failed.png)

**Source:** `prototype/project/Characters.dc.html` · 144.6 KB · workflow step 3 (Prepare characters) — `<dc-import name="WorkflowBar" step="3">` (`:45`)

**Purpose.** Prepares each cast member for animation: cutout (background removal) and body-part layers, a rig or sprite poses, expressions and a motion set, a voice profile and lip-sync mouth shapes. A computed checklist (`prepOf`, `:~671`) decides whether a character is "Ready for animation". All state is in memory. Every AI step (cutout, detection, auto-rig, voice preview) is simulated.

**Layout regions**
- Root `div tabindex=-1` (`:37`): `height:100vh;overflow:hidden` column, carrying `onKeyDown`, `onMouseMove` and `onMouseUp` for drags.
- Header, 47 px (`:38–44`): logo + "Character Studio" → Home, project chip "How Apache Kafka Works · ✓ Saved locally" (static), Simulated pill, "Back to editor" → Main. WorkflowBar below.
- Left aside, 232 px, scrolls on its own (`:47`): cast list, "+ New", Narrator note, type legend.
- Main column: a title bar (name, type chip, readiness pill), then a `role=tablist` with 8 tabs (`tabs`, `:~898`): Overview, Appearance · Cutout, Body parts, Rigging ("Poses" for Sprites), Expressions, Animations, Voice, Lip Sync. Each panel is `flex:1;min-height:0` with its own scrolling sub-panes: Cutout: toolbar, zoom/pan viewport, 300 px side panel with a sticky footer, "Prototype states" strip; Rigging: toolbar, 200 px bone tree, stage, 290 px joint inspector, strip.

**Features**
- *Cast*: 5 records (`CAST0`, `:614`, built by `mkChar`); `pickChar` sets `state.cur`. Each row shows a readiness pill (`RS(prepOf)`).
- *New character* dialog (`nd`, `openNew`/`closeNew`/`createChar`, `:656–663`): Image source: Upload (button → hidden file input, `onFile`; shows the real name, size and pixel dimensions) or an Asset Library pick (`LIB`, 3 images). Fields: name, type (Static/Sprite/Rigged), scope. Create is disabled until a name and an image are set; it then opens the Cutout tab.
- *Overview* (`vOv`, `:696`): Editable name and description; scope select. Duplicate (`dup`) and Delete (`del`, needs at least 2 characters), both undoable. "Ready for animation?" panel (`rd`) and a 5-step checklist (`steps` → `goTab`). "Add to current scene" (`addScene` → `inScene='Scene 3'`; toast with an "Open editor" link and Undo). "Next: Animation prompt" appears only when `ready`.
- *Cutout* (`vCut`, `:719`): Erase / Restore / Pan (`tool`), brush 4–80 (`brush`), mask tint (`showMask`). Strokes are stored in `cut.strokes` and drawn into the SVG `<mask id="cutmask">`, capped at `MSLOT`=24 groups. Undo/redo (`cut.redo`) and "Reset edits". Viewport: zoom 0.5–4 with Fit, pan (`panX`/`panY`), a before/after split (`split`, draggable and keyboard-operable), 5 preview backgrounds (`bgPrev`). Auto-detect subject (`detect` → Use/Dismiss → `cut.box`). Model is fixed to U²-Net; SAM 2 and BiRefNet are disabled with "Install in AI Models". GPU/CPU select (`cut.dev`). Edge refine, Feather and Threshold drive a CSS `edgeFilter` and set `cut.stale` ("Re-run"). Run / Retry / "Run now on CPU" (`runCut`, `:635`). "Apply & save" (`apply`); a low-quality result asks first (`confirmLow`). Export PNG is a toast.
- *Body parts* (`vParts`, `:841`, Rigged only): 13 layers (`PARTS`, `ORDER0`) with show/hide, order, pivot select and an outline. "Split hair from head" is simulated. Sprite and Static characters get an explanation card instead.
- *Rigging* (`vRig`, `:772`): Bone tree; draggable joints whose descendants follow (`moveJoint` + `descOf`, `:647`). X/Y in px (`PX`=20); rotation limits drawn as an arc (`rig.lims`); parent listbox (`parOpen`). "+ Child bone" (`addBone`) and "Delete bone" (re-attaches the children), both undoable. IK toggles (`rig.ik`); Auto/Manual (`reAuto`). Detect pose (`marks`), segmentation boxes (`seg`), "Test animation" (`test`), validation checks with fixes (`checks`). Banners: Retry auto-rig / Rig manually. Sprite: pose grid with add, set default (`poseDef`) and remove with undo. Static: "Auto-rig (simulated)" (`toRig`) or "Convert to sprite" (`toSprite`).
- *Expressions* (`vExpr`, `:855`): the shared 8-face set (`EXPR`) previewed on the figure (`face()`/`FP`). Intensity 0–100 (`inten`). Sprites can add a missing face image. "Use as default in scenes" sets `defFace`.
- *Animations* (`vAnim`, `:862`): 12 cards (`ANIMS`) with a compatibility badge (`compat`, `:664`), a key-pose toggle preview (`animPlay`), add/remove in the motion set (`anims`), and a link to the Motion Library.
- *Voice* (`vVoice`, `:871`): profile from `VOICES`, consent row, simulated preview (`playing`/`playProg`), Change voice with undo (Studio Pro disabled), Piper warning, the character's lines from `LINES`.
- *Lip Sync* (`vLip`, `:878`): the 7 `MOUTHS` shapes, each with "Add/Replace image…". Rigged characters use the rig's mouth group.

**Components used** — shared: WorkflowBar; header (logo, project chip, Simulated pill); toast with optional link and Undo (`toast`, `:631`; 6.5 s with an action, otherwise 3.2 s); `role=dialog` modal; `role=tablist` tabs; `.btn/.pri/.dng/.ib/.inp/.pill/.card/.strip`; screen-local: SVG figure defs `#fo-*`/`#fl-*` (`mkFig`, `:584`) and `miniFig` silhouettes; brush cursor ring and before/after slider; parent listbox and low-quality `alertdialog`; "Prototype states" strips.

**Interactions & keyboard**
- Drags use one `state.drag` (modes `split`, `pan`, `stroke`, `joint`), handled by the root `onMove`/`onUp` (`:911`); `onMouseLeave` ends a drag.
- Root `onKey` (`:905`, skips form fields): Esc closes, in order: dialog → parent list → detection/landmarks → low-quality confirm. Cutout tab only: Ctrl+Z undo, Ctrl+Shift+Z or Ctrl+Y redo, `[`/`]` brush ±4, E/R/H select tools.
- Joints are focusable buttons: arrows move by 20 px (Shift ×5); Delete removes the bone.
- The split handle is a `role=slider`: arrows ±5, Home/End. The parent listbox closes on Esc.
- Focus: `openNew` focuses "Choose image…"; `closeNew` returns focus to "+ New".
- Not implemented: dialog focus trap, backdrop close, arrow keys on the tablist.

**States**
- Empty: Cutout: "Not processed yet" (`isIdle`). Rigging: "isn't rigged yet" banner. Voice: "No voice assigned", "No lines yet". Cards for types a tab doesn't support; missing sprite face.
- Progress: `cut.st='run'`: spinner with % (110 ms ticks; +9 % per tick on GPU, +5 % on CPU). `cut.st='queue'`: "2 of 2 GPU slots in use". `rig.st='run'`: progress bar. Voice preview bar.
- Error: `cut.st='fail'`: device-specific `failMsg`, "Retry on CPU/GPU", "Open Task center". `rig.st='failed'`: Robo Guide, confidence 0.21; readiness shows "Needs review". Detect pose on a robot shows a failure toast.
- Success: "Clean result"; readiness "Ready for animation" or "Ready · N warnings".
- Confirm/undo: low-quality save confirm (`confirmLow`). Undo toasts for character delete/duplicate, add to scene, reset edits, bone add/delete, re-auto, template skeleton, pose remove, convert to sprite and voice change.
- Prototype states: Cutout strip: Not processed / Queued / Processing / Success / Low quality / Failure → `cut.st` (`:740`). Rigging strip: Rig OK / Auto-rig failed / Not rigged → `rig.st` (`:815`); Rigged characters only.

**Data**
- Rig and figure: `J0` (16 joints), `KEYS`, `JN`, `BN`, `PAR` (15 bones), `PX`, `POSES`/`DOWN`, `HAIR`/`THAIR`, `PARTS`/`ORDER0` (13), `MSLOT` · Cast (`CAST0`): Alex: Rigged. Mia: Sprite, with `MIA_POSES` (6). Teacher Kim: Static; cutout queued. Robo Guide: Rigged; auto-rig failed. Sophea: Rigged · Shared sets: `EXPR` (8), `FP`, `ANIMS` (12), `MOUTHS` (7) · Voice: `VOICES` (6 local profiles), `SAMPLE`, `LINES` (11; Alex 7, Mia 4) · Other: `LIB` (3 SVG data-URI images), `KIND`/`TC`.
- localStorage: none. Uploaded files are blob URLs.

**Navigation**
- Out: `Home.dc.html`: logo. `Main.dc.html`: "Back to editor" (`:43`), "Open in editor" (`:101`), toast "Open editor" (`:716`). `AIStudio.dc.html`: "Next: Animation prompt" (`:104`). `Voice.dc.html`: Narrator note (`:56`), "Open Voice Studio" (`:437`), "Open lip-sync editor" (`:471`). `Models.dc.html`: "Open Task center" (`:180`, `:181`), "Install in AI Models" (`:202`), "View in Task center" (`:295`), "AI Models › Processing & cloud" (`:456`). `Library.dc.html`: "Open Motion Library" (`:414`). WorkflowBar: Back → Library, Next → AIStudio. The dynamic `href`s `FO.o*`, `FL.o*` and `pt.u.*.h` are in-page SVG refs; `ct.imgHref` is image data.
- In (always opens on Overview with Alex selected): WorkflowBar step 3. Home: `:316`, sidebar "Character Library" (`:397`), workspace card "Rig a character…" (`:423`). Library: "Prepare in Character Studio" (`:301`, `:335`). AIStudio: "Prepare in Character Studio", through the leave confirm (`:444`). Storyboard: cast note (`:114`). Main: `:420`, `:434`, `:768`, task popover "Fix in Characters" (`:793`), `:880`, `:1063`. Models: Task center auto-rig failure (`:233`). Settings: `:178`.

**Simulated vs functional**

| Feature | Functional in prototype | Simulated how |
|---|---|---|
| Cast create / rename / duplicate / delete | Yes, in memory with undo | Not persisted; without an upload the figure is a placeholder |
| Background removal (U²-Net) | Status machine and UI | `setInterval` progress; the result is the same figure behind an SVG mask |
| Brush mask, undo/redo, zoom/pan, split | Yes (SVG mask strokes) | No pixel matte is produced |
| Edge refine / feather / threshold | Changes the preview and marks it stale | CSS blur/drop-shadow |
| Apply & save / Export PNG | Save sets `cut.saved` | Export is a toast; no file is written |
| Detect subject / pose / segmentation | Use/Dismiss applies the result | Fixed box "Person · 0.98", jittered landmarks |
| Auto-rig | Places the template skeleton | 1.1 s timer; Retry always succeeds (Robo Guide too, 0.64) |
| Manual rigging | Yes; children follow; test spins within the limits | IK toggles are flags; there is no IK solver |
| Voice preview / Add to current scene | Voice assignment and `inScene` | Progress bar only; the editor never receives the scene change |

**Implementation status**
- Findings, all confirmed in code except where noted: Fixed (F): C01 · C02 · C05 · C06† · C07 · C08 · C09 · C10 · C19 · C20 · C21 · C22 · C23 · C24 · C25 · C26 · C27 · C40 · C41 · C42 · C46 · C47 · X28 · S02 · S38† · X23 · X26†. Partly fixed (P): X01 · X24. C06†: Character Studio opens on Overview as the fix says. S38† and X26† are not fully met; see Gaps.
- Gaps: S38: the header still always shows "Back to editor" (`:43`) on this workflow-step screen. X26: 11 `.btn` elements are 24 px high (e.g. `:48` "+ New"), and the rig validation "Run" (`:332`) is 22 px. X01, links that land on the wrong tab: "Open/View in Task center" lands on Models' default tab (`Models.dc.html:241`); "Open lip-sync editor" lands on Voice's Conversation tab; "Open Motion Library" lands on Library's Assets tab. No IK solver. "Add to current scene" always targets Scene 3. Brush edits are capped at 24 stroke groups.


## AIStudio — AI Studio · Script to animation

**Screenshots:** [05-aistudio (1280x720)](../screenshots/1280x720/05-aistudio.png) · [05-aistudio (1440x900)](../screenshots/1440x900/05-aistudio.png) · [aistudio-asset-mapping (1440x900)](../screenshots/1440x900/aistudio-asset-mapping.png) · [aistudio-scenes (1440x900)](../screenshots/1440x900/aistudio-scenes.png)

**Source:** `prototype/project/AIStudio.dc.html` · 77.2 KB · workflow step 4 (Animation prompt). The bar is embedded as `<dc-import name="WorkflowBar" step="{{wfStep}}" show-next="{{ false }}">` (`:62`), with `wfStep = step<=1 ? 4 : step===2 ? 5 : 6` (`:498`): wizard Content and Asset mapping → step 4, Scenes → step 5, Voices/Review/Generate → step 6. The bar's Next is hidden because the wizard has its own Continue.

**Purpose.** A 6-step wizard that turns a script, prompt or topic into a scene plan: Content → Asset mapping → Scenes → Voices → Review plan → Generate editable project. Parsing, mapping, voice settings and plan editing work within the screen. Storyboard, scene and project generation are timer-driven simulations that always return the Kafka demo.

**Layout regions**
- Fixed shell (`:42`, `height:100vh;overflow:hidden`). Header (`:43–53`): logo + "AI Studio" → Home, project chip "How Apache Kafka Works · Saved locally", model pill "● Local · Qwen2.5 7B", Simulated pill, "Storyboard" and "Editor" buttons.
- Below the header, in order: an optional leave-confirm bar (`leave`, `role=alertdialog`, `:54–61`); the WorkflowBar; the wizard stepper (6 steps, with the note "wizard progress lives on this screen only", `:63–66`).
- `main` (`:68`) is the only scrolling region; an optional pre-generation check panel (`chk`, `:310–314`) sits above the footer.
- Footer (`:315–321`): "Step N of 6", `footErr` (`role=alert`), Back, and the primary `nextLabel` button.

**Features**
- *1 Content* (`s0`): Script / Prompt / Topic modes (`MODES`, `mode`). Script textarea with live stats from `parse()` (`:363`): words, speakers, lines, `[directions]`, estimated length. Upload TXT/MD/JSON via FileReader (`upload`, `:501`); JSON `.script` or `.lines[]` are accepted; 20 000-character cap. Prompt mode: 4 `EXAMPLES` and attachments (`atts`; only names and sizes are kept; removing one is undoable). Topic mode: topic, audience and length (`DURS`). "Plan the AI will create" (`plan`, marked Simulated). Output card: language, audience, duration, the fixed "16:9 · 1920×1080 · 30 fps", and 4 `style`s. `contentWarn` when the content is empty or has no dialogue.
- *2 Asset mapping* (`s1`, `groups`): Characters come from the dialogue speakers (minus Narrator), with rig status from `CAST` (Rigged / Sprite / Static / Rig failed) and "Prepare in Character Studio". Backgrounds are `BGS` (2). Objects are `OBJS` (7), with "Server icon" missing. Per-row picker popover (`pick`, built by `mkOpts` from `LIB`), with undo. "Upload from computer…" (`assetUpload`) stores the file name in `amap`; an uploaded character counts as Static. Each dialogue line has a speaker select (`whoOv`). Unknown names default to Narrator with a "script: “X”" note.
- *3 Scenes* (`s2`): `startSb` (`:406`): 4 stages (`SBST`) × 450 ms with skeleton cards, then 5 compact cards built from `SC0`. "Edit prompt" opens an inline textarea; `regenPrompt` regenerates that one scene. "Regenerate" (`regen`, `:408`) takes 1.2 s and increments the "Take N" badge. With no new prompt it only cycles the camera through `CAMS`. "Regenerate all" staggers the cards 300 ms apart. A stale banner (`sbStale`) appears when the content signature (`sig()`) changes. "Open full storyboard" leads to Storyboard.
- *4 Voices* (`s3`, `voices`, `:475`; defaults from `VDEF`): One row per speaker in use: profile (6 local profiles), language, emotion (disabled for Piper), speed 0.7–1.3. About 3 s simulated waveform preview. A language-mismatch note. Pronunciation rows (`prons`): add, edit, remove with undo. "Clone a voice in Voice Studio…" and "Open Voice Studio".
- *5 Review plan* (`s4`): Structured / JSON toggle (`view`). Duration inputs, 1–60 s (`setDur`). Expandable edit for text, action, camera and background (`setDesc`/`setAct`/`setCam`/`setBg`). The JSON (`json`, `:485`) is read-only and rebuilt from the scenes, voices and pronunciations. "13 layers" and "~86 keyframes" are constants.
- *6 Generate* (`s5`): `startGenChk` runs `issues()` first. `startGen` (`:416`) then adds 1.2 % every 80 ms (about 6.7 s) across 9 `TASKS`. Pause/Resume. Failure on "Generating voiceovers" at about 61 % (`FAILAT`), with a VoxCPM2 out-of-memory message and "Retry failed step". Cancel asks for confirmation (`cancelAsk`). When done: "Open in editor", "Review storyboard", and the "What you get" panel (`getList`).
- *Flow control*: Steps unlock in order (`reached`); clicking a locked step sets `footErr`. `next()` (`:527`) blocks empty content. The pre-generation check (`chk`) lists blocking items and warnings, each with a fix button, and offers "Generate anyway" when nothing blocks.

**Components used** — shared: header pattern, WorkflowBar, toast with Undo (6 s with Undo, 3.5 s without), `.btn` (30 px), `.ib`, `.inp`, `.chip`, `.pill`; screen-local: wizard stepper, leave-confirm bar, picker popover (`.opt`), scene card with CSS thumbnail, skeleton (`.sk`), spinner, voice table, plan table and JSON `pre`, task list, cancel `alertdialog`, check panel, "Prototype controls" strip.

**Interactions & keyboard**
- Root `onKey` (`:496`) handles Esc only and skips form fields. Esc closes, in order: picker → leave bar → cancel confirmation → check panel.
- Focus: `fr()` ref callbacks (`:380`) focus the picker, "Stay", "Keep generating" and the check panel when they open. The picker closes on blur (`pickBlur`).
- File inputs are hidden; focusable buttons open them (`pickScriptFile`, `pickAttach`, `upload`).
- The stepper uses `aria-current="step"` and `aria-disabled`. The mode tabs have no arrow-key handling.
- Leave guard: while `step>=1` and generation isn't done (`guard`), the logo, Storyboard, Editor, "Prepare in Character Studio" and Voice Studio links call `leaveTo` and show "Leave AI Studio for X?" with Stay / Leave.

**States**
- Empty: content warnings and `planEmpty`; "No dialogue lines found"; "No custom pronunciations yet".
- Progress: storyboard stages with skeleton cards (`sbBusy`); per-card "Regenerating…" (`busy`); generation bars, plus per-task bars with a simulated ETA.
- Error: `genState:'failed'` (task 6 in red, "Retry failed step"); blocking items in the check panel; `footErr`.
- Success: toasts "Storyboard ready · 5 scenes (simulated)" and "Project generated · 13 editable tracks (simulated)".
- Confirm/undo: the leave bar, the cancel confirmation, and "Generate anyway"; undo on mapping changes, attachment removal and pronunciation removal.
- Prototype states: the step 6 "Prototype controls" strip has a "Simulate a failure on the next run" checkbox (`failSim`/`toggleFail`).

**Data**
- Script and cast: `SCRIPT`: the Kafka script, 11 lines and 3 directions; `DEMO = parse(SCRIPT)`. `SPK` (6 speakers), `CAST`/`LVL`. `VDEF` (canonical voice names), `VLANG` · Assets and scenes: `LIB`, `TINT`, `BGS` (2), `OBJS` (7), `CAMS` (7). `SC0`: 5 scenes, 12/12/12/14/10 s · Prompt and generation: `EXAMPLES` (4), `TASKS` (9), `FAIL_T`/`FAILAT`, `SBST`, `DURS`, `MODES`.
- localStorage: none.

**Navigation**
- Out (guarded by the leave confirm while `guard` is true): `Home.dc.html`: logo. `Storyboard.dc.html`: header "Storyboard", "Open full storyboard", "Review storyboard". `Main.dc.html`: header "Editor", "Open in editor". `Characters.dc.html`: "Prepare in Character Studio". `Voice.dc.html`: "Clone a voice in Voice Studio…" and "Open Voice Studio". WorkflowBar step links, which bypass the guard.
- In: WorkflowBar: Characters' Next, Storyboard's Back. Home: "Create with AI" (`:63`), quick-start cards (`:422`), summary "Continue in AI Studio" (`:393`), sidebar (`:397`), Help list (`:316`). Main: "Script → storyboard" (`:768`) and "Script to animation" (`:1064`). Settings: `:177`. Storyboard: "Back to AI Studio" (`:36`). Characters: "Next: Animation prompt" (`:104`).

**Simulated vs functional**

| Feature | Functional in prototype | Simulated how |
|---|---|---|
| Script parsing and stats | Yes; `parse()` regex for "Name: line" and `[directions]` | — |
| Prompt / Topic modes | Inputs, examples and attachments are stored | Output is always the Kafka `DEMO`; the UI says so (`:115`) |
| Asset detection and mapping | Characters come from speakers; picks and uploads go into `amap` | Backgrounds and objects are fixed lists; an upload keeps only its file name |
| Storyboard / scene regenerate | Prompt and description update; take counter | 4 × 450 ms and 1.2 s timers returning `SC0`; with no new prompt only the camera changes |
| Voice settings / preview | Bound, and they reach the JSON | Animated waveform with no audio |
| Review plan / JSON | Edits flow into the JSON | Layer and keyframe counts are constants |
| Generate project | Pause/resume/fail/retry/cancel state machine | 80 ms interval; nothing is produced; the editor opens the demo |

**Implementation status**
- Findings, all confirmed in code except where noted: Fixed (F): S02 · S06 · S07 · S08 · S09 · S10† · S24 · S25 · S26 · S27 · S28 · S29 · S44 · X02 · X04 · X31 · C27 · X21 · X23 · X26†. Partly fixed (P): X01 · X24. Not confirmed: X26†/S38† (`.btn` is 30 px, `AIStudio.dc.html:17`) and S29 (the scene cards use a local `SC0` copy, `:350`, with the same values as Storyboard's `S0`; no data is shared).
- Gaps: S10: the WorkflowBar links skip the leave guard. At `wfStep` 5 or 6, the bar's Back and its "Animation prompt" step point back to `AIStudio.dc.html` and silently reset the wizard. Asset detection reports 2 backgrounds (`BGS`, `:347`), but scenes 3–4 use "Office · board wall", which `LIB.bg` (`:345`) doesn't list. With the default content, the pre-generation check always appears, because "Server icon" is missing. The generated plan never reaches Storyboard or Main. No persistence. Esc doesn't close the inline scene editors.


## Storyboard — Storyboard

**Screenshots:** [06-storyboard (1280x720)](../screenshots/1280x720/06-storyboard.png) · [06-storyboard (1440x900)](../screenshots/1440x900/06-storyboard.png) · [storyboard-list (1440x900)](../screenshots/1440x900/storyboard-list.png)

**Source:** `prototype/project/Storyboard.dc.html` · 37.1 KB · workflow step 5 (Storyboard) — `<dc-import name="WorkflowBar" step="5">` (`:41`)

**Purpose.** Scene planning board for the Kafka demo. You review, reorder, add, duplicate, split, merge and delete the 5 scenes, and edit each scene's prompt, timing, background, camera, transition, cast, dialogue and objects in an inspector. Regeneration and preview are simulated; every edit is real (in memory) with 50-step undo.

**Layout regions**
- Root `.root` (`:29`): `height:100vh;overflow:hidden` column, `tabindex=-1`, `onKeyDown={{onKey}}`, with a visible `:focus-visible` outline.
- Header, 47 px (`:30–40`): logo + "Storyboard" → Home; project chip with `saveLbl` ("Saving…" for 700 ms after an edit, then "Saved locally"); "N scenes · T s · L lines", plus a length warning (`lenWarn`, against 1:00); "Back to AI Studio", "Generate voiceovers", "Open editor", Simulated pill.
- WorkflowBar below the header; then `main`: a fixed `role=toolbar` (`:44`), then a scrolling area with the timing band, the card grid or list, the status legend and tips.
- Right inspector `aside`, 352 px (`:99`), scrolls on its own. Toast (`:142`).

**Features**
- *Scenes*: `S0` (5 scenes: 12/12/12/14/10 s = 60 s, 11 lines) in `state.scenes`. Each card shows: a CSS office thumbnail with cast figures (`CAST`, `POS`); number, duration, title, time range (`fmt`) and description; background · cast · line count; 4 status marks (`ST`/`TIP`): Dialogue, Animation, Voiceover and Generated, each ✓ / ! / ○ with a tooltip.
- *Timing band*: proportional scene buttons (`flex:dur`) that select a scene.
- *Toolbar*: selection info; Undo (`this.hist`, up to 50 steps); Duplicate (`dup`); Split (`split`): one scene of at least 2 s, halving its duration and lines into "· A" and "· B"; Merge (`merge`): adjacent scenes only (`mergeInfo`, reason shown in `mergeWhy`); Delete (`del`); grid/list toggle (`view`); Add scene (`add`): inserted after the current scene.
- *Card actions*: Preview (`preview`, simulated: Alex moves and a progress bar runs for `dur` seconds). Regenerate (`regen`: 1.5 s spinner, then Dialogue/Animation/Generated marks turn ✓). Move earlier/later (`move`). HTML5 drag-and-drop reorder (`ds`/`dov`/`drop`/`dend`). "Open editor" → Main; its tooltip gives the scene's start time.
- *Inspector* (`cur`): Title; Scene prompt (editing marks Generated "!"); Duration 1–60 s. Background (5 options; "evening" switches the night look), Camera (5), Transition in (5). Cast chips for the 5 characters (`tgChar`). Warnings from `NOTE`/`castNote` cover Teacher Kim (static), Robo Guide (auto-rig failed) and speakers who aren't in the scene, with "Open Character Studio". Dialogue rows: speaker select (including Narrator), text, delete. "Add line" focuses the new row. Editing a line marks Voiceover "!". Objects: remove, or add from 9 options (duplicates are rejected). "Regenerate scene", "Open editor", and a note that regeneration is simulated.

**Components used** — shared: header pattern (logo → Home, project chip + save state, Simulated pill), WorkflowBar, toast with Undo (5 s), `.btn` (28 px), `.ib`, `.chip`, `.inp`; screen-local: scene card, timing band, status marks + legend, inspector form, dialogue and object rows.

**Interactions & keyboard**
- Selection (`pick`): click selects one; Ctrl/Cmd+click toggles; Shift+click selects a range from `anchor`.
- Root `onKey` (skips form fields): Del deletes, Ctrl+D duplicates, Ctrl+Z undoes, Ctrl+A selects all, Esc stops a preview or clears the selection. Drag reorder highlights the drop target (`overId`).
- Edits to the same field within 2.5 s merge into one undo step (`edit`, `lastEdit`). A new dialogue line's textarea gets focus (`focusLast`).

**States**
- Empty: inspector "Select a scene to edit…" (`noCur`); "No dialogue in this scene yet."; "No objects yet." With every scene deleted, only the dashed "Add scene" tile is left.
- Progress: per-card "Regenerating scene… (simulated)" overlay (`busy`); "Simulated preview" bar.
- Warnings: project length, merge reason, cast notes, "Scenes shorter than 2 s cannot be split", "… is already in this scene", "Nothing to undo".
- Undo: toasts with Undo after move, add, duplicate, split, merge, delete, line delete, object remove and regenerate; "Undone · N more steps". There are no confirm dialogs.
- No prototype toggles. The seed data includes "!" marks (scene 4 animation, scene 5 voiceover) and a "○" (scene 4 generated).

**Data**
- `S0`, `ST`, `TIP`, `CAST` (5 characters with canonical shirt/skin colours), `POS`, `LBL` ("Sophea (សុភា)"), `WHO_C`, `NOTE`; helper `fmt()`.
- localStorage: none; "Saved locally" is only an indicator.

**Navigation**
- Out: `Home.dc.html`: logo. `AIStudio.dc.html`: "Back to AI Studio". `Voice.dc.html`: header and inspector "Generate voiceovers". `Main.dc.html`: header, every card, and the inspector's "Open editor". `Characters.dc.html`: cast note "Open Character Studio". WorkflowBar: Back → AIStudio, Next → Voice.
- In: WorkflowBar step 5. AIStudio: header "Storyboard" (`:51`), "Review storyboard" (`:291`), "Open full storyboard" (`:514`). Main: menu "Open Storyboard" (`:92`), palette (`:880`), AI menu (`:1064`). Settings: help card (`:184`). Home: Help workflow list (`:316`).

**Simulated vs functional**

| Feature | Functional in prototype | Simulated how |
|---|---|---|
| Add / duplicate / split / merge / delete / reorder | Yes, with 50-step undo | Not persisted; not shared with AIStudio or Main |
| Inspector fields, cast, dialogue, objects | Yes; status marks update | — |
| Regenerate | Dialogue/Animation/Generated marks set to ✓ | 1.5 s timer; no new content |
| Preview | — | The figure slides and a bar runs for the scene duration |
| Save state | — | "Saving… / Saved locally" indicator only |
| Open editor at a scene | A link | The editor opens at the project start (the tooltip says so) |

**Implementation status**
- Findings, all confirmed in code except where noted: Fixed (F): S11 · S29 · S30 · S31 · S32 · S45 · S46 · S02 · C27 · S38† · X23 · X26†. Partly fixed (P): X24 · X01.
- Gaps: S29: `S0` and AIStudio's `SC0` are two copies of the same values; edits in one never reach the other. Nothing persists. Range select and reordering by keyboard (other than the earlier/later buttons) not verified.


## Voice — Voice Studio · Lip sync

**Screenshots:** [07-voice (1280x720)](../screenshots/1280x720/07-voice.png) · [07-voice (1440x900)](../screenshots/1440x900/07-voice.png) · [voice-clone-consent (1440x900)](../screenshots/1440x900/voice-clone-consent.png) · [voice-generate (1440x900)](../screenshots/1440x900/voice-generate.png) · [voice-library (1440x900)](../screenshots/1440x900/voice-library.png) · [voice-lipsync (1440x900)](../screenshots/1440x900/voice-lipsync.png)

**Source:** `prototype/project/Voice.dc.html` · 130.0 KB · workflow step 6 (Voiceovers) — `<dc-import name="WorkflowBar" step="6">` (`:46`)

**Purpose.** Generates, reviews and approves the project's 11 dialogue lines scene by scene. It also fine-tunes single takes, manages voice profiles (cloning is consent-gated) and edits the mouth-shape and expression timing for a line's lip sync. Synthesis, playback, analysis and the timeline hand-off are simulated. The line, take and profile state machine and the editing tools work in memory.

**Layout regions**
- Root (`:35`): `height:100vh;overflow:hidden` column, `tabindex=-1`; `onKeyDown={{onKey}}`; `onMouseMove`/`onMouseUp`/`onMouseLeave` handle drags.
- Header, 48 px (`:36–45`): logo + "Voice Studio" → Home; project chip "· Saved locally" (static); a tablist inside the header (Conversation · Generate · Voice Library · Lip Sync, `TABS`); engine badge (`engBadge`); Simulated pill. WorkflowBar below (`:46`).
- Conversation (`:48–98`): a fixed toolbar (stats `conv.info`, bulk buttons, send note) and an optional sync summary, then the scene-grouped line list, which scrolls.
- Generate (`:100–213`): two 50/50 panes that scroll on their own: "Voice settings" and "Output and takes".
- Voice Library (`:215–247`): one scrolling card grid.
- Lip Sync (`:249–309`): left editor (scrolls): clip picker, face, transcript, lane timeline (`min-width:720px`, horizontal scroll); right aside, 300 px (scrolls): shapes, offset/smoothing, auto-sync, apply.
- Overlays: popover backdrop (`:311`), Clone dialog (`:313–340`), toast (`:342`).

**Features**
- *Conversation*: lines grouped by scene (`conv.scenes`, `SC`). Each row: move up/down, across scene boundaries (`moveLine`, `:~448`); speaker select (`setWho`); text and emotion (`editLine` → `restat` marks the line "Changed" against its take); time and estimated duration (`est()`); status chip (`ST`: Not generated / Changed / Queued / Generating n % / Generated · review / Approved); Play, (Re)generate (`queueLines`), Approve toggle; "Fine-tune" → Generate tab, "Open in Lip Sync"; Insert after (`insertAfter`), Delete (`deleteLine`). An empty scene shows "+ Add a line".
- *Bulk*: "Generate missing / changed (n)" (`genMissing`, `:~438`; skips lines blocked by `lineBlock`) and Stop (`stopBulk`). "Approve all". "Sync to scene timing" (`sync`, `:~441`): re-spaces the starts, speeds lines up to 1.25×, reports the changes in `syncRes`, and offers "Undo sync". "Send N clips to timeline" is enabled only when `canSend`. Timing warnings: line outside its scene, runs past the scene end, overlap.
- *Queue engine*: `tick()` every 200 ms (`ensureTicker`, started on mount), +4 % per tick, at most 2 lines running (`nRun<2`). A finished line gets a take (`mkTake`).
- *Generate tab*: Target: a Conversation line (listbox) or a new clip in a scene (scene + start, checked by `startErr`). Character, then profile listbox (`gp.opts`; unusable profiles are disabled with a reason). Engine (`setEngine`): Piper forces Neutral; the Cloud option is disabled. Language (`setLang`) never rewrites the text; `langWarn` and `scriptWarn` offer fix buttons. Dialogue with "+ Pause 0.5 s" and "Emphasis" inserted at the cursor (`insertTok`, `:~472`). Style; emotion chips (`EMOS`). Speed 0.6–1.5, pitch ±6 st, sentence pause 0–1.5 s; live character count and duration.
- *Output*: `generate` (`:~477`) is blocked by `genBlock` with a reason; the cloud reason links to Models. Progress overlay; `stopGen` keeps the previous take. Stale banner "Settings changed since this take" (`diffTake`). Waveform slider (`gSeek`, `seekKey`). "Add to timeline" (`addTake`) approves the line, or inserts a new line for a scene clip. "Download WAV" is a toast. Take history (this target or all lines) with Use (`useTake`) and Compare (`g.cmp`).
- *Pronunciation lexicon* (`lex`): seeded with Kafka, Mia and Sophea. Add or update (`addLex`, `lexErr`), scope This project / All projects / This line, a hit count, remove with undo.
- *Voice Library*: Language filter (`libFilter`). Per profile: assigned characters, Local/Cloud badge, consent line, 3 s preview (`libPlay`). Actions: "Assign to character" (`assign`; marks that character's lines Changed), "Use in Generate", inline edit (`libEdit`), duplicate, delete (unassigns), "Revoke consent" (cloned profiles only). Studio Pro → "Configure in AI Models".
- *Clone dialog* (`openClone`, `:~494`): 1. Reference audio: upload (hidden `accept=audio/*` input opened by a button; duration read from metadata in `pickRef`) or a simulated recording of up to 60 s. 2. Speaker name and language. 3. Three consent checkboxes. 4. Consent document and date (max `TODAY`). `cloneNeeds` lists what is missing. `createClone` adds "Cloned · <name>" with `consentDate`/`consentDoc`.
- *Lip Sync* (`vLip`, `:~515`): Clip picker over every line (voice-only and audio-less lines disabled with a reason), with prev/next. SVG face (`face()`): mouth by `SH`, expression, auto-blink. Transcript word highlight. Lanes (Time, Voiceover, Words, Phonemes, Mouth shapes, Expression) on one shared scale. Markers: drag and resize without overlap (`opMove`/`opEdge`, `MINL`); 7-shape palette. Expression keys: add, drag, delete (`defKeys`). Offset ±200 ms; smoothing 0–100 (`smoothM`). "Auto-sync from audio (Rhubarb)". "Apply to <char> · line NN" (`lip.applied`).

**Components used** — shared: WorkflowBar, header pattern, toast with Undo (`toast(m,an,act,ms)`; 7 s with an action, 4 s without), modal dialog with focus trap, roving-tabindex tabs, chips, `.btn` (28 px), `.ib`, `.inp`, `.card`, `.warnbox`; screen-local: listbox popovers (`.pop/.opt`), waveform bars (`wave()`), face SVG, lane timeline (`.lane/.mk`), sync summary.

**Interactions & keyboard**
- Root `onKey` (`:682`): Esc closes the clone dialog, otherwise the open popover. There are no other screen-wide shortcuts. Tabs: ←/→/Home/End (`tabKey`).
- Popovers: ↑/↓/Home/End; Esc closes and returns focus to the trigger; Tab closes (`popKey`).
- Clone dialog: initial focus on "Upload recording…"; Tab is trapped (`dlgKey`); Esc closes; focus returns to the opener.
- Waveform (`role=slider`): click/drag seek, ←/→ ±5 %, Home/End, Space/Enter play.
- Lip Sync markers: ←/→ nudge one frame (`FR`=1/30 s), Shift+←/→ resize, 1–7 set the shape. Expression keys: ←/→, Delete. Clicking or dragging the time lane scrubs. Drag modes in `state.drag`: `scrub|gseek|mark|key`.
- After a reorder, focus stays on the move button. An inserted line's text field gets focus.

**States**
- Empty: a scene with "No dialogue"; "No take yet for line NN"; "No takes for this target yet."; Library "No voice profiles for this language"; Lip Sync "No line has audio…" (`lip.none`).
- Progress: lines Queued / Generating n % (line 09 is seeded at 64 % and finishes about 1.8 s after load); the Generate overlay (about 1.8 s); "Analyzing audio…" (about 1.2 s); the recording timer and preview bars.
- Blocked: `lineBlock`, `genBlock` reasons (deleted profile, cloud not configured, consent revoked, language mismatch, empty text, bad start), `lexErr`, `libErr`, clone reference errors (unreadable or under 10 s). There is no generation-failure/retry state.
- Success: "(simulated)" toasts, the sync summary, Approved, "✓ Added to timeline", "✓ Applied to <char>".
- Undo: toast Undo for approve all, insert/delete line, target switch, use/add take, lexicon remove, assign, duplicate/delete profile, revoke and auto-sync, plus the "Undo sync" button. No confirm dialogs and no prototype toggles; the seeded `LINES0` statuses cover every line state.

**Data**
- `SC`: 5 scenes. `LINES0`: 11 lines (who, text, scene, start, emotion, status) · `CAST`/`CAST_NAMES`: 6, including the voice-only Narrator. `VOICE0`: character → profile · `PROF0`: 7 profiles (Alex · warm EN, Mia · bright EN, Narrator · calm EN, Sophea · Khmer, Jiwoo · Korean, Piper · fast EN, Studio Pro cloud) · `EMOS` (8), `EXPR` (8), `EMO2EXPR`, `SH`/`SHM` (7 mouth shapes), `LANGS`/`LANGCODE`, `STYLE0`, `TABS`, `IC`, `TODAY='2026-12-11'`, `MINL`, `FR` · Helpers: `est`: Khmer by syllables, Korean by syllable blocks, Latin by words, plus `[pause Xs]`. `genClip`/`vis`: text → visemes. `smoothM`, `opMove`, `opEdge`, `defKeys`, `face`, `wave`.
- localStorage: none.

**Navigation**
- Out: `Home.dc.html`: logo. `Main.dc.html`: "Send N clips to timeline" (only when `canSend`; a plain link that passes no data). `Models.dc.html`: "Configure in AI Models" (`:134`, `:197`, `:232`). WorkflowBar: Back → Storyboard, Next → Main.
- In (always lands on the Conversation tab): WorkflowBar step 6. Main: "Edit visemes" (`:429`), "Generate voice" / "Auto lip-sync" (`:768`), palette (`:880`), menu (`:1064`). Settings: `:179`. Storyboard: `:37`, `:126`. Characters: `:56`, `:437`, "Open lip-sync editor" (`:471`). AIStudio: through the leave confirm (`:516`). Home: `:316`, sidebar "Voice Library" (`:397`), workspace card (`:423`).

**Simulated vs functional**

| Feature | Functional in prototype | Simulated how |
|---|---|---|
| Line generation (single/bulk) | Queue, 2-at-a-time limit, statuses, takes | 200 ms ticker; no audio; "(simulated)" toasts |
| Generate tab take | Form, validation, stale diff, history, compare/use | ~1.8 s timer; no synthesis |
| Playback / previews / Download WAV | Progress UI and seek | Timers only; the download is a toast |
| Sync to scene timing | A real retime of the in-memory lines, with undo | — |
| Send clips to timeline | Gate logic | Navigation only; Main receives nothing |
| Voice cloning | Real file duration, consent validation, profile created | Recording is a timer; no model |
| Lip sync editing | Markers, keys, offset and smoothing all work | Visemes come from text heuristics; Auto-sync is a ~1.2 s timer labelled simulated (`:305`) |
| Pronunciation lexicon | Add/update/remove, hit counts | Never applied to any synthesis |

**Implementation status**
- Findings, all confirmed in code except where noted: Fixed (F): C11 · C12 · C13 · C14 · C15 · C28 · C29 · C30 · C31 · C32 · C33 · C34 · C06† · C27 · C41 · C42 · C48† · S02 · S38† · X23 · X26†. Partly fixed (P): X01 · X24.
- Gaps: X01: the links "Voice Library" (Home:397), "Open lip-sync editor" (Characters:471), "Edit visemes" (Main:429) and "Auto lip-sync" (Main:768) open the Conversation tab (`tab:'conv'`, `:407`). The real app needs a tab route. Studio Pro's "Configure in AI Models" lands on Models' default tab. The Generate-tab note says "Send clips to timeline in Conversation places it in the editor" (`:633`), but the button is only a link. The seeded "Voiceover · Mia line 09 · 64 %" finishes on this screen, while Main and Models keep showing 64 %. No failure/retry path. "Saved locally" is static. Fit at 1280 px not verified.


## Main — Editor · How Apache Kafka Works

**Screenshots:** [08-main-editor (1280x720)](../screenshots/1280x720/08-main-editor.png) · [main-ai-director (1280x720)](../screenshots/1280x720/main-ai-director.png) · [08-main-editor (1440x900)](../screenshots/1440x900/08-main-editor.png) · [main-ai-director (1440x900)](../screenshots/1440x900/main-ai-director.png) · [main-animation-inspector (1440x900)](../screenshots/1440x900/main-animation-inspector.png) · [main-command-palette (1440x900)](../screenshots/1440x900/main-command-palette.png) · [main-file-menu (1440x900)](../screenshots/1440x900/main-file-menu.png) · [main-tasks (1440x900)](../screenshots/1440x900/main-tasks.png)

**Source:** `prototype/project/Main.dc.html` · 265 KB (265,301 bytes, 1,344 lines; markup :49–701, logic :703–1341) · workflow step **7** (`<dc-import name="WorkflowBar" step="7">`, :124).

**Purpose.** The main animation editor for the demo project "How Apache Kafka Works": asset browser, layer tree, live canvas, property inspector, multi-track timeline with keyframes, and the AI Director drawer that turns a text request into a reviewable, undoable plan. It is the most functional artboard; edits stay on this artboard only (the save tooltip says so, :1239).

**Layout regions** (root `height:100vh; overflow:hidden`, :49; nothing scrolls at page level)

| Region | Where | Notes |
|---|---|---|
| Header 40 px | :51–123 | Logo → Home, "Editor", menubar (File/Edit/View/Animation/AI/Help), project chip + save state, Undo/Redo, Workspace menu, AI Director toggle, tasks popover button, Simulated pill, Settings, Preview & review, Export |
| Workflow bar | :124 | Step 7 |
| Tool rail 60 px | :128–137 | 13 vertical tabs (`TOOLS`), panel toggle |
| Assets / layers column | :144–235 | Width `leftW` (default ≈19 % vw, 232–300; drag 220–420 via `grabLeft`). Assets section scrolls (:158); horizontal splitter `layF` 20–75 % (mouse `grabLay` or ↑/↓ `layKey`, :197); Project layers tree scrolls (:214); collapsible (`layersOpen`) |
| Canvas | :238–308 | View toolbar, stage area scrolls when zoomed (:257, `overflow:auto`) |
| Playback bar 38 px | :310–323 | Under the canvas |
| AI Director drawer | :326–390 | Replaces the inspector column while open (`showInspector:!aiOpen&&showRight`, :1265); width `aiW`; log scrolls, composer pinned (:376) |
| Inspector | :392–574 | Width `rightW` (≈22 % vw, 280–330; drag 280–460); tabs Properties / Animation / Effects |
| Timeline | :578–641 | Height `calc((100vh − 102px) × tlF%)`, `tlF` 18–45 % (drag or ↑/↓), min 120 px; collapses to a 30 px strip (:642–648) |
| Status bar 22 px | :652–658 | Scene, format, counts, workspace, edit mode, Commands, Shortcuts, version |
| Overlays | :660–700 | Context menu, toast, Keyboard shortcuts dialog, Command palette |

**Workspace presets** (`WS`, :781; `layoutFor`/`wsSet`, :886–888; Alt+1…6): Standard Editing, Animation (timeline 45 %, Animation tab), AI Director (left hidden, drawer open), Character Animation (Characters tool, Alex selected), Audio Editing (Audio tool, VO selected, layers collapsed), Fullscreen Preview (all panels hidden; previous layout kept in `this.prevWs`, F/Esc restores). Sizes are viewport fractions; "Restore default layout" (Alt+0) also resets canvas zoom, timeline zoom, camera view and tool.

**Features** (state keys / handlers / constants)
- *Header & app:* menus `MENUS` (:1060–1065) with `menuKey`; save state `saveSt` (`saved`/`dirty`/`saving`), `markDirty` → autosave after 3 s, `saveNow` (:825–826); history `hist`/`fut` (max 100, labelled, slider drags merged within 1.5 s) via `act`/`commit`/`begin`/`finishPend`/`undoF`/`redoF` (:818–824, :1335); tasks popover `tasks` (seeded by `TASKS0`, ticked by `tickTasks` every 1 s, GPU limit 2, :850, :1073–1075).
- *Assets:* `tool`, `q`, `cat` (All / In project / Library / Favorites), `fav`, `view` (grid/list), `asel`, `apv` (inline preview); data `ASSETS` (:755–768); import via hidden `<input type=file>` + `pickImport`/`importFiles` (:957–961, reads real file names, object URLs and audio/video duration); `addAsset` (:965–985) with kind→track rules `kindOfAsset`/`trackOk`, Overwrite/Insert placement `place` (:916–920); animation presets `applyAnim`, transitions `applyTransition`, subtitle actions `subAction` (:986–995). Items with an `href` (templates, AI tools, subtitle import/translate) show an "Open" link instead of adding.
- *Layers:* `layers` (seed `L0`, 13 layers, :726–739), tree rows (:1094–1110) with group headers (`grp`, `closedG`), filter `lq`, rename `renaming`/`rnVal` (`startRename`/`rnDone`), eye/lock (`toggleVis`/`toggleLock`), drag reorder `reorder`, `move` (forward/back), `group`/`ungroup`, multi-select `multi`, body part `part`.
- *Canvas:* `stageLayers` (:1116–1138) render the scene from layer + clip data with keyframe evaluation `ev`/`evL` (bezier `bezY`, Hold); camera/stage view `camView` (Shift+C) with camera frame `camBox`; tools `ctool` select/hand (pan); `grid`, `rulers`, `safe`, `showPath` (motion path from x/y keys); `stageZoom` Fit/25–400 %; `quality` (`QFPS` 30/15/10/10 fps playback stepping + blur); move/resize (8 handles, Shift = proportional)/rotate (Shift = 15°) with edge/centre snap guides `guide` (Alt disables) in `onMove` (:1316–1320); drop target `dropStage`.
- *Playback:* `t`, `playing`, `loop`, `range` (in/out `setIn`/`setOut`/`clearRange`); `togglePlay`/`tick` uses `requestAnimationFrame` (:844–846); `follow` scrolls the timeline with the playhead; timecode `fmt` HH:MM:SS:FF.
- *Inspector – Properties:* Character section (`rig` label, pose, animation, speed, facing, 8 expressions `EXPR`, eye movement, blink, lip sync, voice, bone rotation for Head/Arms on Alex); Camera (shots Wide/Medium/Close-up, zoom/pan/rotation, shake, Auto-frame speakers `autoFrame`); Audio (meter, volume/pan/fades, speed, toggles); Text (per-clip text for title/bubble/subtitle, font, weight, subtitle styles); Transform fields `FD` X/Y/W/H/Scale/Rotation applied on Enter/blur via `drafts` (:1167–1168), opacity, anchor, flip; Appearance (blend, mask, shadow, outline); Color adjustment. Collapsible via `sec`. Lock guard `canEdit`/`canClip` (:838–839).
- *Inspector – Animation:* presets (`PRE`), keyframe list `kfList`, Prev/Next/Add, per-key easing `setEase` + draggable bezier graph (`bez1`/`bez2`, drag mode `bez`), selected key `selKey`, `deleteKeys`.
- *Inspector – Effects:* per-layer `fxs` list (toggle, amount), add Blur/Glow/Drop shadow/Vintage/Cinematic, transitions; disabled for audio and camera (`fxOk`).
- *Timeline:* `tracks` (seed `T0`, 13 tracks), `clips` (seed `CL0`, 59 clips), `zoom` (0.3–4, `pps`=14×zoom), `snap`, `editMode` overwrite/insert, `addTrack`/`removeTrack`, track mute/solo/visibility/lock/collapse `setTrack`; clip select/multi-select `selClip`/`selClips`, move (incl. vertical to a matching track), trim, split, duplicate, cut/copy/paste (`this.clipboard`), select all, nudge; keyframe diamonds on clips (drag mode `key`); scene band `SCENES`/`SCOL`; drop markers `dropT`; pending VO clip "Mia 09 · generating…" until task t2 completes (`voReady`).
- *AI Director:* see drawer list below; `msgs` (seeded with one applied plan), `prompt`, `scope`, `model`, `aiBusy`/`aiStep`, `attach`, `manual` (manual-edit tracking `noteManual`).
- *Command palette & shortcuts dialog:* `palOpen`/`palQ`/`palI`, `palCmds`/`palList`/`palRun` (:878–884); `keysOpen`, groups `KG`.

**AI Director drawer** (`runAI` :999–1001, `plan` :1002–1041, `applyPlan` :1042–1046): model select (Qwen2.5 7B local; 14B → error card with "Retry with Qwen2.5 7B"; "Cloud LLM (not configured)" → warning toast and the model is not changed); 5 scope chips; 4-step progress (420 ms each) with Stop; regex intent router: vertical 9:16 and 5 s intro → **Preview only** cards; unknown noun → "Missing asset" card (Import file… / Browse objects); night background (clip `bgv` patch); camera zoom; walk/move toward a named layer; expressions; fade in/out; add a library asset; otherwise "Not supported". Plans show steps, meta, warnings (locked layers, manual edits) and before/after thumbnails; Apply = one undo entry `AI plan · <title>`; newer request marks older pending plans "Superseded"; undo/redo update plan status; Clear conversation has Undo.

**Components used.** Shared: `WorkflowBar` (step 7). Screen-local (markup only, no separate files): menubar + menus, workspace menu, tasks popover, tool rail, asset card, layer tree row, stage object, selection box, playback bar, AI plan card, inspector sections, timeline track header/lane/clip, context menu, toast (4 kinds `TK`, :1227), shortcuts dialog, command palette.

**Interactions & keyboard (summary; full spec in INTERACTION_SPEC).** One root `onKeyDown` (`onKey`, :855–860): `comboOf` → `KMAP` (from `SK`, 50 bindings, :783–790) → `cmd` (:861–876); ignored while typing in INPUT/TEXTAREA/SELECT/contentEditable or when palette/shortcuts dialog is open; Space/Enter on a focused button or link keep their native action, and focus returns to the root after mouse clicks (:1340). Browser-reserved Ctrl+R/L/0 show a remap toast (`REMAP`). Ctrl+N/O/E/,/Shift+V open the palette pre-filtered (navigation needs a link). Mouse: canvas drag/resize/rotate, Hand pan, clip move/trim, key drag, ruler scrub, 4 splitters, bezier handles — all via `drag.mode` in `onMove`/`onUp`. Keyboard extras: tree arrows/Home/End/Enter/F2 (`treeKey`), menu arrows/Home/End/Esc (`menuKey`), stage object arrows nudge 0.5 % (Shift 5 %), clip Enter select + Alt+←/→ nudge, dialogs trap Tab and close on Esc (`dlgKey`, `palKey`). Context menus on canvas, stage object, layer row, clip, empty lane, asset (`openCtx` clamps to viewport, :891).

**States**

| State | Where / trigger |
|---|---|
| Empty | Inspector "Nothing selected"; "No keyframes yet"; "No effects yet"; asset "No matches"; AI intro text when `msgs` empty; palette "No commands match" |
| Loading / progress | AI "Planning changes…" steps; "Saving…" (600 ms); tasks % bars; VO clip hatched "generating…" |
| Error / failure | Toast kinds success/info/warning/error (error uses `role=alert`, 7 s); wrong-track drop error; locked-layer warnings; AI error / Not supported / Missing asset cards; failed tasks in popover with links |
| Success | Toasts with Undo after edits; plan status "Applied"; task "finished (simulated)" toasts |
| Confirmation / undo | No confirm dialogs: destructive edits are undoable (toast Undo, Edit › Undo label, Ctrl+Z/Ctrl+Shift+Z); "Delete layer + N clips" names the scope |

**Data.** `I` (icon paths), `COL`/`KIND` (track colours/labels), `DUR=60`, `HDR=200`, `FPS=30`, `SUBS` (11 cues), `SCENES` (5), `SCOL`, `EASE`, `PROPS`, `L0`, `T0`, `CL0`, `ASSETS`, `TOOLS`, `SHORT`, `BGV`/`BGMAP` (background variants), `CHARC` (canonical skin/shirt colours), `FXV`, `LFX`, `EXPR`, `MOUTH`, `POSE`, `ALIAS`/`GENERIC` (AI name matching), `WS`, `QFPS`, `SK`/`KMAP`/`REMAP`/`KB`, `TASKS0` (8 canonical tasks). No localStorage.

**Navigation** (outgoing; Main has no inbound route parameters)

| Target | Where in Main |
|---|---|
| Home | Logo; File › New project… / Open project…; palette; template assets |
| Preview | Header "Preview & review"; File menu; palette |
| Export | Header "Export"; File › Export…; palette; task-popover links "Export Manager" / "Open Export Manager" |
| Settings | Header gear; Help › Settings; palette; shortcuts dialog "Customize in Settings" |
| Models | Task popover "Open Task Center" (:115); AI › AI Models & Task center; palette; AI error card; Studio Pro voice note |
| Characters | "Open in Characters" (rig row); Animation › Character rigging; AI-tool assets; failed auto-rig task "Fix in Characters"; palette |
| Voice | "Edit visemes"; AI › Voice Studio; AI-tool assets (Generate voice, Auto lip-sync); palette |
| AudioText | "Open Audio & text"; "Open Subtitle editor · 11 cues"; subtitle/AI-tool assets; palette |
| Library | Animation › Motion library; "Motion library" link in the Animation tab; palette |
| Storyboard | Workspace menu "Open Storyboard"; AI › Storyboard; palette |
| AIStudio | AI › Script to animation; asset "Script → storyboard" |
| Welcome | Help › Welcome tour |
| DesignSystem | Help › Prototype › Design system |

Linked from: Home, Welcome, AIStudio, Storyboard, Library, Characters, Voice, AudioText, Preview, Export, Models, Settings, DesignSystem, Audit (flow), WorkflowBar (step 7 on other screens).

**Simulated vs functional**

| Functional in the prototype | Simulated |
|---|---|
| Layer/clip/keyframe editing, evaluation and canvas rendering; undo/redo; snapping; workspace layouts; import of real local files (name, size, image preview, media duration); command palette; shortcut registry | AI Director planning (regex router, canned plan text); background tasks (timers); save/autosave (toast + label only); audio (meters, volume, fades — no sound); camera Track / Motion preset / Parallax and non-Alex Pose (labelled "(simulated)"); attachments ("used as context only (simulated)") |

**Implementation status** (`audit/findings.md` + `audit/fix-status.txt`, latest line wins)

| Status | Findings |
|---|---|
| F — critical | E01 AI Director apply · E02 left-panel splitter |
| F — high | E03 keyframes & graph · E04 preview canvas · E05 added layers timing · E06 Space · E07 shortcuts · E08 undo · E09 scale field · E10 delete scope · E11 composer · E12 AI parsing · E13 workspace presets · E14 playback bar |
| F — medium/low | E15 text layers · E16 added-layer look · E17 timeline clips · E20 groups · E21 inspector controls · E22 inspector by kind · E23 asset panel · E24 import · E25 asset dead ends · E26 toasts · E27 locking · E28 save state · E29 timecode · E30 canvas zoom · E31 context menus · E32 inspector tabs · E33 AI placement · E34 AI conversation · E35 layers title · E36 panels · E37 accessibility · E38 1280×720 · E39 timeline view · E40 Edit menu · E41 playback timing · E42 drop targets · E43 task status · E44 complexity |
| F — shared | X06 shortcuts & palette · X07 task data · X32 version · S38 app shell · X21 persistence · X23 headers · X26 button sizes |
| P | **E18** in/out range drives loop and AI scope but can't reach Export · **E19** layer and track order still separate · **E45** no J/K/L shuttle (K/L in use) · X01 deep links · X24 toasts |

Remaining gaps:
- E18 / E19 / E45 as above.
- Task list is seeded like Models/Export but simulated independently: failed tasks show 0 % here (`TASKS0`, :793) and 40 % / 76 % in Models (`T0`, Models :233–234).
- Links labelled "Export Manager" / "Open Task Center" land on the default tab of Export / Models (X01).
- Shortcuts come only from Main's own `SK`; customisations made in Settings don't apply (no shared state).
- Toast timing (3.4 s / 6 s with Undo / 7 s for errors, :816) differs from the design-system rule (X24).

---


## AudioText — Audio mixer · Subtitles

**Screenshots:** [09-audiotext (1280x720)](../screenshots/1280x720/09-audiotext.png) · [09-audiotext (1440x900)](../screenshots/1440x900/09-audiotext.png) · [audiotext-audio-editor (1440x900)](../screenshots/1440x900/audiotext-audio-editor.png) · [audiotext-translate (1440x900)](../screenshots/1440x900/audiotext-translate.png)

**Source:** `prototype/project/AudioText.dc.html` · 112.8 KB · not a workflow step. It embeds `<dc-import name="WorkflowBar" step="7">` (`:55`), so it shows step 7 "Edit timeline" as a sub-tool of the editor. AudioText is not one of the 9 WorkflowBar steps.

**Purpose.** The editor's secondary screen for sound and on-screen text. The *Audio editor* tab is a 4-track clip timeline with per-clip fades, speed and effects, a music volume envelope, a mixer with a computed master loudness, and an audio library. The *Text & subtitles* tab is a cue table with EN/KM/KO language tracks, translation, SRT/VTT import/export, a styled live preview, and title/text templates.

**Layout regions**
- Root `div tabindex=-1 onKeyDown={{onKey}}` (`:45`): `height:100vh;overflow:hidden` column.
- Header (`:46–54`): logo → Home, project chip "· Saved locally", tablist **Audio editor | Text & subtitles** (`TABS`, `:469`), Play/Pause + timecode "/ 01:00", Simulated pill, "Back to editor". WorkflowBar below (`:55`).
- The screen opens on the subtitles tab (`state.tab:'subs'`, `:357`).
- Audio tab: a fixed tool bar and tool-note bar; the timeline, which scrolls (`min-width:900px`, sticky ruler, 192 px track headers); the mixer, pinned below; a right aside, 300 px (clip settings + library), scrolling on its own.
- Subtitles tab: fixed action, language-track and note bars; the cue table (fixed header, rows scroll); a cue band and summary, pinned below; a right aside, 380 px (16:9 preview, style panel, titles), scrolling on its own.
- Overlays: dialogs `dAuto`, `dImp`, `dTr` (`:270–292`); toast (`:294`).

**Features**
- *Transport*: play toggles `playing`. `tick()` (100 ms, `:369`) advances `t` and loops at 60 s; no audio plays. The ruler and cue band scrub (`scrub`, `bandScrub`, `seekAt`).
- *Tracks* (`mkTracks()`, `:342`): Voiceover · Alex, Voiceover · Mia, Music, Sound effects. Each has Mute/Solo (`tgMute`/`tgSolo`), volume (`setVol`), pan (`setPan`) and a state badge.
- *Clip tools* (`:506–511`): Split at playhead (`splitSel`, `:381`). Trim start/end to playhead (`trimTo`, `:387`), disabled with a reason when the playhead is outside the clip. Add volume keyframe (`addKf`, `:399`). Sync audio to video: toast only. Detect/Clear beats (`detectBeats`, `:406`). The tool-note bar (`toolNote`) explains the current selection.
- *Clip editing*: Drag to move; edge handles trim (`trimBy`, `:390`). Fades and speed are stored per clip (`fi`/`fo`/`sp`; `setFade`, `setSpeed`, `clampFades`) and drawn on the clip. A warning appears when a clip runs past 01:00.
- *Effects* (`FXDEF`, `:308`; `tgFx`, `:395`): Noise reduction: a flag. Normalize −14 LUFS: feeds the loudness calculation. Auto-duck: −2 dB in the calculation, with duck regions drawn. Remove silences: shortens the clip by 12 %.
- *Music envelope*: `kfs` (`mkKfs`, `:344`) drawn as an SVG path. Keys can be dragged in time and level, or moved by keyboard (`kfKey`, `:402`).
- *Master meter* (`rawLoud`/`rawPeak`, `:350–352`): calibrated by `CAL`/`CALP` so the default mix reads −14.0 LUFS-I / −1.0 dBTP. It follows faders, mute/solo, normalize, duck, fades and the envelope. Status: on target, or X LU louder/quieter; `tpWarn` above −0.95 dBTP.
- *Audio library* (`LIB0`, `:309`): Search (`libQ`) and category chips. Preview, capped at 8 s (`libPrev`). "Add at playhead" (`libAdd`, `:407`): picks a free track of the right kind, or creates "Music 2" / "Sound effects 2". HTML5 drag onto a lane. Import (`libImport`, `:417`): hidden `audio/*` input opened by a button; the real duration is read.
- *Cue table* (`:544–561`): Editable start/end (`setTime`/`blurTime`, with `drafts` holding invalid text), speaker select, text for the active language (`setText`), CPS column. Row actions: Insert after, Split (at the playhead or midpoint; `splitText` splits each language), Merge with next, Delete, and the jump-to button. "Add cue at playhead" (`addAtPlayhead`, `:437`). "Follow playhead" (`follow`, `scrollRow`).
- *Validation* (`validate()`, `:331`): Errors: bad time format, past 01:00, end ≤ start, overlap with the previous cue. Errors set `aria-invalid` and show inline. Warnings: reading speed against `LG[x].cps` (17/15/12) and line length against `cpl`, counted in graphemes (`glen`).
- *Languages* (`LG`, `LORD`, `act`, `src`): EN/KM/KO track buttons with done/total counts. Edits change only the active language (`text[L]`). `tf[L]` records the source text each translation came from; if the source changes, the cue shows "May be out of date". "+ X track", remove the active non-source track, per-cue Translate (`trCue`), and the "Translate…" dialog (`trf`, `runTr`, `:447`).
- *Auto-generate* (`openAuto` → `dAuto`, `:453`): counts the user's edits (`countEdits`) and asks before replacing. It restores `SUBS` as the English source and keeps KM/KO on unchanged cues.
- *Import/Export*: Import SRT/VTT (`importSrt`, `:455`; FileReader + `parseSubs`, reads `<v Speaker>`). If the cue times match, the text goes into the active track; otherwise `dImp` confirms replacing all cues. Export SRT/VTT (`exportSub`, `:460`): a real Blob download named `kafka.<en|km|ko>.srt/.vtt`. Export is blocked while any cue has a time error.
- *Preview & style* (`:566–591`): A 16:9 drawn frame showing the cue under the playhead, with words split by `Intl.Segmenter` (`segW`). Animations: karaoke, pop, typewriter, fade, none. Style: font, size, weight, line spacing, letter spacing (disabled for KM/KO), colours, alignment, outline/shadow/background, position, margin with a title-safe warning, safe-area overlay, dual subtitles. Presets `TPL` (`:590`); any manual change switches the preset to 'Custom'.
- *Titles & text* (`TT`, `:310`): 6 templates, including a real SVG speech bubble (`bubblePath`, `ttTail`). "Add" appends to the `added` list (max 5).

**Components used** — shared: header pattern, WorkflowBar, toast with Undo and an optional "Open editor" link (`toast()`/`doUndo()`), modal dialogs, `role=tab` tabs, `aria-pressed` chips, `.btn` (28 px); screen-local: audio timeline: M/S buttons (`.ms`), clip buttons, trim handles, keyframe diamonds (`.kf`), faders, loudness panel, library list; subtitles: `role=table` cue grid, cue band, language-track buttons (`.trk`), preview figure, style panel, title cards.

**Interactions & keyboard**
- Root `onKey` (`:472`): Esc closes a dialog. Space plays/pauses (except on buttons and links). Audio tab only: **S** splits, **K** adds a keyframe. Ignored: form fields, `contentEditable`, any Ctrl/Meta/Alt combination, and keys pressed while a dialog is open.
- Tabs: ←/→/Home/End (`tabKey`).
- Ruler: ←/→ 0.1 s (Shift 1 s), PageUp/PageDown ±5 s, Home/End (`rulerKey`).
- Clips: ←/→ (`clipKey`). Trim handles: ←/→ (`trimKey`). Keyframes: ↑/↓ ±1 dB (Shift 3 dB), ←/→ move, Delete removes.
- Mouse: moving, trimming, keyframe dragging and scrubbing use temporary `window` mousemove/mouseup listeners (`startDrag`/`onMove`/`onUp`, `:421–427`). Library items drag onto lanes with HTML5 drag-and-drop.
- Focus: a new cue's text gets focus (`focusId`). Dialogs focus Cancel on open (`dlgFirst`) and close on Esc or a backdrop click; they have no focus trap.

**States**
- Empty: "No subtitle cues yet" (`noCues`, `:190`); library "No sounds match …"; preview "No cue at …" or "Cue NN has no X text yet"; master "No signal · every track is muted".
- Progress (all timers): "Transcribing with Whisper…" (1.3 s); "Translating…" (1.2 s); "Detecting beats…" (0.9 s); library preview bar.
- Error/validation: cue time errors, which block export; CPS and line-length warnings, "Not translated", "May be out of date"; tools disabled with a reason; clip past 01:00; true-peak warning; margin warning. AI jobs have no failure path. Toasts last 3.5 s, or 6.5 s when they carry Undo or a link (`:371`).
- Confirm/undo: `dAuto` and `dImp` replace-confirm dialogs. Single-level Undo (`undoSnap`) covers clip split/trim/move, keyframes, library add, cue add/split/merge/delete, translate, remove track, auto-generate and import. Text, time and speaker edits, faders, fades/speed and effect toggles have no undo.
- No prototype toggles.

**Data**
- Subtitles: `SUBS`: 11 cues `[start,end,speaker,EN]`, 0–60 s, Alex/Mia. `KM`, `KO`: the Korean track is pre-filled for cues 1–8 only (`mkCues`, `:340`), so it starts with 3 untranslated cues. `DICT`: lookup table that stands in for machine translation. `LG`, `LORD`, `WHO_C` · Audio: `BASE`/`CREST`/`CAL`/`CALP`: loudness model constants. `KIND_C`, `FXDEF`. `LIB0`: 9 sounds. `mkTracks()`: 11 voice clips, "Lo-fi tech bed" 0–60 s, 4 SFX. `mkKfs()`: 6 envelope keys · Templates: `TT` (6 titles), `TPL` (4 subtitle style presets), `COLORS` (5) · Initial state: `t:31.2`, with the music bed selected. localStorage: none.

**Navigation**
- Out: `Home.dc.html`: logo. `Main.dc.html`: "Back to editor"; toast "Open editor" after a title "Add". WorkflowBar (step 7): all step links; Back → `Voice.dc.html`, Next → `Preview.dc.html`.
- In: Main: audio inspector "Open Audio & text" (`:~463`); subtitle inspector "Open Subtitle editor · 11 cues" (`:~472`); "Import SRT / VTT" and "Translate" (`:~763`); AI "Auto subtitles" (`:~768`); palette (`:~880`). Settings: "Open Audio & Text" (`:~180`).

**Simulated vs functional**

| Feature | Functional in prototype | Simulated how |
|---|---|---|
| Clip split / trim / move / fades / speed | Yes, drawn on the timeline | No audio is processed |
| Playback & meters | The playhead moves | 100 ms timer; meters animated with `sin`; silent |
| Master LUFS / dBTP | Recomputed from the mix settings | Formula calibrated to −14 / −1, not measured |
| Noise reduction / remove silences / sync / beats | Flags, shorter clips, markers | Fixed results (e.g. 118 BPM); toasts marked "(simulated)" |
| Library preview | Imported files play through `Audio` | Stock sounds are silent |
| Auto subtitles (Whisper) | Replace confirm and undo | 1.3 s timer restores `SUBS` |
| Translate (Qwen2.5 7B) | Tracks, scope and stale logic | 1.2 s timer + `DICT`; rewritten text stays "Not translated" |
| SRT/VTT import & export | Real parse and real file download | — |
| Titles "Add" | Listed as "Sent to the editor's Text track" | Nothing reaches Main; the toast says "(simulated)" |

**Implementation status**
- Findings, all confirmed in code except where noted: Fixed (F): C03 · C04 · C16 · C17 · C18 · C35 · C36 · C37 · C38 · C39 · C43 · C44 · C45 · C06† · C40 · C41 · C42 · C48† · S38† · X23 · X26†. Partly fixed (P): X24 · X01. C06†: opens on Subtitles as the fix says. Not fully met: C48†: arrow-key tabs, drag seek and 26 px M/S are present, but this screen has no Khmer duration estimate; `glen` only counts graphemes for reading speed; X26†: `.btn` is 28 px, but there are inline 26 px buttons (library Import and Add, `:131`, `:138`) and a 24 px Clear search (`:140`).
- Gaps: All AI and analysis features are simulated, and there is no real audio engine. Undo is one level deep, and field edits can't be undone. Dialogs have no focus trap. The WorkflowBar's Back and Next go to Voice and Preview rather than to the editor. Titles and edits are never shared with Main.


## Preview — Preview & review · step 8

**Screenshots:** [10-preview (1280x720)](../screenshots/1280x720/10-preview.png) · [10-preview (1440x900)](../screenshots/1440x900/10-preview.png) · [preview-export-check (1440x900)](../screenshots/1440x900/preview-export-check.png) · [preview-safe-areas-9x16 (1440x900)](../screenshots/1440x900/preview-safe-areas-9x16.png)

**Source:** `prototype/project/Preview.dc.html` · 31 KB (30,716 bytes, 190 lines) · workflow step **8** (:36).

**Purpose.** Watch the whole 60 s cut, leave time-stamped review notes and run an export-readiness check before continuing to Export. Added in v2 as step 8 of the workflow (listed in the Audit board's "End-to-end workflow (v2)").

**Layout regions.** Root `height:100vh; overflow:hidden` with a root key handler (:28). Header 47 px (:29–35): logo + "Preview", project chip "Saved locally", Simulated pill, "Back to editor", "Export…". Workflow bar (:36). Body `flex-wrap` (:37): Player section (:38–97) — 16:9 stage sized with container queries, scrub bar, transport row, shortcut hint; Review aside 320–380 px (:99–119) with tabs **Review notes** / **Export check**, each panel scrolls (`overflow:auto`). Aside hidden in full-window mode (`side:!full`). Toast (:121).

**Features**
- *Stage:* scene art drawn per scene from `SCENES` (title card, app grid, Producer→Topic→Consumer with moving dots, recap list) — a simplified illustration, not Main's layers; Alex/Mia figures with talking mouth/arm/bob and "…" bubble while their `SUBS` line plays (`mk`, :142); lower-third scene title for 2.5 s; karaoke-coloured subtitles (`words`); safe-area guides (`safe`); crop guides 9:16 / 1:1 / 4:5 (`crop`, `crops`); quality filter Full/Half/Proxy (`qFilter`); buffering overlay "Rendering preview frames…" when playhead passes `cached`.
- *Transport:* `toStart`, `prevScene`/`nextScene` (`go`), `stepBack`/`stepFwd` (1 frame), `toggle`, timecode `tcF` `/ 00:01:00:00`, Loop (`loop`, default on), Subtitles, Safe areas, crop chips, Speed 0.5–2× (`speed`), Quality (`quality`), Mute (`mute`), Full window (`full`).
- *Scrub bar:* `role=slider` (:70) with scene segments `segs`, cached-range stripe `cached`, playhead `ph`, note markers `marks` (open notes; click seeks and opens Notes); mouse drag `scrubDown` (temporary window listeners), keys `barKey`.
- *Review notes:* draft textarea (focus pauses playback, `pauseForNote`), `addNote` at current time, list sorted by time (`notes`), resolve checkbox `tg`, seek `go`, delete `del` with Undo; badge with open count.
- *Export check:* computed `checks` (:156–160): 4 static "Ready" lines, placeholder-asset warning with "Replace in Asset Library" link or "Keep the placeholder" (`serverFixed`), open-notes warning; summary `ready` ("N items to check" / "Ready to export"); "Continue to export".

**Components used.** Shared: `WorkflowBar` (step 8). Local: stage figures, scrub bar, chip toggles, tabs, note card, check row, toast.

**Interactions & keyboard.** Root `onKey` (:177–183), ignored in TEXTAREA/INPUT/SELECT: Space play/pause (not on focused BUTTON/A), ←/→ frame, Home/End, L loop, M mute, F full window, N new note (pauses, exits full window, focuses textarea), Esc exits full window. Scrub bar ←/→ (Shift = 1 s). Tabs are buttons with `role=tab`; no arrow-key tab switching.

**States.** Empty: "No review notes yet…" (`noNotes`). Loading: buffering overlay. Success: toasts "Note added at mm:ss", "Marked as resolved for this review". Warnings: Export check "Check:" rows. Undo: note deletion toast with Undo (5 s). No error state.

**Data.** `SCENES`, `SCOL`, `SUBS` (identical to Main), `FPS=30`, `tcF`, `tcS`, `IC`. State: `t, playing, loop, speed, quality, mute, full, subs, safe, crop, tab, cached, draft, notes` (3 seeded, one resolved), `nid, serverFixed, toast`. Timer: `setInterval` 50 ms advances `t` and the cache (:134). No localStorage.

**Navigation.** Out: Home (logo), Main ("Back to editor"), Export ("Export…" header, "Continue to export"), Library ("Replace in Asset Library"), WorkflowBar (Back → Main, Next → Export). In: Main (header, File menu, palette), Export ("Back to preview"), Home (workflow step list), Settings (help article "Open Preview"), WorkflowBar, Audit flow.

**Simulated vs functional**

| Functional | Simulated |
|---|---|
| Playback clock, scrubbing, scene jumps, subtitles timing, guides, crops, notes CRUD with markers and undo, export-check logic | Scene art is a fixed illustration (Main's edits don't appear); audio (Mute only changes the icon/toast); frame cache and quality (CSS blur); "11 voice lines generated", loudness figures |

**Implementation status.** No findings target Preview; it is step 8 of the workflow bar introduced by the S02/X02 fixes (both F). Gaps: Alex/Mia skin colours differ from canonical data (`#F2C9A5`/`#C98E6B` at :143 vs `#E6B48F`/`#F0C3A0` used by Main and Export); `.btn` height is 30 px (:18) although the design system specifies 26/28/32; notes don't travel to the editor (Settings' help text claims they "link back to the editor").

---


## Export — Export dialog · Export Manager

**Screenshots:** [11-export (1280x720)](../screenshots/1280x720/11-export.png) · [11-export (1440x900)](../screenshots/1440x900/11-export.png) · [export-gif (1440x900)](../screenshots/1440x900/export-gif.png) · [export-manager (1440x900)](../screenshots/1440x900/export-manager.png)

**Source:** `prototype/project/Export.dc.html` · 63 KB (62,744 bytes, 373 lines) · workflow step **9** (:49; last step, so the bar shows Back only).

**Purpose.** Configure and start a (simulated) render of the project with platform presets, format/codec/quality settings, scope and live estimates, then follow and manage jobs in the Export Manager tab.

**Layout regions.** Root `height:100vh; overflow:hidden` (:38). Header (:39–48): logo, "Export", project chip, header tabs **Export** / **Export Manager** (`role=tablist`, badges "N active"/"N failed"), Simulated pill, "Back to preview", "Open editor". Workflow bar (:49).
- *Export tab* (:51–172): dimmed static editor sketch as backdrop (:53–66, `aria-hidden`); centered panel (max 1140 × 860, :68) with title row + Close (×) link; left settings column scrolls (:74); right aside "Preview and estimates" scrolls separately (:132); fixed footer with estimate, queue link and buttons (:162–169).
- *Export Manager tab* (:174–206): page scroll area with header (filters, Clear completed, New export), GPU-limit info banner with link to Models, 4 resource cards, job list, footnote.

**Features**
- *Platform preset* `PLAT` (YouTube, YouTube Shorts, TikTok, Facebook, Instagram Reels, Instagram Feed, Custom) sets aspect/res/fps/format; any manual change switches to Custom (`cust`).
- *File:* name (`name`, invalid characters replaced, empty → error), folder (`folder`, default `EXP_DIR`), Browse (toast).
- *Format & codec:* `CODECS`/`FKIND`/`EXT` (MP4, MOV, WebM, GIF, PNG sequence, WAV, MP3); Frame section hidden for audio: aspect `ASP`, resolution `RES` incl. Custom W×H validated 16–7680 × 16–4320 and rounded to even (`dims`), fps 24–60.
- *Quality & encoding:* `QUAL` Draft/Standard/High/Maximum (sets CRF/bitrate); Advanced (`adv`) rate control VBR/CBR, CBR bitrate slider 2–80 Mbps with "Reset to …" (`mbpsOv`); notes for ProRes/GIF/PNG; toggles Hardware acceleration (NVENC only for H.26x/AV1), Transparent background (only alpha-capable codecs), Include audio, Chapter markers — inapplicable ones disabled with reason (`T`, `chapWhy`); Subtitles Off / Burn in / Sidecar .srt with per-format restrictions (`subsOk`).
- *What to export:* Entire project, Single scene (`scene`, `SCENES`), Custom range `rin`/`rout` (mm:ss, live validation `range()`, blur clamps to 01:00 with `clampNote`).
- *Preview & estimates:* framed preview with Fit / Fill / Blurred-fill reframe (`fit`) when aspect ≠ 16:9, alpha checkerboard, burned-in subtitle sample, audio waveform for audio formats; warnings list (`W`: Fix/Check/Note/Ready); summary rows; size/time from `calc()` (`recOf`, `QUAL`, codec factors); footer estimate `footEst`.
- *Submit:* `submit(go)` → `problems()` blocks with a toast; "Export now" starts or queues next and switches to the Manager; "Add to queue" appends with position and a "View" action (`makeJob`).
- *Export Manager:* jobs `jobs` (seed `J0`), filters All/Active/Completed/Failed (`FL`), sort by state (`RANK`), per-state actions (Pause/Resume/Cancel with inline confirm, Move to front / Start now, Remove from queue, Play, Open folder, Retry, Retry at 480p, Copy details), stage text `stageOf`, progress `tick()` every 300 ms (one export runs at a time; next queued starts automatically), resource cards `res`, `clearDone` with Undo.

**Components used.** Shared: `WorkflowBar` (step 9). Local: header tabs, preset tile, chip groups, switch toggle (`.tg`), warning row, summary grid, job row, inline alertdialog, toast.

**Interactions & keyboard.** Header tabs: ←/→/Home/End with roving `tabindex` (`tabKey`, `pickTab`). No root key handler and no Esc handling: the "dialog" is a page panel, not `role=dialog`; Close/Cancel are links to Main.

**States.** Empty: Manager `emptyMsg` per filter + "Show all exports". Progress: striped animated bars, stage text, ETA. Error: failed GIF job (`err`, Retry, Retry at 480p, Copy details); form problems shown as "Fix:" warnings, `aria-invalid` fields, range message `role=alert`. Success: "Export complete · … (simulated)" toast with "Open folder". Confirmation/undo: cancel export inline confirm → toast Undo (restores as paused); Remove from list and Clear completed have Undo.

**Data.** `PLAT`, `ASP`, `RES`, `CODECS`, `FKIND`, `EXT`, `QUAL`, `SCENES`, `LEN=60`, `EXP_DIR='D:\MotionStudio\Exports'`, helpers `even`, `mmss`, `dur2`, `psec`, `size`, `recOf`, `IC`, `KAFKA`, `J0` (6 jobs: YouTube 1080p running 42 %, TikTok 9:16 queued, Office loop GIF failed at frame 114, 3 completed exports from other Home projects), `RANK`. No localStorage.

**Navigation.** Out: Home (logo), Preview ("Back to preview"), Main ("Open editor", Close ×, Cancel), Models ("Open AI Models · Task center tab"), WorkflowBar (Back → Preview). In: Main (header, File menu, palette, task links), Preview ("Export…", "Continue to export"), Models (task open/fix links), Home (File › Export project…, sidebar Export Manager, workflow list), Settings (help article), WorkflowBar, Audit flow.

**Simulated vs functional**

| Functional | Simulated |
|---|---|
| All settings logic, validation, compatibility rules, estimate formulas, queue ordering, job state machine, undo | Rendering/progress (timer), speeds, file sizes and times (illustrative formulas), folders, Play/Open folder/Browse/Copy details (toasts), resource figures, NVENC |

**Implementation status.** F: X07† task data, X08 GIF error, X09 range validation, X10 quality vs bitrate, X16 paths, X27† dialogs, X29 layout (aside scrolls separately, footer estimate), X33 queue toast, X34 manager actions, X35 history data, X36 options, X37 backdrop. Cross-screen: S38† F, X01 P, X23 F, X24 P, X26† F.
Gaps: X27's note says Export dialogs close on Esc, but Export has no Escape handling at all (panel is not modal); `.btn` height 30 px (:18) vs documented 26/28/32 (X26 is F); range set in Main never arrives here (E18 P); opens on the Export tab, so links labelled "Export Manager" elsewhere land one tab off (X01 P).

---


## Models — AI Model Manager · Task Center

**Screenshots:** [12-models (1280x720)](../screenshots/1280x720/12-models.png) · [12-models (1440x900)](../screenshots/1440x900/12-models.png) · [models-paid-confirm (1440x900)](../screenshots/1440x900/models-paid-confirm.png) · [models-processing-cloud (1440x900)](../screenshots/1440x900/models-processing-cloud.png) · [models-task-center (1440x900)](../screenshots/1440x900/models-task-center.png)

**Source:** `prototype/project/Models.dc.html` · 72 KB (72,117 bytes, 362 lines) · not a workflow step (no WorkflowBar).

**Purpose.** Manage local AI models (install, update, test, configure, remove), choose processing mode and cloud routing/provider/spending, and monitor all background tasks in the Task center.

**Layout regions.** Root `height:100vh; overflow:hidden` (:39). Header (:40–48): logo, "AI Models", tabs **Models** / **Processing & cloud** / **Task center** (badges running/failed), processing-mode badge, Simulated pill, Settings, Open editor.
- *Models tab* (:50–121): left nav 236 px scrolls (categories `CATS` + "This computer" hardware panel); centre column (summary bar, search, install filters, Drive D: bar) with card grid scrolling (:79); right details aside 340 px scrolls (:101).
- *Processing & cloud tab* (:123–166) and *Task center tab* (:168–194): single scroll areas.
- Paid-request modal (:196–202) and toast (:203).

**Features**
- *Catalogue:* `models` (seed `M0`: 12 local + 2 cloud), category filter `cat`, search `q`, install filter All/Installed/Available/Updates (`FL`), summary "7 of 12 local models installed · 1 update" (computed), selected card `sel`.
- *Card actions:* Download/Update (`startDl` → status `dl`, progress in `tick()` every 400 ms), Pause/Resume/Cancel download, Download again (BiRefNet checksum error), Configure, Test (`runTest`, 1.2 s), "Not available on this computer" (incompatible), cloud "Set up API key" → Processing tab.
- *Details aside:* uses, spec rows incl. Location path, Configure fields from `cfgDef` (chips / range / text bound to `cfg`), Test result, cloud message, Remove with inline confirm (`confirm`) + Undo.
- *Hardware panel:* `hw` rows (CPU, GPU busy from running GPU tasks, RAM, VRAM used by running tasks, Disk D:), Acceleration badges CUDA · DirectML · CPU, Rescan (`scan`, 1.4 s). Storage bar from installed sizes (`DRIVE`, `OTHER`).
- *Processing & cloud:* `mode` Local only / Hybrid / Cloud only (`MODES`), warnings `modeWarn`/`modeNote`; route table `routes` (`RT`, 6 tasks) with Local/Cloud per task and disabled reasons; provider chips (`prov`), Custom endpoint base URL, API key (password field, Show/Clear) + Test connection (`conn`: keys < 20 chars fail; "simulated check — no request was sent"); usage & spending (`usage`, `limit` $5–100 slider, `atLimit` Block/Ask me), "Ask before paying · Every paid request · always on", "Preview a paid-request confirmation" → modal (`paid`, `paidRows`, $0.24 example; Approve disabled when not connected or over limit with Block; Run locally instead).
- *Task center:* `tasks` (seed `T0`, 8 canonical tasks) + live download tasks; GPU limit chips 1/2/3 (`gpu`, "N of M in use"); filters All/Running/Failed/Done (`TF`); Pause all/Resume all; per-task Pause/Resume/Cancel (inline confirm `tConfirm`)/Retry; error box with Show log (`logs`), Retry (retries fail again at the same point via `failAt`) and fix links; open link to Export for export tasks; scheduler in `tick()` starts queued tasks within the GPU limit and one export at a time.

**Components used.** No shared component. Local: header tabs, category nav button, hardware meter, model card, badge, details rows, mode card, route row (`role=table` div grid), task row (`.tgrid`, compacts to 4 columns below 1366 px, :32–34), inline alertdialog, modal dialog, toast.

**Interactions & keyboard.** Header tabs ←/→/Home/End (`tabKey`). Paid modal: focus moves to Cancel on open, Tab/Shift+Tab trapped, Esc and backdrop click close, focus returns to the opener (`openPaid`/`closePaid`/`paidKey`, :251–252, :324). No screen-wide shortcuts.

**States.** Empty: model list `emptyMsg` + "Show all models"; task list `tEmpty` + "Show all tasks"; "No cloud usage yet…". Loading: download bars, "Testing…", "Scanning…", "Testing…" connection. Error: BiRefNet "Download failed" card; failed tasks with error/log; connection fail message; paid "Check:" block. Success: toasts "… installed and ready (simulated)", "Passed:" test result, "Connected". Confirmation/undo: model removal confirm + Undo; task cancel confirm; paid-request modal.

**Data.** `IC`, `CATS`, `TINT`, `DEV`, `MDIR='D:\MotionStudio\Models'`, `DRIVE=512`, `OTHER=140.44`, `VRAM=8`, `M0`, `KAFKA`, `T0`, helpers `fmtT`, `gb`, `inst`. Installed sizes sum to 7.6 GB; free space 364 GB. No localStorage.

**Navigation.** Out: Home (logo), Settings, Main ("Open editor"), Export (task open links, GIF fix link "Open Export"), Characters (Robo Guide fix link "Open Character Studio"). In: Main (several), Export, Settings (header, AI rows, help), Home, Welcome, Characters, Voice.

**Simulated vs functional**

| Functional | Simulated |
|---|---|
| Filters/search, status machine, GPU-limit scheduler, routing rules, spending-limit logic, confirmations, undo | Downloads, installs, tests, hardware values and scan, API-key test (length check), cloud usage and costs, task progress and failures |

**Implementation status.** F: S43 model status, X03 paid confirmation, X07† task data, X11 GPU count, X12 cloud usage, X13 cloud cards, X14 hardware panel, X15 mode names, X16 paths, X27† dialogs, X28 Robo Guide, X30 layout, X38 empty state, X39 routing, X40 storage data, X41 task grid. Cross-screen: S38† F, X01 P, X21 F, X23 F, X24 P, X26† F.
Gaps: opens on the Models tab, so links labelled "Task Center" (e.g. Main :115) land one tab off (X01 P); task list is a per-artboard copy (X07 note); no project chip in the header (app-level screen).

---


## Settings — Settings · Shortcuts & Help

**Screenshots:** [13-settings (1280x720)](../screenshots/1280x720/13-settings.png) · [13-settings (1440x900)](../screenshots/1440x900/13-settings.png) · [settings-ai (1440x900)](../screenshots/1440x900/settings-ai.png) · [settings-light-theme (1440x900)](../screenshots/1440x900/settings-light-theme.png) · [settings-shortcuts (1440x900)](../screenshots/1440x900/settings-shortcuts.png) · [settings-storage (1440x900)](../screenshots/1440x900/settings-storage.png)

**Source:** `prototype/project/Settings.dc.html` · 61 KB (61,200 bytes, 333 lines) · not a workflow step.

**Purpose.** App preferences in nine sections, the master keyboard-shortcut list (editable, importable/exportable), help articles and About. The only screen besides Welcome/Home that persists preferences.

**Layout regions.** Root `height:100vh; overflow:hidden`, theme CSS variables `themeVars` and root Esc handler (:39). Header (:40–47): logo + "Settings", "App preferences", save indicator (`savedNote`), Simulated pill, AI Models, Open editor. Body: left nav 236 px scrolls (search + `SECS` buttons, :49); main column scrolls (max 880 px, :53–54); help-article drawer aside 360 px (:149–157) when `art` is set. Toast (:159).

**Features**
- *Search* `q`: across all rows (`ROWS` + search-only `XROWS`), sections, shortcuts (first 6 + "Show all"), help articles, version, licences; "Search results" title with count; no-results + Clear.
- *General:* theme cards Dark/Light/System (applied live via `PAL`, System uses `matchMedia`), language (note "Applies after restart (simulated)"), accent (`ACC`, 5), density (`DENS`, changes row heights), text size 12–15 px, reduce motion, higher contrast, on launch, default workspace, project location (→ Storage), auto-update.
- *Editor:* default resolution/fps, autosave, undo steps, snapping, waveforms, thumbnails, default easing, transition length, "Protect manual edits from AI" (always on).
- *Performance:* preview quality, acceleration, CPU limit, proxies, render cache limit, AI memory, GPU tasks at once.
- *AI:* processing mode (3 canonical names), default provider (cloud options disabled with reason + "Set up providers"), language model (14B disabled), TTS model, background-removal model (BiRefNet disabled), AI Director default scope, creativity, "Show a plan before applying" and "Always confirm paid cloud requests" (locked on), link to AI Models.
- *Storage:* four path fields with Change… (toast), cache age, Move models (toast), disk-usage bar (`SB`), Clear cache with inline confirm (`clearAsk`, `cacheGB`).
- *Privacy & security:* analytics, crash reports, locked consent/keychain/voice-consent toggles, voice sample deletion, AI-assisted tag, Export my data (toast), Delete all local AI data (inline confirm, "7.6 GB … 6 voice profiles").
- *Keyboard shortcuts:* `KS` (43 actions in File/Edit/Playback/Timeline/View/AI/App/Tools), search `kq`, category chips `kcat`, record new combo (`rec`, `capture`; Esc cancels, Tab leaves), conflict prompt with Replace (`conflict`), per-row reset with Undo, Reset all with confirm + Undo, Import… (hidden file input + `FileReader`, JSON by action name or id), Export (real `.json` download via Blob).
- *Help & docs:* help search `hq`, 10 `TOPICS` opening an article drawer with steps and "Open <screen>" link; quick actions; Report a problem (textarea, attach-logs checkbox, "Send report (simulated)"); What's new.
- *About:* `VERSION` "MotionStudio AI 0.9.0 · prototype", Documentation/Report links, Check for updates (1.1 s, simulated), licences `LIC` (12).
- *Reset section* (`resetSec`, General also resets theme) with Undo.

**Components used.** No shared component. Local: nav button, setting row (chips / swatch radios / switch / range / text + Change… / button / link), theme card, storage bar, shortcut table (`role=table` div grid) with `<kbd>`, help topic card, article drawer, inline alertdialogs, toast.

**Interactions & keyboard.** Root `rootKey` (:325): Esc closes the article drawer (focus returns to opener) or any inline confirm. Shortcut capture button traps keys except Tab; confirm dialogs auto-focus Cancel (`autoF`). No global shortcuts on this screen.

**States.** Empty: "Nothing matches …" (search), "No shortcuts match", "No articles match". Loading: "Checking…" (updates). Error: shortcut conflict alert. Success: "All changes saved", toasts. Confirmation/undo: Clear cache, Delete AI data, Reset all shortcuts, conflict Replace (confirm); reset section / reset shortcut / reset all (Undo).

**Data.** `LS`, `PAL`, `DENS`, `ACC`, `VERSION`, `D` (all defaults incl. canonical paths), `SECS`, `KS`, `KN`, `splitC`, `TOPICS`, `LIC`, `IC`. **localStorage** key `motionstudio.settings.v1` = `{v: <settings>, keys: <custom shortcuts>}`; loaded with per-key type checks (`load`, :189), written in `componentDidUpdate` when `v` or `keys` change (:190).

**Navigation.** Out: Home (logo), Models (header, provider/BG-model/AI rows, help), Main (header, "Open the demo project", AI Director article), Welcome ("Run the welcome setup again", Getting started article), and help articles to AIStudio, Characters, Voice, AudioText, Preview, Export, Storyboard. In: Main (gear, Help menu, palette, shortcuts dialog), Home (sidebar, "All settings & docs"), Models (header).

**Simulated vs functional**

| Functional | Simulated |
|---|---|
| Live theme/accent/density/text size/contrast/motion on this page; persistence; search; shortcut editing, conflicts, JSON import/export; help drawer; undo | Language, folder pickers, move models, export data, delete AI data, clear cache (state only), send report, update check, hardware detection text; settings don't reach other artboards |

**Implementation status.** F: X03, X06, X15, X16, X17 storage size, X18 search, X19 coverage, X20 help drawer, X21 persistence, X30 layout, X32 version, X42 language & density, X43 reset & report, X44 shortcut capture. Cross-screen: S38† F, X01 P, X23 F, X24 P, X26† F.
Gaps: "Master list · the editor uses exactly these keys" (:97) — Main also binds Ctrl+X, Ctrl+A, Shift+H, Ctrl+], Ctrl+[, Alt+X, Ctrl+' and Alt+1–6, which are not in `KS`; default-workspace options (Standard editing, Animation, Audio, Subtitles, :225) don't match Main's `WS` (no "Subtitles" workspace in Main); Preview help article says notes "link back to the editor" (:181), which Preview doesn't do; changes don't affect other artboards (no shared state).

---


## DesignSystem — Design system

**Screenshots:** [14-designsystem (1280x720)](../screenshots/1280x720/14-designsystem.png) · [14-designsystem (1440x900)](../screenshots/1440x900/14-designsystem.png) · [designsystem-components (1440x900)](../screenshots/1440x900/designsystem-components.png) · [designsystem-editor-parts (1440x900)](../screenshots/1440x900/designsystem-editor-parts.png) · [designsystem-simulated (1440x900)](../screenshots/1440x900/designsystem-simulated.png)

**Source:** `prototype/project/DesignSystem.dc.html` · 64 KB (64,273 bytes, 313 lines) · not a workflow step (contains a live `WorkflowBar step="7"` example, :153).

**Purpose.** In-app design reference for developers: tokens with live contrast checks, component specimens, editor parts, the simulated-feature list and a proposed Electron architecture. Reached from Main › Help › Prototype; not a user-facing product screen.

**Layout regions.** Root `height:100vh; overflow:hidden` with root key handler (:46). Header 47 px (:47–53): logo, tabs **Foundations / Components / Editor parts / Simulated & integration**, "Ctrl K Command palette" button, "Back to editor". Main area scrolls (:54). Overlays: confirm dialog (:218), drawer (:223), command palette (:226), toast (:232).

**Features**
- *Foundations:* dark tokens `COLORS` (23, contrast ratio computed live with `lum`/`ratio`, pass/fail badge), Light tokens `LIGHT` (14), type scale (incl. Khmer/Korean samples), spacing (7 steps), radius & elevation (5), timeline track colours `TRACKS` (10).
- *Components:* buttons (primary/secondary/ghost/danger/disabled; sizes `SIZES` sm 26 / md 28 / lg 32 / icon 28), tooltips, inputs (text, number with drag-scrub label and ±, dropdown listbox with Esc, slider, toggle, checkbox, error text), colour picker (`hsl2hex`/`hex2hl`), tabs + context menu (right-click or Shift+F10), dialog/drawer/toast demos with the "Undo first, confirm only when undo is impossible" rule and toast rules, command palette + `SHORTCUTS` (8), progress bars, status badges, skeleton/empty/error specimens, WorkflowBar + Simulated pill spec.
- *Editor parts:* layer tree (`TREE`, Enter select, ←/→ collapse/expand), property rows with keyframe toggles and drag-scrub, timeline clip (move with 5 % snap, trim, ←/→), resizable split (`split`, mouse + arrows), collapsible sections (`coll`).
- *Simulated & integration:* table `sim` (15 features: prototype behaviour vs proposed real implementation), `arch` (Main process, Renderer React+TS, Preload/IPC, AI sidecar Python, Ollama, FFmpeg), `cmap` (13 proposed React components, e.g. `<AppShell>`, `<Timeline>`, `<AIDirectorPanel>`, `<ExportDialog>`, `<WorkflowBar>`).

**Components used.** Shared: `WorkflowBar` (example). Local: all specimens above.

**Interactions & keyboard.** Root `rootKey` (:307–309): Ctrl/⌘+K opens the palette (not while typing), Esc closes context menu, dropdown, drawer. Header tabs ←/→. Palette: type to filter `CMDS`, ↑/↓, Enter runs (toast "(demo)") or "ask AI Director" when nothing matches, Esc closes and restores focus. Dialog: focus to Cancel, Tab trap, Esc, backdrop click.

**States.** Shown as specimens (skeleton loading, "No characters yet" empty, "Background removal failed" error, progress, badges). Own states: toasts "(demo)", dialog/drawer open.

**Data.** `lum`, `ratio`, `COLORS`, `LIGHT`, `SIZES`, `SHORTCUTS`, `TRACKS`, `CMDS` (16), `TREE`; inline `type`, `space`, `radii`, `sim`, `arch`, `cmap`. No localStorage.

**Navigation.** Out: Home (logo), Main ("Back to editor"), WorkflowBar example (all 9 step links). In: Main (Help › Prototype › Design system) only.

**Simulated vs functional**

| Functional | Simulated |
|---|---|
| Specimen interactions, contrast computation, palette filtering/keyboard, focus handling | Every action outcome (toast "(demo)"); the palette runs no real commands |

**Implementation status.** F: X06 shortcuts & palette, X25 tokens, X45 header & docs, X46 keyboard (root handler). Cross-screen: X24 P, X26† F.
Gaps: documented toast timing (5 s with action / 2.6 s without, :125) isn't uniform — Main uses 6 s / 3.4 s / 7 s for errors (Main :816), Export and Models 6 s / 3.5 s (X24 P); documented button sizes (26/28/32) aren't used everywhere (Export and Preview `.btn` 30 px).

---


## WorkflowBar — Shared component · Workflow bar

**Screenshots:** [15-workflowbar (1280x40)](../screenshots/1280x40/15-workflowbar.png) · [15-workflowbar (1440x40)](../screenshots/1440x40/15-workflowbar.png) · [workflowbar-step5 (1440x40)](../screenshots/1440x40/workflowbar-step5.png)

**Source:** `prototype/project/WorkflowBar.dc.html` · 5 KB (4,939 bytes, 44 lines). Props (`data-props`, :29): `step` (int, default 1, min 1, max 9), `showNext` (boolean, default true; also accepts the string `'false'`), preview 1440 × 40.

**Purpose.** The guided 9-step workflow bar embedded under the header of each workflow screen, showing progress and giving Back / Next links. It has no state or handlers; everything is computed from props.

**Layout.** One `<nav aria-label="Project workflow">` row, min-height 40 px (:16): "Workflow N/9" label; an `<ol>` of 9 step pills joined by connector lines (horizontally scrollable, scrollbar hidden); Back link; primary "Next: <step>" link. All styling inline; the helmet only loads Inter.

**Features.** `WF` constant (:30): `[short name, full name, href, description]` for Create→Home, Import→Library, Characters→Characters, Prompt→AIStudio, Storyboard→Storyboard, Voices→Voice, Timeline→Main, Preview→Preview, Export→Export. `renderVals` (:32–40): clamps `step`; each pill shows ✓ (done), the number, or the current step highlighted (`aria-current="step"`), with title "Step k: full — description" and screen-reader text "(done)"/"(current step)"; `prev` = previous step (none at step 1); `next` = following step unless step 9 or `showNext` false.

**Components used.** None (leaf component).

**Interactions & keyboard.** Plain links only; native Tab/Enter.

**States.** Done / current / upcoming per pill; Back hidden at step 1; Next hidden at step 9 or when `showNext=false`.

**Data.** `WF` only. No localStorage.

**Navigation.** Out: all 9 step screens. Embedded by (`<dc-import name="WorkflowBar">`): Home (`step="1"`, `show-next="{{noNext}}"`), Library 2, Characters 3, AIStudio (`step="{{wfStep}}"`, `show-next="{{ false }}"`), Storyboard 5, Voice 6, Main 7, AudioText 7, Preview 8, Export 9, DesignSystem 7 (live example). Not used on Welcome, Models, Settings, Audit.

**Simulated vs functional.** Fully functional (links); no simulation.

**Implementation status.** No findings target this file; it implements the v2 fixes S02 (F) and X02 (F) ("workflow bar on every step"). Note: AudioText also uses step 7, so the bar can't distinguish it from the editor.

---


## Audit — UX audit · findings & improvement plan

**Screenshots:** [16-audit (1280x720)](../screenshots/1280x720/16-audit.png) · [16-audit (1440x900)](../screenshots/1440x900/16-audit.png) · [audit-partly-fixed (1440x900)](../screenshots/1440x900/audit-partly-fixed.png)

**Source:** `prototype/project/Audit.dc.html` · 65 KB (65,474 bytes, 105 lines; the findings array alone is ≈52 KB on line 83) · not a workflow step; not part of the product.

**Purpose.** Report board for the v1 → v2 UX audit: severity totals, summary, the end-to-end workflow, a prioritized plan and a filterable findings table with fix status.

**Layout.** Page-style board: root `min-height:100vh`, content max-width 1360 px; the whole page scrolls (:23–24). Sections: header with intro and 4 severity cards; 3 summary cards (`SUM`); "End-to-end workflow (v2)" — 9 linked steps (`FLOW`); "Prioritized improvement plan" — 4 columns P0–P3 (first 8 items per severity + "N more in the findings table"); "Findings" — search, filter chips, table (`role=table` div grid, 6 columns: ID, Severity, Screen · area, Finding, Fix, Status + note); footnote on severity scale and verification.

**Filters & paging.** Search `q` (matches any field); Severity chips All severities / Critical / High / Medium / Low (`sevF`); Status chips Any status / Planned (O) / Fixed (F) / Partly fixed (P) / Deferred (D) (`stF`); Screen chips All screens + one per distinct `screen` value (33, incl. combined values like "Main, Settings") (`scrF`). Each chip count is computed with all *other* filters applied (`pass(f, skip)`, :91). Paging: `lim` starts at 30; "Show 30 more (N hidden)" adds 30, "Show all" sets 9999; any filter change resets to 30. Counter "X of 189 match".

**Data format.** `const F=[[id, severity, screen, area, category, finding, fix, status, note], …]` (:83) — 189 rows, 9 fields each, JSON-style double-quoted strings. `severity` ∈ C/H/M/L (`SEV` gives label and colours); `status` ∈ F/P/D/O (`STAT` gives label, colours and mark ✓ ◐ – ○); `note` = fix note. Current content: C 8, H 42, M 99, L 40; F 184, P 5 (E18, E19, E45, X01, X24); no D or O. The rows match `audit/findings.md` + latest `audit/fix-status.txt` exactly (all 189 IDs, no status mismatches). `audit/build_audit.py` regenerates `F` by joining findings with a status file (missing → `O`); it still points at its original paths (`status.txt`, `ms/project/Audit.dc.html`), not `fix-status.txt`.

**State.** `sev`, `st`, `scr`, `q`, `lim`. No handlers besides chips, search and paging; no localStorage.

**Navigation.** Out: the 9 `FLOW` links (Home, Library, Characters, AIStudio, Storyboard, Voice, Main, Preview, Export). In: none (reached only from the canvas).

**Simulated vs functional.** Fully functional report UI over static data.
