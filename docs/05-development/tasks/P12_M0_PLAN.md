# Phase 12 · Milestone 12.0: animation engine audit and architecture proposal

Written for the project owner, who decides whether Phase 12 starts and with what scope. Read-only audit: no application code, schema, dependency or decision entry was changed.

- **Status:** DRAFT, for the owner's review · **Date:** 2026-12-20 · **Source checked:** `main` at `be944ed`, working tree clean. The application code is unchanged since `4205b3e` (`git diff --stat 4205b3e HEAD -- app` lists nothing).
- **Brief:** the Phase 12 prompt ("Advanced Animation Engine and Professional Editing Capabilities"), §53: complete Milestone 12.0 and stop for approval.
- **Readiness classification:** **NOT READY to build; READY to plan** (§1). Nothing in §8 onward is approved. Every feature, schema change and milestone below is a proposal.
- **Agents used:** `team-review` on 2026-12-20 with `product-manager`, `system-architect` and `qa-engineer`, each reading files only. Their findings are applied in this revision (§14). No `technical-researcher` or `security-reviewer` was run, and no library research was done (§9), so no library is proposed.

## 1. Result in brief

1. **The prompt's starting assumptions do not hold.** It expects a released 0.1.x with a tag, user feedback and a finished Phase 10. The repository has none of these (§2). That is not a defect; the owner decided on 2026-12-19 that the app is for local use only.
2. **The animation engine is sound and small.** One pure evaluator serves the canvas, Preview and export. 926 unit and component tests pass (§3). No release-blocking defect was found in it.
3. **Several things the documents say exist do not** (§5): the per-layer evaluation cache, the lint rule that bans clocks and random numbers in the evaluator, and key copy and paste.
4. **Most of the prompt's feature list is outside the approved scope** (§2, row 5): skeletons and IK are Deferred (CHAR-08), effects, transitions, parallax and shake are Could (FX-01, FX-02, CAM-03), and the AI Director is Deferred with no model that passed (§2, row 6). Phase 12 therefore needs an owner decision that moves items out of Could and Deferred, recorded in MVP_SCOPE's change history (`MVP_SCOPE.md:65`) and in the FEATURES tier. Whether a DEC entry is also needed is not settled.
5. **The one hard prerequisite is schema versioning.** The project schema is strict at version 1. Any evaluated construct (a motion path, an IK constraint, a clip reference) needs a version 2, and no project migration exists (§6, §7).
6. **Recommended shape: extend, do not add parallel systems.** Build authoring tools that bake editable keys, the pattern the presets already use (DEC-046). A tool that saves nothing needs no schema change; a tool that saves data, or a raised limit, does (§8). Add an evaluated construct only where baking cannot give the result (§7).
7. **The first slice is new scope, not approved scope.** Key copy and paste and the graph editor are not in ANIM-03's criteria, and the owner read the motion-path display as "Not scheduled" on 2026-12-16 (§2, row 10; §8).

## 2. Where the prompt and the repository disagree

| # | The prompt assumes | The repository shows | Source |
|---|---|---|---|
| 1 | A released version, a source commit and a release tag | Version 0.1.0, no release, no tag except `design-v2-baseline`. The nearest thing is a local-use baseline at `4205b3e` | `docs/MAINTENANCE_READINESS_REPORT.md` §2, §4 |
| 2 | Phase 10 completed | Phase 10 did not run. Phase 9 was rated NOT READY: of 45 Must features, 12 met all their criteria on 2026-12-16 (8 if unrecorded criteria count as unverified). MG-1 and MG-2 closed some gaps since; **the count was not redone** | `docs/RELEASE_TESTING_READINESS_REPORT.md` §1; `CLAUDE.md` |
| 3 | A `RELEASE_READINESS_REPORT.md` | Does not exist | Maintenance report §4 |
| 4 | Actual user feedback | None exists. One user, the owner | Maintenance report §24 |
| 5 | Skeletons, IK, effects, transitions, parallax and shake as candidates | CHAR-08 (bones, IK, auto-rig) is **Deferred**; FX-01, FX-02 and CAM-03 are **Could**, built only after every Must meets its criteria and with the owner's approval | `docs/01-product/FEATURES.md:57,72,115,116`; `docs/01-product/MVP_SCOPE.md:67` |
| 6 | An AI Director harness to extend (§31 to §33) | **Deferred** after TE-04: 37 of 72 valid plans, 51.4 % against a 95 % gate (DEC-033). No LLM, model or sidecar ships. Only the command layer exists | `docs/01-product/MVP_SCOPE.md:27`; `docs/04-engines/AI_DIRECTOR_HARNESS.md` Phase 8 note |
| 7 | Maintenance Agent Harness | There is one harness; Phase 11 mapped maintenance onto it and added no agent | Maintenance report §9 |
| 8 | Phase 12 is a planned phase | No document defines Phase 12. The Phase 11 report recommended **not** starting it yet | Maintenance report §34 |
| 9 | Fractional frame rates "where supported" | Only 24, 25, 30, 50 and 60 fps are valid; the schema rejects others | `app/src/shared/schema/project.ts:13,33` |
| 10 | A motion-path editor and graph editor as candidate work | The motion-path display is a recorded gap: ANIM-03 AC1 is read as the easing criterion only, and the display is "Not scheduled" (owner, 2026-12-16, DEV-161). A motion path would reverse that reading | `docs/01-product/MVP_SCOPE.md:80` |

**Readiness.** Phase 11's own preparation list (§34 of its report) is still open: the dependency audit, one e2e and packaged-smoke run on the current commit, and the owner's wishes written as requirements. This draft is the fourth item's input; it is not a substitute for the first three. CLAUDE.md also requires the owner to start a phase and to approve any commit.

## 3. Verified baseline

| Item | Value | How |
|---|---|---|
| App version | 0.1.0 | `app/package.json` |
| Branch and commit | `main`, `be944ed`, clean | `git status`, `git log` |
| Schema | project 1, settings 2, history stores 1, IPC contract 1 | Maintenance report §3 |
| Stack in use | Electron, React 19, PixiJS 8.23.0, Zustand 5.1.0 with Immer 11.2.14, zod 4.6.7 | `app/package.json` |
| Unit and component tests | 66 files, **926 passed**, 0 failed, 0 skipped | Run today: `vitest run --project unit --project dom` |
| Not run today | Type checks, import lint, e2e, packaged smoke test, dependency audit, any benchmark | Not needed for an audit; the maintenance report ran the checks at the same app code |
| Tests of the animation engine | `evaluator.test.ts`, `rig.test.ts`, `keys.test.ts`, `presets.test.ts`, `layers.test.ts`, `characters.test.ts`, `history.test.ts`, `transport.test.ts` in `app/test/unit/` | File listing |
| Earlier proof of concept | TE-01 (evaluator, 28 of 28 tests, PARTIAL_PASS) and TE-14 (preview and export parity: identical pixels in 12 sampled frames, 40.75 to 43.04 dB PSNR through the encoder, no frame shift) | `experiments/animation-engine/README.md`, `experiments/render-parity/README.md` |
| Open defects touching animation | None in KNOWN_ISSUES. KI-24 (cut-out part animation unproven end to end) is older than DEV-032 and its row was not re-read | `docs/08-decisions/KNOWN_ISSUES.md:51` |

## 4. Audit of the existing engine

Classes as the prompt defines them. Evidence is a file and line.

| Component | Class | What the code does today | Evidence |
|---|---|---|---|
| Evaluator | **REUSE** | `evaluate(doc, tick, ctx)` is pure and returns a display list. Same code for editor, preview, export, thumbnail | `app/src/shared/evaluator/evaluate.ts:262` |
| Time model | **REUSE** | Integer ticks, 705,600,000 per second; frame n starts at `round(n × TIMEBASE / fps)`. Timeline time is project time; a clip has `start` and `duration` in ticks. There is no clip-local time, no time scaling, no playback speed in the document | `app/src/shared/time/time.ts:5-14` |
| Keyframes | **EXTEND** | Per property: `{ id, t, value, ease }`, sorted. Left key's ease shapes the segment | `app/src/shared/schema/project.ts:129`; `ease.ts:70` |
| Interpolation | **EXTEND** | Linear, hold, in, out, inOut and a custom cubic Bézier (x1, x2 in 0 to 1; y1, y2 in −0.5 to 1.5). Newton then bisection with fixed iteration limits. No spring, bounce, elastic; no per-key handles, so no Hermite or tangent control | `ease.ts:10-64`; `project.ts:122-128` |
| Rotation | **NEEDS VALIDATION** | Plain number, so 350° to 10° turns −340°. The shortest-path option is an open question | `ANIMATION_ENGINE.md` §4, §12 |
| Layer transform | **REUSE** | `local = T(x,y)·R·S·T(−anchor·size)`; groups parent their children, opacity multiplies down, cycles skipped. The walk stops at depth 32, but validation allows 64 (§5, row 6) | `evaluate.ts:193`, `:227`; `projectRules.ts:22` |
| Parenting | **EXTEND** | Only groups parent. A layer cannot be the child of a non-group layer | `evaluate.ts:230` |
| Camera | **EXTEND** | One layer: x, y, zoom (0.1 to 10), roll (±15°). No tracking, no shake, no depth | `evaluate.ts:202`; `PROP_LIMITS` |
| Cut-out rig | **EXTEND** | A tree of parts with pivots, parent links, rest pose, a separate draw order, part keys (`part.<id>.<prop>`) added to the rest pose, hold-only swap keys. This **is** a rigid bone hierarchy with forward kinematics. At most 64 parts | `rig.ts:56`; `project.ts:83-92,134` |
| Rotation limits | **NEEDS VALIDATION** | Stored on a part and enforced only on edits; the evaluator does not clamp, so an overshooting custom curve can pass a limit between keys. Applying limits in the evaluator would draw existing files differently | `CHARACTER_ENGINE.md` §3.2; `characters.ts:311`; `rig.ts:38` |
| Bones, IK | **NOT IMPLEMENTED** | The Bone sketch in PROJECT_SCHEMA §7.7 is not in the schema. It says a migration would add a `bones` map; not adding one (§8, P12-08) departs from that plan | `PROJECT_SCHEMA.md:427` |
| Motion paths | **NOT IMPLEMENTED** | Position is two independent tracks; no spatial handles, no path display on the canvas. The schema says a migration would add handles | `PROJECT_SCHEMA.md:633` |
| Presets | **EXTEND** | Three presets (slide in, fade out, bounce) bake editable keys; nothing about the preset is saved. `entities.presets` must be empty | `presets.ts:58`; `project.ts:295` |
| Reusable clips and poses | **NOT IMPLEMENTED** | `Clip` is a span on a layer (start, duration, optional image). It carries no animation. Poses exist only as swap sets of images | `project.ts:161` |
| Blending | **NOT IMPLEMENTED** | One key track per property, one value. No clip layering | `evaluate.ts:110` |
| Effects, transitions, parallax | **NOT IMPLEMENTED** | `blendMode` is the only compositing control. Scenes follow one another with no overlap | `project.ts:157,49` |
| Renderer | **REUSE** | PixiJS 8 on WebGL; the export window runs the same renderer at quality 1 | `ANIMATION_ENGINE.md` §6 |
| Undo and redo | **REUSE** | Every edit is a pure recipe over the document (`Recipe = (d) => void`), applied with Immer patches; one history per project | `app/src/shared/commands/keys.ts:10`; `history.test.ts` |
| Persistence | **REFACTOR** (for v2) | A file with a higher `schemaVersion` is refused before validation with "made with a newer version"; separately, the strict objects reject any undeclared field. **No project migration code exists**; only a settings migration does | `projectRules.ts:306-307`; `project.ts:267`; `app/src/shared/schema/settings.ts:54` |
| Timeline editing | **EXTEND** | Clip move, trim, split, snapping, multi-select of clips and keys, key drag with refusal on collisions. **No key copy, paste, duplicate or scale; no markers.** The `edit.duplicate` action exists but acts on layers only | `Timeline.tsx:316,334`; `keys.ts:104`; `shared/shortcuts/actions.ts:6` |
| Inspector | **EXTEND** | Per-property key button, ease menu, four numeric Bézier fields. No curve view | `Inspector.tsx:198-280` |
| Commands (AI-ready shape) | **REUSE** | Named recipes with the layer, tick and a new-ID factory as parameters; the AI Director was meant to call them | `ARCHITECTURE.md` §16.4 |

### Behaviours the prompt asks to be defined

| Question | Today |
|---|---|
| Two keys at one time | `upsertKey` updates the key already at that tick; a key drag that would land on another is refused with a message | `keys.ts:21`, `:104` |
| Invalid values | Non-finite values fall back to the default; **layer** properties clamp to their range; **part** properties are not clamped by the evaluator (`rig.ts:43`); custom Bézier x values outside 0 to 1 fail validation | `evaluate.ts:93`; `project.ts:126` |
| Seek equals play | By design (no history); TE-01 compared 1,000 seeded seeks with sequential evaluation | `animation-engine/README.md` |
| Preview equals export | One evaluator and one renderer; TE-14 measured it in a test harness on macOS | `render-parity/README.md` |

## 5. Documents that disagree with the code

Each is a finding, not yet a register row.

| # | Document says | Code shows |
|---|---|---|
| 1 | ANIMATION_ENGINE §9: the evaluator caches per-layer results by (layer revision, tick) **[A]** | Only a rig-bounds cache exists (`evaluate.ts:121`). Every frame re-evaluates every layer. **Not implemented** |
| 2 | ANIMATION_ENGINE §10: a lint rule bans `Date`, `performance` and `Math.random` in the evaluator **[A]** | `app/scripts/check-imports.mjs` has no such rule, and the project has no ESLint config. The evaluator happens to contain none (a grep of `app/src/shared` for `Math.random` finds nothing), but nothing enforces it. **Not implemented** |
| 3 | The ANIM-03 feature row (`FEATURES.md:65`) lists a motion-path display | Not built: a search of `CanvasView.tsx` for path, spline or handle finds only selection handles. The owner read ANIM-03 AC1 as the easing criterion only and recorded the display as "Not scheduled" (2026-12-16, DEV-161; `MVP_SCOPE.md:80`), so this is a recorded gap, not a defect |
| 4 | Performance targets (PERF-01 to PERF-04) | No benchmark script exists for the app, and no macOS tier is defined (KI-23). The only numbers are Phase 7 readings from test apps; for example 450 frames of a 4-layer scene took 0.80 ms in TE-01, one run, not a benchmark |
| 5 | PROJECT_SCHEMA §15 (line 1133): a feature that passes its gate "fills its collection without a schema version" bump | Contradicts §11 (a schema change raises the version, even an added optional field), BACKUP_ROLLBACK_COMPATIBILITY §6 rule 1 and the `z.never` collections in `project.ts:265`. DEV-141 filled `voices` without a bump. Settled by the owner, not by this plan |
| 6 | Layers nest up to depth 64 (`MAX_TREE_DEPTH`, `projectRules.ts:22`) | The evaluator's walk stops at depth 32 (`evaluate.ts:227`), so a layer at depth 33 to 64 passes validation and is not drawn. **New defect candidate**, found by the architect review and confirmed by reading both lines; not filed in KNOWN_ISSUES and not reproduced |

## 6. Technical limits that matter for Phase 12

- **Strict schema, version 1, no migration.** Any new field or collection is a schema version bump and a migration. The backup before migrating (`project.v<N>.json`) is specified and not built; TC-009 has no test (`BACKUP_ROLLBACK_COMPATIBILITY.md` §5; `TEST_PLAN.md:66`).
- **A key stores a number or an ID only.** There are no vector values, so a 2D position cannot be one key with spatial handles.
- **A key's ease belongs to the segment on its right.** A per-key tangent (Hermite) would need new fields.
- **The rig is capped at 64 parts and the evaluator does not apply rotation limits.** IK needs both to be defined.
- **Frame rates are five integers.** NTSC rates are out of scope unless the owner adds them.
- **No audio clock in the evaluator.** Audio is mixed separately; the M3 report excluded it from the keyframe work.
- **No performance measurement for the app.** Performance claims in Phase 12 need a measurement harness first (POC-12-11).

## 7. Proposed architecture

**Principles (all from the prompt, §4 and §10):** pure evaluator, shared by editor, preview and export; editable data, never flattened video; every edit one undoable recipe; no new dependency unless research justifies it.

**Two ways to add each capability.** The owner's main trade-off is schema impact, so every feature in §8 is given both:

- **(a) Authoring tool that bakes keys.** The tool computes ordinary keys on existing tracks, as presets do (DEC-046). **A tool that saves nothing but keys needs no schema change and no evaluator change, and old builds open the file.** The cost: the tool's intent (for example "this was an arc") is not kept, so changing the arc means running the tool again. **Three things break the "no change" rule even for an (a) tool:** a library the project saves (poses or key sets have no place in v1, because `entities.presets` is `z.never`); a raised limit (a rig over 64 parts is refused on open, `projectRules.ts:127`); and a baked-key count that nears the 10 MiB file cap, so each tool run needs a bound on the keys it writes.
- **(b) Evaluated construct.** The document stores the construct (a path, an IK constraint, a clip reference) and the evaluator computes the result at each tick. The intent stays editable. **It needs a schema version 2, a migration, and a build that can read it.**

**Where each logical responsibility lives** (no new services; the prompt's list is logical):

| Responsibility | Home |
|---|---|
| Curve, path and IK maths | New pure modules in `app/src/shared/evaluator/`, beside `ease.ts` and `rig.ts` |
| Keyframe manager and commands | `app/src/shared/commands/` (the pattern in `keys.ts`) |
| Animation clip and pose library | Document data under `entities` (b), or app-defined like presets (a) |
| Graph editor, path overlay, skeleton editor | `app/src/renderer/features/editor/`, in the SVG overlay that never reaches an export frame (`CanvasView.tsx:2`) |
| Preview and export | Unchanged: the display list stays the contract. Effects and transitions would add fields to `DisplayItem` and nothing else (`ANIMATION_ENGINE.md` §5) |

**Dependencies: none proposed.** Bézier solving exists. Arc-length tables, quadratic and cubic path evaluation and a two-bone IK are short pure TypeScript. Naming a library would need `tech-research` first (maintenance, licence, redistribution), and none was run.

**Schema version 2 plan (only if any (b) option is approved).** Order matters:
1. A project migration framework: bump `schemaVersion`, a pure `migrate(v1) → v2` function, the pre-migration backup, open as unsaved, an old-version fixture test, a newer-file refusal check (the nine steps in `BACKUP_ROLLBACK_COMPATIBILITY.md` §5, §6).
2. Only then the new collections. Candidates: `Layer.path` (spatial handles on position keys), `Rig.bones` or constraints, a collection for saved animation clips (**not** `entities.clips`, which already holds layer spans, `project.ts:161,285`), `entities.poses`, per-key tangents, `Layer.effects`, `Scene.transitionOut`.
3. Each added field is optional, and the migration runs before validation (`PROJECT_SCHEMA.md` §11), so a v1 document becomes a valid v2 document once `schemaVersion` is rewritten. The migration is then mostly a version bump; the risk is in the strictness and in the version-2 file not opening in this build.
4. Every new collection needs bounded counts, finite numbers, cycle checks and `isId` on every ID (§11).

## 8. Proposed Phase 12 scope

Priorities as the prompt defines them (P0 essential, P1 high value, P2 advanced optional, P3 future research). **The labels come from the prompt and from reading the code, not from user feedback** (none exists, §2 row 4), and none is approved. "Schema" shows the impact of option (a) / option (b), where (a) means a tool that saves nothing but keys. "Requirement" names the existing FEATURES row, or "new" when none covers the item; **no P12 row has acceptance criteria yet**, and criteria are needed before a slice is approved.

| ID | Capability | Today | Proposed work | Schema (a / b) | Priority | POC |
|---|---|---|---|---|---|---|
| P12-00 | Schema v2 plumbing: migration, pre-migration backup, fixture test, TC-009 | Missing | Build once, before any (b) option | none / v2 | **P0** if any (b) is approved | none |
| P12-01 | Determinism guard for the evaluator (the missing lint rule, ANIMATION_ENGINE §10) and the per-layer cache decision | Neither exists | Add the rule; measure before caching | none | **P0** | POC-12-11 |
| P12-02 | Keyframe editing: copy, paste, duplicate, scale in time, nudge, snapping to keys (new; supports REQ-07 AC3 only indirectly) | Move and delete only | Recipes in `keys.ts`; clipboard action in the shortcut table | none | **P0** | none |
| P12-03 | More eases: back, bounce, elastic as named curves; shortest-path rotation as an opt-in | Five named eases and custom Bézier | (a) bake as keys, or (b) a new `ease` value, which changes the enum | none / v2 | P1 | POC-12-01 |
| P12-04 | Graph editor: value curve per property, drag Bézier handles, zoom, pan, multi-select (new; ANIM-03 AC1 is the easing criterion and does not require it) | Four number fields | New editor panel writing the existing `ease.bezier` | none | **P1** | POC-12-02 |
| P12-05 | Motion path: draw a path on the canvas, constant speed (ANIM-03 display, "Not scheduled" by the owner on 2026-12-16; this would reverse it) | Two separate tracks | (a) a tool that bakes x and y keys from a path, sampled by arc length; (b) spatial handles stored on position keys | none / v2 | P1 (a), P2 (b) | POC-12-03 |
| P12-06 | Layer parenting beyond groups; pivot editing | Groups only | (a) group wrappers, already possible; (b) a `parentId` on a layer | none / v2 | P2 | POC-12-04 |
| P12-07 | Rig: more parts per rig, rotation limits applied on evaluation, rigging tweaks | 64 parts, refused on open above that (`projectRules.ts:127`); edit-time limits | Raise the cap, and decide on limits. **A raised cap is a format change**; applying limits in the evaluator redraws existing v1 files differently | v2 / v2 | P1 | POC-12-05 |
| P12-08 | Bones as a distinct entity (joint, length) | Parts with pivots | **Recommend not adding.** Parts already are rigid bones with FK. Revisit only if deformable meshes are approved | v2 | P3 | POC-12-05 |
| P12-09 | Two-bone IK for arms and legs (CHAR-08, Deferred; REQ-07 AC4) | None | (a) a tool that solves a target and bakes `part.*.rotation` keys, through `writePartProps` so limits are respected, unwrapping angles between frames; (b) an IK constraint solved at every tick. A baked solve drifts off the target between sparse keys, and per-frame baking grows the file toward the 10 MiB cap | none / v2 | P2 | POC-12-06 |
| P12-10 | Poses: save a rig's part values, apply them as keys | Swap sets of images only | (a) app-defined poses applied as keys; project-saved poses have no place in v1 (`entities.presets` is `z.never`); (b) saved poses as document data | none for app-defined; v2 for saved | P1 | POC-12-07 |
| P12-11 | Animation clips: save a set of keys, apply to another layer or rig, trim, loop, speed | Presets bake keys; nothing saved | (a) app-defined key sets reapplied as keys; (b) saved key sets, or a clip referencing one. Saving needs v2 and a name other than `entities.clips` | none for app-defined; v2 for saved | P1 | POC-12-07 |
| P12-12 | More presets (ANIM-04, transform-based subset) (fade in, scale, rotate, shake, camera zoom and pan, wave, point) | 3 presets | Add to `MOTION_PRESETS` | none | P1 | none |
| P12-13 | Blending of two clips or poses | None | **Recommend deferring.** Needs a deterministic rule for conflicts and, in (b), layered tracks | v2 | P3 | POC-12-08 |
| P12-14 | Camera: keyed pan and zoom already work; add shake (seeded), framing presets, follow a layer | x, y, zoom, roll | Shake and presets; "follow" as baked keys. CAM-03 is Could, so this needs the scope decision | none / v2 | P2 | POC-12-09 |
| P12-15 | Parallax: per-layer depth against the camera | None | Evaluator change: each layer gets a depth factor on the view matrix. Needs `Layer.depth` | v2 | P2 | POC-12-09 |
| P12-16 | Effects: blur, shadow, glow, tint | None; FX-01 is Could | Adds renderer filters and fields on `DisplayItem`. Export parity must be measured | v2 | P2 | POC-12-10 |
| P12-17 | Scene transitions: fade, slide, wipe | None; FX-02 is Could | Needs overlap between scenes, so duration rules change | v2 | P2 | POC-12-10 |
| P12-18 | Timeline: markers, ripple, regions, filter and search tracks | Snapping, split, trim | TIME-07 (markers) is Could. Select per item | none / v2 | P2 | POC-12-11 |
| P12-19 | Inspector: path, pose and clip controls for the above | Ease and numbers | Follows each feature | none | follows | none |
| P12-20 | AI Director commands for the above | Deferred | **BLOCKED.** No model passed TE-04. At most, make each new command a named recipe with a parameter schema, the existing shape, so it is AI-ready later | none | blocked | none |
| P12-21 | Script-to-animation | Out of Phase 12 (the prompt says Phase 13) | Not in scope | none | n/a | none |

**First slice, if the owner wants Phase 12 to start small:** P12-01, P12-02 and P12-04. What each is, honestly:
- **P12-01** (determinism guard, cache decision) supports REQ-07 AC3 (seeking gives the same frame as playing) and the Must baseline. It is the only item that is not new scope, and it has no FEATURES row of its own.
- **P12-02** (key copy and paste) and **P12-04** (graph editor) are **new scope**. They are not among ANIM-03's criteria (easing, clamping, seek independence; `FEATURES.md:195`). They would need FEATURES rows and a tier.
- All three need no schema change and no migration, and they fill the gaps in §5. That makes them the smallest slice, not an approved one.
- P12-05 (a) would reverse the owner's 2026-12-16 reading of the motion-path display, and P12-12 (more presets) maps to ANIM-04's transform-based subset.
- **Tension to resolve:** this plan also recommends "not yet" (Needs approval 1). Both can hold: "not yet" is the timing, and this slice is what to start with once the Phase 11 items are done.

## 9. Research

**Not done.** The prompt asks for research on interpolation, path evaluation, kinematics and libraries. I did not run `tech-research` or any web search, and ran no `technical-researcher` agent. Nothing in §7 and §8 states a library fact. The techniques named (cubic Bézier solving, arc-length parameterization, two-bone analytic IK) are standard; the repository already uses the first (`ease.ts`). Citing sources for the other two is the first task of the POCs that need them. Recommendation: **no library**.

## 10. Proof of concept plan

**What earlier experiments show, and do not show.** TE-01 (evaluator) and TE-14 (preview and export parity) are the only existing evidence, and they are **a hypothesis for production, not proof of it**:
- TE-14 used the TE-03 experiment renderer and scene, not the production code, with frames sent through Playwright as base64, on macOS, one encoder setup, 150 frames (`experiments/render-parity/README.md:10`). Preview and export parity must be run again on the production renderer.
- TE-01 is still IN_PROGRESS: it has no cut-out parts, history or benchmark (`experiments/animation-engine/README.md:19-23`).
- Experiments live in `experiments/` and are not production code (`CLAUDE.md`).

**Rule for every POC:** write the thresholds, the fixture and the sample set in a `THRESHOLDS.md` before the first run, and do not change them after, as TE-14 did. Each POC records objective, hypothesis, fixture, criteria, results and limitations. The values below are **proposed**; a POC that cannot meet a proposed value says so rather than relaxing it afterwards.

| POC | Needed for | Criteria, proposed (to confirm in each POC's THRESHOLDS.md) |
|---|---|---|
| POC-12-11 Measurement harness (first) | P12-01, every budget | A script for scrub time, memory and export time on a named fixture: at least 3 warm-up runs, at least 10 measured runs, and report median, p95 and spread. A budget is set only from its output |
| POC-12-01 Bézier and new eases | P12-03 | Fixed iteration count (the existing 8 and 30 limits). At least 1,000 seeded sample points per curve: each easing is monotone where it claims to be, x(s) error under 1e-7, and the same value on repeated and seeked evaluation (exact equality) |
| POC-12-02 Graph editor | P12-04 | A handle drag writes exactly one undo step; the drawn curve and the evaluator agree to 1e-6 at 100 evenly spaced ticks; undo restores a document equal to the original |
| POC-12-03 Path and constant speed | P12-05 | Arc-length sampling: the distance moved per frame varies by at most 1 % over a 4-second path at 30 fps (value to confirm); endpoints exact; a path baked to keys stays under the key bound |
| POC-12-04 Layer parenting | P12-06 | Cycles refused on open and on edit; for 20 fixed ticks, the child's world matrix equals parent world times child local to 1e-9 |
| POC-12-05 Rig scale | P12-07, P12-08 | A rig at the new part cap evaluates within a budget taken from POC-12-11. A file with a raised cap is refused by a v1 build with a message, not parsed |
| POC-12-06 Two-bone IK | P12-09 | Bone lengths preserved within 1e-6; an unreachable target gives the fully extended pose pointing at it; a target inside the minimum reach gives a defined pose; **joint limits respected**, including the case where a limit makes a reachable target unreachable; identical output on repeated evaluation; end-effector error at in-between frames reported for sparse and per-frame baking |
| POC-12-07 Poses and clips | P12-10, P12-11 | Apply is one undo step; applying twice gives byte-equal keys; compared by key time, value and ease, ignoring generated IDs |
| POC-12-08 Blending | P12-13 | Only if the owner wants it; criteria written first |
| POC-12-09 Camera and parallax | P12-14, P12-15 | Same frame in editor and export at 12 fixed ticks, with TE-14's per-channel tolerance (at most 1) |
| POC-12-10 Effects and transitions parity | P12-16, P12-17 | TE-14's method on the production renderer: at most 1 per channel between window and export window, and at least 35 dB through the encoder (the TE-14 threshold). Pixel-identical is not claimed |

**Regression tests Phase 12 would need, whatever the slice:**
- **Golden evaluation:** display lists for fixed documents and ticks for every existing ease, saved before any change, so old projects draw the same (`evaluator.test.ts` is the home).
- **Undo:** for each new command, apply then undo gives a document equal to the original, in one step; redo reproduces it (the pattern in `history.test.ts`).
- **Persistence:** save and load round trip; the strict schema refuses hostile input (out-of-range numbers, IDs such as `toString`, cycles, counts above the bounds); the 10 MiB cap holds for the largest tool output.
- **Migration (TC-009), if any (b) option is approved:** a v1 fixture migrates to v2; `project.v1.json` exists before the write; the file opens unsaved; a newer-version file is refused; undo history does not cross the migration. No project migration code exists today.
- **Determinism:** seek equals play; a unit test for the new lint rule (P12-01).
- **Parity:** preview against export on the production renderer, which TE-14 did not cover.
- **Baseline gap:** there is no recorded e2e or packaged-smoke run on the current commit (§13), so an e2e failure in Phase 12 could not be told from an old one. Recording one is part of the "not yet" preparation.

## 11. Risks

**Performance.** Not measured. Likely pressure points, from reading the code and not from measuring: re-evaluating every layer on every frame (§5, row 1); Bézier solving for every keyed property; a graph editor redrawing curves while scrubbing; blur and shadow filters on export frames. No claim of speed-up is made.

**Backward compatibility.**
- Existing projects stay valid under any option (a).
- "Existing projects stay valid" holds for tools that save nothing but keys. A raised rig cap, a saved pose or key-set library, and every (b) option change the format (§7).
- Under a format change, a v2 project **does not open in this build**: a higher `schemaVersion` is refused before validation (`projectRules.ts:306`), and the strict objects would reject the new fields anyway. The owner must keep a build that opens v1, and a v1 project opened in the new build is migrated only after a backup.
- Applying rotation limits in the evaluator changes how existing files draw.
- Undo history does not cross a migration.
- Project size cap is 10 MiB (`PROJECT_MAX_BYTES`); baked keys from tools (IK, paths) add keys, so a size limit per tool run is needed.

**Security (for the later review).** Hostile project files are already validated by a strict schema with bounded numbers. New data must keep that: bounded counts (keys per track, points per path, bones per rig), finite numbers, no cycles, and a refusal of IDs such as `toString` (`isId`, `project.ts:22`). Imported presets would be untrusted data. No review was run.

**Scope.** Phase 12 competes with the open Must gaps and the Phase 11 backlog (§2, row 2).

## 12. Milestone plan (proposed)

The prompt's 12.1 to 12.12 order is kept where it stands and changed where a dependency demands it. Each milestone is one harness task set, planned with `task-plan` and approved before it starts.

| Milestone | Content | Depends on | Note |
|---|---|---|---|
| 12.0 | This audit, the owner's scope decision, a DEC entry | none | **You are here** |
| 12.0b | Measurement harness (POC-12-11); determinism guard (P12-01); schema v2 plumbing (P12-00) only if a (b) option is chosen | 12.0 approved | New first step |
| 12.1 | Keyframe tools (P12-02), new eases if chosen (P12-03) | 12.0b | |
| 12.2 | Graph editor (P12-04) | 12.1 | |
| 12.3 | Motion path tool (P12-05 a) | 12.1 | |
| 12.4 | Rig changes and poses (P12-07, P12-10) | 12.1 | "Skeleton" is the existing rig |
| 12.5 | Two-bone IK, if approved (P12-09) | 12.4 | |
| 12.6 | Clips and presets (P12-11, P12-12) | 12.4 | |
| 12.7 to 12.9 | Camera and parallax, effects and transitions, timeline | the owner's decision on Could items | Only if approved |
| 12.10 | AI Director commands | **BLOCKED** | No model; the AI Director is Deferred |
| 12.11 | Performance work, only on measured bottlenecks | 12.0b | |
| 12.12 | Regression, e2e, compatibility, export check, end-to-end project | all above | |

**End-to-end project.** The fixture pack holds 2 cut-out characters (Alex and Mia, 6 part images each), a background, 2 dialogue WAV files and Khmer and Korean lines (`app/scripts/make-fixture-pack.mjs:308-322`). The audio files are tones, not speech. A "How Apache Kafka Works" video would need diagram art that does not exist, and dialogue audio that the local voice engine would have to make; neither was checked. The prompt's list of features for that video (skeletons, parallax, AI commands) is not available without the approvals above. **The video is not promised.**

## 13. What this audit did not do

- No application code, test, schema, dependency or decision log entry was changed.
- Only `product-manager`, `system-architect` and `qa-engineer` reviewed the draft, and they read files only (§14). No `technical-researcher`, `ui-ux-reviewer` or `security-reviewer` was run. The reviewers' file and line claims were spot-checked by me, not all re-verified.
- No web or library research; no measurement of speed or memory.
- No e2e suite, packaged smoke test or type check run today. Phase 11 ran the checks on the same application code. I ran the unit and component tests once (66 files, 926 passed); the QA reviewer could not see that run.
- The 12-of-45 Must count is from 2026-12-16 and was not recomputed.
- KI-24 and the M6 report were not re-read.
- The "Behaviour today" rows come from reading the code, plus the unit tests passing; no animation was played in the running app.
- Not verified by the reviewers: `time.ts:5-14`, `settings.ts:54`, `Timeline.tsx:316,334`, `shortcuts/actions.ts:6` (read by me earlier), `Inspector.tsx:198-280`, and the ANIMATION_ENGINE and CHARACTER_ENGINE section references.

## 14. Review applied (2026-12-20)

`team-review` with three read-only agents. What changed in this draft, by finding:

| Finding | Agent | Change |
|---|---|---|
| The first slice does not serve ANIM-03; the motion-path display is "Not scheduled" | product-manager | §1 item 7, §2 row 10, §5 row 3, §8 first slice |
| Priorities had no reason; no requirement IDs or acceptance criteria | product-manager | §8 intro, requirement notes in rows. **Not fixed:** acceptance criteria are still missing, and are listed under Needs approval |
| Tier moves belong in MVP_SCOPE's change history | product-manager | §1 item 4 |
| "No schema change" was wrong for a raised rig cap, saved poses and key sets, and evaluator-applied limits | system-architect | §7, §8 (P12-07, P12-10, P12-11), §11 |
| Wrong reason a v1 build refuses v2; two citation errors; part values not clamped | system-architect | §4 rows (Persistence, Bones, Rotation limits, Invalid values) |
| Depth 32 against 64 | system-architect | §4 Layer transform, §5 row 6 (new defect candidate) |
| PROJECT_SCHEMA §15 contradicts §11 | system-architect | §5 row 5 |
| `entities.clips` already exists | system-architect | §7 |
| IK baking conditions | system-architect | §8 P12-09, §10 POC-12-06 |
| TE-01 and TE-14 overstated; POC criteria lacked thresholds; no regression list | qa-engineer | §10 rewritten |
| `edit.duplicate` acts on layers only | qa-engineer | §4 Timeline editing |

**Correction (2026-12-20, found while planning slice 1):** P12-04 is partly approved design. `design/docs/INTERACTION_SPEC.md:188` specifies a draggable two-handle graph for a key's ease, which production lacks (four number fields only). Only a value graph across time, with zoom and pan, is new scope. Nudge (P12-02) already exists (Alt+arrows). See [P12_SLICE1_PLAN.md](P12_SLICE1_PLAN.md).

Findings **not** applied, because they need the owner: whether FEATURES gets new rows, whether the motion-path reading is reversed, whether §15 is corrected, and whether a Bone decision entry is written.

## Needs approval

Recommended answers are first.

1. **Does Phase 12 start now?** (a) Not yet: first do the three open Phase 11 items (the dependency audit, one e2e and smoke run, written feature requests), then decide. (b) Start with the first slice in §8, accepting an unmeasured baseline.
2. **Scope.** (a) First slice only: P12-01, P12-02, P12-04. (b) Also P12-05 (a), which reverses your 2026-12-16 reading of the motion-path display, and P12-12. (c) Add rigs and poses (P12-07, P12-10, P12-11); the saved forms need schema v2. (d) Also open Could and Deferred items (FX, CAM-03, IK), recorded in MVP_SCOPE's change history and the FEATURES tier.
3. **New feature rows.** Do key copy and paste (P12-02) and the graph editor (P12-04) become FEATURES rows, and in which tier? Acceptance criteria for any approved slice must be written before work starts.
4. **PROJECT_SCHEMA §15.** Correct it now (it contradicts §11 and the code), or leave it? Recommended: correct it before anything relies on it.
5. **Schema.** (a) No schema change in Phase 12: tools that save only keys, app-defined presets and poses, no raised cap. (b) Approve schema version 2 with migration and backup first (P12-00).
6. **Skeletons.** (a) Keep the cut-out rig as the skeleton and do not add a Bone entity; this departs from the plan in PROJECT_SCHEMA §7.7, so write a PROPOSED decision entry. (b) Approve a Bone entity.
7. **Rig cap (P12-07).** Keep 64, or raise it as a v2 change?
8. **AI Director.** (a) Keep it Deferred; new commands follow the existing recipe shape only. (b) Reopen it as separate work.
9. **Frame rates.** (a) Stay with the five integer rates. (b) Add NTSC rates, which is a schema change.
10. **The depth defect (§5 row 6).** File it in KNOWN_ISSUES as a defect candidate? Not reproduced yet.
11. **Further review.** Run `security-reviewer` and `technical-researcher` once a slice is chosen?
12. **Commit.** This file is uncommitted. Commit and push only on your word.
13. **Demo project.** Is the Kafka video still wanted, and who supplies diagram art and voice?

## Change history

| Date | Change |
|---|---|
| 2026-12-20 | Drafted from the Phase 12 prompt §53 and a read-only audit of `main` at `be944ed`; for the owner's review |
| 2026-12-20 | Revised after `team-review` (product-manager, system-architect, qa-engineer): scope and schema claims corrected, POC section rewritten with thresholds and a regression list, review recorded in §14 |
| 2026-12-20 | Correction after slice-1 planning: the curve graph is approved design (INTERACTION_SPEC §3.5), and nudge already exists (§14) |
