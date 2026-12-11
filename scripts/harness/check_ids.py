#!/usr/bin/env python3
"""Find duplicate identifiers in the registry documents (read-only).

A registry defines an ID either as the first cell of a table row (| DEV-001 | ...)
or as a heading (## DEC-001 · ...). The same ID defined twice in one registry fails.

Usage:  python3 scripts/harness/check_ids.py [--root DIR]
Exit:   0 no duplicates; 1 duplicates found; 2 a registry file is missing.
"""
import argparse
import re
import sys
from collections import defaultdict
from pathlib import Path

# (file, ID pattern, how it is defined)
REGISTRIES = [
    ("docs/05-development/TASKS.md", r"DEV-\d{3}", "row"),
    ("docs/08-decisions/DECISION_LOG.md", r"DEC-\d{3}", "heading"),
    ("docs/08-decisions/KNOWN_ISSUES.md", r"KI-\d{2}", "row"),
    ("docs/03-architecture/INITIAL_TECHNICAL_RISKS.md", r"TR-\d{2}", "row"),
    ("docs/06-quality/TEST_PLAN.md", r"TC-\d{3}", "row"),
    ("docs/06-quality/SECURITY.md", r"SR-\d{2}", "row"),
]


def definitions(text, pattern, kind):
    ids = []
    for line in text.splitlines():
        if kind == "row":
            m = re.match(r"^\|\s*\*{0,2}(%s)\*{0,2}\s*\|" % pattern, line)
        else:
            m = re.match(r"^#{1,4}\s+(%s)\b" % pattern, line)
        if m:
            ids.append(m.group(1))
    return ids


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--root", default=str(Path(__file__).resolve().parents[2]))
    args = ap.parse_args(argv)
    root = Path(args.root)
    problems, missing = [], []
    for rel, pat, kind in REGISTRIES:
        p = root / rel
        if not p.exists():
            missing.append(rel)
            continue
        seen = defaultdict(int)
        for i in definitions(p.read_text(encoding="utf-8"), pat, kind):
            seen[i] += 1
        total = sum(seen.values())
        for i, n in sorted(seen.items()):
            if n > 1:
                problems.append("%s: %s is defined %d times" % (rel, i, n))
        print("ok   %s: %d IDs" % (rel, total) if not any(rel in x for x in problems)
              else "FAIL %s" % rel)
    for rel in missing:
        print("MISSING registry file: %s (restore it or update REGISTRIES)" % rel, file=sys.stderr)
    for p in problems:
        print("DUPLICATE " + p, file=sys.stderr)
    if problems:
        return 1
    if not missing:
        print("ok   no duplicate IDs in %d registries" % len(REGISTRIES))
    return 2 if missing else 0


if __name__ == "__main__":
    sys.exit(main())
