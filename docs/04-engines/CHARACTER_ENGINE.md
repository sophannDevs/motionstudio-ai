# Character engine (proposed)

The proposed rules for characters in the MVP:
- the three kinds, Static, Cut-out and Voice only (§2);
- how a cut-out rig is evaluated: parts, pivots, parenting, draw order and rotation limits (§3);
- swap sets for expressions, mouths and poses (§4);
- lip sync from a voice take, including the 9-to-7 mouth-shape mapping, offset and smoothing (§5);
- background removal and the mask editor (§6), readiness (§7) and adding a character to a scene (§8).

Everything here is **PROPOSED**. Cut-out replaces Rigged in the MVP (DD-01); skeletal rigs, IK and auto-rig are Deferred (CHAR-08; owner decision 3).

- **Status:** PROPOSED · **Responsible role:** System Architect · **Approver:** project owner · **Date:** 2026-12-11
- **Related:** [PROJECT_SCHEMA.md](../03-architecture/PROJECT_SCHEMA.md) §7.5–§7.7, §7.16 · [ANIMATION_ENGINE.md](ANIMATION_ENGINE.md) §3 · [AUDIO_ENGINE.md](AUDIO_ENGINE.md) · [API_SPEC.md](../03-architecture/API_SPEC.md) §3, §4.3
- **Sources:** the design's Character Studio and lip-sync editor, `design/docs/INTERACTION_SPEC.md:235-302` and `:395-405` (cited as IS); features CHAR-01 to CHAR-08, LIP-01 and LIP-02 in [FEATURES.md](../01-product/FEATURES.md); the Rhubarb Lip Sync README (RL-01, §10). Nothing here has been implemented or tested. **[A]** marks an assumption.

## 1. Scope and readers

For the developers of the character module (ARC-12), the lip-sync service (ARC-23) and Character Studio, and for the tester of CHAR and LIP criteria.

## 2. Character kinds

| Kind (shown as) | Made of | Animated by | Lip sync |
|---|---|---|---|
| `static` (Static) | One image asset | The layer's transform keys | No |
| `cutout` (Cut-out, DD-01) | Part images in a hierarchy (§3) and swap sets (§4) | Layer keys, part keys **[A]**, swap keys | Yes, through its mouth swap set |
| `voiceOnly` (Voice only) | Nothing visible: a narrator | — | No; it can speak (VOICE-01) |

- **Sprite poses** (CHAR-04, Should) are a `pose` swap set on a cut-out character with one part, so they need no separate kind (PROJECT_SCHEMA §7.5).
- **Converting** Static to Cut-out makes the image the root part; it is one command with undo. The prototype's "Make rigged" ran a simulated auto-rig with no undo (IS:250); auto-rig is Deferred.
- **Users supply the part images** (PQ-07). Automatic rigs from a single image are not assumed possible ([PRODUCT_VISION.md](../01-product/PRODUCT_VISION.md) §9).

## 3. Cut-out rig evaluation

A rig is a tree of parts with a separate draw order (PROJECT_SCHEMA §7.6).

**Part transform.** For a part with pivot (px, py) in its image, rest pose (x, y, rotation, scaleX, scaleY) relative to its parent, and animated offsets (§3.1):

```text
local(part) = T(x, y) · R(rotation) · S(scaleX, scaleY) · T(−px, −py)
world(part) = world(parent) · local(part)        // the root's parent is the character layer
```

This is the layer rule of [ANIMATION_ENGINE.md](ANIMATION_ENGINE.md) §3.2 with the pivot in image pixels instead of a fractional anchor. Rotating a parent rotates its children about the parent's pivot, at any frame (CHAR-02 criterion 2).

**Moving a pivot (DEV-210, built).** Moving a part's pivot in Rigging does not move the picture at rest. The rest position moves with it: `rest' = rest + R · S · (pivot' − pivot)`. This holds for every character. Keys on the part then turn it about the new pivot.

**Parts cut from one drawing (DEV-210, built).** Each part is an image of the drawing's size, transparent outside the part. On an unposed rig a joint clicked at P is `pivot = P` and `rest = P`. In general, `cutParts` (`app/src/shared/commands/cutout.ts`) keeps every part's rest matrix and works out the new local pose from it. It refuses a loop, a parent under which the part would need a slant, and a re-cut image of another size (except the first framing, while the character has one part). The Parent field in Rigging uses `reparentPart` instead, which keeps the stored rest pose, so there a part can move (DEC-045).

**Selecting a part (DEV-210, built).** Because such images overlap completely, the editor and Rigging select the front-most part with a visible pixel under the pointer (alpha 8 of 255 or more **[A]**). The outline, the turn handle and the rotation wedge follow the visible area. While an image is loading or cannot be read, its box is used.

**The Cut out tab (DEV-211, accepted 2026-12-23).** It makes those parts by hand, with no AI model (DD-33; `app/src/renderer/features/characters/cutout/`).
- **Pixels** (`app/src/shared/character/cutWork.ts`): an outline moves whole pixels from the selected part to a new one, so the parts on top of each other are the drawing again. Sizes and colours come from the decoded image, not from the asset record (KI-42).
- **Overlap at a joint:** at Apply, and while trying a pose, a disc of opaque pixels around the joint is copied between a part and its parent. It copies only what is already visible there, and nothing to in front of a part it cannot read (a mouth set, for example), so the picture at rest does not change. After Apply the disc is part of the pixels (KI-44).
- **History:** the tool has its own. While the tab is open, Undo and Redo, from the keys and the header, act on the tool. With nothing of its own to undo they reach the tool's last Apply, and no older project step.
- **Apply** checks the plan, saves the changed images one after another (IPC-26), checks that the character has not changed meanwhile, and then makes one project undo step. If a save fails, the project is unchanged; files already saved go when the project closes.
- **The frame** can change until something is cut. After that, framing again starts the cuts over, and after the first Apply the frame is fixed.
- **Try a pose** draws with the shared evaluator's matrices and writes nothing.

### 3.1 Animating parts

The schema keys properties per layer (`Layer.anim`, PROJECT_SCHEMA §7.11), not per part. To animate an arm, the proposal extends the property path with the part: `part.<partId>.rotation`, `part.<partId>.x` and so on, evaluated like any other key track ([ANIMATION_ENGINE.md](ANIMATION_ENGINE.md) §4) and added to the part's rest pose.

This is a **schema addition**: `PropPath` in PROJECT_SCHEMA §7.8 lists only layer properties and `swap.*`. It needs the owner's approval and a PROJECT_SCHEMA change before implementation (Q-01 in §9).

**Gestures (DEV-212, accepted).** Wave, Point and Talk are ordinary keys, written from the playhead by one command (`app/src/shared/commands/gestures.ts`), so the schema and the evaluator are unchanged.
- **Direction** comes from geometry, not from part names: the joint, and the centre of what can be seen of the arm. The joint's side of the body is "outward", and an arm drawn already raised turns only as far as it still needs. A part that turns about its own centre is taken as hanging down.
- **Arm and forearm:** a one-piece arm rises and swings. With a forearm, the upper arm goes level and the forearm swings. Point raises the arm and holds.
- **Limits:** a swing that would pass a rotation limit moves inside it and keeps its size; it gets smaller only if the limits are narrower than it. The message names the parts held.
- **Keys:** the arm starts from, and returns to, the pose it shows at the playhead. Keys of the same properties inside the gesture's time are replaced and those outside are kept, so a shorter gesture added over a longer one leaves the later keys of the longer one.
- **Angles and times** are in `GESTURE_RULES` **[A]**.

### 3.2 Bounds, draw order, limits

- **Draw order** is `rig.drawOrder`, back to front, independent of the hierarchy: an arm can hang from the torso and be drawn behind it.
- **Bounds:** the character layer's content box ([ANIMATION_ENGINE.md](ANIMATION_ENGINE.md) §3.2) is the union of the parts' boxes at rest, computed once per rig change. The anchor is relative to that box.
- **Rotation limits** (CHAR-02 criterion 3) restrict **editing**: a canvas drag or a typed value outside [min, max] is clamped with a message. Keys already stored are evaluated as stored, so the evaluator stays simple and an imported key is never silently changed **[A]**.
- **Re-parenting** is an undoable command and is refused if it would create a cycle (INTERACTION_SPEC §4; the prototype had no undo, IS:276).

## 4. Swap sets

A swap set is a list of images for one slot: `expression`, `mouth`, `pose` or `custom` (PROJECT_SCHEMA §7.6).

- A part that shows a swap set draws the **variant chosen by the key track `swap.<swapSetId>`**, a discrete property: hold keys only, so the image changes at exactly that frame (CHAR-03 criterion 1).
- Without keys, the set's `defaultVariantId` is shown.
- A variant's `offset` shifts it inside the part, so mouths of different sizes stay in place.
- **Expressions:** the design's 8 (`neutral … wink`; PROJECT_SCHEMA §7.6). Intensity sliders belonged to the face rig, which is Deferred.
- **Mouths:** the design's 7 shapes, `rest, AI, E, O, U, MBP, FV` (MD:147). A missing image for a shape falls back to `rest` at evaluation, and readiness warns (§7). The prototype had no runtime fallback (IS:283).
- **Preview and export** draw the same variant at the same frame (CHAR-03 criterion 2), because both use the one evaluator.

**A mouth set from the drawing (DEV-212, accepted).** On the Expressions tab, a part cut as the mouth becomes the `rest` shape, and an open shape (a simple built-in one, or a chosen image) is placed where it was and saved as an image of the same size (IPC-26). The open variant has `mouthShape` `AI`, so script staging and the Talk gesture use it as they are. It is one undo step. While the part shows the set, the Cut out tab does not change its pixels.

**Sets from separate pictures (ASSET-06, DEV-241, not yet approved).** "Sort into a character" in the Library makes or fills a character from many pictures in one undo step. The rules are in `app/src/shared/commands/sortPictures.ts`, which uses the existing character commands; the project format does not change.
- **A new expression or mouth set** gets a part of its own ("Face", "Mouth") that hangs from the head, or from the part the user chooses. A new face goes behind a mouth the character has. `neutral` and `rest` are the set's default when they are among the pictures.
- **A new pose set** takes over a part, the body unless the user chooses another. The part's own picture stays the default.
- **Replacing a picture of a set** changes its image and keeps its ID, so the keys of `swap.<swapSetId>` keep working. The same is true for "Edit…" on the Expressions tab.
- **Names are only suggested** from file names, by a short English word list **[A]** (`app/src/shared/text/pictureNames.ts`).

### 4.1 Mouths that follow loudness (LIP-03, DEV-221)

This is **not lip sync**: it knows when a voice sounds, not which sound it makes, and it does not satisfy LIP-01. The rule is `mouthChanges` in `app/src/shared/audio/mouth.ts`; the reasons are in DEC-057.

- **Input:** a recording's waveform data and the part of it a clip plays. Clip gain, fades, mute and solo are ignored.
- **Loudness of a frame:** the largest sample in the waveform slices that lie wholly inside the frame. A slice that crosses into another frame counts for neither, so sound never shows early or late by more than a frame.
- **Sound** is louder than 1% of full scale and than 8% of the clip's loud reference (the 95th percentile of its frames above 1%).
- **While sound lasts,** the mouth opens for 0.2 s at most, or until a dip: a frame below 60% of the loudest frame within 0.1 s before it and of the loudest within 0.1 s after it. It then stays shut for the shortest shape (2 frames, or about 0.067 s if longer), and opens again only if that much sound remains.
- **In silence,** and on the clip's last frame, it is shut. Clicks and gaps under the shortest shape are not shown as silence or sound of their own.
- **Result:** ordinary hold keys on `swap.<mouthSetId>`, which can be edited by hand.
- **Used by** script staging in AI Studio. The recordings are read before the review, and Apply uses the same ones. With Mouth movement on, a recording that cannot be read stops the build and is named. The Talk gesture has no sound and keeps its fixed pattern.
- **On one clip in the editor (DEV-222):** the audio panel's Mouth section writes the keys on a chosen character layer, as one undo step. It offers the speaker first when the clip is a script line's voice. It replaces the layer's mouth keys from the clip's start up to, but not including, its end, and keeps the others. The keys do not follow the clip when it is moved, trimmed or generated again; the panel says to run it again. That does not remove old keys outside the clip's new time; they are deleted by hand.
- **Limits:** noise or music inside a recording keeps the mouth moving; the values are assumptions **[A]**, tuned by measuring ten local recordings, not by judging how they look.

## 5. Lip sync (LIP-01, LIP-02; Should)

### 5.1 Generating cues

1. The user runs Auto lip sync on an approved take. The lip-sync service runs Rhubarb on the take's WAV through the process supervisor ([API_SPEC.md](../03-architecture/API_SPEC.md) §4.3). Rhubarb accepts WAV and Ogg Vorbis input (RL-01).
2. **Recogniser:** `pocketSphinx` for English lines, `phonetic` for Khmer and Korean. Rhubarb's PocketSphinx recogniser is English only, and its phonetic recogniser is language-independent but "less precise" (RL-01; [TECH_STACK.md](../03-architecture/TECH_STACK.md) §6.5).
3. **Dialogue text** is passed with Rhubarb's dialog-file option, which makes recognition favour the words in the file (RL-01). The text is written to the job's staging folder and deleted afterwards.
4. Output in Rhubarb's JSON format (RL-01); main validates it before use. The exact JSON fields are fixed in TE-13.
5. The cues are mapped (§5.2), smoothed (§5.3), saved on the take as `mouthCues` (PROJECT_SCHEMA §7.16), and written as hold keys on the speaking layer's `swap.<mouthSetId>` track over the clip's span. The document changes in this step are one command.

### 5.2 The 9-to-7 mapping

Rhubarb produces six basic shapes, A to F, and three extended shapes, G, H and X; all three extended shapes are on by default (RL-01). The design has 7 mouth images. Proposed mapping, using Rhubarb's own descriptions:

| Rhubarb | Rhubarb's description (RL-01, paraphrased) | Design shape |
|---|---|---|
| X | Idle, rest position for pauses | `rest` |
| A | Closed mouth for P, B, M | `MBP` |
| B | Slightly open, clenched teeth; most consonants and EE | `E` |
| C | Open mouth; EH and AE | `E` |
| D | Wide open; AA as in "father" | `AI` |
| E | Slightly rounded; AO and ER | `O` |
| F | Puckered lips; UW, OW, W | `U` |
| G | Upper teeth on lower lip; F and V | `FV` |
| H | Long L sounds, tongue behind the upper teeth | `AI` |

- C and H are the judgement calls. TE-13 compares this mapping with hand-labelled cues and may move them (LIP-01 criterion 2; RA-16).
- The mapping is a table in `src/shared`, so a character can override it later (Could).

### 5.3 Offset, smoothing and edits

- **Global offset:** ±200 ms, applied when cues are written as keys (IS:400). Stored per take **[A]**; the schema's take has no field for it yet, so it is added with Q-01's schema change.
- **Smoothing** 0–100 (IS:400): cues shorter than a threshold that grows with the setting are merged into their longer neighbour, never below one frame **[A]**.
- **Blink** every 2–8 s (IS:400) needs an eyes swap set and is Could.
- **Editing** (LIP-02): mouth keys are ordinary hold keys, so they move, change and delete with undo, and show on the timeline. Edited cues are marked `mouthCuesEdited` and are **kept** until a new take replaces them; the prototype discarded edits silently (IS:401). A new take asks before it replaces edited cues.

## 6. Background removal and the mask editor (CHAR-05; Should)

- **The job:** a `vision.removeBackground` task through the vision sidecar ([API_SPEC.md](../03-architecture/API_SPEC.md) §3.5), with progress, cancel and the real error (CHAR-05 criteria 2 and 3). The model follows the tier: an ONNX model on the CPU on the minimum tier, BiRefNet on CUDA on the recommended tier ([TECH_STACK.md](../03-architecture/TECH_STACK.md) §10). Non-commercial models (BRIA RMBG) are never offered (§6.3 there).
- **Non-destructive:** the original image asset is kept. The result is a **mask** (a greyscale PNG at the image size) plus a rendered transparent PNG, saved as new assets with `origin: generated` and an AI record. Re-running or editing the mask regenerates the PNG; the original is never overwritten ([ASSET_ENGINE.md](ASSET_ENGINE.md) §5).
- **The mask editor:** Erase and Restore brushes on the raster mask, sizes 4–80 px (IS:263), edge refine, feather and threshold (IS:266). Strokes are applied to the mask; the prototype's 24-stroke limit (IS:264) goes away.
- **Undo inside the editor** is local while it is open (a stroke stack). **Apply & save** commits the new mask and PNG to the project as one command in the project history (REQ-01) **[A]**. Leaving with unsaved strokes triggers the leave guard (INTERACTION_SPEC §12).
- **Low quality:** the sidecar reports a confidence; below a threshold set in TE-06 the user is asked before saving (IS:269).

## 7. Readiness (CHAR-06)

Readiness is derived, never saved (PROJECT_SCHEMA §8). The design's checklist (IS:289-295) is redefined for the MVP kinds:

| Step | Static | Cut-out | Blocking when | Warning when |
|---|---|---|---|---|
| Image or parts | ✓ | ✓ | No image (static); no parts, or a part with no image and no swap set (cut-out) | Any part image is a placeholder |
| Background removed | Optional | Optional | Never | An image is not transparent **[A]** |
| Pivots and parenting | — | ✓ | Never | Every part still has its pivot at 0, 0 |
| Expressions | — | Optional | Never | An expression set exists with fewer than 8 variants |
| Voice and mouths | Optional | Optional | Never | A voice is set but the mouth set has fewer than 7 shapes |

"Add to scene" is allowed when nothing blocks, and explains any blocker (CHAR-06 criterion 2). The prototype did not gate it at all (IS:297).

## 8. Adding a character to a scene (CHAR-07)

One command creates a `character` layer above the selected layer, a clip covering the scene at the playhead (not a fixed scene, INTERACTION_SPEC §12), and places the anchor at the stage centre. It appears on the canvas and the timeline (CHAR-07 criterion 1).

### 8.1 Character package (CHAR-13, DEV-213)

One character saved as a folder, to use in another project.

```
Name.mscharacter/
  character.json    format "motionstudio.character", version 1
  images/           001.png, 002.jpg, …
```

- **Contains:** name, description, speaker colour, parts, joints, limits, expression, mouth and pose sets, their images, and an optional note on source and rights. It holds no voice, take, animation or path.
- **Image entries** carry the file name, size and SHA-256. The character refers to images by the IDs in this list.
- **Export** is offered on the character's Overview (voice-only characters have none). It asks for a location and creates the folder there; an existing one is never overwritten.
- **Import** is at the top of the character list. Every item gets a new ID and a taken name gets a number, so importing twice gives two independent characters. It is one undo step.
- **The note** is shown after import. The project format has no place for it, so the project does not keep it.
- **Refusals and limits:** [SECURITY.md](../06-quality/SECURITY.md) §5.

Code: `app/src/shared/schema/characterPackage.ts` (format and checks), `app/src/main/project/characterPackage.ts` (folder reader). Since DEV-230, what a character shares with a template is in `package.ts` and `packageFolder.ts` beside them; the format, checks and messages did not change.

## 9. Open questions

| ID | Question | Options | Decided by |
|---|---|---|---|
| Q-01 | Part keys (§3.1) and the per-take lip-sync offset (§5.3) need schema fields | Add `part.<id>.<prop>` paths and `Take.lipSync`; or animate parts only through swap sets in the MVP | Owner; then a PROJECT_SCHEMA change |
| Q-02 | Mapping of Rhubarb C and H | As proposed, or change after TE-13 | TE-13 |
| Q-03 | Where the cutout editor's history lives | Local stack, one project command on Apply (proposed); or every stroke in the project history | Owner |

## 10. Sources

| ID | Source | Accessed | Used for |
|---|---|---|---|
| RL-01 | Rhubarb Lip Sync README, https://github.com/DanielSWolf/rhubarb-lip-sync | 2026-12-11 | Mouth shapes A–H and X and which are extended; recognisers; dialog file; JSON and other output formats; WAV and Ogg input. Release 1.14.0 and its licence are recorded in [TECH_STACK.md](../03-architecture/TECH_STACK.md) §6.5 |

## Phase 8 note (2026-12-12)

Q-01 answered for keys: `part.<partId>.<x|y|rotation|scaleX|scaleY>` is in PROJECT_SCHEMA §7.8 (DEC-034). `Take.lipSync` waits for LIP-01's gate. Lip sync is absent in the MVP; mouth shapes are keyed by hand through `swap.*`. Part animation is checked by DEV-032 before MS-06.

---

## Change history

| Date | Change |
|---|---|
| 2026-12-11 | Placeholder created in Phase 5 (owner-approved) |
| 2026-12-11 | Written in Phase 5, Stage F: character kinds, cut-out rig evaluation (§3), swap sets, lip sync with the 9-to-7 mapping, offset and smoothing, non-destructive background removal and mask editor, readiness for the MVP kinds, adding to a scene, open questions |
| 2026-12-12 | Phase 8 note added |
| 2026-12-23 | §3: moving a pivot, parts cut from one drawing, and selection by visible pixels (DEV-210) |
| 2026-12-23 | §3: how the Cut out tab works (DEV-211) |
| 2026-12-23 | §8.1: the character package, its contents and the two screen actions (DEV-213) |
| 2026-12-23 | §3.1 and §4: gestures and the mouth set from the drawing (DEV-212); DEV-211 marked accepted |
| 2026-12-23 | DEV-212 marked accepted |
| 2026-12-24 | §4.1 added: mouths that follow loudness (LIP-03, DEV-221) |
| 2026-12-24 | §4.1: the same rule on one clip in the editor (DEV-222) |
| 2026-12-25 | §8.1: where the shared reading and checking code is now (DEV-230) |
| 2026-12-25 | §4: sets made from separate pictures (DEV-241) |
