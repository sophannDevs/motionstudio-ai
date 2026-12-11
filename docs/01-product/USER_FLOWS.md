# User flows (production)

How users move through the production MVP, step by step, including the error paths. [design/docs/USER_FLOWS.md](../../design/docs/USER_FLOWS.md) describes the approved flows as the prototype implements them. This document gives each flow's production behaviour for the MVP tiers and links to the design step it implements. Control labels, layouts and screen designs stay as the design defines them.

- **Status:** DRAFT · **Responsible role:** Product Manager with the UI/UX Reviewer · **Approver:** project owner · **Date:** 2026-12-11
- **Related:**
  - [FEATURES.md](FEATURES.md) · [USER_STORIES.md](USER_STORIES.md) · [MVP_SCOPE.md](MVP_SCOPE.md)
  - [INTERACTION_SPEC.md](../02-design/INTERACTION_SPEC.md) (production interaction rules)
  - [SCREEN_SPECIFICATIONS.md](../02-design/SCREEN_SPECIFICATIONS.md)

## 1. Conventions

- **IDs:** UF-nn.
- **DF references:** "DF §1 step 3" means `design/docs/USER_FLOWS.md` §1, step 3.
- **Tiers:** a flow's tier is that of its main feature. Steps that belong to a lower tier are marked.
- **Steps:** each step is written as **user action → system response**. Error paths follow the main path.
- **Persistence:** every edit in these flows is an undoable command and is saved by the project service ([INTERACTION_SPEC.md](../02-design/INTERACTION_SPEC.md) §10).

## 2. Main MVP path

The design's workflow has nine steps (DF §1). In the MVP, steps 4 (Prompt) and 5 (Storyboard, as AI Studio) are not available. The Workflow bar shows them disabled with a reason (SYS-08; DQ-13 decides the exact form).

```mermaid
flowchart LR
  A[UF-01 Create project] --> B[UF-02 Import assets]
  B --> C[UF-03 Prepare characters]
  C --> G[UF-08 Edit timeline]
  C -.Should.-> F[UF-07 Voiceovers]
  F -.-> G
  G -.Should.-> D[UF-04 AI Director]
  D -.-> G
  G --> H[UF-09 Preview]
  H --> I[UF-10 Export]
  H -->|notes, fixes| G
```

Solid arrows are Must. Dotted arrows are Should steps that exist only if their gate passed.

| ID | Flow | Tier | Personas | Design reference |
|---|---|---|---|---|
| UF-01 | Create a new project | Must | All | DF §1 step 1 |
| UF-02 | Import assets | Must | All | DF §1 step 2 |
| UF-03 | Prepare a character | Must (cut-out); Should (background removal) | PER-01, PER-03 | DF §1 step 3 |
| UF-04 | Prompt to animation (AI Director) | Should | PER-03 | DF §1 step 7 (Director panel) |
| UF-05 | Script to animation (wizard) | Deferred | — | DF §1 steps 4–6 |
| UF-06 | Storyboard and scenes | Should† (scene segments); Could (board) | PER-01 | DF §1 step 5 |
| UF-07 | Voiceovers | Should | PER-01 | DF §1 step 6 |
| UF-08 | Edit the timeline | Must | All | DF §1 step 7 |
| UF-09 | Preview | Must | All | DF §1 step 8; DF §2.9 |
| UF-10 | Export | Must | All | DF §1 step 9 |
| UF-11 | Reopen a project | Must | All | DF §2.2 |
| UF-12 | Install a model | Should | PER-03 | DF §2.7 |
| UF-13 | Recover from errors | Must | All | DF §2.5; DF §3 |
| UF-14 | First run | Should† (Must: storage folders) | All | DF §2.1 |

## 3. Flows

### UF-01 Create a new project (Must)

**Entry:** Home, New project. **Features:** PROJ-01, PROJ-03.

1. User picks the Blank or Import start mode. The template mode is Could; the AI and script modes are Deferred and disabled with a reason → the dialog shows the platform presets and a folder field. The folder defaults to the Settings value.
2. User enters a name, preset or custom size, fps and folder → names and sizes are checked inline (DQ-15 sets the size limit).
3. User clicks Create → the project folder and `project.json` are written ([PROJECT_SCHEMA.md](../03-architecture/PROJECT_SCHEMA.md) §10). The editor opens with one scene and a Camera layer, and the header shows Saved.

**Errors:**
- The folder is unwritable or the disk is full → an inline error with the OS reason; nothing is created.
- The name already exists in the folder → an inline error with a suggestion.

**Exit:** the editor, with the Workflow bar at Assets.

### UF-02 Import assets (Must)

**Entry:** Library, Asset Library tab; or a drop on the editor's asset panel, canvas or a track. **Features:** ASSET-01 to ASSET-03.

1. User drops files or clicks Browse… → each file is checked against the accepted types. Accepted files are **copied** into `assets/` by default; linking is an advanced option (RA-17).
2. → Large batches run as one import task with progress. Thumbnails, image sizes, audio durations and waveform peaks are extracted.
3. → A result toast reports the number imported and names each rejected file with its reason.
4. User drags an asset onto the canvas or a track → a layer and a clip are created at the drop point as one undo step. A background replaces the Background clip ([INTERACTION_SPEC.md](../02-design/INTERACTION_SPEC.md) §6).

**Errors:**
- A corrupt or unsupported file → rejected by name; the others continue.
- Not enough disk space for the copies → the import stops before writing, and the shortfall is shown.

### UF-03 Prepare a character (Must; background removal Should)

**Entry:** Characters, New character. **Features:** CHAR-01 to CHAR-03, CHAR-05 to CHAR-07.

1. User chooses Static or Cut-out (the design's "Rigged" type is replaced by Cut-out in the MVP; PQ-11) and picks images.
2. *Optional, Should (TE-06):* user runs background removal on an image → a task with progress and Cancel. The result opens in the mask editor; Save writes a transparent PNG to the project.
3. Cut-out only: user adds part images, sets pivots, parents and rotation limits on the Body parts tab → the preview applies them live.
4. User defines expression and mouth sets by assigning part images to the design's expressions and mouth shapes.
5. → The readiness checklist shows what is missing (CHAR-06, redefined for Static and Cut-out).
6. User clicks Add to scene → one character layer is created at the playhead's scene, and the editor opens with it selected.

**Errors:**
- A part image is missing on disk → the part shows a placeholder and the relink action.
- Background removal fails → the task shows the real error, Retry and a link to Models (UF-12) if the model is missing.

**Where part images come from:** in the MVP, users supply part images (PQ-07). There is no tool to cut one image into parts (MR-01).

### UF-04 Prompt to animation: AI Director (Should, gate TE-04)

**Entry:** the editor, AI Director panel. **Features:** AI-01, AI-02, TASK-01.

1. User types a request and chooses its scope (selection, scene or project) → a plan task starts. The panel shows progress and Cancel.
2. → The local model returns a plan. It is validated against the command schema and the current project revision ([AI_ENGINE.md](../04-engines/AI_ENGINE.md) §6).
3. → Plan cards list each step. Steps that touch locked layers or changed data are marked blocked, with the reason.
4. User clicks Apply → the valid steps run as one undo step, named after the request. Undo removes all of them.

**Errors:**
- An invalid plan → rejected with its reasons; nothing changes; the user may retry.
- The project changed after the plan was made → the plan is marked stale and must be regenerated.
- The model is not installed → a link to UF-12.

### UF-05 Script to animation (Deferred)

The six-step AI Studio wizard (DF §1 steps 4–6) is not in the MVP. Its Workflow bar steps and Home start modes are disabled with a reason. It will be specified when scheduled ([ROADMAP.md](../05-development/ROADMAP.md) MS-13).

### UF-06 Storyboard and scenes (scene segments Should†; board Could)

**Entry:** the editor timeline ruler, or Storyboard (Could). **Features:** STORY-01, STORY-02.

- **MVP (STORY-01):**
  1. User places the playhead and chooses Add scene → the current scene is split at the playhead.
  2. User renames a scene in place on the ruler → the name updates in Preview and in Export's scene picker.
  3. Deleting a scene merges its time into the previous scene, after a confirmation.
- **Could (STORY-02):** the board with cards, reorder, split and merge, as in DF §1 step 5.

### UF-07 Voiceovers (Should, gate TE-05)

**Entry:** Voice, Conversation tab. **Features:** VOICE-01 to VOICE-06, LIP-01, LIP-02.

1. User adds lines, each with a speaker (a character or the Narrator), text, an emotion and a start time.
2. User clicks Generate missing / changed → one task per line, with progress per line and Stop. Only languages that passed TE-05 are offered.
3. User plays and compares takes, then approves one per line.
4. User clicks Send clips to timeline → approved takes are placed on the Voiceover track at each line's time. A clip the user has edited is not replaced without asking (RA-05).
5. *Optional, Should (TE-13):* user runs Auto lip sync → mouth keys are added to the speaker's mouth set and can be edited on the timeline.

**Errors:**
- The voice model is missing → a link to UF-12.
- Generation of one line fails → that line shows the error and Retry; the other lines continue.

**Without the voice gate:** users import recorded WAV files (UF-02) and place them on the Voiceover track by hand. Mouth shapes are then keyed by hand.

### UF-08 Edit the timeline (Must)

**Entry:** the editor. **Features:** ANIM-01 to ANIM-05, ANIM-07, CAM-01, CAM-02, TIME-01 to TIME-05, AUDIO-01, AUDIO-02.

- **Arrange:**
  - User drags layers in Layers or tracks on the timeline → one order changes everywhere (REQ-03).
  - User moves, trims or splits clips, with snapping → each edit is one undo step; overlaps are refused with a message.
- **Animate:**
  - User selects a layer, moves the playhead, and changes a property on the canvas or in the inspector → a key is set at the playhead if the property is animated, otherwise the base value changes ([INTERACTION_SPEC.md](../02-design/INTERACTION_SPEC.md) §5).
  - User applies a motion preset → editable keys are inserted over the chosen range.
- **Camera:** user keys the camera's position, zoom and rotation → Camera view shows the exported framing.
- **Text:** user adds a text layer and types Khmer, Korean or English text → it is shaped with the bundled fonts.
- **Range:** user presses I and O → the in/out range is set for Preview and Export (REQ-02).

**Errors:**
- An edit on a locked layer → refused with the lock message.
- A missing media file → a placeholder on the canvas and the relink action.

### UF-09 Preview (Must)

**Entry:** Workflow bar step 8, or Preview from the editor. **Features:** TIME-06, CAM-02, EXPORT-05; notes are Could (TIME-07).

1. User plays the project at Full, ½ or ¼ quality → the frames come from the same engine as export, and the in/out range loops if set.
2. User opens the Export check tab → missing media and placeholder assets are listed, with fix links.
3. User clicks Continue to export → Export opens with the current range.

**Return path:** user follows a fix link → the editor opens at the item (REQ-05).

### UF-10 Export (Must)

**Entry:** Export. **Features:** EXPORT-01 to EXPORT-05, TASK-01 to TASK-03.

1. User picks a preset (MP4 H.264 in the MVP; other formats are disabled with a reason), the quality and the range (entire project, single scene, or custom) → the pre-flight check runs.
2. User clicks Export → an export task is queued. The Export Manager, the editor popover and the Task center show the same progress.
3. → When the export completes, a toast offers Show in folder and Open.

**Errors:**
- The pre-flight check finds missing media → export is blocked, with the list.
- The encoder fails → the task shows the encoder error summary and Retry.
- The user cancels → the partial file is removed.
- The hardware encoder is unavailable → the software encoder is used, and the choice is shown.

### UF-11 Reopen a project (Must)

**Entry:** Home, Recent projects; or opening a project file from Windows. **Features:** PROJ-02, PROJ-04, PROJ-05.

1. User opens a project → the file is validated. An older schema is backed up and migrated ([PROJECT_SCHEMA.md](../03-architecture/PROJECT_SCHEMA.md) §11).
2. → If a newer recovery snapshot exists, recovery is offered (UF-13).
3. → Media availability is checked. Missing items are badged and listed for relinking.
4. → The editor opens at the last route (REQ-05 AC4, as relaunch).

**Errors:**
- The project was saved by a newer version → refused with a message; nothing is changed.
- The project is open in another instance → the lock is reported, with an option to open read-only.
- The file is corrupt → the `.bak` copy is offered.

### UF-12 Install a model (Should)

**Entry:** Models, Models tab; or a "model missing" link from UF-03, UF-04 or UF-07. **Features:** MODEL-01 to MODEL-03.

1. User opens the catalogue → each entry shows its size, licence, hardware requirement and a compatibility badge from real detection.
2. User clicks Install → the disk space is checked. Then a download task with resume starts, and the file is verified by checksum.
3. → A test run confirms that the model loads. The model becomes available to its features.

**Errors:**
- Not enough disk space → stopped before the download, with the shortfall.
- A checksum mismatch → the file is deleted and never installed; Retry is offered.
- The network fails → the download pauses and can resume.

**Network rule:** downloads start only from this flow, by the user's action (FR-19).

### UF-13 Recover from errors (Must)

**Features:** PROJ-03 to PROJ-05, TASK-01, TASK-03, SYS-04.

| Situation | What the user sees | Recovery |
|---|---|---|
| App or window crash | On relaunch or reload, a recovery dialog with the snapshot's time | Restore, or discard and open the last save |
| Save failed (full or read-only disk) | A persistent "Save failed" banner with the OS reason | Retry, or Save As to another location. The previous file is intact |
| Failed background task | A toast and a failed status in every task view | The Fix link opens the owning screen and item; or Retry |
| Missing media | A badge on the asset and a placeholder on the canvas | Relink by search or by choosing a file |
| Sidecar or runtime crash | The running AI task fails with the error | The supervisor restarts the runtime; Retry |
| Project from a newer version | A refusal message | Update the app |

### UF-14 First run (Should†; storage folders Must)

**Entry:** first launch. **Features:** SYS-05, SYS-09, MODEL-01.

1. User chooses the storage folders (projects, models, cache) → each is checked for existence, write access and free space. Folders on the D: drive are not assumed (C-12 in [ARCHITECTURE.md](../03-architecture/ARCHITECTURE.md) §11).
2. *Should:* the app shows the real hardware and the AI features it can run on this tier → nothing downloads automatically.
3. User finishes → Home opens.

---

## Change history

| Date | Change |
|---|---|
| 2026-12-11 | Created in Phase 5 |
