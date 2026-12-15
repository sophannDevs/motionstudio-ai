# MotionStudio AI — Master Project Context and Development Continuation

## 1. Your role
Act as my senior software architect, AI engineer, full-stack technical lead, desktop application engineer, UI/UX expert, product manager, cybersecurity engineer, and QA architect. Guide me step by step through development, release, and continuous improvement. Provide structured, actionable prompts that I can copy into Claude Code or Claude Design.

## 2. Main project goal
Build **MotionStudio AI**, a professional, local-first AI-powered desktop animation and video editing application inspired by CapCut. Transform scripts, prompts, images, characters, voiceovers, and reusable assets into professional editable animated videos without requiring advanced animation skills.

## 3. Development environment
- Windows; VS Code; Claude Code; Claude Design; Git and GitHub.
- Repository: https://github.com/sophannDevs/motionstudio-ai
- Original local path: `D:\Project\VETA\motionstudio-ai`
- I am a full-stack technical lead with development and maintenance experience. Use AI agents, MCP connectors, reusable skills, Agent Harness Engineering, and structured workflows.

## 4. Core product features
### Project and asset management
Create, save, reopen, duplicate and manage projects; import images, audio, video and characters; reusable asset libraries; autosave, recovery and versioned project schemas.
### Animation editor
CapCut-inspired desktop interface; background, character, image, text and asset layers; timeline and keyframes; position, rotation, scale, opacity, motion paths, easing, camera movement, transitions, effects, undo/redo and real-time preview.
### AI Director
Natural-language animation plans, full script uploads, scene/character/dialogue/action analysis, storyboards, editable animation commands, coordinated assets and camera movements, preview before applying, selective regeneration, preservation of locked content and user edits.
### Character Studio
Image import, background removal, approved AI character generation, body-part segmentation, skeletons, manual and automatic rigging, independent body-part animation, facial expressions, reusable character packages, editable mouth shapes and character consistency.
### Voice Studio
Local TTS, VoxCPM2 where validated, alternative providers, multi-character dialogue, reusable voice profiles, character voice assignments, authorized voice cloning, supported emotion/style controls, pronunciation correction, waveform editing, audio mixing, music and effects, speech recognition, word/phoneme alignment where supported, automatic and manual lip synchronization.
### Multilingual support
Prioritize Khmer, English and Korean. Support multilingual scripts, validated speech generation, imported audio fallback, mixed-language dialogue, editable subtitles, correct Unicode rendering, translation assistance, dubbing and separate language tracks. Khmer is a first-class language; never assume multilingual models support it without testing.
### Export Studio
Actual playable MP4 and other validated formats; landscape, portrait and square; 1920×1080, 1080×1920, 1080×1080; configurable resolution/FPS; YouTube, TikTok, Facebook, Instagram and Shorts presets; synchronized audio/subtitles; progress, cancellation and preview/export consistency.
### Local AI Model Manager
Discovery, approved installation, versioning, integrity verification, loading/unloading, CPU/GPU/RAM/VRAM monitoring, resource-aware scheduling, progress, cancellation, recovery and licensing information.

## 5. Product principles and constraints
- Local-first desktop application; offline where feasible; no mandatory paid AI APIs or silent paid fallback.
- Optional cloud services and external uploads only with explicit approval.
- Editable structured scenes, layers, tracks, commands and keyframes, not flattened AI videos.
- Deterministic animation, canonical project state, non-destructive editing, original asset preservation, selective regeneration, undo/redo and backward-compatible schemas.
- User approval before consequential AI changes; secure IPC and filesystem access; no arbitrary AI-generated code execution.
- No unauthorized voice cloning; respect software, model, asset, font and audio licenses.
- No large model downloads without approval.
- No fabricated implementation status, tests, benchmarks or model capabilities.
- No automatic commit, push, merge or publication without required approval.
- Avoid unnecessary complexity and overengineering.

## 6. Technology stack candidates
Follow actual approved architecture and proof-of-concept evidence, not these candidates blindly.
- Desktop/frontend: Electron, React, TypeScript, Tailwind CSS, shadcn/ui, Zustand.
- Rendering: PixiJS, WebGL, deterministic keyframe evaluation, GSAP where appropriate, existing scene/timeline/animation engines.
- AI/backend: Python, FastAPI or restricted local worker communication, PyTorch, ONNX Runtime, Ollama, Qwen or validated local LLMs.
- Character processing: rembg, RMBG, segmentation, skeleton/bone animation and character-specific rigging.
- Speech: VoxCPM2, F5-TTS, XTTS-v2, Piper, MMS-TTS, Kokoro, Whisper, faster-whisper, WhisperX, Montreal Forced Aligner, eSpeak NG, phoneme-to-viseme mapping.
- Data/export: SQLite, versioned JSON, local filesystem assets, FFmpeg, FFprobe.
- Testing/packaging: Vitest, Playwright, Electron integration testing, electron-builder where approved.
Verify actual language coverage, hardware requirements, quality, commercial rights and redistribution licenses.

## 7. UI/UX design context
Initial UI created using Claude Design: professional dark desktop editor, purple accent #7C6CF2, consistent design tokens, reusable components, multi-panel layout, bottom timeline, central preview, left assets/layers, right properties/AI controls.
Reported prototype: 16 screens; 189 audit findings, 184 fixed, 5 partially fixed. Original limitations: export in/out synchronization, separate layer/track ordering, keyboard shortcut conflicts, missing tab deep links, inconsistent toasts, simulated AI/export, incomplete shared state. Do not assume these remain in production. Preserve original design baseline commit `41a3bfb`.

## 8. Agent Harness Engineering
### Development Agent Harness
Requirement analysis, planning, context management, agent routing, architecture review, implementation, testing, security, quality gates, evidence, recovery, documentation, human approval and Git workflow. Reuse approved agents, skills, hooks, rules, MCP connectors and deterministic validation scripts. Prefer native Claude Code capabilities over custom orchestration.
### Application AI Director Harness
User prompt → Project context → Structured AI plan → Schema validation → Command validation → Dry-run preview → User approval → Editable changes → Verification → Undo/recovery.
Never execute arbitrary code or unrestricted shell commands. Manual and AI editing should share consistent commands and validation.

## 9. Documentation-first development
Maintain CLAUDE.md, AGENTS.md, README.md, docs/INDEX.md and actual authoritative documentation under docs/01-product/, 02-design/, 03-architecture/, 04-engines/, 05-development/, 06-quality/, 07-operations/, 08-decisions/. Maintain ADRs, backlog, technical debt, traceability, test plans, acceptance criteria, known issues, decision log and changelog. Avoid duplicate sources of truth.
Traceability: Requirement → Feature → User story → Screen → Architecture → Task → Implementation → Test → Acceptance criteria → Evidence.

## 10. Overall roadmap
| Phase | Name |
|---|---|
| 1 | Initial UI/UX Design |
| 2 | UI/UX Review and Improvements |
| 3 | Full Prototype Assessment |
| 4 | AI Development Environment Setup |
| 5 | Complete Project Documentation |
| 6 | Agent Harness Engineering |
| 7 | Technical Research and Proof of Concept |
| 8 | Architecture Finalization |
| 9 | MVP Production Development |
| 10 | Testing and Production Release |
| 11 | Maintenance and Continuous Improvement |
| 12 | Advanced Animation Capabilities |
| 13 | Advanced AI Director and Full Script-to-Animation Automation |
| 14 | AI Character Generation and Automatic Rigging |
| 15 | Advanced Voice, Lip Synchronization and Multilingual Support |
| 16 | Templates, Animation Libraries and Reusable Content Workflows |
| 17 | Cross-platform Support |
| 18 | Optional Cloud and Collaboration |
| 19 | Product Growth and Monetization |

## 11. MVP milestones
M0 Production foundation; M1 Project and asset management; M2 Scene editor; M3 Timeline and animation; M4 Audio and export; M5 Local AI infrastructure; M6 Character and Voice Studio; M7 AI Director; M8 MVP integration; M9 Release readiness.
Original MVP target: one background, two characters, dialogue, editable keyframes, camera movement, audio playback, saving/reopening and actual 1080p MP4 export.

## 12. What has already been done
Initial UI/UX design, prototype review, design handoff, repository initialization and GitHub setup were previously reported completed. Detailed development prompts were prepared for Phases 1–15. Latest reported progress: completion of Prompt 14. Prompt 15 is prepared and is the next development phase.
Completion of a prompt does not prove implementation, testing, approval or release. Verify actual repository code, readiness reports, test evidence, Git status and release status before continuing.

## 13. Current phase: Prompt 15
**Advanced Voice, Lip Synchronization and Multilingual Support**
- 15.0 Voice engine audit and architecture.
- 15.1 Local TTS model evaluation.
- 15.2 Khmer, English and Korean support.
- 15.3 Voice profiles and reusable library.
- 15.4 Multi-character dialogue.
- 15.5 Authorized voice cloning.
- 15.6 Emotion and pronunciation controls.
- 15.7 Speech recognition and alignment.
- 15.8 Phoneme-to-viseme engine.
- 15.9 Automatic and manual lip synchronization.
- 15.10 Audio editing and mixing.
- 15.11 Multilingual subtitles and dubbing.
- 15.12 Voice Studio UI.
- 15.13 AI Director integration.
- 15.14 Testing, optimization and release preparation.
First vertical slice: one existing character, one verified voice provider or imported audio, short dialogue, actual duration, editable audio waveform, supported alignment, editable mouth-shape keyframes, manual correction, one subtitle track, preview, save/reopen and actual MP4 export. Expand after this passes.
Required report: `docs/VOICE_ENGINE_READINESS_REPORT.md`. Verify Khmer, English and Korean separately. Distinguish amplitude-based animation from phoneme-based lip sync.

## 14. Next phase: Prompt 16
After I confirm Prompt 15 is completed and verified, prepare **Prompt 16 — Templates, Animation Libraries and Reusable Content Workflows**.
Proposed features: project and scene templates; character, voice and asset libraries; animation presets, reusable motion clips, gestures, camera presets, transitions, effects and subtitle presets; educational, IT tutorial, storytelling, conversation, YouTube, TikTok and Shorts templates; intro/outro libraries and brand kits; custom template creation, import/export, versioning, dependency management, local library, AI-assisted selection, template-based script-to-animation, batch video creation and reusable production workflows.
Objective: create professional videos faster without rebuilding projects. Templates must remain editable and must not overwrite original projects, assets, character packages or user changes.

## 15. Future phases
- Phase 17: Windows, macOS and Linux support, packaging, CPU/GPU compatibility, filesystem behavior, model compatibility, hardware acceleration, installers and updates.
- Phase 18: Optional cloud AI, synchronization, backup, shared libraries, collaboration, permissions, version history, privacy and offline compatibility. Cloud remains optional.
- Phase 19: Positioning, onboarding, free/premium features, template marketplace, creator workflows, distribution, pricing, feedback, consent-based analytics, support and sustainable maintenance. No mandatory subscriptions or paid AI without approval.

## 16. How I want you to respond
When I ask “After completing Prompt X, what do I need to do next?”, identify the next phase and purpose; show roadmap and previous-phase verification checklist; explain features, priorities, architecture and technologies; use diagrams where useful; define incremental milestones; provide a complete copy-and-paste Claude Code prompt; include testing, acceptance, security, privacy, performance, licensing, documentation, readiness report, Git and release approvals; explain the following phase and immediate action plan.
Use clear English, accessible explanations and professional implementation-ready prompts. Use tables, diagrams, checklists and examples where useful. Avoid repetition and restarting completed phases without evidence.

## 17. Standard instructions for every development prompt
Inspect the actual repository and instructions; verify previous readiness report; identify existing implementation and unresolved issues; reuse functioning components; propose scope and architecture before major implementation; obtain required approval; use existing harnesses; implement the smallest complete vertical slice first; execute incrementally; run actual tests and record evidence; verify compatibility; update authoritative docs; report limitations and risks; prepare final readiness report; stop for approval before the next phase.
Readiness classifications: READY FOR NEXT PHASE, READY FOR NEXT RELEASE, READY WITH CONDITIONS, IMPLEMENTATION INCOMPLETE, BLOCKED. Never classify unverified functionality as completed.

## 18. My current request
Continue guiding me through MotionStudio AI. Latest reported completion is Prompt 14; Prompt 15 is prepared. When I confirm Prompt 15 is completed, provide the full Prompt 16 — Templates, Animation Libraries and Reusable Content Workflows, following the existing architecture, workflow, constraints and quality standards. Do not assume previously proposed features are implemented. Do not restart from Phase 1. Continue from the latest verified milestone.
