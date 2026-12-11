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

---

## Change history

| Date | Change |
|---|---|
| 2026-12-11 | Created during the prototype assessment |
| 2026-12-11 | §6 added in Phase 4: B-04 resolved as public; TR-15 realized with low exposure; TR-19 mitigated |
