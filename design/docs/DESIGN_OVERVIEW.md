# Design overview · MotionStudio AI v2

## Product in one paragraph

MotionStudio AI is a **local-first desktop studio for AI-assisted 2D animated videos**: explainers, lessons, stories and social clips. A user imports backgrounds, characters, objects and audio, writes a script or a prompt, and the AI drafts an editable project (storyboard, character motion, dialogue, voiceovers, camera moves, subtitles and timeline keyframes). Everything the AI produces stays editable in a professional layer-and-keyframe editor, then is previewed and exported for YouTube, Shorts, TikTok, Reels and more. AI runs on the user's own machine by default (Qwen via Ollama, VoxCPM2, U²-Net, SAM 2, MediaPipe, Whisper, Rhubarb); cloud providers are optional and every paid request is confirmed. The product is multilingual from the start (English, Khmer, Korean).

Inspirations named in the brief: CapCut Desktop (editing flow), After Effects (layers and keyframes), Character Animator (characters), Figma (properties and canvas), DaVinci Resolve (workspaces), prompt-driven AI tools. The visual identity is original.

## Status of this design

| Item | Value |
|---|---|
| Version | v2 (after a 189-finding UX audit of v1), approved for handoff |
| Live prototype | Claude Design canvas, artifact `3831804f-db3e-4886-bc44-a4e77baf2d6c`, version `1796966646-621a` (see DESIGN_HANDOFF for the link) |
| Source in this package | `prototype/project/` (16 artboards + `canvas.json`), byte-identical to the published version (`prototype/live-v2-sha256.txt`) |
| Demo project | "How Apache Kafka Works": 16:9, 1920×1080, 30 fps, 60 s, Alex and Mia, 5 scenes |
| Audit | 189 findings: 176 fixed, 13 partly fixed (see AUDIT_REPORT) |

## Design principles

1. **Guided, never locked.** A 9-step workflow (Create → Import → Characters → Prompt → Storyboard → Voices → Timeline → Preview → Export) is always visible on step screens through the Workflow bar, but every screen is also reachable directly.
2. **AI drafts, the user decides.** AI output is shown as a plan, then applied as ordinary, editable layers, clips and keyframes in one undoable step. "Preview only" and "Not supported" are stated plainly.
3. **Honest about what is real.** Simulated features carry a visible **Simulated** pill (and "(simulated)" in messages); illustrative hardware and model numbers are labelled; no fake success.
4. **Local first, cost visible.** Local only is the default; Hybrid and Cloud only are explicit choices; API keys live only in AI Models; every paid request asks first and spending limits block by default.
5. **Undo first.** Destructive actions are undoable with a toast; confirmations are reserved for what cannot be undone.
6. **Desktop density with accessibility.** Compact controls (26/28/32 px), keyboard paths for everything frequent, visible focus, 4.5:1 text contrast, status shown with icon and text, not colour alone.
7. **Multilingual content.** Khmer and Korean text, voices, subtitles and lexicon entries are first-class; font fallbacks are part of the type stack.

## Information architecture

```
Start            Welcome (first run) · Home (projects, New project, help)
Create           Library (assets, motion, effects & transitions, templates)
                 Characters (Character Studio: cutout, parts, rig, expressions, voice, lip sync)
                 AIStudio (script/prompt → mapping → scenes → voices → plan → generate)
                 Storyboard (scene editing)
                 Voice (conversation, generate, voice library & cloning, lip sync)
Edit             Main (editor: canvas, layers, inspector, timeline, AI Director)
                 AudioText (audio mixer, subtitles, titles & text)
Deliver          Preview (playback review, notes, export check) · Export (dialog, Export Manager)
System           Models (local models, processing & cloud, task center) · Settings (preferences, shortcuts, help)
Reference        DesignSystem (in-app design reference) · Audit (findings board) · WorkflowBar (shared component)
```

### Navigation map (links present in the source)

| From | Links to |
|---|---|
| Welcome | Home, Main, Models |
| Home | AIStudio, Characters, Export, Library, Main, Models, Preview, Settings, Storyboard, Voice |
| Library | Characters, Home, Main (+ Workflow bar) |
| Characters | AIStudio, Home, Library, Main, Models, Voice (+ Workflow bar) |
| AIStudio | Characters, Home, Main, Storyboard, Voice (+ Workflow bar) |
| Storyboard | AIStudio, Characters, Home, Main, Voice (+ Workflow bar) |
| Voice | Home, Main, Models (+ Workflow bar) |
| Main | AIStudio, AudioText, Characters, DesignSystem, Export, Home, Library, Models, Preview, Settings, Storyboard, Voice, Welcome (+ Workflow bar) |
| AudioText | Home, Main (+ Workflow bar) |
| Preview | Export, Home, Library, Main (+ Workflow bar) |
| Export | Home, Main, Models, Preview (+ Workflow bar) |
| Models | Characters, Export, Home, Main, Settings |
| Settings | AIStudio, AudioText, Characters, Export, Home, Main, Models, Preview, Storyboard, Voice, Welcome |
| DesignSystem | Home, Main (embeds WorkflowBar as a demo) |
| Workflow bar | the 9 step screens: Home, Library, Characters, AIStudio, Storyboard, Voice, Main, Preview, Export |

All links open the target in its default state (no parameters; REQ-05).

## Screen shell and layout

- **Window:** fixed `100vh` shell; no whole-page scrolling on tool screens; each pane scrolls on its own. Target 1440×900, minimum 1280×720.
- **Header:** logo → Home, screen title, project chip "How Apache Kafka Works · Saved locally" on project screens, Simulated pill, right-aligned actions. (Heights still vary: X23 → REQ-12.)
- **Workflow bar (40 px):** under the header on step screens: Back · steps 1–9 (✓ done, current marked) · "Next: …".
- **Editor (Main):** menu bar and toolbar; left tool rail with 13 asset categories; resizable assets/layers column; canvas with camera/stage view, rulers, grid, safe areas; inspector (Properties / Animation / Effects); timeline with 13 tracks, ruler, playhead, in/out; status bar; AI Director drawer; six workspace presets (Standard Editing, Animation, AI Director, Character Animation, Audio Editing, Fullscreen Preview).
- **Dialogs and drawers:** modal dialogs for creation and confirmation, right drawers for help and AI Director, toasts bottom-centre with one action.

## Visual identity (summary; full spec in DESIGN_SYSTEM)

- **Dark by default** (#111318 app, #171A21 panels, #1D2129 cards, #252A34 raised), light theme specified.
- **Accent:** violet #7C6CF2 (UI) / #6C5CE7 (primary buttons) / #9D91F7 (text, focus ring); teal #36CFC0 as the AI accent; amber #F5A524 for warnings and the Simulated pill; red #EF5350 for errors; pink #EF5DA8 playhead.
- **Type:** Inter with Noto Sans Khmer and Noto Sans KR fallbacks; 11–13 px UI text, tabular numbers for time.
- **Icons:** Lucide-style inline SVG, 24×24 grid, 1.8 stroke, drawn at 14–16 px (`assets/icons/`, 129 icons).
- **Timeline colour coding:** background, character, object, effect, text, subtitle, voiceover, music, SFX, camera each have a fixed colour (`assets/tokens/`).
- **Illustration:** CSS-drawn flat characters and office scenes stand in for user assets.

## What changed from v1 to v2

- Audit of all screens against the brief: 189 findings (8 Critical, 42 High, 99 Medium, 40 Low).
- **Workflow:** the 9-step flow now connects end to end (Create → … → Export) with the shared Workflow bar and Back/Next on every step screen; Home's New project shows a "Project created" step instead of jumping into the demo.
- **New screens:** Preview & review (step 8); the Audit board; the Workflow bar component.
- **Editor:** real per-property keyframes, an AI Director that produces undoable plans, one shortcut registry with a command palette (Ctrl+K), resizable panels, save state, task popover.
- **Trust:** Simulated labelling everywhere, honest copy, no paid-request threshold, zero usage until a provider is connected, canonical demo data across screens.
- Remaining gaps are listed in PROTOTYPE_LIMITATIONS and carried into PRODUCTION_HANDOFF_REQUIREMENTS.

## Canvas layout (`canvas.json`)

| Row | Boards (left → right) |
|---|---|
| 0 · Audit & shared components | Audit · WorkflowBar |
| 1 · Start & edit | Main · Home · Welcome · Preview |
| 2 | AIStudio · Storyboard · Library |
| 3 | Characters · Voice · AudioText |
| 4 | Export · Models · Settings · DesignSystem |

All boards are 1440×900 (WorkflowBar 1440×40), interactive, and fill the viewport in Play mode.

## Where to read next

| Need | Document |
|---|---|
| Every screen, its features and status | SCREEN_INVENTORY.md |
| Tokens, type, spacing, components' look | DESIGN_SYSTEM.md |
| Components to build, with props | COMPONENT_INVENTORY.md |
| How it behaves (canvas, timeline, keyframes, shortcuts…) | INTERACTION_SPEC.md |
| End-to-end and supporting flows | USER_FLOWS.md |
| Demo data and production data model | MOCK_DATA_SPEC.md |
| What is simulated or missing | PROTOTYPE_LIMITATIONS.md |
| Findings, status, evidence | AUDIT_REPORT.md |
| What production must build | PRODUCTION_HANDOFF_REQUIREMENTS.md |
