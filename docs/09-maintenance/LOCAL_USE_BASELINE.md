# Local-use baseline

The reference state of MotionStudio AI for Phase 11 (maintenance): what the app is today, what was checked, and what is not known. Written for the project owner, who decides what counts as the baseline when a defect is investigated.

- **Status:** DRAFT, for the owner's approval · **Date:** 2026-12-20 · **Phase 11, Stage 11.1** (scope: Phase 11-lite, approved by the owner on 2026-12-20)
- **Source checked:** commit `4205b3e866b9e94ce4f3009869fcd742ffba7a34` (`main` = `origin/main`, working tree clean), on the owner's Mac
- **Related:** [RELEASE_TESTING_READINESS_REPORT.md](../RELEASE_TESTING_READINESS_REPORT.md) · [DEPLOYMENT.md](../07-operations/DEPLOYMENT.md) §15 to §16 · [KNOWN_ISSUES.md](../08-decisions/KNOWN_ISSUES.md) · [TASKS.md](../05-development/TASKS.md)

## 1. Classification

**NOT READY for maintenance of a release, because no release exists.** The accurate label for the project is **local-use baseline, no release**.

- Phase 10 (testing and release) did not run. The readiness check rates Phase 9 NOT READY ([report](../RELEASE_TESTING_READINESS_REPORT.md) §1), and no document supersedes it.
- The owner uses the app only on their own Mac, with no release (2026-12-19): Windows, signing, notarization, the Apple account, the legal review and source hosting are no longer planned ([TASKS.md](../05-development/TASKS.md), DEV-150, DEV-033, DEV-034).
- There is therefore no release tag, no release artifact, no `RELEASE_READINESS_REPORT.md`, and no user feedback. None is invented here.

Phase 11-lite uses this baseline in place of a production baseline. If the owner later decides to release, this document is replaced by a release baseline.

## 2. The baseline

| Item | Value | Status | Source |
|---|---|---|---|
| Application name and version | MotionStudio AI, `0.1.0` | VERIFIED | `app/package.json` |
| Source commit | `4205b3e866b9e94ce4f3009869fcd742ffba7a34` | VERIFIED | `git rev-parse HEAD`, 2026-12-20 |
| Release tag | None. The only tag is `design-v2-baseline` | VERIFIED | `git tag -l` |
| Supported platform | macOS on Apple silicon (arm64), local use only | VERIFIED (owner decision) | CLAUDE.md; TASKS.md DEV-150 |
| Windows | Not supported; B-05 never named; no install test | VERIFIED | TASKS.md DEV-150 |
| Linux | Not in the MVP | VERIFIED | MVP_SCOPE; readiness report §4.11 |
| Reference machine | Apple M3 Pro, 19,327,352,832 bytes of memory (18 GiB), macOS 27.0.1, Node 24.13.1 | VERIFIED | `sysctl`, `sw_vers`, `node --version`, 2026-12-20. Not a named hardware tier |
| Project file schema | `schemaVersion` 1 | VERIFIED | `app/src/shared/schema/project.ts:6` |
| Settings file schema | `schemaVersion` 2 (a version 1 file migrates on read) | VERIFIED | `app/src/shared/schema/settings.ts:10,57-58` |
| History stores (recent projects and similar) | `schemaVersion` 1 | VERIFIED | `app/src/main/storage/history.ts:35,73` |
| IPC contract version | 1 | VERIFIED | `app/src/shared/schema/version.ts:2` |
| Database schema | None: the MVP has no database | VERIFIED | [DATABASE_SCHEMA.md](../03-architecture/DATABASE_SCHEMA.md) |
| AI models and runtimes | None ship: no LLM, no model files, no sidecar, no Python runtime | VERIFIED | CLAUDE.md; MVP_SCOPE |
| FFmpeg | Self-built minimal LGPL FFmpeg 9.1, bundled in the macOS build. Source archive SHA-256 `1a4d394a…8de2433` (full value in DEV-033.md:103). Legal review not done; local use only | TESTED on this Mac, 2026-12-19 | [DEV-033.md](../05-development/tasks/DEV-033.md); DEPLOYMENT §16 |
| Dependency lockfile | `app/pnpm-lock.yaml`, SHA-256 `bc82db47c197be515b69289e3940cf81271f08c76dec678d8cee4aab9570d104` | VERIFIED | `shasum -a 256`, 2026-12-20 |
| Runtime dependencies | `@fontsource/inter` 5.3.1, `@fontsource/noto-sans-khmer` 5.3.1, `@fontsource/noto-sans-kr` 5.3.2, `immer` 11.2.14, `lucide-react` 1.90.0, `pixi.js` 8.23.0, `react` 19.3.1, `react-dom` 19.3.1, `react-router` 8.5.4, `zod` 4.6.7, `zustand` 5.1.0 | VERIFIED | `app/package.json` |
| Build and test tools | Electron 45.7.0, electron-builder 26.18.0, electron-vite 6.0.0, Vite 8.4.2, TypeScript 6.0.3, Vitest 5.1.2, Playwright 1.66.0, Tailwind CSS 4.3.5 | VERIFIED | `app/package.json` (exact versions) |

### 2.1 The one build artifact

| Item | Value |
|---|---|
| File | `MotionStudio-AI-0.1.0-arm64-unsigned.dmg` in `app/release/` (git-ignored, so it is not in the repository) |
| Size | 133,073,520 bytes |
| SHA-256 | `ba38448a06058a698b3b3b4225f4ce683b0c320d15f5b3126ea9c8dcdf319b95` |
| File time | 2026-12-19 21:52 (local time) |
| Signing | Ad-hoc only, no Team ID; Gatekeeper rejects it (`spctl`), as expected (DEPLOYMENT §15 to §16) |
| Entitlements | The internal-alpha profile, including `disable-library-validation` (DEPLOYMENT §15.1). Not the release profile |
| Last packaged smoke test | 16 passed, 0 failed, 1 skipped (S4, the screenshot), 2026-12-19, on this Mac (DEPLOYMENT §15.1) |

**The DMG is not built from `4205b3e`.** Its file time is after `2a2bd5d` (2026-12-19 20:48) and before `fc79bf8` (2026-12-20 01:00). Two later commits changed code under `app/src/`: `37a1d6e` (Cmd-only shortcuts on macOS) and `4205b3e` (the New project dialog). The DMG does not contain them. Which commit the DMG was built from, and whether it held uncommitted changes, is **NOT VERIFIED**: the artifact records no commit. A defect found in the installed app must be reproduced against a build of a named commit, not assumed to match `main`.

## 3. Checks run for this baseline (2026-12-20, `4205b3e`, macOS arm64)

| Check | Command (from `app/` unless noted) | Result |
|---|---|---|
| Type check, 4 projects | `tsc -p tsconfig.shared.json`, `tsconfig.node.json`, `tsconfig.web.json`, `tsconfig.e2e.json`, each `--noEmit` | Exit 0 on each |
| Import rules | `node scripts/check-imports.mjs` | 188 files checked, 0 problems |
| Unit and component tests | `node node_modules/vitest/vitest.mjs run --project unit --project dom` | 66 files, 926 passed, 0 failed, 0 skipped |
| Docs (repository root) | `python3 tools/docs/check_docs.py` | 186 files, 2029 relative links, 0 problems before this document was added. Final run with it and the index change: 187 files, 2046 relative links, 0 problems |
| IDs and index (root) | `python3 scripts/harness/check_ids.py`, `check_index.py` | No duplicate IDs in 6 registries; the index listed 97 documents before this document and 98 after, all existing, none unlisted |
| Design baseline (root) | `python3 design/tools/verify/verify_package.py --no-write` | 13 of 13 checks pass (13 lines read `pass`, none read `fail`); exit 0 |

## 4. Not verified

- **End-to-end tests** (`--project e2e`) and a fresh build on `4205b3e`. They open the app window, and the owner has not yet approved running them for Phase 11. The last records are in [DEV-065.md](../05-development/tasks/DEV-065.md) and [DEPLOYMENT.md](../07-operations/DEPLOYMENT.md) §15.1.
- **The dependency audit.** Not run. On this Mac `pnpm` is a Corepack shim (corrected 2026-12-20; this line first said pnpm was not installed, which was true of the Windows PC only), and running it needs the owner's approval ([SECURITY_AND_DEPENDENCIES.md](SECURITY_AND_DEPENDENCIES.md) §8). The last audit found 0 advisories in 25 production packages ([DEV-151.md](../05-development/tasks/DEV-151.md), 2026-12-16); it is stale.
- **The packaged build of `4205b3e`:** whether it starts, its fuses and its entitlements.
- **The MET\* criteria** (accepted as provisionally met, no per-criterion record) and the screens against `design/screenshots/` ([readiness report](../RELEASE_TESTING_READINESS_REPORT.md) §7).
- **Hardware performance:** no tier is named and no benchmark script exists. This Mac is not a tier.
- **Windows behaviour:** every Windows-only check stays open and is not planned.

## 5. Known limitations carried into maintenance

These are pointers, not copies. The counts of open items come from the linked pages.

- **Defects and limits:** [KNOWN_ISSUES.md](../08-decisions/KNOWN_ISSUES.md), KI-01 to KI-34. KI-01 to KI-24 date from Phase 5 to Phase 8 and some are overtaken. KI-25 to KI-34 were found with the app built.
- **Open Must criteria and conditions:** [readiness report](../RELEASE_TESTING_READINESS_REPORT.md) §4.2, §5 and §8, and the milestone reports MG-1 and MG-2. Strict count at 2026-12-16: 8 Must features fully met (12 if MET\* counts); later work (MG-1, MG-2, DEV-065, DEV-161, DEV-162) has not been re-counted.
- **Security items:** [SECURITY.md](../06-quality/SECURITY.md) §14 and §17. Items that apply only to a release (SR-48, SR-51, SR-38 for a release) are not planned.
- **Decisions:** all 46 entries in the [decision log](../08-decisions/DECISION_LOG.md) are PROPOSED (counted by `grep` on 2026-12-16; not re-counted).

## 6. How the baseline is kept

- **No tag is created.** A tag is outward-facing, and the repository is public. Whether to tag `4205b3e` as a local baseline is the owner's decision.
- **The commit is the record.** History is protected: no force-push, no rewrite, no deleted branches or tags (CLAUDE.md). Investigate a regression with `git log` and `git bisect` between a known good commit and the current one.
- **The DMG is not in git.** The checksum above identifies it. If the owner wants the artifact kept for regression work, they should keep a copy outside the repository; nothing here does that for them.
- **When the baseline changes** (a new commit the owner accepts as the reference, or a rebuilt DMG), add a row to the change history and update §2 and §3. Never edit an earlier row.

## 7. Decisions and approvals

- **Approved by the owner (2026-12-20):** Phase 11-lite and this document.
- **Not yet asked or not approved:**
  - a git tag for the baseline;
  - installing pnpm or `gh`, and running the dependency audit;
  - running the e2e suite and the packaged smoke test;
  - building the diagnostic export in the app;
  - untracking the three `Prompt *.md` files in the repository root;
  - committing and pushing this document.

## Change history

| Date | Change |
|---|---|
| 2026-12-20 | Created for Phase 11, Stage 11.1: the local-use baseline at `4205b3e`, the one build artifact and the checks run today |
| 2026-12-20 | §4 corrected: pnpm is a Corepack shim on this Mac, not absent; the audit is still not run |
