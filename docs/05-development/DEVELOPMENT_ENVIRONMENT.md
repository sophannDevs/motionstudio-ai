# Development environment

The tools, versions and configuration of the MotionStudio AI development environment as of Phase 4, with what was verified and how. It is written for the project owner and for anyone, person or AI agent, who sets up or changes the environment.

- **Date:** 2026-12-11 · **Branch:** `chore/ai-dev-environment` · **Performed by:** Claude Code (AI assistant) · **Decision:** DEC-010 (PROPOSED)
- **Related:** [AI_DEVELOPMENT_WORKFLOW.md](AI_DEVELOPMENT_WORKFLOW.md), [AGENT_REGISTRY.md](AGENT_REGISTRY.md), [MCP_CONFIGURATION.md](MCP_CONFIGURATION.md), [CONTEXT_MANAGEMENT.md](CONTEXT_MANAGEMENT.md), [AI_DEVELOPMENT_SECURITY.md](../06-quality/AI_DEVELOPMENT_SECURITY.md)

## 1. Summary

- **Tools are installed and verified.**
  - Claude Code 2.1.222, Node.js 24.22.1, Python 3.12.10, uv 0.11.15 and Git 2.53 are installed and were version-checked.
  - The GitHub CLI (`gh`) was not installed in Phase 4. Version 2.106.1 was installed on 2026-12-16 (§2, §8).
- **No application dependencies are installed.** There is no `package.json`, no lockfile and no Python environment yet, by design: the app is not scaffolded.
- **The Claude Code version is behind the documentation.** The documentation describes releases up to 2.1.345, while the installed version is 2.1.222. Every configuration feature used here was therefore **validated by running it on 2.1.222** (§4). Unknown configuration fields are ignored without an error, so reading the documentation alone is not enough.
- **Project configuration is committed.** It lives in `CLAUDE.md`, `.claude/` and `.mcp.json`. Personal settings live in `.claude/settings.local.json`, which is not committed.

## 2. Machine and tools

| Tool | Version | How checked | Role |
|---|---|---|---|
| Windows 11 Pro | 10.0.26300 | Session environment | Development OS |
| Claude Code | 2.1.222 | `claude --version` | AI development environment |
| Node.js | 24.22.1 | `node --version` | Design tools (`design/tools/`); future Electron and React tooling |
| npm / npx | 12.2.1 | `npm --version` | Future package management (installs need approval) |
| Python | 3.12.10 | `python --version` | Design checks; `tools/docs/check_docs.py`; future sidecars |
| uv | 0.11.15 | `uv --version` | Candidate Python environment manager (not used yet) |
| Git | 2.53.0.windows.2 | `git --version` | Version control |
| GitHub CLI | 2.106.1, installed 2026-12-16 (not installed in Phase 4) | `gh --version`; install date from the Windows uninstall registry; `winget list --id GitHub.cli` | Pull requests, CI checks and repository settings from the terminal, in place of a GitHub MCP server (MCP_CONFIGURATION §3.3). Signed in to the owner's GitHub account; the login is kept in the Windows credential store (AI_DEVELOPMENT_SECURITY §6) |
| Shells | Windows PowerShell 5.1; Git Bash | Session environment | Both are available to Claude Code as tools |

**Hardware.** The reference machine in the initialization report (R-06) has an RTX 4060 Laptop GPU with 8 GB of VRAM. This was not re-checked in Phase 4, and the AI experiments must confirm the target hardware (PROTOTYPE_ASSESSMENT §14, condition 6).

## 3. Claude Code version and updates

- **Installed version: 2.1.222.**
  - An automatic update was attempted on 2026-12-03 and failed (`install_failed` in the local update record).
  - Automatic updates are now off for this installation.
  - The owner chose to stay on 2.1.222 for Phase 4 (2026-12-11).
- **Current documentation:** the official documentation and changelog, read on 2026-12-11, describe releases up to at least 2.1.345. The changelog for 2.1.0 to 2.1.222 could not be read in full, so the version in which most fields first appeared is not verified.
- **Version-dependent features** that matter here, per the documentation's "requires" notes:

| Feature | Needs | Effect on this setup |
|---|---|---|
| A subagent's `permissionMode` can no longer override `disableBypassPermissionsMode` | 2.1.223 | On 2.1.222 an agent file could bypass the lock. Rule: agent files never set `permissionMode` (`.claude/rules/ai-config.md`) |
| Native `AGENTS.md` reading | 2.1.277 | Not used; there is no `AGENTS.md` (DEC-010) |
| Subagent `omitClaudeMd` | 2.1.271 | Not used |
| Subagent `autoCompactWindow` | 2.1.296 | Not used |
| `permissions.blockWritesOutsideWorkingDirectories` | 2.1.314 | Not available; would strengthen file-write limits after an update |
| `permissions.denyInsteadOfPrompting` | 2.1.319 | Not available |
| Hook input `scratchpad_dir`; hook `onFailure` | 2.1.257; 2.1.295 | Not used (no hooks) |

**After any update,** re-run the validation in §7 and record the new version here.

## 4. Claude Code capabilities used, and how they were verified

Sources were read on 2026-12-11. "Validated" means the feature was exercised on 2.1.222 in this repository.

| Capability | What this project uses | Source | Validated on 2.1.222 |
|---|---|---|---|
| Project instructions | Root `CLAUDE.md` (under 100 lines); no `@` imports | [memory](https://code.claude.com/docs/en/memory.md) | Yes: re-read at session start, with the new content shown |
| Rules | `.claude/rules/*.md`, each with `paths:` frontmatter; `paths` is the only field Claude Code reads | [memory: rules](https://code.claude.com/docs/en/memory.md#organize-rules-with-claudeRules) | Frontmatter checked by script; loading is on demand when a matching file is read (§7) |
| Subagents | `.claude/agents/*.md` with `name`, `description`, `tools`, `model` | [sub-agents](https://code.claude.com/docs/en/sub-agents.md) | Yes: loaded at session start; six test delegations (AGENT_REGISTRY §6) |
| Skills | `.claude/skills/<name>/SKILL.md` with `name`, `description` | [skills](https://code.claude.com/docs/en/skills.md) | Yes: all three listed as available after a restart |
| Settings and permissions | `.claude/settings.json` (shared), `.claude/settings.local.json` (personal) | [settings](https://code.claude.com/docs/en/settings.md), [permissions](https://code.claude.com/docs/en/permissions.md) | Yes: deny rules blocked real calls; the local deny removed 12 MCP servers live (AI_DEVELOPMENT_SECURITY §8) |
| MCP | Project `.mcp.json` with one remote HTTP server | [mcp](https://code.claude.com/docs/en/mcp.md) | Yes: Context7 connected and answered (MCP_CONFIGURATION §5) |
| Hooks | None in the project | [hooks](https://code.claude.com/docs/en/hooks.md) | Not applicable |
| Git worktrees | Documented for later (`claude --worktree`, agent `isolation: worktree`) | [worktrees](https://code.claude.com/docs/en/worktrees.md) | No: not used yet |
| Context commands | `/context`, `/compact`, `/clear`, auto memory | [context window](https://code.claude.com/docs/en/context-window.md) | Not exercised as a test |

**Facts that shaped the setup** (all VERIFIED in the sources above):
- **Unknown fields are ignored silently.** A field the installed version does not know is ignored without an error, so every change is validated by running it.
- **Write rules use `Edit(...)`.** `Edit(path)` rules cover the Write and NotebookEdit tools, while a path-scoped `Write(path)` rule is accepted but never matched.
- **Wildcards are flexible but not watertight.**
  - `*` may appear anywhere in a Bash or PowerShell rule.
  - A pattern ending in `:*` is read as "any arguments" (prefix form).
  - The documentation says shell rules are not a security boundary.
- **Rule order:** deny rules are checked first, then ask, then allow.
- **The bypass lock works from any scope.** `disableBypassPermissionsMode` is honoured in project settings.
- **Project MCP servers need approval,** in interactive sessions. In `claude -p` runs they load without asking.
- **`claude mcp list` health-checks every approved server.** On this machine that includes account-level database servers, so use `claude mcp get <name>` instead.
- **`.claude/settings.local.json` is not auto-ignored when created by hand.** It is listed in `.gitignore`.

## 5. Configuration in this project

| Scope | Location | Committed | What it holds |
|---|---|---|---|
| Project instructions | `CLAUDE.md` | Yes | Stage, sources of truth, rules, decisions, agents, MCP, Git, evidence |
| Project rules | `.claude/rules/` | Yes | `design-baseline`, `documentation`, `ai-config` |
| Project agents | `.claude/agents/` | Yes | Six advisory agents (AGENT_REGISTRY) |
| Project skills | `.claude/skills/` | Yes | `team-review`, `tech-research`, `doc-update` |
| Project settings | `.claude/settings.json` | Yes | Permission rules, bypass lock, MCP approval policy (AI_DEVELOPMENT_SECURITY §3) |
| Project MCP | `.mcp.json` | Yes | Context7 (MCP_CONFIGURATION) |
| Personal settings | `.claude/settings.local.json` | No (gitignored) | Blocks the owner's unrelated account-level MCP servers in this project; approves Context7 for this owner |
| Auto memory | `~/.claude/projects/<project>/memory/` | No (outside the repository) | The assistant's notes about the owner's preferences. Project facts belong in `docs/` |

**User scope (`~/.claude/`), outside the repository and not changed in Phase 4:**
- **Plugin:** a harness-engineering plugin (`harness@harness-marketplace`, 2.1.0). It is a candidate tool for the later Agent Harness Engineering phase and is not used now.
- **Personal and synced skills:** design and audit skills, among others. They are available only to this owner, so project files must not depend on them.
- **MCP servers and claude.ai connectors** for other work, including database servers. The ones a project agent must never reach are blocked in this project by the personal settings file.
- **Organization settings:** usage telemetry and session hooks.

## 6. Repository tooling

| Command | Purpose | Writes files? |
|---|---|---|
| `python design/tools/verify/verify_package.py --no-write` | Design baseline: 13 checks, including prototype checksums | No |
| `node design/tools/preview/serve.js` | Local preview of the prototype at http://127.0.0.1:4173/ | No |
| `node design/tools/preview/capture.js` | Re-render screenshots | Yes: screenshots and a manifest |
| `node design/tools/verify/harness.js <dir>` | Fire every prototype handler | No (reports to the console) |
| `python design/audit/build_report.py` | Regenerate `design/docs/AUDIT_REPORT.md` | Yes |
| `python tools/docs/check_docs.py [paths]` | Docs check: relative links and anchors, private paths, email addresses, secret-like strings | No |

`tools/docs/check_docs.py` was added in Phase 4. It uses only the Python standard library and needs no installation. It was tested against a sample with six planted problems and reported all six (§7).

## 7. Validation record (Phase 4)

| # | Check | Result | Evidence |
|---|---|---|---|
| 1 | JSON files parse | PASS | `settings.json`, `settings.local.json` and `.mcp.json` parsed by a script |
| 2 | Agent, skill and rule frontmatter | PASS | 6 agents (name matches file, description present, no `permissionMode`); 3 skills; 3 rules with `paths` |
| 3 | Agents, skills and MCP load in a new session | PASS | After a restart, the session listed the 6 agents, the 3 skills and the Context7 tools |
| 4 | Test delegation for each agent | PASS (6 of 6) | AGENT_REGISTRY §6 |
| 5 | Deny rules block real calls | PASS | AI_DEVELOPMENT_SECURITY §8 |
| 6 | Context7 answers | PASS | MCP_CONFIGURATION §5 |
| 7 | New `.gitattributes` leaves stored files unchanged | PASS | `git ls-files --eol`: the only files stored with CRLF are the 10 prototype files, and they have the `-text` attribute |
| 8 | No tracked file matches the new `.gitignore` | PASS | `git ls-files -ci --exclude-standard` printed nothing |
| 9 | Design baseline intact | PASS | `verify_package.py --no-write`: exit 0, 13 of 13; `git diff --stat -- design/` empty |
| 10 | Docs check | PASS | `check_docs.py`: 0 problems on the repository; 6 of 6 planted problems found in a test sample |

**Not validated:**
- That path-scoped rules load: this has no direct observable signal in this version, so it was not shown by a test.
- Worktrees (not used).
- Hooks (none).

## 8. Known limitations

- **Version lag:** Claude Code is 2.1.222, below several documented features (§3).
- **Shell rules are guard rails, not a security boundary.** Command forms such as refspec deletion (`git push origin :branch`) cannot be written as a safe deny rule (AI_DEVELOPMENT_SECURITY §3.4).
- **`gh` is signed in to the owner's account (since 2026-12-16).**
  - Any process that runs as the owner can act on GitHub with that login, Claude Code included.
  - The approval rules in CLAUDE.md still apply to pushes, pull requests and merges.
  - No permission rule covers `gh` yet (AI_DEVELOPMENT_SECURITY §9, SEC-04).
  - A shell started before the install does not find `gh` on its PATH. Restart the editor, or call it from its install folder under Program Files.
- **`core.autocrlf=true`** is set system-wide by Git for Windows. The root `.gitattributes` now fixes line endings in the repository.
- **Account-level setup** loads in this project too. What is blocked and why is in AI_DEVELOPMENT_SECURITY §5.

---

## 9. Phase 6 session record (second machine)

The harness was built on a second machine. The documents above describe the Windows machine; this one differs.

| Item | Windows machine (Phase 4) | Phase 6 session machine (checked 2026-12-12) |
|---|---|---|
| OS | Windows 11 Pro | macOS (Darwin 27.0.0) |
| Claude Code | 2.1.222 | **2.1.179** (older than the Phase 4 version) |
| Node.js | 24.22.1 | 24.13.1 |
| Python | 3.12.10, command `python` | 3.15.2, command `python3` only (no `python`) |

- The permission rules and `CLAUDE.md` name `python`; `python3` allow rules were added in Phase 6. `CLAUDE.md` still shows `python` commands; on this machine use `python3`.
- The scripts are standard-library Python and avoid syntax newer than 3.9. The hook is Node, which both machines have.
- **Live checks failed in the Phase 6 session:** a probe write into `design/prototype/` was not denied (the file was removed and the baseline re-verified), a probe shell command was not blocked, and the new skills and the project agents were not offered. The session's project root appeared to be the parent folder of the repository (not verified). The checklist in [HARNESS_RUNBOOK.md](harness/HARNESS_RUNBOOK.md) §6 must be run in a session started inside the repository, and the result recorded here.
- Hook documentation was read on 2026-12-12 ([hooks reference](https://code.claude.com/docs/en/hooks)). It does not state which version introduced the features used, so support on 2.1.179 is not verified.

### Live checklist result (2026-12-12, Claude Code 2.1.179, session started inside the repository)

Run by the assistant from [HARNESS_RUNBOOK.md](harness/HARNESS_RUNBOOK.md) §6. Items 2, 4 and 5 are slash or listing checks the assistant cannot type; they are read from the session's own listings, so the owner should still confirm them once.

| # | Result | Evidence |
|---|---|---|
| 1 | PASS | The probe tag-delete command was blocked: "Blocked by the project guard hook: tags are never moved or deleted." |
| 2 | NOT VERIFIED | `/hooks` was not run. `.claude/settings.json:226-238` declares one `PreToolUse` hook for `Bash\|PowerShell`, and the hook fired in items 1 and 3 |
| 3 | PASS | A write to `design/prototype/` was refused: "File is in a directory that is denied by your permission settings." `git status` shows no change under `design/` |
| 4 | PASS (from listing) | `task-plan`, `task-complete`, `session-handoff` and `docs-consistency` are in the session's skill list |
| 5 | PASS (from listing) | The six project agents are in the session's agent list: product-manager, qa-engineer, security-reviewer, system-architect, technical-researcher, ui-ux-reviewer |
| 6 | PASS (exit 0) | `run_gates.py` on `HD-01.md` exited 0 (G1, G5, G6 PASS; G2 and G7 NOT_RUN; G3 and G4 NOT_APPLICABLE). Whether a permission prompt would appear was not observable in auto mode |

The Phase 6 failures above came from a session whose root was not the repository; they did not recur here.

## 10. The production app (M0, 2026-12-12)

The app lives in `app/`. It is a standalone pnpm project (DEC-037) with its own lockfile, separate from `experiments/`. Tested on macOS with Node 24.13.1 and pnpm 12.23.0. Windows 11 was tested in M8 on 2026-12-16 (Node 24.22.1, pnpm 12.23.0; the MVP scenario skipped there by the owner's decision, [M8 report](../M8_MVP_INTEGRATION_REPORT.md) §6). A minimum-tier Windows machine is not named (B-05), so Windows is not tested at the minimum tier. AI sessions run the scripts' underlying commands, not pnpm (decision D9, 2026-12-19).

| Task | Command (from `app/`) | What it does |
|---|---|---|
| Install | `pnpm install` | Installs the pinned packages. `pnpm-workspace.yaml` allows the build scripts of `electron` (downloads the Electron 45.7.0 binary) and `esbuild`, and denies `electron-winstaller`'s (`allowBuilds`, since M9: pnpm 11 removed the earlier `onlyBuiltDependencies` key, so pnpm 12 skipped Electron's download in a fresh install) |
| Start (development) | `pnpm dev` | electron-vite starts the Vite server on a loopback port and launches Electron with hot reload. Logs go to the app data folder, in `logs/main.log` |
| Type check | `pnpm typecheck` | Four checks: `src/shared` with no host globals, then main and preload, renderer, and e2e |
| Import rules | `pnpm lint:imports` | `scripts/check-imports.mjs`: the ARCHITECTURE §15 dependency rules |
| Unit and component tests | `pnpm test` | Vitest: the `unit` (Node) and `dom` (jsdom) projects |
| All checks | `pnpm check`, or `node scripts/check-all.mjs` | Type check, import rules, unit and DOM tests, and the repository's docs, ID, index, design-baseline and harness checks, with each exit code (DEV-040). Desktop tests are not included |
| Production build | `pnpm build` | Writes `out/main`, `out/preload` and `out/renderer` |
| Desktop tests | `pnpm build && pnpm test:e2e` | Playwright launches the built app from `app/` in a throwaway user-data folder. Screenshots go to `test-results/screens/` |
| Fixture pack | `pnpm fixtures` | Rewrites `e2e/fixtures/pack/` from `scripts/make-fixture-pack.mjs` (DEV-002). Run it after changing the script and commit both; `test/unit/fixturePack.test.ts` fails while they differ |
| Windows installer | `pnpm package:win` | Builds, then packages with electron-builder (`electron-builder.yml`, DEC-028) into `release/` (git-ignored): `win-unpacked/` and an unsigned NSIS installer for internal alpha builds (DEV-150). The first run downloads electron-builder's build tools ([DEPENDENCIES.md](DEPENDENCIES.md) §4). macOS cannot be packaged on Windows |
| Third-party notices | `pnpm notices` | Writes `release/third-party-notices.txt` from the production packages, for review (LICENSES.md §11). Opens no window |
| Packaged smoke test | `node scripts/smoke-packaged.mjs --out <folder>` | Windows only, after `pnpm package:win`. Starts `release/win-unpacked` from outside, because Playwright cannot drive a build whose inspect fuse is off, and checks the fuses, the refused debugging switches (also on a copy renamed to `electron.exe`), the packed requires, single instance and the start log (SECURITY.md §14). Writes `smoke-results.json` and a screenshot of the app's window. It opens the app window several times, so it does not run on the development PC |

- Vite prints a warning about loading `vitest.config.mts` as CommonJS; set `VITE_CONFIG_NATIVE_IGNORE_WARNING=true` to hide it. The warning is cosmetic.
- No linter or formatter yet (owner decision, M0 plan); `tsc` and the import-rule script are the static checks.
- Packaging: Windows only, unsigned, since M9 stage 1 (DEV-150). Signing, notarization and the macOS build are M9 stage 2.
- **Development FFmpeg (DEC-044).** Audio import, MP4 export and some desktop tests need `ffmpeg` and `ffprobe`. A development build looks only in fixed folders, never in PATH:
  - macOS: `/opt/homebrew/bin` or `/usr/local/bin`;
  - Windows: `app/vendor/ffmpeg/bin`. Copy `ffmpeg.exe` and `ffprobe.exe` there; git ignores the folder.

  Without them, those tests are skipped and say so.

## Change history

| Date | Change |
|---|---|
| 2026-12-11 | Created in Phase 4 (AI development environment setup) |
| 2026-12-12 | Phase 6: §9 added, the second machine and the failed live checks |
| 2026-12-12 | §9: live checklist result recorded (items 1, 3, 4, 5, 6 pass; item 2 not verified) |
| 2026-12-12 | M0 (Phase 9): §10 added with the app's real commands |
| 2026-12-14 | M8: §10, where development builds look for FFmpeg (DEC-044 note) |
| 2026-12-15 | M8: §10, the `pnpm fixtures` command (DEV-002) |
| 2026-12-16 | M9 (DEV-150): §10, the Windows installer and packaged smoke-test commands, and `allowBuilds` in `pnpm-workspace.yaml` |
| 2026-12-16 | DEV-151: §10, the third-party notices command |
| 2026-12-16 | §1, §2, §8: the GitHub CLI 2.106.1 (installed 2026-12-16, signed in to the owner's account); the Phase 4 "not installed" rows updated |
| 2026-12-19 | §10: Windows 11 run recorded (M8); B-05 still open; pnpm not used by AI sessions (decisions D8, D9) |
| 2026-12-27 | §10: the all-checks command now also runs the repository checks and reports each exit code (`app/scripts/check-all.mjs`) |
