# AI-assisted development workflow

How MotionStudio AI is developed with Claude Code: who does what, how agents collaborate, the reusable workflows and rules, the Git workflow, and how cost is kept down. It is written for the project owner and for the main Claude Code session.

- **Date:** 2026-12-11 · **Decisions:** DEC-010 (environment), DEC-011 (MCP), DEC-012 (permissions), all PROPOSED. DEC-006 (Git branching) applies.
- **Related:** [AGENT_REGISTRY.md](AGENT_REGISTRY.md), [CONTEXT_MANAGEMENT.md](CONTEXT_MANAGEMENT.md), [MCP_CONFIGURATION.md](MCP_CONFIGURATION.md), [DEVELOPMENT_ENVIRONMENT.md](DEVELOPMENT_ENVIRONMENT.md), [AI_DEVELOPMENT_SECURITY.md](../06-quality/AI_DEVELOPMENT_SECURITY.md)

## 1. Roles

| Role | Who | Does | Does not |
|---|---|---|---|
| Product owner | The project owner | Sets requirements and priorities; approves decisions, installs, commits, pushes and merges | — |
| Orchestrator | Claude Code, main session | Loads context; selects and briefs agents; consolidates; edits files; runs checks; reports | Decide for the owner; install, download, commit or push without approval |
| Specialist agents | The six project agents (AGENT_REGISTRY) | Analyse and review within their responsibility; report with evidence | Edit files; start other agents; contact services outside their tools |

## 2. Collaboration process

Steps 3 to 8 are used only as needed (§3). The `team-review` skill carries out steps 2 to 9.

| # | Step | Who | Output |
|---|---|---|---|
| 1 | Provide the requirement or question | Owner | A request, with priorities and constraints |
| 2 | Load the relevant context | Orchestrator | The IDs and documents in scope (CONTEXT_MANAGEMENT §5) |
| 3 | Analyse the requirement | product-manager | Scope, criteria, gaps, traceability |
| 4 | Verify technical assumptions | technical-researcher | Sourced claim table, experiment proposals |
| 5 | Propose architecture | system-architect | Options, interfaces, draft decision records (PROPOSED) |
| 6 | Check design implications | ui-ux-reviewer | Design compliance findings, missing states |
| 7 | Define acceptance criteria and tests | qa-engineer | Acceptance tests, evidence plan |
| 8 | Evaluate risks | security-reviewer | Findings with severity and fixes |
| 9 | Consolidate | Orchestrator | One report: decisions needed, findings, conflicts, proposed changes |
| 10 | Review and approve | Owner | Approval or changes. The orchestrator then applies the approved changes and records the decisions |

## 3. Choosing agents

Use the fewest agents that cover the task. Most tasks need none or one.

| Task | Agents |
|---|---|
| Small documentation fix, wording, index update | none: orchestrator plus the `doc-update` skill |
| A single technical fact | none: orchestrator plus the `tech-research` skill; delegate only for multi-source research |
| Requirement analysis | product-manager, qa-engineer; plus ui-ux-reviewer if screens change |
| Architecture proposal | technical-researcher, then system-architect, then security-reviewer; plus qa-engineer for testability |
| Design question, UI review | ui-ux-reviewer; plus product-manager if scope is affected |
| Experiment plan (TE-xx) | technical-researcher, system-architect, qa-engineer; plus security-reviewer for sidecars, IPC or downloads |
| A change to the AI configuration | security-reviewer |
| A "done" claim | qa-engineer |

Limits:
- **At most four agents per review,** unless the owner asks for more.
- **Run agents in parallel only when their inputs are independent.**
- **Brief each agent with exact files, never "the repository".**

## 4. Resolving conflicts

When agents disagree, the orchestrator applies this order:
1. approved requirements and design;
2. accepted decisions;
3. blocking security findings;
4. verified evidence;
5. judgement.

If the order does not settle it, the owner gets both options with their trade-offs and a recommendation. Agents never resolve a conflict by changing an approved requirement or the design.

## 5. Concurrent work

- **Now: a single writer.** Only the main session edits files, so the agents can work in parallel without touching the same files.
- **Later: writing agents in worktrees.** When writing agents are added (AGENT_REGISTRY §4), each works in its own Git worktree:
  - `claude --worktree <name>`, or `isolation: worktree` in the agent file;
  - worktrees live under `.claude/worktrees/`, which is gitignored, on `worktree-<name>` branches.
- **Documented worktree caveats:**
  - gitignored files such as `.env` are not copied unless listed in `.worktreeinclude`;
  - reusing a worktree name overwrites its branch;
  - agents in worktrees do not load the worktree's own `CLAUDE.md` and rules.

  A new decision will set the merge rules before the first writing agent starts.

## 6. Reusable workflows

### 6.1 Active skills (`.claude/skills/`)

Each skill file is authoritative; this table summarises it.

| Skill | Trigger | Inputs | Steps (short) | Tools | Output | Validation | On failure | Done when |
|---|---|---|---|---|---|---|---|---|
| `team-review` | A task needs more than one specialist view | Question, artifacts, IDs | Frame → select agents → order → brief → consolidate → present → apply after approval | Agent, Read, Grep | Consolidated report for the owner | Every claim sourced or marked; conflicts resolved or escalated | Re-brief once, then NOT VERIFIED; stop on install or push requests | The owner has a decision-ready report |
| `tech-research` | Before stating any technical fact | Question, IDs, depth | Check recorded research → official sources → Context7 for APIs → claim table → experiments | Read, WebFetch, WebSearch, Context7 | Claim table, licence and hardware notes, experiments | Each VERIFIED claim has a source and date | NOT VERIFIED or CONFLICTING; never fill gaps from memory | Every question sourced or marked |
| `doc-update` | Any change to `docs/` or the AI configuration documents | The change and its authoritative document | Locate → route decisions → edit → decision-log rules → change history → INDEX → `check_docs.py` → design check if needed → report | Read, Edit, Write, Bash (checks) | Updated documents, check output | `check_docs.py` passes | Fix and re-run; never commit with failures | Index and change history updated; check passes |
| `task-plan` | A task is assigned, or "plan DEV-xxx" | Task ID | Find task → record → load context → readiness (G1) → plan → AWAITING_APPROVAL | Read, Grep, scripts | Task record and plan | `validate_task.py` | Missing criteria or dependency: BLOCKED, ask | Plan approved by the owner |
| `task-complete` | Work on a task is finished | Task record | Gates → review → evidence → completion check → report | scripts, advisory agents | Evidence file, completion report | `run_gates.py`, `check_completion.py` | Two attempts per cause, then BLOCKED | Owner approves |
| `session-handoff` | End of a session, or resuming | Task record | Write from `git status` / verify with `check_handoff.py` | Bash (read-only), scripts | Handoff file | `check_handoff.py` | Differences are listed, not resolved silently | Handoff matches the repository |
| `docs-consistency` | Before committing docs; after harness changes | Changed documents | Run the three doc scripts → report | scripts | Command table and findings | The scripts' exit codes | Fix only files in scope | All exit 0 |

### 6.2 Deferred workflows

Phase 6 created `task-plan`, `task-complete`, `session-handoff` and `docs-consistency` (DEC-031). Everything in the table below stays deferred; the harness documents prepare, but do not activate, the experiment and code workflows ([EXECUTION_WORKFLOW.md](harness/EXECUTION_WORKFLOW.md) §2).

These are created when their trigger arrives, with the owner's approval, an update to this table and a validation run.

| Workflow | Trigger | Notes |
|---|---|---|
| Requirements analysis | Phase 5, if `team-review` with product-manager proves too general | Could become a skill that writes feature specifications |
| Architecture review | Phase 5 and the proof of concept | `team-review` covers it for now |
| UI/UX review | First implemented screen | Screenshot comparison steps, including Playwright if approved |
| Feature development | First REQ build (REQ-01) | Branch → tests first from the criteria → implement → checks → review → owner approval |
| Bug investigation | First defect in app code | Reproduce → evidence → root cause → fix with a regression test |
| Code review | First app code | Use the built-in `/code-review` and `/security-review` first; add a project skill only for gaps |
| Test execution | First test runner (TE-01) | Commands, evidence format, results location (DEC-004) |
| AI model integration | TE-04 | Model download approval, checksums, VRAM and latency records |
| Animation testing | TE-03 and REQ-07 | Frame-exact comparisons, scrubbing budget |
| Video export testing | TE-07 and REQ-11 | Preset matrix, preview and export parity, licence check |
| Release preparation | Before the first installer | Packaging, signing, release notes |

### 6.3 Rules (`.claude/rules/`)

| Rule | Loads for | Status |
|---|---|---|
| `design-baseline` | `design/**` | Active |
| `documentation` | `docs/**` | Active |
| `ai-config` | `.claude/**`, `.mcp.json`, `CLAUDE.md` | Active |
| Architecture (layering, the IPC contract) | App source, once it exists | Deferred; PROVISIONAL until DEC-001, DEC-002 and DEC-009 are accepted |
| TypeScript | `**/*.ts`, `**/*.tsx` | Deferred; PROVISIONAL (DEC-001) |
| React | Renderer components | Deferred; PROVISIONAL (DEC-001, DEC-002) |
| Electron security | Main process and preload | Deferred; PROVISIONAL (DEC-001; TR-07) |
| Python | Sidecars | Deferred; PROVISIONAL (DEC-009) |
| Testing | Test files | Deferred; PROVISIONAL (DEC-004) |
| AI model integration, local-first | AI services | Deferred; PROVISIONAL (DEC-009, REQ-08, REQ-09) |

Git workflow rules are in `CLAUDE.md` (they always apply) and in §8.

### 6.4 Hooks

**Phase 6 update (DEC-031):** one `PreToolUse` hook (`scripts/harness/hooks/guard-bash.js`, matcher `Bash|PowerShell`) blocks destructive Git forms and shell writes to `design/prototype/`. It is a pattern check, not a sandbox. Configured and tested as a script; **not yet confirmed to load in a live session** ([HARNESS_RUNBOOK.md](harness/HARNESS_RUNBOOK.md) §6).

There were no project hooks in Phase 4:
- the permission rules do the enforcing;
- hooks add a shell process to every matching tool call;
- the owner's account already runs its own hooks.

**Candidates,** each needing approval and testing on Windows:
- a PreToolUse guard for dangerous Git commands, if the rules prove insufficient;
- a formatter after edits, once code exists;
- a session-start reminder of the branch and stage.

## 7. Approvals

| Action | Approval |
|---|---|
| Install a dependency, tool, plugin or MCP server | Owner, before |
| Download an AI model or runtime | Owner, before (B-02) |
| Use a paid or cloud AI service | Owner, before. There is no automatic cloud fallback |
| Change global or user settings, or update Claude Code | Owner, before |
| Commit | Owner, each time. The ask rule prompts for it |
| Push, merge, tag | Owner, each time. The ask rule prompts; force and delete forms are denied |
| Accept a decision (PROPOSED → ACCEPTED) | Owner, after the validation listed in the entry |
| Change the approved design or requirements | Owner; recorded in `design/docs/` |
| Start a new phase | Owner |

## 8. Git workflow

This builds on DEC-006.

| Topic | Rule |
|---|---|
| Baseline | `main` at `41a3bfb`, tagged `design-v2-baseline`. Never moved or rewritten |
| Branches | `docs/<topic>`, `chore/<topic>`, `feat/req-XX-<topic>`, `fix/<topic>`, `poc/<topic>` (experiments, throwaway), and `worktree-<name>` (agent worktrees, later). Branch from the latest approved work |
| Commits | Small and focused; an imperative summary line; the body cites REQ, finding and decision IDs; a co-author trailer for AI-assisted commits; only with the owner's approval |
| Review | Before a commit, the orchestrator reports the diff and the check results. For security-relevant changes, security-reviewer reviews first |
| Pull requests | Opened on GitHub when a branch is ready for `main`. The description lists the changes, the checks run and the decisions affected |
| Merge approval | The owner merges into `main` after the checks pass. Merge style (squash or merge commit) is still open in DEC-006 |
| Conflicts | Resolve on the feature branch; never on `main`, never by force-push. Conflicting documentation is settled by the authoritative document (CONTEXT_MANAGEMENT §2) |
| Rollback | `git revert` the commit, on a branch, through the normal review. No `reset --hard`, no rewriting pushed history |
| Never | Force-push, delete branches or tags, move tags, rewrite pushed history, `git clean`, `filter-branch` (denied in settings) |
| Server-side protection | Recommended: GitHub rulesets protecting `main` and tags. Permission rules guard the assistant; rulesets protect against every client |

## 9. Cost and resource management

**App commands.** AI sessions run the app checks with `node` directly, one command at a time, not through `pnpm`, because the project asks the owner before any `pnpm` command. The list is in `CLAUDE.md` under "Testing and evidence". Keep it in step with the scripts in `app/package.json`.

**Claude Code usage**, the development cost: the owner's Claude subscription or API usage, spent while building the app.
- **Delegate only when it pays.** An agent costs a fresh context. Use one for broad reading (its context stays separate) or a distinct responsibility, not for lookups the orchestrator can do in a few calls.
- **Pick the model by need.** The session default is `opusplan` at medium effort: Opus in plan mode for architecture, security and design decisions; Sonnet for implementation, analysis, research, review and QA. Switch to `/model opus` only when Sonnet fails twice on the same clear prompt.
- **Keep sessions short.** One task per session. Before the context passes about 70%, write a short handoff to a file and `/clear`; long sessions re-read their whole context on every turn.
- **Keep output short.** Show changed code as edits or diffs, not whole files, and trim command output (`tail`, `grep`).
- **Limit parallel agents.** At most four per review; parallel only when independent.
- **Avoid repeated work.**
  - Check the recorded research before researching again.
  - Extend the assessment documents instead of rescanning the prototype.
  - Pass summaries between agents.
- **Keep project status out of `CLAUDE.md`.** The history of phases and approvals is in [PROJECT_STATUS.md](PROJECT_STATUS.md); `CLAUDE.md` holds only what is open and the standing decisions (DEC-064).
- **Keep the context small.** Short `CLAUDE.md`, path-scoped rules, targeted reads, `/compact` and `/clear`, blocked unrelated MCP servers (CONTEXT_MANAGEMENT §7).
- **Use MCP sparingly.** Context7 is free up to 1,000 calls a month, so ask narrow, specific questions and do not repeat lookups already recorded.
- **Headless runs** (`claude -p`) get a `--max-budget-usd` limit and `--strict-mcp-config`.

**MotionStudio AI runtime cost**, the product cost: what the app will cost its users to run.
- It is local-first: local models through Ollama and Python sidecars cost compute, not money.
- Paid cloud AI is optional, needs confirmation before each paid call (REQ-08), and has no automatic fallback.
- These costs are designed in Phase 5 and the experiments. They are separate from development usage and must never be mixed into it: no paid AI APIs are configured for development.

---

## Change history

| Date | Change |
|---|---|
| 2026-12-11 | Created in Phase 4 |
| 2026-12-11 | §9: Sonnet as the default session model, Opus by need through `opusplan`; added short-session and short-output guidance |
| 2026-12-11 | §9: default session model changed from Sonnet to `opusplan` |
| 2026-12-11 | `team-review` briefs now set a 400-word report limit |
| 2026-12-12 | Phase 6: four skills added (§6.1); §6.2 and §6.4 updated for the harness (DEC-031) |
| 2026-12-13 | §9: AI sessions run app checks with `node`, not `pnpm`; command list added to `CLAUDE.md` (owner approved) |
| 2026-12-27 | §9: project status moved from `CLAUDE.md` to PROJECT_STATUS.md (DEC-064; owner approved) |
| 2026-12-27 | `task-complete`: the gate script now runs G3 for `code` tasks (QUALITY_GATES §4; owner approved) |
