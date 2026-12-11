After completing **Prompt 6 — Agent Harness Engineering**, your next step is **Prompt 7 — Technical Research and Proof of Concept (PoC)**.

This is the phase where you finally start writing experimental code and testing real technologies for MotionStudio AI.

Until now, you have been preparing the design, documentation, architecture candidates, AI agents, and development environment. Now you need to prove that the technologies can actually work together before building the full production application.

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

Next phase

8\. Architecture Finalization

9\. MVP Production Development

10\. Testing and Production Release

This assumes all previous phases have been completed, reviewed, and approved.

# **2. Verify Phase 6 before continuing**

Open `docs/HARNESS_READINESS_REPORT.md` and verify the following items.

**Phase 6 completion checklist**

0/13

Development Agent Harness configured

Specialized agents available and tested

Task lifecycle and execution workflow defined

Context management configured

Applicable quality gates operational

Validation scripts tested

Permission and approval policy defined

Session recovery workflow tested

Positive and negative harness evaluations completed

End-to-end harness demonstration completed

Application AI Director Harness specification prepared

No unresolved blockers for Phase 7

Approved changes committed to Git

If Claude Code reports **READY FOR PHASE 7**, or you have accepted its remaining conditions, continue with Prompt 7.

# **3. What is a Proof of Concept?**

A Proof of Concept is a small experimental implementation used to determine whether a proposed technology or technical approach is feasible.

For example, your design contains a professional animation editor, but you still need to answer several technical questions:

- Can PixiJS render and animate multiple character layers smoothly?
- Can FFmpeg export the same animation shown in the preview?
- Can VoxCPM2 generate acceptable Khmer, English, and Korean voices locally?
- Can a local LLM understand a prompt and produce valid animation commands?
- Can your computer run these models without running out of memory?
- Can the project be saved, reopened, and edited without losing information?
- Can character images be automatically prepared for animation?

Phase 7 will answer these questions using real experiments rather than assumptions.

## **Prototype vs. Proof of Concept vs. Production**

[Video Editor App Design - Dark Mode 🔥 by Amirali Nabatian for Oniex™ on Dribbble](https://images.openai.com/static-rsc-4/YdSmlpsuSCDNzgbJk-dShH3dC0OrJU8BROOh5e_4Cr3qug8xE2FoUurRJApP_J_j261iXisWGbb4luAA8ok1_jtao_Png5OoT3oiwWZIWDYWEISef5ncZuuSnjQuiMar6tobejppQbODuKUpy3X9_xjotd4eRLVHn4louP6XcYk?purpose=inline)

**UI Prototype**

What the product should look like.

Simulated functionality, design and user interactions.

Previous phases

[Comments - HoneHoneBone Editor by PANDAKO](https://images.openai.com/static-rsc-4/e7gkM87d8EalgRbbiPD3STVcGl2D5W44prk5cDStjcPksu7hd3RXWqzsMyY4STVvDsdcqi5KrAAFP4oT-RKBh6wGpmtGiRV-ybfbIYIMRNyZsvgAX6sTc4yTqeurKxjHnG-qKapg7SRt3SIpFiFS5skoGdvmxa9piC9YIKUS40M?purpose=inline)

**Proof of Concept**

Whether the technology works.

Real engines, experimental code and measured results.

Phase 7

[Best Motion Graphics and Animation Software - MDS](https://images.openai.com/static-rsc-4/XwdLa_69DJlzU6tPBnL3FcR64TuZVbb0DdRu1i4HFAXLn3RgGGn4PL0xBQZGiP6voGhw_alD2XXmBrsPF0SJIWCzOpNGEgjRHZZlw16uURnN2cKBiEmTGqZHKlscYG2pUWWntN8J3Fy9x4ViG6E7LL_l_qyFPuccwabAcNQn4M4?purpose=inline)

**Production Application**

The real product users can install.

Integrated, tested, secure and maintainable functionality.

Phase 9 onward

Your PoC does not need to look as beautiful as your approved Claude Design prototype. Its primary purpose is technical validation.

# **4. Technical experiments you should perform**

I recommend dividing Phase 7 into five groups.

Phase 7A

**Environment and Desktop Foundation**

Hardware detection, Electron, secure IPC, shared state and project persistence.

Phase 7B

**Core Animation and Rendering**

PixiJS, layers, keyframes, timeline, camera, FFmpeg and export consistency.

Phase 7C

**Local AI Technologies**

Local LLM, structured animation commands, background removal and VoxCPM2.

Phase 7D

**Character and Audio Animation**

Character preparation, basic rigging, audio synchronization and lip sync.

Phase 7E

**End-to-End Integration**

Combine the validated technologies into a small editable animation project.

## **Technology validation matrix**

| Technology             | Purpose                       | What must be verified                        |
| ---------------------- | ----------------------------- | -------------------------------------------- |
| Electron               | Desktop application           | Startup, packaging, secure IPC               |
| React                  | Application UI                | Shared state and editor integration          |
| Zustand                | State management candidate    | Cross-screen synchronization                 |
| SQLite / JSON          | Project storage candidates    | Save, load, recovery, migration              |
| PixiJS                 | Scene rendering               | Layers, transformations, performance         |
| Custom keyframe engine | Animation                     | Deterministic frame evaluation               |
| FFmpeg                 | Video export                  | Real MP4 rendering and audio synchronization |
| Python                 | Local AI services             | Process communication and cancellation       |
| Ollama / Qwen          | Local AI Director candidates  | Valid structured animation commands          |
| rembg / RMBG           | Background removal candidates | Transparent image quality                    |
| VoxCPM2                | Voice generation candidate    | Language quality, speed and hardware         |
| Lip sync engine        | Mouth animation               | Speech timing and viseme accuracy            |
| 2D character rigging   | Character movement            | Bones, joints and image preparation          |

All of these remain technology candidates until verified.

# **5. The final PoC demonstration**

At the end of Phase 7, you should aim to create a real, approximately 15-second animated video using your experimental engines.

**MotionStudio AI — First technical demonstration**

Illustrative target, not an existing rendered video.

Duration

## **15 seconds**

Resolution

## **1920 × 1080**

Frame rate

## **30 FPS**

Total frames

## **450**

Characters

## **2**

Export format

## **MP4**

The demonstration should include independent background and character layers, character movement, editable keyframes, dialogue, camera animation, project persistence, preview, and real video export.

Local AI-generated voices and prompt-driven animation should be integrated if their individual experiments pass. Otherwise, document the limitations and use an explicitly identified fallback.

# **6. Prompt 7 — Technical Research and Proof of Concept**

**Where to use:** Claude Code in VS Code, inside your existing MotionStudio AI repository.

**Objective:** Use your configured AI agents and development harness to research, implement, test, and measure the proposed technologies.

Copy the complete prompt below.

# MotionStudio AI — Phase 7: Technical Research and Proof of Concept

## 1. Role

Act as a senior desktop application architect, technical research engineer, animation engine developer, rendering engineer, local AI engineer, Python developer, audio engineer, performance engineer, QA engineer, and technical program manager.

Use the existing MotionStudio AI Development Agent Harness, specialized agents, approved MCP connectors, project documentation, quality gates, and engineering workflows.

Your responsibility is to validate the technical feasibility of MotionStudio AI through real, isolated, reproducible experiments.

Do not begin full production application development.

## 2. Project context

MotionStudio AI is a proposed local-first, AI-powered desktop animation and video editing application.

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

Verify the actual completion status and supporting evidence before proceeding.

The approved design prototype must remain unchanged.

The production architecture and technology stack remain provisional until the technical experiments have been completed and reviewed.

## 3. Primary objectives

Validate whether MotionStudio AI can support:

- A secure desktop application.
- Shared application state.
- Reliable project persistence.
- Independent editable scene layers.
- Character movement.
- Deterministic keyframe animation.
- Timeline playback and seeking.
- Virtual camera animation.
- Real video rendering and export.
- Local AI-assisted animation planning.
- AI background removal.
- Local multi-character voice generation.
- Character preparation and rigging.
- Basic lip synchronization.
- Audio and video synchronization.
- Local-first operation without mandatory paid AI APIs for the intended core workflow.

Identify technical limitations, hardware constraints, performance risks, licensing risks, integration challenges, and suitable alternatives.

Use actual experimental evidence rather than assumptions.

## 4. Load existing project context

Inspect:

- CLAUDE.md.
- AGENTS.md.
- README.md.
- docs/INDEX.md.
- DOCUMENTATION_READINESS_REPORT.md.
- HARNESS_READINESS_REPORT.md.
- Product requirements.
- MVP scope.
- Feature inventory.
- Screen specifications.
- Proposed architecture.
- Technology stack evaluation.
- Project schema.
- Engine specifications.
- AI Director Harness specification.
- POC_PLAN.md.
- Development roadmap.
- Development tasks.
- Test plan.
- Acceptance criteria.
- Performance requirements.
- Security requirements.
- Licensing documentation.
- Requirement traceability matrix.
- Technical risk register.
- Decision log.
- Agent registry.
- MCP configuration.
- Harness runbook.
- Quality gate definitions.
- Existing validation scripts.

Adapt file paths to the actual repository.

Do not recreate existing documents unnecessarily.

Use the existing experiment IDs and requirement IDs.

## 5. Use the Development Agent Harness

Every technical experiment must follow the approved harness workflow.

For each experiment:

1. Identify the related requirements.
2. Load relevant context.
3. Verify dependencies.
4. Define the hypothesis.
5. Define measurable success criteria.
6. Identify required tools and resources.
7. Identify security and licensing risks.
8. Prepare an execution plan.
9. Obtain approval where required.
10. Implement isolated experimental code.
11. Execute actual tests.
12. Measure results.
13. Perform independent review where appropriate.
14. Record evidence.
15. Update experiment status.
16. Document conclusions and limitations.

Use the existing quality gates where applicable.

Do not mark an experiment as passed without execution evidence.

## 6. Repository isolation strategy

Keep experimental code separate from the approved design prototype and future production application.

Propose an appropriate experimental branch or isolated worktree.

Suggested branch:

experiment/technical-poc

Suggested directory:

experiments/

Organize experiments by existing experiment IDs or technology areas.

Each experiment should contain, where appropriate:

- README.md.
- Experiment source code.
- Dependency configuration.
- Test fixtures.
- Automated tests.
- Execution instructions.
- Benchmark instructions.
- Result summary.

Do not modify the approved design baseline.

Do not introduce experimental dependencies into the production application structure unnecessarily.

Do not treat experimental code as production-ready code.

## 7. Development environment and hardware assessment

Before installing dependencies or downloading models, inspect the actual development environment.

Detect:

- Operating system.
- CPU model.
- CPU architecture.
- Available CPU cores.
- Total and available RAM.
- GPU model.
- Dedicated GPU memory.
- GPU driver version.
- Supported GPU acceleration backends.
- Available storage.
- Node.js version.
- Package manager version.
- Python version.
- Git version.
- FFmpeg availability.
- Existing Python environments.
- Existing AI model runtimes.
- Existing local AI models.

Verify actual hardware capabilities rather than assuming GPU support.

Prepare a hardware compatibility report.

Classify the machine for:

- Desktop application development.
- 2D animation rendering.
- Video encoding.
- Local language model inference.
- Background removal.
- Voice generation.
- Concurrent AI workloads.

Recommend CPU fallback where appropriate.

Do not assume that CUDA is available merely because a GPU exists.

## 8. Technical research requirements

Research the current official documentation and repositories for each technology candidate.

Use approved Context7 MCP and other approved research tools where appropriate.

Verify:

- Relevant versions.
- Platform compatibility.
- Runtime requirements.
- Hardware requirements.
- Supported features.
- Known limitations.
- Integration methods.
- Software licenses.
- Model weight licenses.
- Redistribution conditions.
- Commercial usage conditions.

Distinguish:

- Official documented capabilities.
- Independently verified capabilities.
- Results observed on the current machine.
- Unverified assumptions.

Record source URLs, versions, and verification dates.

Do not fabricate research or citations.

## 9. Resource and installation approval

Before installing dependencies or downloading models, provide:

- Dependency or model name.
- Exact version.
- Official download source.
- Expected download size.
- Expected disk usage.
- Expected RAM and GPU memory usage.
- License.
- Purpose.
- Alternatives.
- Security considerations.
- Whether internet access is required.
- Whether any cost is involved.

Request approval for consequential installations, large downloads, external account connections, and paid services according to the existing approval policy.

Prefer isolated Python environments and reproducible dependency configurations.

Do not install unnecessary global dependencies.

Do not download every proposed AI model at once.

Do not enable paid cloud fallback.

## 10. Experiment A — Electron desktop foundation

Create a minimal experimental desktop application.

Validate:

- Electron startup.
- Renderer process.
- Main process.
- Secure preload bridge.
- Context isolation.
- Renderer sandboxing.
- Restricted IPC channels.
- Input validation.
- Window management.
- Safe local file selection.
- Application shutdown.
- Basic desktop packaging feasibility.

Test both valid and invalid IPC requests.

Verify that the renderer does not have unrestricted Node.js or shell access.

Measure:

- Startup time.
- Idle memory consumption.
- Basic responsiveness.
- Package size where packaging is tested.

Do not scaffold the complete production application.

## 11. Experiment B — Shared application state

Evaluate the proposed shared state management approach.

Use a small experimental interface containing:

- Project workspace.
- Scene editor.
- Layer panel.
- Timeline panel.
- Preview panel.
- Export settings panel.

Validate:

- Shared project identity.
- Scene selection.
- Layer selection.
- Property changes.
- Layer visibility.
- Layer locking.
- Timeline synchronization.
- Shared in/out ranges.
- Cross-screen navigation.
- Undo and redo.

Demonstrate that changing a project property in one workspace updates the relevant views consistently.

Avoid multiple conflicting sources of truth.

Use this experiment to evaluate solutions for the approved prototype's shared-state limitation.

## 12. Experiment C — Project persistence

Evaluate the proposed project file format and storage strategy.

Validate:

- Project creation.
- Unique identifiers.
- Scene serialization.
- Layer serialization.
- Keyframe serialization.
- Asset references.
- Project saving.
- Project reopening.
- Project portability.
- Schema validation.
- Version migration.
- Missing asset handling.
- Invalid project handling.
- Interrupted save recovery.

Compare JSON and SQLite responsibilities according to the existing architecture proposal.

Use safe temporary test projects.

Do not modify actual user files.

Verify that saving and reopening an experimental project preserves its meaningful animation data.

## 13. Experiment D — PixiJS scene rendering

Create a small experimental scene renderer using PixiJS or the approved rendering candidate.

Validate:

- Background rendering.
- Transparent character images.
- Independent image layers.
- Text layers.
- Layer ordering.
- Parent-child transformations.
- Position.
- Rotation.
- Scale.
- Opacity.
- Anchor points.
- Object selection.
- Canvas resizing.
- Camera transformations.
- Texture loading and disposal.

Measure performance using representative scenes with increasing layer counts.

Record:

- Frame rate.
- Frame time.
- Memory consumption.
- Texture loading time.
- Rendering limitations.

Test Khmer, English, and Korean text rendering with appropriate fonts.

Do not claim multilingual text support solely because Unicode characters can be stored.

## 14. Experiment E — Deterministic animation engine

Implement a minimal experimental keyframe evaluator.

Support:

- Position.
- Rotation.
- Scale.
- Opacity.
- Linear interpolation.
- Selected easing functions.
- Multiple keyframes.
- Parent-child transformations.
- Camera animation.

Define an explicit time representation and frame rate strategy.

Validate:

- Exact keyframe values.
- Values between keyframes.
- Boundary conditions.
- Repeated evaluation of the same frame.
- Random frame seeking.
- Reverse seeking.
- Different playback speeds.
- Invalid keyframe handling.
- Consistency between sequential playback and direct frame evaluation.

Create automated tests with known expected values.

The result of evaluating a specific frame must not depend on previously evaluated frames.

Compare custom deterministic evaluation with alternative approaches where useful.

## 15. Experiment F — Timeline engine

Create a minimal experimental timeline connected to the scene renderer and animation evaluator.

Validate:

- Playhead movement.
- Playback.
- Pause.
- Seeking.
- Frame stepping.
- Looping.
- In/out ranges.
- Track visibility.
- Track locking.
- Clip timing.
- Keyframe selection.
- Keyframe editing.
- Track and layer synchronization.
- Undo and redo.

Verify that timeline edits update the canvas correctly.

Measure responsiveness under representative project sizes.

Do not build the full professional timeline UI during this experiment.

## 16. Experiment G — FFmpeg video export

Validate a real video export pipeline.

Use the experimental animation engine to generate frames.

Evaluate appropriate frame transfer approaches, such as:

- Temporary image sequences.
- Raw frame streaming.
- Other supported encoding interfaces.

Validate:

- Frame generation.
- FFmpeg process execution.
- MP4 encoding.
- Resolution.
- Frame rate.
- Audio input.
- Audio mixing.
- Audio and video synchronization.
- Export progress.
- Cancellation.
- Error handling.
- Temporary file cleanup.

Use safe subprocess arguments.

Do not concatenate untrusted input into shell commands.

Inspect exported files using FFprobe or equivalent verified tooling.

Measure:

- Export duration.
- Encoding speed.
- Output file size.
- Peak memory usage.
- Output duration.
- Frame count.
- Audio duration.
- Audio synchronization.

Evaluate additional formats only when justified by the MVP requirements.

Do not assume hardware encoding is available without testing it.

## 17. Experiment H — Preview and export consistency

Validate that preview and exported video represent the same animation state.

Use known test scenes and frame numbers.

Compare:

- Layer positions.
- Layer visibility.
- Layer ordering.
- Transformations.
- Camera position.
- Text rendering.
- Animation timing.
- Audio timing.
- Export range.

Define appropriate image comparison tolerances.

Account for expected encoding and rendering differences.

Record any differences between preview and export.

Do not classify the experiment as passed if significant visual or timing differences remain unexplained.

## 18. Experiment I — Local LLM and structured animation commands

Evaluate an appropriate local language model runtime and model.

Candidates may include Ollama and Qwen models, subject to hardware compatibility and current research.

Validate:

- Local model loading.
- Prompt processing.
- Structured JSON output.
- Schema compliance.
- Animation command generation.
- Context size requirements.
- Response latency.
- Memory consumption.
- CPU or GPU inference.
- Cancellation.
- Invalid output recovery.

Use a restricted command vocabulary, such as:

- add_keyframe.
- move_layer.
- rotate_layer.
- scale_layer.
- set_opacity.
- add_dialogue.
- animate_camera.

The model must produce structured data rather than executable code.

Create a command validator that rejects:

- Unknown commands.
- Invalid layer references.
- Invalid property values.
- Out-of-range time values.
- Unauthorized scene modifications.
- Arbitrary shell commands.
- Arbitrary code execution.
- Unauthorized filesystem operations.

Test representative prompts in English, Khmer, and Korean.

Use a fixed evaluation dataset containing normal, ambiguous, invalid, and adversarial prompts.

Measure:

- Schema-valid response rate.
- Correct command selection.
- Correct asset references.
- Semantic correctness.
- Invalid command rejection.
- Inference latency.
- Resource consumption.

Define acceptance thresholds before running the evaluation.

Do not silently switch to a paid cloud model if the local model fails.

## 19. Experiment J — Application AI Director Harness

Create a minimal experimental implementation of the proposed application-level AI Director workflow.

Validate:

User prompt → Project context → Local model → Structured animation plan → Schema validation → Command validation → Dry-run preview → User approval → Editable project changes.

Test:

- Scoped project context.
- Valid command execution.
- Invalid command rejection.
- Unknown asset references.
- Scene scope restrictions.
- Time-range restrictions.
- User cancellation.
- Undo and redo.
- Atomic execution or rollback.
- Generation history.
- Failure recovery.

Verify that the project remains unchanged before user approval.

Verify that rejected plans do not modify the project.

Use deterministic command fixtures before connecting the real local model.

Clearly distinguish fixture-based testing from actual model integration.

Do not implement the complete production AI Director.

## 20. Experiment K — AI background removal

Evaluate suitable local background removal models.

Candidates may include rembg, U2-Net, RMBG, or alternatives supported by the research.

Verify the actual license of each selected model and its weights.

Test representative images containing:

- Simple backgrounds.
- Complex backgrounds.
- Human characters.
- Cartoon characters.
- Hair.
- Fine edges.
- Multiple foreground objects.

Validate:

- Image input.
- Model inference.
- Transparent PNG output.
- Alpha mask quality.
- Original image preservation.
- Error handling.
- Cancellation.
- CPU or GPU compatibility.

Measure:

- Model size.
- Inference duration.
- Memory consumption.
- Output quality.

Use authorized test images.

Document whether the selected model is suitable for commercial redistribution.

Do not assume that background removal automatically separates character body parts or creates a usable rig.

## 21. Experiment L — VoxCPM2 voice generation

Research VoxCPM2 using official model documentation, model cards, and repositories.

Verify:

- Actual available model version.
- Supported platforms.
- Supported languages.
- Khmer language support.
- English language support.
- Korean language support.
- Voice cloning capabilities.
- Available voice controls.
- Audio output format.
- CPU support.
- GPU support.
- Required RAM.
- Required GPU memory.
- Model download size.
- Inference requirements.
- Code license.
- Model weight license.
- Commercial usage.
- Redistribution conditions.

Do not assume that documented language support guarantees acceptable voice quality.

After approval, install the selected model in an isolated environment if the hardware is suitable.

Test:

- Short dialogue.
- Longer dialogue.
- Multiple speakers.
- English speech.
- Khmer speech.
- Korean speech.
- Numbers.
- Technical terminology.
- Punctuation.
- Pronunciation.
- Voice consistency.
- Available emotion or style controls.
- Cancellation.
- Error handling.

Use only authorized reference voices.

Do not clone a real person's voice without appropriate consent.

Measure:

- Model loading time.
- Generation duration.
- Audio duration.
- Real-time factor.
- Peak RAM.
- Peak GPU memory.
- Output sample rate.
- Failure rate.

Prepare actual audio samples for human listening review.

Evaluate:

- Intelligibility.
- Pronunciation.
- Naturalness.
- Speaker consistency.
- Language accuracy.
- Audio artifacts.

Do not fabricate human listening scores.

If Khmer speech quality cannot be independently evaluated, report that limitation and request appropriate human review.

Evaluate alternative local TTS models if VoxCPM2 is unsuitable.

Do not force VoxCPM2 into the final architecture merely because it was proposed earlier.

## 22. Experiment M — Local AI worker integration

Evaluate communication between the desktop application and local Python AI workers.

Compare suitable approaches, including:

- Managed subprocesses.
- Local IPC.
- Restricted local HTTP services where justified.

Validate:

- Worker startup.
- Worker shutdown.
- Health checks.
- Request validation.
- Structured responses.
- Progress reporting.
- Cancellation.
- Timeouts.
- Worker crashes.
- Model loading.
- Model unloading.
- Resource cleanup.
- Concurrent job handling.

Prevent uncontrolled background processes.

If local network services are used, restrict their exposure and authenticate or isolate them appropriately.

Do not expose local AI workers to external networks unnecessarily.

Measure process startup and communication overhead.

## 23. Experiment N — Character preparation and rigging

Evaluate three distinct character approaches:

1. Static transparent character images.
2. Characters composed of separate body-part sprites.
3. Rigged 2D characters with bones and joints.

Validate basic character movement using:

- Position.
- Rotation.
- Scale.
- Parent-child relationships.
- Separate arm and leg sprites.
- Joint pivot points.
- Simple skeletal transformations.

Evaluate automatic body-part separation only if suitable technologies and resources are available.

Document:

- Required input image characteristics.
- Manual preparation requirements.
- Segmentation limitations.
- Missing or occluded body parts.
- Rig quality.
- Character deformation limitations.
- Suitable MVP approach.

Do not promise automatic production-quality rigging from arbitrary uploaded images without experimental evidence.

Prefer a practical, manually prepared sprite-based fallback for the first MVP if automatic rigging is not feasible.

## 24. Experiment O — Lip synchronization

Evaluate a minimal lip synchronization approach.

Validate:

- Audio input.
- Speech timing.
- Audio amplitude analysis where appropriate.
- Phoneme extraction where supported.
- Viseme mapping.
- Mouth shape switching.
- Timeline synchronization.
- Manual timing correction.

Test English, Khmer, and Korean audio samples.

Distinguish language-independent amplitude-based mouth movement from language-aware phoneme-to-viseme synchronization.

Measure:

- Processing time.
- Timing accuracy.
- Visual synchronization.
- Language limitations.
- Resource consumption.

Identify a realistic MVP solution.

Do not claim accurate multilingual phoneme-based lip synchronization without evidence.

## 25. Experiment P — Audio engine

Create a minimal audio timeline experiment.

Validate:

- Multiple voice clips.
- Music tracks.
- Sound effects.
- Clip start times.
- Volume.
- Mute.
- Fade in and fade out.
- Seeking.
- Audio mixing.
- Waveform generation.
- Export synchronization.

Verify that audio remains synchronized with animation during playback and export.

Document limitations of the selected audio approach.

## 26. Experiment Q — Local AI resource management

Evaluate whether the required local AI models can coexist on the target machine.

Test approved models individually before testing concurrent workloads.

Measure:

- Model loading time.
- Peak memory.
- GPU memory.
- Idle memory.
- Model unloading.
- Resource recovery.
- Sequential job execution.
- Concurrent job execution where safe.

Evaluate a hardware-aware task scheduling approach.

The application should be able to defer or serialize AI tasks when memory is insufficient.

Do not intentionally exhaust system memory.

Do not assume that every AI model must remain loaded simultaneously.

Identify minimum and recommended hardware based on observed evidence and clearly labeled extrapolation.

## 27. End-to-end technical demonstration

After the individual experiments have been reviewed, create a small integrated demonstration.

Use only technologies that have passed the relevant feasibility checks or explicitly approved fallbacks.

Target scenario:

- Project name: MotionStudio AI Technical Demo.
- Duration: approximately 15 seconds.
- Resolution: 1920 × 1080.
- Frame rate: 30 FPS.
- One background.
- Two independent character layers.
- Two dialogue lines.
- Character movement.
- Editable position keyframes.
- Basic camera animation.
- Voice audio.
- Optional basic lip synchronization.
- Project save and reopen.
- Preview.
- Real MP4 export.

Example animation sequence:

- Alex appears on the left.
- Mia appears on the right.
- Alex moves toward the center.
- Alex says hello to Mia.
- Mia replies.
- The camera slowly zooms in.
- The scene ends.

Where the local LLM experiment succeeds, generate some animation commands from a natural-language prompt.

Where the voice model experiment succeeds, generate actual local voice audio.

If an AI experiment fails, use an explicitly documented fixture or fallback to continue validating the core rendering pipeline.

Do not describe fixture-based functionality as real AI functionality.

The exported video must be a real playable file.

## 28. End-to-end acceptance criteria

The integrated demonstration should verify:

- Project creation works.
- Background and character layers remain independent.
- Character transforms can be edited.
- Keyframes remain editable.
- The timeline drives the scene renderer.
- Camera animation works.
- Dialogue audio is synchronized.
- Project data can be saved and reopened.
- Preview behavior is reproducible.
- MP4 export completes successfully.
- Exported media properties match the configured settings.
- Exported animation corresponds to the project timeline.
- Relevant failures are handled safely.

Report separate results for:

- Core animation pipeline.
- Local AI command generation.
- Local voice generation.
- Background removal.
- Character rigging.
- Lip synchronization.

Do not classify the entire PoC as successful merely because an MP4 file was generated.

## 29. Performance benchmark framework

Prepare reproducible benchmarks.

Record:

- Hardware.
- Operating system.
- Runtime versions.
- Dependency versions.
- Model versions.
- Input data.
- Test configuration.
- Warm-up behavior.
- Number of repetitions.
- Measurement method.
- Observed results.

Benchmark:

- Desktop startup.
- Scene rendering.
- Frame evaluation.
- Timeline responsiveness.
- Project save and load.
- Local LLM inference.
- Background removal.
- Voice generation.
- Lip synchronization.
- Video export.
- Peak memory usage.

Where practical, report median and worst observed results.

Use the proposed performance requirements as a starting point.

Define thresholds before evaluating results.

Do not silently relax thresholds to make failed experiments appear successful.

## 30. Experiment status classification

Use consistent experiment statuses:

- PLANNED
- READY
- IN_PROGRESS
- PASS
- PARTIAL_PASS
- FAIL
- BLOCKED
- NOT_RUN
- DEFERRED

For every experiment, record:

- Experiment ID.
- Hypothesis.
- Related requirements.
- Technology version.
- Test environment.
- Execution commands.
- Acceptance criteria.
- Actual results.
- Performance measurements.
- Evidence location.
- Known limitations.
- Final status.
- Recommended decision.

Do not treat PARTIAL_PASS as a complete pass.

Do not treat an unexecuted experiment as validated.

## 31. Technology decision matrix

After completing the relevant experiments, prepare a technology decision matrix.

For each candidate, include:

- Technology name.
- Intended purpose.
- Official support.
- Experimental results.
- Performance.
- Hardware compatibility.
- Integration complexity.
- Reliability.
- Security.
- License.
- Commercial distribution suitability.
- Maintenance considerations.
- Alternatives.
- Remaining risks.

Use recommendation statuses:

- RECOMMENDED
- RECOMMENDED WITH CONDITIONS
- ALTERNATIVE REQUIRED
- DEFERRED
- REJECTED
- INSUFFICIENT EVIDENCE

These recommendations will be reviewed during Phase 8.

Do not finalize the production architecture during Phase 7.

## 32. Security and licensing verification

Review all experimental dependencies and models.

Verify:

- Dependency source authenticity.
- Model source authenticity.
- Available checksums.
- Software licenses.
- Model weight licenses.
- Redistribution conditions.
- Commercial usage restrictions.
- FFmpeg build configuration.
- Codec considerations.
- Voice consent.
- Local file access.
- IPC security.
- Subprocess security.
- AI command validation.
- Credential handling.
- External data transmission.

Record unresolved legal or distribution questions.

Do not claim that a technology is commercially safe solely because its source code is open source.

Do not expose secrets, private project data, or unauthorized voice recordings.

## 33. Agent collaboration

Use the existing specialized agents.

Recommended responsibilities:

Technical Researcher:

- Official research.
- Version compatibility.
- AI model evaluation.
- License research.

System Architect:

- Experiment design.
- Component boundaries.
- Integration approaches.
- Technology alternatives.

QA Engineer:

- Acceptance criteria.
- Automated tests.
- Benchmark validation.
- Independent evidence review.

Security Reviewer:

- Dependency security.
- IPC security.
- AI command safety.
- Model and asset privacy.

UI/UX Reviewer:

- Shared state behavior.
- Preview interaction.
- Relevant design requirements.

Product Manager:

- MVP impact.
- Feature prioritization.
- Requirement changes caused by technical limitations.

Lead Orchestrator:

- Experiment sequencing.
- Resource approval.
- Agent delegation.
- Dependency management.
- Final consolidation.

Create additional specialized implementation agents only when the existing agent team cannot adequately perform a required experiment.

Do not invoke every agent for every experiment.

## 34. Execution stages

Perform Phase 7 incrementally.

### Stage A — Readiness and environment inspection

- Verify Phase 6 completion.
- Inspect hardware.
- Inspect installed tools.
- Review the PoC plan.
- Identify dependencies.
- Identify blockers.

### Stage B — Research and experiment planning

- Verify technology candidates.
- Define measurable acceptance criteria.
- Prepare experiment dependencies.
- Estimate download sizes and resource usage.
- Present the execution plan for approval.

### Stage C — Desktop foundation

- Electron.
- Secure IPC.
- Shared state.
- Project persistence.

### Stage D — Core animation pipeline

- Scene rendering.
- Keyframes.
- Timeline.
- Camera.
- FFmpeg export.
- Preview and export consistency.

### Stage E — Local AI feasibility

- Local LLM.
- Structured animation commands.
- AI Director Harness.
- Background removal.
- VoxCPM2.
- Local AI workers.

### Stage F — Character and audio feasibility

- Character preparation.
- Basic rigging.
- Lip synchronization.
- Audio mixing.
- Resource management.

### Stage G — End-to-end demonstration

Integrate the validated components into the approximately 15-second technical demonstration.

### Stage H — Independent verification

Review experiment results, evidence, performance, security, and licensing.

### Stage I — Final consolidation

Prepare the technology decision matrix, updated risks, PoC report, and architecture recommendations.

Complete stages incrementally.

Do not install every dependency or download every model at the beginning.

Do not block core animation experiments unnecessarily because an advanced AI experiment is unavailable.

Pause for consequential resource, cost, licensing, architecture, or security decisions.

## 35. Required documentation

Create or update the following documents, adapting paths to the existing repository.

Under docs/05-development/poc/:

- POC_EXECUTION_PLAN.md
- ENVIRONMENT_ASSESSMENT.md
- HARDWARE_COMPATIBILITY.md
- EXPERIMENT_REGISTRY.md
- EXPERIMENT_RESULTS.md
- BENCHMARK_RESULTS.md
- AI_MODEL_EVALUATION.md
- VOICE_QUALITY_EVALUATION.md
- RENDERING_EVALUATION.md
- TECHNOLOGY_DECISION_MATRIX.md
- INTEGRATION_DEMO_REPORT.md
- POC_LIMITATIONS.md

Update existing authoritative documents where appropriate:

- POC_PLAN.md.
- TECH_STACK.md.
- Technical risk register.
- LICENSES.md.
- PERFORMANCE.md.
- TRACEABILITY_MATRIX.md.
- DECISION_LOG.md.
- KNOWN_ISSUES.md.
- docs/INDEX.md.

Preserve previous history.

Avoid duplicating existing authoritative documents.

## 36. Evidence and artifacts

Preserve appropriate experimental evidence, including:

- Test reports.
- Benchmark summaries.
- Relevant command outputs.
- Screenshots.
- Sample rendered frames.
- Generated voice samples.
- Example animation project data.
- Structured AI command examples.
- Invalid command rejection examples.
- Exported demonstration video.
- FFprobe results.
- Review findings.

Record evidence paths and reproducible execution instructions.

Do not commit large model weights, dependency caches, temporary rendering files, large media outputs, or sensitive raw logs to Git without explicit approval.

Use appropriate ignored local artifact directories.

Store lightweight summaries and reproducible instructions in the repository.

## 37. Git workflow

Follow the approved development harness and Git workflow.

Preserve the approved design baseline and existing repository history.

Use isolated experiment branches or worktrees where appropriate.

Keep experiment commits scoped and understandable.

Do not mix unrelated experimental changes.

Do not merge experimental code into production application directories without review.

Do not push, merge, rewrite history, or modify existing tags outside the approved policy.

## 38. Required final report

Create:

docs/POC_READINESS_REPORT.md

Include:

1. Executive summary.
2. Phase 6 readiness verification.
3. Hardware and environment assessment.
4. Research summary.
5. Experiment inventory.
6. Experiment execution results.
7. Passed experiments.
8. Partially passed experiments.
9. Failed experiments.
10. Blocked experiments.
11. Deferred experiments.
12. Performance benchmark results.
13. Desktop foundation results.
14. Project persistence results.
15. Animation engine results.
16. Timeline results.
17. Rendering and export results.
18. Local LLM evaluation.
19. AI Director Harness evaluation.
20. Background removal evaluation.
21. VoxCPM2 evaluation.
22. Multilingual voice quality evaluation.
23. Character rigging evaluation.
24. Lip synchronization evaluation.
25. Audio engine evaluation.
26. Hardware resource requirements.
27. Security findings.
28. Licensing findings.
29. End-to-end demonstration results.
30. Technology decision matrix.
31. Recommended architecture changes.
32. Recommended MVP scope changes.
33. Remaining technical risks.
34. Unverified assumptions.
35. Blockers.
36. Files created or modified.
37. Evidence locations.
38. Recommended next steps.

Provide one final readiness classification:

- READY FOR PHASE 8
- READY WITH CONDITIONS
- NOT READY

This classification refers to readiness for architecture finalization, not production release.

A failed advanced experiment does not necessarily prevent Phase 8 if a viable, explicitly accepted alternative exists.

## 39. Completion criteria

Phase 7 is complete when:

- The development environment has been assessed.
- Technology candidates have been researched.
- Critical feasibility experiments have actual evidence.
- The core animation and export pipeline has been evaluated.
- Local AI feasibility has been evaluated or explicitly deferred with justification.
- Voice generation feasibility has been evaluated or explicitly deferred with justification.
- Performance and resource requirements have been measured where possible.
- Security and licensing concerns have been reviewed.
- Failed experiments have documented alternatives or blockers.
- The integrated demonstration has been attempted and its actual results recorded.
- Technology recommendations are supported by evidence.
- Remaining architecture decisions are clearly identified.
- The PoC readiness report has been prepared.

Do not claim successful integration when individual components were tested only in isolation.

## 40. Restrictions

- Do not build the complete production application.
- Do not implement all product requirements.
- Do not modify the approved design prototype.
- Do not finalize the production technology stack.
- Do not treat experimental code as production-ready.
- Do not install unnecessary dependencies.
- Do not download large AI models without approval.
- Do not configure paid AI APIs without approval.
- Do not silently use cloud AI services.
- Do not fabricate research, benchmarks, tests, or execution evidence.
- Do not claim unsupported multilingual capabilities.
- Do not claim commercial redistribution rights without evidence.
- Do not expose secrets.
- Do not clone unauthorized voices.
- Do not introduce unrestricted shell or filesystem access.
- Do not commit large AI model files to Git.
- Do not automatically push or merge.
- Do not silently expand the MVP.

## 41. Final instruction

Begin by inspecting HARNESS_READINESS_REPORT.md, POC_PLAN.md, the existing project documentation, and the current development environment.

Use the MotionStudio AI Development Agent Harness throughout this phase.

First, perform the hardware and environment assessment.

Then prepare a prioritized technical experiment execution plan containing:

- Experiment IDs.
- Objectives.
- Dependencies.
- Required agents.
- Required tools.
- Required installations.
- Model download sizes.
- Estimated resource requirements.
- Acceptance criteria.
- Security and licensing considerations.
- Approval requirements.
- Expected deliverables.

Present this plan for my approval before consequential installations or model downloads.

After approval, execute the experiments incrementally, beginning with the desktop foundation and core animation pipeline.

Use actual tests, measurements, generated artifacts, and independent reviews.

If an experiment fails, investigate the cause, evaluate alternatives, and report the limitations.

Complete the end-to-end technical demonstration where feasible.

Prepare the final PoC readiness report and stop.

The next planned phase is Phase 8 — Architecture Finalization.

Do not begin full production application development until the technical results and final architecture have been reviewed and approved.

# **7. How Claude Code should execute Phase 7**

You should not ask Claude to install everything and execute all experiments simultaneously.

Use the following dependency order.

**Hardware and environment assessment**

CPU · RAM · GPU · VRAM · Storage · Runtimes

**Desktop foundation**

Electron · Secure IPC · Shared state · Persistence

### **Independent technology experiments**

Animation pipeline

PixiJS, keyframes, timeline

Video export

FFmpeg, encoding

Local AI

LLM and AI Director

Voice generation

VoxCPM2 and alternatives

Character preparation

Background removal and rigging

Audio animation

Audio mixing and lip sync

**Integration experiment**

Combine validated components

**Real 15-second animated video**

Editable project + actual MP4 output

**Independent verification**

Tests · Benchmarks · Security · Licenses

**PoC Readiness Report**

Ready for architecture finalization

# **8. Why hardware assessment is important**

Because MotionStudio AI is intended to be local-first, your computer's hardware will influence which AI models you can use.

The following are rough planning configurations, not verified minimum requirements.

**Basic**

RAM

## **16 GB**

GPU VRAM

### **CPU / 4–6 GB**

Storage

**50 GB free**

Desktop development, core animation and selected lightweight AI experiments.

**Recommended**

RAM

## **32 GB**

GPU VRAM

### **12–16 GB**

Storage

**150 GB free**

More practical for local AI development and multiple model experiments.

**Advanced**

RAM

## **64 GB+**

GPU VRAM

### **24 GB+**

Storage

**300 GB free**

Larger models, more complex scenes and heavier AI workloads.

Claude should detect your actual hardware before choosing model sizes or downloading model weights.

If your computer cannot run all the AI models simultaneously, the application could use a sequential model-loading strategy.

### **Hardware-aware AI model execution**

1\. Load local LLM

Generate structured animation commands.

2\. Unload local LLM

Release available model memory.

3\. Load background removal model

Prepare transparent character images.

4\. Unload background removal model

Release model resources.

5\. Load voice model

Generate character dialogue audio.

6\. Unload voice model

Release model resources.

7\. Render and export

Use the animation engine and FFmpeg.

This may allow the application to operate with lower memory requirements, although model loading overhead and actual memory recovery must be measured.

# **9. What the core animation experiment should prove**

The animation engine is one of the most important parts of your entire project.

Below is an interactive illustration of how keyframe evaluation should work.

**Keyframe engine — Interactive illustration**

0.00s

0s

5s

10s

Current frame

## **0**

Alex position X

## **55.0**

Camera zoom

## **1.00×**

Reset

&#x20;FrameFrame&#x20;

Move the timeline slider to evaluate the scene at different times. This illustrates deterministic animation evaluation; it is not the actual MotionStudio AI engine.

The important principle is that if you seek directly to frame 150, the animation engine should calculate the correct state for that frame without needing to play frames 0–149 first.

This is important for timeline seeking, editing, preview, and video export.

# **10. Expected repository structure after Phase 7**

Claude Code should create the experimental files automatically.

&#x20;**motionstudio-ai/**

.claude/

design/

scripts/

tests/

templates/

&#x20;**experiments/**

desktop-foundation/

shared-state/

project-persistence/

scene-rendering/

animation-engine/

timeline-engine/

video-export/

local-llm/

ai-director/

background-removal/

voice-generation/

character-rigging/

lip-sync/

audio-engine/

integration-demo/

&#x20;**docs/**

&#x20;05-development/poc/

POC_EXECUTION_PLAN.md

ENVIRONMENT_ASSESSMENT.md

HARDWARE_COMPATIBILITY.md

EXPERIMENT_REGISTRY.md

EXPERIMENT_RESULTS.md

BENCHMARK_RESULTS.md

AI_MODEL_EVALUATION.md

VOICE_QUALITY_EVALUATION.md

RENDERING_EVALUATION.md

TECHNOLOGY_DECISION_MATRIX.md

INTEGRATION_DEMO_REPORT.md

POC_LIMITATIONS.md

&#x20;**POC_READINESS_REPORT.md**

&#x20;artifacts/ Local, ignored where appropriate

&#x20;.gitignore

Proposed structure. Claude should adapt it to your existing repository and experiment IDs.

Do not manually create every folder. Claude should create only the directories and files required for the experiments.

# **11. Additional agents you may need**

Phase 7 is the first phase where specialized implementation agents may provide significant value.

| Agent                | Responsibility                  | Priority  |
| -------------------- | ------------------------------- | --------- |
| Technical Researcher | Technology and model research   | Existing  |
| System Architect     | Experiment design               | Existing  |
| QA Engineer          | Test and benchmark verification | Existing  |
| Security Reviewer    | Security and dependency review  | Existing  |
| Electron Developer   | Desktop and IPC experiments     | High      |
| Animation Engineer   | Scene graph and keyframes       | High      |
| Rendering Engineer   | FFmpeg and video export         | High      |
| AI Engineer          | Local LLM and AI Director       | High      |
| Python Developer     | Local AI worker integration     | High      |
| Voice Engineer       | VoxCPM2 and speech evaluation   | As needed |
| Character Engineer   | Sprite preparation and rigging  | As needed |
| Performance Engineer | Hardware and benchmarks         | As needed |

You do not need to create all these agents immediately. Claude Code should reuse your existing agents and add specialized ones only when necessary.

# **12. What happens if a technology fails?**

A failed experiment does not mean your entire project has failed. Discovering limitations before production development is the purpose of this phase.

| Problem discovered                   | Possible alternative                                       |
| ------------------------------------ | ---------------------------------------------------------- |
| Local LLM is too slow                | Smaller quantized model or restricted command workflow     |
| VoxCPM2 uses too much memory         | Smaller local TTS model or sequential model loading        |
| Khmer voice quality is poor          | Alternative Khmer TTS or imported voice audio              |
| Automatic rigging is unreliable      | Manually prepared body-part sprites                        |
| Lip sync does not support Khmer well | Basic audio-driven mouth movement with manual correction   |
| Rendering performance is poor        | Texture optimization or alternative rendering approach     |
| FFmpeg export is too slow            | Frame streaming optimization or verified hardware encoding |
| Multiple models exceed memory        | Hardware-aware sequential job execution                    |

The objective is to identify a reliable combination of technologies, not to force every originally proposed technology into the final product.

# **13. What happens after Prompt 7?**

Your next phase will be **Prompt 8 — Architecture Finalization**.

**Phase 7 — Proof of Concept**

Real experiments and technical evidence

**Validated technologies**

Recommended for production

**Failed technologies**

Replace, improve or defer

### **Phase 8 — Architecture Finalization**

Finalize technology stack

Finalize project data schema

Finalize engine boundaries

Finalize IPC and local AI integration

Approve architecture decisions

Update MVP scope

Finalize implementation tasks

**Phase 9 — MVP Production Development**

Start building the real MotionStudio AI application

Phase 8 will update the architecture documents you prepared in Phase 5 based on what actually worked in Phase 7.

# **14. Your immediate next actions**

1. Review `HARNESS_READINESS_REPORT.md`.
2. Approve and commit the Phase 6 changes.
3. Open MotionStudio AI in Claude Code.
4. Paste **Prompt 7 — Technical Research and Proof of Concept**.
5. Review the hardware assessment and experiment execution plan.
6. Approve necessary dependencies and model downloads.
7. Execute the experiments incrementally.
8. Review actual test results, benchmark results, generated audio, and exported video.
9. Review `POC_READINESS_REPORT.md`.
10. Commit the approved experimental code and documentation.
11. Proceed to Prompt 8.

## **My recommendation for MotionStudio AI**

Prioritize the **core animation and video export pipeline before advanced AI features**.

| Development priority | Technology area                      |
| -------------------- | ------------------------------------ |
| P0 — Essential       | Desktop foundation                   |
| P0 — Essential       | Project persistence and shared state |
| P0 — Essential       | Canvas, layers and keyframes         |
| P0 — Essential       | Timeline and video export            |
| P1 — High            | Local AI Director                    |
| P1 — High            | Local voice generation               |
| P1 — High            | Background removal                   |
| P2 — Advanced        | Automatic character rigging          |
| P2 — Advanced        | Advanced lip synchronization         |
| P3 — Future          | Full generative video                |

If you can reliably create, edit, save, reopen, and export a basic animation, you have established the foundation of your product. AI can then enhance that foundation instead of becoming a dependency that prevents the entire application from working.

**Important:** I have proposed the experiment order, hardware planning configurations, isolated repository structure, and 15-second demonstration as recommendations. I have not inspected your actual Phase 6 results, computer hardware, or installed model versions. Claude Code must verify these before executing the experiments.

Phase 7 is where MotionStudio AI starts moving from a design and documentation project into a real working software system.