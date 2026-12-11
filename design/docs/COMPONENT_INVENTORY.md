# MotionStudio AI v2 — Component inventory

These are the reusable components to build for the Electron + React/TypeScript rebuild. Each entry is derived from the approved prototype in `prototype/project/`:
- **Where it appears**: files.
- **Source**: markup lines plus the handler and state names to read.
- **Proposed props**: inferred from how the prototype uses the component. Not an existing API.
- **Variants, states, accessibility**.
- **Suggested React name**.

Visual specs (sizes, colours, radii) are in `docs/DESIGN_SYSTEM.md` and are not repeated here.

Conventions
- `Main:~816` = `prototype/project/Main.dc.html` around line 816. `DS` = `DesignSystem.dc.html`.
- In the prototype there is **no shared code** except `WorkflowBar.dc.html`. Every other component is re-implemented per file with inline styles and helmet classes (`.btn .pri .ib .inp .lbl .chip .card .menu .mi .tg`). The "Source" column points at the most complete implementation first.
- *Simulated* marks behaviour that is faked in the prototype (timers, canned data, toasts standing in for OS actions).
- The DS page's own component map (`cmap`, DS:~288) proposes these names: `<AppShell> <ToolRail> <AssetPanel> <LayerTree> <StageCanvas> <Inspector> <Timeline> <TrackHeader> <Clip> <Keyframe> <AIDirectorPanel> <PlanCard> <ModelCard> <TaskRow> <ExportDialog> <CommandPalette> <WorkflowBar> <SimulatedPill> <Toast> <ConfirmDialog>`. The names below keep these and add the rest.

---

## Summary

| # | Component | React name | Appears in | Primary source |
|---|---|---|---|---|
| 1 | Workflow bar (shared) | `WorkflowBar` | Home, Library, Characters, AIStudio, Storyboard, Voice, Main, AudioText, Preview, Export, DS | WorkflowBar:~16-40 |
| 2 | App header | `AppHeader` | all 13 product screens (Home and Welcome use other shells) | Storyboard:~30, Main:~51 |
| 3 | Project chip | `ProjectChip` | Main, AIStudio, Storyboard, Library, Characters, Voice, AudioText, Preview, Export | Main:~77 |
| 4 | Simulated pill | `SimulatedPill` | every product screen + DS | Voice:~44, DS:~157 |
| 5 | Toast + provider | `Toast`, `useToast` | every screen | DS:~232/~249, Main:~665/~816 |
| 6 | Inline confirm | `InlineConfirm` | Settings, Models, Export, Characters | Settings:~86 |
| 7 | Modal dialog | `Dialog`, `ConfirmDialog` | DS, Main, Home, Characters, Voice, AudioText, Models | DS:~218, Home:~349 |
| 8 | Drawer / side panel | `Drawer`, `AIDirectorPanel` | Home (Help), Main (AI Director), Settings (article), DS | Home:~263, Main:~327, Settings:~149 |
| 9 | Tabs | `Tabs` | DS, Voice, AudioText, Export, Models, Library, Main, Characters, Preview, AIStudio | DS:~49/~258 |
| 10 | Chip / toggle chip | `Chip`, `ChipGroup` | all screens | DS:~29-30 |
| 11 | Button | `Button`, `LinkButton` | all | DS:~18-23, ~86-87 |
| 12 | Icon button + tooltip | `IconButton`, `Tooltip` | all | DS:~17, ~35, ~92 |
| 13 | Text input / textarea | `TextField` | all | DS:~24, ~97 |
| 14 | Number field (scrub) | `NumberField` | DS, Main | DS:~98, Main:~481 |
| 15 | Select / dropdown | `Select`, `Listbox` | Main, AIStudio, Voice, Characters, DS, … | DS:~99, Voice:~108 |
| 16 | Slider | `Slider` | Main, AudioText, Characters, Voice, Library, DS, … | Main:~484 |
| 17 | Toggle switch | `Switch` | DS, Export, Settings | DS:~103 |
| 18 | Checkbox | `Checkbox` | DS, Voice, AudioText, Welcome, AIStudio, Preview, Settings | DS:~104 |
| 19 | Colour picker / swatches | `ColorPicker`, `SwatchGroup` | DS, Home, AudioText | DS:~108 |
| 20 | File picker button | `FilePickerButton` | Main, Home, Library, AIStudio, Characters, Voice, AudioText, Settings | Home:~61-62 |
| 21 | Menu, menubar, context menu | `Menu`, `MenuBar`, `ContextMenu` | Main, Home, Library, DS | Main:~55/~1301 |
| 22 | Command palette | `CommandPalette` | Main, DS | Main:~683, DS:~226 |
| 23 | Tree view | `TreeView` (`LayerTree`) | Main, DS (Characters bone list is flat) | Main:~214/~1305 |
| 24 | Timeline parts | `Timeline`, `TrackHeader`, `Clip`, `KeyframeDiamond`, `TimeRuler`, `Playhead` | Main, AudioText, Voice, DS | Main:~577-648 |
| 25 | Splitter / resizable panel | `Splitter`, `ResizablePanel` | Main, DS | Main:~197/~580, DS:~190 |
| 26 | Collapsible section | `CollapsibleSection` | Main inspector, DS | DS:~196, Main:~477 |
| 27 | Property row | `PropertyRow` | Main inspector, DS | DS:~172, Main:~481 |
| 28 | Empty state | `EmptyState` | DS, Main, Home, Library, Voice, Models, Settings, AudioText, AIStudio, Characters | DS:~147, Main:~404 |
| 29 | Progress, skeleton, spinner | `ProgressBar`, `Skeleton`, `Spinner` | DS, Main, Export, Models, AIStudio, Welcome, Storyboard | DS:~139-146 |
| 30 | Status badge | `StatusBadge` | DS, Models, Export, Main, Storyboard, Characters, AIStudio | DS:~141/~271 |
| 31 | Inline alert | `InlineAlert` | DS, Main, Voice, Models, Characters | DS:~148, Main:~348 |
| 32 | Cards | `Card`, `ProjectCard`, `ModelCard`, `VoiceCard`, `TemplateCard`, `AssetCard` | Home, Models, Voice, Library, Main | Home:~87, Models:~82, Voice:~221 |
| 33 | Scene card | `SceneCard`, `SceneRow` | Storyboard, AIStudio | Storyboard:~63 |
| 34 | Character figure | `CharacterFigure` | Main, Characters, Voice, Preview, Storyboard, Library, Home | Characters:~572, Preview:~54 |
| 35 | Waveform | `Waveform` | Main, Voice, AudioText, Library, AIStudio, Export, DS | Main:~625/~1214 |
| 36 | Meter / fader / mute-solo | `MixerStrip`, `LevelMeter`, `LoudnessReadout`, `MuteSoloButtons` | AudioText, Main | AudioText:~99-112 |
| 37 | Keyboard hint | `Kbd`, `ShortcutList` | DS, Main, Home, Settings | DS:~42/~133 |

---

## 1. WorkflowBar — `WorkflowBar`
The **only real shared component** in the prototype. It is embedded with `<dc-import name="WorkflowBar" step="N" hint-size="100%,40px">`.
- **Purpose**: the guided 9-step path with Back, numbered step links and "Next: …".
- **Appears in**:

  | Screen | Step | Notes |
  |---|---|---|
  | Home | 1 | only inside the "Project created" summary, `show-next="{{noNext}}"`, `noNext:false` (Home:~253, ~442) |
  | Library | 2 | |
  | Characters | 3 | |
  | AIStudio | 4 / 5 / 6 | `step="{{wfStep}}"` = `s.step<=1?4 : s.step===2?5 : 6`, `show-next="{{ false }}"` (AIStudio:~62, ~498) |
  | Storyboard | 5 | |
  | Voice | 6 | |
  | Main | 7 | |
  | AudioText | 7 | |
  | Preview | 8 | |
  | Export | 9 | |
  | DS | 7 | demo (DS:~153) |

- **Source**: WorkflowBar.dc.html. Markup :16-27, props declaration :29, data `WF` :30, `renderVals()` :32-40.
- **Props (declared)**: `step` int, default 1, min 1, max 9. `showNext` boolean, default true (the attribute is written `show-next`). `step` is parsed with `parseInt` and clamped to 1–9. `showNext` treats `false` and `'false'` as off.
- **Data `WF`** (`[short, full, href, tooltip]`):

  | Step | Short | Full | Route | Tooltip |
  |---|---|---|---|---|
  | 1 | Create | Create project | Home | Name, format and storage |
  | 2 | Import | Import assets | Library | Images, audio and characters |
  | 3 | Characters | Prepare characters | Characters | Cut out, rig and voice the cast |
  | 4 | Prompt | Animation prompt | AIStudio | Script or prompt to a scene plan |
  | 5 | Storyboard | Storyboard | Storyboard | Review and reorder scenes |
  | 6 | Voices | Voiceovers | Voice | Generate and approve dialogue |
  | 7 | Timeline | Edit timeline | Main | Layers, keyframes and timing |
  | 8 | Preview | Preview | Preview | Watch, check and note fixes |
  | 9 | Export | Export | Export | Render the final video |

- **Proposed props**:
  ```ts
  type WorkflowStep = 1|2|3|4|5|6|7|8|9;
  interface WorkflowStepDef { short: string; full: string; route: string; hint: string }
  interface WorkflowBarProps {
    step: WorkflowStep;
    showNext?: boolean;                  // default true
    steps?: WorkflowStepDef[];           // default = WF
    completed?: Set<WorkflowStep>;       // prototype: done = every step < current
    onNavigate?: (route: string) => void;
  }
  ```
- **Variants and states**:
  - Each step is *done* (✓ dot `#163222/#7EE2A8`, text `#C5CAD3`), *current* (`#2E2A55` pill, `#6C5CE7` border and dot, weight 600) or *upcoming* (`#8B93A1`).
  - Back appears only when `step > 1`. Next appears only when `showNext && step < 9`.
  - 8 px connector lines sit between steps.
- **A11y**:
  - `<nav aria-label="Project workflow">` wrapping an `<ol>` of links.
  - The current step has `aria-current="step"`.
  - Visually hidden text adds " · {full}" and "(done)" / "(current step)".
  - `title` = "Step k: full — hint".
  - Back has `aria-label="Back to {previous full}"`. Next has `aria-label="Next step: {full}"`.
- **Note**: "done" is derived from position only. The real app should derive it from project state.

## 2. App header — `AppHeader`
- **Purpose**: the screen chrome, laid out as logo → Home, screen title, project chip, tabs or centre content, spacer, Simulated pill, actions.
- **Source**:

  | Screen | Lines |
  |---|---|
  | Storyboard | ~30-40 |
  | Library | ~38-45 |
  | Characters | ~38-44 |
  | Voice | ~36-45 |
  | AudioText | ~46-54 |
  | Preview | ~29-35 |
  | Export | ~39-48 |
  | Models | ~40-47 |
  | Settings | ~40-46 |
  | AIStudio | ~43-52 |
  | DS | ~47-53 |
  | Main (editor variant) | ~51-123 |

  Home uses a sidebar (`aside` 228 px, Home:~37) plus a top toolbar (Home:~58-65). Welcome uses the wizard nav (Welcome:~33).
- **Proposed props**:
  ```ts
  interface AppHeaderProps {
    title: string;
    project?: ProjectChipProps;          // omit on Settings, Models, DS
    simulated?: SimulatedPillProps;      // omit when nothing on the screen is faked
    tabs?: React.ReactNode;              // e.g. Voice/AudioText/Export/Models tablists
    center?: React.ReactNode;            // e.g. AudioText transport, Main undo/redo
    actions?: React.ReactNode;           // right-side buttons/links
    variant?: 'standard' | 'editor';     // editor = 40 px, menubar, workspace, tasks, AI toggle
  }
  ```
- **Editor variant (Main)**:
  - `MenuBar` (File, Edit, View, Animation, AI, Help) and "/ Editor" `h1`.
  - Project chip with undo/redo (`undo`, `redo`, `noUndo`, `undoTip`).
  - Workspace menu (`toggleWs`, `wsItems`, `resetLayout`).
  - AI Director toggle (`toggleAI`, `aiPressed`).
  - Tasks popover (`toggleTasks`, `taskGroups`, *Simulated*).
  - Simulated pill, Settings icon link, "Preview & review" and primary "Export".
- **States**: Back/close actions vary per screen. Guarded navigation exists in AIStudio: while generation is running, the logo and links become buttons (`guard`, `leaveHome`, `leaveSb`, `leaveEd`).
- **A11y**: the logo link has an `aria-label` (e.g. "MotionStudio AI — Home"). Headers in Export and Models show only the logo icon and need that label.

## 3. Project chip — `ProjectChip`
- **Purpose**: shows the current project name and its save state.
- **Source**: Main:~77-80 (`saveLabel`, `saveDot`, `saveTip`, state `saveSt`, Main:~1239); Storyboard:~32 (`saveLbl`); static on the other screens (§Summary).
- **Proposed props**:
  ```ts
  type SaveState = 'saved' | 'saving' | 'dirty';
  interface ProjectChipProps { name: string; saveState: SaveState; savedAgo?: string; tooltip?: string; onClick?: () => void }
  ```
- **Variants and states**:

  | State | Dot colour | Label |
  |---|---|---|
  | `dirty` | `#F5A524` | "Unsaved changes" |
  | `saving` | `#9D91F7` | "Saving…" |
  | `saved` | `#5BD38A` | "Saved · {ago}" in Main, "Saved locally" elsewhere |

  Long names are truncated with an ellipsis (`max-width:430px` in Main).
- **A11y**: the save label is `role="status"` (Main). The dot is `aria-hidden`.
- *Simulated*: autosave and the save path (`saveTip`: "Autosaves 3 s after each change to D:\MotionStudio\Projects (simulated)").

## 4. Simulated pill — `SimulatedPill`
- **Purpose**: marks screens and panels whose results are faked.
- **Source**: header pills on every product screen (e.g. Voice:~44, Main:~119, Models:~46). In-panel pills in Main's tasks popover (Main:~101) and AI Director drawer (Main:~331). Spec in DS:~157.
- **Proposed props**: `{ tooltip: string; theme?: 'dark'|'light' }`. `tooltip` is required by the DS rule.
- **A11y**: the text "Simulated" is the accessible name. The tooltip explains what is faked. In the real app, remove it per feature as each feature becomes real.

## 5. Toast — `Toast`, `ToastProvider`, `useToast()`
- **Purpose**: transient feedback with at most one action (Undo or a link).
- **Source**:

  | Screen | Function | Markup |
  |---|---|---|
  | DS | `toast(m,an,act)` DS:~249 | DS:~232 |
  | Main | `toast(m,kind,undo)` Main:~816; variant table `TK` Main:~1227 | Main:~665-671 |
  | Characters | `toast(m,{undo,href,hl})` Characters:~631 | |
  | AudioText | `toast(m,undo,link)` AudioText:~371 | |
  | Storyboard | `flash(msg,undoable)` Storyboard:~162 | |
  | Library | `toast(m,undo)` Library:~245 | |
  | Home | `toast(m,undo,ms)` Home:~345 | |
  | Voice | `toast(m,an,act,ms)` Voice:~419 | |
  | Export | :~243 | |
  | Models | :~244 | |
  | Preview | :~136 | |
  | Settings | :~192 | |
  | AIStudio | :~384 | |
  | Welcome | :~169 | |

- **Proposed props**:
  ```ts
  type ToastKind = 'success' | 'info' | 'warning' | 'error';
  interface ToastOptions {
    message: string;
    kind?: ToastKind;                                 // default 'info'
    action?: { label: string; onAction: () => void }; // 'Undo', 'Open editor', 'Fix in Characters'…
    href?: { label: string; to: string };             // Characters, AudioText link toasts
    durationMs?: number;                              // default 5000 with action, 2600 without (DS)
    dismissible?: boolean;                            // Main shows ×
  }
  ```
- **Variants**:
  - DS/basic: message + optional action.
  - Main: success/info/warning/error with a coloured left border, an icon and a "Warning:"/"Error:" prefix. Error uses `role=alert` + `aria-live=assertive` and lasts 7 s.
  - Link toast: Characters `href/hl`; AudioText "Open editor".
- **States**: one at a time; a new toast replaces the old one (clear the timer). The action closes the toast before running.
- **A11y**: `role="status"` (polite). Errors use `role="alert"`. The action is a real `<button>`. Timers must allow enough time to reach Undo. The prototype durations vary (see DESIGN_SYSTEM §13.10).

## 6. Inline confirm — `InlineConfirm`
- **Purpose**: an in-place confirmation for a row-level destructive or cancelling action, with no modal.
- **Source**:
  - Settings `cf()` row confirms (Settings:~86), Clear cache (`clearAsk`, :~71), Reset shortcuts (`resetKeysConfirm`, :~104).
  - Models remove model (`det.confirm`, Models:~117) and cancel task (`t.confirm`, :~188).
  - Export cancel job (`j.confirm`, Export:~199).
  - Characters low-quality cutout (`ct.confirm`, Characters:~218, warning tone).
- **Proposed props**: `{ message: ReactNode; confirmLabel: string; cancelLabel?: string /* 'Cancel' | 'Keep' | 'Keep running' */; tone?: 'danger'|'warning'; onConfirm(): void; onCancel(): void; autoFocus?: 'cancel'|'confirm' }`
- **States**: closed or open. Esc cancels (Settings `rootKey`, Settings:~325).
- **A11y**: `role="alertdialog"` with `aria-label`/`aria-labelledby`. Focus Cancel on open (Settings `ref="{{autoF}}"`). Order Cancel first, then the danger button. Characters reverses this order (fix in build).

## 7. Modal dialog — `Dialog`, `ConfirmDialog`
- **Purpose**: blocking decisions and forms.
- **Source**:

  | Dialog | Lines | Handlers |
  |---|---|---|
  | DS confirm | DS:~218-222 | `openDlg`, `closeDlg`, `closeDlgBg`, `dlgFirst` (focus Cancel), `dlgKey` (Esc + Tab trap) DS:~295 |
  | Main keyboard shortcuts | Main:~673-682 | `keysOpen`, `dlgKey` Main:~1308 |
  | Main command palette | Main:~686 | — |
  | Home delete project (`alertdialog`) | Home:~159-166 | |
  | Home open project | Home:~171 | |
  | Home New Project | Home:~181 | — |
  | Characters new character | Characters:~524 | |
  | Voice clone with consent | Voice:~314 | |
  | AudioText replace/import/translate | AudioText:~271, ~277, ~283 | |
  | Models paid-request confirmation | Models:~197 | |

  The shared trap helper is `trap(e,el,esc)` (Home:~349).
- **Proposed props**:
  ```ts
  interface DialogProps {
    open: boolean; onClose(): void;
    title: string; description?: React.ReactNode;
    role?: 'dialog' | 'alertdialog';
    width?: number;                          // 420 confirm, 460–640 forms, 780 shortcuts, 940 new project
    initialFocusRef?: React.RefObject<HTMLElement>;
    closeOnScrimClick?: boolean;             // true in DS/Home/Main
    footer?: React.ReactNode;
  }
  interface ConfirmDialogProps extends Omit<DialogProps,'footer'> { confirmLabel: string; tone?: 'danger'|'primary'; onConfirm(): void }
  ```
- **States**: open/closed; busy (consent flow steps in Voice); validation errors (`aria-invalid`).
- **A11y**:
  - `aria-modal="true"`, a labelled title, and `aria-describedby` for body copy.
  - Focus moves inside on open; the first focus is Cancel, never the destructive action.
  - Tab/Shift+Tab are trapped; Esc closes; focus returns to the opener.
  - DS rule: a confirm dialog is used only when undo is impossible.

## 8. Drawer / side panel — `Drawer`, `AIDirectorPanel`, `HelpDrawer`, `ArticlePanel`
- **Purpose**: secondary detail next to the work without leaving the screen.
- **Source and variants**:

  | Variant | Source | Behaviour |
  |---|---|---|
  | Modal overlay drawer — Help | Home:~263-285 (`help`, `closeHelp`, `helpKey` → `trap`, Home:~441) | `aside role=dialog aria-modal`, fixed right, 400 px. Contains "Make a video in 9 steps" (`wf`) and shortcuts (`keysHome`, `keysEdit`). Focus trapped, Esc closes |
  | Docked panel — AI Director | Main:~325-390 (`showAI`, `toggleAI` Main:~890, `closeAI`, `clearChat`, `runAI`, `scopes`, `suggest`, `attach`, plan `apply/edit/regen/cancel`) | Replaces the inspector. Width `aiW`, resizable (`grabRight`), not modal. Ctrl+J toggles. Chat `role=log` |
  | Docked panel — Help article | Settings:~149-158 (`art`, `openArt`, `closeArt`, `artRef`) | Inline `aside` 360 px; Esc closes (`rootKey`); focus returns to the opener |
  | Slide-over — demo | DS:~223-225 (`drw`, `openDrw`, `closeDrw`, `drwX`, `drwHidden`) | Fixed 340 px, `translateX` animation, `aria-hidden` + `visibility:hidden` when closed; Esc via `rootKey` |

- **Proposed props**: `{ open; onClose(); title: string; side?: 'right'; width?: number; mode: 'overlay'|'docked'; resizable?: {min:number;max:number}; returnFocusRef? }`
- *Simulated*: AI Director plans are canned (the DS "Simulated & integration" table, DS:~286). Some plans are "Preview only (not applied in prototype)" (`mg.plan.previewOnly`).

## 9. Tabs — `Tabs`
- **Purpose**: switch views inside a screen or panel.
- **Source**:
  - With arrow keys and roving tabindex: DS header (DS:~49, key handler ~258), Voice (Voice:~39, `tabKey` ~563), AudioText (:~49, ~471), Export (:~43, ~283; Home/End too), Models (:~43, ~262), Library (:~48, ~371; Home/End).
  - Click only: Main inspector (Main:~396), Characters (Characters:~64), Preview (Preview:~100), AIStudio (AIStudio:~74, ~256), DS demo (DS:~114).
  - Vertical: Main tool rail `aria-orientation="vertical"` (Main:~130).
- **Proposed props**: `{ items: {id:string; label:string; badge?: number|string; failCount?: number; disabled?: boolean}[]; value: string; onChange(id): void; orientation?: 'horizontal'|'vertical'; size?: 'header'|'panel'; ariaLabel: string }`
- **Variants**: header tabs (46 px), panel tabs (32–42 px), icon+label rail tabs (Main 54 px wide), tabs with count badges (`t.badge`) and failure badges (`t.fail`, Export/Models).
- **A11y**: `role=tablist/tab`, `aria-selected`, `aria-controls` → `role=tabpanel`, tabindex 0 on the active tab and −1 on the rest, ←/→ (and Home/End) move and activate.

## 10. Chip / toggle chip — `Chip`, `ChipGroup`
- **Purpose**: filters, scopes, presets and single- or multi-select options.
- **Source**:
  - DS `.chip` + `[aria-pressed=true]` (DS:~29-30).
  - AudioText also styles `[aria-checked=true]` (AudioText helmet).
  - Main AI scope chips (Main:~338, `scopes`) and suggested prompts (Main:~377, `suggest`).
  - Home filters (Home:~81). Settings chip rows (`ch()` builder, Settings:~209).
- **Proposed props**: `{ pressed?: boolean; onPressedChange?(v): void; disabled?: boolean; disabledReason?: string; size?: 'sm'|'md'; children }`. `ChipGroup`: `{ ariaLabel; mode: 'single'|'multi' }`.
- **States**: default, hover, pressed, disabled (with a `title` reason in Settings `O()` `tip`), focus-visible.
- **A11y**: `aria-pressed` on each chip, a group with `role="group" aria-label`. Single-select sets could use `radiogroup`. Settings uses `[role=radio]` in places (Settings helmet).

## 11. Button — `Button`, `LinkButton`
- **Purpose**: actions and navigation styled as buttons.
- **Source**: DS:~18-23 classes, examples DS:~86-87, size table `SIZES` DS:~240. Links styled as buttons (`<a class="btn">`) are used for cross-screen navigation everywhere (e.g. Main:~121-122).
- **Proposed props**: `{ variant?: 'secondary'|'primary'|'ghost'|'danger'; size?: 'sm'|'md'|'lg'; iconStart?: IconName; iconEnd?: IconName; loading?: boolean; disabled?: boolean; pressed?: boolean; onClick? }`. `LinkButton` takes `to: string` instead of `onClick`. Never nest a button inside a link.
- **States**: default, hover, focus-visible, active/pressed (`aria-pressed`, e.g. Main AI toggle and flip H/V), disabled (`.45`), loading (Storyboard regenerating and Voice generating use a spinner and text).

## 12. Icon button + tooltip — `IconButton`, `Tooltip`
- **Source**: DS `.ib` (DS:~17); DS tooltip `.tt` with `span[role=tooltip]` shown on hover and focus (DS:~35-36, ~92). The screens use native `title` (Main has 97 `title=` attributes).
- **Proposed props**: `IconButton { icon: IconName; label: string /* required → aria-label */; shortcut?: string /* appended to tooltip */; pressed?: boolean; disabled?: boolean; size?: 'sm'|'md'; tone?: 'default'|'accent'|'warning' }`. `Tooltip { content: string; children; side?: 'top' }`.
- **States**: default (`#A0A7B4`), hover, focus-visible, pressed (track eye/lock, keyframe toggles), disabled.
- **A11y**: `aria-label` always. The tooltip must open on keyboard focus too (DS `:focus-within`).

## 13. Text input / textarea — `TextField`
- **Source**: `.inp` (DS:~24); DS text example (DS:~97); rename inputs (Home:~103 `rnKey`/`rnDone`, Main tree `rnKey`); Voice library edit (Voice:~224); search fields (Home:~59, Main layer filter Main:~212).
- **Proposed props**: `{ label?: string; ariaLabel?: string; value; onChange; placeholder?; invalid?: boolean; errorText?: string; size?: 'sm'|'md'; leadingIcon?; multiline?: boolean; onCommit?(v); onCancel?() }`
- **States**: default, focus (ring), disabled (`opacity .5–.55`), invalid (`aria-invalid=true`, red border `#EF5350`, Export/AudioText/Voice/Home), read-only.
- **A11y**: a visible `<label for>` or `aria-label`. The error is text plus an icon, linked with `aria-describedby`.

## 14. Number field (scrub) — `NumberField`
- **Source**:
  - DS:~98: label drag `scrubStart` (÷3 px per unit), −/+ `numDown/numUp`, `numKey` ↑/↓ ±1 (Shift ±10), clamp 0–100 (DS:~291-292).
  - DS property scrub `p.scrub` (X/Y 2 per px, others 0.5) (DS:~277).
  - Main transform fields (Main:~481; `f.set`, `f.key` Enter commits / Esc reverts the draft, `f.blur` commits; drafts in `state.drafts`, Main:~1169).
  - AIStudio scene duration `type=number` 1–60 (AIStudio:~261).
- **Proposed props**: `{ value: number; onChange(v): void; min?: number; max?: number; step?: number; shiftStep?: number; unit?: '%'|'px'|'°'|'s'|'dB'; scrubPerPx?: number; label: string; commitMode?: 'live'|'enter-or-blur' }`
- **States**: default, scrubbing (`cursor:ew-resize`, `user-select:none`), editing draft, keyed (border `#6C5CE7`), disabled when the layer is locked (`locked`).
- **A11y**: the input has an accessible name. Arrow keys mirror scrubbing. Values use tabular numerals.

## 15. Select / dropdown — `Select` (native), `Listbox` (custom)
- **Source**:
  - Native `<select class="inp">`: Main has 14 (e.g. AI model `#aimodel` Main:~336, font Main:~471), AIStudio 11, Voice 10, Storyboard 5, Characters 5.
  - Custom listbox: DS:~99-100 (`ddOpen`, `ddToggle`, `ddItems`, `ddKey`); Voice target line / voice profile / clip pickers (Voice:~108, ~127, ~257; `popKey`); Characters parent joint (Characters:~324-325; `rg.parKey`).
- **Proposed props**: `Select<T> { value: T; options: {value:T; label:string; hint?:string; disabled?:boolean}[]; onChange(v): void; label|ariaLabel }`. `Listbox` adds `renderOption`, `placement` and `searchable?`.
- **States**: closed, open, option hover/selected (✓), disabled options ("not installed", "not configured").
- **A11y**: the trigger has `aria-haspopup="listbox"` and `aria-expanded`; options use `role=option aria-selected`; ↑/↓, Enter and Esc work; focus returns to the trigger.

## 16. Slider — `Slider`
- **Source**:
  - Native `input[type=range]` with `accent-color:#7C6CF2`. Main inspector: speed, bone rotation, opacity, effect amount, audio (Main:~424-560); timeline zoom (Main:~593).
  - AudioText faders and pan (AudioText:~101). Library, Characters, Voice, Models, Export.
  - `role="slider"` custom scrubbers: Voice playback (Voice:~178), Preview playhead (Preview:~70, `barKey`), AudioText ruler (AudioText:~68, `rulerKey` ←/→ 0.1 s, Shift 1 s), Characters before/after (Characters:~174, `ct.splitKey`).
- **Proposed props**: `{ value; min; max; step?; onChange; ariaLabel; valueText?: string; orientation?: 'horizontal'|'vertical'; showValue?: boolean; unit? }`
- **A11y**: `aria-valuetext` for formatted values (timecode, dB, "L 20"). Custom sliders need tabindex 0 and arrow keys.

## 17. Toggle switch — `Switch`
- **Source**: DS:~103 (`tgOn`, `tgFlip`); Export:~116 (`x.tg`, `x.dis`); Settings:~80 (`tg()` builder Settings:~210, `lock` = forced on).
- **Proposed props**: `{ checked: boolean; onCheckedChange(v): void; labelledBy?: string; label?: string; disabled?: boolean; locked?: boolean /* always on, explain why */ }`
- **A11y**: `role="switch"`, `aria-checked`, and a label via `aria-labelledby`. A locked switch is disabled and carries an explanation.

## 18. Checkbox — `Checkbox`
- **Source**: DS:~104; Voice (consent checkboxes, 3); AudioText (2); Welcome, AIStudio, Preview, Settings (1 each). All native with `accent-color:#7C6CF2`, 15 px.
- **Proposed props**: `{ checked; onCheckedChange; label: ReactNode; disabled?; indeterminate? }`

## 19. Colour picker / swatches — `ColorPicker`, `SwatchGroup`
- **Source**:
  - DS:~108-111 (`pick`: `setH`, `setL`, `setHex` with validation toast "Enter a 6-digit hex color…", swatches `pick.sw`; helpers `hsl2hex`/`hex2hl` DS:~253-254).
  - Home New Project colour swatches (Home:~220, `swatches`). AudioText subtitle colours `COLORS` (AudioText:~580). Settings accent swatches (Settings:~219).
- **Proposed props**: `ColorPicker { value: string /* #RRGGBB */; onChange(hex): void; swatches?: string[] }`. `SwatchGroup { options: {color:string; name:string}[]; value; onChange }`.
- **A11y**: each swatch is a button with `aria-label="Use #hex"` or a colour name. The selected swatch also shows a ✓ (Settings `mark`), not colour alone.

## 20. File picker button — `FilePickerButton`
- **Source**: a hidden `<input type=file tabindex=-1 aria-hidden=true>` opened by a focusable `<button>` calling `el.click()`. All 15 inputs follow this pattern:

  | Screen | Inputs |
  |---|---|
  | Home | `pickFile` / `openFile` :~61-62; `impFile` :~207 |
  | Main | import `pickImport` / `importFiles` :~150; AI attach :~383 |
  | Library | `pickFiles` :~67; replace `repFile` :~150 |
  | AIStudio | `.vh`-hidden inputs :~79, ~96, ~165 |
  | Characters | :~490 |
  | Voice | consent reference audio / document :~319, ~333 |
  | AudioText | audio :~131; SRT/VTT :~153 |
  | Settings | import shortcuts :~101 |

- **Proposed props**: `{ accept?: string; multiple?: boolean; onFiles(files: File[]): void; children; variant?; size? }`. In Electron, prefer `dialog.showOpenDialog` through IPC (proposal).
- *Simulated*: most pickers only read file names and sizes. Folder pickers are toasts ("The folder picker opens in the desktop app (simulated)", Settings `tx().browse`).

## 21. Menu, menubar, context menu — `Menu`, `MenuBar`, `ContextMenu`
- **Source**:
  - Main menubar :~55-74 (`menus`, `m.open`, `m.hover`, `m.key` ↓ opens).
  - Main menu keyboard `menuKey` :~1301-1304:
    - Esc closes and refocuses the trigger.
    - Tab closes.
    - ←/→ switch menubar menus.
    - ↑/↓/Home/End move focus.
  - Main workspace menu :~85-95 (`menuitemradio`); add-track menu :~589.
  - Main context menu :~657-661 with `openCtx(e, items)` :~891, clamped to the window: width 260, items 27 px, separators 9 px, 4 px margin.
  - Home card menu (`openMenu` Home:~358-362, clamps to `W-250`/`H-330`, min 8; danger item `.mi.dng`).
  - Library (`openMenu` Library:~299-306, clamps to `W-236` / `H-items*30-16`; items can be links).
  - DS demo (DS:~113-116; `ctx` clamps inside the box; Shift+F10 opens via `ctxKey`).
- **Proposed props**:
  ```ts
  type MenuItem =
    | { type?: 'item'; label: string; shortcut?: string; icon?: IconName; onSelect?(): void; href?: string; disabled?: boolean; danger?: boolean; checked?: boolean /* menuitemradio */ }
    | { type: 'separator' } | { type: 'heading'; label: string };
  interface MenuProps { items: MenuItem[]; anchor?: HTMLElement; position?: {x:number;y:number}; onClose(): void; ariaLabel: string; minWidth?: number }
  ```
- **States**: item hover/focus, disabled, checked (✓ with opacity), danger.
- **A11y**: `role=menu/menuitem/menuitemradio`, `role=menubar` with `aria-haspopup` and `aria-expanded` on triggers, focus moved into the menu on open (`focusMenu`), and Shift+F10 or the More button for context menus (Home cards: "More actions (Shift+F10)").

## 22. Command palette — `CommandPalette`
- **Source**:
  - Main :~683-700 (`palOpen`, `openPal(q)` :~877, `palCmds()` :~878, `palList()` :~883, `palRun()` :~884, `dlgKey` :~1308; root `onKey` Ctrl+K).
  - DS :~226-231 (`CMDS` :~243, `palItems`, `palKey` :~306, `rootKey` :~307-309; `openPalF`/`closePalF` store and restore the opener).
- **Behaviour**:
  - **Main**:
    - Filters on every typed word across name + group + shortcut and shows up to 60 results.
    - A non-empty query always appends "Ask AI Director: “q”", which opens the drawer and runs the prompt.
    - Ctrl+E, Ctrl+, Ctrl+N and Ctrl+Shift+V open the palette pre-filtered (`cmd()` Main:~861).
    - Items are links (screens) or actions.
  - **DS**: substring filter. With no match it shows "No command matches. Press Enter to ask AI Director" (demo toast).
- **Proposed props**: `{ open; onClose(); commands: {id; label; group: 'File'|'Edit'|'Timeline'|'View'|'AI'|'App'|'Go to'; shortcut?; icon?; run?(): void; to?: string}[]; initialQuery?: string; onAskAI?(q: string): void }`
- **A11y**:
  - `role=dialog aria-modal`.
  - The input is `role="combobox" aria-expanded` (Main) and controls a `role=listbox` of `option`s with `aria-selected`.
  - ↑/↓, Enter and Esc work, and focus returns to the opener.
  - Ignore the Ctrl+K shortcut while typing in fields.

## 23. Tree view — `TreeView` / `LayerTree`
- **Source**: Main :~210-232 (`rows`, `r.sel`, `r.toggle`, `r.ren` (double-click/Enter/F2), `r.ds/dov/drop` drag reorder, `r.ctx`, `r.eye`, `r.lock`, filter `lq`); `treeKey` :~1305-1307. DS :~165-169 (`TREE` :~244, build :~273-274). The Characters bone list (Characters:~289) is a flat list of `aria-pressed` buttons with indentation, not a tree.
- **Proposed props**: `{ nodes: TreeNode[]; expandedIds; selectedIds; onSelect(id, mods); onToggle(id); onRename?(id, name); onReorder?(dragId, targetId, pos); renderActions?(node) }`, where `TreeNode = { id; label; level; kind; color; tag?; hidden?; locked?; children? }`.
- **States**: selected (`#2E2A55`), multi-selected (Ctrl/Shift), drop indicator (inset 2 px line), renaming (inline input), hidden/locked (icon colour `#F5B84A`).
- **A11y**: `role=tree/treeitem`, `aria-level/expanded/selected`, roving tabindex (`r.ti`). Keys: ↑/↓/Home/End move and select, → expands, ← collapses, Enter/F2 renames. The eye/lock row buttons are `tabIndex=-1`; their keyboard equivalents are Shift+H and Shift+L.

## 24. Timeline parts — `Timeline`, `TimeRuler`, `Playhead`, `TrackHeader`, `Clip`, `KeyframeDiamond`
- **Source**:
  - Main timeline :~577-648.
  - Toolbar :~581-597: split, duplicate, delete, add keyframe, snapping `tgSnap`, Overwrite/Insert `.segw`, add track menu, zoom −/slider/+ (0.3–4), Fit, collapse.
  - Ruler with scenes, ticks and range box (`scrubDown`) :~600-605.
  - Track rows `trackRows` built at :~1202-1216 (`COL`/`KIND` :~705-706).
  - Collapsed strip :~640-647.
  - AudioText multitrack (`.clip`, `.trim`, `.kf` helmet classes; volume envelope keyframes).
  - Voice lip-sync lanes (`.lane`, `.mk` markers).
  - DS demo clip :~176-184.
- **Proposed props**:
  ```ts
  interface TrackHeaderProps { name: string; kind: TrackKind; color: string; collapsed: boolean; muted?: boolean; solo?: boolean; hidden?: boolean; locked?: boolean;
    onToggleCollapse(); onMute?(); onSolo?(); onToggleVisible?(); onToggleLock(); onContextMenu? }
  interface ClipProps { id: string; label: string; start: number; duration: number; pxPerSec: number; color: string; selected: boolean; linkedSelected?: boolean;
    pending?: boolean /* dashed, "generating…" */; transition?: string; fadeIn?: number; fadeOut?: number; thumbs?: string[]; waveform?: number[]; keyframes?: number[];
    locked?: boolean; onSelect(e); onMove(dt); onTrim(edge, dt); onNudge(dt); onContextMenu? }
  interface KeyframeDiamondProps { time: number; selected: boolean; easing?: 'Linear'|'Ease'|'Hold'|'Bezier'; onSelect(); onDrag(dt); onDelete() }
  ```
- **States**:
  - Clip: default fill `colour40`, linked-selected `66`, selected `99` with a white border and ring; pending = diagonal stripes and dashed border; locked = `not-allowed`; drop target lane tinted violet (ok) or red (not allowed).
  - Keyframe: amber `#F5A524`, selected white.
  - Track header: muted/solo (`#F5A524`/`#36CFC0`), hidden/locked dimmed to 0.55.
- **A11y**:
  - Main clips are `role="button" tabIndex=0 aria-pressed` with a descriptive `aria-label` (name, track, in→out, "Alt+arrows nudge"). Enter selects; Alt+←/→ nudges 1 frame (Shift 1 s). The DS demo uses `role="slider"` instead, so pick one pattern.
  - Main's ruler is mouse-only. AudioText's ruler is a keyboard `slider`, the better pattern.
  - Keyframe diamonds are mouse-only spans. The keyboard equivalents are `[`/`]` and K.

## 25. Splitter / resizable panel — `Splitter`, `ResizablePanel`
- **Source**:
  - DS :~187-192 (`splitDown`, `splitKey` ±5 %, 15–85 %, `splitReset`).
  - Main layers split :~197 (`grabLay`, `layKey`, 20–75 %).
  - Main timeline :~580 (`grabTl`, `tlKey` ±3, 18–45 %).
  - Main column widths :~234, ~328, ~394 (`grabLeft`, `grabRight`, mouse-only).
  - Drag logic `onMove` :~1329-1332.
- **Proposed props**: `{ orientation: 'vertical'|'horizontal'; value: number; min: number; max: number; step?: number; onChange(v): void; ariaLabel: string; unit?: '%'|'px' }`
- **A11y**: `role="separator"` with `aria-orientation` and `aria-valuenow/min/max`, tabindex 0, and arrow keys. Main's column handles lack this (fix in build). Persist sizes per workspace (DS: "Panels remember their size per workspace"; *not verified* in Main beyond preset defaults).

## 26. Collapsible section — `CollapsibleSection`
- **Source**: DS :~195-197 (`coll`, `c.tg`); Main inspector sections `.sh` buttons (`sec.tr.t`, `sec.tr.ax`, Main:~477); Main timeline track collapse (`tr.col`).
- **Proposed props**: `{ title: string; summary?: string; open: boolean; onOpenChange(v): void; children }`
- **A11y**: the header is a `<button aria-expanded>`. The chevron is decorative and rotates 90°.

## 27. Property row — `PropertyRow`
- **Source**: DS :~171-174 (`props`, `p.set`, `p.key`, `p.scrub`, `keyed`); Main transform grid (`fields`, Main:~480-481), opacity row with keyframe (`opField`, Main:~484), anchor 3×3 grid (`anchors`), flip buttons.
- **Proposed props**: `{ label: string; value: number; unit; onChange; keyframeable?: boolean; keyed?: boolean; onToggleKeyframe?(); disabled?: boolean; tooltip?: string }`
- **A11y**: the keyframe toggle is an `IconButton` with `aria-pressed` and the label "Add/Remove keyframe at {timecode}".

## 28. Empty state — `EmptyState`
- **Source**:
  - DS :~147 ("No characters yet" + Import / Generate).
  - Main inspector "Nothing selected" (:~404); AI chat intro (`noMsgs`, :~341); palette "No commands match." (:~695).
  - Home `empty` (:~129); Library `emptyMsg/emptyClear/emptySave` (:~109).
  - Voice `sc.empty`, `out.empty`, `libEmpty`, `lip.none` (:~69, ~181, ~245, ~251).
  - Models `usageEmpty`, `noTasks` (:~155, ~177); Settings `noResults`, `k.none` (:~94, ~113).
  - AudioText `lib.empty` (:~140); AIStudio `planEmpty` (:~114); Characters `vo.none` (:~454).
- **Proposed props**: `{ icon?: IconName; title: string; description?: string; actions?: React.ReactNode; size?: 'panel'|'inline' }`
- **Variants**: panel (icon, title, hint, CTAs), inline text (`.lbl`), and filter-empty with a "Clear filters" action (Library).

## 29. Progress, skeleton, spinner — `ProgressBar`, `Skeleton`, `Spinner`
- **Source**:
  - DS determinate and indeterminate bars :~139-140; skeleton `.sk` :~146.
  - Main task bars :~109; collapsed-timeline playhead bar :~646.
  - Export job bars :~194 (striped `stripe` animation while running); Models downloads (card :~91).
  - AIStudio generation :~283, `.sk` and `.spin`; Welcome download bars.
  - Spinners: Main AI busy :~374; Storyboard regenerating overlay :~73.
- **Proposed props**: `ProgressBar { value?: number /* undefined = indeterminate */; label: string; showValue?: boolean; tone?: 'accent'|'teal'|'success'|'warning'|'error'; striped?: boolean; size?: 4|5|6 }`. `Skeleton { width?; height; radius? }`. `Spinner { size?: 12|13|14; label?: string }`.
- **A11y**: `role="progressbar"` with `aria-valuenow/min/max` and `aria-label`; containers use `aria-busy`. Respect reduced motion: AIStudio and Voice stop `.sk`/`.spin`, and the others need the same.
- *Simulated*: every progress value in the prototype is timer-driven.

## 30. Status badge — `StatusBadge`
- **Source**:
  - DS `badges` :~271 (Completed / Running / Paused / Failed / Queued, icon + text).
  - Models `.badge` (helmet; card :~84, ~88); Export and Models `.tb` tab counters.
  - Main task status (icon + label colour, Main:~107); Storyboard `.st` scene status with SR tip (Storyboard:~81).
  - Characters `KIND` ok/warn (✓ / !) (Characters:~607) and type colours `TC` (Static/Sprite/Rigged).
  - AIStudio `LVL` ok/warn/err (AIStudio:~342).
- **Proposed props**: `{ status: 'completed'|'running'|'paused'|'failed'|'queued'|'ok'|'warning'|'error'|'info'; label?: string; icon?: IconName; size?: 'sm'|'md' }`
- **A11y**: always an icon plus text, never colour alone. Tooltips with detail where text is truncated (`title`).

## 31. Inline alert — `InlineAlert`
- **Source**:
  - DS error card `role=alert` with recovery buttons (DS:~148).
  - Main AI error with Retry and "Open AI Models" (Main:~348); AI plan warning / not supported / missing asset blocks (Main:~357-364).
  - Voice `.warnbox`; Models card `m.err` / `m.why` (Models:~92-93); Main lock note `role="note"` (Main:~411).
- **Proposed props**: `{ tone: 'error'|'warning'|'info'|'note'; title?: string; children; actions?: React.ReactNode; live?: boolean }`

## 32. Cards — `Card`, `ProjectCard`, `ModelCard`, `VoiceCard`, `TemplateCard`, `AssetCard`
- **Base `Card`**: DS `.card` (border `#262B35`, r 10, bg `#1D2129`, padding 14).
- **ProjectCard**: Home grid :~87-111 and list rows :~118-127 (`projects`).
  - 16:9 CSS-drawn thumbnail with duration/aspect tags and "Opens demo data" / "Example" tags.
  - Name (inline rename `rnKey`/`rnDone`), meta line, favourite `p.fav` (`aria-pressed`), More menu `p.more`.
  - Context menu `p.ctx`, keyboard `p.key`.
  - Props: `{ project: {id; name; modified; res; fps; durationLabel; aspect; isDemo?; isExample?; fontFamily?}; favorite; renaming; onOpen; onToggleFavorite; onMenu }`.
- **ModelCard**: Models :~82-97 (`cards`).
  - Icon tile, name button (`m.open` → detail), provider badge, description, 4 spec tiles (`m.specs`), compatibility and status badges, licence.
  - Download progress (`m.dl`), error (`m.err`), incompatibility reason (`m.why`), action buttons (`m.acts` with `a.cls`, `a.dis`).
  - Props: `{ model: ModelInfo; state: 'installed'|'update'|'downloading'|'failed'|'not-installed'|'incompatible'; progress?; actions: CardAction[] }`. *Simulated*: downloads and tests.
- **VoiceCard**: Voice :~221-232 (`lib`).
  - Avatar initial, name + native name (`lang`), assignment, local/cloud tag, editable name/description (`v.editing`, `v.saveEdit`), decorative waveform.
  - Play/Stop (`aria-pressed`), languages · model, consent line with "Revoke consent" (`v.canRevoke`), cloud → "Configure in AI Models".
  - `role="group" aria-label`. Props: `{ voice: VoiceProfile; playing; editing; onPlay; onEdit; onSave; onRevokeConsent? }`.
- **TemplateCard**: Home New Project templates :~194-196 (`tpls`, `aria-pressed`, "✓ Selected"); Library template items (kind `template`, Library:~86).
- **AssetCard**: Library :~86-105 (`items`; `cardbtn` `aria-pressed`, draggable, context menu, multi-select `.mchk`, motion previews animate only on hover/focus/selection); Main asset grid (Main:~1088; favourites, font preview `ff`). Home quick-start tiles (Home:~71-74) are link or button cards.

## 33. Scene card — `SceneCard`, `SceneRow`
- **Source**:
  - Storyboard :~63-90 (`scenes`). Draggable reorder (`sc.ds/dov/drop/dend`) plus Move earlier/later (`sc.up/down`), select (`cardsel`, `aria-pressed`).
  - CSS thumbnail with scene number and duration; busy overlay "Regenerating scene… (simulated)"; preview progress (`sc.previewing`, `sc.pp`).
  - Title, range, description, meta, status tags (`.st`, with SR detail), Preview, Regenerate, "Open editor" link.
  - AIStudio plan table rows :~260-270 (editable duration, expandable details `sc.toggleOpen`, `sc.regen`) and scene cards :~190 (`article aria-busy`).
- **Proposed props**: `{ scene: {no; title; start; end; description; background; characters; lineCount; status: SceneStatus[]}; selected; busy?; previewProgress?; onSelect; onReorder; onMove(dir); onPreview; onRegenerate; onOpenInEditor }`
- *Simulated*: regenerate and preview.

## 34. Character figure — `CharacterFigure`
- **Purpose**: illustrative characters drawn in code. There are no image assets.
- **Implementations in the prototype (not shared)**:

  | Kind | Location | Details |
  |---|---|---|
  | SVG, rig-driven | Characters `figParts`/`mkFig`/`miniFig` (Characters:~572-586) | Joints `J0`, poses `POSES`, faces `FP`/`face()`, expressions `EXPR`, mouths `MOUTHS` |
  | SVG, stage | Main stage layers `isAlex`/`isMia`/`isFig` (Main:~265-267) | viewBox 60×140, pose transforms `l.ll/l.rl/...` |
  | SVG, portrait | Voice (Voice:~397) | Skin, hair, shirt, glasses from `CAST` |
  | CSS spans | Preview stage `chars` (Preview:~54-60, `mk()` :~142) | Talking mouth, blink, bob |
  | CSS spans | Storyboard thumbnails (`figs`, :~70, ~185) | |
  | CSS spans | Library scene thumbnails and motion `.fig` previews (:~91-92) | |
  | CSS spans | Home project thumbnails (:~93-94) | |
  | CSS spans | Main AI plan before/after (:~360) | |
  | CSS spans | Characters cast list (:~52) | |

- **Proposed props**: `{ character: {id; skin: string; shirt: string; hair?: string; style?: 'human'|'robot'; glasses?: boolean}; pose?: PoseName; expression?: Expression; mouth?: MouthShape; talking?: boolean; flip?: boolean; size: 'thumb'|'card'|'stage' }`. Canonical colours (Alex skin `#E6B48F` / shirt `#4F7BD8`, Mia `#F0C3A0` / `#2FB5A6`) are in the fix brief.
- **A11y**: decorative (`aria-hidden`). The owning control carries the name.

## 35. Waveform — `Waveform`
- **Source**:

  | Location | Data |
  |---|---|
  | Main clip waveform (Main:~625) | `Math.sin/cos` bars, `wave` built at Main:~1214 |
  | DS clip (DS:~181) | `clip.wave` (DS:~279) |
  | Voice output and compare (Voice:~179, ~186) | |
  | Voice library cards (Voice:~229) | |
  | Voice lip-sync (Voice:~282) | |
  | AudioText clips (AudioText:~83) | |
  | Library audio (Library:~95, ~119) | |
  | AIStudio voices (AIStudio:~239) | |
  | Export audio preview (Export:~149) | |

- **Proposed props**: `{ peaks: number[] /* 0–100 */; color: string; height: number; progress?: number /* played portion tint */; markers?: {pos:number; label?:string}[]; onSeek?(pos) }`
- *Simulated*: every waveform is generated from math, not audio. The real one should come from decoded PCM peaks.
- **A11y**: decorative (`aria-hidden`) unless seekable. Seekable uses the `Slider` semantics.

## 36. Meter / fader / mute-solo — `MixerStrip`, `LevelMeter`, `LoudnessReadout`, `MuteSoloButtons`
- **Source**:
  - AudioText mixer :~97-112 (`tracks`: `tr.setVol` −30…+6 dB vertical `.fader` with `aria-valuetext`, level meter gradient green→amber→red at 65/85 %, pan −100…100 `tr.setPan`, short name in track colour).
  - Master: `master.lufs` LUFS-I, `master.tp` dBTP, status and true-peak warning; target "−14 LUFS-I · peaks under −1.0 dBTP (YouTube)". Computed by `rawLoud`/`rawPeak`/`CAL` at AudioText:~350-353.
  - Mute/Solo: AudioText `.ms.m`/`.ms.s` (helmet); Main track header M/S (Main:~617; `tr.mute`, `tr.solo`).
- **Proposed props**: `MixerStrip { name; color; volumeDb; panPct; level: number; muted; solo; onVolume; onPan; onMute; onSolo }`. `LevelMeter { level: number; peak?: number; orientation }`. `LoudnessReadout { lufs; truePeak; target: {lufs:number; tp:number} }`.
- **A11y**: the meters are `aria-hidden`; the values are given as text. M/S buttons use `aria-pressed` with the labels "Mute {track}" / "Solo {track}".
- *Simulated*: levels are computed from fader and envelope math, not audio.

## 37. Keyboard hint — `Kbd`, `ShortcutList`
- **Source**: DS `kbd` (helmet :~42), shortcut table (`SHORTCUTS`, DS:~133/~241); Main footer hints and Keyboard shortcuts dialog (`keyGroups`, Main:~1229-1230); Home help drawer (`keysHome`, `keysEdit`); Settings shortcut editor (`KS`, Settings:~171).
- **Proposed props**: `Kbd { keys: string[] /* ['Ctrl','K'] */; platform?: 'win'|'mac' }`. `ShortcutList { groups: {name; items: {label; keys: string}[]}[] }`.
- **Note**: use one shortcut registry for Main, Settings and Help. The prototype lists differ (DESIGN_SYSTEM §13.25).
