# DEV-032 results · Cut-out part animation check

- **Date:** 2026-12-13 · **Platform:** macOS, the built app (Electron 45.7.0, PixiJS 8 on WebGL), development FFmpeg (DEC-044)
- **Task:** [DEV-032](../../docs/05-development/tasks/DEV-032.md); plan [M6_PLAN.md](../../docs/05-development/tasks/M6_PLAN.md). Approved by the owner to run in production code as M6's first step, with its results here.
- **Validates:** DEC-034 item 2 (part keys evaluated and rendered the same in preview and export); ARCHITECTURE §16.3.

## What was built

No code lives in this folder: the check runs on the production code.

- **`app/src/shared/evaluator/rig.ts`:** part poses (rest pose plus `part.<id>.<prop>` keys), part matrices (`T(x, y) · R · S · T(−pivot)`, parents first, cycle-safe), swap variants (`swap.<setId>` hold keys, a default otherwise, a missing mouth image falling back to `rest`), and the rig's box at rest.
- **`app/src/shared/evaluator/evaluate.ts`:** a cut-out character layer's content is its parts; the display list has one item per part, back to front in `drawOrder`, each carrying `partId`.
- **`app/src/renderer/stage/pixiStage.ts`:** one cached node per part.
- **`app/src/shared/export/index.ts`:** `usedAssets` now includes character images, part images and every swap variant, so the export check covers them and the export window preloads them.
- **`app/src/shared/schema/projectRules.ts`:** at most 64 parts per rig (`MAX_RIG_PARTS`, owner 2026-12-13).

## Fixture

`app/test/support/rig.ts` builds two cut-out characters with five parts each:
- the hierarchy is torso → head → mouth (a mouth swap set with `rest` and `AI`) and torso → arm → hand;
- the draw order is arm, hand, torso, head, mouth;
- every part image is a solid colour, so a pixel tells which part is drawn there.

## Results against the criteria (TASKS.md)

| Criterion | Result | Evidence |
|---|---|---|
| Two characters with at least 5 parts each animate about their pivots | PASS | `app/test/unit/rig.test.ts`: "turns a part about its pivot" (the pivot stays fixed and the far end turns a quarter turn); the e2e below animates both characters |
| A parent rotation turns its children | PASS | `rig.test.ts`: "turns a parent's children with it, about the parent's pivot, at any frame" (hand, mouth and head at frames 0, 17, 45 and 60) |
| Preview and export frames identical | PASS within the agreed tolerance | `app/e2e/characters.e2e.test.ts` (see below) |
| Results in `experiments/` | This note | — |

**Also tested:**
- part keys add to the rest pose;
- a mouth swaps at exactly its key frame and not a frame earlier, and falls back to `rest` when its image is missing;
- the editor, preview and export contexts give equal display lists;
- the export lists every part and variant image;
- a rig of more than 64 parts is refused.

## The preview and export comparison

The project is created in the app, and the part images are imported through the Library. The two characters are then written to `project.json`, with keys on the torso, arm, head and hand, and mouth swaps at frames 10 and 20. The project is reopened in the app.

1. **Export:** the in/out range (frames 0 to 29) is exported to MP4 through the Export dialog. At frames 0, 9, 10, 20 and 29, the frame is decoded, and the centre of every part not covered by a later part (at least 6 per frame) is sampled. Each sample must show that part's colour within ±40 per channel. The centres come from the evaluator.
2. **Preview:** the Preview screen, at Full quality, is stepped to the same frames. The canvas is screenshotted and scaled to 1920×1080. At the same points, each pixel's nearest part colour must be the expected part's, and must equal the export's.

The preview is compared by part identity, not by value. The screenshot passes through the display's colour management: one sample read 234, 202, 74 for a part drawn as 240, 200, 30. The exported frames are compared by value.

"Identical frames" is therefore shown as:
- the same rendering code: one evaluator, one PixiJS stage;
- the same part at every sampled point, in preview and export.

It is not a byte-for-byte match, which H.264 cannot give (M6 plan, conflict 3, approved).

## Run (2026-12-13)

From `app/`, with the node commands in CLAUDE.md:
- unit and component tests: `Tests  413 passed (413)` in 28 files;
- e2e tests: `Test Files  9 passed (9)`, `Tests  64 passed (64)`;
- the DEV-032 e2e: `Tests  3 passed (3)`.

## Not covered

- Windows (B-05) and the minimum tier (B-06).
- Scale keys on parts are evaluated, but no test samples them.
- Rotation limits are an editing rule (CHARACTER_ENGINE §3.2), so they are tested with the editing UI in DEV-100, not here.
