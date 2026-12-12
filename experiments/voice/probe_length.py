"""TE-05 probe: is VoxCPM2 output capped near 4 s? Synthesises longer texts (two and three fixture lines
joined) on MPS and records the output length with the package defaults and with retry_badcase off."""
import os, sys, time
os.environ.setdefault("HF_HUB_OFFLINE", "1")
import numpy as np, torch
from huggingface_hub import snapshot_download
from voxcpm import VoxCPM
from common import LINES, write

path = snapshot_download("openbmb/VoxCPM2", revision="7936080b41163874f38610f46f438e2c0757f9fd")
model = VoxCPM.from_pretrained(path, load_denoiser=False, optimize=False, device="mps")
sr = model.tts_model.sample_rate
texts = {"en1+2": LINES["en"][0] + " " + LINES["en"][1], "en1+2+3": " ".join(LINES["en"][:3]), "en4": LINES["en"][3]}
rows = []
for name, text in texts.items():
    for retry in (True, False):
        torch.manual_seed(42)
        t = time.perf_counter(); wav = np.asarray(model.generate(text=text, retry_badcase=retry)); wall = time.perf_counter() - t
        tokens = len(model.tts_model.text_tokenizer(text))
        rows.append({"text": name, "chars": len(text), "textTokens": tokens, "retryBadcase": retry,
                     "durationS": round(len(wav) / sr, 3), "wallS": round(wall, 2)})
        print(rows[-1], file=sys.stderr, flush=True)
write("te-05-voxcpm-length-probe-2026-12-12.json", {"device": "mps", "rows": rows})
