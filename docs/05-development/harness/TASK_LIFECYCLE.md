# Task lifecycle

The statuses a task passes through, who moves it, and what must be true first. It is written for the owner and for every session that works on a task.

- **Status:** PROPOSED (DEC-031) · **Responsible role:** Lead orchestrator · **Approver:** project owner · **Date:** 2026-12-12
- **Related:** [TASKS.md](../TASKS.md) (the only task inventory) · [QUALITY_GATES.md](QUALITY_GATES.md) · [EVIDENCE_POLICY.md](EVIDENCE_POLICY.md) · [../../../templates/tasks/TASK_TEMPLATE.md](../../../templates/tasks/TASK_TEMPLATE.md)

## 1. Two levels of status

- **[TASKS.md](../TASKS.md)** keeps its four coarse statuses and its DEV IDs. It stays the inventory.
- **A task record** (`docs/05-development/tasks/<ID>.md`) is created when a task becomes active. It carries the eleven statuses below and a history of moves. Records reuse DEV IDs. `HD-nn` IDs are for harness demonstrations only.

| TASKS.md status | Record statuses |
|---|---|
| Not started | no record, BACKLOG, READY, CANCELLED |
| In progress | PLANNING to READY_FOR_APPROVAL |
| Blocked | BLOCKED |
| Done | COMPLETED |

When a record reaches COMPLETED, the owner-approved change to the TASKS.md row is made in the same commit.

## 2. Statuses

| Status | Meaning | Enter when | Leave when | Moves to | Role | Evidence needed | If it fails |
|---|---|---|---|---|---|---|---|
| BACKLOG | Known, not ready | Record created | Requirement, scope and criteria exist | READY, CANCELLED | Product manager | None | Stays |
| READY | Gate 1 is met | G1 passes (`validate_task.py`) | Planning starts | PLANNING, BLOCKED, CANCELLED | Lead | G1 | Back to BACKLOG by editing the record |
| PLANNING | Context loaded, plan being written | Session picks it up | Plan written | AWAITING_APPROVAL, IN_PROGRESS (no approval needed), BLOCKED, CANCELLED | Lead | Plan | BLOCKED with a blocker report |
| AWAITING_APPROVAL | Plan waits for the owner | Plan needs approval (scope, dependency, config, security) | Owner answers | IN_PROGRESS, PLANNING, CANCELLED | Owner | Plan | Owner declines: PLANNING or CANCELLED |
| IN_PROGRESS | Work under way | Approved, or no approval needed | Work done | VERIFYING, BLOCKED, CANCELLED | Main session | Files changed | BLOCKED after 2 failed attempts on one cause |
| VERIFYING | Gates are being run | Work done | All computed gates have a result | IN_REVIEW, IN_PROGRESS (fix), BLOCKED; READY_FOR_APPROVAL only if `risk: low` | Main session; QA | `run_gates.py` output | FAIL sends it to IN_PROGRESS; same cause twice: BLOCKED |
| IN_REVIEW | Independent review | Gates ran | Findings fixed or accepted | READY_FOR_APPROVAL, IN_PROGRESS, BLOCKED | Reviewer agent | Review entry per gate | Confirmed finding: IN_PROGRESS |
| BLOCKED | Cannot continue | Retry limit, missing dependency, decision or approval | Cause removed | READY, PLANNING, IN_PROGRESS, CANCELLED | Owner decides | Blocker report | Stays until the owner acts |
| READY_FOR_APPROVAL | Evidence complete, waiting for the owner | `check_completion.py --target READY_FOR_APPROVAL` exits 0 | Owner decision | COMPLETED, IN_PROGRESS, CANCELLED | Owner | Evidence file, completion report | Owner finds a gap: IN_PROGRESS |
| COMPLETED | Done | Owner approved; `completion_approval` in the record; `check_completion.py --target COMPLETED` exits 0 | Never | none | Owner | Same | Terminal |
| CANCELLED | Dropped | Owner decides | Never | none | Owner | Reason in the record | Terminal |

## 3. Rules the scripts enforce

`validate_task.py` fails a record when: a required field is missing; the history is not continuous, is illegal, or does not end in the current status; a section or the acceptance criteria are missing once the task is READY or later; a referenced ID does not exist; a DEV dependency is not Done when work starts; or the record says COMPLETED without passing `check_completion.py`.

`check_completion.py` refuses when any mandatory gate for the task type is FAIL, BLOCKED, NOT_RUN or absent, when a PASS cites no successful command or named review, when the evidence holds an absolute local path, or (for COMPLETED) when the owner's approval is not in the record.

**Not enforced by a script:** that the status was moved at the right time during a session. The history is written by the session; the validators check that it is consistent, not that it is true.

## 4. Record format

Front matter (id, title, type, status, priority, owner_role, risk, requirements, features, dependencies, the optional waived_dependencies, approvals_required, evidence, history) followed by sections: Description, Related documents, Scope, Out of scope, Affected components, Expected deliverables, Acceptance criteria, Verification commands, Risks, Completion summary. See the template. Task types are `doc`, `research`, `poc` and `code`; the type decides which gates are mandatory.

**Waived dependencies (HD-02, 2026-12-20).** A list line may end with a comment (`dependencies: [DEV-055]   # reason`); the parser reads the list and ignores the comment. A list that opens with `[` and is not closed is an error. A dependency that is not Done blocks a started task unless the owner waived it: list it in `waived_dependencies`, which must be a subset of `dependencies`, and give the reason on a comment line. A waived ID must still exist.

---

## Change history

| Date | Change |
|---|---|
| 2026-12-12 | Created in Phase 6 |
| 2026-12-20 | HD-02 (KI-29): §4 describes list lines with comments and the optional `waived_dependencies` field |
