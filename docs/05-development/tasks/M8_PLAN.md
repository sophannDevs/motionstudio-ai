# Plan · M8 MVP integration

- **Status:** APPROVED by the owner, 2026-12-14 ("approve as recommended": option A, DEV-082 and DEV-160, DD-21, the three all-layer presets, the DEV-055 waiver, generated WAV files, Windows first with a later macOS run, commits on this branch; the native-reader reviewer is still to be named) · **Date:** 2026-12-14 · **Branch:** `feat/req-04-mvp-integration` (from `main` at `dfd8c92`; the name is part of Needs approval 9)
- **Records:** [DEV-002](DEV-002.md) (fixture pack), [DEV-057](DEV-057.md) (SYS-03), [DEV-059](DEV-059.md) (SYS-05, M8 subset). Proposed new IDs: DEV-082 and DEV-160 (Needs approval 2).
- **Brief:** "M8 MVP integration": the MVP_SCOPE §4 scenario with its documented fallbacks, imported audio and hand-keyed mouths (ROADMAP §6). M5 (local AI) and M7 (AI Director) are not built, so M8 follows M6.
- **Context loaded:**
  - MVP_SCOPE §4 (the scenario) and §7 (PQ-08); ROADMAP §6; TASKS.md (DEV-002, DEV-055 to DEV-061, DEV-080, DEV-090, DEV-110).
  - FEATURES §8 criteria for ANIM-04, ANIM-05, SYS-03, SYS-05, SYS-06, TIME-04, EXPORT-03 and the other scenario features.
  - REQ-02, REQ-04 and REQ-12 (approved, `design/docs/PRODUCTION_HANDOFF_REQUIREMENTS.md`).
  - SCREEN_SPECIFICATIONS SCR-09 and SCR-13; DESIGN_GAP_ANALYSIS DQ-21 and DQ-24 (open); DESIGN_DECISIONS up to DD-20.
  - The criteria results recorded in the task records of M1 to M6, and the [M4](../../M4_AUDIO_EXPORT_REPORT.md) and [M6](../../M6_CHARACTERS_REPORT.md) reports, including the Windows check (M6 §6.1).
  - The design's 18 motion presets (`design/assets/mock-data/Library.json`, `MOT`).
  - Code: the project schema already has text layers with the three bundled fonts (`app/src/shared/schema/project.ts`); the editor's shortcuts are written in its key handler (`app/src/renderer/features/editor/EditorScreen.tsx:82` to `:155`); Settings is a planned screen (`app/src/renderer/shell/screens.ts:31`); there is no settings service.

## Readiness

**READY WITH CONDITIONS.** M6 is merged and approved (`dfd8c92`). The conditions are under "Needs approval": two open design questions (DQ-21, PQ-08), two new IDs, a dependency waiver and the fixture and platform choices.

## The scenario against what is built

| Step | Needs | Built | Gap closed in M8 |
|---|---|---|---|
| 1 Create | PROJ-01 to PROJ-03 | M1, PASS on macOS | Scenario test only |
| 2 Import | ASSET-01, ASSET-02 | M1 and M4, PASS | The fixture pack (DEV-002) |
| 3 Characters | CHAR-01 to CHAR-03, CHAR-07 | M6; CHAR-03 AC2 PARTIAL for expressions | The expression-swap export check (the first M6 follow-up) |
| 4 Text | ANIM-05, SYS-06 | Not built; the schema has text layers | Text layers with Khmer and Korean (DEV-082) |
| 5 Animate | ANIM-03, ANIM-04 | Keys and eases in M3 (ANIM-03 AC1 PARTIAL: no motion path); presets not built | Motion presets (DEV-082); scrub time recorded against TE-03 |
| 6 Camera | CAM-01, CAM-02 | M3; framing checked only in part | A framing check in the scenario test |
| 7 Dialogue (fallback) | ASSET-02, AUDIO-01, AUDIO-02, CHAR-03 | M4 and M6; sync in the editor and Preview NOT VERIFIED | The live sync measurement (the first M4 follow-up) |
| 8 Edit | TIME-01, TIME-02, TIME-05, SYS-03 | Trim, split with S, reorder and undo built; TIME-01 AC1 and TIME-02 PARTIAL; no registry or Settings | Registry and rebinding (DEV-057), Settings Shortcuts (DEV-059), a layers-panel reorder test |
| 9 Range | TIME-04, TIME-06, EXPORT-03 | I, O, Alt+X, the Preview loop and the in/out export range (M3, M4) | Scenario test; the range label (conflict 6) |
| 10 Save and recover | PROJ-03, PROJ-04 | M1, PASS on macOS; relaunch after a kill fails in the Windows e2e run | The Windows cause (DEV-160) |

## Conflicts found (not resolved here)

1. **DQ-21 is open,** but FEATURES ANIM-04 already says that applying a preset bakes editable keys.
2. **PQ-08 is open:** the transform-only presets "to be listed by the UI/UX reviewer". Of the design's 18, only three apply to all layers: Slide in, Fade out and My bounce path. The other 15 need a rig or a sprite.
3. **The scenario runs "on both hardware tiers",** but B-05 and B-06 are open. ROADMAP §6 reads this as each MVP platform and tier available.
4. **Steps 8 to 10 use Ctrl shortcuts.** On macOS the Ctrl or Cmd choice is DEV-034, still open; the app treats Ctrl and Cmd alike (`EditorScreen.tsx:82`).
5. **REQ-04 AC2 names a menu accelerator,** but the app has no menu (M2). AC1 also needs Help, and AC5 needs workspaces (SYS-07, Should†).
6. **REQ-02 AC1 expects "Custom range 00:12–00:36" in Export.** The Export dialog lists "In/out range" (`app/src/renderer/features/export/ExportDialog.tsx:124`), accepted in M4 as "PASS for the MVP ranges".
7. **The fixture pack needs "2 English dialogue WAV files".** The MVP ships no voice model, and no licensed recordings exist in the repository.
8. **The development machine is now Windows.** M0 to M6 were verified on macOS. On Windows, 13 e2e tests fail on `main` as well as on M6, and the FFmpeg-based e2e files are skipped because they look only at macOS paths (M6 report §6.1).
9. **DEV-057 and DEV-059 depend on DEV-055,** which is In progress (its M0 part is done).
10. **SYS-06 AC3 depends on DQ-24** (open), which is about the Voice and Subtitles screens; neither is in the MVP build.

## Scope

**Option A (recommended): what the scenario needs, then the scenario.**
1. **Fixture pack (DEV-002):** generated by a script and committed: the background, two cut-out characters with at least 5 parts, 2 expressions and 2 mouths each, two WAV files, one unsupported file, and the Khmer and Korean lines.
2. **Text layers (DEV-082: ANIM-05, SYS-06 AC1 and AC2):**
   - add a text layer in the editor; the inspector sets font (Inter, Noto Sans Khmer, Noto Sans KR), size, colour and alignment;
   - the stage draws it in the editor, Preview and export;
   - a reference-image test on the canvas and on an exported frame, then the native-reader review (Needs approval 8).
3. **Motion presets (DEV-082: ANIM-04):** the PQ-08 list in the Library's Motion tab and in the editor. Applying one inserts editable keys over the chosen range as one undo step named after the preset; speed, loops and direction change the keys.
4. **Shortcut registry (DEV-057: SYS-03):** one registry for the existing shortcuts; rebinding with Replace or Cancel on a conflict; no single-letter shortcut while typing; the command palette (Ctrl+K); tooltips from the registry.
5. **Settings (DEV-059, subset):** a settings service in main (DEC-023, PROPOSED) with atomic writes in the app data folder; a reduced Settings screen with the Shortcuts section.
6. **The scenario (DEV-160):**
   - one e2e test runs the ten steps on the fixture pack, with the fallbacks;
   - it adds the open checks: layers-panel reorder with one undo (TIME-01 AC1), trim snapping (TIME-02), sync in the editor and Preview (AUDIO-01), expression swaps in export (CHAR-03 AC2) and camera framing (CAM-02);
   - it records the measured values that have no threshold yet (scrub time against TE-03, sync offset);
   - on Windows: the e2e FFmpeg lookup, the temp-folder clean-up, and the causes of the image and relaunch failures, so the scenario runs here as well as on macOS (Needs approval 7).

**Option B: every remaining Must before release.** Option A plus SYS-01, SYS-02, SYS-04 and SYS-08 (DEV-055, DEV-056, DEV-058, DEV-061), the rest of SYS-05, and EXPORT-02, TASK-02 and TASK-03 (DEV-110). Too large for one milestone; recommended as a separate milestone before M9.

## Design (proposed DD-21 and DD-22)

- **DD-21 (DQ-21):** applying a motion preset bakes editable keys; no live modifier.
- **DD-22, reduced screens in M8:**
  - Settings shows only the Shortcuts section (`settings-shortcuts.png`); the other sections are listed as planned;
  - the Library's Motion tab (`library-motion.png`) shows only the PQ-08 presets;
  - text is added from the editor and edited in the inspector; the Text & subtitles tab of Audio & Text (Could) is not built.

## Security

- **New:** a settings file in the app data folder, and IPC channels to read and change it. The file is schema-validated, size-limited and written atomically; a corrupt or newer file is reported, not overwritten.
- **Fonts are bundled** (SYS-06 AC1); the outbound-request test (DEV-050) covers text rendering too.
- No new child process. The Windows fixes may touch the tool lookup (DEC-044) and must keep "nothing comes from PATH" for packaged builds.

## Not in M8 (option A)

- SYS-01, SYS-02, SYS-04 and SYS-08; the rest of SYS-05; SYS-07; EXPORT-02, TASK-02, TASK-03; STORY-01; AUDIO-03.
- SYS-06 AC3 (DQ-24); voice and lip sync (gated); the release items (DEV-033, DEV-034, B-05, B-06, SR-51).

## Acceptance criteria expected to stay PARTIAL

- **"Both tiers":** the platforms available only (B-05, B-06).
- **REQ-04:** AC1 without Help, AC2 without a menu accelerator, AC5 without workspaces.
- **ANIM-05 AC2:** until the native-reader review is done.
- **The scenario's "from TE-xx" thresholds:** values are recorded without a pass mark (MVP_SCOPE §4).

## Files to change

- **`app/src/shared/`:** command IDs and default keys; motion presets and their key generation; settings and IPC schemas.
- **`app/src/main/`:** a settings service; IPC handlers; any fix the Windows failures need.
- **`app/src/renderer/`:**
  - `stage/`: text display items;
  - `features/editor/`: add text, the text inspector, presets, the registry in place of the key handler;
  - `features/library/`: the Motion tab;
  - `features/settings/` (new): the Shortcuts section;
  - the command palette; `shell/screens.ts`: Settings becomes built.
- **`app/e2e/`:** the fixture pack and generator; the scenario test; the FFmpeg lookup and clean-up.
- **Docs:** task records, evidence, TASKS.md, DD-21 and DD-22, an M8 report, notes on DEC-023 and DEC-044, SECURITY §3.

## Dependencies to install

None planned. The fonts are already dependencies (`@fontsource/noto-sans-khmer`, `@fontsource/noto-sans-kr`). If canvas text needs the font files in another form, I will ask first.

## Risks

- **Size.** Four features, the scenario test and the Windows fixes. Each step is committed separately.
- **Khmer shaping on the canvas and in export is NOT VERIFIED.** It is checked first, with a reference-image test, before the text inspector is built.
- **The Windows failures** may be real bugs in M1 to M3 code; their size is unknown until each is examined.
- **Moving every shortcut into the registry** could break existing keyboard behaviour; the M2 and M3 keyboard tests guard it.

## Verification

| Check | Command |
|---|---|
| Type check, import rules, unit and component tests | `pnpm -C app check` |
| Build and desktop tests | `pnpm -C app build && pnpm -C app test:e2e` (Windows and, when available, macOS) |
| The scenario | the new scenario e2e test, ten steps, on the fixture pack |
| Text | reference images on the canvas and an exported frame; native-reader review |
| Task records and completion | `validate_task.py` on each record; `check_completion.py` |
| Docs and design baseline | `python3 tools/docs/check_docs.py`; `python3 design/tools/verify/verify_package.py --no-write` |
| Design | Compare with `08-main-editor.png`, `library-motion.png`, `settings-shortcuts.png` and `main-command-palette.png` |

Reviews: security (the settings service and channels), UI (the new screens against the screenshots), QA (the scenario test), architecture (the registry and the presets); technical research before any claim about Khmer shaping.

## Needs approval

1. **Scope:** option A (recommended) or option B.
2. **New IDs:** DEV-082 (the M8 part of MS-04: ANIM-04, ANIM-05, SYS-06 AC1 and AC2) and DEV-160 (MVP integration: the MVP_SCOPE §4 scenario and the Windows fixes it needs), added to TASKS.md.
3. **DQ-21:** presets bake editable keys, recorded as DD-21. Recommended: yes.
4. **PQ-08:** the three all-layer presets (Slide in, Fade out, Bounce), with the UI/UX reviewer confirming the list. Recommended: yes.
5. **Waive DEV-055** as a dependency of DEV-057 and DEV-059, as DEV-061 was waived in M3 and M4.
6. **The two WAV files:** generated tones with marked onsets, which serve the sync checks but are not speech (recommended); or English recordings you supply under a licence that allows committing them.
7. **Platforms:** verify on Windows on this machine and fix what the scenario hits there (recommended), plus a macOS run when that machine is available. On macOS, Cmd stands in for Ctrl until DEV-034 is settled.
8. **The native-reader review** of the Khmer and Korean lines (ANIM-05 AC2): who does it?
9. **Branch and commits:** `feat/req-04-mvp-integration`, a commit after each step, then a push and pull request when M8 is ready.

## Change history

| Date | Change |
|---|---|
| 2026-12-14 | Created (M8, task plan) |
| 2026-12-14 | Approved by the owner as recommended (option A) |
| 2026-12-16 | M8 approved by the owner (M8 report §12) |
