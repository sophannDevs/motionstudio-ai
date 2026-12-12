# Failure recovery

How the harness reacts when something fails, how many times it retries, and when it stops. It is written for the session doing the work and for the owner who receives a blocker report.

- **Status:** PROPOSED (DEC-031) · **Responsible role:** Lead orchestrator · **Approver:** project owner · **Date:** 2026-12-12
- **Related:** [TASK_LIFECYCLE.md](TASK_LIFECYCLE.md) · [CONTEXT_POLICY.md](CONTEXT_POLICY.md) · [../../../templates/reports/BLOCKER_REPORT.md](../../../templates/reports/BLOCKER_REPORT.md)

## 1. Rules

1. **Investigate before retrying.** Read the actual error. Change something that addresses the cause, then retry.
2. **At most 2 attempts per cause.** After the second failure on the same cause, set the task BLOCKED and write a blocker report. A different cause starts a new count.
3. **Never retry automatically** a destructive or consequential action: deletes, pushes, installs, downloads, paid calls, history changes. Ask the owner.
4. **Preserve the user's work.** Check `git status` before any recovery. Do not use `reset --hard`, `clean`, `checkout --` or `stash drop` to "start over"; they are denied or need approval. Undo a commit with `git revert`.
5. **Report what happened.** The blocker report quotes the real command, exit code and message, without secrets or local paths.

These are instructions. The deny and ask rules back rule 3 and 4; nothing counts the retries for you.

## 2. By failure

| Failure | Response | Limit |
|---|---|---|
| A command fails | Read its output; fix the cause; retry once | 2 per cause |
| A test or gate fails | Treat it as a finding: IN_PROGRESS, fix, re-run only the affected gate | 2 per cause, then BLOCKED |
| A tool or dependency is missing | Do not install. BLOCKED; ask the owner (APPROVAL_POLICY) | 0 |
| An MCP connector is unavailable | Continue without it; record the gap. Do not add or reconfigure servers | 1 retry |
| An agent is unavailable or fails | Use a script or the main session; record who actually reviewed (AGENT_ROUTING §4) | 1 retry |
| A permission is denied | Do not look for a way around it. Report it, and ask if the action is needed | 0 |
| The context is too long | Write a handoff (`session-handoff`), clear, resume with `check_handoff.py` | n/a |
| A session was interrupted | Resume from the handoff and the task record after verifying them against `git status` | n/a |
| Agents conflict | Apply the order in AGENT_ROUTING §3; ask the owner for the rest | n/a |
| The task record is invalid | `validate_task.py` names the problem; fix the record, never the validator | n/a |
| Requirement and architecture conflict | Report both statements with sources; do not choose | n/a |
| An external service fails | Stop; do not switch to another service or to a paid one | 1 retry |

## 3. Scripts and recovery

The harness scripts only read and report; `run_gates.py --write` writes only the evidence file for the named task. None of them repairs a project file. A script that exits 2 means its input could not be read; fix the input, not the script.

---

## Change history

| Date | Change |
|---|---|
| 2026-12-12 | Created in Phase 6 |
