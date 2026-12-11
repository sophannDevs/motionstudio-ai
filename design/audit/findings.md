# Audit findings (ID|Severity C/H/M/L|Screen|Area|Category|Finding|Fix)
# Note on deep links: artboards cannot receive URL hash/query state in this prototype format. Where a fix says "deep link", instead make the target's default view the useful one, use honest link wording, or bring the UI into the source screen.

S01|C|Home|New Project dialog|Broken interaction|"Create project" opens the finished Kafka demo in the editor although the hint says "Opens an empty editor with your settings"; name, ratio, resolution, fps, colour and template are dropped.|Create shows an in-dialog "Project created" summary and continues the guided flow to Import assets (Library); state honestly that this prototype continues with the demo project.
S02|C|Cross-screen|Workflow hand-offs|Unclear workflow|The main chain is broken: nothing links Library/AIStudio/Storyboard to Character Studio, and Storyboard has no route to Voice Studio or back to AI Studio.|Add "Prepare character" actions in Library and AIStudio asset mapping, "Generate voiceovers"/"AI Studio" in Storyboard, and the shared workflow step bar on every step.
S03|H|Library|Tabs|Broken interaction|Library always opens on Assets, so "Templates", "Browse templates", "Choose template" and "Motion library" links land on the wrong tab.|Bring the template picker into Home's New Project dialog; reword links to "Asset library"; keep tabs prominent.
S04|H|Library|Templates|Broken interaction|"Use template" opens the Kafka editor; "Save as custom template" claims success but My templates stays empty.|Use template returns to Home's New Project flow; saved templates are added to My templates.
S05|H|Library|Asset actions|Simulated|Delete, Duplicate, Rename, Replace and inspector Delete only show toasts claiming results; Delete mentions a non-existent Edit menu.|Implement on local state: delete with undo, real duplicate, inline rename, file-picker replace.
S06|H|AIStudio|Step 1 prompt|Missing functionality|Prompt / Topic modes only change a label; the textarea keeps the Kafka script; script stats and detected-asset counts are constants.|Real prompt mode with placeholder and example chips; compute speakers, lines and directions from the text.
S07|H|AIStudio|Step 3 scenes|Broken interaction|"Edit prompt" jumps to the Review plan step, which has no prompt field; scene prompts can't be edited.|Inline prompt editor on each scene card that regenerates only that scene.
S08|H|AIStudio|Step 2 asset mapping|Simulated|"Replace" buttons do nothing; "Upload" fakes a file instantly; no way to pick a library asset.|Hidden file input plus a library picker popover; show the chosen file name.
S09|H|AIStudio|Steps 2→4|Broken interaction|Lines reassigned to Narrator get no voice: the Voices step hard-codes Alex and Mia.|Build voice rows from the speakers actually used.
S10|H|AIStudio|Navigation|Unclear workflow|Leaving AI Studio silently loses all wizard state; copy claims generation continues in the Task Center, which is false.|Confirm before leaving mid-wizard; rewrite the copy honestly.
S11|H|Library, Storyboard, Home|Layout|Desktop layout|Whole page scrolls (min-height:100vh), so inspectors and sidebars scroll out of view at 1280×720.|Fixed-height shell with independently scrolling panes.
S12|M|Home|Open project|Broken interaction|Picking a file in "Open Project" shows an import toast but stays on Home.|Continue to the editor after the toast.
S13|M|Home|New Project dialog|Broken interaction|"Import existing project" mode promises a .msproj picker but shows none.|Show a keyboard-reachable file picker in that mode.
S14|M|Home|Sidebar|Unclear workflow|"My Projects" goes to Home itself and is never highlighted; "Help" opens Settings › General.|Make My Projects the current view; Help opens an in-place help panel.
S15|M|Home|Project cards|Simulated|Every project (9:16 Office Conversation, Khmer story) opens the 16:9 Kafka demo with no explanation.|Label non-demo projects "Opens demo data" / toast before opening.
S16|M|Home|List view|Broken interaction|Rename does nothing in list view (only grid cards have the rename input).|Inline rename in list rows.
S17|M|Home|Context menu|Accessibility|Menu shows Enter/F2/Ctrl+D/Del/Ctrl+E but none are handled; no Esc or arrow keys.|Add keyboard handling for the menu and the advertised shortcuts.
S18|M|Home|Quick start|Unclear workflow|"Tutorials" with play icons and durations just open screens.|Relabel as guided starts that open the workspace, or show a coach-mark tour.
S19|M|Home|New Project dialog|Accessibility|No initial focus, focus trap, Esc or backdrop close; no validation of empty name or bad custom size.|Focus management, Esc, inline validation.
S20|M|Welcome|Theme & language|Simulated|Choosing Light theme or Khmer/Korean changes nothing.|Apply the theme live in the wizard and preview translated step titles.
S21|M|Welcome|Storage|Broken interaction|Both Browse buttons are no-ops.|Toast "Folder picker opens in the desktop app (simulated)".
S22|M|Welcome|Processing mode|Unclear workflow|"Cloud only" needs API keys but no step collects them; the models step still pushes local downloads.|Conditional provider/API-key step with "Configure later".
S23|M|Welcome|Layout|Desktop layout|At 1280×720 the AI models step pushes the main button below the fold.|Scrolling body with sticky footer.
S24|M|AIStudio|Generate storyboard|Missing states|Storyboard generation jumps straight to finished scenes.|Short staged skeleton/progress state.
S25|M|AIStudio|Step 5 Review plan|Missing functionality|Only durations can change; text, actions, camera and assets can't be edited; JSON is read-only.|Expandable row editors or "Edit in Storyboard".
S26|M|AIStudio|Step 4 voices|Broken interaction|Language select has no value/onChange; pronunciation inputs don't save; added words can't be removed.|Bind the controls; allow removing words.
S27|M|AIStudio|Validation|Missing states|Steps can be skipped freely; generation runs with an empty script or missing asset without warning.|Inline warnings and a pre-generation check.
S28|M|AIStudio|Step 6 generation|Missing states|No failure state; after Pause the button doesn't say Resume; Cancel resets without asking.|Failure + retry state, Resume label, cancel confirmation.
S29|M|AIStudio, Storyboard|Scene cards|Unnecessary complexity|Two different scene-card UIs with different abilities and drifting data; AIStudio cards are ~440 px tall.|Compact scene list in AIStudio with "Edit in Storyboard"; align data.
S30|M|Storyboard|Inspector|Missing functionality|Characters and dialogue are read-only; no line add/edit; objects not shown.|Editable speaker and line rows, add line, object list.
S31|M|Storyboard|Merge|Broken interaction|Merge accepts non-adjacent scenes and moves content silently.|Allow adjacent only, or confirm.
S32|M|Storyboard|Navigation|Unclear workflow|"Timeline" links ignore the selected scene; logo goes to the editor instead of Home.|Logo → Home; honest "Open editor" wording.
S33|M|Library|Motion tab|Simulated|Motion controls are shared across presets and don't change the preview; custom path is fake; "Apply to selected character" has no selection.|Per-preset settings that drive the preview; honest apply target.
S34|M|Library|Effects tab|Unclear workflow|All transitions share one icon; "Drag to timeline" links to the editor.|Animated A→B thumbnails; "Add to selected clip".
S35|M|Library|Thumbnails|Inconsistent design|Assets are generic glyphs while other screens draw the office scene.|Reuse the scene drawing for previews; font samples.
S36|M|Library|Import|Broken interaction|Every import is filed under Images (MP3, MP4, TTF too) and claims "Used in" the Kafka project.|Categorise by type; "Not used yet".
S37|M|Library|Folders & selection|Missing functionality|Folders are static; multi-select offers no bulk actions.|Clickable folders as filters; bulk delete/move.
S38|M|All screens|App shell|Inconsistent design|Every screen has a different shell; logo destinations and button heights vary; "Back to editor" shown even when arriving from Home.|One consistent header: logo → Home, project chip, Simulated pill.
S39|L|Home|Delete|Inconsistent design|Dialog promises 10 s of undo but the toast lasts 4 s.|Match the durations.
S40|L|Home|Search|Broken interaction|Search placeholder promises templates and assets but filters projects only; empty state shows empty quotes.|Honest placeholder and empty state.
S41|L|Home|New Project dialog|Unnecessary complexity|Template dropdown duplicates the template mode; names don't match Library.|One template picker with Library's names.
S42|L|Home|New Project dialog|Inconsistent design|9:16 tile shows only "TikTok" at 9.5 px; Custom preview is always 3:2.|Readable labels; preview follows custom size.
S43|L|Home, Models|Model status|Inconsistent design|"5 of 8 models ready" vs 7 of 12 in Models; model folder differs.|Canonical counts and paths.
S44|L|AIStudio|Regenerate|Broken interaction|"(variation N)" accumulates in text; Regenerate all only spins the last card.|Replace variation suffix; per-card busy state.
S45|L|Storyboard|Undo & selection|Broken interaction|Single-snapshot undo loses field edits; no range select, Ctrl+A or Esc.|Undo stack, Shift range, Ctrl+A, Esc.
S46|L|Storyboard|Status marks|Accessibility|"!" and "○" marks unexplained; preview not labelled simulated; invisible root focus.|Legend/tooltips, Simulated pill, focus outline.
S47|L|Library|Counts & ratios|Inconsistent design|Category counts empty; template thumbnails use wrong ratios; Templates empty state says "Import files".|Real counts, correct ratios, right empty copy.
S48|L|Library|Motion cards|Unnecessary complexity|All 18 motion cards animate at once.|Animate on hover/selection only; respect reduced motion.
S49|L|Home, Library|Favourites & tabs|Accessibility|Favourite stars lack item names and aria-pressed; tabs lack arrow keys.|Named toggles; arrow-key tabs.
S50|L|Welcome|Models step|Missing states|Image-to-video selectable despite needing 16 GB VRAM; no progress or Model Manager link; no "Open demo project".|Disable incompatible model with reason; progress; next-step links.

C01|C|Characters|All tabs|Simulated|Every character shows Alex's image, cutout, 15-bone rig and checklist; Static/Sprite/Rigged types aren't distinguished.|Per-character records; static shows "Auto-rig" CTA, sprite shows poses and mouth grid.
C02|C|Characters|New character|Missing functionality|"+ New" opens Alex's cutout; there is no image import or library pick.|New-character dialog: upload or pick asset, name, type; adds a list entry.
C03|C|AudioText|Subtitles import|Broken interaction|Importing an SRT with fewer than 7 cues crashes; Translate crashes past cue 11; imported cues get stock translations.|Handle no current cue; per-cue per-language text.
C04|C|AudioText|Subtitle editing|Broken interaction|Editing in Khmer/Korean overwrites the English source and snaps back; exports ignore edits.|Edit the active language track.
C05|H|Characters|Voice & Lip Sync tabs|Broken interaction|Both tabs show the animation cards instead of voice profile and mouth shapes.|Voice tab: assigned profile; Lip Sync tab: 7 mouth shapes with replace.
C06|H|Characters, Voice, AudioText|Entry links|Unclear workflow|Entry links from Main/Models land on default tabs (Rigging, Generate, Audio editor).|Sensible default tabs (Characters → Overview) and honest link wording.
C07|H|Characters|Cutout brushes|Simulated|Erase/Restore/Pan and size do nothing; Undo and Redo both undo.|Paint a mask with brush cursor; stroke stack with real undo/redo; pan.
C08|H|Characters|Cutout save|Broken interaction|"Apply & save" and "Export PNG" succeed in failed/processing states; checklist ignores resets.|Enable only when done; confirm on low quality; update prep state.
C09|H|Characters|Rigging|Simulated|Add/delete bone are toasts; parent select does nothing; dragging a joint leaves children behind.|Real add/delete/re-parent; children follow.
C10|H|Characters|Completion|Unclear workflow|No way to mark a character ready or move on; checklist is static.|Computed "Ready" status; "Add to scene"; Next: Voiceovers.
C11|H|Voice|Cloning consent|Missing functionality|Consent is a single checkbox with no record, profile or revoke; "New from reference" skips consent.|Clone-voice dialog with attestations, creating a profile with consent on file and Revoke.
C12|H|Voice|Generate output|Unclear workflow|"Add to timeline" and "Download" always name the same line; history never grows.|Target line picker; truthful toasts; growing history.
C13|H|Voice|Conversation|Missing functionality|No Generate all / Approve / Send to timeline / delete line; "Sync to scene timing" is fake.|Bulk bar, per-line insert/delete, real retime.
C14|H|Voice|Lip Sync|Missing functionality|Locked to one Alex clip; ignores generated takes.|Clip picker (character + line).
C15|H|Voice|Language|Broken interaction|Changing language overwrites the user's text; profile/language mismatch not warned.|Never overwrite text; filter profiles by language with a warning.
C16|H|AudioText|Clip settings|Broken interaction|Fades, speed and effects are global, not per clip; envelope and length don't react.|Per-clip settings that redraw the clip.
C17|H|AudioText|Edit tools|Simulated|Split, trim, keyframe, beat detect and library add are toasts claiming edits.|Real split/keyframe/markers/add; disable when not applicable.
C18|H|AudioText|Subtitle editing|Missing states|Auto-generate replaces edited cues without asking; no add/delete/split; invalid times accepted.|Confirm + undo; row actions; inline time validation.
C19|M|Characters|Body Parts tab|Inconsistent design|Body Parts tab can never be selected (aliases Rigging).|Own content (part list, order, pivot) or merge tabs.
C20|M|Characters|Cutout sliders|Simulated|Edge refine and Threshold change nothing.|Live matte-edge preview; "Settings changed · Re-run".
C21|M|Characters|Cutout zoom|Desktop layout|Zoom overflows onto the settings panel; no Fit or pan.|Clipped viewport with Fit and pan.
C22|M|Characters|Detection|Simulated|Auto-detect subject / Detect pose only toast.|Draw box or landmarks with "Use".
C23|M|Characters|Model choice|Inconsistent design|Uninstalled BiRefNet selectable then rejected; failure text suggests the model already chosen.|Disable with Install link; contextual failure copy.
C24|M|Characters|Rigging canvas|Desktop layout|Fixed 560 px canvas overflows at 720 px.|Scale to available height; zoom.
C25|M|Characters|Expressions|Missing functionality|Selecting a face doesn't preview it; "+ Add" adds nothing; set differs from Voice.|Preview on character, intensity, shared set.
C26|M|Characters|Animations|Missing functionality|Body motions shown as face icons; only toasts.|Silhouette preview, Apply, compatibility badge.
C27|M|Cross-screen|Cast & voices|Inconsistent design|Character and voice lists/names differ between Characters, Voice and AIStudio.|One canonical cast and voice list.
C28|M|Voice|Generate states|Missing states|Edits don't mark output stale; stopping a regenerate deletes the previous take.|Keep old take; stale banner.
C29|M|Voice|Pronunciation & tokens|Missing functionality|Pronunciation field unbound; pause/emphasis tokens append at end.|Lexicon table; insert at cursor.
C30|M|Voice|Engine options|Inconsistent design|Piper leaves Friendly selected; cloud selectable then rejected; badge ignores engine.|Auto-Neutral, disabled cloud with Configure link, badge follows engine.
C31|M|Voice|Voice Library|Missing functionality|Read-only library; preview never stops; Studio Pro has no setup link.|Card actions, auto-stopping preview, Models link.
C32|M|Voice|Lip Sync ruler|Broken interaction|Time ruler misaligned with markers.|Same scale for ruler and lanes.
C33|M|Voice|Lip Sync controls|Simulated|Offset and smoothing do nothing; markers overlap; Auto-sync re-clickable.|Working offset, no overlap, disabled while running.
C34|M|Voice|Lip Sync expression|Missing functionality|Expression is global; Smile looks like Neutral.|Expression lane with keys.
C35|M|AudioText|Mixer|Inconsistent design|Master shows −3.1 LUFS fixed and ignores mute/solo/faders.|Computed readout around −14 LUFS.
C36|M|AudioText|Translation|Unclear workflow|Picking a language swaps in stock text; Translate cycles languages.|Language tracks and a Translate dialog.
C37|M|AudioText|Text tools|Missing functionality|No text/title templates, animated text or speech bubble shape.|Titles & text gallery; real bubble.
C38|M|AudioText|Khmer & Korean|Accessibility|Karaoke splits on spaces (Khmer has none); letter spacing breaks Khmer; font picker misleads.|Intl.Segmenter; no spacing for complex scripts; show actual font.
C39|M|AudioText|Audio library|Missing functionality|Four items, no search, import or drag; Preview is a toast.|Search, categories, import, add at playhead.
C40|M|Characters, AudioText|Labelling|Simulated|No Simulated pill; toasts present fake results as real.|Pill in header; "(simulated)" in toasts.
C41|M|Characters, Voice, AudioText|Keyboard|Accessibility|File inputs hidden behind labels; joints, markers and split handle mouse-only.|Focusable buttons for pickers; arrow-key nudging.
C42|M|Characters, Voice, AudioText|Header|Unclear workflow|No project chip, save state, step indicator or Next.|Project chip and workflow bar.
C43|L|AudioText|Mute/Solo|Accessibility|M/S state by colour only; 20 px targets.|aria-pressed, tooltips, larger targets.
C44|L|AudioText|Subtitle export|Inconsistent design|Khmer exports as "kh"; VTT name ignores language; edits not exported.|ISO codes, language in names.
C45|L|AudioText|Subtitle quality|Missing functionality|No reading-speed/line-length warnings or position control; table doesn't follow playhead.|CPS warning, position, auto-scroll.
C46|L|Characters|Rig details|Inconsistent design|Position x/y scales differ; rotation limits unused; Auto/Manual cosmetic.|Consistent units; limit arcs.
C47|L|Characters|Demo states|Unnecessary complexity|Demo-state buttons mixed with real controls.|Separate "Prototype states" strip.
C48|L|Voice, AudioText|Polish|Accessibility|Tiny ▲/▼ buttons; waveform not draggable; tabs lack arrow keys; Khmer duration estimate wrong.|Larger targets, drag seek, arrow-key tabs.

X01|H|All screens|Deep links|Broken interaction|About 10 links land on the wrong tab (Export Manager, Task center, Subtitles, Templates, Cutout, Voice Library, Lip Sync, Help, Processing & cloud).|Artboards can't receive route state here: default to the useful tab, honest link labels, in-place panels; route params noted for implementation.
X02|H|AIStudio → Voice/Storyboard|Return path|Unclear workflow|Leaving AI Studio for Voice or Storyboard is one-way and resets AI Studio.|Workflow bar Back/Next on every step; "Back to AI Studio" links.
X03|H|Models, Settings|Paid confirmation|Inconsistent design|"Only above $0.50" contradicts "Always confirm paid requests" (required by the brief); $0.24 request would skip confirmation.|Remove the threshold; always confirm.
X04|H|AIStudio → Characters|Workflow|Missing functionality|The guided flow never links to Character Studio; background removal hidden in step 6.|"Prepare in Character Studio" per mapped character with rig status.
X05|H|Home → Main/Export|Demo projects|Simulated|Non-Kafka projects and "Export project…" silently open the Kafka project.|Clear "opens demo project" notice.
X06|H|Main, Settings, DesignSystem|Shortcuts & palette|Missing functionality|Command palette only in DesignSystem; Main lacks advertised Ctrl+K/E/, and tool keys; Settings table disagrees with Main.|One shortcut table; palette in Main.
X07|H|Models, Export, Main|Task data|Inconsistent design|Task center, Export Manager and Main's task popover show three different job lists.|One shared task list.
X08|M|Export|Manager error|Inconsistent design|Failed GIF job blames NVENC sessions, impossible for GIF.|GIF-plausible error and retry.
X09|M|Export|Range|Broken interaction|Custom range has no upper bound; Add to queue skips validation.|Clamp to project length; validate both buttons.
X10|M|Export|Quality vs bitrate|Unnecessary complexity|Quality chips and bitrate overlap; estimates ignore quality and VBR/CBR.|Quality sets bitrate; slider under Advanced.
X11|M|Models|Task center|Broken interaction|"GPU tasks at once: 2" while three GPU tasks run (off-by-one, counts CPU tasks).|Count GPU tasks only; correct limit.
X12|M|Models|Cloud usage|Inconsistent design|Local-only mode with no provider still shows $3.10 of usage.|Zero usage until connected.
X13|M|Models|Cloud cards|Broken interaction|After a successful key test, cloud cards still say "Needs API key".|Cards reflect the connection.
X14|M|Models|Hardware panel|Missing functionality|No "Supported acceleration" row (brief requirement).|Add CUDA · DirectML · CPU row.
X15|M|Welcome, Models, Settings|Mode names|Inconsistent design|"Cloud only" vs "Cloud preferred".|Use the brief's names everywhere.
X16|M|Welcome, Home, Settings, Models, Export|Paths|Inconsistent design|Storage paths disagree between screens.|One set of Windows paths.
X17|M|Settings|Storage|Inconsistent design|Delete confirmation says 9.8 GB of models; installed is 7.6 GB.|Use 7.6 GB.
X18|M|Settings|Search|Broken interaction|Search can't find theme, shortcuts, help or license.|Index all sections.
X19|M|Settings|Coverage|Missing functionality|Missing default workspace, background-removal model, default AI provider, CPU limit; Clear cache in wrong section.|Add rows; move Clear cache to Storage.
X20|M|Settings|Help|Simulated|Help "articles" just navigate to screens.|Inline article drawer with "Open screen".
X21|M|All screens|Persistence|Missing functionality|No preferences persist; "saved automatically" and "saved per project" are untrue.|Persist preferences locally per screen; honest copy.
X22|M|Welcome|Downloads|Simulated|Browse is a no-op; downloads have no progress or Models hand-off.|Simulated progress and "View in AI Models".
X23|M|All screens|Headers|Inconsistent design|Back labels, logo target, project context and simulated labelling vary.|One header pattern.
X24|M|All screens|Toasts|Inconsistent design|Four toast variants; some destructive actions lack undo.|One toast pattern with action/undo.
X25|M|DesignSystem|Tokens|Inconsistent design|Most-used border #262B35, accent #7C6CF2 and several greys are undocumented.|Add line/subtle, accent/ui, text/tertiary tokens.
X26|M|All screens|Button sizes|Inconsistent design|.btn height varies 26/28/30/34 px; docs list only 30 px.|Document sm 26 / md 28 / lg 32 and use per context.
X27|M|Models, Export|Dialogs|Accessibility|Paid dialog has no Esc/focus/trap; Export marks a page as modal with live header behind.|Reuse the documented dialog behaviour.
X28|M|Characters, Models|Robo Guide|Inconsistent design|Characters says Robo Guide is fully rigged; Task center says auto-rig failed.|Robo Guide shows "rig failed".
X29|M|Export|Layout|Desktop layout|Estimates and warnings scroll out of view at 720 px.|Sticky summary aside.
X30|M|Models, Settings|Layout|Desktop layout|Whole page scrolls; panes and details scroll away.|Fixed shell, panes scroll.
X31|M|AIStudio|Voice names|Inconsistent design|"Warm male · EN" vs "Alex · warm EN".|Canonical profile names.
X32|L|Main, Settings|Version|Inconsistent design|v0.4 vs 0.9.0.|One version string.
X33|L|Export|Queue toast|Broken interaction|"1 waiting" shown when job starts immediately.|"Export started".
X34|L|Export|Manager actions|Broken interaction|Open folder uses the dialog's folder; software retry suffix repeats.|Per-job folder; no repeated suffix.
X35|L|Export|History data|Inconsistent design|History rows contradict project formats.|Match Home's projects.
X36|L|Export|Options|Inconsistent design|Recommended bitrate vs preset; chapters/burn-in on PNG sequence.|Consistent recommendations; disable inapplicable options.
X37|L|Export|Backdrop|Inconsistent design|Decorative gradient backdrop instead of dimmed editor.|Dimmed editor context.
X38|L|Models|Empty state|Missing states|Empty filter combos show empty quotes; Clear search does nothing.|Contextual empty state with Show all.
X39|L|Models|Routing|Inconsistent design|Switching to Local leaves routes showing Cloud.|Reset routes or show "paused".
X40|L|Models|Storage data|Inconsistent design|Unlabelled 50 GB scale; free space never changes; VRAM figures disagree.|Labelled scale; consistent figures.
X41|L|Models|Task center|Desktop layout|7-column grid barely fits 1280 px.|Merge columns under 1366 px.
X42|L|Settings|Language & density|Simulated|Language and density have no effect or label.|"Applies after restart (simulated)"; density changes rows.
X43|L|Settings|Reset & report|Broken interaction|Reset section ignores theme; "Save report" wording confusing.|Reset theme; "Send report (simulated)".
X44|L|Settings|Shortcut capture|Accessibility|Capture field traps Tab.|Let Tab leave.
X45|L|DesignSystem|Header & docs|Desktop layout|Header wraps at 1280 px; Light palette undocumented.|Compact header; document Light palette.
X46|L|DesignSystem|Keyboard|Accessibility|Command palette uses a global keydown listener (format rule violation).|Root-level key handler.

E01|C|Main|AI Director apply|Simulated|"Convert to vertical" and "Add 5s intro" plans change nothing yet report "applied"; the night plan bypasses undo; the walk plan overwrites a clip.|Every plan makes real undoable changes or is shown "Preview only" with Apply disabled; toast only what changed.
E02|C|Main|Left panel|Desktop layout|Layers panel fixed at 300 px with no splitter; at 1280×720 the asset grid collapses to 0 and overlaps the Layers header.|Resizable split (assets / layers) with drag handle and minimums; collapsible Layers.
E03|H|Main|Keyframes & graph editor|Simulated|Keyframes store only times; values aren't animated; all diamonds toggle together; easing is global; keyframes can't be selected, moved or deleted; motion path is hardcoded.|Per-property keyframes {prop,t,value,ease} evaluated at the playhead; selectable keys; graph editor bound to the selected segment; path from keys.
E04|H|Main|Preview canvas|Broken interaction|Camera zoom/rotation applied only while playing; pan unused; Alex's walk only animates during playback; selection box drifts.|Same evaluation paused and playing; camera/stage view toggle; overlays in the same space.
E05|H|Main|Added layers|Broken interaction|Imported/added/duplicated layers ignore clip timing and track visibility and show for all 60 s.|Remove the id-prefix bypass; all layers honour clips.
E06|H|Main|Keyboard|Broken interaction|Space ignored after clicking clips and buttons; Space can trigger the focused trash button.|Space always toggles play unless typing; toolbar buttons don't keep focus.
E07|H|Main|Shortcuts|Broken interaction|Ctrl+E, Ctrl+R (reloads page), Ctrl+L, Ctrl+0, Ctrl+N/O/I, Alt+1–7, F2, H and others are advertised but not handled; no Ctrl+K palette.|One shortcut registry; handle or remove each; preventDefault; command palette.
E08|H|Main|Undo|Broken interaction|Many inspector edits skip the undo snapshot; plain clicks push snapshots and clear redo; Auto-frame's Undo reverts something else.|Snapshot on commit only when state changed; named entries.
E09|H|Main|Scale field|Broken interaction|Scale is hardcoded 100 and multiplies size per keystroke (typing 150 shrinks to 1%).|Absolute scale value committed on Enter/blur.
E10|H|Main|Delete clip|Broken interaction|With no clip selected, "Delete clip" deletes the whole Alex layer and its 5 clips; Edit › Delete always deletes the layer.|Scope Delete to selection type; disable when nothing applies; explicit layer delete label.
E11|H|Main|AI Director composer|Desktop layout|Prompt box starts below the fold under always-visible chips; new messages don't scroll into view.|Pinned composer, one row of suggestions, auto-scroll.
E12|H|Main|AI Director parsing|Unclear workflow|Regex routing sends "Move the tree to the left" to "Alex walks toward Mia"; scope and selection ignored; manual-edit warning is fake.|Match real layer/asset names; Missing/Unsupported cards; respect scope; track manual edits.
E13|H|Main|Workspace presets|Desktop layout|Presets use absolute heights (128×72 stage at 720 px) and partial patches leave panels hidden.|Complete presets in viewport fractions; cap timeline ~45%.
E14|H|Main|Playback bar|Broken interaction|"Show timeline" button covers Play/Pause when the timeline is hidden.|Collapsed timeline strip with expand control.
E15|M|Main|Text layers|Broken interaction|Title shows clip name; subtitles ignore edits; weight select unbound; font not loaded; bubble text not editable.|Text per clip edited from the inspector.
E16|M|Main|Added layers|Inconsistent design|Duplicates and added assets render as generic boxes; duplicated clips stack invisibly; new backgrounds overlay; Rain is a box.|Carry render type; backgrounds replace; effects as adjustment layers.
E17|M|Main|Timeline clips|Missing functionality|No collision handling; no vertical drag; no clip multi-select; presets always 3 s.|Insert/overwrite; vertical drag; multi-select.
E18|M|Main|Range|Missing functionality|No in/out range though AI scope and export reference one.|I/O markers with shaded range used by loop, AI scope and export.
E19|M|Main|Layers vs tracks|Inconsistent design|Layer and track visibility/lock/order are separate systems; new tracks go above Camera.|Shared state and order.
E20|M|Main|Groups|Broken interaction|Grouping non-adjacent layers renders wrongly; group rows lack controls; ungroup partial and not undoable.|Real group nodes with controls.
E21|M|Main|Inspector controls|Simulated|Most bone sliders and many pose/camera/effect options change only labels, unmarked.|Wire visible effect or mark simulated; hide non-rotating parts.
E22|M|Main|Inspector by kind|Inconsistent design|Visual effects and graph editor offered for audio and camera layers.|Per-kind effect sets.
E23|M|Main|Asset panel|Missing functionality|Category chips fake; icon thumbnails; preview is a toast.|Real categories, drawn thumbnails, preview.
E24|M|Main|Import|Broken interaction|Imported audio/video become visual boxes; every insert is 5 s; music accepted on character tracks.|Kind from file type; real duration; reject wrong tracks with a message.
E25|M|Main|Asset panel dead ends|Simulated|AI tool items and subtitle actions only toast and go nowhere.|Navigate or perform the action; real file picker.
E26|M|Main|Toasts|Missing states|Errors and blocks use the green success toast.|Success/info/warning/error variants; role=alert for errors.
E27|M|Main|Locking|Broken interaction|Locks only block some actions.|One editability guard for every change.
E28|M|Main|Save state|Simulated|"Autosaved 900s ago" counts forever; edits never show unsaved; leaving discards edits silently.|Dirty → Saving → Saved time; leave note.
E29|M|Main|Timecode|Inconsistent design|"00:31:06 / 01:00:00" reads as one hour.|HH:MM:SS:FF on both sides.
E30|M|Main|Canvas zoom|Desktop layout|Stage edges unreachable when zoomed; no zoom above 100%; no pan; guides snap to centre only.|Safe centering, 200/400%, Space-drag pan, edge snapping.
E31|M|Main|Context menus|Desktop layout|Menus run off-screen; no canvas or empty-timeline menu.|Clamp/flip; canvas menu.
E32|M|Main|Inspector tabs|Desktop layout|Tab strip overflows; collapse button clipped.|Shorter labels; collapse in header.
E33|M|Main|AI Director placement|Unclear workflow|As an inspector tab it hides Properties while reviewing; thumbnails identical.|Own drawer/panel; distinct thumbnails.
E34|M|Main|AI Director conversation|Broken interaction|Edit plan only prefills; old plans stay applicable; Send not disabled while busy; Clear can't be undone; no failure state.|Supersede old plans; guard busy; undo clear; error + retry.
E35|M|Main|Layers title|Inconsistent design|Layers panel title fixed to Scene 03.|Bind to scene or "Project layers".
E36|M|Main|Panels|Desktop layout|Hide-left hides everything; reset incomplete; F loses the workspace.|Independent collapse; complete reset; return to previous workspace.
E37|M|Main|Accessibility|Accessibility|Clips and canvas objects mouse-only; menus/tree lack ARIA and arrows; dialog lacks focus trap; 9–10 px text; 2.6:1 icons.|Keyboard access, ARIA, focus trap, ≥11 px text, contrast.
E38|M|Main|1280×720|Desktop layout|min-height makes the page scroll; toolbar overflows; tool rail scrolls.|Drop min-height; move labels; compact toolbar.
E39|L|Main|Timeline view|Desktop layout|Audio tracks below the fold; Fit doesn't fit; view doesn't follow playhead.|Real fit; follow playhead.
E40|L|Main|Edit menu|Missing functionality|No Cut/Copy/Paste/Select all; duplicate inconsistent; Design system in user Help menu.|Add clipboard actions; consistent duplicate.
E41|L|Main|Playback timing|Simulated|10 fps interval with drift; Half quality has no effect.|requestAnimationFrame-style timing; quality visible.
E42|L|Main|Drop targets|Unclear workflow|No drop highlight or insertion marker.|Highlight target; insertion marker.
E43|L|Main|Task status|Simulated|"1 tasks"; tasks finish silently; Mia line 09 never appears.|Shared task list; completion toast.
E44|L|Main|Complexity|Unnecessary complexity|Four add-keyframe entry points; quality shown twice; six chips always visible.|Consolidate.
E45|L|Main|Fonts & naming|Inconsistent design|Text layers drop Khmer/Korean fallbacks; effect names differ; K/L clash with J/K/L.|Keep fallbacks; one name set; J/K/L shuttle.
