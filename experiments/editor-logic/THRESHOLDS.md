# TE-01 part 2 thresholds (written before any run, 2026-12-12)

**Scope:** the rest of TE-01 (POC_PLAN §4.1): the prototype scenarios that test editor logic, command history, split, the in/out range, adding keyframes, frames against ticks, and a scale benchmark. Cut-out parts stay BLOCKED until the owner settles the part-animation schema (DEV-006).

**Method:**
- The prototype is the behavioural reference (DEC-007). Its code is not copied: expected values come from the Evidence column of `docs/02-design/PROTOTYPE_VERIFICATION_REPORT.md` §7.
- The rules come from ARC-05 (`docs/03-architecture/ARCHITECTURE.md:147`) and TIMELINE_ENGINE §2 and §6 (`docs/04-engines/TIMELINE_ENGINE.md:41`, `:49`, `:67-72`).
- Times are integer ticks (`animation-engine/src/time.ts`); keyframes use the TE-01 evaluator (`animation-engine/src/evaluate.ts`).

## How each of the 19 scenarios is treated

Rows cite `docs/02-design/PROTOTYPE_VERIFICATION_REPORT.md`.

| Scenario | Line | Treatment | Why |
|---|---|---|---|
| MAIN-01 | 120 | Not ported | Seed data (MOCK_DATA_SPEC), not logic |
| MAIN-02 | 121 | **Ported** | Range is an undoable project field (TIMELINE_ENGINE §6) |
| EXP-01 | 122 | Not ported: a requirement changes it | Confirms a gap; REQ-02 makes Export use the range |
| MAIN-03 | 123 | Not ported: a requirement changes it | Confirms a gap; REQ-03 |
| MAIN-03b | 124 | Not ported | INFO row, no pass condition |
| MAIN-04 | 125 | **Ported** | Keyframe evaluation |
| MAIN-04b | 126 | **Ported** | Hold key |
| MAIN-05 | 127 | **Ported** | Split and undo |
| MAIN-06 | 128 | **Ported: the K part only** | Adding keyframes is logic; J and L are UI |
| MAIN-06b | 129 | Not ported | Keyboard routing while typing is UI |
| MAIN-07 | 130 | **Ported** | History depth |
| MAIN-08 | 131 | Not ported | Toast timing is UI; REQ-06 sets the rule; it failed in the prototype |
| MAIN-08b | 132 | Not ported: a requirement changes it | Confirms a gap; ARC-05 and REQ-06 bind a toast's Undo to the command it announced |
| MAIN-09 | 133 | Not ported | Task queue; REQ-01 unifies tasks |
| MOD-01 | 134 | Not ported | Task queue; REQ-01 |
| EXP-02 | 135 | Not ported | Task queue; REQ-01 |
| EXP-03 | 136 | Not ported | Dialog keyboard handling; REQ-12 |
| VOI-01 | 137 | Not ported | Task queue; REQ-09 |
| NAV-01 | 138 | Not ported | INFO row, navigation |

So 6 of the 19 are ported; the other 13 cannot pass as part of a logic port, and POC_PLAN §4.1's "all 19 scenarios pass" needs the owner to rescope it.

## Checks

| Check | Expected (source) | Threshold |
|---|---|---|
| MAIN-02 range | I at 12 s, O at 36 s → `{12, 36}`; undo → `{12, 60}`; redo, then clear → none (report line 121) | exact, in ticks |
| MAIN-04 keyframes | Alex `x` keys 11 at 24 s and 22 at 27 s, ease-in-out: 24 s = 11, 27 s = 22, 25.5 s = 16.5, before the first key = 11 (line 125) | within 1e-9 |
| MAIN-04b hold | the same keys with Hold: 25.5 s = 11 (line 126) | exact |
| MAIN-05 split | "Wide shot" (0 s + 12 s) split at 6 s: clip count n → n + 1 → undo → n (line 127); the left part keeps its ID (TIMELINE_ENGINE:41) | exact |
| MAIN-06 K | adds one key per animatable property not already keyed at the playhead, valued at the evaluated value (line 128: 2 → 7 with the prototype's 5 properties) | count = existing + unkeyed properties; values within 1e-9 |
| MAIN-07 depth | 120 distinct edits → history 100, redo 0 (line 130; ARC-05) | exact |
| History rules (ARC-05) | an edit that changes nothing adds no entry; the same label within 1.5 s merges; a new edit clears redo; the oldest entry is dropped past 100 | each exact |
| Split refusal | refused when t is within one frame of either edge (TIMELINE_ENGINE:41) | exact |
| Range refusal | out ≤ in is refused; values clamped to [0, duration] and snapped to frames (TIMELINE_ENGINE §6) | exact |
| Frames against ticks | computed: whether each supported frame rate and 44.1/48/96 kHz fall on whole units of a frame-count base and of the tick base; drift of float seconds after 1 h of frame steps | recorded; ticks must be exact for every rate (POC_PLAN §4.1 pass) |
| Scale benchmark | evaluate a large document every frame, and run many history commits, with warm-up and repetitions | recorded only (no tier machine) |
| Effort | line counts from `wc -l`; time not measured | recorded only |
