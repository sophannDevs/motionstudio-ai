"""Model-free checks of the sidecar's two wrappers. Usage: python -I test_wrappers.py <sidecar.py>"""
import importlib.util
import os
import sys
import tempfile
from types import SimpleNamespace

spec = importlib.util.spec_from_file_location("sidecar", sys.argv[1])
sc = importlib.util.module_from_spec(spec)
spec.loader.exec_module(sc)  # redirects stdout to stderr, as in the app


class Shape:
    def __init__(self, n):
        self.shape = (1, n)


class LM:
    def __init__(self):
        self.sizes = []

    def setup_cache(self, batch, size, device, dtype):
        self.sizes.append(size)


encoded = []
passes = []


class Model:
    config = SimpleNamespace(max_length=8192)
    device = "cpu"

    def __init__(self):
        self.base_lm, self.residual_lm = LM(), LM()

    def build_prompt_cache(self, prompt_text=None, prompt_wav_path=None, reference_wav_path=None, trim_silence_vad=False):
        encoded.append(reference_wav_path)
        return {"mode": "reference", "n": len(encoded)}

    def _inference(self, text, *args, **kwargs):
        passes.append(kwargs["max_len"])
        return "gen"


with tempfile.TemporaryDirectory() as d:
    def wav(name, content):
        path = os.path.join(d, name)
        with open(path, "wb") as f:
            f.write(content)
        return path

    m, stats = Model(), {"passes": 0, "kvLength": 0, "refCacheHits": 0}
    sc.cache_reference_encoding(m, stats)
    a = wav("a.wav", b"one")
    first = m.build_prompt_cache(prompt_text=None, prompt_wav_path=None, reference_wav_path=a)
    first["mode"] = "changed by caller"
    again = m.build_prompt_cache(reference_wav_path=a)
    assert len(encoded) == 1 and stats["refCacheHits"] == 1 and again["mode"] == "reference"
    wav("a.wav", b"two")  # same path, new content
    m.build_prompt_cache(reference_wav_path=a)
    assert len(encoded) == 2
    m.build_prompt_cache(prompt_text="x", prompt_wav_path=a, reference_wav_path=a)
    assert len(encoded) == 3, "continuation mode is never cached"
    for i in range(sc.REF_CACHE_SIZE + 1):
        m.build_prompt_cache(reference_wav_path=wav(f"r{i}.wav", bytes([i])))
    before = len(encoded)
    m.build_prompt_cache(reference_wav_path=a)
    assert len(encoded) == before + 1, "the oldest entry is dropped"

    sc.watch_inference(m, stats, "float32", True)
    for length, max_len, want in ((100, 500, 1024), (100, 1500, 2048), (600, 3000, 4096), (2000, 4096, 8192), (100, 500, 1024)):
        assert m._inference(Shape(length), max_len=max_len) == "gen"
        assert stats["kvLength"] >= want
        size = m.base_lm.sizes[-1]
        assert size == want == m.residual_lm.sizes[-1], (length, max_len, size)
        assert size >= length + max_len
    assert stats["passes"] == 5 == len(passes)

    off, stats = Model(), {"passes": 0, "kvLength": 0, "refCacheHits": 0}
    sc.watch_inference(off, stats, "float32", False)
    off._inference(Shape(10), max_len=20)
    assert off.base_lm.sizes == [] and stats["kvLength"] == 8192

print("wrapper checks passed", file=sys.stderr)
