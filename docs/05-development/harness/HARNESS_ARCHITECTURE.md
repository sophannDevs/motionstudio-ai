# Development harness architecture

The Phase 6 design of Harness A: the controls that make Claude Code and the project agents plan, change, check and report work on MotionStudio AI in a repeatable way. It is written for the project owner and for any session that does development work.

- **Status:** PROPOSED (DEC-031) · **Responsible role:** Lead orchestrator · **Approver:** project owner · **Date:** 2026-12-12
- **Related:** [TASK_LIFECYCLE.md](TASK_LIFECYCLE.md) · [AGENT_ROUTING.md](AGENT_ROUTING.md) · [EXECUTION_WORKFLOW.md](EXECUTION_WORKFLOW.md) · [QUALITY_GATES.md](QUALITY_GATES.md) · [APPROVAL_POLICY.md](APPROVAL_POLICY.md) · [AI_DEVELOPMENT_WORKFLOW.md](../AI_DEVELOPMENT_WORKFLOW.md) · [AI_DIRECTOR_HARNESS.md](../../04-engines/AI_DIRECTOR_HARNESS.md) (Harness B)

## 1. Principles

1. **Native first.** Claude Code's own features, then repository instructions, then small scripts. No agent framework (DEC-031).
2. **Say what is enforced.** Each control below is marked ENFORCED (a permission rule, a hook or a script that fails) or ADVISORY (an instruction the model is asked to follow). Advisory controls are not security controls.
3. **Evidence, not claims.** A task is complete when gates have PASS results backed by commands that exited 0, or by a named review, and the owner approves.
4. **One writer.** The main session edits files; the six project agents advise (AGENT_REGISTRY).
5. **Light.** Nothing here runs on every edit, installs anything or calls a paid service.

## 2. Components

| Component | What it is | Kind | Control |
|---|---|---|---|
| Context manager | Source-of-truth order and per-task loading ([CONTEXT_POLICY.md](CONTEXT_POLICY.md)); `CLAUDE.md`, path-scoped rules | Repository instruction; native rules | ADVISORY |
| Task manager | One record per active task in `docs/05-development/tasks/`, IDs from [TASKS.md](../TASKS.md); `validate_task.py` | Deterministic script | ENFORCED when the script is run |
| Orchestrator | The main session picks agents by [AGENT_ROUTING.md](AGENT_ROUTING.md) | Native subagents and instruction | ADVISORY |
| Workflow manager | Skills `task-plan`, `task-complete`, `session-handoff`, `docs-consistency` (plus the Phase 4 three) | Reusable skills | ADVISORY |
| Permission manager | `deny`, `ask` and `allow` rules, bypass mode locked | Native project configuration | ENFORCED by Claude Code |
| Shell guard | `scripts/harness/hooks/guard-bash.js`, a `PreToolUse` hook on Bash and PowerShell | Supported hook plus script | ENFORCED once loaded; **live load not yet verified** (§4) |
| Quality gates | G1 to G7 ([QUALITY_GATES.md](QUALITY_GATES.md)); `run_gates.py`, `check_completion.py` | Deterministic scripts | ENFORCED when run; running them is advisory |
| Evidence manager | `docs/05-development/evidence/<ID>.json` ([EVIDENCE_POLICY.md](EVIDENCE_POLICY.md)) | Script output plus review entries | ENFORCED by `check_completion.py` |
| Evaluation framework | [HARNESS_EVALUATION.md](HARNESS_EVALUATION.md); 44 unit tests | Scripts and manual scenarios | Partly automated |
| Session recovery | Handoff template; `check_handoff.py` | Template and script | ENFORCED when run |
| Git integration | Branch naming (DEC-006), protected history | Permission rules; instructions | History rules ENFORCED by deny rules; the rest ADVISORY |
| Cost management | Selective agents, scripts for mechanical checks, bounded retries | Instruction | ADVISORY |
| Human approval | The owner approves plans, scope changes and completion | Manual | Manual, plus `ask` rules |
| CI check | `.github/workflows/harness.yml` runs the docs check and unit tests on pull requests | Optional CI | Runs only after a push; not yet run |

## 3. Architecture

```mermaid
flowchart TB
  Owner([Owner: requirements, approvals])
  subgraph Session[Claude Code main session - only writer]
    Ctx[Context: CLAUDE.md, rules, source-of-truth order]
    Skills[Skills: task-plan, task-complete, session-handoff, docs-consistency]
    Agents[Advisory agents x6, read-only]
  end
  subgraph Controls[Controls]
    Perm[Permission rules deny/ask/allow]
    Hook[Shell guard hook]
    Scripts[scripts/harness: validate, gates, completion, handoff, ids, index]
  end
  Repo[(Repository: docs, tasks, evidence, design baseline)]
  Owner --> Session
  Session --> Perm --> Repo
  Session --> Hook
  Skills --> Scripts --> Repo
  Agents -. advice .-> Session
  Scripts -- evidence JSON --> Repo
  Session -- report and request approval --> Owner
```

## 4. Claude Code capabilities used, and what was verified

Checked on 2026-12-12 on the machine used for this phase: **macOS, Claude Code 2.1.179, Node.js 24.13.1, Python 3.15.2** (`claude --version`, `node --version`, `python3 --version`). Phase 4 was validated on Windows with 2.1.222 ([DEVELOPMENT_ENVIRONMENT.md](../DEVELOPMENT_ENVIRONMENT.md)). Nothing from Phase 4 was assumed here.

| Capability | Use | Source (read 2026-12-12) | Verified here |
|---|---|---|---|
| Hooks: `PreToolUse`, `matcher`, `type: command`, `timeout` in seconds, `${CLAUDE_PROJECT_DIR}`; exit code 2 blocks and stderr is the reason | Shell guard | [hooks reference](https://code.claude.com/docs/en/hooks) | **Configuration text and script behaviour: yes** (unit tests run the command from `settings.json`). **Loaded by Claude Code: no.** A probe command was not blocked in this session |
| Skills: `SKILL.md` with `name` and `description` (other fields exist; not used) | Four skills | [skills](https://code.claude.com/docs/en/skills) | Files created; **not seen in this session's skill list**, so activation is unverified |
| Permission rules (`deny`, `ask`, `allow`) | Existing set, plus allow rules for harness scripts | [permissions](https://code.claude.com/docs/en/permissions) | **No.** A write into `design/prototype/` through the Write tool was *not* denied in this session; it was removed and the baseline re-verified |
| Subagents | Six advisory agents | [sub-agents](https://code.claude.com/docs/en/sub-agents) | **No.** The project agents were not offered in this session; a built-in agent was used for one review |
| Git worktrees | Deferred (single writer) | [worktrees](https://code.claude.com/docs/en/worktrees) | Not used |

**Why the live checks failed (interpretation, not verified).** This session's project root appears to be the parent folder of the repository, which has no `.claude/`. That would explain why the repository's rules, hook, skills and agents were not applied. The owner must run the live checklist in [HARNESS_RUNBOOK.md](HARNESS_RUNBOOK.md) §6 from a session started inside the repository before the hook and the deny rule are called operational. Hook version support on 2.1.179 is not stated in the documentation read.

## 5. What is not enforced

- Choosing the right agent, loading only the right context, stopping at AWAITING_APPROVAL, and writing honest reports are instructions. A script can check the record and the evidence afterwards; it cannot check that the model followed the steps.
- Permission rules are not a watertight boundary for shell commands (documented by Anthropic; [DEVELOPMENT_ENVIRONMENT.md](../DEVELOPMENT_ENVIRONMENT.md) §4). The guard hook is a pattern check and can be evaded.
- Gate G2 (architecture compliance) and the review part of G5 depend on a reviewer's judgement.
- Decision status ("the needed decision is ACCEPTED") is not checked by a script; today every decision is PROPOSED.

## 6. Deferred

Custom orchestration software, a dashboard, a formatter hook, code gates (G3, G4) for application code, worktree isolation for writing agents. Each waits for a demonstrated need and the owner's approval.

---

## Change history

| Date | Change |
|---|---|
| 2026-12-12 | Created in Phase 6 |
