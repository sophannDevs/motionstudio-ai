// Editor view state (not saved): selection, playhead, transport and view options. Document edits go through
// the project store; this store holds only what the editor shows.
import { create } from 'zustand';
import type { ClipKey, KeyRef, PoseClip } from '../../../shared/commands';
import { useProjectStore } from '../../state/projectStore';
import { registerSelectionScope } from '../../state/selectionScopes';
import { NO_FILTER, type TrackFilter } from './trackFilter';

export type RailTab = 'media' | 'characters' | 'backgrounds' | 'objects' | 'audio' | 'text';
export type CanvasMode = 'camera' | 'stage';
/** The timeline area shows the dope sheet (tracks and key diamonds) or the value graph (DD-30). */
export type TimelineView = 'dope' | 'curves';

/** Timeline zoom limits in screen pixels per second. 10, 600 and the initial 80 are assumptions [A]. */
export const ZOOM = { min: 10, max: 600, initial: 80 } as const;

interface EditorState {
  projectId: string | null;
  selection: string[];
  /** Clips selected in the timeline. */
  clips: string[];
  /** Keys selected in the timeline. */
  keys: KeyRef[];
  /** Copied keys (TIME-08): in this window only, not the system clipboard, lost on quit or when another project opens. */
  clipboard: ClipKey[];
  /** A copied pose (CHAR-09): in this window only, lost on quit or when another project opens. */
  pose: PoseClip | null;
  /** The audio track last chosen in the timeline, for S and "Add to timeline" (DEV-091). */
  audioTrack: string | null;
  /** The selected part of the one selected character layer, or null for the whole character (CHAR-02). */
  part: string | null;
  rail: RailTab;
  /** Shown on the canvas while a drag snaps: stage x or y values. */
  guides: { x: number[]; y: number[] };
  /** Read by screen readers after edits (polite live region). */
  message: string;
  /** The playhead, in ticks; always on a frame start. */
  playhead: number;
  playing: boolean;
  /** Playback speed and direction (shuttle): 1, 2, 4 forwards, −1, −2, −4 backwards. */
  rate: number;
  loop: boolean;
  snap: boolean;
  /** Camera view shows the exported framing; Stage view shows the whole stage with the camera frame (CAM-02). */
  mode: CanvasMode;
  safeAreas: boolean;
  /** Timeline zoom in screen pixels per second. */
  zoom: number;
  timelineView: TimelineView;
  /** Which timeline tracks show (TIME-11): a view state, cleared with the project's session. */
  trackFilter: TrackFilter;
  setTrackFilter: (change: Partial<TrackFilter>) => void;
  announce: (m: string) => void;
  reset: (projectId: string | null) => void;
  select: (ids: string[]) => void;
  selectPart: (partId: string | null) => void;
  selectClips: (ids: string[]) => void;
  selectKeys: (keys: KeyRef[]) => void;
  setClipboard: (keys: ClipKey[]) => void;
  setPose: (pose: PoseClip | null) => void;
  selectAudioTrack: (id: string | null) => void;
  setRail: (tab: RailTab) => void;
  setGuides: (g: { x: number[]; y: number[] }) => void;
  setPlayhead: (tick: number) => void;
  setPlaying: (playing: boolean, rate?: number) => void;
  setLoop: (loop: boolean) => void;
  setSnap: (snap: boolean) => void;
  setMode: (mode: CanvasMode) => void;
  setSafeAreas: (on: boolean) => void;
  setZoom: (pxPerSecond: number) => void;
  setTimelineView: (view: TimelineView) => void;
  /** Properties whose dimmed curve the Curves view does not draw (a view state, not saved). */
  graphHidden: string[];
  toggleGraphProp: (prop: string) => void;
}

const initial = {
  selection: [] as string[],
  clips: [] as string[],
  keys: [] as KeyRef[],
  clipboard: [] as ClipKey[],
  pose: null as PoseClip | null,
  audioTrack: null as string | null,
  part: null as string | null,
  guides: { x: [] as number[], y: [] as number[] },
  playhead: 0,
  playing: false,
  rate: 1,
  timelineView: 'dope' as TimelineView,
  graphHidden: [] as string[],
  trackFilter: NO_FILTER,
};

export const useEditorStore = create<EditorState>()((set) => ({
  projectId: null,
  ...initial,
  rail: 'media',
  message: '',
  loop: false,
  snap: true,
  mode: 'camera',
  safeAreas: false,
  zoom: ZOOM.initial,
  announce: (message) => set({ message }),
  reset: (projectId) => set({ projectId, ...initial }),
  // Choosing layers clears the clip and key selection, so S and Delete act on what was chosen last.
  select: (ids) => set({ selection: [...new Set(ids)], clips: [], keys: [], audioTrack: null, part: null }),
  selectPart: (part) => set({ part }),
  selectClips: (ids) => set({ clips: [...new Set(ids)] }),
  selectKeys: (keys) => set({ keys }),
  setClipboard: (clipboard) => set({ clipboard }),
  setPose: (pose) => set({ pose }),
  selectAudioTrack: (audioTrack) => set({ audioTrack }),
  setRail: (rail) => set({ rail }),
  setGuides: (guides) => set({ guides }),
  setPlayhead: (playhead) => set({ playhead: Math.max(0, Math.round(playhead)) }),
  setPlaying: (playing, rate) => set((s) => ({ playing, rate: rate ?? (playing ? s.rate : 1) })),
  setLoop: (loop) => set({ loop }),
  setSnap: (snap) => set({ snap }),
  setMode: (mode) => set({ mode }),
  setSafeAreas: (safeAreas) => set({ safeAreas }),
  setZoom: (zoom) => set({ zoom: Math.min(ZOOM.max, Math.max(ZOOM.min, zoom)) }),
  setTimelineView: (timelineView) => set({ timelineView }),
  setTrackFilter: (change) => set((s) => ({ trackFilter: { ...s.trackFilter, ...change } })),
  toggleGraphProp: (prop) => set((s) => ({ graphHidden: s.graphHidden.includes(prop) ? s.graphHidden.filter((p) => p !== prop) : [...s.graphHidden, prop] })),
}));

// Closing a project and opening it again keeps its id, so `reset` does not run; the session is new each time.
useProjectStore.subscribe((s, prev) => {
  if (s.session !== prev.session) useEditorStore.setState({ trackFilter: NO_FILTER });
});

// Undo brings back the selection the command started from; Redo the one shown when Undo ran (REQ-06 AC4; DEV-058).
type EditorSelection = Pick<EditorState, 'selection' | 'clips' | 'keys' | 'audioTrack' | 'part'>;
registerSelectionScope('editor', {
  capture: (): EditorSelection => {
    const { selection, clips, keys, audioTrack, part } = useEditorStore.getState();
    return { selection, clips, keys, audioTrack, part };
  },
  restore: (snapshot) => useEditorStore.setState(snapshot as EditorSelection),
});
