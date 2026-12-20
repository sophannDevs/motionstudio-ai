# Production interaction specification

The production rules for how MotionStudio AI behaves, written on top of the approved design. The approved behaviour is in the design package's interaction spec, [design/docs/INTERACTION_SPEC.md](../../design/docs/INTERACTION_SPEC.md) (14 sections). It stays the reference and is not copied here. This document adds what production needs: resolutions of the known gaps, rules for real data and real failures, and the open design questions.

- **Status:** DRAFT · **Responsible role:** UI/UX Reviewer · **Approver:** project owner · **Date:** 2026-12-11
- **Precedence:**
  1. Approved requirements (REQ-xx).
  2. The approved design.
  3. This document.

  Items marked **PROPOSED ADDITION** extend the approved design. They need the owner's approval, and once approved they are recorded in `design/docs/` (CLAUDE.md, design decisions).
- **Related:**
  - [SCREEN_SPECIFICATIONS.md](SCREEN_SPECIFICATIONS.md) · [UI_UX_DESIGN.md](UI_UX_DESIGN.md) · [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md)
  - [ANIMATION_ENGINE.md](../04-engines/ANIMATION_ENGINE.md) · [TIMELINE_ENGINE.md](../04-engines/TIMELINE_ENGINE.md) · [AI_ENGINE.md](../04-engines/AI_ENGINE.md)
- **Evidence:** a UI/UX reviewer agent read the design package on 2026-12-11 and supplied the analysis and citations. The lead spot-checked 14 of the citations against the files, and all 14 matched.

**Citation aliases** (all paths under `design/docs/`):

| Alias | Document |
|---|---|
| IS | INTERACTION_SPEC.md |
| SI | SCREEN_INVENTORY.md |
| DS | DESIGN_SYSTEM.md |
| RQ | PRODUCTION_HANDOFF_REQUIREMENTS.md |
| PL | PROTOTYPE_LIMITATIONS.md |

## 1. Rules that apply everywhere

1. **One project state.**
   - Every screen reads and writes the same project store; no screen keeps a private copy (RQ:42).
   - Edits appear in every other screen without reload (REQ-01 criteria 1 and 2).
   - This resolves the prototype's shared-state limitation (PL:36-45).
2. **Project duration replaces the fixed 60 s.**
   - The prototype hard-codes 60 s for clamps, snapping, subtitles and the range (IS:94; SI:537; SI:611). Production uses the project's duration everywhere.
   - Shortening a project below existing content asks how to handle the overflowing clips (§3).
3. **Time is frame-accurate.**
   - Every time edit snaps to a frame boundary at the project frame rate (RQ:63).
   - The stored unit is defined in [PROJECT_SCHEMA.md](../03-architecture/PROJECT_SCHEMA.md) §4.
4. **Real states on every screen.** The prototype has none of these; [SCREEN_SPECIFICATIONS.md](SCREEN_SPECIFICATIONS.md) lists them per screen:
   - project or route loading;
   - an error boundary;
   - missing media with relink (RQ:246);
   - save failed (RQ:238);
   - crash recovery (RQ:237).
5. **The Simulated badge shows only while something is simulated.**
   - It stays part of AppHeader, with its explanation, as REQ-12 AC5 requires (RQ:292; RQ:285).
   - Production builds use real services, so the badge never appears there. Development builds that run the demo drivers show it.
   - A feature that is not real in a build is disabled with a reason, never shown as simulated.
6. **Tab lists support ←, →, Home and End** (RQ:292; H16).
7. **Out-of-scope features are disabled, not hidden.** A Could or Deferred feature that has an entry point in the approved layout appears disabled, with a one-line reason such as "Available in a later version". Copy never implies the feature works.

## 2. Canvas

**Design baseline:** IS §1.
**Production rules:**
- **Geometry is stored in document units.** Positions are pixels in the project's resolution, with the origin and axes defined in [ANIMATION_ENGINE.md](../04-engines/ANIMATION_ENGINE.md) §3. The prototype stores stage percentages and shows pixels (IS:16). The inspector shows the stored value.
- **Rendering:**
  - The stage renders through the engine renderer (REQ-07), not DOM elements.
  - Preview resolution (Full, ½, ¼) changes rendering only, never document values.
- **Locked layers ignore pointer edits.** They show the lock cue; dragging them gives the "locked" message (IS:29).
- **PROPOSED ADDITION: canvas navigation.**
  - pan with Space-drag and the middle mouse button;
  - zoom with Ctrl+wheel;
  - fit with Shift+1 (if free in the registry);
  - marquee selection;
  - moving several selected objects together.

  These are absent from the design (IS:43-44; IS:80).

## 3. Timeline

**Design baseline:** IS §2.
**Production rules:**
- **Layers and tracks: one visual layer has exactly one visual track** (REQ-03).
  - Track order is layer order (§4).
  - Audio tracks form a separate ordered list (RQ:81).
  - Clips cannot be dragged between visual tracks of different layers. This removes the prototype's cross-track moves (IS:95).
- **Overlaps.** Moving or trimming a clip so that it overlaps another clip on the same track is refused, with a visible snap-back and a message. Overwrite, ripple and roll editing are PROPOSED ADDITIONS for later milestones; the design has none (IS:98).
- **Trimming.**
  - Trimming keeps a minimum clip length of one frame. The prototype's 0.3 s minimum (IS:101) becomes a design question only if the owner wants it kept.
  - Keyframes inside a trimmed clip keep their absolute times. Keys outside the visible range stay stored and show as an overflow marker.
- **The in/out range** is project state, shared with Preview and Export (§14; REQ-02).
- **Track collapse and expand** are view state: not in undo, saved per project view.
- **Shortening the project** below the end of existing clips shows a dialog offering to trim the clips or keep the duration. Nothing is trimmed silently.
- **Keyboard alternatives for drag operations** (WCAG 2.5.7):
  - clip move with Alt+← and Alt+→ (one frame) or Shift+Alt (one second);
  - trims through the inspector's start and end fields.

  The exact keys come from the registry (§9).

## 4. Layer management

**Design baseline:** IS §4.
**Production rules** (resolution of **E19**):
- **Z-order lives in one place.** The scene graph holds a single z-order. The Layers panel and the visual tracks are two views of it (RQ:80-82):
  - dragging in either view reorders both;
  - groups move as one;
  - undo restores both views in one step (REQ-03 criterion 3).
- **Camera stays pinned at the top** of the visual tracks. No track is ever created above Camera (REQ-03 criterion 4).
- **Where a new track goes:** directly above the selected track (RQ:83). This conflicts with the design spec, where a new track goes after the last track of its kind (IS:148); REQ-03 wins under the precedence rule. **Decided (DQ-16, owner, 2026-12-13; DD-17):** as REQ-03.
- **Visibility and lock are one property each,** shared by the layer and its track (RQ:84).
  - **Meaning of lock** (decided, DQ-16, DD-17): it blocks every edit path, including canvas, inspector, clips and AI plans (IS:218). That is the stricter of the two existing rules (IS:145).
- **Group collapse** is view state.
- **Re-parenting** a layer or a character part is an undoable command. It has no undo in the prototype's Character Studio (`docs/02-design/SCREEN_ASSESSMENT.md`, SCR-04).

## 5. Keyframes and motion presets

**Design baseline:** IS §3.
**Production rules:**
- **Interpolation:**
  - keyframes interpolate per property with the design's eases: linear, in, out, in-out, hold and custom bezier;
  - values clamp outside the first and last key, as the prototype does (verified, MAIN-04).
- **Which properties can be keyed:** in the MVP, every transform property of a visual layer and the camera; audio clip gain is a later addition (IS:169).
- **Keyboard key movement:** the selected keys move by one frame with Alt+, and Alt+. (bindings from the registry).
- **Motion paths:** editable once motion paths ship. They are display-only in the prototype (IS:191).
- **Motion presets: recommended model** (open in DQ-21):
  - applying a preset **bakes editable keyframes** into the selected layer over the chosen range;
  - the inserted keys are one undoable command named after the preset;
  - nothing stays linked to the preset afterwards.

  The preset's parameters (speed, cycle, loops, direction, and path where available) come from the Library (SI:174). Blend and Custom path were simulated (SI:207) and are not in the MVP.

## 6. Drag and drop

- **Import:**
  - files dropped from the operating system onto Library or onto the editor's media rail are imported through the asset service (copy or link, per Settings);
  - unsupported files are listed with their reason;
  - a partial import reports which files failed.
- **From the library:** dragging a Library card onto the canvas or a track creates a layer or clip at the drop point. The prototype has no drop target (SI:181).
- **Feedback:** drop targets show allowed or refused with an icon and text, not colour alone (IS:150).
- **Cross-screen drag** is not supported. Navigating carries the selection instead (§12).

## 7. Selection

- **Three selection kinds:** layers, clips and keyframes are separate, as in the design (IS:22, IS:89, IS:182).
- **Selecting a clip selects its layer,** and the reverse also holds; keyframe selection is scoped to the selected layer.
- **Range selection:**
  - Shift extends a range in every list: Library, Layers, Storyboard. The prototype's Library toggles instead (SI:181).
  - Ctrl toggles a single item.
- **Undo and redo restore the selection** that the command recorded. The prototype clears it (IS:512).
- **Persistence:** selection is view state. It is not saved and not in undo as an edit of its own.

## 8. Property editing

- **One merge rule.** Repeated edits of the same property within **1.5 s** merge into one undo step (IS:512; DEC-002). This applies everywhere; Storyboard's 2.5 s window (SI:378) is not kept.
- **Units:** number fields show units and enforce the design's ranges, such as scale 1–1000 % and camera rotation ±15° (IS:164-165). Out-of-range input is corrected with an inline message, never silently (REQ-02 criterion 4 sets the pattern).
- **Undo coverage:** subtitle text, timing, speaker and audio values become undoable. They have no undo in the prototype (SI:632).
- **Read-only:** fields of locked layers are read-only and show the lock cue.

## 9. Keyboard shortcuts

**Design baseline:** IS §12. Resolution of **E45** and H02, H17:
- **One registry** maps action ID, default binding and scope (global, editor, timeline, canvas, dialog). It feeds menus, tooltips, the command palette, Help and Settings (RQ:106-108).
- **Typing never triggers shortcuts.** Single-key shortcuts never fire in inputs, text areas, selects, contenteditable elements or during IME composition (`isComposing`) (REQ-04 criterion 4).
- **Key matching:**
  - Letter shortcuts match the physical key, so Khmer and Korean keyboard layouts still work.
  - This rule comes from the reviewer's analysis, not from the design, and is to be verified in TE-08.
- **These commands act directly** instead of opening the palette (H17; IS:528-533):
  - Ctrl+N new project;
  - Ctrl+O open;
  - Ctrl+E export;
  - Ctrl+, settings;
  - Ctrl+Shift+V paste special.
- **J/K/L shuttle.** The requirement's option (b) uses Shift+L, which is already Lock layer (IS:542). **Decided (DQ-17, owner, 2026-12-11; DD-08):**
  - keep K = add keyframe, L = loop and Shift+L = lock;
  - bind shuttle to Alt+J and Alt+L, with Space as play and pause;
  - record the result in the registry and in Help.
- **Same key, different screens.** These meanings are scoped, never global:
  - N is snapping in the editor and a new note in Preview;
  - [ and ] step keyframes in the editor and change brush size in Characters.

### 9.1 macOS map (DEV-034, owner's answer of 2026-12-19; PROPOSED until the code follows)

**Owner confirmation (2026-12-20):** the owner confirmed this map as written ("confirm the Cmd shortcut map"). Of the three code changes below, the owner chose only the second. **Made (2026-12-20):** change 2, `Mod` is Cmd only on macOS: `chordFromKey(e, mac)` in `app/src/shared/shortcuts/binding.ts`, with `IS_MAC` from `app/src/renderer/shortcuts/platform.ts`, used by the dispatcher and the Settings recorder; Ctrl plus a key names no chord on macOS, so Ctrl+K and the others keep their text-editing meaning. Tested: a unit test, and the full e2e suite on this Mac with `ControlOrMeta` key presses (120 passed, 1 skipped), plus an e2e check that Ctrl+K does not open the palette. **Not made, not chosen:** changes 1 (platform key text, so the Mac still shows Ctrl+Z) and 3 (reserve Cmd+H, Cmd+M and the system keys). The hand test of the macOS menu keys on a real keyboard has not been done.

**Rule.** On macOS, Cmd takes the place of Ctrl in every binding that is written with `Mod` (`app/src/shared/shortcuts/binding.ts`). There are no extra macOS-only shortcuts, and nothing else changes. Bindings are physical keys (`KeyboardEvent.code`), so the keys stay in the same place on every layout.

**Counts** (a script over `app/src/shared/shortcuts/actions.ts`, 2026-12-19): 47 actions; 15 have a `Mod` default and map to Cmd; the other 32 use no Ctrl and are the same on both systems. The 15 are listed below. **Update, 2026-12-20 (DEV-182):** two fixed actions were added, Copy keys and Paste keys, so a script over the same file now counts 49 actions, 17 with a `Mod` default (the 15 below and these two, which are in the second table).

| Action | Action ID | Scope | Windows | macOS | Works while typing |
|---|---|---|---|---|---|
| New project | project.new | global | Ctrl+N | ⌘N | yes |
| Open project | project.open | global | Ctrl+O | ⌘O | yes |
| Save | project.save | global | Ctrl+S | ⌘S | yes |
| Export | project.export | global | Ctrl+E | ⌘E | no |
| Undo | edit.undo | global | Ctrl+Z | ⌘Z | no |
| Redo | edit.redo | global | Ctrl+Shift+Z, Ctrl+Y | ⇧⌘Z, ⌘Y | no |
| Duplicate | edit.duplicate | editor | Ctrl+D | ⌘D | no |
| Group layers | layer.group | editor | Ctrl+G | ⌘G | no |
| Ungroup | layer.ungroup | editor | Ctrl+Shift+G | ⇧⌘G | no |
| Bring forward | layer.forward | editor | Ctrl+] | ⌘] | no |
| Bring to front | layer.front | editor | Ctrl+Shift+] | ⇧⌘] | no |
| Send backward | layer.backward | editor | Ctrl+[ | ⌘[ | no |
| Send to back | layer.back | editor | Ctrl+Shift+[ | ⇧⌘[ | no |
| Command palette | app.palette | global | Ctrl+K | ⌘K | yes |
| Open Settings | app.settings | global | Ctrl+, | ⌘, | yes |

Added by DEV-182 (2026-12-20), fixed because Cmd+C and Cmd+V are reserved (DD-23), editor scope, never while typing:

| Action | Action ID | Scope | Windows | macOS | Works while typing |
|---|---|---|---|---|---|
| Copy keys | edit.copy | editor | Ctrl+C | ⌘C | no |
| Paste keys | edit.paste | editor | Ctrl+V | ⌘V | no |

Both act only when keys are selected (copy) or copied (paste); otherwise they pass the key on, so copy and paste elsewhere keep their meaning. **Not verified on a real Mac:** the app's macOS Edit menu (`app/src/main/menu.ts`) also owns Cmd+C and Cmd+V through its roles, and whether the page receives those key presses before the menu acts has not been tested; the e2e key presses do not go through the native menu. The Edit menu and the Inspector offer the same actions without a key.

**Key text on macOS** follows Apple's order: Control, Option, Shift, Command, then the key (⌃⌥⇧⌘Z). Spoken names read "Command", "Option" and "Shift" (DD-26). Backspace reads ⌫ and Delete ⌦. Both the key text and the spoken name come from one function, so REQ-04 AC1 ("the same key text everywhere") still holds.

**Checked against SYS-03 and REQ-04.**
- AC1 and AC2 (one registry, rebinding reaches behaviour, menu and tooltip): the registry needs no change, but the key text must come from one place. `ShortcutsSection.tsx:60` builds its own text and `TextInspector.tsx:37` hard-codes "Ctrl+Enter"; both need the macOS form.
- AC3 (conflicts): unchanged, scopes do not depend on the platform.
- AC4 (single keys never fire while typing): unchanged. On macOS, Option plus a letter types a character, and the typing guard already blocks every binding without Cmd or Ctrl in a text field.
- The J/K/L decision (DQ-17) stands: shuttle is Option+J and Option+L (the same `Alt+KeyJ` and `Alt+KeyL`).
- Not in the registry yet, so not mapped: Ctrl+Shift+V paste special (named in the list above) and the tool and ruler actions. The clipboard actions that exist are Copy keys and Paste keys (DEV-182, above).

**Conflicts with macOS itself.**
- The macOS menu already holds Cmd+Q, Cmd+W (Close), Cmd+H (Hide), Cmd+M (Minimize), and Cmd+Z, Cmd+Shift+Z, Cmd+X, Cmd+C, Cmd+V and Cmd+A through its roles (`app/src/main/menu.ts`). The reserved list has Cmd+Q, Cmd+W and the clipboard keys; **Cmd+H and Cmd+M are not reserved**, so a user could bind them and they would not work.
- The system takes Cmd+Space, Cmd+Tab (Tab is already reserved), Cmd+Backquote and Cmd+Shift+3, 4 and 5. No default uses them. They should be refused in Settings on macOS, because they would never reach the app.
- No default conflicts with a macOS shortcut. Cmd+, is the standard Settings key on macOS.

**Code changes this map needs (not made; the owner decides).**
1. Key text and spoken names that depend on the platform (`bindingText`, `bindingSpoken`, `ShortcutsSection.tsx:60`, the text-inspector hint).
2. `Mod` is Cmd only on macOS. Today `chordFromKey` sets `mod` for Ctrl **or** Cmd on every platform (`binding.ts`, `e.ctrlKey || e.metaKey`), so on a Mac Ctrl+K, Ctrl+N, Ctrl+O and Ctrl+S would also fire, and in a text field they would take the place of the macOS editing keys (Ctrl+K deletes to the end of the line, Ctrl+N and Ctrl+O move or open a line). This is read from the code, not tested.
3. Reserve Cmd+H and Cmd+M, and the system keys above, on macOS.

**Not verified.** Whether the macOS menu's Undo, Redo, Cut, Copy, Paste and Select all take Cmd+Z and the others before the page sees the key, which would stop the project's own undo from running. It needs a hand test on the packaged macOS build with a real keyboard (Playwright sends keys through the browser and does not pass the menu). Also not tested: Cmd shortcuts with the Khmer and Korean input sources, and with an IME open.

## 10. Undo and redo

**Design baseline:** IS §11.
- **One history per project** covers every screen that edits project data (RQ:44). It replaces the prototype's five undo mechanisms (`docs/03-architecture/SHARED_STATE_ASSESSMENT.md` §7).
- **What an entry holds:** a named command with an ID (DEC-002).
  - A toast's Undo reverts **exactly** the command it announced, and only while that command can still be reverted cleanly (H18; REQ-06).
  - The Edit menu shows "Undo <command name>".
- **What is not in history:**
  - view state: selection, playhead, zoom, panel sizes, collapse;
  - app settings;
  - the background task queue.
- **Depth.** Decided (**DQ-04**, owner, 2026-12-11; DD-13): default 100, with the Settings range 50–500 kept, and patch-based history so that depth costs little memory. This changes the Settings default of 200 (PA-01).
- **AI changes** apply as one undoable command per applied plan (§11).

## 11. AI-generated changes (Should: AI Director)

**Design baseline:** IS §6. The full pipeline is in [AI_ENGINE.md](../04-engines/AI_ENGINE.md).
- **The flow:** prompt → plan → review → apply.
  - Nothing changes the project before the user applies the plan.
  - Applying is **one** undoable command (IS:349).
- **The plan is validated twice:**
  - against the schema when it arrives;
  - against the **current** project version at Apply time (IS:353). A plan made stale by edits since it was generated shows which steps no longer apply.
- **Locked layers and manual edits are respected** (IS:341-342). The plan marks the affected steps as blocked, with the reason.
- **Failure states** (absent from the prototype except for a 14B-model error, IS:326):
  - model not installed;
  - runtime not running;
  - timeout;
  - invalid output;
  - cancelled.

  Each has a message and a next action.
- **The AI never silently overwrites user work.** Steps that replace existing keys or clips say so in the review.

## 12. Cross-screen navigation

**Design baseline:** IS §13. Resolution of **X01**, **C06** and **S10**:
- **Typed routes with tab and item parameters** (RQ:129). For example:
  - `/library/motion`;
  - `/characters/:id/rigging`;
  - `/voice/lipsync?line=`;
  - `/models/tasks?task=`;
  - `/editor?scene=&t=`;
  - `/export?range=`;
  - `/export/manager?job=`;
  - `/settings/:section`.

  The route catalogue is in [UI_UX_DESIGN.md](UI_UX_DESIGN.md) §4.
- **Links land where they say.** Every link whose label names a tab or item opens exactly there. A test checks each link's label against the selected tab (REQ-05 criterion 1).
- **Leave guard.**
  - Any source triggers it: header, Workflow bar, menus, palette, Alt+←, window close (RQ:131).
  - Screens register a "dirty" check, and the prototype's inline "Leave X for Y?" with Stay focused is kept (IS:605).
  - In the MVP it guards unsaved mask edits, dialogs with edits and in-flight AI requests.
  - Saved project work needs no prompt, because the editor autosaves.
- **Back and forward** between screens with Alt+← and Alt+→ (RQ:132). Back targets and labels come from history, so Character Studio no longer always says "Back to editor" (S38).
- **Restoring the route:** reloading the window restores the current route (REQ-05 criterion 4).
- **Selection travels.** For example, Library's "apply to selected layer" acts on the editor's selection. "Add to current scene" uses the scene at the playhead, not a fixed scene (SI:284; IS:339).
- **Workflow bar.**
  - Steps show completion derived from project data, with an icon and text.
  - Unavailable steps (Deferred or Could features) are disabled with a reason, and Back and Next skip them.
  - **DQ-13** (unavailable steps) was decided on 2026-12-11 as recommended (DD-02). **DQ-25** (completion rules) is open.

## 13. Notifications

**Design baseline:** IS §14 and DS §10. Resolution of **X24** (and H05, H11, H18, H20):
- **One API:** a single notification provider and `toast({kind, message, action?, undo?, duration?})` for every screen (RQ:149; REQ-06 criterion 1).
- **Durations.** Recommended (open in **DQ-05**):
  - 2.6 s for plain toasts and 5 s with an action (DS:356);
  - errors stay until dismissed;
  - every kind has a Dismiss control;
  - hover or focus pauses the timer (RQ:150).
- **Several toasts:**
  - The design says a new toast replaces the old one (DS:355; IS:620). The production note says they queue.
  - **Recommended:** a queue that shows one toast at a time. Undo stays available from the Edit menu after the toast leaves. Part of DQ-05.
- **Persistent banners, not toasts,** for:
  - "Save failed";
  - "Autosave failed";
  - "Recovered project; review changes".

  These stay until resolved (RQ:238).
- **Long work** reports through the task service. Toasts only announce start, finish and failure, with a link to the task (RQ:153).
- **Failures are never swallowed.** For example, a subtitle export error is reported (H20; IS:431).
- **Announcements:** errors use `role="alert"`, other toasts `role="status"` (REQ-06 criterion 3).

**As built (2026-12-17, DEV-058).** DQ-05 is settled as DD-28 in `design/docs/DESIGN_DECISIONS.md`: a new toast replaces the one shown, and errors are kept apart so they never hold back an Undo toast. There is no queue. The API is `toast({ tone, title, detail?, action?, undo? })`, and callers cannot set a duration, so REQ-06's `duration?` is not offered. `undo` holds a history entry's ID. The engineering rules are in DEC-049. Open with the owner: the toast keeps the dark card surface, not the prototype's light, inverted one, because its colours are not design tokens.

## 14. Preview and export

**Design baseline:** IS §9 and §10. Resolution of **E18** and **X27**:
- **The range is one project field** (REQ-02):
  - Export opens with Custom range pre-filled from the editor's range, or Entire project when no range is set.
  - Editing Custom in Export changes the same field, as one undoable command.
  - Both screens clamp the range to the project on frame boundaries.
  - Choosing "Entire project" or "Single scene" in Export is a view choice and **does not clear** the editor's range.
  - Preview shows the range on its scrub bar and can loop it (RQ:64).
- **Preview renders frames from the engine.** It does not use a separate drawing: the prototype's Preview stage is a stand-in (PL:20). The quality options are the editor's: Full, ½ and ¼ (H19).
- **Export as a dialog or a page.** Decided (**DQ-18**, owner, 2026-12-11; DD-09): the Export settings are a modal dialog over the screen that opened it, with a focus trap, Esc and focus return (X27; REQ-12 criterion 2). The Export Manager is a page.
- **Pre-flight checks before export:**
  - missing media;
  - placeholder assets;
  - offline voices;
  - unresolved review notes.

  These blockers and warnings are listed, and blockers disable both submit paths (RQ:261; IS:473).
- **Free space, file names and cancellation:**
  - Free space is read from the disk at submit time. It is a fixed number in the prototype (IS:476).
  - An existing file is never overwritten without a choice.
  - Cancelling removes the partial file (REQ-11 criterion 3).
- **"Export now" while another export is running** queues behind it. Today it jumps ahead (IS:477). **Decided (DQ-22 queue part, owner, 2026-12-13; DD-19).** Whether exports take a GPU slot is still open.

## 15. Resolution summary: partly fixed findings and shared state

| Finding | Resolved in | Requirement | Needs a design decision |
|---|---|---|---|
| E18 range does not reach Export | §14 | REQ-02 | No |
| E19 layer and track order separate | §3, §4 | REQ-03 | DQ-16 |
| E45 no J/K/L shuttle | §9 | REQ-04 | DQ-17 |
| X01 links open default tabs | §12 | REQ-05 | No |
| X24 toast variants and timings | §13 | REQ-06 | DQ-05 |
| X07 per-screen task copies | One task service ([ARCHITECTURE.md](../03-architecture/ARCHITECTURE.md)); one status set | REQ-01 | DQ-03, DQ-22 |
| S10 Workflow bar skips the leave guard | §12 | REQ-05 | No |
| C06 link labels name the wrong tab | §12 | REQ-05 | No |
| C48 Khmer duration by syllables only in Voice | One text-metrics module ([DESIGN_SYSTEM.md](DESIGN_SYSTEM.md) §6) | REQ-12 | DQ-24 |
| X23 header bars differ | One AppHeader ([DESIGN_SYSTEM.md](DESIGN_SYSTEM.md) §4) | REQ-12 | No |
| X26 button heights | Button sizes 26/28/32 only, enforced by lint ([DESIGN_SYSTEM.md](DESIGN_SYSTEM.md) §4) | REQ-12 | No |
| X27 Export lacks Esc and focus trap | §14 | REQ-12 | DQ-18 |
| S38 button sizes; fixed "Back to editor" | §12; [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md) §4 | REQ-12 | No |
| Shared-state limitation (PL §2) | §1, §12; [ARCHITECTURE.md](../03-architecture/ARCHITECTURE.md) | REQ-01, REQ-05, REQ-10 | DQ-04 |

## 16. Open design questions

DQ-01 to DQ-12 are in [DESIGN_GAP_ANALYSIS.md](DESIGN_GAP_ANALYSIS.md) §7. DQ-13 to DQ-25 were added there in Phase 5 from this review. Each has a recommendation. On 2026-12-11 the owner decided DQ-03, DQ-04, DQ-08, DQ-13, DQ-14, DQ-15, DQ-17, DQ-18, DQ-19 and DQ-20 as recommended (`design/docs/DESIGN_DECISIONS.md`); the rest are open.

---

## Change history

| Date | Change |
|---|---|
| 2026-12-11 | Created in Phase 5 |
| 2026-12-11 | §1 rule 5 corrected: the Simulated badge stays in AppHeader (REQ-12 AC5) and shows only while something is simulated |
| 2026-12-11 | Checkpoint 1: DQ-04, DQ-13, DQ-17 and DQ-18 marked as decided; §16 updated |
| 2026-12-13 | DQ-16 decided by the owner (DD-17): new tracks above the selected one, lock blocks every edit, clips stay on their track |
| 2026-12-13 | DQ-22 queue part decided by the owner (DD-19): Export now queues behind |
| 2026-12-17 | DEV-058: §13 as-built note (DQ-05 settled as DD-28; the API without a duration; DEC-049) |
| 2026-12-19 | DEV-034: §9.1 macOS map (Cmd for Ctrl on the 15 `Mod` actions, key text, macOS conflicts, the code changes it needs; PROPOSED) |
| 2026-12-20 | DEV-034: the owner confirmed the §9.1 macOS map as written; the three code changes are still to decide |
| 2026-12-20 | DEV-034: §9.1 code change 2 (Cmd-only `Mod` on macOS) made and tested; changes 1 and 3 not chosen |
| 2026-12-20 | §9.1: Copy keys and Paste keys added to the shortcut map and counts (DEV-182); macOS native-menu behaviour marked not verified |
