# TE-13: lip sync with Rhubarb (brief experiment O)

**Status: PARTIAL_PASS (technical part, macOS); accuracy NOT RUN.** Rhubarb ran on all 44 TE-05 takes and every run exited 0. One check in `THRESHOLDS.md` failed as written: 9 of the 11 Piper outputs end 2–8 ms before the audio does, because Rhubarb rounds every time down to 10 ms (below). The lip-sync gate itself (LIP-01, LIP-02: cues within ±1 frame of a hand-labelled reference) needs DEV-009's reference cues, which do not exist, so whether lip sync ships is still open.

**Machine:** macOS arm64, Apple M3 Pro, 18 GiB; neither POC_PLAN tier (B-05, B-06).

**Tool (evaluation only):** Rhubarb Lip Sync 1.14.0, macOS zip from the GitHub release, SHA-256 `f991deacac6c973a14a4431a16a58b842f436531e120cfaea142c87c0d3ab4c5` (no checksum is published). The binary is **x86_64 only and unsigned**; it ran through Rosetta 2. Licence: MIT, with MIT, BSD and Boost notices for its bundled parts.

## Run

```
cd experiments/lipsync
# bin/: unzip Rhubarb-Lip-Sync-1.14.0-macOS.zip (check SHA-256); the TE-05 takes must be in ../voice/audio/
python3 -I run.py
```

Settings (CHARACTER_ENGINE §5.1): `-q -f json -d <dialogue text> -r pocketSphinx` for English, `-r phonetic` for Khmer and Korean; extended shapes at the default. Results: `results/te-13-2026-12-12.json` (every cue of every run is included).

## Results

| Check | Threshold | Result |
|---|---|---|
| Runs | every run exits 0 and writes JSON | 44 of 44 |
| Output format | fields recorded; cues valid, contiguous, from 0 to the audio's duration ±1 ms | Fields: `{ metadata: { soundFile, duration }, mouthCues: [{ start, end, value }] }`, times in seconds. **35 of 44 valid as written:** VoxCPM2 33 of 33, Piper **2 of 11**. Every failure is the end time only (2–8 ms short) |
| Speed | recorded | real-time factor median / max: English PocketSphinx 1.34 / 1.62 (VoxCPM2 takes) and 1.64 / 1.89 (Piper takes); Khmer phonetic 0.27 / 0.44; Korean phonetic 0.36 / 0.44 |
| Determinism | recorded | 3 of 3 repeated runs gave identical cues |
| Errors | exit code and message; no partial result | missing file, a text file named `.wav`, and a text file named `.ogg`: each exit 1 with a clear message ("No such file or directory"; "Unknown file format. Only WAVE files are supported."; "not recognized as Ogg Vorbis data"); no output file written |
| Mapping (§5.2) | recorded | 651 cues from the 35 valid runs. Rhubarb shapes: A 92, B 207, C 126, D 23, E 54, F 68, G 13, H 4, X 64. Design shapes after mapping: `E` 333 (51 %), `MBP` 92, `U` 68, `rest` 64, `O` 54, `AI` 27, `FV` 13. The judgement calls C and H cover 130 cues (20 %) |
| Short cues | recorded | 24 of 651 (3.7 %) are shorter than one frame at 30 fps and must be merged by smoothing |
| Accuracy against hand labels | gate | NOT RUN (DEV-009) |

## Findings

1. **Rhubarb's times have 10 ms resolution, rounded down.** All 1,626 start and end times are multiples of 0.01 s; `metadata.duration` and the last cue's end are the audio length rounded down (3.646 s → 3.64 s). VoxCPM2 takes passed only because their lengths are multiples of 0.16 s. The validator in main should accept a last cue that ends within 10 ms of the duration; at 30 fps that is under a third of a frame.
2. **The JSON format is now fixed** (API_SPEC §4.3 said it was NV): `metadata.soundFile` (the input path as given), `metadata.duration`, and `mouthCues` with `start`, `end` and `value` (A–H, X). `soundFile` echoes the full path, so it must not be stored or logged as is.
3. **The macOS build is x86_64 and unsigned.** It depends on Rosetta 2 (how long Rosetta stays available was not checked); shipping on macOS would need an arm64 build from source and code signing. PocketSphinx under Rosetta ran slower than real time (about 1.3–1.9×); the phonetic recogniser was about 3× faster than real time.
4. **One design shape dominates.** Mapping B and C both to `E` gives `E` 51 % of all cues; C alone is 19 %. That is where the hand-labelled comparison matters most (RA-16).
5. **Khmer and Korean run only with the phonetic recogniser,** which Rhubarb calls less precise; whether its cues are usable needs the same hand-labelled check, per language.

## Not covered

- Accuracy against hand labels (DEV-009), so the LIP-01 and LIP-02 gate; the per-character mapping override.
- Windows and Linux builds; an arm64 build; signing; the offset and smoothing of CHARACTER_ENGINE §5.3 applied to keys.
- Ogg input with real Ogg audio; very long takes; cancelling a run.
