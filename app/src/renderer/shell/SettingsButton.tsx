// The gear in the editor and Preview headers: opens Settings (the design's gear; Ctrl+, does the same).
import { useNavigate } from 'react-router';
import { useKeyLabel } from '../shortcuts';
import { IconButton } from '../ui';

export function SettingsButton() {
  const navigate = useNavigate();
  const { keyLabel } = useKeyLabel();
  return <IconButton icon="settingsGear" label={keyLabel('Settings', 'app.settings')} onClick={() => void navigate('/settings')} />;
}
