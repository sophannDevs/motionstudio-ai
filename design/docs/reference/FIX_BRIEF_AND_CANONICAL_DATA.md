> **Archived as used.** This is the brief given to the implementers who produced v2. Paths in it point to the original working folder; in this package they map to: `…/ms/project/` → `prototype/project/`, `…/brief.md` → `docs/reference/ORIGINAL_PRODUCT_BRIEF.md`, `…/findings.md` → `audit/findings.md`, `…/harness.js` → `tools/verify/harness.js`, `…/ms/check.py` → `tools/verify/check.py`. The file-format reference it mentions belongs to the Claude Design canvas and is not redistributed; see `docs/reference/DC_HTML_FORMAT_NOTES.md` for a summary. The canonical demo data below is still the source of truth for mock data (see `docs/MOCK_DATA_SPEC.md`).

# MotionStudio AI prototype — fix brief (shared by every fix agent)

You are improving ONE or TWO screens of an interactive desktop-app prototype ("MotionStudio AI", an AI-assisted 2D animation studio). A UX audit found problems; you fix the ones listed for your screens. Preserve the existing visual identity and everything that already works. Do not redesign from scratch.

Project folder (all screens): `C:/Users/LENOVO/AppData/Local/Temp/claude/s/414275260703/scratchpad/ms/project/`
Original product brief (read the sections relevant to your screens): `C:/Users/LENOVO/AppData/Local/Temp/claude/s/414275260703/scratchpad/brief.md`
Audit findings (one line each, with id, severity, finding, fix): `C:/Users/LENOVO/AppData/Local/Temp/claude/s/414275260703/scratchpad/findings.md`
File format reference: `C:/Users/LENOVO/AppData/Local/Temp/claude/s/414275260703/scratchpad/claude-0/a/00000000-0000-0000-0000-000000000000/scratchpad/artifact-files/3831804f-db3e-4886-bc44-a4e77baf2d6c/artifact-type/reference/format.md` (read it once before editing).

## Hard rules of the file format (".dc.html" artboards)
- Keep `<script src="./support.js"></script>` in `<head>` exactly as is (support.js is NOT in the folder; that's expected).
- Markup lives inside `<x-dc>`; styles in `<helmet><style>`; logic in `<script type="text/x-dc" data-dc-script data-props='…'>` with `class Component extends DCLogic { renderVals(){ return {...}; } }`. Plain JS, no imports, no TypeScript.
- Holes `{{ x }}` / `{{ a.b }}` are dotted lookups of values returned by `renderVals()` (or loop vars). NO expressions in holes (no `{{a?b:c}}`, no `{{!x}}`, no calls). Literals `{{ true }}`/`{{ false }}` are OK.
- `<sc-if value="{{cond}}">`, `<sc-for list="{{arr}}" as="it">`; add `hint-placeholder-count="N"` to every sc-for you add or touch, and `hint-placeholder-val="{{ true }}"` on sc-if that is normally shown. Never put sc-* tags inside `<svg>`, `<select>` or `<table>` (use div grids with role="table"/"row"/"cell" instead of `<table>`). Inside svg, compute attribute values in renderVals.
- Event handlers: `onClick="{{fn}}"`, `onInput`, `onChange`, `onKeyDown`, `onMouseDown` etc. bind to functions returned by renderVals (per-item handlers go on the item objects). `ref="{{setEl}}"` gives you the element.
- NO global listeners: never `window.addEventListener('keydown'…)` / document keydown. Keyboard shortcuts go on a focusable root: `<div tabindex="-1" onKeyDown="{{onKey}}">` and must ignore events from INPUT/TEXTAREA/SELECT. (Temporary `mousemove`/`mouseup` on window during a drag, removed on mouseup, is fine.)
- Each artboard keeps its OWN state. No state is shared between screens; localStorage is not shared; URL hash/query deep links are NOT supported — do not add `X.dc.html#…` links or read `location`. Cross-screen links are plain `<a href="Other.dc.html">` (style the `<a>` as the button; never put a `<button>` inside an `<a>`). Where the audit asks for a deep link, make the target screen's default view the most useful one and/or make the source link's wording honest ("Open Character Studio"), or bring the needed UI into your own screen.
- Icons: inline SVG paths using the existing `.i` class (Lucide-style strokes). Never emoji as icons (a ✓ text glyph inside a badge is OK).
- Accessibility: real `<button>`/`<a href>`/`<input>` with `<label>` or aria-label; icon-only buttons get aria-label + title; toggles use aria-pressed; tabs use role="tab"/aria-selected; status never by colour alone (icon or text too); text contrast ≥ 4.5:1 on its background (muted text #8B93A1 on #171A21/#1D2129 is the lightest grey allowed for small text; never #687181 for text); visible focus (`:focus-visible` outline 2px #9D91F7 — already in most helmets); file inputs must be keyboard reachable (a focusable `<button>` that calls `this.fileEl.click()` on a hidden input, not `<label>` + display:none input); destructive actions need confirm or undo (the toast-with-Undo pattern already exists in these files).
- Simulated features: anything faked (AI generation, model inference, downloads, rendering, cloud calls, analysis results) must be visibly marked. Use the same pill everywhere — copy it from Voice.dc.html's header "Simulated" badge (if your screen lacks it, add it to the header). Toasts that report a fake result end with " (simulated)". Never claim something happened that the UI does not show: if a toast says "added", the item must appear; if you can't make it real, change the wording.

## Layout
- Desktop app, test mentally at 1440×900 and 1280×720. Root: `height:100vh;display:flex;flex-direction:column;overflow:hidden`; header and WorkflowBar fixed at top; the work area `flex:1;min-height:0;display:flex`; each pane scrolls on its own (`overflow:auto;min-height:0`). No whole-page scrolling for editor-style screens (Home may keep its content area scrolling inside a fixed sidebar layout).
- Header (keep each screen's existing header, but make it consistent): MotionStudio logo links to `Home.dc.html` on every screen; show the project chip "How Apache Kafka Works" with a saved indicator where the screen is project-scoped; screen title; right side actions; the Simulated pill.

## Guided workflow (shared component)
The end-to-end flow is: 1 Create project (Home) → 2 Import assets (Library) → 3 Prepare characters (Characters) → 4 Animation prompt (AIStudio) → 5 Storyboard (Storyboard) → 6 Voiceovers (Voice) → 7 Edit timeline (Main) → 8 Preview (Preview) → 9 Export (Export).
Embed the shared bar directly under the header of each workflow screen:
`<dc-import name="WorkflowBar" step="3" hint-size="100%,40px"></dc-import>`
(step = that screen's number; it renders Back / numbered steps / "Next: …" links). AIStudio passes a dynamic step and hides Next because its wizard has its own Continue: `<dc-import name="WorkflowBar" step="{{wfStep}}" show-next="{{ false }}" hint-size="100%,40px"></dc-import>`. Home shows it only inside/after the New Project flow (see Home findings). Do not edit WorkflowBar.dc.html.

## Canonical demo data (use these exact values; fix contradictions you see)
- Project: "How Apache Kafka Works", 16:9, 1920×1080, 30 fps, 01:00 (60 s), saved locally. Scenes: 1 Introduction 0–12 s, 2 The problem 12–24 s, 3 Kafka architecture 24–36 s, 4 Message flow 36–50 s, 5 Summary 50–60 s. 11 dialogue lines (Alex and Mia), 11 subtitle cues.
- Cast (Character Studio list, same names everywhere):
  - Alex — Rigged, 15 bones, IK arms & legs — voice "Alex · warm EN" (VoxCPM2) — skin #E6B48F, shirt #4F7BD8
  - Mia — Sprite, 6 poses, 7 mouth shapes — voice "Mia · bright EN" (VoxCPM2) — skin #F0C3A0, shirt #2FB5A6
  - Teacher Kim — Static, 1 image, not rigged — voice "Jiwoo · Korean" (VoxCPM2)
  - Robo Guide — Rigged but auto-rig FAILED (needs review; matches Models › Task center error) — voice "Narrator · calm EN"
  - Sophea (សុភា) — Rigged, 15 bones — voice "Sophea · Khmer" (VoxCPM2)
  - Narrator — voice only, no character.
- Voice profiles (Voice Library, same labels everywhere): Alex · warm EN, Mia · bright EN, Narrator · calm EN, Sophea · Khmer, Jiwoo · Korean (all VoxCPM2, local); Piper · fast EN (Piper, local, no emotion/pitch control); Studio Pro (cloud, paid, not configured → link to Models.dc.html "Processing & cloud"). A cloned voice exists only after the clone-with-consent flow creates it.
- Hardware (illustrative, label as such): Ryzen 7 7840HS, RTX 4060 Laptop 8 GB VRAM, 32 GB RAM, 512 GB SSD, 364 GB free.
- Local models: 12 in the catalogue, 7 installed (one of them, MediaPipe Pose, has an update), BiRefNet download failed, SAM 2 / Qwen2.5 14B / image-to-video not installed (image-to-video needs 16 GB VRAM → incompatible here). Model folder: `D:\MotionStudio\Models`. Use "7 of 12 local models installed · 1 update" wherever a summary is shown.
- Expression set (shared): Neutral, Happy, Sad, Surprised, Angry, Thinking, Serious, Wink. Mouth shapes (shared): Closed/Rest, A/I, E, O, U, M/B/P, F/V.
- Paths (Windows): projects `D:\MotionStudio\Projects`, models `D:\MotionStudio\Models`, exports `D:\MotionStudio\Exports`, cache `D:\MotionStudio\Cache`. Installed models use 7.6 GB.
- Processing modes (exact names): "Local only", "Hybrid", "Cloud only". Paid cloud requests ALWAYS ask for confirmation (no price threshold option).
- App version: "MotionStudio AI 0.9.0 · prototype".
- Background tasks (one shared list; Main's task popover, Models › Task center and Export › Export Manager must agree; GPU limit is 2 tasks at once):
  - Running: "Export · YouTube 1080p" (H.264 NVENC, GPU, 42%); "Voiceover · Mia line 09" (VoxCPM2, GPU, 64%).
  - Queued: "Background removal · Teacher Kim" (U²-Net, waiting for a free GPU slot); "Export · TikTok 9:16" (queued).
  - Failed: "Auto-rig · Robo Guide" (MediaPipe Pose, "No full body found · confidence 0.21"; fix link → Characters); "Export · Office loop GIF" ("Palette generation ran out of memory at frame 114").
  - Done: "Proxy render · Scene 04", "Subtitles · Whisper small (11 cues)".
- Keyboard shortcuts: Settings › Keyboard shortcuts is the master list; Main must implement what it lists. Timeline zoom is "+ / −" (no Ctrl); F = fullscreen preview; Ctrl+K = command palette; Ctrl+E = export; Ctrl+, = settings.

## Style tokens to reuse (do not invent new ones)
bg #111318 / panels #171A21 / cards #1D2129 / raised #252A34 / borders #262B35 #303641 #363C48; text #F1F3F5, secondary #C5CAD3, muted #8B93A1, accent text #9D91F7/#B9B0FA; primary button #6C5CE7; teal #36CFC0; success text #5BD38A/#7EE2A8; warning #F5A524 (text #F5B84A); error #EF5350 (text #FF9EA2). Font Inter with 'Noto Sans Khmer','Noto Sans KR' fallbacks. Reuse each file's existing helmet classes (.btn .pri .ib .inp .lbl .chip .card .tg …).

## Verify before you finish (mandatory)
From `C:/Users/LENOVO/AppData/Local/Temp/claude/s/414275260703/scratchpad` run:
`node harness.js ms/project YourFile.dc.html` — must report `errors 0`. It renders the template, fires every handler two levels deep and lists binding issues; fix every real one (a missing optional key inside a hidden sc-if is fine, but prefer returning `''`/`null` explicitly). Also run `python check.py` and fix anything it reports for your files (it may report `'false'` in Main — ignore that one). Re-read your diff for unbalanced tags. Work only in your own files; do NOT edit other screens, WorkflowBar.dc.html, canvas.json, or publish anything.

## Report back (keep it short; this is used to fill the audit board)
1. One line per finding id you were given: `ID | F (fixed) / P (partly) / D (deferred) | what you did or why deferred, ≤ 18 words`.
2. Any new links you added to other screens, and any change other screens must follow (e.g. a renamed label).
3. Harness and check.py results (paste the summary line).
