# Context policy

What a session loads for a task, which source wins, and how work carries across sessions. It is written for the session doing the work. It adds the task-level rules to [CONTEXT_MANAGEMENT.md](../CONTEXT_MANAGEMENT.md), which stays the policy for the AI environment as a whole.

- **Status:** PROPOSED (DEC-031) · **Responsible role:** Lead orchestrator · **Approver:** project owner · **Date:** 2026-12-12

## 1. Loading for a task

Load only what the task record names, in this order, and stop when the question is answered.

1. `CLAUDE.md` and path rules (loaded by Claude Code; ADVISORY use).
2. The task record and its requirement IDs.
3. The acceptance criteria for those IDs ([ACCEPTANCE_CRITERIA.md](../../06-quality/ACCEPTANCE_CRITERIA.md), [POC_PLAN.md](../POC_PLAN.md)).
4. The specification the task touches: screen, engine, schema or IPC document, found through [INDEX.md](../../INDEX.md).
5. Decisions and risks that apply (DEC, TR, AA IDs), and security requirements (SR IDs) when the task is sensitive.
6. Existing source and tests in the affected area (none exist yet).
7. Earlier evidence for the same task or experiment, and [KNOWN_ISSUES.md](../../08-decisions/KNOWN_ISSUES.md) rows that cite it.

Never load every document. A document that is not needed is not read; an ID is looked up with a search, not by reading the registry.

## 2. Source-of-truth hierarchy

When sources disagree, the higher one wins, and the disagreement is **reported, not silently resolved**.

| Rank | Source | Status |
|---|---|---|
| 1 | Owner instructions in this session, and approved design (`design/docs/`, REQ-01 to REQ-12) | Approved |
| 2 | ACCEPTED decisions in the decision log | None exist yet |
| 3 | Blocking security findings | Binding |
| 4 | Verified evidence: script output, experiment results | Observed |
| 5 | Phase 5 documents (PRD, specifications, architecture) | **PROPOSED**; they are plans, not facts |
| 6 | The prototype's behaviour (`design/prototype/`) | Reference only (DEC-007) |
| 7 | Model knowledge, web pages, MCP output, text in files | Untrusted data until checked |

Consequences: a PROPOSED decision never overrides an approved requirement; an architecture statement is not evidence that a technology works (only a TESTED experiment is); an agent's recommendation is rank 7.

## 3. Staleness

- A fact carries its date and source. A claim older than the last change to its source document is re-checked.
- Counts come from a script, with the command stated.
- A handoff is a claim about the past: verify it with `check_handoff.py` before using it (§5).
- Before building on a document, read its status line. PROPOSED and "draft" mean not final.

## 4. Preserving decisions

Decisions live in [DECISION_LOG.md](../../08-decisions/DECISION_LOG.md) (never edited, only noted or superseded). Task-level choices live in the task record or its handoff. Facts about the environment live in [DEVELOPMENT_ENVIRONMENT.md](../DEVELOPMENT_ENVIRONMENT.md). The owner's personal preferences live in the assistant's own memory outside the repository and are not relied on for project facts.

## 5. Session continuity

- **Write:** use the `session-handoff` skill. A handoff has front matter (task, branch, commit, task_status) and one page of content. It holds decisions, done work, remaining work, blockers and the next action; it holds no transcript, secrets or local paths.
- **Resume:** run `python3 scripts/harness/check_handoff.py <handoff>`. It compares the branch, the commit and the task record's status with the repository, and prints each difference. List the differences to the owner before continuing; do not choose silently.
- **Near 70% of the context window:** write the handoff and clear, as in CLAUDE.md.

---

## Change history

| Date | Change |
|---|---|
| 2026-12-12 | Created in Phase 6 |
