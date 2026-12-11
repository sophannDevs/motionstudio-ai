# MotionStudio AI · design handoff (v2)

Main index of the handoff package. Start here, then follow the reading order.

| | |
|---|---|
| Product | MotionStudio AI: local-first desktop studio for AI-assisted 2D animated videos |
| Design version | v2, approved prototype (after the 189-finding audit of v1) |
| Published prototype | Claude Design canvas, artifact `3831804f-db3e-4886-bc44-a4e77baf2d6c`, version `1796966646-621a`: https://claude.ai/artifact/7wTnRPM3uopvkNCR8KLjj9 (sign-in required) |
| Source in this package | `prototype/project/`, byte-identical to that version (`prototype/live-v2-sha256.txt`) |
| Target stack | Electron · React · TypeScript · Tailwind · Lucide (brief §38) |
| Package date | 2026-12-11 |

## 1. Reading order

1. `README.md` (package root): open the prototype locally, run the checks.
2. `DESIGN_OVERVIEW.md`: product, principles, information architecture, navigation map.
3. `PROTOTYPE_LIMITATIONS.md`: what is simulated, what is missing, what is unverified. **Read before treating any behaviour as product behaviour.**
4. `USER_FLOWS.md`: the 9-step workflow and supporting flows.
5. `SCREEN_INVENTORY.md`: all 16 artboards.
6. `INTERACTION_SPEC.md`, `COMPONENT_INVENTORY.md`, `DESIGN_SYSTEM.md`: how to build it.
7. `MOCK_DATA_SPEC.md`: demo data and the proposed data model.
8. `AUDIT_REPORT.md`, then `PRODUCTION_HANDOFF_REQUIREMENTS.md`: what is done, what is left, in what order.

## 2. Documents

| Document | Contents |
|---|---|
| [DESIGN_OVERVIEW.md](DESIGN_OVERVIEW.md) | Product summary, design principles, IA, navigation map from the source links, screen shell, visual identity, v1 → v2 changes, canvas layout |
| [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md) | Colour tokens (dark and light) with measured contrast, typography incl. Khmer/Korean, spacing, radii, layout and screen sizes, component styles, icons, notification patterns, accessibility rules |
| [SCREEN_INVENTORY.md](SCREEN_INVENTORY.md) | The 16 artboards in workflow order: source file, purpose, features, components, interactions, dependencies, simulated parts, status with audit IDs, screenshots |
| [COMPONENT_INVENTORY.md](COMPONENT_INVENTORY.md) | Reusable components to build, where they appear, source lines, proposed props, variants, states, accessibility, React names |
| [USER_FLOWS.md](USER_FLOWS.md) | 9-step main flow with exact control labels, supporting flows (first run, cloning with consent, subtitles, failure recovery, cloud setup, models, shortcuts, review loop), edge states |
| [INTERACTION_SPEC.md](INTERACTION_SPEC.md) | Canvas, timeline, keyframes, layers, character preparation, AI Director, Voice Studio, preview, export, undo/redo, shortcuts, navigation, with source references |
| [MOCK_DATA_SPEC.md](MOCK_DATA_SPEC.md) | Canonical demo project, cast, voices, models, tasks, environment data; drift between copies; proposed TypeScript model and seeding |
| [PROTOTYPE_LIMITATIONS.md](PROTOTYPE_LIMITATIONS.md) | Simulated features (AI generation, voice synthesis, background removal, rendering, downloads, cloud calls…), no cross-screen state, runtime and verification limits, partly fixed findings |
| [AUDIT_REPORT.md](AUDIT_REPORT.md) | All 189 findings with ID, severity, screens, problem, fix, status and evidence; the 13 partly fixed; H01–H21 discrepancies found at handoff (generated) |
| [PRODUCTION_HANDOFF_REQUIREMENTS.md](PRODUCTION_HANDOFF_REQUIREMENTS.md) | REQ-01…REQ-12 with priority, dependencies, current prototype behaviour, expected behaviour, acceptance criteria; suggested order |
| [reference/DC_HTML_FORMAT_NOTES.md](reference/DC_HTML_FORMAT_NOTES.md) | How to read the `.dc.html` source and port it to React |
| [reference/FIX_BRIEF_AND_CANONICAL_DATA.md](reference/FIX_BRIEF_AND_CANONICAL_DATA.md) | The v2 fix brief and canonical demo data, archived as used |
| [reference/ORIGINAL_PRODUCT_BRIEF.md](reference/ORIGINAL_PRODUCT_BRIEF.md) | The original product brief (§1–42) |

## 3. Screens (16 artboards)

| # | Artboard | File | Workflow step | Screenshot |
|---|---|---|---|---|
| 1 | Welcome & onboarding | `Welcome.dc.html` | first run | [1440×900](../screenshots/1440x900/02-welcome.png) |
| 2 | Home dashboard + New project | `Home.dc.html` | 1 Create | [1440×900](../screenshots/1440x900/01-home.png) |
| 3 | Libraries · Assets, Motion, Effects, Templates | `Library.dc.html` | 2 Import | [1440×900](../screenshots/1440x900/03-library.png) |
| 4 | Character Studio · Cutout & Rigging | `Characters.dc.html` | 3 Characters | [1440×900](../screenshots/1440x900/04-characters.png) |
| 5 | AI Studio · Script to animation | `AIStudio.dc.html` | 4 Prompt (→ 5, 6) | [1440×900](../screenshots/1440x900/05-aistudio.png) |
| 6 | Storyboard | `Storyboard.dc.html` | 5 Storyboard | [1440×900](../screenshots/1440x900/06-storyboard.png) |
| 7 | Voice Studio · Lip sync | `Voice.dc.html` | 6 Voiceovers | [1440×900](../screenshots/1440x900/07-voice.png) |
| 8 | Editor · How Apache Kafka Works | `Main.dc.html` | 7 Timeline | [1440×900](../screenshots/1440x900/08-main-editor.png) |
| 9 | Audio mixer · Subtitles | `AudioText.dc.html` | 7 Timeline | [1440×900](../screenshots/1440x900/09-audiotext.png) |
| 10 | Preview & review | `Preview.dc.html` | 8 Preview | [1440×900](../screenshots/1440x900/10-preview.png) |
| 11 | Export dialog · Export Manager | `Export.dc.html` | 9 Export | [1440×900](../screenshots/1440x900/11-export.png) |
| 12 | AI Model Manager · Task Center | `Models.dc.html` | system | [1440×900](../screenshots/1440x900/12-models.png) |
| 13 | Settings · Shortcuts & Help | `Settings.dc.html` | system | [1440×900](../screenshots/1440x900/13-settings.png) |
| 14 | Design system | `DesignSystem.dc.html` | reference | [1440×900](../screenshots/1440x900/14-designsystem.png) |
| 15 | UX audit · findings & improvement plan | `Audit.dc.html` | reference | [1440×900](../screenshots/1440x900/16-audit.png) |
| 16 | Shared component · Workflow bar | `WorkflowBar.dc.html` | component | [1440×40](../screenshots/1440x40/15-workflowbar.png) |

Screenshot file numbers follow capture order, not this table. All 16 also at 1280×720 (WorkflowBar 1280×40) plus 45 important states; see [screenshots/README.md](../screenshots/README.md).

**About the screenshots.** They are **renders of the unchanged source by the package's local runtime** (`tools/preview/dc-lite.js`) in headless Chrome: real renders of the real code, but **not** captures of the official Claude Design canvas and **not** static design mockups. Small differences from the canvas are possible (fonts load from Google Fonts; focus timing). The package contains no static design renders.

## 4. Package contents

| Folder | Contents | Notes |
|---|---|---|
| `prototype/project/` | 16 `.dc.html` artboards + `canvas.json` (1.3 MB) | The approved implementation, unchanged. Needs the canvas runtime `support.js` (not exportable) or the local preview |
| `prototype/live-v2-sha256.txt` | SHA-256 of the 17 files as published | Checked by `verify_package.py` |
| `docs/` | 11 documents (including this index) + 3 references | |
| `audit/` | `findings.md` (189 findings), `fix-status.txt` (v2 status log), `handoff-reverification.txt` (status corrections), `handoff-discrepancies.txt` (H01–H21), `findings.json` / `.csv` (merged), `build_report.py`, `build_audit.py` | `AUDIT_REPORT.md` is generated from these |
| `screenshots/` | 77 PNGs in `1440x900/`, `1280x720/`, `1440x40/`, `1280x40/`, `manifest.json`, `README.md` (12 MB) | Local-runtime renders |
| `assets/mock-data/` | Every data constant per artboard as JSON, `index.json`, `INVENTORY.md` | Extracted, not hand-written |
| `assets/icons/` | 129 icons + 33 variants as SVG, `icons.json` | Extracted from the source |
| `assets/tokens/` | `design-tokens.json`, `tokens.css` (dark 23, light 14, track colours 10) | Extracted from DesignSystem |
| `tools/preview/` | `serve.js`, `viewer.html`, `index.html`, `dc-lite.js`, `capture.js`, `shots.js` | Unofficial local runtime and screenshot capture |
| `tools/verify/` | `harness.js`, `check.py`, `verify_package.py`, `session-scripts/` | Automated checks; session scripts archived as used |
| `tools/extract/` | `extract.js`, `mock-inventory.js` | Regenerate `assets/` and audit JSON/CSV |
| root | `README.md`, `VERIFICATION.md` (generated), `FILE_INVENTORY.md` (generated), `.gitattributes`, `.gitignore` | `.gitattributes` keeps the prototype bytes exact in Git |

Every file with size and SHA-256: [FILE_INVENTORY.md](../FILE_INVENTORY.md).

## 5. Audit status

| Severity | Findings | Fixed | Partly fixed |
|---|---|---|---|
| Critical | 8 | 8 | 0 |
| High | 42 | 38 | 4 |
| Medium | 99 | 92 | 7 |
| Low | 40 | 38 | 2 |
| **Total** | **189** | **176** | **13** |

- **At v2 publication** 184 were recorded fixed and 5 partly fixed (E18, E19, E45, X01, X24). The published Audit board still shows those numbers.
- **At handoff** the source was re-read: 8 more are only partly fixed (X07, X23, X26, X27, S10, S38, C06, C48), and the notes for S29, E07 and E19 were corrected. The corrections live in `audit/handoff-reverification.txt` and are applied to this package's report, JSON and CSV, **not** to the Audit artboard (the prototype is unchanged).
- **21 new discrepancies (H01–H21)** that the audit did not list were found while documenting (colour drift, shortcut and workspace mismatches, data that does not travel, an empty catch, a missing gate). They are recorded in `audit/handoff-discrepancies.txt` and the report, and mapped to requirements. None blocks use of the prototype.
- No finding is open; no partly fixed finding is reported as fixed.

## 6. Production requirements

| ID | Requirement | Priority | Depends on | From |
|---|---|---|---|---|
| REQ-01 | Shared project state | P0 | — | X07, H04, H07, H10, H21 |
| REQ-02 | Editor in/out range reaches Export | P1 | 01, 11 | E18 |
| REQ-03 | One ordering model for layers and timeline tracks | P1 | 01, 07 | E19 |
| REQ-04 | Final keyboard-shortcut map, one registry | P1 | 01 | E45, H02, H03, H17 |
| REQ-05 | Routing with deep links to tabs, items and steps | P1 | 01 | X01, C06, S10 |
| REQ-06 | One reusable notification system | P1 | — | X24, H05, H11, H18, H20 |
| REQ-07 | Real animation engine | P0 | 01 | — |
| REQ-08 | Real local AI models | P1 | 01, 10 | — |
| REQ-09 | Real voice synthesis, cloning with consent, lip sync | P1 | 08, 10 | — |
| REQ-10 | Real project persistence | P0 | 01 | H09 |
| REQ-11 | Real rendering and export | P0 | 07, 10, 01 | — |
| REQ-12 | Component, token and content consistency | P1 | — | X23, X26, X27, S38, C48, H01, H06, H08, H12–H16, H19 |

REQ-01…REQ-11 are the eleven requirements of the handoff brief; REQ-12 collects the consistency findings so none is lost. Suggested order: REQ-01 → REQ-10 → REQ-07 → REQ-12 / 06 / 05 / 04 → REQ-03 → REQ-11 → REQ-02 → REQ-08 → REQ-09. Full text and acceptance criteria: [PRODUCTION_HANDOFF_REQUIREMENTS.md](PRODUCTION_HANDOFF_REQUIREMENTS.md).

## 7. Export limitations of this environment

| Wanted | Available | Alternative provided |
|---|---|---|
| Runnable prototype outside the canvas | The canvas runtime `support.js` and the canvas type's files are not exportable | `tools/preview/` unofficial runtime; source unchanged |
| Screenshots from the canvas | The published canvas needs sign-in; automated capture was not possible | 77 local-runtime renders of the real source, labelled as such |
| Hands-on acceptance in the canvas | Pending (product owner) | Automated logic pass, structural check, and render checks (`VERIFICATION.md`) |
| Figma file or static design renders | Not part of this design (the design is the coded prototype) | Tokens, icons, screenshots and specs extracted from the source |
| Audit board updated with handoff corrections | Would change the approved prototype | Corrections kept in `audit/` and the report |

## 8. Final verification checklist

Automated checks: run `python tools/verify/verify_package.py` (results in [VERIFICATION.md](../VERIFICATION.md)).

| Check | Status |
|---|---|
| Prototype source byte-identical to the published v2 (17 files) | ✅ automated |
| Logic pass on all 16 artboards: 0 runtime errors, 0 binding issues | ✅ automated |
| Structural check: canvas index matches files; tags and template rules | ✅ automated (one known false positive, documented) |
| Audit board data matches the audit files (v2 status) | ✅ automated |
| 189 findings, each with ID, severity, screens, problem, fix, status, evidence | ✅ automated + report |
| Every partly fixed finding maps to a production requirement | ✅ automated |
| 11 required production requirements present with acceptance criteria (+ REQ-12) | ✅ automated |
| All 16 screens at 1440×900 and 1280×720 + 45 states; no runtime errors while capturing | ✅ automated |
| Screenshots labelled as local-runtime renders, not canvas captures or mockups | ✅ |
| All required documents present; all relative links resolve | ✅ automated |
| Simulated features listed (AI generation, voice synthesis, background removal, rendering, downloads, cloud calls) | ✅ PROTOTYPE_LIMITATIONS §1 |
| Lack of cross-screen state and persistence documented | ✅ PROTOTYPE_LIMITATIONS §2 |
| Commands in the README exist and were run in this package | ✅ |
| Hands-on review of the published canvas in Play mode | ⏳ pending (product owner) |
| Screen-reader test (NVDA / Narrator) | ⏳ not done; production task |
| Performance with real assets | ⏳ not applicable to the prototype; REQ-07 |

## 9. Readiness assessment

| Area | Readiness | Comment |
|---|---|---|
| Visual design and design system | **Ready** | Tokens with measured contrast, type, spacing, icons and components are specified and extracted; remaining inconsistencies are listed (REQ-12) |
| Screens and flows | **Ready** | All 16 artboards documented; the 9-step flow is connected end to end in the prototype |
| Interaction behaviour | **Ready with gaps** | Editor, timeline, keyframes, AI Director, voice and export behaviour are specified from the source; shortcut map and layer/track order still need decisions (REQ-03, REQ-04) |
| Architecture: shared state, routing, persistence | **Not started** | Prototype format cannot express it; specified in REQ-01, REQ-05, REQ-10 and the data model in MOCK_DATA_SPEC |
| Real engines (animation, AI, voice, render) | **Not started** | All simulated; specified in REQ-07…REQ-11 |
| Audit closure | **Ready for tracking** | 176 fixed, 13 partly fixed with owners in the requirements, 21 new discrepancies logged |
| Acceptance | **Pending** | Hands-on review in the canvas by the product owner |

**Verdict:** the design is ready to hand to engineering as the reference for an Electron + React rebuild. Start with REQ-01 (shared state) and REQ-10 (persistence); keep the prototype as the visual and behavioural reference, and check each screen against its screenshot and the INTERACTION_SPEC.

## 10. Continuing with Claude Code

1. Put this folder in your repository (for example as `design/`) and commit it; `.gitattributes` keeps the prototype bytes unchanged.
2. Run `python tools/verify/verify_package.py` after checkout to confirm nothing changed.
3. Ask Claude Code to read `docs/DESIGN_HANDOFF.md`, `docs/PROTOTYPE_LIMITATIONS.md` and `docs/PRODUCTION_HANDOFF_REQUIREMENTS.md` first, then implement one requirement at a time against its acceptance criteria, using `node tools/preview/serve.js` to compare with the prototype.
4. Do not edit `prototype/project/`; it is the approved reference. Record new design decisions in `docs/`.
