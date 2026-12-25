# Asset engine (proposed)

The proposed rules for media in a project: which files can be imported, how an import is checked and stored, how media stays non-destructive, how missing media is found and relinked, and the derived data kept in the cache.

Everything here is **PROPOSED**. The module is ARC-08 in [ARCHITECTURE.md](../03-architecture/ARCHITECTURE.md); its main-process service is API-04 in [API_SPEC.md](../03-architecture/API_SPEC.md) and its channels are IPC-20 to IPC-24 in [IPC_SPEC.md](../03-architecture/IPC_SPEC.md).

- **Status:** PROPOSED · **Responsible role:** System Architect · **Approver:** project owner · **Date:** 2026-12-11
- **Related:** [PROJECT_SCHEMA.md](../03-architecture/PROJECT_SCHEMA.md) §7.4, §10, §12 · [DATABASE_SCHEMA.md](../03-architecture/DATABASE_SCHEMA.md) §4 · [AUDIO_ENGINE.md](AUDIO_ENGINE.md) · [CHARACTER_ENGINE.md](CHARACTER_ENGINE.md) §6
- **Sources:** REQ-10 (`design/docs/PRODUCTION_HANDOFF_REQUIREMENTS.md:236-240`); features ASSET-01 to ASSET-04 and PROJ-05 in [FEATURES.md](../01-product/FEATURES.md); DD-06. Nothing here has been implemented or tested. **[A]** marks an assumption.

## 1. Scope and readers

For the developers of the asset service and the Library screen, and for the security reviewer: imported files are untrusted input (ARCHITECTURE §7.2).

## 2. Supported media in the MVP

| Kind | Formats (proposed) | Tier |
|---|---|---|
| Image | PNG, JPEG, WebP | Must (ASSET-01) |
| Audio | WAV, MP3, Ogg Vorbis, FLAC | Must (ASSET-02) |
| Audio | AAC in M4A | Should, if TE-10 confirms decoding in Electron's Chromium **[A]** |
| Video, fonts, SVG | — | Could (ASSET-04); SVG needs a sanitiser first |

The list is a proposal. Which formats both ffprobe and Chromium's decoders read correctly is checked in TE-10. A format that fails either is refused at import, with its name (ASSET-01 criterion 3).

## 3. Import

An import is a task (IPC-20), so large batches never block the editor. For each file:

1. **Resolve the grant** to a path in main ([IPC_SPEC.md](../03-architecture/IPC_SPEC.md) §6).
2. **Size check** against a per-kind cap (proposed: 200 MB for images, 2 GB for audio) **[A]**.
3. **Identify by content,** not by extension: the first bytes must match the format's signature.
4. **Probe in a separate process:** ffprobe for audio ([API_SPEC.md](../03-architecture/API_SPEC.md) §4.2); an image decoder in a worker for images. The probe gives dimensions, alpha, duration, sample rate and channels. A file that fails is refused.
5. **Image bounds:** images over 16,384 px on a side or 100 megapixels are refused, to stop decompression bombs **[A]**.
6. **Hash** with SHA-256 while reading, in a worker (ARCHITECTURE §4; AA-03).
7. **Store:** copy (the default, DD-06) to `assets/images/<assetId>.<ext>` or `assets/audio/<assetId>.<ext>` with the atomic write ([DATABASE_SCHEMA.md](../03-architecture/DATABASE_SCHEMA.md) §4.1). Link mode stores nothing and records the absolute path (§4).
8. **Derive** a thumbnail (images) or waveform peaks (audio) into `cache/` (§7).
9. **Return** the new `Asset` records (PROJECT_SCHEMA §7.4). The renderer adds them to the document as **one command** for the whole batch.

- **Partial batches** report each file's result: imported, or refused with the reason (ASSET-01 criterion 4).
- **Duplicates:** a file whose hash matches an existing asset is offered as "use the existing asset" or "import a copy" **[A]**.
- **Names:** the stored file name is the asset ID, which avoids clashes and Windows reserved names; the original name is kept as `Asset.name` (PROJECT_SCHEMA §10).

**DEV-240 note (2026-12-25), as built.** The window sends the files in groups and shows a count; the import is not a task in the task list.
- **A folder** gives the pictures and sounds directly inside it. Links and inner folders are not followed. At most 500 files at a time **[A]**.
- **Duplicates** are found by SHA-256 before the content is checked, and are skipped. The user can then import them anyway. A file is not a duplicate when the first one is missing, changed or a placeholder.
- **Limits as built** (`app/src/main/assets/`): 256 MB for an image, 1 GB for audio, 16,384 px on a side. The limit of 100 megapixels in step 5 is not built, and images are decoded in the main process, not in a worker ([KNOWN_ISSUES.md](../08-decisions/KNOWN_ISSUES.md) KI-55).

## 4. Copy or link

| | Copy (default, DD-06) | Link (opt-in) |
|---|---|---|
| Where the file lives | Inside the project's `assets/` | Where the user keeps it |
| Path stored | Project-relative, forward slashes | Absolute |
| Project portability | Self-contained: zip, move or copy it (REQ-10 AC3) | Missing on another machine until relinked |
| Privacy | No user paths in `project.json` | The path can contain the Windows user name (PROJECT_SCHEMA §12) |

A "copy linked media into the project" command is not in the MVP (PROJECT_SCHEMA §14).

## 5. Non-destructive editing

Product principle 7 ([PRODUCT_VISION.md](../01-product/PRODUCT_VISION.md) §6) asks for non-destructive editing wherever practical. For media:

1. **An imported file is never modified.** Every edit is either document data (transforms, trims, gain, masks as separate assets) or a new file.
2. **Derived media is a new asset** with `origin: generated`: a background-removal result, a mask, a voice take ([CHARACTER_ENGINE.md](CHARACTER_ENGINE.md) §6; PROJECT_SCHEMA §7.23). The source asset stays and stays referenced by the AI record.
3. **Replace** (ASSET-03) points every use of an asset at a new file of the same family, as one command. The old file stays until it is purged (§6), so undo works.
4. **Audio edits** (trim, split, gain, fades) live in `AudioClip` fields; the source file is untouched ([AUDIO_ENGINE.md](AUDIO_ENGINE.md)).
5. **Exceptions:** none in the MVP. A destructive edit would need its own decision.

**DEV-242 note (2026-12-25), as built: clearing a plain background** (ASSET-07). A fixed colour rule in `app/src/shared/character/clearBackground.ts`, with no AI model. The result is a new PNG asset; the original file and its record do not change.
1. **The background's colour** is the middle value of red, green and blue along the picture's edge. At least 90% of the edge must match it within Tolerance (24 of 255 at the start) **[A]**, or the picture is refused.
2. **What goes:** everything of that colour joined to the edge from the side, from above or from below. A leftover spot goes only when the user clicks it; it is measured from the colour at the click.
3. **Trim edge** (0 to 3 px, 1 at the start) then takes only pixels whose colour lies between the background and the pixel behind them, and which the figure does not have further in or beside them on the outline. What it takes wrongly: a light line on a darker figure, as thin as the trim and of a colour found nowhere next to it. Trim edge 0 keeps it.
4. **Refused with a reason:** already clear, not one plain colour, an even painted checkerboard of two greys (named as such), one colour only, a missing or damaged file, and pictures made by the Cut out tab, whose size and origin the cut-out needs.
5. **Taking the original's place** (`app/src/shared/commands/clearedImages.ts`): in layers, clips, characters, parts and variants, as one undo step, and only when the size equals the recorded one. So a picture over 2048 px, or a photo with a rotation tag ([KNOWN_ISSUES.md](../08-decisions/KNOWN_ISSUES.md) KI-42), leaves the original where it is used.

## 6. Delete, purge and replace

- **Delete** removes the asset and every use of it in one command; Undo restores both exactly (ASSET-03 criterion 3; PROJECT_SCHEMA §3.2).
- **Files** of deleted assets stay on disk until they are purged. When that happens (at save, on request, or never) is the owner's choice: IPC_SPEC Q-02. Until then, undo across a save still finds its file.
- **Replace** accepts only the same family (image for image, audio for audio) (ASSET-03 criterion 2).

## 7. Availability and relinking

- **At open,** main checks each asset's file: present, size equal, and for small files the hash **[A]**. Results are `ok`, `missing` or `changed`, sent with the opened project and updated through `assets:availability` (IPC-85). Availability is never saved (PROJECT_SCHEMA §12).
- **Missing media** draws as a labelled placeholder ([ANIMATION_ENGINE.md](ANIMATION_ENGINE.md) §5) or plays silence with a badge; export is blocked until it is relinked or removed (EXPORT-05; [EXPORT_ENGINE.md](EXPORT_ENGINE.md) §2).
- **Relink** (IPC-21): the user picks a file; the app compares size and hash and warns if they differ, then offers to relink other missing files found in the same folder by name, size and hash (PROJECT_SCHEMA §12).
- **Hashing cost:** hashing every large file at every open could be slow. TE-10 measures it; the fallback is size plus modification time, with a full hash only on relink.

## 8. Cache: thumbnails, peaks and proxies

| Item | Made when | Stored | Key |
|---|---|---|---|
| Thumbnail | Import; on demand if missing | `cache/thumbs/<assetId>.webp` **[A]** | Asset ID and hash |
| Waveform peaks | Import; on demand | `cache/peaks/<assetId>-<resolution>.bin` | Asset ID, hash and resolution |
| Image proxy (Should, ANIM-07) | On demand for large images | `cache/proxies/<assetId>-<scale>.webp` | Asset ID, hash and scale |

- **The cache is never required.** A project copied without `cache/` rebuilds it (PROJECT_SCHEMA §12).
- **Clearing** the cache (Settings › Storage) deletes these files only.
- **Age limit:** entries older than the settings' `cacheMaxAgeDays` are removed at startup ([DATABASE_SCHEMA.md](../03-architecture/DATABASE_SCHEMA.md) §5.1).

## 9. Tests

| Test | Proves | Experiment |
|---|---|---|
| Format matrix | Every format in §2 imports with correct metadata; each refused format names the file | TE-10 |
| Hostile files | A renamed file, a truncated file, a huge-dimension image and a corrupt audio file are refused without crashing main | TE-08 |
| Copy round trip | A project with copied media opens on another machine with nothing missing (REQ-10 AC3) | TE-10 |
| Relink | Missing, changed and moved files are found, warned about and relinked; the batch relink finds siblings | TE-10 |
| Undo | Delete then undo restores the asset and every use exactly (ASSET-03 criterion 3) | TE-02 |

## 10. Open questions

| Question | Options | Decided by |
|---|---|---|
| AAC/M4A in the MVP | Should (proposed) if TE-10 passes | TE-10, owner |
| Size and dimension caps | As proposed in §3 | TE-10 |
| Duplicate imports | Offer reuse (proposed), or always copy. **Settled 2026-12-25** with the Phase 16A step 1 plan: skipped and named, with "Import anyway" (DEV-240) | Owner |
| Purge timing | IPC_SPEC Q-02 | Owner |

## Phase 8 note (2026-12-12)

Copied asset paths are confined to `assets/` at parse time (SR-40) and checked on real paths at I/O (SR-41). Background removal (CHAR-05) is absent: users import transparent PNGs.

---

## Change history

| Date | Change |
|---|---|
| 2026-12-11 | Placeholder created in Phase 5 (owner-approved) |
| 2026-12-11 | Written in Phase 5, Stage F: supported formats, the import pipeline, copy and link, non-destructive editing (§5), delete and replace, availability and relinking, the cache, tests, open questions |
| 2026-12-12 | Phase 8 note added |
| 2026-12-25 | §3: note on importing folders, duplicates and the limits as built (DEV-240) |
| 2026-12-25 | §5: note on clearing a plain background as built (DEV-242) |
