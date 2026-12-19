# Agent routing

Which agent handles which kind of task, who reviews, and how disagreements are settled. It is written for the lead session that delegates and for the owner. It adds the routing detail that [AI_DEVELOPMENT_WORKFLOW.md](../AI_DEVELOPMENT_WORKFLOW.md) §3 and [AGENT_REGISTRY.md](../AGENT_REGISTRY.md) do not have; it does not repeat them.

- **Status:** PROPOSED (DEC-031) · **Responsible role:** Lead orchestrator · **Approver:** project owner · **Date:** 2026-12-12

## 1. Rules

1. The main session coordinates and is the only writer. Agents are read-only advisers; none can start another agent.
2. Use the fewest agents that cover the risk. A script plus one agent is the default; a task that a script can check needs no agent.
3. Run agents in parallel only when their work is independent and read-only. Two sessions must not edit the same file.
4. No new agents are created in Phase 6. Implementation agents wait for the first production task and a decision on worktrees ([AI_DEVELOPMENT_WORKFLOW.md](../AI_DEVELOPMENT_WORKFLOW.md) §5).
5. Routing is an instruction. Nothing enforces which agent was used.

## 2. Routing matrix

"Main" is the main session. Context is loaded per [CONTEXT_POLICY.md](CONTEXT_POLICY.md).

| Task category | Primary | Supporting | Required reviewer | Context | Output | Approval |
|---|---|---|---|---|---|---|
| Product requirement analysis | product-manager | ui-ux-reviewer | qa-engineer (criteria testable) | PRD, FEATURES, MVP_SCOPE, REQ | Requirement and criteria text | Owner for scope changes |
| Technical research | technical-researcher | system-architect | none, but claims need sources | RISKS, TECH_STACK, the question | Sourced claim table (tech-research skill) | Owner for any download or paid service |
| Architecture decision | system-architect | technical-researcher, security-reviewer | security-reviewer | ARCHITECTURE, DECISION_LOG, experiment results | Proposed decision entry | Owner accepts |
| UI/UX review | ui-ux-reviewer | product-manager | none | Screen specs, screenshots, DESIGN docs | Findings against the design | Owner for design changes |
| Security review | security-reviewer | system-architect | none | SECURITY, AI_DEVELOPMENT_SECURITY, the change | Review report | Owner for permission changes |
| Test planning | qa-engineer | product-manager | none | TEST_PLAN, ACCEPTANCE_CRITERIA | Test cases mapped to criteria | Owner approves plan changes |
| Technical experiment | Main (writes), technical-researcher (advises) | qa-engineer | qa-engineer | POC_PLAN section, DEPENDENCIES | Results and evidence | Owner per dependency and model |
| Implementation (production) | Main | system-architect (boundaries) | qa-engineer, security-reviewer where needed | The REQ, its criteria, specs | Code, tests | Owner starts each REQ; **deferred** |
| Code review | built-in `/code-review`, `/security-review` first | qa-engineer | none | The diff | Findings with `path:line` | Owner |
| Regression testing | qa-engineer | none | none | TEST_PLAN, previous evidence | Test report | None |
| Bug investigation | Main | qa-engineer | system-architect if the cause is structural | The failing evidence | Cause, fix, regression test; **deferred until app code** | Owner for scope |
| Documentation update | Main (`doc-update`) | the owning role | `docs-consistency` | The document and its sources | Edited docs, check output | None for routine changes |
| Release preparation | Main | security-reviewer, qa-engineer | security-reviewer | RELEASE_PROCESS, LICENSES | Release checklist; **deferred** | Owner always |

**Note (2026-12-20, Phase 11).** App code exists, so the rows "Regression testing" and "Bug investigation" no longer wait for it. Their routing for maintenance is in [MAINTENANCE_AGENT_WORKFLOW.md](../../09-maintenance/MAINTENANCE_AGENT_WORKFLOW.md) §3; the rows above keep their original text.

## 3. Resolving disagreement

The order in CLAUDE.md applies: approved requirements and design, accepted decisions, blocking security findings, verified evidence, judgement. Then:
- the lead writes both positions and their evidence in the plan or report;
- anything the order does not settle goes to the owner;
- an agent's disagreement is never silently dropped, and never counts as a PASS or FAIL by itself.

## 4. Unavailable or failing agents

If an agent is not offered, or a delegation fails: say so in the report, do the check with a script or the main session, and mark the review `by` field with what was actually used. Do not record a review that did not happen. In Phase 6 the project agents were not offered in the session used; see [HARNESS_ARCHITECTURE.md](HARNESS_ARCHITECTURE.md) §4.

---

## Change history

| Date | Change |
|---|---|
| 2026-12-12 | Created in Phase 6 |
| 2026-12-20 | Phase 11, Stage 11.3: a dated note under the matrix points to MAINTENANCE_AGENT_WORKFLOW.md; no row changed |
