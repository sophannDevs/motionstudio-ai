# Phase 14 · Milestone 14.0: character engine audit and architecture proposal

Written for the project owner, who decides whether Phase 14 starts and with what scope. Audit only: no application code, schema, dependency or decision entry was changed, no model was downloaded, and no model was run.

- **Status:** APPROVED by the owner, 2026-12-23 ("yes, approve all nine, write the 14.A slice plan"), with the recommended answer to each question in §13; no code is approved by this · **Date:** 2026-12-23 · **Source checked:** `main` at `d8d6e97`, with uncommitted Phase 13 closing work from another session in the tree.
- **Brief:** the Phase 14 prompt ("AI Character Generation and Advanced Automatic Rigging"), §72: complete Milestone 14.0 and stop for approval.
- **Readiness:** **NOT READY for the brief as written; READY to plan a small first slice** (§1).
- **IDs:** `P14-xx` are proposal labels. No feature, task or decision ID was created.
- **Agents used:** none.

## 1. Result in brief

1. **You already have a working character rig.** Parts, pivots, parents, rotation limits, expressions and mouths work in preview and export (§3).
2. **The missing step is turning one drawing into parts.** Today you must supply every part as its own transparent PNG. Nothing in the app removes a background, cuts an image or paints a mask.
3. **That step needs no AI model.** You can outline each part and click each joint; the app then computes the rig. It is slower for you than automation, but it works for any art style.
4. **Recommendation:** build that first (14.A), as the brief's own §61 asks. Then test models one at a time, each behind a pass rule written first (14.B onward).
5. **Your Mac limits the AI part.** It has 18 GiB of memory shared by the system and the GPU. The voice model alone was measured at 11.67 GB of GPU memory (TE-05), so an image model cannot be loaded beside it.

**Why not ready for the full brief:**
- Only slice 1 of Phase 13 is built, and DEV-203 still awaits your completion approval.
- There is no AI Director to extend. AI-01 to AI-03 are Deferred.
- There is no project migration, so any change to the project format needs that built first.

## 2. Where the brief and the repository disagree

| The brief assumes | The repository shows | Source |
|---|---|---|
| Phase 10 is complete and releases exist | Release testing has not started; the app is version 0.1.0, for use on your Mac only | CLAUDE.md; `app/package.json` |
| Phase 13's AI Director, capability registry and selective regeneration | Fixed staging rules only; no model, no registry, no partial regeneration | [P13_SLICE1_REPORT.md](../../P13_SLICE1_REPORT.md) §1, §5 |
| A model manager and a resource scheduler | Specified, not built. The only model process is the voice engine | `app/src/main/supervisor/voxcpm.ts`; [MODEL_MANAGEMENT.md](../../04-engines/MODEL_MANAGEMENT.md) |
| Background removal to improve | Never built. The only tested weights have no licence | [MVP_SCOPE.md](../../01-product/MVP_SCOPE.md) `:177` |
| Skeletons, IK and auto-rig in scope | CHAR-08 is Deferred; image generation (AI-04) is Deferred | [FEATURES.md](../../01-product/FEATURES.md) `:57,110` |
| A separate skeleton schema | The part tree is the skeleton; adding bones was advised against | DEC-053 (PROPOSED) |

## 3. What exists today

| Part | Class | Today | Evidence |
|---|---|---|---|
| Part tree and forward kinematics | **REUSE** | Parts turn about pivots and children follow; at most 64 parts | `app/src/shared/evaluator/rig.ts:56` |
| Rigging screen | **EXTEND** | Drag or type pivots; parents, rest pose, limits, draw order; undo. Test rotation is missing | `app/src/renderer/features/characters/RiggingTab.tsx` |
| Rotation limits | **REUSE** | Enforced when editing, not when playing stored keys | `characters.ts`, `clampRotation` |
| Expressions and mouths | **REUSE** | 8 expression and 7 mouth slots; images you supply, swapped by hold keys | `app/src/shared/schema/project.ts` |
| Poses | **EXTEND** | Copy and paste between layers with the same part IDs; nothing is saved | `app/src/shared/commands/poses.ts` |
| Motion presets | **EXTEND** | 12 presets that move the whole layer. "Wave" rocks the whole character; it does not move an arm | `app/src/shared/commands/presets.ts` |
| Staging from a script | **EXTEND** | Moves mouths; uses no poses, expressions or gestures | `app/src/shared/commands/production.ts` |
| Readiness checklist | **EXTEND** | Blockers and warnings, computed and never saved | `app/src/shared/character/readiness.ts` |
| Image import | **REUSE** | PNG, JPEG, WebP, checked by content; size limits; the original is copied | `app/src/main/assets/probe.ts` |
| Saving an image the app made | **NOT IMPLEMENTED** | Only generated voice files can be written | `app/src/main/project/service.ts`, `adoptGenerated` |
| Replacing a part's image | **NOT IMPLEMENTED** | A part edit cannot change the image | `characters.ts`, `PartPatch` |
| Background removal, masks, cutting into parts | **NOT IMPLEMENTED** | Experiment only (TE-06) | [README](../../../experiments/sidecar/README.md) |
| Pose detection, auto-rig, IK, mesh deformation | **NOT IMPLEMENTED** | — | §2 |
| Character packages, versions, a library across projects | **NOT IMPLEMENTED** | Characters live inside one project | `characters.ts` |
| Image generation | **NOT IMPLEMENTED** | — | AI-04 |

### Proposed capability levels

Computed from the character, like readiness, and never saved.

| Level | Means here | Reachable today |
|---|---|---|
| 0 Static | One image | Yes |
| 1 Layered | Two or more parts | Yes, from separate PNGs |
| 2 Rigged | Parents and pivots set | Yes, by hand |
| 3 Expressive | An expression set, or a mouth set with rest and open | Yes, with images you supply |
| 4 Production-ready | Level 3, checked by you with test motions | **No.** It needs a saved approval, which needs a project format change |

## 4. Proposed first slice (14.A): one drawing to a waving, talking character

No AI model, no download, no new dependency and no change to the project format.

```text
One image ─▶ outline each part ─▶ click each joint ─▶ app computes the rig ─▶ test it
 (original kept)  (lasso, erase, restore)                                      │
     MP4 ◀─ wave and talk on the timeline ◀─ save, reopen, reuse ◀─ correct by hand
```

| Step | Proposal |
|---|---|
| Input | A front-facing, full-body image. A transparent PNG works at once; on a plain image you erase the background by hand |
| Cutting | Outline a part with a lasso or polygon, then refine with Erase and Restore brushes |
| Joints | Click the neck, shoulders, elbows, hips and so on. Every joint can be corrected later |
| Gaps behind parts | Neighbouring parts may overlap at a joint. Larger hidden areas are filled with a colour you pick or an image you supply. The app does not guess them |
| Waving | A new gesture that writes ordinary keys on the upper arm and forearm you choose, inside their limits |
| Talking | The drawn mouth is cut out as the "rest" shape and the hole filled with skin colour. An "open" shape is a second image. Movement is approximate, not lip sync |
| Reuse | A character package: a folder with a versioned description and its images |

### Design choices that keep the project format unchanged

- **Masks.** Every part is saved as a PNG on the **same canvas as the source image**, transparent outside the part. The transparency is the mask, so reopening the project keeps it editable, and Restore copies pixels back from the original. The character's existing `imageAssetId` keeps the link to the original.
- **Joint placement.** With a shared canvas, a joint at point P gives `pivot = P`; the rest position is also P, because the parent's origin is the same. I checked the general formula against the rule in `rig.ts` with 1,000 random part chains: 0 placement errors. The production code still needs its own tests.
- **Soft edges.** Cuts between parts are hard, and parts overlap only where the source is fully opaque. Otherwise half-transparent edges would be drawn twice.

**Costs of this choice:**
- **Clicking a part breaks.** The editor and the Rigging screen select by image box (`CanvasView.tsx:383`), and all boxes would be equal. Selection must test transparency instead.
- **Memory.** A 1024 × 2048 part takes about 8.4 MB uncompressed, so ten parts take about 84 MB. I propose capping the working image at 2048 px on its long side.

The alternative, format version 2 with real mask records, is cleaner but first needs a migration. I recommend it only when something requires it (§5).

### Done when (proposed)

1. At rest, the assembled parts match the source image within 1 level per colour channel wherever a part is fully opaque, with no uncovered pixel. Edge pixels are reported separately.
2. The original file is byte-identical afterwards.
3. Each brush stroke, joint move and Apply can be undone. Save and reopen gives the same picture and editable cuts.
4. The character waves an arm and moves its mouth, with the same parts at sampled points in preview and in a real MP4.
5. The package opens in another project with the same picture. A damaged or hostile package is refused with a reason.
6. Existing projects open unchanged, and the existing test suite passes.
7. **You** cut and animate one of your own characters and accept how it looks.

**Test art:** the sample character Alex, flattened to one image. It is the project's own art, and its true parts are known, so errors can be measured. It is easy art, so criterion 7 also needs one real character from you.

## 5. Scope and priorities

S, M, L are relative size, not time. "None" under format means the project file does not change.

| ID | What you get | Today | Model | Format | Main risk | Size | Priority |
|---|---|---|---|---|---|---|---|
| P14-01 | Cut one image into parts, with mask brushes | None | No | None | A new screen that must be easy to use | L | P0 |
| P14-02 | Click joints; the app builds the rig | Typed or dragged per part | No | None | Low | M | P0 |
| P14-03 | Test each joint and pose before use | None | No | None | Low | S | P0 |
| P14-04 | Arm gestures: wave, then point | Whole-layer motion only | No | None | Looks depend on how the arm was drawn | M | P0 |
| P14-05 | Mouth prepared from the drawing | Images you supply | No | None | The skin fill shows on shaded art | S | P0 |
| P14-06 | Reusable character package | None | No | None; its own file format | Untrusted files | M | P0 |
| P14-07 | Automatic background removal (CHAR-05) | None | Yes | None | Quality on cartoons unknown | M | P1 |
| P14-08 | Poses and expressions in script staging | Mouths only | No | None | Low | M | P1 |
| P14-09 | Suggested part outlines | None | Yes | None | The model does not know body parts | L | P1 |
| P14-10 | Saved poses, character versions, saved approval | None | No | **Version 2** | Needs project migration | L | P1 |
| P14-11 | Suggested joints | None | Yes | None | Weak on drawn figures | L | P2 |
| P14-12 | Create a character from text or a reference | None | Yes | Version 2 to record how it was made | Memory, consistency, licence | L | P2 |
| P14-13 | Hands and feet that reach a target (IK) | None | No | None if saved as keys | Unnatural elbows | M | P2 |
| P14-14 | Motion moved between different characters | Same part IDs only | No | Version 2 for part roles | Different proportions | L | P2 |
| P14-15 | Automatic layers with hidden areas filled | None | Yes | None | Not shown to run on a Mac | L | P3 |
| P14-16 | Bending meshes | None | No | Version 2 | A new rendering path | L | P3 |

**AI Director requests** (brief §49, §50) wait until a model passes the Phase 13 retest. P14-08 gives the fixed rules the same abilities first.

## 6. Architecture

- **Pure geometry and rig building** go in `app/src/shared`: joints to pivots, mask to bounds, gesture keys. They extend the existing commands, so undo works as it does now.
- **Pixels** are cut in the app window with the browser's own canvas. No image library is needed.
- **Writing files** stays in the main process. It re-checks every image, names the file itself and registers it as an asset. Unregistered files are deleted when a project closes (`purgeOnClose`), so an unapplied cut is lost unless it is kept in the recovery data. The slice plan must settle this.
- **New IPC channels, for your approval:** one to save an image the app made, and two to export and import a package. The slice plan will name them exactly.
- **Models later** run in a separate local process like the voice engine, one at a time, offline, with a pinned list of files and checksums.
- **Package format:** a plain folder, not a zip. That avoids zip attacks and a new dependency. Importing gives every item a new ID, as adding the sample cast already does.

**Editing history:** I propose undo for brush strokes inside the cutting tool while it is open, then one project undo step for Apply. [CHARACTER_ENGINE.md](../../04-engines/CHARACTER_ENGINE.md) Q-03 left this to you.

## 7. Model candidates

Read on 2026-12-23 from each project's own page. Sizes are the files needed, not whole repositories. **Nothing here was tested on this project.** A licence label does not settle the rights to the training data.

| Use | Candidate | Licence shown | Download | Assessment |
|---|---|---|---|---|
| Background | [BiRefNet lite, ONNX](https://huggingface.co/onnx-community/BiRefNet_lite-ONNX) | MIT | 224 MB (115 MB in half precision) | **Test first.** Should fit the TE-06 process; whether it runs there is NOT VERIFIED |
| Background | [anime-seg IS-Net, ONNX](https://huggingface.co/skytnt/anime-seg) | Apache-2.0 | 176 MB | **Test beside it.** Made for anime art |
| Background | [RMBG-2.0](https://huggingface.co/briaai/RMBG-2.0) | Its own licence | — | **Excluded:** non-commercial ([TECH_STACK.md](../../03-architecture/TECH_STACK.md) §6.3). It is also rembg's default |
| Outlines | [SAM 2.1 tiny or small](https://huggingface.co/facebook/sam2.1-hiera-small) | Apache-2.0 | 156 or 184 MB | Later. Cuts where you click; it does not name body parts. Needs PyTorch or a conversion |
| Outlines | [SAM 3](https://huggingface.co/facebook/sam3) | Its own licence; access on request | 3.4 GB | Hold |
| Joints | [Animated Drawings](https://github.com/facebookresearch/AnimatedDrawings) | MIT, weights included | 702 MB | Trained on drawings, but **archived** in 2025 and needs a server stack |
| Joints | [DWPose](https://huggingface.co/yzd-v/DWPose), [MediaPipe](https://github.com/google-ai-edge/mediapipe) | Apache-2.0 | DWPose about 407 MB plus a 217 MB detector | Accuracy on cartoons NOT VERIFIED |
| Create | [FLUX.2 klein 4B, 4-bit for Mac](https://huggingface.co/Runpod/FLUX.2-klein-4B-mflux-4bit) | Apache-2.0 | 4.6 GB | **Best first candidate.** Text and reference images in one model. Its peak memory here is unknown |
| Create | [Z-Image-Turbo](https://huggingface.co/Tongyi-MAI/Z-Image-Turbo) | Apache-2.0 | 32.9 GB before reduction | Second candidate |
| Create | FLUX.2 klein 9B, SDXL Turbo, [FLUX 3 Image Klein](https://github.com/mflux-community/mflux/blob/main/src/mflux/models/flux3/README.md) | Non-commercial or restricted | — | **Excluded** |
| Create | [SDXL](https://huggingface.co/stabilityai/stable-diffusion-xl-base-1.0) with [IP-Adapter](https://huggingface.co/h94/IP-Adapter) and [ControlNet](https://huggingface.co/xinsir/controlnet-openpose-sdxl-1.0) | OpenRAIL++ (use limits); Apache-2.0 | 6.9 GB, plus about 2.5 to 7.2 GB of add-ons | Only if FLUX.2 cannot hold a pose. Several models to manage |
| Layers | [See-through](https://github.com/shitagaki-lab/see-through) | Code Apache-2.0; weights OpenRAIL++ and Apache-2.0 | About 7.0 GB (reduced version) | **Closest to the full wish:** up to 23 layers with hidden areas filled. Its setup guide covers NVIDIA and AMD only; Mac is NOT VERIFIED |

- **ComfyUI** is GPL-3.0 and a second application to run. I do not recommend it inside the app.
- **Memory warning.** For FLUX 3, mflux reports a 5.0 GB file peaking at 18.5 GB when reduced to 4 bits (an earlier version, on another Mac). File size does not predict memory use, so FLUX.2 must be measured here first.
- **Pose models on drawings.** Search summaries of the [Animated Drawings paper](https://arxiv.org/abs/2303.12741) say that photo-trained models do poorly on drawn figures. I did not read the paper, so treat this as a lead.

## 8. Hardware and downloads

| Item | Value | Basis |
|---|---|---|
| Machine | Apple M3 Pro, 11 CPU and 14 GPU cores, 18 GiB shared memory, macOS 27.0.1 | Read 2026-12-23 |
| Free disk | 77 GiB | Read 2026-12-23 |
| Voice model | 11.67 GB of GPU memory | TE-05 |
| Older background models | 187 to 430 ms per 1024 × 768 image on the CPU | TE-06 |
| Image generation speed and memory | Unknown here | Not measured |

- **14.A downloads nothing.**
- **14.B** needs about 400 MB for both background models. The TE-06 Python environment is still on this Mac; I did not check that it runs.
- **Image generation** needs about 4.6 GB plus a new Python environment.

## 9. Experiments

Pass rules are proposals. The final ones are written before each run.

| Brief ID | Question | When | Proposed pass rule |
|---|---|---|---|
| POC-14-10, 11, 15 | Manual rig correction, forward kinematics, package | Inside 14.A | §4 criteria |
| POC-14-04 | Do the background models work on your art? | 14.B | You rate at least 80 % of 20 images acceptable (the existing CHAR-05 rule) |
| POC-14-05 | Do suggested outlines save work? | 14.C | Fewer corrections than cutting by hand on 5 characters |
| POC-14-07, 08, 09 | Are joints found on cartoons? | 14.C | On 20 drawings, at least 80 % of joints within 5 % of body height; reported per style |
| POC-14-17 | Can FLUX.2 run here without swapping or failure, after voice is stopped? | Start of 14.D | 10 runs in a row, with peak memory recorded |
| POC-14-01, 02, 03 | Is generated art full-body, cuttable and consistent? | 14.D | You accept at least 6 of 10; the same character recognised in 4 of 5 new images |
| POC-14-06 | Can hidden areas be filled? | After 14.D | You accept the result; filled areas are marked |
| POC-14-12, 13 | Generated expressions and mouths | After 14.D | Aligned, and accepted by you |
| POC-14-11 (IK), 14, 16 | IK, motion transfer, AI Director | Not scheduled | Written when approved |

**Evaluation art:** 20 images you own or have the rights to, covering the styles you actually use. Front-facing full-body characters are the supported class; side views, chibi and crossed limbs count as experimental.

## 10. Risks

| Risk | Control proposed |
|---|---|
| **Security:** a hostile image or package | Check content, not file names; cap image size, file count and total size; refuse paths outside the folder, links and unknown fields. SVG stays unsupported |
| **Security:** a model file that runs code | Prefer ONNX or safetensors; no pickled checkpoints (`.pt`, `.pth`, `.ckpt`, `.mar`) without a separate review |
| **Privacy:** art or prompts leaving the Mac | Local processes, offline mode, no cloud fallback |
| **Licence:** art you do not own | A package records where its art came from; real people's likenesses are out of scope |
| **Licence:** training-data rights are unclear | Acceptable to evaluate on your own Mac; review again before any release |
| **Compatibility:** older projects | No format change in 14.A; opening existing projects is a test |
| **Quality:** cut-out limbs look stiff or show gaps | Overlap at joints; tell you early when art is unsuitable |
| **Effort:** cutting by hand is tedious | Record how long your first real character takes; that number decides whether 14.C is worth building |

## 11. Milestones

| Step | Contents | Brief milestones | Stops for you |
|---|---|---|---|
| 14.0 | This document | 14.0 | Yes |
| 14.A | P14-01 to P14-06, on one existing drawing, to a real MP4 | 14.1, 14.3, 14.4, 14.6, 14.11 (parts of each) | Slice plan and screen proposal; each task; the result |
| 14.B | P14-07 if it passes; P14-08 | 14.2, 14.13 (part) | Download; pass rule; result |
| 14.C | Suggested outlines and joints, if 14.A shows they are worth it | 14.3, 14.5 | Download; pass rule; result |
| 14.D | Image generation, memory test first | 14.7 to 14.9 | Download; pass rule; result |
| Later | Format version 2, IK, motion transfer, wizard, Alex and Mia demonstration | 14.8, 14.10, 14.12 to 14.14 | Each |

The brief's final report, `CHARACTER_ENGINE_READINESS_REPORT.md`, is written after the last approved milestone. No release is planned, so the brief's §68 does not apply.

## 12. Verified and not verified

- **Read:** the brief, CHARACTER_ENGINE, the M6 and Phase 13 slice 1 reports, P13_M0_PLAN, DEC-045, DEC-053, DEC-054, the TE-06 README, and the character, pose, staging, schema and rig code. **Read in part:** FEATURES, MVP_SCOPE, TECH_STACK, LICENSES, the project service and the editor canvas. The brief's full reading list was not read.
- **Not run:** the app, its tests, type checks or any model. Another session was running the end-to-end tests at the time. The Phase 13 report records 1454 unit and component tests passing at `d8d6e97`; its end-to-end result line was still blank.
- **Not checked:** training-data rights, whether the ONNX models load in the existing environment, and every quality claim made by a model's authors.

## 13. Needs your approval

| # | Question | Recommendation |
|---|---|---|
| 1 | Close Phase 13 slice 1 (DEV-203) before any Phase 14 code? | Yes |
| 2 | Start Phase 14 with 14.A only: cut by hand, no AI model? | Yes |
| 3 | Keep the project format unchanged in 14.A, with each part saved on the source image's canvas? | Yes |
| 4 | Include the character package in 14.A, as a plain folder? | Yes |
| 5 | Add the three IPC channels described in §6? | Yes, in principle; named exactly in the slice plan |
| 6 | Brush undo inside the tool, and one project undo step for Apply? | Yes |
| 7 | Which real character will you supply? It should be front-facing, full-body, arms away from the body, and yours to use | One image, plus an open-mouth version if you have one |
| 8 | Prepare the 20-image set for 14.B? | Yes, while 14.A is being built |
| 9 | Keep CHAR-08 (IK, auto-rig) and AI-04 (image generation) Deferred until their tests pass? | Yes |

After approval, the next output is the 14.A slice plan and a screen proposal, both before any code. The approved design has the Erase and Restore brushes. A search of the design documents for a lasso or polygon tool found nothing.

---

## Change history

| Date | Change |
|---|---|
| 2026-12-23 | Created: Milestone 14.0 audit and proposal (draft for the owner) |
| 2026-12-23 | Owner approved all nine questions in §13. Slice plan and screen proposal written: [P14_SLICE1_PLAN.md](P14_SLICE1_PLAN.md), [P14_CUT_OUT_UI_PROPOSAL.md](P14_CUT_OUT_UI_PROPOSAL.md) |
