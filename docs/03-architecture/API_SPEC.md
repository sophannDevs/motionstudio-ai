# Internal API specification (proposed)

The proposed interfaces inside the main process, and the contracts with every process the app starts or talks to:
- §2: the service interfaces that the IPC router (and tests) call;
- §3: the sidecar contract, JSON-RPC 2.0 over standard input and output;
- §4: the one-shot command-line tools, FFmpeg, ffprobe and Rhubarb;
- §5: the local LLM runtime, Ollama, on the loopback address;
- §6: versioning, and §7: tests.

Everything here is **PROPOSED**: the sidecar protocol is DEC-020 and the process boundary DEC-009. It becomes final after TE-06 (sidecars), TE-07 (FFmpeg) and TE-04 (Ollama), and the owner's approval.

- **Status:** PROPOSED · **Responsible role:** System Architect · **Approver:** project owner · **Date:** 2026-12-11
- **Related:** [ARCHITECTURE.md](ARCHITECTURE.md) §4, §7 · [IPC_SPEC.md](IPC_SPEC.md) · [DATABASE_SCHEMA.md](DATABASE_SCHEMA.md) · [TECH_STACK.md](TECH_STACK.md) §6, §7 · [AI_ENGINE.md](../04-engines/AI_ENGINE.md) · [CODING_STANDARDS.md](../05-development/CODING_STANDARDS.md)
- **Evidence:** the JSON-RPC 2.0 specification, read on 2026-12-11 (S-01), and the facts already recorded in [TECH_STACK.md](TECH_STACK.md). Claims marked **[A]** are assumptions; NV means not verified. Nothing here has been implemented or tested.

## 1. Scope and readers

For the developers of the main-process services and of the Python sidecars, and for the security reviewer.

- The renderer never calls anything in this document directly. It reaches these services only through IPC ([IPC_SPEC.md](IPC_SPEC.md)).
- **IDs:** `API-nn` for service interfaces and sidecar methods (new prefix, INDEX §3).

## 2. Main-process services

The router in [IPC_SPEC.md](IPC_SPEC.md) §4 calls these interfaces after validation, so they receive typed, trusted input. Each returns `Result<T>` (IPC_SPEC §9) rather than throwing for expected failures. They are TypeScript interfaces in `src/main`; payload types come from `src/shared` (ARC-03).

### 2.1 Task service (API-01, ARC-16)

```ts
interface TaskService {
  submit<R>(spec: TaskSpec<R>): ID;                     // returns the task ID immediately
  cancel(taskId: ID): void;
  pause(taskId: ID): void; resume(taskId: ID): void;    // only when pausable (Should, EXPORT-04)
  retry(taskId: ID): ID;                                 // a new task with the same spec
  list(scope: 'active' | 'history'): BackgroundTask[];   // PROJECT_SCHEMA §7.22
  onSnapshot(listener: (tasks: BackgroundTask[]) => void): Unsubscribe;
}

interface TaskSpec<R> {
  kind: BackgroundTask['kind'];
  name: string;
  projectId?: ID;
  resourceClass: 'gpu' | 'cpuHeavy' | 'light';           // DD-05
  memory?: { ramMb?: number; vramMb?: number };          // admission (TASK-02)
  pausable: boolean;
  run(ctx: TaskContext): Promise<R>;
}

interface TaskContext {
  signal: AbortSignal;                                   // cancel
  progress(value: number, stage?: string, etaMs?: number): void;   // 0–1, never decreasing
  waitIfPaused(): Promise<void>;
  log: JobLogger;                                        // the job's own log (ARCHITECTURE §10)
  stagingDir: string;                                    // DATABASE_SCHEMA §3, created for the job
}
```

- **Admission:** a task starts when its resource class has a free slot and its memory estimate fits (DD-05, TASK-02). Otherwise it stays `queued`.
- **Statuses** are the six of DD-04. A task that throws becomes `failed` with an `AppError`; one whose signal fired becomes `cancelled`.
- Progress events are coalesced before they reach the renderer (IPC_SPEC IPC-81).

### 2.2 Process supervisor (API-02, ARC-19)

Starts, watches and stops every child process. No other module spawns processes.

```ts
interface ProcessSupervisor {
  sidecar(family: SidecarFamily): Promise<SidecarClient>;   // starts on demand, reuses a healthy one
  runTool(tool: ToolId, args: string[], opts: ToolRunOptions): Promise<ToolResult>;   // §4
  stopAll(reason: 'quit' | 'update'): Promise<void>;
}

type SidecarFamily = 'voice' | 'vision';                 // ARCHITECTURE §4
type ToolId = 'ffmpeg' | 'ffprobe' | 'rhubarb';

interface SidecarClient {
  call<M extends keyof SidecarMethods>(method: M, params: SidecarMethods[M]['params'],
                                       signal?: AbortSignal): Promise<SidecarMethods[M]['result']>;
  onNotification(listener: (n: SidecarNotification) => void): Unsubscribe;
}
```

**Rules for every child process:**
- Only executables shipped with the app or installed by the model manager, by absolute path from a fixed table. Never a path from a project, a setting or the renderer.
- Arguments are an array; the shell is never used (ARCHITECTURE §7.2).
- Processes cannot be spawned from inside an ASAR archive ([TECH_STACK.md](TECH_STACK.md) §3), so executables ship unpacked.
- The working folder is the job's staging folder. The environment is a minimal allowlist; no inherited secrets **[A]**.
- On stop, the whole process tree is ended, not only the direct child. How to do this reliably on Windows (job objects or `taskkill /T`) is NV; TE-06 tests it.

### 2.3 Other services

| ID | Service | Module | Main operations | Notes |
|---|---|---|---|---|
| API-03 | `ProjectStore` (persistence) | ARC-07 | `create`, `open`, `save`, `saveAs`, `close`, `snapshot`, `restore`, `discard` | Atomic writes and save order in [DATABASE_SCHEMA.md](DATABASE_SCHEMA.md) §4; migration and validation in PROJECT_SCHEMA §9, §11 |
| API-04 | `AssetService` | ARC-08 | `import`, `probe`, `hash`, `relink`, `replace`, `peaks`, `thumbnail`, `availability` | Probing uses ffprobe (§4.2); parsing and hashing run in a worker (ARCHITECTURE §4) |
| API-05 | `GrantRegistry` | ARC-02, ARC-07 | `issue`, `resolve`, `consume`, `revokeForWindow` | IPC_SPEC §6 |
| API-06 | `ExportPipeline` | ARC-17 | `preflight`, `start` | Uses the task service, the export window and FFmpeg (ARCHITECTURE §8.3) |
| API-07 | `SettingsService` | ARC-25 | `get`, `set`, `reset`, `onChange` | `settings.json`, DATABASE_SCHEMA §5.1 |
| API-08 | `AppIndex` | ARC-31 | `recent.*`, `exportHistory.*` | DATABASE_SCHEMA §5.2, §5.3 |
| API-09 | `HardwareService` | ARC-21 | `profile`, `refresh` | DATABASE_SCHEMA §5.7 |
| API-10 | `ModelManager` (Should) | ARC-18 | `catalogue`, `download`, `install`, `remove`, `test`, `verify` | Signed catalogue, resumable verified download; the layout is in [MODEL_MANAGEMENT.md](../04-engines/MODEL_MANAGEMENT.md) |
| API-11 | `AiDirector` (Should) | ARC-20 | `plan(prompt, scope, context, revision)` | §5; the command-plan schema is in [AI_ENGINE.md](../04-engines/AI_ENGINE.md) §6 |
| API-12 | `VoiceService`, `LipSyncService`, `CutoutService` (Should) | ARC-22, ARC-23, ARC-24 | `generate` per line, take or asset | Voice and cutout through sidecars (§3); lip sync through Rhubarb (§4.3) |

The renderer-side interfaces (the evaluator and `StageRenderer`) are documented with their engines in [ANIMATION_ENGINE.md](../04-engines/ANIMATION_ENGINE.md).

## 3. The sidecar contract

Python sidecars run AI models that have no Node.js runtime: voice (VOICE-02) and background removal (CHAR-05) in the MVP's Should tier. Each is a long-lived child process, one per runtime family, started on demand (ARCHITECTURE §4).

### 3.1 Why JSON-RPC over standard input and output

[TECH_STACK.md](TECH_STACK.md) §6.1 records the comparison: stdio needs no network port and ends with its parent, while a loopback HTTP server (FastAPI) needs a token and Origin checks (TR-07). DEC-020 (PROPOSED) prefers stdio; TE-06 tests both.

### 3.2 Messages

Messages follow JSON-RPC 2.0 (S-01):

- A **request** has `jsonrpc: "2.0"`, a `method`, optional `params` (an object, in this contract), and an `id`.
- A **notification** is a request without an `id`, and "the Server MUST NOT reply to a Notification" (S-01).
- A **response** has the same `id` and either `result` or `error`, never both (S-01).
- An **error** object has an integer `code`, a short `message` and optional `data` (S-01).

**Batches are not used.** The specification allows them (S-01), but nothing here needs them and refusing them keeps both sides simpler.

### 3.3 Framing

JSON-RPC 2.0 defines no transport or framing: it says the same messages "can be used within the same process, over sockets, over http, or in many various message passing environments" (S-01). This contract therefore defines its own:

- **One message per line** (newline-delimited JSON): UTF-8, no byte-order mark, terminated by `\n`. JSON encoders escape newlines inside strings, so a message never contains a raw newline **[A]**.
- **Maximum line length:** 1 MB. A longer line is a protocol error; the sidecar is restarted. Large data never travels in messages: it goes through files in the staging folder (§3.7).
- **stdout belongs to the protocol.** Python libraries that print to stdout would corrupt it (TECH_STACK §6.1). At startup the sidecar keeps a private handle to the real stdout for protocol messages and redirects `sys.stdout` to stderr **[A]**. TE-06 checks this with a library that prints.
- **stderr is a log stream.** Main reads it line by line into the sidecar's log, rate-limited and redacted like other logs.
- **Alternative:** `Content-Length` headers before each message, as the Language Server Protocol does. Chosen only if TE-06 shows that line framing breaks.

### 3.4 Lifecycle

```mermaid
sequenceDiagram
  participant M as Main (supervisor)
  participant S as Sidecar
  M->>S: spawn (fixed executable, argument array, staging cwd)
  S-->>M: notification "ready" { contractVersion, name, version }
  M->>S: request "hello" { contractVersion, logLevel, modelsDir }
  S-->>M: result { capabilities, models }
  M->>S: request "job.start" { jobId, kind, params, inputs, outputDir }
  S-->>M: result { accepted: true }
  S-->>M: notification "job.progress" { jobId, progress, stage }
  S-->>M: notification "job.result" { jobId, outputs, provenance }
  loop every 5 s while idle or busy
    M->>S: request "health.ping"
    S-->>M: result { busy, rssMb }
  end
  M->>S: request "shutdown"
  S-->>M: result {}, then exits
```

| Rule | Proposed value | Confirmed by |
|---|---|---|
| Time to `ready` after spawn | 30 s, longer on first model load **[A]** | TE-06 |
| Health ping interval | 5 s | TE-06 |
| Hung | 3 missed pings in a row (ARCHITECTURE §9) | TE-06 |
| Cancel grace period | 5 s after `job.cancel`, then the process tree is ended | TE-06 |
| Restart after a crash | Backoff 1 s, 5 s, 30 s; after 3 crashes in 10 minutes the family is disabled until the user retries | TE-06 |
| Idle shutdown | After 10 minutes without a job, to free memory | TE-06, TE-12 |
| Jobs at a time | One per sidecar in the MVP; the task service queues the rest | TE-06 |

A crash or hang fails the running task with `E_UNAVAILABLE` or `E_INTERNAL`; the editor keeps working (ARCHITECTURE §2, principle 6).

### 3.5 Methods

Main → sidecar (requests):

| ID | Method | Params | Result |
|---|---|---|---|
| API-20 | `hello` | `{ contractVersion: number, logLevel: 'error' \| 'warn' \| 'info' \| 'debug', modelsDir: string }` | `{ capabilities: string[], models: { id, version, loaded: boolean }[] }` |
| API-21 | `job.start` | `{ jobId, kind, params, inputs: InputFile[], outputDir: string }` | `{ accepted: true }`; the work continues after the response |
| API-22 | `job.cancel` | `{ jobId }` | `{}`; the job then ends with `job.error` code `CANCELLED` |
| API-23 | `health.ping` | `{}` | `{ busy: boolean, jobId?, rssMb?: number }` |
| API-24 | `models.load` / `models.unload` | `{ modelId }` | `{}` |
| API-25 | `shutdown` | `{}` | `{}`, then the process exits |

Sidecar → main (notifications):

| ID | Notification | Params |
|---|---|---|
| API-30 | `ready` | `{ contractVersion, name, version }` |
| API-31 | `job.progress` | `{ jobId, progress: 0–1, stage?: string }` |
| API-32 | `job.result` | `{ jobId, outputs: OutputFile[], provenance: { engine, model, modelVersion, params } }` |
| API-33 | `job.error` | `{ jobId, code, message, retryable }` |
| API-34 | `log` | `{ level, message }`, for messages that belong to a job |

```ts
interface InputFile  { role: string; path: string; sha256: string; mime: string }   // read-only copies or project files
interface OutputFile { role: string; file: string; sha256: string; bytes: number; mime: string }   // file: relative to outputDir
```

**Job kinds in the MVP (Should):**

| Kind | Family | Params | Outputs |
|---|---|---|---|
| `voice.synthesize` | voice | `{ text, lang: 'en' \| 'km' \| 'ko', voiceId, speed, pitch, lexicon?: { from, to }[] }` | One WAV take (`role: 'take'`) |
| `vision.removeBackground` | vision | `{ modelId, maxSide: number }` | One PNG with alpha (`role: 'cutout'`), optionally a mask PNG (`role: 'mask'`) |

The text, the voice and the languages per tier follow [TECH_STACK.md](TECH_STACK.md) §6.4 and PQ-13; Khmer and Korean are gated by TE-05. The voice used per line is decided in [AUDIO_ENGINE.md](../04-engines/AUDIO_ENGINE.md).

### 3.6 Error codes

| Range | Meaning |
|---|---|
| −32700, −32600, −32601, −32602, −32603 | JSON-RPC's own: parse error, invalid request, method not found, invalid params, internal error (S-01) |
| −32768 to −32000 (others) | Reserved by JSON-RPC; not used here (S-01) |
| 1000–1099 | Contract: `1000 VERSION_MISMATCH`, `1001 NOT_READY`, `1002 BUSY` |
| 1100–1199 | Job: `1100 CANCELLED`, `1101 INPUT_INVALID`, `1102 INPUT_MISSING`, `1103 OUTPUT_FAILED` |
| 1200–1299 | Model and hardware: `1200 MODEL_MISSING`, `1201 MODEL_BROKEN`, `1202 OUT_OF_MEMORY`, `1203 DEVICE_UNAVAILABLE`, `1204 LANGUAGE_UNSUPPORTED` |

Main maps each code to an `AppError` with a plain message and, where useful, a fix route (for example `MODEL_MISSING` → Models, UF-12).

### 3.7 Inputs, staging and verifying results

- **Inputs:** main passes paths of files the job may read: project media or copies made for the job. The sidecar treats them as read-only.
- **Outputs:** the sidecar writes only inside `outputDir`, a fresh folder `staging/<jobId>/` in app data (DATABASE_SCHEMA §3). It never writes into a project.
- **Verification by main, before anything enters a project:**
  1. the `job.result` message passes its schema;
  2. every listed file exists inside `outputDir` (no `..`, no absolute paths), and nothing else was written there **[A]**;
  3. each file's size is under the cap for its kind, and its SHA-256 matches;
  4. the content matches its declared type: ffprobe for audio (§4.2), an image decoder for PNG;
  5. only then is the file moved into the project folder (DATABASE_SCHEMA §4.2) and returned as the task's `resultRef`, with an AI generation record (PROJECT_SCHEMA §7.23).
- Any failure fails the task with `OUTPUT_FAILED`; the staging folder is kept for the job log for 24 hours and then deleted **[A]**.

## 4. Command-line tools

One-shot processes run through `runTool` (§2.2), with the same rules: bundled executables, argument arrays, no shell, staging folders.

```ts
interface ToolRunOptions { cwd: string; stdin?: 'pipe' | 'ignore'; timeoutMs?: number; signal: AbortSignal; onStderrLine?: (line: string) => void }
interface ToolResult { exitCode: number; stdout: string; stderrTail: string[] }   // stdout capped; stderr keeps the last lines for the job log
```

### 4.1 FFmpeg (API-40, EXPORT-01)

- **Export:** raw frames are written to FFmpeg's standard input, and the offline audio mix is read from a WAV file in staging; FFmpeg writes the MP4 to a temporary name next to the chosen output, which is renamed when FFmpeg exits with 0 (ARCHITECTURE §8.3).
- **Encoder choice:** `auto` tries the hardware encoder the hardware profile reports, and falls back to software (EXPORT-02). Which software H.264 encoder can ship is under legal review (MR-12, PQ-16); the build is LGPL (DEC-029, [TECH_STACK.md](TECH_STACK.md) §7).
- **Progress:** from the number of frames written, which main knows, not from parsing FFmpeg's output.
- **Arguments** are built by one function from an `ExportConfiguration` (PROJECT_SCHEMA §7.21), never from user text. The exact arguments per preset are written and tested in TE-07.

### 4.2 ffprobe (API-41, ASSET-01, ASSET-02)

Probes imported and generated media for type, duration, size, sample rate and channels. Its output is parsed as JSON and validated with a schema before use. A file that ffprobe cannot read is refused with `INPUT_INVALID`. The probe runs as a separate process, so a malformed file cannot crash main (ARCHITECTURE §7.2).

### 4.3 Rhubarb Lip Sync (API-42, LIP-01, Should)

Turns one voice take into mouth cues. Rhubarb 1.14.0 accepts WAV or Ogg input and produces 9 mouth shapes; the design uses 7, and the mapping is proposed in [CHARACTER_ENGINE.md](../04-engines/CHARACTER_ENGINE.md) ([TECH_STACK.md](TECH_STACK.md) §6.5). Its machine-readable output format and options are NV here and are fixed in TE-13. The cues are validated and saved as keys on the character's mouth (LIP-01).

## 5. Ollama (API-50, AI-01, Should)

The AI Director asks a local LLM for a command plan.

- **Address:** 127.0.0.1 only (C-14). Whether the app runs a private Ollama on its own port and models folder, or uses the user's, is PQ-17 ([TECH_STACK.md](TECH_STACK.md) §6.2, §13).
- **Request:** the prompt, the scope and a compact project context, with `format` set to the JSON schema of the command plan and thinking disabled (`think: false`). [TECH_STACK.md](TECH_STACK.md) §6.2 records both options as documented. The schema is generated from the zod definition with `z.toJSONSchema()`; whether Ollama accepts it as generated is NV (TE-04).
- **Response:** parsed and validated against the same zod schema (ARCHITECTURE §8.2). A plan that fails validation is a failed task with the problems listed; it is never repaired silently.
- **No model downloads through Ollama.** Models are installed by the model manager only (PQ-10, C-14). Cloud features are disabled (`OLLAMA_NO_CLOUD=1`, TECH_STACK §6.2).
- **No prompts in logs** (ARCHITECTURE §10). The prompt is kept in the project's AI generation record (PROJECT_SCHEMA §7.23; the owner decides, PS §14).
- **Timeouts and memory:** the plan request runs as a `gpu` or `cpuHeavy` task depending on the hardware profile, with a timeout set by TE-04.

## 6. Versioning

| Contract | Version | Checked |
|---|---|---|
| IPC | `IPC_CONTRACT_VERSION` | At renderer startup (IPC_SPEC §12) |
| Sidecar protocol | `SIDECAR_CONTRACT_VERSION`, an integer in `src/shared`, mirrored in each sidecar package | In `ready` and `hello`; a mismatch stops the sidecar with `VERSION_MISMATCH` and fails its tasks with a "reinstall" fix |
| FFmpeg, ffprobe, Rhubarb | The bundled version, recorded in the build | At startup, by asking the tool for its version **[A]**; a mismatch is a broken installation |
| Ollama | A minimum version from TE-04 | Before the first plan request |

[RELEASE_PROCESS.md](../07-operations/RELEASE_PROCESS.md) §1 keeps these contract versions apart from the app's version and the project's `schemaVersion`.

## 7. Tests

| Test | What it proves | Experiment |
|---|---|---|
| A stub sidecar in Python that follows §3 | Framing, `hello`, jobs, progress, cancel, errors | TE-06 |
| A sidecar that prints to stdout, writes a huge line, or sends invalid JSON | The protocol survives or fails the task cleanly; the sidecar restarts | TE-06 |
| Kill and hang | A crashed or hung sidecar fails its task, restarts with backoff, and leaves no orphan processes | TE-06 |
| Output verification | Wrong hash, extra file, path escape and wrong type are all refused | TE-06, TE-08 |
| FFmpeg presets | Every Must preset encodes on both tiers, with hardware and software encoders | TE-07, TE-12 |
| Plan schema | The generated JSON schema is accepted by Ollama and the replies validate | TE-04 |

## 8. Open questions

| ID | Question | Options | Decided by |
|---|---|---|---|
| Q-01 | stdio or loopback HTTP for sidecars | stdio (proposed, DEC-020) or FastAPI on loopback | TE-06 |
| Q-02 | Framing | Newline-delimited JSON (proposed) or `Content-Length` headers | TE-06 |
| Q-03 | How the Python runtime ships | One embedded runtime for all sidecars, or one per family | Owner, after TE-06; [DEPLOYMENT.md](../07-operations/DEPLOYMENT.md) §7 recommends one per family, because VoxCPM2 needs an older Python |
| Q-04 | Ollama: private instance or the user's | PQ-17 | Owner |

## 9. Sources

| ID | Source | Accessed | Used for |
|---|---|---|---|
| S-01 | JSON-RPC 2.0 Specification (updated 2013-01-04), https://www.jsonrpc.org/specification | 2026-12-11 | Requests, notifications, responses, error objects, reserved codes, batches, no transport or framing |
| — | [TECH_STACK.md](TECH_STACK.md) §14 | 2026-12-11 | Electron, Ollama, Rhubarb and FFmpeg facts cited above |

---

## Change history

| Date | Change |
|---|---|
| 2026-12-11 | Placeholder created in Phase 5 (owner-approved) |
| 2026-12-11 | Written in Phase 5, Stage E: main-process services (API-01 to API-12), the sidecar contract over JSON-RPC 2.0 with line framing, lifecycle, methods, error codes and result verification, the CLI tools, Ollama, versioning and tests |
| 2026-12-11 | Stage F: "(Stage F)" markers removed now that the engine documents are written |
| 2026-12-11 | Stage H: Q-03 points to DEPLOYMENT §7 and its recommendation |
