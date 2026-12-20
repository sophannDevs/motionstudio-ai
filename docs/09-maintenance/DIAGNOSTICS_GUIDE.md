# Diagnostics guide

What the app can tell you today when something goes wrong, how to use it, what is missing, and what to build next if you approve it. Written for the project owner and for the Claude Code sessions that investigate issues ([ISSUE_MANAGEMENT.md](ISSUE_MANAGEMENT.md) §6, §7).

- **Status:** DRAFT, for the owner's approval · **Date:** 2026-12-20 · **Phase 11, Stage 11.4** (Phase 11-lite). This is a review. No app code was changed.
- **Source checked:** commit `c9c48db` plus the harness fix `492bddc` (no app code differs), on the owner's Mac
- **Related:** [ARCHITECTURE.md](../03-architecture/ARCHITECTURE.md) §10 (the design) · [TROUBLESHOOTING.md](../07-operations/TROUBLESHOOTING.md) §3 · [SECURITY.md](../06-quality/SECURITY.md) SR-35 · [LOCAL_USE_BASELINE.md](LOCAL_USE_BASELINE.md)

## 1. Result

The logging and error handling that exist are sound for a one-user local app: structured, bounded, redacted, with no telemetry. They are enough to investigate a crash or a project error. They are **not** enough to explain a failed export from the log, and the app offers no way to find or share its logs. Eight gaps are listed in §5. One feature, the diagnostics export, is designed in ARCHITECTURE §10 and TROUBLESHOOTING §3 and was never built. Building any of it needs your approval (§6).

## 2. What exists

| Capability | What it does | Evidence |
|---|---|---|
| Log file | JSON lines `{t, level, scope, msg, extra}`, levels debug, info, warn and error, mode 0600 | `app/src/main/log.ts:70-83` |
| Log location | `<user data>/logs/main.log`; on this Mac, `~/Library/Application Support/MotionStudio AI/logs/main.log` | `app/src/main/index.ts:130`; the file was found there on 2026-12-20 |
| Level | `MS_LOG_LEVEL`, else debug in development and info when packaged. Packaged builds honour the variable | `app/src/main/config.ts:19` |
| Rotation and size | 1 MB per file, 3 rotated files kept, so at most about 4 MB. A rotation failure never stops the app | `app/src/main/config.ts:20`; `log.ts:57-68`; tested in `app/test/unit/log.test.ts` |
| Redaction | The home folder, user name and host name are replaced with `<home>`, `<user>`, `<host>`, in the message and in nested fields, before JSON escaping | `log.ts:14-21`; `log.test.ts` |
| Callers | 50 call sites of the form `log.<level>(` or `logger.<level>(` in main (counted by `grep`) | scopes seen in the real log: app, project, assets, voice, tools, export |
| Renderer errors | The error boundary and the window `error` and `unhandledrejection` handlers send a short message to main (limit 500 characters, 50 messages per second per window) | `renderer/ErrorBoundary.tsx`; `renderer/main.tsx:15-16`; `shared/schema/channels.ts:173` |
| Main-process failures | `uncaughtException` and `unhandledRejection` are logged, with the stack | `app/src/main/index.ts:151-152` |
| Renderer crash | `render-process-gone` is logged, and the window reloads once. Main lets go of the project; its recovery snapshot stays | `index.ts:437-448` |
| Fatal startup errors | A dialog that points to the log (`invalid configuration`, `startup failed`) | `index.ts:78-80,103-104,138` |
| Errors across IPC | 12 codes (`E_SENDER` to `E_INTERNAL`) with a retryable flag and a plain message that carries no path | `shared/schema/errors.ts:6-50` |
| Task errors | The Task center keeps the failed task's error (code, message, retryable, fix link) in its history | `shared/schema/tasks.ts:13-19`; DATABASE_SCHEMA |
| Project errors | A project that cannot be saved or opened logs a count or the first 5 schema problems (schema paths, not file paths); the project opens from `project.json.bak` if needed | `project/service.ts:429,483,498` |
| Network | Any outbound request is cancelled and logged with its origin | `app/src/main/network.ts:39` |
| No telemetry | Nothing is sent; no crash reporter | NFR-07; `grep` finds no `crashReporter` in `app/src` |

## 3. The real log on this Mac (read as counts only)

The file was read by a script that printed totals and no content, on 2026-12-20.

- **Size and shape:** 12,015 bytes in one file (`main.log`, no rotated files); 105 lines, all valid JSON.
- **Span:** 2026-12-12 to 2026-12-19. Levels: 102 info, 2 warn, 1 error. Scopes: app 57, tools 27, voice 11, project 5, assets 4, export 1.
- **Privacy:** 0 lines contain `/Users/`, `/Volumes/`, `/private/`, the user name or the host name.
- **The one error** is `renderer process gone` with the reason `killed` (2026-12-19). The two warnings are `renderer did not answer the quit prompt; closing`. The log does not say whether the kill came from a test run or a person; the cause is **NOT CONFIRMED**.
- **Not proved by this sample:** the log is small and mostly development runs. It shows the format works and nothing leaked in these 105 lines. It does not show every path is safe (§5, gap 7).

## 4. How to investigate with what exists today

1. **Find the log.** Open `~/Library/Application Support/MotionStudio AI/logs/` (`main.log`, then `main.log.1` to `.3`). The app has no menu item for this yet.
2. **Read it with care.** One JSON object per line. Search by `scope` (app, project, assets, export, tools, ipc, tasks, network, security) and `level`. Redact before sharing it with anyone ([ISSUE_MANAGEMENT.md](ISSUE_MANAGEMENT.md) §10): the redactor covers only the home folder, user name and host name.
3. **A project problem.** The project's own folder keeps `project.json` and `project.json.bak`. The recovery snapshot is in the app data folder, under `recovery/<projectId>/` ([PROJECT_SCHEMA.md](../03-architecture/PROJECT_SCHEMA.md) §10; [BACKUP_ROLLBACK_COMPATIBILITY.md](BACKUP_ROLLBACK_COMPATIBILITY.md) §2). Work on a copy, never the original.
4. **A failed export.** Open the Task center: the failed task shows its message and whether it can be retried. The log has no line for the failure (§5, gap 1).
5. **A crash.** Look for `renderer process gone` or `uncaught exception` in the log. A reason of `killed` or `oom` points to the system, not the code. Reproduce on a scratch project and a build of a named commit (the DMG records no commit).
6. **More detail.** Start the app with `MS_LOG_LEVEL=debug` in its environment. How to set that for the installed app on macOS was **not tested** here.

## 5. Gaps

Each gap is a candidate issue. None is filed, because the owner has not triaged them; use [ISSUE_MANAGEMENT.md](ISSUE_MANAGEMENT.md) §9 when you choose.

| # | Gap | Evidence | Why it matters | Suggested class |
|---|---|---|---|---|
| 1 | **A failed export is not logged.** The export job logs only `export finished` (success). A failure becomes a task error with a message (`E_ENCODER`, `E_RENDER`) that appears in the Task center, not in the log. The log keeps no record of why it failed | `main/export/job.ts:184` is the only log call; `tasks/service.ts:226` logs only a failure that is not a `TaskFailure` | The first thing someone checks is the log, and it is silent. The design promised a per-job log (ARCHITECTURE §10) | Bug against the design, S4, P2 |
| 2 | **No way to open or find the logs from the app.** The macOS menu has the app, Edit and Window menus, and a Develop menu only in development | `app/src/main/menu.ts:28-34` | The path must be known or searched for | Missing feature (backlog) |
| 3 | **No diagnostics export.** TROUBLESHOOTING §3 says the Help menu "offers" a diagnostics bundle ("planned"); ARCHITECTURE §10 describes it. Nothing is built | no hit for a diagnostics function in `app/src` outside a client helper | A report that needs the owner's own judgment to assemble is slow and risky for privacy | Missing feature, needs approval (§6) |
| 4 | **No correlation identifiers.** A log line has no job, request or project id, except where a caller puts one in `extra`. Export lines carry a frame count only | `log.ts:70-83`; `job.ts:184` | A line cannot be tied to the task, the IPC call or the project it belongs to | Technical debt, S4 |
| 5 | **The environment is thin.** Startup logs the app version, mode and platform, and the FFmpeg version. It does not log the OS version, the CPU architecture, the Electron and Chromium versions, free memory or free disk space | `index.ts:149` (the startup line) and `:179` (the FFmpeg version) | A defect report cannot say which machine without asking | Technical debt, S4 |
| 6 | **Process failures are only partly covered.** A renderer crash is handled. No handler exists for a GPU or utility process going away (`child-process-gone`) or for an unresponsive window; an export window that goes away fails the task with `E_RENDER` but writes no log line | `grep` finds neither event in `app/src`; `windows.ts:46,68` | Rendering and export crashes may be the most likely failures on a real machine | Technical debt, S3 |
| 7 | **Redaction is narrower than the design.** ARCHITECTURE §10 and SR-35 say paths are reduced to a folder role plus a file name. The code replaces only the home folder, the user name and the host name. A path outside the home folder (an external volume), a project name or an asset name is not touched. The export job redacts its own known paths | `log.ts:14-21` against `ARCHITECTURE.md` §10 and `SECURITY.md` SR-35 | Already recorded as SR-35 OPEN (readiness report §4.8). The real log held no such value, but nothing prevents one | Security hardening, S3 |
| 8 | **The error codes are not in one table.** IPC_SPEC §9 lists the 12 IPC codes. The task codes `E_RENDER`, `E_ENCODER` and `E_INTERRUPTED` appear in the code, and `E_INTERRUPTED` in DATABASE_SCHEMA, but no table lists them. The task error `code` is any string of up to 32 characters | `shared/schema/tasks.ts:13-19`; `grep` of `E_RENDER` and `E_ENCODER` in `docs/` | A new code can be added without a place to document it | Documentation, S4 |

**To review, not a defect claim:** `index.ts:151` logs an uncaught exception in the main process and the app keeps running. What state it is in afterwards was not examined here.

## 6. Proposed work, smallest first (not started)

All of it needs your approval. Each step is code, so each is its own harness task with a plan ([MAINTENANCE_AGENT_WORKFLOW.md](MAINTENANCE_AGENT_WORKFLOW.md) §5). A step can stop here.

| Step | What | Size | Why first |
|---|---|---|---|
| A | Log every export failure and cancel in main (code, kind, no paths), and log the environment at startup (OS version, architecture, Electron and Chromium versions). Handle `child-process-gone` with a log line. Gaps 1, 5, 6 | S | Pure additions to the log, no new surface, no new IPC |
| B | A Help menu item "Show log folder" that opens the log folder in Finder. Gap 2 | S | One main-process action. It needs a security look: it opens a fixed folder, no renderer-supplied path |
| C | **Diagnostics report export.** A menu item that builds a text report from an allowlist, shows it in a preview dialog, and saves it to a file the user chooses. It sends nothing. Gap 3 | M | The privacy rules below matter most here |

**Report contents (allowlist).** App version and commit if known; OS version and architecture; Electron, Chromium and FFmpeg versions; memory and free disk space as numbers; the last 200 log lines at warn and error, redacted; the error codes of the last failed tasks; the settings that matter, by name, without paths.

**Excluded by default:** project files and names, asset names, text, voice files, images, any absolute path outside a role label (`<home>`, `<project>`), credentials, the user and host names.

**Rules the code must meet:**
- the user sees the whole report before it is saved, and nothing is written until they confirm;
- there is no network call and no automatic upload;
- a test builds a report from a log that contains a home path, an external-volume path, the user name and a project name, and shows none of them survives;
- the redactor is extended first (gap 7), so the report is not weaker than the log should be.

**Needs a decision before B and C:** a new IPC channel (IPC-xx, a new entry in IPC_SPEC) and a DEC entry. Neither exists.

## 7. Not verified

- The behaviour of any step in §6, because none is built.
- Whether packaged builds write the log to the same place as the development build. The real log on this Mac shows development runs; the installed app's log was not separated.
- How `MS_LOG_LEVEL` is set for the installed app.
- Whether the log stays within 4 MB over a long session. The rotation test covers the mechanism with 400 lines.
- The per-job log in ARCHITECTURE §10 ("each export and AI job has its own log"): not built, not tested.

## Change history

| Date | Change |
|---|---|
| 2026-12-20 | Created for Phase 11, Stage 11.4: the review of the existing diagnostics, the real log on this Mac (counts only), eight gaps, and a three-step proposal that needs approval |
| 2026-12-20 | §4 step 3 corrected: the recovery snapshot is in app data, not in the project folder (found in Stage 11.7) |
