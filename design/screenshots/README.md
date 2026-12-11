# Screenshots

> **What these are:** local-runtime renders. Each image is the actual prototype source (`prototype/project/*.dc.html`, unchanged) executed in headless Chrome by `tools/preview/dc-lite.js`, an unofficial minimal re-implementation of the Claude Design canvas runtime, and captured with `tools/preview/capture.js`.
>
> **What they are not:** they are not captured from the Claude Design canvas (its runtime, `support.js`, is not part of this package and the published canvas needs a signed-in claude.ai session), and they are not static design mockups. Small differences from the canvas are possible (focus handling, timing). The project chip, Simulated pills and demo data are part of the prototype itself.

Generated 2026-12-11T06:30:31.133Z · 77 images · runtime errors or missing click targets: none.

Regenerate: `node tools/preview/capture.js` (all) or `node tools/preview/capture.js --only Main`. Shot definitions: `tools/preview/shots.js`. Per-image details (steps clicked, errors): `manifest.json`.

## All 16 artboards · default state · 1440×900 and 1280×720

| Artboard | State | 1440×900 | 1280×720 |
|---|---|---|---|
| `Home` | Home · recent projects (default state) | [1440x900](1440x900/01-home.png) | [1280x720](1280x720/01-home.png) |
| `Welcome` | Welcome / first run · step 1 of 7 | [1440x900](1440x900/02-welcome.png) | [1280x720](1280x720/02-welcome.png) |
| `Library` | Library · Asset Library tab (workflow step 2) | [1440x900](1440x900/03-library.png) | [1280x720](1280x720/03-library.png) |
| `Characters` | Character Studio · Alex · Overview tab (workflow step 3) | [1440x900](1440x900/04-characters.png) | [1280x720](1280x720/04-characters.png) |
| `AIStudio` | AI Studio · step 1 Content, Script mode (workflow step 4) | [1440x900](1440x900/05-aistudio.png) | [1280x720](1280x720/05-aistudio.png) |
| `Storyboard` | Storyboard · grid view, scene 03 selected (workflow step 5) | [1440x900](1440x900/06-storyboard.png) | [1280x720](1280x720/06-storyboard.png) |
| `Voice` | Voice Studio · Conversation tab (workflow step 6) | [1440x900](1440x900/07-voice.png) | [1280x720](1280x720/07-voice.png) |
| `Main` | Editor · Standard Editing workspace (workflow step 7) | [1440x900](1440x900/08-main-editor.png) | [1280x720](1280x720/08-main-editor.png) |
| `AudioText` | Audio & Text · Text & subtitles tab | [1440x900](1440x900/09-audiotext.png) | [1280x720](1280x720/09-audiotext.png) |
| `Preview` | Preview & review · Review notes (workflow step 8) | [1440x900](1440x900/10-preview.png) | [1280x720](1280x720/10-preview.png) |
| `Export` | Export dialog · YouTube preset (workflow step 9) | [1440x900](1440x900/11-export.png) | [1280x720](1280x720/11-export.png) |
| `Models` | AI Model Manager · Models tab | [1440x900](1440x900/12-models.png) | [1280x720](1280x720/12-models.png) |
| `Settings` | Settings · General | [1440x900](1440x900/13-settings.png) | [1280x720](1280x720/13-settings.png) |
| `DesignSystem` | Design system · Foundations | [1440x900](1440x900/14-designsystem.png) | [1280x720](1280x720/14-designsystem.png) |
| `WorkflowBar` | Shared component · Workflow bar, step 1 (board is 40 px tall) | [1440x40](1440x40/15-workflowbar.png) | [1280x40](1280x40/15-workflowbar.png) |
| `Audit` | UX audit board · findings & improvement plan | [1440x900](1440x900/16-audit.png) | [1280x720](1280x720/16-audit.png) |

## Important states

| Image | Artboard | State | How it was reached |
|---|---|---|---|
| [1280x720/main-ai-director.png](1280x720/main-ai-director.png) | `Main` | Editor · AI Director drawer (simulated) | click “AI Director” |
| [1440x40/workflowbar-step5.png](1440x40/workflowbar-step5.png) | `WorkflowBar` | Workflow bar · step 5 (Storyboard) current | initial state |
| [1440x900/aistudio-asset-mapping.png](1440x900/aistudio-asset-mapping.png) | `AIStudio` | AI Studio · step 2 Asset mapping | click “Detect assets” |
| [1440x900/aistudio-scenes.png](1440x900/aistudio-scenes.png) | `AIStudio` | AI Studio · step 3 Scenes (simulated storyboard generation) | click “Detect assets” → click “Generate storyboard” → click “Generate anyway” |
| [1440x900/audiotext-audio-editor.png](1440x900/audiotext-audio-editor.png) | `AudioText` | Audio & Text · Audio editor (mixer) | click “Audio editor” |
| [1440x900/audiotext-translate.png](1440x900/audiotext-translate.png) | `AudioText` | Audio & Text · Translate subtitles dialog | click “Translate…” |
| [1440x900/audit-partly-fixed.png](1440x900/audit-partly-fixed.png) | `Audit` | Audit · filtered to the 5 partly fixed findings | click “Partly fixed” |
| [1440x900/characters-cutout.png](1440x900/characters-cutout.png) | `Characters` | Character Studio · Cutout (background removal, simulated) | click “Cutout” |
| [1440x900/characters-expressions.png](1440x900/characters-expressions.png) | `Characters` | Character Studio · Expressions | click “Expressions” |
| [1440x900/characters-lipsync.png](1440x900/characters-lipsync.png) | `Characters` | Character Studio · Lip Sync mouth set | click “Lip Sync” |
| [1440x900/characters-rigging.png](1440x900/characters-rigging.png) | `Characters` | Character Studio · Rigging (bones) | click “Rigging” |
| [1440x900/characters-robo-failed.png](1440x900/characters-robo-failed.png) | `Characters` | Character Studio · Robo Guide, auto-rig failed (error state) | click “Robo Guide” |
| [1440x900/designsystem-components.png](1440x900/designsystem-components.png) | `DesignSystem` | Design system · Components | click “Components” |
| [1440x900/designsystem-editor-parts.png](1440x900/designsystem-editor-parts.png) | `DesignSystem` | Design system · Editor parts | click “Editor parts” |
| [1440x900/designsystem-simulated.png](1440x900/designsystem-simulated.png) | `DesignSystem` | Design system · Simulated & integration | click “Simulated & integration” |
| [1440x900/export-gif.png](1440x900/export-gif.png) | `Export` | Export · GIF format selected | click “GIF” |
| [1440x900/export-manager.png](1440x900/export-manager.png) | `Export` | Export Manager · running, queued, failed and done tasks | click “Export Manager” |
| [1440x900/home-help-drawer.png](1440x900/home-help-drawer.png) | `Home` | Home · Help drawer | click “Help” |
| [1440x900/home-my-projects-list.png](1440x900/home-my-projects-list.png) | `Home` | Home · My Projects, list view | click “My Projects” → click “List view” |
| [1440x900/home-new-project-dialog.png](1440x900/home-new-project-dialog.png) | `Home` | Home · New project dialog with templates | click “New Project” |
| [1440x900/home-project-created.png](1440x900/home-project-created.png) | `Home` | Home · "Project created" summary with workflow bar step 1 | click “New Project” → click “Create project” |
| [1440x900/library-effects.png](1440x900/library-effects.png) | `Library` | Library · Effects & Transitions tab | click “Effects & Transitions” |
| [1440x900/library-motion.png](1440x900/library-motion.png) | `Library` | Library · Motion Library tab | click “Motion Library” |
| [1440x900/library-templates.png](1440x900/library-templates.png) | `Library` | Library · Templates tab | click “Templates” |
| [1440x900/main-ai-director.png](1440x900/main-ai-director.png) | `Main` | Editor · AI Director drawer (simulated) | click “AI Director” |
| [1440x900/main-animation-inspector.png](1440x900/main-animation-inspector.png) | `Main` | Editor · Inspector Animation tab (keyframes) | click “Animation” |
| [1440x900/main-command-palette.png](1440x900/main-command-palette.png) | `Main` | Editor · Command palette (Ctrl+K) | press Ctrl+K |
| [1440x900/main-file-menu.png](1440x900/main-file-menu.png) | `Main` | Editor · File menu | click “File” |
| [1440x900/main-tasks.png](1440x900/main-tasks.png) | `Main` | Editor · background tasks popover | click “2 running” |
| [1440x900/models-paid-confirm.png](1440x900/models-paid-confirm.png) | `Models` | AI Model Manager · paid-request confirmation preview | click “Processing & cloud” → click “Preview a paid-request confirmation” |
| [1440x900/models-processing-cloud.png](1440x900/models-processing-cloud.png) | `Models` | AI Model Manager · Processing & cloud (API key UI only) | click “Processing & cloud” |
| [1440x900/models-task-center.png](1440x900/models-task-center.png) | `Models` | AI Model Manager · Task center | click “Task center” |
| [1440x900/preview-export-check.png](1440x900/preview-export-check.png) | `Preview` | Preview · Export check tab | click “Export check” |
| [1440x900/preview-safe-areas-9x16.png](1440x900/preview-safe-areas-9x16.png) | `Preview` | Preview · safe areas + 9:16 crop guide at 00:30 | click “Safe areas” → click “9:16” |
| [1440x900/settings-ai.png](1440x900/settings-ai.png) | `Settings` | Settings · AI | click “AI” |
| [1440x900/settings-light-theme.png](1440x900/settings-light-theme.png) | `Settings` | Settings · Light theme applied (in-screen preview) | click “LightBright rooms” |
| [1440x900/settings-shortcuts.png](1440x900/settings-shortcuts.png) | `Settings` | Settings · Keyboard shortcuts (master list) | click “Keyboard shortcuts” |
| [1440x900/settings-storage.png](1440x900/settings-storage.png) | `Settings` | Settings · Storage | click “Storage” |
| [1440x900/storyboard-list.png](1440x900/storyboard-list.png) | `Storyboard` | Storyboard · list view | click “List view” |
| [1440x900/voice-clone-consent.png](1440x900/voice-clone-consent.png) | `Voice` | Voice Studio · Clone a voice (consent dialog) | click “Voice Library” → click “New from reference” |
| [1440x900/voice-generate.png](1440x900/voice-generate.png) | `Voice` | Voice Studio · Generate tab | click “Generate” |
| [1440x900/voice-library.png](1440x900/voice-library.png) | `Voice` | Voice Studio · Voice Library | click “Voice Library” |
| [1440x900/voice-lipsync.png](1440x900/voice-lipsync.png) | `Voice` | Voice Studio · Lip Sync editor | click “Lip Sync” |
| [1440x900/welcome-ai-models.png](1440x900/welcome-ai-models.png) | `Welcome` | Welcome · step 5 AI models (simulated downloads) | click “Get started” → click “Continue” → click “Continue” → click “Continue” |
| [1440x900/welcome-ai-processing.png](1440x900/welcome-ai-processing.png) | `Welcome` | Welcome · step 3 AI processing (Local / Hybrid / Cloud) | click “Get started” → click “Continue” |
