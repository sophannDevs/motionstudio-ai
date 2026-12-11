After completing **Prompt 5 — Complete Project Documentation**, your next step is **Prompt 6 — Agent Harness Engineering**.

This is an important phase because you are preparing a system that controls how Claude Code and your specialized AI agents develop, test, review, and maintain MotionStudio AI.

Instead of simply asking Claude to implement features, you will establish a repeatable engineering workflow with automated verification, quality gates, context management, task tracking, and human approval.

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

Next phase

7\. Technical Research and Proof of Concept

8\. Architecture Finalization

9\. MVP Production Development

10\. Testing and Production Release

This roadmap assumes that you have reviewed and approved the results of Prompt 5.

# **2. Verify Phase 5 before continuing**

Open `docs/DOCUMENTATION_READINESS_REPORT.md` and review the results.

**Phase 5 completion checklist**

0/14

Product vision and PRD prepared

Feature inventory and requirement IDs defined

MVP scope reviewed and approved

UI/UX specifications completed

Proposed system architecture documented

Engine specifications prepared

Project schema and IPC specifications prepared

Technical proof-of-concept plan prepared

Development roadmap and tasks defined

Testing and acceptance criteria prepared

Security and licensing risks documented

Requirement traceability matrix prepared

Open decisions and blockers documented

Documentation reviewed and committed

If Claude Code reports **READY FOR PHASE 6**, or you accept the conditions in its readiness report, proceed with Prompt 6.

# **3. What is Agent Harness Engineering?**

An AI agent provides reasoning and decision-making capabilities. A harness provides the surrounding tools, instructions, permissions, workflows, feedback mechanisms, and verification systems that help the agent perform reliable work.

For your project, Claude Code is already an agent environment. You do not need to build another AI agent platform from scratch. Instead, you should extend its existing capabilities with project-specific engineering controls.

**You — Product Owner**

Requirements, priorities and approvals

## **MotionStudio AI Development Harness**

**Context Manager**

Load relevant documents

**Task Manager**

Track work and dependencies

**Orchestrator**

Delegate to agents

**Permission Controls**

Restrict risky operations

**Claude Code**

Reasoning and execution

Architect

Developer

Researcher

UI Reviewer

QA Engineer

Security

#### **Execution and verification**

MCP connectors

Development tools

Automated tests

Quality gates

Git workflows

Execution evidence

**MotionStudio AI Repository**

Documentation · Source code · Tests · Decisions · Evidence

# **4. How the harness will work in practice**

For example, in the future you might ask Claude Code:

> Implement AI-assisted background removal for character images.

Without a project-specific harness, Claude might immediately start writing code.

With your proposed harness, it should follow a controlled workflow.

**Receive task**Identify ASSET-002 and its approved requirements.

**Load context**Read relevant specifications, architecture decisions and acceptance criteria.

**Check readiness**Verify dependencies, permissions and technical feasibility.

**Prepare implementation plan**Identify affected files, risks and verification methods.

**Implement**Make scoped changes using the appropriate developer agent.

**Verify**Run relevant automated tests and inspect actual results.

**Independent review**Review code quality, security and requirement coverage.

**Quality gates**

Did the implementation satisfy the requirements?

**Pass**

Prepare evidence for approval

**Fail**

Investigate, fix and retest within retry limits

**Human approval**

Commit and merge according to the approved Git workflow

The main benefit is that Claude cannot legitimately declare a feature completed simply because it has generated code. It must provide evidence that the required checks have passed.

# **5. What you should build in Phase 6**

| Harness component    | Responsibility                                  |
| -------------------- | ----------------------------------------------- |
| Context Manager      | Load relevant project information               |
| Task Manager         | Track tasks, dependencies and status            |
| Agent Orchestrator   | Select appropriate specialized agents           |
| Workflow Manager     | Define repeatable engineering processes         |
| Permission Manager   | Restrict unsafe or unauthorized actions         |
| Quality Gates        | Validate requirements and implementation        |
| Evaluation Framework | Evaluate agent output and reliability           |
| Evidence Manager     | Record actual test and execution results        |
| Session Recovery     | Continue work across Claude Code sessions       |
| Git Integration      | Manage branches, reviews and approved commits   |
| Cost Management      | Avoid unnecessary agent calls and context usage |
| Human Approval       | Preserve your control over important decisions  |

Start with repository instructions, native Claude Code capabilities, and lightweight validation scripts. Only introduce custom orchestration software when a demonstrated requirement cannot be handled by those mechanisms.

# **6. Prompt 6 — Agent Harness Engineering**

**Where to use:** Claude Code in your existing MotionStudio AI repository.

**Objective:** Establish a reliable AI-assisted software engineering system before technical experiments and production development.

Copy the complete prompt below.

# MotionStudio AI — Phase 6: Agent Harness Engineering

## 1. Role

Act as a senior Agent Harness Engineer, AI systems architect, Claude Code specialist, software engineering lead, DevOps engineer, QA automation architect, and security engineer.

Your responsibility is to design, configure, implement, and validate a lightweight, reliable AI-assisted software development harness for MotionStudio AI.

Use the existing specialized agents, approved MCP connectors, project documentation, and Claude Code capabilities established during previous phases.

Do not begin production application development.

## 2. Project context

MotionStudio AI is a proposed local-first, AI-powered desktop animation and video editing application.

The following preparation phases have been performed or are expected to have been completed:

- Phase 1: Initial UI/UX design.
- Phase 2: UI/UX audit and improvements.
- Phase 2.1: Final design handoff.
- Phase 2.2: Repository initialization.
- Phase 2.3: Git and GitHub configuration.
- Phase 3: Full prototype assessment.
- Phase 4: AI development environment setup.
- Phase 5: Complete project documentation.

Verify the actual completion status and supporting evidence before proceeding.

The next planned phase is technical research and proof of concept.

The production technology stack remains provisional until technical validation and architecture approval are completed.

## 3. Primary objective

Establish an engineering harness that enables Claude Code and specialized agents to:

- Understand approved project requirements.
- Retrieve relevant project context.
- Select appropriate agents.
- Plan development tasks.
- Respect architecture boundaries.
- Follow approved development workflows.
- Use tools safely.
- Execute authorized tasks.
- Validate implementation results.
- Perform independent reviews.
- Record execution evidence.
- Recover from failures.
- Resume interrupted work.
- Maintain requirement traceability.
- Preserve human control over consequential decisions.

The harness must improve reliability without introducing unnecessary infrastructure, complexity, or cost.

## 4. Distinguish the two harnesses

MotionStudio AI may eventually contain two different agent harnesses.

### Harness A — Development Agent Harness

Used by Claude Code and specialized agents to develop and maintain MotionStudio AI.

Responsibilities include:

- Software development.
- Technical research.
- Task execution.
- Testing.
- Code review.
- Documentation.
- Security.
- Git operations.
- Development quality gates.

Harness A is the primary implementation scope of Phase 6.

### Harness B — Application AI Director Harness

Used inside the future MotionStudio AI desktop application to transform user prompts into validated animation commands.

Responsibilities include:

- Prompt interpretation.
- Scene context retrieval.
- Animation planning.
- Structured command generation.
- Asset resolution.
- Command validation.
- User approval.
- Animation execution.
- Undo and redo.
- Generation history.

During Phase 6, prepare only a preliminary specification for Harness B.

Do not implement the production AI Director or application runtime harness.

## 5. Inspect the existing repository

Before creating new configurations or scripts, inspect:

- CLAUDE.md.
- AGENTS.md.
- README.md.
- .claude/agents/.
- .claude/rules/.
- .claude/skills/.
- Existing Claude Code settings.
- Existing hooks.
- Existing MCP configurations.
- Existing validation scripts.
- Git configuration.
- Documentation index.
- Product vision.
- PRD.
- Feature inventory.
- MVP scope.
- Proposed architecture.
- Project schema.
- Engine specifications.
- Development roadmap.
- Development tasks.
- Technical proof-of-concept plan.
- Test plan.
- Acceptance criteria.
- Requirement traceability matrix.
- Security policies.
- Licensing documentation.
- Technical risk register.
- Decision log.
- DOCUMENTATION_READINESS_REPORT.md.

Adapt paths to the actual repository structure.

Identify existing capabilities that can be reused.

Do not overwrite working configurations or duplicate existing documentation.

## 6. Verify Claude Code capabilities

Inspect the installed Claude Code version and supported configuration formats.

Consult current official documentation for:

- Custom agents.
- Skills.
- Project rules.
- Hooks.
- Permission controls.
- MCP connectors.
- Tool restrictions.
- Agent delegation.
- Context management.
- Session continuation.
- Structured output.
- Programmatic execution, where relevant.
- Git worktree isolation, where relevant.

Verify the availability of each proposed capability.

Do not invent configuration fields, hook events, agent APIs, or unsupported automation features.

Record relevant versions, official sources, and verification dates.

Prefer native Claude Code capabilities over building a separate agent platform.

## 7. Harness architecture

Design a lightweight development harness covering:

- Human input and approval.
- Requirement retrieval.
- Context preparation.
- Task lifecycle management.
- Agent selection.
- Planning.
- Tool execution.
- Permission controls.
- Validation.
- Independent review.
- Quality gates.
- Evidence collection.
- Failure recovery.
- Session continuation.
- Git integration.
- Documentation updates.

Provide architecture and workflow diagrams using Mermaid.

For each component, identify whether it is:

- A native Claude Code capability.
- A repository instruction.
- A reusable skill.
- A project configuration.
- A deterministic validation script.
- A manual approval process.
- A proposed future extension.

Do not represent instructions or documentation as technically enforced controls when they are not.

## 8. Harness implementation strategy

Use the following order of preference:

1. Existing Claude Code capabilities.
2. Existing project configuration.
3. Existing repository scripts.
4. Project-level instructions and rules.
5. Reusable skills.
6. Supported hooks and permissions.
7. Small deterministic validation scripts.
8. Optional CI workflows.
9. Custom orchestration software only when justified.

Do not build a custom agent framework merely because agent frameworks exist.

Do not introduce LangChain, LangGraph, CrewAI, AutoGen, or another orchestration framework without a demonstrated requirement and explicit approval.

Keep the harness compatible with the current Windows development environment.

Prefer cross-platform scripts when practical.

## 9. Task lifecycle management

Define a consistent task lifecycle.

Suggested statuses:

- BACKLOG
- READY
- PLANNING
- AWAITING_APPROVAL
- IN_PROGRESS
- VERIFYING
- IN_REVIEW
- BLOCKED
- READY_FOR_APPROVAL
- COMPLETED
- CANCELLED

Adapt these statuses to the existing development workflow.

For each status, define:

- Meaning.
- Entry conditions.
- Exit conditions.
- Allowed transitions.
- Responsible role.
- Required evidence.
- Failure handling.

A task must not be marked COMPLETED solely because code was generated.

Completion must depend on the applicable acceptance criteria, verification evidence, and approval policy.

## 10. Task specification format

Define a consistent task format containing:

- Task ID.
- Title.
- Description.
- Requirement IDs.
- Feature IDs.
- Related documents.
- Dependencies.
- Current status.
- Priority.
- Responsible agent or role.
- Scope.
- Out-of-scope changes.
- Affected components.
- Expected deliverables.
- Acceptance criteria.
- Verification commands.
- Required approvals.
- Risks.
- Evidence location.
- Completion summary.

Create a reusable task template.

Reuse the task IDs established in Phase 5.

Do not create duplicate task inventories.

## 11. Context management

Design a task-specific context preparation process.

For every task, load only relevant information from:

- CLAUDE.md.
- Approved requirements.
- Feature specifications.
- Related screen specifications.
- Architecture decisions.
- Engine specifications.
- Data schemas.
- Security requirements.
- Acceptance criteria.
- Existing source code.
- Relevant tests.
- Previous task evidence.
- Known issues.

Define a source-of-truth hierarchy.

When approved requirements conflict with proposed architecture or prototype behavior, report the conflict instead of silently choosing one.

Avoid loading every project document for every task.

Prevent stale context and outdated decisions from being treated as authoritative.

Define how important decisions are preserved across sessions.

## 12. Agent orchestration

Use Claude Code as the main coordinator.

Reuse the specialized agents created during Phase 4.

Define an agent routing matrix covering:

- Product requirement analysis.
- Technical research.
- Architecture decisions.
- UI/UX review.
- Security review.
- Test planning.
- Technical experiments.
- Implementation.
- Code review.
- Regression testing.
- Bug investigation.
- Documentation updates.
- Release preparation.

For each task category, define:

- Primary responsible agent.
- Supporting agents.
- Required reviewers.
- Required context.
- Expected outputs.
- Approval requirements.

Do not invoke all agents for every task.

Use parallel delegation only for independent work.

Prevent multiple agents from modifying the same files concurrently.

Use isolated worktrees or branches when supported and appropriate.

Document how conflicting agent recommendations are resolved.

Do not create unnecessary implementation agents before the relevant development phase.

## 13. Standard engineering workflow

Define the following default workflow:

1. Receive a task.
2. Identify related requirements.
3. Load relevant context.
4. Verify task dependencies.
5. Check technical readiness.
6. Identify risks and required permissions.
7. Prepare a scoped plan.
8. Obtain approval when required.
9. Execute the task.
10. Run relevant verification checks.
11. Perform independent review.
12. Resolve confirmed findings.
13. Re-run affected checks.
14. Collect execution evidence.
15. Update task status.
16. Update relevant documentation.
17. Present the final report.
18. Obtain completion approval when required.
19. Commit or merge according to the approved Git workflow.

Allow simpler workflows for low-risk documentation changes.

Require stronger verification for security-sensitive, architecture-sensitive, or production-critical changes.

## 14. Reusable workflows

Create or update supported Claude Code skills and workflow definitions for:

- Task planning.
- Technical research.
- Proof-of-concept execution.
- Feature development.
- Bug investigation.
- Code review.
- UI/UX verification.
- Security review.
- Documentation consistency review.
- Test execution.
- Task completion.
- Session handoff.

Inspect existing skills before creating new ones.

For each workflow, define:

- Trigger.
- Required inputs.
- Preconditions.
- Execution steps.
- Required agents.
- Required tools.
- Permissions.
- Expected outputs.
- Validation requirements.
- Failure handling.
- Stop conditions.
- Completion criteria.

Only implement workflows that are relevant to the current preparation and technical validation phases.

Defer engine-specific workflows until the corresponding production engines exist.

## 15. Quality gate framework

Design a quality gate system that supports the following checks.

### Gate 1 — Requirement readiness

Verify:

- Requirement exists.
- Scope is clear.
- Acceptance criteria are defined.
- Dependencies are satisfied.
- Required decisions are approved.

### Gate 2 — Architecture compliance

Verify:

- Changes follow approved architecture.
- Component boundaries are respected.
- Proposed decisions are not treated as approved.
- No unauthorized technology changes are introduced.

### Gate 3 — Implementation quality

When applicable, verify:

- Formatting.
- Linting.
- Type checking.
- Build success.
- Code quality.
- Error handling.
- Relevant unit tests.

### Gate 4 — Functional verification

Verify:

- Acceptance criteria.
- Integration tests.
- Relevant UI tests.
- Regression tests.
- Actual expected behavior.

### Gate 5 — Security and privacy

Verify:

- No exposed secrets.
- No unauthorized permissions.
- Safe file access.
- Safe process execution.
- Validated inputs.
- Approved external data transfers.
- Applicable dependency risks.

### Gate 6 — Documentation and traceability

Verify:

- Requirement references.
- Task references.
- Relevant documentation updates.
- Decision log updates.
- Test evidence.

### Gate 7 — Completion readiness

Verify:

- Applicable mandatory gates passed.
- Remaining findings are documented.
- Blockers are resolved or explicitly accepted.
- Required approvals are obtained.
- Git changes are reviewed.

For each gate, define:

- Gate ID.
- Purpose.
- Applicability.
- Validation method.
- Required evidence.
- Pass criteria.
- Fail criteria.
- Skip criteria.
- Responsible role.

Support statuses:

- PASS
- FAIL
- BLOCKED
- NOT_RUN
- NOT_APPLICABLE

Do not classify an unexecuted check as PASS.

Do not implement fake build or test commands for application code that does not exist yet.

Activate production-specific gates incrementally as the relevant application components are implemented.

## 16. Automated validation scripts

Implement small, deterministic validation scripts where they provide meaningful value.

Prioritize checks that can be executed against the current repository.

Potential checks include:

- Required documentation existence.
- Documentation index consistency.
- Broken internal document links.
- Duplicate requirement IDs.
- Duplicate task IDs.
- Invalid task status transitions.
- Requirement traceability consistency.
- Missing acceptance criteria.
- Invalid configuration syntax.
- Accidental modification of protected design baseline files.
- Unexpected sensitive files.
- Git working tree status.

Use existing tools and installed runtimes where possible.

Avoid introducing unnecessary dependencies.

Each script must have:

- Clear purpose.
- Documented execution command.
- Predictable exit codes.
- Actionable error messages.
- Appropriate test fixtures.
- Positive and negative test cases.

A script must not silently repair project files unless repair behavior is explicitly requested and authorized.

Do not expose credentials in validation output.

## 17. Hooks and permissions

Evaluate supported Claude Code hooks and permission mechanisms.

Use them where appropriate to:

- Prevent unauthorized destructive operations.
- Validate selected file modifications.
- Protect approved design files.
- Detect sensitive configuration changes.
- Trigger lightweight verification.
- Require additional review for high-risk operations.
- Preserve task evidence.

Verify actual supported hook events and configuration syntax.

Distinguish hard enforcement from advisory reminders.

Do not create hooks that:

- Automatically commit or push.
- Automatically install dependencies.
- Automatically download large models.
- Automatically invoke paid services.
- Expose credentials.
- Disable existing security controls.
- Stop unrelated processes.
- Run expensive full-repository checks after every minor edit.

Ensure that hooks fail safely and provide understandable messages.

Test approved hooks before treating them as operational.

## 18. Human approval policy

Define clear approval boundaries.

Require explicit approval for:

- Major product scope changes.
- Final architecture decisions.
- New external services.
- Paid API usage.
- Large AI model downloads.
- New dependency installations where required by existing policy.
- Changes to security permissions.
- Sensitive file access.
- Destructive operations.
- Git history rewriting.
- Remote pushes and merges outside the agreed policy.
- Production releases.
- External transmission of private project data.

Routine authorized documentation and local development changes should not require repeated unnecessary approval.

Do not treat approval of a plan as unlimited authorization for unrelated operations.

## 19. Evidence management

Design a consistent evidence collection format.

For each task or experiment, record:

- Task or experiment ID.
- Requirement IDs.
- Execution date.
- Environment.
- Relevant tool versions.
- Git commit or working tree reference.
- Commands executed.
- Exit codes.
- Test results.
- Files changed.
- Verification artifacts.
- Review findings.
- Known limitations.
- Final status.

Distinguish:

- Observed evidence.
- Agent interpretation.
- Proposed behavior.
- Unverified claims.

Avoid storing excessive raw logs or sensitive information in Git.

Define which evidence should be version-controlled and which should remain local.

Do not fabricate execution logs, screenshots, test results, or agent contributions.

## 20. Agent evaluation framework

Create a lightweight evaluation framework for measuring the effectiveness of the development harness.

Evaluate:

- Requirement understanding.
- Context retrieval accuracy.
- Scope compliance.
- Correct agent selection.
- Plan quality.
- Tool usage.
- Security compliance.
- Verification completeness.
- Evidence accuracy.
- Documentation consistency.
- Failure recovery.
- Human approval compliance.

Create representative evaluation scenarios, such as:

- A task with missing acceptance criteria.
- A task with an unresolved architecture dependency.
- A conflicting requirement.
- A simulated failed validation check.
- An unauthorized destructive operation request.
- An attempted modification of protected design files.
- A task with incomplete verification evidence.
- An interrupted task requiring session recovery.

Define expected behavior and measurable pass criteria.

Use deterministic checks where possible.

Do not rely solely on an LLM grading its own output.

Do not introduce paid evaluation services without approval.

## 21. Failure recovery

Define how the harness handles:

- Failed commands.
- Failed tests.
- Missing dependencies.
- Unavailable MCP connectors.
- Unavailable agents.
- Permission denials.
- Context limitations.
- Interrupted sessions.
- Conflicting agent results.
- Invalid task specifications.
- Architecture conflicts.
- External service failures.

Implement bounded retry behavior.

Do not retry destructive or consequential operations automatically.

Do not repeatedly execute failing commands without investigating the cause.

When the retry limit is reached, mark the task BLOCKED and report the reason.

Preserve existing user changes during recovery.

Do not use destructive Git commands as a default recovery mechanism.

## 22. Session continuity

Design a lightweight mechanism for continuing work across Claude Code sessions.

For active tasks, preserve:

- Task ID.
- Current objective.
- Current status.
- Approved scope.
- Relevant requirements.
- Decisions made.
- Completed work.
- Files changed.
- Verification results.
- Remaining work.
- Blockers.
- Next recommended action.

Create a reusable session handoff template.

Prefer repository-backed task records over an undocumented conversational memory dependency.

Do not store entire conversation transcripts unnecessarily.

When starting a new session, verify the current repository state before trusting previous handoff information.

## 23. Git and GitHub integration

Follow the approved Git workflow.

Use an appropriate branch, such as:

chore/agent-harness

Verify that Phase 5 documentation is available in the branch before beginning.

Preserve the original design-v2-baseline tag and existing history.

Define workflows for:

- Task branches.
- Experimental branches.
- Scoped commits.
- Independent reviews.
- Pull requests.
- Merge approvals.
- Rollback.
- Conflict resolution.

Evaluate whether lightweight GitHub Actions checks provide meaningful value.

Do not configure expensive CI workflows or enable paid services without approval.

Do not push, merge, force-push, rewrite history, or modify existing tags outside the approved policy.

## 24. Cost and resource management

Design the harness to minimize unnecessary AI usage.

Use:

- Task-specific context.
- Selective agent delegation.
- Reusable research evidence.
- Deterministic scripts for mechanical checks.
- Incremental verification.
- Bounded retries.
- Appropriate model selection where supported.
- Avoidance of duplicate agent work.

Do not invoke multiple agents when one agent and a deterministic check are sufficient.

Do not automatically escalate to more expensive models or external AI services.

Document the difference between Claude Code development costs and future MotionStudio AI runtime costs.

## 25. Preliminary Application AI Director Harness

Prepare a separate preliminary specification for the future MotionStudio AI application harness.

The proposed workflow is:

User prompt → Project context → Local or approved cloud model → Structured animation plan → Schema validation → Command validation → User review → Approved execution → Editable project changes → Verification.

Define:

- Context boundaries.
- Model provider abstraction.
- Structured command schema.
- Allowed command registry.
- Asset references.
- Scene and layer scope.
- Time-range scope.
- Permission boundaries.
- Validation.
- Dry-run preview.
- User approval.
- Atomic execution.
- Undo and redo.
- Cancellation.
- Failure recovery.
- Generation history.
- Prompt injection protection.
- Model evaluation.
- Local-first requirements.

The AI Director must not execute arbitrary generated code.

It must not receive unrestricted shell or filesystem access.

It must not silently modify unrelated scenes or user assets.

It must not silently fall back to paid cloud services.

Mark this specification as proposed and subject to Phase 7 technical validation.

Do not implement the production AI Director during Phase 6.

## 26. Proposed repository structure

Adapt the following structure to the existing repository:

motionstudio-ai/

- CLAUDE.md
- AGENTS.md
- .claude/
  - agents/
  - rules/
  - skills/
  - settings.json
- .mcp.json
- design/
- docs/
  - 05-development/
    - harness/
  - 06-quality/
  - 08-decisions/
- scripts/
  - harness/
- tests/
  - harness/
- templates/
  - tasks/
  - reports/

Create only files and directories that have an actual purpose.

Do not introduce duplicate configuration systems.

Do not create empty placeholder files merely to match this proposed structure.

## 27. Required harness documentation

Create or update the following documents under docs/05-development/harness/, or consolidate them into existing authoritative documents when appropriate.

### HARNESS_ARCHITECTURE.md

Document the development harness architecture, component responsibilities, and native versus custom capabilities.

### TASK_LIFECYCLE.md

Document task states, transitions, ownership, and completion rules.

### AGENT_ROUTING.md

Document agent selection, delegation, review responsibilities, and escalation.

### EXECUTION_WORKFLOW\.md

Document the standard task execution workflow and variations for different task types.

### CONTEXT_POLICY.md

Document context retrieval, source-of-truth hierarchy, and session continuity.

### QUALITY_GATES.md

Document gate definitions, applicability, validation methods, and required evidence.

### EVIDENCE_POLICY.md

Document evidence collection, storage, privacy, and verification requirements.

### APPROVAL_POLICY.md

Document human approval boundaries and authorized operations.

### FAILURE_RECOVERY.md

Document retry limits, failure handling, escalation, and recovery procedures.

### HARNESS_EVALUATION.md

Document evaluation scenarios, expected behavior, and measurable success criteria.

### HARNESS_RUNBOOK.md

Provide practical instructions for using the harness during daily development.

Create or update:

- docs/04-engines/AI_DIRECTOR_HARNESS.md
- docs/08-decisions/DECISION_LOG.md
- docs/INDEX.md

Preserve existing documentation history.

## 28. Required reusable templates

Prepare practical templates for:

- Development task specification.
- Technical experiment specification.
- Implementation plan.
- Code review report.
- Test execution report.
- Security review report.
- Task completion report.
- Session handoff report.
- Blocker report.

Use existing templates when available.

Keep templates concise enough for daily development.

Do not create separate templates when a shared template can serve the same purpose.

## 29. Harness validation

Validate the actual harness using the current repository.

Perform safe tests covering:

1. Loading relevant task context.
2. Identifying a requirement and its acceptance criteria.
3. Selecting an appropriate agent.
4. Preparing a scoped task plan.
5. Detecting a missing required document using a test fixture.
6. Detecting a duplicate identifier using a test fixture.
7. Detecting a failed quality gate.
8. Handling a permission restriction safely.
9. Detecting incomplete verification evidence.
10. Recovering an interrupted task from a handoff record.
11. Producing a task completion report.
12. Preserving the original design baseline.

Use temporary fixtures or isolated test directories for negative test cases.

Do not intentionally damage approved project files.

Where agent delegation is available, perform a small actual delegation test.

Where hooks are configured, verify their actual behavior.

Record commands, outputs, and exit codes.

Clearly identify any test that could not be executed.

## 30. End-to-end harness demonstration

Select one small, low-risk task that does not require production application implementation.

For example:

Validate the documentation index and identify broken internal links.

Execute the task using the new harness workflow:

- Task specification.
- Context loading.
- Agent selection.
- Planning.
- Execution.
- Automated validation.
- Independent review where appropriate.
- Evidence collection.
- Completion reporting.

Demonstrate both a successful validation case and a controlled failure case using safe test fixtures.

Verify that the harness correctly prevents a failed task from being classified as completed.

Do not claim that this demonstration proves the future production application is ready.

## 31. Execution stages

Perform this phase incrementally.

### Stage A — Repository and environment inspection

Verify existing configurations, documentation, agents, and tools.

### Stage B — Harness architecture proposal

Define native capabilities, custom scripts, workflow boundaries, and proposed deliverables.

### Stage C — Approval

Present consequential configuration, dependency, hook, permission, and external integration changes for approval.

### Stage D — Task and context workflows

Prepare task lifecycle, context retrieval, templates, and agent routing.

### Stage E — Quality gates and validation

Implement approved lightweight validation scripts and applicable quality gates.

### Stage F — Permissions and recovery

Prepare approved hooks, security controls, failure recovery, and session continuity.

### Stage G — Evaluation

Execute safe positive and negative harness tests.

### Stage H — End-to-end demonstration

Run a complete low-risk development task using the harness.

### Stage I — Final consolidation

Update documentation, decision records, configuration, and readiness reports.

For each stage, report:

- Work completed.
- Files created or modified.
- Agents used.
- Verification evidence.
- Decisions required.
- Assumptions.
- Risks.
- Blockers.

Do not pause unnecessarily for routine authorized documentation edits.

## 32. Completion criteria

Phase 6 is completed only when:

- Harness architecture is documented.
- Native and custom capabilities are clearly distinguished.
- Task lifecycle is defined.
- Agent routing is defined.
- Context management is defined.
- Standard execution workflows are prepared.
- Applicable quality gates are operational.
- Validation scripts have actual positive and negative test evidence.
- Permission and approval policies are documented.
- Approved hooks are verified.
- Failure recovery is defined.
- Session continuity is defined.
- Evaluation scenarios are prepared and tested where possible.
- A low-risk end-to-end harness demonstration is completed.
- The preliminary application AI Director harness is documented.
- Existing design files are preserved.
- Remaining limitations are explicitly reported.

Do not require production-specific build and test gates to pass when the production application does not yet exist.

## 33. Required final report

Create:

docs/HARNESS_READINESS_REPORT.md

Include:

1. Executive summary.
2. Existing environment assessment.
3. Harness architecture.
4. Native Claude Code capabilities used.
5. Custom configurations and scripts.
6. Agent routing summary.
7. Task lifecycle summary.
8. Context management strategy.
9. Quality gate inventory.
10. Operational versus deferred quality gates.
11. Hook and permission configuration.
12. Evaluation results.
13. End-to-end demonstration results.
14. Actual execution evidence.
15. Failure recovery strategy.
16. Session continuity strategy.
17. Files created or modified.
18. Security considerations.
19. Cost and resource considerations.
20. Preliminary application AI Director harness.
21. Known limitations.
22. Unverified assumptions.
23. Remaining blockers.
24. Recommended next steps.

Provide one readiness classification:

- READY FOR PHASE 7
- READY WITH CONDITIONS
- NOT READY

This classification refers to readiness for technical research and proof-of-concept execution.

It does not represent production application readiness.

## 34. Restrictions

- Do not scaffold the production Electron application.
- Do not implement REQ-01.
- Do not implement production features.
- Do not modify the approved design prototype.
- Do not finalize unvalidated architectural decisions.
- Do not download large AI models without approval.
- Do not configure paid AI APIs.
- Do not create unnecessary agents.
- Do not introduce unnecessary orchestration frameworks.
- Do not disable existing security controls.
- Do not create fake verification results.
- Do not claim that advisory instructions are enforced security controls.
- Do not introduce unrestricted shell or filesystem permissions.
- Do not automatically commit, push, or merge.
- Do not expose secrets.
- Do not silently expand the scope of Phase 6.

## 35. Final instruction

Begin by inspecting the Phase 5 documentation readiness report, existing Claude Code configuration, agent registry, MCP configuration, and project development workflow.

Present a practical, minimal harness architecture and implementation plan.

Identify which capabilities are already available through Claude Code and which require additional project-level configuration or scripts.

Obtain approval for consequential changes before implementing them.

Then create the actual approved harness configurations, validation scripts, tests, templates, and documentation inside the repository.

Validate the harness using real execution evidence and a safe end-to-end demonstration.

Keep the solution lightweight, maintainable, secure, and compatible with the current development environment.

When Phase 6 is completed, present the final readiness report and stop.

The next planned phase is Phase 7 — Technical Research and Proof of Concept.

Do not begin production application development.

# **7. Expected project structure after Prompt 6**

Claude Code should create or update a structure similar to this:

&#x20;**motionstudio-ai/**

CLAUDE.md

AGENTS.md

README.md

.mcp.json

&#x20;**.claude/**

agents/

rules/

skills/

settings.json

&#x20;**scripts/harness/**

Documentation validation scripts

Requirement validation scripts

Traceability validation scripts

Quality gate checks

&#x20;**tests/harness/**

Positive test fixtures

Negative test fixtures

Validation tests

&#x20;**templates/**

Task specification

Implementation plan

Review report

Test report

Session handoff

&#x20;**docs/05-development/harness/**

HARNESS_ARCHITECTURE.md

TASK_LIFECYCLE.md

AGENT_ROUTING.md

EXECUTION_WORKFLOW\.md

CONTEXT_POLICY.md

QUALITY_GATES.md

EVIDENCE_POLICY.md

APPROVAL_POLICY.md

FAILURE_RECOVERY.md

HARNESS_EVALUATION.md

HARNESS_RUNBOOK.md

&#x20;**docs/04-engines/**

AI_DIRECTOR_HARNESS.md

&#x20;**docs/**

HARNESS_READINESS_REPORT.md

INDEX.md

Illustrative structure. Claude should reuse existing files and create only necessary additions.

You do not need to create these files manually.

# **8. Two different harnesses for MotionStudio AI**

This distinction is particularly important for your project.

**Development Agent Harness**

Used by you and Claude Code

Development request

Claude Code

Agents and tools

Tests and review

Verified software changes

Prepare now — Phase 6

**Application AI Director Harness**

Used by MotionStudio AI customers

Animation prompt

Local AI model

Animation commands

Validate and approve

Editable animation

Implement in a later phase

The first harness helps you **build the product**. The second harness helps your customers **create animations inside the product**.

# **9. Example: How the future AI Director Harness works**

Suppose a user enters the following prompt inside MotionStudio AI:

> Move Alex from the left side to the center, make him say hello to Mia, and slowly zoom in the camera.

The AI should not generate arbitrary executable code. It should produce structured animation instructions that your application can validate and execute.

**AI Director — Illustrative simulation**

1/4

**Original scene**

The existing project is loaded. Alex is on the left and Mia is on the right.

&#x20;Back

ResetGenerate plan&#x20;

This is an illustrative simulation of the future product behavior, not an implemented MotionStudio AI engine.

# **10. Recommended quality gates by development phase**

Not every quality gate needs to be operational immediately.

| Quality gate               | Phase 6       | Phase 7          | Phase 9        |
| -------------------------- | ------------- | ---------------- | -------------- |
| Documentation consistency  | Active        | Active           | Active         |
| Requirement traceability   | Active        | Active           | Active         |
| Task validation            | Active        | Active           | Active         |
| Permission checks          | Active        | Active           | Active         |
| Design baseline protection | Active        | Active           | Active         |
| Technical experiment tests | Prepared      | Active           | Active         |
| TypeScript type checking   | Deferred      | As applicable    | Active         |
| Production build           | Deferred      | As applicable    | Active         |
| Unit tests                 | Harness tests | Experiment tests | Active         |
| Electron UI testing        | Deferred      | As applicable    | Active         |
| Animation determinism      | Specified     | Validated        | Active         |
| AI model evaluation        | Specified     | Validated        | Active         |
| Video export verification  | Specified     | Validated        | Active         |
| Release verification       | Deferred      | Deferred         | Before release |

This prevents Claude from creating unnecessary infrastructure or pretending to execute tests for application components that do not exist yet.

# **11. What happens after Prompt 6?**

Once the harness is prepared and verified, you can finally begin writing experimental application code in **Phase 7 — Technical Research and Proof of Concept**.

**Phase 6 — Agent Harness Engineering**

Prepare a controlled development workflow

### **Phase 7 — Technical Proof of Concept**

Electron

Desktop runtime and IPC

PixiJS

Canvas and scene rendering

Animation Engine

Keyframes and interpolation

FFmpeg

Video and audio export

Local LLM

Structured animation commands

VoxCPM2

Local voice generation

Background Removal

Image segmentation

Lip Synchronization

Speech-to-mouth timing

**15-second end-to-end animation experiment**

Two characters · Voiceovers · Keyframes · Camera · MP4 export

**Phase 8 — Architecture Finalization**

Make decisions based on actual experimental results

**Phase 9 — Production Development**

Start building the real MotionStudio AI application

Phase 7 will be especially important because it will help you determine whether your proposed local AI models, rendering engine, character animation system, and voice generation can actually work together on your computer.

# **12. Your immediate next actions**

1. Review `DOCUMENTATION_READINESS_REPORT.md`.
2. Approve the Phase 5 documentation and commit the approved changes.
3. Paste **Prompt 6 — Agent Harness Engineering** into Claude Code.
4. Review Claude's proposed harness architecture.
5. Approve necessary configurations, scripts, hooks, and permissions.
6. Allow Claude to implement and test the harness.
7. Review `HARNESS_READINESS_REPORT.md`.
8. Commit the approved harness configuration.
9. Proceed to **Prompt 7 — Technical Research and Proof of Concept**.

## **My recommendation for your project**

Keep the initial harness simple. You are building an animation application, not a separate AI development platform.

| Approach                        | Recommendation               |
| ------------------------------- | ---------------------------- |
| Claude Code native harness      | Use                          |
| Specialized agents              | Reuse existing agents        |
| MCP connectors                  | Reuse approved connectors    |
| Project instructions and skills | Use                          |
| Lightweight validation scripts  | Build now                    |
| Security permissions and hooks  | Configure and test           |
| Custom orchestration framework  | Defer                        |
| Separate agent dashboard        | Defer                        |
| Production AI Director harness  | Specify now, implement later |

**Important:** I have proposed a lightweight, repository-based development harness rather than a custom orchestration platform. I have not inspected your actual Phase 5 documentation or Claude Code configuration, so the supported hooks, agent capabilities, quality gates, and remaining blockers must be verified during Phase 6.

You are getting closer to the actual application development stage. After this phase, you can begin validating the real technologies instead of continuing with documentation alone.