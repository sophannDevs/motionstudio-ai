# Model management (proposed)

The proposed rules for local AI models (MODEL-01 to MODEL-04; Should, except hardware detection):
- the model catalogue and the licence gate (§2);
- compatibility with this machine (§3);
- download, verification and installation (§4, §5);
- testing, removal and updates (§6, §7);
- hardware detection (§8).

**Nothing is downloaded silently.** Every download is started by the user, confirmed by the main process, verified before use, and done by the model manager only. Sidecars and Ollama never download models themselves (CODING_STANDARDS; C-14, PQ-10).

Everything here is **PROPOSED**. The module is ARC-18; its service is API-10 and its channels IPC-90 to IPC-94.

- **Status:** PROPOSED · **Responsible role:** System Architect · **Approver:** project owner · **Date:** 2026-12-11
- **Related:** [DATABASE_SCHEMA.md](../03-architecture/DATABASE_SCHEMA.md) §5.7, §5.8 · [API_SPEC.md](../03-architecture/API_SPEC.md) §2.3, §5 · [IPC_SPEC.md](../03-architecture/IPC_SPEC.md) §7.9 · [TECH_STACK.md](../03-architecture/TECH_STACK.md) §6, §10 · [RELEASE_PROCESS.md](../07-operations/RELEASE_PROCESS.md) §1
- **Sources:** REQ-08 (`design/docs/PRODUCTION_HANDOFF_REQUIREMENTS.md`); features MODEL-01 to MODEL-05 in [FEATURES.md](../01-product/FEATURES.md); UF-12 in [USER_FLOWS.md](../01-product/USER_FLOWS.md). Nothing here has been implemented or tested. **[A]** marks an assumption.

## 1. Scope and readers

For the developers of the model manager and the Models screen, and for the security and licence reviewers.

## 2. The catalogue

### 2.1 Where it comes from

- **In the MVP, the catalogue ships inside the app.** It is a JSON file in the app's resources, so it is covered by the app's code signature (PQ-05) and changes only with an app update. There is no separate network fetch for it.
- **A remote catalogue** that updates between app releases is Deferred. It would need its own signature and a key-management plan; the scheme is an owner question (Q-01), and this document does not choose one.

### 2.2 An entry

```ts
interface CatalogueEntry {
  modelId: string;                // stable ID, e.g. "qwen3.5-4b-q4"
  name: string;
  family: 'llm' | 'voice' | 'cutout' | 'lipsync';
  runtime: 'ollama' | 'sidecar' | 'cli';
  version: string;                // the upstream model version
  packRevision: number;           // our packaging revision (RELEASE_PROCESS §1)
  licence: { spdx?: string; name: string; url: string; commercialUse: boolean };
  languages?: LangCode[];         // voice models
  files: { url: string; bytes: number; sha256: string }[];
  installedBytes: number;
  requirements: {
    ramMb: number;
    vramMb?: number;              // only when it runs on the GPU
    device: 'cpu' | 'gpu' | 'either';
    gpuVendors?: ('nvidia' | 'intel' | 'amd')[];
    minDriver?: Record<string, string>;
  };
  tiers: ('minimum' | 'recommended')[];   // where it is offered by default
}
```

- **Version plus pack revision** identify what is installed, as [RELEASE_PROCESS.md](../07-operations/RELEASE_PROCESS.md) §1 requires.
- `files[].url` must be HTTPS. The hosts used are listed in the build; a URL to any other host is rejected when the catalogue is loaded **[A]**.

### 2.3 The licence gate

- **Only models whose licence allows commercial use are in the catalogue.** Entries with `commercialUse: false` fail the build's catalogue check.
- Models already found to be non-commercial and therefore excluded: BRIA RMBG-1.4 and 2.0, Qwen2.5-3B, MMS-TTS ([TECH_STACK.md](../03-architecture/TECH_STACK.md) §6.2–§6.4).
- Models with an open licence question stay out until it is answered: Piper's GPL engine (PQ-18), U²-Net's weights licence (NV), MeloTTS's Korean training data (NV) ([TECH_STACK.md](../03-architecture/TECH_STACK.md) §6.3, §6.4).
- The licence, with a link, is shown on every entry (MODEL-02 criterion 1) and recorded in [LICENSES.md](../06-quality/LICENSES.md) §4.

## 3. Compatibility (MODEL-02)

Each entry is compared with the hardware profile ([DATABASE_SCHEMA.md](../03-architecture/DATABASE_SCHEMA.md) §5.7):

| Badge | When | Download allowed |
|---|---|---|
| **Compatible** | RAM, VRAM (if needed), device, vendor and driver all fit | Yes |
| **Slow on this computer** | It fits only on the CPU, or it is offered for the other tier | Yes, after a note |
| **Not compatible** | Not enough RAM or VRAM, wrong GPU vendor, driver below the minimum, or not enough disk | No; the reason is shown (MODEL-02 criterion 2) |
| **Unknown** | The profile could not read a value it needs | Yes, after a note |

- Disk space is checked against `installedBytes` plus the download size, since both exist during installation.
- The prototype's hardware numbers were illustrative (`design/docs/MOCK_DATA_SPEC.md:7`); production shows only detected values.

## 4. Download (MODEL-03)

1. The user chooses Download in Models. The renderer sends only the catalogue ID (IPC-92).
2. **Main confirms** in a native dialog showing the name, size, licence and destination (a D3 call, [IPC_SPEC.md](../03-architecture/IPC_SPEC.md) §5).
3. **Disk check** before any byte is fetched (MODEL-03 criterion 3).
4. Files download over HTTPS into `staging/<jobId>/` in app data, as a `download` task with progress, pause and cancel.
5. **Resume:** an interrupted file continues from where it stopped, using HTTP range requests, when the server supports them; otherwise it restarts **[A]** (MODEL-03 criterion 1).
6. **Verify:** the SHA-256 of each file must equal the catalogue's. A mismatch deletes the file and fails the task with "The download was corrupted"; **it is never installed** (MODEL-03 criterion 2; [TROUBLESHOOTING.md](../07-operations/TROUBLESHOOTING.md)).
7. **Only the main process uses the network,** and only for these user-started downloads and user-started update checks (MODEL-04 criterion 2; PRD FR-19).

## 5. Install

- **Sidecar and CLI models** are moved from staging to `models/<modelId>/` ([DATABASE_SCHEMA.md](../03-architecture/DATABASE_SCHEMA.md) §3) and registered in `models/registry.json` (§5.8 there) with their version, size, hash and licence.
- **Ollama models:** the manager must install a verified model into Ollama without Ollama downloading it (PQ-10). How to do that (for example importing a verified model file) is NV and part of TE-04; it also depends on whether the app runs a private Ollama (PQ-17).
- **Runtimes** (the Python sidecars, Ollama itself) are installed the same way on first use: catalogue entry, confirmation, verified download **[A]**. Their packaging is decided in TE-06 and PQ-17.
- **Broken models:** at startup and before use, the manager checks that a model's files exist and match its registered hash (for large files, size and modification time, with a full hash on request) **[A]**. A broken model is marked `broken` and offered for reinstall; it is never used.

## 6. Test and remove

- **Test** (MODEL-03) loads the model and runs one tiny sample through its runtime: a short sentence for voice, a sample image for cutout, a fixed prompt for the LLM. It reports success and time, and records `lastTestAt`.
- **Remove** deletes the model's files and its registry entry and frees the space (MODEL-03 criterion 4). It is a D3 call with a main-process confirmation, and is refused while a task uses the model. **Projects are not affected:** generated assets and takes are ordinary files in the project (PROJECT_SCHEMA §12).
- **Delete all local AI data** (Settings › Privacy, IPC-76) removes every model and the registry ([DATABASE_SCHEMA.md](../03-architecture/DATABASE_SCHEMA.md) §9).

## 7. Updates

- No automatic updates. A new catalogue arrives with a new app version; the Models screen then shows "Update available" for models whose version or pack revision changed.
- Updating is a new download and install, followed by removal of the old version once nothing uses it **[A]**.
- Projects keep the model version that made each output in its AI record (PROJECT_SCHEMA §7.23).

## 8. Hardware detection (MODEL-01; Must)

- The hardware service fills the profile in [DATABASE_SCHEMA.md](../03-architecture/DATABASE_SCHEMA.md) §5.7: OS, CPU, RAM, GPUs with VRAM and driver, H.264 encoders, free disk and the tier.
- **Values must match the operating system's own tools** on both tiers (MODEL-01 criterion 1; REQ-08 AC4). Which Windows sources give reliable GPU, VRAM and encoder values is NV (AA-12), tested in TE-04 and TE-12; encoders are found by asking FFmpeg (TE-07).
- A value that cannot be read is left out with a note, never guessed.
- Detection runs in the background at startup and on Refresh; it never blocks the editor.

## 9. Tests

| Test | Proves | Experiment |
|---|---|---|
| Resume | A download interrupted at random points resumes and verifies (MODEL-03 criterion 1) | TE-06 |
| Corruption | A file with one changed byte is rejected and never installed (MODEL-03 criterion 2) | TE-06 |
| Disk | A download larger than the free space is refused before it starts (criterion 3) | TE-06 |
| Remove | Removing frees exactly the installed size (criterion 4) | TE-06 |
| Compatibility | Badges match the requirements on both tiers, with reasons | TE-12 |
| Hardware values | Profile values match the OS tools (MODEL-01) | TE-12 |
| No silent network | Monitoring shows no request that the user did not start (MODEL-04) | TE-08 |

## 10. Open questions

| ID | Question | Options | Decided by |
|---|---|---|---|
| Q-01 | Remote catalogue updates and their signing scheme | Catalogue only inside the app (proposed for the MVP); a signed remote catalogue later | Owner, with PQ-05 |
| Q-02 | Hosting of model files | Upstream hosts (proposed) or a mirror the project controls | Owner |
| Q-03 | Installing models into Ollama without its own pull | To be found in TE-04 | TE-04, PQ-10, PQ-17 |
| Q-04 | How runtimes (Python, Ollama) are installed | On first use from the catalogue (proposed), or in the installer | TE-06, PQ-17, owner |

## Phase 8 note (2026-12-12)

Not built in the MVP: no gated feature has passed (MS-08, ROADMAP §6). ARC-21 builds only the encoder and memory probe export needs (ARCHITECTURE §16.2).

---

## Change history

| Date | Change |
|---|---|
| 2026-12-11 | Placeholder created in Phase 5 (owner-approved) |
| 2026-12-11 | Written in Phase 5, Stage F: a catalogue built into the app, the licence gate, compatibility badges, verified and resumable downloads, installation, test, removal, updates, hardware detection, tests, open questions |
| 2026-12-11 | Stage H: the licence record points to LICENSES §4 |
| 2026-12-12 | Phase 8 note added |
