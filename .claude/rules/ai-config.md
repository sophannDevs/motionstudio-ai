---
paths:
  - ".claude/**"
  - ".mcp.json"
  - "CLAUDE.md"
---
# AI development configuration

- **Owner approval comes first.** A change to `.claude/`, `.mcp.json` or `CLAUDE.md` needs the owner's approval and an update to the matching document:

  | What changes | Document to update |
  |---|---|
  | Agents | `docs/05-development/AGENT_REGISTRY.md` |
  | MCP | `docs/05-development/MCP_CONFIGURATION.md` |
  | Permissions | `docs/06-quality/AI_DEVELOPMENT_SECURITY.md` |
  | Workflows or rules | `docs/05-development/AI_DEVELOPMENT_WORKFLOW.md` |

  Decisions go in `docs/08-decisions/DECISION_LOG.md`, under DEC-010 to DEC-012.
- **Use only syntax verified for the installed Claude Code version** (`docs/05-development/DEVELOPMENT_ENVIRONMENT.md`). Claude Code ignores unknown fields without any error, so validate a change by running it.
- **Agent files:**
  - keep project agents read-only unless a decision says otherwise;
  - never set `permissionMode`;
  - never give an agent the `Agent` tool.
- **Permission rules:**
  - never weaken a deny rule, or remove an ask rule, to save prompts;
  - never commit `.claude/settings.local.json`.
- **No credentials in `.mcp.json`.** Use `${VAR}` expansion and keep the values in the user's environment.
- **Keep `CLAUDE.md` short** (under about 100 lines). Put the detail in `docs/` and link to it.
