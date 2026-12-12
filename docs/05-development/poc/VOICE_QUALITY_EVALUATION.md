# Voice quality evaluation (Phase 7)

The state of the voice evaluation after Phase 7. **No listening test has been run, so this page makes no quality claim for any language.** The technical results are in the [voice README](../../../experiments/voice/README.md).

- **Status:** technical part TESTED; listening quality NOT_RUN.
- **Responsible role:** Technical program manager · **Approver:** project owner · **Date:** 2026-12-12
- **Readers:** the owner, and the listeners once they are named.
- **Related:** [AI_MODEL_EVALUATION.md](AI_MODEL_EVALUATION.md) · [EXPERIMENT_REGISTRY.md](EXPERIMENT_REGISTRY.md) (TE-05) · [../POC_PLAN.md](../POC_PLAN.md) (PQ-09, D-05)

## 1. What was tested

The 33 design lines (11 each in English, Khmer and Korean) went through:
- VoxCPM2 on the Apple GPU (33 takes) and the CPU (9 takes);
- Piper with `en_US-ljspeech-high` (11 English takes).

The technical checks are listed in `experiments/voice/THRESHOLDS.md`. Every check passed: 33 of 33 on the GPU, 9 of 9 on the CPU, 11 of 11 for Piper. Determinism was recorded: VoxCPM2 gave 9 of 9 identical takes with a fixed torch seed; Piper gave 0 of 3.

## 2. What was not tested

| Question | Status | Needed |
|---|---|---|
| English naturalness and intelligibility against a rating agreed beforehand | NOT_RUN | Rating scale and raters (PQ-09) |
| Khmer and Korean intelligibility and naturalness | NOT_RUN | Native listeners, not yet named (D-05; PQ-13, VOICE-06) |
| Whether some takes are rushed or cut | NOT_RUN | Four GPU takes (en 4, en 6, km 10, ko 10) end at exactly 4.00 s; listeners should check them for missing words ([voice README](../../../experiments/voice/README.md) finding 5) |
| Voice cloning and consent | NOT_RUN | Consent record (REQ-09), cleared reference voice |
| Speaker voice for the product | Open | No speaker voice was chosen; the takes used package defaults. Owner decision |

**No language passes the voice gate,** and Khmer and Korean support is not claimed. The takes are kept locally in an ignored folder (`experiments/voice/audio/`) for the listening test. They are not committed.

## 3. Next step

Name the raters and the rating scale, play them the local takes, and record the results in this file with a new change-history row.

## Change history

| Date | Change |
|---|---|
| 2026-12-12 | Created at Phase 7 Stage I: technical results linked; listening NOT_RUN |
