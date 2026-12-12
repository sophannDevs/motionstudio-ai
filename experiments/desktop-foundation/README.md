# desktop-foundation (TE-08; brief experiment A)

Experimental code. Not production code.

**Hypothesis:** an Electron window can run with context isolation, a sandbox, a CSP and a four-function preload bridge, and the main process rejects invalid IPC and gives file access only through grants.

**Run:** `cd experiments && pnpm install && node node_modules/electron/install.js` (pnpm blocks Electron's install script; this fetches the binary) · `pnpm exec vitest run desktop-foundation` · set `POC_SHOW=1` to see the window.

**Files:** `src/main.mjs`, `src/preload.cjs`, `src/ipc.mjs` (schemas, sender check), `src/index.html` (CSP), tests in `test/`, measurements in `results/`.

## Result on 2026-12-12 (macOS arm64, Electron 45.7.0): 24 of 24 tests pass

- Real app driven by Playwright: web preferences are `contextIsolation`, `sandbox`, no `nodeIntegration`; the renderer has no `require`, `process`, `Buffer`, `ipcRenderer`; the exposed `api` is frozen with exactly five names.
- 12 invalid argument shapes and the sender rule are rejected in unit tests; 6 invalid calls and a non-exposed channel are rejected end to end.
- File access works only through a random grant; the path is not returned; a file over 1 MB is refused.
- Navigation to another site, a popup, an inline script and a `fetch` to the internet are all blocked.
- **Negative control:** with the three security settings and the popup handler weakened on purpose, 5 of the secure-default tests failed; the file was then restored.
- Informational (no thresholds were set beforehand): launch to ready median 333 ms (worst 347 ms); idle working set median 398 MB across all processes; IPC round trip median 0.1 ms; shutdown 41 ms. Five launches; see `results/`.

## Not covered (so this is not a full PASS for TE-08)

- **Packaging** (electron-builder is not approved or installed): package size and Windows packaging are NOT_RUN. The unpacked Electron runtime is 259 MB on disk, not an installer size.
- Windows, the native file dialog (replaced by a test-only `POC_TEST_PICK` seam, which production must not have), junctions and symlinks inside a granted folder, a media scheme, hostile media, the IPC_SPEC §13 test list, Playwright's experimental Electron support on Windows.
- The sender check against a sub-frame is unit-tested only; sub-frames do not receive the preload here.
- `__rawForTests` in the preload is a deliberate test hook, not a design to keep.

**Status: PARTIAL_PASS (secure defaults and IPC rules verified on macOS; packaging and Windows NOT_RUN/BLOCKED by B-05).**
