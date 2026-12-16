import { useCallback, useSyncExternalStore } from 'react';
import type { ActionId } from '../../shared/shortcuts';
import { shortcuts, type ShortcutDispatcher } from './dispatcher';

/**
 * Tooltips and menu hints read their key text from the registry (SYS-03, REQ-04 AC1), so a rebinding in Settings
 * shows at once. Returns `keyLabel('Split at playhead', 'timeline.split')` = "Split at playhead (S)", or the label
 * alone when the action has no binding; `keyHint(id)` is the key text alone, "" when unbound.
 */
export function useKeyLabel(dispatcher: ShortcutDispatcher<ActionId> = shortcuts) {
  useSyncExternalStore(dispatcher.subscribe, dispatcher.version);
  const keyHint = useCallback((id: ActionId) => dispatcher.keyText(id), [dispatcher]);
  const keyLabel = useCallback(
    (label: string, id: ActionId) => {
      const k = dispatcher.keyText(id);
      return k ? `${label} (${k})` : label;
    },
    [dispatcher],
  );
  return { keyLabel, keyHint };
}
