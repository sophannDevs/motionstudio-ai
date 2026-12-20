# Issue management

How a problem in MotionStudio AI is recorded, classified, followed to a verified fix and closed. Written for the project owner, who is the only user and the approver, and for the Claude Code sessions that do the investigation and the fix.

- **Status:** DRAFT, for the owner's approval · **Date:** 2026-12-20 · **Phase 11, Stage 11.2** (Phase 11-lite, approved 2026-12-20)
- **Decision:** [DEC-052](../08-decisions/DECISION_LOG.md) (PROPOSED)
- **Related:** [LOCAL_USE_BASELINE.md](LOCAL_USE_BASELINE.md) · [KNOWN_ISSUES.md](../08-decisions/KNOWN_ISSUES.md) · [TASK_LIFECYCLE.md](../05-development/harness/TASK_LIFECYCLE.md) · [QUALITY_GATES.md](../05-development/harness/QUALITY_GATES.md) · [EVIDENCE_POLICY.md](../05-development/harness/EVIDENCE_POLICY.md) · [AGENT_ROUTING.md](../05-development/harness/AGENT_ROUTING.md)

## 1. Where issues live

- **The register is [KNOWN_ISSUES.md](../08-decisions/KNOWN_ISSUES.md).** Its IDs (`KI-nn`) are stable and never reused, and many documents already cite them. No second register and no new ID prefix is added.
- **No public issue tracker is used.** The repository is public, so an issue there would publish logs, paths and security findings before a fix exists, and the app has one user. If the owner later wants GitHub Issues, security findings stay in the register or a private channel until fixed (DEC-052).
- **A fix is a task, not a register edit.** Every fix goes through the existing harness (`task-plan`, then `task-complete`; [HARNESS_RUNBOOK.md](../05-development/harness/HARNESS_RUNBOOK.md)) as a `DEV-xxx` task or a milestone task. The register row links to it.
- **Risks, open questions and requirements stay where they are tracked** (risk register, decision log, ACCEPTANCE_CRITERIA). The register holds problems with a present effect.

## 2. Issue types

| Type | Meaning | Maintenance route |
|---|---|---|
| Bug | Behaviour differs from the requirement or the design | Standard flow (§6) |
| Regression | Worked at an earlier commit and does not now | Standard flow; find the commit with `git bisect` between a known good commit and the current one |
| Crash | The app, a renderer or a child process (FFmpeg) ends unexpectedly | Standard flow; evidence from the log first; never crash the owner's real session on purpose |
| Data integrity | A project or setting is lost, corrupted, overwritten or made unreadable | Severity Critical; project data is never touched without a copy (§8) |
| Security vulnerability | A control in [SECURITY.md](../06-quality/SECURITY.md) fails or is missing | Standard flow with the `security-reviewer`; kept out of public view until fixed |
| Performance | Slower or heavier than a pass mark in [PERFORMANCE.md](../06-quality/PERFORMANCE.md) | Needs a measurement before and after; no claim without one |
| Compatibility | Fails on a macOS version, display or file | Reported with the exact versions |
| Installation | The build does not install, start or update | Reported against a named build (the DMG records no commit, so the commit must be named) |
| Documentation | A document is wrong, stale or contradicts another | `doc-update` skill |
| Feature request | Wanted behaviour that no requirement states | Not a defect. Goes to the backlog, not the register |
| Technical debt | Works, but costs future work or risk | Register row, Low severity unless it hides a defect |
| AI quality | Output of a local model is poor | **Not applicable now:** no model ships in the MVP ([baseline](LOCAL_USE_BASELINE.md) §2) |

## 3. Severity

Severity is the harm if the problem happens. It does not say when to fix it (§4).

| Severity | Meaning | Examples |
|---|---|---|
| **S1 Critical** | The app cannot start; project data is lost, corrupted or silently replaced; data is exposed; code from a project or input runs | A crafted project reads any file the user can read; an older `.bak` silently replaces newer work (KI-31 as found) |
| **S2 High** | An essential workflow fails for normal use, with no workaround | Every export fails; a saved project cannot be reopened; playback is unusable |
| **S3 Medium** | Wrong behaviour in some cases, a recoverable error, or a slowdown, usually with a workaround | Undo fails after the toast was held open (KI-30); one relink step too many |
| **S4 Low** | Cosmetic, wording, a missing nicety, documentation, or debt with no effect on behaviour | A wrong tooltip; a stale status line |

**Rule:** security and data-integrity findings keep the severity their effect earns. Nobody lowers it to make a task or a milestone look finished. The reason a finding is *postponed* goes in its priority and status (§4), never in its severity.

## 4. Priority

Priority is when to act. It is set separately from severity, at triage, by the owner on the recommendation of the session.

| Priority | Meaning |
|---|---|
| **P0** | Stop other work. Data is at risk now, or the app does not start |
| **P1** | Next task to plan |
| **P2** | Plan when the owner picks it up |
| **P3** | Backlog; may stay open |

**How to set it.** Start from the severity (S1 gives P0, S2 gives P1, S3 gives P2, S4 gives P3). Then consider:
- **Raise one level** if the problem is frequent, has no workaround, or puts data at risk.
- **Lower one level** if it is rare and a workaround is easy.
- **Lower further only for a reason the owner writes in the row** (for example "Windows only, and Windows is not planned"). This is the only way an S1 or S2 security or data-integrity finding is postponed, and the row says so.

## 5. Lifecycle

| Status | Meaning | To leave it you need |
|---|---|---|
| NEW | Filed, not looked at | A triage: type, severity, priority, affected version or commit |
| TRIAGED | Classified | A reproduction attempt planned, or a reason it cannot be reproduced |
| NEEDS INFORMATION | Cannot go on without more evidence | The missing item, named in the row |
| INVESTIGATING | Reproduction and root cause under way | A recorded reproduction (or the statement "not reproduced"), the evidence collected |
| ROOT CAUSE CONFIRMED | The cause is shown by evidence | The cause classified CONFIRMED, LIKELY, POSSIBLE or NOT CONFIRMED (§7). Only CONFIRMED allows a fix plan for a defect |
| FIX PLANNED | The smallest fix is described and approved | An approved plan: files, side effects, compatibility, security, migration (§6 step 8) |
| IN DEVELOPMENT | The fix is being written and reviewed | The change reviewed; no test weakened |
| READY FOR TESTING | The change is complete | The checks of the task's gates have run |
| VERIFIED | The fix is proved | Evidence in §6 step 11 |
| CLOSED | Finished | Verified, merged into `main` with the owner's approval, the register row and documents updated |
| REOPENED | The problem came back or the fix was incomplete | A new reproduction; the row keeps its ID and history |
| DEFERRED | The owner chose not to act | The owner's reason, written in the row, with the date |

**Not fixed because code changed.** An issue is never VERIFIED, and never CLOSED, only because a change was made. The verification evidence is required.

**Release statuses are not used.** READY FOR RELEASE and RELEASED apply only if the owner ever decides to release (the baseline records that none is planned). If that happens, they are added after VERIFIED and the release process ([RELEASE_PROCESS.md](../07-operations/RELEASE_PROCESS.md)) applies.

**Close reasons** besides a verified fix: duplicate of another KI, cannot reproduce after a recorded attempt on the stated build, not a defect (by design, with the requirement cited), and obsolete (the code is gone).

## 6. The standard flow

This is the prompt's 20 steps cut to what a one-user local app needs. Stop whenever approval or evidence is missing.

1. **Receive.** Open a register row (§9) with a title, type, the build or commit, and what was seen. State facts and assumptions separately.
2. **Collect evidence.** Log excerpts, error codes, screenshots, the steps. Redact first (§10).
3. **Classify.** Severity and priority (§3, §4). Link the requirement (`REQ-xx` or a feature ID) and the affected component.
4. **Reproduce** in an isolated scratch project or fixture, on a build of a named commit. Record the failing behaviour. If it cannot be reproduced, say so and stop at NEEDS INFORMATION.
5. **Find the root cause** (§7). Check `git log` for the code involved.
6. **Confirm or qualify it** with one of the four classes.
7. **Check the requirements and architecture** the fix would touch.
8. **Plan the smallest fix** with the `task-plan` skill: affected files, side effects, backward compatibility, security, a migration if the file format changes. The owner approves consequential changes. Product behaviour is never changed silently.
9. **Add a regression test first** where one is practical, and watch it fail for the right reason.
10. **Implement** the focused fix. No unrelated refactoring. No test weakened, skipped or deleted to get a pass.
11. **Verify.** All of:
    - the new test passes;
    - the original reproduction no longer fails;
    - the adjacent functionality was exercised;
    - the project's checks pass (type checks, import rules, unit and dom tests; e2e when the area is covered by it), with the real output recorded and a skipped test counted as not run.
12. **Review** security and architecture impact with the matching agent when the change touches IPC, files, paths, project parsing or the main process.
13. **Update** documents, the register row and the traceability where a requirement is affected.
14. **Resolution report** (§12).
15. **Owner approval, then merge.** Nothing is pushed or merged by the session on its own.

## 7. Root cause investigation

- **Sources:** the main log, error codes, the source, `git log` and `git bisect`, the project file and its schema, the IPC call, the renderer and main state, FFmpeg's output, the operating system's behaviour.
- **Isolation:** a scratch project or a fixture pack, a scratch user-data folder, a build of a named commit. Never the owner's real projects, and no unrelated user file is opened.
- **Classify the cause:**

| Class | Standard |
|---|---|
| CONFIRMED | Reproduced, and the change that removes the cause removes the failure; or the faulty line is shown by a test |
| LIKELY | Fits all the evidence; not yet shown |
| POSSIBLE | One of several that fit |
| NOT CONFIRMED | Evidence is insufficient. No cause is written down; the row says what evidence is missing |

A cause is never invented to close a row.

## 8. Project data

- Anything that reads, repairs or migrates a project works on a copy.
- Recovery never deletes or overwrites a user's project automatically.
- A migration that changes the file format needs a backup step and a note in [PROJECT_SCHEMA.md](../03-architecture/PROJECT_SCHEMA.md) §11, and the row records whether it can be undone. (Older app versions cannot read newer data, so "roll back the app" is not a safe fix for a schema change.)
- Every fixed data-integrity defect keeps its regression test.

## 9. Register row

New rows of [KNOWN_ISSUES.md](../08-decisions/KNOWN_ISSUES.md) start the *Issue* cell with a tag line, then the existing columns follow:

`**[Type · S# · P# · STATUS]**` then the title in bold, as in the existing rows.

Existing rows KI-01 to KI-34 keep their text. §11 gives their classification as a dated snapshot, not an edit of those rows. A row is never deleted or renumbered; a closed issue stays, with its resolution and date.

## 10. Evidence, logs and privacy

- **Do not ask for or attach project files** unless they are the only way to reproduce. Prefer a scratch project that shows the same behaviour.
- **Redact before sharing.** The main log already replaces the home folder, user name and host name with `<home>`, `<user>` and `<host>` ([log.ts](../../app/src/main/log.ts)). Also remove other absolute paths, project and asset names, prompts, voice files and any key or token. Check a log excerpt by reading it, because the redactor covers only those three values (SR-35 is partly open).
- **The log is local.** It rotates at 1 MB and keeps 3 files (`app/src/main/config.ts:20`). The app sends nothing.
- **No telemetry** is added by maintenance. An exportable diagnostic report is a separate proposal that needs the owner's approval (Phase 11-lite, Stage 11.4).
- **Security findings:** keep the detail in the register row and the task record until fixed; the repository is public, so describe the effect, not an exploit recipe.

## 11. Snapshot of open application issues (2026-12-20)

A first triage of the rows that concern the code or the harness, using §3 to §5. KI-01 to KI-24 are pre-code planning rows, many overtaken, and are **not classified** here. The classification is a recommendation for the owner's approval, and the register stays authoritative for each row's text.

| ID | Type | Sev | Prio | Status (proposed) | Basis |
|---|---|---|---|---|---|
| KI-25 | Security vulnerability | S1 | n/a (fixed) | VERIFIED, to CLOSE | Fixed by DEV-065, which is merged into `main` (`git merge-base --is-ancestor`, 2026-12-20). The row still says merge is pending. Severity follows §3 (a crafted project reads files); priority no longer applies once fixed |
| KI-31 | Data integrity | S1 | n/a (fixed) | VERIFIED, to CLOSE | Fixed by DEV-065, merged. Tests named in the row. Windows part NOT VERIFIED and not planned |
| KI-33 | Security vulnerability | S3 | P3 | DEFERRED (the residual) | Two parts fixed and merged. Left open: a swap between check and read, and no header check on the voice reference path. A hostile project and a local race are both needed. The owner confirms or raises the severity |
| KI-32 | Bug | S4 | n/a (fixed) | CLOSED | DEV-066 built and approved 2026-12-19 |
| KI-30 | Bug | S3 | P2 | TRIAGED, awaiting the owner's fix choice | The 10 s delete delay is still in the code (`app/src/main/project/service.ts:790`; the row cites `:695`, now stale). The project still reaches the system trash, so data is recoverable |
| KI-34 | Bug | S4 | P3 | DEFERRED | Two Finder-copied folders share an id; mapped-drive part is Windows only |
| KI-26 | Security vulnerability | S3 | P3 | DEFERRED | Windows only, and Windows is not planned (owner, 2026-12-19). The row says fix before signing; signing is not planned either |
| KI-27 | Technical debt | S4 | P3 | DEFERRED | A Windows test passes without asserting. Not planned |
| KI-29 | Technical debt | S4 | P2 | TRIAGED | The task validator skips checks on records with a trailing comment. It weakens a harness gate, so it is worth a small task before the next milestone |
| KI-28 | Documentation | S4 | P3 | INVESTIGATING (partly done) | The SECURITY.md §17 "Status now" column is still not audited row by row |

**Stale statuses found while building this table** (flagged, not edited):
- KI-25, KI-31, KI-33: "merge pending" in the row, but DEV-065 is merged.
- [TASKS.md](../05-development/TASKS.md) row DEV-065 reads "not merged", which also disagrees with git. TASKS.md is the authority for task status, so the owner decides whether to correct it.
- KI-30 cites a line number that has moved.

**Update (2026-12-20, HD-02).** KI-29 was taken through the flow as the Phase 11 exercise: [HD-02](../05-development/tasks/HD-02.md) (plan and completion approved by the owner, 2026-12-20). KI-29 is closed. The exercise found one new issue, filed as KI-35 (technical debt, S4, P3).

## 12. Resolution report

The `task-complete` summary of the fix task *is* the resolution report; the register row links to it. It must contain the following. Anything not verified is said so.

```
Issue:        KI-nn, type, severity, priority, build or commit affected
Impact:       who or what is affected, workaround
Root cause:   CONFIRMED / LIKELY / POSSIBLE / NOT CONFIRMED, with the evidence
Fix:          what changed, files, requirement IDs, compatibility and migration impact
Verification: reproduction before the fix; the regression test (name, path);
              reproduction after the fix; adjacent checks; the real command output
Not verified: ...
Status:       VERIFIED, awaiting owner approval / CLOSED (commit)
```

## 13. Report template (for a new row)

```
Title:             a short description of the effect
Type / Severity / Priority:  from §2 to §4 (severity is a recommendation until triaged)
Build:             version and commit (the DMG records no commit, so name it)
Machine:           macOS version and hardware, only what matters
Area and feature:  workspace or screen, feature ID, requirement ID
Steps:             numbered; start from a scratch project
Expected / Actual: one line each
Frequency:         always / sometimes (how often) / once
Workaround:        none, or the steps
Evidence:          redacted log lines, error code, screenshot (no project content)
Model version:     not applicable in the MVP
Status:            NEW
Assigned:          the session or the owner
```

## 14. Who does what

| Role | Done by |
|---|---|
| Intake, triage, orchestration of the flow, every file edit | The main Claude Code session (the only writer) |
| Duplicate search, impact reading, requirement mapping | The main session, with `product-manager` when the requirement is unclear |
| Reproduction, regression tests, verification, evidence review | `qa-engineer` (read-only) and the main session's commands |
| Architecture impact of a fix | `system-architect` when a boundary, schema or IPC contract changes |
| Security impact | `security-reviewer` for any security or data-integrity issue and any change to IPC, paths or file parsing |
| Approval of severity changes, fix plans, DEFERRED, merge | The owner |

No new agent is created. The agents are advisory and read-only ([AGENT_REGISTRY.md](../05-development/AGENT_REGISTRY.md)); results of an agent are never recorded unless it ran.

## 15. Not decided here

- Whether to use a tracker outside the repository (DEC-052 recommends not).
- Hotfix, update and rollback procedures: Stage 11.7. They need a release to attach to, and the baseline records none.
- The diagnostic report export: Stage 11.4, with the owner's approval.

## Change history

| Date | Change |
|---|---|
| 2026-12-20 | Created for Phase 11, Stage 11.2: types, severity, priority, lifecycle, the standard flow, templates and a first triage snapshot of the open application issues |
| 2026-12-20 | §11: update for KI-29 (HD-02, the exercise) |
| 2026-12-20 | §11: KI-29 closed by HD-02; KI-35 filed from the exercise |
