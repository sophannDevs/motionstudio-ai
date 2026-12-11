---
paths:
  - "docs/**"
---
# Engineering documents (`docs/`)

- **Start from `docs/INDEX.md`** and add every new document to it.
  - Folders: 02 design, 03 architecture, 05 development, 06 quality, 08 decisions.
  - A folder is created when it gets its first document.
- **Change history:** every document ends with a `## Change history` table (date, change). Add a row for each change; never rewrite earlier rows.
- **IDs:**
  - Reuse existing IDs and never renumber them.
  - The prefix table is in INDEX §3; add new prefixes there.
- **Status words:**
  - Decisions: PROPOSED, ACCEPTED, REJECTED, SUPERSEDED, DEFERRED.
  - Evidence: VERIFIED (with a source), NOT VERIFIED, or TESTED (an experiment ran here).
- **Counts** come from data or a script, never from estimates; say how they were computed.
- **Evidence** is cited as `path:line`, or as a URL with the access date.
- **Decision log:** add a dated note to an existing entry and keep its original text. A new entry supersedes an accepted one.
- **The repository is public.** Write no secrets, personal data, email addresses, private infrastructure names or absolute local paths.
- **Before finishing,** run `python tools/docs/check_docs.py`. It checks links, private paths, email addresses and secret-like strings.
- **Write for the reader named in the document.** Keep summaries short, and link to the detail instead of copying it.
