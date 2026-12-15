# Initial technical risks

The technical risks known after the prototype assessment, the experiments that would reduce them, and what currently blocks which stage. This register supersedes the risk list R-01 to R-10 in the [initialization report](../PROJECT_INITIALIZATION_REPORT.md) (mapping in §4); that report is not edited.

- **Date:** 2026-12-11 · **Branch:** `docs/prototype-assessment`
- **Related:** [TECHNOLOGY_COMPATIBILITY.md](TECHNOLOGY_COMPATIBILITY.md) · [SHARED_STATE_ASSESSMENT.md](SHARED_STATE_ASSESSMENT.md) · [PROTOTYPE_VERIFICATION_REPORT.md](../02-design/PROTOTYPE_VERIFICATION_REPORT.md) · [DECISION_LOG.md](../08-decisions/DECISION_LOG.md)

**Scales.** Severity: High, Medium or Low impact on the product or schedule if the risk occurs. Likelihood: Certain, Likely, Possible or Unlikely. Status: **Open** (no mitigation in progress), **Mitigation proposed** (a PROPOSED decision covers it), or **Owner action** (needs a decision or action from the project owner).

## 1. Summary

| Severity | Risks |
|---|---|
| High | 7 |
| Medium | 8 |
| Low | 4 |
| **Total** | **19** |

Experiments proposed: **10** (TE-01 to TE-10). Blockers: **4** (B-01 to B-04), none of which blocks Phase 4 (§5).

## 2. Risk register

| ID | Risk | Severity | Likelihood | Impact | Evidence | Mitigation | Experiment | Status |
|---|---|---|---|---|---|---|---|---|
| TR-01 | **The prototype cannot be ported as code**, so every screen is rebuilt | High | Certain | Effort is underestimated; behaviour drifts during the rebuild | `.dc.html` format and runtime not exportable; 7,137 lines; editor is 1,345 lines with 116 state keys and 270 handlers; no shared code except WorkflowBar | Port logic as typed modules, with the prototype's behaviour as tests; rebuild the UI against the screenshots (74 of 77 renders identical, V-04); one requirement at a time | TE-01 | Open |
| TR-02 | **The shared-state design is unproven** | High | Likely | Rework across every screen if the store or task service is wrong | 518 state keys; 14 cross-screen flows; 7 job kinds; 9 undefined types; two status sets (SHARED_STATE_ASSESSMENT) | DEC-002 with the State Lab (DEC-003); schemas first | TE-02 | Mitigation proposed |
| TR-03 | **Animation engine performance and preview/export parity** | High | Possible | REQ-07 (under 50 ms per scrubbed frame) or REQ-11 fails; renderer rework | The prototype's stage is DOM and SVG, not a renderer; REQ-07, REQ-11 | Choose the renderer by measurement; one renderer for preview and export | TE-03 | Open |
| TR-04 | **Local AI may not fit the target hardware** | High | Likely | Models fail to load or run slowly; two GPU slots may exceed VRAM; AI features unusable on minimum hardware | Hardware in the prototype is illustrative (8 GB VRAM); 14B shown as not installed; 7 job kinds share the GPU | Confirm target hardware; memory-aware job admission; unload idle models; CPU fallbacks | TE-04 | Open |
| TR-05 | **TTS language coverage and voice-cloning compliance** | High | Possible | The Khmer voice may need another engine; legal exposure for cloned voices | Khmer and Korean voices configured on VoxCPM2 (`Voice.dc.html:351`); consent flow is UI-only | Verify languages and licence before committing; engine behind an interface; consent records stored with the project | TE-05 | Open |
| TR-06 | **Packaging and running Python AI sidecars** | High | Likely | Installer of several GB; CUDA mismatches; crashes; difficult updates | REQ-08 and REQ-09 runtimes are mostly Python | One supervised sidecar framework; model packs downloaded on demand with checksums | TE-06 | Open |
| TR-07 | **Security of a desktop app with local sidecars and cloud options** | High | Possible | Exposed local ports, unvalidated IPC, untrusted media parsing, leaked API keys, unintended paid calls | Every desktop and cloud action in the prototype is simulated; REQ-08 criterion 5; V-06 (no `eval`, `innerHTML` or network calls) | DEC-001 baseline; validated IPC; loopback-only with a token, or stdio; OS credential store; paid-call confirmation enforced in the main process | TE-06, TE-08 | Open |
| TR-08 | **FFmpeg licensing and encoder availability** | Medium | Possible | GPL obligations, or presets that cannot be honoured | REQ-11; Export's codec table | Decide LGPL or GPL early; map each preset to an available encoder; detect hardware encoders with fallback | TE-07 | Open |
| TR-09 | **One undo history for every editor** | Medium | Likely | Inconsistent undo; bugs like H18; memory use | Five undo mechanisms (SHARED_STATE_ASSESSMENT §7); CD-05; PA-01 | Command or patch history with IDs (DEC-002); toast bound to its command; one depth rule (DQ-04) | TE-02 | Mitigation proposed |
| TR-10 | **Wrong canonical demo data** | Medium | Likely | Wrong values spread to every screen | Drift in cast colours, speaker colours and tasks (V-08); PA-02 | Owner decisions DQ-01 to DQ-03; traceable fixture generator (DEC-005) | — | Owner action |
| TR-11 | **Automating screen-level acceptance in Electron** | Medium | Possible | Criteria cannot be automated, or tests are flaky | Playwright's Electron support is experimental; services are timer-driven | Injectable clock; test at unit level where possible | TE-08 | Mitigation proposed |
| TR-12 | **Khmer and Korean text across UI, canvas and export** | Medium | Possible | Broken shaping in the canvas or in burned-in subtitles | Khmer and Korean demo content; fonts loaded from Google today (V-06); H15 | Bundle the fonts; test Khmer in the renderer and in FFmpeg | TE-03, TE-07 | Open |
| TR-13 | **Project persistence and recovery format** | Medium | Possible | Data loss; migration cost later | REQ-10; nothing persists today (CD-18) | Versioned schema; atomic writes; autosave journal | TE-10 | Open |
| TR-14 | **The published canvas has not been reviewed hands-on**, and the local runtime is unofficial | Medium | Possible | The rebuild matches local renders but not the approved canvas; findings reopen | V-04 shows local renders are stable; NV-01 | Hands-on walkthrough with sign-in | TE-09 | Owner action |
| TR-15 | **Remote repository visibility unconfirmed** | Medium | Possible | Design and documents exposed if the repository is public | INIT-10 | Confirm private before pushing this branch | — | Owner action |
| TR-16 | **REQ-01's criteria name screens that do not exist yet** | Low | Certain | REQ-01 closes in two stages | REQ-01 criteria | State Lab (DEC-003) | — | Mitigation proposed |
| TR-17 | **Light theme incomplete** | Low | Likely if a light theme ships | Contrast and accessibility regressions | INIT-02, DG-02 | Ship dark only (DQ-08) | — | Owner action |
| TR-18 | **Windows-only assumptions** | Low | Possible | Later cross-platform support costs more | Demo paths `D:\…`; DQ-12 | Path abstraction; confirm scope | — | Owner action |
| TR-19 | **No root line-ending policy** | Low | Likely | Noisy diffs and mixed line endings once tooling is added | INIT-08; `core.autocrlf=true` | Root `.gitattributes` and `.gitignore` before scaffolding (DEC-006) | — | Mitigation proposed |

## 3. Experiments

Each experiment needs approval before it runs, because each one installs dependencies, and some also download models. None runs in this phase.

| ID | Experiment | Risks | Informs | Needs approval for | Success looks like |
|---|---|---|---|---|---|
| TE-01 | **Logic port spike:** port keyframe evaluation, easing, history and split from the editor to TypeScript; run the 19 scenarios as Vitest tests | TR-01, TR-09 | DEC-007, DEC-004 | Node packages (TypeScript, Vitest) | Scenarios pass; effort measured |
| TE-02 | **State store proof of concept:** project store with the §4 schemas, the seed fixture, patch-based undo, a simulated task service with seven job kinds | TR-02, TR-09, TR-13 | DEC-002, DEC-005 | Node packages (state library, schema library) | Edit and undo under target latency at 10× scale; task views identical (REQ-01 criterion 3) |
| TE-03 | **Renderer comparison:** draw the demo scene with PixiJS and with a DOM/Canvas 2D baseline | TR-03, TR-12 | DEC-008 | Node packages (PixiJS) | Under 50 ms per scrubbed frame; correct Khmer text; preview frame equals export frame |
| TE-04 | **Local LLM:** Ollama with Qwen2.5 7B generating AI Director plans for the demo prompts | TR-04 | DEC-009 | Installing Ollama; downloading a model | Plans valid against the operation schema; latency and VRAM recorded |
| TE-05 | **Text-to-speech:** VoxCPM2 and Piper on the demo lines in English, Khmer and Korean; licence review | TR-05, TR-04 | REQ-09 plan | Downloading models | Khmer supported or an alternative identified; licence understood |
| TE-06 | **Sidecar packaging and interface:** one Python sidecar (background removal) started and cancelled from the Electron main process; HTTP and stdio interfaces compared | TR-06, TR-07 | DEC-009 | Python packages; a model | Installer size, cold start and cancellation measured; interface chosen with its security controls |
| TE-07 | **FFmpeg:** encode the export presets with LGPL and GPL builds; NVENC; Khmer subtitle burn-in | TR-08, TR-12 | REQ-11 plan | Downloading FFmpeg builds | Each preset mapped to an encoder; licence obligations recorded |
| TE-08 | **Electron baseline:** scaffold with the security baseline; Playwright launching the app; one screen compared with its design screenshot; packaging path | TR-07, TR-11 | DEC-001, DEC-004 | Node packages (Electron, build tooling, Playwright) | Secure defaults verified; automated screenshot comparison works on Windows |
| TE-09 | **Hands-on canvas walkthrough:** open the published canvas and compare it with the local renders for the 16 screens and the 13 partly fixed findings | TR-14 | Assessment closure | Owner sign-in | Differences listed, or parity confirmed |
| TE-10 | **Persistence:** project folder layout, atomic save, autosave and recovery; JSON vs SQLite for the app-level index | TR-13 | DEC-002, T-06 | Node packages (possibly SQLite) | Recovery after a forced kill; app index choice made |

## 4. Mapping from the initialization report

| Initialization risk | Now |
|---|---|
| R-01 Hands-on acceptance pending | TR-14 |
| R-02 Unofficial local runtime | TR-14 (V-04 shows local renders are stable) |
| R-03 Remote visibility unconfirmed | TR-15 |
| R-04 Demo data drift | TR-10 (drift measured in V-08) |
| R-05 REQ-01 criteria need missing screens | TR-16 |
| R-06 Real engines large and hardware-dependent | TR-03, TR-04, TR-05, TR-06 |
| R-07 Line endings | TR-19 |
| R-08 Light-theme gaps | TR-17 |
| R-09 Fonts fetched online | TR-12 |
| R-10 Windows-only design | TR-18 |

## 5. Blockers

| ID | Blocker | Blocks | Resolved by |
|---|---|---|---|
| B-01 | No approved dependency list | Every experiment except TE-09; scaffolding | Owner approves the dependencies per experiment |
| B-02 | No approval to download AI models or runtimes | TE-04, TE-05, parts of TE-06 and TE-07 | Owner approval |
| B-03 | Open design questions DQ-01 to DQ-04 (cast colours, speaker colours, task statuses, undo depth) | The seed fixture and the REQ-01 data model (DEC-005, DEC-002) | Owner decisions, recorded in `design/docs/` |
| B-04 | Repository visibility unconfirmed | Pushing this branch (local work is not blocked) | Owner confirms the repository is private |

**Phase 4 (AI development environment setup) is not blocked** by any of these, as long as that phase installs nothing without approval. B-01 covers any tooling it needs.

## 6. Status notes

**Phase 4 (2026-12-11).** The table rows above keep their original text; these notes record what changed.
- **B-04: resolved, as "public".**
  - The owner confirmed from the GitHub page that the repository is public, and approved pushing to it.
  - Both documentation branches and the `design-v2-baseline` tag were pushed on 2026-12-11.
- **TR-15: realized, with low exposure.**
  - The design, the documents and the commit metadata are public.
  - What is exposed, and the recommended protections (GitHub rulesets, a noreply commit email), are in [AI_DEVELOPMENT_SECURITY.md](../06-quality/AI_DEVELOPMENT_SECURITY.md) §7.
  - Owner action: confirm that public visibility is intended (DEC-006 note).
- **TR-19: mitigated.**
  - The root `.gitattributes` (`* text=auto eol=lf`) and `.gitignore` were added on `chore/ai-dev-environment`.
  - `git ls-files --eol` confirms that no stored file changes. The prototype keeps `-text` through `design/.gitattributes`.
- **B-01 and B-02: unchanged.** Phase 4 installed no dependency and downloaded no model. The one connector added, Context7, is a hosted service with nothing installed locally (DEC-011).

## 7. Phase 5 additions (Stage G, 2026-12-11)

The rows in §1 to §5 keep their original text. This section adds the risks, experiments and blockers that the Phase 5 architecture and scope work found. With it, the register holds **23 risks** (TR-01 to TR-23), **14 experiments** (TE-01 to TE-14) and **6 blockers** (B-01 to B-06). How each experiment runs, and everything the other documents expect it to settle, is in [POC_PLAN.md](../05-development/POC_PLAN.md).

### 7.1 New risks

TR-20 to TR-23 are the four risks named in [ARCHITECTURE.md](ARCHITECTURE.md) §13, in that order.

| ID | Risk | Severity | Likelihood | Impact | Evidence | Mitigation | Experiment | Status |
|---|---|---|---|---|---|---|---|---|
| TR-20 | **Export frame transport is too slow.** Frames go from a hidden export window over a `MessagePort` to FFmpeg | High | Possible | Export (Must) is slow or stalls on the minimum tier | A 1080p RGBA frame is 8,294,400 bytes; a 60 s export at 30 fps moves about 14.9 GB (`docs/03-architecture/ARCHITECTURE.md:329`, computed); AA-05 | Back-pressure with a bounded number of frames in flight; WebCodecs measured as the alternative path | TE-11 | Open |
| TR-21 | **The minimum tier's integrated GPU is shared** by preview, export and AI | High | Likely | Preview stutters during an export or an AI task; jobs starve each other | Minimum tier: Intel integrated graphics, no NVIDIA GPU ([TECH_STACK.md](TECH_STACK.md) §1); DD-05 | Job limits per resource class (DD-05); AI on the CPU on the minimum tier ([TECH_STACK.md](TECH_STACK.md) §10); one export at a time | TE-12 | Open |
| TR-22 | **The demo characters have no part images,** so the cut-out pipeline has nothing real to work on | Medium | Certain | The end-to-end scenario and the character experiments cannot run on demo data | The demo art is CSS-drawn (`design/docs/DESIGN_OVERVIEW.md:82`); MR-01, MR-10 | A purpose-made or licensed fixture pack before the proof of concept ([TASKS.md](../05-development/TASKS.md) DEV-002); users supply part PNGs (PQ-07) | — | Mitigation proposed |
| TR-23 | **A renderer crash loses work,** up to one autosave interval | Medium | Possible | Users lose recent edits | The recovery table gives the loss as one autosave interval (`docs/03-architecture/ARCHITECTURE.md:349`) | Autosave and recovery snapshots (PROJ-04); the main process reloads the window and offers recovery | TE-10 | Mitigation proposed |

### 7.2 New experiments

Same columns as §3. "Informs" names assumptions (AA-xx, [ARCHITECTURE.md](ARCHITECTURE.md) §14) where the decision is still to be logged.

| ID | Experiment | Risks | Informs | Needs approval for | Success looks like |
|---|---|---|---|---|---|
| TE-11 | **Export transport, audio sync and colour:** frames from a hidden export window over a `MessagePort` to FFmpeg, compared with WebCodecs; the offline audio mix compared with the live mix; playback sync; colour range and matrix | TR-20, TR-03 | AA-05, AA-06; DEC-021, DEC-022 | Node packages; an FFmpeg build (B-02) | Throughput and back-pressure measured on both tiers; offline mix equals live mix within a tolerance; sound and picture within ±1 frame; colours unchanged |
| TE-12 | **Minimum-hardware baseline:** scrub, playback and export on the minimum laptop while other jobs run; hardware detection compared with the operating system's own tools | TR-21, TR-04 | AA-04, AA-11, AA-12; PQ-15 | Node packages; an FFmpeg build; a Windows minimum-tier machine (B-05) | Measured values that the owner turns into minimum-tier targets (PQ-15); detection matches the operating system's tools |
| TE-13 | **Lip sync:** Rhubarb on the fixture dialogue, mapped to the 7 mouth shapes, compared with hand-labelled cues | — (new gate, MR-05) | LIP-01, LIP-02 gate | Downloading Rhubarb (B-02) | Cues within ±1 frame of the reference for the agreed share (MVP_SCOPE §5) |
| TE-14 | **Preview and export parity:** the same ticks rendered by the preview and by the export window, compared pixel by pixel | TR-03 | AA-13; REQ-07 AC2 | Node packages | Frames equal apart from codec tolerance |

### 7.3 Notes on the original experiments

- **TE-04:** the model named in §3 (Qwen2.5 7B) is no longer the candidate. [TECH_STACK.md](TECH_STACK.md) §6.2 proposes Qwen3.5 4B, compared with other models, and the experiment now also runs on the CPU of the minimum tier (MVP_SCOPE MR-05).
- **B-03: partly resolved.** DQ-03 and DQ-04 were decided as DD-04 and DD-13 (`design/docs/DESIGN_DECISIONS.md`). DQ-01 and DQ-02 (cast and speaker colours) are still open, and the seed fixture still waits for them.
- **All experiments:** the Phase 5 documents assign more questions to TE-01 to TE-10 than the one-line rows in §3 name. [POC_PLAN.md](../05-development/POC_PLAN.md) §4 lists the full scope of each.

### 7.4 New blockers

| ID | Blocker | Blocks | Resolved by |
|---|---|---|---|
| B-05 | No Windows minimum-tier machine (Intel Core i7-1355U class, integrated graphics, 16 GB RAM) is confirmed for the experiments. This Phase 5 session ran on macOS; the machine used for earlier work is not recorded | TE-07, TE-10 (NTFS rename), TE-12, the Windows packaging part of TE-08, and every minimum-tier measurement | Owner confirms a machine and its exact specification |
| B-06 | No recommended-tier machine (NVIDIA, 8 GB VRAM) is confirmed | Every recommended-tier measurement, the GPU paths of TE-04 to TE-07, and the end-to-end scenario, which runs on both tiers | Owner confirms a machine, or decides how the recommended tier is validated |

## 8. Phase 7 evidence (Stage I, 2026-12-12)

The original text above is unchanged. These notes record what the proof of concept found for each risk. All of it ran on one macOS M3 Pro, which is neither tier. Evidence: [poc/EXPERIMENT_REGISTRY.md](../05-development/poc/EXPERIMENT_REGISTRY.md); new findings PF-01 to PF-16: [poc/POC_LIMITATIONS.md](../05-development/poc/POC_LIMITATIONS.md).

| Risk | Phase 7 evidence | Risk now |
|---|---|---|
| TR-02 (note) | TE-02: patch store fast at 10x; Stage G ran one document end to end | Reduced on macOS; React screens untested |
| TR-03 (note) | TE-03, TE-14, Stage G: scrub well under 50 ms; preview and export byte-identical; 40.75 dB or better after encoding | Reduced on macOS; tiers open (B-05, B-06) |
| TR-04 (note) | TE-04 FAILED (51.4 % valid plans against 95 %). Qwen 4B uses 3.15 GB and VoxCPM2 11.7 GB of GPU allocation on 18 GiB | **Realized for the AI Director**; open on tiers |
| TR-05 (note) | TE-05: Khmer and Korean audio produced; nobody has listened; cloning and consent untested | Open |
| TR-06 (note) | TE-06: stdio sidecar supervision passes every check; packaging and Windows untested | Reduced on macOS |
| TR-07 (note) | Stage H security review: no blocker; eight carry-forward findings (PF-01 to PF-08) | Open, with named fixes |
| TR-08 (note) | No LGPL macOS build tested (PF-10); every encode used the GPL development build | **Unchanged**; legal review (PQ-16) |
| TR-12 (note) | TE-03: 0 missing glyphs, Khmer clusters shaped; native review not done | Reduced; review open (D-05) |
| TR-13 (note) | TE-10: 50 of 50 forced kills recovered; Stage G reopen deep-equal; schema gaps PF-11 | Reduced on macOS; NTFS open |
| TR-14 (note) | TE-09 BLOCKED (owner sign-in) | Unchanged |
| TR-18 (note) | Nothing ran on Windows | Unchanged |
| TR-20 (note) | TE-11: 128.5 fps at 1080p to VideoToolbox with four frames in flight; read-back is the bottleneck | Reduced on macOS; minimum tier open |
| TR-21 (note) | TE-12 BLOCKED (B-05) | Unchanged |
| TR-22 (note) | DEV-006 still BLOCKED; Stage G used parent and child layers, not rigging | Unchanged |
| TR-23 (note) | Not tested | Unchanged |

**New risks from Phase 7, kept as PF findings rather than TR rows:**
- tick arithmetic by small models (PF-13);
- the project schema missing camera, pivot, parent and swap fields (PF-11);
- unlicensed background-removal weights;
- Piper's GPL licence;
- Rhubarb's unsigned x86_64 build (PF-09).

## 9. M8 evidence (DEV-082, 2026-12-15)

The text above is unchanged. This note records what the production renderer showed for TR-12 on Windows 11 (`app/e2e/text.e2e.test.ts`; details in [ANIMATION_ENGINE.md](../04-engines/ANIMATION_ENGINE.md) §7).

| Risk | M8 evidence | Risk now |
|---|---|---|
| TR-12 (note) | The fixture pack's Khmer and Korean lines match a reference image of the browser's own rendering on the editor canvas and in an exported frame (TESTED). Two faults were found and fixed: `document.fonts.check()` reported a system font of the same name as loaded, so export drew Korean in a fallback; PixiJS sized lines from a Latin sample and clipped Khmer stacks by 2 px. Not done: the native-reader review (ANIM-05 AC2), macOS, and FFmpeg subtitle burn-in (not in the MVP). A layer's letters outside its font fall back to system fonts | Reduced on Windows; native review open |

**New risk.** With it, the register holds 24 risks (TR-01 to TR-24).

| ID | Risk | Severity | Likelihood | Impact | Evidence | Mitigation | Experiment | Status |
|---|---|---|---|---|---|---|---|---|
| TR-24 | **Letters outside a text layer's font are drawn with a system font,** which differs between computers | Medium | Possible | Mixed-script text (Khmer or Korean in Inter, for example) looks different in another computer's export, or shows missing-glyph boxes | Each text layer has one family (`app/src/shared/schema/project.ts:145`); the stage sets no fallback list | The inspector offers the bundled font for the script it finds; export preflight warns per layer and script (`app/src/shared/export/index.ts`, code `font`). Not done: a bundled fallback list per layer (an owner question in DEV-082) | — | Open |

---

## Change history

| Date | Change |
|---|---|
| 2026-12-11 | Created during the prototype assessment |
| 2026-12-11 | §6 added in Phase 4: B-04 resolved as public; TR-15 realized with low exposure; TR-19 mitigated |
| 2026-12-11 | §7 added in Phase 5, Stage G: risks TR-20 to TR-23, experiments TE-11 to TE-14, blockers B-05 and B-06, and notes on TE-04, B-03 and the scope of the original experiments |
| 2026-12-11 | Phase 5, Stage J: the "planned" marker on DEC-021 and DEC-022 removed; the entries now exist |
| 2026-12-12 | §8 added in Phase 7, Stage I: evidence per risk from the proof of concept |
| 2026-12-15 | §9 added in M8 (DEV-082): TR-12 evidence from the production renderer on Windows |
| 2026-12-15 | §9: TR-24 added (letters outside a layer's font) |
