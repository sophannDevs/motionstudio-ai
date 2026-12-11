# MotionStudio AI

Desktop app for AI-assisted 2D animation, built from the approved v2 design in `design/`.

## Before starting work
- Read `design/docs/DESIGN_HANDOFF.md`, `design/docs/PROTOTYPE_LIMITATIONS.md` and `design/docs/PRODUCTION_HANDOFF_REQUIREMENTS.md`.
- Build one requirement (REQ-xx) at a time and meet its acceptance criteria. Suggested order: REQ-01 → REQ-10 → REQ-07 → REQ-12/06/05/04 → REQ-03 → REQ-11 → REQ-02 → REQ-08 → REQ-09.

## Rules
- Never edit `design/prototype/`. It is the approved reference and must stay byte-identical; check with `python design/tools/verify/verify_package.py --no-write`.
- Target stack: Electron, React, TypeScript, Tailwind, Lucide icons. Use the tokens in `design/assets/tokens/` and the data model in `design/docs/MOCK_DATA_SPEC.md` §4.
- Compare every screen with its screenshot in `design/screenshots/` and the local preview (`node design/tools/preview/serve.js`).
- Do not edit `design/docs/AUDIT_REPORT.md` by hand; regenerate it with `python design/audit/build_report.py`.
- Record new design decisions in `design/docs/`.
