After completing **Prompt 7 — Technical Research and Proof of Concept**, your next step is **Prompt 8 — Architecture Finalization**.

This is the final preparation phase before you begin developing the real MotionStudio AI application.

In Phase 7, you tested the proposed technologies. In Phase 8, you will use those experimental results to finalize the technology stack, system architecture, database design, animation engines, AI integration, security architecture, and production development plan.

You should no longer make major technical decisions based only on assumptions.

# **1. Your current project roadmap**

1\. Initial UI/UX Design

2\. UI/UX Review and Improvements

2.1. Final Design Handoff

2.2. Repository Initialization

2.3. Git and GitHub Configuration

3\. Full Prototype Assessment

4\. AI Development Environment Setup

5\. Complete Project Documentation

6\. Agent Harness Engineering

7\. Technical Research and Proof of Concept

8\. Architecture Finalization

Next phase

9\. MVP Production Development

10\. Testing and Production Release

The completed statuses assume you have reviewed and approved the results of each previous phase.

# **2. Verify Phase 7 before continuing**

Open:

`docs/POC_READINESS_REPORT.md`

Review the actual technical experiment results before proceeding.

**Phase 7 completion checklist**

0/19

Hardware and development environment assessed

Electron and secure IPC evaluated

Shared application state validated

Project save and reopen tested

Scene rendering evaluated

Deterministic keyframe engine tested

Timeline and camera animation evaluated

Real MP4 export tested

Preview and export consistency evaluated

Local LLM and AI Director evaluated

Background removal evaluated

VoxCPM2 and multilingual voice generation evaluated

Character rigging and lip synchronization evaluated

Performance benchmarks recorded

Security and licensing reviewed

15-second integration demonstration attempted and reviewed

Failed experiments have accepted alternatives or deferrals

Technology decision matrix prepared

Phase 7 changes reviewed and committed

You do not need every advanced AI experiment to pass. However, critical failures must have a viable alternative or an explicitly accepted change to the MVP scope.

Proceed when Claude reports **READY FOR PHASE 8**, or when you have reviewed and accepted the conditions in its readiness report.

# **3. What is Architecture Finalization?**

Architecture finalization converts your experimental results into an approved technical blueprint for production development.

**Phase 7 — Experimental results**

Actual tests, benchmarks, research and limitations

**Passed**

Consider adopting

**Partial**

Improve or restrict

**Failed**

Replace or defer

## **Phase 8 — Final Architecture**

Technology stack

System architecture

Data architecture

Engine architecture

AI architecture

Security architecture

Production roadmap

Testing strategy

**Your approval**

Approve the architecture baseline and MVP scope

**Phase 9 — Production Development**

Build the real MotionStudio AI application

# **4. Proposed MotionStudio AI system architecture**

The following architecture illustrates the direction of your application. Claude Code should revise it based on the actual Phase 7 results.

**MotionStudio AI Desktop Application**

Electron — candidate desktop runtime

### **Presentation Layer**

React · TypeScript · Design System

Dashboard

Project Manager

Storyboard

Animation Editor

Character Studio

Voice Studio

AI Director

Model Manager

Export Studio

### **Application Layer**

Shared Project State

Command Manager

Undo / Redo

Task Scheduler

Project Lifecycle

Event Management

### **Core Engine Layer**

Scene Engine

Animation Engine

Timeline Engine

Character Engine

Camera Engine

Audio Engine

Asset Engine

Subtitle Engine

Export Engine

### **Local AI Layer**

**Application AI Director Harness**

Structured plans · Validation · Approval · Execution

Local LLM

Ollama / Qwen

Voice Generation

VoxCPM2 / alternative

Background Removal

rembg / alternative

Lip Synchronization

Validated local approach

**AI Worker & Resource Manager**

Model loading · Job queue · Memory · Cancellation

### **Infrastructure and Storage**

Project Files

Versioned project schema

Local Database

Metadata and indexing

Asset Storage

Images, audio and video

Model Storage

Local AI model weights

Media Processing

FFmpeg and encoding

Secure IPC

Desktop and worker communication

Conceptual architecture. Component choices and communication boundaries must be approved using Phase 7 evidence.

# **5. Important architecture decisions**

During Phase 8, Claude should finalize the following decisions.

| Architecture area   | Decision required                                |
| ------------------- | ------------------------------------------------ |
| Desktop runtime     | Electron or validated alternative                |
| Frontend            | React and TypeScript architecture                |
| UI components       | Approved design system and reusable components   |
| State management    | Canonical project state and synchronization      |
| Project storage     | JSON, SQLite and asset storage responsibilities  |
| Rendering           | PixiJS or validated alternative                  |
| Animation           | Deterministic keyframe evaluation                |
| Timeline            | Tracks, clips, keyframes and time representation |
| Character engine    | Sprite-based or skeletal animation               |
| AI Director         | Structured command architecture                  |
| Local LLM           | Selected runtime and model                       |
| Voice generation    | VoxCPM2 or validated alternative                 |
| Background removal  | Selected model and license                       |
| Lip synchronization | Supported languages and accuracy                 |
| Python integration  | Worker lifecycle and communication               |
| Export              | FFmpeg pipeline and supported formats            |
| Security            | IPC, file access and AI permissions              |
| Packaging           | Installation, updates and distribution           |
| Performance         | Hardware requirements and resource limits        |

The goal is not to select the most advanced technology in every category. It is to select a combination that can reliably deliver your MVP.

# **6. Prompt 8 — Architecture Finalization**

**Where to use:** Claude Code in VS Code, inside your existing MotionStudio AI repository.

**Objective:** Transform Phase 7 technical evidence into an approved, implementation-ready production architecture.

Copy the complete prompt below.

# MotionStudio AI — Phase 8: Architecture Finalization

## 1. Role

Act as a principal software architect, senior desktop application architect, animation engine architect, local AI systems architect, database architect, security architect, DevOps engineer, QA architect, and technical program manager.

Use the existing MotionStudio AI Development Agent Harness, specialized agents, approved MCP connectors, engineering workflows, quality gates, and project documentation.

Your responsibility is to finalize an evidence-based, maintainable, secure, and implementation-ready production architecture for MotionStudio AI.

Do not begin production application implementation during this phase.

## 2. Project context

MotionStudio AI is a local-first, AI-powered desktop animation and video editing application.

The following preparation phases have been performed or are expected to have been completed:

- Phase 1: Initial UI/UX design.
- Phase 2: UI/UX review and improvements.
- Phase 2.1: Final design handoff.
- Phase 2.2: Repository initialization.
- Phase 2.3: Git and GitHub configuration.
- Phase 3: Full prototype assessment.
- Phase 4: AI development environment setup.
- Phase 5: Complete project documentation.
- Phase 6: Agent Harness Engineering.
- Phase 7: Technical Research and Proof of Concept.

Verify actual completion status and supporting evidence.

The next planned phase is Phase 9 — MVP Production Development.

## 3. Primary objectives

Finalize:

- Product and MVP scope.
- Production technology stack.
- System architecture.
- Application architecture.
- Desktop process architecture.
- Project data architecture.
- Database architecture.
- Shared state architecture.
- Animation engine architecture.
- Scene rendering architecture.
- Timeline architecture.
- Character engine architecture.
- Audio engine architecture.
- AI Director Harness architecture.
- Local AI worker architecture.
- Voice generation architecture.
- Export architecture.
- Security architecture.
- Performance requirements.
- Testing strategy.
- Packaging and distribution strategy.
- Production repository structure.
- Development milestones.
- Implementation tasks and dependencies.
- Architecture decision records.

All consequential architecture decisions must be supported by evidence, clearly identified assumptions, or explicitly accepted trade-offs.

## 4. Load existing project context

Inspect the actual repository and authoritative project documents.

Read:

- CLAUDE.md.
- AGENTS.md.
- README.md.
- docs/INDEX.md.
- Product vision.
- PRD.
- Feature inventory.
- User stories.
- MVP scope.
- UI/UX design documentation.
- Design system.
- Screen specifications.
- Interaction specifications.
- Prototype assessment.
- Component reuse matrix.
- Production handoff requirements.
- Existing architecture documentation.
- Technology stack documentation.
- Project schema.
- Database schema.
- API and IPC specifications.
- Engine specifications.
- AI Director Harness specification.
- Development roadmap.
- Development task inventory.
- Requirement traceability matrix.
- Test plan.
- Acceptance criteria.
- Performance requirements.
- Security documentation.
- Licensing documentation.
- Decision log.
- Known issues.
- DOCUMENTATION_READINESS_REPORT.md.
- HARNESS_READINESS_REPORT.md.
- POC_READINESS_REPORT.md.
- All relevant Phase 7 experiment results and evidence.

Adapt file paths to the actual repository.

Do not recreate existing authoritative documents unnecessarily.

## 5. Verify Phase 7 readiness

Review:

- Experiment registry.
- Experiment results.
- Technology decision matrix.
- Hardware compatibility report.
- Benchmark results.
- Local AI model evaluation.
- Voice quality evaluation.
- Rendering evaluation.
- Integration demonstration report.
- Security findings.
- Licensing findings.
- Known limitations.
- Failed experiments.
- Deferred experiments.
- Remaining blockers.

Classify the readiness of each architecture area as:

- VALIDATED.
- VALIDATED WITH CONDITIONS.
- INSUFFICIENT EVIDENCE.
- FAILED.
- DEFERRED.
- NOT APPLICABLE.

Do not treat isolated component success as proof of complete integration.

Do not treat fixture-based AI functionality as validated model functionality.

If a critical architecture decision lacks evidence, propose a focused follow-up experiment before finalizing that decision.

Do not repeat all Phase 7 experiments unnecessarily.

## 6. Evidence-based architecture principles

Apply the following principles:

- Local-first operation.
- Editable structured animation projects.
- Deterministic animation evaluation.
- Single authoritative project state.
- Clear component boundaries.
- Secure process communication.
- Explicit AI permissions.
- User-controlled AI changes.
- Undoable editing operations.
- Recoverable project persistence.
- Reproducible rendering.
- Consistent preview and export.
- Modular AI model integration.
- Hardware-aware resource management.
- No mandatory paid AI APIs for the intended local core workflow.
- Incremental development.
- Testable architecture.
- Maintainable dependencies.
- Commercial distribution suitability.

Avoid unnecessary distributed systems, microservices, orchestration frameworks, or enterprise infrastructure for a local desktop application.

Prefer the simplest architecture that satisfies the approved requirements.

## 7. Finalize the technology stack

Review each technology candidate against Phase 7 evidence.

Candidates may include:

- Electron.
- React.
- TypeScript.
- Tailwind CSS.
- shadcn/ui.
- Zustand.
- PixiJS.
- Custom deterministic keyframe evaluator.
- Python.
- PyTorch.
- ONNX Runtime.
- Ollama.
- Qwen.
- VoxCPM2.
- rembg.
- SQLite.
- JSON project files.
- FFmpeg.
- Electron Builder.
- Vitest.
- Playwright.

These are candidates, not mandatory selections.

For each selected technology, document:

- Purpose.
- Selected version or supported version range.
- Supporting experiment IDs.
- Observed performance.
- Compatibility.
- Security considerations.
- Software license.
- Model weight license where applicable.
- Commercial distribution considerations.
- Integration complexity.
- Maintenance considerations.
- Alternatives considered.
- Reasons for selection.
- Known limitations.
- Replacement strategy.

Use the following decision statuses:

- APPROVED.
- PROPOSED FOR APPROVAL.
- APPROVED WITH CONDITIONS.
- REJECTED.
- DEFERRED.
- BLOCKED.

Do not mark decisions APPROVED without the required approval.

## 8. Finalize the MVP scope

Review the existing MVP requirements against the technical evidence.

Classify features into:

- P0 — Essential MVP functionality.
- P1 — Important MVP functionality.
- P2 — Post-MVP enhancement.
- P3 — Future functionality.

Evaluate:

- Project creation.
- Project saving and reopening.
- Background and asset importing.
- Independent character layers.
- Layer transformations.
- Keyframe animation.
- Timeline editing.
- Scene preview.
- Camera animation.
- Audio importing.
- Local voice generation.
- AI-assisted animation commands.
- Background removal.
- Basic character animation.
- Lip synchronization.
- Subtitles.
- MP4 export.
- Local model management.

Preserve the core product vision.

If advanced AI functionality is not technically ready, propose a clearly identified fallback or deferral.

Do not silently remove approved product requirements.

Document every proposed scope change, its reason, supporting evidence, user impact, and approval requirement.

## 9. Finalize system architecture

Create the production system architecture.

Define:

- Presentation layer.
- Application layer.
- Domain layer.
- Core engine layer.
- Infrastructure layer.
- Persistence layer.
- Local AI worker layer.
- Media processing layer.
- Security boundaries.
- External integration boundaries.

For every component, define:

- Responsibility.
- Public interface.
- Internal dependencies.
- Allowed dependencies.
- Forbidden dependencies.
- Input and output data.
- Ownership.
- Lifecycle.
- Error handling.
- Testing strategy.

Avoid circular dependencies.

Keep core animation logic independent of UI components where practical.

Keep AI model providers replaceable.

Do not allow UI components to directly execute arbitrary operating system commands.

## 10. Required architecture diagrams

Create or update Mermaid diagrams for:

1. System context.
2. Application component architecture.
3. Electron process architecture.
4. Production module dependencies.
5. Project creation workflow.
6. Project save and load workflow.
7. Scene rendering workflow.
8. Timeline playback workflow.
9. Animation evaluation workflow.
10. AI Director command workflow.
11. Local AI worker communication.
12. Voice generation workflow.
13. Character preparation workflow.
14. Video export workflow.
15. Security trust boundaries.
16. Failure recovery workflow.
17. Application packaging and distribution.

Use diagrams that correspond to the actual proposed production architecture.

Avoid decorative diagrams that do not communicate technical responsibilities or data flow.

## 11. Finalize desktop process architecture

Define the desktop application process model.

Where Electron is selected, specify:

- Main process responsibilities.
- Renderer process responsibilities.
- Preload responsibilities.
- Context isolation.
- Renderer sandboxing.
- IPC boundaries.
- File access boundaries.
- Application lifecycle.
- Window lifecycle.
- Worker process lifecycle.
- Background task lifecycle.
- Shutdown behavior.
- Crash handling.

Define which operations require privileged execution.

Prevent the renderer from obtaining unrestricted Node.js, shell, filesystem, or process execution capabilities.

Use validated and narrowly scoped interfaces.

## 12. Finalize frontend architecture

Define:

- Application routing.
- Workspace layout.
- Navigation.
- Design tokens.
- Reusable UI components.
- Feature modules.
- Editor panels.
- Forms.
- Dialogs.
- Notifications.
- Keyboard shortcuts.
- Loading states.
- Empty states.
- Error states.
- Accessibility.
- Localization.

Use the approved design prototype as the visual and interaction reference.

Review the component reuse matrix.

Classify prototype components as:

- REUSE.
- REFACTOR.
- REBUILD.
- REMOVE.
- DEFER.

Do not copy simulated prototype behavior into production as if it were functional.

Preserve the approved visual design unless an evidence-based change is reviewed and approved.

## 13. Finalize shared state architecture

Resolve the shared-state limitations identified during prototype assessment.

Define:

- Canonical project state.
- Scene state.
- Layer state.
- Timeline state.
- Asset state.
- Selection state.
- Editor interaction state.
- Playback state.
- Export settings.
- AI job state.
- Application preferences.

Distinguish:

- Persistent project state.
- Derived state.
- Temporary UI state.
- Runtime engine state.
- Cached state.

Define the ownership of each state category.

Specify:

- State update mechanisms.
- Command execution.
- Cross-screen synchronization.
- Layer and track synchronization.
- Shared in/out ranges.
- Undo and redo.
- Dirty state tracking.
- Autosave integration.
- State recovery.

Avoid duplicate authoritative copies of project data.

Finalize the production approach for REQ-01 using the actual Phase 7 shared-state results.

## 14. Finalize project data architecture

Define the versioned project schema.

Include entities such as:

- Project.
- Scene.
- Layer.
- Asset.
- Character.
- Character rig.
- Camera.
- Timeline.
- Track.
- Clip.
- Keyframe.
- Animation property.
- Dialogue.
- Audio clip.
- Subtitle track.
- Subtitle segment.
- Effect.
- Transition.
- Export configuration.
- AI generation record.

Adapt these entities to the approved MVP scope.

For each entity, define:

- Identifier.
- Required fields.
- Optional fields.
- Relationships.
- Data types.
- Default values.
- Validation rules.
- Ownership.
- Lifecycle.
- Serialization rules.
- Migration requirements.

Define schema versioning and backward compatibility.

Prepare valid and invalid project examples.

Define handling for missing assets, invalid references, corrupted data, and unsupported schema versions.

Do not store transient runtime objects as persistent project data.

## 15. Finalize persistence and database architecture

Determine the responsibilities of:

- Project files.
- Local database.
- Asset storage.
- Application preferences.
- Model metadata.
- Cache storage.
- Temporary files.
- Recovery files.
- Generated media.

If SQLite and JSON are selected, define exactly which data belongs in each.

Avoid maintaining conflicting authoritative data in both systems.

Specify:

- Database schema.
- Relationships.
- Constraints.
- Indexes.
- Transactions.
- Migrations.
- Atomic file saving.
- Autosave.
- Recovery.
- Backup.
- Project portability.
- Asset relocation.
- Project duplication.
- Project deletion.
- Data integrity checks.

Define a project storage format that remains editable and recoverable.

Do not introduce cloud storage as a mandatory dependency.

## 16. Finalize scene and rendering architecture

Define:

- Scene graph.
- Layer hierarchy.
- Layer ordering.
- Parent-child relationships.
- Coordinate systems.
- Transformations.
- Anchor points.
- Visibility.
- Opacity.
- Selection.
- Camera transformations.
- Canvas dimensions.
- Aspect ratios.
- Texture management.
- Text rendering.
- Asset loading.
- Resource disposal.

Separate persistent scene data from renderer-specific objects.

Define how the renderer receives evaluated scene state.

Define the relationship between:

- Editor canvas.
- Preview renderer.
- Animation evaluator.
- Export renderer.

Use Phase 7 evidence to determine whether shared rendering components can provide consistent preview and export results.

## 17. Finalize animation engine architecture

Define the deterministic animation engine.

Specify:

- Time representation.
- Frame representation.
- Frame rate.
- Duration.
- Frame boundary conventions.
- Keyframe representation.
- Supported animation properties.
- Interpolation.
- Easing.
- Parent-child transformations.
- Camera animation.
- Property evaluation.
- Conflict resolution.
- Evaluation order.

Define an interface for evaluating a scene at a specific time or frame.

The same project state and evaluation time must produce equivalent animation state regardless of previous playback history.

Specify behavior for:

- Sequential playback.
- Direct seeking.
- Reverse seeking.
- Frame stepping.
- Looping.
- Playback speed.
- Invalid keyframes.
- Missing properties.
- Multiple animations targeting the same property.

Do not make wall-clock animation state the sole source of truth for export.

## 18. Finalize timeline architecture

Define:

- Timeline data model.
- Tracks.
- Clips.
- Keyframes.
- Playhead.
- Playback controls.
- In/out ranges.
- Loop ranges.
- Snapping.
- Track ordering.
- Track visibility.
- Track locking.
- Clip trimming.
- Clip movement.
- Keyframe editing.
- Audio synchronization.
- Subtitle synchronization.
- Undo and redo.

Define the relationship between timeline tracks and scene layers.

Resolve previously identified layer-order and track-order inconsistencies.

Specify how timeline edits are converted into validated project commands.

Define which advanced timeline features are included in the MVP and which are deferred.

## 19. Finalize command and undo architecture

Define a central command execution architecture.

Commands may include:

- Add scene.
- Add layer.
- Remove layer.
- Update layer properties.
- Add keyframe.
- Update keyframe.
- Remove keyframe.
- Move clip.
- Trim clip.
- Add dialogue.
- Update camera.
- Apply animation plan.

For each command, define:

- Command identifier.
- Input schema.
- Validation rules.
- Required permissions.
- Target scope.
- Execution behavior.
- Undo behavior.
- Error handling.
- Transaction boundaries.

Determine how command groups are applied atomically.

Specify how manual edits and AI-generated edits use compatible validation and execution mechanisms.

Do not allow AI commands to bypass project invariants.

## 20. Finalize character engine architecture

Use Phase 7 evidence to select a realistic character animation approach.

Evaluate:

- Static transparent character images.
- Multi-part sprite characters.
- Bone-based 2D characters.
- Automatic character segmentation.
- Manual rigging.
- Automatic rigging.

Define:

- Character asset format.
- Body-part representation.
- Joint representation.
- Pivot points.
- Hierarchy.
- Pose representation.
- Animation properties.
- Mouth shapes.
- Facial expressions.
- Reusable character animations.

Identify the exact capabilities supported in the MVP.

Do not promise automatic rigging of arbitrary images if Phase 7 did not validate it.

Provide an explicit manual preparation fallback where appropriate.

## 21. Finalize audio engine architecture

Define:

- Audio asset format.
- Voice clips.
- Music tracks.
- Sound effects.
- Clip timing.
- Audio mixing.
- Volume.
- Mute.
- Fade in and fade out.
- Waveform generation.
- Playback synchronization.
- Seeking.
- Export synchronization.

Define the authoritative timeline clock and audio synchronization strategy.

Specify how playback drift and export timing are detected and handled.

Use measured Phase 7 results to determine supported audio formats and resource limits.

## 22. Finalize Application AI Director Harness

Design the production AI Director architecture using Phase 7 evidence.

The intended workflow is:

User prompt → Scoped project context → Selected AI provider → Structured animation plan → Schema validation → Semantic validation → Dry-run preview → User approval → Atomic command execution → Editable project changes → Verification.

Define:

- Prompt interpretation.
- Context preparation.
- Model provider abstraction.
- Structured output format.
- Command registry.
- Command schema.
- Asset reference resolution.
- Scene scope.
- Layer scope.
- Time-range scope.
- Permission checks.
- Validation.
- Preview.
- Approval.
- Execution.
- Rollback.
- Undo and redo.
- Generation history.
- Error handling.
- Cancellation.
- Retry limits.
- Model evaluation.

The AI Director must not:

- Execute arbitrary generated code.
- Execute unrestricted shell commands.
- Access unrelated files.
- Modify unrelated scenes.
- Bypass project validation.
- Apply unapproved consequential changes.
- Silently use paid cloud services.

Ensure the resulting animation remains editable.

## 23. Finalize local AI model architecture

Define the model provider interfaces.

Support only validated or explicitly approved model capabilities.

Specify:

- Model discovery.
- Model metadata.
- Model versioning.
- Model installation.
- Download verification.
- Model storage.
- Model loading.
- Model unloading.
- Inference requests.
- Progress reporting.
- Cancellation.
- Error handling.
- Hardware compatibility.
- Resource requirements.
- License information.

Define the selected local LLM approach using actual experiment results.

Where multilingual prompting is supported, document verified capabilities and limitations for:

- English.
- Khmer.
- Korean.

Do not claim language support beyond available evidence.

Allow future model replacement without requiring a complete application rewrite.

## 24. Finalize voice generation architecture

Review the actual VoxCPM2 evaluation.

Determine whether VoxCPM2, an alternative model, or imported audio is appropriate for the MVP.

Define:

- Voice provider interface.
- Speaker profiles.
- Dialogue requests.
- Language selection.
- Available voice controls.
- Audio generation.
- Audio format.
- Voice asset storage.
- Generation history.
- Job progress.
- Cancellation.
- Error handling.
- Resource requirements.

Define verified language support.

Document limitations for Khmer, English, and Korean separately.

Define consent requirements for reference voices and voice cloning.

Do not make unsupported claims about emotion control, pronunciation accuracy, or multilingual quality.

Preserve imported audio as a practical fallback where appropriate.

## 25. Finalize background removal architecture

Select the background removal approach using actual experiment results.

Define:

- Input image validation.
- Model provider interface.
- Image preprocessing.
- Mask generation.
- Alpha channel handling.
- Transparent image output.
- Original image preservation.
- Asset registration.
- Preview.
- Manual correction requirements.
- Job cancellation.
- Error handling.

Document model and weight licensing.

Distinguish background removal from automatic character segmentation and rigging.

Do not assume one operation provides the others.

## 26. Finalize lip synchronization architecture

Select the MVP lip synchronization approach using actual Phase 7 results.

Define:

- Audio analysis.
- Speech timing.
- Phoneme extraction where supported.
- Viseme mapping.
- Mouth shape assets.
- Timing representation.
- Timeline integration.
- Manual correction.
- Language support.
- Resource requirements.

Clearly distinguish:

- Basic amplitude-based mouth animation.
- Language-aware phoneme-to-viseme synchronization.

Document accuracy limitations and unsupported languages.

Do not advertise advanced multilingual lip synchronization without supporting evidence.

## 27. Finalize subtitle and localization architecture

Define:

- Application UI localization.
- Subtitle language tracks.
- Subtitle timing.
- Subtitle text editing.
- Subtitle styling.
- Font selection.
- Unicode handling.
- Khmer text shaping.
- Korean text rendering.
- English text rendering.
- Subtitle preview.
- Burned-in subtitle export.
- Separate subtitle export where approved.

Define whether automatic transcription and translation are included in the MVP or deferred.

Do not assume a language is supported merely because text can be stored.

Require appropriate rendering and language-quality verification.

## 28. Finalize local AI worker architecture

Select the communication mechanism based on Phase 7 results.

Define:

- Worker startup.
- Worker discovery.
- Worker health checks.
- Request protocol.
- Response protocol.
- Job identifiers.
- Progress events.
- Error codes.
- Timeouts.
- Cancellation.
- Worker restart.
- Worker shutdown.
- Crash recovery.
- Resource cleanup.

Define hardware-aware model scheduling.

Specify:

- Maximum concurrent jobs.
- Memory budgets.
- Model loading policy.
- Model unloading policy.
- GPU and CPU fallback.
- Job queue behavior.
- Resource contention handling.

Do not expose worker services to external networks unnecessarily.

Do not require all AI models to remain loaded simultaneously.

## 29. Finalize export architecture

Define the production export pipeline.

Specify:

- Export request validation.
- Project snapshot creation.
- Export range.
- Frame evaluation.
- Scene rendering.
- Frame transfer.
- Audio mixing.
- Subtitle rendering.
- FFmpeg execution.
- Encoding.
- Progress reporting.
- Cancellation.
- Error handling.
- Temporary file cleanup.
- Output verification.

Determine supported MVP formats using technical and licensing evidence.

Define supported:

- Resolution.
- Aspect ratio.
- Frame rate.
- Codec.
- Bitrate.
- Quality settings.
- Audio format.

Preserve the ability to add future export presets for YouTube, TikTok, Instagram, Facebook, and other platforms.

Ensure editing during export cannot silently change the export snapshot.

Define how exported media properties are verified.

## 30. Finalize IPC and interface contracts

Prepare implementation-ready interface contracts.

Include:

- IPC channel or operation name.
- Request schema.
- Response schema.
- Error schema.
- Validation rules.
- Permission requirements.
- Timeout.
- Cancellation.
- Progress events.
- Version compatibility.

Define interfaces between:

- Renderer and main process.
- Main process and local AI workers.
- Application layer and core engines.
- Project repository and persistence layer.
- AI Director and command manager.
- Animation evaluator and renderer.
- Timeline and audio engine.
- Export manager and media processor.

Provide TypeScript interface definitions, JSON Schema, or other appropriate contract specifications as documentation or isolated contract fixtures.

Do not begin implementing production services.

## 31. Finalize security architecture

Prepare a threat model for the desktop application.

Evaluate:

- Malicious project files.
- Malicious imported assets.
- Path traversal.
- Unsafe filesystem access.
- Unsafe IPC.
- Arbitrary command execution.
- Untrusted AI output.
- Prompt injection.
- Malicious model files.
- Dependency supply-chain risks.
- Unauthorized network access.
- Sensitive voice recordings.
- Credentials.
- Temporary file leakage.
- Unsafe updates.
- Corrupted project recovery.

Define security controls, trust boundaries, validation requirements, and verification methods.

Distinguish technically enforced controls from documented policies.

Define privacy requirements for local user assets and generated media.

Do not enable unrestricted execution permissions.

## 32. Finalize licensing and distribution architecture

Review the licensing evidence collected during Phase 7.

Evaluate:

- Desktop runtime.
- Frontend dependencies.
- Rendering libraries.
- Python dependencies.
- AI model code.
- AI model weights.
- FFmpeg build configuration.
- Media codecs.
- Fonts.
- Icons.
- Demo images.
- Voice samples.
- Character assets.

Define whether each component can be:

- Used during development.
- Used commercially.
- Distributed with the application.
- Downloaded separately by users.
- Modified.
- Redistributed under specific conditions.

Document attribution and notice requirements.

Identify unresolved legal questions.

Do not classify uncertain redistribution rights as approved.

## 33. Finalize performance architecture

Use Phase 7 benchmarks to define measurable performance requirements.

Include:

- Application startup time.
- Idle memory usage.
- Scene rendering performance.
- Timeline responsiveness.
- Project save and load performance.
- Local LLM inference latency.
- Background removal latency.
- Voice generation latency.
- Model loading time.
- Peak RAM.
- Peak GPU memory.
- Export performance.
- Temporary disk usage.

Define:

- Minimum hardware profile.
- Recommended hardware profile.
- Supported CPU execution modes.
- Supported GPU acceleration modes.
- Model-specific hardware requirements.

Separate measured requirements from estimated or extrapolated requirements.

Define graceful degradation behavior for low-resource machines.

Do not promise performance that has not been demonstrated.

## 34. Finalize error handling and observability

Define:

- Application error categories.
- Domain validation errors.
- IPC errors.
- File operation errors.
- Model inference errors.
- Worker failures.
- Export failures.
- Resource exhaustion.
- Recovery errors.

Specify:

- Structured error codes.
- User-facing error messages.
- Diagnostic logging.
- Job identifiers.
- Local log storage.
- Log rotation.
- Sensitive data redaction.
- Diagnostic export.
- Crash recovery.

Avoid exposing internal stack traces or private data unnecessarily.

Define local-first observability without mandatory external telemetry.

## 35. Finalize production repository structure

Prepare a production repository structure based on the approved architecture.

A possible structure is:

motionstudio-ai/

- apps/
  - desktop/
    - src/
      - main/
      - preload/
      - renderer/
- packages/
  - project-schema/
  - project-core/
  - command-engine/
  - animation-engine/
  - scene-engine/
  - timeline-engine/
  - audio-engine/
  - export-engine/
  - ai-contracts/
  - ui/
- services/
  - ai-worker/
- design/
- experiments/
- docs/
- tests/
- scripts/
- assets/
- .claude/

This structure is illustrative.

Choose a simpler structure if it provides better maintainability for the MVP.

Define:

- Package responsibilities.
- Module boundaries.
- Dependency direction.
- Shared contracts.
- Build responsibilities.
- Test responsibilities.
- Naming conventions.
- Ownership.
- Configuration management.

Do not create unnecessary packages or empty production directories.

Do not scaffold the production application during Phase 8.

## 36. Experimental code reuse strategy

Review all Phase 7 experimental code.

Classify each component as:

- REUSE DIRECTLY.
- REFACTOR BEFORE REUSE.
- REIMPLEMENT USING VALIDATED APPROACH.
- RETAIN AS TEST FIXTURE.
- RETAIN AS REFERENCE.
- DISCARD.
- DEFER.

For each component, document:

- Experiment ID.
- Source location.
- Technical quality.
- Test coverage.
- Known limitations.
- Security considerations.
- Production suitability.
- Required changes.

Do not automatically copy experimental code into production.

Preserve useful reproducible experiments.

## 37. Finalize testing architecture

Define the production testing strategy.

Include:

- Unit tests.
- Schema validation tests.
- Contract tests.
- Integration tests.
- IPC security tests.
- Persistence tests.
- Migration tests.
- Animation determinism tests.
- Timeline tests.
- Renderer tests.
- Audio synchronization tests.
- Export verification tests.
- AI command validation tests.
- Model evaluation tests.
- UI tests.
- End-to-end tests.
- Performance benchmarks.
- Recovery tests.
- Packaging tests.

Define:

- Test ownership.
- Test environments.
- Test fixtures.
- Test commands.
- Required quality gates.
- Regression policy.
- Evidence requirements.

Use deterministic fixtures for mechanical correctness.

Keep actual AI model evaluation separate from mocked model tests.

Define appropriate human review for voice quality and subjective visual quality.

## 38. Finalize packaging and deployment strategy

Define the intended desktop distribution strategy.

Evaluate:

- Windows installation.
- macOS support.
- Linux support.
- Application packaging.
- Installer creation.
- Code signing.
- Application updates.
- Python runtime distribution.
- FFmpeg distribution.
- AI model downloads.
- Offline installation requirements.
- Dependency verification.
- Version compatibility.
- Uninstallation.
- User data preservation.

Prioritize platforms supported by actual technical evidence and the approved product scope.

Do not promise cross-platform compatibility without testing.

Do not configure paid signing services, publish releases, or create external accounts without approval.

## 39. Architecture decision records

Create or update architecture decision records for all consequential decisions.

Each ADR must contain:

- Decision ID.
- Title.
- Status.
- Date.
- Context.
- Related requirements.
- Related experiment IDs.
- Options considered.
- Selected option.
- Supporting evidence.
- Reasons for selection.
- Benefits.
- Trade-offs.
- Risks.
- Consequences.
- Reconsideration triggers.
- Approval status.

Maintain a consistent decision index.

Do not silently overwrite previously approved decisions.

Mark superseded decisions explicitly and preserve their history.

Do not mark a proposed decision approved without authorization.

## 40. Finalize production development roadmap

Prepare an incremental MVP implementation roadmap.

Use the following milestone structure as a starting point.

### M0 — Production Foundation

- Approved repository structure.
- Desktop application foundation.
- Secure IPC.
- Build configuration.
- Development configuration.
- Basic testing infrastructure.
- Quality gate integration.

### M1 — Project and Asset Management

- Project creation.
- Project schema.
- Project save and load.
- Shared application state.
- Asset importing.
- Asset management.
- Recovery foundation.

### M2 — Scene Editor

- Scene graph.
- Canvas rendering.
- Background layers.
- Character layers.
- Layer selection.
- Transform controls.
- Layer visibility.
- Layer locking.
- Layer ordering.

### M3 — Timeline and Animation

- Timeline data model.
- Playback.
- Seeking.
- Keyframes.
- Interpolation.
- Camera animation.
- Undo and redo.

### M4 — Audio and Export Foundation

- Audio importing.
- Audio timeline.
- Audio synchronization.
- Preview consistency.
- FFmpeg integration.
- Real MP4 export.

### M5 — Local AI Infrastructure

- AI worker lifecycle.
- Model management.
- Resource management.
- Job queue.
- Background removal where approved.
- Local LLM provider.

### M6 — Character Voice and Animation

- Voice generation where approved.
- Speaker profiles.
- Dialogue clips.
- Character preparation.
- Basic character animation.
- Lip synchronization where approved.
- Subtitle tracks.

### M7 — AI Director

- Prompt interface.
- Context preparation.
- Structured animation plans.
- Command validation.
- Dry-run preview.
- User approval.
- Editable command execution.
- Generation history.

### M8 — MVP Integration

- Complete approved user workflow.
- UI/UX consistency.
- Project recovery.
- Integration testing.
- Performance optimization.
- End-to-end demonstration.

### M9 — Release Readiness

- Security verification.
- Licensing verification.
- Packaging.
- Installer testing.
- Regression testing.
- User documentation.
- Release preparation.

Adapt milestones to actual technical dependencies and the approved MVP scope.

Do not assume all originally proposed features belong in the first release.

## 41. Finalize production task inventory

Update the existing task inventory.

For each task, define:

- Task ID.
- Milestone.
- Related feature IDs.
- Related requirement IDs.
- Description.
- Priority.
- Dependencies.
- Scope.
- Out-of-scope work.
- Expected deliverables.
- Affected components.
- Acceptance criteria.
- Required tests.
- Required quality gates.
- Required approvals.
- Risks.
- Estimated relative complexity.
- Completion evidence.

Reuse existing task IDs.

Identify duplicate tasks and missing dependencies.

Identify the critical path.

Ensure every approved MVP requirement maps to implementation tasks and acceptance criteria.

Do not invent precise delivery estimates without sufficient evidence.

## 42. Update requirement traceability

Maintain traceability across:

Product requirement → Feature → User story → Screen → Architecture component → ADR → Experiment evidence → Development task → Test case → Acceptance criteria.

Identify:

- Requirements without architecture support.
- Requirements without implementation tasks.
- Tasks without requirements.
- Requirements without acceptance criteria.
- Tests without clear objectives.
- Unresolved technical dependencies.

Do not declare the architecture implementation-ready if critical traceability gaps remain.

## 43. Independent architecture review

Use the existing specialized agents and development harness.

Assign appropriate responsibilities.

System Architect:

- Architecture consistency.
- Component boundaries.
- Dependency direction.
- Technology decisions.

Technical Researcher:

- Evidence verification.
- Version compatibility.
- Model limitations.
- Licensing research.

QA Engineer:

- Testability.
- Acceptance criteria.
- Traceability.
- Verification strategy.

Security Reviewer:

- Threat model.
- IPC.
- File access.
- AI command safety.
- Dependency risks.

UI/UX Reviewer:

- Design fidelity.
- Editor interaction.
- Shared state behavior.
- Accessibility.

Product Manager:

- MVP scope.
- User value.
- Feature prioritization.
- Scope changes.

Lead Orchestrator:

- Consolidation.
- Decision tracking.
- Conflict resolution.
- Readiness reporting.

Do not invoke every agent for every document.

Require independent review for critical architecture decisions where practical.

Record actual review findings.

## 44. Architecture validation

Perform meaningful validation against the current repository.

Verify:

- Architecture document consistency.
- Dependency diagrams.
- Requirement traceability.
- Schema examples.
- Interface contracts.
- Decision references.
- Experiment evidence references.
- Task dependencies.
- MVP scope consistency.
- Security requirements.
- Licensing requirements.
- Test coverage plans.
- Documentation links.

Use existing deterministic validation scripts.

Create small isolated contract or schema tests where necessary.

Do not create fake production build or integration test results.

Clearly identify which validations cannot occur until production implementation.

## 45. Required documentation

Update the existing authoritative architecture documents under docs/03-architecture/ and relevant existing directories.

Create new documents only when an actual documentation gap exists.

Ensure coverage of:

- ARCHITECTURE.md.
- TECH_STACK.md.
- COMPONENT_ARCHITECTURE.md.
- DESKTOP_PROCESS_ARCHITECTURE.md.
- FRONTEND_ARCHITECTURE.md.
- SHARED_STATE_ARCHITECTURE.md.
- PROJECT_SCHEMA.md.
- DATABASE_SCHEMA.md.
- COMMAND_ARCHITECTURE.md.
- IPC_SPEC.md.
- API_SPEC.md.
- LOCAL_AI_ARCHITECTURE.md.
- RESOURCE_MANAGEMENT.md.
- ERROR_HANDLING.md.
- SECURITY_ARCHITECTURE.md.
- PRODUCTION_REPOSITORY_STRUCTURE.md.
- EXPERIMENT_REUSE_PLAN.md.

Update existing engine specifications under docs/04-engines/.

Update development documents:

- ROADMAP.md.
- TASKS.md.
- DEVELOPMENT_SETUP.md.
- CODING_STANDARDS.md.
- DEPENDENCIES.md.

Update quality documents:

- TEST_PLAN.md.
- ACCEPTANCE_CRITERIA.md.
- PERFORMANCE.md.
- SECURITY.md.
- LICENSES.md.
- TRACEABILITY_MATRIX.md.

Update operations documents:

- DEPLOYMENT.md.
- RELEASE_PROCESS.md.
- TROUBLESHOOTING.md.

Update:

- DECISION_LOG.md.
- KNOWN_ISSUES.md.
- Architecture decision records.
- docs/INDEX.md.
- CLAUDE.md.
- AGENTS.md.

Preserve existing history.

Consolidate overlapping documents rather than introducing duplicate sources of truth.

## 46. Architecture approval package

Prepare a concise approval package containing:

- Proposed final technology stack.
- Major architecture decisions.
- Supporting experiment evidence.
- Architecture diagrams.
- Proposed MVP scope changes.
- Known technical limitations.
- Security considerations.
- Licensing considerations.
- Hardware requirements.
- Production repository structure.
- Development milestones.
- Critical dependencies.
- Remaining risks.
- Decisions requiring approval.

Present decisions individually where they involve meaningful trade-offs.

Do not require approval for every routine documentation edit.

Obtain explicit approval for consequential architecture and scope decisions.

## 47. Git workflow

Follow the approved Development Agent Harness and Git workflow.

Use an appropriate architecture branch, such as:

docs/architecture-finalization

Verify that the branch contains the approved Phase 7 results.

Preserve the original design baseline and existing repository history.

Do not automatically merge experimental code into production directories.

Do not push, merge, rewrite history, or modify existing tags outside the approved policy.

After architecture approval, propose an appropriate versioned architecture baseline tag.

Do not create or move the tag without approval.

## 48. Execution stages

Perform this phase incrementally.

### Stage A — Evidence and readiness review

Review Phase 7 results, experiments, risks, and blockers.

### Stage B — Technology and MVP decisions

Prepare the proposed final technology stack and MVP scope.

### Stage C — System architecture

Finalize component boundaries, desktop architecture, frontend architecture, state architecture, and persistence.

### Stage D — Engine architecture

Finalize scene rendering, animation, timeline, character, audio, subtitle, and export architectures.

### Stage E — AI architecture

Finalize the AI Director, local models, voice generation, background removal, lip synchronization, and worker management.

### Stage F — Security and operations

Finalize security, licensing, performance, observability, packaging, and recovery.

### Stage G — Production development planning

Finalize repository structure, milestones, task dependencies, and traceability.

### Stage H — Independent review and validation

Perform architecture reviews and actual applicable validation checks.

### Stage I — Approval and baseline

Present the approval package, resolve findings, record approved decisions, and prepare the final readiness report.

Do not begin production implementation during any stage.

## 49. Required final report

Create:

docs/ARCHITECTURE_READINESS_REPORT.md

Include:

1. Executive summary.
2. Phase 7 readiness verification.
3. Technical evidence summary.
4. Final technology stack.
5. Approved architecture decisions.
6. Pending architecture decisions.
7. Final MVP scope.
8. Scope changes and reasons.
9. System architecture summary.
10. Desktop architecture summary.
11. Shared state architecture.
12. Project and persistence architecture.
13. Core engine architecture.
14. AI Director architecture.
15. Local AI model architecture.
16. Voice generation architecture.
17. Character and lip synchronization architecture.
18. Export architecture.
19. Security architecture.
20. Licensing status.
21. Performance requirements.
22. Hardware requirements.
23. Production repository structure.
24. Experimental code reuse plan.
25. Development milestones.
26. Critical task dependencies.
27. Requirement traceability results.
28. Testing strategy.
29. Independent review findings.
30. Actual validation evidence.
31. Known limitations.
32. Unverified assumptions.
33. Remaining blockers.
34. Files created or modified.
35. Required human approvals.
36. Recommended next steps.

Provide one readiness classification:

- READY FOR PHASE 9
- READY WITH CONDITIONS
- NOT READY

This classification refers to readiness for MVP production development.

It does not mean the production application has been implemented or is ready for release.

## 50. Completion criteria

Phase 8 is complete when:

- Phase 7 evidence has been reviewed.
- Critical technical blockers have been resolved or explicitly accepted.
- The final technology stack is approved.
- MVP scope is approved.
- System architecture is approved.
- Component responsibilities are clear.
- Project schema is implementation-ready.
- Persistence strategy is defined.
- Shared state architecture is defined.
- Core engine contracts are defined.
- AI integration contracts are defined.
- Security boundaries are defined.
- Licensing risks are documented.
- Performance requirements are measurable.
- Production repository structure is approved.
- Experimental code reuse decisions are documented.
- Production milestones are defined.
- Development tasks have clear dependencies.
- Requirement traceability is complete for the approved MVP.
- Testing strategy is implementation-ready.
- Independent architecture review is completed.
- Applicable validation checks have actual evidence.
- Remaining limitations are explicitly reported.
- Required human approvals have been obtained.
- ARCHITECTURE_READINESS_REPORT.md is completed.

## 51. Restrictions

- Do not scaffold the production Electron application.
- Do not begin production feature implementation.
- Do not modify the approved design prototype.
- Do not silently change the MVP scope.
- Do not finalize technologies without sufficient evidence or explicit acceptance of risk.
- Do not mark proposed decisions approved without authorization.
- Do not repeat unnecessary research or experiments.
- Do not introduce unnecessary infrastructure.
- Do not install unnecessary dependencies.
- Do not download additional large models without approval.
- Do not configure paid services.
- Do not fabricate tests, benchmarks, research, or reviews.
- Do not claim unsupported multilingual capabilities.
- Do not expose secrets.
- Do not weaken existing security controls.
- Do not automatically commit, push, merge, or create baseline tags.

## 52. Final instruction

Begin by inspecting POC_READINESS_REPORT.md, the technology decision matrix, the Phase 7 experiment registry, benchmark results, existing architecture documentation, MVP scope, and decision log.

Use the existing MotionStudio AI Development Agent Harness throughout this phase.

First, prepare an evidence-based architecture decision summary containing:

- Technologies recommended for adoption.
- Technologies requiring conditions.
- Technologies requiring replacement.
- Technologies recommended for deferral.
- Proposed MVP scope changes.
- Critical unresolved decisions.
- Supporting experiment evidence.
- Required human approvals.

Present the proposed final architecture and consequential decisions for my review.

After approval, update the authoritative project documentation, interface contracts, architecture diagrams, ADRs, production development roadmap, and implementation task inventory.

Perform independent architecture review and actual applicable validation checks.

Prepare ARCHITECTURE_READINESS_REPORT.md.

When Phase 8 is completed, stop and wait for approval.

The next planned phase is Phase 9 — MVP Production Development.

Do not begin production application implementation until the final architecture baseline and MVP scope have been approved.

# **7. Recommended production architecture principles**

There are several principles that I recommend keeping throughout MotionStudio AI development.

## **A. One authoritative project state**

Your storyboard, scene editor, timeline, preview, and export workspaces should not maintain conflicting versions of the same project.

**Storyboard**

**Scene Editor**

**Timeline**

**Export Studio**

## **Canonical Project State**

Scenes · Layers · Assets · Tracks · Keyframes · Audio

**Project Storage**Save and reopen

**Command History**Undo and redo

This addresses the shared-state limitation identified in your original design prototype.

## **B. AI must generate editable animation commands**

Your AI Director should not simply generate a flattened video that the user cannot edit.

User prompt

Move Alex to the center, make him wave, add dialogue, and slowly zoom in.

**Local AI Model**

**Structured Animation Plan**

Move character

Add position keyframes

Add arm rotation keyframes

Add dialogue clip

Add camera zoom keyframes

**Command Validation**

Schema · Permissions · Scope · References

**User preview and approval**

**Editable Animation Project**

Every generated layer, keyframe and audio clip remains editable.

## **C. Preview and export should share animation logic**

**Versioned Project Data**

**Deterministic Animation Evaluator**

Evaluate project at a specific frame

**Evaluated Scene State**

Transforms · Visibility · Camera · Animation properties

**Preview Renderer**

Interactive playback

**Export Renderer**

Frame generation

**FFmpeg → MP4**

The objective is to ensure that the animation users see in the editor corresponds to the exported video.

# **8. Expected production repository structure**

After Phase 8, Claude should have an approved plan for the production repository structure.

&#x20;**motionstudio-ai/**

&#x20;**apps/**

desktop/src/main/

desktop/src/preload/

desktop/src/renderer/

&#x20;**packages/**

project-schema/

project-core/

command-engine/

animation-engine/

scene-engine/

timeline-engine/

audio-engine/

export-engine/

ai-contracts/

ui/

&#x20;**services/**

ai-worker/

&#x20;**docs/**

01-product/

02-design/

03-architecture/

04-engines/

05-development/

06-quality/

07-operations/

08-decisions/

ARCHITECTURE_READINESS_REPORT.md

design/

experiments/

tests/

scripts/

assets/

.claude/

CLAUDE.md

AGENTS.md

README.md

.gitignore

Proposed production structure. Application directories should be created when needed during Phase 9, not as empty placeholders during Phase 8.

For a solo developer, a smaller modular structure may be easier to maintain than a large monorepo. Claude should evaluate this before finalizing the repository organization.

# **9. Production development roadmap after Phase 8**

Once your architecture is approved, Phase 9 should be divided into smaller implementation milestones.

Milestone M0

**Production Foundation**

Desktop application, secure IPC, build and test configuration.

Milestone M1

**Project and Asset Management**

Project schema, save/load, shared state and asset importing.

Milestone M2

**Scene Editor**

Canvas, backgrounds, characters, layers and transforms.

Milestone M3

**Timeline and Animation**

Playback, keyframes, interpolation, camera and undo/redo.

Milestone M4

**Audio and Video Export**

Audio tracks, synchronization and real MP4 export.

Milestone M5

**Local AI Infrastructure**

AI workers, model manager, local LLM and resource management.

Milestone M6

**Character and Voice Studio**

Voice generation, character animation, lip sync and subtitles.

Milestone M7

**AI Director**

Prompt-driven editable animation generation.

Milestone M8

**MVP Integration**

Complete user workflow, UI consistency and optimization.

Milestone M9

**Release Readiness**

Security, packaging, regression testing and documentation.

Do not give Claude a single instruction to implement all ten milestones simultaneously. Each milestone should have its own implementation prompt, acceptance criteria, verification, and Git checkpoint.

# **10. What should the first working MVP support?**

I recommend keeping the first release focused on the complete animation creation workflow.

## **MotionStudio AI — MVP target**

Illustrative MVP interface, not a screenshot of an implemented application.

Create a new animation project

Import a background and two characters

Edit independent layers

Create and edit keyframes

Generate or import character dialogue

Animate character movement and camera

Preview the animation

Save and reopen the editable project

Export a real 1080p MP4 video

Advanced AI capabilities can be added incrementally after this core workflow is reliable.

# **11. Architecture decision example**

Suppose Phase 7 discovers that automatic character rigging is unreliable, but manually prepared sprite characters work correctly.

The Phase 8 decision should look something like this:

Illustrative Architecture Decision Record

### **ADR — Character Animation Approach**

Proposed decision

Multi-part sprites

**Options considered**

Multi-part sprite animationSelected if validated by PoC

Automatic character riggingDefer if quality is insufficient

Advanced skeletal deformationFuture enhancement

**Reason**

Provides predictable, editable character movement with lower implementation complexity.

**Trade-off**

Users may need to prepare character body parts manually.

**Reconsideration trigger**

A future automatic rigging model passes the agreed quality, performance and licensing requirements.

Actual decision must reference your Phase 7 evidence and receive approval.

This is how Claude should make architectural decisions: using evidence, trade-offs, and clear limitations.

# **12. Expected deliverables from Phase 8**

| Deliverable                   | Purpose                                |
| ----------------------------- | -------------------------------------- |
| Final technology stack        | Approved production technologies       |
| System architecture           | Overall technical blueprint            |
| Component architecture        | Module responsibilities and boundaries |
| Project schema                | Editable project data format           |
| Database schema               | Local persistence and metadata         |
| IPC specification             | Secure process communication           |
| Engine specifications         | Implementation contracts               |
| AI Director architecture      | Safe prompt-driven animation           |
| Architecture decision records | Reasons behind technical decisions     |
| Security architecture         | Trust boundaries and controls          |
| Production roadmap            | Incremental development milestones     |
| Task inventory                | Implementation-ready tasks             |
| Traceability matrix           | Requirement-to-test coverage           |
| Architecture readiness report | Approval to begin Phase 9              |

You do not need to create these files manually. Claude Code should update your existing documents rather than create unnecessary duplicates.

# **13. What happens after Prompt 8?**

Once Phase 8 is completed, you will finally begin **Phase 9 — MVP Production Development**.

**Phase 7 — Technical Validation**

Prove that the technologies work

**Phase 8 — Architecture Finalization**

Decide exactly how to build the product

### **Phase 9 — MVP Production Development**

Prompt 9.0 — Production Foundation

Prompt 9.1 — Project and Asset Management

Prompt 9.2 — Scene Editor

Prompt 9.3 — Timeline and Animation

Prompt 9.4 — Audio and Export

Prompt 9.5 — Local AI Infrastructure

Prompt 9.6 — Character and Voice Studio

Prompt 9.7 — AI Director

Prompt 9.8 — MVP Integration

Prompt 9.9 — Release Readiness

**Phase 10 — Testing and Production Release**

Deliver an installable, verified desktop application

# **14. Your immediate next actions**

1. Review `POC_READINESS_REPORT.md`.
2. Review the actual PoC demonstration video, generated audio, and benchmark results.
3. Approve and commit the completed Phase 7 changes.
4. Paste **Prompt 8 — Architecture Finalization** into Claude Code.
5. Review the proposed technology stack and architecture decisions.
6. Approve necessary MVP scope changes.
7. Allow Claude to finalize and validate the architecture documentation.
8. Review `ARCHITECTURE_READINESS_REPORT.md`.
9. Approve the architecture baseline.
10. Commit and push the approved changes according to your Git policy.
11. Proceed to **Prompt 9.0 — Production Foundation**.

## **My recommendation for MotionStudio AI**

Do not spend too much time creating additional documentation during Phase 8. You already prepared comprehensive documentation in Phase 5.

Phase 8 should primarily **review, correct, consolidate, and finalize the existing documentation using real Phase 7 evidence**.

| Approach                                | Recommendation     |
| --------------------------------------- | ------------------ |
| Reuse existing documentation            | Yes                |
| Evidence-based architecture decisions   | Required           |
| Finalize MVP scope                      | Required           |
| Finalize engine contracts               | Required           |
| Prepare production tasks                | Required           |
| Create unnecessary new documentation    | Avoid              |
| Repeat all technical experiments        | Avoid              |
| Build production features now           | Wait until Phase 9 |
| Add unnecessary architecture frameworks | Avoid              |
| Freeze approved architecture baseline   | Recommended        |

**Important:** I have not inspected your actual Phase 7 experiment results, hardware benchmarks, or integration demonstration. The architecture diagrams, technology candidates, repository structure, and production milestones above are proposed recommendations, not confirmed technical decisions.

After Phase 8, you should stop the general preparation work and start building the actual MotionStudio AI application, one milestone at a time.