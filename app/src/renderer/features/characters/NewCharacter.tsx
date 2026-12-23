// Character Studio's "+ New" button and dialog, also offered by the Cut out tab (DEV-211).
import { useState } from 'react';
import { LEAVE_OK, confirmLeave, useGo } from '../../nav';
import { Button } from '../../ui';
import { createCharacterFrom } from './characterActions';
import { ImagePicker } from './parts';

/**
 * The "+ New" flow: an image from the Library, as Static or Cut-out (CHAR-01 AC1). It ends on the new character's
 * Overview, so work that would be lost there is asked about first, before the dialog opens.
 */
export function NewCharacter({ label = 'New' }: { label?: string }) {
  const go = useGo();
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<'static' | 'cutout'>('cutout');
  return (
    <>
      <Button size="sm" icon="plus" onClick={() => void confirmLeave().then((ok) => ok && setOpen(true))}>
        {label}
      </Button>
      <ImagePicker
        open={open}
        title="New character"
        multiple={false}
        confirm="Create character"
        onClose={() => setOpen(false)}
        onPick={([a]) => {
          const id = a ? createCharacterFrom(a.id, kind) : null;
          setOpen(false);
          if (id) go({ to: 'characters', id, tab: 'overview' }, { state: LEAVE_OK });
        }}
        extra={
          <fieldset className="mb-12 flex flex-col gap-6">
            <legend className="mb-6 text-label text-fg-2">Type</legend>
            {(
              [
                ['cutout', 'Cut-out', 'Parts you can pivot and animate, plus expression, mouth and pose sets. The image becomes the first part.'],
                ['static', 'Static', 'One image you move, scale and rotate. You can make it a cut-out later.'],
              ] as const
            ).map(([k, label, hint]) => (
              <label key={k} className="flex items-start gap-8 text-body text-fg">
                <input type="radio" name="kind" checked={kind === k} onChange={() => setKind(k)} className="mt-3" />
                <span>
                  {label} <span className="block text-label text-fg-3">{hint}</span>
                </span>
              </label>
            ))}
            <p className="text-label text-fg-3">Choose the image below.</p>
          </fieldset>
        }
      />
    </>
  );
}
