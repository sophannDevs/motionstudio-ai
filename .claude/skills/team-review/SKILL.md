---
name: team-review
description: Run a multi-perspective review of a requirement, proposal, document or design question with the project's advisory agents (product-manager, system-architect, technical-researcher, ui-ux-reviewer, qa-engineer, security-reviewer), then consolidate their findings for the owner's decision. Use when a task needs more than one specialist view. Not for simple edits or single-domain questions.
---

# Team review

The main session orchestrates. The agents are read-only advisers. Only the main session edits files, and only after the owner approves.

## 1. Frame the task
- State the question, what is under review, and the decision the owner has to make.
- Find the relevant IDs (REQ, DEC, TR, TE, DQ and so on) through `docs/INDEX.md`.
- If one specialist view is enough, skip this skill and ask that agent directly.

## 2. Select only the agents needed

| The task involves | Agent |
|---|---|
| Scope, requirements, acceptance criteria, traceability | `product-manager` |
| Architecture, data model, interfaces, decisions | `system-architect` |
| Unverified technical claims, libraries, models, licences, hardware | `technical-researcher` |
| Screens, flows, components, accessibility, design compliance | `ui-ux-reviewer` |
| Test strategy, acceptance tests, evidence | `qa-engineer` |
| IPC, files, credentials, AI tool execution, consent, privacy, repository security | `security-reviewer` |

**Typical sets:**

| Task | Agents |
|---|---|
| Requirement analysis | product-manager and qa-engineer, plus ui-ux-reviewer if screens are involved |
| Architecture proposal | technical-researcher, then system-architect, then security-reviewer, plus qa-engineer when testability matters |
| Design question | ui-ux-reviewer and product-manager |
| Small documentation fix | no agents |

Use at most four agents unless the owner asks for more.

## 3. Order and parallelism
- **The full sequence is:**
  1. product-manager;
  2. technical-researcher;
  3. system-architect;
  4. ui-ux-reviewer;
  5. qa-engineer;
  6. security-reviewer.

  Skip the roles the task does not need.
- **Run agents in parallel only when their inputs are independent.**
- **When one agent needs another's result,** for example the architect needing the research, run them in turn and pass on the earlier summary, not the raw output.

## 4. Brief each agent
Each prompt contains:
- the question;
- the exact files and sections to read, never "the whole repository";
- the earlier findings it must take into account;
- a reminder to use the output format in its definition;
- a limit of 400 words for the report;
- the line "Report only; do not edit files."

## 5. Consolidate
- Merge the findings, remove duplicates, and keep track of which agent said what.
- **Resolve conflicts in this order:**
  1. approved requirements and design;
  2. accepted decisions;
  3. blocking security findings;
  4. verified evidence;
  5. judgement.

  If the order does not settle a conflict, present both options and their trade-offs to the owner.
- Check that every factual claim has a source. Mark the rest NOT VERIFIED.

## 6. Present to the owner
1. Summary.
2. Decisions needed, each with a recommendation.
3. Findings by severity.
4. Conflicts and how they were resolved.
5. Proposed file changes (none made yet).
6. Follow-ups.

## 7. After approval
- Apply the changes as the only writer. Follow the `doc-update` skill for documents.
- Record decisions in `docs/08-decisions/DECISION_LOG.md`. They stay PROPOSED until validated and approved.

## Failure handling
- **An agent fails, or returns claims without sources:** brief it once more, naming the gap. If that fails too, report the item as NOT VERIFIED.
- **An agent asks for an install, a download, a paid call or a push:** stop and ask the owner.
- **The agents' outputs exceed what the owner needs:** summarize, and link to the detail.

## Done when
The owner has a consolidated report with every conflict resolved or escalated, and every claim sourced or marked.
