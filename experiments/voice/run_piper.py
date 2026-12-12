"""TE-05 Piper runner: the 11 English lines, then the first 3 again (determinism)."""
import io, platform, sys, time, wave

import numpy as np
import onnxruntime
from piper_tts import PiperVoice

from common import AUDIO, HERE, LINES, check, compare, peak_rss_bytes, summary, write

VOICE = HERE / "models" / "piper" / "en_US-ljspeech-high.onnx"

t0 = time.perf_counter()
voice = PiperVoice.load(VOICE)
load_s = time.perf_counter() - t0
sr = voice.config.sample_rate


def synth(text: str):
    buf = io.BytesIO()
    t = time.perf_counter()
    with wave.open(buf, "wb") as w:
        voice.synthesize_wav(text, w)
    wall = time.perf_counter() - t
    buf.seek(0)
    with wave.open(buf, "rb") as r:
        pcm = np.frombuffer(r.readframes(r.getnframes()), dtype=np.int16)
    return buf.getvalue(), pcm.astype(np.float64) / 32768.0, wall


AUDIO.mkdir(exist_ok=True)
rows, first = [], {}
for i, text in enumerate(LINES["en"]):
    raw, x, wall = synth(text)
    (AUDIO / f"piper-cpu-en-{i + 1:02d}.wav").write_bytes(raw)
    c = check(x, sr, sr)
    rows.append({"group": "piper/cpu/en", "lang": "en", "line": i + 1, "wallS": round(wall, 3),
                 "rtf": round(wall / c["durationS"], 3) if c["durationS"] else None, "check": c})
    if i < 3: first[i] = x
    print(f"piper en {i + 1:2d} {wall:6.3f}s dur {c['durationS']:5.2f}s ok={c['ok']}", file=sys.stderr)

det = [{"lang": "en", "line": i + 1, **compare(a, synth(LINES["en"][i])[1])} for i, a in first.items()]

write("te-05-piper-2026-12-12.json", {
    "engine": "piper-tts 1.9.0", "voice": "en_US-ljspeech-high", "device": "cpu", "sampleRate": sr,
    "settings": "package defaults (SynthesisConfig())",
    "runtime": {"python": platform.python_version(), "onnxruntime": onnxruntime.__version__,
                "machine": "macOS arm64, Apple M3 Pro, 18 GiB"},
    "loadS": round(load_s, 3), "peakRssBytes": peak_rss_bytes(),
    "summary": summary(rows), "rows": rows, "determinism": det,
})
