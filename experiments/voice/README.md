# TE-05: text to speech (brief experiment L)

**Status: PARTIAL_PASS (technical part, macOS).** Every technical check in `THRESHOLDS.md` (written before install) passes: VoxCPM2 produced valid audio for all 33 fixture lines on the Apple GPU and all 9 on the CPU, and Piper for all 11 English lines. **Quality is not judged.** The English listening bar (PQ-09) is not set, and Khmer and Korean need native listeners (D-05), so no language passes its quality gate yet. The WAV files are in `audio/` (ignored) for that review.

**Machine:** macOS arm64, Apple M3 Pro, 18 GiB; neither POC_PLAN tier (B-05, B-06).

**Engines:**
- VoxCPM2: `voxcpm` 2.0.3 on Python 3.12.14 (uv), torch 2.11.0; weights `openbmb/VoxCPM2` at revision `7936080b41163874f38610f46f438e2c0757f9fd` (model 4,580,080,592 bytes and audio VAE 376,951,122 bytes, both matching the Hub's listing). Run with `load_denoiser=False` and `optimize=False`, Hub offline, package defaults otherwise (cfg 2.0, 10 steps, retry on bad cases on).
- Piper: `piper-tts` 1.9.0 on Python 3.13.15 (uv), onnxruntime 1.23.2; voice `en_US-ljspeech-high` (SHA-256 `5d4f08ba6a2a48c44592eed3ce56bf85e9de3dd4e20df90541ae68a8310c029a`; model card: public domain). Evaluation only (PQ-18).
- Exact dependency pins: `requirements-voxcpm.lock.txt` (149 packages), `requirements-piper.lock.txt` (11).

## Run

```
cd experiments/voice
uv venv --python 3.12 .venv-vox && uv pip install --python .venv-vox/bin/python -r requirements-voxcpm.lock.txt
uv venv --python 3.13 .venv-piper && uv pip install --python .venv-piper/bin/python -r requirements-piper.lock.txt
# weights: HF_HOME=$PWD/models/hf, snapshot_download at the revision above; Piper voice into models/piper
HF_HOME=$PWD/models/hf .venv-vox/bin/python run_voxcpm.py mps   # then: cpu
.venv-piper/bin/python run_piper.py
HF_HOME=$PWD/models/hf .venv-vox/bin/python probe_length.py
```

Lines: `lines.json`, copied from the design (English `Voice.dc.html:362`, Khmer `AudioText.dc.html:299`, Korean `AudioText.dc.html:300`).

## Results

| Engine, device | Lines | Technical checks | Time per line (median / max) | Real-time factor (median / max) | Load | Memory |
|---|---|---|---|---|---|---|
| VoxCPM2, Apple GPU (float32) | 33 (11 per language) | 33 of 33 pass | en 7.7 / 16.3 s; km 8.9 / 10.2 s; ko 5.1 / 10.6 s | en 2.53 / 4.84; km 2.59 / 2.73; ko 2.51 / 3.01 | 67.5 s | peak RSS 4.37 GB; GPU driver allocation 11.67 GB |
| VoxCPM2, CPU (bfloat16) | 9 (first 3 per language) | 9 of 9 pass | en 14.9 / 17.9 s; km 16.0 / 23.4 s; ko 11.5 / 25.6 s | en 4.45 / 4.48; km 5.61 / 5.88; ko 4.78 / 4.81 | 12.8 s | peak RSS 11.24 GB |
| Piper, CPU | 11 English | 11 of 11 pass | 0.39 / 0.86 s | 0.14 / 0.24 | 0.42 s | peak RSS 0.41 GB |

A real-time factor above 1 means generating a line takes longer than playing it. The per-tier time limit is the owner's (PQ-09). The first VoxCPM2 line on the GPU (16.3 s, real-time factor 4.84 against about 2.5 for the rest) probably includes warm-up; this was not isolated.

**Determinism** (first 3 lines per language, generated twice):
- VoxCPM2 on the Apple GPU with `torch.manual_seed(42)` before each line: 9 of 9 bit-identical.
- Piper with default settings: 0 of 3 identical; the lengths differ (for example 80,384 and 80,128 samples). Its generator noise is not seeded.

## Findings

1. **VoxCPM2's Python API supports the Apple GPU,** although the README documents it only for the web demo. `from_pretrained(device="mps")` is in `voxcpm/core.py`, and on MPS the package switches bfloat16 to float32 on purpose (`voxcpm/model/utils.py`, `pick_runtime_dtype`), which explains the 11.7 GB GPU allocation for a 2B model. On the CPU it keeps bfloat16.
2. **The default loads an unapproved second model.** `from_pretrained` defaults to `load_denoiser=True`, which fetches a ModelScope denoiser (`iic/speech_zipenhancer_ans_multiloss_16k_base`). Production must pass `load_denoiser=False` or approve that model.
3. **`generate()` in 2.0.3 has no `seed` argument,** although the research summary said it did. Seeding torch before each line gave identical output on the Apple GPU. CPU determinism was not tested.
4. **Device changes the take.** The same line and seed give different lengths on the GPU and the CPU (Korean line 1: 3.52 s and 5.60 s), because the precision differs. A take is reproducible only on the same device and precision.
5. **Possible rushed or cut takes, for the listening review.** Durations are whole multiples of 0.16 s (one generation step). No fixture line on the GPU ran past 4.00 s, and four (en 4, en 6, km 10, ko 10) are exactly 4.00 s. `probe_length.py` shows there is no fixed cap (three joined lines gave 6.40 s), but two joined lines gave 4.16 s where the separate lines took 3.36 s and 3.52 s. Listeners should check those takes for missing words (`results/te-05-voxcpm-length-probe-2026-12-12.json`).
6. **The dependency tree is heavy for a sidecar.** voxcpm requires gradio, spaces, datasets, matplotlib and funasr (which pulls modelscope and Alibaba cloud SDKs); none is used for synthesis. The production sidecar needs a trimmed, tested set.
7. **Piper is fast on the CPU** (0.14× real time, 0.4 GB), which fits the minimum-tier role, subject to PQ-18 and the listening bar.

## Not covered

- Listening quality for every language (PQ-09, D-05); intelligibility of Khmer and Korean (VOICE-06).
- The minimum and recommended tiers (B-05, B-06), Windows, and packaging the sidecar.
- Voice cloning and the consent flow; streaming; cancelling a running line; batch "Generate missing / changed".
- VoxCPM2 CPU determinism; Piper with a fixed noise setting; other Piper voices; MeloTTS (not approved).
