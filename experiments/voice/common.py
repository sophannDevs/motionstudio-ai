"""Shared helpers for the TE-05 runners: fixture, audio checks, memory, output."""
import json, math, os, resource, sys
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
AUDIO = HERE / "audio"
RESULTS = HERE / "results"
LINES = json.loads((HERE / "lines.json").read_text(encoding="utf-8"))


def check(wav: np.ndarray, sr: int, expected_sr: int) -> dict:
    """The technical checks of THRESHOLDS.md for one take."""
    x = np.asarray(wav, dtype=np.float64).reshape(-1)
    dur = len(x) / sr if sr else 0.0
    finite = bool(np.all(np.isfinite(x)))
    peak = float(np.max(np.abs(x))) if len(x) and finite else 0.0
    peak_db = 20 * math.log10(peak) if peak > 0 else -math.inf
    clipped = float(np.mean(np.abs(x) >= 0.999)) if len(x) else 0.0
    reasons = []
    if sr != expected_sr: reasons.append(f"sample rate {sr}, expected {expected_sr}")
    if not finite: reasons.append("NaN or infinite samples")
    if not 0.5 <= dur <= 20: reasons.append(f"duration {dur:.2f} s outside 0.5–20 s")
    if peak_db <= -40: reasons.append(f"peak {peak_db:.1f} dBFS not above −40")
    if clipped >= 0.01: reasons.append(f"{clipped:.2%} samples clipped")
    return {"sr": sr, "durationS": round(dur, 3), "peakDbfs": round(peak_db, 2) if finite and peak > 0 else None,
            "clippedShare": round(clipped, 5), "ok": not reasons, "reasons": reasons}


def peak_rss_bytes() -> int:
    # macOS reports ru_maxrss in bytes
    return resource.getrusage(resource.RUSAGE_SELF).ru_maxrss


def compare(a: np.ndarray, b: np.ndarray) -> dict:
    a = np.asarray(a, dtype=np.float64).reshape(-1); b = np.asarray(b, dtype=np.float64).reshape(-1)
    if a.shape != b.shape:
        return {"identical": False, "sameLength": False, "lengths": [len(a), len(b)]}
    d = float(np.max(np.abs(a - b))) if len(a) else 0.0
    return {"identical": bool(np.array_equal(a, b)), "sameLength": True, "maxAbsDiff": d}


def summary(rows: list) -> dict:
    out = {}
    for key in sorted({r["group"] for r in rows}):
        rs = [r for r in rows if r["group"] == key and r.get("rtf") is not None]
        if not rs: continue
        rtf = sorted(r["rtf"] for r in rs); wall = sorted(r["wallS"] for r in rs)
        mid = lambda v: v[len(v) // 2] if len(v) % 2 else (v[len(v) // 2 - 1] + v[len(v) // 2]) / 2
        out[key] = {"lines": len(rs), "ok": sum(r["check"]["ok"] for r in rs),
                    "wallS": {"median": round(mid(wall), 3), "max": round(wall[-1], 3)},
                    "rtf": {"median": round(mid(rtf), 3), "max": round(rtf[-1], 3)}}
    return out


def write(name: str, data: dict) -> None:
    RESULTS.mkdir(exist_ok=True)
    (RESULTS / name).write_text(json.dumps(data, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"wrote results/{name}", file=sys.stderr)
