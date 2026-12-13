# Plan · M1 Projects and Assets (DEV-041 to DEV-045, DEV-050, DEV-070 subset)

- **Status:** APPROVED by the owner, 2026-12-12 ("Approve M1 as recommended": option B, Immer, DQ-07 and Q-02 as proposed, WebP thumbnails in the renderer, commits on this branch); implementation done; [M1 report](../../M1_PROJECTS_ASSETS_REPORT.md) approved by the owner, 2026-12-13 · **Date:** 2026-12-12 · **Branch:** `feat/req-10-projects-assets` (from `main` at `0638e3d`)
- **Records:** [DEV-041](DEV-041.md), [DEV-042](DEV-042.md), [DEV-043](DEV-043.md), [DEV-044](DEV-044.md), [DEV-045](DEV-045.md), [DEV-050](DEV-050.md), [DEV-070](DEV-070.md).
- **Brief:** the Phase 9 brief gives M1 one line: "Create projects, save/load, shared state, import images and manage assets" (`Prompt 9.md`, Prompt 9.1). There is no detailed 9.1 prompt in the repository, so this plan takes its scope from TASKS.md §5 and ROADMAP §4 and §6.
- **Context loaded:**
  - ROADMAP §4 to §6; TASKS.md §5.
  - FEATURES §2, §3 and §8: PROJ-01 to PROJ-05, ASSET-01 to ASSET-03, with their criteria.
  - REQ-10 (`design/docs/PRODUCTION_HANDOFF_REQUIREMENTS.md:229`).
  - PROJECT_SCHEMA §3, §7, §9 to §12, §14 and §15.
  - IPC_SPEC §5 to §7, §11 and §14.
  - DATABASE_SCHEMA §4, §5.2 and §5.6; ASSET_ENGINE §1 and §8.
  - SCREEN_SPECIFICATIONS SCR-01 and SCR-03; DESIGN_DECISIONS DD-06 and DD-12.
  - The [M0 report](../../M0_PRODUCTION_FOUNDATION_REPORT.md) §32.
  - Every decision is PROPOSED (owner decision 10). This plan builds on the recorded proposals: ticks (DEC-013), keyed maps (DEC-014), atomic saves (DEC-017) and JSON stores (DEC-018).

## Readiness

**READY WITH CONDITIONS.**
- M0 is approved and merged. DEV-040 is Done.
- The folder suffix (`.msproj`) and the recovery location (app data) were decided on 2026-12-12 (DEV-035).
- DD-06 (copy by default) and DD-12 (16–7680 × 16–4320 px) are decided.
- The open items are the owner questions under "Needs approval".

## Conflicts found (not resolved here)

1. **MS-03 cannot start under the harness.**
   - The brief's M1 includes MS-03 (PROJ-02, PROJ-04, PROJ-05, ASSET-02, ASSET-03).
   - DEV-070 depends on DEV-051, the MS-01 exit, and DEV-051 depends on DEV-049, the FFmpeg export, which is M4.
   - `validate_task.py` therefore refuses DEV-070 work in M1 unless the owner waives DEV-051 for the subset (option B below).
2. **Audio import (ASSET-02) needs audio decoding for duration and waveform peaks.** That belongs with the audio work in M4 (MS-05). **Proposal:** move ASSET-02 to M4.
3. **WebP thumbnails.**
   - ASSET_ENGINE §1 lists PNG, JPEG and WebP as Must.
   - Electron's `nativeImage` supports only PNG and JPEG on all platforms (Electron docs, `docs/api/native-image.md`, "Supported Formats", accessed 2026-12-12 through Context7).
   - **Proposal:** main reads the size from the file header (PNG, JPEG and WebP, with no new package). The renderer decodes the image through the `ms-media:` scheme and draws the thumbnail. No image library is installed.
4. **Deleting a project: confirm, or Undo?**
   - PROJ-02 AC3 asks for the Recycle Bin and Undo.
   - IPC_SPEC lists `project:delete` as D3, and SR-15 requires a native confirmation in main for D3.
   - DQ-07 (confirm or Undo) is still open.
   - `shell.trashItem` moves a file to the trash but has no restore call (Electron docs, `docs/api/shell.md`, accessed 2026-12-12). Undo therefore has to delay the move until the Undo toast closes.
   - **Proposal:** a native confirmation, then a delayed move to the trash with Undo while the toast is open. This meets SR-15 and AC3.
5. **The editor is not built until M2.**
   - The save state is shown in the AppHeader (PROJ-01 AC4).
   - PROJ-03 AC1 (every entity survives save and reopen) is tested by round-tripping the converted seed fixture, because no screen edits layers, keyframes or clips yet. The UI part is PARTIAL until M2 and M3.

## Scope options

| Option | M1 contains | Harness |
|---|---|---|
| **A** | MS-01 persistence only: DEV-041 (project schema), DEV-042 (grants, dialogs), DEV-043 (store, undo), DEV-044 (create, save, open), DEV-045 (image import), DEV-050 (local-only test) | Works as is |
| **B (recommended)** | A, plus the DEV-070 subset: Recent projects with rename, duplicate and delete (PROJ-02), autosave and recovery (PROJ-04), relink (PROJ-05 AC1 and AC2), and organizing assets (ASSET-03, except "add to scene", which waits for M2) | Owner waives DEV-051 as a dependency of DEV-070 for this subset, as was done for DEV-030 in M0 |
| C | B, but the harness learns milestone bundles | A harness change: not recommended now |

Option B matches the brief's M1 ("manage assets") and leaves export (DEV-046 to DEV-049) for M2 to M4.

## Steps (option B)

1. **DEV-041.** Project schema version 1, MVP subset (PROJECT_SCHEMA §7, §9 and §15) in zod, including the §15 path rules and the empty collections. The seed converter (ARC-33) turns the design fixture into the MVP subset. The 41 single-rule mutations from `experiments/contracts/` are restated as production tests, not copied (DEC-038).
2. **DEV-042.** File grants (IPC_SPEC §6) and the D2 policy; `dialogs:openProject`, `dialogs:openFiles` and `dialogs:chooseFolder` (IPC-50 to IPC-52).
3. **DEV-043.** A Zustand project store with Immer patches; undo and redo; the revision counter (ARC-04).
4. **DEV-044.**
   - `writeFileAtomic` (DATABASE_SCHEMA §4.1, with the §15 `.bak` order) and the `.msproj-lock` lock.
   - Create, Open, Save, Save As and Close (IPC-10 to IPC-14); `project:saveState` (IPC-80) drives the header indicator.
   - The New project dialog on Home, with validation (PROJ-01 AC2 and AC3, using DD-12); Ctrl+S and Ctrl+O.
   - The quit guard (IPC-86).
5. **DEV-045.**
   - Image import (IPC-20), copying by default (DD-06), confined to `assets/` (SR-40, SR-41).
   - The `ms-media:` scheme (IPC_SPEC §11) added to the CSP.
   - Header checks for PNG, JPEG and WebP; thumbnails in `cache/thumbs/`.
   - A Library screen (SCR-03) with the Assets tab, and a per-file success and failure summary.
6. **DEV-050.** Requests outside the app's own schemes are blocked and logged. A test confirms that no outbound request is made during the M1 checks.
7. **DEV-070 subset.**
   - **Recent projects:** `recent.json` (DATABASE_SCHEMA §5.2); a list on Home with missing entries and Locate; rename, duplicate and delete (step 4 of the conflicts).
   - **Autosave and recovery:** recovery snapshots (IPC-15 to IPC-17), with a recovery offer at launch.
   - **Missing media and relink:** missing-media detection and relink (IPC-21, IPC-85).
   - **Assets:** rename, replace within the same media family, and delete with Undo (ASSET-03 AC1 to AC3).

The work is committed in small commits after each step, on this branch only.

## Not in M1

- ASSET-02 (audio): M4.
- The canvas, layers and evaluator (DEV-046): M2.
- Transport (DEV-047): M3.
- Task service (DEV-048): M1 uses a thin import progress report and DEV-048 builds the full service.
- Export (DEV-049): M4.
- PROJ-05 AC3 (export pre-flight): M4.
- "Add to scene" (ASSET-03): M2.
- Windows (B-05), packaging, linter.

## Files to change

- **`app/src/shared/schema/`:** project, settings, grants, recent, assets and channel additions.
- **`app/src/main/`:**
  - `project/` (service, lock, recovery);
  - `storage/` (`writeFileAtomic`, JSON stores);
  - `assets/` (import, header checks, relink);
  - `media/` (the `ms-media:` protocol);
  - `dialogs.ts`;
  - router grants;
  - CSP.
- **`app/src/preload/`:** new `msApi` namespaces.
- **`app/src/renderer/`:**
  - the project store;
  - Home (New project dialog, recent list);
  - the Library screen;
  - the AppHeader save state;
  - toasts for Undo.
- **`app/test/`:**
  - unit and integration tests;
  - the e2e flow: create, save, quit, reopen; import; recovery after a forced kill.
- **Docs:** the task records, evidence, TASKS.md, the M1 report, SECURITY §3 (CSP), DEPENDENCIES (Immer), and DEVELOPMENT_ENVIRONMENT §10 if commands change.

## Dependencies to install

| Package | Version | Why | Status |
|---|---|---|---|
| immer | 11.2.14 (DEPENDENCIES row T-18) | Patches for undo (DEV-043) | Approved for the experiments only; **needs approval for `app/`** |

Nothing else. Dialogs, trash, thumbnails and the scheme use Electron and Node built-ins.

## Risks

- **The 50 forced kills (DEV-044).** A test process saves in a loop while it is killed 50 times. After each kill, `project.json` must parse and validate, or open from `.bak`. A run needs about a minute.
- **The trash on CI or in a sandbox** may be unavailable. The tests use a temporary folder and stub the trash call where the real one cannot run, and the report says which.
- **Windows** paths, reserved names and rename atomicity (AA-07) are tested by unit tests only until B-05.
- **The scope is large:** 7 tasks. Each step is committed separately, so a stop leaves a working app.

## Verification

| Check | Command |
|---|---|
| Type check, import rules, unit and component tests | `pnpm -C app check` |
| Build and desktop tests (save, reopen, import, recovery, 50 kills) | `pnpm -C app build && pnpm -C app test:e2e` |
| Dependencies | `pnpm -C app audit` |
| Task records and completion | `validate_task.py` on each record; `check_completion.py` |
| Docs and design baseline | `python3 tools/docs/check_docs.py`; `python design/tools/verify/verify_package.py --no-write` |

## Needs approval

1. **Scope option B**, with the DEV-051 waiver for the DEV-070 subset, and ASSET-02 moved to M4.
2. **Installing Immer 11.2.14** into `app/`.
3. **DQ-07:** a native confirmation, then Undo while the toast is open (conflict 4).
4. **IPC_SPEC Q-02:** a removed asset's file is deleted at the next save (the proposal).
5. **WebP thumbnails drawn in the renderer,** with no image package (conflict 3).
6. **The branch** `feat/req-10-projects-assets`, with commits after each step, and a push and pull request when M1 is ready for review.

Carried from M0: the Home visual sign-off is still pending, and the 58 px AppHeader decision is not yet recorded in `design/docs/`.

## Change history

| Date | Change |
|---|---|
| 2026-12-12 | Created (M1, Stage A) |
| 2026-12-12 | Approved by the owner as recommended |
| 2026-12-12 | Implementation done; M1 report written |
| 2026-12-13 | Owner approved M1; status updated |
