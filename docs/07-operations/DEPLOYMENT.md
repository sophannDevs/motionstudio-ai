# Deployment

How MotionStudio AI is packaged, installed, updated, signed and removed on Windows, where it keeps its files, and how its optional AI runtimes and models arrive.

- **Status:** PROPOSED. Written in Phase 5, Stage H. Nothing has been packaged or installed.
- **Responsible role:** System Architect · **Approver:** project owner · **Date:** 2026-12-11
- **Readers:** the owner, who makes the open decisions in §11; whoever builds the installer and runs the install tests.
- **Related:** [RELEASE_PROCESS.md](RELEASE_PROCESS.md) · [TECH_STACK.md](../03-architecture/TECH_STACK.md) §3, §6 · [DATABASE_SCHEMA.md](../03-architecture/DATABASE_SCHEMA.md) §3 · [MODEL_MANAGEMENT.md](../04-engines/MODEL_MANAGEMENT.md) · [SECURITY.md](../06-quality/SECURITY.md) §14 · PRD NFR-01, NFR-12

## 1. Scope

- **Platform:** Windows 11 x64 (NFR-01) and, since 2026-12-12, macOS on Apple silicon (DEC-032; §13). Linux is not in the MVP ([MVP_SCOPE.md](../01-product/MVP_SCOPE.md) §2).
- **What ships in the installer:** the Electron app, the LGPL FFmpeg build, the bundled fonts, and the third-party notices.
- **What does not ship in the installer:** AI runtimes (Python sidecars, Ollama) and models. They are optional, downloaded only when the user asks, from the in-app catalogue (§7).
- **Verification status:** the facts about Electron paths come from Electron's documentation (E-07, §12). Every packaging and updater behaviour in this document is **NV**: the electron-builder documentation pages could not be read on 2026-12-11 (one returned an empty page, one was not found). They are confirmed in TE-08 and by the install tests (§10) before anything is relied on.

## 2. Packaging

- **Candidate tool:** electron-builder 26 with the NSIS target (DEC-028, PROPOSED; [TECH_STACK.md](../03-architecture/TECH_STACK.md) §3). Electron Forge is the alternative.
- **Unpacked executables:** processes cannot be spawned from inside an ASAR archive ([TECH_STACK.md](../03-architecture/TECH_STACK.md) §3), so `ffmpeg.exe`, `ffprobe.exe` and any other bundled executable are packaged outside it ([API_SPEC.md](../03-architecture/API_SPEC.md) §2).
- **Fuses** are set at package time before signing ([SECURITY.md](../06-quality/SECURITY.md) §14).
- **Size:** the LGPL FFmpeg zip is 79.0 MiB and the bundled fonts about 6.2 MB (computed from TECH_STACK §7 and §8); the installer's total size is measured in TE-08.

## 3. Installation

- **Proposed:** a per-user installation that needs no administrator rights, with a Start-menu shortcut and the option to choose the folder. The installer options that do this, and their defaults, are NV (TE-08).
- **File association:** none in the MVP. Projects are opened from the app (Recent projects, Open).
- **First run:** the app creates its app-data folder (§4) and shows first-run setup if SYS-09 ships; otherwise Home.
- **One instance:** a second launch focuses the running app. Electron's `second-instance` event is emitted in the first instance when a second one starts and requests the single-instance lock (E-07); the exact behaviour is confirmed in TE-08.

## 4. Folders

| Folder | Location (Windows) | Contents | Survives update | Survives uninstall |
|---|---|---|---|---|
| Install folder | Chosen at install (§3) | The app, FFmpeg, fonts, notices | Replaced | Removed |
| App data | Electron's `userData`: by default the `appData` folder (`%APPDATA%`) plus the app's name (E-07) | Settings, recent projects, export history and presets, task history, recovery snapshots, hardware profile, staging; layout in [DATABASE_SCHEMA.md](../03-architecture/DATABASE_SCHEMA.md) §3 | Yes | Yes, unless the user removes it (NFR-12) |
| Logs | Electron's default logs folder, which on Windows is inside `userData` (E-07) | Rotating app logs and per-job logs ([ARCHITECTURE.md](../03-architecture/ARCHITECTURE.md) §10) | Yes | As app data |
| Models and runtimes | `models/` inside app data, as DATABASE_SCHEMA §3 lays out (but see Q-01) | Installed models, their registry, AI runtimes | Yes | Yes, unless the user removes them (NFR-12) |
| Projects | Wherever the user chooses; a default projects folder is a setting | Each project's folder ([PROJECT_SCHEMA.md](../03-architecture/PROJECT_SCHEMA.md) §10), including its recovery data | Not touched | Not touched |

**Large files in `userData`.** Electron's documentation says of `userData`: "it is not recommended to write large files here because some environments may backup this directory to cloud storage" (E-07). Models are several gigabytes each ([TECH_STACK.md](../03-architecture/TECH_STACK.md) §6). This conflicts with DATABASE_SCHEMA §3, which places `models/` and `staging/` (export and sidecar output before verification) inside app data. The proposal is a separate models folder, outside the roaming profile, that the user can move in Settings; the owner decides (Q-01). DATABASE_SCHEMA is not changed until then.

## 5. Updates

- **No automatic update check in the MVP.** The user starts a check from Help or Settings ([ARCHITECTURE.md](../03-architecture/ARCHITECTURE.md) §3; NFR-07). Nothing contacts the network at startup.
- **Channel (PQ-04):** in-app update, or manual download only for the first release. **Recommendation:** manual download for the first public release, with an in-app "check for updates" that opens the release page; in-app installation once signing is in place (§6) and the updater's signature checks are verified (SR-39).
- **What an update keeps:** app data, models and projects (§4). Settings and stores migrate by their `schemaVersion` ([DATABASE_SCHEMA.md](../03-architecture/DATABASE_SCHEMA.md) §7).
- **Rollback:** reinstalling the previous version. A project saved in a newer format is refused by the older app, and the pre-migration backup remains ([RELEASE_PROCESS.md](RELEASE_PROCESS.md) §4).
- **Where releases are published** is PQ-06 ([RELEASE_PROCESS.md](RELEASE_PROCESS.md) §5).

## 6. Code signing

- **The owner decides the route and cost (PQ-05).** [TECH_STACK.md](../03-architecture/TECH_STACK.md) §3 records the options: Azure Artifact Signing (about USD 9.99 a month, with eligibility limits for individuals), OV or EV certificates (both need a hardware token), or Store-distributed MSIX, which Microsoft re-signs. No route gives immediate SmartScreen trust.
- **Before the first public build** the route is decided; internal alpha builds may be unsigned and are labelled so.
- **Signing comes after fuses** are flipped ([SECURITY.md](../06-quality/SECURITY.md) §14).

## 7. Optional runtimes and models

- **Install on demand:** runtimes and models are installed from the in-app catalogue when the user turns on a feature that needs them, with a size, licence and hardware check first ([MODEL_MANAGEMENT.md](../04-engines/MODEL_MANAGEMENT.md) §2 to §5). Editing and export work with none installed (NFR-11).
- **Ollama distribution (PQ-17):** bundle a private instance, install it on demand, or detect the user's own. **Recommendation** ([TECH_STACK.md](../03-architecture/TECH_STACK.md) §13): a private instance on its own port and models folder, installed on demand. The Ollama installer is 2.03 GB and its zip 1.74 GB (TECH_STACK §6.2).
- **The Python runtime (API_SPEC Q-03):** one embedded runtime for all sidecars, or one per family. The versions already split: the sidecars target Python 3.13 or 3.14, but VoxCPM2 needs a version below 3.13 ([TECH_STACK.md](../03-architecture/TECH_STACK.md) §6.1, §6.4). **Recommendation:** one runtime per sidecar family, so a family can pin its own version; TE-06 measures the size and start-up cost.
- **Piper** runs as a separate program with its source offer and notices; whether that keeps the app outside the GPL is PQ-18 ([LICENSES.md](../06-quality/LICENSES.md)).

## 8. Uninstall

- The uninstaller removes the install folder.
- **It keeps app data, models and projects** unless the user chooses to remove them (NFR-12). Whether the installer asks, and its default, is NV (TE-08); the proposal is a checkbox, unticked by default, to remove app data and models too.
- **Settings › Privacy** can remove all local AI data from inside the app before uninstalling ([MODEL_MANAGEMENT.md](../04-engines/MODEL_MANAGEMENT.md) §6).

## 9. Platforms and hardware

- **Windows 11 x64** only (NFR-01). Electron 45 supports Windows 10 and later on x64 and arm64 ([TECH_STACK.md](../03-architecture/TECH_STACK.md) §3), but Windows 10 and arm64 are not tested or supported in the MVP.
- **Both hardware tiers** run every Must feature ([MVP_SCOPE.md](../01-product/MVP_SCOPE.md) §1). AI features depend on the hardware check per model.

## 10. Install tests

Part of the test plan ([TEST_PLAN.md](../06-quality/TEST_PLAN.md), TC-004) and the release checklist ([RELEASE_PROCESS.md](RELEASE_PROCESS.md) §3 item 7). On a clean Windows 11 machine or virtual machine:
1. Install without administrator rights; the app starts and creates its app data.
2. Install a model; create a project.
3. Install the next version over it: settings, recent projects, the model and the project are intact.
4. Uninstall with the default options: the install folder is gone; app data, the model and the project remain.
5. Uninstall with removal chosen: app data and models are gone; the project remains.
6. Check the signature of the installer and the app (once signing exists).

## 11. Open questions

| ID | Question | Recommendation | Owner |
|---|---|---|---|
| Q-01 | Models and staging inside `userData` (DATABASE_SCHEMA §3), or separate folders? Both hold large files: models of several gigabytes, and export output before it is verified | A separate, movable folder outside the roaming profile for models, and staging on the same drive as the destination, because Electron advises against large files in `userData` (E-07) | Owner |
| Q-02 | One Python runtime for all sidecars, or one per family (API_SPEC Q-03)? | One per family | Owner, after TE-06 |
| PQ-04 | Update channel | Manual download for the first release (§5) | Owner |
| PQ-05 | Code-signing route | Decide before the first public build (§6) | Owner |
| PQ-17 | How Ollama is distributed | A private instance, installed on demand (§7) | Owner |

## 12. Sources

| ID | Source | Accessed | Used for |
|---|---|---|---|
| E-07 | https://www.electronjs.org/docs/latest/api/app | 2026-12-11 | `appData` is `%APPDATA%` on Windows; `userData` is `appData` plus the app's name; the advice against large files in `userData`; the default logs folder inside `userData` on Windows; the `second-instance` event. Same source ID as in [SECURITY.md](../06-quality/SECURITY.md) §16 |

The electron-builder pages for NSIS and auto-update could not be read on 2026-12-11; nothing in this document relies on them.

## 13. Phase 8: macOS (2026-12-12)

macOS on Apple silicon joined the MVP (DEC-032).
- **Package:** an app bundle in a DMG, built by electron-builder (DEC-028).
- **Signing:** Developer ID, hardened runtime and notarization; every bundled executable is signed and arm64 (SR-48).
- **Owner decisions:** an Apple developer account (a paid programme) is the owner's decision (DEV-034). Nothing is configured.
- **Folders:** app data follows Electron's `userData` on macOS; projects live where the user chooses (C-12).
- **Updates:** user-started checks as on Windows (§5).
- **Not tested:** nothing was packaged in Phase 7.

## 14. M9 stage 1: the first Windows package (2026-12-16)

The owner approved M9 stage 1 ([M9_PLAN.md](../05-development/tasks/M9_PLAN.md), DEV-150): an unsigned installer for internal alpha builds. The earlier sections stay as written; this section records what was built and what is now known.

**Tested on Windows 11** (`pnpm package:win`, then `app/scripts/smoke-packaged.mjs`):
- **§2 Packaging.** electron-builder 26.18.0 builds `MotionStudio-AI-Setup-0.1.0-unsigned.exe` from `app/electron-builder.yml`. The current build is 132,144,024 bytes (file size in the build folder).
  - The archive holds only `out/`, `package.json` and `zod`, the one package the main process loads at run time: 19,566,642 bytes.
  - `@electron/asar list` shows 1,335 entries, folders included: the `out` folder and 587 entries below it, the `node_modules` folder and 745 below it (all `zod`), and `package.json`.
  - Outside Electron and Node's built-ins, the packed main and preload code require only `zod` 4.6.7, which is packed and has no dependencies (security review F5, checked in the archive).
  - No executable is unpacked yet: FFmpeg arrives with DEV-033, and until then the packaged app reports that no H.264 encoder is available (DEC-044 item 2).
- **Fuses** are applied by electron-builder before signing, and read back from the executable (SECURITY.md §14 item 2).
- **§3 One instance:** a second launch quits and the first keeps running.
- **Build-time downloads:** the first build downloads electron-builder's NSIS tools ([DEPENDENCIES.md](../05-development/DEPENDENCIES.md) §4).
- **`elevate.exe`:** electron-builder adds it to `resources/` even with elevation turned off. `packElevateHelper: false` now leaves it out; the current build's `resources/` holds only `app.asar` (security review F2).
- **Smoke test:** the last run, on a 132,193,298-byte build, passed 10 of 10 checks: production mode, no FFmpeg, no log errors, a screenshot of Home, one instance, remote debugging refused, `--inspect`, `ELECTRON_RUN_AS_NODE` and `NODE_OPTIONS` ignored, and a changed `app.asar` refused.
  - **Changed since that run:** the security-review fixes (SECURITY.md §14 note), and new checks for the `-` and `/` switch forms, port 0, `--remote-debugging-pipe`, the packed requires and a copy renamed to `electron.exe`.
  - **Not run on the current build:** the owner does not want the app window opened on the development PC, so the smoke test must run on another Windows 11 machine.

**Configured, but not yet seen at install time.** TC-004 waits for the owner's choice of a clean Windows 11 environment.
- **§3 Installation:** per-user, with no "all users" page (`app/packaging/installer.nsh`), no administrator rights, a folder choice, a Start-menu shortcut and no desktop shortcut.
- **Default folder:** electron-builder's source puts a per-user install in the `UserProgramFiles` known folder, with `%LOCALAPPDATA%\Programs` as the fallback (VERIFIED in its source, DEV-150 research).
- **§8 Uninstall** keeps app data: `deleteAppDataOnUninstall` defaults to false.
  - electron-builder offers no checkbox to remove app data, so the §8 proposal of an unticked checkbox is not available.
  - Its documentation says the option applies to one-click installers only, but its source applies it in any mode (CONFLICTING).

**Verified from sources, not tested:** electron-builder refuses to build the macOS target on Windows, so the §13 DMG needs a Mac (DEV-150 research).

**Still open:**
- the smoke test of the current build, on a machine other than the development PC;
- signing (§6, PQ-05);
- the update channel (§5, PQ-04);
- the install tests (§10);
- the macOS build (§13).

---

## 15. M9 stage 2a: the unsigned macOS build (2026-12-19)

The owner approved stage 2a ([M9_STAGE2_PLAN.md](../05-development/tasks/M9_STAGE2_PLAN.md), DEV-150). Everything below ran on the owner's Mac (Apple silicon, macOS 27.0.1, Node 24.13.1, D5), which is not a clean machine, from `chore/m9-release-stage-2` at `3638807` plus the uncommitted fixes of the stage 2a reviews. No macOS screenshots were taken. Sizes and tool output below are observations from the session, not kept in the repository.

- **Package:** `electron-builder --mac dmg --arm64` (electron-builder 26.18.0, `app/electron-builder.yml`) built `MotionStudio-AI-0.1.0-arm64-unsigned.dmg`, 131,177,468 bytes. `codesign` reports `Signature=adhoc`, `flags=0x10002(adhoc,runtime)`, `TeamIdentifier=not set`, and the same for the helper app. Notarization was skipped by the builder. The artifact name now uses `${arch}`; the DMG was not rebuilt after that edit.
- **Fuses, read back from the built `.app`** with `@electron/fuses` 1.8.0: RunAsNode, EnableNodeOptionsEnvironmentVariable, EnableNodeCliInspectArguments and GrantFileProtocolExtraPrivileges disabled; EnableCookieEncryption, EnableEmbeddedAsarIntegrityValidation and OnlyLoadAppFromAsar enabled (SECURITY.md §14 item 2). They must be read again after the stage 2b signing.
- **Entitlements, finding for stage 2b:** with no entitlements file, electron-builder signed the main app with `com.apple.security.cs.allow-jit`, `allow-unsigned-executable-memory` and **`disable-library-validation`**. The builder's warning about ad-hoc signing and library validation was about this entitlement. `TECH_STACK.md` §7.1 expects the shipped FFmpeg to be spawned under library validation, so stage 2b needs an explicit minimal entitlements file and a smoke check that lists the entitlements (security review F2). Which entitlements Electron needs is NOT VERIFIED.
- **Smoke test** (`app/scripts/smoke-packaged.mjs`, now also for macOS): 16 passed, 0 failed, 1 skipped. The skipped check is S4 (the window screenshot), recorded as SKIP. S6c is checked on macOS as "the port never answers" and not as "the app quits": the app stayed running with the port closed, so that form is not refused by exit as on Windows (why it stays closed is not verified). S10 passes, but its cause is not isolated: the copy's code seal is also changed.
- **TC-004 on macOS** (a scratch folder and a scratch user-data folder; not `/Applications`, not the real app data), against [§10](#10-install-tests):
  - **Step 1, install and first start:** partly covered. The DMG mounted and held the app and an `Applications` link; the app copied out (276 MB); the first launch logged `ready`. No administrator rights were involved; the copy was made from a terminal.
  - **Step 2, a model and a project:** not covered.
  - **Step 3, install over an older version:** not covered. The same build was installed again after the first copy was deleted, with a marker file kept in the user-data folder; that is not an update.
  - **Step 4, uninstall keeps data:** partly covered. Deleting the app left the user data, which held only the marker and Electron's own files.
  - **Step 5, the removal option:** not applicable; macOS has no uninstaller.
  - **Step 6, the signature:** partly covered. `codesign --verify --deep --strict` passes (ad-hoc), and `spctl -a -vv` reports rejected, as expected without a Developer ID and notarization (SR-48, stage 2b).
  - **Gatekeeper first launch is not exercised:** a copy run from a terminal has no quarantine attribute, so a downloaded DMG would be blocked on first launch.
- **Not done in 2a, and why:**
  - **The scenario on the installed build:** Playwright cannot drive a build whose `nodeCliInspect` fuse is off (the header of `smoke-packaged.mjs`), and the packaged build has no FFmpeg (smoke S2), so the export steps cannot run. It needs another driver, or the shipped FFmpeg (DEV-033, stage 2b).
  - **The desktop tests against the packaged build:** same driver reason.

### 15.1 Later on 2026-12-19: the installed build and a development-build scenario run

Plan: [DEV-150.plan.md](../05-development/tasks/DEV-150.plan.md) (route A approved by the owner). All of it ran on the owner's Mac; results are session observations, kept outside the repository except where cited.

- **Build and install:** a DMG built from a clean `HEAD` (the owner's uncommitted change set aside, then restored) and installed into `/Applications` with `app/scripts/update-local-mac.sh`. The smoke test on that build: 16 passed, 0 failed, 1 skipped (S4); S2 passes with the bundled FFmpeg. A first install by the script used the working tree and was replaced by a clean one.
- **Checks on the installed app, scripted:** `codesign --verify --deep --strict` passes; `Signature=adhoc`, `flags=0x10002(adhoc,runtime)`, no Team ID; `spctl -a -vv` reports rejected (expected, SR-48 not met); the bundled `ffmpeg` reports version 9.1; the installed `app.asar` is byte-identical to the built one. The entitlements on the app and on `ffmpeg` are `allow-jit`, `allow-unsigned-executable-memory` and `disable-library-validation`: this is the internal-alpha profile of §16, **not** the least-privilege release profile, so the release signing script must still strip them from `ffmpeg` (SR-48 stays open).
- **Quarantine:** the installed app has only `com.apple.provenance`, no `com.apple.quarantine`, so Gatekeeper's first-launch path on a downloaded DMG is still not exercised.
- **The scenario, development build (TC-001, 2026-12-19):** `vitest --project e2e e2e/scenario.e2e.test.ts` after a build of the working tree: 13 of 13 passed in 82 s. The exported MP4 measures H.264 1920×1080, 30 fps, 300 frames (10.0 s), with 48 kHz stereo audio, so the 15 s length stays NOT VERIFIED (DEV-162). `nettop` and the in-app observers saw only local sockets and `app://` and `ms-media://` requests. This is a **development build**, not the installed build.
- **Why the installed build cannot be driven by Playwright:** besides the `nodeCliInspect` fuse, a packaged build refuses `--remote-debugging-port` (`app/src/main/switches.ts`, S6a to S6e). A packaged test build would need a compile-time bypass of that guard (a security change), so it was not built.
- **Not done:** the scenario steps by hand in the installed app (the owner has not run them yet), TC-004 steps 2 and 3 (a model-free project and an install over an older build) and a downloaded-DMG first launch.

## 16. M9 stage 2b: the LGPL FFmpeg in the macOS build (2026-12-19)

DEV-033 stage 2b ran on the owner's Mac, on `main`, with the owner's approval of the source download and the build. Tool output below is from the session; the staged files are in the git-ignored `app/vendor/ffmpeg-macos-arm64/` and are not in the repository. Facts about FFmpeg are in [TECH_STACK.md](../03-architecture/TECH_STACK.md) §7.1; the task record is [DEV-033](../05-development/tasks/DEV-033.md).

- **Files:** `app/scripts/build-ffmpeg-macos.sh` (the pinned configure line and the release checks), `app/packaging/entitlements.mac.plist` (release profile) and `app/packaging/entitlements.mac.adhoc.plist` (internal alpha profile), `mac.extraResources` and the entitlement keys in `app/electron-builder.yml`, and S2 of `app/scripts/smoke-packaged.mjs` (it expects the bundled tools when `resources/bin/ffmpeg` exists).
- **In the bundle:** `Resources/bin` holds `ffmpeg`, `ffprobe` and 7 versioned dylibs, 4.4 MB before packaging. electron-builder 26.18.0 signed every one of them ad-hoc with the hardened-runtime flag (`flags=0x10002(adhoc,runtime)`), and `codesign --verify --deep --strict` passes.
- **Internal alpha profile (ad-hoc):** the app only starts with `disable-library-validation`. Without it, `dyld` refuses Electron Framework: "mapping process and mapped file (non-platform) have different Team IDs", and 5 of the 16 smoke checks fail. With it, the smoke test passes 16 of 16, S2 included (both tools found, encoders listed), and all six presets encode with the signed copies inside the app bundle.
- **Release profile (Developer ID):** `entitlements.mac.plist` omits `disable-library-validation` and is passed on the command line (see the comment in `electron-builder.yml`). That a Developer ID build starts, spawns FFmpeg and is notarized is **not tested**: it needs the Apple account (DEV-034) and the owner's signing on their own machine.
- **Finding (least privilege):** electron-builder applies the helper entitlements file to every executable it signs, so `ffmpeg` carries `allow-jit` and `allow-unsigned-executable-memory`, which it does not need. For the release build, sign `Resources/bin` separately without entitlements, from the inside out and without `--deep` (Apple's guidance, TECH_STACK §7.1), then seal the app, and read the entitlements back with `codesign -d --entitlements`. `app/scripts/sign-macos-release.sh` does this, notarizes, staples and builds the DMG (DMG made by `hdiutil`, not electron-builder, because re-sealing makes electron-builder's DMG stale; it has no custom background). **Dry run with an ad-hoc identity, tested 2026-12-19 on a copy of the app:** `ffmpeg` and `ffprobe` end with no entitlements, the app is re-sealed with the release entitlements and has no `disable-library-validation`, `codesign --verify --deep --strict` passes, and all 23 Mach-O files carry the hardened runtime. The stripped `ffmpeg` then fails to start, as expected: it keeps library validation and an ad-hoc signature has no Team ID ("different Team IDs"). **With a Developer ID the script is untested**: the notarization, stapling, DMG and `spctl` steps have never run, and the Team ID check (one Team ID across all Mach-O files) has only run as a count in the dry run. The release is built in two commands, the second being the script; its header lists them. Credentials: the identity is a keychain name and notarization uses a `notarytool` keychain profile the owner creates; nothing secret is passed to the script.
- **Still open:** the placement of FFmpeg under notarization (`Resources/bin` is not where Apple places code), whether Electron needs both entitlements, Windows (B-05), the legal review (PQ-16), the hosting of the source and configure text (LIC-04; PQ-06), and the scenario on the installed build (it needs a driver for a build with the `nodeCliInspect` fuse off).

## Change history

| Date | Change |
|---|---|
| 2026-12-11 | Placeholder created in Phase 5 (owner-approved) |
| 2026-12-11 | Written in Phase 5, Stage H: packaging, installation, folders (§4), updates (§5), signing, optional runtimes, uninstall, install tests and open questions; the conflict between models in `userData` and Electron's advice raised as Q-01 |
| 2026-12-11 | Stage J: DEC-028 now exists in the decision log |
| 2026-12-12 | Phase 8: §13 macOS packaging and signing |
| 2026-12-12 | Phase 8 review: §1 platform line updated for macOS |
| 2026-12-16 | M9 stage 1 (DEV-150): §14, the first Windows package and what it showed |
| 2026-12-16 | M9 stage 1, security review: §14 updated (`elevate.exe` left out, packed requires checked, smoke test of the current build not run on the development PC) |
| 2026-12-19 | M9 stage 2a (DEV-150): §15, the unsigned macOS build, the smoke test on macOS and the macOS form of TC-004 |
| 2026-12-19 | M9 stage 2a, review fixes: §15 rewritten (fuses read back, the entitlements finding, TC-004 step by step, why the scenario did not run) |
| 2026-12-19 | M9 stage 2b (DEV-033): §16, the LGPL FFmpeg in the macOS build, the two entitlement profiles and the least-privilege finding |
| 2026-12-19 | §16: the release signing script `sign-macos-release.sh` and its ad-hoc dry run (tested); the Developer ID path untested |
| 2026-12-19 | §15.1: the installed build checked by script (signature, entitlements, spctl, FFmpeg), the scenario run on the development build (13 of 13), and why Playwright cannot drive the installed build |
