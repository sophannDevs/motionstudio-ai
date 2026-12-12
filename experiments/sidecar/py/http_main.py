"""Vision sidecar over loopback HTTP (FastAPI + uvicorn), for comparison with stdio (API_SPEC §3.1, TR-07).
- Binds 127.0.0.1 on a port chosen by the OS; reports it in one 'ready' line on stdout.
- The per-launch token arrives as the first stdin line (not argv or env, which other local processes can read).
- Every request needs 'Authorization: Bearer <token>', a Host of exactly 127.0.0.1:<port>, and no Origin header.
- stdin stays open: EOF means the parent is gone, and the process exits."""
import os, sys

_proto = os.fdopen(os.dup(1), "wb", buffering=0)
os.dup2(2, 1)
sys.stdout = sys.stderr

import asyncio, hmac, json, socket, threading, time  # noqa: E402

import uvicorn  # noqa: E402
from fastapi import FastAPI, Request  # noqa: E402
from fastapi.responses import JSONResponse  # noqa: E402

from core import CONTRACT, E, Core, RpcError  # noqa: E402

TOKEN = sys.stdin.buffer.readline().strip().decode()
events, ev_lock, ev_cond = [], threading.Lock(), threading.Condition()


def notify(method, params):
    with ev_cond:
        events.append({"seq": len(events), "method": method, "params": params}); ev_cond.notify_all()


core = Core(notify)
sock = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
sock.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
sock.bind(("127.0.0.1", 0))
PORT = sock.getsockname()[1]
sock.listen(64)  # connections queue from here, so 'ready' is never early
app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)


@app.middleware("http")
async def guard(request: Request, call_next):
    if request.headers.get("host") != f"127.0.0.1:{PORT}": return JSONResponse({"error": "host"}, 421)
    if "origin" in request.headers: return JSONResponse({"error": "origin"}, 403)
    auth = request.headers.get("authorization", "")
    if not (auth.startswith("Bearer ") and hmac.compare_digest(auth[7:].encode(), TOKEN.encode())):
        return JSONResponse({"error": "token"}, 401)
    return await call_next(request)


@app.post("/rpc")
def rpc(msg: dict):
    mid, method = msg.get("id"), msg.get("method")
    if msg.get("jsonrpc") != "2.0" or not isinstance(method, str):
        return {"jsonrpc": "2.0", "id": None, "error": {"code": E["INVALID"], "message": "invalid request"}}
    try:
        res = {"jsonrpc": "2.0", "id": mid, "result": core.call(method, msg.get("params", {}))}
    except RpcError as e:
        res = {"jsonrpc": "2.0", "id": mid, "error": {"code": e.code, "message": str(e)}}
    if method == "shutdown":
        threading.Timer(0.05, lambda: (core.stop_children(), os._exit(0))).start()
    return res


@app.get("/events")
def get_events(after: int = -1, wait: float = 1.0):
    with ev_cond:
        ev_cond.wait_for(lambda: len(events) > after + 1, timeout=min(wait, 5.0))
        return events[after + 1:]


def watch_stdin():
    while sys.stdin.buffer.readline(): pass
    core.stop_children(); os._exit(0)


if __name__ == "__main__":
    threading.Thread(target=watch_stdin, daemon=True).start()
    _proto.write(json.dumps({"jsonrpc": "2.0", "method": "ready",
                             "params": {"contractVersion": CONTRACT, "name": "vision-http", "version": "0.0.1-te06", "port": PORT}}).encode() + b"\n")
    uvicorn.Server(uvicorn.Config(app, log_level="warning", access_log=False, lifespan="off")).run(sockets=[sock])
