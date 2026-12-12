# Plan · M0 Production Foundation (DEV-040, DEV-041, DEV-042, DEV-055)

- **Status:** APPROVED by the owner, 2026-12-12 ("approved as written, include openExternal"); implementation IN_PROGRESS · **Date:** 2026-12-12
- **Records:** [DEV-040](DEV-040.md), [DEV-041](DEV-041.md), [DEV-042](DEV-042.md), [DEV-055](DEV-055.md). `validate_task.py` reports `ok` for all four. Gate 1 does not pass yet: see "Gate 1".
- **Context loaded:**
  - `docs/ARCHITECTURE_READINESS_REPORT.md` §1: READY WITH CONDITIONS; the baseline was approved 2026-12-12.
  - `ROADMAP.md` §5 and §6; `TASKS.md` §5.
  - `ARCHITECTURE.md` §15 (DEC-037): structure and import rules.
  - `IPC_SPEC.md` §4 to §13; `TECH_STACK.md` §15; `DEPENDENCIES.md` §2.
  - `FEATURES.md` (SYS-01 to SYS-08); `ACCEPTANCE_CRITERIA.md` (REQ-12).
  - `experiments/desktop-foundation/README.md` (TE-08 PARTIAL_PASS; reference only, DEC-038).
  - Every decision is PROPOSED (owner decision 10).

## Readiness

**READY WITH CONDITIONS.**
- Phase 8 conditions 1 and 4 are met.
- Condition 2 (DEV-032) gates MS-06.
- Condition 3 gates release.
- Nothing here blocks M0 except the owner questions below.

## Conflicts found (not resolved here)

1. **M0's task set.**
   - CLAUDE.md and ROADMAP §6 define M0 as "MS-02 with DEV-040 to DEV-043".
   - In TASKS.md, however, DEV-041, DEV-042 and DEV-043 are tagged MS-01.
   - The brief's M0 (shell, design system, Home, navigation) is DEV-055, which that range leaves out.
   - DEV-043 (the project store with undo) is project state. The brief says to leave project state for M1.
   - **Proposal:** M0 = DEV-040, plus the M0 parts of DEV-041, DEV-042 and DEV-055 (each record states its part). DEV-043 moves to M1, where Save first needs it.
2. **Open roadmap questions.** ROADMAP §5 Q-01 (build MS-02 with MS-01) and Q-02 (MS-xx IDs or the brief's M0 to M9) are still recorded as open. ROADMAP §6 assumes the recommended answers. Confirming them closes the questions.
3. **Branch name.**
   - DEC-006 allows `feat/req-XX-<topic>`. The brief suggests `feat/m0-production-foundation`, which does not fit the pattern.
   - **Proposal:** `feat/req-12-production-foundation`.
4. **Linter and formatter.**
   - CODING_STANDARDS asks for one of each.
   - DEPENDENCIES §2 lists them as "Not researched". DEV-040's title says "lint".
   - **Proposal:** M0 uses `tsc --noEmit` plus the import-rule script as its static checks. A linter and a formatter are added after a `tech-research` pass and your approval. Alternatively, run that research now, before M0.

## Gate 1

- DEV-040 depends on DEV-030, which is "In progress" (decisions stay PROPOSED by owner decision 10). `validate_task.py` will refuse IN_PROGRESS until DEV-030 is Done.
- **Needed:** your written waiver that the PROPOSED positions you approved on 2026-12-12 are enough to start M0. With it, DEV-030's row records "Done for M0 purposes", or the dependency is re-pointed. Your choice.

## Steps

1. **Branch.** Create the branch from `main` (`95af635`).
2. **DEV-040: the scaffold.**
   - Folders: `app/package.json`, electron-vite config, strict `tsconfig`, and `src/{main,preload,renderer,shared}`.
   - **TE-08 settings:**
     - `contextIsolation`, `sandbox`, no `nodeIntegration`;
     - CSP in `index.html`;
     - `will-navigate` blocked, `setWindowOpenHandler` → deny;
     - no test seams in production (TE-08's `POC_TEST_PICK` and `__rawForTests` are not carried over).
   - **Lifecycle:** single-instance lock, window create and close, quit cleanup.
   - **Config:** a zod-validated app config at startup.
   - **Logging:** a local log in the app-data `logs/` folder, with levels, path and home-directory redaction, and size rotation.
   - **Import rules:** `scripts/check-imports.mjs` (the ARCHITECTURE §15 table) with a negative fixture.
   - **Checks:** a `pnpm check` script for typecheck, import rules and unit tests, and `pnpm test:e2e` for the Playwright launch smoke test.
3. **DEV-041: the contracts (M0 part).**
   - `Result`, `AppError`, `ErrorCode`;
   - `IPC_CONTRACT_VERSION`;
   - the channel-table type;
   - the IPC-01 schemas;
   - the config schema.
4. **DEV-042: the IPC pipeline (M0 part).**
   - The router (sender, strict zod, size cap, D0/D1 policy and rate limit, response parse in development).
   - `msApi` with one function per channel.
   - The renderer's contract-version check.
   - Channels:
     - IPC-01 `app:info`;
     - optionally IPC-04 `shell:openExternal` with a fixed link table (D3: main shows a native confirmation).
5. **DEV-055: the shell (M0 part).**
   - Tokens from `design/assets/tokens/` as CSS variables; fonts with Khmer and Korean fallbacks.
   - Components: Button, IconButton, Tabs, Dialog, Tooltip, Panel, EmptyState, ErrorState and StatusIndicator.
   - Shell: AppHeader and the screen navigation (Home works; the other screens show a labelled "Not available yet").
   - Home: the empty state, with New Project disabled and its reason shown.
   - An error boundary.
   - **State:** a small Zustand store for UI state only (active screen and app status). There is no project store.
6. **Tests:**
   - Vitest for the contracts, config, the router (the §13 subset), the store, the components and the import-rule negative test;
   - Playwright Electron tests for launch, the web preferences, no Node globals in the renderer, the frozen `msApi` key list, blocked navigation and popups, and the Home render.
   - The style audit for REQ-12 AC1.
7. **Design check.**
   - Screenshots of the running app at 1280×720 and 1440×900, compared with `design/screenshots/`.
   - Reviews by `ui-ux-reviewer`, `security-reviewer`, `system-architect` and `qa-engineer`, run through `team-review`.
8. **Documentation and report.**
   - Update DEVELOPMENT_SETUP / DEVELOPMENT_ENVIRONMENT, TASKS, DEPENDENCIES (pins), TRACEABILITY, INDEX and README with the real commands.
   - Write `docs/M0_PRODUCTION_FOUNDATION_REPORT.md`.
   - Run `check_completion.py`.
   - Stop for your approval. No push or merge.

## Files to change

| File | Change |
|---|---|
| `app/**` | New: the production app (only the folders M0 uses) |
| `pnpm-workspace.yaml` or `app/` standalone | `app/` is its own pnpm project with its own lockfile; `experiments/` is unchanged |
| `.gitignore` | `app/node_modules`, `app/out`, test output |
| `docs/05-development/TASKS.md`, `DEPENDENCIES.md`, `DEVELOPMENT_ENVIRONMENT.md`, `docs/06-quality/TRACEABILITY_MATRIX.md`, `docs/INDEX.md`, `README.md` | Status, pins, commands, traceability, index |
| `docs/M0_PRODUCTION_FOUNDATION_REPORT.md` | New: the completion report |
| `design/**`, `experiments/**` | **Not changed** |

## Dependencies to install into `app/` (exact pins from DEPENDENCIES §2)

| Package | Version | Status today |
|---|---|---|
| electron | 45.7.0 | Approved for experiments only |
| electron-vite / vite | 6.0.0 / 8.4.2 | Approved for experiments only |
| typescript | 6.0.3 | Approved for experiments only |
| react, react-dom | 19.3.1 | Approved for experiments only |
| zustand | 5.1.0 | Approved for experiments only |
| zod | 4.6.7 | Approved for experiments only |
| vitest | 5.1.2 | Approved for experiments only |
| @playwright/test (Electron) | 1.66.0 | Approved for experiments only |
| @fontsource Inter, Noto Sans Khmer, Noto Sans KR | 5.3.1, 5.3.1, 5.3.2 | Approved for experiments only |
| tailwindcss (+ Vite plugin) | 4.3.5 | **Not approved** |
| lucide-react | 1.90.0 | **Not approved** |
| react-router | 8.5.4 | **Not approved** (hash or memory history) |
| @types/react, @types/react-dom, @vitejs/plugin-react, @testing-library/react, jsdom | to pin at install | **Not listed**; needed for React builds and component tests |

Immer, PixiJS and electron-builder are **not** installed in M0. Immer comes with DEV-043; electron-builder is not approved.

## Risks and permissions needed

- **Electron's binary.** pnpm blocks Electron's postinstall. The TE-08 README fetches the binary with `node node_modules/electron/install.js`, a download from GitHub. This needs your approval.
- **Playwright's Electron support is experimental** (TE-08). The launch test is macOS only; Windows needs B-05.
- **Design.** The shell is new production UI. Screens that are not built in M0 are placeholders, not matches to their screenshots.
- **CSP and Vite in development.** HMR needs `ws:` and `unsafe-eval`-free settings in development only. The production CSP stays strict. Any difference between the two is documented.

## Verification

| Gate | How | Command |
|---|---|---|
| Static | Type check, import rules | `pnpm -C app typecheck`, `pnpm -C app lint:imports` |
| Unit | Vitest | `pnpm -C app test` |
| Desktop | Playwright launches the built app | `pnpm -C app build && pnpm -C app test:e2e` |
| Dev launch | Manual and scripted | `pnpm -C app dev` |
| Design baseline | Unchanged | `python design/tools/verify/verify_package.py --no-write` |
| Docs | Consistent | `python3 tools/docs/check_docs.py` |
| Completion | Harness | `python3 scripts/harness/check_completion.py` |
| Dependencies | Audit | `pnpm -C app audit` (results reported, not hidden) |

## Needs approval

1. The task set: DEV-040, and the M0 parts of DEV-041, DEV-042 and DEV-055. DEV-043 is deferred to M1.
2. The Gate 1 waiver for DEV-030.
3. Q-01 and Q-02 answered as ROADMAP recommends.
4. The branch name `feat/req-12-production-foundation`.
5. Installing the packages above into `app/`, including the three that are not approved, the React and test support packages, and the Electron binary download.
6. M0 without ESLint or Prettier (`tsc` plus the import-rule script), or a `tech-research` pass first.
7. Whether IPC-04 `shell:openExternal` is in M0, or M0 has no external links.
