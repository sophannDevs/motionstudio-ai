# scene-rendering (TE-03, macOS part; brief experiment D)

Experimental code. Not production code.

**Hypothesis:** PixiJS 8 (WebGL) in a sandboxed Electron renderer with a strict CSP draws the demo scene, evaluated by `animation-engine`, fast enough for REQ-07 scrubbing and playback, shows English, Khmer and Korean text with no missing glyphs, and recovers from a lost WebGL context.

**Run:** `cd experiments && pnpm install && pnpm exec vitest run scene-rendering` (the test builds the renderer with Vite and launches Electron; a window opens). Thresholds: `THRESHOLDS.md`, written before any run and not changed. Raw numbers: `results/te-03-2026-12-12.json`.

**Files:**
- `src/main.mjs`: Electron main. It serves the bundle and the fixtures from one origin, `app://app/` (fixtures under `/fixtures/`), and refuses path traversal.
- `src/fixtures.mjs`: generates the PNG fixtures in the ignored `.fixtures/` folder.
- `renderer/main.ts`: the scene and the measurement hooks on `window.__poc`.
- `test/render.e2e.test.ts`: the Playwright runner.

## Result on 2026-12-12 (latest full run, after the text-crop fix): 9 of 9 tests pass, `tsc` clean

Machine: macOS arm64, Apple M3 Pro (14-core GPU), 18 GiB. Electron 45.7.0, PixiJS 8.23.0, WebGL 2 through ANGLE on Metal. The display ran at about 120 Hz (median requestAnimationFrame interval 8.3 ms).

| Measure | Result | Threshold | Met |
|---|---|---|---|
| Scrub, 200 random frames at 1920x1080 (evaluate + render + `gl.finish()`) | PixiJS median 0.1 ms, p95 0.2, worst 0.6 | worst under 50 ms (REQ-07 AC3) | yes |
| Playback, 450 frames at 30 fps, half resolution | 450 painted, 0 dropped; backing store measured at 960x540 | 0 dropped (REQ-07 AC1) | yes |
| Playback at full resolution (recorded) | 450 painted, 0 dropped; backing store 1920x1080 | recorded only | n/a |
| Missing glyphs | `document.fonts.check` true for Inter, Noto Sans Khmer and Noto Sans KR on the three strings | 0 missing | yes |
| Khmer shaping, automatic signal | cluster ស្ត is 59.39 px wide; its three characters measured apart total 140.67 px | cluster narrower than its parts | yes; native review still needed |
| WebGL context loss | full run: max difference 0 per channel, the restore event fired, no error. Before the text-crop fix the full run gave 211 (see the finding below) | within 2 per channel | yes |
| Selection hit test | point over Mia (1502, 665) returns `mia`; a corner returns `bg` | returns the layer under the point | yes |
| Resize, determinism | the backing store follows the resize; the same frame gives the same pixels after seeking elsewhere | pass/fail | yes |

**PixiJS against Canvas 2D** (DEC-008 input; recorded only). Median ms per frame, with the worst in brackets. The 13-layer scene was measured at 200 frames, the stress scenes at 50 frames each.

| Sprites | PixiJS | Canvas 2D |
|---|---|---|
| 13 (demo scene) | 0.1 (0.6) | 7.3 (15.3) |
| 100 | 0.2 (1.0) | 12.6 (13.1) |
| 500 | 0.5 (0.7) | 42.9 (46.1) |
| 1,000 | 0.8 (1.2) | 81.7 (87.3) |
| 2,000 | 1.5 (2.1) | 157.6 (168.2) |

**Textures and memory** (recorded only):
- 20 PNGs of 512x512, 10 cycles: load median 15.5 ms (worst 30.8), unload median 0.3 ms.
- Working set before the texture cycles: tab 235 MB, GPU process 108 MB. After them: tab 331 MB, GPU 122 MB. After the stress run: tab 399 MB, GPU 101 MB.
- The tab working set grew over the run and was not measured after a forced garbage collection, so this is not evidence of a leak or of its absence.

**Caveats:**
- The PixiJS times are CPU submission plus `gl.finish()` on ANGLE Metal, not the time until the frame is on screen. The 50 ms threshold passes with a large margin either way.
- At about 120 Hz, each 30 fps content frame spans about 4 paints, so the dropped-frame criterion is easy to meet on this display. A 60 Hz display was not tested.

## Finding: `extract` on one node turns it into a render group (cause found in TE-14)

- **What happened:** in the first full run, the context-loss case failed with a difference of 211. Run alone, it passed with 0. Pairing it with each other case showed that only the text case caused the failure. That case extracts each text layer (`extract.pixels` and `extract.canvas` with `target: node`), and afterwards the scene drew those layers larger and moved. The context restore redrew them correctly, so the restored frame no longer matched the changed pre-loss frame.
- **Cause (TE-14):** in PixiJS 8.23.0, extracting a container leaves it as a render group (`isRenderGroup` changes from false to true, and its group transform resets to identity), and the scene then draws it differently. Calling `disableRenderGroup()` afterwards restores the frame exactly. Evidence: `experiments/render-parity/README.md`.
- **Fix in this harness:** `textCrop` restores the node's previous render-group state. With that, the full run passes 9 of 9 with an unchanged threshold. Whether this is a PixiJS bug was not checked against its issue tracker.
- **Earlier evidence:** `results/te-03-ctx-before-ctx-only.png` and `results/te-03-ctx-after-ctx-only.png` are from the isolated run. The full-run images `te-03-ctx-before.png` and `te-03-ctx-after.png` were overwritten by the latest, passing run.

## Harness changes made during the run

None of these changes a threshold.
- **Strict CSP kept:** `import "pixi.js/unsafe-eval"`, PixiJS's module for environments without `unsafe-eval`. `script-src 'self'` stays.
- **Inline `style=""` attributes** moved to `renderer/style.css`, because `style-src 'self'` blocked them.
- **Same origin for fixtures:** they moved from `app://fixtures/` to `app://app/fixtures/`, because a fetch across the two origins failed. CORS was not loosened.
- **Readiness:** the runner waits for `window.__poc` before awaiting its `ready` promise; the first call raced the script load.
- **Hit testing:** `eventMode: "static"` set at init, and the event root set to the stage before calling `hitTest`. A positive control (Mia) was added, because the earlier check accepted any label.
- **Playback** records the measured canvas size instead of the requested one.
- **Context loss** records the share of channels that differ, the region, a second render 1.5 s later, and before and after PNGs. `TE03_SUFFIX` writes a single-case run to separate files.
- `renderer/env.d.ts` declares CSS imports for `tsc`.
- **For TE-14:**
  - `textCrop` restores the node's render-group state after extracting it.
  - New hooks: `frameRGBA`, `nodeInfo`, `rawExtract` and `disableRenderGroup`.
  - `POC_EXPORT_WINDOW=1` opens a hidden export window that runs the same bundle.
  - The preview window's URL now carries `?role=preview`.

## Not covered (so this is PARTIAL_PASS)

- **Native review of the text crops** (`results/te-03-textEn.png`, `te-03-textKm.png`, `te-03-textKo.png`): NOT VERIFIED. It needs the Khmer and Korean listeners named under D-05. The shaping signal above is automatic only.
- **Windows, NVIDIA and the POC_PLAN tiers:** BLOCKED by B-05 and B-06. This machine is neither tier.
- **No 60 Hz display, long-session memory or real artwork** was tested.

## Change history

| Date | Change |
|---|---|
| 2026-12-12 | First run recorded: 8 of 9 pass; context-loss failure traced to the text-extract finding; PARTIAL_PASS. |
| 2026-12-12 | Cause found in TE-14 (extract leaves a render group); `textCrop` fixed; full run 9 of 9; numbers updated to that run; still PARTIAL_PASS for the reasons under "Not covered". |
