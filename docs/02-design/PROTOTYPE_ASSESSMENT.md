# Prototype assessment

The full assessment of the approved MotionStudio AI v2 prototype before production work starts. It covers screens, components, shared state, the editor, the AI features, the audit claims, technology fit, security, verification and risks. This document is the summary; each section links to the detailed document.

- **Date:** 2026-12-11 · **Branch:** `docs/prototype-assessment` · **Performed by:** Claude Code (AI assistant) · **For:** the project owner and the engineering team
- **Scope:** `design/prototype/project/` (16 artboards), the design package around it, and the production requirements REQ-01 to REQ-12.
- **Restrictions honoured:** the prototype was not modified (verified, V-01); no application was scaffolded; REQ-01 was not implemented; nothing was installed; no AI model was downloaded; no paid or remote service was used; no architectural decision was finalised; nothing was pushed.

| Document | Contents |
|---|---|
| [SCREEN_ASSESSMENT.md](SCREEN_ASSESSMENT.md) | 16 screens, 134 features classified |
| [COMPONENT_REUSE_MATRIX.md](COMPONENT_REUSE_MATRIX.md) | 75 components with reuse classification |
| [DESIGN_GAP_ANALYSIS.md](DESIGN_GAP_ANALYSIS.md) | Partly fixed findings, discrepancies, new gaps, design questions |
| [PROTOTYPE_VERIFICATION_REPORT.md](PROTOTYPE_VERIFICATION_REPORT.md) | What was run, results, confirmed defects, what was not verified |
| [SHARED_STATE_ASSESSMENT.md](../03-architecture/SHARED_STATE_ASSESSMENT.md) | State today, drift, cross-screen flows, background work, undo |
| [TECHNOLOGY_COMPATIBILITY.md](../03-architecture/TECHNOLOGY_COMPATIBILITY.md) | 14 technologies classified |
| [INITIAL_TECHNICAL_RISKS.md](../03-architecture/INITIAL_TECHNICAL_RISKS.md) | 19 risks, 10 experiments, 4 blockers |
| [DECISION_LOG.md](../08-decisions/DECISION_LOG.md) | Updated with assessment notes; DEC-007 to DEC-009 added, all PROPOSED |

---

## 1. Result

**Readiness: READY WITH CONDITIONS** for the next phase (Phase 4, AI development environment setup).

The prototype is a complete and stable behavioural reference. It loads and runs without errors. Its committed screenshots match what its source renders. Its audit figures are accurate, and its gaps are known and mapped to requirements. It is not production code, and none of it can be copied into the app. That is expected, but it means the work ahead is a rebuild guided by the prototype.

The conditions are in §14.

### Counts

Every count comes from the tables in the linked documents.

| Measure | Result | Source |
|---|---|---|
| Screens assessed | 16: 13 product screens, the design system page, the workflow bar and the audit board | Screen assessment §1 |
| Prototype source files | 16 artboards (7,137 lines, 1,285 KB) plus `canvas.json` | Verification report §8 |
| Features classified | 134: 43 functional, 30 partly functional, 43 simulated, 7 visual only, 9 not implemented, 2 not verified | Screen assessment §2 |
| Components classified | 75: 21 reuse, 28 refactor, 12 rebuild, 5 remove, 7 not implemented, 2 need validation | Component matrix §2 |
| Simulated features | 43 | Screen assessment §2 |
| Missing features | 9 features not implemented, plus 7 services the prototype lacks entirely | Screen assessment §2; component matrix §5 |
| Confirmed defects | 18, of which 2 are new (PA-01, PA-02) | Verification report §11 |
| Behaviour not verified | 11 items | Verification report §12 |
| Risks | 19: 7 high, 8 medium, 4 low | Risk register §1 |
| Blockers | 4, none blocking Phase 4 | Risk register §5 |
| Experiments proposed | 10 | Risk register §3 |
| Technologies | 14: 0 already used, 5 potentially compatible, 2 require refactoring, 7 require technical validation | Technology compatibility §1 |
| Design questions for the owner | 12 | Gap analysis §7 |

---

## 2. Method

1. **Read the handoff:** design documents, audit files, mock data, tokens, requirements.
2. **Ran the package's own tools:**
   - `verify_package.py`: 13 of 13 checks pass;
   - `harness.js`: 761 handlers fired, 0 errors;
   - `capture.js`: 77 of 77 states rendered, 0 errors.
3. **Compared the fresh renders with the committed screenshots:** 74 identical, 3 within noise.
4. **Wrote and ran 19 behaviour scenarios** that call the prototype's own code: 16 PASS, 1 FAIL, 2 INFO. Three scenarios were first written too weakly; they were corrected and everything re-run (verification report §7).
5. **Measured the source and compared duplicated data** between artboards.
6. **Read the source to confirm specific claims,** each cited with file and line.

Details and reproduction steps: [PROTOTYPE_VERIFICATION_REPORT.md](PROTOTYPE_VERIFICATION_REPORT.md).

## 3. What the prototype is

- **A Claude Design canvas.** 16 `.dc.html` artboards, each an HTML template plus one component class, running on the design tool's runtime. It is not React and not TypeScript, and the runtime is not exportable.
- **No shared code except the workflow bar.** The other components are re-implemented in each file, and each artboard has its own copy of the demo data.
- **Front-end only.** No network calls except font stylesheets, no backend, no AI. All heavy features are timers and canned data, labelled "Simulated" in the UI.
- **Built to show behaviour precisely.** The editor alone has real keyframe evaluation, undo with 100 steps, split, reorder and range logic, and an AI plan review-and-apply flow. That logic is worth porting, with its behaviour as tests.

## 4. Screens

Full detail: [SCREEN_ASSESSMENT.md](SCREEN_ASSESSMENT.md).

- Every product screen is a **rebuild** in React from the spec and the screenshots.
- **The largest rebuilds** (XL) are the editor (22 features; 270 handlers), Characters (11 features, 5 of them simulated AI steps) and Voice (10 features).
- **Most simulated screens:** Audio & Text (6 of 12 features simulated), Characters (5 of 11), Models (5 of 9).
- **Not product UI:** the design system page (proposed as a development-only gallery, DQ-09) and the audit board (stays in `design/`).

## 5. Components

Full detail: [COMPONENT_REUSE_MATRIX.md](COMPONENT_REUSE_MATRIX.md).

- **Interface components carry over well as design:** 29 of the 37 inventory groups are REUSE or REFACTOR.
- **7 interface components must be rebuilt:**
  - the toast and the dialog, to meet REQ-06 and REQ-12;
  - the file picker, timeline, character figure, waveform and meters, which are simulated or will not scale today.
- **The rest of the work** sits in logic and services:
  - 7 services do not exist at all: router, dirty-state guard, track ordering, persistence, render pipeline, audio engine, settings service.
  - 5 prototype-only parts must be removed: task simulators, per-screen demo data, prototype state strips, the audit board, the design runtime.
  - The stage canvas and the menu bar need an experiment before an approach is chosen.

## 6. Shared state

Full detail: [SHARED_STATE_ASSESSMENT.md](../03-architecture/SHARED_STATE_ASSESSMENT.md).

- **Nothing is shared at runtime.** 518 state keys and 294 top-level constants are spread across the artboards. Only Home, Welcome and Settings persist anything, and only preferences.
- **The requirements name 14 cross-screen flows;** none works in the prototype.
- **Background work runs on five independent clocks** with different units, status names and concurrency. Counting AI Studio and Audio & Text, the task service must cover at least **seven job kinds**, more than the three task views REQ-01 names.
- **Duplicated data is mostly consistent:** scenes, subtitles, scene colours and expressions match in every copy. Cast colours, speaker colours and task data drift.
- **Effect on DEC-005:** its canonical choices hold where they could be checked. The remaining ones need owner decisions (DQ-01 to DQ-03).

## 7. The editor

The editor (`Main.dc.html`) is about a fifth of the prototype by size: 1,345 of 7,137 lines, 259 of 1,285 KB. It has 116 state keys and 270 handlers.

**Verified behaviour** (scenarios, verification report §7):

| Area | Result | Scenario |
|---|---|---|
| Demo document | 13 layers, 13 tracks, 59 clips | MAIN-01 |
| Keyframes | Bezier and hold easing interpolate correctly; values clamp outside the keys | MAIN-04, MAIN-04b |
| Split | Adds one clip; undo restores it | MAIN-05 |
| Undo | Capped at 100 steps | MAIN-07 |
| Shortcuts | Ignored while typing; K adds a key; L toggles loop; J does nothing | MAIN-06, MAIN-06b |
| In/out range | Real, undoable document state | MAIN-02 |

**Confirmed gaps:**
- the range never reaches Export (E18);
- layer order and track order are separate, and tracks cannot be reordered (E19);
- no J/K/L shuttle (E45);
- toast durations differ from the rule (X24);
- a toast's Undo reverts the newest edit, not the announced one (H18);
- the task list uses its own units (X07).

**What carries over:**
- keyframe evaluation and easing as-is;
- history, document operations and the shortcut registry, refactored;
- the AI Director's review-and-apply flow and operation schema, refactored around a real planner.

The canvas renderer needs an experiment (TE-03); the timeline is rebuilt.

## 8. AI features

All AI in the prototype is simulated. The table shows what is real around each feature and what production needs.

| Feature | Screen | Real in the prototype | Production (requirement) | Technology status |
|---|---|---|---|---|
| Script to scenes, plan generation | AI Studio | Script parser, plan editing, generation state machine | Local LLM (REQ-08) | Ollama and Qwen: compatible / needs validation |
| AI Director | Editor | Review before apply; one undo step per plan; operation schema | LLM returning the same schema (REQ-08) | Ollama and Qwen |
| Background removal, segmentation | Characters, Library | Mask brush editing (SVG), stale and save states | rembg/U²-Net, BiRefNet, SAM 2 (REQ-08) | Python sidecar: needs validation |
| Pose detection, auto-rig | Characters | Manual rig editor, readiness rules | MediaPipe Pose (REQ-08); IK solver | Python sidecar: needs validation |
| Voice synthesis | Voice, AI Studio | Line status machine, takes, 2-line queue | VoxCPM2, Piper (REQ-09) | Needs validation; Khmer unconfirmed (TR-05) |
| Voice cloning | Voice | Consent validation, real reference duration, revoke | VoxCPM2 with consent records (REQ-09) | Needs validation; licence review |
| Lip sync | Voice, Characters | Marker and key editing | Phoneme timing from TTS or alignment (REQ-09) | Needs validation |
| Subtitles from speech | Audio & Text | Replace confirmation, undo | Whisper (REQ-08) | Python sidecar: needs validation |
| Translation | Audio & Text | Stale-translation tracking | Local LLM (REQ-08) | Qwen: Khmer and Korean quality to test |
| Model management, hardware | Models, Welcome | Status machine, GPU-limit scheduler, routing and spending rules, paid-call confirmation | Real downloads, detection, scheduling (REQ-08) | Needs validation on target hardware |

The design assumes all of this runs locally on a GPU with about 8 GB of VRAM. Those hardware figures are illustrative in the prototype, so the real target must be confirmed (TECHNOLOGY_COMPATIBILITY §2).

## 9. Audit claims

| Claim | Verdict |
|---|---|
| 189 findings: 8 critical, 42 high, 99 medium, 40 low | Confirmed in the findings file and the audit board data |
| 184 fixed and 5 partly fixed | Confirmed as the board's status at v2 publication |
| Current status | 176 fixed, 13 partly fixed, after 8 downgrades during the handoff |

**Focus areas:** all five gaps are confirmed by running the prototype's code:
- the in/out range not reaching Export (E18);
- layer and track order (E19);
- J/K/L (E45);
- tab deep links (X01, C06);
- shared notifications (X24, H05, H18).

**Partly fixed findings:** 12 of the 13 are confirmed; C48 was not re-checked.

**Handoff discrepancies:** 9 of the 21 were re-confirmed in this stage.

Detail: [PROTOTYPE_VERIFICATION_REPORT.md](PROTOTYPE_VERIFICATION_REPORT.md) §9 and [DESIGN_GAP_ANALYSIS.md](DESIGN_GAP_ANALYSIS.md) §2–3.

## 10. Technology compatibility

Full detail: [TECHNOLOGY_COMPATIBILITY.md](../03-architecture/TECHNOLOGY_COMPATIBILITY.md).

- **No technology is unsuitable.**
- **Potentially compatible:** Electron, Zustand, Ollama, FFmpeg and Vitest. Ordinary open points only, such as FFmpeg's licence choice.
- **Require refactoring of prototype logic:** React and TypeScript.
- **Need an experiment before adoption:**
  - PixiJS (performance, text, export parity);
  - SQLite (whether it is needed at all);
  - Python and FastAPI (sidecar packaging and interface);
  - Qwen (VRAM, output quality);
  - VoxCPM2 (Khmer, licence);
  - Playwright (Electron support).

## 11. Security

**Prototype baseline** (V-06 and a pattern scan of the source):
- no `fetch`, XHR or WebSocket;
- no `innerHTML`, `eval` or `new Function`;
- no credential-like strings ("API key" appears only as interface text).

It stores preferences in `localStorage` (3 screens), reads user-chosen files (`FileReader`, object URLs) and downloads generated files (Blob URLs). The only network dependency is the Google Fonts stylesheet on all 16 artboards. The initialization report found no credentials in the repository.

**What production must add:** every security-relevant action in the prototype is simulated, so none of these controls exist yet (TR-07).
- Electron isolation: context isolation, sandbox, content security policy, blocked navigation.
- A typed, validated IPC.
- Sidecars reachable only locally, with a token, or over stdio.
- API keys in the OS credential store.
- Checksums for downloaded models.
- The paid-call confirmation enforced in the main process (REQ-08 criterion 5).
- Voice-clone consent stored with the project (REQ-09).
- Careful parsing of imported media and subtitle files.
- Bundled fonts, so the app makes no network request.

## 12. New findings

| ID | Finding | Evidence |
|---|---|---|
| PA-01 | Settings offers an undo history of 50–500 steps (default 200); the editor caps at 100 and never reads Settings | `Settings.dc.html:169`, `:231`; `Main.dc.html:821` |
| PA-02 | Storyboard has a fourth speaker-colour copy (`WHO_C`); Sophea has four different accent colours. H14 lists three copies | `Storyboard.dc.html:157`, `:204` |

**Corrections to earlier documents:**
- DEC-005's reason for choosing Voice `CAST` ("the only copy covering all 6 speakers") is wrong. Storyboard's `WHO_C` also covers all 6. Recorded as an assessment note in the decision log.
- INIT-06's question is resolved: Storyboard's cast colours draw the scene-card figures (`Storyboard.dc.html:185`).

## 13. Risks and experiments

Full detail: [INITIAL_TECHNICAL_RISKS.md](../03-architecture/INITIAL_TECHNICAL_RISKS.md).

**The seven high risks:**
- the rebuild scale (TR-01);
- the unproven shared-state design (TR-02);
- renderer performance and export parity (TR-03);
- local AI on the target hardware (TR-04);
- TTS language coverage and cloning compliance (TR-05);
- Python sidecar packaging (TR-06);
- desktop security with sidecars and cloud (TR-07).

**Ten experiments** (TE-01 to TE-10) address them. All need approval for dependencies, and TE-04 and TE-05 also need model downloads.

## 14. Readiness and conditions

**READY WITH CONDITIONS.** Phase 4 can start. These conditions apply to the stages after it:

1. **Decisions stay PROPOSED.** DEC-001 to DEC-009 are accepted only after their experiments (TE-01 to TE-10) and owner approval.
2. **Owner design decisions before the seed data is built:** canonical cast and speaker colours, the task status set and the undo depth (DQ-01 to DQ-04, blocker B-03).
3. **Approvals before any experiment:** dependencies (B-01), plus model downloads for TE-04 and TE-05 (B-02).
4. **Hands-on review of the published canvas** (TE-09) before the screens are accepted against it.
5. **Confirm that the GitHub repository is private** before this branch is pushed (B-04).
6. **Confirm the target hardware** before the AI experiments.

## 15. Assumptions and limitations

- **Local runtime only.** The published canvas was not opened (it needs sign-in). Every render and behaviour check used the local runtime and the committed source, so parity with the approved canvas is assumed, not shown (NV-01).
- **Scenarios test logic, not interaction.** Pointer gestures, focus, audio and real timing were not exercised (NV-02 to NV-07).
- **Indicative counts.** Source metrics are regex counts; complexity ratings are relative estimates, not schedules.
- **Classifications are judgements.** Feature and component classes are judgements against the definitions in each document. Another reviewer may draw some borderline rows differently (for example, PARTIALLY FUNCTIONAL vs SIMULATED).
- **Not re-run.** 12 of the 21 handoff discrepancies and finding C48 were taken from the package.
- **Technology facts not checked online.** Capabilities, licences and hardware fit are listed as questions for experiments, not stated as facts.
- **Assessment scripts not committed.** They ran outside the repository; committing them is offered as an option.

## 16. Next stage

Stop here. The next phase is **Phase 4: AI Development Environment Setup**. It should start from:
- this assessment;
- the decision log (all PROPOSED);
- the experiments list, which defines the first engineering work once dependencies are approved.

---

## Change history

| Date | Change |
|---|---|
| 2026-12-11 | Created during the prototype assessment |
