# TE-06: sidecar process and interface (brief experiment: TR-06, TR-07, DEC-009, DEC-020)

**Status: PARTIAL_PASS (macOS part).** Every check in `THRESHOLDS.md` (written before the sidecar code ran) passes. Not run: Windows process-tree handling (API_SPEC §2.2), an installer (no packager is approved), and the CHAR-05 quality gate (the owner's rating of a 20-image character set).

**Machine:** macOS arm64, Apple M3 Pro, 18 GiB; neither POC_PLAN tier (B-05, B-06).

**Software:** Electron 45.7.0 main process as supervisor (`harness/`); Python 3.13.15 (uv) with `requirements.lock.txt` (FastAPI 0.167.0, uvicorn 0.56.0, ONNX Runtime 1.32.0, `CPUExecutionProvider` only); a standard-library PNG codec (`py/pngio.py`, no imaging package).

**Models, evaluation only, not for redistribution:** `u2net.onnx` (175,997,641 bytes) and `u2netp.onnx` (4,574,861 bytes) from rembg's release `v0.0.0`; SHA-256 in `THRESHOLDS.md`. No source documents a licence for these weights; the training data (DUTS) is "all rights reserved". See DEPENDENCIES.

## Run

```
cd experiments/sidecar
uv venv --python 3.13 .venv-vision && uv pip install --python .venv-vision/bin/python -r requirements.lock.txt
# models/u2net.onnx and models/u2netp.onnx from https://github.com/danielgatis/rembg/releases/tag/v0.0.0 (check SHA-256)
.venv-vision/bin/python py/make_images.py out/images
cd .. && node node_modules/electron/cli.js sidecar/harness/main.mjs
```

The run takes about 2 minutes (the 30 s restart backoff and the 20 s hang detection dominate) and writes `results/te-06-2026-12-12.json`.

## Results (stdio JSON-RPC, the proposed DEC-020 transport)

| Check | Threshold | Result |
|---|---|---|
| Ready | under 30 s | spawn to `ready` median 48 ms, max 62 ms (5 starts; models load lazily). `hello` under 1 ms; clean `shutdown` under 2 ms |
| Model load | recorded | u2net 63 ms, u2netp 18 ms |
| Background removal | every job verified by main (§3.7) | 16 of 16 (8 images × 2 models). Job time median/max: u2net 430 / 529 ms, u2netp 187 / 264 ms (1024 × 768, CPU). Negative controls: a `..` path, an absolute path, a wrong hash, an unlisted file and a non-PNG file were all refused |
| Mask quality | recorded only | IoU per image, u2net: 0.93, 0.94, 0.97, **0.19**, 0.94, **0.25**, 0.93, 0.94; u2netp: 0.99, 0.94, 0.93, **0.19**, 0.97, 0.93, 0.99, 0.94 |
| Cancel | `job.error` 1100 within 5 s; sidecar still answers | 10 of 10; median 21 ms, max 26 ms |
| Cancel ignored | tree ended at the grace | ended at 5,002 ms; the sidecar and its grandchild are both gone |
| Crash and restart | backoff 1 s, 5 s, 30 s; fourth crash disables | each crash failed its task with `E_UNAVAILABLE`; restarts after 1,002, 5,001 and 30,001 ms; the fourth crash disabled the family and further starts were refused |
| One job per sidecar (added after the thresholds) | a second `job.start` while busy is refused | refused with 1002 `BUSY` |
| Hang | 3 missed 5 s pings | detected after 20.0 s; process tree ended |
| stdout pollution | 0 corrupt protocol lines | 0, while Python `print`, a C `printf`, a raw write to file descriptor 1 and ONNX Runtime verbose logging (766 stderr lines) all ran during a job and all reached stderr |
| Framing | | invalid JSON → −32700; batch → −32600; an inbound line over 1 MB made the sidecar exit (code 2); an outbound line over 1 MB was detected by main, which ended the process |
| Parent dies | sidecar exits on its own | stdio 11 ms; HTTP 12 ms (both watch stdin for end-of-file) |
| Size | recorded | Python environment 128 MB on disk; models 176 MB and 4.6 MB |

## HTTP comparison (FastAPI + uvicorn on loopback)

| | stdio | HTTP |
|---|---|---|
| Ready | median 48 ms | 157 ms (FastAPI and uvicorn import) |
| `health.ping` round trip, 100 calls | median under 0.1 ms, max 0.1 ms | median 0.5 ms, max 0.9 ms |
| Cancel to `job.error` 1100 | median 21 ms | 23 ms (through polling `/events`) |
| Same image and model | — | identical mask (same SHA-256) |
| Refusals | no port to refuse | no token 401, wrong token 401, any `Origin` 403, foreign `Host` 421; the machine's LAN address refused the connection (loopback only) |
| Parent death | stdin end-of-file | needs the same stdin pipe kept open; without it nothing tells the server its parent is gone (not tested) |

## Findings

1. **stdio meets every rule in API_SPEC §3.4 on macOS** and needs no port, token or Origin and Host checks. HTTP works with those checks, but adds a dependency (uvicorn), a slower start and polling for notifications, and still needs a stdin pipe to end with its parent. This supports DEC-020 (stdio); the decision stays PROPOSED until the owner accepts it.
2. **Protecting stdout must happen at file-descriptor level.** Redirecting `sys.stdout` alone would not stop C libraries: the sidecar duplicates fd 1 for the protocol and points fd 1 at stderr before importing anything (`py/stdio_main.py`). ONNX Runtime verbose logging produced 766 stderr lines with no protocol damage.
3. **A tail-limited stderr log hides early lines.** The first run kept only the last 400 stderr lines and lost the noise markers under ONNX Runtime's output; the log design (API_SPEC §3.3: "rate-limited and redacted") should keep the first lines of a job as well as the last.
4. **Hang detection takes 20 s, not 15 s,** with a 5 s ping interval and a 5 s ping timeout: the first ping after a hang can be up to one interval away.
5. **The restart rule is ambiguous.** API_SPEC §3.4 lists three backoffs (1 s, 5 s, 30 s) but says "after 3 crashes in 10 minutes the family is disabled". This run used all three backoffs and disabled on the fourth crash, as `THRESHOLDS.md` declared; the specification should say which is meant.
6. **Mask quality varies sharply with the background.** On the striped background both models scored IoU 0.19, and u2net scored 0.25 on the blotched one where u2netp scored 0.93. The synthetic set is a technical fixture, not character art; the CHAR-05 gate still needs the owner's 20-image rating.
7. **The ONNX Runtime wheel includes Azure and CoreML providers.** The sidecar names `CPUExecutionProvider` explicitly, as approved; production should do the same.

## Not covered

- Windows (process tree with job objects or `taskkill /T`), Linux, and the two tiers.
- An installer and its size; code signing; launching from inside a packaged app (ASAR rules, API_SPEC §2.2).
- The CHAR-05 rating on real character images; the mask editor; GPU providers.
- From POC_PLAN §4.6: model downloads (resume, changed byte, low disk, removal), how runtimes are installed (PQ-17), voice batches stopping cleanly, and Python 3.14. `Content-Length` framing was not needed: line framing did not break (API_SPEC Q-02).
- Idle shutdown after 10 minutes, model unload under memory pressure (TE-12), and log redaction.
