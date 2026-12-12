"""TE-13 runner: Rhubarb Lip Sync 1.14.0 on the TE-05 takes. Standard library only.
Writes results/te-13-2026-12-12.json (relative names only); raw cue files go to out/ (ignored)."""
import json, subprocess, sys, time, wave
from collections import Counter
from pathlib import Path

HERE = Path(__file__).resolve().parent
EXP = HERE.parent
RHUBARB = HERE / "bin/Rhubarb-Lip-Sync-1.14.0-macOS/rhubarb"
AUDIO = EXP / "voice/audio"
LINES = json.loads((EXP / "voice/lines.json").read_text(encoding="utf-8"))
OUT = HERE / "out"; OUT.mkdir(exist_ok=True)
MAP = {"X": "rest", "A": "MBP", "B": "E", "C": "E", "D": "AI", "E": "O", "F": "U", "G": "FV", "H": "AI"}  # CHARACTER_ENGINE §5.2
FRAME = 1 / 30


def duration(p):
    with wave.open(str(p)) as w: return w.getnframes() / w.getframerate()


def rhubarb(wav, text, recogniser, out):
    dialog = OUT / (out.stem + ".txt"); dialog.write_text(text, encoding="utf-8")
    if out.exists(): out.unlink()
    t = time.perf_counter()
    p = subprocess.run([str(RHUBARB), "-q", "-f", "json", "-r", recogniser, "-d", str(dialog), "-o", str(out), str(wav)],
                       capture_output=True, text=True)
    wall = time.perf_counter() - t
    dialog.unlink()
    err = p.stderr.replace(str(OUT), "out").replace(str(EXP), "experiments").strip()  # no local paths in results
    return p.returncode, err[-300:], wall


def check(doc, dur):
    reasons = []
    cues = doc.get("mouthCues") or []
    if not cues: reasons.append("no cues")
    prev_end = 0.0
    for c in cues:
        if set(c) != {"start", "end", "value"}: reasons.append(f"cue fields {sorted(c)}"); break
        if not c["start"] < c["end"]: reasons.append("start >= end"); break
        if c["value"] not in MAP: reasons.append(f"value {c['value']}"); break
        if abs(c["start"] - prev_end) > 1e-6: reasons.append(f"gap or overlap at {c['start']}"); break
        prev_end = c["end"]
    if cues and abs(cues[0]["start"]) > 1e-6: reasons.append("does not start at 0")
    if cues and abs(cues[-1]["end"] - dur) > 0.001: reasons.append(f"ends at {cues[-1]['end']} not {dur:.3f}")
    return reasons


rows, fields = [], set()
jobs = [(f"voxcpm-mps-{lang}", lang) for lang in ("en", "km", "ko")] + [("piper-cpu-en", "en")]
for src, lang in jobs:
    rec = "pocketSphinx" if lang == "en" else "phonetic"
    for i in range(11):
        wav = AUDIO / f"{src}-{i + 1:02d}.wav"
        out = OUT / f"{src}-{i + 1:02d}.json"
        dur = duration(wav)
        code, err, wall = rhubarb(wav, LINES[lang][i], rec, out)
        row = {"source": src, "lang": lang, "line": i + 1, "recogniser": rec, "exit": code, "wallS": round(wall, 3),
               "audioS": round(dur, 3), "rtf": round(wall / dur, 3)}
        if code == 0 and out.exists():
            doc = json.loads(out.read_text())
            fields.add(json.dumps({k: sorted(v) if isinstance(v, dict) else type(v).__name__ for k, v in doc.items()}, sort_keys=True))
            row["reasons"] = check(doc, dur)
            row["valid"] = not row["reasons"]
            row["cues"] = [[c["start"], c["end"], c["value"]] for c in doc["mouthCues"]]
        else:
            row["valid"] = False; row["reasons"] = [f"exit {code}: {err}"]
        rows.append(row)
        print(src, i + 1, code, f"{wall:.2f}s", row["valid"], row["reasons"][:1], file=sys.stderr, flush=True)

# determinism: the first 3 English VoxCPM2 takes again
det = []
for i in range(3):
    wav = AUDIO / f"voxcpm-mps-en-{i + 1:02d}.wav"; out = OUT / f"repeat-en-{i + 1:02d}.json"
    rhubarb(wav, LINES["en"][i], "pocketSphinx", out)
    a = (OUT / f"voxcpm-mps-en-{i + 1:02d}.json").read_text(); b = out.read_text()
    det.append({"line": i + 1, "identicalCues": json.loads(a)["mouthCues"] == json.loads(b)["mouthCues"]})

# errors
bad = OUT / "not-audio.wav"; bad.write_text("this is not a WAV file\n")
ogg = OUT / "not-audio.ogg"; ogg.write_text("this is not an Ogg file\n")
errors = {}
for name, path in (("missingFile", OUT / "does-not-exist.wav"), ("textNamedWav", bad), ("textNamedOgg", ogg)):
    out = OUT / f"err-{name}.json"
    code, err, _ = rhubarb(path, "hello", "pocketSphinx", out)
    errors[name] = {"exit": code, "message": err.replace(str(OUT), "out").replace(str(HERE), "."), "outputWritten": out.exists()}

valid = [r for r in rows if r["valid"]]
shapes = Counter(c[2] for r in valid for c in r["cues"])
mapped = Counter(MAP[c[2]] for r in valid for c in r["cues"])
ncues = sum(shapes.values())
short = sum(1 for r in valid for c in r["cues"] if c[1] - c[0] < FRAME - 1e-9)


def group(key):
    out = {}
    for k in sorted({key(r) for r in rows}):
        rs = [r for r in rows if key(r) == k]
        rt = sorted(r["rtf"] for r in rs); wl = sorted(r["wallS"] for r in rs)
        out[k] = {"runs": len(rs), "valid": sum(r["valid"] for r in rs), "wallS": {"median": wl[len(wl) // 2], "max": wl[-1]},
                  "rtf": {"median": rt[len(rt) // 2], "max": rt[-1]}}
    return out


res = {
    "tool": "Rhubarb Lip Sync 1.14.0 (macOS x86_64 under Rosetta 2)", "machine": "macOS arm64, Apple M3 Pro, 18 GiB",
    "version": subprocess.run([str(RHUBARB), "--version"], capture_output=True, text=True).stdout.strip(),
    "outputShapes": sorted(fields), "byGroup": group(lambda r: f"{r['source']}/{r['recogniser']}"),
    "determinism": det, "errors": errors,
    "mapping": {"cues": ncues, "rhubarbShapes": dict(sorted(shapes.items())), "designShapes": dict(sorted(mapped.items())),
                "judgementCallsCandH": shapes["C"] + shapes["H"]},
    "shortCues": {"underOneFrameAt30fps": short, "share": round(short / max(1, ncues), 4)},
    "rows": rows,
}
(HERE / "results").mkdir(exist_ok=True)
(HERE / "results/te-13-2026-12-12.json").write_text(json.dumps(res, indent=1) + "\n")
print(json.dumps({k: res[k] for k in ("version", "outputShapes", "byGroup", "determinism", "errors", "mapping", "shortCues")}, indent=1))
