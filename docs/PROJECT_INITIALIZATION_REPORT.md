# Project initialization report

| | |
|---|---|
| Project | MotionStudio AI |
| Report date | 2026-12-11 |
| Scope | Initialization stage, steps 1–2: inspect the repository and confirm the design baseline is preserved. Proposed decisions (step 3) are in [08-decisions/DECISION_LOG.md](08-decisions/DECISION_LOG.md). |
| Method | Read-only inspection. No files were moved, renamed or edited, no dependencies were installed, and nothing was committed or pushed. This report and the decision log are the only files added. |
| Baseline commit | `41a3bfb` "Add MotionStudio AI v2 design handoff" |

## 1. Summary

| Area | Status | Detail |
|---|---|---|
| Repository initialized | ✅ | Git repository on `main` with one commit; the working tree was clean before this stage. A GitHub remote was added after the inspection (§4) |
| Design baseline preserved | ✅ | All 17 prototype files match the published v2 hashes, both in the working tree **and in the baseline commit** |
| Package verification | ✅ | `verify_package.py --no-write`: 13 of 13 checks pass |
| Design handoff complete | ✅ | 16 screens, 189 findings, 12 requirements, 77 screenshots, tokens, icons, demo data, tools |
| Credentials and secrets | ✅ none found | 2 false positives and 1 low-risk item (local paths), see §9 |
| Production app | ⏸ not started (by instruction) | No `package.json`, no app source, no dependencies |
| Ready for the full prototype assessment | ✅ **Ready** | No blockers, see §14 |

## 2. What was checked and how

| Check | Command or method |
|---|---|
| Structure and sizes | `git ls-files`, file counts per folder |
| Git state | `git status`, `git branch -a`, `git remote -v`, `git log`, `git tag`, `git config core.autocrlf`, `git ls-files --eol`, `git check-attr` |
| Prototype bytes in the working tree | `python design/tools/verify/verify_package.py --no-write` (check 1) |
| Prototype bytes in the baseline commit | SHA-256 of each `git show 41a3bfb:<file>` compared with `design/prototype/live-v2-sha256.txt` |
| Logic, structure, audit data, screenshots, links | `verify_package.py --no-write`, which runs `harness.js`, `check.py` and `build_audit.py` (read-only) |
| Published Audit board compared with the package | Status column of `design/assets/mock-data/Audit.json` compared with `design/audit/findings.json` |
| Local preview server | Started `node design/tools/preview/serve.js 4199` and requested the start page, the viewer, one artboard and the runtime; stopped the server afterwards |
| Credentials and personal data | Pattern scan of every tracked text file: keys, tokens, private keys, JWTs, email addresses, user paths, URLs |
| Dependencies | Search for manifests; modules imported by the tools; toolchain versions |

## 3. Repository structure

The current structure suits the next stages; nothing was reorganized. 351 files are tracked (14.7 MB).

```
motionstudio-ai/
├─ CLAUDE.md                 project instructions for Claude Code
├─ README.md                 repository overview: preview and verify commands
├─ docs/                     NEW in this stage: engineering documentation (branch docs/project-initialization)
│  ├─ PROJECT_INITIALIZATION_REPORT.md
│  └─ 08-decisions/DECISION_LOG.md
└─ design/                   v2 design handoff package (349 tracked files)
   ├─ README.md · VERIFICATION.md · FILE_INVENTORY.md · .gitattributes · .gitignore
   ├─ prototype/             project/ (16 .dc.html artboards + canvas.json) and live-v2-sha256.txt
   ├─ docs/                  11 handoff documents + 3 in reference/
   ├─ audit/                 findings, status logs, H01–H21, JSON/CSV, 2 report scripts
   ├─ screenshots/           77 PNG + README.md + manifest.json
   ├─ assets/
   │  ├─ mock-data/          17 JSON (16 artboards + index.json) + INVENTORY.md
   │  ├─ icons/              162 SVG (129 icons + 33 variants) + icons.json
   │  └─ tokens/             design-tokens.json, tokens.css
   └─ tools/                 preview/ (6), verify/ (3 tools + 31 archived session files), extract/ (2)
```

## 4. Git

| Item | Value |
|---|---|
| Repository | Initialized at the repository root |
| Branches | `main` (the only branch at inspection); `docs/project-initialization` created afterwards for these documents |
| Commits | At inspection, 1: `41a3bfb` (2026-12-11), the root commit, holding all 351 files. These documents were committed afterwards on `docs/project-initialization` |
| Tags | none at inspection; `design-v2-baseline` (annotated, on `41a3bfb`) added afterwards with the owner's approval, local only |
| Remotes | None at inspection. Afterwards a GitHub remote, `origin`, was added and the owner pushed `main` (`41a3bfb`) to it. The documentation branch and the tag have not been pushed. Whether the repository is private has not been checked (INIT-10) |
| Working tree | clean before this stage |
| Author identity | configured |
| Line endings | `core.autocrlf=true` on this machine. `design/.gitattributes` sets `-text` on `prototype/project/**` and `live-v2-sha256.txt`, so the prototype's mixed CRLF/LF bytes are stored and checked out unchanged (confirmed with `git ls-files --eol`). Every other text file in `design/` is stored with LF; the PNGs are binary. There is no root `.gitattributes` or `.gitignore`. |

**Baseline commit.** A baseline commit already exists. `41a3bfb` is the root commit and holds the complete handoff package, and its 17 prototype blobs match the published v2 hashes. No new baseline commit was needed. With the owner's approval it is tagged `design-v2-baseline` (annotated), so the baseline stays easy to find as history grows.

## 5. Project instructions

| File | Content | Observations |
|---|---|---|
| [CLAUDE.md](../CLAUDE.md) | What to read first; build one requirement at a time in the suggested order; never edit `design/prototype/`; target stack; tokens and data model; compare with screenshots and the preview; regenerate `AUDIT_REPORT.md` by script; record design decisions in `design/docs/` | It says decisions go in `design/docs/`, but this stage adds root `docs/` for engineering documents. The split should be written down (INIT-09). |
| [README.md](../README.md) | One-paragraph description; "the app has not been started yet"; preview and verify commands | Accurate. Will need development commands once the app exists. |
| [design/README.md](../design/README.md) | Package guide: structure, requirements, preview, checks, simulated vs real | Accurate; its commands were run in this stage. |

## 6. Design baseline (step 2)

### 6.1 Prototype preserved

- `design/prototype/project/` holds the 16 artboards and `canvas.json` (17 files). They are byte-identical to the published v2 in the working tree and in the baseline commit.
- The published canvas is the Claude Design artifact named in [DESIGN_HANDOFF.md](../design/docs/DESIGN_HANDOFF.md). It needs sign-in and was not opened in this stage.
- No prototype file was changed.

### 6.2 Screens: all 16 accounted for

| Source | Result |
|---|---|
| `canvas.json` index | 16 artboards, all present on disk (`check.py`) |
| [SCREEN_INVENTORY.md](../design/docs/SCREEN_INVENTORY.md) | 16 sections |
| [DESIGN_HANDOFF.md](../design/docs/DESIGN_HANDOFF.md) §3 | 16 rows |
| Screenshots | 16 artboards at 2 sizes (1440×900 and 1280×720; the Workflow bar at 1440×40 and 1280×40) + 45 states = 77; 0 runtime errors |
| Automated logic pass | 16 artboards, 761 handlers fired, 0 runtime errors, 0 binding issues |

Screens: Welcome, Home, Library, Characters, AI Studio, Storyboard, Voice, Editor (Main), Audio & Text, Preview, Export, Models, Settings, Design system, Audit, Workflow bar.

### 6.3 Audit findings: all 189 accounted for

| Source | Findings |
|---|---|
| `design/audit/findings.md` | 189 |
| `design/audit/findings.json` / `findings.csv` | 189 / 189 |
| [AUDIT_REPORT.md](../design/docs/AUDIT_REPORT.md) | 189 finding rows (the 13 partly fixed and the 21 H items are listed again in their own sections, 223 rows in all) |
| Published Audit board (`Audit.json` `F`) | 189, matching the audit files (`build_audit.py`) |

| Severity | Findings | Fixed | Partly fixed |
|---|---|---|---|
| Critical | 8 | 8 | 0 |
| High | 42 | 38 | 4 |
| Medium | 99 | 92 | 7 |
| Low | 40 | 38 | 2 |
| **Total** | **189** | **176** | **13** |

### 6.4 Partly fixed findings: 5 on the published board, 13 in the package

The **five** partly fixed findings are the status at v2 publication, as shown on the published Audit board (184 fixed, 5 partly fixed): **E18, E19, E45, X01, X24**. While the handoff was being documented, the source was re-read and **8 more** were downgraded to partly fixed: **X07, X23, X26, X27, S10, S38, C06, C48** (`design/audit/handoff-reverification.txt`). The package's report, JSON and CSV therefore show 176 fixed and 13 partly fixed. The Audit artboard was left unchanged so the prototype stays identical. **13 is the current figure**, and every one maps to a requirement (verification check 6).

| Finding | Partly fixed since | Gap | Requirement |
|---|---|---|---|
| E18 | v2 publication | Editor in/out range does not reach Export | REQ-02 |
| E19 | v2 publication | Layer order and track order are separate | REQ-03 |
| E45 | v2 publication | No J/K/L shuttle; shortcut map not final | REQ-04 |
| X01 | v2 publication | Links land on default tabs | REQ-05 |
| X24 | v2 publication | Toast variants and timings differ by screen | REQ-06 |
| X07 | handoff | Task lists are per-screen copies and differ | REQ-01 |
| S10 | handoff | Workflow bar links skip AI Studio's leave confirm | REQ-05 |
| C06 | handoff | Link labels name tabs the target does not open | REQ-05 |
| C48 | handoff | Khmer duration by syllables only in Voice | REQ-12 |
| X23 | handoff | Header bars differ in height and structure | REQ-12 |
| X26 | handoff | Button heights outside the 26/28/32 scale | REQ-12 |
| X27 | handoff | Export dialog has no Esc or focus trap | REQ-12 |
| S38 | handoff | "28 px buttons" not true on 5 screens | REQ-12 |

### 6.5 Handoff discrepancies

All 21 discrepancies (H01–H21) are in `design/audit/handoff-discrepancies.txt` and in AUDIT_REPORT.md, each mapped to a requirement.

### 6.6 Prototype limitations

[PROTOTYPE_LIMITATIONS.md](../design/docs/PROTOTYPE_LIMITATIONS.md) accounts for them:
- §1 covers 17 simulated areas: AI generation, AI Director, voice synthesis, voice cloning, lip sync, background removal, auto-rig, speech recognition and translation, rendering and export, preview playback, model downloads, hardware detection, cloud calls, background tasks, save and open, file system actions, and image/video generation. It also lists what *is* real.
- §2 covers the lack of shared state between screens.
- §3 covers runtime and tooling limits.
- §4 covers design and content limits.
- §5 lists the partly fixed findings.

### 6.7 Production requirements

[PRODUCTION_HANDOFF_REQUIREMENTS.md](../design/docs/PRODUCTION_HANDOFF_REQUIREMENTS.md) defines 12 requirements (REQ-01 to REQ-12), each with a priority, dependencies and acceptance criteria (verification check 7).

## 7. Design assets, screenshots, audit and tools

| Deliverable | Present | Notes |
|---|---|---|
| Tokens | `design-tokens.json`, `tokens.css`: 23 dark colours, 14 light, 10 track colours, control sizes as text | Gaps: INIT-01, INIT-02 |
| Icons | 162 SVG (129 icons + 33 variants) + `icons.json`, extracted from the source | Lucide-style; how they map to `lucide-react` names is still open |
| Demo data | 17 JSON files + `INVENTORY.md`, extracted from the source (not hand-written) | Gaps: INIT-03, INIT-05, INIT-06 |
| Screenshots | 77 PNG + `README.md` + `manifest.json` | Rendered by the local runtime (`dc-lite.js` in headless Chrome), not captured from the canvas |
| Audit | `findings.md`, `fix-status.txt`, `handoff-reverification.txt`, `handoff-discrepancies.txt`, `findings.json`/`.csv`, `build_audit.py`, `build_report.py` | Consistent with the board and the report |
| Verification tools | `verify_package.py` (13 checks), `harness.js`, `check.py` | All run and pass |
| Archived session scripts | 30 scripts + README in `tools/verify/session-scripts/` | Kept as evidence only, not maintained; they expect the original working-folder layout |
| Preview tools | `serve.js`, `viewer.html`, `index.html`, `dc-lite.js` (unofficial runtime), `capture.js`, `shots.js` | The server was started and served the viewer, the artboards and the runtime |
| Extract tools | `extract.js`, `mock-inventory.js` | Not run (they would regenerate `design/assets/`) |

Verification result (`python design/tools/verify/verify_package.py --no-write`, 2026-12-11):

| # | Check | Result |
|---|---|---|
| 1 | Prototype source identical to published v2 | ✅ 17/17 |
| 2 | Automated logic pass | ✅ 16 artboards, 761 handlers, 0 errors, 0 binding issues |
| 3 | Structural check | ✅ only the known AIStudio `false` literal note |
| 4 | Audit board data matches the audit files | ✅ |
| 5 | Audit data complete | ✅ 189 (Fixed 176, Partly fixed 13) |
| 6 | Every partly fixed finding is a documented requirement | ✅ 13 |
| 7 | Production requirements present | ✅ 12 |
| 8 | Screenshots complete and error-free | ✅ 77 |
| 9 | Required documents present | ✅ 12/12 |
| 10 | Screen inventory covers all 16 artboards | ✅ |
| 11 | Relative Markdown links resolve | ✅ 305 links |
| 12 | No machine-specific temp paths outside archived files | ✅ |
| 13 | Extracted assets parse | ✅ |

## 8. Dependencies and environment

- **No dependency manifests** anywhere: no `package.json`, lockfile, `requirements.txt` or `pyproject.toml`, and no `node_modules`.
- **The tools use only built-in modules.** Node: `fs`, `path`, `http`, `os`, `vm`, `child_process`. Python: standard library only (`hashlib`, `json`, `os`, `re`, `subprocess`, `sys`, `datetime`).
- **One runtime network dependency:** the prototype screens load fonts from `fonts.googleapis.com`. Offline, the preview falls back to system fonts.

| Tool | Installed | Required by the package |
|---|---|---|
| Node.js | 24.22.1 | 22 or newer |
| npm | 12.2.1 | — |
| Python | 3.12.10 | 3.9 or newer |
| Git | 2.53.0 | — |
| Google Chrome, Microsoft Edge | both present | one of them, for `capture.js` |
| pnpm | not installed | — |
| OS | Windows 11 Pro | Windows first (brief §38) |

## 9. Sensitive files and credentials

**Result:** no credentials, API keys, tokens, private keys, `.env` files or email addresses are in the tracked files.

| Hit | Assessment | Action |
|---|---|---|
| `design/assets/tokens/design-tokens.json` | Matched the file-name pattern "tokens"; it holds design tokens (colours) | none |
| `sk-test-000…` in `design/tools/verify/session-scripts/xm-tools/sem.js:56` | Dummy value that an archived test typed into the prototype's API-key field | none; not a real key |
| API-key field in the prototype (Models › Processing & cloud) | UI only: the key stays in screen state and is never stored (PROTOTYPE_LIMITATIONS §1) | The production app must keep keys in the OS credential store (REQ-08) |
| `design/docs/reference/FIX_BRIEF_AND_CANONICAL_DATA.md`, lines 7–10 and 61 | Absolute paths to a temporary working folder on the design machine, including a local Windows user-folder name. Archived "as used"; the verify script allows this file | Already on the GitHub remote (`main`). Keep the repository private; review before sharing it outside the team (INIT-10) |
| claude.ai artifact link in the handoff documents | Link to the published prototype; needs sign-in | none; not a secret |
| `my-gateway.example`, `127.0.0.1`, `localhost` | Placeholder and local addresses | none |

**Missing protection:** there is no root `.gitignore`, so `.env` files, `node_modules/` and build output at the repository root would not be ignored (INIT-08).

## 10. Confirmed findings from this inspection

These items are either not in the audit or are gaps that matter before implementation. Each was confirmed against the files.

| ID | Finding | Evidence | Impact | Close in |
|---|---|---|---|---|
| INIT-01 | The token files hold only colours (dark, light, track) and the control sizes as text. Type scale, spacing, radii, elevation and z-index exist only in DESIGN_SYSTEM.md §3–5. | `design/assets/tokens/*` | A Tailwind theme cannot be generated from the token files alone (REQ-12 expects tokens as the only source) | Prototype assessment |
| INIT-02 | The light theme is incomplete. 10 dark tokens have no light value: `line/default`, `text/tertiary`, `accent/primary`, `accent/ui`, `accent/teal`, `status/success`, `status/success-text`, `status/warning`, `status/error`, `playhead`. On a white card the dark values fail contrast, e.g. `text/tertiary` 2.42:1, `accent/teal` 1.94:1, `status/success-text` 1.58:1. The dark theme has no hover token (`bg/hover` exists only in light). | `design-tokens.json`, contrast computed with the WCAG formula | An app-wide light theme cannot be built from the tokens alone (the prototype applies light only on Welcome and Settings) | Prototype assessment; REQ-12 |
| INIT-03 | The §4 data model uses 9 types it never defines: `LangCode`, `PropName`, `SceneStatus`, `Asset`, `Bone`, `Take`, `ConsentRecord`, `LexiconEntry`, `ExportPreset`. | [MOCK_DATA_SPEC.md](../design/docs/MOCK_DATA_SPEC.md) §4; no definition in `design/docs/` | The model must be completed before REQ-01 | Assessment, then architecture |
| INIT-04 | Task status values differ: REQ-01 lists 5 (`queued`, `running`, `failed`, `done`, `cancelled`), while §4 lists 6 and adds `paused`, which Export Manager uses. | PRODUCTION_HANDOFF_REQUIREMENTS REQ-01; MOCK_DATA_SPEC §4 | One status set must be chosen | Architecture |
| INIT-05 | Preview's initial review notes are not in the extracted demo data. They are initial screen state at `Preview.dc.html:133`, and the extractor captures only top-level constants. | `design/assets/mock-data/Preview.json` | The seed data must copy them by hand, citing the source | Prototype assessment |
| INIT-06 | Character appearance colours differ in more places than the audit lists: Teacher Kim, Sophea and Robo Guide have different skin and shirt colours in Characters, Voice and Storyboard (table below). H01 covers only Alex and Mia in Preview; H14 covers only speaker accent colours. Candidate for a new discrepancy (H22). | `Characters.json` `CAST0`, `Voice.json` `CAST`, `Storyboard.json` `CAST` | Canonical cast colours are needed (REQ-12 criterion 4) | Assessment; product owner |
| INIT-07 | The prototype loads its fonts from Google Fonts (17 references). A local-first app must bundle them. | `fonts.googleapis.com` in `prototype/project/*` | Font loading must be planned (H15) | Architecture |
| INIT-08 | There is no root `.gitignore` and no line-ending policy for new files, while `core.autocrlf=true` is set on this machine. | §4 | Noise or accidental commits once tooling is installed | Before scaffolding |
| INIT-09 | CLAUDE.md says to record decisions in `design/docs/`, but engineering documents now live in root `docs/`. | CLAUDE.md | Decisions could be split inconsistently | Project owner |
| INIT-10 | At inspection there was no remote. Afterwards a GitHub remote (`origin`) was added and `main` was pushed, so the baseline now has an off-machine copy. Whether the repository is private has not been checked. | `git remote -v`; remote-tracking refs | If public, the archived local paths (§9) and the prototype link would be exposed | Project owner: confirm private |

INIT-06 values (skin / shirt):

| Character | Characters `CAST0` | Voice `CAST` | Storyboard `CAST` |
|---|---|---|---|
| Alex | #E6B48F / #4F7BD8 | same | same |
| Mia | #F0C3A0 / #2FB5A6 | same | same |
| Teacher Kim | #E2B08E / #E07A5F | #E8BE98 / #8A6FD1 | #D9A27E / #E3934B |
| Sophea | #D9A07A / #B8572E | #D9A27E / #D9734E | #C98F6B / #EF5DA8 |
| Robo Guide | #B9C3D0 / #5AA9E6 | #B8C2CF / #5D6B7E | #C5CAD3 / #9AA3B2 |

The Storyboard values may only be thumbnail tints. The assessment should confirm what each copy is used for.

## 11. Missing deliverables

**A. Known exclusions of the handoff** (documented in DESIGN_HANDOFF §7 and §8):
- The canvas runtime `support.js` cannot be exported. The local runtime `dc-lite.js` is an unofficial approximation.
- There are no screenshots captured from the canvas and no static design renders or Figma file.
- Hands-on review of the published canvas is **pending (product owner)**.
- No screen-reader test or performance measurement has been done.

**B. Not yet in the repository** (expected in the coming stages):
- Engineering documentation beyond these two files. Folders `01`–`07` are left for the owner's planned documentation structure.
- Root `.gitignore` and `.gitattributes` (INIT-08).
- Application source, `package.json` and lockfile (deliberately not started).
- Test infrastructure and continuous integration.
- Licence or ownership statement.
- Contribution and branching guide (proposed in DEC-006).
- Confirmation that the GitHub repository is private (INIT-10).
- A development policy for credentials and paid AI services (none are configured, by instruction).

**C. Specification gaps to close before REQ-01:** INIT-01, INIT-03, INIT-04, INIT-05, and the canonical colours in INIT-06.

## 12. Risks and blockers

**Blockers for the full prototype assessment:** none.

| ID | Risk | Impact | Mitigation |
|---|---|---|---|
| R-01 | Hands-on acceptance of the published canvas is pending. "Fixed" in the audit means automatically checked, not accepted. | The assessment may reopen findings | Include a hands-on walkthrough in the assessment; get the product owner's sign-off |
| R-02 | The local preview uses an unofficial runtime (`dc-lite.js`), and the screenshots are its renders. | Small differences from the approved canvas (focus timing, attribute edge cases) | Spot-check against the published canvas (needs sign-in) |
| R-03 | The GitHub remote's visibility is unconfirmed, and the documentation branch and the baseline tag exist only on this machine. | Exposure if public; loss of unpushed work | Confirm the repository is private; push the branch and tag once approved |
| R-04 | The demo data has drifted between copies (X07, H01, H10, H14, INIT-06). | A wrong canonical choice spreads into the fixtures | Drift matrix in the assessment; owner sign-off (DEC-005) |
| R-05 | REQ-01's acceptance criteria name screens that do not exist yet. | REQ-01 cannot be fully closed early | State Lab with screen-level re-verification (DEC-003) |
| R-06 | The real engines (REQ-07, 08, 09, 11) are large and depend on hardware; the reference machine is an RTX 4060 Laptop with 8 GB VRAM. | Schedule and feasibility | Technical proof of concept before the architecture is finalized |
| R-07 | `core.autocrlf=true` and no root line-ending policy. | Mixed line endings, noisy diffs | Add a root `.gitattributes` before scaffolding; the prototype is already protected |
| R-08 | Gaps and contrast failures in the light-theme tokens (INIT-02). | Accessibility regressions if a light theme ships | Ship dark only until the light tokens are completed |
| R-09 | The prototype fetches fonts online. | Offline renders and comparisons differ | Note it in the assessment; bundle the fonts in the app |
| R-10 | The design is Windows-only (paths, layout checks). | Later cross-platform support costs more | Confirm the platform scope during architecture |

## 13. Recommended next steps

1. Review this report and the [decision log](08-decisions/DECISION_LOG.md).
2. ~~Commit the two new documents on a branch and tag the baseline.~~ Done: branch `docs/project-initialization`, tag `design-v2-baseline` on `41a3bfb`.
3. Confirm that the GitHub repository is private, then decide when to push the documentation branch and the tag (and how it reaches `main`: DEC-006).
4. Run the full prototype assessment:
   - a hands-on walkthrough of all 16 screens in the local preview (and the published canvas, if possible), compared with the screenshots;
   - a drift matrix for the demo data, which validates DEC-005;
   - close INIT-01, 03, 04, 05 and 06;
   - confirm the 13 partly fixed findings.
5. Decide where engineering decisions and design decisions are recorded, and update CLAUDE.md to match (with approval).
6. Before any scaffolding, add a root `.gitignore` and a line-ending policy.
7. Then follow the planned sequence: AI development environment setup, then project documentation, then agent harness engineering, then the technical proof of concept (which validates DEC-001, DEC-002 and DEC-004), then architecture finalization (which moves each decision from PROPOSED to ACCEPTED or REJECTED).

## 14. Readiness for the full prototype assessment

**Ready.**

| Precondition | Status |
|---|---|
| Prototype intact and committed | ✅ |
| Package checks pass | ✅ 13/13 |
| Local preview server works | ✅ checked on port 4199 |
| Screenshots, documents, audit and requirements present | ✅ |
| Tools run without installing anything | ✅ |
| Browser available for recapturing screenshots | ✅ Chrome and Edge |
| Published canvas access | ⚠ needs sign-in; the product owner must open it manually |
| Product owner's hands-on review | ⏳ pending |

## Change history

| Date | Change |
|---|---|
| 2026-12-11 | Report created from the read-only inspection |
| 2026-12-11 | Updated after the inspection: documentation branch and `design-v2-baseline` tag created with the owner's approval; GitHub remote `origin` added and `main` pushed by the owner (§4, §9, INIT-10, R-03, §11, §13) |
