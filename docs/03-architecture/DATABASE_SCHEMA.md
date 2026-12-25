# App data schema (proposed)

The proposed format of everything MotionStudio AI keeps **outside** project folders: settings, recent projects, export history and presets, task history, recovery snapshots, the hardware profile and the model registry. It also defines the atomic-write protocol that every file in the app, including `project.json`, uses.

The file is named DATABASE_SCHEMA because the architecture documents link to it under that name. **The MVP has no database:** these stores are small JSON files (DEC-018, PROPOSED; [TECH_STACK.md](TECH_STACK.md) §5). §8 says when a database would be worth adding.

- **Status:** PROPOSED · **Responsible role:** System Architect · **Approver:** project owner · **Date:** 2026-12-11
- **Related:** [ARCHITECTURE.md](ARCHITECTURE.md) §6 · [PROJECT_SCHEMA.md](PROJECT_SCHEMA.md) §8, §10 · [IPC_SPEC.md](IPC_SPEC.md) · [API_SPEC.md](API_SPEC.md)
- **Sources:**
  - the Settings screen in the design, `design/docs/SCREEN_INVENTORY.md:792-815` (cited as SI);
  - the persistence requirement, `design/docs/PRODUCTION_HANDOFF_REQUIREMENTS.md:236-240` (cited as RQ);
  - [SCREEN_SPECIFICATIONS.md](../02-design/SCREEN_SPECIFICATIONS.md) SCR-13 and [DESIGN_DECISIONS](../../design/docs/DESIGN_DECISIONS.md) DD-04 to DD-13.
- **Evidence status:** nothing here has been implemented or tested. Retention numbers and intervals are proposals.

## 1. Scope and readers

For the developers of the main-process services (ARC-07, ARC-16, ARC-18, ARC-21, ARC-25, ARC-31) and for the reviewer of privacy and reliability.

| In scope | Out of scope |
|---|---|
| Files in the per-user app data folder | The project document ([PROJECT_SCHEMA.md](PROJECT_SCHEMA.md)) |
| The atomic-write protocol for every file the app writes (§4) | Per-screen view preferences in the renderer's local storage (`RQ:239`) |
| Retention, corruption handling and migration of app data | Log file format ([ARCHITECTURE.md](ARCHITECTURE.md) §10) |

## 2. Principles

1. **Main is the only writer.** Each store has one owning service in the main process. Renderers read and change stores only through IPC ([IPC_SPEC.md](IPC_SPEC.md) §7.8).
2. **Every write is atomic** (§4). A crash leaves either the old file or the new one, never a mix.
3. **Every file is versioned and validated** with zod, like the project file. A file that fails is set aside and replaced by defaults or rebuilt, never half-loaded (§6).
4. **App data can be lost without losing work.** Projects never depend on app data. Losing `recent.json` loses a list, not a project. Recovery snapshots are the one exception, and they are a copy of work, not the only copy after a save.
5. **No project content in app data,** except recovery snapshots and AI generation records that live in the project. App data holds paths, names, settings and metadata.

## 3. Location and layout

The app data folder is the per-user folder Electron provides; its exact path is documented in [DEPLOYMENT.md](../07-operations/DEPLOYMENT.md) §4. The layout extends [PROJECT_SCHEMA.md](PROJECT_SCHEMA.md) §10.

```text
<app data>/
  settings.json                   §5.1  AppSettings
  recent.json                     §5.2  recent projects
  export-history.json             §5.3  finished exports
  export-presets.json             §5.4  user export presets
  tasks-history.json              §5.5  finished tasks
  recovery/<projectId>/
    snapshot.json                 §5.6  the document at the last autosave
    meta.json                     §5.6  where the project lives, revision, time
  hardware.json                   §5.7  cached hardware profile
  models/
    registry.json                 §5.8  installed models (Should)
    <modelId>/…                   model files; layout in MODEL_MANAGEMENT
  logs/                           ARCHITECTURE §10
  staging/<jobId>/                sidecar and export output before it is verified (API_SPEC §3.7)
  *.corrupt-<time>.json           files set aside after a failed load (§6)
```

Every JSON store starts with the same envelope:

```ts
interface StoreEnvelope<K extends string> {
  format: `motionstudio.${K}`;     // e.g. "motionstudio.settings"
  schemaVersion: number;          // integer, starting at 1, per store
  savedBy: string;                // app version
}
```

## 4. Atomic writes and write order

Every file the app writes, in app data **and** in project folders, goes through one function in the main process, `writeFileAtomic`. [PROJECT_SCHEMA.md](PROJECT_SCHEMA.md) §10 relies on this section.

### 4.1 The protocol

1. Serialize and validate the content **before** touching the disk. A value that fails validation is never written (PS §9).
2. Write it to `<name>.tmp-<random>` in the **same folder**, so the final step is a rename on one volume.
3. Flush the temporary file to disk (`fsync`) and close it.
4. For files with a backup (`project.json`, `settings.json`): rename the current file to `<name>.bak`, replacing the older backup.
5. Rename the temporary file to `<name>`.
6. On any error: delete the temporary file, leave the current file and its backup as they were, and report `E_IO` with the reason.

- **Startup clean-up:** leftover `*.tmp-*` files older than one hour are deleted; they are writes that never finished.
- **M1 note (2026-12-12).** As built in `app/src/main/storage/atomic.ts`, step 4 copies the current file to a temporary file, flushes it and renames it to `<name>.bak`, so the current file is never absent and a crash during the backup cannot leave a partial `.bak`. A kill test found a partial `.bak` in 1 of 50 kills when the copy went straight to `<name>.bak`. Evidence: [M1 report](../M1_PROJECTS_ASSETS_REPORT.md). Stale temporary files are also removed from a project folder when it opens.
- **Windows:** whether a rename over an existing file is atomic on NTFS, and whether antivirus scanning or a file opened by another program makes it fail, is AA-07, tested in TE-10. If renames fail transiently, the function retries with a short backoff before reporting `E_IO` **[A]**.

### 4.2 Write order for a project save

A save may add media and change the document. The order guarantees that `project.json` never refers to a file that is not yet on disk:

1. Write new media (imports, generated takes) into `assets/` and `audio/`, each with §4.1. Generated media arrives from `staging/` and is **moved** after it is verified ([API_SPEC.md](API_SPEC.md) §3.7).
2. Write `project.json` with §4.1, including the `.bak` step.
3. Delete the project's recovery snapshot (§5.6), because the save now holds that state.
4. Remove media files the saved document no longer references only after step 2, and only by the policy in IPC_SPEC Q-02.

If the app dies between steps 1 and 2, the project keeps the old document plus some unreferenced files: no data is lost, and the files are reported as unused.

### 4.3 One writer per file

- Each file has a queue in its owning service. Writes to the same file never overlap; a newer write waits for the current one and replaces any write still waiting (last write wins).
- Settings changes are coalesced: one write at most every 500 ms **[A]**.
- A second app instance does not write app data: the app is single-instance (ARC-01). A second process opening the same **project** sees `.msproj-lock` (PS §10).

## 5. Stores

### 5.1 Settings (`settings.json`)

Owner: the settings service (ARC-25). The sections follow the design's Settings screen (`SI:798-806`). Values the MVP does not support are left out: Light and System themes (DD-10), the interface language (DD-11), analytics and crash reports (NFR-07; SCR-13), and cloud providers (MODEL-05, Deferred).

```ts
interface AppSettings extends StoreEnvelope<'settings'> {
  general: {
    accent: string;               // one of the design's 5 accents (SI:798, ACC)
    density: 'compact' | 'comfortable';
    textSizePx: number;           // the design allows 12–15; DD-07 removes the 15 px ceiling, the new maximum is open (Q-01)
    reduceMotion: boolean;
    higherContrast: boolean;
    onLaunch: 'home' | 'lastProject';
    defaultWorkspace: string;     // a workspace ID (SYS-07)
  };
  editor: {
    defaultWidth: number; defaultHeight: number;   // DD-12 ranges
    defaultFps: 24 | 25 | 30 | 50 | 60;
    autosaveSeconds: number;      // PROJ-04; range and default in Q-02
    undoDepth: number;            // 100 by default, 50–500 (DD-13)
    snapping: boolean;
    showWaveforms: boolean;
    showThumbnails: boolean;
    defaultEase: 'linear' | 'in' | 'out' | 'inOut';
    transitionMs: number;
  };
  performance: {
    previewQuality: 'auto' | 'full' | 'half' | 'quarter';
    hardwareAcceleration: boolean;     // takes effect after restart
    cpuLimitPercent: number;           // 25–100
    renderCacheLimitMb: number;
    jobLimits?: { gpu?: number; cpuHeavy?: number; light?: number };   // overrides of DD-05's detected limits
  };
  ai?: {                          // Should
    processingMode: 'localOnly';  // the only MVP mode (MODEL-04)
    languageModelId?: string;
    voiceModelId?: string;
    cutoutModelId?: string;
    directorScope: 'scene' | 'selection' | 'project';
    showPlanBeforeApply: true;    // locked on (SI:801)
  };
  storage: {
    projectsFolder: string;       // absolute path; chosen at first run (UF-14, C-12)
    exportsFolder: string;
    cacheFolder?: string;         // default: inside app data
    modelsFolder?: string;        // Should
    cacheMaxAgeDays: number;
  };
  shortcuts: Record<string, string[]>;   // overrides only: action ID → key chords (SYS-03); defaults live in the registry (ARC-26)
}
```

```json
{
  "format": "motionstudio.settings", "schemaVersion": 1, "savedBy": "0.1.0",
  "general": { "accent": "teal", "density": "comfortable", "textSizePx": 13, "reduceMotion": false,
               "higherContrast": false, "onLaunch": "home", "defaultWorkspace": "animate" },
  "editor": { "defaultWidth": 1920, "defaultHeight": 1080, "defaultFps": 30, "autosaveSeconds": 120,
              "undoDepth": 100, "snapping": true, "showWaveforms": true, "showThumbnails": true,
              "defaultEase": "inOut", "transitionMs": 500 },
  "performance": { "previewQuality": "auto", "hardwareAcceleration": true, "cpuLimitPercent": 100, "renderCacheLimitMb": 2048 },
  "storage": { "projectsFolder": "<chosen at first run>", "exportsFolder": "<chosen at first run>", "cacheMaxAgeDays": 30 },
  "shortcuts": { "playback.loop": ["L"] }
}
```

The accent name, workspace ID and the 120 s autosave are illustrative. **The option lists** (density, preview quality, default ease) **and the defaults are placeholders:** they must be copied from the prototype's constants (`DENS`, `D` and the Settings rows; `SI:798-815`) before the schema is implemented. That check was not done in Stage E.

**Changes from the prototype.**
- The prototype keeps settings in local storage under `motionstudio.settings.v1` (`SI:815`). RQ:239 moves preferences to the app data folder, so this file replaces that key. Per-screen view preferences may stay in local storage (RQ:239).
- Paths are no longer fixed defaults on a D: drive; they are chosen at first run (C-12).
- **Shortcuts store overrides only,** so a changed default reaches users who never rebound that key. The design lists 43 actions in Settings and binds more in the editor (H02); the registry reconciles them (ARC-26).

**M8 as built (2026-12-15, DEV-059).** The file holds only `format`, `schemaVersion` (1), `savedBy` and `shortcuts`, and its schema refuses any other key (`app/src/main/storage/settings.ts`). The other sections come with their Settings sections. The file is read only if it is at most 256 KB (`app/src/shared/schema/settings.ts:9`). Keys are written in a fixed order, and an action back on its defaults is dropped, so the file holds overrides only.

**Schema version 2 as built (2026-12-16, DEV-063).** The file adds `storage`, holding `projectsFolder` and `exportsFolder` only. Each is optional; an unset folder means the dialog starts where the system chooses. A path must be absolute, without NUL and at most 4096 characters **[A]**; anything else counts as damaged (`app/src/main/storage/settings.ts:72`). `cacheFolder`, `modelsFolder` and `cacheMaxAgeDays` are not in the schema. The app cache is the fixed folder `app-cache` in app data. It is not named `cache`, because Chromium keeps a `Cache` folder there and macOS ignores case. The folders are not chosen at first run, since SYS-09 is not built.

**Schema version 3 as built (2026-12-25, DEV-230).** `storage` may also hold `libraryFolder`, the folder where the user's templates are kept (DEC-058). It is optional, under the same path rules and folder check as the other two. App data holds only this path; the templates themselves are never in app data. Changing or clearing it moves and deletes nothing.

### 5.2 Recent projects (`recent.json`)

Owner: the app index (ARC-31).

```ts
interface RecentStore extends StoreEnvelope<'recent'> {
  entries: RecentEntry[];         // newest first; at most 50
}
interface RecentEntry {
  recentId: ID;                   // stable, used by IPC instead of the path
  projectId: ID;                  // from project.json
  path: string;                   // absolute path of the .msproj folder
  name: string;
  openedAt: string;               // ISO 8601
  thumbnail?: string;             // relative to the project's cache/; may be missing
  pinned?: boolean;
}
```

- The list is refreshed when a project is opened, saved, renamed or moved through the app.
- A project that no longer exists stays in the list, marked missing at load, until the user removes it. The app never deletes it on its own.

### 5.3 Export history (`export-history.json`)

Owner: the app index (ARC-31). One entry per finished, failed or cancelled export (EXPORT-04).

```ts
interface ExportHistoryEntry {
  exportId: ID;
  taskId: ID;
  projectId: ID;
  projectName: string;
  presetName: string;
  config: ExportConfiguration;    // PS §7.21, as it was used
  range: { kind: 'project' | 'scene' | 'custom'; startTick: number; endTick: number };
  status: 'done' | 'failed' | 'cancelled';
  outputPath?: string;            // absolute; only for 'done'
  bytes?: number;
  durationMs: number;
  finishedAt: string;
  logRef?: string;                // the job's log in logs/
}
```

At most 500 entries; the oldest are dropped first. Clearing the history (SCR-11) removes entries, never the exported files.

### 5.4 Export presets (`export-presets.json`)

Owner: the export pipeline (ARC-17). The built-in presets ship with the app and are not stored; this file holds the user's own presets and edits.

```ts
interface ExportPresetStore extends StoreEnvelope<'exportPresets'> {
  presets: ExportConfiguration[];   // PS §7.21
  defaultPresetId: ID;
}
```

### 5.5 Task history (`tasks-history.json`)

Owner: the task service (ARC-16). Active tasks live in memory; a task is written here when it reaches `done`, `failed` or `cancelled` (DD-04).

```ts
interface TaskHistoryStore extends StoreEnvelope<'tasksHistory'> {
  tasks: BackgroundTask[];        // PS §7.22; newest first; at most 200
}
```

- **At startup**, tasks that were `queued`, `running` or `paused` when the app stopped are not resumed. They are recorded as `failed` with the code `E_INTERRUPTED` and are retryable, so the user sees what did not finish.
- An export that was running leaves a partial file. It is deleted at the next start, as after a failed export (ARCHITECTURE §9).

**As built (2026-12-18, DEV-111; PROPOSED, for the G2 security review).** `export-history.json` and `tasks-history.json` use one store, `main/storage/history.ts` (`JsonListStore`, atomic writes, strict schema, newest first).
- Both files are set aside whole when any entry is invalid, or when the file is over 8 MB (it is not read), as `recent.json` is; a stricter parser later could therefore drop a history once.
- **Tasks:** written on every status change, not on progress, so `E_INTERRUPTED` works (§5.5 says only finished tasks are written). 200 finished tasks are kept; the file holds at most 300 entries, which includes tasks still active. A task still queued, running or paused at startup is recorded as `failed`, `E_INTERRUPTED`, `retryable: false` (the job is gone; §5.5 says retryable), marked `restored`, with a Fix link to Export. The partial file's path is stored in main (`partialPath`) and deleted at startup only when its name is `.<name>.<22 characters>.partial`.
- **Exports:** written when the task ends, so a queued then cancelled export is recorded. `inout` is stored as `custom`. There is no `logRef` (no per-job log file exists). `outputPath` must be an absolute local `.mp4` path and stays in main; IPC-42 sends `fileName` only. An export interrupted by a restart gets no entry here (§5.3 says one per failed export); it shows in the Manager while its task is in the 200.
- IPC-35 clears both histories.

### 5.6 Recovery snapshots (`recovery/<projectId>/`)

Owner: persistence (ARC-07). Written on the autosave interval when the document's revision changed since the last snapshot or save (ARCHITECTURE §9).

```ts
// snapshot.json: a ProjectDocument (PS §7.1), the same format as project.json
interface RecoveryMeta extends StoreEnvelope<'recoveryMeta'> {
  projectId: ID;
  projectPath: string;            // absolute path of the .msproj folder
  revision: number;
  savedRevision: number;          // the revision of the last real save
  snapshotAt: string;
}
```

- **On open:** a snapshot whose `snapshotAt` is newer than `project.json` is offered to restore or discard. A restored document opens unsaved.
- **Deleted** after a successful save, after a discard, and after 30 days without the project being opened **[A]**.
- **Validated** like a project. A snapshot that fails validation is set aside (§6), not offered.
- Keeping snapshots in app data, not in the project, is proposed so that recovery works when the project's disk is full or read-only (PS §14 asks the owner).

### 5.7 Hardware profile (`hardware.json`)

Owner: hardware detection (ARC-21). A cache, rebuilt at startup in the background and on request (MODEL-01). Scheduling reads it for job limits (DD-05).

```ts
interface HardwareProfile extends StoreEnvelope<'hardware'> {
  detectedAt: string;
  os: { name: string; version: string; arch: 'x64' | 'arm64' };
  cpu: { model: string; cores: number; threads: number };
  ramMb: number;
  gpus: { name: string; vendor: string; vramMb?: number; driver?: string; integrated: boolean }[];
  encoders: { name: string; kind: 'hardware' | 'software'; codec: 'h264' }[];   // what FFmpeg reports (TE-07)
  disk: { projectsFreeMb?: number; appDataFreeMb: number };
  tier: 'minimum' | 'recommended';                 // owner decision 2; thresholds in PERFORMANCE
  limits: { gpu: number; cpuHeavy: number; light: number };   // DD-05, before user overrides
  notes: string[];                                 // what could not be detected, in plain words
}
```

- No serial numbers, MAC addresses, user names or host names are stored.
- Whether GPU, VRAM and encoder detection is reliable on Windows is AA-12 (TE-04, TE-12). Values that could not be read are left out and explained in `notes`, never guessed.

### 5.8 Model registry (`models/registry.json`, Should)

Owner: the model manager (ARC-18). Lists what is installed; the catalogue of what can be installed comes from the signed catalogue (MODEL-02) and is not stored here.

```ts
interface ModelRegistry extends StoreEnvelope<'modelRegistry'> {
  models: {
    modelId: string;              // the catalogue ID
    version: string;
    family: 'llm' | 'voice' | 'cutout' | 'lipsync';
    runtime: 'ollama' | 'sidecar' | 'cli';
    licence: string;              // SPDX ID or the catalogue's licence name
    installedAt: string;
    bytes: number;
    sha256: string;               // verified at install
    status: 'installed' | 'broken';
    lastTestAt?: string;          // MODEL-03 "test"
  }[];
}
```

- A model whose files are missing or whose hash no longer matches is marked `broken`, with a link to reinstall. It is never used.
- Model files are written to `models/<modelId>/` through `staging/` and verified before they are registered (the same rule as sidecar output).

## 6. Loading, corruption and defaults

| Situation | What happens |
|---|---|
| The file does not exist | Defaults (settings) or an empty store |
| It fails to parse or validate | It is renamed `<name>.corrupt-<time>.json`, a warning is logged, and the store starts from `<name>.bak` if that loads, otherwise from defaults. For settings the user sees a banner ("Settings were reset because the file was damaged"; SCR-13 "states to add") |
| `schemaVersion` is older | Migrated forward in memory (§7) and written back at the next change |
| `schemaVersion` is newer | The store is opened **read-only** with what this version understands, and is not written, so a newer app's data survives a downgrade. Settings fall back to defaults for the session, with a banner |
| A recent project, export or model points to a missing path | Shown as missing; never deleted automatically |

Set-aside files are kept for 7 days and then deleted **[A]**.

**Settings as built (2026-12-15, M8, DEV-059; `app/src/main/storage/settings.ts`).** The table above holds, with these additions:
- **The version is read first.** A file whose `format` matches and whose `schemaVersion` is newer counts as newer before any other check. It is never judged damaged for a key or field this version does not know.
- **A link or a folder** in place of `settings.json` is not read. Settings stay read-only for the session, with a banner. The opened file must be the one checked (same device and file ID), and links are not followed where the platform allows (macOS).
- **A damaged file that cannot be set aside** leaves the session read-only, so nothing replaces it.
- **A backup from a newer version.** When the file is damaged and its `.bak` is newer, nothing is set aside or written.
- **A restored backup** is written back to `settings.json`.
- **A file over 256 KB counts as damaged and is set aside** without being read. A newer version's file that large would also be set aside. This is a known limit.
- **Set-aside settings files** (`settings.corrupt-<time>.json`) are deleted at the next start once they are 7 days old.

## 7. Versioning and migration

- Each store has its own integer `schemaVersion`, separate from the project's and from the IPC contract.
- **The first migration (2026-12-16, DEV-063):** settings 1 → 2, `migrateSettingsV1toV2` (`app/src/shared/schema/settings.ts:54`). It adds an empty `storage` and runs before validation, for `settings.json` and for its `.bak` (`app/src/main/storage/settings.ts:382`). A migrated file was written as version 2 only at the next change, and version 3 or later counted as newer, until the second migration. Fixture tests: `app/test/unit/settingsFolders.test.ts`.
- **The second migration (2026-12-25, DEV-230):** settings 2 → 3, `migrateSettingsV2toV3`. Only the number changes, so the folders and shortcuts are kept and no library folder is set. `migrateSettings` runs both steps in order, so a version 1 file still loads. The file is written as version 3 only at the next change, and the version 2 file is then the `.bak`. An older app that finds a version 3 file treats it as newer (§6): it uses defaults for the session and does not write the file. Fixture tests: the same file.
- Migrations are pure functions N → N+1 in `src/shared`, run before validation, as for projects (PS §11). Each has a fixture test.
- App data is never downgraded. A downgraded app treats newer files as in §6.

## 8. Why there is no database, and when there would be one

| Need | MVP answer | When to reconsider |
|---|---|---|
| Recent projects, export history, presets, task history | Small JSON files: hundreds of entries at most, read whole at startup | If a store grows past what loads quickly at startup (TE-10 measures) |
| Search across projects, an asset library shared between projects | Not in the MVP | When a cross-project library is planned |
| Concurrent writers | One process writes (§4.3) | If a second process must write app data |

The candidate for that later index is SQLite. `better-sqlite3` and Node's built-in `node:sqlite` are compared in [TECH_STACK.md](TECH_STACK.md) §5; `node:sqlite` was a release candidate on 2026-12-11. Nothing in the MVP depends on either.

## 9. Privacy

- **Personal data in app data:** absolute paths (which can contain the Windows user name) in `settings.json`, `recent.json`, `export-history.json` and `recovery/*/meta.json`, and project content in recovery snapshots. App data stays on the machine; nothing is uploaded (MODEL-04, NFR-07).
- **The diagnostics bundle** ([ARCHITECTURE.md](ARCHITECTURE.md) §10) includes `settings.json` with paths removed and `hardware.json`. It never includes recent projects, export history, recovery snapshots or the model registry's paths.
- **"Delete all local AI data"** (SI:803; IPC-76) removes `models/` and the registry, and the AI generation records' cached files if any. It does not touch projects.

## 10. Open questions

| ID | Question | Options | Decided by |
|---|---|---|---|
| Q-01 | Maximum interface text size after DD-07 removes the 15 px ceiling | 18, 20 or 24 px | Design decision (`design/docs/`) |
| Q-02 | Autosave interval: default and range | 120 s default, 30–600 s (proposed); the prototype's default | Owner, with PROJ-04's "at most one interval" criterion |
| Q-03 | Retention limits (50 recent, 500 exports, 200 tasks, 30-day snapshots, 7-day set-aside files) | Accept or change | Owner |
| Q-04 | Where export presets live | Settled in Stage F: user presets here (§5.4), copies in the project ([EXPORT_ENGINE.md](../04-engines/EXPORT_ENGINE.md) §1) | Owner approval of the engine documents |

---

## Change history

| Date | Change |
|---|---|
| 2026-12-11 | Created in Phase 5, Stage E: app data layout, the atomic-write protocol and save order (§4), eight stores, corruption handling, migration, the case against a database in the MVP, privacy |
| 2026-12-11 | Stage F: export-preset storage settled (Q-04) |
| 2026-12-12 | M1 note on §4.1 step 4 as built (copy, flush, rename to `.bak`) |
| 2026-12-15 | M8, DEV-059: §5.1 and §6 notes on the settings file as built |
| 2026-12-16 | MG-1, DEV-063: §5.1 note on schema version 2 (the folders, the app cache folder); §7 note on the first migration |
| 2026-12-18 | MG-2, DEV-111: §5.3 and §5.5 as-built note (one list store, write rules, interrupted tasks, set-aside rules) |
| 2026-12-25 | DEV-230: §5.1 note on schema version 3 (the library folder); §7 note on the second migration |
