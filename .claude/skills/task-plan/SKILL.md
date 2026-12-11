---
name: task-plan
description: Prepare a scoped, approvable plan for a development or documentation task before any file is changed. Use when the owner gives a task, or says "plan DEV-xxx". Loads only the context the task needs, checks readiness (Gate 1), and stops at AWAITING_APPROVAL.
---

# Task plan

Docs: `docs/05-development/harness/EXECUTION_WORKFLOW.md`, `CONTEXT_POLICY.md`, `TASK_LIFECYCLE.md`.

## Inputs
A task ID from `docs/05-development/TASKS.md` (reuse it; never create a second inventory), or a request to map to one.

## Steps
1. **Find the task** in TASKS.md. If no DEV ID fits, say so and ask the owner; do not invent one.
2. **Create the record** from `templates/tasks/TASK_TEMPLATE.md` at `docs/05-development/tasks/<ID>.md` (status BACKLOG or READY). Copy acceptance criteria from the requirement's source (ACCEPTANCE_CRITERIA, POC_PLAN, REQ); do not write new ones.
3. **Load context** in source-of-truth order (CONTEXT_POLICY §2). Read only what the task names. Note each source and its status (approved, PROPOSED, prototype).
4. **Report conflicts** between approved requirements and proposed architecture or prototype. Do not pick a side.
5. **Check readiness (Gate 1):** requirement exists, scope is clear, criteria exist, dependencies are Done, needed decisions are accepted. Run `python3 scripts/harness/validate_task.py <record>`.
6. **Choose agents** from AGENT_ROUTING. One agent plus a script is enough for most tasks.
7. **Write the plan** with `templates/reports/IMPLEMENTATION_PLAN.md`. List files, risks, permissions, verification commands, and what needs the owner's approval.
8. **Move the record to AWAITING_APPROVAL** (or PLANNING if still incomplete) and add a history line. Stop. Do not start the work.

## Stop and ask when
Criteria are missing, a dependency is open, a decision is only PROPOSED and the task depends on it, or the task needs an install, download, paid service or config change.

## Output
The record, the plan, and a short list of questions for the owner. Plan approval covers only the planned scope.
