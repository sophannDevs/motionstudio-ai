// Back and forward between screens (SYS-02 AC3; DEV-056). The root layout follows the router's entries, so
// the app knows whether Back and Forward have somewhere to go; both go through the leave guard like any other
// navigation. The Alt+← and Alt+→ keys wait for the owner's answer (MUST_GAPS_PLAN, Needs approval 4).
import { useMemo } from 'react';
import { useNavigate, type NavigateOptions } from 'react-router';
import { create } from 'zustand';
import { LEAVE_OK, confirmLeave } from './guard';
import { href, type Route } from './routes';

export type NavAction = 'PUSH' | 'REPLACE' | 'POP';

export interface HistoryTrail {
  keys: string[];
  index: number;
}

/** The next trail after a navigation; a POP to a key the trail does not know starts a new trail. */
export function followHistory(t: HistoryTrail, action: NavAction, key: string): HistoryTrail {
  if (t.keys.length === 0) return { keys: [key], index: 0 };
  if (action === 'PUSH') return { keys: [...t.keys.slice(0, t.index + 1), key], index: t.index + 1 };
  if (action === 'REPLACE') {
    const keys = [...t.keys];
    keys[t.index] = key;
    return { keys, index: t.index };
  }
  const at = t.keys.indexOf(key);
  return at < 0 ? { keys: [key], index: 0 } : { keys: t.keys, index: at };
}

export const useHistoryTrail = create<HistoryTrail>()(() => ({ keys: [], index: 0 }));

export const canGoBack = (t: HistoryTrail = useHistoryTrail.getState()) => t.index > 0;
export const canGoForward = (t: HistoryTrail = useHistoryTrail.getState()) => t.index < t.keys.length - 1;

/** The typed `navigate`: `go(route)`, `go.back()`, `go.forward()`, and `go.after(effect, route)`. */
export function useGo() {
  const navigate = useNavigate();
  return useMemo(
    () =>
      Object.assign((route: Route, opts?: NavigateOptions) => void navigate(href(route), opts), {
      back: () => {
        if (canGoBack()) void navigate(-1);
      },
      forward: () => {
        if (canGoForward()) void navigate(1);
      },
      /**
       * Asks the leave guard first, then runs `effect`, then navigates when it returns true. For sources whose
       * effect cannot be undone by Stay, such as closing the project.
       */
      after: async (effect: () => boolean | Promise<boolean>, route: Route, opts?: NavigateOptions) => {
        if (!(await confirmLeave())) return false;
        if (!(await effect())) return false;
        void navigate(href(route), { ...opts, state: LEAVE_OK });
        return true;
      },
    }),
    [navigate],
  );
}
