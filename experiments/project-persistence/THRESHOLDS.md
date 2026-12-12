# TE-10 thresholds (written before any run, 2026-12-12)

From POC_PLAN §4.10 where a criterion exists; otherwise PROPOSED by the PoC runner and not yet confirmed by the owner. Not changed after the run.

| Measure | Workload | Threshold | Source |
|---|---|---|---|
| Recovery after a forced kill restores the state of the last autosave | 50 SIGKILLs at random times during a loop of saves and autosaves of a 100x project | 50 of 50 | POC_PLAN §4.10 |
| No corrupt file after injected faults | the same 50 kills, plus failures injected after the temporary write | 0 corrupt `project.json` | POC_PLAN §4.10 |
| A moved project folder opens without missing media | folder copied to another directory | 0 missing | REQ-10 AC3 |
| Size cap | parse + validate time of 1x, 10x, 100x, 1000x documents | cap proposed from data: the largest size that opens in under 1 s here, rounded down | PROJECT_SCHEMA §9 (TE-10 sets the cap); 1 s is the runner's proposal |
| Hashing cost at open | SHA-256 of 1, 10, 100 MB files | recorded only | POC_PLAN §4.10 |
| JSON against SQLite for app stores | recent-projects store, 500 entries | recorded only | DATABASE_SCHEMA §8 |
