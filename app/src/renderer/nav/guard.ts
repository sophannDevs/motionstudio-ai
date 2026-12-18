// The leave guard (SYS-02, REQ-05 AC2; DEV-056, Decision A). A screen or dialog with work that is not kept yet
// registers a guard while that is true. Every navigation passes through one blocker in the root layout
// (react-router uses only the last blocker registered with a router, `router.js:1341` in 8.5.4), which asks
// the newest active guard. Sources that do something before they navigate (Close project) call `confirmLeave`
// first, then navigate with `LEAVE_OK` so the blocker lets that navigation through.
import { useEffect, useRef } from 'react';
import { create } from 'zustand';

export interface LeaveGuardDef {
  /** The question, "Leave …?" */
  title: string;
  /** What is lost by leaving. */
  body: string;
}

let nextId = 1;
const guards = new Map<number, LeaveGuardDef>();

/** Adds a guard; returns the function that removes it. */
export function registerGuard(def: LeaveGuardDef): () => void {
  const id = nextId++;
  guards.set(id, def);
  return () => {
    guards.delete(id);
  };
}

/** The newest active guard, or null. */
export function activeGuard(): LeaveGuardDef | null {
  let last: LeaveGuardDef | null = null;
  for (const g of guards.values()) last = g;
  return last;
}

/** Registers `def` for as long as `active` is true and the component is mounted. */
export function useLeaveGuard(active: boolean, def: LeaveGuardDef): void {
  const ref = useRef(def);
  ref.current = def;
  useEffect(() => {
    if (!active) return;
    return registerGuard({
      get title() {
        return ref.current.title;
      },
      get body() {
        return ref.current.body;
      },
    });
  }, [active]);
}

/** Navigation state that passes the blocker: the source has asked already. */
export const LEAVE_OK = { leaveOk: true } as const;
export const isLeaveOk = (state: unknown): boolean => typeof state === 'object' && state !== null && (state as { leaveOk?: unknown }).leaveOk === true;

interface Prompt {
  guard: LeaveGuardDef;
  resolve: (leave: boolean) => void;
}

/** The question a source asked with `confirmLeave`; the root layout shows it. */
export const useLeavePrompt = create<{ prompt: Prompt | null }>()(() => ({ prompt: null }));

/** True when nothing guards the screen, or when the user chose Leave. Resolves false for Stay. */
export function confirmLeave(): Promise<boolean> {
  const guard = activeGuard();
  if (!guard) return Promise.resolve(true);
  const earlier = useLeavePrompt.getState().prompt;
  earlier?.resolve(false);
  return new Promise((resolve) => {
    useLeavePrompt.setState({
      prompt: {
        guard,
        resolve: (leave) => {
          useLeavePrompt.setState({ prompt: null });
          resolve(leave);
        },
      },
    });
  });
}

/** For tests: removes every guard and open question. */
export function resetGuards(): void {
  guards.clear();
  useLeavePrompt.getState().prompt?.resolve(false);
  useLeavePrompt.setState({ prompt: null });
}
