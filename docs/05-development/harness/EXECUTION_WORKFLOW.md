# Execution workflow

The standard steps for a task, and how they change by task type. It is written for the session that does the work.

- **Status:** PROPOSED (DEC-031) · **Responsible role:** Lead orchestrator · **Approver:** project owner · **Date:** 2026-12-12
- **Related:** [TASK_LIFECYCLE.md](TASK_LIFECYCLE.md) · [QUALITY_GATES.md](QUALITY_GATES.md) · [FAILURE_RECOVERY.md](FAILURE_RECOVERY.md)

## 1. Standard workflow

```mermaid
flowchart TD
  A[Receive task] --> B[Find DEV ID and requirements]
  B --> C[Load context]
  C --> D{Gate 1 ready?}
  D -- no --> X[BLOCKED or ask owner]
  D -- yes --> E[Plan: risks, permissions, verification]
  E --> F{Approval needed?}
  F -- yes --> G[AWAITING_APPROVAL: stop]
  G --> H[Execute]
  F -- no --> H
  H --> I[run_gates.py]
  I --> J{Gates pass?}
  J -- fail --> K{Same cause twice?}
  K -- no --> H
  K -- yes --> X
  J -- pass --> L[Independent review]
  L --> M[Fix confirmed findings, re-run affected gates]
  M --> N[check_completion.py]
  N --> O[READY_FOR_APPROVAL: owner decides]
  O --> P[COMPLETED, then commit as the owner directs]
```

| # | Step | Tool or skill | Moves status to |
|---|---|---|---|
| 1 to 3 | Receive, identify requirements, load context | `task-plan`; [CONTEXT_POLICY.md](CONTEXT_POLICY.md) | READY |
| 4 to 6 | Dependencies, readiness, risks and permissions | `validate_task.py`; the plan | PLANNING |
| 7 to 8 | Scoped plan; approval when required | `templates/reports/IMPLEMENTATION_PLAN.md` | AWAITING_APPROVAL, then IN_PROGRESS |
| 9 | Execute within the approved scope | Main session | IN_PROGRESS |
| 10 | Run the verification checks | `task-complete`; `run_gates.py --write` | VERIFYING |
| 11 to 13 | Independent review, resolve findings, re-run the affected gates | Advisory agent; `REVIEW_REPORT.md` | IN_REVIEW |
| 14 to 16 | Evidence, status, documentation updates | Evidence JSON; `docs-consistency` | READY_FOR_APPROVAL |
| 17 to 18 | Final report; owner approval | `COMPLETION_REPORT.md` | COMPLETED |
| 19 | Commit or merge as the owner directs | Git (DEC-006) | none |

Approval of a plan covers its scope only. A new dependency, download, config change or scope growth goes back to the owner ([APPROVAL_POLICY.md](APPROVAL_POLICY.md)).

## 2. Variations

| Type | Differences |
|---|---|
| **doc, risk low** | Review may be skipped: VERIFYING goes straight to READY_FOR_APPROVAL. G3 and G4 are NOT_APPLICABLE with a reason. `docs-consistency` is the main check. |
| **doc, medium or high** | Full path including review. A document that states a technical fact needs the `tech-research` skill first. |
| **research** | Output is a sourced claim table. G2 means the sources were checked. No downloads without approval. |
| **poc** (Phase 7) | One experiment per task on a `poc/<topic>` branch. Pass criteria and numbers are fixed beforehand (POC_PLAN §7). G4 is the experiment's own test. Results are PASS, PARTIAL_PASS or FAIL, with limits stated. Prepared now, active in Phase 7. |
| **code** (Phase 9) | All of G1 to G6; the build, type check and test commands are added to the gates when the toolchain exists. Not active: no application code exists. |
| **Security- or architecture-sensitive** | Review by `security-reviewer` or `system-architect` is mandatory whatever the risk field says; plan approval is required. |

## 3. Stop conditions

Stop and ask the owner when: acceptance criteria are missing; a dependency or decision is open; an approval boundary is reached; two attempts at the same cause failed; the repository state differs from the handoff; or the task would touch `design/prototype/`.

---

## Change history

| Date | Change |
|---|---|
| 2026-12-12 | Created in Phase 6 |
