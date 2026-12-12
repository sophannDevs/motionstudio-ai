# TE-02 thresholds (written before any run, 2026-12-12)

PROPOSED by the PoC runner; the owner has not yet confirmed them (POC_PLAN §7, PERF-08 say the number is "agreed before TE-02"). Results are reported against these as written, and they are not changed after the run.

| Measure | Workload | Proposed threshold |
|---|---|---|
| Edit (apply + record patches) | WL-04: 13 x 10 = 130 layers, 590 clips, 7 job progress updates interleaved, 6 views subscribed | p95 under 16 ms (one 60 Hz frame); worst reported |
| Undo and redo | same | p95 under 16 ms |
| Whole-document save work (stringify + schema validation) | same | under 100 ms median |
| Selective notification | editing a layer property | views that do not show properties are not notified |
| Atomicity | AI plan with one invalid command | project and history unchanged |
| One undo step | valid AI plan of several commands | one undo restores the exact prior project |
| Keyed maps vs arrays (DEC-014) | 1x, 10x, 100x | measured and reported; no pass/fail |
