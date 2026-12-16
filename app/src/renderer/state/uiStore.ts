// UI state only (ARC-05 foundation). Project state arrives in M1 (DEV-043) as a separate store;
// the active screen is owned by the router, so it is not copied here.
import { create } from 'zustand';
import type { AppError, AppInfo } from '../../shared/schema';

export type AppStatus = 'starting' | 'ready' | 'failed';

export interface UiState {
  status: AppStatus;
  appInfo: AppInfo | null;
  startupError: AppError | null;
  /** Dark only in the MVP; Light and System are disabled with a reason (DQ-08, DD-10). */
  theme: 'dark';
  sidebarCollapsed: boolean;
  helpOpen: boolean;
  paletteOpen: boolean;
  setReady: (info: AppInfo) => void;
  setFailed: (error: AppError) => void;
  setHelpOpen: (open: boolean) => void;
  setPaletteOpen: (open: boolean) => void;
  toggleSidebar: () => void;
}

export const createUiStore = () =>
  create<UiState>()((set) => ({
    status: 'starting',
    appInfo: null,
    startupError: null,
    theme: 'dark',
    sidebarCollapsed: false,
    helpOpen: false,
    paletteOpen: false,
    setReady: (info) => set({ status: 'ready', appInfo: info, startupError: null }),
    setFailed: (error) => set({ status: 'failed', startupError: error }),
    setHelpOpen: (open) => set({ helpOpen: open }),
    setPaletteOpen: (open) => set({ paletteOpen: open }),
    toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
  }));

export const useUiStore = createUiStore();
