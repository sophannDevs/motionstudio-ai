

Design a Professional AI-Powered Desktop Animation Studio
1. Your role
Act as a senior UI/UX designer, product designer, creative director, and frontend prototyping engineer with extensive experience designing professional desktop applications, video editing software, animation tools, and AI-powered creative products.
Design a complete, high-fidelity, interactive desktop application prototype for an AI-powered animation and video editing studio.
The application should combine the best user experience principles of:

* CapCut Desktop — video editing workflow and timeline.
* Adobe After Effects — layer-based animation and keyframes.
* Adobe Character Animator — character animation.
* Figma — property panels, layer management, and canvas interactions.
* DaVinci Resolve — professional editing workspace.
* Modern AI creative applications — prompt-driven content creation.

Use these products as inspiration, but create an original visual identity and interface.
2. Project objective
The application allows users to create professional animated videos by uploading visual assets and providing natural language animation prompts.
Users should be able to upload backgrounds, characters, objects, images, videos, and audio files. The AI should interpret their animation instructions and automatically create editable scenes, character movements, dialogue, voiceovers, camera movements, effects, and timeline keyframes.
Unlike traditional AI video generators that produce flattened videos, this application must preserve all generated elements as independent, editable layers.
The application should support both AI-assisted creation and traditional manual video editing.
For this task, focus exclusively on UI/UX design and interactive frontend prototyping. Do not implement the actual AI models, rendering engine, backend services, or production database yet.
3. Product name
Use the temporary product name:
MotionStudio AI
Create a modern, minimal logo and consistent visual identity.
The product name should be easy to replace later.
4. Target users
Design the application for:

* YouTube content creators.
* Educational video creators.
* Animated storytelling creators.
* Social media content creators.
* Digital marketers.
* Teachers and students.
* Software tutorial creators.
* Independent animation creators.
* Users with little or no animation experience.
* Professional video editors who need AI-assisted workflows.

The application should be easy for beginners but powerful enough for advanced users.
5. Design principles
Follow these design principles throughout the application:

* Desktop-first experience.
* Professional creative software appearance.
* Modern, minimal, and functional.
* High information density without unnecessary clutter.
* Consistent spacing, typography, and visual hierarchy.
* Clear separation between editing tools and AI tools.
* Fast access to frequently used actions.
* Context-sensitive property panels.
* Non-destructive editing.
* Every AI-generated change should remain editable.
* Avoid unnecessary navigation steps.
* Avoid excessive rounded cards and oversized components.
* Avoid excessive gradients, decorative illustrations, and unnecessary animations.
* Use compact, professional desktop controls.
* Provide useful tooltips and keyboard shortcuts.
* Maintain consistent interaction patterns across all screens.

The application should feel like real professional desktop software, not a generic SaaS dashboard or landing page.
6. Visual design system
Theme
Create a premium dark theme as the default appearance.
Suggested color palette:

* Application background: #111318
* Main workspace: #171A21
* Secondary panels: #1D2129
* Elevated surfaces: #252A34
* Borders: #303641
* Primary text: #F1F3F5
* Secondary text: #A0A7B4
* Muted text: #687181
* Primary accent: #7C6CF2
* Secondary accent: #36CFC0
* Success: #34C759
* Warning: #F5A524
* Error: #EF5350

You may refine these colors to improve accessibility, contrast, and visual consistency.
Also provide a light theme option in Settings.
Typography
Use Inter, Geist, or another modern professional interface font.
Support multilingual text, including Khmer, English, and Korean.
Use appropriate fallback fonts for Khmer Unicode and Korean characters.
Typography should be compact and optimized for desktop editing workflows.
Components
Create a consistent design system for:

* Buttons
* Icon buttons
* Inputs
* Dropdown menus
* Context menus
* Tabs
* Tooltips
* Sliders
* Number inputs
* Color pickers
* Toggle switches
* Checkboxes
* Dialogs
* Drawers
* Toast notifications
* Progress indicators
* Loading states
* Empty states
* Error states
* Tree views
* Property inspectors
* Timeline clips
* Keyframe indicators
* Resizable panels
* Collapsible sections
* Command palette

Use consistent icons, preferably Lucide icons.
7. Application information architecture
Design the following application screens and workspaces:

1. Welcome and onboarding
2. Home dashboard
3. New project dialog
4. Main animation editor
5. AI Director
6. AI script and storyboard generator
7. Storyboard workspace
8. Asset library
9. Character Studio
10. Background removal editor
11. Character rigging workspace
12. Motion and animation library
13. Voice Studio
14. Lip synchronization editor
15. Audio editor
16. Text and subtitle editor
17. Effects and transitions library
18. Template library
19. Export dialog
20. Export Manager
21. AI Model Manager
22. Application Settings
23. Keyboard shortcuts and Help

Create these as connected parts of one application, not as unrelated individual designs.
8. Welcome and onboarding
Design a first-launch experience that helps users configure the application.
Include:

* Welcome screen.
* Application introduction.
* Preferred language selection.
* Dark or light theme selection.
* Local AI or hybrid AI processing selection.
* Hardware detection summary.
* CPU, GPU, RAM, VRAM, and available storage information.
* Recommended AI models.
* Optional model downloads.
* Default project storage location.
* Skip and configure later option.

Do not force users to download large AI models before they can explore the editor.
9. Home dashboard
Design a professional project management dashboard.
Sidebar navigation

* Home
* My Projects
* AI Studio
* Templates
* Asset Library
* Character Library
* Voice Library
* Export Manager
* AI Model Manager
* Settings
* Help

Main content
Include:

* New Project button.
* Open Project button.
* Create with AI button.
* Recent projects.
* Project thumbnails.
* Last modified date.
* Project duration.
* Project resolution and aspect ratio.
* Search.
* Sorting and filtering.
* Grid and list views.
* Favorite projects.
* Example projects.
* Quick-start tutorials.

Each project should support a context menu with:

* Open
* Rename
* Duplicate
* Favorite
* Open project folder
* Export project
* Delete

Create realistic example projects such as:

* How Apache Kafka Works
* Introduction to Artificial Intelligence
* Office Conversation
* Khmer Animated Story
* Product Introduction Video
* Korean Language Lesson

10. New project dialog
Create a project creation dialog with the following options:

* Project name.
* Project description.
* Storage location.
* Canvas background color.
* Aspect ratio.
* Resolution.
* Frame rate.
* Project template.
* Audio sample rate.
* Project creation mode.

Project creation modes

* Blank Project
* Create with AI Prompt
* Create from Script
* Create from Template
* Import Existing Project

Aspect ratio presets

* 16:9 — YouTube and landscape video
* 9:16 — TikTok, Reels, and Shorts
* 1:1 — Square video
* 4:5 — Portrait social media
* 4:3 — Presentation
* 21:9 — Cinematic
* Custom

Show a visual preview of each aspect ratio.
11. Main animation editor
This is the most important screen of the entire application.
Spend the majority of the design effort on making this workspace professional, realistic, functional, and visually polished.
Design a CapCut-inspired desktop editing interface with the following regions:
A. Top application bar
Include:

* Application logo.
* File menu.
* Edit menu.
* View menu.
* Animation menu.
* AI menu.
* Help menu.
* Current project name.
* Project save status.
* Undo and redo.
* Workspace selector.
* AI processing status.
* Settings.
* Export button.

B. Left editing panel
Create a vertical tool navigation with:

* Media
* Characters
* Backgrounds
* Objects
* Audio
* Voiceover
* Text
* Subtitles
* Animations
* Effects
* Transitions
* Templates
* AI Tools

The selected tool should display its corresponding content in an adjacent panel.
The panel should support:

* Asset thumbnails.
* Search.
* Categories.
* Filters.
* Favorites.
* Import.
* Drag-and-drop.
* Grid and list views.
* Context menus.
* Asset preview.

C. Center preview canvas
Design a professional video preview canvas.
Include:

* Current scene preview.
* Canvas aspect ratio.
* Selected object bounding box.
* Resize handles.
* Rotation handles.
* Transform controls.
* Alignment guides.
* Grid and rulers.
* Safe area guides.
* Zoom controls.
* Fit to screen.
* Fullscreen preview.
* Playback controls.
* Current timecode.
* Total duration.
* Previous and next frame.
* Loop playback.
* Preview quality selector.

Allow users to select, move, resize, and rotate objects directly on the canvas.
The preview should display realistic layered animation content, not an empty placeholder.
D. Right property inspector
Create a context-sensitive inspector that changes based on the selected layer.
Use tabs such as:

* Properties
* Animation
* Effects
* AI Director

For image and object layers, include:

* Position X and Y.
* Width and height.
* Scale.
* Rotation.
* Anchor point.
* Opacity.
* Flip horizontal and vertical.
* Blend mode.
* Mask.
* Shadow.
* Border.
* Color adjustment.
* Keyframe controls.

For character layers, include:

* Character name.
* Character pose.
* Current animation.
* Movement speed.
* Facing direction.
* Facial expression.
* Eye movement.
* Lip synchronization.
* Assigned voice.
* Rigging settings.

For audio layers, include:

* Volume.
* Pan.
* Fade in and out.
* Playback speed.
* Noise reduction.
* Audio normalization.
* Audio ducking.

E. Bottom timeline
Design a professional multi-track timeline inspired by CapCut and After Effects.
Include:

* Timeline ruler.
* Playhead.
* Current time indicator.
* Timeline zoom.
* Horizontal and vertical scrolling.
* Track headers.
* Track visibility.
* Track locking.
* Track mute and solo.
* Add track.
* Clip selection.
* Drag and drop.
* Clip trimming.
* Clip splitting.
* Clip duplication.
* Clip deletion.
* Snapping.
* Keyframes.
* Audio waveforms.
* Scene markers.
* Transition indicators.
* Timeline context menus.
* Multi-selection.
* Grouped layers.
* Collapsible tracks.

Use different but consistent track colors for:

* Backgrounds.
* Characters.
* Objects.
* Effects.
* Text.
* Subtitles.
* Voiceovers.
* Music.
* Sound effects.
* Camera animations.

Make the timeline visually realistic, with clips of different lengths, thumbnails, waveforms, and keyframe diamonds.
F. Workspace flexibility
All major editor panels should be resizable and collapsible.
Provide workspace presets:

* Standard Editing
* Animation
* AI Director
* Storyboard
* Character Animation
* Audio Editing
* Fullscreen Preview

Support restoring the default workspace layout.
12. Layer management
Create a dedicated layer panel that displays the scene hierarchy.
Example:
Scene 01 — Office Conversation

* Camera
* Text and Subtitles
* Visual Effects
* Character A
   * Head
   * Eyes
   * Mouth
   * Body
   * Left Arm
   * Right Arm
   * Legs
* Character B
* Foreground Objects
* Background
* Voiceover
* Background Music
* Sound Effects

Support:

* Drag to reorder.
* Rename.
* Duplicate.
* Delete.
* Lock and unlock.
* Show and hide.
* Group and ungroup.
* Expand and collapse.
* Search layers.
* Select multiple layers.
* Parent-child relationships.
* Layer context menus.

The layer panel and timeline selection should remain synchronized.
13. AI Director
Design a dedicated AI assistant integrated directly into the editor.
The AI Director should understand the current project, selected scene, selected character, selected layer, and available assets.
Main interface
Include:

* Conversation history.
* Prompt input.
* Attach files.
* Reference selected assets.
* AI model selector.
* Local or cloud processing indicator.
* Prompt templates.
* Suggested commands.
* Generation progress.
* Stop generation.
* Retry.
* Regenerate.
* Clear conversation.

Editing scope
Allow users to choose:

* Entire project.
* Current scene.
* Selected layers.
* Selected character.
* Selected time range.

Example commands

* Make Character A walk toward Character B.
* Make the character smile while speaking.
* Move the tree to the left.
* Zoom the camera in slowly.
* Make this scene more dramatic.
* Change the background to nighttime.
* Add a five-second introduction.
* Regenerate only the voiceover.
* Add subtitles to all scenes.
* Convert the project to a vertical video.

AI change preview
Before applying major changes, display:

* AI-generated animation plan.
* Affected scenes.
* Affected layers.
* New keyframes.
* Estimated duration changes.
* Missing assets.
* Unsupported actions.
* Before-and-after preview.

Provide Apply, Edit Plan, Regenerate, and Cancel actions.
Do not allow AI changes to silently overwrite manually edited layers.
14. AI script-to-animation workspace
Design a guided workflow for generating a complete animation from a script.
Step 1 — Content input
Allow users to:

* Enter a topic.
* Write an animation prompt.
* Paste a complete script.
* Upload TXT, Markdown, or JSON files.
* Select the target language.
* Select the target audience.
* Select the video duration.
* Select the animation style.

Step 2 — Asset mapping
Display the characters, backgrounds, and objects mentioned in the script.
Allow users to:

* Assign uploaded assets.
* Select existing library assets.
* Upload missing assets.
* Replace assets.
* Assign characters to dialogue.
* Identify missing assets.

Step 3 — Scene generation
Display an AI-generated storyboard with:

* Scene title.
* Scene description.
* Scene duration.
* Background.
* Characters.
* Objects.
* Dialogue.
* Character actions.
* Camera instructions.
* Sound effects.
* Transitions.

Step 4 — Voice configuration
Assign voices to all characters and narrators.
Include voice preview, language, emotion, speed, and pronunciation settings.
Step 5 — Review animation plan
Show the complete structured animation plan.
Allow users to edit scenes, change timing, replace assets, and regenerate individual scenes.
Step 6 — Generate editable project
Display a generation progress interface with separate tasks:

* Analyzing script.
* Preparing assets.
* Removing backgrounds.
* Creating scenes.
* Generating character animations.
* Generating voiceovers.
* Synchronizing dialogue.
* Creating subtitles.
* Building timeline.

After generation, open the completed editable project in the main editor.
15. Storyboard workspace
Design a visual storyboard editor.
Each scene card should display:

* Scene number.
* Scene thumbnail.
* Scene title.
* Description.
* Duration.
* Characters.
* Background.
* Dialogue status.
* Animation status.
* Voiceover status.
* Generation status.

Support:

* Add scene.
* Duplicate scene.
* Delete scene.
* Reorder scenes.
* Split scene.
* Merge scenes.
* Edit scene prompt.
* Regenerate scene.
* Preview scene.
* Open scene in timeline.
* Select multiple scenes.
* Grid and list views.

Include a scene detail inspector for editing the selected scene.
16. Asset library
Create a complete asset management interface.
Asset categories

* Backgrounds
* Characters
* Objects
* Images
* Videos
* Music
* Sound effects
* Voice recordings
* Fonts
* SVG graphics
* Templates

Features

* Drag-and-drop upload.
* Multiple file selection.
* Asset preview.
* Search.
* Tags.
* Favorites.
* Folders.
* Recently used assets.
* Asset metadata.
* Transparent background indicator.
* File size.
* Image dimensions.
* Video duration.
* Usage information.
* Replace asset.
* Rename.
* Duplicate.
* Delete.
* Open file location.

Show realistic sample assets with visually consistent illustrations.
17. Background removal editor
Design a dedicated AI background removal workspace.
Include:

* Original image preview.
* Processed image preview.
* Before-and-after comparison slider.
* Transparent checkerboard background.
* Background color preview.
* AI model selector.
* Remove background button.
* Automatic object detection.
* Manual erase brush.
* Restore brush.
* Brush size.
* Edge refinement.
* Feather.
* Zoom and pan.
* Undo and redo.
* Reset.
* Apply and save.
* Export transparent PNG.

Show a realistic example of a character image being separated from its background.
Include processing, success, failure, and low-quality result states.
18. Character Studio
Design a dedicated character creation and management workspace.
Each character profile should contain:

* Character name.
* Character thumbnail.
* Original image.
* Transparent image.
* Character description.
* Character type.
* Voice profile.
* Available expressions.
* Available poses.
* Available animations.
* Rigging status.

Provide tabs:

* Overview
* Appearance
* Body Parts
* Rigging
* Expressions
* Animations
* Voice
* Lip Sync

Support creating reusable character profiles that can be used across multiple projects.
19. Character rigging workspace
Design a professional 2D character rigging interface.
Include:

* Character preview canvas.
* Skeleton and bone overlay.
* Joint markers.
* Body-part selection.
* Bone hierarchy.
* Parent-child relationships.
* Bone creation.
* Bone deletion.
* Joint positioning.
* Automatic rigging.
* Manual rigging.
* Pose detection.
* Body-part segmentation.
* Rotation limits.
* Inverse kinematics settings.
* Rig validation.
* Animation testing.

Provide a body-part panel containing:

* Head
* Hair
* Eyes
* Eyebrows
* Mouth
* Neck
* Torso
* Upper arms
* Forearms
* Hands
* Upper legs
* Lower legs
* Feet

Show the difference between an original character image and a prepared rigged character.
Clearly distinguish between static-image characters, sprite characters, and fully rigged characters.
20. Motion and animation library
Design a visual animation preset library.
Include categories:

* Idle
* Walking
* Running
* Jumping
* Sitting
* Standing
* Talking
* Listening
* Waving
* Pointing
* Dancing
* Facial expressions
* Eye movement
* Hand gestures
* Entrance
* Exit
* Custom motion

Each animation card should include:

* Animated preview or representative preview.
* Animation name.
* Duration.
* Loop indicator.
* Compatibility.
* Favorite button.
* Apply action.

Provide controls for:

* Animation speed.
* Direction.
* Duration.
* Loop count.
* Motion blending.
* Start and end positions.
* Custom movement path.

Allow users to preview animations before applying them.
21. Keyframe and motion editor
Design a detailed animation editor that supports:

* Position keyframes.
* Scale keyframes.
* Rotation keyframes.
* Opacity keyframes.
* Bone animation keyframes.
* Facial expression keyframes.
* Camera keyframes.
* Motion paths.
* Linear interpolation.
* Ease-in.
* Ease-out.
* Ease-in-out.
* Custom Bézier curves.

Include a graph editor with editable curve handles.
Provide a visual representation of movement paths directly on the preview canvas.
22. Voice Studio — VoxCPM2
Design a complete AI voice generation workspace using VoxCPM2 as the primary proposed local voice model.
Voice generation interface
Include:

* Character selection.
* Voice profile selection.
* Voice engine selection.
* Language selection.
* Dialogue input.
* Voice reference upload.
* Voice style description.
* Emotion.
* Speaking speed.
* Pronunciation settings.
* Pause controls.
* Generate Voice button.
* Stop generation.
* Regenerate.
* Audio preview.
* Audio waveform.
* Generated duration.
* Add to timeline.
* Download audio.

Voice library
Display reusable voice profiles with:

* Voice name.
* Assigned character.
* Language.
* Voice description.
* Voice preview.
* Model information.
* Local or cloud indicator.

Conversation editor
Create a multi-character dialogue interface.
Example:
Character A:
Hello! Today we are going to learn about Apache Kafka.
Character B:
What exactly is Apache Kafka?
Character A:
It is a distributed event streaming platform.
Allow users to reorder dialogue, assign voices, change emotions, regenerate individual lines, and synchronize dialogue with scene timing.
Include consent confirmation for voice cloning.
Model-specific controls should be configurable because not every AI model supports every voice parameter.
23. Lip synchronization editor
Design a dedicated lip-sync workspace.
Include:

* Character face preview.
* Audio waveform.
* Dialogue transcript.
* Phoneme timeline.
* Mouth-shape timeline.
* Automatic synchronization.
* Manual mouth-shape selection.
* Timing adjustment.
* Expression controls.
* Blinking controls.
* Preview playback.
* Regenerate.
* Apply to character.

Display mouth shapes such as:

* Closed
* A
* E
* O
* U
* M/B/P
* F/V

Show how mouth-shape markers align with the voiceover waveform.
24. Camera and scene composition
Design camera controls within the main editor.
Include:

* Camera position.
* Zoom.
* Pan.
* Rotation.
* Camera shake.
* Character tracking.
* Wide shot.
* Medium shot.
* Close-up.
* Automatic framing.
* Camera motion presets.
* Camera keyframes.
* Parallax and depth layers.

Allow users to visualize camera movement and framing directly on the canvas.
25. Audio editor
Design a professional audio editing workspace.
Include:

* Multi-track audio timeline.
* Voiceover tracks.
* Background music.
* Sound effects.
* Audio waveform.
* Volume meters.
* Track mixer.
* Mute and solo.
* Volume keyframes.
* Fade in and fade out.
* Noise reduction.
* Audio normalization.
* Audio ducking.
* Playback speed.
* Audio trimming.
* Silence removal.
* Audio synchronization.

Include an audio asset library with preview controls.
26. Text and subtitle editor
Design a text and caption workspace.
Include:

* Text templates.
* Title templates.
* Animated text.
* Speech bubbles.
* Automatic subtitles.
* Subtitle translation.
* Manual subtitle editing.
* SRT and VTT import and export.
* Font selection.
* Font size.
* Font weight.
* Text color.
* Text alignment.
* Line spacing.
* Letter spacing.
* Text outline.
* Text shadow.
* Text background.
* Text animation.
* Word highlighting.

Support Khmer Unicode, English, and Korean text.
Include a subtitle table synchronized with the video timeline.
27. Effects and transitions
Create a searchable visual effects library.
Effects

* Blur
* Glow
* Shadow
* Motion blur
* Particles
* Rain
* Snow
* Smoke
* Lighting
* Color correction
* Vintage
* Cinematic
* Animated overlays

Transitions

* Fade
* Dissolve
* Slide
* Zoom
* Wipe
* Push
* Spin
* Camera transition

Each preset should include a preview, name, duration, favorite action, and drag-to-timeline interaction.
28. Template library
Create a template discovery and management workspace.
Include categories:

* Educational videos
* Animated stories
* Software tutorials
* YouTube introductions
* Product demonstrations
* Social media videos
* Marketing videos
* Character conversations
* Animated infographics
* Language learning videos

Provide:

* Template thumbnails.
* Preview.
* Duration.
* Aspect ratio.
* Required assets.
* Number of scenes.
* Use Template button.
* Save as custom template.
* Favorite.
* Search and filtering.

29. Export dialog
Design a professional video export dialog.
Video settings

* File name.
* Output folder.
* Aspect ratio.
* Resolution.
* Custom width and height.
* Frame rate.
* Video format.
* Codec.
* Bitrate.
* Quality.
* Hardware acceleration.
* Transparent background where supported.
* Export selected scene.
* Export selected time range.
* Export entire project.

Platform presets

* YouTube
* YouTube Shorts
* TikTok
* Facebook
* Instagram Reels
* Instagram Feed
* Custom

Resolution presets

* 480p
* 720p
* 1080p
* 1440p
* 4K
* Custom

Output formats

* MP4
* MOV
* WebM
* GIF
* PNG sequence
* WAV
* MP3

Display:

* Video preview.
* Output dimensions.
* Estimated file size.
* Estimated render time.
* Video duration.
* Compatibility warnings.
* Available storage.
* Export button.

30. Export Manager
Design an export queue interface.
Include:

* Project thumbnail.
* Export file name.
* Output format.
* Resolution.
* Progress bar.
* Rendering speed.
* Estimated remaining time.
* Current rendering stage.
* Pause where supported.
* Resume where supported.
* Cancel.
* Retry.
* Open output folder.
* Completed export history.
* Failed export history.

Allow multiple export tasks to be queued.
31. AI Model Manager
The application must prioritize local AI models and avoid mandatory paid API subscriptions.
Design a complete AI Model Manager.
Model categories

* Language models
* Background removal
* Voice generation
* Object segmentation
* Pose detection
* Lip synchronization
* Speech recognition
* Image generation
* Video generation

Example models and engines

* Qwen through Ollama
* VoxCPM2
* U²-Net through rembg
* SAM 2
* MediaPipe
* Whisper
* Rhubarb Lip Sync
* Optional image-to-video models

Each model card should display:

* Model name.
* Description.
* Version.
* Download size.
* Required RAM.
* Required VRAM.
* License.
* Installation status.
* Compatibility status.
* Local or cloud processing.
* Download.
* Update.
* Remove.
* Configure.
* Test model.

Hardware information
Display:

* CPU.
* GPU.
* Total RAM.
* Available RAM.
* Total VRAM.
* Available VRAM.
* Available storage.
* Supported acceleration methods.

Processing modes

* Local only.
* Hybrid.
* Cloud only.

For paid cloud providers, show:

* API key configuration.
* Connection status.
* Usage information.
* Estimated cost.
* Spending limit.
* Confirmation before paid requests.

Use illustrative hardware and model data in the prototype. Do not present mock values as verified system requirements.
32. AI task and processing center
Design a global background task manager.
Support tasks such as:

* Model downloading.
* Background removal.
* Character preparation.
* Voice generation.
* Script analysis.
* Animation generation.
* Subtitle generation.
* Video rendering.

Display:

* Task name.
* Associated project.
* Progress.
* Current stage.
* Elapsed time.
* Estimated remaining time.
* Resource usage.
* Pause or cancel where supported.
* Retry.
* Error details.

Users should be able to continue editing while background tasks are running.
33. Application Settings
Create a settings interface with the following categories:
General

* Language.
* Theme.
* Startup behavior.
* Default workspace.
* Default project location.

Editor

* Default resolution.
* Default frame rate.
* Timeline snapping.
* Preview quality.
* Auto-save interval.
* Undo history limit.

Performance

* GPU acceleration.
* Rendering device.
* CPU usage.
* Memory limit.
* Cache size.
* Proxy generation.
* Background processing.

AI

* Default AI provider.
* Default local language model.
* Voice generation model.
* Background removal model.
* Model storage location.
* Local and cloud processing preferences.

Storage

* Project storage.
* Model storage.
* Temporary files.
* Cache management.
* Storage usage.
* Clear cache.

Privacy and security

* Local data processing.
* Cloud processing consent.
* API key management.
* Voice cloning consent.
* Diagnostic data preferences.

Keyboard shortcuts

* Search shortcuts.
* Customize shortcuts.
* Reset shortcuts.
* Import and export shortcut profiles.

About

* Application version.
* Check for updates.
* Open-source licenses.
* Documentation.
* Report an issue.

34. Essential interactive prototype behaviors
Do not create only static screenshots.
Build an interactive frontend prototype that demonstrates the main application workflow.
Implement realistic simulated interactions for:

* Navigation between all application pages.
* Creating a project.
* Opening an example project.
* Importing local sample images.
* Selecting assets.
* Dragging assets onto the canvas.
* Selecting layers.
* Moving and resizing objects.
* Changing property values.
* Showing and hiding layers.
* Locking layers.
* Reordering layers.
* Selecting timeline clips.
* Moving the playhead.
* Timeline zoom.
* Simulated playback.
* Adding and removing tracks.
* Changing animation presets.
* Adding simulated keyframes.
* Editing scene prompts.
* Reordering storyboard scenes.
* AI Director conversations.
* Simulated AI generation progress.
* Background removal preview.
* Voice generation configuration.
* Voiceover preview using authorized sample audio where available.
* Changing export settings.
* Simulated export progress.
* AI model installation states.
* Theme switching.
* Opening and closing dialogs.
* Resizing editor panels.
* Context menus.
* Keyboard shortcuts.

Use mock data and simulated AI results where actual AI processing is not available.
Clearly distinguish simulated functionality from real processing.
Every major visible control should perform a meaningful prototype interaction or be clearly identified as unavailable.
35. Example project for the prototype
Create a fully populated demonstration project named:
How Apache Kafka Works
Project configuration:

* Aspect ratio: 16:9
* Resolution: 1920 × 1080
* Frame rate: 30 FPS
* Duration: approximately 60 seconds

Characters

* Alex — software developer and narrator.
* Mia — student learning about Apache Kafka.

Assets

* Modern office background.
* Computer desk.
* Laptop.
* Server icons.
* Producer icons.
* Consumer icons.
* Kafka topic diagram.
* Message animation objects.
* Speech bubbles.
* Educational text overlays.

Scene 1 — Introduction
Alex introduces Apache Kafka while Mia listens.
Scene 2 — The problem
Show multiple applications sending large amounts of data.
Scene 3 — Kafka architecture
Animate producers, Kafka topics, brokers, and consumers.
Scene 4 — Message flow
Animate messages moving between system components.
Scene 5 — Summary
Alex and Mia summarize the lesson.
Populate the timeline with:

* Background clips.
* Character clips.
* Object clips.
* Camera animations.
* Voiceover clips.
* Subtitles.
* Background music.
* Sound effects.
* Transitions.
* Keyframes.

Use this project consistently across the editor, storyboard, AI Director, character workspace, voice workspace, and export screens.
The prototype should look like a real application with an active editing project, not a collection of empty pages.
36. Responsive desktop behavior
Optimize the application for:

* 1280 × 720
* 1440 × 900
* 1920 × 1080
* 2560 × 1440
* Ultrawide desktop monitors

The application should adapt through:

* Resizable panels.
* Collapsible sidebars.
* Scrollable property inspectors.
* Flexible preview canvas.
* Adjustable timeline height.
* Compact toolbar behavior.
* Fullscreen workspaces.

Do not prioritize mobile layouts because this is a desktop-first professional creative application.
37. Accessibility and usability
Ensure:

* Readable text contrast.
* Visible keyboard focus.
* Accessible form labels.
* Clear hover and selected states.
* Keyboard navigation.
* Screen-reader-friendly controls where practical.
* Consistent shortcuts.
* Tooltips for unfamiliar icons.
* Confirmation for destructive actions.
* Undo support.
* Clear error messages.
* Progress feedback for long-running tasks.
* Status indicators that do not rely on color alone.

38. Frontend prototype implementation
If the design environment supports frontend code generation, use:

* React
* TypeScript
* Tailwind CSS
* Lucide icons
* Reusable UI components
* Mock project data
* Local frontend state
* Local storage for prototype preferences

Use a modular component structure.
Suggested component organization:

* AppShell
* HomeDashboard
* ProjectManager
* EditorWorkspace
* EditorToolbar
* MediaPanel
* AssetLibrary
* PreviewCanvas
* LayerPanel
* PropertyInspector
* Timeline
* TimelineTrack
* TimelineClip
* KeyframeEditor
* AIDirector
* Storyboard
* CharacterStudio
* RiggingEditor
* VoiceStudio
* LipSyncEditor
* AudioMixer
* SubtitleEditor
* ExportDialog
* ExportManager
* AIModelManager
* TaskManager
* Settings

Keep the UI architecture compatible with future integration into an Electron desktop application.
Do not implement real AI inference, external paid API calls, production rendering, or backend services during this design phase.
39. Design quality requirements
The final result must:

* Look like a premium desktop creative application.
* Have a professional CapCut-inspired editing experience.
* Use an original and consistent visual identity.
* Include a realistic multi-layer timeline.
* Include a visually rich preview canvas.
* Include an integrated AI Director.
* Include a complete character animation workflow.
* Include a complete voice generation workflow.
* Include a local AI Model Manager.
* Include a professional export workflow.
* Use realistic project data and visual assets.
* Provide meaningful interactions between screens.
* Maintain consistent navigation and component styling.
* Support beginner-friendly and advanced workflows.
* Avoid generic dashboard designs.
* Avoid excessive whitespace.
* Avoid unnecessary decorative elements.
* Avoid unfinished placeholder pages.
* Avoid fake buttons with no interaction.

40. Expected deliverables
Produce the following:

1. Complete application information architecture.
2. Consistent visual design system.
3. High-fidelity desktop application screens.
4. Interactive main video editor.
5. Interactive multi-track timeline prototype.
6. AI prompt-to-animation workflow.
7. Character preparation and rigging workflow.
8. Voice generation and lip-sync workflow.
9. Storyboard and scene management workflow.
10. Export and AI Model Manager interfaces.
11. Connected navigation across the application.
12. Realistic demonstration project.
13. Reusable frontend components.
14. Responsive desktop workspace layouts.
15. Documentation of simulated features and future integration points.

41. Design execution order
Start by establishing the design system and application shell.
Then implement the screens in the following order:
Phase 1:

* Home dashboard
* New project dialog
* Main animation editor
* Asset panel
* Preview canvas
* Layer management
* Property inspector
* Multi-track timeline

Phase 2:

* AI Director
* Script-to-animation workflow
* Storyboard
* Scene management

Phase 3:

* Character Studio
* Background removal
* Character rigging
* Motion library
* Keyframe editor

Phase 4:

* Voice Studio
* Lip synchronization
* Audio editor
* Subtitle editor

Phase 5:

* Export dialog
* Export Manager
* AI Model Manager
* Background task manager
* Settings
* Template library

Prioritize completing a polished and functional main editor before expanding to secondary screens.
42. Final instructions
Do not create a marketing website or landing page.
Do not create only a dashboard.
Do not create disconnected static mockups.
Build a complete desktop application UI/UX prototype with realistic interactions and a consistent professional editing experience.
Make reasonable design decisions independently where details are unspecified.
Use mock data and simulated processing to demonstrate functionality without requiring paid AI APIs.
Preserve all visual elements as independent editable layers in the prototype's project structure.
The most important experience to demonstrate is:
Upload assets → Enter animation prompt → Generate storyboard → Prepare characters → Generate dialogue and voiceovers → Create editable animation layers → Review and edit timeline → Export video.
Start designing and building the interactive application prototype now.
