# User stories

The MVP work, written as stories from the personas' point of view. Each story has:
- the features it covers;
- its tier;
- acceptance criteria written as Given / When / Then.

Detailed criteria per feature are in [FEATURES.md](FEATURES.md) §8. The stories add the user's view and are not a second copy of them.

- **Status:** DRAFT · **Responsible role:** Product Manager · **Approver:** project owner · **Date:** 2026-12-11
- **Related:** [PRD.md](PRD.md) (personas PER-01 to PER-03) · [USER_FLOWS.md](USER_FLOWS.md) · [MVP_SCOPE.md](MVP_SCOPE.md) · [TRACEABILITY_MATRIX.md](../06-quality/TRACEABILITY_MATRIX.md)

## 1. Conventions

- **IDs:** US-nn, never renumbered.
- **Scope:** there is one story or more for every Must and Should feature. Could and Deferred features get stories when they are scheduled.
- **Tiers:** the tier is the feature's tier from [FEATURES.md](FEATURES.md). A story that spans tiers is split.
- **Voice:** "As PER-01" means the Classroom explainer maker ([PRD.md](PRD.md) §3).
- **Estimates:** none are given here. Sizing happens in [TASKS.md](../05-development/TASKS.md).

## 2. Projects and assets

| ID | Story | Features | Tier |
|---|---|---|---|
| US-01 | As PER-01, I want to create a project with the right size and frame rate for my platform, so that my video exports correctly without extra steps | PROJ-01 | Must |
| US-02 | As any user, I want my work saved reliably and to see when it is saved, so that I never lose work without knowing | PROJ-03 | Must |
| US-03 | As any user, I want my work recovered after a crash, so that a crash costs me minutes, not hours | PROJ-04 | Must |
| US-04 | As PER-02, I want to find and reopen recent projects quickly, so that I can switch between clips | PROJ-02 | Must |
| US-05 | As PER-01, I want to move a project to another computer and have it open intact, so that I can work at school and at home | PROJ-05 | Must |
| US-06 | As any user, I want to import my images and audio and be told exactly which files failed and why, so that I know what to fix | ASSET-01, ASSET-02 | Must |
| US-07 | As any user, I want to rename, replace and delete assets with undo, so that my library stays tidy without risk | ASSET-03 | Must |

**Acceptance criteria:**
- **US-01:**
  - Given Home, when I choose a preset and a folder and click Create, then the editor opens on a project with that size and fps, and the project folder exists.
  - Given an invalid name or an unwritable folder, when I click Create, then I see the reason inline and nothing is created.
- **US-02:**
  - Given unsaved edits, when I press Ctrl+S, then the header shows Saving… and then Saved with the time.
  - Given a full or read-only disk, when I save, then I see "Save failed" with the reason, and my previous file is intact.
- **US-03:** Given edits made after the last save, when the app is killed and relaunched, then I am offered a recovery no older than one autosave interval, and I can accept or discard it.
- **US-04:**
  - Given projects opened before, when I relaunch, then they are listed newest first.
  - Given a project whose folder is missing, then it is marked missing and offers Locate.
- **US-05:**
  - Given a project with copied media, when I move the folder to another drive and open it, then no media is missing.
  - Given linked media that is missing, then I see a badge and can relink it.
- **US-06:** Given a batch with supported and unsupported files, when I import, then the supported files appear with thumbnails or durations, and a message names each rejected file and why.
- **US-07:** Given an asset used in a scene, when I delete it, then I am warned that it is in use, and Undo restores the asset and its uses.

## 3. Characters

| ID | Story | Features | Tier |
|---|---|---|---|
| US-08 | As PER-01, I want to create a character from one picture, so that I can put a speaker on screen quickly | CHAR-01, CHAR-07 | Must |
| US-09 | As PER-03, I want to build a cut-out character from part images with pivots and parent links, so that I can animate arms and heads | CHAR-02 | Must |
| US-10 | As PER-01, I want expression and mouth sets that I switch with keys, so that my character can react and talk without drawing frames | CHAR-03 | Must |
| US-11 | As PER-01, I want to remove the background from a photo or drawing, and to fix the mask, so that I can use my own artwork as a character | CHAR-05 | Should (TE-06) |
| US-12 | As any user, I want to see what a character still needs before I add it, so that I am not surprised in the editor | CHAR-06 | Should† |
| US-46 | As PER-02, I want a character made of whole pose images that I switch by key, so that I can use art drawn as separate poses | CHAR-04 | Should† |

**Acceptance criteria:**
- **US-08:** Given one image, when I create a Static character and click Add to scene, then one character layer appears at the playhead's scene, on the canvas and the timeline, as one undo step.
- **US-09:** Given five part images, when I set pivots and parent the arm to the body, then rotating the body rotates the arm about the body's pivot at every frame.
- **US-10:** Given a mouth set with the design's seven shapes, when I add hold keys for mouth shapes, then the mouth changes exactly at those frames in the editor, in Preview and in the export.
- **US-11:**
  - Given an imported image, when I run background removal, then it runs as a task with progress and Cancel.
  - When the task completes, a transparent PNG with an editable mask is saved in the project.
  - If the task fails, I see the error and Retry.
- **US-12:** Given a cut-out character without a mouth set, when I open it, then the checklist names that step, and Add to scene explains what is missing.
- **US-46:** Given a pose set of three images, when I add hold keys for poses, then the image changes exactly at those frames in the editor, Preview and the export.

## 4. Animation, camera and timeline

| ID | Story | Features | Tier |
|---|---|---|---|
| US-13 | As PER-03, I want layers whose order is the same on the canvas, in the layer list and on the timeline, so that what I reorder is what I see | ANIM-01, TIME-01 | Must |
| US-14 | As any user, I want to move, resize and rotate objects on the canvas or by typing values, so that I can be quick or precise | ANIM-02 | Must |
| US-15 | As PER-03, I want keyframes with easing for every animatable property, so that motion looks natural and stays editable | ANIM-03 | Must |
| US-16 | As PER-01, I want to apply a ready-made motion and then adjust it, so that I get movement without learning keyframes | ANIM-04 | Must |
| US-17 | As PER-01, I want text layers in Khmer, Korean or English that look right in the export, so that my lesson is readable | ANIM-05, SYS-06 | Must |
| US-18 | As PER-02, I want camera pans, zooms and rotations, so that my clip feels dynamic | CAM-01, CAM-02 | Must |
| US-19 | As any user, I want to move, trim and split clips with snapping, so that timing is exact | TIME-02 | Must |
| US-20 | As any user, I want to play, scrub and step through my video and hear audio in sync, so that I can judge timing | TIME-03, AUDIO-01, ANIM-07 | Must |
| US-21 | As PER-02, I want to mark an in/out range once and have Preview and Export use it, so that I export exactly the part I checked | TIME-04, TIME-06, EXPORT-03 | Must |
| US-22 | As any user, I want undo and redo for every edit, in any editor, so that I can experiment safely | TIME-05 | Must |
| US-23 | As PER-01, I want to split my video into named scenes, so that I can find parts and export one scene | STORY-01 | Should† |

**Acceptance criteria:**
- **US-13:**
  - Given two character layers, when I drag one above the other in Layers, then the canvas order and the track order change together.
  - One Ctrl+Z restores both.
- **US-14:**
  - Given a selected layer, when I drag a handle or type a value in the inspector, then both change the same stored value.
  - Arrow keys nudge the layer.
  - A locked layer refuses edits and says why.
- **US-15:** Given keys with ease in-out, when I move the playhead to any frame, then the inspector shows the evaluated value, whatever I played before.
- **US-16:**
  - Given a character layer, when I apply a motion preset, then editable keys are added over the chosen range, as one undo step named after the preset.
  - Changing the preset's speed changes the keys as documented.
- **US-17:**
  - Given a text layer with a Khmer line and a Korean line, when I export, then neither line shows missing glyphs or broken clusters in the video.
  - The check uses a reference image and a native reader.
- **US-18:**
  - Given the camera layer, when I key zoom from 100 % to 150 % and rotation within ±15°, then Camera view shows the exported framing.
  - The camera cannot be deleted.
- **US-19:**
  - Given snapping on, when I trim or split a clip, then the edit lands on a frame.
  - An overlap on one track is refused with a message.
- **US-20:** Given a project with dialogue, when I play in the editor or Preview, then the audio and the picture stay within one frame of each other.
- **US-21:**
  - Given I at 00:03:00 and O at 00:12:00, when I open Export, then the range is Custom 00:03:00–00:12:00.
  - Preview loops that range.
  - Alt+X clears the range everywhere.
- **US-22:**
  - Given 20 edits across the canvas, the timeline and the inspector, when I undo 20 times, then the project equals the starting state.
  - Redo reapplies the edits.
  - The Edit menu names the next undo.
- **US-23:** Given one scene, when I add a scene at the playhead and rename it, then the timeline ruler, Preview and Export's scene picker show the new name without reload.

## 5. Audio, voice and lip sync

| ID | Story | Features | Tier |
|---|---|---|---|
| US-24 | As any user, I want to trim, split and set the volume of audio clips, so that narration and music fit the picture | AUDIO-02 | Must |
| US-25 | As PER-02, I want simple track volume and a music dip under speech, so that speech stays clear | AUDIO-03 | Should† |
| US-26 | As PER-01, I want to type dialogue lines, assign speakers and generate English voices on my computer, so that I do not need to record narration | VOICE-01, VOICE-02, VOICE-05 | Should (TE-05) |
| US-27 | As PER-01, I want to compare takes and send the approved ones to the timeline at the right time, so that the voice matches the scene | VOICE-03, VOICE-04 | Should (TE-05) |
| US-28 | As PER-01, I want Khmer and Korean voices if they sound good enough, so that I can make lessons in my students' language | VOICE-06 | Should (TE-05 language gate) |
| US-29 | As PER-01, I want mouth shapes keyed automatically from the voice, and to fix them, so that characters look like they speak | LIP-01, LIP-02 | Should (TE-13) |

**Acceptance criteria:**
- **US-24:** Given an audio clip, when I trim, split or change its gain, then I hear the change in playback and in the export.
- **US-25:** Given a music track and a voice track, when I enable ducking, then the music level dips under speech in Preview and in the export.
- **US-26:**
  - Given lines without audio, when I click Generate missing, then each line shows its own progress, and Stop halts the remaining lines.
  - Generation makes no network request.
- **US-27:**
  - Given an approved take, when I send it, then a clip appears on the Voiceover track at the line's time.
  - A clip I have trimmed is not replaced without asking.
- **US-28:** Given a language that failed the TE-05 listening test, then its voices are shown as unavailable, with the reason, and are never attempted.
- **US-29:**
  - Given a voice clip on a cut-out character with a mouth set, when I run lip sync, then mouth keys appear within the TE-13 tolerance.
  - I can move or change any key, with undo.

## 6. AI Director

| ID | Story | Features | Tier |
|---|---|---|---|
| US-30 | As PER-03, I want to describe a change in words and see a plan before anything changes, so that AI helps without surprising me | AI-01, AI-02 | Should (TE-04) |
| US-31 | As any user, I want to know that AI runs only on my computer unless I choose otherwise, so that my work stays private | MODEL-04 | Must |

**Acceptance criteria:**
- **US-30:**
  - Given a prompt, when the plan arrives, then nothing in the project has changed.
  - Each step is listed, and blocked steps give their reason.
  - Apply changes the project in one undo step.
  - An invalid plan is rejected with its reasons.
- **US-31:**
  - Given Local only (the default), when I use any AI feature, then network monitoring shows no AI inference or upload request.
  - Model downloads and update checks start only when I start them.

## 7. Export, tasks and models

| ID | Story | Features | Tier |
|---|---|---|---|
| US-32 | As PER-02, I want to export an MP4 with a platform preset, so that I can upload it anywhere | EXPORT-01, EXPORT-02 | Must |
| US-33 | As any user, I want to be warned about missing media before exporting, so that I do not waste a render | EXPORT-05 | Must |
| US-34 | As any user, I want to see, cancel and retry exports and other jobs in one place, so that I stay in control of long work | EXPORT-04, TASK-01, TASK-03 | Must |
| US-35 | As PER-01, I want background jobs to leave the editor usable on my laptop, so that I can keep working | TASK-02 | Must |
| US-36 | As PER-03, I want to see my real hardware and which models it can run, so that I install only what works | MODEL-01, MODEL-02 | Should |
| US-37 | As any user, I want model downloads that resume, verify and tell me the disk space needed, so that a large download does not fail silently | MODEL-03 | Should |

**Acceptance criteria:**
- **US-32:**
  - Given the YouTube 1080p preset, when the export completes, then the file plays at 1920×1080, the project fps and the expected length, with audio in sync within one frame.
  - On a machine without a hardware encoder, the software encoder is used.
- **US-33:** Given a used asset whose file is missing, when I open Export, then the export is blocked and the missing items are listed with a way to relink them.
- **US-34:**
  - Given a running export, then the editor popover, the Task center and the Export Manager show the same name, status and progress.
  - Cancel removes the partial file.
  - A failure shows the error and Retry.
- **US-35:** Given an export and an AI job, when both are queued, then jobs above their class limit wait as queued, and playback in the editor stays within the minimum-tier target.
- **US-36:** Given the Models screen, then CPU, GPU, VRAM, RAM and disk match the operating system's own tools, and incompatible models are marked with the reason.
- **US-37:**
  - Given an interrupted download, when I resume it, then it continues from where it stopped.
  - A file whose checksum does not match is never installed.

## 8. Navigation, shortcuts, notifications and settings

| ID | Story | Features | Tier |
|---|---|---|---|
| US-38 | As any user, I want Back, links and deep links that open the right tab and item, so that I never get lost | SYS-02 | Must |
| US-39 | As PER-03, I want one set of shortcuts that I can rebind, with conflicts shown, so that my muscle memory works | SYS-03 | Must |
| US-40 | As any user, I want one kind of notification, with Undo where it makes sense, so that I notice outcomes and can reverse them | SYS-04 | Must |
| US-41 | As PER-01, I want a guided list of steps that shows what is done and what is next, so that I know how to finish a video | SYS-08 | Must |
| US-42 | As any user, I want settings for folders, autosave and undo depth that persist, so that the app fits my machine | SYS-05 | Must |
| US-43 | As PER-01, I want a first-run setup that checks my hardware and storage, so that the app starts well configured | SYS-09 | Should† |
| US-44 | As a keyboard or screen-reader user, I want every frequent task reachable by keyboard and every status announced, so that I can use the app without a mouse | SYS-01 (FR-18) | Must |
| US-45 | As any user, I want to install and update the app easily and keep my data, so that updates are safe | SYS-11 | Must† |
| US-47 | As PER-03, I want resizable panels and saved workspace layouts, so that the editor fits the task and my screen | SYS-07 | Should† |

**Acceptance criteria:**
- **US-38:**
  - Given a failed task, when I click Fix, then the owning screen opens at the right tab and item.
  - Alt+← returns to where I was.
- **US-39:**
  - Given I rebind Split to Ctrl+B, then S no longer splits.
  - Assigning a key that is in use shows the conflict before saving.
- **US-40:**
  - Given I delete a layer, then one toast offers Undo, and Undo reverses exactly that deletion.
  - Screen readers announce the toast.
- **US-41:**
  - Given a project with imported assets, then the Assets step shows as done, from project data, with an icon and text.
  - Steps unavailable in the MVP are disabled and explain why.
- **US-42:** Given I change the autosave interval, when I relaunch, then the new interval is in effect, and it is stored in app settings, not in the project.
- **US-43:** Given the first launch, when I complete setup, then the storage folders exist and are writable, and the hardware panel shows real values.
- **US-44:**
  - Given only a keyboard, then I can complete the MVP scenario in [MVP_SCOPE.md](MVP_SCOPE.md) §4, apart from freehand canvas drawing.
  - Every dialog traps and returns focus (REQ-12 AC2).
- **US-45:** Given an installed version with projects and models, when I install an update, then projects, settings and models remain.
- **US-47:**
  - Given I resize the timeline and switch workspaces, when I return, then each workspace keeps its own panel sizes.
  - Every workspace offered in Settings exists in the editor (REQ-04 AC5).

## 9. Coverage

- **Count.** A script over this file on 2026-12-11 counted 47 stories: 33 Must and 14 Should. The script reads the tier column of the story tables.
- **Must and Should features without a story:** none. The same script compares the Features column with the Must and Should rows of [FEATURES.md](FEATURES.md); all 65 are covered. The full mapping is in [TRACEABILITY_MATRIX.md](../06-quality/TRACEABILITY_MATRIX.md).

---

## Change history

| Date | Change |
|---|---|
| 2026-12-11 | Created in Phase 5 |
