"""VoxCPM2 voice sidecar for MotionStudio AI (DEC-020, PROPOSED: JSON-RPC 2.0 over stdio).

One JSON object per line on stdin and stdout. stdout carries only protocol messages; everything
else (library prints, warnings) goes to stderr, which main writes to its log without project text.

Methods
  load        {device?}                         -> {device, sampleRate, modelVersion}
  synthesize  {chunks, outPath, seed, cfgValue, inferenceTimesteps, pauseMs, style?, referenceWav?}
                                                -> {sampleRate, samples, durationSec, chunks: [{chars, durationSec}]}
  cancel      {}                                -> notification only; stops the running synthesize
                                                   between chunks (error code -32800)
  shutdown    {}                                -> exits
Notifications sent
  progress    {requestId, chunk, of}

The text is passed to the model unchanged (normalize=False): Khmer script is never rewritten.
Adapted from the voxcpm2-khmer-tts kit's khmer_tts.py (trim_silence, style prefix), reviewed for this app.
"""

from __future__ import annotations

import json
import os
import queue
import sys
import threading
import traceback

os.environ.setdefault("HF_HUB_OFFLINE", "1")  # never download at run time
os.environ.setdefault("HF_HUB_DISABLE_TELEMETRY", "1")
os.environ.setdefault("TOKENIZERS_PARALLELISM", "false")

# Keep the protocol stream clean: anything printed by libraries goes to stderr.
_proto = sys.stdout
sys.stdout = sys.stderr
_lock = threading.Lock()

MODEL_REPO = os.environ.get("MS_VOXCPM_MODEL", "openbmb/VoxCPM2")
MODEL_REVISION = os.environ.get("MS_VOXCPM_REVISION", "7936080b41163874f38610f46f438e2c0757f9fd")
CANCELLED = -32800


def send(obj: dict) -> None:
    line = json.dumps(obj, ensure_ascii=False)
    with _lock:
        _proto.write(line + "\n")
        _proto.flush()


def reply(req_id, result=None, error=None) -> None:
    msg = {"jsonrpc": "2.0", "id": req_id}
    if error is not None:
        msg["error"] = error
    else:
        msg["result"] = result
    send(msg)


def local_snapshot() -> str | None:
    """The pinned snapshot folder in the Hugging Face cache, if every needed file is there."""
    home = os.environ.get("HF_HOME") or os.path.join(os.path.expanduser("~"), ".cache", "huggingface")
    folder = os.path.join(home, "hub", "models--" + MODEL_REPO.replace("/", "--"), "snapshots", MODEL_REVISION)
    need = ("config.json", "model.safetensors", "audiovae.pth", "tokenizer.json")
    return folder if all(os.path.isfile(os.path.join(folder, n)) for n in need) else None


# V-4 (DEV-141 security review): SHA-256 of every file of the pinned revision that is loaded. The two large
# files are also the Hugging Face LFS object ids of that revision; the rest were computed on 2026-12-19 from a
# copy downloaded at the pinned revision (not independently published by the vendor).
PINNED_SHA256 = {
    "README.md": "feb850b390aa5051b81cbdc73b048361273552f003dd386b4da9c39ec9b6f055",
    "audiovae.pth": "94b5d51e107e0507d4acc976cfdadb64edd6fd06d1f751dadbf2fd1594274bf1",
    "config.json": "405f0dcd92f7feba6011ed4eac5c8d4f74cba9712f07fd5cfa3063bbdd95402c",
    "model.safetensors": "f7f964cfa9da23653baec6e6f7750719977ad944ed9f95fe52fe3a620506891d",
    "special_tokens_map.json": "068594063e37662c02b21acf42ebb334ef6a74fb810e68a2368f88f08351de76",
    "tokenization_voxcpm2.py": "84489ea32b6ee0cae22ed5480cacb6df85c46624c3119be9a2021c3649a12729",
    "tokenizer.json": "f8984687e4a92a3503d521396d454b7d68e9fdaab2a0288eb3536c7c1aa4bc20",
    "tokenizer_config.json": "e78a3ebb48a0b9437efd1823b6b726c823da89e49dd8bcc90c02419d9baa772b",
}


def verify_model_dir(folder: str) -> None:
    """Refuse to load a model folder whose files differ from the pinned hashes (raises RuntimeError)."""
    import hashlib

    for name, want in PINNED_SHA256.items():
        path = os.path.join(folder, name)
        if not os.path.isfile(path):
            raise RuntimeError(f"model file missing: {name}")
        h = hashlib.sha256()
        with open(path, "rb") as f:
            for chunk in iter(lambda: f.read(1 << 22), b""):
                h.update(chunk)
        if h.hexdigest() != want:
            raise RuntimeError(f"model file does not match the pinned checksum: {name}")


class Cancelled(Exception):
    pass


class Engine:
    def __init__(self) -> None:
        self.model = None
        self.device = None
        self.sample_rate = 48000
        self.cancel = threading.Event()

    def load(self, device: str | None) -> dict:
        if self.model is None:
            from huggingface_hub import snapshot_download
            from voxcpm import VoxCPM

            path = os.environ.get("MS_VOXCPM_MODEL_DIR") or local_snapshot() or snapshot_download(MODEL_REPO, revision=MODEL_REVISION)
            verify_model_dir(path)
            dev = device or os.environ.get("MS_VOXCPM_DEVICE") or "auto"
            # load_denoiser=False: the default would fetch a second, unapproved model (TE-05 finding 2).
            self.model = VoxCPM.from_pretrained(path, load_denoiser=False, optimize=False, device=None if dev == "auto" else dev)
            self.sample_rate = int(getattr(self.model.tts_model, "sample_rate", 48000))
            try:
                self.device = str(next(self.model.tts_model.parameters()).device)
            except Exception:  # noqa: BLE001
                self.device = dev
        return {"device": self.device, "sampleRate": self.sample_rate, "modelVersion": f"{MODEL_REPO}@{MODEL_REVISION[:12]}"}

    @staticmethod
    def trim_silence(audio, sample_rate: int, threshold: float = 0.008, pad_ms: int = 60):
        import numpy as np

        if audio.size == 0:
            return audio
        idx = np.where(np.abs(audio) > threshold)[0]
        if idx.size == 0:
            return audio
        pad = int(sample_rate * pad_ms / 1000)
        return audio[max(0, int(idx[0]) - pad): min(audio.shape[0], int(idx[-1]) + pad + 1)]

    def synthesize(self, req_id, p: dict) -> dict:
        import numpy as np
        import soundfile as sf
        import torch

        self.load(None)
        chunks = [str(c) for c in p["chunks"]]
        if not chunks:
            raise ValueError("no text")
        style = (p.get("style") or "").strip()
        ref = p.get("referenceWav")
        if ref and not os.path.isfile(ref):
            raise ValueError("the voice reference file is missing")
        seed = int(p.get("seed", 42))
        pause = np.zeros(int(self.sample_rate * int(p.get("pauseMs", 180)) / 1000), dtype=np.float32)
        parts, info = [], []
        for i, text in enumerate(chunks):
            if self.cancel.is_set():
                raise Cancelled()
            send({"jsonrpc": "2.0", "method": "progress", "params": {"requestId": req_id, "chunk": i, "of": len(chunks)}})
            prompt = f"({style}) {text}" if style and not text.lstrip().startswith("(") else text
            # Same seed for every chunk: generate() has no seed argument in voxcpm 2.0.3 (TE-05 finding 3).
            torch.manual_seed(seed)
            np.random.seed(seed)
            kw = {"text": prompt, "cfg_value": float(p.get("cfgValue", 2.0)), "inference_timesteps": int(p.get("inferenceTimesteps", 10)), "normalize": False}
            if ref:
                kw["reference_wav_path"] = ref
            wav = np.asarray(self.model.generate(**kw), dtype=np.float32).squeeze()
            wav = self.trim_silence(wav, self.sample_rate)
            info.append({"chars": len(text), "durationSec": round(wav.shape[0] / self.sample_rate, 3)})
            parts.append(wav)
            if i < len(chunks) - 1 and pause.size:
                parts.append(pause)
        send({"jsonrpc": "2.0", "method": "progress", "params": {"requestId": req_id, "chunk": len(chunks), "of": len(chunks)}})
        audio = np.clip(np.concatenate(parts), -1.0, 1.0)
        out = p["outPath"]
        sf.write(out, audio, self.sample_rate, subtype="PCM_16", format="WAV")
        return {"sampleRate": self.sample_rate, "samples": int(audio.shape[0]), "durationSec": round(audio.shape[0] / self.sample_rate, 3), "chunks": info}


def main() -> None:
    engine = Engine()
    jobs: "queue.Queue[dict | None]" = queue.Queue()

    def reader() -> None:
        for raw in sys.stdin:
            raw = raw.strip()
            if not raw:
                continue
            try:
                msg = json.loads(raw)
            except json.JSONDecodeError:
                reply(None, error={"code": -32700, "message": "parse error"})
                continue
            if msg.get("method") == "cancel":
                engine.cancel.set()
                continue
            jobs.put(msg)
        # stdin closed: main went away (quit or crash). Exit at once, even mid-line, so no process is orphaned.
        os._exit(0)

    threading.Thread(target=reader, daemon=True).start()
    send({"jsonrpc": "2.0", "method": "ready", "params": {"pid": os.getpid()}})
    while True:
        msg = jobs.get()
        if msg is None or msg.get("method") == "shutdown":
            if msg is not None:
                reply(msg.get("id"), {"bye": True})
            return
        req_id, method, params = msg.get("id"), msg.get("method"), msg.get("params") or {}
        engine.cancel.clear()
        try:
            if method == "load":
                reply(req_id, engine.load(params.get("device")))
            elif method == "synthesize":
                reply(req_id, engine.synthesize(req_id, params))
            else:
                reply(req_id, error={"code": -32601, "message": "unknown method"})
        except Cancelled:
            reply(req_id, error={"code": CANCELLED, "message": "cancelled"})
        except MemoryError:
            reply(req_id, error={"code": -32001, "message": "out of memory"})
        except Exception as exc:  # noqa: BLE001
            traceback.print_exc(file=sys.stderr)
            text = str(exc).lower()
            code = -32001 if "out of memory" in text else -32000
            reply(req_id, error={"code": code, "message": type(exc).__name__})


if __name__ == "__main__":
    main()
