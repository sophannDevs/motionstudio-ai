# M0 production foundation report (Phase 9)

The completion report for M0, the first milestone of Phase 9. It covers what was built in `app/`, the evidence that it works, the review findings and what is still open. It does not say that MotionStudio AI is ready for production or release.

- **Status:** Implemented on macOS; awaiting the owner's approval. **Classification: M0 COMPLETE WITH CONDITIONS** (§33).
- **Responsible role:** Lead orchestrator · **Approver:** project owner · **Date:** 2026-12-12
- **Readers:** the owner, deciding whether to approve M0 and start M1, and whoever writes the M1 prompt.
- **Branch:** `feat/req-12-production-foundation`, from `main` at `95af635`. Nothing is committed or pushed yet (§30).

## 1. Executive summary

- **What works:**
  - A real Electron app launches on macOS, in development (`pnpm dev`) and as a production build.
  - It opens a secure window on Home, with navigation to every screen in the design's sidebar.
  - Screens that are not built say so plainly, and nothing fake is shown.
- **Security:**
  - The renderer has no Node, Electron or `ipcRenderer` access.
  - It talks to main only through one frozen `msApi` object with one function per channel.
  - Main checks the sender, validates strictly, applies danger levels and rate limits, and confirms D3 calls in its own native dialog.
- **Evidence:**
  - Checks are reproducible with one command (`pnpm check`).
  - 109 unit and component tests and 20 desktop tests pass. The desktop tests launch the real Electron 45.7.0 build.
- **Conditions:**
  - Windows is not run (B-05).
  - Some acceptance criteria are covered only for the screens M0 builds (§27).
  - Three task records cannot move to IN_PROGRESS until DEV-040 is approved (§31).
  - The owner confirms the items in §31.

## 2. Architecture baseline used

- The Phase 8 baseline that the owner approved on 2026-12-12 ([ARCHITECTURE_READINESS_REPORT.md](ARCHITECTURE_READINESS_REPORT.md), READY WITH CONDITIONS). Every decision stays PROPOSED.
- Applied:
  - DEC-037: one app with module folders ([ARCHITECTURE.md](03-architecture/ARCHITECTURE.md) §15);
  - DEC-038: experiment code is reference only;
  - [IPC_SPEC.md](03-architecture/IPC_SPEC.md) §3 to §13;
  - [SECURITY.md](06-quality/SECURITY.md) §2 to §4;
  - [DESIGN_SYSTEM.md](02-design/DESIGN_SYSTEM.md);
  - TECH_STACK §15, with the versions in [DEPENDENCIES.md](05-development/DEPENDENCIES.md).

## 3. Approved implementation scope

From [M0_PLAN.md](05-development/tasks/M0_PLAN.md), approved by the owner on 2026-12-12 ("approved as written, include openExternal"):
- DEV-040 in full;
- the M0 parts of DEV-041, DEV-042 and DEV-055;
- DEV-043 moved to M1;
- the Gate 1 waiver for DEV-030;
- ROADMAP Q-01 and Q-02 answered as recommended;
- branch `feat/req-12-production-foundation`;
- the listed packages and the Electron binary download;
- no linter yet;
- IPC-04 `shell:openExternal` included.

## 4. Tasks completed

| Task | Criterion (from the record) | Result | Evidence |
|---|---|---|---|
| DEV-040 | Launches with the TE-08 settings on macOS | PASS (macOS) | `e2e/launch.e2e.test.ts`: web preferences, no Node globals, CSP, navigation and popup blocking, permissions denied |
| DEV-040 | Checks run in one command | PASS | `pnpm check` |
| DEV-040 | The import-rule script fails on a forbidden import | PASS | `test/unit/imports.test.ts`: 22 negative fixtures and 3 clean cases |
| DEV-041 (M0 part) | Schemas compile | PASS | `pnpm typecheck` (four configurations); `test/unit/contracts.test.ts` |
| DEV-042 (M0 part) | IPC_SPEC §13 tests for the channels in use | PASS | Channel table, schema fuzzing, wrong sender, D3 confirmation, contract version, and event wrappers (none exist in M0; the test asserts that) |
| DEV-055 (M0 part) | REQ-12 AC1 style audit, AC2 dialogs, AC5 tabs (part) | PASS for the screens built in M0 | `e2e/design.e2e.test.ts`, `test/dom/components.test.tsx` |
| DEV-055 (M0 part) | Screens match their screenshots | **PARTIAL** | Structural geometry matches `design/screenshots/1440x900/01-home.png` (§21). There is no pixel comparison and no comparison with the local preview (`node design/tools/preview/serve.js`). Visual sign-off is the owner's (§31) |

## 5. Tasks partially completed

- **DEV-041:** the project schema and the seed fixture wait for M1 ("validate the seed fixture" is checked then).
- **DEV-042:** grants (D2), the media scheme and main-to-renderer events wait for their first channels (M1).
- **DEV-055:**
  - the project chip, the save state and the Simulated badge in the AppHeader wait for project screens;
  - the AppHeader height is escalated (§27);
  - the full SYS-01 closes in MS-02.

## 6. Tasks blocked

- DEV-040 on Windows: blocked by B-05 (no Windows machine).
- Nothing else is blocked.

## 7. Production repository structure

```text
app/                          standalone pnpm project (DEC-037); pnpm-lock.yaml, pnpm-workspace.yaml
  package.json                version 0.1.0; scripts dev, build, typecheck, lint:imports, test, test:e2e, check
  electron.vite.config.ts     main, preload (one CommonJS file for the sandbox), renderer (React, Tailwind)
  tsconfig.*.json             base, shared (no host globals), node, web, e2e
  scripts/check-imports.mjs   ARCHITECTURE §15 import rules, SR-52
  src/main/                   lifecycle, windows, app:// protocol, config, log, links, ipc/router, ipc/handlers
  src/preload/                msApi bridge
  src/renderer/               App, router, ErrorBoundary, ipc/client, state/uiStore, shell/, ui/, features/home, features/unavailable
  src/shared/schema/          errors, app, config, channels, channelNames, version, api
  test/unit, test/dom         Vitest (Node and jsdom)
  e2e/                        Playwright launching the built app
```

- 68 files (counted with `git ls-files --others --exclude-standard app`), including the lockfile.
- 1,975 lines in `src/` and 1,248 lines of tests (`wc -l`).
- No empty future folders were created.
- `design/`, `experiments/` and every other folder are unchanged.

## 8. Implemented desktop architecture

- **Lifecycle:**
  - a single-instance lock, which focuses the existing window on a second launch;
  - the window shows at `ready-to-show` with the app background colour;
  - macOS keeps the app in the Dock until Cmd+Q, other platforms quit with the last window;
  - IPC handlers are removed at `will-quit`;
  - "starting", "ready", "shutting down" and "stopped" are logged;
  - one automatic reload after a renderer crash.
- **Window:**
  - 1440×900 by default, with a minimum of 1280×720;
  - the TE-08 settings are set explicitly (`src/main/windows.ts`);
  - a startup assertion closes any window without them.
- **Pages:**
  - served from `app://bundle` (SR-08), with the CSP and `nosniff` headers;
  - paths are contained with `lstat` and `realpath`, and symbolic links are refused (SR-41).
- **Development:** `ELECTRON_RENDERER_URL` is accepted only for loopback http when the app is not packaged.

## 9. Implemented frontend architecture

- React 19 with hash routing (React Router 8, `createHashRouter`).
- One error boundary for render errors and one route error element.
- A startup gate checks `app:info` and the IPC contract version, and shows a blocking error on a mismatch (IPC_SPEC §12).
- Tailwind 4 with the theme module `src/renderer/styles/index.css`:
  - it imports `design/assets/tokens/tokens.css` unchanged;
  - it removes Tailwind's default palette, so only token colours exist;
  - it adds type, spacing, radius, elevation and z-index from DS (DESIGN_SYSTEM §2.2).
- Fonts are bundled through @fontsource, with no network.

## 10. Implemented design system components

`src/renderer/ui/`:
- Button (26, 28 or 32 px only; busy; disabled with a reason through `aria-disabled` and a tooltip);
- IconButton (28×28, with a label and a tooltip);
- Tooltip;
- Tabs (←, →, Home, End, roving tabindex);
- Dialog (focus moves in, Tab cycles, Esc or "ask first", focus returns);
- Panel and Separator;
- EmptyState, ErrorState and Spinner;
- StatusIndicator (an icon and text, never colour alone);
- an Icon module keyed by design names (Lucide, stroke 1.8).

In the shell: AppHeader, Sidebar, HelpDialog and the screen inventory (`shell/screens.ts`).

## 11. Implemented application state foundation

- `state/uiStore.ts` (Zustand) holds UI state only:
  - startup status, app info, startup error;
  - theme (dark only, DQ-08);
  - sidebar and help visibility.
- **The active screen is owned by the router, not copied into the store.** This differs from the plan's wording, so the active workspace has one authority.
- Project state is not created; DEV-043 brings it in M1.
- REQ-01 is **not** marked complete.

## 12. Implemented IPC operations

| ID | Channel | Level | Windows | Notes |
|---|---|---|---|---|
| IPC-01 | `app:info` | D0 | editor, export | Version from `package.json`, IPC contract version 1, platform, runtime versions |
| IPC-04 | `shell:openExternal` | D3 | editor | Takes a link ID from a frozen table of two `https` licence URLs; main asks in a native dialog, one pending dialog per window |
| IPC-60 | `log:write` (one-way) | D1 | editor, export | 2 KB in UTF-8 bytes; 50 per second per window, then one summary line. **Not named in the plan;** added for renderer error logging. It is a Must channel in IPC_SPEC §7.7 |

- The router follows IPC_SPEC §4 steps 1 to 5:
  - **Sender:** the main frame of a window the app created, with the app's origin.
  - **Validation:** strict zod; `__proto__`, `constructor` and `prototype` keys refused; size caps.
  - **Policy:** D2 refused (no grants yet); D3 confirmed by main; per-channel rate and 64 in flight per window.
  - **Errors:** handler exceptions return `E_INTERNAL`.
  - **Responses:** parsed in development builds.
- Errors carry no paths or payload text.

## 13. Security controls

| SR | Control | How it is checked |
|---|---|---|
| SR-01, SR-02 | contextIsolation, sandbox, no nodeIntegration, webSecurity; startup assertion | e2e web preferences; code |
| SR-03 to SR-05 | No webview; navigation and redirects blocked; new windows denied | e2e |
| SR-06 | `openExternal` from main only, with fixed https IDs | unit (table, unknown IDs, decline never reaches the handler) |
| SR-07 | Permission request, check and device handlers deny | e2e (microphone and notification refused) |
| SR-08, SR-13 | `app://` with the CSP header | e2e (inline script and remote fetch blocked); unit (no `unsafe-*`, no remote host) |
| SR-09 | One frozen `msApi`, no generic invoke, no listeners | unit (preload with mocked Electron) and e2e (key list, frozen) |
| SR-12 | Sender check | unit (real resolver with mocked frames; fake resolver through the router) |
| SR-14 to SR-18 | Strict schemas, danger levels, size and rate limits, one channel table | unit (router) and e2e fuzzing through the real bridge |
| SR-35 | Log redaction of the home folder, user name and host name, before JSON escaping (including Windows paths) | unit |
| SR-41 | `lstat`/`realpath` containment for `app://` | unit (traversal, encoded traversal, symbolic links to a file and a folder, drive letter, NUL) and e2e |
| SR-52 | `child_process`, `utilityProcess` and non-literal `import()`/`require()` only in `main/supervisor/` | unit (negative fixtures) |

The CSP as built, and its development-only relaxations, are recorded in [SECURITY.md](06-quality/SECURITY.md) §3.

## 14. Dependencies installed

All are pinned in `app/package.json` and recorded in [DEPENDENCIES.md](05-development/DEPENDENCIES.md) §2. Licences were read from the installed packages.

| Group | Packages |
|---|---|
| Runtime | react and react-dom 19.3.1 (MIT); react-router 8.5.4 (MIT); zod 4.6.7 (MIT); zustand 5.1.0 (MIT); lucide-react 1.90.0 (ISC); @fontsource Inter 5.3.1, Noto Sans Khmer 5.3.1, Noto Sans KR 5.3.2 (OFL 1.1) |
| Build | electron 45.7.0, electron-vite 6.0.0, vite 8.4.2, @vitejs/plugin-react 6.3.1, tailwindcss and @tailwindcss/vite 4.3.5, typescript 6.0.3 (all MIT except TypeScript, Apache-2.0) |
| Test | vitest 5.1.2 (MIT), playwright 1.66.0 (Apache-2.0), jsdom 31.2.0, @testing-library/react 16.3.3, @testing-library/dom 10.4.2 (MIT) |
| Types | @types/react 19.3.3, @types/react-dom 19.3.0, @types/node 26.6.12 (MIT) |

- **Differences from the plan, for the owner to confirm:**
  - `playwright` run by Vitest replaced `@playwright/test`. This is the setup TE-08 used: one test runner.
  - `@testing-library/dom` is the required peer of `@testing-library/react`.
  - `@types/node` was not named in the plan.
  - `pnpm-workspace.yaml` allows the build script of `esbuild` as well as `electron`.
- Not installed: Immer, PixiJS, electron-builder, any linter or formatter, any AI runtime or model.

## 15. Development commands

From `app/`. Full table: [DEVELOPMENT_ENVIRONMENT.md](05-development/DEVELOPMENT_ENVIRONMENT.md) §10.
- `pnpm install`: also downloads the Electron binary.
- `pnpm dev`: development, with hot reload.

## 16. Build commands

`pnpm build` writes `out/main/index.js`, `out/preload/index.js` and `out/renderer/` (12 MB, mostly font files: 566 assets). `pnpm preview` runs the production build through electron-vite. Packaging is not set up.

## 17. Test commands

`pnpm typecheck` · `pnpm lint:imports` · `pnpm test` · `pnpm check` (all three) · `pnpm test:e2e` (after `pnpm build`).

## 18. Actual test results

Last run, 2026-12-12, macOS (Darwin 27.0.0), Node 24.13.1, pnpm 12.23.0:

| Command | Output |
|---|---|
| `pnpm check` | `import-rule: 40 files checked, 0 problems`; `Test Files 9 passed (9)`; `Tests 109 passed (109)` |
| `pnpm test:e2e` | `Test Files 2 passed (2)`; `Tests 20 passed (20)` |
| `pnpm audit` | `No known vulnerabilities found` |
| `python design/tools/verify/verify_package.py --no-write` | All checks passed; prototype 17/17 files match |

- The QA reviewer re-ran `pnpm check`, `pnpm build` and `pnpm test:e2e` independently and got the same counts (94 and 16 tests at that point, before the review fixes added tests).
- **Real defects the tests caught during M0:**
  - the import-rule script resolved paths against its default folder;
  - the app version came from Electron when the app was launched by script path;
  - `TextEncoder` was used in `src/shared`.

## 19. Actual build results

`pnpm build` succeeds. The renderer JS is 1,051,917 bytes and the CSS 219,200 bytes (byte counts from `ls -l`). The JS size is not optimized yet (§28).

## 20. Desktop application launch evidence

- **Production build:** launched by Playwright through Electron 45.7.0 in every e2e run. It opens one window at `app://bundle/index.html#/home`, and the log records "starting" and "ready".
- **Development:** `pnpm dev` launched Electron with the Vite server on `http://localhost:5173/`.
  - The log recorded `"mode":"development"` and "ready".
  - Closing logged "shutting down" and "stopped".
  - No processes from that run were left running.
  - The development window was not inspected visually; the log shows no sender refusals or renderer errors.
- **For the owner:** launch it yourself (`cd app && pnpm dev`).

## 21. Design comparison evidence

- **Screenshots:** of the running app at 1280×720 and 1440 wide, plus the Help dialog. They are in `app/test-results/screens/`, which is ignored and regenerated by `pnpm test:e2e`. On this display the 1440×900 window came out 1440×830; the display limited the height.
- **Geometry test** against `design/screenshots/1440x900/01-home.png`:
  - sidebar 228 px;
  - top bar 58 ± 2 px;
  - content starts at x = 252;
  - four quick-start cards in one row;
  - New Project 24 px from the right edge.

  It passes. It is a structural check, not a pixel comparison.
- **Style audit:** passes on Home, every placeholder screen, the not-found screen and both Help tabs. It checks:
  - every opaque colour is a dark token;
  - control buttons are 26, 28 or 32 px;
  - icon buttons are 28×28;
  - the Khmer and Korean faces actually load (`document.fonts`).
- **Intentional differences** (UI/UX review; none are design changes):
  - no demo projects, sidebar badges, "Local AI" card or "Jump into a workspace" (fake data);
  - actions disabled with visible reasons;
  - Help opens a dialog instead of the drawer, because help articles are Could;
  - filter chips, sort and the grid/list toggle are omitted until projects exist (M1);
  - the logo is a flat accent tile: the design's gradient is not in the tokens and no logo asset exists.

## 22. Architecture compliance review

By the `system-architect` agent (advisory; it ran no checks). It found no deviation that needs a new decision entry. It re-reviewed the fixes and gave **G2 PASS: no violation found**, conditional on the owner items in §31.

- **Fixed:**
  - `src/shared` is now type-checked with no DOM or Node types;
  - the import rule uses Node's full built-in list and fails on unknown top folders;
  - the `log:write` limit is measured in UTF-8 bytes;
  - the renderer replaces control characters, so a message cannot exceed the channel's byte cap after JSON escaping (from the re-review).
- **Recorded, not changed:**
  - `MsApi` is typed by hand rather than derived from the channel table (risk of drift, guarded by the preload test);
  - the D3 confirmation is coded for one channel; a per-channel table is needed when the second D3 channel arrives;
  - the CSP is a header, not in `index.html` (the plan's wording), as SR-08 and SR-13 prefer.

  All three are PROPOSED follow-ups.

## 23. Security review findings

By the `security-reviewer` agent: **no blocking or major findings**, seven minor ones.

| ID | Finding | Status |
|---|---|---|
| S-F1 | Development renderer URL not restricted | Fixed: loopback http only, unit-tested |
| S-F2 | D3 dialogs can stack | Fixed: one pending confirmation per window and channel |
| S-F3 | Redaction gaps (host name, Windows paths after JSON escaping) | Fixed and unit-tested |
| S-F4 | No permission-denial test; no device handler | Fixed: device handler added, e2e test |
| S-F5 | CSP differences not recorded | Recorded in SECURITY.md §3; the unneeded `img-src data:` was removed |
| S-F6 | SR-52 check bypassable | Fixed: exact folder, non-literal imports and `utilityProcess` flagged |
| S-F7 | Real sender resolver untested; no startup assertion | Fixed: unit test with mocked frames; startup assertion |

## 24. QA review findings

By the `qa-engineer` agent, who re-ran the checks.

| Finding | Status |
|---|---|
| No event-wrapper test | Fixed: the test asserts that no listener or `on*` function exists in M0 and must change when the first event arrives |
| Screenshot criterion was vacuous | Fixed in part: geometry assertions against the design screenshot; no pixel diff |
| Font check only read the CSS string | Fixed: the faces are loaded and checked |
| Style audit covered Home only | Fixed: every M0 screen and the Help dialog |
| `app:info` fuzzing thin | Fixed: the e2e test documents that the preload drops arguments; the router unit test rejects payloads |
| Windows not run | Open (B-05) |

## 25. Requirement traceability updates

- **[TASKS.md](05-development/TASKS.md):**
  - DEV-040, DEV-041, DEV-042 and DEV-055 statuses updated;
  - DEV-043 moved to M1;
  - the DEV-030 waiver noted.
- **[ROADMAP.md](05-development/ROADMAP.md):** Q-01 and Q-02 answered.
- **[DECISION_LOG.md](08-decisions/DECISION_LOG.md):** a dated note on DEC-037 (validation item 1 evidence).
- **[TRACEABILITY_MATRIX.md](06-quality/TRACEABILITY_MATRIX.md):** not edited. It is generated from the source documents, and M0 changed no requirement, feature or milestone link. Its REQ-12 row (SYS-01, MS-02) still holds.
- **REQ-12:**
  - AC1 and AC2 are evidenced for the M0 screens;
  - AC5 only in part (tabs yes; AppHeader chip and save state wait for project screens).
- **Nothing is marked Done in TASKS.md** before the owner approves.

## 26. Files created or modified

- **Created:**
  - `app/**`: 68 files (§7);
  - `docs/05-development/evidence/DEV-040.json` (harness gate evidence);
  - `docs/05-development/tasks/DEV-040.md`, `DEV-041.md`, `DEV-042.md`, `DEV-055.md` and `M0_PLAN.md`;
  - this report.
- **Modified:**
  - `CLAUDE.md`: the current-stage lines only (M0 implemented, awaiting approval; DEV-043 moved to M1). It was not in the plan's file list;
  - `README.md` and `docs/INDEX.md`;
  - `docs/05-development/DEPENDENCIES.md`, `DEVELOPMENT_ENVIRONMENT.md`, `ROADMAP.md` and `TASKS.md`;
  - `docs/06-quality/SECURITY.md`;
  - `docs/08-decisions/DECISION_LOG.md`.
- **Not touched:** `design/` (the verify script passes), `experiments/` and `.claude/`.

## 27. Known limitations

- **Windows:** never launched (B-05).
- **Screenshot comparison:** structural, not pixel-based.
- **AppHeader height (escalation from the UI/UX review):**
  - DESIGN_SYSTEM §4 says 47 px;
  - the approved Home screenshot shows about 58 px;
  - M0 follows the screenshot.

  The owner decides which applies to app-level screens.
- **Development CSP:** relaxed for hot reload (SECURITY §3) and not tested.
- **The window cannot be smaller than 1280×720:** behaviour below that is untested by design.
- **Not done in M0:** screen-reader runs, contrast measured with a tool, and reduced-motion checks.
- **Vite warning:** Vite prints a cosmetic warning about the config loader (DEVELOPMENT_ENVIRONMENT §10).

## 28. Remaining risks

- **Large renderer bundle (1.05 MB of JS).** Code splitting and dropping zod from the renderer path are not done. This affects startup on low tiers; B-06 is not measured.
- **Noto Sans KR.** It adds 248 files per weight (WOFF and WOFF2 subsets) and 9.1 MB to `out/renderer`, counted with `ls` and `du` on the build output. Licence verification is already open (LICENSES.md).
- **Playwright's Electron support is experimental** (TE-08).
- **No linter.** Code style is not checked automatically.

## 29. Unverified assumptions

- The two licence URLs in `src/main/links.ts` were not fetched; they are NOT VERIFIED.
- Behaviour on Windows (paths, NTFS, signing, junctions) is NOT VERIFIED.
- Performance (launch time, memory) was not measured in M0.

## 30. Git status

- Branch `feat/req-12-production-foundation`, created from `main` at `95af635`.
- All changes are uncommitted: the files in §26.
- `app/node_modules`, `app/out` and `app/test-results` are ignored by the existing `.gitignore` (checked with `git check-ignore`).
- Nothing is pushed or merged.

## 31. Required approvals

1. **Approve M0** with the conditions in §33.
2. **Confirm the package differences** in §14:
   - `playwright` with Vitest;
   - `@testing-library/dom`;
   - `@types/node`;
   - the esbuild build script.
3. **The AppHeader height** for app-level screens: 47 px (DESIGN_SYSTEM) or 58 px (screenshot).
4. **Visual sign-off of Home.** Compare `pnpm dev` (or `app/test-results/screens/`) with `design/screenshots/` and the local preview, and accept or list differences (DEV-055 "screens match screenshots" is PARTIAL until then).
5. **Development-only CSP relaxation.** `'unsafe-inline'` for `script-src` and `style-src`, plus the dev server's `ws:` origin, in `pnpm dev` only. The approved plan named only the `ws:` origin. The production CSP has neither (SECURITY §3).
6. **Task records.** DEV-041, DEV-042 and DEV-055 stay AWAITING_APPROVAL. The harness's `validate_task.py` refuses IN_PROGRESS until DEV-040 is Done. Approving DEV-040 first unlocks them in order. The alternative is to allow milestone-bundled tasks in the harness, which would be a harness change.
7. **Commit.** Permission to commit on this branch, in small commits: scaffold, contracts and IPC, renderer, tests, docs. Push and pull request only on your instruction.

### Owner decisions (2026-12-12)

The owner replied "Approve all as recommended":

1. **M0 approved** with the conditions in §33. DEV-040 is COMPLETED.
2. **Package differences approved.**
3. **AppHeader height: 58 px**, as in the approved screenshot. Recording it under `design/docs/` is a follow-up and needs the owner's go-ahead (design-baseline rule).
4. **Visual sign-off of Home: not given separately.** No recommendation was made for this item, so DEV-055's "screens match screenshots" criterion stays PARTIAL until the owner compares the screens.
5. **Development-only CSP relaxation accepted.**
6. **Task records unlocked in order:** DEV-041 and DEV-055 are IN_PROGRESS; DEV-042 stays AWAITING_APPROVAL until DEV-041 is Done.
7. **Commit approved** on this branch, in small commits. No push or merge.

## 32. Recommended M1 preparation

- **Start with DEV-043** (project store with patches). It needs Immer 11.2.14 (approved for the experiments only), so it needs installation approval.
- **Then:**
  - DEV-041's project schema, reusing the PROJECT_SCHEMA §15 contract and its 51 tests as specification, not code (DEC-038);
  - the D2 grant table (IPC_SPEC §6) with its first channels (`dialogs:*`, `project:*`).
- **Pre-decisions for M1:**
  - the per-channel D3 confirmation table;
  - deriving `MsApi` from `CHANNELS`;
  - a linter decision through `tech-research`;
  - the AppHeader height.

## 33. Classification

**M0 COMPLETE WITH CONDITIONS.**

Conditions:
- Windows launch on B-05;
- the owner's visual sign-off of Home (§31 item 4);
- AC5 and the rest of SYS-01 close in MS-02.

Not production-ready, not release-ready.

## Change history

| Date | Change |
|---|---|
| 2026-12-12 | Created at the end of M0 |
| 2026-12-12 | G2 re-review result added; test count 109 |
| 2026-12-12 | DEV-055 screenshot criterion marked PARTIAL; owner items for visual sign-off and the development CSP added; files list completed |
| 2026-12-12 | Owner decisions on §31 recorded; M0 approved; DEV-040 COMPLETED |
