# M6 characters report (Phase 9)

- **Status:** APPROVED by the owner, 2026-12-14 (§10) · **Date:** 2026-12-13 · **Branch:** `feat/req-07-characters` (from `main` at `c940fb6`)
- **Plan:** [M6_PLAN.md](05-development/tasks/M6_PLAN.md), approved by the owner on 2026-12-13 ("Approve M6 and all nine decisions as recommended").
- **Tasks:** [DEV-032](05-development/tasks/DEV-032.md) (cut-out part animation check), [DEV-100](05-development/tasks/DEV-100.md) (MS-06: CHAR-01 to CHAR-04, CHAR-06, CHAR-07).
- **Decisions:** builds on [DEC-034](08-decisions/DECISION_LOG.md) (PROPOSED; DEV-032 gives its validation item 2); DEC-045 (re-parenting keeps the rest pose, PROPOSED) added; design decision DD-20 (reduced Character Studio), approved with the plan.

## 1. Summary

M6 adds characters.
- **Rig evaluation (DEV-032):** a cut-out character is drawn part by part by the shared evaluator and the PixiJS stage. Each part turns about its pivot, children follow their parent, part keys add to the rest pose, and swap keys (hold only) choose an image. Preview and export draw the same part at every sampled point ([results](../experiments/character-parts/RESULTS.md)).
- **Character Studio** (`/characters/:id/:tab`, DD-20):
  - the cast list with "+ New" (from a Library image, Static or Cut-out);
  - Overview: name, type, description, scenes, Duplicate, Delete, the readiness checklist and "Add to scene";
  - Body parts: add parts from Library images, convert Static to Cut-out;
  - Rigging: the part list, pivots (typed or dragged), parents, rest pose, rotation limits with an amber wedge, draw order;
  - Expressions: expression, mouth and pose sets, in the design's order (8 expressions, 7 mouth shapes).
- **Editor:**
  - a Characters tab in the rail, with "Add to scene";
  - for a character layer, the inspector picks a part and edits it at the playhead as keys, and sets each swap set's image at the playhead as a hold key;
  - on the canvas, a click selects a part and a drag turns it about its pivot, clamped to its limits with a message, as one undo step;
  - the timeline shows part and swap rows under a selected character, with swap keys labelled by image name.
- **Results** (macOS, 2026-12-13): the type check (four projects), the import rules (123 files), 448 unit and component tests in 30 files and 68 end-to-end tests in 10 files pass. The design baseline check passes (§6).
- **Reviews:** the security, architecture, UI and QA agents reviewed the branch. Their findings are fixed in `5a873bb` and `2bb3015`, except those in §8 and §10.

## 2. Scope delivered

Criteria from FEATURES §8 (`docs/01-product/FEATURES.md:181-187`). Paths are under `app/`.

| Feature | Criteria | Status | Evidence |
|---|---|---|---|
| DEV-032 | 2 characters × 5 parts about pivots; parent turns children; preview and export frames; results note | PASS (frames within the approved tolerance) | `test/unit/rig.test.ts`; `e2e/characters.e2e.test.ts` (export decoded at frames 0, 9, 10, 20, 29 and Preview at the same frames); `experiments/character-parts/RESULTS.md` |
| CHAR-01 | AC1 create, rename, duplicate, delete with Undo | PASS | `test/unit/characters.test.ts` ("renames, duplicates and deletes…"), `test/dom/characters.test.tsx`, `e2e/characterStudio.e2e.test.ts` (creates from an imported image) |
| CHAR-01 | AC2 cast list updates without reload | PASS | `characters.test.tsx`: the Studio cast list and the editor's Characters panel follow create, rename and delete |
| CHAR-02 | AC1 pivot and optional parent | PASS | `characters.test.ts`, `characters.test.tsx` |
| CHAR-02 | AC2 parent turns children about its pivot, any frame | PASS | `rig.test.ts` (frames 0, 17, 45, 60); `characters.e2e` |
| CHAR-02 | AC3 limits enforced on canvas edits | PASS | `characterStudio.e2e` (a canvas drag past the limit is clamped, shows the message, one undo step); `characters.test.ts`, `characters.test.tsx` (inspector) |
| CHAR-02 | AC4 re-parenting undoable | PASS | `characters.test.ts` (and cycles refused), `characters.test.tsx` |
| CHAR-03 | AC1 hold key swaps at exactly its frame | PASS | `rig.test.ts` (mouth), `characters.test.ts` (expression set), `characters.test.tsx` (mouth at the playhead, timeline row) |
| CHAR-03 | AC2 preview and export show the same set at the same frame | PARTIAL | Mouth swap: `characters.e2e` compares the export and Preview at frames 9, 10 and 20. Expression sets: the same evaluator function, shown by the editor and export display lists in `characters.test.ts`, but no e2e exports an expression swap. Preview is compared by part identity, not by value (colour management) |
| CHAR-04 | AC1 pose set swaps by key, frame-accurately | PARTIAL | `characters.test.ts` ("a pose set swaps the whole image at exactly its key frame, and export lists every pose"). ACCEPTANCE_CRITERIA asks for Unit and E2E; there is no e2e |
| CHAR-06 | AC1 blockers for static and cut-out, no rig step | PASS | `characters.test.ts` (readiness); `characters.test.tsx` |
| CHAR-06 | AC2 "Add to scene" explains any blocker | PASS | `characters.test.tsx` (a cut-out with no parts: the checklist and the toast explain) |
| CHAR-07 | AC1 one layer at the playhead's scene, canvas and timeline, one undo step | PASS | `characters.test.ts`, `characters.test.tsx` (Scene 2 under the playhead), `characterStudio.e2e` (layer on the timeline; part colours counted at the canvas centre) |

## 3. Commits

| Commit | What |
|---|---|
| `5fbc069` | Plan and owner approval |
| `57b49cf` | DEV-032: evaluate and draw cut-out characters by part |
| `05f4a6f` | Character commands and readiness |
| `deb1351` | The reduced Character Studio |
| `b40b2e3` | Character parts and swaps in the editor |
| `5a873bb` | Review fixes |
| `334299d` | Documents and records |
| `2bb3015` | Inherited part names refused in key paths (M6-S1, completed) |

## 4. Deviations and values chosen

From the design, as DD-20 lists: no Appearance · Cutout, Voice, Lip Sync or Animations tabs, no auto-rig, pose detection, bones, test animation, global library or workflow bar. The Library heading reads "Character Library" with no project open.

From the specifications:
- **Re-parenting keeps the part's rest pose** in its new parent's space, so the part can jump on screen. CHARACTER_ENGINE does not say whether to compensate. Recorded as DEC-045 (PROPOSED); see §10.
- **Part edits in a scene always make keys.** With no part key, an edit in the editor creates one at the playhead; the rest pose is edited only in Character Studio. Recorded as a note on DEC-034.
- **Narrowing the limits moves the rest rotation inside them,** with a message. Stored keys outside the limits are evaluated as stored (plan decision 6).

Values chosen in M6 that no specification sets, marked [A] in the code:
- the speaker colour palette (its first colour is PROJECT_SCHEMA's example);
- a new part's pivot at its image centre, placed at its parent's pivot;
- a new character layer fits half the stage, at the stage centre, above the selected layer or at the top under the camera;
- at most 64 parts and 64 swap sets per rig (plan decision 7), at most 64 images per swap set;
- the transparency warning: an image without an alpha channel is a warning, not a blocker.

## 5. Security controls

Details in [SECURITY.md](06-quality/SECURITY.md) §3, M6 note.
- **No new IPC, file access, network request or dependency:** `git diff --stat c940fb6..HEAD -- app/src/main app/src/preload app/src/shared/ipc app/package.json app/pnpm-lock.yaml` is empty. Images come only from Library assets, through the existing import path.
- **Crafted projects** (security review M6-S1 to M6-S3):
  - an ID may not name an `Object.prototype` member such as `toString`, as a value or a key (`isId`, `app/src/shared/schema/project.ts`), and key paths such as `part.<id>.x` name only a rig's own parts and swap sets (`Object.hasOwn`);
  - a rig over the limits is refused without running the per-part checks, which are quadratic;
  - swap sets hold at most 64 images, and numbers are bounded to ±1e9, so matrix products stay finite;
  - cycles in the part tree are refused on open and cannot loop the evaluator;
  - these rules make schema version 1 stricter for every project, with no version change ([PROJECT_SCHEMA](03-architecture/PROJECT_SCHEMA.md) §9 note).
- **Media URL:** the session is URL-encoded in the Character Studio image URL (M6-S4).
- **Dependencies:** none added (`app/package.json` and the lock file are unchanged since `c940fb6`). `pnpm audit` was not run, because AI sessions do not run pnpm.

## 6. Test evidence

Run on macOS on 2026-12-13 from `app/` with the node commands in CLAUDE.md, on the code at `2bb3015`. Evidence files: `docs/05-development/evidence/DEV-032.json` and `DEV-100.json`.

| Check | Result |
|---|---|
| Type check (`tsconfig.shared`, `node`, `web`, `e2e`) | no errors |
| Import rules | `import-rule: 123 files checked, 0 problems` |
| Unit and component tests | `Tests  448 passed (448)` in 30 files |
| Build | `✓ built` |
| End-to-end tests | `Test Files  10 passed (10)`, `Tests  68 passed (68)` |

- **Export e2e:** the DEV-032 e2e uses the development FFmpeg (DEC-044). Without it, those tests are skipped, not passed.
- **Against the design:** Overview, Rigging and Expressions were compared with `design/screenshots/1440x900/04-characters.png`, `characters-rigging.png` and `characters-expressions.png`, using screenshots of the built app taken after the review fixes. They match apart from what DD-20 leaves out.

### 6.1 Windows check (2026-12-14)

An extra development run on Windows 11 Pro, after this report was written. It does not close B-05: the machine is not the named minimum-tier machine. Code at `77ad128`, run from `app/` with the commands in DEVELOPMENT_ENVIRONMENT §10 (Node 24.22.1, pnpm 12.23.0, Electron 45.7.0, Playwright 1.66.0). The counts are the test runner's summary lines.

| Check | Result |
|---|---|
| Type check, import rules, build | Pass (`import-rule: 123 files checked, 0 problems`) |
| Unit and component tests | `Test Files  3 failed \| 27 passed (30)`, `Tests  2 failed \| 424 passed \| 22 skipped (448)` |
| End-to-end tests | `Tests  13 failed \| 40 passed \| 15 skipped (68)` |
| End-to-end tests on `main` at `c940fb6`, same machine | `Tests  13 failed \| 36 passed \| 12 skipped (61)` |

- **No M6 regression found.** The same 13 e2e tests fail on `main` and on this branch, with the same errors (only the wording of the relaunch error varies between runs):
  - `editor`, 7: imported images do not appear on the canvas, and the later tests depend on them;
  - `projects`, 4, and `crash`, 1: the app cannot be relaunched after a forced kill or crash;
  - `timeline`, 1: a trimmed clip end does not snap to the expected frame.

  Their cause is NOT VERIFIED.
- **M6's own e2e:** `characterStudio` passed 4 of 4. Its file is reported failed only because deleting the temporary user-data folder failed with `EPERM`, as it did for `projects` and `crash`.
- **DEV-032's export comparison did not run.** The `characters`, `export` and `audio` e2e files look for FFmpeg only at macOS paths (`app/e2e/characters.e2e.test.ts:17`, `app/e2e/export.e2e.test.ts:15`, `app/e2e/audio.e2e.test.ts:11`), so they are skipped on Windows. DEV-032 rests on the macOS run above.
- **The unit failures are in files M6 did not change:**
  - creating symlinks needs administrator rights or Developer Mode (`app/test/unit/protocol.test.ts:16`);
  - `chmod` does not remove execute permission on Windows (`app/test/unit/audioImport.test.ts:104`);
  - log rotation exceeds the 5 s test limit (`app/test/unit/log.test.ts:42`; 5.2 to 5.5 s in three runs).
- **The test windows were hidden** by a test-only hook outside the repository: transparent, click-through, out of the taskbar, never focused, with background throttling off. A first run with the windows moved off screen gave the same failures. Focus and throttling are not ruled out as a cause; a run with visible windows would settle it.
- **Install scripts:** `pixi.js` and `skills` asked to run install scripts and stayed blocked, because `app/pnpm-workspace.yaml` allows only `electron` and `esbuild`. `pnpm audit` was not run.

## 7. Review findings and what was done

| Reviewer | Finding | Done |
|---|---|---|
| Security | M6-S1 (MEDIUM): `toString` and similar IDs passed the checks and crashed evaluation | Fixed: `isId` refuses them, and key paths use `Object.hasOwn` (`5a873bb`, completed in `2bb3015`); tests |
| Security | M6-S2 (MEDIUM): quadratic open check on a huge rig; no limit on swap images | Fixed: oversized rigs skip the per-part checks; 64 images per set; test (20,000 parts refused in under 2 s) |
| Security | M6-S3 (LOW): unbounded numbers; M6-S4 (LOW): session not encoded | Fixed |
| Architecture | Removing a swap set deleted the part that showed it | Fixed: the part stays, showing the set's default image |
| Architecture | The key button clamped rotation silently; narrowing limits moved the rest rotation silently | Fixed: both show a message |
| Architecture | `rigBounds` ran on every evaluation; duplicate copied every field | Fixed: cached per rig; named fields only |
| Architecture | Re-parenting does not compensate the rest pose | DEC-045 (PROPOSED), owner question (§10) |
| Architecture | The `editor` and `characters` folders import each other (no module cycle) | Open (§8) |
| UI | Field spacing, checklist grid, title truncation, blocked-step border, wedge colours as tokens, part list roles, button names, empty set message, labels | Fixed |
| QA | No defects; CHAR-01 AC2, CHAR-03 AC2 and CHAR-04 AC1 PARTIAL | Tests added for CHAR-01 AC2 (editor panel), CHAR-04 AC1 (pose swap), expression swaps, Scene 2 and the canvas pixels; CHAR-03 AC2 for expressions stays PARTIAL |

## 8. Known limitations

- **CHAR-03 AC2:** only mouth swaps are compared in an exported file; expression swaps share the code path but are not exported in a test.
- **CHAR-04 AC1 is PARTIAL:** tested at unit level only; no e2e.
- **The pivot warning** ("Every pivot is still at 0, 0") rarely fires, because new pivots start at the image centre.
- **The `editor` and `characters` feature folders import each other.** There is no module cycle, but the boundary is loose.
- **Not run:** Windows on the named machine (B-05) and the minimum tier (B-06). A Windows development run is in §6.1.

## 9. Remaining risks

- **Re-parenting** can move a part on screen (§4, DEC-045).
- **Rig cost per frame** grows with parts × keys; the limits keep it bounded, but no timing was measured on the minimum tier.

## 10. Owner decisions needed

1. **Approve M6** for merging, after reviewing the pull request.
2. **Re-parenting** keeps the rest pose, so the part can jump (DEC-045). Recommended: keep as built for the MVP; compensate later if users find it confusing.
3. **Part edits in a scene always make keys** (DEC-034 note). Recommended: as built.
4. **The PARTIAL criteria** (CHAR-03 AC2 for expressions, CHAR-04 AC1 without e2e) move to a later milestone. Recommended: accept, with an expression-swap export test as the first follow-up.
5. **The [A] values in §4.** Recommended: accept.
6. **The pivot warning** that rarely fires. Recommended: keep it until pivots can start at 0, 0 (imports from other tools).
7. **What closes on approval.** Recommended: DEV-032 closes and the "DEV-032 before MS-06" condition is met; DEV-100 closes for MS-06 (CHAR-05 and CHAR-08 stay in later milestones).

**Owner response (2026-12-14).** "Yes, approve M6 and all seven as recommended." The owner had merged PR #10 just before; the approval was recorded afterwards. Recorded as:
- DEV-032 COMPLETED; the open condition "DEV-032 before MS-06" is met;
- DEV-100 COMPLETED for MS-06; CHAR-05 and CHAR-08 stay in later milestones;
- re-parenting keeps the rest pose, as built (note on DEC-045, which stays PROPOSED);
- part edits in a scene always make keys, as built (note on DEC-034);
- CHAR-03 AC2 for expressions and CHAR-04 AC1 without e2e move to a later milestone, with an expression-swap export test as the first follow-up;
- the [A] values in §4 are accepted;
- the pivot warning stays.

## 11. Next milestone

The next milestone starts only when the owner approves (ROADMAP §6).

## Change history

| Date | Change |
|---|---|
| 2026-12-13 | Created at the end of M6 |
| 2026-12-13 | M6-S1 completed in `2bb3015`; CHAR-04 AC1 marked PARTIAL; checks re-run |
| 2026-12-14 | §6.1 Windows check added; §8 points to it |
| 2026-12-14 | Owner approval recorded in §10 |
