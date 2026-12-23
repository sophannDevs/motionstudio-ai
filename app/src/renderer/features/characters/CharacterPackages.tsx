// "Export character…" on the Overview and "Import…" beside "+ New" (P14_CUT_OUT_UI_PROPOSAL §5; DD-33; DEV-213).
import { useState } from 'react';
import { LEAVE_OK, confirmLeave, useGo, useLeaveGuard } from '../../nav';
import { exportCharacterPackage, importCharacterPackage } from '../../state/characterPackages';
import { Button, Dialog, IconButton } from '../../ui';
import type { Character } from '../../../shared/evaluator';

export function ExportCharacter({ c }: { c: Character }) {
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useLeaveGuard(open && note.trim() !== '', { title: 'Leave Export character?', body: 'The character has not been saved to a folder yet. If you leave, your note is lost.' });
  const close = () => {
    if (!busy) setOpen(false);
  };
  const save = async () => {
    setBusy(true);
    setError(null);
    const r = await exportCharacterPackage(c.id, note);
    setBusy(false);
    if (r === null) setOpen(false);
    else if (r !== 'cancelled') setError(r.message);
  };
  return (
    <>
      <Button
        icon="save"
        onClick={() => {
          setNote('');
          setError(null);
          setOpen(true);
        }}
      >
        Export character…
      </Button>
      <Dialog
        open={open}
        title="Export character"
        onRequestClose={close}
        footer={
          <>
            <Button variant="ghost" onClick={close}>
              Cancel
            </Button>
            <Button variant="primary" busy={busy} onClick={() => void save()}>
              Choose location…
            </Button>
          </>
        }
      >
        <p className="mb-12 text-body text-fg-2">
          Saves “{c.name}” as a folder with its images, parts and joints. You can import it into another project. Voice and animation are not included.
          Image file names and any hidden photo details, such as location, are included.
        </p>
        <label className="flex flex-col gap-6 text-label text-fg-2">
          Source and rights (optional)
          <textarea
            value={note}
            maxLength={2000}
            rows={3}
            placeholder="Who drew it, and who may use it?"
            onChange={(e) => setNote(e.target.value)}
            className="w-full resize-y rounded-md border border-line bg-app px-10 py-8 text-body text-fg outline-none focus:border-accent"
          />
        </label>
        {error ? (
          <p role="alert" className="mt-12 text-label text-error-text">
            {error}
          </p>
        ) : null}
      </Dialog>
    </>
  );
}

/** Ends on the new character's Overview, so work that would be lost there is asked about before the folder dialog. */
export function ImportCharacter() {
  const go = useGo();
  const [busy, setBusy] = useState(false);
  const run = async () => {
    if (!(await confirmLeave())) return;
    setBusy(true);
    const id = await importCharacterPackage();
    setBusy(false);
    if (id) go({ to: 'characters', id, tab: 'overview' }, { state: LEAVE_OK });
  };
  return (
    <IconButton icon="upload" label="Import character…" disabled={busy} aria-busy={busy || undefined} onClick={() => void run()} />
  );
}
