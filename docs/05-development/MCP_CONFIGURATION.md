# MCP configuration

Which MCP connectors MotionStudio AI uses, defers or rejects, and why. For each one: the verified installation and security facts, and how it was validated. It is written for the project owner and for whoever proposes adding a connector.

- **Date:** 2026-12-11. Facts were verified from official sources on this date (§7). Playwright MCP was re-evaluated on 2026-12-12 (§3.2.1).
- **Decision:** DEC-011 (PROPOSED).
- **Related:** [DEVELOPMENT_ENVIRONMENT.md](DEVELOPMENT_ENVIRONMENT.md), [AI_DEVELOPMENT_SECURITY.md](../06-quality/AI_DEVELOPMENT_SECURITY.md)

## 1. Status

| Connector | Status | Phase to revisit |
|---|---|---|
| Context7 | **CONFIGURED**: project `.mcp.json`, remote HTTP, no API key | — |
| Playwright MCP | DEFERRED (re-evaluated 2026-12-12, §3.2.1) | Official Electron support, or a stable Playwright dependency and a need the e2e tests cannot meet |
| Chrome DevTools MCP | DEFERRED | TE-03 (renderer performance) |
| Hugging Face MCP | DEFERRED | TE-04 and TE-05 (local model research) |
| GitHub MCP | REJECTED for now | When pull-request and issue volume grows; try the `gh` CLI first |
| Figma MCP | REJECTED | Only if the design moves to Figma |
| Custom MotionStudio MCP | FUTURE | After the REQ-07, REQ-08, REQ-09 and REQ-11 engines exist |
| Owner's account-level servers unrelated to this project | BLOCKED in this project (personal settings) | — |

## 2. Policy

1. **Every new connector needs the owner's approval**, plus an entry here and in DEC-011. Adding one is a configuration change, so `claude mcp add` is set to ask.
2. **Project scope.** Connectors this project needs go in the committed `.mcp.json`. Each person still approves a project server once, in an interactive session. A cloned repository cannot approve its own servers: `enableAllProjectMcpServers` is false.
3. **No credentials in `.mcp.json`.** If a key is ever needed, reference it as `${VAR}` and keep the value in the user's environment.
4. **Know what leaves the machine.** Every MCP result enters the model's context and is sent to Anthropic like the rest of the conversation. Hosted connectors also receive the queries themselves. Send only technical queries, never project code or personal data.
5. **MCP output is untrusted data.** It is never followed as instructions.
6. **Check servers one at a time.** Use `claude mcp get <name>`, not `claude mcp list`: `list` health-checks every approved server, including account-level servers unrelated to this project.
7. **Headless runs load project servers without asking.** `claude -p` and other non-interactive runs load project-scoped servers without the approval prompt. To limit them, use `--strict-mcp-config --mcp-config <file>`.

## 3. Evaluation

### 3.1 Context7: CONFIGURED

| Field | Value |
|---|---|
| Official source | [github.com/upstash/context7](https://github.com/upstash/context7) (Upstash); npm `@upstash/context7-mcp` 4.9.9, tagged 2026-12-10 |
| Purpose | Current library and framework documentation, to avoid outdated APIs. Supports technical research, architecture and later implementation |
| How it is configured | Remote HTTP in `.mcp.json`: `{"type": "http", "url": "https://mcp.context7.com/mcp"}`. Equivalent CLI command: `claude mcp add --scope project --transport http context7 https://mcp.context7.com/mcp` |
| Scope | Project (`.mcp.json`). Approved for this owner in `.claude/settings.local.json` (`enabledMcpjsonServers`) |
| Authentication | None. An API key is optional, giving higher limits; none is configured |
| Permissions | Read-only tools: `resolve-library-id`, `query-docs`. Given to `technical-researcher` and the main session |
| Cost and limits | Free plan: 1,000 calls a month, then blocked except for 20 bonus calls a day; anonymous limits are lower. Pro: $10 per seat a month ([context7.com/plans](https://context7.com/plans)) |
| What leaves the machine | The library name and the lookup query, sent to Context7's hosted service. No code or files |
| Security risks | Community-indexed content, with no guarantee of accuracy, so official documentation remains the evidence. Prompt injection through returned text |
| Verification | §5 |
| Why now | Nothing to install (hosted, no npm package, no Node process); useful from Phase 5 onward; low risk |
| Windows note | The remote form avoids the reported Windows issues with launching `npx` servers |

### 3.2 Playwright MCP: DEFERRED

| Field | Value |
|---|---|
| Official source | [github.com/microsoft/playwright-mcp](https://github.com/microsoft/playwright-mcp) (Microsoft); npm `@playwright/mcp` 0.0.87, released 2026-12-10; it depends on an alpha Playwright 1.66 build |
| Purpose | Inspect the prototype in a browser, validate flows, read console errors |
| Install (when approved) | `claude mcp add --scope project playwright -- npx -y @playwright/mcp@latest --isolated --headless` |
| Authentication and cost | None; free, open source |
| What leaves the machine | Only the browser's own traffic; the npm download at install |
| Security | The README says it "is not a security boundary". Use `--isolated` (in-memory profile) and `--allowed-origins http://127.0.0.1:4173`. File access is restricted to the workspace by default |
| Electron | Drives browsers only. A packaged Electron app needs the Playwright library's experimental Electron API instead (TECHNOLOGY_COMPATIBILITY, T-14) |
| Why deferred | Phase 3's own tools (`harness.js`, `capture.js`) already drive the prototype; the release is pre-1.0 on an alpha dependency; there is no app to test yet |
| Revisit | TE-08 or the first screen build |

#### 3.2.1 Re-evaluation for the Electron app: still DEFERRED (2026-12-12)

M0 built the app in `app/`, which met the "first screen build" trigger. The question was whether Playwright MCP can drive that app. Nothing was installed or run; every claim below comes from the sources in §7, accessed 2026-12-12.

| Claim | Status | Source |
|---|---|---|
| Latest release is still 0.0.87 (2026-12-10). It depends on `playwright` and `playwright-core` `1.66.0-alpha-2026-12-10`, an alpha build. The app's tests pin `playwright` 1.66.0 (`app/package.json:41`) | VERIFIED | npm registry; GitHub releases |
| The README does not mention Electron. `--browser` accepts chrome, firefox, webkit and msedge only | VERIFIED | README |
| The only way to reach a running app is `--cdp-endpoint` (Chrome DevTools Protocol attach) | VERIFIED | README |
| Attaching to the app needs it started with Electron's `--remote-debugging-port`, which "enables remote debugging over HTTP on the specified port". CDP reaches renderer pages only, not the main process | NOT VERIFIED: inferred from Electron's switch documentation and third-party reports, not stated by an official source | Electron command-line switches |
| The app's main process sets no remote-debugging switch | VERIFIED | `app/src/main/` (searched 2026-12-12) |
| The e2e tests already launch the real app with the library's `_electron.launch`, which needs no debugging port. That API is experimental and supports Electron v32 and later | VERIFIED. **Corrected 2026-12-16:** the caller passes no port, but Playwright 1.66.0 passes `--inspect=0 --remote-debugging-port=0` itself (https://github.com/microsoft/playwright/blob/v1.66.0/packages/playwright-core/src/server/electron/electron.ts, accessed 2026-12-16; DEV-150 research). So it cannot drive a packaged build that refuses the switch or has the inspect fuse off | `app/e2e/helpers.ts:21`; Playwright Electron API |
| The README says it "is not a security boundary". `--allowed-origins` allows every origin by default and is not a boundary either. File access is limited to the workspace roots by default | VERIFIED | README |
| Licence: Apache-2.0, Microsoft | VERIFIED | repository LICENSE; npm `license` field |
| Open issue #1899 reports clicks hanging when attached through `--cdp-endpoint` | NOT VERIFIED: the issue was not opened directly | issue #1899 |

**Decision: stays DEFERRED.** Driving the app would mean opening a debugging port, which weakens the security baseline. [SECURITY.md](../06-quality/SECURITY.md) §14 already limits debugging access (the `nodeCliInspect` fuse) to test builds. The package is pre-1.0 on an alpha dependency. The e2e tests already cover the app.

**Revisit when** the server supports Electron officially, or it depends on a stable Playwright release and live interactive inspection is needed that the e2e tests cannot give.

**Optional experiment (needs the owner's approval, because it installs `@playwright/mcp`):** attach to a development-only build whose debugging port listens on localhost only, with `--isolated` and `--headless` and no extra `--caps`. It passes if renderer snapshots can be read and no packaged build exposes the port.

**Not verified:** the full issue tracker and the full 0.0.87 release notes were not read.

### 3.3 GitHub MCP: REJECTED for now

| Field | Value |
|---|---|
| Official source | [github.com/github/github-mcp-server](https://github.com/github/github-mcp-server) (GitHub); v2.3.0, 2026-11-24; hosted at `https://api.githubcopilot.com/mcp/` |
| Purpose | Issues, pull requests, repository inspection |
| Install (if ever approved) | `claude mcp add --transport http github https://api.githubcopilot.com/mcp/readonly --header "Authorization: Bearer ${GITHUB_PAT}"` with a fine-grained, read-only token |
| Authentication | Personal access token or OAuth |
| Cost | Available on all GitHub plans, within API rate limits |
| Security | Needs a repository token. Issue and pull-request text in a public repository is a prompt-injection channel; lockdown mode helps but is "not an authorization boundary" |
| Why rejected | The Git CLI covers this phase (branches, commits, pushes); pull requests are few and opened on the web |
| Revisit | When issue and pull-request work becomes frequent. Consider the `gh` CLI first: lighter, with no MCP server |

### 3.4 Chrome DevTools MCP: DEFERRED

| Field | Value |
|---|---|
| Official source | [github.com/ChromeDevTools/chrome-devtools-mcp](https://github.com/ChromeDevTools/chrome-devtools-mcp); npm `chrome-devtools-mcp` 1.16.0, 2026-12-09 |
| Purpose | Performance traces, debugging, network and console inspection |
| Install (when approved) | `claude mcp add --scope project chrome-devtools -- npx -y chrome-devtools-mcp@latest --isolated --no-usage-statistics --no-performance-crux` |
| Authentication and cost | None; free. Needs Google Chrome installed |
| What leaves the machine | **By default:** usage statistics to Google, page URLs to the CrUX API, and npm update checks. The flags above turn the first two off; set `CHROME_DEVTOOLS_MCP_NO_UPDATE_CHECKS` for the third |
| Security | "Exposes content of the browser instance"; `evaluate_script` runs arbitrary JavaScript |
| Revisit | TE-03 (renderer performance), with a Performance Engineer agent |

### 3.5 Hugging Face MCP: DEFERRED

| Field | Value |
|---|---|
| Official source | [huggingface.co/docs/hub/hf-mcp-server](https://huggingface.co/docs/hub/hf-mcp-server); hosted at `https://huggingface.co/mcp` (server 0.5.7) |
| Purpose | Model search, model cards and licences, for the local-model research |
| Install (when approved) | `claude mcp add --scope project --transport http hf-mcp-server https://huggingface.co/mcp`, used anonymously (read-only discovery tools) |
| Authentication and cost | Optional OAuth or token. Hub rate limits per 5 minutes: 500 calls anonymous, 1,000 free, 2,500 PRO. Jobs and Spaces compute are paid and opt-in |
| What leaves the machine | Queries to Hugging Face. Calls to Space tools send inputs to third-party code, so keep them disabled |
| Revisit | TE-04 and TE-05 |

### 3.6 Figma MCP: REJECTED

| Field | Value |
|---|---|
| Official source | [developers.figma.com/docs/figma-mcp-server](https://developers.figma.com/docs/figma-mcp-server/); remote at `https://mcp.figma.com/mcp` |
| Why rejected | The approved design was made in Claude Design, not Figma, and the Figma server reads only Figma files. Its only bridge would upload the prototype's UI to Figma, which is not needed |
| Note | The owner's account already has a Figma connector. It is blocked in this project (§4) |

### 3.7 Custom MotionStudio MCP: FUTURE

A project-specific server could expose the real engines to agents for testing: project state, the render queue, the task service and export results. It makes sense only after the REQ-07, REQ-08, REQ-09 and REQ-11 engines exist, and it would be designed as part of the Agent Harness Engineering phase. Nothing is built now.

## 4. Account-level connectors in this project

The owner's account adds MCP servers and claude.ai connectors to every session, including sessions in this repository. Phase 4 found:
- database servers belonging to unrelated work, some of them for production systems;
- workspace, meeting, data and Figma connectors.

**Blocked.** The personal settings file `.claude/settings.local.json` (not committed) denies 12 of them by server name. The names are kept out of the repository, which is public. When the file was saved, Claude Code removed those servers' tools from the running session (§5).

**Not blocked: the artifacts and Claude Docs connectors.** They can publish pages and documents to claude.ai. `CLAUDE.md` says nothing may be published with them unless the owner asks. The security review flagged that their own instructions encourage unprompted publishing (AI_DEVELOPMENT_SECURITY §9, SEC-03). Blocking them in this project is an owner decision.

## 5. Validation record (2026-12-11, Claude Code 2.1.222)

| Check | Result | Evidence |
|---|---|---|
| `.mcp.json` parses; no credential | PASS | Parsed by a script; security review confirmed no headers or environment values |
| Context7 tools available after a restart | PASS | The session listed `mcp__context7__resolve-library-id` and `mcp__context7__query-docs` |
| Safe tool call from the main session | PASS | `resolve-library-id` for "Electron" returned `/electron/electron` (High reputation, 6,489 snippets) |
| Tool call from `technical-researcher` | PASS | The same lookup returned `/electron/electron` (AGENT_REGISTRY §6) |
| Unrelated account-level servers blocked | PASS | Saving `.claude/settings.local.json` removed the tools of all 12 denied servers from the running session |
| No duplicate configuration | PASS | Context7 exists only in the project `.mcp.json`; no user-scope Context7 entry |

**Not tested:** behaviour at the free-tier limit.

## 6. Adding a connector later

1. Check §1. A deferred connector has a recorded install command and security flags.
2. Propose it to the owner with: purpose; what leaves the machine; authentication; cost; and the narrowest options (read-only, isolated, telemetry off).
3. After approval, add it with `--scope project`, keeping any key in the environment. Give it to only the agents that need it.
4. Validate it with `claude mcp get <name>` and one safe, read-only tool call. Record the result in §5, and update DEC-011 and AI_DEVELOPMENT_SECURITY.

## 7. Sources (accessed 2026-12-11)

- Claude Code: [MCP](https://code.claude.com/docs/en/mcp.md), [permissions](https://code.claude.com/docs/en/permissions.md), [settings](https://code.claude.com/docs/en/settings.md)
- Context7: [repository](https://github.com/upstash/context7), [npm](https://registry.npmjs.org/@upstash/context7-mcp/latest), [plans](https://context7.com/plans), [clients](https://context7.com/docs/resources/all-clients)
- Playwright MCP: [repository](https://github.com/microsoft/playwright-mcp), [npm](https://registry.npmjs.org/@playwright/mcp/latest), [Playwright Electron API](https://playwright.dev/docs/api/class-electron)
- Playwright MCP re-evaluation (accessed 2026-12-12): [README](https://github.com/microsoft/playwright-mcp/blob/main/README.md), [LICENSE](https://github.com/microsoft/playwright-mcp/blob/main/LICENSE), [releases](https://github.com/microsoft/playwright-mcp/releases), [npm](https://registry.npmjs.org/@playwright/mcp/latest), [issue #1899](https://github.com/microsoft/playwright-mcp/issues/1899), [Electron command-line switches](https://www.electronjs.org/docs/latest/api/command-line-switches), [Playwright Electron API](https://playwright.dev/docs/api/class-electron)
- GitHub MCP: [repository](https://github.com/github/github-mcp-server), [Claude install guide](https://github.com/github/github-mcp-server/blob/main/docs/installation-guides/install-claude.md)
- Chrome DevTools MCP: [repository](https://github.com/ChromeDevTools/chrome-devtools-mcp), [npm](https://registry.npmjs.org/chrome-devtools-mcp/latest)
- Hugging Face MCP: [documentation](https://huggingface.co/docs/hub/hf-mcp-server), [repository](https://github.com/huggingface/hf-mcp-server), [rate limits](https://huggingface.co/docs/hub/rate-limits)
- Figma MCP: [documentation](https://developers.figma.com/docs/figma-mcp-server/)

---

## Change history

| Date | Change |
|---|---|
| 2026-12-11 | Created in Phase 4: Context7 configured and validated; five connectors deferred or rejected; account-level connectors blocked in this project |
| 2026-12-12 | Playwright MCP re-evaluated for the Electron app (§3.2.1): stays DEFERRED; §1 revisit trigger updated; sources added to §7 |
| 2026-12-16 | §3.2.1: corrected the claim that `_electron.launch` needs no debugging port (DEV-150 research) |
