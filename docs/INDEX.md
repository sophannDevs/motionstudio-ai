# Documentation index

Entry point to the engineering documentation for MotionStudio AI. It lists every document in `docs/`, the design package documents it relies on, and the IDs used across them.

- **`docs/`** holds engineering documents: assessment, architecture, development process, quality and decisions. They are written during the build and change with it.
- **`design/`** holds the approved v2 design handoff. It is a read-only reference: the prototype must stay byte-identical (`python design/tools/verify/verify_package.py --no-write`). Design decisions are recorded in `design/docs/`, as CLAUDE.md requires.

## 1. Engineering documents

| Document | Purpose | Phase | Status |
|---|---|---|---|
| [PROJECT_INITIALIZATION_REPORT.md](PROJECT_INITIALIZATION_REPORT.md) | Repository and design-baseline check before any work | 2 · Initialization | Committed |
| [02-design/PROTOTYPE_ASSESSMENT.md](02-design/PROTOTYPE_ASSESSMENT.md) | **Start here for the assessment.** Summary, counts and readiness | 3 · Assessment | For owner review |
| [02-design/SCREEN_ASSESSMENT.md](02-design/SCREEN_ASSESSMENT.md) | 16 screens; 134 features classified | 3 · Assessment | For owner review |
| [02-design/COMPONENT_REUSE_MATRIX.md](02-design/COMPONENT_REUSE_MATRIX.md) | 75 components: reuse, refactor, rebuild, remove | 3 · Assessment | For owner review |
| [02-design/DESIGN_GAP_ANALYSIS.md](02-design/DESIGN_GAP_ANALYSIS.md) | Partly fixed findings, discrepancies, new gaps, design questions | 3 · Assessment | For owner review |
| [02-design/PROTOTYPE_VERIFICATION_REPORT.md](02-design/PROTOTYPE_VERIFICATION_REPORT.md) | What was run, the results, confirmed defects, what was not verified | 3 · Assessment | For owner review |
| [03-architecture/SHARED_STATE_ASSESSMENT.md](03-architecture/SHARED_STATE_ASSESSMENT.md) | State today, drift, cross-screen flows, background work, undo | 3 · Assessment | For owner review |
| [03-architecture/TECHNOLOGY_COMPATIBILITY.md](03-architecture/TECHNOLOGY_COMPATIBILITY.md) | 14 candidate technologies classified | 3 · Assessment | For owner review |
| [03-architecture/INITIAL_TECHNICAL_RISKS.md](03-architecture/INITIAL_TECHNICAL_RISKS.md) | Risk register, experiments, blockers | 3 · Assessment | For owner review |
| [05-development/AI_DEVELOPMENT_WORKFLOW.md](05-development/AI_DEVELOPMENT_WORKFLOW.md) | **Start here for AI-assisted work.** Roles, agent collaboration, workflows, rules, Git workflow, cost | 4 · AI environment | For owner review |
| [05-development/AGENT_REGISTRY.md](05-development/AGENT_REGISTRY.md) | Six active agents, the future-agent roadmap, validation record | 4 · AI environment | For owner review |
| [05-development/MCP_CONFIGURATION.md](05-development/MCP_CONFIGURATION.md) | Configured, deferred and rejected MCP connectors, with verified facts | 4 · AI environment | For owner review |
| [05-development/CONTEXT_MANAGEMENT.md](05-development/CONTEXT_MANAGEMENT.md) | Authoritative sources and context retrieval rules | 4 · AI environment | For owner review |
| [05-development/DEVELOPMENT_ENVIRONMENT.md](05-development/DEVELOPMENT_ENVIRONMENT.md) | Tools, versions, Claude Code capabilities, configuration, limitations | 4 · AI environment | For owner review |
| [06-quality/AI_DEVELOPMENT_SECURITY.md](06-quality/AI_DEVELOPMENT_SECURITY.md) | Agent permissions, permission rules, credentials, approvals, security findings | 4 · AI environment | For owner review |
| [08-decisions/DECISION_LOG.md](08-decisions/DECISION_LOG.md) | Engineering decisions DEC-001 to DEC-012, all PROPOSED | 2–4, ongoing | For owner review |

### Folders

| Folder | Contents |
|---|---|
| `docs/` (root) | Index and phase reports |
| `docs/02-design/` | Assessment of the approved design and prototype |
| `docs/03-architecture/` | Architecture inputs: state, technology, risks. Final architecture documents will join them after the experiments |
| `docs/05-development/` | How the project is developed: AI workflow, agents, MCP, context, environment |
| `docs/06-quality/` | Quality and security: AI development security now; test strategy and results later |
| `docs/08-decisions/` | The decision log |

Other numbers are kept free for later phases. A folder is created when it gets its first document.

### AI development configuration (outside `docs/`)

| Path | Contents | Documented in |
|---|---|---|
| [CLAUDE.md](../CLAUDE.md) | Project instructions loaded by every Claude Code session | AI_DEVELOPMENT_WORKFLOW |
| `.claude/agents/` | Six advisory agent definitions | AGENT_REGISTRY |
| `.claude/skills/` | `team-review`, `tech-research`, `doc-update` | AI_DEVELOPMENT_WORKFLOW §6 |
| `.claude/rules/` | Path-scoped rules: design baseline, documentation, AI configuration | AI_DEVELOPMENT_WORKFLOW §6.3 |
| `.claude/settings.json` | Shared permission rules | AI_DEVELOPMENT_SECURITY §3 |
| `.mcp.json` | Project MCP servers (Context7) | MCP_CONFIGURATION |
| `tools/docs/check_docs.py` | Docs check: links, anchors, private paths, email addresses, secret-like strings | DEVELOPMENT_ENVIRONMENT §6 |

**Path choice for the assessment.** The owner asked for the assessment in `docs/03-assessment`. The Phase 3 brief named `docs/02-design/` and `docs/03-architecture/` for the individual documents, and in this numbering `03` means architecture. The documents follow the brief. If you prefer one assessment folder, `git mv` can move them, and the relative links between them would need updating.

## 2. Design package (read-only reference)

| Document | Use |
|---|---|
| [design/docs/DESIGN_HANDOFF.md](../design/docs/DESIGN_HANDOFF.md) | Start of the design handoff |
| [design/docs/PRODUCTION_HANDOFF_REQUIREMENTS.md](../design/docs/PRODUCTION_HANDOFF_REQUIREMENTS.md) | REQ-01 to REQ-12 with acceptance criteria |
| [design/docs/PROTOTYPE_LIMITATIONS.md](../design/docs/PROTOTYPE_LIMITATIONS.md) | What the prototype simulates |
| [design/docs/SCREEN_INVENTORY.md](../design/docs/SCREEN_INVENTORY.md) | Per-screen reference |
| [design/docs/COMPONENT_INVENTORY.md](../design/docs/COMPONENT_INVENTORY.md) | Components to build |
| [design/docs/INTERACTION_SPEC.md](../design/docs/INTERACTION_SPEC.md) | Behaviour specification |
| [design/docs/DESIGN_SYSTEM.md](../design/docs/DESIGN_SYSTEM.md) | Visual system |
| [design/docs/MOCK_DATA_SPEC.md](../design/docs/MOCK_DATA_SPEC.md) | Data model (§4) and demo data |
| [design/docs/AUDIT_REPORT.md](../design/docs/AUDIT_REPORT.md) | Audit findings (generated; never edit by hand) |

## 3. IDs used across documents

| Prefix | Meaning | Defined in |
|---|---|---|
| REQ-xx | Production requirement | PRODUCTION_HANDOFF_REQUIREMENTS |
| E, S, C, X + number | Audit finding | AUDIT_REPORT |
| H01–H21 | Handoff discrepancy | AUDIT_REPORT; `design/audit/handoff-discrepancies.txt` |
| INIT-xx, R-xx | Initialization finding, initialization risk | PROJECT_INITIALIZATION_REPORT |
| DEC-xxx | Engineering decision | DECISION_LOG |
| PA-xx | New finding from the prototype assessment | PROTOTYPE_ASSESSMENT §12 |
| V-xx | Verification check | PROTOTYPE_VERIFICATION_REPORT |
| MAIN-, EXP-, MOD-, VOI-, NAV- + number | Behaviour scenario | PROTOTYPE_VERIFICATION_REPORT §7 |
| CD-xx | Confirmed defect | PROTOTYPE_VERIFICATION_REPORT §11 |
| NV-xx | Behaviour not verified | PROTOTYPE_VERIFICATION_REPORT §12 |
| SCR-xx, F-xxx-xx | Screen, screen feature | SCREEN_ASSESSMENT |
| CMP-xx | Component | COMPONENT_REUSE_MATRIX |
| DG-xx, DQ-xx | Documentation gap, design question for the owner | DESIGN_GAP_ANALYSIS |
| T-xx | Technology | TECHNOLOGY_COMPATIBILITY |
| TR-xx, TE-xx, B-xx | Technical risk, experiment, blocker | INITIAL_TECHNICAL_RISKS |
| SEC-xx | Finding from a security review of the AI development setup | AI_DEVELOPMENT_SECURITY §9 |

---

## Change history

| Date | Change |
|---|---|
| 2026-12-11 | Created with the prototype assessment |
| 2026-12-11 | Phase 4: added the five `05-development` documents and AI_DEVELOPMENT_SECURITY; new folders 05 and 06; the AI configuration table; the SEC-xx prefix; decision log now DEC-001 to DEC-012 |
