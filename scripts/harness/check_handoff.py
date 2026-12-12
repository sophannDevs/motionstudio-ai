#!/usr/bin/env python3
"""Compare a session handoff with the real repository state before resuming work (read-only).

A handoff (templates/reports/HANDOFF.md) starts with front matter: task, branch, commit,
task_status. This script reports every difference from the repository and from the task
record. A difference is not an error to hide: the next session must list it and ask.

Usage:  python3 scripts/harness/check_handoff.py [--root DIR] HANDOFF
Exit:   0 handoff matches the repository; 1 differences found; 2 unreadable.
"""
import argparse
import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import _common as c  # noqa: E402


def git(root, *a):
    p = subprocess.run(["git"] + list(a), cwd=str(root), capture_output=True, text=True)
    return p.returncode, p.stdout.strip()


def compare(handoff, root):
    meta, _ = c.parse_record(handoff)
    diffs = []
    for k in ("task", "branch", "commit", "task_status"):
        if not meta.get(k):
            diffs.append("handoff front matter lacks '%s'" % k)
    if diffs:
        return diffs
    code, branch = git(root, "branch", "--show-current")
    if code != 0:
        return ["not a git repository: cannot verify the handoff"]
    if branch != meta["branch"]:
        diffs.append("branch is %r, handoff says %r" % (branch, meta["branch"]))
    code, head = git(root, "rev-parse", "--short", "HEAD")
    if head != meta["commit"]:
        anc, _ = git(root, "merge-base", "--is-ancestor", meta["commit"], "HEAD")
        diffs.append("HEAD is %s, handoff says %s (%s)" % (
            head, meta["commit"],
            "handoff commit is an ancestor: new commits since" if anc == 0 else "handoff commit is not in this history"))
    rec = Path(root) / "docs/05-development/tasks" / (meta["task"] + ".md")
    if not rec.exists():
        diffs.append("task record %s does not exist" % rec.name)
    else:
        status = c.parse_record(rec)[0].get("status")
        if status != meta["task_status"]:
            diffs.append("task record status is %s, handoff says %s" % (status, meta["task_status"]))
    return diffs


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--root", default=str(Path(__file__).resolve().parents[2]))
    ap.add_argument("handoff")
    args = ap.parse_args(argv)
    try:
        diffs = compare(args.handoff, args.root)
    except (OSError, ValueError) as e:
        print("UNREADABLE %s: %s" % (args.handoff, e), file=sys.stderr)
        return 2
    for d in diffs:
        print("DIFF " + d, file=sys.stderr)
    if not diffs:
        print("ok   handoff matches the repository")
    return 1 if diffs else 0


if __name__ == "__main__":
    sys.exit(main())
