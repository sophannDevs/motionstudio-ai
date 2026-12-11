# MotionStudio AI v2 — Design system

Source of truth: the in-app design reference `prototype/project/DesignSystem.dc.html` (tabs *Foundations*, *Components*, *Editor parts*, *Simulated & integration*). Every value below was cross-checked against the 13 product screens in `prototype/project/`. Where the screens differ from the reference, the difference is listed in [§13 Inconsistencies still present](#13-inconsistencies-still-present). Build from the reference values, not from the per-screen variants.

Conventions in this document
- `DS:~238` = `prototype/project/DesignSystem.dc.html` around line 238. Other files are cited the same way (`Main:~816`).
- "Measured" contrast = WCAG 2.x relative-luminance ratio, the same formula as DS `lum()`/`ratio()` (DS:~236-237). It is recomputed here and matches what the DS page shows live.
- Nothing on the DS page is product functionality. Its buttons only raise demo toasts ending in "(demo)".

---

## 1. Principles (as stated in the DS page)

| Rule | Where stated |
|---|---|
| Dark-first, with a Light theme selectable in Settings › General › Theme | DS:~57, ~64 |
| Inter + Noto Sans Khmer / Noto Sans KR fallbacks; Lucide-style icons at 1.8 stroke | DS:~57 |
| Contrast is measured against the surface the token sits on. AA: 4.5:1 body text, 3:1 large text and UI parts | DS:~57 |
| Never use `#687181` for text. `#8B93A1` (text/muted) is the lightest grey allowed for small text | DS:~57 |
| Status is never shown by colour alone. Pair it with an icon or text ("text plus icon, never color only") | DS:~105, ~79 |
| Undo first. Confirm only when undo is impossible | DS:~122-123 |
| Icon buttons always have a label and a tooltip (hover or focus) | DS:~92 |
| Keys are handled on a focusable app root (`tabindex=-1`, `onKeyDown`), never on a global listener, and are ignored while typing | DS:~135 |
| Anything faked carries the **Simulated** pill. Toasts that report a faked result end with "(simulated)" | DS:~125, ~157 |

---

## 2. Colour tokens

### 2.1 Dark theme (default) — `COLORS` (DS:~238)

| Token | Hex | Role (from DS) | Measured against | Ratio | Status |
|---|---|---|---|---|---|
| bg/app | `#111318` | App background | text `#F1F3F5` | 16.7 | text ✓ |
| bg/panel | `#171A21` | Panels, sidebars | `#F1F3F5` | 15.65 | text ✓ |
| bg/card | `#1D2129` | Cards, inspector | `#F1F3F5` | 14.5 | text ✓ |
| bg/raised | `#252A34` | Buttons, raised surfaces | `#F1F3F5` | 12.94 | text ✓ |
| bg/selected | `#2E2A55` | Selected rows, pressed chips | `#E0DCFF` | 10.04 | text ✓ |
| line/subtle | `#262B35` | Panel & card borders, dividers (most used) | bg/card | 1.14 | decorative |
| line/default | `#303641` | Input & chip borders | bg/card | 1.33 | decorative |
| line/strong | `#363C48` | Button & menu borders | bg/card | 1.46 | decorative |
| text/primary | `#F1F3F5` | Body text | bg/card | 14.5 | text ✓ |
| text/secondary | `#C5CAD3` | Secondary text, descriptions | bg/card | 9.8 | text ✓ |
| text/tertiary | `#A0A7B4` | Icon buttons, inactive tabs & chips, meta | bg/card | 6.67 | text ✓ |
| text/muted | `#8B93A1` | Labels, hints (lightest text grey) | bg/card | 5.21 | text ✓ |
| accent/primary | `#6C5CE7` | Primary buttons (white text) | `#FFFFFF` | 4.86 | text ✓ |
| accent/ui | `#7C6CF2` | Sliders, progress, tab underline, checkboxes (not text) | bg/card | 4.06 | UI ✓ (≥3) |
| accent/text | `#9D91F7` | Links, focus ring, accents on dark | bg/card | 6.01 | text ✓ |
| accent/teal | `#36CFC0` | Secondary accent, AI | bg/card | 8.33 | UI ✓ |
| status/success | `#34C759` | Done, installed | bg/card | 7.27 | UI ✓ |
| status/success-text | `#7EE2A8` | Success text on dark | bg/card | 10.24 | text ✓ |
| status/warning | `#F5A524` | Warnings, Simulated pill | bg/card | 7.9 | UI ✓ |
| status/warning-text | `#F5B84A` | Warning text on dark | bg/card | 9.09 | text ✓ |
| status/error | `#EF5350` | Errors, delete | bg/card | 4.63 | UI ✓ |
| status/error-text | `#FF9EA2` | Error text on dark | bg/card | 8.19 | text ✓ |
| playhead | `#EF5DA8` | Timeline playhead | bg/panel | 5.64 | UI ✓ |

Supporting values used by the DS helmet and by every screen. They are not in the token table:

| Value | Use | Source |
|---|---|---|
| `#14171D` | Input / field background, progress track | DS `.inp`, `.sk` track |
| `#14161C` | Header bar background | DS:~47, all screen headers except Main |
| `#15171D` | WorkflowBar background | WorkflowBar:~16 |
| `#2A303B` | Icon-button hover background | DS `.ib:hover` |
| `#2E3440` | Button hover background | DS `.btn:hover` |
| `#7B6CF0` | Primary button hover | DS `.pri:hover` |
| `#E6E9EE` | Button / menu-item text | DS `.btn`, `.mi` |
| `#20242D` | Menu surface | DS `.menu` |
| `#22262E` | Row dividers inside cards | DS `.spec`, tree/lane ticks |
| `#3A4150` | Toggle off track, swatch borders | DS `.tg` |
| `#B9B0FA` | Link hover; toast action in Light | screen helmets `a:hover`; Settings `PAL.Light.toastAct` |
| `#C9C2FF` | `<code>` text | DS `code` |
| `#E0DCFF` | Text on bg/selected | DS `.chip[aria-pressed=true]` |
| Danger button | bg `#4A1F24`, border `#7A2E35`, text `#FFD9DB` (10.71:1), hover `#5C252B` | DS `.dan` |
| Error panel | bg `#21161A`, border `#5A2A2F` | DS:~148 |
| Warning panel | bg `#211C12`, border `#6B4E16` or `#5A4520` | Voice `.warnbox`, Settings `PAL.Dark.warnBg/warnLine` |
| Scrims | `rgba(5,6,8,.6)` dialog, `rgba(5,6,8,.5)` palette | DS:~218, ~226 |

Additional measured pairs (computed here):

| Pair | Ratio | Note |
|---|---|---|
| `#8B93A1` on `#171A21` / `#111318` / `#14171D` / `#252A34` | 5.63 / 6.0 / 5.8 / 4.65 | text/muted passes AA on every surface it is used on |
| `#687181` on `#1D2129` / `#171A21` | 3.28 / 3.54 | fails AA for text. The DS page uses it only for the splitter grip (DS:~190) |
| `#F5A524` on `#14161C` (Simulated pill on header) | 8.86 | ✓ |
| toast action `#5B4BD6` on `#F1F3F5` | 5.52 | ✓ |
| Main toast action `#4B3BC6` on `#F1F3F5` | 6.89 | ✓ |
| `#FFFFFF` on `#C62828` (Home "Move to trash") | 5.62 | ✓ |

### 2.2 Light theme — `LIGHT` (DS:~239) and Settings `PAL.Light` (Settings:~165)

These are the token names with their Light values, exactly what Settings › General › Theme › Light applies. Accent buttons keep `#6C5CE7` with white text. The toast inverts to a `#15181E` surface with a `#B9B0FA` action (DS:~64).

| Token | Hex | Role | Measured against | Ratio |
|---|---|---|---|---|
| bg/app | `#F4F5F8` | App background | `#15181E` | 16.31 |
| bg/panel | `#FFFFFF` | Panels, header, sidebars | `#15181E` | 17.78 |
| bg/card | `#FFFFFF` | Cards (with line/subtle border) | `#15181E` | 17.78 |
| bg/raised | `#EEF0F4` | Buttons, raised surfaces | `#15181E` | 15.58 |
| bg/hover | `#E6E9EF` | Hover | `#15181E` | 14.62 |
| bg/selected | `#ECE9FF` | Selected rows, pressed chips | `#3D2FB8` | 7.69 |
| line/subtle | `#E3E6EC` | Panel & card borders | `#FFFFFF` | 1.25 (decorative) |
| line/strong | `#CDD2DB` | Button, input & chip borders | `#FFFFFF` | 1.52 (decorative) |
| text/primary | `#15181E` | Body text | `#F4F5F8` | 16.31 |
| text/secondary | `#4A5262` | Secondary text | `#F4F5F8` | 7.2 |
| text/muted | `#5F6776` | Labels, hints | `#F4F5F8` | 5.22 |
| accent/text | `#5B4BD6` | Links, focus ring | `#F4F5F8` | 5.63 |
| status/error-text | `#C62828` | Error text | `#F4F5F8` | 5.16 |
| status/warning-text | `#9A5B00` | Warning text, Simulated pill | `#F4F5F8` | 4.98 |

Settings `PAL` (Settings:~164-165) carries extra theme keys that are not in the DS table. Use them in the build:

| Key | Dark | Light |
|---|---|---|
| inp (field bg) | `#14171D` | `#FFFFFF` |
| errBg / errLine | `#2A1619` / `#7A2E35` | `#FFF1F2` / `#F0B4B8` |
| warnBg / warnLine | `#211C12` / `#5A4520` | `#FFF8E8` / `#F2D49B` |
| pillFg / pillLine | `#F5A524` / `#6B4E16` | `#9A5B00` / `#F2D49B` |
| okFg | `#7EE2A8` | `#1E7A45` |
| toastAct | `#5B4BD6` | `#B9B0FA` |
| canvas (stage backdrop) | `#DDE3EC` | `#DDE3EC` |

Settings-only appearance controls (Settings:~205, ~219-223, ~267). They apply only inside the Settings board in this prototype:
- Accent: Violet `#6C5CE7`, Teal `#0B7A70`, Blue `#2F6FDB`, Rose `#C2407A`, Amber `#B4590B` (`ACC`, Settings:~167). Applied as `--acc`.
- Density: Compact (`rowPad 7px`, `navH 28px`) / Comfortable (`12px`, `32px`) (`DENS`).
- Interface text size: 12–15 px, default 13 (`--fs`).
- Reduce motion: sets `--td:0s`.
- Higher contrast: `mut←sub`, `line←line2`, `sub←tx`.
- Theme System follows `prefers-color-scheme`.

---

## 3. Typography

### 3.1 Families
- **UI**: `Inter, 'Noto Sans Khmer', 'Noto Sans KR', system-ui, sans-serif` on every screen root (DS:~46). Google Fonts weights loaded: Inter 400/500/600/700, Noto Sans Khmer 400/600, Noto Sans KR 400/600 (DS:~11). AudioText also loads Inter 800 and Khmer/KR 700 (AudioText:~11).
- **Khmer / Korean**: covered by fallback order in the root stack. Text layers on the editor stage render with `'<chosen font>','Noto Sans Khmer','Noto Sans KR',Inter,sans-serif` (Main:~1135). The subtitle preview builds the same chain (`fontFam`, AudioText:~578). Language-tagged text uses `lang` attributes (Welcome step list `lang="{{langCode}}"`, Voice library `lang="{{v.natLang}}"`).
- **Space Grotesk**: loaded only by Main (500/700) and AudioText (400/600/700). Its only use is as a selectable font for content: the text-layer font `<select>` in Main's inspector (Main:~471) and the subtitle style font in AudioText (AudioText:~230). The UI chrome never uses it.
- **Monospace**: `ui-monospace, Consolas, monospace` for `<code>` and hex fields (DS `code`, color picker hex input).
- Numeric readouts (timecodes, property values, dB, %) use `font-variant-numeric: tabular-nums`.

### 3.2 Scale — `type` (DS:~263)

| Token | Size / line height · weight | Sample use |
|---|---|---|
| display | 24 / 32 · 600 | "Export video" |
| h1 | 18 / 26 · 600 | "Export Manager" |
| h2 | 15 / 22 · 600 | Dialog titles (DS dialog `h2` 15 px) |
| body | 13 / 19 · 400 | Default root size (`font:13px/1.45`) |
| label | 11.5 / 16 · 400 | `.lbl` (`#8B93A1`) |
| khmer | Noto Sans Khmer · 14 | "សួស្តី! ថ្ងៃនេះយើងរៀន Kafka" |
| korean | Noto Sans KR · 14 | "안녕하세요! 오늘은 Kafka를 배워요" |

Other recurring sizes from the helmets:
- Button 12.5 px (md), 12 px (sm), 13 px (lg).
- Section heading `.sec`: 11 px, 600, `letter-spacing:.06em`, uppercase, `#8B93A1`.
- Card title `.card h3`: 13 px / 600.
- Tooltip: 11.5 px.
- Badge: 11 px / 600.
- WorkflowBar: 11.5 px.

### 3.3 Weights
400 body, 500 tabs and nav items, 600 headings, labels in emphasis and current step, 700 logo text, `kbd` and toast actions. Main's logo text uses `font-weight:650` (Main:~55). Inter 650 is not loaded.

---

## 4. Spacing — `space` (DS:~264)

| Token | px |
|---|---|
| space-1 | 4 |
| space-2 | 6 |
| space-3 | 8 |
| space-4 | 12 |
| space-5 | 16 |
| space-6 | 24 |
| space-7 | 32 |

Observed patterns:
- Card padding 14 (`.card`).
- Card grid gap 16.
- Header padding `0 18px`, header gap 12.
- Button padding `0 12px` (md), `0 9px` (sm), `0 14px` (lg).
- Inputs `0 9px`.
- Menus padding 4, items `0 8px`.
- Dialog body `16px 18px`, footer `12px 18px`.
- DS page content max-width 1320 px, padding `20px 22px 40px` (DS:~54).

---

## 5. Radius & elevation — `radii` (DS:~265)

| Token | Radius | Use | Shadow |
|---|---|---|---|
| r-sm | 5 | Menu items, kbd | none |
| r-md | 6 | Buttons, icon buttons, inputs, chips | none |
| r-lg | 8 | Menus, toasts, inner panels | `0 12px 32px rgba(0,0,0,.5)` (menus) |
| r-xl | 10 | Cards | none |
| r-2xl | 12 | Dialogs, command palette | `0 30px 80px rgba(0,0,0,.6)` |

Other elevations in DS:
- Drawer: `-20px 0 50px rgba(0,0,0,.4)` (DS:~223).
- Toast: `0 10px 30px rgba(0,0,0,.5)` (DS:~232).
- Pills and badges are fully rounded (`border-radius: height/2`).

Z-index order in DS: menu 30 → drawer 55 → dialog 60 → palette 65 → toast 70. The screens use 50–95 ([§13](#13-inconsistencies-still-present)).

---

## 6. Layout rules

### 6.1 App shell (all editor-style screens)
- Root: `height:100vh; display:flex; flex-direction:column; overflow:hidden`. There is no whole-page scrolling. The work area is `flex:1; min-height:0; display:flex`, and **each pane scrolls on its own** (`overflow:auto; min-height:0`). This rule comes from `docs/reference/FIX_BRIEF_AND_CANONICAL_DATA.md` › Layout and is followed by the screens.
- **Header 47 px** (`height:47px`, bg `#14161C`, bottom border `#262B35`, padding `0 18px`) on DS, Storyboard, Library, Characters, Preview and Settings. The order inside the header is:
  1. Logo → `Home.dc.html`
  2. Screen title
  3. Project chip
  4. Spacer
  5. Simulated pill and actions (order varies)

  Exceptions are listed in §13.
- **WorkflowBar 40 px** directly under the header on workflow screens 1–9 (`<dc-import name="WorkflowBar" step="N" hint-size="100%,40px">`). Settings, AI Models and DesignSystem are not workflow steps and have no bar (DS:~156).
- Home is a sidebar layout: nav 228 px (Home:~37), and the content column scrolls inside it. Welcome is a centred wizard card, max 1060×760, with a 260 px step nav (Welcome:~31-33).

### 6.2 Editor (`Main.dc.html`)

| Region | Size | Source |
|---|---|---|
| Header (menubar, project chip, undo/redo, workspace, AI Director, tasks, Simulated, Settings, Preview, Export) | 40 px | Main:~51 |
| WorkflowBar | 40 px | Main:~124 |
| Tool rail (vertical asset tabs) | 60 px; collapsed strip 32 px | Main:~127-137, ~138 |
| Left column (assets + layers) | `leftW` default 272. Workspace presets set `clamp(19% vw, 232, 300)`; drag range 220–420 | Main:~801, ~886, ~1330 |
| Assets / layers split | `layF` 46 % of column (20–75 %, ↑/↓ ±5) | Main:~197, ~1246 |
| Inspector | `rightW` default 316. Presets set `clamp(22% vw, 280, 330)`; drag range 280–460 | Main:~393, ~886, ~1331 |
| AI Director drawer (replaces inspector) | `max(rightW, min(380, 26% vw))` | Main:~1260 |
| Timeline | `calc((100vh − 102px) × tlF%)`; `tlF` default 36 (18–45, ↑/↓ ±3); `min-height:120px` | Main:~579, ~1225, ~1283 |
| Timeline toolbar / ruler / track header | 32 px / 30 px / 200 px (`HDR`) | Main:~581, ~600, ~708 |
| Track row heights | 28 default, 34 character/background, 40 audio, 22 collapsed | Main:~1202 |
| Footer status bar | 22 px | Main:~652 |

Workspace presets: `WS` (Main:~781), `layoutFor()` (Main:~886), `Alt+1…6`. Alt+0 runs "Restore default layout", which calls `wsSet('Standard Editing', true)` and shows the toast "Default layout restored".

| Workspace | Overrides on the base layout |
|---|---|
| Standard Editing | — |
| Animation | `tlF:45`, inspector tab Animation |
| AI Director | left column hidden, AI drawer open, `tlF:30` |
| Character Animation | tool = Characters, select Alex, motion path on, `tlF:38`, `layF:55` |
| Audio Editing | tool = Audio, select Voiceover, `tlF:45`, layers collapsed |
| Fullscreen Preview | left, right, timeline and rail hidden; the previous layout is restored on exit (`toggleFull`) |

Responsive hiding in Main: `.wide` is hidden at ≤1366 px (labels such as "AI Director", "· N failed", footer details) and `.xwide` at ≤1599 px (logo wordmark, workspace name) (Main:~45-46). Models collapses its task grid at ≤1365 px (Models:~34).

---

## 7. Component styles (reference values from DS helmet, DS:~13-43)

| Component | Spec |
|---|---|
| Button `.btn` (md) | h 28, padding `0 12px`, r 6, border `#363C48`, bg `#252A34`, text `#E6E9EE` 12.5 px, gap 6; hover bg `#2E3440`, text `#fff` |
| `.btn.sm` | h 26, padding `0 9px`, 12 px. Use in toolbars, table rows, chips, inline row actions, inspector inputs |
| `.btn.lg` | h 32, padding `0 14px`, 13 px. Use in dialog/wizard footers and empty-state CTAs |
| Primary `.pri` | bg/border `#6C5CE7`, text `#fff`; hover `#7B6CF0` |
| Ghost `.gho` | transparent bg and border, text `#C5CAD3`; hover bg `#252A34` |
| Danger `.dan` | bg `#4A1F24`, border `#7A2E35`, text `#FFD9DB`; hover `#5C252B` |
| Disabled | `opacity:.45; cursor:not-allowed` |
| Icon button `.ib` | 28×28, r 6, no border, transparent, icon `#A0A7B4`; hover bg `#2A303B`, icon `#F1F3F5`; 15 px icon; `aria-label` + tooltip required (`SIZES`, DS:~240) |
| Input `.inp` | h 28, padding `0 9px`, r 6, border `#303641`, bg `#14171D`, text `#F1F3F5` 12.5 px; same box for custom dropdown triggers |
| Number field | Label is a drag handle (`cursor:ew-resize`, "Drag to change") plus −/+ icon buttons and a centred tabular-nums input. ↑/↓ ±1, Shift ±10, clamped (DS:~98, ~291-292) |
| Dropdown (custom) | `.inp` trigger with `aria-haspopup="listbox"`, `aria-expanded`; opens a `.menu` `role=listbox` of `role=option` items with ✓ mark; Esc closes (DS:~99-100) |
| Slider | native `input[type=range]`, `accent-color:#7C6CF2` |
| Toggle `.tg` | 34×20 track r 10, off `#3A4150`, on `#6C5CE7`; 16 px white knob; `role=switch` + `aria-checked`; label via `aria-labelledby` |
| Checkbox | native, 15×15, `accent-color:#7C6CF2` |
| Color picker | swatch preview, hue slider (rainbow track), lightness slider, hex `.inp` (monospace, 96 px) with validation toast, 5 preset swatches (`aria-label="Use #hex"`) (DS:~108-111) |
| Chip `.chip` | h 26, padding `0 9px`, r 6, border `#303641`, text `#A0A7B4` 11.5 px; pressed (`aria-pressed=true`) bg `#2E2A55`, text `#E0DCFF`, border `#6C5CE7` |
| Tabs | `role=tablist`/`tab`, `aria-selected`, roving `tabindex`, ←/→ move. Active text `#F1F3F5` + inset 2 px underline `#7C6CF2`; inactive `#8B93A1`. Header tabs h 46, in-panel tabs h 32 |
| Card `.card` | border `#262B35`, r 10, bg `#1D2129`, padding 14, column gap 10; `h3` 13/600 |
| Menu `.menu` | absolute, min-width 180, padding 4, border `#363C48`, r 8, bg `#20242D`, shadow r-lg |
| Menu item `.mi` | h 28, padding `0 8px`, r 5, text `#E6E9EE` 12.5 px; hover/focus bg `#2E2A55`; right-aligned shortcut in `.lbl`; destructive item text `#FF9EA2` |
| Tooltip `.tt` | `span[role=tooltip]` above the trigger: bg `#F1F3F5`, text `#111318` 11.5 px, r 5; shown on `:hover` and `:focus-within`, `opacity .12s` |
| `kbd` | min 20×20, r 4, border `#363C48` with 2 px bottom, bg `#252A34`, 600 10.5 px |
| Dialog | 420 px, r 12, border `#303641`, bg `#1D2129`, shadow r-2xl; title `h2` 15 px; body 12.5 px `#C5CAD3`; footer top border `#262B35`, right-aligned `lg` buttons, Cancel first (DS:~218-222) |
| Drawer | fixed right, 340 px, bg `#1D2129`, left border `#303641`, `transform:translateX(105%→0)` `.2s`; header with title + close `.ib`; `aria-hidden` + `visibility:hidden` when closed (DS:~223-225) |
| Progress (determinate) | 6 px track `#14171D`, r 3, fill `#7C6CF2`, label row "Rendering frames · 756 / 1800 · 42%"; `role=progressbar` + `aria-valuenow/min/max` (DS:~139) |
| Progress (indeterminate) | same track, 35 % teal `#36CFC0` bar animated `ind 1.3s` (DS:~140) |
| Skeleton `.sk` | gradient `#252A34→#303641`, `shim 1.2s`, r 5; container `aria-busy="true"` (DS:~146) |
| Status badge | h 22, r 11, 11 px/600, 12 px icon + text (`badges`, DS:~271): Completed `#163222`/`#7EE2A8`, Running `#2E2A55`/`#D9D4FF`, Paused `#3A2F15`/`#F5D28A`, Failed `#3A1A1E`/`#FF9EA2`, Queued `#252A34`/`#C5CAD3` |
| Simulated pill | 11 px, padding `2px 8px`, r 10, border `#6B4E16`, text `#F5A524`. Light: border `#F2D49B`, text `#9A5B00`, bg `#FFFFFF`. Must carry a `title` saying what is faked (DS:~157) |
| Collapsible section | full-width 34 px header button, `aria-expanded`, chevron rotates 0→90° `.15s`, right-aligned summary in `.lbl` (DS:~196) |
| Splitter | 6 px `role=separator` `aria-orientation` with `aria-valuenow/min/max`, `tabindex=0`, ←/→ ±5, 2×24 grip (DS:~190, ~303) |
| Property row | grid `90px 1fr 28px`: scrub label · 26 px input (border `#6C5CE7` when keyed) · keyframe diamond toggle (`aria-pressed`, title "Add/Remove keyframe at 00:31:06") (DS:~172) |
| Keyframe types | Linear amber diamond, Ease teal circle, Hold grey square (r 1), Bezier lilac rounded diamond (`kfTypes`, DS:~278) |
| Timeline clip | `role=slider` with `aria-valuenow`; fill `<trackColour>33`, 1.5 px border (`#F1F3F5` when selected); 7 px trim handles; drag snaps to a 5 % grid; ←/→ ±5 (DS:~179-184, ~299-302) |
| Tree row | 28 px, indent 18 px per level, 4×14 track-colour bar, kind label in `.lbl`; selected bg `#2E2A55` (DS:~166) |

Scrollbars (screen helmets, e.g. Main:~33): 10 px, thumb `#303641` r 5 with 2 px `#171A21` border.

---

## 8. Track colours — `TRACKS` (DS:~242), Main `COL`/`KIND` (Main:~705-706)

| Track type | Colour | Main key | Main icon key |
|---|---|---|---|
| Background | `#4A7BD0` | `bg` | `I.image` |
| Character | `#8B7CF6` | `char` | `I.user` |
| Object | `#2FB5A6` | `obj` (also `img`) | `I.box` |
| Effect | `#C76AD8` | `fx` | `I.fx` |
| Text | `#E07A5F` | `text` | `I.type` |
| Subtitle | `#C9B458` | `sub` | `I.cc` |
| Voiceover | `#3FB97A` | `vo` | `I.mic` |
| Music | `#5AA9E6` | `music` | `I.music` |
| Sound effect | `#E3934B` | `sfx` | `I.vol` |
| Camera | `#9AA3B2` | `cam` | `I.cam` |

Rules (DS:~79): a type keeps its colour across the timeline, layer panel, mixer and export manager, and type is always also shown by icon and name. The same colours appear in AudioText (`KIND_C` voice/music/sfx, AudioText:~307), AIStudio (`TINT`, AIStudio:~346) and the Main asset lists (`ASSETS`). Clip fills use the colour at `40` alpha (`99` when selected), with the border at `99` alpha, or `#F1F3F5` with a 1 px ring when selected (Main:~1213).

Other categorical palettes:
- Scene markers `SCOL` = `#7C6CF2 #E3934B #36CFC0 #5AA9E6 #3FB97A` (Main:~711).
- Speaker colours: see §13.

---

## 9. Icons

- Style: inline SVG, Lucide-style, `viewBox="0 0 24 24"`, `fill:none; stroke:currentColor; stroke-width:1.8; stroke-linecap:round; stroke-linejoin:round` via the `.i` class. Size is 15 px in DS and most screens. Main uses 14 px; Welcome and Preview use 16 px. The tool rail uses 17 px. Decorative icons get `aria-hidden="true"`.
- No emoji icons. A ✓ glyph inside a badge or step dot is allowed (fix brief).
- Logo: 22×22. Rounded square `rx 6` `#6C5CE7`, white "M" stroke path `M6 16.5V8l6 5.5L18 8v8.5`, teal dot `#36CFC0` at (18, 17.5) r 2 (DS:~48).
- Licence noted in Settings › About: "Lucide-style icons · ISC" (Settings:~185).

Icon maps (path-string constants) per file:

| File | Constant | Names |
|---|---|---|
| Main | `I` (Main:~704, extended ~707) | play pause prev next start loop undo redo eye eyeOff lock unlock chev chevR plus search film user image box music mic type cc wave wand tr tpl spark sliders download upload grid grid2 list max cut copy trash magnet kf send clip folder check x flipH flipV star stop panelL panelR panelB zoomIn zoomOut cam vol layout ruler safe path walk hand talk fx · pointer info alert xc chevUp end kprev knext cmd clock dot retry inP outP keyboard |
| Home | `IC` (Home:~296) | home proj ai tpl asset user mic exp cpu set help plus doc imp flow film bones |
| Library | `IC` (Library:~156) | img box film music mic font diag tpl user rack laptop play pause |
| AudioText | `IC` (AudioText:~305) | play pause stop scissors trimS trimE diamond sync beat info warn err ok plus upload download trash merge lang spark volX solo hand |
| Voice | `IC` (Voice:~361) | check refresh play stop alert alertc clock loader wave xc shield mic info send |
| Models | `IC` (Models:~207) | lang cut voice seg pose lip asr img vid all check warn x dl up cloud clock pause play retry dot render shield |
| Export | `IC` (Export:~227) | pause play x retry folder trash up check warn info clock |
| Preview | `IC` (Preview:~131) | ok warn info |
| Settings | `IC` (Settings:~186) | keys art about sec (section and help-topic icons are inline in `SECS`/`TOPICS`) |
| Characters | `EYE`, `EYE_OFF` (Characters:~609-610) | other icons inline |
| DesignSystem | `CMDS`, `ctxItems`, `badges` carry inline paths (DS:~243, ~270-271) | — |
| AIStudio, Storyboard, Welcome, WorkflowBar | none (paths inline in markup) | — |

Build recommendation: one icon module (or `lucide-react`) keyed by the union of these names.

---

## 10. Notification patterns

### 10.1 Toast (the one pattern, DS:~124-125)
- Message plus at most one action (usually **Undo**). Only one toast at a time; a new toast replaces the old one (`clearTimeout` + `setState`).
- **Duration: 5 s with an action, 2.6 s without** (`toast()` DS:~249).
- Placement: fixed, bottom-centre, 22 px from the bottom.
- Surface `#F1F3F5`, text `#111318` 500, action `#5B4BD6` 700. Light theme: surface `#15181E`, action `#B9B0FA`.
- `role="status"`.
- Toasts that report a faked result end with "(simulated)" (count per screen: Characters 23, AudioText 11, Voice 10, Main/Export/Settings 9, AIStudio/Models 7, Storyboard 5, Library 4, Home/Welcome 3, Preview 0).

**Main variant** (`toast(m,kind,undo)`, Main:~816; `TK`, Main:~1227; markup Main:~665-671):

| kind | Left border / icon colour | Icon | Prefix | role / aria-live | Duration |
|---|---|---|---|---|---|
| success | `#1E7E34` | `I.check` | — | status / polite | 3.4 s (6 s with Undo) |
| info (default) | `#4B3BC6` | `I.info` | — | status / polite | 3.4 s (6 s with action) |
| warning | `#8A5A00` | `I.alert` | "Warning:" | status / polite | 3.4 s |
| error | `#B3261E` | `I.xc` | "Error:" | alert / assertive | 7 s |

Main's toast also has a Dismiss (×) button. `kind===true` means success with Undo, which calls `undoF()`. A function argument becomes a custom Undo.

### 10.2 Undo vs confirm (DS:~122-123)
- Deleting clips, scenes, layers or assets, and resetting settings, happens immediately and shows a toast with **Undo**.
- A **confirm dialog** is only for actions that cannot be undone, for example deleting installed models (DS example "Delete 7 installed models (7.6 GB)?"), clearing the cache or wiping local AI data.

### 10.3 Inline confirm (`role="alertdialog"` panel, in place)
- Used for row-level destructive or cancelling actions without a modal. Examples:
  - Settings `cf()` rows (Settings:~86) and Clear cache (Settings:~71)
  - Models remove model (Models:~117) and cancel task (Models:~188)
  - Export cancel job (Export:~199)
- Error-tinted box (`#2A1619` / `#7A2E35` in dark), warning icon, message, then **Cancel/Keep** first and the danger button second. Settings focuses Cancel (`ref="{{autoF}}"`).

### 10.4 Modal dialogs
- `role="dialog"` (or `alertdialog`), `aria-modal="true"`, `aria-labelledby` (+ `aria-describedby` where there is body copy).
- Focus moves inside on open: Cancel first, never the destructive action (DS `dlgFirst`).
- Tab/Shift+Tab are trapped (DS `dlgKey`, Main `dlgKey` Main:~1308, Home `trap()` Home:~349).
- Esc closes. Clicking the scrim closes (`closeDlgBg`), and `onClick={{stop}}` on the panel prevents propagation.
- Focus returns to the opener (DS `closePalF`, Settings `closeArt`).

### 10.5 Inline alerts and banners
- Error panel `role="alert"`: icon + bold title + detail + recovery buttons ("Retry", "Use U²-Net instead") (DS:~148). Main AI error has "Retry with Qwen2.5 7B" and "Open AI Models" (Main:~348).
- Warning box: `#221B0E` / `#6B4E16` / `#F5B84A` (Voice `.warnbox`).
- Field error: text plus warning icon in `#FF9EA2` ("Name is required"), and `aria-invalid="true"` on the input (red border `#EF5350`, AudioText/Export helmets).
- Save state in the project chip: `role="status"` (Main:~79).

---

## 11. Accessibility

| Area | Pattern in the prototype |
|---|---|
| Focus ring | `outline: 2px solid #9D91F7; outline-offset: 1px` on `.inp:focus`, `:focus-visible` of buttons, links, chips, toggles and `[tabindex]` (DS:~25). Light uses `#5B4BD6` (Settings `var(--accTx)`) |
| Contrast | text ≥ 4.5:1, UI parts ≥ 3:1, measured on the actual surface; `#8B93A1` is the floor for small text; `#687181` never for text |
| Colour independence | Status badges carry icon + text. WorkflowBar step state has a ✓ mark and SR text "(done)/(current step)". Track type is shown by icon + name. Errors carry an icon |
| Names | Icon-only buttons have `aria-label` + `title`. Inputs use `<label>` or `aria-label`. Groups use `role="group" aria-label` |
| Toggles | `aria-pressed` on toggle buttons and chips; `role="switch" aria-checked` on `.tg` |
| Composite widgets | tabs (`tablist/tab/aria-selected/aria-controls`, roving tabindex) · tree (`tree/treeitem`, `aria-level/expanded/selected`) · menus (`menu/menuitem/menuitemradio`, `menubar` in Main) · listbox (`listbox/option/aria-selected`) · command palette input `role="combobox"` (Main:~687) · splitters (`separator` + value) · clips and scrubbers `role="slider"` · AI chat `role="log"` (Main:~340) · tables as `role="table/row/cell"` div grids · `aria-current="step"` (WorkflowBar) · `aria-busy` on loading regions |
| Live regions | toasts `role=status` (Main error `role=alert aria-live=assertive`); save state `role=status`; AI "Planning changes…" `role=status` |
| Screen-reader-only text | `.sr` (Storyboard, Voice, AudioText, Models) and `.vh` (AIStudio): `position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)` |
| Keyboard | Focusable root (`tabindex=-1` + `onKeyDown`), ignored in INPUT/TEXTAREA/SELECT. Esc closes menus/dialogs/drawers. Menus use ↑/↓/Home/End and ←/→ to switch menubar menus (Main `menuKey` ~1301). Tree uses ↑/↓/Home/End/←/→/Enter/F2 (Main `treeKey` ~1305). Context menu also opens with Shift+F10 (DS). Clips: Alt+←/→ nudge (Shift = 1 s) (Main). Splitters: arrow keys |
| Shared shortcuts | Ctrl K palette, Ctrl E export, Ctrl , settings, F fullscreen preview, + / − timeline zoom (no Ctrl), Ctrl J AI Director, Space play/pause, ? shortcuts (`SHORTCUTS`, DS:~241). Settings › Keyboard shortcuts is the master list (`KS`, Settings:~171) |
| File inputs | Hidden `<input type=file tabindex=-1 aria-hidden=true>` triggered by a focusable `<button>` (all 15 file inputs follow this) |
| Reduced motion | `@media (prefers-reduced-motion:reduce)` in AIStudio (`.sk`, `.spin`), Library (motion cards), Voice (all animation/transition off), AudioText (`.a-*` title animations). Library also animates motion cards only on hover/selection/focus |
| Language | `lang` attributes on Khmer/Korean content (Welcome, Voice) |

---

## 12. Desktop screen size requirements

- Every artboard is authored at **1440×900** (`$preview` in each file's `data-props`). That is the target size.
- The product brief (ORIGINAL_PRODUCT_BRIEF §36) lists 1280×720, 1440×900, 1920×1080, 2560×1440 and ultrawide. The fix brief required checking at 1440×900 and **1280×720**, so treat 1280×720 as the minimum. No CSS `min-width` is set in the prototype. The proposed Electron setting is `BrowserWindow({minWidth:1280, minHeight:720})` (proposal, not in source).
- Adaptation mechanisms present:
  - Resizable and collapsible panels (Main)
  - Viewport-scaled panel defaults (`layoutFor`)
  - Label hiding at ≤1366 / ≤1599 px (Main), the task grid collapsing at ≤1365 px (Models)
  - Horizontally scrollable tab strips (`overflow-x:auto`)
  - Dialogs capped with `max-width:calc(100% − 32px)` / `max-height:86vh`
- Mobile is out of scope (brief §36).

---

## 13. Inconsistencies still present

These are facts in the source, not intent. The audit marks several of them fixed; see the notes.

**Sizes**
1. **Button height** `.btn`. The DS reference is 28 (sm 26, lg 32). Actual: Main 26 (r 5, 12 px), Home 30, AIStudio 30, Preview 30, Export 30, Welcome 34 (13 px). Storyboard, Library, Characters, Voice, AudioText, Models and Settings use 28 but with `padding 0 10px` and 12 px text (DS: 12 px padding, 12.5 px text). *Contradicts `audit/fix-status.txt` X26 "documented and used" and S38 "28 px buttons"; both are now recorded as partly fixed (see `AUDIT_REPORT.md`, REQ-12).*
2. **Icon button** `.ib`. The DS reference is 28 r 6. Main, Library and AudioText use 26; AIStudio uses 30 with a 1 px transparent border; Preview uses 32 with `#C5CAD3` icons. Radius is 5 in Main, Home, Storyboard, Library, Characters, Voice and AudioText.
3. **Input height** `.inp`. Main 24 (r 4, 12 px), Home/AIStudio/Export 30, Welcome 34, Preview padding-based (`6px 9px`).
4. **Chip shape**. The DS reference is 26 h, r 6. Pill-shaped chips: Main 22/r 11, Home and AIStudio 26/r 13, Storyboard, Voice and AudioText 24/r 12. Export uses 28/r 6.
5. **Menus**. DS: `#20242D`, hover `#2E2A55`, r 8. Main and Home: `#252A34`, hover `#6C5CE7` with white text, r 6. Library `.mi` hover is `#2E3440`.
6. **Dialog radius and shadow**. DS 12 / `0 30px 80px`. Main dialogs 10 / `0 20px 60px` (Main:~675, ~686). Home delete/open dialogs 10. Characters and Voice 12 / `0 24px 60px`.

**Shell**

7. **Header**. Main is 40 px with a menubar and `#111318` bg (Main:~51). Voice is 48; Export and Models use `min-height:48px`. AIStudio and AudioText are padding-based with `flex-wrap`. Home and Welcome have no header element. Export and Models show the logo without a wordmark and the title as a separate `<b>`. *X23 is marked "Same header pattern on every screen".*
8. **Project chip** variants. Height 26 (Main, AIStudio, Storyboard, Library, Voice), 28 (AudioText, Preview, Export) or padding-based (Characters). The name is regular `#C5CAD3` in Characters and Voice and 600 elsewhere. The Voice chip has no background, and its whole "Saved locally" label is `#7EE2A8`; other screens use a `#5BD38A` check with `#8B93A1` text. Only Main (`saveSt`: Unsaved changes / Saving… / Saved · ago) and Storyboard (`saveLbl`) change state.
9. **Simulated pill tooltip**. The AIStudio header pill (`class="sim"`, AIStudio:~50) has no `title`, although DS requires one. Every other header pill has a title. Implementations differ: some screens use a class (`.sim`/`.pill`), others inline styles.

**Notifications**

10. **Toast durations** differ from the DS 5 s / 2.6 s rule:

    | Screen | With action | Without action |
    |---|---|---|
    | AIStudio | 6 | 3.5 |
    | AudioText | 6.5 | 3.5 |
    | Characters | 6.5 | 3.2 |
    | Export, Models | 6 | 3.5 |
    | Library | 6.5 | 3.5 |
    | Main | 6 | 3.4 (error 7) |
    | Voice | 7 | 4 |
    | Home | 4 by default, 10 for project delete | |
    | Storyboard | always 5 | |
    | Welcome | — (no action support) | 3.5 |

    Only DS, Preview and Settings match. *X24 is marked P.*
11. **Toast look**. Action colour is `#4B3BC6` in Main and `#5B4BD6` elsewhere. Bottom offset: 22 (most), 24 (Home, Welcome), 44 `position:absolute` (Main), 72 (AIStudio). z-index ranges 50 (Storyboard) to 95 (Characters, Voice). AIStudio prefixes every toast with a green `#1E8E3E` check, including non-success messages (AIStudio:~322).
12. **Undo-first rule**.
    - Home "Delete project" uses both an alertdialog and a 10 s Undo (Home:~159-166, ~436).
    - Settings "Reset all shortcuts" confirms and then offers undo (Settings:~104).
    - Characters' low-quality cutout confirm puts the primary "Save anyway" before "Keep editing" (Characters:~218).
    - Home "Move to trash" is a custom filled `#C62828` button, not `.dan`.
13. **Danger button styles**. DS, Export and Models use `#4A1F24/#7A2E35/#FFD9DB`. AIStudio `.dan` uses `#3A1E22/#7A2F35/#FF9EA2`. Characters `.dng` is outline-only. Settings `.dan` uses text and border colour only.
14. **Disabled styling**. Opacity is .45 (most), .5 (AIStudio, Settings), .4 (Characters `.ib`) or .35 (Voice/AudioText `.ib`). Storyboard and Library use `cursor:default` instead of `not-allowed`.

**Colour**

15. **Near-duplicate greys** still in screens:

    | Role | Variants in use |
    |---|---|
    | Header / field / workflow bar | `#14161C` / `#14171D` / `#15171D` |
    | Panel | `#171A21` vs `#161A22` (Main, Characters) |
    | Card | `#1D2129` vs `#1F2330` (Welcome, AIStudio, Characters), `#20242D` (Main, DS menu), `#1A1D24` (Main timeline bg) |
    | Hover | `#2A303B` vs `#2E3440` vs `#2A2F3A` (Main, Library, Voice) |
    | Border | `#303641` / `#363C48` / `#39404D` (Main, Characters) / `#3A4150` / `#4A5160` |
    | Secondary text | `#C5CAD3` vs `#C9CED6` (Main, Characters, Voice) |
    | Text | `#E6E9EE` vs `#F1F3F5` |
    | Success text | `#5BD38A` (11 screens) vs `#7EE2A8` (token) |
    | Selected | `#2E2A55` vs `#3A3270` (Main palette/chat, Library, Characters, Voice, Export, Models) vs `#24213F` (Welcome) vs `#2A2550` (Main) |

16. **Theme palettes**. Light/Dark switching exists only inside Settings and inside Welcome's own picker. The two palettes differ:
    - Welcome dark `line2 #303641` vs Settings `#363C48`; `selBg #24213F` vs `#2E2A55`.
    - Welcome light `card #F8F9FB` vs `#FFFFFF`; page `#E6E9EF` vs bg `#F4F5F8`.
    - The Settings Dark `sub` is `#A0A7B4` (= DS text/tertiary), not text/secondary `#C5CAD3`.
17. **Speaker colours** are not shared:

    | Speaker | AudioText `WHO_C` | Voice `CAST.c` | AIStudio `CAST.c` |
    |---|---|---|---|
    | Mia | `#7FE3D8` | `#7FE3D8` | `#2FB5A6` |
    | Teacher Kim | `#F5B84A` | `#F0A08A` | `#F5B84A` |
    | Sophea | `#F0A6CA` | `#F2C48D` | `#E07A5F` |
    | Robo Guide | — | `#C5CAD3` | `#A0A7B4` |

    Main's subtitle speaker colour (Main:~1135) covers only Alex and Mia.

**Type & icons**

18. **Fonts**.
    - Models loads Inter only and its root stack has no Khmer/KR fallback (Models:~11, ~39).
    - Storyboard loads no Noto Sans KR and omits it from the root stack.
    - Export loads no Noto Sans KR but lists it.
    - Root size is 12 px in Main (`.lbl` 11 px), 13.5 px in Welcome and 13 px elsewhere.
19. **Icon size and paths**. `.i` is 14 / 15 / 16 px depending on the screen (§9). The same "check" icon has three path strings: `M5 12l5 5L20 7` (Characters, AudioText, Preview, Export), `M20 6 9 17l-5-5` (AIStudio, Voice), `M20 6L9 17l-5-5` (Storyboard, Library).
20. **Progress and badges**.
    - Progress bars are 4 px (Main tasks), 5 px (Models downloads) or 6 px (DS, Export, AIStudio); the AIStudio track is `#252A34` instead of `#14171D`.
    - Badges are 22/r 11 (DS), 20/r 10 (Models `.badge`), 18/r 9 (`.tb` tab counters in Export and Models) or r 4 (Storyboard `.st`).
    - `.tg` is defined but unused in Models.

**Interaction & a11y**

21. **Focus ring offset**. 1 px is standard. Welcome uses 2 px; the Library and Storyboard `.root` and Library list items use −2 px.
22. **Tabs without arrow-key navigation**: Main inspector (Main:~396), Characters (Characters:~64), Preview (Preview:~100), AIStudio (AIStudio:~74, ~256) and the DS demo tabs. Arrow keys work in the DS header, Voice, AudioText, Export, Models and Library.
23. **Column splitters**. Main's left/right width handles are `aria-hidden` and mouse-only (Main:~234, ~328, ~394). Only the horizontal splitters (timeline, layers) are keyboard-operable.
24. **Reduced motion** is not handled where animations run in Main, DS (`shim`, `ind`), Export (`stripe`), Storyboard and Characters (`spin`). Settings "Reduce motion" only changes the Settings board's own `--td`.
25. **Keyboard root and palette**. Export, Models and Welcome have no root key handler. The command palette exists only in Main and DS.
    - Main's Ctrl+E / Ctrl+, / Ctrl+N / Ctrl+Shift+V open the palette pre-filtered instead of navigating (`cmd()`, Main:~861).
    - Main implements 7 bindings that the Settings master list (`KS`) lacks: Cut Ctrl+X, Select all Ctrl+A, Show/hide layer Shift+H, Bring forward Ctrl+], Send backward Ctrl+[, Clear in/out Alt+X, Toggle grid Ctrl+'. DS states that the editor implements "exactly what it lists".
26. **Radius token vs DS itself**. The `r-sm 5` token says "kbd", but DS's own `kbd` uses r 4. Settings says the accent colour is "Used for … focus rings", but the ring uses `--accTx`, not `--acc` (Settings:~219, ~365).
