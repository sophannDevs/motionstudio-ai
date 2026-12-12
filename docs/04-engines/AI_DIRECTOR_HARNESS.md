# AI Director harness (preliminary, proposed)

The preliminary specification of Harness B: the controls inside the future MotionStudio AI application that turn a user's prompt into validated, reviewable animation changes. It is written for the architect, the AI Director developers and the security reviewer. It is separate from Harness A, which is the development harness ([HARNESS_ARCHITECTURE.md](../05-development/harness/HARNESS_ARCHITECTURE.md)).

- **Status:** PROPOSED. Subject to Phase 7 technical validation (TE-04, TE-06, TE-08, TE-12). Nothing here is implemented.
- **Responsible role:** System Architect · **Approver:** project owner · **Date:** 2026-12-12
- **Related:** [AI_ENGINE.md](AI_ENGINE.md) (the AI Director design; this document adds the harness controls and does not repeat it) · [MODEL_MANAGEMENT.md](MODEL_MANAGEMENT.md) · [IPC_SPEC.md](../03-architecture/IPC_SPEC.md) · [SECURITY.md](../06-quality/SECURITY.md) · [POC_PLAN.md](../05-development/POC_PLAN.md) · decision DEC-009
- **Not decided here:** the model, the runtime, the schema's final shape, the sidecar transport. Those wait for Phase 7 and Phase 8.

## 1. Flow

```mermaid
flowchart LR
  U[User prompt] --> C[Project context, bounded]
  C --> M[Local model, or approved cloud model]
  M --> P[Structured plan: data only]
  P --> S[Schema validation]
  S --> V[Command validation against the registry and the project]
  V --> D[Dry-run preview]
  D --> R{User review}
  R -- approve --> X[Atomic execution: one undo step]
  R -- reject or cancel --> H[History entry, no change]
  X --> E[Editable project changes]
  E --> Q[Post-check and generation history]
```

Everything left of "Atomic execution" is read-only. The model's output is data and is never run as code ([AI_ENGINE.md](AI_ENGINE.md) §6).

## 2. Controls

| Area | Requirement | Where the design already is |
|---|---|---|
| Context boundaries | The model receives a compact description of the current project (scene, layers, assets by ID, selection, time range), never raw files, the filesystem, environment variables or other projects | [AI_ENGINE.md](AI_ENGINE.md) §4 |
| Provider abstraction | One interface (`plan(request) -> plan`) with local runtimes first; a provider is selected by the user. A cloud provider is off until the user enables it for the project, and a failure never switches provider silently | AI_ENGINE §9; MODEL_MANAGEMENT; MODEL-05 is Deferred |
| Structured command schema | A versioned plan: ordered typed steps, each naming a command, its target IDs and its parameters | AI_ENGINE §6 |
| Allowed command registry | Only registered commands can appear in a plan; each declares its parameter schema, targets, danger level and undo. An unknown command rejects the plan | AI_ENGINE §6; IPC_SPEC danger levels |
| Asset references | Assets are referenced by project ID, resolved by the app. A path, URL or name the model invents is rejected | AI_ENGINE §6 |
| Scene and layer scope | A plan declares the scene and layers it affects. A step outside the declared scope, on a locked layer, or on an unrelated scene is rejected, not silently skipped | AI_ENGINE §2, §6 |
| Time-range scope | Steps carry a time range inside the declared range and project length | AI_ENGINE §6 |
| Permission boundaries | The AI Director has no shell, no filesystem access, no network, no code evaluation and no access outside the project API. It acts only through registered commands | SECURITY SR-30, SR-31; DEC-009 |
| Validation | Twice: when the plan arrives, and against the current project at Apply (the project may have changed) | AI_ENGINE §2 principle 3; §6 |
| Dry-run preview | The review shows what would change (added, replaced, removed) before anything is applied | AI_ENGINE §2, INTERACTION_SPEC §11 |
| User approval | Nothing is applied before the user presses Apply. Replacing existing keys or clips is announced | AI-02 criterion 1 |
| Atomic execution | The whole plan applies as one undoable step, or not at all; a failing step rolls back the plan | AI-02 criterion 2 |
| Undo and redo | One undo reverts the whole plan; redo re-applies it | AI-02 |
| Cancellation | Cancelling a running generation stops the model and discards a partial plan; nothing is applied | AI_ENGINE §8 |
| Failure recovery | Invalid output gets a bounded number of repair attempts with the validation error as feedback, then a clear message. No partial application | AI_ENGINE §8 |
| Generation history | Each generation records prompt, model and version, plan, validation result and the user's decision, locally, with provenance | AI_ENGINE §10; DEC-027 |
| Local-first | The default path needs no network and no account. Cloud use needs an explicit, per-project opt-in, shows what is sent, and never happens as a fallback | AI_ENGINE §9; SECURITY SR-32, SR-36 |

## 3. Prompt-injection protection

Text from the project (layer names, imported subtitles, asset names, metadata of imported files) is untrusted data and is passed to the model inside a clearly separated data block. Whatever the model returns is checked only against the schema and the registry, so injected text cannot add a command that does not exist, reach a file, or widen the scope. Dangerous or broad plans (many layers, deletes) require extra confirmation, regardless of what the text says. This reduces the risk; it does not remove it, and the red-team prompts below test it.

## 4. Model evaluation (planned)

Measured in TE-04 on both hardware tiers, with fixed prompts and numbers agreed beforehand (POC_PLAN §7): rate of schema-valid plans, rate of registry-valid plans, scope violations, rejected injection attempts, repair success within the bound, and latency. A model is accepted for the MVP only if the owner approves the measured results. Hostile-plan tests are in AI_ENGINE §11. Evaluation uses a local fixture project and no paid service.

## 5. Must not

The AI Director must not run arbitrary generated code; receive unrestricted shell or filesystem access; modify unrelated scenes or user assets; or fall back silently to a paid or cloud service.

## 6. Open items for Phase 7 and 8

Plan schema size versus model reliability; whether the repair loop is worth its latency; the cap on plan size; how history is stored and pruned; whether a cloud option ships in the MVP (currently Deferred).

## Phase 8 note (2026-12-12)

The AI Director is **Deferred** (owner, 2026-12-12, after TE-04 FAIL; DEC-033). This design stays for its return. What is built now is the command registry it will call (ARCHITECTURE §16.4); its context will be a projection of the document with times in frames (PF-12).

---

## Change history

| Date | Change |
|---|---|
| 2026-12-12 | Created in Phase 6 as a preliminary specification (PROPOSED) |
| 2026-12-12 | Phase 8 note added |
