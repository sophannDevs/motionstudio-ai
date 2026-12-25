# User guide (outline)

The planned outline of the end-user guide. **No version of MotionStudio AI can be installed yet, and none of the workflows below is available.** Each section is written when its feature is built and accepted. Until then, each section states its planned content and its status.

- **Status:** DRAFT (outline only) · **Responsible role:** Product Manager · **Date:** 2026-12-11
- **Related:**
  - [USER_FLOWS.md](../01-product/USER_FLOWS.md): the flows this guide will teach
  - [MVP_SCOPE.md](../01-product/MVP_SCOPE.md) · [TROUBLESHOOTING.md](TROUBLESHOOTING.md)
- **Rule:** the guide never describes a feature as available before the feature meets its acceptance criteria ([ACCEPTANCE_CRITERIA.md](../06-quality/ACCEPTANCE_CRITERIA.md)). Simulated or preview-only features are named as such (design principle 3, `design/docs/DESIGN_OVERVIEW.md:23`).

## Planned sections

| # | Section | Covers (planned) | MVP tier | Status |
|---|---|---|---|---|
| 1 | Install and first run | Installation on Windows 11, first-run setup, hardware check, where data and models are stored | Must | Not available |
| 2 | Create and manage projects | New project (format, fps, aspect), open, save, autosave, recover, recent projects | Must | Not available |
| 3 | Import assets | Images and audio, copy or link, the asset library, missing media and relinking. Clearing a plain background from many pictures: what can be cleared, Tolerance, Trim edge and leftover spots (Should, Phase 16A) | Must | Not available |
| 4 | Characters | Static and cut-out characters: parts, pivots, expressions, mouth shapes. Background removal if the AI slice ships. Sorting many pictures into a character, and correcting a label later (Should, Phase 16A). Saving a character as a folder and adding it to another project | Must; background removal Should | Not available |
| 5 | Animate | Layers, transforms, keyframes, easing, motion presets, the camera | Must | Not available |
| 6 | The timeline | Tracks, clips, trim, split, snap, ordering, in/out range, playback | Must | Not available |
| 7 | Dialogue and voice | Dialogue lines, local voice generation, takes, basic lip sync. Mouths that follow how loud a sound is, which is not lip sync. Syncing voices to the scenes: what is kept, what is asked first | Should (gated by the proof of concept) | Not available |
| 8 | AI Director | Prompting, reviewing a plan, applying it, undoing it | Should (gated by the proof of concept) | Not available |
| 9 | Preview | Playback, preview resolution, range loop | Must | Not available |
| 10 | Export | Presets, formats available in the shipped encoder build, range, the export queue | Must (MP4) | Not available |
| 11 | AI models | Installing, removing and checking compatibility; Local only mode | Should | Not available |
| 12 | Keyboard shortcuts | The shortcut registry and how to customize it | Must | Not available |
| 13 | Troubleshooting | Link to [TROUBLESHOOTING.md](TROUBLESHOOTING.md) | Must | Planned behaviour only |
| 14 | Templates | Choosing the library folder, saving a scene or a project as a template, what is copied and what is not, finding and deleting templates. Starting a project from one, and sharing them, are planned | Should (Phase 16) | Not available |

---

## Change history

| Date | Change |
|---|---|
| 2026-12-11 | Created in Phase 5 as an outline |
| 2026-12-23 | Row 4: character packages added to the planned content (DEV-213) |
| 2026-12-24 | Row 7: mouths that follow the sound added to the planned content (DEV-222) |
| 2026-12-25 | Row 14 added: templates (DEV-231) |
| 2026-12-25 | Row 7: syncing voices to the scenes added to the planned content (DEV-254) |
| 2026-12-25 | Row 4: sorting pictures into a character added to the planned content (DEV-241) |
| 2026-12-25 | Row 3: clearing plain backgrounds added to the planned content (DEV-242) |
