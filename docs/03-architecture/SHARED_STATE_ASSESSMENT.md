# Shared state assessment

How the prototype holds state today, what the requirements need shared, and what that means for the proposed state design (DEC-002) and demo data (DEC-005). This is assessment input. It does not decide the architecture; both decisions stay PROPOSED.

- **Date:** 2026-12-11 · **Branch:** `docs/prototype-assessment`
- **Sources:** source metrics and scenarios in [PROTOTYPE_VERIFICATION_REPORT.md](../02-design/PROTOTYPE_VERIFICATION_REPORT.md) (V-05, V-06, V-08), [INTERACTION_SPEC.md](../../design/docs/INTERACTION_SPEC.md) §11–14, [MOCK_DATA_SPEC.md](../../design/docs/MOCK_DATA_SPEC.md) §3–4, [PRODUCTION_HANDOFF_REQUIREMENTS.md](../../design/docs/PRODUCTION_HANDOFF_REQUIREMENTS.md) REQ-01.
- **Related:** [DECISION_LOG.md](../08-decisions/DECISION_LOG.md) DEC-002, DEC-005 · [INITIAL_TECHNICAL_RISKS.md](INITIAL_TECHNICAL_RISKS.md)

## 1. Summary

- **Nothing is shared at runtime.** Each of the 16 artboards is one component class with its own state. The only shared code is `WorkflowBar`, which is stateless.
- **The state is large and scattered:** 518 state keys, 901 `setState` calls and 294 top-level constants across the artboards (V-06). The editor alone holds 116 state keys.
- **Persistence is preferences only:** `localStorage` in Home, Welcome and Settings. No other screen saves anything, although 9 artboards say "Saved locally" (CD-18).
- **Background work runs on five independent clocks** with different units, status names and concurrency rules (§6).
- **Undo works in at least five different ways** (§7).
- **The requirements name 14 cross-screen flows; none works in the prototype** (§5).
- **Most duplicated data is consistent:** scenes, subtitles and scene colours match in every copy. Cast colours, speaker colours and task data drift (§4).

## 2. State held per screen

| Screen | State keys | Top-level constants | Persists | Clocks (intervals / timeouts / rAF) | Data it edits |
|---|---|---|---|---|---|
| Home | 20 | 20 | Preferences (`localStorage`) | 0 / 1 / 0 | Project list |
| Welcome | (not counted) | 9 | Preferences (`localStorage`) | 2 / 1 / 0 | Onboarding choices |
| Library | 18 | 28 | — | 0 / 3 / 0 | Assets, motion presets, templates |
| Characters | 32 | 33 | — | 4 / 6 / 0 | Cast: appearance, cutout, rig, poses, expressions, mouths, voice |
| AI Studio | 36 | 22 | — | 3 / 3 / 0 | Script, asset map, scenes, voice settings, plan |
| Storyboard | 15 | 8 | — | 1 / 3 / 0 | Scenes |
| Voice | 67 | 22 | — | 7 / 15 / 0 | Lines, takes, profiles, lexicon, lip-sync edits |
| Editor (Main) | 116 | 49 | — | 1 / 10 / 2 | Layers, tracks, clips, keyframes, range, AI conversation, tasks |
| Audio & Text | 54 | 20 | — | 1 / 5 / 0 | Audio clips, envelope, subtitle cues and tracks |
| Preview | 29 | 6 | — | 1 / 2 / 0 | Review notes |
| Export | 31 | 20 | — | 1 / 2 / 0 | Export settings, jobs |
| Models | 37 | 20 | — | 1 / 7 / 0 | Models, routing, cloud settings, tasks |
| Settings | 19 | 20 | Preferences and shortcuts (`localStorage`) | 0 / 3 / 0 | Preferences, shortcuts |
| Design system | 39 | 11 | — | 0 / 1 / 0 | Specimens only |
| Workflow bar | 0 | 1 | — | 0 / 0 / 0 | — |
| Audit | 5 | 5 | — | 0 / 0 / 0 | Filters only |
| **Total** | **518** | **294** | | **22 / 62 / 2** | |

Counts are regex indicators from V-06. Welcome builds its state differently, so the count reads 0.

## 3. Kinds of state

The prototype mixes five kinds of state in each component. REQ-01 and INTERACTION_SPEC §11 imply they must be separated:

| Kind | Examples in the prototype | Saved in the project file | In undo | Owner (as proposed in DEC-002) |
|---|---|---|---|---|
| Project document | Scenes, cast, layers, tracks, clips, keyframes, lines, takes, cues, review notes, range | Yes | Yes | Renderer project store |
| View state | Selection, playhead, zoom, panel sizes, open tab, workspace | No (layout may persist as a preference) | No | Each screen, or a view store |
| Environment | Hardware, installed models, background tasks, cloud usage | No | No | Main process (task and model services) |
| App preferences | Theme, density, shortcuts, default workspace, undo depth, storage paths | No (app settings) | No | Settings service |
| Session | Toasts, open dialogs, drafts, hover | No | No | Each component |

**Quirk to avoid repeating.** The editor's track collapse (`col`) and tree expansion (`exp`) are view state stored inside document arrays, so undo restores them as a side effect (INTERACTION_SPEC §11).

## 4. Duplicated data and rules

| Item | Copies | Status | Evidence | Proposed source (DEC-005) | Open question |
|---|---|---|---|---|---|
| Scenes | Storyboard `S0`, AI Studio `SC0`, `SCENES` in the editor, Preview and Export | **Consistent** (title, timing, description, background, prompt) | V-08 | Storyboard `S0` with AI Studio's extra fields | — |
| Subtitle cues (EN) | AudioText, editor, Preview `SUBS` | **Consistent** (11 cues) | V-08 | AudioText `SUBS`, `KM`, `KO` | — |
| Scene colours | Editor, Preview `SCOL` | **Consistent** | V-08 | Editor `SCOL` | — |
| Expressions | Characters, editor, Voice `EXPR` | **Consistent** (same 8 in the same order) | V-08 | Characters `EXPR` (has descriptions) | — |
| Cast appearance | Characters `CAST0`, Voice `CAST`, Storyboard `CAST`, AI Studio `CAST`, Preview | **Drift** | V-08; CD-13, CD-15 | Characters `CAST0` | DQ-01 |
| Speaker accent colours | Voice `CAST`, AudioText `WHO_C`, AI Studio `CAST`, Storyboard `WHO_C` | **Drift** (Sophea has 4 values) | V-08; CD-11, CD-12 | Voice `CAST` | DQ-02 |
| Background tasks | Editor `TASKS0`, Models `T0`, Export `J0` | **Drift** (units, statuses, failed progress) | MAIN-09, MOD-01, EXP-02 | Models `T0` (progress 0–1, as REQ-01 specifies) | DQ-03 |
| Templates | Home `TPL`, Library `TPL0` | 11 in both; Home's copy says 10 | CD-16 | Library `TPL0` | — |
| Toast timing (a rule, not data) | 14 implementations | **Drift** (9 timing sets) | Verification report §9 | — | DQ-05 |
| Undo depth (a rule) | Editor 100, Settings default 200 | **Drift** | CD-14 | — | DQ-04 |
| Shortcuts (a rule) | Editor `SK`/`KMAP`, Settings `KS` | Drift (documented as H02) | Not re-run | One registry (REQ-04) | — |
| Preview quality options (a rule) | Preview, editor `QFPS` | **Drift** | CD-17 | — | — |
| Default workspaces (a rule) | Settings options, editor `WS` | **Drift** | CD-10 | — | DQ-06 |

## 5. Cross-screen flows the requirements need

| # | Flow | Requirement | In the prototype | Evidence |
|---|---|---|---|---|
| 1 | Editor in/out range → Export | REQ-02 | Not passed; Export accepts only a preview-size prop | EXP-01 |
| 2 | Layer order ↔ track order | REQ-03 | Two separate orders | MAIN-03 |
| 3 | Tasks shown identically in the editor popover, Task center and Export Manager | REQ-01 criterion 3 | Three copies that differ | MAIN-09, MOD-01, EXP-02 |
| 4 | Approved voice clips → the editor's voiceover track | REQ-01, REQ-09 | A plain link; no data (H07) | SCR-07 |
| 5 | Character readiness and "Add to scene" → the editor | REQ-01 | Never received; not gated (H21) | SCR-04 |
| 6 | Library assets → the editor's asset panel | REQ-01 | A flag and a "(simulated)" toast | SCR-03 |
| 7 | Settings shortcuts → the editor | REQ-04 | Never read (H02) | SCR-13 |
| 8 | Settings preferences (theme, undo depth, default workspace) → every screen | REQ-01 | Never read | CD-10, CD-14 |
| 9 | Welcome choices → Settings and Models | REQ-01 | Never read | SCR-02 |
| 10 | Review notes → editor timeline markers | REQ-01 (H04) | Preview only | SCR-10 |
| 11 | Titles from Audio & Text → the editor's text track | REQ-01 | A "(simulated)" toast | SCR-09 |
| 12 | Scene edits in Storyboard ↔ AI Studio ↔ editor ↔ Preview ↔ Export | REQ-01 | Five copies with equal values, never synchronised | V-08 |
| 13 | Subtitle edits ↔ editor and Preview captions | REQ-01 | Three equal copies, never synchronised | V-08 |
| 14 | Opening a project from Home → every screen | REQ-10 | Every screen loads its built-in demo | SCR-01 |

## 6. Background work

Five screens run their own job simulation. Two more (AI Studio generation and the Audio & Text AI actions) use one-off timers.

| Screen | Jobs | Clock | Concurrency | Progress units | Statuses | Evidence |
|---|---|---|---|---|---|---|
| Editor | Mixed demo tasks | 1,000 ms interval | 2 GPU tasks | 0–100 | `run`, `queue`, `fail`, `done` | MAIN-09 |
| Models | Mixed demo tasks | 400 ms interval | GPU limit 2 | 0–1 | `run`, `queued`, `failed`, `done` | MOD-01 |
| Export | Export jobs | 300 ms interval | 1 job at a time | 0–1 | `run`, `queued`, `paused`, `failed`, `canceled`, `done` (REQ-01 spells it `cancelled`) | EXP-02; source |
| Voice | Line generation | 200 ms interval | 2 lines | % per line | `queue`, `run`, then `gen` | VOI-01 |
| Characters | Cutout, auto-rig | 110 ms intervals | One per action | % | `queue`, `run`, `done`, `low`, `fail` | INTERACTION_SPEC §5.2 |
| AI Studio | Scene and project generation | Timers (80 ms for project generation) | One | % | Paused, failed, retried, canceled | SCR-05 |
| Audio & Text | Auto-subtitles, translation, beats | One-off timers (1.3 s, 1.2 s, 900 ms) | One | — | — | INTERACTION_SPEC §8 |

**Implication.** The task service in REQ-01 must cover at least these seven job kinds, not only the three task views REQ-01 names. REQ-08 already says every AI job goes through it. REQ-01 also says Export jobs obey the same GPU limit (2 by default), so the prototype's one-at-a-time export queue is a prototype behaviour, not a rule to keep.

## 7. Undo today

| Screen | Mechanism | Depth | Evidence |
|---|---|---|---|
| Editor | Real undo/redo stacks of document snapshots; named steps; 1.5 s merge | 100 | MAIN-07; INTERACTION_SPEC §11 |
| Storyboard | Undo history | 50 | SCREEN_INVENTORY |
| Characters | Brush stroke stacks, plus a one-level snapshot of the whole cast through the toast | Unbounded brush; 1 level otherwise | INTERACTION_SPEC §11 |
| Voice, Library, AI Studio | Undo closures behind toasts | 1 level | INTERACTION_SPEC §11; SCREEN_INVENTORY |
| Audio & Text | A snapshot valid only while the toast shows | 1 level | INTERACTION_SPEC §11 |
| Preview, Export, Settings, Home, Models | Toast Undo for specific actions | 1 level | INTERACTION_SPEC §11 |

A toast's Undo in the editor reverts the newest step rather than the announced one (CD-05). In Audio & Text, Undo restores whole arrays, reverting later edits that had no undo of their own (INTERACTION_SPEC §8 production note).

## 8. Implications for DEC-002 and DEC-005

Assessment input only; neither decision is accepted by this document.

1. **The split in §3 holds.** Every prototype screen mixes document, view and environment state; the production store must separate them as DEC-002 proposes.
2. **The task service scope grows** from three views to at least seven job kinds (§6). Its contract needs one status set (DQ-03) and progress as 0–1.
3. **The undo design must cover every editor screen**, with Undo bound to a command ID (REQ-06), and one depth rule (DQ-04).
4. **A settings service is missing entirely** (CMP-69). Without it, 3 of the 14 flows in §5 cannot work.
5. **DEC-005's canonical sources are confirmed** for scenes, subtitles, scene colours, expressions and tasks (Models `T0` already uses 0–1). They stay open for cast and speaker colours (DQ-01, DQ-02). Its reason for choosing Voice `CAST` needs correcting (PA-02).
6. **Additions to the state proof of concept (TE-02):** measure edit and undo latency with all seven job kinds pushing progress, and test autosave while jobs run.

---

## Change history

| Date | Change |
|---|---|
| 2026-12-11 | Created during the prototype assessment |
