# Troubleshooting

How the application should behave, and what the user or support can do, when common problems occur. **The application does not exist yet.** Every entry describes the **planned behaviour** that the production build must implement; none of it can be tried today.

- **Status:** DRAFT (planned behaviour) · **Responsible role:** QA Engineer · **Date:** 2026-12-11
- **Related:**
  - [USER_GUIDE.md](USER_GUIDE.md) · [DEPLOYMENT.md](DEPLOYMENT.md) · [ARCHITECTURE.md](../03-architecture/ARCHITECTURE.md) §9–10
  - [PROJECT_SCHEMA.md](../03-architecture/PROJECT_SCHEMA.md) · [MODEL_MANAGEMENT.md](../04-engines/MODEL_MANAGEMENT.md) · [EXPORT_ENGINE.md](../04-engines/EXPORT_ENGINE.md)

## 1. Where diagnostic information is kept (planned)

| Item | Planned location (Windows) | Notes |
|---|---|---|
| Application logs | The app's user-data folder, `logs/` | Rotated. They contain no API keys, and no prompt or dialogue text unless diagnostic logging is on ([CODING_STANDARDS.md](../05-development/CODING_STANDARDS.md) §8) |
| Autosave and recovery snapshot | The app's user-data folder, `recovery/<projectId>/` (not inside the project folder; owner decision DEV-035; [PROJECT_SCHEMA.md](../03-architecture/PROJECT_SCHEMA.md) §10) | Used to offer recovery after a crash (REQ-10 criterion 2) |
| Per-job logs (export, AI) | The task's log, opened from the Task center | REQ-11: per-job logs |
| Settings | The app's user-data folder | Not inside projects (REQ-10) |

The user-data and model folders are defined in [DEPLOYMENT.md](DEPLOYMENT.md) §4.

## 2. Problems and planned responses

| Symptom | Likely cause | What the app shows (planned) | What the user can do | Requirement |
|---|---|---|---|---|
| "Save failed" | Disk full, read-only location, file locked | "Save failed" with the OS reason and Retry. No data is lost: the in-memory project stays dirty | Free space or choose another location (Save As) | REQ-10 criterion 4 |
| Offer to recover on launch | The app or the computer stopped during an edit | Recovery dialog with the autosave time | Recover, or discard the recovery copy | REQ-10 criterion 2 |
| Media shown as missing | Files moved, or a project copied without linked media | A missing-media badge and a relink dialog; export pre-flight lists the items | Relink to the new location, or copy media into the project | REQ-10 criterion 3; REQ-11 |
| Project will not open | Newer schema version, or a damaged file | Exact reason. A newer format is refused with the required app version; a damaged file offers the last autosave | Update the app, or recover from autosave or backup | [PROJECT_SCHEMA.md](../03-architecture/PROJECT_SCHEMA.md) §11 |
| Export fails | Encoder unavailable, disk full, invalid settings, FFmpeg error | The FFmpeg error summary with Retry; the partial file is removed | Change the encoder or preset, free space, retry | REQ-11 criterion 3 |
| Export unexpectedly slow | No hardware encoder; software fallback in use | The encoder in use is shown in the export details | Choose a lighter preset or lower resolution | [EXPORT_ENGINE.md](../04-engines/EXPORT_ENGINE.md) |
| AI feature shows "Not available on this computer" | Hardware below the model's requirement | Real detected hardware and the model's requirement | Choose a smaller model or another feature path | REQ-08 criterion 4 |
| Model download fails or is marked corrupt | Network error, or a checksum mismatch | The error, and the option to resume or retry; a corrupt file is never installed | Retry; check disk space | [MODEL_MANAGEMENT.md](../04-engines/MODEL_MANAGEMENT.md) |
| AI job fails | Out of memory, sidecar crash, invalid output | The real error, with a retry or fix path; the GPU slot is freed | Retry, close other GPU jobs, or use a smaller model | REQ-08 criterion 3 |
| AI Director plan rejected | The plan failed schema or project validation | The reasons per step; nothing is applied | Rephrase the prompt or edit the plan | [AI_ENGINE.md](../04-engines/AI_ENGINE.md) |
| No sound in preview | Track muted or not soloed, output device changed | Mute and solo state visible on tracks | Unmute, or check the output device | [AUDIO_ENGINE.md](../04-engines/AUDIO_ENGINE.md) |
| Khmer or Korean text shows boxes | Font not loaded | Should not happen: the fonts are bundled. Treat it as a defect | Report it with the log | REQ-12; DEC-001 |
| A paid cloud request was asked for | The cloud provider is enabled in Hybrid or Cloud mode | A confirmation with provider, model, data and cost | Confirm or cancel. "Local only" mode never asks | REQ-08 criterion 5 |

## 3. Reporting a problem (planned)

The app's Help menu offers a **diagnostics bundle**:
- app version;
- OS version;
- detected hardware;
- recent logs.

The user reviews it before it is saved. It never includes project media, API keys or dialogue text unless the user adds them. Nothing is uploaded automatically.

---

## Change history

| Date | Change |
|---|---|
| 2026-12-11 | Created in Phase 5 (planned behaviour only) |
| 2026-12-20 | §1: the recovery snapshot location corrected to the app data folder, as built and as the owner decided (Phase 11, Stage 11.7) |
