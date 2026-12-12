# TE-13 thresholds (written before Rhubarb processed any voice line, 2026-12-12)

**Machine:** macOS arm64, Apple M3 Pro, 18 GiB; neither POC_PLAN tier (B-05, B-06).

**Tool (owner approval 2026-12-12, evaluation only):** Rhubarb Lip Sync 1.14.0, macOS zip from the GitHub release (86,870,942 bytes, SHA-256 `f991deacac6c973a14a4431a16a58b842f436531e120cfaea142c87c0d3ab4c5`; no checksum is published). The binary is x86_64 and unsigned, so it runs through Rosetta 2 on this machine. Licence: MIT, with MIT, BSD and Boost notices for its bundled parts (`LICENSE.md` in the zip).

**Inputs:** the TE-05 takes (ignored WAV files, not committed): VoxCPM2 on the Apple GPU, 11 lines each in English, Khmer and Korean (48 kHz), and Piper, 11 English lines (22,050 Hz). Dialogue text from `experiments/voice/lines.json` (the design's lines).

**Settings (CHARACTER_ENGINE §5.1):** `-f json`, `--dialogFile` with the line's text; recogniser `pocketSphinx` for English, `phonetic` for Khmer and Korean; extended shapes left at the default (G, H, X).

**Accuracy is NOT RUN.** The lip-sync gate (MVP_SCOPE §5, LIP-01 and LIP-02) needs hand-labelled reference cues (DEV-009, not started). No reference is invented by the runner.

| Check | Workload | Threshold | Source |
|---|---|---|---|
| Runs | all 44 takes | every run exits 0 and writes JSON | API_SPEC §4.3 |
| Output format | every JSON file | recorded: the exact fields. Valid when: `mouthCues` is non-empty; each cue has `start` < `end` and `value` in A–H or X; cues are contiguous and in order, starting at 0 and ending at the audio's duration (±1 ms) | API_SPEC §4.3 ("fixed in TE-13") |
| Speed | every run | recorded: wall time and real-time factor per recogniser and source | CHARACTER_ENGINE §5.1 |
| Determinism | first 3 English VoxCPM2 takes, run twice | recorded: identical JSON or the difference | — |
| Errors | a missing file, a non-WAV file, an Ogg-named text file | recorded: exit code and message; the run must not write a partial result | API_SPEC §4 |
| Mapping (§5.2) | all valid cue sets | recorded: share of each Rhubarb shape and of each design shape after mapping; how many cues are C or H (the judgement calls) | CHARACTER_ENGINE §5.2 |
| Short cues | all valid cue sets at 30 fps | recorded: share of cues shorter than one frame (33.3 ms), which smoothing must merge | CHARACTER_ENGINE §5.3 |
| Accuracy against hand labels | — | NOT RUN (DEV-009) | MVP_SCOPE §5 |
