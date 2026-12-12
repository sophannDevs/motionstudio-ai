# AI engine (proposed)

The proposed design of the AI Director (AI-01, AI-02; Should), and the rules every AI feature follows:
- the pipeline from prompt to applied change (§3);
- the project context sent to the model (§4) and the request (§5);
- **the command-plan schema, and how plans are validated and applied** (§6);
- plan statuses (§7), failures (§8), local-only operation (§9) and provenance (§10).

AI output is **data, never code**: a plan is a list of typed steps that the app validates and runs through its own commands. Nothing the model returns is executed, evaluated or used as a path or URL.

Everything here is **PROPOSED**. The module is ARC-20; the runtime boundary is DEC-009, and whether a local model returns usable plans is assumption AA-10, tested in TE-04.

- **Status:** PROPOSED · **Responsible role:** System Architect · **Approver:** project owner · **Date:** 2026-12-11
- **Related:** [INTERACTION_SPEC.md](../02-design/INTERACTION_SPEC.md) §11 · [ARCHITECTURE.md](../03-architecture/ARCHITECTURE.md) §8.2 · [API_SPEC.md](../03-architecture/API_SPEC.md) §5 · [MODEL_MANAGEMENT.md](MODEL_MANAGEMENT.md) · [PROJECT_SCHEMA.md](../03-architecture/PROJECT_SCHEMA.md) §7.23
- **Sources:** the design's AI Director, `design/docs/INTERACTION_SPEC.md:303-355` (cited as IS), including its production note on the operation schema (IS:353); features AI-01 to AI-04 in [FEATURES.md](../01-product/FEATURES.md); models per tier in [TECH_STACK.md](../03-architecture/TECH_STACK.md) §6.2, §10. Nothing here has been implemented or tested. **[A]** marks an assumption.

## 1. Scope and readers

For the developers of the AI Director (main and renderer), the reviewer of AI safety, and the tester of AI-01 and AI-02.

- **Here:** the AI Director, and the rules shared by all AI output.
- **Elsewhere:** voice ([AUDIO_ENGINE.md](AUDIO_ENGINE.md) §7), background removal and lip sync ([CHARACTER_ENGINE.md](CHARACTER_ENGINE.md) §5, §6), models ([MODEL_MANAGEMENT.md](MODEL_MANAGEMENT.md)), the sidecar and Ollama contracts ([API_SPEC.md](../03-architecture/API_SPEC.md) §3, §5).
- **Not in the MVP:** the script-to-animation wizard and storyboard generation (AI-03, Deferred), image and video generation (AI-04, Deferred), cloud models (MODEL-05, Deferred).

## 2. Principles

1. **Nothing changes before Apply** (AI-02 criterion 1).
2. **Applying is one undo step** (AI-02 criterion 2; IS:349).
3. **Validate twice:** when the plan arrives, and against the current project at Apply (INTERACTION_SPEC §11).
4. **Respect the user's work:** locked layers are never touched; replacing existing keys or clips is announced in the review (INTERACTION_SPEC §11).
5. **The model is optional.** Without it the editor works fully; the AI Director shows why it is unavailable and links to Models.

## 3. Pipeline

```mermaid
flowchart LR
  p[Prompt, scope] --> c[Build context §4]
  c --> m[Model request §5<br/>task, Ollama, loopback]
  m --> v1[Validate on arrival §6.3]
  v1 -->|invalid| f[Failed: reasons, nothing applied]
  v1 -->|valid| r[Plan card: review §7]
  r -->|Apply| v2[Validate against the current revision §6.4]
  v2 --> a[Run steps as one command §6.5]
  v2 -->|blocked steps| r
```

The request runs as a background task (IPC-95), so it can be cancelled and is scheduled by resource class ([API_SPEC.md](../03-architecture/API_SPEC.md) §5).

## 4. Context sent to the model

The model sees a compact, text-only summary, never media files or file paths:

| Included | Not included |
|---|---|
| Project size, fps, duration; scene names and time ranges | Asset files, images, audio |
| The layers in scope: ID, name, kind, visible, locked; for characters, the swap sets and variant names | Absolute or relative paths |
| Keyed properties and key times in the time window | Other projects, settings, logs |
| The selection, the playhead and the range | Dialogue text outside the scope **[A]** |
| Library assets by ID and name (for "add" steps) | |

- **Scope** (IS:310): Entire project, Current scene (default), Selected layers, Selected character, Time range. It sets which layers are listed and the **time window**: the scene at the playhead, the in/out range, or the whole project (IS:339). "Time range" without a range is refused before any request (IS:330).
- **Size budget:** the summary is cut to fit the model's context window, scope first; what was left out is listed in the plan card **[A]**. TE-04 measures real sizes.
- **Names are data.** Layer names written by the user are quoted as strings in the context, so a layer called "ignore previous instructions" stays a name (TR-07).

## 5. The model request

- **Runtime:** Ollama on 127.0.0.1, with `format` set to the JSON schema of §6.2 and thinking disabled ([API_SPEC.md](../03-architecture/API_SPEC.md) §5).
- **Model per tier:** Qwen3.5 4B or 2B on the CPU on the minimum tier, Qwen3.5 4B or 9B on the GPU on the recommended tier ([TECH_STACK.md](../03-architecture/TECH_STACK.md) §10). The design's Qwen2.5 7B and 14B (IS:309) are replaced; Qwen2.5-3B is excluded because it is non-commercial ([TECH_STACK.md](../03-architecture/TECH_STACK.md) §6.2).
- **The system prompt** describes the step kinds and their rules. It is versioned with the schema (§6.1).
- **Timeout** per tier, set in TE-04. Stop cancels the task; the card then says "Stopped. No changes were made." (IS:318).

## 6. The command plan: schema, validation and apply

### 6.1 Versioning

The plan schema has an integer `planVersion`. The zod definition in `src/shared` (ARC-03) is the single source: it validates plans and generates the JSON schema sent to the model (`z.toJSONSchema()`, [TECH_STACK.md](../03-architecture/TECH_STACK.md) §4).

### 6.2 Schema

The step kinds follow the design's operation types, `keys`, `prop`, `clips` and `asset` (IS:353), plus two kinds of note:

```ts
interface CommandPlan {
  planVersion: 1;
  title: string;                  // ≤ 80 characters
  summary: string;                // ≤ 400 characters, shown on the card
  steps: PlanStep[];              // 1–50 steps
}

type PlanStep =
  | { kind: 'addKeys'; layerId: ID; prop: PropPath;
      keys: { t: Ticks; value: number | string; ease: Ease }[] }     // 1–100 keys
  | { kind: 'setProps'; layerId: ID;
      patch: Partial<Record<PropName, number>> }                     // base values (PROJECT_SCHEMA §7.8)
  | { kind: 'setSwap'; layerId: ID; swapSetId: ID; variantId: ID; t: Ticks }   // expression or mouth at a time
  | { kind: 'patchClips'; clipIds: ID[];
      patch: { start?: Ticks; duration?: Ticks; assetId?: ID } }
  | { kind: 'addAsset'; assetId: ID; layerKind: 'object' | 'background'; at: Ticks; duration: Ticks }
  | { kind: 'missingAsset'; word: string }                           // ≤ 40 characters; offers Import (IS:329)
  | { kind: 'unsupported'; reason: string };                         // ≤ 200 characters
```

- `PropPath`, `PropName`, `Ease`, `Ticks` and `ID` are the project schema's types (PROJECT_SCHEMA §6, §7.8, §7.11), so a plan cannot name a property the project does not have.
- **There is no step that deletes**, runs a command by name, or carries free-form instructions. Deleting through AI is not in the MVP **[A]**.
- **Every string** is displayed as text, never interpreted.

### 6.3 Validation on arrival

A plan is valid only if **every** check passes; otherwise the task fails with the list of problems and nothing is shown as applicable (AI-01 criterion 2):

1. It parses with the strict zod schema: no unknown fields, no `__proto__` keys, lengths and counts within the limits above.
2. Every `layerId`, `clipIds` entry, `assetId`, `swapSetId` and `variantId` exists in the project **at the revision the request was made against**.
3. Every target is inside the scope; targets outside it are dropped with a warning (IS:340).
4. Times are integers inside the time window and on the frame grid; values are within the PROJECT_SCHEMA §5 ranges (camera rotation ±15°, scale 0.01–10, opacity 0–1).
5. Discrete properties (`swap.*`) use only `hold`.
6. Each `patchClips` result would pass the timeline's own rules: no overlaps, minimum one frame ([TIMELINE_ENGINE.md](TIMELINE_ENGINE.md) §3).

A plan with only `missingAsset` or `unsupported` steps is shown, but cannot be applied (IS:327-337).

### 6.4 Validation at Apply

The user may edit the project while a plan waits. At Apply:

1. If the project revision is unchanged, the arrival checks still hold.
2. Otherwise each step is checked again against the **current** document: its targets still exist, are not locked (IS:341), and its times still fit the window.
3. Steps that fail are marked **blocked** with the reason; the user can apply the rest or regenerate (AI-02 criterion 3; INTERACTION_SPEC §11).
4. Steps that would **replace** existing keys or clips are listed as replacements in the review, before Apply (INTERACTION_SPEC §11). The design's "edited by hand" warning (IS:342) becomes this replacement list, since the schema does not record who made a key **[A]**.

### 6.5 Applying

- The renderer turns the remaining steps into the editor's own commands (add keys, set properties, patch clips, add a layer) and runs them as **one** history entry named "AI plan · <title>" (TIME-05 criterion 3).
- Undo of that entry marks the plan **Undone**; Redo marks it **Applied** again (IS:350).
- An AI generation record of kind `aiPlan` stores the prompt, model and the IDs the plan touched (PROJECT_SCHEMA §7.23; §10).

## 7. Plan statuses

The design's eight statuses (IS:351) are kept: **Waiting for review**, **Applied**, **Undone**, **Superseded** (a newer request was sent, IS:316), **Cancelled** (dismissed), **Preview only**, **Not supported**, **Missing asset**.

- **Preview only** was the prototype's way of showing plans it could not apply (vertical conversion, a 5 s intro; IS:327-328). In production a plan is either applicable or not; "Preview only" stays for step kinds outside the MVP, with the reason **[A]**.
- Plans live in the AI Director's conversation, which is view state. Applied plans are traceable through their AI records.

## 8. Failures

Each failure has a message and a next action (INTERACTION_SPEC §11):

| Failure | Message and action |
|---|---|
| Model not installed | "The AI model isn't installed." Link to Models (UF-12) |
| Runtime not running | "The local AI runtime isn't running." Retry; link to Models |
| Timeout | "The model took too long." Retry, or choose a smaller model |
| Invalid output | "The model's plan wasn't valid." The problems, Regenerate |
| Cancelled | "Stopped. No changes were made." |

None of these affects the project.

## 9. Local only

- With **Local only**, the default and the only MVP mode, no AI request leaves the machine (MODEL-04; REQ-08 AC1). Ollama is reached on the loopback address only and runs with cloud features disabled ([API_SPEC.md](../03-architecture/API_SPEC.md) §5).
- The test is network monitoring during the MVP scenario: no outbound request except user-started downloads (MODEL-04 criterion 1).
- Paid cloud models are Deferred and would need the paid-call gate (ARC-30).

## 10. Provenance and labelling

- Every AI output has an AI generation record: engine, model, model version, parameters, inputs, outputs and task (PROJECT_SCHEMA §7.23; DEC-027).
- The interface marks AI-generated assets and takes (`design/docs/MOCK_DATA_SPEC.md:7`).
- **Prompts** are kept in the user's own project, never in logs (ARCHITECTURE §10). Whether to keep them or only a hash is an owner question (PROJECT_SCHEMA §14).

## 11. Tests

| Test | Proves | Experiment |
|---|---|---|
| Prompt set | For the TE-04 prompt set, every returned plan validates, or fails with reasons (AI-01 criteria 1 and 2) | TE-04 |
| Schema round trip | The generated JSON schema is accepted by Ollama; plans from it parse with zod | TE-04 |
| Hostile output | Plans with unknown fields, unknown IDs, out-of-window times, locked targets or injected instructions in names are refused or blocked | TE-08 |
| Apply | Nothing changes before Apply; Apply is one undo step; stale plans show blocked steps (AI-02) | TE-02 |
| Local only | No outbound request during the scenario (MODEL-04) | TE-08 |

## 12. Open questions

| Question | Options | Decided by |
|---|---|---|
| Delete steps | None in the MVP (proposed), or allow with a stronger review | Owner |
| "Preview only" in production | Keep for out-of-scope step kinds (proposed), or drop | Owner |
| Prompts in AI records | Keep (proposed) or hash only | Owner (PROJECT_SCHEMA §14) |
| Model per tier | As in [TECH_STACK.md](../03-architecture/TECH_STACK.md) §10 | TE-04 |

## Phase 8 note (2026-12-12)

No AI feature is in the MVP build (MVP_SCOPE §5.1; DEC-033). The §6 plan validation rules become the command registry's `validate` step for manual edits (ARCHITECTURE §16.4). The provider interfaces stay documented for the first gated feature.

---

## Change history

| Date | Change |
|---|---|
| 2026-12-11 | Placeholder created in Phase 5 (owner-approved) |
| 2026-12-11 | Written in Phase 5, Stage F: the AI Director pipeline, the model context and request, the command-plan schema with validation on arrival and at Apply, and applying as one command (§6), plan statuses, failures, local only, provenance, tests |
| 2026-12-12 | Phase 8 note added |
