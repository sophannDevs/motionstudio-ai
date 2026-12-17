// The notification system's state (SYS-04; REQ-06; DEV-058). One API, `toast()`, for every screen; one host,
// `ui/ToastHost.tsx`, shows it. The rules (DD-28, the DQ-05 answer; owner's answers Q2, Q3, 2026-12-17):
// - durations come from the toast, never from the caller: 2.6 s plain, 5 s with an action or Undo, errors stay
//   until dismissed;
// - one toast at a time: a new toast replaces the one shown. Errors are kept apart: one error is shown, later
//   errors wait for it to be dismissed, and an error never holds back the other toasts.
// - Undo is bound to one history entry by its ID, never to "the newest change" (REQ-06; DEC-049).
import { create } from 'zustand';

export type ToastTone = 'info' | 'success' | 'warning' | 'error';
export interface Toast {
  id: number;
  tone: ToastTone;
  title: string;
  detail?: string;
  /** One action, for example Retry or an Undo that is not a history step (a deleted project). */
  action?: { label: string; run: () => void };
  /** The history entry this toast's Undo reverts. */
  undo?: number;
}
export type ToastInput = Omit<Toast, 'id'>;

export const TOAST_PLAIN_MS = 2600;
export const TOAST_ACTION_MS = 5000;
/** Errors waiting behind the one shown; the oldest waiting one is dropped beyond this [A]. */
export const MAX_WAITING_ERRORS = 5;

/** How long a toast stays on its own: null for an error, which stays until dismissed (DQ-05). */
export function toastDuration(t: Pick<Toast, 'tone' | 'action' | 'undo'>): number | null {
  if (t.tone === 'error') return null;
  return t.action || t.undo !== undefined ? TOAST_ACTION_MS : TOAST_PLAIN_MS;
}

interface ToastState {
  /** The non-error toast shown, if any. */
  current: Toast | null;
  /** Errors: the first is shown, the others wait. */
  errors: Toast[];
  /** What is on screen: the shown error, then the shown toast. */
  toasts: Toast[];
  push: (t: ToastInput) => number;
  dismiss: (id: number) => void;
  clear: () => void;
}

const visible = (errors: Toast[], current: Toast | null): Toast[] => [...errors.slice(0, 1), ...(current ? [current] : [])];

let next = 1;
export const useToastStore = create<ToastState>()((set) => ({
  current: null,
  errors: [],
  toasts: [],
  push: (input) => {
    const t: Toast = { ...input, id: next++ };
    set((s) => {
      // The shown error stays until dismissed; beyond the cap, the oldest waiting error is dropped.
      const errors = t.tone === 'error' ? (s.errors.length > MAX_WAITING_ERRORS ? [s.errors[0]!, ...s.errors.slice(2), t] : [...s.errors, t]) : s.errors;
      const current = t.tone === 'error' ? s.current : t;
      return { errors, current, toasts: visible(errors, current) };
    });
    return t.id;
  },
  dismiss: (id) =>
    set((s) => {
      const errors = s.errors.filter((t) => t.id !== id);
      const current = s.current?.id === id ? null : s.current;
      return { errors, current, toasts: visible(errors, current) };
    }),
  clear: () => set({ current: null, errors: [], toasts: [] }),
}));

export const toast = (t: ToastInput): number => useToastStore.getState().push(t);
