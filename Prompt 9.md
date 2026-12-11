After completing **Prompt 8 — Architecture Finalization**, you are ready to start **Phase 9 — MVP Production Development** of MotionStudio AI, provided your architecture has been approved and there are no unresolved critical blockers.

This is where you stop preparing the project and start building the real, functional desktop application.

However, I recommend dividing Phase 9 into **10 smaller implementation milestones** instead of asking Claude Code to build the entire application in one prompt.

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

**9. MVP Production Development**

Next phase

10\. Testing and Production Release

The completed statuses assume that you have reviewed and approved each previous phase.

# **2. Phase 9 development roadmap**

Each milestone should produce a working, testable part of MotionStudio AI.

Prompt 9.0

**Production Foundation**

Electron application, secure IPC, frontend foundation, development environment and testing.

Start here

Prompt 9.1

**Project and Asset Management**

Create projects, save/load, shared state, import images and manage assets.

Prompt 9.2

**Scene Editor**

Interactive canvas, backgrounds, characters, layers, transformations and properties.

Prompt 9.3

**Timeline and Animation Engine**

Keyframes, playback, interpolation, camera animation and undo/redo.

Prompt 9.4

**Audio and Video Export**

Audio tracks, synchronization, FFmpeg and real MP4 export.

Prompt 9.5

**Local AI Infrastructure**

AI worker, model manager, local LLM, background removal and resource management.

Prompt 9.6

**Character and Voice Studio**

Character preparation, voice generation, dialogue, lip sync and subtitles.

Prompt 9.7

**AI Director**

Prompt-driven animation generation using validated editable commands.

Prompt 9.8

**MVP Integration**

Connect all approved features into a complete animation creation workflow.

Prompt 9.9

**Release Readiness**

Performance optimization, security, packaging and regression testing.

Your immediate next step is **Prompt 9.0 — Production Foundation**.

# **3. Verify Phase 8 before starting**

Open the following file in your project:

`docs/ARCHITECTURE_READINESS_REPORT.md`

Make sure the architecture readiness status is `READY FOR PHASE 9`, or that any conditions have been explicitly accepted.

**Architecture readiness checklist**

0/14 completed

Final technology stack approved

MVP scope approved

System architecture approved

Project and database schemas defined

Shared state architecture defined

Engine interfaces defined

Secure IPC architecture defined

AI model integration strategy approved

Security and licensing risks reviewed

Production repository structure approved

Development tasks and dependencies defined

Testing strategy and acceptance criteria defined

Critical technical blockers resolved

Architecture baseline committed to Git

# **4. What will you build in Phase 9.0?**

The objective is to create a stable production foundation on which all future MotionStudio AI features will depend.

## **MotionStudio AI Desktop**

Real desktop application foundation

Desktop Runtime

Application lifecycle and windows

Frontend Foundation

React, TypeScript and routing

Design System

Reusable production UI components

Secure IPC

Main, preload and renderer

State Foundation

Shared application state

Core Contracts

Types, schemas and interfaces

Testing Infrastructure

Unit and integration testing

Development Harness

Agents, hooks and quality gates

Error Handling

Logging and recovery foundation

Build System

Development and production builds

**Verified production foundation**

Ready for project and asset management development

You will not implement the complete animation engine, voice generation, AI Director, or video export during this milestone.

# **5. Prompt 9.0 — Production Foundation**

**Where to use:** Claude Code inside your existing MotionStudio AI repository in VS Code.

**Objective:** Begin real production development using the approved Phase 8 architecture.

Copy the complete prompt below.

# MotionStudio AI — Phase 9.0: Production Foundation

## 1. Role

Act as a principal software engineer, senior Electron developer, frontend architect, TypeScript engineer, desktop security engineer, QA automation engineer, DevOps engineer, and technical lead.

Use the existing MotionStudio AI Development Agent Harness, specialized agents, approved skills, MCP connectors, project documentation, engineering standards, and quality gates.

Your responsibility is to implement the real production application foundation for MotionStudio AI.

This is a production implementation phase, not another general research or documentation phase.

## 2. Project context

MotionStudio AI is a local-first, AI-powered desktop animation and video editing application.

The following phases are expected to have been completed:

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
- Phase 8: Architecture Finalization.

Verify the actual completion status and approved architecture baseline before implementation.

The current milestone is M0 — Production Foundation.

The next milestone will be M1 — Project and Asset Management.

## 3. Primary objectives

Implement a stable production foundation that includes:

- Production repository structure.
- Desktop application runtime.
- Secure process architecture.
- Frontend application foundation.
- Application navigation.
- Approved design system.
- Reusable UI components.
- Shared state foundation.
- Core application contracts.
- Secure IPC foundation.
- Application configuration.
- Error handling.
- Local logging.
- Development environment.
- Build configuration.
- Testing infrastructure.
- Development Agent Harness integration.
- Automated quality gates.

The application must be runnable, testable, maintainable, and ready for incremental feature development.

Do not implement the entire MotionStudio AI product in this milestone.

## 4. Load existing project context

Before writing production code, inspect the actual repository.

Read the relevant authoritative documents, including:

- CLAUDE.md.
- AGENTS.md.
- README.md.
- docs/INDEX.md.
- ARCHITECTURE_READINESS_REPORT.md.
- POC_READINESS_REPORT.md.
- HARNESS_READINESS_REPORT.md.
- Approved architecture documentation.
- Approved technology stack.
- MVP scope.
- Production repository structure.
- Desktop process architecture.
- Frontend architecture.
- Shared state architecture.
- Project schema.
- IPC specification.
- Security architecture.
- Coding standards.
- Development setup.
- Development roadmap.
- Task inventory.
- Test plan.
- Acceptance criteria.
- Traceability matrix.
- Decision log.
- Architecture decision records.
- Experimental code reuse plan.
- Design system.
- Design handoff.
- Component reuse matrix.
- Production handoff requirements.

Use actual file paths from the repository.

Read only the relevant documents required for the current task.

Do not recreate existing documentation unnecessarily.

## 5. Verify implementation readiness

Verify:

- Phase 8 readiness classification.
- Approved architecture baseline.
- Approved technology stack.
- Approved MVP scope.
- Existing Git status.
- Current branch.
- Existing dependencies.
- Development environment.
- Approved tool versions.
- Existing experiments.
- Existing production code, if any.
- Existing test configuration.
- Remaining blockers.
- Required approvals.

Classify readiness as:

- READY TO IMPLEMENT.
- READY WITH CONDITIONS.
- BLOCKED.

If critical architecture decisions remain unapproved, stop and report the blocker.

Do not silently change the approved architecture.

## 6. Prepare the implementation plan

Before implementation, prepare a concise milestone plan.

Include:

- M0 task IDs.
- Requirements covered.
- Existing files that will be modified.
- New files that will be created.
- Dependencies required.
- Implementation sequence.
- Acceptance criteria.
- Required tests.
- Security considerations.
- Known risks.
- Required approvals.

Reuse the approved task inventory and existing requirement IDs.

Avoid introducing new task IDs unnecessarily.

Present the plan and any consequential changes for approval before implementation.

## 7. Git workflow

Follow the approved project Git workflow.

Use an appropriate feature branch, such as:

feat/m0-production-foundation

Verify that the branch contains the approved architecture baseline.

Preserve:

- Original design prototype.
- Existing design baseline tags.
- Phase 7 experiments.
- Architecture documentation.
- Existing repository history.

Do not:

- Force push.
- Rewrite history.
- Delete existing branches.
- Modify existing tags.
- Commit secrets.
- Push unapproved changes.
- Automatically merge into main.

Use small, meaningful commits according to the approved Git policy.

## 8. Implement the production repository structure

Create the approved production repository structure.

Use the architecture finalized in Phase 8 rather than inventing a new structure.

If the approved architecture uses Electron, organize the desktop application into appropriate areas for:

- Main process.
- Preload process.
- Renderer process.
- Shared contracts.
- Application configuration.
- Core domain modules.
- UI components.
- Feature modules.
- Tests.

Create only directories and packages that are required for the current milestone.

Do not create dozens of empty modules for future functionality.

Preserve the existing design, experiments, and documentation directories.

## 9. Initialize the desktop application

Implement the approved desktop runtime.

Where Electron is selected, implement:

- Application startup.
- Application lifecycle.
- Main window creation.
- Window configuration.
- Development mode.
- Production mode.
- Renderer loading.
- Application shutdown.
- Window cleanup.
- Platform-aware behavior where approved.

The application must launch successfully using the documented development command.

Avoid unnecessary desktop plugins and dependencies.

Do not introduce cloud services.

## 10. Implement secure Electron architecture

Where Electron is selected, configure appropriate security controls.

Include:

- Context isolation.
- Renderer sandboxing where compatible with approved requirements.
- Disabled renderer Node.js integration.
- Restricted preload API.
- Validated IPC requests.
- IPC sender validation where applicable.
- Controlled navigation.
- Controlled external link handling.
- Restricted window creation.
- Content Security Policy.
- Safe error responses.

Do not expose unrestricted filesystem, shell, process, or Electron APIs to the renderer.

Do not expose a generic IPC invocation function that bypasses operation-level restrictions.

Document any security exception and obtain approval before introducing it.

## 11. Implement the IPC foundation

Use the approved IPC contracts.

Implement only the IPC operations required for M0.

Possible operations include:

- Application information.
- Application version.
- Platform information.
- Approved application configuration.
- Application health checks.

Adapt operations to the actual architecture.

For each operation, implement:

- Typed request contract.
- Typed response contract.
- Runtime validation.
- Error handling.
- Sender validation where applicable.
- Permission boundaries.
- Appropriate tests.

Do not implement unrestricted file operations or arbitrary command execution.

Do not implement future AI worker operations before they are needed.

## 12. Implement the frontend foundation

Initialize the approved frontend stack.

Where React and TypeScript are selected, implement:

- Application entry point.
- Root application component.
- Application providers.
- Routing.
- Global layout.
- Error boundaries.
- Theme provider.
- Application state provider where needed.
- Development configuration.
- Production build configuration.

Use strict TypeScript settings consistent with the approved coding standards.

Avoid unnecessary abstraction layers.

Do not use simulated prototype behavior as production functionality.

## 13. Implement the approved design system

Use the approved MotionStudio AI design handoff as the visual source of truth.

Inspect:

- Design tokens.
- Typography.
- Color palette.
- Spacing.
- Border radius.
- Iconography.
- Component styles.
- Panel styles.
- Layout rules.
- Interaction states.
- Accessibility requirements.

Implement the design tokens using the approved frontend styling approach.

Create reusable components needed by the current milestone, such as:

- Button.
- Icon button.
- Input.
- Select.
- Checkbox.
- Tabs.
- Tooltip.
- Dialog.
- Dropdown menu.
- Panel.
- Separator.
- Status indicator.
- Loading indicator.
- Empty state.
- Error state.
- Notification.

Reuse or refactor prototype components only when supported by the component reuse matrix.

Do not recreate the entire design system if only a subset is required for M0.

## 14. Implement the application shell

Implement the approved application shell and navigation foundation.

Include, where supported by the design:

- Application title area.
- Main navigation.
- Workspace navigation.
- Main content area.
- Panel layout foundation.
- Application settings entry.
- Status area.
- Theme support.
- Window controls where applicable.

The shell must follow the approved design system.

Ensure that navigation between available foundation screens works.

Future workspaces may have clearly labeled placeholders.

Do not present unfinished workspaces as functional features.

## 15. Implement the Home workspace foundation

Implement the initial Home or Dashboard workspace using the approved design.

Include the layout and reusable components needed for:

- Welcome area.
- Project creation entry.
- Recent projects area.
- Empty project state.
- Application navigation.
- Settings entry.

Project creation, recent project persistence, and project management will be implemented in M1.

If those operations are not available in M0, disable them or clearly indicate that they are not implemented.

Do not display fake saved projects as real user data.

Development fixtures must be clearly distinguished from production data.

## 16. Implement workspace navigation

Prepare the navigation structure for approved workspaces, which may include:

- Home.
- Project Manager.
- Storyboard.
- Animation Editor.
- Character Studio.
- Voice Studio.
- AI Director.
- Asset Library.
- Model Manager.
- Export Studio.
- Settings.

Use the actual approved screen inventory.

Implement only the navigation and workspace foundation required for M0.

Do not build complete production functionality for every workspace.

Clearly identify unavailable routes and future features.

## 17. Implement the shared state foundation

Follow the approved shared-state architecture.

Implement the minimum state infrastructure needed for:

- Application lifecycle.
- Active workspace.
- UI preferences.
- Theme.
- Application status.
- Temporary UI state.

Prepare the approved interfaces for future canonical project state where required by M0.

Distinguish:

- Persistent application state.
- Temporary UI state.
- Derived state.
- Future project state.
- Runtime engine state.

Do not create conflicting authoritative copies of project data.

Do not implement the entire project state model or project persistence before M1 unless explicitly required by the approved M0 tasks.

Do not mark REQ-01 complete based only on navigation or a development State Lab.

Its production acceptance criteria must be verified in the relevant implemented workspaces.

## 18. Implement core contracts

Implement the approved shared contracts required for the foundation.

These may include:

- Application information.
- Application configuration.
- Application error.
- IPC request.
- IPC response.
- Result type.
- Shared identifiers.
- Runtime validation interfaces.

Introduce project schema contracts only where required by approved M0 tasks.

Use the approved validation library or validation strategy.

Avoid speculative interfaces for future features.

Keep contracts independent of renderer-specific implementation details where practical.

## 19. Implement application configuration

Define appropriate configuration for:

- Development mode.
- Production mode.
- Application version.
- Application name.
- Logging.
- Approved feature availability.
- Environment-specific behavior.
- Application data directories where required.

Validate configuration at startup.

Do not store credentials in source code.

Provide an example environment configuration only if required.

Do not require paid APIs or external accounts for application startup.

## 20. Implement error handling

Implement the error-handling foundation.

Include:

- Application error categories.
- Structured error codes.
- User-facing error messages.
- Renderer error boundaries.
- IPC error handling.
- Startup failure handling.
- Unexpected error logging.

Do not expose sensitive filesystem paths, credentials, or internal stack traces unnecessarily.

Provide understandable user-facing messages.

Do not silently swallow important errors.

## 21. Implement local logging

Use the approved observability approach.

Implement the minimum logging foundation required for:

- Application startup.
- Application shutdown.
- Application errors.
- IPC errors.
- Development diagnostics.

Define:

- Log levels.
- Log format.
- Local log location where applicable.
- Sensitive data redaction.
- Log retention or rotation where required.

Avoid logging user project content unnecessarily.

Do not introduce mandatory external telemetry.

## 22. Implement application lifecycle management

Define and implement appropriate behavior for:

- Startup.
- Window initialization.
- Window close.
- Application exit.
- Resource cleanup.
- Unexpected failures.
- Development reload.

Do not leave orphaned processes running.

Do not implement AI worker lifecycle management during M0 unless required by an approved foundation task.

## 23. Configure the development environment

Use the approved technology versions and development tools.

Configure:

- Package management.
- Dependency lockfile.
- TypeScript.
- Build tooling.
- Development server.
- Desktop application development command.
- Production build command.
- Linting.
- Formatting.
- Type checking.
- Test commands.

Reuse existing configuration where appropriate.

Review dependencies before installation.

Obtain approval for new dependencies outside the approved technology stack.

Do not install unnecessary AI frameworks, models, or large runtime dependencies during M0.

## 24. Implement testing infrastructure

Configure the approved testing stack.

Include:

- Unit test configuration.
- Integration test configuration.
- UI testing foundation.
- Test fixtures.
- Test environment configuration.
- Test commands.
- Test reporting.

Implement meaningful tests for:

- Application configuration validation.
- Shared contracts.
- IPC request validation.
- IPC error handling.
- Restricted IPC operations.
- Application state updates.
- Navigation.
- Reusable UI components.
- Error boundaries.

Add an actual desktop application launch smoke test where supported by the approved testing environment.

Do not fabricate test results.

## 25. Implement security verification

Verify the production foundation against the approved security architecture.

Check:

- Renderer Node.js access restrictions.
- Context isolation.
- Preload API exposure.
- IPC channel restrictions.
- Invalid IPC input handling.
- Unauthorized operation handling.
- Navigation restrictions.
- External link handling.
- Content Security Policy.
- Sensitive data exposure.
- Dependency security findings.

Use deterministic tests where practical.

Distinguish automated security checks from manual code review.

Report unresolved findings.

## 26. Integrate the Development Agent Harness

Use the existing harness rather than creating a new one.

Verify that the production foundation integrates with:

- CLAUDE.md.
- AGENTS.md.
- Existing agent definitions.
- Existing skills.
- Existing MCP configuration.
- Existing hooks.
- Existing permission policy.
- Existing quality gates.
- Existing review workflow.

Update harness configuration only when necessary for actual production development.

Do not weaken security permissions.

Do not enable unrestricted command execution.

## 27. Agent responsibilities

Use specialized agents according to the approved agent registry.

Lead Orchestrator:

- Manage the milestone.
- Track requirements and tasks.
- Coordinate implementation and verification.
- Resolve findings.

System Architect:

- Verify implementation matches the approved architecture.
- Review module boundaries.
- Review dependency direction.

UI/UX Reviewer:

- Compare the production shell with the approved design.
- Review layout, visual consistency, interaction states, and accessibility.

QA Engineer:

- Review acceptance criteria.
- Verify tests.
- Identify missing regression coverage.
- Perform appropriate smoke tests.

Security Reviewer:

- Review Electron security.
- Review preload exposure.
- Review IPC validation.
- Review dependencies and sensitive data handling.

Technical Researcher:

- Resolve specific technical uncertainties when needed.
- Verify official documentation when implementation requires it.

Use actual available agents.

Do not invent agent reviews or claim that unavailable agents completed work.

## 28. Design fidelity verification

Use the approved design prototype as the reference.

Compare the implemented application shell with relevant design screenshots.

Where supported, capture screenshots of the running production application.

Review:

- Layout.
- Colors.
- Typography.
- Spacing.
- Navigation.
- Component styles.
- Panel proportions.
- Empty states.
- Loading states.
- Error states.
- Window resizing.
- Keyboard accessibility.

Verify the approved target window sizes.

Do not modify the original design prototype to make it match an incorrect implementation.

Document intentional deviations and their reasons.

## 29. Build verification

Run the actual approved development and build commands.

Verify:

- Dependency installation.
- Application startup.
- Development build.
- Production build.
- Type checking.
- Linting.
- Formatting checks.
- Unit tests.
- Integration tests.
- Applicable UI tests.
- Security checks.

A successful browser-only frontend preview is not sufficient proof that the desktop application works.

Launch the actual desktop runtime where the environment permits it.

If desktop launch cannot be verified, report the limitation explicitly.

Do not classify unexecuted checks as passed.

## 30. Update project documentation

Update only the documentation affected by M0 implementation.

Include relevant updates to:

- README.md.
- CLAUDE.md.
- AGENTS.md.
- DEVELOPMENT_SETUP.md.
- TASKS.md.
- ROADMAP.md.
- TEST_PLAN.md.
- ACCEPTANCE_CRITERIA.md.
- TRACEABILITY_MATRIX.md.
- DEPENDENCIES.md.
- DECISION_LOG.md.
- KNOWN_ISSUES.md.
- docs/INDEX.md.

Document actual commands for:

- Installing dependencies.
- Starting the desktop application.
- Running tests.
- Running type checking.
- Running linting.
- Creating a production build.

Do not document commands that have not been implemented.

Record architecture deviations as proposed decisions requiring approval.

## 31. Milestone implementation workflow

Execute the milestone incrementally.

### Stage A — Readiness and planning

- Verify Phase 8 approval.
- Inspect the repository.
- Review M0 tasks.
- Prepare the implementation plan.
- Obtain required approval.

### Stage B — Repository and runtime

- Create the approved production structure.
- Configure the approved toolchain.
- Implement desktop runtime.
- Implement secure process boundaries.

### Stage C — Frontend foundation

- Implement application entry point.
- Implement routing.
- Implement application shell.
- Implement required design system components.

### Stage D — Core infrastructure

- Implement shared contracts.
- Implement application state foundation.
- Implement IPC.
- Implement configuration.
- Implement logging and error handling.

### Stage E — Testing and quality gates

- Implement tests.
- Run applicable checks.
- Verify application launch.
- Verify production build.
- Perform security review.

### Stage F — Design and architecture review

- Review visual fidelity.
- Review architecture compliance.
- Review code quality.
- Resolve critical findings.

### Stage G — Completion report

- Update affected documentation.
- Update task status.
- Update traceability.
- Prepare the milestone completion report.
- Present changes for approval.

Do not move into M1 automatically.

## 32. Required completion report

Create:

docs/M0_PRODUCTION_FOUNDATION_REPORT.md

Include:

1. Executive summary.
2. Architecture baseline used.
3. Approved implementation scope.
4. Tasks completed.
5. Tasks partially completed.
6. Tasks blocked.
7. Production repository structure.
8. Implemented desktop architecture.
9. Implemented frontend architecture.
10. Implemented design system components.
11. Implemented application state foundation.
12. Implemented IPC operations.
13. Security controls.
14. Dependencies installed.
15. Development commands.
16. Build commands.
17. Test commands.
18. Actual test results.
19. Actual build results.
20. Desktop application launch evidence.
21. Design comparison evidence.
22. Architecture compliance review.
23. Security review findings.
24. QA review findings.
25. Requirement traceability updates.
26. Files created or modified.
27. Known limitations.
28. Remaining risks.
29. Unverified assumptions.
30. Git status.
31. Required approvals.
32. Recommended M1 preparation.

Provide one final milestone classification:

- M0 COMPLETE — READY FOR M1.
- M0 COMPLETE WITH CONDITIONS.
- M0 INCOMPLETE.
- M0 BLOCKED.

Do not classify the entire MotionStudio AI application as production-ready.

## 33. Acceptance criteria

M0 is complete when:

- Approved production repository structure exists.
- Desktop application starts successfully.
- Application shell is implemented.
- Approved navigation foundation works.
- Required design tokens and reusable UI components are implemented.
- Main, preload, and renderer boundaries follow the approved architecture.
- Required IPC operations are typed and validated.
- Unauthorized IPC operations are rejected.
- Application state foundation works.
- Application configuration is validated.
- Error handling foundation works.
- Local logging foundation works.
- Development commands work.
- Production build succeeds.
- Required type checks pass.
- Required lint checks pass.
- Required tests pass.
- Applicable security checks pass.
- Critical architecture deviations are resolved.
- Critical design deviations are resolved.
- Documentation matches actual implementation.
- M0 task status and traceability are updated.
- Completion evidence is recorded.
- No unresolved critical blockers remain.

Any exception must be documented and explicitly accepted.

## 34. Restrictions

Do not implement the entire product.

Do not implement full project management during M0.

Do not implement the complete scene editor.

Do not implement the complete animation engine.

Do not implement the complete timeline.

Do not implement voice generation.

Do not implement lip synchronization.

Do not implement background removal inference.

Do not implement the complete AI Director.

Do not implement the complete video export pipeline.

Do not download large AI models.

Do not introduce mandatory paid services.

Do not silently change the approved technology stack.

Do not silently change the approved architecture.

Do not modify the original design prototype.

Do not automatically copy experimental code into production.

Do not create fake functional behavior.

Do not fabricate tests, screenshots, reviews, or build results.

Do not disable security controls to make implementation easier.

Do not weaken tests to obtain passing results.

Do not introduce unnecessary infrastructure.

Do not automatically push or merge changes.

Do not begin M1 without approval.

## 35. Final instruction

Begin by inspecting ARCHITECTURE_READINESS_REPORT.md, the approved architecture baseline, the technology stack, the production repository structure, the M0 task inventory, and the existing repository.

Verify that MotionStudio AI is ready for production implementation.

Prepare a concise implementation plan and identify any required approvals.

After approval, implement M0 — Production Foundation incrementally using the existing Development Agent Harness.

Run actual development, build, test, and security verification commands.

Review the implemented application against the approved design and architecture.

Resolve critical findings.

Update affected project documentation and requirement traceability.

Prepare M0_PRODUCTION_FOUNDATION_REPORT.md.

Present the final implementation results, actual verification evidence, remaining limitations, and Git status.

Stop and wait for my approval.

The next planned milestone is M1 — Project and Asset Management.

# **6. Expected application appearance after Prompt 9.0**

At this stage, you should have a real desktop application with the approved design system, navigation, and application shell.

The following is an illustrative target, not an actual screenshot of your application.

Conceptual M0 desktop application. Project creation and advanced workspaces become functional in later milestones.

The actual implementation should follow your approved Phase 8 architecture and original design handoff.

# **7. Expected production folder structure**

Claude Code should create the required production files automatically.

&#x20;**motionstudio-ai/**

&#x20;**apps/**

&#x20;desktop/

&#x20;src/

main/

Desktop runtime

preload/

Secure bridge

renderer/

User interface

shared/

Shared contracts

packages/

tests/

scripts/

design/

experiments/

docs/

.claude/

package.json

CLAUDE.md

AGENTS.md

README.md

.gitignore

Illustrative structure. Use the actual approved architecture rather than creating unnecessary packages.

# **8. How Claude Code should work during production development**

From this point onward, use the same development workflow for every milestone.

1\. Read requirements and architecture

2\. Prepare implementation plan

3\. Review and approve plan

4\. Implement production code

5\. Run automated tests

6\. Review UI and architecture

7\. Perform security review

8\. Fix discovered issues

9\. Verify acceptance criteria

10\. Update documentation and task status

11\. Review and commit changes

12\. Proceed to next milestone

This is where your Agent Harness from Phase 6 becomes especially useful. It should help enforce the development process instead of simply generating large amounts of code.

# **9. What functionality will be available after each milestone?**

| Milestone | What you can actually do                                |
| --------- | ------------------------------------------------------- |
| M0        | Launch and navigate the desktop application             |
| M1        | Create, save, reopen projects and import assets         |
| M2        | Arrange backgrounds, characters and objects on a canvas |
| M3        | Animate objects using editable keyframes                |
| M4        | Add audio and export a real video                       |
| M5        | Manage and run approved local AI models                 |
| M6        | Generate approved voices and animate characters         |
| M7        | Generate editable animation changes from prompts        |
| M8        | Complete the full MVP animation workflow                |
| M9        | Prepare the application for distribution                |

I particularly recommend prioritizing **M0 through M4** before building advanced AI features.

Once M4 works, you will already have a basic functional animation and video editor. The AI features can then operate on top of a reliable editing engine.

# **10. Your MVP development progress tracker**

MotionStudio AI — Phase 9

# **0%**

0 of 10 milestones

M0 — Production Foundation

M1 — Project and Asset Management

M2 — Scene Editor

M3 — Timeline and Animation

M4 — Audio and Video Export

M5 — Local AI Infrastructure

M6 — Character and Voice Studio

M7 — AI Director

M8 — MVP Integration

M9 — Release Readiness

Milestone completion tracker, not an estimate of development effort or code completion. Copy progress

# **11. Expected deliverables after Prompt 9.0**

| Deliverable            | Expected result                        |
| ---------------------- | -------------------------------------- |
| Desktop application    | Real application launches              |
| Production source code | Implemented foundation                 |
| Application shell      | Approved layout and navigation         |
| Design system          | Reusable production components         |
| Secure IPC             | Validated and restricted communication |
| Application state      | Working foundation                     |
| Error handling         | Implemented                            |
| Local logging          | Implemented                            |
| Development commands   | Verified                               |
| Production build       | Successful                             |
| Automated tests        | Actual test results                    |
| Security review        | Findings documented                    |
| Git checkpoint         | Ready for approved commit              |
| Completion report      | `M0_PRODUCTION_FOUNDATION_REPORT.md`   |

# **12. What you need to do immediately**

1. Review `ARCHITECTURE_READINESS_REPORT.md`.
2. Approve the final architecture and MVP scope.
3. Commit the approved Phase 8 changes.
4. Open your MotionStudio AI repository in VS Code.
5. Paste **Prompt 9.0 — Production Foundation** into Claude Code.
6. Review and approve Claude's implementation plan.
7. Allow Claude to implement and test M0.
8. Launch the actual desktop application yourself.
9. Review `M0_PRODUCTION_FOUNDATION_REPORT.md`.
10. Approve and commit the verified implementation.
11. Proceed to **Prompt 9.1 — Project and Asset Management**.

**Important:** I have not inspected your actual Phase 8 architecture report or approved technology decisions. The Electron-based foundation, repository structure, and milestone boundaries above are recommendations based on our existing MotionStudio AI plan. Claude Code should prioritize the approved architecture in your repository if it differs.

You have already spent considerable effort on design, documentation, technical research, architecture, and Agent Harness Engineering. From now on, prioritize working software, actual verification, and incremental delivery over creating more planning documents.