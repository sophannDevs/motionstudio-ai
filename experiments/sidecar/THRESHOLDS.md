# TE-06 thresholds (written before any sidecar code ran, 2026-12-12)

**Machine:** macOS arm64, Apple M3 Pro, 18 GiB; neither POC_PLAN tier (B-05, B-06). Windows process-tree handling (API_SPEC §2.2) is NOT RUN.

**Software (owner approvals 2026-12-12):** Python 3.13.15 (uv); `requirements.lock.txt`: FastAPI 0.167.0, uvicorn 0.56.0, ONNX Runtime 1.32.0 with `CPUExecutionProvider` only. Electron 45.7.0 main process as the supervisor.

**Models (evaluation only, not for redistribution; no documented weights licence):** `u2net.onnx` (175,997,641 bytes, SHA-256 `8d10d2f3…b491`, MD5 matches rembg's source) and `u2netp.onnx` (4,574,861 bytes, SHA-256 `309c8469…ddd8`), from rembg's release `v0.0.0`.

**Contract:** API_SPEC §3 (DEC-020, PROPOSED): JSON-RPC 2.0, one message per line on stdin/stdout, methods API-20 to API-25, notifications API-30 to API-34, error codes §3.6, output checks §3.7. Images are read and written with a small standard-library PNG codec (no imaging package is approved).

| Check | Workload | Threshold | Source |
|---|---|---|---|
| Ready | spawn to `ready`, 5 cold starts | every start under 30 s; times recorded (median, max) | API_SPEC §3.4 |
| Hello and models | `hello`, `models.load` per model | correct result shape; load time recorded | API-20, API-24 |
| Background removal | `vision.removeBackground` on the synthetic set, both models | every job ends in `job.result`; main's §3.7 checks pass (schema, inside `outputDir`, nothing else written, size cap, SHA-256, PNG decodes in Electron); time per image recorded | API-21, §3.7, CHAR-05 |
| Mask quality | synthetic images with a known figure mask | recorded only: IoU per image and model. The CHAR-05 gate is the owner's rating of a 20-image character set, not run here | MVP_SCOPE CHAR-05 |
| Cancel | a long job cancelled mid-run, 10 times | ends with `job.error` code 1100 within the 5 s grace; sidecar still answers `health.ping` | API-22, §3.4 |
| Cancel ignored | a job that ignores cancel | the supervisor ends the whole process tree (child and a grandchild) at the 5 s grace; no process left | §2.2, §3.4 |
| Crash and restart | the sidecar exits during a job | the task fails with an error; restarts follow 1 s, 5 s, 30 s; a fourth crash within 10 minutes disables the family | §3.4 |
| Hang | the sidecar stops answering | detected after 3 missed 5 s pings (time recorded); process tree ended | §3.4 |
| stdout pollution | Python `print`, a C-level write to file descriptor 1, and ONNX Runtime logging during a job | 0 corrupt protocol lines in main | §3.3 |
| Framing | a 1 MB+ line; a non-JSON line; a batch | line over 1 MB is a protocol error and the sidecar is restarted; invalid JSON answered with −32700; batch refused | §3.2, §3.3 |
| Parent dies | the supervisor process is killed with SIGKILL | the sidecar exits on its own (stdin closed); time recorded | TECH_STACK §6.1 |
| HTTP variant (FastAPI) | the same methods on `127.0.0.1` with a random port and a per-launch token | refuses: no token, wrong token, any `Origin` header, a non-loopback `Host`; listens on loopback only; ready time, ping latency, cancel time and parent-death behaviour recorded for comparison | API_SPEC §3.1, TR-07 |
| Size | the Python environment and the models on disk | recorded (an installer is not built: no packager is approved) | TE-06 brief |
