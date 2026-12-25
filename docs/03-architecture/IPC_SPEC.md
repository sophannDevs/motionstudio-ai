# IPC specification (proposed)

The proposed contract between the sandboxed renderers and the main process. It defines:
- how a preload function maps to a channel, and the one pipeline every call goes through;
- the danger levels and the policy for each;
- file grants, which replace raw paths;
- every channel and event of the MVP, with its payload, danger level and tier;
- the media scheme and the export window's frame port;
- errors, limits, versioning and the tests that prove the rules.

Everything here is **PROPOSED** (DEC-019). It becomes final after TE-08 and the owner's approval.

- **Status:** PROPOSED · **Responsible role:** System Architect · **Approver:** project owner · **Date:** 2026-12-11
- **Related:** [ARCHITECTURE.md](ARCHITECTURE.md) §7 · [API_SPEC.md](API_SPEC.md) · [PROJECT_SCHEMA.md](PROJECT_SCHEMA.md) · [DATABASE_SCHEMA.md](DATABASE_SCHEMA.md) · [CODING_STANDARDS.md](../05-development/CODING_STANDARDS.md) · [SECURITY.md](../06-quality/SECURITY.md)
- **Evidence:** the Electron 45.7 documentation and the JSON-RPC 2.0 specification, read on 2026-12-11 (§12). Claims marked **[A]** are assumptions; NV means not verified. Nothing here has been implemented or tested.

## 1. Scope and readers

For the developers who write the preload, the main-process handlers and the renderer's service layer, and for the security reviewer.

- **In scope:** editor renderer ↔ main, export renderer ↔ main, the custom media scheme.
- **Out of scope:** main ↔ sidecars, CLI tools and Ollama ([API_SPEC.md](API_SPEC.md)); the project file format ([PROJECT_SCHEMA.md](PROJECT_SCHEMA.md)).

## 2. Principles

1. **No generic channel.** The preload exposes one frozen object, `msApi`, with one named function per channel. It never exposes `ipcRenderer`, `send` or `invoke` themselves. The Electron IPC tutorial gives the same advice: "We don't directly expose the whole `ipcRenderer.invoke` API for security reasons" (E-01).
2. **Request and response use `invoke` and `handle`.** Electron recommends `ipcRenderer.invoke` with `ipcMain.handle` for two-way calls (E-01). `send` is used only for the renderer's log sink (IPC-60).
3. **Every call passes one pipeline** (§4): sender check, then schema, then policy, then the handler.
4. **No raw paths cross the boundary.** The renderer holds grant tokens, project-relative paths or IDs (§6).
5. **Long work returns a task ID.** No call blocks for longer than a moment (ARCHITECTURE §2, principle 4).
6. **Errors are values.** contextBridge drops custom properties on `Error` objects (E-03), so handlers return a result envelope (§9) instead of throwing.
7. **Each window gets only its channels.** The export window cannot call editor channels, and the reverse (§4, step 1).

## 3. Naming

- **Mapping rule:** `msApi.<namespace>.<function>(…)` calls the channel `"<namespace>:<function>"`. A nested namespace keeps its dots: `msApi.project.recovery.restore()` calls `"project.recovery:restore"`.
- **Events** from main use the same form, `"<namespace>:<event>"`, and are received through `msApi.<namespace>.on<Event>(handler)`, which returns an unsubscribe function.
- The diagrams in [ARCHITECTURE.md](ARCHITECTURE.md) §7–§9 mix `project.open` and `project:save`; both name the same thing under this rule (`msApi.project.open` → `"project:open"`).
- **IDs:** `IPC-nn` for channels and events (new prefix, INDEX §3).

## 4. The call pipeline

```mermaid
sequenceDiagram
  participant R as Renderer
  participant P as Preload (msApi)
  participant M as Main: ipc router
  participant H as Handler
  R->>P: msApi.project.save(doc, revision)
  P->>M: invoke "project:save", payload
  M->>M: 1. sender check (frame origin, window role)
  M->>M: 2. zod parse (strict), size cap
  M->>M: 3. danger policy (grant, confirmation, rate)
  M->>H: typed, validated input
  H-->>M: value or AppError
  M->>M: 4. parse the response with its schema
  M-->>R: { ok: true, value } or { ok: false, error }
```

| Step | Rule | Failure result |
|---|---|---|
| 1. Sender | `event.senderFrame` must be the main frame of a window the app created, and its **origin** must equal the app's own origin. The Electron security checklist (item 17) validates `senderFrame` and says to "use the origin, not the URL" (E-02). The window's role (editor or export) must be allowed for the channel (§7) | `E_SENDER`; the call is logged and dropped |
| 2. Schema | The payload is parsed with the channel's zod schema in strict mode: unknown fields are rejected, and `__proto__`, `constructor` and `prototype` keys are refused (as in [PROJECT_SCHEMA.md](PROJECT_SCHEMA.md) §9). The serialized payload is under the channel's size cap (§10) | `E_INVALID` with the first problems |
| 3. Policy | The danger level's rules (§5): a valid grant, a main-process confirmation, a rate limit | `E_DENIED`, `E_GRANT` or `E_RATE` |
| 4. Handler | Runs with typed input. Domain failures return an `AppError`; unexpected exceptions are caught by the router | The handler's error, or `E_INTERNAL` |
| 5. Response | Development builds also parse every response with its schema **[A]**, to catch drift between main and renderer | `E_INTERNAL` in development |

- One router registers every channel from a single table in `src/shared` (ARC-03). A channel without a schema and a danger level does not compile (CODING_STANDARDS: "no new IPC channel without an IPC_SPEC entry and a schema").
- `msApi` is created with `contextBridge.exposeInMainWorld`. Values crossing it are copied and frozen, functions are proxied, and custom classes lose their prototype (E-03). Payloads are therefore plain data: no classes, no `Map`, no `Symbol`.

## 5. Danger levels

| Level | Meaning | Policy | Examples |
|---|---|---|---|
| **D0 Read** | Reads app or project state; no side effects | Sender and schema only | `app:info`, `settings:get`, `hardware:profile` |
| **D1 App state** | Changes app data that the user can redo or reset | D0, plus a rate limit per channel | `settings:set`, `recent:remove` |
| **D2 User files and work** | Writes inside a granted location, or starts a task that uses CPU, GPU or disk | D1, plus a valid grant for every file or folder involved (§6). Tasks pass the scheduler's admission (TASK-02) | `project:save`, `assets:import`, `export:start`, `voice:generate` |
| **D3 Outside the app** | Network access, installing or removing runtimes and models, deleting user data, opening something outside the app | D2, plus a **confirmation shown by main** in a native dialog, or a target from a fixed allowlist. A renderer cannot confirm on the user's behalf | `models:download`, `models:remove`, `shell:openExternal`, `data:deleteAiData` |

- **Why main confirms D3 calls:** a compromised renderer can call any `msApi` function, so a confirmation drawn by the renderer proves nothing. The renderer's own inline confirmations (for example "Clear cache?", SCR-13) stay as the first step; main's dialog is the second. Which D3 calls need the extra dialog, and which can rely on an allowlist, is open question Q-01.
- **Paid cloud calls** (MODEL-05) are Deferred. When they arrive they are D3 and need the paid-call gate (ARC-30).

## 6. File grants

The renderer never sends an absolute path, and main never returns one, with the exceptions in the last bullet.

```ts
interface Grant {
  token: string;                  // random, 128 bits, base64url
  kind: 'openFile' | 'saveFile' | 'folder';
  displayName: string;            // the file or folder name only, for the interface
  purpose: 'project' | 'import' | 'importCopy' | 'relink' | 'exportOutput' | 'shortcutsImport' | 'shortcutsExport' | 'settingsFolder' | 'diagnostics' | 'characterExport' | 'characterImport';
}
```

- **How a grant is made:** only by main, after the user picks a file or folder in a native dialog (`dialogs:*`, IPC-50 to IPC-54), or for a path main already trusts (a recent project, the default export folder from settings). Since DEV-240 there are two more cases, both from the user's own choice: one grant for each picture and sound directly inside a folder chosen with IPC-54, and one new grant for each file that IPC-20 skipped as a copy (`importCopy`, §7.11).
- **Scope:** a grant is bound to the window that asked for it and to its purpose. An `import` grant cannot be used to save a project. Main keeps the real path in a table; the token is the only key.
- **Lifetime:** `openFile` and `saveFile` grants are single-use. `folder` grants last until the project closes or the window goes, except the `characterExport` and `characterImport` purposes, which are single-use (DEV-213). Unused `import` and `importCopy` grants are dropped when a project closes (DEV-240). All grants die with the window.
- **Project-relative paths:** once a project is open, its files are named by asset ID or by a path relative to the project folder. Main resolves them inside the folder and refuses anything that escapes it (`..`, absolute paths, drive letters, alternate data streams such as `name:stream`). Whether junctions and symbolic links inside the folder can point outside it, and how to refuse them, is NV and part of TE-08.
- **What the renderer may see:** file and folder names (for display), and the path of a linked asset, which is shown in the Assets inspector so the user can relink it ([PROJECT_SCHEMA.md](PROJECT_SCHEMA.md) §12). Linked paths are read-only data; the renderer cannot open them.

## 7. Channels

Tier is the MVP tier from [FEATURES.md](../01-product/FEATURES.md). Window: **E** editor, **X** export. Payload shapes refer to [PROJECT_SCHEMA.md](PROJECT_SCHEMA.md) (PS) and [DATABASE_SCHEMA.md](DATABASE_SCHEMA.md) (DB); `ProjectDocument` is the whole content of `project.json`: PS §7.1 and every entity it contains (the type name is new here).

### 7.1 App, window and shell

| ID | Channel | Request | Response | Level | Window | Tier | Module, feature |
|---|---|---|---|---|---|---|---|
| IPC-01 | `app:info` | — | `{ appVersion, contractVersion, platform, electron, chrome, node }` | D0 | E, X | Must | ARC-01 |
| IPC-02 | `app:quit` | `{ force?: false }` | `{ blocked?: 'unsaved' \| 'tasks' }` | D1 | E | Must | ARC-01 |
| IPC-03 | `window:setTitle` | `{ title: string ≤ 200 }` | — | D1 | E | Must | ARC-01 |
| IPC-04 | `shell:openExternal` | `{ linkId: string }` | — | D3 | E | Must | ARC-01; Electron checklist item 15 (E-02) |
| IPC-05 | `shell:showInFolder` | `{ target: { assetId } \| { exportId } \| { log: 'app' \| taskId } }` | — | D2 | E | Must | ARC-01, EXPORT-04 |

- `shell:openExternal` takes a **link ID** from a fixed table of `https` URLs (documentation, licences, the issue tracker), never a URL from the renderer. A URL from AI output or a project file can never be opened.

### 7.2 Project

| ID | Channel | Request | Response | Level | Window | Tier | Feature |
|---|---|---|---|---|---|---|---|
| IPC-10 | `project:create` | `{ folder: Grant, name, settings: ProjectSettings, templateId? }` | `OpenedProject` | D2 | E | Must | PROJ-01, PROJ-06 (Should) |
| IPC-11 | `project:open` | `{ source: Grant \| { recentId } }` | `OpenedProject` | D2 | E | Must | PROJ-02, UF-11 |
| IPC-12 | `project:save` | `{ document: ProjectDocument, revision: number }` | `{ savedRevision, savedAt }` | D2 | E | Must | PROJ-03 |
| IPC-13 | `project:saveAs` | `{ folder: Grant, name, document, revision }` | `OpenedProject` | D2 | E | Must | PROJ-03 |
| IPC-14 | `project:close` | `{ projectId }` | — | D1 | E | Must | PROJ-02 |
| IPC-15 | `project.recovery:snapshot` | `{ projectId, document, revision }` | `{ snapshotAt }` | D1 | E | Must | PROJ-04 |
| IPC-16 | `project.recovery:restore` | `{ projectId }` | `{ document, revision, snapshotAt }` | D1 | E | Must | PROJ-04 |
| IPC-17 | `project.recovery:discard` | `{ projectId }` | — | D1 | E | Must | PROJ-04 |
| IPC-18 | `project:rename` / `project:duplicate` / `project:delete` | `{ recentId, … }` | `RecentEntry` or — | D2 (delete: D3) | E | Must | PROJ-02 |

```ts
interface OpenedProject {
  projectId: ID;
  displayName: string;
  document: ProjectDocument;      // migrated and validated by main
  migratedFrom?: number;          // schemaVersion before migration; the document opens unsaved
  availability: Record<ID, 'ok' | 'missing' | 'changed'>;   // per asset, PS §12
  recovery?: { snapshotAt: string };                        // a newer snapshot exists, ARCHITECTURE §9
  lock?: { heldBy: 'otherWindow' | 'otherProcess' | 'stale' };
}
```

- **Save size:** the whole document is sent on every save and snapshot. With keyed maps this is simple and testable; whether it stays fast at 10× the demo project is AA-02 (TE-02). A patch-based save is the fallback, not the plan.
- **Revision:** `revision` is the store's counter (ARC-04). Main records the last saved revision and reports it in `project:saveState` (IPC-80), which drives the save indicator ("Unsaved changes → Saving… → Saved → Save failed", `design/docs/PRODUCTION_HANDOFF_REQUIREMENTS.md:238`).
- **Deleting a project** sends the folder to the Recycle Bin rather than erasing it **[A]**, after a main-process confirmation (D3).

### 7.3 Assets and relinking

| ID | Channel | Request | Response | Level | Window | Tier | Feature |
|---|---|---|---|---|---|---|---|
| IPC-20 | `assets:import` | `{ projectId, files: Grant[], mode: 'copy' \| 'link' }` | `{ taskId }` | D2 | E | Must | ASSET-01, ASSET-02; DD-06 |
| IPC-21 | `assets:relink` | `{ projectId, assetId, file: Grant }` | `{ match: 'same' \| 'sizeDiffers' \| 'hashDiffers', alsoFound: ID[] }` (as built, DEV-066: `{ asset, match, alsoFound: { assetId, name }[], offerId }`) | D2 | E | Must | PROJ-05 |
| IPC-21 | `assets:relinkFound` | `{ projectId, offerId, assetIds: ID[] }` | `{ assets, skipped: ID[] }` (DEV-066, the second half of IPC-21: the user confirms the offer; main re-checks and grants each file) | D2 | E | Must | PROJ-05 |
| IPC-22 | `assets:replace` | `{ projectId, assetId, file: Grant }` | `{ taskId }` | D2 | E | Must | ASSET-03 |
| IPC-23 | `assets:peaks` | `{ projectId, assetId, resolution }` | `{ peaks: number[] }` (cached in `cache/`) | D0 | E | Must | ASSET-02 |
| IPC-24 | `assets:purgeUnused` | `{ projectId, assetIds: ID[] }` | `{ removed: ID[] }` | D2 | E | Should | ASSET-03 |
| IPC-25 | `assets:importSample` | `{ projectId }` | `{ assets, failures }` (the shape of IPC-20 as built) | D2 | E | Should (Phase 13) | STORY-05 |
| IPC-26 | `assets:saveImage` | `{ projectId, label, png, madeBy? }` (`png`: base64 text; `madeBy`: §7.11, DEV-242 note) | `{ asset }` | D2 | E | Should (Phase 14) | CHAR-10 |
| IPC-27 | `characters:exportPackage` | `{ projectId, folder: Grant, character, images: Record<ID, sha256>, note? }` | `{ folderName, images }` (a count) | D2 | E | Should (Phase 14) | CHAR-13 |
| IPC-28 | `characters:importPackage` | `{ projectId, folder: Grant }` | `{ character, assets, note? }` | D2 | E | Should (Phase 14) | CHAR-13 |

- IPC-25 (DEV-202, built) copies the app's own sample images (`app/samples/cast/`) into the project. The renderer names only the project, never a path: the file list is fixed in main. It is allowed only for the window that has the project open.
- IPC-26 (DEV-210, built) saves a picture the editor window made, such as a cut-out part. Allowed only for the window that has the project open.
  - The window sends pixels and a label, never a path. Main sets the asset ID, the file, its path and its origin (`generated`, engine `cut-out`), and makes the asset name from the label.
  - Main refuses anything that is not a complete PNG, over 16 MiB, over 2048 px on a side, or that Electron cannot decode **[A: the two limits]**. All checks run before the write, so a refused image leaves no file.
  - The PNG travels as base64 text because messages are measured as JSON (§4); the channel's own size cap is the text of 16 MiB plus 4 KiB. The rate limit (§10) applies. Main also saves one image at a time per project: a second call before the first ends gets `E_RATE`, so the window sends them one after another.
  - The asset joins the project only when the window adds it to the document. Otherwise the file is removed when the project closes.
- IPC-27 and IPC-28 (DEV-213, built) save one character as a package folder and bring one into a project ([CHARACTER_ENGINE.md](../04-engines/CHARACTER_ENGINE.md) §8.1; the checks are in [SECURITY.md](../06-quality/SECURITY.md) §5). Both are allowed only for the window that has the project open, with a folder chosen for that purpose.
  - Export sends the character as the window shows it. Main finds the image files from its own records, and answers `E_CONFLICT` when a checksum in `images` differs from its record (for example after an Undo that has not been saved) or when the folder already exists. It never overwrites.
  - Import checks the whole description and every image before the asset records are returned, and removes what it wrote when any check fails. The window adds the character and its images to the document as one command. A newer package version gets `E_NEWER_VERSION`.
  - The `note` about source and rights travels in the package. The project format has no place for it, so import only returns it for the screen to show.
- Imports are tasks because probing, hashing and copying can take time. The result is the new asset records; the renderer adds them to the document as one command (ARCHITECTURE §6: results are applied as commands).
- Deleting an asset from the project is a document command with undo; its file is removed only when the project is saved without it, through `assets:purgeUnused` **[A]**. Q-02 asks whether files are kept until the user empties them.

### 7.4 Tasks

| ID | Channel | Request | Response | Level | Window | Tier | Feature |
|---|---|---|---|---|---|---|---|
| IPC-30 | `tasks:list` | `{ scope: 'active' \| 'history' }` | `BackgroundTask[]` (PS §7.22) | D0 | E | Must | TASK-01 |
| IPC-31 | `tasks:cancel` | `{ taskId }` | — | D1 | E | Must | TASK-01 |
| IPC-32 | `tasks:pause` / `tasks:resume` | `{ taskId }` | — | D1 | E | Should | EXPORT-04 |
| IPC-33 | `tasks:retry` | `{ taskId }` | `{ taskId }` (a new task) | D2 | E | Must | TASK-01 |
| IPC-34 | `tasks:reorder` | `{ taskIds: ID[] }` | — | D1 | E | Should | EXPORT-04 |
| IPC-35 | `tasks:clearHistory` | — | — | D1 | E | Must | TASK-03 |

The task list reaches the renderer through the `tasks:snapshot` event (IPC-81); `tasks:list` is for the first load and the history view.

### 7.5 Export

| ID | Channel | Request | Response | Level | Window | Tier | Feature |
|---|---|---|---|---|---|---|---|
| IPC-40 | `export:preflight` | `{ projectId, document, revision, config: ExportConfiguration, range }` | `{ problems: PreflightProblem[], estimate?: { bytes, durationMs } }` | D0 | E | Must | EXPORT-05; estimate Should (EXPORT-02) |
| IPC-41 | `export:start` | `{ projectId, document, revision, config, range, output: Grant }` | `{ taskId }` | D2 | E | Must | EXPORT-01, EXPORT-03 |
| IPC-42 | `export:history` | — | `ExportHistoryEntry[]` (DB §5.3) | D0 | E | Must | EXPORT-04 |
| IPC-43 | `export:presets` / `export:savePreset` / `export:deletePreset` | — / `ExportConfiguration` / `{ id }` | `ExportConfiguration[]` / — / — | D0 / D1 / D1 | E | Must | EXPORT-02 |
| IPC-44 | `exportWindow:ready` | `{ jobId }` | `{ document, config, range }` (the frozen snapshot) | D0 | X | Must | ARC-17 |
| IPC-45 | `exportWindow:failed` | `{ jobId, code, message }` | — | D1 | X | Must | ARC-17 |

- `export:start` sends the document as it is at that moment. Main freezes it for the export window, so later edits do not change a running export (C-07).
- The export window has **only** IPC-01, IPC-44, IPC-45 and IPC-60, plus the frame port (§8.2). Every other channel refuses its sender in step 1.
- Export presets: built-in presets ship with the app, the user's own presets are in app data (DB §5.4), and a project keeps copies of the presets it uses ([EXPORT_ENGINE.md](../04-engines/EXPORT_ENGINE.md) §1). The range and output are per export.
- **As built (2026-12-18, DEV-111).** IPC-40 returns `estimate` always: `bytes` is the largest the preset's bitrate allows, `durationMs` uses this machine's rate from its last ten finished exports (a seed before any). A job that needs more memory than is free adds a blocker with code `memory`; `export:start` refuses it too (DEC-051). `revision` is not sent: the request carries the document itself.

### 7.6 Dialogs (grant producers)

| ID | Channel | Request | Response | Level | Window | Tier |
|---|---|---|---|---|---|---|
| IPC-50 | `dialogs:openProject` | — | `Grant \| null` | D0 | E | Must |
| IPC-51 | `dialogs:openFiles` | `{ purpose: 'import' \| 'relink' \| 'shortcutsImport', filters: 'images' \| 'audio' \| 'media' \| 'json' }` | `Grant[]` | D0 | E | Must |
| IPC-52 | `dialogs:chooseFolder` | `{ purpose: 'project' \| 'exportOutput' \| 'settingsFolder' \| 'characterExport' \| 'characterImport' }` | `Grant \| null` | D0 | E | Must |
| IPC-53 | `dialogs:saveFile` | `{ purpose: 'exportOutput' \| 'shortcutsExport' \| 'diagnostics', suggestedName }` | `Grant \| null` | D0 | E | Must |

The dialogs themselves only produce grants; the channel that uses a grant carries the danger level. IPC-54 `dialogs:importFolder` (DEV-240) is in §7.11.

### 7.7 Logging and diagnostics

| ID | Channel | Request | Response | Level | Window | Tier |
|---|---|---|---|---|---|---|
| IPC-60 | `log:write` (`send`, one-way) | `{ level, scope, message ≤ 2 KB }` | — | D1 | E, X | Must |
| IPC-61 | `diagnostics:export` | `{ output: Grant }` | `{ bytes }` | D2 | E | Must |

`log:write` is rate-limited and size-limited (ARCHITECTURE §10) and redacted in main. Renderer messages never contain project text, prompts or dialogue (the same rule as main's logs).

### 7.8 Settings, recent projects and shortcuts

| ID | Channel | Request | Response | Level | Window | Tier | Feature |
|---|---|---|---|---|---|---|---|
| IPC-70 | `settings:get` | — | `AppSettings` (DB §5.1) | D0 | E | Must | SYS-05 |
| IPC-71 | `settings:set` | `{ patch: Partial<AppSettings> }` (folders are set through grants) | `AppSettings` | D1 | E | Must | SYS-05 |
| IPC-72 | `settings:reset` | `{ section }` | `AppSettings` | D1 | E | Must | SYS-05 |
| IPC-73 | `shortcuts:import` / `shortcuts:export` | `{ file: Grant }` | `{ applied, conflicts }` / — | D2 | E | Must | SYS-03 |
| IPC-74 | `recent:list` / `recent:remove` | — / `{ recentId }` | `RecentEntry[]` (DB §5.2) / — | D0 / D1 | E | Must | PROJ-02 |
| IPC-75 | `storage:usage` / `storage:clearCache` | — | `{ cacheBytes, modelsBytes, freeBytes }` / — | D0 / D1 | E | Must | SYS-05 |
| IPC-76 | `data:deleteAiData` | — | `{ removedBytes }` | D3 | E | Should | Settings › Privacy |

**M8 note (2026-12-15, DEV-057 and DEV-059 review; approved by the owner).** M8 builds IPC-70 to IPC-72 and the IPC-82 event; IPC-73 (importing and exporting shortcuts) is out of DEV-057's scope.
- **IPC-71** uses a strict schema: only the sections M8 builds. In `shortcuts`, only action IDs from the registry, at most 2 bindings per action, each at most 32 characters in the binding format of [DEC-047](../08-decisions/DECISION_LOG.md#dec-047--one-shortcut-registry-with-scopes-and-physical-key-bindings), and no reserved binding. The `shortcuts` section is replaced as a whole. The payload limit is about 16 KB, not the 1 MB default (§10).
- Main validates the merged settings before writing, coalesces writes to one every 500 ms (DEC-023) and sends IPC-82 to every editor window.
- Errors name no path.
- **IPC-83** (`menu:command`): if the menu that replaces Electron's default one (DEC-047 item 8) has items, they send registry action IDs through it.

**As built (2026-12-15, DEV-059).** Three points differ from the table above:
- **IPC-70, IPC-71 and IPC-72 return a `SettingsSnapshot`, and IPC-82 carries one.** A snapshot is `{ settings, save, notice, seq }`, not bare `AppSettings` (`app/src/shared/schema/settings.ts:47`). The renderer shows the real save state (saved, saving, failed, read-only) and any file notice from it. It ignores a snapshot older than the one it has.
- **Main checks the registry; the channel schema checks only the shape.** The IPC-71 schema checks the action-ID format, at most 2 bindings of at most 32 characters, and at most 200 actions. Main then checks the action IDs, fixed actions, reserved bindings, repeats and conflicts against the registry (`app/src/main/storage/settings.ts:52-63`). The reason is the import layers: `shared/schema` may not import `shared/shortcuts`. A refusal is `E_INVALID` with problems such as `timeline.split: reserved`, and never echoes a binding.
- **IPC-82 goes to the editor window only** (`app/src/main/index.ts:187`). The app has one editor window, and the export window gets no settings.

The payload limit is `SETTINGS_IPC_MAX_BYTES`, 16 KB (`app/src/shared/schema/settings.ts:11`; `app/src/shared/schema/channels.ts:120-122`).

**As built (2026-12-16, DEV-063; owner's answers Q1 to Q5).** Folder settings and IPC-75:
- **The `settingsFolder` grant purpose** is built (§6). IPC-52 now issues the purpose it is asked for, `project` or `settingsFolder` (`app/src/main/ipc/handlers.ts:104`). DEV-213 adds `characterExport` and `characterImport`, each with its own dialog title.
- **IPC-77 `settings:setFolder`** (new, D2): `{ key: 'projectsFolder' | 'exportsFolder', folder: Grant | null }` → `{ snapshot, saved, check }`. The D2 check accepts only a `folder` grant with purpose `settingsFolder`, issued to this window; `null` clears the folder (`:293`). Main checks the folder and saves it only if it exists, is a folder and is writable; otherwise `saved` is false and the setting is unchanged (`:177`).
- **The renderer never receives a folder path.** In the snapshot, a folder is `{ displayName }` (`app/src/main/storage/settings.ts:224`), and its state comes from IPC-75 and IPC-77.
- **IPC-75 `storage:usage` also returns `folders`**, each folder's check (`state`, `freeBytes`) or null. `cacheBytes` measures the app cache folder `app-cache` in app data; `modelsBytes` is 0, since no models ship; `freeBytes` is for the app data disk, or null if the disk cannot report it (`app/src/shared/schema/settings.ts:121`; `app/src/main/ipc/handlers.ts:187`).
- **`storage:usage` is D1, not D0** (security review F1). Checking a folder creates and removes a probe file, so the call has a side effect and is rate-limited. IPC-75 and the dialogs reuse a folder's check for 5 s **[A]**; IPC-77 always checks afresh.
- **`storage:clearCache` (D1)** removes the contents of `app-cache` only. Links inside it are removed, not followed, and a cache folder that is itself a link is left alone. The folder's identity is checked again before each removal (`app/src/main/storage/folders.ts`, `clearCache`). Junctions are tested only where the tests run; Windows has not run them yet.
- **The New project, Save As and export dialogs** start in the projects or exports folder while that folder passes its check (DEV-063 Q5).
- **The library folder (2026-12-25, DEV-230).** IPC-77 also accepts the key `libraryFolder`, and the snapshot and IPC-75 carry a third folder under the same rules. No dialog starts there. No channel or grant purpose was added, and `IPC_CONTRACT_VERSION` stays 1: main and the window are always built together.

### 7.9 Hardware, models and AI (Should, except hardware)

| ID | Channel | Request | Response | Level | Window | Tier | Feature |
|---|---|---|---|---|---|---|---|
| IPC-90 | `hardware:profile` | `{ refresh?: boolean }` | `HardwareProfile` (DB §5.7) | D0 | E | Must | MODEL-01 |
| IPC-91 | `models:catalogue` | — | `CatalogueEntry[]` | D0 | E | Should | MODEL-02 |
| IPC-92 | `models:download` | `{ modelId }` (from the signed catalogue only) | `{ taskId }` | D3 | E | Should | MODEL-03, UF-12 |
| IPC-93 | `models:remove` | `{ modelId }` | — | D3 | E | Should | MODEL-03 |
| IPC-94 | `models:test` | `{ modelId }` | `{ taskId }` | D2 | E | Should | MODEL-03 |
| IPC-95 | `ai.director:plan` | `{ projectId, prompt ≤ 4,000 chars, scope, context, revision }` | `{ taskId }` | D2 | E | Should | AI-01 |
| IPC-96 | `voice:generate` | `{ projectId, lineIds: ID[], document, revision }` | `{ taskId }` | D2 | E | Should | VOICE-02 |
| IPC-97 | `lipsync:generate` | `{ projectId, takeIds: ID[] }` | `{ taskId }` | D2 | E | Should | LIP-01 |
| IPC-98 | `cutout:removeBackground` | `{ projectId, assetId }` | `{ taskId }` | D2 | E | Should | CHAR-05 |

**DEV-141 note (2026-12-12, DEC-039, PROPOSED).** The deviation build implements IPC-96 as three invoke channels. `voice:status` is D0. `voice:generate` is D2 and takes `{ projectId, lineId, text, params, referenceAssetId? }`; it returns the audio asset when the line is done, and has no task system yet. `voice:cancel` is D1. One event, `voice:progress`, reports `{ lineId, stage, chunk, of }`. The CSP adds `media-src ms-media:`. Source: `app/src/shared/schema/voiceIpc.ts`, `app/src/shared/schema/channels.ts`.

- AI results arrive as a finished task with a `resultRef` (PS §7.22). The renderer fetches and applies them as one command; a plan is applied only after the user reviews it (AI-02), and only if its revision still matches (ARCHITECTURE §8.2).
- `models:download` takes only a catalogue ID. The renderer cannot supply a URL. Downloads go through the model manager, never through Ollama's own pull (C-14, PQ-10).

**M1 note (2026-12-12, DEC-040, PROPOSED).** The project and asset channels are built in `app/src/main/ipc/handlers.ts` with these differences from the tables above:
- IPC-20 `assets:import` and IPC-22 `assets:replace` return their result (`{ assets, failures }` and `{ asset }`) instead of `{ taskId }` until the task service (DEV-048) exists.
- New IPC-19 `project:undoDelete` `{ recentId }` → `null`, D1: `project:delete` (D3) moves the folder to the trash 10 s after the native confirmation, and Undo cancels it in that window.
- IPC-18 `project:open` has no `lock` field; a lock held by a live process returns `E_CONFLICT`.
- IPC-24 is not a channel: unused copied files are removed when the project closes (DEC-041, Q-02 timing).
- IPC-80 and IPC-85 are not sent: the renderer derives the save state, and availability is computed at open and after relink.
- IPC-86 `app:beforeQuit`: main waits for the answer as long as the page responds, and closes without saving only when the page stops answering.

### 7.10 Templates (Phase 16)

Approved with the Phase 16 slice 1 plan on 2026-12-25. IPC-62 to IPC-64 are **built** (DEV-231, note below); IPC-65 and IPC-66 are **not built**. Each task settles its payloads and adds an as-built note.

| ID | Channel | Request | Response | Level | Window | Tier | Feature |
|---|---|---|---|---|---|---|---|
| IPC-62 | `templates:list` | — | Each template's details, or why it cannot be used | D0 | E | Should (Phase 16) | PROJ-08 (DEV-231) |
| IPC-63 | `templates:save` | The open project's ID, the template content and its card picture | The new template's details | D2 | E | Should (Phase 16) | PROJ-07 (DEV-231) |
| IPC-64 | `templates:delete` | Template ID | — | D3 | E | Should (Phase 16) | PROJ-08 (DEV-231) |
| IPC-65 | `templates:export` | Template ID, folder grant | The folder's name | D2 | E | Should (Phase 16) | PROJ-08 (DEV-234) |
| IPC-66 | `templates:import` | Folder grant | The new template's details | D2 | E | Should (Phase 16) | PROJ-08 (DEV-234) |

- IPC-10 `project:create` gains the template's ID, version and filled-in words (DEV-232). This replaces the `templateId?` planned in §7.2.
- IPC-52 gains two single-use folder purposes, for export and import. IPC-77 has the library folder since DEV-230 (§7.8).
- The media scheme (§11) also serves a template's card picture, by template ID and never by path.

**DEV-231 note (2026-12-25), as built:**
- **A template is named by a reference,** `ref`: the name of its folder in the library, which is its ID. A folder with any other name gets a code made from a hash of the name, so the window never sees the name as an address. Main looks the reference up in the library folder at each call and never joins it to a path.
- **`templates:list`** answers `{ folder, items, more }`. `folder` is `ok`, `notSet` or `notFound`. An item is a template's details, or `damaged` or `newer` with a reason. At most 500 are listed, and `more` says that there are others. Every template is checked again at each listing.
- **`templates:save`** takes `{ projectId, draft, thumb? }` and answers `{ ref }`. The draft holds the kind, the name, the texts and the project content; the window makes it. Main takes each file, its checksum and its origin from its own record of the open project, not from the draft; only the name is the one on screen, because a rename reaches main with the next save. It refuses a recording the app generated, a missing file, or a file that changed. Recordings the user imported as voices are left out by the window, which alone knows the tracks. It then checks the finished template as every later use does. One save at a time; `E_RATE` for the next. The payload may be the project size cap (§10), the base64 text of 4 MiB and 64 KiB.
- **`templates:delete`** takes `{ ref }`. The system asks first, with the names read from the disk. The template leaves the list at once and goes to the system Trash after ten seconds, or on quit.
- **`templates:undoDelete`** is one more channel under IPC-64, D1. It takes `{ ref }` and stops a delete that is still waiting.

### 7.11 Bringing in pictures, and the character library (Phase 16A)

Approved with the Phase 16A step 1 plan on 2026-12-25. **Built: IPC-54 and the change to IPC-20** (DEV-240 note below). The rest is planned. Each task settles its channel names and payloads and adds an as-built note.

| ID | Channel | Request | Response | Level | Window | Tier | Feature |
|---|---|---|---|---|---|---|---|
| IPC-29 | Dropped files (name set in DEV-240) | The paths of files the user dropped, from the preload script only | One single-use grant for each file main accepts | Set in DEV-240 | E | Should (Phase 16A) | ASSET-05 (DEV-240) |
| IPC-54 | `dialogs:importFolder` (built) | — | `{ files: Grant[], others, links, folders } \| null` | D0 | E | Should (Phase 16A) | ASSET-05 (DEV-240) |
| IPC-67 | List library characters (name set in DEV-243) | — | Each character's details, or why it cannot be used | D0 | E | Should (Phase 16A) | CHAR-14 (DEV-243) |
| IPC-68 | Save a character to the library (name set in DEV-243) | The open project's ID, the character, its images' checksums and the note | The new library character's details | D2 | E | Should (Phase 16A) | CHAR-14 (DEV-243) |
| IPC-69 | Delete a library character (name set in DEV-243) | Library character ID | — | D3 | E | Should (Phase 16A) | CHAR-14 (DEV-243) |

- **IPC-29 needs the change to SR-16 proposed in DEC-059.** Until DEV-240 builds it and its security review is done, SR-16 and §6 apply as written. The page passes file objects, never text, and never receives a path.
- IPC-26 `assets:saveImage` also says whether an image was cut or cleared (DEV-242).
- IPC-28 `characters:importPackage` also accepts a library character's ID in place of a folder grant (DEV-243).
- The media scheme (§11) also serves a library character's card picture, by ID and never by path (DEV-243).

**DEV-240 note (2026-12-25), as built.** IPC-29 is not built: it waits for a trial in the real app.
- **`dialogs:importFolder`** shows the system's folder dialog and lists what is directly inside. The window gets one single-use `import` grant for each file whose name ends like a supported picture or sound, in name order, and three counts: files of other types, links and folders. Links are not followed and inner folders are not opened. Files the system makes by itself are not counted. The ending only chooses what is offered; the content still decides at import.
- **At most 500 files [A],** here and in IPC-51 `dialogs:openFiles`. Above that the answer is `E_INVALID` with the number, and no grant is made. IPC-51 cut the list at 200 without saying so before.
- **`assets:import`** also takes `skipCopiesOf?`: the SHA-256 checksums of the assets the window shows and can open, at most 10,000. It answers `{ assets, failures, copies }`. A file is a copy when its checksum is in that list and main can read a file with that content for one of the project's own records, or when the same content came earlier in the call. Main reads that file again rather than trust the checksum in the project. Without the list every file is imported.
- **A copy comes back as `{ name, sha256, file }`,** where `file` is a new single-use grant with the purpose `importCopy`. Only IPC-20 takes it, always imports it, and never returns it as a copy again.
- **One import at a time per project.** A second call gets `E_RATE` before its grants are used, so the window can send it again.
- **A closed project gets nothing more:** main answers `E_NOT_FOUND`, removes the file it was writing, and records no link.

**DEV-242 note (2026-12-25), as built.** IPC-26 `assets:saveImage` also takes `madeBy?`: `cutOut` or `clearBackground`. Left out, it means `cutOut`, as before. Main writes the origin from it, `generated` with the engine `cut-out` or `clear-background`; any other value is refused, so the window cannot choose an engine name. The cut-out tool deletes only images with its own engine name. The limits and checks of §7.3 are unchanged.

## 8. Main → renderer

### 8.1 Events

Events are sent with `webContents.send` to the windows that subscribed. The preload's `on…` wrappers forward only the payload, never the Electron event object: passing a callback straight to `ipcRenderer.on` "will leak `ipcRenderer` via `event.sender`" (E-01).

| ID | Event | Payload | Window | Rate | Feature |
|---|---|---|---|---|---|
| IPC-80 | `project:saveState` | `{ projectId, state: 'saved' \| 'saving' \| 'failed', savedRevision?, savedAt?, error? }` | E | On change | PROJ-03 |
| IPC-81 | `tasks:snapshot` | `{ tasks: BackgroundTask[], seq }` | E | Coalesced, at most 4 per second **[A]** | TASK-01 |
| IPC-82 | `settings:changed` | `AppSettings` | E | On change | SYS-05 |
| IPC-83 | `menu:command` | `{ actionId }` (an action from the shortcut registry, ARC-26) | E | On use | SYS-03 |
| IPC-84 | `app:openFile` | `{ source: Grant }` (a project opened from Explorer or the command line) | E | On use | PROJ-02 |
| IPC-85 | `assets:availability` | `{ projectId, changes: Record<ID, 'ok' \| 'missing' \| 'changed'> }` | E | On change | PROJ-05 |
| IPC-86 | `app:beforeQuit` | `{ reason: 'close' \| 'update' \| 'shutdown' }`; the renderer answers through `app:quit` | E | Once | PROJ-03 |

- **Snapshots, not deltas:** `tasks:snapshot` sends the whole active list with a sequence number. A renderer that reloads simply takes the next snapshot (C-13).

### 8.2 The export frame port

The hidden export window sends rendered frames to main over a `MessagePort` (DEC-021, PROPOSED).

1. Main creates a `MessageChannelMain` and sends one port to the export window with `webContents.postMessage('exportWindow:port', null, [port])`. The Electron documentation shows this pattern, and notes that `send` and `invoke` cannot transfer ports (E-04).
2. The export window renders frame *n*, reads the pixels and posts `{ type: 'frame', n, width, height, pixels }`.
3. Main writes the pixels to the encoder's standard input and replies `{ type: 'ack', n }`. The window keeps at most *k* frames in flight (back-pressure; *k* is set by TE-11).
4. On cancel, main posts `{ type: 'stop' }`, closes the port and destroys the window.

- **Whether the pixel buffer can be transferred without a copy** across `MessagePortMain` is NV. It is the main question of TE-11, which also measures WebCodecs as the alternative (ARCHITECTURE §8.3: about 14.9 GB of RGBA moves in a 60 s 1080p export at 30 fps).
- Messages on the port are validated like channels: a schema per message type, and the port is accepted only from the window main created for that job.

## 9. Results and errors

```ts
type Result<T> = { ok: true; value: T } | { ok: false; error: AppError };

interface AppError {
  code: ErrorCode;
  message: string;                // plain words, safe to show; no paths, no project text
  retryable: boolean;
  details?: { field?: string; problems?: string[] };
  fix?: { label: string; route: string };   // the same shape as a task error, PS §7.22
}
```

The preload unwraps nothing: renderer code gets the `Result` and must handle both branches. A thin client in `src/renderer` turns it into exceptions only where a call site prefers that.

| Code | Meaning | Retryable |
|---|---|---|
| `E_SENDER` | The call came from an unknown frame or the wrong window | No (logged as a defect) |
| `E_INVALID` | The payload failed its schema or size cap | No |
| `E_DENIED` | The policy refused the call, or the user declined main's confirmation | No |
| `E_GRANT` | The grant is missing, expired, used up, or for another purpose | No; ask again |
| `E_RATE` | The channel's rate limit was hit | Yes |
| `E_NOT_FOUND` | Project, asset, task or model ID not found | No |
| `E_CONFLICT` | Stale revision, or the project is locked by another process | No; reload or take over |
| `E_IO` | Disk full, read-only, file locked, path too long | Yes |
| `E_NEWER_VERSION` | The project was made by a newer version (PS §11) | No |
| `E_CORRUPT` | The project or app file failed to parse or validate | No; offer the backup |
| `E_UNAVAILABLE` | A runtime, model or encoder is missing; `fix` links to Models | No |
| `E_INTERNAL` | An unexpected failure; the router logged it | Yes |

## 10. Limits

| Limit | Proposed value | Set or confirmed by |
|---|---|---|
| Payload size, ordinary channels | 1 MB serialized | TE-08 |
| Payload size, `project:save`, `project.recovery:snapshot`, `export:start` | The project file size cap | TE-10 ([PROJECT_SCHEMA.md](PROJECT_SCHEMA.md) §9) |
| Payload size, `assets:saveImage` | The base64 text of 16 MiB plus 4 KiB; one save at a time per project | DEV-210 **[A]** (§7.3) |
| Payload size, `templates:save` | The project file size cap, the base64 text of 4 MiB and 64 KiB; one save at a time | DEV-231 **[A]** (§7.10) |
| Payload size, `characters:exportPackage` | 1 MiB plus 64 KiB; one export or import at a time per project | DEV-213 **[A]** (§7.3) |
| `log:write` | 2 KB per message; 50 messages per second per window, then dropped with one summary line | TE-08 |
| D1 rate limit | 20 calls per second per channel | TE-08 |
| Concurrent calls per window | 64 in flight; further calls get `E_RATE` | TE-08 |
| Strings | Each schema sets a maximum; for example 4,000 characters for an AI prompt, 200 for names | Schemas in ARC-03 |

All values are proposals to be tested, not measurements.

## 11. The media scheme (ARC-09)

The renderers load project images and audio through a read-only custom scheme. They never use `file://`: Electron's checklist item 18 says to "serve local pages from a custom protocol instead of the `file://` protocol" (E-02).

- **Registration:** `protocol.registerSchemesAsPrivileged` before the app's `ready` event (it "can only be used before the `ready` event … and can be called only once", E-05). Proposed privileges: `standard`, `secure`, `supportFetchAPI` and `stream`. Electron says protocols that serve streamed media "should set `stream: true`" (E-05). `bypassCSP` is **not** set.
- **Handler:** `protocol.handle('ms-media', …)`, the current API; the older `register*Protocol` functions are deprecated since Electron 25 (E-05).
- **URL form:** `ms-media://<session>/asset/<assetId>` and `ms-media://<session>/cache/<assetId>/<kind>` (thumbnails, peaks). The `session` is a random ID per open project, so a URL stops working when the project closes. **URLs name asset IDs, never paths,** so the handler resolves them through the asset table and cannot be steered outside the project folder; linked assets resolve to their recorded path.
- **Template pictures (DEV-231):** `ms-media://templates/thumb/<ref>` serves the card picture of a template in the library, by reference (§7.10). It works with no project open, because the library is not part of a project.
- **Rules:** GET only; byte-range requests for audio; the content type comes from the probed asset, not the extension; requests from frames other than the app's windows are refused (`request` carries the initiator's origin, E-05).
- **The renderer's CSP** allows `img-src` and `media-src` for `ms-media:` and nothing remote (Electron checklist item 7, E-02). The full proposed CSP is in [SECURITY.md](../06-quality/SECURITY.md) §3.

## 12. Versioning

- `IPC_CONTRACT_VERSION` is an integer in `src/shared`, increased whenever a channel, event or payload changes incompatibly.
- The preload, main and renderer ship in one build, so a mismatch means a broken build or a stale development reload. At startup the renderer compares the version it was built with against `app:info.contractVersion` (IPC-01) and shows a blocking error on mismatch ([RELEASE_PROCESS.md](../07-operations/RELEASE_PROCESS.md) §1).
- Adding an optional response field is compatible. Adding a request field, renaming, or changing a type is not.

## 13. Tests

These tests are the evidence for AA-09 (TE-08). None exists yet.

| Test | What it proves |
|---|---|
| Channel table check | Every channel in the router has a schema, a danger level and an allowed-window list, and every `msApi` function maps to exactly one channel (§3) |
| Schema fuzzing | Each channel rejects unknown fields, wrong types, oversized strings and `__proto__` keys with `E_INVALID` |
| Wrong sender | A call from the export window to an editor channel, and from an unknown frame, gets `E_SENDER` |
| Grant misuse | An expired, reused or wrong-purpose grant gets `E_GRANT`; a project-relative path with `..`, a drive letter or a stream name is refused |
| D3 confirmation | A D3 call without main's confirmation never reaches its handler |
| Media scheme | Unknown sessions, unknown asset IDs and non-GET requests are refused; byte ranges work for audio |
| Event wrappers | The renderer's handlers never receive the Electron event object |
| Contract version | A mismatched version blocks the app with the documented message |

## 14. Open questions

| ID | Question | Options | Decided by |
|---|---|---|---|
| Q-01 | Which D3 calls need main's native confirmation, and which rely on an allowlist alone | Confirm all D3 (proposed); or allowlist `shell:openExternal` and confirm the rest | Owner; [SECURITY.md](../06-quality/SECURITY.md) SR-15 requires main's confirmation for D3, and SR-06 limits `shell.openExternal` to an allow-list |
| Q-02 | When is a removed asset's file deleted | At save (proposed); at an explicit "Remove unused media"; never automatically | Owner |
| Q-03 | Whole-document saves versus patches | Whole document (proposed), patches as a fallback | TE-02 |
| Q-04 | Frame transport for export | `MessagePort` (proposed) or WebCodecs in the export window | TE-11 |
| Q-05 | Where export presets live | Settled in Stage F: app built-ins, user presets in app data, copies in the project ([EXPORT_ENGINE.md](../04-engines/EXPORT_ENGINE.md) §1) | Owner approval of the engine documents |

## 15. Sources

All accessed 2026-12-11. The pages document Electron 45.7.0, the version in [TECH_STACK.md](TECH_STACK.md).

| ID | Source | Used for |
|---|---|---|
| E-01 | https://www.electronjs.org/docs/latest/tutorial/ipc | `invoke` and `handle`; not exposing `ipcRenderer`; the `event.sender` leak |
| E-02 | https://www.electronjs.org/docs/latest/tutorial/security | Checklist items 3, 4, 7, 13, 14, 15, 17 and 18 |
| E-03 | https://www.electronjs.org/docs/latest/api/context-bridge | Values copied and frozen; prototypes and custom `Error` properties lost |
| E-04 | https://www.electronjs.org/docs/latest/tutorial/message-ports | `MessageChannelMain`, `webContents.postMessage` with transferred ports |
| E-05 | https://www.electronjs.org/docs/latest/api/protocol | `protocol.handle`; `registerSchemesAsPrivileged` before `ready`; privileges; deprecations |

---

## Change history

| Date | Change |
|---|---|
| 2026-12-11 | Placeholder created in Phase 5 (owner-approved) |
| 2026-12-11 | Written in Phase 5, Stage E: naming rule, call pipeline, danger levels D0–D3, file grants, 61 channels and 7 events under 60 IDs (IPC-01 to IPC-98; counted from the tables with grep), export frame port, media scheme, errors, limits, tests |
| 2026-12-11 | Stage F: export-preset storage settled (§7.5, Q-05) |
| 2026-12-11 | Stage H: the CSP reference points to SECURITY §3; Q-01 notes SR-06 and SR-15 |
| 2026-12-11 | Stage J: DEC-019 now exists in the decision log |
| 2026-12-12 | M1 note (DEC-040): IPC-18, IPC-19, IPC-20, IPC-22, IPC-24, IPC-80, IPC-85 and IPC-86 as built |
| 2026-12-15 | M8, DEV-057 and DEV-059 review: §7.8 note (IPC-71 limits; IPC-73 not in M8; use of IPC-82 and IPC-83) |
| 2026-12-15 | M8, DEV-059: §7.8 as-built note (snapshot responses, the registry check in main, IPC-82 to the editor window) |
| 2026-12-16 | MG-1, DEV-063: §7.8 as-built note (the `settingsFolder` grant, IPC-77 `settings:setFolder`, IPC-75 as built with folder checks) |
| 2026-12-18 | MG-2, DEV-111: §7.5 as-built note (IPC-40 estimate and the memory blocker; DEC-051) |
| 2026-12-12 | DEV-141 note on IPC-96 (Khmer voiceover deviation, DEC-039) |
| 2026-12-19 | DEV-066: IPC-21 as built (`alsoFound` with names and an `offerId`) and the channel `assets:relinkFound` (KI-32) |
| 2026-12-22 | §7.3: IPC-25 `assets:importSample` added for the sample cast (DEV-202) |
| 2026-12-23 | §7.3 and §10: IPC-26 `assets:saveImage` and its limits added for images the app makes (DEV-210) |
| 2026-12-23 | §6, §7.3 and §10: IPC-27 `characters:exportPackage`, IPC-28 `characters:importPackage`, their two single-use folder purposes and limits (DEV-213) |
| 2026-12-25 | §7.10 added: IPC-62 to IPC-66 for templates, planned and not built (owner approval of the Phase 16 slice 1 plan) |
| 2026-12-25 | §7.8: IPC-75 and IPC-77 carry the library folder (DEV-230) |
| 2026-12-25 | §7.10 and §11: IPC-62 to IPC-64 as built, `templates:undoDelete`, and the address of a template's picture (DEV-231) |
| 2026-12-25 | §7.11 added: IPC-29, IPC-54 and IPC-67 to IPC-69 for bringing in pictures and the character library, planned and not built (owner approval of the Phase 16A step 1 plan) |
| 2026-12-25 | §6, §7.6 and §7.11: IPC-54 `dialogs:importFolder` and the changes to IPC-20 and IPC-51 as built; the purpose `importCopy` (DEV-240) |
| 2026-12-25 | §7.3 and §7.11: IPC-26 takes `madeBy`, as built (DEV-242) |
