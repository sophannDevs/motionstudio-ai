---
paths:
  - "design/**"
---
# Design baseline (`design/`)

- **`design/prototype/` is the approved v2 reference.** Read it; never edit, move, reformat or re-save it.
  - After any work near `design/`, run `python design/tools/verify/verify_package.py --no-write`. It must pass.
- **`design/docs/AUDIT_REPORT.md` is generated.** Regenerate it with `python design/audit/build_report.py`; never edit it by hand.
- **Owner design decisions are recorded in `design/docs/`.**
  - Other files under `design/` change only with the owner's approval.
  - The verify script must still pass afterwards.
- **`design/docs/reference/` is archived as it was used.** Quote it; do not correct it.
- **The prototype is a behavioural reference, not production code** (DEC-007). Carry its behaviour over through tests and specifications, not by copying its markup or runtime.
- **Several design tools write output files:**
  - `design/tools/preview/capture.js` writes screenshots and a manifest;
  - the audit builders write audit files.

  Run them only when the task calls for it, and check `git status` afterwards.
