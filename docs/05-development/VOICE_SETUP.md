# Khmer voiceover: setup, use and troubleshooting

How to install, configure and run the local VoxCPM2 voice engine behind the app's **Voiceover** screen, and what to do when it fails. It is written for the project owner and for developers running a development build.

- **Status:** development only; deviation DEC-039 (PROPOSED), task DEV-141 · **Date:** 2026-12-12
- **Quality:** native listeners have **not** rated the Khmer output ([VOICE_QUALITY_EVALUATION.md](poc/VOICE_QUALITY_EVALUATION.md)). Listen to every line before you use it.
- **Related:** [TECH_STACK.md](../03-architecture/TECH_STACK.md) §6.4 · [experiments/voice/README.md](../../experiments/voice/README.md) (TE-05) · [DECISION_LOG.md](../08-decisions/DECISION_LOG.md) DEC-039

## 1. How it fits together

```text
Voiceover screen (renderer) ──IPC voice:generate──▶ VoiceService (main)
   script, lines, takes          one line at a time    │ chunks the Khmer text (never rewrites it)
                                                       ▼
                         VoxcpmSidecar (main/supervisor) ──stdio JSON-RPC──▶ voxcpm_sidecar.py (Python)
                                                                              loads openbmb/VoxCPM2 once,
                                                                              writes a 48 kHz WAV per line
   ◀── audio asset in <project>/assets/audio/<id>.wav, a take on the line, played through ms-media:
```

- **Text.** `app/src/shared/text/khmer.ts` splits a line at ។ ៕ ? ! and then at word boundaries, up to 120 characters per chunk, never inside a consonant cluster. The characters are passed unchanged, and the model's text normalizer is off.
- **One voice.** All lines use the project's narrator voice: a style text, guidance (cfg), steps and a fixed seed set before every chunk. For a steadier voice, choose **Use as voice reference** on a take you like. Every other line is then generated with that take as its reference. Only takes this app generated on this computer can be references; cloning a person is not supported (VOICE-08, Deferred). Main enforces this: it checks the asset's origin and its current file hash against a ledger kept in the app-data folder, not in the project. A shared project's earlier takes cannot be references on another computer until a take is generated there.
- **Cache.** A line whose chosen take still matches its text and voice settings is not generated again. **Generate changed** renders only the lines that changed. Setting or clearing a voice reference also marks the other lines Changed.
- **Scenes.** **Sync to scenes** places the chosen takes on a Voiceover audio track in script order inside each scene. It can also fit scene lengths to the narration: 0.3 s lead, the sentence pause between lines and a 0.5 s tail.

## 2. Requirements

| Item | Needed | Notes |
|---|---|---|
| Python | 3.12 in its own virtual environment | `voxcpm` needs Python below 3.13 (TECH_STACK §6.4) |
| Packages | The pinned set in `experiments/voice/requirements-voxcpm.lock.txt` (149 packages, `voxcpm` 2.0.3, torch 2.11.0) | Count from the lock file |
| Weights | `openbmb/VoxCPM2` at revision `7936080b41163874f38610f46f438e2c0757f9fd`, about 4.96 GB | Model 4,580,080,592 bytes plus audio VAE 376,951,122 bytes (TE-05) |
| Memory | Apple GPU: peak RSS 4.37 GB, GPU allocation 11.67 GB; CPU: peak RSS 11.24 GB | TE-05 on an M3 Pro with 18 GiB. The minimum and recommended tiers are not measured (B-05, B-06) |
| GPU | Optional. NVIDIA: about 8 GB of VRAM (vendor figure, NOT VERIFIED here). Apple silicon: works (TESTED) | CPU works but is about 5 times slower than real time (TE-05) |

## 3. Install (development machine)

These steps install software and download about 5 GB. Ask the owner first ([CLAUDE.md](../../CLAUDE.md), hard rules). If the TE-05 environment already exists, skip to step 3.

1. Create the environment from the pinned list (macOS or Linux; on Windows use `Scripts\python.exe`):
   ```bash
   cd experiments/voice
   uv venv --python 3.12 .venv-vox
   uv pip install --python .venv-vox/bin/python -r requirements-voxcpm.lock.txt
   ```
2. Download the pinned weights once, into the default Hugging Face cache or a folder you choose:
   ```bash
   .venv-vox/bin/python -c "from huggingface_hub import snapshot_download as s; print(s('openbmb/VoxCPM2', revision='7936080b41163874f38610f46f438e2c0757f9fd'))"
   ```
3. Check that every file is present (a broken link here caused a failure during DEV-141; see §6):
   ```bash
   ls -lL ~/.cache/huggingface/hub/models--openbmb--VoxCPM2/snapshots/7936080b41163874f38610f46f438e2c0757f9fd/
   ```
4. Build and start the app (`DEVELOPMENT_ENVIRONMENT.md` §10), open a project and choose **Voice Library** in the sidebar (the screen is titled Voiceover). The header shows `VoxCPM2 · stopped` until the first line, then `ready` with the device.

The app never downloads weights. The sidecar runs with `HF_HUB_OFFLINE=1`, and the denoiser model is not loaded.

## 4. Configuration

Environment variables, read by main at start-up:

| Variable | Default | Meaning |
|---|---|---|
| `MS_VOXCPM_PYTHON` | `experiments/voice/.venv-vox/bin/python` (development builds only; a packaged build ignores this variable, V-6) | Python interpreter with `voxcpm` installed |
| `MS_VOXCPM_HF_HOME` | the user's default Hugging Face cache | Cache folder that holds the pinned snapshot |
| `MS_VOXCPM_DEVICE` | `auto` | `cpu`, `mps` or `cuda`; use `cpu` when the GPU runs out of memory |
| `MS_VOXCPM_MODEL_DIR` | unset | A folder with the model files, used instead of the cache |
| `MS_VOXCPM_DTYPE` | `bfloat16` | `bfloat16` or `float32`; matters only on an Apple GPU. See §4.1 |

### 4.1 Speed and memory

`bfloat16` is the model's stored precision, and the app uses it by default (the owner's choice, 2026-12-27). On its own the library would use `float32` on an Apple GPU, which doubles the memory for the weights. To go back, set `MS_VOXCPM_DTYPE=float32` when you start the app. If the model does not load in `bfloat16`, the sidecar loads it in `float32`.

The two precisions give different audio, and the library warns of glitches in `bfloat16` on Apple GPUs, so listen to the takes. A take already chosen is not marked **Changed** when the precision changes; to give a chapter one sound, regenerate all its lines. Takes made before 2026-12-27 are `float32`.

In both precisions the sidecar encodes a voice reference once per file instead of once per chunk, and gives unused GPU memory back after 30 seconds without work. In `bfloat16` on an Apple GPU it also sizes the decode cache to the line. The log records precision, generation time, real-time factor (RTF, generation time divided by audio time), retries and GPU memory, never line text. The switches `MS_VOXCPM_REF_CACHE`, `MS_VOXCPM_KV_TRIM` and `MS_VOXCPM_IDLE_RELEASE_SEC` are for benchmarking: the app does not pass them to the sidecar.

**Measured** (TESTED, 2026-12-27, Apple M3 Pro, 18 GiB; one run each with [`bench_sidecar.py`](../../experiments/voice/bench_sidecar.py), 12 steps, guidance 2.2, one voice reference):

| | Old sidecar, `float32` | New sidecar, `bfloat16` |
|---|---|---|
| First 8 test lines: audio / time | 22.78 s / 766.4 s | 23.03 s / 52.69 s |
| RTF over those lines | 33.64 | 2.29 |
| Model load | not recorded | 33.3 s |
| Peak memory (physical footprint) | not recorded | 11,264 MB (6,996 MB after 40 s idle) |

In the app, one chapter in `bfloat16` the same day (23 takes, 94.2 s of audio) had a median RTF of 1.81 and no retries; the first line took 32.1 s and the slowest after it 13.5 s (from the app log).

The Mac was swapping during the `float32` run, so the difference overstates what to expect on a free machine. Over 256 earlier app lines in `float32`, the median line had RTF 3.32 (from the app log, not a controlled run). **Each change on its own** (same 9 lines, `bfloat16`):

| Run | RTF | Audio compared with both changes on |
|---|---|---|
| Both changes on | 2.38 | |
| Reference encoded for every chunk | 2.61 without one stalled line (8.49 with it) | All 9 files identical |
| Full 8192-position decode cache | 2.52 | 8 of 9 files differ |

Both gains are small and each was measured once, so they are within the noise of this Mac. In `float32`, the new sidecar's first test line was byte-identical to the old sidecar's (one line compared). Not measured: listening quality, and any device other than the Apple GPU. Data: the `speed-*.json` files in [`experiments/voice/results`](../../experiments/voice/results/speed-new-bf16.json). The wrappers have model-free checks: [`test_sidecar_wrappers.py`](../../experiments/voice/test_sidecar_wrappers.py).

Before it loads, the sidecar checks the SHA-256 of all eight model files against the table pinned in `voxcpm_sidecar.py` and refuses a folder that differs, including one set by `MS_VOXCPM_MODEL_DIR` (V-4). A packaged build has no default Python, so voice shows **unavailable** until sidecar packaging exists (DEC-039 validation 3).

## 5. Using it

1. **Script.** Paste the script, or use **Open text file** (UTF-8 `.txt`). Lines labelled `SCRIPT LINE 1:`, `Scene 2 —`, `ឃ្លា ៣:` or `1.` go to that scene number. Unlabelled rows continue the line above. Without labels, each row is one line. Keep **One scene per line** on to add missing scenes.
2. **Generate.** **Generate all** queues every line without audio. The first line loads the model, which took about a minute on the Apple GPU. Progress shows per chunk. **Stop generating** stops the current line between chunks and clears the queue.
3. **Review.** **Play** plays the chosen take; **Play all** plays the lines in order. **Regenerate** makes a new take and chooses it; earlier takes stay listed, and **Use** switches back. A take that speaks more than 25 characters per second in any chunk shows **Check for cut words**. This is a heuristic based on TE-05 finding 5.
4. **Edit.** Changing a line's text or the voice settings marks the line **Changed**. **Generate changed** renders only those lines.
5. **Sync.** **Sync to scenes** fills the Voiceover track. Save the project to keep the takes: take files that no saved line uses are removed at the next save.

**Writing for clear Khmer speech.** The app never rewrites the text. It warns about Latin digits and Latin words in a Khmer line; writing numbers as Khmer words is the kit author's advice (`README.md` of the kit; NOT VERIFIED by listening).

## 6. Troubleshooting

| What you see | Likely cause | What to do |
|---|---|---|
| "The VoxCPM2 Python environment is not installed" | No interpreter at the default path, or `MS_VOXCPM_PYTHON` is wrong | Do §3 step 1, or set `MS_VOXCPM_PYTHON` |
| "The voice model could not be loaded" and the log shows `LocalEntryNotFoundError` | A file of the pinned snapshot is missing or a cache link is broken | Run §3 step 3. Point `MS_VOXCPM_HF_HOME` at a complete cache, or repeat step 2 (with the owner's approval) |
| "ran out of memory" | GPU or RAM too small | Close other apps; check that `MS_VOXCPM_DTYPE` is not `float32` (§4.1), or set `MS_VOXCPM_DEVICE=cpu` |
| Lines take minutes each | The Mac is swapping | Close other apps; check that `MS_VOXCPM_DTYPE` is not `float32` (§4.1) |
| "took too long and was restarted" | A line ran past 20 minutes (or the load past 10) | Split the line; use the GPU |
| "stopped unexpectedly" | The Python process crashed | Try again; the next line restarts it. The log lists the exception names only |
| A take sounds cut or rushed | The model ended a chunk early (TE-05 finding 5) | Regenerate, or split the sentence with ។ |
| The voice drifts between lines | No reference take | Choose **Use as voice reference** on a good take and use **Generate changed** |

Logs: the app log (in the app-data `logs` folder) holds the sidecar's start, load, per-line counts and timings, never line text.

## 7. Measured on the development machine

One end-to-end run in the built app (`app/e2e/voice.e2e.test.ts`, `MS_E2E_VOICE=1`) on macOS, Apple M3 Pro with 18 GiB, Apple GPU (`mps:0`), 2026-12-12. TESTED, one run, not a benchmark:

| Line | Characters | Chunks | Take length |
|---|---|---|---|
| 1 | 53 | 1 | 3.90 s |
| 2 | 98 | 1 | 6.24 s |
| 3 | 25 | 1 | 1.55 s |

Generating all three lines took 109 s, including the model load (the final run, with the default Storyteller preset). The takes are 48 kHz mono 16-bit WAV. They loaded through `ms-media:` with their recorded durations. Listening quality was not judged.

### 7.1 Re-check after the merge to main (2026-12-19)

Same machine (macOS, Apple M3 Pro, 18 GiB), main at the merge of DEV-141 (DEC-039) and later. TESTED, two further runs, not a benchmark:

| Check | Result |
|---|---|
| `tsc --noEmit`, shared, node, web and e2e configs | exit 0 on each |
| Import lint (`scripts/check-imports.mjs`) | 186 files checked, 0 problems |
| Unit and DOM tests | 65 files, 890 tests passed |
| Full e2e suite, `MS_E2E_VOICE` unset | 18 files passed, 1 skipped; 108 tests passed, 1 skipped (the voice test) |
| Voice e2e, `MS_E2E_VOICE=1`, real VoxCPM2 | passed twice (94.8 s and 102.5 s for the whole test) |

Voice Library states, checked in the built app: with `MS_VOXCPM_PYTHON` pointing at a missing file the screen shows "Voice engine unavailable" with the "Python environment is not installed" text and the script area stays usable; with the engine present the header shows `VoxCPM2 · stopped`. The other sidebar screens opened without console errors.

Two e2e tests were out of date and were updated: the palette test no longer expects the absence of a voice entry (Voice Library is built), and the voice test opens Voice Library through the command palette because a new project opens in the Editor, which has no sidebar.

Listening: the project owner listened to the three kept takes of the voice e2e run (about 3.9 s, 6.2 s and 1.5 s) and reported that all three sound fine. This is one listener's informal check, not a rating by native listeners ([VOICE_QUALITY_EVALUATION.md](poc/VOICE_QUALITY_EVALUATION.md)).

Not verified: a native-listener rating of the Khmer output, a comparison of the screens with the design screenshots, Windows.

## 8. Limits

- Development builds on macOS (Apple silicon) were tested; Windows was not.
- No listening test by native Khmer listeners has been run; the owner's informal listen is in §7.1.
- The timeline and video export are later milestones (M3, M4). They will read the Voiceover track that **Sync to scenes** writes; until then, export with voice is not possible in the app.
- The kit's Khmer fine-tune `ravuthz/VoxCPM2-khmer` was not used. Its licence and format are NOT VERIFIED.

## 9. Approval conditions (2026-12-19)

The owner approved DEV-141 with conditions ([TASKS.md](TASKS.md)): C1 the consent fix (`fix/voice-reference-consent`) merged in PR #47 (804312d), met; C2 licences verified before release (release blocker); C3 native-listener test; C4 Windows; C5 sidecar packaging and model checksums; C6 an AI label for exports.

## Change history

| Date | Change |
|---|---|
| 2026-12-12 | Created with DEV-141 (DEC-039) |
| 2026-12-12 | Measured run added (§7); voice-reference behaviour and the sidebar label corrected |
| 2026-12-12 | §7 updated to the final run of the full e2e suite |
| 2026-12-19 | §7.1: re-check after the merge to main (checks, e2e, Voice Library states, owner's informal listen); §8 listening limit reworded |
| 2026-12-19 | DEV-141 security review: consent rule enforced in main (§1), approval conditions (§8) |
| 2026-12-19 | §9: condition C1 recorded as met (PR #47) |
| 2026-12-19 | V-4 (model checksums verified before load) and V-6 (no interpreter override in packaged builds) built; C5 still open |
| 2026-12-27 | §4.1 added: `MS_VOXCPM_DTYPE`, reference and cache changes, speed test (DEC-063); two rows in §6 |
| 2026-12-27 | `bfloat16` made the default precision by the owner (§4, §4.1, §6; DEC-063 note) |
