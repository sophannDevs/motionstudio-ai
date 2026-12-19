# Known issues

Known issues and limitations (KI-xx). Rows KI-01 to KI-24 were written before the app existed (Phases 5 to 8) and may say "no code exists"; read their dates. KI-25 onward were found with the app built (Phase 9 and the Phase 10 readiness check). Software defects found in Phase 10 go in its defect register (decision D8, 2026-12-19: the register replaces this page for defects).

The earliest rows list the issues in the documentation and the planning, as of the end of Phase 5:
- what is missing, inconsistent or undecided;
- what limits how far the documents can be relied on.

Each item says where it is tracked, and links there instead of copying the detail.

- **Status:** DRAFT. Written in Phase 5, Stage J.
- **Responsible role:** Project lead · **Approver:** project owner · **Date:** 2026-12-11
- **Readers:** the owner, deciding what to settle before the next phase, and anyone relying on a Phase 5 document.
- **Related:** [DOCUMENTATION_READINESS_REPORT.md](../DOCUMENTATION_READINESS_REPORT.md) · [DECISION_LOG.md](DECISION_LOG.md) · [INITIAL_TECHNICAL_RISKS.md](../03-architecture/INITIAL_TECHNICAL_RISKS.md) · [TEST_PLAN.md](../06-quality/TEST_PLAN.md) §8

## 1. How this page is used

- **IDs are never reused.** A resolved issue keeps its row, with the resolution and the date.
- **Once code exists,** defects that ship are added here with their impact and workaround ([TEST_PLAN.md](../06-quality/TEST_PLAN.md)). The release notes link to this page ([RELEASE_PROCESS.md](../07-operations/RELEASE_PROCESS.md)).
- **Risks and open questions stay where they are tracked:** the risk register, the decision log, and each document's open-questions table. This page lists only the items with a known, present effect on the documents or on the next phase.

## 2. Open issues

| ID | Issue | Effect | Handling now | Tracked in | Next step |
|---|---|---|---|---|---|
| KI-01 | **Nothing is implemented or tested.** Every architecture, engine and quality document is PROPOSED, and every decision (DEC-001 to DEC-030) is PROPOSED. | No claim about behaviour or performance is evidence yet. The Stage J working tree contains 76 **[A]** assumption markers and 71 NV or NOT VERIFIED markers across 26 documents (counted by script, §4) | Read every specification as a proposal | [POC_PLAN.md](../05-development/POC_PLAN.md); [ARCHITECTURE.md](../03-architecture/ARCHITECTURE.md) §14 (AA-01 to AA-13) | Phase 7 experiments |
| KI-02 | **No machines are confirmed for the experiments:** neither a Windows minimum-tier machine (B-05) nor a recommended-tier NVIDIA machine (B-06). This Phase 5 session ran on macOS | The Windows-specific experiments cannot run: TE-07, TE-10, TE-12, part of TE-08, and the GPU paths of TE-04 to TE-07 | None | [INITIAL_TECHNICAL_RISKS.md](../03-architecture/INITIAL_TECHNICAL_RISKS.md) §7.4; POC_PLAN Q-01 | Owner names both machines |
| KI-03 | **No dependency or model download is approved** (B-01, B-02) | Every experiment except TE-09 is blocked | Nothing is installed or downloaded | [DEPENDENCIES.md](../05-development/DEPENDENCIES.md); INITIAL_TECHNICAL_RISKS §5 | Owner approves per experiment |
| KI-04 | **The canonical cast and speaker colours are undecided** (DQ-01, DQ-02). B-03 is only partly resolved: DQ-03 and DQ-04 were answered by DD-04 and DD-13 | The seed fixture and REQ-12 AC4 cannot be finished | DEC-005 keeps its proposed sources | [ACCEPTANCE_CRITERIA.md](../06-quality/ACCEPTANCE_CRITERIA.md) Q-02; `design/docs/DESIGN_DECISIONS.md` | Owner decision, recorded in `design/docs/` |
| KI-05 | **The demo characters have no part images,** and no fixture pack exists (MR-10, TR-22) | The cut-out pipeline (DEC-026) and the end-to-end scenario cannot be shown or tested on demo data | None | POC_PLAN Q-04; [TASKS.md](../05-development/TASKS.md) | Owner chooses to create or license a pack |
| KI-06 | **The time base and document structure are undecided** (C-01, C-02; DEC-013, DEC-014) | If the owner chooses frames or the §4 arrays, [PROJECT_SCHEMA.md](../03-architecture/PROJECT_SCHEMA.md) and every document that uses ticks or keyed maps changes | Ticks and keyed maps are used throughout as the proposal | [ARCHITECTURE.md](../03-architecture/ARCHITECTURE.md) §11 | TE-01, TE-02, then the owner |
| KI-07 | **Design questions are still open.** 13 are listed as open in `design/docs/DESIGN_DECISIONS.md`, and DQ-10 and DQ-12 are settled elsewhere ([DESIGN_GAP_ANALYSIS.md](../02-design/DESIGN_GAP_ANALYSIS.md) §7). The count is by script: 25 questions, of which 10 are answered by DD-xx | Behaviour in those areas is unspecified. DQ-16 blocks DEC-015; DQ-05 and DQ-24 affect REQ-06 AC2 and REQ-12 AC3 | Each document gives a recommendation | DESIGN_DECISIONS ("Still open") | Owner decisions, recorded in `design/docs/` |
| KI-08 | **Licensing is unresolved for shipping.** No software H.264 encoder is free of licence questions (MR-12). The prebuilt LGPL FFmpeg is LGPL v3 with OpenH264, and Piper is GPL | The minimum tier relies on Quick Sync for export, and EXPORT-01 criterion 2 may need the owner's attention | DEC-029 proposes hardware encoders, with Media Foundation as the fallback | [LICENSES.md](../06-quality/LICENSES.md) §7 (PQ-16, PQ-18); [EXPORT_ENGINE.md](../04-engines/EXPORT_ENGINE.md) §4 | TE-07; legal review before release |
| KI-09 | **The project has no licence or distribution model** (PQ-03) | LIC-01 cannot be met, and the repository is public without a licence | Recorded as an owner question | LICENSES §2, §7 | Owner decision before the first public build |
| KI-10 | **Scope records disagree in two places.** Hardware detection (MODEL-01) is Must in MODEL_MANAGEMENT §8 but Should in FEATURES and MVP_SCOPE. Four partial or reworded criteria are missing from MVP_SCOPE §3 | Acceptance status of those criteria and features is uncertain | ACCEPTANCE_CRITERIA marks them Open or In part | ACCEPTANCE_CRITERIA Q-04, Q-05 | Owner decision, then MVP_SCOPE updated |
| KI-11 | **CHAR-06 (readiness checklist) has neither a requirement nor a functional requirement** | It appears in no requirement row of the traceability matrix | Listed as a gap | [TRACEABILITY_MATRIX.md](../06-quality/TRACEABILITY_MATRIX.md) Q-01 | Owner decision |
| KI-12 | **Large files may land in the roaming profile.** The proposed app data layout keeps models and export staging inside `userData`. Both hold large files, against Electron's advice | Profile size and roaming | A separate folder is recommended | [DEPLOYMENT.md](../07-operations/DEPLOYMENT.md) Q-01 | Owner decision |
| KI-13 | **The Prompt 5 brief is not in the repository,** and no document records a Stage I | Completeness against the brief cannot be checked here. The readiness report checks against the Prompt 6 checklist instead | Stated in the readiness report | [DOCUMENTATION_READINESS_REPORT.md](../DOCUMENTATION_READINESS_REPORT.md) §1 | Owner confirms against the brief |
| KI-15 | **A validation record cites stale lines.** It cites `DECISION_LOG.md:365` and `:383` for DEC-009's status and validation ([AGENT_REGISTRY.md](../05-development/AGENT_REGISTRY.md) §6). Neither the current file nor the Phase 4 commit `2f67690` has DEC-009's lines at those numbers | A reader following the citation lands on other text | Find DEC-009 by its heading | This page | Leave the historical record as written; cite by heading in future records |
| KI-16 | **The traceability matrix has no committed generator.** The matrix says to regenerate it by script rather than edit it by hand, but no script is in `tools/`. Stage J updated its Decisions column with a reconstructed method, after checking that the method reproduced the existing rows | Nobody else can regenerate the matrix exactly | The method is described in [TRACEABILITY_MATRIX.md](../06-quality/TRACEABILITY_MATRIX.md) §1 | This page | Commit a generator under `tools/docs/` (a candidate for Phase 6) |
| KI-17 | **The harness's live controls are not confirmed.** In the Phase 6 session the project hook, the deny rule for `design/prototype/`, the four new skills and the project agents were not seen working (HARNESS_ARCHITECTURE §4) | Permission and hook protection cannot be called operational. The baseline is still checked by script (G5) | A probe write was undone and the baseline re-verified; scripts and hook are tested without Claude Code | [HARNESS_RUNBOOK.md](../05-development/harness/HARNESS_RUNBOOK.md) §6; DEC-031 | Owner runs the live checklist in a session started in the repository |
| KI-18 | **Two machines differ.** The docs describe Windows with Claude Code 2.1.222 and `python`; the Phase 6 session used macOS with 2.1.179 and `python3` (DEVELOPMENT_ENVIRONMENT §9). The harness tests were run only on the second | A Windows-only failure in the scripts or the hook would not have been seen | Scripts use the standard library; the hook is Node; both `python` forms are allowed | DEC-031 | Run `python -m unittest discover -s tests/harness` on the Windows machine |

| KI-19 | **The AI Director has no validated model path.** TE-04 gave 51.4 % valid plans against a 95 % gate | AI-01 and AI-02 cannot be built on the current model and prompt design | Plans are validated and refused; Stage G used a fixture plan | [poc/POC_LIMITATIONS.md](../05-development/poc/POC_LIMITATIONS.md) PF-13 | Owner accepts an alternative, or defers the feature |
| KI-20 | **The project file cannot hold a whole scene.** It has no camera track, pivot, parent link or swap track (PF-11), and the AI planner uses a different project shape (PF-12) | Stage G needed a side file and an adapter | Recorded for Phase 8 | [poc/POC_LIMITATIONS.md](../05-development/poc/POC_LIMITATIONS.md) | PROJECT_SCHEMA revision in Phase 8 |
| KI-21 | **No quality has been judged by people:** voices (PQ-09, D-05), lip sync (DEV-009), background removal (CHAR-05) and AI plans | No quality gate for those features can pass | The local takes and cues are kept for review (ignored by Git) | [poc/VOICE_QUALITY_EVALUATION.md](../05-development/poc/VOICE_QUALITY_EVALUATION.md) | Owner names raters and scales |

| KI-22 | **The MVP now has two platforms but evidence for one.** macOS joined the MVP (DEC-032); every result is macOS, and Windows has none | Windows-specific behaviour (NTFS, junctions, process trees, encoders, NSIS) is unverified | Windows decisions stay PROPOSED; macOS results recorded | DEC-032; PERFORMANCE §8 | B-05, B-06 |
| KI-23 | **No macOS hardware tier is defined,** and no Apple developer account exists | macOS performance has no pass marks; a macOS build cannot be notarized | Values recorded, not passed | DEV-034 | Owner |
| KI-24 | **Cut-out part animation is unproven end to end** | CHAR-02 and CHAR-03 rest on the schema contract and the design, not on rendered evidence | Part key paths added (DEC-034) | ARCHITECTURE §16.3 | DEV-032 |
| KI-25 | **SR-49 is not enforced.** Linked asset paths read from a project file are trusted when the project opens, with no grant on this machine (`app/src/main/project/service.ts:276`, against SECURITY §17) | A crafted project can make the app read any image or audio file the user can read | **Fixed in DEV-065** (branch `feat/req-10-linked-grant`, 2026-12-19): a linked path is opened only when the app-data grant store holds the exact project, asset and path the user picked. Merge waits for the owner. The text in the first column is the finding as written on 2026-12-16 | [RELEASE_TESTING_READINESS_REPORT.md](../RELEASE_TESTING_READINESS_REPORT.md) §4.4, §4.8; [DEV-065.md](../05-development/tasks/DEV-065.md) | Owner decided 2026-12-19 (D4): build the grant. Open until DEV-065 is merged; Windows NOT VERIFIED (B-05) |
| KI-26 | **`taskkill` is started by its bare name** on Windows (`app/src/main/supervisor/tools.ts:75`), although the file says nothing comes from PATH (`:18`) | A `taskkill.exe` placed earlier in the search path would run instead | None | Readiness report §4.8 (N-1) | Fix before signing |
| KI-27 | **A test passes on Windows without asserting anything** (`app/test/unit/audioImport.test.ts:87` returns early on win32) | The run counts it as passed; process-group cancel is not tested on Windows | None | Readiness report §3, §4.3 | Mark it skipped on Windows, or test the Windows path |
| KI-28 | **Statuses written before Phase 9 are stale:** this page's header, SECURITY.md's status line and §17 "Status now" column, DEVELOPMENT_ENVIRONMENT §10 ("Windows is not tested"), and two notes in the M8 report §6 | Readers can take implemented controls for planned ones, and miss shipped limitations | Listed in the readiness report | Readiness report §4.4 | Owner decided 2026-12-19 (D8): update now. Done for this page's header, SECURITY.md's status line, DEVELOPMENT_ENVIRONMENT §10 and the M8 report §6 notes. **Not done:** the SECURITY.md §17 "Status now" column, row by row; it needs a code audit and is left to Phase 10's security check |
| KI-29 | **The task validator skips checks on some records:** `scripts/harness/_common.py:73-79` reads a list field with a trailing comment (`dependencies: [DEV-055]   # waived ...`) as plain text, so `validate_task.py` skips that record's ID and dependency checks. 14 records have such a line (counted by script on 2026-12-16: a front-matter list line followed by `#`) | A waived or missing dependency passes without notice; the waivers themselves were approved, so no record is known to be wrong | Waivers in new records go on a comment line of their own (DEV-056, DEV-058) | [MUST_GAPS_PLAN.md](../05-development/tasks/MUST_GAPS_PLAN.md) Risks | Fix the parser and the 14 records in a harness task; not in MG-1 |
| KI-30 | **Undo of a project deleted from Home can fail:** main moves the project to the trash 10 s after the delete (`app/src/main/project/service.ts:695`). The Undo toast lasts 5 s, and its countdown pauses without limit while the pointer or focus is on it (DD-28), so Undo can be pressed after main's window, and then fails with "It could not be restored" | A user who hovers over the toast loses the Undo they were shown; the project still goes to the system trash (DQ-07) | None | [DEV-058.md](../05-development/tasks/DEV-058.md) As built; DEC-049 Consequences; [MG1_SHELL_NOTIFICATIONS_REPORT.md](../MG1_SHELL_NOTIFICATIONS_REPORT.md) §4 C | Owner decides the fix (for example, hold main's window while the toast is shown, or cap the pause); filed at the MG-1 exit (owner, 2026-12-17) |
| KI-31 | **A UNC or device path in a linked asset makes the whole `project.json` fail to parse,** so main silently opens `project.json.bak` instead (`app/src/shared/schema/projectRules.ts:37`, `service.ts:366-373`). Found by the DEV-065 security review (F1); the parse rule predates DEV-065 | On Windows, one network-share link can stop a project opening as saved, and the next save overwrites newer work with the older backup | None | [DEV-065.md](../05-development/tasks/DEV-065.md) review | Owner decides: accept such a path at parse and let `assetFile` report it missing (the review's fix), or keep the refusal |
| KI-32 | **Linked files are granted one at a time.** After DEV-065, an existing project's linked files read as missing until each is relinked. "Relink the others in the same folder" (PROJECT_SCHEMA §12) is not built; only the reason tooltip was added | A project with many linked files needs many relinks; nothing is lost | The tooltip in the asset panel (not asserted by a test, no screenshot compared) | [DEV-065.md](../05-development/tasks/DEV-065.md) | Owner decides: build the bulk relink, or accept it for the MVP |
| KI-33 | **Two hardening gaps in the grant** (DEV-065 review F3, F7): the granted path is not bound to its realpath, so a parent folder swapped for a symlink after the grant is followed (the `ms-media:` header check still applies, the voice reference path has none); and the grant store is never pruned for deleted projects and holds plain local paths | A person with write access to the user's folders could redirect a granted link; housekeeping and privacy for the store | None | [DEV-065.md](../05-development/tasks/DEV-065.md) review | Owner decides; low severity |

**Phase 8 notes (2026-12-12).** KI-19: AI-01 and AI-02 are Deferred by the owner, so the issue no longer affects the MVP. KI-20: resolved in the schema (PROJECT_SCHEMA §15, DEC-034; contract 51 of 51); it stays open until production saves one document (DEV-044). KI-01: DEC-031 to DEC-038 are PROPOSED too, by owner decision.

**Phase 7 notes (2026-12-12).** The rows above keep their original text. These notes add to them:
- **KI-01:** twelve of the fourteen experiments (TE-09 and TE-12 are BLOCKED) and the Stage G demonstration now have evidence ([poc/EXPERIMENT_REGISTRY.md](../05-development/poc/EXPERIMENT_REGISTRY.md)). No application code exists, and every decision is still PROPOSED.
- **KI-02:** still open. Every Phase 7 result is from one macOS machine; TE-12 is BLOCKED.
- **KI-03:** the owner approved the Wave 1 to Wave 4 lists in Phase 7 ([DEPENDENCIES.md](../05-development/DEPENDENCIES.md)). The issue no longer blocks the macOS experiments, but nothing is approved for shipping.
- **KI-06:** TE-01 supports integer ticks, and TE-02 found keyed maps no faster than arrays. The owner decision is still open.
- **KI-08:** confirmed by the Stage H licence review ([LICENSES.md](../06-quality/LICENSES.md) §8). No LGPL build was tested.

## 3. Resolved

| ID | Issue | Resolution | Date |
|---|---|---|---|
| KI-14 | `CLAUDE.md` was out of date (Phase 5 as next, DEC-001 to DEC-012, TE-01 to TE-10) | The owner approved the edit proposed in the readiness report §5; `CLAUDE.md` now names Phase 6 as next, DEC-001 to DEC-030 and TE-01 to TE-14 | 2026-12-11 |

## 4. How the counts were made

- **Markers (KI-01).** A Python script counted, in every `docs/**/*.md` file of the Stage J working tree except this page and the readiness report (both quote the markers):
  - occurrences of `**[A]**`;
  - occurrences of `NOT VERIFIED`;
  - occurrences of `NV` as a whole word, not followed by a hyphen, which excludes the NV-xx IDs.
- **Design questions (KI-07).** The DQ IDs in [DESIGN_GAP_ANALYSIS.md](../02-design/DESIGN_GAP_ANALYSIS.md) §7 were compared with the last ("Answers") column of the DD-xx rows in `design/docs/DESIGN_DECISIONS.md`: 25 questions, 10 answered, 15 not answered. Of those 15, the file's "Still open" list names 13; DQ-10 and DQ-12 are settled in DESIGN_GAP_ANALYSIS §7.

---

## Change history

| Date | Change |
|---|---|
| 2026-12-11 | Placeholder created in Phase 5 (owner-approved) |
| 2026-12-11 | Written in Phase 5, Stage J: KI-01 to KI-16, documentation and planning issues only (no code exists) |
| 2026-12-11 | KI-14 resolved: the owner approved the `CLAUDE.md` update |
| 2026-12-12 | Phase 6: KI-17 and KI-18 added |
| 2026-12-12 | Phase 7, Stage I: KI-19 to KI-21 added; dated notes on KI-01, KI-02, KI-03, KI-06 and KI-08 |
| 2026-12-12 | Phase 8: KI-22 to KI-24 added; Phase 8 notes on KI-01, KI-19, KI-20 |
| 2026-12-16 | Phase 10 readiness check (DEV-170): KI-25 to KI-28 added; the header and the earlier rows are not updated (KI-28) |
| 2026-12-16 | Must gaps plan (MG-1): KI-29 added, the task validator skipping checks on records with a trailing comment |
| 2026-12-17 | MG-1 exit (DEV-061): KI-30 added, the Home project-delete Undo that can come after main's window |
| 2026-12-19 | Owner answers D4 and D8: KI-25 now points to DEV-065; KI-28 partly done (this header and three other documents; the §17 column is open); the header no longer says no code exists |
| 2026-12-19 | DEV-065: KI-25 fixed on its branch (merge pending); KI-31 to KI-33 added from its security review |
