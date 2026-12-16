import { useEffect, useRef } from 'react';
import type { ActionId } from '../../shared/shortcuts';
import { shortcuts, type ShortcutDispatcher, type ShortcutHandler } from './dispatcher';

/**
 * Registers a component's shortcut handlers while it is mounted (DEC-047 item 1). The handlers of the latest
 * render run, so callers may pass inline functions; the registration changes only when the set of actions does.
 */
export function useShortcuts(
  handlers: Partial<Record<ActionId, ShortcutHandler>>,
  dispatcher: ShortcutDispatcher<ActionId> = shortcuts,
): void {
  const latest = useRef(handlers);
  latest.current = handlers;
  const ids = (Object.keys(handlers) as ActionId[]).sort().join(' ');
  useEffect(() => {
    const offs = (ids === '' ? [] : (ids.split(' ') as ActionId[])).map((id) =>
      dispatcher.register(id, (e) => {
        const run = latest.current[id];
        return run ? run(e) : false;
      }),
    );
    // The first screen to register starts the window listener; attaching again is counted, not doubled.
    const detach = typeof window === 'undefined' ? () => undefined : dispatcher.attach(window);
    return () => {
      offs.forEach((off) => off());
      detach();
    };
  }, [ids, dispatcher]);
}
