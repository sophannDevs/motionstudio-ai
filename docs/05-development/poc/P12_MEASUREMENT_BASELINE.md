# Evaluator measurement baseline (Phase 12, POC-12-11)

What the evaluator costs on one fixed scene on the owner's Mac, measured by a repeatable harness. Written for the project owner and for whoever sets Phase 12 budgets.

- **Status:** TESTED on macOS arm64 (Apple M3 Pro, Node 24.13.1). **This Mac, not a hardware tier** (KI-23). No number here passes or fails a target, and no budget is set from it without the owner's approval.
- **Task:** [DEV-180](../tasks/DEV-180.md) · **Date:** 2026-12-20 · **Source:** `main` at `311ef15` plus the uncommitted DEV-180 change.
- **Related:** [P12_M0_PLAN.md](../tasks/P12_M0_PLAN.md) §10 · [PERFORMANCE.md](../../06-quality/PERFORMANCE.md) · [BENCHMARK_RESULTS.md](BENCHMARK_RESULTS.md)

## 1. What is measured, and what is not

| Measured | Not measured |
|---|---|
| `evaluate()` over a whole scene (the pure function from document and tick to a display list) | The renderer, the canvas, scrubbing, preview playback and export |
| `interpolate()` on one 12-key track | Memory, GPU use, and cold start |
| `solveBezier()` alone | Any other machine, any other OS, any lower-spec hardware |

The harness opens no window. A scrub or export number needs the running app and a separate approval.

## 2. Method

- **Command**, from `app/`: `node node_modules/vitest/vitest.mjs run --project bench --reporter=verbose --disableConsoleIntercept`. The opt-in `bench` project is in `app/vitest.config.mts`; the default `--project unit --project dom` run does not include it (926 tests still pass).
- **Fixture** (`app/test/bench/fixture.ts`): built from fixed numbers and a seeded generator. 40 object layers with 5 keyed tracks each, a camera with 3 keyed tracks, and two five-part cut-out characters with a keyed rotation per part: 43 layers and 213 keyed tracks. Each track has 12 keys; the ease is chosen by the generator from linear, in-out, hold and custom Bézier. 10 s at 30 fps, 300 frames.
- **Runs:** 3 warm-up passes, then 10 timed passes, each over all 300 frames. Time per frame is the pass time over the frame count. The harness reports median, p95, min, max and spread (max − min). It uses `performance.now()`.
- **Determinism check:** the fixture is built twice; a hash of every display list must match, and the printed checksum must be the same in separate runs.

## 3. Results

Checksum `bfcce712483583c4`, identical in all three runs below (same machine and Node version; equality on another machine is not claimed). Times in milliseconds. Each figure is the average over one pass of 300 frames (or of 20,000 calls), so the spread is a spread of pass averages, not of single frames. **With 10 runs, p95 is the slowest run**, so p95 equals max in every row.

| Measure | Unit | Median | p95 | Min | Max | Spread |
|---|---|---|---|---|---|---|
| `evaluate()`, whole scene (run 1) | ms per frame | 0.0488 | 0.0515 | 0.0479 | 0.0515 | 0.0036 |
| `evaluate()`, whole scene (run 2) | ms per frame | 0.0491 | 0.0508 | 0.0488 | 0.0508 | 0.0020 |
| `interpolate()`, one 12-key track (run 1) | ms per 1,000 calls | 0.0701 | 0.0737 | 0.0695 | 0.0737 | 0.0042 |
| `solveBezier()` (run 1) | ms per 1,000 calls | 0.0478 | 0.0549 | 0.0469 | 0.0549 | 0.0080 |
| `evaluate()`, whole scene (run 3) | ms per frame | 0.0501 | 0.0525 | 0.0495 | 0.0525 | 0.0030 |
| `interpolate()`, one 12-key track (run 3) | ms per 1,000 calls | 0.0784 | 0.0831 | 0.0764 | 0.0831 | 0.0067 |
| `solveBezier()` (run 3) | ms per 1,000 calls | 0.0515 | 0.0629 | 0.0503 | 0.0629 | 0.0126 |

Only the `evaluate()` line of run 2 was kept; the other two lines were filtered out of that command's output and are not reported. The medians moved by up to about 12 % between runs 1 and 3 (`interpolate()` 0.0701 to 0.0784), more than the spread inside one run, so **run-to-run noise on this Mac is about 10 %** and a smaller difference is not a finding.

## 4. What this does and does not support

- **Supported:** on this fixture and this Mac, evaluating a whole frame takes about 0.05 ms, with a spread of 2 to 4 µs over 10 runs. The evaluator's share of REQ-07 AC1's budget (50 ms per scrubbed frame) is about 0.1 % here. This is the input to DEV-181's cache decision.
- **Not supported:** any claim about scrubbing, playback or export speed; any claim about a lower-spec machine; any claim that a bigger project scales linearly. The fixture is one size, and the renderer, which was not measured, may dominate the real frame.
- **The fixture is one shape.** Every track's keys sit on the same regular time grid, there are 50 display items in every frame, and no layer is hidden, grouped or missing its image. A real project differs in all of these, so the figures do not generalise to other sizes.
- **Limitations of the method:** one process, one machine, a warm JIT, no memory or GC measurement, wall-clock time from `performance.now()`. The harness was written before its first run, but its repetition counts (3 and 10) were fixed by the plan, not tuned.

## 5. Cache recommendation (DEV-181)

**Question.** ANIMATION_ENGINE §9 once described a per-layer cache keyed by (layer revision, tick). None exists. Should one be built?

**Recommendation: no, not now.** Reasons, from §3 and §4:
- The whole-frame cost on the fixture is about 0.05 ms, about 0.1 % of the 50 ms scrub budget in REQ-07 AC1. A cache could save at most part of that.
- A per-layer cache adds revision tracking and invalidation, which is state that can go stale. The engine's principle is that a frame depends only on the document and the tick (ANIMATION_ENGINE §2); a cache that is wrong once breaks it in a way a seek test may not show.

**What would change it.** These triggers are **proposals** for the owner to accept or change. Build a cache only if a later measurement, using this note's method, shows one of these:
1. The evaluator exceeds about 10 % of the scrub budget on a project the owner actually uses. For scale, that is roughly 100 times this fixture's cost, if cost grew in proportion to size, which §4 says is not shown.
2. A measurement of the running app (not made here) shows evaluation, and not rendering, dominating scrub time.

**What this does not show.** The renderer was not measured, so the evaluator may be a small part of a frame whose cost is somewhere else. This recommendation says only that the evaluator is not the place to optimise first. It is the owner's decision; no cache is built in DEV-181.

## 6. Value-graph sampling (DEV-187)

What it costs to compute the points of a value graph, before any drawing exists. Written for the owner and for DEV-188, which states a redraw budget from it. Same method as §2 (3 warm-up passes, 10 timed passes, `performance.now()`), same Mac, same Node version.

- **Command**, from `app/`: `node node_modules/vitest/vitest.mjs run --project bench test/bench/valueGraph.bench.test.ts --reporter=verbose --disableConsoleIntercept`.
- **Fixture** (`app/test/bench/valueGraph.bench.test.ts`): one layer with six keyed tracks (x, y, scaleX, scaleY, rotation, opacity) of 100 keys each over 60 s, from a fixed seed, with the same mix of eases as the §2 fixture (linear, in-out, hold, custom Bézier). The view is the ease graph's width, 268 px, which gives 124 sampled segments; a sample also adds every key and the tick before it, so one whole-track curve has 322 points here (printed by the harness).
- **What is measured:** `sampleCurve()` (every point is the evaluator's `propAt`) and `fitView()`. **Not measured:** drawing the path, the DOM, a pointer drag, React, or any other machine.

Medians in milliseconds over 10 runs, three separate runs (this Mac, same day):

| Measure | Unit | Run 1 | Run 2 | Run 3 |
|---|---|---|---|---|
| `sampleCurve()`, one property, whole 60 s track | ms per call | 0.0458 | 0.0456 | 0.0446 |
| `sampleCurve()`, six properties, whole track | ms per redraw | 0.3008 | 0.3077 | 0.2932 |
| `sampleCurve()`, one property, 1 s window | ms per call | 0.0180 | 0.0176 | 0.0172 |
| `fitView()`, one property, all keys | ms per call | 0.0567 | 0.0592 | 0.0562 |

The slowest single pass (p95 equals max with 10 runs) was 0.3693 ms for six properties in run 1, 23 % above that run's median; the other maxima were up to 11 % above their medians. The medians moved by up to about 5 % between runs, inside the 10 % noise of §3.

**What this supports:** on this Mac, computing the curves of six 100-key properties takes about 0.3 ms, so sampling is not the likely cost of a redraw at 100 keys. **What it does not support:** any claim about drawing, a pointer drag, a larger track, or another machine. The criterion ANIM-11 AC10 (a redraw budget for 100 keys) is **not** closed by this note: DEV-188 states the budget and measures the real redraw. No budget is set here.

## 7. Value-graph redraw in jsdom (DEV-188)

The time React takes to render the Curves view of a 100-key property, in the DOM test environment. Written for the owner, who sets any budget from it (ANIM-11 criterion 10, reworded: measured and recorded, no threshold). Same method as §2 (3 warm-up passes, 10 timed passes, `performance.now()`), same Mac and Node version.

- **Command**, from `app/`: `node node_modules/vitest/vitest.mjs run --project bench test/dom/bench/valueGraphRender.bench.tsx --reporter=verbose --disableConsoleIntercept`.
- **Fixture:** one layer with one x track of 100 keys over 60 s (the §6 mix of eases), the graph at the test environment's default size of 600 × 200 px. A redraw is one wheel event (a pan, or a Ctrl+wheel zoom) that makes React re-render the whole graph: sample the curve, build the path, and render the grid, labels and 100 key buttons. A pass is 50 redraws; the mount pass is one mount of the graph.
- **What is measured:** JavaScript and jsdom DOM work. **Not measured:** layout, paint, the compositor, a real browser or the Electron window, or any other machine. jsdom has no layout, so this is a floor and not an estimate of what a user sees.

Medians in milliseconds over 10 runs, three separate runs:

| Measure | Unit | Run 1 | Run 2 | Run 3 |
|---|---|---|---|---|
| Mount the graph (select the layer in the Curves view) | ms per mount | 14.8286 | 14.3161 | 14.4333 |
| Pan by the wheel, re-render the whole graph | ms per redraw | 2.3172 | 2.3363 | 2.4315 |
| Zoom by Ctrl+wheel, re-render the whole graph | ms per redraw | 2.4858 | 2.5024 | 2.4545 |

The slowest pass of each row (p95 equals max with 10 runs): mount 18.99, 18.27 and 18.98 ms; pan 3.75, 3.66 and 3.80 ms; zoom 3.71, 3.72 and 3.89 ms. The medians moved by up to about 5 % between runs (pan, 2.32 to 2.43), inside the 10 % noise of §3; the slowest pass is up to about 1.6 times the median. These are the runs after the review fixes (visible headings and labels, key counts and the shortcut hint added to the panel). A first set of three runs before them gave medians of 10.5 to 11.5 ms (mount), 1.77 to 1.93 ms (pan) and 1.88 to 2.03 ms (zoom), so the panel's markup added about 25 to 35 % in jsdom.

**What this supports:** on this Mac, in jsdom, a pan or zoom redraw of a 100-key property costs about 2.3 to 2.5 ms of script and DOM work, and the first mount about 14 to 15 ms. **What it does not support:** any claim about how the graph feels in the app, about a larger track, or about another machine. **No threshold is set from these numbers.** A measurement in the running app needs the owner's approval to open the window (DEV-188 plan, question 10).

## 8. Value-graph redraw with eight properties in jsdom (DEV-189)

The same method and fixture as §7, with the graph showing **eight 100-key properties** at once (x, y, rotation, scale x and y, opacity, anchor x and y over 60 s: one on show with its points, seven drawn dimmed, each sampled with `propAt`). Written for the owner, who sets any budget from it (ANIM-11 criterion 10: measured and recorded, no threshold).

- **Command**, from `app/`: `node node_modules/vitest/vitest.mjs run --project bench test/dom/bench/valueGraphRender.bench.tsx --reporter=verbose --disableConsoleIntercept` (the file's second test).
- **Not measured:** layout, paint, a real browser or the Electron window, or another machine. jsdom has no layout.

Medians in milliseconds over 10 runs, three separate runs of the final code (the one-property rows of the first test in the same runs are given for comparison):

| Measure | Unit | Run 1 | Run 2 | Run 3 |
|---|---|---|---|---|
| Pan, 8 properties | ms per redraw | 4.3655 | 4.4124 | 4.4744 |
| Zoom by Ctrl+wheel, 8 properties | ms per redraw | 4.5974 | 4.6543 | 4.6830 |
| Mount, 8 properties | ms per mount | 9.7937 | 10.1462 | 9.8107 |
| Pan, 1 property (§7 fixture) | ms per redraw | 2.3836 | 2.3855 | 2.3655 |
| Zoom, 1 property (§7 fixture) | ms per redraw | 2.4812 | 2.5215 | 2.5732 |
| Mount, 1 property (§7 fixture) | ms per mount | 16.0667 | 15.6362 | 15.5982 |

The slowest pass of each 8-property row: pan 5.99, 5.97 and 5.99 ms; zoom 6.08, 6.06 and 6.09 ms; mount 12.02, 12.76 and 12.97 ms.

**What this supports:** on this Mac, in jsdom, a redraw with seven more dimmed curves costs about 4.4 to 4.7 ms, about twice that of one property, so each dimmed curve adds about 0.3 ms. **Mount is lower for eight properties than for one** (9.8 to 10.1 against 15.6 to 16.1 ms); both tests run in the same process and the 8-property test runs second, so the JIT is warm for it and the mount rows are not comparable. Read the mount rows as separate, not as a trend. **What it does not support:** a claim about how the graph feels in the app, about more keys, or about another machine. **No threshold is set from these numbers.**

## Change history

| Date | Change |
|---|---|
| 2026-12-20 | Created by DEV-180 with the first two runs on the owner's Mac |
| 2026-12-20 | After the QA review: third run with all lines, p95 equals max noted, run-to-run noise, the single-shape fixture limit |
| 2026-12-20 | §5 added by DEV-181: the cache recommendation |
| 2026-12-20 | §6 added by DEV-187: value-graph sampling cost, three runs |
| 2026-12-20 | §7 added by DEV-188: value-graph redraw cost in jsdom, three runs |
| 2026-12-20 | §7 re-measured by DEV-188 after the review fixes (three runs; the earlier set is kept in the text) |
| 2026-12-20 | §8 added by DEV-189: redraw cost with eight properties in jsdom, three runs |
