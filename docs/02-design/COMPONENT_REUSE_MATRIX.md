# Component reuse matrix

What the production app can take from each prototype component: its design and behaviour, its logic, or nothing. One row per component, covering the 37 groups in [COMPONENT_INVENTORY.md](../../design/docs/COMPONENT_INVENTORY.md), the composites named in the design system's component map, the logic modules worth porting, and the services the prototype lacks.

- **Date:** 2026-12-11 · **Branch:** `docs/prototype-assessment`
- **Related:** [SCREEN_ASSESSMENT.md](SCREEN_ASSESSMENT.md) · [PROTOTYPE_VERIFICATION_REPORT.md](PROTOTYPE_VERIFICATION_REPORT.md) · [SHARED_STATE_ASSESSMENT.md](../03-architecture/SHARED_STATE_ASSESSMENT.md) · [INITIAL_TECHNICAL_RISKS.md](../03-architecture/INITIAL_TECHNICAL_RISKS.md)

## 1. What "reuse" can mean here

No prototype file can be copied into the app:
- The artboards are Claude Design `.dc.html` files: an HTML template with `{{holes}}`, `sc-if` and `sc-for`, plus a `class Component extends DCLogic`. They run on a design-tool runtime (`support.js`) that is not exportable ([DC_HTML_FORMAT_NOTES.md](../../design/docs/reference/DC_HTML_FORMAT_NOTES.md)).
- There is no shared code except `WorkflowBar`. Every other component is re-implemented in each file, with inline styles and shared class names (`.btn .pri .ib .inp …`).
- CLAUDE.md forbids editing `design/prototype/`.

So every row is built anew in React and TypeScript. The classification says **how much of the prototype carries over**:

| Class | Meaning |
|---|---|
| REUSE | Design and behaviour carry over unchanged. For logic, the algorithm is ported as-is, with the prototype's behaviour as its test |
| REFACTOR | Carries over with named changes (a gap to close, a shared source, an accessibility fix) |
| REBUILD | Built from the requirement; the prototype implementation is not a useful basis (usually because it is simulated) |
| REMOVE | Prototype-only; must not reach the product |
| NOT IMPLEMENTED | Needed by a requirement; nothing in the prototype to start from |
| NEEDS VALIDATION | The approach depends on a technical experiment |

**Complexity:** S small, M medium, L large, XL very large (relative effort, not a schedule).

**Phase:** the build stage, following the requirement order in CLAUDE.md.

| Stage | Requirements |
|---|---|
| B1 | REQ-01 shared state (with the State Lab, DEC-003) |
| B2 | REQ-10 persistence |
| B3 | REQ-07 animation engine |
| B4 | REQ-12, REQ-06, REQ-05, REQ-04 (components, notifications, routing, shortcuts) |
| B5 | REQ-03 one ordering model |
| B6 | REQ-11 rendering and export |
| B7 | REQ-02 range reaches Export |
| B8 | REQ-08 local AI |
| B9 | REQ-09 voice and lip sync |
| PoC | Technical proof of concept, before the architecture is final |

Basic controls are needed from B1, because the State Lab panels use them. They are completed and checked against the screenshots in B4 (REQ-12).

## 2. Summary

| Class | Interface (§3) | Composites (§4) | Logic and services (§5) | Total |
|---|---|---|---|---|
| REUSE | 17 | 1 | 3 | 21 |
| REFACTOR | 12 | 5 | 11 | 28 |
| REBUILD | 7 | 1 | 4 | 12 |
| REMOVE | 0 | 0 | 5 | 5 |
| NOT IMPLEMENTED | 0 | 0 | 7 | 7 |
| NEEDS VALIDATION | 1 | 1 | 0 | 2 |
| **Total** | **37** | **8** | **30** | **75** |

Most interface components carry over as design (REUSE or REFACTOR: 29 of 37). The heavy work is elsewhere: the 7 interface rebuilds (toast, dialog, file picker, timeline, character figure, waveform, meters), the 7 services the prototype lacks (persistence, rendering, audio, routing), and the stage canvas, whose approach depends on an experiment.

## 3. Interface components (COMPONENT_INVENTORY §1–37)

| ID | Component | Source | Prototype behaviour | Class | Reason | Dependencies | Risks | Cx | Phase |
|---|---|---|---|---|---|---|---|---|---|
| CMP-01 | WorkflowBar | `WorkflowBar:16–40` | Stateless; `step` and `showNext` props; ✓ marks by position | REFACTOR | The only shared code. Needs router links, real step completion, a step for Audio & Text, and the leave guard (S10) | CMP-63, CMP-64 | Low | S | B4 |
| CMP-02 | App header | `Storyboard:~30`, `Main:~51` | Re-implemented per screen; heights 40, 47 and 48 px (X23) | REFACTOR | One header with variants | CMP-03, CMP-04, tokens | Visual regressions | S | B1, B4 |
| CMP-03 | Project chip | `Main:~77` | Shows "Saved locally" although nothing is saved (H09) | REFACTOR | Bind to the real save state | CMP-66 | Low | S | B2 |
| CMP-04 | Simulated pill | `Voice:~44`, `DS:~157` | Marks simulated features | REUSE | Still needed while demo services are simulated (DEC-002) | Tokens | Must be removed feature by feature as each becomes real | S | B1 |
| CMP-05 | Toast and provider | 14 implementations (verification report §9) | Durations differ by screen; Undo pops the newest edit (H18) | REBUILD | REQ-06: one service with severity, Undo bound to a command, a queue | CMP-47 | TR-09 | M | B4 |
| CMP-06 | Inline confirm | `Settings:~86` | Consistent pattern; Characters puts "Save anyway" first (H12) | REFACTOR | Fix the button order | CMP-11 | Low | S | B4 |
| CMP-07 | Modal dialog, confirm dialog | `DS:~218`, `Home:~349` | Focus trap in Home and Voice only; none in AudioText; Export has no Esc (X27) | REBUILD | One primitive: trap, Esc, focus returned to the opener | Tokens | Accessibility | M | B4 |
| CMP-08 | Drawer, side panel | `Home:~263`, `Main:~327`, `Settings:~149` | Help drawer, AI Director, article panel | REUSE | Consistent and complete | CMP-25 | Low | S | B4 |
| CMP-09 | Tabs | `DS:~49` | Arrow keys in Voice, AudioText and Export; not in Main, Characters or Preview (H16) | REFACTOR | One accessible tab list, bound to routes (REQ-05) | CMP-63 | Low | S | B4 |
| CMP-10 | Chip, chip group | `DS:~29` | Toggle chips | REUSE | Complete | Tokens | Low | S | B1 |
| CMP-11 | Button, link button | `DS:~18` | Heights 26, 28, 30 and 34 px (CD-09) | REFACTOR | Normalise to 26/28/32 | Tokens | Low | S | B1 |
| CMP-12 | Icon button, tooltip | `DS:~17` | Icon buttons with tooltips | REUSE | Complete; icons move to lucide-react (REQ-12) | lucide-react | Icon mapping gaps | S | B1 |
| CMP-13 | Text field | `DS:~24` | Inputs and text areas | REUSE | Complete | Tokens | Low | S | B1 |
| CMP-14 | Number field (scrub) | `Main:~481` | Drag to change a value | REUSE | Behaviour is specified | Pointer capture | Gestures not verified (NV-02) | S | B3 |
| CMP-15 | Select, listbox | `DS:~99`, `Voice:~108` | Native selects plus several custom listboxes | REFACTOR | One accessible listbox | Tokens | Low | M | B4 |
| CMP-16 | Slider | `Main:~484` | Range inputs | REUSE | Complete | Tokens | Low | S | B1 |
| CMP-17 | Switch | `DS:~103` | Toggle switch | REUSE | Complete | Tokens | Low | S | B1 |
| CMP-18 | Checkbox | COMPONENT_INVENTORY §18 | Checkbox | REUSE | Complete | Tokens | Low | S | B1 |
| CMP-19 | Colour picker, swatches | COMPONENT_INVENTORY §19 | Picker and swatch groups | REUSE | Complete | Tokens | Low | S | B3 |
| CMP-20 | File picker button | COMPONENT_INVENTORY §20 | Real file input; keeps names or object URLs for the session | REBUILD | OS dialog through the preload API; files copied into the project (REQ-10) | Preload API, CMP-66 | Path handling, TR-07 | M | B2 |
| CMP-21 | Menu, menu bar, context menu | COMPONENT_INVENTORY §21 | In-window menu bar and context menus | NEEDS VALIDATION | In-window menu bar vs native Electron menu and title bar on Windows | DEC-001 | Keyboard and accessibility differences | M | PoC (TE-08) |
| CMP-22 | Command palette | `Main` (COMPONENT_INVENTORY §22) | Works; five shortcuts open it pre-filtered instead of acting (H17) | REFACTOR | Commands from one registry; act directly | CMP-49 | Low | M | B4 |
| CMP-23 | Tree view, layer tree | `Main` (§23) | Select, rename, group, lock, hide, reorder | REFACTOR | One order model shared with tracks (REQ-03); virtualise for large projects | Store, CMP-65 | Performance at scale | M | B5 |
| CMP-24 | Timeline parts: ruler, playhead, track header, clip, keyframe | `Main` (§24) | DOM element per clip and key | REBUILD | Scale, track reorder, one ordering model; DOM or canvas decided by experiment | Engine, store, TE-03 | TR-03 | XL | B3, B5 |
| CMP-25 | Splitter, resizable panel | §25 | Resizable panels with keyboard | REUSE | Complete | — | Low | S | B1 |
| CMP-26 | Collapsible section | §26 | Collapsible sections | REUSE | Complete | — | Low | S | B1 |
| CMP-27 | Property row | §27 | Label and control row | REUSE | Complete | — | Low | S | B1 |
| CMP-28 | Empty state | §28 | Empty states | REUSE | Complete | — | Low | S | B1 |
| CMP-29 | Progress bar, skeleton, spinner | §29 | Progress driven by timers | REUSE | The display carries over; progress comes from the task service (0–1) | Task service | Low | S | B1 |
| CMP-30 | Status badge | §30 | Several status vocabularies | REFACTOR | One status set (INIT-04) | Data model | Low | S | B1 |
| CMP-31 | Inline alert | §31 | Inline alerts | REUSE | Complete | Tokens | Low | S | B1 |
| CMP-32 | Cards: project, model, voice, template, asset | §32 | Cards over per-screen data | REUSE | Design carries over; data comes from the store | Store | Low | S | B1–B8 |
| CMP-33 | Scene card, scene row | `Storyboard` (§33) | CSS/SVG thumbnails; two scene copies (`S0`, `SC0`) | REFACTOR | Thumbnails from engine renders; one scene source | Engine, store | Low | M | B3 |
| CMP-34 | Character figure | `Characters:~584` (`mkFig`) | Procedural SVG placeholder figures | REBUILD | Production draws imported characters through the engine; the procedural figure stays only for demo data | Engine | The demo's look changes | L | B3 |
| CMP-35 | Waveform | `Voice` (`wave()`) | Generated shapes | REBUILD | Real peaks from audio files | CMP-68 | Low | M | B9 |
| CMP-36 | Mixer strip, level meter, loudness, mute/solo | `AudioText` (§36) | Meters follow a sine; loudness is a formula | REBUILD | Real metering from the audio graph | CMP-68 | Accuracy of loudness measurement | L | B6 |
| CMP-37 | Keyboard hint, shortcut list | §37 | Lists in Settings and the editor's dialog | REFACTOR | Rendered from the one registry | CMP-49 | Low | S | B4 |

## 4. Composites from the design system's component map

The design system page names these (`DesignSystem.dc.html:~288`). They are not separate entries in §3.

| ID | Component | Source | Prototype behaviour | Class | Reason | Dependencies | Risks | Cx | Phase |
|---|---|---|---|---|---|---|---|---|---|
| CMP-38 | App shell | every artboard | Each artboard is its own page | REFACTOR | One shell: router outlet, header, workflow bar, toast host, dirty guard | CMP-01, CMP-02, CMP-05, CMP-63, CMP-64 | Low | M | B1, B4 |
| CMP-39 | Tool rail | `Main` | Select, text, hand, camera tools | REUSE | Complete | CMP-12 | Low | S | B3 |
| CMP-40 | Asset panel | `Main` | Not linked to the Library | REFACTOR | Reads the project's assets from the store | Store, CMP-66 | Low | M | B2 |
| CMP-41 | Stage canvas | `Main` | DOM/SVG layers evaluated at the playhead | NEEDS VALIDATION | Renderer choice (WebGL via PixiJS, or DOM/SVG/Canvas 2D) must be measured; preview frames must match export frames | Engine, TE-03 | TR-03, TR-12 | XL | PoC, B3 |
| CMP-42 | Inspector | `Main` | Properties by object kind | REFACTOR | Edits go through store commands; tabs get arrow keys (H16) | Store, CMP-14, CMP-27 | Low | L | B3 |
| CMP-43 | AI Director panel, plan card | `Main:~327`, `applyPlan` `:~1042` | Review before apply; one undo step per plan | REFACTOR | Keep the panel, operation schema and apply flow; check operations against the current document; replace the planner (CMP-50) | CMP-47, CMP-50, task service | Plan validity | M | B8 |
| CMP-44 | Task views: editor popover, Task center, Export Manager | `Main:793`, Models `T0`, Export `J0` | Three copies with different units and concurrency (CD-06) | REBUILD | One task service and one view model (REQ-01 criterion 3) | Task service | IPC load | M | B1 |
| CMP-45 | Export dialog | `Export` | Settings logic is complete | REFACTOR | Add the editor's range (REQ-02), Esc and focus trap (X27), real estimates | CMP-07, CMP-53, CMP-67 | Low | L | B6, B7 |

## 5. Logic modules and services

| ID | Component | Source | Prototype behaviour | Class | Reason | Dependencies | Risks | Cx | Phase |
|---|---|---|---|---|---|---|---|---|---|
| CMP-46 | Keyframe evaluation and easing | `Main:719` (`EASE`), `:720` (`bezY`), `:834` (`ev`) | Bezier and hold easing; clamps outside keys (MAIN-04, MAIN-04b) | REUSE | Port the algorithm unchanged to TypeScript; the scenarios become unit tests | Data model | Low | S | B3 |
| CMP-47 | Editor history | `Main:820–823` (`act`, `hist`, `undoF`) | Snapshot stacks; cap 100; 1.5 s merge; toast Undo pops the newest (H18) | REFACTOR | Command or patch history per document, shared by every editor screen (DEC-002, REQ-06) | Store | TR-09 | M | B1 |
| CMP-48 | Editor document operations | `Main:921` (`split`), `:949` (`reorder`), `:950–952` (range) | Split, reorder, range, group, paste and more | REFACTOR | Port as store commands; add track reorder under one ordering model | CMP-47, CMP-65 | Behaviour drift during the port | L | B1, B3, B5 |
| CMP-49 | Shortcut registry | `Main:~783` (`SK`), `:~790` (`KMAP`), `:~855` (`onKey`); `Settings:~171` (`KS`) | Two lists that disagree (H02); Settings bindings never applied | REFACTOR | One registry for the editor, Settings and the palette; J/K/L; user bindings (REQ-04) | Settings service | Shortcut conflicts | M | B4 |
| CMP-50 | AI Director planner | `Main:~1002` (`plan`) | Regex rules, first match wins | REBUILD | A local LLM returns the same operation schema (REQ-08) | Ollama sidecar, CMP-43 | TR-04 | L | B8 |
| CMP-51 | Script parser | `AIStudio` (`parse()`) | Parses "Name: line" and `[directions]` | REUSE | Deterministic and correct for the demo; keep with tests, including Khmer and Korean names | — | Untested scripts | S | B8 |
| CMP-52 | Character readiness rules | `Characters:~671–695` (`prepOf`) | Computes blocking steps and warnings | REFACTOR | Same rules, read from the store; gate "Add to scene" (H21) | Store | Low | S | B8 |
| CMP-53 | Export settings rules | `Export` (`PLAT`, `CODECS`, `QUAL`, `recOf`, `problems()`, `range()`) | Presets, compatibility and validation | REUSE | The rules carry over; confirm each against the bundled FFmpeg | TE-07 | Encoder availability | M | B6 |
| CMP-54 | Subtitle validation, SRT/VTT | `AudioText:~331` (`validate`), `:~460` (`exportSub`) | Real files; errors swallowed (H20); VTT text not escaped | REFACTOR | Escape VTT, report errors, use the project length instead of 60 s | — | Low | S | B6 |
| CMP-55 | Voice line status machine and queue | `Voice:~428` (`restat`), `:~431` (`tick`) | Real statuses; private 2-line queue (VOI-01) | REFACTOR | Keep the statuses; the queue moves to the task service | Task service | Low | M | B9 |
| CMP-56 | Lip-sync cue generator | `Voice` (`genClip`) | Letter-to-viseme heuristic | REBUILD | Phoneme timing from the TTS engine or an alignment model | REQ-09 engine | TR-05 | L | B9 |
| CMP-57 | Background-task simulators | `Main:850` (`tickTasks`), Models, Export, `Voice` (`tick`), `Characters` (`runCut`, `runRig`) | Five independent clocks | REMOVE | Replaced by one task service with a labelled demo driver (DEC-002) | Task service | Low | S | B1 |
| CMP-58 | Per-screen demo data | 294 top-level constants across the artboards (V-06) | Each artboard holds its own copy | REMOVE | Replaced by one seed fixture (DEC-005) | Fixture generator | TR-10 | M | B1 |
| CMP-59 | Prototype state strips | `Characters`, `AIStudio` | Buttons that force failure and quality states | REMOVE | Test-only controls; tests and the State Lab cover them | — | Low | S | — |
| CMP-60 | Audit board | `Audit.dc.html` | Findings report | REMOVE | Not product UI; stays in `design/` | — | — | — | — |
| CMP-61 | Design runtime and helmet classes | `support.js`, `dc-lite.js`, `.btn .pri .ib …` | Runs the artboards | REMOVE | Not exportable; replaced by React and Tailwind with the tokens | — | — | — | — |
| CMP-62 | Hardware detection and display | Welcome `HW`, Models | Fixed illustrative values | REBUILD | Real detection in the main process (REQ-08) | OS APIs | TR-04 | M | B8 |
| CMP-63 | Router and deep links | — | Links are bare file names | NOT IMPLEMENTED | REQ-05 | — | Low | M | B4 |
| CMP-64 | Dirty-state guard on editor routes | `AIStudio:~385` (`leaveTo`) only | Other editors lose edits silently | NOT IMPLEMENTED | REQ-05 | CMP-63 | Low | S | B4 |
| CMP-65 | One layer and track order, with track reorder | — (MAIN-03b) | Two orders; no track reorder | NOT IMPLEMENTED | REQ-03 | Store | Low | M | B5 |
| CMP-66 | Project persistence: save, open, autosave, recovery | label and toast only | Nothing is written | NOT IMPLEMENTED | REQ-10 | Main process, file system | TR-13 | L | B2 |
| CMP-67 | Render pipeline: frames and audio to FFmpeg | — | Timer progress | NOT IMPLEMENTED | REQ-11 | Engine, FFmpeg | TR-03, TR-08 | XL | B6 |
| CMP-68 | Audio engine: playback, mixing, metering | — | Silent | NOT IMPLEMENTED | REQ-11, REQ-09 | — | Sync with the timeline | L | B6 |
| CMP-69 | App-wide settings service | `Settings` saves; nothing reads (X21) | Preferences ignored elsewhere; undo depth disagrees (PA-01) | NOT IMPLEMENTED | REQ-01 | Store | Low | M | B1 |
| CMP-70 | Cutout brush mask editor | `Characters` | SVG mask with at most 24 stroke groups | REBUILD | A raster mask over the real segmentation result | REQ-08 output | Performance on large images | L | B8 |
| CMP-71 | Rig editor | `Characters:~554` (`rigTemplate`) | Joints, bones, limits; IK toggles are flags | REFACTOR | Keep the editor; add an IK solver and undo for re-parent | Engine | IK solver choice | L | B3, B8 |
| CMP-72 | Lip-sync lane editor | `Voice` lanes and markers | Markers and expression keys edit; edits discarded on retake | REFACTOR | Keep editing; preserve edits across retakes or warn first | CMP-56 | Low | M | B9 |
| CMP-73 | Subtitle editor | `AudioText` cue table | Edit, split, merge, validate; field edits have no undo | REFACTOR | Edits go through the shared history (REQ-06) | CMP-47, CMP-54 | Low | M | B6 |
| CMP-74 | Review notes | `Preview:~133` (initial state) | Notes with markers, in Preview only (H04) | REFACTOR | Notes stored in the project and shown in the editor timeline | Store | Low | S | B1 |
| CMP-75 | Model catalogue and routing rules | `Models` (`M0`, routing, spending limit) | Status machine, routing and paid-call confirmation work; downloads simulated | REFACTOR | Keep the rules; downloads, tests and usage become real; the confirmation is enforced at the IPC boundary (REQ-08 criterion 5) | Main process, keystore | TR-07 | L | B8 |

---

## Change history

| Date | Change |
|---|---|
| 2026-12-11 | Created during the prototype assessment |
