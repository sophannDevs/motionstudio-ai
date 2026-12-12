# Approval policy

What needs the owner's explicit approval, and what does not. It is written for the owner and for every session. It restates the CLAUDE.md rules at the level of harness operation and adds how each one is enforced.

- **Status:** PROPOSED (DEC-031) · **Responsible role:** Lead orchestrator · **Approver:** project owner · **Date:** 2026-12-12
- **Related:** [AI_DEVELOPMENT_WORKFLOW.md](../AI_DEVELOPMENT_WORKFLOW.md) §7 · [AI_DEVELOPMENT_SECURITY.md](../../06-quality/AI_DEVELOPMENT_SECURITY.md)

## 1. Needs explicit approval

| Action | Control that stops it | Strength |
|---|---|---|
| Major scope change; final architecture decision; accepting a decision | Instruction (CLAUDE.md, decision rules) | ADVISORY |
| Install a dependency or tool (npm, pip, uv, winget, brew ...) | `ask` rules in `settings.json` | ENFORCED (prompt); `brew` has no rule, so ADVISORY on this machine |
| Download an AI model or runtime (ollama, huggingface-cli, curl, wget) | `ask` rules | ENFORCED (prompt) |
| Paid or cloud AI, new external service, add an MCP server or plugin | `ask` rules for `claude mcp`, `claude plugin`; instruction for the rest | Partly ENFORCED |
| Change permissions, hooks, `.claude/`, `.mcp.json`, `CLAUDE.md`, `.gitignore` | `ask` rules on Edit | ENFORCED (prompt) |
| Commit, push, merge, tag, config | `ask` rules | ENFORCED (prompt) |
| Force-push, history rewrite, delete branch or tag, `reset --hard`, `clean` | `deny` rules, plus the guard hook | ENFORCED (deny); hook once loaded |
| Edit `design/prototype/` or the audit report | `deny` rules on Edit and Write; hook for shell writes | **Not seen working in the Phase 6 session** (see §3) |
| Read secrets (`.env`, keys, credential files) | `deny` rules on Read | ENFORCED when loaded |
| Send private project data outside | Instruction | ADVISORY |
| Start a new phase or a REQ-xx; production release | Instruction | ADVISORY |

## 2. Does not need repeated approval

Routine documentation edits inside an approved task, running the harness scripts (allow rules), read-only Git commands, writing task records, evidence and handoffs for an approved task. Approving a plan covers that plan's scope only. A new file area, dependency, command class or external call needs a new approval.

## 3. Caveat for the Phase 6 session

In the session that built the harness, a probe write into `design/prototype/` was not denied, and a probe shell command was not blocked by the hook. The probe file was removed and the baseline re-verified. The likely cause is that the session was rooted in the parent folder, so the repository's settings did not apply (not verified). Until the owner runs the live checklist in [HARNESS_RUNBOOK.md](HARNESS_RUNBOOK.md) §6 in a session started inside the repository, treat the deny rules and the hook as configured but **not confirmed**. The baseline itself is checked by script (G5), which does not depend on Claude Code loading anything.

## 4. How approval is recorded

In the task record: `approvals_required` lists what is needed; `completion_approval: <who> <date>` is added when the owner approves completion. Other approvals are recorded in the plan, the decision log or the commit message.

---

## Change history

| Date | Change |
|---|---|
| 2026-12-12 | Created in Phase 6 |
