"""Vision sidecar over stdio: JSON-RPC 2.0, one message per line (API_SPEC §3.2-3.3).
stdout belongs to the protocol: a private copy of fd 1 carries messages, and fd 1 itself
(Python print, C printf, native libraries) is pointed at stderr before anything else is imported."""
import os, sys

_proto = os.fdopen(os.dup(1), "wb", buffering=0)
os.dup2(2, 1)
sys.stdout = sys.stderr

import json, threading, time  # noqa: E402

from core import CONTRACT, E, Core, RpcError  # noqa: E402

MAX_LINE = 1_048_576
_wlock = threading.Lock()
HANG = threading.Event()


def send(msg):
    data = json.dumps(msg, ensure_ascii=False, separators=(",", ":")).encode() + b"\n"
    with _wlock: _proto.write(data)


def notify(method, params): send({"jsonrpc": "2.0", "method": method, "params": params})


core = Core(notify)


def handle(line: bytes):
    try:
        msg = json.loads(line)
    except Exception:  # noqa: BLE001
        return send({"jsonrpc": "2.0", "id": None, "error": {"code": E["PARSE"], "message": "parse error"}})
    if not isinstance(msg, dict) or msg.get("jsonrpc") != "2.0" or not isinstance(msg.get("method"), str):
        return send({"jsonrpc": "2.0", "id": None, "error": {"code": E["INVALID"], "message": "invalid request (batches are not supported)"}})
    mid, method = msg.get("id"), msg["method"]
    if method == "test.hang":  # fault injection: stop reading and answering
        if mid is not None: send({"jsonrpc": "2.0", "id": mid, "result": {}})
        while True: time.sleep(3600)
    try:
        result = core.call(method, msg.get("params", {}))
        if mid is not None: send({"jsonrpc": "2.0", "id": mid, "result": result})
    except RpcError as e:
        if mid is not None: send({"jsonrpc": "2.0", "id": mid, "error": {"code": e.code, "message": str(e)}})
    except Exception as e:  # noqa: BLE001
        if mid is not None: send({"jsonrpc": "2.0", "id": mid, "error": {"code": E["INTERNAL"], "message": f"{type(e).__name__}"}})
    if method == "shutdown":
        core.stop_children(); os._exit(0)


def main():
    notify("ready", {"contractVersion": CONTRACT, "name": "vision", "version": "0.0.1-te06"})
    stdin = sys.stdin.buffer
    while True:
        line = stdin.readline(MAX_LINE + 1)
        if not line:  # parent gone or pipe closed
            core.stop_children(); os._exit(0)
        if len(line) > MAX_LINE and not line.endswith(b"\n"):
            sys.stderr.write("protocol error: line over 1 MB\n"); core.stop_children(); os._exit(2)
        if line.strip(): handle(line)


if __name__ == "__main__":
    main()
