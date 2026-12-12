// In-app confirmation dialogs as promises (used for discard and quit prompts; D3 actions are confirmed by main).
import { create } from 'zustand';

export interface ConfirmRequest {
  title: string;
  body: string;
  /** Buttons from left to right; the result is the chosen button's value, or 'cancel' for Esc. */
  buttons: { label: string; value: string; variant?: 'primary' | 'secondary' | 'ghost' }[];
}
interface ConfirmState {
  current: (ConfirmRequest & { resolve: (v: string) => void }) | null;
  ask: (r: ConfirmRequest) => Promise<string>;
  answer: (v: string) => void;
}
export const useConfirmStore = create<ConfirmState>()((set, get) => ({
  current: null,
  ask: (r) =>
    new Promise<string>((resolve) => {
      get().current?.resolve('cancel');
      set({ current: { ...r, resolve } });
    }),
  answer: (v) => {
    const c = get().current;
    set({ current: null });
    c?.resolve(v);
  },
}));
export const ask = (r: ConfirmRequest) => useConfirmStore.getState().ask(r);
