# Maintenance readiness report (Phase 11)

Is the project ready to be maintained? This report closes Phase 11-lite: what was built, what was checked, what is still missing, and what the owner must decide. Written for the project owner, who is the only user and the approver.

- **Status:** DRAFT, for the owner's approval · **Date:** 2026-12-20 · **Phase 11** (scope: Phase 11-lite, approved by the owner on 2026-12-20)
- **Source checked:** `main` at `6da9d08`; the application code is unchanged since the baseline commit `4205b3e` (`git diff --stat 8ca529d~1 HEAD -- app` lists nothing)
- **Classification:** **MAINTENANCE SYSTEM READY WITH CONDITIONS**, for local use on the owner's Mac. It is **not** a rating for maintaining a release, because no release exists (§1)

## 1. Executive summary

- **No production release exists.** The owner uses the app only on their own Mac (2026-12-19). Phase 10 did not run, there is no release tag and no `RELEASE_READINESS_REPORT.md`. Phase 11 therefore used a **local-use baseline** in place of a production baseline ([LOCAL_USE_BASELINE.md](09-maintenance/LOCAL_USE_BASELINE.md)). Hotfix, update-channel, signing and release procedures are NOT APPLICABLE and were not written.
- **The existing harness already covers maintenance.** No agent, skill or script was added. One agent definition was updated (`qa-engineer`, owner-approved) and one harness defect was fixed as the workflow exercise (HD-02).
- **Six documents were written** in `docs/09-maintenance/`: baseline, issue management, agent workflow, diagnostics, security and dependencies, backup and rollback. Together with DEC-052 (PROPOSED), they replace the 18 documents the prompt asked for.
- **One real defect went through the whole flow** (KI-29, HD-02): reproduced, root cause CONFIRMED, regression tests written first (6 of 9 failed before the fix), verified, approved. It was a harness defect, not an application defect.
- **What is not proved:** the dependency audit was not run, the e2e suite and the packaged smoke test were not run, no performance was measured on the app, the live deny rules were not seen working (KI-17), and the diagnostics gaps are documented but not built.
- **The conditions** that keep this from plain READY are in §30 and §32. The most important are: run the audit, decide which gaps become register rows, and approve a first diagnostics step (A).

## 2. Verified production baseline

**None.** The accurate label is "local-use baseline, no release" ([LOCAL_USE_BASELINE.md](09-maintenance/LOCAL_USE_BASELINE.md) §1).

| Item | Value | Source |
|---|---|---|
| Baseline commit | `4205b3e866b9e94ce4f3009869fcd742ffba7a34` | `git rev-parse`, 2026-12-20 |
| Lockfile SHA-256 | `bc82db47c197be515b69289e3940cf81271f08c76dec678d8cee4aab9570d104` | `shasum -a 256 app/pnpm-lock.yaml` |
| Only build artifact | `MotionStudio-AI-0.1.0-arm64-unsigned.dmg`, 133,073,520 bytes, SHA-256 `ba38448a…9b95` (full value in the baseline §2.1), git-ignored | baseline §2.1 |
| Artifact source commit | **NOT VERIFIED.** The file time falls before two later app commits (`37a1d6e`, `4205b3e`), so the DMG does not contain them | baseline §2.1 |

## 3. Current application version

`0.1.0` (`app/package.json`). Schemas: project 1, settings 2, history stores 1, IPC contract 1. No database. No model, sidecar or Python runtime ships. Source: baseline §2.

## 4. Release verification status

| Question | Answer |
|---|---|
| Is there a release? | No. No tag except `design-v2-baseline` |
| `RELEASE_READINESS_REPORT.md` | Does not exist |
| Phase 10 | Not started. The readiness check rates Phase 9 NOT READY ([report](RELEASE_TESTING_READINESS_REPORT.md) §1), approved by the owner |
| Last packaged smoke test | 16 passed, 0 failed, 1 skipped, 2026-12-19, on the DMG above ([DEPLOYMENT.md](07-operations/DEPLOYMENT.md) §15.1) |
| Release items that remain open if the owner ever releases | B-05, B-06, SR-51, the release parts of DEV-033 and DEV-034 (CLAUDE.md) |

## 5. Existing maintenance capabilities

Found in the repository before Phase 11, and reused:

- The harness: six read-only agents, seven skills, gates G1 to G7, task records, evidence files (44 evidence files before HD-02; counted in [MAINTENANCE_AGENT_WORKFLOW.md](09-maintenance/MAINTENANCE_AGENT_WORKFLOW.md) §3).
- The register of problems, [KNOWN_ISSUES.md](08-decisions/KNOWN_ISSUES.md), with stable IDs (35 rows after KI-35).
- The log: structured, rotated, redacted, no telemetry ([DIAGNOSTICS_GUIDE.md](09-maintenance/DIAGNOSTICS_GUIDE.md) §2).
- Crash-safe saves, one backup generation, recovery snapshots ([BACKUP_ROLLBACK_COMPATIBILITY.md](09-maintenance/BACKUP_ROLLBACK_COMPATIBILITY.md) §2).
- Security controls with tests ([SECURITY_AND_DEPENDENCIES.md](09-maintenance/SECURITY_AND_DEPENDENCIES.md) §4), and the last dependency audit (DEV-151).
- The operations documents: DEPLOYMENT, TROUBLESHOOTING, RELEASE_PROCESS.

## 6. Identified maintenance gaps

Each is a candidate register row. **None is filed except KI-35**, because the owner has not triaged them.

| Area | Gaps | Where |
|---|---|---|
| Diagnostics | 8: a failed export is not logged; no way to open the logs; no diagnostics export; no correlation ids; thin environment; GPU and utility process loss not handled; redaction narrower than the design (SR-35); error codes not in one table | DIAGNOSTICS_GUIDE §5 |
| Backup and rollback | 6: one backup generation; installing a build deletes the old app; the pre-migration backup is specified and not built; history stores reset on a newer file while settings do not; no integrity check tool; one wrong document (fixed) | BACKUP_ROLLBACK_COMPATIBILITY §7 |
| Security | Open: 26 build-tool advisories (DEV-151), SR-43, SR-35, SR-19, SR-32 partial, the KI-33 residual | SECURITY_AND_DEPENDENCIES §5 |
| Agent workflow | `run_gates.py` does not compute G3 and G4 for code tasks; KI-17 (live rules unconfirmed); the `qa-engineer` edit is unvalidated until a new session loads it | MAINTENANCE_AGENT_WORKFLOW §6, §7 |
| Baseline | The DMG records no commit; no tag; no kept copy of the artifact | baseline §2.1, §6 |
| Not examined in Phase 11 | Performance on the app, accessibility, the screens against the design screenshots | §20, §31 |

## 7. Issue management workflow

15 steps, from intake to the owner's approval, with 12 statuses and 12 issue types. The register is KNOWN_ISSUES (DEC-052, PROPOSED: no public tracker, because the repository is public and the app has one user). A fix is a harness task; a register row is never edited to close it without verification evidence. See [ISSUE_MANAGEMENT.md](09-maintenance/ISSUE_MANAGEMENT.md) §1 to §6, §9, §13 (the report template).

## 8. Issue severity and priority policy

Severity is the harm (S1 to S4). Priority is when to act (P0 to P3) and is set separately, by the owner on the session's recommendation. Security and data-integrity findings keep the severity their effect earns; a postponement goes in the priority and status, with the owner's written reason. See [ISSUE_MANAGEMENT.md](09-maintenance/ISSUE_MANAGEMENT.md) §3 and §4. A first triage of the 10 open application rows is in §11 of that document, as a recommendation for the owner's approval; it is not an edit of the register.

## 9. Maintenance Agent Harness configuration

**The main session is the orchestrator and the only writer.** No second orchestrator and no new agent were created. Changes made:

- `qa-engineer` definition updated for the Mac and for maintenance (`a17f49b`, owner-approved): shell line, context list, and "a test that opens the app window is not run without the owner's approval". Its tools are unchanged.
- A dated note in AGENT_ROUTING that "bug investigation" and "regression" are no longer deferred (`c9c48db`).
- A note in AGENT_REGISTRY for the `qa-engineer` change.

Permission controls were read from `.claude/settings.json`, not tested live ([MAINTENANCE_AGENT_WORKFLOW.md](09-maintenance/MAINTENANCE_AGENT_WORKFLOW.md) §4).

## 10. Agent responsibility mapping

11 prompt responsibilities mapped to existing agents, skills and scripts, with what is covered, partly covered or not applicable (performance: partly; AI quality and release management: not applicable). See [MAINTENANCE_AGENT_WORKFLOW.md](09-maintenance/MAINTENANCE_AGENT_WORKFLOW.md) §2 and §3. In the 44 evidence files that existed on 2026-12-20, 43 have a review entry; `product-manager` and `technical-researcher` appear in none. That shows the agents were used, not that each review was good.

## 11. Root cause investigation workflow

Evidence sources, isolation (a scratch project and a named commit, never the owner's real projects), and four cause classes: CONFIRMED, LIKELY, POSSIBLE, NOT CONFIRMED. "A cause is never invented to close a row." See [ISSUE_MANAGEMENT.md](09-maintenance/ISSUE_MANAGEMENT.md) §7 and §8. Used for real once: KI-29 (CONFIRMED). The one crash in the real log (`renderer process gone`, reason `killed`) was left NOT CONFIRMED because the log cannot say what killed it ([DIAGNOSTICS_GUIDE.md](09-maintenance/DIAGNOSTICS_GUIDE.md) §3).

## 12. Defect resolution workflow

`task-plan` (G1, stop at AWAITING_APPROVAL), implement inside the approved plan, `task-complete` (gates, evidence), the owner approves, then commit and push on the owner's word. A fix is a `code` task; no "fix" task type was added. The task's completion summary is the resolution report ([ISSUE_MANAGEMENT.md](09-maintenance/ISSUE_MANAGEMENT.md) §12). HD-02 followed it end to end (§27).

## 13. Regression testing workflow

A regression test is written first and must fail for the stated reason before the fix. Checks: type checks (4 projects), import rules, unit and dom tests; e2e and the packaged smoke test for the shell, renderer framework, Pixi or build tools, **each needing the owner's approval because they open the app window**. G3 and G4 are recorded by hand for `code` tasks, because `run_gates.py` leaves them NOT_RUN (MAINTENANCE_AGENT_WORKFLOW §5; KI-35 is a related defect). A skipped test counts as not run.

## 14. Diagnostic capabilities

Exists: JSON log (0600, 1 MB, 3 rotated files, home, user and host redacted), renderer error forwarding, main-process failure logging, 12 IPC error codes, task errors in the Task center, network-block logging, no telemetry. The real log on this Mac (read as counts only): 105 lines, 102 info, 2 warn, 1 error, 0 lines containing a home path, user or host name. See [DIAGNOSTICS_GUIDE.md](09-maintenance/DIAGNOSTICS_GUIDE.md) §2 to §4.

## 15. Logging improvements

**None built.** Eight gaps are listed and a three-step proposal is ready, each step its own harness task needing approval: **A** (log every export failure and the environment at startup; handle `child-process-gone`), **B** (a "Show log folder" menu item), **C** (a diagnostics report export from an allowlist, shown in a preview, saved to a file, never sent). B and C need a new IPC channel and a DEC entry. See [DIAGNOSTICS_GUIDE.md](09-maintenance/DIAGNOSTICS_GUIDE.md) §5 and §6.

## 16. Security maintenance procedures

Threats for local use, 12 controls re-read in the code with their tests, seven open items, and a review checklist: every 4 weeks and after an Electron or shipped-package advisory (**the cadence is a proposal, not approved**). Findings are classified as Security vulnerability and not downgraded without a written reason; exploit detail stays out of the public repository until fixed. See [SECURITY_AND_DEPENDENCIES.md](09-maintenance/SECURITY_AND_DEPENDENCIES.md) §2, §4, §5, §7.

## 17. Dependency maintenance procedures

Exact versions only; one cause per change; look at release notes and licences first (`tech-research`); verify after; new package, install script or download needs approval; rollback by `git revert`. Electron: stay on a supported major (45 ends support on 27 April 2027, per DEV-151, accessed 2026-12-16; **not re-checked today**). FFmpeg: rebuild from a pinned, hash-checked source archive. The lockfile is unchanged since `3a42252`. **The audit was not run in Phase 11**; the last result is from 2026-12-16 (0 advisories in 25 production packages; 26 in build tools via `electron-builder` 26.18.0). See [SECURITY_AND_DEPENDENCIES.md](09-maintenance/SECURITY_AND_DEPENDENCIES.md) §3, §6.

## 18. AI model maintenance procedures

**NOT APPLICABLE.** No model, runtime or sidecar ships in the MVP, so there is nothing to update, evaluate or roll back, and nothing that could update itself. If a model is ever added, it needs the owner's approval and its own workflow; the restriction "do not automatically update AI models" holds because there is no mechanism to do it.

## 19. Multilingual evaluation procedures

**NOT APPLICABLE to models.** No language model ships. The app bundles Khmer and Korean fonts (`@fontsource/noto-sans-khmer`, `@fontsource/noto-sans-kr`, `app/package.json`), but how well the interface and text layers render those scripts was **not examined in Phase 11** and no evaluation procedure was written. This is a gap if the owner relies on those languages; it would be a documentation and test task.

## 20. Performance baseline

**Not measured in Phase 11.** The only readings are the Phase 7 proof-of-concept results on this Mac (for example launch to ready 333 ms median, a 1 MB project saved in 10.7 ms and opened in 28.4 ms, a 60 s 1080p export in 13.1 s), recorded in [PERFORMANCE.md](06-quality/PERFORMANCE.md) §7. They come from test apps and development builds, not from the app as it is now, and this Mac is not a named hardware tier. No benchmark script exists for the app. A performance issue needs a measurement before and after ([ISSUE_MANAGEMENT.md](09-maintenance/ISSUE_MANAGEMENT.md) §2); none is invented here.

## 21. Hotfix process

**NOT APPLICABLE.** A hotfix needs a release to correct. The local procedure is the ordinary fix flow (§12), then rebuild a named commit with `app/scripts/update-local-mac.sh`. If the owner ever releases, [RELEASE_PROCESS.md](07-operations/RELEASE_PROCESS.md) and SECURITY §12 apply ([BACKUP_ROLLBACK_COMPATIBILITY.md](09-maintenance/BACKUP_ROLLBACK_COMPATIBILITY.md) §9).

## 22. Update and rollback procedures

- **The app:** no update mechanism. `update-local-mac.sh` deletes the old app before moving the new one in, so rollback means checking out an older commit and rebuilding (needs `app/vendor/ffmpeg-macos-arm64/`).
- **A project:** one save back (`project.json.bak`); anything older is the owner's own copy or Time Machine, which this project does not set up or check.
- **Settings:** a newer file opens read-only; **history stores:** a newer file is set aside and the list resets.
- **Dependencies:** `git revert` and a rebuild.

See [BACKUP_ROLLBACK_COMPATIBILITY.md](09-maintenance/BACKUP_ROLLBACK_COMPATIBILITY.md) §3 and §4. Tested today: 6 related unit test files, 196 passed, 0 failed, 0 skipped. The forced-kill e2e test was not run (its last record is the 2026-12-12 M1 report: 3 runs of 50 kills, 0 damaged files).

## 23. Backward compatibility requirements

Today only one project format exists, so no migration exists and nothing was migrated. A change to any saved format must follow the nine-step checklist: bump the version, write a pure migration, **back up first** (`project.v<N>.json`, not built), open as unsaved, add an old-version fixture, record that it cannot be undone, keep a build that opens the old format, test the edge cases, ask for approval. TC-009 has no test. See [BACKUP_ROLLBACK_COMPATIBILITY.md](09-maintenance/BACKUP_ROLLBACK_COMPATIBILITY.md) §5 and §6.

## 24. User feedback process

There is one user, the owner, and **no feedback exists**; none is invented. The process is the register: a problem the owner meets becomes a row with the template in ISSUE_MANAGEMENT §13; a wanted behaviour that no requirement states is a feature request and goes to the backlog (§25), not the register. No feedback form, no telemetry and no upload exist or were added. A diagnostics export (step C) would be the only way to share a report, and only by a file the owner chooses to send.

## 25. Product backlog

**Candidates, not owner-prioritized.** The order below is my recommendation for the owner to accept or change. No user feedback supports any of them; each comes from a gap found in the code or documents.

| Order | Item | Source | Size |
|---|---|---|---|
| 1 | Run the dependency audit and record it (needs approval, §32) | SECURITY_AND_DEPENDENCIES §8 | S |
| 2 | Diagnostics step A: log export failures and the environment; handle `child-process-gone` | DIAGNOSTICS_GUIDE gaps 1, 5, 6 | S |
| 3 | Fix KI-30 (Undo of a deleted project can fail), once the owner picks the fix | KNOWN_ISSUES KI-30 | S |
| 4 | Keep the previous app in `update-local-mac.sh` | BACKUP gap 2 | S |
| 5 | Extend the log redactor (SR-35), before any report export | DIAGNOSTICS gap 7 | M |
| 6 | Diagnostics step B, then C (menu item, report export) | DIAGNOSTICS gaps 2, 3 | S, M |
| 7 | Update `electron-builder` to clear the build-tool advisories, if a fixed 26.x exists | DEV-151 | M |
| 8 | SR-43 (hash-check the bundled FFmpeg), SR-19 (project size check before parsing) | SECURITY §5 | M |
| 9 | More than one backup generation, or an integrity check tool | BACKUP gaps 1, 5 | M |

Feature work (including the prompt's proposed Phase 12) is **not** in this backlog; see §34.

## 26. Technical debt register

Candidates only; all are unfiled unless an ID is given. Severity is a proposal.

| Debt | Proposed class | Source |
|---|---|---|
| `run_gates.py --write` drops hand-recorded commands | KI-35, S4, P3, filed 2026-12-20 | KNOWN_ISSUES |
| `run_gates.py` does not compute G3 and G4 for code tasks | S4 | MAINTENANCE_AGENT_WORKFLOW §6 item 4 |
| Log lines carry no correlation ids | S4 | DIAGNOSTICS gap 4 |
| Error codes not in one table | S4 | DIAGNOSTICS gap 8 |
| History stores and settings treat a newer file differently | S4 | BACKUP gap 4 |
| Stale statuses: KI-25, KI-31, KI-33 say "merge pending" though DEV-065 is merged; the TASKS.md DEV-065 row says "not merged"; KI-30 cites a moved line number | S4, documentation | ISSUE_MANAGEMENT §11 |
| KI-28: SECURITY.md §17 "Status now" column not audited row by row | S4, INVESTIGATING | KNOWN_ISSUES |
| Windows-only items: KI-26, KI-27, the Windows part of KI-34 | DEFERRED; Windows is not planned | ISSUE_MANAGEMENT §11 |
| Three tracked `Prompt *.md` files in the repository root | S4, housekeeping; the owner decides | LOCAL_USE_BASELINE §7 |

## 27. Maintenance workflow exercise results

**HD-02 (KI-29), real defect, COMPLETED and approved by the owner on 2026-12-20.** The task validator read a list with a trailing comment as a string and skipped the ID and dependency checks on 14 task records.

| Step | Result | Evidence |
|---|---|---|
| Reproduction | `parse_record` returned a `str` for DEV-057, and the validator printed `ok` although DEV-055 was not Done | HD-02.md |
| Root cause | CONFIRMED | `_common.py`: a list was accepted only if the value ended with `]` |
| Regression tests first | 9 added; **6 failed before the fix**, 3 guard existing behaviour | HD-02.json, command 8 |
| Fix | Parser reads a list with a comment; an unclosed list raises an error; optional `waived_dependencies` (must be a subset of `dependencies`) | `scripts/harness/_common.py`, `validate_task.py` |
| Verification | 53 harness tests pass (44 existing, none edited, plus 9); all 46 records validate (4 needed a waiver field); `check_docs`, `check_ids`, `check_index` pass | HD-02.json |
| Side finding | `run_gates.py --write` dropped hand-recorded commands (KI-35) | KNOWN_ISSUES |

**What the exercise does not show:**
- It exercised the harness, not the application. It did not reproduce a bug in the running app, build, run e2e, or rebuild the DMG.
- **No agent reviewed it** (G2 NOT_APPLICABLE; the owner approved the plan). The maintenance agents were mapped and one definition updated, but none was run in a maintenance review.
- G7 shows NOT_RUN in the evidence file; completion rests on the owner's approval.
- The exercise is real, not synthetic, and is not a customer issue resolution (there are no customers).

## 28. Actual verification evidence

Commands run by me on 2026-12-20 on the owner's Mac (macOS arm64, Node 24.13.1). The unit and type results are from the baseline run at `4205b3e`; no application code has changed since.

| Check | Result |
|---|---|
| Type check, 4 projects | Exit 0 each |
| Import rules | 188 files, 0 problems |
| Unit and dom tests | 66 files, 926 passed, 0 failed, 0 skipped |
| Storage, service, settings, project, history, link-grant tests (Stage 11.7) | 196 passed, 0 failed, 0 skipped |
| Harness tests (`tests/harness`) | 53 tests, OK (44 before HD-02, 9 added) |
| Design baseline (`verify_package.py --no-write`) | 13 of 13 checks pass |
| `check_docs.py` | 195 files, 2200 relative links, 0 problems (with this report and the index change) |
| `check_index.py`, `check_ids.py` | Index lists 104 documents, all exist, none unlisted; no duplicate IDs in 6 registries |
| Real log, counts only | 105 lines; 0 lines with home path, user or host name |

**Not run:** e2e suite, packaged smoke test, a fresh build, the dependency audit, the live deny-rule checklist, any benchmark. Each is named in the document it belongs to.

## 29. Files created or modified

From `git diff --name-status 8ca529d~1 HEAD` (25 files: 9 added, 16 modified), plus this report and the index change.

- **Added (9):** the six documents in `docs/09-maintenance/`; `docs/05-development/tasks/HD-02.md`, `HD-02.plan.md`; `docs/05-development/evidence/HD-02.json`.
- **Modified, harness code and tests:** `scripts/harness/_common.py`, `scripts/harness/validate_task.py`, `tests/harness/test_harness.py`, `templates/tasks/TASK_TEMPLATE.md`.
- **Modified, agent definition:** `.claude/agents/qa-engineer.md` (owner-approved).
- **Modified, task records (front matter only):** DEV-057, DEV-059, DEV-090, DEV-110.
- **Modified, documents:** AGENT_REGISTRY, AGENT_ROUTING, TASK_LIFECYCLE, DECISION_LOG (DEC-052), KNOWN_ISSUES (KI-29 note, KI-35), TROUBLESHOOTING (recovery location corrected), `docs/INDEX.md`.
- **Application code (`app/`):** none changed.

## 30. Remaining risks

| Risk | State |
|---|---|
| A vulnerable dependency is unnoticed | The audit is 4 days old and was not re-run; the build-tool advisories (26) are open |
| An export fails with nothing in the log | Gap 1, open |
| A saved project is lost beyond one save | One backup generation; no Time Machine check |
| A first schema change damages projects | The pre-migration backup is specified and not built |
| An app update cannot be undone | `update-local-mac.sh` deletes the old app |
| The deny rules and guard hook do not work in a live session | KI-17, unconfirmed |
| A defect found in the installed app cannot be tied to a commit | The DMG records no commit and predates two app commits |
| Public-repository leakage | Controlled by G5 and `check_docs`; this report was written to contain no personal data or local paths |
| Maintainer is also the only user, reviewer and approver | Process cannot catch the owner's own blind spots |

## 31. Unverified assumptions

- That the `qa-engineer` shell is blocked from writing files (instruction only).
- That Time Machine, or any copy, covers the project folders.
- That a copied project folder opens correctly on another machine.
- That the controls in SECURITY_AND_DEPENDENCIES §4 hold in a running packaged app.
- That `MS_LOG_LEVEL` can be set for the installed app.
- That the log stays within 4 MB in a long session.
- That a later `electron-builder` clears the 26 advisories, and that Electron's stable lines are unchanged since 2026-12-16.
- That the DMG matches any commit.
- The MET\* criteria, the screens against the design screenshots and hardware performance (baseline §4).

## 32. Required approvals

None was given for these yet. Each is the owner's decision.

1. **Run `pnpm audit --prod` and `pnpm audit`** in `app/` (sends package names to the npm registry; Corepack may fetch pnpm).
2. **The review cadence** (4 weeks and on events), or another.
3. **Which gaps and findings become register rows:** diagnostics 1 to 8, security §5, backup 1 to 5, the KI-30 fix choice, the KI-33 residual, the triage snapshot (ISSUE_MANAGEMENT §11).
4. **DEC-052** (no public issue tracker), PROPOSED.
5. **Diagnostics steps A, B, C**, each as its own harness task.
6. **Whether `update-local-mac.sh` keeps the previous app.**
7. **A git tag for the baseline commit** (outward-facing; the repository is public), and whether to keep a copy of the DMG outside the repository.
8. **Running the e2e suite and the packaged smoke test** on this Mac, and a fresh build.
9. **Untracking the three `Prompt *.md` files** in the repository root.
10. **Correcting the stale statuses** (TASKS.md DEV-065 row; KI-25, KI-31, KI-33).
11. **Approving this report and its classification,** and committing and pushing it.

## 33. Recommended next release scope

**None: no release is planned**, so there is no release scope to recommend. If the owner decides to release, the starting point is the open conditions in §4, a RELEASE_READINESS_REPORT, and a rebuilt artifact from a tagged commit. The next **maintenance** scope is §25, items 1 to 4: the audit, diagnostics step A, KI-30 and the previous-app option. They are small, touch no saved format, and need no new infrastructure.

## 34. Recommended Phase 12 preparation

The prompt names Phase 12 as "Advanced Animation Capabilities, subject to actual user feedback and approved product priorities". **I did not begin it, and I recommend not starting it yet,** for two reasons found in the repository:

- **No user feedback exists** to justify it, and nothing in `docs/` defines a Phase 12 or approves its priorities (a search of `docs/` for "Phase 12" found no document).
- **The release question is unanswered.** Whether the app stays local-only decides how much of §30 matters.

Preparation, each needing the owner's approval:
1. Decide local-only or release, and record it.
2. Close or defer the §32 items, at least the audit and the first diagnostics step, so a new feature is not built on an unmeasured baseline.
3. Run the e2e suite and the packaged smoke test once on the current commit, and tag it if the owner wants a fixed reference.
4. Write down the owner's own wishes for animation as feature requests (§24), each with a requirement ID, before any plan. The `product-manager` agent can turn them into requirements; the harness's `task-plan` skill then applies as usual.

## Change history

| Date | Change |
|---|---|
| 2026-12-20 | Created as the final report of Phase 11-lite: classification MAINTENANCE SYSTEM READY WITH CONDITIONS, for local use only |
