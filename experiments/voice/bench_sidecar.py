"""Speed and memory of the app's VoxCPM2 sidecar, driven over its own JSON-RPC protocol.

Make the voice reference once, then give the same file to every run, so all runs clone the same voice:

    .venv-vox/bin/python bench_sidecar.py --make-reference audio/reference.wav [--sidecar PATH]
    MS_VOXCPM_DTYPE=float32 .venv-vox/bin/python bench_sidecar.py --label float32 --reference audio/reference.wav [--sidecar PATH]

One run is one fresh sidecar process: load, one discarded warm-up line, then the test lines (short English
and Khmer lines in turn, and one Khmer line near the app's 120-character chunk limit). Precision and the
speed switches come from the MS_VOXCPM_* environment variables of this process. Results go to
results/speed-<label>.json and hold no text from the lines; the WAV files go to audio/<label>/ (ignored by git).

Run nothing else heavy at the same time: memory pressure changes the timings on a shared-memory Mac.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import platform
import re
import subprocess
import sys
import time
from pathlib import Path

HERE = Path(__file__).resolve().parent
SIDECAR = HERE.parent.parent / "app" / "sidecars" / "voxcpm" / "voxcpm_sidecar.py"
STYLE = "A warm, gentle storyteller who reads calmly with natural pauses"
SETTINGS = {"seed": 42, "cfgValue": 2.2, "inferenceTimesteps": 12, "pauseMs": 300, "style": STYLE}


def footprint_mb(pid: int) -> dict:
    """Current and peak physical footprint (includes Apple GPU memory), from the macOS footprint tool."""
    out = subprocess.run(["/usr/bin/footprint", "-p", str(pid)], capture_output=True, text=True).stdout
    unit = {"KB": 1 / 1024, "MB": 1, "GB": 1024}
    found = {}
    for key, name in (("phys_footprint", "footprintMb"), ("phys_footprint_peak", "peakFootprintMb")):
        m = re.search(rf"\b{key}:\s+([\d.]+)\s+(KB|MB|GB)", out)
        if m:
            found[name] = round(float(m[1]) * unit[m[2]])
    return found


def process_use(pid: int) -> dict:
    out = subprocess.run(["ps", "-o", "rss=,time=", "-p", str(pid)], capture_output=True, text=True).stdout.split()
    if len(out) != 2:
        return {}
    cpu = 0.0
    for part in out[1].split(":"):
        cpu = cpu * 60 + float(part)
    return {"rssMb": round(int(out[0]) / 1024), "cpuSec": round(cpu, 1)}


def swap_used_mb() -> float:
    out = subprocess.run(["sysctl", "-n", "vm.swapusage"], capture_output=True, text=True).stdout
    m = re.search(r"used = ([\d.]+)M", out)
    return float(m[1]) if m else -1


class Sidecar:
    def __init__(self, script: Path, log: Path) -> None:
        env = {k: v for k, v in os.environ.items() if k in ("PATH", "HOME", "TMPDIR", "LANG") or k.startswith("MS_VOXCPM_")}
        env.update(HF_HUB_OFFLINE="1", PYTHONUNBUFFERED="1")
        self.p = subprocess.Popen([sys.executable, "-I", str(script)], stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                                  stderr=log.open("w"), env=env, text=True, encoding="utf-8")
        self.next_id = 0

    def request(self, method: str, params: dict) -> dict:
        self.next_id += 1
        self.p.stdin.write(json.dumps({"jsonrpc": "2.0", "id": self.next_id, "method": method, "params": params}, ensure_ascii=False) + "\n")
        self.p.stdin.flush()
        while True:
            line = self.p.stdout.readline()
            if not line:
                raise SystemExit(f"the sidecar stopped during {method}; see its log")
            msg = json.loads(line)
            if msg.get("id") == self.next_id:
                if "error" in msg:
                    raise SystemExit(f"{method} failed: {msg['error']}")
                return msg["result"]


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--label")
    ap.add_argument("--sidecar", type=Path, default=SIDECAR)
    ap.add_argument("--lines", type=int, default=8, help="short lines, besides the long one")
    ap.add_argument("--no-long", action="store_true", help="leave the long line out")
    ap.add_argument("--reference", type=Path, help="the voice reference WAV for every line")
    ap.add_argument("--make-reference", type=Path, help="write one take to use as the reference, then stop")
    ap.add_argument("--idle-check", type=int, default=0, help="seconds to stay idle before the last memory reading")
    a = ap.parse_args()

    texts = json.loads((HERE / "lines.json").read_text(encoding="utf-8"))
    # English and Khmer in turn (the app's two voice languages).
    lines = [t for pair in zip(texts["en"], texts["km"]) for t in pair]

    if a.make_reference:
        target = a.make_reference.resolve()
        target.parent.mkdir(parents=True, exist_ok=True)
        sc = Sidecar(a.sidecar, target.with_suffix(".log"))
        sc.request("load", {})
        r = sc.request("synthesize", {"chunks": [lines[0]], "outPath": str(target), **SETTINGS})
        sc.request("shutdown", {})
        sc.p.wait(timeout=30)
        print(f"reference written, {r['durationSec']}s")
        return
    if not a.label or not a.reference or not a.reference.is_file():
        raise SystemExit("--label and an existing --reference are needed")

    long_line = ""
    for t in texts["km"]:
        if len(long_line) + len(t) + 1 <= 120:
            long_line = f"{long_line} {t}".strip()
    warm_up, lines = lines[0], lines[1 : a.lines + 1] + ([] if a.no_long else [long_line])
    out = HERE / "audio" / a.label
    out.mkdir(parents=True, exist_ok=True)
    result = {"label": a.label, "date": time.strftime("%Y-%m-%d"), "machine": platform.machine(), "macos": platform.mac_ver()[0],
              "env": {k: v for k, v in os.environ.items() if k.startswith("MS_VOXCPM_") and not k.endswith(("_PYTHON", "_HOME", "_DIR"))},
              "settings": {k: v for k, v in SETTINGS.items() if k != "style"}, "swapBeforeMb": swap_used_mb()}

    sc = Sidecar(a.sidecar, out / "sidecar.log")
    t = time.monotonic()
    loaded = sc.request("load", {})
    result["loadSec"] = round(time.monotonic() - t, 1)
    result["device"], result["dtype"] = loaded["device"], loaded.get("dtype")
    result["afterLoad"] = {**footprint_mb(sc.p.pid), **process_use(sc.p.pid)}

    reference = a.reference.resolve()
    result["referenceSha256"] = hashlib.sha256(reference.read_bytes()).hexdigest()

    def speak(text: str, wav: Path) -> dict:
        t = time.monotonic()
        r = sc.request("synthesize", {"chunks": [text], "outPath": str(wav), "referenceWav": str(reference), **SETTINGS})
        wall = time.monotonic() - t
        return {"chars": len(text), "wallSec": round(wall, 2), "audioSec": r["durationSec"], "rtf": round(wall / r["durationSec"], 2),
                "sha256": hashlib.sha256(wav.read_bytes()).hexdigest(), **({"metrics": r["metrics"]} if "metrics" in r else {})}

    result["warmUp"] = speak(warm_up, out / "warm-up.wav")
    rows = []
    for i, text in enumerate(lines):
        row = speak(text, out / f"line-{i:02d}.wav")
        rows.append(row)
        print(f"{a.label} {i:>2} audio {row['audioSec']:6.2f}s  took {row['wallSec']:7.2f}s  RTF {row['rtf']}", flush=True)

    result["lines"] = rows
    result["afterLines"] = {**footprint_mb(sc.p.pid), **process_use(sc.p.pid)}
    if a.idle_check:
        time.sleep(a.idle_check)
        result["afterIdle"] = {"seconds": a.idle_check, **footprint_mb(sc.p.pid)}
    result["swapAfterMb"] = swap_used_mb()
    audio, wall = sum(r["audioSec"] for r in rows), sum(r["wallSec"] for r in rows)
    result["total"] = {"lines": len(rows), "audioSec": round(audio, 2), "wallSec": round(wall, 2), "rtf": round(wall / audio, 2)}
    sc.request("shutdown", {})
    sc.p.wait(timeout=30)
    # voxcpm prints this for every retried take; the original sidecar reports no retry count of its own.
    result["badcaseRetries"] = (out / "sidecar.log").read_text(errors="replace").count("Badcase detected")
    (HERE / "results").mkdir(exist_ok=True)
    (HERE / "results" / f"speed-{a.label}.json").write_text(json.dumps(result, indent=1) + "\n", encoding="utf-8")
    print(f"{a.label}: load {result['loadSec']}s, RTF {result['total']['rtf']}, peak {result['afterLines'].get('peakFootprintMb')} MB", flush=True)


if __name__ == "__main__":
    main()
