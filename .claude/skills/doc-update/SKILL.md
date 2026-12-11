---
name: doc-update
description: Procedure for creating or changing engineering documentation in docs/ (plus CLAUDE.md, the agent registry, the decision log and the index), keeping IDs, statuses, change history, links and the index consistent. Use for every documentation change, and run the docs check before finishing.
---

# Documentation update

## Steps
1. **Find the authoritative document** through `docs/INDEX.md`. Change that document, and link to it from others instead of copying its content.
2. **Route decisions:**
   - decisions that change the design go in `design/docs/`, with the owner's approval;
   - engineering decisions go in `docs/08-decisions/DECISION_LOG.md`.
3. **Edit** following `.claude/rules/documentation.md`: IDs, status words, evidence and counts.
4. **Decision log:**
   - **A new entry has:**
     - the sections Context, Proposal, Alternatives considered, Consequences, and Validation required before acceptance;
     - the status PROPOSED;
     - a row in the index table.
   - **An existing entry:** add a dated note and keep the original text.
   - **An accepted entry:** supersede it with a new one.
5. **Change history:** add a row to every document you changed.
6. **A new document:**
   - add it to `docs/INDEX.md`, in the table and the folder list;
   - add any new ID prefix to §3.
7. **Run the check:** `python tools/docs/check_docs.py`. Fix every error and run it again.
8. **If anything under `design/` changed** (only with approval), run `python design/tools/verify/verify_package.py --no-write`.
9. **Report** the files changed, the check output, and anything still open. Do not commit unless the owner has approved.

## Failure handling
- **The check fails:** fix the problem and run it again. Never commit with failures.
- **Two documents contradict each other:** say so in the report. Correct the one that is not authoritative, or ask the owner.
- **The authoritative document is unclear:** ask the owner before creating a new document.

## Done when
The check passes, the index and change histories are updated, and the report lists every changed file.
