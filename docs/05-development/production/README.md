# Production records: how test videos are recorded and judged

Written for the project owner and for AI sessions that work on Phase 16B. One page per test project; this page holds the rules they share.

- **Status:** in use since 2026-12-25 (Phase 16B plan approved, [P16B_PLAN.md](../tasks/P16B_PLAN.md) §8 and §13) · **Task:** [DEV-250](../tasks/DEV-250.md)
- **Pages:** [project-01.md](project-01.md) · [reference-video.md](reference-video.md) with [paper-puppet-pack.md](paper-puppet-pack.md) · [fantasy-video-assessment.md](fantasy-video-assessment.md) with [throne-room-pack.md](throne-room-pack.md) · stories, prompts and shot lists in [P16B_PRODUCTION_PACK.md](../tasks/P16B_PRODUCTION_PACK.md)

## 1. What goes where

| In this repository (public) | In a folder on the owner's Mac, outside the repository |
|---|---|
| Script, prompts, shot list, measurements, scores, issue numbers | Pictures, voices, music, project folders, character files, videos, screenshots |
| The checksum of each video that was judged | The video itself |

Never write a home folder path, a name or an email address in these pages.

## 2. Rules

1. The app makes and exports the video. FFmpeg and scripts only **inspect** the file.
2. One project uses one version of the app. Its commit is written on the page.
3. A result that nobody measured or watched stays "not done". It is never guessed.
4. The owner's scores and the measured facts are kept apart.

## 3. Problems found

Every problem gets a row in [KNOWN_ISSUES.md](../../08-decisions/KNOWN_ISSUES.md), classified as in [ISSUE_MANAGEMENT.md](../../09-maintenance/ISSUE_MANAGEMENT.md). In Phase 16B the row also names the **project and shot**, what was expected, what happened, and the steps to repeat it.

| Brief (§23) | Register | What happens |
|---|---|---|
| P0: data loss, security, app unusable | P0 | Work stops. Investigate, then a fix with the owner's approval |
| P1: blocks the video or its export | P1 | The same |
| P2: major quality or usability limit | P2 | Goes to the 16C list, or 16D for speed and stability |
| P3: minor improvement | P3 | The same |
| P4: optional | — | Product backlog |

A problem with a usable way round it is P2, not P1.

## 4. Technical check of a video

Run on the Mac, in the folder that holds the video. The commands only read the file. They were tried on 2026-12-25 on Windows with a made-up 4-second clip that ends in black, and found the size, frame count, sound level and black part correctly.

```bash
# size, frame rate, codecs, length, number of frames
ffprobe -v error -count_frames -show_entries stream=codec_type,codec_name,width,height,r_frame_rate,nb_read_frames,sample_rate,duration -show_entries format=duration,size -of default=noprint_wrappers=1 video.mp4

# black parts, silent parts, loudness and highest peak
ffmpeg -hide_banner -nostats -i video.mp4 -vf blackdetect=d=0.05:pix_th=0.10 -af silencedetect=n=-50dB:d=0.5,ebur128=peak=true -f null - 2>&1 | grep -E "black_start|silence_|I:|Peak:"

# checksum
shasum -a 256 video.mp4
```

| Check | Wanted |
|---|---|
| Picture | H.264, 1920 × 1080, 30/1 |
| Frames | Length in seconds × 30 |
| Sound | AAC, as long as the picture |
| Black parts | Only where the shot list has a fade |
| Highest peak | Below 0 dBFS. At or above 0, the sound may distort |

## 5. Quality scores

**1** unusable · **2** major improvements needed · **3** acceptable with noticeable limits · **4** good · **5** excellent for this style. Every score needs a reason, and nobody scores a video they have not watched to the end.

The 15 points: character consistency, facial expressions, movement, rigging, mouth movement, backgrounds, composition, camera, story clarity, dialogue, sound mix, captions, transitions, visual consistency, export quality.

---

## Change history

| Date | Change |
|---|---|
| 2026-12-25 | First version (DEV-250) |
| 2026-12-25 | Pages: link to paper-puppet-pack |
| 2026-12-25 | Pages: links to fantasy-video-assessment and throne-room-pack |
