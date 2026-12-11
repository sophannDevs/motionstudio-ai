# Design system: production extensions

What the production build needs from the design system beyond what the approved design defines. The approved system is [design/docs/DESIGN_SYSTEM.md](../../design/docs/DESIGN_SYSTEM.md) with the tokens in `design/assets/tokens/`. This document does not copy them. It covers:
- the token gaps and how to close them;
- the component rules a lint can enforce;
- the missing control states;
- the text-metrics module;
- the accessibility target.

- **Status:** DRAFT · **Responsible role:** UI/UX Reviewer · **Approver:** project owner · **Date:** 2026-12-11
- **Related:**
  - [UI_UX_DESIGN.md](UI_UX_DESIGN.md) · [INTERACTION_SPEC.md](INTERACTION_SPEC.md) · [SCREEN_SPECIFICATIONS.md](SCREEN_SPECIFICATIONS.md)
  - [DESIGN_GAP_ANALYSIS.md](DESIGN_GAP_ANALYSIS.md) (DG-01, DG-02, DQ-xx) · [COMPONENT_REUSE_MATRIX.md](COMPONENT_REUSE_MATRIX.md)
- **Evidence:** the UI/UX reviewer agent's review of 2026-12-11. The lead re-read every DS line cited below on the same day, and all matched.
- **Aliases:** DS = `design/docs/DESIGN_SYSTEM.md`; TK = `design/assets/tokens/design-tokens.json`; RQ = `design/docs/PRODUCTION_HANDOFF_REQUIREMENTS.md`; IS = `design/docs/INTERACTION_SPEC.md`; SI = `design/docs/SCREEN_INVENTORY.md`.

## 1. Rules

- **The tokens file is the source of colours and control sizes.** Production code reads it; it never retypes values.
- **Additions need approval.** Adding tokens to `design/assets/tokens/` changes the design baseline. It needs the owner's approval and a design-docs record. Until then, the values in §2 live in one production theme module that cites its sources.
- **One component library** implements the components in §4. Screens never restyle a component locally (RQ:285).

## 2. Tokens

### 2.1 What the tokens file holds

TK has five top-level keys: `source`, `dark`, `light`, `controlSizes` and `trackColors` (read from the file on 2026-12-11). It holds colours, control sizes and track colours only.

### 2.2 Values outside the tokens file (DG-01)

Type, spacing, radius, elevation and z-index exist only in the design-system prose. The production theme takes them from there:

| Group | Values | Source |
|---|---|---|
| Type scale | display 24/32 600 · h1 18/26 600 · h2 15/22 600 · body 13/19 400 · label 11.5/16 400 · khmer Noto Sans Khmer 14 · korean Noto Sans KR 14 | DS:145-153 |
| Spacing | space-1 to space-7: 4, 6, 8, 12, 16, 24, 32 px | DS:168-178 |
| Radius | r-sm 5 · r-md 6 · r-lg 8 · r-xl 10 · r-2xl 12 | DS:194-204 |
| Elevation | menus `0 12px 32px rgba(0,0,0,.5)`; dialogs `0 30px 80px rgba(0,0,0,.6)`; drawer and toast as listed | DS:194-204 |
| Z-index | menu 30 · drawer 55 · dialog 60 · palette 65 · toast 70 | DS:207 |

**Colours used on screens but missing from the tokens file.** Examples:
- input fill `#14171D` and header `#14161C`;
- hover greys and primary hover `#7B6CF0`;
- danger button colours, error and warning panels, and scrims (DS:58-78).

REQ-12 AC1 forbids colours outside the token set. These values therefore need tokens, or must be replaced by the nearest existing token. Near-duplicate greys resolve to the token value (DS:480-492).

### 2.3 Light theme gaps (DG-02)

Ten dark tokens have no light value; [DESIGN_GAP_ANALYSIS.md](DESIGN_GAP_ANALYSIS.md) DG-02 lists them. The MVP ships **dark only**, with Light and System disabled with a reason (DQ-08, decided 2026-12-11, DD-10), so DG-02 does not block the MVP.

## 3. Fonts and icons

| Item | Production rule | Source |
|---|---|---|
| Interface fonts | Inter, Noto Sans Khmer and Noto Sans KR are **bundled** with the app. The design loads them from Google Fonts (DS:137); a local-first app must not fetch fonts | DS:137; SYS-06 |
| Weights | Load the weights in use: 400, 500, 600 and 700. Main's logo uses 650, which is not loaded (DS:164); use 600 or 700 instead | DS:164 |
| Licences | Inter and Noto Sans Khmer: SIL OFL 1.1, VERIFIED at the source; the Noto Sans KR package is NOT VERIFIED ([LICENSES.md](../06-quality/LICENSES.md)) | [TECH_STACK.md](../03-architecture/TECH_STACK.md) §8 |
| Subsetting | Subsetting a font counts as modifying it under the OFL; record any subsetting in LICENSES.md | OFL FAQ (see TECH_STACK.md §8) |
| Icons | One icon module keyed by the design's icon names. `lucide-react` is the candidate (ISC). Stroke 1.8, 24-unit viewBox; decorative icons are `aria-hidden` | DS:326, DS:348 |

## 4. Component rules

Rules a lint or a component test can check. The visual specification stays in DS.

| Component | Rule | Source |
|---|---|---|
| AppHeader | One component on every project screen. Order: logo (to Home), title, project chip, spacer, actions, with the save state. Height 47 px; the editor's 40 px header with a menubar is a documented variant. App-level screens (Home, Welcome, Models, Settings) have no project chip. The Simulated badge shows only while something is simulated | RQ:292 (REQ-12 AC5); DS:215, DS:230 |
| Button | Heights **26 (sm), 28 (md), 32 (lg)** only, plus a 28×28 icon button. A lint rule rejects any other height. This removes the prototype's 22 px button (below the 24 px target size) | DS:261-269; TK `controlSizes`; X26, S38 |
| IconButton | Needs an `aria-label` and a tooltip | DS:269 |
| Input, select, number | 28 px high; error text with an icon and `aria-invalid` | DS:269, DS:394 |
| Dialog | Modal; focus moves in on open; Tab cycles inside; Esc closes, or asks first if there are unsaved edits; focus returns to the opener | RQ:293 (REQ-12 AC2); X27 |
| Tabs | ←, →, Home and End move between tabs | RQ:292; H16 |
| Toast | One provider. A queue with one toast visible. Durations follow DQ-05 (recommended: 2.6 s plain, 5 s with an action; errors stay until dismissed). Pause on hover and focus. Dismiss on every kind. Undo is bound to the command that the toast announced | DS:355-357; RQ:150-151; X24 |
| Banner | A persistent banner for Save failed and Autosave failed; not a toast | RQ:246 |
| Workflow bar | One `nav`; done steps show an icon and text, never colour alone; unavailable steps are disabled with a reason | SI:877-879; DQ-13 |
| Tree row, card | Selection needs a second cue besides the tint (§8) | DS:295 |
| Disabled control | One disabled opacity, 0.45 (DS:267). A disabled control with a reason uses `aria-disabled` plus a description, so keyboard users can reach the reason | DS:267, DS:476 |

## 5. Control states

States the design specifies, and the states production must add (PROPOSED ADDITIONS):

| Control | Specified | To add |
|---|---|---|
| Button, icon button | Hover (DS:261, DS:268); focus ring 2 px `#9D91F7` (DS:403); disabled 0.45 (DS:267) | Pressed; busy; disabled with a reason, reachable by keyboard |
| Input, number, select | Focus (DS:403); error text (DS:394) | Out-of-range errors for number and select fields; read-only; locked (amber, IS:29) |
| Chip, tab, tree row, card | Selected (DS:276-277, DS:295) | Selected with focus; selected and disabled; stale |
| Timeline clip, keyframe, canvas object | Selected border (IS:90); focusable (IS:25) | Hover and trim cursor; dragging; drop allowed or refused, shown by more than colour |
| Loading | Skeleton, progress, spinner (DS:285-287) | Busy state per button; "queued behind another task" |

## 6. Text-metrics module (C48)

**Problem.** Khmer and Korean text needs one way to count characters and estimate speaking time. The prototype computes these in several places, and the results differ (C48). REQ-12 AC3 requires the same Khmer line to show the same duration estimate in Voice and in Subtitles (RQ:294).

**Module.** One shared module (ARC-32 in [ARCHITECTURE.md](../03-architecture/ARCHITECTURE.md)) is used wherever text is measured. It returns:
- **graphemes**, from `Intl.Segmenter` with grapheme granularity, for reading speed (characters per second) and line length;
- **words**, from `Intl.Segmenter` with word granularity, where the language supports it;
- **syllables** and an **estimated speaking time** for voice planning.

**What must match (DQ-24).** Reading speed (graphemes per second) and speaking time (syllable-based) are different quantities. The recommendation:
- Subtitles show reading speed in graphemes.
- Both Voice and Subtitles show speaking time from the same function, so REQ-12 AC3 is met for speaking time.

**Evidence.** How well `Intl.Segmenter` segments Khmer in the Electron version used is NOT VERIFIED. TE-03 (text rendering) and a native-reader check cover it (TR-12).

## 7. Accessibility target

The target is **WCAG 2.2 level AA** for the criteria that apply to a desktop app (DQ-20, decided by the owner on 2026-12-11, DD-07), plus manual passes with Windows Narrator and NVDA. The criterion numbers come from the reviewer and were not re-checked against the W3C text.

| Criterion | Testable check |
|---|---|
| 1.4.3, 1.4.11 contrast | An automated check of every token pair against its surface: text 4.5:1, interface elements 3:1 (DS:32-56) |
| 1.4.1 use of colour | Every status has an icon and text (DS:405). Selection and lock have a cue besides fill colour. Tracks show an icon and a name |
| 2.1.1, 2.1.2 keyboard | Every editor function, including the column splitters (mouse-only today, DS:526), is reachable by keyboard. Dialogs trap focus and release it |
| 2.4.3, 2.4.7, 2.4.11 focus | A logical focus order per screen; a 2 px focus ring (DS:403); a focused item is never hidden by a toast or a sticky bar |
| 2.5.7 dragging | Every drag has a non-drag alternative: nudge keys, inspector fields, and menu commands for trim and key moves |
| 2.5.8 target size | Pointer targets are at least 24 px, or have an equivalent control. The 7 px trim handles get the inspector equivalent |
| 3.3.1 errors | Errors name the field in text, with `aria-invalid` |
| 4.1.2, 4.1.3 | Icon buttons, canvas objects and clips have names and roles. Toasts and the save state are live regions |
| Reduced motion | `prefers-reduced-motion` and the Settings switch apply app-wide (DS:527) |
| 3.1.2 language of parts | Khmer and Korean content carries `lang` |
| Screen reader | Manual Narrator and NVDA runs of four tasks: create a project, import an image, add a keyframe, export. The results are recorded in [TEST_PLAN.md](../06-quality/TEST_PLAN.md) |

**Exception to state.** Reflow (1.4.10) does not realistically apply to the two-dimensional canvas and timeline; the editor is exempt, and other screens are not.

## 8. Accessibility gaps in the approved design (escalation)

These failures are built into the approved design, so fixing them changes it. The owner decided on 2026-12-11 that all three are fixed (DD-07). The exact new values below are still recommendations and come back to the owner.

| # | Gap | Evidence | Recommendation |
|---|---|---|---|
| 1 | Input and chip borders (`line/default`) have 1.33:1 contrast against the card, below the 3:1 for interface elements | DS:40 | Raise the border token to at least 3:1, or add another cue (fill) to identify inputs |
| 2 | Tree-row and card selection uses a tint alone: `#2E2A55` on `#1D2129`, about 1.2:1 by the reviewer's calculation (NOT VERIFIED with a tool) | DS:295 | Add a second cue, such as the accent bar used elsewhere |
| 3 | The interface text-size setting stops at 15 px, about 115 % of 13 px, and Ctrl+0 is remapped | DS:127; IS:565 | Widen the range, or rely on Windows scaling and record that decision |

## 9. Implementation notes (candidate stack, not final)

- **Tokens to code.** A build step turns TK, plus the §2.2 values, into CSS custom properties and a Tailwind theme (DEC-001 candidate). Screens use theme names, never hex values.
- **Lint rules:**
  - no raw colour literals in components;
  - button and control heights only from `controlSizes`;
  - icon buttons need `aria-label`.
- **Gallery.** The design-system page (SCR-14) may become a development-only gallery, which DQ-09 decides. It is not shipped.

---

## Change history

| Date | Change |
|---|---|
| 2026-12-11 | Created in Phase 5 |
| 2026-12-11 | Checkpoint 1: DQ-08 and DQ-20 decided (DD-07, DD-10) |
