#!/usr/bin/env python3
"""Run the deterministic quality gates for one task record and report each result.

Computed here: G1 (task record), G3 (code tasks: type checks, import rules, unit and DOM tests,
build, as listed by app/scripts/check-all.mjs), G5 (sensitive files, design baseline), G6 (docs,
IDs, index).
Not computed here: G2 (needs a reviewer), G4 (needs a test for each criterion), G7
(check_completion.py). Those are NOT_RUN unless the record's type makes them NOT_APPLICABLE or a
reviewer already recorded them in the evidence file. A check that did not run is never reported as PASS.
A computed result is never replaced by a saved one.

Usage:  python3 scripts/harness/run_gates.py [--root DIR] [--write] RECORD
        --write saves docs/05-development/evidence/<ID>.json (existing review entries are kept).
Exit:   0 no computed gate failed or is blocked; 1 a gate FAILED or is BLOCKED; 2 unreadable record.
"""
import argparse
import json
import os
import platform
import re
import shutil
import subprocess
import sys
from datetime import date
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import _common as c  # noqa: E402
import validate_task  # noqa: E402

EVIDENCE_DIR = "docs/05-development/evidence"
SENSITIVE = re.compile(r"(^|/)(\.env(\..*)?|.*\.pem|.*\.key|id_rsa.*|.*\.pfx|\.credentials.*)$")
SENSITIVE_OK = re.compile(r"(^|/)\.env\.example$")
HERE = Path(__file__).resolve().parent


class Runner:
    def __init__(self, root):
        self.root = Path(root)
        self.commands = []

    def scrub(self, s):
        s = s.replace(str(self.root), "<repo>").replace(str(Path.home()), "<home>")
        return c.ABS_PATH_RE.sub("<path>/", s)

    def run(self, label, argv, cwd=None):
        """Run argv, record it, return its index. Missing executable -> exit_code None."""
        try:
            p = subprocess.run(argv, cwd=str(cwd or self.root), capture_output=True, text=True, timeout=300)
            code = p.returncode
            out = (p.stdout + p.stderr).strip().splitlines()
        except (OSError, subprocess.TimeoutExpired) as e:
            code, out = None, [type(e).__name__]
        self.commands.append({"cmd": label, "exit_code": code,
                              "summary": self.scrub(out[-1] if out else "")[:200]})
        return len(self.commands) - 1

    def script(self, label, rel, args=()):
        p = self.root / rel
        if not p.exists():
            self.commands.append({"cmd": label, "exit_code": None, "summary": "script missing: " + rel})
            return len(self.commands) - 1
        return self.run(label, [sys.executable, str(p)] + list(args))


def verdict(cmds, idx):
    codes = [cmds[i]["exit_code"] for i in idx]
    if any(x is None for x in codes):
        return "BLOCKED"
    return "PASS" if all(x == 0 for x in codes) else "FAIL"


def code_checks(r):
    """G3: run each app code check and record its exit code. Without the tools it is BLOCKED."""
    app = r.root / "app"
    node = shutil.which("node")

    def blocked(why):
        r.commands.append({"cmd": "check-all.mjs --list-code", "exit_code": None, "summary": why})
        return {"status": "BLOCKED", "method": why, "commands": [len(r.commands) - 1]}

    if not node:
        return blocked("node is not installed")
    if not (app / "scripts/check-all.mjs").exists():
        return blocked("app/scripts/check-all.mjs is missing")
    if not (app / "node_modules").is_dir():
        return blocked("app packages are not installed")
    try:
        listed = subprocess.run([node, "scripts/check-all.mjs", "--list-code"], cwd=str(app),
                                capture_output=True, text=True, timeout=60)
        checks = json.loads(listed.stdout) if listed.returncode == 0 else []
        ran = [r.run(name, [node] + args, cwd=app) for name, args in checks]
    except (OSError, subprocess.TimeoutExpired, ValueError, TypeError):
        ran = []
    if not ran:
        return blocked("the code checks could not be listed")
    return {"status": verdict(r.commands, ran), "commands": ran,
            "method": "type checks, import rules, unit and DOM tests, build; no format or general lint check exists"}


def git_ref(root):
    def g(*a):
        try:
            return subprocess.run(["git"] + list(a), cwd=str(root), capture_output=True, text=True).stdout.strip()
        except OSError:
            return ""
    return {"commit": g("rev-parse", "--short", "HEAD") or "unknown",
            "branch": g("branch", "--show-current") or "unknown",
            "working_tree": "dirty" if g("status", "--porcelain") else "clean"}


def run(root, record):
    meta, _ = c.parse_record(record)
    r = Runner(root)
    gates = {}
    # G1: task record validity (in-process: no subprocess needed, still recorded as a command)
    errs = validate_task.validate(record, root) if meta.get("status") != "COMPLETED" else []
    r.commands.append({"cmd": "validate_task.py <record>", "exit_code": 1 if errs else 0,
                       "summary": (errs[0] if errs else "record valid")[:200]})
    gates["G1"] = {"status": "FAIL" if errs else "PASS", "method": "scripts/harness/validate_task.py",
                   "commands": [len(r.commands) - 1], "findings": errs}
    # G5: sensitive files and design baseline
    tracked = subprocess.run(["git", "ls-files"], cwd=str(root), capture_output=True, text=True)
    g5 = []
    if tracked.returncode != 0:
        r.commands.append({"cmd": "git ls-files", "exit_code": None, "summary": "not a git repository"})
        g5.append(len(r.commands) - 1)
        sens = []
    else:
        sens = [f for f in tracked.stdout.splitlines() if SENSITIVE.search(f) and not SENSITIVE_OK.search(f)]
        r.commands.append({"cmd": "git ls-files | sensitive-name filter", "exit_code": 1 if sens else 0,
                           "summary": ("tracked sensitive file names: %d" % len(sens)) if sens else "none tracked"})
        g5.append(len(r.commands) - 1)
    tag = subprocess.run(["git", "rev-parse", "--verify", "-q", "design-v2-baseline"], cwd=str(root),
                         capture_output=True, text=True)
    if tag.returncode != 0:
        r.commands.append({"cmd": "git rev-parse design-v2-baseline", "exit_code": None,
                           "summary": "baseline tag not found"})
        g5.append(len(r.commands) - 1)
    else:
        st = subprocess.run(["git", "status", "--porcelain", "--", "design/prototype"], cwd=str(root),
                            capture_output=True, text=True)
        n = len(st.stdout.splitlines())
        r.commands.append({"cmd": "git status --porcelain -- design/prototype (untracked or modified)",
                           "exit_code": 1 if (st.returncode != 0 or n) else 0,
                           "summary": "%d changed or untracked paths" % n})
        g5.append(len(r.commands) - 1)
        g5.append(r.run("git diff --quiet design-v2-baseline -- design/prototype",
                        ["git", "diff", "--quiet", "design-v2-baseline", "--", "design/prototype"]))
    g5.append(r.script("verify_package.py --no-write", "design/tools/verify/verify_package.py", ["--no-write"]))
    gates["G5"] = {"status": verdict(r.commands, g5) if not sens else "FAIL",
                   "method": "tracked-file name filter; prototype diff vs baseline tag; verify_package.py",
                   "commands": g5, "findings": sens}
    # G6: documentation consistency and traceability
    g6 = [r.script("check_docs.py", "tools/docs/check_docs.py"),
          r.script("check_ids.py", "scripts/harness/check_ids.py", ["--root", str(root)]),
          r.script("check_index.py", "scripts/harness/check_index.py", ["--root", str(root)])]
    gates["G6"] = {"status": verdict(r.commands, g6),
                   "method": "tools/docs/check_docs.py; check_ids.py; check_index.py", "commands": g6}
    # G3/G4: only deferred for tasks that touch no application code
    if meta.get("type") in ("doc", "research"):
        for g, why in (("G3", "no application code in a %s task (Phase 6)" % meta["type"]),
                       ("G4", "no behaviour to test in a %s task; acceptance is by review of the document" % meta["type"])):
            gates[g] = {"status": "NOT_APPLICABLE", "reason": why}
    else:
        for g in ("G3", "G4"):
            gates[g] = {"status": "NOT_RUN", "reason": "not computed by run_gates.py"}
        if meta.get("type") == "code":
            gates["G3"] = code_checks(r)
    gates["G2"] = {"status": "NOT_RUN", "reason": "architecture compliance needs a reviewer"}
    gates["G7"] = {"status": "NOT_RUN", "reason": "computed by check_completion.py"}
    ev = {
        "task": meta["id"], "requirements": meta.get("requirements", []),
        "date": date.today().isoformat(),
        "environment": {"os": platform.system() + " " + platform.release(),
                        "python": platform.python_version(), "runner": "scripts/harness/run_gates.py"},
        "git": git_ref(root), "commands": r.commands, "gates": gates,
        "observed_note": "exit codes and summaries above are captured from the commands; "
                         "gate findings and reviews are interpretation",
    }
    return ev


def merge_reviews(ev, path):
    """Keep reviewer-supplied entries (anything with a review block, or G2/G3/G4 set by a human)."""
    if not path.exists():
        return ev
    try:
        old = json.loads(path.read_text(encoding="utf-8"))
    except json.JSONDecodeError:
        return ev
    old_commands = old.get("commands") or []
    for g, e in (old.get("gates") or {}).items():
        if g == "G3" and ev["gates"].get(g, {}).get("commands"):
            # Computed in this run: it wins. An earlier review is kept only as history.
            review = e.get("review") or e.get("previous_review")
            if review:
                ev["gates"][g]["previous_review"] = review
            continue
        if e.get("review") or (g in ("G2", "G3", "G4") and e.get("status") not in (None, "NOT_RUN")):
            if e.get("commands"):
                # Kept entries cite commands by position, so their commands come along.
                kept = []
                for i in e["commands"]:
                    if isinstance(i, int) and 0 <= i < len(old_commands):
                        ev["commands"].append(old_commands[i])
                        kept.append(len(ev["commands"]) - 1)
                    else:
                        kept.append(-1)  # was not in the old evidence: stays invalid
                e = dict(e, commands=kept)
            ev["gates"][g] = e
    for k in ("findings", "limitations", "files_changed", "agent_interpretation", "unverified"):
        if k in old:
            ev[k] = old[k]
    return ev


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--root", default=str(Path(__file__).resolve().parents[2]))
    ap.add_argument("--write", action="store_true")
    ap.add_argument("record")
    args = ap.parse_args(argv)
    try:
        ev = run(args.root, args.record)
    except (OSError, ValueError, KeyError) as e:
        print("UNREADABLE %s: %s" % (args.record, e), file=sys.stderr)
        return 2
    out = Path(args.root) / EVIDENCE_DIR / (ev["task"] + ".json")
    if args.write:
        ev = merge_reviews(ev, out)
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_text(json.dumps(ev, indent=2) + "\n", encoding="utf-8")
    for g in sorted(ev["gates"]):
        e = ev["gates"][g]
        print("%-3s %-15s %s" % (g, e["status"], e.get("reason", e.get("method", ""))[:90]))
    if args.write:
        print("evidence written: %s/%s.json" % (EVIDENCE_DIR, ev["task"]))
    bad = [g for g, e in ev["gates"].items() if e["status"] in ("FAIL", "BLOCKED")]
    for g in bad:
        for f in ev["gates"][g].get("findings", []):
            print("  %s: %s" % (g, f), file=sys.stderr)
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
