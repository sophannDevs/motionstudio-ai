---
id: DEV-000                # an existing ID from docs/05-development/TASKS.md (HD-nn only for harness demos)
title: Short imperative title
type: doc                  # doc | research | poc | code
status: BACKLOG            # BACKLOG READY PLANNING AWAITING_APPROVAL IN_PROGRESS VERIFYING IN_REVIEW BLOCKED READY_FOR_APPROVAL COMPLETED CANCELLED
priority: P2               # P0 | P1 | P2 | P3
owner_role: product-manager   # responsible agent or role
risk: medium               # low | medium | high (low allows VERIFYING -> READY_FOR_APPROVAL)
requirements: [REQ-00]     # requirement IDs (REQ, FR, NFR, TE, DEC ...)
features: []               # feature IDs, for example ASSET-02
dependencies: []           # DEV IDs that must be Done before work starts
waived_dependencies: []     # optional: dependencies the owner waived. Each must also be in dependencies; give the reason on a comment line above
approvals_required: [plan] # plan | completion | dependency | model-download | security ...
evidence: docs/05-development/evidence/DEV-000.json
history:
  - 2026-01-01 BACKLOG -> READY
---
# DEV-000 · Short imperative title

## Description
What and why, in two or three sentences. Link the documents it comes from.

## Related documents
- docs/...

## Scope
- What this task changes or produces.

## Out of scope
- What it must not touch.

## Affected components
- Files, documents or modules.

## Expected deliverables
- 

## Acceptance criteria
- Each one checkable, copied from the requirement's criteria, not invented.

## Verification commands
- `python3 tools/docs/check_docs.py`

## Risks
- 

## Completion summary
Filled in when the task is READY_FOR_APPROVAL: what was done, the evidence file, known limitations.
