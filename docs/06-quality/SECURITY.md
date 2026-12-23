# Security

The security requirements (SR-xx) for the MotionStudio AI application: the Electron baseline, the content security policy, untrusted input, child processes, AI output, network and privacy, and the checks a release must pass. The security of the AI development setup (agents, permissions, credentials) is a separate document, [AI_DEVELOPMENT_SECURITY.md](AI_DEVELOPMENT_SECURITY.md).

- **Status:** PROPOSED (the SRs are PROPOSED decisions). Written in Phase 5, Stage H. Part of the app has since been built (Phase 9); the "Status now" column in §17 was written before that and has not been audited against the code (KI-28, 2026-12-19). Where it says Planned, check the code and the milestone reports before relying on it.
- **Responsible role:** Security Reviewer · **Approver:** project owner · **Date:** 2026-12-11
- **Readers:** developers building the app, reviewers, and whoever runs TE-08 and the release checks.
- **Related:** [ARCHITECTURE.md](../03-architecture/ARCHITECTURE.md) §7.2 (trust boundaries) · [IPC_SPEC.md](../03-architecture/IPC_SPEC.md) · [API_SPEC.md](../03-architecture/API_SPEC.md) §3 · [AI_ENGINE.md](../04-engines/AI_ENGINE.md) §6 · [MODEL_MANAGEMENT.md](../04-engines/MODEL_MANAGEMENT.md) · [CODING_STANDARDS.md](../05-development/CODING_STANDARDS.md) §5, §10 · PRD NFR-07, NFR-10

## 1. Scope and threat model

**What is protected:** the user's projects and media, the machine itself (no code runs that the user did not install), the user's privacy (nothing leaves the machine unless the user starts it), and the integrity of downloaded models and updates.

**Where the threats come from**, following the trust boundaries in [ARCHITECTURE.md](../03-architecture/ARCHITECTURE.md) §7.2:
- **Untrusted files:** project files from someone else, imported media, subtitle files and downloaded models can be malformed or hostile.
- **AI output:** a local model's plan is untrusted text; it can contain wrong IDs, out-of-range values or injected instructions.
- **The renderer:** if a bug or hostile content ever runs script in a renderer, the main process must still refuse anything outside the typed IPC surface.
- **Child processes:** sidecars, FFmpeg, Rhubarb and Ollama can crash, hang, print unexpected output or write unexpected files.
- **The network:** model and update downloads cross the internet; a local runtime listens on a loopback port.

**Out of scope for the MVP:** cloud AI and API keys (Deferred, MODEL-05), multi-user machines with hostile local users, and protecting projects against someone with access to the user's account.

**Requirement IDs:** SR-01 onward. Each requirement names its source and the test or experiment that checks it (§13). "NV" marks a claim not yet verified.

## 2. Electron baseline

These follow the Electron security checklist (20 items, E-02). They apply to every window: the editor and the hidden export window.

| ID | Requirement | Checklist item | Checked by |
|---|---|---|---|
| SR-01 | `contextIsolation: true`, `sandbox: true` and `nodeIntegration: false` in every window. They are Electron's defaults since versions 12, 20 and 5; the app sets them explicitly anyway | 2, 3, 4 | TE-08; a startup assertion |
| SR-02 | `webSecurity` stays on; `allowRunningInsecureContent`, `experimentalFeatures` and `enableBlinkFeatures` are never set | 6, 8, 9, 10 | Code review; TE-08 |
| SR-03 | No `<webview>` tag. If one is ever needed, `will-attach-webview` strips its options | 11, 12 | Code review |
| SR-04 | Navigation is blocked: `will-navigate` is cancelled for any URL that is not the app's own page | 13 | TE-08 |
| SR-05 | New windows are denied: `setWindowOpenHandler` returns `{ action: 'deny' }`. External links go through SR-06 | 14 | TE-08 |
| SR-06 | `shell.openExternal` is called only from main, only for `https:` URLs on an allow-list (help pages, licence pages, model sources), never with text from a project, a model or the renderer | 15 | Unit test of the allow-list |
| SR-07 | A permission request handler on every session denies by default. Electron approves all permission requests by default (E-02 item 5); the app allows only what it uses, if anything (for example audio output device selection, NV, [AUDIO_ENGINE.md](../04-engines/AUDIO_ENGINE.md) §6) | 5 | TE-08 |
| SR-08 | The app's pages load from a custom app protocol, not `file://` (item 18). That allows a CSP header (§3) and lets the `grantFileProtocolExtraPrivileges` fuse be turned off (§14). Project media uses the separate `ms-media:` scheme ([IPC_SPEC.md](../03-architecture/IPC_SPEC.md) §11) | 18 | TE-08 |
| SR-09 | The preload exposes one typed API object and nothing else: no generic `invoke`, no `ipcRenderer`, no `fs`, `child_process` or `shell` ([CODING_STANDARDS.md](../05-development/CODING_STANDARDS.md) §5) | 20 | Code review; IPC_SPEC §13 tests |
| SR-10 | Electron stays on a supported major version. Electron supports the latest three majors on an 8-week cadence ([TECH_STACK.md](../03-architecture/TECH_STACK.md) §3); upgrades go one major at a time | 16 | Release check (§14) |
| SR-11 | Fuses are set as in §14 before signing | 19 | Release check (§14) |

Item 1 (secure content over HTTPS) is covered by SR-33, and item 17 (sender validation) by SR-12.

## 3. Content security policy

| ID | Requirement |
|---|---|
| SR-12 | Every IPC handler validates the sender: the frame's origin must be the app's own (E-02 item 17), and the export window may call only its own channels ([IPC_SPEC.md](../03-architecture/IPC_SPEC.md) §4, §7) |
| SR-13 | Every page is served with a restrictive CSP as an HTTP header from the app protocol. Electron prefers the header and notes it cannot be used for `file://` pages (E-02 item 7) |

**Proposed policy** (to be confirmed in TE-08):

```text
default-src 'none';
script-src 'self';
style-src 'self';
img-src 'self' ms-media: blob:;
media-src ms-media: blob:;
font-src 'self';
connect-src 'self';
worker-src 'self' blob:;
base-uri 'none';
form-action 'none';
frame-ancestors 'none'
```

- **No remote sources** of any kind; fonts are bundled ([TECH_STACK.md](../03-architecture/TECH_STACK.md) §8).
- **`ms-media:`** is allowed only for images and media, as IPC_SPEC §11 requires; `bypassCSP` is not set for it.
- **NV:**
  - whether PixiJS 8 and the WebGL path run without `'unsafe-eval'` (TE-03, TE-08);
  - whether Tailwind's generated styles need `'unsafe-inline'` for styles (TE-08);
  - whether `blob:` is needed for workers and for the export frame path (TE-08, TE-11).

  Any relaxation is recorded here with its reason; `'unsafe-eval'` for scripts is not accepted without the owner's approval.

**M0 implementation note (2026-12-12).** The CSP as built in `app/src/main/protocol.ts`:
- **Production**, sent as a header from `app://bundle`:
  - drops the sources M0 does not use (`ms-media:`, `blob:`, `worker-src`);
  - adds `object-src 'none'`.
  - No `'unsafe-*'` and no remote host; a unit test checks this.
- **Development only** (`pnpm dev`; the page comes from the Vite server on a loopback origin):
  - `script-src` and `style-src` add `'unsafe-inline'` for the React Fast Refresh preamble and injected styles;
  - `connect-src` adds the dev server's `ws:` origin for hot reload.
  - The relaxation is never applied to the `app://` page, and the dev URL is accepted only on loopback http.
- **Not tested:** the development CSP. Only the production CSP is tested (e2e: inline script blocked, remote fetch blocked).

**M1 note (2026-12-12).** The production CSP adds `img-src 'self' ms-media:` for asset thumbnails; `media-src` and `blob:` are still left out. M1 also adds, in `app/src/main/`:
- a request filter on the default session (`network.ts`): every request outside `app:`, `ms-media:`, `data:`, `blob:` and `devtools:` is cancelled and logged by origin only (SR-32, DEV-050); the dev server is allowed only in development;
- the WebRTC IP handling policy `disable_non_proxied_udp` on the editor window, because WebRTC traffic does not pass the request filter. TCP to a peer is still possible; **not verified** by a test;
- containment for project media (SR-41, SR-49): `ms-media:` serves only an asset of an open project, a copied file only by its real path inside the project, and only a file whose header is an image of the recorded type; `assets/` folders that are symbolic links are never written to, served from or purged;
- main accepts in a saved document only the linked paths it chose itself or read from disk.
Evidence: [M1 report](../M1_PROJECTS_ASSETS_REPORT.md).

**M2 note (2026-12-13).** The editor draws with PixiJS 8.23.0 on WebGL. The CSP is unchanged:
- PixiJS is loaded with its `pixi.js/unsafe-eval` module, which replaces the code PixiJS would otherwise build at run time with `new Function`, so the CSP still has no `'unsafe-eval'` (`app/src/renderer/stage/pixiStage.ts:1-4`);
- `ms-media:` now answers CORS requests, because WebGL textures need them. It sends `Access-Control-Allow-Origin` only when the request's origin is the app's own origin (or the development server in development), with `Vary: Origin`; every other origin gets no header. Unit test in `app/test/unit/storage.test.ts`;
- text layers already in a project (M2 cannot create them) are drawn only up to 8192 px a side and 4096 × 4096 px in area; larger text draws as a placeholder that says so;
- PixiJS's accessibility and event extensions are not loaded (`skipExtensionImports`); the editor owns input and focus.
Evidence: [M2 report](../M2_SCENE_EDITOR_REPORT.md).

**M3 note (2026-12-13).** The timeline, keys and playback add no IPC channel, file access, network request or dependency; the CSP is unchanged. A crafted project could make the timeline slow, so:
- the ruler draws at most 2000 labels, however long the project (`app/src/renderer/features/editor/Timeline.tsx`, `MAX_LABELS`);
- clips and keys are grouped once per document change, and playback re-renders only the playhead;
- interpolated values are clamped to each property's limits, so no curve can produce a value outside them (DEC-043).
Evidence: [M3 report](../M3_TIMELINE_ANIMATION_REPORT.md).

**M4 note (2026-12-13).** Audio and MP4 export add child processes, a renderer fetch, a written output file and a second window:
- **CSP:** `connect-src 'self' ms-media:` (`app/src/main/protocol.ts`). It is used by the only renderer `fetch`, which reads audio bytes from `ms-media:` (`app/src/renderer/audio/mediaBytes.ts`); the no-network unit test allows that file and nothing else.
- **Child processes (SR-52):** ffprobe and FFmpeg run only through `app/src/main/supervisor/tools.ts`:
  - `shell: false`, a minimal environment and a time-out, with the process tree killed on cancel, failure or quit;
  - the tool folders are fixed (DEC-044).
- **FFmpeg arguments** (`app/src/main/export/ffmpegArgs.ts`):
  - every path carries a `file:` prefix, and the protocols are limited to `pipe` and `file`;
  - the mix is read with `-f wav` after main checks its RIFF/WAVE header.
- **Output grant:** the MP4 is written only to the path chosen in the save dialog (grant purpose `exportOutput`, consumed once, checked again by the D2 rule). A temp file beside it is renamed only on a clean exit. A name the dialog returned without `.mp4` asks before replacing an existing file.
- **Export window:** hidden, with the editor's secure preferences, CSP header and global navigation, window-open and permission guards. `export.window:ready` and `export.window:failed` are callable only from it, and the job checks the calling window's ID.
- **Frame port:** main checks order, size and count, and refuses more than three unacknowledged frames, so a misbehaving window cannot exhaust memory.
- **Cleanup:**
  - cancel, failure and quit remove the temp file and staging;
  - quit waits up to 10 s for tasks to stop;
  - staging is swept at start.
- **Errors** shown to the renderer have known paths and path-like text redacted. A path containing a space can leak in part (M4 report §9).
Evidence: [M4 report](../M4_AUDIO_EXPORT_REPORT.md).

**M6 note (2026-12-13).** Characters add no IPC channel, file access, network request or dependency; part images come only from Library assets. A crafted `project.json` could crash or freeze the app through a rig, so the open check (`app/src/shared/schema/`):
- refuses IDs that name an `Object.prototype` member such as `toString`, as values and as keys (`isId`), and key paths that name anything but a rig's own parts and swap sets (`Object.hasOwn`);
- refuses rigs over 64 parts or 64 swap sets without running the quadratic per-part checks, and swap sets over 64 images;
- bounds every number to ±1e9, so rig matrices stay finite;
- refuses cycles in the part tree; the evaluator also follows each parent chain at most once.
Evidence: [M6 report](../M6_CHARACTERS_REPORT.md) §5 and §7.

**M8 note (2026-12-15, before implementation).** The settings service (DEV-059) adds a file that main writes and three channels; the shortcut registry (DEV-057) adds rules for bindings. The owner approved the security review's conditions, so DEV-059's security gate requires:
- a size check before `settings.json` is read, and refusal of a file that is a link rather than a regular file;
- a newer file opened read-only and never written, as [DATABASE_SCHEMA.md](../03-architecture/DATABASE_SCHEMA.md) §6 says. The recent-projects store does not follow this yet (`app/src/main/storage/recent.ts:20`, `:57`);
- strict schemas for the channels and for the file, with the limits in [IPC_SPEC.md](../03-architecture/IPC_SPEC.md) §7.8, and SR-14's forbidden-key check applied to the file as well;
- reserved bindings refused by main, not only by the interface ([DEC-047](../08-decisions/DECISION_LOG.md#dec-047--one-shortcut-registry-with-scopes-and-physical-key-bindings) item 6);
- coalesced writes, and no paths or values in errors and logs;
- nothing in settings that holds a path sent by the renderer, something to run, or a secret; bindings never go into `project.json` (REQ-10).

**M8 evidence (2026-12-15, DEV-059).** The security reviewer read the service and its channels after they were built. It found nothing blocking, and found every condition above met in the code; that is its interpretation. Its findings were fixed:
- F1, a change could be lost when a quit was cancelled and then repeated: the flush on quit now runs again for each quit (`app/src/main/index.ts:40`, `:460-474`), and a flush also writes changes that arrive during it (`app/src/main/storage/settings.ts:230`);
- F2, a link swapped in between the check and the read: the opened file must be the checked one (`settings.ts:303`), and links are not followed where the platform allows (`:84`);
- F3, a newer file judged damaged: the version is read first (`:75`), and a damaged file with a newer backup changes nothing;
- F4, a short read: the file is read in a loop;
- F5, an older failed write left the state "saving": only the latest write decides (`:273-276`).

Tests are in `app/test/unit/settingsStore.test.ts` and `app/e2e/settings.e2e.test.ts`. Still open:
- the link case of the unit test did not run on Windows 11, where creating a link fails with EPERM without Developer Mode; only the folder case ran (NOT VERIFIED for links);
- IPC-71's refusal carries no store name, because the error's `details` schema is strict (`app/src/shared/schema/errors.ts:57-61`);
- a newer version's settings file over 256 KB would be set aside (DATABASE_SCHEMA §6 note).

**Found in the review:** the app sets no application menu (`app/src/main/windows.ts:17-38`), so Electron installs its default one, with Reload and Toggle Developer Tools ([Electron menu API](https://github.com/electron/electron/blob/main/docs/api/menu.md), accessed 2026-12-15). This has not yet been seen in the running app. DEV-057 replaces the menu (DEC-047 item 8), and §14 item 7 checks the release build.

**As built (2026-12-15, DEV-057):** the default menu was seen in the running app (Electron 45.7.0, macOS, development run): Reload, Force Reload, Toggle Developer Tools, Actual Size, Zoom In, Zoom Out and Toggle Full Screen. The app now sets its own menu before Electron can install the default one (`app/src/main/menu.ts`, `app/src/main/index.ts`): the app, Edit and Window role menus on macOS, no menu on Windows and Linux, and a Develop menu with Reload and Toggle Developer Tools in a development run only. Windows set `devTools` off when the app is packaged (`app/src/main/windows.ts`). Tests: `app/test/unit/menu.test.ts`, `app/test/unit/windows.test.ts` and `app/e2e/menu.e2e.test.ts` check the menu's structure and the window setting. **NOT VERIFIED:** that real Reload, developer-tools and F12 keystrokes do nothing in a packaged build; copy and paste in text fields on Windows and Linux with no menu; and whether a real Cmd or Ctrl+Z reaches the app's undo. Sources and statuses: DEC-047 note of 2026-12-15. The menu is not a full-screen control: the macOS window's own full-screen button still works. The security review of 2026-12-15 found nothing blocking; its one code finding, that the palette's `run()` skipped the checks a key press passes (an open modal, focus scopes, dialog-only actions), is fixed and tested.

**M0 controls in code (2026-12-12):** SR-01 to SR-09, SR-12 to SR-18, SR-35 and SR-41 for the M0 channels, and SR-52 by the import-rule script. Evidence: [M0_PRODUCTION_FOUNDATION_REPORT.md](../M0_PRODUCTION_FOUNDATION_REPORT.md) §13. Statuses stay PROPOSED with the architecture.

## 4. IPC

The IPC rules are specified in [IPC_SPEC.md](../03-architecture/IPC_SPEC.md); these requirements make them mandatory.

| ID | Requirement | Detail |
|---|---|---|
| SR-14 | Every payload is parsed with its channel's schema in strict mode; unknown fields and the keys `__proto__`, `constructor` and `prototype` are refused | IPC_SPEC §4 |
| SR-15 | Every channel has a danger level; D2 and D3 calls need the policy check, and D3 calls a confirmation shown by main, not the renderer | IPC_SPEC §5 |
| SR-16 | The renderer never sends raw file paths. Files are named by grant tokens from OS dialogs, by asset IDs, or by project-relative paths that main resolves inside the project folder | IPC_SPEC §6 |
| SR-17 | Size and rate limits apply per channel and per window | IPC_SPEC §10 |
| SR-18 | No new channel without an IPC_SPEC entry and a schema ([CODING_STANDARDS.md](../05-development/CODING_STANDARDS.md) §14) | Code review |

## 5. Untrusted input and paths

| ID | Requirement | Detail |
|---|---|---|
| SR-19 | **Project files** are size-checked before parsing, parsed in a worker, and validated against the schema in strict mode. A file from a newer schema version is refused and never saved over | [PROJECT_SCHEMA.md](../03-architecture/PROJECT_SCHEMA.md) §9, §11 |
| SR-20 | **Imported media** is probed by ffprobe in a separate process; its JSON output is validated before use. The content type comes from the probe, not the extension. Size and dimension caps apply. A file that cannot be probed is refused with its name | [API_SPEC.md](../03-architecture/API_SPEC.md) §4; [ASSET_ENGINE.md](../04-engines/ASSET_ENGINE.md) §2, §3 |
| SR-21 | **Paths** come only from OS dialogs (as grants) or from validated project-relative paths, never from renderer strings. Project-relative paths with `..`, a drive letter, an absolute path or an alternate data stream name are refused | IPC_SPEC §6, §13 |
| SR-22 | **Links out of the project folder:** junctions and symbolic links inside a project or granted folder that point outside it are refused. How to detect them reliably on Windows is NV | TE-08 |
| SR-23 | **Stored names:** files written into a project are named by asset ID plus extension, which avoids clashes and Windows reserved names. Export file names replace the characters `\ / : * ? " < > \|` and refuse reserved names | PROJECT_SCHEMA §10; [EXPORT_ENGINE.md](../04-engines/EXPORT_ENGINE.md) §6 |
| SR-24 | **Subtitle files** (Could) are parsed as plain text with size limits, and never rendered as HTML | — |
| SR-25 | **Stores in app data** that fail validation are set aside, not trusted or deleted | [DATABASE_SCHEMA.md](../03-architecture/DATABASE_SCHEMA.md) §6 |

**Images the app makes (IPC-26, DEV-210).** The editor window may send pixels, not only file grants. Main treats them as untrusted, under SR-14 to SR-17 and SR-23: ownership, strict base64, PNG only, size limits, a full decode, a name chosen by main, and no write through a link. Such an image is never added to the generated-voice ledger, so it cannot become a voice reference. **Residual risk:** the full decode (`nativeImage`) runs in the main process on bytes the window sent, so a flaw in the image decoder could be reached from a compromised window. The PNG structure and the size limits are checked first, which narrows this but does not remove it (DEV-210 security review, finding F2).

**Character packages (IPC-27 and IPC-28, DEV-213).** A package is a folder that may come from anyone, so import treats all of it as untrusted:

- **What is read:** `character.json` and the images it lists. A link, any other file or folder (the files Finder and Explorer leave are ignored), an unknown field, a newer version, a path outside `images/`, or a wrong checksum or size refuses the package with a reason.
- **Limits [A]:** 1 MiB for the description; 1,000 images; 256 MiB per image and 512 MiB in all; 1,073,741,824 pixels in all (256 images of 2048 × 2048), counted before each decode, because a small file can hold a huge image.
- **What import writes:** new IDs, names and paths chosen by main, and the origin `import`. A refused import removes what it wrote.
- **Export:** never overwrites, and writes no path from this computer, voice or take into the description.
- **Folder choice:** the two folder purposes are single-use and serve no other channel.

**Residual risks** (DEV-213 security review, 2026-12-23): within the pixel limit a hostile package can still make the app decode a few very large images before it is refused, for example four of 16384 × 16384, and the time this takes was not measured (F1); a WebP image is checked by its header only, so a damaged one can be imported (F5); the other images are decoded in the main process, as for any import, so a flaw in the decoder could be reached from a hostile package (F6). Export copies each image byte for byte, so hidden photo details (such as location) and the image file name travel with the package; the Export dialog says so (F3).

## 6. Child processes

| ID | Requirement | Detail |
|---|---|---|
| SR-26 | Only the process supervisor spawns processes, and only bundled or catalogue-installed executables at known paths, with arguments as arrays and no shell. Executables ship outside the ASAR archive | [API_SPEC.md](../03-architecture/API_SPEC.md) §2 |
| SR-27 | Sidecars write only to a staging folder. Results are verified (schema, checksum, type, no extra files, no path escape) before they are moved into the project | API_SPEC §3 |
| SR-28 | A crashed, hung or cancelled process is ended with its whole process tree; no orphans remain. How to do this on Windows is NV | TE-06 |
| SR-29 | Protocol output is read only from the sidecar's protocol channel; anything else is treated as log text, rate-limited and redacted | API_SPEC §3 |

## 7. AI output

| ID | Requirement | Detail |
|---|---|---|
| SR-30 | A plan from the AI Director is data, never code. It is validated against the command schema and the current project revision, and applied only as ordinary commands after the user's Apply | [AI_ENGINE.md](../04-engines/AI_ENGINE.md) §6 |
| SR-31 | No AI output can run a shell command, open a URL, read or write a file outside the project, or change settings. Names and text from a plan are displayed as text only | NFR-10; AI_ENGINE §11 (hostile output) |

## 8. Network and privacy

| ID | Requirement | Detail |
|---|---|---|
| SR-32 | **Local only by default:** no AI inference or data upload over the network, and no telemetry or crash reporting. Network access happens only when the user starts a model download or an update check | NFR-07; PQ-10; REQ-08 AC1 |
| SR-33 | Downloads use HTTPS from sources in the app's catalogue, and each file is verified against a checksum recorded in the app before it is installed | [MODEL_MANAGEMENT.md](../04-engines/MODEL_MANAGEMENT.md) §4 |
| SR-34 | Local runtimes listen on the loopback address only. If Ollama is used, its cloud features are disabled (`OLLAMA_NO_CLOUD=1`, [TECH_STACK.md](../03-architecture/TECH_STACK.md) §6.2). A loopback HTTP sidecar, if chosen over stdio, needs a token and Origin checks (TR-07) | API_SPEC §3, §5 |
| SR-35 | Logs and diagnostics bundles never contain project content, prompts, dialogue text, credentials, user names or host names; paths are reduced to their role | [ARCHITECTURE.md](../03-architecture/ARCHITECTURE.md) §10 |

## 9. Secrets

| ID | Requirement |
|---|---|
| SR-36 | The MVP stores no API keys or other secrets. If cloud providers are added later (MODEL-05), keys go in the operating system's credential store (REQ-08), never in settings, projects, logs or test fixtures |

## 10. Data on disk

- **Writes are atomic** and keep a backup ([DATABASE_SCHEMA.md](../03-architecture/DATABASE_SCHEMA.md) §4); this is a reliability rule (NFR-05) that also stops a crash from leaving a half-written file.
- **No encryption at rest** is planned: projects are the user's own files in folders they choose. This is a stated limitation, not an oversight.
- **Deleting AI data:** Settings › Privacy removes every model and the registry ([MODEL_MANAGEMENT.md](../04-engines/MODEL_MANAGEMENT.md) §6).

## 11. Dependencies and supply chain

| ID | Requirement |
|---|---|
| SR-37 | Every dependency is approved by the owner, pinned exactly, and recorded with its licence ([DEPENDENCIES.md](../05-development/DEPENDENCIES.md)); the lockfile is committed |
| SR-38 | A dependency audit runs before each release, and known vulnerabilities in shipped packages are fixed or recorded as known issues with a reason. The audit tool is chosen with the tooling dependencies (not researched) |

## 12. Updates

| ID | Requirement |
|---|---|
| SR-39 | Update checks are started by the user ([DEPLOYMENT.md](../07-operations/DEPLOYMENT.md) §5). An update is installed only if its signature and checksum are valid. Whether the chosen updater verifies the Windows code signature is NV and is checked before updates ship |

## 13. Testing

| Requirements | How they are checked |
|---|---|
| SR-01 to SR-11 | TE-08 builds the scaffold and verifies each setting; an automated startup check fails the build if a window's preferences differ |
| SR-12 to SR-18 | The IPC_SPEC §13 test suite |
| SR-19 to SR-25 | Hostile-input tests: renamed, truncated, huge-dimension and corrupt files ([ASSET_ENGINE.md](../04-engines/ASSET_ENGINE.md) §9); path escapes; junctions (TE-08) |
| SR-26 to SR-29 | The API_SPEC §7 contract tests (TE-06) |
| SR-30, SR-31 | Hostile-plan tests ([AI_ENGINE.md](../04-engines/AI_ENGINE.md) §11) |
| SR-32 to SR-35 | Network monitoring during the end-to-end scenario (TC-005 in [TEST_PLAN.md](TEST_PLAN.md)); log redaction tests |
| SR-36 to SR-39 | Release checks (§14) |

A security review by the Security Reviewer agent is part of each milestone that adds an IPC channel, a child process, a download or a file format.

## 14. Release items

The release checklist ([RELEASE_PROCESS.md](../07-operations/RELEASE_PROCESS.md) §3 item 5) requires every item below.

1. **Settings:** the startup check for SR-01 to SR-08 passes on the release build.
2. **Fuses**, flipped at package time before code signing (E-06). Proposed values:

   | Fuse | Default (E-06) | Proposed | Reason |
   |---|---|---|---|
   | `runAsNode` | Enabled | Disabled | The app does not use `ELECTRON_RUN_AS_NODE`. Disabling it makes `child_process.fork` throw; the architecture spawns executables instead of forking (API_SPEC §2), to be confirmed in TE-08 |
   | `nodeOptions` | Enabled | Disabled | The app does not need `NODE_OPTIONS` |
   | `nodeCliInspect` | Enabled | Disabled in release builds | Blocks `--inspect`. Playwright's Electron launch may need it (TECH_STACK §9), so end-to-end tests run against a test build with it enabled, and the release build is smoke-tested separately. TE-08 confirms |
   | `embeddedAsarIntegrityValidation` | Disabled | Enabled | Validates `app.asar` on load, on macOS and Windows (E-06). Whether the packaging tool supports it is NV (TE-08) |
   | `onlyLoadAppFromAsar` | Disabled | Enabled | Used with the integrity fuse |
   | `grantFileProtocolExtraPrivileges` | Enabled | Disabled | The app serves no pages from `file://` (SR-08) |
   | `cookieEncryption` | Disabled | Enabled | The app uses no cookies, so the one-way change has no known downside; confirmed in TE-08 |
   | `loadBrowserProcessSpecificV8Snapshot` | Disabled | Default | Not used |
   | `wasmTrapHandlers` | Enabled | Default | No reason to change |

3. **Dependency audit** (SR-38) passes, or every finding is recorded.
4. **Code signature:** the installer and the app are signed; the route is PQ-05 ([DEPLOYMENT.md](../07-operations/DEPLOYMENT.md) §6).
5. **Network:** no outbound request in "Local only" mode during the end-to-end scenario (SR-32).
6. **Electron version** is a supported major (SR-10).
7. **Application menu:** the release build offers no Reload or developer-tools menu item or shortcut (DEC-047 item 8). Built and tested for structure (2026-12-15); the keystroke check on a packaged build, on each platform, is still to run.
8. **Remote debugging:** a packaged build ignores or refuses `--remote-debugging-port`. NOT VERIFIED that `devTools: false` covers it (DEV-057 security review, F4; Q-05).

**Note (2026-12-16, M9 stage 1, DEV-150).** Where the items stand on the first unsigned Windows package (`pnpm package:win`, [DEPLOYMENT.md](../07-operations/DEPLOYMENT.md) §14). A security review of the stage-1 change found nothing blocking; its statuses are used below.
- **Item 1:** PARTIAL. The packaged build starts in production mode with no error in its log, but the SR-01 to SR-08 check has not run as a release-build check.
- **Item 2:** PASS for the unsigned build (TESTED). electron-builder's `electronFuses` option sets the values in the table, and `@electron/fuses read` reads them back from the built executable. `nodeCliInspect` is off in the packaged build, so the end-to-end tests run against the unpackaged build (Q-01). Read the fuses again after signing.
- **Items 3 and 5:** not run.
- **Item 4:** blocked on PQ-05. SR-51 covers the uninstaller as well.
- **Item 6:** not checked in stage 1.
- **Item 7:** not run on a packaged build.
- **Item 8:** TESTED, and Q-05 is answered. An earlier package answered on `--remote-debugging-port`, so `devTools: false` does not cover it.
  - **The fix:** a packaged build now refuses a list of switches at startup (`app/src/main/switches.ts` and `startupGuard.ts`, imported first). It removes the switches, writes one line to stderr and exits with code 1 before any window or service starts.
  - **Result:** with that guard, the packaged smoke test found port 9333 closed and the app quit with exit code 1.
  - **Changed after that run** (review findings):
    - F1: a copy renamed to `electron.exe` is still treated as packaged, because the app is loaded from an `.asar`;
    - F3: the guard runs first;
    - F4: more switches are refused.
  - **Written, not run:** the smoke checks for the `-` and `/` forms, port 0, `--remote-debugging-pipe` and the renamed copy. They have not run on the current build, because the owner does not want the app window opened on this PC. They need another machine.
- **Elevation helper:** the installer no longer carries `elevate.exe` (`packElevateHelper: false`, review F2). Checked in the build output.
- **Item 6, Electron version (DEV-151, 2026-12-16):** PASS. Electron 45.7.0 is a supported major: https://releases.electronjs.org/ lists 45, 44 and 43 as the stable lines, and https://endoflife.date/electron gives 27 Apr 2027 as the planned end of support for 45 (both accessed 2026-12-16). This replaces "not checked" above.
- **Item 3, dependency audit (DEV-151, 2026-12-16):** PASS. The owner chose pnpm's built-in `pnpm audit`.
  - The 25 production packages have 0 advisories.
  - The 26 advisories in build tools (21 high, 5 moderate) all come through electron-builder's dependencies (`tar`, `minimatch`, `glob`, `semver`), and none of those packages ships. The detail is in [DEV-151](../05-development/tasks/DEV-151.md).
- **SR-43 stays open.** No FFmpeg is bundled yet. When DEV-033 adds it to `resources\bin`, a per-user install leaves that folder writable by the user. The lookup checks only that the file exists and can run (`app/src/main/supervisor/tools.ts:24-44`); there is no hash check yet.

**M9 stage 2a, macOS (2026-12-19, DEV-150; the owner's Mac).**
- **Item 2, fuses:** read back from the built macOS app with `@electron/fuses` 1.8.0 and as required: RunAsNode, node options, CLI inspect and file-protocol privileges disabled; cookie encryption, asar integrity and only-load-from-asar enabled. Read again after signing in stage 2b.
- **Item 8, remote debugging:** the macOS smoke test refuses `--remote-debugging-port`, `-remote-debugging-port`, `--remote-debugging-port=0` and `--remote-debugging-pipe` by exit, and checks that `/remote-debugging-port` never opens a port (the app stayed running). 16 passed, 1 skipped.
- **Finding for SR-48:** electron-builder signs the app with `com.apple.security.cs.disable-library-validation`, `allow-jit` and `allow-unsigned-executable-memory` when no entitlements file is given. Stage 2b needs an explicit minimal entitlements file and a smoke check that lists the entitlements. Which Electron needs is NOT VERIFIED.
- **Signing:** the build is ad-hoc signed and not notarized; Gatekeeper rejects it. That is acceptable for an internal alpha only; the fuses protect nothing against someone who edits and re-signs the bundle, so SR-48 stays a release condition.

## 15. Open questions

| ID | Question | Recommendation | Owner |
|---|---|---|---|
| Q-01 | Run end-to-end tests against a build with `nodeCliInspect` enabled, and smoke-test the release build separately? | Yes, if TE-08 confirms Playwright needs it | Owner, after TE-08 |
| Q-02 | Is any relaxation of the CSP acceptable (`'unsafe-inline'` styles, `blob:`)? | Only what TE-08 shows is needed, each with its reason | Owner |
| Q-03 | Does the app need any Chromium permission at all (SR-07)? | None in the MVP, unless output-device selection needs one | Developer, in TE-08 |
| Q-04 | SR-08 (the app's pages served from a custom app protocol) is a new architectural proposal; ARCHITECTURE and IPC_SPEC cover only `ms-media:` | Done in Stage J: logged as DEC-030 (PROPOSED) and added to ARCHITECTURE ARC-01. The owner approves DEC-030 | Owner |
| Q-05 | Does a packaged build ignore `--remote-debugging-port`, or must the app refuse it at startup (or a fuse)? | Research it, then test on a packaged build; add the result to §14 item 8. **Answered (2026-12-16, DEV-150):** a packaged build answered on the port, so the app now refuses it at startup (§14 note) | Developer |

## 16. Sources

All accessed 2026-12-11. E-02 is the same page as E-02 in [IPC_SPEC.md](../03-architecture/IPC_SPEC.md) §15; E-06 and E-07 are new.

| ID | Source | Used for |
|---|---|---|
| E-02 | https://www.electronjs.org/docs/latest/tutorial/security | The 20-item checklist; CSP delivery by header, and not for `file://`; permission requests approved by default |
| E-06 | https://www.electronjs.org/docs/latest/tutorial/fuses | The nine fuses and their defaults; flipping them with `@electron/fuses` at package time before signing |
| E-07 | https://www.electronjs.org/docs/latest/api/app | `appData`, `userData`, `logs` paths ([DEPLOYMENT.md](../07-operations/DEPLOYMENT.md) §4) |

Both Electron pages link to the v45.7.0 sources, the version in TECH_STACK. They were read through a fetch tool; the facts above are from the pages' own text.

---

## 17. Phase 8: proof-of-concept findings and macOS (2026-12-12)

The Stage H review of Phase 7 found no blocker and nine findings for Phase 8, PF-01 to PF-09 ([POC_LIMITATIONS.md](../05-development/poc/POC_LIMITATIONS.md) §2). Each is assigned a control here.

- **Kind** says how the control will work once built: **Enforced** means code or a test refuses the bad case; **Policy** means a rule that people and reviews keep.
- **Status now** says what exists today: **Planned** (no code), **Contract-tested** (checked in `experiments/contracts/`, not production code) or **Gated** (applies only when a gated feature returns; not in the MVP build).
- All SRs stay PROPOSED with the architecture.

| Finding | Existing SR | Added requirement | Kind | Status now | Verified by |
|---|---|---|---|---|---|
| PF-01 IDs in paths | SR-21, SR-23 | **SR-40.** Every ID matches `^[A-Za-z0-9_-]{1,64}$` at parse time, and a copied asset's path is under `assets/` with no `.` or `..` segments ([PROJECT_SCHEMA.md](../03-architecture/PROJECT_SCHEMA.md) §15) | Enforced | Contract-tested | Contract test, `experiments/contracts/` (TESTED: 51 of 51) |
| PF-02 textual containment | SR-22 | **SR-41.** Containment is checked on `realpath` results, after `lstat` refuses symbolic links and junctions, in the `app:`/`ms-media:` handlers and in the sidecar result check | Enforced | Planned | Unit test with a link fixture (M0; Windows junctions need B-05) |
| PF-03 unverified models | SR-33 | **SR-42.** Main verifies each model file's SHA-256 against the catalogue manifest before it sends `hello`; a mismatch disables the model | Enforced | Gated | Sidecar test with a tampered file |
| PF-04 executables found through `PATH` | SR-26 | **SR-43.** FFmpeg, ffprobe, the Python runtime and any helper start only from an absolute path inside the app bundle, with a hash recorded at build time; `PATH` and environment overrides are ignored in release builds | Enforced | Planned | Packaging test |
| PF-05, PF-06 export port | SR-09, SR-14 | **SR-44.** Every export-port message (frame and audio) is schema-checked; the preload hands the port to one listener through the context bridge, never `postMessage(..., "*")`; the export window denies navigation (SR-04) | Enforced | Planned | Export test with malformed messages |
| PF-07 FFmpeg protocols | SR-26 | **SR-45.** FFmpeg runs with `-protocol_whitelist file,pipe`, and every path argument has the `file:` prefix | Enforced | Planned | Argument-builder unit test |
| PF-08 test job kinds | — | **SR-46.** Fault-injection job kinds (`test.*`) are compiled out of release sidecars; a release check lists the registered kinds | Enforced | Gated | Release checklist script |
| PF-09 voice and lip-sync tools | SR-32, SR-34 | **SR-47.** Sidecars run with no network access: a loader's download path is turned off, proxy variables are cleared, and a network-monitoring test runs them offline. Clearing proxy variables does not stop a direct socket, so this is a policy with a test, not an OS-level block; an OS-level block is not assumed. Voice cloning stays Deferred; a consent record is designed before it returns (REQ-09) | Policy + test (network); Policy (consent) | Gated | Network-monitoring test (DEC-025) |
| macOS (owner decision 9) | SR-11 | **SR-48.** macOS release builds use the hardened runtime, are signed with a Developer ID and notarized, and every bundled executable is signed too. An unsigned or x86_64-only helper (Rhubarb 1.14.0) is not shipped. **Needs an Apple developer account: the owner's decision, not configured** | Enforced at release | Planned | Gatekeeper check on a clean Mac (SYS-11 criterion 3) |
| Phase 8 review S-1: linked assets | SR-16, SR-21 | **SR-49.** A linked asset's absolute path read from a project file is not opened until the user grants it on this machine through an OS dialog (relink flow, PROJECT_SCHEMA §12); the grant is kept in app data per project. UNC and device paths (`\\server\…`, `//…`, `\\?\…`, `\\.\…`) are refused outright | Enforced | **Built in DEV-065** (branch `feat/req-10-linked-grant`, 2026-12-19; merge pending the owner): tested on macOS, Windows NOT VERIFIED (B-05); KI-32 (bulk relink) built in DEV-066: the offer needs an in-app confirmation and a re-check, tested on macOS; KI-31 and KI-33 fixed in DEV-065; UNC and device paths are refused at use, not at parse | Contract mutations; M1 test that a hostile project cannot read an ungranted file (`app/test/unit/service.test.ts`, describe 'linked-file grants') |
| Phase 8 review S-5: Windows names | SR-21 | **SR-50.** Path segments with `:`, Windows reserved names (`CON`, `NUL`, `COM1`…), or a trailing dot or space are refused in copied paths | Enforced | Contract-tested | Contract mutations |
| Phase 8 review S-4: Windows signing | SR-11 | **SR-51.** Windows installers and every bundled executable are Authenticode-signed; certificate choice is the owner's decision (PQ-05). Windows ships only after the Windows-specific controls (SR-22 junctions, SR-28 process trees, SR-41) are verified on B-05: **release blocker** | Enforced at release | Planned | Install test on a clean Windows 11 machine |
| Phase 8 review S-6: spawning | SR-26 | **SR-52.** The import-rule script (DEC-037) allows `node:child_process` only in the process-supervisor module (ARC-19) | Enforced | Planned | Negative test of the import-rule script (M0) |

**Threat model coverage.** The threats the brief asks for map to existing sections:
- malicious project files: SR-14, SR-19, SR-40;
- malicious imported assets: SR-20;
- path traversal and unsafe file access: SR-16, SR-21, SR-22, SR-41;
- unsafe IPC: SR-09, SR-12 to SR-18;
- arbitrary command execution: SR-26 to SR-29, SR-43, SR-45;
- untrusted AI output and prompt injection: SR-30, SR-31. The AI Director is Deferred, but the rules stay for its return. TE-04 showed that an injection in a layer name had no effect on the validator;
- malicious model files: SR-33, SR-42;
- supply chain: SR-37, SR-38;
- unauthorized network access: SR-32, SR-34, SR-47;
- sensitive voice recordings: SR-35, SR-47;
- credentials: SR-36;
- temporary file leakage: SR-27; export temporary files are removed on cancel (TE-07: 0 files left);
- unsafe updates: SR-39;
- corrupted project recovery: [PROJECT_SCHEMA.md](../03-architecture/PROJECT_SCHEMA.md) §9 to §11.

**Not verified yet:** every Windows-specific control (junctions, NTFS, process trees), packaging fuses on a real build, and notarization. These need B-05 or a release build.

## Change history

| Date | Change |
|---|---|
| 2026-12-11 | Placeholder created in Phase 5 (owner-approved) |
| 2026-12-11 | Written in Phase 5, Stage H: threat model, SR-01 to SR-39, the proposed CSP, release items with proposed fuse values, and sources E-02, E-06, E-07 |
| 2026-12-11 | Stage J: Q-04 answered by DEC-030 |
| 2026-12-12 | Phase 8: §17 added, PF-01 to PF-09 assigned to controls, SR-40 to SR-48 (PROPOSED), macOS signing |
| 2026-12-12 | Phase 8 security review: Status-now column; SR-47 relabelled policy plus test; SR-49 to SR-52 added (linked assets, Windows names, Authenticode and Windows release blocker, spawning) |
| 2026-12-12 | M0 (Phase 9): §3 notes: CSP as built (production and development) and the M0 controls |
| 2026-12-12 | M1: §3 note on the CSP `img-src`, the request filter, WebRTC policy and media containment |
| 2026-12-13 | M2: §3 note on PixiJS without `unsafe-eval`, origin-limited CORS on `ms-media:` and the text-size cap |
| 2026-12-13 | M3: §3 note on the timeline's denial-of-service limits |
| 2026-12-13 | M4: §3 note on child processes, the ms-media fetch, the output grant, the export window and the frame port |
| 2026-12-13 | M6: §3 note on crafted rigs (prototype-named IDs, size limits, bounded numbers) |
| 2026-12-15 | M8, DEV-057 and DEV-059 review: §3 note on the settings service and bindings, and on Electron's default menu; §14 item 7 (application menu) |
| 2026-12-15 | M8, DEV-059: §3 evidence note (security review after the build, F1 to F5 fixed, what stays open) |
| 2026-12-15 | M8, DEV-057: §3 as-built note on the application menu and `devTools`; §14 item 7 status |
| 2026-12-15 | M8, DEV-057 review: §3 as-built note (full screen, review result); §14 item 8 and Q-05 (remote debugging) |
| 2026-12-16 | M9 stage 1, DEV-150: §14 note (item statuses on the unsigned Windows package, the startup switch guard, `elevate.exe` removed, SR-43 open); Q-05 answered |
| 2026-12-16 | DEV-151: §14 note, item 3 (dependency audit with `pnpm audit`: no advisories in production packages; build-tool advisories recorded) |
| 2026-12-16 | DEV-151 review: §14 note, item 6 (Electron version) checked |
| 2026-12-19 | Status line: the app is partly built and the §17 "Status now" column is not audited (KI-28, decision D8); SR-49 is to be built (DEV-065, decision D4) |
| 2026-12-19 | SR-49 status now: built in DEV-065 on its branch, tested on macOS; the SR stays PROPOSED (owner, question 4 (a)); KI-31 to KI-33 open |
| 2026-12-19 | SR-49: UNC and device paths are now refused where they are used, not at parse (KI-31); grants bind to the real path and go with a deleted project (KI-33) |
| 2026-12-19 | M9 stage 2a: §14 note for the macOS build (fuses read back, smoke test, the entitlements finding for SR-48) |
| 2026-12-19 | SR-49: the relink offer for the other files in the same folder (DEV-066, KI-32): one OS dialog for the folder, then an in-app confirmation of exact-hash matches, owner's reading of "through an OS dialog" (question 1) |
| 2026-12-23 | §5: note on images the app makes (IPC-26, DEV-210) |
| 2026-12-23 | §5: note on character packages (IPC-27, IPC-28) and its residual risks (DEV-213) |
