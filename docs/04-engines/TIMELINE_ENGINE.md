# Timeline engine (proposed)

The proposed rules for the timeline: how track rows are derived, how clips are edited as commands, how snapping works, how scenes and the in/out range behave, and how the playback transport keeps time.

Everything here is **PROPOSED**. It follows the production rules in [INTERACTION_SPEC.md](../02-design/INTERACTION_SPEC.md) §3, §4 and §14, which win if this document disagrees with them.

- **Status:** PROPOSED · **Responsible role:** System Architect · **Approver:** project owner · **Date:** 2026-12-11
- **Related:** [PROJECT_SCHEMA.md](../03-architecture/PROJECT_SCHEMA.md) §4, §7.3, §7.9, §7.10, §7.17 · [ANIMATION_ENGINE.md](ANIMATION_ENGINE.md) · [AUDIO_ENGINE.md](AUDIO_ENGINE.md) · [ARCHITECTURE.md](../03-architecture/ARCHITECTURE.md) ARC-05, ARC-11, ARC-14
- **Sources:** the design's timeline behaviour, `design/docs/INTERACTION_SPEC.md:84-155` (cited as IS); features TIME-01 to TIME-07 and STORY-01 in [FEATURES.md](../01-product/FEATURES.md). Nothing here has been implemented or tested. **[A]** marks an assumption.

## 1. Scope and readers

For the developers of the timeline model (ARC-11), the command history (ARC-05) and the transport (ARC-14).

- **Here:** track rows, clip operations, snapping, scenes, the range, the transport.
- **Elsewhere:** what a clip shows ([ANIMATION_ENGINE.md](ANIMATION_ENGINE.md) §5), audio playback and mixing ([AUDIO_ENGINE.md](AUDIO_ENGINE.md)), shortcuts (the registry, ARC-26).

## 2. Track rows

The timeline shows two stacks, derived on every document change and never saved (PROJECT_SCHEMA §7.9):

| Stack | Rows | Order |
|---|---|---|
| **Visual** | One row per layer, groups shown as expandable rows | The layer tree: Camera first, then `order.visualRoot` top to bottom, children inside their group |
| **Audio** | One row per audio track | `order.audioTracks` |

- **One visual layer has exactly one row** (REQ-03). Reordering rows reorders layers, and the reverse; both are the same command.
- **Camera stays pinned first.** No row is ever created above it (REQ-03 AC4; CAM-01 criterion 3).
- **Visible and locked** are the layer's own fields, shown on its row. **Mute and solo** exist only on audio tracks (TIME-01 criterion 3).
- **Collapse** state is view state, not in undo (INTERACTION_SPEC §3).
- **New tracks** go directly above the selected track (`design/docs/PRODUCTION_HANDOFF_REQUIREMENTS.md:83`). The design says after the last track of its kind (IS:148). This is **DQ-16**, open.

## 3. Clip operations

Every operation is a **command**: a named function from (document, arguments) to patches and inverse patches (ARC-05). The interface calls commands; it never edits the document directly.

| Command | Rule | Refused when |
|---|---|---|
| **Move** | Changes `start`. Stays on its own layer's row; clips cannot move to another layer's row (INTERACTION_SPEC §3) | It would overlap a clip on the same row; the layer is locked |
| **Trim start / end** | Changes `start` and `duration` (visual) or `start`, `trimIn` and `duration` (audio). Minimum length one frame | It would overlap; audio would trim past the source's start or end |
| **Split at t** | Replaces one clip by two at t: the left keeps its ID, the right gets a new one. Audio adjusts the right part's `trimIn`. Exactly one clip is added (TIME-02 criterion 4) | t is within one frame of either edge |
| **Delete** | Removes clips; keys on the layer stay (they belong to the layer, not the clip) | The layer is locked |
| **Duplicate, copy, paste** | Copies get new IDs and land at the playhead on the same row, or on the selected row of the same kind | No gap is free at the target: the paste is refused with a message |
| **Insert** | Places a clip at the playhead | As paste |

- **Overlaps are refused,** with a snap-back and a message (TIME-02 criterion 3). The prototype's Overwrite mode (IS:106) is not in the MVP; overwrite, ripple and roll edits are PROPOSED ADDITIONS for later milestones (INTERACTION_SPEC §3).
- **Keyframes keep their absolute times** when clips move or trim (INTERACTION_SPEC §3). Moving a clip does not move its layer's keys. Whether "move with keys" should be an option is open (§8).
- **Many clips at once:** a multi-clip move is one command; if any clip would be refused, none moves.
- **Merge window:** repeated nudges of the same clips within 1.5 s merge into one undo step (INTERACTION_SPEC §8; ARC-05).
- **Keyboard alternatives:** Alt+← and Alt+→ move by one frame, Shift+Alt by one second; trims through the inspector (INTERACTION_SPEC §3; WCAG 2.5.7).

## 4. Snapping

- **Frame grid always.** Every time edit lands on a frame boundary at the project rate (INTERACTION_SPEC §1, rule 3): `round(t × fps / 705,600,000) × 705,600,000 / fps`. Audio trims may fall between frames (PROJECT_SCHEMA §4).
- **Magnetic snapping** (toggle with N in the editor, TIME-02 criterion 2) also pulls edges to: the playhead, other clip edges on any row, key times of the selected layer, scene boundaries, and the in and out points.
- **Snap distance** is measured in screen pixels, 8 px by default **[A]**, so it behaves the same at every zoom level.
- The snap target is shown while dragging, with a label (for example "Playhead").

## 5. Scenes and duration

- **Scenes are contiguous segments** of the project timeline in `order.scenes`. A scene's start is the sum of the durations before it; it is derived, never saved (PROJECT_SCHEMA §7.3).
- **Project duration** is the sum of scene durations (derived). It replaces the prototype's fixed 60 s everywhere (INTERACTION_SPEC §1, rule 2).
- **In the MVP** (STORY-01, DD-03), scenes are edited on the ruler: add at the playhead (splits the current scene there), rename, delete (merges into the previous scene), and drag a boundary. Each is one command.
- **Shortening** a scene or the project below existing clips opens a dialog: trim the clips, or keep the length. Nothing is trimmed silently (INTERACTION_SPEC §3).
- A new project has one scene (STORY-01 criterion 1).

## 6. The in/out range

- One project field, `range` (PROJECT_SCHEMA §6), shared by the editor, Preview and Export (REQ-02; INTERACTION_SPEC §14).
- I sets in, O sets out, Alt+X clears (TIME-04). Setting the range is an undoable command.
- **Clamping:** in and out snap to frames and are clamped to [0, project duration]. If out ≤ in after an edit, the edit is refused with an inline message (REQ-02 AC4).
- When the project shrinks below the range, the range is clamped as part of the same command.

## 7. Playback transport (ARC-14)

| Function | Behaviour |
|---|---|
| Play, pause | Space. Starts from the playhead |
| Loop | L toggles; loops the range when one is set, otherwise the whole project |
| Step | One frame back or forward; at the ends, stops |
| Shuttle | Alt+J reverse, K stays "add keyframe", Alt+L forward; repeated presses speed up ×1, ×2, ×4 (DD-08) **[A]** |
| Seek | Clicking or dragging the ruler; the playhead snaps to frames |

**Which clock leads:**
- During playback, **the audio output clock is the master** (DEC-022; ARCHITECTURE ARC-14). The transport reads the audio engine's current time each display frame and converts it to a tick ([AUDIO_ENGINE.md](AUDIO_ENGINE.md) §4).
- Picture frames are drawn on the display's refresh (`requestAnimationFrame`). If a frame takes too long, the next one shows the **current** time; frames are skipped, audio never waits (TIME-03 criterion 3's dropped-frame target).
- Without audio, or with every track muted, a monotonic timer drives the clock **[A]**.
- **Scrubbing** evaluates frames on demand and plays short audio grains only if scrub audio is on (Should) **[A]**.
- **The playhead is view state.** It is not in the document or in undo.
- **Testing:** the clock is injected, so tests drive playback with a fake clock (CODING_STANDARDS rule 4; TR-11).

## 8. Open questions

| Question | Options | Decided by |
|---|---|---|
| Where new tracks go; what lock blocks | REQ-03 (above the selected track) or the design | DQ-16, owner |
| Moving a clip moves its keys | No (proposed, keeps absolute times) or an option | Owner |
| Snap distance | 8 px (proposed) | Usability check in TE-08 |
| Shuttle speeds | ×1, ×2, ×4 (proposed) | Owner |

## 9. Tests

| Test | Proves |
|---|---|
| Row derivation | Rows always equal the layer tree, Camera first, after any sequence of reorders (REQ-03 AC1, AC2) |
| Command round trip | Every operation in §3, then undo, gives an identical document; redo reapplies (TIME-05) |
| Refusals | Overlaps, locked layers, out-of-range trims and failed paste leave the document unchanged and show the message |
| Split | Exactly one clip added; undo removes it (TIME-02 criterion 4, MAIN-05) |
| Range | REQ-02 AC1 to AC4 with the project duration |
| Clock | With a fake audio clock, the playhead tick matches the audio time within one frame (AUDIO-01) |

## Phase 8 note (2026-12-12)

Clip commands, history and range ran in TE-01 parts 2 and 3 (22 of 22). Timeline edits are commands in the registry (ARCHITECTURE §16.4). DQ-16 (track placement and lock) is still open.

---

## Change history

| Date | Change |
|---|---|
| 2026-12-11 | Placeholder created in Phase 5 (owner-approved) |
| 2026-12-11 | Written in Phase 5, Stage F: derived track rows, clip commands and refusals, snapping, scenes and duration, the shared range, the transport with the audio clock as master, open questions, tests |
| 2026-12-12 | Phase 8 note added |
