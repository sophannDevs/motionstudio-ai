# User flows

How a user moves through MotionStudio AI, step by step, as implemented in the v2 prototype. Each step names the screen (artboard), the exact control labels, what the prototype does (**SIM** = simulated) and what production must do (with the requirement from `PRODUCTION_HANDOFF_REQUIREMENTS.md`). Screenshots are local-runtime renders (`../screenshots/README.md`).

**Navigation model in the prototype.** Screens are separate artboards linked by plain links. The shared **Workflow bar** (`WorkflowBar.dc.html`) sits under the header of each step screen: Back · nine numbered steps (✓ when done, current step marked) · "Next: …". Every screen opens in its own default state with the Kafka demo data; nothing typed on one screen reaches another (REQ-01, REQ-05).

## 1. Main workflow: create → export (9 steps)

```
1 Create project   Home (New project dialog)          → "Next: Import assets"
2 Import assets    Library · Asset Library            → "Next: Prepare characters"
3 Prepare chars    Characters (Character Studio)      → "Next: Animation prompt"
4 Prompt           AI Studio · wizard steps 1–2       → "Generate storyboard"
5 Storyboard       AI Studio step 3 / Storyboard      → "Generate voiceovers"
6 Voiceovers       AI Studio step 4 / Voice Studio    → "Send 11 clips to timeline"
7 Edit timeline    Editor (Main), Audio & Text        → "Preview & review"
8 Preview          Preview & review                   → "Continue to export"
9 Export           Export dialog → Export Manager
```

### Step 1 · Create project (`Home`)
| User does | Prototype response | Production |
|---|---|---|
| Clicks **New Project** (toolbar) or **Start guided workflow** | Opens the **New project** dialog (`newOpen`). Focus moves into it; Esc closes; Tab is trapped. | Same. |
| Picks a start mode: Blank project · Create with AI prompt · Create from script · Create from template · Import existing project | Mode changes the hint and, for templates, shows the template picker (same names as Library). | Mode selects the next screen (AI Studio, template instantiation, import). |
| Sets name, description, storage (`D:\MotionStudio\Projects`), canvas colour, aspect (16:9 · 9:16 · 1:1 · 4:5 · 4:3 · 21:9 · Custom), resolution, fps, audio sample rate | Inline validation (empty name, invalid characters, custom size limits). | Same, plus disk-space and path checks. |
| Clicks **Create project** | The dialog switches to **Project created**: the chosen settings, "Saved to … (simulated)", an amber note that the next steps continue with the demo project "How Apache Kafka Works", the Workflow bar at step 1, **Back to Home**, **Open in editor**, **Next: Import assets**. The new project is prepended to Recent projects (this screen only). | Creates the project folder and `project.json` (REQ-10), opens it in shared state (REQ-01); later steps use the new project, not the demo. |

Screens: [dialog](../screenshots/1440x900/home-new-project-dialog.png) · [created](../screenshots/1440x900/home-project-created.png)

### Step 2 · Import assets (`Library`, Asset Library tab)
| User does | Prototype response | Production |
|---|---|---|
| Drops files on the drop zone or clicks **Browse…** | Real file names are read; files are filed by type (Images, SVG, Videos, Fonts, Music / Sound effects / Voice recordings); image thumbnails use object URLs; unsupported files are named in a toast. Kept in memory only. | Copy or link into the project (REQ-10), extract metadata, generate thumbnails. |
| Organises: folders, tags, favourites, rename, replace, duplicate, delete (Undo), bulk select | Works on this screen. | Persisted in the project. |
| On a character image: **Prepare in Character Studio** | Link to Characters (opens on Overview with the demo cast). | Opens the new character's record (REQ-05). |
| **Next: Prepare characters** | Link to Characters. | Same route. |

Screens: [assets](../screenshots/1440x900/03-library.png) · [templates](../screenshots/1440x900/library-templates.png)

### Step 3 · Prepare characters (`Characters`)
| User does | Prototype response | Production |
|---|---|---|
| Picks a character in the cast list (Alex, Mia, Teacher Kim, Robo Guide, Sophea) | Readiness pill per character (✓ Ready · ○ N steps left · × Needs review). Overview shows **Ready for animation?** and a 5-step checklist linking to the tabs. | Same, computed from real results. |
| **+ New** | New-character dialog: upload (real name, size, pixel size) or library pick; name; type Static / Sprite / Rigged. | Creates a character record and assets. |
| **Cutout** tab: Auto-detect, Erase / Restore brushes, brush size, Undo / Redo, before/after | Brush strokes edit an SVG mask (real); detection and "Run again" are **SIM**; a low-quality result asks for confirmation. | Background removal with U²-Net/BiRefNet/SAM 2 (REQ-08), editable mask. |
| **Body parts** (Rigged), **Rigging** (drag joints, + Child bone, Delete bone, IK toggles), **Expressions** (8 faces), **Animations**, **Voice**, **Lip Sync** (7 mouth shapes) | Edits work on this screen; auto-rig, pose detection and previews are **SIM**. Robo Guide shows the failed auto-rig ("No full body found · confidence 0.21"). | MediaPipe Pose auto-rig, real skeleton for the engine (REQ-07/08). |
| **Add to current scene** | Toast "… added to Scene 3 · Kafka architecture (simulated)" with **Open editor**. Not gated on Ready (H21). | Adds the character layer to the open scene (REQ-01). |
| **Next: Animation prompt** | Link to AI Studio. | Same. |

Screens: [overview](../screenshots/1440x900/04-characters.png) · [cutout](../screenshots/1440x900/characters-cutout.png) · [rigging](../screenshots/1440x900/characters-rigging.png) · [failed auto-rig](../screenshots/1440x900/characters-robo-failed.png)

### Steps 4–6 · AI Studio wizard (`AIStudio`)
The Workflow bar follows the wizard: Content and Asset mapping = step 4, Scenes = step 5, Voices / Review / Generate = step 6. Its "Next" is hidden because the wizard has its own footer button.

| Wizard step | User does | Prototype response | Production |
|---|---|---|---|
| 1 Content | Chooses **Script**, **Prompt** or **Topic**; types, pastes or uploads (TXT, MD, JSON); sets language, audience, duration, style | Live stats (words, speakers, lines, directions, estimated length) parsed from the text (real). Empty content blocks **Detect assets**. | Same parser; LLM-assisted for Prompt/Topic (REQ-08). |
| 2 Asset mapping | Reviews characters (from speakers), backgrounds, objects; picks replacements or uploads; assigns speakers per line | Picker with Undo; "Server icon" is missing and gets a placeholder; **Prepare in Character Studio** per character. | Matching against the real library. |
| → | **Generate storyboard** | Pre-generation check lists blocking items and warnings; **Generate anyway** when nothing blocks. | Same. |
| 3 Scenes | Watches generation; edits a scene prompt; **Regenerate** one or all; **Open full storyboard** | **SIM**: 4 stages × 450 ms with skeleton cards, then the 5 Kafka scenes; "Take N" badges. | LLM scene plan as validated JSON (REQ-08). |
| 4 Voices | **Configure voices**: profile, language, emotion (disabled for Piper), speed per speaker; pronunciations | Preview waveforms are **SIM**. | TTS preview (REQ-09). |
| 5 Review plan | Edits durations, text, action, camera, background; Structured / JSON view | Works on this screen; JSON is read-only. | Plan applied to the project as one undoable step. |
| 6 Generate | Starts generation; Pause / Resume; Cancel (confirm); on failure **Retry failed step** | **SIM** progress across 9 tasks (~6.7 s); "Simulate a failure on the next run" in the Prototype controls strip shows the VoxCPM2 out-of-memory failure at ~61 %. Done → **Open in editor**, **Review storyboard**. | Real jobs through the task service (REQ-01, REQ-08). |

**Leaving mid-wizard:** from step 2 until generation finishes, the logo, Storyboard, Editor, "Prepare in Character Studio" and Voice Studio links ask **Leave AI Studio for X?** (Stay / Leave). The Workflow bar links do not ask (S10 → REQ-05).

Screens: [content](../screenshots/1440x900/05-aistudio.png) · [asset mapping](../screenshots/1440x900/aistudio-asset-mapping.png) · [scenes](../screenshots/1440x900/aistudio-scenes.png)

### Step 5 · Storyboard (`Storyboard`)
| User does | Prototype response | Production |
|---|---|---|
| Selects scenes (click, Shift/Ctrl range), edits title, prompt, duration, background, camera, transition, cast in the inspector | Works with a 50-step Undo. Editing the prompt marks the scene's Generated status "!". | Shared scenes (REQ-01). |
| Duplicate · Split (≥ 2 s) · Merge (adjacent only, reason shown otherwise) · Delete · Add scene · drag to reorder · grid/list | Works on this screen. | Same, persisted. |
| **Regenerate** / **Preview scene** | **SIM** (spinner; Alex moves while a bar runs). | LLM regenerate, engine preview (REQ-07/08). |
| **Generate voiceovers** / **Next: Voiceovers** | Link to Voice Studio. | Same. |

Screens: [grid](../screenshots/1440x900/06-storyboard.png) · [list](../screenshots/1440x900/storyboard-list.png)

### Step 6 · Voiceovers (`Voice`, Conversation tab)
| User does | Prototype response | Production |
|---|---|---|
| Reviews the 11 lines grouped by scene; edits text, speaker, emotion; moves lines; inserts or deletes lines | Line status: Not generated · Changed · regenerate · Queued · GPU busy · Generating · Generated · review · Approved; duration estimates (Khmer by syllables). | Shared dialogue (REQ-01). |
| **Generate missing / changed (n)**, **Stop**, **Approve all**, per-line Play / Regenerate / Approve | **SIM** queue: +4 % per 200 ms, at most 2 lines at once; takes are kept. | VoxCPM2/Piper synthesis (REQ-09). |
| **Sync to scene timing** | Re-spaces starts, speeds lines up to 1.25×, reports changes, **Undo sync**. | Same on real audio. |
| **Send 11 clips to timeline** (enabled when every line has audio) | Link to the editor; passes no data (H07). | Places clips on the Voiceover track (REQ-01). |
| **Lip Sync** tab | Clip picker, lanes (Time, Voiceover, Words, Phonemes, Mouth shapes, Expression), draggable markers, offset/smoothing, **Auto-sync from audio (Rhubarb)** (**SIM**). | Rhubarb on real audio (REQ-09). |

Screens: [conversation](../screenshots/1440x900/07-voice.png) · [lip sync](../screenshots/1440x900/voice-lipsync.png)

### Step 7 · Edit timeline (`Main`; audio and subtitles in `AudioText`)
| User does | Prototype response | Production |
|---|---|---|
| Edits on the canvas (select, move, resize, rotate, snap, camera/stage view Shift+C), in the Layers tree and the Inspector (Properties / Animation / Effects) | Real DOM editing; per-property keyframes `{prop, t, value, ease}` evaluated at the playhead; 100-step labelled history. | Animation engine (REQ-07). |
| Timeline: select, drag (also between compatible tracks), trim, split (S), overwrite/insert, snapping (N), zoom (+ / −), in/out (I / O, Alt+X clears) | Works on this screen. | Same; range shared with Export (REQ-02); one layer/track order (REQ-03). |
| **AI Director** (Ctrl+J): types a request, picks scope (5 chips) and model | **SIM** plan cards built from real layer and asset names; **Apply** makes one undoable change; missing assets, unsupported requests and "Preview only" are explained. | LLM plan → validated edit list (REQ-08). |
| Save (Ctrl+S) | Save state Unsaved → Saving… → Saved (no file is written). | Real save/autosave (REQ-10). |
| Audio & Text (via the editor's links or Workflow bar step 7) | Mixer, clip fades/speed/effects, subtitles per language, Translate…, SRT/VTT export (real download). | Shared tracks and cues (REQ-01). |
| **Preview & review** / **Next: Preview** | Link to Preview. | Same. |

Screens: [editor](../screenshots/1440x900/08-main-editor.png) · [AI Director](../screenshots/1440x900/main-ai-director.png) · [keyframes](../screenshots/1440x900/main-animation-inspector.png) · [subtitles](../screenshots/1440x900/09-audiotext.png)

### Step 8 · Preview (`Preview`)
| User does | Prototype response | Production |
|---|---|---|
| Plays (Space), scrubs, steps frames (← / →), jumps scenes, loops (L), mutes (M), full window (F); toggles Subtitles, Safe areas, crop guides (9:16 · 1:1 · 4:5); speed and quality | CSS-drawn stage per scene with talking characters and word-highlighted subtitles; this is a stand-in for the real render. | Engine preview (REQ-07). |
| **Review notes**: **Add note** (N) at the current time; resolve, delete (Undo), jump to a note | Works on this screen; notes do not reach the editor (H04). | Notes as timeline markers (REQ-01). |
| **Export check** tab | Readiness computed from the demo (scenes, voices, subtitles, audio loudness, the "Server icon" placeholder, open notes) with links. | Real pre-flight (REQ-11). |
| **Continue to export** / **Export…** | Link to Export. | Same, carrying the range (REQ-02). |

Screens: [preview](../screenshots/1440x900/10-preview.png) · [export check](../screenshots/1440x900/preview-export-check.png)

### Step 9 · Export (`Export`)
| User does | Prototype response | Production |
|---|---|---|
| Picks a platform preset (YouTube, YouTube Shorts, TikTok, Facebook, Instagram Reels, Instagram Feed, Custom), file name and folder, format and codec, aspect, resolution, fps, quality (Advanced: rate control, bitrate), subtitles (Off / Burn in / Sidecar .srt), range (Entire project · Single scene · Custom range) | Validation and estimates are computed; reframing preview (Fit / Fill / Blurred fill); warnings (e.g. GIF). | Same UI on real data. |
| **Export now** / **Add to queue** | Switches to **Export Manager**; progress is **SIM**; no file is written. | FFmpeg render queue (REQ-11). |
| Manages jobs: Pause / Resume / Cancel (inline confirm), Move to front, Retry, **Retry at 480p**, Copy details, Play, Open folder | Works on this screen; "Export · Office loop GIF" shows the palette out-of-memory failure. | Real jobs via the task service (REQ-01). |

Screens: [export](../screenshots/1440x900/11-export.png) · [GIF](../screenshots/1440x900/export-gif.png) · [manager](../screenshots/1440x900/export-manager.png)

## 2. Supporting flows

### 2.1 First run (`Welcome`)
Welcome → Language & theme (English / ខ្មែរ / 한국어; Dark / Light) → AI processing (**Local only** recommended / Hybrid / Cloud only) → [Connect a provider, only when not Local only; keys are never entered here] → Hardware (**SIM** scan, "Illustrative values") → AI models (8 recommended; image-to-video disabled: needs 16 GB VRAM) → Storage (`D:\MotionStudio\…`) → Ready. "Skip — configure later" is always available. Preferences persist in `motionstudio.welcome.prefs`. Production: real hardware detection and downloads (REQ-08). [AI processing](../screenshots/1440x900/welcome-ai-processing.png) · [AI models](../screenshots/1440x900/welcome-ai-models.png)

### 2.2 Open an existing project (`Home` → `Main`)
Home › Recent projects or My Projects (grid/list, search, filters, sort) → open → editor with the demo. Non-demo cards are labelled "Opens demo data". **Open Project** accepts `.msproj` / `.json` but reads nothing ("Open "name"?" dialog). Production: REQ-10.

### 2.3 Clone a voice with consent (`Voice` › Voice Library)
**New from reference…** → 1 Reference audio (upload or **SIM** recording up to 60 s) → 2 Speaker name and language → 3 Three consent statements → 4 Consent document and date → **Create cloned voice** (enabled only when complete). The profile shows its consent line; **Revoke consent** disables it (Undo available). Production: real cloning and consent records (REQ-09). [dialog](../screenshots/1440x900/voice-clone-consent.png)

### 2.4 Subtitles in three languages (`AudioText` › Text & subtitles)
**Auto-generate subtitles** (confirm + Undo; **SIM** Whisper) → edit cues (time, speaker, text; CPS warnings; split / merge / insert / delete) → language tracks EN 11/11, KM 11/11, KO 8/11 → **Translate…** (Qwen2.5 7B, local, **SIM**) → validation → **Export SRT** / **Export VTT** (real file download, named `kafka.<iso>.srt/.vtt`). [subtitles](../screenshots/1440x900/09-audiotext.png) · [translate](../screenshots/1440x900/audiotext-translate.png)

### 2.5 Recover from a failed background task (`Models` › Task center → `Characters`)
Editor task popover or Task center shows "Auto-rig · Robo Guide — No full body found · confidence 0.21" with **Retry**, **Show log** and a fix link to Character Studio → Robo Guide's Overview shows the failure and the next steps. Export's GIF failure offers **Retry at 480p**. Production: one task service and deep links to the failing item (REQ-01, REQ-05). [task center](../screenshots/1440x900/models-task-center.png)

### 2.6 Set up a cloud provider and confirm a paid request (`Models` › Processing & cloud)
Choose **Hybrid** or **Cloud only** → route individual tasks to Cloud → provider (Anthropic / OpenAI / Google / Custom endpoint) → API key (masked; **Test connection** is **SIM**) → spending limit and "at limit" behaviour → **Preview a paid-request confirmation** shows the dialog every paid call must show (provider, task, data sent, estimate) with Cancel / Run locally instead / Approve. Usage stays at zero until a provider is connected. Production: keys in the OS credential store; confirmation enforced at the IPC boundary (REQ-08). [processing & cloud](../screenshots/1440x900/models-processing-cloud.png) · [paid confirmation](../screenshots/1440x900/models-paid-confirm.png)

### 2.7 Install or update a model (`Models` › Models)
Filter by category or status → **Download** (size shown; Pause / Resume / Cancel) → **Configure** (quantisation, device, context, temperature) → **Test** (**SIM**) → **Remove from this computer** (inline confirm + Undo). BiRefNet shows a failed download with **Download again**; MediaPipe Pose shows **Update to 0.10.14**. Production: REQ-08. [models](../screenshots/1440x900/12-models.png)

### 2.8 Customise shortcuts (`Settings` › Keyboard shortcuts)
Search, filter by category, click a binding to record a new key, conflicts are reported, reset per action or all (confirm + Undo), import/export. Stored in `motionstudio.settings.v1` but not read by the editor (H02 → REQ-04). [shortcuts](../screenshots/1440x900/settings-shortcuts.png)

### 2.9 Review loop (`Preview` ↔ `Main`)
Preview › Review notes → **Back to editor** → fix → **Preview & review** → resolve notes → Export check → **Continue to export**. In the prototype the notes and fixes do not travel between screens; production keeps notes as timeline markers (REQ-01).

## 3. Edge and error states to keep

| Situation | Where | Prototype behaviour |
|---|---|---|
| Empty script / prompt | AI Studio step 1 | Footer error; Detect assets blocked. |
| Missing asset | AI Studio mapping, Preview Export check, Export warnings | Placeholder with "Replace"/"Choose…" and a warning. |
| Character not ready | Characters, AI Studio mapping, Storyboard warnings | Readiness pill + steps left; Robo Guide "Needs review". |
| Voice cannot run (cloud not configured, Piper limits) | Voice Generate | Disabled option with the reason and a link to Models. |
| Generation failure | AI Studio step 6 | Failed task in red, "Retry failed step". |
| Export failure | Export Manager | Error text, Retry, Retry at 480p, Copy details. |
| Destructive actions | All list screens | Undo toast; confirm only where undo is impossible (exceptions: H11). |
| Leaving unfinished work | AI Studio | Leave confirm (not on Workflow bar links: S10). |
| Paid cloud request | Models | Always confirm; usage limit block. |
