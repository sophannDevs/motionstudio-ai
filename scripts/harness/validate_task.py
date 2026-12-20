#!/usr/bin/env python3
"""Validate task records (read-only). Implements the checks of Gate 1 and the lifecycle rules.

Checks per record: required fields, valid type and status, a legal history of
transitions ending in the current status, required sections, acceptance criteria
(from READY on), requirement and dependency IDs that exist, dependencies done
before work starts, and (for COMPLETED) the completion rules in check_completion.py.

Usage:  python3 scripts/harness/validate_task.py [--root DIR] RECORD [RECORD ...]
Exit:   0 valid; 1 invalid; 2 unreadable record.
"""
import argparse
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import _common as c  # noqa: E402

REQUIRED = ["id", "title", "type", "status", "priority", "owner_role", "risk",
            "requirements", "dependencies", "history"]
SECTIONS = ["Scope", "Out of scope", "Acceptance criteria", "Verification commands"]
# Where each requirement-like ID must appear (exists = the ID text is present in the file).
REGISTRY_FILES = {
    "REQ": "design/docs/PRODUCTION_HANDOFF_REQUIREMENTS.md",
    "FR": "docs/01-product/PRD.md", "NFR": "docs/01-product/PRD.md",
    "TE": "docs/03-architecture/INITIAL_TECHNICAL_RISKS.md",
    "DEC": "docs/08-decisions/DECISION_LOG.md",
}
STARTED = {"IN_PROGRESS", "VERIFYING", "IN_REVIEW", "READY_FOR_APPROVAL", "COMPLETED"}


def id_exists(root, ident, cache):
    prefix = ident.split("-")[0]
    if prefix == "DEV":
        return ident in c.tasks_status(root)
    rel = REGISTRY_FILES.get(prefix)
    if rel is None:
        return None  # unknown prefix: cannot judge
    if rel not in cache:
        p = Path(root) / rel
        cache[rel] = p.read_text(encoding="utf-8") if p.exists() else None
    text = cache[rel]
    return None if text is None else re.search(r"\b%s\b" % re.escape(ident), text) is not None


def validate(path, root):
    errors = []
    meta, body = c.parse_record(path)
    for k in REQUIRED:
        if k not in meta:
            errors.append("missing front-matter field '%s'" % k)
    if errors:
        return errors
    tid, status, ttype = meta["id"], meta["status"], meta["type"]
    if not c.TASK_ID_RE.match(tid):
        errors.append("id %r must be DEV-nnn (an existing Phase 5 task) or HD-nn (harness demo)" % tid)
    elif tid.startswith("DEV-") and tid not in c.tasks_status(root):
        errors.append("%s is not in docs/05-development/TASKS.md; reuse a Phase 5 task ID" % tid)
    if ttype not in c.TASK_TYPES:
        errors.append("type %r not in %s" % (ttype, sorted(c.TASK_TYPES)))
    if status not in c.STATUSES:
        errors.append("status %r not in the lifecycle" % status)
        return errors
    # history
    try:
        hist = c.parse_history(meta["history"])
    except ValueError as e:
        return errors + [str(e)]
    if not hist:
        errors.append("history is empty; record at least 'DATE BACKLOG -> %s' or the first move" % status)
    else:
        prev = None
        for date, a, b in hist:
            if a not in c.STATUSES or b not in c.STATUSES:
                errors.append("history uses an unknown status: %s -> %s" % (a, b))
                continue
            if prev is not None and a != prev:
                errors.append("history is not continuous: %s ends in %s but next starts at %s" % (date, prev, a))
            ok = b in c.TRANSITIONS[a] or (a == "VERIFYING" and b == "READY_FOR_APPROVAL"
                                           and meta.get("risk") == "low")
            if not ok:
                errors.append("illegal transition %s -> %s on %s" % (a, b, date))
            prev = b
        if prev != status:
            errors.append("status %s does not match the last history entry (%s)" % (status, prev))
    # sections and acceptance criteria
    for s in SECTIONS:
        if c.section(body, s) is None:
            errors.append("missing section '## %s'" % s)
    if status not in ("BACKLOG", "CANCELLED") and not c.bullets(c.section(body, "Acceptance criteria")):
        errors.append("no acceptance criteria listed (Gate 1): add bullet items under '## Acceptance criteria'")
    if status not in ("BACKLOG", "CANCELLED") and not (meta["requirements"] or meta.get("features")):
        errors.append("no requirement or feature IDs (Gate 1)")
    # waivers (HD-02): a waived dependency skips only the "is Done" check below
    waived = meta.get("waived_dependencies", [])
    if not isinstance(waived, list):
        errors.append("waived_dependencies must be a list, for example [DEV-055]")
        waived = []
    for w in waived:
        if w not in meta["dependencies"]:
            errors.append("waived dependency %s is not in dependencies" % w)
    # referenced IDs exist
    cache = {}
    for ident in list(meta["requirements"]) + list(meta.get("features", [])) + list(meta["dependencies"]):
        found = id_exists(root, ident, cache)
        if found is False:
            errors.append("referenced ID %s does not exist in its registry" % ident)
    if status in STARTED:
        st = c.tasks_status(root)
        for d in meta["dependencies"]:
            if d in waived:
                continue
            if d.startswith("DEV-") and d in st and not st[d].lower().startswith("done"):
                errors.append("dependency %s is '%s', not Done; the task cannot be %s" % (d, st[d], status))
    if status == "COMPLETED":
        import check_completion
        errors += check_completion.check(path, root, "COMPLETED")
    return errors


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--root", default=str(Path(__file__).resolve().parents[2]))
    ap.add_argument("records", nargs="+")
    args = ap.parse_args(argv)
    bad = 0
    for r in args.records:
        try:
            errs = validate(r, args.root)
        except (OSError, ValueError) as e:
            print("UNREADABLE %s: %s" % (r, e), file=sys.stderr)
            return 2
        if errs:
            bad += 1
            for e in errs:
                print("FAIL %s: %s" % (r, e), file=sys.stderr)
        else:
            print("ok   %s" % r)
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
