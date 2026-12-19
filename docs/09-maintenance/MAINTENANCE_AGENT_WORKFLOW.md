# Maintenance agent workflow

Which agent, skill or script does each maintenance job, what the existing harness already covers, and the few changes it needs. Written for the project owner, who approves changes to `.claude/` and to any gate.

- **Status:** DRAFT, for the owner's approval · **Date:** 2026-12-20 · **Phase 11, Stage 11.3** (Phase 11-lite)
- **Related:** [ISSUE_MANAGEMENT.md](ISSUE_MANAGEMENT.md) (the flow this document staffs) · [AGENT_REGISTRY.md](../05-development/AGENT_REGISTRY.md) · [AGENT_ROUTING.md](../05-development/harness/AGENT_ROUTING.md) · [QUALITY_GATES.md](../05-development/harness/QUALITY_GATES.md) · [APPROVAL_POLICY.md](../05-development/harness/APPROVAL_POLICY.md)

## 1. Result

**The existing harness covers every maintenance responsibility. No new agent, skill or script is proposed.** Maintenance work is the same kind of work the harness already did for Phase 9 fixes. KI-25, KI-31 and KI-33 were fixed in DEV-065 and KI-32 in DEV-066, each as a harness task with a plan, gates, an agent review and the owner's approval ([DEV-065](../05-development/tasks/DEV-065.md), [DEV-066](../05-development/tasks/DEV-066.md)).

Four small gaps need your decision (§6). None of them blocks the flow.

## 2. The orchestrator is the main session

Prompt 11 asks for a "Maintenance Agent Orchestrator". The main Claude Code session already is the only writer and the orchestrator ([AGENT_ROUTING.md](../05-development/harness/AGENT_ROUTING.md) §1). A second orchestrator would be a duplicate and could not write files. The orchestration steps are the 15 in [ISSUE_MANAGEMENT.md](ISSUE_MANAGEMENT.md) §6, run through the existing skills:

| Step in the flow | Existing mechanism |
|---|---|
| Intake, triage, register row | Main session; [ISSUE_MANAGEMENT.md](ISSUE_MANAGEMENT.md) §9, §13 |
| Plan the fix, stop for approval | `task-plan` skill (G1, then AWAITING_APPROVAL) |
| Implement, add the regression test | Main session, within the approved plan |
| Run the gates, write evidence | `task-complete` skill; `scripts/harness/run_gates.py`, `check_completion.py` |
| Several specialist views | `team-review` skill |
| Documents | `doc-update` skill; `docs-consistency` skill |
| Continue in a new session | `session-handoff` skill |
| Facts about a library, version or licence | `tech-research` skill |

## 3. Responsibility mapping

"Main" is the main session. Agents are advisory and read-only; only `qa-engineer` has a shell, and its definition limits that shell to running checks ([qa-engineer.md](../../.claude/agents/qa-engineer.md) lines 25 to 31).

| Prompt 11 responsibility | Done by | Already covered | Note |
|---|---|---|---|
| Issue analysis (duplicates, impact, severity) | Main; `product-manager` if the requirement is unclear | Yes | Duplicate search is a search of KNOWN_ISSUES.md and the task records. No tracker exists to search |
| Root cause investigation | Main; `qa-engineer` for evidence and reproduction; `system-architect` if the cause is structural | Yes | [AGENT_ROUTING.md](../05-development/harness/AGENT_ROUTING.md) §2 "Bug investigation" is marked "deferred until app code". App code exists now, so the row applies (§6, item 2) |
| Fix engineering | Main, inside a `task-plan` plan | Yes | Plan states files, side effects, compatibility, security and migration ([ISSUE_MANAGEMENT.md](ISSUE_MANAGEMENT.md) §6 step 8) |
| Regression testing | Main writes the test; `qa-engineer` reviews coverage and runs checks | Yes | G4 is not computed by a script (§5), so the result is recorded by hand |
| Architecture review | `system-architect` | Yes | Only when a boundary, schema or IPC contract changes |
| Security review | `security-reviewer` | Yes | Mandatory for any security or data-integrity issue, and any change to IPC, paths or file parsing |
| Performance evaluation | `qa-engineer` (runs and reads), Main (writes a measurement script) | Partly | No benchmark script and no named tier exist ([baseline](LOCAL_USE_BASELINE.md) §4). Not part of Phase 11-lite |
| AI quality evaluation | None needed | Not applicable | No model ships in the MVP |
| Release management | Main with `security-reviewer`, `qa-engineer` | Not applicable | No release is planned. [RELEASE_PROCESS.md](../07-operations/RELEASE_PROCESS.md) exists if that changes |
| Product prioritization | `product-manager` advises; the owner decides | Yes | Priority is the owner's call ([ISSUE_MANAGEMENT.md](ISSUE_MANAGEMENT.md) §4) |
| Documentation | Main with `doc-update`, then `docs-consistency` | Yes | |

**How often agents have been used.** The evidence records name them in review entries: in the 44 files of `docs/05-development/evidence/`, 43 have a review entry, and the entries name `ui-ux-reviewer` in 32 files, `qa-engineer` in 30, `security-reviewer` in 29 and `system-architect` in 25. `product-manager` and `technical-researcher` appear in none (counted by script on 2026-12-20, by the `review.by` field). This shows the agents were used. It does not show that each review was good, and it was not checked entry by entry.

## 4. What stops the session from doing harm

Maintenance touches code, so the permission rules matter more than in the documentation phases. Read from [`.claude/settings.json`](../../.claude/settings.json) on 2026-12-20; not tested again in this stage.

| Prompt 11 restriction | Control | Strength |
|---|---|---|
| Do not push, merge or publish without approval | `ask` rules for `git merge`, `git rebase`, `git tag`, `git revert` and others; every commit and push is asked for in `CLAUDE.md` | Prompt for some, instruction for others |
| No force-push, history rewrite, branch or tag deletion | `deny` rules for force and mirror pushes, `reset --hard`, `clean`, `filter-branch`, tag and branch deletion; also the Bash guard hook ([guard-bash.js](../../scripts/harness/hooks/guard-bash.js)) | Enforced when the rules load |
| Do not install tools or download models | `ask` rules for `pnpm`, `npm`, `pip`, `curl`, `wget`, `ollama` and similar | Prompt |
| Do not edit the design baseline | `deny` on `design/prototype/` and the audit report; `check_docs`/`run_gates` check it | Enforced when loaded; also checked by script (G5) |
| Do not read secrets | `deny` on `.env`, keys, credential files | Enforced when loaded |
| Do not change the agents, hooks or `CLAUDE.md` | `ask` rule on Edit for `.claude/**`, `CLAUDE.md`, `.mcp.json`, `.gitignore` | Prompt |
| Do not touch real user projects | Instruction only ([ISSUE_MANAGEMENT.md](ISSUE_MANAGEMENT.md) §7 and §8: scratch projects and fixtures) | **Advisory** |
| Do not automatically update models or enable cloud services | Nothing ships a model or a cloud call; `ask` rules cover downloads | Prompt |

**Open:** [KI-17](../08-decisions/KNOWN_ISSUES.md) records that the deny rules, the hook and the project agents were not seen working in the session that built the harness. This stage did not run the live checklist ([HARNESS_RUNBOOK.md](../05-development/harness/HARNESS_RUNBOOK.md) §6), so those controls stay unconfirmed here.

## 5. Quality gates for a fix

A fix is a `code` task ([TASK_LIFECYCLE.md](../05-development/harness/TASK_LIFECYCLE.md); the validator accepts the types `doc`, `research`, `poc` and `code`). It cites the affected requirement or feature ID, as DEV-066 did (`requirements: [REQ-10]`, `features: [PROJ-05]`). A defect with no requirement is cited against the nearest feature, or against the requirement it breaks.

| Gate | For a fix | How |
|---|---|---|
| G1 | Task record is valid, dependencies Done | `validate_task.py` (script). KI-29 means a trailing comment on a list line makes the validator skip the record's ID and dependency checks, so put waivers on their own line |
| G2 | The change follows the architecture | `system-architect` or the owner; not scripted |
| G3 | Types, import rules, unit and dom tests, build | The app commands in [CLAUDE.md](../../CLAUDE.md) ("Testing and evidence"), recorded by hand. `run_gates.py` leaves G3 NOT_RUN for `code` tasks |
| G4 | The regression test and the original reproduction | The test run, recorded by hand with its name and path. `run_gates.py` leaves G4 NOT_RUN for `code` tasks |
| G5 | No secrets, baseline untouched | `run_gates.py`; `security-reviewer` for sensitive fixes |
| G6 | Documents consistent | `check_docs.py`, `check_ids.py`, `check_index.py` |
| G7 | Ready for the owner | `check_completion.py`, which refuses completion when a mandatory gate has not passed |

A gate that did not run is NOT_RUN, never PASS ([QUALITY_GATES.md](../05-development/harness/QUALITY_GATES.md) §1). A skipped test counts as not run. The e2e suite opens the app window and needs your approval to run on this Mac (not yet given).

## 6. Proposed changes

None is made yet; edits under `.claude/` need your approval (`ask` rule).

1. **`qa-engineer` definition is stale in two places** ([qa-engineer.md](../../.claude/agents/qa-engineer.md)):
   - line 32 says "The shell is Git Bash on Windows"; the machine is a Mac, and the owner no longer uses Windows;
   - the "Context to load" list (lines 16 to 22) points to Phase 3 design and risk documents, and the allowed commands (line 27) say "the project's test runners once they exist".

   Proposed edit: replace line 32 with the macOS shell; add [ISSUE_MANAGEMENT.md](ISSUE_MANAGEMENT.md), [TEST_PLAN.md](../06-quality/TEST_PLAN.md) and the app commands in `CLAUDE.md` to the context; keep Bash read-only for checks.
2. **AGENT_ROUTING marks bug investigation and regression as "deferred until app code".** App code exists. Proposed: a dated note under the matrix pointing here, with the original rows kept. I add this note in this stage; it is a documentation change, not a permission change.
3. **No "fix" task type.** A defect fix uses `code`. This works (DEV-065, DEV-066). Adding a type would change the validator and the template for no gain, so I propose none.
4. **`run_gates.py` does not compute G3 or G4 for code.** The commands exist and are recorded by hand. Automating them needs `pnpm`-free commands that run from `app/` alone, which CLAUDE.md already specifies. This would be a harness task; I propose it only if hand recording becomes a problem.

## 7. Not validated

- **A maintenance run through the live agents.** This stage maps and checks the definitions; it did not run an agent. A real run is the workflow exercise.
- **The deny rules and the guard hook in a live session** (KI-17).
- **Whether the `qa-engineer` shell is blocked from writing files.** Its definition says so; nothing enforces it beyond the instruction.

## 8. The workflow exercise (next, needs approval)

[ISSUE_MANAGEMENT.md](ISSUE_MANAGEMENT.md) §11 lists real open issues. The best fit is **KI-29** (the task validator skips checks on records with a trailing comment):
- it is real, small and P2;
- it touches only the harness scripts, not the app or any user data;
- it can be reproduced with a test record, fixed with a regression test in `tests/harness`, and verified without opening the app window;
- it exercises intake, reproduction, root cause, plan, fix, regression test, verification and the resolution report.

It needs your approval to start, because the fix changes `scripts/harness/` and the 14 records the row names. KI-30 is the other candidate, but it needs your choice of fix first, and it changes app behaviour. A synthetic defect is not proposed.

## Change history

| Date | Change |
|---|---|
| 2026-12-20 | Created for Phase 11, Stage 11.3: the mapping of the maintenance responsibilities to the existing agents, skills and gates; permission check; four proposed changes; the exercise candidate |
