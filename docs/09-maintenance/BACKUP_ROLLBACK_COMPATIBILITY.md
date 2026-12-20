# Backup, rollback and compatibility

How a project and the app's own data are protected today, how to go back after a bad change, and what must hold before any file format changes. Written for the project owner, the only user, and for the sessions that make a change to saved data.

- **Status:** DRAFT, for the owner's approval · **Date:** 2026-12-20 · **Phase 11, Stage 11.7** (Phase 11-lite). A review of the code and tests, plus a procedure. No app code was changed.
- **Related:** [PROJECT_SCHEMA.md](../03-architecture/PROJECT_SCHEMA.md) §10, §11 · [DATABASE_SCHEMA.md](../03-architecture/DATABASE_SCHEMA.md) §4 to §6 · [ISSUE_MANAGEMENT.md](ISSUE_MANAGEMENT.md) §8 · [LOCAL_USE_BASELINE.md](LOCAL_USE_BASELINE.md) · [DEPLOYMENT.md](../07-operations/DEPLOYMENT.md)

## 1. Result

- **Saving is safe against a crash.** A save never leaves `project.json` absent or partial, and 3 runs of 50 forced kills during saves left 0 damaged files (macOS, 2026-12-12). A crashed session can be recovered from an autosave snapshot.
- **There is exactly one backup generation.** `project.json.bak` holds the previous save. Nothing keeps older versions, so a bad edit that was saved twice is gone unless you copied the folder or use Time Machine.
- **Today the project format has one version.** No migration exists, so there is nothing to migrate and nothing to roll back. The first change to the format is the dangerous moment: an older app refuses a newer project and will never downgrade it. §6 is the checklist for that change.
- **The app cannot be rolled back.** Installing a new build deletes the old app (§4). Going back means rebuilding an older commit.
- **One document is wrong** about where recovery snapshots live. I corrected it (§7).

## 2. What is kept, and what protects it

| What | Where | Protection | Evidence |
|---|---|---|---|
| The project | `<project>.msproj/project.json` | Atomic save: write a temporary file, flush, copy the current file to `.bak`, rename over. The file is never absent; a failed save leaves the old file and backup as they were | `app/src/main/storage/atomic.ts:1-5,30-56`; `test/unit/storage.test.ts` (writeFileAtomic) |
| One backup | `project.json.bak` | Replaced by a rename, so a kill during the copy cannot leave a partial one. The project opens from it when `project.json` fails to parse, and says so | `atomic.ts:41-52`; `project/service.ts:410-437`; `test/unit/service.test.ts:178` |
| An invalid document | not written | A document that fails validation is refused, not saved | `project/service.ts:483` |
| Crash recovery | `<app data>/recovery/<projectId>/snapshot.json` and `meta.json` (in app data, not in the project; the owner chose this on 2026-12-12, DEV-035) | Written on an autosave interval, 120 seconds by default (packaged builds cannot change it). Offered at the next open if newer than the save, and only for the same folder; removed by a successful save; a damaged one is set aside | `app/src/main/index.ts:220-222`; `service.ts:605-660`; `service.test.ts:235,257,402,591` |
| A second writer | `.msproj-lock` in the project folder | A lock holds the project to one app instance; a stale lock is taken over | `service.ts:272-285` |
| Deleting a project | the project moves to the system trash after a 10 s Undo window | Recoverable from the trash; KI-30 notes that Undo can fail after that window | `service.ts:790,826`; KNOWN_ISSUES KI-30 |
| Settings | `settings.json` in app data | Atomic writes; a damaged file is set aside as `settings.corrupt-<time>.json` and defaults apply; the backup is restored when possible | `app/src/main/storage/settings.ts`; `settingsStore.test.ts:154,177` |
| Recent projects, export history, task history | `recent.json`, `export-history.json`, `tasks-history.json` | Atomic writes; a damaged file is set aside as `<name>.corrupt-<time>.json` and the list starts empty. **Losing them loses a list, not a project** | `storage/history.ts:50-66`; `storage/recent.ts`; `history.test.ts:53` |
| Linked-file grants | app data | A damaged store is set aside and means no grants; each grant is bound to the project and the exact path | `service.test.ts:795`; `linkGrants.test.ts` |

**The design rule** is that app data can be lost without losing work (DATABASE_SCHEMA §2, item 4). The one exception is a recovery snapshot, which is a copy of work not yet saved.

**Checked today:** the six test files that cover this (`storage`, `service`, `settingsStore`, `project`, `history`, `linkGrants`) ran with 196 tests passed, 0 failed, 0 skipped (macOS, 2026-12-20, `HEAD`). The forced-kill end-to-end test (`app/e2e/crash.e2e.test.ts`) was **not** run, because it opens the app window. Its result is the 2026-12-12 record ([M1 report](../M1_PROJECTS_ASSETS_REPORT.md)).

## 3. Backup procedure (local use)

You are the only user, so the procedure is short.

1. **Back up the project folders.** Copy the `.msproj` folder, or rely on Time Machine, which is not set up or checked by this project. The folder holds `project.json`, `project.json.bak` and the imported assets.
2. **Back up linked media separately.** A *linked* file stays where you left it and is not in the project folder (PROJECT_SCHEMA §12). A copied project folder opens with those files missing until they are relinked, and linked-file permissions belong to the machine ([KI-32](../08-decisions/KNOWN_ISSUES.md)).
3. **App data needs no backup.** Settings, recent projects and histories can be rebuilt or lost safely. If you want your settings, copy `settings.json` from the app data folder.
4. **Before anything risky,** copy the project folder first: before a build that changes how projects are saved, before a schema change (§6), and before testing a recovery.
5. **Never work on the original.** A session that investigates a project problem uses a copy ([ISSUE_MANAGEMENT.md](ISSUE_MANAGEMENT.md) §7, §8).

**To restore a project:** copy the folder back. For a project whose `project.json` is damaged, the app opens `project.json.bak` and says so; keep a copy of the folder before saving again. For a crash, accept the recovery offered when you open the project.

**To restore a trashed project:** open the system trash and move the folder out.

## 4. Rollback

| What | Can it go back? | How, and what to know |
|---|---|---|
| **The app** | Only by rebuilding | `app/scripts/update-local-mac.sh` builds and installs the working tree. It copies the new app beside the old one, then deletes the old one and moves the new one in (`update-local-mac.sh` step 3). No previous app is kept. Going back means checking out an older commit and running the script, which needs `app/vendor/ffmpeg-macos-arm64/`. The DMG records no commit ([baseline](LOCAL_USE_BASELINE.md) §2.1), so name the commit yourself |
| **A project's format** | **No, by design** | The app never writes an older format. An older app refuses a newer project with "made with a newer version" and does not save over it (`projectRules.ts:305-307`; `service.test.ts:188-201`). Today there is only version 1, so the question does not arise yet |
| **A project's content** | One save back | `project.json.bak`. For anything older, your own copy of the folder |
| **Settings** | Yes | A version 1 file is migrated in memory to version 2; a **newer** settings file opens read-only and stays byte-identical, so an older app cannot damage it (`settingsStore.test.ts:198`) |
| **Recent, export and task history** | Reset only | A file of another schema version is set aside as `.corrupt-<time>.json`, not deleted, and the list starts empty (`history.test.ts:53`). The set-aside file can be put back by hand |
| **A dependency update** | Yes | `git revert` of the update commit and a rebuild ([SECURITY_AND_DEPENDENCIES.md](SECURITY_AND_DEPENDENCIES.md) §6) |
| **Model configuration** | Not applicable | No model ships |
| **A failed update** | Not applicable | There is no update mechanism; a failed copy leaves the old app in place (the script copies first) |

**Application rollback is not the same as project rollback.** Going back to an older app is safe only while every project was last saved by a format that older app can read. After a schema change, an older app cannot open the new projects ([PROJECT_SCHEMA.md](../03-architecture/PROJECT_SCHEMA.md) §11).

## 5. Compatibility today

| Artifact | Version now | Older files | Newer files | Fixtures and tests |
|---|---|---|---|---|
| Project file (`project.json`) | `schemaVersion` 1 | None exist | Refused, never saved over | `project.test.ts:241`; `service.test.ts:188`. **No older-version fixture exists** because there is no older version |
| Settings | 2 | A version 1 file migrates in memory | Opens read-only, unchanged | `settingsStore.test.ts:198,213,224` |
| Recent, export history, task history | 1 | none | Set aside, list reset | `history.test.ts:53` |
| Recovery meta | 1 | none | Not exercised | `service.test.ts:235,257` |
| IPC contract | 1 | not stored | A mismatch is detected by the renderer | `app/src/renderer/ipc/client.ts:39`; not tested here |
| Imported assets, audio, keyframes, presets | follow the project schema | | | covered through the project tests |

**TC-009** (migration: "projects saved by the previous release open, migrate and are backed up first") has **no test**. There is nothing to migrate yet. The "backup first" step of PROJECT_SCHEMA §11 (`project.v<N>.json`) is **not built**: no code writes such a file.

## 6. Before any change to a saved format (checklist)

Use this for any change to the project, settings or history files, in a harness task with a plan ([MAINTENANCE_AGENT_WORKFLOW.md](MAINTENANCE_AGENT_WORKFLOW.md) §5).

1. **Bump the version** (even for an optional field). Strict validation in an older app would reject the file anyway.
2. **Write the migration** as a pure function from N to N+1 in `src/shared`, run before validation (PROJECT_SCHEMA §11).
3. **Back up first:** copy `project.json` to `project.v<N>.json` before migrating. This code does not exist yet and must be built with the first migration.
4. **Open the migrated project as unsaved.** The file on disk changes only when you save.
5. **Add a fixture test:** an old file in, the expected new file out. Keep an old-version fixture from then on.
6. **Record that it cannot be undone** in the task and the register: after the first save, the older app cannot read the project.
7. **Keep a build that opens the old format**, and a copy of every project, until you are sure.
8. **Test** an old project, a newer project in an older build (refused, untouched), a kill during migration, and a read-only folder.
9. **Ask for approval** before the change; do not touch real projects, work on copies.

## 7. Gaps

None is filed. Each is a candidate row for the register.

| # | Gap | Evidence | Suggested class |
|---|---|---|---|
| 1 | One backup generation. A bad edit that is saved twice destroys the only previous version | `atomic.ts:41-52` | Missing feature, backlog. A manual copy or Time Machine covers it |
| 2 | Installing a build deletes the previous app, so there is no one-step app rollback | `update-local-mac.sh` step 3 | Technical debt, S4. A script option to keep the previous app as `MotionStudio AI.previous.app` would fix it. Needs approval |
| 3 | The `project.v<N>.json` pre-migration backup is specified and not built | PROJECT_SCHEMA §11; no code | Required with the first migration (§6) |
| 4 | Recent, export and task history treat a newer file as damaged and reset the list, while settings keep a newer file read-only | `history.ts:50-66`; `settings.ts` | Inconsistent, S4. No project data is lost |
| 5 | No tool checks a project folder or app data for damage, or restores one | none in `app/scripts/` | Missing feature, backlog |
| 6 | **A document is wrong.** [TROUBLESHOOTING.md](../07-operations/TROUBLESHOOTING.md) §1 said recovery lives "inside the project folder". The code and the owner's decision (DEV-035) put it in app data. **Corrected in this stage**, together with the same sentence in [DIAGNOSTICS_GUIDE.md](DIAGNOSTICS_GUIDE.md) §4 | `service.ts:607-609`; PROJECT_SCHEMA §10; DATABASE_SCHEMA §5.6 | Documentation, S4, fixed |

## 8. Not verified

- **The forced-kill test on the current code.** It needs the app window.
- **That Time Machine, or any copy, covers the project folders.** Nothing here checks it.
- **A recovery on the installed app** (a project crash and the offer after it). The test coverage is unit and e2e on a development build.
- **That a copied project folder opens correctly on another machine.** Linked files need relinking; not tested here.
- **A migration of any kind.** None exists.

## 9. Hotfix and updates

The prompt's hotfix and application update procedures need a release to correct. None is planned ([baseline](LOCAL_USE_BASELINE.md) §1), so they are **not applicable**, and no document is written for them. The local procedure is §4: rebuild a named commit with `update-local-mac.sh`. If you ever release, [RELEASE_PROCESS.md](../07-operations/RELEASE_PROCESS.md) and SECURITY §12 apply, and this section is replaced.

## 10. Needs your approval

1. Whether to file gaps 1 to 5 in the register.
2. Whether `update-local-mac.sh` should keep the previous app (gap 2), as a small harness task.
3. Commit and push this document, the TROUBLESHOOTING correction and the DIAGNOSTICS_GUIDE correction.

## Change history

| Date | Change |
|---|---|
| 2026-12-20 | Created for Phase 11, Stage 11.7: what is kept and protected, the backup and rollback procedure for local use, compatibility today, the checklist before a format change, and six gaps |
