# Security and dependency maintenance

How the app's security controls and its dependencies are reviewed and updated while it is in local use. Written for the project owner, who approves every dependency change, and for the Claude Code sessions that run the review.

- **Status:** DRAFT, for the owner's approval · **Date:** 2026-12-20 · **Phase 11, Stage 11.5** (Phase 11-lite)
- **Related:** [SECURITY.md](../06-quality/SECURITY.md) (the controls, SR-xx) · [DEPENDENCIES.md](../05-development/DEPENDENCIES.md) · [LICENSES.md](../06-quality/LICENSES.md) · [ISSUE_MANAGEMENT.md](ISSUE_MANAGEMENT.md) · [LOCAL_USE_BASELINE.md](LOCAL_USE_BASELINE.md) · [DEV-151.md](../05-development/tasks/DEV-151.md) (the last audit)

## 1. Result

- **No vulnerability is confirmed in a shipped package.** The last audit (2026-12-16) found 0 advisories in the 25 production packages. It also found 26 advisories in build tools (§5). **No audit ran in this stage**, so that result is four days old; the advisory databases may have changed since.
- **The audited dependency set has not changed.** `app/pnpm-lock.yaml` is identical between commit `3a42252` (2026-12-16) and `HEAD`; `app/package.json` gained only one script line (`package:mac`). So re-running the audit would show the same packages against newer advisories.
- **The controls in SECURITY.md that matter for local use hold in the code and tests** (§4), as read today. They were not re-tested in a running packaged app.
- **To do now, needs your approval:** run `pnpm audit --prod` and `pnpm audit` (§7). I did not run them (§8).

## 2. What is at risk in local use

The app is used by one person on one Mac. It loads no remote content and makes no network request (a filter cancels any). That narrows the realistic threats to:

1. **A hostile file the owner opens:** a project file, an imported image or audio file, a linked path (SECURITY §5; SR-14, SR-16, SR-49).
2. **The build chain:** a malicious or vulnerable package run at install or build time on the owner's Mac (SR-38, §5 below).
3. **An exploit in the renderer** through content the app displays (Electron and Chromium advisories). The attack surface is small because the app loads no remote page, but the Electron version must stay supported (SR-10).
4. **Local file access by the main process** through a bad path or a swapped folder (SR-22, SR-49; KI-33).
5. **Secrets and personal data in a public repository** (SECURITY §9; G5 gate).

Release-only risks (signing, notarization, update channel) are not planned and are out of this document.

## 3. Dependency inventory

Read from `app/package.json` on 2026-12-20. Every version is exact (no `^`, `~` or range), checked by script. The lockfile has 474 package entries in total (counted from `app/pnpm-lock.yaml`), most of them build and test tools. The shipped app bundles the renderer code into `out/`; its `app.asar` holds `out/`, `package.json` and `zod` ([DEPLOYMENT.md](../07-operations/DEPLOYMENT.md) §14).

| Group | Packages (exact version) | Why it matters |
|---|---|---|
| Runtime, main process | `zod` 4.6.7 | Parses every IPC payload and the project file. A flaw here weakens SR-14 |
| Runtime, renderer (bundled) | `react` 19.3.1, `react-dom` 19.3.1, `react-router` 8.5.4, `zustand` 5.1.0, `immer` 11.2.14, `pixi.js` 8.23.0, `lucide-react` 1.90.0 | Run in the sandboxed renderer. `pixi.js` pulls in further packages (`earcut`, `tiny-lru`) |
| Runtime, fonts | `@fontsource/inter` 5.3.1, `@fontsource/noto-sans-khmer` 5.3.1, `@fontsource/noto-sans-kr` 5.3.2 | Bundled font files; licence notices ([LICENSES.md](../06-quality/LICENSES.md)) |
| The shell | `electron` 45.7.0 | The highest-impact dependency (§6) |
| Build and package | `electron-builder` 26.18.0, `electron-vite` 6.0.0, `vite` 8.4.2, `@vitejs/plugin-react` 6.3.1, `tailwindcss` 4.3.5, `@tailwindcss/vite` 4.3.5, `typescript` 6.0.3 | Run on the owner's Mac. Not in the shipped app, but 26 audit advisories sit here (§5) |
| Test | `vitest` 5.1.2, `playwright` 1.66.0, `jsdom` 31.2.0, `@testing-library/dom` 10.4.2, `@testing-library/react` 16.3.3, `@types/*` | Run on the owner's Mac |
| Binary, not from npm | FFmpeg 9.1, self-built, bundled in the Mac DMG | §6 |

**Install scripts.** `app/pnpm-workspace.yaml` lets only `electron` and `esbuild` run install scripts (`allowBuilds`); `electron-winstaller` is off. A new package that needs an install script is a security decision for the owner.

## 4. Controls re-read today

Read in the code on 2026-12-20 at `HEAD`. The unit and dom tests passed on 2026-12-20 (926 passed; [baseline](LOCAL_USE_BASELINE.md) §3). "Read" is not "tested in a running packaged app".

| Control | SR | Where | Tests that cover it |
|---|---|---|---|
| Context isolation, sandbox, no Node integration, web security on, no `<webview>`; a window created with different settings is closed | SR-01, SR-02, SR-03 | `app/src/main/windows.ts:20-27,92-94` | `test/unit/windows.test.ts` |
| One typed API from the preload, nothing else | SR-09 | `app/src/preload/index.ts` (one `exposeInMainWorld`) | `test/unit/preload.test.ts` |
| Sender check, strict schemas, rate limit on every channel | SR-12, SR-14, SR-17 | `app/src/main/ipc/router.ts` | `test/unit/router.test.ts`, `contracts.test.ts` |
| Navigation and new windows blocked; permissions denied | SR-04, SR-05, SR-07 | `app/src/main/index.ts:123-125,153-155`; `windows.ts` | `test/unit/windows.test.ts`, `e2e/launch.e2e.test.ts` |
| Pages from a custom protocol, not `file://` | SR-08 | `app/src/main/protocol.ts` | `test/unit/protocol.test.ts` |
| Debugging and sandbox-weakening switches refused in a packaged build | §14 item 8 | `app/src/main/switches.ts`, `startupGuard.ts` | `test/unit/switches.test.ts`; the packaged smoke test (S6) |
| FFmpeg runs with a protocol whitelist and `file:`-prefixed paths | SR-45 | `app/src/main/export/ffmpegArgs.ts` | `test/unit/exportEncode.test.ts` |
| No outbound request; blocked ones logged | SR-32 | `app/src/main/network.ts` | `test/unit/network.test.ts` |
| Fuses: `runAsNode` off, Node options off, cookie encryption on, asar integrity on, only load from asar, no extra file-protocol privileges | SR-11 | `app/electron-builder.yml:36-43` | Read back from the built app on 2026-12-19, not on a later build ([DEPLOYMENT.md](../07-operations/DEPLOYMENT.md) §15) |
| Linked paths need a grant on this machine | SR-49 | `app/src/main/grants.ts`, `project/service.ts` | `test/unit/linkGrants.test.ts` (DEV-065) |
| Import rules, including `child_process` only in the supervisor module | SR-52 | `app/scripts/check-imports.mjs` | 188 files, 0 problems today |
| Log redaction of home, user and host | SR-35 | `app/src/main/log.ts:14-21` | `test/unit/log.test.ts`. Narrower than the design ([DIAGNOSTICS_GUIDE.md](DIAGNOSTICS_GUIDE.md) gap 7) |

`shell.openExternal` is reached through one handler with a fixed table (`app/src/main/ipc/handlers.ts:128` and the comment at `:366`); the table's contents were not re-read.

## 5. Open items that still matter in local use

Taken from the readiness report ([§4.8](../RELEASE_TESTING_READINESS_REPORT.md)), [KNOWN_ISSUES.md](../08-decisions/KNOWN_ISSUES.md) and DEV-151. Release-only items (SR-48 and SR-51, signing and notarization) are not planned and are left out.

| Item | State | Class ([ISSUE_MANAGEMENT.md](ISSUE_MANAGEMENT.md)) |
|---|---|---|
| 26 advisories in build tools, all through `electron-builder` 26.18.0: `tar` 7.5.24 (22: 21 high, 1 moderate; fixed in 8.0.0 or later), `minimatch` (2 moderate), `glob` (1), `semver` (1). They affect the machine that builds, not the app. Whether a later 26.x moves to fixed versions is **NOT VERIFIED** | Open since 2026-12-16 (DEV-151) | S3 as an assessment, for the owner to confirm; not filed |
| SR-43: the bundled `ffmpeg` and `ffprobe` are not hash-checked, and the folder is writable by the user | OPEN | Security, S3 |
| SR-35: path redaction is narrower than the design | OPEN | Security, S3 ([DIAGNOSTICS_GUIDE.md](DIAGNOSTICS_GUIDE.md) gap 7) |
| SR-32: no recorded network capture of a run. The scenario run on 2026-12-19 saw only local sockets and the app's own schemes (`nettop` and in-app observers; [DEPLOYMENT.md](../07-operations/DEPLOYMENT.md) §15.1, a development build) | PARTIAL | Verification |
| SR-19: the project file is read whole before parsing; the design says a worker with a size check | OPEN | Security, S3 |
| KI-33 residual: a swap between the grant check and the read; no header check on the voice reference path | DEFERRED (proposed) | Security, S3 |
| KI-26: `taskkill` by bare name (Windows only) | DEFERRED; Windows not planned | Security, S3 |

The classes above are assessments written for this document. They are **not** in the register ([ISSUE_MANAGEMENT.md](ISSUE_MANAGEMENT.md) §11 covers KI-26 and KI-33); the owner decides which to file.

## 6. Update policy

**Principles.** One cause per change. A security fix is never bundled with a feature. Nothing is updated only because a newer version exists.

1. **Exact versions only.** Keep every version in `package.json` exact. An update changes the number and the lockfile together.
2. **One package or one tightly coupled group per task** (for example `react` with `react-dom`, or `vite` with its plugin). Never "update everything" at once. The harness task has a plan, and you approve it ([MAINTENANCE_AGENT_WORKFLOW.md](MAINTENANCE_AGENT_WORKFLOW.md) §5).
3. **Look before updating.** Read the release notes for breaking changes, the licence, and the package's maintenance status. Use the `tech-research` skill and cite the page and the access date.
4. **Verify after.** Run the type checks, the import rules and the unit and dom tests. Run the e2e suite and the packaged smoke test for the shell, the renderer framework, Pixi and the build tools; both open the app window and need your approval each time ([MAINTENANCE_AGENT_WORKFLOW.md](MAINTENANCE_AGENT_WORKFLOW.md) §5). Run the audit again. Record the real output; a skipped test is not a pass.
5. **New package, new install script, new download:** your approval first (CLAUDE.md).
6. **Licences.** A new or changed shipped package needs its notice. `pnpm notices` regenerates the third-party notices ([LICENSES.md](../06-quality/LICENSES.md) §11); the generated list was last checked on 2026-12-16 and is not shown in the app.
7. **Rollback.** An update that fails is reverted with `git revert` (history is never rewritten; CLAUDE.md). Record why in the register.

**Electron.**
- Stay on a supported major (SR-10). On 2026-12-16 the stable lines were 45, 44 and 43, and 45's planned end of support was 27 April 2027 ([DEV-151.md](../05-development/tasks/DEV-151.md) S6, both sources accessed 2026-12-16). Re-check at every review; the Electron cadence is about 8 weeks per major.
- A major update is its own task: Chromium and Node change with it, the fuses and startup guard must be read back, and the e2e suite and the smoke test must run.
- A security release of the current major is applied as soon as it is verified, ahead of the cadence.

**Build tools.** The 26 advisories in §5 are handled by an `electron-builder` update task. Do not override a transitive package by hand without a plan.

**FFmpeg.** Self-built from a pinned source archive (SHA-256 and PGP signature checked; [DEV-033.md](../05-development/tasks/DEV-033.md)). A new FFmpeg release or security notice is a task: rebuild with `app/scripts/build-ffmpeg-macos.sh`, run the export and encode tests, and record the new archive's hash. How the owner learns of an FFmpeg security release is **not set up**; check [ffmpeg.org](https://ffmpeg.org/security.html) at each review (the page was not read in this stage).

**Models.** None ship; nothing to update. If one is ever added, the model workflow of Prompt 11 §28 applies and needs your approval.

## 7. Review cadence and checklist (proposal)

For one user, I propose a review **every 4 weeks, and at once after** a security advisory for Electron or a shipped package, an Electron major release, or any change to IPC, paths or file parsing.

| # | Step | How | Who |
|---|---|---|---|
| 1 | Dependency audit | `pnpm audit --prod` (shipped) and `pnpm audit` (all); record counts and the packages named | Main session, with your approval to contact the npm registry |
| 2 | Version freshness | Electron stable lines and the end-of-support date; exact versions in `package.json` against the latest of each package | `tech-research` skill, with sources |
| 3 | FFmpeg | The release and security pages | Main session |
| 4 | Controls | Re-run the type checks, import rules, unit and dom tests; re-read §4 | Main session; `security-reviewer` when anything under §4 changed |
| 5 | Open items | Re-read §5 and the register; file new findings per [ISSUE_MANAGEMENT.md](ISSUE_MANAGEMENT.md) | Main session |
| 6 | Privacy | No telemetry, no cloud call, no upload, no hidden paid call: `grep` for network calls in `app/src/main` and `app/src/renderer`, and the network filter test | Main session |
| 7 | Repository | `run_gates.py` (G5: no secrets, baseline untouched) | Main session |
| 8 | Record | A short dated entry under this document's change history | Main session |

**Handling a finding.** Classify it as a Security vulnerability ([ISSUE_MANAGEMENT.md](ISSUE_MANAGEMENT.md) §2 to §4). It counts as S1 or S2 only if the vulnerable code is shipped and reachable; say how you checked. An advisory in a build or test tool is assessed for the build machine and is not downgraded without a written reason. The repository is public: describe the effect in the register, and keep exploit detail out of commit messages and the register until a fix is merged.

## 8. Not verified

- **The audit result today.** `pnpm` here is a Corepack shim (`/usr/local/bin/pnpm` points to Corepack, and a pnpm release is cached under the user's Corepack folder). I did not run it: `pnpm *` is an `ask` rule, the project tells AI sessions to avoid pnpm, an audit sends the package list to the npm registry, and Corepack may download a pnpm release.
- **Whether a later `electron-builder` fixes the 26 build-tool advisories.**
- **Electron's current stable lines** after 2026-12-16.
- **FFmpeg security notices** after the 9.1 build.
- **The `shell.openExternal` allow-list contents** and the fuses on a build newer than 2026-12-19.
- **That the controls in §4 hold in a running packaged app.** The last packaged smoke test was 16 passed, 1 skipped (S4), on 2026-12-19.

## 9. Needs your approval

1. **Run the audit now:** `pnpm audit --prod` and `pnpm audit` in `app/`. It sends package names and versions to the npm registry and installs nothing. Corepack may fetch pnpm if it is not cached.
2. **The cadence** in §7 (4 weeks and on events), or another.
3. **Which §5 items to file** in the register.
4. **Commit and push** this document.

## Change history

| Date | Change |
|---|---|
| 2026-12-20 | Created for Phase 11, Stage 11.5: the threats, the dependency inventory, the controls re-read, open items, the update policy and the review checklist. No audit was run |
