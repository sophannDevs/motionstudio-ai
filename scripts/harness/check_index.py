#!/usr/bin/env python3
"""Check docs/INDEX.md against the files in docs/ (read-only).

Fails when:
  - INDEX.md links to a document that does not exist (a required document is missing);
  - a Markdown file under docs/ is not linked from INDEX.md (unlisted document),
    except working records under docs/05-development/tasks/.

Usage:  python3 scripts/harness/check_index.py [--root DIR]
Exit:   0 consistent; 1 inconsistent; 2 docs/INDEX.md missing.
"""
import argparse
import re
import sys
from pathlib import Path

# Working records (task records and handoffs) are not documents; they are not listed in INDEX.md.
UNLISTED_DIRS = ("05-development/tasks/",)
LINK_RE = re.compile(r"\]\(\s*<?([^)\s#>]+\.md)")


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--root", default=str(Path(__file__).resolve().parents[2]))
    args = ap.parse_args(argv)
    docs = Path(args.root) / "docs"
    index = docs / "INDEX.md"
    if not index.exists():
        print("MISSING docs/INDEX.md: create it (see doc-update skill)", file=sys.stderr)
        return 2
    linked = set()
    problems = []
    for target in LINK_RE.findall(index.read_text(encoding="utf-8")):
        if target.startswith(("http:", "https:")):
            continue
        resolved = (index.parent / target).resolve()
        try:
            rel = resolved.relative_to(docs.resolve())
        except ValueError:
            continue  # points outside docs/ (for example design/); not our concern
        linked.add(rel.as_posix())
        if not resolved.exists():
            problems.append("INDEX links to a missing document: %s" % target)
    for f in sorted(docs.rglob("*.md")):
        rel = f.relative_to(docs).as_posix()
        if rel != "INDEX.md" and rel not in linked and not rel.startswith(UNLISTED_DIRS):
            problems.append("document not listed in INDEX.md: %s" % rel)
    for p in problems:
        print("FAIL " + p, file=sys.stderr)
    if not problems:
        print("ok   INDEX.md lists %d documents, all exist and none is unlisted" % len(linked))
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
