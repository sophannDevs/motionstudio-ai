# Design gap analysis

Where the prototype, its design documentation and the production requirements disagree or fall short, as found by this assessment. Each gap names its evidence and the requirement that closes it. The last section lists the design questions only the product owner can answer.

- **Date:** 2026-12-11 · **Branch:** `docs/prototype-assessment`
- **Inputs:** [AUDIT_REPORT.md](../../design/docs/AUDIT_REPORT.md), `design/audit/handoff-discrepancies.txt`, [PRODUCTION_HANDOFF_REQUIREMENTS.md](../../design/docs/PRODUCTION_HANDOFF_REQUIREMENTS.md), [PROJECT_INITIALIZATION_REPORT.md](../PROJECT_INITIALIZATION_REPORT.md) (INIT-xx), and the evidence in [PROTOTYPE_VERIFICATION_REPORT.md](PROTOTYPE_VERIFICATION_REPORT.md).
- **Not changed:** `design/docs/AUDIT_REPORT.md` is generated and was not edited. New gaps here are candidates for the audit package; adding them is a separate decision (DEC-005, validation item 3).

## 1. Summary

| Gap type | Count | Status after this assessment |
|---|---|---|
| Audit findings still partly fixed (§2) | 13 | 12 confirmed in this stage; C48 not re-checked |
| Handoff discrepancies H01–H21 (§3) | 21 | 9 re-confirmed; 12 documented but not re-run |
| New gaps found in this assessment (§4) | 2 | PA-01, PA-02 |
| Gaps in the design documentation (§5) | 7 | DG-01 to DG-07 |
| Requirements that need production work (§6) | 12 of 12 | None is met by the prototype; most have logic or design to carry over |
| Design questions for the owner (§7) | 12 | DQ-01 to DQ-12, open |

## 2. Partly fixed audit findings

13 findings are partly fixed in the package (176 F / 13 P). The first five were partly fixed at v2 publication; the other eight were downgraded during the handoff.

| Finding | Gap | Evidence in this stage | Verdict | Requirement |
|---|---|---|---|---|
| E18 | The editor's in/out range never reaches Export | MAIN-02, EXP-01 | Confirmed (CD-01) | REQ-02 |
| E19 | Layer order and track order are separate | MAIN-03, MAIN-03b | Confirmed (CD-02) | REQ-03 |
| E45 | No J/K/L shuttle | MAIN-06 | Confirmed (CD-03) | REQ-04 |
| X01 | Links open default tabs | NAV-01 | Confirmed (CD-08) | REQ-05 |
| X24 | Toast variants and timing differ by screen | MAIN-08, source table | Confirmed (CD-04) | REQ-06 |
| X07 | Task lists are per-screen copies | MAIN-09, MOD-01, EXP-02 | Confirmed (CD-06) | REQ-01 |
| X23 | Header bars differ | Metrics: 40, 47 and 48 px | Confirmed (CD-09) | REQ-12 |
| X26 | Buttons outside the 26/28/32 scale | Metrics: 30 and 34 px | Confirmed (CD-09) | REQ-12 |
| S38 | "28 px buttons" untrue on several screens | Metrics: Main 26; Home, AI Studio, Export, Preview 30; Welcome 34 | Confirmed (CD-09) | REQ-12 |
| X27 | Export has no Esc or focus trap | EXP-03 | Confirmed (CD-07) | REQ-12 |
| S10 | Workflow bar links skip AI Studio's leave guard | WorkflowBar has 0 handlers (V-02); guard only in `leaveTo` | Consistent with source | REQ-05 |
| C06 | Link labels name tabs the target does not open | NAV-01 (Characters opens on Overview) | Confirmed (CD-08) | REQ-05 |
| C48 | Khmer duration by syllables only in Voice | — | Not re-checked | REQ-12 |

## 3. Handoff discrepancies (H01–H21)

| ID | Discrepancy (short) | Requirement | In this stage |
|---|---|---|---|
| H01 | Preview's Alex and Mia skin colours | REQ-12 | Re-confirmed (CD-15) |
| H02 | Settings shortcut list vs the editor's bindings | REQ-04 | Not re-run |
| H03 | Settings offers a "Subtitles" workspace the editor lacks | REQ-12 | Re-confirmed (CD-10) |
| H04 | Help says review notes link to the editor; they don't | REQ-01 | Not re-run |
| H05 | Toast durations differ from the documented rule | REQ-06 | Re-confirmed (CD-04) |
| H06 | "10 templates" vs 11 | REQ-12 | Re-confirmed (CD-16) |
| H07 | "Send clips to timeline" passes no data | REQ-01 | Not re-run |
| H08 | AI Studio background picker lacks "Office · board wall" | REQ-12 | Not re-run |
| H09 | "Saved locally" on screens that store nothing | REQ-10 | Re-confirmed (CD-18) |
| H10 | Task copies use different units and statuses | REQ-01 | Re-confirmed (CD-06) |
| H11 | Project delete confirms and also offers Undo | REQ-06 | Not re-run |
| H12 | Low-quality cutout confirm puts "Save anyway" first | REQ-12 | Not re-run |
| H13 | Welcome's theme preview palette differs | REQ-12 | Not re-run |
| H14 | Speaker accent colours differ (AudioText, Voice, AI Studio) | REQ-12 | Re-confirmed and **extended** by PA-02 (CD-11) |
| H15 | Some screens lack the Khmer or Korean font | REQ-12 | Not re-run |
| H16 | Tab lists without arrow keys | REQ-12 | Not re-run |
| H17 | Ctrl+E, N, O, comma and Shift+V open the palette instead of acting | REQ-04 | Not re-run |
| H18 | Toast Undo undoes the newest edit | REQ-06 | Re-confirmed by execution (CD-05) |
| H19 | Preview and editor quality options differ | REQ-12 | Re-confirmed (CD-17) |
| H20 | Subtitle export swallows errors | REQ-06 | Not re-run |
| H21 | "Add to current scene" ignores readiness | REQ-01 | Not re-run |

## 4. New gaps found in this assessment

| ID | Gap | Evidence | Impact | Requirement |
|---|---|---|---|---|
| PA-01 | **Undo depth disagrees.** Settings offers "Undo history" from 50 to 500 steps, default 200. The editor caps history at 100, as INTERACTION_SPEC §11 specifies, and never reads Settings | `Settings.dc.html:169` (`undo:200`), `:231` (range 50–500); `Main.dc.html:821`; MAIN-07 | The production history needs one rule. A user setting of 200 would double memory per document | REQ-01, REQ-06 (DQ-04) |
| PA-02 | **A fourth speaker-colour copy.** Storyboard's `WHO_C` colours the dialogue speaker names. It gives Sophea `#7EE2A8`, a fourth value after AudioText `#F0A6CA`, Voice `#F2C48D` and AI Studio `#E07A5F`, and adds Robo Guide `#B9B0FA`. H14 lists only three copies | `Storyboard.dc.html:157`, used at `:204` | The canonical speaker colours must be chosen across four copies, not three | REQ-12 (DQ-02) |

**Correction to an earlier document.** DEC-005 in the [decision log](../08-decisions/DECISION_LOG.md) proposes Voice `CAST` as the speaker-colour source because it was "the only copy covering all 6 speakers". Storyboard's `WHO_C` also covers all 6. The proposal may stand, but not for that reason. The log records this as an assessment note.

**Resolved question.** INIT-06 asked whether Storyboard's cast colours were only thumbnail tints. They are not: `CAST` (`Storyboard.dc.html:154`) draws the character figures in the scene cards (`:185`).

## 5. Gaps in the design documentation

| ID | Gap | Source | Consequence |
|---|---|---|---|
| DG-01 | The token files hold only colours and control sizes; type, spacing, radii, elevation and z-index exist only as prose | INIT-01; `design/assets/tokens/` | Tailwind theme values must be hand-copied from DESIGN_SYSTEM §3–5 with citations (DEC-001) |
| DG-02 | 10 dark tokens have no light value | INIT-02 | A light theme cannot be built from the tokens (DQ-08) |
| DG-03 | The §4 data model uses 9 types it never defines | INIT-03; MOCK_DATA_SPEC §4 | The schema work in REQ-01 must define them |
| DG-04 | Task statuses: 5 in REQ-01, 6 in §4 (adds `paused`) | INIT-04 | One status set must be chosen (DQ-03) |
| DG-05 | Preview's initial review notes are missing from the extracted demo data | INIT-05; `Preview.dc.html:133` | The seed fixture copies them by hand, citing the source (DEC-005) |
| DG-06 | INTERACTION_SPEC §11 gives undo depth as 100 and does not mention the Settings option | PA-01 | The spec and Settings disagree |
| DG-07 | H14 and MOCK_DATA_SPEC §3 list three speaker-colour copies; there are four | PA-02 | The drift record is incomplete |

## 6. From prototype to production, by requirement

Column "Base in the prototype" says what can be carried over, from [COMPONENT_REUSE_MATRIX.md](COMPONENT_REUSE_MATRIX.md).

| Requirement | Base in the prototype | Missing | Evidence | Depends on |
|---|---|---|---|---|
| REQ-01 Shared project state | Data shapes in the demo data; the §4 model | One store, one task service, one settings service; 294 per-screen constants to replace | V-08, MAIN-09, MOD-01, EXP-02 | — |
| REQ-02 Range reaches Export | Range logic in the editor; range validation in Export | The hand-off between them | MAIN-02, EXP-01 | REQ-01, REQ-11 |
| REQ-03 One ordering model | Layer reorder logic | Track reorder; one order shared by layers and tracks | MAIN-03, MAIN-03b | REQ-01, REQ-07 |
| REQ-04 One shortcut registry | Editor registry (`SK`, `KMAP`); Settings editor | One list; J/K/L; user bindings applied | MAIN-06; H02, H17 | REQ-01 |
| REQ-05 Routing and deep links | WorkflowBar; AI Studio's leave guard | A router with parameters; guards on every editor | NAV-01 | REQ-01 |
| REQ-06 One notification system | Main's toast variants (severity, Undo) | One service; Undo bound to its command; a queue | MAIN-08, MAIN-08b | — |
| REQ-07 Animation engine | Keyframe evaluation and easing (verified); document operations | A renderer, scene graph and playback at project resolution; frame parity with export | MAIN-04, MAIN-05 | REQ-01 |
| REQ-08 Local AI | Plan schema and review flow; routing and paid-call rules; readiness rules | Every model run; hardware detection; downloads | SCR-04, SCR-05, SCR-12 | REQ-01, REQ-10 |
| REQ-09 Voice, cloning, lip sync | Line status machine; consent validation; lip-sync editing | Synthesis; cloning; phoneme timing; audio | VOI-01, SCR-07 | REQ-08, REQ-10 |
| REQ-10 Persistence | Preference persistence in three screens only | Project files, autosave, recovery, media import into the project | V-06; H09 | REQ-01 |
| REQ-11 Rendering and export | Export settings rules; job state machine | Render pipeline; FFmpeg; audio mixdown | EXP-02 | REQ-07, REQ-10, REQ-01 |
| REQ-12 Consistency | Tokens; design system specimens; screenshots | Header, button, dialog and tab fixes; canonical colours; fonts | CD-09, CD-11 to CD-13, CD-15 to CD-17 | — |

## 7. Design questions for the owner

These are design decisions. Under CLAUDE.md, the answers are recorded in `design/docs/`, not in the engineering decision log.

| ID | Question | Why it matters | Evidence |
|---|---|---|---|
| DQ-01 | Which cast appearance colours are canonical, including Alex and Mia in Preview? | The seed fixture and every character render use them | INIT-06, H01, CD-13, CD-15 |
| DQ-02 | Which speaker accent colours are canonical? Sophea has four values | Subtitles, voice and storyboard must agree | H14, PA-02 |
| DQ-03 | Task statuses: the 5 in REQ-01, or the 6 in §4 with `paused`? | Fixes the task service contract | INIT-04 |
| DQ-04 | Undo depth: fixed at 100, or a setting? If a setting, what default and range? | Memory per document; consistency | PA-01 |
| DQ-05 | Toast timing: apply 2.6 s / 5 s everywhere? Should errors stay longer (the editor uses 7 s)? | REQ-06 needs one rule | X24, H05 |
| DQ-06 | Default workspace list: add a Subtitles workspace to the editor, or remove it from Settings? | Settings and the editor disagree | H03 |
| DQ-07 | Delete project: confirm, or Undo only? | The documented rule says Undo first | H11 |
| DQ-08 | Ship dark theme only until the light tokens are complete? | 10 light tokens missing | INIT-02 |
| DQ-09 | Should the design-system page ship, or stay a development-only gallery? | Scope of SCR-14 | SCR-14 |
| DQ-10 | Revoking voice consent: ask for confirmation? What happens to existing takes? | Called a product decision in the spec | INTERACTION_SPEC §7 |
| DQ-11 | Should Audio & Text have its own workflow step? It shares step 7 with the editor | Workflow bar and routing | SCREEN_INVENTORY (WorkflowBar note) |
| DQ-12 | Is Windows the only target platform for the first release? | Paths, packaging and tests | R-10 in the initialization report |

**Added in Phase 5 (2026-12-11).** These come from the UI/UX review behind the production [INTERACTION_SPEC.md](INTERACTION_SPEC.md); the recommendations are in that document and in [SCREEN_SPECIFICATIONS.md](SCREEN_SPECIFICATIONS.md). Status updates for DQ-01 to DQ-12:
- **DQ-12** is answered by the owner's Phase 5 decision: Windows 11 first, with macOS and Linux deferred ([MVP_SCOPE.md](../01-product/MVP_SCOPE.md)).
- **DQ-10** does not affect the MVP, because voice cloning is deferred.

| ID | Question | Why it matters | Evidence |
|---|---|---|---|
| DQ-13 | How does the Workflow bar show steps whose features are not in the release (AI Studio deferred, Storyboard could, Voice should)? | Navigation must not lead to unavailable screens | `design/docs/SCREEN_INVENTORY.md:875-889` |
| DQ-14 | Who creates and edits scenes in the MVP, when Storyboard is Could and AI Studio is Deferred? | Scenes feed the timeline scene band and Export's "Single scene" | `SCREEN_INVENTORY.md:517`, `:716` |
| DQ-15 | Which custom canvas size limit applies: Home's 16–8192 px or Export's 16–7680 × 16–4320? | Projects could be created that cannot be exported | `SCREEN_INVENTORY.md:50`, `:714` |
| DQ-16 | Where does a new track go (after the last of its kind, or above the selected track)? What does lock block (clips only, or every edit)? Can clips move between tracks? | REQ-03 and the interaction spec disagree | `design/docs/INTERACTION_SPEC.md:148`, `:145`, `:218`, `:95`; `PRODUCTION_HANDOFF_REQUIREMENTS.md:83` |
| DQ-17 | Which keys does the J/K/L shuttle use? REQ-04 option (b) collides with Shift+L = lock layer | One shortcut registry without conflicts | `PRODUCTION_HANDOFF_REQUIREMENTS.md:110`; `INTERACTION_SPEC.md:542` |
| DQ-18 | Is Export a modal dialog or a page? | Focus trap and Esc rules (X27) | `SCREEN_INVENTORY.md:703-705`, `:723` |
| DQ-19 | What does the interface-language selector do, when UI translation is not planned for the MVP? | Welcome and Settings offer it | `SCREEN_INVENTORY.md:109`, `:798` |
| DQ-20 | Is WCAG 2.2 AA the accessibility target? How are three contrast and size gaps in the approved design handled: input borders at 1.33:1, selection by tint alone, text size capped at 15 px? | Acceptance criteria for accessibility | `design/docs/DESIGN_SYSTEM.md:40`, `:127`, `:295` |
| DQ-21 | Does applying a motion preset bake editable keyframes, or stay a live, linked modifier? | Undo, editing and determinism | `SCREEN_INVENTORY.md:174`, `:207` |
| DQ-22 | Do exports take a GPU slot? Does "Export now" jump ahead of a running export? | Task service contract | `INTERACTION_SPEC.md:477`, `:490` |
| DQ-23 | What happens below the 1280×720 minimum window size, which a 1080p laptop reaches at 175 % scaling? | Layout floor and messaging | `DESIGN_SYSTEM.md:421-422` |
| DQ-24 | For C48 and REQ-12 criterion 3, what must match between Voice and Subtitles: reading speed in graphemes, speaking time in syllables, or both? | The two are different quantities | `SCREEN_INVENTORY.md:457`, `:611`; `PRODUCTION_HANDOFF_REQUIREMENTS.md:294` |
| DQ-25 | What marks each Workflow bar step as done? | Completion must come from project data | `SCREEN_INVENTORY.md:879` |

**Answered by the owner on 2026-12-11 (Phase 5, checkpoint 1).** DQ-03, DQ-04, DQ-08, DQ-13, DQ-14, DQ-15, DQ-17, DQ-18, DQ-19 and DQ-20 were decided as recommended. The decisions are recorded as DD-01 to DD-13 in [design/docs/DESIGN_DECISIONS.md](../../design/docs/DESIGN_DECISIONS.md). The other questions stay open.

---

## Change history

| Date | Change |
|---|---|
| 2026-12-11 | Created during the prototype assessment |
| 2026-12-11 | Phase 5: DQ-13 to DQ-25 added to §7 from the UI/UX review; status notes for DQ-10 and DQ-12 |
| 2026-12-11 | Phase 5 checkpoint 1: ten design questions answered by the owner; pointer to `design/docs/DESIGN_DECISIONS.md` |
