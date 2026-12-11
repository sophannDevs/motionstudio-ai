# UI and UX design (production)

How the approved v2 design becomes the production interface for the MVP: which screens ship, how users move between them, the layout rules at desktop sizes, and the states every screen must handle. It adds production rules to the design without redesigning it. The look, layout and wording stay as in `design/`.

- **Status:** DRAFT · **Responsible role:** UI/UX Reviewer · **Approver:** project owner · **Date:** 2026-12-11
- **Related:**
  - [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md) (production tokens, components and accessibility)
  - [SCREEN_SPECIFICATIONS.md](SCREEN_SPECIFICATIONS.md) (each screen) · [INTERACTION_SPEC.md](INTERACTION_SPEC.md) (interaction rules)
  - [USER_FLOWS.md](../01-product/USER_FLOWS.md) · [MVP_SCOPE.md](../01-product/MVP_SCOPE.md)
- **Evidence:** the UI/UX reviewer agent's review of 2026-12-11 (read-only). It read the design documents and the 1280×720 screenshots of the Editor and Voice. The lead spot-checked 30 of its citations, and all matched.

## 1. Sources and precedence

| Alias | Document |
|---|---|
| DO | `design/docs/DESIGN_OVERVIEW.md` |
| SI | `design/docs/SCREEN_INVENTORY.md` |
| IS | `design/docs/INTERACTION_SPEC.md` |
| DS | `design/docs/DESIGN_SYSTEM.md` |
| RQ | `design/docs/PRODUCTION_HANDOFF_REQUIREMENTS.md` |
| PL | `design/docs/PROTOTYPE_LIMITATIONS.md` |

When documents disagree, this order wins:
1. the production requirements (RQ);
2. the approved design (`design/`);
3. this document set.

Anything in this set that goes beyond the design is marked **PROPOSED ADDITION** and needs the owner's approval. A change to the approved design itself is recorded in `design/docs/`, never here.

## 2. Design principles in production

The design's principles (DO:21-28) hold unchanged. The production additions below follow from the requirements and the MVP scope.

| Design principle | Production rule | Source |
|---|---|---|
| One workflow, nine steps | The Workflow bar stays the primary path. Steps whose features are not in the build are shown disabled with a reason (DQ-13) | DO:21; SYS-08 |
| Everything editable, AI suggests | AI output is shown as a plan and applied only on request, as one undo step | RQ:195; [INTERACTION_SPEC.md](INTERACTION_SPEC.md) §11 |
| Honest state | No simulated values. Hardware, progress, save state and task status come from real services. The Simulated badge stays in AppHeader but shows only while something is simulated, which never happens in a production build | RQ:6; RQ:292 |
| Local first | No control implies network use unless the user starts it | FR-19 |
| Desktop density with accessibility | WCAG 2.2 AA target ([DESIGN_SYSTEM.md](DESIGN_SYSTEM.md) §7) | DO:26 |
| Multilingual content | Khmer and Korean text in content is Must; the interface language is English in the MVP (DQ-19) | DO:27 |

## 3. Information architecture

**Screens in the MVP.** Tiers come from [MVP_SCOPE.md](../01-product/MVP_SCOPE.md); the full specification per screen is in [SCREEN_SPECIFICATIONS.md](SCREEN_SPECIFICATIONS.md).

| Screen | Tier | Notes |
|---|---|---|
| SCR-01 Home | Must | Blank and Import start modes. Template is Could; AI and Script are Deferred |
| SCR-02 Welcome | Should (look and storage steps Must) | First run |
| SCR-03 Library | Must | Assets (images and audio) and Motion tabs; Effects & Transitions and Templates are Could |
| SCR-04 Characters | Must, reduced | Static and Cut-out. The Cutout tab is Should; IK, auto-rig and pose detection are Deferred |
| SCR-05 AI Studio | Deferred | Entry points disabled with a reason |
| SCR-06 Storyboard | Could | Scene editing in the MVP happens in the editor (DQ-14) |
| SCR-07 Voice | Should (TE-05) | Conversation, takes and lip sync; cloning Deferred |
| SCR-08 Editor | Must | AI Director drawer Should; Effects tab Could |
| SCR-09 Audio & Text | Must (Audio tab) | Text & subtitles tab Could |
| SCR-10 Preview | Must | Review notes Could |
| SCR-11 Export | Must | MP4; other formats disabled with a reason |
| SCR-12 Models | Must (Task center) / Should (Models tab) | Cloud Deferred |
| SCR-13 Settings | Must | Telemetry toggles hidden until telemetry is defined (none is planned) |
| SCR-14 Design system | Not shipped | Development gallery (DQ-09) |
| SCR-15 Workflow bar | Must | Embedded component |
| SCR-16 Audit | Not shipped | Design review tool |

**App-level and project-level screens.**
- **App-level:** Home, Welcome, Models and Settings. Their header has no project chip (SI:781).
- **Project-level:** all other screens. They show the project chip and the save state.

## 4. Navigation and route catalogue

All routes are PROPOSED; DEC-001 and [IPC_SPEC.md](../03-architecture/IPC_SPEC.md) cover how the window loads them. Every route is typed, can be deep-linked, restores on relaunch (REQ-05 AC4 as reworded in RA-10), and goes through the leave guard ([INTERACTION_SPEC.md](INTERACTION_SPEC.md) §12).

| Route | Screen | Parameters | Default tab | Tier |
|---|---|---|---|---|
| `/home` | SCR-01 | `?new=blank\|import` opens the New project dialog | — | Must |
| `/welcome/:step` | SCR-02 | `step` = look, storage, hardware, models, done | look | Should (look, storage Must) |
| `/library/:tab` | SCR-03 | `tab` = assets, motion (effects, templates Could); `?asset=` selects an item | assets | Must |
| `/characters/:id/:tab` | SCR-04 | `tab` = overview, parts, rigging, expressions, animations, cutout (Should), voice (Should), lipsync (Should) | overview | Must |
| `/storyboard?scene=` | SCR-06 | — | — | Could |
| `/voice/:tab` | SCR-07 | `tab` = conversation, library, lipsync; `?line=` selects a line | conversation | Should |
| `/editor` | SCR-08 | `?scene=`, `?t=` (time in frames), `?layer=` | — | Must |
| `/audio-text/:tab` | SCR-09 | `tab` = audio, subtitles (Could) | audio | Must |
| `/preview` | SCR-10 | `?t=`, `?tab=` (check, notes) | — | Must |
| `/export` | SCR-11 | Opens with the project's current range (REQ-02) | settings | Must |
| `/export/manager` | SCR-11 | `?job=` selects a job | manager | Must |
| `/models/:tab` | SCR-12 | `tab` = models (Should), tasks, processing; `?task=` selects a task | tasks in the MVP | Must (tasks) |
| `/settings/:section` | SCR-13 | `section` = general, editor, performance, storage, shortcuts, ai (Should), help, about | general | Must |

**Navigation rules:**
- **Default tab by arrival.** A link names its tab. With no tab named, the default above applies. Audio & Text opens on Audio, not Subtitles, while subtitles are Could (SI:596).
- **Back.** Back and Close targets come from navigation history, shown only when a previous screen exists (RQ:288). Alt+← and Alt+→ move through history.
- **Fix links.** A failed task's Fix link opens the owning route with the item selected (RA-10).
- **Workflow bar.** It maps steps to routes, with step 7 covering the editor and Audio & Text (DQ-11, recommended; still open). Completion comes from project data (DQ-25). Unavailable steps are disabled with a reason, and Back and Next skip them (DQ-13).
- **Leave guard.** Any navigation source asks the guard first: header, Workflow bar, menus, palette, Alt+← and window close. Screens register a "dirty" check: an unsaved mask, a dialog with edits, or an AI request in progress. The editor autosaves, so leaving it never prompts for saved work.
- **Label test.** An automated test checks that every link's label matches the tab it opens (X01, C06).

## 5. Desktop layout

| Rule | Value | Source |
|---|---|---|
| Design size | 1440×900 | DS:421 |
| Minimum supported window | 1280×720 (PROPOSED ADDITION; the design does not state a minimum) | DS:422; PL:62 |
| Below the minimum | Show a message asking for a larger window or lower scaling (DQ-23 recommendation). A 1080p screen at 150 % scaling is 1280×720; at 175 % it is below | Reviewer's reasoning; NOT VERIFIED on hardware |
| Scrolling | No page scroll; each pane scrolls on its own | DS:214 |
| Editor panels | Rail 60 px (32 collapsed); left column clamp(19 % vw, 232, 300), drag 220–420; inspector clamp(22 % vw, 280, 330), drag 280–460; timeline 18–45 % of (viewport − 102 px), minimum 120 px; track header 200 px | DS:232-240 |
| Floor at 1280×720 | The stage is about 494×278 px and about 6 of 13 tracks are visible | `design/screenshots/1280x720/08-main-editor.png`, measured by the reviewer |
| Responsive labels | `.wide` labels hide at ≤ 1366 px and `.xwide` at ≤ 1599 px; hidden labels keep an aria-label and tooltip | DS:253 |
| Large screens | Panel clamps stop at 300 and 330 px, so extra width goes to the canvas and timeline. Settings (880 px), Welcome (1060×760) and Export (1140×860) stay centred | SI:794, SI:102, SI:708 |
| Dialogs | At most calc(100 % − 32 px) wide and 86 vh high | DS:428 |

**PROPOSED ADDITIONS to layout:**
- panel sizes persist per workspace;
- the left and right column splitters become keyboard-operable (DS:526);
- Alt+0 restores the default layout (DS:242).

## 6. States every screen must handle

The prototype shows only the happy path and a few simulated failures. Production screens must also handle the states below. [SCREEN_SPECIFICATIONS.md](SCREEN_SPECIFICATIONS.md) lists the states specific to each screen.

| State | Behaviour | Source |
|---|---|---|
| Loading | A skeleton or progress for project load and route load; no blank screen | DS:285-287 |
| Error boundary | A failed screen shows what failed, with Reload and Go home; the project data is not lost | PROPOSED ADDITION |
| Empty | Cause-specific empty states with one primary action (as in Library, SI:187) | SI |
| Missing media | A badge and a placeholder, with Relink | RQ:246; PROJ-05 |
| Save failed | A persistent banner with the OS reason, Retry and Save As | RQ:246 |
| Recovery | A dialog at launch or reload when a newer snapshot exists | RQ:244 |
| Unavailable feature | The control is disabled with a reason that keyboard users can reach (`aria-disabled` plus a description) | [INTERACTION_SPEC.md](INTERACTION_SPEC.md) §1 |
| Busy | Busy state per control; "queued behind another task" for jobs | [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md) §5 |
| Offline runtime | AI features show "runtime not available", with a link to Models | UF-13 |

## 7. Content and copy rules

- Counts and names come from data, never from typed copy (RQ:287).
- Timecodes use mm:ss:ff (RA-07).
- Sizes, times and progress show their units, as the design does.
- Error messages name the item and the reason, and offer a next step.
- "(simulated)" copy does not appear in production builds. The Simulated badge appears only in development builds that run demo drivers (RQ:292).
- Nothing unbuilt is described as available. A Should feature that failed its gate shows "Not available in this version", never a broken control.

## 8. Design changes this document depends on

These change or settle the approved design. On 2026-12-11 the owner accepted every recommendation below **except DQ-16**, which stays open. The accepted ones are recorded as DD-01 to DD-13 in `design/docs/DESIGN_DECISIONS.md`.

| Item | Recommendation | Question |
|---|---|---|
| Workflow bar steps not in the MVP | Keep 9 steps; disable unavailable ones with a reason | DQ-13 |
| Scene editing in the MVP | Minimal scene segments in the editor's ruler | DQ-14 |
| "Rigged" type becomes "Cut-out" | Rename for the MVP | PQ-11 |
| New-track placement and lock meaning | Follow RQ:83 (above the selected track); lock blocks every edit (IS:218) | DQ-16 |
| Shuttle keys | Alt+J and Alt+L | DQ-17 |
| Export as dialog or page | The Export tab is a modal dialog over its opener; the Manager is a page | DQ-18 |
| Interface language selector | Hide it in the MVP | DQ-19 |
| Accessibility target and three gaps in the design | WCAG 2.2 AA; fix the gaps ([DESIGN_SYSTEM.md](DESIGN_SYSTEM.md) §8) | DQ-20 |
| Theme | Dark only in the MVP | DQ-08 |

---

## Change history

| Date | Change |
|---|---|
| 2026-12-11 | Created in Phase 5 |
| 2026-12-11 | Checkpoint 1: §8 decisions accepted by the owner except DQ-16 |
