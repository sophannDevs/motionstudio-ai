# UI proposal · Templates (Phase 16, slice 1)

Written for the project owner, who approves this proposal before any code. It builds the approved Templates tab in a smaller form, switches on "Create from template", and adds a save dialog, one settings row and one editor section. It changes nothing under `design/`, and no application code has been changed.

- **Status:** APPROVED by the owner, 2026-12-25, with the recommended answer to each question in §10; recorded as DD-35 · **Date:** 2026-12-25 · **Plan:** [P16_SLICE1_PLAN.md](P16_SLICE1_PLAN.md) (DEV-230 to DEV-235).
- **Source of truth:** SCR-03 and SCR-01, `design/docs/SCREEN_INVENTORY.md:153`; screenshots `design/screenshots/1440x900/library-templates.png` and `home-new-project-dialog.png`; `design/prototype/project/Library.dc.html:205-207`. Same controls and colours as the rest of the app.
- **Reviewed by:** no agent.

## 1. Library › Templates

The Templates tab, off today, becomes active. The sidebar's **Templates** item opens it. **It works with no project open;** the Asset and Motion tabs still need one.

```text
Asset Library │ Motion Library │ Effects & Transitions │ Templates 3      [Search templates]
┌ Categories ────────┐ ┌ All templates · 3 items ──── [Import…] [Save this project as a template] ┐ ┌ Details ─────────────┐
│ All templates    3 │ │ ┌──────────┐ ┌──────────┐ ┌──────┐                                       │ │ [picture]            │
│ Educational…     1 │ │ │ picture  │ │ picture  │ │ pic  │                                       │ │ Folk tale opening    │
│ Animated stories 1 │ │ │0:12·16:9 │ │0:45·16:9 │ │0:15  │                                       │ │ Category  Stories    │
│ Social media…    1 │ │ └──────────┘ └──────────┘ │9:16  │                                       │ │ Duration  0:12       │
│ …                  │ │ Folk tale    Lesson       └──────┘                                       │ │ Size  1920×1080·30fps│
│                    │ │ Stories · 1  Educational  Hook                                           │ │ Scenes 1 · Texts 2   │
│                    │ │ scene        · 4 scenes   Social · 1                                     │ │ Characters  Alex     │
│                    │ │                                                                          │ │ Files  6 · 4.2 MB    │
│                    │ │                                                                          │ │ Source and rights …  │
│                    │ │                                                                          │ │ [Start a project     │
│                    │ │                                                                          │ │  from this template] │
└────────────────────┘ └──────────────────────────────────────────────────────────────────────────┘ │ [Export…]  [Delete]  │
                                                                                                    └──────────────────────┘
```

| Item | Behaviour |
|---|---|
| Categories | The design's ten, plus All templates. Counts come from the library |
| Cards | A still picture at its true shape, the length and shape, the name, the category and the number of scenes |
| Search | Name, description and category |
| Save this project as a template | Opens the dialog in §2. Off with no project open: "Open a project first." |
| Start a project from this template | Opens New project (§3) with this template chosen |
| Delete | The system asks first. Then "Template deleted" with Undo, and then the system Trash |

| State | What you see |
|---|---|
| No library folder yet | "Choose a folder for your templates. It can be any folder on this computer." and **Choose folder…** |
| Folder not found | "Your library folder was not found. If it is on another drive, connect it." with **Try again** and **Choose folder…** |
| Folder empty | "No templates yet. Open a project and save it as a template, or import one." |
| Nothing found | "No template matches “…”." with **Clear search** |
| Nothing selected | "Select an item to preview it and see its details." |
| Loading | Placeholder cards |
| A damaged template | Its card stays, marked "Damaged", with the reason. Only Delete works |
| Made by a newer app | Its card stays, marked "Needs a newer version of MotionStudio AI" |

## 2. Save as a template

Opens from the Library button, and from **Save as template…** in the project menu, under Save As. It copies the project as it is on screen, saved or not.

```text
┌ Save as a template ───────────────────────────────────────────────┐
│ Save        (•) Scene 2 · Classroom ▾     ( ) Whole project       │
│ Name        [ Folk tale opening                                 ] │
│ Category    [ Animated stories ▾ ]                                │
│ Description [ Optional                                          ] │
│                                                                   │
│ Texts                                                             │
│   "និទានខ្មែរ"          [ Fill in ▾ ]  Label [ Title             ] │
│   "Episode 1"          [ Fill in ▾ ]  Label [ Episode           ] │
│   Caption: "សួស្តី Alex!" [ Leave out ▾ ]                           │
│                                                                   │
│ Copied into the template                                          │
│   5 images · 4.2 MB   classroom.png, alex-head.png, …  [Show all] │
│   [ ] theme.mp3 (music) · 3.1 MB                                  │
│ Not copied: 6 voice recordings, 6 script lines, 1 hidden layer    │
│                                                                   │
│ Source and rights [ Who made the artwork, and who may use it    ] │
│ Photos can hold hidden details, such as where they were taken.    │
│                                       [Cancel]  [Save template]   │
└───────────────────────────────────────────────────────────────────┘
```

| Item | Behaviour |
|---|---|
| Save | Starts on the scene at the playhead. Whole project takes every scene |
| Texts | **Fill in** asks for new words each time and shows a label field; **Keep** leaves the words as they are; **Leave out** drops the layer. Caption layers start as Leave out, others as Fill in. Texts with the same words share one row, which says how many places they are in, and one answer fills them all (the owner, 2026-12-25, DEV-231). A caption and another text never share a row |
| Copied | Every image is named. Music and effects are listed, and are off until you tick them |
| Not copied | Counts what is left out. There is no option to include voices |
| After saving | "Saved to your templates" with **Show**. The project does not change, so there is nothing to undo |

| State | What you see |
|---|---|
| No library folder | The dialog asks for the folder first, then continues |
| Movement cut at an edge | "2 movements run past this scene. They are kept exactly, with a key on every frame near the edge." |
| A mouth moves and a voice is heard | "Mouths keep moving, but in silence, because voices are not copied." (the owner, 2026-12-25) |
| Images missing | Save is off: "2 images are missing. Relink them first.", with their names |
| Nothing to show in the scene | Save is off: "This scene is empty." |
| Too large | Save is off, with the limit |
| Saving | A busy button |
| Save failed | The reason. Nothing is left in the library, and what you typed stays |

## 3. New project › Create from template

The fourth start mode is switched on. Home's **Start from a template** opens the same dialog in this mode.

```text
Start from  [Blank] [AI prompt] [Script] [▣ Create from template] [Import]
Choose a template                                          Open Library →
  [▣ Folk tale opening] [ Lesson ] [ Hook 9:16 ]
Details                              │ Fill in the words
  Project name [ Untitled project ]  │   Title    [ និទានខ្មែរ        ]
  Description  [ Optional         ]  │   Episode  [ Episode 1       ]
  Storage      [ Browse           ]  │ ┌ picture ┐ Untitled project
                                     │ └─────────┘ 1920×1080 · 16:9 · 30 fps · 48 kHz
Creates the project, then opens the editor.        [Cancel] [Create project]
```

- **Aspect ratio, resolution, frame rate, sample rate and canvas colour are hidden** in this mode; the template sets them, and the summary shows them.
- **Fields start with the template's words.** An emptied field is refused: "Text cannot be empty."
- **Too wide:** "Wider than the picture. Make it shorter, or resize it in the editor." You can still create the project.
- **No text to fill in:** "This template has no words to change."
- **No template yet:** the picker shows the empty text from §1, with **Open Library**.
- **A file is missing or changed:** the project is not created, and the reason names the file.
- Leaving with changes asks first, as the dialog does today.

## 4. Import and export

- **Export…** asks where to save. It writes a folder, `Folk tale opening.mstemplate`, and never overwrites one. Above the button: "The folder holds 6 files. Share it only if you may share the artwork."
- **Import…** asks for a template folder. The new card is selected, and its source and rights note is shown.
- **Refused:** the reason in one sentence, for example "This template was not imported: “003.png” is not the image it says it is." Nothing is added.
- **Already there:** "This template is already in your library.", and its card is selected.

## 5. Settings › Storage

One more folder row, under the other two: **Library folder** · "Where your templates are kept." It has the same checks and buttons. Changing it does not move templates; the row says so.

## 6. Editor: Caption style

Shown in the right panel when only text layers, or a group of them, are selected. It sits under the Text section.

```text
CAPTION STYLE
Colour   (•) White   ( ) Dark
[ Apply caption style ]
Places the text near the bottom and sizes it to fit.
Words and timing stay the same.
```

| State | What you see |
|---|---|
| Applied | "Caption style applied to 8 texts", with Undo |
| Some skipped | "Applied to 6 of 8. Skipped: 1 locked, 1 with movement." |
| None can take it | Button off, with the reason |
| The camera moves during a caption | "The camera moves while 2 captions show, so they move with it." |

It is the look AI Studio already gives its captions. **It has no outline, shadow or box,** because the project format has none.

## 7. Keyboard and accessibility

- Tabs, category list and cards use the arrow keys, as the other Library tabs do. Enter on a card starts a project from it.
- Every card has a name that includes its length and shape. Pictures are not the only sign of anything.
- Dialogs start on the first field, keep the focus inside, and close with Esc.
- Messages are announced. Khmer text is marked as Khmer for screen readers.

## 8. Differences from the approved design

| Design | Proposed | Why |
|---|---|---|
| 11 ready-made templates | None; the gallery starts empty | They need artwork with clear rights |
| Favorites, and a star on each card | Left out | Not needed until there are many templates |
| "My templates" category | Left out | All templates are yours or imported |
| "Save as custom template" on a built-in one | Left out | There are no built-in ones |
| "Start a project…" opens Home, and the choice is lost | The template stays chosen | The prototype's gap (`docs/02-design/SCREEN_ASSESSMENT.md:127`) |
| Canvas and size fields beside the picker | Hidden; the template sets them | A template's layout is made for one size |
| No import or export of templates | §4 | New: the design covers neither |
| No save dialog | §2 | New: you must see what is copied, and choose the texts |
| No caption style | §6 | New |

Effects & Transitions stays off, as today.

## 9. What does not change

The Asset and Motion tabs, the Timeline, AI Studio and its captions, Character Studio and its packages, and export.

## 10. Questions

| # | Question | Recommendation |
|---|---|---|
| 1 | Leave out favourites and "My templates" for now? | Yes |
| 2 | A still picture in the gallery, not a playing preview? You can preview fully once the project is made | Yes |
| 3 | Caption layers start as Leave out when you save, because their voices are not copied? | Yes |
| 4 | One caption style in white or dark, with no outline or box in this slice? | Yes |

---

## Change history

| Date | Change |
|---|---|
| 2026-12-25 | Created: the Phase 16 slice 1 screen proposal, awaiting the owner's approval |
| 2026-12-25 | Approved by the owner; recorded as DD-35 |
| 2026-12-25 | §2: texts with the same words share one row, chosen by the owner while DEV-231 was built |
| 2026-12-25 | §2: a line about mouths that move in silence, asked for by the owner (DEV-231) |
