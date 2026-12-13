// Editor view state (not saved): the selection and the scene being arranged. Document edits go through
// the project store; this store holds only what the editor shows.
import { create } from 'zustand';

export type RailTab = 'media' | 'backgrounds' | 'objects';

interface EditorState {
  projectId: string | null;
  selection: string[];
  sceneId: string | null;
  rail: RailTab;
  /** Shown on the canvas while a drag snaps: stage x or y values. */
  guides: { x: number[]; y: number[] };
  /** Read by screen readers after canvas edits (polite live region). */
  message: string;
  announce: (m: string) => void;
  reset: (projectId: string | null) => void;
  select: (ids: string[]) => void;
  setScene: (id: string) => void;
  setRail: (tab: RailTab) => void;
  setGuides: (g: { x: number[]; y: number[] }) => void;
}

export const useEditorStore = create<EditorState>()((set) => ({
  projectId: null,
  selection: [],
  sceneId: null,
  rail: 'media',
  guides: { x: [], y: [] },
  message: '',
  announce: (message) => set({ message }),
  reset: (projectId) => set({ projectId, selection: [], sceneId: null, guides: { x: [], y: [] } }),
  select: (ids) => set({ selection: [...new Set(ids)] }),
  setScene: (id) => set({ sceneId: id }),
  setRail: (rail) => set({ rail }),
  setGuides: (guides) => set({ guides }),
}));
