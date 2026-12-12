# Architecture (proposed; Phase 8 finalization in §15–§16)

The proposed architecture of MotionStudio AI. It covers:
- the processes and the modules in each one;
- who owns which state, and how the processes talk;
- the trust boundaries;
- how a project loads, how AI work runs, and how export works;
- how the app recovers from failures, and what it logs.

Everything here is **PROPOSED**. It becomes final only after the proof of concept ([POC_PLAN.md](../05-development/POC_PLAN.md)) and the owner's approval of the related decisions.

- **Status:** PROPOSED · **Responsible role:** System Architect · **Approver:** project owner · **Date:** 2026-12-11
- **Related:**
  - [TECH_STACK.md](TECH_STACK.md) · [PROJECT_SCHEMA.md](PROJECT_SCHEMA.md) · [DATABASE_SCHEMA.md](DATABASE_SCHEMA.md)
  - [IPC_SPEC.md](IPC_SPEC.md) · [API_SPEC.md](API_SPEC.md) · [SECURITY.md](../06-quality/SECURITY.md) · engine documents in [04-engines](../04-engines/ANIMATION_ENGINE.md)
  - Inputs: [SHARED_STATE_ASSESSMENT.md](SHARED_STATE_ASSESSMENT.md) · [INITIAL_TECHNICAL_RISKS.md](INITIAL_TECHNICAL_RISKS.md)
- **Evidence:** the system-architect agent's analysis of 2026-12-11 (read-only, without web access). Technology capabilities it assumed are marked **[A]** or NOT VERIFIED (NV); versions and licences are in [TECH_STACK.md](TECH_STACK.md).

## 1. Architectural drivers

| Driver | Source | What it forces |
|---|---|---|
| One shared project state across every screen | REQ-01 | One store, one undo history, one task service |
| Preview equals export | REQ-07 AC2, REQ-11 | One pure evaluator and one renderer for both |
| Deterministic evaluation at any time | REQ-07 | No playback history, clock or randomness in evaluation |
| No silent data loss | REQ-10 | Atomic saves, autosave snapshots, recovery |
| Local first, no network for AI | REQ-08, FR-19 | Local runtimes; network only for user-started downloads |
| Electron security | DEC-001; [SECURITY.md](../06-quality/SECURITY.md) | A sandboxed renderer with a narrow typed IPC; the main process owns files, processes and the network |
| Two hardware tiers | Owner decision 2 | Editing and export never depend on AI; scheduling by resource class |
| AI is optional | MVP Should tier | Every AI component can be absent without breaking the app |

## 2. Principles

1. **The main process is the only authority** for files, processes, the network, tasks, settings and hardware.
2. **The renderer owns the document.** It holds the project, the undo history, evaluation, rendering and audio playback.
3. **One pure evaluator.** The same function in `src/shared` evaluates frames for the preview and for export.
4. **Long work is a task.** Any job that can take more than a moment returns a task ID and reports progress; no IPC call blocks for it.
5. **AI output is data.** Plans and generated media are validated and applied as commands; nothing generated is executed ([AI_ENGINE.md](../04-engines/AI_ENGINE.md) §6).
6. **Every optional runtime can fail alone.** A crashed sidecar fails its task; the editor keeps working.

## 3. System context (diagram 1)

```mermaid
flowchart LR
  user([User])
  app[MotionStudio AI<br/>desktop app]
  fs[(Local files:<br/>projects, media, exports)]
  appdata[(App data:<br/>settings, recovery, logs, models)]
  os[Windows:<br/>dialogs, shell, GPU, encoders]
  llm[Local LLM runtime<br/>Ollama, loopback only]
  catalogue[Model catalogue host<br/>user-started downloads]
  user --> app
  app <--> fs
  app <--> appdata
  app <--> os
  app <-.Should.-> llm
  app -.user-started download.-> catalogue
```

Nothing else is contacted. There is no telemetry, no cloud AI and no automatic update check in the MVP; update checks are user-started ([DEPLOYMENT.md](../07-operations/DEPLOYMENT.md) §5).

## 4. Containers and processes (diagram 2)

```mermaid
flowchart TB
  subgraph Electron
    main[Main process<br/>Node.js: persistence, assets, tasks,<br/>supervisor, settings, logging]
    pre[Preload<br/>typed bridge msApi]
    ren[Editor renderer<br/>React UI, project store, history,<br/>evaluator, stage, audio]
    exp[Export renderer<br/>hidden window: evaluator + stage]
    wrk[Worker or utility process<br/>parse, validate, hash]
  end
  ff[FFmpeg / ffprobe<br/>one-shot CLI]
  rh[Rhubarb<br/>one-shot CLI, Should]
  vs[Voice sidecar<br/>Python, Should]
  vis[Vision sidecar<br/>Python, Should]
  ol[Ollama<br/>local service, Should]
  ren <--> pre <--> main
  exp <--> main
  main --> wrk
  main --> ff
  main --> rh
  main <--> vs
  main <--> vis
  main <--> ol
```

| Container | Runs | Owns | Notes |
|---|---|---|---|
| Main process | Node.js in Electron | Files, process spawning, network, task queue, settings, hardware profile, logs | Keeps heavy work off its event loop by delegating to a worker **[A]** |
| Preload | Isolated context | Nothing | Exposes a frozen, typed `msApi`; no generic channel ([IPC_SPEC.md](IPC_SPEC.md)) |
| Editor renderer | Sandboxed Chromium | The project document, undo history, view state, playback | The only writer of the document |
| Export renderer | Hidden sandboxed window | A frozen copy of the document for one export | Same evaluator and renderer as the preview (DEC-021) |
| Worker | Worker thread or utility process | Nothing persistent | Parsing and validating large files, hashing imports |
| FFmpeg, ffprobe, Rhubarb | One-shot processes | Nothing | Bundled executables; arguments as arrays; never through a shell |
| Python sidecars | Long-lived child processes, one per runtime family | Loaded models | Should; started on demand; protocol in [API_SPEC.md](API_SPEC.md) §3 |
| Ollama | External local service | Its models | Should; reached on 127.0.0.1 only; distribution is PQ-17 |

## 5. Modules (diagram 3)

```mermaid
flowchart LR
  subgraph shared[src/shared]
    A03[ARC-03 Contracts]
    A10[ARC-10 Evaluator]
    A11[ARC-11 Timeline ops]
    A12[ARC-12 Characters]
    A32[ARC-32 Text metrics]
  end
  subgraph renderer[src/renderer]
    A04[ARC-04 Project store]
    A05[ARC-05 History]
    A06[ARC-06 View state]
    A13[ARC-13 Stage renderer]
    A14[ARC-14 Transport]
    A15[ARC-15 Audio]
    A27[ARC-27 Router]
    A28[ARC-28 Notifications]
  end
  subgraph main[src/main]
    A07[ARC-07 Persistence]
    A08[ARC-08 Assets]
    A16[ARC-16 Tasks]
    A17[ARC-17 Export]
    A19[ARC-19 Supervisor]
    A25[ARC-25 Settings]
  end
  A04 --> A05
  A04 --> A10
  A10 --> A13
  A14 --> A15
  A04 -.IPC.-> A07
  A17 --> A16
  A17 --> A19
  A08 --> A19
  A16 -.events.-> A28
```

The diagram shows the main modules only. The full list:

| ID | Module | Process | Responsibility | Requirement | Tier |
|---|---|---|---|---|---|
| ARC-01 | App shell and windows | main | Lifecycle, single instance, editor and export windows, CSP, blocked navigation, menu, file-open arguments; the app's pages served from a custom app protocol, separate from the media scheme (DEC-030) | REQ-05, REQ-12 | Must |
| ARC-02 | Preload bridge | preload | Typed `msApi` namespaces; subscribe and unsubscribe | All | Must |
| ARC-03 | Shared contracts | shared | zod schemas (project, IPC, sidecar protocol, AI command plan), migrations, time, unit and ID helpers | REQ-01, REQ-10 | Must |
| ARC-04 | Project store | renderer | The document, typed selectors and actions, a revision counter | REQ-01 | Must |
| ARC-05 | Command history | renderer | Named commands with patches and inverse patches, 1.5 s merge, depth 100 (DD-13), selection restore, toast-bound undo | REQ-01, REQ-03, REQ-06 | Must |
| ARC-06 | View state | renderer | Selection, playhead, zoom, panels, workspace, preview quality; not in the file, not in undo | REQ-01 | Must |
| ARC-07 | Project persistence | main and worker | Create, open, save, save as; migrate, validate, atomic write, lock, autosave, recovery | REQ-10 | Must |
| ARC-08 | Asset manager | main and renderer | Import by copy or link, probe, hash, thumbnails and waveform peaks, availability, relink; texture and audio caches | REQ-10 | Must |
| ARC-09 | Media protocol | main | A read-only custom scheme serving project media, confined to the project folder | REQ-07, REQ-10 | Must |
| ARC-10 | Scene graph and evaluator | shared | Pure `evaluate(document, tick, context)` returning a display list | REQ-07, REQ-11 | Must |
| ARC-11 | Timeline model | shared and renderer | Track rows derived from layers and audio tracks; clip operations as commands | REQ-02, REQ-03 | Must |
| ARC-12 | Character module | shared | Cut-out parts, pivots, parenting, swap sets, readiness | REQ-07 | Must |
| ARC-13 | Stage renderer | renderer | `StageRenderer` interface; the implementation is chosen by TE-03 | REQ-07, REQ-11 | Must |
| ARC-14 | Playback clock and transport | renderer | Play, seek, loop, range; the audio clock is the master | REQ-02, REQ-07 | Must |
| ARC-15 | Audio engine | renderer and shared | Decode, schedule, mix, mute and solo, gain, peaks; the offline mix for export | REQ-07, REQ-11 | Must |
| ARC-16 | Task service | main | Queue, limits per resource class (DD-05), six statuses (DD-04), progress, cancel, pause, retry, history | REQ-01, REQ-11 | Must |
| ARC-17 | Export pipeline | main and export renderer | Pre-flight, estimate, frame rendering, offline audio, encoding, cleanup | REQ-11, REQ-02 | Must |
| ARC-18 | Model manager | main | Signed catalogue, resumable verified download, install, remove, registry | REQ-08 | Should |
| ARC-19 | Process supervisor | main | Spawn, health check, restart, kill the process tree; framing and version checks | REQ-08, REQ-11 | Must |
| ARC-20 | AI Director | main and renderer | Model request with a schema, validation, plan cards, apply as one command | REQ-08 | Should |
| ARC-21 | Hardware detection | main | CPU, GPU, VRAM, RAM, disk, encoders; the hardware profile | REQ-08 | Must (encoders, memory for scheduling); Should (the display) |
| ARC-22 | Voice service | main and sidecar | Speech per line, lexicon, deterministic take paths | REQ-09 | Should |
| ARC-23 | Lip-sync service | main and CLI | Mouth cues per take | REQ-09 | Should |
| ARC-24 | Background removal | main and sidecar | Cutout jobs; mask output | REQ-08 | Should |
| ARC-25 | Settings service | main, mirrored in the renderer | `settings.json`, schema, change events | REQ-04, REQ-10 | Must |
| ARC-26 | Shortcut registry | shared, renderer, main | Actions, default keys, scopes, conflicts; physical keys, ignoring IME composition | REQ-04 | Must |
| ARC-27 | Router | renderer | Typed routes, deep links, leave guard, history | REQ-05 | Must |
| ARC-28 | Notification service | renderer | One toast API, queue, banners, ARIA live regions | REQ-06 | Must |
| ARC-29 | Logging and diagnostics | main | Rotating logs, per-job logs, redaction, diagnostics export (§10) | REQ-11 | Must |
| ARC-30 | Credential store and paid-call gate | main | Interface reserved; nothing ships in the MVP | REQ-08 AC5 | Deferred |
| ARC-31 | App index | main | Recent projects and export history ([DATABASE_SCHEMA.md](DATABASE_SCHEMA.md)) | REQ-10 | Must |
| ARC-32 | Text and language utilities | shared | Grapheme segmentation, reading speed, speaking time, font fallbacks | REQ-12 | Must |
| ARC-33 | Seed loader and demo drivers | development and tests | Opens the design fixture through ARC-07; labelled simulated services | REQ-01 AC5 | Development only |

## 6. Data flow and state ownership (diagram 4)

```mermaid
flowchart LR
  ui[Screens] -->|actions| store[Project store<br/>ARC-04]
  store -->|patches| hist[History<br/>ARC-05]
  store -->|document + revision| save[Persistence<br/>ARC-07, main]
  save -->|project.json| disk[(Project folder)]
  save -->|snapshot| rec[(App data: recovery)]
  store -->|frozen document| eval[Evaluator<br/>ARC-10]
  eval -->|display list| stage[Stage<br/>ARC-13]
  tasks[Task service<br/>ARC-16, main] -->|snapshots| mirror[Task mirror<br/>renderer, read-only]
  tasks -->|results| cmd[Apply as command] --> store
```

| Kind of state | Owner | Saved where | In undo |
|---|---|---|---|
| Project document | ARC-04 | `project.json` | Yes |
| Imported and generated media | Project folder | Files under `assets/` and `audio/` | References only |
| Recovery snapshots | ARC-07 | App data | — |
| App settings and shortcuts | ARC-25 | `settings.json` in app data | No |
| Per-screen view preferences | Renderer | Local storage (`design/docs/PRODUCTION_HANDOFF_REQUIREMENTS.md:239`) | No |
| Transient interface state | Renderer | Not saved | No |
| Tasks, hardware, installed models | Main | Registry and history files | No |
| Derived data (track rows, scene starts, line status, media availability) | Computed | Not saved | No |

The renderer keeps a **read-only mirror** of the task list. REQ-01 places the task queue in the project store (`design/docs/PRODUCTION_HANDOFF_REQUIREMENTS.md:41`), while the assessment and DEC-002 put it in the main process; the mirror satisfies both (C-06). [PROJECT_SCHEMA.md](PROJECT_SCHEMA.md) §8 has the detailed ownership rules.

## 7. Process communication and trust boundaries

### 7.1 Process communication (diagram 5)

```mermaid
sequenceDiagram
  participant R as Renderer
  participant P as Preload (msApi)
  participant M as Main
  participant S as Sidecar or CLI
  R->>P: msApi.project.save(doc, revision)
  P->>M: invoke "project:save"
  M->>M: check sender, validate with zod, check policy
  M-->>R: { savedRevision }
  R->>P: msApi.voice.generate(lineIds)
  P->>M: invoke "voice:generate"
  M-->>R: { taskId }
  M->>S: job.start (JSON-RPC over stdio)
  S-->>M: job.progress / job.result
  M-->>R: event "tasks:snapshot"
```

- **Renderer to main:** `ipcRenderer.invoke` through named, typed functions only ([IPC_SPEC.md](IPC_SPEC.md)).
- **Main to renderer:** events for task snapshots, save state, settings changes and menu commands.
- **Main to export renderer:** a `MessagePort` for frames and progress (DEC-021; throughput measured in TE-11).
- **Main to sidecars:** JSON-RPC 2.0 over stdio (preferred, DEC-020) with the messages in [API_SPEC.md](API_SPEC.md) §3.
- **Main to Ollama:** HTTP on 127.0.0.1 only.

### 7.2 Trust boundaries (diagram 6)

```mermaid
flowchart TB
  subgraph T0[Untrusted input]
    files[Project files, imported media,<br/>model files, AI output]
  end
  subgraph T1[Sandboxed renderers - low trust]
    ren[Editor and export renderers]
  end
  subgraph T2[Main process - trusted core]
    main[Validation, policy, file grants,<br/>process spawning]
  end
  subgraph T3[Child processes - contained]
    side[Sidecars, FFmpeg, Rhubarb, Ollama]
  end
  files -->|parsed and validated in main| T2
  T1 -->|typed IPC only| T2
  T2 -->|fixed executables, argument arrays,<br/>staging folders| T3
  T3 -->|results verified, then moved| T2
```

| Boundary | Rule | Detail |
|---|---|---|
| Untrusted input → main | Every project file, import and model is size-checked and validated before use. Media is probed in a separate process | [SECURITY.md](../06-quality/SECURITY.md) §5 |
| Renderer → main | Sender check, then schema validation, then the danger policy. No raw paths: grant tokens, project-relative paths or IDs | [IPC_SPEC.md](IPC_SPEC.md) |
| Main → child processes | Only bundled executables, arguments as arrays, no shell. Sidecars write only to a staging folder | [API_SPEC.md](API_SPEC.md) §3 |
| Child processes → main | Results are verified (schema and checksum) before they enter the project | [API_SPEC.md](API_SPEC.md) §3 |
| AI output → project | A plan is data validated against the command schema and the current revision; applied as commands | [AI_ENGINE.md](../04-engines/AI_ENGINE.md) §6 |

## 8. Key sequences

### 8.1 Project load (diagram 7)

```mermaid
sequenceDiagram
  participant U as User
  participant R as Renderer
  participant M as Main
  participant W as Worker
  U->>R: Open project
  R->>M: project.open(grant)
  M->>M: check lock file
  M->>W: read, size check, parse
  W-->>M: raw document
  M->>M: migrate if older (backup first); refuse if newer
  M->>M: validate with zod
  M->>M: compare with recovery snapshot
  M->>M: scan media availability
  M-->>R: document, availability, recovery offer
  R->>R: load store, reset history, restore route
```

### 8.2 AI generation: AI Director (diagram 8, Should)

```mermaid
sequenceDiagram
  participant U as User
  participant R as Renderer
  participant M as Main
  participant L as Ollama
  U->>R: Prompt and scope
  R->>M: ai.director.plan(prompt, scope, context, revision)
  M-->>R: taskId
  M->>M: admit by resource class and memory
  M->>L: generate with JSON schema (loopback)
  L-->>M: plan JSON
  M->>M: validate against the command schema
  M-->>R: task done, plan
  R->>R: check revision, mark blocked steps
  U->>R: Apply
  R->>R: run steps as one command (one undo step)
```

### 8.3 Export (diagram 9)

```mermaid
sequenceDiagram
  participant R as Editor renderer
  participant M as Main
  participant X as Export renderer
  participant F as FFmpeg
  R->>M: export.start(spec, range)
  M->>M: pre-flight check; output grant; queue task
  M->>X: frozen document snapshot
  X->>X: offline audio mix (same mix graph, AUDIO_ENGINE §5)
  loop each frame n
    X->>X: evaluate at tick n x T / fps; render; read pixels
    X->>M: frame over MessagePort
    M->>F: frame to encoder stdin
  end
  M->>F: close input; mux audio
  F-->>M: exit code
  M-->>R: task done, output path
```

Frame transport is the main performance risk: a 1080p RGBA frame is 8,294,400 bytes, so a 60 s export at 30 fps moves about 14.9 GB (computed). TE-11 measures this path against WebCodecs.

## 9. Failure recovery (diagram 10)

```mermaid
flowchart TB
  crash{What failed?}
  crash -->|App or main crash| relaunch[Relaunch] --> snap{Newer recovery<br/>snapshot?}
  snap -->|yes| offer[Offer restore or discard]
  snap -->|no| openlast[Open last save]
  crash -->|Renderer crash or reload| reload[Main reloads the window] --> snap
  crash -->|Save failed| keep[Keep the old file and .bak;<br/>banner with Retry and Save As]
  crash -->|Sidecar crash| fail[Fail the running task] --> restart[Supervisor restarts with backoff] --> retry[User retries]
  crash -->|Export failed or cancelled| clean[Delete the partial file;<br/>keep the job log] --> retry
  crash -->|Corrupt project.json| bak[Offer project.json.bak]
```

| Failure | Detection | Recovery | Data loss bound |
|---|---|---|---|
| Main process or app crash | Relaunch finds a recovery snapshot newer than the save | Offer restore or discard | One autosave interval |
| Renderer crash or reload | `render-process-gone` event, or a reload | Main reloads the window and offers recovery (C-13) | One autosave interval |
| Save failure (full or read-only disk, file locked) | Write error | The original file is untouched; persistent banner; Retry or Save As | None |
| Corrupt `project.json` | Parse or validation error | Offer `project.json.bak` (the previous good save) | Edits since the previous save |
| Project from a newer version | `schemaVersion` above the app's | Refuse to open; never save over it | None |
| Sidecar crash or hang | Exit, or 3 missed health checks | Fail the task with its error; restart with backoff, up to a limit | The task's output |
| Export failure or cancel | Encoder exit code; user action | Delete the partial file; keep the log; Retry | The export only |
| Missing media | Availability scan at open | Placeholder, badge, relink; export blocked | None |
| GPU context lost | Renderer event | The renderer recreates its resources. PixiJS documents automatic WebGL context restore ([TECH_STACK.md](TECH_STACK.md) §4); not yet tested here (TE-03) | None |

Recovery after a crash, in sequence:

```mermaid
sequenceDiagram
  participant U as User
  participant M as Main
  participant R as Renderer
  Note over R: Edits since the last save are in memory
  R->>M: autosave snapshot (every interval, if the revision changed)
  M->>M: write recovery/projectId/snapshot.json atomically
  Note over M,R: Crash
  U->>M: Relaunch
  M->>M: find a snapshot newer than project.json
  M-->>R: open project with recovery offer
  U->>R: Restore
  R->>M: project.recovery.restore(projectId)
  M-->>R: snapshot document (marked unsaved)
  U->>R: Save
  R->>M: project.save(doc, revision)
  M->>M: atomic write, then delete the snapshot
```

## 10. Logging and diagnostics

- **Location:** rotating log files in the app data folder ([DEPLOYMENT.md](../07-operations/DEPLOYMENT.md) §4). Each export and AI job has its own log, linked from the task.
- **Sources:**
  - the main process;
  - a rate-limited, size-limited sink for renderer messages;
  - sidecar logs forwarded through the protocol.
- **Levels:** error, warn, info, debug. Debug is off by default.
- **Redaction:**
  - logs never contain project content, prompts, dialogue text or credentials;
  - absolute paths are reduced to the folder role plus the file name (for example "project assets: hero.png");
  - user and host names are never written.
- **Diagnostics export:** the user can save a diagnostics bundle (logs, app and runtime versions, hardware profile, settings without paths). Nothing is sent anywhere; the user decides what to share ([TROUBLESHOOTING.md](../07-operations/TROUBLESHOOTING.md)).
- **No telemetry:** no usage analytics or crash reports leave the machine (NFR-07).

## 11. Conflicts and open questions

The architect found these conflicts between the sources. Line numbers refer to `design/docs/` files unless another path is given.

| ID | Conflict | Evidence | Proposed handling | Status |
|---|---|---|---|---|
| C-01 | Time in seconds versus integer frames | `MOCK_DATA_SPEC.md:128` vs `INTERACTION_SPEC.md:152` | Integer ticks (DEC-013) | Open: owner, TE-01 |
| C-02 | The §4 arrays versus keyed maps | `docs/08-decisions/DECISION_LOG.md:151` | Keyed maps plus order lists (DEC-014) | Open: owner, TE-02 |
| C-03 | REQ-03 shares visibility and lock between layer and track; the prototype gives them separate meanings and lets clips sit on other layers' tracks | `PRODUCTION_HANDOFF_REQUIREMENTS.md:84` vs `INTERACTION_SPEC.md:95`, `:145`, `:229` | One ordering model (DEC-015); DQ-16 | Open: DQ-16 |
| C-04 | The MVP leaves out some requirement criteria | REQ-07, REQ-08, REQ-09, REQ-11 | Recorded per criterion in [MVP_SCOPE.md](../01-product/MVP_SCOPE.md) §3 | Resolved |
| C-05 | No target for the minimum hardware; "2 GPU slots" means nothing without a discrete GPU | `PRODUCTION_HANDOFF_REQUIREMENTS.md:178`, `:43` | Per-tier targets (PQ-15); limits per resource class (DD-05) | Partly resolved |
| C-06 | REQ-01 puts the task queue in the project store; DEC-002 puts it in main | `PRODUCTION_HANDOFF_REQUIREMENTS.md:41`; `docs/03-architecture/SHARED_STATE_ASSESSMENT.md:51` | Main owns it; the renderer keeps a read-only mirror (§6) | Proposed |
| C-07 | The export window is a second renderer, and DEC-002 warns about several windows | `docs/08-decisions/DECISION_LOG.md:153` | It reads a frozen snapshot only and never writes | Proposed |
| C-08 | Character types and demo art | `MOCK_DATA_SPEC.md:145`; `INTERACTION_SPEC.md:250-256` | Cut-out model (DD-01, DEC-026); a fixture pack (MR-10) | Resolved by DD-01; fixture open |
| C-09 | Subtitle model: separate cues per language versus one cue with text per language | `MOCK_DATA_SPEC.md:140` vs `INTERACTION_SPEC.md:424` | Shared timing with text per language | Open (Could feature) |
| C-10 | Redundant facts (scene start and duration, project duration, line start versus its clip) | `MOCK_DATA_SPEC.md:137`, `:143`, `:159` | Store one, derive the other ([PROJECT_SCHEMA.md](PROJECT_SCHEMA.md)) | Proposed |
| C-11 | Fixture IDs collide across entity types | `design/assets/mock-data/Main.json:722` vs `design/assets/mock-data/INVENTORY.md:99` | IDs unique per collection | Proposed |
| C-12 | Default paths on a D: drive that may not exist | `MOCK_DATA_SPEC.md:74`; `PRODUCTION_HANDOFF_REQUIREMENTS.md:192` | Folders chosen at first run (UF-14) | Proposed |
| C-13 | REQ-05 AC4 restores the route on reload, but a renderer reload would lose unsaved edits | `PRODUCTION_HANDOFF_REQUIREMENTS.md:138` | Recovery also covers renderer reloads (§9) | Proposed |
| C-14 | "Local only" versus loopback traffic to Ollama, which can also download models itself | `PRODUCTION_HANDOFF_REQUIREMENTS.md:197`, `:200` | Loopback allowed; model pulls only through the model manager (PQ-10) | Resolved by PQ-10 |

## 12. Decisions

The decisions this architecture depends on. All are in [DECISION_LOG.md](../08-decisions/DECISION_LOG.md), and all are PROPOSED; the titles are the log's. Process and tooling decisions (DEC-004 to DEC-007, DEC-010 to DEC-012) are not repeated here.

| Decision | Title | Note |
|---|---|---|
| DEC-001 | Electron application setup | Dated note added in Stage J |
| DEC-002 | Shared application state (store and task service) | Dated note added in Stage J: keyed maps (DEC-014), DD-04, DD-05, DD-13 |
| DEC-003 | Development-only State Lab | — |
| DEC-008 | Stage renderer chosen by experiment | Consequences added as a dated note in Stage J |
| DEC-009 | AI runtime integration boundary | Consequences added as a dated note in Stage J |
| DEC-013 | Integer time base (ticks) | Added in Stage J |
| DEC-014 | Project document as keyed maps with order lists | Added in Stage J |
| DEC-015 | One ordering model: the layer tree | Added in Stage J |
| DEC-016 | Project pixels as the coordinate unit | Added in Stage J |
| DEC-017 | Atomic saves, autosave snapshots and recovery | Added in Stage J |
| DEC-018 | App data in JSON files, with no database in the MVP | Added in Stage J |
| DEC-019 | Typed IPC with one validation pipeline and file grants | Added in Stage J |
| DEC-020 | Sidecar protocol: JSON-RPC 2.0 over stdio | Added in Stage J |
| DEC-021 | One evaluator and renderer for preview and export, through a hidden export window | Added in Stage J |
| DEC-022 | The audio output clock drives playback | Added in Stage J |
| DEC-023 | One settings service in the main process | Added in Stage J |
| DEC-024 | Job scheduling by resource class and memory | Added in Stage J |
| DEC-025 | Local-only AI in the MVP | Added in Stage J |
| DEC-026 | Cut-out characters as the MVP character model | Added in Stage J |
| DEC-027 | A provenance record for AI output | Added in Stage J |
| DEC-028 | Packaging with electron-builder and NSIS | Added in Stage J; from [TECH_STACK.md](TECH_STACK.md) §3 |
| DEC-029 | LGPL FFmpeg build | Added in Stage J; from [TECH_STACK.md](TECH_STACK.md) §7 |
| DEC-030 | App pages served from a custom app protocol | Added in Stage J; from [SECURITY.md](../06-quality/SECURITY.md) SR-08 (ARC-01) |

## 13. Risks and experiments

- **Existing risks this design addresses:** TR-02, TR-03, TR-04, TR-06, TR-07, TR-08, TR-12 and TR-13.
- **New risks, recorded as TR-20 onward in [INITIAL_TECHNICAL_RISKS.md](INITIAL_TECHNICAL_RISKS.md):**
  - export frame-transport throughput;
  - the minimum tier's integrated GPU shared by preview, export and AI;
  - demo characters without part images;
  - work lost to a renderer crash, up to one autosave interval.
- **Experiments:**
  - TE-11 (export transport and parity);
  - TE-12 (minimum-hardware baseline);
  - TE-01, TE-02, TE-03, TE-06, TE-08 and TE-10, as in [POC_PLAN.md](../05-development/POC_PLAN.md).

## 14. Assumptions to validate in Phase 7

The proof of concept (Phase 7) must confirm or replace each of these. None has been tested here.

| ID | Assumption | Why it matters | Experiment |
|---|---|---|---|
| AA-01 | Integer ticks represent every supported frame rate and sample rate without drift, and editing stays exact | Time base (DEC-013) | TE-01 |
| AA-02 | Keyed maps with patch-based undo keep edits and undo responsive at 10× the demo project | Store and history (DEC-014) | TE-02 |
| AA-03 | Parsing, validating and hashing in a worker keep the main process responsive | Main process stays the authority | TE-02, TE-10 |
| AA-04 | PixiJS on WebGL meets the scrub and playback targets on both hardware tiers, and shapes Khmer text correctly | Stage renderer (DEC-008) | TE-03, TE-12 |
| AA-05 | A hidden export window sending frames over a `MessagePort` to FFmpeg is fast enough | Export path (DEC-021) | TE-11 |
| AA-06 | The audio output clock is a stable master for playback, and an offline mix equals the live mix | Audio sync (DEC-022) | TE-11 |
| AA-07 | Atomic replace by rename works on Windows, also with antivirus scanning | Save safety (DEC-017) | TE-10 |
| AA-08 | JSON-RPC over stdio is reliable for sidecars, including cancellation and crash handling | Sidecar protocol (DEC-020) | TE-06 |
| AA-09 | The typed IPC surface, grant tokens and the media scheme can be enforced and tested | Security baseline (DEC-019) | TE-08 |
| AA-10 | The local LLM returns plans that validate against the command schema often enough to be useful | AI Director (Should) | TE-04 |
| AA-11 | The LGPL FFmpeg build encodes every Must preset with an available encoder on both tiers | Export (DEC-029) | TE-07, TE-12 |
| AA-12 | Hardware detection reports GPU, VRAM and encoders reliably on Windows | Scheduling (DEC-024) | TE-04, TE-12 |
| AA-13 | The preview and the export produce the same frames for the same tick | REQ-07 AC2 | TE-14 |

## 15. Production repository structure (Phase 8)

**Proposal (DEC-037):** one Electron application and the existing support folders, not a multi-package monorepo. Module boundaries are folders inside the app, checked by an import rule. A solo developer keeps one build, one test runner and one version, and the folders can still be split into packages later if a second consumer appears.

```text
motionstudio-ai/
  app/                         created in M0 (DEV-040); nothing is created in Phase 8
    package.json               the only production package
    src/main/                  ARC-01, 07, 08, 09, 16, 17, 19, 21, 25, 29, 31
    src/preload/               ARC-02
    src/renderer/              ARC-04, 05, 06, 13, 14, 15, 27, 28 and the screens
      features/<screen>/       one folder per screen (SCR-xx)
      ui/                      design-system components (DESIGN_SYSTEM.md)
    src/shared/                pure TypeScript, no Node or DOM APIs
      schema/                  ARC-03: project, IPC and export contracts (zod)
      commands/                command registry and command handlers (§16.4)
      time/                    ticks, frames, timecode (DEC-013)
      evaluator/               ARC-10
      timeline/                ARC-11
      character/               ARC-12
      text/                    ARC-32
      shortcuts/               ARC-26: action and key registry (shared by renderer and main menus)
    test/                      unit and contract tests (Vitest); seed/ holds the ARC-33 seed loader and fixtures (development and tests only)
    e2e/                       Playwright against the built app
  sidecars/                    not created in the MVP: every Python feature is gated (§16.1)
  design/ docs/ experiments/ scripts/ tools/ tests/harness/ .claude/   unchanged
```

| Illustrative package in the brief | Where it lives | Why not a package |
|---|---|---|
| `project-schema`, `ai-contracts` | `src/shared/schema/` | One consumer (the app); AI contracts wait for the AI Director |
| `project-core`, `command-engine` | `src/shared/commands/` and ARC-04, ARC-05 | The store is renderer state; commands are pure functions over the document |
| `animation-engine`, `scene-engine` | `src/shared/evaluator/`, ARC-13 | The evaluator is pure and shared; the renderer adapter is renderer code |
| `timeline-engine`, `audio-engine` | `src/shared/timeline/`, ARC-14, ARC-15 | Web Audio runs only in a renderer |
| `export-engine` | ARC-17 in `src/main/` plus the export window | Spans two processes |
| `ui` | `src/renderer/ui/` | One app |
| `services/ai-worker` | `sidecars/` when a gated feature returns | No MVP consumer |

**Dependency rules (diagram 11).** Checked by an import-rule script in M0 (DEV-040); no lint plugin is assumed.

```mermaid
flowchart TB
  renderer[src/renderer] --> shared[src/shared]
  main[src/main] --> shared
  preload[src/preload] --> sharedSchema[src/shared/schema]
  renderer -. msApi only .-> preload
  exportwin[export window<br/>same renderer bundle] --> shared
  shared --> zod[(zod)]
  renderer --> pixi[(PixiJS, React, Zustand, Immer)]
  main --> node[(Node and Electron APIs)]
```

| Folder | May import | Must not import |
|---|---|---|
| `src/shared/` | zod everywhere; Immer in `commands/` only. Shared folders are in layers: (1) `schema`; (2) `time`, `text`; (3) `timeline`, `character`; (4) `evaluator`; (5) `commands`, `shortcuts`. A folder imports only from **lower-numbered** layers (for example `evaluator` may import `timeline` for the clip-span rule; `timeline` may not import `evaluator`). Folders in the same layer do not import each other | Anything from `main`, `preload` or `renderer`; Node (`Buffer`, `fs`, `path`), DOM, Electron, PixiJS |
| `src/renderer/` | `src/shared/`, the `msApi` type | `src/main/`, Node APIs, `electron` |
| `src/preload/` | `electron` (contextBridge, ipcRenderer), `src/shared/schema/` | Anything else |
| `src/main/` | `src/shared/`, Node, Electron; `node:child_process` only in the supervisor module, ARC-19 (SR-52) | `src/renderer/` |

No cycles are allowed between `src/shared/` folders; the script fails the build on a cycle.

## 16. Phase 8 finalization (2026-12-12)

This section turns the Phase 7 evidence into the production architecture. Sections 1 to 14 stay as written; where they disagree with this section, this section is newer. Every decision stays **PROPOSED** (owner decision 10, [MVP_SCOPE.md](../01-product/MVP_SCOPE.md) §1). Evidence: [POC_READINESS_REPORT.md](../POC_READINESS_REPORT.md).

### 16.1 Readiness by architecture area

VALIDATED means validated on a target tier; nothing is, so the best grade is VALIDATED WITH CONDITIONS (macOS only).

| Area | Readiness | Evidence | Condition or next step |
|---|---|---|---|
| Desktop runtime (Electron 45) | VALIDATED WITH CONDITIONS | TE-08 24 of 24 | Packaging and Windows untested |
| Frontend (React 19, design system) | INSUFFICIENT EVIDENCE | No screens built in Phase 7 | First M0 screen (DEV-055) is the check; low risk, conventional |
| Shared state and undo | VALIDATED WITH CONDITIONS | TE-02 36 of 36; TE-01 part 2 | Owner confirms TE-02 thresholds |
| Project storage (JSON, atomic) | VALIDATED WITH CONDITIONS | TE-10 50 of 50 kills; contract 51 of 51 | Save-sequence fix (PROJECT_SCHEMA §15); NTFS on B-05 |
| Rendering (PixiJS 8) | VALIDATED WITH CONDITIONS | TE-03, TE-14 | Never call `extract` on a live node |
| Animation evaluation | VALIDATED WITH CONDITIONS | TE-01 part 1 28 of 28 | — |
| Timeline | VALIDATED WITH CONDITIONS | TE-01 parts 2, 3 | Owner rescopes the 19 scenarios; activity rule |
| Character engine (cut-out parts) | INSUFFICIENT EVIDENCE | Parent and child layers only (Stage G); part animation was BLOCKED on the schema (DEV-006), now settled by DEC-034 | **Focused follow-up:** DEV-032, part keys through the evaluator and renderer (§16.3) |
| Audio | VALIDATED WITH CONDITIONS | TE-11, Stage G (lag 0 ms) | Acoustic output offset NOT_RUN; live playback not integrated |
| Export pipeline (window, transport, FFmpeg process) | VALIDATED WITH CONDITIONS on macOS | TE-07, TE-11, Stage G (with a GPL development build) | — |
| Shippable encoder (LGPL FFmpeg) | INSUFFICIENT EVIDENCE | None (PF-10) | DEV-033; legal review PQ-16; matches TECH_STACK §15 |
| Python worker boundary | VALIDATED WITH CONDITIONS, **not needed in the MVP** | TE-06 | Returns with the first gated feature that passes |
| AI Director, local LLM | FAILED → DEFERRED | TE-04 51.4 % | MVP_SCOPE decision 7 |
| Voice, background removal, lip sync | DEFERRED (gates not passed) | TE-05, TE-06, TE-13 | MVP_SCOPE §5.1 |
| Security | VALIDATED WITH CONDITIONS | TE-08; Stage H review | SR-40 to SR-48 ([SECURITY.md](../06-quality/SECURITY.md) §17) |
| Packaging and distribution | INSUFFICIENT EVIDENCE | None | DEC-028, DEC-032; Apple developer account is the owner's decision |
| Performance tiers | INSUFFICIENT EVIDENCE | macOS numbers only | B-05, B-06, TE-12; macOS tier definition open (§16.7) |

### 16.2 What the MVP builds, and what waits

| Module | Phase 5 tier | Phase 8 | Reason |
|---|---|---|---|
| ARC-01 to ARC-17, ARC-19, ARC-21, ARC-25 to ARC-29, ARC-31, ARC-32 | Must | **Build** | Core workflow; evidence in §16.1 |
| ARC-19 Process supervisor | Must | **Build, for one-shot processes only** (FFmpeg, ffprobe) | No long-lived sidecar in the MVP |
| ARC-18 Model manager | Should | **Not built** | Travels with a gated feature (MR-04) |
| ARC-20 AI Director | Should | **Deferred** | TE-04 FAIL. The command registry (§16.4) is built anyway; ARC-20 becomes one more caller of it later |
| ARC-22 Voice, ARC-23 Lip sync, ARC-24 Background removal | Should | **Not built** | Gates not passed |
| ARC-21 Hardware detection | Must/Should | **Build the encoder and memory probe only** | Export needs the encoder list; the model display waits |
| ARC-33 Seed loader | Development | Build | Tests and demo |

The MVP therefore ships **no Python runtime, no Ollama and no model files**. That removes PQ-17, the Python distribution question and most of DEC-024 from the MVP's critical path. The interfaces stay documented so a gated feature can return without a redesign.

### 16.3 Focused follow-up experiment

One Must area lacks evidence: **cut-out part animation** (CHAR-02, CHAR-03). Stage G used parent and child layers, not rig parts, and TE-01 evaluated layer parenting only. Proposed check (DEV-032): a two-character fixture with at least 5 parts each; part keys (`part.<id>.rotation`) and swap keys through the shared evaluator; PixiJS draws parts about their pivots in `drawOrder`; preview and export frames identical; a parent rotation turns its children. It runs at the start of M2, before any character UI. It does not repeat TE-01 or TE-14.

### 16.4 Command layer

Every document change goes through one registry, whether a screen, a shortcut or (later) the AI Director starts it. Detail: [TIMELINE_ENGINE.md](../04-engines/TIMELINE_ENGINE.md) and [AI_ENGINE.md](../04-engines/AI_ENGINE.md) §6; the command list is in [IPC_SPEC.md](IPC_SPEC.md) where a command crosses processes.

```ts
interface CommandDef<I> {
  id: CommandId;                       // e.g. 'layer.update', 'key.add', 'clip.trim'
  input: z.ZodType<I>;                 // strict schema
  scope: 'project' | 'scene' | 'layer' | 'timeRange';
  validate(doc: ProjectFile, input: I): Problem[];   // invariants (PROJECT_SCHEMA §9) before any change
  apply(draft: ProjectFile, input: I): void;         // Immer draft; patches give undo
  label(input: I): string;             // History panel and toast text
  mergeKey?(input: I): string;         // 1.5 s merge (DD-13)
}
```

- **One transaction per user action.** A command group (for example deleting an asset with its uses) runs in one Immer `produce`, so its patches form one undo step. The commands run in order, and each `validate` sees the state left by the commands before it (the current draft). If any `validate` fails, the whole group is discarded and nothing changes.
- **Release builds** run each command's `validate` (the invariants it can break) on every edit, and the whole-document validation on save; a save failure is therefore a defect, never a normal path.
- **Development builds re-validate** the whole document after each command (PROJECT_SCHEMA §9); release builds validate on save.
- **Undo** applies inverse patches; history holds 100 steps (DD-13) and is not saved.
- **Manual and AI edits share the path.** A future AI plan is a list of `{ id, input }` steps checked by the same `validate`; the plan cannot reach `apply` without passing (SR-30).

### 16.5 Added diagrams (12 to 17)

**Diagram 12: project creation.**

```mermaid
sequenceDiagram
  participant U as User
  participant R as Renderer
  participant M as Main (ARC-07)
  U->>R: New project (name, size, fps, rate)
  R->>R: validate input (schema)
  R->>M: project.create(request)
  M->>M: OS dialog grant → folder; refuse reserved names
  M->>M: build v1 document (camera, one scene)
  M->>M: atomic write project.json; add to recent (ARC-31)
  M-->>R: document + revision
  R->>R: load into store; header shows Saved
```

**Diagram 13: animation evaluation.** Pure; the same call serves preview and export (DEC-021).

```mermaid
flowchart LR
  doc[Frozen document] --> ev["evaluate(doc, tick)"]
  t[tick] --> ev
  ev --> act[Active layers<br/>clip span s ≤ t < s + d<br/>rule confirmed by owner, DEV-035]
  act --> keys[Key tracks → values<br/>ease, hold, part and swap paths]
  keys --> tree[Layer tree and part hierarchy<br/>parent transforms × pivots]
  tree --> cam[Camera transform]
  cam --> dl[Display list<br/>draw order, transforms, opacity, textures]
```

**Diagram 14: timeline playback.**

```mermaid
sequenceDiagram
  participant T as Transport (ARC-14)
  participant A as Audio engine (ARC-15)
  participant E as Evaluator
  participant S as Stage (ARC-13)
  T->>A: start(at tick, range, loop)
  loop each animation frame
    T->>A: read output clock
    A-->>T: playback time
    T->>T: tick = clock → ticks, snapped to frame
    T->>E: evaluate(doc, tick)
    E-->>S: display list
    S->>S: draw
  end
  T->>A: stop or loop to range in
```

**Diagram 15: character preparation (MVP, manual).**

```mermaid
flowchart LR
  png[User-supplied part PNGs<br/>transparent] --> imp[Import, copy to assets/]
  imp --> parts[Body parts: name, parent, pivot]
  parts --> swaps[Swap sets: mouths, expressions]
  swaps --> ready[Readiness check<br/>CHAR-06]
  ready --> layer[Character layer in the scene]
  bg[Background removal<br/>CHAR-05] -. gated, absent .-> png
```

**Diagram 16: voice generation (gated; absent in the MVP).** Shown so the interface stays stable; imported audio is the MVP path.

```mermaid
flowchart LR
  line[Dialogue line] --> job[Task service<br/>resource class]
  job --> sup[Supervisor] --> sc[Voice sidecar<br/>stdio JSON-RPC]
  sc --> stg[Staging WAV] --> ver[Main verifies<br/>schema, checksum, type]
  ver --> take[Take asset] --> cmd[Command: approve take] --> clip[Voiceover clip]
  wav[Imported WAV<br/>MVP path] --> clip
```

**Diagram 17: packaging and distribution.**

```mermaid
flowchart LR
  src[app/ source] --> build[electron-vite build]
  ff[LGPL FFmpeg + ffprobe<br/>PF-10, PQ-16] --> pkg
  build --> pkg[electron-builder]
  pkg --> win[Windows NSIS installer<br/>DEC-028, B-05]
  pkg --> mac[macOS app, DMG<br/>signed + notarized, DEC-032]
  win --> rel[Release checklist<br/>RELEASE_PROCESS.md]
  mac --> rel
```

The full set: diagrams 1 to 10 in §3 to §9, diagram 11 in §15, diagrams 12 to 17 here. Data relationships are in [PROJECT_SCHEMA.md](PROJECT_SCHEMA.md) §3.2 and the audio graph in [AUDIO_ENGINE.md](../04-engines/AUDIO_ENGINE.md).

### 16.6 Results for the Phase 7 assumptions (§14)

| ID | Result | Evidence |
|---|---|---|
| AA-01 | Supported (macOS; hardware-independent arithmetic) | TE-01 |
| AA-02 | Supported; keyed maps were not faster than arrays | TE-02 |
| AA-03 | Not tested (no worker validation) | TE-02 not covered |
| AA-04 | Supported on macOS; tiers untested | TE-03 |
| AA-05 | Supported on macOS (128.5 fps at *k* = 4) | TE-11 |
| AA-06 | Offline equals live supported; output clock stability NOT_RUN acoustically | TE-11 |
| AA-07 | macOS only; Windows untested | TE-10 |
| AA-08 | Supported | TE-06 |
| AA-09 | Supported, except links and junctions (PF-02) | TE-08 |
| AA-10 | **Failed** | TE-04 |
| AA-11 | Not tested (no LGPL build) | PF-10 |
| AA-12 | Not tested | TE-12 BLOCKED |
| AA-13 | Supported (byte-identical before encoding) | TE-14, Stage G |

### 16.7 macOS as an MVP platform

- **What changes:** the encoder path on macOS is VideoToolbox through FFmpeg (TE-07); the media and app protocols, atomic saves and the supervisor ran on macOS in Phase 7; signing and notarization are SR-48.
- **What does not change:** the architecture. Every module in §5 is platform-neutral except ARC-21 (hardware probe) and the packaging step.
- **Open (owner):** the macOS hardware tier. The only measured Mac is an M3 Pro with 18 GiB; it is not proposed as a minimum. Until the owner names a minimum Mac, macOS performance targets are recorded as measured values, not pass marks ([PERFORMANCE.md](../06-quality/PERFORMANCE.md) §8).

---

## Change history

| Date | Change |
|---|---|
| 2026-12-11 | Placeholder created in Phase 5 (owner-approved) |
| 2026-12-11 | Written in Phase 5, Stage E, from the system-architect analysis |
| 2026-12-11 | Stage F: diagram 9 moves the offline audio mix from main to the export renderer, which has Web Audio ([AUDIO_ENGINE.md](../04-engines/AUDIO_ENGINE.md) §5) |
| 2026-12-11 | Stage J: §12 lists the architecture decisions with the log's titles (the DEC-002 and DEC-003 row was wrong); DEC-030 added to ARC-01; the decision-log line citations in C-02 and C-07 updated to `:151` and `:153` |
| 2026-12-12 | Phase 8: §15 production repository structure and dependency rules (DEC-037); §16 readiness by area, MVP build list, follow-up experiment, command layer, diagrams 11 to 17, AA results, macOS |
| 2026-12-12 | Phase 8 architect review: import layers made scriptable; Immer allowed in shared/commands; ARC-26 and ARC-33 placed; export readiness split; activity rule marked pending; grouped-command semantics; child_process rule |
| 2026-12-12 | Activity rule confirmed by the owner (DEV-035) |
