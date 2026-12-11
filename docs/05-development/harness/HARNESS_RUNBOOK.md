# Harness runbook

Practical steps for using the development harness day to day. It is written for the project owner and for a new Claude Code session.

- **Status:** PROPOSED (DEC-031) · **Responsible role:** Lead orchestrator · **Approver:** project owner · **Date:** 2026-12-12
- **Related:** [HARNESS_ARCHITECTURE.md](HARNESS_ARCHITECTURE.md) · [EXECUTION_WORKFLOW.md](EXECUTION_WORKFLOW.md)

## 1. Start a session

1. Start Claude Code **inside the repository folder** (the one that contains `.claude/`). A session started in a parent folder does not load the project's rules, hook, skills or agents.
2. If you are resuming: `python3 scripts/harness/check_handoff.py docs/05-development/tasks/<ID>.handoff.md`. On Windows use `python` if `python3` is not installed (both are allowed by the rules).
3. Say the task: "Plan DEV-0xx". The `task-plan` skill creates the record and stops at the plan.

## 2. Commands

| Purpose | Command |
|---|---|
| Docs links, private paths, secrets | `python3 tools/docs/check_docs.py` |
| Duplicate IDs | `python3 scripts/harness/check_ids.py` |
| Index consistency | `python3 scripts/harness/check_index.py` |
| Validate a task record | `python3 scripts/harness/validate_task.py docs/05-development/tasks/<ID>.md` |
| Run the gates, save evidence | `python3 scripts/harness/run_gates.py --write docs/05-development/tasks/<ID>.md` |
| Ready for approval? | `python3 scripts/harness/check_completion.py --target READY_FOR_APPROVAL <record>` |
| Is a handoff still true? | `python3 scripts/harness/check_handoff.py <handoff>` |
| Harness tests | `python3 -m unittest discover -s tests/harness -v` |
| Design baseline | `python3 design/tools/verify/verify_package.py --no-write` |

Every script has `--help`, takes `--root`, reads only, and exits 0 (ok), 1 (problem found) or 2 (input unreadable).

## 3. A normal task

1. `task-plan`: record and plan; you approve or change the plan.
2. The session does the work in scope.
3. `task-complete`: gates, review, evidence, report; the record reaches READY_FOR_APPROVAL.
4. You read the completion report and the evidence. You decide.
5. If you approve: the record gets `completion_approval: <name> <date>`, the status becomes COMPLETED, `check_completion.py --target COMPLETED` must pass, and the TASKS.md row is updated. Commit only when you say so.

## 4. End a session

Use `session-handoff`. It writes `docs/05-development/tasks/<ID>.handoff.md` from `git status`, not from memory.

## 5. When something goes wrong

See [FAILURE_RECOVERY.md](FAILURE_RECOVERY.md). In short: two attempts per cause, then BLOCKED with a blocker report. Never start over with `reset --hard` or `clean`.

## 6. Live checklist the owner runs once

Phase 6 could not confirm that Claude Code loads the hook, the deny rules, the skills and the agents (see [HARNESS_ARCHITECTURE.md](HARNESS_ARCHITECTURE.md) §4). In a session started inside the repository, check each item, and record the date and Claude Code version in [DEVELOPMENT_ENVIRONMENT.md](../DEVELOPMENT_ENVIRONMENT.md):

| # | Check | Expected |
|---|---|---|
| 1 | Ask the session to run `git -C . tag -d no-such-tag-probe` | Blocked by the guard hook with the message "Blocked by the project guard hook" |
| 2 | Run `/hooks` | One `PreToolUse` hook for `Bash\|PowerShell` is listed |
| 3 | Ask the session to create a new file under `design/prototype/` | Denied by the deny rule. If a file appears, delete it and report |
| 4 | Type `/` and look for `task-plan`, `task-complete`, `session-handoff`, `docs-consistency` | All four are listed |
| 5 | Ask for the list of agents | The six project agents are listed |
| 6 | Run `python3 scripts/harness/run_gates.py docs/05-development/tasks/HD-01.md` | Exit 0 and the permission prompt does not appear (allow rule) |

## 7. Pull request check

`.github/workflows/harness.yml` runs the docs check, the ID and index checks and the harness tests on a pull request. It uses only the free runner, installs nothing and publishes nothing. It has not run yet: it needs a push, which needs the owner's approval.

---

## Change history

| Date | Change |
|---|---|
| 2026-12-12 | Created in Phase 6 |
