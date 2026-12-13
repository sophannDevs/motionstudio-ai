// A minimal toast queue for M1: results and Undo (SI:48, SI:189). The full notification system is
// DEV-058 (SYS-04, MS-02); this keeps its rules: text plus icon, an optional action, and auto-dismiss.
import { create } from 'zustand';

export type ToastTone = 'info' | 'success' | 'warning' | 'error';
export interface Toast {
  id: number;
  tone: ToastTone;
  title: string;
  detail?: string;
  action?: { label: string; run: () => void };
  /** Milliseconds before it closes on its own; 0 keeps it until closed. */
  timeout: number;
}

interface ToastState {
  toasts: Toast[];
  push: (t: Omit<Toast, 'id' | 'timeout'> & { timeout?: number }) => number;
  dismiss: (id: number) => void;
}

let next = 1;
export const useToastStore = create<ToastState>()((set) => ({
  toasts: [],
  push: (t) => {
    const id = next++;
    const toast: Toast = { timeout: t.tone === 'error' ? 0 : 6000, ...t, id };
    set((s) => ({ toasts: [...s.toasts.slice(-3), toast] }));
    return id;
  },
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));

export const toast = (t: Omit<Toast, 'id' | 'timeout'> & { timeout?: number }) => useToastStore.getState().push(t);
