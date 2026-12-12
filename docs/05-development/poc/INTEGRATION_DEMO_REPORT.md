# Integration demonstration report (Phase 7, Stage G)

The result of the brief's end-to-end technical demonstration (§27, §28): a 15-second, 1920 × 1080, 30 fps MP4 with two voiced lines, built and exported from one project. The full results and the run command are in the [demo README](../../../experiments/demo/README.md); this page states what was and was not integrated.

- **Status:** TESTED on macOS M3 Pro. 11 of 11 pre-set checks met; the demonstration as a whole is PARTIAL_PASS.
- **Responsible role:** Technical program manager · **Approver:** project owner · **Date:** 2026-12-12
- **Readers:** the owner and the Phase 8 architects.
- **Related:** [EXPERIMENT_REGISTRY.md](EXPERIMENT_REGISTRY.md) (Stage G) · [POC_LIMITATIONS.md](POC_LIMITATIONS.md) · `experiments/demo/THRESHOLDS.md`

## 1. What ran together

One document went through every step, and the MP4 was rendered from the **reopened** project:
1. create;
2. import with SHA-256;
3. 11 named commands;
4. a fixture plan checked by the TE-04 validator, and an invalid plan refused;
5. one key edited, undone and redone;
6. atomic save and reopen;
7. preview and export windows;
8. export with the offline mix;
9. verification.

| Component | Integrated in Stage G | Source experiment |
|---|---|---|
| Project folder, import, atomic save, reopen, missing-asset report | Yes | TE-10 |
| Named command history | Yes | TE-01 |
| Plan validator (on a fixture plan, **not model output**) | Yes | TE-04 |
| Keyframe evaluator, parent and child layers, camera | Yes | TE-01 |
| PixiJS rendering in shown and hidden windows | Yes | TE-03, TE-14 |
| Export port, FFmpeg arguments, offline mix | Yes | TE-11, TE-07 |
| Voice takes (VoxCPM2, generated in TE-05 and imported as files) | Yes, as files; the model did not run inside the demo | TE-05 |
| Lip-sync cues (Rhubarb, mapped 9 → 7 shapes) | Yes, as files; Rhubarb did not run inside the demo | TE-13 |
| AI plan generation by a model | **No** (TE-04 FAILED; a fixture stood in) | TE-04 |
| Background removal and the sidecar supervisor | **No** (tested alone) | TE-06 |
| Live playback with audio | **No** (TE-11 measured it alone) | TE-11 |
| Rigging | **No**: parent and child layers are not rigging (DEV-006 BLOCKED) | — |
| Editor UI | **No**: no screens were built | — |

## 2. Results against §28

All 11 checks in `THRESHOLDS.md` met. Highlights:
- the reopened project deep-equals the saved one;
- preview and export frames are byte-identical;
- the MP4 has the exact properties, and a cancelled export left 0 files;
- sampled frames reach 44.66–45.96 dB PSNR with the best match at n;
- the audio lag is 0 ms, and each voice starts within 0.1 ms of its clip;
- the mouth shapes match the cues.

The evidence and its weaknesses, including the thin PSNR margins (PF-16) and the miscount in the thresholds file, are in the README.

## 3. Why PARTIAL_PASS

- **The components are PARTIAL_PASS on one machine.**
- **The plan is a fixture.**
- **Nobody has listened to the voices.**
- **Lip-sync accuracy is unmeasured.**
- **FFmpeg is the GPL development build.**

It shows that the parts **fit together** on macOS. It does not show that the product works on the target hardware.

## 4. Evidence

- **In the repository:** `experiments/demo/results/stage-g-2026-12-12.json`.
- **Ignored, local only:** the MP4, project folder and mix (`experiments/demo/out/`); regenerate them with the README's Run section. Committing a sample needs the owner's approval.

## Change history

| Date | Change |
|---|---|
| 2026-12-12 | Created at Phase 7 Stage I |
