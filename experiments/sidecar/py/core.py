"""Transport-independent sidecar core: methods API-20 to API-25 and the job kinds (API_SPEC §3.5).
Test-only job kinds (test.*) inject the faults TE-06 measures."""
import ctypes, hashlib, os, resource, subprocess, sys, threading, time
from pathlib import Path

import numpy as np

import pngio

CONTRACT = 1
E = {"PARSE": -32700, "INVALID": -32600, "NO_METHOD": -32601, "PARAMS": -32602, "INTERNAL": -32603,
     "VERSION_MISMATCH": 1000, "NOT_READY": 1001, "BUSY": 1002, "CANCELLED": 1100, "INPUT_INVALID": 1101,
     "INPUT_MISSING": 1102, "OUTPUT_FAILED": 1103, "MODEL_MISSING": 1200}
MODELS = {"u2net": "u2net.onnx", "u2netp": "u2netp.onnx"}


class RpcError(Exception):
    def __init__(self, code, message): super().__init__(message); self.code = code


def sha256(p):
    h = hashlib.sha256()
    with open(p, "rb") as f:
        for b in iter(lambda: f.read(1 << 20), b""): h.update(b)
    return h.hexdigest()


class Core:
    def __init__(self, notify):
        self.notify = notify  # notify(method, params)
        self.hello_done = False
        self.models_dir = None
        self.sessions = {}
        self.job = None  # dict(id, cancel: Event, thread)
        self.children = []
        self.lock = threading.Lock()

    # ---- methods -------------------------------------------------------------------------------
    def call(self, method, params):
        if not isinstance(params, dict): raise RpcError(E["PARAMS"], "params must be an object")
        if method == "hello":
            if params.get("contractVersion") != CONTRACT: raise RpcError(E["VERSION_MISMATCH"], "contract version")
            self.models_dir = Path(params["modelsDir"]); self.hello_done = True
            return {"capabilities": ["vision.removeBackground"],
                    "models": [{"id": m, "version": "rembg-v0.0.0", "loaded": m in self.sessions} for m in MODELS]}
        if not self.hello_done and method != "shutdown": raise RpcError(E["NOT_READY"], "hello first")
        if method == "health.ping":
            j = self.job
            return {"busy": j is not None, **({"jobId": j["id"]} if j else {}),
                    "rssMb": round(resource.getrusage(resource.RUSAGE_SELF).ru_maxrss / 2**20, 1)}
        if method == "models.load": self._session(params["modelId"]); return {}
        if method == "models.unload": self.sessions.pop(params["modelId"], None); return {}
        if method == "job.start": return self._start(params)
        if method == "job.cancel":
            j = self.job
            if j and j["id"] == params.get("jobId"): j["cancel"].set()
            return {}
        if method == "shutdown": return {}
        raise RpcError(E["NO_METHOD"], f"unknown method {method}")

    def _session(self, model_id):
        if model_id not in MODELS: raise RpcError(E["MODEL_MISSING"], f"unknown model {model_id}")
        if model_id not in self.sessions:
            import onnxruntime as ort
            path = self.models_dir / MODELS[model_id]
            if not path.is_file(): raise RpcError(E["MODEL_MISSING"], f"{model_id} not installed")
            t = time.perf_counter()
            self.sessions[model_id] = ort.InferenceSession(str(path), providers=["CPUExecutionProvider"])
            self.notify("log", {"level": "info", "message": f"loaded {model_id} in {time.perf_counter() - t:.3f} s"})
        return self.sessions[model_id]

    def _start(self, p):
        with self.lock:
            if self.job: raise RpcError(E["BUSY"], "one job at a time")
            for k in ("jobId", "kind", "params", "inputs", "outputDir"):
                if k not in p: raise RpcError(E["PARAMS"], f"missing {k}")
            job = {"id": p["jobId"], "cancel": threading.Event()}
            self.job = job
        job["thread"] = threading.Thread(target=self._run, args=(job, p), daemon=True)
        job["thread"].start()
        return {"accepted": True}

    def _run(self, job, p):
        jid = job["id"]
        try:
            kind = p["kind"]
            fn = {"vision.removeBackground": self._remove_bg, "test.work": self._test_work,
                  "test.crash": self._test_crash, "test.bigline": self._test_bigline}.get(kind)
            if fn is None: raise RpcError(E["PARAMS"], f"unknown job kind {kind}")
            outputs, prov = fn(job, p)
            self.notify("job.result", {"jobId": jid, "outputs": outputs, "provenance": prov})
        except RpcError as e:
            self.notify("job.error", {"jobId": jid, "code": e.code, "message": str(e), "retryable": e.code == E["CANCELLED"]})
        except Exception as e:  # noqa: BLE001
            self.notify("job.error", {"jobId": jid, "code": E["INTERNAL"], "message": f"{type(e).__name__}: {e}", "retryable": False})
        finally:
            with self.lock: self.job = None

    def _check(self, job):
        if job["cancel"].is_set(): raise RpcError(E["CANCELLED"], "cancelled")

    # ---- job kinds ------------------------------------------------------------------------------
    def _remove_bg(self, job, p):
        jid, prm = job["id"], p["params"]
        out_dir = Path(p["outputDir"])
        if not p["inputs"]: raise RpcError(E["INPUT_MISSING"], "no input")
        src = Path(p["inputs"][0]["path"])
        if not src.is_file(): raise RpcError(E["INPUT_MISSING"], "input not found")
        if sha256(src) != p["inputs"][0]["sha256"]: raise RpcError(E["INPUT_INVALID"], "input hash mismatch")
        sess = self._session(prm["modelId"])
        self.notify("job.progress", {"jobId": jid, "progress": 0.1, "stage": "decode"})
        try: a = pngio.read(src)
        except ValueError as e: raise RpcError(E["INPUT_INVALID"], str(e))
        img = np.repeat(a, 3, axis=2) if a.shape[2] == 1 else a[:, :, :3]
        h, w = img.shape[:2]
        scale = min(1.0, prm.get("maxSide", 4096) / max(h, w))
        if scale < 1: img = pngio.resize(img, round(h * scale), round(w * scale)).clip(0, 255).astype(np.uint8); h, w = img.shape[:2]
        self._check(job)
        x = pngio.resize(img, 320, 320) / max(1.0, float(img.max()))
        x = (x - np.array([0.485, 0.456, 0.406])) / np.array([0.229, 0.224, 0.225])  # as rembg's u2net session
        x = x.transpose(2, 0, 1)[None].astype(np.float32)
        self.notify("job.progress", {"jobId": jid, "progress": 0.3, "stage": "infer"})
        t = time.perf_counter()
        pred = sess.run(None, {sess.get_inputs()[0].name: x})[0][0, 0]
        infer_s = time.perf_counter() - t
        self._check(job)
        pred = (pred - pred.min()) / max(1e-8, float(pred.max() - pred.min()))
        mask = (pngio.resize(pred[:, :, None], h, w)[:, :, 0].clip(0, 1) * 255).round().astype(np.uint8)
        self.notify("job.progress", {"jobId": jid, "progress": 0.8, "stage": "encode"})
        pngio.write(out_dir / "cutout.png", np.dstack([img, mask]))
        pngio.write(out_dir / "mask.png", mask)
        outs = [{"role": r, "file": f, "sha256": sha256(out_dir / f), "bytes": (out_dir / f).stat().st_size, "mime": "image/png"}
                for r, f in (("cutout", "cutout.png"), ("mask", "mask.png"))]
        return outs, {"engine": "onnxruntime-cpu", "model": prm["modelId"], "modelVersion": "rembg-v0.0.0",
                      "params": {"maxSide": prm.get("maxSide"), "inferS": round(infer_s, 4), "width": w, "height": h}}

    def _test_work(self, job, p):
        prm = p["params"]
        if prm.get("noisy"):
            print("PYTHON PRINT NOISE")  # sys.stdout is stderr
            libc = ctypes.CDLL(None); libc.printf(b"C-LEVEL PRINTF NOISE\n"); libc.fflush(None)
            os.write(1, b"RAW FD1 NOISE\n")
            import onnxruntime as ort
            ort.set_default_logger_severity(0)
            ort.InferenceSession(str(self.models_dir / "u2netp.onnx"), providers=["CPUExecutionProvider"])
            ort.set_default_logger_severity(2)
        if prm.get("spawnChild"):
            c = subprocess.Popen([sys.executable, "-c", "import time; time.sleep(600)"])
            self.children.append(c)
            self.notify("log", {"level": "info", "message": f"grandchild {c.pid}"})
        end = time.monotonic() + prm.get("seconds", 5)
        while time.monotonic() < end:
            if prm.get("cooperative", True): self._check(job)
            time.sleep(0.02)
        return [], {"engine": "test", "model": "-", "modelVersion": "-", "params": prm}

    def _test_crash(self, job, p):
        time.sleep(p["params"].get("after", 0.2)); os._exit(3)

    def _test_bigline(self, job, p):
        self.notify("log", {"level": "info", "message": "x" * 1_100_000})
        return [], {"engine": "test", "model": "-", "modelVersion": "-", "params": {}}

    def stop_children(self):
        for c in self.children:
            try: c.kill()
            except Exception: pass  # noqa: BLE001
