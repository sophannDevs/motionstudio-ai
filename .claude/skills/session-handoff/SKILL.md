---
name: session-handoff
description: Write or resume a task handoff so work can continue in a new Claude Code session. Use when ending a session with unfinished work, near 70% context, before /clear, or when starting a session that continues a task.
---

# Session handoff

Docs: `docs/05-development/harness/CONTEXT_POLICY.md` §6.

## Writing a handoff
1. Run `git status --short`, `git branch --show-current`, `git log -3 --oneline`. Take the file list from there, not from memory.
2. Fill `templates/reports/HANDOFF.md` and save it as `docs/05-development/tasks/<ID>.handoff.md`. Keep it under one page: decisions, done, remaining, blockers, the next action. No transcript, no secrets, no local paths.
3. Update the task record's status and history to match reality.
4. Tell the owner the file name. Commit only if asked.

## Resuming from a handoff
1. Read the handoff and the task record.
2. **Verify before trusting:** compare its branch, commit and file list with `git status` and `git log`. If they differ, list the differences first and ask.
3. Re-run `python3 scripts/harness/validate_task.py <record>`.
4. Continue from "Next recommended action". Treat the handoff's claims as unverified until checked.
