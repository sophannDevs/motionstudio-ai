# PoC limitations and findings (Phase 7)

What the proof of concept did not show, and the findings that Phase 8 must carry forward. Each experiment's own "Not covered" list is in the [registry](EXPERIMENT_REGISTRY.md); this page groups them and adds the Stage H review findings.

- **Status:** TESTED (Stage H review, 2026-12-12). PF findings are open until Phase 8 assigns them.
- **Responsible role:** Technical program manager · **Approver:** project owner · **Date:** 2026-12-12
- **Readers:** the owner and the Phase 8 architects.
- **Related:** [EXPERIMENT_REGISTRY.md](EXPERIMENT_REGISTRY.md) · [../../03-architecture/INITIAL_TECHNICAL_RISKS.md](../../03-architecture/INITIAL_TECHNICAL_RISKS.md) · [../../06-quality/LICENSES.md](../../06-quality/LICENSES.md) · [../../08-decisions/KNOWN_ISSUES.md](../../08-decisions/KNOWN_ISSUES.md)

## 1. Limits of the evidence

- **One machine.** Every result is from a macOS M3 Pro, which is neither tier. Windows, NTFS, packaging and the minimum and recommended tiers are untested (B-05, B-06; TE-12 BLOCKED).
- **Isolated components.** The Stage G demonstration integrates persistence, commands, the plan validator, evaluation, rendering, export, the offline mix, voice takes and lip-sync cues. These were tested **only alone**:
  - AI plan generation (a fixture stood in);
  - background removal;
  - live playback with audio;
  - the sidecar supervisor;
  - the UI.
- **Quality was not judged.** Voice listening (PQ-09, D-05), lip-sync accuracy (DEV-009), background-removal quality (CHAR-05) and AI plan usefulness were not rated by people. No quality claim is made.
- **Pre-registration can be shown only by the files themselves.** Each THRESHOLDS.md was committed together with its results, so git cannot prove that it came first (Stage H QA finding). Some thresholds are the runner's proposal or not yet confirmed by the owner (TE-02, TE-11, TE-14's 35 dB).
- **The independent check was a sample.** Stage H QA matched headline numbers to the results files for TE-02, TE-04, TE-10, TE-13, TE-14 and Stage G, not for TE-01, TE-03, TE-05, TE-06, TE-07, TE-08 or TE-11.
- **Fixture art and fixture text only.** No real artwork, long projects or long-session memory.

## 2. Findings for Phase 8 (PF)

PF IDs are new in this phase (registered in [docs/INDEX.md](../../INDEX.md) §3). Security findings come from the Stage H security review; their code locations are given as they stood at commit 43162c7.

| ID | Kind | Finding | Location | Proposed handling |
|---|---|---|---|---|
| PF-01 | Security, medium | Asset IDs go into file paths without a pattern check; an ID such as `../../x` could make a relink write outside the project | `experiments/project-persistence/src/projectio.ts:30,114`; `experiments/shared-state/src/schema.ts:15` | Restrict IDs to `[A-Za-z0-9_-]{1,64}` and check containment after resolving |
| PF-02 | Security, medium | Containment checks are textual and follow symbolic links (app:// handlers, sidecar result check) | `experiments/export-transport/src/main.mjs:102-104`; `experiments/demo/src/main.mjs`; `experiments/sidecar/harness/supervisor.mjs:175-178` | Compare real paths; refuse links with `lstat` |
| PF-03 | Security, medium | Sidecar models load with no checksum check | `experiments/sidecar/py/core.py:65-68` | Main verifies SHA-256 against a manifest before `hello` |
| PF-04 | Security, medium | FFmpeg, ffprobe and Python are found through `PATH` or environment variables | `experiments/export-transport/src/main.mjs:12`; `experiments/demo/src/main.mjs` | Bundled absolute paths with known hashes |
| PF-05 | Security, low | The export port's `audio` message has no schema check | same files as PF-04 | Validate strictly, as frames are |
| PF-06 | Security, low | The preload forwards the port with `postMessage(..., "*")`; no navigation guard | `experiments/export-transport/src/preload.cjs:3`; `experiments/demo/src/preload.cjs:3` | Hand the port to one listener through the context bridge; deny navigation |
| PF-07 | Security, low | FFmpeg would treat a path as a protocol URL (`concat:`, `http:`) | `experiments/ffmpeg-encoding/src/presets.ts` | `-protocol_whitelist file,pipe` and `file:` prefixes |
| PF-08 | Security, low | Fault-injection job kinds (`test.*`) live in the sidecar core | `experiments/sidecar/py/core.py:87-88` | Exclude from production builds |
| PF-09 | Security and consent | VoxCPM2's default loader fetches a ModelScope model, and its dependencies include cloud SDKs; no consent record exists for cloning; Rhubarb's macOS build is unsigned x86_64 | [voice README](../../../experiments/voice/README.md), [lipsync README](../../../experiments/lipsync/README.md) | No network for sidecars; REQ-09 consent record; build and sign Rhubarb |
| PF-10 | Licence | No LGPL FFmpeg build was tested (none for macOS); every encode used the GPL Homebrew build | [ffmpeg-encoding README](../../../experiments/ffmpeg-encoding/README.md) | Find or build an LGPL build; test platform encoders (PQ-16) |
| PF-11 | Data model | The project file has no camera track, pivot, parent link or swap (mouth) track; Stage G kept them in a separate validated file | [demo README](../../../experiments/demo/README.md) | Add them to PROJECT_SCHEMA so one save covers the whole document |
| PF-12 | Data model | The TE-04 planner's project shape (layer kinds, start and duration) differs from the saved project; an adapter was needed | same | One shape for the AI context and the document |
| PF-13 | AI | The local LLM produced 51.4 % valid plans against a 95 % gate | [local-llm README](../../../experiments/local-llm/README.md) | Owner must accept an alternative (§3) |
| PF-14 | Electron | A transferred ArrayBuffer arrives at `MessagePortMain` as null in Electron 45.7.0, so frames are copied | [export-transport README](../../../experiments/export-transport/README.md) | Keep the copy; re-test on upgrade |
| PF-15 | Lip sync | Rhubarb rounds all times down to 10 ms, so the last cue can end up to 10 ms before the audio | [lipsync README](../../../experiments/lipsync/README.md) | Accept a 10 ms end tolerance in the validator |
| PF-16 | Verification | Stage G's best-frame check separates neighbours by only 0.02–0.28 dB where motion is slow | [demo README](../../../experiments/demo/README.md) | Use frames with faster motion, or a stronger measure, in Phase 8 tests |

## 3. What the owner must decide

- **TE-04 FAILED.** §38 of the brief allows Phase 8 only if a viable alternative is explicitly accepted. The TE-04 README names untested next parts:
  - frames as the model's time unit (76.4 % in a recorded variant, still under 95 %);
  - validator-driven retry or repair, or snapping to the frame grid;
  - an explicit `num_ctx`;
  - other models (not approved).

  Making the AI Director Deferred for the MVP is a further option, which this report adds; it is not in the README. None of these has run under a gate.
- **Legal questions:** an FFmpeg build that can ship and the H.264/AAC patent position (PQ-16), Piper's GPL licence as a separate program (PQ-18) and per-voice clearance, and VoxCPM2's usage terms and training data. Open source is not taken as commercially safe.
- **Evaluation-only components:** the U²-Net weights (no licence) and Piper (GPL-3.0) stay out of any shipped build.
- **Media evidence:** the Stage G MP4, frames and voice takes are local and ignored. Committing a small sample needs approval (§36 of the brief).

## Change history

| Date | Change |
|---|---|
| 2026-12-12 | Created at Phase 7 Stage I with the Stage H findings (PF-01 to PF-16) |
