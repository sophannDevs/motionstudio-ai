# MotionStudio AI v2: interaction specification

This document describes how the approved v2 prototype behaves, and is the reference to implement from. Each item gives the current behaviour and its source identifiers. Where useful, a **Production note** says what must change in the real Electron + React/TypeScript build.

**Conventions**
- `Main.dc.html:~1234` means `prototype/project/Main.dc.html` at about that line. Identifiers in `code` are state keys, methods or constants in that file.
- **SIM** marks simulated behaviour: timers standing in for processing, fake AI or audio results, toasts standing in for OS actions.
- Demo project: 60 s (`DUR=60`), 30 fps (`FPS=30`), 1920×1080; five scenes (`SCENES`) at 0–12, 12–24, 24–36, 36–50 and 50–60 s; eleven dialogue lines (`SUBS`).
- No shared state: every artboard keeps its own state, navigation is plain `<a href>`, and a reload resets a screen. Only Home, Settings and Welcome persist anything, each under its own localStorage key, read by no other screen.
- Audit IDs (E19, X01, …) refer to `audit/findings.md` and `audit/fix-status.txt`.

---

## 1. Canvas interactions (Main)

State: `sel`, `multi`, `part`, `ctool` (`'select'|'hand'`), `camView`, `stageZoom`, `grid`, `rulers`, `safe`, `showPath`, `guide`, `drag`, `dropStage`, `quality` (`Main.dc.html:~796–803`). Layer geometry `x,y,w,h` is stored as % of the 1920×1080 stage; the inspector shows px (`x×19.2`, `y×10.8`, `FD` ~1167).

### 1.1 Selection

| Gesture | Result | Source |
|---|---|---|
| Click an object | `select(id)` sets `sel` and clears `multi`, clip selection, `selKey` and `drafts`. A move drag starts unless the object is a Background layer that wasn't already selected, is locked, or a modifier is held. | `l.down` ~1136, `select` ~893 |
| Ctrl/Cmd/Shift + click | Toggles the layer in `multi` and sets `sel` to it; no drag | `select` ~893 |
| Click empty stage | Clears `sel`, `part`, `selClip`, `selClips`, `multi`, `selKey` | `stageDown` ~1313 |
| Enter on a focused object | Selects it (objects are `role=button tabIndex=0`) | `l.key` ~1137 |
| Esc | Clears `multi`, clip selection, `selKey` and the rename field; `sel` is kept | `onKey` ~857 |

- **What is drawn:** visible, non-audio, non-camera layers that are *active* at the playhead or selected. *Active* means the layer is visible, a clip of it covers `t`, and that clip's track is visible (`active` ~833). A selected layer that isn't active is drawn at ≤25 % opacity, labelled "· not on screen at the playhead".
- **Selection box** (`box` ~1139): computed in stage space, mapped through the camera (`mx`/`my`) and rotated with the layer. Purple `#7C6CF2`, amber when locked; label is the name plus "› part" / "· locked".

### 1.2 Move, resize, rotate

- **Move** (`onMove` mode `move` ~1318): the pointer delta is converted to stage % and divided by the camera zoom. Snapping: the object's left/centre/right snap to the 0/50/100 % lines within 1.2 %, and its top/middle/bottom within 1.6 %. Pink guides (`guideV`/`guideH`) show while snapped; Alt disables snapping.
- **Resize:** 8 handles (`box.hs` ~1142). Edges change one dimension, corners both; Shift on a corner keeps proportions. Minimum 1 %. Left/top handles also move `x`/`y`. Width/height are base properties and can't be keyframed.
- **Rotate:** the top handle (`box.rot`) sets the angle around the anchor; Shift snaps to 15°.
- **Nudge:** arrow keys on a focused object move it 0.5 %, or 5 % with Shift; repeated nudges merge into one history entry "Nudge <name>".
- **Auto-key:** all edits go through `setProps` (~841). If the property already has keys, the edit creates or updates a key at the playhead frame; otherwise it writes the base value. It also records the edit category in `manual[id]`, which feeds AI Director warnings.
- **Undo:** one step per gesture — `begin(label)` on mousedown, `finishPend()` on mouseup (~822, ~1335).
- **Locked layer:** no drag, no handles, not-allowed cursor. Inspector edits are refused with the warning toast "<name> is locked — unlock it in Layers (Shift+L) to edit" (`canEdit` ~838). The Hand tool also hides the handles.

### 1.3 Zoom, pan, overlays

- **Canvas zoom** (`stageZoom` select): Fit, 25, 50, 75, 100, 200, 400 %. Fit = `min(100cqw, 100cqh·16/9)`; the other values make the stage `1920×pct` px wide inside the scrollable `stageWrap` (`stageW` ~1147). The canvas context menu has "Zoom to fit". There is no keyboard zoom for the canvas (+/− zoom the timeline).
- **Hand tool** (H or the toolbar): objects get `pointer-events:none` and dragging scrolls `stageWrap` (mode `pan` ~1333); V returns to Select. **Space-drag pan is not implemented** (Space plays).
- **Overlays:** Grid (Ctrl+'); Rulers (Shift+R, labelled 0–1920 px); Safe areas (no shortcut; Action safe = 5 % inset, Title safe = 10 %, ~280); Motion path (see 3.6).
- **Preview quality** select: Full 30 / Half 15 / Quarter 10 / Proxy 10 fps (`QFPS` ~782). It quantises playback and adds a CSS blur (`qFilter`). SIM: no real proxies.

### 1.4 Camera view and stage view

- **Camera view** (`camView`, default `true`): the stage gets the camera evaluated at the playhead — `rotate(−r) translate(…) scale(zoom/100)` plus jitter when `shake` is on (`camT` ~1144). The same evaluation applies paused and playing. A hidden camera layer means no transform.
- **Stage view:** no transform. The camera frame is drawn as a box with the outside dimmed 40 %, labelled "Camera frame · <shot> · N%" (`camBox` ~1143). Shot names: ≥150 % Close-up, ≥120 % Medium shot, else Wide shot.
- **Switching:** the Camera/Stage segmented control, Shift+C, View › Switch…, or the canvas context menu. The Camera tool (C) selects the camera and switches to stage view (`cmd 'tcam'` ~875).

### 1.5 Drop targets and adding assets

- **Drag from the asset panel** (`a.drag` sets `this.dragAsset`). Over the stage, dragover sets `dropStage` (stage outlined `#9D91F7`); drop calls `addAsset(a, null, null, pos)` with the drop point converted from camera space to stage space (`dropStage` ~1255). Track lanes: see 2.10.
- **Other ways to add:** double-click an asset, "Add at playhead", or the asset context menu — all call `addAsset` at the playhead.
- **`addAsset` rules** (~965):
  - Items with `href` (AI tools, templates, Import SRT, Translate) only toast "Use 'Open' in the panel below".
  - Animations route to `applyAnim`, transitions to `applyTransition`, subtitle presets to `subAction`.
  - A playhead within 0.2 s of the end gives a warning toast.
  - Duration = `durOf(a)`: parsed from the metadata text, the real length of an imported file, or a per-category default (characters 6 s, objects 5, media 5, text 4, effects 6, audio 4, voiceover 4, backgrounds 12), clamped to the end.
  - Backgrounds replace the Background layer's clip (always overwrite, Dissolve). Everything else creates a new layer — visual at index 1 (top of the stack, under the camera), audio appended — and a clip on the first free, compatible, unlocked track or a new track, placed with `place()` in the current edit mode (2.5).
- **Import** (Ctrl+I or the button; `importFiles` ~958): a real file picker. Images get an object URL; audio and video lengths are read from metadata. Video and other files become generic `obj` boxes (`kindOfAsset` ~963). Imported audio is listed under Audio as SFX.

### 1.6 Context menus

| Target | Items | Source |
|---|---|---|
| Canvas object | Add keyframe · Bring forward · Send backward · Duplicate layer (disabled for the background) · Lock/Unlock · Hide · Ask AI Director about this layer · Delete layer + N clips | `l.ctx` ~1138 |
| Empty stage | Paste clips at playhead · Switch camera/stage view · Grid · Rulers · Safe areas · Zoom to fit | `stageCtx` ~1256 |
| Layer row | Rename · Duplicate layer · Hide/Show · Lock/Unlock · Bring forward · Send backward · Group selection · Ungroup · Ask AI Director · Delete layer + N clips (disabled for the camera) | `r.ctx` ~1101 |
| Group row | Ungroup "G" · Hide/Show group · Lock/Unlock group | ~1107 |
| Track header or empty lane | Paste at playhead · Move playhead here · Collapse/Expand track · Lock/Unlock track · Add <kind> track below · Remove track + N clips | `tctx` ~1203 |
| Clip | Split at playhead · Duplicate clip · Copy clip · Add keyframe at playhead · Jump to clip start · Add transition · Dissolve · Ask AI Director about this clip · Delete clip | `c.ctx` ~1221 |
| Asset | Add at playhead (or its description, for link items) · Preview · Add/Remove favorite | `a.ctx` ~1090 |

Behaviour (`openCtx` ~891, `menuKey` ~1301): the menu is clamped/flipped inside the viewport (sized as 260 px wide, 27 px per item); the first enabled item gets focus; ↑/↓/Home/End move; Esc closes and returns focus; Tab closes; clicking elsewhere closes (root `closeAll`). "Ask AI Director" items open the drawer with the prompt pre-filled "For <name>: ".

**Production note:** store geometry in document units, not stage %. Use pointer events with pointer capture (the prototype uses root `onMouseMove`/`onMouseUp`, and `onMouseLeave` ends a drag). Add Space-drag pan, Ctrl+wheel zoom, marquee selection and multi-object move — the prototype only ever drags `sel`.

---

## 2. Timeline interactions (Main)

Data: `T0()` (~740) gives 13 tracks `{id,n,kind,mute,solo,lock,vis,col}` in this order: Camera, Titles, Speech bubbles, Subtitles, Effects, Objects, Props, Alex, Mia, Background, Voiceover, Music, SFX. `CL0()` (~741) gives clips `{id, t:trackId, s:start, d:duration, n:name, ly:layerId, …}` with optional `text`, `spk`, `tr` (transition), `bgv`, `fxv`, `anim`, `fadeIn`/`fadeOut`, `pend`. Pixels per second `pps = 14 × zoom`; track header `HDR = 200` px.

### 2.1 Clip selection
- Click (`selectClip` ~896): sets `selClip`, sets `sel` to the clip's layer, clears `multi`. Ctrl/Cmd/Shift+click toggles the clip in `selClips`. Ctrl+A (`selectAll` ~938) selects every clip on an unlocked track. Clicking an empty lane (`laneDown`) or Esc clears the clip selection.
- The selected clip has a white border; other clips of the selected layer are tinted. The toolbar shows `selClipInfo`.

### 2.2 Drag (including between tracks)
- Mousedown on the clip body runs `begin('Move clip')`, drag mode `clip`. No drag on a locked track or layer, or when a modifier is held.
- **Horizontal** (`onMove` ~1321): `start = os + dx/pps`, clamped 0…60−d and rounded to the frame. Snapping (`snapT`) within 7 px to the playhead, 0, 60, every other clip's start/end, and the in/out points. Alt disables it; N toggles snapping.
- **Vertical:** the target is the lane under the pointer (`overTrack`, set on lane `mouseenter`). It is accepted if that track is unlocked and of the same kind, or both tracks are audio. The clip keeps its layer (`ly`), so an Alex clip can sit on the Mia track.
- The layer's keyframes inside the clip's span move with it.
- **Mouseup** (`onUp` ~1337): if the clip moved, `place()` resolves overlaps on the target track for the edit mode; toast "Overwrote N overlapping clips" / "Inserted — later clips on the track moved right" with Undo. The whole drag is one history entry.
- **Keyboard:** clips are focusable. Enter selects. Alt+←/→ nudges 1 frame (Shift: 1 s); the keys move too; nudges merge in history and **do not** resolve overlaps.

### 2.3 Trim
Edge handles call `trimL`/`trimR` (~1219) with `begin('Trim clip')`. Minimum length 0.3 s; the start stays ≥0 and the end ≤60; snapping as for moves. Keyframes are not shifted, and overlaps are **not** resolved (a trim can overlap a neighbour).

### 2.4 Split
S, the toolbar button or the context menu (`split` ~921). Splits the selected clip at the playhead frame; if that clip isn't under the playhead, it uses the selected layer's clip there. The playhead must be more than 0.01 s from both ends. The left part keeps its id and gets `fadeOut:0`; the right part gets a new id, `tr:null`, `fadeIn:0`, and becomes the selection. Toast with Undo.

### 2.5 Overwrite and Insert (`editMode`, `place()` ~916)

| Mode | Effect on other clips on the same track |
|---|---|
| Overwrite (default) | Clips fully covered are removed; partly covered clips are trimmed; a clip spanning the new one is split into left and right parts |
| Insert | Clips starting at or after the new start move right by its duration, trimmed at 60 s or dropped if they would start past it; a clip spanning the insert point is split and its right part moves |

`lastTrim` counts the clips affected, for the toast. The mode applies to asset add/drop, paste, the end of a clip drag, and animation presets (`applyAnim`). Backgrounds always overwrite; duplicate avoids overlap with a new track; trim and nudge don't use `place()`. Toggle: the toolbar's Overwrite/Insert control; the footer shows the mode.

### 2.6 Duplicate, copy, paste, delete
- **Ctrl+D** (`dupSel` ~923): with clips selected, `dupClips` puts each copy right after its original (clamped to the end), or on a new track of the same kind below the source track if that spot is busy. With no clips selected, it duplicates the layer (4.4).
- **Ctrl+C / X / V** (~936–937): an internal clipboard (`this.clipboard`), not the system clipboard. Relative offsets are kept; paste goes to the playhead in the current edit mode. Clips whose layer is deleted or whose track is locked are skipped; if none can be pasted, an error toast.
- **Del:** see 4.5 (keyframe → clips → layer).

### 2.7 In/out range
- I / O set the in/out points at the playhead frame (`setIn`/`setOut` ~950); in must be at least one frame before out, else a warning toast. Alt+X clears (`clearRange`).
- `range:{i,o}` is document state, so it's undoable. It is shown as a shaded box on the ruler (`rangeBox`) and "In/out …" in the transport.
- It drives loop playback, the Play start position, the AI Director's "Time range" scope, and clip snapping. **It is not passed to Export** (E18 partly fixed).

### 2.8 Playhead, scrubbing, playback
- `t` is always frame-rounded (`fr`); every `seek()` pauses. Mousedown on the ruler (`scrubDown`) starts a `scrub` drag.
- Transport: Previous keyframe, Start, Previous frame, Play/Pause, Next frame, Next keyframe, Loop.
- Playback (`togglePlay`/`tick` ~844–846): a `requestAnimationFrame` loop on `performance.now`, frames quantised to the preview-quality fps. At 60 s (or the out point) it jumps to the start/in point if Loop is on (the default), otherwise stops. Play at the end restarts from 0 or the in point.
- Timecode `fmt` is HH:MM:SS:FF, shown as "00:00:31:06 / 00:01:00:00".

### 2.9 Zoom, Fit, follow, panel
- Zoom 0.3–4 (default 1.35): + / − and Ctrl+ + / Ctrl+ − step ±0.25; the slider steps 0.05. **Fit** sets `zoom = (width − 200 − 24)/(60×14)` and scrolls to the start (`zoomFit` ~849). Ruler ticks every 10/5/2/1 s depending on `pps`.
- **Follow playhead:** only during playback (`follow()`), scrolling when the playhead leaves the view. No toggle.
- **Panel height** `tlF`: 18–45 % of (viewport − 102 px); drag the separator, or ↑/↓ on it for ±3.
- **Collapsed strip:** the collapse button or View › Hide timeline sets `showTl:false`, leaving a strip with "Show timeline", "Timeline hidden · TC · Scene NN" and a playhead progress bar. In the Fullscreen Preview workspace the strip offers "Exit fullscreen preview".

### 2.10 Track controls

| Control | Tracks | Effect | Undo |
|---|---|---|---|
| Collapse ▸ | all | Row shrinks to 22 px; thumbnails, waveforms and key diamonds hidden | Not recorded (`colT` is a direct `setState`) |
| M (mute) | audio | Dims the track. SIM: no audio engine | yes (`setTrack`) |
| S (solo) | audio | Dims the non-soloed audio tracks. SIM | yes |
| Eye | visual | Hides the track; layers whose clip is on it aren't drawn (`active()`) | yes |
| Lock | all | Blocks clip edits (move, trim, split, delete, duplicate, paste) and drops (`canClip` ~839). Does **not** block canvas or inspector edits of the layer | yes |

- Normal row heights: audio 40 px, Character/Background 34 px, others 28 px.
- **Add track** (`addTrack` ~954): Text, Objects, Character, Effects, Voiceover, Music, Sound effects. A new track goes after the last track of its kind; if there is none, visual tracks go before the first audio track and audio tracks at the end. From the track context menu it goes directly below that track.
- **Remove track** (`removeTrack` ~955): refused for a locked track; deletes its clips but keeps their layers. Toast with Undo.
- **Lane drop** (`tr.dov`/`tr.drop` ~1207): `dropOk` (~1314) allows animations only on character tracks, transitions on any non-audio track, subtitle styles on the Subtitles track, and everything else by `trackOk` (audio on any audio track, images on Objects). During dragover an insertion marker shows the drop time — purple if allowed, red if not — and the lane is tinted. A refused drop gives the error toast "'X' is … — it can't go on the 'Y' track".

**Production note:** use integer frames internally; build a real collision engine (covering trim and nudge too) plus ripple/roll edits; connect mute/solo to a real audio graph; make follow-playhead a setting; share the in/out range with Export.

---

## 3. Keyframe editing (Main)

### 3.1 Data model
The specification model is `{prop, t, value, ease}`. The prototype stores `layer.keys[] = {id, p, t, v, e, bz}`, created by `kp(p,t,v,e)` (~722): `p` is the property, `v` the value, `e` the ease name (Linear, Ease-in, Ease-out, Ease-in-out, Hold or Custom), and `bz` the cubic-bezier control points (`EASE` ~719).

| Prop (`PROPS` ~721) | Layers | Unit / display |
|---|---|---|
| `x`, `y` | visual | stage %, shown as px (×19.2 / ×10.8) |
| `sc` | visual | % (the inspector field clamps 1–1000) |
| `r` | visual, camera | ° (camera −15…15) |
| `o` | visual | % |
| `zoom`, `px`, `py` | camera | %, pan units −30…30 |

`kprops(l)` is `zoom, px, py, r` for the camera and `x, y, sc, r, o` for visual layers. Audio layers have no keyframes (`animatable` ~899). A property with no keys uses its base value `l[p]` (100 for `sc`, `o`, `zoom`, otherwise 0).

### 3.2 Evaluation at the playhead (`ev(l,p,t)` ~834)
The property's keys are sorted by time. Before the first key the value is the first key's; after the last, the last key's. Between keys `a` and `b`: if `a.e === 'Hold'` the value is `a.v`, otherwise `a.v + (b.v − a.v) · bezY(a.bz, u)` — **the left key's ease shapes the segment**. The same evaluation runs paused and playing, on the canvas, in the inspector and for AI thumbnails.

### 3.3 Diamonds and ways to add keys
- **Inspector diamonds** (`kfField` ~1154) on Position X/Y, Scale, Rotation, Opacity and the camera's Zoom/Pan X/Pan Y/Rotation: filled amber when there's a key at the playhead, amber outline when the property is animated, grey otherwise. Clicking runs `toggleKey(p)` (~904): add a key with the evaluated value, or remove the one there. Removing a property's last key sets its base value to that key's value. Width/Height have no diamond.
- **Add all (K)** — also the timeline button, Animation menu, Keyframes panel and context menus: `addKf` (~901) keys every `kprops` property not yet keyed at the playhead with its evaluated value, then selects that time. Toast with Undo.
- **Auto-key:** any edit to an animated property writes a key (1.2).
- **Inspector X/Y/W/H/S/R fields** keep a draft in `drafts[key]`; Enter or blur commits, Esc discards (~1168). Scale is an absolute %.
- **Clip diamonds** (~1216): drawn on each clip at the layer's key times within that clip (not on collapsed tracks); the selected time is white.

### 3.4 Select, move, delete
- **Select:** click a clip diamond or a row in the Keyframes list. That sets `selKey={ly, t, p:null}` (all properties at that time) and moves the playhead there. `[` / `]` (`jumpKey` ~907) select the previous/next key time on the selected layer and move the playhead.
- **Move:** drag a clip diamond (mode `key` ~1327). It moves every key of that layer at that time, constrained to the clip's span; the playhead follows. One undo step "Move keyframe". Landing on another key's time doesn't merge them.
- **Delete:** Del with `selKey` set, the trash button on a list row, or Edit › Delete keyframe(s) (`deleteKeys` ~909). Toast with Undo.

### 3.5 Easing and graph editor (Animation tab)
- Ease chips Linear, Ease-in, Ease-out, Ease-in-out, Hold (`setEase` ~912) apply to the selected keys; disabled when nothing is selected.
- The graph (150 px, `setGraph`) draws the bezier, or a step for Hold. Two handles (`bez1`/`bez2`) can be dragged (mode `bez` ~1334; x clamped 0–1, y −0.5–1.5), which sets `e:'Custom'`. One undo step "Change easing". Readout: "cubic-bezier(…)" or "hold (step)".

### 3.6 Motion path
Shown when `showPath` is on (toolbar or View menu) and the selected visual, non-camera layer has at least 2 distinct `x`/`y` key times (`pathPts` ~1145). It is sampled every 1/6 s between the first and last key, through the layer's centre (95 % of its height for characters). Markers sit at the key times; the one at the playhead has a white border. **Display only** — the path and markers can't be dragged.

**Production note:** store keys per property track (sorted, stable ids); add per-segment interpolation, dope-sheet marquee selection, same-frame collision handling, and an editable motion path with spatial bezier handles.

---

## 4. Layer management (Main)

### 4.1 Tree
- **Order:** `layers[]` top to bottom; the first entry is the top of the stack (the canvas renders `layers.reverse()`). The camera `cam` is always first and can't be moved, regrouped or deleted (`move`/`reorder` ~948–949).
- **Groups:** a group is the string `grp` on contiguous layers. The tree shows a group row with its member rows indented (~1103).
- **Rows:** name, eye and lock toggles. A row is dimmed when the layer is hidden or not active at the playhead. Character layers with `kids` expand (`exp`) into bone/part rows; selecting one sets `part`. Part rotation works only for Alex's Head, Left Arm and Right Arm (`partRotOk` ~1159); other parts show "<part> is posed in Characters. Head and arms can be rotated here" (~434).
- **Search:** the `lq` box filters by layer or group name.
- **Keyboard** (`treeKey` ~1305, roving tabindex): ↑/↓/Home/End move selection and focus; → expands, ← collapses; Enter or F2 renames.
- **Panel split:** the assets/layers splitter `layF` is 20–75 %; drag it, or ↑/↓ ±5, Home 75, End 20. The Layers section can be collapsed.

### 4.2 Rename
F2, double-click, Enter in the tree, or the context menu (`startRename` ~939); locked layers refuse. Enter or blur commits (empty text becomes "Untitled"); Esc cancels. Focus returns to the row. One undo step.

### 4.3 Reorder and groups
- **Drag a row onto another** (`reorder` ~949): the layer moves above the target and takes the target's group. Toast with Undo.
- **Ctrl+] / Ctrl+[** (`move` ~948): swap with the neighbour, adopting the neighbour's group; an info toast at the top or bottom of the stack.
- **Group, Ctrl+G** (`group` ~941): needs at least 2 non-camera layers in `multi`/`sel`, all editable. The group is named "Group N" and its members become contiguous at the first member's position. **Ungroup, Ctrl+Shift+G** clears `grp` for every member of the selected layer's group.
- **Group row:** click selects all members into `multi`; its eye/lock set all members (`setGroup`, undoable); collapsing it (`closedG`) isn't in history.

### 4.4 Visibility, lock, duplicate
- **Visibility:** Shift+H or the eye (`toggleVis` ~946). Hidden layers aren't drawn, so they can't be clicked on the canvas.
- **Lock:** Shift+L or the lock (`toggleLock` ~945). Lock blocks every edit path (`canEdit`), including AI plans.
- **Duplicate layer** (`dupLayer` ~927): not for the camera or background. The copy is named "<name> copy", offset +3 % in x and y (keys too) and inserted above the original. All its clips are copied onto **new** tracks — one per source track, each inserted below its source.

### 4.5 Delete scope (`delInfo`/`deleteSel` ~931–935)
1. If a keyframe time is selected, those keys are deleted.
2. Otherwise, if clips are selected, those clips.
3. Otherwise the selected layer **and all its clips** ("Delete layer + N clips"). Tracks are kept. The camera can't be deleted (a warning toast suggests hiding it); selection moves to the background or the next layer.

The Edit menu and timeline-button labels follow the same scope, and are disabled with nothing selected.

### 4.6 Relation to tracks (E19, partly fixed)
Layers and tracks are separate arrays with **separate order**; canvas stacking comes from layer order only. A layer's clips can sit on any compatible track. Track visibility hides layers (through `active()`); track lock blocks only clip edits; layer lock blocks everything. Deleting a layer removes its clips and keeps the tracks; removing a track removes its clips and keeps the layers.

**Production note:** pick one model — tracks are layers, or each layer owns exactly one track — so that order, visibility and lock are shared, and lock semantics are consistent.

---

## 5. Character preparation (Character Studio, `Characters.dc.html`)

**Data:** `CAST0` (~614), normalised by `mkChar()` (~620).

| Character | Type | Initial state |
|---|---|---|
| Alex | Rigged | cut done and saved |
| Mia | Sprite | 6 poses (`MIA_POSES`), 7 mouths |
| Teacher Kim | Static | cut queued |
| Robo Guide | Rigged | rig `'failed'` |
| Sophea | Rigged | — |

Defaults: `cur:'alex'`, `tab:'overview'`. Tabs: Overview · Appearance/Cutout · Body parts · Rigging ("Poses" for a Sprite) · Expressions · Animations · Voice · Lip Sync. `pickChar` keeps the current tab and resets transient state; `goTab` clears running test/preview intervals. The header "Simulated" pill covers cutout, pose detection, auto-rig and voice preview.

### 5.1 Types
Set when a character is created (New-character dialog: Static (default), Sprite, Rigged). On the Rigging tab a Static character offers **Make rigged** (`toRig` ~838: runs the SIM auto-rig; no undo) and **Use poses (Sprite)** (`toSprite` ~839: undo through the toast). Sprite and Rigged characters can't change type.

| Type | Body parts / Rigging | Expressions | Lip sync |
|---|---|---|---|
| Static | off cards | off | off |
| Sprite | poses grid; no body parts | one face image per expression | 7 mouth images |
| Rigged | bones, IK, pivots | all 8 via the face rig, with intensity | 7 shapes from the rig |

Animation compatibility (`compat` ~664): Static gets only `'all'`-level animations; Sprite gets "Pose swap"; Rigged gets everything once `rig.st==='ok'`.

### 5.2 Cutout
- **State:** `c.cut = {st, prog, dev, edge:4, feather:2, thresh:52, strokes, redo, saved, stale, box}`, with `st` ∈ `idle|queue|run|done|low|fail`.
- **Remove background** (`runCut` ~635, SIM): a 110 ms interval adds +9 % on GPU (~1.2 s) or +5 % on CPU (~2.2 s). At 100 % it sets `done`, clears the strokes, and toasts "…(simulated)". It never fails on its own; failure and low quality only come from the "Prototype states" strip. Device select GPU/CPU; model select has only U²-Net enabled (SAM 2 and BiRefNet are disabled with "Install in AI Models").
- **Brushes:** Erase (E) and Restore (R) — size `brush` 4–80, default 24, `[`/`]` ±4 — and Pan (H). They only work on a finished cut. "Mask overlay" tints the edits.
- **Strokes** are stored as `{t:tool, w, pts}` in `cut.strokes`, with points at least 0.6 canvas units apart. Consecutive strokes with the same tool and width merge into one render group; past `MSLOT=24` groups, the toast "Prototype limit: 24 brush edits · undo some or Apply & save" (~611, ~750).
- **Brush undo/redo** (`undo`/`redo` ~734–735): pops `strokes` onto `redo` and back. Ctrl/Cmd+Z, Ctrl/Cmd+Shift+Z, Ctrl/Cmd+Y (Ctrl+Y isn't advertised). Cutout tab only; a new stroke clears redo. **Reset edits** (`reset` ~744) clears the strokes and edge settings, with undo through the toast.
- **Edge settings** (`setK` ~737): Edge refine 0–10 (default 4), Feather 0–20 px (2), Threshold 0–100 (52). Changing them on a finished cut sets `stale` ("! Settings changed · Re-run"); the preview changes only halo and blur.
- **Auto-detect subject** (`autoDetect` ~759, SIM, instant): built-in characters show a dashed box "Person · 0.98" with Use/Dismiss; imported images set the box directly. The box is cosmetic — `runCut` ignores it.
- **Compare:** a before/after split slider (`split`, `role=slider`; ←/↓ −5, →/↑ +5, Home 0, End 100). Preview background checker/white/black/green/scene. Zoom 0.5–4 in ×1.25 steps, Fit, pan.
- **Apply & save** (`apply` ~738): only on a finished, unsaved cut. A low-quality result first asks inline "Save a low-quality cutout?" (Save anyway / Keep editing, `confirmLow`, `role=alertdialog`). "Export transparent PNG" is a toast only (SIM).

### 5.3 Rigging (Rigged characters)
- `rigTemplate()` (~554) builds 16 joints rooted at `hip`, i.e. 15 bones, in rig units 60×140. Select a joint by clicking it or its hierarchy row (`sel`).
- **Move joint:** drag (moves all descendants via `descOf`, clamped, sets `mode:'Manual'`), arrow keys ±1 unit (Shift ±5), or the X/Y inputs (step 10 px). Moving is disabled during Test animation.
- **Add child bone** (`addBone` ~826): needs a selected joint; placed 10 units along the parent→joint direction and selected. Undo through the toast.
- **Delete bone** (`delBone` ~781; button or Del/Backspace on a joint): the root can't be deleted (a toast says why); children re-attach to the deleted bone's parent, and selection moves there. Undo through the toast.
- **Re-parent:** a custom listbox (`parOpts` ~794) excluding the joint and its descendants, so cycles are impossible; disabled for the root. Toast "X now hangs from Y". **No undo.** Esc closes the listbox.
- **Rotation limits** `lims[k]`: default −90…120; min slider −180…0, max 0…180; drawn as an arc.
- **Other controls:** IK toggles (arms, legs, look); Auto/Manual mode (Auto re-applies template positions); Auto-rig (`runRig` ~639, SIM: 110 ms ticks, ~1.1 s, always succeeds); Detect pose (SIM: fails for the robot at confidence 0.21, landmarks otherwise); Test animation (50 ms interval); validation checks with "Delete them" / "Split hair" fixes.
- **Body parts tab:** layer order, visibility and pivots (`setPiv` ~850); none undoable.

### 5.4 Expressions, lip sync, sprite poses
- **Expressions:** the fixed `EXPR` list of 8, no add or remove. Picking one previews it (`c.face`). Rigged characters get an intensity slider 0–100. A Sprite's missing face is shown at 45 % opacity with "! Missing image" and an "Add X image…" picker, which stores only the name (the file is discarded). "Use as default in scenes" sets `defFace`.
- **Lip-sync mouths:** `MOUTHS` = rest, ai, e, o, u, mbp, fv. Rigged characters get all 7 from the rig. A Sprite stores `c.mouths[k]={f,u}`; missing shapes show "! Missing image", and `replace` opens the picker. The Voice step warns when fewer than 7 are present; there is no runtime fallback.
- **Sprite poses** `c.poses[]`: add an image, set the default, remove (undo through the toast). No sprite sheets or frames.

### 5.5 Ready status (`prepOf(c)` ~671–695)
Each step is `[name, tab, kind, state, detail, blocking]`.

| Step | Blocking when | Warning when |
|---|---|---|
| Remove background | not done, or not saved | saved at low quality |
| Body parts | never | Rigged and the hair isn't split |
| Rig skeleton / Poses | Rigged: failed, running or not rigged. Sprite: 0 poses | — |
| Expressions | never | Sprite with fewer than 8 faces |
| Voice & lip sync | no voice | non-Static with fewer than 7 mouths |

`ready = !left`. Labels (`RS` ~895): "✓ Ready" / "Ready · N warnings", "× Needs review" when a step has an error, otherwise "○ N steps left". When Ready, "Next: Animation prompt" links to `AIStudio.dc.html`. **"Add to current scene"** (`addScene` ~716) is **not gated** on Ready: it sets `inScene='Scene 3'` and toasts with an "Open editor" link and Undo (SIM).

**Production note:** persist prep state per character; run cutout, auto-rig and detection as background jobs with real progress and failures; give brush editing a raster mask instead of 24 SVG slots; gate "Add to scene" on Ready or warn.

---

## 6. AI Director (Main): all AI is SIM

### 6.1 Drawer
- **Open/close:** Ctrl+J, the header AI button, the AI menu, the "AI Director" workspace (Alt+3), the palette's "Ask AI Director", or the context items "Ask AI Director about this layer/clip" (which also pre-fill "For <name>: ").
- **Placement:** the open drawer replaces the inspector (`showInspector = !aiOpen && showRight`). Width `max(rightW, min(380, 26 % of the viewport))`, resizable (`rightW` 280–460).
- **Header:** "Simulated" pill; **Clear conversation** (a toast whose Undo restores the messages through a closure, outside the undo history); Close.
- **Model select:** Qwen2.5 7B (default); Qwen2.5 14B (inline warning, and every send errors); Cloud LLM (refused with a warning toast; selection unchanged).
- **Scope chips** (`scope`): Entire project · **Current scene** (default) · Selected layers · Selected character · Time range.
- **Composer:** "@<selected layer>" and scope chips; attachments (a real file picker, names only, toast "used as context only (simulated)"); six suggestion chips that fill the prompt; Enter sends, Shift+Enter adds a line; Send disabled while busy or empty (`sendDis`). The log auto-scrolls.
- **Initial conversation:** one user message and one **Applied** plan, whose changes are already in the demo data (not in the undo history).

### 6.2 Request lifecycle (`runAI` ~999)
1. An empty prompt is ignored; so is any request while `aiBusy` (the busy guard).
2. Every `pending` plan becomes **Superseded** (`pending:false`).
3. The user message is appended and `aiBusy` set.
4. Four 420 ms steps (~1.7 s, `aiStep`): "Reading scene graph · N layers", "Matching layers & assets", "Planning keyframes", "Checking locks & manual edits". **Stop** clears the timer and appends "Stopped. No changes were made."
5. `plan(text)` builds the reply (~1002).

### 6.3 Prompt parsing (`plan`; regex rules, first match wins)
Layer names and the `ALIAS` table (~779) are matched on word boundaries (including Khmer), as are `ASSETS` names. A word after a verb and an article ("move the X", "add a Y") that isn't in the project vocabulary becomes a **Missing asset**.

| # | Trigger | Result |
|---|---|---|
| 1 | Model is 14B | Error bubble (`role=alert`) "…isn't installed…" with **Retry with Qwen2.5 7B** (switches the model and re-runs) and an Open AI Models link |
| 2 | `vertical, 9:16, portrait, shorts, tiktok, reels` | **Preview only** card "Convert to 9:16 vertical"; Apply disabled |
| 3 | `intro/introduction/opening` with `add/create/make/insert/five/5` | **Preview only** card "Add a 5 s introduction" |
| 4 | Unknown object word | **Missing asset · "word"** card with Import file… and Browse objects |
| 5 | Time range scope with no in/out set | **Not supported**: "Needs an in/out range" |
| 6 | `night, dark, evening` | Background clips in the window switch to `bgv:'evening'` (op `clips`) |
| 7 | `zoom, close-up, push in, pull back, wide shot` | Two camera zoom keys: ±25 % (±10 for "slight/bit/little"), clamped 100–200, over 3 s (6 s "slow"), ease-out |
| 8 | `walk, move, toward, slide, go to, step` | `x` keys for each mover: next to the destination layer, else left/right ±20 %, else +15 %; over 3 s (slow 4, fast 1.5); ease-in-out |
| 9 | expression word (smile, sad, angry, …) | `expr` patch on the named characters, else the selected character, else the current speaker |
| 10 | `fade` | Opacity keys 0→100 or 100→0 over 1 s |
| 11 | `add/insert/put/place` with a library asset name | Adds the asset at the playhead in the current edit mode |
| 12 | anything else | **Not supported** card listing what can be planned |

- **Time window:** Current scene = the scene under the playhead; Time range = the in/out range; Entire project = 0–60 s. New keys start at the playhead, clamped into the window.
- **Scope:** with Selected layers/character, named layers outside the selection are skipped with a warning; with nothing selected the result is "Nothing selected".
- **Locks:** locked layers are skipped with a warning (`lockSkip`); if none are left, "Layer locked".
- **Manual edits:** layers edited by hand (`manual`) add the warning "…edited by hand — Apply adds new keys and keeps your existing ones".

### 6.4 Plan cards
- **Contents:** title; status badge (green Applied; amber Waiting for review and Preview only; red Not supported and Missing asset; grey otherwise); timed steps; meta grid (Scenes, Layers, Keyframes, Duration, Assets); optional "Warning:" and "Not supported:" lines and a Missing-asset box; before/after thumbnails computed from the ops (`thumbs` ~1024).
- **Buttons while pending:** **Apply** (disabled unless `ok`; a Preview-only card's tooltip reads "Preview only (not applied in prototype)"); **Edit prompt** (puts the previous user text back in the composer; the plan stays pending until the next send supersedes it); **Regenerate** (disabled while busy); **Dismiss** (status Cancelled).
- **Apply** (`applyPlan` ~1042):
  1. Refused if any target layer is now locked or deleted (warning toast "Can't apply — … Regenerate the plan.").
  2. Otherwise `act('AI plan · <title>', applyOps(...), false, {plan:id})` runs — the whole plan is **one undo entry**. Add-asset plans go through `addAsset` with `nextMeta`.
  3. Status **Applied**, plus a success toast with Undo. Undoing that entry sets **Undone**; Redo sets **Applied** again (`undoF`/`redoF` ~823).
- **All statuses:** Waiting for review, Applied, Undone, Superseded, Cancelled, Preview only, Not supported, Missing asset.

**Production note:** replace the regex planner with an LLM that returns the same op schema (`keys{ly,p,keys[]}`, `prop{ly,patch}`, `clips{ids,patch}`, `asset{n,tool}`); validate ops against the document version at Apply time; keep review-before-apply and single-step undo.

---

## 7. Voice Studio (`Voice.dc.html`): all audio is SIM

Tabs (`TABS` ~360): **Conversation** (default `conv`) · Generate · Voice Library · Lip Sync, with a roving tabindex (←/→ wrapping, Home, End). `setTab` stops the preview and lip-playback intervals but **not** an active generation (`iv`) or auto-sync (`av`). Data: `LINES0` (11 lines in 5 scenes), `PROF0` (7 profiles). `componentDidMount` calls `ensureTicker()`, so line 9 (already at 64 %) finishes about 1.8 s after load.

### 7.1 Conversation
- **Rows:** ↑/↓ reorder, speaker, text, emotion. Status (`ST`): Not generated / Changed · regenerate / Queued · GPU busy / Generating N% / Generated · review / Approved / Voice unavailable. Fields are disabled while a line is queued or running. Timing warnings: outside the scene, N s past the scene end, overlapping the previous line.
- **Editing** (`editLine` → `restat` ~428): a line with takes becomes `changed` when text, emotion, speaker or profile differ from the active take; reverting sets `gen`, so the approval is lost. A line without takes becomes `missing`, with its duration re-estimated.
- There is no multi-select; **bulk actions apply to every qualifying line**:

| Action | Behaviour |
|---|---|
| Generate missing / changed (N) | Queues every `missing`/`changed` line without a `lineBlock`; 2 run at once (`tick` ~431: 200 ms ticks, +4 %, ~5 s per line) |
| Stop · N left | Busy lines revert to their previous status; toast "earlier takes are kept" |
| Approve all (N) | Every `gen` line becomes `ok`; toast with Undo |
| Sync to scene timing | Re-spaces each scene (pad 0.4 s, gaps ≥0.3 s, speed up to 1.25×); result panel with **Undo sync** |
| Send N clips to timeline | A link to Main.dc.html, enabled only when nothing is missing, changed or busy (`canSend`); no data is passed (SIM) |

- **Per row:** Play (SIM timer); Generate/Regenerate; Approve toggle; Fine-tune (Generate tab with this line as target); Lip sync; Insert below (undo through the toast); Delete (undo through the toast; takes are kept); Move up/down (across a scene boundary it moves to the next scene; no undo).

### 7.2 Generate, regenerate, takes
- **Target:** a Conversation line (popover picker), or a new clip in a scene whose start is inside the scene and at least 0.5 s before its end.
- **Form:** character, voice profile, engine (Cloud disabled), language, dialogue text with "+ Pause 0.5 s" and "Emphasis" tokens inserted at the cursor, style, emotion chips (Piper forces Neutral and remembers the previous emotion), speed 0.6–1.5 (default 1), pitch −6…+6 st (n/a for Piper), sentence pause 0–1.5 s (default 0.4). Language/script mismatches show warnings with fix buttons.
- **Generate** (`generate` ~477, SIM): 90 ms ticks, +5 %, ~1.8 s. **Stop generation** keeps the previous take. `finishGen` adds a take `{id:'kN', lineId, n, …form fields}`, writes the form back to the line, and sets it to `gen`. There are **no generation failures** and no retry — only pre-flight blocks (`genBlock`).
- **Takes** are kept newest first in `state.takes`; each line holds `take` (active) and `nTakes`. **Use** makes a take active (undo through the toast; the line becomes `gen`). **Compare** opens an A/B panel with a diff, for takes of the same target. A "Settings changed since this take" banner comes from `diffTake`. Takes **can't be deleted**.
- **Add to timeline** (`addTake`) approves the line, or inserts a new line for a scene target; toast with Undo. **Download WAV** is a toast only.

### 7.3 Clone a voice (consent flow)
- Opened from Generate "Clone a voice…", the profile picker's "New from reference…", or the Library.
- The dialog (`role=dialog`, `aria-modal`) traps focus, starts on "Upload recording…", and closes with Esc, × or Cancel, returning focus to the opener. The backdrop does nothing.
- **Steps:** (1) reference — an uploaded file (its real duration is read from metadata) or a SIM recording (0–60 s counter, no microphone); (2) name and language; (3) three consent statements `a1`–`a3`; (4) consent document (file picker, name stored only) and a consent date that can't be in the future.
- "Create cloned voice" stays disabled while `cloneNeeds()` (~501) lists anything, shown as "Still needed: …" (aria-live): a reference of at least 10 s, a name, all three consents, a document, a valid date.
- **Create** (`createClone`, instant) makes "Cloned · <name>" with `consentDate`, `consentDoc` and `revoked:null`; when opened from Generate it is selected there.
- **Revoke consent** (Library card ~665): **no confirmation**. It sets `revoked`, with the toast "Consent revoked — … can't generate" and Undo (7 s). The voice is disabled in the picker and in Generate, and `missing`/`changed` lines using it are blocked. Existing takes stay playable and sendable.
- **Library:** preview (SIM, ~3 s), assign to a character (undo through the toast), inline rename, duplicate, delete (undo through the toast; no confirmation).

### 7.4 Lexicon
Fields Word, Say it as, Language, Scope (This project / All projects / This line). Add with + or Enter (`addLex`); both fields are required; the same word in the same language updates the entry. No inline edit. Remove has undo through the toast. **Display only:** the "N× in text" counts are substring matches, and the lexicon is not used by generation or duration estimates.

### 7.5 Lip-sync editor
- The clip picker offers only lines with a take and a face (`lipCanUse`); Narrator lines are disabled ("Voice only — no face").
- Lanes: time (scrub), a fake waveform, words, phonemes, mouth-shape markers, expression keys. Cues come from `genClip(text,dur)`, a heuristic letter→viseme mapping.
- **Mouth markers:** click selects and moves the playhead; drag the body to move, or a 6 px edge to resize (neighbours give way down to `MINL` 0.04 s); keys 1–7 set the shape, ←/→ move 1/30 s, Shift+←/→ resize. Markers can't be added or deleted.
- **Expression keys:** add, update or delete through the chips (at least one key remains); drag or ←/→ to move.
- **Global:** offset ±200 ms, smoothing 0–100, blink every 2–8 s.
- Edits are stored per line with a signature and are **silently discarded** if the take's text or duration changes. **Auto-sync** (SIM, ~1.2 s) regenerates the markers, with Undo; **Apply** stores the signature. Playback runs on 40 ms ticks; Prev/Next frame ±1/30 s.

**Production note:** generation needs a job queue with failure, retry and take deletion; revoke should confirm, and its effect on existing takes is a product decision; the lexicon must reach the TTS engine; lip-sync edits should survive retakes or warn before they're discarded.

---

## 8. Audio & subtitles (`AudioText.dc.html`)

Tabs: Audio editor · **Text & subtitles** (default `'subs'`), roving tabindex ←/→/Home/End (`tabKey` ~471). A 100 ms tick adds +0.1 s (`tick` ~369) and **always loops** at 60 s; there's no loop toggle and no audio (SIM). Nothing is persisted, despite the "Saved locally" badge.

### 8.1 Audio clips
- **Tracks** (`mkTracks` ~342): Voiceover · Alex, Voiceover · Mia, Music, Sound effects. **Clips** `{id,s,d,src,off,n,fi,fo,sp,silCut,fx:{nr,norm,duck,sil}}`, timeline length `max(0.2, d/sp)`. One clip is selected at a time (`sel`, default the music clip); no multi-select.
- **Clip inspector:** fade in/out 0 to `min(5, length − the other fade)`, step 0.1 (`setFade`); speed 0.5–2; effects (SIM) Noise reduction (toast), Normalize −14 LUFS, Auto-duck (music/SFX), Remove silences (voice). **None record undo.**
- **Track controls:** volume −30…+6 dB; pan −100…100 (label only); Mute/Solo, which feed the SIM master meter (computed to −14 LUFS / −1 dBTP for the default mix).
- **Split** (S or the button; `splitSel` ~381): the playhead must be more than 0.05 s inside the clip. The left part keeps its id; the right part becomes "base (n+1)". Toast with Undo.
- **Trim:** "Trim start/end to playhead" (`trimTo`, toast with Undo), or edge handles on the selected clip (`trimBy` ~390: minimum 0.2 s, bounded by the source media). ←/→ on a handle trims 0.1 s (Shift 1 s), with no undo.
- **Move:** drag after a 3 px threshold, on the same track only, with **no snapping and no overlap check**; toast "Clip moved" with Undo. Keyboard nudges ±0.1 s (Shift ±1 s) have no undo. **Deleting a clip is not implemented.**
- **Library:** search and category chips; Add at the playhead or drag onto a lane (`libAdd` ~407; creates a track if none is free; undo through the toast). Real import (`audio/*`) with a real preview of up to 8 s; stock previews are SIM. "Sync audio to video" is a toast only. "Detect beats" (SIM, 900 ms) adds 118 BPM markers.

### 8.2 Audio keyframes (Music volume envelope)
`kfs:[{id,t,g}]`, g in −24…0 dB, Music track only, linear interpolation (`envAt`). Add with K or the button (`addKf` ~399) at the playhead with the current level; if a key exists within 0.15 s, that one is selected instead. Toast with Undo. Drag keeps the key between its neighbours and clamps the level (toast "Keyframe moved" with Undo). Keyboard: ↑/↓ ±1 dB (Shift ±3), ←/→ ±0.1 s (Shift ±1), Delete/Backspace removes (Undo); arrow nudges have no undo. There is no mouse delete.

### 8.3 Subtitles
- **Cues** `{id,start,end,who,text:{en,km,ko},tf}`; `tf[lang]` stores the source text at translation time, which is how stale translations are detected.
- **Table:** # (jumps to the cue), Start, End, Speaker, Text (active language), CPS, and Insert after / Split / Merge / Delete.
- **Times** (`setTime`/`blurTime` ~431): the raw text is kept in `drafts`; formats `[h:]mm:ss[.,]mmm` or plain seconds. On blur, valid drafts clear and the cues re-sort. Text, time and speaker edits have **no undo**.
- **With toast Undo:** add at playhead / insert after (`addCueObj` focuses the new text field); split (cue ≥0.4 s; at the playhead or the midpoint; text split proportionally at word boundaries with `Intl.Segmenter`); merge with the next cue; delete (immediate, no confirmation).
- **Language tracks** EN / KM / KO (`LORD`); click a track to edit it. Remove track (non-source only; undo through the toast). **Translate cue** (`trCue`, SIM `DICT` lookup; a toast if there's no sample). **Translate dialog** (`runTr`, 1.2 s SIM "Qwen2.5 7B"; From, Into, scope Missing/All). **Auto-generate** (`runAuto`, 1.3 s SIM "Whisper small"; confirms first when cues exist; keeps km/ko text on unchanged cues). **Import SRT/VTT** (real FileReader): with the same cue count and all times within ±0.3 s, the text merges into the active language; otherwise a replace dialog.
- **Validation** (`validate` ~331), times only — these errors block export: unparsable start or end; `start ≥ 60`; `end ≤ start`; `end > 60`; overlap with the previous cue in array order.
- **Warnings** (`LG` ~302): CPS above 17 (en) / 15 (km) / 12 (ko), counted in graphemes; length above 2× chars-per-line (84 / 76 / 32 graphemes). No gap, duration or empty-text checks. Problems show as `aria-invalid` + `aria-describedby` on the field, a message row, an amber CPS cell, a red band segment and a footer summary.
- **Export** (`exportSub` ~460): refused with no cues, any time error (the toast names the cue and scrolls to it), or an empty active track. **A real file downloads** as `kafka.<lang>.srt|vtt` via a Blob URL. SRT has a BOM and `HH:MM:SS,mmm` timing. VTT has `HH:MM:SS.mmm`, a `WEBVTT` header with `Kind`/`Language` lines and a `<v Speaker>` prefix. Errors are swallowed and the "Downloaded…" toast always shows.

**Production note:** add a real undo stack (the toast snapshot restores whole arrays, reverting later edits that had no undo); clip delete and overlap handling; project-length bounds instead of the literal 60; escape `<`/`&` in VTT; report export errors.

---

## 9. Preview behaviour (`Preview.dc.html`)

State (~133): `t:0`, `playing:false`, `loop:true`, `speed:'1'`, `quality:'Full'`, `mute`, `full`, `subs:true`, `safe`, `crop:'None'`, `tab:'notes'`, `cached:8`.

- **Clock** (`componentDidMount` ~134): a 50 ms interval. While playing, `t += 0.05 × speed`; at 60 s, Loop jumps to 0, otherwise playback stops at 60. The render cache `cached` grows 1.6 %/tick at Full and 4 %/tick otherwise. "Rendering preview frames…" shows while the playhead is beyond the cache, but playback doesn't wait (SIM).
- **Transport:** Start · Previous scene (back to the scene start if more than 1 s in, else the previous scene) · Frame back · Play/Pause (restarts at 0 from the end) · Frame forward · Next scene.
- **Toggles and pickers:** Loop, Subtitles and Safe-areas chips; crop guide None / 9:16 / 1:1 / 4:5 (a centred box labelled "<ratio> crop"); speed 0.5/1/1.5/2×; quality Full/Half/Proxy (switching to Full caps the cache at 20 %; no Quarter, unlike Main); Mute (state and a toast only); Full window.
- **Scrub bar** (`role=slider`): scene segments coloured with `SCOL`, with titles; amber markers for **open** notes only (click pauses, opens Notes and seeks). Mousedown seeks, then follows the pointer through temporary window listeners; ←/→ step 1 frame (Shift 1 s).
- **Review notes:** focusing the draft textarea pauses playback. **Add note** stamps the current `t` (disabled when empty). Notes are sorted by time; the checkbox toggles resolved; the time button seeks; Delete gives a toast with Undo (5 s). The tab badge counts open notes.
- **Export check** (`C` ~159): five fixed "Ready" rows; a "Server icon" placeholder warning with a Library link and "Keep the placeholder" (sets `serverFixed`); an open-notes warning with "Show notes". Summary: "N items to check — warnings, not blockers" or "Ready to export". "Continue to export" → `Export.dc.html`.
- **Keyboard** (root `onKey`; ignored while typing): Space play/pause (not on a focused button or link); ←/→ step a frame and pause; Home/End; L loop; M mute; F full window; Esc leaves full window; N pauses, leaves full window and focuses a new note.
- **Toasts:** 2600 ms, or 5000 ms with an action.

**Production note:** render real frames with a real cache and a buffering stall; share review notes with the editor timeline as markers.

---

## 10. Export behaviour (`Export.dc.html`): rendering is SIM

Tabs: **Export** (default `dialog`) and Export Manager (badges "N active" / "N failed"), switched with ←/→/Home/End (`tabKey`).

- **Presets** (`PLAT`): YouTube 16:9, YouTube Shorts 9:16, TikTok 9:16, Facebook 16:9, Instagram Reels 9:16, Instagram Feed 4:5 — all 1080p at 30 fps — and Custom. A preset sets aspect, resolution and fps, resets the format to MP4/H.264, and clears the bitrate override. Changing format, codec, aspect, resolution, fps or a custom size switches to **Custom**.
- **Formats and codecs** (`CODECS`):

| Format | Codecs |
|---|---|
| MP4 | H.264, H.265 |
| MOV | ProRes 422, ProRes 4444 (alpha), H.264 |
| WebM | VP9, VP9 + alpha, AV1 |
| GIF | 256 colors |
| PNG sequence | PNG RGBA |
| WAV | PCM 24-bit, PCM 16-bit |
| MP3 | 320 kbps, 192 kbps |

  Resolutions 480p, 720p, 1080p, 1440p, 4K, Custom (16–7680 × 16–4320, rounded to even). Frame rates 24, 25, 30, 50, 60.
- **File name:** `\/:*?"<>|` are replaced with `_`; hint "Saves as <name>_<Platform><ext>". **Folder** is a text field; "Browse…" is a toast (SIM).
- **Range** (`range()`): Entire project · Single scene (5) · Custom range in `mm:ss` or seconds. Errors: bad in, bad out, past 01:00, out ≤ in. On blur, a value past 01:00 is clamped to 01:00 with an amber note. Problems (`problems()`: empty name, range error, bad custom size) block **both** Add to queue and Export now, with the toast "Can't export yet: …".
- **Quality vs bitrate:** chips Draft / Standard / **High** / Maximum (`QUAL`: factor, CRF), for video other than ProRes only. Under **Advanced**: VBR (default; estimate `rec × factor × 0.9` Mbps) or CBR (a target slider 2–80 Mbps, default `max(2, round(rec × factor))`, with "Reset to <quality>"). `recOf` recommended bitrates by height: 480 → 2.5, 720 → 5, 1080 → 8, 1440 → 16, 2160 → 35 Mbps (×1.5 at ≥50 fps).
- **Toggles:** hardware acceleration (H.26x and AV1 only); transparent background (4444, VP9 + alpha, PNG only); include audio (video only); chapter markers (not for PNG, GIF or audio); subtitles Off / Burn in / Sidecar .srt, each disabled with a reason where it doesn't apply.
- **Estimates** (`calc()`): size and time from formulas per format kind; "364 GB free on D:" is static. Warnings are listed as Check / Note / Fix rows. **Reframe**, when the aspect isn't 16:9: Fit (bars), Fill (crop) or Blurred fill (default).
- **Submit** (`submit` ~269): with nothing running, the job starts at once. **Export now** while a job runs queues the new one *first* and switches to the Manager. **Add to queue** appends it, with the toast "Added to queue · position N" and a **View** button.
- **Manager:** a 300 ms tick advances the running job (step `min(0.03, 1/max(60, frames/12))`); **one job runs at a time**. On completion the next queued job starts and the toast "Export complete … (simulated)" offers "Open folder". Filters All / Active / Completed / Failed (Failed includes canceled).

| State | Actions |
|---|---|
| Running | Pause; Cancel (inline `role=alertdialog` Keep exporting / Cancel export, then toast Undo restores it as Paused) |
| Paused | Resume (queued if another job runs); Cancel |
| Queued | Move to front of queue, or Start now; Remove from queue (Undo) |
| Completed | Play (toast); Open folder (toast); Remove from list (Undo; file kept) |
| Failed / Canceled | Retry (`startOrQueue`); Remove. The failed GIF also has **Retry at 480p** and Copy details |

  "Clear completed" has Undo. Resource meters are illustrative. Toasts: 3500 ms, or 6000 ms with an action.

**Production note:** a real render queue with progress events and failure codes; one task list shared with Main's task popover and Models (Main allows 2 GPU jobs, Export runs 1); take the in/out range from the editor.

---

## 11. Undo and redo

| Screen | Mechanism | What is recorded | Depth | Keys | Toast-Undo |
|---|---|---|---|---|---|
| Main | Real stacks `hist`/`fut` (~820–824); each snapshot is the JSON of `[layers, clips, tracks, night, range]` | Every document change through `act()`, or a gesture through `begin`/`finishPend`. Steps are named (Edit menu and tooltips show "Undo <label>"); nothing is recorded when the document didn't change (`commit` ~821) | 100 entries (oldest dropped); redo is cleared by any new change | Ctrl+Z; Ctrl+Shift+Z / Ctrl+Y; toolbar buttons | Undo calls `undoF()`, which pops the **latest** entry — not necessarily the toasted action if something else changed since. Clear conversation uses its own closure |
| Characters | Per-character brush stacks `cut.strokes` / `cut.redo` | Brush strokes only | Unbounded (render limit 24 groups) | Ctrl+Z, Ctrl+Shift+Z, Ctrl+Y (cutout tab only) | `undoable()` (~632) restores the **whole `chars` array**: add to scene, duplicate, delete, reset, add/delete bone, auto/manual rig, remove pose, to-Sprite, set voice. One level |
| Voice | none | — | — | none | Closures: approve all, insert, delete, dirty target switch, use take, add to timeline, lexicon remove, assign, duplicate, delete, revoke, auto-sync; plus "Undo sync". One level |
| AudioText | none | — | — | none (Ctrl/Meta/Alt combos ignored) | `undoSnap` (~371) holds `snapAudio` or `snapSubs`; valid only while the toast shows (6.5 s) |
| Preview | none | — | — | — | Delete note |
| Export | none | — | — | — | Cancel export (restores as Paused), Remove job, Clear completed |
| Settings | none | — | — | — | Shortcut reset and reset-all |
| Home | none | — | — | — | Move project to trash (10 s) |

**Main does not record:**
- View state: selection, playhead, playing, timeline and canvas zoom, workspace and panel sizes, the grid/rulers/safe/path/camera-view/tool toggles, quality, snapping, edit mode.
- The asset panel (favourites, imports, filters), the AI conversation/scope/model, save status and tasks.
- Quirk: track collapse (`col`) and tree expansion (`exp`) change the document arrays outside `act()`, so undo can restore them as a side effect.

When `merge` is set, repeated actions with the same label within 1.5 s collapse into one entry (sliders, nudges, text edits, effect amounts, bezier drags, part rotation). `undoF` clears `selKey` and `drafts` but doesn't restore the selection.

**Production note:** one command-pattern undo stack per document, shared by all editor screens (character, voice and subtitle edits included). Toast-Undo should revert *that* command, or be disabled once it's no longer on top. Don't snapshot whole arrays in the secondary screens.

---

## 12. Keyboard shortcuts

- **Main's registry:** `SK` (`Main.dc.html:~783`) has 50 actions. `KMAP` (~790) adds Alt+1…6, Ctrl+Y, Ctrl+ + / Ctrl+ −, Shift+←/→ and Ctrl+Shift+Z. `comboOf` (~852) drops Shift for symbol keys (`?`, `+`) and maps Delete and Backspace to `Del`. `onKey` (~855) does nothing while the palette or shortcuts dialog is open or focus is in INPUT/TEXTAREA/SELECT/contentEditable, leaves Space/Enter on a BUTTON or A to the browser, and `preventDefault`s every mapped combo.
- **Settings' master list:** `KS` (`Settings.dc.html:~171`) has 43 actions, with capture, conflict→Replace, per-key reset, Reset all, and JSON import/export, saved to localStorage `motionstudio.settings.v1`. **Main never reads it**, so custom bindings have no effect. Every KS entry is handled by Main, but Main handles 7 more actions plus the extras above, although Settings says "the editor uses exactly these keys" (`Settings.dc.html:~96`).
- **Remaps:** in Main, Ctrl+R, Ctrl+L and Ctrl+0 only show an info toast pointing to Shift+R, Shift+L and Alt+0 (`REMAP` ~791), with `preventDefault`.

In the KS column, ✓ means listed in Settings `KS`, and — means handled by Main but not listed. "Indirect" means the key opens the command palette pre-filtered instead of running the action.

| Key | Action | Screen(s) | Source | KS |
|---|---|---|---|---|
| Ctrl+N / Ctrl+O | New / Open project — indirect: palette "new project" / "open project", whose entries link to Home | Main | `cmd 'new'/'open'` ~862 | ✓ |
| Ctrl+S | Save (SIM toast) | Main | `saveNow` | ✓ |
| Ctrl+I | Import media (file picker) | Main | `pickImport` | ✓ |
| Ctrl+E | Export — indirect: palette "export" | Main | ~862 | ✓ |
| Ctrl+, | Settings — indirect: palette "settings" | Main | ~862 | ✓ |
| Ctrl+Shift+V | Generate voice — indirect: palette "voice" | Main | ~862 | ✓ |
| Ctrl+Z | Undo | Main; Characters (brush) | `undoF` | ✓ |
| Ctrl+Shift+Z, Ctrl+Y | Redo | Main; Characters (brush) | `redoF` | ✓ (Ctrl+Y —) |
| Ctrl+X / Ctrl+C / Ctrl+V | Cut / copy clips, paste at playhead | Main | `copyClips`, `paste` | C, V ✓; X — |
| Ctrl+A | Select all clips | Main | `selectAll` | — |
| Ctrl+D | Duplicate clips, otherwise the layer | Main; Home (project) | `dupSel` | ✓ |
| Del / Backspace | Delete selection (keyframe → clips → layer) | Main; Home (to trash); Characters (joint); AudioText (envelope key); Voice (expression key) | `deleteSel` | ✓ |
| F2 | Rename layer | Main; Home (project) | `startRename` | ✓ |
| Ctrl+G / Ctrl+Shift+G | Group / Ungroup | Main | `group`, `ungroup` | ✓ |
| Shift+L | Lock/unlock layer | Main | `toggleLock` | ✓ |
| Shift+H | Show/hide layer | Main | `toggleVis` | — |
| Ctrl+] / Ctrl+[ | Bring forward / send backward | Main | `move` | — |
| Space | Play/pause | Main; Preview; AudioText; Voice (focused waveform, also Enter) | `togglePlay` | ✓ |
| Home / End | Go to start / end | Main; Preview; AudioText ruler | `seek` | ✓ |
| ← / → (Shift: 1 s) | Previous / next frame | Main; Preview scrub bar | `cmd 'prev'/'next'` | ✓ (Shift —) |
| L | Loop | Main; Preview | ~867 | ✓ |
| I / O / Alt+X | In / Out / Clear range | Main | `setIn`, `setOut`, `clearRange` | I, O ✓; Alt+X — |
| S | Split at playhead | Main; AudioText (audio tab) | `split`, `splitSel` | ✓ |
| K | Add keyframe | Main; AudioText (audio tab) | `addKf` | ✓ |
| [ / ] | Previous/next keyframe (Main); brush size −/+4 (Characters) | Main; Characters | `jumpKey` | ✓ |
| + / − (also Ctrl+ + / Ctrl+ −) | Timeline zoom | Main | `setZoom` | ✓ (Ctrl —) |
| N | Snapping (Main); new review note (Preview) | Main; Preview | ~870 | ✓ |
| Ctrl+' | Grid | Main | ~871 | — |
| Shift+R | Rulers | Main | ~871 | ✓ |
| Shift+C | Camera / stage view | Main | ~871 | ✓ |
| F | Fullscreen Preview workspace, toggling back to the previous one (Main); full window (Preview) | Main; Preview | `toggleFull` | ✓ |
| Alt+0 | Restore default layout (also resets canvas zoom, timeline zoom, camera view, tool) | Main | `wsSet(…, true)` | ✓ |
| Alt+1…6 | Workspaces: Standard, Animation, AI Director, Character Animation, Audio Editing, Fullscreen Preview | Main | `KMAP ws1–6` | — |
| Ctrl+J | AI Director | Main | `toggleAI` | ✓ |
| Ctrl+K | Command palette | Main | `openPal` | ✓ |
| ? | Shortcuts dialog (Main); help (Home) | Main; Home | ~872 | ✓ |
| V / T / H / C | Select / Text (opens Text assets) / Hand / Camera tool | Main | ~873–875 | ✓ |
| Ctrl+R / Ctrl+L / Ctrl+0 | Info toast only, pointing to the remap | Main | `REMAP` | — |
| Esc | Close menus/popovers → leave fullscreen → clear selection; closes dialogs on every screen | all | ~857 | — |
| Arrows (focused canvas object) | Nudge 0.5 % (Shift 5 %) | Main | `l.key` | — |
| Alt+← / → (focused clip) | Nudge 1 frame (Shift 1 s) | Main | `c.key` | — |
| ↑ / ↓ (focused separator) | Timeline height ±3 %, or layers split ±5 % | Main | `tlKey`, `layKey` | — |
| E / R / H | Erase / Restore / Pan brush (cutout tab) | Characters | `onKey` ~905 | n/a |
| Arrows (focused joint) | Move 1 unit (Shift 5) | Characters | `j.key` ~787 | n/a |
| M | Mute (state only) | Preview | `onKey` | n/a |
| 1–7, ← / →, Shift+← / → | Mouth shape; move or resize marker | Voice (lip sync) | `markKey` ~512 | n/a |
| Enter | Add lexicon entry | Voice | `lex.enter` | n/a |
| ↑ / ↓, ← / → | Envelope key level / time | AudioText | `kfKey` ~402 | n/a |
| PageUp / PageDown | Ruler ±5 s | AudioText | `rulerKey` ~540 | n/a |
| / , Enter, Shift+F10 | Search; open project; actions menu | Home | `rootKey`, `KEYS_HOME` ~317 | n/a |
| ← / → / Home / End (tablist) | Switch tab | Voice, AudioText, Export | `tabKey` | n/a |

**Not implemented, or only partly:** Settings customisations aren't applied anywhere; Ctrl+N/O/E/,/Shift+V are indirect through the palette; there's no Space-drag pan; J/K/L shuttle wasn't added (E45 partly fixed); Characters' Ctrl+Y works but isn't advertised.

---

## 13. Navigation behaviour

### 13.1 WorkflowBar (`WorkflowBar.dc.html`)
- **Steps** (`WF`): 1 Create (Home) → 2 Import (Library) → 3 Characters → 4 Prompt (AIStudio) → 5 Storyboard → 6 Voices (Voice) → 7 Timeline (Main) → 8 Preview → 9 Export.
- Each step is a plain link. Steps before the current one show ✓ **by position only**, not by real completion; the current step has `aria-current="step"`. **Back** links to the previous step; **Next: <step>** to the next, hidden on step 9 or when `show-next` is false.
- **Where it's embedded:** Home (step 1, only inside the "Project created" panel; Next hidden) · Library 2 · Characters 3 · AIStudio 4–6 via `wfStep` (Next hidden) · Storyboard 5 · Voice 6 · Main, AudioText and DesignSystem 7 (AudioText has no step of its own) · Preview 8 · Export 9. Models, Settings and Welcome don't embed it.

### 13.2 Header links

| Screen | Links |
|---|---|
| Main | Logo → Home · Settings icon · Preview → Preview · Export → Export · tasks popover (per-task links such as "Fix in Characters"; "Open Task Center" → Models) · File/Animation/AI/Help menu links · command-palette "Go to" entries |
| Characters | Logo → Home · "Back to editor" → Main · in-page links to Voice, AIStudio, Models, Library |
| Voice | Logo → Home · "Send N clips to timeline" → Main · "Configure in AI Models" → Models |
| AudioText | Logo → Home · "Back to editor" → Main · toast "Open editor" → Main |
| Preview | Logo → Home · "Back to editor" → Main · "Export…" and "Continue to export" → Export |
| Export | Logo → Home · Cancel → Main · links to Preview and Models |

### 13.3 Leave confirmation (AI Studio only)
- Applies while `guard = step ≥ 1 && genState !== 'done'` (`AIStudio.dc.html:~422`).
- Guarded: the header Home, Storyboard and Editor buttons, plus the in-page "Prepare in Character Studio", "Open Voice Studio" and "Open full storyboard" actions. They call `leaveTo(href,label)` (~385) instead of navigating.
- The confirmation is an inline `role=alertdialog` "Leave AI Studio for X?" with **Stay** (focused) and a **Leave** link (~54–60); Esc closes it (~496).
- **Gap:** the WorkflowBar links inside AI Studio are plain anchors and aren't guarded. No other screen warns before leaving, although Main, Characters, Voice and AudioText all lose their edits on navigation.

### 13.4 Default tabs and deep links (X01, partly fixed)
- **Defaults:** Main — Properties inspector, Objects asset panel, AI drawer closed, Standard Editing workspace; Characters — Overview; Voice — Conversation; AudioText — Text & subtitles; Preview — Review notes; Export — Export dialog; Library — assets; Models — models; Settings — General; AI Studio — step 0.
- Links are bare filenames with no query string or hash. Link wording was made honest instead of deep-linking (e.g. "Open Task Center", not a specific task).
- Nothing travels between screens: Main's edits, range and tasks; Characters' readiness; Voice's approved clips; Settings' shortcuts.

**Production note:** a router with params (e.g. `characters/:id?tab=cutout`, `voice?tab=lip&line=6`, `export?range=in-out`, `models?tab=tasks`), a shared project store, and a dirty-state guard on every editor route.

---

## 14. Notifications and confirmations

### 14.1 Toasts
Every screen shows **one toast at a time**; a new toast replaces the old one and cancels its Undo.

| Screen | Function | Durations | Variants and roles |
|---|---|---|---|
| Main | `toast(m, kind, undo)` ~816 | error 7000 ms; with Undo 6000; else 3400 | `success`, `info`, `warning` ("Warning:" prefix), `error` ("Error:" prefix, `role=alert` + assertive); others `role=status`. Icon per kind (`TK` ~1227); Dismiss × button |
| Characters | `toast(m,{undo,href,hl})` ~631 | 3200; with undo/link 6500 | one style, `role=status`, optional link and Undo, no close button |
| Voice | `toast(m,an,act,ms)` ~419 | 4000; with action 7000 | one style, optional action |
| AudioText | `toast(m,undo,link)` ~371 | 3500; with undo/link 6500 | one style; Undo or "Open editor" |
| Preview, Settings | `toast(m,an,act)` | 2600; with action 5000 | one style |
| Export, Models | `toast(m,an,act)` | 3500; with action 6000 | one style |
| AIStudio / Library | `toast(m,undo)` | 3500; with undo 6000 / 6500 | one style |
| Home | `toast(m,undo,ms)` ~345 | 4000; trash 10000 | one style with Undo |

X24 is partly fixed: only Main has severity variants; the other screens use the neutral action/Undo pattern. SIM toasts end in "(simulated)" (Save, Export complete, Open folder, Download WAV, …).

Main's other status surfaces:
- **Save status** (`markDirty`/`saveNow` ~825): "Unsaved changes", then after 3 s "Saving…" (600 ms), then "Saved · just now / N s ago / N min ago". Ctrl+S saves at once with a success toast. SIM: nothing is written.
- **Tasks popover** (`tickTasks` ~850): advances every second; at most 2 GPU tasks run, the next shows "Waiting for a free GPU slot". Finished tasks toast "<task> finished (simulated)". When the Mia line 09 task finishes it sets `voReady`, and that clip stops showing "· generating…".

### 14.2 Inline confirmations (no modal)

| Where | Prompt | Buttons |
|---|---|---|
| Characters, cutout | "Save a low-quality cutout?" (`role=alertdialog`) | Save anyway / Keep editing |
| Export Manager | cancel a running or paused job (`role=alertdialog`) | Keep exporting / Cancel export, then toast Undo |
| Settings, shortcuts | conflict "X is already used by Y. Replace it?" (`role=alert`); "Reset all N customized shortcuts?" | Cancel / Replace; Cancel / Reset all |
| AIStudio | leave AI Studio; cancel generation | Stay / Leave; Keep generating / Cancel |

Destructive actions in Main, Voice, AudioText, Characters and Preview are immediate and rely on toast Undo — deleting a layer, line, cue or character, and revoking consent. The one guard: deleting the last character is refused.

### 14.3 Dialogs: focus and Esc

| Dialog | Initial focus | Focus trap | Esc | Backdrop click | Focus on close |
|---|---|---|---|---|---|
| Main: Keyboard shortcuts, Command palette (`role=dialog`, `aria-modal`) | Close button / search input (`focusOnce`) | yes (`dlgKey` ~1309; the palette blocks Tab) | closes | closes | the root element, not the opener |
| Characters: New character | "Choose image…" after 30 ms | no | closes | no | "+ New", but not after Create |
| Voice: Clone a voice | "Upload recording…" | yes | closes | no | the opener |
| AudioText: Auto-generate / Import / Translate | Cancel (`dlgFirst`) | no | closes | closes | not restored |
| Home: New project / Help | New project: name field (import button in Import mode); Help: not verified | yes (`trap` ~349) | closes | not verified | the opener (`remember`/`restore` ~347–348) |
| Main menus and context menus | first item | — | closes, refocuses the menu button | clicking outside closes | menu button or root |

**Production note:** one Toast service with severity, Undo bound to a specific command id, a queue instead of replacement, and pause-on-hover; one Dialog primitive that traps focus, closes on Esc and restores focus to the opener; confirmations for irreversible actions that have no undo (revoke consent, delete profile).
