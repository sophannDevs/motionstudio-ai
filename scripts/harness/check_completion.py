#!/usr/bin/env python3
"""Decide whether a task may move to READY_FOR_APPROVAL or COMPLETED (Gate 7). Read-only.

Evidence file: JSON at <evidence-dir>/<TASK-ID>.json (default docs/05-development/evidence/).
Rules:
  - every mandatory gate for the task type is PASS, or NOT_APPLICABLE with a reason;
  - FAIL, BLOCKED, NOT_RUN or a missing gate always stops completion;
  - a PASS needs either commands that all exited 0, or a named review with a summary;
  - the evidence names the task, a git reference and the environment, and holds no absolute local paths;
  - COMPLETED additionally needs `completion_approval` in the task record (who and when).

Usage:  python3 scripts/harness/check_completion.py [--root DIR] [--target READY_FOR_APPROVAL|COMPLETED] RECORD
Exit:   0 allowed; 1 not allowed (reasons on stderr); 2 unreadable input.
"""
import argparse
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import _common as c  # noqa: E402

EVIDENCE_DIR = "docs/05-development/evidence"


def check(record, root, target="COMPLETED"):
    errors = []
    meta, _ = c.parse_record(record)
    tid, ttype = meta.get("id", "?"), meta.get("type", "?")
    if ttype not in c.MANDATORY_GATES:
        return ["unknown task type %r" % ttype]
    ev_path = Path(root) / EVIDENCE_DIR / (tid + ".json")
    if not ev_path.exists():
        return ["no evidence file at %s/%s.json; run run_gates.py --write first" % (EVIDENCE_DIR, tid)]
    try:
        ev = json.loads(ev_path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as e:
        return ["evidence file is not valid JSON: %s" % e]
    if ev.get("task") != tid:
        errors.append("evidence names task %r, record is %s" % (ev.get("task"), tid))
    for k in ("date", "environment", "git", "commands", "gates"):
        if not ev.get(k):
            errors.append("evidence field '%s' is missing or empty" % k)
    if ABS(ev_path.read_text(encoding="utf-8")):
        errors.append("evidence contains an absolute local path (repository is public); remove it")
    cmds = ev.get("commands") or []
    gates = ev.get("gates") or {}
    for g in c.MANDATORY_GATES[ttype]:
        e = gates.get(g)
        if e is None:
            errors.append("gate %s has no result" % g)
            continue
        st = e.get("status")
        if st not in c.GATE_STATUSES:
            errors.append("gate %s has invalid status %r" % (g, st))
        elif st == "NOT_APPLICABLE":
            if not str(e.get("reason", "")).strip():
                errors.append("gate %s is NOT_APPLICABLE without a reason" % g)
        elif st != "PASS":
            errors.append("gate %s is %s; it must be PASS before completion" % (g, st))
        else:
            ids = e.get("commands") or []
            review = e.get("review") or {}
            if not ids and not (review.get("by") and review.get("summary")):
                errors.append("gate %s is PASS without commands or a named review" % g)
            for i in ids:
                if not isinstance(i, int) or i < 0 or i >= len(cmds):
                    errors.append("gate %s cites command %r that is not in the evidence" % (g, i))
                elif cmds[i].get("exit_code") != 0:
                    errors.append("gate %s is PASS but command %d exited %s" % (g, i, cmds[i].get("exit_code")))
    if target == "COMPLETED" and not str(meta.get("completion_approval", "")).strip():
        errors.append("no completion_approval (who, date) in the task record")
    return errors


def ABS(text):
    return bool(c.ABS_PATH_RE.search(text))


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--root", default=str(Path(__file__).resolve().parents[2]))
    ap.add_argument("--target", default="COMPLETED", choices=["READY_FOR_APPROVAL", "COMPLETED"])
    ap.add_argument("record")
    args = ap.parse_args(argv)
    try:
        errs = check(args.record, args.root, args.target)
    except (OSError, ValueError) as e:
        print("UNREADABLE %s: %s" % (args.record, e), file=sys.stderr)
        return 2
    for e in errs:
        print("BLOCKED " + e, file=sys.stderr)
    if errs:
        print("Gate 7: NOT ready for %s" % args.target, file=sys.stderr)
        return 1
    print("Gate 7: ready for %s" % args.target)
    return 0


if __name__ == "__main__":
    sys.exit(main())
