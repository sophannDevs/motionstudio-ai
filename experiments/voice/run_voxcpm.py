"""TE-05 VoxCPM2 runner. Usage: run_voxcpm.py mps|cpu

mps: all 33 lines, then the first 3 lines of each language again (determinism).
cpu: the first 3 lines of each language.
The Hub is offline here: the weights were downloaded once at a pinned revision.
"""
import os, platform, sys, time

os.environ.setdefault("HF_HUB_OFFLINE", "1")
os.environ.setdefault("HF_HUB_DISABLE_TELEMETRY", "1")

import numpy as np
import soundfile as sf
import torch

from common import AUDIO, LINES, check, compare, peak_rss_bytes, summary, write

REPO, REV = "openbmb/VoxCPM2", "7936080b41163874f38610f46f438e2c0757f9fd"
SEED, EXPECTED_SR = 42, 48000
device = sys.argv[1]
assert device in ("mps", "cpu")

from huggingface_hub import snapshot_download
from voxcpm import VoxCPM

path = snapshot_download(REPO, revision=REV)  # offline: resolves the local copy only
t0 = time.perf_counter()
model = VoxCPM.from_pretrained(path, load_denoiser=False, optimize=False, device=device)
load_s = time.perf_counter() - t0
sr = model.tts_model.sample_rate
dtype = str(next(model.tts_model.parameters()).dtype)


def synth(text: str):
    torch.manual_seed(SEED); np.random.seed(SEED)  # generate() in voxcpm 2.0.3 has no seed argument
    t = time.perf_counter()
    wav = model.generate(text=text)  # package defaults: cfg 2.0, 10 steps, retry_badcase on
    if device == "mps": torch.mps.synchronize()
    return np.asarray(wav), time.perf_counter() - t


AUDIO.mkdir(exist_ok=True)
plan = [(lang, i) for lang in ("en", "km", "ko") for i in range(11 if device == "mps" else 3)]
rows, first = [], {}
for lang, i in plan:
    wav, wall = synth(LINES[lang][i])
    sf.write(AUDIO / f"voxcpm-{device}-{lang}-{i + 1:02d}.wav", wav, sr)
    c = check(wav, sr, EXPECTED_SR)
    rows.append({"group": f"voxcpm/{device}/{lang}", "lang": lang, "line": i + 1, "wallS": round(wall, 3),
                 "rtf": round(wall / c["durationS"], 3) if c["durationS"] else None, "check": c})
    if i < 3: first[(lang, i)] = wav
    print(f"{device} {lang} {i + 1:2d} {wall:6.2f}s dur {c['durationS']:5.2f}s ok={c['ok']}", file=sys.stderr, flush=True)

det = []
if device == "mps":
    for (lang, i), a in first.items():
        b, wall = synth(LINES[lang][i])
        det.append({"lang": lang, "line": i + 1, **compare(a, b)})

write(f"te-05-voxcpm-{device}-2026-12-12.json", {
    "engine": "voxcpm 2.0.3", "weights": f"{REPO}@{REV}", "device": device, "dtype": dtype, "sampleRate": sr,
    "settings": {"seed": SEED, "seedMethod": "torch.manual_seed before each line", "cfg_value": 2.0,
                 "inference_timesteps": 10, "retry_badcase": True, "load_denoiser": False, "optimize": False},
    "runtime": {"python": platform.python_version(), "torch": torch.__version__,
                "machine": "macOS arm64, Apple M3 Pro, 18 GiB"},
    "loadS": round(load_s, 2), "peakRssBytes": peak_rss_bytes(),
    "mpsDriverAllocatedBytes": torch.mps.driver_allocated_memory() if device == "mps" else None,
    "summary": summary(rows), "rows": rows, "determinism": det,
})
