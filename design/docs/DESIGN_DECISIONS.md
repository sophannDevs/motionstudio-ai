# Design decisions

The owner's decisions that change or settle the approved v2 design for production. The prototype in `prototype/project/` is not changed by any of them; it stays the approved reference. Each decision says what changes compared with the design documents in this folder.

- **Recorded by:** the project lead, at the owner's request
- **Approver:** project owner
- **Engineering detail:** `docs/02-design/` in the repository (UI_UX_DESIGN, INTERACTION_SPEC, DESIGN_SYSTEM, SCREEN_SPECIFICATIONS) and `docs/01-product/MVP_SCOPE.md`
- **Questions answered:** DQ-xx come from `docs/02-design/DESIGN_GAP_ANALYSIS.md` §7; PQ-xx and RA-xx come from `docs/01-product/`

## Decisions of 2026-12-11 (Phase 5, checkpoint 1)

The owner accepted each recommendation below as written.

| ID | Decision | What changes in the design | Answers |
|---|---|---|---|
| DD-01 | In the MVP, the character type "Rigged" is shown as **"Cut-out"**: part images with pivots, parenting, rotation limits and part swaps. Skeletal rigs, IK and auto-rig are deferred | Character Studio's type labels, the readiness checklist and the Rigging tab (reduced to pivots and parenting). INTERACTION_SPEC §5.3 and the readiness table no longer apply in full to the MVP | PQ-11 |
| DD-02 | The Workflow bar keeps its **nine steps**. Steps whose features are not in a build are disabled with a reason, and Back and Next skip them | SCREEN_INVENTORY SCR-15: a new "unavailable" state | DQ-13 |
| DD-03 | In the MVP, scenes are created, renamed and deleted as **segments on the editor's timeline ruler**. The Storyboard screen is not in the MVP | A new editing affordance on the editor's ruler | DQ-14 |
| DD-04 | Background tasks use **six statuses**: queued, running, paused, failed, done, cancelled | REQ-01 lists five; pause is required by REQ-11 and used by Export | DQ-03; RA-02 |
| DD-05 | Background jobs are limited **per resource class** (GPU, CPU-heavy, light), sized from the detected hardware; exports run one at a time by default | Replaces the single GPU slot limit of 2 in REQ-01 and its AC3 wording | RA-01 |
| DD-06 | Import **copies** files into the project by default; linking is an option | Settles REQ-10's "copies or links (user choice)" in favour of a copy default | RA-17 |
| DD-07 | The accessibility target is **WCAG 2.2 level AA**, with manual Narrator and NVDA passes. Three gaps in the design are fixed: input and chip borders below 3:1 contrast, selection shown by tint alone, and the 15 px ceiling on interface text size | DESIGN_SYSTEM: the `line/default` border, the selected-row style and the text-size range. The exact new values are proposed in `docs/02-design/DESIGN_SYSTEM.md` §8 and come back to the owner | DQ-20 |
| DD-08 | The J/K/L shuttle uses **Alt+J** (reverse) and **Alt+L** (forward); K stays as it is, L stays Loop, Shift+L stays Lock layer | INTERACTION_SPEC keyboard table | DQ-17 |
| DD-09 | The **Export tab is a modal dialog** over the screen that opened it; the **Export Manager is a page** | SCREEN_INVENTORY SCR-11: focus trap and Esc on the Export tab | DQ-18 |
| DD-10 | The MVP is **dark theme only**; Light and System are disabled with a reason | Settings › General | DQ-08 |
| DD-11 | The **interface-language selector is hidden** in the MVP; the interface is English | Welcome and Settings | DQ-19 |
| DD-12 | One custom canvas size limit applies everywhere: **Export's 16–7680 × 16–4320 px** | Home's New project dialog (was 16–8192) | DQ-15 |
| DD-13 | The undo depth defaults to **100**; the Settings range stays 50–500 | Settings default (was 200) | DQ-04 |

Still open (DQ-05 was settled as DD-28 on 2026-12-17): DQ-07 (delete confirmation), DQ-22 (whether exports take a GPU slot; the queue part is DD-19), DQ-23 (window below 1280×720), DQ-24 (Khmer duration estimates), DQ-25 (Workflow bar completion rules), and the earlier DQ-01, DQ-02, DQ-06, DQ-09 and DQ-11.

## Decisions of 2026-12-13 (M1 review, M2, M3 and M4 plans)

The owner accepted the recommendations in the M1 report §10 ("Approve M1 and all four decisions as recommended") in the M2 plan ("Approve M2 as recommended") in the M3 plan ("Approve M3 as recommended") and in the M4 plan ("Approve M4 as recommended").

| ID | Decision | What changes in the design | Answers |
|---|---|---|---|
| DD-14 | Home and the Asset Library ship **reduced in M1**. Each part left out arrives with the feature behind it: project thumbnails and favourites, filter chips, sort and the grid/list toggle, the "Jump into a workspace" row, the Library's workflow bar (with SYS-08), asset tags, folders and favourites, drop-to-import, and the "Step 1 of 9" header of the New project dialog. No placeholders are built | Home (`01-home.png`) and Library (`03-library.png`) differ from their screenshots until those features land; the screenshots stay the target | M1 report §10, item 3 |
| DD-15 | The editor (SCR-08) ships **reduced in M2**: header, left rail with Media, Backgrounds and Objects, the asset panel, the layers panel, the canvas with fit-to-window and the selection overlay, the Properties inspector and the status bar. Left out until their features arrive: timeline and playback bar, Animation and Effects tabs, Camera and Stage toggle, workflow bar, AI Director, task indicator, the other rail items, "Preview & review" and "Export". No placeholders are built | The editor differs from `08-main-editor.png` until M3 and M4; the screenshot stays the target | M2_PLAN "Reduced editor layout" (owner, 2026-12-13) |
| DD-16 | The timeline ships **reduced in M3**: the transport bar under the canvas, the timeline panel (toolbar with split, delete, snap and zoom; ruler with scene segments; playhead; in/out range; one track per visual layer with clips and key diamonds), the Camera and Stage toggle, and an Animation section for keys in the inspector. Left out until their features arrive: Overwrite and Insert, "+ Track", audio tracks, the workflow bar, the menus, Preview and Export, the AI Director | SCR-08 timeline and transport | M3 plan |
| DD-17 | **Tracks follow REQ-03:** a new track goes directly above the selected track and never above the camera; lock blocks every edit (canvas, inspector, clips, keys); clips do not move between tracks in the MVP | INTERACTION_SPEC §4 | DQ-16 |
| DD-18 | Preview and Export ship **reduced in M4**. Preview: stage, scrub bar and transport, the quality list, the range, safe areas, and an aside with the Export check. Export: a modal with the platform presets, file name, Save to, quality, a preview frame and the check result; other formats shown disabled with a reason. Audio tracks sit under the visual tracks in the editor's timeline. Left out until their features arrive: review notes, the workflow bar, Advanced encoding, Add to queue, estimates, the Export Manager, the Audio & Text screen. Added at M4 approval (owner, 2026-12-13, M4 report §10): Preview without the subtitles toggle, the speed select and the fullscreen button; the Export dialog without a preview frame, with the folder chosen in the system save dialog at "Export now" | `10-preview.png`, `11-export.png` and `08-main-editor.png` differ until M4b; the screenshots stay the target | M4 plan |
| DD-19 | **"Export now" while another export runs queues behind it**; one export runs at a time. Presets whose aspect differs from the project are shown disabled with the reason "Needs reframing, available in a later version" | INTERACTION_SPEC §14; EXPORT_ENGINE §1 | DQ-22 (queue part) |
| DD-20 | Character Studio ships **reduced in M6**: the cast list with "+ New", the title with type and readiness badges, and the tabs Overview, Body parts, Rigging (pivots, parents, rotation limits) and Expressions (expression, mouth and pose sets). Types show as Static and Cut-out (PQ-11). Left out until their features arrive: Appearance · Cutout, Voice, Lip Sync, Animations, Auto-rig, Detect pose, Segmentation, bones and IK, Test animation, the global library, the workflow bar | `04-characters.png`, `characters-rigging.png` and `characters-expressions.png` differ; the screenshots stay the target | M6 plan |

## Decisions of 2026-12-14 (M8 plan)

The owner approved the M8 plan as recommended ("approve as recommended", [M8_PLAN.md](../../docs/05-development/tasks/M8_PLAN.md)).

| ID | Decision | What changes in the design | Answers |
|---|---|---|---|
| DD-21 | **Applying a motion preset bakes editable keys** over the chosen range, as one undo step named after the preset. Presets are not live, linked modifiers | The Motion tab and the editor's preset action | DQ-21 |
| DD-22 | Screens ship **reduced in M8**: Settings shows only the Shortcuts section, with the other sections listed as planned; the Library's Motion tab shows only the MVP presets, the three that apply to all layers (Slide in, Fade out, Bounce); text is added from the editor and edited in the inspector, and the Text & subtitles tab of Audio & Text (Could) is not built | SCR-13, the Motion tab of SCR-03, SCR-08 | PQ-08 |

## Decisions of 2026-12-15 (DEV-057 and DEV-059 review)

The owner approved the review's recommendations for the shortcut registry, the command palette and the reduced Settings screen ("approve all decisions as recommended"). The engineering rules are in DEC-047 (`docs/08-decisions/DECISION_LOG.md`).

| ID | Decision | What changes in the design | Answers |
|---|---|---|---|
| DD-23 | **Reserved shortcuts.** Besides Esc and Tab, which the design reserves, these cannot be assigned: reload, developer tools, quit, the clipboard, select-all and undo keys, and any binding with Ctrl+Alt. Trying one shows a "reserved" message in the shortcut's row, a state the design does not show | The capture state of Settings › Shortcuts | — |
| DD-24 | **No AI Director or voice entries** in the MVP's command palette or shortcut list: no "Ask AI Director" row (`prototype/project/Main.dc.html:883`), and no AI Director or Generate voice actions (`Main.dc.html:788`). The AI Director is Deferred and voice generation is not built | The command palette and Settings › Shortcuts | — |
| DD-25 | **"Privacy & security"** is listed in the Settings navigation as planned, like the other unbuilt sections (DD-22), although SCR-13 does not list it for the MVP | The Settings navigation | — |
| DD-26 | **Palette accessibility** without a visual change: screen readers are told which result is highlighted and how many results match, and each shortcut is read as one name, for example "Control plus Shift plus Z" | The command palette and the key chips | — |
| DD-27 | **Command palette and Settings gear: accepted differences** from `main-command-palette.png` and the prototype header (owner, DEV-057 review): no leading icon on a palette row and no search icon in the input; a row's hint is its category, or "Go to" for a screen, not "File · opens Home"; the highlighted row uses the app's selected colour and rows are 32 px high; the editor and Preview headers carry the Settings gear icon, where the prototype header has the sliders icon. The AI Director text and the AI Director, voice and planned-screen rows stay out (DD-24) | The command palette's rows and input; the editor and Preview headers | — |

## Decisions of 2026-12-17 (DEV-058 plan)

The owner approved the DQ-05 answer on 2026-12-16 (`docs/05-development/tasks/MUST_GAPS_PLAN.md`, MG-1) and the DEV-058 plan on 2026-12-17 with the recommended answer to each question (`docs/05-development/tasks/DEV-058.md`, Task plan, Q1 to Q4).

| ID | Decision | What changes in the design | Answers |
|---|---|---|---|
| DD-28 | **Toast durations and stacking.** A plain toast stays 2.6 s, one with an action or Undo 5 s (DS:356); an error stays until dismissed. Callers cannot set a duration. The countdown pauses while the pointer or keyboard focus is on the toast. One toast is shown at a time, at bottom-centre: a new toast replaces the one shown (DS:355). Errors are kept apart: one error is shown with the current toast, later errors wait for it to be dismissed, so an error never holds back a delete toast's Undo. Every delete of layers, keys, clips, audio clips, assets, characters, parts, swap images and swap sets shows an Undo toast; a key removed with the diamond is a toggle and gets none | The production note's queue (RQ:149) is replaced by "replace, errors apart"; the 10 s delete toasts become 5 s | DQ-05 |

## Decisions of 2026-12-20 (DEV-186, Phase 12)

The owner approved the UI proposal [P12_DEV186_UI_PROPOSAL.md](../../docs/05-development/tasks/P12_DEV186_UI_PROPOSAL.md) on 2026-12-20 with the recommended answer to each question.

| ID | Decision | What changes in the design | Answers |
|---|---|---|---|
| DD-29 | **Six more motion presets, post-MVP (Phase 12).** The Library's Motion tab and the editor's preset buttons list nine presets: the three of DD-22 and Fade in, Pop in, Spin, Pulse, Shake and Float, which apply to every layer kind and bake editable keys as DD-21 says. The Library gains an **Emphasis** filter (Spin, Pulse, Shake, Float). The direction group is shown only for a preset that travels or turns. The six are new motions, not among the prototype's 18; `design/prototype/` and its screenshots are unchanged. The other 15 motions stay out (they need a rig or a sprite) | The Motion tab (SCR-03) and the editor's preset buttons (SCR-08) | ANIM-10 |
| DD-30 | **A value graph, post-MVP (Phase 12).** The timeline area has a **Dope sheet \| Curves** toggle. Curves shows one keyed property of the selected layer as a curve over time, with a point per key that can be dragged in time and value, its own zoom and pan, and the property's units as the Inspector shows them. While Curves shows, `+` and `−` zoom the graph. The approved timeline and the prototype are unchanged; the dope sheet stays the default. The view is not in the prototype and has no screenshot; it is reviewed against the dope sheet as built and the design tokens | The timeline (SCR-08) | ANIM-11 |
| DD-31 | **The value graph gains several properties, Bézier handles and multi-select (Phase 12).** The Curves view (DD-30) shows the layer's other keyed properties as dimmed curves, each fitted to the plot's height, with a Show checkbox per property; shows two handles for the outgoing segment of one selected key, drawn in time and value, which write a custom ease; and selects several keys with Shift+click, Shift+drag (a marquee) and a Select all keys button, moving them together. A plain drag on the empty plot still scrubs. The parts are not in the prototype and have no screenshot; they are reviewed against the segment graph (§3.5), the dope sheet and the Curves view as built | The timeline (SCR-08) | ANIM-11 |

## Decisions of 2026-12-22 (DEV-202, Phase 13)

The owner approved the UI proposal [P13_DEV202_UI_PROPOSAL.md](../../docs/05-development/tasks/P13_DEV202_UI_PROPOSAL.md) on 2026-12-22 with the recommended answer to each question.

| ID | Decision | What changes in the design | Answers |
|---|---|---|---|
| DD-32 | **A reduced AI Studio, rule-based (Phase 13).** AI Studio builds an animation from a finished Khmer script in four steps (Content, Asset mapping, Voices, Review and apply) with fixed rules and no model. It keeps the approved name, and shows "Rule-based · no AI model". Prompt and Topic modes, the storyboard step and objects stay out until a model passes its gate. The differences from the prototype are listed in the proposal §4; `design/prototype/` and its screenshots are unchanged | AI Studio (SCR-05) and its two entry points: the sidebar item and workflow step 4 | STORY-05 |
| DD-33 | **Cut out by hand (Phase 14).** Character Studio gets a Cut out tab that frames one drawing, cuts it into parts, places joints and tries poses, with no AI model. Model controls stay out until a background model passes its gate. The editor's inspector gets Wave, Point and Talk for cut-out characters, and characters can be exported and imported as packages. The differences from the prototype are listed in the proposal (`docs/05-development/tasks/P14_CUT_OUT_UI_PROPOSAL.md` §8); the prototype and its screenshots are unchanged. Accepted with DEV-211 (owner, 2026-12-23): once there are cuts the frame is locked, and "Frame again" starts the cuts over, where the proposal §3 says you can go back at any time; an empty part's message says "Restore or paint into it, or remove it" instead of "Cut it again or remove it". Accepted with DEV-213 (owner, 2026-12-23): importing a character is an icon button beside "+ New", named "Import character…", where the proposal §5 says an "Import…" text button, because the text did not fit the column | Character Studio (SCR-04) and the editor's character inspector (SCR-08) | CHAR-10 to CHAR-13 |

## Decisions of 2026-12-24 (Phase 15, slice 1)

The owner approved the UI proposal [P15_MOUTH_UI_PROPOSAL.md](../../docs/05-development/tasks/P15_MOUTH_UI_PROPOSAL.md) on 2026-12-24 with the recommended answer to each question.

| ID | Decision | What changes in the design | Answers |
|---|---|---|---|
| DD-34 | **Mouths follow the sound (Phase 15).** The editor's audio panel gets a Mouth section for one selected clip: a character choice and "Move mouth with this sound". AI Studio's mouth movement follows each line's sound, says it is not lip sync, and stops with the file's name when a sound cannot be read. An English line no longer shows the Khmer advice on Voiceover. The Talk gesture is unchanged. One addition to the proposal (owner, DEV-221 approval, 2026-12-24): AI Studio's Output panel names the script's languages (Khmer, English, or both) instead of always Khmer. The prototype and its screenshots are unchanged | The editor's audio panel (SCR-08), AI Studio (SCR-05) and Voiceover (SCR-07) | LIP-03, VOICE-09 |

## Decisions of 2026-12-25 (Phase 16, slice 1)

The owner approved the UI proposal [P16_TEMPLATES_UI_PROPOSAL.md](../../docs/05-development/tasks/P16_TEMPLATES_UI_PROPOSAL.md) on 2026-12-25 with the recommended answer to each question.

| ID | Decision | What changes in the design | Answers |
|---|---|---|---|
| DD-35 | **Templates you save, use and share (Phase 16).** The Library's Templates tab works with no project open and starts empty: no ready-made templates, favourites or "My templates" for now, and a still picture instead of a playing preview. New: a Save as a template dialog that names what is copied and asks which texts to fill in, Import and Export, a Library folder in Settings › Storage, and a Caption style section in the editor. In New project, "Create from template" hides the size fields, and the template chosen in the Library stays chosen. The differences from the prototype are listed in the proposal §8; the prototype and its screenshots are unchanged | Library (SCR-03), Home and New project (SCR-01), the project menu and the editor's right panel (SCR-08), Settings › Storage (SCR-13) | PROJ-06 to PROJ-08, ANIM-13 |

## Decisions of 2026-12-25 (Phase 16A, step 1)

The owner approved the UI proposal [P16A_IMPORT_UI_PROPOSAL.md](../../docs/05-development/tasks/P16A_IMPORT_UI_PROPOSAL.md) on 2026-12-25 with the recommended answer to each question.

| ID | Decision | What changes in the design | Answers |
|---|---|---|---|
| DD-36 | **Bringing in pictures, and a character library (Phase 16A).** The Library gets the approved drop area without SVG, video and fonts, a Folder button, tick boxes, and filters by how a picture is used instead of by file type; recently used, favourites, tags and folders stay out. New: a Sort into a character dialog, Edit for an expression's label, and a Clear plain backgrounds dialog for many pictures, which uses a fixed colour rule and never says "AI". "Library: Global library" on a character's Overview becomes Save to library and From library, which make copies. The differences from the prototype are listed in the proposal §7; the prototype and its screenshots are unchanged | Library (SCR-03), Character Studio (SCR-04), the editor's asset panel (SCR-08), Settings › Storage (SCR-13) | ASSET-05 to ASSET-07, CHAR-14 |

## Decisions of 2026-12-25 (Phase 16C, acting moves)

The owner approved the UI proposal [P16C_ACTING_MOVES_UI_PROPOSAL.md](../../docs/05-development/tasks/P16C_ACTING_MOVES_UI_PROPOSAL.md) on 2026-12-25 with the recommended answer to each question.

| ID | Decision | What changes in the design | Answers |
|---|---|---|---|
| DD-37 | **Acting moves (Phase 16C).** The editor's Gestures section, added with DD-33, gets Blink, Breathe and Walk beside Wave, Point and Talk. Point gets an arm height, and lowers the arm again by default; "Stay up" remains. Blink shows each picture's file name, the slider columns get wider, and the line under the button names what is replaced. Walk uses pictures; its choices for legs are described in the proposal but wait for the owner's decision on DEV-267. The differences are listed in the proposal §10; the prototype and its screenshots are unchanged | The editor's right panel (SCR-08) | CHAR-15, CHAR-16 |

## Decisions of 2026-12-25 (build from a plan)

The owner approved the UI proposal [BUILD_FROM_PLAN_UI_PROPOSAL.md](../../docs/05-development/tasks/BUILD_FROM_PLAN_UI_PROPOSAL.md) on 2026-12-25, together with its plan.

| ID | Decision | What changes in the design | Answers |
|---|---|---|---|
| DD-38 | **Plans in AI Studio.** The text box of step 1 also takes a story plan. The four steps stay. Step 2 adds places, sounds, shown pictures, what each person can do, voice-only narrators and what is missing; step 4 lists the shots in plain words and offers blinking, breathing and head movement. The Voiceover screen asks before Sync changes voices or scene lengths under a finished animation. The pill "Rule-based · no AI model" stays. The differences are listed in the proposal §8; the prototype and its screenshots are unchanged | AI Studio (SCR-05), Voiceover (SCR-07) | STORY-06 to STORY-08 |
| DD-39 | **Animation prompt in AI Studio.** Step 1 offers a choice: Animation prompt or Script. A prompt gets a list of the pictures, a text box, **Generate Animation**, and a list of what the app understood, in which each step can be corrected. It takes the place of the box for a pasted plan (DD-38). The approach is approved; the full screen proposal comes at the start of DEV-286, for the owner's approval | AI Studio (SCR-05) | STORY-09 to STORY-11 |
| DD-40 | **A style for prompt animations.** The Animation prompt screen has a list, **Style**: Soft film (the first choice, as before) or Paper puppet (still camera, quick cuts, small stepped breath, poses that change at once, words above the speaker). In Paper puppet, **Narrator's words** is a switch that is off at first. Changing the style changes nothing until Generate Animation is pressed. The differences are listed in the proposal §6; the prototype and its screenshots are unchanged | AI Studio (SCR-05) | STORY-12 |

## Decisions of 2026-12-27 (2K export)

| ID | Decision | What changes in the design | Answers |
|---|---|---|---|
| DD-41 | **A 2K export preset.** Export has a seventh preset, **YouTube 2K 16:9** (2560×1440 at 30 fps), after YouTube 16:9. A project of exactly a preset's size starts with that preset selected. The other presets stay 1080p; the prototype and its screenshots are unchanged (owner: "Add 2K export") | Export (SCR-11): one more preset | EXPORT-02 |
| DD-42 | **2K is the export default.** For every 16:9 project, also a 1080p one, Export starts with **YouTube 2K 16:9**. This replaces the start choice of DD-41; other shapes are unchanged. A project smaller than 2560×1440 is scaled up and gains no detail (owner: "Please use the 2K export in default") | Export (SCR-11) and the Preview export check | EXPORT-02 |

---

## Change history

| Date | Change |
|---|---|
| 2026-12-11 | Created with decisions DD-01 to DD-13 from Phase 5, checkpoint 1 |
| 2026-12-13 | DD-14 added: reduced Home and Library in M1 (owner, M1 review) |
| 2026-12-13 | DD-15 added: reduced editor in M2 (owner, M2 plan approval) |
| 2026-12-13 | DD-16 (reduced timeline in M3) and DD-17 (DQ-16 settled as REQ-03) added (owner, M3 plan approval) |
| 2026-12-13 | DD-18 (reduced Preview and Export in M4) and DD-19 (DQ-22 queue part; presets of another aspect) added (owner, M4 plan approval) |
| 2026-12-13 | DD-18: the M4 deviations added (owner, M4 approval) |
| 2026-12-13 | DD-20 (reduced Character Studio in M6) added (owner, M6 plan approval) |
| 2026-12-14 | DD-21 (DQ-21: presets bake keys) and DD-22 (reduced screens in M8; the PQ-08 presets) added; DQ-21 removed from the open list (owner, M8 plan approval) |
| 2026-12-15 | DD-23 to DD-26 added: reserved shortcuts, no AI Director or voice entries, Privacy & security listed as planned, palette accessibility (owner, DEV-057 and DEV-059 review) |
| 2026-12-15 | DD-27 added: the command palette and Settings gear differences from the prototype are accepted (owner, DEV-057 review) |
| 2026-12-17 | DD-28 added: toast durations and stacking; DQ-05 removed from the open list (owner, DQ-05 answer and DEV-058 plan approval) |
| 2026-12-20 | DD-29 added: six more motion presets and an Emphasis filter (owner, DEV-186 UI proposal approval) |
| 2026-12-20 | DD-30 added: a value graph (Curves view) in the timeline area (owner, DEV-188 UI proposal approval) |
| 2026-12-20 | DD-31 added: several properties, Bézier handles and multi-select in the value graph (owner, DEV-189 UI proposal approval) |
| 2026-12-22 | DD-32 added: a reduced, rule-based AI Studio (owner, DEV-202 UI proposal approval) |
| 2026-12-23 | DD-33 added: cutting a drawing by hand, gestures and character packages (owner, Phase 14 UI proposal approval) |
| 2026-12-23 | DD-33: two DEV-211 differences from the proposal added (owner, DEV-211 approval) |
| 2026-12-23 | DD-33: one DEV-213 difference from the proposal added (owner, DEV-213 approval) |
| 2026-12-24 | DD-34 added: mouths follow the sound (owner, Phase 15 UI proposal approval) |
| 2026-12-24 | DD-34: one DEV-221 addition to the proposal added (the Output panel's language; owner, DEV-221 approval) |
| 2026-12-25 | DD-35 added: templates and the caption style (owner, Phase 16 UI proposal approval) |
| 2026-12-25 | DD-36 added: bringing in pictures, and a character library (owner, Phase 16A UI proposal approval) |
| 2026-12-25 | DD-37 added: acting moves in the Gestures section (owner, Phase 16C UI proposal approval) |
| 2026-12-25 | DD-38 added: plans in AI Studio (owner, approval of the plan to build from a plan) |
| 2026-12-25 | DD-39 added: an animation prompt in AI Studio (owner, approval of the prompt-to-animation plan) |
| 2026-12-25 | DD-39: the screen is built (DEV-286) and waits for the owner's approval; a step is corrected by its words, by leaving it out, or by choosing who is meant |
| 2026-12-26 | DD-40 added: a style for prompt animations (owner, approval of the Paper puppet plan) |
| 2026-12-27 | DD-41 added: a 2K (2560×1440) export preset (owner request) |
| 2026-12-27 | DD-42 added: 2K is the export default for 16:9 projects (owner request) |
