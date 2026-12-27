# Quality gates

The seven gates a task must pass, how each is checked, and which are active now. It is written for the session that verifies work and for the owner who reads the results.

- **Status:** PROPOSED (DEC-031) · **Responsible role:** QA engineer · **Approver:** project owner · **Date:** 2026-12-12
- **Related:** [TASK_LIFECYCLE.md](TASK_LIFECYCLE.md) · [EVIDENCE_POLICY.md](EVIDENCE_POLICY.md) · [TEST_PLAN.md](../../06-quality/TEST_PLAN.md)

## 1. Result statuses

| Status | Meaning | Counts toward completion |
|---|---|---|
| PASS | The check ran and met its pass criteria, with a command that exited 0 or a named review | Yes |
| FAIL | The check ran and did not meet them | No |
| BLOCKED | The check could not run (missing tool, missing tag, unreadable input) | No |
| NOT_RUN | The check was not executed | **No** |
| NOT_APPLICABLE | The gate does not apply to this task type, with a written reason | Yes |

An unexecuted check is never PASS. No build or test command is invented for code that does not exist.

## 2. Gates

| Gate | Purpose | Applies to | Method | Evidence | Pass | Fail | Skip (NOT_APPLICABLE) | Role |
|---|---|---|---|---|---|---|---|---|
| **G1** Requirement readiness | The task is ready and well-formed | All | `validate_task.py` (script) | Command and exit code | Required fields, legal history, requirement IDs exist, criteria listed, dependencies Done | Any check fails | Never | Lead |
| **G2** Architecture compliance | The change follows the approved architecture and treats PROPOSED items as proposals | All; doc tasks that change no architecture still need a short review | Reviewer agent or owner; **not scripted** | Review entry (who, summary) | Reviewer finds no violation | A violation, or a PROPOSED item treated as approved | A reason, for example "no architecture content touched", from a reviewer | system-architect |
| **G3** Implementation quality | Format, lint, types, build, unit tests | `code` tasks | Project toolchain, when it exists | Commands, exit codes | All exit 0 | Any non-zero exit | doc and research tasks (no code) | Main; qa-engineer |
| **G4** Functional verification | Acceptance criteria met in behaviour | `poc` and `code` tasks | The experiment's or feature's own tests | Test report | Every criterion has a passing test | A criterion fails or has no test | doc and research tasks | qa-engineer |
| **G5** Security and privacy | No secrets, protected files untouched, safe access and transfers | All | `run_gates.py`: tracked-file name filter, prototype diff and untracked check against the baseline tag, `verify_package.py`; review for sensitive tasks | Commands, exit codes; review | All exit 0; no unapproved external transfer | A sensitive file tracked, baseline changed, or a finding | Never (the script part always runs) | security-reviewer |
| **G6** Documentation and traceability | Documents, IDs, links and index are consistent | All | `check_docs.py`, `check_ids.py`, `check_index.py` | Commands, exit codes | All exit 0 | Any non-zero exit | Never | Main |
| **G7** Completion readiness | Mandatory gates pass, approvals and findings are recorded | All | `check_completion.py` | Its output | Exit 0 for the target status | Exit 1 (reasons printed) | Never | Lead, then owner |

Mandatory gates by type: `doc` and `research`: G1, G2, G5, G6. `poc`: add G4. `code`: add G3. G7 is always evaluated last.

## 3. Active now and deferred

Dated 2026-12-12. Phase columns follow the plan in the Prompt 6 brief.

| Check | Phase 6 | Phase 7 | Phase 9 |
|---|---|---|---|
| Documentation consistency (G6) | **Active** | Active | Active |
| Requirement and task validation (G1) | **Active** | Active | Active |
| Design baseline protection (G5) | **Active** | Active | Active |
| Permission checks | Configured; **live check pending** (runbook §6) | Active | Active |
| Reviewed architecture compliance (G2) | Active by review | Active | Active |
| Experiment tests (G4, `poc`) | Prepared (template) | Active | Active |
| Harness unit tests | **Active** (`tests/harness`) | Active | Active |
| Type check, production build, app unit tests (G3) | Deferred: no code | As applicable | Active |
| Electron UI tests | Deferred | As applicable | Active |
| Animation determinism, AI model evaluation, export verification | Specified in [TEST_PLAN.md](../../06-quality/TEST_PLAN.md) and [POC_PLAN.md](../POC_PLAN.md) | To validate | Active |
| Release verification | Deferred | Deferred | Before release |

A deferred gate becomes active only when the thing it checks exists, with the owner's approval and a change to this table.

## 4. Running the gates

`python3 scripts/harness/run_gates.py --write docs/05-development/tasks/<ID>.md` computes G1, G5 and G6, computes G3 for `code` tasks, marks G3 and G4 NOT_APPLICABLE only for `doc` and `research` tasks, and leaves G2 and G7 NOT_RUN.

- **G3** runs the code checks that `app/scripts/check-all.mjs --list-code` names: the four type checks, import rules, unit and DOM tests, and the production build. It is BLOCKED without Node or the installed packages. The project has no format or general lint check, and desktop tests are not included.
- A reviewer's entry for G2 (or any other gate) is written into the evidence file and is kept on re-run, with the commands it cites. A G3 result computed in the run replaces a saved one; an earlier review stays as `previous_review`. `check_completion.py` then decides G7.

---

## Change history

| Date | Change |
|---|---|
| 2026-12-12 | Created in Phase 6 |
| 2026-12-27 | §4: `run_gates.py` computes G3 for `code` tasks and no longer keeps a saved G3 result over a computed one (owner approved) |
