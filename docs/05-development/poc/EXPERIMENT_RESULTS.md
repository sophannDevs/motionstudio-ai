# Experiment results (Phase 7)

The §30 record of each experiment: hypothesis, related IDs, how to run it, and the recommended decision. **Status, what ran, the numbers and what was not covered are in the [registry](EXPERIMENT_REGISTRY.md)**, and the detail is in each experiment's README. This page does not repeat them.

- **Status:** TESTED where the registry says so. Recommendations are proposals for Phase 8, not decisions; every DEC stays PROPOSED.
- **Responsible role:** Technical program manager · **Approver:** project owner · **Date:** 2026-12-12
- **Readers:** the owner and the Phase 8 architects.
- **Related:** [../POC_PLAN.md](../POC_PLAN.md) §4 (questions and pass criteria) · [TECHNOLOGY_DECISION_MATRIX.md](TECHNOLOGY_DECISION_MATRIX.md) · [POC_LIMITATIONS.md](POC_LIMITATIONS.md)

**Common to every row:**
- **Test environment:** macOS arm64, Apple M3 Pro, 18 GiB, branch `poc/technical-poc` ([ENVIRONMENT_ASSESSMENT.md](ENVIRONMENT_ASSESSMENT.md)).
- **Acceptance criteria:** in each experiment's `THRESHOLDS.md` and in POC_PLAN §4.
- **Run commands:** in the "Run" section of each README.
- **Versions:** in each README and in [../DEPENDENCIES.md](../DEPENDENCIES.md).

## 1. Experiments

| ID | Hypothesis (from POC_PLAN §4) | Related | README | Recommended decision for Phase 8 |
|---|---|---|---|---|
| TE-01 | Ported evaluation, easing, history and split logic match the prototype; integer ticks are a sound time base | REQ-07; DEC-004, DEC-007, DEC-013 | [animation-engine](../../../experiments/animation-engine/README.md), [editor-logic](../../../experiments/editor-logic/README.md) | Keep integer ticks (DEC-013): exact for every tested frame and sample rate. The owner must rescope "all 19 scenarios" and decide the activity rule |
| TE-02 | A patch-based store keeps edit and undo fast at 10x with jobs reporting | REQ-01; DEC-002, DEC-005, DEC-014 | [shared-state](../../../experiments/shared-state/README.md) | Zustand with Immer patches supports DEC-002. Keyed maps were not faster than arrays, so DEC-014 must rest on other grounds. Owner to confirm the thresholds |
| TE-03 | PixiJS on WebGL beats a Canvas 2D baseline and shapes Khmer and Korean text | REQ-07; DEC-008 | [scene-rendering](../../../experiments/scene-rendering/README.md) | PixiJS supported on macOS (DEC-008). Tier runs and a native reader's text check are still needed |
| TE-04 | A local 4B model produces valid command plans for the fixed prompts (gate 95 %) | AI-01, AI-02; DEC-009 | [local-llm](../../../experiments/local-llm/README.md) | **FAIL (51.4 %).** Do not build on the current path. The owner must accept an alternative ([POC_LIMITATIONS.md](POC_LIMITATIONS.md) §3). The schema-closed validator and the Ollama boundary held |
| TE-05 | VoxCPM2 and Piper generate the fixture lines locally, deterministically and within budget | VOICE-01, VOICE-06; DEC-009 | [voice](../../../experiments/voice/README.md) | Technically viable on the Apple GPU. Too heavy and slow to assume for the minimum tier. No language passes until listeners rate it (PQ-09, D-05). Piper stays evaluation only (PQ-18) |
| TE-06 | JSON-RPC over stdio is a safer and simpler sidecar boundary than loopback HTTP | CHAR-05; DEC-009, DEC-020 | [sidecar](../../../experiments/sidecar/README.md) | Supports DEC-020 (stdio). Background removal needs weights with a licence before any shipping use. PF-02, PF-03 and PF-08 apply |
| TE-07 | Validated configurations produce correct MP4s with hardware and software encoders | EXPORT-02; DEC-029 | [ffmpeg-encoding](../../../experiments/ffmpeg-encoding/README.md) | The argument builder and temp-then-rename approach hold. The licence-compatible encode is BLOCKED (PF-10); DEC-029 cannot be validated yet |
| TE-08 | A hardened Electron baseline with typed IPC is practical | DEC-001, DEC-004, DEC-019, DEC-028 | [desktop-foundation](../../../experiments/desktop-foundation/README.md) | Supports DEC-001 and DEC-019. Packaging (DEC-028) and Windows are untested |
| TE-09 | Hands-on canvas walkthrough by the owner | — | — | **BLOCKED** (needs the owner's sign-in); not run |
| TE-10 | Atomic saves, recovery and relinking survive forced kills and moved folders | REQ-10; DEC-002, DEC-017, DEC-018 | [project-persistence](../../../experiments/project-persistence/README.md) | Supports DEC-017 on macOS. Fix the window where `project.json` is briefly absent (README finding). NTFS untested |
| TE-11 | Frames reach FFmpeg from a hidden window with back-pressure; one mix graph serves preview and export | EXPORT-01; DEC-021, DEC-022 | [export-transport](../../../experiments/export-transport/README.md) | Supports DEC-021. Keep copied frames (PF-14). Read-back is the bottleneck. The acoustic offset was not run |
| TE-12 | Minimum-tier baseline and job limits | DEC-024 | — | **BLOCKED** (B-05); not run |
| TE-13 | Rhubarb produces usable cues for every take | LIP-01, LIP-02; DEC-009 | [lipsync](../../../experiments/lipsync/README.md) | Technically viable. Accuracy NOT_RUN (DEV-009). An arm64, signed build is needed. Accept a 10 ms end tolerance (PF-15) |
| TE-14 | Preview and export render the same pixels, within codec tolerance | REQ-07; DEC-021 | [render-parity](../../../experiments/render-parity/README.md) | Supports DEC-021 on macOS. Never call `extract` on a live node without `disableRenderGroup()` |
| Stage G | The components work together on one document, from creation to a verified MP4 | brief §27–§28 | [demo](../../../experiments/demo/README.md); [INTEGRATION_DEMO_REPORT.md](INTEGRATION_DEMO_REPORT.md) | Feasible end to end on macOS. Carry PF-11 and PF-12 into the schema work |

## 2. Brief experiments without their own TE row

| Brief | How it was covered | Result |
|---|---|---|
| J: Application AI Director harness | TE-04's validator and closed schema only. No tool-calling loop or director harness was built | NOT_RUN beyond the validator |
| N: skeletal rigging | DEFERRED by the approved scope (DD-01). The cut-out part is BLOCKED on DEV-006. Stage G used parent and child layers only, which is not rigging | DEFERRED / BLOCKED |
| Q: AI resource management | TE-04 and TE-05 recorded model load, memory and unload. TE-12 (tiers) is BLOCKED | Partial readings only ([HARDWARE_COMPATIBILITY.md](HARDWARE_COMPATIBILITY.md)) |
| K, M: background removal, local worker | TE-06 | See TE-06 |
| P: audio engine | TE-11 (mix rules, offline against live, sync) and Stage G (voice placement) | See TE-11 |

## Change history

| Date | Change |
|---|---|
| 2026-12-12 | Created at Phase 7 Stage I |
