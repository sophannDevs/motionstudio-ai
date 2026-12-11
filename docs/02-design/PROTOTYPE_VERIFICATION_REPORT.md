# Prototype verification report

What was run against the approved v2 prototype during the prototype assessment, what each check found, and what was not verified. The other assessment documents cite this report for their evidence.

- **Date:** 2026-12-11 · **Branch:** `docs/prototype-assessment` · **Performed by:** Claude Code (AI assistant)
- **Scope:** the 16 artboards in `design/prototype/project/`, the design package around them (`design/docs`, `design/audit`, `design/assets`, `design/screenshots`) and its tools.
- **Rules followed:** read-only. No prototype file was changed, nothing was installed, no AI model was downloaded, no network service was used. Every check ran on this machine with tools already present.
- **Related:** [PROTOTYPE_ASSESSMENT.md](PROTOTYPE_ASSESSMENT.md) (summary) · [SCREEN_ASSESSMENT.md](SCREEN_ASSESSMENT.md) · [DESIGN_GAP_ANALYSIS.md](DESIGN_GAP_ANALYSIS.md)

---

## 1. Summary

| # | Check | Tool | Result |
|---|---|---|---|
| V-01 | Package integrity | `design/tools/verify/verify_package.py --no-write` | 13 of 13 checks pass; prototype byte-identical to v2 |
| V-02 | Logic pass over every handler | `design/tools/verify/harness.js` | 16 artboards, 761 handlers, 2,617 runs, 0 errors, 0 binding issues |
| V-03 | Render pass | `design/tools/preview/capture.js` on a copy of `design/` | 77 of 77 screenshots rendered, 0 runtime errors, 0 missing click targets |
| V-04 | Screenshot reproducibility | Pixel comparison (assessment script) | 74 of 77 byte-identical with the committed screenshots; 3 differ in under 0.1 % of pixels |
| V-05 | Behaviour scenarios | Scenario script (assessment script) | 19 scenarios: 16 PASS, 1 FAIL, 2 INFO (§7) |
| V-06 | Static source metrics | Metrics script (assessment script) | 7,137 lines, 1,285 KB; no `fetch`, `innerHTML` or `eval` (§8) |
| V-07 | Audit claims | `design/audit/findings.json`, `design/assets/mock-data/Audit.json` | 189 findings (8/42/99/40) confirmed; 184 F / 5 P on the board, 176 F / 13 P in the package (§9) |
| V-08 | Data drift between artboards | Data comparison (assessment script) | 6 duplicated data sets consistent, 3 with drift, 1 new drift copy (§10) |

**Confirmed defects:** 18 (§11). **Behaviour not verified:** 11 items (§12).

"Assessment script" means a short Node script written for this assessment and run outside the repository. The scripts are not committed (see §13).

---

## 2. Environment

| Item | Value |
|---|---|
| OS | Windows 11 Pro 10.0.26300 |
| Node.js | v24.22.1 (used by the design tools; no npm packages) |
| Python | 3.12.10 (used by the design tools; standard library only) |
| Browser | Locally installed Google Chrome, headless, driven by `capture.js` over the DevTools protocol |
| Runtime used for renders | `design/tools/preview/dc-lite.js`, an unofficial stand-in for the Claude Design runtime |

The published canvas (the approved reference) needs sign-in and was **not** opened. All renders come from the local runtime (risk TR-14 in [INITIAL_TECHNICAL_RISKS.md](../03-architecture/INITIAL_TECHNICAL_RISKS.md)).

---

## 3. V-01 · Package integrity

`python design/tools/verify/verify_package.py --no-write` passed all 13 checks before and after the assessment. Its first check compares the prototype with the SHA-256 list of the published v2, so this also confirms that **no prototype file changed**.

---

## 4. V-02 · Logic pass

`node design/tools/verify/harness.js design/prototype/project` mounts each artboard's component in a Node `vm` context, renders its template values and fires every handler it finds. It writes nothing.

| Artboard | Handlers | Runs | Errors | Binding issues |
|---|---|---|---|---|
| AIStudio | 17 | 41 | 0 | 0 |
| AudioText | 75 | 187 | 0 | 0 |
| Audit | 12 | 12 | 0 | 0 |
| Characters | 24 | 224 | 0 | 0 |
| DesignSystem | 9 | 81 | 0 | 0 |
| Export | 39 | 73 | 0 | 0 |
| Home | 27 | 132 | 0 | 0 |
| Library | 38 | 92 | 0 | 0 |
| Main | 270 | 849 | 0 | 0 |
| Models | 34 | 65 | 0 | 0 |
| Preview | 37 | 37 | 0 | 0 |
| Settings | 17 | 21 | 0 | 0 |
| Storyboard | 62 | 62 | 0 | 0 |
| Voice | 96 | 721 | 0 | 0 |
| Welcome | 4 | 20 | 0 | 0 |
| WorkflowBar | 0 | 0 | 0 | 0 |
| **Total** | **761** | **2,617** | **0** | **0** |

**What this shows:** no handler throws, and every template binding resolves. **What it does not show:** that a handler does the *right* thing. V-05 checks selected behaviour.

---

## 5. V-03 · Render pass

`capture.js` rendered the 77 screenshot states listed in `design/screenshots/manifest.json` in headless Chrome. It ran on a copy of `design/` outside the repository, because the script writes its output into `screenshots/`.

| Artboard | States | Artboard | States |
|---|---|---|---|
| Home | 6 | AudioText | 4 |
| Welcome | 4 | Preview | 4 |
| Library | 5 | Export | 4 |
| Characters | 7 | Models | 5 |
| AIStudio | 4 | Settings | 6 |
| Storyboard | 3 | DesignSystem | 5 |
| Voice | 6 | WorkflowBar | 3 |
| Main | 8 | Audit | 3 |

Every state mounted, with 0 runtime errors and 0 missing click targets (the log's `WARN` count was 0).

---

## 6. V-04 · Screenshot reproducibility

The 77 fresh renders were compared with the committed `design/screenshots/` with a per-channel tolerance of 8/255.

| Result | Count |
|---|---|
| Byte-identical | 74 |
| Pixel-different, under 0.1 % of pixels | 3: `1440x900/07-voice.png` (0.021 %), `1280x720/09-audiotext.png` (0 % above tolerance), `1440x900/settings-shortcuts.png` (0 % above tolerance) |
| Pixel-different, 0.1 % or more | 0 |

The committed screenshots still match what the current source renders, so they are a reliable visual baseline for the rebuild. The three small differences are encoder and antialiasing noise. This says nothing about parity with the *published* canvas, which was not opened.

---

## 7. V-05 · Behaviour scenarios

The scenario script loads an artboard's component class in a Node `vm` context with a minimal stand-in for the `DCLogic` base class. Timers are recorded rather than run, so the script can step them. It then calls the component's own methods and handlers and inspects `state`.

**How to read the result.** Each row states a claim about the prototype. PASS means the claim holds. Several claims *describe a known gap*, so PASS there confirms the gap. FAIL means the prototype does not meet the documented rule. INFO records a fact with no pass condition.

| ID | Claim | Result | Evidence | Related |
|---|---|---|---|---|
| MAIN-01 | The editor seeds 13 layers, 13 tracks and 59 clips | PASS | layers 13, tracks 13, clips 59, range null | MOCK_DATA_SPEC |
| MAIN-02 | I / O set an in/out range that is undoable document state | PASS | after I at 12 s and O at 36 s: `{i:12,o:36}`; undo: `{i:12,o:60}`; redo, then Alt+X: `null` | E18 |
| EXP-01 | Export cannot receive the editor range | PASS | Export declares only the `$preview` prop; initial scope `"all"`; custom-range fields start at the constants `00:12`–`00:36` | E18, REQ-02 |
| MAIN-03 | Reordering layers does not reorder timeline tracks | PASS | Moving Mia above Alex changes the layer order; the track order (Camera › Titles › … › SFX) is unchanged | E19, REQ-03 |
| MAIN-03b | Is there a track-reorder method? | INFO | Track methods: `trackOf`, `mkTrack`, `setTrack`, `addTrack`, `removeTrack`, `trackOk`. None reorders tracks | E19 |
| MAIN-04 | Keyframes interpolate with the left key's ease and clamp outside | PASS | Alex `x`: 24 s = 11 (ease-in-out), 27 s = 22; value at 25.5 s = 16.5; before the first key = 11 | REQ-07 |
| MAIN-04b | A Hold key keeps its value until the next key | PASS | value at 25.5 s = 11 | REQ-07 |
| MAIN-05 | Split at the playhead adds one clip; undo restores it | PASS | "Wide shot" (0 + 12 s) split at 6 s: 59 → 60 → undo → 59 | — |
| MAIN-06 | K adds a keyframe, L toggles loop, J does nothing | PASS | K: Alex keys 2 → 7; J: document unchanged; L: loop true → false | E45, REQ-04 |
| MAIN-06b | Single-key shortcuts are ignored while typing | PASS | K with an INPUT target leaves the document unchanged | — |
| MAIN-07 | Undo history is capped at 100 entries | PASS | after 120 distinct edits: history 100, redo 0 | PA-01 |
| MAIN-08 | Editor toasts follow the documented durations (5 s with an action, 2.6 s without) | **FAIL** | info 3,400 ms, with Undo 6,000 ms, error 7,000 ms | X24, H05, REQ-06 |
| MAIN-08b | A toast's Undo reverts the newest history entry, not the action it announced | PASS | Split (toast with Undo), then Set in point. The split toast's Undo removed the in point; the split stayed | H18, REQ-06 |
| MAIN-09 | Editor tasks: progress 0–100, statuses run/queue/fail, 1 s tick | PASS | seed `t1:run:42 … t5:fail:0 t6:fail:0 …`; after 5 ticks `t1:48 t2:84`; 2 GPU tasks running | X07, H10 |
| MOD-01 | Models tasks: progress 0–1, statuses run/queued/failed, failed at 0.4 and 0.76 | PASS | seed `t1:run:0.42 … t5:failed:0.4 t6:failed:0.76 …`; GPU limit 2; 400 ms interval; opens on tab `models` | X07, H10 |
| EXP-02 | The Export queue runs one job at a time | PASS | 300 ms interval; running sequence job 1 → job 2; at most 1 running at once | X07, REQ-01 AC3 |
| EXP-03 | Export has no root key handler and no Esc handling | PASS | the only key-related template value is `tabKey` | X27, REQ-12 |
| VOI-01 | Voice generation runs at most 2 lines at once | PASS | 200 ms interval; "Generate missing/changed" queues 3 lines; at most 2 in `run` at once | REQ-09 |
| NAV-01 | Every screen opens on a fixed default tab | INFO | Models `models`, Voice `conv`, Library `assets`, Export `dialog`, Characters `overview`, AudioText `subs`, Preview `notes`, Settings `general`, Home `home` | X01, C06, REQ-05 |

**Correction made during the assessment.** The first versions of EXP-02, MOD-01 and MAIN-09 recorded PASS without testing their full claim. They were rewritten to compute concurrency, units and statuses, and all 19 were re-run. The table shows the re-run.

**Limits.** The scenarios call component methods directly. They do not exercise the DOM, pointer gestures, focus or real timing (see §12).

---

## 8. V-06 · Static source metrics

Regex counts over each `.dc.html` file. They are indicators, not exact parses (for example, the state-key count for Welcome reads 0 because its state is built differently).

| Artboard | Lines | KB | State keys | `setState` calls | Template handlers | Timeouts / intervals / rAF | `.btn` height (px) | Header height (px) |
|---|---|---|---|---|---|---|---|---|
| AIStudio | 535 | 77 | 36 | 69 | 72 | 3 / 3 / 0 | 30 | — |
| AudioText | 627 | 113 | 54 | 69 | 108 | 5 / 1 / 0 | 28 | — |
| Audit | 106 | 64 | 5 | 6 | 6 | 0 / 0 / 0 | — | — |
| Characters | 921 | 145 | 32 | 80 | 127 | 6 / 4 / 0 | 28 | 47 |
| DesignSystem | 314 | 63 | 39 | 57 | 70 | 1 / 0 / 0 | 28 | 47 |
| Export | 374 | 61 | 31 | 51 | 41 | 2 / 1 / 0 | 30 | 48 |
| Home | 459 | 66 | 20 | 37 | 72 | 1 / 0 / 0 | 30 | — |
| Library | 384 | 74 | 18 | 63 | 46 | 3 / 0 / 0 | 28 | 47 |
| Main | 1,345 | 259 | 116 | 218 | 229 | 10 / 1 / 2 | 26 | 40 |
| Models | 363 | 70 | 37 | 54 | 45 | 7 / 1 / 0 | 28 | 48 |
| Preview | 191 | 30 | 29 | 36 | 28 | 2 / 1 / 0 | 30 | 47 |
| Settings | 334 | 60 | 19 | 39 | 45 | 3 / 0 / 0 | 28 | 47 |
| Storyboard | 236 | 37 | 15 | 32 | 36 | 3 / 1 / 0 | 28 | 47 |
| Voice | 689 | 130 | 67 | 76 | 129 | 15 / 7 / 0 | 28 | 48 |
| Welcome | 214 | 31 | (0) | 14 | 11 | 1 / 2 / 0 | 34 | — |
| WorkflowBar | 45 | 5 | 0 | 0 | 0 | 0 / 0 / 0 | — | — |
| **Total** | **7,137** | **1,285** | **518** | **901** | **1,065** | **62 / 22 / 2** | | |

Security-relevant counts (all 16 files):

| API or pattern | Files using it |
|---|---|
| `fetch`, `XMLHttpRequest`, `WebSocket` | 0 |
| `innerHTML` | 0 |
| `eval` / `new Function` | 0 |
| `localStorage` | 3: Home, Settings, Welcome |
| `FileReader` | 3: AIStudio, AudioText, Settings |
| Object URLs | 6: AudioText, Characters, Library, Main, Settings, Voice |
| Blob downloads | 3: AudioText, Main, Settings |
| Google Fonts stylesheet | 16 of 16 |

`.btn` heights of 30 and 34 px and header heights of 40, 47 and 48 px confirm X26, S38 and X23 (partly fixed).

---

## 9. V-07 · Audit claims

| Claim | Source checked | Result |
|---|---|---|
| 189 findings: 8 Critical, 42 High, 99 Medium, 40 Low | `findings.json` (189 rows) and the Audit board data `F` (189 rows) | **Confirmed** in both |
| 184 fixed, 5 partly fixed | Audit board `F` statuses: F 184, P 5 (E18, E19, E45, X01, X24) | **Confirmed** for the board (status at v2 publication) |
| Current package status | `findings.json`: Fixed 176, Partly fixed 13 (C 8/0, H 38/4, M 92/7, L 38/2) | **Confirmed**: 8 findings were downgraded during the handoff (X07, X23, X26, X27, S10, S38, C06, C48) |

Focus areas named for this assessment:

| Focus | Finding | Status in the package | Evidence in this stage | Verdict |
|---|---|---|---|---|
| In/out range → Export | E18 | Partly fixed | MAIN-02 (range is real and undoable), EXP-01 (Export cannot receive it) | Gap confirmed |
| Layer and track order | E19 | Partly fixed | MAIN-03, MAIN-03b (two orders; no track reorder) | Gap confirmed |
| J/K/L | E45 | Partly fixed | MAIN-06 (J inert, K adds a key, L toggles loop) | Gap confirmed |
| Tab deep links | X01, C06 | Partly fixed | NAV-01 (fixed default tabs); links are bare file names (INTERACTION_SPEC §13.4) | Gap confirmed |
| Shared notifications | X24, H05, H18 | Partly fixed | MAIN-08 (FAIL), MAIN-08b; 14 toast implementations with 9 different timing sets (table below) | Gap confirmed |

Toast implementations, read from the source:

| Artboard | Function | Without action | With action | Matches the documented 2.6 s / 5 s |
|---|---|---|---|---|
| Main | `toast` (`:816`) | 3.4 s (errors 7 s) | 6 s | No |
| Home | `toast` (`:345`) | 4 s | 4 s (10 s for delete) | No |
| Welcome | `toast` (`:169`) | 3.5 s | — | No |
| Library | `toast` (`:245`) | 3.5 s | 6.5 s | No |
| Characters | `toast` (`:631`) | 3.2 s | 6.5 s | No |
| AIStudio | `toast` (`:384`) | 3.5 s | 6 s | No |
| Storyboard | `flash` (`:162`) | 5 s | 5 s | No |
| Voice | `toast` (`:419`) | 4 s | 7 s | No |
| AudioText | `toast` (`:371`) | 3.5 s | 6.5 s | No |
| Export | `toast` (`:243`) | 3.5 s | 6 s | No |
| Models | `toast` (`:244`) | 3.5 s | 6 s | No |
| Preview | `toast` (`:136`) | 2.6 s | 5 s | Yes |
| Settings | `toast` (`:192`) | 2.6 s | 5 s | Yes |
| DesignSystem | `toast` (`:249`) | 2.6 s | 5 s | Yes |

The other 8 downgraded findings: X07 is confirmed by MAIN-09, MOD-01 and EXP-02; X27 by EXP-03; X26, S38 and X23 by the metrics in §8; C06 by NAV-01 (Characters opens on Overview). S10 is consistent with the source: WorkflowBar has 0 handlers (V-02), so its links cannot call AI Studio's leave guard. C48 was not re-checked.

---

## 10. V-08 · Data drift between artboards

The design package's extracted demo data (`design/assets/mock-data/*.json`) was searched for constants that more than one artboard defines. 18 constant names appear in more than one file. Where the copies hold the same kind of data, their values were compared:

| Data | Copies | Result |
|---|---|---|
| Subtitle cues `SUBS` | AudioText, Main, Preview | Identical (11 cues) |
| Scene timings `SCENES` | Export, Main, Preview | Identical (5 scenes, 0–60 s) |
| Scene details | Storyboard `S0`, AIStudio `SC0`, `SCENES` | Title, timing, description, background and prompt identical for all 5 scenes |
| Scene colours `SCOL` | Main, Preview | Identical |
| Expressions `EXPR` | Characters, Main, Voice | Same 8 names in the same order (Characters adds descriptions) |
| Languages `LANGS`; project name `KAFKA` | Voice, Welcome; Export, Models | Same values in different shapes |
| Speaker colours `WHO_C` | AudioText, Storyboard | **Drift:** Sophea `#F0A6CA` vs `#7EE2A8`; Storyboard adds Robo Guide `#B9B0FA` (PA-02) |
| Cast appearance `CAST` | AIStudio, Storyboard, Voice (+ Characters `CAST0`) | **Drift:** skin and shirt colours differ for Teacher Kim, Sophea and Robo Guide (INIT-06) |
| Background tasks | Main `TASKS0`, Models `T0`, Export `J0` | **Drift:** units, status names and failed progress differ (MAIN-09, MOD-01, EXP-02) |

The other matching names hold unrelated data (for example `IC` is an icon set in each file, and `J0` is export jobs in Export but something else in Characters). Per-screen behaviour that differs is not data drift, but it is listed in [SHARED_STATE_ASSESSMENT.md](../03-architecture/SHARED_STATE_ASSESSMENT.md) §4: toast durations, undo depth, task schedulers.

**Storyboard's colours, resolved.** INIT-06 asked whether Storyboard's `CAST` colours are only thumbnail tints. They are not: `CAST` (`Storyboard.dc.html:154`) draws the character figures in the scene cards (`:185`), and `WHO_C` (`:157`) colours the speaker names in the dialogue rows (`:204`).

---

## 11. Confirmed defects

Defects are inconsistencies or behaviour that contradicts the handoff documents, re-confirmed in this stage by running code or reading source. Simulated features are not counted here; they are expected in a prototype.

| ID | Defect | Finding | How confirmed | Requirement |
|---|---|---|---|---|
| CD-01 | The editor's in/out range never reaches Export | E18 | MAIN-02, EXP-01 | REQ-02 |
| CD-02 | Layer order and track order are separate; tracks cannot be reordered | E19 | MAIN-03, MAIN-03b | REQ-03 |
| CD-03 | No J/K/L shuttle; J is unbound | E45 | MAIN-06 | REQ-04 |
| CD-04 | Toast durations differ by screen and from the documented rule in 11 of 14 implementations | X24, H05 | MAIN-08; source table (§9) | REQ-06 |
| CD-05 | A toast's Undo undoes the newest edit, not the one it announced | H18 | MAIN-08b | REQ-06 |
| CD-06 | The three task lists differ in units, status names and concurrency | X07, H10 | MAIN-09, MOD-01, EXP-02 | REQ-01 |
| CD-07 | The Export dialog has no Esc handling or focus trap | X27 | EXP-03 | REQ-12 |
| CD-08 | Links cannot open a specific tab; every screen starts on its default tab | X01, C06 | NAV-01 | REQ-05 |
| CD-09 | Buttons and headers use sizes outside the documented scale | X26, S38, X23 | Metrics (§8) | REQ-12 |
| CD-10 | Settings offers a default workspace ("Subtitles") the editor does not have | H03 | `Settings.dc.html:225` | REQ-12 |
| CD-11 | Speaker accent colours differ between AudioText, Voice and AIStudio | H14 | Data comparison (§10); `Voice.dc.html:348`, `AudioText.dc.html:304` | REQ-12 |
| CD-12 | A fourth speaker-colour copy (Storyboard `WHO_C`) disagrees again | **PA-02 (new)** | `Storyboard.dc.html:157`, `:204` | REQ-12 |
| CD-13 | Cast appearance colours differ for Teacher Kim, Sophea and Robo Guide | INIT-06 | Data comparison (§10) | REQ-12 |
| CD-14 | The Settings undo-history default (200, range 50–500) exceeds the editor's fixed cap of 100 | **PA-01 (new)** | `Settings.dc.html:169`, `:231`; `Main.dc.html:821`; MAIN-07 | REQ-01, REQ-06 |
| CD-15 | Preview draws Alex and Mia with different skin colours from every other screen | H01 | `Preview.dc.html:143` holds `#F2C9A5` and `#C98E6B` | REQ-12 |
| CD-16 | Home says "10 templates"; both template lists hold 11 | H06 | `Home.dc.html:192`, `:422`; Home `TPL` and Library `TPL0` have 11 entries | REQ-12 |
| CD-17 | Preview offers Full / Half / Proxy quality; the editor offers Full / Half / Quarter / Proxy | H19 | `Preview.dc.html:91`; `Main.dc.html:782` (`QFPS`) | REQ-12 |
| CD-18 | "Saved locally" is shown on screens that store nothing | H09 | The phrase appears in 9 artboards; only Home, Settings and Welcome use `localStorage`, and none of the 9 does (V-06) | REQ-10 |

---

## 12. Not verified

| ID | Behaviour | Why not verified | How to verify |
|---|---|---|---|
| NV-01 | Parity of the local renders with the published canvas | Needs sign-in; not opened | Hands-on walkthrough (experiment TE-09) |
| NV-02 | Pointer gestures: drag, marquee, resize, scrub, brush strokes | The harness and scenarios call handlers, not pointer sequences | Hands-on, or scripted pointer input once Playwright is approved |
| NV-03 | Focus order, focus return and screen-reader output | Only static role/ARIA counts were taken | Hands-on keyboard pass; accessibility tooling later |
| NV-04 | Real file inputs: media import, SRT/VTT import, clone reference duration | Need real files and a user gesture | Hands-on with sample files |
| NV-05 | Audio playback (imported files in Library and AudioText) | Headless run without audio | Hands-on |
| NV-06 | Playback smoothness and frame timing (rAF in the editor, 50 ms clocks elsewhere) | Not measured | Hands-on; performance profiling |
| NV-07 | `localStorage` persistence across reloads (Home, Welcome, Settings) | Not exercised | Hands-on reload test |
| NV-08 | Home Help dialog: initial focus and backdrop click | The interaction spec itself marks these "not verified" | Hands-on |
| NV-09 | Storyboard range select and keyboard reorder | The screen inventory marks these "not verified" | Hands-on |
| NV-10 | Non-default states at 1280×720 | Only default states are captured at that size | Capture additional states |
| NV-11 | 12 handoff discrepancies not re-checked: H02, H04, H07, H08, H11, H12, H13, H15, H16, H17, H20, H21 | Documented with line references in the package; not re-run in this stage (the other 9 were re-confirmed, §11) | Re-check when each requirement is built |

---

## 13. How to reproduce

The package's own tools reproduce V-01 to V-03:

```
python design/tools/verify/verify_package.py --no-write
node design/tools/verify/harness.js design/prototype/project
node design/tools/preview/capture.js     # run on a copy: it writes into screenshots/
```

V-04 to V-08 used four assessment scripts (scenarios, metrics, screenshot comparison, data comparison). They need no dependencies and only read the design package. They are not in the repository, because this stage adds documentation only. If you want them kept as regression checks, they can be added under a tools folder outside `design/` (for example `tools/assessment/`) in a later commit, with your approval.

---

## Change history

| Date | Change |
|---|---|
| 2026-12-11 | Created during the prototype assessment |
