# Evidence policy

What evidence a task or experiment records, where it is kept, and what must stay out of Git. It is written for the session that records results and the owner who relies on them.

- **Status:** PROPOSED (DEC-031) · **Responsible role:** QA engineer · **Approver:** project owner · **Date:** 2026-12-12
- **Related:** [QUALITY_GATES.md](QUALITY_GATES.md) · [AI_DEVELOPMENT_SECURITY.md](../../06-quality/AI_DEVELOPMENT_SECURITY.md)

## 1. The evidence file

One JSON file per task: `docs/05-development/evidence/<ID>.json`, written by `run_gates.py --write` and extended by reviewers. It is small and version-controlled.

| Field | Content |
|---|---|
| `task`, `requirements` | The ID and requirement IDs |
| `date` | Date of the run |
| `environment` | OS, Python version, runner |
| `git` | Short commit, branch, and whether the working tree was clean or dirty |
| `commands` | Each command, its exit code and the last line of its output (scrubbed) |
| `gates` | Per gate: status, method, the command indexes it rests on, or a named `review`; `reason` for NOT_APPLICABLE |
| `findings`, `limitations` | Review findings and their status; known limits |
| `agent_interpretation`, `unverified` | Labelled separately from observations |

The model's files-changed list and tool versions beyond Python are added by hand when relevant; the runner does not invent them.

## 2. Four kinds of statement

| Kind | Where it appears | Rule |
|---|---|---|
| Observed | `commands`: exit codes and output lines | Copied from execution by the script, never typed in |
| Interpretation | `gates[*].review`, `findings`, `agent_interpretation` | Names who judged it; may be wrong |
| Proposed | Plans and specifications | Not evidence |
| Unverified | `unverified`, `limitations` | Stated, never hidden |

Logs, screenshots, test results and agent contributions are never made up. If something did not run, the gate says NOT_RUN or BLOCKED.

## 3. What is kept where

| Kept in Git | Kept locally, not in Git |
|---|---|
| Evidence JSON (short summaries) | Raw logs and long command output |
| Task records, handoffs, reports | Screenshots, video and audio outputs of experiments |
| Experiment result summaries with the numbers | Model files, caches, generated media |
| | Anything that contains secrets or personal data (never stored at all) |

No git-ignored evidence folder exists yet. Until the owner approves a `.gitignore` change, keep raw output outside the repository and cite its summary only. Experiment artifacts that are too big or private for the public repository stay on the experiment machine, with their hash recorded in the summary.

## 4. Privacy

The repository is public. Evidence holds no secrets, no personal data and no absolute local paths. `run_gates.py` replaces the repository path and the home directory in recorded output, and `check_completion.py` refuses evidence that still contains an absolute path (a home, temp or user-profile directory prefix on macOS, Linux or Windows). Review a summary before committing it; the scrub is a pattern, not a guarantee.

## 5. Verification of evidence

A PASS is accepted only if every command it cites exited 0 (`check_completion.py` compares the gate with the command list), or a named review with a summary is recorded. A reviewer re-running the commands and comparing is the strongest check; HD-01 did this once. Evidence tied to a dirty working tree says so in `git.working_tree`.

---

## Change history

| Date | Change |
|---|---|
| 2026-12-12 | Created in Phase 6 |
