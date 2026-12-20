# Animation engine (proposed)

The proposed rules for turning a project into a picture at any moment:
- the coordinate system and transform order, including parenting and the camera (§3);
- how keyframes are evaluated (§4);
- the evaluator, `evaluate(document, tick, context)`, and the display list it returns (§5);
- the `StageRenderer` interface that draws it (§6), and text (§7);
- motion presets (§8), performance (§9) and determinism (§10).

Everything here is **PROPOSED**. The evaluator and renderer split is ARC-10 and ARC-13 in [ARCHITECTURE.md](../03-architecture/ARCHITECTURE.md); the renderer is chosen by TE-03 (DEC-008).

- **Status:** PROPOSED · **Responsible role:** System Architect · **Approver:** project owner · **Date:** 2026-12-11
- **Related:** [PROJECT_SCHEMA.md](../03-architecture/PROJECT_SCHEMA.md) §4, §5, §7.8–§7.14 · [INTERACTION_SPEC.md](../02-design/INTERACTION_SPEC.md) §2, §5 · [TIMELINE_ENGINE.md](TIMELINE_ENGINE.md) · [CHARACTER_ENGINE.md](CHARACTER_ENGINE.md) · [EXPORT_ENGINE.md](EXPORT_ENGINE.md)
- **Sources:** the design's evaluation rules, `design/docs/INTERACTION_SPEC.md:158-196` (cited as IS); the features ANIM-01 to ANIM-07 and CAM-01 to CAM-03 in [FEATURES.md](../01-product/FEATURES.md); PixiJS facts in [TECH_STACK.md](../03-architecture/TECH_STACK.md) §4. Nothing here has been implemented or tested. **[A]** marks an assumption.

## 1. Scope and readers

For the developers of `src/shared` (the evaluator) and the stage renderer, and for the tester who checks preview and export parity.

| In scope | Elsewhere |
|---|---|
| Transforms, key evaluation, the display list, drawing, text, presets | Data shapes: [PROJECT_SCHEMA.md](../03-architecture/PROJECT_SCHEMA.md) |
| | Clip editing, snapping, playback: [TIMELINE_ENGINE.md](TIMELINE_ENGINE.md) |
| | Character parts and swaps: [CHARACTER_ENGINE.md](CHARACTER_ENGINE.md) |
| | Frame capture and encoding: [EXPORT_ENGINE.md](EXPORT_ENGINE.md) |

## 2. Principles

1. **One pure evaluator** in `src/shared` serves the canvas, Preview, thumbnails and export (ARCHITECTURE §2). Its output depends only on the document, the tick and the context.
2. **No playback history.** Seeking to a frame gives the same result as playing up to it (REQ-07 AC3; ANIM-03 criterion 3).
3. **Evaluation and drawing are separate.** The evaluator returns plain data; only the renderer touches the GPU. The renderer can be swapped (TE-03) without changing evaluation.
4. **Document values are never changed by viewing.** Preview quality, zoom and guides change drawing only ([INTERACTION_SPEC.md](../02-design/INTERACTION_SPEC.md) §2).

## 3. Coordinate system and transforms

### 3.1 Spaces

| Space | Origin and axes | Unit |
|---|---|---|
| **Stage** (world) | Top-left of the canvas; x to the right, y downwards | Project pixels, from `settings.width` × `settings.height` |
| **Layer local** | The layer's anchor point; axes rotated and scaled with the layer | Pixels of the layer's content (image pixels, text pixels) |
| **View** | Top-left of the output frame | Output pixels: the project size for export, scaled for preview quality |

- Rotation is in degrees, **clockwise** on screen (y points down). Scale is a factor; opacity 0–1 (PROJECT_SCHEMA §5).
- `anchorX`, `anchorY` are fractions of the layer's own content bounds: 0.5, 0.5 is the centre.

### 3.2 A layer's local transform

For a layer with evaluated properties x, y, rotation r, scaleX sx, scaleY sy, anchor (ax, ay) and content size (w, h):

```text
local = T(x, y) · R(r) · S(sx, sy) · T(−ax·w, −ay·h)
```

Read right to left: move the anchor to the origin, scale, rotate about the anchor, then place the anchor at (x, y). So x, y is where the **anchor** sits on the stage, and rotation and scale happen about the anchor. Transforms are 2 × 3 affine matrices.

- **Content size:** an image layer uses the asset's pixel size; a text layer its measured text box (§7); a character layer its rig's bounds at rest ([CHARACTER_ENGINE.md](CHARACTER_ENGINE.md) §3); a group has no content and its anchor is its own origin (w = h = 0).
- The prototype has no anchor field; it positions characters by their feet (IS:191: "95 % of its height for characters"). The seed loader (ARC-33) sets anchors so that converted layers keep their place **[A]**.

### 3.3 Parenting

- **Groups:** a child's world transform is `world(parent) · local(child)`. A group's opacity multiplies into its children's.
- **Character parts:** the same rule inside a rig ([CHARACTER_ENGINE.md](CHARACTER_ENGINE.md) §3), under the character layer's world transform.
- Parenting decides how things move; **draw order** decides what is in front. For layers, draw order is the layer tree (DEC-015): `order.visualRoot` top to bottom, children inside their group. The renderer draws back to front.

### 3.4 The camera

The camera layer (PROJECT_SCHEMA §7.14) does not draw. It defines which part of the stage the view shows:

```text
view = T(W/2, H/2) · S(zoom) · R(−rotation) · T(−cx, −cy)
screen(p) = S(q) · view · world(p)
```

- (cx, cy) is the stage point at the centre of the view, `zoom` the magnification, `rotation` the roll (±15°, CAM-01). W, H is the project size; q is the preview quality factor (1, ½ or ¼).
- With the default camera (cx, cy at the canvas centre, zoom 1, rotation 0), `view` is the identity, so the export frame is the stage.
- **The stage view** (CAM-02) draws the same scene with an editor-only transform and shows the camera frame as an outline. The **camera view** shows exactly the exported framing.
- **Pan units:** the prototype pans with `px`, `py` from −30 to 30 (IS:167). How those map to cx, cy is undefined in the design (PROJECT_SCHEMA §14); the seed loader leaves the camera centred until the design decides.

## 4. Keyframe evaluation

For one property at tick t, with its keys sorted by time (PROJECT_SCHEMA §7.11):

| Case | Value |
|---|---|
| No keys | The layer's `base` value, or the property default: 1 for `scaleX`, `scaleY`, `opacity` and `zoom`; 0.5 for anchors; 0 otherwise |
| t before the first key | The first key's value |
| t after the last key | The last key's value |
| t exactly on a key | That key's value |
| Between keys a and b | `a.value + (b.value − a.value) · ease_a(u)`, with u = (t − a.t) / (b.t − a.t). **The left key's ease shapes the segment** (IS:172) |
| `a.ease` is `hold`, or the property is discrete (`swap.*`) | `a.value` until b |

These are the prototype's rules (IS:171-172) and REQ-07's clamping (ANIM-03 criterion 2).

**Eases.** Each named ease is a cubic bezier from (0, 0) to (1, 1): in = (0.42, 0, 1, 1), out = (0, 0, 0.58, 1), inOut = (0.42, 0, 0.58, 1) (PROJECT_SCHEMA §7.11); linear is the identity. Custom curves keep x1, x2 in 0–1 and allow y from −0.5 to 1.5 (IS:188), so values can overshoot. The result is then clamped to the property's limits, and the camera's roll to ±15° (CAM-01 AC1), so an overshooting curve cannot leave the allowed range (DEC-043, PROPOSED; `app/src/shared/evaluator/evaluate.ts`, `propAt`).

**Solving a bezier.** Given u, find the curve parameter s with x(s) = u, then return y(s):
- Newton's method from s = u, for at most 8 steps, stopping when |x(s) − u| < 1e-7; then bisection on [0, 1] for at most 30 steps if Newton did not converge **[A]**.
- The iteration limits are fixed, so the result is the same in every window and on every machine running the same JavaScript engine (§10).

**Curve shapes (DEV-184, 2026-12-20).** The evaluator is unchanged: shapes are ordinary custom eases and baked keys (`app/src/shared/commands/easeShapes.ts`).
- **Back in, Back out and Back in-out** are custom Béziers with y inside the allowed −0.5 to 1.5 (Back out peaks at about 1.08, an 8 % overshoot).
- **Bake bounce and Bake elastic** add keys between a key and its next, with a custom ease on each piece, and change the first key's ease. The textbook bounce is a chain of parabolas, and a parabola is exactly a cubic Bézier with its control points at thirds, so the bounce bake matches the textbook curve when its contacts fall on frames. Elastic is a fitted approximation. Keys stay on the frame grid, so a contact between two frames moves by up to half a frame. Measured errors are in [DEV-184](../05-development/tasks/DEV-184.md).

**Rotation** is interpolated as a plain number: going from 350° to 10° turns −340°, not +20°, as in the prototype. A "shortest path" option would be a PROPOSED ADDITION.

**Integer time, real values.** Ticks are integers (PROJECT_SCHEMA §4); u is computed in floating point from them. Frame n is evaluated at tick `n × 705,600,000 / fps`, which is exact for every supported rate.

## 5. The evaluator

```ts
function evaluate(doc: ProjectFile, tick: Ticks, ctx: EvalContext): DisplayList;

interface EvalContext {
  purpose: 'editor' | 'preview' | 'export' | 'thumbnail';
  textMetrics: TextMetrics;       // ARC-32, injected (§7)
  missing: ReadonlySet<ID>;       // assets that are missing (PROJECT_SCHEMA §12): drawn as placeholders
}

interface DisplayList {
  tick: Ticks;
  size: { width: number; height: number };   // the project size
  background: string;             // #RRGGBB
  view: Matrix2x3;                // §3.4
  items: DisplayItem[];           // back to front
}

interface DisplayItem {
  layerId: ID;
  partId?: ID;                    // character parts
  world: Matrix2x3;               // §3.3
  opacity: number;                // multiplied through groups
  blendMode: 'normal' | 'multiply' | 'screen' | 'overlay';
  content:
    | { kind: 'image'; assetId: ID; width: number; height: number }
    | { kind: 'text'; text: TextContent; box: { width: number; height: number } }
    | { kind: 'placeholder'; assetId: ID; width: number; height: number; label: string };
}
```

**Which layers are drawn at tick t:**
1. The layer and every group above it are `visible`.
2. One of the layer's clips covers t: `start ≤ t < start + duration`. A clip's `assetId`, if set, replaces the layer's asset for that span (PROJECT_SCHEMA §7.10). The camera has no clips and is always active.
3. Its evaluated opacity is above 0.

Rule 2 makes clips decide when a layer appears, as on the prototype's timeline. It is stated here for the first time, so it is a PROPOSED rule to confirm in TE-01 against the prototype's behaviour **[A]**.

- **Locked layers** are drawn normally; lock affects editing only.
- **Missing media** draws as a labelled placeholder of the asset's recorded size; export is blocked until it is fixed (PROJECT_SCHEMA §12; [EXPORT_ENGINE.md](EXPORT_ENGINE.md) §2).
- **Effects and transitions** (FX-01, FX-02) are Could. When they arrive, they add fields to `DisplayItem`; nothing else changes.
- **Guides, selection and handles** are not in the display list. The editor draws them in a separate overlay, so they can never reach an export frame.

## 6. The stage renderer

The interface as built in M2 (`app/src/renderer/stage/StageRenderer.ts`; DEC-042, PROPOSED):

```ts
interface StageRenderer {
  init(target: HTMLCanvasElement, opts: { width: number; height: number; quality: 1 | 0.5 | 0.25 }): Promise<void>;
  render(list: DisplayList): void;                 // draws one frame; textures still loading draw on a later frame
  resize(opts: { width: number; height: number; quality: 1 | 0.5 | 0.25 }): void;
  onTexture(handler: () => void): () => void;      // a texture finished loading or failed: draw again
  onContextLost(handler: () => void): () => void;
  onContextRestored(handler: () => void): () => void; // the context is back and the last frame was redrawn
  invalidate(assetIds?: readonly string[]): void;  // forget cached textures after Relink or Replace
  preloadText?(texts: readonly TextContent[]): Promise<TextContent[]>; // M8: load the faces; returns the texts whose faces failed
  dispose(): void;
}
```

Differences from the first design of this section:
- **No `textures` member.** The renderer loads textures itself, by asset ID through the media scheme, and caches them; callers never handle textures.
- **Added `onTexture`, `onContextRestored` and `invalidate`,** for asynchronous loading, recovery after a lost context, and changed files.
- **Not built yet, needed for export (M4, TE-14):** `readPixels()` (RGBA, top-down), a wait until every texture of a frame is ready, and an `OffscreenCanvas` target.

- **Candidate:** PixiJS 8 on WebGL, with a Canvas 2D baseline for comparison (TE-03, DEC-008). PixiJS documents automatic WebGL context restore ([TECH_STACK.md](../03-architecture/TECH_STACK.md) §4); the renderer reloads textures after a loss (ARCHITECTURE §9).
- **One implementation for preview and export.** The export window runs the same renderer at quality 1 (DEC-021; AA-13, TE-14).
- **Images** are loaded through the media scheme by asset ID ([IPC_SPEC.md](../03-architecture/IPC_SPEC.md) §11), decoded once, and cached as textures.
- **Colour:** sRGB in and out, with premultiplied alpha inside the renderer **[A]**. Whether the encoder path keeps colours identical (range and matrix) is checked in TE-11.

## 7. Text

- **Fonts:** the three bundled families, Inter, Noto Sans Khmer and Noto Sans KR (SYS-06; [TECH_STACK.md](../03-architecture/TECH_STACK.md) §8). Nothing is fetched from the network.
- **Shaping:** PixiJS rasterises text through the browser's Canvas 2D API, so Chromium's shaping applies. `BitmapText` cannot shape complex scripts and is not used ([TECH_STACK.md](../03-architecture/TECH_STACK.md) §4). Whether Khmer clusters render correctly this way is NV; TE-03 checks it with a reference image and a native reader (ANIM-05).
- **Fonts must be loaded before a frame is drawn.** The renderer waits for the font faces before the first text render and before each export **[A]**; otherwise a fallback font would be captured.
- **Measuring:** the text box comes from one text-metrics module (ARC-32), injected through `EvalContext`, so the evaluator stays pure and the same box is used in preview and export (SYS-06 criterion 3).
- **Caching:** a text item is rasterised once per (content, font, size, colour, quality) and reused.

**As built in M8 (DEV-082, 2026-12-15; Windows 11).** Checked against a reference image of the browser's own Canvas 2D rendering (`app/e2e/text.e2e.test.ts`): the fixture pack's Khmer and Korean lines have the reference's ink size on the editor canvas and in an exported frame, with ink overlap 0.904 (Khmer) and 0.816 (Korean) in the 1:1 frame. The native-reader review (ANIM-05 AC2) is still open.
- **Readiness comes from loading, not from `document.fonts.check()`.** `check()` answered true for Noto Sans KR while all 124 bundled faces were unloaded, because a font of the same name is installed on the test machine; the canvas then drew a fallback. `app/src/renderer/stage/fonts.ts` calls `document.fonts.load(font, text)` and treats a font as ready only when every face it returns is loaded.
- **The stage draws nothing for a text item until its faces have loaded**, then draws again. The editor measures again when fonts load (`useFontsVersion`). Export loads the faces of every text layer first (`preloadText`) and fails with a message if one cannot load.
- **Line height.** PixiJS 8 measures a font's height from a Latin sample (`CanvasTextMetrics.measureFont`), which is shorter than stacked Khmer clusters: the exported Khmer line was clipped to 67 px against 69. The stage replaces `measureFont` with the larger of the sample's ink and the font's own box (`fontHeight` in `fonts.ts`), and the editor's text box uses the same height.
- **The text box follows PixiJS's measuring rules** (`app/src/renderer/stage/textMetrics.ts`, the one ARC-32 module for the editor, Preview and export): lines split at `\r\n`, `\r` or `\n`; a line is as wide as the larger of its advance and its ink bounds; every line is the `fontHeight` tall. The e2e test checks that the editor's selection box holds all the exported ink.
- **Readiness is kept per font and set of characters**, up to 4,096 outcomes, the oldest forgotten first **[A]**.
- **One family per layer.** Letters the chosen font lacks (Khmer in Inter) are drawn by the system's fallback, which may differ on another machine. The inspector offers the bundled font for Khmer and Hangul text (SYS-06 AC1), and the export check warns about such layers ([EXPORT_ENGINE.md](EXPORT_ENGINE.md) §2). A bundled fallback stack is not built (TR-24).

## 8. Motion presets

Applying a preset **bakes editable keys** (ANIM-04; DQ-21 recommendation; PROJECT_SCHEMA §7.12). The preset stays only as a label (`Clip.presetId`).

Given a range [t0, t1) on a layer:
1. **Map time:** each preset key at u (0–1) lands at `round(t0 + u × (t1 − t0))`, snapped to the frame grid when snapping is on.
2. **Values:** `absolute` presets use the key's value; `relative` presets add it to the property's evaluated value at t0 (for scale, multiply).
3. **Parameters:** `speed` shortens the span, so keys end at `t0 + (t1 − t0) / speed`; `loops` repeats the key set end to end inside the range; `direction` mirrors the sign of x or y offsets. Their exact effect is documented per preset in the library (ANIM-04 criterion 2).
4. **Conflicts:** existing keys inside the range on the same properties are replaced; keys outside it are kept. The review text says so before Apply ([INTERACTION_SPEC.md](../02-design/INTERACTION_SPEC.md) §11's rule applies to presets too).
5. **One command,** named after the preset (TIME-05).

**As built in M8 (DEV-082, 2026-12-15).** The MVP presets are the three of PQ-08 (DD-22), defined in app code (`app/src/shared/commands/presets.ts`). The MVP schema keeps `entities.presets` empty and has no `Clip.presetId` (PROJECT_SCHEMA §15), so only the keys are saved (DD-21).
- **Range:** from the playhead, on the frame grid, for loops × the preset's length ÷ speed. Every key is snapped to the frame grid.
- **Values are relative to the layer at the playhead,** read without the keys the preset replaces, so applying it again gives the same keys. Positions move by a fraction of the layer's drawn size along the direction (content size × scale; a group, which has no content, uses a quarter of the canvas **[A]**). Opacity is the layer's opacity times the preset's factor (§8 item 2 multiplied only scale). A layer at opacity 0 stays at 0.
- **Before the first key** the layer holds it, as with any key: after Slide in, the layer is hidden and offset until the playhead.
- **Direction** is the way the layer travels: left, right, up or down.
- **Conflicts:** keys of the same properties from the first to the last key time are replaced; others are kept. The editor's buttons and the Library say so before Apply.
- **Command name:** "Apply {preset} to “{layer}”". The camera and locked layers are refused with a message.

| Preset | Length at 1× | Keys (u: values) | Properties | Default direction | Settings |
|---|---|---|---|---|---|
| Slide in | 0.6 s | 0: −40 % of the size, opacity 0, ease-out · 0.6 and 1: as placed | position, opacity | right | speed, direction |
| Fade out | 0.5 s | 0: as placed, ease-in · 1: +40 % of the size, opacity 0 | position, opacity | right | speed, direction |
| Bounce | 1.4 s per cycle | 0: as placed, ease-in-out · 0.4: +30 % of the size · 1: as placed | position | up | speed, loops (1–10), direction |

The values follow the design's keyframes `fadein`, `fadeout` and `jump` in the prototype's Library page. The design's ∞ loop cannot be baked; 10 is the most.

**Six more presets (DEV-186, ANIM-10, DD-29, 2026-12-20).** They apply to every layer kind and follow the same rules. Their values are proposals **[A]**. The key type gains `scale` (the layer's scale on both axes at the playhead, multiplied) and `rotation` (degrees added to the layer's rotation at the playhead, clockwise for Right and counter-clockwise for Left). The Library's Emphasis filter groups four of them; the Library preview and the baked keys are made from the same key list.

| Preset | Length at 1× | Keys (u: values) | Properties | Default direction | Settings |
|---|---|---|---|---|---|
| Fade in | 0.5 s | 0: opacity ×0, ease-out · 1: ×1 | opacity | none | speed |
| Pop in | 0.5 s | 0: scale ×0.6, opacity ×0, ease-out · 0.6: scale ×1.08, opacity ×1, ease-in-out · 1: scale ×1, opacity ×1 | scaleX, scaleY, opacity | none | speed |
| Spin | 1 s per cycle | 0: +0° · 1: +360°, linear; each cycle adds 360° more, so loops keep turning | rotation | right (clockwise) | speed, loops, direction of turn (left or right only) |
| Pulse | 0.8 s per cycle | 0: scale ×1 · 0.5: ×1.1, ease-in-out · 1: ×1 | scaleX, scaleY | none | speed, loops |
| Shake | 0.5 s per cycle | 0, +3 %, −3 %, +2 %, −2 %, 0 of the size along the direction, at u 0, 0.2, 0.4, 0.6, 0.8, 1, linear; no random numbers | position | right | speed, loops, direction |
| Float | 2 s per cycle | 0: as placed · 0.5: +5 % of the size, ease-in-out · 1: as placed | position | up | speed, loops, direction |

- **Loops share the join key:** the last key of a cycle is the first key of the next, so 10 loops write 51 keys for Shake, 21 for Pulse (per scale axis) and Float, and 11 for Spin.
- **Spin stores +360° per turn.** It looks like where it started but the stored rotation is higher; applying it again at the same playhead gives the same keys, and at a later playhead turns on from the rotation the layer holds there.
- **Frame snapping:** two keys that land on one frame keep the later one. At 24 to 60 fps this cannot happen for these presets (the closest keys, Shake's at 2× speed, are 1.2 frames apart at 24 fps).
- **Limits:** scale is clamped to 0.01 to 10 and opacity to 0 to 1 like any key, and every written value stays inside the schema's ±1e9 (a spin on a layer already near it stops there); the camera's roll limit still applies, but the camera is refused anyway.
- The Library preview draws Shake and Float four times larger than the keys, and says so.

**Three more presets (DEV-193, ANIM-12, 2026-12-20).** They follow the same rules and the same key type; no schema change. The numbers are proposals **[A]**.

| Preset | Length at 1× | Keys (u: values) | Properties | Default direction | Settings |
|---|---|---|---|---|---|
| Wave | 1.2 s per cycle | rotation 0, +12°, 0, −12°, 0 at u 0, 0.25, 0.5, 0.75, 1, ease-in-out; no turn is added, so every cycle ends upright | rotation | right (the first swing is clockwise) | speed, loops, direction of turn (left or right only) |
| Slide out | 0.5 s | 0: as placed, opacity ×1, ease-in · 0.6: +50 % of the size along the direction, opacity ×1 · 1: +100 % of the size, opacity ×0 | position, opacity | right | speed, direction |
| Pop out | 0.5 s | 0: scale ×1, opacity ×1, ease-in-out · 0.4: scale ×1.08, opacity ×1, ease-in · 1: scale ×0.6, opacity ×0 | scaleX, scaleY, opacity | none | speed |

- Slide out and Pop out are exits (the Library's Exit filter lists them with Fade out); Wave is an emphasis. Slide out ends fully faded and a full size away, so it leaves the layer invisible after its range, as Fade out does.
- **Loops share the join key:** 10 loops write 41 rotation keys for Wave.
- **Frame snapping:** the closest keys are Wave's quarter cycle (3.6 frames at 2× speed and 24 fps), Slide out's last 40 % and Pop out's first 40 % (2.4 frames each at 2× and 24 fps), so no two keys land on one frame.

## 9. Performance

| Measure | How |
|---|---|
| Re-evaluate only what changed | **Not built, and not recommended now (DEV-181, 2026-12-20).** The evaluator caches nothing per layer; only a rig-bounds cache exists (`evaluate.ts`, `boundsCache`). Every frame re-evaluates every layer. Measured on one fixture on one Mac, a 43-layer frame takes about 0.05 ms ([P12_MEASUREMENT_BASELINE.md](../05-development/poc/P12_MEASUREMENT_BASELINE.md)), so a cache is not recommended now; the note gives the conditions for revisiting it |
| Textures | Loaded once per asset; released when no layer uses the asset; a memory cap evicts least-recently-used textures |
| Preview quality | ½ and ¼ render to a smaller target and scale up (TIME-06) |
| Proxies | Downscaled copies of large images for preview (ANIM-07, Should) |
| Main-thread budget | REQ-07 AC1 requires under 50 ms per scrubbed frame; the per-tier targets are in [PERFORMANCE.md](../06-quality/PERFORMANCE.md) (PERF-01 to PERF-04) and are measured in TE-03 and TE-12 |

## 10. Determinism

- The evaluator reads **no clock, no random source and no global state.** Camera shake (CAM-03, Could) uses a seeded generator stored in the document.
- The same evaluator code runs in the editor and export renderers. Both run the same JavaScript engine in the same build, so floating-point results agree **[A]**; TE-14 compares frames from both.
- Iteration counts are fixed (§4), map iteration follows the order lists, never object key order, and no result depends on the timing of asset loads: a missing texture draws its placeholder, and export waits for every texture first ([EXPORT_ENGINE.md](EXPORT_ENGINE.md) §3).
- CODING_STANDARDS rule 4 ("deterministic by construction") is enforced since DEV-181 (2026-12-20) by the import-rule script, `app/scripts/check-imports.mjs`, which fails on `Date`, `performance`, `Math.random`, `crypto` and the timer functions (`setTimeout`, `setInterval`, `setImmediate`, `requestAnimationFrame`, `requestIdleCallback`, `queueMicrotask`) in code under `src/shared/evaluator`. The file is scanned in one pass: names in comments and in the text of strings and templates are ignored, a `${...}` expression inside a template is checked, and other folders are not checked. It is a guard against mistakes, not against evasion: it does **not** catch an alias (`const M = Math; M.random()`), bracket access (`Math['random']`), a name built from pieces, `process.hrtime`, locale-dependent calls (`Intl`, `toLocaleString`), global state, or a clock re-exported by another module (the evaluator imports only `../schema`, which holds none). A regular expression literal holding a quote mark can mislead the scan for the rest of its line. A property that happens to be named `Date` is rejected too, on purpose. The seek-equals-play tests cover results, not causes.

## 11. Tests

| Test | Proves | Experiment |
|---|---|---|
| Evaluation table | Every case in §4, for every ease, including overshoot and hold | TE-01 |
| Seek equals play | Evaluating frame n directly equals stepping from 0 to n | TE-01 |
| Transform golden values | §3.2–§3.4 for anchors, nested groups, rotation and camera zoom, against hand-computed matrices | TE-01 |
| Preset baking | Keys, values and replaced ranges for each MVP preset | TE-01 |
| Preview equals export | The same tick gives the same pixels in the editor renderer and the export renderer | TE-14 |
| Khmer and Korean text | Reference images and a native-reader review | TE-03 |
| Scrub latency | Per-tier targets on both tiers | TE-03, TE-12 |

## 12. Open questions

| Question | Options | Decided by |
|---|---|---|
| Clips decide when a layer is visible (§5, rule 2) | Confirm, or draw layers whenever visible | TE-01 against the prototype; owner |
| Camera pan units (§3.4) | Map the prototype's −30 to 30 to pixels, or redefine | Design decision (PROJECT_SCHEMA §14) |
| Rotation interpolation | Plain numbers (prototype) or shortest path | Owner; default keeps the prototype |
| Renderer | PixiJS on WebGL or Canvas 2D | TE-03 (DEC-008) |

## Phase 8 note (2026-12-12)

TE-01 supports the time base and a pure evaluator (28 of 28; seeks equal sequential evaluation). The evaluator gains part and swap paths (DEC-034). The activity rule (§12) and the rescoping of the 19 prototype scenarios wait for the owner (DEV-035).

**Owner decision (2026-12-12, DEV-035).** Rule 2 is confirmed: clips decide when a layer is active (clip span s ≤ t < s + d). TE-01 part 3 matched the prototype on 12,607 layer-frames with 0 mismatches. TE-01's pass condition is rescoped to the 6 ported scenarios (`experiments/editor-logic/README.md`).

---

## Change history

| Date | Change |
|---|---|
| 2026-12-11 | Placeholder created in Phase 5 (owner-approved) |
| 2026-12-11 | Written in Phase 5, Stage F: coordinate spaces, transform order, parenting and camera (§3), key evaluation and bezier solving, the evaluator and display list, the StageRenderer interface, text, preset baking, performance, determinism, tests |
| 2026-12-11 | Stage H: the frame budget points to PERF-01 to PERF-04 |
| 2026-12-12 | Phase 8 note added |
| 2026-12-12 | Owner decision on the activity rule and TE-01 rescope (DEV-035) |
| 2026-12-13 | M3: §6 matches the stage renderer as built (DEC-042); §4 notes the overshoot clamp (DEC-043) |
| 2026-12-15 | M8 (DEV-082): `preloadText` in §6; text and preset notes as built in §7 and §8 |
| 2026-12-15 | M8 (DEV-082) after review: the text box rules, readiness per character set, the export warning (§7); re-applying a preset and holding before its first key (§8); DEC-046 |
| 2026-12-20 | DEV-181: §9 says no per-layer cache exists and why none is recommended now; §10 says the determinism rule is enforced by `check-imports.mjs` and what it does not catch |
| 2026-12-20 | DEV-184: §4 describes the curve shapes (Back as custom curves; bounce and elastic baked as keys) |
| 2026-12-20 | §8: the six presets of DEV-186 (Fade in, Pop in, Spin, Pulse, Shake, Float) added |
| 2026-12-20 | §8: the three presets of DEV-193 (Wave, Slide out, Pop out) added |
