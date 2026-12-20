// The shortcut registry's action table (REQ-04, SYS-03; DEC-047 items 1, 4 and 7). One row per action:
// its label and category as Settings shows them, its scope, and its default bindings. Labels and categories
// follow the design's master list (design/prototype/project/Settings.dc.html:171); the bindings are the ones the
// app has today (EditorScreen, PreviewScreen and ProjectRuntime key handlers, as committed at the start of DEV-057).
// Only actions that work are listed (REQ-04 AC1): no AI Director or voice action (DD-24), no tool or ruler
// action while those are not built. The clipboard actions copy and paste keys in the editor (TIME-08, DEV-182);
// they are fixed, because Mod+C and Mod+V are reserved (DD-23), and they never run in a text field, which keeps
// its own copy and paste.

import type { Binding } from './binding';

/** Scopes, most general first. Canvas, timeline and layers apply while focus is inside them (DEC-047 item 4). */
export const SHORTCUT_SCOPES = ['global', 'editor', 'canvas', 'timeline', 'layers', 'preview', 'dialog'] as const;
export type ShortcutScope = (typeof SHORTCUT_SCOPES)[number];

/** Each scope's parent. The dialog scope stands alone: an open dialog suspends every other scope. */
export const SCOPE_PARENT: Readonly<Record<ShortcutScope, ShortcutScope | null>> = {
  global: null,
  editor: 'global',
  canvas: 'editor',
  timeline: 'editor',
  layers: 'editor',
  preview: 'global',
  dialog: null,
};

/** Settings' category chips, in the design's order, without AI and Tools (DD-24). */
export const SHORTCUT_CATEGORIES = ['File', 'Edit', 'Playback', 'Timeline', 'View', 'App'] as const;
export type ShortcutCategory = (typeof SHORTCUT_CATEGORIES)[number];

export interface ShortcutActionDef {
  readonly label: string;
  readonly category: ShortcutCategory;
  readonly scope: ShortcutScope;
  /** At most two (MAX_BINDINGS_PER_ACTION). */
  readonly defaults: readonly Binding[];
  /** Cannot be rebound; Settings lists it read-only. */
  readonly fixed?: true;
  /** May run while a text field has focus; only Ctrl or Cmd bindings ever do (DEC-047 item 5). */
  readonly inInputs?: true;
}

const ACTIONS = {
  // File
  'project.new': { label: 'New project', category: 'File', scope: 'global', defaults: ['Mod+KeyN'], inInputs: true },
  'project.open': { label: 'Open project', category: 'File', scope: 'global', defaults: ['Mod+KeyO'], inInputs: true },
  'project.save': { label: 'Save', category: 'File', scope: 'global', defaults: ['Mod+KeyS'], inInputs: true },
  'project.export': { label: 'Export', category: 'File', scope: 'global', defaults: ['Mod+KeyE'] },
  // Edit
  'edit.undo': { label: 'Undo', category: 'Edit', scope: 'global', defaults: ['Mod+KeyZ'], fixed: true },
  'edit.redo': { label: 'Redo', category: 'Edit', scope: 'global', defaults: ['Mod+Shift+KeyZ', 'Mod+KeyY'], fixed: true },
  'edit.copy': { label: 'Copy keys', category: 'Edit', scope: 'editor', defaults: ['Mod+KeyC'], fixed: true },
  'edit.paste': { label: 'Paste keys', category: 'Edit', scope: 'editor', defaults: ['Mod+KeyV'], fixed: true },
  'edit.duplicate': { label: 'Duplicate', category: 'Edit', scope: 'editor', defaults: ['Mod+KeyD'] },
  'edit.delete': { label: 'Delete selection', category: 'Edit', scope: 'editor', defaults: ['Delete', 'Backspace'] },
  'edit.deselect': { label: 'Clear selection', category: 'Edit', scope: 'editor', defaults: ['Escape'], fixed: true },
  'layer.group': { label: 'Group layers', category: 'Edit', scope: 'editor', defaults: ['Mod+KeyG'] },
  'layer.ungroup': { label: 'Ungroup', category: 'Edit', scope: 'editor', defaults: ['Mod+Shift+KeyG'] },
  'layer.forward': { label: 'Bring forward', category: 'Edit', scope: 'editor', defaults: ['Mod+BracketRight'] },
  'layer.front': { label: 'Bring to front', category: 'Edit', scope: 'editor', defaults: ['Mod+Shift+BracketRight'] },
  'layer.backward': { label: 'Send backward', category: 'Edit', scope: 'editor', defaults: ['Mod+BracketLeft'] },
  'layer.back': { label: 'Send to back', category: 'Edit', scope: 'editor', defaults: ['Mod+Shift+BracketLeft'] },
  'layer.lock': { label: 'Lock layer', category: 'Edit', scope: 'editor', defaults: ['Shift+KeyL'] },
  'layer.hide': { label: 'Hide layer', category: 'Edit', scope: 'editor', defaults: ['Shift+KeyH'] },
  // Playback: global, so the editor and Preview register the same actions
  'playback.toggle': { label: 'Play / pause', category: 'Playback', scope: 'global', defaults: ['Space'] },
  'playback.start': { label: 'Go to start', category: 'Playback', scope: 'global', defaults: ['Home'] },
  'playback.end': { label: 'Go to end', category: 'Playback', scope: 'global', defaults: ['End'] },
  'playback.previousFrame': { label: 'Previous frame', category: 'Playback', scope: 'global', defaults: ['ArrowLeft'] },
  'playback.nextFrame': { label: 'Next frame', category: 'Playback', scope: 'global', defaults: ['ArrowRight'] },
  'playback.backSecond': { label: 'Back one second', category: 'Playback', scope: 'global', defaults: ['Shift+ArrowLeft'] },
  'playback.forwardSecond': { label: 'Forward one second', category: 'Playback', scope: 'global', defaults: ['Shift+ArrowRight'] },
  'playback.loop': { label: 'Loop playback', category: 'Playback', scope: 'global', defaults: ['KeyL'] },
  'playback.shuttleBack': { label: 'Shuttle backward', category: 'Playback', scope: 'editor', defaults: ['Alt+KeyJ'] },
  'playback.shuttleForward': { label: 'Shuttle forward', category: 'Playback', scope: 'editor', defaults: ['Alt+KeyL'] },
  'playback.mute': { label: 'Mute', category: 'Playback', scope: 'preview', defaults: ['KeyM'] },
  // Timeline
  'timeline.split': { label: 'Split clip at playhead', category: 'Timeline', scope: 'editor', defaults: ['KeyS'] },
  'keyframe.add': { label: 'Add keyframe', category: 'Timeline', scope: 'editor', defaults: ['KeyK'] },
  'keyframe.previous': { label: 'Previous keyframe', category: 'Timeline', scope: 'editor', defaults: ['BracketLeft'] },
  'keyframe.next': { label: 'Next keyframe', category: 'Timeline', scope: 'editor', defaults: ['BracketRight'] },
  'keyframe.earlier': { label: 'Move keyframes one frame earlier', category: 'Timeline', scope: 'editor', defaults: ['Alt+Comma'] },
  'keyframe.later': { label: 'Move keyframes one frame later', category: 'Timeline', scope: 'editor', defaults: ['Alt+Period'] },
  'clip.earlier': { label: 'Move clips one frame earlier', category: 'Timeline', scope: 'editor', defaults: ['Alt+ArrowLeft'] },
  'clip.later': { label: 'Move clips one frame later', category: 'Timeline', scope: 'editor', defaults: ['Alt+ArrowRight'] },
  'clip.earlierSecond': { label: 'Move clips one second earlier', category: 'Timeline', scope: 'editor', defaults: ['Alt+Shift+ArrowLeft'] },
  'clip.laterSecond': { label: 'Move clips one second later', category: 'Timeline', scope: 'editor', defaults: ['Alt+Shift+ArrowRight'] },
  'timeline.inPoint': { label: 'Set in point', category: 'Timeline', scope: 'editor', defaults: ['KeyI'] },
  'timeline.outPoint': { label: 'Set out point', category: 'Timeline', scope: 'editor', defaults: ['KeyO'] },
  'timeline.clearRange': { label: 'Clear in and out points', category: 'Timeline', scope: 'editor', defaults: ['Alt+KeyX'] },
  'timeline.zoomIn': { label: 'Zoom timeline in', category: 'Timeline', scope: 'editor', defaults: ['Equal', 'Shift+Equal'] },
  'timeline.zoomOut': { label: 'Zoom timeline out', category: 'Timeline', scope: 'editor', defaults: ['Minus', 'NumpadSubtract'] },
  'timeline.snap': { label: 'Toggle snapping', category: 'Timeline', scope: 'editor', defaults: ['KeyN'] },
  // View
  'view.cameraStage': { label: 'Camera / stage view', category: 'View', scope: 'editor', defaults: ['Shift+KeyC'] },
  // App
  'app.palette': { label: 'Command palette', category: 'App', scope: 'global', defaults: ['Mod+KeyK'], inInputs: true },
  'app.settings': { label: 'Open Settings', category: 'App', scope: 'global', defaults: ['Mod+Comma'], inInputs: true },
} satisfies Record<string, ShortcutActionDef>;

export type ActionId = keyof typeof ACTIONS;

export const SHORTCUT_ACTIONS: Readonly<Record<ActionId, ShortcutActionDef>> = ACTIONS;

/** Every action ID, in table order. */
export const ACTION_IDS = Object.keys(ACTIONS) as [ActionId, ...ActionId[]];
