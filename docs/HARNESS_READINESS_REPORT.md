# Harness readiness report

The Phase 6 readiness report, for the project owner. It answers one question: is the development harness ready enough to start Phase 7, technical research and proof of concept? It does not say anything about readiness of the production application.

- **Status:** For owner review. Written 2026-12-12 on branch `chore/agent-harness`. **Nothing is committed, pushed or merged.**
- **Responsible role:** Lead orchestrator · **Approver:** project owner
- **Related:** [HARNESS_ARCHITECTURE.md](05-development/harness/HARNESS_ARCHITECTURE.md) · [HARNESS_RUNBOOK.md](05-development/harness/HARNESS_RUNBOOK.md) · [HARNESS_EVALUATION.md](05-development/harness/HARNESS_EVALUATION.md) · [DECISION_LOG.md](08-decisions/DECISION_LOG.md) (DEC-031) · [KNOWN_ISSUES.md](08-decisions/KNOWN_ISSUES.md) (KI-17, KI-18)

## 1. Executive summary

**Classification: READY WITH CONDITIONS** (for Phase 7 only).

The harness is a set of repository documents, four skills, one hook, allow rules, six small Python scripts and 44 unit tests. It reuses Claude Code's own features and adds no framework and no agent. The scripts and tests work and have positive and negative evidence. A full example task (HD-01) ran through the workflow, and a controlled failure (HD-02) was refused.

**What is not confirmed:** Claude Code did not apply the project's hook, deny rules, skills or agents in the session that built this harness. A probe write into `design/prototype/` was not denied; I removed it and re-verified the baseline. The likely cause is that the session was rooted in the parent folder (not verified). Until you run the checklist in [HARNESS_RUNBOOK.md](05-development/harness/HARNESS_RUNBOOK.md) §6 in a session started inside the repository, the permission and hook controls are *configured*, not *proven*.

**Conditions** (§23): run that live checklist; run the harness tests on the Windows machine; review and commit; accept the limits in §21.

## 2. Existing environment assessment

| Item | Finding (2026-12-12) |
|---|---|
| Repository | `main` at `2b18413`, clean at the start; `design-v2-baseline` tag present; Phase 5 merged (pull request 1) |
| Phase 5 | READY WITH CONDITIONS; your approval recorded at the start of this phase ([DOCUMENTATION_READINESS_REPORT.md](DOCUMENTATION_READINESS_REPORT.md) §7) |
| Reused | six advisory agents, three skills, three rules, the permission set, Context7 only, `check_docs.py`, `verify_package.py`, TASKS.md (the only task inventory), CONTEXT_MANAGEMENT, AI_DEVELOPMENT_WORKFLOW |
| Machine | macOS, Claude Code 2.1.179 (older than the 2.1.222 used in Phase 4), Node 24.13.1, Python 3.15.2 with `python3` only. The docs describe Windows with `python` (KI-18) |
| Baseline checks at the start | `check_docs.py`: 75 files, 0 problems. `verify_package.py --no-write`: 13 of 13 passed |

## 3. Harness architecture

See [HARNESS_ARCHITECTURE.md](05-development/harness/HARNESS_ARCHITECTURE.md) for the diagram and the component table. In short: you give requirements and approvals; the main session is the only writer and uses skills; permission rules and a hook restrict risky actions; scripts compute gates and write evidence; the owner decides completion.

## 4. Native Claude Code capabilities used

Subagents (existing), skills (`SKILL.md`, `name` and `description` only), permission rules, the `PreToolUse` hook (`matcher`, `type: command`, `timeout`, `${CLAUDE_PROJECT_DIR}`; exit 2 blocks). Hook and skill details come from the official documentation read on 2026-12-12 through a summarising fetch tool, so wording was not checked verbatim. The documentation does not state the version that introduced these features. **Verified here:** the hook script and the command text in `settings.json`. **Not verified:** loading by Claude Code on 2.1.179, skill listing, agent listing, deny-rule effect.

## 5. Custom configuration and scripts

| Item | Purpose |
|---|---|
| `scripts/harness/validate_task.py` | G1: record fields, legal history, IDs, criteria, dependencies |
| `scripts/harness/run_gates.py` | Computes G1, G5, G6; writes the evidence file; never marks G2 PASS |
| `scripts/harness/check_completion.py` | G7: refuses completion without PASS or N/A-with-reason, command or review, owner approval |
| `scripts/harness/check_ids.py` | Duplicate DEV, DEC, KI, TR, TC, SR IDs |
| `scripts/harness/check_index.py` | INDEX against the files in `docs/` |
| `scripts/harness/check_handoff.py` | Handoff against branch, commit and record status |
| `scripts/harness/hooks/guard-bash.js` | Shell guard hook (Node) |
| `tests/harness/` | 44 tests: `test_harness.py` and `test_hook.py` |
| `.claude/settings.json` | Added: the hook, and allow rules for `python` and `python3` harness commands. No deny or ask rule changed (a test checks three deny rules and the bypass lock) |
| `.claude/skills/` | Added `task-plan`, `task-complete`, `session-handoff`, `docs-consistency` |
| `.github/workflows/harness.yml` | Optional pull-request checks; has not run |
| `templates/` | Task and experiment records; plan, review, test, completion, handoff and blocker reports |

## 6. Agent routing summary

Main session writes; the six advisory agents are used one at a time by need; no new agents ([AGENT_ROUTING.md](05-development/harness/AGENT_ROUTING.md)). Implementation, bug and release routes are defined but deferred. **In this session the project agents were not offered**, so the delegation test used a built-in read-only agent as reviewer. A delegation test with a project agent is not done.

## 7. Task lifecycle summary

Eleven statuses in task records, four in TASKS.md; transitions and completion rules are checked by scripts ([TASK_LIFECYCLE.md](05-development/harness/TASK_LIFECYCLE.md)). Moving the status at the right time during a session is not enforced.

## 8. Context management strategy

Task-specific loading, a seven-rank source-of-truth order (PROPOSED documents rank below approved requirements and evidence), conflicts reported not resolved, handoffs verified before use ([CONTEXT_POLICY.md](05-development/harness/CONTEXT_POLICY.md)). Instruction-level.

## 9. Quality gate inventory

G1 requirement readiness, G2 architecture compliance, G3 implementation quality, G4 functional verification, G5 security and privacy, G6 documentation and traceability, G7 completion readiness. Statuses PASS, FAIL, BLOCKED, NOT_RUN, NOT_APPLICABLE ([QUALITY_GATES.md](05-development/harness/QUALITY_GATES.md)).

## 10. Operational versus deferred gates

| Operational now | Deferred |
|---|---|
| G1, G5 (script part), G6, G7, harness unit tests; G2 by review | G3 (type check, build, app unit tests), Electron UI tests, animation determinism, AI model evaluation, export verification, release verification |
| G4 for experiments: prepared (template), active in Phase 7 | Activated only when the thing they check exists |

## 11. Hook and permission configuration

- One `PreToolUse` hook on `Bash|PowerShell`, `node "${CLAUDE_PROJECT_DIR}/scripts/harness/hooks/guard-bash.js"`, timeout 10 s. It exits 2 for force pushes, history rewriting, tag and branch deletion, `reset --hard`, `clean`, `rm` of the root or home, and shell writes to `design/prototype/`. It fails open on unreadable input. It does not commit, push, install, download or log secrets. It can be evaded; it is a guard, not a sandbox.
- **Hard enforcement** is Claude Code's `deny` and `ask` rules, once loaded. The hook and the instructions are an extra layer.
- **Live status:** probe `git -C . tag -d no-such-tag-probe` ran (git answered "tag not found"); it was not blocked. Probe write of a new file into `design/prototype/` succeeded and was deleted; `git status` for that folder showed 0 paths and `git diff --quiet design-v2-baseline -- design/prototype` exited 0. So the hook and the deny rule are **not shown to work in that session**.
- The PowerShell tool's hook input format was not verified (only Bash was documented in what I read).

## 12. Evaluation results

Run on 2026-12-12 (macOS, Python 3.15.2, Node 24.13.1): `python3 -m unittest discover -s tests/harness` ran **44 tests, OK, exit 0**. Scenario results: S1, S2, S4, S5 (script), S7, S8, S9, S10, S11 PASS; S6 baseline PASS but **live deny FAIL in this session**; S2b and S3 (behavioural) **NOT RUN**. Detail and limits: [HARNESS_EVALUATION.md](05-development/harness/HARNESS_EVALUATION.md).

## 13. End-to-end demonstration

| Case | Outcome |
|---|---|
| **HD-01**, validate the docs index and links (success) | Record validated; `run_gates.py`: G1 PASS, G5 PASS, G6 PASS, G3 and G4 NOT_APPLICABLE (doc task), G2 NOT_RUN then PASS by an independent re-run, G7 by `check_completion.py`: **ready for READY_FOR_APPROVAL (exit 0)**. For COMPLETED the script refused (exit 1) because no owner approval is recorded. **HD-01 is not COMPLETED; that needs you.** |
| **HD-02**, controlled failure on a throw-away copy with an injected broken link | `run_gates.py`: **G6 FAIL**, G5 BLOCKED (copy is not a git repository), G2 NOT_RUN; exit 1. `check_completion.py` refused (exit 1) and listed the three gates. The task could not reach READY_FOR_APPROVAL |
| Reviewer findings from HD-01 | Two fixed: the ID script now prints a no-duplicates line; G5 now also checks untracked files in `design/prototype/` |

This shows the workflow and the refusals work on documentation tasks. It does not show that the future application is ready.

## 14. Actual execution evidence

| Command | Exit code | Result |
|---|---|---|
| `python3 tools/docs/check_docs.py` (start) | 0 | 75 files, 0 problems |
| `python3 design/tools/verify/verify_package.py --no-write` (start) | 0 | 13 of 13 |
| `python3 scripts/harness/check_ids.py` (real repo) | 0 | 55 DEV, 30 DEC, 16 KI, 23 TR, 10 TC, 39 SR IDs, no duplicates (these match the counts in Phase 5 documents) |
| `python3 scripts/harness/check_index.py` (real repo, before the report existed) | 0 | 58 documents listed |
| `python3 -m unittest discover -s tests/harness` | 0 | 44 tests OK |
| `python3 scripts/harness/run_gates.py --write docs/05-development/tasks/HD-01.md` | 0 | gates as in §13; the evidence is in `docs/05-development/evidence/HD-01.json` |
| `python3 scripts/harness/check_completion.py --target READY_FOR_APPROVAL` (HD-01) | 0 | ready |
| `python3 scripts/harness/check_completion.py --target COMPLETED` (HD-01) | 1 | no `completion_approval` |
| `git diff --quiet design-v2-baseline -- design/prototype` | 0 | prototype identical to the tag |

**Final checks after the last edit (2026-12-12):** `check_docs.py` exit 0 (93 files, 1238 links, 0 problems); `check_ids.py` exit 0; `check_index.py` exit 0 (71 documents); harness tests exit 0 (44 OK); `run_gates.py` on HD-01 re-run: G1, G2 (review kept), G5, G6 PASS, G3 and G4 NOT_APPLICABLE; `check_completion.py --target READY_FOR_APPROVAL` exit 0; `git status --porcelain -- design` shows 0 paths; the tag `design-v2-baseline` still resolves.

**One unexplained result:** in one of about eleven runs, `verify_package.py --no-write` exited 2 and its output was not kept (its last line was a Python framework path). Seven later runs, written to files, all exited 0 and `design/` was unchanged. The cause is not known; Phase 5 recorded a similar one-off exit 1 (DOCUMENTATION_READINESS_REPORT §6). Treat a non-zero exit from this script as a real finding and keep its output.

## 15. Failure recovery strategy

Two attempts per cause, then BLOCKED with a blocker report; no automatic retry of consequential actions; no destructive Git recovery ([FAILURE_RECOVERY.md](05-development/harness/FAILURE_RECOVERY.md)). Instruction-level; scripts do not count retries.

## 16. Session continuity strategy

Handoff file with front matter, one page, written from `git status`; `check_handoff.py` lists differences before work resumes ([CONTEXT_POLICY.md](05-development/harness/CONTEXT_POLICY.md) §5). Tested on a throw-away repository (3 tests). Not yet tried across two real sessions.

## 17. Files created or modified

Counts from `git status --short` on 2026-12-12 (before this report): **10 modified** (`.claude/settings.json`, `CLAUDE.md`, AI_DEVELOPMENT_WORKFLOW, DEVELOPMENT_ENVIRONMENT, AI_DEVELOPMENT_SECURITY, CHANGELOG, DECISION_LOG, KNOWN_ISSUES, DOCUMENTATION_READINESS_REPORT, INDEX); new: 4 skills, 1 workflow, `docs/04-engines/AI_DIRECTOR_HARNESS.md`, 11 harness documents, this report, `docs/05-development/tasks/HD-01.md`, evidence files, `scripts/harness/`, `tests/harness/`, `templates/`. Nothing under `design/` changed. `AGENT_REGISTRY.md` and the agent files were not changed.

## 18. Security considerations

- The repository is public: evidence is scrubbed of home and temp paths and checked for absolute paths; `check_docs.py` still checks secrets and private paths.
- No credentials, installs, downloads, paid calls or MCP changes were made. Only Context7 stays configured.
- A probe write into the protected folder happened (and was undone). It is disclosed here because it shows the deny rule was not active in that session.
- Permission rules and the hook are guard rails, not a security boundary.

## 19. Cost and resource considerations

Mechanical checks are scripts, not model calls. Two background agents were used in this phase: one documentation lookup and one read-only review of HD-01. The harness adds no per-edit hook work (the hook runs only on shell commands and takes milliseconds). Development costs (Claude Code usage) are separate from future runtime costs: the application's AI Director is local-first and has no per-use cloud cost by default ([AI_DIRECTOR_HARNESS.md](04-engines/AI_DIRECTOR_HARNESS.md) §2).

## 20. Preliminary application AI Director harness

[AI_DIRECTOR_HARNESS.md](04-engines/AI_DIRECTOR_HARNESS.md): flow, 17 controls (context, providers, command registry, scope, validation, dry run, approval, atomic apply, undo, cancel, recovery, history, local-first), prompt-injection handling and evaluation plan. PROPOSED; subject to TE-04 and TE-08; nothing implemented.

## 21. Known limitations

- Live loading of hook, deny rules, skills and agents is unconfirmed (KI-17).
- The tests ran on one machine; Windows is untested (KI-18).
- Agent choice, context loading, status timing and honest reporting are instructions, not enforced.
- No script checks that a needed decision is ACCEPTED (all are PROPOSED).
- G2 and the review part of G5 depend on a reviewer's judgement; evidence JSON can be edited by hand, so the diff must be read.
- The scripts do not test prose accuracy.
- `verify_package.py` exited non-zero once for an unknown reason (§14).
- Behavioural scenarios S2b and S3 were not run.
- `CLAUDE.md` is 105 lines, slightly over its own "about 100" guideline.
- The `.gitignore` has no local evidence folder; raw logs stay outside the repository.

## 22. Unverified assumptions

- The session root caused the missing live controls.
- The hook features exist on Claude Code 2.1.179 and in the PowerShell tool.
- Skill files with only `name` and `description` are listed by Claude Code (the Phase 4 skills were, on 2.1.222).
- The workflow file is valid for GitHub Actions (not run).
- `python3` (and `python`) allow rules match as intended.

## 23. Remaining blockers and conditions

1. **Run the live checklist** ([HARNESS_RUNBOOK.md](05-development/harness/HARNESS_RUNBOOK.md) §6) in a session started inside the repository; record the result in DEVELOPMENT_ENVIRONMENT §9. If the deny rule or hook does not load, fix that before Phase 7 code work.
2. **Run `python -m unittest discover -s tests/harness` on the Windows machine** (KI-18).
3. **Review and commit** the harness files when you decide (no commit was made). Per DEC-006, merge only with your approval.
4. **Accept or reject** DEC-031, the CI workflow, the `python3` allow rules and the hook.
5. Phase 7 blockers from Phase 5 are unchanged (B-01, B-02, B-05, B-06; KI-02, KI-03).

## 24. Recommended next steps

1. Review this report, DEC-031 and `settings.json`.
2. Run the live checklist and the Windows test; update KI-17 and KI-18.
3. Approve HD-01 completion if you accept the demonstration (add `completion_approval`), or leave it as an example.
4. Commit on `chore/agent-harness`, push and open a pull request when you are ready; the workflow then gets its first run.
5. Start Phase 7 with the experiment prerequisites (DEV-001 to DEV-007).

---

## Change history

| Date | Change |
|---|---|
| 2026-12-12 | Written in Phase 6 |
