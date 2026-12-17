// The gear in the editor and Preview headers: opens Settings (the design's gear; Ctrl+, does the same).

import { useKeyLabel } from '../shortcuts';
import { useGo } from '../nav';
import { IconButton } from '../ui';

export function SettingsButton() {
  const go = useGo();
  const { keyLabel } = useKeyLabel();
  return <IconButton icon="settingsGear" label={keyLabel('Settings', 'app.settings')} onClick={() => void go({ to: 'settings' })} />;
}
