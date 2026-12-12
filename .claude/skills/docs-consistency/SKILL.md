---
name: docs-consistency
description: Check the project documents for consistency (links, IDs, index, private paths, task and traceability references) using the repository scripts. Use before committing documentation, after harness changes, or when asked for a documentation consistency review.
---

# Documentation consistency

Docs: `docs/05-development/harness/QUALITY_GATES.md` (Gate 6).

## Steps
1. `python3 tools/docs/check_docs.py` (links, anchors, private paths, emails, secret-like strings).
2. `python3 scripts/harness/check_ids.py` (duplicate DEV, DEC, KI, TR, TC, SR IDs).
3. `python3 scripts/harness/check_index.py` (every document is in `docs/INDEX.md`, every link exists).
4. For a task record: `python3 scripts/harness/validate_task.py <record>`.
5. Report each command, its exit code and its findings. Scripts only report; fix files yourself, and only the ones in scope.
6. If a check finds nothing, say what it does not cover (prose accuracy, stale claims). For those, read the changed documents against their sources.

## Output
A table of command, exit code, result; then the findings with `path:line`.
