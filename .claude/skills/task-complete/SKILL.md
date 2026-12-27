---
name: task-complete
description: Verify a finished task and prepare it for the owner's approval, with evidence. Use when work on a DEV task is done, before saying it is complete. Runs the quality gates, records evidence, and refuses completion when a gate has not passed.
---

# Task complete

Docs: `docs/05-development/harness/QUALITY_GATES.md`, `EVIDENCE_POLICY.md`, `FAILURE_RECOVERY.md`.

A task is never complete because files were written. It is complete when every mandatory gate has PASS (or NOT_APPLICABLE with a reason), the evidence is recorded, and the owner approves.

## Steps
1. **Move the record to VERIFYING.**
2. **Run the gates:** `python3 scripts/harness/run_gates.py --write docs/05-development/tasks/<ID>.md`. It runs G1, G5 and G6, runs G3 for `code` tasks (type checks, import rules, unit and DOM tests, build), and otherwise sets G3/G4 only where they cannot apply. It never marks G2 or G4 PASS.
3. **Independent review (G2, G5 when relevant).** Ask one fitting advisory agent (`system-architect` for architecture compliance, `security-reviewer` for security, `qa-engineer` to re-run checks). Skip review only for risk: low documentation tasks. Record each review in the evidence file under the gate as `"review": {"by": ..., "summary": ...}`. An agent's opinion is interpretation, not observed evidence; label it so.
4. **On a failed gate:** investigate the cause, fix, and re-run only the affected gate. At most 2 attempts per cause. Then set BLOCKED and write `templates/reports/BLOCKER_REPORT.md`.
5. **Check readiness:** `python3 scripts/harness/check_completion.py --target READY_FOR_APPROVAL <record>`. Exit 1 means it is not ready; report the reasons as they are.
6. **Update documents:** change history rows, INDEX, DECISION_LOG if a decision changed, `python3 tools/docs/check_docs.py`.
7. **Write the completion report** (`templates/reports/COMPLETION_REPORT.md`) with real exit codes. List limitations and unverified claims.
8. **Set READY_FOR_APPROVAL and ask the owner.** COMPLETED is set only after the owner approves, with `completion_approval: <who> <date>` in the record, and `check_completion.py --target COMPLETED` passing. Commit only when the owner says so.

## Never
Mark a gate PASS without a command that exited 0 or a named review. Fabricate output. Store absolute local paths in evidence.
