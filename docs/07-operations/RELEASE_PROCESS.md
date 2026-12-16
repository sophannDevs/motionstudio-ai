# Release process

How MotionStudio AI versions are numbered, verified and published. No release exists yet. This is the proposed process, to be confirmed before the first public build.

- **Status:** PROPOSED · **Responsible role:** Lead orchestrator, with the QA Engineer for verification · **Approver:** project owner · **Date:** 2026-12-11
- **Related:**
  - [DEPLOYMENT.md](DEPLOYMENT.md) · [CHANGELOG.md](../08-decisions/CHANGELOG.md) · [TEST_PLAN.md](../06-quality/TEST_PLAN.md)
  - [LICENSES.md](../06-quality/LICENSES.md) · [ROADMAP.md](../05-development/ROADMAP.md)
  - DEC-006 in the [decision log](../08-decisions/DECISION_LOG.md)

## 1. Versioning

Four version numbers are kept apart on purpose:

| Versioned thing | Scheme | Where it lives |
|---|---|---|
| Application | Semantic versioning `MAJOR.MINOR.PATCH`. `0.x` until the MVP is accepted; the MVP becomes `1.0.0` | App metadata, the installer, Git tag `vX.Y.Z` |
| Project file format | An integer `schemaVersion`, incremented on any breaking change, with a migration ([PROJECT_SCHEMA.md](../03-architecture/PROJECT_SCHEMA.md) §11) | `project.json` |
| IPC and sidecar contracts | An integer contract version, checked when the app starts ([API_SPEC.md](../03-architecture/API_SPEC.md)) | Shared contract module |
| AI model packs | The upstream model version plus a pack revision, with checksums ([MODEL_MANAGEMENT.md](../04-engines/MODEL_MANAGEMENT.md)) | Model catalogue |

## 2. Release stages

| Stage | Audience | Gate |
|---|---|---|
| Proof-of-concept build | Developer only | None; `poc/` branches are throwaway (DEC-006) |
| Internal alpha | Owner | The milestone's exit criteria ([ROADMAP.md](../05-development/ROADMAP.md)) |
| Beta | Invited testers | MVP feature set complete; the known issues are listed |
| Release candidate | Owner sign-off | The §3 checklist passes in full |
| Stable | Public | Owner approval |

## 3. Release checklist

A release candidate becomes a release only when every item passes and the evidence is attached to the release record.

1. **Source:** built from a tagged commit on `main`. The tag is annotated and never moved (CLAUDE.md).
2. **Checks:**
   - type check, lint, unit, acceptance and end-to-end tests pass;
   - `python tools/docs/check_docs.py` passes;
   - `python design/tools/verify/verify_package.py --no-write` passes.
3. **Acceptance:** every requirement shipped in the release meets its acceptance criteria, with evidence ([ACCEPTANCE_CRITERIA.md](../06-quality/ACCEPTANCE_CRITERIA.md)).
4. **Performance:** the targets in [PERFORMANCE.md](../06-quality/PERFORMANCE.md) are measured on both hardware tiers, and the results are recorded.
5. **Security:** the release items in [SECURITY.md](../06-quality/SECURITY.md) §14 pass, including the dependency audit, Electron fuses and settings, and the code signature.
6. **Licences:** the third-party notices are generated and reviewed, and the FFmpeg build and model licences match [LICENSES.md](../06-quality/LICENSES.md).
7. **Installation:** install, update and uninstall work on a clean Windows 11 machine or virtual machine. User data and models survive an update ([DEPLOYMENT.md](DEPLOYMENT.md)).
8. **Compatibility:** projects saved by the previous release open and migrate, and are backed up first.
9. **Offline:** in "Local only" mode, no outbound network request is observed during the end-to-end scenario (REQ-08 criterion 1).
10. **Notes:** the release notes are written in [CHANGELOG.md](../08-decisions/CHANGELOG.md): features, fixes, known issues, migration notes.
11. **Approval:** the owner approves the release.

## 4. Hotfixes and rollback

- **Hotfixes:** a hotfix branches from the release tag (`fix/<topic>`), passes the same checklist scoped to the change, and is tagged `vX.Y.Z+1`.
- **Rollback:** reinstall the previous version. A newer project format is never silently downgraded. The older app refuses the file with a clear message, and the pre-migration backup remains ([PROJECT_SCHEMA.md](../03-architecture/PROJECT_SCHEMA.md) §11).

## 5. Open questions

| ID | Question |
|---|---|
| PQ-04 | Update channel: in-app auto-update, or manual download only for the first release? ([DEPLOYMENT.md](DEPLOYMENT.md) §5) |
| PQ-05 | Code-signing certificate: who holds it, and which signing service? |
| PQ-06 | Where are release binaries published (GitHub Releases or elsewhere)? |

## 6. Phase 8 additions (2026-12-12)

The release checklist (§3) gains these items for the MVP:
- notarization on macOS (SR-48);
- the LGPL FFmpeg build and its legal review (DEV-033);
- the release check that lists sidecar job kinds (SR-46), once a sidecar ships;
- every check on each MVP platform (DEC-032).

## 7. Dry run on the first alpha (2026-12-16)

DEV-151 ran the §3 and §6 checklist, with SECURITY.md §14 and LICENSES.md §6, on the unsigned M9 stage 1 Windows build (`main` at `c5e9624`).
- **Result:** 28 items: 5 PASS, 3 FAIL, 16 BLOCKED, 2 NOT_RUN and 2 NOT_APPLICABLE. The per-item table is in [DEV-151](../05-development/tasks/DEV-151.md).
  - Two of the rows only summarise the security and licence items, so their statuses are counted twice.
  - Without them: 26 items, with 2 distinct failures.
- **FAIL:**
  - acceptance: some Must features are not built, and some criteria are partial;
  - licences: the third-party notices are not reviewed, shown in the app or installed.
- **Most BLOCKED items wait for one of these:**
  - a Windows machine other than the development PC, for anything that opens the app;
  - signing (PQ-05);
  - the FFmpeg build (DEV-033);
  - a Mac (DEV-034).

---

## Change history

| Date | Change |
|---|---|
| 2026-12-11 | Created in Phase 5 |
| 2026-12-12 | Phase 8: §6 release checklist additions |
| 2026-12-16 | §7: the first dry run of the checklist (DEV-151) |
| 2026-12-16 | §7 totals updated after the DEV-151 review |
