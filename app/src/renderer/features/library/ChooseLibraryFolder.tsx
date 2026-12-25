// The button that sets the library folder where one is needed: on the Templates tab and in the save dialog (PROJ-07,
// PROJ-08; DEV-231). Settings › Storage has the same setting.
import { useState } from 'react';
import { Button } from '../../ui';
import { chooseSettingsFolder } from '../../state/settingsStore';
import { FOLDER_REFUSED } from '../settings/StorageSection';

export function ChooseLibraryFolder({ onChosen, primary = false }: { onChosen?: () => void; primary?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const choose = async () => {
    setBusy(true);
    setMessage(null);
    const r = await chooseSettingsFolder('libraryFolder');
    setBusy(false);
    if (r.kind === 'saved') onChosen?.();
    else if (r.kind !== 'cancelled') setMessage(r.kind === 'refused' ? FOLDER_REFUSED[r.check.state] : r.message);
  };
  return (
    <span className="inline-flex flex-col items-center gap-8">
      <Button icon="open" variant={primary ? 'primary' : 'secondary'} busy={busy} onClick={() => void choose()}>
        Choose folder…
      </Button>
      {message ? (
        <span role="alert" className="text-label text-error-text">
          {message}
        </span>
      ) : null}
    </span>
  );
}
