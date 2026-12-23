# Phase 15 · Milestone 15.0: voice and lip sync audit and architecture proposal

Written for the project owner, who decides the scope of Phase 15. Audit only: no application code, schema, dependency or decision entry was changed, no model was downloaded, and no model was run.

- **Status:** the seven recommendations in §13 APPROVED by the owner, 2026-12-24 ("yes, approve all of section 13, write the 15.A slice plan"). No code is approved yet: the next step is [P15_SLICE1_PLAN.md](P15_SLICE1_PLAN.md) · **Date:** 2026-12-23 · **Source checked:** `main` at `ff5e713`, with uncommitted DEV-214 work from another session in the tree.
- **Brief:** the Phase 15 prompt ("Advanced Voice, Lip Synchronization and Multilingual Support"), §70 and §82: complete Milestone 15.0 and stop for review.
- **Start:** the owner started Phase 15 on 2026-12-23.
- **Languages:** Khmer and English only (owner, 2026-12-23). The brief's Korean items are out of scope. Korean support the app already has is left as it is.
- **Readiness:** **NOT READY for the brief as written; READY WITH CONDITIONS for a small first slice** (§1).
- **IDs:** `P15-xx` are proposal labels. No feature, task or decision ID was created.
- **Agents used:** one read-only web page reader, for the alignment sources in §7.

## 1. Result in brief

1. **You can already make a talking video.** A Khmer script becomes voices, a staged scene, captions and an MP4 ([P13_SLICE1_REPORT.md](../../P13_SLICE1_REPORT.md) §1).
2. **The weakest part is the mouth.** It opens and shuts every 4 frames for the whole length of a line, including pauses (`app/src/shared/commands/production.ts:109`). It does not listen to the sound.
3. **Recommendation:** build "mouths follow the sound" first (15.A): moving while there is sound, shut when there is silence. It needs no model, no download and no project format change, and it works for Khmer, English and imported recordings.
4. **It is not real lip sync.** It does not shape the mouth for each speech sound, and the app should never call it that.
5. **Real lip sync for Khmer is not available off the shelf.** None of the alignment tools checked offers Khmer with a clear licence (§7).

**Conditions for 15.A:**

- DEV-214 closes first. The screen of the other session showed its automated tests passing; that was **not verified here**. Your own run and the slice report are still open.
- You approve a short screen proposal before any code, because a new control changes the approved design.

**Why not ready for the full brief:**

- The Khmer listening test (TE-05) and the lip sync accuracy check (TE-13) have not been run.
- There is no project migration, so a change to the project format needs that built first.
- Voices can be generated only in the development build (DEC-039).

## 2. Where the brief and the repository disagree

| The brief assumes | The repository shows | Source |
|---|---|---|
| Phase 14 is complete | Its first slice is open at DEV-214; later slices are not approved | [DEV-214.md](DEV-214.md) |
| A model manager and a Python worker to reuse | One process for one voice engine; no model manager | `app/src/main/supervisor/voxcpm.ts`; [MODEL_MANAGEMENT.md](../../04-engines/MODEL_MANAGEMENT.md) |
| Speech recognition, alignment and lip sync to improve | None is built | §3 |
| Subtitle tracks exist | Captions are ordinary text layers; no subtitle track or SRT file | `production.ts:306`; `project.ts:136` |
| An AI Director to extend | Fixed staging rules; no model directs | [P13_SLICE1_REPORT.md](../../P13_SLICE1_REPORT.md) §1 |
| Releases and release tags | Version 0.1.0, used on your Mac only | CLAUDE.md |
| Korean as a target language | Out of scope by your decision | Header |

### Phase 14 readiness items (brief §7)

| Item | State |
|---|---|
| Version and release baseline | 0.1.0; no release |
| Characters, rig, import, packages | Built (DEV-210 to DEV-213, approved) |
| Expressions and mouth images | 8 expression and 7 mouth slots; you supply the images (`project.ts:105`) |
| Audio tracks and MP4 export | Built |
| Subtitles; AI Director | Not built |
| Regression results | DEV-213 evidence: 1622 unit and component tests in 96 files; 175 end-to-end passed, 1 skipped. Not re-run here |
| Defects | Searched by keyword in [KNOWN_ISSUES.md](../../08-decisions/KNOWN_ISSUES.md): KI-21 (nobody has rated voices or lip sync), KI-42 (rotated photos drawn stretched) and KI-44 (the Cut out tab). None blocks 15.A |

## 3. What exists today

| Component | Class | Today | Evidence |
|---|---|---|---|
| Voice engine (VoxCPM2) | **REUSE** | `voxcpm` 2.0.3 (149 packages), pinned weights of about 5 GB, offline, checksum-checked; loads in 67.5 s; about 2.5 times slower than real time; development build only | `app/sidecars/voxcpm/voxcpm_sidecar.py`; [VOICE_SETUP.md](../VOICE_SETUP.md) |
| Provider interface | **EXTEND** | `VoiceEngine` exists; the project format allows only `voxcpm2` | `app/src/main/voice/service.ts:11`; `project.ts:208` |
| Other TTS engines; model manager | **NOT IMPLEMENTED** | Piper was an experiment only | [voice README](../../../experiments/voice/README.md) |
| Script, speakers, lines, takes | **REUSE** | Named speakers, a voice each, regenerate only changed lines | [VOICE_SETUP.md](../VOICE_SETUP.md) §5 |
| English lines | **EXTEND** | Saved as Khmer (nothing reads the field yet); warned "no Khmer script"; a full stop is not a sentence end, so text over 120 characters can be split mid-sentence | `app/src/renderer/state/voiceCommands.ts:178,212`; `app/src/shared/text/khmer.ts:10,143` |
| Emotion | **NOT IMPLEMENTED** | A field exists in the format; nothing sets or reads it | `project.ts:238` |
| Voice profiles | **EXTEND** | Per project; no library across projects | `project.ts:218` |
| Text chunking | **REUSE** | Khmer-safe; the text is never rewritten | `app/src/shared/text/khmer.ts` |
| Number, date and pronunciation handling | **NOT IMPLEMENTED** | The screen warns about Latin digits and words in Khmer lines | [VOICE_SETUP.md](../VOICE_SETUP.md) §5 |
| Audio import, playback, mix, export | **REUSE** | Trim, split, fades, gain, pan, mute, solo | `app/src/shared/commands/audio.ts`; `app/src/shared/audio/mix.ts`; `app/src/renderer/audio/engine.ts:311` |
| Waveform and loudness data | **EXTEND** | Minimum and maximum per slice, 200 slices a second (at most 400,000 a file); exists only in the window, after the audio is decoded | `mix.ts:90`; `engine.ts:279` |
| Ducking, normalising, noise removal, speed | **NOT IMPLEMENTED** | — | `mix.ts` |
| Mouth movement in staging | **REPLACE WITH JUSTIFICATION** | Fixed open and shut pattern, two shapes. Reason: it moves during silence | `production.ts:36,95,109` |
| Talk gesture | **REUSE** | The same fixed pattern for a chosen length; it has no audio | `app/src/shared/commands/gestures.ts:163` |
| Editing mouth keys by hand | **REUSE** | Mouth tracks show on the timeline; keys can be changed with undo | `app/src/renderer/features/editor/Timeline.tsx:95`; `characterKeys.ts` |
| Speech recognition, alignment, visemes | **NOT IMPLEMENTED** | Rhubarb was an experiment only (TE-13) | [lip sync README](../../../experiments/lipsync/README.md) |
| Subtitle tracks and files | **NOT IMPLEMENTED** | `cues` must stay empty in format version 1 | `project.ts:294` |

## 4. Khmer and English limits

| | Khmer | English |
|---|---|---|
| Voice | VoxCPM2 only. One real run that you judged clear; the rated test is **NOT_RUN** ([VOICE_QUALITY_EVALUATION.md](../poc/VOICE_QUALITY_EVALUATION.md) §4) | VoxCPM2; no rating bar set, not judged. Piper is faster but GPL-3.0 and evaluation only |
| App support | Built for it | Text is accepted, but treated as Khmer (§3) |
| Numbers and dates | Write them as Khmer words (advice, not verified by listening) | Not evaluated |
| Mixed Khmer and English | Accepted; quality not rated | — |
| Speech timing | No usable licensed aligner found (§7) | Rhubarb, accuracy **NOT_RUN** |
| Cloning | Not built, and refused on purpose (§9) | Same |

## 5. Scope and priorities

S, M, L are relative size, not time. "No change" means the project file format stays at version 1.

| ID | What you get | Problem today | Priority | Size |
|---|---|---|---|---|
| P15-01 | Mouths follow the sound, in AI Studio and on any voice clip | Mouths move during silence | P0 | M |
| P15-02 | English lines are handled as English: saved as such, no Khmer warnings, split at full stops | §3, "English lines" | P0 | S |
| P15-03 | Use your own recording as a dialogue line, with staging and captions | A take must name the voice engine and its settings (`project.ts`, `TakeSchema`), and staging refuses other audio (`production.ts:82`). Until then, P15-01 covers an imported clip placed by hand | P1 | M |
| P15-04 | Save subtitles as an SRT file, from the lines and their times | No subtitle file | P1 | S |
| P15-05 | Music lowers itself under speech | Manual volume only | P1 | M |
| P15-06 | Mouth shapes for speech sounds, English first | Two shapes only | P2 | L |
| P15-07 | Pronunciation dictionary | Retype words to fix them | P2 | M |
| P15-08 | Editable subtitle tracks | Captions are loose text layers | P2 | L |
| P15-09 | A second local voice engine | One engine, too heavy for small machines | P3 | L |
| P15-10 | Translation and dubbing | None | P3 | L |
| P15-11 | Voice cloning with consent (VOICE-08) | None | P3, separate decision | L |

| ID | Depends on | Feasible | Languages | Model and memory | Format | Security, privacy, licence |
|---|---|---|---|---|---|---|
| P15-01 | Decoded audio (built) | Yes | Any | None | No change | No new input or file |
| P15-02 | — | Yes | Both | None | No change (the field exists); the language is found from the script, and can be corrected | None |
| P15-03 | P15-01, migration | Yes | Both | None | **Version 2** | A recording of a person needs their permission |
| P15-04 | P15-02 | Yes | Both | None | No change | One new write channel, for your approval |
| P15-05 | — | Yes | Any | None | No change only if worked out during playback and export; an editable volume curve needs **version 2** | None |
| P15-06 | TE-13 labels | English: likely. Khmer: not shown | English first | Rhubarb, small | No change if saved as mouth keys | MIT; unsigned Intel binary (§10) |
| P15-07 | Migration | Yes | Both | None | **Version 2** | None |
| P15-08 | Migration | Yes | Both | None | **Version 2** | SRT import would be untrusted input |
| P15-09 | Model manager | Khmer candidate not found | English | Not measured | **Version 2** (engine list) | Licence check per model and voice |
| P15-10 | Translation model | Unknown | Both | Not measured | **Version 2** | Licence check |
| P15-11 | Consent records | Model supports references | Both | VoxCPM2, 11.67 GB | **Version 2** | Highest risk in the phase |

## 6. Architecture proposal

### 15.A: mouths follow the sound

```text
Voice clip (generated or imported) ─▶ loudness over time (from the waveform data)
   ─▶ pure rule: a mouth shape per video frame ─▶ ordinary mouth hold keys
   ─▶ preview, edit by hand, MP4 (all unchanged)
```

| Point | Proposal |
|---|---|
| The rule | A pure function in `app/src/shared`. Shut in silence. During sound, keep opening and closing: close at dips in loudness, and never stay open longer than a set time. Each shape holds at least 2 frames. Loudness is compared with the clip's own peak |
| Input | The window decodes the audio and passes the loudness values into the pure function, as staging already passes character sizes |
| Where it runs | AI Studio staging, replacing the fixed pattern; and an action for a chosen character and voice clip. The Talk gesture keeps the fixed pattern |
| Result | The same hold keys as today, on `swap.<mouthSetId>`, so preview, export, undo and the timeline need no change |
| Trimmed clips | The rule reads from the clip's trim point |
| Your hand edits | Running it again replaces the mouth keys inside that clip's time, in one undo step, after it says so. The format cannot mark a key as edited by you |
| New dependencies, IPC, files | None |

**Limits:** background noise or music inside a recording holds the mouth open; two shapes only.

### Later slices

- **Lip sync** stays a separate one-shot process, as designed in [CHARACTER_ENGINE.md](../../04-engines/CHARACTER_ENGINE.md) §5.
- **Format version 2** is built once, with migration, backup and fixture tests first ([PROJECT_SCHEMA.md](../../03-architecture/PROJECT_SCHEMA.md) §11).
- **One model at a time.** VoxCPM2 took 11.67 GB of GPU memory on this 18 GiB Mac (TE-05).

### Proposed format version 2 changes (15.D or later)

| Change | For |
|---|---|
| Fill `lexicon` | P15-07 pronunciation dictionary |
| Fill `cues` | P15-08 subtitle tracks |
| Mouth cues on a take, and `Take.lipSync` (offset, hand-edited mark) | P15-06 |
| Recorded takes, without engine settings | P15-03 |
| A longer engine list, with settings per engine | P15-09 |
| Consent records | P15-11, only if cloning is approved |
| Volume curve on an audio clip | P15-05, only if it must be editable |

## 7. Models and tools

Accessed 2026-12-23. **Nothing new was tested.** "Recorded" rows come from [TECH_STACK.md](../../03-architecture/TECH_STACK.md) §6.4 and were not re-read.

| Use | Candidate | Finding | Status | Assessment |
|---|---|---|---|---|
| Voice | VoxCPM2 | Lists Khmer and English. Weights Apache-2.0 with use restrictions; code licence not verified | Recorded; TESTED (TE-05) | Keep |
| Voice, English | Piper 1.9.0 | GPL-3.0-or-later; no Khmer voice | Recorded; TESTED | Evaluation only |
| Voice | MMS-TTS, F5-TTS, XTTS-v2 | Non-commercial or restrictive | Recorded | Excluded |
| Khmer alignment | [kfa](https://github.com/seanghay/kfa) | README says Apache-2.0; word-level alignment; no accuracy figure | VERIFIED (README) | Hold: see next row |
| Khmer alignment model | [seanghay/khmer-forced-aligner](https://huggingface.co/seanghay/khmer-forced-aligner) | 1.26 GB `.pt` file; no model card and no licence. That kfa uses it is inferred from the names, not verified | VERIFIED (page) | **Do not download:** pickled file, no licence |
| Alignment | [WhisperX](https://raw.githubusercontent.com/m-bain/whisperX/main/whisperx/alignment.py) | No default alignment model for Khmer | VERIFIED | Not for Khmer |
| Speech sounds | [eSpeak NG](https://raw.githubusercontent.com/espeak-ng/espeak-ng/master/docs/languages.md) | Khmer is not in the language list | VERIFIED | Not for Khmer |
| Alignment | Montreal Forced Aligner | No official Khmer model seen in search; a [community recipe](https://github.com/seanghay/khmer-acoustic-model-mfa) trains one | NOT VERIFIED | Large effort |
| Recognition | faster-whisper | MIT; Khmer in the tokenizer, accuracy unknown | Recorded | Later, if dubbing is wanted |
| Lip sync | Rhubarb 1.14.0 | MIT; 9 shapes; Khmer only through its language-independent mode | TESTED (TE-13), accuracy NOT_RUN | English first |

**Downloads needed:** none for 15.A. Every later model download is asked for separately, with size, licence and source.

**This Mac** (read 2026-12-23 for Phase 14): Apple M3 Pro, 11 CPU and 14 GPU cores, 18 GiB shared memory, 77 GiB free.

## 8. Experiments and acceptance criteria

The pass rules below are proposals, written before any run.

| ID | Question | When | Proposed pass rule |
|---|---|---|---|
| POC-A | Does the mouth follow the sound? | Inside 15.A | On made tones with known silences, keys are within 1 frame of the sound's start and end, and every silence of 0.2 s or more shows a shut mouth. On real speech (the Khmer and English takes from TE-05), no open stretch is longer than the set time |
| POC-B | Does it look right on real speech? | End of 15.A | You accept one Khmer and one English video |
| TE-05 | Is the Khmer voice good enough? | Any time; you listen | The rule already agreed (§4.3 of the voice evaluation) |
| TE-13 | Are Rhubarb's shapes accurate? | Before P15-06 | Needs hand-labelled reference cues (DEV-009); within 1 frame |

**15.A is done when:** POC-A and POC-B pass; the same input gives the same keys; one undo restores the earlier mouths; save and reopen keeps them; preview and MP4 show the same mouth at sampled points; existing projects open unchanged; and the test suite passes, with the staging tests that expect the old pattern updated on purpose (`app/test/dom/production.test.tsx:223`).

15.A is **not** LIP-01. LIP-01 requires accuracy against a hand-labelled reference, which stays open.

## 9. Voice authorisation

- **Today** the app uses only its own generated voice as a reference. Main refuses imported recordings (DEV-141, condition C1).
- **Cloning would reverse that control.** It needs a consent record, a way to revoke it, protected storage and an AI label on exports (DEV-141 condition C6, open). I recommend leaving VOICE-08 Deferred.
- **P15-03 is different:** your recording is played as it is, not copied into a new voice.

## 10. Risks

| Risk | Control proposed |
|---|---|
| Loudness mouths look mechanical, or stay open through a sentence | Minimum hold and maximum open time; judged by you (POC-B); hand editing |
| Rhubarb is an Intel binary. Apple's pages, seen only as search results, say macOS 27 is the last with general Rosetta ([news](https://developer.apple.com/news/?id=w5ngl9k2), [support](https://support.apple.com/en-mk/102527)) | An arm64 build from source before P15-06 |
| Format version 2 breaks old projects | Migration, backup and fixture tests before any new collection |
| Voice used to impersonate someone | Cloning stays Deferred; consent rule kept |
| Audio or text leaving the Mac | Local processes only; no cloud fallback |
| Licences | Code and weights checked separately; release-only reviews are not planned (local use) |
| Two sessions editing the same files | One Phase 15 session writes; this audit left DEV-214's files alone |

## 11. Milestones

| Step | Contents | Brief milestones | Stops for you |
|---|---|---|---|
| 15.0 | This document | 15.0 | Yes |
| **15.A** | P15-01 and P15-02 (recommended first slice) | 15.8, 15.9 (simplest level), 15.2 (part) | Screen proposal and slice plan; each task; the result |
| 15.B | P15-04, P15-05 | 15.10, 15.11 (part) | Each |
| 15.C | P15-06, English first | 15.7 to 15.9 | Labels; pass rule; result |
| 15.D | Format version 2, then P15-03, P15-07 and P15-08 | 15.3, 15.6, 15.11 | Format change; result |
| Later | P15-09 to P15-11 | 15.1, 15.5, 15.11 to 15.13 | Each |

This differs from the brief's §71 first slice in two places: speech timing is loudness only, and the subtitles are the existing captions, not a subtitle track. The brief's final report, `VOICE_ENGINE_READINESS_REPORT.md`, is written after the last approved milestone.

## 12. Verified and not verified

- **Read:** the brief (§1 to §17, §28, §34 to §39, §65, §71, §73 to §77 and §82; the rest by heading only), the voice and lip sync experiment READMEs, VOICE_SETUP, the voice evaluation, the Phase 13 slice 1 report, the project format, the staging and voice service code. **Searched or read in part:** the audio, mixing, timeline and Voiceover screen code, TECH_STACK, LICENSES, FEATURES, CHARACTER_ENGINE and AUDIO_ENGINE. The brief's full reading list (§6) was not read.
- **Not run:** the app, its tests, type checks or any model. Another session was using the build.
- **Not verified:** kfa's current version and dependencies (its package page could not be loaded), any alignment quality, English voice quality, and the DEV-214 results.

## 13. Needs your approval

| # | Question | Recommendation |
|---|---|---|
| 1 | Start Phase 15 with 15.A only: mouths follow the sound, and English lines handled as English? | Yes |
| 2 | Close DEV-214 before any 15.A code? | Yes |
| 3 | Keep the project format unchanged in 15.A? | Yes |
| 4 | Replace the fixed mouth pattern in AI Studio with the sound-driven one? | Yes |
| 5 | Keep lip sync for speech sounds (15.C) until reference cues are labelled and TE-13 passes? | Yes |
| 6 | Keep voice cloning (VOICE-08) Deferred? | Yes |
| 7 | Run the Khmer listening test while 15.A is built? | Yes; only you can do it |

After approval, the next outputs are the 15.A slice plan and a short screen proposal, both before any code.

---

## Change history

| Date | Change |
|---|---|
| 2026-12-23 | Created: Milestone 15.0 audit and proposal (draft for the owner) |
| 2026-12-24 | The owner approved all of §13; the 15.A slice plan and screen proposal written |
