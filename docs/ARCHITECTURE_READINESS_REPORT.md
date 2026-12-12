# Architecture readiness report (Phase 8)

The final report of Phase 8, Architecture Finalization. It says whether the project is ready for **Phase 9, MVP Production Development**. It does not say that anything is implemented or ready for release. Each section links to its detail instead of repeating it.

- **Status:** Baseline approved by the owner, 2026-12-12. **Classification: READY WITH CONDITIONS** (§1). Decisions stay PROPOSED. DEV-035 settled by the owner the same day.
- **Responsible role:** Lead orchestrator · **Approver:** project owner · **Date:** 2026-12-12
- **Readers:** the owner, deciding whether to approve the architecture baseline and start Phase 9, and whoever writes the Phase 9 milestone prompts.
- **Branch:** `docs/architecture-finalization`, from `b3939cb` (Phase 7 Stage I). Committed in `9f0aee4`, `3c0c568` and `af3ce2e`; not yet merged.

## 1. Executive summary

**Classification: READY WITH CONDITIONS.**

- **The MVP core architecture is evidence-based.** Covered: time base, state and undo, persistence, rendering, preview and export parity, export transport, audio sync, the Electron security baseline. Each has Phase 7 evidence on macOS. The project schema now has an isolated, tested contract (51 of 51, with a negative control).
- **The MVP is smaller and simpler than planned,** by the owner's decisions of 2026-12-12:
  - the AI Director is Deferred;
  - the gated AI features are absent;
  - the MVP ships **no Python runtime, no LLM and no model files**.
- **macOS joined Windows as an MVP platform.** Every result is from macOS, so Windows-specific decisions stay unverified.
- **Every decision stays PROPOSED,** by owner decision 10. "Approval" here means approving the baseline and the owner's positions, not ACCEPTED status.

**Conditions:**
1. **Met 2026-12-12** (pnpm, `.msproj`, app-data recovery, thresholds confirmed, clip-span rule, TE-01 rescoped). **Before M0 starts:** the owner settles DEV-035, the inputs M0 and M1 need:
   - the package manager;
   - the project folder suffix;
   - the recovery location;
   - the TE-02 and TE-11 thresholds;
   - the activity rule and the rescoping of TE-01's 19 scenarios.
2. **Before MS-06 (characters):** DEV-032 shows cut-out part animation end to end (ARCHITECTURE §16.3).
3. **Before any release, not before development:**
   - DEV-033: an LGPL FFmpeg build and its legal review (PQ-16);
   - DEV-034: the macOS hardware tier and the Apple developer account;
   - Windows-specific controls verified on B-05 (SR-51);
   - per-tier performance on B-05 and B-06.
4. **Met 2026-12-12.** The owner approves this baseline: the stack (§4), the scope (§7), the structure (§23) and DEC-032 to DEC-038 as positions.

## 2. Phase 7 readiness verification

[POC_READINESS_REPORT.md](POC_READINESS_REPORT.md) rated Phase 7 READY WITH CONDITIONS. Its four conditions are now settled as follows:

| Condition | Settled by |
|---|---|
| 1. AI Director alternative | Owner deferred it (MVP_SCOPE §1 row 7; DEC-033) |
| 2. Tier-dependent decisions wait | Kept PROPOSED (row 10); tier-independent architecture finalized (ARCHITECTURE §16) |
| 3. Legal review before shipping | DEV-033, LICENSES §9; blocks release only |
| 4. Schema revision (PF-11, PF-12) | PROJECT_SCHEMA §15, DEC-034, contract tests |

## 3. Technical evidence summary

12 of 14 experiments ran, plus the Stage G demonstration, all on one macOS M3 Pro ([EXPERIMENT_REGISTRY.md](05-development/poc/EXPERIMENT_REGISTRY.md)). Phase 8 added one isolated contract test (§30). It ran no new experiment and repeated none.

## 4. Final technology stack

[TECH_STACK.md](03-architecture/TECH_STACK.md) §15 lists every row with its evidence, status, licence and condition.
- **Proposed for approval:** Electron 45, electron-vite with Vite and TypeScript, React 19, Zustand with Immer, zod 4, integer ticks, JSON projects, PixiJS 8, the export window with copied frames, Web Audio, Vitest, Playwright.
- **Not settled:**
  - the shippable LGPL FFmpeg (INSUFFICIENT EVIDENCE);
  - packaging (INSUFFICIENT EVIDENCE).
- **Deferred:** Ollama with Qwen, VoxCPM2, Piper, Rhubarb, the Python sidecar.
- **Rejected for shipping:** U²-Net weights, the GPL FFmpeg build, libx264.

## 5. Approved architecture decisions

**None is ACCEPTED** (owner decision 10). The owner's positions recorded on 2026-12-12:
- DEC-032 (platform added);
- DEC-033 (deferral);
- DEC-025 and DEC-026, from earlier decisions.

## 6. Pending architecture decisions

| Decision | Status | Needs |
|---|---|---|
| DEC-001 to DEC-031 | PROPOSED, with Phase 7 and Phase 8 notes | Tier validation; owner approval |
| DEC-032 to DEC-038 (new) | PROPOSED | As listed in each entry ([DECISION_LOG.md](08-decisions/DECISION_LOG.md)) |
| DEC-037, package manager | pnpm (owner, 2026-12-12) | Owner (DEV-035) |

## 7. Final MVP scope

[MVP_SCOPE.md](01-product/MVP_SCOPE.md) §2, recounted by script:
- **Tiers:** Must 45, Should 18, Could 14, Deferred 10; 87 in all.
- **Build set:** 51 features, the Must features plus the six Should features that have no gate.
- **Platforms:** Windows 11 x64 and macOS on Apple silicon.

## 8. Scope changes and reasons

| Change | Reason | Evidence | Approved |
|---|---|---|---|
| AI-01, AI-02 to Deferred | 51.4 % valid plans against a 95 % gate | TE-04 | Owner, 2026-12-12 |
| Gated features absent: VOICE-01 to VOICE-06, CHAR-05, LIP-01, LIP-02, MODEL-01 to MODEL-03 | Gates not passed: no listening test, no licensed weights, no accuracy run | TE-05, TE-06, TE-13 | Owner, 2026-12-12 |
| macOS added | The only platform with evidence | Phase 7 | Owner, 2026-12-12 |

- **User impact.** No AI help in the MVP. Users import dialogue audio, supply transparent part PNGs and key mouth shapes by hand.
- **Recorded, not silent.** The requirement criteria now outside the MVP are listed in MVP_SCOPE §3.

## 9. System architecture summary

[ARCHITECTURE.md](03-architecture/ARCHITECTURE.md):
- §3 to §9: context, processes, the ARC-01 to ARC-33 modules, state ownership and trust boundaries;
- §16.1: readiness by area;
- §16.2: what the MVP builds.

## 10. Desktop architecture summary

- **Processes:** the main process owns files, processes and the network; a sandboxed renderer owns the document; a hidden export window reads a frozen snapshot.
- **IPC:** typed and narrow ([IPC_SPEC.md](03-architecture/IPC_SPEC.md); TE-08 24 of 24).
- **Child processes:** only FFmpeg and ffprobe, through the supervisor (ARC-19, SR-52).

## 11. Shared state architecture

- **One project store,** with Immer-patch history (100 steps).
- **Other state:** view state stays outside the file and outside undo; tasks are owned by main and mirrored read-only in the renderer.
- **Evidence:** TE-02 36 of 36 and TE-01 parts 2 and 3. ARCHITECTURE §6 has the ownership table and §16.4 the command layer.

## 12. Project and persistence architecture

- **Schema:** PROJECT_SCHEMA v1 with the §15 revision. One `project.json`, keyed maps with order lists, and no database (DEC-018).
- **Saves:** atomic, using the revised sequence, which must pass the kill test before DEV-044.
- **Recovery:** snapshots in app data.
- **Contract:** `experiments/contracts/`.

## 13. Core engine architecture

The engine documents carry Phase 8 notes ([04-engines](04-engines/ANIMATION_ENGINE.md)).
- **Evaluator:** pure, `evaluate(doc, tick)`; seeks equal sequential evaluation (TE-01).
- **Parts:** part and swap paths are added (DEC-034). Positions and rotation add to the rest pose; scale multiplies it.
- **Shared rendering:** one renderer for preview and export, with identical frames (TE-14).
- **Audio:** the audio clock drives playback.
- **Diagrams:** 12 to 17 are in ARCHITECTURE §16.5.

## 14. AI Director architecture

**Deferred** (DEC-033). Its design stays in [AI_DIRECTOR_HARNESS.md](04-engines/AI_DIRECTOR_HARNESS.md). The command registry it would call is built now for manual edits. When it returns, it gets:
- a projection of the document as context, with times in frames;
- a new gate run.

## 15. Local AI model architecture

Not built in the MVP (ARCHITECTURE §16.2). The provider and worker interfaces stay in [AI_ENGINE.md](04-engines/AI_ENGINE.md) and [API_SPEC.md](03-architecture/API_SPEC.md).
- **Language support claimed:** none, in English, Khmer or Korean.
- **What was measured:** TE-04 measured English prompts only.

## 16. Voice generation architecture

- **Absent:** dialogue comes from imported audio.
- **When it returns:** voice uses the sidecar protocol (diagram 16), DEC-036's hardening and a consent record before any cloning.
- **Not judged:** no Khmer, Korean or English quality has been judged ([VOICE_QUALITY_EVALUATION.md](05-development/poc/VOICE_QUALITY_EVALUATION.md)).

## 17. Character and lip synchronization architecture

- **Characters:** static and cut-out characters from user-supplied part PNGs, with pivots, parenting and swap sets (DEC-026, DEC-034; diagram 15).
- **Not offered:** auto-rigging and background removal.
- **Lip sync:** absent. Mouth shapes are keyed by hand. Amplitude-based or phoneme-based sync is not claimed.

## 18. Export architecture

- **Pipeline:** hidden window, copied frames and the FFmpeg process, with the DEC-035 hardening.
- **Format:** H.264 MP4 with AAC.
- **macOS:** VideoToolbox, tested (TE-07, TE-11, Stage G).
- **Windows:** encoders untested.
- **Shippable build:** DEV-033.

## 19. Security architecture

[SECURITY.md](06-quality/SECURITY.md) §17:
- **Findings mapped:** PF-01 to PF-09 mapped to SR-40 to SR-48.
- **Added by the review:** SR-49 to SR-52, covering linked-asset grants, Windows-unsafe names, Authenticode with a Windows release blocker, and spawning.
- **Status:** each row shows its status now (Planned, Contract-tested or Gated).
- **Blockers:** none found.

## 20. Licensing status

[LICENSES.md](06-quality/LICENSES.md) §9. No component is declared commercially safe. The open legal questions are PQ-16, PQ-18 and the VoxCPM2 terms. They block release, not architecture.

## 21. Performance requirements

[PERFORMANCE.md](06-quality/PERFORMANCE.md) §8:
- **Fixed pass marks:** PERF-01, 03, 07 and 10 have hardware-independent marks.
- **Recorded only:** the other Must-feature rows are recorded on macOS until TE-12.
- **Out of the MVP:** PERF-12 to PERF-15.

## 22. Hardware requirements

- **Windows:** the minimum and recommended tiers decided on 2026-12-11; unmeasured.
- **macOS:** no tier is defined yet (DEV-034, KI-23).
- **Measured:** the editor at about 0.4 GB idle, on macOS only.

## 23. Production repository structure

One Electron app in `app/`, with module folders and a scripted import rule (DEC-037; ARCHITECTURE §15, diagram 11). Nothing is created in Phase 8.

## 24. Experimental code reuse plan

[EXPERIMENT_REUSE_PLAN.md](05-development/EXPERIMENT_REUSE_PLAN.md) (DEC-038). No experiment code is copied unchanged.

## 25. Development milestones

[ROADMAP.md](05-development/ROADMAP.md) §6:
- **IDs:** the MS-xx IDs are kept, and the brief's M0 to M9 are mapped onto them.
- **Not built:** MS-08 to MS-10, and the AI Director in MS-13.

## 26. Critical task dependencies

Computed by script ([TASKS.md](05-development/TASKS.md) §7.1).
- **Formally**, the longest chain is 18 tasks, because the Phase 7 tasks are Blocked on "both tiers" and no task is marked Done.
- **From Phase 9's start**, if the owner signs off DEV-025 and DEV-030 on the macOS evidence, it is 12 tasks: DEV-030 → DEV-040 → … → DEV-150.
- DEV-032 to DEV-035 run beside it.

## 27. Requirement traceability results

Computed by script ([TRACEABILITY_MATRIX.md](06-quality/TRACEABILITY_MATRIX.md) §7) over the 51 build features:
- every feature has acceptance criteria;
- every feature has a milestone, and every milestone has a task;
- 5 features trace to PRD FR items rather than a REQ;
- test cases per criterion are written with each task.

## 28. Testing strategy

[TEST_PLAN.md](06-quality/TEST_PLAN.md) §10 gives levels, tools, owners and evidence. Mocked AI and real AI are never reported as one result.

## 29. Independent review findings

Four advisory agents reviewed the draft on 2026-12-12 (team-review): product-manager, system-architect, security-reviewer and qa-engineer. Every finding below was applied, unless marked as an open item.

| Agent | Findings | Handling |
|---|---|---|
| Product manager | Stale MS-09 and Windows-only text in 6 documents; MVP_SCOPE §3 missing criteria for REQ-08 and REQ-09; **F9:** the §4 scenario requires "both tiers" (Windows-defined) and uses Ctrl shortcuts, with no macOS pass criteria or shortcut mapping | Fixed, except F9. §3 rows record the consequences of decisions 7 and 8. **F9 is open:** it is an owner decision, added to DEV-034 |
| System architect | 2 blocking: the MS-01 export exit could not be met; the import rule could not be scripted. Plus 13 fixes: seed fixture, package path, save-sequence text, DEC-013 note, export grading, activity rule shown as fact, milestone drift, grouped-command semantics, ARC-26 and ARC-33 placement, a Node API in shared code, part scale, open M1 inputs, package manager | All fixed in the documents. The open items went to DEV-035 |
| Security reviewer | **High:** linked assets bypass grants (S-1). **Medium:** "Enforced" overstated; SR-47 is not an OS block; Windows controls not a release gate. **Low:** Windows names; spawning rule; a count | Fixed: SR-49 to SR-52, a Status-now column, SR-47 relabelled, contract cases added |
| QA engineer | Four match-anything test matchers; stale README counts; the missing report broke two checks | Matchers made exact. The suite was frozen and rerun: 51 of 51; negative control 34 fail |

**Not reviewed:** UI/UX fidelity (no screens yet) and fresh licence research (no new technology adopted).

## 30. Actual validation evidence

Run on 2026-12-12 in this session, after the review fixes:

| Check | Result |
|---|---|
| `pnpm exec vitest run contracts` (in `experiments/`) | 51 of 51 pass |
| The same, with the semantic checks disabled (negative control) | 34 of 51 fail; restored, 51 of 51 |
| `tsc -p experiments/tsconfig.json`, lines naming `contracts/` | 0 |
| Documentation and design checks | All pass (§36) |

**Cannot be validated until production code exists:**
- build, packaging and signing;
- IPC on real channels;
- end-to-end tests;
- per-tier performance;
- every Windows check.

## 31. Known limitations

- One machine.
- No UI built.
- No quality judged by people.
- No LGPL encoder tested.
- Windows has no evidence.
- The open issues are [KNOWN_ISSUES.md](08-decisions/KNOWN_ISSUES.md) KI-22 to KI-24, plus the earlier ones still open.

## 32. Unverified assumptions

- Tier performance.
- The licences of Electron, PixiJS and Ollama, which were not re-verified at source.
- The H.264 and AAC patent position.
- That the revised save sequence survives forced kills (not yet re-tested).
- That React and the design system meet the screens (DEV-055).

## 33. Remaining blockers

- **For development:** DEV-035 (owner inputs).
- **For release:** DEV-033, DEV-034, B-05, B-06 and SR-51.
- **No blocker** prevents writing the M0 prompt once DEV-035 is settled.

## 34. Files created or modified

From `git status --short` on 2026-12-12.
- **Created:**
  - `docs/ARCHITECTURE_READINESS_REPORT.md`;
  - `docs/05-development/EXPERIMENT_REUSE_PLAN.md`;
  - `experiments/contracts/` (README, `src/project-v1.ts`, `test/project-v1.test.ts`, 4 fixtures).
- **Modified (30):**
  - **01-product:** FEATURES, MVP_SCOPE, PRD, PRODUCT_VISION.
  - **03-architecture:** ARCHITECTURE, PROJECT_SCHEMA, TECH_STACK.
  - **04-engines:** all nine engine documents.
  - **05-development:** ROADMAP, TASKS.
  - **06-quality:** ACCEPTANCE_CRITERIA, LICENSES, PERFORMANCE, SECURITY, TEST_PLAN, TRACEABILITY_MATRIX.
  - **07-operations:** DEPLOYMENT, RELEASE_PROCESS.
  - **08-decisions:** DECISION_LOG, KNOWN_ISSUES.
  - **Root:** INDEX, POC_READINESS_REPORT.
- **Not changed:**
  - `design/`;
  - CLAUDE.md, for which an update is proposed in §37;
  - no AGENTS.md exists in the repository.

The brief names documents such as COMPONENT_ARCHITECTURE and SECURITY_ARCHITECTURE. They are covered by sections of the existing documents (ARCHITECTURE §15–§16, SECURITY §17, TEST_PLAN §10) rather than new files, to avoid duplicate sources of truth.

## 35. Required human approvals

1. Approve the architecture baseline: §4 stack, §7 scope, §23 structure, and DEC-032 to DEC-038 as positions.
2. Settle DEV-035 and DEV-034, including macOS shortcuts (Cmd or Ctrl) and how the §4 scenario runs on macOS (F9).
3. Approve the commit or commits on `docs/architecture-finalization`.
4. Later, for a baseline tag:
   - **Proposal:** `architecture-v1-baseline` on the approved commit;
   - **Not created:** the tag is made only on your instruction.
5. Merging Phase 7 and Phase 8 into `main` (DEC-006).

## 36. Recommended next steps and final check output

1. Owner review of this report and decisions on §35.
2. Commit on approval. Then **Prompt 9.0 — Production Foundation** (MS-02 with MS-01: DEV-040 onward), one milestone per prompt.
3. In parallel, the owner decides DEV-033, DEV-034 and the B-05 and B-06 machines.

**Final checks**, run on 2026-12-12 after this report was written:

| Check | Output |
|---|---|
| `python3 tools/docs/check_docs.py` | `108 files, 1479 relative links, 0 problems`; exit 0 |
| `python3 scripts/harness/check_ids.py` | `no duplicate IDs in 6 registries`; exit 0. It counts SECURITY's main SR table (39 IDs); SR-40 to SR-52 sit in §17 and are not in its registry count |
| `python3 scripts/harness/check_index.py` | `INDEX.md lists 86 documents, all exist and none is unlisted`; exit 0 |
| `python3 design/tools/verify/verify_package.py --no-write` | 13 of 13 pass; exit 0; `git status` shows no change under `design/` |

## 37. Proposed CLAUDE.md update (applied 2026-12-12, updated for the merge and DEV-035)

Replace the "Current stage" bullets for Phase 7 and Next:
- Phase 7 (technical proof of concept) is done; see `docs/POC_READINESS_REPORT.md`.
- Phase 8 (architecture finalization) is done on branch `docs/architecture-finalization`; see `docs/ARCHITECTURE_READINESS_REPORT.md` (READY WITH CONDITIONS). Decisions stay PROPOSED; the AI Director is Deferred; macOS joined the MVP.
- Next: Phase 9, MVP production development, one milestone per prompt, after the owner approves the baseline and settles DEV-035.

## Change history

| Date | Change |
|---|---|
| 2026-12-12 | Created at the end of Phase 8 |
| 2026-12-12 | Recorded the owner's approval of the baseline (condition 4); decisions stay PROPOSED |
| 2026-12-12 | Condition 1 met: DEV-035 settled by the owner |
| 2026-12-12 | §37: CLAUDE.md update applied, owner-approved |
