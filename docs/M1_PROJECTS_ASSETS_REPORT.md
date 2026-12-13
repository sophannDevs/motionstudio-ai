# M1 projects and assets report (Phase 9)

- **Status:** READY FOR THE OWNER'S REVIEW · **Date:** 2026-12-12 · **Branch:** `feat/req-10-projects-assets` (from `main` at `0638e3d`)
- **Plan:** [M1_PLAN.md](05-development/tasks/M1_PLAN.md), approved by the owner on 2026-12-12 ("Approve M1 as recommended").
- **Tasks:** [DEV-041](05-development/tasks/DEV-041.md), [DEV-042](05-development/tasks/DEV-042.md), [DEV-043](05-development/tasks/DEV-043.md), [DEV-044](05-development/tasks/DEV-044.md), [DEV-045](05-development/tasks/DEV-045.md), [DEV-050](05-development/tasks/DEV-050.md), [DEV-070](05-development/tasks/DEV-070.md) (M1 subset).
- **Decisions:** [DEC-040](08-decisions/DECISION_LOG.md#dec-040--m1-project-and-asset-interfaces-as-built) and [DEC-041](08-decisions/DECISION_LOG.md#dec-041--unused-copied-media-is-removed-when-the-project-closes), both PROPOSED.

## 1. Summary

M1 lets a user create a project, save it, quit, reopen it, and import and manage images, all on the local disk.
- **Projects:** a `.msproj` folder with `project.json` and a backup. Saves are atomic. A recovery snapshot is written on an interval and offered after a crash. Recent projects can be renamed, duplicated, deleted with a 10-second Undo, and located when their folder moved.
- **Assets:** PNG, JPEG and WebP images, copied into the project by default or linked. Each file gets its own failure reason. Images can be renamed, replaced, relinked and deleted with Undo; deletion is refused while a layer uses the image.
- **Local only:** the app's session cancels and logs every request outside its own schemes.
- **Results** (macOS, 2026-12-12): type check, import rules, 271 unit and component tests and 29 end-to-end tests pass. Three kill-test runs, each with 50 forced kills during saves, left 0 damaged files. The design baseline check passes 13 of 13.
- **Reviews:** security, architecture, UI and QA reviewed the branch. Every data-loss and HIGH or MEDIUM security finding is fixed with a test, except the items in §8 and §9.

## 2. Scope delivered

| Task | What M1 delivers | State |
|---|---|---|
| DEV-041 | Project schema v1 (MVP subset) in zod, PROJECT_SCHEMA §9 rules, the seed converter and its fixture | Ready for approval |
| DEV-042 | IPC channels for projects, recovery, recent projects, dialogs and assets; grants; D2/D3 checks; the `ms-media:` scheme | Implemented; record waits for DEV-041 |
| DEV-043 | Project store with named Immer commands, undo and redo (depth 100, DD-13) and revisions | Implemented; record waits for DEV-041 |
| DEV-044 | Create, open, save, Save As, close, the save state in the header, autosave and recovery, the quit prompt | Implemented; record waits for DEV-042 and DEV-043 |
| DEV-045 | Image import (copy or link), header probe, per-file failures, thumbnails | Implemented; record waits for DEV-044 |
| DEV-050 | Request filter, WebRTC policy, outbound-request tests | Ready for approval |
| DEV-070 (subset) | Recent projects (PROJ-02), recovery (PROJ-04), relink (PROJ-05), asset rename, replace and delete (ASSET-03) | Ready for approval |

**Task records.** DEV-041, DEV-050 and DEV-070 are READY_FOR_APPROVAL. DEV-042 to DEV-045 are implemented and verified but stay AWAITING_APPROVAL in the harness: a record can start only when its dependencies are Done, and the chain begins with DEV-041. Approving DEV-041 lets the next records move forward in order.

Not in M1, as planned: audio import (ASSET-02, moved to M4), the export pre-flight (PROJ-05 AC3, M4), the task service (DEV-048), video and fonts.

## 3. Commits

| Commit | Content |
|---|---|
| `33a3071` | M1 plan and task records; Immer 11.2.14 added (owner-approved) |
| `1c92407` | Project schema v1 and the seed converter |
| `2ada841` | Grants, atomic saves, project and asset services in main |
| `5310694` | Project store, Home, recent projects and the Asset Library |
| `e85f95c` | Request filter, quit-prompt fixes, M1 end-to-end tests |
| `d101c58` | Linked-path allow-list, atomic backup, the kill test |
| `73d7233` | Fixes for the four reviews |
| this commit | Documents, evidence and this report |

## 4. Deviations from the specifications

Recorded as [DEC-040](08-decisions/DECISION_LOG.md#dec-040--m1-project-and-asset-interfaces-as-built) and noted in [IPC_SPEC](03-architecture/IPC_SPEC.md) §7:
- `assets:import` and `assets:replace` return their results directly until the task service exists (DEV-048).
- No `project:saveState` or `assets:availability` events; the renderer derives the save state.
- New `project:undoDelete` (IPC-19) for the delayed move to the trash (DQ-07 as approved).
- Save As gives the copy a new project ID; undo raises the revision.
- Schema version 1 leaves out some optional fields; restoring them later needs a version bump.

Recorded as [DEC-041](08-decisions/DECISION_LOG.md#dec-041--unused-copied-media-is-removed-when-the-project-closes): unused copied files are removed when the project closes, not at each save. This needs the owner's confirmation (§10).

Assumptions marked [A] in the code: autosave every 120 s, a first scene of 10 s, image limits of 256 MB and 16,384 px, and the quit prompt's 10-second liveness check.

## 5. Security controls added

Details in [SECURITY.md](06-quality/SECURITY.md) §3, M1 note.
- File grants are bound to window, kind and purpose; single-use grants are consumed.
- D2 calls need ownership and valid grants; project delete (D3) needs main's native confirmation, which names the folder.
- Main accepts only linked paths it chose itself or read from disk.
- `ms-media:` serves only assets of an open project, copied files only by their real path inside the project, and only real images of the recorded type. Symlinked `assets/` folders are never written to, served from or purged.
- The lock file is created exclusively.
- Requests outside the app's schemes are cancelled and logged by origin; WebRTC is limited to proxied UDP.

## 6. Test evidence

Run on macOS (Darwin 27.0.0, Apple silicon), Electron 45.7.0, 2026-12-12, at commit `73d7233`:

| Command | Result |
|---|---|
| `pnpm -C app check` (four `tsc` projects, import rules, Vitest unit and dom) | Pass: import rules 60 files, 0 problems; 271 tests passed |
| `pnpm -C app build` | Pass |
| `pnpm -C app test:e2e` | Pass: 4 files, 29 tests |
| Kill test, converted demo project (about 24 KB), run 1 | 50 kills, 0 problems, 475 saves seen |
| Kill test, run 2 | 50 kills, 0 problems, 605 saves seen |
| Kill test, run 3 (inside the gate evidence run) | 50 kills, 0 problems, 600 saves seen |
| `python3 design/tools/verify/verify_package.py --no-write` | 13 of 13 checks pass |
| `python3 tools/docs/check_docs.py` | 0 problems |

The end-to-end tests drive the built app: create, import with a per-file summary, save, quit and reopen, the quit prompt's Cancel, Save and Don't save, recovery after a forced kill (with a stale lock), a crashed page, a hung page, and no request outside the app's schemes.

The first version of the kill test found a real fault: a kill during the backup copy left a partial `project.json.bak` (1 of 50 kills). The backup is now written to a temporary file and renamed. Its limits: SIGKILL only (no power loss), and kills during `project.json` saves only, not during import, Save As or rename.

Per-task evidence: `docs/05-development/evidence/DEV-041.json` to `DEV-070.json`.

## 7. Review findings and what was done

**Architecture (system-architect agent):**
- *Undo after a save could restore an asset whose file was deleted*: fixed by DEC-041, with tests.
- *A save could delete a pending recovery offer; rename hid it*: Save and autosave now wait for the answer; rename moves the snapshot with the folder; tests.
- *A project opened during its delete window could be trashed*: opening cancels the delete and the delete re-checks; test.
- *Size cap only at parse*: save and snapshot now refuse a document over 10 MB; test.
- *Relink overwrote the old file*: it now writes a new file.
- *History depth 200 conflicted with DD-13*: now 100.
- *A toast's Undo undid the latest command*: it now undoes only its own.
- Open for M2: history entries need a `mergeKey` before timeline drags; Save As copies media with `cp` into the new folder.

**Security (security-reviewer agent):**
- HIGH *symlinked `assets/images` could make a save delete outside files*: fixed, with a test.
- MEDIUM *symlinked folders and swapped files in media serving*: real-path check and image check, with tests.
- MEDIUM *linked paths read from a crafted `project.json` are trusted*: mitigated: only real images of the recorded type are served. Still open (§9).
- MEDIUM *WebRTC bypasses the request filter*: partly fixed (§9).
- LOW items fixed: recovery bound to its folder, delete re-check, the folder name in the dialog, exclusive lock.
- LOW still open: a page that stays responsive but never answers the quit prompt keeps the window open; the user can force-quit.

**UI (ui-ux-reviewer agent):**
- Fixed: keyboard menus (focus in, arrows, Esc, click outside), toasts that pause on hover and focus, one live region for toasts, named colour swatches, field labels, no closing while a project is being created, plain wording without spec IDs, an empty state for a Library search, Retry for the recent list, "Recycle Bin" on Windows, motion-safe spinner.
- Needs the owner (§10): the reduced Home and Library layouts.
- Open: radio groups without arrow keys, no Ctrl+Z for a project delete on Home, Delete enabled while an asset is in use (it refuses with a message), Esc in the New project dialog discards typed input, recent-list states for unreadable and newer-version projects.

**QA (qa-engineer agent):** added the header save-state test, the recovery-age check (PROJ-04 AC2), a static no-network-code test (MODEL-04 AC2) and the kill test on the demo-size project. Still not covered: the Windows-only skips (read-only folder), the real trash, an AI scenario for MODEL-04 AC1 (no AI feature exists).

## 8. Known limitations

- macOS only. Windows was not run (B-05).
- No drag and drop for import: it would need file paths in the renderer.
- Thumbnails are full images served by `ms-media:`; no thumbnail cache.
- The availability of linked files is checked at open and after relink only.
- Unused copied files stay on disk until the project closes.

## 9. Remaining risks

- **Crafted projects with linked paths** can make the app read any image file the user can read and report whether a path exists. Options for later: ask before serving linked paths outside the project folder.
- **WebRTC over TCP** is not blocked; a script injected into the page could still reach a peer over TCP. Not verified by a test.
- **Parallel work in the same folder.** During M1 another session started the Khmer voice deviation (DEC-039) in the same working folder and created `feat/req-09-khmer-tts` from an M1 commit. Two M1 commits were made while that branch was checked out; the M1 branch was then fast-forwarded to them, and M1 continued in its own worktree. That branch also contains those two M1 commits.

## 10. Owner decisions needed

1. **Approve M1** for merging, after reviewing the pull request.
2. **Q-02 timing (DEC-041):** unused copied files are removed when the project closes, not at each save, because Undo can still reach them after a save. Recommended: approve.
3. **Reduced Home and Library layouts.** Compared with `01-home.png` and `03-library.png`, M1 leaves out project thumbnails and favourites, filter chips, sort and the grid/list toggle, the "Jump into a workspace" row, the Library's workflow bar, tags, folders and favourites, drop-to-import, and the "Step 1 of 9" header of the New project dialog. Recommended: record a design decision in `design/docs/` that these arrive with their features (sort and filters in a later milestone, the workflow with SYS-08), rather than building placeholders now.
4. **DEC-040:** the interface deviations in §4. Recommended: approve as PROPOSED until DEV-048.

**Owner response (2026-12-13).** "Approve M1 and all four decisions as recommended"; the owner merges the pull request. Recorded as: DEV-041 to DEV-045, DEV-050 and the DEV-070 subset COMPLETED; notes on DEC-040 and DEC-041 (both still PROPOSED); design decision DD-14.

## 11. Next milestone

M2 starts only when the owner approves. Before timeline editing, history entries need a `mergeKey` (PROJECT_SCHEMA §7.24).

## Change history

| Date | Change |
|---|---|
| 2026-12-12 | Created at the end of M1 |
| 2026-12-13 | Owner approval recorded in §10 |
