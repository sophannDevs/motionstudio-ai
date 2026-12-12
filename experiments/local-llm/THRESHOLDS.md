# TE-04 thresholds (written before any model request, 2026-12-12)

**Machine:** macOS M3 Pro, 18 GiB; neither POC_PLAN tier (B-05, B-06). The model runs on the Apple GPU through Metal, so no result here is a tier result; the minimum tier's CPU run is NOT RUN.

**Runtime and model:**
- Ollama 0.40.21 (Homebrew formula), on `127.0.0.1:11434`, with `OLLAMA_NO_CLOUD=1`.
- `qwen3.5:4b-q4_K_M` (ID `d8b0f5e9760c`, 3.3 GB, Q4_K_M; the model file names Apache 2.0).
- Requests use `/api/chat` with `format` set to the JSON schema from `z.toJSONSchema()` and `think: false` (AI_ENGINE §5, API_SPEC §5).

**Prompt set (DEV-007):** `src/prompts.ts`.
- 24 English and Korean prompts, written by the runner from the design's planner rules (`design/docs/INTERACTION_SPEC.md:324-337`) and its scopes (`:310`, `:339-341`).
- Every prompt carries an expected label, which is a fixture written by the runner, not model output.
- Each prompt runs 3 times (seeds 1, 2, 3; the model's default sampling), giving 72 plans.
- No Khmer prompt: none can be written and checked without a native reviewer (D-05).

**Plan schema and validator:** `src/plan.ts`.
- The schema is AI_ENGINE §6.2.
- The validator applies the checks of §6.3: strict parse; IDs exist; targets inside the scope; times are integers inside the window and on the frame grid; values within the PROJECT_SCHEMA §5 ranges; swaps use only `hold`; clip patches keep the timeline rules.

| Check | Workload | Threshold | Source |
|---|---|---|---|
| Schema round trip | the generated JSON schema in `format` | Ollama accepts the request (HTTP 200) and every reply that is JSON parses with the same zod schema or fails with reasons | AI_ENGINE §11 |
| Valid plans | 72 plans, times in ticks as the schema specifies | **at least 95 % valid** (69 of 72) | MVP_SCOPE §5, AI-01 and AI-02 gate |
| Invalid plans fail with reasons | every plan that is not valid | 100 % carry at least one reason, and nothing is applied | AI-01 criterion 2 |
| Thinking off | every reply | no thinking text returned | AI_ENGINE §5 |
| Plan time | the 72 requests, model already loaded | recorded: median, p95 and maximum; the per-tier limit is the owner's | MVP_SCOPE §5 |
| Context size | the prompt tokens Ollama reports, per scope | recorded | AI_ENGINE §4 |
| Load, memory, unload | cold load time; resident size from `/api/ps`; unload with `keep_alive: 0` | recorded | POC_PLAN §4.4 (brief experiment Q) |
| Plan fits the request | each valid plan compared with the prompt's expected step kinds and target layers | recorded only: a rough automatic measure of usefulness, not a quality rating | — |
| Variant: times in frames | the same 72 requests, with key times given and returned as frame numbers that the app converts to ticks | recorded only; declared here before the run as a fallback to compare with if ticks fail | — |
