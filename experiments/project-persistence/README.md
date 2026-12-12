# project-persistence (TE-10, macOS part; brief experiment C)

Experimental code. Not production code.

**Hypothesis:** the DATABASE_SCHEMA §4 write protocol (temporary file, fsync, backup, rename) plus recovery snapshots never leaves a corrupt project and never loses more than the work since the last autosave; a project folder is portable because every media path is relative.

**Run:** `cd experiments && pnpm install && pnpm exec vitest run project-persistence` · thresholds: `THRESHOLDS.md` (written before the run) · raw numbers: `results/`.

**Files:** `src/atomic.ts` (write protocol, temporary-file clean-up), `src/format.ts` (file envelope, keyframes, relative paths, safe JSON parse, migration 0 to 1), `src/projectio.ts` (create, import, save, autosave, open with fallback, relink), `test/child.ts` (writer process that gets killed).

## Result on 2026-12-12 (macOS arm64, Apple M3 Pro, APFS internal SSD, Node 24.13.1): 25 of 25 tests pass, `tsc` clean

| Measure | Result | Threshold | Met |
|---|---|---|---|
| Recovery after a forced kill | 50 of 50 SIGKILLs during a loop of saves and autosaves of a 100x project (1,300 layers, 5,900 clips): restored state was never older than the last completed write; 33 restores came from the recovery snapshot | 50 of 50 | yes |
| No corrupt file | 0 corrupt `project.json` after 50 kills; 4 kills landed mid-write (temporary file left, removed at next open); plus two injected faults | 0 | yes |
| Moved folder | copied to another directory: 0 missing media, hashes match | 0 missing | yes |
| Size cap | 1000x document (10,945,970 bytes) opens in 415.858 ms median | largest size under 1 s, rounded down | **proposed cap: 10 MiB** |

**Other results:**
- Round trip preserves project, keyframes and asset records exactly; 1,000 project IDs unique; unsafe names refused; an invalid document is never written.
- Hostile or damaged `project.json` (9 cases: not JSON, empty, wrong format, `__proto__` key, absolute path, `..` path, drive-letter path, unknown field, unsorted keys): each is refused, set aside as `project.json.corrupt-<time>.json`, and the `.bak` opens instead; no prototype pollution. With no usable backup, open fails with readable problems.
- A missing media file is reported, not fatal; relinking fixes it. Version 0 migrates (seconds to ticks) and keeps `project.v0.json`; a newer version opens read-only.
- **Finding (DATABASE_SCHEMA §4.1 order):** a failure between step 4 (rename current file to `.bak`) and step 5 (rename the temporary file into place) leaves no `project.json`. Open recovers from `.bak`, so no saved data is lost, but the window exists. Random kills never landed in it (0 of 50 used the backup); the injected fault did. Suggested change for Phase 8: keep `project.json` in place and create `.bak` by copy or hard link before the final rename. NOT tested.

**Open and save cost by size** (median and worst ms over 5 timed runs after 2 warm-up runs):

| Scale | Layers / clips | Bytes | Save | Open (read + parse + validate) |
|---|---|---|---|---|
| 1x | 13 / 59 | 10,223 | 7.36 (9.498) | 0.503 (0.624) |
| 10x | 130 / 590 | 102,990 | 8.187 (8.75) | 2.915 (3.327) |
| 100x | 1,300 / 5,900 | 1,061,361 | 10.679 (11.255) | 28.413 (30.706) |
| 1000x | 13,000 / 59,000 | 10,945,970 | 51.248 (63.569) | 415.858 (422.302) |

- SHA-256 at open, streaming: 1 MB 0.914 ms, 10 MB 5.749 ms, 100 MB 55.719 ms (median); size plus date check: under 0.01 ms per file.
- App store, 500 recent projects: JSON file 0.117 ms median against `node:sqlite` 0.291 ms (70,811 against 94,208 bytes). JSON is enough at this size, as DATABASE_SCHEMA §8 proposes. `node:sqlite` prints "SQLite is an experimental feature" in Node 24.13.1.

## Not covered (so this is PARTIAL_PASS)

- **Windows and NTFS** (AA-07): rename atomicity, antivirus, a file open in another program: BLOCKED by B-05.
- **Power loss:** not tested. Node's `fsync` on macOS does not request a full device flush (F_FULLFSYNC), so a kill test says nothing about power loss.
- **Renderer crash** (TR-23) and autosave timing in a running app, the lock file, the import format matrix (needs the fixture pack, DEV-002), moving to another drive (only another directory on the same volume), the recovery-snapshot location question.
- The 10 MiB cap is from this fast machine; the minimum tier will be slower.

## Note on one unexplained failure

In 1 of 9 full-workspace runs with test files in parallel, the TE-08 measurement test failed after 1.4 s; its error output was not captured and it did not recur in 8 further runs. Suspected cause, NOT verified: Electron launches competing with the kill test. Test files now run one at a time (`experiments/vitest.config.ts`); the serial run passed 113 of 113.

**Status: PARTIAL_PASS (macOS part).**
