# MotionStudio AI · design v2 handoff package

The approved v2 prototype of **MotionStudio AI** (a local-first desktop studio for AI-assisted 2D animated videos), with everything needed to continue it as a real Electron + React + TypeScript app: the unchanged prototype source, a local preview, screenshots, extracted tokens, icons and demo data, the full audit history, specifications and production requirements.

**Start with [`docs/DESIGN_HANDOFF.md`](docs/DESIGN_HANDOFF.md)**, the main index.

> **This is a prototype.** AI generation, voice synthesis, background removal, rendering, model downloads and cloud calls are simulated, nothing is saved except a few preferences, and screens do not share state. See [`docs/PROTOTYPE_LIMITATIONS.md`](docs/PROTOTYPE_LIMITATIONS.md).

## Folder structure

```
README.md                  this file
VERIFICATION.md            result of the package checks (generated)
FILE_INVENTORY.md          every file with size and SHA-256 (generated)
prototype/
  project/                 the 16 approved .dc.html artboards + canvas.json — unchanged, do not edit
  live-v2-sha256.txt       hashes of the published v2 files
docs/                      handoff documents (index: DESIGN_HANDOFF.md) and reference/
audit/                     189 findings, status logs, handoff corrections, H01–H21, JSON/CSV, report scripts
screenshots/               77 local-runtime renders: 1440x900, 1280x720, Workflow bar strips, states
assets/
  mock-data/               demo data extracted per artboard (JSON) + INVENTORY.md
  icons/                   129 Lucide-style icons (+ variants) as SVG + icons.json
  tokens/                  design-tokens.json, tokens.css
tools/
  preview/                 local server, viewer and unofficial runtime; screenshot capture
  verify/                  logic harness, structural check, package verification; archived session scripts
  extract/                 regenerates assets/ and audit/findings.json|csv from the source
```

## Requirements

| For | Needs |
|---|---|
| Viewing the prototype locally | Node.js 22 or newer (no npm install; no dependencies) and a browser |
| Running the checks and the audit report | Node.js 22+, Python 3.9+ (standard library only) |
| Recapturing screenshots | Node.js 22+ and Google Chrome or Microsoft Edge (set `CHROME=<path>` if it is not found) |

## Open the prototype

**Published canvas (the approved original).** Open the Claude Design artifact and use Play mode: https://claude.ai/artifact/7wTnRPM3uopvkNCR8KLjj9 (sign-in required).

**Locally.** The `.dc.html` files need the canvas runtime (`support.js`), which cannot be exported, so they do not open by double-clicking. This package includes an unofficial minimal runtime instead:

```
node tools/preview/serve.js
```

Then open http://127.0.0.1:4173/ (another port: `node tools/preview/serve.js 5000`). The start page lists the screens in workflow order. Every screen is interactive; links between screens work.

Direct links: `http://127.0.0.1:4173/tools/preview/viewer.html?board=Main` (any artboard name). The viewer also accepts `state=<JSON>` to open a screen in a given state, as used by the screenshot definitions in `tools/preview/shots.js`.

## Navigate the prototype

- Each screen is a separate artboard. On the nine step screens the **Workflow bar** under the header shows Back · steps 1–9 · Next.
- Main workflow: **Home** (New Project → Create project) → **Library** (import) → **Characters** → **AI Studio** (script → storyboard → voices) → **Storyboard** → **Voice** → **Editor** (Main) and **Audio & Text** → **Preview** → **Export**.
- System screens: **Welcome** (first run), **Models** (AI models, processing & cloud, task center), **Settings** (preferences, shortcuts, help). Reference: **Design system**, **Audit** (findings board).
- Every screen opens with the demo project "How Apache Kafka Works" in its default state; work done on one screen does not carry to the next.
- Useful keys in the editor: Ctrl+K command palette · Ctrl+J AI Director · Space play · S split · I / O in/out · Ctrl+Z / Ctrl+Shift+Z undo/redo · ? shortcuts.

## Run the checks

```
python tools/verify/verify_package.py
```

Runs everything below and writes `VERIFICATION.md` and `FILE_INVENTORY.md`; exit code 1 on any failure. Individual tools:

```
node tools/verify/harness.js prototype/project
```
Logic pass on all 16 artboards: mounts each component with browser stand-ins, renders, fires every handler; reports runtime errors and unbound template holes. Add a file name to test one artboard (`node tools/verify/harness.js prototype/project Main.dc.html`).

```
python tools/verify/check.py
```
Structural check: canvas index vs files, runtime tag, links, template rules, tag balance. One known note on AIStudio (a `false` literal) is a false positive.

```
python audit/build_audit.py
```
Checks that the findings embedded in the Audit artboard match `audit/` (read-only by default).

```
python audit/build_report.py
```
Regenerates `docs/AUDIT_REPORT.md` from `audit/` and re-runs the harness and check as evidence.

```
node tools/extract/extract.js
```
Regenerates `assets/mock-data`, `assets/icons`, `assets/tokens` and `audit/findings.json|csv` from the source. Then `node tools/extract/mock-inventory.js` rebuilds `assets/mock-data/INVENTORY.md`.

```
node tools/preview/capture.js
```
Recaptures all screenshots with headless Chrome or Edge (`--only Main` for a subset, `--sizes 1440x900` for one size).

## What is simulated

| Simulated | Real in the prototype |
|---|---|
| AI script/storyboard generation, AI Director plans (rule-based), regenerate | All layout, navigation, dialogs, menus, keyboard and focus handling |
| Voice synthesis, cloning, lip-sync detection | Editing inside a screen: canvas, layers, keyframes, timeline, storyboard, cues, mixer, export settings, shortcuts |
| Background removal, auto-rig, pose detection | Undo/redo; validation and estimates |
| Speech recognition, translation | Reading names/sizes/previews of files you pick |
| Rendering and export, model downloads, hardware detection | SRT/VTT subtitle download (Audio & Text) |
| Cloud provider calls, usage, task progress; saving and opening projects | Preferences in local storage (Home, Welcome, Settings) |

Simulated features show an amber **Simulated** pill or "(simulated)". Details: [`docs/PROTOTYPE_LIMITATIONS.md`](docs/PROTOTYPE_LIMITATIONS.md).

## Known limitations of this package

- The canvas runtime `support.js` is not included (not exportable); `tools/preview/dc-lite.js` is an unofficial approximation of it.
- Screenshots are renders of the unchanged source by that local runtime, not captures of the canvas and not static mockups.
- Hands-on review in the official canvas is pending; verification so far is automated.
- 13 audit findings are partly fixed and 21 further discrepancies (H01–H21) were found at handoff; all are mapped to production requirements.

## Files to inspect first

1. [`docs/DESIGN_HANDOFF.md`](docs/DESIGN_HANDOFF.md): index, checklist, readiness.
2. [`docs/PROTOTYPE_LIMITATIONS.md`](docs/PROTOTYPE_LIMITATIONS.md): what is not real.
3. [`docs/PRODUCTION_HANDOFF_REQUIREMENTS.md`](docs/PRODUCTION_HANDOFF_REQUIREMENTS.md): what to build, in what order.
4. [`docs/SCREEN_INVENTORY.md`](docs/SCREEN_INVENTORY.md) and [`docs/INTERACTION_SPEC.md`](docs/INTERACTION_SPEC.md): screen-by-screen behaviour.
5. [`prototype/project/Main.dc.html`](prototype/project/Main.dc.html): the editor, the largest and most complete artboard. Format notes: [`docs/reference/DC_HTML_FORMAT_NOTES.md`](docs/reference/DC_HTML_FORMAT_NOTES.md).

## Rules for this repository

- Do not edit `prototype/project/`. It is the approved reference; `verify_package.py` fails if a byte changes, and `.gitattributes` stops Git from converting its line endings.
- Record design decisions and requirement changes in `docs/`; regenerate `docs/AUDIT_REPORT.md` with the script rather than editing it by hand.
