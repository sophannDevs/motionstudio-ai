# UI proposal · Bringing in pictures, and the character library (Phase 16A, step 1)

Written for the project owner, who approves this proposal before any code. It adds the drop area of the approved Library, three dialogs, and a few controls in Character Studio. It changes nothing under `design/`, and no application code has been changed.

- **Status:** APPROVED by the owner, 2026-12-25 ("yes, approve the plan and screen proposal with all 12 recommendations"), with the recommended answers in §9 · **Date:** 2026-12-25 · **Plan:** [P16A_SLICE1_PLAN.md](P16A_SLICE1_PLAN.md) (DEV-240 to DEV-243). Recorded as DD-36.
- **Source of truth:** SCR-03, SCR-04 and SCR-08; screenshots `03-library.png`, `characters-cutout.png`, `characters-expressions.png` and `04-characters.png` in `design/screenshots/1440x900/`. The built screens follow the reduced Library and Character Studio (DD-14, DD-20, DD-33). Same controls and colours as the rest of the app.
- **Reviewed by:** no agent.

## 1. Library: drop, folder and filters

The approved drop area arrives, with a second button for folders. The rail gets the filters that can be counted from the project.

```text
Asset Library │ Motion Library │ …                                        [Search Asset Library]
┌ Images ──────────┐ ┌ ⇪ Drop files or a folder to import ─────── [Browse…] [Folder…] ┐ ┌ Details ──────┐
│ All images    26 │ │   PNG, JPG, WebP, WAV, MP3, OGG, FLAC    [ ] Link, do not copy │ │ alex-happy.png│
│ Backgrounds    5 │ └────────────────────────────────────────────────────────────────┘ │ 1024×1536     │
│ Characters    14 │   3 selected   [Sort into a character…] [Clear backgrounds…] [×]   │ Used by       │
│ Objects        3 │ ┌────────┐ ┌────────┐ ┌────────┐ ┌────────┐                        │  Alex · Happy │
│ Not used       4 │ │☑       │ │☑       │ │☑       │ │☐       │                        │ [Rename] …    │
│ Audio ───────────│ │picture │ │picture │ │picture │ │picture │                        │               │
│ All audio      6 │ └────────┘ └────────┘ └────────┘ └────────┘                        │               │
└──────────────────┘   happy      sad       angry     village                           └───────────────┘
```

| Item | Behaviour |
|---|---|
| Drop | The area lights up while files are over it. Dropping anywhere on the Library, or on the editor's asset panel, works the same |
| Folder… | Imports the pictures and sounds directly inside the folder, not in folders below it |
| Filters | Worked out from the project: used as a background, in a character, as an object, or nowhere. A picture used twice counts in both |
| Tick boxes | Appear on hover and focus. Shift-click takes a range. Ctrl+A or Cmd+A takes all shown |
| The two buttons | Off for sounds and for missing pictures, with the reason |

**While importing:** "Importing 24 of 60" with a bar and **Stop**. Other work in the Library waits; nothing is half added.

| After importing | What you see |
|---|---|
| All good | "Imported 14 images" with **Undo**. The new pictures are selected, so the two buttons are ready |
| Some copies | "Imported 11. 3 are already in this project." with **Import anyway** |
| Some refused | A list that stays until closed: each file and its reason, for example "alex.svg: not a supported image" |
| Other files in a folder | "5 other files were skipped." |
| Stopped | "Stopped. 24 of 60 imported." with **Undo** |
| Nothing usable | "No pictures or sounds were found in that folder." |
| Over 500 files | "That is 812 files. Import at most 500 at a time." Nothing is imported |
| No project open | As today: the Library asks you to open a project first |

## 2. Sort into a character

```text
┌ Sort 6 pictures into a character ─────────────────────────────────────────────┐
│ Character  [ Alex ▾ ]      ( New character…  Name [        ] )                │
│                                                                               │
│  Picture               Use as             Label                               │
│  ▣ alex-happy.png      [Expression ▾]     [Happy ▾]      suggested            │
│  ▣ alex-sad.png        [Expression ▾]     [Sad ▾]        suggested            │
│  ▣ alex-scared.png     [Expression ▾]     [Other… ▾] [Scared   ]              │
│  ▣ alex-walk.png       [Pose ▾]           [Walk        ]                      │
│  ▣ alex-mouth-o.png    [Mouth shape ▾]    [O ▾]  Alex has one: [Replace ▾]    │
│  ▣ IMG_2041.png        [Skip ▾]                                               │
│                                                                               │
│ New faces hang from  [Head ▾]      Poses take over  [Body ▾]                  │
│ ┌ Preview ─────┐                                                              │
│ │ Alex · Happy │   Click a row to see it on the character.                    │
│ └──────────────┘                        [Cancel]  [Add 5 pictures to Alex]    │
└───────────────────────────────────────────────────────────────────────────────┘
```

| Item | Behaviour |
|---|---|
| Character | One at a time. Pictures of another character are left on Skip and sorted in a second round |
| New character… | Asks for a name. Its first picture is the one marked Pose or Body part |
| Use as | Expression, Mouth shape, Pose, Body part, Skip |
| Label | Expression: the app's eight, or Other… with your own name. Mouth shape: Rest, AI, E, O, U, MBP, FV. Pose and Body part: a name you type |
| Suggested | Comes from the file name. Always yours to change, and never applied by itself |
| A label in use | **Replace** (keeps your timeline's changes working) or **Skip** |
| Preview | The character with that picture |

| State | What you see |
|---|---|
| Two rows with one label | Both are marked: "Two pictures are Happy. Change one." The button is off |
| Alex is one picture (Static) | "Alex becomes a cut-out character, so that faces and poses can change." |
| No head to hang a face from | "Choose the part the face hangs from." |
| Pictures differ in size | "These poses are not the same size, so the character may jump. Step 2 brings tools for this." |
| Too many pictures in a set | The limit (64), and the button is off |
| Done | "Added 5 pictures to Alex" with **Undo** and **Open Alex** |

## 3. Correct a label later

On Character Studio › Expressions, each picture gets **Edit…**, beside Default and Remove:

```text
┌ Edit Happy ───────────────────────┐
│ ▣  Label  [ Happy ▾ ]             │
│    Name   [ Happy      ]          │
│    Image  alex-happy.png [Change…]│
│                 [Cancel]  [Save]  │
└───────────────────────────────────┘
```

A label that another picture has is refused: "Another picture is already Happy." Timeline changes that use the picture keep working.

## 4. Clear plain backgrounds

```text
┌ Clear plain backgrounds · 4 pictures ─────────────────────────────────────────┐
│ ▣ alex-walk.png   Ready          ┌───────────────┬───────────────┐            │
│ ▣ alex-run.png    Ready          │   Original    │   Cleared     │            │
│ ▣ mia-sit.png     Check          │               ◂▸              │            │
│ ▣ village.png     Not plain      │               │               │            │
│                                  └───────────────┴───────────────┘            │
│                                  Preview on ▦ □ ■ ■green   Zoom − 100% + Fit   │
│ Tolerance ───●──── 24            Click a leftover spot to clear it too. [Undo] │
│ Trim edge ──●───── 1 px          ( ) This picture  (•) All pictures           │
│                                                                               │
│ ☑ Use the cleared pictures where the originals are used                       │
│ Your original files are kept.            [Cancel]  [Clear 3 backgrounds]      │
└───────────────────────────────────────────────────────────────────────────────┘
```

| Picture state | Meaning |
|---|---|
| Ready | The edge is one plain colour |
| Check | Cleared, but more than 95% or less than 5% of the picture would go [A]. Look before you accept |
| Not plain | "The background is not one plain colour. Ask your image tool for a plain background, or erase it in the Cut out tab." It is left out |
| Checkerboard | The same as Not plain, with: "This looks like a painted checkerboard, not real transparency." Shown only if the pattern can be told apart reliably in tests |
| Already clear | "This picture already has a clear background." It is left out |
| Made smaller | "Larger than 2048 px, so the cleared picture is made smaller. It will not replace the original by itself." |

- **While working:** "Clearing 2 of 3" with **Stop**. Stop keeps the finished ones.
- **A failure** names the picture and the reason, with **Try again**. The others are kept.
- **Done:** "Cleared 3 backgrounds" with **Undo**. The new pictures are named "alex-walk (clear)".
- The dialog never says "AI": it is a fixed colour rule.

## 5. Character library

**In Character Studio's cast list,** a **From library…** button sits beside + New and Import.

```text
┌ Add from library ───────────────────────────────────── [Search characters] ┐
│ ┌────────┐ ┌────────┐ ┌────────┐ ┌─────────┐   Alex                        │
│ │ Alex   │ │ Mia    │ │ Sophea │ │ Damaged │   Cut-out · 9 parts           │
│ │picture │ │picture │ │picture │ │   !     │   8 expressions · 2 mouths    │
│ └────────┘ └────────┘ └────────┘ └─────────┘   6 poses · 24 files · 8.1 MB │
│                                                Source and rights: …        │
│                                                [Delete…]                   │
│                                          [Cancel]  [Add to this project]   │
└────────────────────────────────────────────────────────────────────────────┘
```

**On a character's Overview,** **Save to library…** sits beside Export character. It shows the number and size of the files, and the same "Source and rights" box as Export.

| State | What you see |
|---|---|
| No library folder yet | "Choose a folder for your library. It can be any folder on this computer." and **Choose folder…** |
| Folder not found | "Your library folder was not found. If it is on another drive, connect it." with **Try again** and **Choose folder…** |
| Empty | "No characters yet. Open a character and choose Save to library." |
| Saved | "Saved Alex to your library" with **Show** |
| The name is taken | It is saved as "Alex 2", and the message says so |
| Pictures missing | Save is off: "2 pictures are missing. Relink them first." |
| Added | "Added Alex to this project" with **Undo**. Its Overview opens. A taken name gets a number |
| Damaged | The card stays, marked "Damaged", with the reason. Only Delete works |
| Made by a newer app | The card stays, marked "Needs a newer version of MotionStudio AI" |
| Delete | The system asks first. Then "Character deleted" with Undo, and then the system Trash. Projects that use it are not affected |

**Settings › Storage › Library folder** says: "Where your characters and templates are kept. Changing it does not move them."

## 6. Keyboard and accessibility

- **Dropping always has a button beside it,** so nothing needs a mouse.
- Cards, filters and dialog rows use the arrow keys; Space ticks a card; Enter opens it.
- The before and after handle moves with the arrow keys, as the approved Cutout screen describes.
- Clearing a leftover spot needs a pointer. The Cut out tab's brushes have the same limit today.
- Dialogs start on the first field, keep the focus inside, and close with Esc. With unsaved choices, Esc asks first.
- Progress and results are announced. States are words, never colour alone.

## 7. Differences from the approved design

| Design | Proposed | Why |
|---|---|---|
| SVG, MP4, MOV and TTF in the drop area | Not listed | Not supported yet |
| Recently used, Favorites, tags, folders | Left out | The project file has no place for them |
| Categories sorted by file type and content | Filters by how a picture is used | The app does not guess what a picture shows |
| No folder button | **Folder…** | New: your brief asks for it |
| Cutout: a model, a GPU choice, Feather, "99.1% confidence" | A colour rule with Tolerance and Trim edge | No AI model is approved |
| Cutout works on one character's picture | A dialog for many pictures | New: your brief asks for batches |
| "Library: Global library" as a list on the Overview | **Save to library…** and **From library…** | A copy is clearer than a shared original: a project can never break |
| Expression pictures are fixed | **Edit…** | New: labels can be wrong |
| No sort dialog | §2 | New: you choose what each picture is |

## 8. What does not change

The Motion Library, the timeline, AI Studio, the Cut out tab, Export and Import character, audio import, and Preview and export.

## 9. Questions

| # | Question | Recommendation |
|---|---|---|
| 1 | Sort one character at a time? | Yes: it is simpler, and names are clear |
| 2 | Filters by use instead of categories you set by hand? | Yes, until the project format can hold categories |
| 3 | "Use the cleared pictures where the originals are used" ticked at the start? | Yes: undo brings the originals back |
| 4 | The library as a dialog in Character Studio, not a new tab in the Library? | Yes: you use it while building a cast |

---

## Change history

| Date | Change |
|---|---|
| 2026-12-25 | Created: the Phase 16A step 1 screen proposal, awaiting the owner's approval |
| 2026-12-25 | Approved by the owner with all recommendations |
| 2026-12-25 | §1 built without dropping, filters, tick boxes and the two buttons (DEV-240); as built in [SCREEN_SPECIFICATIONS.md](../../02-design/SCREEN_SPECIFICATIONS.md) SCR-03 |
| 2026-12-25 | §2, §3, and the filters, tick boxes and buttons of §1 built (DEV-241); as built in SCREEN_SPECIFICATIONS SCR-03 and SCR-04 |
| 2026-12-25 | §4 built (DEV-242); as built in [SCREEN_SPECIFICATIONS.md](../../02-design/SCREEN_SPECIFICATIONS.md) SCR-03 |
